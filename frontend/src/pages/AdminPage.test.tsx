import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { AdminPage } from './AdminPage';
import type { ImportResult } from '@/api/imports';

const mocks = vi.hoisted(() => ({
  changerRole: vi.fn(),
  changerActif: vi.fn(),
  executer: vi.fn(),
  statut: { data: null as ImportResult | null },
  utilisateurs: [
    {
      id: 'adm1',
      nom: 'Admin',
      prenom: 'Principal',
      email: 'admin@test.tn',
      telephone: null,
      role: 'ADMIN',
      actif: true,
    },
    {
      id: 'agr1',
      nom: 'Ben Salah',
      prenom: 'Mohamed',
      email: 'agri@test.tn',
      telephone: null,
      role: 'AGRICULTEUR',
      actif: true,
    },
  ],
  resultat: {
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
  },
}));

vi.mock('@/features/admin/hooks', () => ({
  useUtilisateurs: () => ({
    data: mocks.utilisateurs,
    isLoading: false,
    error: null,
  }),
  useChangerRole: () => ({
    mutate: mocks.changerRole,
    isPending: false,
    variables: undefined,
  }),
  useChangerActif: () => ({
    mutate: mocks.changerActif,
    isPending: false,
    variables: undefined,
  }),
  useStatutImport: () => ({
    data: mocks.statut.data,
    isLoading: false,
    error: null,
  }),
  useExecuterImport: () => ({
    mutate: mocks.executer,
    isPending: false,
  }),
}));

vi.mock('@/auth/SessionContext', () => ({
  useSession: () => ({ user: { email: 'admin@test.tn' } }),
}));

beforeEach(() => {
  mocks.changerRole.mockClear();
  mocks.changerActif.mockClear();
  mocks.executer.mockClear();
  mocks.statut.data = null;
});

describe('AdminPage — onglet Utilisateurs', () => {
  it('affiche les comptes et leur rôle', () => {
    render(<AdminPage />);

    expect(screen.getByRole('heading', { name: 'Administration' })).toBeInTheDocument();
    expect(screen.getByText('admin@test.tn')).toBeInTheDocument();
    expect(screen.getByText('agri@test.tn')).toBeInTheDocument();
    expect(screen.getByLabelText('Rôle de agri@test.tn')).toHaveValue('AGRICULTEUR');
  });

  it('transmet le nouveau rôle à l’API', () => {
    render(<AdminPage />);

    fireEvent.change(screen.getByLabelText('Rôle de agri@test.tn'), {
      target: { value: 'RESPONSABLE_COLLECTE' },
    });

    expect(mocks.changerRole).toHaveBeenCalledWith(
      { id: 'agr1', role: 'RESPONSABLE_COLLECTE' },
      expect.anything(),
    );
  });

  it('interdit à un administrateur de désactiver son propre compte', () => {
    render(<AdminPage />);

    const ligneAdmin = screen.getByText('admin@test.tn').closest('tr');
    const ligneAgri = screen.getByText('agri@test.tn').closest('tr');

    expect(ligneAdmin).not.toBeNull();
    expect(ligneAgri).not.toBeNull();

    expect(
      within(ligneAdmin as HTMLElement).getByRole('button', { name: /Désactiver/ }),
    ).toBeDisabled();
    expect(
      within(ligneAgri as HTMLElement).getByRole('button', { name: /Désactiver/ }),
    ).toBeEnabled();
  });

  it('désactive un autre compte', () => {
    render(<AdminPage />);

    const ligneAgri = screen.getByText('agri@test.tn').closest('tr');
    fireEvent.click(
      within(ligneAgri as HTMLElement).getByRole('button', { name: /Désactiver/ }),
    );

    expect(mocks.changerActif).toHaveBeenCalledWith(
      { id: 'agr1', actif: false },
      expect.anything(),
    );
  });
});

describe('AdminPage — onglet Imports', () => {
  it('affiche l’état vide avant le premier import', () => {
    render(<AdminPage />);

    fireEvent.click(screen.getByRole('tab', { name: 'Imports' }));

    expect(screen.getByText(/Aucun import exécuté/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Lancer un import/ })).toBeInTheDocument();
  });

  it('affiche les compteurs et les erreurs du dernier import', () => {
    mocks.statut.data = mocks.resultat;
    render(<AdminPage />);

    fireEvent.click(screen.getByRole('tab', { name: 'Imports' }));

    expect(screen.getByText('Insérés')).toBeInTheDocument();
    expect(screen.getByText('Erreurs de validation (1)')).toBeInTheDocument();
    expect(screen.getByText('Valeur négative interdite')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Relancer l'import/ })).toBeInTheDocument();
  });

  it('relance un import', () => {
    render(<AdminPage />);

    fireEvent.click(screen.getByRole('tab', { name: 'Imports' }));
    fireEvent.click(screen.getByRole('button', { name: /Lancer un import/ }));

    expect(mocks.executer).toHaveBeenCalled();
  });
});
