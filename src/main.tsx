import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';
import {reportPWAError, reportPWAOfflineReady} from './lib/usePWAInstall';

if (typeof window !== 'undefined') {
  if (import.meta.env.PROD) {
    registerSW({
      immediate: true,
      onOfflineReady() {
        reportPWAOfflineReady();
      },
      onRegisterError(error) {
        reportPWAError(error);
      },
    });
  } else if ('serviceWorker' in navigator) {
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => {
        regs.forEach((reg) => {
          const url =
            reg.active?.scriptURL || reg.installing?.scriptURL || reg.waiting?.scriptURL || '';
          if (url.includes('dev-sw.js')) {
            void reg.unregister();
          }
        });
      })
      .catch(() => {
        // Ignore service worker inspection errors in restricted iframes
      });
  }
}

createRoot(document.getElementById('root')!).render(<App />);
