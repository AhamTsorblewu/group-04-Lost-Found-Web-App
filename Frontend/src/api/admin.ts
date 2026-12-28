import type {
  AdminStats,
  AuditEntry,
  Category,
  Claim,
  ClaimStatus,
  Item,
  ItemStatus,
  ItemType,
  Paged,
  User,
  UserStatus,
  VerificationStatus,
} from "../types/api";
import { fileUrl, request } from "./client";

export const getAdminStats = () => request<AdminStats>("/admin/stats");

export const listAdminItems = (query: {
  type?: ItemType;
  category?: Category;
  status?: ItemStatus;
  q?: string;
  page?: number;
  limit?: number;
}) => request<{ items: Item[] } & Paged>("/admin/items", { query });

export const adminRemoveItem = (id: string, reason?: string) =>
  request<object>(`/admin/items/${encodeURIComponent(id)}`, { method: "DELETE", body: { reason } });

export const listAdminClaims = (query: {
  status?: ClaimStatus;
  q?: string;
  page?: number;
  limit?: number;
}) => request<{ claims: Claim[] } & Paged>("/admin/claims", { query });

export const resolveDispute = async (
  ref: string,
  outcome: "approve" | "reject" | "dismiss",
  note: string,
) =>
  (
    await request<{ claim: Claim }>(`/admin/claims/${encodeURIComponent(ref)}/resolve`, {
      method: "PATCH",
      body: { outcome, note },
    })
  ).claim;

export const listUsers = (query: {
  status?: UserStatus;
  verification?: VerificationStatus;
  role?: "user" | "admin";
  q?: string;
  page?: number;
  limit?: number;
}) => request<{ users: User[] } & Paged>("/admin/users", { query });

export const setUserStatus = (id: string, status: UserStatus, note?: string) =>
  request<{ user: User }>(`/admin/users/${encodeURIComponent(id)}/status`, {
    method: "PATCH",
    body: { status, note },
  });

export const listVerifications = async (status: VerificationStatus = "pending") =>
  (await request<{ users: User[] }>("/admin/verifications", { query: { status } })).users;

/** A link, not a fetch: the file is private and the cookie travels with the navigation */
export const verificationDocumentUrl = (userId: string) =>
  fileUrl(`/api/admin/verifications/${encodeURIComponent(userId)}/document`);

export const reviewVerification = (userId: string, decision: "approve" | "reject", note?: string) =>
  request<{ user: User }>(`/admin/verifications/${encodeURIComponent(userId)}`, {
    method: "PATCH",
    body: { decision, note },
  });

export const listAudit = (query: {
  action?: string;
  targetType?: "user" | "item" | "claim";
  actor?: string;
  page?: number;
  limit?: number;
}) => request<{ entries: AuditEntry[] } & Paged>("/admin/audit", { query });
