import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Moon,
  RefreshCw,
  ScanSearch,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  AppSettings,
  DetectedHardwareState,
  EnglishLayoutId,
  PersianLayoutId,
  PhysicalFormFactor,
  PracticeLanguage,
} from '../types';
import { KEYBOARD_LAYOUTS } from '../data/keyboardLayouts';
import {
  ENGLISH_CALIBRATION_STEPS,
  PERSIAN_CALIBRATION_STEPS,
  getSwitchLanguageShortcut,
  probeKeyboardLayoutMap,
} from '../lib/keyboardDetector';

export type ExperienceLevel = 'beginner' | 'intermediate' | 'pro';

interface FirstRunWizardProps {
  settings: AppSettings;
  hardware: DetectedHardwareState;
  onKeystrokeEvent: (e: KeyboardEvent) => void;
  onAutoDetectedPatch: (patch: Partial<AppSettings>, calibrated?: boolean) => void;
  onComplete: (patch: Partial<AppSettings>, level: ExperienceLevel) => void;
  onSkip: () => void;
}

const FA_LAYOUTS: PersianLayoutId[] = ['fa-isiri', 'fa-legacy', 'fa-mac'];
const EN_LAYOUTS: EnglishLayoutId[] = ['en-qwerty', 'en-dvorak', 'en-colemak', 'en-azerty'];

