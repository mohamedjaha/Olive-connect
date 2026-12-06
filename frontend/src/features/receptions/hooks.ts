import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { receptionsApi } from '@/api/receptions';
import type {
  ReceptionConfirmation,
  ReceptionModification,
  ReceptionRequest,
  TransfertReception,
} from '@/types/reception';

/**
 * Réceptions visibles. Les filtres voyagent dans la clé de requête : changer
 * de pressoir ou de statut relance la lecture sans `refetch` manuel.
 */
export function useReceptions(filtres?: { pressoirId?: string; statut?: string }) {
  return useQuery({
    queryKey: ['receptions', filtres?.pressoirId ?? '', filtres?.statut ?? ''],
    queryFn: () => receptionsApi.list(filtres),
    placeholderData: (precedent) => precedent,
  });
}

export function useReception(id: string) {
  return useQuery({
    queryKey: ['receptions', 'detail', id],
    queryFn: () => receptionsApi.get(id),
    enabled: !!id,
  });
}

/**
 * Toute écriture invalide à la fois les réceptions et les pressoirs : un poids
 * prévu réserve de la capacité, une confirmation la libère.
 */
function useInvalidation() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ['receptions'] });
    qc.invalidateQueries({ queryKey: ['pressoirs'] });
  };
}

export function useCreerReception() {
  const invalider = useInvalidation();
  return useMutation({
    mutationFn: (data: ReceptionRequest) => receptionsApi.creer(data),
    onSuccess: invalider,
  });
}

export function useDestinationsReception() {
  return useQuery({
    queryKey: ['receptions', 'destinations'],
    queryFn: receptionsApi.destinations,
  });
}

export function useTransmettreReception() {
  const qc = useQueryClient();
  const invalider = useInvalidation();
  return useMutation({
    mutationFn: ({ tourneeId, donnees }: { tourneeId: string; donnees: TransfertReception }) =>
      receptionsApi.transmettre(tourneeId, donnees),
    onSuccess: () => {
      invalider();
      return qc.invalidateQueries({ queryKey: ['tournees'] });
    },
  });
}

export function useModifierReception() {
  const invalider = useInvalidation();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: ReceptionModification }) =>
      receptionsApi.modifier(id, data),
    onSuccess: invalider,
  });
}

export function useConfirmerReception() {
  const invalider = useInvalidation();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: ReceptionConfirmation }) =>
      receptionsApi.confirmer(id, data),
    onSuccess: invalider,
  });
}
