import type {
  BigramStats,
  CorrectivePlan,
  DiagnosticInsight,
  ErrorEvent,
  FingerId,
  KeyOverrideMap,
  KeyStats,
  KeyboardLayoutId,
  PracticeLanguage,
} from '../types';
import {
  ANSI_ROWS,
  FINGER_INFO,
  findTargetKeyForChar,
  getPhysicalKeyDef,
} from '../data/keyboardLayouts';
import {
  ENGLISH_WORDS,
  PERSIAN_WORDS,
  PERSIAN_ZWNJ_WORDS,
} from '../data/wordBanks';
import { computeFingerPerformance } from './adaptiveEngine';

// Build physical 2D coordinate matrix (staggered QWERTY rows) for exact neighbor-slip detection
const KEY_COORDS = new Map<string, { row: number; col: number }>();
const ROW_STAGGER = [0, 0.5, 0.75, 1.25, 2.0];
ANSI_ROWS.forEach((row, rIdx) => {
  let cursor = ROW_STAGGER[rIdx] ?? 0;
  for (const k of row) {
    KEY_COORDS.set(k.code, { row: rIdx, col: cursor + k.width / 2 });
    cursor += k.width;
  }
});

export function getPhysicalDistance(codeA: string | null, codeB: string | null): number {
  if (!codeA || !codeB) return 99;
  const a = KEY_COORDS.get(codeA);
  const b = KEY_COORDS.get(codeB);
  if (!a || !b) return 99;
  return Math.hypot(a.row - b.row, a.col - b.col);
}

// Persian homophone / visually confusing character groups
const PERSIAN_HOMOPHONE_GROUPS: string[][] = [
  ['ز', 'ذ', 'ظ', 'ض'],
  ['س', 'ص', 'ث'],
  ['ت', 'ط'],
  ['غ', 'ق'],
  ['ح', 'ه'],
  ['ا', 'آ'],
  ['و', 'ؤ'],
  ['ی', 'ئ'],
];

function arePersianHomophones(a: string, b: string): boolean {
  if (a === b) return false;
  return PERSIAN_HOMOPHONE_GROUPS.some((g) => g.includes(a) && g.includes(b));
}

function displayChar(ch: string): string {
  if (ch === '\u200c') return 'نیم‌فاصله';
  if (ch === ' ') return 'فاصله';
  return ch;
}

function unique<T>(arr: T[]): T[] {
  return Array.from(new Set(arr));
}

function sampleWordsContaining(
  lang: PracticeLanguage,
  chars: string[],
  count: number,
  fallbackPool?: string[]
): string[] {
  const pool =
    fallbackPool ?? (lang === 'fa' ? PERSIAN_WORDS : ENGLISH_WORDS);
  const matched = pool.filter((w) => chars.some((c) => c && w.includes(c)));
  const source = matched.length >= 6 ? matched : pool;
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    out.push(source[Math.floor(Math.random() * source.length)]);
  }
  return out;
}

function buildDiscriminationDrill(
  lang: PracticeLanguage,
  charA: string,
  charB: string
): string {
  const pairTokens: string[] = [];
  const wordsA = sampleWordsContaining(lang, [charA], 6);
  const wordsB = sampleWordsContaining(lang, [charB], 6);

  // Start with gentle alternating isolated anchors to rewire muscle memory
  for (let i = 0; i < 4; i++) {
    pairTokens.push(`${charA}${charB}`);
    pairTokens.push(`${charB}${charA}`);
  }
  // Then weave contrasting real words
  for (let i = 0; i < 6; i++) {
    if (wordsA[i]) pairTokens.push(wordsA[i]);
    if (wordsB[i]) pairTokens.push(wordsB[i]);
  }
  return pairTokens.join(' ');
}

function buildHomeReturnDrill(
  lang: PracticeLanguage,
  targetChars: string[],
  layoutId: KeyboardLayoutId,
  overrides?: KeyOverrideMap
): string {
  const homeAnchor = lang === 'fa' ? ['ب', 'ت', 'س', 'ن', 'ی', 'م'] : ['f', 'j', 's', 'k', 'd', 'l'];
  const tokens: string[] = [];
  const cleanTargets = unique(targetChars.filter((c) => c && c !== ' ' && c !== '\u200c')).slice(0, 4);

  for (const ch of cleanTargets) {
    const t = findTargetKeyForChar(ch, layoutId, overrides);
    const anchor = t?.hand === 'left' ? homeAnchor[0] : homeAnchor[1];
    tokens.push(`${anchor}${ch}${anchor}`);
  }

  const words = sampleWordsContaining(lang, cleanTargets, 14);
  return [...tokens, ...words].join(' ');
}

