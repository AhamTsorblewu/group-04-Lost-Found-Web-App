import { useEffect, useMemo, useState } from "react";
import { Browse } from "./pages/Browse";
import { ClaimDetail } from "./pages/ClaimDetail";
import { ClaimForm } from "./pages/ClaimForm";
import { ClaimsDashboard } from "./pages/ClaimsDashboard";
import { Home } from "./pages/Home";
import { ItemDetail } from "./pages/ItemDetail";
import { ManageListing } from "./pages/ManageListing";
import { Notifications } from "./pages/Notifications";
import { PostForm } from "./pages/PostForm";
import { PostedItems } from "./pages/PostedItems";
import { Preview } from "./pages/Preview";
import { Profile } from "./pages/Profile";
import { ReviewClaim } from "./pages/ReviewClaim";
import { SuccessScreen } from "./pages/SuccessScreen";
import { Systems } from "./pages/Systems";
import { Verification } from "./pages/Verification";
import { AdminDashboard } from "./pages/admin/AdminDashboard";
import { AdminListPage } from "./pages/admin/AdminListPage";
import { AuditLog } from "./pages/admin/AuditLog";
import { DisputeReview } from "./pages/admin/DisputeReview";
import type { Route } from "./types/ui";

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
      case "browse":
        return <Browse key={location} />;
      case "item":
        return <ItemDetail itemId={params.get("id")} />;
      case "claim":
        return <ClaimForm itemId={params.get("id")} />;
      case "claim-success":
        return <SuccessScreen />;
      case "claims":
        return <ClaimsDashboard />;
      case "claim-detail":
        return <ClaimDetail claimRef={params.get("ref")} />;
      case "notifications":
        return <Notifications />;
      case "profile":
        return <Profile />;
      case "verify":
        return <Verification />;
      case "post":
        return <PostForm />;
      case "preview":
        return <Preview />;
      case "post-success":
        return <SuccessScreen type="post" />;
      case "posted":
        return <PostedItems />;
      case "manage":
        return <ManageListing />;
      case "edit":
        return <PostForm edit />;
      case "received":
        return <ClaimsDashboard received />;
      case "review":
        return <ReviewClaim />;
      case "admin":
        return <AdminDashboard />;
      case "admin-items":
        return <AdminListPage kind="items" />;
      case "admin-claims":
        return <AdminListPage kind="claims" />;
      case "dispute":
        return <DisputeReview />;
      case "audit":
        return <AuditLog />;
      case "systems":
        return <Systems />;
      default:
        return <Home />;
    }
  }, [location, route]);
  return screen;
}
