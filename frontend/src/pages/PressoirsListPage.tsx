import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  Factory,
  Gauge,
  Edit2,
  Trash2,
  Plus,
  Users,
  MapPin,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import {
  usePressoirs,
  useCreatePressoir,
  useUpdatePressoir,
  useModifierCapacite,
  useSupprimerPressoir,
} from '@/features/pressoirs/hooks';
import { PressoirForm } from '@/features/pressoirs/PressoirForm';
import { CapaciteForm } from '@/features/pressoirs/CapaciteForm';
import {
  LIBELLE_NIVEAU,
  formaterKg,
  formaterLocalisation,
  niveauOccupation,
  poidsReserveKg,
  tauxOccupation,
  type NiveauOccupation,
} from '@/domain/pressoirs';
import { useListeFiltrable } from '@/features/listes/useListeFiltrable';
import { useRoleAccess } from '@/auth/SessionContext';
import { ErreurApi } from '@/api/client';
import type { Pressoir, PressoirRequest } from '@/types/pressoir';

const NIVEAU_OPTIONS = [
  { value: '', label: 'Toutes les capacités' },
  { value: 'LIBRE', label: 'Disponible' },
  { value: 'CHARGE', label: 'Chargé' },
  { value: 'SATURATION', label: 'Saturé' },
];

const VARIANTE_NIVEAU: Record<NiveauOccupation, BadgeVariant> = {
  LIBRE: 'green',
  CHARGE: 'accent',
  SATURATION: 'error',
};

/** Message lisible d'une erreur de mutation (409, 403, 404…). */
function messageErreur(erreur: unknown): string | null {
  if (!erreur) return null;
  if (erreur instanceof ErreurApi) {
    if (erreur.statut === 409) {
      return `${erreur.message} — réduisez la capacité ou attendez la fin des réceptions en attente.`;
    }
    return erreur.message;
  }
  return 'Action impossible pour le moment.';
}

type Formulaire =
  | { mode: 'creation' }
  | { mode: 'edition'; pressoir: Pressoir }
  | { mode: 'capacite'; pressoir: Pressoir }
  | { mode: 'suppression'; pressoir: Pressoir }
  | null;

