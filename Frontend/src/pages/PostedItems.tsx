import { Icon } from "../components/Icon";
import { Page } from "../components/Page";
import { Stat } from "../components/Stat";
import { StatusBadge } from "../components/StatusBadge";
import { go } from "../lib/router";
import { items } from "../mocks/data";

export function PostedItems() {
  return (
    <Page
      route="posted"
      title="My Posted Items"
      subtitle="Manage found-item listings and review incoming claims."
      action={
        <button className="btn btn-primary" onClick={() => go("post")}>
          <Icon name="plus" size={17} /> Post a Found Item
        </button>
      }
    >
      <div className="stats-grid">
        <Stat label="Total Posted" value="14" note="All time" tone="plum" />
        <Stat label="Active Listings" value="5" />
        <Stat label="Claims Received" value="21" />
        <Stat label="Items Returned" value="8" />
      </div>
      <div className="table-card posted-table">
        <div className="table-tools">
          <div className="mini-search">
            <Icon name="search" />
            <input placeholder="Search your listings" />
          </div>
          <div>
            <select>
              <option>All statuses</option>
            </select>
            <select>
              <option>Newest first</option>
            </select>
          </div>
        </div>
        <div className="responsive-table">
          <table>
            <thead>
              <tr>
                <th>Item</th>
                <th>Reference</th>
                <th>Location</th>
                <th>Date posted</th>
                <th>Status</th>
                <th>Claims</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {items
                .filter((x) => x.type === "found")
                .map((r, i) => (
                  <tr key={r.id}>
                    <td>
                      <div className="table-item">
                        <img src={r.image} />
                        <span>
                          <b>{r.title}</b>
                          <small>{r.category}</small>
                        </span>
                      </div>
                    </td>
                    <td>{r.id}</td>
                    <td>{r.location}</td>
                    <td>{r.date}</td>
                    <td>
                      <StatusBadge status={i === 2 ? "Returned" : "Active"} />
                    </td>
                    <td>
                      <b>{[3, 1, 2, 0, 1, 2, 0][i] ?? 0}</b>
                    </td>
                    <td>
                      <button className="table-action" onClick={() => go("manage")}>
                        Manage <Icon name="chevron" size={15} />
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
