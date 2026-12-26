import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, X } from 'lucide-react';
import {
  FINGER_INFO,
  KEYBOARD_LAYOUTS,
  findTargetKeyForChar,
  getMergedKeyMap,
  getPhysicalKeyDef,
  type TargetKeyInstruction,
} from '../data/keyboardLayouts';
import type {
  FingerId,
  KeyOverrideMap,
  KeyboardLayoutId,
  PracticeLanguage,
  SoundProfile,
} from '../types';
import { playKeySound } from '../lib/soundEngine';
import { HandGuide } from './HandGuide';
import { BidiGlyph } from './BidiText';

interface BeginnerBootcampProps {
  lang: PracticeLanguage;
  layoutId: KeyboardLayoutId;
  overrides?: KeyOverrideMap;
  theme: 'light' | 'dark';
  soundProfile: SoundProfile;
  onClose: () => void;
  onStartFirstLesson: (lang: PracticeLanguage) => void;
}

interface HomeKeySpec {
  code: string;
  charFa: string;
  charEn: string;
  finger: FingerId;
  isBump?: boolean;
  hintFa: string;
}

const HOME_ROW_CODES = [
  'KeyA',
  'KeyS',
  'KeyD',
  'KeyF',
  'KeyJ',
  'KeyK',
  'KeyL',
  'Semicolon',
] as const;

// Gentle practice sequence starting from the two tactile index bumps outward
const PLACEMENT_ORDER_CODES = [
  'KeyF',
  'KeyJ',
  'KeyD',
  'KeyK',
  'KeyS',
  'KeyL',
  'KeyA',
  'Semicolon',
];

function buildHomeRowKeys(
  lang: PracticeLanguage,
  layoutId: KeyboardLayoutId,
  overrides?: KeyOverrideMap
): HomeKeySpec[] {
  const keyMap = getMergedKeyMap(layoutId, overrides);
  const enBase = KEYBOARD_LAYOUTS['en-qwerty'].map;
  return HOME_ROW_CODES.map((code) => {
    const phys = getPhysicalKeyDef(code);
    const finger: FingerId = phys?.finger ?? 'l-index';
    const fingerInfo = FINGER_INFO[finger];
    const mapped = keyMap[code]?.normal || phys?.label || code;
    const latin = enBase[code]?.normal?.toUpperCase() || phys?.label || code;
    const isBump = code === 'KeyF' || code === 'KeyJ';
    return {
      code,
      charFa: lang === 'fa' ? mapped : latin,
      charEn: lang === 'en' ? mapped.toUpperCase() : latin,
      finger,
      isBump,
      hintFa: `${fingerInfo.labelFa}${isBump ? ' (برجستگی)' : ''}`,
    };
  });
}

function buildInstructionForSpec(spec: HomeKeySpec, lang: PracticeLanguage): TargetKeyInstruction {
  const fingerInfo = FINGER_INFO[spec.finger];
  const label = lang === 'fa' ? `${spec.charFa} (${spec.charEn})` : spec.charEn;
  return {
    code: spec.code,
    finger: spec.finger,
    hand: fingerInfo.hand,
    needsShift: false,
    shiftCode: null,
    shiftFinger: null,
    isZwnj: false,
    displayLabel: label,
  };
}

