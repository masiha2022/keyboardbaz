import type {
  FingerId,
  FingerInfo,
  KeyboardLayoutDef,
  KeyboardLayoutId,
  KeyMapping,
  KeyOverrideMap,
  PhysicalFormFactor,
  PhysicalKeyDef,
} from '../types';

export const FINGER_INFO: Record<FingerId, FingerInfo> = {
  'l-pinky': {
    id: 'l-pinky',
    labelFa: 'انگشت کوچک چپ',
    labelEn: 'Left Pinky',
    hand: 'left',
    colorLight: '#be123c',
    colorDark: '#fb7185',
    tintLight: 'rgba(190, 18, 60, 0.11)',
    tintDark: 'rgba(251, 113, 133, 0.18)',
  },
  'l-ring': {
    id: 'l-ring',
    labelFa: 'انگشت انگشتری چپ',
    labelEn: 'Left Ring',
    hand: 'left',
    colorLight: '#b45309',
    colorDark: '#fbbf24',
    tintLight: 'rgba(180, 83, 9, 0.11)',
    tintDark: 'rgba(251, 191, 36, 0.18)',
  },
  'l-middle': {
    id: 'l-middle',
    labelFa: 'انگشت میانی چپ',
    labelEn: 'Left Middle',
    hand: 'left',
    colorLight: '#047857',
    colorDark: '#34d399',
    tintLight: 'rgba(4, 120, 87, 0.11)',
    tintDark: 'rgba(52, 211, 153, 0.18)',
  },
  'l-index': {
    id: 'l-index',
    labelFa: 'انگشت اشاره چپ',
    labelEn: 'Left Index',
    hand: 'left',
    colorLight: '#0369a1',
    colorDark: '#38bdf8',
    tintLight: 'rgba(3, 105, 161, 0.12)',
    tintDark: 'rgba(56, 189, 248, 0.19)',
  },
  'l-thumb': {
    id: 'l-thumb',
    labelFa: 'شست چپ',
    labelEn: 'Left Thumb',
    hand: 'left',
    colorLight: '#475569',
    colorDark: '#94a3b8',
    tintLight: 'rgba(71, 85, 105, 0.12)',
    tintDark: 'rgba(148, 163, 184, 0.18)',
  },
  'r-thumb': {
    id: 'r-thumb',
    labelFa: 'شست راست',
    labelEn: 'Right Thumb',
    hand: 'right',
    colorLight: '#475569',
    colorDark: '#94a3b8',
    tintLight: 'rgba(71, 85, 105, 0.12)',
    tintDark: 'rgba(148, 163, 184, 0.18)',
  },
  'r-index': {
    id: 'r-index',
    labelFa: 'انگشت اشاره راست',
    labelEn: 'Right Index',
    hand: 'right',
    colorLight: '#1d4ed8',
    colorDark: '#60a5fa',
    tintLight: 'rgba(29, 78, 216, 0.12)',
    tintDark: 'rgba(96, 165, 250, 0.2)',
  },
  'r-middle': {
    id: 'r-middle',
    labelFa: 'انگشت میانی راست',
    labelEn: 'Right Middle',
    hand: 'right',
    colorLight: '#0f766e',
    colorDark: '#2dd4bf',
    tintLight: 'rgba(15, 118, 110, 0.11)',
    tintDark: 'rgba(45, 212, 191, 0.18)',
  },
  'r-ring': {
    id: 'r-ring',
    labelFa: 'انگشت انگشتری راست',
    labelEn: 'Right Ring',
    hand: 'right',
    colorLight: '#6d28d9',
    colorDark: '#a78bfa',
    tintLight: 'rgba(109, 40, 217, 0.11)',
    tintDark: 'rgba(167, 139, 250, 0.18)',
  },
  'r-pinky': {
    id: 'r-pinky',
    labelFa: 'انگشت کوچک راست',
    labelEn: 'Right Pinky',
    hand: 'right',
    colorLight: '#a21caf',
    colorDark: '#e879f9',
    tintLight: 'rgba(162, 28, 175, 0.11)',
    tintDark: 'rgba(232, 121, 249, 0.18)',
  },
};

