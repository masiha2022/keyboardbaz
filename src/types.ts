export type AppLanguage = 'fa' | 'en';
export type PracticeLanguage = 'fa' | 'en';
export type PhysicalFormFactor = 'ansi' | 'iso';

export type PersianLayoutId = 'fa-isiri' | 'fa-legacy' | 'fa-mac';
export type EnglishLayoutId = 'en-qwerty' | 'en-dvorak' | 'en-colemak' | 'en-azerty';
export type KeyboardLayoutId = PersianLayoutId | EnglishLayoutId;

export type FingerId =
  | 'l-pinky'
  | 'l-ring'
  | 'l-middle'
  | 'l-index'
  | 'l-thumb'
  | 'r-thumb'
  | 'r-index'
  | 'r-middle'
  | 'r-ring'
  | 'r-pinky';

export type SoundProfile =
  | 'topre'
  | 'holy-panda'
  | 'oil-king'
  | 'cherry-blue'
  | 'cherry-brown'
  | 'cherry-red'
  | 'quiet-laptop'
  | 'linear'
  | 'typewriter'
  | 'off';

export type AmbientNoiseKind = 'off' | 'brown' | 'rain';

export type FontChoice = 'vazirmatn' | 'system';
export type TextSizeChoice = 'md' | 'lg' | 'xl';
export type CareerTrack = 'general' | 'programmer' | 'writer' | 'office';
export type ThemeMode = 'light' | 'dark' | 'auto';
export type ColorPalette = 'default' | 'paper' | 'slate' | 'sage' | 'midnight';
export type CaretStyle = 'underline' | 'bar' | 'block';

export type NavTab = 'practice' | 'progress' | 'games' | 'detect';

export interface KeyMapping {
  normal: string;
  shift: string;
  altGr?: string;
}

export interface PhysicalKeyDef {
  code: string;
  label: string;
  row: number;
  width: number; // relative units (1 = standard key)
  finger: FingerId;
  hand: 'left' | 'right' | 'both';
  isModifier?: boolean;
  isHomeBump?: boolean;
  onlyFormFactor?: PhysicalFormFactor;
}

export interface KeyboardLayoutDef {
  id: KeyboardLayoutId;
  lang: PracticeLanguage;
  nameFa: string;
  nameEn: string;
  shortName: string;
  descriptionFa: string;
  osHint: string;
  map: Record<string, KeyMapping>;
}

export interface KeyOverrideMap {
  [code: string]: {
    normal?: string;
    shift?: string;
  };
}

export interface KeyboardHardwareProfile {
  id: string;
  name: string;
  formFactor: PhysicalFormFactor;
  persianLayout: PersianLayoutId;
  englishLayout: EnglishLayoutId;
  overrides: Record<PracticeLanguage, KeyOverrideMap>;
  lastUsedAt: number;
}

export interface DetectedHardwareState {
  os: 'Windows' | 'macOS' | 'Linux' | 'ChromeOS' | 'Unknown';
  browser: string;
  formFactor: PhysicalFormFactor;
  formFactorConfidence: 'auto' | 'confirmed' | 'default';
  persianLayout: PersianLayoutId;
  persianConfidence: number; // 0..100
  englishLayout: EnglishLayoutId;
  englishConfidence: number; // 0..100
  arabicIssueDetected: boolean;
  arabicSampleChar: string | null;
  capsLockOn: boolean;
  numLockOn?: boolean;
  lastKeyCode: string | null;
  lastKeyChar: string | null;
  lastKeyUnicode: string | null;
  inputLangMismatch: PracticeLanguage | null;
  customOverrides: Record<PracticeLanguage, KeyOverrideMap>;
  layoutMapApiSupported: boolean;
  evidenceLog: string[];
  lastCalibratedAt: number | null;
}

export interface KeyStats {
  key: string;
  lang: PracticeLanguage;
  attempts: number;
  errors: number;
  totalLatencyMs: number;
  ewmaLatencyMs: number;
  ewmaAccuracy: number; // 0..1
  lastPracticedAt: number;
}

export interface BigramStats {
  bigram: string;
  lang: PracticeLanguage;
  attempts: number;
  errors: number;
  totalLatencyMs: number;
}

