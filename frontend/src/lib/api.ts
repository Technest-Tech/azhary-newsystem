// ===================================================================
// AZHARY ACADEMY — API Client
// Axios instance with Bearer token auth (Sanctum token-based)
// ===================================================================

import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from 'axios';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

// Create axios instance
const api: AxiosInstance = axios.create({
  baseURL: `${API_BASE_URL}/api/v1`,
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
  timeout: 30000,
});

// ===== Request Interceptor =====
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    // Add locale header
    const locale = typeof window !== 'undefined'
      ? localStorage.getItem('locale') || 'en'
      : 'en';
    config.headers.set('Accept-Language', locale);

    // Add Bearer token from localStorage
    if (typeof window !== 'undefined') {
      const token = localStorage.getItem('auth_token');
      if (token) {
        config.headers.set('Authorization', `Bearer ${token}`);
      }
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// ===== Response Interceptor =====
api.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    if (error.response) {
      const { status } = error.response;

      // Unauthenticated — clear all auth state then redirect to login
      if (status === 401) {
        if (typeof window !== 'undefined') {
          const currentPath = window.location.pathname;
          if (!currentPath.includes('/login')) {
            localStorage.removeItem('auth_token');
            localStorage.removeItem('azhary-auth'); // Zustand persist key
            window.location.href = '/login';
          }
        }
      }

      // Forbidden
      if (status === 403) {
        console.error('Access denied');
      }

      // Server error
      if (status >= 500) {
        console.error('Server error:', error.response.data);
      }
    }

    return Promise.reject(error);
  }
);

export default api;
