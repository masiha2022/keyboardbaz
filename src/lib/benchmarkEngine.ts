import type {
  BigramStats,
  CorrectivePlan,
  ErrorEvent,
  KeyOverrideMap,
  KeyStats,
  KeyboardLayoutId,
  PracticeLanguage,
  SessionRecord,
  TrigramStats,
} from '../types';
import { ENGLISH_WORDS, PERSIAN_WORDS, PERSIAN_ZWNJ_WORDS } from '../data/wordBanks';
import { computeFingerPerformance, getWeakKeys } from './adaptiveEngine';
import { FINGER_INFO } from '../data/keyboardLayouts';
import {
  computeConfusionMatrixTop,
  computeThreePointRhythm,
  estimateAccuracyGainWpm,
} from './advancedMetrics';
import { getSlowestTrigrams, splitCognitiveVsMotorErrors } from './intelligenceEngine';

// Abramowitz & Stegun approximation for error function -> exact normal CDF
function erf(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const y =
    1 -
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t +
      0.254829592) *
      t) *
      Math.exp(-ax * ax);
  return sign * y;
}

function normalCdf(z: number): number {
  return 0.5 * (1 + erf(z / Math.SQRT2));
}

export interface BenchmarkMarker {
  labelFa: string;
  wpm: number;
  percentile: number;
}

export interface SlowBigramItem {
  bigram: string;
  attempts: number;
  errorRate: number;
  avgLatencyMs: number;
  score: number;
}

export interface HandBalanceMetrics {
  leftAttempts: number;
  rightAttempts: number;
  leftAccuracy: number;
  rightAccuracy: number;
  leftLatencyMs: number;
  rightLatencyMs: number;
  imbalanceNoteFa: string;
}

export type LearningZoneId = 'accuracy-first' | 'rhythm-stabilize' | 'speed-push' | 'optimal';

export type CoverageCategoryId =
  | 'letters'
  | 'shifted'
  | 'uppercase'
  | 'zwnj'
  | 'punctuation'
  | 'digits'
  | 'symbols';

export interface CharacterCategoryCoverage {
  id: CoverageCategoryId;
  labelFa: string;
  weight: number;
  total: number;
  tested: number;
  mastered: number;
  pct: number; // tested / total (0..100)
  masteredPct: number; // mastered / total (0..100)
  missing: string[];
  weak: string[];
}

export interface CharacterCoverageReport {
  overallPct: number; // weighted coverage of tested chars (0..100)
  masteredOverallPct: number; // weighted mastery (0..100)
  totalTested: number;
  totalRepertoire: number;
  totalMastered: number;
  breadthLabelFa: string;
  categories: CharacterCategoryCoverage[];
  priorityMissingChars: string[];
}

export interface PotentialAnalysis {
  potentialWpm: number;
  latentGapWpm: number;
  readinessLabelFa: string;
  summaryFa: string;
  bottleneckFa: string;
  strengthsFa: string[];
  topActionTitleFa: string;
  topActionReasonFa: string;
  recommendedActionType: 'coverage' | 'accuracy' | 'rhythm' | 'speed' | 'accelerator';
}

export interface GlobalBenchmarkReport {
  lang: PracticeLanguage;
  hasData: boolean;
  sampleSessions: number;
  currentWpm: number;
  bestWpm: number;
  currentAccuracy: number;
  currentConsistency: number;
  globalMeanWpm: number;
  globalStdWpm: number;
  speedPercentile: number; // pure WPM percentile (1..99)
  speedTierFa: string; // pure WPM tier
  percentile: number; // composite percentile factoring speed + accuracy + character breadth (1..99)
  tierFa: string; // composite true level
  tierDescriptionFa: string;
  breadthCapNoteFa: string | null; // explains when narrow character breadth caps the user's true level
  sourceNoteFa: string;
  nextMilestoneWpm: number;
  nextMilestoneLabelFa: string;
  estimatedHoursToNext: number | null;
  avgIkiMs: number;
  ikiLabelFa: string;
  markers: BenchmarkMarker[];
  handBalance: HandBalanceMetrics;
  learningZone: {
    id: LearningZoneId;
    titleFa: string;
    adviceFa: string;
    targetAccuracy: number;
  };
  slowBigrams: SlowBigramItem[];
  weakestFingerLabelFa: string | null;
  weakestFingerAcc: number | null;
  coverage: CharacterCoverageReport;
  potential: PotentialAnalysis;
}

const PERSIAN_DIGITS_MAP: Record<string, string> = {
  '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4',
  '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
};

const REPERTOIRE_DEF: Record<
  PracticeLanguage,
  { id: CoverageCategoryId; labelFa: string; weight: number; chars: string[] }[]
> = {
  fa: [
    {
      id: 'letters',
      labelFa: 'حروف الفبای فارسی',
      weight: 0.45,
      chars: Array.from('ابپتثجچحخدذرزژسشصضطظعغفقکگلمنوهی'),
    },
    {
      id: 'shifted',
      labelFa: 'حروف ترکیبی و Shift',
      weight: 0.15,
      chars: ['آ', 'ژ', 'ؤ', 'ئ', 'ء'],
    },
    {
      id: 'zwnj',
      labelFa: 'نیم‌فاصله (Shift+Space)',
      weight: 0.12,
      chars: ['\u200c'],
    },
    {
      id: 'punctuation',
      labelFa: 'علائم نگارشی',
      weight: 0.16,
      chars: ['،', '.', '؛', '؟', ':', '!', '«', '»', '(', ')', '-'],
    },
    {
      id: 'digits',
      labelFa: 'اعداد (۰ تا ۹)',
      weight: 0.12,
      chars: Array.from('0123456789'),
    },
  ],
  en: [
    {
      id: 'letters',
      labelFa: 'حروف کوچک (a–z)',
      weight: 0.45,
      chars: Array.from('abcdefghijklmnopqrstuvwxyz'),
    },
    {
      id: 'uppercase',
      labelFa: 'حروف بزرگ و Shift',
      weight: 0.15,
      chars: Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ'),
    },
    {
      id: 'punctuation',
      labelFa: 'علائم نگارشی',
      weight: 0.16,
      chars: ['.', ',', ';', ':', '!', '?', "'", '"', '-', '(', ')'],
    },
    {
      id: 'digits',
      labelFa: 'اعداد (0–9)',
      weight: 0.12,
      chars: Array.from('0123456789'),
    },
    {
      id: 'symbols',
      labelFa: 'نمادهای فنی و کدنویسی',
      weight: 0.12,
      chars: Array.from('@#$%&*_+=/{}[]<>'),
    },
  ],
};

function aggregateStatForChar(
  keyStats: Record<string, KeyStats>,
  lang: PracticeLanguage,
  ch: string
): { attempts: number; accuracy: number } {
  const direct = keyStats[`${lang}:${ch}`];
  let attempts = direct?.attempts ?? 0;
  let errors = direct?.errors ?? 0;
  let ewmaAcc = direct?.ewmaAccuracy ?? 1;

  // For Persian digits, accept either ASCII or Persian numeral stats for the same digit slot
  if (lang === 'fa' && /^[0-9]$/.test(ch)) {
    const faDigit = Object.entries(PERSIAN_DIGITS_MAP).find(([, v]) => v === ch)?.[0];
    if (faDigit) {
      const alt = keyStats[`fa:${faDigit}`];
      if (alt) {
        attempts += alt.attempts;
        errors += alt.errors;
        ewmaAcc = direct ? (direct.ewmaAccuracy + alt.ewmaAccuracy) / 2 : alt.ewmaAccuracy;
      }
    }
  }

  if (attempts === 0) return { attempts: 0, accuracy: 0 };
  const empirical = (attempts - errors) / attempts;
  const blended = 0.55 * ewmaAcc + 0.45 * empirical;
  return { attempts, accuracy: Math.max(0, Math.min(1, blended)) };
}

