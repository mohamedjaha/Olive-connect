import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { pressoirsApi } from './pressoirs';
import { ErreurApi } from './client';

const PRESSOIR = {
  id: '64b7f0c2a1d3e4f5a6b7c8d1',
  nom: 'Pressoir Central Sfax',
  localisation: { longitude: 10.76, latitude: 34.74 },
  capaciteTotaleKg: 15000,
  capaciteDisponibleKg: 4200,
  responsablesIds: ['64b7f0c2a1d3e4f5a6b7c8e1'],
};

let dernierCorps: Record<string, unknown> | null = null;
let derniereMethode: string | null = null;
let dernierChemin: string | null = null;

const server = setupServer(
  http.get('/api/pressoirs', () => HttpResponse.json([PRESSOIR])),

  http.get('/api/pressoirs/:id', ({ params }) =>
    HttpResponse.json({ ...PRESSOIR, id: String(params.id) }),
  ),

  http.get('/api/pressoirs/:id/capacite', () =>
    HttpResponse.json({
      pressoirId: PRESSOIR.id,
      capaciteTotaleKg: 15000,
      capaciteDisponibleKg: 4200,
    }),
  ),

  http.post('/api/pressoirs', async ({ request }) => {
    derniereMethode = 'POST';
    dernierChemin = new URL(request.url).pathname;
    dernierCorps = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json({ ...PRESSOIR, id: 'nouveau' }, { status: 201 });
  }),

  http.put('/api/pressoirs/:id', async ({ request }) => {
    derniereMethode = 'PUT';
    dernierCorps = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json(PRESSOIR);
  }),

  http.patch('/api/pressoirs/:id/capacite', async ({ params, request }) => {
    derniereMethode = `PATCH ${params.id}`;
    dernierCorps = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json({ ...PRESSOIR, capaciteTotaleKg: 20000 });
  }),

  http.delete('/api/pressoirs/:id', () => {
    derniereMethode = 'DELETE';
    return new HttpResponse(null, { status: 204 });
  }),
);

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers();
  dernierCorps = null;
  derniereMethode = null;
  dernierChemin = null;
});
afterAll(() => server.close());

describe('pressoirsApi', () => {
  it('liste les pressoirs', async () => {
    const resultat = await pressoirsApi.list();
    expect(resultat).toHaveLength(1);
    expect(resultat[0].capaciteDisponibleKg).toBe(4200);
  });

  it('consulte un pressoir par identifiant', async () => {
    const resultat = await pressoirsApi.get('abc');
    expect(resultat.id).toBe('abc');
  });

  it('lit la capacité dédiée', async () => {
    const capacite = await pressoirsApi.capacite(PRESSOIR.id);
    expect(capacite.pressoirId).toBe(PRESSOIR.id);
    expect(capacite.capaciteDisponibleKg).toBe(4200);
  });

  it('crée un pressoir avec sa localisation GeoJSON', async () => {
    const resultat = await pressoirsApi.create({
      nom: 'Pressoir Nord',
      localisation: { longitude: 10.1, latitude: 34.1 },
      capaciteTotaleKg: 8000,
      responsablesIds: [],
    });

    expect(resultat.id).toBe('nouveau');
    expect(derniereMethode).toBe('POST');
    expect(dernierChemin).toBe('/api/pressoirs');
    expect(dernierCorps).toEqual({
      nom: 'Pressoir Nord',
      localisation: { longitude: 10.1, latitude: 34.1 },
      capaciteTotaleKg: 8000,
      responsablesIds: [],
    });
  });

  it('modifie un pressoir en PUT', async () => {
    await pressoirsApi.update(PRESSOIR.id, {
      nom: 'Pressoir renommé',
      localisation: { longitude: 10.2, latitude: 34.2 },
      capaciteTotaleKg: 9000,
      responsablesIds: [],
    });
    expect(derniereMethode).toBe('PUT');
    expect(dernierCorps?.nom).toBe('Pressoir renommé');
  });

  it('ajuste la capacité via PATCH sur le sous-chemin dédié', async () => {
    const resultat = await pressoirsApi.modifierCapacite(PRESSOIR.id, 20000);
    expect(derniereMethode).toBe(`PATCH ${PRESSOIR.id}`);
    expect(dernierCorps).toEqual({ capaciteTotaleKg: 20000 });
    expect(resultat.capaciteTotaleKg).toBe(20000);
  });

  it('supprime un pressoir', async () => {
    await pressoirsApi.supprimer(PRESSOIR.id);
    expect(derniereMethode).toBe('DELETE');
  });
});

describe('pressoirsApi — erreurs du backend', () => {
  it('remonte un 409 de capacité inférieure aux réceptions en attente', async () => {
    server.use(
      http.patch('/api/pressoirs/:id/capacite', () =>
        HttpResponse.json(
          {
            timestamp: new Date().toISOString(),
            status: 409,
            error: 'Conflict',
            message: 'Capacite inferieure aux receptions en attente',
            path: '/api/pressoirs/x/capacite',
          },
          { status: 409 },
        ),
      ),
    );

    await expect(
      pressoirsApi.modifierCapacite(PRESSOIR.id, 100),
    ).rejects.toMatchObject({
      name: 'ErreurApi',
      statut: 409,
      message: 'Capacite inferieure aux receptions en attente',
    });
  });

  it('remonte un 409 de suppression d’un pressoir référencé', async () => {
    server.use(
      http.delete('/api/pressoirs/:id', () =>
        HttpResponse.json(
          {
            timestamp: new Date().toISOString(),
            status: 409,
            error: 'Conflict',
            message: 'Pressoir reference : suppression interdite',
            path: '/api/pressoirs/x',
          },
          { status: 409 },
        ),
      ),
    );

    const erreur = await pressoirsApi.supprimer(PRESSOIR.id).catch((e) => e);
    expect(erreur).toBeInstanceOf(ErreurApi);
    expect(erreur.statut).toBe(409);
  });
});
