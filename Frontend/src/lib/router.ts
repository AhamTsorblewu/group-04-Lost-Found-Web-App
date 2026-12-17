import type { Route } from "../types/ui";

export function getHashState() {
  const [route = "home", query = ""] = window.location.hash.replace("#", "").split("?");
  return { route: route as Route, params: new URLSearchParams(query) };
}

export function go(route: Route, params?: Record<string, string | undefined>) {
  if (route === "item" && window.location.hash.startsWith("#browse")) {
    sessionStorage.setItem("findit-browse-return", window.location.hash);
  }
  const query = new URLSearchParams();
  Object.entries(params ?? {}).forEach(([key, value]) => {
    if (value) query.set(key, value);
  });
  window.location.hash = `${route}${query.size ? `?${query.toString()}` : ""}`;
}

/**
 * Where to go after signing in. `next` comes from the address bar, so only an
 * in-app screen is accepted, and never the sign-in pages themselves.
 */
export function safeNext(next: string | null) {
  return next && /^[a-z][a-z-]*(\?[^#]*)?$/.test(next) && !/^(login|register)(\?|$)/.test(next)
    ? next
    : "home";
}

export function returnToBrowse() {
  window.location.hash = sessionStorage.getItem("findit-browse-return") || "browse";
}
