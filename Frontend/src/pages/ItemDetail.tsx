import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ApiError } from "../api/client";
import { getMyClaims } from "../api/claims";
import { getItem, getRelated } from "../api/items";
import { useAuth } from "../auth/AuthProvider";
import { Icon } from "../components/Icon";
import { ItemCard } from "../components/ItemCard";
import { Page } from "../components/Page";
import { Banner, ErrorState, Loading } from "../components/States";
import { StatusBadge } from "../components/StatusBadge";
import {
  coverImage,
  photoUrl,
  formatDate,
  initials,
  isOwnItem,
  itemTypeLabel,
  shortName,
} from "../lib/format";
import { go, returnToBrowse } from "../lib/router";
import type { Category, Item } from "../types/api";

const IDENTIFYING_DETAILS: Record<Category, string> = {
  Electronics: "Brand, model and visible condition are recorded; private identifiers are withheld.",
  "ID Cards": "Personal information on the card is concealed and only used during verification.",
  Bags: "Material, size and exterior features are recorded without revealing the contents.",
  Clothing: "Colour, size and visible design details are included in the report.",
  Books: "Edition and cover condition are recorded; private inscriptions remain hidden.",
  Keys: "The number of keys and lanyard colour are visible; key cuts are not displayed.",
  Accessories: "Material, colour and visible wear are recorded for verification.",
  Other: "Visible colour, size and condition are included in the listing.",
};

function Unavailable() {
  return (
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
  );
}

function Gallery({ item }: { item: Item }) {
  const images = item.images.length ? item.images.map(photoUrl) : [coverImage(item)];
  const [selected, setSelected] = useState(0);
  return (
    <div className="gallery">
      <div className="main-photo">
        <img src={images[selected] ?? images[0]} alt={item.title} />
      </div>
      <div className="thumbs">
        {images.map((src, i) => (
          <button
            key={src}
            className={i === selected ? "active" : ""}
            onClick={() => setSelected(i)}
            aria-label={`Photo ${i + 1}`}
          >
            <img src={src} alt="" />
          </button>
        ))}
      </div>
    </div>
  );
}

export function ItemDetail({ itemId }: { itemId: string | null }) {
  const { user } = useAuth();
  const query = useQuery({
    queryKey: ["item", itemId],
    queryFn: () => getItem(itemId!),
    enabled: Boolean(itemId),
  });
  // Whether the signed-in user already claimed this item
  const myClaims = useQuery({
    queryKey: ["claims", "mine"],
    queryFn: () => getMyClaims(),
    enabled: Boolean(user),
  });
  const related = useQuery({
    queryKey: ["items", "related", itemId],
    queryFn: () => getRelated(itemId!),
    enabled: query.isSuccess,
  });

  const missing =
    !itemId ||
    (query.error instanceof ApiError && [400, 404].includes(query.error.status));
  if (missing || !query.data) {
    return (
      <Page route="item">
        {missing ? (
          <Unavailable />
        ) : query.isError ? (
          <ErrorState error={query.error} onRetry={() => query.refetch()} />
        ) : (
          <Loading />
        )}
      </Page>
    );
  }

  const item = query.data;
  const myClaim = myClaims.data?.find((claim) => claim.item?._id === item._id);
  const poster = typeof item.postedBy === "string" ? null : item.postedBy;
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
        <Gallery item={item} />
        <div className="detail-copy">
          <div className="detail-kicker">
            <span>{item.category}</span>
            <StatusBadge status={itemTypeLabel(item.type)} />
          </div>
          <h1>{item.title}</h1>
          <p className="lead">
            {item.description}{" "}
            {item.status === "active" &&
              (item.type === "found"
                ? "The item is being held securely while ownership is verified."
                : "This report is visible to anyone browsing FindIt UG.")}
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
                {item.type === "found" ? "Date found" : "Date lost"}
              </dt>
              <dd>{formatDate(item.date)}</dd>
            </div>
            <div>
              <dt>
                <Icon name="file" />
                Listing reference
              </dt>
              <dd>{item.ref}</dd>
            </div>
          </dl>
          <div className="question-box">
            <small>Recorded item details</small>
            <b>{IDENTIFYING_DETAILS[item.category]}</b>
          </div>
          {poster?.name && (
            <div className="finder">
              <span className="avatar">{initials(poster.name)}</span>
              <span>
                <small>Reported by</small>
                <b>
                  {shortName(poster.name)}{" "}
                  {poster.isVerified && (
                    <em>
                      <Icon name="shield" size={14} /> Verified student
                    </em>
                  )}
                </b>
              </span>
            </div>
          )}
          {item.status !== "active" && (
            <Banner tone="warning">
              <b>
                {item.status === "returned" ? "Item already returned." : "Claim approved."}
              </b>{" "}
              This listing no longer accepts new claims.
            </Banner>
          )}
          {isOwnItem(item, user) ? (
            <button
              className="btn btn-secondary large full"
              onClick={() => go("manage", { id: item._id })}
            >
              Manage your listing <Icon name="arrow" size={18} />
            </button>
          ) : myClaim ? (
            <button
              className="btn btn-secondary large full"
              onClick={() => go("claim-detail", { ref: myClaim.ref })}
            >
              You claimed this item · View claim {myClaim.ref}
            </button>
          ) : (
            item.type === "found" &&
            item.status === "active" && (
            <button
              className="btn btn-primary large full"
              onClick={() => go("claim", { id: item._id })}
            >
              Claim This Item <Icon name="arrow" size={18} />
            </button>
            )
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
      {!!related.data?.length && (
        <section className="section related">
          <div className="section-head">
            <h2>Related items</h2>
            <button className="text-link" onClick={() => go("browse")}>
              View all
            </button>
          </div>
          <div className="item-grid three">
            {related.data.map((i) => (
              <ItemCard key={i._id} item={i} />
            ))}
          </div>
        </section>
      )}
    </Page>
  );
}
