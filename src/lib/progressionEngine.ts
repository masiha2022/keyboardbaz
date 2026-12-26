import type {
  AdaptiveGoal,
  KeyOverrideMap,
  KeyStats,
  KeyboardLayoutId,
  MasteryBadge,
  PersistedData,
  PracticeLanguage,
  SessionRecord,
  SpacedRepItem,
} from '../types';
import { computeFingerPerformance, makeKeyStatId } from './adaptiveEngine';
import { UNLOCK_ORDER_EN, UNLOCK_ORDER_FA } from '../data/wordBanks';

const DAY_MS = 86_400_000;
const INTERVAL_LADDER = [1, 2, 5, 14]; // Spaced repetition days

// --------------------- 1. Spaced Repetition ---------------------
export function scheduleSpacedRepReview(
  schedule: Record<string, SpacedRepItem>,
  lang: PracticeLanguage,
  keys: string[],
  passed: boolean
): Record<string, SpacedRepItem> {
  const now = Date.now();
  const next = { ...schedule };

  for (const key of keys) {
    if (!key || key === ' ') continue;
    const id = `${lang}:${key}`;
    const existing = next[id];

    if (passed) {
      const nextReps = (existing?.reps ?? 0) + 1;
      const intervalIdx = Math.min(INTERVAL_LADDER.length - 1, nextReps - 1);
      const intervalDays = INTERVAL_LADDER[intervalIdx];
      next[id] = {
        key,
        lang,
        intervalDays,
        reps: nextReps,
        lastReviewedAt: now,
        nextDueAt: now + intervalDays * DAY_MS,
        resolved: nextReps >= INTERVAL_LADDER.length,
      };
    } else {
      next[id] = {
        key,
        lang,
        intervalDays: 1,
        reps: 0,
        lastReviewedAt: now,
        nextDueAt: now + 6 * 3_600_000, // re-test in 6 hours
        resolved: false,
      };
    }
  }
  return next;
}

export function getDueReviewItems(
  schedule: Record<string, SpacedRepItem>,
  lang: PracticeLanguage
): SpacedRepItem[] {
  const now = Date.now();
  return Object.values(schedule)
    .filter((item) => item.lang === lang && !item.resolved && item.nextDueAt <= now)
    .sort((a, b) => a.nextDueAt - b.nextDueAt);
}

export function getUpcomingReviewItems(
  schedule: Record<string, SpacedRepItem>,
  lang: PracticeLanguage
): SpacedRepItem[] {
  return Object.values(schedule)
    .filter((item) => item.lang === lang && !item.resolved)
    .sort((a, b) => a.nextDueAt - b.nextDueAt);
}

// --------------------- 2. Adaptive Dynamic Goal ---------------------
export function computeAdaptiveGoal(
  sessions: SessionRecord[],
  lang: PracticeLanguage
): AdaptiveGoal {
  const langSessions = sessions.filter((s) => s.lang === lang);
  if (langSessions.length === 0) {
    return {
      lang,
      targetWpm: lang === 'fa' ? 20 : 25,
      targetAccuracy: 95,
      reasonFa: 'هدف شروع برای تثبیت دقت پایه روی ردیف خانه.',
      trend: 'steady',
    };
  }

  const recent = langSessions.slice(0, 5);
  const older = langSessions.slice(5, 10);
  const avgRecentWpm = recent.reduce((a, b) => a + b.wpm, 0) / recent.length;
  const avgRecentAcc = recent.reduce((a, b) => a + b.accuracy, 0) / recent.length;
  const avgOlderWpm =
    older.length > 0
      ? older.reduce((a, b) => a + b.wpm, 0) / older.length
      : avgRecentWpm;

  const isFatigued =
    avgRecentAcc < 91 || (older.length >= 2 && avgRecentWpm < avgOlderWpm * 0.88);
  const isRisingStrong = avgRecentAcc >= 97 && avgRecentWpm >= avgOlderWpm;

  if (isFatigued) {
    return {
      lang,
      targetWpm: Math.max(15, Math.round(avgRecentWpm * 0.94)),
      targetAccuracy: 96,
      reasonFa: 'دقت یا سرعت اخیر کمی افت داشته؛ هدف امروز تمرکز آرام و بازیابی دقت است.',
      trend: 'recover',
    };
  }

  if (isRisingStrong) {
    return {
      lang,
      targetWpm: Math.max(18, Math.round(avgRecentWpm * 1.06) + 1),
      targetAccuracy: 97,
      reasonFa: 'دقت بالای ۹۷٪ و روند صعودی دارید؛ هدف پویا ۵٪ بالاتر تنظیم شد.',
      trend: 'up',
    };
  }

  return {
    lang,
    targetWpm: Math.max(18, Math.round(avgRecentWpm + 2)),
    targetAccuracy: 96,
    reasonFa: 'روند متعادل است؛ روی ثبات ریتم و رسیدن به دقت ۹۶٪ تمرکز کنید.',
    trend: 'steady',
  };
}

