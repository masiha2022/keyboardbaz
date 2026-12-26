import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, ExternalLink, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../lib/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'footer' | 'sidebar';
  onBeforeGuide?: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'footer',
  onBeforeGuide,
}) => {
  const { isInstallable, isInstalled, isInIframe, isDev, swStatus, swError, install } =
    usePWAInstall();
  const [showGuide, setShowGuide] = useState<boolean>(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    onBeforeGuide?.();
    setShowGuide(true);
  };

  const buttonClass =
    variant === 'sidebar'
      ? 'flex w-full cursor-pointer items-center justify-between rounded-lg border border-line bg-surface-muted/50 px-3 py-2 text-xs font-medium text-ink transition-colors hover:border-accent/50 hover:text-accent'
      : 'inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-accent/50 hover:text-accent';

  const currentUrl = typeof window !== 'undefined' ? window.location.href : '/';

  const diagReason = isInIframe
    ? 'برنامه در حال حاضر داخل قاب پیش‌نمایش (iframe) باز شده است؛ مرورگرها در این حالت امکان نصب مستقیم را مسدود می‌کنند.'
    : isDev
      ? 'نسخه پیش‌نمایش توسعه (Dev) فایل‌های آفلاین را به‌صورت کامل بسته‌بندی نمی‌کند؛ برای نصب و کارکرد آفلاین واقعی از لینک منتشرشده (Published / Shared) استفاده کنید.'
      : swStatus === 'unsupported'
        ? 'مرورگر فعلی از Service Worker پشتیبانی نمی‌کند.'
        : swStatus === 'error'
          ? `ثبت سرویس‌ورکر آفلاین با خطا روبه‌رو شد${swError ? `: ${swError}` : '.'}`
          : swStatus === 'missing'
            ? 'سرویس‌ورکر آفلاین هنوز فعال نشده است؛ صفحه را یک‌بار تازه‌سازی (Refresh) کنید و مطمئن شوید روی آدرس HTTPS هستید.'
            : 'در این مرورگر فرمان نصب خودکار فعال نشده است؛ می‌توانید از منوی مرورگر نصب را انجام دهید.';

  return (
    <>
      <button type="button" onClick={handleClick} className={buttonClass}>
        <span className="inline-flex items-center gap-1.5">
          <Download className="h-3.5 w-3.5 text-accent" />
          <span>نصب آفلاین</span>
        </span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-line bg-surface p-5 shadow-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-line pb-3">
              <div>
                <h3 className="text-base font-bold text-ink">نصب کلیدبان برای استفاده آفلاین</h3>
                <p className="mt-0.5 text-xs text-ink-muted">
                  پس از نصب روی نسخه منتشرشده، برنامه بدون اینترنت و مثل یک اپ مستقل اجرا می‌شود.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="cursor-pointer rounded-lg p-1 text-ink-muted hover:bg-surface-muted hover:text-ink"
                aria-label="بستن"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex items-start gap-2 rounded-xl border border-warn/40 bg-warn-soft p-3 text-xs leading-6 text-warn">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <div className="font-semibold">علت فعال نشدن نصب مستقیم در این لحظه:</div>
                <p className="mt-0.5 text-ink-secondary">{diagReason}</p>
              </div>
            </div>

            {swStatus === 'ready' && !isDev && (
              <div className="mt-2.5 flex items-center gap-2 rounded-lg border border-ok/30 bg-ok/10 px-3 py-2 text-xs text-ok">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span>فایل‌های آفلاین در این تب کش و آماده استفاده هستند.</span>
              </div>
            )}

            <ol className="mt-4 flex flex-col gap-2 text-xs leading-6 text-ink-secondary">
              <li>
                ۱. اگر در پیش‌نمایش هستید، ابتدا نسخه <strong className="text-ink">منتشرشده</strong> را در یک تب مستقل در <strong className="text-ink">Chrome</strong> یا <strong className="text-ink">Edge</strong> باز کنید.
              </li>
              <li>
                ۲. روی آیکون <strong className="text-ink">نصب (Install)</strong> در سمت راست نوار آدرس کلیک کنید، یا از منوی سه‌نقطه گزینه <strong className="text-ink">Install app / نصب کلیدبان</strong> را بزنید.
              </li>
              <li>
                ۳. در <strong className="text-ink">Safari (macOS)</strong> از منوی <strong className="text-ink">File → Add to Dock</strong> استفاده کنید.
              </li>
            </ol>

            <div className="mt-5 flex items-center gap-2">
              {isInIframe && (
                <a
                  href={currentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface-muted/60 py-2.5 text-xs font-semibold text-ink transition-colors hover:border-accent/50 hover:text-accent"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>باز کردن در تب مستقل</span>
                </a>
              )}
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="flex-1 cursor-pointer rounded-xl bg-accent py-2.5 text-xs font-semibold text-white hover:bg-accent-hover"
              >
                متوجه شدم
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 right-4 z-40 flex items-center gap-2 rounded-xl border border-warn/40 bg-warn-soft px-3.5 py-2 text-xs font-medium text-warn shadow-md">
      <WifiOff className="h-3.5 w-3.5" />
      <span>حالت آفلاین — تمام تمرین‌ها و پیشرفت محلی در دسترس است.</span>
    </div>
  );
};
