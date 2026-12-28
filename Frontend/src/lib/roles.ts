// "Who counts as an admin" for deciding what to show. It is only a display decision: the API
// checks the role again on every request (Backend/middleware/requireRole.js).
import type { Role, User } from "../types/api";

export const ROLES = { user: "user", admin: "admin" } as const satisfies Record<Role, Role>;

export const isAdmin = (user?: Pick<User, "role"> | null) => user?.role === ROLES.admin;
