import type { Alerte } from '@/types/alerte';
import type { Recolte } from '@/types/recolte';
import type { ChefEquipe, Affectation, Tournee } from '@/types/tournee';
import type { Pressoir } from '@/types/pressoir';
import type { Ressource } from '@/types/ressource';
import type { Verger } from '@/types/verger';

/**
 * Jeu de démonstration unique.
 *
 * Tous les mocks lisent ces tableaux. Un nom de verger n'est plus inventé dans
 * le handler des tournées : il vient d'ici, comme dans le référentiel réel.
 */

export const VERGERS: Verger[] = [
  {
    id: 'v1',
    agriculteurId: 'agr1',
    nom: 'Verger Nord',
    superficie: 12.5,
    typeOlive: 'CHETOUI',
    localisation: { latitude: 34.7406, longitude: 10.7603 },
    maturite: 'MATURE',
    statut: 'PLANIFIE',
    rendementDisponible: 4200,
    dateCreation: '2025-10-01T08:00:00Z',
    dateMaj: '2025-11-15T10:30:00Z',
  },
  {
    id: 'v2',
    agriculteurId: 'agr1',
    nom: 'Verger Sud',
    superficie: 8.2,
    typeOlive: 'CHEMLELI',
    localisation: { latitude: 34.71, longitude: 10.78 },
    maturite: 'MI_MATURE',
    statut: 'EN_ATTENTE',
    dateCreation: '2025-10-15T09:00:00Z',
    dateMaj: '2025-11-10T14:00:00Z',
  },
];

export const RECOLTES: Recolte[] = [
  {
    id: 'r1',
    vergerId: 'v1',
    agriculteurId: 'agr1',
    type: 'PLANIFIEE',
    dateSouhaitee: '2025-11-20',
    datePlanifiee: '2025-11-20',
    dateDebut: '2025-11-20T08:00:00Z',
    dateFin: '2025-11-20T16:00:00Z',
    motif: 'Maturité optimale',
    quantitePrevue: 5000,
    quantiteReelle: 4850,
    statut: 'TERMINEE',
    tourneeId: 't1',
    dateCreation: '2025-11-10T10:00:00Z',
    dateMaj: '2025-11-20T17:00:00Z',
  },
  {
    id: 'r2',
    vergerId: 'v1',
    agriculteurId: 'agr1',
    type: 'URGENTE',
    dateSouhaitee: '2025-11-25',
    datePlanifiee: '2025-11-25',
    motif: 'Risque de pluies annoncées',
    quantitePrevue: 3000,
    statut: 'PLANIFIEE',
    tourneeId: 't2',
    dateCreation: '2025-11-22T14:30:00Z',
    dateMaj: '2025-11-22T15:00:00Z',
  },
  {
    id: 'r3',
    vergerId: 'v2',
    agriculteurId: 'agr1',
    type: 'PLANIFIEE',
    dateSouhaitee: '2025-12-01',
    motif: 'Planification normale',
    quantitePrevue: 2500,
    statut: 'EN_ATTENTE',
    dateCreation: '2025-11-20T09:00:00Z',
    dateMaj: '2025-11-20T09:00:00Z',
  },
];

