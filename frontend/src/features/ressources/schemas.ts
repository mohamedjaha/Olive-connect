import { z } from 'zod';

/** Créneau d'indisponibilité : début et fin obligatoires, fin après début. */
const creneauSchema = z
  .object({
    debut: z.string().min(1, 'Debut obligatoire'),
    fin: z.string().min(1, 'Fin obligatoire'),
  })
  .refine(
    (valeurs) => new Date(valeurs.fin).getTime() > new Date(valeurs.debut).getTime(),
    { message: 'La fin doit être après le début', path: ['fin'] },
  );

export const ressourceSchema = z.object({
  nom: z.string().min(2, 'Nom trop court (min 2 caractères)'),
  categorie: z.enum(['OUVRIER', 'TRACTEUR', 'BENNE', 'MATERIEL']),
  etat: z.enum(['OPERATIONNELLE', 'EN_MAINTENANCE', 'HORS_SERVICE']),
  indisponibilites: z.array(creneauSchema).optional(),
});

export type RessourceForm = z.infer<typeof ressourceSchema>;