export const ANSI_ROWS: PhysicalKeyDef[][] = [
  [
    { code: 'Backquote', label: '`', row: 0, width: 1, finger: 'l-pinky', hand: 'left' },
    { code: 'Digit1', label: '1', row: 0, width: 1, finger: 'l-pinky', hand: 'left' },
    { code: 'Digit2', label: '2', row: 0, width: 1, finger: 'l-ring', hand: 'left' },
    { code: 'Digit3', label: '3', row: 0, width: 1, finger: 'l-middle', hand: 'left' },
    { code: 'Digit4', label: '4', row: 0, width: 1, finger: 'l-index', hand: 'left' },
    { code: 'Digit5', label: '5', row: 0, width: 1, finger: 'l-index', hand: 'left' },
    { code: 'Digit6', label: '6', row: 0, width: 1, finger: 'r-index', hand: 'right' },
    { code: 'Digit7', label: '7', row: 0, width: 1, finger: 'r-index', hand: 'right' },
    { code: 'Digit8', label: '8', row: 0, width: 1, finger: 'r-middle', hand: 'right' },
    { code: 'Digit9', label: '9', row: 0, width: 1, finger: 'r-ring', hand: 'right' },
    { code: 'Digit0', label: '0', row: 0, width: 1, finger: 'r-pinky', hand: 'right' },
    { code: 'Minus', label: '-', row: 0, width: 1, finger: 'r-pinky', hand: 'right' },
    { code: 'Equal', label: '=', row: 0, width: 1, finger: 'r-pinky', hand: 'right' },
    { code: 'Backspace', label: '⌫', row: 0, width: 2, finger: 'r-pinky', hand: 'right', isModifier: true },
  ],
  [
    { code: 'Tab', label: 'Tab', row: 1, width: 1.5, finger: 'l-pinky', hand: 'left', isModifier: true },
    { code: 'KeyQ', label: 'Q', row: 1, width: 1, finger: 'l-pinky', hand: 'left' },
    { code: 'KeyW', label: 'W', row: 1, width: 1, finger: 'l-ring', hand: 'left' },
    { code: 'KeyE', label: 'E', row: 1, width: 1, finger: 'l-middle', hand: 'left' },
    { code: 'KeyR', label: 'R', row: 1, width: 1, finger: 'l-index', hand: 'left' },
    { code: 'KeyT', label: 'T', row: 1, width: 1, finger: 'l-index', hand: 'left' },
    { code: 'KeyY', label: 'Y', row: 1, width: 1, finger: 'r-index', hand: 'right' },
    { code: 'KeyU', label: 'U', row: 1, width: 1, finger: 'r-index', hand: 'right' },
    { code: 'KeyI', label: 'I', row: 1, width: 1, finger: 'r-middle', hand: 'right' },
    { code: 'KeyO', label: 'O', row: 1, width: 1, finger: 'r-ring', hand: 'right' },
    { code: 'KeyP', label: 'P', row: 1, width: 1, finger: 'r-pinky', hand: 'right' },
    { code: 'BracketLeft', label: '[', row: 1, width: 1, finger: 'r-pinky', hand: 'right' },
    { code: 'BracketRight', label: ']', row: 1, width: 1, finger: 'r-pinky', hand: 'right' },
    { code: 'Backslash', label: '\\', row: 1, width: 1.5, finger: 'r-pinky', hand: 'right' },
  ],
  [
    { code: 'CapsLock', label: 'Caps', row: 2, width: 1.75, finger: 'l-pinky', hand: 'left', isModifier: true },
    { code: 'KeyA', label: 'A', row: 2, width: 1, finger: 'l-pinky', hand: 'left' },
    { code: 'KeyS', label: 'S', row: 2, width: 1, finger: 'l-ring', hand: 'left' },
    { code: 'KeyD', label: 'D', row: 2, width: 1, finger: 'l-middle', hand: 'left' },
    { code: 'KeyF', label: 'F', row: 2, width: 1, finger: 'l-index', hand: 'left', isHomeBump: true },
    { code: 'KeyG', label: 'G', row: 2, width: 1, finger: 'l-index', hand: 'left' },
    { code: 'KeyH', label: 'H', row: 2, width: 1, finger: 'r-index', hand: 'right' },
    { code: 'KeyJ', label: 'J', row: 2, width: 1, finger: 'r-index', hand: 'right', isHomeBump: true },
    { code: 'KeyK', label: 'K', row: 2, width: 1, finger: 'r-middle', hand: 'right' },
    { code: 'KeyL', label: 'L', row: 2, width: 1, finger: 'r-ring', hand: 'right' },
    { code: 'Semicolon', label: ';', row: 2, width: 1, finger: 'r-pinky', hand: 'right' },
    { code: 'Quote', label: "'", row: 2, width: 1, finger: 'r-pinky', hand: 'right' },
    { code: 'Enter', label: 'Enter', row: 2, width: 2.25, finger: 'r-pinky', hand: 'right', isModifier: true },
  ],
  [
    { code: 'ShiftLeft', label: 'Shift', row: 3, width: 2.25, finger: 'l-pinky', hand: 'left', isModifier: true },
    { code: 'KeyZ', label: 'Z', row: 3, width: 1, finger: 'l-pinky', hand: 'left' },
    { code: 'KeyX', label: 'X', row: 3, width: 1, finger: 'l-ring', hand: 'left' },
    { code: 'KeyC', label: 'C', row: 3, width: 1, finger: 'l-middle', hand: 'left' },
    { code: 'KeyV', label: 'V', row: 3, width: 1, finger: 'l-index', hand: 'left' },
    { code: 'KeyB', label: 'B', row: 3, width: 1, finger: 'l-index', hand: 'left' },
    { code: 'KeyN', label: 'N', row: 3, width: 1, finger: 'r-index', hand: 'right' },
    { code: 'KeyM', label: 'M', row: 3, width: 1, finger: 'r-index', hand: 'right' },
    { code: 'Comma', label: ',', row: 3, width: 1, finger: 'r-middle', hand: 'right' },
    { code: 'Period', label: '.', row: 3, width: 1, finger: 'r-ring', hand: 'right' },
    { code: 'Slash', label: '/', row: 3, width: 1, finger: 'r-pinky', hand: 'right' },
    { code: 'ShiftRight', label: 'Shift', row: 3, width: 2.75, finger: 'r-pinky', hand: 'right', isModifier: true },
  ],
  [
    { code: 'ControlLeft', label: 'Ctrl', row: 4, width: 1.5, finger: 'l-pinky', hand: 'left', isModifier: true },
    { code: 'AltLeft', label: 'Alt', row: 4, width: 1.25, finger: 'l-thumb', hand: 'left', isModifier: true },
    { code: 'Space', label: 'فاصله / Space', row: 4, width: 7.25, finger: 'r-thumb', hand: 'both' },
    { code: 'AltRight', label: 'AltGr', row: 4, width: 1.25, finger: 'r-thumb', hand: 'right', isModifier: true },
    { code: 'ControlRight', label: 'Ctrl', row: 4, width: 1.5, finger: 'r-pinky', hand: 'right', isModifier: true },
  ],
];

