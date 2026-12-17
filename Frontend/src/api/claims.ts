import type { Claim, ClaimStatus } from "../types/api";
import { request } from "./client";

const one = async (promise: Promise<{ claim: Claim }>) => (await promise).claim;
const path = (ref: string) => `/claims/${encodeURIComponent(ref)}`;

export const getMyClaims = async (status?: ClaimStatus) =>
  (await request<{ claims: Claim[] }>("/claims/mine", { query: { status } })).claims;

export const getReceivedClaims = async (status?: ClaimStatus) =>
  (await request<{ claims: Claim[] }>("/claims/received", { query: { status } })).claims;

// Note: the finder fetching a Pending claim moves it to "Under Review"
export const getClaim = (ref: string) => one(request<{ claim: Claim }>(path(ref)));

export const createClaim = (itemId: string, body: FormData) =>
  one(
    request<{ claim: Claim }>(`/items/${encodeURIComponent(itemId)}/claims`, {
      method: "POST",
      body,
    }),
  );

export const reviewClaim = (ref: string, decision: "approve" | "reject", note?: string) =>
  one(
    request<{ claim: Claim }>(`${path(ref)}/review`, {
      method: "PATCH",
      body: { decision, note },
    }),
  );

export const markReturned = (ref: string, note?: string) =>
  one(request<{ claim: Claim }>(`${path(ref)}/returned`, { method: "PATCH", body: { note } }));

export const openDispute = (ref: string, reason: string) =>
  one(request<{ claim: Claim }>(`${path(ref)}/dispute`, { method: "POST", body: { reason } }));
