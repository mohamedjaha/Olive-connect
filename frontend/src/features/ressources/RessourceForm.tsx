import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Input } from '@/components/ui/Input';
import { ressourceSchema, ressourceVersRequete, type RessourceForm as Valeurs } from './schemas';
import type { Ressource, RessourceCreate } from '@/types/ressource';

interface Props {
  /** Quand fourni, le formulaire est en mode modification. */
  ressource?: Ressource;
  onSubmit: (data: RessourceCreate) => Promise<void>;
  isLoading: boolean;
  /** Ferme le formulaire (modale) ; par défaut, réinitialise les champs. */
  onAnnuler?: () => void;
}

const CATEGORIE_OPTIONS = [
  { value: 'OUVRIER', label: 'Ouvrier' },
  { value: 'TRACTEUR', label: 'Tracteur' },
  { value: 'BENNE', label: 'Benne' },
  { value: 'MATERIEL', label: 'Matériel' },
];

const ETAT_OPTIONS = [
  { value: 'OPERATIONNELLE', label: 'Opérationnelle' },
  { value: 'EN_MAINTENANCE', label: 'En maintenance' },
  { value: 'HORS_SERVICE', label: 'Hors service' },
];

export function RessourceForm({ ressource, onSubmit, isLoading, onAnnuler }: Props) {
  const form = useForm<Valeurs>({
    resolver: zodResolver(ressourceSchema),
    defaultValues: {
      nom: ressource?.nom ?? '',
      categorie: ressource?.categorie ?? 'OUVRIER',
      etat: ressource?.etat ?? 'OPERATIONNELLE',
      indisponibilites: (ressource?.indisponibilites ?? []).map((c) => ({
        debut: c.debut,
        fin: c.fin,
      })),
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: 'indisponibilites',
  });

  const soumettre = async (valeurs: Valeurs) => {
    try {
      await onSubmit(ressourceVersRequete(valeurs));
    } catch (erreur) {
      form.setError('root', { message: erreur instanceof Error ? erreur.message : 'Enregistrement impossible' });
    }
  };

  return (
    <form onSubmit={form.handleSubmit(soumettre)} className="space-y-4">
      <Input
        label="Nom *"
        error={form.formState.errors.nom?.message}
        {...form.register('nom')}
      />

      <Select
        label="Catégorie *"
        options={CATEGORIE_OPTIONS}
        error={form.formState.errors.categorie?.message}
        {...form.register('categorie')}
      />

      <Select
        label="État *"
        options={ETAT_OPTIONS}
        error={form.formState.errors.etat?.message}
        {...form.register('etat')}
      />

      <fieldset className="space-y-3">
        <legend className="text-sm font-medium" style={{ color: 'var(--color-ink)' }}>
          Indisponibilités
        </legend>

        {fields.map((field, index) => {
          const erreurDebut =
            form.formState.errors.indisponibilites?.[index]?.debut?.message;
          const erreurFin =
            form.formState.errors.indisponibilites?.[index]?.fin?.message;
          return (
            <div
              key={field.id}
              className="flex flex-wrap items-end gap-2 border-b border-solid pb-2"
              style={{ borderColor: 'var(--color-rule)' }}
            >
              <Input
                label={`Début #${index + 1}`}
                type="text"
                placeholder="2026-12-03T08:00"
                error={erreurDebut}
                {...form.register(`indisponibilites.${index}.debut`)}
                className="flex-1 min-w-[10rem]"
              />
              <Input
                label={`Fin #${index + 1}`}
                type="text"
                placeholder="2026-12-03T12:00"
                error={erreurFin}
                {...form.register(`indisponibilites.${index}.fin`)}
                className="flex-1 min-w-[10rem]"
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => remove(index)}
                aria-label="Supprimer ce créneau"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              </Button>
            </div>
          );
        })}

        <div className="flex justify-end">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => append({ debut: '', fin: '' })}
          >
            <Plus className="w-3 h-3 mr-1" aria-hidden="true" /> Ajouter un créneau
          </Button>
        </div>
      </fieldset>

      {form.formState.errors.root?.message && (
        <p role="alert" style={{ color: 'var(--color-error)' }}>{form.formState.errors.root.message}</p>
      )}
      <div className="flex justify-end gap-2 pt-4">
        <Button type="button" variant="ghost" onClick={onAnnuler ?? (() => form.reset())}>
          Annuler
        </Button>
        <Button type="submit" loading={isLoading}>
          {ressource ? 'Modifier' : 'Ajouter'}
        </Button>
      </div>
    </form>
  );
}
