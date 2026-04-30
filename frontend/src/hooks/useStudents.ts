import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import { Student, StudentStats } from '@/types';
import { toast } from '@/components/ui/Toast';

const STUDENTS_KEYS = {
  all: ['students'] as const,
  paginated: (page: number, perPage: number) => ['students', { page, perPage }] as const,
  detail: (id: number | string) => ['students', id] as const,
};

export interface StudentsResponse {
  data: Student[];
  meta: {
    current_page: number;
    from: number | null;
    last_page: number;
    per_page: number;
    to: number | null;
    total: number;
  };
  stats: StudentStats;
}

export interface StudentFiltersInput {
  search?: string;
  teacher_id?: string | number;
  subject_id?: string | number;
  payment_status_id?: string | number;
  activity_status?: string;
}

export function useStudents(
  page = 1,
  perPage = 15,
  paginate = true,
  filters: StudentFiltersInput = {}
) {
  return useQuery<StudentsResponse>({
    queryKey: paginate
      ? [...STUDENTS_KEYS.paginated(page, perPage), filters]
      : STUDENTS_KEYS.all,
    queryFn: async () => {
      const { data } = await api.get('/admin/students', {
        params: paginate
          ? { page, per_page: perPage, ...filters }
          : { paginate: false, ...filters },
      });
      return data;
    },
  });
}

export function useStudent(id: number | string | null) {
  return useQuery<Student>({
    queryKey: STUDENTS_KEYS.detail(id ?? 0),
    enabled: !!id,
    queryFn: async () => {
      const { data } = await api.get(`/admin/students/${id}`);
      return (data?.data ?? data) as Student;
    },
  });
}

export function useCreateStudent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (studentData: Partial<Student> & { password?: string }) => {
      const formData = new FormData();
      Object.entries(studentData).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') {
          formData.append(key, value as string | Blob);
        }
      });
      const { data } = await api.post('/admin/students', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return data;
    },
    onSuccess: () => {
      toast.success('Student created successfully');
      queryClient.invalidateQueries({ queryKey: STUDENTS_KEYS.all });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to create student');
    },
  });
}

export function useUpdateStudent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      data,
    }: {
      id: string | number;
      data: Partial<Student> & { password?: string };
    }) => {
      const formData = new FormData();
      formData.append('_method', 'PUT');
      Object.entries(data).forEach(([key, value]) => {
        if (value !== undefined && value !== null && value !== '') {
          formData.append(key, value as string | Blob);
        }
      });
      const response = await api.post(`/admin/students/${id}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return response.data;
    },
    onSuccess: () => {
      toast.success('Student updated successfully');
      queryClient.invalidateQueries({ queryKey: STUDENTS_KEYS.all });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to update student');
    },
  });
}

export function useDeleteStudent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string | number) => {
      await api.delete(`/admin/students/${id}`);
    },
    onSuccess: () => {
      toast.success('Student deleted successfully');
      queryClient.invalidateQueries({ queryKey: STUDENTS_KEYS.all });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to delete student');
    },
  });
}

export function useStudentBilling(id: string | number) {
  return useQuery({
    queryKey: ['student_billing', id],
    queryFn: async () => {
      const { data } = await api.get(`/admin/students/${id}/billing`);
      return data;
    },
    enabled: !!id,
  });
}
