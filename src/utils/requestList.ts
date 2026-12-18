type Filters = Record<string, string>;

export function requestQuery(tab: string, filters: Filters, search: string, requester: boolean): Filters {
  const { from, to, archived } = filters;
  const visible = tab === 'solicitacoes'
    ? { ...filters, q: search.trim() }
    : { from, to, archived: requester ? '' : archived };
  return Object.fromEntries(Object.entries(visible).filter(([key, value]) =>
    value && (key === 'q' || value !== 'all') && (key !== 'archived' || value === 'true')
  ));
}

export const pageSize = 50;
type Page<T> = { requests: T[]; nextCursor: string | null; total: number };

// Rebuild the visible range from a fresh cursor chain before replacing the list.
export async function readRequestRange<T>(
  fetchPage: (params: Filters, signal: AbortSignal) => Promise<Page<T>>,
  query: Filters,
  target: number,
  signal: AbortSignal,
): Promise<Page<T>> {
  const requests: T[] = [];
  let cursor: string | null = null;
  let total = 0;
  do {
    signal.throwIfAborted();
    const page: Page<T> = await fetchPage({
      ...query, limit: String(Math.min(200, target - requests.length)),
      ...(cursor ? { cursor } : {}),
    }, signal);
    signal.throwIfAborted();
    if (page.nextCursor && (!page.requests.length || page.nextCursor === cursor)) {
      throw new Error('A paginação não avançou.');
    }
    requests.push(...page.requests);
    total = page.total;
    cursor = page.nextCursor;
  } while (cursor && requests.length < target);
  return { requests, total, nextCursor: cursor };
}
