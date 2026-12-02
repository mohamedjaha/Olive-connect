/**
 * Vocabulaire des pressoirs (M7).
 *
 * Aligné sur `PressoirResponse` / `PressoirRequest` de `PressoirController`
 * (backend `origin/main`, PR #19). La capacité disponible est **dérivée** par
 * le serveur (capacité totale - somme des poids prévus des réceptions
 * `EN_ATTENTE`) : le front ne l'envoie jamais.
 */

/** Coordonnées GeoJSON du pressoir (longitude d'abord, comme le backend). */
export interface LocalisationPressoir {
  longitude: number;
  latitude: number;
}

/** Pressoir tel que renvoyé par l'API (PressoirResponse). */
export interface Pressoir {
  id: string;
  nom: string;
  localisation: LocalisationPressoir;
  capaciteTotaleKg: number;
  capaciteDisponibleKg: number;
  responsablesIds: string[];
}

/** Corps de `POST /api/pressoirs` et `PUT /api/pressoirs/{id}`. */
export interface PressoirRequest {
  nom: string;
  localisation: LocalisationPressoir;
  capaciteTotaleKg: number;
  responsablesIds: string[];
}

/** Réponse de `GET /api/pressoirs/{id}/capacite`. */
export interface CapacitePressoir {
  pressoirId: string;
  capaciteTotaleKg: number;
  capaciteDisponibleKg: number;
}
