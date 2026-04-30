import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import { Subject, Evaluation, PaymentStatus } from '@/types';
import { toast } from '@/components/ui/Toast';

// ============================================================================
// Subjects Hooks
// ============================================================================
const SUBJECTS_KEYS = {
  all: ['subjects'] as const,
};

export function useSubjects() {
  return useQuery({
    queryKey: SUBJECTS_KEYS.all,
    queryFn: async () => {
      const { data } = await api.get('/admin/subjects');
      // Assume the backend wraps in { data: [...] } for paginated/resource responses
      return data.data || data;
    },
  });
}

export function useCreateSubject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<Subject>) => {
      const { data } = await api.post('/admin/subjects', payload);
      return data;
    },
    onSuccess: () => {
      toast.success('Subject created successfully');
      queryClient.invalidateQueries({ queryKey: SUBJECTS_KEYS.all });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to create subject');
    },
  });
}

export function useUpdateSubject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string | number; data: Partial<Subject> }) => {
      const response = await api.put(`/admin/subjects/${id}`, data);
      return response.data;
    },
    onSuccess: () => {
      toast.success('Subject updated successfully');
      queryClient.invalidateQueries({ queryKey: SUBJECTS_KEYS.all });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to update subject');
    },
  });
}

export function useDeleteSubject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string | number) => {
      await api.delete(`/admin/subjects/${id}`);
    },
    onSuccess: () => {
      toast.success('Subject deleted successfully');
      queryClient.invalidateQueries({ queryKey: SUBJECTS_KEYS.all });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to delete subject');
    },
  });
}

// ============================================================================
// Evaluations Hooks
// ============================================================================
const EVALUATIONS_KEYS = {
  all: ['evaluations'] as const,
};

export function useEvaluations() {
  return useQuery({
    queryKey: EVALUATIONS_KEYS.all,
    queryFn: async () => {
      const { data } = await api.get('/admin/evaluations');
      return data.data || data;
    },
  });
}

export function useCreateEvaluation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<Evaluation>) => {
      const { data } = await api.post('/admin/evaluations', payload);
      return data;
    },
    onSuccess: () => {
      toast.success('Evaluation created successfully');
      queryClient.invalidateQueries({ queryKey: EVALUATIONS_KEYS.all });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to create evaluation');
    },
  });
}

export function useUpdateEvaluation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string | number; data: Partial<Evaluation> }) => {
      const response = await api.put(`/admin/evaluations/${id}`, data);
      return response.data;
    },
    onSuccess: () => {
      toast.success('Evaluation updated successfully');
      queryClient.invalidateQueries({ queryKey: EVALUATIONS_KEYS.all });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to update evaluation');
    },
  });
}

export function useDeleteEvaluation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string | number) => {
      await api.delete(`/admin/evaluations/${id}`);
    },
    onSuccess: () => {
      toast.success('Evaluation deleted successfully');
      queryClient.invalidateQueries({ queryKey: EVALUATIONS_KEYS.all });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to delete evaluation');
    },
  });
}

// ============================================================================
// Payment Statuses Hooks
// ============================================================================
const PAYMENT_STATUS_KEYS = {
  all: ['payment_statuses'] as const,
};

export function usePaymentStatuses() {
  return useQuery({
    queryKey: PAYMENT_STATUS_KEYS.all,
    queryFn: async () => {
      const { data } = await api.get('/admin/payment-statuses');
      return data.data || data;
    },
  });
}

export function useCreatePaymentStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<PaymentStatus>) => {
      const { data } = await api.post('/admin/payment-statuses', payload);
      return data;
    },
    onSuccess: () => {
      toast.success('Payment status created successfully');
      queryClient.invalidateQueries({ queryKey: PAYMENT_STATUS_KEYS.all });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to create payment status');
    },
  });
}

export function useUpdatePaymentStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: string | number; data: Partial<PaymentStatus> }) => {
      const response = await api.put(`/admin/payment-statuses/${id}`, data);
      return response.data;
    },
    onSuccess: () => {
      toast.success('Payment status updated successfully');
      queryClient.invalidateQueries({ queryKey: PAYMENT_STATUS_KEYS.all });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to update payment status');
    },
  });
}

export function useDeletePaymentStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string | number) => {
      await api.delete(`/admin/payment-statuses/${id}`);
    },
    onSuccess: () => {
      toast.success('Payment status deleted successfully');
      queryClient.invalidateQueries({ queryKey: PAYMENT_STATUS_KEYS.all });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to delete payment status');
    },
  });
}
