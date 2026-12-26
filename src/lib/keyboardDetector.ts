import type {
  DetectedHardwareState,
  EnglishLayoutId,
  KeyOverrideMap,
  PersianLayoutId,
  PhysicalFormFactor,
  PracticeLanguage,
} from '../types';
import { formatUnicode } from '../data/keyboardLayouts';

const PERSIAN_CHAR_RE = /[\u0600-\u06FF\u200C]/;
const LATIN_ALPHA_RE = /^[a-zA-Z]$/;
const PRINTABLE_SYMBOL_RE = /[\u00AB\u00BB\u00D7\u00F7\u200C\u200D()[\]{}<>:;"'/\\|!@#$%^&*\-_+=.,~`]/;

// Non-standard Arabic characters commonly emitted by misconfigured Windows keyboards
const ARABIC_YEH = '\u064A'; // ي
const ARABIC_KAF = '\u0643'; // ك
const ARABIC_ALEF_MAKSURA = '\u0649'; // ى

export function detectOS(): DetectedHardwareState['os'] {
  if (typeof navigator === 'undefined') return 'Unknown';
  const ua = navigator.userAgent;
  const platform = (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform || navigator.platform || '';
  const combined = `${ua} ${platform}`.toLowerCase();
  if (combined.includes('cros')) return 'ChromeOS';
  if (combined.includes('win')) return 'Windows';
  if (combined.includes('mac')) return 'macOS';
  if (combined.includes('linux') || combined.includes('x11')) return 'Linux';
  return 'Unknown';
}

export function detectBrowser(): string {
  if (typeof navigator === 'undefined') return 'Browser';
  const ua = navigator.userAgent;
  if (ua.includes('Edg/')) return 'Edge';
  if (ua.includes('Firefox/')) return 'Firefox';
  if (ua.includes('Chrome/') && !ua.includes('Edg/')) return 'Chrome';
  if (ua.includes('Safari/') && !ua.includes('Chrome/')) return 'Safari';
  return 'Modern Browser';
}

export function getSwitchLanguageShortcut(os: DetectedHardwareState['os']): string {
  if (os === 'macOS') return 'Control + Space یا 🌐';
  if (os === 'Windows') return 'Alt + Shift یا Win + Space';
  return 'Super + Space یا Alt + Shift';
}

export function getInitialHardwareState(
  persianLayout: PersianLayoutId,
  englishLayout: EnglishLayoutId,
  formFactor: PhysicalFormFactor,
  customOverrides: Record<PracticeLanguage, KeyOverrideMap>,
  lastCalibratedAt: number | null
): DetectedHardwareState {
  const os = detectOS();
  const browser = detectBrowser();
  const layoutMapApiSupported =
    typeof navigator !== 'undefined' &&
    'keyboard' in navigator &&
    typeof (navigator as Navigator & { keyboard?: { getLayoutMap?: () => Promise<Map<string, string>> } }).keyboard?.getLayoutMap === 'function';

  return {
    os,
    browser,
    formFactor,
    formFactorConfidence: lastCalibratedAt ? 'confirmed' : 'default',
    persianLayout,
    persianConfidence: lastCalibratedAt ? 95 : 40,
    englishLayout,
    englishConfidence: lastCalibratedAt ? 95 : 45,
    arabicIssueDetected: false,
    arabicSampleChar: null,
    capsLockOn: false,
    lastKeyCode: null,
    lastKeyChar: null,
    lastKeyUnicode: null,
    inputLangMismatch: null,
    customOverrides,
    layoutMapApiSupported,
    evidenceLog: [
      `سیستم‌عامل شناسایی شد: ${os} (${browser})`,
      layoutMapApiSupported
        ? 'پشتیبانی از Keyboard Layout Map API فعال است.'
        : 'تشخیص زنده بر اساس اثر انگشت کلیدهای فشرده‌شده فعال است.',
    ],
    lastCalibratedAt,
  };
}

export interface LayoutProbeResult {
  englishLayout?: EnglishLayoutId;
  persianLayout?: PersianLayoutId;
  evidence?: string;
}

export async function probeKeyboardLayoutMap(): Promise<LayoutProbeResult | null> {
  try {
    const nav = navigator as Navigator & {
      keyboard?: {
        getLayoutMap?: () => Promise<Map<string, string>>;
      };
    };
    if (!nav.keyboard?.getLayoutMap) return null;
    const layoutMap = await nav.keyboard.getLayoutMap();
    const q = layoutMap.get('KeyQ');
    const w = layoutMap.get('KeyW');
    const e = layoutMap.get('KeyE');
    const d = layoutMap.get('KeyD');
    const m = layoutMap.get('KeyM');
    const bksl = layoutMap.get('Backslash');

    const result: LayoutProbeResult = {};

    if (q === 'a' && w === 'z') {
      result.englishLayout = 'en-azerty';
      result.evidence = 'API چیدمان AZERTY را شناسایی کرد (KeyQ→a، KeyW→z).';
    } else if (q === "'" && w === ',') {
      result.englishLayout = 'en-dvorak';
      result.evidence = 'API چیدمان Dvorak را شناسایی کرد (KeyQ→\'، KeyW→,).';
    } else if (e === 'f' && d === 's') {
      result.englishLayout = 'en-colemak';
      result.evidence = 'API چیدمان Colemak را شناسایی کرد (KeyE→f، KeyD→s).';
    } else if (q === 'q' && w === 'w') {
      result.englishLayout = 'en-qwerty';
      result.evidence = 'API چیدمان استاندارد QWERTY را تأیید کرد.';
    } else if (m === 'پ' || bksl === 'ژ') {
      result.persianLayout = 'fa-isiri';
      result.evidence = 'API چیدمان فارسی استاندارد (ISIRI 9147) را شناسایی کرد.';
    } else if (bksl === 'پ' && m === 'ئ') {
      result.persianLayout = 'fa-legacy';
      result.evidence = 'API چیدمان فارسی کلاسیک ویندوز را شناسایی کرد.';
    }
    return result;
  } catch {
    return null;
  }
}

export interface FingerprintingResult {
  nextState: DetectedHardwareState;
  suggestedPersianLayout?: PersianLayoutId;
  suggestedEnglishLayout?: EnglishLayoutId;
  suggestedFormFactor?: PhysicalFormFactor;
  overrideRecorded?: { lang: PracticeLanguage; code: string; char: string; shifted: boolean };
}

export function fingerprintKeystroke(
  prev: DetectedHardwareState,
  event: KeyboardEvent,
  activePracticeLang: PracticeLanguage
): FingerprintingResult {
  const { code, key, shiftKey } = event;
  const capsLockOn = event.getModifierState?.('CapsLock') ?? prev.capsLockOn;

  // Ignore pure modifier presses and shortcut chords for character fingerprinting
  if (
    code === 'ShiftLeft' ||
    code === 'ShiftRight' ||
    code === 'ControlLeft' ||
    code === 'ControlRight' ||
    code === 'AltLeft' ||
    code === 'AltRight' ||
    code === 'MetaLeft' ||
    code === 'MetaRight' ||
    code === 'CapsLock' ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey
  ) {
    return { nextState: { ...prev, capsLockOn } };
  }

  let {
    formFactor,
    formFactorConfidence,
    persianLayout,
    persianConfidence,
    englishLayout,
    englishConfidence,
    arabicIssueDetected,
    arabicSampleChar,
    inputLangMismatch,
    evidenceLog,
    customOverrides,
  } = prev;

  const newEvidence: string[] = [];
  let suggestedPersianLayout: PersianLayoutId | undefined;
  let suggestedEnglishLayout: EnglishLayoutId | undefined;
  let suggestedFormFactor: PhysicalFormFactor | undefined;
  let overrideRecorded: FingerprintingResult['overrideRecorded'];

  const isPrintable = key.length === 1;
  const unicode = isPrintable ? formatUnicode(key) : code;

  // 1. Detect ISO Physical Keyboard immediately if IntlBackslash is pressed
  if (code === 'IntlBackslash' && formFactor !== 'iso') {
    formFactor = 'iso';
    formFactorConfidence = 'auto';
    suggestedFormFactor = 'iso';
    newEvidence.push('کلید فیزیکی IntlBackslash شناسایی شد ← کیبورد ISO (اروپایی)');
  }

  // 2. Detect Arabic Ye/Kaf misconfiguration in Persian mode
  if (isPrintable && (key === ARABIC_YEH || key === ARABIC_KAF || key === ARABIC_ALEF_MAKSURA)) {
    arabicIssueDetected = true;
    arabicSampleChar = key;
    newEvidence.push(
      `هشدار: کاراکتر عربی «${key}» (${unicode}) به‌جای حرف استاندارد فارسی دریافت شد.`
    );
  }

  // 3. Detect Input Language Mismatch
  if (isPrintable && key !== ' ' && key !== '\u200c') {
    if (activePracticeLang === 'fa' && LATIN_ALPHA_RE.test(key)) {
      inputLangMismatch = 'en';
    } else if (activePracticeLang === 'en' && PERSIAN_CHAR_RE.test(key) && key !== '\u200c') {
      inputLangMismatch = 'fa';
    } else {
      inputLangMismatch = null;
    }
  }

  // 4. Fingerprint Persian Layout Variants
  if (isPrintable && PERSIAN_CHAR_RE.test(key)) {
    // KeyM -> پ is strong signature of ISIRI 9147 standard
    if (code === 'KeyM' && !shiftKey && key === 'پ') {
      suggestedPersianLayout = 'fa-isiri';
      persianLayout = 'fa-isiri';
      persianConfidence = Math.min(100, Math.max(persianConfidence + 25, 92));
      newEvidence.push('KeyM → «پ» شناسایی شد (امضای ISIRI 9147 استاندارد)');
    }
    // Backslash -> ژ is strong signature of ISIRI 9147
    else if (code === 'Backslash' && !shiftKey && key === 'ژ') {
      suggestedPersianLayout = 'fa-isiri';
      persianLayout = 'fa-isiri';
      persianConfidence = Math.min(100, Math.max(persianConfidence + 25, 95));
      newEvidence.push('Backslash → «ژ» شناسایی شد (ISIRI 9147 استاندارد)');
    }
    // KeyM -> ئ AND Backslash -> پ is classic Windows Legacy signature
    else if (code === 'KeyM' && !shiftKey && key === 'ئ') {
      if (persianLayout !== 'fa-mac') {
        suggestedPersianLayout = 'fa-legacy';
        persianLayout = 'fa-legacy';
      }
      persianConfidence = Math.min(100, Math.max(persianConfidence + 20, 82));
      newEvidence.push('KeyM → «ئ» شناسایی شد (فارسی کلاسیک ویندوز یا مک)');
    } else if (code === 'Backslash' && !shiftKey && key === 'پ') {
      suggestedPersianLayout = prev.os === 'macOS' ? 'fa-mac' : 'fa-legacy';
      persianLayout = suggestedPersianLayout;
      persianConfidence = Math.min(100, Math.max(persianConfidence + 22, 88));
      newEvidence.push(
        `Backslash → «پ» شناسایی شد (${suggestedPersianLayout === 'fa-mac' ? 'مک' : 'ویندوز کلاسیک'})`
      );
    }
    // Shift+T -> ، is macOS Persian signature
    else if (code === 'KeyT' && shiftKey && key === '،') {
      suggestedPersianLayout = 'fa-mac';
      persianLayout = 'fa-mac';
      persianConfidence = 96;
      newEvidence.push('Shift+T → «،» شناسایی شد (امضای کیبورد فارسی مک)');
    }
    // Persian digits on top row -> ISIRI 9147 or macOS
    else if (code.startsWith('Digit') && !shiftKey && /[\u06F0-\u06F9]/.test(key)) {
      if (persianLayout === 'fa-legacy') {
        suggestedPersianLayout = prev.os === 'macOS' ? 'fa-mac' : 'fa-isiri';
        persianLayout = suggestedPersianLayout;
      }
      persianConfidence = Math.min(100, Math.max(persianConfidence + 12, 78));
      newEvidence.push(`ردیف بالا عدد فارسی «${key}» تولید کرد (استاندارد مدرن).`);
    }
    if (arabicIssueDetected && key === 'ی') {
      arabicIssueDetected = false;
      arabicSampleChar = null;
    }
  }

  // 4b. Track paired punctuation & guillemets evidence in Persian mode
  if (
    isPrintable &&
    activePracticeLang === 'fa' &&
    prev.inputLangMismatch === null &&
    shiftKey
  ) {
    if (code === 'KeyK' && key === '«') {
      newEvidence.push('Shift+K گیومه بازکننده (U+00AB) تولید کرد و روی کیبورد مجازی همگام شد.');
    } else if (code === 'KeyL' && key === '»') {
      newEvidence.push('Shift+L گیومه بسته‌شونده (U+00BB) تولید کرد و روی کیبورد مجازی همگام شد.');
    } else if (code === 'Digit9' && key === '(') {
      newEvidence.push('Shift+9 پرانتز (U+0028) تولید کرد و روی کیبورد مجازی همگام شد.');
    } else if (code === 'Digit0' && key === ')') {
      newEvidence.push('Shift+0 پرانتز (U+0029) تولید کرد و روی کیبورد مجازی همگام شد.');
    }
  }

  // 4c. Real-time key override so virtual keyboard always stays truthful to the user's physical keyboard
  const isNonControlKey = !['Space', 'Enter', 'Tab', 'Backspace'].includes(code);
  const isArabicVariant = key === ARABIC_YEH || key === ARABIC_KAF || key === ARABIC_ALEF_MAKSURA;
  const isAsciiCommaInPersian = code === 'Comma' && !shiftKey && key === ',';
  const isTrackablePersianChar =
    PERSIAN_CHAR_RE.test(key) ||
    (PRINTABLE_SYMBOL_RE.test(key) && prev.inputLangMismatch === null && persianConfidence >= 40) ||
    (code.startsWith('Digit') && !shiftKey && /^[0-9]$/.test(key) && prev.inputLangMismatch === null && persianConfidence > 50);

  if (
    isPrintable &&
    isNonControlKey &&
    activePracticeLang === 'fa' &&
    inputLangMismatch === null &&
    !LATIN_ALPHA_RE.test(key) &&
    !isArabicVariant &&
    !isAsciiCommaInPersian &&
    isTrackablePersianChar
  ) {
    overrideRecorded = { lang: 'fa', code, char: key, shifted: shiftKey };
    customOverrides = {
      ...customOverrides,
      fa: {
        ...customOverrides.fa,
        [code]: {
          ...customOverrides.fa[code],
          ...(shiftKey ? { shift: key } : { normal: key }),
        },
      },
    };
  }

  // ASCII digits detected while user is in Persian layout check
  if (
    activePracticeLang === 'fa' &&
    code.startsWith('Digit') &&
    !shiftKey &&
    /^[0-9]$/.test(key) &&
    persianConfidence > 50 &&
    inputLangMismatch === null
  ) {
    newEvidence.push(`عدد انگلیسی «${key}» در حالت فارسی دریافت شد (ویژگی چیدمان قدیمی ویندوز).`);
  }

  // 5. Fingerprint English Layout Variants
  if (isPrintable && activePracticeLang === 'en' && inputLangMismatch === null) {
    const lower = key.toLowerCase();
    if (code === 'KeyQ' && lower === 'a') {
      suggestedEnglishLayout = 'en-azerty';
      englishLayout = 'en-azerty';
      englishConfidence = 98;
      newEvidence.push('KeyQ → a شناسایی شد (چیدمان AZERTY).');
    } else if (code === 'KeyQ' && key === "'") {
      suggestedEnglishLayout = 'en-dvorak';
      englishLayout = 'en-dvorak';
      englishConfidence = 98;
      newEvidence.push('KeyQ → \' شناسایی شد (چیدمان Dvorak).');
    } else if (code === 'KeyE' && lower === 'f') {
      suggestedEnglishLayout = 'en-colemak';
      englishLayout = 'en-colemak';
      englishConfidence = 98;
      newEvidence.push('KeyE → f شناسایی شد (چیدمان Colemak).');
    } else if (code === 'KeyQ' && lower === 'q' && englishConfidence < 90) {
      suggestedEnglishLayout = 'en-qwerty';
      englishLayout = 'en-qwerty';
      englishConfidence = Math.min(95, englishConfidence + 20);
      newEvidence.push('KeyQ → q تأیید شد (چیدمان QWERTY).');
    } else if (code === 'KeyD' && lower === 'd' && englishConfidence < 95) {
      englishConfidence = Math.min(95, englishConfidence + 10);
    }
  }

  const mergedLog =
    newEvidence.length > 0
      ? [...newEvidence, ...evidenceLog].slice(0, 14)
      : evidenceLog;

  return {
    nextState: {
      ...prev,
      capsLockOn,
      formFactor,
      formFactorConfidence,
      persianLayout,
      persianConfidence,
      englishLayout,
      englishConfidence,
      arabicIssueDetected,
      arabicSampleChar,
      inputLangMismatch,
      lastKeyCode: code,
      lastKeyChar: key,
      lastKeyUnicode: unicode,
      customOverrides,
      evidenceLog: mergedLog,
    },
    suggestedPersianLayout,
    suggestedEnglishLayout,
    suggestedFormFactor,
    overrideRecorded,
  };
}

export interface CalibrationStep {
  id: string;
  targetCode: string;
  requireShift?: boolean;
  optional?: boolean;
  titleFa: string;
  instructionFa: string;
}

export const PERSIAN_CALIBRATION_STEPS: CalibrationStep[] = [
  {
    id: 'cal-fa-digit1',
    targetCode: 'Digit1',
    titleFa: 'کلید عدد ۱',
    instructionFa: 'در حالی که کیبورد روی زبان فارسی است، کلید عدد ۱ (ردیف بالا) را بزنید تا استاندارد اعداد تشخیص داده شود.',
  },
  {
    id: 'cal-fa-m',
    targetCode: 'KeyM',
    titleFa: 'کلید M (پ یا ئ)',
    instructionFa: 'کلید فیزیکی M را فشار دهید تا تفاوت استاندارد ISIRI 9147 و فارسی کلاسیک ویندوز مشخص شود.',
  },
  {
    id: 'cal-fa-bksl',
    targetCode: 'Backslash',
    titleFa: 'کلید Backslash (\\)',
    instructionFa: 'کلید \\ (بالای Enter یا کنار آن) را فشار دهید تا جایگاه دقیق «پ» و «ژ» ثبت شود.',
  },
  {
    id: 'cal-fa-shift-c',
    targetCode: 'KeyC',
    requireShift: true,
    titleFa: 'ترکیب Shift + C',
    instructionFa: 'کلید Shift را نگه دارید و کلید C را فشار دهید تا جایگاه حرف «ژ» بررسی شود.',
  },
  {
    id: 'cal-fa-d',
    targetCode: 'KeyD',
    titleFa: 'بررسی حرف «ی» استاندارد',
    instructionFa: 'کلید D را فشار دهید تا مطمئن شویم سیستم‌عامل شما حرف «ی» فارسی می‌نویسد نه «ي» عربی.',
  },
  {
    id: 'cal-fa-shift-k',
    targetCode: 'KeyK',
    requireShift: true,
    optional: true,
    titleFa: 'گیومه (Shift + K)',
    instructionFa: 'کلید Shift را نگه دارید و K را فشار دهید تا جهت دقیق گیومه روی کیبورد مجازی همگام شود.',
  },
  {
    id: 'cal-fa-shift-l',
    targetCode: 'KeyL',
    requireShift: true,
    optional: true,
    titleFa: 'گیومه (Shift + L)',
    instructionFa: 'کلید Shift را نگه دارید و L را فشار دهید تا جفت گیومه با کیبورد واقعی شما تطبیق داده شود.',
  },
];

export const ENGLISH_CALIBRATION_STEPS: CalibrationStep[] = [
  {
    id: 'cal-en-q',
    targetCode: 'KeyQ',
    titleFa: 'کلید فیزیکی Q',
    instructionFa: 'در حالی که کیبورد روی انگلیسی است، کلید اول ردیف بالا (Q) را بزنید.',
  },
  {
    id: 'cal-en-e',
    targetCode: 'KeyE',
    titleFa: 'کلید فیزیکی E',
    instructionFa: 'کلید E را فشار دهید تا تفاوت QWERTY و Colemak تشخیص داده شود.',
  },
  {
    id: 'cal-en-d',
    targetCode: 'KeyD',
    titleFa: 'کلید فیزیکی D',
    instructionFa: 'کلید D در ردیف خانه را فشار دهید تا چیدمان دقیق انگلیسی تأیید شود.',
  },
];
