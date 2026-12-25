export type ToastOptions = {
  title: string;
  message?: string;
  kind?: 'info' | 'success' | 'error';
  action?: { label: string; onPress: () => void };
  /** Milliseconds on screen; `Infinity` keeps it until somebody closes it. */
  duration?: number;
  /** Showing the same id again replaces the toast instead of adding one. */
  id?: string;
};
export type Toast = ToastOptions & { id: string; kind: NonNullable<ToastOptions['kind']> };

type Clock = { left: number; startedAt: number; timer: ReturnType<typeof setTimeout> | undefined };

/**
 * Which toasts are on screen and for how long. Knows nothing about React, so that it can be called
 * from anywhere: an API client, a store, a push handler.
 */
export function createToasts({ limit = 3 } = {}) {
  const listeners = new Set<() => void>();
  const clocks = new Map<string, Clock>();
  const pauses = new Set<string>();
  /** The first `limit` are on screen, the others wait. */
  let all: Toast[] = [];
  let visible: readonly Toast[] = [];
  let keepActions = false;
  let count = 0;

  const durationOf = (toast: Toast) => {
    if (keepActions && toast.action) return Infinity;
    // An error or a button needs longer: it has to be understood, not only noticed.
    return toast.duration ?? (toast.kind === 'error' || toast.action ? 8000 : 4000);
  };

  function run(id: string, clock: Clock) {
    if (pauses.size > 0 || clock.timer !== undefined || !Number.isFinite(clock.left)) return;
    clock.startedAt = Date.now();
    clock.timer = setTimeout(() => dismiss(id), clock.left);
  }

  function halt(clock: Clock) {
    if (clock.timer === undefined) return;
    clearTimeout(clock.timer);
    clock.timer = undefined;
    clock.left = Math.max(0, clock.left - (Date.now() - clock.startedAt));
  }

  function publish() {
    visible = all.slice(0, limit);
    for (const toast of visible) {
      // The time starts when a toast appears, not when it was ordered.
      if (!clocks.has(toast.id)) {
        clocks.set(toast.id, { left: durationOf(toast), startedAt: 0, timer: undefined });
      }
      run(toast.id, clocks.get(toast.id)!);
    }
    for (const listener of [...listeners]) listener();
  }

  function forgetClock(id: string) {
    clearTimeout(clocks.get(id)?.timer);
    clocks.delete(id);
  }

  function show(options: ToastOptions): string {
    const id = options.id ?? `toast-${++count}`;
    const toast: Toast = { ...options, id, kind: options.kind ?? 'info' };
    const known = all.some((other) => other.id === id);
    forgetClock(id);
    all = known ? all.map((other) => (other.id === id ? toast : other)) : [...all, toast];
    publish();
    return id;
  }

  function dismiss(id: string) {
    if (!all.some((toast) => toast.id === id)) return;
    forgetClock(id);
    all = all.filter((toast) => toast.id !== id);
    publish();
  }

  return {
    show,
    dismiss,

    /** One toast that follows a promise. Returns the promise, so errors still reach the caller. */
    follow<T>(
      promise: Promise<T>,
      texts: { loading: string; success: string | ((value: T) => string); error: string | ((error: unknown) => string) },
    ): Promise<T> {
      const id = show({ title: texts.loading, duration: Infinity });
      promise.then(
        (value) =>
          show({ id, kind: 'success', title: typeof texts.success === 'string' ? texts.success : texts.success(value) }),
        (error) =>
          show({ id, kind: 'error', title: typeof texts.error === 'string' ? texts.error : texts.error(error) }),
      );
      return promise;
    },

    /** Stops all clocks. Several reasons can hold at once; they run again when the last one is gone. */
    pause(reason: string) {
      pauses.add(reason);
      clocks.forEach(halt);
    },
    resume(reason: string) {
      pauses.delete(reason);
      clocks.forEach((clock, id) => run(id, clock));
    },

    /** With a screen reader it takes long to reach a button. Then toasts with one stay until closed. */
    setKeepActions(keep: boolean) {
      if (keep === keepActions) return;
      keepActions = keep;
      for (const toast of all) if (toast.action) forgetClock(toast.id);
      publish();
    },

    getVisible: () => visible,
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export type Toasts = ReturnType<typeof createToasts>;