export const FirstRunWizard: React.FC<FirstRunWizardProps> = ({
  settings,
  hardware,
  onKeystrokeEvent,
  onAutoDetectedPatch,
  onComplete,
  onSkip,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [level, setLevel] = useState<ExperienceLevel>('beginner');
  const [lang, setLang] = useState<PracticeLanguage>(settings.practiceLang);
  const [faLayout, setFaLayout] = useState<PersianLayoutId>(settings.persianLayout);
  const [enLayout, setEnLayout] = useState<EnglishLayoutId>(settings.englishLayout);
  const [formFactor, setFormFactor] = useState<PhysicalFormFactor>(settings.formFactor);
  const [theme, setTheme] = useState<'light' | 'dark'>(settings.theme);
  const [soundOn, setSoundOn] = useState<boolean>(settings.soundProfile !== 'off');

  // Auto keyboard detection state (runs immediately on first launch)
  const [probing, setProbing] = useState<boolean>(true);
  const [probeSummary, setProbeSummary] = useState<string>('در حال اسکن خودکار کیبورد…');
  const [calLang, setCalLang] = useState<PracticeLanguage>('fa');
  const [calStepIdx, setCalStepIdx] = useState<number>(0);
  const [calDone, setCalDone] = useState<Record<PracticeLanguage, boolean>>({ fa: false, en: false });
  const [calFeedback, setCalFeedback] = useState<string | null>(null);

  const calSteps = calLang === 'fa' ? PERSIAN_CALIBRATION_STEPS : ENGLISH_CALIBRATION_STEPS;
  const activeCalStep = calSteps[calStepIdx];

  // Keep wizard layout selections in sync with live auto-detection results
  useEffect(() => {
    setFaLayout(hardware.persianLayout);
    setEnLayout(hardware.englishLayout);
    setFormFactor(hardware.formFactor);
  }, [hardware.persianLayout, hardware.englishLayout, hardware.formFactor]);

  // Run automatic hardware API probe immediately on mount
  const runAutoProbe = async () => {
    setProbing(true);
    setProbeSummary('در حال بررسی خودکار چیدمان کیبورد…');
    try {
      const res = await probeKeyboardLayoutMap();
      if (res) {
        const patch: Partial<AppSettings> = {};
        if (res.englishLayout) patch.englishLayout = res.englishLayout;
        if (res.persianLayout) patch.persianLayout = res.persianLayout;
        if (Object.keys(patch).length > 0) {
          onAutoDetectedPatch(patch, false);
        }
        setProbeSummary(
          res.evidence ??
            `سیستم‌عامل ${hardware.os} شناسایی شد؛ برای تأیید دقیق چیدمان چند کلید زیر را بزنید.`
        );
      } else {
        setProbeSummary(
          `سیستم‌عامل ${hardware.os} (${hardware.browser}) شناسایی شد. برای تشخیص قطعی، کلید مشخص‌شده را فشار دهید.`
        );
      }
    } catch {
      setProbeSummary('بررسی مستقیم در دسترس نبود؛ با زدن کلید مشخص‌شده چیدمان خودکار تشخیص داده می‌شود.');
    } finally {
      setProbing(false);
    }
  };

  useEffect(() => {
    void runAutoProbe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Automatically listen to live keystrokes during Step 1 to detect layout & Arabic ی/ك issues
  useEffect(() => {
    if (step !== 1) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Shift' || e.key === 'CapsLock') return;

      onKeystrokeEvent(e);

      if (!calDone[calLang] && activeCalStep) {
        const matchCode = e.code === activeCalStep.targetCode;
        const matchShift = activeCalStep.requireShift ? e.shiftKey : true;
        if (matchCode && matchShift) {
          setCalFeedback(`ثبت شد: ${e.code} ← «${e.key}»`);
          if (calStepIdx + 1 >= calSteps.length) {
            setCalDone((prev) => ({ ...prev, [calLang]: true }));
            setCalStepIdx(0);
            onAutoDetectedPatch({ practiceLang: calLang }, true);
            setCalFeedback(
              calLang === 'fa'
                ? 'تشخیص کیبورد فارسی با موفقیت کامل شد.'
                : 'تشخیص کیبورد انگلیسی با موفقیت کامل شد.'
            );
          } else {
            setCalStepIdx((i) => i + 1);
          }
        } else {
          setCalFeedback(
            `کلید ${e.code} دریافت شد — لطفاً ${activeCalStep.titleFa} را فشار دهید.`
          );
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [step, calLang, calStepIdx, calSteps.length, calDone, activeCalStep, onKeystrokeEvent, onAutoDetectedPatch]);

  const handleFinish = () => {
    const patch: Partial<AppSettings> = {
      practiceLang: lang,
      persianLayout: faLayout,
      englishLayout: enLayout,
      formFactor,
      theme,
      themeMode: theme,
      soundProfile: soundOn
        ? settings.soundProfile === 'off'
          ? 'topre'
          : settings.soundProfile
        : 'off',
      showKeyboard: true,
      showHands: level !== 'pro',
      blindFadeMode: level === 'pro',
      lookaheadMode: true,
    };
    onComplete(patch, level);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]">
      <div
        role="dialog"
        aria-modal="true"
        className="flex max-h-[92vh] w-full max-w-xl flex-col gap-5 overflow-y-auto rounded-2xl border border-line bg-surface p-5 shadow-2xl sm:p-7"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
          <div>
            <h2 className="text-xl font-extrabold tracking-tight text-ink">
              به کلیدبان خوش آمدید
            </h2>
            <p className="mt-1 text-xs leading-5 text-ink-secondary">
              تشخیص خودکار کیبورد انجام شد و در ۲ قدم کوتاه سطح تمرین تنظیم می‌شود.
            </p>
          </div>
          <button
            type="button"
            onClick={onSkip}
            className="cursor-pointer whitespace-nowrap text-xs font-medium text-ink-muted hover:text-ink"
          >
            رد کردن
          </button>
        </div>

        {/* Stepper */}
        <div className="grid grid-cols-3 gap-2 text-center text-xs">
          {[
            { n: 1, label: '۱. تشخیص کیبورد' },
            { n: 2, label: '۲. سطح مهارت' },
            { n: 3, label: '۳. آماده شروع' },
          ].map((item) => (
            <div
              key={item.n}
              className={`rounded-lg border py-1.5 font-medium ${
                step === item.n
                  ? 'border-accent bg-accent-soft font-semibold text-accent'
                  : step > item.n
                    ? 'border-ok/30 bg-ok-soft text-ok'
                    : 'border-line bg-surface-muted/40 text-ink-muted'
              }`}
            >
              {item.label}
            </div>
          ))}
        </div>

        {/* Step 1: Automatic Keyboard Detection */}
        {step === 1 && (
          <div className="flex flex-col gap-4">
            <div className="rounded-xl border border-accent/30 bg-accent-soft/60 p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-ink">
                  <ScanSearch className={`h-4 w-4 text-accent ${probing ? 'animate-pulse' : ''}`} />
                  <span>{probing ? 'در حال تشخیص خودکار…' : 'نتیجه تشخیص خودکار'}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void runAutoProbe()}
                  className="inline-flex cursor-pointer items-center gap-1 text-[11px] font-semibold text-accent hover:underline"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>اسکن مجدد</span>
                </button>
              </div>
              <p className="mt-1.5 text-xs leading-6 text-ink-secondary">{probeSummary}</p>

              <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-lg border border-line bg-surface px-3 py-2">
                  <div className="text-[10px] text-ink-muted">فارسی ({hardware.persianConfidence}%)</div>
                  <div className="mt-0.5 truncate font-semibold text-ink">
                    {KEYBOARD_LAYOUTS[faLayout].nameFa}
                  </div>
                </div>
                <div className="rounded-lg border border-line bg-surface px-3 py-2">
                  <div className="text-[10px] text-ink-muted">انگلیسی ({hardware.englishConfidence}%)</div>
                  <div className="mt-0.5 truncate font-latin font-semibold text-ink">
                    {KEYBOARD_LAYOUTS[enLayout].nameEn}
                  </div>
                </div>
              </div>
            </div>

            {/* Live Keypress Auto-Verification */}
            <div className="rounded-xl border border-line bg-surface-muted/35 p-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-ink">تأیید زنده با زدن کلید</span>
                <div className="flex items-center rounded-lg bg-surface-muted p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => {
                      setCalLang('fa');
                      setCalStepIdx(0);
                      setCalFeedback(null);
                    }}
                    className={`cursor-pointer rounded-md px-2.5 py-1 font-semibold ${
                      calLang === 'fa' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted'
                    }`}
                  >
                    فارسی {calDone.fa ? '✓' : ''}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCalLang('en');
                      setCalStepIdx(0);
                      setCalFeedback(null);
                    }}
                    className={`cursor-pointer rounded-md px-2.5 py-1 font-semibold font-latin ${
                      calLang === 'en' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted'
                    }`}
                  >
                    EN {calDone.en ? '✓' : ''}
                  </button>
                </div>
              </div>

              {calDone[calLang] ? (
                <div className="flex items-center gap-2 rounded-lg bg-ok-soft px-3 py-2.5 text-xs font-semibold text-ok">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{calFeedback ?? 'چیدمان کیبورد با موفقیت تأیید شد.'}</span>
                </div>
              ) : activeCalStep ? (
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-[11px] text-ink-muted">
                    <span className="font-semibold text-accent">
                      مرحله {calStepIdx + 1} از {calSteps.length}: {activeCalStep.titleFa}
                    </span>
                    <span className="font-mono-num">{getSwitchLanguageShortcut(hardware.os)}</span>
                  </div>
                  <p className="text-xs leading-6 text-ink-secondary">
                    {activeCalStep.instructionFa}
                  </p>
                  {calFeedback && (
                    <div className="mt-1 rounded-lg bg-surface px-2.5 py-1.5 text-[11px] text-ink">
                      {calFeedback}
                    </div>
                  )}
                </div>
              ) : null}
            </div>

            {/* Optional quick manual override */}
            <details className="rounded-xl border border-line bg-surface px-3.5 py-2.5 text-xs">
              <summary className="cursor-pointer font-semibold text-ink-secondary hover:text-ink">
                تغییر دستی چیدمان یا ساختار فیزیکی
              </summary>
              <div className="mt-3 flex flex-col gap-2.5">
                <div className="grid grid-cols-3 gap-1.5">
                  {FA_LAYOUTS.map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setFaLayout(id);
                        onAutoDetectedPatch({ persianLayout: id }, false);
                      }}
                      className={`cursor-pointer rounded-lg border px-2 py-1.5 text-[11px] ${
                        faLayout === id
                          ? 'border-accent bg-accent-soft font-semibold text-accent'
                          : 'border-line bg-surface-muted/30 text-ink'
                      }`}
                    >
                      {KEYBOARD_LAYOUTS[id].shortName}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {EN_LAYOUTS.map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setEnLayout(id);
                        onAutoDetectedPatch({ englishLayout: id }, false);
                      }}
                      className={`cursor-pointer rounded-lg border px-2 py-1.5 font-latin text-[11px] ${
                        enLayout === id
                          ? 'border-accent bg-accent-soft font-semibold text-accent'
                          : 'border-line bg-surface-muted/30 text-ink'
                      }`}
                    >
                      {KEYBOARD_LAYOUTS[id].shortName}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['ansi', 'iso'] as const).map((ff) => (
                    <button
                      key={ff}
                      type="button"
                      onClick={() => {
                        setFormFactor(ff);
                        onAutoDetectedPatch({ formFactor: ff }, false);
                      }}
                      className={`cursor-pointer rounded-lg border px-2 py-1.5 font-mono text-[11px] uppercase ${
                        formFactor === ff
                          ? 'border-accent bg-accent-soft font-semibold text-accent'
                          : 'border-line bg-surface-muted/30 text-ink'
                      }`}
                    >
                      {ff}
                    </button>
                  ))}
                </div>
              </div>
            </details>
          </div>
        )}

        {/* Step 2: Experience level + Language & quick prefs */}
        {step === 2 && (
          <div className="flex flex-col gap-3">
            <p className="text-sm font-semibold text-ink">الان در چه سطحی هستید؟</p>
            {(
              [
                {
                  id: 'beginner',
                  title: 'کاملاً تازه‌کار هستم',
                  desc: 'جای انگشت‌ها را نمی‌دانم و می‌خواهم از صفر، آرام و قدم‌به‌قدم یاد بگیرم.',
                },
                {
                  id: 'intermediate',
                  title: 'با کیبورد آشنا هستم',
                  desc: 'تایپ می‌کنم اما سرعت یا دقت کافی ندارم و می‌خواهم ۱۰ انگشتی حرفه‌ای شوم.',
                },
                {
                  id: 'pro',
                  title: 'سرعت خوبی دارم',
                  desc: 'می‌خواهم با محو تدریجی کلیدها، مترونوم و تمرین هدفمند ضعف‌ها سریع‌تر شوم.',
                },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setLevel(opt.id)}
                className={`flex cursor-pointer items-start justify-between gap-3 rounded-xl border p-3.5 text-start transition-colors ${
                  level === opt.id
                    ? 'border-accent bg-accent-soft'
                    : 'border-line bg-surface-muted/30 hover:border-line-strong'
                }`}
              >
                <div>
                  <div className="text-sm font-bold text-ink">{opt.title}</div>
                  <p className="mt-0.5 text-xs leading-5 text-ink-secondary">{opt.desc}</p>
                </div>
                <span
                  className={`mt-1 h-4 w-4 shrink-0 rounded-full border-2 ${
                    level === opt.id
                      ? 'border-accent bg-accent'
                      : 'border-line-strong bg-transparent'
                  }`}
                />
              </button>
            ))}

            <div className="mt-1 grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setLang((l) => (l === 'fa' ? 'en' : 'fa'))}
                className="cursor-pointer rounded-xl border border-line bg-surface-muted/30 px-2 py-2 text-center text-xs hover:border-line-strong"
              >
                <div className="text-[10px] text-ink-muted">زبان شروع</div>
                <div className="mt-0.5 font-bold text-ink">
                  {lang === 'fa' ? 'فارسی' : 'English'}
                </div>
              </button>

              <button
                type="button"
                onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-line bg-surface-muted/30 px-2 py-2 text-xs hover:border-line-strong"
              >
                {theme === 'dark' ? (
                  <Moon className="h-3.5 w-3.5 text-accent" />
                ) : (
                  <Sun className="h-3.5 w-3.5 text-warn" />
                )}
                <span className="mt-0.5 font-semibold text-ink">
                  {theme === 'dark' ? 'تاریک' : 'روشن'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setSoundOn((v) => !v)}
                className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-line bg-surface-muted/30 px-2 py-2 text-xs hover:border-line-strong"
              >
                {soundOn ? (
                  <Volume2 className="h-3.5 w-3.5 text-accent" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5 text-ink-muted" />
                )}
                <span className="mt-0.5 font-semibold text-ink">
                  {soundOn ? 'صدا روشن' : 'بی‌صدا'}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Ready Summary */}
        {step === 3 && (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3 rounded-xl border border-ok/30 bg-ok-soft p-4">
              <CheckCircle2 className="h-6 w-6 shrink-0 text-ok" />
              <div className="text-xs leading-6 text-ink">
                {level === 'beginner' ? (
                  <span>
                    همه چیز آماده است! ابتدا <strong>راهنمای تعاملی شروع از صفر (۲ دقیقه)</strong> باز می‌شود تا جای ۸ انگشت را تمرین کنید.
                  </span>
                ) : level === 'intermediate' ? (
                  <span>
                    برنامه روی حالت <strong>هوشمند</strong> با کیبورد مجازی و راهنمای دست تنظیم شد.
                  </span>
                ) : (
                  <span>
                    برنامه با <strong>محو تدریجی کلیدها</strong> و <strong>پیش‌نمایش کلید بعدی</strong> برای تمرین حرفه‌ای آماده است.
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl border border-line bg-surface-muted/30 px-3 py-2">
                <div className="text-[10px] text-ink-muted">چیدمان فارسی</div>
                <div className="mt-0.5 font-semibold text-ink">{KEYBOARD_LAYOUTS[faLayout].nameFa}</div>
              </div>
              <div className="rounded-xl border border-line bg-surface-muted/30 px-3 py-2">
                <div className="text-[10px] text-ink-muted">چیدمان انگلیسی</div>
                <div className="mt-0.5 font-latin font-semibold text-ink">{KEYBOARD_LAYOUTS[enLayout].nameEn}</div>
              </div>
            </div>

            <div className="flex flex-col gap-1.5 text-xs leading-6 text-ink-secondary">
              <p>۱. با فشردن اولین کلید روی کیبورد، تایمر خودکار شروع می‌شود (Tab برای متن جدید).</p>
              <p>۲. دکمه <strong>تمرین هوشمند بعدی</strong> بر اساس کل کارنامه و پتانسیل شما، سریع‌ترین مسیر رشد را طراحی می‌کند.</p>
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="flex items-center justify-between border-t border-line pt-4">
          <button
            type="button"
            disabled={step === 1}
            onClick={() => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3) : 1))}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line px-3.5 py-2 text-xs font-medium text-ink disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ArrowRight className="h-3.5 w-3.5" />
            <span>قبلی</span>
          </button>

          {step < 3 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s < 3 ? ((s + 1) as 1 | 2 | 3) : 3))}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-5 py-2 text-xs font-semibold text-white hover:bg-accent-hover"
            >
              <span>{step === 1 ? 'تأیید و ادامه' : 'ادامه'}</span>
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinish}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-5 py-2.5 text-xs font-semibold text-white hover:bg-accent-hover"
            >
              <span>{level === 'beginner' ? 'شروع راهنمای انگشتان' : 'ورود به تمرین'}</span>
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
