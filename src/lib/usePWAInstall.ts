import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type SWStatus = 'checking' | 'ready' | 'missing' | 'unsupported' | 'error';

export const PWA_STATUS_EVENT = 'kelidban:pwa-status';

let cachedDeferredPrompt: BeforeInstallPromptEvent | null = null;
const promptListeners = new Set<(event: BeforeInstallPromptEvent | null) => void>();

let lastSwError: string | null = null;

export function reportPWAError(error: unknown) {
  lastSwError = error instanceof Error ? error.message : String(error ?? 'خطای نامشخص');
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(PWA_STATUS_EVENT, { detail: { status: 'error' as SWStatus, error: lastSwError } }));
  }
}

export function reportPWAOfflineReady() {
  lastSwError = null;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(PWA_STATUS_EVENT, { detail: { status: 'ready' as SWStatus } }));
  }
}

// Capture beforeinstallprompt immediately at module load so fast cached loads never miss it.
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    cachedDeferredPrompt = e as BeforeInstallPromptEvent;
    promptListeners.forEach((cb) => cb(cachedDeferredPrompt));
  });

  window.addEventListener('appinstalled', () => {
    cachedDeferredPrompt = null;
    promptListeners.forEach((cb) => cb(null));
  });
}

function detectIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(
    () => cachedDeferredPrompt
  );
  const [isInstalled, setIsInstalled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true
    );
  });
  const [swStatus, setSwStatus] = useState<SWStatus>(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
      return 'unsupported';
    }
    return lastSwError ? 'error' : 'checking';
  });
  const [swError, setSwError] = useState<string | null>(lastSwError);

  const isInIframe = detectIframe();
  const isDev = Boolean(import.meta.env.DEV);

  useEffect(() => {
    const mq = window.matchMedia('(display-mode: standalone)');
    const updateStandalone = () => {
      const standalone =
        mq.matches ||
        (window.navigator as unknown as { standalone?: boolean }).standalone === true;
      setIsInstalled(standalone);
    };
    updateStandalone();
    mq.addEventListener?.('change', updateStandalone);

    const listener = (ev: BeforeInstallPromptEvent | null) => {
      setDeferredPrompt(ev);
    };
    promptListeners.add(listener);

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };
    window.addEventListener('appinstalled', handleAppInstalled);

    const handleStatusEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<{ status: SWStatus; error?: string }>).detail;
      if (detail?.status) {
        setSwStatus(detail.status);
        setSwError(detail.error ?? null);
      }
    };
    window.addEventListener(PWA_STATUS_EVENT, handleStatusEvent);

    let active = true;
    const inspectServiceWorker = async () => {
      if (!('serviceWorker' in navigator)) {
        if (active) setSwStatus('unsupported');
        return;
      }
      if (lastSwError) {
        if (active) {
          setSwStatus('error');
          setSwError(lastSwError);
        }
        return;
      }
      try {
        const reg = await navigator.serviceWorker.getRegistration();
        if (!active) return;
        if (reg && (reg.active || reg.installing || reg.waiting)) {
          setSwStatus('ready');
          setSwError(null);
        } else {
          setSwStatus('missing');
        }
      } catch (err) {
        if (!active) return;
        setSwStatus('error');
        setSwError(err instanceof Error ? err.message : String(err));
      }
    };

    void inspectServiceWorker();
    const timer = window.setTimeout(() => void inspectServiceWorker(), 1800);

    return () => {
      active = false;
      window.clearTimeout(timer);
      mq.removeEventListener?.('change', updateStandalone);
      promptListeners.delete(listener);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener(PWA_STATUS_EVENT, handleStatusEvent);
    };
  }, []);

  const install = async (): Promise<boolean> => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      cachedDeferredPrompt = null;
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isInIframe,
    isDev,
    swStatus,
    swError,
    install,
  };
}

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}
