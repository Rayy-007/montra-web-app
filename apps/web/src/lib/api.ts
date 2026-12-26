import axios from 'axios';
import { sanitizeSafeInternalPath } from './authRedirect';

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || '/api',
  withCredentials: true,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

const PUBLIC_AUTH_PATHS = ['/login', '/register', '/forgot-password', '/auth'];

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (typeof window !== 'undefined' && error.response?.status === 401) {
      const requestUrl = String(error.config?.url || '');
      const isAuthCheck = requestUrl.includes('/auth/me') || requestUrl.includes('/auth/login');
      const currentPath = window.location.pathname;
      const isOnAuthPage = PUBLIC_AUTH_PATHS.some((p) => currentPath.startsWith(p));

      if (!isAuthCheck && !isOnAuthPage) {
        const nextPath = sanitizeSafeInternalPath(
          `${window.location.pathname}${window.location.search}`,
          '/'
        );
        const query = nextPath !== '/' ? `?callbackUrl=${encodeURIComponent(nextPath)}` : '';
        window.location.href = `/login${query}`;
      }
    }
    return Promise.reject(error);
  }
);

export default api;
