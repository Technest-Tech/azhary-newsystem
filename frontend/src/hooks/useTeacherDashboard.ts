import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import { Course, Student } from '@/types';
import { toast } from '@/components/ui/Toast';

const TEACHER_DASHBOARD_KEYS = {
  schedule: (page: number) => ['teacher_schedule', page] as const,
  students: (page: number) => ['teacher_students', page] as const,
};

export function useTeacherSchedule(page = 1, perPage = 50) {
  return useQuery({
    queryKey: TEACHER_DASHBOARD_KEYS.schedule(page),
    queryFn: async () => {
      const { data } = await api.get('/teacher/schedule', {
        params: { page, per_page: perPage },
      });
      return data;
    },
  });
}

export function useTeacherSubjects() {
  return useQuery({
    queryKey: ['teacher_subjects'],
    queryFn: async () => {
      const { data } = await api.get('/teacher/subjects');
      return data as Array<{ id: number; name: string }>;
    },
  });
}

export function useTeacherEvaluations() {
  return useQuery({
    queryKey: ['teacher_evaluations'],
    queryFn: async () => {
      const { data } = await api.get('/teacher/evaluations');
      return data as Array<{ id: number; name: string; max_percentage: number }>;
    },
  });
}

export function useTeacherStudents(page = 1, perPage = 50) {
  return useQuery({
    queryKey: TEACHER_DASHBOARD_KEYS.students(page),
    queryFn: async () => {
      const { data } = await api.get('/teacher/students', {
        params: { page, per_page: perPage },
      });
      return data;
    },
  });
}

export interface TeacherCourseListParams {
  page?: number;
  per_page?: number;
  student_id?: number;
  status?: string;
  admin_status?: string;
  search?: string;
  month?: string;
  year?: number;
  date_from?: string;
  date_to?: string;
}

/**
 * Paginated list of the authenticated teacher's course sessions. The teacher_id
 * filter is enforced server-side, so the params here mirror the admin courses
 * filters minus teacher_id.
 */
export function useTeacherCourses(params: TeacherCourseListParams = {}) {
  return useQuery({
    queryKey: ['teacher_courses', params],
    queryFn: async () => {
      const { data } = await api.get('/teacher/courses', { params });
      return data;
    },
  });
}

export interface TeacherCourseStats {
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

export function useTeacherCourseStats(params: Omit<TeacherCourseListParams, 'page' | 'per_page'> = {}) {
  return useQuery<TeacherCourseStats>({
    queryKey: ['teacher_courses_stats', params],
    queryFn: async () => {
      const { data } = await api.get('/teacher/courses/stats', { params });
      return data;
    },
  });
}

export function useUpdateTeacherCourse() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<Course> }) => {
      const response = await api.patch(`/teacher/courses/${id}`, data);
      return response.data as Course;
    },
    onSuccess: () => {
      toast.success('Course updated');
      qc.invalidateQueries({ queryKey: ['teacher_courses'] });
      qc.invalidateQueries({ queryKey: ['teacher_courses_stats'] });
      qc.invalidateQueries({ queryKey: ['teacher_schedule'] });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to update course');
    },
  });
}

export function useDeleteTeacherCourse() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/teacher/courses/${id}`);
    },
    onSuccess: () => {
      toast.success('Course deleted');
      qc.invalidateQueries({ queryKey: ['teacher_courses'] });
      qc.invalidateQueries({ queryKey: ['teacher_courses_stats'] });
      qc.invalidateQueries({ queryKey: ['teacher_schedule'] });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to delete course');
    },
  });
}

export function useSubmitEvaluation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string | number; data: FormData | any }) => {
      // If passing FormData (for image uploads), Laravel needs POST with _method=PUT
      const config = data instanceof FormData 
        ? { headers: { 'Content-Type': 'multipart/form-data' } } 
        : {};

      const response = await api.post(`/teacher/courses/${id}/evaluate`, data, config);
      return response.data;
    },
    onSuccess: () => {
      toast.success('Evaluation submitted successfully');
      // Invalidate all pages of the schedule to reflect the updated status/evaluation
      queryClient.invalidateQueries({ queryKey: ['teacher_schedule'] });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to submit evaluation');
    },
  });
}

export interface TeacherCreateCoursePayload {
  student_id: number;
  course_date: string;        // YYYY-MM-DD
  class_time?: string;        // HH:mm
  duration_hours: number;
  duration_minutes: number;
  course_type?: string;
  status: 'Present' | 'Absent' | 'Late' | 'Free';
  homework?: string;
  evaluation_id?: number | null;
  content?: string;
  notes?: string;
  send_whatsapp?: boolean;
  souvenir_image?: File | null;
}

export function useCreateTeacherCourse() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: TeacherCreateCoursePayload) => {
      const hasFile = payload.souvenir_image instanceof File;
      if (hasFile) {
        const fd = new FormData();
        Object.entries(payload).forEach(([k, v]) => {
          if (v === undefined || v === null) return;
          if (typeof v === 'boolean') fd.append(k, v ? '1' : '0');
          else if (v instanceof File) fd.append(k, v);
          else fd.append(k, String(v));
        });
        const { data } = await api.post('/teacher/courses', fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        return data;
      }
      const { souvenir_image, ...rest } = payload;
      const { data } = await api.post('/teacher/courses', rest);
      return data;
    },
    onSuccess: () => {
      toast.success('Course created');
      queryClient.invalidateQueries({ queryKey: ['teacher_schedule'] });
      queryClient.invalidateQueries({ queryKey: ['teacher_courses'] });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to create course');
    },
  });
}

export function useCreateRecurringCourse() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (data: any) => {
      const response = await api.post('/teacher/recurring-courses', data);
      return response.data;
    },
    onSuccess: () => {
      toast.success('Recurring courses created successfully');
      queryClient.invalidateQueries({ queryKey: ['teacher_schedule'] });
      queryClient.invalidateQueries({ queryKey: ['teacher_courses'] });
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.message || 'Failed to create recurring courses');
    },
  });
}
