import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Button } from '../src';

const button = () => screen.getByRole('button');

function deferred() {
  let resolve = () => {};
  let reject = (_: Error) => {};
  const promise = new Promise<void>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

test('two taps in the same frame start the work once', async () => {
  const work = deferred();
  const onPress = jest.fn(() => work.promise);
  await render(<Button title="Pay" onPress={onPress} />);
  await act(async () => {
    // Both before the next render, like a nervous thumb.
    const press = button().props.onClick ?? button().props.onPress;
    press({ persist() {}, nativeEvent: {} });
    press({ persist() {}, nativeEvent: {} });
  });
  expect(onPress).toHaveBeenCalledTimes(1);
  expect(button()).toBeBusy();
  expect(button()).toBeDisabled();

  await act(async () => work.resolve());
  expect(button()).not.toBeBusy();
  await fireEvent.press(button());
  expect(onPress).toHaveBeenCalledTimes(2);
});

test('works again after a failure, and passes the error on', async () => {
  // A rejection that nobody handles fails the whole run in Jest, so it is picked up on its way out.
  const outgoing: Array<Promise<unknown>> = [];
  const original = Promise.prototype.finally;
  jest.spyOn(Promise.prototype, 'finally').mockImplementation(function (this: Promise<unknown>, done) {
    const result = original.call(this, done);
    outgoing.push(result.then(() => 'fine', (error: Error) => error.message));
    return result;
  });
  const work = deferred();
  await render(<Button title="Pay" onPress={() => work.promise} />);
  await fireEvent.press(button());
  expect(button()).toBeBusy();
  await act(async () => work.reject(new Error('declined')));
  expect(button()).toBeEnabled();
  expect(await Promise.all(outgoing)).toContain('declined');
});

test('may disappear while it works', async () => {
  const complain = jest.spyOn(console, 'error').mockImplementation(() => {});
  const work = deferred();
  const { unmount } = await render(<Button title="Next" onPress={() => work.promise} />);
  await fireEvent.press(button());
  await unmount();
  await act(async () => work.resolve());
  expect(complain).not.toHaveBeenCalled();
});

test('the title stays readable for a screen reader while loading', async () => {
  await render(<Button title="Save" loading onPress={() => {}} />);
  expect(screen.getByRole('button', { name: 'Save', busy: true, disabled: true })).toBeOnTheScreen();
});

test('an ordinary onPress does not make it busy', async () => {
  await render(<Button title="Open" onPress={() => 'value'} />);
  await fireEvent.press(button());
  expect(button()).not.toBeBusy();
});