export const ISO_ROWS: PhysicalKeyDef[][] = [
  ANSI_ROWS[0],
  [
    { code: 'Tab', label: 'Tab', row: 1, width: 1.5, finger: 'l-pinky', hand: 'left', isModifier: true },
    { code: 'KeyQ', label: 'Q', row: 1, width: 1, finger: 'l-pinky', hand: 'left' },
    { code: 'KeyW', label: 'W', row: 1, width: 1, finger: 'l-ring', hand: 'left' },
    { code: 'KeyE', label: 'E', row: 1, width: 1, finger: 'l-middle', hand: 'left' },
    { code: 'KeyR', label: 'R', row: 1, width: 1, finger: 'l-index', hand: 'left' },
    { code: 'KeyT', label: 'T', row: 1, width: 1, finger: 'l-index', hand: 'left' },
    { code: 'KeyY', label: 'Y', row: 1, width: 1, finger: 'r-index', hand: 'right' },
    { code: 'KeyU', label: 'U', row: 1, width: 1, finger: 'r-index', hand: 'right' },
    { code: 'KeyI', label: 'I', row: 1, width: 1, finger: 'r-middle', hand: 'right' },
    { code: 'KeyO', label: 'O', row: 1, width: 1, finger: 'r-ring', hand: 'right' },
    { code: 'KeyP', label: 'P', row: 1, width: 1, finger: 'r-pinky', hand: 'right' },
    { code: 'BracketLeft', label: '[', row: 1, width: 1, finger: 'r-pinky', hand: 'right' },
    { code: 'BracketRight', label: ']', row: 1, width: 1, finger: 'r-pinky', hand: 'right' },
    { code: 'Enter', label: '↵', row: 1, width: 1.5, finger: 'r-pinky', hand: 'right', isModifier: true },
  ],
  [
    { code: 'CapsLock', label: 'Caps', row: 2, width: 1.75, finger: 'l-pinky', hand: 'left', isModifier: true },
    { code: 'KeyA', label: 'A', row: 2, width: 1, finger: 'l-pinky', hand: 'left' },
    { code: 'KeyS', label: 'S', row: 2, width: 1, finger: 'l-ring', hand: 'left' },
    { code: 'KeyD', label: 'D', row: 2, width: 1, finger: 'l-middle', hand: 'left' },
    { code: 'KeyF', label: 'F', row: 2, width: 1, finger: 'l-index', hand: 'left', isHomeBump: true },
    { code: 'KeyG', label: 'G', row: 2, width: 1, finger: 'l-index', hand: 'left' },
    { code: 'KeyH', label: 'H', row: 2, width: 1, finger: 'r-index', hand: 'right' },
    { code: 'KeyJ', label: 'J', row: 2, width: 1, finger: 'r-index', hand: 'right', isHomeBump: true },
    { code: 'KeyK', label: 'K', row: 2, width: 1, finger: 'r-middle', hand: 'right' },
    { code: 'KeyL', label: 'L', row: 2, width: 1, finger: 'r-ring', hand: 'right' },
    { code: 'Semicolon', label: ';', row: 2, width: 1, finger: 'r-pinky', hand: 'right' },
    { code: 'Quote', label: "'", row: 2, width: 1, finger: 'r-pinky', hand: 'right' },
    { code: 'Backslash', label: '\\', row: 2, width: 1, finger: 'r-pinky', hand: 'right' },
    { code: 'Enter', label: 'Enter', row: 2, width: 1.25, finger: 'r-pinky', hand: 'right', isModifier: true },
  ],
  [
    { code: 'ShiftLeft', label: 'Shift', row: 3, width: 1.25, finger: 'l-pinky', hand: 'left', isModifier: true },
    { code: 'IntlBackslash', label: '<>', row: 3, width: 1, finger: 'l-pinky', hand: 'left', onlyFormFactor: 'iso' },
    { code: 'KeyZ', label: 'Z', row: 3, width: 1, finger: 'l-pinky', hand: 'left' },
    { code: 'KeyX', label: 'X', row: 3, width: 1, finger: 'l-ring', hand: 'left' },
    { code: 'KeyC', label: 'C', row: 3, width: 1, finger: 'l-middle', hand: 'left' },
    { code: 'KeyV', label: 'V', row: 3, width: 1, finger: 'l-index', hand: 'left' },
    { code: 'KeyB', label: 'B', row: 3, width: 1, finger: 'l-index', hand: 'left' },
    { code: 'KeyN', label: 'N', row: 3, width: 1, finger: 'r-index', hand: 'right' },
    { code: 'KeyM', label: 'M', row: 3, width: 1, finger: 'r-index', hand: 'right' },
    { code: 'Comma', label: ',', row: 3, width: 1, finger: 'r-middle', hand: 'right' },
    { code: 'Period', label: '.', row: 3, width: 1, finger: 'r-ring', hand: 'right' },
    { code: 'Slash', label: '/', row: 3, width: 1, finger: 'r-pinky', hand: 'right' },
    { code: 'ShiftRight', label: 'Shift', row: 3, width: 2.75, finger: 'r-pinky', hand: 'right', isModifier: true },
  ],
  ANSI_ROWS[4],
];

export function getPhysicalRows(formFactor: PhysicalFormFactor): PhysicalKeyDef[][] {
  return formFactor === 'iso' ? ISO_ROWS : ANSI_ROWS;
}

const KEYBOARD_MAP_LOOKUP = new Map<string, PhysicalKeyDef>();
for (const row of [...ANSI_ROWS, ...ISO_ROWS]) {
  for (const k of row) {
    if (!KEYBOARD_MAP_LOOKUP.has(k.code)) {
      KEYBOARD_MAP_LOOKUP.set(k.code, k);
    }
  }
}

export function getPhysicalKeyDef(code: string): PhysicalKeyDef | undefined {
  return KEYBOARD_MAP_LOOKUP.get(code);
}

// ---------------------------------------------------------------------------
// Complete Persian & English Keyboard Layouts
// ---------------------------------------------------------------------------

