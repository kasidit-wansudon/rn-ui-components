import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { DataTable, sortRows, type Column, type TablePage, type TableQuery } from '../src';

type Row = { id: string; name: string; size: number | null };
const row = (id: string, size: number | null = null): Row => ({ id, name: `Row ${id}`, size });
const columns: Column<Row>[] = [
  { key: 'name', title: 'Name', sortable: true },
  { key: 'size', title: 'Size', numeric: true, sortable: true },
];
const names = () => screen.queryAllByTestId('row').map((r) => within(r).getByText(/^Row/).props.children);
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

describe('sorting', () => {
  test('missing values come last in both directions, equal ones keep their order', () => {
    const rows = [row('a', 2), row('b'), row('c', 1), row('d', 2), row('e', NaN)];
    const ids = (descending: boolean) => sortRows(rows, (r) => r.size, descending).map((r) => r.id).join('');
    expect(ids(false)).toBe('cadbe');
    expect(ids(true)).toBe('adcbe');
  });

  test('numbers inside text, case and accents, and dates', () => {
    const sort = (values: unknown[]) => sortRows(values, (value) => value);
    expect(sort(['Item 10', 'item 9', 'Étage', 'eta'])).toEqual(['eta', 'Étage', 'item 9', 'Item 10']);
    const [early, late] = [new Date(9_000), new Date(10_000)];
    expect(sort([late, early])).toEqual([early, late]);
  });
});

describe('rows on the phone', () => {
  test('sort by a column goes back to page one; a third tap restores the order', async () => {
    await render(<DataTable columns={columns} keyOf={(r) => r.id} pageSize={2} rows={[row('1', 5), row('2', 7), row('3', 6)]} />);
    await press('Next');
    expect(names()).toEqual(['Row 3']);
    await press('Size, not sorted');
    expect(names()).toEqual(['Row 1', 'Row 3']);
    await press('Size, sorted ascending');
    expect(names()).toEqual(['Row 2', 'Row 3']);
    await press('Size, sorted descending');
    expect(names()).toEqual(['Row 1', 'Row 2']);
  });

  test('when the last page disappears the one before is shown', async () => {
    const table = (count: number) => (
      <DataTable columns={columns} keyOf={(r) => r.id} pageSize={2} rows={['1', '2', '3'].slice(0, count).map((id) => row(id))} />
    );
    const { rerender } = await render(table(3));
    await press('Next');
    await rerender(table(2));
    expect(names()).toEqual(['Row 1', 'Row 2']);
    expect(screen.getByText('1–2 of 2')).toBeOnTheScreen();
    await rerender(table(0));
    expect(screen.getByText('Nothing here')).toBeOnTheScreen();
  });
});

describe('pages from a server', () => {
  type Call = { query: TableQuery; signal: AbortSignal; answer: (page: TablePage<Row>) => Promise<void>; fail: () => Promise<void> };
  function server() {
    const calls: Call[] = [];
    const load = (query: TableQuery, signal: AbortSignal) =>
      new Promise<TablePage<Row>>((resolve, reject) =>
        calls.push({
          query,
          signal,
          answer: (page) => act(async () => resolve(page)),
          fail: () => act(async () => reject(new Error('503'))),
        }),
      );
    // An inline function, new in every render, as people write it.
    const onRowPress = jest.fn();
    const table = (loadKey = '') => (
      <DataTable
        columns={columns}
        keyOf={(r) => r.id}
        pageSize={2}
        loadKey={loadKey}
        load={(q, s) => load(q, s)}
        onRowPress={onRowPress}
      />
    );
    return { calls, table, onRowPress };
  }
  const page = (total: number, ...ids: string[]) => ({ total, rows: ids.map((id) => row(id)) });

  test('a new function in every render does not load again', async () => {
    const { calls, table } = server();
    const { rerender } = await render(table());
    expect(screen.getAllByTestId('placeholder')).toHaveLength(2);
    await calls[0]!.answer(page(5, '1', '2'));
    await rerender(table());
    await rerender(table());
    expect(calls).toHaveLength(1);
  });

  test('the slow answer to an old question is ignored and its request cancelled', async () => {
    const { calls, table } = server();
    const { rerender } = await render(table('f'));
    await rerender(table('fern'));
    expect(calls[0]!.signal.aborted).toBe(true);
    await calls[1]!.answer(page(1, 'fern'));
    await calls[0]!.answer(page(9, 'fig', 'fir'));
    expect(names()).toEqual(['Row fern']);
    expect(screen.getByText('1–1 of 1')).toBeOnTheScreen();
  });

  test('a new filter starts at page one, with a single request', async () => {
    const { calls, table } = server();
    const { rerender } = await render(table('a'));
    await calls[0]!.answer(page(4, '1', '2'));
    await press('Next');
    expect(calls[1]!.query).toEqual({ page: 1, pageSize: 2, sort: null });
    await calls[1]!.answer(page(4, '3', '4'));
    await rerender(table('b'));
    expect(calls.slice(2).map((call) => call.query.page)).toEqual([0]);
  });

  test('old rows stay while the next page loads, but cannot be tapped', async () => {
    const { calls, table, onRowPress } = server();
    await render(table());
    await calls[0]!.answer(page(4, '1', '2'));
    await press('Next');
    expect(names()).toEqual(['Row 1', 'Row 2']);
    await fireEvent.press(screen.getByText('Row 1'));
    expect(onRowPress).not.toHaveBeenCalled();
    expect(screen.queryAllByTestId('placeholder')).toEqual([]);
    await calls[1]!.answer(page(4, '3', '4'));
    expect(names()).toEqual(['Row 3', 'Row 4']);
    await fireEvent.press(screen.getByText('Row 3'));
    expect(onRowPress).toHaveBeenCalledWith(row('3'));
  });

  test('if the page no longer exists it loads the last one that does', async () => {
    const { calls, table } = server();
    await render(table());
    await calls[0]!.answer(page(3, '1', '2'));
    await press('Next');
    await calls[1]!.answer(page(2));
    expect(calls[2]!.query.page).toBe(0);
    await calls[2]!.answer(page(2, '1', '2'));
    expect(names()).toEqual(['Row 1', 'Row 2']);
  });

  test('an error can be retried and stays on its page', async () => {
    const { calls, table } = server();
    await render(table());
    await calls[0]!.answer(page(4, '1', '2'));
    await press('Next');
    await calls[1]!.fail();
    expect(screen.getByRole('alert')).toHaveTextContent('Could not load this page');
    expect(names()).toEqual([]);
    expect(screen.queryByText(/of 4/)).toBeNull();
    await press('Try again');
    expect(calls[2]!.query.page).toBe(1);
    await calls[2]!.answer(page(4, '3', '4'));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(names()).toEqual(['Row 3', 'Row 4']);
  });

  test.each([
    ['throws before there is a promise', () => { throw new Error('no token'); }],
    ['is rejected without a reason', () => Promise.reject()],
  ])('shows the error of a load that %s', async (_name, load) => {
    await render(<DataTable columns={columns} keyOf={(r) => r.id} load={load} />);
    expect(screen.getByRole('alert')).toBeOnTheScreen();
  });

  test('cancels its request when it leaves the screen', async () => {
    const { calls, table } = server();
    const { unmount } = await render(table());
    await unmount();
    expect(calls[0]!.signal.aborted).toBe(true);
  });
});
