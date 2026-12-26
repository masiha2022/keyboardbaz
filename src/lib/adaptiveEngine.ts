import type {
  BigramStats,
  FingerId,
  KeyOverrideMap,
  KeyStats,
  KeyboardLayoutId,
  PracticeLanguage,
} from '../types';
import { findTargetKeyForChar } from '../data/keyboardLayouts';
import {
  BILINGUAL_PASSAGES,
  CODE_SNIPPETS,
  ENGLISH_QUOTES,
  ENGLISH_WORDS,
  PERSIAN_QUOTES,
  PERSIAN_WORDS,
  PERSIAN_ZWNJ_WORDS,
} from '../data/wordBanks';

export function makeKeyStatId(lang: PracticeLanguage, char: string): string {
  return `${lang}:${char}`;
}

export function updateKeyStat(
  stats: Record<string, KeyStats>,
  lang: PracticeLanguage,
  expectedChar: string,
  isCorrect: boolean,
  latencyMs: number
): Record<string, KeyStats> {
  const clampedLatency = Math.max(40, Math.min(2200, latencyMs));
  const id = makeKeyStatId(lang, expectedChar);
  const existing = stats[id];
  const alpha = 0.25;

  if (!existing) {
    return {
      ...stats,
      [id]: {
        key: expectedChar,
        lang,
        attempts: 1,
        errors: isCorrect ? 0 : 1,
        totalLatencyMs: clampedLatency,
        ewmaLatencyMs: clampedLatency,
        ewmaAccuracy: isCorrect ? 1 : 0,
        lastPracticedAt: Date.now(),
      },
    };
  }

  return {
    ...stats,
    [id]: {
      ...existing,
      attempts: existing.attempts + 1,
      errors: existing.errors + (isCorrect ? 0 : 1),
      totalLatencyMs: existing.totalLatencyMs + clampedLatency,
      ewmaLatencyMs: existing.ewmaLatencyMs * (1 - alpha) + clampedLatency * alpha,
      ewmaAccuracy: existing.ewmaAccuracy * (1 - alpha) + (isCorrect ? 1 : 0) * alpha,
      lastPracticedAt: Date.now(),
    },
  };
}

export function updateBigramStat(
  bigrams: Record<string, BigramStats>,
  lang: PracticeLanguage,
  prevChar: string,
  currChar: string,
  isCorrect: boolean,
  latencyMs: number
): Record<string, BigramStats> {
  if (!prevChar || prevChar === ' ' || currChar === ' ') return bigrams;
  const pair = prevChar + currChar;
  const id = `${lang}:${pair}`;
  const clamped = Math.max(40, Math.min(2200, latencyMs));
  const existing = bigrams[id];
  if (!existing) {
    return {
      ...bigrams,
      [id]: {
        bigram: pair,
        lang,
        attempts: 1,
        errors: isCorrect ? 0 : 1,
        totalLatencyMs: clamped,
      },
    };
  }
  return {
    ...bigrams,
    [id]: {
      ...existing,
      attempts: existing.attempts + 1,
      errors: existing.errors + (isCorrect ? 0 : 1),
      totalLatencyMs: existing.totalLatencyMs + clamped,
    },
  };
}

export interface KeyWeakness {
  key: string;
  attempts: number;
  errorRate: number;
  avgLatencyMs: number;
  score: number; // higher = weaker
}

export function getWeakKeys(
  keyStats: Record<string, KeyStats>,
  lang: PracticeLanguage,
  limit = 6
): KeyWeakness[] {
  const list: KeyWeakness[] = [];
  for (const stat of Object.values(keyStats)) {
    if (stat.lang !== lang || stat.attempts < 3) continue;
    if (stat.key === ' ') continue;
    const errorRate = stat.errors / stat.attempts;
    const avgLatencyMs = stat.totalLatencyMs / stat.attempts;
    // Keybr-inspired weakness score blending error rate + latency penalty
    const latencyFactor = Math.max(0, (stat.ewmaLatencyMs - 140) / 380);
    const accuracyFactor = (1 - stat.ewmaAccuracy) * 2.8;
    const score = accuracyFactor + latencyFactor;
    list.push({
      key: stat.key,
      attempts: stat.attempts,
      errorRate,
      avgLatencyMs,
      score,
    });
  }
  return list.sort((a, b) => b.score - a.score).slice(0, limit);
}

export interface FingerPerformance {
  finger: FingerId;
  attempts: number;
  errors: number;
  accuracy: number;
  avgLatencyMs: number;
}