export const KEYBOARD_LAYOUTS: Record<KeyboardLayoutId, KeyboardLayoutDef> = {
  'fa-isiri': {
    id: 'fa-isiri',
    lang: 'fa',
    nameFa: 'فارسی استاندارد (ISIRI 9147)',
    nameEn: 'Persian Standard (ISIRI 9147)',
    shortName: 'استاندارد 9147',
    descriptionFa: 'استاندارد ملی ایران — پیش‌فرض لینوکس، مک مدرن و Windows Persian (Standard). پ روی کلید M، ئ روی Shift+M یا M در نسخه‌های ترکیبی، اعداد فارسی و نیم‌فاصله با Shift+Space.',
    osHint: 'Windows Standard / Linux / macOS',
    map: {
      Backquote: { normal: '‍', shift: '÷' },
      Digit1: { normal: '۱', shift: '!' },
      Digit2: { normal: '۲', shift: '٬' },
      Digit3: { normal: '۳', shift: '٫' },
      Digit4: { normal: '۴', shift: '﷼' },
      Digit5: { normal: '۵', shift: '٪' },
      Digit6: { normal: '۶', shift: '×' },
      Digit7: { normal: '۷', shift: '،' },
      Digit8: { normal: '۸', shift: '*' },
      Digit9: { normal: '۹', shift: ')' },
      Digit0: { normal: '۰', shift: '(' },
      Minus: { normal: '-', shift: 'ـ' },
      Equal: { normal: '=', shift: '+' },
      KeyQ: { normal: 'ض', shift: 'ْ' },
      KeyW: { normal: 'ص', shift: 'ٌ' },
      KeyE: { normal: 'ث', shift: 'ٍ' },
      KeyR: { normal: 'ق', shift: 'ً' },
      KeyT: { normal: 'ف', shift: 'ُ' },
      KeyY: { normal: 'غ', shift: 'ِ' },
      KeyU: { normal: 'ع', shift: 'َ' },
      KeyI: { normal: 'ه', shift: 'ّ' },
      KeyO: { normal: 'خ', shift: ']' },
      KeyP: { normal: 'ح', shift: '[' },
      BracketLeft: { normal: 'ج', shift: '}' },
      BracketRight: { normal: 'چ', shift: '{' },
      Backslash: { normal: 'ژ', shift: '|' },
      KeyA: { normal: 'ش', shift: 'ؤ' },
      KeyS: { normal: 'س', shift: 'ئ' },
      KeyD: { normal: 'ی', shift: 'ي' },
      KeyF: { normal: 'ب', shift: 'إ' },
      KeyG: { normal: 'ل', shift: 'أ' },
      KeyH: { normal: 'ا', shift: 'آ' },
      KeyJ: { normal: 'ت', shift: 'ة' },
      KeyK: { normal: 'ن', shift: '»' },
      KeyL: { normal: 'م', shift: '«' },
      Semicolon: { normal: 'ک', shift: ':' },
      Quote: { normal: 'گ', shift: '؛' },
      IntlBackslash: { normal: 'پ', shift: 'ژ' },
      KeyZ: { normal: 'ظ', shift: 'ك' },
      KeyX: { normal: 'ط', shift: 'ٓ' },
      KeyC: { normal: 'ز', shift: 'ژ' },
      KeyV: { normal: 'ر', shift: 'ٰ' },
      KeyB: { normal: 'ذ', shift: '\u200c' },
      KeyN: { normal: 'د', shift: 'ٔ' },
      KeyM: { normal: 'پ', shift: 'ء' },
      Comma: { normal: 'و', shift: '<' },
      Period: { normal: '.', shift: '>' },
      Slash: { normal: '/', shift: '؟' },
      Space: { normal: ' ', shift: '\u200c' },
    },
  },
  'fa-legacy': {
    id: 'fa-legacy',
    lang: 'fa',
    nameFa: 'فارسی کلاسیک ویندوز (Legacy)',
    nameEn: 'Windows Legacy Persian (kbdfa)',
    shortName: 'قدیمی ویندوز',
    descriptionFa: 'چیدمان سنتی ویندوز (XP تا ۱۱) — کلید پ روی Backslash (\\)، ژ روی Shift+C، ئ روی M و اعداد انگلیسی روی ردیف بالا.',
    osHint: 'Windows (kbdfa.dll)',
    map: {
      Backquote: { normal: '÷', shift: '×' },
      Digit1: { normal: '1', shift: '!' },
      Digit2: { normal: '2', shift: '@' },
      Digit3: { normal: '3', shift: '#' },
      Digit4: { normal: '4', shift: '$' },
      Digit5: { normal: '5', shift: '%' },
      Digit6: { normal: '6', shift: '^' },
      Digit7: { normal: '7', shift: '&' },
      Digit8: { normal: '8', shift: '*' },
      Digit9: { normal: '9', shift: '(' },
      Digit0: { normal: '0', shift: ')' },
      Minus: { normal: '-', shift: '_' },
      Equal: { normal: '=', shift: '+' },
      KeyQ: { normal: 'ض', shift: 'ْ' },
      KeyW: { normal: 'ص', shift: 'ٌ' },
      KeyE: { normal: 'ث', shift: 'ٍ' },
      KeyR: { normal: 'ق', shift: 'ً' },
      KeyT: { normal: 'ف', shift: 'ُ' },
      KeyY: { normal: 'غ', shift: '؛' },
      KeyU: { normal: 'ع', shift: 'َ' },
      KeyI: { normal: 'ه', shift: 'ّ' },
      KeyO: { normal: 'خ', shift: ']' },
      KeyP: { normal: 'ح', shift: '[' },
      BracketLeft: { normal: 'ج', shift: '}' },
      BracketRight: { normal: 'چ', shift: '{' },
      Backslash: { normal: 'پ', shift: '|' },
      KeyA: { normal: 'ش', shift: 'ؤ' },
      KeyS: { normal: 'س', shift: 'ئ' },
      KeyD: { normal: 'ی', shift: 'ي' },
      KeyF: { normal: 'ب', shift: 'إ' },
      KeyG: { normal: 'ل', shift: 'أ' },
      KeyH: { normal: 'ا', shift: 'آ' },
      KeyJ: { normal: 'ت', shift: 'ة' },
      KeyK: { normal: 'ن', shift: '»' },
      KeyL: { normal: 'م', shift: '«' },
      Semicolon: { normal: 'ک', shift: ':' },
      Quote: { normal: 'گ', shift: '"' },
      IntlBackslash: { normal: 'پ', shift: '|' },
      KeyZ: { normal: 'ظ', shift: 'ك' },
      KeyX: { normal: 'ط', shift: '،' },
      KeyC: { normal: 'ز', shift: 'ژ' },
      KeyV: { normal: 'ر', shift: 'ؤ' },
      KeyB: { normal: 'ذ', shift: 'إ' },
      KeyN: { normal: 'د', shift: 'أ' },
      KeyM: { normal: 'ئ', shift: 'ء' },
      Comma: { normal: 'و', shift: '<' },
      Period: { normal: '.', shift: '>' },
      Slash: { normal: '/', shift: '؟' },
      Space: { normal: ' ', shift: '\u200c' },
    },
  },
  'fa-mac': {
    id: 'fa-mac',
    lang: 'fa',
    nameFa: 'فارسی مک (macOS Persian)',
    nameEn: 'macOS Persian',
    shortName: 'مک (macOS)',
    descriptionFa: 'چیدمان رایج در سیستم‌عامل مک‌او‌اس — کلید پ روی M یا Backslash، ژ روی Shift+C و دسترسی سریع به ویرگول فارسی روی Shift+7 یا Shift+T.',
    osHint: 'macOS / iPadOS',
    map: {
      Backquote: { normal: '‍', shift: '÷' },
      Digit1: { normal: '۱', shift: '!' },
      Digit2: { normal: '۲', shift: '٬' },
      Digit3: { normal: '۳', shift: '٫' },
      Digit4: { normal: '۴', shift: '﷼' },
      Digit5: { normal: '۵', shift: '٪' },
      Digit6: { normal: '۶', shift: '×' },
      Digit7: { normal: '۷', shift: '،' },
      Digit8: { normal: '۸', shift: '*' },
      Digit9: { normal: '۹', shift: ')' },
      Digit0: { normal: '۰', shift: '(' },
      Minus: { normal: '-', shift: 'ـ' },
      Equal: { normal: '=', shift: '+' },
      KeyQ: { normal: 'ض', shift: 'ْ' },
      KeyW: { normal: 'ص', shift: 'ٌ' },
      KeyE: { normal: 'ث', shift: 'ٍ' },
      KeyR: { normal: 'ق', shift: 'ً' },
      KeyT: { normal: 'ف', shift: '،' },
      KeyY: { normal: 'غ', shift: '؛' },
      KeyU: { normal: 'ع', shift: 'َ' },
      KeyI: { normal: 'ه', shift: 'ّ' },
      KeyO: { normal: 'خ', shift: ']' },
      KeyP: { normal: 'ح', shift: '[' },
      BracketLeft: { normal: 'ج', shift: '}' },
      BracketRight: { normal: 'چ', shift: '{' },
      Backslash: { normal: 'پ', shift: '|' },
      KeyA: { normal: 'ش', shift: 'ؤ' },
      KeyS: { normal: 'س', shift: 'ئ' },
      KeyD: { normal: 'ی', shift: 'ي' },
      KeyF: { normal: 'ب', shift: 'إ' },
      KeyG: { normal: 'ل', shift: 'أ' },
      KeyH: { normal: 'ا', shift: 'آ' },
      KeyJ: { normal: 'ت', shift: 'ة' },
      KeyK: { normal: 'ن', shift: '»' },
      KeyL: { normal: 'م', shift: '«' },
      Semicolon: { normal: 'ک', shift: ':' },
      Quote: { normal: 'گ', shift: '"' },
      IntlBackslash: { normal: 'پ', shift: 'ژ' },
      KeyZ: { normal: 'ظ', shift: 'ك' },
      KeyX: { normal: 'ط', shift: 'ٓ' },
      KeyC: { normal: 'ز', shift: 'ژ' },
      KeyV: { normal: 'ر', shift: 'ٰ' },
      KeyB: { normal: 'ذ', shift: '\u200c' },
      KeyN: { normal: 'د', shift: 'ٔ' },
      KeyM: { normal: 'ئ', shift: 'ء' },
      Comma: { normal: 'و', shift: '<' },
      Period: { normal: '.', shift: '>' },
      Slash: { normal: '/', shift: '؟' },
      Space: { normal: ' ', shift: '\u200c' },
    },
  },
  'en-qwerty': {
    id: 'en-qwerty',
    lang: 'en',
    nameFa: 'انگلیسی استاندارد (QWERTY)',
    nameEn: 'English QWERTY',
    shortName: 'QWERTY',
    descriptionFa: 'پرکاربردترین چیدمان انگلیسی در سراسر جهان روی ویندوز، مک و لینوکس.',
    osHint: 'Universal US / UK',
    map: {
      Backquote: { normal: '`', shift: '~' },
      Digit1: { normal: '1', shift: '!' },
      Digit2: { normal: '2', shift: '@' },
      Digit3: { normal: '3', shift: '#' },
      Digit4: { normal: '4', shift: '$' },
      Digit5: { normal: '5', shift: '%' },
      Digit6: { normal: '6', shift: '^' },
      Digit7: { normal: '7', shift: '&' },
      Digit8: { normal: '8', shift: '*' },
      Digit9: { normal: '9', shift: '(' },
      Digit0: { normal: '0', shift: ')' },
      Minus: { normal: '-', shift: '_' },
      Equal: { normal: '=', shift: '+' },
      KeyQ: { normal: 'q', shift: 'Q' },
      KeyW: { normal: 'w', shift: 'W' },
      KeyE: { normal: 'e', shift: 'E' },
      KeyR: { normal: 'r', shift: 'R' },
      KeyT: { normal: 't', shift: 'T' },
      KeyY: { normal: 'y', shift: 'Y' },
      KeyU: { normal: 'u', shift: 'U' },
      KeyI: { normal: 'i', shift: 'I' },
      KeyO: { normal: 'o', shift: 'O' },
      KeyP: { normal: 'p', shift: 'P' },
      BracketLeft: { normal: '[', shift: '{' },
      BracketRight: { normal: ']', shift: '}' },
      Backslash: { normal: '\\', shift: '|' },
      KeyA: { normal: 'a', shift: 'A' },
      KeyS: { normal: 's', shift: 'S' },
      KeyD: { normal: 'd', shift: 'D' },
      KeyF: { normal: 'f', shift: 'F' },
      KeyG: { normal: 'g', shift: 'G' },
      KeyH: { normal: 'h', shift: 'H' },
      KeyJ: { normal: 'j', shift: 'J' },
      KeyK: { normal: 'k', shift: 'K' },
      KeyL: { normal: 'l', shift: 'L' },
      Semicolon: { normal: ';', shift: ':' },
      Quote: { normal: "'", shift: '"' },
      IntlBackslash: { normal: '\\', shift: '|' },
      KeyZ: { normal: 'z', shift: 'Z' },
      KeyX: { normal: 'x', shift: 'X' },
      KeyC: { normal: 'c', shift: 'C' },
      KeyV: { normal: 'v', shift: 'V' },
      KeyB: { normal: 'b', shift: 'B' },
      KeyN: { normal: 'n', shift: 'N' },
      KeyM: { normal: 'm', shift: 'M' },
      Comma: { normal: ',', shift: '<' },
      Period: { normal: '.', shift: '>' },
      Slash: { normal: '/', shift: '?' },
      Space: { normal: ' ', shift: ' ' },
    },
  },
  'en-dvorak': {
    id: 'en-dvorak',
    lang: 'en',
    nameFa: 'انگلیسی ارگونومیک (Dvorak)',
    nameEn: 'English Dvorak',
    shortName: 'Dvorak',
    descriptionFa: 'چیدمان ارگونومیک طراحی‌شده برای قرار دادن حروف پرکاربرد روی ردیف خانه و کاهش حرکت انگشت‌ها.',
    osHint: 'Ergonomic Layout',
    map: {
      Backquote: { normal: '`', shift: '~' },
      Digit1: { normal: '1', shift: '!' },
      Digit2: { normal: '2', shift: '@' },
      Digit3: { normal: '3', shift: '#' },
      Digit4: { normal: '4', shift: '$' },
      Digit5: { normal: '5', shift: '%' },
      Digit6: { normal: '6', shift: '^' },
      Digit7: { normal: '7', shift: '&' },
      Digit8: { normal: '8', shift: '*' },
      Digit9: { normal: '9', shift: '(' },
      Digit0: { normal: '0', shift: ')' },
      Minus: { normal: '[', shift: '{' },
      Equal: { normal: ']', shift: '}' },
      KeyQ: { normal: "'", shift: '"' },
      KeyW: { normal: ',', shift: '<' },
      KeyE: { normal: '.', shift: '>' },
      KeyR: { normal: 'p', shift: 'P' },
      KeyT: { normal: 'y', shift: 'Y' },
      KeyY: { normal: 'f', shift: 'F' },
      KeyU: { normal: 'g', shift: 'G' },
      KeyI: { normal: 'c', shift: 'C' },
      KeyO: { normal: 'r', shift: 'R' },
      KeyP: { normal: 'l', shift: 'L' },
      BracketLeft: { normal: '/', shift: '?' },
      BracketRight: { normal: '=', shift: '+' },
      Backslash: { normal: '\\', shift: '|' },
      KeyA: { normal: 'a', shift: 'A' },
      KeyS: { normal: 'o', shift: 'O' },
      KeyD: { normal: 'e', shift: 'E' },
      KeyF: { normal: 'u', shift: 'U' },
      KeyG: { normal: 'i', shift: 'I' },
      KeyH: { normal: 'd', shift: 'D' },
      KeyJ: { normal: 'h', shift: 'H' },
      KeyK: { normal: 't', shift: 'T' },
      KeyL: { normal: 'n', shift: 'N' },
      Semicolon: { normal: 's', shift: 'S' },
      Quote: { normal: '-', shift: '_' },
      IntlBackslash: { normal: '\\', shift: '|' },
      KeyZ: { normal: ';', shift: ':' },
      KeyX: { normal: 'q', shift: 'Q' },
      KeyC: { normal: 'j', shift: 'J' },
      KeyV: { normal: 'k', shift: 'K' },
      KeyB: { normal: 'x', shift: 'X' },
      KeyN: { normal: 'b', shift: 'B' },
      KeyM: { normal: 'm', shift: 'M' },
      Comma: { normal: 'w', shift: 'W' },
      Period: { normal: 'v', shift: 'V' },
      Slash: { normal: 'z', shift: 'Z' },
      Space: { normal: ' ', shift: ' ' },
    },
  },
  'en-colemak': {
    id: 'en-colemak',
    lang: 'en',
    nameFa: 'انگلیسی مدرن (Colemak)',
    nameEn: 'English Colemak',
    shortName: 'Colemak',
    descriptionFa: 'چیدمان سریع و مدرن با حفظ بسیاری از میانبرهای QWERTY مثل Z/X/C/V و افزایش سرعت روی ردیف خانه.',
    osHint: 'Modern Ergonomic',
    map: {
      Backquote: { normal: '`', shift: '~' },
      Digit1: { normal: '1', shift: '!' },
      Digit2: { normal: '2', shift: '@' },
      Digit3: { normal: '3', shift: '#' },
      Digit4: { normal: '4', shift: '$' },
      Digit5: { normal: '5', shift: '%' },
      Digit6: { normal: '6', shift: '^' },
      Digit7: { normal: '7', shift: '&' },
      Digit8: { normal: '8', shift: '*' },
      Digit9: { normal: '9', shift: '(' },
      Digit0: { normal: '0', shift: ')' },
      Minus: { normal: '-', shift: '_' },
      Equal: { normal: '=', shift: '+' },
      KeyQ: { normal: 'q', shift: 'Q' },
      KeyW: { normal: 'w', shift: 'W' },
      KeyE: { normal: 'f', shift: 'F' },
      KeyR: { normal: 'p', shift: 'P' },
      KeyT: { normal: 'g', shift: 'G' },
      KeyY: { normal: 'j', shift: 'J' },
      KeyU: { normal: 'l', shift: 'L' },
      KeyI: { normal: 'u', shift: 'U' },
      KeyO: { normal: 'y', shift: 'Y' },
      KeyP: { normal: ';', shift: ':' },
      BracketLeft: { normal: '[', shift: '{' },
      BracketRight: { normal: ']', shift: '}' },
      Backslash: { normal: '\\', shift: '|' },
      KeyA: { normal: 'a', shift: 'A' },
      KeyS: { normal: 'r', shift: 'R' },
      KeyD: { normal: 's', shift: 'S' },
      KeyF: { normal: 't', shift: 'T' },
      KeyG: { normal: 'd', shift: 'D' },
      KeyH: { normal: 'h', shift: 'H' },
      KeyJ: { normal: 'n', shift: 'N' },
      KeyK: { normal: 'e', shift: 'E' },
      KeyL: { normal: 'i', shift: 'I' },
      Semicolon: { normal: 'o', shift: 'O' },
      Quote: { normal: "'", shift: '"' },
      IntlBackslash: { normal: '\\', shift: '|' },
      KeyZ: { normal: 'z', shift: 'Z' },
      KeyX: { normal: 'x', shift: 'X' },
      KeyC: { normal: 'c', shift: 'C' },
      KeyV: { normal: 'v', shift: 'V' },
      KeyB: { normal: 'b', shift: 'B' },
      KeyN: { normal: 'k', shift: 'K' },
      KeyM: { normal: 'm', shift: 'M' },
      Comma: { normal: ',', shift: '<' },
      Period: { normal: '.', shift: '>' },
      Slash: { normal: '/', shift: '?' },
      Space: { normal: ' ', shift: ' ' },
    },
  },
  'en-azerty': {
    id: 'en-azerty',
    lang: 'en',
    nameFa: 'اروپایی (AZERTY)',
    nameEn: 'European AZERTY',
    shortName: 'AZERTY',
    descriptionFa: 'رایج در کیبوردهای فرانسوی‌زبان و برخی لپ‌تاپ‌های اروپایی با چیدمان ISO.',
    osHint: 'European / French',
    map: {
      Backquote: { normal: '²', shift: '~' },
      Digit1: { normal: '&', shift: '1' },
      Digit2: { normal: 'é', shift: '2' },
      Digit3: { normal: '"', shift: '3' },
      Digit4: { normal: "'", shift: '4' },
      Digit5: { normal: '(', shift: '5' },
      Digit6: { normal: '-', shift: '6' },
      Digit7: { normal: 'è', shift: '7' },
      Digit8: { normal: '_', shift: '8' },
      Digit9: { normal: 'ç', shift: '9' },
      Digit0: { normal: 'à', shift: '0' },
      Minus: { normal: ')', shift: '°' },
      Equal: { normal: '=', shift: '+' },
      KeyQ: { normal: 'a', shift: 'A' },
      KeyW: { normal: 'z', shift: 'Z' },
      KeyE: { normal: 'e', shift: 'E' },
      KeyR: { normal: 'r', shift: 'R' },
      KeyT: { normal: 't', shift: 'T' },
      KeyY: { normal: 'y', shift: 'Y' },
      KeyU: { normal: 'u', shift: 'U' },
      KeyI: { normal: 'i', shift: 'I' },
      KeyO: { normal: 'o', shift: 'O' },
      KeyP: { normal: 'p', shift: 'P' },
      BracketLeft: { normal: '^', shift: '¨' },
      BracketRight: { normal: '$', shift: '£' },
      Backslash: { normal: '*', shift: 'µ' },
      KeyA: { normal: 'q', shift: 'Q' },
      KeyS: { normal: 's', shift: 'S' },
      KeyD: { normal: 'd', shift: 'D' },
      KeyF: { normal: 'f', shift: 'F' },
      KeyG: { normal: 'g', shift: 'G' },
      KeyH: { normal: 'h', shift: 'H' },
      KeyJ: { normal: 'j', shift: 'J' },
      KeyK: { normal: 'k', shift: 'K' },
      KeyL: { normal: 'l', shift: 'L' },
      Semicolon: { normal: 'm', shift: 'M' },
      Quote: { normal: 'ù', shift: '%' },
      IntlBackslash: { normal: '<', shift: '>' },
      KeyZ: { normal: 'w', shift: 'W' },
      KeyX: { normal: 'x', shift: 'X' },
      KeyC: { normal: 'c', shift: 'C' },
      KeyV: { normal: 'v', shift: 'V' },
      KeyB: { normal: 'b', shift: 'B' },
      KeyN: { normal: 'n', shift: 'N' },
      KeyM: { normal: ',', shift: '?' },
      Comma: { normal: ';', shift: '.' },
      Period: { normal: ':', shift: '/' },
      Slash: { normal: '!', shift: '§' },
      Space: { normal: ' ', shift: ' ' },
    },
  },
};

