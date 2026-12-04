import { z } from 'zod';

export const coordonneesSchema = z.object({
  latitude: z.number().min(-90).max(90, 'Latitude invalide'),
  longitude: z.number().min(-180).max(180, 'Longitude invalide'),
});

const TYPE_OLIVE_VALUES = { CHETOUI: 'CHETOUI', CHEMLELI: 'CHEMLELI', PANCHU: 'PANCHU', ARBEQUINE: 'ARBEQUINE', AUTRE: 'AUTRE' } as const;

export const vergerCreateSchema = z.object({
  nom: z.string().min(2, 'Nom trop court').max(100),
  superficie: z.number().positive('Superficie doit être positive').max(1000),
  typeOlive: z.enum(TYPE_OLIVE_VALUES),
  localisation: coordonneesSchema,
  // Maturité en pourcentage, facultative (null = non renseignée, comme le backend).
  maturite: z.number().min(0, 'Maturité entre 0 et 100').max(100, 'Maturité entre 0 et 100').nullable().optional(),
});

export const vergerUpdateSchema = vergerCreateSchema.partial();

export type VergerCreateForm = z.infer<typeof vergerCreateSchema>;
export type VergerUpdateForm = z.infer<typeof vergerUpdateSchema>;