export function computeFingerPerformance(
  keyStats: Record<string, KeyStats>,
  lang: PracticeLanguage,
  layoutId: KeyboardLayoutId,
  overrides?: KeyOverrideMap
): Record<FingerId, FingerPerformance> {
  const fingers: FingerId[] = [
    'l-pinky',
    'l-ring',
    'l-middle',
    'l-index',
    'l-thumb',
    'r-thumb',
    'r-index',
    'r-middle',
    'r-ring',
    'r-pinky',
  ];

  const out = {} as Record<FingerId, FingerPerformance>;
  for (const f of fingers) {
    out[f] = { finger: f, attempts: 0, errors: 0, accuracy: 100, avgLatencyMs: 0 };
  }

  for (const stat of Object.values(keyStats)) {
    if (stat.lang !== lang) continue;
    const target = findTargetKeyForChar(stat.key, layoutId, overrides);
    if (!target) continue;
    const bucket = out[target.finger];
    const prevTotalLat = bucket.avgLatencyMs * bucket.attempts;
    bucket.attempts += stat.attempts;
    bucket.errors += stat.errors;
    bucket.avgLatencyMs = bucket.attempts > 0 ? (prevTotalLat + stat.totalLatencyMs) / bucket.attempts : 0;
    bucket.accuracy = bucket.attempts > 0 ? ((bucket.attempts - bucket.errors) / bucket.attempts) * 100 : 100;
  }

  return out;
}

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

function toPersianDigits(n: number): string {
  return String(n)
    .split('')
    .map((d) => PERSIAN_DIGITS[Number(d)] ?? d)
    .join('');
}

