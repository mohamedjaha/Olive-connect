import { z } from 'zod';
import type { RessourceCreate } from '@/types/ressource';

const dateValide = (valeur: string) => Number.isFinite(Date.parse(valeur));

/** Créneau d'indisponibilité : début et fin obligatoires, fin après début. */
const creneauSchema = z
  .object({
    debut: z.string().min(1, 'Début obligatoire').refine(dateValide, 'Date de début invalide'),
    fin: z.string().min(1, 'Fin obligatoire').refine(dateValide, 'Date de fin invalide'),
  })
  .refine(
    ({ debut, fin }) => !dateValide(debut) || !dateValide(fin) || Date.parse(fin) > Date.parse(debut),
    { message: 'La fin doit être après le début', path: ['fin'] },
  );

export const ressourceSchema = z.object({
  nom: z.string().min(2, 'Nom trop court (min 2 caractères)'),
  categorie: z.enum(['OUVRIER', 'TRACTEUR', 'BENNE', 'MATERIEL']),
  etat: z.enum(['OPERATIONNELLE', 'EN_MAINTENANCE', 'HORS_SERVICE']),
  indisponibilites: z.array(creneauSchema).optional(),
});

export type RessourceForm = z.infer<typeof ressourceSchema>;

export function ressourceVersRequete(valeurs: RessourceForm): RessourceCreate {
  return {
    ...valeurs,
    indisponibilites: (valeurs.indisponibilites ?? []).map(({ debut, fin }) => ({
      debut: new Date(debut).toISOString(),
      fin: new Date(fin).toISOString(),
    })),
  };
}