export function PressoirsListPage() {
  const navigate = useNavigate();
  const liste = useListeFiltrable({ q: '', niveau: '' }, 10);

  const { data: pressoirs = [], isLoading, error } = usePressoirs();

  const createMutation = useCreatePressoir();
  const updateMutation = useUpdatePressoir();
  const capaciteMutation = useModifierCapacite();
  const suppressionMutation = useSupprimerPressoir();

  const peutGerer = useRoleAccess(['ADMIN']);
  const peutAjusterCapacite = useRoleAccess(['ADMIN', 'RESPONSABLE_PRESSOIR']);

  const [formulaire, setFormulaire] = useState<Formulaire>(null);

  const fermer = () => {
    setFormulaire(null);
    createMutation.reset();
    updateMutation.reset();
    capaciteMutation.reset();
    suppressionMutation.reset();
  };

  const tous = Array.isArray(pressoirs) ? pressoirs : [];
  const recherche = liste.filtres.q.trim().toLowerCase();
  const filtres = tous.filter((pressoir) => {
    const correspondNom =
      !recherche || pressoir.nom.toLowerCase().includes(recherche);
    const correspondNiveau =
      !liste.filtres.niveau ||
      niveauOccupation(pressoir) === liste.filtres.niveau;
    return correspondNom && correspondNiveau;
  });
  const visibles = filtres.slice(
    liste.page * liste.taille,
    (liste.page + 1) * liste.taille,
  );

  const creer = async (donnees: PressoirRequest) => {
    await createMutation.mutateAsync(donnees);
    fermer();
  };

  const modifier = async (donnees: PressoirRequest) => {
    if (formulaire?.mode !== 'edition') return;
    await updateMutation.mutateAsync({
      id: formulaire.pressoir.id,
      data: donnees,
    });
    fermer();
  };

  const ajusterCapacite = async (capaciteTotaleKg: number) => {
    if (formulaire?.mode !== 'capacite') return;
    await capaciteMutation.mutateAsync({
      id: formulaire.pressoir.id,
      capaciteTotaleKg,
    });
    fermer();
  };

  const supprimer = async () => {
    if (formulaire?.mode !== 'suppression') return;
    await suppressionMutation.mutateAsync(formulaire.pressoir.id);
    fermer();
  };

  const titreModal =
    formulaire?.mode === 'creation'
      ? 'Nouveau pressoir'
      : formulaire?.mode === 'edition'
        ? 'Modifier le pressoir'
        : formulaire?.mode === 'capacite'
          ? 'Ajuster la capacité'
          : 'Supprimer le pressoir';

  const erreurMutation =
    messageErreur(createMutation.error) ??
    messageErreur(updateMutation.error) ??
    messageErreur(capaciteMutation.error) ??
    messageErreur(suppressionMutation.error);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => navigate('/')}>
            <ChevronLeft className="w-4 h-4 mr-1" aria-hidden="true" /> Accueil
          </Button>
          <h1
            className="text-2xl font-bold"
            style={{
              color: 'var(--color-ink)',
              fontFamily: 'var(--font-display)',
              letterSpacing: 'var(--tracking-display)',
            }}
          >
            Pressoirs
          </h1>
        </div>

        {peutGerer && (
          <Button
            onClick={() => setFormulaire({ mode: 'creation' })}
            className="w-full sm:w-auto flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" aria-hidden="true" /> Nouveau pressoir
          </Button>
        )}
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-4 pb-4">
          <CardTitle className="flex items-center gap-2">
            <span>Capacités</span>
            <span className="text-sm font-normal" style={{ color: 'var(--color-muted)' }}>
              ({tous.length})
            </span>
          </CardTitle>
          <div className="flex flex-col sm:flex-row sm:items-end gap-3 w-full">
            <Input
              label="Rechercher un pressoir"
              value={liste.filtres.q}
              onChange={(e) => liste.definirFiltre('q', e.target.value)}
              className="w-full sm:flex-1"
            />
            <Select
              options={NIVEAU_OPTIONS}
              value={liste.filtres.niveau}
              onChange={(e) => liste.definirFiltre('niveau', e.target.value)}
              placeholder="Saturation"
              className="w-full sm:w-56"
            />
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {isLoading ? (
            <p className="py-12 text-center" style={{ color: 'var(--color-muted)' }}>
              Chargement des pressoirs…
            </p>
          ) : error ? (
            <p className="py-12 text-center" style={{ color: 'var(--color-error)' }} role="alert">
              {messageErreur(error)}
            </p>
          ) : tous.length === 0 ? (
            <p className="py-12 text-center" style={{ color: 'var(--color-muted)' }}>
              Aucun pressoir enregistré pour le moment.
            </p>
          ) : filtres.length === 0 ? (
            <p className="py-12 text-center" style={{ color: 'var(--color-muted)' }}>
              Aucun pressoir ne correspond à cette recherche.
            </p>
          ) : (
            <ul className="divide-y" style={{ borderColor: 'var(--color-rule)' }}>
              {visibles.map((pressoir) => {
                const niveau = niveauOccupation(pressoir);
                const taux = tauxOccupation(pressoir);
                return (
                  <li
                    key={pressoir.id}
                    className="p-4 sm:p-5 transition-colors hover:bg-[var(--color-paper-3)]"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                      <div className="flex items-start gap-3 flex-1 min-w-0">
                        <div
                          className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0"
                          style={{
                            background: 'var(--color-accent-soft)',
                            color: 'var(--color-accent)',
                          }}
                          aria-hidden="true"
                        >
                          <Factory className="w-5 h-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className="text-lg font-medium"
                              style={{ color: 'var(--color-ink)' }}
                            >
                              {pressoir.nom}
                            </span>
                            <Badge variant={VARIANTE_NIVEAU[niveau]}>
                              {LIBELLE_NIVEAU[niveau]}
                            </Badge>
                          </div>

                          <p
                            className="mt-1 text-sm flex items-center gap-1.5"
                            style={{ color: 'var(--color-muted)' }}
                          >
                            <MapPin className="w-4 h-4" aria-hidden="true" />
                            {formaterLocalisation(pressoir)}
                          </p>

                          <div className="mt-3 space-y-2">
                            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 text-sm">
                              <span style={{ color: 'var(--color-ink)' }}>
                                Disponible :{' '}
                                <strong>{formaterKg(pressoir.capaciteDisponibleKg)}</strong>
                              </span>
                              <span style={{ color: 'var(--color-muted)' }}>
                                sur {formaterKg(pressoir.capaciteTotaleKg)} · réservé{' '}
                                {formaterKg(poidsReserveKg(pressoir))}
                              </span>
                            </div>
                            <div
                              className="h-2 w-full rounded-full overflow-hidden"
                              style={{ background: 'var(--color-paper-3)' }}
                              role="progressbar"
                              aria-valuemin={0}
                              aria-valuemax={100}
                              aria-valuenow={taux}
                              aria-label={`Occupation de ${pressoir.nom}`}
                            >
                              <div
                                className="h-full"
                                style={{
                                  width: `${taux}%`,
                                  background:
                                    niveau === 'SATURATION'
                                      ? 'var(--color-error)'
                                      : niveau === 'CHARGE'
                                        ? 'var(--color-accent)'
                                        : 'var(--color-green)',
                                }}
                              />
                            </div>
                            <p className="text-xs" style={{ color: 'var(--color-muted)' }}>
                              Occupation : {taux} %
                            </p>
                          </div>

                          <p
                            className="mt-2 text-xs flex items-center gap-1.5"
                            style={{ color: 'var(--color-muted)' }}
                          >
                            <Users className="w-4 h-4" aria-hidden="true" />
                            {pressoir.responsablesIds?.length
                              ? `${pressoir.responsablesIds.length} responsable(s)`
                              : 'Aucun responsable : visible par l’administrateur seul'}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row lg:flex-col gap-2 lg:min-w-[11rem]">
                        {peutAjusterCapacite && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setFormulaire({ mode: 'capacite', pressoir })}
                            className="justify-center whitespace-nowrap"
                          >
                            <Gauge className="w-4 h-4 mr-1" aria-hidden="true" /> Capacité
                          </Button>
                        )}
                        {peutGerer && (
                          <div className="flex gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setFormulaire({ mode: 'edition', pressoir })}
                              className="flex-1 justify-center whitespace-nowrap"
                            >
                              <Edit2 className="w-4 h-4 mr-1" aria-hidden="true" /> Modifier
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setFormulaire({ mode: 'suppression', pressoir })}
                              aria-label={`Supprimer ${pressoir.nom}`}
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {filtres.length > liste.taille && (
            <div
              className="flex items-center justify-between px-4 py-3 border-t"
              style={{ borderColor: 'var(--color-rule)' }}
            >
              <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
                Page {liste.page + 1} sur {Math.ceil(filtres.length / liste.taille)}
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
                  disabled={(liste.page + 1) * liste.taille >= filtres.length}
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
        isOpen={formulaire !== null}
        onClose={fermer}
        title={titreModal}
        size={formulaire?.mode === 'suppression' ? 'md' : 'full'}
      >
        {erreurMutation && (
          <p
            className="mb-4 rounded-lg px-3 py-2 text-sm"
            role="alert"
            style={{ background: 'var(--color-accent-soft)', color: 'var(--color-ink)' }}
          >
            {erreurMutation}
          </p>
        )}

        {peutGerer && formulaire?.mode === 'creation' && (
          <PressoirForm
            onSubmit={creer}
            isLoading={createMutation.isPending}
            onAnnuler={fermer}
          />
        )}

        {peutGerer && formulaire?.mode === 'edition' && (
          <PressoirForm
            pressoir={formulaire.pressoir}
            onSubmit={modifier}
            isLoading={updateMutation.isPending}
            onAnnuler={fermer}
          />
        )}

        {formulaire?.mode === 'capacite' && (
          <CapaciteForm
            pressoir={formulaire.pressoir}
            onSubmit={ajusterCapacite}
            isLoading={capaciteMutation.isPending}
            onAnnuler={fermer}
          />
        )}

        {formulaire?.mode === 'suppression' && (
          <div className="space-y-4">
            <p style={{ color: 'var(--color-ink)' }}>
              Supprimer <strong>{formulaire.pressoir.nom}</strong> ? Cette action est
              irréversible.
            </p>
            <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
              Un pressoir référencé par des réceptions ou des mesures externes ne
              peut pas être supprimé.
            </p>
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <Button type="button" variant="ghost" onClick={fermer}>
                Annuler
              </Button>
              <Button
                type="button"
                variant="danger"
                loading={suppressionMutation.isPending}
                onClick={supprimer}
              >
                Supprimer
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
