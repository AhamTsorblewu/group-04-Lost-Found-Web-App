import type { User } from "../types/api";
import { ApiError, request } from "./client";

export type Registration = {
  name: string;
  email: string;
  password: string;
  studentId: string;
  programme: string;
  phone: string;
};

/** The signed-in user, or null */
export const getMe = async () => {
  try {
    return (await request<{ user: User | null }>("/auth/me")).user;
  } catch (error) {
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) return null;
    throw error;
  }
};

// The login response also carries the JWT. It is deliberately ignored: the
// browser keeps the httpOnly cookie and scripts never see or store a token.
export const login = async (email: string, password: string) =>
  (await request<{ user: User }>("/auth/login", { method: "POST", body: { email, password } }))
    .user;

export const register = (body: Registration) =>
  request<{ user: User }>("/auth/register", { method: "POST", body });

export const logout = () => request<object>("/auth/logout", { method: "POST" });