export const BeginnerBootcamp: React.FC<BeginnerBootcampProps> = ({
  lang,
  layoutId,
  overrides,
  theme,
  soundProfile,
  onClose,
  onStartFirstLesson,
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [hoveredCode, setHoveredCode] = useState<string>('KeyF');
  const [placementIdx, setPlacementIdx] = useState<number>(0);
  const [completedCodes, setCompletedCodes] = useState<Set<string>>(new Set());
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [spacePressed, setSpacePressed] = useState<boolean>(false);

  const homeRowKeys = useMemo(
    () => buildHomeRowKeys(lang, layoutId, overrides),
    [lang, layoutId, overrides]
  );

  const activePlacementCode = PLACEMENT_ORDER_CODES[placementIdx] ?? null;
  const activePlacementSpec = useMemo(
    () => homeRowKeys.find((k) => k.code === activePlacementCode) ?? null,
    [homeRowKeys, activePlacementCode]
  );

  const currentHandTarget = useMemo<TargetKeyInstruction | null>(() => {
    if (step === 1) {
      const spec = homeRowKeys.find((k) => k.code === hoveredCode) ?? homeRowKeys[3];
      return buildInstructionForSpec(spec, lang);
    }
    if (step === 2 && activePlacementSpec) {
      return buildInstructionForSpec(activePlacementSpec, lang);
    }
    if (step === 3) {
      return findTargetKeyForChar(' ', layoutId, overrides);
    }
    return null;
  }, [step, hoveredCode, homeRowKeys, activePlacementSpec, lang, layoutId, overrides]);

  // Listen to physical keys in steps 2 & 3
  useEffect(() => {
    if (step !== 2 && step !== 3) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'Space') e.preventDefault();

      if (step === 2 && activePlacementSpec) {
        if (e.code === activePlacementSpec.code) {
          playKeySound(soundProfile, 'ok');
          setCompletedCodes((prev) => {
            const next = new Set(prev);
            next.add(activePlacementSpec.code);
            return next;
          });
          setFeedback({
            kind: 'ok',
            text: `عالی! کلید «${lang === 'fa' ? activePlacementSpec.charFa : activePlacementSpec.charEn}» درست فشرده شد.`,
          });
          if (placementIdx + 1 >= PLACEMENT_ORDER_CODES.length) {
            window.setTimeout(() => {
              setFeedback(null);
              setStep(3);
            }, 450);
          } else {
            setPlacementIdx((i) => i + 1);
          }
        } else if (e.key.length === 1 || e.code === 'Space') {
          playKeySound(soundProfile, 'error');
          setFeedback({
            kind: 'err',
            text: `کلید اشتباه بود. دنبال «${lang === 'fa' ? activePlacementSpec.charFa : activePlacementSpec.charEn}» (${activePlacementSpec.hintFa}) بگردید.`,
          });
        }
      }

      if (step === 3 && e.code === 'Space') {
        playKeySound(soundProfile, 'space');
        setSpacePressed(true);
        setFeedback({
          kind: 'ok',
          text: 'آفرین! فاصله را همیشه با شست فشار دهید.',
        });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [step, activePlacementSpec, placementIdx, lang, soundProfile]);

  const stepTitles = [
    { num: 1, label: '۱. ردیف خانه' },
    { num: 2, label: '۲. تمرین عملی' },
    { num: 3, label: '۳. شست و فرم دست' },
    { num: 4, label: '۴. شروع تمرین' },
  ] as const;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="flex max-h-[92vh] w-full max-w-3xl flex-col gap-5 overflow-y-auto rounded-2xl border border-line bg-surface p-5 shadow-2xl sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
          <div>
            <h2 className="text-lg font-bold text-ink sm:text-xl">
              راهنمای تعاملی شروع از صفر ({lang === 'fa' ? 'فارسی' : 'English'})
            </h2>
            <p className="mt-1 text-xs text-ink-secondary">
              بدون زمان‌سنج و بدون عجله — فقط جای درست هر انگشت را روی کیبورد حس کنید.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1.5 text-ink-muted hover:bg-surface-muted hover:text-ink"
            aria-label="بستن راهنما"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Simple step indicator */}
        <div className="grid grid-cols-4 gap-2 text-center text-xs">
          {stepTitles.map((s) => (
            <button
              key={s.num}
              type="button"
              onClick={() => {
                setFeedback(null);
                setStep(s.num);
              }}
              className={`cursor-pointer rounded-lg border py-1.5 font-medium transition-colors ${
                step === s.num
                  ? 'border-accent bg-accent-soft text-accent font-semibold'
                  : step > s.num
                    ? 'border-ok/30 bg-ok-soft text-ok'
                    : 'border-line bg-surface-muted/40 text-ink-muted'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {/* Step Body */}
        {step === 1 && (
          <div className="flex flex-col gap-4">
            <p className="text-sm leading-7 text-ink-secondary">
              در تایپ ده‌انگشتی، همه چیز از <strong className="text-ink">ردیف وسط (ردیف خانه)</strong>{' '}
              شروع می‌شود. روی کیبورد واقعی خود دست بکشید؛ روی کلیدهای{' '}
              <strong className="text-ink">{lang === 'fa' ? '«ب» (F) و «ت» (J)' : 'F و J'}</strong>{' '}
              یک برجستگی کوچک وجود دارد. انگشت‌های اشاره را همیشه آنجا بگذارید و بقیه انگشت‌ها را کنارشان قرار دهید:
            </p>

            {/* Visual 8-Key Home Row Strip */}
            <div dir="ltr" className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
              {homeRowKeys.map((k, idx) => {
                const info = FINGER_INFO[k.finger];
                const active = hoveredCode === k.code;
                const color = theme === 'dark' ? info.colorDark : info.colorLight;
                const tint = theme === 'dark' ? info.tintDark : info.tintLight;
                return (
                  <React.Fragment key={k.code}>
                    {idx === 4 && <div className="hidden w-5 sm:block" aria-hidden="true" />}
                    <button
                      type="button"
                      onMouseEnter={() => setHoveredCode(k.code)}
                      onClick={() => {
                        setHoveredCode(k.code);
                        playKeySound(soundProfile, 'ok');
                      }}
                      style={{
                        backgroundColor: active ? color : tint,
                        borderColor: color,
                      }}
                      className={`relative flex h-16 w-14 cursor-pointer flex-col items-center justify-center rounded-xl border-2 transition-transform sm:h-18 sm:w-16 ${
                        active ? 'scale-105 text-white shadow-md' : 'text-ink'
                      }`}
                    >
                      <span className="text-lg font-bold">
                        <BidiGlyph char={lang === 'fa' ? k.charFa : k.charEn} lang={lang} />
                      </span>
                      <span dir="ltr" className="font-mono-num text-[10px] opacity-80">
                        {lang === 'fa' ? k.charEn : info.hand === 'left' ? 'چپ' : 'راست'}
                      </span>
                      {k.isBump && (
                        <span
                          className={`absolute bottom-1.5 h-1 w-4 rounded-full ${
                            active ? 'bg-white' : 'bg-ink/60'
                          }`}
                          title="برجستگی راهنمای انگشت اشاره"
                        />
                      )}
                    </button>
                  </React.Fragment>
                );
              })}
            </div>

            <HandGuide target={currentHandTarget} theme={theme} practiceLang={lang} />
          </div>
        )}

        {step === 2 && (
          <div className="flex flex-col gap-4">
            <div className="text-center">
              <p className="text-sm text-ink-secondary">
                بدون نگاه کردن به کیبورد، کلید مشخص‌شده را روی کیبورد واقعی خود فشار دهید:
              </p>
              {activePlacementSpec && (
                <div className="mt-2 flex items-center justify-center gap-3">
                  <span className="inline-flex h-16 min-w-16 items-center justify-center rounded-2xl border-2 border-accent bg-accent-soft px-4 text-3xl font-extrabold text-accent">
                    {lang === 'fa' ? activePlacementSpec.charFa : activePlacementSpec.charEn}
                  </span>
                  <div className="text-start text-xs text-ink-secondary">
                    <div className="font-bold text-ink">{activePlacementSpec.hintFa}</div>
                    <div className="font-mono-num text-ink-muted">
                      پیشرفت: {completedCodes.size} از {PLACEMENT_ORDER_CODES.length} کلید
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* 8-Key Checklist */}
            <div dir="ltr" className="flex flex-wrap items-center justify-center gap-2">
              {homeRowKeys.map((k, idx) => {
                const done = completedCodes.has(k.code);
                const current = activePlacementCode === k.code;
                return (
                  <React.Fragment key={k.code}>
                    {idx === 4 && <div className="hidden w-4 sm:block" aria-hidden="true" />}
                    <div
                      className={`flex h-11 w-11 items-center justify-center rounded-lg border text-sm font-bold ${
                        done
                          ? 'border-ok/40 bg-ok-soft text-ok'
                          : current
                            ? 'border-accent bg-accent-soft text-accent'
                            : 'border-line bg-surface-muted/40 text-ink-muted'
                      }`}
                    >
                      {done ? <CheckCircle2 className="h-4 w-4" /> : lang === 'fa' ? k.charFa : k.charEn}
                    </div>
                  </React.Fragment>
                );
              })}
            </div>

            {feedback && (
              <div
                className={`rounded-xl border px-3.5 py-2 text-center text-xs font-medium ${
                  feedback.kind === 'ok'
                    ? 'border-ok/30 bg-ok-soft text-ok'
                    : 'border-warn/40 bg-warn-soft text-warn'
                }`}
              >
                {feedback.text}
              </div>
            )}

            <HandGuide target={currentHandTarget} theme={theme} practiceLang={lang} />
          </div>
        )}

        {step === 3 && (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {[
                {
                  title: '۱. نگاه روی صفحه',
                  desc: 'حتی اگر کند تایپ می‌کنید، سعی کنید به جای کیبورد به مانیتور و راهنمای دست نگاه کنید.',
                },
                {
                  title: '۲. مچ دست راحت و صاف',
                  desc: 'مچ را به لبه میز فشار ندهید؛ انگشت‌ها کمی خمیده و آرام روی کلیدها قرار بگیرند.',
                },
                {
                  title: '۳. بازگشت به ردیف خانه',
                  desc: 'بعد از زدن هر کلید در ردیف بالا یا پایین، انگشت باید به جای اولیه خود برگردد.',
                },
              ].map((tip) => (
                <div key={tip.title} className="rounded-xl border border-line bg-surface-muted/40 p-3.5">
                  <div className="text-xs font-bold text-ink">{tip.title}</div>
                  <p className="mt-1 text-xs leading-5 text-ink-secondary">{tip.desc}</p>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-line bg-surface-muted/40 p-4 text-center">
              <p className="text-sm text-ink-secondary">
                حالا یک بار کلید <strong className="font-mono-num text-ink">Space</strong> (فاصله) را با{' '}
                <strong className="text-accent">شست دست چپ یا راست</strong> فشار دهید:
              </p>
              <div
                className={`mx-auto mt-3 inline-flex h-11 w-56 items-center justify-center rounded-xl border-2 font-mono-num text-sm font-bold transition-colors ${
                  spacePressed
                    ? 'border-ok bg-ok-soft text-ok'
                    : 'border-dashed border-accent bg-accent-soft text-accent'
                }`}
              >
                {spacePressed ? 'عالی! Space ثبت شد' : 'Space'}
              </div>
              {lang === 'fa' && (
                <p className="mt-3 text-xs text-ink-muted">
                  نکته فارسی: برای <strong className="text-ink">نیم‌فاصله</strong> (مثل «می‌روم») کافی است{' '}
                  <strong className="font-mono-num text-ink">Shift + Space</strong> را همزمان بزنید.
                </p>
              )}
              <div className="mt-3 rounded-lg border border-line bg-surface px-3 py-2 text-xs text-ink-secondary">
                قانون طلایی حرفه‌ای‌ها: برای کلیدهای دست راست، <strong className="text-ink">Shift چپ</strong> را نگه دارید و برای کلیدهای دست چپ از <strong className="text-ink">Shift راست</strong> استفاده کنید.
              </div>
            </div>

            <HandGuide target={currentHandTarget} theme={theme} practiceLang={lang} />
          </div>
        )}

        {step === 4 && (
          <div className="flex flex-col items-center gap-4 py-4 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-ok-soft text-ok">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h3 className="text-xl font-bold text-ink">شما آماده اولین تمرین واقعی هستید!</h3>
            <p className="max-w-md text-sm leading-7 text-ink-secondary">
              اولین درس ویژه تازه‌کارها فقط شامل <strong className="text-ink">۲ کلید</strong>{' '}
              ({homeRowKeys[3] && homeRowKeys[4] ? `«${homeRowKeys[3].charFa}» و «${homeRowKeys[4].charFa}»` : 'F و J'}) با سرعت هدف بسیار آرام است. پس از آن، هر بار فقط ۲ کلید جدید اضافه می‌شود.
            </p>
            <button
              type="button"
              onClick={() => onStartFirstLesson(lang)}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-accent px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-accent-hover"
            >
              <span>شروع اولین تمرین (فقط ۲ کلید)</span>
              <ArrowLeft className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Footer Navigation */}
        <div className="flex items-center justify-between border-t border-line pt-4">
          <button
            type="button"
            disabled={step === 1}
            onClick={() => {
              setFeedback(null);
              setStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3 | 4) : 1));
            }}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line px-3.5 py-2 text-xs font-medium text-ink disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ArrowRight className="h-3.5 w-3.5" />
            <span>مرحله قبل</span>
          </button>

          {step < 4 ? (
            <button
              type="button"
              onClick={() => {
                setFeedback(null);
                setStep((s) => (s < 4 ? ((s + 1) as 1 | 2 | 3 | 4) : 4));
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:bg-accent-hover"
            >
              <span>مرحله بعد</span>
              <ArrowLeft className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-lg px-3.5 py-2 text-xs font-medium text-ink-muted hover:text-ink"
            >
              بستن
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
