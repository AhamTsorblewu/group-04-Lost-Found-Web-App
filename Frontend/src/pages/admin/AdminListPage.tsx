import { AdminShell } from "../../components/AdminShell";
import { AdminTable } from "../../components/AdminTable";
import { Icon } from "../../components/Icon";
import { Stat } from "../../components/Stat";

export function AdminListPage({ kind }: { kind: "items" | "claims" }) {
  return (
    <AdminShell
      route={kind === "items" ? "admin-items" : "admin-claims"}
      title={kind === "items" ? "Item Listings" : "Claims Management"}
      subtitle={
        kind === "items"
          ? "Review and manage listings across the FindIt UG platform."
          : "Oversee claims and intervene when disputes or escalations require attention."
      }
    >
      <div className="stats-grid admin-summary">
        {kind === "items" ? (
          <>
            <Stat label="All Listings" value="1,842" />
            <Stat label="Active" value="286" />
            <Stat label="Returned" value="1,248" />
            <Stat label="Flagged" value="7" tone="danger" />
          </>
        ) : (
          <>
            <Stat label="All Claims" value="2,106" />
            <Stat label="Pending" value="42" />
            <Stat label="Approved" value="1,684" />
            <Stat label="Disputed" value="3" tone="danger" />
          </>
        )}
      </div>
      <div className="table-card">
        <div className="table-tools">
          <div className="mini-search">
            <Icon name="search" />
            <input placeholder={`Search ${kind}...`} />
          </div>
          <div>
            <select>
              <option>All statuses</option>
            </select>
            <select>
              <option>All categories</option>
            </select>
            <select>
              <option>Newest first</option>
            </select>
          </div>
        </div>
        <AdminTable type={kind} />
        <div className="pagination">
          <button>Previous</button>
          <button className="active">1</button>
          <button>2</button>
          <button>3</button>
          <button>Next</button>
        </div>
      </div>
    </AdminShell>
  );
}
