import type {
  AppSettings,
  KeyboardHardwareProfile,
  PersistedData,
  SessionRecord,
  UserProfileMeta,
} from '../types';
import { mirrorProfileToIndexedDb } from './idbBackup';
import { getLocalDateKey } from './typingCore';

const LAST_BACKUP_KEY = 'kelidban_last_backup_ts_v1';

export function getLastBackupAt(): number | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LAST_BACKUP_KEY);
    if (!raw) return null;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : null;
  } catch {
    return null;
  }
}

export function setLastBackupAt(ts: number = Date.now()): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LAST_BACKUP_KEY, String(ts));
  } catch {
    // Ignore storage errors
  }
}

export function getSessionNote(sessionId: string): string {
  if (typeof window === 'undefined') return '';
  try {
    const raw = window.localStorage.getItem('kelidban_session_notes_v1');
    if (!raw) return '';
    const map = JSON.parse(raw) as Record<string, string>;
    return map[sessionId] ?? '';
  } catch {
    return '';
  }
}

export function saveSessionNote(sessionId: string, note: string): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem('kelidban_session_notes_v1');
    const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    if (note.trim()) map[sessionId] = note.trim().slice(0, 140);
    else delete map[sessionId];
    window.localStorage.setItem('kelidban_session_notes_v1', JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

const STORAGE_KEY_BASE = 'kelidban_typing_studio_v1';
const PROFILES_META_KEY = 'kelidban_profiles_meta_v1';
const ACTIVE_PROFILE_KEY = 'kelidban_active_profile_v1';

export const DEFAULT_KEYBOARD_PROFILE: KeyboardHardwareProfile = {
  id: 'kb-default',
  name: 'کیبورد اصلی',
  formFactor: 'ansi',
  persianLayout: 'fa-isiri',
  englishLayout: 'en-qwerty',
  overrides: { fa: {}, en: {} },
  lastUsedAt: Date.now(),
};

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  themeMode: 'dark',
  practiceLang: 'fa',
  persianLayout: 'fa-isiri',
  englishLayout: 'en-qwerty',
  formFactor: 'ansi',
  soundProfile: 'topre',
  soundVolume: 0.8,
  showKeyboard: true,
  showHands: true,
  showDualLegends: true,
  showHeatmapOnKeyboard: false,
  blindFadeMode: false,
  lookaheadMode: true,
  liveGhostEnabled: false,
  metronomeEnabled: false,
  metronomeBpm: 120,
  autoMetronome: false,
  strictMode: false,
  includePunctuation: false,
  includeNumbers: false,
  timeDurationSec: 60,
  wordCount: 25,
  caretSmooth: true,
  zenMode: false,
  colorblindSafe: false,
  splitHands: false,
  fontChoice: 'vazirmatn',
  textSize: 'md',
  breakGuardEnabled: true,
  careerTrack: 'general',
  personalGoalWpm: { fa: 40, en: 55 },
  reminderTime: null,
  activeKeyboardProfileId: 'kb-default',
  progressiveUi: false,
  colorPalette: 'default',
  caretStyle: 'underline',
  fadeTypedWords: false,
  noBackspace: false,
  autoDimSidebars: false,
  dailyGoalSessions: 3,
  stereoSound: false,
  ambientNoise: 'off',
  wordCompleteTick: false,
  tapeMode: false,
  focusLineOnly: false,
  highContrast: false,
  relaxedSpacing: false,
};

export function getProfilesList(): UserProfileMeta[] {
  if (typeof window === 'undefined') {
    return [{ id: 'default', name: 'کاربر اصلی', createdAt: Date.now() }];
  }
  try {
    const raw = window.localStorage.getItem(PROFILES_META_KEY);
    if (!raw) return [{ id: 'default', name: 'کاربر اصلی', createdAt: Date.now() }];
    const parsed = JSON.parse(raw) as UserProfileMeta[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return [{ id: 'default', name: 'کاربر اصلی', createdAt: Date.now() }];
    }
    return parsed;
  } catch {
    return [{ id: 'default', name: 'کاربر اصلی', createdAt: Date.now() }];
  }
}

