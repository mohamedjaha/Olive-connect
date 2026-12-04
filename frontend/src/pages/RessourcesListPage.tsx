import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, ChevronLeft, Edit2, Trash2, Calendar } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import {
  useRessources,
  useCreateRessource,
  useUpdateRessource,
  useDeleteRessource,
} from '@/features/ressources/hooks';
import { RessourceForm } from '@/features/ressources/RessourceForm';
import { LIBELLE_CATEGORIE_RESSOURCE, LIBELLE_ETAT_RESSOURCE } from '@/domain/ressources';
import { useListeFiltrable } from '@/features/listes/useListeFiltrable';
import type { Ressource } from '@/types/ressource';

const CATEGORIE_OPTIONS = [
  { value: '', label: 'Toutes les catégories' },
  { value: 'OUVRIER', label: 'Ouvrier' },
  { value: 'TRACTEUR', label: 'Tracteur' },
  { value: 'BENNE', label: 'Benne' },
  { value: 'MATERIEL', label: 'Matériel' },
];

const ETAT_OPTIONS = [
  { value: '', label: 'Tous les états' },
  { value: 'OPERATIONNELLE', label: 'Opérationnelle' },
  { value: 'EN_MAINTENANCE', label: 'En maintenance' },
  { value: 'HORS_SERVICE', label: 'Hors service' },
];

export function RessourcesListPage() {
  const navigate = useNavigate();
  const liste = useListeFiltrable({ categorie: '', etat: '' }, 20);

  const { data: ressources = [] } = useRessources({
    categorie: liste.filtres.categorie || undefined,
    etat: liste.filtres.etat || undefined,
  });

  const createMutation = useCreateRessource();
  const updateMutation = useUpdateRessource();
  const deleteMutation = useDeleteRessource();

  const [modalOpen, setModalOpen] = useState(false);
  const [ressourceSelectionnee, setRessourceSelectionnee] = useState<Ressource | null>(null);
  const [suppressionId, setSuppressionId] = useState<string | null>(null);

  const toutesLesRessources = Array.isArray(ressources) ? ressources : [];
  const filteredRessources = toutesLesRessources.slice(
    liste.page * liste.taille,
    (liste.page + 1) * liste.taille,
  );

  const handleCreate = async (donnees: Parameters<typeof createMutation.mutateAsync>[0]) => {
    await createMutation.mutateAsync(donnees);
    setModalOpen(false);
  };

  const handleUpdate = async (donnees: Parameters<typeof updateMutation.mutateAsync>[0]['data']) => {
    if (!ressourceSelectionnee) return;
    await updateMutation.mutateAsync({
      id: ressourceSelectionnee.id,
      data: donnees,
    });
    setModalOpen(false);
    setRessourceSelectionnee(null);
  };

  const handleSupprimer = async () => {
    if (!suppressionId) return;
    await deleteMutation.mutateAsync(suppressionId);
    setSuppressionId(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" onClick={() => navigate('/')}>
            <ChevronLeft className="w-4 h-4 mr-1" /> Accueil
          </Button>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Ressources</h1>
        </div>
        <Button
          onClick={() => {
            setRessourceSelectionnee(null);
            setModalOpen(true);
          }}
          disabled={createMutation.isPending}
          className="flex items-center gap-2 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" aria-hidden="true" /> Ajouter une ressource
        </Button>
      </div>

      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4">
          <CardTitle className="flex items-center gap-2">
            <span>Ressources</span>
            <span className="text-sm font-normal text-gray-500 dark:text-gray-400">
              ({toutesLesRessources.length})
            </span>
          </CardTitle>
          <div className="flex items-center gap-3 flex-wrap">
            <Select
              options={CATEGORIE_OPTIONS}
              value={liste.filtres.categorie}
              onChange={(e) => liste.definirFiltre('categorie', e.target.value)}
              className="w-48"
            />
            <Select
              options={ETAT_OPTIONS}
              value={liste.filtres.etat}
              onChange={(e) => liste.definirFiltre('etat', e.target.value)}
              className="w-40"
            />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {toutesLesRessources.length === 0 ? (
            <div className="py-12 text-center" style={{ color: 'var(--color-muted)' }}>
              Aucune ressource trouvée.
            </div>
          ) : (
            <div className="divide-y" style={{ borderColor: 'var(--color-rule)' }}>
              {filteredRessources.map((ressource) => (
                <div
                  key={ressource.id}
                  className="p-4 hover:bg-[var(--color-paper-3)] transition-colors"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                    <div className="flex items-start gap-4 flex-1 min-w-0">
                      <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0"
                           style={{ background: 'var(--color-accent-soft)', color: 'var(--color-accent)' }}>
                        <Calendar className="w-4 h-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-medium truncate" style={{ color: 'var(--color-ink)' }}>
                            {ressource.nom}
                          </span>
                          <Badge variant="default">{LIBELLE_CATEGORIE_RESSOURCE[ressource.categorie]}</Badge>
                          <Badge variant={ressource.etat === 'OPERATIONNELLE' ? 'green' : 'error'}>
                            {LIBELLE_ETAT_RESSOURCE[ressource.etat]}
                          </Badge>
                        </div>
                        <p className="mt-1 text-sm" style={{ color: 'var(--color-muted)' }}>
                          {ressource.indisponibilites?.length > 0
                            ? `Indisponible : ${ressource.indisponibilites.map((c) => c.debut.slice(0, 16)).join(', ')}`
                            : 'Disponible en continu'
                          }
                        </p>
                        <div className="mt-2 text-xs" style={{ color: 'var(--color-muted)' }}>
                          Version : {ressource.version}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setRessourceSelectionnee(ressource);
                          setModalOpen(true);
                        }}
                      >
                        <Edit2 className="w-4 h-4 mr-1" aria-hidden="true" /> Modifier
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setSuppressionId(ressource.id);
                          setModalOpen(true);
                        }}
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
          {toutesLesRessources.length > liste.taille && (
            <div className="flex items-center justify-between px-4 py-3 border-t" style={{ borderColor: 'var(--color-rule)' }}>
              <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
                Page {liste.page + 1}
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
                  disabled={(liste.page + 1) * liste.taille >= ressources.length}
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
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setRessourceSelectionnee(null);
          setSuppressionId(null);
        }}
        title={ressourceSelectionnee ? 'Modifier la ressource' : 'Nouvelle ressource'}
        size="lg"
      >
        {suppressionId ? (
          <div className="space-y-4 p-6">
            <p>Supprimer cette ressource ? Cette action est irréversible.</p>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setSuppressionId(null)}>
                Annuler
              </Button>
              <Button onClick={handleSupprimer} loading={deleteMutation.isPending}>
                Supprimer
              </Button>
            </div>
          </div>
        ) : (
          <RessourceForm
            ressource={ressourceSelectionnee ?? undefined}
            onSubmit={ressourceSelectionnee ? handleUpdate : handleCreate}
            isLoading={createMutation.isPending || updateMutation.isPending}
          />
        )}
      </Modal>
    </div>
  );
}
