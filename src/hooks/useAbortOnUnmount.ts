import { useEffect, useRef } from 'react';

// One AbortController per component lifetime. Pass `signal` into any
// getXAction(...) call this component makes so its in-flight requests are
// aborted when the component unmounts instead of resolving/rejecting late.
export function useAbortOnUnmount(): AbortSignal {
  const controllerRef = useRef<AbortController>();
  if (!controllerRef.current) {
    controllerRef.current = new AbortController();
  }

  useEffect(() => {
    return () => {
      controllerRef.current?.abort();
    };
  }, []);

  return controllerRef.current.signal;
}