export function saveProfilesList(list: UserProfileMeta[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PROFILES_META_KEY, JSON.stringify(list));
  } catch {
    // Ignore quota errors
  }
}

export function getActiveProfileId(): string {
  if (typeof window === 'undefined') return 'default';
  try {
    return window.localStorage.getItem(ACTIVE_PROFILE_KEY) || 'default';
  } catch {
    return 'default';
  }
}

export function setActiveProfileId(id: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ACTIVE_PROFILE_KEY, id);
  } catch {
    // Ignore storage restriction errors
  }
}

function getStorageKey(profileId = getActiveProfileId()): string {
  return profileId === 'default' ? STORAGE_KEY_BASE : `${STORAGE_KEY_BASE}_${profileId}`;
}

export function getDefaultPersistedData(): PersistedData {
  return {
    settings: { ...DEFAULT_SETTINGS, personalGoalWpm: { ...DEFAULT_SETTINGS.personalGoalWpm } },
    keyStats: {},
    bigramStats: {},
    trigramStats: {},
    hourlyStats: {},
    activityHeatmap: {},
    sessions: [],
    lessonProgress: {},
    customOverrides: { fa: {}, en: {} },
    keyboardProfiles: [{ ...DEFAULT_KEYBOARD_PROFILE, overrides: { fa: {}, en: {} } }],
    lastCalibratedAt: null,
    gameBestScore: { fa: 0, en: 0 },
    streakDays: 0,
    streakFreezes: 1,
    lastActiveDate: null,
    dailyChallengeDoneDate: null,
    customText: {
      fa: 'تمرین روزانه و هدفمند باعث می‌شود بدون نگاه کردن به صفحه‌کلید، سریع و دقیق تایپ کنید.',
      en: 'Deliberate daily practice trains your fingers to move with quiet precision and effortless speed.',
    },
    bookBookmark: null,
    draftSession: null,
    errorEvents: [],
    confusionCounts: {},
    srSchedule: {},
    dailyWarmup: null,
    unlockedKeysCount: { fa: 6, en: 6 },
    chatterFaultCount: 0,
    shadowWins: 0,
    bossWins: 0,
    onboardingCompleted: false,
    placementCompleted: { fa: false, en: false },
  };
}

