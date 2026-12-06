import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ChevronLeft,
  ClipboardCheck,
  CheckCircle2,
  Edit2,
  Plus,
  MapPin,
  CalendarClock,
  Scale,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import {
  useReceptions,
  useReception,
  useCreerReception,
  useModifierReception,
  useConfirmerReception,
} from '@/features/receptions/hooks';
import { usePressoirs } from '@/features/pressoirs/hooks';
import { useTournees } from '@/features/tournees/hooks';
import { ReceptionForm } from '@/features/receptions/ReceptionForm';
import { ConfirmationForm } from '@/features/receptions/ConfirmationForm';
import {
  estEnAttente,
  formaterDateReception,
  formaterOrigine,
  libellePoids,
} from '@/domain/receptions';
import {
  LIBELLE_QUALITE_OLIVE,
  LIBELLE_STATUT_RECEPTION,
} from '@/domain/libelles';
import {
  VARIANTE_QUALITE_OLIVE,
  VARIANTE_STATUT_RECEPTION,
} from '@/components/ui/Badge';
import { useListeFiltrable } from '@/features/listes/useListeFiltrable';
import { useRoleAccess } from '@/auth/SessionContext';
import { ErreurApi } from '@/api/client';
import type {
  Reception,
  ReceptionConfirmation,
  ReceptionRequest,
} from '@/types/reception';

const STATUT_OPTIONS = [
  { value: '', label: 'Tous les statuts' },
  { value: 'EN_ATTENTE', label: LIBELLE_STATUT_RECEPTION.EN_ATTENTE },
  { value: 'CONFIRMEE', label: LIBELLE_STATUT_RECEPTION.CONFIRMEE },
];

/** Message lisible d'une erreur de lecture ou de mutation. */
function messageErreur(erreur: unknown): string | null {
  if (!erreur) return null;
  if (erreur instanceof ErreurApi) {
    if (erreur.statut === 409) {
      return `${erreur.message} — vérifiez la capacité du pressoir ou le statut de la réception.`;
    }
    if (erreur.statut === 403) {
      return "Vous n'avez pas les droits sur ce pressoir.";
    }
    return erreur.message;
  }
  return 'Action impossible pour le moment.';
}

type Formulaire =
  | { mode: 'declaration' }
  | { mode: 'modification'; reception: Reception }
  | { mode: 'confirmation'; reception: Reception }
  | null;

