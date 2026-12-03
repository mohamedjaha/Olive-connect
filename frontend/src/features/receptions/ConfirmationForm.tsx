import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import {
  confirmationSchema,
  confirmationVersRequete,
  type ConfirmationForm as Valeurs,
} from './schemas';
import { LIBELLE_QUALITE_OLIVE } from '@/domain/libelles';
import { formaterKg } from '@/domain/pressoirs';
import type { Reception, ReceptionConfirmation } from '@/types/reception';

interface Props {
  reception: Reception;
  onSubmit: (donnees: ReceptionConfirmation) => Promise<void>;
  isLoading: boolean;
  onAnnuler: () => void;
}

/** Valeur `datetime-local` de l'instant présent (fuseau local). */
function maintenantLocal(): string {
  const date = new Date();
  const decalage = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - decalage).toISOString().slice(0, 16);
}

/**
 * Confirmation d'une réception : poids réel, qualité et date.
 * Le poids prévu sert de valeur de départ mais reste modifiable : c'est
 * l'écart entre prévu et réel qui libère ou consomme la capacité du pressoir.
 */
export function ConfirmationForm({ reception, onSubmit, isLoading, onAnnuler }: Props) {
  const form = useForm<Valeurs>({
    resolver: zodResolver(confirmationSchema),
    defaultValues: {
      poidsKg:
        reception.poidsPrevuKg !== undefined ? String(reception.poidsPrevuKg) : '',
      qualite: 'BONNE',
      dateReception: maintenantLocal(),
    },
  });

  const soumettre = (valeurs: Valeurs) =>
    onSubmit(confirmationVersRequete(valeurs));

  return (
    <form onSubmit={form.handleSubmit(soumettre)} className="space-y-5">
      <p className="text-sm" style={{ color: 'var(--color-ink-2)' }}>
        Poids prévu déclaré : <strong>{formaterKg(reception.poidsPrevuKg)}</strong>.
        La confirmation enregistre le poids réel et libère la réservation.
      </p>

      <Input
        label="Poids réel reçu (kg) *"
        type="number"
        inputMode="decimal"
        min="0"
        step="any"
        error={form.formState.errors.poidsKg?.message}
        {...form.register('poidsKg')}
      />

      <Select
        label="Qualité des olives *"
        options={(['BONNE', 'MOYENNE', 'MAUVAISE'] as const).map((qualite) => ({
          value: qualite,
          label: LIBELLE_QUALITE_OLIVE[qualite],
        }))}
        error={form.formState.errors.qualite?.message}
        {...form.register('qualite')}
      />

      <Input
        label="Date de réception"
        type="datetime-local"
        error={form.formState.errors.dateReception?.message}
        helperText="Laisser vide pour retenir l'heure de la confirmation."
        {...form.register('dateReception')}
      />

      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
        <Button type="button" variant="ghost" onClick={onAnnuler}>
          Annuler
        </Button>
        <Button type="submit" loading={isLoading}>
          Confirmer la réception
        </Button>
      </div>
    </form>
  );
}
