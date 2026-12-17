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

export function returnToBrowse() {
  window.location.hash = sessionStorage.getItem("findit-browse-return") || "browse";
}
