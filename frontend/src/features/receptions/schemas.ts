import { z } from 'zod';

/**
 * Formulaires des réceptions.
 *
 * Les poids sont saisis en texte puis convertis à la soumission : un champ
 * `type="number"` vide vaut `0` pour le navigateur, ce qui laisserait passer un
 * poids nul alors que le backend exige une valeur strictement positive.
 */

const NOMBRE = /^-?\d+([.,]\d+)?$/;

function enNombre(valeur: string): number {
  return Number(valeur.trim().replace(',', '.'));
}

const poidsSaisi = (messageVide: string) =>
  z
    .string()
    .trim()
    .min(1, messageVide)
    .refine((valeur) => NOMBRE.test(valeur), 'Nombre attendu (ex. 3000)')
    .refine((valeur) => enNombre(valeur) > 0, 'Le poids doit être supérieur à 0');

/** Déclaration d'une réception EN_ATTENTE. */
export const receptionSchema = z
  .object({
    pressoirId: z.string().min(1, 'Pressoir requis'),
    poidsPrevuKg: poidsSaisi('Poids prévu obligatoire'),
    tourneeId: z.string().optional(),
    origine: z.string().trim().max(120, 'Origine trop longue (max 120 caractères)').optional(),
  })
  .refine(
    (valeurs) => Boolean(valeurs.tourneeId) || Boolean(valeurs.origine?.trim()),
    {
      message: 'Rattachez la réception à une tournée ou saisissez une origine',
      path: ['origine'],
    },
  );

export type ReceptionForm = z.infer<typeof receptionSchema>;

/** Confirmation : poids réel et qualité obligatoires. */
export const confirmationSchema = z.object({
  poidsKg: poidsSaisi('Poids réel obligatoire'),
  qualite: z.enum(['BONNE', 'MOYENNE', 'MAUVAISE'], {
    message: 'Qualité requise',
  }),
  dateReception: z.string().optional(),
});

export type ConfirmationForm = z.infer<typeof confirmationSchema>;

/** Convertit la déclaration vers le corps attendu par l'API. */
export function declarationVersRequete(valeurs: ReceptionForm) {
  const origine = valeurs.origine?.trim();
  return {
    pressoirId: valeurs.pressoirId,
    poidsPrevuKg: enNombre(valeurs.poidsPrevuKg),
    tourneeId: valeurs.tourneeId || undefined,
    origine: origine || undefined,
  };
}

/**
 * Convertit la confirmation vers le corps attendu par l'API.
 * `datetime-local` ne porte pas de fuseau : on le convertit en ISO-8601 UTC.
 * Vide → champ omis, le backend retient l'instant présent.
 */
export function confirmationVersRequete(valeurs: ConfirmationForm) {
  const date = valeurs.dateReception?.trim();
  return {
    poidsKg: enNombre(valeurs.poidsKg),
    qualite: valeurs.qualite,
    dateReception: date ? new Date(date).toISOString() : undefined,
  };
}
