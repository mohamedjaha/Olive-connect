import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { notificationsApi } from '@/api/notifications';
import type { Notification } from '@/types/notification';

/**
 * Cadence imposée par M5 (Fedi #3) : le client interroge le backend toutes les
 * 30 secondes. TanStack Query arrête le rappel quand l'onglet est en arrière-plan.
 */
export const INTERVALLE_NOTIFICATIONS_MS = 30_000;

/**
 * Notifications non lues du destinataire courant, rafraîchies par polling.
 *
 * La cloche n'affiche que les non lues (`GET /api/notifications/non-lues`),
 * conformément à M5 Fedi #2. Une erreur reste silencieuse côté UI : la navbar
 * ne doit pas casser si le backend est indisponible.
 */
export function useNotifications() {
  return useQuery({
    queryKey: ['notifications', 'non-lues'],
    queryFn: () => notificationsApi.nonLues(),
    refetchInterval: INTERVALLE_NOTIFICATIONS_MS,
    refetchIntervalInBackground: false,
    staleTime: 10_000,
    retry: 0,
  });
}

export function useMarquerNotificationLue() {
  const qc = useQueryClient();
  const cle = ['notifications', 'non-lues'];

  return useMutation({
    mutationFn: (id: string) => notificationsApi.marquerLue(id),
    onSuccess: (_, id) => {
      // La notification lue quitte la liste des non lues : on la retire tout de
      // suite pour que le compteur de la cloche baisse sans attendre le serveur.
      qc.setQueryData<Notification[]>(cle, (precedentes) =>
        precedentes?.filter((notification) => notification.id !== id),
      );
      void qc.invalidateQueries({ queryKey: cle });
    },
  });
}
