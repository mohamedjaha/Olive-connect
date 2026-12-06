import { http, HttpResponse } from 'msw';
import type { ApiError } from '@/types/common';
import type { QualiteOlive, Reception, TransfertReception } from '@/types/reception';
import type { Pressoir } from '@/types/pressoir';
import { CLEFS, ecrire, lire } from './store';
import { PRESSOIRS_MOCK } from './pressoirs';
import { NOTIFICATIONS } from './notifications';
import { TOURNEEES } from './tournees';
import { UTILISATEURS_MOCK } from './utilisateurs';
import { VERGERS } from './fixtures';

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
    tourneeId: 'tournee-archive',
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

function destinations() {
  const responsables = lire(CLEFS.utilisateurs, UTILISATEURS_MOCK)
    .filter((compte) => compte.actif && compte.role === 'RESPONSABLE_PRESSOIR');
  return pressoirsActuels().flatMap((pressoir) => responsables
    .filter((compte) => pressoir.responsablesIds?.includes(compte.id))
    .map((compte) => ({
      pressoirId: pressoir.id,
      pressoirNom: pressoir.nom,
      responsableId: compte.id,
      prenom: compte.prenom,
      nom: compte.nom,
    })));
}

export const receptionsHandlers = [
  http.get('/api/receptions/destinations', ({ request }) =>
    request.headers.get('x-mock-role') === 'CHEF_EQUIPE'
      ? HttpResponse.json(destinations()) : erreur(403, 'Rôle chef d’équipe requis')),

  http.post('/api/receptions/transferts/:tourneeId', async ({ request, params }) => {
    const chef = lire(CLEFS.utilisateurs, UTILISATEURS_MOCK)
      .find((compte) => compte.email === request.headers.get('x-mock-user-email'));
    const tournees = lire(CLEFS.tournees, TOURNEEES);
    const tournee = tournees.find(({ id }) => id === params.tourneeId);
    if (!tournee) return erreur(404, 'Tournée introuvable');
    if (!chef?.actif || chef.role !== 'CHEF_EQUIPE' || chef.id !== tournee.chefEquipeId) {
      return erreur(403, 'Tournée d’un autre chef d’équipe');
    }
    if (tournee.statut !== 'TERMINEE') return erreur(409, 'Terminez d’abord la tournée');
    const corps = await request.json() as TransfertReception;
    const poids = poidsValide(corps.poidsPrevuKg);
    const destination = destinations().find((d) =>
      d.pressoirId === corps.pressoirId && d.responsableId === corps.responsableId);
    if (poids === null || !destination) return erreur(400, 'Responsable ou poids prévu invalide');
    const receptions = lire(CLEFS.receptions, RECEPTIONS);
    const existante = receptions.find((r) => r.tourneeId === tournee.id && r.statut !== 'ANNULEE');
    if (existante) {
      return existante.id === tournee.id && existante.responsableId === corps.responsableId
        && existante.pressoirId === corps.pressoirId
        ? HttpResponse.json(existante) : erreur(409, 'La tournée a déjà été transmise');
    }
    const pressoir = pressoirsActuels().find((p) => p.id === destination.pressoirId);
    if (!pressoir || poids > pressoir.capaciteDisponibleKg) return erreur(409, 'Capacité du pressoir insuffisante');
    const reception: Reception = {
      id: tournee.id, tourneeId: tournee.id, statut: 'EN_ATTENTE',
      pressoirId: destination.pressoirId, responsableId: destination.responsableId, poidsPrevuKg: poids,
    };
    ajusterCapacite(pressoir.id, -poids);
    ecrire(CLEFS.receptions, [reception, ...receptions]);
    ecrire(CLEFS.tournees, tournees.map((t) => t.id === tournee.id ? { ...t, receptionTransmise: true } : t));
    ecrire(CLEFS.notifications, [...lire(CLEFS.notifications, NOTIFICATIONS), {
      id: reception.id, type: 'RECEPTION_A_TRAITER', objetId: reception.id,
      destinataireId: destination.responsableId, lu: false, dateCreation: new Date().toISOString(),
      message: `Une tournée attend sa réception au pressoir ${destination.pressoirNom}.`,
    }]);
    return HttpResponse.json(reception);
  }),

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
    const tournee = lire(CLEFS.tournees, TOURNEEES).find((t) => t.id === confirmee.tourneeId);
    const idsVergers = new Set(tournee?.etapes.map((etape) => etape.vergerId));
    const parAgriculteur = new Map<string, string[]>();
    for (const verger of lire(CLEFS.vergers, VERGERS)) {
      if (idsVergers.has(verger.id)) {
        const noms = parAgriculteur.get(verger.agriculteurId) ?? [];
        parAgriculteur.set(verger.agriculteurId, [...noms, verger.nom]);
      }
    }
    const messages = new Map([[confirmee.responsableId ?? RESPONSABLE_DEMO, 'Une réception a été confirmée.']]);
    for (const [id, noms] of parAgriculteur) {
      messages.set(id, `Le pressoir a confirmé la réception des olives de : ${noms.join(', ')}.`);
    }
    const historique = lire(CLEFS.notifications, NOTIFICATIONS);
    for (const [destinataireId, message] of messages) {
      historique.push({
        id: crypto.randomUUID(), type: 'RECEPTION_CONFIRMEE', objetId: confirmee.id,
        destinataireId, message, lu: false, dateCreation: new Date().toISOString(),
      });
    }
    ecrire(CLEFS.notifications, historique);
    return HttpResponse.json(confirmee);
  }),
];
