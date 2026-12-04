import { clientHttp } from './client';
import { paginerLocalement } from './pagination';
import type {
  Recolte,
  RecolteCreate,
  RecolteUpdate,
  RecoltePlanification,
  PaginatedResponse,
} from '@/types/recolte';

/** DTO brut renvoyé par le backend pour une demande de récolte (`DemandeRecolteResponse`). */
interface DemandeRecolteResponseBrut {
  id: string;
  type: string;
  dateSouhaitee: string;
  dateCreation: string;
  statut: string;
  motif?: string | null;
  vergerId: string;
  agriculteurId: string;
}

/** Conversion du DTO backend vers le type frontend `Recolte`. */
function demandeResponseToRecolte(brut: DemandeRecolteResponseBrut): Recolte {
  return {
    id: brut.id,
    vergerId: brut.vergerId,
    agriculteurId: brut.agriculteurId,
    type: brut.type as Recolte['type'],
    dateSouhaitee: brut.dateSouhaitee,
    statut: brut.statut as Recolte['statut'],
    motif: brut.motif ?? undefined,
    dateCreation: brut.dateCreation,
  };
}

/** Conversion du type frontend `RecolteCreate` vers le DTO backend `DemandeRecolteRequest`. */
function recolteCreateToRequest(data: RecolteCreate): {
  vergerId: string;
  type: string;
  dateSouhaitee: string;
  motif?: string | null;
} {
  return {
    vergerId: data.vergerId,
    type: data.type,
    dateSouhaitee: data.dateSouhaitee,
    motif: data.motif ?? null,
  };
}

export const recoltesApi = {
  /**
   * `GET /api/demandes` renvoie la liste complète (`List`, pas de `Page<T>`
   * côté backend). Le filtrage et la pagination sont appliqués ici.
   */
  list: (params?: {
    page?: number;
    size?: number;
    vergerId?: string;
    agriculteurId?: string;
    statut?: string;
    type?: string;
  }) =>
    clientHttp.get<DemandeRecolteResponseBrut[]>('/demandes').then((bruts) => {
      let demandes = bruts.map(demandeResponseToRecolte);
      if (params?.vergerId) {
        demandes = demandes.filter((d) => d.vergerId === params.vergerId);
      }
      if (params?.agriculteurId) {
        demandes = demandes.filter((d) => d.agriculteurId === params.agriculteurId);
      }
      if (params?.statut) {
        demandes = demandes.filter((d) => d.statut === params.statut);
      }
      if (params?.type) {
        demandes = demandes.filter((d) => d.type === params.type);
      }
      return paginerLocalement(demandes, params?.page, params?.size) as PaginatedResponse<Recolte>;
    }),

  get: (id: string) =>
    clientHttp.get<DemandeRecolteResponseBrut>(`/demandes/${id}`).then(demandeResponseToRecolte),

  create: (data: RecolteCreate) =>
    clientHttp.post<DemandeRecolteResponseBrut>('/demandes', recolteCreateToRequest(data)).then(demandeResponseToRecolte),

  update: (id: string, data: RecolteUpdate) =>
    clientHttp.put<DemandeRecolteResponseBrut>(`/demandes/${id}`, recolteCreateToRequest(data as RecolteCreate)).then(demandeResponseToRecolte),

  /** Transition backend `PUT /{id}/annuler` (aucun corps attendu). */
  annuler: (id: string, _motif?: string) =>
    clientHttp.put<Recolte>(`/demandes/${id}/annuler`, {}).then(demandeResponseToRecolte),

  /** Transition backend `PUT /{id}/planifier` (une demande à la fois). */
  planifier: (data: RecoltePlanification) =>
    clientHttp.put<Recolte>(`/demandes/${data.recolteId}/planifier`, {}).then(demandeResponseToRecolte),

  /** Transition backend `PUT /{id}/demarrer`. */
  demarrer: (id: string) =>
    clientHttp.put<Recolte>(`/demandes/${id}/demarrer`, {}).then(demandeResponseToRecolte),

  /** Transition backend `PUT /{id}/terminer` (aucun corps attendu). */
  terminer: (id: string, _quantiteReelle?: number) =>
    clientHttp.put<Recolte>(`/demandes/${id}/terminer`, {}).then(demandeResponseToRecolte),
};
