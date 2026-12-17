import { AdminShell } from "../../components/AdminShell";
import { AdminTable } from "../../components/AdminTable";
import { Icon } from "../../components/Icon";

export function AuditLog() {
  return (
    <AdminShell
      route="audit"
      title="Audit Log"
      subtitle="A complete, immutable record of important platform activity."
    >
      <div className="table-card">
        <div className="table-tools audit-tools">
          <div className="mini-search">
            <Icon name="search" />
            <input placeholder="Search event, user or reference..." />
          </div>
          <div>
            <select>
              <option>All events</option>
            </select>
            <select>
              <option>All users</option>
            </select>
            <input type="date" />
            <button className="btn btn-secondary">Export log</button>
          </div>
        </div>
        <AdminTable type="audit" />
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
