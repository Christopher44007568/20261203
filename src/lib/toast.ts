import { writable } from 'svelte/store';

export const toast = writable<string | null>(null);

let timer: number | undefined;

export function showToast(message: string): void {
  toast.set(message);
  if (timer) window.clearTimeout(timer);
  timer = window.setTimeout(() => toast.set(null), 2200);
}
