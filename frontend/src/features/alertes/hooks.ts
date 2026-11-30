import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { alertesApi } from '@/api/alertes';
import { useApiPrete } from '@/auth/SessionContext';
import type { AlerteCreate, AlerteTraitement } from '@/types/alerte';

export function useAlertes(params?: {
  page?: number;
  size?: number;
  vergerId?: string;
  categorie?: string;
  statut?: string;
}) {
  const prete = useApiPrete();
  return useQuery({
    queryKey: ['alertes', params],
    queryFn: () => alertesApi.list(params),
    enabled: prete,
    placeholderData: (prev) => prev,
  });
}

export function useCreateAlerte() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: AlerteCreate) => alertesApi.create(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['alertes'] }),
  });
}

export function useTraiterAlerte() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: AlerteTraitement }) => alertesApi.traiter(id, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['alertes'] }),
  });
}
