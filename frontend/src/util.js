import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ApiError, getSession, subscribe } from './api.js';

/* ---------- hooks ---------- */

export const useSession = () => useSyncExternalStore(subscribe, getSession);

function parseHash() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (parts[0] === 'h' && /^\d+$/.test(parts[1] || '')) return { name: 'hackathon', id: Number(parts[1]), tab: parts[2] };
  return { name: 'home' };
}
export function useRoute() {
  const [route, setRoute] = useState(parseHash);
  useEffect(() => {
    const on = () => { setRoute(parseHash()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

/** Runs `fn` on mount and whenever deps change. `reload()` refetches without clearing data. */
export function useAsync(fn, deps) {
  const [s, setS] = useState({ data: null, error: null, loading: true });
  const seq = useRef(0);
  const fnRef = useRef(fn);
  fnRef.current = fn;

  const run = useCallback(async (silent) => {
    const mine = ++seq.current;
    if (!silent) setS((x) => ({ data: null, error: null, loading: true }));
    try {
      const data = await fnRef.current();
      if (mine === seq.current) setS({ data, error: null, loading: false });
    } catch (error) {
      if (mine === seq.current) setS((x) => ({ data: silent ? x.data : null, error, loading: false, silentError: silent }));
    }
  }, []);

  useEffect(() => { run(false); return () => { seq.current++; }; }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  return { ...s, reload: () => run(true), retry: () => run(false) };
}

export function useDebounced(value, ms = 250) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

/* ---------- formatting ---------- */

const dateFmt = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short' });
const dateYearFmt = new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', year: 'numeric' });
const timeFmt = new Intl.DateTimeFormat('en', { hour: '2-digit', minute: '2-digit' });

export function fmtRange(startIso, endIso) {
  const s = new Date(startIso), e = new Date(endIso);
  if (s.toDateString() === e.toDateString()) return `${dateYearFmt.format(s)}, ${timeFmt.format(s)}–${timeFmt.format(e)}`;
  return `${s.getFullYear() === e.getFullYear() ? dateFmt.format(s) : dateYearFmt.format(s)} – ${dateYearFmt.format(e)}`;
}
export const fmtDay = (iso) => dateYearFmt.format(new Date(iso));

export function relativeTo(iso) {
  const ms = new Date(iso).getTime() - Date.now();
  const days = Math.round(Math.abs(ms) / 86400000);
  if (days === 0) return 'today';
  return ms >= 0 ? `in ${days} day${days === 1 ? '' : 's'}` : `${days} day${days === 1 ? '' : 's'} ago`;
}

export const STATUS = {
  UPCOMING: { label: 'Upcoming', cls: 'st-upcoming' },
  ACTIVE: { label: 'Live', cls: 'st-active' },
  COMPLETED: { label: 'Finished', cls: 'st-done' },
};
export const ROLE_LABEL = { ORGANIZER: 'Organizer', PARTICIPANT: 'Participant', JUDGE: 'Judge' };

export const initials = (name) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join('');

export const errorText = (err) => (err instanceof ApiError ? err.message : 'Something went wrong. Try again.');

const pad = (n) => String(n).padStart(2, '0');
export const toLocalInput = (iso) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
export const fromLocalInput = (v) => new Date(v).toISOString();
