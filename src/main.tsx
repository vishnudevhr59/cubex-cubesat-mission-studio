import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Tier 1 Google Maps demo-project quota & auth failure listener
declare global {
  interface Window {
    gm_authFailure?: () => void;
    __gmpQuotaListenerInstalled?: boolean;
  }
}

if (typeof window !== 'undefined' && !window.__gmpQuotaListenerInstalled) {
  window.__gmpQuotaListenerInstalled = true;

  const notifyQuota = (source: string) => {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded', { detail: { source } }));
  };

  const prevAuthFail = window.gm_authFailure;
  window.gm_authFailure = () => {
    notifyQuota('gm_authFailure');
    if (typeof prevAuthFail === 'function') prevAuthFail();
  };

  const origConsoleError = console.error.bind(console);
  console.error = (...args: unknown[]) => {
    try {
      const joined = args.map((a) => (typeof a === 'string' ? a : String(a))).join(' ');
      if (/OverQuotaMapError|QuotaExceededError|RESOURCE_EXHAUSTED/i.test(joined)) {
        notifyQuota('console_error');
      }
    } catch {
      // ignore inspection error
    }
    origConsoleError(...args);
  };
}

createRoot(document.getElementById('root')!).render(<App />);
