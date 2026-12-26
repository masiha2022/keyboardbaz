import React from 'react';
import { ArrowLeft, Target, Compass } from 'lucide-react';
import type { CorrectivePlan, DiagnosticInsight } from '../types';

interface DiagnosticCoachPanelProps {
  insights: DiagnosticInsight[];
  title?: string;
  subtitle?: string;
  onStartPlan: (plan: CorrectivePlan) => void;
  onOpenDetectTab?: () => void;
  compact?: boolean;
}

const SEVERITY_LABEL: Record<DiagnosticInsight['severity'], { text: string; color: string; bg: string }> = {
  high: { text: 'اولویت بالا', color: 'text-err', bg: 'bg-err-soft' },
  medium: { text: 'نیازمند توجه', color: 'text-warn', bg: 'bg-warn-soft' },
  low: { text: 'پیشنهاد بهبود', color: 'text-accent', bg: 'bg-accent-soft' },
};

export const DiagnosticCoachPanel: React.FC<DiagnosticCoachPanelProps> = ({
  insights,
  title = 'ریشه‌یابی خطاها و تمرین اصلاحی',
  subtitle,
  onStartPlan,
  onOpenDetectTab,
  compact = false,
}) => {
  if (insights.length === 0) return null;

  return (
    <section
      className={`rounded-2xl border border-line bg-surface ${
        compact ? 'p-4 sm:p-5' : 'p-5 sm:p-6'
      }`}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
        <div>
          <h2 className="text-lg font-bold text-ink">{title}</h2>
          {subtitle && (
            <p className="mt-0.5 text-sm text-ink-secondary">{subtitle}</p>
          )}
        </div>
        <span className="rounded-lg bg-surface-muted px-2.5 py-1 font-mono-num text-xs font-semibold text-ink-secondary">
          {insights.length} یافته
        </span>
      </div>

      <div className={`grid grid-cols-1 gap-4 ${insights.length > 1 && !compact ? 'lg:grid-cols-2' : ''}`}>
        {insights.map((ins) => {
          const sev = SEVERITY_LABEL[ins.severity];
          return (
            <div
              key={ins.id}
              className="flex flex-col justify-between gap-4 rounded-xl border border-line bg-surface-muted/35 p-4"
            >
              <div className="flex flex-col gap-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className={`rounded-md px-2 py-0.5 font-bold ${sev.bg} ${sev.color}`}>
                    {sev.text}
                  </span>
                  <span className="font-mono-num font-medium text-ink-muted">{ins.evidenceFa}</span>
                </div>

                <h3 className="text-base font-bold text-ink">{ins.titleFa}</h3>

                <div className="rounded-lg bg-surface px-3.5 py-2.5 text-sm leading-6 text-ink-secondary">
                  <strong className="font-bold text-ink">علت: </strong>
                  {ins.rootCauseFa}
                </div>

                <div className="rounded-lg bg-ok-soft/55 px-3.5 py-2.5 text-sm leading-6 text-ink-secondary">
                  <strong className="font-bold text-ok">راه‌حل: </strong>
                  {ins.guidanceFa}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                <div className="text-xs font-medium text-ink-secondary">
                  هدف:{' '}
                  <span className="font-mono-num font-bold text-ink">
                    {ins.plan.targetAccuracy}%
                  </span>{' '}
                  دقت ·{' '}
                  <span className="font-mono-num font-bold text-ink">
                    {ins.plan.targetWpm} WPM
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {ins.plan.isLayoutFix && onOpenDetectTab && (
                    <button
                      type="button"
                      onClick={onOpenDetectTab}
                      className="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-lg border border-line bg-surface px-3 py-2 text-xs font-semibold text-ink transition-colors hover:border-line-strong"
                    >
                      <Compass className="h-3.5 w-3.5 text-accent" />
                      کالیبراسیون
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onStartPlan(ins.plan)}
                    className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-accent-hover"
                  >
                    <Target className="h-3.5 w-3.5" />
                    شروع تمرین
                    <ArrowLeft className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
