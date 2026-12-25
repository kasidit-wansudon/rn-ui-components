import type { ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Button } from './button';
import { cx } from './cx';
import { useTable, type Sort, type TableSource } from './use-table';

export type Column<Row> = {
  key: string;
  title: string;
  /** Smallest width in points. Space that is left over is shared in proportion. Default 120. */
  width?: number;
  numeric?: boolean;
  sortable?: boolean;
  /** What to sort by and, without `render`, what to show. Default: `row[key]`. */
  value?: (row: Row) => unknown;
  render?: (row: Row) => ReactNode;
};

const english = {
  previous: 'Previous',
  next: 'Next',
  retry: 'Try again',
  empty: 'Nothing here',
  failed: 'Could not load this page',
  range: (from: number, to: number, total: number) => `${from}–${to} of ${total}`,
  sorted: (title: string, order: 'none' | 'ascending' | 'descending') =>
    order === 'none' ? `${title}, not sorted` : `${title}, sorted ${order}`,
};

export type DataTableProps<Row> = TableSource<Row> & {
  columns: ReadonlyArray<Column<Row>>;
  keyOf: (row: Row) => string;
  pageSize?: number;
  initialSort?: Sort;
  onRowPress?: (row: Row) => void;
  labels?: Partial<typeof english>;
  /** For margin and width. */
  className?: string;
};

export function DataTable<Row>({
  columns,
  keyOf,
  pageSize = 10,
  initialSort,
  onRowPress,
  className,
  ...props
}: DataTableProps<Row>) {
  const labels = { ...english, ...props.labels };
  const valueOf = (row: Row, key: string) => {
    const column = columns.find((candidate) => candidate.key === key);
    return column?.value ? column.value(row) : (row as Record<string, unknown>)[key];
  };
  const { labels: _, ...source } = props;
  const table = useTable<Row>({ ...(source as TableSource<Row>), pageSize, initialSort, valueOf });
  const { rows, status, total, page, pageCount, sort } = table;
  const first = status === 'loading' && rows.length === 0;
  const from = page * pageSize;

  return (
    <View className={cx('overflow-hidden rounded-xl border border-ui-line bg-ui-surface', className)}>
      <ScrollView horizontal contentContainerStyle={{ flexGrow: 1 }}>
        {/* An explicit width: otherwise the longest text decides, and the table scrolls without need. */}
        <View style={{ width: columns.reduce((sum, column) => sum + widthOf(column).minWidth, 0), flexGrow: 1 }}>
          <View className="flex-row border-b border-ui-line bg-ui-sunken">
            {columns.map((column) => {
              const order = sort?.key !== column.key ? 'none' : sort.descending ? 'descending' : 'ascending';
              const title = (
                <View className="max-w-full flex-row gap-1">
                  <Text numberOfLines={1} className="shrink text-sm font-semibold text-ui-ink">
                    {column.title}
                  </Text>
                  {order !== 'none' && (
                    <Text className="text-sm font-semibold text-ui-accent">{order === 'ascending' ? '↑' : '↓'}</Text>
                  )}
                </View>
              );
              return column.sortable ? (
                <Pressable
                  key={column.key}
                  accessibilityRole="button"
                  accessibilityLabel={labels.sorted(column.title, order)}
                  onPress={() => table.toggleSort(column.key)}
                  className={cx('min-h-11 justify-center px-3 active:opacity-70', column.numeric && 'items-end')}
                  style={widthOf(column)}
                >
                  {title}
                </Pressable>
              ) : (
                <View
                  key={column.key}
                  className={cx('min-h-11 justify-center px-3', column.numeric && 'items-end')}
                  style={widthOf(column)}
                >
                  {title}
                </View>
              );
            })}
          </View>

          {first
            ? Array.from({ length: pageSize }, (_unused, index) => (
                <View key={index} testID="placeholder" className="min-h-12 flex-row border-b border-ui-line">
                  {columns.map((column) => (
                    <View key={column.key} className="justify-center px-3" style={widthOf(column)}>
                      <View className="h-3 w-2/3 rounded bg-ui-sunken" />
                    </View>
                  ))}
                </View>
              ))
            : // While the next page loads the old one stays and is dimmed, so nothing jumps.
              status !== 'error' &&
              rows.map((row) => (
                <Pressable
                  key={keyOf(row)}
                  testID="row"
                  accessibilityRole={onRowPress ? 'button' : undefined}
                  disabled={!onRowPress || status === 'loading'}
                  onPress={() => onRowPress?.(row)}
                  className={cx(
                    'min-h-12 flex-row items-center border-b border-ui-line',
                    onRowPress && 'active:bg-ui-sunken',
                    status === 'loading' && 'opacity-40',
                  )}
                >
                  {columns.map((column) => (
                    <View
                      key={column.key}
                      className={cx('justify-center px-3 py-2', column.numeric && 'items-end')}
                      style={widthOf(column)}
                    >
                      {column.render ? (
                        column.render(row)
                      ) : (
                        <Text className={cx('text-base text-ui-ink', column.numeric && 'tabular-nums')}>
                          {String(valueOf(row, column.key) ?? '')}
                        </Text>
                      )}
                    </View>
                  ))}
                </Pressable>
              ))}
        </View>
      </ScrollView>

      {status === 'error' && (
        <View className="items-center gap-3 px-4 py-8">
          <Text accessibilityRole="alert" className="text-base text-ui-danger">
            {labels.failed}
          </Text>
          <Button title={labels.retry} variant="outline" size="sm" onPress={table.retry} />
        </View>
      )}
      {status === 'ready' && total === 0 && (
        <Text className="px-4 py-8 text-center text-base text-ui-soft">{labels.empty}</Text>
      )}

      <View className="flex-row items-center justify-between gap-2 px-1 py-1.5">
        <Text accessibilityLiveRegion="polite" className="px-2 text-sm tabular-nums text-ui-soft">
          {total === 0 || status === 'error' ? '' : labels.range(from + 1, Math.min(from + pageSize, total), total)}
        </Text>
        <View className="flex-row">
          <Button
            title={labels.previous}
            variant="ghost"
            size="sm"
            disabled={page === 0}
            onPress={() => table.setPage(page - 1)}
          />
          <Button
            title={labels.next}
            variant="ghost"
            size="sm"
            disabled={page >= pageCount - 1}
            onPress={() => table.setPage(page + 1)}
          />
        </View>
      </View>
    </View>
  );
}

const widthOf = ({ width = 120 }: { width?: number }) => ({ flexBasis: width, minWidth: width, flexGrow: width });
