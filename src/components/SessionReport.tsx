import React, { useEffect, useState } from 'react';
import {
  RotateCcw,
  ArrowRight,
  Target,
  Award,
  CheckCircle2,
  Share2,
  Download,
  ChevronDown,
  ChevronUp,
  Check,
} from 'lucide-react';
import type { CorrectivePlan, DiagnosticInsight, LessonDef, SessionRecord } from '../types';
import type { SessionDelta } from '../lib/progressionEngine';
import {
  buildSmartRetryPlan,
  downloadCertificatePng,
  encodeChallengeLink,
  pickSingleVerdict,
} from '../lib/intelligenceEngine';
import { DiagnosticCoachPanel } from './DiagnosticCoachPanel';
import { BidiGlyph } from './BidiText';
import {
  estimateBackspaceCost,
  formatDurationShort,
  getVeteranCoachMessage,
} from '../lib/typingCore';
import { getSessionNote, saveSessionNote } from '../lib/storage';

interface SessionReportProps {
  session: SessionRecord;
  isPersonalBest: boolean;
  activeLesson?: LessonDef | null;
  activeCorrectivePlan?: CorrectivePlan | null;
  insights: DiagnosticInsight[];
  delta?: SessionDelta | null;
  unlockedNewKey?: string | null;
  onRetry: () => void;
  onStartBestSmartExercise?: () => void;
  onNextLesson?: () => void;
  onDrillWeakKeys: (keys: string[]) => void;
  onStartCorrectivePlan: (plan: CorrectivePlan) => void;
  onBackToLessons?: () => void;
  onOpenDetectTab?: () => void;
  challengeText?: string;
  tierFa?: string;
  percentile?: number;
  coveragePct?: number;
  potentialWpm?: number;
  bottleneckFa?: string;
  breadthCapNoteFa?: string | null;
  onExpandCoverage?: () => void;
}

