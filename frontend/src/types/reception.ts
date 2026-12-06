/**
 * Vocabulaire des réceptions au pressoir (M7).
 *
 * Aligné sur `ReceptionController` / `ReceptionResponse` (backend `main`,
 * PR #23). Cycle : une réception est d'abord `EN_ATTENTE` avec un poids prévu
 * qui **réserve** la capacité du pressoir, puis `CONFIRMEE` avec le poids réel,
 * la qualité et la date.
 */

export type StatutReception = 'EN_ATTENTE' | 'CONFIRMEE' | 'ANNULEE';

/** Qualité des olives constatée à la réception (enum backend `QualiteOlive`). */
export type QualiteOlive = 'BONNE' | 'MOYENNE' | 'MAUVAISE';

/** Réception telle que renvoyée par l'API (ReceptionResponse). */
export interface Reception {
  id: string;
  statut: StatutReception;
  /** ObjectId du pressoir. */
  pressoirId: string;
  /** Présent tant que la réception est `EN_ATTENTE`. */
  poidsPrevuKg?: number;
  /** Présent après confirmation. */
  poidsKg?: number;
  qualite?: QualiteOlive;
  /** Date ISO-8601 UTC renseignée à la confirmation. */
  dateReception?: string;
  /** Origine libre quand l'apport n'est pas rattaché à une tournée. */
  origine?: string;
  /** ObjectId de la tournée d'origine (facultatif). */
  tourneeId?: string;
  /** ObjectId du responsable qui a confirmé. */
  responsableId?: string;
}

/**
 * Corps de `POST /api/receptions`.
 * Le backend exige `poidsPrevuKg > 0` et **au moins** `tourneeId` ou `origine`.
 */
export interface ReceptionRequest {
  pressoirId: string;
  poidsPrevuKg: number;
  tourneeId?: string;
  origine?: string;
}

export interface DestinationReception {
  pressoirId: string;
  pressoirNom: string;
  responsableId: string;
  prenom: string;
  nom: string;
}

export interface TransfertReception {
  pressoirId: string;
  responsableId: string;
  poidsPrevuKg: number;
}

/**
 * Corps de `PUT /api/receptions/{id}` : uniquement tant que la réception est
 * `EN_ATTENTE`. Tous les champs sont facultatifs.
 */
export interface ReceptionModification {
  poidsPrevuKg?: number;
  tourneeId?: string;
  origine?: string;
}

/**
 * Corps de `PUT /api/receptions/{id}/confirmer` : poids réel et qualité
 * obligatoires, date et responsable facultatifs (défaut : instant présent et
 * utilisateur connecté).
 */
export interface ReceptionConfirmation {
  poidsKg: number;
  qualite: QualiteOlive;
  dateReception?: string;
  responsableId?: string;
}
