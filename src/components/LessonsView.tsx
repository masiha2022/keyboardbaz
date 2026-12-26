import React, { useMemo, useState } from 'react';
import { ArrowLeft, Calendar, ChevronDown, ChevronUp, Code2, Compass, Hash, Zap } from 'lucide-react';
import { LESSONS } from '../data/lessons';
import { getSevenDayRoadmap } from '../lib/intelligenceEngine';
import type {
  CareerTrack,
  LessonDef,
  LessonProgress,
  PracticeLanguage,
  PracticeMode,
} from '../types';

interface LessonsViewProps {
  initialLang: PracticeLanguage;
  lessonProgress: Record<string, LessonProgress>;
  careerTrack?: CareerTrack;
  onStartLesson: (lesson: LessonDef) => void;
  onOpenBeginnerGuide: (lang: PracticeLanguage) => void;
  onStartPlacement?: (lang: PracticeLanguage) => void;
  onLaunchMode?: (mode: PracticeMode, lang: PracticeLanguage) => void;
}

const SKILL_TREE_TIERS: LessonDef['tier'][] = [
  'شروع از صفر',
  'مقدماتی',
  'میانی',
  'پیشرفته',
  'تخصصی',
];

export const LessonsView: React.FC<LessonsViewProps> = ({
  initialLang,
  lessonProgress,
  careerTrack = 'general',
  onStartLesson,
  onOpenBeginnerGuide,
  onStartPlacement,
  onLaunchMode,
}) => {
  const [lang, setLang] = useState<PracticeLanguage>(initialLang);
  const [tierFilter, setTierFilter] = useState<'همه' | LessonDef['tier']>('همه');
  const [roadmapOpen, setRoadmapOpen] = useState(false);

  const filtered = useMemo(
    () =>
      LESSONS.filter(
        (l) => l.lang === lang && (tierFilter === 'همه' || l.tier === tierFilter)
      ),
    [lang, tierFilter]
  );

  const langLessons = useMemo(() => LESSONS.filter((l) => l.lang === lang), [lang]);
  const completedCount = langLessons.filter((l) => (lessonProgress[l.id]?.stars ?? 0) >= 1).length;
  const totalStars = langLessons.reduce((acc, l) => acc + (lessonProgress[l.id]?.stars ?? 0), 0);
  const maxStars = langLessons.length * 3;
  const pct = langLessons.length > 0 ? Math.round((completedCount / langLessons.length) * 100) : 0;

  const roadmapDays = useMemo(
    () => getSevenDayRoadmap(careerTrack, lang),
    [careerTrack, lang]
  );

  const tierStats = useMemo(
    () =>
      SKILL_TREE_TIERS.map((tier) => {
        const items = langLessons.filter((l) => l.tier === tier);
        const done = items.filter((l) => (lessonProgress[l.id]?.stars ?? 0) >= 1).length;
        return { tier, done, total: items.length };
      }),
    [langLessons, lessonProgress]
  );

  return (
    <div className="flex flex-col gap-4">
      {/* Top Header: Title + Compact Progress */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
        <h1 className="text-2xl font-bold tracking-tight text-ink">
          دوره‌های تایپ
        </h1>

        <div className="flex items-center gap-5 text-xs">
          <div className="flex items-baseline gap-1.5">
            <span className="font-mono-num text-base font-bold text-ink">
              {completedCount}/{langLessons.length}
            </span>
            <span className="text-ink-muted">درس ({pct}٪)</span>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="font-mono-num text-base font-bold text-warn">
              {totalStars}/{maxStars}
            </span>
            <span className="text-ink-muted">ستاره</span>
          </div>
        </div>
      </div>

      {/* Beginner Starter Bar */}
      <div className="flex flex-col gap-2.5 rounded-2xl border border-accent/30 bg-accent-soft px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <span className="text-sm font-semibold text-ink">
          تازه‌کارید یا سطح خود را نمی‌دانید؟
        </span>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenBeginnerGuide(lang)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-accent-hover"
          >
            <Compass className="h-3.5 w-3.5" />
            <span>راهنمای تعاملی</span>
          </button>
          {onStartPlacement && (
            <button
              type="button"
              onClick={() => onStartPlacement(lang)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-accent/40 bg-surface px-3 py-1.5 text-xs font-semibold text-accent hover:bg-surface-muted"
            >
              <Zap className="h-3.5 w-3.5" />
              <span>تعیین سطح (۶۰s)</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              const first = LESSONS.find((l) => l.lang === lang && l.tier === 'شروع از صفر');
              if (first) onStartLesson(first);
            }}
            className="cursor-pointer rounded-xl border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink-secondary hover:border-line-strong hover:text-ink"
          >
            اولین تمرین (۲ کلید)
          </button>
        </div>
      </div>

      {/* Unified Compact Toolbar: Language + Skill Tree Filter + Quick Launchers */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center rounded-xl bg-surface-muted p-1">
          <button
            type="button"
            onClick={() => setLang('fa')}
            className={`cursor-pointer whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              lang === 'fa' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
            }`}
          >
            فارسی ({LESSONS.filter((l) => l.lang === 'fa').length})
          </button>
          <button
            type="button"
            onClick={() => setLang('en')}
            className={`cursor-pointer whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-semibold font-latin transition-colors ${
              lang === 'en' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted hover:text-ink'
            }`}
          >
            English ({LESSONS.filter((l) => l.lang === 'en').length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setRoadmapOpen((v) => !v)}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              roadmapOpen
                ? 'border-accent/50 bg-accent-soft text-accent'
                : 'border-line bg-surface text-ink-secondary hover:border-line-strong hover:text-ink'
            }`}
          >
            <Calendar className="h-3.5 w-3.5 text-accent" />
            <span>نقشه ۷ روزه</span>
            {roadmapOpen ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>

          {onLaunchMode && (
            <>
              <button
                type="button"
                onClick={() => onLaunchMode('numpad', lang)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-ink-secondary hover:border-accent/50 hover:text-ink"
              >
                <Hash className="h-3.5 w-3.5 text-accent" />
                <span>اعداد</span>
              </button>
              <button
                type="button"
                onClick={() => onLaunchMode('code', 'en')}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-ink-secondary hover:border-accent/50 hover:text-ink"
              >
                <Code2 className="h-3.5 w-3.5 text-accent" />
                <span>کدنویسی</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Collapsible 7-Day Roadmap */}
      {roadmapOpen && (
        <div className="grid grid-cols-1 gap-2 rounded-2xl border border-line bg-surface p-3 sm:grid-cols-2 lg:grid-cols-4">
          {roadmapDays.map((d) => (
            <button
              key={d.day}
              type="button"
              onClick={() => onLaunchMode?.(d.mode, lang)}
              className="flex cursor-pointer flex-col justify-between gap-1.5 rounded-xl border border-line bg-surface-muted/40 p-2.5 text-start transition-colors hover:border-accent/50 hover:bg-accent-soft/30"
            >
              <div>
                <div className="flex items-center justify-between text-[11px] text-ink-muted">
                  <span className="font-semibold text-accent">روز {d.day}</span>
                  <span className="font-mono-num">{d.durationMin} دقیقه</span>
                </div>
                <div className="mt-0.5 text-xs font-bold text-ink">{d.titleFa}</div>
                <p className="mt-0.5 text-[11px] leading-4 text-ink-secondary">{d.focusFa}</p>
              </div>
              <span className="text-[11px] font-semibold text-accent">شروع ←</span>
            </button>
          ))}
        </div>
      )}

      {/* Compact Tier Progress Filter Strip */}
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
        {tierStats.map((st, idx) => {
          const isMastered = st.total > 0 && st.done === st.total;
          const activePct = st.total > 0 ? Math.round((st.done / st.total) * 100) : 0;
          const isSelected = tierFilter === st.tier;
          return (
            <button
              key={st.tier}
              type="button"
              onClick={() => setTierFilter(isSelected ? 'همه' : st.tier)}
              className={`flex cursor-pointer flex-col gap-1 rounded-xl border px-3 py-2 text-start transition-colors ${
                isSelected
                  ? 'border-accent bg-accent-soft/50'
                  : isMastered
                    ? 'border-ok/40 bg-ok-soft/40'
                    : 'border-line bg-surface hover:border-line-strong'
              }`}
            >
              <div className="flex items-center justify-between text-[11px]">
                <span className="truncate font-semibold text-ink">
                  {idx + 1}. {st.tier}
                </span>
                <span className={`font-mono-num font-bold ${isMastered ? 'text-ok' : 'text-ink-muted'}`}>
                  {st.done}/{st.total}
                </span>
              </div>
              <div className="h-1 w-full overflow-hidden rounded-full bg-surface-muted">
                <div
                  className={`h-full rounded-full transition-transform duration-300 origin-right ${
                    isMastered ? 'bg-ok' : 'bg-accent'
                  }`}
                  style={{ transform: `scaleX(${activePct / 100})` }}
                />
              </div>
            </button>
          );
        })}
      </div>

      {/* Minimal Unified Lessons List */}
      <div className="overflow-hidden rounded-2xl border border-line bg-surface">
        <div className="grid grid-cols-1 divide-y divide-line md:grid-cols-2 md:divide-y-0">
          {filtered.map((lesson, idx) => {
            const prog = lessonProgress[lesson.id];
            const stars = prog?.stars ?? 0;
            const hasTopBorderMd = idx >= 2;
            const hasInlineBorderMd = idx % 2 === 1;

            return (
              <button
                key={lesson.id}
                type="button"
                onClick={() => onStartLesson(lesson)}
                className={`group flex cursor-pointer items-center justify-between gap-3 px-4 py-3 text-start transition-colors hover:bg-surface-muted/60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent ${
                  hasTopBorderMd ? 'md:border-t md:border-line' : ''
                } ${hasInlineBorderMd ? 'md:border-r md:border-line' : ''}`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-surface-muted font-mono-num text-[11px] font-bold text-ink-secondary group-hover:bg-accent-soft group-hover:text-accent">
                    {String(lesson.order).padStart(2, '0')}
                  </span>
                  <div className="min-w-0">
                    <div
                      className={`truncate text-sm font-semibold text-ink group-hover:text-accent ${
                        lesson.lang === 'en' ? 'font-latin' : 'font-persian'
                      }`}
                    >
                      {lesson.titleFa}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] text-ink-muted">
                      <span>{lesson.tier}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num">{lesson.targetWpm} WPM</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`truncate max-w-[140px] text-ink-secondary ${
                          lesson.lang === 'en' ? 'font-mono' : 'font-persian'
                        }`}
                      >
                        {lesson.focusKeys
                          .slice(0, 6)
                          .map((k) => (k === '\u200c' ? 'نیم' : k))
                          .join(' ')}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2.5">
                  {prog ? (
                    <span className="hidden font-mono-num text-[11px] text-ink-muted sm:inline">
                      {prog.bestWpm} WPM
                    </span>
                  ) : null}
                  <span className="font-mono-num text-xs tracking-wider text-warn">
                    {'★'.repeat(stars)}
                    <span className="text-line-strong">{'★'.repeat(3 - stars)}</span>
                  </span>
                  <ArrowLeft className="h-3.5 w-3.5 text-ink-muted transition-transform group-hover:-translate-x-0.5 group-hover:text-accent" />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
