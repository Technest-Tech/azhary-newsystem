import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import { CourseAuditLog, PaginatedResponse, RecoveryDashboard } from '@/types';
import { toast } from '@/components/ui/Toast';

export function useRecoveryDashboard() {
  return useQuery<RecoveryDashboard>({
    queryKey: ['recovery'],
    queryFn: async () => {
      const { data } = await api.get('/admin/recovery');
      return data;
    },
  });
}

export function useRestoreStudent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      const { data } = await api.post(`/admin/recovery/students/${id}`);
      return data;
    },
    onSuccess: () => {
      toast.success('Student restored');
      qc.invalidateQueries({ queryKey: ['recovery'] });
      qc.invalidateQueries({ queryKey: ['students'] });
    },
  });
}

export function useRestoreTeacher() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      const { data } = await api.post(`/admin/recovery/teachers/${id}`);
      return data;
    },
    onSuccess: () => {
      toast.success('Teacher restored');
      qc.invalidateQueries({ queryKey: ['recovery'] });
      qc.invalidateQueries({ queryKey: ['teachers'] });
    },
  });
}

export interface AuditLogParams {
  page?: number;
  per_page?: number;
  course_id?: number;
  payment_cycle_id?: number;
  action?: string;
  actor_type?: string;
  actor_id?: number;
  since?: string;
}

export function useAuditLog(params: AuditLogParams = {}) {
  return useQuery<PaginatedResponse<CourseAuditLog>>({
    queryKey: ['audit-log', params],
    queryFn: async () => {
      const { data } = await api.get('/admin/audit-log', { params });
      return data;
    },
  });
}
