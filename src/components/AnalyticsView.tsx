import React, { useMemo, useState } from 'react';
import { Download, ShieldCheck, Sparkles, TrendingUp, Zap } from 'lucide-react';
import type {
  AppSettings,
  CorrectivePlan,
  KeyOverrideMap,
  PersistedData,
  PracticeLanguage,
} from '../types';
import { buildCorrectiveDrillForKeys, diagnoseWeaknesses } from '../lib/diagnosisEngine';
import {
  buildCoverageExpansionPlan,
  buildSmartAcceleratorPlan,
  computeGlobalBenchmark,
} from '../lib/benchmarkEngine';
import {
  exportProgressJson,
  exportSessionsCsv,
  getLastBackupAt,
  setLastBackupAt,
} from '../lib/storage';
import {
  computeConfusionMatrixTop,
  computeThreePointRhythm,
  estimateAccuracyGainWpm,
} from '../lib/advancedMetrics';
import {
  buildWeeklyCoachSummary,
  computeRoiActions,
  computeSelfComparison30d,
  estimateDaysToGoal,
  type RoiActionItem,
} from '../lib/typingCore';
import { ActivityRings } from './ActivityRings';
import { BidiGlyph } from './BidiText';

interface AnalyticsViewProps {
  data: PersistedData;
  settings: AppSettings;
  customOverrides: Record<PracticeLanguage, KeyOverrideMap>;
  onUpdateSettings?: (patch: Partial<AppSettings>) => void;
  onDrillKeys: (lang: PracticeLanguage, keys: string[]) => void;
  onStartCorrectivePlan: (plan: CorrectivePlan) => void;
  onOpenDetectTab: () => void;
  onClearHistory: () => void;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  data,
  settings,
  customOverrides,
  onStartCorrectivePlan,
}) => {
  const [langFilter, setLangFilter] = useState<PracticeLanguage>(settings.practiceLang);
  const [rangeFilter, setRangeFilter] = useState<'7d' | '30d' | 'all'>('all');
  const [backupTick, setBackupTick] = useState<number>(0);

  const filteredSessions = useMemo(() => {
    const now = Date.now();
    const cutoff =
      rangeFilter === '7d'
        ? now - 7 * 86_400_000
        : rangeFilter === '30d'
          ? now - 30 * 86_400_000
          : 0;
    return data.sessions.filter(
      (s) => s.lang === langFilter && (cutoff === 0 || s.timestamp >= cutoff)
    );
  }, [data.sessions, langFilter, rangeFilter]);

  const summary = useMemo(() => {
    const count = filteredSessions.length;
    if (count === 0) {
      return {
        bestWpm: 0,
        avgWpm: 0,
        avgAcc: 0,
      };
    }
    const bestWpm = Math.max(...filteredSessions.map((s) => s.wpm));
    const avgWpm = Math.round(filteredSessions.reduce((a, b) => a + b.wpm, 0) / count);
    const avgAcc = Math.round(filteredSessions.reduce((a, b) => a + b.accuracy, 0) / count);
    return {
      bestWpm,
      avgWpm,
      avgAcc,
    };
  }, [filteredSessions]);

  const layoutId =
    langFilter === 'fa' ? settings.persianLayout : settings.englishLayout;

  const benchmark = useMemo(
    () =>
      computeGlobalBenchmark(
        langFilter,
        data.sessions,
        data.keyStats,
        data.bigramStats,
        layoutId,
        customOverrides[langFilter]
      ),
    [langFilter, data.sessions, data.keyStats, data.bigramStats, layoutId, customOverrides]
  );

  const diagnosticInsights = useMemo(() => {
    const avgConsistency =
      filteredSessions.length > 0
        ? Math.round(
            filteredSessions.slice(0, 8).reduce((a, b) => a + b.consistency, 0) /
              Math.min(8, filteredSessions.length)
          )
        : undefined;
    return diagnoseWeaknesses({
      lang: langFilter,
      layoutId,
      overrides: customOverrides[langFilter],
      errorEvents: data.errorEvents,
      keyStats: data.keyStats,
      bigramStats: data.bigramStats,
      avgWpm: summary.avgWpm || 26,
      consistency: avgConsistency,
      limit: 4,
    });
  }, [
    langFilter,
    layoutId,
    customOverrides,
    data.errorEvents,
    data.keyStats,
    data.bigramStats,
    filteredSessions,
    summary.avgWpm,
  ]);

  const confusions = useMemo(
    () => computeConfusionMatrixTop(data.errorEvents, langFilter, 4),
    [data.errorEvents, langFilter]
  );
  const accGain = useMemo(
    () => estimateAccuracyGainWpm(data.sessions, langFilter),
    [data.sessions, langFilter]
  );
  const rhythm = useMemo(
    () => computeThreePointRhythm(data.sessions, langFilter),
    [data.sessions, langFilter]
  );

  const weeklySummary = useMemo(
    () => buildWeeklyCoachSummary(data.sessions, data.keyStats, data.bigramStats, langFilter),
    [data.sessions, data.keyStats, data.bigramStats, langFilter]
  );
  const selfComparison = useMemo(
    () => computeSelfComparison30d(data.sessions, langFilter),
    [data.sessions, langFilter]
  );
  const goalEta = useMemo(
    () => estimateDaysToGoal(data.sessions, langFilter),
    [data.sessions, langFilter]
  );
  const roiActions = useMemo(
    () => computeRoiActions(data.sessions, data.keyStats, data.bigramStats, langFilter),
    [data.sessions, data.keyStats, data.bigramStats, langFilter]
  );

  const showBackupReminder = useMemo(() => {
    void backupTick;
    if (data.sessions.length < 5) return false;
    const lastTs = getLastBackupAt();
    if (!lastTs) return true;
    return Date.now() - lastTs > 14 * 86_400_000;
  }, [data.sessions.length, backupTick]);

  const handleExportBackup = () => {
    exportProgressJson(data);
    setLastBackupAt(Date.now());
    setBackupTick((t) => t + 1);
  };

  const handleLaunchRoi = (action: RoiActionItem) => {
    if (action.mode === 'zwnj') {
      onStartCorrectivePlan(
        buildCorrectiveDrillForKeys(langFilter, ['\u200c'], layoutId, customOverrides[langFilter])
      );
      return;
    }
    if (action.mode === 'adaptive') {
      const weakKeyList = Object.values(data.keyStats)
        .filter((k) => k.lang === langFilter && k.attempts >= 5 && k.ewmaAccuracy < 0.92 && k.key !== ' ')
        .sort((a, b) => a.ewmaAccuracy - b.ewmaAccuracy)
        .slice(0, 4)
        .map((k) => k.key);
      if (weakKeyList.length > 0) {
        onStartCorrectivePlan(
          buildCorrectiveDrillForKeys(langFilter, weakKeyList, layoutId, customOverrides[langFilter])
        );
        return;
      }
    }
    if (diagnosticInsights[0] && (action.mode === 'bigrams' || action.mode === 'accuracy')) {
      onStartCorrectivePlan(diagnosticInsights[0].plan);
      return;
    }
    onStartCorrectivePlan(
      buildSmartAcceleratorPlan(langFilter, data.keyStats, data.bigramStats, benchmark)
    );
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Compact Controls Row (no title) */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-xl bg-surface-muted p-1">
            <button
              type="button"
              onClick={() => setLangFilter('fa')}
              className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-semibold ${
                langFilter === 'fa' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted'
              }`}
            >
              فارسی
            </button>
            <button
              type="button"
              onClick={() => setLangFilter('en')}
              className={`cursor-pointer rounded-lg px-3 py-1 text-xs font-semibold font-latin ${
                langFilter === 'en' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted'
              }`}
            >
              English
            </button>
          </div>

          <div className="flex items-center rounded-xl bg-surface-muted p-1">
            {(
              [
                { id: '7d', label: '۷ روز' },
                { id: '30d', label: '۳۰ روز' },
                { id: 'all', label: 'همه' },
              ] as const
            ).map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setRangeFilter(r.id)}
                className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-medium ${
                  rangeFilter === r.id ? 'bg-surface text-ink shadow-xs font-semibold' : 'text-ink-muted'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1 text-xs">
          <button
            type="button"
            onClick={() => exportSessionsCsv(data)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 font-medium text-ink-muted hover:bg-surface-muted hover:text-ink"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={handleExportBackup}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 font-medium text-ink-muted hover:bg-surface-muted hover:text-ink"
          >
            <Download className="h-3.5 w-3.5" />
            پشتیبان
          </button>
        </div>
      </div>

      {/* Serene Hero Overview: 1 Multi-Layer Ring + Key Numbers + Single CTA */}
      <div className="flex flex-wrap items-center justify-between gap-6 rounded-2xl border border-line bg-surface p-6">
        <ActivityRings
          size={212}
          strokeWidth={11}
          centerValue={benchmark.hasData ? `${benchmark.percentile}%` : '—'}
          centerLabel={benchmark.hasData ? benchmark.tierFa : 'شروع'}
          rings={[
            {
              label: 'سرعت',
              value: benchmark.currentWpm,
              secondaryValue: benchmark.potential.potentialWpm,
              max: Math.max(
                60,
                Math.ceil(
                  Math.max(benchmark.potential.potentialWpm, benchmark.currentWpm, 40) / 20
                ) * 20
              ),
              displayValue: `${benchmark.currentWpm}/${benchmark.potential.potentialWpm}`,
              tone: 'accent',
            },
            {
              label: 'سطح',
              isPrimary: true,
              value: benchmark.percentile,
              secondaryValue: benchmark.speedPercentile,
              max: 100,
              displayValue: `${benchmark.percentile}/${benchmark.speedPercentile}%`,
              tone:
                benchmark.percentile >= 70
                  ? 'ok'
                  : benchmark.percentile >= 40
                    ? 'warn'
                    : 'err',
            },
            {
              label: 'کلیدها',
              value: benchmark.coverage.masteredOverallPct,
              secondaryValue: benchmark.coverage.overallPct,
              max: 100,
              displayValue: `${benchmark.coverage.masteredOverallPct}/${benchmark.coverage.overallPct}%`,
              tone: benchmark.coverage.overallPct >= 75 ? 'ok' : 'warn',
            },
          ]}
        />

        <div className="flex min-w-[240px] flex-1 flex-col gap-4">
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <div className="text-xs text-ink-muted">میانگین سرعت</div>
              <div className="mt-1 font-mono-num text-2xl font-extrabold text-ink">
                {summary.avgWpm}
              </div>
            </div>
            <div>
              <div className="text-xs text-ink-muted">بهترین رکورد</div>
              <div className="mt-1 font-mono-num text-2xl font-extrabold text-accent">
                {summary.bestWpm}
              </div>
            </div>
            <div>
              <div className="text-xs text-ink-muted">میانگین دقت</div>
              <div className="mt-1 font-mono-num text-2xl font-extrabold text-ok">
                {summary.avgAcc}%
              </div>
            </div>
            <div>
              <div className="text-xs text-ink-muted">زنجیره روزانه</div>
              <div className="mt-1 font-mono-num text-2xl font-extrabold text-ink">
                {data.streakDays}
                <span className="mr-1 text-xs font-normal text-ink-muted">روز</span>
              </div>
            </div>
          </div>

          {benchmark.breadthCapNoteFa && (
            <p className="text-xs font-medium leading-6 text-warn">
              {benchmark.breadthCapNoteFa}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
            <button
              type="button"
              onClick={() => {
                if (benchmark.potential.recommendedActionType === 'coverage') {
                  onStartCorrectivePlan(
                    buildCoverageExpansionPlan(
                      langFilter,
                      benchmark.coverage,
                      layoutId,
                      customOverrides[langFilter]
                    )
                  );
                } else {
                  onStartCorrectivePlan(
                    buildSmartAcceleratorPlan(
                      langFilter,
                      data.keyStats,
                      data.bigramStats,
                      benchmark
                    )
                  );
                }
              }}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover"
            >
              <Zap className="h-4 w-4" />
              {benchmark.potential.topActionTitleFa}
            </button>
          </div>
        </div>
      </div>

      {/* 2-Column Calm Split: Root Cause & Keyboard Coverage */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-line bg-surface p-5 lg:col-span-6">
          <h3 className="text-base font-bold text-ink">گلوگاه اصلی</h3>
          <p className="mt-2 text-sm leading-6 text-ink-secondary">
            {diagnosticInsights[0]?.guidanceFa ?? benchmark.potential.bottleneckFa}
          </p>
          {diagnosticInsights[0] && (
            <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-3 text-xs">
              <span className="font-semibold text-ok">{diagnosticInsights[0].titleFa}</span>
              <button
                type="button"
                onClick={() => onStartCorrectivePlan(diagnosticInsights[0].plan)}
                className="cursor-pointer font-bold text-accent underline"
              >
                شروع تمرین
              </button>
            </div>
          )}
          {benchmark.potential.strengthsFa.length > 0 && (
            <div className="mt-4 border-t border-line pt-3 text-xs text-ink-muted">
              نقاط قوت:{' '}
              <span className="text-ink-secondary">
                {benchmark.potential.strengthsFa.join(' · ')}
              </span>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-line bg-surface p-5 lg:col-span-6">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-base font-bold text-ink">پوشش کاراکترها</h3>
            <span className="font-mono-num text-sm font-bold text-accent">
              {benchmark.coverage.overallPct}%
            </span>
          </div>
          <div className="flex flex-col gap-3">
            {benchmark.coverage.categories.map((cat) => (
              <div key={cat.id} className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-ink">{cat.labelFa}</span>
                  <span className="font-mono-num text-ink-muted">{cat.pct}%</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                  <div
                    className={`h-full rounded-full origin-right transition-transform duration-300 ${
                      cat.pct >= 80 ? 'bg-ok' : cat.pct >= 45 ? 'bg-accent' : 'bg-warn'
                    }`}
                    style={{ transform: `scaleX(${cat.pct / 100})` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Compact Insights: Confusion Matrix, Error->WPM Gain & 3-Point Rhythm */}
      {(confusions.length > 0 || accGain || rhythm) && (
        <div className="grid grid-cols-1 gap-4 rounded-2xl border border-line bg-surface p-5 md:grid-cols-3">
          <div className="flex flex-col gap-2">
            <h3 className="text-xs font-bold text-ink">جفت‌خطای پرتکرار</h3>
            {confusions.length > 0 ? (
              <div className="flex flex-wrap gap-1.5 text-xs">
                {confusions.map((c) => (
                  <span
                    key={`${c.expected}-${c.typed}`}
                    className="inline-flex items-center gap-1 rounded-lg bg-surface-muted px-2 py-1 font-medium text-ink"
                  >
                    <span className="font-bold text-ok">
                      <BidiGlyph char={c.expected} lang={langFilter} />
                    </span>
                    <span className="text-ink-muted">←</span>
                    <span className="font-bold text-err">
                      <BidiGlyph char={c.typed} lang={langFilter} />
                    </span>
                    <span className="font-mono-num text-[10px] text-ink-muted">({c.count})</span>
                  </span>
                ))}
              </div>
            ) : (
              <span className="text-xs text-ink-muted">خطای پرتکراری ثبت نشده.</span>
            )}
          </div>

          <div className="flex flex-col gap-1.5 border-t border-line pt-3 md:border-t-0 md:border-r md:pt-0 md:pr-4">
            <h3 className="text-xs font-bold text-ink">اثر دقت بر سرعت</h3>
            {accGain ? (
              <p className="text-xs leading-6 text-ink-secondary">
                {accGain.gainWpm > 0 ? (
                  <>
                    رساندن دقت از <strong className="font-mono-num text-ink">{accGain.avgAcc}%</strong> به ۹۸٪، حدود{' '}
                    <strong className="font-mono-num text-ok">+{accGain.gainWpm} WPM</strong> به سرعت واقعی اضافه می‌کند.
                  </>
                ) : (
                  <span className="font-medium text-ok">دقت عالی؛ تمرکز را روی ریتم و سرعت بگذار.</span>
                )}
              </p>
            ) : (
              <span className="text-xs text-ink-muted">نیاز به حداقل یک جلسه.</span>
            )}
          </div>

          <div className="flex flex-col gap-2 border-t border-line pt-3 md:border-t-0 md:border-r md:pt-0 md:pr-4">
            <h3 className="text-xs font-bold text-ink">روند ریتم در یک جلسه</h3>
            {rhythm ? (
              <div className="flex items-center justify-between gap-2 text-center text-xs">
                <div className="flex-1 rounded-lg bg-surface-muted/60 px-2 py-1.5">
                  <div className="font-mono-num font-bold text-ink">{rhythm.start}</div>
                  <div className="text-[10px] text-ink-muted">آغاز</div>
                </div>
                <div className="flex-1 rounded-lg bg-accent-soft px-2 py-1.5">
                  <div className="font-mono-num font-bold text-accent">{rhythm.mid}</div>
                  <div className="text-[10px] text-ink-muted">میانه</div>
                </div>
                <div className="flex-1 rounded-lg bg-surface-muted/60 px-2 py-1.5">
                  <div
                    className={`font-mono-num font-bold ${
                      rhythm.end >= rhythm.start ? 'text-ok' : 'text-warn'
                    }`}
                  >
                    {rhythm.end}
                  </div>
                  <div className="text-[10px] text-ink-muted">پایان</div>
                </div>
              </div>
            ) : (
              <span className="text-xs text-ink-muted">با جلسات کمی طولانی‌تر محاسبه می‌شود.</span>
            )}
          </div>
        </div>
      )}

      {/* Compact Coach Intelligence Strip: Weekly Summary, 30-day Comparison, Goal ETA & ROI Actions */}
      {(weeklySummary || selfComparison || goalEta || roiActions.length > 0) && (
        <div className="grid grid-cols-1 gap-4 rounded-2xl border border-line bg-surface p-5 lg:grid-cols-12">
          <div className="flex flex-col gap-2 lg:col-span-5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-ink">
              <Sparkles className="h-3.5 w-3.5 text-accent" />
              <span>جمع‌بندی مربی</span>
            </div>
            {weeklySummary ? (
              <div className="flex flex-col gap-1.5 text-xs leading-6 text-ink-secondary">
                <p>{weeklySummary.biggestWinFa}</p>
                <p>{weeklySummary.habitToPolishFa}</p>
                <p className="font-medium text-ink">{weeklySummary.nextGoalFa}</p>
              </div>
            ) : (
              <p className="text-xs leading-6 text-ink-muted">
                با ثبت چند جلسه در این هفته، جمع‌بندی هفتگی مربی نمایش داده می‌شود.
              </p>
            )}
          </div>

          <div className="flex flex-col gap-2 border-t border-line pt-3 lg:col-span-3 lg:border-t-0 lg:border-r lg:pt-0 lg:pr-4">
            <div className="flex items-center gap-1.5 text-xs font-bold text-ink">
              <TrendingUp className="h-3.5 w-3.5 text-ok" />
              <span>پیشرفت شخصی</span>
            </div>
            {selfComparison ? (
              <div className="flex flex-col gap-1 text-xs">
                <span className="text-[11px] text-ink-muted">{selfComparison.labelFa}</span>
                <div dir="ltr" style={{ unicodeBidi: 'isolate' }} className="flex items-baseline gap-2 font-mono-num">
                  <span className="text-ink-muted">{selfComparison.pastAvgWpm}</span>
                  <span className="text-ink-muted">→</span>
                  <span className="text-base font-extrabold text-ink">{selfComparison.nowAvgWpm}</span>
                  <span className={`text-[11px] font-bold ${selfComparison.wpmDelta >= 0 ? 'text-ok' : 'text-warn'}`}>
                    {selfComparison.wpmDelta >= 0 ? `+${selfComparison.wpmDelta}` : selfComparison.wpmDelta} WPM
                  </span>
                </div>
                <span className="text-[11px] text-ink-muted">
                  تغییر دقت:{' '}
                  <span dir="ltr" style={{ unicodeBidi: 'isolate' }} className={`font-mono-num font-semibold ${selfComparison.accDelta >= 0 ? 'text-ok' : 'text-warn'}`}>
                    {selfComparison.accDelta >= 0 ? `+${selfComparison.accDelta}%` : `${selfComparison.accDelta}%`}
                  </span>
                </span>
              </div>
            ) : (
              <span className="text-xs text-ink-muted">با ۴ جلسه مقایسه ۳۰ روزه فعال می‌شود.</span>
            )}
            {goalEta && (
              <p className="mt-1 border-t border-line pt-2 text-[11px] leading-5 text-ink-secondary">
                {goalEta.summaryFa}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-2 border-t border-line pt-3 lg:col-span-4 lg:border-t-0 lg:border-r lg:pt-0 lg:pr-4">
            <div className="text-xs font-bold text-ink">پربازده‌ترین قدم بعدی</div>
            {roiActions.length > 0 ? (
              <div className="flex flex-col gap-2">
                {roiActions.map((act) => (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() => handleLaunchRoi(act)}
                    className="group flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-line bg-surface-muted/50 px-3 py-2 text-right transition-colors hover:border-accent/50 hover:bg-accent-soft"
                  >
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <span className="truncate text-xs font-semibold text-ink group-hover:text-accent">
                        {act.titleFa}
                      </span>
                      <span className="line-clamp-1 text-[11px] text-ink-muted">
                        {act.reasonFa}
                      </span>
                    </div>
                    <span dir="ltr" style={{ unicodeBidi: 'isolate' }} className="shrink-0 rounded-lg bg-ok-soft px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-ok">
                      +{act.estimatedWpmGain}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <span className="text-xs text-ink-muted">در حال حاضر گلوگاه فوری دیده نمی‌شود.</span>
            )}
          </div>
        </div>
      )}

      {/* Gentle 14-day backup nudge + quiet local-only privacy notice */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-ink-muted">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 text-ok" />
          داده‌ها فقط روی دستگاه شما ذخیره می‌شوند و نسخه پشتیبان محلی آماده است.
        </span>
        {showBackupReminder && (
          <button
            type="button"
            onClick={handleExportBackup}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-warn/40 bg-warn-soft px-2.5 py-1 font-semibold text-warn transition-colors hover:brightness-95"
          >
            <Download className="h-3 w-3" />
            یادآوری پشتیبان‌گیری (۱۴ روزه)
          </button>
        )}
      </div>
    </div>
  );
};