export interface TrigramStats {
  trigram: string;
  lang: PracticeLanguage;
  attempts: number;
  errors: number;
  totalLatencyMs: number;
}

export interface HourlyBucket {
  sessions: number;
  totalWpm: number;
  totalAccuracy: number;
}

export interface ActivityDay {
  sessions: number;
  minutes: number;
  bestWpm: number;
}

export interface WpmSample {
  second: number;
  wpm: number;
  rawWpm: number;
  errors: number;
}

export interface SessionRecord {
  id: string;
  timestamp: number;
  lang: PracticeLanguage;
  mode: PracticeMode;
  lessonId?: string;
  lessonTitle?: string;
  layoutId: KeyboardLayoutId;
  durationSec: number;
  wpm: number;
  rawWpm: number;
  effectiveWpm?: number;
  cpm: number;
  accuracy: number;
  consistency: number;
  totalChars: number;
  correctChars: number;
  errorChars: number;
  backspaceCount?: number;
  fatigueDelta?: number; // WPM change from first 30% to last 30%
  chatterIgnored?: number;
  weakKeys: string[];
  missedWords?: string[];
  samples: WpmSample[];
}

export interface LessonDef {
  id: string;
  order: number;
  lang: PracticeLanguage;
  tier: 'شروع از صفر' | 'مقدماتی' | 'میانی' | 'پیشرفته' | 'تخصصی';
  track?: CareerTrack | 'numpad' | 'transition';
  titleFa: string;
  subtitleFa: string;
  focusKeys: string[];
  targetWpm: number;
  targetAccuracy: number;
  textGeneratorPool: string[];
  fixedSample?: string;
}

export interface LessonProgress {
  lessonId: string;
  bestWpm: number;
  bestAccuracy: number;
  stars: number; // 0..3
  completions: number;
  lastAttemptAt: number;
}

export interface FingerInfo {
  id: FingerId;
  labelFa: string;
  labelEn: string;
  hand: 'left' | 'right';
  colorLight: string;
  colorDark: string;
  tintLight: string;
  tintDark: string;
}

export type PracticeMode =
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

export interface SpacedRepItem {
  key: string;
  lang: PracticeLanguage;
  intervalDays: number; // 1 -> 2 -> 5 -> 14
  reps: number;
  lastReviewedAt: number;
  nextDueAt: number;
  resolved: boolean;
}

export interface DailyWarmupProgress {
  date: string; // YYYY-MM-DD
  completedPhases: number[]; // 1, 2, 3
}

export interface AdaptiveGoal {
  lang: PracticeLanguage;
  targetWpm: number;
  targetAccuracy: number;
  reasonFa: string;
  trend: 'up' | 'steady' | 'recover';
}

export interface MasteryBadge {
  id: string;
  titleFa: string;
  descriptionFa: string;
  earned: boolean;
  progressLabel: string;
}

export interface DraftSessionState {
  lang: PracticeLanguage;
  mode: PracticeMode;
  targetText: string;
  cursor: number;
  typedChars: string[];
  errorFlags: boolean[];
  totalAttempts: number;
  totalErrors: number;
  savedAt: number;
}

export interface BookBookmark {
  title: string;
  lang: PracticeLanguage;
  text: string;
  cursor: number;
  updatedAt: number;
}