export const ALERTES: Alerte[] = [
  {
    id: 'a1',
    vergerId: 'v1',
    agriculteurId: 'agr1',
    categorie: 'MATURITE',
    description:
      "Les olives du verger Nord ont atteint leur maturité optimale pour la récolte. Taux d'huile estimé à 22%.",
    localisation: { latitude: 34.7406, longitude: 10.7603 },
    statut: 'TRAITEE',
    dateCreation: '2025-11-10T08:30:00Z',
    dateMaj: '2025-11-10T10:00:00Z',
    dateTraitement: '2025-11-10T10:00:00Z',
    traitePar: 'resp1',
    commentaireTraitement: 'Récolte planifiée pour le 20/11, tournée T1 créée.',
  },
  {
    id: 'a2',
    vergerId: 'v1',
    agriculteurId: 'agr1',
    categorie: 'PROBLEME',
    description:
      "Présence de mouche de l'olive détectée sur plusieurs arbres. Traitement recommandé sous 48h.",
    localisation: { latitude: 34.741, longitude: 10.761 },
    statut: 'EN_COURS',
    dateCreation: '2025-11-22T16:45:00Z',
    dateMaj: '2025-11-22T17:00:00Z',
    traitePar: 'resp1',
  },
  {
    id: 'a3',
    vergerId: 'v2',
    agriculteurId: 'agr1',
    categorie: 'MATURITE',
    description: 'Maturité mi-avancée, surveiller pour récolte dans 2-3 semaines selon météo.',
    statut: 'NOUVELLE',
    dateCreation: '2025-11-23T09:15:00Z',
    dateMaj: '2025-11-23T09:15:00Z',
  },
];

export const CHEFS_EQUIPE: ChefEquipe[] = [
  { id: 'ce1', nom: 'Ahmed Ben Ali', telephone: '+216 20 123 456' },
  { id: 'ce2', nom: 'Mohamed Trabelsi', telephone: '+216 21 234 567' },
  { id: 'ce3', nom: 'Karim Gharbi', telephone: '+216 22 345 678' },
];

export const PRESSOIRS: Pressoir[] = [
  {
    id: '64b7f0c2a1d3e4f5a6b7c8d1',
    nom: 'Pressoir Central Sfax',
    localisation: { longitude: 10.76, latitude: 34.74 },
    capaciteTotaleKg: 18000,
    capaciteDisponibleKg: 15000,
    responsablesIds: [],
  },
  {
    id: '64b7f0c2a1d3e4f5a6b7c8d2',
    nom: 'Pressoir El Amra',
    localisation: { longitude: 10.63, latitude: 34.53 },
    capaciteTotaleKg: 9000,
    capaciteDisponibleKg: 8000,
    responsablesIds: [],
  },
  {
    id: '64b7f0c2a1d3e4f5a6b7c8d3',
    nom: 'Pressoir Mahres',
    localisation: { longitude: 10.5, latitude: 34.53 },
    capaciteTotaleKg: 7000,
    capaciteDisponibleKg: 6000,
    responsablesIds: [],
  },
];

export const TOURNEES: Tournee[] = [
  {
    id: 't1',
    dateDebut: '2025-11-20T08:00:00Z',
    dateFin: '2025-11-20T16:00:00Z',
    chefEquipeId: 'ce1',
    chefEquipeNom: 'Ahmed Ben Ali',
    statut: 'TERMINEE',
    avancementGlobal: 100,
    version: 1,
    etapes: [
      { vergerId: 'v1', ordre: 1, avancement: 100, quantiteRecolteeKg: 4850 },
    ],
    pressoirId: 'p1',
    pressoirNom: 'Pressoir Central Sfax',
  },
  {
    id: 't2',
    dateDebut: '2025-11-25T07:30:00Z',
    dateFin: '2025-11-25T15:30:00Z',
    chefEquipeId: 'ce2',
    chefEquipeNom: 'Mohamed Trabelsi',
    statut: 'PLANIFIEE',
    avancementGlobal: 0,
    version: 1,
    etapes: [
      { vergerId: 'v1', ordre: 1, avancement: 0 },
      { vergerId: 'v2', ordre: 2, avancement: 0 },
    ],
    pressoirId: 'p1',
    pressoirNom: 'Pressoir Central Sfax',
  },
  {
    id: 't3',
    dateDebut: '2025-11-28T08:00:00Z',
    dateFin: '2025-11-28T16:00:00Z',
    chefEquipeId: 'ce3',
    chefEquipeNom: 'Karim Gharbi',
    statut: 'PLANIFIEE',
    avancementGlobal: 0,
    version: 1,
    etapes: [
      { vergerId: 'v2', ordre: 1, avancement: 0 },
    ],
    pressoirId: 'p2',
    pressoirNom: 'Pressoir El Amra',
  },
];

