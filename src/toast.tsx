import { useContext, useEffect, useRef, useSyncExternalStore } from 'react';
import { AccessibilityInfo, AppState, Platform, Pressable, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOut, LinearTransition } from 'react-native-reanimated';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { cx } from './cx';
import type { Toast, Toasts } from './toast-queue';

export type ToastHostProps = {
  toasts: Toasts;
  labels?: { close?: string };
};

/** Shows the toasts. Render it once, as the last child of the app, inside a `SafeAreaProvider`. */
export function ToastHost({ toasts, labels }: ToastHostProps) {
  const visible = useSyncExternalStore(toasts.subscribe, toasts.getVisible);
  const insets = useContext(SafeAreaInsetsContext);

  useEffect(() => {
    // Timers may go on in the background, and the message would be gone unread.
    const state = AppState.addEventListener('change', (next) =>
      next === 'active' ? toasts.resume('background') : toasts.pause('background'),
    );
    const reader = AccessibilityInfo.addEventListener('screenReaderChanged', toasts.setKeepActions);
    AccessibilityInfo.isScreenReaderEnabled().then(toasts.setKeepActions, () => {});
    return () => {
      state.remove();
      reader.remove();
      toasts.resume('background');
    };
  }, [toasts]);

  useAnnouncements(visible);

  return (
    <View
      // Between the toasts the app below stays usable.
      pointerEvents="box-none"
      className="absolute inset-x-0 bottom-0 items-center gap-2 px-4"
      style={{ paddingBottom: 16 + (insets?.bottom ?? 0) }}
    >
      {visible.map((toast) => (
        <Animated.View
          key={toast.id}
          entering={FadeInDown.duration(180)}
          exiting={FadeOut.duration(120)}
          layout={LinearTransition.duration(180)}
          style={{ width: '100%', maxWidth: 480 }}
        >
          <Card toast={toast} toasts={toasts} closeLabel={labels?.close ?? 'Close'} />
        </Animated.View>
      ))}
    </View>
  );
}

const edge = { info: 'bg-ui-soft', success: 'bg-ui-accent', error: 'bg-ui-danger' };

function Card({ toast, toasts, closeLabel }: { toast: Toast; toasts: Toasts; closeLabel: string }) {
  const { id, title, message, kind, action } = toast;
  // A finger (or the mouse) on the toast means that somebody is still reading.
  const hold = () => toasts.pause(id);
  const release = () => toasts.resume(id);
  useEffect(() => () => toasts.resume(id), [toasts, id]);

  return (
    <View
      accessibilityRole={kind === 'error' ? 'alert' : undefined}
      accessibilityLiveRegion={kind === 'error' ? 'assertive' : 'polite'}
      onTouchStart={hold}
      onTouchEnd={release}
      onTouchCancel={release}
      onPointerEnter={hold}
      onPointerLeave={release}
      className="flex-row items-stretch overflow-hidden rounded-xl border border-ui-line bg-ui-surface shadow-lg"
    >
      <View className={cx('w-1.5', edge[kind])} />
      <View className="flex-1 justify-center gap-0.5 px-4 py-3">
        <Text className="text-base font-semibold text-ui-ink">{title}</Text>
        {message ? <Text className="text-sm text-ui-soft">{message}</Text> : null}
      </View>
      {action && (
        <Corner
          title={action.label}
          strong
          onPress={() => {
            toasts.dismiss(id);
            action.onPress();
          }}
        />
      )}
      <Corner title={closeLabel} onPress={() => toasts.dismiss(id)} />
    </View>
  );
}

function Corner({ title, strong, onPress }: { title: string; strong?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="min-h-11 justify-center px-3 active:opacity-70"
    >
      <Text className={cx('text-sm', strong ? 'font-semibold text-ui-accent' : 'text-ui-soft')}>{title}</Text>
    </Pressable>
  );
}

/** Live regions are read out on Android and on the web. iOS has none and wants to be told. */
function useAnnouncements(visible: readonly Toast[]) {
  const spoken = useRef<readonly Toast[]>([]);
  useEffect(() => {
    if (Platform.OS === 'ios') {
      for (const toast of visible) {
        if (spoken.current.includes(toast)) continue;
        const text = toast.message ? `${toast.title}. ${toast.message}` : toast.title;
        // Queued: two toasts at once would otherwise cut each other off.
        AccessibilityInfo.announceForAccessibilityWithOptions(text, { queue: true });
      }
    }
    spoken.current = visible;
  }, [visible]);
}
