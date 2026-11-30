import { http, HttpResponse } from 'msw';
import type { Alerte, ApiError } from '@/types/alerte';
import { peutAlerte } from '@/domain/statuts';
import { CLEFS, ecrire, lire } from './store';
import { ALERTES, VERGERS } from './fixtures';

/** DTO brut aligné sur `AlerteResponse` du backend. */
interface AlerteBrut {
  id: string;
  type: string;
  description: string;
  dateCreation: string;
  localisation?: { longitude: number; latitude: number } | null;
  statut: string;
  vergerId: string;
  auteurId?: string | null;
  historique: Array<{
    auteurId?: string | null;
    date: string;
    ancienStatut: string;
    nouveauStatut: string;
    commentaire?: string | null;
  }>;
}

/** Corps attendu par `AlerteRequest`. */
interface AlerteRequeteBrut {
  type: string;
  description: string;
  vergerId: string;
  localisation?: { longitude: number; latitude: number } | null;
}

function erreur(status: number, message: string) {
  return HttpResponse.json<ApiError>(
    {
      timestamp: new Date().toISOString(),
      status,
      error: status === 404 ? 'Not Found' : 'Bad Request',
      message,
      path: '/api/alertes',
    },
    { status },
  );
}

/** Format stocké (frontend) → format backend. */
function alerteToBrut(alerte: Alerte): AlerteBrut {
  const historique: AlerteBrut['historique'] = [];
  if (alerte.dateTraitement) {
    historique.push({
      auteurId: alerte.traitePar ?? null,
      date: alerte.dateTraitement,
      ancienStatut: 'EN_COURS',
      nouveauStatut: alerte.statut,
      commentaire: alerte.commentaireTraitement ?? null,
    });
  }

  return {
    id: alerte.id,
    type: alerte.categorie,
    description: alerte.description,
    dateCreation: alerte.dateCreation,
    localisation: alerte.localisation
      ? { longitude: alerte.localisation.longitude, latitude: alerte.localisation.latitude }
      : null,
    statut: alerte.statut,
    vergerId: alerte.vergerId,
    auteurId: alerte.agriculteurId,
    historique,
  };
}

export const alertesHandlers = [
  // GET /api/alertes : liste simple (pas de Page<T>), filtres statut + vergerId.
  http.get('/api/alertes', ({ request }) => {
    const url = new URL(request.url);
    const vergerId = url.searchParams.get('vergerId');
    const statut = url.searchParams.get('statut');

    let donnees = lire(CLEFS.alertes, ALERTES);
    if (vergerId) donnees = donnees.filter((a) => a.vergerId === vergerId);
    if (statut) donnees = donnees.filter((a) => a.statut === statut);

    return HttpResponse.json<AlerteBrut[]>(donnees.map(alerteToBrut));
  }),

  http.post('/api/alertes', async ({ request }) => {
    const body = (await request.json()) as AlerteRequeteBrut;
    if (!body.type || !body.description || !body.vergerId) {
      return erreur(400, "Type, description et vergerId sont obligatoires");
    }

    const verger = lire(CLEFS.vergers, VERGERS).find((v) => v.id === body.vergerId);
    const nouvelle: Alerte = {
      id: crypto.randomUUID(),
      vergerId: body.vergerId,
      agriculteurId: 'agr1', // déduit du jeton côté backend
      categorie: body.type as Alerte['categorie'],
      description: body.description,
      localisation: body.localisation
        ? { latitude: body.localisation.latitude, longitude: body.localisation.longitude }
        : (verger?.localisation ?? undefined),
      statut: 'NOUVELLE',
      dateCreation: new Date().toISOString(),
      dateMaj: new Date().toISOString(),
    };

    const toutes = lire(CLEFS.alertes, ALERTES);
    toutes.unshift(nouvelle);
    ecrire(CLEFS.alertes, toutes);
    return HttpResponse.json(alerteToBrut(nouvelle), { status: 201 });
  }),

  // PUT /api/alertes/{id}/statut : NOUVELLE → EN_COURS → TRAITEE.
  http.put('/api/alertes/:id/statut', async ({ params, request }) => {
    const body = (await request.json()) as { statut: string; commentaire?: string | null };
    const toutes = lire(CLEFS.alertes, ALERTES);
    const index = toutes.findIndex((a) => a.id === params.id);
    if (index === -1) return erreur(404, 'Alerte introuvable');

    const action = body.statut === 'EN_COURS' ? 'PRENDRE_EN_CHARGE' : 'TRAITER';
    if (!peutAlerte(toutes[index], action)) {
      return erreur(400, `Transition impossible depuis le statut ${toutes[index].statut}`);
    }

    const maintenant = new Date().toISOString();
    toutes[index] = {
      ...toutes[index],
      statut: body.statut as Alerte['statut'],
      dateMaj: maintenant,
      ...(body.statut === 'TRAITEE' && {
        dateTraitement: maintenant,
        traitePar: 'resp1',
        commentaireTraitement: body.commentaire ?? undefined,
      }),
    };
    ecrire(CLEFS.alertes, toutes);
    return HttpResponse.json(alerteToBrut(toutes[index]));
  }),
];
