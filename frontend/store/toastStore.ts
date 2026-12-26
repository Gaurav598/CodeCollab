import { create } from 'zustand';

export interface Toast {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
}

interface ToastState {
  toasts: Toast[];
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
  removeToast: (id: string) => void;
}

let toastCounter = 0;
const nextToastId = () => `${Date.now()}-${++toastCounter}`;

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  success: (message) => set((state) => ({
    toasts: [...state.toasts, { id: nextToastId(), message, type: 'success' }],
  })),
  error: (message) => set((state) => ({
    toasts: [...state.toasts, { id: nextToastId(), message, type: 'error' }],
  })),
  info: (message) => set((state) => ({
    toasts: [...state.toasts, { id: nextToastId(), message, type: 'info' }],
  })),
  removeToast: (id) => set((state) => ({
    toasts: state.toasts.filter((t) => t.id !== id)
  })),
}));
