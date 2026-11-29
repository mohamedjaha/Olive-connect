import type { PaginatedResponse } from '@/types/common';

/**
 * Pagination côté client.
 *
 * Les endpoints de liste du backend renvoient des tableaux simples
 * (`List<VergerResponse>`, `List<AlerteResponse>`) et non des pages
 * `Page<T>`. L'interface frontend reste paginée : on découpe donc ici.
 */
export function paginerLocalement<T>(
  elements: T[],
  page = 0,
  taille = 20,
): PaginatedResponse<T> {
  const parPage = taille > 0 ? taille : 20;
  const totalElements = elements.length;
  const totalPages = Math.max(1, Math.ceil(totalElements / parPage));
  const numero = Math.min(Math.max(page, 0), totalPages - 1);
  const debut = numero * parPage;

  return {
    content: elements.slice(debut, debut + parPage),
    totalElements,
    totalPages,
    number: numero,
    size: parPage,
  };
}
