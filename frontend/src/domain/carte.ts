import type { CarteVergerPrive, CarteVergerPublic, RendementPrive, RendementPublic } from '@/types/carte';

/**
 * Utilitaires de domaine pour la carte (M8).
 *
 * Ne font que du formatage / présentation. Aucune logique métier.
 */

/** Formate kg/ha avec séparateur de milliers. */
export function formaterKgHa(valeur?: number | null): string {
  if (valeur === null || valeur === undefined || !Number.isFinite(valeur)) {
    return 'non renseignée';
  }
  return `${new Intl.NumberFormat('fr-FR').format(Math.round(valeur))} kg/ha`;
}

/** Indication lisible de la période (ex. "Campagne 2025", "2024-2025"). */
export function formaterIndication(r: RendementPrive | RendementPublic | null): string {
  if (!r) return '—';
  if (r.indication && r.indication !== 'non renseignée') return r.indication;
  if (r.debut && r.fin) {
    const d = new Date(r.debut).getFullYear();
    const f = new Date(r.fin).getFullYear();
    return d === f ? String(d) : `${d}-${f}`;
  }
  return 'non renseignée';
}

/** Échappe HTML basique pour éviter XSS dans les popups (données de confiance mais défense en profondeur). */
function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}

/** Contenu HTML du popup pour un verger privé. */
export function popupPrive(v: CarteVergerPrive): string {
  return `
    <strong>${escapeHtml(v.nom)}</strong><br/>
    Variété : ${escapeHtml(v.variete)}<br/>
    Surface : ${v.superficieHa !== null ? v.superficieHa.toFixed(1) + ' ha' : 'non renseignée'}<br/>
    Statut : ${escapeHtml(v.statut)}<br/>
    Maturité : ${v.maturite !== null ? v.maturite + '%' : 'non renseignée'}<br/>
    Rendement : ${formaterKgHa(v.rendement?.kgHa ?? null)} (${formaterIndication(v.rendement ?? null)})
  `;
}

/** Contenu HTML du popup pour un verger public (pas de surface, pas de propriétaire). */
export function popupPublic(v: CarteVergerPublic): string {
  return `
    <strong>${escapeHtml(v.nom)}</strong><br/>
    Variété : ${escapeHtml(v.variete)}<br/>
    Statut : ${escapeHtml(v.statut)}<br/>
    Maturité : ${v.maturite !== null ? v.maturite + '%' : 'non renseignée'}<br/>
    Rendement : ${formaterKgHa(v.rendement?.kgHa ?? null)} (${formaterIndication(v.rendement ?? null)})
  `;
}

/** Convertit filtres UI (Date locale) → ISO UTC pour l'API. */
export function filtresVersApi(debut?: Date | null, fin?: Date | null): { debut?: string; fin?: string } {
  return {
    debut: debut ? new Date(debut).toISOString() : undefined,
    fin: fin ? new Date(fin).toISOString() : undefined,
  };
}

export type PeriodeCarte = { debut?: string; fin?: string; erreur?: string };

/**
 * Valide la période du filtre carte, comme le backend (`CarteService.periode`) :
 * les deux dates vont ensemble, et « debut < fin » strict. Les dates du
 * formulaire sont des jours (YYYY-MM-DD) : la fin est étendue à 23:59:59.999Z
 * pour qu'une même journée soit une période valide.
 */
export function periodeCarte(debut?: string, fin?: string): PeriodeCarte {
  if (!debut && !fin) return {};
  if (!debut || !fin) return { erreur: 'Indiquer les deux dates (début et fin).' };
  const d = new Date(`${debut}T00:00:00Z`);
  const f = new Date(`${fin}T23:59:59.999Z`);
  if (Number.isNaN(d.getTime()) || Number.isNaN(f.getTime())) {
    return { erreur: 'Dates invalides.' };
  }
  if (d.getTime() >= f.getTime()) {
    return { erreur: 'La date de début doit précéder la date de fin.' };
  }
  return { debut: d.toISOString(), fin: f.toISOString() };
}

/** Convertit ISO UTC → Date locale pour l'affichage dans <input type="date">. */
export function apiVersDateLocale(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  // Date locale au format YYYY-MM-DD
  return d.toISOString().slice(0, 10);
}