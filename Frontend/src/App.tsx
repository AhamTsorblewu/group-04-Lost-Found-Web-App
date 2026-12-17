import { useEffect, useMemo, useState } from "react";
import { RequireRole } from "./auth/RequireRole";
import { Browse } from "./pages/Browse";
import { ClaimDetail } from "./pages/ClaimDetail";
import { ClaimForm } from "./pages/ClaimForm";
import { ClaimsDashboard } from "./pages/ClaimsDashboard";
import { Home } from "./pages/Home";
import { ItemDetail } from "./pages/ItemDetail";
import { Login } from "./pages/Login";
import { ManageListing } from "./pages/ManageListing";
import { Notifications } from "./pages/Notifications";
import { PostForm } from "./pages/PostForm";
import { PostSuccess } from "./pages/PostSuccess";
import { PostedItems } from "./pages/PostedItems";
import { Preview } from "./pages/Preview";
import { Profile } from "./pages/Profile";
import { Register } from "./pages/Register";
import { ReviewClaim } from "./pages/ReviewClaim";
import { SuccessScreen } from "./pages/SuccessScreen";
import { Systems } from "./pages/Systems";
import { Verification } from "./pages/Verification";
import { AdminDashboard } from "./pages/admin/AdminDashboard";
import { AdminListPage } from "./pages/admin/AdminListPage";
import { AdminUsers } from "./pages/admin/AdminUsers";
import { AdminVerifications } from "./pages/admin/AdminVerifications";
import { AuditLog } from "./pages/admin/AuditLog";
import { DisputeReview } from "./pages/admin/DisputeReview";
import type { Route } from "./types/ui";

// Screens not listed here are public
const USER_ROUTES: Route[] = [
  "claim",
  "claim-success",
  "claims",
  "claim-detail",
  "notifications",
  "profile",
  "verify",
  "post",
  "preview",
  "post-success",
  "posted",
  "manage",
  "edit",
  "received",
  "review",
];
const ADMIN_ROUTES: Route[] = [
  "admin",
  "admin-items",
  "admin-claims",
  "admin-users",
  "admin-verifications",
  "dispute",
  "audit",
];

export default function App() {
  const [location, setLocation] = useState(window.location.hash || "#home");
  const [routePart, query = ""] = location.replace("#", "").split("?");
  const route = (routePart || "home") as Route;
  const params = new URLSearchParams(query);
  useEffect(() => {
    const handler = () => {
      setLocation(window.location.hash || "#home");
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", handler);
    return () => window.removeEventListener("hashchange", handler);
  }, []);
  const screen = useMemo(() => {
    switch (route) {
      case "home":
        return <Home />;
      case "login":
        return <Login next={params.get("next")} />;
      case "register":
        return <Register next={params.get("next")} />;
      case "browse":
        return <Browse key={location} />;
      case "item":
        return <ItemDetail itemId={params.get("id")} />;
      case "claim":
        return <ClaimForm itemId={params.get("id")} />;
      case "claim-success":
        return <SuccessScreen claimRef={params.get("ref")} />;
      case "claims":
        return <ClaimsDashboard />;
      case "claim-detail":
        return <ClaimDetail claimRef={params.get("ref")} />;
      case "notifications":
        return <Notifications />;
      case "profile":
        return <Profile />;
      case "verify":
        return <Verification required={params.get("required") === "1"} />;
      case "post":
        return <PostForm initialType={params.get("type")} />;
      case "preview":
        return <Preview />;
      case "post-success":
        return <PostSuccess itemId={params.get("id")} />;
      case "posted":
        return <PostedItems />;
      case "manage":
        return <ManageListing itemId={params.get("id")} />;
      case "edit":
        return <PostForm edit itemId={params.get("id")} />;
      case "received":
        return <ClaimsDashboard received />;
      case "review":
        return <ReviewClaim claimRef={params.get("ref")} />;
      case "admin":
        return <AdminDashboard />;
      case "admin-items":
        return <AdminListPage key={location} kind="items" initialQuery={params.get("q") ?? ""} />;
      case "admin-claims":
        return <AdminListPage key={location} kind="claims" initialQuery={params.get("q") ?? ""} />;
      case "admin-users":
        return <AdminUsers key={location} initialQuery={params.get("q") ?? ""} />;
      case "admin-verifications":
        return <AdminVerifications />;
      case "dispute":
        return <DisputeReview claimRef={params.get("ref")} />;
      case "audit":
        return <AuditLog />;
      case "systems":
        // A catalogue of example states, not a feature: development builds only
        return import.meta.env.DEV ? <Systems /> : <Home />;
      default:
        return <Home />;
    }
  }, [location, route]);

  const role = ADMIN_ROUTES.includes(route) ? "admin" : USER_ROUTES.includes(route) ? "user" : null;
  if (!role) return screen;
  return (
    <RequireRole role={role} route={route}>
      {screen}
    </RequireRole>
  );
}