export function getMergedKeyMap(
  layoutId: KeyboardLayoutId,
  overrides?: KeyOverrideMap
): Record<string, KeyMapping> {
  const base = KEYBOARD_LAYOUTS[layoutId].map;
  if (!overrides || Object.keys(overrides).length === 0) return base;
  const merged: Record<string, KeyMapping> = { ...base };
  for (const [code, ov] of Object.entries(overrides)) {
    const existing = merged[code] ?? { normal: '', shift: '' };
    merged[code] = {
      normal: ov.normal ?? existing.normal,
      shift: ov.shift ?? existing.shift,
      altGr: existing.altGr,
    };
  }
  return merged;
}

export interface TargetKeyInstruction {
  code: string;
  finger: FingerId;
  hand: 'left' | 'right' | 'both';
  needsShift: boolean;
  shiftCode: 'ShiftLeft' | 'ShiftRight' | null;
  shiftFinger: FingerId | null;
  isZwnj: boolean;
  displayLabel: string;
}

export function findTargetKeyForChar(
  char: string,
  layoutId: KeyboardLayoutId,
  overrides?: KeyOverrideMap
): TargetKeyInstruction | null {
  if (!char) return null;

  // Handle Zero-Width Non-Joiner (نیم‌فاصله)
  if (char === '\u200c') {
    return {
      code: 'Space',
      finger: 'r-thumb',
      hand: 'both',
      needsShift: true,
      shiftCode: 'ShiftLeft',
      shiftFinger: 'l-pinky',
      isZwnj: true,
      displayLabel: 'نیم‌فاصله (Shift + Space)',
    };
  }

  // Handle normal space
  if (char === ' ') {
    return {
      code: 'Space',
      finger: 'r-thumb',
      hand: 'both',
      needsShift: false,
      shiftCode: null,
      shiftFinger: null,
      isZwnj: false,
      displayLabel: 'فاصله (Space)',
    };
  }

  // Handle Enter/newline
  if (char === '\n') {
    return {
      code: 'Enter',
      finger: 'r-pinky',
      hand: 'right',
      needsShift: false,
      shiftCode: null,
      shiftFinger: null,
      isZwnj: false,
      displayLabel: 'Enter',
    };
  }

  const map = getMergedKeyMap(layoutId, overrides);

  const findInMap = (candidate: string, displayLabel: string): TargetKeyInstruction | null => {
    // First search unshifted layer
    for (const [code, mapping] of Object.entries(map)) {
      if (mapping.normal === candidate) {
        const phys = getPhysicalKeyDef(code);
        if (!phys) continue;
        return {
          code,
          finger: phys.finger,
          hand: phys.hand,
          needsShift: false,
          shiftCode: null,
          shiftFinger: null,
          isZwnj: false,
          displayLabel,
        };
      }
    }

    // Then search shifted layer (use OPPOSITE Shift for ergonomic 10-finger typing!)
    for (const [code, mapping] of Object.entries(map)) {
      if (mapping.shift === candidate) {
        const phys = getPhysicalKeyDef(code);
        if (!phys) continue;
        const shiftCode: 'ShiftLeft' | 'ShiftRight' =
          phys.hand === 'left' ? 'ShiftRight' : 'ShiftLeft';
        const shiftFinger: FingerId =
          phys.hand === 'left' ? 'r-pinky' : 'l-pinky';
        return {
          code,
          finger: phys.finger,
          hand: phys.hand,
          needsShift: true,
          shiftCode,
          shiftFinger,
          isZwnj: false,
          displayLabel,
        };
      }
    }

    return null;
  };

  // 1. Exact match in the active layout map
  const exact = findInMap(char, char);
  if (exact) return exact;

  // 2. Equivalent digit / symbol fallback (e.g. ASCII 0-9 <-> Persian ۰-۹ <-> Arabic ٠-٩, % <-> ٪, ي -> ی, ك -> ک)
  const digitCode = getAsciiDigit(char);
  if (digitCode !== null) {
    const persianDigit = String.fromCharCode(0x06f0 + Number(digitCode));
    const arabicDigit = String.fromCharCode(0x0660 + Number(digitCode));
    for (const eq of [persianDigit, digitCode, arabicDigit]) {
      if (eq === char) continue;
      const found = findInMap(eq, char);
      if (found) return found;
    }
    // Guaranteed physical top-row fallback for any digit regardless of custom overrides
    const physDigit = getPhysicalKeyDef(`Digit${digitCode}`);
    if (physDigit) {
      return {
        code: physDigit.code,
        finger: physDigit.finger,
        hand: physDigit.hand,
        needsShift: false,
        shiftCode: null,
        shiftFinger: null,
        isZwnj: false,
        displayLabel: char,
      };
    }
  }

  const equivs = CHAR_EQUIVALENTS[char];
  if (equivs) {
    for (const eq of equivs) {
      const found = findInMap(eq, char);
      if (found) return found;
    }
  }

  return null;
}

