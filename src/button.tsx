import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Platform, Pressable, Text, View, type PressableProps } from 'react-native';
import { cx } from './cx';

export type ButtonProps = Omit<PressableProps, 'children' | 'onPress' | 'style'> & {
  title: string;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  /** Shown before the title. */
  icon?: ReactNode;
  /** Only needed if the work is not in the promise that `onPress` returns. */
  loading?: boolean;
  /** Return a promise and the button is busy until it settles. A second tap meanwhile does nothing. */
  onPress?: () => unknown;
  /** For margin, width and alignment. */
  className?: string;
};

const box = {
  primary: 'bg-ui-accent',
  secondary: 'bg-ui-sunken',
  outline: 'border border-ui-line bg-ui-surface',
  ghost: '',
  danger: 'bg-ui-danger',
};
const label = {
  primary: 'text-ui-on-accent',
  secondary: 'text-ui-ink',
  outline: 'text-ui-ink',
  ghost: 'text-ui-accent',
  danger: 'text-ui-on-danger',
};
// The smallest one is 44 high as well: that is the size of a fingertip, not a matter of style.
const space = { sm: 'min-h-11 px-3', md: 'min-h-12 px-5', lg: 'min-h-14 px-7' };
const type = { sm: 'text-sm', md: 'text-base', lg: 'text-lg' };

// NativeWind turns the text colour into the `color` prop on iOS and Android, but not on the web.
const spinnerColor = Platform.OS === 'web' ? { color: 'currentColor' } : {};

export function Button({
  title,
  variant = 'primary',
  size = 'md',
  icon,
  loading = false,
  disabled,
  onPress,
  className,
  ...rest
}: ButtonProps) {
  const [working, setWorking] = useState(false);
  // State arrives with the next render. Two taps within one frame both still see the old one.
  const locked = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const busy = loading || working;

  function press() {
    if (busy || locked.current) return;
    const result = onPress?.();
    if (typeof (result as PromiseLike<unknown> | undefined)?.then !== 'function') return;
    locked.current = true;
    setWorking(true);
    const release = () => {
      locked.current = false;
      if (mounted.current) setWorking(false);
    };
    // Not caught here: an error in `onPress` stays as visible as without this component.
    void Promise.resolve(result).finally(release);
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      {...rest}
      accessibilityState={{ ...rest.accessibilityState, disabled: !!disabled || busy, busy }}
      disabled={!!disabled || busy}
      onPress={press}
      className={cx(
        'flex-row items-center justify-center gap-2 rounded-xl active:opacity-70',
        box[variant],
        space[size],
        disabled && 'opacity-40',
        className,
      )}
    >
      {/* Hidden, not removed: otherwise the button would change its width while loading. */}
      <View className={cx('flex-row items-center gap-2', busy && 'opacity-0')}>
        {icon}
        <Text className={cx('font-semibold', type[size], label[variant])}>{title}</Text>
      </View>
      {busy && (
        <View className="absolute inset-0 items-center justify-center">
          <ActivityIndicator className={label[variant]} {...spinnerColor} />
        </View>
      )}
    </Pressable>
  );
}
