import type { PublicStats } from "../types/api";
import { request } from "./client";

export const getStats = () => request<PublicStats>("/stats");
export const getHealth = () => request<{ ok: boolean }>("/health");
