import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { tourneesApi } from '@/api/tournees';
import type {
  AvancementRequest,
  TourneeCreate,
} from '@/types/tournee';

/**
 * Tournées du destinataire courant, paginées côté client.
 * Le backend renvoie une liste simple ; le filtrage par statut / chef
 * d'équipe est appliqué ici.
 */
export function useTournees(params?: {
  page?: number;
  size?: number;
  statut?: string;
  chefEquipeId?: string;
  /** Permet de suspendre la lecture (ex. rôle sans accès aux tournées). */
  enabled?: boolean;
  refetchInterval?: number;
}) {
  return useQuery({
    queryKey: ['tournees', params],
    queryFn: () => tourneesApi.list(params),
    placeholderData: (prev) => prev,
    enabled: params?.enabled ?? true,
    refetchInterval: params?.refetchInterval,
  });
}

export function useTournee(id: string) {
  return useQuery({
    queryKey: ['tournees', id],
    queryFn: () => tourneesApi.get(id),
    enabled: !!id,
  });
}

export function useCreateTournee() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: TourneeCreate) => tourneesApi.create(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['tournees'] }),
  });
}

export function useMettreAJourAvancement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: AvancementRequest }) =>
      tourneesApi.mettreAJourAvancement(id, data),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: ['tournees'] });
      qc.invalidateQueries({ queryKey: ['tournees', id] });
    },
  });
}

export function useChefsEquipe(enabled = true) {
  return useQuery({
    queryKey: ['tournees', 'chefs-equipe'],
    queryFn: () => tourneesApi.chefsEquipe(),
    enabled,
    staleTime: 5 * 60_000,
  });
}

export function usePressoirs() {
  return useQuery({
    queryKey: ['tournees', 'pressoirs'],
    queryFn: () => tourneesApi.pressoirs(),
    staleTime: 5 * 60_000,
  });
}

/**
 * Ressources proposables dans le formulaire des tournées : uniquement les
 * OPERATIONNELLES (etat=OPERATIONNELLE côté API) et marquées disponibles.
 * Le backend vérifie en plus le créneau au moment de la réservation
 * (409 si chevauchement) — l'affichage ne propose que du disponible.
 */
export function useRessourcesDisponibles() {
  return useQuery({
    queryKey: ['tournees', 'ressources'],
    queryFn: () =>
      tourneesApi
        .ressources.list({ etat: 'OPERATIONNELLE' })
        .then((ressources) => ressources.filter((r) => r.disponible)),
    staleTime: 5 * 60_000,
  });
}

export function useVergersDisponibles(dateDebut: string, dateFin: string) {
  return useQuery({
    queryKey: ['vergers', 'disponibles', dateDebut, dateFin],
    queryFn: () => tourneesApi.vergersDisponibles(dateDebut, dateFin),
    enabled: !!dateDebut && !!dateFin,
    staleTime: 5 * 60_000,
  });
}
