import { go } from "../lib/router";

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <button className="brand" onClick={() => go("home")} aria-label="FindIt UG home">
      <span className="logo-mark">
        <svg viewBox="0 0 40 40" aria-hidden>
          <path d="M11 29V12c0-2 1-3 3-3h15M12 19h13M12 29l8-8" />
        </svg>
      </span>
      {!compact && (
        <span>
          FindIt <b>UG</b>
        </span>
      )}
    </button>
  );
}
