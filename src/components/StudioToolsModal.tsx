import React, { useRef, useState } from 'react';
import {
  X,
  Download,
  Upload,
  ShieldCheck,
  Users,
  Keyboard,
  Share2,
  Check,
  Plus,
  Trash2,
} from 'lucide-react';
import type {
  AmbientNoiseKind,
  AppSettings,
  CaretStyle,
  ColorPalette,
  FontChoice,
  KeyboardHardwareProfile,
  PersistedData,
  SoundProfile,
  TextSizeChoice,
  ThemeMode,
  UserProfileMeta,
} from '../types';
import { SOUND_PROFILE_LABELS, playKeySound } from '../lib/soundEngine';
import { AMBIENT_NOISE_LABELS } from '../lib/advancedMetrics';
import {
  exportProgressJson,
  exportSessionsCsv,
  parseAndValidateBackupJson,
} from '../lib/storage';
import { encodeChallengeLink } from '../lib/intelligenceEngine';

export type StudioToolsTab = 'prefs' | 'profiles' | 'data';

interface StudioToolsModalProps {
  open: boolean;
  initialTab: StudioToolsTab;
  data: PersistedData;
  profiles: UserProfileMeta[];
  activeProfileId: string;
  onClose: () => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onImportBackup: (imported: Partial<PersistedData>) => void;
  onSwitchProfile: (id: string) => void;
  onCreateProfile: (name: string) => void;
  onDeleteProfile: (id: string) => void;
  onSaveKeyboardProfile: (name: string) => void;
  onSelectKeyboardProfile: (profile: KeyboardHardwareProfile) => void;
  onResetSmartProfile?: () => void;
}