// --------------------- 3. Progressive Key Unlocking ---------------------
export function getUnlockState(
  keyStats: Record<string, KeyStats>,
  lang: PracticeLanguage,
  unlockedCount: number
): {
  order: string[];
  unlockedKeys: string[];
  nextKey: string | null;
  keyProgress: Record<string, number>; // 0..100 confidence
  readyToUnlock: boolean;
} {
  const order = lang === 'fa' ? UNLOCK_ORDER_FA : UNLOCK_ORDER_EN;
  const safeCount = Math.max(6, Math.min(order.length, unlockedCount));
  const unlockedKeys = order.slice(0, safeCount);
  const nextKey = safeCount < order.length ? order[safeCount] : null;
  const keyProgress: Record<string, number> = {};

  for (const ch of unlockedKeys) {
    const stat = keyStats[makeKeyStatId(lang, ch)];
    if (!stat || stat.attempts === 0) {
      keyProgress[ch] = 0;
      continue;
    }
    const accScore = Math.min(1, stat.ewmaAccuracy / 0.95);
    const speedScore = Math.min(1, 240 / Math.max(110, stat.ewmaLatencyMs));
    const volScore = Math.min(1, stat.attempts / 8);
    keyProgress[ch] = Math.round((accScore * 0.55 + speedScore * 0.25 + volScore * 0.2) * 100);
  }

  const readyToUnlock =
    Boolean(nextKey) &&
    unlockedKeys.every((ch) => (keyProgress[ch] ?? 0) >= 75);

  return {
    order,
    unlockedKeys,
    nextKey,
    keyProgress,
    readyToUnlock,
  };
}

// --------------------- 4. Session Delta Comparison ---------------------
export interface SessionDelta {
  wpmDiff: number;
  accDiff: number;
  consistencyDiff: number;
  zwnjErrorDropPct: number | null;
  comparedLabel: string;
}

export function computeSessionDelta(
  current: SessionRecord,
  history: SessionRecord[]
): SessionDelta | null {
  const prior = history.filter((s) => s.id !== current.id && s.lang === current.lang);
  if (prior.length === 0) return null;

  const prev = prior[0];
  const weekAgo = Date.now() - 7 * DAY_MS;
  const weekPrior = prior.filter((s) => s.timestamp >= weekAgo);
  const zwnjBefore = weekPrior.reduce(
    (sum, s) => sum + (s.weakKeys.includes('\u200c') ? 1 : 0),
    0
  );
  const currHasZwnjErr = current.weakKeys.includes('\u200c');
  const zwnjErrorDropPct =
    weekPrior.length >= 2 && zwnjBefore > 0 && !currHasZwnjErr ? 100 : null;

  return {
    wpmDiff: current.wpm - prev.wpm,
    accDiff: current.accuracy - prev.accuracy,
    consistencyDiff: current.consistency - prev.consistency,
    zwnjErrorDropPct,
    comparedLabel: 'نسبت به جلسه قبل',
  };
}

