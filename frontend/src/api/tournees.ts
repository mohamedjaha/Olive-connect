import { clientHttp } from './client';
import { paginerLocalement } from './pagination';
import type {
  AvancementRequest,
  ChefEquipe,
  PaginatedResponse,
  Tournee,
  TourneeCreate,
} from '@/types/tournee';
import type { Ressource } from '@/types/ressource';
import type { Pressoir } from '@/types/pressoir';
import type { VergerReferentiel as VergerRef } from '@/types/verger';

/**
 * Endpoints M6 F3 (Tournées).
 *
 * `GET /api/tournees` renvoie une liste simple (pas de `Page<T>` côté
 * backend) : la pagination est appliquée côté client.
 */
export const tourneesApi = {
  list: (params?: {
    page?: number;
    size?: number;
    statut?: string;
    chefEquipeId?: string;
  }) =>
    clientHttp.get<Tournee[]>('/tournees', {
      statut: params?.statut ?? undefined,
      chefEquipeId: params?.chefEquipeId ?? undefined,
    }).then((tournees) => {
      let filtrees = [...tournees];
      if (params?.statut) {
        filtrees = filtrees.filter((t) => t.statut === params.statut);
      }
      if (params?.chefEquipeId) {
        filtrees = filtrees.filter((t) => t.chefEquipeId === params.chefEquipeId);
      }
      return paginerLocalement(filtrees, params?.page, params?.size) as PaginatedResponse<Tournee>;
    }),

  get: (id: string) => clientHttp.get<Tournee>(`/tournees/${id}`),

  /** Création d'une tournée (dates, chef d'équipe, étapes vergers, ressources). */
  create: (data: TourneeCreate) => clientHttp.post<Tournee>('/tournees', data),

  /** Mise à jour de l'avancement par le chef d'équipe (PUT /{id}/avancement). */
  mettreAJourAvancement: (id: string, data: AvancementRequest) =>
    clientHttp.put<Tournee>(`/tournees/${id}/avancement`, data),

  /** Référentiel des chefs d'équipe. */
  chefsEquipe: () => clientHttp.get<ChefEquipe[]>('/referentiel/chefs-equipe'),

  /** Référentiel des pressoirs. */
  pressoirs: () => clientHttp.get<Pressoir[]>('/pressoirs'),

  /** Référentiel des ressources (pour la réservation). */
  ressources: {
    list: (params?: { type?: string; statut?: string }) =>
      clientHttp.get<Ressource[]>('/ressources', {
        type: params?.type ?? undefined,
        etat: params?.statut ?? undefined,
      }),
  },

  /** Vergers disponibles sur une période (pour la planification). */
  vergersDisponibles: (dateDebut: string, dateFin: string) =>
    clientHttp.get<VergerRef[]>('/vergers/disponibles', { dateDebut, dateFin }),
};
