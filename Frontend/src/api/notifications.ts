import type { AppNotification, Paged } from "../types/api";
import { request } from "./client";

export const listNotifications = (query: { unread?: "true"; page?: number; limit?: number } = {}) =>
  request<{ notifications: AppNotification[]; unreadCount: number } & Paged>("/notifications", {
    query,
  });

export const markRead = (id: string) =>
  request<object>(`/notifications/${encodeURIComponent(id)}/read`, { method: "PATCH" });

export const markAllRead = () => request<object>("/notifications/read-all", { method: "PATCH" });