// --------------------- 5. Meaningful Mastery Badges ---------------------
export function computeMasteryBadges(
  data: PersistedData,
  layoutId: KeyboardLayoutId,
  overrides?: KeyOverrideMap
): MasteryBadge[] {
  const lang = data.settings.practiceLang;
  const langSessions = data.sessions.filter((s) => s.lang === lang);
  const bestAcc40 = langSessions.some((s) => s.wpm >= 40 && s.accuracy >= 99);
  const maxWpm = langSessions.reduce((m, s) => Math.max(m, s.wpm), 0);
  const zwnjStat = data.keyStats[makeKeyStatId('fa', '\u200c')];
  const zwnjMastered =
    Boolean(zwnjStat) &&
    zwnjStat.attempts >= 15 &&
    (zwnjStat.attempts - zwnjStat.errors) / zwnjStat.attempts >= 0.95;

  const fingerPerf = computeFingerPerformance(data.keyStats, lang, layoutId, overrides);
  const activeFingers = Object.values(fingerPerf).filter(
    (f) => f.finger !== 'l-thumb' && f.finger !== 'r-thumb'
  );
  const fingersBalanced =
    activeFingers.every((f) => f.attempts >= 10) &&
    activeFingers.every((f) => f.accuracy >= 92);

  const bilingualDone = data.sessions.some((s) => s.mode === 'bilingual' && s.accuracy >= 92);
  const unlockedMax = Math.max(data.unlockedKeysCount.fa, data.unlockedKeysCount.en);

  return [
    {
      id: 'zwnj-master',
      titleFa: 'استاد نیم‌فاصله',
      descriptionFa: 'تایپ حداقل ۱۵ نیم‌فاصله با دقت ۹۵٪ یا بالاتر',
      earned: zwnjMastered,
      progressLabel: zwnjStat ? `${zwnjStat.attempts}/15` : '0/15',
    },
    {
      id: 'finger-balance',
      titleFa: 'توازن کامل دست‌ها',
      descriptionFa: 'دقت ۹۲٪+ روی هر هشت انگشت اصلی در تایپ ده‌انگشتی',
      earned: fingersBalanced,
      progressLabel: `${activeFingers.filter((f) => f.attempts >= 10 && f.accuracy >= 92).length}/8`,
    },
    {
      id: 'precision-40',
      titleFa: 'دقت ۹۹٪ در سرعت ۴۰+',
      descriptionFa: 'ثبت یک جلسه با سرعت حداقل ۴۰ WPM و دقت ۹۹٪',
      earned: bestAcc40,
      progressLabel: `بهترین: ${maxWpm} WPM`,
    },
    {
      id: 'streak-7',
      titleFa: 'استمرار ۷ روزه',
      descriptionFa: 'حفظ زنجیره تمرین پیوسته به مدت ۷ روز متوالی',
      earned: data.streakDays >= 7,
      progressLabel: `${data.streakDays}/7 روز`,
    },
    {
      id: 'unlock-12',
      titleFa: 'بازگشایی ۱۲ کلید',
      descriptionFa: 'تسلط بر ۱۲ کلید در تمرین گام‌به‌گام',
      earned: unlockedMax >= 12,
      progressLabel: `${unlockedMax}/12 کلید`,
    },
    {
      id: 'bilingual-pro',
      titleFa: 'تسلط دوزبانه',
      descriptionFa: 'تکمیل تمرین ترکیبی فارسی و انگلیسی با دقت ۹۲٪+',
      earned: bilingualDone,
      progressLabel: bilingualDone ? 'تکمیل شد' : 'در انتظار',
    },
    {
      id: 'shadow-winner',
      titleFa: 'شکست دادن سایه',
      descriptionFa: 'برتری در مسابقه سرعت در برابر بهترین رکورد خودتان',
      earned: data.shadowWins >= 1,
      progressLabel: `${data.shadowWins} پیروزی`,
    },
    {
      id: 'boss-slayer',
      titleFa: 'غلبه بر ضعف‌ها',
      descriptionFa: 'پیروزی در نبرد با اشتباهات (Boss Drill)',
      earned: data.bossWins >= 1,
      progressLabel: `${data.bossWins} پیروزی`,
    },
  ];
}
