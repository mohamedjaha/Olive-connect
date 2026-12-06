import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useUtilisateurs } from '@/features/admin/hooks';
import { PressoirForm } from './PressoirForm';

vi.mock('@/features/admin/hooks', () => ({ useUtilisateurs: vi.fn() }));

const karim = {
  id: '64b7f0c2a1d3e4f5a6b7c8e1',
  prenom: 'Karim',
  nom: 'Jlassi',
  actif: true,
  role: 'RESPONSABLE_PRESSOIR',
};
const amel = { ...karim, id: '64b7f0c2a1d3e4f5a6b7c8e3', prenom: 'Amel', nom: 'Mansour' };
const inactif = { ...karim, id: '64b7f0c2a1d3e4f5a6b7c8e4', prenom: 'Inactif', actif: false };
const autresRoles = { ...karim, id: '64b7f0c2a1d3e4f5a6b7c8e5', prenom: 'Membre', role: 'AGRICULTEUR' };
const comptesCharges = { data: [autresRoles, inactif, karim, amel] } as ReturnType<typeof useUtilisateurs>;
const pressoir = {
  id: '64b7f0c2a1d3e4f5a6b7c8d1',
  nom: 'Pressoir de Sfax',
  capaciteTotaleKg: 10000,
  capaciteDisponibleKg: 8000,
  localisation: { latitude: 34.74, longitude: 10.76 },
  responsablesIds: [karim.id],
};

describe('Sélection des responsables du pressoir', () => {
  beforeEach(() => {
    vi.mocked(useUtilisateurs).mockReturnValue(comptesCharges);
  });

  it('propose les responsables actifs par nom à la création et transmet leurs identifiants', async () => {
    const enregistrer = vi.fn().mockResolvedValue(undefined);
    render(<PressoirForm onSubmit={enregistrer} isLoading={false} />);

    fireEvent.change(screen.getByLabelText('Nom du pressoir *'), { target: { value: pressoir.nom } });
    fireEvent.change(screen.getByLabelText('Capacité totale (kg) *'), { target: { value: 10000 } });
    fireEvent.change(screen.getByLabelText('Latitude *'), { target: { value: 34.74 } });
    fireEvent.change(screen.getByLabelText('Longitude *'), { target: { value: 10.76 } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter un responsable' }));
    const premier = screen.getByRole('combobox', { name: 'Responsable 1' });
    expect(within(premier).getAllByRole('option').map((option) => option.textContent))
      .toEqual(['Sélectionner un responsable', 'Amel Mansour', 'Karim Jlassi']);
    fireEvent.change(premier, { target: { value: karim.id } });
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter un responsable' }));
    const second = screen.getByRole('combobox', { name: 'Responsable 2' });
    expect(within(second).queryByRole('option', { name: 'Karim Jlassi' })).not.toBeInTheDocument();
    fireEvent.change(second, { target: { value: amel.id } });
    fireEvent.click(screen.getByRole('button', { name: 'Créer le pressoir' }));

    await waitFor(() => expect(enregistrer).toHaveBeenCalledWith({
      nom: pressoir.nom,
      capaciteTotaleKg: pressoir.capaciteTotaleKg,
      localisation: pressoir.localisation,
      responsablesIds: [karim.id, amel.id],
    }));
  });

  it('conserve la sélection existante lorsque les noms arrivent après le chargement', async () => {
    const enregistrer = vi.fn().mockResolvedValue(undefined);
    vi.mocked(useUtilisateurs).mockReturnValue({ isPending: true } as ReturnType<typeof useUtilisateurs>);
    const formulaire = <PressoirForm pressoir={pressoir} onSubmit={enregistrer} isLoading={false} />;
    const { rerender } = render(formulaire);
    expect(screen.getByRole('combobox', { name: 'Responsable 1' })).toHaveDisplayValue('Responsable déjà associé');
    vi.mocked(useUtilisateurs).mockReturnValue(comptesCharges);
    rerender(<PressoirForm pressoir={pressoir} onSubmit={enregistrer} isLoading={false} />);
    expect(screen.getByRole('combobox', { name: 'Responsable 1' })).toHaveDisplayValue('Karim Jlassi');
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    await waitFor(() => expect(enregistrer).toHaveBeenCalledWith(expect.objectContaining({ responsablesIds: [karim.id] })));
  });

  it('signale une affectation devenue inactive et permet de la retirer', () => {
    render(<PressoirForm
      pressoir={{ ...pressoir, responsablesIds: [inactif.id] }}
      onSubmit={vi.fn()}
      isLoading={false}
    />);
    expect(screen.getByRole('combobox', { name: 'Responsable 1' }))
      .toHaveDisplayValue('Inactif Jlassi (indisponible)');
    expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Retirer le responsable 1' }));
    expect(screen.getByRole('button', { name: 'Enregistrer' })).toBeEnabled();
  });
});
