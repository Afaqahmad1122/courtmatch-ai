// Tiny pub/sub so the app-root waitlist socket listener (WaitlistNotifier)
// can tell any currently-mounted League card/detail screen that the member
// was removed from a specific event's waitlist, without prop drilling or a
// Redux slice for what is otherwise local, per-card UI state.

type Listener = (eventId: number) => void;

const listeners = new Set<Listener>();

export function emitWaitlistRemoved(eventId: number) {
  listeners.forEach(listener => listener(eventId));
}

export function subscribeWaitlistRemoved(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