export function ReceptionsListPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const idReception = params.get('reception');
  const liste = useListeFiltrable({ pressoirId: '', statut: '' }, 10);

  const resultats = useReceptions({
    pressoirId: liste.filtres.pressoirId,
    statut: liste.filtres.statut,
  });
  const resultatCible = useReception(idReception ?? '');
  const receptions = idReception ? (resultatCible.data ? [resultatCible.data] : []) : resultats.data ?? [];
  const { isLoading, error } = idReception ? resultatCible : resultats;
  const { data: pressoirs = [] } = usePressoirs();

  // `GET /api/tournees` n'est pas ouvert au RESPONSABLE_PRESSOIR : sans ce
  // garde, la page produirait un 403 en console pour ce rôle.
  const peutLireTournees = useRoleAccess([
    'RESPONSABLE_COLLECTE',
    'CHEF_EQUIPE',
    'RESPONSABLE_LOGISTIQUE',
    'ADMIN',
  ]);
  const { data: tourneesPage } = useTournees({ enabled: peutLireTournees });

  const creerMutation = useCreerReception();
  const modifierMutation = useModifierReception();
  const confirmerMutation = useConfirmerReception();

  const peutGerer = useRoleAccess(['ADMIN', 'RESPONSABLE_PRESSOIR']);

  const [formulaire, setFormulaire] = useState<Formulaire>(null);

  const tournees = tourneesPage?.content ?? [];

  const nomsPressoirs = useMemo(() => {
    const table = new Map<string, string>();
    pressoirs.forEach((pressoir) => table.set(pressoir.id, pressoir.nom));
    return table;
  }, [pressoirs]);

  const fermer = () => {
    setFormulaire(null);
    creerMutation.reset();
    modifierMutation.reset();
    confirmerMutation.reset();
  };

  const visibles = idReception ? receptions : receptions.slice(
    liste.page * liste.taille,
    (liste.page + 1) * liste.taille,
  );

  const declarer = async (donnees: ReceptionRequest) => {
    await creerMutation.mutateAsync(donnees);
    fermer();
  };

  const modifier = async (donnees: ReceptionRequest) => {
    if (formulaire?.mode !== 'modification') return;
    await modifierMutation.mutateAsync({
      id: formulaire.reception.id,
      data: {
        poidsPrevuKg: donnees.poidsPrevuKg,
        tourneeId: donnees.tourneeId,
        origine: donnees.origine,
      },
    });
    fermer();
  };

  const confirmer = async (donnees: ReceptionConfirmation) => {
    if (formulaire?.mode !== 'confirmation') return;
    await confirmerMutation.mutateAsync({
      id: formulaire.reception.id,
      data: donnees,
    });
    fermer();
  };

  const titreModal =
    formulaire?.mode === 'declaration'
      ? 'Déclarer une réception'
      : formulaire?.mode === 'modification'
        ? 'Modifier la réception'
        : 'Confirmer la réception';

  const erreurMutation =
    messageErreur(creerMutation.error) ??
    messageErreur(modifierMutation.error) ??
    messageErreur(confirmerMutation.error);

  const pressoirOptions = [
    { value: '', label: 'Tous les pressoirs' },
    ...pressoirs.map((pressoir) => ({
      value: pressoir.id,
      label: pressoir.nom,
    })),
  ];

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
            Réceptions
          </h1>
        </div>

        {peutGerer && (
          <Button
            onClick={() => setFormulaire({ mode: 'declaration' })}
            className="w-full sm:w-auto flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" aria-hidden="true" /> Déclarer une réception
          </Button>
        )}
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-4 pb-4">
          <CardTitle className="flex items-center gap-2">
            <span>Réceptions</span>
            <span className="text-sm font-normal" style={{ color: 'var(--color-muted)' }}>
              ({receptions.length})
            </span>
          </CardTitle>
          {idReception ? (
            <Button variant="outline" size="sm" onClick={() => setParams({})}>Toutes les réceptions</Button>
          ) : <div className="flex flex-col sm:flex-row sm:items-end gap-3 w-full">
            <Select
              aria-label="Filtrer par pressoir"
              options={pressoirOptions}
              value={liste.filtres.pressoirId}
              onChange={(e) => liste.definirFiltre('pressoirId', e.target.value)}
              className="w-full sm:flex-1"
            />
            <Select
              aria-label="Filtrer par statut"
              options={STATUT_OPTIONS}
              value={liste.filtres.statut}
              onChange={(e) => liste.definirFiltre('statut', e.target.value)}
              className="w-full sm:w-56"
            />
          </div>}
        </CardHeader>

        <CardContent className="p-0">
          {isLoading ? (
            <p className="py-12 text-center" style={{ color: 'var(--color-muted)' }}>
              Chargement des réceptions…
            </p>
          ) : error ? (
            <p className="py-12 text-center" style={{ color: 'var(--color-error)' }} role="alert">
              {messageErreur(error)}
            </p>
          ) : receptions.length === 0 ? (
            <p className="py-12 text-center" style={{ color: 'var(--color-muted)' }}>
              Aucune réception pour ces filtres.
            </p>
          ) : (
            <ul className="divide-y" style={{ borderColor: 'var(--color-rule)' }}>
              {visibles.map((reception) => {
                const nomPressoir =
                  nomsPressoirs.get(reception.pressoirId) ?? 'Pressoir inconnu';
                const attente = estEnAttente(reception);

                return (
                  <li
                    key={reception.id}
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
                          <ClipboardCheck className="w-5 h-5" />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className="text-lg font-medium"
                              style={{ color: 'var(--color-ink)' }}
                            >
                              {nomPressoir}
                            </span>
                            <Badge variant={VARIANTE_STATUT_RECEPTION[reception.statut]}>
                              {LIBELLE_STATUT_RECEPTION[reception.statut]}
                            </Badge>
                            {!attente && reception.qualite && (
                              <Badge variant={VARIANTE_QUALITE_OLIVE[reception.qualite]}>
                                Qualité {LIBELLE_QUALITE_OLIVE[reception.qualite].toLowerCase()}
                              </Badge>
                            )}
                          </div>

                          <p
                            className="mt-1 text-sm flex items-center gap-1.5"
                            style={{ color: 'var(--color-muted)' }}
                          >
                            <MapPin className="w-4 h-4" aria-hidden="true" />
                            {formaterOrigine(reception)}
                          </p>

                          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                            <span
                              className="flex items-center gap-1.5"
                              style={{ color: 'var(--color-ink)' }}
                            >
                              <Scale className="w-4 h-4" aria-hidden="true" />
                              <strong>{libellePoids(reception)}</strong>
                            </span>
                            {!attente && (
                              <span
                                className="flex items-center gap-1.5"
                                style={{ color: 'var(--color-muted)' }}
                              >
                                <CalendarClock className="w-4 h-4" aria-hidden="true" />
                                {formaterDateReception(reception.dateReception)}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {peutGerer && attente && (
                        <div className="flex flex-col sm:flex-row lg:flex-col gap-2 lg:min-w-[11rem]">
                          <Button
                            size="sm"
                            onClick={() =>
                              setFormulaire({ mode: 'confirmation', reception })
                            }
                            className="justify-center whitespace-nowrap"
                          >
                            <CheckCircle2 className="w-4 h-4 mr-1" aria-hidden="true" />
                            Confirmer
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              setFormulaire({ mode: 'modification', reception })
                            }
                            className="justify-center whitespace-nowrap"
                          >
                            <Edit2 className="w-4 h-4 mr-1" aria-hidden="true" />
                            Modifier
                          </Button>
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {receptions.length > liste.taille && (
            <div
              className="flex items-center justify-between px-4 py-3 border-t"
              style={{ borderColor: 'var(--color-rule)' }}
            >
              <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
                Page {liste.page + 1} sur {Math.ceil(receptions.length / liste.taille)}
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
                  disabled={(liste.page + 1) * liste.taille >= receptions.length}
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
        size="full"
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

        {formulaire?.mode === 'declaration' && (
          <ReceptionForm
            pressoirs={pressoirs}
            tournees={tournees}
            onSubmit={declarer}
            isLoading={creerMutation.isPending}
            onAnnuler={fermer}
          />
        )}

        {formulaire?.mode === 'modification' && (
          <ReceptionForm
            reception={formulaire.reception}
            pressoirs={pressoirs}
            tournees={tournees}
            onSubmit={modifier}
            isLoading={modifierMutation.isPending}
            onAnnuler={fermer}
          />
        )}

        {formulaire?.mode === 'confirmation' && (
          <ConfirmationForm
            reception={formulaire.reception}
            onSubmit={confirmer}
            isLoading={confirmerMutation.isPending}
            onAnnuler={fermer}
          />
        )}
      </Modal>
    </div>
  );
}
