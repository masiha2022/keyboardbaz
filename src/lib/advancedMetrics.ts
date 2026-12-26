import type { AmbientNoiseKind, ErrorEvent, SessionRecord } from '../types';

export interface ConfusionPair {
  expected: string;
  typed: string;
  count: number;
}

/** Top expected->typed confusion pairs from recent error history */
export function computeConfusionMatrixTop(
  errorEvents: ErrorEvent[],
  lang: 'fa' | 'en',
  limit = 4
): ConfusionPair[] {
  const counts = new Map<string, ConfusionPair>();
  for (const e of errorEvents) {
    if (e.lang !== lang) continue;
    if (!e.expectedChar || !e.typedChar || e.expectedChar === e.typedChar) continue;
    const key = `${e.expectedChar}\t${e.typedChar}`;
    const existing = counts.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      counts.set(key, { expected: e.expectedChar, typed: e.typedChar, count: 1 });
    }
  }
  return Array.from(counts.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

/** Estimate effective WPM gain from reducing errors to target 98% accuracy */
export function estimateAccuracyGainWpm(sessions: SessionRecord[], lang: 'fa' | 'en'): {
  avgAcc: number;
  gainWpm: number;
} | null {
  const recent = sessions.filter((s) => s.lang === lang).slice(0, 8);
  if (recent.length === 0) return null;
  const avgRaw = recent.reduce((sum, s) => sum + Math.max(s.rawWpm, s.wpm), 0) / recent.length;
  const avgWpm = recent.reduce((sum, s) => sum + s.wpm, 0) / recent.length;
  const avgAcc = recent.reduce((sum, s) => sum + s.accuracy, 0) / recent.length;
  const targetWpmAt98 = avgRaw * 0.98;
  const gainWpm = Math.max(0, Math.round(targetWpmAt98 - avgWpm));
  return { avgAcc: Math.round(avgAcc), gainWpm };
}

/** 3-point rhythm drift across session thirds (Start / Mid / End) */
export function computeThreePointRhythm(sessions: SessionRecord[], lang: 'fa' | 'en'): {
  start: number;
  mid: number;
  end: number;
} | null {
  const valid = sessions.filter((s) => s.lang === lang && s.samples.length >= 6).slice(0, 10);
  if (valid.length === 0) return null;
  let startSum = 0;
  let midSum = 0;
  let endSum = 0;
  for (const s of valid) {
    const n = s.samples.length;
    const t = Math.max(1, Math.floor(n / 3));
    const a = s.samples.slice(0, t);
    const b = s.samples.slice(t, n - t);
    const c = s.samples.slice(n - t);
    startSum += a.reduce((acc, x) => acc + x.wpm, 0) / Math.max(1, a.length);
    midSum += b.reduce((acc, x) => acc + x.wpm, 0) / Math.max(1, b.length);
    endSum += c.reduce((acc, x) => acc + x.wpm, 0) / Math.max(1, c.length);
  }
  return {
    start: Math.round(startSum / valid.length),
    mid: Math.round(midSum / valid.length),
    end: Math.round(endSum / valid.length),
  };
}

/** Normalize Arabic ي / ك and stray formatting inside pasted Persian text */
export function normalizePersianText(input: string): string {
  return input
    .replace(/\u064a/g, 'ی')
    .replace(/\u0649/g, 'ی')
    .replace(/\u0643/g, 'ک')
    .replace(/\u0640/g, '')
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

export function hasArabicVariants(input: string): boolean {
  return /[\u064a\u0649\u0643]/.test(input);
}

export interface PracticePackPreset {
  id: string;
  label: string;
  lang: 'fa' | 'en';
  text: string;
}

export const PRACTICE_PACKS: PracticePackPreset[] = [
  {
    id: 'fa-zwnj',
    label: 'نیم‌فاصله',
    lang: 'fa',
    text: 'می‌خواهم کتاب‌ها را به‌موقع تحویل دهم و نمی‌توانم بی‌دقتی کنم. کارهای روزمره وقتی با نظم انجام می‌شوند، نتیجه‌های ماندگار می‌سازند.',
  },
  {
    id: 'fa-punct',
    label: 'نشانه‌گذاری',
    lang: 'fa',
    text: 'او گفت: «دقت، سرعت را می‌سازد»؛ سپس افزود: اگر آرام و منظم تمرین کنی، آیا نتیجه نمی‌گیری؟ بی‌تردید (با صبر و استمرار) موفق می‌شوی.',
  },
  {
    id: 'fa-formal',
    label: 'ایمیل رسمی',
    lang: 'fa',
    text: 'با سلام و احترام، به پیوست گزارش عملکرد هفتگی تقدیم می‌گردد. خواهشمند است پس از بررسی، نظر خود را تا پایان روز چهارشنبه اعلام فرمایید.',
  },
  {
    id: 'en-ts',
    label: 'TypeScript',
    lang: 'en',
    text: 'export const calc = (items: number[]): number => items.filter((n) => n > 0).reduce((a, b) => a + b, 0);',
  },
  {
    id: 'en-sql',
    label: 'SQL & Git',
    lang: 'en',
    text: 'git checkout -b feat/offline && SELECT user_id, COUNT(*) AS total FROM sessions WHERE accuracy >= 95 GROUP BY user_id;',
  },
  {
    id: 'en-ielts',
    label: 'واژگان IELTS',
    lang: 'en',
    text: 'Deliberate practice cultivates resilience, precision, and sustainable fluency while minimizing cognitive fatigue over extended sessions.',
  },
];

const PROFILE_DOT_COLORS = [
  '#2563EB',
  '#10B981',
  '#F59E0B',
  '#8B5CF6',
  '#EC4899',
  '#0EA5E9',
  '#14B8A6',
  '#F97316',
];

export function getProfileAvatarColor(profileId: string, explicit?: string): string {
  if (explicit) return explicit;
  if (profileId === 'default') return PROFILE_DOT_COLORS[0];
  let hash = 0;
  for (let i = 0; i < profileId.length; i++) {
    hash = (hash * 31 + profileId.charCodeAt(i)) | 0;
  }
  return PROFILE_DOT_COLORS[Math.abs(hash) % PROFILE_DOT_COLORS.length];
}

export const AMBIENT_NOISE_LABELS: Record<AmbientNoiseKind, string> = {
  off: 'خاموش',
  brown: 'نویز قهوه‌ای',
  rain: 'باران ملایم',
};
