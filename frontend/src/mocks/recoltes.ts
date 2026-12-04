import { http, HttpResponse } from 'msw';
import type { ApiError, Recolte } from '@/types/recolte';
import { peutDemandeRecolte } from '@/domain/statuts';
import { CLEFS, ecrire, lire } from './store';
import { RECOLTES } from './fixtures';

/**
 * Mocks du module demandes de rÃ©colte, alignÃ©s sur `DemandeRecolteController` :
 *   - `GET    /api/demandes`             : liste simple (pas de Page<T>) ;
 *   - `POST   /api/demandes`             : crÃ©ation (AGRICULTEUR) ;
 *   - `PUT    /api/demandes/{id}`        : modification avant dÃ©marrage ;
 *   - `PUT    /api/demandes/{id}/annuler|planifier|demarrer|terminer` :
 *     transitions, refusÃ©es aprÃ¨s dÃ©marrage (409 cÃ´tÃ© backend).
 */

const TRANSITIONS: Record<string, { statut: Recolte['statut']; action: 'MODIFIER' | 'ANNULER' | 'DEMARRER' | 'TERMINER' }> = {
  annuler: { statut: 'ANNULEE', action: 'ANNULER' },
  planifier: { statut: 'PLANIFIEE', action: 'MODIFIER' },
  demarrer: { statut: 'EN_COURS', action: 'DEMARRER' },
  terminer: { statut: 'TERMINEE', action: 'TERMINER' },
};

function erreur(status: number, message: string) {
  return HttpResponse.json<ApiError>(
    {
      timestamp: new Date().toISOString(),
      status,
      error: status === 404 ? 'Not Found' : 'Bad Request',
      message,
      path: '/api/demandes',
    },
    { status },
  );
}

export const recoltesHandlers = [
  http.get('/api/demandes', ({ request }) => {
    const url = new URL(request.url);
    const vergerId = url.searchParams.get('vergerId');
    const agriculteurId = url.searchParams.get('agriculteurId');
    const statut = url.searchParams.get('statut');
    const type = url.searchParams.get('type');

    let donnees = lire<Recolte>(CLEFS.recoltes, RECOLTES);
    if (vergerId) donnees = donnees.filter((r) => r.vergerId === vergerId);
    if (agriculteurId) donnees = donnees.filter((r) => r.agriculteurId === agriculteurId);
    if (statut) donnees = donnees.filter((r) => r.statut === statut);
    if (type) donnees = donnees.filter((r) => r.type === type);

    // Liste simple, comme le backend : pas de pagination serveur.
    return HttpResponse.json<Recolte[]>(donnees);
  }),

  http.get('/api/demandes/:id', ({ params }) => {
    const recolte = lire<Recolte>(CLEFS.recoltes, RECOLTES).find((r) => r.id === params.id);
    if (!recolte) return erreur(404, 'Demande introuvable');
    return HttpResponse.json(recolte);
  }),

  http.post('/api/demandes', async ({ request }) => {
    const body = (await request.json()) as {
      vergerId: string;
      type: string;
      dateSouhaitee: string;
      motif?: string | null;
    };
    const nouvelle: Recolte = {
      id: crypto.randomUUID(),
      vergerId: body.vergerId,
      agriculteurId: 'agr1',
      type: body.type as Recolte['type'],
      dateSouhaitee: body.dateSouhaitee,
      statut: 'NOUVELLE',
      motif: body.motif ?? undefined,
      dateCreation: new Date().toISOString(),
    };
    const toutes = lire<Recolte>(CLEFS.recoltes, RECOLTES);
    toutes.unshift(nouvelle);
    ecrire(CLEFS.recoltes, toutes);
    return HttpResponse.json(nouvelle, { status: 201 });
  }),

  http.put('/api/demandes/:id', async ({ params, request }) => {
    const body = (await request.json()) as {
      type?: string;
      dateSouhaitee?: string;
      motif?: string | null;
    };
    const toutes = lire<Recolte>(CLEFS.recoltes, RECOLTES);
    const index = toutes.findIndex((r) => r.id === params.id);
    if (index === -1) return erreur(404, 'Demande introuvable');

    if (!peutDemandeRecolte(toutes[index], 'MODIFIER')) {
      return erreur(409, 'Modification interdite : la collecte est dÃ©marrÃ©e ou terminÃ©e');
    }
    const miseAJour = { ...toutes[index] };
    if (body.type !== undefined) miseAJour.type = body.type as Recolte['type'];
    if (body.dateSouhaitee !== undefined) miseAJour.dateSouhaitee = body.dateSouhaitee;
    if (body.motif !== undefined) miseAJour.motif = body.motif ?? undefined;
    toutes[index] = miseAJour;
    ecrire(CLEFS.recoltes, toutes);
    return HttpResponse.json(miseAJour);
  }),

  // Transitions PUT /{id}/annuler|planifier|demarrer|terminer
  http.put('/api/demandes/:id/:transition', ({ params }) => {
    const transition = String(params.transition);
    const cible = TRANSITIONS[transition];
    if (!cible) return erreur(404, 'Transition inconnue');

    const toutes = lire<Recolte>(CLEFS.recoltes, RECOLTES);
    const index = toutes.findIndex((r) => r.id === params.id);
    if (index === -1) return erreur(404, 'Demande introuvable');

    if (!peutDemandeRecolte(toutes[index], cible.action)) {
      if (transition === 'annuler' || transition === 'planifier') {
        return erreur(409, 'Interdit : la collecte est dÃ©marrÃ©e ou terminÃ©e');
      }
      return erreur(400, `Transition ${transition} impossible depuis ${toutes[index].statut}`);
    }

    toutes[index] = { ...toutes[index], statut: cible.statut };
    ecrire(CLEFS.recoltes, toutes);
    return HttpResponse.json(toutes[index]);
  }),
];
