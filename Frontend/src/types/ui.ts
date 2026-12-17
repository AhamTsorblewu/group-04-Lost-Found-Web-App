export type Route =
  | "home"
  | "login"
  | "register"
  | "browse"
  | "item"
  | "claim"
  | "claim-success"
  | "claims"
  | "claim-detail"
  | "notifications"
  | "profile"
  | "verify"
  | "post"
  | "preview"
  | "post-success"
  | "posted"
  | "manage"
  | "edit"
  | "received"
  | "review"
  | "systems"
  | "admin"
  | "admin-items"
  | "admin-claims"
  | "admin-users"
  | "admin-verifications"
  | "dispute"
  | "audit";

export type Status =
  | "Found"
  | "Lost"
  | "Pending Review"
  | "Approved"
  | "Rejected"
  | "Disputed"
  | "Returned"
  | "Active";

export type ItemType = "found" | "lost";

export type Item = {
  id: string;
  title: string;
  category: string;
  location: string;
  date: string;
  type: ItemType;
  status: Status;
  description: string;
  image: string;
};
