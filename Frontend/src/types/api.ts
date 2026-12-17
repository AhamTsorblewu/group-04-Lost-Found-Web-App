// Response shapes of the backend. Keep in step with Backend/models, utils/claimView.js
// and the controllers: nothing here is invented on the client.

// The lists of categories and statuses come from the backend (GET /api/config, see
// config/AppConfig.tsx). The unions below only let the compiler check the code that branches
// on a status; the statuses themselves are the backend's.

/** One of AppConfig.categories */
export type Category = string;
export type ItemType = "found" | "lost";
export type ItemStatus = "active" | "claimed" | "returned" | "removed";
export type ClaimStatus =
  | "Pending"
  | "Under Review"
  | "Approved"
  | "Rejected"
  | "Disputed"
  | "Returned";
export type VerificationStatus = "none" | "pending" | "approved" | "rejected";
export type UserStatus = "active" | "suspended";
export type Role = "user" | "admin";

export type Ref = { _id: string; name: string };
export type Person = Ref & { isVerified: boolean };
export type Contact = { name: string; email: string; phone?: string };

export type User = {
  _id: string;
  name: string;
  email: string;
  role: Role;
  studentId?: string;
  programme?: string;
  phone?: string;
  isVerified: boolean;
  status: UserStatus;
  verification?: {
    status: VerificationStatus;
    submittedAt?: string;
    reviewedAt?: string;
    reviewedBy?: Ref | string;
    note?: string;
    hasDocument?: boolean;
  };
  createdAt: string;
  updatedAt: string;
};

export type Item = {
  _id: string;
  ref: string;
  type: ItemType;
  title: string;
  category: Category;
  description: string;
  location: string;
  date: string;
  images: string[];
  status: ItemStatus;
  // populated in public and admin responses, a bare id in "mine", create and update
  postedBy: (Partial<Person> & { _id: string; email?: string }) | string;
  verificationQuestion?: string;
  createdAt: string;
  updatedAt: string;
};

/** The item fields the backend includes inside a claim */
export type ClaimItem = Pick<
  Item,
  | "_id"
  | "ref"
  | "type"
  | "title"
  | "category"
  | "images"
  | "status"
  | "location"
  | "date"
  | "verificationQuestion"
>;

export type ClaimHistoryEntry = {
  status: ClaimStatus;
  at: string;
  by: Ref | null;
  note?: string;
  /** the note was written by the system itself ("Claim submitted"), so it says nothing new */
  automatic?: boolean;
};

export type Claim = {
  _id: string;
  ref: string;
  status: ClaimStatus;
  viewerRole: "claimant" | "finder" | "admin";
  item: ClaimItem | null;
  claimant: Person | null;
  finder: Person | null;
  answer: string;
  details: string;
  proofFiles: { index: number; url: string; format?: string }[];
  history: ClaimHistoryEntry[];
  dispute?: {
    openedBy: Ref | null;
    reason: string;
    openedAt: string;
    outcome?: "approve" | "reject" | "dismiss";
    resolvedBy?: Ref | null;
    resolvedAt?: string;
    resolutionNote?: string;
    previousStatus?: ClaimStatus;
  };
  /** finder and admins only */
  answerMatches?: boolean;
  /** the other party, once approved */
  contact?: Contact | null;
  /** admins only */
  contacts?: { claimant: Contact | null; finder: Contact | null };
  createdAt: string;
  updatedAt: string;
};

export type NotificationType =
  | "claim_received"
  | "claim_under_review"
  | "claim_approved"
  | "claim_rejected"
  | "claim_returned"
  | "dispute_opened"
  | "dispute_resolved"
  | "listing_removed"
  | "verification_approved"
  | "verification_rejected";

export type AppNotification = {
  _id: string;
  type: NotificationType;
  message: string;
  link?: string;
  read: boolean;
  createdAt: string;
};

export type AuditEntry = {
  _id: string;
  actor: (Ref & { email: string; role: Role }) | null;
  action: string;
  targetType: "user" | "item" | "claim";
  target: string;
  targetRef?: string;
  note?: string;
  at: string;
};

export type Paged = { total: number; page: number; pages: number };

type FileKind = { types: string[]; label: string };

/** GET /api/config: see Backend/config/publicConfig.js */
export type AppConfig = {
  categories: Category[];
  itemTypes: ItemType[];
  itemStatuses: ItemStatus[];
  claimStatuses: ClaimStatus[];
  claimRules: { open: ClaimStatus[]; disputable: ClaimStatus[] };
  limits: {
    name: number;
    studentId: number;
    programme: number;
    phone: number;
    passwordMin: number;
    passwordMax: number;
    itemTitle: number;
    itemDescription: number;
    itemLocation: number;
    verificationQuestion: number;
    verificationAnswer: number;
    claimAnswer: number;
    claimDetails: number;
    disputeReasonMin: number;
    resolutionNoteMin: number;
    note: number;
    shortNote: number;
    search: number;
    /** an HTML `pattern` for phone numbers */
    phonePattern: string;
  };
  uploads: {
    maxFileBytes: number;
    maxPhotos: number;
    maxProofFiles: number;
    maxVerificationFiles: number;
    photo: FileKind;
    proof: FileKind;
  };
  pagination: { adminMax: number };
  account: { allowedEmailDomain: string | null; requireVerification: boolean };
  campusLocations: string[];
};

export type PublicStats = {
  totalItems: number;
  lostItems: number;
  foundItems: number;
  activeItems: number;
  itemsReunited: number;
  students: number;
};

export type AdminStats = {
  users: {
    total: number;
    active: number;
    suspended: number;
    verified: number;
    pendingVerifications: number;
  };
  items: { byStatus: Record<ItemStatus, number>; byType: Record<ItemType, number> };
  claims: { byStatus: Record<ClaimStatus, number>; openDisputes: number };
  last7Days: { newItems: number; newClaims: number; itemsReturned: number };
  /** how many days "last7Days" and `daily` cover */
  windowDays: number;
  daily: { date: string; posted: number; returned: number }[];
};
