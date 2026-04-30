import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import { Notification, NotificationType, PaginatedResponse } from '@/types';
import { toast } from '@/components/ui/Toast';

const KEYS = {
  all: ['notifications'] as const,
  list: (params?: Record<string, unknown>) => ['notifications', 'list', params ?? {}] as const,
};

export interface NotificationListParams {
  page?: number;
  per_page?: number;
  type?: NotificationType;
  unread_only?: boolean;
  pending_only?: boolean;
}

export function useNotifications(params: NotificationListParams = {}) {
  return useQuery<PaginatedResponse<Notification>>({
    queryKey: KEYS.list(params as Record<string, unknown>),
    queryFn: async () => {
      const { data } = await api.get('/admin/notifications', { params });
      return data;
    },
  });
}

export interface NotificationStats {
  pending_absences: number;
  auto_approvals: number;
  package_completions: number;
  unread: number;
  total: number;
}

export function useNotificationStats() {
  return useQuery<NotificationStats>({
    queryKey: ['notifications', 'stats'],
    queryFn: async () => {
      const { data } = await api.get('/admin/notifications/stats');
      return data;
    },
  });
}

export function useMarkNotificationRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      const { data } = await api.put(`/admin/notifications/${id}/read`);
      return data as Notification;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: KEYS.all }),
  });
}

export function useApproveNotification() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      const { data } = await api.post(`/admin/notifications/${id}/approve`);
      return data;
    },
    onSuccess: () => {
      toast.success('Absence approved');
      qc.invalidateQueries({ queryKey: KEYS.all });
      qc.invalidateQueries({ queryKey: ['courses'] });
      qc.invalidateQueries({ queryKey: ['payment-cycles'] });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to approve');
    },
  });
}

export function useRejectNotification() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, reason }: { id: number; reason?: string }) => {
      const { data } = await api.post(`/admin/notifications/${id}/reject`, { reason });
      return data;
    },
    onSuccess: () => {
      toast.success('Absence rejected');
      qc.invalidateQueries({ queryKey: KEYS.all });
      qc.invalidateQueries({ queryKey: ['courses'] });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to reject');
    },
  });
}

export function useDismissNotification() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/admin/notifications/${id}`);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: KEYS.all });
    },
  });
}
