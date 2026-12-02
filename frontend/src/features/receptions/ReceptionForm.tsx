import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import {
  declarationVersRequete,
  receptionSchema,
  type ReceptionForm as Valeurs,
} from './schemas';
import { formaterKg } from '@/domain/pressoirs';
import type { Pressoir } from '@/types/pressoir';
import type { Reception, ReceptionRequest } from '@/types/reception';
import type { Tournee } from '@/types/tournee';

interface Props {
  /** Quand fourni, le formulaire est en mode modification (pressoir figé). */
  reception?: Reception;
  pressoirs: Pressoir[];
  tournees: Tournee[];
  onSubmit: (donnees: ReceptionRequest) => Promise<void>;
  isLoading: boolean;
  onAnnuler: () => void;
}

/** Libellé court d'une tournée dans la liste déroulante. */
function libelleTournee(tournee: Tournee): string {
  const jour = tournee.dateDebut?.slice(0, 10);
  const chef = tournee.chefEquipeNom ? ` — ${tournee.chefEquipeNom}` : '';
  return jour ? `Tournée du ${jour.split('-').reverse().join('/')}${chef}` : `Tournée ${tournee.id}`;
}

/**
 * Déclaration (ou modification) d'une réception en attente.
 * Le poids prévu réserve la capacité du pressoir : il est rappelé à côté du
 * champ pour éviter les réservations involontaires.
 */
export function ReceptionForm({
  reception,
  pressoirs,
  tournees,
  onSubmit,
  isLoading,
  onAnnuler,
}: Props) {
  const form = useForm<Valeurs>({
    resolver: zodResolver(receptionSchema),
    defaultValues: {
      pressoirId: reception?.pressoirId ?? '',
      poidsPrevuKg:
        reception?.poidsPrevuKg !== undefined ? String(reception.poidsPrevuKg) : '',
      tourneeId: reception?.tourneeId ?? '',
      origine: reception?.origine ?? '',
    },
  });

  const pressoirChoisi = pressoirs.find(
    (pressoir) => pressoir.id === form.watch('pressoirId'),
  );

  const soumettre = (valeurs: Valeurs) => onSubmit(declarationVersRequete(valeurs));

  return (
    <form onSubmit={form.handleSubmit(soumettre)} className="space-y-5">
      <Select
        label="Pressoir *"
        options={pressoirs.map((pressoir) => ({
          value: pressoir.id,
          label: pressoir.nom,
        }))}
        placeholder="Choisir un pressoir"
        disabled={!!reception}
        error={form.formState.errors.pressoirId?.message}
        {...form.register('pressoirId')}
      />

      {pressoirChoisi && (
        <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
          Capacité disponible : {formaterKg(pressoirChoisi.capaciteDisponibleKg)} sur{' '}
          {formaterKg(pressoirChoisi.capaciteTotaleKg)}. Le poids prévu est réservé
          immédiatement.
        </p>
      )}

      <Input
        label="Poids prévu (kg) *"
        type="number"
        inputMode="decimal"
        min="0"
        step="any"
        error={form.formState.errors.poidsPrevuKg?.message}
        helperText="Estimation de l'apport à l'arrivée. Le poids réel est saisi à la confirmation."
        {...form.register('poidsPrevuKg')}
      />

      {tournees.length > 0 && (
        <Select
          label="Tournée d'origine"
          options={[
            { value: '', label: 'Aucune tournée' },
            ...tournees.map((tournee) => ({
              value: tournee.id,
              label: libelleTournee(tournee),
            })),
          ]}
          error={form.formState.errors.tourneeId?.message}
          {...form.register('tourneeId')}
        />
      )}

      <Input
        label="Origine (apport libre)"
        placeholder="Ex. apport direct, coopérative voisine"
        error={form.formState.errors.origine?.message}
        helperText="Renseignez une origine si l'apport n'est rattaché à aucune tournée."
        {...form.register('origine')}
      />

      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
        <Button type="button" variant="ghost" onClick={onAnnuler}>
          Annuler
        </Button>
        <Button type="submit" loading={isLoading}>
          {reception ? 'Enregistrer' : 'Déclarer la réception'}
        </Button>
      </div>
    </form>
  );
}
