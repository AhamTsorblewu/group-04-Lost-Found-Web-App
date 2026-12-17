import { useState } from "react";
import { Icon } from "../components/Icon";
import { ItemCard } from "../components/ItemCard";
import { Page } from "../components/Page";
import { SearchBar } from "../components/SearchBar";
import { getHashState } from "../lib/router";
import { items } from "../mocks/data";
import type { ItemType } from "../types/ui";

export function Browse() {
  const initialParams = getHashState().params;
  const [tab, setTab] = useState(initialParams.get("type") || "All Items");
  const [category, setCategory] = useState(initialParams.get("category") || "");
  const [query, setQuery] = useState(initialParams.get("query") || "");
  const [sort, setSort] = useState(initialParams.get("sort") || "Newest first");
  const [showFilters, setShowFilters] = useState(false);

  const syncBrowseUrl = (
    nextCategory = category,
    nextQuery = query,
    nextTab = tab,
    nextSort = sort,
  ) => {
    const params = new URLSearchParams();
    if (nextCategory) params.set("category", nextCategory);
    if (nextQuery.trim()) params.set("query", nextQuery.trim());
    if (nextTab !== "All Items") params.set("type", nextTab);
    if (nextSort !== "Newest first") params.set("sort", nextSort);
    window.history.replaceState(null, "", `#browse${params.size ? `?${params}` : ""}`);
  };

  const normalizedQuery = query.trim().toLowerCase();
  const filtered = items.filter((item) => {
    const selectedType: ItemType | null =
      tab === "Found Items" ? "found" : tab === "Lost Items" ? "lost" : null;
    const matchesTab = selectedType === null || item.type === selectedType;
    const matchesCategory = !category || item.category === category;
    const matchesQuery =
      !normalizedQuery ||
      [item.title, item.category, item.description, item.location, item.id].some((value) =>
        value.toLowerCase().includes(normalizedQuery),
      );
    return matchesTab && matchesCategory && matchesQuery;
  });
  const shown = sort === "Oldest first" ? [...filtered].reverse() : filtered;
  const categories = [
    "Electronics",
    "ID Cards",
    "Bags",
    "Clothing",
    "Books",
    "Keys",
    "Accessories",
    "Other",
  ];

  const clearFilters = () => {
    setCategory("");
    setQuery("");
    setTab("All Items");
    setSort("Newest first");
    window.history.replaceState(null, "", "#browse");
  };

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
        <SearchBar value={query} onChange={setQuery} onSearch={() => syncBrowseUrl()} />
        <button
          className="btn btn-secondary filter-toggle"
          onClick={() => setShowFilters(!showFilters)}
        >
          Filters
        </button>
      </div>
      <div className="tabs">
        {["All Items", "Lost Items", "Found Items"].map((t) => (
          <button
            className={tab === t ? "active" : ""}
            onClick={() => {
              const nextCategory = t === "All Items" ? "" : category;
              setTab(t);
              setCategory(nextCategory);
              syncBrowseUrl(nextCategory, query, t, sort);
            }}
            key={t}
          >
            {t}
            <span>
              {t === "All Items"
                ? items.length
                : items.filter((i) => i.type === (t === "Found Items" ? "found" : "lost")).length}
            </span>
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
            <select
              value={category}
              onChange={(event) => {
                setCategory(event.target.value);
                syncBrowseUrl(event.target.value);
              }}
            >
              <option value="">All categories</option>
              {categories.map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <label>
            Campus location
            <select defaultValue="">
              <option value="">All locations</option>
              <option>Balme Library</option>
            </select>
          </label>
          <label>
            Date reported
            <select defaultValue="">
              <option value="">Any date</option>
              <option>Past 7 days</option>
            </select>
          </label>
          <label>
            Item status
            <select
              value={tab}
              onChange={(event) => {
                setTab(event.target.value);
                syncBrowseUrl(category, query, event.target.value);
              }}
            >
              <option>All Items</option>
              <option>Found Items</option>
              <option>Lost Items</option>
            </select>
          </label>
          <button className="btn btn-dark full" onClick={() => syncBrowseUrl()}>
            Apply Filters
          </button>
        </aside>
        <div className="results">
          {(category || query) && (
            <div className="active-filters">
              <span>Active filters</span>
              {category && (
                <button
                  onClick={() => {
                    setCategory("");
                    syncBrowseUrl("");
                  }}
                >
                  {category} <Icon name="close" size={13} />
                </button>
              )}
              {query && (
                <button
                  onClick={() => {
                    setQuery("");
                    syncBrowseUrl(category, "");
                  }}
                >
                  “{query}” <Icon name="close" size={13} />
                </button>
              )}
              <button className="clear-filter-link" onClick={clearFilters}>
                Clear filters
              </button>
            </div>
          )}
          <div className="results-head">
            <p>
              <b>
                {shown.length} {shown.length === 1 ? "item" : "items"}
              </b>{" "}
              found{category ? ` in ${category}` : ""}
            </p>
            <select
              value={sort}
              onChange={(event) => {
                setSort(event.target.value);
                syncBrowseUrl(category, query, tab, event.target.value);
              }}
            >
              <option>Newest first</option>
              <option>Oldest first</option>
            </select>
          </div>
          {shown.length ? (
            <>
              <div className="item-grid three">
                {shown.map((i) => (
                  <ItemCard key={i.id} item={i} />
                ))}
              </div>
              <div className="pagination">
                <button disabled>Previous</button>
                <button className="active">1</button>
                <button>2</button>
                <button>3</button>
                <button>Next</button>
              </div>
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
