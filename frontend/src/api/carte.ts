import { clientHttp } from './client';
import type { CarteVergerPrive, CarteVergerPublic, CarteFiltres } from '@/types/carte';

/**
 * Points d'entrée de la carte interactive (M8).
 *
 * - `/api/carte/vergers` (privé) : rôles ADMIN, RESPONSABLE_COLLECTE, AGRICULTEUR
 * - `/api/carte/vergers/{id}/rendement` (privé) : mêmes rôles
 * - `/api/public/carte/vergers` (public) : permitAll, pas d'en-tête Authorization requis
 */
export const carteApi = {
  /** Liste des vergers avec rendement (privé). Pagination côté client si nécessaire. */
  lister: (filtres?: CarteFiltres) =>
    clientHttp.get<CarteVergerPrive[]>('/carte/vergers', {
      debut: filtres?.debut,
      fin: filtres?.fin,
    }),

  /** Rendement détaillé d'un verger (privé). */
  rendement: (id: string, filtres?: CarteFiltres) =>
    clientHttp.get<CarteVergerPrive['rendement']>(`/carte/vergers/${id}/rendement`, {
      debut: filtres?.debut,
      fin: filtres?.fin,
    }),

  /** Liste publique des vergers (projection non sensible). */
  listerPublic: () =>
    clientHttp.get<CarteVergerPublic[]>('/public/carte/vergers'),
};