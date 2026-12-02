import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { pressoirsApi } from '@/api/pressoirs';
import type { PressoirRequest } from '@/types/pressoir';

/** Liste des pressoirs visibles par l'utilisateur connecté. */
export function usePressoirs() {
  return useQuery({
    queryKey: ['pressoirs'],
    queryFn: () => pressoirsApi.list(),
    placeholderData: (precedent) => precedent,
  });
}

export function usePressoir(id: string) {
  return useQuery({
    queryKey: ['pressoirs', id],
    queryFn: () => pressoirsApi.get(id),
    enabled: !!id,
  });
}

export function useCreatePressoir() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: PressoirRequest) => pressoirsApi.create(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['pressoirs'] }),
  });
}

export function useUpdatePressoir() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: PressoirRequest }) =>
      pressoirsApi.update(id, data),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: ['pressoirs'] });
      qc.invalidateQueries({ queryKey: ['pressoirs', id] });
    },
  });
}

/** Ajustement de la capacité (ADMIN, RESPONSABLE_PRESSOIR). */
export function useModifierCapacite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, capaciteTotaleKg }: { id: string; capaciteTotaleKg: number }) =>
      pressoirsApi.modifierCapacite(id, capaciteTotaleKg),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: ['pressoirs'] });
      qc.invalidateQueries({ queryKey: ['pressoirs', id] });
    },
  });
}

export function useSupprimerPressoir() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => pressoirsApi.supprimer(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['pressoirs'] }),
  });
}