export function computeCharacterCoverage(
  lang: PracticeLanguage,
  keyStats: Record<string, KeyStats>
): CharacterCoverageReport {
  const defs = REPERTOIRE_DEF[lang];
  let weightedTested = 0;
  let weightedMastered = 0;
  let totalTested = 0;
  let totalMastered = 0;
  let totalRepertoire = 0;

  const categories: CharacterCategoryCoverage[] = defs.map((def) => {
    let tested = 0;
    let mastered = 0;
    const missing: string[] = [];
    const weak: string[] = [];

    for (const ch of def.chars) {
      const s = aggregateStatForChar(keyStats, lang, ch);
      if (s.attempts >= 1) {
        tested += 1;
        if (s.attempts >= 3 && s.accuracy >= 0.9) {
          mastered += 1;
        } else if (s.attempts >= 2 && s.accuracy < 0.88) {
          weak.push(ch);
        }
      } else {
        missing.push(ch);
      }
    }

    const total = def.chars.length;
    const pct = total > 0 ? Math.round((tested / total) * 100) : 0;
    const masteredPct = total > 0 ? Math.round((mastered / total) * 100) : 0;

    weightedTested += def.weight * (tested / Math.max(1, total));
    weightedMastered += def.weight * (mastered / Math.max(1, total));
    totalTested += tested;
    totalMastered += mastered;
    totalRepertoire += total;

    return {
      id: def.id,
      labelFa: def.labelFa,
      weight: def.weight,
      total,
      tested,
      mastered,
      pct,
      masteredPct,
      missing,
      weak,
    };
  });

  const overallPct = Math.round(weightedTested * 100);
  const masteredOverallPct = Math.round(weightedMastered * 100);

  let breadthLabelFa = 'بسیار محدود';
  if (overallPct >= 85) breadthLabelFa = 'جامع و همه‌جانبه';
  else if (overallPct >= 65) breadthLabelFa = 'گسترده';
  else if (overallPct >= 42) breadthLabelFa = 'میانی (نیازمند تنوع بیشتر)';
  else if (overallPct >= 20) breadthLabelFa = 'پایه (عمدتاً حروف ساده)';

  // Priority missing chars ordered from foundational categories to advanced
  const priorityMissingChars: string[] = [];
  for (const cat of categories) {
    for (const ch of cat.missing) {
      if (priorityMissingChars.length >= 12) break;
      priorityMissingChars.push(ch);
    }
    if (priorityMissingChars.length >= 12) break;
  }

  return {
    overallPct,
    masteredOverallPct,
    totalTested,
    totalRepertoire,
    totalMastered,
    breadthLabelFa,
    categories,
    priorityMissingChars,
  };
}

function tierFromPercentile(percentile: number): string {
  if (percentile >= 97) return 'نخبه جهانی';
  if (percentile >= 88) return 'حرفه‌ای';
  if (percentile >= 65) return 'سریع و مسلط';
  if (percentile >= 38) return 'میانگین جهانی';
  if (percentile >= 16) return 'در حال یادگیری';
  return 'مبتدی';
}

// Benchmarks calibrated from large-scale typing telemetry research:
// - English: mean ~41 WPM, SD ~17 WPM (Aalto University / Dhakal et al., 136M keystrokes)
// - Persian: mean ~28 WPM, SD ~13 WPM (adjusted for Persian digraph/Shift/ZWNJ overhead)
const BENCHMARK_CONFIG: Record<
  PracticeLanguage,
  {
    mean: number;
    sd: number;
    sourceNoteFa: string;
    markers: BenchmarkMarker[];
    milestones: { wpm: number; labelFa: string }[];
  }
> = {
  en: {
    mean: 41,
    sd: 17,
    sourceNoteFa:
      'کالیبره‌شده بر اساس پژوهش جهانی دانشگاه آلتو (۱۳۶ میلیون ضربه کلید: میانگین حدود ۴۱ WPM و انحراف معیار ۱۷) همراه با ضریب گستره کاراکترها و دقت.',
    markers: [
      { labelFa: 'شروع', wpm: 20, percentile: 11 },
      { labelFa: 'میانگین جهانی', wpm: 41, percentile: 50 },
      { labelFa: 'اداری/مسلط', wpm: 55, percentile: 79 },
      { labelFa: 'حرفه‌ای', wpm: 72, percentile: 96 },
      { labelFa: 'نخبه', wpm: 92, percentile: 99 },
    ],
    milestones: [
      { wpm: 25, labelFa: 'تسلط پایه ردیف خانه' },
      { wpm: 41, labelFa: 'رسیدن به میانگین جهانی' },
      { wpm: 55, labelFa: 'سطح استاندارد اداری و برنامه‌نویسی' },
      { wpm: 70, labelFa: 'سطح حرفه‌ای (بالاتر از ۹۵٪)' },
      { wpm: 90, labelFa: 'سطح نخبه جهانی' },
    ],
  },
  fa: {
    mean: 28,
    sd: 13,
    sourceNoteFa:
      'کالیبره‌شده برای نگارش فارسی استاندارد (با احتساب نیم‌فاصله، Shift، علائم و حروف متصل؛ میانگین حدود ۲۸ WPM) همراه با ضریب گستره کاراکترها.',
    markers: [
      { labelFa: 'شروع', wpm: 14, percentile: 14 },
      { labelFa: 'میانگین', wpm: 28, percentile: 50 },
      { labelFa: 'مسلط', wpm: 40, percentile: 82 },
      { labelFa: 'حرفه‌ای', wpm: 54, percentile: 97 },
      { labelFa: 'نخبه', wpm: 68, percentile: 99 },
    ],
    milestones: [
      { wpm: 18, labelFa: 'تسلط پایه ردیف خانه فارسی' },
      { wpm: 28, labelFa: 'رسیدن به میانگین کاربران فارسی' },
      { wpm: 40, labelFa: 'تایپ روان و مسلط ده‌انگشتی' },
      { wpm: 54, labelFa: 'سطح حرفه‌ای (بالاتر از ۹۵٪)' },
      { wpm: 68, labelFa: 'سطح نخبه فارسی‌تایپ' },
    ],
  },
};

