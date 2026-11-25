// Thin API client + session store (usable from React via useSession).

const KEY_TOKEN = 'hackmate.token';
const KEY_USER = 'hackmate.user';
const KEY_API = 'hackmate.api';

const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k, v) => {
  try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* memory only */ }
};

// API base: ?api=http://host:8000/api overrides; otherwise same origin (/api).
function resolveBase() {
  const fromQuery = new URLSearchParams(location.search).get('api');
  if (fromQuery) write(KEY_API, fromQuery);
  return (read(KEY_API) || '/api').replace(/\/$/, '');
}
export const API_BASE = resolveBase();

export class ApiError extends Error {
  constructor(status, message, errors = []) {
    super(message);
    this.status = status;
    this.errors = errors;
  }
}

/* ---------- session store ---------- */

let state = {
  token: read(KEY_TOKEN),
  user: (() => { try { return JSON.parse(read(KEY_USER) || 'null'); } catch { return null; } })(),
};
const listeners = new Set();

export const getSession = () => state;
export const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

export function setSession(token, user) {
  state = { token, user };
  write(KEY_TOKEN, token);
  write(KEY_USER, user ? JSON.stringify(user) : null);
  listeners.forEach((fn) => fn());
}
export const clearSession = () => setSession(null, null);

/* ---------- requests ---------- */

export async function api(path, { method = 'GET', body, query } = {}) {
  const url = new URL(API_BASE + path, location.href);
  for (const [k, v] of Object.entries(query || {})) {
    if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v);
  }
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (state.token) headers.Authorization = `Bearer ${state.token}`;

  let res;
  try {
    res = await fetch(url, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check that the API is running.');
  }
  if (res.status === 204) return null;

  let data = null;
  try { data = await res.json(); } catch { /* empty body */ }

  if (!res.ok) {
    if (res.status === 401 && state.token) {
      clearSession();
      throw new ApiError(401, 'Your session has expired. Sign in again.');
    }
    throw new ApiError(res.status, data?.message || `Request failed (${res.status})`, data?.errors || []);
  }
  return data;
}

export const Api = {
  login: (email, password) => api('/auth/login', { method: 'POST', body: { email, password } }),
  register: (body) => api('/auth/register', { method: 'POST', body }),

  hackathons: (query) => api('/hackathons', { query }),
  hackathon: (id) => api(`/hackathons/${id}`),
  createHackathon: (body) => api('/hackathons', { method: 'POST', body }),
  updateHackathon: (id, body) => api(`/hackathons/${id}`, { method: 'PATCH', body }),
  deleteHackathon: (id) => api(`/hackathons/${id}`, { method: 'DELETE' }),
  judges: (id) => api(`/hackathons/${id}/judges`),
  assignJudge: (id, judgeId) => api(`/hackathons/${id}/judges`, { method: 'POST', body: { judgeId } }),
  leaderboard: (id) => api(`/hackathons/${id}/leaderboard`),

  teams: (id) => api(`/hackathons/${id}/teams`),
  createTeam: (id, name) => api(`/hackathons/${id}/teams`, { method: 'POST', body: { name } }),
  addMember: (teamId, userId) => api(`/teams/${teamId}/members`, { method: 'POST', body: { userId } }),
  removeMember: (teamId, userId) => api(`/teams/${teamId}/members/${userId}`, { method: 'DELETE' }),

  saveProject: (teamId, body) => api(`/teams/${teamId}/project`, { method: 'PUT', body }),
  reviews: (projectId) => api(`/projects/${projectId}/reviews`),
  review: (projectId, body) => api(`/projects/${projectId}/reviews`, { method: 'POST', body }),

  users: (role) => api('/users', { query: { role } }),
};
