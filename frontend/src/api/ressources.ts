import { clientHttp } from './client';
import type {
  Ressource,
  RessourceCreate,
  RessourceUpdate,
} from '@/types/ressource';

export const ressourcesApi = {
  /** Liste, filtres optionnels par categorie et etat. */
  list: (params?: {
    categorie?: string | null;
    etat?: string | null;
  }) =>
    clientHttp.get<Ressource[]>('/ressources', {
      categorie: params?.categorie ?? undefined,
      etat: params?.etat ?? undefined,
    }),

  /** Une ressource par id. */
  get: (id: string) => clientHttp.get<Ressource>(`/ressources/${id}`),

  /** Creation. */
  create: (data: RessourceCreate) =>
    clientHttp.post<Ressource>('/ressources', data),

  /** Modification. Le backend gere le verrou optimiste (version). */
  update: (id: string, data: RessourceUpdate) =>
    clientHttp.put<Ressource>(`/ressources/${id}`, data),

  /** Suppression. */
  delete: (id: string) => clientHttp.supprimer(`/ressources/${id}`),
};
