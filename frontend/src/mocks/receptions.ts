import { http, HttpResponse } from 'msw';
import type { ApiError } from '@/types/common';
import type { QualiteOlive, Reception } from '@/types/reception';
import type { Pressoir } from '@/types/pressoir';
import { CLEFS, ecrire, lire } from './store';
import { PRESSOIRS_MOCK } from './pressoirs';

/**
 * Mocks des réceptions (M7).
 *
 * Même contrat que `ReceptionController` : une déclaration réserve la capacité
 * du pressoir (409 si insuffisante), une confirmation remplace le poids prévu
 * par le poids réel, enregistre la qualité et **libère** la réservation
 * (l'écart prévu/réel revient dans la capacité disponible).
 */

/** Responsable utilisé par défaut à la confirmation dans la démo. */
const RESPONSABLE_DEMO = '64b7f0c2a1d3e4f5a6b7c8e1';

const QUALITES: QualiteOlive[] = ['BONNE', 'MOYENNE', 'MAUVAISE'];

const RECEPTIONS: Reception[] = [
  {
    id: '64c1a2b3d4e5f60718293a01',
    statut: 'EN_ATTENTE',
    pressoirId: '64b7f0c2a1d3e4f5a6b7c8d1',
    poidsPrevuKg: 3000,
    origine: 'Apport direct',
  },
  {
    id: '64c1a2b3d4e5f60718293a02',
    statut: 'CONFIRMEE',
    pressoirId: '64b7f0c2a1d3e4f5a6b7c8d1',
    poidsKg: 2800,
    qualite: 'BONNE',
    dateReception: '2026-12-01T09:15:00Z',
    origine: 'Apport direct',
    responsableId: RESPONSABLE_DEMO,
  },
  {
    id: '64c1a2b3d4e5f60718293a03',
    statut: 'EN_ATTENTE',
    pressoirId: '64b7f0c2a1d3e4f5a6b7c8d3',
    poidsPrevuKg: 1200,
    tourneeId: 'tournee-1',
  },
];

function erreur(status: number, message: string, chemin = '/api/receptions') {
  return HttpResponse.json<ApiError>(
    {
      timestamp: new Date().toISOString(),
      status,
      error:
        status === 404
          ? 'Not Found'
          : status === 409
            ? 'Conflict'
            : status === 403
              ? 'Forbidden'
              : 'Bad Request',
      message,
      path: chemin,
    },
    { status },
  );
}

function pressoirsActuels(): Pressoir[] {
  return lire(CLEFS.pressoirs, PRESSOIRS_MOCK);
}

/** Ajoute `delta` à la capacité disponible, en restant dans [0, total]. */
function ajusterCapacite(pressoirId: string, delta: number): void {
  ecrire(
    CLEFS.pressoirs,
    pressoirsActuels().map((pressoir) =>
      pressoir.id === pressoirId
        ? {
            ...pressoir,
            capaciteDisponibleKg: Math.min(
              pressoir.capaciteTotaleKg,
              Math.max(0, pressoir.capaciteDisponibleKg + delta),
            ),
          }
        : pressoir,
    ),
  );
}

function identifiant(): string {
  return Date.now().toString(16).padStart(24, '0').slice(-24);
}

interface CorpsDeclaration {
  pressoirId?: unknown;
  poidsPrevuKg?: unknown;
  tourneeId?: unknown;
  origine?: unknown;
}

interface CorpsConfirmation {
  poidsKg?: unknown;
  qualite?: unknown;
  dateReception?: unknown;
  responsableId?: unknown;
}

function poidsValide(valeur: unknown): number | null {
  return typeof valeur === 'number' && Number.isFinite(valeur) && valeur > 0
    ? valeur
    : null;
}

/** Règle du backend : ni tournée ni origine → 400. */
function origineRenseignee(tourneeId: unknown, origine: unknown): boolean {
  return (
    (typeof tourneeId === 'string' && tourneeId.trim() !== '') ||
    (typeof origine === 'string' && origine.trim() !== '')
  );
}

function texte(valeur: unknown): string | undefined {
  return typeof valeur === 'string' && valeur.trim() !== '' ? valeur.trim() : undefined;
}

