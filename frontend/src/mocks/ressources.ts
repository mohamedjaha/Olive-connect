import { http, HttpResponse } from 'msw';
import type { ApiError } from '@/types/common';
import type { Ressource } from '@/types/ressource';
import { CLEFS, ecrire, lire } from './store';

/** Jeu de dÃ©monstration pour les ressources. */
const RESSOURCES: Ressource[] = [
  {
    id: 'res-1',
    nom: 'Tracteur John Deere 5075E',
    categorie: 'TRACTEUR',
    etat: 'OPERATIONNELLE',
    disponible: true,
    version: 1,
    indisponibilites: [],
  },
  {
    id: 'res-2',
    nom: 'Benne agricole 12 mÂ³',
    categorie: 'BENNE',
    etat: 'OPERATIONNELLE',
    disponible: true,
    version: 1,
    indisponibilites: [],
  },
  {
    id: 'res-3',
    nom: 'Ouvrier agricole nÂ°1',
    categorie: 'OUVRIER',
    etat: 'EN_MAINTENANCE',
    disponible: false,
    version: 1,
    indisponibilites: [
      { debut: '2026-12-03T08:00', fin: '2026-12-03T12:00' },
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
      path: '/api/ressources',
    },
    { status },
  );
}

export const ressourcesHandlers = [
  http.get('/api/ressources', ({ request }) => {
    const url = new URL(request.url);
    const categorie = url.searchParams.get('categorie');
    const etat = url.searchParams.get('etat');

    let donnees = [...lire(CLEFS.ressources, RESSOURCES)];
    if (categorie) donnees = donnees.filter((r) => r.categorie === categorie);
    if (etat) donnees = donnees.filter((r) => r.etat === etat);

    return HttpResponse.json<Ressource[]>(donnees);
  }),

  http.get('/api/ressources/:id', ({ params }) => {
    const ressource = lire(CLEFS.ressources, RESSOURCES).find(
      (r) => r.id === params.id,
    );
    if (!ressource) return erreur(404, 'Ressource introuvable');
    return HttpResponse.json(ressource);
  }),

  http.post('/api/ressources', async ({ request }) => {
    const body = (await request.json()) as Partial<Ressource>;
    if (!body.nom || !body.categorie || !body.etat) {
      return erreur(400, 'Nom, categorie et etat sont obligatoires');
    }

    const nouvelle: Ressource = {
      id: crypto.randomUUID(),
      nom: body.nom,
      categorie: body.categorie as Ressource['categorie'],
      etat: body.etat as Ressource['etat'],
      disponible: body.etat === 'OPERATIONNELLE',
      version: 1,
      indisponibilites: body.indisponibilites ?? [],
    };

    const toutes = lire(CLEFS.ressources, RESSOURCES);
    toutes.push(nouvelle);
    ecrire(CLEFS.ressources, toutes);
    return HttpResponse.json(nouvelle, { status: 201 });
  }),

  http.put('/api/ressources/:id', async ({ params, request }) => {
    const body = (await request.json()) as Partial<Ressource>;
    const toutes = lire(CLEFS.ressources, RESSOURCES);
    const index = toutes.findIndex((r) => r.id === params.id);
    if (index === -1) return erreur(404, 'Ressource introuvable');

    const miseAJour = { ...toutes[index], ...body, version: toutes[index].version + 1 };
    if (body.etat !== undefined) {
      miseAJour.disponible = body.etat === 'OPERATIONNELLE';
    }
    toutes[index] = miseAJour;
    ecrire(CLEFS.ressources, toutes);
    return HttpResponse.json(miseAJour);
  }),

  http.delete('/api/ressources/:id', ({ params }) => {
    const toutes = lire(CLEFS.ressources, RESSOURCES);
    const index = toutes.findIndex((r) => r.id === params.id);
    if (index === -1) return erreur(404, 'Ressource introuvable');

    toutes.splice(index, 1);
    ecrire(CLEFS.ressources, toutes);
    return new HttpResponse(null, { status: 204 });
  }),
];
