import { useQuery } from '@tanstack/react-query';
import api from '@/lib/api';

const REPORTS_KEYS = {
  notifications: (page: number) => ['reports_notifications', page] as const,
};

export function useNotificationLogs(page = 1, perPage = 50) {
  return useQuery({
    queryKey: REPORTS_KEYS.notifications(page),
    queryFn: async () => {
      const { data } = await api.get('/admin/reports/notifications', {
        params: { page, per_page: perPage },
      });
      return data;
    },
  });
}
