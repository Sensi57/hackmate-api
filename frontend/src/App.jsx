import { useEffect, useState } from 'react';
import { clearSession } from './api.js';
import { AppProvider, useApp } from './app.jsx';
import Hackathon from './Hackathon.jsx';
import Home from './Home.jsx';
import { RegisterModal, SignInModal } from './modals.jsx';
import { ROLE_LABEL, useRoute, useSession } from './util.js';

const sysDark = () => window.matchMedia('(prefers-color-scheme: dark)').matches;

function useTheme() {
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem('hackmate.theme') || (sysDark() ? 'dark' : 'light'); } catch { return 'light'; }
  });
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem('hackmate.theme', theme); } catch { /* not persisted */ }
  }, [theme]);
  return [theme, () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))];
}

function ThemeToggle() {
  const [theme, toggle] = useTheme();
  const dark = theme === 'dark';
  return (
    <button className="theme-toggle" type="button" onClick={toggle} aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}>
      {dark ? (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
      ) : (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></svg>
      )}
    </button>
  );
}

function Topbar() {
  const { user } = useSession();
  const { openModal, toast } = useApp();
  return (
    <header className="topbar">
      <div className="topbar-in">
        <a className="brand" href="#/" aria-label="HackMate home">
          <span className="mark" aria-hidden="true">H</span>
          <span className="brand-name">HackMate</span>
        </a>
        <nav className="account" aria-label="Account">
          <ThemeToggle />
          {user ? (
            <>
              <span className="who"><strong>{user.name}</strong><span>{ROLE_LABEL[user.role]}</span></span>
              <button className="btn btn-ghost small" type="button" onClick={() => { clearSession(); toast('Signed out'); }}>Sign out</button>
            </>
          ) : (
            <>
              <button className="btn btn-ghost small" type="button" onClick={() => openModal(<SignInModal />, { label: 'Sign in' })}>Sign in</button>
              <button className="btn btn-primary small hide-sm" type="button" onClick={() => openModal(<RegisterModal />, { label: 'Create an account' })}>Create account</button>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

function Pages() {
  const route = useRoute();
  useEffect(() => { if (route.name === 'home') document.title = 'HackMate'; }, [route]);
  return (
    <main id="main" tabIndex={-1}>
      {route.name === 'hackathon'
        ? <Hackathon key={route.id} id={route.id} tab={route.tab} />
        : <Home />}
    </main>
  );
}

export default function App() {
  return (
    <AppProvider>
      <a className="skip" href="#main">Skip to content</a>
      <Topbar />
      <Pages />
      <footer className="foot">
        <span>HackMate</span>
        <a href="/docs" target="_blank" rel="noopener">API docs</a>
      </footer>
    </AppProvider>
  );
}
