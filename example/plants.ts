import { sortRows, type TablePage, type TableQuery } from '../src';

export type Plant = { id: string; name: string; family: string; height: number | null };

const plants: Plant[] = [
  ['Fiddle-leaf fig', 'Moraceae', 300],
  ['Rubber plant', 'Moraceae', 250],
  ['Weeping fig', 'Moraceae', 180],
  ['Swiss cheese plant', 'Araceae', 200],
  ['Peace lily', 'Araceae', 60],
  ['Golden pothos', 'Araceae', null],
  ['Chinese evergreen', 'Araceae', 70],
  ['Snake plant', 'Asparagaceae', 90],
  ['Dragon tree', 'Asparagaceae', 160],
  ['Spider plant', 'Asparagaceae', 40],
  ['Boston fern', 'Nephrolepidaceae', 60],
  ['Aloe vera', 'Asphodelaceae', 60],
  ['Jade plant', 'Crassulaceae', 100],
  ['Christmas cactus', 'Cactaceae', 30],
  ['String of pearls', 'Asteraceae', null],
  ['Prayer plant', 'Marantaceae', 30],
].map(([name, family, height], index) => ({ id: `p${index}`, name, family, height }) as Plant);

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Stands in for a server that sorts, filters and pages. */
export async function loadPlants(
  query: TableQuery & { search: string; online: boolean },
  signal: AbortSignal,
): Promise<TablePage<Plant>> {
  await pause(400);
  signal.throwIfAborted?.();
  if (!query.online) throw new Error('No connection');
  const term = query.search.trim().toLowerCase();
  const found = plants.filter(({ name, family }) => `${name} ${family}`.toLowerCase().includes(term));
  const { sort, page, pageSize } = query;
  const ordered = sort ? sortRows(found, (plant) => plant[sort.key as keyof Plant], sort.descending) : found;
  return { rows: ordered.slice(page * pageSize, (page + 1) * pageSize), total: found.length };
}

export async function savePlant(name: string): Promise<void> {
  await pause(900);
  if (/\d/.test(name)) throw new Error('Refused');
}
