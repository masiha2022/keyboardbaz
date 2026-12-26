import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Play,
  RotateCcw,
  ScanSearch,
} from 'lucide-react';
import type {
  AppSettings,
  DetectedHardwareState,
  EnglishLayoutId,
  PersianLayoutId,
  PhysicalFormFactor,
  PracticeLanguage,
} from '../types';
import {
  FINGER_INFO,
  KEYBOARD_LAYOUTS,
  formatUnicode,
  getPhysicalKeyDef,
} from '../data/keyboardLayouts';
import {
  ENGLISH_CALIBRATION_STEPS,
  PERSIAN_CALIBRATION_STEPS,
  getSwitchLanguageShortcut,
  probeKeyboardLayoutMap,
} from '../lib/keyboardDetector';
import { VirtualKeyboard } from './VirtualKeyboard';

interface KeyboardDetectorViewProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  hardware: DetectedHardwareState;
  onKeystrokeEvent: (e: KeyboardEvent) => void;
  onApplyCalibrationComplete: (patch: Partial<AppSettings>) => void;
  onResetOverrides: (lang?: PracticeLanguage) => void;
}

export const KeyboardDetectorView: React.FC<KeyboardDetectorViewProps> = ({
  settings,
  onUpdateSettings,
  hardware,
  onKeystrokeEvent,
  onApplyCalibrationComplete,
  onResetOverrides,
}) => {
  const [calibratingLang, setCalibratingLang] = useState<PracticeLanguage | null>(null);
  const [calStepIdx, setCalStepIdx] = useState<number>(0);
  const [calMessage, setCalMessage] = useState<string | null>(null);
  const [pressedCodes, setPressedCodes] = useState<Set<string>>(new Set());
  const [apiProbeNote, setApiProbeNote] = useState<string | null>(null);
  const [previewLang, setPreviewLang] = useState<PracticeLanguage>(settings.practiceLang);

  const calSteps =
    calibratingLang === 'fa'
      ? PERSIAN_CALIBRATION_STEPS
      : calibratingLang === 'en'
        ? ENGLISH_CALIBRATION_STEPS
        : [];
  const currentCalStep = calSteps[calStepIdx];

  // Live physical key listener for both Inspector and Calibration Wizard
  useEffect(() => {
    const handleDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      setPressedCodes((prev) => {
        const next = new Set(prev);
        next.add(e.code);
        return next;
      });

      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Shift' || e.key === 'CapsLock') return;

      if (e.code === 'Space') e.preventDefault();

      onKeystrokeEvent(e);

      if (calibratingLang && currentCalStep) {
        const matchCode = e.code === currentCalStep.targetCode;
        const matchShift = currentCalStep.requireShift ? e.shiftKey : true;

        if (matchCode && matchShift) {
          setCalMessage(
            `ثبت شد: ${e.code} ← «${e.key}» (${formatUnicode(e.key)})`
          );
          if (calStepIdx + 1 >= calSteps.length) {
            setCalibratingLang(null);
            setCalStepIdx(0);
            onApplyCalibrationComplete({
              practiceLang: calibratingLang,
            });
            setCalMessage('کالیبراسیون کامل شد و چیدمان دقیق کیبورد شما ذخیره گردید.');
          } else {
            setCalStepIdx((i) => i + 1);
          }
        } else {
          setCalMessage(
            `کلید فشرده‌شده: ${e.code}${e.shiftKey ? ' + Shift' : ''} — لطفاً ${currentCalStep.titleFa} را فشار دهید.`
          );
        }
      }
    };

    const handleUp = (e: KeyboardEvent) => {
      setPressedCodes((prev) => {
        if (!prev.has(e.code)) return prev;
        const next = new Set(prev);
        next.delete(e.code);
        return next;
      });
    };

    window.addEventListener('keydown', handleDown);
    window.addEventListener('keyup', handleUp);
    return () => {
      window.removeEventListener('keydown', handleDown);
      window.removeEventListener('keyup', handleUp);
    };
  }, [
    calibratingLang,
    currentCalStep,
    calStepIdx,
    calSteps.length,
    onKeystrokeEvent,
    onApplyCalibrationComplete,
  ]);

  const runSilentProbe = async () => {
    const res = await probeKeyboardLayoutMap();
    if (!res) {
      setApiProbeNote('این مرورگر اجازه خواندن مستقیم نقشه سخت‌افزاری را نمی‌دهد؛ از جادوگر کالیبراسیون استفاده کنید.');
      return;
    }
    const patch: Partial<AppSettings> = {};
    if (res.englishLayout) patch.englishLayout = res.englishLayout;
    if (res.persianLayout) patch.persianLayout = res.persianLayout;
    if (Object.keys(patch).length > 0) onUpdateSettings(patch);
    setApiProbeNote(res.evidence ?? 'بررسی خودکار انجام شد.');
  };

  const activeFaLayout = KEYBOARD_LAYOUTS[settings.persianLayout];
  const activeEnLayout = KEYBOARD_LAYOUTS[settings.englishLayout];
  const inspectedPhys = hardware.lastKeyCode
    ? getPhysicalKeyDef(hardware.lastKeyCode)
    : undefined;
  const inspectedFinger = inspectedPhys ? FINGER_INFO[inspectedPhys.finger] : null;
  const overrideCountFa = Object.keys(hardware.customOverrides.fa).length;
  const overrideCountEn = Object.keys(hardware.customOverrides.en).length;

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">
            تشخیص کیبورد
          </h1>
          <p className="mt-1 text-xs text-ink-secondary">
            تطبیق خودکار چیدمان واقعی کیبورد شما.
          </p>
        </div>

        <button
          type="button"
          onClick={runSilentProbe}
          className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl border border-line bg-surface px-4 py-2 text-xs font-semibold text-ink transition-colors hover:border-line-strong"
        >
          <ScanSearch className="h-4 w-4 text-accent" />
          بررسی خودکار مرورگر
        </button>
      </div>

      {apiProbeNote && (
        <div className="rounded-xl border border-accent/30 bg-accent-soft px-4 py-2.5 text-xs font-medium text-accent">
          {apiProbeNote}
        </div>
      )}

      {/* Detected Profile Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-line bg-surface p-4">
          <p className="text-xs text-ink-muted">سیستم‌عامل و میانبر تغییر زبان</p>
          <p className="mt-1.5 font-latin text-lg font-bold text-ink">
            {hardware.os} · {hardware.browser}
          </p>
          <p className="mt-1 font-mono-num text-[11px] text-ink-muted">
            {getSwitchLanguageShortcut(hardware.os)}
          </p>
        </div>

        <div className="rounded-2xl border border-line bg-surface p-4">
          <p className="text-xs text-ink-muted">چیدمان فارسی شناسایی‌شده</p>
          <p className="mt-1.5 text-base font-bold text-ink">{activeFaLayout.shortName}</p>
          <p className="mt-1 text-[11px] text-ink-muted">
            اطمینان تشخیص: <span className="font-mono-num font-semibold text-accent">{hardware.persianConfidence}%</span>
            {overrideCountFa > 0 && ` · ${overrideCountFa} کلید تطبیق‌یافته`}
          </p>
        </div>

        <div className="rounded-2xl border border-line bg-surface p-4">
          <p className="text-xs text-ink-muted">چیدمان انگلیسی شناسایی‌شده</p>
          <p className="mt-1.5 font-latin text-lg font-bold text-ink">{activeEnLayout.shortName}</p>
          <p className="mt-1 text-[11px] text-ink-muted">
            اطمینان تشخیص: <span className="font-mono-num font-semibold text-accent">{hardware.englishConfidence}%</span>
            {overrideCountEn > 0 && ` · ${overrideCountEn} کلید تطبیق‌یافته`}
          </p>
        </div>

        <div className="rounded-2xl border border-line bg-surface p-4">
          <p className="text-xs text-ink-muted">ساختار فیزیکی و سلامت حروف</p>
          <p className="mt-1.5 font-mono-num text-lg font-bold uppercase text-ink">
            {settings.formFactor}
          </p>
          <p className="mt-1 text-[11px]">
            {hardware.arabicIssueDetected ? (
              <span className="inline-flex items-center gap-1 font-medium text-warn">
                <AlertTriangle className="h-3.5 w-3.5" />
                تعارض «{hardware.arabicSampleChar}» عربی
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 font-medium text-ok">
                <CheckCircle2 className="h-3.5 w-3.5" />
                استاندارد یونیکد فارسی سالم
              </span>
            )}
          </p>
        </div>
      </div>

      {/* Two-Column Core Lab: Calibration Wizard + Live Keystroke Inspector */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Calibration Wizard */}
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-line bg-surface p-5 lg:col-span-7">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-ink">جادوگر کالیبراسیون هوشمند</h2>
              {calibratingLang && (
                <button
                  type="button"
                  onClick={() => {
                    setCalibratingLang(null);
                    setCalStepIdx(0);
                  }}
                  className="cursor-pointer text-xs text-ink-muted hover:text-ink"
                >
                  انصراف
                </button>
              )}
            </div>
            <p className="mt-1 text-xs leading-6 text-ink-secondary">
              با زدن چند کلید کلیدی از روی کیبورد فیزیکی خودتان، نوع دقیق استاندارد (مثل تفاوت پ و ژ و اعداد فارسی) را با دقت ۱۰۰٪ پیدا کنید.
            </p>

            {calibratingLang && currentCalStep ? (
              <div className="mt-5 rounded-xl border border-accent/40 bg-accent-soft p-5">
                <div className="flex items-center justify-between text-xs text-accent">
                  <span className="font-semibold">
                    مرحله {calStepIdx + 1} از {calSteps.length}
                  </span>
                  <span className="font-mono-num">{currentCalStep.targetCode}</span>
                </div>
                <h3 className="mt-2 text-lg font-bold text-ink">
                  {currentCalStep.titleFa}
                </h3>
                <p className="mt-1.5 text-sm text-ink-secondary">
                  {currentCalStep.instructionFa}
                </p>
                <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-surface">
                  <div
                    className="h-full rounded-full bg-accent transition-transform duration-200 origin-right"
                    style={{
                      transform: `scaleX(${(calStepIdx + 1) / calSteps.length})`,
                    }}
                  />
                </div>
              </div>
            ) : (
              <div className="mt-5 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setCalibratingLang('fa');
                    setCalStepIdx(0);
                    setCalMessage('زبان کیبورد را روی فارسی بگذارید و اولین کلید را بزنید.');
                    setPreviewLang('fa');
                  }}
                  className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover"
                >
                  <Play className="h-4 w-4" />
                  کالیبراسیون کیبورد فارسی (۵ کلید)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCalibratingLang('en');
                    setCalStepIdx(0);
                    setCalMessage('زبان کیبورد را روی انگلیسی بگذارید و کلید Q را بزنید.');
                    setPreviewLang('en');
                  }}
                  className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl border border-line bg-surface-muted px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-line-strong"
                >
                  <Play className="h-4 w-4" />
                  کالیبراسیون انگلیسی (۳ کلید)
                </button>
              </div>
            )}

            {calMessage && (
              <p className="mt-3 text-xs font-medium text-ink-secondary">{calMessage}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs text-ink-muted">
            <span>
              {overrideCountFa + overrideCountEn > 0
                ? `${overrideCountFa + overrideCountEn} کلید اختصاصی از کیبورد شما ذخیره شده است.`
                : 'هنوز بازنویسی اختصاصی ذخیره نشده است.'}
            </span>
            {overrideCountFa + overrideCountEn > 0 && (
              <button
                type="button"
                onClick={() => onResetOverrides()}
                className="inline-flex cursor-pointer items-center gap-1 font-medium text-ink-secondary hover:text-err"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                بازنشانی تطبیق‌ها
              </button>
            )}
          </div>
        </div>

        {/* Live Keystroke Hardware Inspector */}
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-line bg-surface p-5 lg:col-span-5">
          <div>
            <h2 className="text-base font-bold text-ink">بازرس زنده کلیدها</h2>
            <p className="mt-1 text-xs text-ink-secondary">
              هر کلیدی را روی کیبورد خود فشار دهید تا کد سخت‌افزاری، یونیکد و انگشت صحیح آن نمایش داده شود.
            </p>

            <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-line bg-surface-muted/60 p-3.5 text-xs">
              <div>
                <div className="text-ink-muted">کد فیزیکی (code)</div>
                <div className="mt-1 font-mono-num text-sm font-bold text-ink">
                  {hardware.lastKeyCode ?? '—'}
                </div>
              </div>
              <div>
                <div className="text-ink-muted">کاراکتر خروجی (key)</div>
                <div className="mt-1 text-sm font-bold text-accent">
                  {hardware.lastKeyChar === ' '
                    ? 'Space'
                    : hardware.lastKeyChar === '\u200c'
                      ? 'ZWNJ (نیم‌فاصله)'
                      : hardware.lastKeyChar ?? '—'}
                </div>
              </div>
              <div>
                <div className="text-ink-muted">کد یونیکد</div>
                <div className="mt-1 font-mono-num text-sm font-semibold text-ink">
                  {hardware.lastKeyUnicode ?? '—'}
                </div>
              </div>
              <div>
                <div className="text-ink-muted">انگشت استاندارد</div>
                <div className="mt-1 text-sm font-semibold text-ink">
                  {inspectedFinger?.labelFa ?? '—'}
                </div>
              </div>
            </div>
          </div>

          <div className="max-h-28 overflow-y-auto border-t border-line pt-3">
            <p className="mb-1.5 text-[11px] font-medium text-ink-muted">گزارش تشخیص زنده</p>
            <ul className="flex flex-col gap-1 text-[11px] text-ink-secondary">
              {hardware.evidenceLog.slice(0, 5).map((entry, idx) => (
                <li key={idx} className="truncate">
                  {entry}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Live Preview Keyboard + Manual Layout Overrides */}
      <div className="rounded-2xl border border-line bg-surface p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center rounded-xl bg-surface-muted p-1">
              <button
                type="button"
                onClick={() => setPreviewLang('fa')}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  previewLang === 'fa' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted'
                }`}
              >
                فارسی
              </button>
              <button
                type="button"
                onClick={() => setPreviewLang('en')}
                className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold font-latin ${
                  previewLang === 'en' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted'
                }`}
              >
                English
              </button>
            </div>

            {previewLang === 'fa' ? (
              <div className="flex flex-wrap gap-1.5">
                {(['fa-isiri', 'fa-legacy', 'fa-mac'] as PersianLayoutId[]).map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onUpdateSettings({ persianLayout: id })}
                    className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                      settings.persianLayout === id
                        ? 'border-accent bg-accent-soft font-semibold text-accent'
                        : 'border-line text-ink-muted hover:text-ink'
                    }`}
                  >
                    {KEYBOARD_LAYOUTS[id].shortName}
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {(['en-qwerty', 'en-dvorak', 'en-colemak', 'en-azerty'] as EnglishLayoutId[]).map(
                  (id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onUpdateSettings({ englishLayout: id })}
                      className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium font-latin transition-colors ${
                        settings.englishLayout === id
                          ? 'border-accent bg-accent-soft font-semibold text-accent'
                          : 'border-line text-ink-muted hover:text-ink'
                      }`}
                    >
                      {KEYBOARD_LAYOUTS[id].shortName}
                    </button>
                  )
                )}
              </div>
            )}
          </div>

          {/* ANSI / ISO Switch */}
          <div className="flex items-center gap-2 text-xs">
            <span className="text-ink-muted">فرم فیزیکی:</span>
            <div className="flex items-center rounded-xl bg-surface-muted p-1">
              {(['ansi', 'iso'] as PhysicalFormFactor[]).map((ff) => (
                <button
                  key={ff}
                  type="button"
                  onClick={() => onUpdateSettings({ formFactor: ff })}
                  className={`cursor-pointer rounded-lg px-2.5 py-1 font-mono-num text-xs font-semibold uppercase ${
                    settings.formFactor === ff
                      ? 'bg-surface text-ink shadow-xs'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {ff}
                </button>
              ))}
            </div>
          </div>
        </div>

        <VirtualKeyboard
          layoutId={previewLang === 'fa' ? settings.persianLayout : settings.englishLayout}
          practiceLang={previewLang}
          formFactor={settings.formFactor}
          theme={settings.theme}
          overrides={hardware.customOverrides[previewLang]}
          target={
            currentCalStep
              ? {
                  code: currentCalStep.targetCode,
                  finger: getPhysicalKeyDef(currentCalStep.targetCode)?.finger ?? 'r-index',
                  hand: getPhysicalKeyDef(currentCalStep.targetCode)?.hand ?? 'right',
                  needsShift: Boolean(currentCalStep.requireShift),
                  shiftCode: currentCalStep.requireShift ? 'ShiftRight' : null,
                  shiftFinger: currentCalStep.requireShift ? 'r-pinky' : null,
                  isZwnj: false,
                  displayLabel: currentCalStep.titleFa,
                }
              : null
          }
          pressedCodes={pressedCodes}
          errorCode={null}
          shiftActive={false}
          showDualLegends={true}
          showHeatmap={false}
          keyStats={{}}
          compact={true}
        />

        <p className="mt-3 text-xs leading-6 text-ink-secondary">
          {previewLang === 'fa' ? activeFaLayout.descriptionFa : activeEnLayout.descriptionFa}
        </p>
      </div>

      {/* Comparison Table: ISIRI 9147 vs Windows Legacy vs macOS */}
      <div className="overflow-hidden rounded-2xl border border-line bg-surface">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="text-base font-bold text-ink">
            مقایسه دقیق تفاوت‌های چیدمان فارسی در سیستم‌عامل‌ها
          </h2>
          <RefreshCw className="h-4 w-4 text-ink-muted" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-start text-xs sm:text-sm">
            <thead className="bg-surface-muted/70 text-ink-muted">
              <tr>
                <th className="px-5 py-3 text-start font-semibold">کلید فیزیکی / ویژگی</th>
                <th className="px-5 py-3 text-start font-semibold">استاندارد ISIRI 9147</th>
                <th className="px-5 py-3 text-start font-semibold">قدیمی ویندوز (Legacy)</th>
                <th className="px-5 py-3 text-start font-semibold">مک‌او‌اس (macOS)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {(
                [
                  { label: 'حرف «پ»', render: (id: PersianLayoutId) => {
                    const m = KEYBOARD_LAYOUTS[id].map;
                    if (m.KeyM?.normal === 'پ') return 'کلید M';
                    if (m.Backslash?.normal === 'پ') return 'کلید Backslash (\\)';
                    return '—';
                  }},
                  { label: 'حرف «ژ»', render: (id: PersianLayoutId) => {
                    const m = KEYBOARD_LAYOUTS[id].map;
                    const parts: string[] = [];
                    if (m.Backslash?.normal === 'ژ') parts.push('Backslash (\\)');
                    if (m.KeyC?.shift === 'ژ') parts.push('Shift + C');
                    return parts.join(' و ') || '—';
                  }},
                  { label: 'عدد ردیف بالا (۱)', render: (id: PersianLayoutId) => KEYBOARD_LAYOUTS[id].map.Digit1?.normal ?? '—' },
                  { label: 'پرانتز Shift+9 / Shift+0', render: (id: PersianLayoutId) => {
                    const m = KEYBOARD_LAYOUTS[id].map;
                    return `${m.Digit9?.shift ?? '—'} / ${m.Digit0?.shift ?? '—'}`;
                  }},
                  { label: 'گیومه Shift+K / Shift+L', render: (id: PersianLayoutId) => {
                    const m = KEYBOARD_LAYOUTS[id].map;
                    return `${m.KeyK?.shift ?? '—'} / ${m.KeyL?.shift ?? '—'}`;
                  }},
                  { label: 'نقطه‌ویرگول «؛»', render: (id: PersianLayoutId) => {
                    const m = KEYBOARD_LAYOUTS[id].map;
                    if (m.Quote?.shift === '؛') return 'Shift + گ';
                    if (m.KeyY?.shift === '؛') return 'Shift + غ';
                    return '—';
                  }},
                  { label: 'علامت درصد (Shift+5)', render: (id: PersianLayoutId) => KEYBOARD_LAYOUTS[id].map.Digit5?.shift ?? '—' },
                  { label: 'حرف «ی» و «ک»', render: () => 'U+06CC / U+06A9' },
                ] as { label: string; render: (id: PersianLayoutId) => string }[]
              ).map((row) => (
                <tr key={row.label}>
                  <td className="px-5 py-3 font-medium text-ink">{row.label}</td>
                  {(['fa-isiri', 'fa-legacy', 'fa-mac'] as PersianLayoutId[]).map((lid) => (
                    <td
                      key={lid}
                      dir="rtl"
                      style={{ unicodeBidi: 'isolate' }}
                      className={`px-5 py-3 ${lid === settings.persianLayout ? 'font-semibold text-accent' : ''}`}
                    >
                      {row.render(lid)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="border-t border-line bg-surface-muted/40 px-5 py-3.5 text-xs leading-6 text-ink-secondary">
          <strong>توصیه حرفه‌ای:</strong> در ویندوز ۱۰ و ۱۱ از مسیر{' '}
          <span className="font-mono-num">Settings → Time &amp; Language → Persian → Keyboards</span>{' '}
          گزینه <strong>Persian (Standard)</strong> را اضافه کنید تا کلیدهای استاندارد ISIRI 9147 و نیم‌فاصله دقیق فعال شوند.
        </div>
      </div>
    </div>
  );
};
