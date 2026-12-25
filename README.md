# rn-ui-components

Four React Native components styled with [NativeWind](https://www.nativewind.dev) (Tailwind CSS):
**Button**, **Input**, **DataTable** and **toasts**.

There are few of them on purpose. A card or a badge is a `View` with three classes. These four are the
ones that are easy to draw and easy to get wrong:

- **Button**: two quick taps pay once. Return a promise from `onPress` and the button is busy until it
  settles, without changing its width.
- **Input**: text, password with show and hide, search that waits for a pause in typing, multiline with a
  counter. Label, hint and error belong to the field for a screen reader too.
- **DataTable**: sorting and paging, on the phone or on your server. A slow answer to an old question never
  replaces a newer one, the last page may disappear, old rows stay visible while the next page loads.
- **Toasts**: a queue you can call from anywhere, not only from components. Time stands still while a finger
  is on the toast or the app is in the background; with a screen reader, a toast with an "Undo" stays.

Light and dark colours follow the system.

## Look at it

```bash
git clone https://github.com/kasidit-wansudon/rn-ui-components.git
cd rn-ui-components
npm install
npm run example
```

That opens the example in the browser through Expo and React Native Web. `npm run ios -w example` and
`npm run android -w example` start the same app in Expo Go. The code is in [`example/App.tsx`](example/App.tsx).

## Install

The package is not on npm. Metro compiles its TypeScript source together with your app, which NativeWind
needs anyway. You need an app with NativeWind 4 [set up](https://www.nativewind.dev/docs/getting-started/installation).

```bash
npx expo install react-native-reanimated react-native-worklets react-native-safe-area-context
npm install github:kasidit-wansudon/rn-ui-components
```

In this order: Expo picks the versions that fit your React Native, npm alone would take the newest.

```js
// tailwind.config.js
module.exports = {
  content: ['./app/**/*.tsx', './node_modules/rn-ui-components/src/**/*.tsx'],
  presets: [require('nativewind/preset'), require('rn-ui-components/tailwind-preset')],
};
```

## Use

```tsx
import { Button, createToasts, DataTable, Input, ToastHost } from 'rn-ui-components';

export const toasts = createToasts(); // one for the app; import it wherever you need it

export default function App() {
  return (
    <SafeAreaProvider>
      <Orders />
      <ToastHost toasts={toasts} />
    </SafeAreaProvider>
  );
}

function Orders() {
  const [search, setSearch] = useState('');
  return (
    <>
      <Input label="Search" type="search" onSearch={setSearch} />
      <DataTable<Order>
        columns={[
          { key: 'number', title: 'Order', sortable: true },
          { key: 'total', title: 'Total', numeric: true, sortable: true },
        ]}
        keyOf={(order) => order.id}
        loadKey={search} // a new value starts again at page one
        load={({ page, pageSize, sort }, signal) => api.orders({ search, page, pageSize, sort, signal })}
      />
      <Button
        title="Export"
        onPress={() =>
          toasts
            .follow(api.exportOrders(), {
              loading: 'Exporting…',
              success: 'The file is in your mailbox',
              error: 'Export failed',
            })
            .catch(() => {}) // the toast has already said it
        }
      />
    </>
  );
}
```

`load` returns `{ rows, total }`. If all rows are on the phone, pass `rows` instead of `load`.

| | Props |
|---|---|
| `Button` | `title`, `onPress`, `variant` (primary, secondary, outline, ghost, danger), `size` (sm, md, lg), `icon`, `loading`, and those of `Pressable` |
| `Input` | `label`, `type` (text, password, search, multiline), `hint`, `error`, `onSearch`, `searchDelay`, `labels`, and those of `TextInput` |
| `DataTable` | `columns`, `keyOf`, `rows` or `load` and `loadKey`, `pageSize`, `initialSort`, `onRowPress`, `labels` |
| `createToasts({ limit })` | `show({ title, message, kind, action, duration, id })`, `dismiss(id)`, `follow(promise, texts)`, `pause(reason)`, `resume(reason)` |

All words on screen are English and can be replaced through `labels`. `useTable` has the logic of the table
without its looks, for a list of cards for example.

### Colours

The preset defines ten colours as CSS variables, `ui-accent` to `ui-surface`. Set your own after the Tailwind
directives in `global.css`, as channels:

```css
:root { --ui-accent: 30 64 175; }
@media (prefers-color-scheme: dark) { :root { --ui-accent: 147 197 253; } }
```

`className` on a component is meant for margin, width and alignment. If it contradicts a class of the
component, the order in the generated CSS decides, not yours.

## Limits

- Looked at in Chrome through React Native Web; tested with Jest as an iOS app. The example bundles for iOS
  and Android, but nobody has opened it on a phone yet.
- NativeWind 4 with Tailwind 3. NativeWind 5 with Tailwind 4 works differently and is not supported.
- The table renders its rows directly. That is right for pages of 10 to 50 rows, not for 1000 at once.
- No dark mode switch of its own: it follows the system.

## Tests

```bash
npm test
npm run typecheck
```

Besides the behaviour above, the tests check that every Tailwind class in the source really exists and that
all text colours reach a contrast of 4.5:1 in both schemes.

MIT licensed, see [LICENSE](LICENSE).
