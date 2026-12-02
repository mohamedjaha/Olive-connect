import { z } from 'zod';

/**
 * Formulaire pressoir.
 *
 * Les nombres sont saisis en texte puis convertis à la soumission : un champ
 * `type="number"` vide vaut `0` pour le navigateur, ce qui laisserait passer
 * une capacité « 0 » involontaire. Ici, vide = erreur explicite.
 *
 * Les responsables sont des identifiants Mongo (ObjectId, 24 caractères
 * hexadécimaux) : l'API n'expose pas encore de liste d'utilisateurs, la saisie
 * reste donc manuelle et validée côté front comme côté serveur.
 */
const OBJECT_ID = /^[0-9a-f]{24}$/i;

const NOMBRE = /^-?\d+([.,]\d+)?$/;

function enNombre(valeur: string): number {
  return Number(valeur.trim().replace(',', '.'));
}

const nombreSaisi = (message: string, borne: (valeur: number) => boolean, messageBorne: string) =>
  z
    .string()
    .trim()
    .min(1, message)
    .refine((valeur) => NOMBRE.test(valeur), 'Nombre attendu (ex. 12000)')
    .refine((valeur) => borne(enNombre(valeur)), messageBorne);

export const pressoirSchema = z.object({
  nom: z
    .string()
    .trim()
    .min(2, 'Nom trop court (min 2 caractères)')
    .max(80, 'Nom trop long (max 80 caractères)'),
  capaciteTotaleKg: nombreSaisi(
    'Capacité totale obligatoire',
    (valeur) => valeur >= 0,
    'La capacité ne peut pas être négative',
  ),
  longitude: nombreSaisi(
    'Longitude obligatoire',
    (valeur) => Math.abs(valeur) <= 180,
    'Longitude entre -180 et 180',
  ),
  latitude: nombreSaisi(
    'Latitude obligatoire',
    (valeur) => Math.abs(valeur) <= 90,
    'Latitude entre -90 et 90',
  ),
  responsablesIds: z
    .array(
      z.object({
        id: z
          .string()
          .trim()
          .min(1, 'Identifiant obligatoire')
          .regex(OBJECT_ID, 'Identifiant de 24 caractères hexadécimaux attendu'),
      }),
    )
    .refine(
      (liste) =>
        new Set(liste.map((item) => item.id.trim().toLowerCase())).size ===
        liste.length,
      { message: 'Ce responsable est déjà présent dans la liste' },
    ),
});

export type PressoirForm = z.infer<typeof pressoirSchema>;

/** Formulaire réduit à l'ajustement de capacité (RESPONSABLE_PRESSOIR). */
export const capaciteSchema = z.object({
  capaciteTotaleKg: nombreSaisi(
    'Capacité totale obligatoire',
    (valeur) => valeur >= 0,
    'La capacité ne peut pas être négative',
  ),
});

export type CapaciteForm = z.infer<typeof capaciteSchema>;

/** Convertit les valeurs du formulaire vers le corps attendu par l'API. */
export function valeursVersRequete(valeurs: PressoirForm) {
  return {
    nom: valeurs.nom.trim(),
    capaciteTotaleKg: enNombre(valeurs.capaciteTotaleKg),
    localisation: {
      longitude: enNombre(valeurs.longitude),
      latitude: enNombre(valeurs.latitude),
    },
    responsablesIds: valeurs.responsablesIds.map((item) => item.id.trim()),
  };
}
