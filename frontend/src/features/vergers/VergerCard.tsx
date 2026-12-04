import { Card, CardContent, CardFooter } from '@/components/ui/Card';
import { Badge, VARIANTE_STATUT_VERGER } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { libelleMaturite, LIBELLE_STATUT_VERGER } from '@/domain/libelles';
import type { Verger } from '@/types/verger';

interface VergerCardProps {
  verger: Verger;
  onEdit: (v: Verger) => void;
  onView: (v: Verger) => void;
}

export function VergerCard({ verger, onEdit, onView }: VergerCardProps) {
  const statutVariant = VARIANTE_STATUT_VERGER[verger.statut];

  return (
    <Card variant="entry" padding="none" className="overflow-hidden">
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="entry-grid">
              <div>
                <span className="label">Nom</span>
                <span className="value text-lg font-semibold truncate block">{verger.nom}</span>
              </div>
              <div>
                <span className="label">Statut</span>
                <span className="value">
                  <Badge variant={statutVariant}>{LIBELLE_STATUT_VERGER[verger.statut]}</Badge>
                </span>
              </div>
              <div>
                <span className="label">Variété</span>
                <span className="value">{verger.typeOlive}</span>
              </div>
              <div>
                <span className="label">Superficie</span>
                <span className="value num">{verger.superficie} ha</span>
              </div>
              <div>
                <span className="label">Maturité</span>
                <span className="value">
                  <Badge variant={verger.maturite === null ? 'muted' : 'green'} size="sm">
                    {libelleMaturite(verger.maturite)}
                  </Badge>
                </span>
              </div>
              <div>
                <span className="label">Coordonnées</span>
                <span className="value num">{verger.localisation.latitude.toFixed(4)}, {verger.localisation.longitude.toFixed(4)}</span>
              </div>
              {verger.rendementDisponible && (
                <div>
                  <span className="label">Rendement dispo</span>
                  <span className="value num">{verger.rendementDisponible} kg/ha</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </CardContent>
      <CardFooter className="border-t border-solid px-5 py-3 entry-foot" style={{ borderColor: 'var(--color-rule)' }}>
        <div className="flex flex-col sm:flex-row items-end justify-end gap-2 w-full">
          <Button variant="ghost" size="sm" className="w-full sm:w-auto" onClick={() => onView(verger)}>Voir</Button>
          <Button variant="secondary" size="sm" className="w-full sm:w-auto" onClick={() => onEdit(verger)}>Modifier</Button>
          <Button variant="outline" size="sm" className="w-full sm:w-auto" onClick={() => onEdit(verger)}>Modifier</Button>
        </div>
      </CardFooter>
    </Card>
  );
}