const CHAR_EQUIVALENTS: Record<string, string[]> = {
  '%': ['٪'],
  '٪': ['%'],
  'ي': ['ی'],
  'ك': ['ک'],
  'ى': ['ی'],
};

export function getAsciiDigit(char: string): string | null {
  if (char.length !== 1) return null;
  const cp = char.charCodeAt(0);
  if (cp >= 0x30 && cp <= 0x39) return char; // ASCII 0-9
  if (cp >= 0x06f0 && cp <= 0x06f9) return String(cp - 0x06f0); // Persian ۰-۹
  if (cp >= 0x0660 && cp <= 0x0669) return String(cp - 0x0660); // Arabic-Indic ٠-٩
  return null;
}

export function areTypingCharsEquivalent(
  typed: string,
  expected: string,
  lang: 'fa' | 'en'
): boolean {
  if (typed === expected) return true;
  if (lang === 'fa') {
    const tDigit = getAsciiDigit(typed);
    const eDigit = getAsciiDigit(expected);
    if (tDigit !== null && eDigit !== null && tDigit === eDigit) {
      return true;
    }
    if ((typed === '%' && expected === '٪') || (typed === '٪' && expected === '%')) {
      return true;
    }
  }
  return false;
}

export function formatUnicode(char: string): string {
  if (!char || char.length === 0) return '—';
  const cp = char.codePointAt(0);
  if (cp === undefined) return '—';
  return 'U+' + cp.toString(16).toUpperCase().padStart(4, '0');
}
