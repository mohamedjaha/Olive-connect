import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, Calendar, Truck, Edit2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge, VARIANTE_STATUT_TOURNEE } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import {
  useTournees,
  useMettreAJourAvancement,
} from '@/features/tournees/hooks';
import { LIBELLE_STATUT_TOURNEE } from '@/domain/libelles';
import type { AvancementRequest } from '@/types/tournee';
import { useSession } from '@/auth/SessionContext';

/**
 * Vue Chef d'équipe (M6 F3.3).
 *
 * Le chef d'équipe voit ses tournees assignées et met à jour, par verger,
 * l'avancement et les kg récoltés.
 */
export function ChefEquipeView() {
  const navigate = useNavigate();
  const { role } = useSession();

  const { data } = useTournees();
  const mettreAJourAvancement = useMettreAJourAvancement();

  const { user } = useSession();

  // Le backend ne renvoie que les tournées du chef connecté ; en mode
  // démonstration toute la base est renvoyée, on refiltre sur son identifiant.
  const toutes = data?.content ?? [];
  const tournees = toutes.some((t: { chefEquipeId?: string }) => t.chefEquipeId === user?.id)
    ? toutes.filter((t: { chefEquipeId?: string }) => t.chefEquipeId === user?.id)
    : toutes;

  const [modaleId, setModaleId] = useState<string | null>(null);
  const [modaleEtapeIndex, setModaleEtapeIndex] = useState<number | null>(null);
  const [avancement, setAvancement] = useState<string>('');
  const [quantite, setQuantite] = useState<string>('');

  if (role !== 'CHEF_EQUIPE') {
    return (
      <div className="max-w-xl mx-auto text-center py-16">
        <p className="text-lg text-gray-600 dark:text-gray-300">
          Accès réservé au chef d'équipe.
        </p>
      </div>
    );
  }

  const ouvrirModale = (tourneeId: string, index: number, v: number) => {
    setModaleId(tourneeId);
    setModaleEtapeIndex(index);
    setAvancement(String(v ?? 0));
    setQuantite('');
  };

  const handleValider = async () => {
    if (!modaleId || modaleEtapeIndex === null) return;

    const tournee = tournees.find((t: { id: string }) => t.id === modaleId);
    const etape = tournee?.etapes?.[modaleEtapeIndex];
    if (!etape) return;

    const donnees: AvancementRequest = {
      vergerId: etape.vergerId,
      avancement: Number(avancement),
      version: tournee.version ?? 1,
    };
    if (quantite) donnees.quantiteRecolteeKg = Number(quantite);

    try {
      await mettreAJourAvancement.mutateAsync({
        id: modaleId,
        data: donnees,
      });
      setModaleId(null);
      setModaleEtapeIndex(null);
      setAvancement('');
      setQuantite('');
    } catch {
      // Erreur gérée par le hook (rechargement des données)
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate('/')}
          className="flex items-center gap-2"
        >
          <ChevronLeft className="w-4 h-4 mr-1" /> Accueil
        </Button>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
          Mes tournees
        </h1>
      </div>

      {tournees.length === 0 ? (
        <div className="max-w-xl mx-auto text-center py-16">
          <p className="text-lg text-gray-600 dark:text-gray-300">
            Aucune tournée assignée.
          </p>
        </div>
      ) : (
        <>
          {tournees.map((tournee) => (
            <Card key={tournee.id} className="hover:bg-[var(--color-paper-3)] transition-colors">
              <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4">
                <CardTitle className="flex items-center gap-2">
                  <Truck className="w-5 h-5" aria-hidden="true" />
                  Tournée {tournee.id.slice(0, 8)}
                </CardTitle>
                <Badge variant={VARIANTE_STATUT_TOURNEE[tournee.statut]}>
                  {LIBELLE_STATUT_TOURNEE[tournee.statut]}
                </Badge>
              </CardHeader>
              <CardContent className="p-0">
                <div className="divide-y" style={{ borderColor: 'var(--color-rule)' }}>
                  <div className="p-4 flex items-center gap-4 text-sm flex-wrap" style={{ color: 'var(--color-muted)' }}>
                    <span>
                      <Calendar className="w-3 h-3 inline mr-1" />
                      {new Date(tournee.dateDebut).toLocaleString('fr-FR', {
                        day: '2-digit', month: '2-digit', year: 'numeric',
                        hour: '2-digit', minute: '2-digit',
                      })}
                    </span>
                    <span>Avancement global : {tournee.avancementGlobal?.toFixed(0) ?? 0}%</span>
                  </div>
                  <div className="divide-y" style={{ borderColor: 'var(--color-rule)' }}>
                    {tournee.etapes.map((etape, index) => (
                      <div
                        key={etape.vergerId}
                        className="p-4 flex items-center justify-between"
                      >
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <span className="font-medium truncate" style={{ color: 'var(--color-ink)' }}>
                            {etape.verger?.nom ?? etape.vergerId}
                          </span>
                          <span className="text-xs" style={{ color: 'var(--color-muted)' }}>
                            Ordre {etape.ordre ?? index + 1}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="w-16 text-right text-sm font-mono" style={{ color: 'var(--color-ink)' }}>
                            {etape.avancement ?? 0}%
                          </span>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => ouvrirModale(tournee.id, index, etape.avancement ?? 0)}
                          >
                            <Edit2 className="w-4 h-4 mr-1" aria-hidden="true" /> Modifier
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}

          <Modal
            isOpen={modaleId !== null}
            onClose={() => {
              setModaleId(null);
              setModaleEtapeIndex(null);
              setAvancement('');
              setQuantite('');
            }}
            title="Mettre à jour l'avancement"
            size="md"
          >
            <div className="space-y-4 p-6">
              <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
                Verger à mettre à jour
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Avancement (%) *"
                  type="number"
                  min="0"
                  max="100"
                  value={avancement}
                  onChange={(e) => setAvancement(e.target.value)}
                  placeholder="0"
                />
                <Input
                  label="Kg récoltés"
                  type="number"
                  min="0"
                  value={quantite}
                  onChange={(e) => setQuantite(e.target.value)}
                  placeholder="ex: 2500"
                />
              </div>
              <div className="flex justify-end gap-2 pt-4">
                <Button type="button" variant="ghost" onClick={() => setModaleId(null)}>
                  Annuler
                </Button>
                <Button
                  type="button"
                  onClick={handleValider}
                  loading={mettreAJourAvancement.isPending}
                  disabled={
                    !avancement ||
                    Number(avancement) < 0 ||
                    Number(avancement) > 100
                  }
                >
                  Valider
                </Button>
              </div>
            </div>
          </Modal>
        </>
      )}
    </div>
  );
}