function buildShiftDrill(
  lang: PracticeLanguage,
  shiftedChars: string[]
): string {
  if (lang === 'fa') {
    const special = unique([
      ...shiftedChars.filter((c) => c.length === 1),
      'آ',
      'ژ',
      '؟',
    ]);
    const faWords = [
      'آسمان', 'آرامش', 'آغاز', 'آینده', 'آیا', 'ژرف', 'ژاله', 'پژواک',
      'آشنا', 'مژده', 'آبادی', 'آفرین', 'چرا؟', 'آموختن', 'آزادی', 'ژاپن',
    ];
    const anchors = special.slice(0, 3).map((c) => `${c} ${c}`);
    const chosen: string[] = [];
    for (let i = 0; i < 12; i++) {
      chosen.push(faWords[Math.floor(Math.random() * faWords.length)]);
    }
    return [...anchors, ...chosen].join(' ');
  }

  const capWords = [
    'Tehran', 'Focus', 'Shift', 'Rhythm', 'Smart', 'Keyboard', 'Balance',
    'Light', 'Craft', 'Exact', 'Motion', 'Speed', 'Practice', 'Steady',
    'Clean', 'Calm',
  ];
  const chosen: string[] = [];
  for (let i = 0; i < 14; i++) {
    chosen.push(capWords[Math.floor(Math.random() * capWords.length)]);
  }
  return chosen.join(' ');
}

function buildZwnjDrill(): string {
  const picks: string[] = [];
  const shuffled = [...PERSIAN_ZWNJ_WORDS];
  for (let i = 0; i < 14; i++) {
    picks.push(shuffled[Math.floor(Math.random() * shuffled.length)]);
  }
  return picks.join(' ');
}

function buildFingerDrill(
  lang: PracticeLanguage,
  finger: FingerId,
  layoutId: KeyboardLayoutId,
  overrides?: KeyOverrideMap
): { text: string; keys: string[] } {
  const pool = lang === 'fa' ? PERSIAN_WORDS : ENGLISH_WORDS;
  // Collect printable normal chars assigned to this finger
  const fingerChars: string[] = [];
  const candidates =
    lang === 'fa'
      ? Array.from('ضصثقفغعهخحجچپشسیبلاتنمکگظطزرذدوژ')
      : Array.from('abcdefghijklmnopqrstuvwxyz;,./');

  for (const ch of candidates) {
    const t = findTargetKeyForChar(ch, layoutId, overrides);
    if (t && t.finger === finger) {
      fingerChars.push(ch);
    }
  }

  const matched = pool.filter((w) => fingerChars.some((c) => w.includes(c)));
  const source = matched.length >= 6 ? matched : pool;
  const picks: string[] = [];
  for (let i = 0; i < 16; i++) {
    picks.push(source[Math.floor(Math.random() * source.length)]);
  }

  const prefix = fingerChars.slice(0, 3).map((c) => `${c}${c}`);
  return {
    text: [...prefix, ...picks].join(' '),
    keys: fingerChars.slice(0, 5),
  };
}

function buildBigramDrill(
  lang: PracticeLanguage,
  bigrams: string[]
): string {
  const pool = lang === 'fa' ? PERSIAN_WORDS : ENGLISH_WORDS;
  const matched = pool.filter((w) => bigrams.some((bg) => w.includes(bg)));
  const source = matched.length >= 5 ? matched : pool;
  const picks: string[] = [];
  for (let i = 0; i < 3; i++) {
    for (const bg of bigrams.slice(0, 3)) {
      picks.push(bg);
    }
  }
  for (let i = 0; i < 14; i++) {
    picks.push(source[Math.floor(Math.random() * source.length)]);
  }
  return picks.join(' ');
}

function buildCalmRhythmDrill(lang: PracticeLanguage): string {
  const shortWords = (lang === 'fa' ? PERSIAN_WORDS : ENGLISH_WORDS).filter(
    (w) => w.length >= 3 && w.length <= 6
  );
  const picks: string[] = [];
  for (let i = 0; i < 18; i++) {
    picks.push(shortWords[Math.floor(Math.random() * shortWords.length)]);
  }
  return picks.join(' ');
}

export function buildCorrectiveDrillForKeys(
  lang: PracticeLanguage,
  focusKeys: string[],
  layoutId: KeyboardLayoutId,
  overrides?: KeyOverrideMap
): CorrectivePlan {
  const clean = unique(focusKeys.filter((k) => k && k !== ' '));
  const text =
    clean.includes('\u200c') && clean.length <= 2
      ? buildZwnjDrill()
      : buildHomeReturnDrill(lang, clean, layoutId, overrides);

  return {
    id: `plan-keys-${Date.now()}`,
    rootCause: 'weak-finger',
    lang,
    titleFa: `تمرین اصلاحی روی کلیدهای ${clean.slice(0, 4).map(displayChar).join('، ')}`,
    coachTipFa:
      'با ریتم آرام و پیوسته تایپ کنید و پس از هر ضربه، انگشت را بلافاصله به ردیف خانه برگردانید.',
    focusKeys: clean,
    drillText: text,
    targetAccuracy: 96,
    targetWpm: 25,
  };
}

export interface DiagnoseOptions {
  lang: PracticeLanguage;
  layoutId: KeyboardLayoutId;
  overrides?: KeyOverrideMap;
  errorEvents: ErrorEvent[];
  keyStats: Record<string, KeyStats>;
  bigramStats: Record<string, BigramStats>;
  avgWpm?: number;
  consistency?: number;
  limit?: number;
}

