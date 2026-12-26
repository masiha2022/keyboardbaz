import { getLocalDateKey } from './typingCore';
import type {
  ActivityDay,
  BigramStats,
  CareerTrack,
  CorrectivePlan,
  ErrorEvent,
  FingerId,
  FriendChallenge,
  HourlyBucket,
  KeyOverrideMap,
  KeyStats,
  KeyboardLayoutId,
  PracticeLanguage,
  SessionRecord,
  TrigramStats,
  WpmSample,
} from '../types';
import {
  CODE_SNIPPETS,
  ENGLISH_WORDS,
  PERSIAN_QUOTES,
  PERSIAN_WORDS,
  PERSIAN_ZWNJ_WORDS,
} from '../data/wordBanks';
import { getWeakKeys } from './adaptiveEngine';

// Colorblind-safe Okabe-Ito inspired palette for finger guidance
export const COLORBLIND_FINGER_COLORS: Record<
  FingerId,
  { light: string; dark: string; tintLight: string; tintDark: string }
> = {
  'l-pinky': {
    light: '#c2410c',
    dark: '#fb923c',
    tintLight: 'rgba(194, 65, 12, 0.09)',
    tintDark: 'rgba(251, 146, 60, 0.14)',
  },
  'l-ring': {
    light: '#a16207',
    dark: '#facc15',
    tintLight: 'rgba(161, 98, 7, 0.09)',
    tintDark: 'rgba(250, 204, 21, 0.13)',
  },
  'l-middle': {
    light: '#0369a1',
    dark: '#38bdf8',
    tintLight: 'rgba(3, 105, 161, 0.09)',
    tintDark: 'rgba(56, 189, 248, 0.13)',
  },
  'l-index': {
    light: '#1d4ed8',
    dark: '#60a5fa',
    tintLight: 'rgba(29, 78, 216, 0.09)',
    tintDark: 'rgba(96, 165, 250, 0.13)',
  },
  'l-thumb': {
    light: '#475569',
    dark: '#94a3b8',
    tintLight: 'rgba(71, 85, 105, 0.08)',
    tintDark: 'rgba(148, 163, 184, 0.12)',
  },
  'r-thumb': {
    light: '#475569',
    dark: '#94a3b8',
    tintLight: 'rgba(71, 85, 105, 0.08)',
    tintDark: 'rgba(148, 163, 184, 0.12)',
  },
  'r-index': {
    light: '#0f766e',
    dark: '#2dd4bf',
    tintLight: 'rgba(15, 118, 110, 0.09)',
    tintDark: 'rgba(45, 212, 191, 0.13)',
  },
  'r-middle': {
    light: '#6d28d9',
    dark: '#c084fc',
    tintLight: 'rgba(109, 40, 217, 0.09)',
    tintDark: 'rgba(192, 132, 252, 0.13)',
  },
  'r-ring': {
    light: '#be185d',
    dark: '#f472b6',
    tintLight: 'rgba(190, 24, 93, 0.09)',
    tintDark: 'rgba(244, 114, 182, 0.13)',
  },
  'r-pinky': {
    light: '#334155',
    dark: '#cbd5e1',
    tintLight: 'rgba(51, 65, 85, 0.08)',
    tintDark: 'rgba(203, 213, 225, 0.12)',
  },
};

// ---------------- Trigram Telemetry ----------------
export function updateTrigramStat(
  trigrams: Record<string, TrigramStats>,
  lang: PracticeLanguage,
  prev2: string,
  prev1: string,
  curr: string,
  isCorrect: boolean,
  latencyMs: number
): Record<string, TrigramStats> {
  if (!prev2 || !prev1 || !curr) return trigrams;
  if (prev2 === ' ' || prev1 === ' ' || curr === ' ') return trigrams;
  const tri = prev2 + prev1 + curr;
  const id = `${lang}:${tri}`;
  const clamped = Math.max(40, Math.min(2200, latencyMs));
  const existing = trigrams[id];
  if (!existing) {
    return {
      ...trigrams,
      [id]: {
        trigram: tri,
        lang,
        attempts: 1,
        errors: isCorrect ? 0 : 1,
        totalLatencyMs: clamped,
      },
    };
  }
  return {
    ...trigrams,
    [id]: {
      ...existing,
      attempts: existing.attempts + 1,
      errors: existing.errors + (isCorrect ? 0 : 1),
      totalLatencyMs: existing.totalLatencyMs + clamped,
    },
  };
}

