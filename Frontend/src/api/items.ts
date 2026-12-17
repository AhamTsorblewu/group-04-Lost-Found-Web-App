import type { Category, Item, ItemType, Paged } from "../types/api";
import { request } from "./client";

export type ItemFilters = {
  type?: ItemType;
  category?: Category;
  status?: "active" | "claimed" | "returned" | "all";
  q?: string;
  location?: string;
  from?: string;
  to?: string;
  sort?: "newest" | "oldest";
  page?: number;
  limit?: number;
};

export const listItems = (filters: ItemFilters = {}) =>
  request<{ items: Item[] } & Paged>("/items", { query: filters });

export const getItem = async (id: string) =>
  (await request<{ item: Item }>(`/items/${encodeURIComponent(id)}`)).item;

export const getRelated = async (id: string) =>
  (await request<{ items: Item[] }>(`/items/${encodeURIComponent(id)}/related`)).items;

export const getMyItems = async () => (await request<{ items: Item[] }>("/items/mine")).items;

export const createItem = async (body: FormData) =>
  (await request<{ item: Item }>("/items", { method: "POST", body })).item;

export const updateItem = async (id: string, body: FormData) =>
  (await request<{ item: Item }>(`/items/${encodeURIComponent(id)}`, { method: "PATCH", body }))
    .item;

export const removeItem = (id: string, reason?: string) =>
  request<object>(`/items/${encodeURIComponent(id)}`, { method: "DELETE", body: { reason } });
