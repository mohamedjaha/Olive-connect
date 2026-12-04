import { useState, useMemo } from 'react';
import { MapPin, Filter, LockOpen, RefreshCw } from 'lucide-react';
import { MapView } from '@/components/map/MapView';
import { useCarteVergeres, useCartePublic } from '@/features/carte/hooks';
import { popupPrive, popupPublic, periodeCarte, apiVersDateLocale } from '@/domain/carte';
import { useRoleAccess } from '@/auth/SessionContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';

/**
 * Page Carte interactive (M8).
 *
 * - Bascule automatique public/privé selon rôle
 * - Filtres date (début/fin) → query string ISO UTC
 * - Markers dynamiques avec popups HTML différenciées
 * - Loading overlay + erreur + état vide
 * - Sans token Mapbox → affichage grisé + warning console (pas de crash)
 */
export function CartePage() {
  const [debut, setDebut] = useState<string>('');
  const [fin, setFin] = useState<string>('');

  const peutLirePrive = useRoleAccess(['ADMIN', 'RESPONSABLE_COLLECTE', 'AGRICULTEUR']);

  // Le backend exige debut ET fin ensemble, avec debut < fin strict
  // (CarteService.periode) : la validation est faite ici, jamais inventée.
  const filtres = useMemo(() => periodeCarte(debut, fin), [debut, fin]);

  const { data: privees = [], isLoading: loadingPrivee, error: errPrivee, refetch: refetchPrivee } = useCarteVergeres(filtres);
  const { data: publiques = [], isLoading: loadingPublique, refetch: refetchPublique } = useCartePublic();

  const vergers = peutLirePrive ? privees : publiques;
  const isLoading = peutLirePrive ? loadingPrivee : loadingPublique;
  const estPublic = !peutLirePrive;

  const markers = useMemo(
    () =>
      vergers.map((v) => ({
        id: v.id,
        coordinates: [v.localisation.longitude, v.localisation.latitude] as [number, number],
        popupContent: estPublic ? popupPublic(v as any) : popupPrive(v as any),
      })),
    [vergers, estPublic],
  );

  const handleFiltrer = () => {
    if (peutLirePrive) refetchPrivee();
    else refetchPublique();
  };

  const handleReset = () => {
    setDebut('');
    setFin('');
    if (peutLirePrive) refetchPrivee();
    else refetchPublique();
  };

  const debutLocale = apiVersDateLocale(filtres.debut);
  const finLocale = apiVersDateLocale(filtres.fin);
  const periodeIncomplete = Boolean((debut && !fin) || (!debut && fin));

  return (
    <div className="min-h-screen" style={{ background: 'var(--color-paper)' }}>
      <div className="container py-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <h1 className="text-2xl font-semibold" style={{ color: 'var(--color-ink)', fontFamily: 'var(--font-display)', letterSpacing: 'var(--tracking-display)' }}>
            Carte des vergers
            {estPublic && (
              <Badge variant="accent" className="ml-2">
                <LockOpen className="w-3 h-3 mr-1" aria-hidden="true" /> Public
              </Badge>
            )}
          </h1>
          <div className="flex flex-col sm:flex-row sm:items-end gap-3">
            <Input
              label="Début"
              type="date"
              value={debutLocale}
              onChange={(e) => setDebut(e.target.value)}
              className="w-full sm:w-40"
            />
            <Input
              label="Fin"
              type="date"
              value={finLocale}
              onChange={(e) => setFin(e.target.value)}
              className="w-full sm:w-40"
            />
            <Button onClick={handleFiltrer} size="sm" className="whitespace-nowrap sm:mb-0.5" disabled={isLoading || periodeIncomplete}>
              <Filter className="w-4 h-4 mr-1" aria-hidden="true" /> Filtrer
            </Button>
            <Button variant="outline" onClick={handleReset} size="sm" className="whitespace-nowrap sm:mb-0.5" disabled={isLoading}>
              <RefreshCw className="w-4 h-4 mr-1" aria-hidden="true" /> Réinitialiser
            </Button>
          </div>
        </div>

        {(periodeIncomplete || filtres.erreur) && (
          <p className="mb-3 text-sm" style={{ color: 'var(--color-error)' }} role="alert">
            {filtres.erreur ?? 'Indiquer les deux dates (début et fin) pour filtrer.'}
          </p>
        )}

        <Card className="h-[calc(100vh-220px)] flex flex-col">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center justify-between">
              <span>{estPublic ? 'Vergers publics' : 'Vergers (privé)'} — {vergers.length} résultat(s)</span>
              {estPublic && <MapPin className="w-4 h-4" style={{ color: 'var(--color-muted)' }} aria-hidden="true" />}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex-1 p-0 relative" style={{ borderRadius: 'var(--radius-card)', overflow: 'hidden' }}>
            {isLoading && (
              <div className="absolute inset-0 flex items-center justify-center" style={{ background: 'rgba(255,255,255,0.8)', zIndex: 10 }}>
                <div className="animate-spin rounded-full h-8 w-8 border-3 border-current border-t-transparent" style={{ color: 'var(--color-accent)' }} aria-label="Chargement des vergers" />
              </div>
            )}
            {errPrivee && (
              <div className="absolute inset-0 flex items-center justify-center p-4" style={{ background: 'rgba(255,255,255,0.9)', zIndex: 10, color: 'var(--color-error)' }}>
                Erreur de chargement : {errPrivee instanceof Error ? errPrivee.message : 'Inconnue'}
                <Button variant="outline" className="ml-3" size="sm" onClick={handleFiltrer}>
                  Réessayer
                </Button>
              </div>
            )}
            {!isLoading && !errPrivee && vergers.length === 0 && (
              <div className="absolute inset-0 flex items-center justify-center" style={{ color: 'var(--color-muted)' }}>
                Aucun verger pour ces filtres.
              </div>
            )}
            <MapView
              center={[10.76, 34.74]}
              zoom={11}
              markers={markers}
              style="mapbox://styles/mapbox/streets-v12"
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}