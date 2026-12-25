import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Button, createToasts, DataTable, Input, ToastHost, type Column } from '../src';
import { loadPlants, savePlant, type Plant } from './plants';

const toasts = createToasts();

const columns: Column<Plant>[] = [
  { key: 'name', title: 'Plant', width: 128, sortable: true },
  { key: 'family', title: 'Family', width: 130, sortable: true },
  {
    key: 'height',
    title: 'Height',
    width: 98,
    numeric: true,
    sortable: true,
    value: (plant) => plant.height && `${plant.height} cm`,
  },
];

export function App() {
  return (
    <SafeAreaProvider>
      <SafeAreaView className="flex-1 bg-ui-page">
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ alignItems: 'center' }}>
          <View className="w-full max-w-3xl gap-8 px-4 py-8">
            <Catalogue />
            <NewPlant />
          </View>
        </ScrollView>
        <ToastHost toasts={toasts} />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

function Catalogue() {
  const [search, setSearch] = useState('');
  const [online, setOnline] = useState(true);
  return (
    <View className="gap-3">
      <Text accessibilityRole="header" className="text-2xl font-bold text-ui-ink">
        Plant catalogue
      </Text>
      <Input label="Search" type="search" placeholder="Name or family" onSearch={setSearch} />
      <DataTable
        columns={columns}
        keyOf={(plant) => plant.id}
        pageSize={6}
        loadKey={`${search}|${online}`}
        load={(query, signal) => loadPlants({ ...query, search, online }, signal)}
        onRowPress={(plant) => toasts.show({ id: plant.id, title: plant.name, message: plant.family })}
        labels={{ empty: 'No plant matches' }}
      />
      <Button
        title={online ? 'Pull the plug' : 'Plug in again'}
        variant="ghost"
        size="sm"
        className="self-start"
        onPress={() => setOnline(!online)}
      />
    </View>
  );
}

function NewPlant() {
  const [name, setName] = useState('');
  const [error, setError] = useState<string>();

  async function save() {
    if (!name.trim()) return setError('A plant needs a name');
    await toasts
      .follow(savePlant(name), {
        loading: 'Saving…',
        success: `${name} is saved`,
        error: 'Could not save. Try a name without numbers',
      })
      .then(() => setName(''), () => {});
  }

  return (
    <View className="gap-3">
      <Text accessibilityRole="header" className="text-2xl font-bold text-ui-ink">
        New plant
      </Text>
      <Input
        label="Name"
        value={name}
        error={error}
        hint="Names with a number are refused, to show an error"
        onChangeText={(text) => {
          setName(text);
          setError(undefined);
        }}
      />
      <Input label="Care instructions" type="multiline" maxLength={200} placeholder="Light, water, soil" />
      <Input label="Password of the greenhouse" type="password" autoComplete="off" />
      <View className="flex-row flex-wrap gap-3">
        <Button title="Save" onPress={save} />
        <Button
          title="Delete draft"
          variant="danger"
          onPress={() => {
            const draft = name;
            setName('');
            toasts.show({
              title: 'Draft deleted',
              action: { label: 'Undo', onPress: () => setName(draft) },
            });
          }}
        />
        <Button title="Outline" variant="outline" onPress={() => toasts.show({ title: 'Only a button' })} />
        <Button title="Secondary" variant="secondary" disabled />
      </View>
    </View>
  );
}