export const StudioToolsModal: React.FC<StudioToolsModalProps> = ({
  open,
  initialTab,
  data,
  profiles,
  activeProfileId,
  onClose,
  onUpdateSettings,
  onImportBackup,
  onSwitchProfile,
  onCreateProfile,
  onDeleteProfile,
  onSaveKeyboardProfile,
  onSelectKeyboardProfile,
  onResetSmartProfile,
}) => {
  const [tab, setTab] = useState<StudioToolsTab>(initialTab);
  const [newProfileName, setNewProfileName] = useState('');
  const [newKbName, setNewKbName] = useState('');
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [copiedChallenge, setCopiedChallenge] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (open) {
      setTab(initialTab);
      setImportStatus(null);
      setImportError(null);
      setCopiedChallenge(false);
    }
  }, [open, initialTab]);

  if (!open) return null;

  const { settings } = data;

  const handleFileImport = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? '');
      const res = parseAndValidateBackupJson(text);
      if (!res.ok || !res.data) {
        setImportError(res.errorFa ?? 'خطا در خواندن فایل.');
        setImportStatus(null);
        return;
      }
      onImportBackup(res.data);
      const count = Array.isArray(res.data.sessions) ? res.data.sessions.length : 0;
      setImportError(null);
      setImportStatus(`فایل معتبر است؛ ${count} جلسه با سوابق فعلی شما ادغام شد.`);
    };
    reader.readAsText(file);
  };

  const handleShareChallenge = async () => {
    const lang = settings.practiceLang;
    const recent = data.sessions.filter((s) => s.lang === lang);
    const targetWpm = recent.length
      ? Math.max(...recent.map((s) => s.wpm))
      : lang === 'fa'
        ? 30
        : 45;
    const link = encodeChallengeLink({
      id: `ch-${Date.now()}`,
      lang,
      targetWpm,
      creatorName: profiles.find((p) => p.id === activeProfileId)?.name,
      text:
        lang === 'fa'
          ? 'تایپ سریع و دقیق نتیجه‌ی تمرکز آرام و تمرین پیوسته است؛ آیا می‌توانی رکورد من را بشکنی؟'
          : 'Fast and accurate touch typing comes from calm focus and steady rhythm; can you beat my score?',
    });
    try {
      await navigator.clipboard.writeText(link);
      setCopiedChallenge(true);
      window.setTimeout(() => setCopiedChallenge(false), 2500);
    } catch {
      setImportStatus('کپی خودکار انجام نشد — دسترسی کلیپ‌بورد را بررسی کنید.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="تنظیمات و ابزارهای استودیو"
      >
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <div className="flex items-center gap-4">
            <h2 className="text-base font-bold text-ink">تنظیمات پیشرفته کلیدبان</h2>
            <div className="flex items-center rounded-xl bg-surface-muted p-1 text-xs">
              {(
                [
                  { id: 'prefs', label: 'ظاهر و صدا' },
                  { id: 'profiles', label: 'پروفایل‌ها' },
                  { id: 'data', label: 'داده و حریم خصوصی' },
                ] as { id: StudioToolsTab; label: string }[]
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`cursor-pointer rounded-lg px-3 py-1 font-medium transition-colors ${
                    tab === t.id ? 'bg-surface text-ink shadow-xs font-semibold' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1 text-ink-muted hover:bg-surface-muted hover:text-ink"
            aria-label="بستن"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[72vh] overflow-y-auto p-6">
          {/* Tab 1: Preferences, Sound, Typography & Ergonomics */}
          {tab === 'prefs' && (
            <div className="flex flex-col gap-5 text-xs">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="flex flex-col gap-1.5">
                  <span className="font-semibold text-ink">پوسته نمایش</span>
                  <select
                    value={settings.themeMode}
                    onChange={(e) => {
                      const mode = e.target.value as ThemeMode;
                      const prefersDark =
                        typeof window !== 'undefined' &&
                        window.matchMedia('(prefers-color-scheme: dark)').matches;
                      const nextTheme =
                        mode === 'auto' ? (prefersDark ? 'dark' : 'light') : mode;
                      onUpdateSettings({ themeMode: mode, theme: nextTheme });
                    }}
                    className="rounded-xl border border-line bg-surface-muted/50 px-3 py-2 text-ink focus:border-accent focus:outline-none"
                  >
                    <option value="light">روشن</option>
                    <option value="dark">تاریک</option>
                    <option value="auto">خودکار (هماهنگ با سیستم)</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-semibold text-ink">فونت متن تمرین</span>
                  <select
                    value={settings.fontChoice}
                    onChange={(e) => onUpdateSettings({ fontChoice: e.target.value as FontChoice })}
                    className="rounded-xl border border-line bg-surface-muted/50 px-3 py-2 text-ink focus:border-accent focus:outline-none"
                  >
                    <option value="vazirmatn">وزیرمتن (پیشنهادی)</option>
                    <option value="system">فونت پیش‌فرض سیستم</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-semibold text-ink">اندازه متن تمرین</span>
                  <select
                    value={settings.textSize}
                    onChange={(e) => onUpdateSettings({ textSize: e.target.value as TextSizeChoice })}
                    className="rounded-xl border border-line bg-surface-muted/50 px-3 py-2 text-ink focus:border-accent focus:outline-none"
                  >
                    <option value="md">معمولی</option>
                    <option value="lg">بزرگ</option>
                    <option value="xl">بسیار بزرگ</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-semibold text-ink">پروفایل صدای مکانیکی</span>
                  <select
                    value={settings.soundProfile}
                    onChange={(e) => {
                      const sp = e.target.value as SoundProfile;
                      onUpdateSettings({ soundProfile: sp });
                      if (sp !== 'off') playKeySound(sp, 'ok', settings.soundVolume);
                    }}
                    className="rounded-xl border border-line bg-surface-muted/50 px-3 py-2 text-ink focus:border-accent focus:outline-none"
                  >
                    {(Object.keys(SOUND_PROFILE_LABELS) as SoundProfile[]).map((sp) => (
                      <option key={sp} value={sp}>
                        {SOUND_PROFILE_LABELS[sp]}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-semibold text-ink">نویز تمرکز پس‌زمینه</span>
                  <select
                    value={settings.ambientNoise ?? 'off'}
                    onChange={(e) =>
                      onUpdateSettings({ ambientNoise: e.target.value as AmbientNoiseKind })
                    }
                    className="rounded-xl border border-line bg-surface-muted/50 px-3 py-2 text-ink focus:border-accent focus:outline-none"
                  >
                    {(Object.keys(AMBIENT_NOISE_LABELS) as AmbientNoiseKind[]).map((kind) => (
                      <option key={kind} value={kind}>
                        {AMBIENT_NOISE_LABELS[kind]}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-semibold text-ink">پالت رنگی</span>
                  <select
                    value={settings.colorPalette ?? 'default'}
                    onChange={(e) =>
                      onUpdateSettings({ colorPalette: e.target.value as ColorPalette })
                    }
                    className="rounded-xl border border-line bg-surface-muted/50 px-3 py-2 text-ink focus:border-accent focus:outline-none"
                  >
                    <option value="default">آبی کلاسیک</option>
                    <option value="paper">کاغذی گرم</option>
                    <option value="sage">سبز زیتونی</option>
                    <option value="slate">ذغالی مینیمال</option>
                    <option value="midnight">آبی شب</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-semibold text-ink">شکل مکان‌نما</span>
                  <select
                    value={settings.caretStyle ?? 'underline'}
                    onChange={(e) =>
                      onUpdateSettings({ caretStyle: e.target.value as CaretStyle })
                    }
                    className="rounded-xl border border-line bg-surface-muted/50 px-3 py-2 text-ink focus:border-accent focus:outline-none"
                  >
                    <option value="underline">خط زیرین</option>
                    <option value="bar">خط عمودی</option>
                    <option value="block">جعبه‌ای</option>
                  </select>
                </label>
              </div>

              <div className="flex flex-col gap-2 border-t border-line pt-4">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-ink">میزان بلندی صدا</span>
                  <span className="font-mono-num text-ink-muted">
                    {Math.round(settings.soundVolume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(settings.soundVolume * 100)}
                  onChange={(e) =>
                    onUpdateSettings({ soundVolume: Number(e.target.value) / 100 })
                  }
                  className="w-full accent-blue-600"
                />
              </div>

              <div className="grid grid-cols-1 gap-2.5 border-t border-line pt-4 sm:grid-cols-2">
                {[
                  {
                    label: 'پالت ایمن برای کوررنگی',
                    checked: settings.colorblindSafe,
                    onChange: (v: boolean) => onUpdateSettings({ colorblindSafe: v }),
                  },
                  {
                    label: 'فاصله‌گذاری دست‌ها (کیبورد Split)',
                    checked: settings.splitHands,
                    onChange: (v: boolean) => onUpdateSettings({ splitHands: v }),
                  },
                  {
                    label: 'تنظیم خودکار سرعت مترونوم',
                    checked: settings.autoMetronome,
                    onChange: (v: boolean) => onUpdateSettings({ autoMetronome: v }),
                  },
                  {
                    label: 'نمایش سایه رکورد قبلی در تمرین',
                    checked: settings.liveGhostEnabled,
                    onChange: (v: boolean) => onUpdateSettings({ liveGhostEnabled: v }),
                  },
                  {
                    label: 'یادآور استراحت ارگونومی (۲۰-۲۰-۲۰)',
                    checked: settings.breakGuardEnabled,
                    onChange: (v: boolean) => onUpdateSettings({ breakGuardEnabled: v }),
                  },
                  {
                    label: 'محو پنل‌ها حین تایپ',
                    checked: Boolean(settings.autoDimSidebars),
                    onChange: (v: boolean) => onUpdateSettings({ autoDimSidebars: v }),
                  },
                  {
                    label: 'محو کلمات تایپ‌شده',
                    checked: Boolean(settings.fadeTypedWords),
                    onChange: (v: boolean) => onUpdateSettings({ fadeTypedWords: v }),
                  },
                  {
                    label: 'حالت بدون Backspace',
                    checked: Boolean(settings.noBackspace),
                    onChange: (v: boolean) => onUpdateSettings({ noBackspace: v }),
                  },
                  {
                    label: 'صدای استریو چپ/راست (هدفون)',
                    checked: Boolean(settings.stereoSound),
                    onChange: (v: boolean) => onUpdateSettings({ stereoSound: v }),
                  },
                  {
                    label: 'تیک ملایم پایان کلمه درست',
                    checked: Boolean(settings.wordCompleteTick),
                    onChange: (v: boolean) => onUpdateSettings({ wordCompleteTick: v }),
                  },
                  {
                    label: 'حالت نوار تک‌خطی (Tape Mode)',
                    checked: Boolean(settings.tapeMode),
                    onChange: (v: boolean) => onUpdateSettings({ tapeMode: v }),
                  },
                  {
                    label: 'کمرنگ‌کردن کلمات غیرفعال (Focus Line)',
                    checked: Boolean(settings.focusLineOnly),
                    onChange: (v: boolean) => onUpdateSettings({ focusLineOnly: v }),
                  },
                  {
                    label: 'کنتراست بسیار بالا (AAA)',
                    checked: Boolean(settings.highContrast),
                    onChange: (v: boolean) => onUpdateSettings({ highContrast: v }),
                  },
                  {
                    label: 'فاصله بازتر حروف و خطوط',
                    checked: Boolean(settings.relaxedSpacing),
                    onChange: (v: boolean) => onUpdateSettings({ relaxedSpacing: v }),
                  },
                  {
                    label: 'رابط ساده‌شده مبتدی',
                    checked: settings.progressiveUi,
                    onChange: (v: boolean) => onUpdateSettings({ progressiveUi: v }),
                  },
                ].map((opt) => (
                  <label
                    key={opt.label}
                    className="flex cursor-pointer items-center justify-between rounded-xl border border-line bg-surface-muted/35 px-3.5 py-2.5"
                  >
                    <span className="text-ink-secondary">{opt.label}</span>
                    <input
                      type="checkbox"
                      checked={opt.checked}
                      onChange={(e) => opt.onChange(e.target.checked)}
                      className="h-4 w-4 accent-blue-600"
                    />
                  </label>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                <div>
                  <div className="font-semibold text-ink">یادآور روزانه تمرین</div>
                  <div className="text-[11px] text-ink-muted">
                    یک اعلان آرام محلی در مرورگر هنگام باز بودن برنامه.
                  </div>
                </div>
                <input
                  type="time"
                  value={settings.reminderTime ?? ''}
                  onChange={(e) => {
                    const val = e.target.value || null;
                    onUpdateSettings({ reminderTime: val });
                    if (val && typeof Notification !== 'undefined' && Notification.permission === 'default') {
                      Notification.requestPermission().catch(() => {});
                    }
                  }}
                  className="rounded-lg border border-line bg-surface-muted/50 px-3 py-1.5 font-mono-num text-ink"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                <span className="font-semibold text-ink">هدف روزانه (تعداد دور)</span>
                <div className="flex items-center gap-1 rounded-xl bg-surface-muted p-1">
                  {([2, 3, 5, 10] as const).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => onUpdateSettings({ dailyGoalSessions: g })}
                      className={`cursor-pointer rounded-lg px-2.5 py-1 font-mono-num text-xs font-semibold ${
                        (settings.dailyGoalSessions ?? 3) === g
                          ? 'bg-surface text-accent shadow-xs'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-line bg-surface-muted/40 p-4 leading-6 text-ink-secondary">
                <div className="mb-1 font-bold text-ink">نکته کوتاه ارگونومی نشستن</div>
                کمر صاف، زاویه آرنج نزدیک ۹۰ درجه، مچ دست‌ها معلق و هم‌راستا با ساعد، و فاصله چشم تا نمایشگر حدود ۵۵ تا ۷۰ سانتی‌متر.
              </div>
            </div>
          )}

          {/* Tab 2: Local User Profiles & Multiple Keyboard Hardware Profiles */}
          {tab === 'profiles' && (
            <div className="flex flex-col gap-6 text-xs">
              <div>
                <h3 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-ink">
                  <Users className="h-4 w-4 text-accent" />
                  پروفایل‌های محلی (بدون ثبت‌نام)
                </h3>
                <div className="flex flex-col gap-2">
                  {profiles.map((p) => {
                    const active = p.id === activeProfileId;
                    return (
                      <div
                        key={p.id}
                        className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 ${
                          active ? 'border-accent bg-accent-soft' : 'border-line bg-surface-muted/35'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onSwitchProfile(p.id)}
                          className="cursor-pointer font-semibold text-ink hover:text-accent"
                        >
                          {p.name}
                          {active && <span className="mr-2 text-[11px] text-accent">(فعال)</span>}
                        </button>
                        {p.id !== 'default' && (
                          <button
                            type="button"
                            onClick={() => onDeleteProfile(p.id)}
                            className="cursor-pointer rounded p-1 text-ink-muted hover:text-err"
                            title="حذف پروفایل"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
                <div className="mt-3 flex gap-2">
                  <input
                    type="text"
                    value={newProfileName}
                    onChange={(e) => setNewProfileName(e.target.value)}
                    placeholder="نام پروفایل جدید (مثلاً سارا یا محل کار)..."
                    className="flex-1 rounded-xl border border-line bg-surface px-3 py-2 text-ink focus:border-accent focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const clean = newProfileName.trim();
                      if (!clean) return;
                      onCreateProfile(clean);
                      setNewProfileName('');
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-accent px-4 py-2 font-semibold text-white hover:bg-accent-hover"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    افزودن
                  </button>
                </div>
              </div>

              <div className="border-t border-line pt-5">
                <h3 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-ink">
                  <Keyboard className="h-4 w-4 text-accent" />
                  پروفایل‌های کیبورد فیزیکی
                </h3>
                <p className="mb-3 text-[11px] text-ink-muted">
                  تنظیمات و کالیبراسیون لپ‌تاپ و کیبورد مکانیکی را جداگانه ذخیره کنید.
                </p>
                <div className="flex flex-col gap-2">
                  {data.keyboardProfiles.map((kb) => {
                    const active = kb.id === settings.activeKeyboardProfileId;
                    return (
                      <button
                        key={kb.id}
                        type="button"
                        onClick={() => onSelectKeyboardProfile(kb)}
                        className={`flex cursor-pointer items-center justify-between rounded-xl border px-3.5 py-2.5 text-start ${
                          active ? 'border-accent bg-accent-soft' : 'border-line bg-surface-muted/35 hover:border-line-strong'
                        }`}
                      >
                        <span className="font-semibold text-ink">{kb.name}</span>
                        <span className="font-mono-num text-[11px] text-ink-muted uppercase">
                          {kb.formFactor} · {kb.persianLayout.replace('fa-', '')}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <div className="mt-3 flex gap-2">
                  <input
                    type="text"
                    value={newKbName}
                    onChange={(e) => setNewKbName(e.target.value)}
                    placeholder="نام کیبورد (مثلاً مکانیکی خانه)..."
                    className="flex-1 rounded-xl border border-line bg-surface px-3 py-2 text-ink focus:border-accent focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const clean = newKbName.trim();
                      if (!clean) return;
                      onSaveKeyboardProfile(clean);
                      setNewKbName('');
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-line bg-surface-muted px-4 py-2 font-semibold text-ink hover:border-line-strong"
                  >
                    ذخیره تنظیم فعلی
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Tab 3: Backup, Import, CSV, Friend Challenge & Privacy */}
          {tab === 'data' && (
            <div className="flex flex-col gap-5 text-xs">
              <div className="flex items-start gap-3 rounded-xl border border-ok/35 bg-ok-soft/60 p-4 text-ok">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" />
                <div className="leading-6">
                  <div className="font-bold">حریم خصوصی ۱۰۰٪ محلی</div>
                  <p className="opacity-90">
                    هیچ ضربه کلید، متن تمرین یا سوابقی از کامپیوتر شما خارج نمی‌شود. تمام داده‌ها فقط در مرورگر خودتان نگهداری می‌شوند.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => exportProgressJson(data)}
                  className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-line bg-surface-muted/40 p-4 font-semibold text-ink transition-colors hover:border-accent/50"
                >
                  <Download className="h-5 w-5 text-accent" />
                  <span>پشتیبان JSON</span>
                </button>

                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-line bg-surface-muted/40 p-4 font-semibold text-ink transition-colors hover:border-accent/50"
                >
                  <Upload className="h-5 w-5 text-ok" />
                  <span>بازیابی و ادغام JSON</span>
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleFileImport(file);
                    e.target.value = '';
                  }}
                />

                <button
                  type="button"
                  onClick={() => exportSessionsCsv(data)}
                  className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-line bg-surface-muted/40 p-4 font-semibold text-ink transition-colors hover:border-accent/50"
                >
                  <Download className="h-5 w-5 text-warn" />
                  <span>خروجی اکسل (CSV)</span>
                </button>
              </div>

              {importStatus && (
                <div className="rounded-xl border border-ok/30 bg-ok-soft px-3.5 py-2.5 text-ok">
                  {importStatus}
                </div>
              )}
              {importError && (
                <div className="rounded-xl border border-err/30 bg-err-soft px-3.5 py-2.5 text-err">
                  {importError}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface-muted/35 p-4">
                <div>
                  <div className="font-bold text-ink">لینک چالش دوستان (بدون سرور)</div>
                  <p className="mt-0.5 text-[11px] text-ink-muted">
                    یک لینک آماده با رکورد و متن فعلی شما ساخته می‌شود تا با دوستانتان رقابت کنید.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleShareChallenge}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-accent px-4 py-2 font-semibold text-white hover:bg-accent-hover"
                >
                  {copiedChallenge ? <Check className="h-3.5 w-3.5" /> : <Share2 className="h-3.5 w-3.5" />}
                  <span>{copiedChallenge ? 'لینک کپی شد!' : 'کپی لینک چالش'}</span>
                </button>
              </div>

              {onResetSmartProfile && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warn/30 bg-warn-soft/40 p-4">
                  <div>
                    <div className="font-bold text-ink">بازنشانی آمار هوشمند</div>
                    <p className="mt-0.5 text-[11px] text-ink-muted">
                      داده کلیدهای ضعیف پاک می‌شود؛ تاریخچه جلسات حفظ می‌ماند.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onResetSmartProfile();
                      onClose();
                    }}
                    className="cursor-pointer rounded-xl border border-warn/40 bg-surface px-3.5 py-2 font-semibold text-warn hover:bg-warn-soft"
                  >
                    بازنشانی
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
