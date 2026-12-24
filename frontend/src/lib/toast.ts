/**
 * DESIGN PATTERN #2 — OBSERVER
 * The toast store is the Subject. <ToastHost/> subscribes as an Observer.
 * Any module (API services, auth, pages) can call toast.success()/toast.error()
 * without importing React or knowing who is listening.
 */
export type ToastKind = "success" | "error" | "info";
export interface ToastMessage {
  id: number;
  kind: ToastKind;
  text: string;
}
type Listener = (toasts: ToastMessage[]) => void;

class ToastStore {
  private toasts: ToastMessage[] = [];
  private listeners = new Set<Listener>();
  private nextId = 1;

  subscribe = (fn: Listener) => {
    this.listeners.add(fn);
    fn(this.toasts);
    return () => {
      this.listeners.delete(fn);
    };
  };

  private notify() {
    this.listeners.forEach((fn) => fn(this.toasts));
  }

  push(kind: ToastKind, text: string, ms = 4000) {
    const id = this.nextId++;
    this.toasts = [...this.toasts, { id, kind, text }];
    this.notify();
    setTimeout(() => this.dismiss(id), ms);
  }

  dismiss = (id: number) => {
    this.toasts = this.toasts.filter((t) => t.id !== id);
    this.notify();
  };

  success = (text: string) => this.push("success", text);
  error = (text: string) => this.push("error", text, 6000);
  info = (text: string) => this.push("info", text);
}

export const toast = new ToastStore();
