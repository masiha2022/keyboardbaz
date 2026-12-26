import type { BigramStats, KeyStats, PracticeLanguage, SessionRecord } from '../types';
import { areTypingCharsEquivalent, getAsciiDigit } from '../data/keyboardLayouts';

export interface BidiRun {
  text: string;
  startIdx: number;
  dir: 'rtl' | 'ltr';
}

// Strict Persian/Arabic letters (excludes Persian ۰-۹, Arabic ٠-٩ digits and punctuation ٬٫٪،؛؟)
export function isPersianLetter(ch: string): boolean {
  return /[\u0621-\u064A\u0671-\u06D3\u06FA-\u06FC]/.test(ch);
}

const LTR_CORE_RE = /[0-9\u06F0-\u06F9\u0660-\u0669A-Za-z]/;
const LTR_INNER_PUNCT_RE = /[.:,/\-+*=_%٪٬٫@#&]/;
const LTR_TRAILING_PUNCT_RE = /[%٪]/;

/**
 * Splits a word token into isolated BiDi runs so numbers, dates, times,
 * percentages, and Latin identifiers always render and type LTR inside RTL text.
 */
export function splitTokenIntoBidiRuns(text: string, baseDir: 'rtl' | 'ltr'): BidiRun[] {
  const chars = Array.from(text);
  if (chars.length === 0) return [];
  if (baseDir === 'ltr') {
    return [{ text, startIdx: 0, dir: 'ltr' }];
  }

  const runs: BidiRun[] = [];
  let i = 0;

  while (i < chars.length) {
    if (LTR_CORE_RE.test(chars[i])) {
      const start = i;
      i++;
      while (i < chars.length) {
        if (LTR_CORE_RE.test(chars[i])) {
          i++;
          continue;
        }
        if (LTR_TRAILING_PUNCT_RE.test(chars[i])) {
          i++;
          continue;
        }
        if (
          LTR_INNER_PUNCT_RE.test(chars[i]) &&
          i + 1 < chars.length &&
          LTR_CORE_RE.test(chars[i + 1])
        ) {
          i++;
          continue;
        }
        break;
      }
      runs.push({
        text: chars.slice(start, i).join(''),
        startIdx: start,
        dir: 'ltr',
      });
    } else {
      const start = i;
      i++;
      while (i < chars.length && !LTR_CORE_RE.test(chars[i])) {
        i++;
      }
      runs.push({
        text: chars.slice(start, i).join(''),
        startIdx: start,
        dir: 'rtl',
      });
    }
  }

  return runs;
}

/**
 * Checks whether a user-typed character matches an expected character,
 * reusing the single source of truth from keyboardLayouts (plus optional
 * numeric separator equivalence for Persian decimal/thousands marks).
 */
export function isCharMatch(
  typed: string,
  expected: string,
  lang: PracticeLanguage,
  options?: { allowNumericSeparators?: boolean }
): boolean {
  if (areTypingCharsEquivalent(typed, expected, lang)) return true;
  if (lang === 'fa' && options?.allowNumericSeparators) {
    if ((typed === ',' && expected === '٬') || (typed === '٬' && expected === ',')) return true;
    if ((typed === '.' && expected === '٫') || (typed === '٫' && expected === '.')) return true;
  }
  return false;
}

/**
 * Counts how many leading characters of `input` match `target` using
 * layout-aware equivalence rules (e.g. Persian/ASCII digits and %/٪ in fa mode).
 */
export function countEquivalentPrefix(
  target: string,
  input: string,
  lang: PracticeLanguage
): number {
  const tChars = Array.from(target);
  const iChars = Array.from(input);
  let i = 0;
  while (i < tChars.length && i < iChars.length && isCharMatch(iChars[i], tChars[i], lang)) {
    i++;
  }
  return i;
}

/**
 * Checks if an entire string matches a target string under language-aware equivalence.
 */
export function isEquivalentText(
  input: string,
  target: string,
  lang: PracticeLanguage
): boolean {
  const tChars = Array.from(target);
  const iChars = Array.from(input);
  if (tChars.length !== iChars.length) return false;
  return countEquivalentPrefix(target, input, lang) === tChars.length;
}

/**
 * Returns the user's LOCAL calendar date key (YYYY-MM-DD), fixing UTC rollover bugs
 * (e.g. Iran UTC+3:30 previously flipped Daily Challenge at 03:30 AM instead of midnight).
 */
export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getLocalDaysDiff(earlierDate: Date, laterDate: Date = new Date()): number {
  const a = new Date(earlierDate.getFullYear(), earlierDate.getMonth(), earlierDate.getDate());
  const b = new Date(laterDate.getFullYear(), laterDate.getMonth(), laterDate.getDate());
  return Math.round((b.getTime() - a.getTime()) / (24 * 60 * 60 * 1000));
}

export function hasDigitChar(text: string): boolean {
  for (const ch of text) {
    if (getAsciiDigit(ch) !== null) return true;
  }
  return false;
}

export interface BackspaceCostEstimate {
  secondsLost: number;
  wpmLost: number;
  noteFa: string;
}

/**
 * Estimates time & effective WPM lost to Backspace corrections in a single session.
 */
export function estimateBackspaceCost(session: SessionRecord): BackspaceCostEstimate {
  const bs = session.backspaceCount ?? 0;
  if (bs <= 0 || session.durationSec <= 1) {
    return {
      secondsLost: 0,
      wpmLost: 0,
      noteFa: 'بدون نیاز به پاک‌کردن؛ جریان تایپ کاملاً تمیز بود.',
    };
  }
  const avgSecPerKey = 0.28 + Math.min(0.45, Math.max(0.08, (60 / Math.max(12, session.wpm)) * 0.25));
  const secondsLost = Math.round(bs * avgSecPerKey * 10) / 10;
  const reducedMinutes = Math.max(0.05, (session.durationSec - Math.min(secondsLost, session.durationSec * 0.45)) / 60);
  const potentialWpm = Math.round(session.totalChars / 5 / reducedMinutes);
  const wpmLost = Math.max(0, potentialWpm - session.wpm);
  return {
    secondsLost,
    wpmLost,
    noteFa:
      wpmLost > 0
        ? `کاهش ${bs} بار Backspace حدود ${secondsLost} ثانیه صرفه‌جویی می‌کرد (+${wpmLost} WPM).`
        : `${bs} بار اصلاح ثبت شد؛ برای سرعت بیشتر، از Ctrl+Backspace برای پاک‌کردن یکجا استفاده کنید.`,
  };
}

/**
 * Computes a simple trailing moving average for smoothing noisy WPM histories.
 */
export function computeMovingAverage(values: number[], windowSize = 5): number[] {
  if (values.length === 0) return [];
  const w = Math.max(1, windowSize);
  return values.map((_, idx) => {
    const start = Math.max(0, idx - w + 1);
    const slice = values.slice(start, idx + 1);
    return Math.round((slice.reduce((sum, v) => sum + v, 0) / slice.length) * 10) / 10;
  });
}

export interface GoalEtaEstimate {
  targetWpm: number;
  currentAvgWpm: number;
  weeklyGainWpm: number;
  estimatedDays: number | null;
  summaryFa: string;
}

/**
 * Predicts realistic days to reach the next milestone WPM based on recent trend.
 */
export function estimateDaysToGoal(
  sessions: SessionRecord[],
  lang: PracticeLanguage
): GoalEtaEstimate | null {
  const langSessions = sessions
    .filter((s) => s.lang === lang && s.wpm > 0)
    .slice()
    .sort((a, b) => a.timestamp - b.timestamp);

  if (langSessions.length < 3) return null;

  const recent = langSessions.slice(-6);
  const currentAvgWpm = Math.round(recent.reduce((s, r) => s + r.wpm, 0) / recent.length);
  const milestoneStep = currentAvgWpm < 30 ? 10 : currentAvgWpm < 60 ? 10 : 15;
  const targetWpm = Math.ceil((currentAvgWpm + 1) / milestoneStep) * milestoneStep;

  const earliest = langSessions[0];
  const latest = langSessions[langSessions.length - 1];
  const spanDays = Math.max(1, (latest.timestamp - earliest.timestamp) / (24 * 60 * 60 * 1000));
  const earlySlice = langSessions.slice(0, Math.max(1, Math.min(4, Math.floor(langSessions.length / 2))));
  const earlyAvg = earlySlice.reduce((s, r) => s + r.wpm, 0) / earlySlice.length;
  const rawGain = currentAvgWpm - earlyAvg;
  const weeklyGainWpm = Math.round(((rawGain / Math.max(7, spanDays)) * 7) * 10) / 10;

  if (weeklyGainWpm <= 0.4) {
    return {
      targetWpm,
      currentAvgWpm,
      weeklyGainWpm,
      estimatedDays: null,
      summaryFa: `هدف بعدی ${targetWpm} WPM است. با روزی ۱۰ دقیقه تمرین متمرکز روی دقت ۹۶٪+، شیب رشد دوباره مثبت می‌شود.`,
    };
  }

  const gap = Math.max(1, targetWpm - currentAvgWpm);
  const estimatedDays = Math.max(2, Math.min(180, Math.round((gap / weeklyGainWpm) * 7)));
  return {
    targetWpm,
    currentAvgWpm,
    weeklyGainWpm,
    estimatedDays,
    summaryFa: `با روند فعلی (+${weeklyGainWpm} WPM در هفته)، حدود ${estimatedDays} روز تا سطح ${targetWpm} WPM فاصله دارید.`,
  };
}

export interface SelfComparison30d {
  pastAvgWpm: number;
  nowAvgWpm: number;
  wpmDelta: number;
  pastAvgAcc: number;
  nowAvgAcc: number;
  accDelta: number;
  labelFa: string;
}

/**
 * Compares the user's current form against their older baseline (up to 30 days ago).
 */
export function computeSelfComparison30d(
  sessions: SessionRecord[],
  lang: PracticeLanguage
): SelfComparison30d | null {
  const sorted = sessions
    .filter((s) => s.lang === lang && s.wpm > 0)
    .slice()
    .sort((a, b) => a.timestamp - b.timestamp);

  if (sorted.length < 4) return null;

  const nowTs = Date.now();
  const cutoff = nowTs - 30 * 24 * 60 * 60 * 1000;
  const olderCandidates = sorted.filter((s) => s.timestamp <= nowTs - 7 * 24 * 60 * 60 * 1000 && s.timestamp >= cutoff);
  const pastSlice = olderCandidates.length >= 2 ? olderCandidates.slice(0, 5) : sorted.slice(0, Math.min(4, Math.floor(sorted.length / 2)));
  const nowSlice = sorted.slice(-Math.min(5, Math.max(2, Math.floor(sorted.length / 2))));

  const pastAvgWpm = Math.round(pastSlice.reduce((s, r) => s + r.wpm, 0) / pastSlice.length);
  const nowAvgWpm = Math.round(nowSlice.reduce((s, r) => s + r.wpm, 0) / nowSlice.length);
  const pastAvgAcc = Math.round(pastSlice.reduce((s, r) => s + r.accuracy, 0) / pastSlice.length);
  const nowAvgAcc = Math.round(nowSlice.reduce((s, r) => s + r.accuracy, 0) / nowSlice.length);
  const wpmDelta = nowAvgWpm - pastAvgWpm;
  const accDelta = nowAvgAcc - pastAvgAcc;

  const labelFa =
    olderCandidates.length >= 2 ? 'مقایسه با هفته تا ۳۰ روز پیش' : 'مقایسه با شروع مسیر شما';

  return {
    pastAvgWpm,
    nowAvgWpm,
    wpmDelta,
    pastAvgAcc,
    nowAvgAcc,
    accDelta,
    labelFa,
  };
}

export interface WeeklyCoachSummary {
  sessionsCount: number;
  biggestWinFa: string;
  habitToPolishFa: string;
  nextGoalFa: string;
}

export function buildWeeklyCoachSummary(
  sessions: SessionRecord[],
  keyStats: Record<string, KeyStats>,
  bigramStats: Record<string, BigramStats>,
  lang: PracticeLanguage
): WeeklyCoachSummary | null {
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const recent = sessions.filter((s) => s.lang === lang && s.timestamp >= weekAgo);
  if (recent.length === 0) return null;

  const bestWpm = recent.reduce((m, s) => Math.max(m, s.wpm), 0);
  const avgAcc = Math.round(recent.reduce((s, r) => s + r.accuracy, 0) / recent.length);
  const avgCons = Math.round(recent.reduce((s, r) => s + r.consistency, 0) / recent.length);

  const weakestKey = Object.values(keyStats)
    .filter((k) => k.lang === lang && k.attempts >= 5 && k.key !== ' ')
    .sort((a, b) => a.ewmaAccuracy - b.ewmaAccuracy)[0];

  const slowestBg = Object.values(bigramStats)
    .filter((b) => b.lang === lang && b.attempts >= 4)
    .sort((a, b) => b.totalLatencyMs / b.attempts - a.totalLatencyMs / a.attempts)[0];

  const biggestWinFa =
    avgAcc >= 96
      ? `در ${recent.length} جلسه اخیر دقت عالی ${avgAcc}٪ و اوج سرعت ${bestWpm} WPM ثبت کردید.`
      : `در این هفته ${recent.length} جلسه تمرین منظم داشتید و تا ${bestWpm} WPM پیش رفتید.`;

  const habitToPolishFa = weakestKey && weakestKey.ewmaAccuracy < 0.92
    ? `کلید «${weakestKey.key === '\u200c' ? 'نیم‌فاصله' : weakestKey.key}» با دقت ${Math.round(weakestKey.ewmaAccuracy * 100)}٪ بیشترین فضا را برای صیقل دادن دارد.`
    : slowestBg
      ? `گذار «${slowestBg.bigram}» کمی مکث دارد؛ دو دقیقه تمرین ریتمیک روان‌ترش می‌کند.`
      : `ثبات ریتم (${avgCons}٪) خوب است؛ مراقب شتاب‌زدگی در انتهای جمله‌ها باشید.`;

  const nextGoalFa =
    avgAcc < 95
      ? 'هدف هفته بعد: رساندن میانگین دقت به ۹۵٪+ حتی با کمی کاهش سرعت.'
      : `هدف هفته بعد: تثبیت سرعت بالای ${Math.max(bestWpm - 3, Math.round(bestWpm * 0.95))} WPM با دقت ۹۶٪+.`;

  return {
    sessionsCount: recent.length,
    biggestWinFa,
    habitToPolishFa,
    nextGoalFa,
  };
}

/**
 * Generates a calm, human, caring veteran-coach message after a session finishes.
 */
export function getVeteranCoachMessage(
  session: SessionRecord,
  isNewPb: boolean
): string {
  if (isNewPb && session.accuracy >= 95) {
    return 'رکورد شخصی جدید با دقت عالی! این دقیقاً همان ترکیبِ سرعت و کنترل است که حافظه عضلانی را می‌سازد.';
  }
  if (isNewPb) {
    return 'سرعت جدیدی ثبت کردید؛ یک راند آرام‌تر بزنید تا همین سرعت با دقت بالای ۹۵٪ قفل شود.';
  }
  if (session.accuracy < 90) {
    return 'نگران سرعت نباشید؛ افت موقت سرعت برای درست‌کردن مسیر انگشت‌ها نشانه پیشرفت واقعی است، نه پسرفت. این دور را آرام‌تر تکرار کنید.';
  }
  if (session.accuracy >= 98) {
    return 'کنترل فوق‌العاده‌ای داشتید (۹۸٪+). حالا می‌توانید در جلسه بعدی حدود ۵٪ با اطمینان بیشتری سرعت بگیرید.';
  }
  if ((session.fatigueDelta ?? 0) <= -6) {
    return 'در پایان متن کمی خستگی دیده شد؛ دو دقیقه استراحت کوتاه و رهاسازی مچ‌ها معجزه می‌کند.';
  }
  if (session.consistency >= 85) {
    return 'ریتم بسیار یکدست و حرفه‌ای بود؛ همین پیوستگی را حفظ کنید، سرعت خودش می‌آید.';
  }
  return 'جلسه تمیز و مفیدی بود. همین‌قدر برای الان عالی است؛ اگر انرژی دارید یک تمرین کوتاه ۳ دقیقه‌ای روی کلیدهای ضعیف بزنید.';
}

/**
 * Formats seconds as concise Persian/numeric string (e.g. "42.5s" or "1m 18s").
 */
export function formatDurationShort(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0s';
  if (sec < 60) return `${sec.toFixed(1)}s`;
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return `${m}m ${s}s`;
}

export interface RoiActionItem {
  id: string;
  minutes: number;
  estimatedWpmGain: number;
  titleFa: string;
  reasonFa: string;
  mode: 'adaptive' | 'numbers' | 'symbols' | 'zwnj' | 'bigrams' | 'accuracy';
}

/**
 * Computes top ROI-ranked micro-practice recommendations ("5 minutes here = biggest jump").
 */
export function computeRoiActions(
  sessions: SessionRecord[],
  keyStats: Record<string, KeyStats>,
  bigramStats: Record<string, BigramStats>,
  lang: PracticeLanguage
): RoiActionItem[] {
  const recent = sessions.filter((s) => s.lang === lang).slice(0, 8);
  const avgAcc = recent.length > 0 ? recent.reduce((s, r) => s + r.accuracy, 0) / recent.length : 95;
  const weakKeys = Object.values(keyStats)
    .filter((k) => k.lang === lang && k.attempts >= 5 && k.ewmaAccuracy < 0.92 && k.key !== ' ')
    .sort((a, b) => a.ewmaAccuracy - b.ewmaAccuracy);

  const slowBgs = Object.values(bigramStats)
    .filter((b) => b.lang === lang && b.attempts >= 4)
    .sort((a, b) => b.totalLatencyMs / b.attempts - a.totalLatencyMs / a.attempts);

  const actions: RoiActionItem[] = [];

  if (avgAcc < 95) {
    actions.push({
      id: 'roi-acc',
      minutes: 4,
      estimatedWpmGain: Math.max(2, Math.round((96 - avgAcc) * 0.7)),
      titleFa: '۴ دقیقه تثبیت دقت بالای ۹۶٪',
      reasonFa: `دقت فعلی (${Math.round(avgAcc)}٪) بخشی از سرعت واقعی را با مکث و Backspace هدر می‌دهد.`,
      mode: 'accuracy',
    });
  }

  if (lang === 'fa') {
    const zwnjStat = keyStats[`fa:\u200c`];
    if (!zwnjStat || zwnjStat.attempts < 10 || zwnjStat.ewmaAccuracy < 0.92) {
      actions.push({
        id: 'roi-zwnj',
        minutes: 3,
        estimatedWpmGain: 2,
        titleFa: '۳ دقیقه روان‌سازی نیم‌فاصله (Shift+Space)',
        reasonFa: 'نیم‌فاصله در متن‌های واقعی فارسی پرتکرار است و تسلط بر آن مکث میانه کلمه را صفر می‌کند.',
        mode: 'zwnj',
      });
    }
  }

  if (slowBgs.length > 0) {
    const topBg = slowBgs[0];
    const avgMs = Math.round(topBg.totalLatencyMs / topBg.attempts);
    actions.push({
      id: 'roi-bg',
      minutes: 5,
      estimatedWpmGain: Math.max(2, Math.min(6, Math.round((avgMs - 170) / 55))),
      titleFa: `۵ دقیقه گذار سریع «${topBg.bigram}»`,
      reasonFa: `این دوتایی الان به‌طور میانگین ${avgMs}ms طول می‌کشد؛ روان‌سازی آن ضرباهنگ کل جمله را بالا می‌برد.`,
      mode: 'bigrams',
    });
  }

  if (weakKeys.length > 0) {
    const labels = weakKeys
      .slice(0, 3)
      .map((k) => (k.key === '\u200c' ? 'نیم‌فاصله' : k.key))
      .join('، ');
    actions.push({
      id: 'roi-weak',
      minutes: 4,
      estimatedWpmGain: 3,
      titleFa: `۴ دقیقه ترمیم کلیدهای ${labels}`,
      reasonFa: 'برطرف‌کردن ضعف‌ترین کلیدها بالاترین بازده کوتاه‌مدت را برای حذف توقف‌های ناگهانی دارد.',
      mode: 'adaptive',
    });
  }

  return actions.slice(0, 3);
}