export interface AppSettings {
  theme: 'light' | 'dark';
  themeMode: ThemeMode;
  practiceLang: PracticeLanguage;
  persianLayout: PersianLayoutId;
  englishLayout: EnglishLayoutId;
  formFactor: PhysicalFormFactor;
  soundProfile: SoundProfile;
  soundVolume: number; // 0..1
  showKeyboard: boolean;
  showHands: boolean;
  showDualLegends: boolean;
  showHeatmapOnKeyboard: boolean;
  blindFadeMode: boolean;
  lookaheadMode: boolean;
  liveGhostEnabled: boolean;
  metronomeEnabled: boolean;
  metronomeBpm: number;
  autoMetronome: boolean;
  strictMode: boolean;
  includePunctuation: boolean;
  includeNumbers: boolean;
  timeDurationSec: 15 | 30 | 60 | 120;
  wordCount: 10 | 25 | 50 | 100;
  caretSmooth: boolean;
  zenMode: boolean;
  colorblindSafe: boolean;
  splitHands: boolean;
  fontChoice: FontChoice;
  textSize: TextSizeChoice;
  breakGuardEnabled: boolean;
  careerTrack: CareerTrack;
  personalGoalWpm: Record<PracticeLanguage, number>;
  reminderTime: string | null; // "HH:MM"
  activeKeyboardProfileId: string;
  progressiveUi: boolean;
  colorPalette?: ColorPalette;
  caretStyle?: CaretStyle;
  fadeTypedWords?: boolean;
  noBackspace?: boolean;
  autoDimSidebars?: boolean;
  dailyGoalSessions?: number;
  stereoSound?: boolean;
  ambientNoise?: AmbientNoiseKind;
  wordCompleteTick?: boolean;
  tapeMode?: boolean;
  focusLineOnly?: boolean;
  highContrast?: boolean;
  relaxedSpacing?: boolean;
}

export type RootCauseId =
  | 'neighbor-slip'
  | 'shift-error'
  | 'same-hand-shift'
  | 'zwnj-omission'
  | 'layout-mismatch'
  | 'phonetic-confusion'
  | 'transposition'
  | 'weak-finger'
  | 'bigram-transition'
  | 'row-jump'
  | 'rhythm-rush'
  | 'context-interference'
  | 'space-timing';

export interface ErrorEvent {
  timestamp: number;
  lang: PracticeLanguage;
  expectedChar: string;
  typedChar: string;
  expectedCode: string | null;
  typedCode: string;
  prevChar: string;
  expectedNeedsShift: boolean;
  shiftUsed: boolean;
  sameHandShift: boolean;
  latencyMs: number;
  isTransposition?: boolean;
}

export interface CorrectivePlan {
  id: string;
  rootCause: RootCauseId;
  lang: PracticeLanguage;
  titleFa: string;
  coachTipFa: string;
  focusKeys: string[];
  drillText: string;
  targetAccuracy: number;
  targetWpm: number;
  isLayoutFix?: boolean;
}

export interface DiagnosticInsight {
  id: string;
  rootCause: RootCauseId;
  severity: 'high' | 'medium' | 'low';
  titleFa: string;
  rootCauseFa: string;
  evidenceFa: string;
  guidanceFa: string;
  occurrences: number;
  score: number;
  plan: CorrectivePlan;
}

export interface FriendChallenge {
  id: string;
  lang: PracticeLanguage;
  text: string;
  targetWpm: number;
  creatorName?: string;
}

export interface UserProfileMeta {
  id: string;
  name: string;
  createdAt: number;
  color?: string;
}

export interface PersistedData {
  settings: AppSettings;
  keyStats: Record<string, KeyStats>;
  bigramStats: Record<string, BigramStats>;
  trigramStats: Record<string, TrigramStats>;
  hourlyStats: Record<number, HourlyBucket>; // 0..23
  activityHeatmap: Record<string, ActivityDay>; // YYYY-MM-DD
  sessions: SessionRecord[];
  lessonProgress: Record<string, LessonProgress>;
  customOverrides: Record<PracticeLanguage, KeyOverrideMap>;
  keyboardProfiles: KeyboardHardwareProfile[];
  lastCalibratedAt: number | null;
  gameBestScore: Record<PracticeLanguage, number>;
  streakDays: number;
  streakFreezes: number;
  lastActiveDate: string | null;
  dailyChallengeDoneDate: string | null;
  customText: Record<PracticeLanguage, string>;
  bookBookmark: BookBookmark | null;
  draftSession: DraftSessionState | null;
  errorEvents: ErrorEvent[];
  confusionCounts: Record<string, number>;
  srSchedule: Record<string, SpacedRepItem>;
  dailyWarmup: DailyWarmupProgress | null;
  unlockedKeysCount: Record<PracticeLanguage, number>;
  chatterFaultCount: number;
  shadowWins: number;
  bossWins: number;
  onboardingCompleted: boolean;
  placementCompleted: Record<PracticeLanguage, boolean>;
}
