import { useEffect, useRef, useState, type ComponentRef, type Ref } from 'react';
import { Pressable, Text, TextInput, View, type TextInputProps } from 'react-native';
import { cx } from './cx';

type Field = ComponentRef<typeof TextInput>;

export type InputProps = Omit<TextInputProps, 'multiline' | 'secureTextEntry' | 'style'> & {
  label: string;
  type?: 'text' | 'password' | 'search' | 'multiline';
  hint?: string;
  /** Replaces the hint and is read out by the screen reader. */
  error?: string;
  /** For `type="search"`: called when typing pauses, at once on return and on clear. */
  onSearch?: (text: string) => void;
  searchDelay?: number;
  labels?: { show?: string; hide?: string; clear?: string };
  /** For margin and width. */
  className?: string;
  ref?: Ref<Field>;
};

export function Input({
  label,
  type = 'text',
  hint,
  error,
  value,
  defaultValue = '',
  onChangeText,
  onSubmitEditing,
  onSearch,
  searchDelay = 300,
  labels,
  className,
  ref,
  ...rest
}: InputProps) {
  const field = useRef<Field | null>(null);
  const [own, setOwn] = useState(defaultValue);
  const [visible, setVisible] = useState(false);
  const [focused, setFocused] = useState(false);
  const text = value ?? own;
  const search = useSearch(onSearch, searchDelay, text);

  function change(next: string) {
    setOwn(next);
    onChangeText?.(next);
    if (type === 'search') search.later(next);
  }

  function clear() {
    setOwn('');
    onChangeText?.('');
    search.now('');
    field.current?.focus();
  }

  const note = error || hint; // forms often say "no error" with an empty text
  const editable = rest.editable !== false;

  return (
    <View className={cx('gap-1.5', className)}>
      <Text className="text-sm font-medium text-ui-ink" onPress={() => field.current?.focus()}>
        {label}
      </Text>
      <View
        className={cx(
          'flex-row items-center rounded-xl border bg-ui-surface',
          error ? 'border-ui-danger' : focused ? 'border-ui-accent' : 'border-ui-line',
          !editable && 'opacity-50',
        )}
      >
        <TextInput
          accessibilityLabel={label}
          accessibilityHint={note}
          {...(type === 'password' && passwordProps)}
          {...(type === 'search' && searchProps)}
          {...rest}
          ref={(node) => {
            field.current = node;
            if (typeof ref === 'function') ref(node);
            else if (ref) ref.current = node;
          }}
          value={text}
          onChangeText={change}
          onSubmitEditing={(event) => {
            if (type === 'search') search.now(text);
            onSubmitEditing?.(event);
          }}
          onFocus={(event) => {
            setFocused(true);
            rest.onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            rest.onBlur?.(event);
          }}
          secureTextEntry={type === 'password' && !visible}
          multiline={type === 'multiline'}
          className={cx(
            'flex-1 px-4 text-base text-ui-ink outline-none placeholder:text-ui-soft',
            type === 'multiline' ? 'max-h-48 min-h-28 py-3 align-top' : 'min-h-12',
          )}
        />
        {type === 'password' && (
          <Side
            title={visible ? (labels?.hide ?? 'Hide') : (labels?.show ?? 'Show')}
            onPress={() => setVisible(!visible)}
          />
        )}
        {type === 'search' && text !== '' && editable && (
          <Side title={labels?.clear ?? 'Clear'} onPress={clear} />
        )}
      </View>
      <View className="flex-row justify-between gap-3">
        <Text
          accessibilityRole={error ? 'alert' : undefined}
          accessibilityLiveRegion="polite"
          className={cx('flex-1 text-sm', error ? 'text-ui-danger' : 'text-ui-soft')}
        >
          {note}
        </Text>
        {type === 'multiline' && rest.maxLength !== undefined && (
          <Text className="text-sm text-ui-soft">{`${text.length} / ${rest.maxLength}`}</Text>
        )}
      </View>
    </View>
  );
}

const passwordProps: TextInputProps = {
  autoCapitalize: 'none',
  autoCorrect: false,
  autoComplete: 'current-password',
};
const searchProps: TextInputProps = {
  autoCapitalize: 'none',
  autoCorrect: false,
  inputMode: 'search',
  returnKeyType: 'search',
};

function Side({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="min-h-11 justify-center px-4 active:opacity-70"
    >
      <Text className="text-sm font-semibold text-ui-accent">{title}</Text>
    </Pressable>
  );
}

/** Calls the newest `onSearch`, never twice with the same text and never after unmounting. */
function useSearch(onSearch: InputProps['onSearch'], delay: number, initial: string) {
  const latest = useRef(onSearch);
  const done = useRef(initial);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    latest.current = onSearch;
  });
  useEffect(() => () => clearTimeout(timer.current), []);

  const now = (text: string) => {
    clearTimeout(timer.current);
    if (text === done.current) return;
    done.current = text;
    latest.current?.(text);
  };
  const later = (text: string) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => now(text), delay);
  };
  return { now, later };
}
