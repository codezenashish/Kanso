import { create } from 'zustand';

export type ToastInput = {
  key: string;
  kind: 'success' | 'error' | 'info';
  message: string;
  action?: { label: string; run: () => void };
  duration?: number;
};

export type Toast = ToastInput & {
  id: number;
  expires: number;
};

type ToastState = {
  toasts: Toast[];
  notify: (input: ToastInput) => void;
  dismiss: (id: number) => void;
  dismissByKey: (key: string) => void;
};

let nextToastId = 0;

export const useToastStore = create<ToastState>()((set) => ({
  toasts: [],
  notify(input) {
    const duration = input.duration ?? (input.kind === 'error' ? Infinity : 5000);
    const toast: Toast = { ...input, id: ++nextToastId, expires: performance.now() + duration };
    set((state) => ({
      toasts: [...state.toasts.filter(({ key }) => key !== toast.key), toast],
    }));
  },
  dismiss(id) {
    set((state) => (
      state.toasts.some((toast) => toast.id === id)
        ? { toasts: state.toasts.filter((toast) => toast.id !== id) }
        : state
    ));
  },
  dismissByKey(key) {
    set((state) => (
      state.toasts.some((toast) => toast.key === key)
        ? { toasts: state.toasts.filter((toast) => toast.key !== key) }
        : state
    ));
  },
}));

export function notifyToast(input: ToastInput) {
  useToastStore.getState().notify(input);
}

export function dismissToastByKey(key: string) {
  useToastStore.getState().dismissByKey(key);
}
