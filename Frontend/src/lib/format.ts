import type { ItemType } from "../types/ui";

export function itemTypeLabel(type: ItemType) {
  return type === "found" ? "Found" : "Lost";
}
