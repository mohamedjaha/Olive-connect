import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/Card';
import { vergerCreateSchema, vergerUpdateSchema, type VergerCreateForm, type VergerUpdateForm } from './schemas';
import { LIBELLE_TYPE_OLIVE } from '@/domain/libelles';
import { Crosshair, Loader2 } from 'lucide-react';
import { useState } from 'react';

interface VergerFormProps {
  defaultValues?: Partial<VergerCreateForm>;
  onSubmit: (data: VergerCreateForm | VergerUpdateForm) => Promise<void>;
  isLoading?: boolean;
  mode: 'create' | 'update';
  /** Ferme le formulaire (modale) ; par défaut, retour à la page précédente. */
  onAnnuler?: () => void;
}

const TYPE_OLIVE_OPTIONS = Object.entries(LIBELLE_TYPE_OLIVE).map(([value, label]) => ({ value, label }));

export function VergerForm({ defaultValues, onSubmit, isLoading, mode, onAnnuler }: VergerFormProps) {
  const schema = mode === 'create' ? vergerCreateSchema : vergerUpdateSchema;
  const [isLocating, setIsLocating] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<VergerCreateForm | VergerUpdateForm>({
    resolver: zodResolver(schema),
    defaultValues: {
      nom: '',
      superficie: undefined,
      typeOlive: 'CHETOUI',
      localisation: { latitude: 34.7406, longitude: 10.7603 },
      maturite: null,
      ...defaultValues,
    },
  });

  const lat = watch('localisation.latitude');
  const lng = watch('localisation.longitude');

  const handleLatChange = (value: string) => {
    const num = parseFloat(value);
    if (!isNaN(num)) setValue('localisation.latitude', num, { shouldValidate: true });
  };
  const handleLngChange = (value: string) => {
    const num = parseFloat(value);
    if (!isNaN(num)) setValue('localisation.longitude', num, { shouldValidate: true });
  };

  const utiliserMaPosition = () => {
    if (!navigator.geolocation) {
      alert('La géolocalisation n\'est pas disponible sur ce navigateur.');
      return;
    }
    if (!window.isSecureContext) {
      alert('La géolocalisation nécessite une connexion sécurisée (HTTPS ou localhost).');
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        setValue('localisation.latitude', latitude);
        setValue('localisation.longitude', longitude);
        setIsLocating(false);
        alert(`Position trouvée : ${latitude.toFixed(6)}, ${longitude.toFixed(6)}`);
      },
      (err) => {
        setIsLocating(false);
        let msg = 'Impossible de récupérer la position.';
        if (err.code === err.PERMISSION_DENIED) msg = 'Permission refusée. Autorisez la géolocalisation dans votre navigateur.';
        else if (err.code === err.TIMEOUT) msg = 'Délai dépassé.';
        else if (err.code === err.POSITION_UNAVAILABLE) msg = 'Position indisponible.';
        alert(msg);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  return (
    <Card variant="sheet">
      <CardHeader>
        <CardTitle>{mode === 'create' ? 'Nouveau verger' : 'Modifier le verger'}</CardTitle>
      </CardHeader>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        <CardContent className="space-y-5 p-6">
          <Input
            label="Nom du verger *"
            placeholder="Ex: Verger Nord"
            error={errors.nom?.message}
            {...register('nom')}
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              type="number"
              step="0.1"
              min="0.1"
              max="1000"
              label="Superficie (ha) *"
              placeholder="12.5"
              error={errors.superficie?.message}
              {...register('superficie', { valueAsNumber: true })}
            />
            <Select
              label="Variété d'olive *"
              options={TYPE_OLIVE_OPTIONS}
              error={errors.typeOlive?.message}
              {...register('typeOlive')}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex flex-col gap-2 md:gap-4">
              <Input
                type="number"
                step="0.000001"
                min="-90"
                max="90"
                label="Latitude *"
                placeholder="34.740600"
                error={errors.localisation?.latitude?.message}
                value={lat?.toString() ?? ''}
                onChange={(e) => handleLatChange(e.target.value)}
              />
              <Input
                type="number"
                step="0.000001"
                min="-180"
                max="180"
                label="Longitude *"
                placeholder="10.760300"
                error={errors.localisation?.longitude?.message}
                value={lng?.toString() ?? ''}
                onChange={(e) => handleLngChange(e.target.value)}
              />
            </div>
            <div className="flex items-end">
              <Button
                type="button"
                variant="outline"
                onClick={utiliserMaPosition}
                disabled={isLocating}
                className="whitespace-nowrap h-11"
                aria-label="Utiliser ma position actuelle"
              >
                {isLocating ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" aria-hidden="true" />
                    Localisation...
                  </>
                ) : (
                  <>
                    <Crosshair className="w-4 h-4 mr-2" aria-hidden="true" />
                    Utiliser ma position
                  </>
                )}
              </Button>
            </div>
          </div>

          <label
            className="block text-sm font-medium"
            style={{ color: 'var(--color-ink)' }}
          >
            Maturité (% — facultatif)
            <input
              type="number"
              min={0}
              max={100}
              step={1}
              placeholder="Ex : 80"
              {...register('maturite', { setValueAs: (v) => (v === '' || v === null ? null : Number(v)) })}
              className="mt-1 w-full rounded-lg px-3 py-2"
              style={{ border: '1px solid', borderColor: 'var(--color-rule)', background: 'var(--color-paper-3)' }}
            />
            {errors.maturite?.message && (
              <span className="text-xs" style={{ color: 'var(--color-error)' }}>
                {errors.maturite.message}
              </span>
            )}
          </label>

          <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
            * Champs obligatoires. La géolocalisation automatique sera proposée sur mobile.
          </p>
        </CardContent>

        <CardFooter className="justify-end entry-foot" style={{ borderColor: 'var(--color-rule)' }}>
          <Button type="button" variant="ghost" onClick={onAnnuler ?? (() => window.history.back())}>
            Annuler
          </Button>
          <Button type="submit" loading={isLoading}>
            {mode === 'create' ? 'Créer' : 'Enregistrer'}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
