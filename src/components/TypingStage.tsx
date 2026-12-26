import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  RotateCcw,
  Volume2,
  VolumeX,
  Keyboard,
  Hand,
  Flame,
  AlertTriangle,
  SlidersHorizontal,
  X,
  EyeOff,
  Compass,
  Timer,
  CheckCircle2,
  Minus,
  Plus,
  PanelLeftClose,
  PanelLeftOpen,
  Maximize2,
  Minimize2,
  Focus,
  Upload,
  Zap,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type {
  AppSettings,
  BigramStats,
  CorrectivePlan,
  DailyWarmupProgress,
  DetectedHardwareState,
  ErrorEvent,
  KeyStats,
  LessonDef,
  PracticeLanguage,
  PracticeMode,
  SessionRecord,
  SoundProfile,
  SpacedRepItem,
  TrigramStats,
  WpmSample,
  DraftSessionState,
} from '../types';
import {
  KEYBOARD_LAYOUTS,
  areTypingCharsEquivalent,
  findTargetKeyForChar,
  getPhysicalKeyDef,
} from '../data/keyboardLayouts';
import {
  computeConsistency,
  generatePracticeText,
  getWeakKeys,
  updateBigramStat,
  updateKeyStat,
} from '../lib/adaptiveEngine';
import { buildCorrectiveDrillForKeys, diagnoseWeaknesses } from '../lib/diagnosisEngine';
import {
  buildCoverageExpansionPlan,
  buildHolisticGrowthPlan,
  buildSmartAcceleratorPlan,
  computeGlobalBenchmark,
} from '../lib/benchmarkEngine';
import { getSwitchLanguageShortcut } from '../lib/keyboardDetector';
import {
  computeSessionDelta,
  getDueReviewItems,
  getUnlockState,
  type SessionDelta,
} from '../lib/progressionEngine';
import {
  playKeySound,
  playMetronomeTick,
  SOUND_PROFILE_LABELS,
  speakDictation,
  stopDictation,
} from '../lib/soundEngine';
import {
  buildInterleavedText,
  buildMicroDoseDrill,
  buildPlateauBreakerPlan,
  buildSmartRetryPlan,
  computeFatigueDelta,
  detectPlateau,
  getRecommendedMetronomeBpm,
  predictTextRiskScore,
  updateTrigramStat,
} from '../lib/intelligenceEngine';
import {
  PRACTICE_PACKS,
  hasArabicVariants,
  normalizePersianText,
} from '../lib/advancedMetrics';
import { VirtualKeyboard } from './VirtualKeyboard';
import { HandGuide } from './HandGuide';
import { SessionReport } from './SessionReport';
import { ActivityRings } from './ActivityRings';
import {
  getLocalDateKey,
  getLocalDaysDiff,
  isPersianLetter,
  splitTokenIntoBidiRuns,
} from '../lib/typingCore';

const NON_LEFT_JOINERS = new Set([
  'ا', 'آ', 'أ', 'إ', 'د', 'ذ', 'ر', 'ز', 'ژ', 'و', 'ؤ', 'ة',
  ' ', '\u200c', '،', '؛', '؟', '.', '!', ':', '«', '»', '(', ')', '-', '=', '+',
  '۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹',
]);

const NON_RIGHT_JOINERS = new Set([
  ' ', '\u200c', '،', '؛', '؟', '.', '!', ':', '«', '»', '(', ')', '-', '=', '+',
  'ء', '۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹',
]);

function getShapedPersianChar(chars: string[], idx: number): string {
  const ch = chars[idx];
  if (ch === '\u200c') return '\u200c';
  if (!isPersianLetter(ch)) return ch;

  const prev = idx > 0 ? chars[idx - 1] : '';
  const next = idx < chars.length - 1 ? chars[idx + 1] : '';

  const joinLeft =
    next &&
    isPersianLetter(next) &&
    !NON_LEFT_JOINERS.has(ch) &&
    !NON_RIGHT_JOINERS.has(next);

  const joinRight =
    prev &&
    isPersianLetter(prev) &&
    !NON_LEFT_JOINERS.has(prev) &&
    !NON_RIGHT_JOINERS.has(ch);

  return `${joinRight ? '\u200d' : ''}${ch}${joinLeft ? '\u200d' : ''}`;
}

interface TypingStageProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  hardware: DetectedHardwareState;
  onKeystrokeEvent: (e: KeyboardEvent) => void;
  keyStats: Record<string, KeyStats>;
  bigramStats: Record<string, BigramStats>;
  trigramStats: Record<string, TrigramStats>;
  onStatsUpdate: (
    nextKeys: Record<string, KeyStats>,
    nextBigrams: Record<string, BigramStats>,
    nextTrigrams?: Record<string, TrigramStats>
  ) => void;
  onSessionComplete: (session: SessionRecord, lessonId?: string) => boolean;
  onChatterIgnored?: () => void;
  draftSession: DraftSessionState | null;
  onSaveDraft: (draft: DraftSessionState | null) => void;
  activeLesson: LessonDef | null;
  onClearLesson: () => void;
  onNextLesson?: () => void;
  activeCorrectivePlan: CorrectivePlan | null;
  onStartCorrectivePlan: (plan: CorrectivePlan) => void;
  onClearCorrectivePlan: () => void;
  errorEvents: ErrorEvent[];
  onRecordErrorEvent: (event: ErrorEvent) => void;
  forcedFocusKeys: string[] | null;
  onClearForcedFocus: () => void;
  customText: Record<PracticeLanguage, string>;
  onCustomTextChange: (lang: PracticeLanguage, text: string) => void;
  quickTestTrigger: number;
  externalModeTrigger?: { mode: PracticeMode; seq: number } | null;
  sessions: SessionRecord[];
  srSchedule: Record<string, SpacedRepItem>;
  dailyWarmup: DailyWarmupProgress | null;
  unlockedKeysCount: Record<PracticeLanguage, number>;
  onCompleteWarmupPhase: (phase: number) => void;
  onUnlockNextKey: (lang: PracticeLanguage) => void;
  onRecordSpacedRep: (lang: PracticeLanguage, keys: string[], passed: boolean) => void;
  onOpenDetectTab: () => void;
  onOpenLessonsTab: () => void;
  onOpenBeginnerGuide: (lang: PracticeLanguage) => void;
  onOpenStudioTools?: (tab: 'prefs' | 'profiles' | 'data') => void;
}

