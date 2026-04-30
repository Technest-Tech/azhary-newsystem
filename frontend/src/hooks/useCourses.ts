import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import { Course, CourseAuditLog, PaginatedResponse } from '@/types';
import { toast } from '@/components/ui/Toast';

const COURSES_KEYS = {
  all: ['courses'] as const,
  list: (params?: Record<string, unknown>) => ['courses', 'list', params ?? {}] as const,
  detail: (id: number | string) => ['courses', id] as const,
  auditLog: (id: number | string) => ['courses', id, 'audit-log'] as const,
};

export interface CourseListParams {
  page?: number;
  per_page?: number;
  student_id?: number;
  teacher_id?: number;
  payment_cycle_id?: number;
  admin_status?: string;
  status?: string;
  search?: string;
  month?: string;       // "YYYY-MM" or numeric 1-12
  year?: number;
  date_from?: string;   // YYYY-MM-DD
  date_to?: string;     // YYYY-MM-DD
}

export function useCourses(params: CourseListParams = {}) {
  return useQuery<PaginatedResponse<Course>>({
    queryKey: COURSES_KEYS.list(params as Record<string, unknown>),
    queryFn: async () => {
      const { data } = await api.get('/admin/courses', { params });
      return data;
    },
  });
}

export interface CourseStats {
  total_courses: number;
  total_income: number;
  total_hours: number;
  total_minutes: number;
  avg_income_per_course: number;
  current_month_income: number;
  current_month_label: string;
  present_count: number;
  absent_count: number;
  free_count: number;
  pending_count: number;
}

export function useCourseStats(params: Omit<CourseListParams, 'page' | 'per_page'> = {}) {
  return useQuery<CourseStats>({
    queryKey: ['courses', 'stats', params],
    queryFn: async () => {
      const { data } = await api.get('/admin/courses/stats', { params });
      return data;
    },
  });
}

export interface CreateCoursePayload {
  student_id: number;
  teacher_id?: number;
  course_date: string;
  class_time?: string;
  duration_hours: number;
  duration_minutes: number;
  course_type?: string;
  status: 'Present' | 'Absent' | 'Late' | 'Free';
  homework?: string;
  evaluation_id?: number;
  content?: string;
  notes?: string;
  send_whatsapp?: boolean;
  souvenir_image?: File | null;
}

export function useCreateCourse() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateCoursePayload) => {
      const hasFile = payload.souvenir_image instanceof File;
      let data: Course;
      if (hasFile) {
        const fd = new FormData();
        for (const [k, v] of Object.entries(payload)) {
          if (v === undefined || v === null) continue;
          if (typeof v === 'boolean') fd.append(k, v ? '1' : '0');
          else if (v instanceof File) fd.append(k, v);
          else fd.append(k, String(v));
        }
        ({ data } = await api.post<Course>('/admin/courses', fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        }));
      } else {
        const { souvenir_image, ...rest } = payload;
        ({ data } = await api.post<Course>('/admin/courses', rest));
      }
      return data;
    },
    onSuccess: () => {
      toast.success('Course created');
      qc.invalidateQueries({ queryKey: COURSES_KEYS.all });
      qc.invalidateQueries({ queryKey: ['payment-cycles'] });
      qc.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to create course');
    },
  });
}

export function useOverrideLessonName() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, name, reason }: { id: number; name: string; reason: string }) => {
      const { data } = await api.patch(`/admin/courses/${id}/lesson-name`, { name, reason });
      return data as Course;
    },
    onSuccess: () => {
      toast.success('Lesson name updated');
      qc.invalidateQueries({ queryKey: COURSES_KEYS.all });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to update lesson name');
    },
  });
}

export function useResendWhatsApp() {
  return useMutation({
    mutationFn: async (id: number) => {
      const { data } = await api.post(`/admin/courses/${id}/whatsapp/send`);
      return data;
    },
    onSuccess: () => toast.success('WhatsApp report queued'),
    onError: (error: any) => toast.error(error.response?.data?.message || 'Failed to queue report'),
  });
}

export function useUpdateCourse() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<Course> }) => {
      const response = await api.patch(`/admin/courses/${id}`, data);
      return response.data as Course;
    },
    onSuccess: () => {
      toast.success('Course updated');
      qc.invalidateQueries({ queryKey: COURSES_KEYS.all });
      qc.invalidateQueries({ queryKey: ['payment-cycles'] });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to update course');
    },
  });
}

export function useDeleteCourse() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/admin/courses/${id}`);
    },
    onSuccess: () => {
      toast.success('Course deleted');
      qc.invalidateQueries({ queryKey: COURSES_KEYS.all });
      qc.invalidateQueries({ queryKey: ['payment-cycles'] });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to delete course');
    },
  });
}

export function useRestoreCourse() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      const { data } = await api.post(`/admin/courses/${id}/restore`);
      return data as Course;
    },
    onSuccess: () => {
      toast.success('Course restored');
      qc.invalidateQueries({ queryKey: COURSES_KEYS.all });
      qc.invalidateQueries({ queryKey: ['recovery'] });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to restore course');
    },
  });
}

export function useOverrideNValue() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, n_value_minutes, reason }: { id: number; n_value_minutes: number; reason: string }) => {
      const { data } = await api.patch(`/admin/courses/${id}/n-value`, { n_value_minutes, reason });
      return data as Course;
    },
    onSuccess: () => {
      toast.success('n_value overridden');
      qc.invalidateQueries({ queryKey: COURSES_KEYS.all });
      qc.invalidateQueries({ queryKey: ['payment-cycles'] });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to override n_value');
    },
  });
}

export function useMoveCourseCycle() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, target_payment_cycle_id, reason }: { id: number; target_payment_cycle_id: number; reason: string }) => {
      const { data } = await api.post(`/admin/courses/${id}/move-cycle`, { target_payment_cycle_id, reason });
      return data as Course;
    },
    onSuccess: () => {
      toast.success('Course moved');
      qc.invalidateQueries({ queryKey: COURSES_KEYS.all });
      qc.invalidateQueries({ queryKey: ['payment-cycles'] });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to move course');
    },
  });
}

export function useRevertCourseApproval() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, reason }: { id: number; reason: string }) => {
      const { data } = await api.post(`/admin/courses/${id}/revert-approval`, { reason });
      return data as Course;
    },
    onSuccess: () => {
      toast.success('Approval reverted');
      qc.invalidateQueries({ queryKey: COURSES_KEYS.all });
      qc.invalidateQueries({ queryKey: ['payment-cycles'] });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to revert approval');
    },
  });
}

export function useCourseAuditLog(id: number | null) {
  return useQuery<PaginatedResponse<CourseAuditLog>>({
    queryKey: id ? COURSES_KEYS.auditLog(id) : ['courses', 'audit-log', 'none'],
    enabled: !!id,
    queryFn: async () => {
      const { data } = await api.get(`/admin/courses/${id}/audit-log`);
      return data;
    },
  });
}
