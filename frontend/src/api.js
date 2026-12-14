import { mockApiFetch } from './mockApi';

const API_BASE = '/api';

export function isDemoMode() {
  return (
    import.meta.env.VITE_DEMO_MODE === 'true' ||
    (typeof window !== 'undefined' && window.location.hostname.endsWith('github.io'))
  );
}

export function getStoredToken() {
  return localStorage.getItem('swiftroute_token');
}

export function setStoredAuth(token, user) {
  if (token && user) {
    localStorage.setItem('swiftroute_token', token);
    localStorage.setItem('swiftroute_user', JSON.stringify(user));
  } else {
    localStorage.removeItem('swiftroute_token');
    localStorage.removeItem('swiftroute_user');
  }
}

export async function apiFetch(path, options = {}) {
  if (isDemoMode()) {
    return mockApiFetch(path, options);
  }

  const token = getStoredToken();
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}
