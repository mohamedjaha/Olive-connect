import { setupServer } from 'msw/node';
import axios from 'axios';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { UTILISATEURS_MOCK, utilisateursHandlers } from './utilisateurs';

/**
 * Vérifie le comportement des mocks d'administration : les mêmes règles que le
 * backend (403 sans rôle ADMIN, 400 pour l'auto-désactivation, bilan d'import).
 */

const server = setupServer(...utilisateursHandlers);

const ENTETES_ADMIN = {
  headers: {
    'x-mock-role': 'ADMIN',
    'x-mock-user-email': 'admin@test.tn',
  },
};

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers();
  localStorage.clear();
});
afterAll(() => server.close());

describe('mocks /api/users', () => {
  it('refuse la liste sans rôle administrateur', async () => {
    await expect(axios.get('/api/users')).rejects.toMatchObject({
      response: { status: 403 },
    });
  });

  it('renvoie tous les comptes à un administrateur', async () => {
    const { data } = await axios.get('/api/users', ENTETES_ADMIN);
    expect(data).toHaveLength(UTILISATEURS_MOCK.length);
  });

  it('change le rôle et le persiste', async () => {
    const { data } = await axios.patch(
      '/api/users/agr1/role',
      { role: 'RESPONSABLE_COLLECTE' },
      ENTETES_ADMIN,
    );
    expect(data.role).toBe('RESPONSABLE_COLLECTE');

    const { data: liste } = await axios.get('/api/users', ENTETES_ADMIN);
    expect(liste.find((u: { id: string }) => u.id === 'agr1').role).toBe(
      'RESPONSABLE_COLLECTE',
    );
  });

  it('refuse un rôle inconnu', async () => {
    await expect(
      axios.patch('/api/users/agr1/role', { role: 'SUPER_ADMIN' }, ENTETES_ADMIN),
    ).rejects.toMatchObject({ response: { status: 400 } });
  });

  it('refuse l’auto-désactivation de l’administrateur', async () => {
    await expect(
      axios.patch('/api/users/adm1/actif', { actif: false }, ENTETES_ADMIN),
    ).rejects.toMatchObject({ response: { status: 400 } });
  });

  it('désactive un autre compte', async () => {
    const { data } = await axios.patch(
      '/api/users/agr1/actif',
      { actif: false },
      ENTETES_ADMIN,
    );
    expect(data.actif).toBe(false);
  });
});

describe('mocks /api/admin/imports', () => {
  it('renvoie null avant le premier import', async () => {
    const { data } = await axios.get('/api/admin/imports/statut', ENTETES_ADMIN);
    expect(data).toBeNull();
  });

  it('exécute un import et renvoie un bilan avec erreurs', async () => {
    const { data } = await axios.post('/api/admin/imports/executer', {}, ENTETES_ADMIN);
    expect(data.lus).toBe(12);
    expect(data.rejetes).toBe(2);
    expect(data.erreurs).toHaveLength(2);
  });

  it('conserve le dernier bilan', async () => {
    await axios.post('/api/admin/imports/executer', {}, ENTETES_ADMIN);
    const { data } = await axios.get('/api/admin/imports/statut', ENTETES_ADMIN);
    expect(data.inseres).toBe(9);
  });
});
