import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import { Teacher } from '@/types';
import { toast } from '@/components/ui/Toast';

const TEACHERS_KEYS = {
  all: ['teachers'] as const,
  paginated: (page: number, perPage: number, filters?: any) => ['teachers', { page, perPage, ...filters }] as const,
  detail: (id: number | string) => ['teachers', id] as const,
};

export function useTeachers(page = 1, perPage = 15, paginate = true, filters = {}) {
  return useQuery({
    queryKey: paginate ? TEACHERS_KEYS.paginated(page, perPage, filters) : TEACHERS_KEYS.all,
    queryFn: async () => {
      const { data } = await api.get('/admin/teachers', {
        params: paginate ? { page, per_page: perPage, ...filters } : { paginate: false, ...filters },
      });
      return data;
    },
  });
}

export function useCreateTeacher() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (teacherData: Partial<Teacher>) => {
      // Create FormData to handle potential file uploads
      const formData = new FormData();
      Object.entries(teacherData).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          formData.append(key, value as string | Blob);
        }
      });

      const { data } = await api.post('/admin/teachers', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return data;
    },
    onSuccess: () => {
      toast.success('Teacher created successfully');
      queryClient.invalidateQueries({ queryKey: TEACHERS_KEYS.all });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to create teacher');
    },
  });
}

export function useUpdateTeacher() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string | number; data: Partial<Teacher> }) => {
      const formData = new FormData();
      // Laravel needs _method=PUT when sending FormData
      formData.append('_method', 'PUT');
      
      Object.entries(data).forEach(([key, value]) => {
        if (value !== undefined && value !== null) {
          formData.append(key, value as string | Blob);
        }
      });

      const response = await api.post(`/admin/teachers/${id}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return response.data;
    },
    onSuccess: () => {
      toast.success('Teacher updated successfully');
      queryClient.invalidateQueries({ queryKey: TEACHERS_KEYS.all });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to update teacher');
    },
  });
}

export function useDeleteTeacher() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string | number) => {
      await api.delete(`/admin/teachers/${id}`);
    },
    onSuccess: () => {
      toast.success('Teacher deleted successfully');
      queryClient.invalidateQueries({ queryKey: TEACHERS_KEYS.all });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to delete teacher');
    },
  });
}
