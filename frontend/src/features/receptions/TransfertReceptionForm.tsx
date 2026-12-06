import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { useDestinationsReception, useTransmettreReception } from './hooks';
import type { Tournee } from '@/types/tournee';

interface Props {
  tournee: Tournee;
  onTransmis: () => void;
  onAnnuler: () => void;
}

export function TransfertReceptionForm({ tournee, onTransmis, onAnnuler }: Props) {
  const { data: destinations = [], isPending, isError, refetch } = useDestinationsReception();
  const transmettre = useTransmettreReception();
  const [choix, setChoix] = useState('');
  const [poids, setPoids] = useState(() => {
    const total = tournee.etapes.reduce((somme, etape) => somme + (etape.quantiteRecolteeKg ?? 0), 0);
    return total > 0 ? String(Number(total.toFixed(3))) : '';
  });

  const cle = (destination: { pressoirId: string; responsableId: string }) =>
    `${destination.pressoirId}:${destination.responsableId}`;
  const destination = destinations.find((option) => cle(option) === choix);

  const envoyer = async (evenement: FormEvent<HTMLFormElement>) => {
    evenement.preventDefault();
    if (!destination || !Number.isFinite(Number(poids)) || Number(poids) <= 0) return;
    try {
      await transmettre.mutateAsync({
        tourneeId: tournee.id,
        donnees: {
          pressoirId: destination.pressoirId,
          responsableId: destination.responsableId,
          poidsPrevuKg: Number(poids),
        },
      });
      onTransmis();
    } catch {
      // Le formulaire affiche le refus et conserve la saisie.
    }
  };

  return (
    <form onSubmit={envoyer} className="space-y-4">
      <p>Choisissez qui recevra les olives. Une réception en attente sera créée pour ce pressoir.</p>
      {isPending && <p role="status">Chargement des responsables…</p>}
      {isError && (
        <div className="space-y-2">
          <p role="alert">Impossible de charger les responsables des pressoirs.</p>
          <Button type="button" variant="outline" onClick={() => void refetch()}>Réessayer</Button>
        </div>
      )}
      {!isPending && !isError && destinations.length === 0 && (
        <p>Aucun pressoir avec un responsable actif. Demandez à un administrateur d’en associer un.</p>
      )}
      {destinations.length > 0 && (
        <Select
          label="Responsable du pressoir"
          placeholder="Sélectionner un responsable"
          options={destinations.map((option) => ({
            value: cle(option),
            label: `${option.prenom} ${option.nom} · ${option.pressoirNom}`.trim(),
          }))}
          value={choix}
          onChange={(e) => setChoix(e.target.value)}
          required
        />
      )}
      <Input
        label="Poids prévu (kg)"
        type="number"
        step="any"
        min="0"
        value={poids}
        onChange={(e) => setPoids(e.target.value)}
        required
      />
      {transmettre.error && (
        <p role="alert" style={{ color: 'var(--color-error)' }}>{transmettre.error.message}</p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onAnnuler} disabled={transmettre.isPending}>Plus tard</Button>
        <Button type="submit" disabled={!destination || Number(poids) <= 0} loading={transmettre.isPending}>
          Transmettre
        </Button>
      </div>
    </form>
  );
}
