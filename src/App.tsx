import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { Monitor, Moon, Sun, SlidersHorizontal, Command, RotateCcw, X } from 'lucide-react';
import type {
  AppSettings,
  BigramStats,
  CorrectivePlan,
  DetectedHardwareState,
  DraftSessionState,
  ErrorEvent,
  FriendChallenge,
  KeyStats,
  KeyboardHardwareProfile,
  LessonDef,
  NavTab,
  PersistedData,
  PracticeLanguage,
  PracticeMode,
  SessionRecord,
  TrigramStats,
  UserProfileMeta,
} from './types';
import { LESSONS } from './data/lessons';
import {
  fingerprintKeystroke,
  getInitialHardwareState,
  probeKeyboardLayoutMap,
} from './lib/keyboardDetector';
import { getLocalDateKey } from './lib/typingCore';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  deleteProfileData,
  exportProgressJson,
  exportSessionsCsv,
  getActiveProfileId,
  getDefaultPersistedData,
  getProfilesList,
  loadPersistedData,
  mergeImportedData,
  savePersistedData,
  saveProfilesList,
  setActiveProfileId,
  updateStreakWithFreeze,
} from './lib/storage';
import { scheduleSpacedRepReview } from './lib/progressionEngine';
import {
  buildMicroDoseDrill,
  decodeChallengeFromUrl,
  getPlacementTestText,
  recordActivityDay,
  recordHourlyStat,
} from './lib/intelligenceEngine';
import { setAmbientNoise } from './lib/soundEngine';
import { TypingStage } from './components/TypingStage';
const LessonsAnalyticsView = lazy(() =>
  import('./components/LessonsAnalyticsView').then((m) => ({ default: m.LessonsAnalyticsView }))
);
const KeyboardDetectorView = lazy(() =>
  import('./components/KeyboardDetectorView').then((m) => ({ default: m.KeyboardDetectorView }))
);
const TypingGames = lazy(() =>
  import('./components/TypingGames').then((m) => ({ default: m.TypingGames }))
);
const BeginnerBootcamp = lazy(() =>
  import('./components/BeginnerBootcamp').then((m) => ({ default: m.BeginnerBootcamp }))
);
import type { ProgressSubTab } from './components/LessonsAnalyticsView';
import { ProfileMenu } from './components/ProfileMenu';
import { FirstRunWizard, type ExperienceLevel } from './components/FirstRunWizard';
import { OfflineIndicator } from './components/PWAInstallButton';
import { CommandPalette } from './components/CommandPalette';
import { StudioToolsModal, type StudioToolsTab } from './components/StudioToolsModal';

const NAV_ITEMS: { id: NavTab; label: string }[] = [
  { id: 'practice', label: 'تمرین' },
  { id: 'progress', label: 'دوره‌ها' },
  { id: 'games', label: 'بازی‌ها' },
  { id: 'detect', label: 'تشخیص کیبورد' },
];

