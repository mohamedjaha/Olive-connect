import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TourneesListPage } from './TourneesListPage';

const { session, sauvegarder, useTournees, recharger, transmettre } = vi.hoisted(() => ({
  session: { role: 'CHEF_EQUIPE', id: 'chef-7' },
  sauvegarder: vi.fn(),
  useTournees: vi.fn(),
  recharger: vi.fn(),
  transmettre: vi.fn(),
}));

vi.mock('@/features/receptions/hooks', () => ({
  useDestinationsReception: () => ({
    data: [{ pressoirId: 'pressoir-1', pressoirNom: 'Pressoir de Sfax', responsableId: 'responsable-1', prenom: 'Karim', nom: 'Jlassi' }],
  }),
  useTransmettreReception: () => ({ mutateAsync: transmettre }),
}));

vi.mock('@/auth/SessionContext', () => ({
  useRoleAccess: (roles: string[]) => roles.includes(session.role),
  useSession: () => ({ user: { id: session.id } }),
}));

vi.mock('@/features/tournees/hooks', () => ({
  useTournees,
  useMettreAJourAvancement: () => ({ mutateAsync: sauvegarder, reset: vi.fn() }),
  useCreateTournee: () => ({}),
  useChefsEquipe: () => ({}),
}));

vi.mock('@/features/notifications/hooks', () => ({
  INTERVALLE_NOTIFICATIONS_MS: 30_000,
  useHistoriqueNotifications: () => ({
    data: [
      { id: '1', type: 'AVANCEMENT_RECOLTE', dateCreation: '2026-12-10T09:00:00Z', message: 'Verger Sud : 20 %' },
      { id: '2', type: 'ALERTE_CREEE', dateCreation: '2026-12-10T09:00:00Z', message: 'Alerte terrain' },
      { id: '3', type: 'RECEPTION_CONFIRMEE', dateCreation: '2026-12-10T10:00:00Z', message: 'Réception confirmée au Pressoir de Sfax' },
    ],
  }),
}));

function ouvrir() {
  render(<MemoryRouter><TourneesListPage /></MemoryRouter>);
}

describe('Section Tournées', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    session.role = 'CHEF_EQUIPE';
    useTournees.mockReturnValue({
      refetch: recharger,
      data: {
        totalElements: 1,
        totalPages: 1,
        content: [{
          id: 'tournee-7',
          chefEquipeId: 'chef-7',
          dateDebut: '2026-12-10T08:00:00Z',
          dateFin: '2026-12-10T18:00:00Z',
          statut: 'EN_COURS',
          version: 0,
          avancementGlobal: 20,
          etapes: [{ vergerId: 'verger-2', vergerNom: 'Verger Sud', avancement: 20, quantiteRecolteeKg: 50 }],
        }],
      },
    });
  });

  it("permet au chef d'équipe de mettre à jour une étape depuis le menu Tournées", async () => {
    ouvrir();
    expect(useTournees).toHaveBeenCalledWith(expect.objectContaining({ chefEquipeId: 'chef-7' }));
    fireEvent.click(screen.getByRole('button', { name: 'Modifier l’avancement' }));
    expect(screen.getByLabelText('Kg récoltés')).toHaveValue(50);
    fireEvent.change(screen.getByLabelText('Avancement (%) *'), { target: { value: '60' } });
    const kg = screen.getByLabelText('Kg récoltés');
    kg.focus();
    fireEvent.change(kg, { target: { value: '12' } });
    expect(kg).toHaveFocus();
    fireEvent.change(kg, { target: { value: '125.5' } });
    expect(kg).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: 'Valider' }));

    await waitFor(() => expect(sauvegarder).toHaveBeenCalledWith({
      id: 'tournee-7',
      data: { vergerId: 'verger-2', avancement: 60, quantiteRecolteeKg: 125.5, version: 0 },
    }));
  });

  it('ouvre la transmission à la fin de la tournée et envoie le responsable choisi', async () => {
    const tournee = useTournees().data.content[0];
    sauvegarder.mockResolvedValueOnce({
      ...tournee,
      statut: 'TERMINEE',
      etapes: [{ ...tournee.etapes[0], avancement: 100, quantiteRecolteeKg: 50 }],
    });
    ouvrir();
    fireEvent.click(screen.getByRole('button', { name: 'Modifier l’avancement' }));
    fireEvent.change(screen.getByLabelText('Avancement (%) *'), { target: { value: '100' } });
    fireEvent.click(screen.getByRole('button', { name: 'Valider' }));

    const menu = await screen.findByLabelText('Responsable du pressoir');
    expect(screen.getByLabelText('Poids prévu (kg)')).toHaveValue(50);
    fireEvent.change(menu, { target: { value: 'pressoir-1:responsable-1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Transmettre' }));
    await waitFor(() => expect(transmettre).toHaveBeenCalledWith({
      tourneeId: 'tournee-7',
      donnees: { pressoirId: 'pressoir-1', responsableId: 'responsable-1', poidsPrevuKg: 50 },
    }));
  });

  it("affiche le verger, l'avancement et les kilos à l'agriculteur en lecture seule", () => {
    session.role = 'AGRICULTEUR';
    ouvrir();
    expect(screen.getByRole('heading', { name: 'Mes tournées de récolte' })).toBeInTheDocument();
    expect(screen.getByText('Verger Sud · 20 % · 50 kg')).toBeInTheDocument();
    expect(screen.getByText('Verger Sud : 20 %')).toBeInTheDocument();
    expect(screen.getByText('Réception confirmée au Pressoir de Sfax')).toBeInTheDocument();
    expect(screen.queryByText('Alerte terrain')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Modifier l’avancement' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Nouvelle tournée' })).not.toBeInTheDocument();
  });
});
