import { useMemo } from 'react';
import { MapPin, LockOpen } from 'lucide-react';
import { MapView } from '@/components/map/MapView';
import { useCarteVergeres, useCartePublic } from '@/features/carte/hooks';
import { popupPrive, popupPublic } from '@/domain/carte';
import { useRoleAccess } from '@/auth/SessionContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';

/**
 * Page Carte interactive (M8).
 *
 * - Bascule automatique public/privÃ© selon rÃ´le
 * - Filtres date (dÃ©but/fin) â†’ query string ISO UTC
 * - Markers dynamiques avec popups HTML diffÃ©renciÃ©es
 * - Loading overlay + erreur + Ã©tat vide
 * - Sans token Mapbox â†’ affichage grisÃ© + warning console (pas de crash)
 */
export function CartePage() {
  const peutLirePrive = useRoleAccess(['ADMIN', 'RESPONSABLE_COLLECTE', 'AGRICULTEUR']);

  // Le filtre date a ete retire : le backend exige debut ET fin ensemble avec
  // debut < fin strict (CarteService.periode), ce qui declenchait des 400.
  // La carte affiche la periode par defaut du backend (annee en cours).
  const { data: privees = [], isLoading: loadingPrivee, error: errPrivee, refetch: refetchPrivee } = useCarteVergeres();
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

  const reessayer = () => {
    if (peutLirePrive) refetchPrivee();
    else refetchPublique();
  };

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
          <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
            PÃ©riode : annÃ©e en cours
          </p>
        </div>

        <Card className="h-[calc(100vh-220px)] flex flex-col">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center justify-between">
              <span>{estPublic ? 'Vergers publics' : 'Vergers (privÃ©)'} â€” {vergers.length} rÃ©sultat(s)</span>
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
                <Button variant="outline" className="ml-3" size="sm" onClick={reessayer}>
                  RÃ©essayer
                </Button>
              </div>
            )}
            {!isLoading && !errPrivee && vergers.length === 0 && (
              <div className="absolute inset-0 flex items-center justify-center" style={{ color: 'var(--color-muted)' }}>
                Aucun verger sur la carte.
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