export interface SlowTrigramItem {
  trigram: string;
  attempts: number;
  avgLatencyMs: number;
  errorRate: number;
  score: number;
}

export function getSlowestTrigrams(
  trigrams: Record<string, TrigramStats>,
  lang: PracticeLanguage,
  limit = 6
): SlowTrigramItem[] {
  const prefix = `${lang}:`;
  return Object.entries(trigrams)
    .filter(([id, s]) => id.startsWith(prefix) && s.attempts >= 2)
    .map(([id, s]) => {
      const trigram = id.slice(prefix.length);
      const avgLatencyMs = Math.round(s.totalLatencyMs / s.attempts);
      const errorRate = s.errors / s.attempts;
      return {
        trigram,
        attempts: s.attempts,
        avgLatencyMs,
        errorRate,
        score: avgLatencyMs + errorRate * 260,
      };
    })
    .filter((t) => Array.from(t.trigram).length === 3)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

// ---------------- Hourly & Activity Heatmap ----------------
export function recordHourlyStat(
  hourlyStats: Record<number, HourlyBucket>,
  session: SessionRecord
): Record<number, HourlyBucket> {
  const hour = new Date(session.timestamp).getHours();
  const prev = hourlyStats[hour] ?? { sessions: 0, totalWpm: 0, totalAccuracy: 0 };
  return {
    ...hourlyStats,
    [hour]: {
      sessions: prev.sessions + 1,
      totalWpm: prev.totalWpm + session.wpm,
      totalAccuracy: prev.totalAccuracy + session.accuracy,
    },
  };
}

export function recordActivityDay(
  heatmap: Record<string, ActivityDay>,
  session: SessionRecord
): Record<string, ActivityDay> {
  const key = getLocalDateKey(new Date(session.timestamp));
  const prev = heatmap[key] ?? { sessions: 0, minutes: 0, bestWpm: 0 };
  return {
    ...heatmap,
    [key]: {
      sessions: prev.sessions + 1,
      minutes: Number((prev.minutes + session.durationSec / 60).toFixed(2)),
      bestWpm: Math.max(prev.bestWpm, session.wpm),
    },
  };
}

export function computePeakTimeOfDay(
  hourlyStats: Record<number, HourlyBucket>
): { labelFa: string; avgWpm: number; avgAcc: number; sessions: number } | null {
  const blocks = [
    { labelFa: 'صبح (۶ تا ۱۱)', hours: [6, 7, 8, 9, 10, 11] },
    { labelFa: 'ظهر (۱۲ تا ۱۶)', hours: [12, 13, 14, 15, 16] },
    { labelFa: 'عصر و شب (۱۷ تا ۲۲)', hours: [17, 18, 19, 20, 21, 22] },
    { labelFa: 'آخر شب (۲۳ تا ۵)', hours: [23, 0, 1, 2, 3, 4, 5] },
  ];

  let best: { labelFa: string; avgWpm: number; avgAcc: number; sessions: number; score: number } | null = null;
  for (const b of blocks) {
    let sessions = 0;
    let totalWpm = 0;
    let totalAcc = 0;
    for (const h of b.hours) {
      const bucket = hourlyStats[h];
      if (!bucket) continue;
      sessions += bucket.sessions;
      totalWpm += bucket.totalWpm;
      totalAcc += bucket.totalAccuracy;
    }
    if (sessions >= 1) {
      const avgWpm = Math.round(totalWpm / sessions);
      const avgAcc = Math.round(totalAcc / sessions);
      const score = avgWpm * 0.6 + avgAcc * 0.4;
      if (!best || score > best.score) {
        best = { labelFa: b.labelFa, avgWpm, avgAcc, sessions, score };
      }
    }
  }
  return best
    ? { labelFa: best.labelFa, avgWpm: best.avgWpm, avgAcc: best.avgAcc, sessions: best.sessions }
    : null;
}

// ---------------- Session Fatigue & Deep Diagnostics ----------------
export function computeFatigueDelta(samples: WpmSample[]): number {
  if (samples.length < 6) return 0;
  const slice = Math.max(2, Math.floor(samples.length * 0.3));
  const early = samples.slice(0, slice);
  const late = samples.slice(-slice);
  const earlyAvg = early.reduce((a, b) => a + b.wpm, 0) / early.length;
  const lateAvg = late.reduce((a, b) => a + b.wpm, 0) / late.length;
  return Math.round(lateAvg - earlyAvg);
}

export function detectPeekPattern(
  events: ErrorEvent[],
  lang: PracticeLanguage
): boolean {
  const numOrSym = events.filter(
    (e) =>
      e.lang === lang &&
      /[\d۰-۹!@#$%^&*()_+\-={}[\];':",./<>?،؛؟«»]/.test(e.expectedChar) &&
      e.latencyMs > 780
  );
  return numOrSym.length >= 2;
}

export function splitCognitiveVsMotorErrors(
  events: ErrorEvent[],
  lang: PracticeLanguage
): { cognitive: number; motor: number } {
  let cognitive = 0;
  let motor = 0;
  for (const e of events) {
    if (e.lang !== lang) continue;
    if (e.latencyMs >= 380) cognitive += 1;
    else motor += 1;
  }
  return { cognitive, motor };
}

export function predictTextRiskScore(
  text: string,
  lang: PracticeLanguage,
  keyStats: Record<string, KeyStats>
): number {
  if (!text) return 0;
  let totalWeight = 0;
  let riskSum = 0;
  for (const ch of Array.from(text)) {
    if (ch === ' ') continue;
    const stat = keyStats[`${lang}:${ch}`];
    totalWeight += 1;
    if (!stat || stat.attempts < 2) {
      riskSum += 0.14;
    } else {
      riskSum += Math.min(1, 1 - stat.ewmaAccuracy);
    }
  }
  if (totalWeight === 0) return 0;
  return Math.min(99, Math.max(2, Math.round((riskSum / totalWeight) * 100)));
}

export function getRecommendedMetronomeBpm(
  keyStats: Record<string, KeyStats>,
  lang: PracticeLanguage
): number {
  const stats = Object.values(keyStats).filter((k) => k.lang === lang && k.attempts >= 3);
  if (stats.length < 4) return 120;
  const totalAtt = stats.reduce((s, k) => s + k.attempts, 0);
  const totalLat = stats.reduce((s, k) => s + k.totalLatencyMs, 0);
  const avgMs = totalLat / Math.max(1, totalAtt);
  const rawBpm = Math.round(60000 / Math.max(180, avgMs));
  // Clamp to comfortable, steady rhythm band
  return Math.max(70, Math.min(200, Math.round(rawBpm / 5) * 5));
}

export function detectPlateau(sessions: SessionRecord[], lang: PracticeLanguage): boolean {
  const recent = sessions.filter((s) => s.lang === lang).slice(0, 5);
  if (recent.length < 5) return false;
  const wpms = recent.map((s) => s.wpm);
  const min = Math.min(...wpms);
  const max = Math.max(...wpms);
  return max - min <= 3 && max > 0;
}

// ---------------- Smart Drill Designers ----------------
export function buildPlateauBreakerPlan(
  lang: PracticeLanguage,
  keyStats: Record<string, KeyStats>,
  bigramStats: Record<string, BigramStats>,
  currentWpm: number
): CorrectivePlan {
  const slowBgs = Object.values(bigramStats)
    .filter((b) => b.lang === lang && b.attempts >= 2 && b.bigram.length === 2)
    .sort((a, b) => b.totalLatencyMs / b.attempts - a.totalLatencyMs / a.attempts)
    .slice(0, 3)
    .map((b) => b.bigram);
  const weakKeys = getWeakKeys(keyStats, lang, 3).map((w) => w.key);
  const bank = lang === 'fa' ? [...PERSIAN_WORDS, ...PERSIAN_ZWNJ_WORDS] : ENGLISH_WORDS;
  const picked = bank
    .filter((w) => slowBgs.some((bg) => w.includes(bg)) || weakKeys.some((k) => w.includes(k)))
    .slice(0, 18);
  const pool = picked.length >= 12 ? picked : bank.slice(0, 20);
  // Burst alternation: short rhythmic clusters
  const chunks = pool.slice(0, 18);
  return {
    id: `plateau-${lang}-${Date.now()}`,
    rootCause: 'bigram-transition',
    lang,
    titleFa: 'تمرین ضد فلات (Plateau Breaker)',
    coachTipFa:
      'برای عبور از توقف سرعت، این تمرین زاویه را تغییر می‌دهد: گذارهای دوتایی و کلمات کوتاه پرشتاب با تمرکز روی ریتم بدون مکث.',
    focusKeys: weakKeys.length > 0 ? weakKeys : slowBgs,
    drillText: chunks.join(' '),
    targetAccuracy: 95,
    targetWpm: Math.max(20, currentWpm + 4),
  };
}

export function buildMicroDoseDrill(
  lang: PracticeLanguage,
  keyStats: Record<string, KeyStats>,
  bigramStats: Record<string, BigramStats>
): CorrectivePlan {
  const weak = getWeakKeys(keyStats, lang, 2).map((w) => w.key);
  const bank = lang === 'fa' ? PERSIAN_WORDS : ENGLISH_WORDS;
  const slowBg = Object.values(bigramStats)
    .filter((b) => b.lang === lang && b.attempts >= 2 && !b.bigram.includes(' '))
    .sort((a, b) => b.totalLatencyMs / b.attempts - a.totalLatencyMs / a.attempts)[0]?.bigram;

  const matched = bank.filter(
    (w) => weak.some((k) => w.includes(k)) || (slowBg ? w.includes(slowBg) : false)
  );
  const source = matched.length >= 8 ? matched : bank;
  const shortPick: string[] = [];
  for (let i = 0; i < 12; i++) {
    shortPick.push(source[Math.floor(Math.random() * source.length)]);
  }
  return {
    id: `micro-${lang}-${Date.now()}`,
    rootCause: 'weak-finger',
    lang,
    titleFa: 'میکرو-تمرین ۴۵ ثانیه‌ای',
    coachTipFa: 'کوتاه، دقیق و بدون خستگی — فقط روی ۱ تا ۲ ضعف اصلی تمرکز کنید.',
    focusKeys: weak,
    drillText: shortPick.join(' '),
    targetAccuracy: 96,
    targetWpm: 25,
  };
}

export function buildInterleavedText(
  lang: PracticeLanguage,
  keyStats: Record<string, KeyStats>,
  count = 24
): string {
  const bank = lang === 'fa' ? PERSIAN_WORDS : ENGLISH_WORDS;
  const weakKeys = getWeakKeys(keyStats, lang, 4).map((w) => w.key);
  const masteredKeys = Object.values(keyStats)
    .filter((k) => k.lang === lang && k.attempts >= 5 && k.ewmaAccuracy >= 0.94 && k.key !== ' ')
    .map((k) => k.key)
    .slice(0, 6);

  const weakPool = weakKeys.length ? bank.filter((w) => weakKeys.some((k) => w.includes(k))) : bank;
  const masteredPool = masteredKeys.length
    ? bank.filter((w) => masteredKeys.some((k) => w.includes(k)))
    : bank;

  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    const r = Math.random();
    const src =
      r < 0.5 && weakPool.length > 0
        ? weakPool
        : r < 0.8 && masteredPool.length > 0
          ? masteredPool
          : bank;
    out.push(src[Math.floor(Math.random() * src.length)]);
  }
  return out.join(' ');
}

export function buildSmartRetryPlan(
  lang: PracticeLanguage,
  missedWords: string[]
): CorrectivePlan {
  const clean = Array.from(new Set(missedWords.map((w) => w.trim()).filter(Boolean)));
  const repeated: string[] = [];
  for (let round = 0; round < 2; round++) {
    repeated.push(...clean.slice(0, 12));
  }
  return {
    id: `retry-missed-${lang}-${Date.now()}`,
    rootCause: 'neighbor-slip',
    lang,
    titleFa: 'مرور فقط کلمات غلط جلسه قبل',
    coachTipFa:
      'این تمرین کوتاه دقیقاً از واژه‌هایی ساخته شده که در جلسه اخیر اشتباه تایپ شدند.',
    focusKeys: [],
    drillText: repeated.join(' '),
    targetAccuracy: 98,
    targetWpm: 20,
  };
}

export function generateBurstText(lang: PracticeLanguage): string {
  const bank = (lang === 'fa' ? PERSIAN_WORDS : ENGLISH_WORDS).filter(
    (w) => w.length >= 2 && w.length <= 6
  );
  const out: string[] = [];
  for (let i = 0; i < 6; i++) {
    out.push(bank[Math.floor(Math.random() * bank.length)]);
  }
  return out.join(' ');
}

export function generateNumpadText(lang: PracticeLanguage, count = 18): string {
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    const len = 2 + Math.floor(Math.random() * 4);
    let num = '';
    for (let j = 0; j < len; j++) {
      num += String(Math.floor(Math.random() * 10));
    }
    if (i % 5 === 4) {
      num += lang === 'fa' ? '.۵' : '.5';
    }
    out.push(num);
  }
  return out.join(' ');
}

