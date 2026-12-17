import { Icon } from "../components/Icon";
import { ItemCard } from "../components/ItemCard";
import { Page } from "../components/Page";
import { StatusBadge } from "../components/StatusBadge";
import { itemTypeLabel } from "../lib/format";
import { go, returnToBrowse } from "../lib/router";
import { items } from "../mocks/data";

export function ItemDetail({ itemId }: { itemId: string | null }) {
  const item = items.find((candidate) => candidate.id === itemId);
  if (!item) {
    return (
      <Page route="item">
        <div className="empty-state browse-empty">
          <span>
            <Icon name="alert" size={26} />
          </span>
          <h3>Item unavailable</h3>
          <p>This listing may have been removed, or the item reference is not valid.</p>
          <button className="btn btn-secondary" onClick={returnToBrowse}>
            Return to Browse Items
          </button>
        </div>
      </Page>
    );
  }
  const finderByItem: Record<string, [string, string]> = {
    "FND-24081": ["KM", "Kwame M."],
    "FND-24079": ["NB", "Nana B."],
    "FND-24057": ["EA", "Esi A."],
    "FND-24051": ["JK", "Joana K."],
    "FND-24039": ["DT", "Daniel T."],
    "FND-24028": ["AO", "Ama O."],
    "FND-24021": ["EK", "Elorm K."],
  };
  const [finderInitials, finderName] = finderByItem[item.id] || ["UG", "Verified student"];
  const identifyingDetails: Record<string, string> = {
    Electronics:
      "Brand, model and visible condition are recorded; private identifiers are withheld.",
    "ID Cards": "Personal information on the card is concealed and only used during verification.",
    Bags: "Material, size and exterior features are recorded without revealing the contents.",
    Clothing: "Colour, size and visible design details are included in the report.",
    Books: "Edition and cover condition are recorded; private inscriptions remain hidden.",
    Keys: "The number of keys and lanyard colour are visible; key cuts are not displayed.",
    Accessories: "Material, colour and visible wear are recorded for verification.",
    Other: "Visible colour, size and condition are included in the listing.",
  };
  const related = [...items]
    .filter((candidate) => candidate.id !== item.id)
    .sort((a, b) => Number(b.category === item.category) - Number(a.category === item.category))
    .slice(0, 3);
  return (
    <Page route="item">
      <div className="breadcrumbs">
        <button onClick={() => go("home")}>Home</button>
        <span>/</span>
        <button onClick={returnToBrowse}>Browse Items</button>
        <span>/</span>
        <b>{item.title}</b>
      </div>
      <div className="detail-layout">
        <div className="gallery">
          <div className="main-photo">
            <img src={item.image} alt={item.title} />
          </div>
          <div className="thumbs">
            <button className="active">
              <img src={item.image} alt={`${item.title} thumbnail`} />
            </button>
          </div>
        </div>
        <div className="detail-copy">
          <div className="detail-kicker">
            <span>{item.category}</span>
            <StatusBadge status={itemTypeLabel(item.type)} />
          </div>
          <h1>{item.title}</h1>
          <p className="lead">
            {item.description}{" "}
            {item.type === "found"
              ? "The item is being held securely while ownership is verified."
              : "This report is visible to verified students who may have information about it."}
          </p>
          <dl>
            <div>
              <dt>
                <Icon name="pin" />
                {item.type === "found" ? "Found at" : "Last seen at"}
              </dt>
              <dd>{item.location}</dd>
            </div>
            <div>
              <dt>
                <Icon name="calendar" />
                Date reported
              </dt>
              <dd>{item.date}</dd>
            </div>
            <div>
              <dt>
                <Icon name="file" />
                Listing reference
              </dt>
              <dd>{item.id}</dd>
            </div>
          </dl>
          <div className="question-box">
            <small>Recorded item details</small>
            <b>{identifyingDetails[item.category]}</b>
          </div>
          <div className="finder">
            <span className="avatar">{finderInitials}</span>
            <span>
              <small>Reported by</small>
              <b>
                {finderName}{" "}
                <em>
                  <Icon name="shield" size={14} /> Verified student
                </em>
              </b>
            </span>
          </div>
          {item.type === "found" && (
            <button
              className="btn btn-primary large full"
              onClick={() => go("claim", { id: item.id })}
            >
              Claim This Item <Icon name="arrow" size={18} />
            </button>
          )}
          <div className="privacy-note">
            <Icon name="lock" />
            <p>
              <b>Your privacy is protected.</b> Contact details are only released after a claim is
              approved.
            </p>
          </div>
        </div>
      </div>
      <section className="section related">
        <div className="section-head">
          <h2>Related items</h2>
          <button className="text-link" onClick={() => go("browse")}>
            View all
          </button>
        </div>
        <div className="item-grid three">
          {related.map((i) => (
            <ItemCard key={i.id} item={i} />
          ))}
        </div>
      </section>
    </Page>
  );
}
