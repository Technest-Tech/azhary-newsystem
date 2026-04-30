import { useQuery } from '@tanstack/react-query';
import api from '@/lib/api';

export interface AnalyticsSummary {
  total_hours: number;
  total_revenue: number;
  total_courses: number;
  avg_hours_per_course: number;
}

export interface MonthData {
  hours: number;
  revenue: number;
  courses: number;
}

export interface TeacherStat {
  teacher_id: number;
  name: string;
  hours: number;
  revenue: number;
  courses: number;
}

export interface DayStat {
  day: string;
  count: number;
  hours: number;
}

export interface FinancialStat {
  teacher_id: number;
  name: string;
  income: number;
  hours: number;
  courses: number;
  hourly_rate: number;
  teacher_rate_cost: number;
}

export interface TeacherOption {
  id: number;
  name: string;
}

export interface AnalyticsFilters {
  date_from: string;
  date_to: string;
  teacher_id: number | null;
}

export interface AnalyticsData {
  summary: AnalyticsSummary;
  hours_by_month: Record<string, MonthData>;
  top_teachers: TeacherStat[];
  courses_by_day: DayStat[];
  financial_stats: FinancialStat[];
  teachers: TeacherOption[];
  filters: AnalyticsFilters;
}

const ANALYTICS_KEYS = {
  filtered: (f: Record<string, string>) => ['analytics', f] as const,
};

export function useAnalytics(filters: { date_from?: string; date_to?: string; teacher_id?: string } = {}) {
  return useQuery<AnalyticsData>({
    queryKey: ANALYTICS_KEYS.filtered(filters as Record<string, string>),
    queryFn: async () => {
      const params: Record<string, string> = {};
      if (filters.date_from) params.date_from = filters.date_from;
      if (filters.date_to) params.date_to = filters.date_to;
      if (filters.teacher_id) params.teacher_id = filters.teacher_id;
      const { data } = await api.get('/admin/analytics', { params });
      return data;
    },
    staleTime: 1000 * 60 * 2,
  });
}
