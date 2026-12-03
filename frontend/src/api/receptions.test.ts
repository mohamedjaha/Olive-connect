import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { receptionsApi } from './receptions';
import { ErreurApi } from './client';
import type { ApiError } from '@/types/common';

const RECEPTION = {
  id: '64c1a2b3d4e5f60718293a01',
  statut: 'EN_ATTENTE',
  pressoirId: '64b7f0c2a1d3e4f5a6b7c8d1',
  poidsPrevuKg: 3000,
  origine: 'Apport direct',
};

let derniereMethode: string | null = null;
let dernierChemin: string | null = null;
let derniereRequete: string | null = null;
let dernierCorps: Record<string, unknown> | null = null;

function conflit(message: string): HttpResponse {
  return HttpResponse.json<ApiError>(
    {
      timestamp: new Date().toISOString(),
      status: 409,
      error: 'Conflict',
      message,
      path: '/api/receptions/x/confirmer',
    },
    { status: 409 },
  );
}

const server = setupServer(
  http.get('/api/receptions', ({ request }) => {
    derniereRequete = new URL(request.url).search;
    return HttpResponse.json([RECEPTION]);
  }),

  http.get('/api/receptions/:id', ({ params }) =>
    HttpResponse.json({ ...RECEPTION, id: String(params.id) }),
  ),

  http.post('/api/receptions', async ({ request }) => {
    derniereMethode = 'POST';
    dernierChemin = new URL(request.url).pathname;
    dernierCorps = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json({ ...RECEPTION, id: 'nouvelle' }, { status: 201 });
  }),

  http.put('/api/receptions/:id/confirmer', async ({ params, request }) => {
    derniereMethode = `CONFIRMER ${params.id}`;
    dernierCorps = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json({
      ...RECEPTION,
      statut: 'CONFIRMEE',
      poidsPrevuKg: undefined,
      poidsKg: 2850,
      qualite: 'BONNE',
    });
  }),

  http.put('/api/receptions/:id', async ({ params, request }) => {
    derniereMethode = `PUT ${params.id}`;
    dernierCorps = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json(RECEPTION);
  }),
);

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers();
  derniereMethode = null;
  dernierChemin = null;
  derniereRequete = null;
  dernierCorps = null;
});
afterAll(() => server.close());

describe('receptionsApi', () => {
  it('liste les réceptions', async () => {
    const resultat = await receptionsApi.list();
    expect(resultat).toHaveLength(1);
    expect(resultat[0].statut).toBe('EN_ATTENTE');
  });

  it('transmet les filtres pressoir et statut en query string', async () => {
    await receptionsApi.list({ pressoirId: 'p-1', statut: 'EN_ATTENTE' });
    expect(derniereRequete).toContain('pressoirId=p-1');
    expect(derniereRequete).toContain('statut=EN_ATTENTE');
  });

  it('n’envoie pas de filtre vide', async () => {
    await receptionsApi.list({ pressoirId: '', statut: '' });
    expect(derniereRequete).toBe('');
  });

  it('consulte une réception par identifiant', async () => {
    const resultat = await receptionsApi.get('abc');
    expect(resultat.id).toBe('abc');
  });

  it('déclare une réception en POST', async () => {
    const resultat = await receptionsApi.creer({
      pressoirId: RECEPTION.pressoirId,
      poidsPrevuKg: 3000,
      origine: 'Apport direct',
    });

    expect(resultat.id).toBe('nouvelle');
    expect(derniereMethode).toBe('POST');
    expect(dernierChemin).toBe('/api/receptions');
    expect(dernierCorps).toEqual({
      pressoirId: RECEPTION.pressoirId,
      poidsPrevuKg: 3000,
      origine: 'Apport direct',
    });
  });

  it('modifie une réception en attente', async () => {
    await receptionsApi.modifier(RECEPTION.id, { poidsPrevuKg: 3500 });
    expect(derniereMethode).toBe(`PUT ${RECEPTION.id}`);
    expect(dernierCorps).toEqual({ poidsPrevuKg: 3500 });
  });

  it('confirme via le sous-chemin /confirmer', async () => {
    const resultat = await receptionsApi.confirmer(RECEPTION.id, {
      poidsKg: 2850,
      qualite: 'BONNE',
    });

    expect(derniereMethode).toBe(`CONFIRMER ${RECEPTION.id}`);
    expect(dernierCorps).toEqual({ poidsKg: 2850, qualite: 'BONNE' });
    expect(resultat.statut).toBe('CONFIRMEE');
    expect(resultat.poidsKg).toBe(2850);
  });
});

describe('receptionsApi — erreurs du backend', () => {
  it('remonte un 409 de capacité insuffisante', async () => {
    server.use(
      http.post('/api/receptions', () =>
        conflit('Capacite disponible insuffisante'),
      ),
    );

    const erreur = await receptionsApi
      .creer({ pressoirId: 'p-1', poidsPrevuKg: 99999, origine: 'Test' })
      .catch((e) => e);

    expect(erreur).toBeInstanceOf(ErreurApi);
    expect(erreur.statut).toBe(409);
    expect(erreur.message).toBe('Capacite disponible insuffisante');
  });

  it('remonte un 409 de réception déjà confirmée', async () => {
    server.use(
      http.put('/api/receptions/:id/confirmer', () =>
        conflit('Reception deja confirmee ou annulee'),
      ),
    );

    await expect(
      receptionsApi.confirmer(RECEPTION.id, { poidsKg: 100, qualite: 'BONNE' }),
    ).rejects.toMatchObject({
      name: 'ErreurApi',
      statut: 409,
      message: 'Reception deja confirmee ou annulee',
    });
  });
});
