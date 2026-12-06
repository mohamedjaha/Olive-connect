import { Controller, useFieldArray, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Trash2, Info } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { useUtilisateurs } from '@/features/admin/hooks';
import {
  pressoirSchema,
  valeursVersRequete,
  type PressoirForm as Valeurs,
} from './schemas';
import { formaterKg } from '@/domain/pressoirs';
import type { Pressoir, PressoirRequest } from '@/types/pressoir';

interface Props {
  /** Quand fourni, le formulaire est en mode modification. */
  pressoir?: Pressoir;
  onSubmit: (donnees: PressoirRequest) => Promise<void>;
  isLoading: boolean;
  onAnnuler?: () => void;
}

export function PressoirForm({ pressoir, onSubmit, isLoading, onAnnuler }: Props) {
  const { data: comptes, isPending, isError, refetch } = useUtilisateurs();
  const form = useForm<Valeurs>({
    resolver: zodResolver(pressoirSchema),
    defaultValues: {
      nom: pressoir?.nom ?? '',
      capaciteTotaleKg: pressoir ? String(pressoir.capaciteTotaleKg) : '',
      longitude:
        pressoir?.localisation?.longitude !== undefined
          ? String(pressoir.localisation.longitude)
          : '',
      latitude:
        pressoir?.localisation?.latitude !== undefined
          ? String(pressoir.localisation.latitude)
          : '',
      responsablesIds: (pressoir?.responsablesIds ?? []).map((id) => ({ id })),
    },
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: 'responsablesIds',
  });
  const selections = useWatch({ control: form.control, name: 'responsablesIds' });

  const nomComplet = ({ prenom, nom }: { prenom: string; nom: string }) =>
    [prenom, nom].filter(Boolean).join(' ') || 'Compte sans nom';
  const responsables = (comptes ?? []).filter((compte) => compte.role === 'RESPONSABLE_PRESSOIR' && compte.actif === true);
  const options = responsables.map((compte) => {
    const nom = nomComplet(compte);
    const homonyme = responsables.some((autre) => autre.id !== compte.id && nomComplet(autre) === nom);
    return { value: compte.id, label: homonyme ? `${nom} (${compte.email})` : nom };
  }).sort((a, b) => a.label.localeCompare(b.label, 'fr'));
  const idsSelectionnes = new Set(selections.map(({ id }) => id));
  const idsEligibles = new Set(options.map(({ value }) => value));
  const peutAjouter = !idsSelectionnes.has('') && options.some(({ value }) => !idsSelectionnes.has(value));
  const contientResponsableIndisponible = comptes !== undefined
    && selections.some(({ id }) => id !== '' && !idsEligibles.has(id));

  const soumettre = async (valeurs: Valeurs) => {
    if (contientResponsableIndisponible) return;
    try {
      await onSubmit(valeursVersRequete(valeurs));
    } catch {
      // La page des pressoirs affiche le message de la mutation dans la modale.
    }
  };

  return (
    <form onSubmit={form.handleSubmit(soumettre)} className="space-y-5">
      <Input
        label="Nom du pressoir *"
        error={form.formState.errors.nom?.message}
        {...form.register('nom')}
      />

      <Input
        label="Capacité totale (kg) *"
        type="number"
        inputMode="numeric"
        min="0"
        step="1"
        error={form.formState.errors.capaciteTotaleKg?.message}
        helperText="Quantité d'olives que le pressoir peut recevoir au total."
        {...form.register('capaciteTotaleKg')}
      />

      {pressoir && (
        <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
          Capacité disponible actuelle : {formaterKg(pressoir.capaciteDisponibleKg)}.
        </p>
      )}

      <fieldset className="space-y-3">
        <legend className="text-sm font-medium" style={{ color: 'var(--color-ink)' }}>
          Localisation
        </legend>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input
            label="Latitude *"
            type="number"
            inputMode="decimal"
            step="any"
            placeholder="34.740000"
            error={form.formState.errors.latitude?.message}
            {...form.register('latitude')}
          />
          <Input
            label="Longitude *"
            type="number"
            inputMode="decimal"
            step="any"
            placeholder="10.760000"
            error={form.formState.errors.longitude?.message}
            {...form.register('longitude')}
          />
        </div>
        <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
          Coordonnées GPS du pressoir (format décimal, ex. 34.7400 / 10.7600).
        </p>
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="text-sm font-medium" style={{ color: 'var(--color-ink)' }}>
          Responsables du pressoir
        </legend>

        {isPending && <p role="status" className="text-sm">Chargement des responsables…</p>}
        {isError && (
          <div className="flex flex-wrap items-center gap-2">
            <p role="alert" className="text-sm">Impossible de charger la liste des responsables.</p>
            <Button type="button" variant="outline" size="sm" onClick={() => void refetch()}>
              Réessayer
            </Button>
          </div>
        )}
        {comptes && options.length === 0 && (
          <p className="text-sm">Aucun compte actif avec le rôle Responsable du pressoir.</p>
        )}

        {fields.length === 0 && (
          <p className="flex items-start gap-2 text-sm" style={{ color: 'var(--color-muted)' }}>
            <Info className="w-4 h-4 mt-0.5 flex-shrink-0" aria-hidden="true" />
            <span>
              Aucun responsable : le pressoir ne sera visible que par
              l'administrateur et le responsable collecte.
            </span>
          </p>
        )}

        {fields.map((field, index) => (
          <div
            key={field.id}
            className="flex items-end gap-2 border-b border-solid pb-2"
            style={{ borderColor: 'var(--color-rule)' }}
          >
            <Controller
              control={form.control}
              name={`responsablesIds.${index}.id`}
              render={({ field: choix, fieldState }) => {
                const disponibles = options.filter(({ value }) =>
                  value === choix.value || !idsSelectionnes.has(value));
                const ancien = comptes?.find(({ id }) => id === choix.value);
                const indisponible = choix.value && !idsEligibles.has(choix.value);
                if (indisponible) {
                  disponibles.unshift({
                    value: choix.value,
                    label: ancien ? `${nomComplet(ancien)} (indisponible)`
                      : comptes ? 'Compte indisponible' : 'Responsable déjà associé',
                  });
                }
                return (
                  <Select
                    {...choix}
                    label={`Responsable ${index + 1}`}
                    placeholder="Sélectionner un responsable"
                    options={disponibles}
                    error={fieldState.error?.message ?? (
                      comptes && indisponible ? 'Remplacez ou retirez ce responsable indisponible.' : undefined
                    )}
                    className="flex-1"
                  />
                );
              }}
            />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => remove(index)}
              aria-label={`Retirer le responsable ${index + 1}`}
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
            </Button>
          </div>
        ))}

        {typeof form.formState.errors.responsablesIds?.message === 'string' && (
          <p className="text-sm" style={{ color: 'var(--color-error)' }} role="alert">
            {form.formState.errors.responsablesIds.message}
          </p>
        )}

        <div className="flex flex-col sm:flex-row sm:justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => append({ id: '' })}
            disabled={!peutAjouter}
            className="whitespace-nowrap"
          >
            <Plus className="w-3 h-3 mr-1" aria-hidden="true" /> Ajouter un responsable
          </Button>
        </div>

      </fieldset>

      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
        <Button type="button" variant="ghost" onClick={onAnnuler ?? (() => form.reset())}>
          Annuler
        </Button>
        <Button type="submit" loading={isLoading} disabled={contientResponsableIndisponible}>
          {pressoir ? 'Enregistrer' : 'Créer le pressoir'}
        </Button>
      </div>
    </form>
  );
}
