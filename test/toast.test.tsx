import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, AppState } from 'react-native';
import { createToasts, ToastHost } from '../src';

beforeEach(() => jest.useFakeTimers());

const titles = (toasts: ReturnType<typeof createToasts>) => toasts.getVisible().map((toast) => toast.title);
const wait = (ms: number) => jest.advanceTimersByTime(ms);

describe('queue', () => {
  test('a waiting toast gets its full time, counted from when it appears', () => {
    const toasts = createToasts({ limit: 1 });
    toasts.show({ title: 'first' });
    toasts.show({ title: 'second' });
    wait(3999);
    expect(titles(toasts)).toEqual(['first']);
    wait(1);
    expect(titles(toasts)).toEqual(['second']);
    wait(3999);
    expect(titles(toasts)).toEqual(['second']);
    wait(1);
    expect(titles(toasts)).toEqual([]);
  });

  test('a pause keeps the rest of the time, and two reasons need two ends', () => {
    const toasts = createToasts();
    toasts.show({ title: 'a' });
    wait(3000);
    toasts.pause('finger');
    toasts.pause('background');
    wait(60_000);
    toasts.resume('finger');
    wait(60_000);
    expect(titles(toasts)).toEqual(['a']);
    toasts.resume('background');
    wait(999);
    expect(titles(toasts)).toEqual(['a']);
    wait(1);
    expect(titles(toasts)).toEqual([]);
  });

  test('a toast shown during a pause waits as well', () => {
    const toasts = createToasts();
    toasts.pause('background');
    toasts.show({ title: 'from a push' });
    wait(60_000);
    expect(titles(toasts)).toEqual(['from a push']);
    toasts.resume('background');
    wait(4000);
    expect(titles(toasts)).toEqual([]);
  });

  test('the same id replaces in place and starts the time again', () => {
    const toasts = createToasts();
    toasts.show({ id: 'net', title: 'Offline' });
    toasts.show({ title: 'other' });
    wait(3000);
    toasts.show({ id: 'net', title: 'Online' });
    expect(titles(toasts)).toEqual(['Online', 'other']);
    wait(1000);
    expect(titles(toasts)).toEqual(['Online']);
    wait(3000);
    expect(titles(toasts)).toEqual([]);
  });

  test('a toast that follows a promise stays as long as the work takes', async () => {
    const toasts = createToasts();
    let finish = () => {};
    const work = new Promise<void>((resolve) => (finish = resolve));
    const done = toasts.follow(work, { loading: 'Exporting', success: 'Exported', error: 'Failed' });
    wait(3_600_000);
    expect(titles(toasts)).toEqual(['Exporting']);
    finish();
    await done;
    wait(4000);
    expect(titles(toasts)).toEqual([]);
  });

  test('follows a promise and hands its error on', async () => {
    const toasts = createToasts();
    const texts = { loading: 'Saving', success: (n: number) => `Saved ${n}`, error: 'Failed' };
    const good = toasts.follow(Promise.resolve(3), texts);
    wait(0);
    expect(titles(toasts)).toEqual(['Saving']);
    expect(await good).toBe(3);
    expect(titles(toasts)).toEqual(['Saved 3']);

    const bad = toasts.follow(Promise.reject(new Error('503')), texts);
    await expect(bad).rejects.toThrow('503');
    expect(toasts.getVisible()[1]).toMatchObject({ title: 'Failed', kind: 'error' });
  });

  test('subscribers get a new list only when something changed', () => {
    const toasts = createToasts();
    const listener = jest.fn();
    toasts.subscribe(listener);
    toasts.dismiss('unknown');
    expect(listener).not.toHaveBeenCalled();
    expect(toasts.getVisible()).toBe(toasts.getVisible());
  });
});

describe('on screen', () => {
  const show = async (toasts: ReturnType<typeof createToasts>, options: Parameters<typeof toasts.show>[0]) =>
    act(async () => void toasts.show(options));

  test('the action closes the toast and runs once', async () => {
    const toasts = createToasts();
    const undo = jest.fn();
    await render(<ToastHost toasts={toasts} />);
    await show(toasts, { title: 'Deleted', action: { label: 'Undo', onPress: undo } });
    await fireEvent.press(screen.getByRole('button', { name: 'Undo' }));
    expect(undo).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Deleted')).toBeNull();
  });

  test('with a screen reader a toast with a button stays, others leave', async () => {
    jest.mocked(AccessibilityInfo.isScreenReaderEnabled).mockResolvedValue(true);
    const toasts = createToasts();
    await render(<ToastHost toasts={toasts} />);
    await show(toasts, { title: 'Deleted', action: { label: 'Undo', onPress() {} } });
    await show(toasts, { title: 'Copied' });
    await act(async () => wait(60_000));
    expect(titles(toasts)).toEqual(['Deleted']);
  });

  test('time stands still while a finger is on a toast, also if the system takes the touch away', async () => {
    const toasts = createToasts();
    await render(<ToastHost toasts={toasts} />);
    await show(toasts, { title: 'Read me' });
    const touch = (event: string) => fireEvent(screen.getByText('Read me'), event, {});
    for (const end of ['touchEnd', 'touchCancel']) {
      await touch('touchStart');
      await act(async () => wait(60_000));
      expect(screen.getByText('Read me')).toBeOnTheScreen();
      await touch(end);
      await act(async () => wait(1000));
    }
    await act(async () => wait(2000));
    expect(screen.queryByText('Read me')).toBeNull();
  });

  test('a toast that is closed under the finger does not stop the others for ever', async () => {
    const toasts = createToasts();
    await render(<ToastHost toasts={toasts} />);
    await show(toasts, { id: 'a', title: 'First' });
    await show(toasts, { title: 'Second' });
    await fireEvent(screen.getByText('First'), 'touchStart', {});
    await act(async () => toasts.dismiss('a'));
    await act(async () => wait(4000));
    expect(titles(toasts)).toEqual([]);
  });

  test('time stands still in the background', async () => {
    const listen = jest.spyOn(AppState, 'addEventListener');
    const toasts = createToasts();
    await render(<ToastHost toasts={toasts} />);
    const change = listen.mock.calls.find(([event]) => event === 'change')![1] as (state: string) => void;
    await show(toasts, { title: 'Sent' });
    await act(async () => change('background'));
    await act(async () => wait(60_000));
    expect(screen.getByText('Sent')).toBeOnTheScreen();
    await act(async () => change('active'));
    await act(async () => wait(4000));
    expect(screen.queryByText('Sent')).toBeNull();
  });

  test('iOS reads every toast aloud once', async () => {
    const announce = jest
      .spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions')
      .mockImplementation(() => {});
    const toasts = createToasts();
    await render(<ToastHost toasts={toasts} />);
    await show(toasts, { title: 'One', message: 'More' });
    await show(toasts, { title: 'Two' });
    expect(announce.mock.calls.map(([text]) => text)).toEqual(['One. More', 'Two']);
  });
});