export function getDailyChallengePassage(
  lang: PracticeLanguage,
  dateKey = getLocalDateKey()
): string {
  // Deterministic seed from YYYY-MM-DD
  let seed = 0;
  for (let i = 0; i < dateKey.length; i++) {
    seed = (seed * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  if (lang === 'fa') {
    const idx = seed % PERSIAN_QUOTES.length;
    return PERSIAN_QUOTES[idx];
  }
  const pool = [...ENGLISH_WORDS];
  const words: string[] = [];
  let s = seed;
  for (let i = 0; i < 22; i++) {
    s = (s * 1664525 + 1013904223) >>> 0;
    words.push(pool[s % pool.length]);
  }
  return words.join(' ');
}

// ---------------- 7-Day Personalized Roadmap ----------------
export interface RoadmapDay {
  day: number;
  titleFa: string;
  focusFa: string;
  durationMin: number;
  mode: 'words' | 'adaptive' | 'zwnj' | 'code' | 'time' | 'burst' | 'bilingual';
}

export function getSevenDayRoadmap(track: CareerTrack, lang: PracticeLanguage): RoadmapDay[] {
  const baseMid =
    track === 'programmer'
      ? { titleFa: 'روز ۴: کدنویسی و نمادها', focusFa: 'تسلط روی آکولاد، عملگرها و کلمات کلیدی', mode: 'code' as const }
      : track === 'writer'
        ? { titleFa: 'روز ۴: نگارش و نیم‌فاصله', focusFa: 'جمله‌سازی روان با علائم و نیم‌فاصله دقیق', mode: lang === 'fa' ? ('zwnj' as const) : ('words' as const) }
        : track === 'office'
          ? { titleFa: 'روز ۴: متن‌های اداری دوزبانه', focusFa: 'تایپ سریع گزارش‌های ترکیبی فارسی و انگلیسی', mode: 'bilingual' as const }
          : { titleFa: 'روز ۴: تمرین هوشمند ضعف‌ها', focusFa: 'تمرکز دقیق روی کلیدها و جفت‌حروف کندتر', mode: 'adaptive' as const };

  return [
    { day: 1, titleFa: 'روز ۱: گرم‌کردن و تکیه‌گاه', focusFa: 'کلمات ساده با دقت بالای ۹۶٪', durationMin: 8, mode: 'words' },
    { day: 2, titleFa: 'روز ۲: پاک‌سازی خطاهای ریشه‌ای', focusFa: 'تمرین تطبیقی روی کلیدهای پرخطا', durationMin: 10, mode: 'adaptive' },
    { day: 3, titleFa: 'روز ۳: شتاب کنترل‌شده', focusFa: 'جمله‌های کوتاه پیوسته برای افزایش ریتم', durationMin: 8, mode: 'burst' },
    { day: 4, ...baseMid, durationMin: 12 },
    { day: 5, titleFa: 'روز ۵: سوییچ دوزبانه', focusFa: 'هماهنگی تغییر زبان با Alt+Shift بدون مکث', durationMin: 10, mode: 'bilingual' },
    { day: 6, titleFa: 'روز ۶: مرور فاصله‌دار', focusFa: 'تثبیت کلیدهای اصلاح‌شده در حافظه بلندمدت', durationMin: 8, mode: 'adaptive' },
    { day: 7, titleFa: 'روز ۷: سنجش پیشرفت هفتگی', focusFa: 'آزمون استاندارد ۶۰ ثانیه‌ای و مقایسه با روز ۱', durationMin: 5, mode: 'time' },
  ];
}

// ---------------- Extended Analytics ----------------
export function computeFaEnParity(sessions: SessionRecord[]): {
  faAvg: number;
  enAvg: number;
  ratioPct: number;
  noteFa: string;
} | null {
  const fa = sessions.filter((s) => s.lang === 'fa').slice(0, 8);
  const en = sessions.filter((s) => s.lang === 'en').slice(0, 8);
  if (fa.length === 0 || en.length === 0) return null;
  const faAvg = Math.round(fa.reduce((a, b) => a + b.wpm, 0) / fa.length);
  const enAvg = Math.round(en.reduce((a, b) => a + b.wpm, 0) / en.length);
  const ratioPct = enAvg > 0 ? Math.round((faAvg / enAvg) * 100) : 0;
  const noteFa =
    ratioPct >= 72
      ? 'توازن سرعت فارسی و انگلیسی شما عالی است (نسبت استاندارد حدود ۶۵٪ تا ۸۰٪ است).'
      : ratioPct >= 50
        ? 'سرعت فارسی کمی عقب‌تر از انگلیسی است؛ تمرین نیم‌فاصله و ردیف بالا این فاصله را کم می‌کند.'
        : 'تمرکز بیشتر روی چیدمان فارسی و نیم‌فاصله به سرعت تعادل دو زبان را برقرار می‌کند.';
  return { faAvg, enAvg, ratioPct, noteFa };
}

export function computeWeeklyDigest(
  sessions: SessionRecord[],
  lang: PracticeLanguage
): {
  sessionsCount: number;
  avgWpm: number;
  wpmGrowth: number;
  avgAcc: number;
  totalMinutes: number;
} {
  const now = Date.now();
  const weekMs = 7 * 86_400_000;
  const thisWeek = sessions.filter((s) => s.lang === lang && now - s.timestamp <= weekMs);
  const prevWeek = sessions.filter(
    (s) => s.lang === lang && now - s.timestamp > weekMs && now - s.timestamp <= 2 * weekMs
  );
  const avgWpm = thisWeek.length
    ? Math.round(thisWeek.reduce((a, b) => a + b.wpm, 0) / thisWeek.length)
    : 0;
  const prevAvg = prevWeek.length
    ? Math.round(prevWeek.reduce((a, b) => a + b.wpm, 0) / prevWeek.length)
    : avgWpm;
  const avgAcc = thisWeek.length
    ? Math.round(thisWeek.reduce((a, b) => a + b.accuracy, 0) / thisWeek.length)
    : 0;
  const totalMinutes = Number(
    (thisWeek.reduce((a, b) => a + b.durationSec, 0) / 60).toFixed(1)
  );
  return {
    sessionsCount: thisWeek.length,
    avgWpm,
    wpmGrowth: avgWpm - prevAvg,
    avgAcc,
    totalMinutes,
  };
}

export function estimateGoalEtaDays(
  currentWpm: number,
  goalWpm: number,
  avgDailyMinutes: number
): number | null {
  if (goalWpm <= currentWpm || currentWpm <= 0) return null;
  const gap = goalWpm - currentWpm;
  const hoursNeeded = gap * (currentWpm < 35 ? 0.38 : currentWpm < 55 ? 0.58 : 0.85);
  const safeDailyMin = Math.max(8, Math.min(90, avgDailyMinutes || 12));
  return Math.max(1, Math.ceil((hoursNeeded * 60) / safeDailyMin));
}

// ---------------- Friend Challenge Share Links (Serverless Base64) ----------------
export function encodeChallengeLink(challenge: FriendChallenge): string {
  try {
    const json = JSON.stringify({
      l: challenge.lang,
      w: challenge.targetWpm,
      t: challenge.text.slice(0, 260),
      n: (challenge.creatorName ?? '').slice(0, 24),
    });
    const bytes = new TextEncoder().encode(json);
    let binary = '';
    bytes.forEach((b) => {
      binary += String.fromCharCode(b);
    });
    const b64 = btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const url = new URL(window.location.href);
    url.search = `?challenge=${b64}`;
    return url.toString();
  } catch {
    return window.location.href;
  }
}

export function decodeChallengeFromUrl(): FriendChallenge | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = new URLSearchParams(window.location.search).get('challenge');
    if (!raw || raw.length > 1500) return null;
    const b64 = raw.replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64.length % 4 === 0 ? '' : '='.repeat(4 - (b64.length % 4));
    const binary = atob(b64 + pad);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as {
      l?: string;
      w?: number;
      t?: string;
      n?: string;
    };
    if ((parsed.l !== 'fa' && parsed.l !== 'en') || !parsed.t || typeof parsed.t !== 'string') {
      return null;
    }
    return {
      id: `ch-${Date.now()}`,
      lang: parsed.l,
      text: parsed.t.slice(0, 260),
      targetWpm: typeof parsed.w === 'number' ? Math.max(5, Math.min(200, Math.round(parsed.w))) : 30,
      creatorName: typeof parsed.n === 'string' ? parsed.n.slice(0, 24) : undefined,
    };
  } catch {
    return null;
  }
}

