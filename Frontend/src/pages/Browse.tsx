import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { listItems, type ItemFilters } from "../api/items";
import { Icon } from "../components/Icon";
import { ItemCard } from "../components/ItemCard";
import { Page } from "../components/Page";
import { Pagination } from "../components/Pagination";
import { SearchBar } from "../components/SearchBar";
import { ErrorState, SkeletonCards } from "../components/States";
import { plural } from "../lib/format";
import { getHashState } from "../lib/router";
import { CATEGORIES, type Category, type ItemType } from "../types/api";

const TABS: [string, ItemType | undefined][] = [
  ["All Items", undefined],
  ["Lost Items", "lost"],
  ["Found Items", "found"],
];

// Suggestions only: the field accepts any location
const LOCATIONS = [
  "Balme Library",
  "JQB",
  "Night Market",
  "Commonwealth Hall",
  "Legon Hall",
  "Akuafo Hall",
  "Mensah Sarbah Hall",
  "Volta Hall",
  "Great Hall",
  "Central Cafeteria",
];

const DATE_RANGES: [string, string][] = [
  ["", "Any date"],
  ["1", "Past 24 hours"],
  ["7", "Past 7 days"],
  ["30", "Past 30 days"],
];

type Filters = {
  tab: string;
  category: string;
  query: string;
  location: string;
  days: string;
  sort: string;
  page: number;
};

const DEFAULTS: Filters = {
  tab: "All Items",
  category: "",
  query: "",
  location: "",
  days: "",
  sort: "Newest first",
  page: 1,
};

/** Reads filters from the address, ignoring values that aren't valid */
function fromHash(): Filters {
  const p = getHashState().params;
  const tab = p.get("type") ?? "";
  const category = p.get("category") ?? "";
  const days = p.get("days") ?? "";
  return {
    tab: TABS.some(([label]) => label === tab) ? tab : DEFAULTS.tab,
    category: (CATEGORIES as readonly string[]).includes(category) ? category : "",
    query: (p.get("query") ?? "").slice(0, 100),
    location: (p.get("location") ?? "").slice(0, 100),
    days: DATE_RANGES.some(([value]) => value === days) ? days : "",
    sort: p.get("sort") === "Oldest first" ? "Oldest first" : DEFAULTS.sort,
    page: Math.max(1, Math.floor(Number(p.get("page"))) || 1),
  };
}

function toHash(f: Filters) {
  const params = new URLSearchParams();
  if (f.category) params.set("category", f.category);
  if (f.query.trim()) params.set("query", f.query.trim());
  if (f.tab !== DEFAULTS.tab) params.set("type", f.tab);
  if (f.location.trim()) params.set("location", f.location.trim());
  if (f.days) params.set("days", f.days);
  if (f.sort !== DEFAULTS.sort) params.set("sort", f.sort);
  if (f.page > 1) params.set("page", String(f.page));
  return `#browse${params.size ? `?${params}` : ""}`;
}

const useCount = (type?: ItemType) =>
  useQuery({
    queryKey: ["items", "count", type ?? "all"],
    queryFn: async () => (await listItems({ type, limit: 1 })).total,
  }).data;

