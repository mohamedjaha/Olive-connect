import { z } from 'zod';

/** Étape de tournée : un verger à visiter. */
const etapeSchema = z.object({
  vergerId: z.string().min(1, 'Verger requis'),
  ordre: z.coerce.number().optional(),
  demandeId: z.string().optional(),
});

/** Réservation de ressource sur un créneau. */
const ressourcePlanningSchema = z.object({
  ressourceId: z.string().min(1, 'Ressource requise'),
  debut: z.string().min(1, 'Début requis'),
  fin: z.string().min(1, 'Fin requis'),
});

export const tourneeSchema = z.object({
  dateDebut: z.string().min(1, 'Date de début requise'),
  dateFin: z.string().min(1, 'Date de fin requise'),
  chefEquipeId: z.string().min(1, 'Chef d\'équipe requis'),
  vergers: z.array(etapeSchema).min(1, 'Au moins un verger requis'),
  ressources: z.array(ressourcePlanningSchema).optional(),
});

export type TourneeForm = z.infer<typeof tourneeSchema>;