export const RESSOURCES: Ressource[] = [
  {
    id: 'r1',
    nom: 'Tracteur John Deere 5075E',
    categorie: 'TRACTEUR',
    etat: 'DISPONIBLE',
    disponible: true,
    version: 1,
    indisponibilites: [],
  },
  {
    id: 'r2',
    nom: 'Tracteur New Holland T6.180',
    categorie: 'TRACTEUR',
    etat: 'DISPONIBLE',
    disponible: true,
    version: 1,
    indisponibilites: [],
  },
  {
    id: 'r3',
    nom: 'Benne 5T - Remorque agricole',
    categorie: 'BENNE',
    etat: 'DISPONIBLE',
    disponible: true,
    version: 1,
    indisponibilites: [],
  },
  {
    id: 'r4',
    nom: 'Benne 3T - Remorque agricole',
    categorie: 'BENNE',
    etat: 'DISPONIBLE',
    disponible: true,
    version: 1,
    indisponibilites: [],
  },
  {
    id: 'r5',
    nom: 'Équipe de cueillette - Groupe A',
    categorie: 'OUVRIER',
    etat: 'DISPONIBLE',
    disponible: true,
    version: 1,
    indisponibilites: [],
  },
  {
    id: 'r6',
    nom: 'Équipe de cueillette - Groupe B',
    categorie: 'OUVRIER',
    etat: 'DISPONIBLE',
    disponible: true,
    version: 1,
    indisponibilites: [],
  },
  {
    id: 'r7',
    nom: 'Filets de récolte (lot de 20)',
    categorie: 'MATERIEL',
    etat: 'DISPONIBLE',
    disponible: true,
    version: 1,
    indisponibilites: [],
  },
  {
    id: 'r8',
    nom: 'Vibrateurs oléicoles (x4)',
    categorie: 'MATERIEL',
    etat: 'DISPONIBLE',
    disponible: true,
    version: 1,
    indisponibilites: [],
  },
];

export const AFFECTATIONS: Affectation[] = [
  { id: 'af1', tourneeId: 't1', ressourceId: 'r1', dateDebut: '2025-11-20T08:00:00Z', dateFin: '2025-11-20T16:00:00Z', statut: 'TERMINEE' },
  { id: 'af2', tourneeId: 't1', ressourceId: 'r2', dateDebut: '2025-11-20T08:00:00Z', dateFin: '2025-11-20T16:00:00Z', statut: 'TERMINEE' },
  { id: 'af3', tourneeId: 't1', ressourceId: 'r3', dateDebut: '2025-11-20T08:00:00Z', dateFin: '2025-11-20T16:00:00Z', statut: 'TERMINEE' },
  { id: 'af4', tourneeId: 't2', ressourceId: 'r1', dateDebut: '2025-11-25T07:30:00Z', dateFin: '2025-11-25T15:30:00Z', statut: 'PLANIFIEE' },
  { id: 'af5', tourneeId: 't2', ressourceId: 'r4', dateDebut: '2025-11-25T07:30:00Z', dateFin: '2025-11-25T15:30:00Z', statut: 'PLANIFIEE' },
  { id: 'af6', tourneeId: 't2', ressourceId: 'r5', dateDebut: '2025-11-25T07:30:00Z', dateFin: '2025-11-25T15:30:00Z', statut: 'PLANIFIEE' },
  { id: 'af7', tourneeId: 't3', ressourceId: 'r2', dateDebut: '2025-11-28T08:00:00Z', dateFin: '2025-11-28T16:00:00Z', statut: 'PLANIFIEE' },
  { id: 'af8', tourneeId: 't3', ressourceId: 'r6', dateDebut: '2025-11-28T08:00:00Z', dateFin: '2025-11-28T16:00:00Z', statut: 'PLANIFIEE' },
];
