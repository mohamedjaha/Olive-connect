import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { tourneesApi } from './tournees';
import { ErreurApi } from './client';

const TOURNEE = {
  id: 'tournee-1',
  dateDebut: '2026-12-03T08:00:00Z',
  dateFin: '2026-12-03T18:00:00Z',
  statut: 'PLANIFIEE',
  chefEquipeId: 'chef-1',
  chefEquipeNom: 'Ahmed Ben Ali',
  avancementGlobal: 0,
  version: 1,
  etapes: [
    { vergerId: 'verger-1', ordre: 1, avancement: 0, verger: { id: 'verger-1', nom: 'Verger Nord' } },
  ],
};

let dernierCorps: Record<string, unknown> | null = null;
let derniereMethode: string | null = null;

const server = setupServer(
  http.get('/api/tournees', () => HttpResponse.json([TOURNEE])),

  http.get('/api/tournees/:id', () => HttpResponse.json(TOURNEE)),

  http.post('/api/tournees', async ({ request }) => {
    dernierCorps = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json({ ...TOURNEE, id: 'tournee-nouveau' }, { status: 201 });
  }),

  http.put('/api/tournees/:id/avancement', async ({ request }) => {
    derniereMethode = `PUT`;
    dernierCorps = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json({ ...TOURNEE, version: 2 });
  }),
);

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers();
  dernierCorps = null;
  derniereMethode = null;
});
afterAll(() => server.close());

describe('tourneesApi.list', () => {
  it('renvoie la liste des tournées', async () => {
    const page = await tourneesApi.list();
    expect(page.content).toHaveLength(1);
    expect(page.content[0]).toMatchObject({
      id: 'tournee-1',
      statut: 'PLANIFIEE',
      chefEquipeId: 'chef-1',
    });
  });

  it('passe les filtres statut et chefEquipeId', async () => {
    await tourneesApi.list({ statut: 'PLANIFIEE', chefEquipeId: 'chef-1' });
  });
});

describe('tourneesApi.get', () => {
  it('retourne une tournée par id', async () => {
    const tournee = await tourneesApi.get('tournee-1');
    expect(tournee.id).toBe('tournee-1');
  });
});

describe('tourneesApi.create', () => {
  it('envoie dateDebut, dateFin, chefEquipeId et étapes', async () => {
    await tourneesApi.create({
      dateDebut: '2026-12-03T08:00:00Z',
      dateFin: '2026-12-03T18:00:00Z',
      chefEquipeId: 'chef-1',
      vergers: [{ vergerId: 'verger-1', ordre: 1 }],
    });
    expect(dernierCorps).toMatchObject({
      dateDebut: '2026-12-03T08:00:00Z',
      dateFin: '2026-12-03T18:00:00Z',
      chefEquipeId: 'chef-1',
      vergers: [{ vergerId: 'verger-1', ordre: 1 }],
    });
  });
});

describe('tourneesApi.mettreAJourAvancement', () => {
  it('appelle PUT /tournees/{id}/avancement', async () => {
    await tourneesApi.mettreAJourAvancement('tournee-1', {
      vergerId: 'verger-1',
      avancement: 50,
      quantiteRecolteeKg: 2500,
      version: 1,
    });
    expect(derniereMethode).toBe('PUT');
    expect(dernierCorps).toMatchObject({
      vergerId: 'verger-1',
      avancement: 50,
      quantiteRecolteeKg: 2500,
      version: 1,
    });
  });

  it('remonte un 409 sur conflit de version', async () => {
    server.use(
      http.put('/api/tournees/:id/avancement', () =>
        HttpResponse.json({ message: 'Conflit de version' }, { status: 409 }),
      ),
    );
    await expect(
      tourneesApi.mettreAJourAvancement('tournee-1', {
        vergerId: 'verger-1',
        avancement: 50,
        version: 99,
      }),
    ).rejects.toMatchObject({
      name: 'ErreurApi',
      statut: 409,
      message: 'Conflit de version',
    });
  });

  it('remonte un 404 sur tournée inconnue', async () => {
    server.use(
      http.put('/api/tournees/:id/avancement', () =>
        HttpResponse.json({ message: 'Tournée introuvable' }, { status: 404 }),
      ),
    );
    await expect(
      tourneesApi.mettreAJourAvancement('inconnue', {
        vergerId: 'verger-1',
        avancement: 50,
        version: 1,
      }),
    ).rejects.toBeInstanceOf(ErreurApi);
  });
});
