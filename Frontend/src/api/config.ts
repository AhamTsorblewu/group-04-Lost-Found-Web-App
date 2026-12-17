import type { AppConfig } from "../types/api";
import { request } from "./client";

/** The application's rules (lists, limits, registration options), served by the backend */
export const getConfig = () => request<AppConfig>("/config");