export function getSlowestBigrams(
  bigramStats: Record<string, BigramStats>,
  lang: PracticeLanguage,
  limit = 6
): SlowBigramItem[] {
  const prefix = `${lang}:`;
  return Object.entries(bigramStats)
    .filter(([id, s]) => id.startsWith(prefix) && s.attempts >= 2)
    .map(([id, s]) => {
      const bigram = id.slice(prefix.length);
      const avgLatencyMs = Math.round(s.totalLatencyMs / s.attempts);
      const errorRate = s.errors / s.attempts;
      const score = avgLatencyMs + errorRate * 280;
      return {
        bigram,
        attempts: s.attempts,
        errorRate,
        avgLatencyMs,
        score,
      };
    })
    .filter((item) => item.bigram.length === 2 && !item.bigram.includes(' '))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export function computeGlobalBenchmark(
  lang: PracticeLanguage,
  sessions: SessionRecord[],
  keyStats: Record<string, KeyStats>,
  bigramStats: Record<string, BigramStats>,
  layoutId: KeyboardLayoutId,
  overrides?: KeyOverrideMap
): GlobalBenchmarkReport {
  const cfg = BENCHMARK_CONFIG[lang];
  const langSessions = sessions.filter((s) => s.lang === lang);
  const recent = langSessions.slice(0, 8);
  const hasData = langSessions.length > 0;

  const currentWpm = hasData
    ? Math.round(recent.reduce((sum, s) => sum + s.wpm, 0) / recent.length)
    : 0;
  const bestWpm = hasData ? Math.max(...langSessions.map((s) => s.wpm)) : 0;
  const currentAccuracy = hasData
    ? Math.round(recent.reduce((sum, s) => sum + s.accuracy, 0) / recent.length)
    : 0;
  const currentConsistency = hasData
    ? Math.round(recent.reduce((sum, s) => sum + s.consistency, 0) / recent.length)
    : 0;

  const coverage = computeCharacterCoverage(lang, keyStats);
  const slowBigrams = getSlowestBigrams(bigramStats, lang, 6);

  // Pure speed percentile
  const z = (currentWpm - cfg.mean) / cfg.sd;
  const speedPercentile = hasData
    ? Math.max(1, Math.min(99, Math.round(normalCdf(z) * 100)))
    : 0;
  const speedTierFa = hasData ? tierFromPercentile(speedPercentile) : 'بدون داده';

  // Composite true percentile: factors in Character Breadth AND Accuracy reliability
  const coverageFactor = 0.58 + 0.42 * (coverage.overallPct / 100);
  const accuracyFactor =
    currentAccuracy >= 95
      ? 1
      : currentAccuracy >= 90
        ? 0.92
        : currentAccuracy >= 85
          ? 0.84
          : 0.74;

  const percentile = hasData
    ? Math.max(1, Math.min(99, Math.round(speedPercentile * coverageFactor * accuracyFactor)))
    : 0;

  const tierFa = hasData ? tierFromPercentile(percentile) : 'بدون داده';

  let breadthCapNoteFa: string | null = null;
  if (hasData && speedPercentile - percentile >= 12) {
    const missingCats = coverage.categories
      .filter((c) => c.pct < 50)
      .map((c) => c.labelFa.replace(/\s*\(.*?\)/g, ''));
    if (coverage.overallPct < 65 && missingCats.length > 0) {
      breadthCapNoteFa = `سرعت خام شما در محدوده «${speedTierFa}» (صدک ${speedPercentile}) است، اما چون تنها ${coverage.overallPct}٪ گستره کاراکترها را تمرین کرده‌اید (${missingCats.slice(0, 2).join('، ')} هنوز کم است)، سطح واقعی شما «${tierFa}» ارزیابی می‌شود.`;
    } else if (currentAccuracy < 92) {
      breadthCapNoteFa = `سرعت خام شما به «${speedTierFa}» می‌رسد، اما دقت فعلی (${currentAccuracy}٪) باعث شده سطح واقعی شما «${tierFa}» ثبت شود.`;
    }
  }

  let tierDescriptionFa = 'برای محاسبه سطح واقعی و گستره کاراکترهایتان، حداقل یک جلسه تمرین انجام دهید.';
  if (hasData) {
    if (percentile >= 97) {
      tierDescriptionFa = 'هم سرعت و هم گستره کاراکترهای شما در رده برترین تایپیست‌های جهان قرار دارد.';
    } else if (percentile >= 88) {
      tierDescriptionFa = 'فراتر از استاندارد شغلی با تسلط واقعی روی بخش عمده کلیدها و علائم.';
    } else if (percentile >= 65) {
      tierDescriptionFa = 'تسلط و سرعت خوب — با تکمیل کاراکترهای باقی‌مانده و ثبات ریتم به سطح حرفه‌ای می‌رسید.';
    } else if (percentile >= 38) {
      tierDescriptionFa = 'در محدوده میانگین واقعی هستید؛ گسترش دایره کاراکترها و حذف مکث‌ها جهش بزرگی می‌سازد.';
    } else if (percentile >= 16) {
      tierDescriptionFa = 'پایه خوبی ساخته شده؛ روی دقت بالای ۹۵٪ و تکمیل کلیدهای کمترتمرین‌شده تمرکز کنید.';
    } else {
      tierDescriptionFa = 'نقطه شروع طبیعی! با تمرکز بر دقت، ردیف خانه و پوشش تدریجی کلیدها سریع رشد می‌کنید.';
    }
  }

  const nextMilestone =
    cfg.milestones.find((m) => m.wpm > currentWpm) ??
    cfg.milestones[cfg.milestones.length - 1];
  const gapWpm = Math.max(0, nextMilestone.wpm - currentWpm);
  const estimatedHoursToNext =
    hasData && gapWpm > 0
      ? Number(
          Math.max(
            0.5,
            gapWpm * (currentWpm < cfg.mean ? 0.35 : currentWpm < cfg.mean + cfg.sd ? 0.55 : 0.9)
          ).toFixed(1)
        )
      : null;

  // Average Inter-Keystroke Interval (IKIs) in ms from real key telemetry
  const langKeys = Object.values(keyStats).filter(
    (k) => k.lang === lang && k.attempts >= 1
  );
  const totalAttempts = langKeys.reduce((s, k) => s + k.attempts, 0);
  const totalLatency = langKeys.reduce((s, k) => s + k.totalLatencyMs, 0);
  const avgIkiMs = totalAttempts > 0 ? Math.round(totalLatency / totalAttempts) : 0;

  let ikiLabelFa = '—';
  if (avgIkiMs > 0) {
    if (avgIkiMs <= 155) ikiLabelFa = 'واکنش فوق‌العاده سریع (نخبه)';
    else if (avgIkiMs <= 215) ikiLabelFa = 'گذارهای روان (حرفه‌ای)';
    else if (avgIkiMs <= 300) ikiLabelFa = 'ریتم مسلط ده‌انگشتی';
    else if (avgIkiMs <= 420) ikiLabelFa = 'در حال شکل‌گیری حافظه عضلانی';
    else ikiLabelFa = 'کند — نشانه مکث برای یافتن جای کلید';
  }

  // Hand Balance (left vs right)
  const fingerPerf = computeFingerPerformance(keyStats, lang, layoutId, overrides);
  let leftAttempts = 0;
  let leftCorrect = 0;
  let leftLatWeighted = 0;
  let rightAttempts = 0;
  let rightCorrect = 0;
  let rightLatWeighted = 0;
  let weakestFingerLabelFa: string | null = null;
  let weakestFingerAcc: number | null = null;

  for (const fp of Object.values(fingerPerf)) {
    if (fp.finger === 'l-thumb' || fp.finger === 'r-thumb') continue;
    const info = FINGER_INFO[fp.finger];
    const correct = Math.round((fp.accuracy / 100) * fp.attempts);
    if (info.hand === 'left') {
      leftAttempts += fp.attempts;
      leftCorrect += correct;
      leftLatWeighted += fp.avgLatencyMs * fp.attempts;
    } else {
      rightAttempts += fp.attempts;
      rightCorrect += correct;
      rightLatWeighted += fp.avgLatencyMs * fp.attempts;
    }
    if (fp.attempts >= 5) {
      if (weakestFingerAcc === null || fp.accuracy < weakestFingerAcc) {
        weakestFingerAcc = Math.round(fp.accuracy);
        weakestFingerLabelFa = info.labelFa;
      }
    }
  }

  const leftAccuracy = leftAttempts > 0 ? Math.round((leftCorrect / leftAttempts) * 100) : 0;
  const rightAccuracy = rightAttempts > 0 ? Math.round((rightCorrect / rightAttempts) * 100) : 0;
  const leftLatencyMs = leftAttempts > 0 ? Math.round(leftLatWeighted / leftAttempts) : 0;
  const rightLatencyMs = rightAttempts > 0 ? Math.round(rightLatWeighted / rightAttempts) : 0;

  let imbalanceNoteFa = 'توازن دست چپ و راست پس از جمع‌آوری داده‌های بیشتر نمایش داده می‌شود.';
  if (leftAttempts >= 10 && rightAttempts >= 10) {
    const accDiff = leftAccuracy - rightAccuracy;
    const latDiff = leftLatencyMs - rightLatencyMs;
    if (Math.abs(accDiff) >= 5 || Math.abs(latDiff) >= 60) {
      const weaker = accDiff < -4 || latDiff > 55 ? 'دست چپ' : 'دست راست';
      imbalanceNoteFa = `${weaker} کمی کندتر یا پرخطاتر عمل می‌کند؛ تمرین‌های اصلاحی روی این سمت متمرکز می‌شوند.`;
    } else {
      imbalanceNoteFa = 'هماهنگی و توازن میان دو دست شما بسیار خوب است.';
    }
  }

  // Scientific Optimal Learning Zone (96%–98% accuracy sweet spot)
  let learningZone: GlobalBenchmarkReport['learningZone'] = {
    id: 'optimal',
    titleFa: 'منطقه بهینه یادگیری (۹۵٪ تا ۹۸٪)',
    adviceFa:
      'با انجام یک جلسه تمرین، سیستم به‌صورت خودکار مشخص می‌کند باید روی سرعت، دقت، گستره کاراکتر یا پایداری ریتم تمرکز کنید.',
    targetAccuracy: 96,
  };

  if (hasData) {
    if (currentAccuracy < 93) {
      learningZone = {
        id: 'accuracy-first',
        titleFa: 'اولویت علمی: دقت پیش از سرعت',
        adviceFa:
          'دقت زیر ۹۳٪ در پژوهش‌های حرکتی باعث تثبیت خطا در حافظه عضلانی می‌شود. سرعت را ۱۰–۱۵٪ کاهش دهید و به ۹۶٪+ برسید.',
        targetAccuracy: 96,
      };
    } else if (currentConsistency > 0 && currentConsistency < 72) {
      learningZone = {
        id: 'rhythm-stabilize',
        titleFa: 'اولویت علمی: یکنواخت‌سازی ریتم',
        adviceFa:
          'سرعت شما نوسان دارد (تند و کند شدن متوالی). مترونوم را روشن کنید و تمام کلیدها را با ضرباهنگ یکسان بزنید.',
        targetAccuracy: 96,
      };
    } else if (currentAccuracy >= 97) {
      learningZone = {
        id: 'speed-push',
        titleFa: 'اولویت علمی: افزایش تدریجی سرعت',
        adviceFa:
          'دقت شما عالی است (۹۷٪+). برای شکستن فلات سرعت، اکنون می‌توانید هدف خود را ۵٪ بالاتر ببرید.',
        targetAccuracy: 95,
      };
    } else {
      learningZone = {
        id: 'optimal',
        titleFa: 'دقیقاً در منطقه طلایی یادگیری',
        adviceFa:
          'دقت بین ۹۳٪ تا ۹۷٪ بهترین بازه علمی برای رشد همزمان سرعت و تثبیت حافظه عضلانی است.',
        targetAccuracy: 96,
      };
    }
  }

  // Deep Potential & Bottleneck Narrative Synthesis
  const strengthsFa: string[] = [];
  if (hasData) {
    if (currentAccuracy >= 96) {
      strengthsFa.push(`دقت بالای ${currentAccuracy}٪ نشان‌دهنده حافظه عضلانی صحیح است.`);
    }
    if (coverage.overallPct >= 70) {
      strengthsFa.push(`گستره کاراکترهای خوب (${coverage.overallPct}٪ از کل کلیدها را لمس کرده‌اید).`);
    }
    if (currentConsistency >= 80) {
      strengthsFa.push(`ثبات ریتم بسیار مطلوب (${currentConsistency}٪) در طول جلسات.`);
    }
    if (leftAttempts >= 10 && rightAttempts >= 10 && Math.abs(leftAccuracy - rightAccuracy) < 5) {
      strengthsFa.push('توازن بسیار خوب میان دست چپ و دست راست.');
    }
    if (langSessions.length >= 5 && strengthsFa.length === 0) {
      strengthsFa.push('تداوم در تمرین؛ همین استمرار مهم‌ترین عامل جهش سرعت است.');
    }
  }

  let potentialWpm = 0;
  let latentGapWpm = 0;
  let readinessLabelFa = 'در انتظار اولین سنجش';
  let summaryFa =
    'پس از انجام اولین جلسه یا آزمون تعیین سطح (که حروف، علائم، نیم‌فاصله و اعداد را پوشش می‌دهد)، پتانسیل واقعی و ریشه گلوگاه‌های شما محاسبه می‌شود.';
  let bottleneckFa = 'هنوز داده کافی برای تشخیص گلوگاه اصلی ثبت نشده است.';
  let topActionTitleFa = 'شروع آزمون تعیین سطح جامع';
  let topActionReasonFa =
    'یک آزمون ۶۰ ثانیه‌ای با کاراکترهای متنوع انجام دهید تا تصویر دقیقی از سطح واقعی خود ببینید.';
  let recommendedActionType: PotentialAnalysis['recommendedActionType'] = 'coverage';

  if (hasData) {
    const rawWpmAvg = Math.round(
      recent.reduce((sum, s) => sum + (s.rawWpm || s.wpm), 0) / recent.length
    );
    const accuracyGain = currentAccuracy < 96 ? Math.round((96 - currentAccuracy) * 0.9) : 0;
    const consistencyGain =
      currentConsistency > 0 && currentConsistency < 82
        ? Math.round((82 - currentConsistency) * 0.25)
        : 0;
    const bigramGain = slowBigrams.length >= 2 ? 4 : slowBigrams.length === 1 ? 2 : 0;
    const ceilingFromRaw = Math.max(bestWpm, rawWpmAvg);
    const structuralBoost = currentWpm < cfg.mean ? 8 : currentWpm < cfg.mean + cfg.sd ? 10 : 8;

    potentialWpm = Math.max(
      currentWpm + 4,
      ceilingFromRaw + Math.min(18, accuracyGain + consistencyGain + bigramGain + Math.round(structuralBoost * 0.5))
    );
    latentGapWpm = Math.max(0, potentialWpm - currentWpm);

    if (currentAccuracy < 93) {
      readinessLabelFa = 'پتانسیل آزادنشده ناشی از خطا';
      bottleneckFa = `بزرگ‌ترین مانع رشد شما خطاهای مکرر (دقت ${currentAccuracy}٪) است؛ هر بار توقف برای جبران یا لغزش، حدود ${accuracyGain + 2} WPM از سرعت واقعی شما را می‌بلعد.`;
      topActionTitleFa = 'تثبیت دقت بالای ۹۶٪ پیش از افزایش سرعت';
      topActionReasonFa = 'با کم کردن ۱۰٪ سرعت در ۲–۳ جلسه متوالی، بخش زیادی از این پتانسیل بلافاصله آزاد می‌شود.';
      recommendedActionType = 'accuracy';
    } else if (coverage.overallPct < 60) {
      const missingCats = coverage.categories
        .filter((c) => c.pct < 50)
        .map((c) => c.labelFa.replace(/\s*\(.*?\)/g, ''));
      readinessLabelFa = 'نیازمند گسترش دایره کاراکترها';
      bottleneckFa = `محدودیت اصلی شما سرعت نیست، بلکه گستره محدود کلیدهای تمرین‌شده (${coverage.overallPct}٪) است. بخش‌های ${missingCats.slice(0, 2).join(' و ')} در متن‌های واقعی سرعتتان را کاهش می‌دهند.`;
      topActionTitleFa = 'تکمیل کاراکترهای تمرین‌نشده';
      topActionReasonFa = 'با یک تمرین هدفمند روی حروف ویژه، علائم و اعداد، سطح واقعی شما جهش قابل‌توجهی می‌کند.';
      recommendedActionType = 'coverage';
    } else if (currentConsistency > 0 && currentConsistency < 72) {
      readinessLabelFa = 'پتانسیل بالا در گرو یکنواخت‌سازی ریتم';
      bottleneckFa = `توانایی سرعتی شما تا حدود ${ceilingFromRaw} WPM اثبات شده، اما نوسان ریتم (ثبات ${currentConsistency}٪) باعث افت میانگین شده است.`;
      topActionTitleFa = 'روان‌سازی ریتم با مترونوم';
      topActionReasonFa = 'حذف مکث‌های ناگهانی در جفت‌حروف کند، میانگین سرعت را بدون فشار اضافه بالا می‌برد.';
      recommendedActionType = 'rhythm';
    } else if (slowBigrams.length >= 2) {
      readinessLabelFa = 'آماده برای جهش به رده بعدی';
      bottleneckFa = `پایه دقت و گستره کاراکترها خوب است؛ کندترین بخش فعلی شما گذارهای ترکیبی مانند «${slowBigrams[0].bigram}» (${slowBigrams[0].avgLatencyMs}ms)${weakestFingerLabelFa ? ` و ضعف نسبی ${weakestFingerLabelFa}` : ''} است.`;
      topActionTitleFa = 'تمرین شتاب‌دهنده روی گذارهای کند';
      topActionReasonFa = 'رفع همین چند جفت‌حرف پرتکرار سریع‌ترین راه برای رسیدن به سرعت بالقوه شماست.';
      recommendedActionType = 'accelerator';
    } else {
      readinessLabelFa = 'آماده ارتقای سقف سرعت';
      bottleneckFa = `خطای جدی یا کمبود گستره کاراکتر خاصی دیده نمی‌شود؛ برای رشد بیشتر باید سقف سرعتی را به‌صورت کنترل‌شده بالاتر ببرید.`;
      topActionTitleFa = 'افزایش تدریجی سرعت با دقت ۹۵٪+';
      topActionReasonFa = 'حالت شتاب کوتاه (Burst) و تمرین ضد فلات بهترین گزینه برای شکستن رکورد فعلی شماست.';
      recommendedActionType = 'speed';
    }

    summaryFa = `با میانگین فعلی ${currentWpm} WPM، دقت ${currentAccuracy}٪ و پوشش ${coverage.overallPct}٪ کاراکترها، سطح واقعی شما «${tierFa}» است. پتانسیل قابل‌دستیابی کوتاه‌مدت شما حدود ${potentialWpm} WPM (${latentGapWpm}+ WPM ظرفیت رشد) برآورد می‌شود.`;
  }

  return {
    lang,
    hasData,
    sampleSessions: langSessions.length,
    currentWpm,
    bestWpm,
    currentAccuracy,
    currentConsistency,
    globalMeanWpm: cfg.mean,
    globalStdWpm: cfg.sd,
    speedPercentile,
    speedTierFa,
    percentile,
    tierFa,
    tierDescriptionFa,
    breadthCapNoteFa,
    sourceNoteFa: cfg.sourceNoteFa,
    nextMilestoneWpm: nextMilestone.wpm,
    nextMilestoneLabelFa: nextMilestone.labelFa,
    estimatedHoursToNext,
    avgIkiMs,
    ikiLabelFa,
    markers: cfg.markers,
    handBalance: {
      leftAttempts,
      rightAttempts,
      leftAccuracy,
      rightAccuracy,
      leftLatencyMs,
      rightLatencyMs,
      imbalanceNoteFa,
    },
    learningZone,
    slowBigrams,
    weakestFingerLabelFa,
    weakestFingerAcc,
    coverage,
    potential: {
      potentialWpm,
      latentGapWpm,
      readinessLabelFa,
      summaryFa,
      bottleneckFa,
      strengthsFa,
      topActionTitleFa,
      topActionReasonFa,
      recommendedActionType,
    },
  };
}

export function buildCoverageExpansionPlan(
  lang: PracticeLanguage,
  coverage: CharacterCoverageReport,
  layoutId: KeyboardLayoutId,
  overrides?: KeyOverrideMap
): CorrectivePlan {
  void layoutId;
  void overrides;

  const missingOrWeak = new Set<string>(coverage.priorityMissingChars);
  for (const cat of coverage.categories) {
    for (const w of cat.weak.slice(0, 3)) missingOrWeak.add(w);
  }
  const focus = Array.from(missingOrWeak).slice(0, 8);
  const tokens: string[] = [];

  if (lang === 'fa') {
    const hasZwnj = focus.includes('\u200c') || (coverage.categories.find((c) => c.id === 'zwnj')?.pct ?? 100) < 100;
    const hasPunct = (coverage.categories.find((c) => c.id === 'punctuation')?.pct ?? 100) < 80;
    const hasDigits = (coverage.categories.find((c) => c.id === 'digits')?.pct ?? 100) < 80;
    const hasShifted = (coverage.categories.find((c) => c.id === 'shifted')?.pct ?? 100) < 80;

    if (hasShifted) tokens.push('آسمان', 'آینده', 'ژرف', 'مژده', 'مؤثر', 'سؤال', 'جزئی', 'آرامش');
    if (hasZwnj) tokens.push('می‌روم', 'کتاب‌ها', 'نمی‌دانم', 'برنامه‌نویسی', 'می‌آید', 'گفت‌وگو');
    if (hasPunct) tokens.push('سلام،', 'چطورید؟', 'نکته:', '«دقت»', '(مهم)', 'تلاش؛', 'پایان.');
    if (hasDigits) tokens.push('۱۲۳', '۴۵۶', '۷۸۹۰', '2026', '95%', '1405');

    // Fill with words containing any remaining missing letters
    const letterMissing = coverage.categories.find((c) => c.id === 'letters')?.missing ?? [];
    if (letterMissing.length > 0) {
      const matchingWords = PERSIAN_WORDS.filter((w) =>
        letterMissing.some((ch) => w.includes(ch))
      );
      tokens.push(...matchingWords.slice(0, 10));
    }

    if (tokens.length < 14) {
      tokens.push(...PERSIAN_ZWNJ_WORDS.slice(0, 6), ...PERSIAN_WORDS.slice(0, 10));
    }
  } else {
    const hasUpper = (coverage.categories.find((c) => c.id === 'uppercase')?.pct ?? 100) < 75;
    const hasPunct = (coverage.categories.find((c) => c.id === 'punctuation')?.pct ?? 100) < 80;
    const hasDigits = (coverage.categories.find((c) => c.id === 'digits')?.pct ?? 100) < 80;
    const hasSymbols = (coverage.categories.find((c) => c.id === 'symbols')?.pct ?? 100) < 65;

    if (hasUpper) tokens.push('Shift', 'Quick', 'Focus', 'Zero', 'WPM', 'Jump', 'Exact', 'Key');
    if (hasPunct) tokens.push('Wait,', 'ready?', 'step:', '"calm"', '(test);', 'done.');
    if (hasDigits) tokens.push('123', '456', '7890', '2026', '98%');
    if (hasSymbols) tokens.push('user@dev', '#1', 'a+b=c', '[0]', '{ok}', '<p>', 'f_1', '10$');

    const letterMissing = coverage.categories.find((c) => c.id === 'letters')?.missing ?? [];
    if (letterMissing.length > 0) {
      const matchingWords = ENGLISH_WORDS.filter((w) =>
        letterMissing.some((ch) => w.includes(ch))
      );
      tokens.push(...matchingWords.slice(0, 10));
    }

    if (tokens.length < 14) {
      tokens.push(...ENGLISH_WORDS.slice(0, 14));
    }
  }

  // Shuffle lightly while keeping variety
  const drillText = tokens.slice(0, 24).join(' ');
  const readableFocus = focus
    .slice(0, 6)
    .map((k) => (k === '\u200c' ? 'نیم‌فاصله' : k))
    .join('، ');

  return {
    id: `coverage-${lang}-${Date.now()}`,
    rootCause: 'weak-finger',
    lang,
    titleFa: 'تمرین گسترش دایره کاراکترها',
    coachTipFa:
      readableFocus.length > 0
        ? `این تمرین مخصوص تکمیل کاراکترهای تمرین‌نشده یا ضعیف شماست: ${readableFocus}. با دقت بالا تایپ کنید تا سطح واقعی‌تان دقیق‌تر و بالاتر ثبت شود.`
        : 'تمرین ترکیبی حروف، علائم، اعداد و کلیدهای Shift برای حفظ تسلط جامع.',
    focusKeys: focus,
    drillText,
    targetAccuracy: 95,
    targetWpm: 22,
  };
}

export function buildSmartAcceleratorPlan(
  lang: PracticeLanguage,
  keyStats: Record<string, KeyStats>,
  bigramStats: Record<string, BigramStats>,
  report: GlobalBenchmarkReport
): CorrectivePlan {
  const weakKeys = getWeakKeys(keyStats, lang, 4).map((w) => w.key);
  const slowBigrams = report.slowBigrams.slice(0, 3).map((b) => b.bigram);
  const wordBank =
    lang === 'fa' ? [...PERSIAN_WORDS, ...PERSIAN_ZWNJ_WORDS] : ENGLISH_WORDS;

  const pickedWords: string[] = [];
  const used = new Set<string>();

  // 1. Prioritize real words containing the user's slowest bigrams
  for (const bg of slowBigrams) {
    const matches = wordBank.filter((w) => w.includes(bg));
    for (const m of matches.slice(0, 4)) {
      if (!used.has(m)) {
        used.add(m);
        pickedWords.push(m);
      }
    }
  }

  // 2. Fill with words heavily containing weakest keys
  for (const key of weakKeys) {
    const matches = wordBank.filter((w) => w.includes(key));
    for (const m of matches.slice(0, 4)) {
      if (!used.has(m)) {
        used.add(m);
        pickedWords.push(m);
      }
    }
  }

  // 3. Mix in missing/untested characters when breadth is below 75%
  if (report.coverage.overallPct < 75 && report.coverage.priorityMissingChars.length > 0) {
    const missingExtra =
      lang === 'fa'
        ? ['آرامش،', 'می‌شود؟', '«پژواک»', '۴۲٪', 'گفت‌وگو']
        : ['Focus:', '95%,', 'user_1', '"calm"', 'Shift?'];
    for (const tok of missingExtra) {
      if (!used.has(tok)) {
        used.add(tok);
        pickedWords.push(tok);
      }
    }
  }

  // 4. Fallback balanced fluency words if telemetry is still young
  if (pickedWords.length < 18) {
    const shuffled = [...wordBank].sort(() => Math.random() - 0.5);
    for (const w of shuffled) {
      if (pickedWords.length >= 24) break;
      if (!used.has(w)) {
        used.add(w);
        pickedWords.push(w);
      }
    }
  }

  const finalWords = pickedWords.slice(0, 26);
  const focusParts: string[] = [];
  if (weakKeys.length > 0) {
    focusParts.push(
      `کلیدهای ${weakKeys.map((k) => (k === '\u200c' ? 'نیم‌فاصله' : `«${k}»`)).join('، ')}`
    );
  }
  if (slowBigrams.length > 0) {
    focusParts.push(`گذارهای ${slowBigrams.map((bg) => `«${bg}»`).join('، ')}`);
  }
  if (report.coverage.overallPct < 75) {
    focusParts.push(`گسترش کاراکترها (${report.coverage.overallPct}٪)`);
  }

  const coachTipFa =
    focusParts.length > 0
      ? `برنامه ترکیبی روی ${focusParts.join(' و ')} · ${report.learningZone.titleFa}. بدون عجله و با ریتم یکنواخت تایپ کنید.`
      : `تمرین متعادل برای سنجش دقیق کلیدها و گذارهای دوتایی در سطح ${report.tierFa}.`;

  return {
    id: `accel-${lang}-${Date.now()}`,
    rootCause: 'bigram-transition',
    lang,
    titleFa: 'برنامه شتاب‌دهنده هوشمند',
    coachTipFa,
    focusKeys: weakKeys.length > 0 ? weakKeys : lang === 'fa' ? ['ا', 'ن', 'م'] : ['e', 't', 'a'],
    drillText: finalWords.join(' '),
    targetAccuracy: report.learningZone.targetAccuracy,
    targetWpm:
      report.learningZone.id === 'speed-push'
        ? Math.max(20, report.currentWpm + 3)
        : Math.max(16, report.currentWpm),
  };
}

export interface HolisticGrowthResult {
  plan: CorrectivePlan;
  badgeFa: string;
  reasonFa: string;
  pillarId:
    | 'ceiling-expansion'
    | 'fluency-flow'
    | 'accuracy-leverage'
    | 'endurance-rhythm'
    | 'memory-consolidation'
    | 'peak-velocity';
}

export interface HolisticGrowthInput {
  lang: PracticeLanguage;
  sessions: SessionRecord[];
  keyStats: Record<string, KeyStats>;
  bigramStats: Record<string, BigramStats>;
  trigramStats: Record<string, TrigramStats>;
  errorEvents: ErrorEvent[];
  srDueKeys: string[];
  report: GlobalBenchmarkReport;
  layoutId: KeyboardLayoutId;
  overrides: KeyOverrideMap;
  excludePlan?: CorrectivePlan | null;
  excludeText?: string | null;
  rotationSeed?: number;
}

/**
 * Designs a multi-dimensional, ROI-prioritized training exercise using the user's
 * full report card and latent potential across all dimensions (coverage ceiling,
 * bigram/trigram flow, finger balance, accuracy->WPM leverage, rhythm endurance,
 * spaced-repetition retention, and velocity stretch).
 * Always stays strictly distinct from the immediate single-session corrective drill.
 */
export function buildHolisticGrowthPlan(input: HolisticGrowthInput): HolisticGrowthResult {
  const {
    lang,
    sessions,
    keyStats,
    trigramStats,
    errorEvents,
    srDueKeys,
    report,
    layoutId,
    overrides,
    excludePlan,
    excludeText,
    rotationSeed = 0,
  } = input;

  const langSessions = sessions.filter((s) => s.lang === lang);
  const accGain = estimateAccuracyGainWpm(sessions, lang);
  const rhythm = computeThreePointRhythm(sessions, lang);
  const slowTrigrams = getSlowestTrigrams(trigramStats ?? {}, lang, 6);
  const confusions = computeConfusionMatrixTop(errorEvents ?? [], lang, 5);
  const errSplit = splitCognitiveVsMotorErrors(errorEvents ?? [], lang);
  const fingers = Object.values(
    computeFingerPerformance(keyStats, lang, layoutId, overrides)
  )
    .filter((f) => f.attempts >= 4)
    .sort((a, b) => a.accuracy - b.accuracy || b.avgLatencyMs - a.avgLatencyMs);
  const weakKeysAll = getWeakKeys(keyStats, lang, 8).map((w) => w.key);

  const excludedKeys = new Set(excludePlan?.focusKeys ?? []);
  const excludedTextNorm = (excludePlan?.drillText ?? '').trim();
  const excludedLastTextNorm = (excludeText ?? '').trim();
  const excludedWordSet = new Set(
    `${excludedTextNorm} ${excludedLastTextNorm}`.split(/\s+/).filter((w) => w.length > 0)
  );

  const wordBank =
    lang === 'fa' ? [...PERSIAN_WORDS, ...PERSIAN_ZWNJ_WORDS] : ENGLISH_WORDS;

  // Score each strategic growth pillar by expected acceleration ROI (highest level in shortest time)
  const coverageGap = Math.max(0, 100 - report.coverage.overallPct);
  const accLeverageWpm = accGain?.gainWpm ?? 0;
  const rhythmDrop = rhythm ? Math.max(0, rhythm.start - rhythm.end) : 0;
  const avgConsistency =
    langSessions.length > 0
      ? langSessions.slice(0, 6).reduce((s, r) => s + r.consistency, 0) /
        Math.min(6, langSessions.length)
      : 80;

  type PillarId = HolisticGrowthResult['pillarId'];
  interface ScoredPillar {
    id: PillarId;
    score: number;
    badgeFa: string;
    titleFa: string;
    reasonFa: string;
    targetAcc: number;
    targetWpm: number;
    focusKeys: string[];
    tokens: () => string[];
  }

  const pickFresh = (pool: string[], maxCount: number, used: Set<string>): string[] => {
    const out: string[] = [];
    // Prefer words NOT present in the corrective drill so the two exercises are unmistakably different
    const fresh = pool.filter((w) => !excludedWordSet.has(w) && !used.has(w));
    const fallback = pool.filter((w) => !used.has(w));
    for (const src of [fresh, fallback]) {
      for (const w of src) {
        if (out.length >= maxCount) break;
        if (!used.has(w)) {
          used.add(w);
          out.push(w);
        }
      }
      if (out.length >= maxCount) break;
    }
    return out;
  };

  const secondaryWeakKeys = weakKeysAll.filter((k) => !excludedKeys.has(k));
  const weakestFinger = fingers[0];
  const fingerNoteFa = weakestFinger
    ? `${FINGER_INFO[weakestFinger.finger].labelFa} (${weakestFinger.accuracy}%)`
    : '';

  const pillars: ScoredPillar[] = [];

  // Pillar 1: Ceiling Expansion (character repertoire breadth unlocks true percentile ceiling)
  if (coverageGap > 8 || report.coverage.priorityMissingChars.length > 0) {
    const missingScore =
      report.coverage.overallPct < 60
        ? 92 + Math.min(20, (60 - report.coverage.overallPct) * 0.6)
        : report.coverage.overallPct < 80
          ? 70 + (80 - report.coverage.overallPct) * 0.9
          : 38 + coverageGap * 0.5;
    const missingCats = report.coverage.categories
      .filter((c) => c.pct < 85)
      .sort((a, b) => a.pct - b.pct);
    const catLabels = missingCats.slice(0, 2).map((c) => c.labelFa).join(' و ');

    pillars.push({
      id: 'ceiling-expansion',
      score: missingScore,
      badgeFa: 'ارتقای سقف مهارت',
      titleFa: 'برنامه شتاب‌دهنده گسترش دامنه کلیدها',
      reasonFa: `پوشش فعلی ${report.coverage.overallPct}% است${catLabels ? `؛ تکمیل ${catLabels}` : ''} سریع‌ترین راه برای آزادسازی پتانسیل ${report.potential.potentialWpm} WPM است.`,
      targetAcc: 95,
      targetWpm: Math.max(18, report.currentWpm),
      focusKeys: report.coverage.priorityMissingChars.slice(0, 5),
      tokens: () => {
        const used = new Set<string>();
        const out: string[] = [];
        const hasMissing = (id: string) => (missingCats.find((c) => c.id === id)?.pct ?? 100) < 85;
        if (lang === 'fa') {
          if (hasMissing('zwnj')) out.push(...pickFresh(['می‌نویسم', 'پیشنهادهای', 'توسعه‌دهنده', 'چشم‌انداز', 'می‌شود', 'گفت‌وگوی', 'بازگشت‌ها'], 6, used));
          if (hasMissing('shifted')) out.push(...pickFresh(['آزادی', 'آفرینش', 'ژرفنا', 'مؤفقیت', 'تأثیرگذار', 'مسئولیت', 'پژوهش'], 6, used));
          if (hasMissing('punctuation')) out.push(...pickFresh(['«دقت»،', 'آماده؟', 'قدم‌بعدی:', 'سرعت؛', '(تمرین)', 'ادامه.'], 5, used));
          if (hasMissing('digits')) out.push(...pickFresh(['۱۴۰۵', '۲۵۰', '۹۸٪', '۳۶۵', '72%', '2026'], 4, used));
          const missLetters = report.coverage.categories.find((c) => c.id === 'letters')?.missing ?? [];
          if (missLetters.length > 0) {
            out.push(...pickFresh(wordBank.filter((w) => missLetters.some((ch) => w.includes(ch))), 7, used));
          }
        } else {
          if (hasMissing('uppercase')) out.push(...pickFresh(['Momentum', 'Velocity', 'Precision', 'Keyboard', 'Upgrade', 'Quantum', 'Rhythm'], 6, used));
          if (hasMissing('digits')) out.push(...pickFresh(['2026', '98%', '450', '10x', '365', '720'], 4, used));
          if (hasMissing('symbols')) out.push(...pickFresh(['dev@io', 'v2.5', 'a+b=c', '#goal', '[idx]', '{ok}', 'rate$'], 5, used));
          if (hasMissing('punctuation')) out.push(...pickFresh(['Focus:', 'ready?', '"steady"', 'flow;', '(fast),', 'done.'], 5, used));
          const missLetters = report.coverage.categories.find((c) => c.id === 'letters')?.missing ?? [];
          if (missLetters.length > 0) {
            out.push(...pickFresh(wordBank.filter((w) => missLetters.some((ch) => w.includes(ch))), 7, used));
          }
        }
        if (out.length < 22) {
          out.push(...pickFresh([...wordBank].reverse(), 24 - out.length, used));
        }
        return out.slice(0, 24);
      },
    });
  }

  // Pillar 2: Fluency & Motor Flow (slowest trigrams + bigrams + weakest finger)
  const slowBg = report.slowBigrams.slice(0, 4).map((b) => b.bigram);
  const slowTri = slowTrigrams.slice(0, 4).map((t) => t.trigram);
  if (slowTri.length > 0 || slowBg.length > 0 || weakestFinger) {
    const flowScore =
      62 +
      Math.min(18, slowTri.length * 4) +
      Math.min(14, slowBg.length * 3) +
      (report.potential.latentGapWpm >= 6 ? 12 : 4) +
      ((accGain?.gainWpm ?? 0) <= 2 ? 12 : 0);

    const flowDetail = [
      slowTri.length > 0 ? `سه‌تایی‌های ${slowTri.slice(0, 2).map((t) => `«${t}»`).join('، ')}` : '',
      slowBg.length > 0 ? `دوتایی‌های ${slowBg.slice(0, 2).map((b) => `«${b}»`).join('، ')}` : '',
      fingerNoteFa ? `تقویت ${fingerNoteFa}` : '',
    ]
      .filter(Boolean)
      .join(' · ');

    pillars.push({
      id: 'fluency-flow',
      score: flowScore,
      badgeFa: 'روانی حرکتی',
      titleFa: 'تمرین شتاب‌دهنده گذارهای چندکلیدی',
      reasonFa: `تمرکز روی ${flowDetail || 'گذارهای کند انگشتان'} برای جهش مستقیم از ${report.currentWpm} به پتانسیل ${report.potential.potentialWpm} WPM.`,
      targetAcc: Math.min(96, Math.max(93, report.learningZone.targetAccuracy)),
      targetWpm: Math.max(20, report.currentWpm + 2),
      focusKeys: secondaryWeakKeys.slice(0, 4),
      tokens: () => {
        const used = new Set<string>();
        const out: string[] = [];
        for (const tri of slowTri) {
          out.push(...pickFresh(wordBank.filter((w) => w.includes(tri)), 3, used));
        }
        for (const bg of slowBg) {
          out.push(...pickFresh(wordBank.filter((w) => w.includes(bg)), 3, used));
        }
        // Blend in secondary weak keys that are NOT the corrective drill's focus
        for (const k of secondaryWeakKeys.slice(0, 3)) {
          out.push(...pickFresh(wordBank.filter((w) => w.includes(k)), 3, used));
        }
        if (out.length < 22) {
          out.push(...pickFresh([...wordBank].sort((a, b) => b.length - a.length), 24 - out.length, used));
        }
        return out.slice(0, 24);
      },
    });
  }

  // Pillar 3: Accuracy-to-WPM Leverage (distinct from narrow error fix; targets high-risk cadence)
  if (accLeverageWpm >= 2 || confusions.length > 0) {
    const leverageScore =
      52 + Math.min(42, accLeverageWpm * 6) + (errSplit.cognitive > errSplit.motor ? 8 : 4);
    const errTypeLabel =
      errSplit.cognitive > errSplit.motor
        ? 'کاهش مکث شناختی و تردید'
        : 'دقت حرکتی و کنترل ریتم';
    pillars.push({
      id: 'accuracy-leverage',
      score: leverageScore,
      badgeFa: 'اهرم دقت بر سرعت',
      titleFa: 'تمرین تثبیت دقت با بیشترین اثر روی سرعت',
      reasonFa:
        accLeverageWpm > 0
          ? `بالا بردن دقت تا ۹۸٪ حدود +${accLeverageWpm} WPM به سرعت واقعی اضافه می‌کند · ${errTypeLabel}.`
          : `${errTypeLabel} با تمرکز بر واژه‌های ترکیبی و پیشگیری از لغزش‌های پرتکرار.`,
      targetAcc: 97,
      targetWpm: Math.max(16, report.currentWpm),
      focusKeys: secondaryWeakKeys.slice(0, 4),
      tokens: () => {
        const used = new Set<string>();
        const out: string[] = [];
        // Use secondary confusion targets and balanced medium-length real words
        const altTargets = confusions
          .map((c) => c.expected)
          .filter((ch) => ch !== ' ' && !excludedKeys.has(ch));
        for (const ch of altTargets.slice(0, 3)) {
          out.push(...pickFresh(wordBank.filter((w) => w.includes(ch)), 4, used));
        }
        const balanced = wordBank.filter((w) => w.length >= 4 && w.length <= 7);
        out.push(...pickFresh(balanced, 24 - out.length, used));
        if (out.length < 22) {
          out.push(...pickFresh(wordBank, 24 - out.length, used));
        }
        return out.slice(0, 24);
      },
    });
  }

  // Pillar 4: Endurance & Rhythm Stabilization (addresses fatigue drop & low consistency)
  if (rhythmDrop >= 3 || avgConsistency < 78) {
    const rhythmScore = 50 + Math.min(28, rhythmDrop * 4) + Math.max(0, 82 - avgConsistency);
    pillars.push({
      id: 'endurance-rhythm',
      score: rhythmScore,
      badgeFa: 'استقامت و ریتم',
      titleFa: 'تمرین ریتم پایدار و رفع افت پایان دور',
      reasonFa:
        rhythmDrop >= 3
          ? `در کارنامه شما افت سرعت ${rhythmDrop} WPM بین آغاز تا پایان دور دیده می‌شود؛ این تمرین ریتم یکنواخت می‌سازد.`
          : `ثبات ریتم فعلی ${Math.round(avgConsistency)}% است؛ یکنواختی ضربه‌ها سرعت خالص را پایدارتر بالا می‌برد.`,
      targetAcc: 95,
      targetWpm: Math.max(18, report.currentWpm + 1),
      focusKeys: secondaryWeakKeys.slice(0, 3),
      tokens: () => {
        const used = new Set<string>();
        const cadenceWords = wordBank.filter((w) => w.length >= 5);
        const out = pickFresh(cadenceWords, 26, used);
        if (out.length < 22) {
          out.push(...pickFresh(wordBank, 26 - out.length, used));
        }
        return out.slice(0, 26);
      },
    });
  }

  // Pillar 5: Memory Consolidation (Spaced Repetition due keys distinct from immediate fix)
  const freshDueKeys = srDueKeys.filter((k) => !excludedKeys.has(k));
  if (freshDueKeys.length > 0) {
    const srScore = 55 + Math.min(26, freshDueKeys.length * 5);
    pillars.push({
      id: 'memory-consolidation',
      score: srScore,
      badgeFa: 'تثبیت بلندمدت',
      titleFa: 'مرور ترکیبی برای تثبیت حافظه عضلانی',
      reasonFa: `${freshDueKeys.length} کلید آماده مرور زمان‌بندی‌شده است تا دستاوردهای قبلی افت نکنند.`,
      targetAcc: 95,
      targetWpm: Math.max(16, report.currentWpm),
      focusKeys: freshDueKeys.slice(0, 5),
      tokens: () => {
        const used = new Set<string>();
        const out: string[] = [];
        for (const k of freshDueKeys.slice(0, 5)) {
          out.push(...pickFresh(wordBank.filter((w) => w.includes(k)), 4, used));
        }
        if (out.length < 22) {
          out.push(...pickFresh(wordBank, 24 - out.length, used));
        }
        return out.slice(0, 24);
      },
    });
  }

  // Pillar 6: Peak Velocity Stretch (always available as high-speed accelerator!)
  pillars.push({
    id: 'peak-velocity',
    score:
      report.hasData && report.coverage.overallPct >= 75 && accLeverageWpm <= 3
        ? 78
        : report.hasData
          ? 48
          : 60,
    badgeFa: 'پرش سرعت',
    titleFa: 'تمرین پیشروی به سوی سقف سرعت',
    reasonFa: report.hasData
      ? `با تکیه بر نقاط قوت شما برای عبور از ${report.currentWpm} WPM به سمت پتانسیل ${report.potential.potentialWpm} WPM طراحی شده.`
      : 'سنجش جامع و چندبعدی روی کلیدها و گذارهای پرتکرار برای ترسیم سریع‌ترین مسیر رشد.',
    targetAcc: 94,
    targetWpm: Math.max(22, report.currentWpm + 4),
    focusKeys: weakKeysAll.filter((k) => !excludedKeys.has(k)).slice(0, 3),
    tokens: () => {
      const used = new Set<string>();
      const commonFast = wordBank.filter((w) => w.length >= 3 && w.length <= 6);
      // Use deterministic-ish shifted order so each click gives fresh text
      const shift = Math.abs(rotationSeed * 7) % Math.max(1, commonFast.length);
      const rotated = [...commonFast.slice(shift), ...commonFast.slice(0, shift)];
      return pickFresh(rotated, 26, used);
    },
  });

  // Sort by highest ROI priority score, then softly rotate among top 2 on repeated clicks
  pillars.sort((a, b) => b.score - a.score);
  const topPool = pillars.slice(0, Math.min(3, pillars.length));
  const chosenIdx = rotationSeed % topPool.length;
  let chosen = topPool[chosenIdx];
  let drillTokens = chosen.tokens();

  // Safety guarantee: NEVER return identical drillText as the suggested corrective drill!
  const candidateText = drillTokens.join(' ').trim();
  if (
    (excludedTextNorm && candidateText === excludedTextNorm) ||
    (excludedLastTextNorm && candidateText === excludedLastTextNorm)
  ) {
    const alt = pillars.find((p) => p.id !== chosen.id) ?? chosen;
    chosen = alt;
    const altUsed = new Set<string>();
    const freshBank = pickFresh(
      [...wordBank.slice(Math.floor(wordBank.length / 2)), ...wordBank.slice(0, Math.floor(wordBank.length / 2))],
      24,
      altUsed
    );
    drillTokens = freshBank;
  }

  // Blend in 2-3 high-value words from the runner-up pillar for true holistic cross-training
  const runnerUp = pillars.find((p) => p.id !== chosen.id);
  if (runnerUp && drillTokens.length >= 6) {
    const existing = new Set(drillTokens);
    const extras = runnerUp.tokens().filter((w) => !existing.has(w) && !excludedWordSet.has(w));
    if (extras.length > 0) {
      drillTokens = [...drillTokens.slice(0, Math.max(18, drillTokens.length - 4)), ...extras.slice(0, 4)];
    }
  }

  const finalDrillText = drillTokens.slice(0, 26).join(' ');
  const combinedReason = runnerUp
    ? `${chosen.reasonFa} (همراه با تقویت تکمیلی: ${runnerUp.badgeFa})`
    : chosen.reasonFa;

  return {
    pillarId: chosen.id,
    badgeFa: chosen.badgeFa,
    reasonFa: combinedReason,
    plan: {
      id: `holistic-${chosen.id}-${lang}-${Date.now()}`,
      rootCause: 'bigram-transition',
      lang,
      titleFa: chosen.titleFa,
      coachTipFa: combinedReason,
      focusKeys: chosen.focusKeys,
      drillText: finalDrillText,
      targetAccuracy: chosen.targetAcc,
      targetWpm: chosen.targetWpm,
    },
  };
}
