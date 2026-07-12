import axios from 'axios';

// In production, VITE_API_URL points at the deployed backend (e.g. Railway).
// Left unset (local dev), requests hit the Vite proxy at /api.
const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api' });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('af_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && !err.config.url.includes('/auth/')) {
      localStorage.removeItem('af_token');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

// Normalized error message helper for UI toasts/banners
export const errMsg = (e) => e.response?.data?.error || e.message || 'Something went wrong';
export const errDetails = (e) => e.response?.data?.details;

export default api;
