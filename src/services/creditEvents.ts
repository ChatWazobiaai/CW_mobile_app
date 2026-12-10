/** Lets any failed request announce that the day's credits are gone, wherever it came from. */
type Listener = () => void;
const listeners = new Set<Listener>();

export function onCreditsExhausted(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function announceCreditsExhausted(): void {
  listeners.forEach((listener) => listener());
}
