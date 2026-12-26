import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Keyboard,
  BarChart3,
  BookOpen,
  Gamepad2,
  SlidersHorizontal,
  Maximize2,
  Sun,
  Moon,
  Volume2,
  Download,
  Sparkles,
  Compass,
  Users,
  X,
} from 'lucide-react';
import type { NavTab, PracticeLanguage, PracticeMode } from '../types';

export interface CommandItem {
  id: string;
  label: string;
  group: string;
  shortcut?: string;
  icon: React.ReactNode;
  action: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (tab: NavTab, subTab?: 'lessons' | 'analytics') => void;
  onSelectMode: (mode: PracticeMode) => void;
  onToggleZen: () => void;
  onToggleTheme: () => void;
  onToggleSound: () => void;
  onStartPlacement: (lang: PracticeLanguage) => void;
  onStartMicroDose: () => void;
  onOpenBeginnerGuide: () => void;
  onOpenStudioTools: (tab: 'prefs' | 'profiles' | 'data') => void;
  onExportJson: () => void;
  onExportCsv: () => void;
  practiceLang: PracticeLanguage;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  onNavigate,
  onSelectMode,
  onToggleZen,
  onToggleTheme,
  onToggleSound,
  onStartPlacement,
  onStartMicroDose,
  onOpenBeginnerGuide,
  onOpenStudioTools,
  onExportJson,
  onExportCsv,
  practiceLang,
}) => {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const items: CommandItem[] = useMemo(
    () => [
      {
        id: 'nav-practice',
        label: 'رفتن به صفحه تمرین',
        group: 'بخش‌ها',
        icon: <Keyboard className="h-4 w-4" />,
        action: () => onNavigate('practice'),
      },
      {
        id: 'nav-lessons',
        label: 'رفتن به دوره‌ها و نقشه راه',
        group: 'بخش‌ها',
        icon: <BookOpen className="h-4 w-4" />,
        action: () => onNavigate('progress', 'lessons'),
      },
      {
        id: 'nav-analytics',
        label: 'تحلیل علمی و جایگاه جهانی',
        group: 'بخش‌ها',
        icon: <BarChart3 className="h-4 w-4" />,
        action: () => onNavigate('progress', 'analytics'),
      },
      {
        id: 'nav-games',
        label: 'بازی‌ها، چالش روزانه و شعر',
        group: 'بخش‌ها',
        icon: <Gamepad2 className="h-4 w-4" />,
        action: () => onNavigate('games'),
      },
      {
        id: 'nav-detect',
        label: 'تشخیص و کالیبراسیون کیبورد',
        group: 'بخش‌ها',
        icon: <SlidersHorizontal className="h-4 w-4" />,
        action: () => onNavigate('detect'),
      },
      {
        id: 'mode-micro',
        label: 'میکرو-تمرین هوشمند ۴۵ ثانیه‌ای',
        group: 'تمرین سریع',
        icon: <Sparkles className="h-4 w-4 text-accent" />,
        action: onStartMicroDose,
      },
      {
        id: 'mode-placement',
        label: `آزمون تعیین سطح ۶۰ ثانیه‌ای (${practiceLang === 'fa' ? 'فارسی' : 'انگلیسی'})`,
        group: 'تمرین سریع',
        icon: <Compass className="h-4 w-4 text-ok" />,
        action: () => onStartPlacement(practiceLang),
      },
      {
        id: 'mode-burst',
        label: 'حالت شتاب کوتاه (Burst Mode)',
        group: 'تمرین سریع',
        icon: <Sparkles className="h-4 w-4" />,
        action: () => onSelectMode('burst'),
      },
      {
        id: 'mode-dictation',
        label: 'حالت دیکته صوتی (TTS)',
        group: 'تمرین سریع',
        icon: <Volume2 className="h-4 w-4" />,
        action: () => onSelectMode('dictation'),
      },
      {
        id: 'mode-numpad',
        label: 'تمرین اعداد و Numpad',
        group: 'تمرین سریع',
        icon: <Keyboard className="h-4 w-4" />,
        action: () => onSelectMode('numpad'),
      },
      {
        id: 'mode-beginner',
        label: 'راهنمای تعاملی شروع از صفر',
        group: 'تمرین سریع',
        icon: <Compass className="h-4 w-4" />,
        action: onOpenBeginnerGuide,
      },
      {
        id: 'toggle-zen',
        label: 'تغییر حالت تمرکز مطلق (Zen Mode)',
        group: 'تنظیمات',
        shortcut: 'Alt+Z',
        icon: <Maximize2 className="h-4 w-4" />,
        action: onToggleZen,
      },
      {
        id: 'toggle-theme',
        label: 'تغییر پوسته روشن / تاریک',
        group: 'تنظیمات',
        icon: <Sun className="h-4 w-4" />,
        action: onToggleTheme,
      },
      {
        id: 'toggle-sound',
        label: 'روشن / خاموش کردن صدای کلید',
        group: 'تنظیمات',
        icon: <Volume2 className="h-4 w-4" />,
        action: onToggleSound,
      },
      {
        id: 'open-prefs',
        label: 'تنظیمات ظاهر، صدا و ارگونومی',
        group: 'تنظیمات',
        icon: <Moon className="h-4 w-4" />,
        action: () => onOpenStudioTools('prefs'),
      },
      {
        id: 'open-profiles',
        label: 'مدیریت پروفایل‌های کاربری و کیبورد',
        group: 'تنظیمات',
        icon: <Users className="h-4 w-4" />,
        action: () => onOpenStudioTools('profiles'),
      },
      {
        id: 'open-data',
        label: 'پشتیبان‌گیری، بازیابی و حریم خصوصی',
        group: 'داده‌ها',
        icon: <Download className="h-4 w-4" />,
        action: () => onOpenStudioTools('data'),
      },
      {
        id: 'export-json',
        label: 'دانلود پشتیبان JSON',
        group: 'داده‌ها',
        icon: <Download className="h-4 w-4" />,
        action: onExportJson,
      },
      {
        id: 'export-csv',
        label: 'خروجی اکسل (CSV)',
        group: 'داده‌ها',
        icon: <Download className="h-4 w-4" />,
        action: onExportCsv,
      },
    ],
    [
      onNavigate,
      onSelectMode,
      onToggleZen,
      onToggleTheme,
      onToggleSound,
      onStartPlacement,
      onStartMicroDose,
      onOpenBeginnerGuide,
      onOpenStudioTools,
      onExportJson,
      onExportCsv,
      practiceLang,
    ]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) => i.label.toLowerCase().includes(q) || i.group.toLowerCase().includes(q)
    );
  }, [items, query]);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIdx(0);
    window.setTimeout(() => inputRef.current?.focus(), 20);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIdx((i) => (filtered.length ? (i + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIdx((i) => (filtered.length ? (i - 1 + filtered.length) % filtered.length : 0));
      } else if (e.key === 'Enter' && filtered[activeIdx]) {
        e.preventDefault();
        filtered[activeIdx].action();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, filtered, activeIdx, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 pt-20 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="پالت فرمان سریع"
      >
        <div className="flex items-center gap-3 border-b border-line px-4 py-3">
          <Search className="h-4 w-4 text-ink-muted" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIdx(0);
            }}
            placeholder="جستجو در بخش‌ها، حالت‌های تمرین و تنظیمات..."
            className="w-full bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-md p-1 text-ink-muted hover:bg-surface-muted hover:text-ink"
            aria-label="بستن"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-ink-muted">
              موردی یافت نشد.
            </div>
          ) : (
            filtered.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onMouseEnter={() => setActiveIdx(idx)}
                onClick={() => {
                  item.action();
                  onClose();
                }}
                className={`flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 text-start text-xs transition-colors ${
                  idx === activeIdx
                    ? 'bg-accent-soft text-accent font-semibold'
                    : 'text-ink-secondary hover:bg-surface-muted/60'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                <span className="flex items-center gap-2 text-[11px] text-ink-muted">
                  <span>{item.group}</span>
                  {item.shortcut && (
                    <kbd dir="ltr" className="rounded bg-surface-muted px-1.5 py-0.5 font-mono text-[10px]">
                      {item.shortcut}
                    </kbd>
                  )}
                </span>
              </button>
            ))
          )}
        </div>

        <div className="flex items-center justify-between border-t border-line bg-surface-muted/40 px-4 py-2 text-[11px] text-ink-muted">
          <span>کلیدهای جهت‌نما و Enter برای اجرا</span>
          <kbd dir="ltr" className="font-mono">Esc</kbd>
        </div>
      </div>
    </div>
  );
};