// ---------------- Progress Certificate PNG Generator (Canvas) ----------------
export function downloadCertificatePng(params: {
  wpm: number;
  accuracy: number;
  lang: PracticeLanguage;
  tierFa?: string;
  percentile?: number;
  profileName?: string;
}): void {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 630;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Clean dark-slate studio card
  const grad = ctx.createLinearGradient(0, 0, 1200, 630);
  grad.addColorStop(0, '#0f172a');
  grad.addColorStop(1, '#1e293b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1200, 630);

  // Accent bar
  ctx.fillStyle = '#3b82f6';
  ctx.fillRect(0, 0, 1200, 10);

  // Subtle inner border
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.lineWidth = 2;
  ctx.strokeRect(48, 48, 1104, 534);

  ctx.textAlign = 'center';

  // Brand
  ctx.fillStyle = '#60a5fa';
  ctx.font = 'bold 34px "Vazirmatn", system-ui, sans-serif';
  ctx.fillText('کلیدبان · کارنامه مهارت تایپ ده‌انگشتی', 600, 130);

  // Profile / Language
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '24px "Vazirmatn", system-ui, sans-serif';
  const langLabel = params.lang === 'fa' ? 'فارسی استاندارد' : 'English Touch Typing';
  ctx.fillText(
    `${params.profileName ? `${params.profileName} · ` : ''}${langLabel}`,
    600,
    185
  );

  // Primary WPM figure
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 138px ui-monospace, SFMono-Regular, monospace';
  ctx.fillText(`${params.wpm}`, 420, 365);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '26px "Vazirmatn", system-ui, sans-serif';
  ctx.fillText('سرعت خالص (WPM)', 420, 415);

  // Accuracy figure
  ctx.fillStyle = '#34d399';
  ctx.font = 'bold 112px ui-monospace, SFMono-Regular, monospace';
  ctx.fillText(`${params.accuracy}%`, 790, 360);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '26px "Vazirmatn", system-ui, sans-serif';
  ctx.fillText('دقت تایپ', 790, 415);

  // Benchmark line
  if (params.tierFa && params.percentile) {
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '26px "Vazirmatn", system-ui, sans-serif';
    ctx.fillText(
      `رده: ${params.tierFa} · بهتر از ${params.percentile}٪ کاربران جهان`,
      600,
      495
    );
  }

  // Date footer
  ctx.fillStyle = '#64748b';
  ctx.font = '20px ui-monospace, SFMono-Regular, monospace';
  ctx.fillText(getLocalDateKey(), 600, 550);

  const link = document.createElement('a');
  link.download = `kelidban-certificate-${params.lang}-${params.wpm}wpm.png`;
  link.href = canvas.toDataURL('image/png');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// One-line concise root-cause verdict helper
export function pickSingleVerdict(
  insights: { titleFa: string; guidanceFa: string }[],
  accuracy: number
): string {
  if (insights.length > 0) {
    return `${insights[0].titleFa} — ${insights[0].guidanceFa}`;
  }
  if (accuracy >= 98) {
    return 'عملکرد بسیار دقیق و مسلط! می‌توانید سرعت هدف را کمی بالاتر ببرید.';
  }
  if (accuracy >= 94) {
    return 'در محدوده طلایی یادگیری هستید؛ با ادامه همین ریتم، سرعتتان خودکار رشد می‌کند.';
  }
  return 'کمی آرام‌تر تایپ کنید تا دقت به بالای ۹۶٪ برسد و حافظه عضلانی صحیح شکل بگیرد.';
}

export function getPlacementTestText(lang: PracticeLanguage): string {
  if (lang === 'fa') {
    return 'آغاز تایپ ده‌انگشتیِ سریع و دقیق، تنها با سرعت سنجیده نمی‌شود! پوششِ حروف ویژه (پ، ژ، گ، چ)، نیم‌فاصله‌ها مثل «می‌شود»، علائم نگارشی؛ مانند ؟ و :، و اعداد ۱۲۳۴۵۶۷۸۹۰ نیز تعیین‌کننده‌ی سطح واقعی شماست. آیا آماده‌اید؟';
  }
  return 'True Typing Level combines speed, precision (96%+), and wide key coverage: Capital letters, punctuation; e.g., "focus" & (calm-rhythm)? Plus numbers 1234567890 and symbols like user@dev #1 [a+b=c]!';
}

export function getSampleCodeSnippet(idx?: number): string {
  const i = idx !== undefined ? idx % CODE_SNIPPETS.length : Math.floor(Math.random() * CODE_SNIPPETS.length);
  return CODE_SNIPPETS[i];
}

// Re-export convenience types used by UI callers
export type { KeyboardLayoutId, KeyOverrideMap };
