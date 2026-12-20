import { createContext, useContext, useEffect, useState } from 'react';
import { api, setSignedOutHandler } from './lib/api.js';

const AppContext = createContext(null);
export const useApp = () => useContext(AppContext);

const DEFAULT_PREFS = { fontSize: 14, minimap: true, wordWrap: false, tabSize: 2 };

const stored = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};

export function AppProvider({ children }) {
  const [user, setUser] = useState(undefined);
  const [server, setServer] = useState({ googleClientId: '', aiReady: false });
  const [theme, setTheme] = useState(() => stored('cp.theme', matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  const [prefs, setPrefs] = useState(() => ({ ...DEFAULT_PREFS, ...stored('cp.prefs', {}) }));
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    setSignedOutHandler(() => setUser(null));
    api('/auth/me').then((d) => setUser(d.user)).catch(() => setUser(null));
    api('/auth/config').then(setServer).catch(() => {});
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('cp.theme', JSON.stringify(theme));
  }, [theme]);

  useEffect(() => localStorage.setItem('cp.prefs', JSON.stringify(prefs)), [prefs]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  const value = {
    user, setUser, server, theme, prefs,
    toggleTheme: () => setTheme((t) => (t === 'dark' ? 'light' : 'dark')),
    setPrefs: (patch) => setPrefs((p) => ({ ...p, ...patch })),
    notify: (text, bad = false) => setNotice({ text, bad }),
    fail: (error) => setNotice({ text: error.message, bad: true }),
    logout: async () => {
      await api('/auth/logout', { method: 'POST' });
      setUser(null);
    },
  };

  return (
    <AppContext.Provider value={value}>
      {children}
      <div aria-live="polite" className="position-fixed bottom-4 left-1-2 z--70 translate-x-1-2">
        {notice && (
          <div className={`card d-flex align-items-center gap-3 px-4 py-2 fs-sm shadow-lg ${notice.bad ? 'text-bad' : ''}`}>
            {notice.text}
            <button type="button" className="muted" onClick={() => setNotice(null)}>Dismiss</button>
          </div>
        )}
      </div>
    </AppContext.Provider>
  );
}
