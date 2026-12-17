import { useEffect, useState } from "react";

/** The value, once it has stopped changing for `delay` ms (so typing doesn't fire a request per key) */
export function useDebounced<T>(value: T, delay = 400) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}