export function loadPersistedData(profileId?: string): PersistedData {
  if (typeof window === 'undefined') return getDefaultPersistedData();
  try {
    const raw = window.localStorage.getItem(getStorageKey(profileId));
    if (!raw) return getDefaultPersistedData();
    const parsed = JSON.parse(raw) as Partial<PersistedData>;
    const defaults = getDefaultPersistedData();
    return {
      ...defaults,
      ...parsed,
      settings: {
        ...defaults.settings,
        ...(parsed.settings ?? {}),
        personalGoalWpm: {
          fa: parsed.settings?.personalGoalWpm?.fa ?? defaults.settings.personalGoalWpm.fa,
          en: parsed.settings?.personalGoalWpm?.en ?? defaults.settings.personalGoalWpm.en,
        },
        themeMode: parsed.settings?.themeMode ?? parsed.settings?.theme ?? 'dark',
      },
      sessions: Array.isArray(parsed.sessions)
        ? parsed.sessions.filter(
            (s) => s && typeof s.id === 'string' && typeof s.wpm === 'number' && Number.isFinite(s.wpm)
          )
        : [],
      keyStats: parsed.keyStats && typeof parsed.keyStats === 'object' ? parsed.keyStats : {},
      bigramStats:
        parsed.bigramStats && typeof parsed.bigramStats === 'object' ? parsed.bigramStats : {},
      trigramStats: parsed.trigramStats ?? {},
      hourlyStats: parsed.hourlyStats ?? {},
      activityHeatmap: parsed.activityHeatmap ?? {},
      customOverrides: {
        fa: parsed.customOverrides?.fa ?? {},
        en: parsed.customOverrides?.en ?? {},
      },
      keyboardProfiles:
        Array.isArray(parsed.keyboardProfiles) && parsed.keyboardProfiles.length > 0
          ? parsed.keyboardProfiles
          : defaults.keyboardProfiles,
      gameBestScore: {
        fa: parsed.gameBestScore?.fa ?? 0,
        en: parsed.gameBestScore?.en ?? 0,
      },
      streakFreezes: parsed.streakFreezes ?? 1,
      dailyChallengeDoneDate: parsed.dailyChallengeDoneDate ?? null,
      customText: {
        fa: parsed.customText?.fa ?? defaults.customText.fa,
        en: parsed.customText?.en ?? defaults.customText.en,
      },
      bookBookmark: parsed.bookBookmark ?? null,
      draftSession: parsed.draftSession ?? null,
      errorEvents: Array.isArray(parsed.errorEvents)
        ? parsed.errorEvents.slice(0, 320)
        : [],
      confusionCounts: parsed.confusionCounts ?? {},
      srSchedule: parsed.srSchedule ?? {},
      dailyWarmup: parsed.dailyWarmup ?? null,
      unlockedKeysCount: {
        fa: parsed.unlockedKeysCount?.fa ?? 6,
        en: parsed.unlockedKeysCount?.en ?? 6,
      },
      chatterFaultCount: parsed.chatterFaultCount ?? 0,
      shadowWins: parsed.shadowWins ?? 0,
      bossWins: parsed.bossWins ?? 0,
      onboardingCompleted:
        parsed.onboardingCompleted ??
        (Array.isArray(parsed.sessions) && parsed.sessions.length > 0),
      placementCompleted: {
        fa: parsed.placementCompleted?.fa ?? false,
        en: parsed.placementCompleted?.en ?? false,
      },
    };
  } catch {
    return getDefaultPersistedData();
  }
}

export function savePersistedData(data: PersistedData, profileId?: string): void {
  if (typeof window === 'undefined') return;
  const resolvedId = profileId ?? getActiveProfileId();
  try {
    window.localStorage.setItem(getStorageKey(resolvedId), JSON.stringify(data));
  } catch {
    // Ignore quota errors silently; IndexedDB mirror below keeps history safe.
  }
  void mirrorProfileToIndexedDb(resolvedId, data);
}

export function deleteProfileData(profileId: string): void {
  if (typeof window === 'undefined' || profileId === 'default') return;
  try {
    window.localStorage.removeItem(getStorageKey(profileId));
  } catch {
    // Ignore storage restriction errors
  }
}

export function updateStreakWithFreeze(
  currentStreak: number,
  lastActiveDate: string | null,
  availableFreezes: number
): {
  streakDays: number;
  lastActiveDate: string;
  streakFreezes: number;
  usedFreeze: boolean;
} {
  const today = getLocalDateKey();
  if (lastActiveDate === today) {
    return {
      streakDays: Math.max(1, currentStreak),
      lastActiveDate: today,
      streakFreezes: availableFreezes,
      usedFreeze: false,
    };
  }
  const yesterdayDate = getLocalDateKey(new Date(Date.now() - 86400000));
  if (lastActiveDate === yesterdayDate) {
    return {
      streakDays: currentStreak + 1,
      lastActiveDate: today,
      streakFreezes: availableFreezes,
      usedFreeze: false,
    };
  }
  const twoDaysAgo = getLocalDateKey(new Date(Date.now() - 2 * 86400000));
  if (lastActiveDate === twoDaysAgo && availableFreezes > 0 && currentStreak > 0) {
    return {
      streakDays: currentStreak + 1,
      lastActiveDate: today,
      streakFreezes: availableFreezes - 1,
      usedFreeze: true,
    };
  }
  return {
    streakDays: 1,
    lastActiveDate: today,
    streakFreezes: Math.max(1, availableFreezes),
    usedFreeze: false,
  };
}

