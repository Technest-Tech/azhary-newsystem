import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import { Subject } from '@/types';
import { toast } from '@/components/ui/Toast';

const SUBJECTS_KEYS = {
  all: ['subjects'] as const,
  paginated: (page: number, perPage: number) => ['subjects', { page, perPage }] as const,
  detail: (id: number | string) => ['subjects', id] as const,
};

export function useSubjects(page = 1, perPage = 15, paginate = true) {
  return useQuery({
    queryKey: paginate ? SUBJECTS_KEYS.paginated(page, perPage) : SUBJECTS_KEYS.all,
    queryFn: async () => {
      const { data } = await api.get('/admin/subjects', {
        params: paginate ? { page, per_page: perPage } : { paginate: false },
      });
      return data;
    },
  });
}
