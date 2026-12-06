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
import type { AvancementRequest, Etape, Tournee } from '@/types/tournee';
import { useSession } from '@/auth/SessionContext';
import { ErreurApi } from '@/api/client';
import { TransfertReceptionForm } from '@/features/receptions/TransfertReceptionForm';

/**
 * Vue Chef d'équipe (M6 F3.3).
 *
 * Le chef d'équipe voit ses tournees assignées et met à jour, par verger,
 * l'avancement et les kg récoltés.
 */
export function ChefEquipeView() {
  const navigate = useNavigate();
  const { user } = useSession();
  const [page, setPage] = useState(0);
  const { data, isPending, isError, refetch } = useTournees({
    page,
    size: 20,
    chefEquipeId: user?.id,
    enabled: Boolean(user?.id),
  });
  const mettreAJourAvancement = useMettreAJourAvancement();
  const tournees = data?.content ?? [];
  const [selection, setSelection] = useState<{ tournee: Tournee; etape: Etape } | null>(null);
  const [avancement, setAvancement] = useState<string>('');
  const [quantite, setQuantite] = useState<string>('');
  const [transfert, setTransfert] = useState<Tournee | null>(null);
  const [confirmationTransfert, setConfirmationTransfert] = useState(false);

  const ouvrirModale = (tournee: Tournee, etape: Etape) => {
    mettreAJourAvancement.reset();
    setSelection({ tournee, etape });
    setAvancement(String(etape.avancement ?? 0));
    setQuantite(etape.quantiteRecolteeKg?.toString() ?? '');
  };

  const fermerModale = () => {
    if (!mettreAJourAvancement.isPending) setSelection(null);
  };

  const handleValider = async () => {
    if (!selection) return;
    const { tournee, etape } = selection;
    const donnees: AvancementRequest = {
      vergerId: etape.vergerId,
      avancement: Number(avancement),
      version: tournee.version ?? undefined,
    };
    if (quantite) donnees.quantiteRecolteeKg = Number(quantite);

    try {
      const resultat = await mettreAJourAvancement.mutateAsync({
        id: tournee.id,
        data: donnees,
      });
      setSelection(null);
      if (resultat?.statut === 'TERMINEE' && !resultat.receptionTransmise) {
        setConfirmationTransfert(false);
        setTransfert(resultat);
      }
    } catch (erreur) {
      if (erreur instanceof ErreurApi && erreur.statut === 409) await refetch();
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
          Mes tournées
        </h1>
      </div>

      {confirmationTransfert && <p role="status">La tournée a été transmise au responsable du pressoir.</p>}
      {isPending ? (
        <p role="status">Chargement des tournées…</p>
      ) : isError ? (
        <p role="alert">Impossible de charger les tournées.</p>
      ) : tournees.length === 0 ? (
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
                    {tournee.statut === 'TERMINEE' && (
                      tournee.receptionTransmise ? <span>Transmise au pressoir</span> : (
                        <Button variant="outline" size="sm" onClick={() => setTransfert(tournee)}>
                          Transmettre au pressoir
                        </Button>
                      )
                    )}
                  </div>
                  <div className="divide-y" style={{ borderColor: 'var(--color-rule)' }}>
                    {tournee.etapes.map((etape, index) => (
                      <div
                        key={etape.vergerId}
                        className="p-4 flex items-center justify-between"
                      >
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <span className="font-medium truncate" style={{ color: 'var(--color-ink)' }}>
                            {etape.vergerNom ?? etape.verger?.nom ?? etape.vergerId}
                          </span>
                          <span className="text-xs" style={{ color: 'var(--color-muted)' }}>
                            Ordre {etape.ordre ?? index + 1}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="w-16 text-right text-sm font-mono" style={{ color: 'var(--color-ink)' }}>
                            {etape.avancement ?? 0}%
                          </span>
                          {tournee.statut !== 'ANNULEE' && <Button
                            variant="outline"
                            size="sm"
                            onClick={() => ouvrirModale(tournee, etape)}
                          >
                            <Edit2 className="w-4 h-4 mr-1" aria-hidden="true" /> Modifier l’avancement
                          </Button>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}

          {data && data.totalPages > 1 && (
            <nav className="flex items-center justify-end gap-3" aria-label="Pages des tournées">
              <Button variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)}>Précédent</Button>
              <span>Page {page + 1} / {data.totalPages}</span>
              <Button variant="outline" disabled={page + 1 >= data.totalPages} onClick={() => setPage(page + 1)}>Suivant</Button>
            </nav>
          )}
        </>
      )}
    <Modal
      isOpen={selection !== null}
      onClose={fermerModale}
      title="Mettre à jour l'avancement"
      size="md"
    >
      <div className="space-y-4 p-6">
        <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
          {selection?.etape.vergerNom ?? selection?.etape.verger?.nom ?? selection?.etape.vergerId}
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Avancement (%) *"
            type="number"
            min="0"
            step="any"
            max="100"
            value={avancement}
            onChange={(e) => setAvancement(e.target.value)}
            placeholder="0"
          />
          <Input
            label="Kg récoltés"
            type="number"
            min="0"
            step="any"
            value={quantite}
            onChange={(e) => setQuantite(e.target.value)}
            placeholder="ex: 2500"
          />
        </div>
        {mettreAJourAvancement.error && (
          <p role="alert" style={{ color: 'var(--color-error)' }}>
            {mettreAJourAvancement.error instanceof ErreurApi && mettreAJourAvancement.error.statut === 409
              ? 'Impossible de valider cette version. Fermez la fenêtre et ouvrez la tournée actualisée.'
              : mettreAJourAvancement.error.message}
          </p>
        )}
        <div className="flex justify-end gap-2 pt-4">
          <Button type="button" variant="ghost" onClick={fermerModale}>
            Annuler
          </Button>
          <Button
            type="button"
            onClick={handleValider}
            loading={mettreAJourAvancement.isPending}
            disabled={
              !avancement ||
              Number(avancement) < 0 ||
              Number(avancement) > 100 ||
              Number(quantite) < 0 ||
              (mettreAJourAvancement.error instanceof ErreurApi && mettreAJourAvancement.error.statut === 409)
            }
          >
            Valider
          </Button>
        </div>
      </div>
    </Modal>
    <Modal isOpen={transfert !== null} onClose={() => setTransfert(null)} title="Transmettre la tournée au pressoir" size="md">
      {transfert && (
        <TransfertReceptionForm
          tournee={transfert}
          onAnnuler={() => setTransfert(null)}
          onTransmis={() => {
            setTransfert(null);
            setConfirmationTransfert(true);
          }}
        />
      )}
    </Modal>
    </div>
  );
}
