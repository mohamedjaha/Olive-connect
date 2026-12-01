import { http, HttpResponse } from 'msw';
import type { ApiError } from '@/types/common';
import type { ChefEquipe, Pressoir, Tournee } from '@/types/tournee';
import { CLEFS, ecrire, lire } from './store';

const CHEFS_EQUIPE: ChefEquipe[] = [
  { id: 'chef-1', nom: 'Ahmed Ben Ali', telephone: '+216 20 111 222' },
  { id: 'chef-2', nom: 'Mohamed Trabelsi', telephone: '+216 21 333 444' },
  { id: 'chef-3', nom: 'Karim Gharbi', telephone: '+216 22 555 666' },
];

const PRESSOIRS: Pressoir[] = [
  { id: 'pressoir-1', nom: 'Pressoir Central Sfax', capaciteDisponible: 4200 },
  { id: 'pressoir-2', nom: 'Pressoir El Amra', capaciteDisponible: 1800 },
];

const TOURNEEES: Tournee[] = [
  {
    id: 'tournee-1',
    dateDebut: '2026-12-03T08:00:00Z',
    dateFin: '2026-12-03T18:00:00Z',
    statut: 'PLANIFIEE',
    chefEquipeId: 'chef-1',
    chefEquipeNom: 'Ahmed Ben Ali',
    avancementGlobal: 0,
    version: 1,
    etapes: [
      {
        vergerId: 'verger-1',
        ordre: 1,
        avancement: 0,
        verger: { id: 'verger-1', nom: 'Verger Nord' },
      },
      {
        vergerId: 'verger-2',
        ordre: 2,
        avancement: 0,
        verger: { id: 'verger-2', nom: 'Verger Sud' },
      },
    ],
  },
];

function erreur(status: number, message: string) {
  return HttpResponse.json<ApiError>(
    {
      timestamp: new Date().toISOString(),
      status,
      error: status === 404 ? 'Not Found' : 'Bad Request',
      message,
      path: '/api/tournees',
    },
    { status },
  );
}

export const tourneesHandlers = [
  // Référentiels utilisés par le formulaire de tournée. Sans ces handlers, MSW
  // laisse passer la requête vers le proxy Vite (backend réel), qui répond 401
  // et déconnecte la session de démonstration.
  http.get('/api/chefs-equipe', () => HttpResponse.json<ChefEquipe[]>(CHEFS_EQUIPE)),

  http.get('/api/pressoirs', () => HttpResponse.json<Pressoir[]>(PRESSOIRS)),

  // GET /api/tournees : liste simple (pas de Page<T>), filtres statut + chefEquipeId.
  http.get('/api/tournees', ({ request }) => {
    const url = new URL(request.url);
    const statut = url.searchParams.get('statut');
    const chefEquipeId = url.searchParams.get('chefEquipeId');

    let donnees = [...lire(CLEFS.tournees, TOURNEEES)];
    if (statut) donnees = donnees.filter((t) => t.statut === statut);
    if (chefEquipeId) donnees = donnees.filter((t) => t.chefEquipeId === chefEquipeId);

    return HttpResponse.json<Tournee[]>(donnees);
  }),

  // GET /api/tournees/:id
  http.get('/api/tournees/:id', ({ params }) => {
    const tournee = lire(CLEFS.tournees, TOURNEEES).find((t) => t.id === params.id);
    if (!tournee) return erreur(404, 'Tournée introuvable');
    return HttpResponse.json(tournee);
  }),

  // POST /api/tournees : création (contrat TourneeRequest : `vergers`).
  http.post('/api/tournees', async ({ request }) => {
    const body = (await request.json()) as Partial<Tournee> & {
      vergers?: Tournee['etapes'];
    };
    const etapesDemandees = body.vergers ?? body.etapes ?? [];
    if (!body.dateDebut || !body.dateFin || !body.chefEquipeId || !etapesDemandees.length) {
      return erreur(400, 'Date de début, date de fin, chef d\'équipe et au moins une étape sont requis');
    }

    const chef = CHEFS_EQUIPE.find((c) => c.id === body.chefEquipeId);

    const nouvelle: Tournee = {
      id: crypto.randomUUID(),
      dateDebut: body.dateDebut,
      dateFin: body.dateFin,
      statut: 'PLANIFIEE',
      chefEquipeId: body.chefEquipeId,
      chefEquipeNom: chef?.nom ?? 'Chef d\'équipe',
      avancementGlobal: 0,
      version: 1,
      etapes: etapesDemandees.map((e, i) => ({
        vergerId: e.vergerId,
        ordre: e.ordre ?? i + 1,
        avancement: 0,
        ...(e.demandeId ? { demandeId: e.demandeId } : {}),
      })),
      ...(body.ressources ? { ressources: body.ressources } : {}),
    };

    const toutes = lire(CLEFS.tournees, TOURNEEES);
    toutes.push(nouvelle);
    ecrire(CLEFS.tournees, toutes);
    return HttpResponse.json(nouvelle, { status: 201 });
  }),

  // PUT /api/tournees/{id}/avancement : mise à jour par le chef d'équipe.
  http.put('/api/tournees/:id/avancement', async ({ params, request }) => {
    const body = (await request.json()) as { vergerId: string; avancement: number; quantiteRecolteeKg?: number; version: number };
    const toutes = lire(CLEFS.tournees, TOURNEEES);
    const index = toutes.findIndex((t) => t.id === params.id);
    if (index === -1) return erreur(404, 'Tournée introuvable');

    const tournee = toutes[index];
    if (tournee.version !== body.version) {
      return erreur(409, 'Conflit de version : la tournée a été modifiée par un autre utilisateur');
    }

    const etapeIndex = tournee.etapes.findIndex((e) => e.vergerId === body.vergerId);
    if (etapeIndex === -1) return erreur(400, 'Verger non trouvé dans cette tournée');

    const etapes = [...tournee.etapes];
    etapes[etapeIndex] = {
      ...etapes[etapeIndex],
      avancement: body.avancement,
      ...(body.quantiteRecolteeKg !== undefined ? { quantiteRecolteeKg: body.quantiteRecolteeKg } : {}),
    };

    const avancementGlobal =
      etapes.reduce((sum, e) => sum + (e.avancement ?? 0), 0) / etapes.length;

    toutes[index] = {
      ...tournee,
      etapes,
      avancementGlobal,
      version: tournee.version + 1,
    };
    ecrire(CLEFS.tournees, toutes);
    return HttpResponse.json(toutes[index]);
  }),
];
