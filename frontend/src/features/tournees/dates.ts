/**
 * Conversion des valeurs `datetime-local` du formulaire en ISO-8601 UTC.
 *
 * Le backend exige du UTC non ambigu (Instant.parse, audit C1) : un champ
 * `datetime-local` renvoie "2026-12-10T08:30" sans fuseau — il faut le
 * convertir explicitement (l'heure est interpretée comme locale, puis
 * transposée en UTC : 8h30 de Tunisie = 7h30 UTC).
 */
export function versIsoUtc(valeur: string): string {
  const date = new Date(valeur);
  if (Number.isNaN(date.getTime())) {
    throw new Error('Date invalide : ' + valeur);
  }
  return date.toISOString();
}
