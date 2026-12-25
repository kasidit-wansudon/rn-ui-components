import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { Input } from '../src';

describe('search', () => {
  beforeEach(() => jest.useFakeTimers());

  async function searchField() {
    const onSearch = jest.fn();
    const view = await render(<Input label="Search" type="search" onSearch={onSearch} />);
    const type = (text: string) => fireEvent.changeText(screen.getByLabelText('Search'), text);
    const wait = (ms: number) => act(async () => void jest.advanceTimersByTime(ms));
    return { onSearch, type, wait, ...view };
  }

  test('waits for a pause in typing', async () => {
    const { onSearch, type, wait } = await searchField();
    await type('f');
    await wait(299);
    await type('fe');
    await wait(299);
    expect(onSearch).not.toHaveBeenCalled();
    await wait(1);
    expect(onSearch.mock.calls).toEqual([['fe']]);
  });

  test('return searches at once, and the timer does not search again', async () => {
    const { onSearch, type, wait } = await searchField();
    await type('fern');
    await fireEvent(screen.getByLabelText('Search'), 'submitEditing', {});
    expect(onSearch.mock.calls).toEqual([['fern']]);
    await wait(1000);
    expect(onSearch).toHaveBeenCalledTimes(1);
  });

  test('typing something and taking it back searches nothing', async () => {
    const { onSearch, type, wait } = await searchField();
    await type('x');
    await type('');
    await wait(1000);
    expect(onSearch).not.toHaveBeenCalled();
  });

  test('clear empties the field and the result at once', async () => {
    const { onSearch, type } = await searchField();
    await type('fern');
    await fireEvent(screen.getByLabelText('Search'), 'submitEditing', {});
    await fireEvent.press(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.getByLabelText('Search')).toHaveDisplayValue('');
    expect(onSearch.mock.calls).toEqual([['fern'], ['']]);
    expect(screen.queryByRole('button', { name: 'Clear' })).toBeNull();
  });

  test('calls nobody after it is gone', async () => {
    const { onSearch, type, unmount } = await searchField();
    await type('fern');
    await unmount();
    jest.advanceTimersByTime(1000);
    expect(onSearch).not.toHaveBeenCalled();
  });
});

test('a parent can own the text and change it', async () => {
  function Upper() {
    const [text, setText] = useState('');
    return <Input label="Code" value={text} onChangeText={(next) => setText(next.toUpperCase())} />;
  }
  await render(<Upper />);
  await fireEvent.changeText(screen.getByLabelText('Code'), 'ab');
  expect(screen.getByLabelText('Code')).toHaveDisplayValue('AB');
});

test('a password is hidden until somebody wants to see it', async () => {
  await render(<Input label="Password" type="password" />);
  const field = () => screen.getByLabelText('Password');
  expect(field()).toHaveProp('secureTextEntry', true);
  expect(field()).toHaveProp('autoCapitalize', 'none');
  await fireEvent.press(screen.getByRole('button', { name: 'Show' }));
  expect(field()).toHaveProp('secureTextEntry', false);
  await fireEvent.press(screen.getByRole('button', { name: 'Hide' }));
  expect(field()).toHaveProp('secureTextEntry', true);
});

test('an error replaces the hint and is an alert', async () => {
  const { rerender } = await render(<Input label="Name" hint="As in the passport" />);
  expect(screen.queryByRole('alert')).toBeNull();
  await rerender(<Input label="Name" hint="As in the passport" error="Required" />);
  expect(screen.getByRole('alert')).toHaveTextContent('Required');
  expect(screen.queryByText('As in the passport')).toBeNull();
  expect(screen.getByLabelText('Name')).toHaveProp('accessibilityHint', 'Required');
  // Form libraries say "no error" with an empty text.
  await rerender(<Input label="Name" hint="As in the passport" error="" />);
  expect(screen.getByText('As in the passport')).toBeOnTheScreen();
  expect(screen.queryByRole('alert')).toBeNull();
});

test('counts the characters of a long text', async () => {
  await render(<Input label="Note" type="multiline" maxLength={10} defaultValue="abc" />);
  expect(screen.getByText('3 / 10')).toBeOnTheScreen();
  await fireEvent.changeText(screen.getByLabelText('Note'), 'abcde');
  expect(screen.getByText('5 / 10')).toBeOnTheScreen();
});