export default function App() {
  const [profiles, setProfiles] = useState<UserProfileMeta[]>(() => getProfilesList());
  const [activeProfileId, setActiveProfileState] = useState<string>(() => getActiveProfileId());
  const [data, setData] = useState<PersistedData>(() => loadPersistedData(getActiveProfileId()));
  const [activeTab, setActiveTab] = useState<NavTab>('practice');
  const [progressSubTab, setProgressSubTab] = useState<{ tab: ProgressSubTab; seq: number } | null>(null);
  const [activeLesson, setActiveLesson] = useState<LessonDef | null>(null);
  const [activeCorrectivePlan, setActiveCorrectivePlan] = useState<CorrectivePlan | null>(null);
  const [forcedFocusKeys, setForcedFocusKeys] = useState<string[] | null>(null);
  const [quickTestTrigger, setQuickTestTrigger] = useState<number>(0);
  const [externalModeTrigger, setExternalModeTrigger] = useState<{
    mode: PracticeMode;
    seq: number;
  } | null>(null);
  const [beginnerGuideLang, setBeginnerGuideLang] = useState<PracticeLanguage | null>(null);
  const [showOnboarding, setShowOnboarding] = useState<boolean>(() => !data.onboardingCompleted);
  const [commandOpen, setCommandOpen] = useState<boolean>(false);
  const [studioToolsTab, setStudioToolsTab] = useState<StudioToolsTab | null>(null);
  const [incomingChallenge, setIncomingChallenge] = useState<FriendChallenge | null>(null);
  const [toastMsg, setToastMsg] = useState<{ text: string; actionLabel?: string; onAction?: () => void } | null>(null);
  const [allowCompactKeyboard, setAllowCompactKeyboard] = useState<boolean>(false);
  const [isNarrowViewport, setIsNarrowViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 900 : false
  );

  const undoSnapshotRef = useRef<PersistedData | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const lastReminderDateRef = useRef<string>('');

  const showToast = useCallback(
    (text: string, opts?: { actionLabel?: string; onAction?: () => void; ms?: number }) => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      setToastMsg({ text, actionLabel: opts?.actionLabel, onAction: opts?.onAction });
      toastTimerRef.current = window.setTimeout(() => setToastMsg(null), opts?.ms ?? 4500);
    },
    []
  );

  useEffect(() => {
    const onResize = () => setIsNarrowViewport(window.innerWidth < 900);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Read serverless friend challenge link (?challenge=...) on mount
  useEffect(() => {
    const ch = decodeChallengeFromUrl();
    if (ch) {
      setIncomingChallenge(ch);
    }
  }, []);

  // Global Ctrl+K / Cmd+K Command Palette listener
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const [hardware, setHardware] = useState<DetectedHardwareState>(() =>
    getInitialHardwareState(
      data.settings.persianLayout,
      data.settings.englishLayout,
      data.settings.formFactor,
      data.customOverrides,
      data.lastCalibratedAt
    )
  );

  // Sync Tailwind v4 dark class + auto system theme + serene color palette
  useEffect(() => {
    const apply = (isDark: boolean) => {
      document.documentElement.classList.toggle('dark', isDark);
    };
    const pal = data.settings.colorPalette ?? 'default';
    if (pal === 'default') {
      delete document.documentElement.dataset.palette;
    } else {
      document.documentElement.dataset.palette = pal;
    }
    if (data.settings.highContrast) {
      document.documentElement.dataset.contrast = 'high';
    } else {
      delete document.documentElement.dataset.contrast;
    }
    if (data.settings.themeMode === 'auto' && typeof window !== 'undefined') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      apply(mq.matches);
      const onChange = (e: MediaQueryListEvent) => apply(e.matches);
      mq.addEventListener?.('change', onChange);
      return () => mq.removeEventListener?.('change', onChange);
    }
    apply(data.settings.theme === 'dark');
  }, [
    data.settings.theme,
    data.settings.themeMode,
    data.settings.colorPalette,
    data.settings.highContrast,
  ]);

  // Sync pure Web Audio ambient focus noise
  useEffect(() => {
    setAmbientNoise(data.settings.ambientNoise ?? 'off', data.settings.soundVolume);
  }, [data.settings.ambientNoise, data.settings.soundVolume]);

  // Persist changes to active profile's localStorage slot
  useEffect(() => {
    savePersistedData(data, activeProfileId);
  }, [data, activeProfileId]);

  // Gentle 20-20-20 ergonomics break guard toast with quick wrist stretch cue
  useEffect(() => {
    if (!data.settings.breakGuardEnabled) return;
    const id = window.setInterval(() => {
      showToast('استراحت ۲۰-۲۰-۲۰: ۲۰ ثانیه به دور نگاه کن و دو بار مچ دست‌ها را آرام بچرخان.', {
        ms: 6500,
      });
    }, 20 * 60_000);
    return () => window.clearInterval(id);
  }, [data.settings.breakGuardEnabled, showToast]);

  // Optional local browser Notification reminder
  useEffect(() => {
    const rt = data.settings.reminderTime;
    if (!rt || typeof Notification === 'undefined') return;
    const id = window.setInterval(() => {
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const today = getLocalDateKey(now);
      if (hhmm === rt && lastReminderDateRef.current !== today && Notification.permission === 'granted') {
        lastReminderDateRef.current = today;
        try {
          new Notification('کلیدبان', { body: 'وقت ۱۰ دقیقه تمرین تایپ ده‌انگشتی امروز است!' });
        } catch {
          // Ignore Notification errors
        }
      }
    }, 30_000);
    return () => window.clearInterval(id);
  }, [data.settings.reminderTime]);

  // Silent hardware layout probe on Chromium browsers
  useEffect(() => {
    let active = true;
    probeKeyboardLayoutMap().then((res) => {
      if (!active || !res) return;
      if (res.englishLayout || res.persianLayout || res.evidence) {
        setData((prev) => ({
          ...prev,
          settings: {
            ...prev.settings,
            ...(res.englishLayout ? { englishLayout: res.englishLayout } : {}),
            ...(res.persianLayout ? { persianLayout: res.persianLayout } : {}),
          },
        }));
        setHardware((prev) => ({
          ...prev,
          ...(res.englishLayout ? { englishLayout: res.englishLayout, englishConfidence: 88 } : {}),
          ...(res.persianLayout ? { persianLayout: res.persianLayout, persianConfidence: 85 } : {}),
          evidenceLog: res.evidence
            ? [res.evidence, ...prev.evidenceLog].slice(0, 14)
            : prev.evidenceLog,
        }));
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handleUpdateSettings = useCallback((patch: Partial<AppSettings>) => {
    setData((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...patch,
      },
    }));
    if (patch.persianLayout || patch.englishLayout || patch.formFactor) {
      setHardware((prev) => ({
        ...prev,
        ...(patch.persianLayout ? { persianLayout: patch.persianLayout } : {}),
        ...(patch.englishLayout ? { englishLayout: patch.englishLayout } : {}),
        ...(patch.formFactor
          ? { formFactor: patch.formFactor, formFactorConfidence: 'confirmed' as const }
          : {}),
      }));
    }
  }, []);

  const handleKeystrokeEvent = useCallback(
    (e: KeyboardEvent) => {
      const practiceLang = activeLesson ? activeLesson.lang : data.settings.practiceLang;
      setHardware((prev) => {
        const result = fingerprintKeystroke(prev, e, practiceLang);
        if (
          result.suggestedPersianLayout ||
          result.suggestedEnglishLayout ||
          result.suggestedFormFactor
        ) {
          window.setTimeout(() => {
            setData((cur) => ({
              ...cur,
              settings: {
                ...cur.settings,
                ...(result.suggestedPersianLayout
                  ? { persianLayout: result.suggestedPersianLayout }
                  : {}),
                ...(result.suggestedEnglishLayout
                  ? { englishLayout: result.suggestedEnglishLayout }
                  : {}),
                ...(result.suggestedFormFactor
                  ? { formFactor: result.suggestedFormFactor }
                  : {}),
              },
            }));
          }, 0);
        }
        if (result.overrideRecorded) {
          const ov = result.overrideRecorded;
          window.setTimeout(() => {
            setData((cur) => ({
              ...cur,
              customOverrides: {
                ...cur.customOverrides,
                [ov.lang]: {
                  ...cur.customOverrides[ov.lang],
                  [ov.code]: {
                    ...cur.customOverrides[ov.lang][ov.code],
                    ...(ov.shifted ? { shift: ov.char } : { normal: ov.char }),
                  },
                },
              },
            }));
          }, 0);
        }
        return result.nextState;
      });
    },
    [activeLesson, data.settings.practiceLang]
  );

  const handleStatsUpdate = useCallback(
    (
      nextKeys: Record<string, KeyStats>,
      nextBigrams: Record<string, BigramStats>,
      nextTrigrams?: Record<string, TrigramStats>
    ) => {
      setData((prev) => ({
        ...prev,
        keyStats: nextKeys,
        bigramStats: nextBigrams,
        ...(nextTrigrams ? { trigramStats: nextTrigrams } : {}),
      }));
    },
    []
  );

  const handleChatterIgnored = useCallback(() => {
    setData((prev) => ({
      ...prev,
      chatterFaultCount: (prev.chatterFaultCount ?? 0) + 1,
    }));
  }, []);

  const handleSaveDraft = useCallback((draft: DraftSessionState | null) => {
    setData((prev) => ({ ...prev, draftSession: draft }));
  }, []);

  const handleSessionComplete = useCallback(
    (session: SessionRecord, lessonId?: string): boolean => {
      let isPersonalBest = false;
      setData((prev) => {
        const prevLangBest = prev.sessions
          .filter((s) => s.lang === session.lang)
          .reduce((max, s) => Math.max(max, s.wpm), 0);
        isPersonalBest = session.wpm > prevLangBest && session.accuracy >= 85;

        const nextStreak = updateStreakWithFreeze(
          prev.streakDays,
          prev.lastActiveDate,
          prev.streakFreezes ?? 1
        );

        let nextLessonProgress = prev.lessonProgress;
        if (lessonId) {
          const lessonDef = LESSONS.find((l) => l.id === lessonId);
          if (lessonDef) {
            const passed =
              session.wpm >= lessonDef.targetWpm &&
              session.accuracy >= lessonDef.targetAccuracy;
            const stars =
              session.accuracy >= lessonDef.targetAccuracy + 2 &&
              session.wpm >= lessonDef.targetWpm + 8
                ? 3
                : passed
                  ? 2
                  : session.accuracy >= 88
                    ? 1
                    : 0;
            const existing = prev.lessonProgress[lessonId];
            nextLessonProgress = {
              ...prev.lessonProgress,
              [lessonId]: {
                lessonId,
                bestWpm: Math.max(existing?.bestWpm ?? 0, session.wpm),
                bestAccuracy: Math.max(existing?.bestAccuracy ?? 0, session.accuracy),
                stars: Math.max(existing?.stars ?? 0, stars),
                completions: (existing?.completions ?? 0) + 1,
                lastAttemptAt: Date.now(),
              },
            };
          }
        }

        return {
          ...prev,
          sessions: [session, ...prev.sessions].slice(0, 200),
          lessonProgress: nextLessonProgress,
          hourlyStats: recordHourlyStat(prev.hourlyStats ?? {}, session),
          activityHeatmap: recordActivityDay(prev.activityHeatmap ?? {}, session),
          streakDays: nextStreak.streakDays,
          streakFreezes: nextStreak.streakFreezes,
          lastActiveDate: nextStreak.lastActiveDate,
          draftSession: null,
        };
      });
      return isPersonalBest;
    },
    []
  );

  const handleStartLesson = (lesson: LessonDef) => {
    setActiveCorrectivePlan(null);
    setActiveLesson(lesson);
    setForcedFocusKeys(null);
    handleUpdateSettings({ practiceLang: lesson.lang });
    setActiveTab('practice');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartCorrectivePlan = useCallback(
    (plan: CorrectivePlan) => {
      setActiveLesson(null);
      setForcedFocusKeys(null);
      setActiveCorrectivePlan(plan);
      handleUpdateSettings({ practiceLang: plan.lang });
      setActiveTab('practice');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [handleUpdateSettings]
  );

  const handleStartPlacement = useCallback(
    (lang: PracticeLanguage) => {
      handleStartCorrectivePlan({
        id: `placement-${lang}-${Date.now()}`,
        rootCause: 'weak-finger',
        lang,
        titleFa: `آزمون تعیین سطح (${lang === 'fa' ? 'فارسی' : 'انگلیسی'})`,
        coachTipFa: 'با سرعت و دقت طبیعی تایپ کنید تا نقطه شروع مناسب شما مشخص شود.',
        focusKeys: [],
        drillText: getPlacementTestText(lang),
        targetAccuracy: 95,
        targetWpm: 30,
      });
      setData((prev) => ({
        ...prev,
        placementCompleted: { ...prev.placementCompleted, [lang]: true },
      }));
    },
    [handleStartCorrectivePlan]
  );

  const handleLaunchMode = useCallback(
    (mode: PracticeMode, lang?: PracticeLanguage) => {
      if (lang && lang !== data.settings.practiceLang) {
        handleUpdateSettings({ practiceLang: lang });
      }
      setActiveLesson(null);
      setActiveCorrectivePlan(null);
      setForcedFocusKeys(null);
      setActiveTab('practice');
      setExternalModeTrigger({ mode, seq: Date.now() });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [data.settings.practiceLang, handleUpdateSettings]
  );

  const handleRecordErrorEvent = useCallback((evt: ErrorEvent) => {
    setData((prev) => {
      const confusionKey = `${evt.lang}:${evt.expectedChar}→${evt.typedChar}`;
      return {
        ...prev,
        errorEvents: [evt, ...prev.errorEvents].slice(0, 260),
        confusionCounts: {
          ...prev.confusionCounts,
          [confusionKey]: (prev.confusionCounts[confusionKey] ?? 0) + 1,
        },
      };
    });
  }, []);

  const handleNextLesson = () => {
    if (!activeLesson) return;
    const sameLang = LESSONS.filter((l) => l.lang === activeLesson.lang);
    const idx = sameLang.findIndex((l) => l.id === activeLesson.id);
    if (idx !== -1 && idx + 1 < sameLang.length) {
      handleStartLesson(sameLang[idx + 1]);
    } else {
      setActiveLesson(null);
      setProgressSubTab({ tab: 'lessons', seq: Date.now() });
      setActiveTab('progress');
    }
  };

  const handleDrillKeys = (lang: PracticeLanguage, keys: string[]) => {
    setActiveLesson(null);
    setActiveCorrectivePlan(null);
    handleUpdateSettings({ practiceLang: lang });
    setForcedFocusKeys(keys);
    setActiveTab('practice');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleApplyCalibrationComplete = (patch: Partial<AppSettings>) => {
    const now = Date.now();
    setData((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
      lastCalibratedAt: now,
    }));
    setHardware((prev) => ({
      ...prev,
      lastCalibratedAt: now,
      persianConfidence: Math.max(prev.persianConfidence, 95),
      englishConfidence: Math.max(prev.englishConfidence, 95),
    }));
  };

  const handleResetOverrides = (lang?: PracticeLanguage) => {
    setData((prev) => ({
      ...prev,
      customOverrides: lang
        ? { ...prev.customOverrides, [lang]: {} }
        : { fa: {}, en: {} },
    }));
    setHardware((prev) => ({
      ...prev,
      customOverrides: lang
        ? { ...prev.customOverrides, [lang]: {} }
        : { fa: {}, en: {} },
      persianConfidence: 45,
      englishConfidence: 45,
    }));
  };

  const handleClearHistory = () => {
    undoSnapshotRef.current = data;
    const defaults = getDefaultPersistedData();
    setData((prev) => ({
      ...defaults,
      settings: prev.settings,
      customOverrides: prev.customOverrides,
      keyboardProfiles: prev.keyboardProfiles,
      lastCalibratedAt: prev.lastCalibratedAt,
      onboardingCompleted: true,
    }));
    showToast('سوابق تمرین پاک شد.', {
      actionLabel: 'واگرد',
      ms: 5500,
      onAction: () => {
        if (undoSnapshotRef.current) {
          setData(undoSnapshotRef.current);
          undoSnapshotRef.current = null;
        }
        setToastMsg(null);
      },
    });
  };

  const handleImportBackup = useCallback(
    (imported: Partial<PersistedData>) => {
      setData((prev) => mergeImportedData(prev, imported));
      showToast('فایل پشتیبان با سوابق فعلی ادغام شد.');
    },
    [showToast]
  );

  // Multi-profile handlers (100% local, independent records per user)
  const handleSwitchProfile = (id: string, overrideName?: string) => {
    savePersistedData(data, activeProfileId);
    setActiveProfileId(id);
    setActiveProfileState(id);
    const nextData = loadPersistedData(id);
    setData(nextData);
    setActiveLesson(null);
    setActiveCorrectivePlan(null);
    setForcedFocusKeys(null);
    setShowOnboarding(!nextData.onboardingCompleted);
    setHardware(
      getInitialHardwareState(
        nextData.settings.persianLayout,
        nextData.settings.englishLayout,
        nextData.settings.formFactor,
        nextData.customOverrides,
        nextData.lastCalibratedAt
      )
    );
    const label = overrideName ?? profiles.find((p) => p.id === id)?.name ?? '';
    showToast(`پروفایل «${label}» فعال شد.`);
  };

  const handleCreateProfile = (name: string) => {
    const clean = name.trim();
    if (!clean) return;
    const id = `p-${Date.now()}`;
    const meta: UserProfileMeta = { id, name: clean, createdAt: Date.now() };
    const nextList = [...profiles, meta];
    setProfiles(nextList);
    saveProfilesList(nextList);
    // Initialize with clean independent records while inheriting this device's keyboard layout
    const freshData = getDefaultPersistedData();
    freshData.onboardingCompleted = true;
    freshData.settings = {
      ...freshData.settings,
      theme: data.settings.theme,
      themeMode: data.settings.themeMode,
      colorPalette: data.settings.colorPalette,
      persianLayout: data.settings.persianLayout,
      englishLayout: data.settings.englishLayout,
      formFactor: data.settings.formFactor,
    };
    freshData.customOverrides = {
      fa: { ...data.customOverrides.fa },
      en: { ...data.customOverrides.en },
    };
    savePersistedData(freshData, id);
    handleSwitchProfile(id, clean);
  };

  const handleRenameProfile = (id: string, newName: string) => {
    const clean = newName.trim();
    if (!clean) return;
    const nextList = profiles.map((p) => (p.id === id ? { ...p, name: clean } : p));
    setProfiles(nextList);
    saveProfilesList(nextList);
    showToast(`نام پروفایل به «${clean}» تغییر کرد.`);
  };

  const handleStartGuestMode = () => {
    const guestId = 'guest';
    const exists = profiles.some((p) => p.id === guestId);
    if (!exists) {
      const nextList = [
        ...profiles,
        { id: guestId, name: 'مهمان', createdAt: Date.now(), color: '#64748B' },
      ];
      setProfiles(nextList);
      saveProfilesList(nextList);
    }
    const freshData = getDefaultPersistedData();
    freshData.onboardingCompleted = true;
    freshData.settings = {
      ...freshData.settings,
      theme: data.settings.theme,
      themeMode: data.settings.themeMode,
      colorPalette: data.settings.colorPalette,
      persianLayout: data.settings.persianLayout,
      englishLayout: data.settings.englishLayout,
      formFactor: data.settings.formFactor,
    };
    savePersistedData(freshData, guestId);
    handleSwitchProfile(guestId, 'مهمان');
  };

  const handleDeleteProfile = (id: string) => {
    if (id === 'default') return;
    deleteProfileData(id);
    const nextList = profiles.filter((p) => p.id !== id);
    setProfiles(nextList);
    saveProfilesList(nextList);
    if (activeProfileId === id) {
      handleSwitchProfile('default', nextList.find((p) => p.id === 'default')?.name);
    }
  };

  const handleSaveKeyboardProfile = (name: string) => {
    const kb: KeyboardHardwareProfile = {
      id: `kb-${Date.now()}`,
      name,
      formFactor: data.settings.formFactor,
      persianLayout: data.settings.persianLayout,
      englishLayout: data.settings.englishLayout,
      overrides: hardware.customOverrides,
      lastUsedAt: Date.now(),
    };
    setData((prev) => ({
      ...prev,
      keyboardProfiles: [...prev.keyboardProfiles, kb],
      settings: { ...prev.settings, activeKeyboardProfileId: kb.id },
    }));
    showToast(`پروفایل کیبورد «${name}» ذخیره شد.`);
  };

  const handleSelectKeyboardProfile = (kb: KeyboardHardwareProfile) => {
    setData((prev) => ({
      ...prev,
      customOverrides: kb.overrides,
      settings: {
        ...prev.settings,
        formFactor: kb.formFactor,
        persianLayout: kb.persianLayout,
        englishLayout: kb.englishLayout,
        activeKeyboardProfileId: kb.id,
      },
    }));
    setHardware((prev) => ({
      ...prev,
      formFactor: kb.formFactor,
      persianLayout: kb.persianLayout,
      englishLayout: kb.englishLayout,
      customOverrides: kb.overrides,
    }));
    showToast(`کیبورد «${kb.name}» فعال شد.`);
  };

  const handleSaveBestScore = useCallback((lang: PracticeLanguage, score: number) => {
    setData((prev) => ({
      ...prev,
      gameBestScore: {
        ...prev.gameBestScore,
        [lang]: Math.max(prev.gameBestScore[lang], score),
      },
    }));
  }, []);

  const handleCompleteDailyChallenge = useCallback(() => {
    const today = getLocalDateKey();
    setData((prev) => {
      const nextStreak = updateStreakWithFreeze(
        prev.streakDays,
        prev.lastActiveDate,
        prev.streakFreezes ?? 1
      );
      return {
        ...prev,
        dailyChallengeDoneDate: today,
        streakDays: nextStreak.streakDays,
        streakFreezes: nextStreak.streakFreezes,
        lastActiveDate: nextStreak.lastActiveDate,
      };
    });
    showToast('چالش روزانه امروز ثبت شد!');
  }, [showToast]);

  const handleCompleteWarmupPhase = useCallback((phase: number) => {
    const today = getLocalDateKey();
    setData((prev) => {
      const existing =
        prev.dailyWarmup && prev.dailyWarmup.date === today
          ? prev.dailyWarmup.completedPhases
          : [];
      if (existing.includes(phase)) return prev;
      const nextStreak = updateStreakWithFreeze(
        prev.streakDays,
        prev.lastActiveDate,
        prev.streakFreezes ?? 1
      );
      return {
        ...prev,
        dailyWarmup: {
          date: today,
          completedPhases: [...existing, phase].sort((a, b) => a - b),
        },
        streakDays: nextStreak.streakDays,
        streakFreezes: nextStreak.streakFreezes,
        lastActiveDate: nextStreak.lastActiveDate,
      };
    });
  }, []);

  const handleUnlockNextKey = useCallback((lang: PracticeLanguage) => {
    setData((prev) => ({
      ...prev,
      unlockedKeysCount: {
        ...prev.unlockedKeysCount,
        [lang]: (prev.unlockedKeysCount[lang] ?? 6) + 1,
      },
    }));
  }, []);

  const handleRecordSpacedRep = useCallback(
    (lang: PracticeLanguage, keys: string[], passed: boolean) => {
      setData((prev) => ({
        ...prev,
        srSchedule: scheduleSpacedRepReview(prev.srSchedule, lang, keys, passed),
      }));
    },
    []
  );

  const handleShadowWin = useCallback(() => {
    setData((prev) => ({ ...prev, shadowWins: (prev.shadowWins ?? 0) + 1 }));
  }, []);

  const handleBossWin = useCallback(() => {
    setData((prev) => ({ ...prev, bossWins: (prev.bossWins ?? 0) + 1 }));
  }, []);

  const handleCompleteOnboarding = useCallback(
    (patch: Partial<AppSettings>, level: ExperienceLevel) => {
      setData((prev) => ({
        ...prev,
        onboardingCompleted: true,
        settings: {
          ...prev.settings,
          ...patch,
        },
      }));
      setHardware((prev) => ({
        ...prev,
        ...(patch.persianLayout ? { persianLayout: patch.persianLayout } : {}),
        ...(patch.englishLayout ? { englishLayout: patch.englishLayout } : {}),
        ...(patch.formFactor
          ? { formFactor: patch.formFactor, formFactorConfidence: 'confirmed' as const }
          : {}),
      }));
      setShowOnboarding(false);
      if (level === 'beginner') {
        setBeginnerGuideLang(patch.practiceLang ?? 'fa');
      }
    },
    []
  );

  const handleSkipOnboarding = useCallback(() => {
    setData((prev) => ({ ...prev, onboardingCompleted: true }));
    setShowOnboarding(false);
  }, []);

  if (isNarrowViewport && !allowCompactKeyboard) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-6 py-12 text-center text-ink">
        <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-8 shadow-sm">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-soft text-accent">
            <Monitor className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-ink">
            کلیدبان ویژه کامپیوتر و لپ‌تاپ است
          </h1>
          <p className="mt-3 text-sm leading-7 text-ink-secondary">
            آموزش تایپ ۱۰ انگشتی استاندارد نیازمند کیبورد فیزیکی و نمایشگر افقی است و روی گوشی موبایل کاربردی ندارد. لطفاً با لپ‌تاپ یا کامپیوتر وارد شوید.
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => setAllowCompactKeyboard(true)}
              className="w-full cursor-pointer rounded-xl border border-line bg-surface-muted px-4 py-2.5 text-xs font-medium text-ink-secondary transition-colors hover:border-line-strong hover:text-ink"
            >
              تبلت با کیبورد فیزیکی دارم — ادامه
            </button>
          </div>
          <div className="mt-5 flex items-center justify-center gap-2 text-xs text-ink-muted">
            <span className="font-semibold text-ink-secondary">کلیدبان</span>
            <span aria-hidden="true">·</span>
            <span>پشتیبانی از فارسی و انگلیسی</span>
          </div>
        </div>
      </div>
    );
  }

  const isZen = data.settings.zenMode && activeTab === 'practice';

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      {/* Strict 3-Zone Top Bar Contract (hidden in Zen Mode) */}
      {!isZen && (
        <header className="sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur-md">
          <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-8 px-6">
            {/* Zone 1: Single-line Brand Wordmark */}
            <button
              type="button"
              onClick={() => {
                setActiveTab('practice');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="cursor-pointer whitespace-nowrap shrink-0 text-xl font-extrabold tracking-tight text-ink"
            >
              کلیدبان
            </button>

            {/* Zone 2: 5 concise single-line text nav links */}
            <nav className="flex items-center gap-7" aria-label="منوی اصلی">
              {NAV_ITEMS.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`relative cursor-pointer whitespace-nowrap shrink-0 py-1 text-sm font-medium transition-colors ${
                      active ? 'text-accent font-semibold' : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {item.label}
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 -bottom-[15px] h-[2px] rounded-full bg-accent"
                      />
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Zone 3: User Profile Switcher + Primary Action */}
            <div className="flex shrink-0 items-center gap-2.5">
              <ProfileMenu
                profiles={profiles}
                activeProfileId={activeProfileId}
                activeData={data}
                onSwitchProfile={(id) => handleSwitchProfile(id)}
                onCreateProfile={handleCreateProfile}
                onRenameProfile={handleRenameProfile}
                onDeleteProfile={handleDeleteProfile}
                onStartGuestMode={handleStartGuestMode}
              />
              <button
                type="button"
                onClick={() => {
                  setActiveTab('practice');
                  setQuickTestTrigger((n) => n + 1);
                }}
                className="cursor-pointer whitespace-nowrap shrink-0 rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                آزمون سرعت
              </button>
            </div>
          </div>
        </header>
      )}

      {/* Subtle Floating Exit Hint in Zen Mode */}
      {isZen && (
        <div className="fixed top-4 left-4 z-30">
          <button
            type="button"
            onClick={() => handleUpdateSettings({ zenMode: false })}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-line bg-surface/90 px-3 py-1.5 text-xs font-medium text-ink-secondary shadow-sm backdrop-blur-sm hover:text-ink"
          >
            <span>خروج از تمرکز مطلق</span>
            <kbd dir="ltr" className="font-mono text-[10px] text-ink-muted">Alt+Z</kbd>
          </button>
        </div>
      )}

      {/* Main Content Workspace */}
      <main
        className={`mx-auto w-full max-w-[1560px] flex-1 px-4 xl:px-6 ${
          isZen ? 'py-6' : activeTab === 'practice' ? 'py-3' : 'py-5'
        }`}
      >
        {/* Serverless Friend Challenge Banner */}
        {incomingChallenge && !isZen && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-accent/35 bg-accent-soft px-5 py-3 text-xs">
            <span className="text-ink">
              چالش دوستانه{incomingChallenge.creatorName ? ` از ${incomingChallenge.creatorName}` : ''}:
              هدف سرعت{' '}
              <strong className="font-mono-num text-accent">{incomingChallenge.targetWpm} WPM</strong>
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  handleStartCorrectivePlan({
                    id: incomingChallenge.id,
                    rootCause: 'weak-finger',
                    lang: incomingChallenge.lang,
                    titleFa: `چالش دوستانه (${incomingChallenge.targetWpm} WPM)`,
                    coachTipFa: 'این متن را دقیق و سریع‌تر از رکورد حریف تایپ کنید!',
                    focusKeys: [],
                    drillText: incomingChallenge.text,
                    targetAccuracy: 95,
                    targetWpm: incomingChallenge.targetWpm,
                  });
                  setIncomingChallenge(null);
                  try {
                    const url = new URL(window.location.href);
                    url.searchParams.delete('challenge');
                    window.history.replaceState({}, '', url.toString());
                  } catch {
                    // Ignore history errors
                  }
                }}
                className="cursor-pointer rounded-lg bg-accent px-3.5 py-1.5 font-semibold text-white hover:bg-accent-hover"
              >
                شروع چالش
              </button>
              <button
                type="button"
                onClick={() => setIncomingChallenge(null)}
                className="cursor-pointer rounded p-1 text-ink-muted hover:text-ink"
                aria-label="بستن"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {activeTab === 'practice' && (
          <ErrorBoundary sectionLabel="تمرین">
          <TypingStage
            key={activeProfileId}
            settings={data.settings}
            onUpdateSettings={handleUpdateSettings}
            hardware={hardware}
            onKeystrokeEvent={handleKeystrokeEvent}
            keyStats={data.keyStats}
            bigramStats={data.bigramStats}
            trigramStats={data.trigramStats ?? {}}
            onStatsUpdate={handleStatsUpdate}
            onSessionComplete={handleSessionComplete}
            onChatterIgnored={handleChatterIgnored}
            draftSession={data.draftSession ?? null}
            onSaveDraft={handleSaveDraft}
            activeLesson={activeLesson}
            onClearLesson={() => setActiveLesson(null)}
            onNextLesson={handleNextLesson}
            activeCorrectivePlan={activeCorrectivePlan}
            onStartCorrectivePlan={handleStartCorrectivePlan}
            onClearCorrectivePlan={() => setActiveCorrectivePlan(null)}
            errorEvents={data.errorEvents}
            onRecordErrorEvent={handleRecordErrorEvent}
            forcedFocusKeys={forcedFocusKeys}
            onClearForcedFocus={() => setForcedFocusKeys(null)}
            customText={data.customText}
            onCustomTextChange={(lang, text) =>
              setData((prev) => ({
                ...prev,
                customText: { ...prev.customText, [lang]: text },
              }))
            }
            quickTestTrigger={quickTestTrigger}
            externalModeTrigger={externalModeTrigger}
            sessions={data.sessions}
            srSchedule={data.srSchedule}
            dailyWarmup={data.dailyWarmup}
            unlockedKeysCount={data.unlockedKeysCount}
            onCompleteWarmupPhase={handleCompleteWarmupPhase}
            onUnlockNextKey={handleUnlockNextKey}
            onRecordSpacedRep={handleRecordSpacedRep}
            onOpenDetectTab={() => setActiveTab('detect')}
            onOpenLessonsTab={() => {
              setProgressSubTab({ tab: 'lessons', seq: Date.now() });
              setActiveTab('progress');
            }}
            onOpenBeginnerGuide={(lang) => setBeginnerGuideLang(lang)}
            onOpenStudioTools={(tab) => setStudioToolsTab(tab)}
          />
          </ErrorBoundary>
        )}

        <Suspense
          fallback={
            <div className="flex min-h-[240px] items-center justify-center text-xs text-ink-muted">
              در حال بارگذاری…
            </div>
          }
        >
          {activeTab === 'progress' && (
            <ErrorBoundary sectionLabel="دوره‌ها و تحلیل">
            <LessonsAnalyticsView
              key={activeProfileId}
              data={data}
              settings={data.settings}
              customOverrides={hardware.customOverrides}
              preferredSubTab={progressSubTab}
              onUpdateSettings={handleUpdateSettings}
              onStartLesson={handleStartLesson}
              onOpenBeginnerGuide={(lang) => setBeginnerGuideLang(lang)}
              onStartPlacement={handleStartPlacement}
              onLaunchMode={handleLaunchMode}
              onDrillKeys={handleDrillKeys}
              onStartCorrectivePlan={handleStartCorrectivePlan}
              onOpenDetectTab={() => setActiveTab('detect')}
              onClearHistory={handleClearHistory}
            />
            </ErrorBoundary>
          )}

          {activeTab === 'games' && (
            <ErrorBoundary sectionLabel="بازی‌ها">
            <TypingGames
              key={activeProfileId}
              settings={data.settings}
              keyStats={data.keyStats}
              sessions={data.sessions}
              gameBestScore={data.gameBestScore}
              shadowWins={data.shadowWins}
              bossWins={data.bossWins}
              dailyChallengeDoneDate={data.dailyChallengeDoneDate}
              onSaveBestScore={handleSaveBestScore}
              onShadowWin={handleShadowWin}
              onBossWin={handleBossWin}
              onCompleteDailyChallenge={handleCompleteDailyChallenge}
            />
            </ErrorBoundary>
          )}

          {activeTab === 'detect' && (
            <ErrorBoundary sectionLabel="تشخیص کیبورد">
            <KeyboardDetectorView
              key={activeProfileId}
              settings={data.settings}
              onUpdateSettings={handleUpdateSettings}
              hardware={hardware}
              onKeystrokeEvent={handleKeystrokeEvent}
              onApplyCalibrationComplete={handleApplyCalibrationComplete}
              onResetOverrides={handleResetOverrides}
            />
            </ErrorBoundary>
          )}
        </Suspense>
      </main>

      {/* Quiet Footer with Theme Toggle, Command Palette hint & Studio Tools (hidden in Zen Mode) */}
      {!isZen && (
        <footer className="border-t border-line bg-surface/60">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-6 py-4 text-xs text-ink-muted">
            <div className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-ink-secondary">کلیدبان</span>
                <span aria-hidden="true">·</span>
                <span>پشتیبانی از فارسی (ISIRI 9147، کلاسیک و مک) و انگلیسی</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">حریم خصوصی ۱۰۰٪ محلی</span>
              </div>
              <div className="text-[11px] text-ink-muted">
                ارگونومی: کمر صاف، شانه‌ها رها، آرنج ۹۰ درجه، مچ هم‌راستا و لبه بالای نمایشگر هم‌سطح چشم.
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setCommandOpen(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-ink-secondary transition-colors hover:border-line-strong hover:text-ink"
                title="پالت فرمان سریع (Ctrl+K)"
              >
                <Command className="h-3.5 w-3.5" />
                <kbd dir="ltr" className="font-mono text-[10px]">Ctrl+K</kbd>
              </button>

              <button
                type="button"
                onClick={() => setStudioToolsTab('prefs')}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink-secondary transition-colors hover:border-line-strong hover:text-ink"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>ابزارها</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  handleUpdateSettings({
                    themeMode: data.settings.theme === 'dark' ? 'light' : 'dark',
                    theme: data.settings.theme === 'dark' ? 'light' : 'dark',
                  })
                }
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-line-strong"
                aria-label="تغییر پوسته روشن و تاریک"
              >
                {data.settings.theme === 'dark' ? (
                  <>
                    <Sun className="h-3.5 w-3.5 text-warn" />
                    <span>حالت روشن</span>
                  </>
                ) : (
                  <>
                    <Moon className="h-3.5 w-3.5 text-accent" />
                    <span>حالت تاریک</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </footer>
      )}

      {/* Calm Toast / Undo Notification */}
      {toastMsg && (
        <div className="fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-xl border border-line bg-surface px-4 py-2.5 text-xs font-medium text-ink shadow-lg">
          <span>{toastMsg.text}</span>
          {toastMsg.actionLabel && toastMsg.onAction && (
            <button
              type="button"
              onClick={toastMsg.onAction}
              className="inline-flex cursor-pointer items-center gap-1 font-bold text-accent hover:underline"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {toastMsg.actionLabel}
            </button>
          )}
        </div>
      )}

      <OfflineIndicator />

      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        onNavigate={(tab, subTab) => {
          if (tab === 'progress' && subTab) {
            setProgressSubTab({ tab: subTab, seq: Date.now() });
          }
          setActiveTab(tab);
        }}
        onSelectMode={(mode) => handleLaunchMode(mode)}
        onToggleZen={() => handleUpdateSettings({ zenMode: !data.settings.zenMode })}
        onToggleTheme={() =>
          handleUpdateSettings({
            themeMode: data.settings.theme === 'dark' ? 'light' : 'dark',
            theme: data.settings.theme === 'dark' ? 'light' : 'dark',
          })
        }
        onToggleSound={() =>
          handleUpdateSettings({
            soundProfile: data.settings.soundProfile === 'off' ? 'topre' : 'off',
          })
        }
        onStartPlacement={handleStartPlacement}
        onStartMicroDose={() =>
          handleStartCorrectivePlan(
            buildMicroDoseDrill(data.settings.practiceLang, data.keyStats, data.bigramStats)
          )
        }
        onOpenBeginnerGuide={() => setBeginnerGuideLang(data.settings.practiceLang)}
        onOpenStudioTools={(tab) => setStudioToolsTab(tab)}
        onExportJson={() => exportProgressJson(data)}
        onExportCsv={() => exportSessionsCsv(data)}
        practiceLang={data.settings.practiceLang}
      />

      <StudioToolsModal
        open={studioToolsTab !== null}
        initialTab={studioToolsTab ?? 'prefs'}
        data={data}
        profiles={profiles}
        activeProfileId={activeProfileId}
        onClose={() => setStudioToolsTab(null)}
        onUpdateSettings={handleUpdateSettings}
        onImportBackup={handleImportBackup}
        onSwitchProfile={handleSwitchProfile}
        onCreateProfile={handleCreateProfile}
        onDeleteProfile={handleDeleteProfile}
        onSaveKeyboardProfile={handleSaveKeyboardProfile}
        onSelectKeyboardProfile={handleSelectKeyboardProfile}
        onResetSmartProfile={() => {
          undoSnapshotRef.current = data;
          setData((prev) => ({
            ...prev,
            keyStats: {},
            bigramStats: {},
            trigramStats: {},
            errorEvents: [],
            confusionCounts: {},
            srSchedule: {},
            unlockedKeysCount: { fa: 6, en: 6 },
          }));
          showToast('پروفایل هوشمند بازنشانی شد (تاریخچه جلسات حفظ گردید).', {
            actionLabel: 'واگرد',
            onAction: () => {
              if (undoSnapshotRef.current) setData(undoSnapshotRef.current);
            },
          });
        }}
      />

      {showOnboarding && (
        <FirstRunWizard
          settings={data.settings}
          hardware={hardware}
          onKeystrokeEvent={handleKeystrokeEvent}
          onAutoDetectedPatch={(patch, calibrated) => {
            handleUpdateSettings(patch);
            if (calibrated) {
              const now = Date.now();
              setData((prev) => ({ ...prev, lastCalibratedAt: now }));
              setHardware((prev) => ({
                ...prev,
                lastCalibratedAt: now,
                persianConfidence: Math.max(prev.persianConfidence, 92),
                englishConfidence: Math.max(prev.englishConfidence, 92),
              }));
            }
          }}
          onComplete={handleCompleteOnboarding}
          onSkip={handleSkipOnboarding}
        />
      )}

      {beginnerGuideLang && (
        <Suspense fallback={null}>
          <BeginnerBootcamp
            lang={beginnerGuideLang}
            layoutId={
              beginnerGuideLang === 'fa'
                ? data.settings.persianLayout
                : data.settings.englishLayout
            }
            overrides={hardware.customOverrides[beginnerGuideLang]}
            theme={data.settings.theme}
            soundProfile={data.settings.soundProfile}
            onClose={() => setBeginnerGuideLang(null)}
            onStartFirstLesson={(lang) => {
              setBeginnerGuideLang(null);
              const first = LESSONS.find((l) => l.lang === lang && l.tier === 'شروع از صفر');
              if (first) handleStartLesson(first);
            }}
          />
        </Suspense>
      )}
    </div>
  );
}