export function Browse() {
  const [filters, setFilters] = useState(fromHash);
  // what's typed, applied to the results after a short pause
  const [search, setSearch] = useState(filters.query);
  const [place, setPlace] = useState(filters.location);
  const [showFilters, setShowFilters] = useState(false);

  // any change other than paging goes back to the first page
  const update = (patch: Partial<Filters>) =>
    setFilters((current) => ({ ...current, page: 1, ...patch }));

  useEffect(() => {
    window.history.replaceState(null, "", toHash(filters));
  }, [filters]);

  useEffect(() => {
    if (search.trim() === filters.query && place.trim() === filters.location) return;
    const timer = setTimeout(
      () => update({ query: search.trim(), location: place.trim() }),
      400,
    );
    return () => clearTimeout(timer);
  }, [search, place, filters.query, filters.location]);

  const request: ItemFilters = {
    type: TABS.find(([label]) => label === filters.tab)?.[1],
    category: (filters.category || undefined) as Category | undefined,
    q: filters.query || undefined,
    location: filters.location || undefined,
    from: filters.days
      ? new Date(Date.now() - Number(filters.days) * 86_400_000).toISOString().slice(0, 10)
      : undefined,
    sort: filters.sort === "Oldest first" ? "oldest" : "newest",
    page: filters.page,
    limit: 12,
  };
  const results = useQuery({
    queryKey: ["items", request],
    queryFn: () => listItems(request),
    placeholderData: keepPreviousData,
  });
  const counts: Record<string, number | undefined> = {
    "All Items": useCount(),
    "Lost Items": useCount("lost"),
    "Found Items": useCount("found"),
  };

  const applyText = () => update({ query: search.trim(), location: place.trim() });
  const clearFilters = () => {
    setSearch("");
    setPlace("");
    setFilters(DEFAULTS);
  };
  const { category, query, location, tab, days } = filters;
  const total = results.data?.total ?? 0;

  return (
    <Page
      route="browse"
      title={category ? `${category} Items` : "Browse Items"}
      subtitle={
        category
          ? `Explore ${category.toLowerCase()} reported by the University of Ghana community.`
          : "Explore items reported by the University of Ghana community."
      }
    >
      <div className="browse-tools">
        <SearchBar value={search} onChange={setSearch} onSearch={applyText} />
        <button
          className="btn btn-secondary filter-toggle"
          onClick={() => setShowFilters(!showFilters)}
        >
          Filters
        </button>
      </div>
      <div className="tabs">
        {TABS.map(([t]) => (
          <button
            className={tab === t ? "active" : ""}
            onClick={() => update({ tab: t, category: t === "All Items" ? "" : category })}
            key={t}
          >
            {t}
            <span>{counts[t] ?? "–"}</span>
          </button>
        ))}
      </div>
      <div className="browse-layout">
        <aside className={showFilters ? "show" : ""}>
          <div className="filter-title">
            <h3>Filters</h3>
            <button onClick={clearFilters}>Clear all</button>
          </div>
          <label>
            Category
            <select value={category} onChange={(e) => update({ category: e.target.value })}>
              <option value="">All categories</option>
              {CATEGORIES.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <label>
            Campus location
            <input
              list="campus-locations"
              value={place}
              maxLength={100}
              placeholder="All locations"
              onChange={(e) => setPlace(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && applyText()}
            />
            <datalist id="campus-locations">
              {LOCATIONS.map((value) => (
                <option key={value} value={value} />
              ))}
            </datalist>
          </label>
          <label>
            Date reported
            <select value={days} onChange={(e) => update({ days: e.target.value })}>
              {DATE_RANGES.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Item status
            <select value={tab} onChange={(e) => update({ tab: e.target.value })}>
              {TABS.map(([t]) => (
                <option key={t}>{t}</option>
              ))}
            </select>
          </label>
          <button
            className="btn btn-dark full"
            onClick={() => {
              applyText();
              setShowFilters(false);
            }}
          >
            Apply Filters
          </button>
        </aside>
        <div className="results">
          {(category || query || location || days) && (
            <div className="active-filters">
              <span>Active filters</span>
              {category && (
                <button onClick={() => update({ category: "" })}>
                  {category} <Icon name="close" size={13} />
                </button>
              )}
              {query && (
                <button
                  onClick={() => {
                    setSearch("");
                    update({ query: "" });
                  }}
                >
                  “{query}” <Icon name="close" size={13} />
                </button>
              )}
              {location && (
                <button
                  onClick={() => {
                    setPlace("");
                    update({ location: "" });
                  }}
                >
                  {location} <Icon name="close" size={13} />
                </button>
              )}
              {days && (
                <button onClick={() => update({ days: "" })}>
                  {DATE_RANGES.find(([value]) => value === days)?.[1]}{" "}
                  <Icon name="close" size={13} />
                </button>
              )}
              <button className="clear-filter-link" onClick={clearFilters}>
                Clear filters
              </button>
            </div>
          )}
          <div className="results-head">
            <p>
              <b>{results.data ? plural(total, "item") : "Searching…"}</b>{" "}
              {results.data && `found${category ? ` in ${category}` : ""}`}
            </p>
            <select value={filters.sort} onChange={(e) => update({ sort: e.target.value })}>
              <option>Newest first</option>
              <option>Oldest first</option>
            </select>
          </div>
          {results.isPending ? (
            <SkeletonCards count={6} />
          ) : results.isError ? (
            <ErrorState error={results.error} onRetry={() => results.refetch()} />
          ) : results.data.items.length ? (
            <>
              <div className="item-grid three">
                {results.data.items.map((i) => (
                  <ItemCard key={i._id} item={i} />
                ))}
              </div>
              <Pagination
                page={filters.page}
                pages={results.data.pages}
                onChange={(page) => {
                  update({ page });
                  window.scrollTo(0, 0);
                }}
              />
            </>
          ) : (
            <div className="empty-state browse-empty">
              <span>
                <Icon name="search" size={26} />
              </span>
              <h3>No items found</h3>
              <p>Try another search term or clear your active filters.</p>
              <button className="btn btn-secondary" onClick={clearFilters}>
                Clear filters
              </button>
            </div>
          )}
        </div>
      </div>
    </Page>
  );
}
