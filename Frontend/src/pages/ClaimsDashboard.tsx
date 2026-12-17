import { Icon } from "../components/Icon";
import { Page } from "../components/Page";
import { Stat } from "../components/Stat";
import { StatusBadge } from "../components/StatusBadge";
import { go } from "../lib/router";
import { claimRows } from "../mocks/data";

export function ClaimsDashboard({ received = false }: { received?: boolean }) {
  const rows = claimRows;
  const count = (statuses: string[]) =>
    rows.filter((claim) => statuses.includes(claim.status)).length.toString();
  return (
    <Page
      route={received ? "received" : "claims"}
      title={received ? "Claims Received" : "My Claims"}
      subtitle={
        received
          ? "Review ownership claims submitted for items you posted."
          : "Track your claims and stay updated on your lost belongings."
      }
      action={
        received ? (
          <button className="btn btn-secondary" onClick={() => go("posted")}>
            View my listings
          </button>
        ) : undefined
      }
    >
      <div className="stats-grid">
        <Stat
          label={received ? "Pending" : "Total Claims"}
          value={received ? count(["Pending", "Under Review"]) : rows.length.toString()}
          note={received ? "2 new today" : "All time"}
          tone="plum"
        />
        <Stat
          label={received ? "Approved" : "Pending"}
          value={received ? count(["Approved"]) : count(["Pending", "Under Review"])}
        />
        <Stat
          label={received ? "Rejected" : "Approved"}
          value={received ? count(["Rejected"]) : count(["Approved"])}
        />
        <Stat
          label={received ? "Disputed" : "Rejected"}
          value={received ? count(["Disputed"]) : count(["Rejected"])}
          tone="danger"
        />
      </div>
      <div className="table-card">
        <div className="table-tools">
          <div className="mini-search">
            <Icon name="search" />
            <input placeholder={received ? "Search claims or claimants" : "Search your claims"} />
          </div>
          <div>
            <select>
              <option>All statuses</option>
              <option>Pending</option>
              <option>Approved</option>
            </select>
            <select>
              <option>Newest first</option>
              <option>Oldest first</option>
            </select>
          </div>
        </div>
        <div className="responsive-table">
          <table>
            <thead>
              <tr>
                <th>Item</th>
                <th>Reference</th>
                {received && <th>Claimant</th>}
                <th>Submitted</th>
                <th>Status</th>
                <th>Last updated</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr
                  key={r.ref}
                  className={["Pending", "Under Review"].includes(r.status) ? "attention" : ""}
                >
                  <td>
                    <div className="table-item">
                      <img src={r.image} />
                      <b>{r.item}</b>
                    </div>
                  </td>
                  <td>{r.ref}</td>
                  {received && <td>{r.person}</td>}
                  <td>{r.date}</td>
                  <td>
                    <StatusBadge status={r.status} />
                  </td>
                  <td>{i === 0 ? "2 hours ago" : "2 days ago"}</td>
                  <td>
                    <button
                      className="table-action"
                      onClick={() => (received ? go("review") : go("claim-detail", { ref: r.ref }))}
                    >
                      View <Icon name="chevron" size={15} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Page>
  );
}
