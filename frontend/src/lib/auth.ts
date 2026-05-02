// ===================================================================
// AZHARY ACADEMY — Auth Store (Zustand)
// Sanctum token-based authentication
// ===================================================================

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import api from './api';
import type { AuthUser, LoginCredentials } from '@/types';

interface AuthState {
  user: AuthUser | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;

  // Actions
  login: (credentials: LoginCredentials) => Promise<'admin' | 'teacher'>;
  logout: () => Promise<void>;
  fetchUser: (role: 'admin' | 'teacher') => Promise<void>;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      isLoading: false,
      error: null,

      login: async (credentials: LoginCredentials) => {
        set({ isLoading: true, error: null });
        try {
          // Attempt admin login first
          try {
            const response = await api.post('/admin/login', credentials);
            const { token, data } = response.data;
            const user: AuthUser = { ...data, role: 'admin' };
            if (typeof window !== 'undefined') localStorage.setItem('auth_token', token);
            set({ user, token, isAuthenticated: true, isLoading: false, error: null });
            return 'admin';
          } catch (adminError: any) {
            // If the error is 422 (credentials don't match), try teacher login
            if (adminError.response?.status === 422) {
              const response = await api.post('/teacher/login', credentials);
              const { token, data } = response.data;
              const user: AuthUser = { ...data, role: 'teacher' };
              if (typeof window !== 'undefined') localStorage.setItem('auth_token', token);
              set({ user, token, isAuthenticated: true, isLoading: false, error: null });
              return 'teacher';
            }
            throw adminError;
          }
        } catch (error: unknown) {
          const message =
            error && typeof error === 'object' && 'response' in error
              ? (error as any).response?.data?.message || 'Login failed'
              : 'Network error. Please try again.';
          set({ isLoading: false, error: message });
          throw error;
        }
      },

      logout: async () => {
        try {
          const role = get().user?.role;
          const endpoint = role === 'teacher' ? '/teacher/logout' : '/admin/logout';
          await api.post(endpoint);
        } catch {
          // Ignore logout errors
        } finally {
          if (typeof window !== 'undefined') {
            localStorage.removeItem('auth_token');
          }
          set({
            user: null,
            token: null,
            isAuthenticated: false,
            isLoading: false,
            error: null,
          });
        }
      },

      fetchUser: async (role: 'admin' | 'teacher') => {
        set({ isLoading: true });
        try {
          const endpoint = role === 'admin' ? '/admin/me' : '/teacher/me';
          const response = await api.get(endpoint);
          set({
            user: { ...response.data.data, role },
            isAuthenticated: true,
            isLoading: false,
          });
        } catch {
          if (typeof window !== 'undefined') {
            localStorage.removeItem('auth_token');
            localStorage.removeItem('azhary-auth');
          }
          set({
            user: null,
            token: null,
            isAuthenticated: false,
            isLoading: false,
          });
        }
      },

      clearError: () => set({ error: null }),
    }),
    {
      name: 'azhary-auth',
      partialize: (state) => ({
        user: state.user,
        token: state.token,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);
