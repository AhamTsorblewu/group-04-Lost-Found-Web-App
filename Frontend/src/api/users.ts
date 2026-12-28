import type { User } from "../types/api";
import { request, toFormData } from "./client";

export const updateMe = async (body: { name?: string; phone?: string; programme?: string }) =>
  (await request<{ user: User }>("/users/me", { method: "PATCH", body })).user;

export const submitVerification = async (document: File) =>
  (
    await request<{ user: User }>("/users/me/verification", {
      method: "POST",
      body: toFormData({}, { document: [document] }),
    })
  ).user;
