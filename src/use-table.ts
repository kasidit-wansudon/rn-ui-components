import { useEffect, useMemo, useRef, useState } from 'react';

export type Sort = { key: string; descending: boolean };
export type TableQuery = { page: number; pageSize: number; sort: Sort | null };
export type TablePage<Row> = { rows: readonly Row[]; total: number };

export type TableSource<Row> =
  /** Everything is on the phone. */
  | { rows: readonly Row[]; load?: undefined; loadKey?: undefined }
  /**
   * One page at a time from a server. Called again when page or order change, and with page 0
   * when `loadKey` changes: put the search text and filters in there.
   */
  | {
      rows?: undefined;
      load: (query: TableQuery, signal: AbortSignal) => Promise<TablePage<Row>>;
      loadKey?: string;
    };

type Options<Row> = TableSource<Row> & {
  pageSize: number;
  initialSort?: Sort;
  valueOf: (row: Row, key: string) => unknown;
};

/** Order and paging without any looks. `DataTable` is built on it; use it alone for your own list. */
export function useTable<Row>(options: Options<Row>) {
  const { rows, load, loadKey = '', pageSize, valueOf } = options;
  const [sort, setSort] = useState<Sort | null>(options.initialSort ?? null);
  const [wanted, setWanted] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [answer, setAnswer] = useState<{ page: TablePage<Row>; request: string } | null>(null);
  const [failed, setFailed] = useState<{ error: unknown; request: string } | null>(null);

  const [knownKey, setKnownKey] = useState(loadKey);
  if (knownKey !== loadKey) {
    setKnownKey(loadKey);
    setWanted(0);
  }

  const key = sort?.key;
  const sorted = useMemo(() => {
    if (!rows || key === undefined) return rows;
    return sortRows(rows, (row) => valueOf(row, key), sort!.descending);
    // valueOf is usually written inline and new in every render.
  }, [rows, key, sort?.descending]);

  const total = rows ? rows.length : (answer?.page.total ?? 0);
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  // Rows can disappear while somebody is on the last page. Before the first answer nothing is known.
  const page = rows || answer ? Math.min(wanted, pageCount - 1) : wanted;

  const request = JSON.stringify([loadKey, page, pageSize, sort, attempt]);
  const latestLoad = useRef(load);
  useEffect(() => {
    latestLoad.current = load;
  });
  const remote = load !== undefined;
  useEffect(() => {
    if (!remote) return;
    const controller = new AbortController();
    // Async, so that a `load` which throws at once ends in the error state as well.
    const start = async () => latestLoad.current!({ page, pageSize, sort }, controller.signal);
    start().then(
      (result) => {
        // The answer to an older question can be the last one to arrive.
        if (controller.signal.aborted) return;
        setAnswer({ page: result, request });
        setFailed(null);
      },
      (error) => {
        if (!controller.signal.aborted) setFailed({ error, request });
      },
    );
    return () => controller.abort();
  }, [remote, request]);

  const failure = remote && failed?.request === request ? failed : null;
  const status = !remote
    ? 'ready'
    : failure
      ? 'error'
      : answer?.request === request
        ? 'ready'
        : 'loading';

  return {
    rows: sorted ? sorted.slice(page * pageSize, (page + 1) * pageSize) : (answer?.page.rows ?? []),
    status: status as 'ready' | 'loading' | 'error',
    error: failure?.error,
    total,
    page,
    pageCount,
    sort,
    setPage: (next: number) => setWanted(Math.max(0, Math.min(next, pageCount - 1))),
    /** Ascending, descending, and back to the order of the data. */
    toggleSort(column: string) {
      setSort(sort?.key !== column ? { key: column, descending: false } : sort.descending ? null : { key: column, descending: true });
      setWanted(0);
    },
    retry: () => setAttempt(attempt + 1),
  };
}

const text = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

function isEmpty(value: unknown): boolean {
  return value === null || value === undefined || value === '' || Number.isNaN(value);
}

function compare(a: unknown, b: unknown): number {
  if (a instanceof Date && b instanceof Date) return a.getTime() - b.getTime();
  if (typeof a === 'string' && typeof b === 'string') return text.compare(a, b);
  return (a as number) < (b as number) ? -1 : (a as number) > (b as number) ? 1 : 0;
}

/** Rows without a value come last in both directions; equal rows keep their order. */
export function sortRows<Row>(
  rows: readonly Row[],
  valueOf: (row: Row) => unknown,
  descending = false,
): Row[] {
  return [...rows].sort((left, right) => {
    const a = valueOf(left);
    const b = valueOf(right);
    if (isEmpty(a) || isEmpty(b)) return Number(isEmpty(a)) - Number(isEmpty(b));
    return descending ? -compare(a, b) : compare(a, b);
  });
}
