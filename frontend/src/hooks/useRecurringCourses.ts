import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import { RecurringCourse } from '@/types';
import { toast } from '@/components/ui/Toast';

const RECURRING_COURSES_KEYS = {
  all: ['recurring_courses'] as const,
  detail: (id: number | string) => ['recurring_courses', id] as const,
};

export function useRecurringCourses() {
  return useQuery({
    queryKey: RECURRING_COURSES_KEYS.all,
    queryFn: async () => {
      const { data } = await api.get('/admin/recurring-courses');
      return data;
    },
  });
}

export function useCreateRecurringCourse() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (courseData: Partial<RecurringCourse>) => {
      const { data } = await api.post('/admin/recurring-courses', courseData);
      return data;
    },
    onSuccess: () => {
      toast.success('Recurring schedule created successfully');
      queryClient.invalidateQueries({ queryKey: RECURRING_COURSES_KEYS.all });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to create schedule');
    },
  });
}

export function useUpdateRecurringCourse() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string | number; data: Partial<RecurringCourse> }) => {
      const response = await api.put(`/admin/recurring-courses/${id}`, data);
      return response.data;
    },
    onSuccess: () => {
      toast.success('Schedule updated successfully');
      queryClient.invalidateQueries({ queryKey: RECURRING_COURSES_KEYS.all });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to update schedule');
    },
  });
}

export function useDeleteRecurringCourse() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string | number) => {
      await api.delete(`/admin/recurring-courses/${id}`);
    },
    onSuccess: () => {
      toast.success('Schedule deleted successfully');
      queryClient.invalidateQueries({ queryKey: RECURRING_COURSES_KEYS.all });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to delete schedule');
    },
  });
}
