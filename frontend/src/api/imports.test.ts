import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { importsApi, statutImport, type ImportResult } from './imports';

const RESULTAT: ImportResult = {
  debut: '2026-12-03T10:00:00Z',
  fin: '2026-12-03T10:00:01Z',
  lus: 12,
  valides: 10,
  inseres: 9,
  ignores: 1,
  rejetes: 2,
  erreurs: [
    {
      fichier: 'dynamic.json',
      collection: 'mesures_externes',
      ligne: 3,
      message: 'Valeur négative interdite',
    },
  ],
};

const server = setupServer(
  http.get('/api/admin/imports/statut', () => HttpResponse.json(RESULTAT)),
  http.post('/api/admin/imports/executer', () => HttpResponse.json(RESULTAT)),
);

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe('importsApi', () => {
  it('lit le dernier bilan', async () => {
    const resultat = await importsApi.statut();
    expect(resultat?.inseres).toBe(9);
    expect(resultat?.erreurs).toHaveLength(1);
  });

  it('accepte un statut null quand aucun import n’a tourné', async () => {
    server.use(
      http.get('/api/admin/imports/statut', () => HttpResponse.json(null)),
    );
    await expect(importsApi.statut()).resolves.toBeNull();
  });

  it('déclenche un import manuel', async () => {
    const resultat = await importsApi.executer();
    expect(resultat.lus).toBe(12);
    expect(resultat.rejetes).toBe(2);
  });
});

describe('statutImport', () => {
  it('renvoie OK sans erreur', () => {
    expect(statutImport({ ...RESULTAT, erreurs: [] })).toBe('OK');
  });

  it('renvoie ERREURS dès qu’une ligne est rejetée', () => {
    expect(statutImport(RESULTAT)).toBe('ERREURS');
  });
});
