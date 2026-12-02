import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ressourcesApi } from '@/api/ressources';
import type {
  RessourceCreate,
  RessourceUpdate,
} from '@/types/ressource';

/** Liste des ressources, rafraîchie après création / modification / suppression. */
export function useRessources(params?: {
  categorie?: string;
  etat?: string;
}) {
  return useQuery({
    queryKey: ['ressources', params],
    queryFn: () => ressourcesApi.list(params),
    placeholderData: (prev) => prev,
  });
}

export function useRessource(id: string) {
  return useQuery({
    queryKey: ['ressources', id],
    queryFn: () => ressourcesApi.get(id),
    enabled: !!id,
  });
}

export function useCreateRessource() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: RessourceCreate) => ressourcesApi.create(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['ressources'] }),
  });
}

export function useUpdateRessource() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: RessourceUpdate }) =>
      ressourcesApi.update(id, data),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: ['ressources'] });
      qc.invalidateQueries({ queryKey: ['ressources', id] });
    },
  });
}

export function useDeleteRessource() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => ressourcesApi.delete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['ressources'] }),
  });
}
