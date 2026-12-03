import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { capaciteSchema, type CapaciteForm as Valeurs } from './schemas';
import { formaterKg, poidsReserveKg } from '@/domain/pressoirs';
import type { Pressoir } from '@/types/pressoir';

interface Props {
  pressoir: Pressoir;
  onSubmit: (capaciteTotaleKg: number) => Promise<void>;
  isLoading: boolean;
  onAnnuler: () => void;
}

/**
 * Ajustement de la capacité totale par le responsable du pressoir.
 * Le backend refuse (409) une capacité inférieure aux réceptions en attente :
 * on affiche le poids déjà réservé pour que la saisie soit comprise d'avance.
 */
export function CapaciteForm({ pressoir, onSubmit, isLoading, onAnnuler }: Props) {
  const form = useForm<Valeurs>({
    resolver: zodResolver(capaciteSchema),
    defaultValues: { capaciteTotaleKg: String(pressoir.capaciteTotaleKg) },
  });

  const reserve = poidsReserveKg(pressoir);

  const soumettre = (valeurs: Valeurs) =>
    onSubmit(Number(valeurs.capaciteTotaleKg.trim().replace(',', '.')));

  return (
    <form onSubmit={form.handleSubmit(soumettre)} className="space-y-4">
      <div className="space-y-1 text-sm" style={{ color: 'var(--color-ink-2)' }}>
        <p>
          <strong>{pressoir.nom}</strong> — capacité actuelle :{' '}
          {formaterKg(pressoir.capaciteTotaleKg)}
        </p>
        <p style={{ color: 'var(--color-muted)' }}>
          Déjà réservé par des réceptions en attente : {formaterKg(reserve)}. La
          nouvelle capacité doit rester supérieure ou égale à ce poids.
        </p>
      </div>

      <Input
        label="Nouvelle capacité totale (kg) *"
        type="number"
        inputMode="numeric"
        min="0"
        step="1"
        error={form.formState.errors.capaciteTotaleKg?.message}
        {...form.register('capaciteTotaleKg')}
      />

      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
        <Button type="button" variant="ghost" onClick={onAnnuler}>
          Annuler
        </Button>
        <Button type="submit" loading={isLoading}>
          Enregistrer la capacité
        </Button>
      </div>
    </form>
  );
}