export function updateStreak(
  currentStreak: number,
  lastActiveDate: string | null
): {
  streakDays: number;
  lastActiveDate: string;
} {
  const res = updateStreakWithFreeze(currentStreak, lastActiveDate, 0);
  return { streakDays: res.streakDays, lastActiveDate: res.lastActiveDate };
}

export function exportProgressJson(data: PersistedData): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `kelidban-backup-${getLocalDateKey()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  setLastBackupAt(Date.now());
}

export function parseAndValidateBackupJson(rawText: string): {
  ok: boolean;
  data?: Partial<PersistedData>;
  errorFa?: string;
} {
  try {
    const parsed = JSON.parse(rawText) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ok: false, errorFa: 'ساختار فایل JSON معتبر نیست.' };
    }
    const obj = parsed as Partial<PersistedData>;
    if (!Array.isArray(obj.sessions) && !obj.keyStats && !obj.settings) {
      return { ok: false, errorFa: 'این فایل مربوط به پشتیبان کلیدبان نیست.' };
    }
    return { ok: true, data: obj };
  } catch {
    return { ok: false, errorFa: 'خواندن فایل JSON ناموفق بود.' };
  }
}

export function mergeImportedData(
  current: PersistedData,
  imported: Partial<PersistedData>
): PersistedData {
  const existingIds = new Set(current.sessions.map((s) => s.id));
  const mergedSessions: SessionRecord[] = [...current.sessions];
  if (Array.isArray(imported.sessions)) {
    for (const s of imported.sessions) {
      if (s && s.id && !existingIds.has(s.id) && typeof s.wpm === 'number') {
        mergedSessions.push(s);
      }
    }
  }
  mergedSessions.sort((a, b) => b.timestamp - a.timestamp);

  return {
    ...current,
    sessions: mergedSessions.slice(0, 200),
    keyStats: { ...(imported.keyStats ?? {}), ...current.keyStats },
    bigramStats: { ...(imported.bigramStats ?? {}), ...current.bigramStats },
    trigramStats: { ...(imported.trigramStats ?? {}), ...current.trigramStats },
    hourlyStats: { ...(imported.hourlyStats ?? {}), ...current.hourlyStats },
    activityHeatmap: { ...(imported.activityHeatmap ?? {}), ...current.activityHeatmap },
    lessonProgress: { ...(imported.lessonProgress ?? {}), ...current.lessonProgress },
    confusionCounts: { ...(imported.confusionCounts ?? {}), ...current.confusionCounts },
    streakDays: Math.max(current.streakDays, imported.streakDays ?? 0),
    gameBestScore: {
      fa: Math.max(current.gameBestScore.fa, imported.gameBestScore?.fa ?? 0),
      en: Math.max(current.gameBestScore.en, imported.gameBestScore?.en ?? 0),
    },
    shadowWins: Math.max(current.shadowWins, imported.shadowWins ?? 0),
    bossWins: Math.max(current.bossWins, imported.bossWins ?? 0),
  };
}

function escapeCsvCell(val: unknown): string {
  const str = String(val ?? '');
  // Prevent CSV formula injection
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function exportSessionsCsv(data: PersistedData): void {
  const header = [
    'id',
    'date',
    'lang',
    'mode',
    'wpm',
    'rawWpm',
    'effectiveWpm',
    'accuracy',
    'consistency',
    'durationSec',
    'errors',
    'backspaces',
  ];
  const rows = data.sessions.map((s) =>
    [
      s.id,
      new Date(s.timestamp).toISOString(),
      s.lang,
      s.mode,
      s.wpm,
      s.rawWpm,
      s.effectiveWpm ?? s.wpm,
      s.accuracy,
      s.consistency,
      s.durationSec.toFixed(1),
      s.errorChars,
      s.backspaceCount ?? 0,
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  // UTF-8 BOM for clean Persian rendering in Excel
  const csv = '\uFEFF' + [header.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `kelidban-sessions-${getLocalDateKey()}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
