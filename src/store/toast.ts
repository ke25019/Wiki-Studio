import { create } from "zustand";

export type ToastKind = "info" | "success" | "error";

type ToastState = {
  toasts: { id: number; text: string; kind: ToastKind }[];
  push: (text: string, kind?: ToastKind) => void;
  remove: (id: number) => void;
};

let nextId = 1;

export const useToast = create<ToastState>((set) => ({
  toasts: [],
  push: (text, kind = "info") => {
    const id = nextId++;
    set((s) => ({ toasts: [...s.toasts, { id, text, kind }] }));
    window.setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, 3200);
  },
  remove: (id) =>
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

export function toast(text: string, kind: ToastKind = "info") {
  useToast.getState().push(text, kind);
}
