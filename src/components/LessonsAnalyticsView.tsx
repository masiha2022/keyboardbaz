import React, { Suspense, lazy, useEffect, useRef } from 'react';
import type {
  AppSettings,
  CorrectivePlan,
  KeyOverrideMap,
  LessonDef,
  PersistedData,
  PracticeLanguage,
  PracticeMode,
} from '../types';

const LessonsView = lazy(() =>
  import('./LessonsView').then((m) => ({ default: m.LessonsView }))
);
const AnalyticsView = lazy(() =>
  import('./AnalyticsView').then((m) => ({ default: m.AnalyticsView }))
);

export type ProgressSubTab = 'lessons' | 'analytics';

interface LessonsAnalyticsViewProps {
  data: PersistedData;
  settings: AppSettings;
  customOverrides: Record<PracticeLanguage, KeyOverrideMap>;
  preferredSubTab?: { tab: ProgressSubTab; seq: number } | null;
  onUpdateSettings?: (patch: Partial<AppSettings>) => void;
  onStartLesson: (lesson: LessonDef) => void;
  onOpenBeginnerGuide: (lang: PracticeLanguage) => void;
  onStartPlacement?: (lang: PracticeLanguage) => void;
  onLaunchMode?: (mode: PracticeMode, lang: PracticeLanguage) => void;
  onDrillKeys: (lang: PracticeLanguage, keys: string[]) => void;
  onStartCorrectivePlan: (plan: CorrectivePlan) => void;
  onOpenDetectTab: () => void;
  onClearHistory: () => void;
}

export const LessonsAnalyticsView: React.FC<LessonsAnalyticsViewProps> = ({
  data,
  settings,
  customOverrides,
  preferredSubTab,
  onUpdateSettings,
  onStartLesson,
  onOpenBeginnerGuide,
  onStartPlacement,
  onLaunchMode,
  onDrillKeys,
  onStartCorrectivePlan,
  onOpenDetectTab,
  onClearHistory,
}) => {
  const analyticsRef = useRef<HTMLElement>(null);
  const lessonsRef = useRef<HTMLElement>(null);

  const scrollToSection = (section: ProgressSubTab) => {
    const target = section === 'lessons' ? lessonsRef.current : analyticsRef.current;
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  useEffect(() => {
    if (!preferredSubTab) return;
    const timer = window.setTimeout(() => {
      scrollToSection(preferredSubTab.tab);
    }, 120);
    return () => window.clearTimeout(timer);
  }, [preferredSubTab?.seq, preferredSubTab?.tab]);

  return (
    <div className="flex flex-col gap-7">
      {/* Section 1: Titleless Performance Analytics (Top) */}
      <section ref={analyticsRef} id="analytics-section" className="scroll-mt-20">
        <Suspense
          fallback={
            <div className="flex min-h-[180px] items-center justify-center text-xs text-ink-muted">
              در حال بارگذاری تحلیل…
            </div>
          }
        >
          <AnalyticsView
            data={data}
            settings={settings}
            customOverrides={customOverrides}
            onUpdateSettings={onUpdateSettings}
            onDrillKeys={onDrillKeys}
            onStartCorrectivePlan={onStartCorrectivePlan}
            onOpenDetectTab={onOpenDetectTab}
            onClearHistory={onClearHistory}
          />
        </Suspense>
      </section>

      {/* Section 2: Lessons (Title & Beginner bar directly above minimal lessons list) */}
      <section
        ref={lessonsRef}
        id="lessons-section"
        className="scroll-mt-20 border-t border-line pt-7"
      >
        <Suspense
          fallback={
            <div className="flex min-h-[180px] items-center justify-center text-xs text-ink-muted">
              در حال بارگذاری دوره‌ها…
            </div>
          }
        >
          <LessonsView
            initialLang={settings.practiceLang}
            lessonProgress={data.lessonProgress}
            careerTrack={settings.careerTrack}
            onStartLesson={onStartLesson}
            onOpenBeginnerGuide={onOpenBeginnerGuide}
            onStartPlacement={onStartPlacement}
            onLaunchMode={onLaunchMode}
          />
        </Suspense>
      </section>
    </div>
  );
};
