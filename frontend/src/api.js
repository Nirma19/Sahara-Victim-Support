// Central API client for the deployed Sahara backend.
const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  'https://sahara-victim-support.onrender.com'
).replace(/\/+$/, '');

export function apiFetch(path, options = {}) {
  const url = /^https?:\/\//i.test(path)
    ? path
    : `${API_BASE_URL}${path.startsWith('/') ? '' : '/'}${path}`;

  return fetch(url, options);
}
