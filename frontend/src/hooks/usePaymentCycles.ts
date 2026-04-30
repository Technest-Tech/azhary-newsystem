import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import { PaginatedResponse, PaymentCycle, PaymentCycleStatus } from '@/types';
import { toast } from '@/components/ui/Toast';

const KEYS = {
  all: ['payment-cycles'] as const,
  list: (params?: Record<string, unknown>) => ['payment-cycles', 'list', params ?? {}] as const,
  detail: (id: number) => ['payment-cycles', id] as const,
};

export interface PaymentCycleListParams {
  page?: number;
  per_page?: number;
  student_id?: number;
  status?: PaymentCycleStatus;
}

export function usePaymentCycles(params: PaymentCycleListParams = {}) {
  return useQuery<PaginatedResponse<PaymentCycle>>({
    queryKey: KEYS.list(params as Record<string, unknown>),
    queryFn: async () => {
      const { data } = await api.get('/admin/payment-cycles', { params });
      return data;
    },
  });
}

export interface PaymentCycleStats {
  awaiting_count: number;
  awaiting_due: number;
  awaiting_total: number;
  partial_count: number;
  paid_this_month: number;
  paid_last_month: number;
  paid_this_month_label: string;
  active_count: number;
  paid_count: number;
}

export function usePaymentCycleStats() {
  return useQuery<PaymentCycleStats>({
    queryKey: ['payment-cycles', 'stats'],
    queryFn: async () => {
      const { data } = await api.get('/admin/payment-cycles/stats');
      return data;
    },
  });
}

export function usePaymentCycle(id: number | null) {
  return useQuery<PaymentCycle>({
    queryKey: id ? KEYS.detail(id) : ['payment-cycles', 'none'],
    enabled: !!id,
    queryFn: async () => {
      const { data } = await api.get(`/admin/payment-cycles/${id}`);
      return data;
    },
  });
}

export interface ActivatePaymentPayload {
  amount?: number;
  method?: string;
  reference?: string;
  note?: string;
  reason?: string;
}

export function useActivatePayment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: ActivatePaymentPayload & { id: number }) => {
      const { data } = await api.post(`/admin/payment-cycles/${id}/activate`, payload);
      return data as { cycle: PaymentCycle; active_cycle: PaymentCycle };
    },
    onSuccess: (data) => {
      const status = data.cycle?.status;
      toast.success(status === 'paid' ? 'Payment activated — cycle paid' : 'Partial payment recorded');
      qc.invalidateQueries({ queryKey: KEYS.all });
      qc.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to activate payment');
    },
  });
}

export function useForcePay() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: ActivatePaymentPayload & { id: number; amount: number; reason: string }) => {
      const { data } = await api.post(`/admin/payment-cycles/${id}/force-pay`, payload);
      return data as PaymentCycle;
    },
    onSuccess: () => {
      toast.success('Cycle force-paid');
      qc.invalidateQueries({ queryKey: KEYS.all });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to force-pay');
    },
  });
}

export function useRollbackActivation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, reason }: { id: number; reason: string }) => {
      const { data } = await api.post(`/admin/payment-cycles/${id}/rollback`, { reason });
      return data as PaymentCycle;
    },
    onSuccess: () => {
      toast.success('Payment activation rolled back');
      qc.invalidateQueries({ queryKey: KEYS.all });
      qc.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to roll back');
    },
  });
}

export function useUpdatePaymentCycle() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: { id: number; package_limit_hours?: number; package_rate_amount?: number; notes?: string; reason: string }) => {
      const { data } = await api.patch(`/admin/payment-cycles/${id}`, payload);
      return data as PaymentCycle;
    },
    onSuccess: () => {
      toast.success('Cycle updated');
      qc.invalidateQueries({ queryKey: KEYS.all });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to update cycle');
    },
  });
}
