import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { LocateFixed } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input, Textarea } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { useReferentielVergers } from '@/features/vergers/hooks';
import { LIBELLE_CATEGORIE_ALERTE } from '@/domain/libelles';
import { alerteSchema, type AlerteForm as Valeurs } from './schemas';
import type { AlerteCreate } from '@/types/alerte';

type EtatPosition = 'inconnue' | 'chargement' | 'detectee' | 'refusee' | 'indisponible';

const MESSAGE_POSITION: Record<EtatPosition, string> = {
  inconnue: '',
  chargement: 'Localisation en cours…',
  detectee: 'Position détectée. Vous pouvez la corriger à la main.',
  refusee: 'Position refusée par le navigateur. Saisissez les coordonnées à la main.',
  indisponible: 'Ce navigateur ne fournit pas de position. Saisissez les coordonnées à la main.',
};

interface Props {
  /** Quand le verger est imposé par l'écran, la sélection disparaît. */
  vergerId?: string;
  onSubmit: (data: AlerteCreate) => Promise<void>;
  isLoading: boolean;
}

export function AlerteForm({ vergerId, onSubmit, isLoading }: Props) {
  const { data: vergers = [] } = useReferentielVergers();
  const [etatPosition, setEtatPosition] = useState<EtatPosition>('inconnue');

  const form = useForm<Valeurs>({
    resolver: zodResolver(alerteSchema),
    defaultValues: {
      vergerId: vergerId ?? '',
      categorie: 'MATURITE',
      description: '',
      latitude: '',
      longitude: '',
    },
  });

  /** F2.1 : géolocalisation navigateur, avec repli sur la saisie manuelle. */
  const utiliserMaPosition = () => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setEtatPosition('indisponible');
      return;
    }

    setEtatPosition('chargement');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        form.setValue('latitude', position.coords.latitude.toFixed(6), { shouldValidate: true });
        form.setValue('longitude', position.coords.longitude.toFixed(6), { shouldValidate: true });
        setEtatPosition('detectee');
      },
      () => setEtatPosition('refusee'),
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
    );
  };

  const soumettre = (valeurs: Valeurs) => {
    const latitude = valeurs.latitude?.trim() ?? '';
    const longitude = valeurs.longitude?.trim() ?? '';
    const localisation =
      latitude !== '' && longitude !== ''
        ? {
            latitude: Number(latitude.replace(',', '.')),
            longitude: Number(longitude.replace(',', '.')),
          }
        : undefined;

    return onSubmit({
      vergerId: vergerId ?? valeurs.vergerId,
      categorie: valeurs.categorie,
      description: valeurs.description.trim(),
      localisation,
    });
  };

  return (
    <form onSubmit={form.handleSubmit(soumettre)} className="space-y-4">
      {!vergerId && (
        <Select
          label="Verger *"
          options={vergers.map((v) => ({ value: v.id, label: v.nom }))}
          placeholder="Sélectionner un verger"
          error={form.formState.errors.vergerId?.message}
          {...form.register('vergerId')}
        />
      )}

      <Select
        label="Catégorie"
        options={[
          { value: 'MATURITE', label: `${LIBELLE_CATEGORIE_ALERTE.MATURITE} optimale` },
          { value: 'PROBLEME', label: 'Problème (pluie, ravageurs, autre)' },
        ]}
        error={form.formState.errors.categorie?.message}
        {...form.register('categorie')}
      />

      <Textarea
        label="Description *"
        rows={4}
        error={form.formState.errors.description?.message}
        placeholder="Décrivez l'alerte : maturité observée, problème rencontré…"
        {...form.register('description')}
      />

      <fieldset className="space-y-3">
        <legend className="text-sm font-medium" style={{ color: 'var(--color-ink)' }}>
          Position du signalement
        </legend>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={utiliserMaPosition}
            loading={etatPosition === 'chargement'}
          >
            <LocateFixed className="w-4 h-4 mr-2" aria-hidden="true" />
            Utiliser ma position
          </Button>
          <p
            className="text-sm"
            style={{ color: 'var(--color-muted)' }}
            role="status"
            aria-live="polite"
          >
            {MESSAGE_POSITION[etatPosition]}
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            label="Latitude"
            inputMode="decimal"
            placeholder="34.740000"
            error={form.formState.errors.latitude?.message}
            {...form.register('latitude')}
          />
          <Input
            label="Longitude"
            inputMode="decimal"
            placeholder="10.760000"
            error={form.formState.errors.longitude?.message}
            {...form.register('longitude')}
          />
        </div>

        <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
          Facultatif : sans coordonnées, la position du verger est utilisée.
        </p>
      </fieldset>

      <div className="flex justify-end gap-2 pt-4">
        <Button type="button" variant="ghost" onClick={() => form.reset()}>
          Annuler
        </Button>
        <Button type="submit" loading={isLoading}>
          Signaler
        </Button>
      </div>
    </form>
  );
}