export function diagnoseWeaknesses(opts: DiagnoseOptions): DiagnosticInsight[] {
  const {
    lang,
    layoutId,
    overrides,
    errorEvents,
    keyStats,
    bigramStats,
    avgWpm = 28,
    consistency,
    limit = 4,
  } = opts;

  const langEvents = errorEvents.filter((e) => e.lang === lang);
  const insights: DiagnosticInsight[] = [];
  const baseTargetWpm = Math.max(18, Math.round(avgWpm * 0.9));

  // 0. Transposition / Two-Hand Timing Swap Errors
  const transpositions = langEvents.filter((e) => e.isTransposition);
  if (transpositions.length >= 2) {
    const focusKeys = unique(
      transpositions.flatMap((e) => [e.expectedChar, e.typedChar]).filter((c) => c !== ' ')
    ).slice(0, 4);
    const drillWords = sampleWordsContaining(lang, focusKeys.slice(0, 2), 14);
    insights.push({
      id: 'rc-transposition',
      rootCause: 'transposition',
      severity: transpositions.length >= 4 ? 'high' : 'medium',
      titleFa: 'جابه‌جایی ترتیب فشردن کلیدها (Transposition)',
      rootCauseFa:
        'هر دو دست کلیدهای درست را می‌زنند، اما انگشت دوم کمی زودتر از انگشت اول فرود می‌آید و ترتیب دو حرف عوض می‌شود.',
      evidenceFa: `${transpositions.length} بار جابه‌جایی ترتیبی (نمونه: «${transpositions[0].expectedChar}${transpositions[0].typedChar}»)`,
      guidanceFa: 'با سرعت کمتر، روی ترتیب کلیدها بیشتر دقت کن.',
      occurrences: transpositions.length,
      score: transpositions.length * 2.2 + 1.8,
      plan: {
        id: `plan-transp-${Date.now()}`,
        rootCause: 'transposition',
        lang,
        titleFa: 'تمرین هم‌زمانی و ترتیب ضربه دو دست',
        coachTipFa:
          'هر کلمه را با ضرباهنگ جداگانه و کامل تایپ کنید تا دو انگشت هم‌زمان فرود نیایند.',
        focusKeys,
        drillText: drillWords.join(' '),
        targetAccuracy: 97,
        targetWpm: Math.max(16, Math.round(baseTargetWpm * 0.85)),
      },
    });
  }

  // 1. ZWNJ Omission / Confusion (Persian only)
  if (lang === 'fa') {
    const zwnjErrors = langEvents.filter((e) => e.expectedChar === '\u200c');
    if (zwnjErrors.length >= 2) {
      const spaceSubstitutions = zwnjErrors.filter((e) => e.typedChar === ' ').length;
      const reason =
        spaceSubstitutions >= Math.ceil(zwnjErrors.length * 0.5)
          ? 'به‌جای نیم‌فاصله (Shift + Space)، عادت به فشردن فاصله معمولی (Space) دارید.'
          : 'ترکیب هم‌زمان Shift + Space هنگام تایپ پیوسته واژه‌ها هنوز به حافظه عضلانی شما منتقل نشده است.';

      insights.push({
        id: 'rc-zwnj',
        rootCause: 'zwnj-omission',
        severity: zwnjErrors.length >= 4 ? 'high' : 'medium',
        titleFa: 'جا انداختن یا اشتباه در نیم‌فاصله',
        rootCauseFa: reason,
        evidenceFa: `${zwnjErrors.length} خطا روی نیم‌فاصله${
          spaceSubstitutions > 0 ? ` (${spaceSubstitutions} بار زدن فاصله کامل)` : ''
        }`,
        guidanceFa:
          'انگشت کوچک چپ را روی Shift چپ نگه دارید و سپس با شست راست یک ضربه کوتاه به Space بزنید. هر دو کلید را هم‌زمان رها کنید.',
        occurrences: zwnjErrors.length,
        score: zwnjErrors.length * 1.9 + 2,
        plan: {
          id: `plan-zwnj-${Date.now()}`,
          rootCause: 'zwnj-omission',
          lang: 'fa',
          titleFa: 'تمرین اصلاحی نیم‌فاصله استاندارد',
          coachTipFa:
            'قبل از رسیدن به نقطه خاکستری «·»، انگشت کوچک چپ را روی Shift آماده کنید و با شست راست فاصله بزنید.',
          focusKeys: ['\u200c'],
          drillText: buildZwnjDrill(),
          targetAccuracy: 95,
          targetWpm: Math.max(18, Math.round(baseTargetWpm * 0.85)),
        },
      });
    }
  }

  // 2. Classic Persian Layout Mismatch (e.g., ISIRI 9147 vs Windows Legacy پ/ژ)
  if (lang === 'fa') {
    const layoutMismatchEvents = langEvents.filter(
      (e) =>
        (e.expectedChar === 'پ' &&
          (e.typedCode === 'Backslash' || e.typedCode === 'KeyM') &&
          e.expectedCode !== e.typedCode) ||
        (e.expectedChar === 'ژ' &&
          (e.typedCode === 'Backslash' || e.typedCode === 'KeyC') &&
          e.expectedCode !== e.typedCode)
    );
    if (layoutMismatchEvents.length >= 1) {
      const sample = layoutMismatchEvents[0];
      insights.push({
        id: 'rc-layout-mismatch',
        rootCause: 'layout-mismatch',
        severity: layoutMismatchEvents.length >= 2 ? 'high' : 'medium',
        titleFa: 'تضاد عادت دست با استاندارد کیبورد فعلی',
        rootCauseFa: `برای تایپ «${sample.expectedChar}» کلید فیزیکی ${sample.typedCode} را فشردید؛ این خطا معمولاً به‌دلیل تفاوت میان چیدمان ISIRI 9147 و فارسی کلاسیک ویندوز رخ می‌دهد.`,
        evidenceFa: `${layoutMismatchEvents.length} بار اشتباه جایگاه حروف ویژه (${sample.expectedChar} با ${sample.typedCode})`,
        guidanceFa:
          'یا چیدمان واقعی کیبورد سیستم‌عامل خود را در بخش «تشخیص کیبورد» کالیبره کنید، یا روی همین استاندارد ثابت بمانید تا حافظه عضلانی اصلاح شود.',
        occurrences: layoutMismatchEvents.length,
        score: layoutMismatchEvents.length * 2.5 + 2.5,
        plan: {
          id: `plan-layout-${Date.now()}`,
          rootCause: 'layout-mismatch',
          lang: 'fa',
          titleFa: 'تمرین تثبیت حروف خاص (پ، ژ، گ، چ)',
          coachTipFa:
            'بدون عجله جایگاه دقیق «پ» و «ژ» را روی کیبورد مجازی ببینید و ۵ بار پشت‌سرهم با تمرکز بزنید.',
          focusKeys: unique(layoutMismatchEvents.map((e) => e.expectedChar).concat(['پ', 'ژ', 'گ', 'چ'])),
          drillText: sampleWordsContaining('fa', ['پ', 'ژ', 'گ', 'چ'], 16).join(' '),
          targetAccuracy: 96,
          targetWpm: Math.max(16, Math.round(baseTargetWpm * 0.85)),
          isLayoutFix: true,
        },
      });
    }
  }

  // 3. Same-Hand Shift & Shift Timing Errors
  const shiftErrors = langEvents.filter(
    (e) =>
      (e.expectedNeedsShift && !e.shiftUsed) ||
      (!e.expectedNeedsShift && e.shiftUsed && e.expectedChar !== ' ')
  );
  const sameHandShifts = langEvents.filter((e) => e.sameHandShift);

  if (shiftErrors.length >= 2) {
    const targetChars = unique(shiftErrors.map((e) => e.expectedChar)).slice(0, 4);
    insights.push({
      id: 'rc-shift',
      rootCause: 'shift-error',
      severity: shiftErrors.length >= 4 ? 'high' : 'medium',
      titleFa: 'ناهمزمانی یا فراموشی کلید Shift',
      rootCauseFa:
        'کلید Shift کمی دیرتر از حرف اصلی فشرده شده یا قبل از زدن آن رها شده است؛ در نتیجه کاراکتر لایه اول به‌جای کاراکتر ترکیبی ثبت شده.',
      evidenceFa: `${shiftErrors.length} خطای Shift روی: ${targetChars.map(displayChar).join('، ')}`,
      guidanceFa:
        'قانون سه‌مرحله‌ای: (۱) Shift دست مخالف را کامل نگه دارید، (۲) کلید هدف را بزنید، (۳) هر دو را رها کنید و به ردیف خانه برگردید.',
      occurrences: shiftErrors.length,
      score: shiftErrors.length * 1.7 + 1.5,
      plan: {
        id: `plan-shift-${Date.now()}`,
        rootCause: 'shift-error',
        lang,
        titleFa: 'تمرین اصلاحی هماهنگی Shift دست مخالف',
        coachTipFa:
          'هر زمان حرفی نیازمند Shift است، همیشه از انگشت کوچک دست مقابل استفاده کنید.',
        focusKeys: targetChars,
        drillText: buildShiftDrill(lang, targetChars),
        targetAccuracy: 96,
        targetWpm: Math.max(18, Math.round(baseTargetWpm * 0.85)),
      },
    });
  } else if (sameHandShifts.length >= 2) {
    insights.push({
      id: 'rc-same-hand-shift',
      rootCause: 'same-hand-shift',
      severity: 'low',
      titleFa: 'فشردن Shift با همان دست تایپ‌کننده',
      rootCauseFa:
        'برای تایپ کلیدهای ترکیبی، از Shift همان دست استفاده کرده‌اید که مچ دست را تحت فشار قرار می‌دهد و سرعت را کم می‌کند.',
      evidenceFa: `${sameHandShifts.length} بار استفاده از Shift هم‌دست`,
      guidanceFa:
        'برای حروف دست راست، همیشه Shift چپ را با انگشت کوچک چپ نگه دارید و برای حروف دست چپ از Shift راست استفاده کنید.',
      occurrences: sameHandShifts.length,
      score: sameHandShifts.length * 1.3 + 1,
      plan: {
        id: `plan-shifthand-${Date.now()}`,
        rootCause: 'same-hand-shift',
        lang,
        titleFa: 'تمرین توازن دو دست با Shift',
        coachTipFa: 'مچ دست را ثابت نگه دارید و تنها انگشت کوچک دست مخالف را روی Shift ببرید.',
        focusKeys: unique(sameHandShifts.map((e) => e.expectedChar)).slice(0, 4),
        drillText: buildShiftDrill(lang, sameHandShifts.map((e) => e.expectedChar)),
        targetAccuracy: 95,
        targetWpm: baseTargetWpm,
      },
    });
  }

  // 4. Physical Neighbor Slip (most frequent confused adjacent pair)
  const neighborPairs = new Map<string, { exp: string; typ: string; count: number }>();
  for (const e of langEvents) {
    if (
      e.expectedChar === ' ' ||
      e.expectedChar === '\u200c' ||
      e.typedChar === ' ' ||
      e.expectedChar === e.typedChar
    ) {
      continue;
    }
    const dist = getPhysicalDistance(e.expectedCode, e.typedCode);
    if (dist > 0 && dist <= 1.45) {
      const k = `${e.expectedChar}→${e.typedChar}`;
      const cur = neighborPairs.get(k);
      neighborPairs.set(k, {
        exp: e.expectedChar,
        typ: e.typedChar,
        count: (cur?.count ?? 0) + 1,
      });
    }
  }
  const topNeighbor = Array.from(neighborPairs.values()).sort((a, b) => b.count - a.count)[0];
  if (topNeighbor && topNeighbor.count >= 2) {
    const expTarget = findTargetKeyForChar(topNeighbor.exp, layoutId, overrides);
    const typPhys = findTargetKeyForChar(topNeighbor.typ, layoutId, overrides);
    const fingerName = expTarget ? FINGER_INFO[expTarget.finger].labelFa : 'انگشت مربوطه';
    const sameFinger = expTarget && typPhys && expTarget.finger === typPhys.finger;

    insights.push({
      id: `rc-neighbor-${topNeighbor.exp}-${topNeighbor.typ}`,
      rootCause: 'neighbor-slip',
      severity: topNeighbor.count >= 4 ? 'high' : 'medium',
      titleFa: `لغزش انگشت بین کلید «${topNeighbor.exp}» و «${topNeighbor.typ}»`,
      rootCauseFa: sameFinger
        ? `${fingerName} هنگام حرکت به سمت «${topNeighbor.exp}» بیش‌ازحد کوتاه یا بلند حرکت می‌کند و به کلید مجاور «${topNeighbor.typ}» برخورد می‌کند.`
        : `مرز مسئولیت بین دست یا انگشت کلید «${topNeighbor.exp}» و کلید مجاور «${topNeighbor.typ}» هنوز دقیق تثبیت نشده است.`,
      evidenceFa: `${topNeighbor.count} بار به‌جای «${topNeighbor.exp}» حرف «${topNeighbor.typ}» تایپ شده`,
      guidanceFa:
        'نوک انگشت‌های اشاره را روی برجستگی کلیدهای ب/ت (F/J) حس کنید تا زاویه دست ثابت بماند و ضربه دقیقاً در مرکز کلید فرود بیاید.',
      occurrences: topNeighbor.count,
      score: topNeighbor.count * 2.1 + 1.2,
      plan: {
        id: `plan-neighbor-${Date.now()}`,
        rootCause: 'neighbor-slip',
        lang,
        titleFa: `تمرین تفکیک دقیق «${topNeighbor.exp}» و «${topNeighbor.typ}»`,
        coachTipFa: `در جفت‌های متناوب ابتدا سرعت را پایین بیاورید و دقت ۱۰۰٪ روی تفاوت «${topNeighbor.exp}» و «${topNeighbor.typ}» را هدف بگیرید.`,
        focusKeys: [topNeighbor.exp, topNeighbor.typ],
        drillText: buildDiscriminationDrill(lang, topNeighbor.exp, topNeighbor.typ),
        targetAccuracy: 97,
        targetWpm: Math.max(16, Math.round(baseTargetWpm * 0.85)),
      },
    });
  }

  // 5. Persian Phonetic / Visual Homophone Confusion
  if (lang === 'fa') {
    const homoPairs = new Map<string, { exp: string; typ: string; count: number }>();
    for (const e of langEvents) {
      if (arePersianHomophones(e.expectedChar, e.typedChar)) {
        const k = `${e.expectedChar}→${e.typedChar}`;
        const cur = homoPairs.get(k);
        homoPairs.set(k, {
          exp: e.expectedChar,
          typ: e.typedChar,
          count: (cur?.count ?? 0) + 1,
        });
      }
    }
    const topHomo = Array.from(homoPairs.values()).sort((a, b) => b.count - a.count)[0];
    if (topHomo && topHomo.count >= 2) {
      insights.push({
        id: `rc-homo-${topHomo.exp}-${topHomo.typ}`,
        rootCause: 'phonetic-confusion',
        severity: topHomo.count >= 3 ? 'medium' : 'low',
        titleFa: `اشتباه دیداری بین هم‌صداهای «${topHomo.exp}» و «${topHomo.typ}»`,
        rootCauseFa:
          'هنگام خواندن سریع کلمات فارسی، مغز شکل صوتی را به کلید هم‌صدای رایج‌تر نگاشت می‌کند؛ این یک خطای ادراکی است نه حرکتی.',
        evidenceFa: `${topHomo.count} بار جایگزینی «${topHomo.typ}» به‌جای «${topHomo.exp}»`,
        guidanceFa:
          'کلمه را به‌جای تلفظ سریع، به‌صورت حرف‌به‌حرف و دیداری دنبال کنید و روی جایگاه متفاوت این دو کلید روی کیبورد تمرکز نمایید.',
        occurrences: topHomo.count,
        score: topHomo.count * 1.6 + 1,
        plan: {
          id: `plan-homo-${Date.now()}`,
          rootCause: 'phonetic-confusion',
          lang: 'fa',
          titleFa: `تمرین تفکیک املایی «${topHomo.exp}» و «${topHomo.typ}»`,
          coachTipFa: `پیش از فشردن کلید، حرف هدف را در ذهن تصویرسازی کنید تا «${topHomo.exp}» و «${topHomo.typ}» جابه‌جا نشوند.`,
          focusKeys: [topHomo.exp, topHomo.typ],
          drillText: buildDiscriminationDrill('fa', topHomo.exp, topHomo.typ),
          targetAccuracy: 97,
          targetWpm: Math.max(16, Math.round(baseTargetWpm * 0.85)),
        },
      });
    }
  }

  // 6. Weakest Finger Analysis (from cumulative real key stats)
  const fingerPerf = computeFingerPerformance(keyStats, lang, layoutId, overrides);
  const measuredFingers = (Object.values(fingerPerf) as typeof fingerPerf[FingerId][])
    .filter((f) => f.finger !== 'l-thumb' && f.finger !== 'r-thumb' && f.attempts >= 12);
  if (measuredFingers.length >= 4) {
    const medianLat = [...measuredFingers]
      .sort((a, b) => a.avgLatencyMs - b.avgLatencyMs)[Math.floor(measuredFingers.length / 2)]
      .avgLatencyMs;

    const weakest = measuredFingers
      .map((f) => ({
        ...f,
        weakness: (100 - f.accuracy) * 2.2 + Math.max(0, (f.avgLatencyMs - medianLat) / 25),
      }))
      .sort((a, b) => b.weakness - a.weakness)[0];

    if (weakest && (weakest.accuracy < 92 || weakest.avgLatencyMs > medianLat * 1.32)) {
      const fInfo = FINGER_INFO[weakest.finger];
      const drill = buildFingerDrill(lang, weakest.finger, layoutId, overrides);
      insights.push({
        id: `rc-finger-${weakest.finger}`,
        rootCause: 'weak-finger',
        severity: weakest.accuracy < 86 ? 'high' : 'medium',
        titleFa: `ضعف یا کندی ${fInfo.labelFa}`,
        rootCauseFa: `${fInfo.labelFa} نسبت به سایر انگشت‌های شما دقت کمتر یا زمان واکنش کندتری دارد و معمولاً کل ریتم جمله‌ها را متوقف می‌کند.`,
        evidenceFa: `دقت ${Math.round(weakest.accuracy)}% · میانگین واکنش ${Math.round(
          weakest.avgLatencyMs
        )}ms (میانه دست: ${Math.round(medianLat)}ms)`,
        guidanceFa:
          'سعی کنید بدون خم کردن مچ یا کمک گرفتن از انگشت کناری، کلیدهای مربوط به این انگشت را با حرکت کوتاه و مستقیم فشار دهید.',
        occurrences: weakest.errors,
        score: weakest.weakness * 0.9 + 1.1,
        plan: {
          id: `plan-finger-${Date.now()}`,
          rootCause: 'weak-finger',
          lang,
          titleFa: `تقویت هدفمند ${fInfo.labelFa}`,
          coachTipFa: `روی کلیدهای ${drill.keys.join('، ')} تمرکز کنید و اجازه ندهید انگشت مجاور کار ${fInfo.labelFa} را انجام دهد.`,
          focusKeys: drill.keys,
          drillText: drill.text,
          targetAccuracy: 95,
          targetWpm: Math.max(18, Math.round(baseTargetWpm * 0.88)),
        },
      });
    }
  }

  // 7. Row-Jump Overshoot (Top/Bottom row error spike vs Home row)
  const rowStats: Record<number, { total: number; errors: number; chars: string[] }> = {
    0: { total: 0, errors: 0, chars: [] },
    1: { total: 0, errors: 0, chars: [] },
    2: { total: 0, errors: 0, chars: [] },
    3: { total: 0, errors: 0, chars: [] },
  };
  for (const stat of Object.values(keyStats)) {
    if (stat.lang !== lang || stat.attempts < 3) continue;
    const t = findTargetKeyForChar(stat.key, layoutId, overrides);
    if (!t) continue;
    const phys = getPhysicalKeyDef(t.code);
    if (!phys || !(phys.row in rowStats)) continue;
    rowStats[phys.row].total += stat.attempts;
    rowStats[phys.row].errors += stat.errors;
    if (stat.errors > 0) rowStats[phys.row].chars.push(stat.key);
  }
  const homeAcc =
    rowStats[2].total > 0
      ? 1 - rowStats[2].errors / rowStats[2].total
      : 0.96;
  const worstNonHome = [1, 3, 0]
    .filter((r) => rowStats[r].total >= 10)
    .map((r) => ({
      row: r,
      acc: 1 - rowStats[r].errors / rowStats[r].total,
      errors: rowStats[r].errors,
      chars: unique(rowStats[r].chars).slice(0, 4),
    }))
    .sort((a, b) => a.acc - b.acc)[0];

  if (worstNonHome && worstNonHome.acc < homeAcc - 0.06 && worstNonHome.errors >= 3) {
    const rowLabel =
      worstNonHome.row === 0
        ? 'ردیف اعداد'
        : worstNonHome.row === 1
          ? 'ردیف بالا'
          : 'ردیف پایین';
    insights.push({
      id: `rc-row-${worstNonHome.row}`,
      rootCause: 'row-jump',
      severity: worstNonHome.acc < 0.85 ? 'high' : 'medium',
      titleFa: `افت دقت هنگام پرش به ${rowLabel}`,
      rootCauseFa: `دقت شما در ردیف خانه عالی (${Math.round(homeAcc * 100)}%) است، اما هنگام کشش انگشت به ${rowLabel} دست از تکیه‌گاه فاصله می‌گیرد و خطا افزایش می‌یابد.`,
      evidenceFa: `دقت ${rowLabel}: ${Math.round(worstNonHome.acc * 100)}% در برابر ${Math.round(homeAcc * 100)}% ردیف خانه`,
      guidanceFa:
        'فقط انگشت هدف را حرکت دهید و سایر انگشت‌ها را آرام روی ردیف خانه نگه دارید تا مرجع فضایی دست گم نشود.',
      occurrences: worstNonHome.errors,
      score: (homeAcc - worstNonHome.acc) * 28 + 1,
      plan: {
        id: `plan-row-${Date.now()}`,
        rootCause: 'row-jump',
        lang,
        titleFa: `تمرین رفت‌وبرگشت به ${rowLabel}`,
        coachTipFa: `بعد از فشردن هر کلید از ${rowLabel}، انگشت را بلافاصله به کلید پایه ردیف خانه بازگردانید.`,
        focusKeys: worstNonHome.chars,
        drillText: buildHomeReturnDrill(lang, worstNonHome.chars, layoutId, overrides),
        targetAccuracy: 95,
        targetWpm: Math.max(16, Math.round(baseTargetWpm * 0.86)),
      },
    });
  }

  // 8. Difficult Bigram Transition
  const weakBigrams = Object.values(bigramStats)
    .filter((b) => b.lang === lang && b.attempts >= 4 && (b.errors >= 1 || b.totalLatencyMs / b.attempts > 420))
    .map((b) => ({
      bigram: b.bigram,
      errRate: b.errors / b.attempts,
      avgLat: b.totalLatencyMs / b.attempts,
      score: (b.errors / b.attempts) * 3 + Math.max(0, (b.totalLatencyMs / b.attempts - 240) / 300),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  if (weakBigrams.length >= 1 && weakBigrams[0].score > 0.85) {
    const bList = weakBigrams.map((b) => b.bigram);
    insights.push({
      id: `rc-bigram-${bList[0]}`,
      rootCause: 'bigram-transition',
      severity: weakBigrams[0].errRate > 0.25 ? 'medium' : 'low',
      titleFa: `مکث یا خطا در گذار ترکیبی «${bList.join('»، «')}»`,
      rootCauseFa:
        'توالی سریع این دو حرف باعث درنگ یا جابه‌جایی ترتیب فشردن کلیدها می‌شود؛ معمولاً ریشه آن پرش سریع دو حرف با انگشت‌های نزدیک است.',
      evidenceFa: `کندترین ترکیب: «${weakBigrams[0].bigram}» با میانگین ${Math.round(
        weakBigrams[0].avgLat
      )}ms`,
      guidanceFa:
        'این دو حرف را به‌صورت یک الگوی حرکتی واحد (نه دو حرکت جدا) با ریتم یکنواخت تمرین کنید.',
      occurrences: weakBigrams.length,
      score: weakBigrams[0].score * 1.4,
      plan: {
        id: `plan-bigram-${Date.now()}`,
        rootCause: 'bigram-transition',
        lang,
        titleFa: `روان‌سازی گذارهای «${bList.join(' · ')}»`,
        coachTipFa: `در هر جفت «${bList[0]}» سعی کنید فاصله زمانی بین دو ضربه کوتاه و کاملاً یکدست باشد.`,
        focusKeys: unique(bList.join('').split('')),
        drillText: buildBigramDrill(lang, bList),
        targetAccuracy: 96,
        targetWpm: baseTargetWpm,
      },
    });
  }

  // 9. Rhythm Rush (Fast Errors / Low Consistency)
  const fastErrorEvents = langEvents.filter((e) => e.latencyMs > 40 && e.latencyMs < 155);
  const lowConsistency = consistency !== undefined && consistency < 72 && langEvents.length >= 2;
  if (fastErrorEvents.length >= 3 || lowConsistency) {
    insights.push({
      id: 'rc-rhythm-rush',
      rootCause: 'rhythm-rush',
      severity: lowConsistency ? 'medium' : 'low',
      titleFa: 'عجله مقطعی و برهم‌خوردن ریتم تایپ',
      rootCauseFa:
        'بخش قابل‌توجهی از خطاها بلافاصله بعد از شتاب گرفتن ناگهانی رخ می‌دهند؛ مغز پیش از اتمام ضربه قبلی، کلید بعدی را شلیک می‌کند.',
      evidenceFa: lowConsistency
        ? `ثبات ریتم ${consistency}% (زیر محدوده مطلوب ۷۵%)`
        : `${fastErrorEvents.length} خطا هنگام تایپ بسیار سریع (زیر 155ms)`,
      guidanceFa:
        'سرعت خود را عمداً ۱۵٪ کاهش دهید و مانند مترونوم با ضرباهنگ ثابت تایپ کنید؛ این روش سریع‌تر از تندنویسیِ پرخطا شما را به سرعت بالا می‌رساند.',
      occurrences: fastErrorEvents.length,
      score: (fastErrorEvents.length * 0.7) + (lowConsistency ? 2.6 : 0.8),
      plan: {
        id: `plan-rhythm-${Date.now()}`,
        rootCause: 'rhythm-rush',
        lang,
        titleFa: 'تمرین تثبیت ریتم و دقت بالای ۹۸٪',
        coachTipFa:
          'سرعت را فراموش کنید و تنها به صدای یکنواخت و آرامِ فاصله بین کلیدها گوش دهید.',
        focusKeys: [],
        drillText: buildCalmRhythmDrill(lang),
        targetAccuracy: 98,
        targetWpm: Math.max(18, Math.round(baseTargetWpm * 0.82)),
      },
    });
  }

  // 10. Context-Dependent Interference (char X fails specifically after char Y)
  const ctxMap = new Map<string, { prev: string; exp: string; count: number }>();
  for (const e of langEvents) {
    if (!e.prevChar || e.prevChar === ' ' || e.expectedChar === ' ') continue;
    const k = `${e.prevChar}${e.expectedChar}`;
    const cur = ctxMap.get(k);
    ctxMap.set(k, {
      prev: e.prevChar,
      exp: e.expectedChar,
      count: (cur?.count ?? 0) + 1,
    });
  }
  const topCtx = Array.from(ctxMap.values()).sort((a, b) => b.count - a.count)[0];
  if (topCtx && topCtx.count >= 2) {
    const bg = `${topCtx.prev}${topCtx.exp}`;
    insights.push({
      id: `rc-ctx-${bg}`,
      rootCause: 'context-interference',
      severity: topCtx.count >= 3 ? 'medium' : 'low',
      titleFa: `تداخل حرکتی «${topCtx.exp}» بلافاصله بعد از «${topCtx.prev}»`,
      rootCauseFa: `مغز در کلید «${topCtx.exp}» تنها زمانی که بلافاصله بعد از «${topCtx.prev}» می‌آید دچار مکث یا خطا می‌شود (اثر تداخل بافتی).`,
      evidenceFa: `${topCtx.count} خطا روی توالی «${bg}»`,
      guidanceFa: 'توالی این دو حرف را به‌عنوان یک حرکت یکپارچه با ریتم نرم تکرار کنید.',
      occurrences: topCtx.count,
      score: topCtx.count * 1.45 + 0.8,
      plan: {
        id: `plan-ctx-${Date.now()}`,
        rootCause: 'context-interference',
        lang,
        titleFa: `تمرین رفع تداخل توالی «${bg}»`,
        coachTipFa: `با تمرکز روی انتقال نرم از «${topCtx.prev}» به «${topCtx.exp}» تایپ کنید.`,
        focusKeys: [topCtx.prev, topCtx.exp],
        drillText: buildBigramDrill(lang, [bg]),
        targetAccuracy: 97,
        targetWpm: Math.max(16, Math.round(baseTargetWpm * 0.88)),
      },
    });
  }

  // 11. End-of-Word Space Timing Errors
  const spaceErrs = langEvents.filter(
    (e) =>
      (e.expectedChar === ' ' && e.typedChar !== ' ') ||
      (e.expectedChar !== ' ' && e.expectedChar !== '\u200c' && e.typedChar === ' ')
  );
  if (spaceErrs.length >= 2) {
    insights.push({
      id: 'rc-space-timing',
      rootCause: 'space-timing',
      severity: spaceErrs.length >= 4 ? 'medium' : 'low',
      titleFa: 'زمان‌بندی نادرست کلید Space بین کلمات',
      rootCauseFa:
        'شست کمی زودتر یا دیرتر از پایان کلمه روی Space فرود می‌آید و باعث چسبیدن یا شکستن کلمات می‌شود.',
      evidenceFa: `${spaceErrs.length} خطای زمان‌بندی روی فاصله`,
      guidanceFa:
        'پس از آخرین حرف هر کلمه مکثی بسیار کوتاه (یک ضربه ریتم) داشته باشید و با شست راست Space را بزنید.',
      occurrences: spaceErrs.length,
      score: spaceErrs.length * 1.55 + 0.6,
      plan: {
        id: `plan-space-${Date.now()}`,
        rootCause: 'space-timing',
        lang,
        titleFa: 'تمرین ریتم فاصله بین کلمات',
        coachTipFa: 'هر کلمه کوتاه را کامل کنید و تنها با شست مسلط کلید Space را لمس کنید.',
        focusKeys: [' '],
        drillText: buildCalmRhythmDrill(lang),
        targetAccuracy: 97,
        targetWpm: Math.max(16, Math.round(baseTargetWpm * 0.88)),
      },
    });
  }

  return insights.sort((a, b) => b.score - a.score).slice(0, limit);
}
