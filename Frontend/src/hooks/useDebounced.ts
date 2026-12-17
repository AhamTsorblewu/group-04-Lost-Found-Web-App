import { useEffect, useState } from "react";
import { SEARCH_DEBOUNCE_MS } from "../lib/timing";

/** The value, once it has stopped changing for `delay` ms (so typing doesn't fire a request per key) */
export function useDebounced<T>(value: T, delay = SEARCH_DEBOUNCE_MS) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}
