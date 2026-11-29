import { clientHttp } from './client';
import { paginerLocalement } from './pagination';
import type {
  Alerte,
  AlerteCreate,
  AlerteTraitement,
  PaginatedResponse,
} from '@/types/alerte';

/** Entrée de l'historique imbriqué (`AlerteResponse.TraitementReponse`). */
interface TraitementBrut {
  auteurId?: string | null;
  date?: string | null;
  ancienStatut?: string | null;
  nouveauStatut?: string | null;
  commentaire?: string | null;
}

/** DTO brut renvoyé par le backend pour une alerte (`AlerteResponse`). */
interface AlerteResponseBrut {
  id: string;
  type: string;
  description: string;
  dateCreation: string;
  localisation?: { longitude: number; latitude: number } | null;
  statut: string;
  vergerId: string;
  auteurId?: string | null;
  historique?: TraitementBrut[] | null;
}

/** Conversion du DTO backend `AlerteResponse` vers le type frontend `Alerte`. */
function alerteResponseToAlerte(brut: AlerteResponseBrut): Alerte {
  const historique = brut.historique ?? [];
  const dernier = historique.length > 0 ? historique[historique.length - 1] : undefined;
  const cloture = [...historique].reverse().find((t) => t.nouveauStatut === 'TRAITEE');

  return {
    id: brut.id,
    vergerId: brut.vergerId,
    agriculteurId: brut.auteurId ?? '',
    categorie: brut.type as Alerte['categorie'],
    description: brut.description,
    localisation: brut.localisation
      ? { latitude: brut.localisation.latitude, longitude: brut.localisation.longitude }
      : undefined,
    statut: brut.statut as Alerte['statut'],
    dateCreation: brut.dateCreation,
    dateMaj: dernier?.date ?? brut.dateCreation,
    dateTraitement: cloture?.date ?? undefined,
    traitePar: cloture?.auteurId ?? undefined,
    commentaireTraitement: cloture?.commentaire ?? undefined,
  };
}

/**
 * Conversion du type frontend `AlerteCreate` vers le DTO backend `AlerteRequest`.
 * Sans position GPS, le backend réutilise celle du verger.
 */
function alerteCreateToRequest(data: AlerteCreate) {
  return {
    type: data.categorie,
    description: data.description,
    vergerId: data.vergerId,
    localisation: data.localisation
      ? { longitude: data.localisation.longitude, latitude: data.localisation.latitude }
      : null,
  };
}

export const alertesApi = {
  /**
   * `GET /api/alertes` accepte seulement `statut` et `vergerId` et renvoie la
   * liste complète (le backend filtre déjà selon le rôle de l'appelant).
   * La catégorie et la pagination sont appliquées ici.
   */
  list: (params?: {
    page?: number;
    size?: number;
    vergerId?: string;
    categorie?: string;
    statut?: string;
  }) =>
    clientHttp
      .get<AlerteResponseBrut[]>('/alertes', {
        statut: params?.statut,
        vergerId: params?.vergerId,
      })
      .then((bruts) => {
        let alertes = bruts.map(alerteResponseToAlerte);
        if (params?.categorie) {
          alertes = alertes.filter((a) => a.categorie === params.categorie);
        }
        return paginerLocalement(alertes, params?.page, params?.size) as PaginatedResponse<Alerte>;
      }),

  create: (data: AlerteCreate) =>
    clientHttp.post<AlerteResponseBrut>('/alertes', alerteCreateToRequest(data)).then(alerteResponseToAlerte),

  /** `PUT /api/alertes/{id}/statut` — NOUVELLE → EN_COURS → TRAITEE. */
  traiter: (id: string, data: AlerteTraitement) =>
    clientHttp
      .put<AlerteResponseBrut>(`/alertes/${id}/statut`, {
        statut: data.statut,
        commentaire: data.commentaire ?? null,
      })
      .then(alerteResponseToAlerte),
};