export const TypingStage: React.FC<TypingStageProps> = ({
  settings,
  onUpdateSettings,
  hardware,
  onKeystrokeEvent,
  keyStats,
  bigramStats,
  trigramStats,
  onStatsUpdate,
  onSessionComplete,
  onChatterIgnored,
  draftSession,
  onSaveDraft,
  activeLesson,
  onClearLesson,
  onNextLesson,
  activeCorrectivePlan,
  onStartCorrectivePlan,
  onClearCorrectivePlan,
  errorEvents,
  onRecordErrorEvent,
  forcedFocusKeys,
  onClearForcedFocus,
  customText,
  onCustomTextChange,
  quickTestTrigger,
  externalModeTrigger,
  sessions,
  srSchedule,
  dailyWarmup,
  unlockedKeysCount,
  onCompleteWarmupPhase,
  onUnlockNextKey,
  onRecordSpacedRep,
  onOpenDetectTab,
  onOpenLessonsTab,
  onOpenBeginnerGuide,
  onOpenStudioTools,
}) => {
  const [mode, setMode] = useState<PracticeMode>('adaptive');
  const [targetText, setTargetText] = useState<string>('');
  const [typedChars, setTypedChars] = useState<string[]>([]);
  const [errorFlags, setErrorFlags] = useState<boolean[]>([]);
  const [cursor, setCursor] = useState<number>(0);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [totalAttempts, setTotalAttempts] = useState<number>(0);
  const [totalErrors, setTotalErrors] = useState<number>(0);
  const [sessionErrorsByChar, setSessionErrorsByChar] = useState<Record<string, number>>({});
  const [sessionErrorEvents, setSessionErrorEvents] = useState<ErrorEvent[]>([]);
  const [samples, setSamples] = useState<WpmSample[]>([]);
  const [completedSession, setCompletedSession] = useState<SessionRecord | null>(null);
  const [isPersonalBest, setIsPersonalBest] = useState<boolean>(false);
  const [sessionDelta, setSessionDelta] = useState<SessionDelta | null>(null);
  const [unlockedNewKey, setUnlockedNewKey] = useState<string | null>(null);
  const [activeWarmupPhase, setActiveWarmupPhase] = useState<number | null>(null);
  const [rushingTip, setRushingTip] = useState<boolean>(false);
  const [pressedCodes, setPressedCodes] = useState<Set<string>>(new Set());
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [shiftActive, setShiftActive] = useState<boolean>(false);
  const [stageFocused, setStageFocused] = useState<boolean>(true);
  const [showCustomEditor, setShowCustomEditor] = useState<boolean>(false);
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [backspaceCount, setBackspaceCount] = useState<number>(0);
  const [chatterIgnored, setChatterIgnored] = useState<number>(0);
  const [missedWordSet, setMissedWordSet] = useState<Set<string>>(() => new Set());
  const [cleanWordStreak, setCleanWordStreak] = useState<number>(0);
  const [cleanCharStreak, setCleanCharStreak] = useState<number>(0);
  const [stuckKeyInfo, setStuckKeyInfo] = useState<{ char: string; count: number } | null>(null);
  const currentWordHadErrorRef = useRef<boolean>(false);

  const lastStrokeTimeRef = useRef<number | null>(null);
  const lastPhysicalCodeRef = useRef<{ code: string; time: number } | null>(null);
  const recentStrokesRef = useRef<{ isError: boolean; latency: number }[]>([]);
  const lastErrorRef = useRef<{ expected: string; typed: string; cursor: number } | null>(null);
  const beatRef = useRef<number>(0);
  const secErrorAccumRef = useRef<number>(0);
  const stageRef = useRef<HTMLDivElement>(null);
  const fileDropRef = useRef<HTMLInputElement>(null);
  const errorFlashTimerRef = useRef<number | null>(null);
  const [smartAutoPick, setSmartAutoPick] = useState<{
    badgeFa: string;
    titleFa: string;
    reasonFa: string;
    targetAcc: number;
  } | null>(null);
  const [showMoreModes, setShowMoreModes] = useState<boolean>(false);
  const [showMoreControls, setShowMoreControls] = useState<boolean>(false);
  const smartCycleRef = useRef<number>(0);
  const lastGeneratedTextRef = useRef<string>('');
  const skipNextAutoGenRef = useRef<boolean>(false);
  const runBestSmartExerciseRef = useRef<() => void>(() => {});

  const activeShiftCodeRef = useRef<'ShiftLeft' | 'ShiftRight' | null>(null);
  const lastShiftReleasedAtRef = useRef<number>(0);

  const hasOpenDialog = () => Boolean(document.querySelector('[role="dialog"]'));

  const focusStage = useCallback(() => {
    if (completedSession || showCustomEditor || hasOpenDialog()) return;
    window.requestAnimationFrame(() => {
      if (hasOpenDialog()) return;
      const activeTag = (document.activeElement as HTMLElement | null)?.tagName;
      if (activeTag === 'TEXTAREA' || activeTag === 'INPUT' || activeTag === 'SELECT') return;
      stageRef.current?.focus({ preventScroll: true });
      setStageFocused(true);
    });
  }, [completedSession, showCustomEditor]);

  const activeLang: PracticeLanguage = activeCorrectivePlan
    ? activeCorrectivePlan.lang
    : activeLesson
      ? activeLesson.lang
      : settings.practiceLang;
  const activeLayoutId =
    activeLang === 'fa' ? settings.persianLayout : settings.englishLayout;
  const activeLayout = KEYBOARD_LAYOUTS[activeLayoutId];
  const activeOverrides = hardware.customOverrides[activeLang];

  const isTimedMode = !activeLesson && !activeCorrectivePlan && mode === 'time';

  const unlockState = useMemo(
    () => getUnlockState(keyStats, activeLang, unlockedKeysCount[activeLang] ?? 6),
    [keyStats, activeLang, unlockedKeysCount]
  );

  const dueReviewItems = useMemo(
    () => getDueReviewItems(srSchedule, activeLang),
    [srSchedule, activeLang]
  );

  const todayKey = getLocalDateKey();
  const warmupDonePhases = useMemo(
    () => (dailyWarmup && dailyWarmup.date === todayKey ? dailyWarmup.completedPhases : []),
    [dailyWarmup, todayKey]
  );

  const generateFreshSession = useCallback(
    (
      overrideMode?: PracticeMode,
      overrideFocus?: string[] | null,
      forceHolistic = false
    ) => {
      const m = overrideMode ?? mode;
      const focus = overrideFocus !== undefined ? overrideFocus : forcedFocusKeys;
      let text = '';
      let nextSmartPick: {
        badgeFa: string;
        titleFa: string;
        reasonFa: string;
        targetAcc: number;
      } | null = null;

      if (!forceHolistic && activeCorrectivePlan) {
        text = activeCorrectivePlan.drillText;
      } else if (!forceHolistic && activeLesson) {
        if (activeLesson.fixedSample) {
          text = activeLesson.fixedSample;
        } else {
          const pool = activeLesson.textGeneratorPool;
          const picks: string[] = [];
          for (let i = 0; i < 20; i++) {
            picks.push(pool[Math.floor(Math.random() * pool.length)]);
          }
          text = picks.join(' ');
        }
      } else if (forceHolistic || (m === 'adaptive' && !focus?.length)) {
        // Holistic ROI-prioritized growth drill using the user's FULL report card & potential
        // Guaranteed distinct from the immediate single-session corrective drill (insights[0].plan)
        const lang = settings.practiceLang;
        const layoutId = lang === 'fa' ? settings.persianLayout : settings.englishLayout;
        const overrides = hardware.customOverrides[lang];
        const bench = computeGlobalBenchmark(lang, sessions, keyStats, bigramStats, layoutId, overrides);
        const insights = diagnoseWeaknesses({
          lang,
          layoutId,
          overrides,
          errorEvents,
          keyStats,
          bigramStats,
          limit: 2,
        });
        const dueItems = getDueReviewItems(srSchedule, lang);
        const seed = smartCycleRef.current;
        smartCycleRef.current += 1;

        const holistic = buildHolisticGrowthPlan({
          lang,
          sessions,
          keyStats,
          bigramStats,
          trigramStats,
          errorEvents,
          srDueKeys: dueItems.map((it) => it.key),
          report: bench,
          layoutId,
          overrides,
          excludePlan: insights[0]?.plan ?? null,
          excludeText: lastGeneratedTextRef.current,
          rotationSeed: seed,
        });

        text = holistic.plan.drillText;
        nextSmartPick = {
          badgeFa: holistic.badgeFa,
          titleFa: holistic.plan.titleFa,
          reasonFa: holistic.reasonFa,
          targetAcc: holistic.plan.targetAccuracy,
        };
      } else {
        const currentUnlock = getUnlockState(
          keyStats,
          settings.practiceLang,
          unlockedKeysCount[settings.practiceLang] ?? 6
        );
        text = generatePracticeText({
          lang: settings.practiceLang,
          mode: m,
          wordCount: settings.wordCount,
          includePunctuation: settings.includePunctuation,
          includeNumbers: settings.includeNumbers,
          keyStats,
          forcedFocusKeys: focus ?? undefined,
          unlockedKeys: m === 'unlock' ? currentUnlock.unlockedKeys : undefined,
          customText: customText[settings.practiceLang],
        });
      }

      lastGeneratedTextRef.current = text;
      setSmartAutoPick(nextSmartPick);
      setTargetText(text);
      setTypedChars([]);
      setErrorFlags([]);
      setCursor(0);
      setStartedAt(null);
      setElapsedSec(0);
      setTotalAttempts(0);
      setTotalErrors(0);
      setBackspaceCount(0);
      setChatterIgnored(0);
      setMissedWordSet(new Set());
      setCleanWordStreak(0);
      setCleanCharStreak(0);
      setStuckKeyInfo(null);
      currentWordHadErrorRef.current = false;
      setSessionErrorsByChar({});
      setSessionErrorEvents([]);
      setSamples([]);
      setCompletedSession(null);
      setIsPersonalBest(false);
      setSessionDelta(null);
      setUnlockedNewKey(null);
      setRushingTip(false);
      recentStrokesRef.current = [];
      lastErrorRef.current = null;
      beatRef.current = 0;
      lastStrokeTimeRef.current = null;
      secErrorAccumRef.current = 0;
      setStageFocused(true);
      onSaveDraft(null);
      window.requestAnimationFrame(() => {
        if (!document.querySelector('[role="dialog"]')) {
          stageRef.current?.focus({ preventScroll: true });
        }
      });
      if (m === 'dictation' && text) {
        speakDictation(text, settings.practiceLang);
      } else {
        stopDictation();
      }
    },
    [
      activeCorrectivePlan,
      activeLesson,
      mode,
      forcedFocusKeys,
      settings.practiceLang,
      settings.persianLayout,
      settings.englishLayout,
      settings.wordCount,
      settings.includePunctuation,
      settings.includeNumbers,
      hardware.customOverrides,
      sessions,
      errorEvents,
      srSchedule,
      customText,
      keyStats,
      bigramStats,
      trigramStats,
      unlockedKeysCount,
      onSaveDraft,
    ]
  );

  // Initial & setting-change generation
  useEffect(() => {
    if (skipNextAutoGenRef.current) {
      skipNextAutoGenRef.current = false;
      return;
    }
    generateFreshSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    activeCorrectivePlan?.id,
    activeLesson?.id,
    settings.practiceLang,
    mode,
    settings.wordCount,
    settings.timeDurationSec,
    settings.includePunctuation,
    settings.includeNumbers,
    forcedFocusKeys?.join(','),
  ]);

  // Respond to top-bar "شروع آزمون سرعت" CTA
  useEffect(() => {
    if (quickTestTrigger === 0) return;
    onClearLesson();
    onClearCorrectivePlan();
    onClearForcedFocus();
    setMode('time');
    onUpdateSettings({ timeDurationSec: 60 });
    generateFreshSession('time', null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quickTestTrigger]);

  // Respond to Command Palette / Roadmap external mode switch
  useEffect(() => {
    if (!externalModeTrigger) return;
    onClearLesson();
    onClearCorrectivePlan();
    onClearForcedFocus();
    setMode(externalModeTrigger.mode);
    if (externalModeTrigger.mode === 'custom') setShowCustomEditor(true);
    generateFreshSession(externalModeTrigger.mode, null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalModeTrigger?.seq]);

  // Auto-save draft progress every ~10 keystrokes so closing the tab never loses progress
  useEffect(() => {
    if (!startedAt || completedSession || activeLesson || activeCorrectivePlan) return;
    if (cursor < 8 || cursor >= targetText.length) return;
    if (cursor % 8 === 0) {
      onSaveDraft({
        lang: activeLang,
        mode,
        targetText,
        cursor,
        typedChars,
        errorFlags,
        totalAttempts,
        totalErrors,
        savedAt: Date.now(),
      });
    }
  }, [
    cursor,
    startedAt,
    completedSession,
    activeLesson,
    activeCorrectivePlan,
    activeLang,
    mode,
    targetText,
    typedChars,
    errorFlags,
    totalAttempts,
    totalErrors,
    onSaveDraft,
  ]);

  // Track fullscreen changes
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  // Automatically focus the typing stage so users can start typing immediately without clicking
  useEffect(() => {
    if (completedSession || showCustomEditor) return;
    focusStage();
  }, [
    completedSession,
    showCustomEditor,
    activeLesson?.id,
    activeCorrectivePlan?.id,
    mode,
    settings.practiceLang,
    focusStage,
  ]);

  // Auto-metronome sync from real IKI
  const effectiveMetronomeBpm = settings.autoMetronome
    ? getRecommendedMetronomeBpm(keyStats, activeLang)
    : settings.metronomeBpm;

  const finishSession = useCallback(
    (
      finalCursor: number,
      finalTyped: string[],
      finalErrorFlags: boolean[],
      finalTotalAttempts: number,
      finalTotalErrors: number,
      finalErrorsByChar: Record<string, number>,
      durationSeconds: number,
      finalSamples: WpmSample[]
    ) => {
      const safeSec = Math.max(0.5, durationSeconds);
      const mins = safeSec / 60;
      const correctCount = finalTyped
        .slice(0, finalCursor)
        .filter((ch, i) => !finalErrorFlags[i] && ch === targetText[i]).length;
      const wpm = Math.max(0, Math.round(correctCount / 5 / mins));
      const rawWpm = Math.max(0, Math.round(finalTotalAttempts / 5 / mins));
      const cpm = Math.max(0, Math.round(correctCount / mins));
      const accuracy =
        finalTotalAttempts > 0
          ? Math.max(
              0,
              Math.min(100, Math.round(((finalTotalAttempts - finalTotalErrors) / finalTotalAttempts) * 100))
            )
          : 100;
      const consistency = computeConsistency(finalSamples.map((s) => s.rawWpm));
      const weakKeys = Object.entries(finalErrorsByChar)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([k]) => k);

      const fatigueDelta = computeFatigueDelta(finalSamples);
      const effectiveWpm = Math.max(
        0,
        Math.round(wpm * (1 - Math.min(0.45, backspaceCount / Math.max(10, finalTotalAttempts))))
      );

      const record: SessionRecord = {
        id: `s-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: Date.now(),
        lang: activeLang,
        mode: activeLesson ? 'adaptive' : mode,
        lessonId: activeLesson?.id,
        lessonTitle: activeLesson?.titleFa,
        layoutId: activeLayoutId,
        durationSec: safeSec,
        wpm,
        rawWpm,
        effectiveWpm,
        cpm,
        accuracy,
        consistency,
        totalChars: finalTotalAttempts,
        correctChars: correctCount,
        errorChars: finalTotalErrors,
        backspaceCount,
        fatigueDelta,
        chatterIgnored,
        weakKeys,
        missedWords: Array.from(missedWordSet).slice(0, 14),
        samples: finalSamples,
      };

      playKeySound(settings.soundProfile, 'complete', settings.soundVolume);
      stopDictation();
      onSaveDraft(null);
      const pb = onSessionComplete(record, activeLesson?.id);
      setIsPersonalBest(pb);
      setSessionDelta(computeSessionDelta(record, sessions));

      if (activeCorrectivePlan) {
        onRecordSpacedRep(
          activeLang,
          activeCorrectivePlan.focusKeys,
          record.accuracy >= activeCorrectivePlan.targetAccuracy
        );
      }

      if (mode === 'unlock' && !activeLesson && !activeCorrectivePlan) {
        const latestUnlock = getUnlockState(
          keyStats,
          activeLang,
          unlockedKeysCount[activeLang] ?? 6
        );
        if (latestUnlock.readyToUnlock && latestUnlock.nextKey) {
          onUnlockNextKey(activeLang);
          setUnlockedNewKey(latestUnlock.nextKey);
        }
      }

      if (activeWarmupPhase !== null) {
        onCompleteWarmupPhase(activeWarmupPhase);
        setActiveWarmupPhase(null);
      }

      setCompletedSession(record);
    },
    [
      targetText,
      activeLang,
      activeLesson,
      activeCorrectivePlan,
      mode,
      activeLayoutId,
      settings.soundProfile,
      settings.soundVolume,
      backspaceCount,
      chatterIgnored,
      missedWordSet,
      sessions,
      keyStats,
      unlockedKeysCount,
      activeWarmupPhase,
      onSessionComplete,
      onRecordSpacedRep,
      onUnlockNextKey,
      onCompleteWarmupPhase,
      onSaveDraft,
    ]
  );

  // Subtle Web Audio metronome while typing
  useEffect(() => {
    if (!settings.metronomeEnabled || !startedAt || completedSession) return;
    const bpm = Math.max(60, Math.min(220, effectiveMetronomeBpm || 120));
    const intervalMs = Math.round(60000 / bpm);
    const id = window.setInterval(() => {
      playMetronomeTick(beatRef.current % 4 === 0, settings.soundVolume);
      beatRef.current += 1;
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [settings.metronomeEnabled, effectiveMetronomeBpm, settings.soundVolume, startedAt, completedSession]);

  // Live timer & per-second sampling
  useEffect(() => {
    if (!startedAt || completedSession) return;
    const interval = window.setInterval(() => {
      const sec = (Date.now() - startedAt) / 1000;
      setElapsedSec(sec);

      const wholeSec = Math.floor(sec);
      if (wholeSec >= 1) {
        setSamples((prev) => {
          if (prev.length > 0 && prev[prev.length - 1].second >= wholeSec) return prev;
          const mins = sec / 60;
          const correctSoFar = typedChars
            .slice(0, cursor)
            .filter((ch, i) => !errorFlags[i] && ch === targetText[i]).length;
          const netWpm = Math.max(0, Math.round(correctSoFar / 5 / mins));
          const rawWpm = Math.max(0, Math.round(totalAttempts / 5 / mins));
          const errs = secErrorAccumRef.current;
          secErrorAccumRef.current = 0;
          return [...prev, { second: wholeSec, wpm: netWpm, rawWpm, errors: errs }];
        });
      }

      if (isTimedMode && sec >= settings.timeDurationSec) {
        window.clearInterval(interval);
        finishSession(
          cursor,
          typedChars,
          errorFlags,
          totalAttempts,
          totalErrors,
          sessionErrorsByChar,
          settings.timeDurationSec,
          samples
        );
      }
    }, 200);
    return () => window.clearInterval(interval);
  }, [
    startedAt,
    completedSession,
    isTimedMode,
    settings.timeDurationSec,
    cursor,
    typedChars,
    errorFlags,
    targetText,
    totalAttempts,
    totalErrors,
    sessionErrorsByChar,
    samples,
    finishSession,
  ]);

  // Global physical keyboard handler for ultra-low latency + live detection
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore shortcuts while typing in custom editor textarea/input or when a modal dialog is open
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'TEXTAREA' || tag === 'INPUT' || tag === 'SELECT') return;
      if (document.querySelector('[role="dialog"]')) return;

      if (e.key === 'Shift' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        setShiftActive(true);
        if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
          activeShiftCodeRef.current = e.code;
        }
      }
      setPressedCodes((prev) => {
        const next = new Set(prev);
        next.add(e.code);
        return next;
      });

      // Desktop Alt-key shortcuts using physical e.code so they work in both FA & EN layouts
      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        if (e.code === 'KeyS') {
          e.preventDefault();
          setSidebarOpen((v) => !v);
          return;
        }
        if (e.code === 'KeyH') {
          e.preventDefault();
          onUpdateSettings({ showHands: !settings.showHands });
          return;
        }
        if (e.code === 'KeyK') {
          e.preventDefault();
          onUpdateSettings({ showKeyboard: !settings.showKeyboard });
          return;
        }
        if (e.code === 'KeyM') {
          e.preventDefault();
          onUpdateSettings({ metronomeEnabled: !settings.metronomeEnabled });
          return;
        }
        if (e.code === 'KeyL') {
          e.preventDefault();
          onUpdateSettings({ lookaheadMode: !settings.lookaheadMode });
          return;
        }
        if (e.code === 'KeyB') {
          e.preventDefault();
          onUpdateSettings({ blindFadeMode: !settings.blindFadeMode });
          return;
        }
        if (e.code === 'KeyZ') {
          e.preventDefault();
          onUpdateSettings({ zenMode: !settings.zenMode });
          return;
        }
        if (e.code === 'KeyV') {
          e.preventDefault();
          onUpdateSettings({
            soundProfile: settings.soundProfile === 'off' ? 'topre' : 'off',
          });
          return;
        }
        return;
      }

      if (e.ctrlKey && e.key === 'Enter' && !e.shiftKey && !e.altKey) {
        e.preventDefault();
        runBestSmartExerciseRef.current();
        return;
      }

      const expectedNow = targetText[cursor];
      const isCtrlShift2Zwnj =
        e.ctrlKey &&
        e.shiftKey &&
        !e.altKey &&
        !e.metaKey &&
        e.code === 'Digit2' &&
        (activeLang === 'fa' || expectedNow === '\u200c');

      // Let browser shortcuts pass through (except Space / Tab / Ctrl+Shift+2 ZWNJ)
      if (!isCtrlShift2Zwnj && (e.ctrlKey || e.metaKey || e.altKey)) {
        return;
      }

      if (e.key === 'Tab') {
        e.preventDefault();
        generateFreshSession();
        return;
      }

      if (e.key === 'Escape') {
        if (showCustomEditor) {
          setShowCustomEditor(false);
          return;
        }
        if (startedAt && !completedSession) {
          e.preventDefault();
          generateFreshSession();
          return;
        }
      }

      if (completedSession) {
        if (
          e.key === 'Enter' &&
          !e.shiftKey &&
          !e.ctrlKey &&
          !e.metaKey &&
          !e.altKey &&
          !e.repeat
        ) {
          e.preventDefault();
          runBestSmartExerciseRef.current();
        }
        return;
      }

      // Feed every physical keystroke into the smart detector
      onKeystrokeEvent(e);

      if (e.key === 'Backspace') {
        e.preventDefault();
        if (settings.noBackspace) return;
        if (cursor > 0) {
          setCursor((c) => c - 1);
          setTypedChars((arr) => arr.slice(0, -1));
          setErrorFlags((arr) => arr.slice(0, -1));
          setBackspaceCount((b) => b + 1);
          playKeySound(settings.soundProfile, 'space', settings.soundVolume);
        }
        return;
      }

      if (e.key === ' ' || e.code === 'Space' || e.key === '\u00a0' || isCtrlShift2Zwnj) {
        e.preventDefault();
      }

      const now = Date.now();
      const shiftHeldNow =
        e.shiftKey ||
        Boolean(e.getModifierState?.('Shift')) ||
        Boolean(activeShiftCodeRef.current);
      const recentShiftRollover =
        expectedNow === '\u200c' && now - lastShiftReleasedAtRef.current < 140;

      // Normalize input character (robust Persian Shift+Space / Ctrl+Shift+2 -> ZWNJ across all modes & OS layouts)
      let charInput = e.key;
      if (isCtrlShift2Zwnj || e.key === '\u200c') {
        charInput = '\u200c';
      } else if (
        (e.code === 'Space' || e.key === ' ' || e.key === '\u00a0') &&
        (shiftHeldNow || recentShiftRollover) &&
        (activeLang === 'fa' || expectedNow === '\u200c')
      ) {
        charInput = '\u200c';
      }

      if (charInput.length !== 1) return;

      // Ensure visual & keyboard focus stays locked on the typing canvas on the very first keystroke
      if (document.activeElement !== stageRef.current && stageRef.current) {
        stageRef.current.focus({ preventScroll: true });
        setStageFocused(true);
      }

      const expected = targetText[cursor];
      if (!expected) return;
      // Hardware key chatter / debounce protection (ignores accidental <35ms double bounce of same physical key)
      if (
        lastPhysicalCodeRef.current &&
        lastPhysicalCodeRef.current.code === e.code &&
        now - lastPhysicalCodeRef.current.time < 35
      ) {
        setChatterIgnored((c) => c + 1);
        onChatterIgnored?.();
        return;
      }
      lastPhysicalCodeRef.current = { code: e.code, time: now };

      const effectiveStart = startedAt ?? now;
      if (!startedAt) setStartedAt(now);
      const latency = lastStrokeTimeRef.current ? now - lastStrokeTimeRef.current : 220;
      lastStrokeTimeRef.current = now;

      const isCorrect = areTypingCharsEquivalent(charInput, expected, activeLang);
      const nextAttempts = totalAttempts + 1;
      const nextErrors = totalErrors + (isCorrect ? 0 : 1);

      // Live rushing detector (2+ fast errors <165ms in last 5 strokes)
      recentStrokesRef.current.push({ isError: !isCorrect, latency });
      if (recentStrokesRef.current.length > 5) {
        recentStrokesRef.current.shift();
      }
      const fastErrors = recentStrokesRef.current.filter((s) => s.isError && s.latency < 165).length;
      setRushingTip(fastErrors >= 2);

      // Update adaptive statistics (key + bigram + trigram)
      const nextKeyStats = updateKeyStat(keyStats, activeLang, expected, isCorrect, latency);
      const prevExpected = cursor > 0 ? targetText[cursor - 1] : '';
      const prev2Expected = cursor > 1 ? targetText[cursor - 2] : '';
      const nextBigramStats = updateBigramStat(
        bigramStats,
        activeLang,
        prevExpected,
        expected,
        isCorrect,
        latency
      );
      const nextTrigramStats = updateTrigramStat(
        trigramStats,
        activeLang,
        prev2Expected,
        prevExpected,
        expected,
        isCorrect,
        latency
      );
      onStatsUpdate(nextKeyStats, nextBigramStats, nextTrigramStats);

      // Record current word when user makes a mistake (for Smart Retry)
      if (!isCorrect && expected !== ' ') {
        let ws = cursor;
        while (ws > 0 && targetText[ws - 1] !== ' ') ws--;
        let we = cursor;
        while (we < targetText.length && targetText[we] !== ' ') we++;
        const word = targetText.slice(ws, we).trim();
        if (word) {
          setMissedWordSet((prev) => {
            const next = new Set(prev);
            next.add(word);
            return next;
          });
        }
      }

      setTotalAttempts(nextAttempts);
      setTotalErrors(nextErrors);

      if (!isCorrect) {
        secErrorAccumRef.current += 1;
        setSessionErrorsByChar((prev) => ({
          ...prev,
          [expected]: (prev[expected] ?? 0) + 1,
        }));

        const nextExpected = cursor + 1 < targetText.length ? targetText[cursor + 1] : '';
        const isTransposition = Boolean(
          (nextExpected && areTypingCharsEquivalent(charInput, nextExpected, activeLang)) ||
            (lastErrorRef.current &&
              lastErrorRef.current.cursor === cursor - 1 &&
              areTypingCharsEquivalent(lastErrorRef.current.typed, expected, activeLang) &&
              areTypingCharsEquivalent(lastErrorRef.current.expected, charInput, activeLang))
        );
        lastErrorRef.current = { expected, typed: charInput, cursor };

        const expInfo = findTargetKeyForChar(expected, activeLayoutId, activeOverrides);
        const shiftUsed = e.shiftKey || Boolean(activeShiftCodeRef.current);
        const physTyped = getPhysicalKeyDef(e.code);
        const sameHandShift = Boolean(
          shiftUsed &&
            activeShiftCodeRef.current &&
            physTyped &&
            physTyped.hand !== 'both' &&
            ((activeShiftCodeRef.current === 'ShiftLeft' && physTyped.hand === 'left') ||
              (activeShiftCodeRef.current === 'ShiftRight' && physTyped.hand === 'right'))
        );
        const errEvt: ErrorEvent = {
          timestamp: now,
          lang: activeLang,
          expectedChar: expected,
          typedChar: charInput,
          expectedCode: expInfo?.code ?? null,
          typedCode: e.code,
          prevChar: prevExpected,
          expectedNeedsShift: Boolean(expInfo?.needsShift),
          shiftUsed,
          sameHandShift,
          latencyMs: Math.max(40, Math.min(2200, latency)),
          isTransposition,
        };
        setSessionErrorEvents((prev) => [...prev, errEvt]);
        onRecordErrorEvent(errEvt);

        currentWordHadErrorRef.current = true;
        setCleanWordStreak(0);
        setCleanCharStreak(0);
        setStuckKeyInfo((prev) =>
          prev && areTypingCharsEquivalent(prev.char, expected, activeLang)
            ? { char: expected, count: prev.count + 1 }
            : { char: expected, count: 1 }
        );
        const expPhys = getPhysicalKeyDef(e.code);
        const errPan =
          settings.stereoSound && expPhys
            ? expPhys.hand === 'left'
              ? -0.4
              : expPhys.hand === 'right'
                ? 0.4
                : 0
            : 0;
        playKeySound(settings.soundProfile, 'error', settings.soundVolume, { pan: errPan });
        setErrorCode(e.code);
        if (errorFlashTimerRef.current) window.clearTimeout(errorFlashTimerRef.current);
        errorFlashTimerRef.current = window.setTimeout(() => setErrorCode(null), 260);

        if (settings.strictMode) {
          return;
        }
      } else {
        // Also record same-hand Shift ergonomic habit on correct shifted letters
        const expInfo = findTargetKeyForChar(expected, activeLayoutId, activeOverrides);
        if (
          expInfo?.needsShift &&
          activeShiftCodeRef.current &&
          expInfo.hand !== 'both' &&
          ((activeShiftCodeRef.current === 'ShiftLeft' && expInfo.hand === 'left') ||
            (activeShiftCodeRef.current === 'ShiftRight' && expInfo.hand === 'right'))
        ) {
          const shiftEvt: ErrorEvent = {
            timestamp: now,
            lang: activeLang,
            expectedChar: expected,
            typedChar: charInput,
            expectedCode: expInfo.code,
            typedCode: e.code,
            prevChar: prevExpected,
            expectedNeedsShift: true,
            shiftUsed: true,
            sameHandShift: true,
            latencyMs: Math.max(40, Math.min(2200, latency)),
          };
          setSessionErrorEvents((prev) => [...prev, shiftEvt]);
          onRecordErrorEvent(shiftEvt);
        }

        setCleanCharStreak((c) => c + 1);
        setStuckKeyInfo(null);
        const physOk = getPhysicalKeyDef(e.code);
        const okPan =
          settings.stereoSound && physOk
            ? physOk.hand === 'left'
              ? -0.42
              : physOk.hand === 'right'
                ? 0.42
                : 0
            : 0;
        const vel = Math.max(0.9, Math.min(1.12, 190 / Math.max(70, latency)));

        if (expected === ' ') {
          if (!currentWordHadErrorRef.current) {
            setCleanWordStreak((s) => s + 1);
            if (settings.wordCompleteTick) {
              playKeySound(settings.soundProfile, 'word-ok', settings.soundVolume);
            }
          }
          currentWordHadErrorRef.current = false;
        }

        playKeySound(
          settings.soundProfile,
          expected === '\u200c'
            ? 'zwnj'
            : e.code === 'Enter'
              ? 'enter'
              : expected === ' '
                ? 'space'
                : 'ok',
          settings.soundVolume,
          { pan: okPan, velocity: vel }
        );
      }

      const nextTyped = [...typedChars, charInput];
      const nextFlags = [...errorFlags, !isCorrect];
      const nextCursor = cursor + 1;

      setTypedChars(nextTyped);
      setErrorFlags(nextFlags);
      setCursor(nextCursor);

      if (nextCursor >= targetText.length) {
        // In timed mode, seamlessly append more words so user never hits a wall
        if (isTimedMode) {
          const extra = generatePracticeText({
            lang: activeLang,
            mode: 'words',
            wordCount: 35,
            includePunctuation: settings.includePunctuation,
            includeNumbers: settings.includeNumbers,
            keyStats: nextKeyStats,
          });
          setTargetText((prev) => `${prev} ${extra}`);
        } else {
          const dur = (now - effectiveStart) / 1000;
          const finalErrorsByChar = isCorrect
            ? sessionErrorsByChar
            : {
                ...sessionErrorsByChar,
                [expected]: (sessionErrorsByChar[expected] ?? 0) + 1,
              };
          finishSession(
            nextCursor,
            nextTyped,
            nextFlags,
            nextAttempts,
            nextErrors,
            finalErrorsByChar,
            dur,
            samples
          );
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        setShiftActive(false);
        activeShiftCodeRef.current = null;
        lastShiftReleasedAtRef.current = Date.now();
      }
      setPressedCodes((prev) => {
        if (!prev.has(e.code)) return prev;
        const next = new Set(prev);
        next.delete(e.code);
        return next;
      });
    };

    const handleBlur = () => {
      setShiftActive(false);
      activeShiftCodeRef.current = null;
      setPressedCodes(new Set());
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [
    targetText,
    cursor,
    typedChars,
    errorFlags,
    startedAt,
    totalAttempts,
    totalErrors,
    sessionErrorsByChar,
    samples,
    completedSession,
    settings,
    activeLang,
    activeLayoutId,
    activeOverrides,
    keyStats,
    bigramStats,
    trigramStats,
    isTimedMode,
    showCustomEditor,
    onKeystrokeEvent,
    onRecordErrorEvent,
    onChatterIgnored,
    onStatsUpdate,
    onUpdateSettings,
    generateFreshSession,
    finishSession,
  ]);

  // Split text into word tokens with character indexes for unbroken RTL shaping
  const wordTokens = useMemo(() => {
    const tokens: { text: string; startIdx: number; hasTrailingSpace: boolean; spaceIdx: number }[] = [];
    let i = 0;
    while (i < targetText.length) {
      let end = targetText.indexOf(' ', i);
      if (end === -1) end = targetText.length;
      tokens.push({
        text: targetText.slice(i, end),
        startIdx: i,
        hasTrailingSpace: end < targetText.length,
        spaceIdx: end,
      });
      i = end + 1;
    }
    return tokens;
  }, [targetText]);

  const targetChar = targetText[cursor] ?? '';
  const targetInstruction = useMemo(
    () =>
      targetChar
        ? findTargetKeyForChar(targetChar, activeLayoutId, activeOverrides)
        : null,
    [targetChar, activeLayoutId, activeOverrides]
  );

  const lookaheadChar = targetText[cursor + 1] ?? '';
  const lookaheadInstruction = useMemo(
    () =>
      settings.lookaheadMode && lookaheadChar
        ? findTargetKeyForChar(lookaheadChar, activeLayoutId, activeOverrides)
        : null,
    [settings.lookaheadMode, lookaheadChar, activeLayoutId, activeOverrides]
  );

  // Live metrics
  const liveCorrectCount = useMemo(
    () => typedChars.slice(0, cursor).filter((ch, i) => !errorFlags[i] && ch === targetText[i]).length,
    [typedChars, cursor, errorFlags, targetText]
  );
  const liveWpm =
    startedAt && elapsedSec > 0.4
      ? Math.max(0, Math.round(liveCorrectCount / 5 / (elapsedSec / 60)))
      : 0;
  const liveAccuracy =
    totalAttempts > 0
      ? Math.round(((totalAttempts - totalErrors) / totalAttempts) * 100)
      : 100;
  const remainingSec = isTimedMode
    ? Math.max(0, Math.ceil(settings.timeDurationSec - elapsedSec))
    : Math.floor(elapsedSec);
  const progressPct =
    targetText.length > 0
      ? Math.min(100, (cursor / targetText.length) * 100)
      : 0;

  const weakKeysSummary = useMemo(
    () => getWeakKeys(keyStats, activeLang, 4),
    [keyStats, activeLang]
  );

  // Live root-cause insights (session-focused after completion, or lifetime quick hint before starting)
  const sessionInsights = useMemo(() => {
    if (!completedSession) return [];
    const sourceEvents =
      sessionErrorEvents.length >= 2 ? sessionErrorEvents : errorEvents;
    return diagnoseWeaknesses({
      lang: activeLang,
      layoutId: activeLayoutId,
      overrides: activeOverrides,
      errorEvents: sourceEvents,
      keyStats,
      bigramStats,
      avgWpm: completedSession.wpm,
      consistency: completedSession.consistency,
      limit: 3,
    });
  }, [
    completedSession,
    sessionErrorEvents,
    errorEvents,
    activeLang,
    activeLayoutId,
    activeOverrides,
    keyStats,
    bigramStats,
  ]);

  const liveBenchmark = useMemo(
    () =>
      computeGlobalBenchmark(
        activeLang,
        sessions,
        keyStats,
        bigramStats,
        activeLayoutId,
        activeOverrides
      ),
    [activeLang, sessions, keyStats, bigramStats, activeLayoutId, activeOverrides]
  );

  const sessionBenchmark = completedSession ? liveBenchmark : null;

  const runBestSmartExercise = useCallback(() => {
    // Always generate a holistic, ROI-prioritized growth drill based on the user's FULL report card & potential,
    // strictly distinct from the immediate single-session corrective drill ("شروع تمرین اصلاحی پیشنهادی").
    if (activeLesson || activeCorrectivePlan || forcedFocusKeys?.length || mode !== 'adaptive') {
      skipNextAutoGenRef.current = true;
    }
    onClearLesson();
    onClearCorrectivePlan();
    onClearForcedFocus();
    setMode('adaptive');
    generateFreshSession('adaptive', null, true);
  }, [
    activeLesson,
    activeCorrectivePlan,
    forcedFocusKeys,
    mode,
    onClearLesson,
    onClearCorrectivePlan,
    onClearForcedFocus,
    generateFreshSession,
  ]);
  runBestSmartExerciseRef.current = runBestSmartExercise;

  const recentLangStats = useMemo(() => {
    const langSessions = sessions.filter((s) => s.lang === activeLang);
    const recent = langSessions.slice(0, 5);
    if (recent.length === 0) {
      return { avgWpm: 0, avgAcc: 100, avgConsistency: 0, bestWpm: 0, count: 0 };
    }
    const avgWpm = Math.round(recent.reduce((s, r) => s + r.wpm, 0) / recent.length);
    const avgAcc = Math.round(recent.reduce((s, r) => s + r.accuracy, 0) / recent.length);
    const avgConsistency = Math.round(recent.reduce((s, r) => s + r.consistency, 0) / recent.length);
    const bestWpm = langSessions.reduce((m, r) => Math.max(m, r.wpm), 0);
    return { avgWpm, avgAcc, avgConsistency, bestWpm, count: langSessions.length };
  }, [sessions, activeLang]);

  const liveConsistency = useMemo(() => {
    if (startedAt && samples.length >= 2) {
      return computeConsistency(samples.map((s) => s.wpm));
    }
    return recentLangStats.avgConsistency;
  }, [startedAt, samples, recentLangStats.avgConsistency]);

  const shownGaugeWpm = startedAt && !completedSession ? liveWpm : recentLangStats.avgWpm;
  const shownGaugeAcc = startedAt && !completedSession ? liveAccuracy : recentLangStats.avgAcc;
  const speedGaugeMax = Math.max(
    80,
    Math.ceil(Math.max(liveBenchmark.potential.potentialWpm, recentLangStats.bestWpm, shownGaugeWpm) / 20) * 20
  );
  const accTone = shownGaugeAcc >= 95 ? 'ok' : shownGaugeAcc >= 88 ? 'warn' : 'err';
  const pctTone =
    liveBenchmark.percentile >= 70
      ? 'ok'
      : liveBenchmark.percentile >= 40
        ? 'accent'
        : 'warn';
  const covTone =
    liveBenchmark.coverage.overallPct >= 80
      ? 'ok'
      : liveBenchmark.coverage.overallPct >= 50
        ? 'accent'
        : 'warn';

  const topLifetimeInsight = useMemo(() => {
    if (completedSession || activeCorrectivePlan || activeLesson || errorEvents.length < 3) {
      return null;
    }
    const list = diagnoseWeaknesses({
      lang: activeLang,
      layoutId: activeLayoutId,
      overrides: activeOverrides,
      errorEvents,
      keyStats,
      bigramStats,
      limit: 1,
    });
    return list[0] ?? null;
  }, [
    completedSession,
    activeCorrectivePlan,
    activeLesson,
    errorEvents,
    activeLang,
    activeLayoutId,
    activeOverrides,
    keyStats,
    bigramStats,
  ]);

  // Right Sidebar (in RTL): Speedometer Cluster + Language, Mode, Options & Daily Routine
  // Right Sidebar (in RTL): Minimal 3-layer Activity Ring + Language & Core Modes
  const renderRightSidebar = () => {
    const coreModes: { id: PracticeMode; label: string }[] = [
      { id: 'adaptive', label: 'هوشمند' },
      { id: 'unlock', label: 'گام‌به‌گام' },
      { id: 'time', label: 'زمان' },
      { id: 'words', label: 'کلمه' },
      ...(settings.practiceLang === 'fa'
        ? [{ id: 'zwnj' as PracticeMode, label: 'نیم‌فاصله' }]
        : [{ id: 'bilingual' as PracticeMode, label: 'دوزبانه' }]),
      { id: 'code', label: 'کد' },
    ];
    const extraModes: { id: PracticeMode; label: string }[] = [
      ...(settings.practiceLang === 'fa' ? [{ id: 'bilingual' as PracticeMode, label: 'دوزبانه' }] : []),
      { id: 'burst', label: 'شتاب کوتاه' },
      { id: 'dictation', label: 'دیکته صوتی' },
      { id: 'numpad', label: 'اعداد' },
      { id: 'custom', label: 'دلخواه' },
    ];
    const hasActiveExtra = extraModes.some((em) => em.id === mode);

    return (
      <div className="flex flex-col gap-5">
        {/* Clean 3-layer concentric ring: Speed / Accuracy / Consistency */}
        <div>
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-bold text-ink">عملکرد زنده</span>
          </div>
          <ActivityRings
            size={194}
            strokeWidth={9}
            centerValue={String(shownGaugeWpm)}
            centerLabel={startedAt && !completedSession ? 'WPM' : 'میانگین'}
            rings={[
              {
                label: 'سرعت',
                value: shownGaugeWpm,
                secondaryValue: liveBenchmark.potential.potentialWpm,
                max: speedGaugeMax,
                displayValue: `${shownGaugeWpm}/${liveBenchmark.potential.potentialWpm}`,
                tone: 'accent',
              },
              {
                label: 'دقت',
                value: shownGaugeAcc,
                secondaryValue: 95,
                max: 100,
                displayValue: `${shownGaugeAcc}%`,
                tone: accTone === 'err' ? 'err' : accTone === 'warn' ? 'warn' : 'ok',
              },
              {
                label: 'ثبات',
                value: liveConsistency,
                max: 100,
                displayValue: `${liveConsistency}%`,
                tone: 'warn',
              },
            ]}
          />
        </div>

        {/* Language & Mode */}
        <div className="border-t border-line pt-4">
          <div className="grid grid-cols-2 gap-1 rounded-xl bg-surface-muted p-1">
            <button
              type="button"
              onClick={() => {
                onClearLesson();
                onClearCorrectivePlan();
                onClearForcedFocus();
                onUpdateSettings({ practiceLang: 'fa' });
              }}
              className={`cursor-pointer rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                activeLang === 'fa' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
              }`}
            >
              فارسی
            </button>
            <button
              type="button"
              onClick={() => {
                onClearLesson();
                onClearCorrectivePlan();
                onClearForcedFocus();
                onUpdateSettings({ practiceLang: 'en' });
              }}
              className={`cursor-pointer rounded-lg py-1.5 text-xs font-semibold font-latin transition-colors ${
                activeLang === 'en' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
              }`}
            >
              English
            </button>
          </div>

          {activeLesson ? (
            <div className="mt-3 flex items-center justify-between rounded-xl bg-accent-soft px-3 py-2 text-xs">
              <div className="min-w-0">
                <div className="truncate font-semibold text-accent">{activeLesson.titleFa}</div>
                <div className="font-mono-num text-ink-secondary">هدف {activeLesson.targetWpm} WPM</div>
              </div>
              <button
                type="button"
                onClick={onClearLesson}
                className="cursor-pointer rounded-md p-1 text-ink-muted hover:text-ink"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <>
              <div className="mt-3 grid grid-cols-2 gap-1.5">
                {coreModes.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onClearForcedFocus();
                      setMode(item.id);
                    }}
                    className={`cursor-pointer truncate rounded-lg px-2 py-1.5 text-xs font-medium transition-colors ${
                      mode === item.id
                        ? 'bg-accent-soft font-semibold text-accent'
                        : 'text-ink-secondary hover:bg-surface-muted hover:text-ink'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {(showMoreModes || hasActiveExtra) && (
                <div className="mt-1.5 grid grid-cols-2 gap-1.5 border-t border-line/60 pt-2">
                  {extraModes.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onClearForcedFocus();
                        setMode(item.id);
                        if (item.id === 'custom') setShowCustomEditor(true);
                      }}
                      className={`cursor-pointer truncate rounded-lg px-2 py-1.5 text-xs font-medium transition-colors ${
                        mode === item.id
                          ? 'bg-accent-soft font-semibold text-accent'
                          : 'text-ink-secondary hover:bg-surface-muted hover:text-ink'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowMoreModes((v) => !v)}
                className="mt-2 flex w-full cursor-pointer items-center justify-center gap-1 rounded-lg py-1 text-xs font-medium text-ink-muted transition-colors hover:bg-surface-muted/60 hover:text-ink"
              >
                <span>{showMoreModes || hasActiveExtra ? 'کمتر' : 'حالت‌های بیشتر'}</span>
                {showMoreModes || hasActiveExtra ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>

              {mode === 'time' && (
                <div className="mt-2 grid grid-cols-4 gap-1 border-t border-line/60 pt-2.5">
                  {([15, 30, 60, 120] as const).map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => onUpdateSettings({ timeDurationSec: sec })}
                      className={`cursor-pointer rounded-md py-1 font-mono-num text-xs transition-colors ${
                        settings.timeDurationSec === sec
                          ? 'bg-accent font-semibold text-white'
                          : 'text-ink-muted hover:bg-surface-muted hover:text-ink'
                      }`}
                    >
                      {sec}s
                    </button>
                  ))}
                </div>
              )}

              {(mode === 'words' || mode === 'adaptive' || mode === 'zwnj') && (
                <div className="mt-2 grid grid-cols-4 gap-1 border-t border-line/60 pt-2.5">
                  {([10, 25, 50, 100] as const).map((wc) => (
                    <button
                      key={wc}
                      type="button"
                      onClick={() => onUpdateSettings({ wordCount: wc })}
                      className={`cursor-pointer rounded-md py-1 font-mono-num text-xs transition-colors ${
                        settings.wordCount === wc
                          ? 'bg-accent font-semibold text-white'
                          : 'text-ink-muted hover:bg-surface-muted hover:text-ink'
                      }`}
                    >
                      {wc}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        {/* Unlock Progress (only shown when unlock mode active) */}
        {mode === 'unlock' && !activeLesson && !activeCorrectivePlan && (
          <div className="border-t border-line pt-3">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="font-semibold text-ink">کلیدهای فعال</span>
              <span className="font-mono-num text-ink-muted">
                {unlockState.unlockedKeys.length}/{unlockState.order.length}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5 text-xs">
              {unlockState.unlockedKeys.map((ch) => {
                const pct = unlockState.keyProgress[ch] ?? 0;
                return (
                  <span
                    key={ch}
                    className={`font-semibold ${pct >= 75 ? 'text-ok' : 'text-ink-secondary'}`}
                    title={`${pct}%`}
                  >
                    {ch}
                  </span>
                );
              })}
            </div>
          </div>
        )}
        {/* Compact Daily Goal Progress */}
        {(() => {
          const todayKey = getLocalDateKey();
          const todayCount = sessions.filter(
            (s) => getLocalDateKey(new Date(s.timestamp)) === todayKey
          ).length;
          const goal = settings.dailyGoalSessions ?? 3;
          const donePct = Math.min(100, Math.round((todayCount / Math.max(1, goal)) * 100));
          return (
            <div className="border-t border-line pt-3 text-xs">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-ink-muted">هدف امروز</span>
                <span dir="ltr" className={`font-mono-num font-bold ${todayCount >= goal ? 'text-ok' : 'text-ink'}`}>
                  {todayCount}/{goal}
                </span>
              </div>
              <div className="h-1 w-full overflow-hidden rounded-full bg-surface-muted">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${todayCount >= goal ? 'bg-ok' : 'bg-accent'}`}
                  style={{ width: `${donePct}%` }}
                />
              </div>
            </div>
          );
        })()}
      </div>
    );
  };

  // Dynamic concise Coach Tip shown at the top of the center column while practicing
  const isPlateauNow = detectPlateau(sessions, activeLang);
  const hasLangHistory = recentLangStats.count > 0;
  const coachTip: {
    tone: 'accent' | 'ok' | 'warn' | 'err';
    text: string;
    actionLabel?: string;
    onAction?: () => void;
  } = (() => {
    if (stuckKeyInfo && stuckKeyInfo.count >= 3 && startedAt) {
      const label =
        stuckKeyInfo.char === ' '
          ? 'فاصله'
          : stuckKeyInfo.char === '\u200c'
            ? 'نیم‌فاصله'
            : stuckKeyInfo.char;
      return {
        tone: 'warn',
        text: `نفس عمیق! روی کلید «${label}» کمی مکث کن و جای انگشت هایلایت‌شده را ببین.`,
      };
    }
    if (!startedAt && sessions.length > 0) {
      const latestTs = Math.max(...sessions.map((s) => s.timestamp));
      const daysAway = getLocalDaysDiff(new Date(latestTs));
      if (daysAway >= 3) {
        return {
          tone: 'accent',
          text: `خوش آمدی! بعد از ${daysAway} روز دوری، با یک دور آرام و بی‌استرس دوباره ریتم را بیدار کن.`,
        };
      }
    }
    if (rushingTip && startedAt) {
      return {
        tone: 'warn',
        text: 'کمی آرام‌تر و با ریتم یکنواخت تایپ کن.',
      };
    }
    if (!hasLangHistory) {
      return {
        tone: 'accent',
        text: 'انگشت‌ها روی ردیف خانه، نگاه به صفحه؛ دقت مقدم بر سرعت است.',
      };
    }
    if (shownGaugeAcc < 90) {
      return {
        tone: 'err',
        text: 'سرعت را کمی کم کن تا دقت به بالای ۹۵٪ برسد.',
      };
    }
    if (isPlateauNow) {
      return {
        tone: 'warn',
        text: 'سرعتت ثابت مانده؛ یک دور ضد فلات امتحان کن.',
        actionLabel: 'ضد فلات',
        onAction: () => {
          const lastAvg = sessions.filter((s) => s.lang === activeLang)[0]?.wpm ?? 28;
          onStartCorrectivePlan(buildPlateauBreakerPlan(activeLang, keyStats, bigramStats, lastAvg));
        },
      };
    }
    if (liveBenchmark.coverage.overallPct < 65 && liveBenchmark.hasData) {
      return {
        tone: 'warn',
        text: `پوشش کلیدها ${liveBenchmark.coverage.overallPct}٪ است؛ کلیدهای غایب را تمرین کن.`,
        actionLabel: 'تکمیل کلیدها',
        onAction: () =>
          onStartCorrectivePlan(
            buildCoverageExpansionPlan(
              activeLang,
              liveBenchmark.coverage,
              activeLayoutId,
              activeOverrides
            )
          ),
      };
    }
    if (liveConsistency > 0 && liveConsistency < 72) {
      return {
        tone: 'warn',
        text: 'با مترونوم ملایم ریتم ضربه‌ها را یکنواخت کن.',
        actionLabel: settings.metronomeEnabled ? undefined : 'مترونوم',
        onAction: settings.metronomeEnabled
          ? undefined
          : () => onUpdateSettings({ metronomeEnabled: true }),
      };
    }
    if (topLifetimeInsight) {
      const shortByCause: Record<string, string> = {
        transposition: 'با سرعت کمتر، روی ترتیب کلیدها بیشتر دقت کن.',
        'zwnj-omission': 'برای نیم‌فاصله با آرامش Shift و Space را هم‌زمان بزن.',
        'layout-mismatch': 'جای حروف ویژه را روی کیبورد ببین یا چیدمان را کالیبره کن.',
        'shift-error': 'اول Shift دست مخالف را نگه دار، بعد کلید حرف را بزن.',
        'same-hand-shift': 'Shift را همیشه با انگشت کوچک دست مخالف بزن.',
        'neighbor-slip': 'دست‌ها را روی ردیف خانه ثابت نگه دار و مرکز کلیدها را بزن.',
        'phonetic-confusion': 'به‌جای تلفظ ذهنی، حروف را حرف‌به‌حرف و دیداری دنبال کن.',
        'weak-finger': 'سرعت را کمی کم کن و ضربه‌های دقیق‌تری به کلیدهای ضعیف بزن.',
        'row-jump': 'بعد از حرکت به ردیف بالا یا پایین، انگشت را به خانه برگردان.',
        'bigram-transition': 'در ترکیب‌های پرتکرار، ریتم ضربه‌ها را آرام و پیوسته کن.',
        'rhythm-rush': 'کمی آرام‌تر و با ضرباهنگ یکنواخت تایپ کن.',
        'context-interference': 'بین دو حرف پشت‌سرهم مکث کوتاه و آگاهانه بگذار.',
        'space-timing': 'با شست ثابت و ریتم منظم فاصله بین کلمات را بزن.',
      };
      const wk = weakKeysSummary
        .slice(0, 2)
        .map((w) => (w.key === '\u200c' ? 'نیم‌فاصله' : w.key))
        .join(' و ');
      return {
        tone: 'accent',
        text:
          shortByCause[topLifetimeInsight.rootCause] ??
          (wk
            ? `با سرعت کمتر روی دقت کلیدهای «${wk}» تمرکز کن.`
            : 'با سرعت کمتر روی دقت و ترتیب کلیدها بیشتر تمرکز کن.'),
        actionLabel: 'تمرین هدفمند',
        onAction: () => onStartCorrectivePlan(topLifetimeInsight.plan),
      };
    }
    if (weakKeysSummary.length > 0 && recentLangStats.count >= 2) {
      const wk = weakKeysSummary
        .slice(0, 2)
        .map((w) => (w.key === '\u200c' ? 'نیم‌فاصله' : w.key))
        .join(' و ');
      return {
        tone: 'accent',
        text: `با سرعت کمتر روی دقت کلیدهای «${wk}» تمرکز کن.`,
        actionLabel: 'میکرو-تمرین',
        onAction: () => onStartCorrectivePlan(buildMicroDoseDrill(activeLang, keyStats, bigramStats)),
      };
    }
    return {
      tone: 'ok',
      text:
        liveBenchmark.potential.latentGapWpm > 3
          ? `عملکرد متعادل؛ ${liveBenchmark.potential.latentGapWpm} WPM سرعت پنهان آماده آزادسازی است.`
          : 'دقت و ریتم عالی است؛ سرعت هدف را کمی بالاتر ببر.',
    };
  })();

  const coachDotColor =
    coachTip.tone === 'ok'
      ? 'bg-ok'
      : coachTip.tone === 'warn'
        ? 'bg-warn'
        : coachTip.tone === 'err'
          ? 'bg-err'
          : 'bg-accent';

  // Left Sidebar (in RTL): Large Centered Merged Level/Coverage Rings + Essential Controls
  const renderLeftSidebar = () => {
    return (
      <div className="flex flex-col gap-4">
        {/* Large 2-layer merged same-unit rings with minimal centered labels */}
        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-bold text-ink">سطح و گستره</span>
          </div>
          <ActivityRings
            size={188}
            strokeWidth={10}
            centerValue={`${liveBenchmark.percentile}%`}
            centerLabel={liveBenchmark.tierFa}
            rings={[
              {
                label: 'سطح',
                value: liveBenchmark.percentile,
                secondaryValue: liveBenchmark.speedPercentile,
                max: 100,
                displayValue: `${liveBenchmark.percentile}/${liveBenchmark.speedPercentile}%`,
                tone: pctTone === 'warn' ? 'warn' : pctTone === 'ok' ? 'ok' : 'accent',
              },
              {
                label: 'کلیدها',
                value: liveBenchmark.coverage.masteredOverallPct,
                secondaryValue: liveBenchmark.coverage.overallPct,
                max: 100,
                displayValue: `${liveBenchmark.coverage.masteredOverallPct}/${liveBenchmark.coverage.overallPct}%`,
                tone: covTone === 'warn' ? 'warn' : 'ok',
              },
            ]}
          />
        </div>

        {/* Essential Controls */}
        <div className="border-t border-line pt-4">
          <div className="flex flex-col gap-1">
            {[
              {
                label: 'راهنمای دست',
                icon: <Hand className="h-3.5 w-3.5" />,
                active: settings.showHands,
                onToggle: () => onUpdateSettings({ showHands: !settings.showHands }),
              },
              {
                label: 'کیبورد مجازی',
                icon: <Keyboard className="h-3.5 w-3.5" />,
                active: settings.showKeyboard,
                onToggle: () => onUpdateSettings({ showKeyboard: !settings.showKeyboard }),
              },
            ].map((row) => (
              <button
                key={row.label}
                type="button"
                onClick={row.onToggle}
                className="flex cursor-pointer items-center justify-between rounded-lg px-2 py-1.5 text-xs transition-colors hover:bg-surface-muted/70"
              >
                <span className="flex items-center gap-2 text-ink-secondary">
                  {row.icon}
                  <span>{row.label}</span>
                </span>
                <span className={`text-xs font-semibold ${row.active ? 'text-accent' : 'text-ink-muted'}`}>
                  {row.active ? 'فعال' : 'خاموش'}
                </span>
              </button>
            ))}

            {/* Metronome */}
            <div className="flex items-center justify-between rounded-lg px-2 py-1.5 text-xs">
              <button
                type="button"
                onClick={() => onUpdateSettings({ metronomeEnabled: !settings.metronomeEnabled })}
                className="flex cursor-pointer items-center gap-2 text-ink-secondary hover:text-ink"
              >
                <Timer className="h-3.5 w-3.5" />
                <span>مترونوم</span>
              </button>
              {settings.metronomeEnabled ? (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({ metronomeBpm: Math.max(60, settings.metronomeBpm - 10) })
                    }
                    className="cursor-pointer rounded p-0.5 text-ink-muted hover:text-ink"
                    aria-label="کاهش BPM"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <span className="font-mono-num font-semibold text-accent">
                    {settings.metronomeBpm}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings({ metronomeBpm: Math.min(220, settings.metronomeBpm + 10) })
                    }
                    className="cursor-pointer rounded p-0.5 text-ink-muted hover:text-ink"
                    aria-label="افزایش BPM"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ metronomeEnabled: true })}
                  className="cursor-pointer text-xs text-ink-muted hover:text-ink"
                >
                  خاموش
                </button>
              )}
            </div>

            {/* Sound selector */}
            <div className="flex items-center justify-between gap-2 px-2 py-1.5 text-xs">
              <span className="flex items-center gap-2 text-ink-secondary">
                {settings.soundProfile === 'off' ? (
                  <VolumeX className="h-3.5 w-3.5" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5" />
                )}
                <span>صدا</span>
              </span>
              <select
                value={settings.soundProfile}
                onChange={(e) => {
                  const sp = e.target.value as SoundProfile;
                  onUpdateSettings({ soundProfile: sp });
                  if (sp !== 'off') playKeySound(sp, 'ok');
                  e.currentTarget.blur();
                  focusStage();
                }}
                className="cursor-pointer rounded-md bg-surface-muted/70 px-2 py-1 text-xs font-medium text-ink focus:outline-none"
              >
                {(Object.keys(SOUND_PROFILE_LABELS) as SoundProfile[]).map((sp) => (
                  <option key={sp} value={sp}>
                    {SOUND_PROFILE_LABELS[sp]}
                  </option>
                ))}
              </select>
            </div>

            {showMoreControls && (
              <div className="mt-1 flex flex-col gap-1 border-t border-line/60 pt-2">
                {[
                  {
                    label: 'پیش‌نمایش کلید بعد',
                    icon: <Compass className="h-3.5 w-3.5" />,
                    active: settings.lookaheadMode,
                    onToggle: () => onUpdateSettings({ lookaheadMode: !settings.lookaheadMode }),
                  },
                  {
                    label: 'نقشه حرارتی',
                    icon: <Flame className="h-3.5 w-3.5" />,
                    active: settings.showHeatmapOnKeyboard,
                    onToggle: () =>
                      onUpdateSettings({ showHeatmapOnKeyboard: !settings.showHeatmapOnKeyboard }),
                  },
                  {
                    label: 'محو کلیدهای مسلط',
                    icon: <EyeOff className="h-3.5 w-3.5" />,
                    active: settings.blindFadeMode,
                    onToggle: () => onUpdateSettings({ blindFadeMode: !settings.blindFadeMode }),
                  },
                ].map((row) => (
                  <button
                    key={row.label}
                    type="button"
                    onClick={row.onToggle}
                    className="flex cursor-pointer items-center justify-between rounded-lg px-2 py-1.5 text-xs transition-colors hover:bg-surface-muted/70"
                  >
                    <span className="flex items-center gap-2 text-ink-secondary">
                      {row.icon}
                      <span>{row.label}</span>
                    </span>
                    <span className={`text-xs font-semibold ${row.active ? 'text-accent' : 'text-ink-muted'}`}>
                      {row.active ? 'فعال' : 'خاموش'}
                    </span>
                  </button>
                ))}
                {(mode === 'adaptive' || mode === 'time' || mode === 'words') && (
                  <div className="mt-1 grid grid-cols-2 gap-1.5 px-1">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSettings({ includePunctuation: !settings.includePunctuation })
                      }
                      className={`cursor-pointer rounded-lg py-1.5 text-xs font-medium ${
                        settings.includePunctuation
                          ? 'bg-accent-soft text-accent'
                          : 'bg-surface-muted/60 text-ink-muted'
                      }`}
                    >
                      علائم
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateSettings({ includeNumbers: !settings.includeNumbers })}
                      className={`cursor-pointer rounded-lg py-1.5 text-xs font-medium ${
                        settings.includeNumbers
                          ? 'bg-accent-soft text-accent'
                          : 'bg-surface-muted/60 text-ink-muted'
                      }`}
                    >
                      اعداد
                    </button>
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowMoreControls((v) => !v)}
              className="mt-1 flex w-full cursor-pointer items-center justify-center gap-1 rounded-lg py-1 text-xs font-medium text-ink-muted transition-colors hover:bg-surface-muted/60 hover:text-ink"
            >
              <span>{showMoreControls ? 'کمتر' : 'گزینه‌های پیشرفته'}</span>
              {showMoreControls ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>

        {/* Minimal Footer Actions */}
        <div className="flex flex-col gap-1.5 border-t border-line pt-3 text-xs">
          <button
            type="button"
            onClick={() => onOpenBeginnerGuide(activeLang)}
            className="flex cursor-pointer items-center justify-between rounded-lg px-2 py-1.5 font-semibold text-accent hover:bg-accent-soft"
          >
            <span>آموزش شروع از صفر</span>
            <Hand className="h-3.5 w-3.5" />
          </button>

          {onOpenStudioTools && (
            <button
              type="button"
              onClick={() => onOpenStudioTools('prefs')}
              className="flex cursor-pointer items-center justify-between rounded-lg px-2 py-1.5 font-medium text-ink-secondary hover:bg-surface-muted/70 hover:text-ink"
            >
              <span>ظاهر و پروفایل‌ها</span>
              <span dir="ltr" className="font-mono text-xs text-ink-muted">Ctrl+K</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenDetectTab}
            className="flex cursor-pointer items-center justify-between rounded-lg px-2 pt-1 text-ink-muted hover:text-ink"
            title="تغییر یا کالیبره کردن چیدمان کیبورد"
          >
            <span className="inline-flex items-center gap-1.5">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>{activeLayout.shortName}</span>
            </span>
            <span className="font-mono-num uppercase">{settings.formFactor}</span>
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-wrap items-start gap-4 xl:flex-nowrap">
      {/* Right Collapsible Sidebar (in RTL): Live Centered Ring, Language & Modes */}
      {sidebarOpen && !settings.zenMode && (
        <aside
          className={`sticky top-[68px] order-2 min-w-[240px] flex-1 rounded-2xl border border-line bg-surface p-3 transition-opacity duration-300 xl:order-none xl:w-60 xl:flex-none xl:shrink-0 2xl:w-[272px] ${
            settings.autoDimSidebars && startedAt && !completedSession
              ? 'opacity-30 hover:opacity-100'
              : 'opacity-100'
          }`}
        >
          {renderRightSidebar()}
        </aside>
      )}

      {/* Primary Centered Focus Stage */}
      <div className="order-1 flex w-full min-w-0 flex-col gap-2.5 xl:order-none xl:w-auto xl:flex-1">
        {/* Hardware & Input Diagnostic Warnings (only when triggered) */}
        {(hardware.inputLangMismatch || hardware.capsLockOn || hardware.arabicIssueDetected) && (
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-warn/40 bg-warn-soft px-4 py-2 text-xs font-medium text-warn">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {hardware.inputLangMismatch && (
              <span>
                زبان کیبورد هماهنگ نیست؛ با{' '}
                <strong className="font-mono-num">{getSwitchLanguageShortcut(hardware.os)}</strong>{' '}
                تغییر دهید.
              </span>
            )}
            {hardware.capsLockOn && <span>کلید Caps Lock روشن است.</span>}
            {hardware.arabicIssueDetected && (
              <span>
                حرف عربی «{hardware.arabicSampleChar}» دریافت شد.{' '}
                <button
                  type="button"
                  onClick={onOpenDetectTab}
                  className="cursor-pointer font-semibold underline"
                >
                  راهنمای اصلاح
                </button>
              </span>
            )}
          </div>
        )}

        {/* Custom Text Editor Panel with Drag-and-Drop File Import (.txt / .md) */}
        {showCustomEditor && mode === 'custom' && !activeLesson && (
          <div
            className="rounded-2xl border border-line bg-surface p-4"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const file = e.dataTransfer.files?.[0];
              if (!file) return;
              const reader = new FileReader();
              reader.onload = () => {
                const txt = String(reader.result ?? '').slice(0, 4000).trim();
                if (txt) onCustomTextChange(activeLang, txt);
              };
              reader.readAsText(file);
            }}
          >
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold text-ink">
                متن دلخواه بنویسید یا فایل <span className="font-mono">.txt / .md</span> را اینجا رها کنید
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileDropRef.current?.click()}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line bg-surface-muted px-2.5 py-1.5 text-xs font-medium text-ink-secondary hover:text-ink"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>بارگذاری فایل</span>
                </button>
                <input
                  ref={fileDropRef}
                  type="file"
                  accept=".txt,.md,text/plain"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      const txt = String(reader.result ?? '').slice(0, 4000).trim();
                      if (txt) onCustomTextChange(activeLang, txt);
                    };
                    reader.readAsText(file);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => {
                    setShowCustomEditor(false);
                    generateFreshSession('custom');
                  }}
                  className="cursor-pointer rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white hover:bg-accent-hover"
                >
                  اعمال و شروع
                </button>
              </div>
            </div>
            <textarea
              dir={activeLang === 'fa' ? 'rtl' : 'ltr'}
              rows={3}
              value={customText[activeLang]}
              onChange={(e) => onCustomTextChange(activeLang, e.target.value)}
              className="w-full rounded-xl border border-line bg-surface-muted/50 p-3 text-sm text-ink focus:border-accent focus:outline-none"
              placeholder="متن تمرین را اینجا بنویسید..."
            />
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-ink-muted">بسته‌های آماده:</span>
                {PRACTICE_PACKS.filter((p) => p.lang === activeLang).map((pack) => (
                  <button
                    key={pack.id}
                    type="button"
                    onClick={() => onCustomTextChange(activeLang, pack.text)}
                    className="cursor-pointer rounded-lg border border-line bg-surface-muted/60 px-2 py-1 font-medium text-ink-secondary transition-colors hover:border-accent/50 hover:text-accent"
                  >
                    {pack.label}
                  </button>
                ))}
              </div>
              {activeLang === 'fa' && hasArabicVariants(customText.fa) && (
                <button
                  type="button"
                  onClick={() => onCustomTextChange('fa', normalizePersianText(customText.fa))}
                  className="cursor-pointer rounded-lg bg-warn-soft px-2.5 py-1 font-semibold text-warn hover:brightness-95"
                >
                  اصلاح «ي/ك» عربی به فارسی
                </button>
              )}
            </div>
          </div>
        )}

        {/* Draft Session Resume Notice */}
        {!startedAt && !completedSession && draftSession && draftSession.lang === activeLang && draftSession.cursor >= 8 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-accent/30 bg-accent-soft px-4 py-2 text-xs">
            <span className="text-ink-secondary">
              یک جلسه ناتمام ذخیره شده است ({draftSession.cursor} کاراکتر تایپ‌شده).
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setMode(draftSession.mode);
                  setTargetText(draftSession.targetText);
                  setTypedChars(draftSession.typedChars);
                  setErrorFlags(draftSession.errorFlags);
                  setCursor(draftSession.cursor);
                  setTotalAttempts(draftSession.totalAttempts);
                  setTotalErrors(draftSession.totalErrors);
                  setStartedAt(Date.now());
                  onSaveDraft(null);
                }}
                className="cursor-pointer font-semibold text-accent hover:underline"
              >
                ادامه جلسه قبلی
              </button>
              <button
                type="button"
                onClick={() => onSaveDraft(null)}
                className="cursor-pointer text-ink-muted hover:text-ink"
              >
                رد کردن
              </button>
            </div>
          </div>
        )}


        {/* Main Typing Stage or Completed Report */}
        {completedSession ? (
          <SessionReport
            session={completedSession}
            isPersonalBest={isPersonalBest}
            activeLesson={activeLesson}
            activeCorrectivePlan={activeCorrectivePlan}
            insights={sessionInsights}
            delta={sessionDelta}
            unlockedNewKey={unlockedNewKey}
            onRetry={() => generateFreshSession()}
            onStartBestSmartExercise={runBestSmartExercise}
            onNextLesson={onNextLesson}
            onBackToLessons={onOpenLessonsTab}
            onOpenDetectTab={onOpenDetectTab}
            onStartCorrectivePlan={(plan) => {
              onStartCorrectivePlan(plan);
            }}
            onDrillWeakKeys={(keys) => {
              onClearLesson();
              onClearCorrectivePlan();
              setMode('adaptive');
              generateFreshSession('adaptive', keys);
            }}
            challengeText={targetText}
            tierFa={sessionBenchmark?.tierFa}
            percentile={sessionBenchmark?.percentile}
            coveragePct={sessionBenchmark?.coverage.overallPct}
            potentialWpm={sessionBenchmark?.potential.potentialWpm}
            bottleneckFa={sessionBenchmark?.potential.bottleneckFa}
            breadthCapNoteFa={sessionBenchmark?.breadthCapNoteFa}
            onExpandCoverage={
              sessionBenchmark
                ? () =>
                    onStartCorrectivePlan(
                      buildCoverageExpansionPlan(
                        activeLang,
                        sessionBenchmark.coverage,
                        activeLayoutId,
                        activeOverrides
                      )
                    )
                : undefined
            }
          />
        ) : (
          <div
            ref={stageRef}
            tabIndex={0}
            onFocus={() => setStageFocused(true)}
            onBlur={() => setStageFocused(false)}
            onClick={() => stageRef.current?.focus()}
            className="relative rounded-2xl border border-line bg-surface px-5 py-3 sm:px-6 sm:py-3.5 focus:outline-none"
          >
            {/* Unified Single-Row Top Bar: Timer + Merged Coach Tip + Context + Compact Actions */}
            <div
              className={`typing-focus-dim mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-b border-line pb-2.5 text-xs ${
                startedAt ? 'opacity-85 hover:opacity-100' : 'opacity-100'
              }`}
            >
              {/* Right side: compact live timer (+ stats when sidebars hidden) + integrated Coach Tip / active plan */}
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
                {(!sidebarOpen || settings.zenMode) && (
                  <>
                    <span className="inline-flex shrink-0 items-baseline gap-1">
                      <span className="font-mono-num text-base font-bold text-accent">{liveWpm}</span>
                      <span className="text-[11px] text-ink-muted">WPM</span>
                    </span>
                    <span className="inline-flex shrink-0 items-baseline gap-1">
                      <span className="font-mono-num text-sm font-semibold text-ink">{liveAccuracy}%</span>
                      <span className="text-[11px] text-ink-muted">دقت</span>
                    </span>
                  </>
                )}
                <span className="inline-flex shrink-0 items-baseline gap-1">
                  <span className="font-mono-num text-base font-bold text-ink-secondary">{remainingSec}s</span>
                  <span className="text-[11px] text-ink-muted">{isTimedMode ? 'باقیمانده' : 'زمان'}</span>
                </span>
                {cleanWordStreak >= 5 && (
                  <span
                    className="inline-flex shrink-0 items-baseline gap-1 text-ok"
                    title="کلمات صحیح پیاپی"
                  >
                    <span className="font-mono-num text-xs font-bold">{cleanWordStreak}✓</span>
                  </span>
                )}

                {/* Active context tag (corrective plan / focus keys / lesson / smart auto-pick) */}
                {activeCorrectivePlan ? (
                  <span className="inline-flex shrink-0 items-center gap-1.5 text-accent">
                    <span className="text-line-strong" aria-hidden="true">|</span>
                    <span className="max-w-[160px] truncate font-semibold">{activeCorrectivePlan.titleFa}</span>
                    <span className="font-mono-num text-[11px] text-ink-muted">
                      ({activeCorrectivePlan.targetAccuracy}%)
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onClearCorrectivePlan();
                      }}
                      className="cursor-pointer text-[11px] text-ink-muted underline hover:text-ink"
                    >
                      پایان
                    </button>
                  </span>
                ) : forcedFocusKeys && forcedFocusKeys.length > 0 && !activeLesson ? (
                  <span className="inline-flex shrink-0 items-center gap-1.5 text-ink-secondary">
                    <span className="text-line-strong" aria-hidden="true">|</span>
                    <span>
                      تمرکز:{' '}
                      <strong className="text-warn">
                        {forcedFocusKeys.map((k) => (k === '\u200c' ? 'نیم‌فاصله' : k)).join('، ')}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onClearForcedFocus();
                      }}
                      className="cursor-pointer text-[11px] text-ink-muted underline hover:text-ink"
                    >
                      بازگشت
                    </button>
                  </span>
                ) : !activeLesson && mode === 'adaptive' && smartAutoPick ? (
                  <span
                    className="inline-flex shrink-0 items-center gap-1.5"
                    title={smartAutoPick.reasonFa}
                  >
                    <span className="text-line-strong" aria-hidden="true">|</span>
                    <Zap className="h-3.5 w-3.5 shrink-0 text-accent" />
                    <span className="max-w-[150px] truncate font-semibold text-ink">
                      {smartAutoPick.titleFa}
                    </span>
                    <span className="font-mono-num shrink-0 text-[11px] font-medium text-accent">
                      هدف {smartAutoPick.targetAcc}%
                    </span>
                  </span>
                ) : activeLesson ? (
                  <span className="inline-flex shrink-0 items-center gap-1.5">
                    <span className="text-line-strong" aria-hidden="true">|</span>
                    <span className="max-w-[160px] truncate font-semibold text-accent">
                      {activeLesson.titleFa}
                    </span>
                  </span>
                ) : null}

                {/* Merged Coach Tip right inside the typing card top bar */}
                {!settings.zenMode && (
                  <span
                    className="inline-flex min-w-0 flex-1 items-center gap-1.5 text-ink"
                    title={coachTip.text}
                  >
                    <span className="text-line-strong" aria-hidden="true">|</span>
                    <span className={`h-2 w-2 shrink-0 rounded-full ${coachDotColor}`} aria-hidden="true" />
                    <span className="shrink-0 font-bold text-ink-muted">پند:</span>
                    <span className="truncate font-medium text-ink">{coachTip.text}</span>
                    {coachTip.actionLabel && coachTip.onAction && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          coachTip.onAction?.();
                        }}
                        className="shrink-0 cursor-pointer font-semibold text-accent hover:underline"
                      >
                        {coachTip.actionLabel} ←
                      </button>
                    )}
                  </span>
                )}
              </div>

              {/* Left side: compact icon actions */}
              <div className="flex shrink-0 items-center gap-1.5">
                {mode === 'dictation' && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      speakDictation(targetText, activeLang);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-accent-soft px-2 py-1 font-medium text-accent"
                    title="پخش مجدد جمله (TTS)"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    <span>صوت</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    generateFreshSession();
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line bg-surface-muted px-2.5 py-1 font-medium text-ink transition-colors hover:border-line-strong"
                  title="شروع دوباره (Tab)"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>جدید</span>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onUpdateSettings({ zenMode: !settings.zenMode });
                  }}
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-lg border px-2.5 py-1 font-medium transition-colors ${
                    settings.zenMode
                      ? 'border-accent bg-accent-soft text-accent'
                      : 'border-line bg-surface text-ink-secondary hover:border-line-strong hover:text-ink'
                  }`}
                  title={settings.zenMode ? 'خروج از تمرکز مطلق (Alt+Z)' : 'حالت تمرکز مطلق (Alt+Z)'}
                  aria-label="حالت تمرکز مطلق"
                  aria-pressed={settings.zenMode}
                >
                  <Focus className="h-3.5 w-3.5" />
                  <span>{settings.zenMode ? 'خروج تمرکز' : 'تمرکز'}</span>
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!document.fullscreenElement) {
                      document.documentElement.requestFullscreen?.().catch(() => {});
                    } else {
                      document.exitFullscreen?.().catch(() => {});
                    }
                  }}
                  className={`inline-flex cursor-pointer items-center rounded-lg border px-2 py-1 transition-colors ${
                    isFullscreen
                      ? 'border-accent/60 bg-accent-soft text-accent'
                      : 'border-line bg-surface text-ink-muted hover:border-line-strong hover:text-ink'
                  }`}
                  title={isFullscreen ? 'خروج از تمام‌صفحه' : 'تمام‌صفحه'}
                  aria-label={isFullscreen ? 'خروج از تمام‌صفحه' : 'تمام‌صفحه'}
                  aria-pressed={isFullscreen}
                >
                  {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                </button>

                {!settings.zenMode && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSidebarOpen((v) => !v);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line bg-surface px-2 py-1 font-medium text-ink-secondary transition-colors hover:border-line-strong hover:text-ink"
                    title={sidebarOpen ? 'مخفی کردن پنل‌ها (Alt+S)' : 'نمایش پنل‌ها (Alt+S)'}
                  >
                    {sidebarOpen ? (
                      <PanelLeftClose className="h-3.5 w-3.5" />
                    ) : (
                      <>
                        <PanelLeftOpen className="h-3.5 w-3.5" />
                        <span>پنل‌ها</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>

            {/* Crisp Unbroken RTL/LTR Typing Canvas (supports standard wrap, relaxed spacing, and single-line Tape Mode) */}
            <div
              dir={activeLang === 'fa' ? 'rtl' : 'ltr'}
              className={`relative mx-auto cursor-text select-none ${
                settings.tapeMode
                  ? 'max-w-full overflow-x-auto whitespace-nowrap py-6'
                  : 'min-h-[96px] max-w-4xl sm:min-h-[112px]'
              } ${settings.relaxedSpacing ? 'leading-[2.45] tracking-wide' : 'leading-[2.1] tracking-normal'} ${
                settings.fontChoice === 'system' ? 'font-system-ui' : ''
              } ${
                mode === 'code'
                  ? 'font-mono text-[15px] sm:text-base'
                  : activeLang === 'fa'
                    ? settings.textSize === 'xl'
                      ? 'font-persian text-[1.65rem] sm:text-[1.85rem]'
                      : settings.textSize === 'lg'
                        ? 'font-persian text-[1.4rem] sm:text-[1.55rem]'
                        : 'font-persian text-[1.2rem] sm:text-[1.35rem]'
                    : settings.textSize === 'xl'
                      ? 'font-latin text-[1.6rem] sm:text-[1.8rem]'
                      : settings.textSize === 'lg'
                        ? 'font-latin text-[1.35rem] sm:text-[1.5rem]'
                        : 'font-latin text-[1.15rem] sm:text-[1.25rem]'
              }`}
            >
              {wordTokens.map((token, wIdx) => {
                const tokenEnd = token.startIdx + token.text.length;
                const isActiveWindow =
                  cursor >= token.startIdx - 28 && cursor <= tokenEnd + 36;
                const dimWord = Boolean(settings.focusLineOnly && startedAt && !isActiveWindow);
                const tokenChars = Array.from(token.text);
                const runs = splitTokenIntoBidiRuns(
                  token.text,
                  activeLang === 'fa' ? 'rtl' : 'ltr'
                );
                return (
                <React.Fragment key={`${token.startIdx}-${wIdx}`}>
                  <span
                    className={`inline-block whitespace-nowrap transition-opacity duration-200 ${
                      dimWord ? 'opacity-25' : 'opacity-100'
                    }`}
                  >
                    {runs.map((run, rIdx) => {
                      const runIsRtl = run.dir === 'rtl';
                      const runChars = Array.from(run.text);
                      return (
                        <span
                          key={rIdx}
                          dir={run.dir}
                          style={{ unicodeBidi: 'isolate' }}
                          className={
                            run.dir === 'ltr' && activeLang === 'fa'
                              ? 'inline-block whitespace-nowrap'
                              : 'inline'
                          }
                        >
                          {runChars.map((ch, charOffset) => {
                            const localIdx = run.startIdx + charOffset;
                            const idx = token.startIdx + localIdx;
                            const isCurrent = idx === cursor;
                            const isTyped = idx < cursor;
                            const isErr = isTyped && errorFlags[idx];
                            const isZwnj = ch === '\u200c';

                            const shaped =
                              activeLang === 'fa'
                                ? getShapedPersianChar(tokenChars, localIdx)
                                : ch;

                            if (isZwnj) {
                              return (
                                <span
                                  key={idx}
                                  className={`relative inline-flex items-center justify-center rounded px-0.5 align-middle text-[10px] font-bold transition-colors ${
                                    isErr
                                      ? 'bg-err-soft text-err'
                                      : isTyped
                                        ? 'bg-ok-soft text-ok'
                                        : 'bg-surface-muted text-ink-muted'
                                  }`}
                                  title="نیم‌فاصله (Shift + Space)"
                                >
                                  {isCurrent && (
                                    <span
                                      aria-hidden="true"
                                      className={`typing-caret pointer-events-none absolute -bottom-1 h-[3px] w-full rounded-full bg-accent ${
                                        runIsRtl ? 'right-0' : 'left-0'
                                      }`}
                                    />
                                  )}
                                  ·
                                </span>
                              );
                            }

                            return (
                              <span
                                key={idx}
                                className={`relative inline transition-colors duration-75 ${
                                  isErr
                                    ? 'rounded-sm bg-err-soft text-err underline decoration-err/70 decoration-2 underline-offset-4'
                                    : isTyped
                                      ? settings.fadeTypedWords
                                        ? 'text-ink/35'
                                        : 'text-ink'
                                      : 'text-ink-muted/65'
                                }`}
                              >
                                {isCurrent && (
                                  <span
                                    aria-hidden="true"
                                    className={`typing-caret pointer-events-none absolute ${
                                      settings.caretStyle === 'bar'
                                        ? `top-1 bottom-1 w-[2.5px] rounded-full bg-accent ${
                                            runIsRtl ? '-right-0.5' : '-left-0.5'
                                          }`
                                        : settings.caretStyle === 'block'
                                          ? 'inset-0 rounded-sm bg-accent/25'
                                          : `-bottom-0.5 h-[3px] w-full rounded-full bg-accent ${
                                              runIsRtl ? 'right-0' : 'left-0'
                                            }`
                                    }`}
                                  />
                                )}
                                {shaped}
                              </span>
                            );
                          })}
                        </span>
                      );
                    })}
                  </span>

                  {token.hasTrailingSpace && (
                    <span
                      className={`relative inline-block w-[0.42em] text-center align-baseline ${
                        cursor === token.spaceIdx
                          ? 'text-accent'
                          : token.spaceIdx < cursor && errorFlags[token.spaceIdx]
                            ? 'rounded-sm bg-err-soft text-err'
                            : ''
                      }`}
                    >
                      {cursor === token.spaceIdx && (
                        <span
                          aria-hidden="true"
                          className={`typing-caret pointer-events-none absolute ${
                            settings.caretStyle === 'bar'
                              ? 'top-1 bottom-1 left-1/2 w-[2.5px] -translate-x-1/2 rounded-full bg-accent'
                              : settings.caretStyle === 'block'
                                ? 'inset-0 rounded-sm bg-accent/25'
                                : '-bottom-0.5 left-0 h-[3px] w-full rounded-full bg-accent'
                          }`}
                        />
                      )}
                      {token.spaceIdx < cursor && errorFlags[token.spaceIdx] ? '␣' : ' '}
                    </span>
                  )}
                </React.Fragment>
                );
              })}
            </div>

            {/* Slim bottom progress rail + optional live ghost pace */}
            <div className="mt-5 flex flex-col gap-2">
              <div
                className={`relative h-1.5 w-full overflow-hidden rounded-full bg-surface-muted transition-shadow duration-300 ${
                  startedAt && liveAccuracy >= 96 && cleanCharStreak >= 12 ? 'rhythm-flow-glow' : ''
                }`}
              >
                <div
                  className={`h-full rounded-full transition-transform duration-150 ease-out ${
                    startedAt && liveAccuracy >= 96 && cleanCharStreak >= 12 ? 'bg-ok' : 'bg-accent'
                  }`}
                  style={{
                    transform: `scaleX(${Math.max(0, Math.min(1, progressPct / 100))})`,
                    transformOrigin: activeLang === 'fa' ? 'right' : 'left',
                  }}
                />
                {settings.liveGhostEnabled && startedAt && targetText.length > 0 && (() => {
                  const bestWpm = sessions
                    .filter((s) => s.lang === activeLang)
                    .reduce((m, s) => Math.max(m, s.wpm), 0);
                  if (bestWpm <= 0) return null;
                  const ghostPct = Math.min(
                    100,
                    (((bestWpm * 5) / 60) * elapsedSec / Math.max(1, targetText.length)) * 100
                  );
                  return (
                    <span
                      aria-hidden="true"
                      title={`سایه بهترین رکورد (${bestWpm} WPM)`}
                      className="absolute top-0 bottom-0 w-1 rounded-full bg-warn"
                      style={{
                        [activeLang === 'fa' ? 'right' : 'left']: `${ghostPct}%`,
                      }}
                    />
                  );
                })()}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted">
                <span>
                  {!startedAt
                    ? mode === 'bilingual'
                      ? `تغییر زبان: ${getSwitchLanguageShortcut(hardware.os)} · Tab متن جدید`
                      : `شروع خودکار با اولین کلید · Tab متن جدید${
                          targetText.length > 0
                            ? ` · ریسک متن: ${predictTextRiskScore(targetText, activeLang, keyStats)}%`
                            : ''
                        }`
                    : `پیشرفت: ${Math.round(progressPct)}٪`}
                </span>
                {targetInstruction && (
                  <span
                    dir={targetInstruction.code === 'Enter' ? 'ltr' : activeLang === 'fa' ? 'rtl' : 'ltr'}
                    style={{ unicodeBidi: 'isolate' }}
                    className="font-mono-num text-ink-secondary"
                  >
                    {targetInstruction.displayLabel}
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Compact Virtual Keyboard (hidden in Zen Mode for pure focus) */}
        {!completedSession && !settings.zenMode && settings.showKeyboard && (
          <VirtualKeyboard
            layoutId={activeLayoutId}
            practiceLang={activeLang}
            formFactor={settings.formFactor}
            theme={settings.theme}
            overrides={activeOverrides}
            target={targetInstruction}
            lookaheadTarget={lookaheadInstruction}
            pressedCodes={pressedCodes}
            errorCode={errorCode}
            shiftActive={shiftActive}
            showDualLegends={settings.showDualLegends}
            showHeatmap={settings.showHeatmapOnKeyboard}
            blindFadeMode={settings.blindFadeMode}
            keyStats={keyStats}
            compact={true}
            colorblindSafe={settings.colorblindSafe}
          />
        )}

        {/* Centered & Enlarged Finger Movement Guide */}
        {!completedSession && !settings.zenMode && settings.showHands && (
          <HandGuide
            target={targetInstruction}
            lookaheadTarget={lookaheadInstruction}
            theme={settings.theme}
            practiceLang={activeLang}
            colorblindSafe={settings.colorblindSafe}
            splitHands={settings.splitHands}
          />
        )}
      </div>

      {/* Left Collapsible Sidebar (in RTL): Large Centered Level/Coverage Ring & Controls */}
      {sidebarOpen && !settings.zenMode && (
        <aside
          className={`sticky top-[68px] order-3 min-w-[240px] flex-1 rounded-2xl border border-line bg-surface p-3 transition-opacity duration-300 xl:order-none xl:w-60 xl:flex-none xl:shrink-0 2xl:w-[272px] ${
            settings.autoDimSidebars && startedAt && !completedSession
              ? 'opacity-30 hover:opacity-100'
              : 'opacity-100'
          }`}
        >
          {renderLeftSidebar()}
        </aside>
      )}
    </div>
  );
};
