import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Input } from '@/components/ui/Input';
import { tourneeSchema, type TourneeForm as Valeurs } from './schemas';
import { useReferentielVergers } from '@/features/vergers/hooks';
import { useChefsEquipe, useRessourcesDisponibles } from './hooks';
import { versIsoUtc } from './dates';
import type { TourneeCreate } from '@/types/tournee';

export interface DemandeTournee {
  id: string;
  vergerId: string;
  nomVerger: string;
}

interface Props {
  demande?: DemandeTournee;
  onSubmit: (data: TourneeCreate) => Promise<void>;
  isLoading: boolean;
  /** Ferme le formulaire (modale) ; par défaut, réinitialise les champs. */
  onAnnuler?: () => void;
}

export function TourneeForm({ demande, onSubmit, isLoading, onAnnuler }: Props) {
  const { data: vergers = [] } = useReferentielVergers();
  const { data: chefs = [] } = useChefsEquipe();
  const { data: ressources = [] } = useRessourcesDisponibles();

  const form = useForm<Valeurs>({
    resolver: zodResolver(tourneeSchema) as any,
    defaultValues: {
      dateDebut: '',
      dateFin: '',
      chefEquipeId: '',
      vergers: [{ vergerId: demande?.vergerId ?? '', ordre: 1, demandeId: demande?.id ?? '' }],
      ressources: [],
    },
  });

  const { fields: etapes, append: appendEtape, remove: removeEtape } = useFieldArray({
    control: form.control,
    name: 'vergers',
  });

  const { fields: reservations, append: appendReservation, remove: removeReservation } =
    useFieldArray({
      control: form.control,
      name: 'ressources',
    });

  const ajouterEtape = () => {
    const prochainOrdre = (form.getValues('vergers') as any[]).length + 1;
    appendEtape({ vergerId: '', ordre: prochainOrdre, demandeId: '' });
  };

  const supprimerEtape = (index: number) => {
    removeEtape(index);
  };

  const ajouterReservation = () => {
    appendReservation({ ressourceId: '', debut: '', fin: '' });
  };

  const supprimerReservation = (index: number) => {
    removeReservation(index);
  };

  const soumettre = (valeurs: Valeurs) => {
    // Le backend exige du ISO-8601 UTC (Instant.parse) : les valeurs
    // datetime-local (heure locale, sans fuseau) sont converties ici.
    const donnees: TourneeCreate = {
      dateDebut: versIsoUtc(valeurs.dateDebut),
      dateFin: versIsoUtc(valeurs.dateFin),
      chefEquipeId: valeurs.chefEquipeId,
      vergers: valeurs.vergers.map((v) => ({
        vergerId: v.vergerId,
        ...(v.ordre !== undefined ? { ordre: v.ordre } : {}),
        ...(v.demandeId ? { demandeId: v.demandeId } : {}),
      })),
      ...(valeurs.ressources && valeurs.ressources.length > 0
        ? {
            ressources: valeurs.ressources.map((r) => ({
              ressourceId: r.ressourceId,
              debut: versIsoUtc(r.debut),
              fin: versIsoUtc(r.fin),
            })),
          }
        : {}),
    };
    return onSubmit(donnees);
  };

  const vergerOptions = vergers.map((v) => ({ value: v.id, label: v.nom }));
  const chefOptions = chefs.map((c) => ({
    value: c.id,
    label: [c.prenom, c.nom].filter(Boolean).join(' '),
  }));
  const ressourceOptions = ressources.map((r) => ({ value: r.id, label: r.nom }));

  return (
    <form onSubmit={form.handleSubmit(soumettre)} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Date de début *"
          type="datetime-local"
          error={form.formState.errors.dateDebut?.message}
          {...form.register('dateDebut')}
        />
        <Input
          label="Date de fin *"
          type="datetime-local"
          error={form.formState.errors.dateFin?.message}
          {...form.register('dateFin')}
        />
        <Select
          label="Chef d'équipe *"
          options={chefOptions}
          error={form.formState.errors.chefEquipeId?.message}
          {...form.register('chefEquipeId')}
        />
      </div>

      <fieldset className="space-y-3 border border-solid p-4 rounded-lg" style={{ borderColor: 'var(--color-rule)' }}>
        <legend className="text-sm font-medium px-2" style={{ color: 'var(--color-ink)' }}>
          Étapes (vergers à collecter)
        </legend>

        {etapes.length === 0 && (
          <p className="text-sm text-center" style={{ color: 'var(--color-muted)' }}>
            Aucune étape. Ajoutez au moins un verger.
          </p>
        )}

        {etapes.map((etape, index) => {
          const erreurVerger =
            form.formState.errors.vergers?.[index]?.vergerId?.message;
          return (
            <div
              key={etape.id}
              className="grid grid-cols-1 sm:grid-cols-12 items-end gap-3 border-b border-solid pb-3"
              style={{ borderColor: 'var(--color-rule)' }}
            >
              {demande && index === 0 ? (
                <div className="sm:col-span-5">
                  <Input label="Verger de la demande" value={demande.nomVerger} readOnly />
                  <input type="hidden" {...form.register(`vergers.${index}.vergerId`)} />
                </div>
              ) : <Select
                label={`Verger ${index + 1} *`}
                options={vergerOptions}
                error={erreurVerger}
                {...form.register(`vergers.${index}.vergerId`)}
                className="sm:col-span-5"
              />}
              <Input
                label="Ordre"
                type="number"
                min="1"
                placeholder="1"
                error={
                  form.formState.errors.vergers?.[index]?.ordre?.message
                }
                {...form.register(`vergers.${index}.ordre`)}
                className="sm:col-span-2"
              />
              {demande && index === 0 ? (
                <div className="sm:col-span-4">
                  <span>Demande liée à cette étape</span>
                  <input type="hidden" {...form.register(`vergers.${index}.demandeId`)} />
                </div>
              ) : <Input
                label="Demande (optionnel)"
                placeholder="ID de la demande de récolte"
                error={
                  form.formState.errors.vergers?.[index]?.demandeId?.message
                }
                {...form.register(`vergers.${index}.demandeId`)}
                className="sm:col-span-4"
              />}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => supprimerEtape(index)}
                disabled={etapes.length === 1 || (Boolean(demande) && index === 0)}
                aria-label="Supprimer cette étape"
                className="justify-self-start sm:justify-self-end sm:col-span-1"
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
            onClick={ajouterEtape}
            className="w-full sm:w-auto whitespace-nowrap"
          >
            <Plus className="w-3 h-3 mr-1" aria-hidden="true" /> Ajouter une étape
          </Button>
        </div>
      </fieldset>

      <fieldset className="space-y-3 border border-solid p-4 rounded-lg" style={{ borderColor: 'var(--color-rule)' }}>
        <legend className="text-sm font-medium px-2" style={{ color: 'var(--color-ink)' }}>
          Ressources (réservations de créneaux — optionnel)
        </legend>

        {reservations.length === 0 && (
          <p className="text-sm text-center" style={{ color: 'var(--color-muted)' }}>
            Aucune ressource réservée.
          </p>
        )}

        {reservations.map((reservation, index) => {
          return (
            <div
              key={reservation.id}
              className="grid grid-cols-1 sm:grid-cols-12 items-end gap-3 border-b border-solid pb-3"
              style={{ borderColor: 'var(--color-rule)' }}
            >
              <Select
                label={`Ressource ${index + 1}`}
                options={ressourceOptions}
                error={
                  form.formState.errors.ressources?.[index]?.ressourceId?.message
                }
                {...form.register(`ressources.${index}.ressourceId`)}
                className="sm:col-span-4"
              />
              <Input
                label="Début"
                type="datetime-local"
                error={
                  form.formState.errors.ressources?.[index]?.debut?.message
                }
                {...form.register(`ressources.${index}.debut`)}
                className="sm:col-span-3"
              />
              <Input
                label="Fin"
                type="datetime-local"
                error={
                  form.formState.errors.ressources?.[index]?.fin?.message
                }
                {...form.register(`ressources.${index}.fin`)}
                className="sm:col-span-3"
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => supprimerReservation(index)}
                aria-label="Supprimer cette réservation"
                className="justify-self-start sm:justify-self-end sm:col-span-2"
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
            onClick={ajouterReservation}
            className="w-full sm:w-auto whitespace-nowrap"
          >
            <Plus className="w-3 h-3 mr-1" aria-hidden="true" /> Ajouter une réservation
          </Button>
        </div>
      </fieldset>

      <div className="flex justify-end pt-4">
        <Button type="button" variant="ghost" onClick={onAnnuler ?? (() => form.reset())}>
          Annuler
        </Button>
        <Button type="submit" loading={isLoading}>
          Créer la tournée
        </Button>
      </div>
    </form>
  );
}
