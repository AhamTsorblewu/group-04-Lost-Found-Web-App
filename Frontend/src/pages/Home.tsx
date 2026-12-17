import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { listItems } from "../api/items";
import { getStats } from "../api/stats";
import { Icon } from "../components/Icon";
import { ItemCard } from "../components/ItemCard";
import { Page } from "../components/Page";
import { SearchBar } from "../components/SearchBar";
import { EmptyState, ErrorState, SkeletonCards } from "../components/States";
import { plural } from "../lib/format";
import { go } from "../lib/router";

export function Home() {
  const [homeQuery, setHomeQuery] = useState("");
  const stats = useQuery({ queryKey: ["stats"], queryFn: getStats });
  const found = useQuery({
    queryKey: ["items", { type: "found", limit: 4 }],
    queryFn: () => listItems({ type: "found", limit: 4 }),
  });
  const lost = useQuery({
    queryKey: ["items", { type: "lost", limit: 4 }],
    queryFn: () => listItems({ type: "lost", limit: 4 }),
  });
  const categories = [
    ["Electronics", "file"],
    ["ID Cards", "user"],
    ["Bags", "grid"],
    ["Clothing", "file"],
    ["Books", "file"],
    ["Keys", "lock"],
    ["Accessories", "eye"],
    ["Other", "more"],
  ];
  return (
    <Page route="home">
      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow">Verified campus lost & found</div>
          <h1>
            Lost something
            <br />
            on campus?
          </h1>
          <p>
            Your campus community might have found it. Search lost and found items or report
            something you’ve discovered.
          </p>
          <SearchBar
            value={homeQuery}
            onChange={setHomeQuery}
            onSearch={() => go("browse", { query: homeQuery })}
          />
          <div className="hero-actions">
            <button className="btn btn-secondary" onClick={() => go("browse")}>
              Browse Items
            </button>
            <button className="btn btn-dark" onClick={() => go("post")}>
              <Icon name="plus" size={17} /> Report a Found Item
            </button>
          </div>
        </div>
        <div className="hero-image">
          <img
            src="/assets/findit-hero.jpg"
            alt="Student belongings arranged on a campus study table"
          />
          {stats.data && (
            <div className="floating-card">
              <span className="success-icon">
                <Icon name="check" size={18} />
              </span>
              <span>
                <b>{plural(stats.data.itemsReunited, "item")} reunited</b>
                <small>by the UG community</small>
              </span>
            </div>
          )}
        </div>
      </section>
      <section className="section">
        <div className="section-head">
          <div>
            <span className="eyebrow">Browse by category</span>
            <h2>What are you looking for?</h2>
          </div>
        </div>
        <div className="categories">
          {categories.map(([c, i]) => (
            <button key={c} onClick={() => go("browse", { category: c })}>
              <span>
                <Icon name={i} />
              </span>
              {c}
              <Icon name="chevron" size={16} />
            </button>
          ))}
        </div>
      </section>
      <section className="section surface">
        <div className="section-head">
          <div>
            <span className="eyebrow">Latest listings</span>
            <h2>Recently found</h2>
          </div>
          <button className="text-link" onClick={() => go("browse")}>
            View all <Icon name="arrow" size={16} />
          </button>
        </div>
        {found.isPending ? (
          <SkeletonCards count={4} className="item-grid" />
        ) : found.isError ? (
          <ErrorState error={found.error} onRetry={() => found.refetch()} />
        ) : found.data.items.length === 0 ? (
          <EmptyState
            icon="file"
            title="No found items yet"
            text="When someone reports a found item, it will appear here."
          />
        ) : (
          <div className="item-grid">
            {found.data.items.map((i) => (
              <ItemCard key={i._id} item={i} />
            ))}
          </div>
        )}
      </section>
      <section className="section">
        <div className="section-head">
          <div>
            <span className="eyebrow">Community watch</span>
            <h2>Recently reported lost</h2>
          </div>
        </div>
        {lost.isPending ? (
          <SkeletonCards count={2} className="lost-row" />
        ) : lost.isError ? (
          <ErrorState error={lost.error} onRetry={() => lost.refetch()} />
        ) : lost.data.items.length === 0 ? (
          <EmptyState
            icon="search"
            title="No lost items reported"
            text="Lost item reports from students will appear here."
          />
        ) : (
          <div className="lost-row">
            {lost.data.items.map((i) => (
              <ItemCard key={i._id} item={i} compact />
            ))}
          </div>
        )}
      </section>
      <section className="section how">
        <div className="center-head">
          <span className="eyebrow">Simple and secure</span>
          <h2>How FindIt UG works</h2>
          <p>Three steps, one safer way to recover belongings on campus.</p>
        </div>
        <div className="step-grid">
          {[
            [
              "01",
              "Search for your item",
              "Browse verified listings and filter by category, date or campus location.",
            ],
            [
              "02",
              "Verify ownership",
              "Answer the finder’s secret question and submit proof and specific details.",
            ],
            [
              "03",
              "Arrange the return",
              "Once approved, permitted contact details are privately released.",
            ],
          ].map((x) => (
            <div className="step-card" key={x[0]}>
              <span>{x[0]}</span>
              <h3>{x[1]}</h3>
              <p>{x[2]}</p>
            </div>
          ))}
        </div>
      </section>
      <section className="trust">
        <div>
          <span className="eyebrow light">Trust and safety</span>
          <h2>Built for a safer campus community.</h2>
        </div>
        <div className="trust-list">
          {[
            ["shield", "Verified UG students"],
            ["lock", "Triple-layer verification"],
            ["eye", "Privacy-conscious sharing"],
            ["list", "Structured item tracking"],
          ].map((x) => (
            <span key={x[1]}>
              <Icon name={x[0]} />
              {x[1]}
            </span>
          ))}
        </div>
      </section>
    </Page>
  );
}
