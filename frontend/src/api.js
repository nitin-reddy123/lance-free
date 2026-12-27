const BASE = import.meta.env.VITE_API_URL || '';
export const getToken = () => localStorage.getItem('lf_token');
export const setToken = (t) => (t ? localStorage.setItem('lf_token', t) : localStorage.removeItem('lf_token'));
export async function api(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}) },
    ...options,
    body: options.body ? JSON.stringify(options.body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}