export function generatePracticeText(options: {
  lang: PracticeLanguage;
  mode:
    | 'adaptive'
    | 'unlock'
    | 'bilingual'
    | 'time'
    | 'words'
    | 'zwnj'
    | 'code'
    | 'burst'
    | 'dictation'
    | 'numpad'
    | 'custom';
  wordCount: number;
  includePunctuation: boolean;
  includeNumbers: boolean;
  keyStats: Record<string, KeyStats>;
  forcedFocusKeys?: string[];
  unlockedKeys?: string[];
  customText?: string;
}): string {
  const {
    lang,
    mode,
    wordCount,
    includePunctuation,
    includeNumbers,
    keyStats,
    forcedFocusKeys,
    unlockedKeys,
    customText,
  } = options;

  if (mode === 'custom' && customText && customText.trim().length > 0) {
    return customText.trim().replace(/\s+/g, ' ');
  }

  if (mode === 'burst') {
    const shortPool = (lang === 'fa' ? PERSIAN_WORDS : ENGLISH_WORDS).filter(
      (w) => w.length >= 2 && w.length <= 6
    );
    const out: string[] = [];
    for (let i = 0; i < 6; i++) {
      out.push(shortPool[Math.floor(Math.random() * shortPool.length)]);
    }
    return out.join(' ');
  }

  if (mode === 'dictation') {
    const quotes = lang === 'fa' ? PERSIAN_QUOTES : ENGLISH_QUOTES;
    return quotes[Math.floor(Math.random() * quotes.length)];
  }

  if (mode === 'numpad') {
    const out: string[] = [];
    for (let i = 0; i < Math.min(20, Math.max(12, wordCount)); i++) {
      const len = 2 + Math.floor(Math.random() * 4);
      let num = '';
      for (let j = 0; j < len; j++) {
        num += String(Math.floor(Math.random() * 10));
      }
      out.push(num);
    }
    return out.join(' ');
  }

  if (mode === 'bilingual') {
    const picks: string[] = [];
    const target = Math.max(1, Math.min(3, Math.ceil(wordCount / 20)));
    for (let i = 0; i < target; i++) {
      picks.push(BILINGUAL_PASSAGES[Math.floor(Math.random() * BILINGUAL_PASSAGES.length)]);
    }
    return picks.join(' ');
  }

  if (mode === 'unlock' && unlockedKeys && unlockedKeys.length > 0) {
    const allowedSet = new Set(unlockedKeys);
    const pool = lang === 'fa' ? PERSIAN_WORDS : ENGLISH_WORDS;
    const validWords = pool.filter((w) =>
      Array.from(w.toLowerCase()).every((ch) => allowedSet.has(ch) || ch === '\u200c')
    );
    const newestKey = unlockedKeys[unlockedKeys.length - 1];
    const source = validWords.length >= 6 ? validWords : [];
    const tokens: string[] = [];

    // Mix real unlocked words with rhythmic Keybr-style syllables when pool is small
    const pickRandom = (arr: string[]) => arr[Math.floor(Math.random() * arr.length)];
    for (let i = 0; i < Math.min(wordCount, 24); i++) {
      if (source.length >= 6 && Math.random() < 0.72) {
        const containingNew = source.filter((w) => w.includes(newestKey));
        tokens.push(
          containingNew.length > 0 && Math.random() < 0.55
            ? pickRandom(containingNew)
            : pickRandom(source)
        );
      } else {
        const len = 3 + Math.floor(Math.random() * 2);
        let syl = '';
        for (let j = 0; j < len; j++) {
          syl +=
            j === 1 && Math.random() < 0.45
              ? newestKey
              : pickRandom(unlockedKeys);
        }
        tokens.push(syl);
      }
    }
    return tokens.join(' ');
  }

  if (mode === 'code') {
    const picks: string[] = [];
    const target = Math.max(2, Math.min(4, Math.ceil(wordCount / 18)));
    for (let i = 0; i < target; i++) {
      picks.push(CODE_SNIPPETS[Math.floor(Math.random() * CODE_SNIPPETS.length)]);
    }
    return picks.join(' ');
  }

  if (mode === 'zwnj' && lang === 'fa') {
    const words: string[] = [];
    for (let i = 0; i < wordCount; i++) {
      words.push(PERSIAN_ZWNJ_WORDS[Math.floor(Math.random() * PERSIAN_ZWNJ_WORDS.length)]);
    }
    return words.join(' ');
  }

  const basePool = lang === 'fa' ? PERSIAN_WORDS : ENGLISH_WORDS;

  // Smart Adaptive weighting: boost words containing user's weak keys or forcedFocusKeys
  let weightedPool: string[] = basePool;
  const focusKeys =
    forcedFocusKeys && forcedFocusKeys.length > 0
      ? forcedFocusKeys
      : mode === 'adaptive'
        ? getWeakKeys(keyStats, lang, 5).map((k) => k.key)
        : [];

  if (focusKeys.length > 0) {
    const boosted: string[] = [];
    for (const w of basePool) {
      let matchScore = 0;
      for (const fk of focusKeys) {
        if (w.includes(fk)) matchScore++;
      }
      boosted.push(w);
      if (matchScore >= 1) boosted.push(w, w, w);
      if (matchScore >= 2) boosted.push(w, w, w);
    }
    weightedPool = boosted;
  } else if (mode === 'words' && wordCount >= 25 && Math.random() < 0.28) {
    // Occasionally surface a clean quote for variety
    const quotes = lang === 'fa' ? PERSIAN_QUOTES : ENGLISH_QUOTES;
    const baseQuote = quotes[Math.floor(Math.random() * quotes.length)];
    if (wordCount <= 35) return baseQuote;
  }

  const words: string[] = [];
  const count = mode === 'time' ? Math.max(wordCount, 75) : wordCount;
  let lastWord = '';

  for (let i = 0; i < count; i++) {
    let w = weightedPool[Math.floor(Math.random() * weightedPool.length)];
    let guard = 0;
    while (w === lastWord && guard < 6) {
      w = weightedPool[Math.floor(Math.random() * weightedPool.length)];
      guard++;
    }
    lastWord = w;

    if (includeNumbers && i > 0 && i % 7 === 0) {
      const randNum = Math.floor(10 + Math.random() * 890);
      w = lang === 'fa' ? toPersianDigits(randNum) : String(randNum);
    } else if (includePunctuation && i > 0 && i % 6 === 0) {
      const marks = lang === 'fa' ? ['،', '؛', '.', '؟'] : [',', '.', ';', '!'];
      w = w + marks[Math.floor(Math.random() * marks.length)];
    }
    words.push(w);
  }

  return words.join(' ');
}

export function computeConsistency(rawWpms: number[]): number {
  if (rawWpms.length < 2) return 100;
  const valid = rawWpms.filter((v) => v > 0);
  if (valid.length < 2) return 100;
  const mean = valid.reduce((a, b) => a + b, 0) / valid.length;
  if (mean <= 0) return 100;
  const variance = valid.reduce((sum, v) => sum + (v - mean) ** 2, 0) / valid.length;
  const sd = Math.sqrt(variance);
  const cv = sd / mean;
  return Math.max(0, Math.min(100, Math.round(100 - cv * 100)));
}
