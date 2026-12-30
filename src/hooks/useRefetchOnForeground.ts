import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

export function useRefetchOnForeground(
  refetch: () => void | Promise<unknown>,
  isFocused: () => boolean,
) {
  const refetchRef = useRef(refetch);
  const isFocusedRef = useRef(isFocused);
  refetchRef.current = refetch;
  isFocusedRef.current = isFocused;

  useEffect(() => {
    let previous = AppState.currentState;
    const subscription = AppState.addEventListener('change', next => {
      const resumed = previous === 'background' && next === 'active';
      previous = next;
      if (!resumed || !isFocusedRef.current()) return;
      Promise.resolve()
        .then(() => refetchRef.current())
        .catch(() => {});
    });
    return () => subscription.remove();
  }, []);
}
