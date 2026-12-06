import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, ChevronLeft, Calendar, User, Truck } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge, VARIANTE_STATUT_TOURNEE } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import {
  useTournees,
  useCreateTournee,
  useChefsEquipe,
} from '@/features/tournees/hooks';
import { TourneeForm } from '@/features/tournees/TourneeForm';
import { useListeFiltrable } from '@/features/listes/useListeFiltrable';
import { useRoleAccess } from '@/auth/SessionContext';
import { LIBELLE_STATUT_TOURNEE } from '@/domain/libelles';

const STATUT_OPTIONS = [
  { value: '', label: 'Tous les statuts' },
  ...Object.entries(LIBELLE_STATUT_TOURNEE).map(([value, label]) => ({
    value,
    label,
  })),
];

export function TourneesListPage() {
  const navigate = useNavigate();
  const liste = useListeFiltrable({ statut: '', chefEquipeId: '' }, 20);
  // L'agriculteur consulte en lecture seule (suivi de la recolte de ses vergers) :
  // ni bouton de creation, ni filtre par chef.
  const peutCreer = useRoleAccess(['RESPONSABLE_COLLECTE', 'ADMIN']);

  const { data } = useTournees({
    page: liste.page,
    size: liste.taille,
    statut: liste.filtres.statut || undefined,
    chefEquipeId: liste.filtres.chefEquipeId || undefined,
  });

  const createTourneeMutation = useCreateTournee();

  const { data: chefsData = [] } = useChefsEquipe();

  const tournees = data?.content ?? [];
  const totalPages = data?.totalPages ?? 0;
  const totalElements = data?.totalElements ?? 0;

  const [createModalOpen, setCreateModalOpen] = useState(false);

  const handleCreate = async (donnees: Parameters<typeof createTourneeMutation.mutateAsync>[0]) => {
    await createTourneeMutation.mutateAsync(donnees);
    setCreateModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" onClick={() => navigate('/vergers')}>
            <ChevronLeft className="w-4 h-4 mr-1" /> Vergers
          </Button>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Tournées</h1>
        </div>
        {peutCreer && (
          <Button
            onClick={() => setCreateModalOpen(true)}
            disabled={createTourneeMutation.isPending}
            className="flex items-center gap-2 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" aria-hidden="true" /> Nouvelle tournée
          </Button>
        )}
      </div>

      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4">
          <CardTitle className="flex items-center gap-2">
            <span>Tournées planifiées</span>
            <span className="text-sm font-normal text-gray-500 dark:text-gray-400">
              ({totalElements})
            </span>
          </CardTitle>
          <div className="flex items-center gap-3 flex-wrap">
            <Select
              options={STATUT_OPTIONS}
              value={liste.filtres.statut}
              onChange={(e) => liste.definirFiltre('statut', e.target.value)}
              className="w-40"
            />
            <Select
              options={[
                { value: '', label: 'Tous les chefs' },
                ...chefsData.map((c) => ({ value: c.id, label: c.nom })),
              ]}
              value={liste.filtres.chefEquipeId}
              onChange={(e) => liste.definirFiltre('chefEquipeId', e.target.value)}
              className="w-48"
            />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {tournees.length === 0 ? (
            <div className="py-12 text-center" style={{ color: 'var(--color-muted)' }}>
              Aucune tournée trouvée.
            </div>
          ) : (
            <div className="divide-y" style={{ borderColor: 'var(--color-rule)' }}>
              {tournees.map((tournee) => (
                <div
                  key={tournee.id}
                  className="p-4 hover:bg-[var(--color-paper-3)] transition-colors"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                    <div className="flex items-start gap-4 flex-1 min-w-0">
                      <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0"
                           style={{ background: 'var(--color-accent-soft)', color: 'var(--color-accent)' }}>
                        <Truck className="w-4 h-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-medium truncate" style={{ color: 'var(--color-ink)' }}>
                            Tournée {tournee.id.slice(0, 8)}
                          </span>
                          <Badge variant={VARIANTE_STATUT_TOURNEE[tournee.statut]}>
                            {LIBELLE_STATUT_TOURNEE[tournee.statut]}
                          </Badge>
                        </div>
                        <div className="mt-1 flex items-center gap-4 text-sm flex-wrap" style={{ color: 'var(--color-muted)' }}>
                          <span>
                            <Calendar className="w-3 h-3 inline mr-1" />
                            {new Date(tournee.dateDebut).toLocaleString('fr-FR', {
                              day: '2-digit', month: '2-digit', year: 'numeric',
                              hour: '2-digit', minute: '2-digit',
                            })}
                          </span>
                          <span>
                            <User className="w-3 h-3 inline mr-1" />
                            {tournee.chefEquipeNom ?? 'Non renseigné'}
                          </span>
                          {tournee.avancementGlobal !== undefined && (
                            <span>Avancement : {tournee.avancementGlobal.toFixed(0)}%</span>
                          )}
                        </div>
                        {tournee.etapes && tournee.etapes.length > 0 && (
                          <div className="mt-2 flex items-center gap-2 text-sm flex-wrap" style={{ color: 'var(--color-muted)' }}>
                            <span>Vergers :</span>
                            {tournee.etapes.map((e, i) => (
                              <span
                                key={e.vergerId}
                                className="px-2 py-0.5 rounded"
                                style={{ background: 'var(--color-paper-3)', color: 'var(--color-ink)' }}
                              >
                                {e.verger?.nom ?? e.vergerId}
                                {i < tournee.etapes!.length - 1 ? ',' : ''}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t" style={{ borderColor: 'var(--color-rule)' }}>
              <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
                Page {liste.page + 1} / {totalPages}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={liste.page === 0}
                  onClick={() => liste.definirPage(liste.page - 1)}
                >
                  Précédent
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={(liste.page + 1) * liste.taille >= totalElements}
                  onClick={() => liste.definirPage(liste.page + 1)}
                >
                  Suivant
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Modal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        title="Nouvelle tournée"
        size="full"
      >
        <TourneeForm
          onSubmit={handleCreate}
          isLoading={createTourneeMutation.isPending}
        />
      </Modal>
    </div>
  );
}