export const SessionReport: React.FC<SessionReportProps> = ({
  session,
  isPersonalBest,
  activeLesson,
  activeCorrectivePlan,
  insights,
  delta,
  unlockedNewKey,
  onRetry,
  onStartBestSmartExercise,
  onNextLesson,
  onDrillWeakKeys,
  onStartCorrectivePlan,
  onBackToLessons,
  onOpenDetectTab,
  challengeText,
  tierFa,
  percentile,
  coveragePct,
  potentialWpm,
  bottleneckFa,
  breadthCapNoteFa,
  onExpandCoverage,
}) => {
  const [showDetails, setShowDetails] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [noteText, setNoteText] = useState(() => getSessionNote(session.id));
  const [noteSaved, setNoteSaved] = useState(false);

  useEffect(() => {
    setNoteText(getSessionNote(session.id));
    setNoteSaved(false);
  }, [session.id]);

  const singleVerdict = pickSingleVerdict(insights, session.accuracy);
  const backspaceCost = estimateBackspaceCost(session);
  const coachNote = getVeteranCoachMessage(session, isPersonalBest);
  const missedWords = session.missedWords ?? [];
  const samples = session.samples.length > 0
    ? session.samples
    : [{ second: 1, wpm: session.wpm, rawWpm: session.rawWpm, errors: session.errorChars }];

  const width = 680;
  const height = 190;
  const padL = 38;
  const padR = 16;
  const padT = 18;
  const padB = 28;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const maxWpm = Math.max(
    20,
    ...samples.map((s) => Math.max(s.wpm, s.rawWpm)),
    session.wpm + 10
  );
  const maxSec = Math.max(1, samples[samples.length - 1].second);

  const xOf = (sec: number) =>
    samples.length === 1
      ? padL + plotW / 2
      : padL + ((sec - samples[0].second) / Math.max(1, maxSec - samples[0].second)) * plotW;

  const yOf = (val: number) => padT + plotH - (val / maxWpm) * plotH;

  const netLine = samples.map((s, i) => `${i === 0 ? 'M' : 'L'} ${xOf(s.second)} ${yOf(s.wpm)}`).join(' ');
  const rawLine = samples.map((s, i) => `${i === 0 ? 'M' : 'L'} ${xOf(s.second)} ${yOf(s.rawWpm)}`).join(' ');
  const areaPath =
    samples.length > 1
      ? `${netLine} L ${xOf(samples[samples.length - 1].second)} ${padT + plotH} L ${xOf(samples[0].second)} ${padT + plotH} Z`
      : '';

  const yTicks = [0, 0.5, 1].map((t) => Math.round(maxWpm * t));

  const passedLesson =
    activeLesson &&
    session.wpm >= activeLesson.targetWpm &&
    session.accuracy >= activeLesson.targetAccuracy;

  const starsEarned = activeLesson
    ? session.accuracy >= activeLesson.targetAccuracy + 2 &&
      session.wpm >= activeLesson.targetWpm + 8
      ? 3
      : passedLesson
        ? 2
        : session.accuracy >= 88
          ? 1
          : 0
    : 0;

  return (
    <div
      className={`animate-soft-pop rounded-2xl border bg-surface p-5 sm:p-6 ${
        isPersonalBest ? 'border-ok/45' : 'border-line'
      }`}
    >
      {/* Minimalist Post-Session Summary Header (no duplicate rings; live rings stay in right sidebar) */}
      <div className="flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-ink-muted">
            <span>{activeLesson ? activeLesson.titleFa : 'تحلیل دور انجام‌شده'}</span>
            {isPersonalBest && (
              <>
                <span aria-hidden="true">·</span>
                <span className="animate-ring-pb inline-flex items-center gap-1 rounded-full bg-ok-soft px-2 py-0.5 font-semibold text-ok">
                  <Award className="h-3.5 w-3.5" />
                  رکورد جدید
                </span>
              </>
            )}
            {delta && delta.wpmDiff !== 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span
                  dir="ltr"
                  className={`font-mono-num font-semibold ${
                    delta.wpmDiff > 0 ? 'text-ok' : 'text-warn'
                  }`}
                >
                  {delta.wpmDiff > 0 ? `+${delta.wpmDiff}` : delta.wpmDiff} WPM
                </span>
              </>
            )}
          </div>
          {activeLesson && (
            <div className="font-mono-num text-base tracking-widest text-warn">
              {'★'.repeat(starsEarned)}
              <span className="text-line-strong">{'★'.repeat(3 - starsEarned)}</span>
            </div>
          )}
        </div>

        <div className="text-base font-semibold leading-7 text-ink sm:text-[17px]">
          {singleVerdict}
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-ink-muted">
          <span className="inline-flex items-baseline gap-1">
            <strong className="font-mono-num text-sm font-bold text-accent">{session.wpm}</strong>
            <span>WPM</span>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            دقت{' '}
            <strong
              className={`font-mono-num ${
                session.accuracy >= 95
                  ? 'text-ok'
                  : session.accuracy >= 88
                    ? 'text-warn'
                    : 'text-err'
              }`}
            >
              {session.accuracy}%
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            ثبات <strong className="font-mono-num text-ink-secondary">{session.consistency}%</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            خام <strong className="font-mono-num text-ink-secondary">{session.rawWpm}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            زمان <strong className="font-mono-num text-ink-secondary">{session.durationSec.toFixed(1)}s</strong>
          </span>
          {tierFa && (
            <>
              <span aria-hidden="true">·</span>
              <span>
                سطح <strong className="text-ink">{tierFa}</strong>
                {percentile ? ` (${percentile}%)` : ''}
              </span>
            </>
          )}
          {coveragePct !== undefined && (
            <>
              <span aria-hidden="true">·</span>
              <span>
                گستره <strong className="font-mono-num text-ink">{coveragePct}%</strong>
              </span>
            </>
          )}
          {potentialWpm ? (
            <>
              <span aria-hidden="true">·</span>
              <span>
                پتانسیل <strong className="font-mono-num text-ok">{potentialWpm}</strong>
              </span>
            </>
          ) : null}
          {onExpandCoverage && coveragePct !== undefined && coveragePct < 75 && (
            <button
              type="button"
              onClick={onExpandCoverage}
              className="cursor-pointer font-semibold text-accent underline"
            >
              تکمیل کلیدها
            </button>
          )}
        </div>

        {breadthCapNoteFa && (
          <div className="text-xs font-medium text-warn">{breadthCapNoteFa}</div>
        )}
      </div>

      {/* Expandable Deep Chart & Details toggle */}
      <div className="mt-4 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setShowDetails((v) => !v)}
          className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-accent hover:underline"
        >
          {showDetails ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          <span>{showDetails ? 'مخفی کردن جزئیات و نمودار' : 'مشاهده نمودار سرعت و جزئیات علمی'}</span>
        </button>

        <div className="flex items-center gap-3 text-xs">
          <button
            type="button"
            onClick={() =>
              downloadCertificatePng({
                wpm: session.wpm,
                accuracy: session.accuracy,
                lang: session.lang,
                tierFa,
                percentile,
              })
            }
            className="inline-flex cursor-pointer items-center gap-1 text-ink-muted hover:text-ink"
            title="دانلود کارت کارنامه تصویری"
          >
            <Download className="h-3.5 w-3.5" />
            <span>کارت کارنامه</span>
          </button>
          <button
            type="button"
            onClick={async () => {
              const link = encodeChallengeLink({
                id: session.id,
                lang: session.lang,
                targetWpm: session.wpm,
                text:
                  challengeText ||
                  (session.lang === 'fa'
                    ? 'تمرین روزانه و آرام باعث می‌شود سریع و دقیق تایپ کنید.'
                    : 'Calm steady practice builds lasting speed and accuracy.'),
              });
              try {
                await navigator.clipboard.writeText(link);
                setCopiedLink(true);
                window.setTimeout(() => setCopiedLink(false), 2400);
              } catch {
                // Ignore clipboard denial
              }
            }}
            className="inline-flex cursor-pointer items-center gap-1 text-ink-muted hover:text-ink"
            title="ساخت لینک چالش با دوستان"
          >
            {copiedLink ? <Check className="h-3.5 w-3.5 text-ok" /> : <Share2 className="h-3.5 w-3.5" />}
            <span>{copiedLink ? 'کپی شد' : 'لینک چالش'}</span>
          </button>
        </div>
      </div>

      {/* WPM & Raw WPM SVG Telemetry Chart (Expandable for clean report) */}
      {showDetails && (
      <>
      <div className="mt-5">
        <div className="mb-2 flex items-center justify-between text-xs text-ink-muted">
          <span>نمودار روند سرعت در طول زمان</span>
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded bg-accent" />
              سرعت خالص
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded border-b border-dashed border-ink-muted" />
              سرعت خام
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-err" />
              خطا
            </span>
          </div>
        </div>
        <div dir="ltr" className="w-full overflow-x-auto rounded-xl border border-line bg-surface-muted/40 p-2">
          <svg viewBox={`0 0 ${width} ${height}`} className="h-44 w-full min-w-[440px]">
            {yTicks.map((val) => (
              <g key={val}>
                <line
                  x1={padL}
                  x2={width - padR}
                  y1={yOf(val)}
                  y2={yOf(val)}
                  stroke="currentColor"
                  className="text-line"
                  strokeWidth="1"
                />
                <text
                  x={padL - 8}
                  y={yOf(val) + 4}
                  textAnchor="end"
                  className="fill-ink-muted font-mono text-[11px]"
                >
                  {val}
                </text>
              </g>
            ))}

            {areaPath && (
              <path d={areaPath} className="fill-accent/10" />
            )}
            <path
              d={rawLine}
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeDasharray="4 4"
              className="text-ink-muted"
            />
            <path
              d={netLine}
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="text-accent"
            />

            {samples.map((s) => (
              <g key={s.second}>
                {s.errors > 0 && (
                  <circle
                    cx={xOf(s.second)}
                    cy={yOf(s.wpm)}
                    r="4"
                    className="fill-err stroke-surface"
                    strokeWidth="1.5"
                  />
                )}
              </g>
            ))}

            <text
              x={padL}
              y={height - 6}
              textAnchor="start"
              className="fill-ink-muted font-mono text-[10px]"
            >
              {samples[0].second}s
            </text>
            <text
              x={width - padR}
              y={height - 6}
              textAnchor="end"
              className="fill-ink-muted font-mono text-[10px]"
            >
              {maxSec}s
            </text>
          </svg>
        </div>
      </div>

      {/* Numeric breakdown & Weak keys */}
      <div className="mt-5 grid grid-cols-2 gap-4 border-t border-line pt-5 sm:grid-cols-4">
        <div>
          <div className="text-xs text-ink-muted">کاراکتر در دقیقه (CPM)</div>
          <div className="mt-1 font-mono-num text-lg font-semibold text-ink">{session.cpm}</div>
        </div>
        <div>
          <div className="text-xs text-ink-muted">درست / خطا</div>
          <div className="mt-1 font-mono-num text-lg font-semibold text-ink">
            <span className="text-ok">{session.correctChars}</span>
            <span className="mx-1 text-ink-muted">/</span>
            <span className={session.errorChars > 0 ? 'text-err' : 'text-ink-muted'}>
              {session.errorChars}
            </span>
          </div>
        </div>
        <div>
          <div className="text-xs text-ink-muted">مدت زمان</div>
          <div dir="ltr" style={{ unicodeBidi: 'isolate' }} className="mt-1 font-mono-num text-lg font-semibold text-ink">
            {formatDurationShort(session.durationSec)}
          </div>
        </div>
        <div>
          <div className="text-xs text-ink-muted">کلیدهای نیازمند تمرین</div>
          <div className="mt-1 text-sm font-semibold text-ink">
            {session.weakKeys.length > 0 ? (
              <span className="flex flex-wrap gap-1.5">
                {session.weakKeys.slice(0, 4).map((k) => (
                  <span
                    key={k}
                    className="inline-flex h-6 min-w-6 items-center justify-center rounded border border-line bg-surface-muted px-1.5 font-semibold text-warn"
                  >
                    <BidiGlyph char={k} lang={session.lang} />
                  </span>
                ))}
              </span>
            ) : (
              <span className="text-ok">عالی و یکدست</span>
            )}
          </div>
        </div>
        <div>
          <div className="text-xs text-ink-muted">سرعت مؤثر / Backspace</div>
          <div dir="ltr" style={{ unicodeBidi: 'isolate' }} className="mt-1 font-mono-num text-lg font-semibold text-ink">
            {session.effectiveWpm ?? session.wpm}
            <span className="mx-1 text-xs font-normal text-ink-muted">/</span>
            <span className="text-sm text-ink-secondary">{session.backspaceCount ?? 0}×</span>
          </div>
        </div>
        <div>
          <div className="text-xs text-ink-muted">تغییر انرژی (خستگی)</div>
          <div dir="ltr" style={{ unicodeBidi: 'isolate' }} className="mt-1 font-mono-num text-lg font-semibold">
            {session.fatigueDelta !== undefined && session.fatigueDelta !== 0 ? (
              <span className={session.fatigueDelta > 0 ? 'text-ok' : 'text-warn'}>
                {session.fatigueDelta > 0 ? `+${session.fatigueDelta}` : session.fatigueDelta} WPM
              </span>
            ) : (
              <span dir="rtl" className="text-ink-secondary">پایدار</span>
            )}
          </div>
        </div>
      </div>
      </>
      )}

      {/* Veteran Coach Caring Note + Backspace Cost + Optional Session Note */}
      <div className="mt-4 flex flex-col gap-2 rounded-xl border border-line bg-surface-muted/40 px-4 py-3 text-xs leading-6 text-ink-secondary">
        <p className="font-medium text-ink">{coachNote}</p>
        {(session.backspaceCount ?? 0) > 0 && (
          <p className="text-[11px] text-ink-muted">{backspaceCost.noteFa}</p>
        )}
        <div className="flex items-center gap-2 border-t border-line/70 pt-2">
          <input
            type="text"
            value={noteText}
            maxLength={120}
            onChange={(e) => {
              const val = e.target.value;
              setNoteText(val);
              setNoteSaved(false);
            }}
            onBlur={() => {
              saveSessionNote(session.id, noteText);
              if (noteText.trim()) setNoteSaved(true);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.stopPropagation();
                saveSessionNote(session.id, noteText);
                setNoteSaved(Boolean(noteText.trim()));
                (e.target as HTMLInputElement).blur();
              } else {
                e.stopPropagation();
              }
            }}
            placeholder="یادداشت کوتاه برای این جلسه (مثلاً: کیبورد جدید، خسته بودم...)"
            aria-label="یادداشت جلسه"
            className="min-w-0 flex-1 rounded-lg border border-line bg-surface px-2.5 py-1 text-[11px] text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
          />
          {noteSaved && (
            <span className="shrink-0 text-[10px] font-semibold text-ok">ذخیره شد</span>
          )}
        </div>
      </div>

      {/* Key Unlocked or Delta Highlight */}
      {(unlockedNewKey || delta?.zwnjErrorDropPct) && (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-ok/35 bg-ok-soft px-4 py-2.5 text-xs font-medium text-ok">
          {unlockedNewKey && (
            <span>کلید جدید «{unlockedNewKey}» بازگشایی شد و به تمرین گام‌به‌گام اضافه گردید.</span>
          )}
          {delta?.zwnjErrorDropPct === 100 && (
            <span>عالی: خطای نیم‌فاصله شما نسبت به هفته قبل کاملاً برطرف شد.</span>
          )}
        </div>
      )}

      {/* Corrective Plan Goal Result */}
      {activeCorrectivePlan && (
        <div
          className={`mt-5 flex items-center gap-2.5 rounded-xl border px-4 py-3 text-xs sm:text-sm ${
            session.accuracy >= activeCorrectivePlan.targetAccuracy
              ? 'border-ok/40 bg-ok-soft text-ok'
              : 'border-warn/40 bg-warn-soft text-warn'
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>
            {session.accuracy >= activeCorrectivePlan.targetAccuracy
              ? `هدف تمرین اصلاحی محقق شد: دقت ${session.accuracy}% (هدف: ${activeCorrectivePlan.targetAccuracy}%).`
              : `دقت فعلی ${session.accuracy}% است؛ برای تثبیت حافظه عضلانی، یک‌بار دیگر آرام‌تر تمرین کنید تا به ${activeCorrectivePlan.targetAccuracy}% برسید.`}
          </span>
        </div>
      )}

      {/* Actions */}
      <div className="mt-6 flex flex-wrap items-center gap-3">
        {onStartBestSmartExercise && (
          <button
            type="button"
            onClick={onStartBestSmartExercise}
            className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <Target className="h-4 w-4" />
            <span>تمرین هوشمند بعدی</span>
            <kbd dir="ltr" className="rounded bg-white/20 px-1.5 py-0.5 font-mono text-[11px] font-medium">
              Enter
            </kbd>
          </button>
        )}

        <button
          type="button"
          onClick={onRetry}
          className={`inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
            onStartBestSmartExercise
              ? 'border border-line bg-surface-muted text-ink hover:border-line-strong'
              : 'bg-accent text-white hover:bg-accent-hover'
          }`}
        >
          <RotateCcw className="h-4 w-4" />
          تکرار یا متن جدید
        </button>

        {missedWords.length > 0 && (
          <button
            type="button"
            onClick={() => onStartCorrectivePlan(buildSmartRetryPlan(session.lang, missedWords))}
            className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl border border-accent/40 bg-accent-soft px-4 py-2.5 text-sm font-semibold text-accent transition-colors hover:bg-accent/15"
          >
            <RotateCcw className="h-4 w-4" />
            تکرار فقط کلمات غلط ({missedWords.length})
          </button>
        )}

        {insights.length > 0 && (
          <button
            type="button"
            onClick={() => onStartCorrectivePlan(insights[0].plan)}
            className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl border border-warn/40 bg-warn-soft px-4 py-2.5 text-sm font-semibold text-warn transition-colors hover:brightness-95"
          >
            <Target className="h-4 w-4" />
            شروع تمرین اصلاحی پیشنهادی
          </button>
        )}

        {insights.length === 0 && session.weakKeys.length > 0 && (
          <button
            type="button"
            onClick={() => onDrillWeakKeys(session.weakKeys)}
            className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl border border-line bg-surface-muted px-4 py-2.5 text-sm font-medium text-ink transition-colors hover:border-line-strong"
          >
            <Target className="h-4 w-4 text-warn" />
            تمرین فوری روی کلیدهای ضعیف
          </button>
        )}

        {activeLesson && onNextLesson && (
          <button
            type="button"
            onClick={onNextLesson}
            className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl border border-accent/40 bg-accent-soft px-4 py-2.5 text-sm font-semibold text-accent transition-colors hover:bg-accent/15"
          >
            درس بعدی
            <ArrowRight className="h-4 w-4 rotate-180" />
          </button>
        )}

        {activeLesson && onBackToLessons && (
          <button
            type="button"
            onClick={onBackToLessons}
            className="cursor-pointer whitespace-nowrap px-3 py-2 text-sm font-medium text-ink-muted hover:text-ink"
          >
            بازگشت به دوره‌ها
          </button>
        )}
      </div>

      {/* Root-Cause Diagnostic Breakdown */}
      {insights.length > 0 && (
        <div className="mt-6 border-t border-line pt-6">
          <DiagnosticCoachPanel
            insights={insights}
            title="ریشه‌یابی خطاها"
            onStartPlan={onStartCorrectivePlan}
            onOpenDetectTab={onOpenDetectTab}
            compact={true}
          />
        </div>
      )}
    </div>
  );
};