export const receptionsHandlers = [
  http.get('/api/receptions', ({ request }) => {
    const url = new URL(request.url);
    const pressoirId = url.searchParams.get('pressoirId');
    const statut = url.searchParams.get('statut');

    const receptions = lire(CLEFS.receptions, RECEPTIONS).filter(
      (reception) =>
        (!pressoirId || reception.pressoirId === pressoirId) &&
        (!statut || reception.statut === statut),
    );
    return HttpResponse.json<Reception[]>(receptions);
  }),

  http.get('/api/receptions/:id', ({ params }) => {
    const reception = lire(CLEFS.receptions, RECEPTIONS).find(
      (candidat) => candidat.id === params.id,
    );
    if (!reception) return erreur(404, 'Reception introuvable');
    return HttpResponse.json(reception);
  }),

  http.post('/api/receptions', async ({ request }) => {
    const corps = (await request.json()) as CorpsDeclaration;
    const poids = poidsValide(corps.poidsPrevuKg);
    if (typeof corps.pressoirId !== 'string' || !corps.pressoirId) {
      return erreur(400, 'Pressoir obligatoire');
    }
    if (poids === null) return erreur(400, 'Poids prevu invalide');
    if (!origineRenseignee(corps.tourneeId, corps.origine)) {
      return erreur(400, 'Tournee ou origine obligatoire');
    }

    const pressoir = pressoirsActuels().find(
      (candidat) => candidat.id === corps.pressoirId,
    );
    if (!pressoir) return erreur(404, 'Pressoir introuvable');
    if (poids > pressoir.capaciteDisponibleKg) {
      return erreur(409, 'Capacite disponible insuffisante');
    }

    const reception: Reception = {
      id: identifiant(),
      statut: 'EN_ATTENTE',
      pressoirId: pressoir.id,
      poidsPrevuKg: poids,
      tourneeId: texte(corps.tourneeId),
      origine: texte(corps.origine),
    };

    ecrire(CLEFS.receptions, [...lire(CLEFS.receptions, RECEPTIONS), reception]);
    ajusterCapacite(pressoir.id, -poids);
    return HttpResponse.json(reception, { status: 201 });
  }),

  http.put('/api/receptions/:id', async ({ params, request }) => {
    const corps = (await request.json()) as CorpsDeclaration;
    const receptions = lire(CLEFS.receptions, RECEPTIONS);
    const index = receptions.findIndex((candidat) => candidat.id === params.id);
    if (index === -1) return erreur(404, 'Reception introuvable');

    const actuelle = receptions[index];
    if (actuelle.statut !== 'EN_ATTENTE') {
      return erreur(409, 'Reception confirmee : modification interdite');
    }

    const poids =
      corps.poidsPrevuKg === undefined
        ? actuelle.poidsPrevuKg ?? 0
        : poidsValide(corps.poidsPrevuKg);
    if (poids === null) return erreur(400, 'Poids prevu invalide');

    const tourneeId =
      corps.tourneeId === undefined ? actuelle.tourneeId : texte(corps.tourneeId);
    const origine =
      corps.origine === undefined ? actuelle.origine : texte(corps.origine);
    if (!origineRenseignee(tourneeId, origine)) {
      return erreur(400, 'Tournee ou origine obligatoire');
    }

    const pressoir = pressoirsActuels().find(
      (candidat) => candidat.id === actuelle.pressoirId,
    );
    if (!pressoir) return erreur(404, 'Pressoir introuvable');

    const disponibleAvecAncien =
      pressoir.capaciteDisponibleKg + (actuelle.poidsPrevuKg ?? 0);
    if (poids > disponibleAvecAncien) {
      return erreur(409, 'Capacite disponible insuffisante');
    }

    const misAJour: Reception = {
      ...actuelle,
      poidsPrevuKg: poids,
      tourneeId,
      origine,
    };
    const suivantes = [...receptions];
    suivantes[index] = misAJour;

    ecrire(CLEFS.receptions, suivantes);
    ajusterCapacite(actuelle.pressoirId, (actuelle.poidsPrevuKg ?? 0) - poids);
    return HttpResponse.json(misAJour);
  }),

  http.put('/api/receptions/:id/confirmer', async ({ params, request }) => {
    const corps = (await request.json()) as CorpsConfirmation;
    const receptions = lire(CLEFS.receptions, RECEPTIONS);
    const index = receptions.findIndex((candidat) => candidat.id === params.id);
    if (index === -1) return erreur(404, 'Reception introuvable');

    const actuelle = receptions[index];
    if (actuelle.statut !== 'EN_ATTENTE') {
      return erreur(409, 'Reception deja confirmee ou annulee');
    }

    const poids = poidsValide(corps.poidsKg);
    if (poids === null) return erreur(400, 'Poids et qualite obligatoires');
    const qualite = QUALITES.includes(corps.qualite as QualiteOlive)
      ? (corps.qualite as QualiteOlive)
      : null;
    if (qualite === null) return erreur(400, 'Poids et qualite obligatoires');

    const confirmee: Reception = {
      id: actuelle.id,
      statut: 'CONFIRMEE',
      pressoirId: actuelle.pressoirId,
      poidsKg: poids,
      qualite,
      dateReception:
        texte(corps.dateReception) ?? new Date().toISOString(),
      origine: actuelle.origine,
      tourneeId: actuelle.tourneeId,
      responsableId: texte(corps.responsableId) ?? RESPONSABLE_DEMO,
    };

    const suivantes = [...receptions];
    suivantes[index] = confirmee;

    ecrire(CLEFS.receptions, suivantes);
    // La réservation du poids prévu est intégralement libérée : la capacité
    // disponible ne compte que les réceptions encore EN_ATTENTE (comme le
    // backend, `capaciteDisponibleKg = totale - somme(poidsPrevu EN_ATTENTE)`).
    ajusterCapacite(actuelle.pressoirId, actuelle.poidsPrevuKg ?? 0);
    return HttpResponse.json(confirmee);
  }),
];
