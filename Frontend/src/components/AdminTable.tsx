import { Icon } from "./Icon";
import { StatusBadge } from "./StatusBadge";
import { go } from "../lib/router";
import { items, claimRows } from "../mocks/data";

export function AdminTable({
  type,
  short = false,
}: {
  type: "items" | "claims" | "audit";
  short?: boolean;
}) {
  if (type === "items")
    return (
      <div className="responsive-table">
        <table>
          <thead>
            <tr>
              <th>Item</th>
              <th>Reference</th>
              <th>Posted by</th>
              <th>Location</th>
              <th>Date</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {items.slice(0, short ? 3 : 6).map((r, i) => (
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
                <td>{["Kwame Mensah", "Esi Nyarko", "Joana Kumi", "Daniel Tetteh"][i % 4]}</td>
                <td>{r.location}</td>
                <td>{r.date}</td>
                <td>
                  <StatusBadge status={i === 4 ? "Returned" : "Active"} />
                </td>
                <td>
                  <button className="table-action">
                    View <Icon name="more" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  if (type === "claims")
    return (
      <div className="responsive-table">
        <table>
          <thead>
            <tr>
              <th>Claim</th>
              <th>Associated item</th>
              <th>Claimant</th>
              <th>Finder</th>
              <th>Submitted</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {claimRows.map((r, i) => (
              <tr key={r.ref}>
                <td>
                  <b>{r.ref}</b>
                </td>
                <td>
                  <div className="table-item">
                    <img src={r.image} />
                    <b>{r.item}</b>
                  </div>
                </td>
                <td>{r.person}</td>
                <td>{["Kwame Mensah", "Nana Boateng", "Esi Amponsah", "Joana Kumi"][i]}</td>
                <td>{r.date}</td>
                <td>
                  <StatusBadge status={r.status} />
                </td>
                <td>
                  <button
                    className="table-action"
                    onClick={() => go(r.status === "Disputed" ? "dispute" : "review")}
                  >
                    Review <Icon name="chevron" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  const events = [
    [
      "Item posted",
      "Kwame Mensah",
      "FND-24081",
      "18 Jun, 10:24",
      "Created public listing",
      "Successful",
    ],
    [
      "Claim submitted",
      "Ama Owusu",
      "CLM-10528",
      "18 Jun, 10:42",
      "Submitted verification package",
      "Successful",
    ],
    [
      "Claim disputed",
      "Esi Nyarko",
      "CLM-10472",
      "18 Jun, 09:15",
      "Requested admin intervention",
      "Flagged",
    ],
    [
      "Listing edited",
      "Daniel Tetteh",
      "FND-24057",
      "17 Jun, 16:28",
      "Updated item description",
      "Successful",
    ],
    [
      "Claim approved",
      "Joana Kumi",
      "CLM-10491",
      "16 Jun, 13:08",
      "Released permitted contact",
      "Successful",
    ],
    [
      "Item marked returned",
      "System Admin",
      "FND-23964",
      "15 Jun, 11:03",
      "Closed active listing",
      "Successful",
    ],
  ];
  return (
    <div className="responsive-table">
      <table>
        <thead>
          <tr>
            <th>Event</th>
            <th>User</th>
            <th>Reference</th>
            <th>Date & time</th>
            <th>Action performed</th>
            <th>Outcome</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {events.map((x) => (
            <tr key={x[2]}>
              <td>
                <b>{x[0]}</b>
              </td>
              <td>{x[1]}</td>
              <td>{x[2]}</td>
              <td>{x[3]}</td>
              <td>{x[4]}</td>
              <td>
                <StatusBadge status={x[5]} />
              </td>
              <td>
                <button className="table-action">
                  <Icon name="eye" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
