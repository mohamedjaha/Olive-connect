import { z } from 'zod';

/** Saisie vide ou numérique, pour les coordonnées tapées à la main. */
const coordonnee = z.string().optional();

/**
 * Formulaire de signalement d'une alerte (F2.1).
 *
 * La position GPS est facultative : si elle est absente, le backend réutilise
 * celle du verger. Quand elle est saisie, latitude et longitude vont ensemble.
 */
export const alerteSchema = z
  .object({
    vergerId: z.string().min(1, 'Verger requis'),
    categorie: z.enum(['MATURITE', 'PROBLEME']),
    description: z.string().min(10, 'Description trop courte (min 10 caractères)'),
    latitude: coordonnee,
    longitude: coordonnee,
  })
  .refine(
    (valeurs) => ((valeurs.latitude?.trim() ?? '') === '') === ((valeurs.longitude?.trim() ?? '') === ''),
    { message: 'Renseignez la latitude et la longitude ensemble', path: ['latitude'] },
  )
  .refine(
    (valeurs) => {
      const valeur = valeurs.latitude?.trim() ?? '';
      if (valeur === '') return true;
      const nombre = Number(valeur.replace(',', '.'));
      return !Number.isNaN(nombre) && nombre >= -90 && nombre <= 90;
    },
    { message: 'Latitude attendue entre -90 et 90', path: ['latitude'] },
  )
  .refine(
    (valeurs) => {
      const valeur = valeurs.longitude?.trim() ?? '';
      if (valeur === '') return true;
      const nombre = Number(valeur.replace(',', '.'));
      return !Number.isNaN(nombre) && nombre >= -180 && nombre <= 180;
    },
    { message: 'Longitude attendue entre -180 et 180', path: ['longitude'] },
  );

export type AlerteForm = z.infer<typeof alerteSchema>;
