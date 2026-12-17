import { AdminShell } from "../../components/AdminShell";
import { AdminTable } from "../../components/AdminTable";
import { Icon } from "../../components/Icon";
import { Stat } from "../../components/Stat";
import { go } from "../../lib/router";
import { claimRows } from "../../mocks/data";

export function AdminDashboard() {
  return (
    <AdminShell
      route="admin"
      title="Overview"
      subtitle="Monitor platform activity, claims and campus recovery outcomes."
    >
      <div className="admin-stats">
        <Stat label="Total Items" value="1,842" note="+12 this week" tone="plum" />
        <Stat label="Active Listings" value="286" note="15 need review" />
        <Stat label="Claims Awaiting Review" value="42" note="8 over 24 hours" />
        <Stat label="Items Returned" value="1,248" note="67.8% recovery rate" />
        <Stat label="Disputed Claims" value="3" note="Requires attention" tone="danger" />
      </div>
      <div className="admin-grid">
        <section className="panel span-2">
          <div className="section-head">
            <div>
              <h2>Recovery activity</h2>
              <p>Items posted and returned over the last 7 days</p>
            </div>
            <select>
              <option>Last 7 days</option>
            </select>
          </div>
          <div className="chart">
            <div className="chart-y">
              <span>60</span>
              <span>40</span>
              <span>20</span>
              <span>0</span>
            </div>
            <div className="bars">
              {[42, 55, 38, 62, 48, 70, 58].map((h, i) => (
                <div key={i}>
                  <span className="bar-a" style={{ height: `${h}%` }} />
                  <span className="bar-b" style={{ height: `${h * 0.62}%` }} />
                  <small>{["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][i]}</small>
                </div>
              ))}
            </div>
          </div>
          <div className="chart-legend">
            <span>
              <i className="a" />
              Items posted
            </span>
            <span>
              <i className="b" />
              Items returned
            </span>
          </div>
        </section>
        <section className="panel">
          <div className="section-head">
            <h2>Dispute alerts</h2>
            <button className="text-link" onClick={() => go("dispute")}>
              View all
            </button>
          </div>
          {claimRows
            .filter((r) => r.status === "Disputed")
            .concat(claimRows.slice(0, 2))
            .map((r, i) => (
              <div className="alert-row" key={r.ref + i}>
                <span>
                  <Icon name="alert" />
                </span>
                <div>
                  <b>{r.ref}</b>
                  <p>{i === 0 ? "Finder decision challenged" : "Review deadline approaching"}</p>
                  <small>{i + 1} hours ago</small>
                </div>
                <button onClick={() => go("dispute")}>
                  <Icon name="chevron" />
                </button>
              </div>
            ))}
        </section>
        <section className="panel span-2">
          <div className="section-head">
            <h2>Recent listings</h2>
            <button className="text-link" onClick={() => go("admin-items")}>
              Manage listings
            </button>
          </div>
          <AdminTable type="items" short />
        </section>
        <section className="panel">
          <div className="section-head">
            <h2>Recent activity</h2>
            <button className="text-link" onClick={() => go("audit")}>
              Audit log
            </button>
          </div>
          {[
            ["check", "Claim approved", "CLM-10512 · 8 min ago"],
            ["plus", "Item posted", "FND-24081 · 24 min ago"],
            ["alert", "Claim disputed", "CLM-10472 · 1 hr ago"],
            ["check", "Item returned", "FND-23964 · 2 hrs ago"],
          ].map((x) => (
            <div className="activity-mini" key={x[1]}>
              <span className="activity-icon">
                <Icon name={x[0]} />
              </span>
              <span>
                <b>{x[1]}</b>
                <small>{x[2]}</small>
              </span>
            </div>
          ))}
        </section>
      </div>
    </AdminShell>
  );
}
