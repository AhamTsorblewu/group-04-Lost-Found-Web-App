import { useEffect, useMemo, useState } from "react";

type Route =
  | "home"
  | "browse"
  | "item"
  | "claim"
  | "claim-success"
  | "claims"
  | "claim-detail"
  | "notifications"
  | "profile"
  | "verify"
  | "post"
  | "preview"
  | "post-success"
  | "posted"
  | "manage"
  | "edit"
  | "received"
  | "review"
  | "systems"
  | "admin"
  | "admin-items"
  | "admin-claims"
  | "dispute"
  | "audit";

type Status =
  | "Found"
  | "Lost"
  | "Pending Review"
  | "Approved"
  | "Rejected"
  | "Disputed"
  | "Returned"
  | "Active";

type ItemType = "found" | "lost";

type Item = {
  id: string;
  title: string;
  category: string;
  location: string;
  date: string;
  type: ItemType;
  status: Status;
  description: string;
  image: string;
};

const items: Item[] = [
  {
    id: "FND-24081",
    title: "Black HP Pavilion laptop",
    category: "Electronics",
    location: "Balme Library, 2nd Floor",
    date: "Today, 10:24 AM",
    type: "found",
    status: "Found",
    description: "Black 15-inch laptop in a slim protective sleeve.",
    image: "/assets/items/black-hp-laptop.jpg",
  },
  {
    id: "FND-24079",
    title: "Black wireless earbuds",
    category: "Electronics",
    location: "JQB, Lecture Hall 3",
    date: "Yesterday",
    type: "found",
    status: "Found",
    description: "Compact charging case with one small mark near the hinge.",
    image: "/assets/items/black-wireless-earbuds.jpg",
  },
  {
    id: "LST-24064",
    title: "Brown leather wallet",
    category: "Accessories",
    location: "Mensah Sarbah Hall",
    date: "18 Jun 2025",
    type: "lost",
    status: "Lost",
    description: "Small brown wallet with several cards inside.",
    image: "/assets/items/brown-leather-wallet.jpg",
  },
  {
    id: "FND-24057",
    title: "Casio scientific calculator",
    category: "Electronics",
    location: "School of Engineering",
    date: "17 Jun 2025",
    type: "found",
    status: "Found",
    description: "Dark grey calculator with a transparent cover.",
    image: "/assets/items/scientific-calculator.jpg",
  },
  {
    id: "FND-24051",
    title: "Silver wristwatch",
    category: "Accessories",
    location: "UG Sports Stadium",
    date: "16 Jun 2025",
    type: "found",
    status: "Found",
    description: "Metal strap wristwatch found beside the running track.",
    image: "/assets/items/silver-wristwatch.jpg",
  },
  {
    id: "LST-24045",
    title: "Black campus backpack",
    category: "Bags",
    location: "Volta Hall",
    date: "15 Jun 2025",
    type: "lost",
    status: "Lost",
    description: "Medium backpack with a laptop compartment and side bottle pocket.",
    image: "/assets/items/black-campus-backpack.jpg",
  },
  {
    id: "FND-24039",
    title: "University of Ghana student ID card",
    category: "ID Cards",
    location: "College of Basic and Applied Sciences",
    date: "14 Jun 2025",
    type: "found",
    status: "Found",
    description: "UG student identification card secured in a clear plastic holder.",
    image: "/assets/items/student-id-card.jpg",
  },
  {
    id: "LST-24034",
    title: "Blue UG department hoodie",
    category: "Clothing",
    location: "Commonwealth Hall",
    date: "13 Jun 2025",
    type: "lost",
    status: "Lost",
    description: "Navy blue pullover hoodie with a small department crest on the front.",
    image: "/assets/items/navy-university-hoodie.jpg",
  },
  {
    id: "FND-24028",
    title: "Introduction to Economics textbook",
    category: "Books",
    location: "Akuafo Hall Reading Room",
    date: "12 Jun 2025",
    type: "found",
    status: "Found",
    description: "Hardcover economics textbook with handwritten notes on several pages.",
    image: "/assets/economics-textbook.jpg",
  },
  {
    id: "FND-24021",
    title: "Three keys on a purple lanyard",
    category: "Keys",
    location: "Legon Campus, Night Market",
    date: "11 Jun 2025",
    type: "found",
    status: "Found",
    description: "A set of three metal keys attached to a purple woven lanyard.",
    image: "/assets/items/keys-purple-lanyard.jpg",
  },
  {
    id: "LST-24017",
    title: "Clear reusable water bottle",
    category: "Other",
    location: "Volta Hall Cafeteria",
    date: "10 Jun 2025",
    type: "lost",
    status: "Lost",
    description: "One-litre clear water bottle with a dark green screw-top lid.",
    image: "/assets/items/clear-water-bottle.jpg",
  },
];

const claimRows = [
  {
    ref: "CLM-10528",
    itemId: "FND-24081",
    item: "Black HP Pavilion laptop",
    person: "Ama Owusu",
    date: "18 Jun 2025",
    status: "Pending",
    image: items[0].image,
  },
  {
    ref: "CLM-10519",
    itemId: "FND-24039",
    item: "University of Ghana student ID card",
    person: "Adwoa Asare",
    date: "17 Jun 2025",
    status: "Under Review",
    image: items[6].image,
  },
  {
    ref: "CLM-10491",
    itemId: "FND-24051",
    item: "Silver wristwatch",
    person: "Kojo Mensah",
    date: "16 Jun 2025",
    status: "Approved",
    image: items[4].image,
  },
  {
    ref: "CLM-10472",
    itemId: "FND-24079",
    item: "Black wireless earbuds",
    person: "Esi Nyarko",
    date: "14 Jun 2025",
    status: "Disputed",
    image: items[1].image,
  },
  {
    ref: "CLM-10398",
    itemId: "FND-24057",
    item: "Casio scientific calculator",
    person: "Daniel Tetteh",
    date: "10 Jun 2025",
    status: "Rejected",
    image: items[3].image,
  },
];

const Icon = ({ name, size = 20 }: { name: string; size?: number }) => {
  const paths: Record<string, React.ReactNode> = {
    search: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-4-4" />
      </>
    ),
    bell: (
      <>
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
        <path d="M10 21h4" />
      </>
    ),
    plus: (
      <>
        <path d="M12 5v14M5 12h14" />
      </>
    ),
    chevron: <path d="m9 18 6-6-6-6" />,
    arrow: <path d="m5 12 14 0m-6-6 6 6-6 6" />,
    pin: (
      <>
        <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" />
        <circle cx="12" cy="10" r="2" />
      </>
    ),
    calendar: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M16 3v4M8 3v4M3 10h18" />
      </>
    ),
    upload: (
      <>
        <path d="M12 16V4m-5 5 5-5 5 5" />
        <path d="M5 20h14" />
      </>
    ),
    shield: (
      <>
        <path d="M12 22s8-3 8-10V5l-8-3-8 3v7c0 7 8 10 8 10Z" />
        <path d="m9 12 2 2 4-4" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    user: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21a8 8 0 0 1 16 0" />
      </>
    ),
    grid: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
      </>
    ),
    list: (
      <>
        <path d="M9 6h12M9 12h12M9 18h12" />
        <circle cx="4" cy="6" r="1" />
        <circle cx="4" cy="12" r="1" />
        <circle cx="4" cy="18" r="1" />
      </>
    ),
    file: (
      <>
        <path d="M6 2h9l4 4v16H6Z" />
        <path d="M14 2v5h5M9 13h6M9 17h6" />
      </>
    ),
    lock: (
      <>
        <rect x="4" y="10" width="16" height="11" rx="2" />
        <path d="M8 10V7a4 4 0 0 1 8 0v3" />
      </>
    ),
    more: (
      <>
        <circle cx="5" cy="12" r="1" />
        <circle cx="12" cy="12" r="1" />
        <circle cx="19" cy="12" r="1" />
      </>
    ),
    close: <path d="m6 6 12 12M18 6 6 18" />,
    menu: <path d="M4 6h16M4 12h16M4 18h16" />,
    alert: (
      <>
        <path d="M12 3 2 21h20L12 3Z" />
        <path d="M12 9v5M12 18h.01" />
      </>
    ),
    eye: (
      <>
        <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" />
        <circle cx="12" cy="12" r="2.5" />
      </>
    ),
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {paths[name] || paths.file}
    </svg>
  );
};

function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <button className="brand" onClick={() => go("home")} aria-label="FindIt UG home">
      <span className="logo-mark">
        <svg viewBox="0 0 40 40" aria-hidden>
          <path d="M11 29V12c0-2 1-3 3-3h15M12 19h13M12 29l8-8" />
        </svg>
      </span>
      {!compact && (
        <span>
          FindIt <b>UG</b>
        </span>
      )}
    </button>
  );
}

function getHashState() {
  const [route = "home", query = ""] = window.location.hash.replace("#", "").split("?");
  return { route: route as Route, params: new URLSearchParams(query) };
}

function go(route: Route, params?: Record<string, string | undefined>) {
  if (route === "item" && window.location.hash.startsWith("#browse")) {
    sessionStorage.setItem("findit-browse-return", window.location.hash);
  }
  const query = new URLSearchParams();
  Object.entries(params ?? {}).forEach(([key, value]) => {
    if (value) query.set(key, value);
  });
  window.location.hash = `${route}${query.size ? `?${query.toString()}` : ""}`;
}

function returnToBrowse() {
  window.location.hash = sessionStorage.getItem("findit-browse-return") || "browse";
}

function itemTypeLabel(type: ItemType) {
  return type === "found" ? "Found" : "Lost";
}

function StatusBadge({ status }: { status: Status | string }) {
  const slug = status.toLowerCase().replaceAll(" ", "-");
  return <span className={`status status-${slug}`}>{status}</span>;
}

function Header({ route }: { route: Route }) {
  const [mobile, setMobile] = useState(false);
  const [profile, setProfile] = useState(false);
  const nav: [string, Route][] = [
    ["Home", "home"],
    ["Browse Items", "browse"],
    ["My Claims", "claims"],
    ["My Posted Items", "posted"],
  ];
  return (
    <header className="main-header">
      <div className="header-inner">
        <Logo />
        <nav className={mobile ? "open" : ""}>
          {nav.map(([label, target]) => (
            <button
              key={target}
              className={route === target ? "active" : ""}
              onClick={() => {
                go(target);
                setMobile(false);
              }}
            >
              {label}
            </button>
          ))}
          <button
            className={route === "received" ? "active" : ""}
            onClick={() => {
              go("received");
              setMobile(false);
            }}
          >
            Claims Received
          </button>
        </nav>
        <div className="header-actions">
          <button className="btn btn-primary desktop-action" onClick={() => go("post")}>
            <Icon name="plus" size={17} /> Post a Found Item
          </button>
          <button
            className="icon-btn notification-dot"
            onClick={() => go("notifications")}
            aria-label="Notifications"
          >
            <Icon name="bell" />
          </button>
          <div className="profile-wrap">
            <button
              className="avatar"
              onClick={() => setProfile(!profile)}
              aria-label="Profile menu"
            >
              AA
            </button>
            {profile && (
              <div className="profile-menu">
                <div className="profile-summary">
                  <span className="avatar">AA</span>
                  <span>
                    <b>Adwoa Asare</b>
                    <small>Verified student</small>
                  </span>
                </div>
                <button onClick={() => go("profile")}>
                  <Icon name="user" size={17} /> Profile & settings
                </button>
                <button onClick={() => go("verify")}>
                  <Icon name="shield" size={17} /> Student verification
                </button>
                <button onClick={() => go("admin")}>
                  <Icon name="grid" size={17} /> Admin prototype
                </button>
                <button onClick={() => go("systems")}>
                  <Icon name="file" size={17} /> System states
                </button>
              </div>
            )}
          </div>
          <button className="icon-btn mobile-menu" onClick={() => setMobile(!mobile)}>
            <Icon name="menu" />
          </button>
        </div>
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer>
      <div className="footer-grid">
        <div>
          <Logo />
          <p>Find what you lost. Return what you found.</p>
          <small>Built for the University of Ghana community.</small>
        </div>
        <div>
          <b>Explore</b>
          <button onClick={() => go("browse")}>Browse Items</button>
          <button onClick={() => go("browse", { type: "Lost Items" })}>Lost Items</button>
          <button onClick={() => go("browse", { type: "Found Items" })}>Found Items</button>
        </div>
        <div>
          <b>Contribute</b>
          <button onClick={() => go("post")}>Post a Found Item</button>
          <button onClick={() => go("claims")}>My Claims</button>
          <button onClick={() => go("posted")}>My Posted Items</button>
        </div>
        <div>
          <b>Support</b>
          <button>About</button>
          <button>Help Centre</button>
          <button>Privacy</button>
        </div>
      </div>
      <div className="footer-bottom">
        © 2025 FindIt UG <span>Privacy-conscious campus recovery</span>
      </div>
    </footer>
  );
}

function Page({
  route,
  children,
  title,
  subtitle,
  action,
}: {
  route: Route;
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <>
      <Header route={route} />
      <main>
        {title && (
          <div className="page-heading">
            <div>
              <div className="eyebrow">FindIt UG</div>
              <h1>{title}</h1>
              {subtitle && <p>{subtitle}</p>}
            </div>
            {action}
          </div>
        )}
        {children}
      </main>
      <Footer />
    </>
  );
}

function ItemCard({ item, compact = false }: { item: Item; compact?: boolean }) {
  return (
    <article
      className={`item-card ${compact ? "compact" : ""}`}
      onClick={() => go("item", { id: item.id })}
    >
      <div className="item-image">
        <img src={item.image} alt="" />
        <StatusBadge status={itemTypeLabel(item.type)} />
      </div>
      <div className="item-content">
        <div className="item-kicker">{item.category}</div>
        <h3>{item.title}</h3>
        {!compact && <p>{item.description}</p>}
        <div className="meta">
          <span>
            <Icon name="pin" size={15} />
            {item.location}
          </span>
          <span>
            <Icon name="calendar" size={15} />
            {item.date}
          </span>
        </div>
        <div className="item-actions">
          <button
            className="text-link"
            onClick={(event) => {
              event.stopPropagation();
              go("item", { id: item.id });
            }}
          >
            View details <Icon name="arrow" size={16} />
          </button>
          {item.type === "found" && (
            <button
              className="card-claim"
              onClick={(event) => {
                event.stopPropagation();
                go("claim", { id: item.id });
              }}
            >
              Claim Item
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

function SearchBar({
  onSearch,
  value,
  onChange,
}: {
  onSearch?: () => void;
  value?: string;
  onChange?: (value: string) => void;
}) {
  return (
    <div className="search-bar">
      <Icon name="search" />
      <input
        placeholder="Search for an item, e.g. laptop, keys, ID card..."
        value={value}
        onChange={(event) => onChange?.(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") onSearch?.();
        }}
      />
      <button className="btn btn-primary" onClick={onSearch}>
        Search
      </button>
    </div>
  );
}

function Stat({
  label,
  value,
  note,
  tone = "",
}: {
  label: string;
  value: string;
  note?: string;
  tone?: string;
}) {
  return (
    <div className={`stat-card ${tone}`}>
      <span>{label}</span>
      <strong>{value}</strong>
      {note && <small>{note}</small>}
    </div>
  );
}

function Home() {
  const [homeQuery, setHomeQuery] = useState("");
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
          <div className="floating-card">
            <span className="success-icon">
              <Icon name="check" size={18} />
            </span>
            <span>
              <b>1,248 items reunited</b>
              <small>by the UG community</small>
            </span>
          </div>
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
        <div className="item-grid">
          {items
            .filter((i) => i.type === "found")
            .slice(0, 4)
            .map((i) => (
              <ItemCard key={i.id} item={i} />
            ))}
        </div>
      </section>
      <section className="section">
        <div className="section-head">
          <div>
            <span className="eyebrow">Community watch</span>
            <h2>Recently reported lost</h2>
          </div>
        </div>
        <div className="lost-row">
          {items
            .filter((i) => i.type === "lost")
            .map((i) => (
              <ItemCard key={i.id} item={i} compact />
            ))}
        </div>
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

function Browse() {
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

function ItemDetail({ itemId }: { itemId: string | null }) {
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

const FormField = ({
  label,
  required,
  children,
  hint,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
  hint?: string;
}) => (
  <label className="field">
    <span>
      {label}
      {required && <i>*</i>}
    </span>
    {children}
    {hint && <small>{hint}</small>}
  </label>
);

function UploadBox({ label = "Upload files" }: { label?: string }) {
  const [files, setFiles] = useState<string[]>([]);
  return (
    <div className="upload-box">
      <Icon name="upload" size={28} />
      <b>{label}</b>
      <p>
        Drag and drop files here, or{" "}
        <button onClick={() => setFiles([...files, "ownership-proof.jpg"])}>browse files</button>
      </p>
      <small>JPG, PNG or PDF · Up to 10 MB each</small>
      {files.map((f, i) => (
        <div className="upload-file" key={f + i}>
          <span>
            <Icon name="file" />
            <b>{f}</b>
          </span>
          <span className="upload-done">
            <Icon name="check" size={15} /> Uploaded
          </span>
          <button onClick={() => setFiles(files.filter((_, x) => x !== i))}>
            <Icon name="close" size={16} />
          </button>
        </div>
      ))}
    </div>
  );
}

function ClaimForm({ itemId }: { itemId: string | null }) {
  const [error, setError] = useState(false);
  const item = items.find((candidate) => candidate.id === itemId) || items[0];
  const questions: Record<string, string> = {
    Electronics: "What private identifying detail or device setting can you verify?",
    "ID Cards": "What programme or identifying detail appears on the card?",
    Bags: "What is inside the smallest compartment?",
    Clothing: "What size and private marking can you identify?",
    Books: "What note or marking appears inside the book?",
    Keys: "What does each key open?",
    Accessories: "What unique mark or engraving does the item have?",
    Other: "What unique feature is not visible in the public listing?",
  };
  return (
    <Page
      route="claim"
      title="Claim This Item"
      subtitle="Provide the details needed to verify that this item belongs to you."
    >
      <div className="form-layout">
        <form
          className="form-card"
          onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            if (!form.get("answer") || !form.get("details")) setError(true);
            else go("claim-success");
          }}
        >
          <div className="item-summary">
            <img src={item.image} alt="" />
            <div>
              <span>Claiming</span>
              <h3>{item.title}</h3>
              <p>
                <Icon name="pin" size={14} />
                {item.location} · {item.date}
              </p>
            </div>
          </div>
          <div className="info-banner">
            <Icon name="shield" />
            <p>
              <b>Three layers protect every handover.</b> Your complete claim package is reviewed by
              the finder. Administrators only step in if a claim is disputed.
            </p>
          </div>
          {error && (
            <div className="error-banner">
              <Icon name="alert" />
              <p>
                <b>We couldn’t submit your claim.</b> Answer the secret question and add specific
                item details.
              </p>
            </div>
          )}
          <FormSection
            n="1"
            title="Secret question"
            text="Answer the question created by the finder. The expected answer is never displayed."
          >
            <div className="question-box">
              <small>Finder’s question</small>
              <b>{questions[item.category]}</b>
            </div>
            <FormField label="Your answer" required>
              <input
                name="answer"
                className={error ? "invalid" : ""}
                placeholder="Enter your answer"
              />
            </FormField>
          </FormSection>
          <FormSection
            n="2"
            title="Proof of ownership"
            text="Upload a receipt, serial number, or a photo that connects you to the item."
          >
            <UploadBox label="Add ownership evidence" />
          </FormSection>
          <FormSection
            n="3"
            title="Specific details"
            text="Tell the finder something only the owner is likely to know."
          >
            <FormField label="Distinguishing features" required>
              <textarea
                name="details"
                className={error ? "invalid" : ""}
                placeholder="Describe details that help identify this item, such as stickers, marks, scratches, contents or other unique characteristics."
              />
            </FormField>
            <FormField label="Additional notes (optional)">
              <textarea className="short" placeholder="Anything else that may help the review" />
            </FormField>
          </FormSection>
          <div className="privacy-note">
            <Icon name="lock" />
            <p>
              Claims are reviewed by the finder and may be reviewed by an administrator if disputed.
              Your contact information is never public.
            </p>
          </div>
          <div className="form-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => go("item", { id: item.id })}
            >
              Cancel
            </button>
            <button className="btn btn-primary">
              Submit Claim <Icon name="arrow" size={17} />
            </button>
          </div>
        </form>
        <aside className="help-card">
          <Icon name="shield" size={28} />
          <h3>Tips for a strong claim</h3>
          <ul>
            <li>Be precise, but don’t guess.</li>
            <li>Include clear, relevant evidence.</li>
            <li>Never upload passwords or financial details.</li>
          </ul>
          <small>Average finder review time</small>
          <b>Under 24 hours</b>
        </aside>
      </div>
    </Page>
  );
}

function FormSection({
  n,
  title,
  text,
  children,
}: {
  n: string;
  title: string;
  text: string;
  children: React.ReactNode;
}) {
  return (
    <section className="form-section">
      <div className="form-section-head">
        <span>{n}</span>
        <div>
          <h2>{title}</h2>
          <p>{text}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

function SuccessScreen({ type = "claim" }: { type?: "claim" | "post" }) {
  const isClaim = type === "claim";
  return (
    <Page route={isClaim ? "claim-success" : "post-success"}>
      <div className="success-wrap">
        <div className="success-card">
          <span className="success-hero">
            <Icon name="check" size={34} />
          </span>
          <span className="eyebrow">{isClaim ? "Claim submitted" : "Listing published"}</span>
          <h1>{isClaim ? "Your claim has been submitted!" : "Your item has been posted!"}</h1>
          <p>
            {isClaim
              ? "Your claim has been sent to the finder for review. You’ll receive a notification when there is an update."
              : "Verified students can now discover the listing and submit ownership claims."}
          </p>
          <div className="confirmation-item">
            <img src={items[0].image} alt="" />
            <div>
              <small>{isClaim ? "Claim reference" : "Listing reference"}</small>
              <b>{isClaim ? "CLM-10528" : "FND-24081"}</b>
              <h3>{items[0].title}</h3>
              <span>18 June 2025</span>
            </div>
            <StatusBadge status={isClaim ? "Pending Review" : "Active"} />
          </div>
          <div className="success-actions">
            <button
              className="btn btn-primary"
              onClick={() => (isClaim ? go("claim-detail", { ref: "CLM-10528" }) : go("manage"))}
            >
              {isClaim ? "View Claim" : "View My Listing"}
            </button>
            <button className="btn btn-secondary" onClick={() => go(isClaim ? "browse" : "post")}>
              {isClaim ? "Browse Other Items" : "Post Another Item"}
            </button>
          </div>
          <button className="text-link" onClick={() => go("home")}>
            Return to home
          </button>
        </div>
      </div>
    </Page>
  );
}

function ClaimsDashboard({ received = false }: { received?: boolean }) {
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

function Timeline({ status }: { status: string }) {
  const stagesByStatus: Record<string, { label: string; state: string; note: string }[]> = {
    Pending: [
      { label: "Claim submitted", state: "done", note: "Submission received" },
      { label: "Awaiting review", state: "current", note: "Current stage" },
      { label: "Finder decision", state: "", note: "Upcoming" },
    ],
    "Under Review": [
      { label: "Claim submitted", state: "done", note: "Submission received" },
      { label: "Under review", state: "current", note: "Finder is reviewing" },
      { label: "Finder decision", state: "", note: "Upcoming" },
    ],
    Approved: [
      { label: "Claim submitted", state: "done", note: "Submission received" },
      { label: "Finder review", state: "done", note: "Review completed" },
      { label: "Approved", state: "done", note: "Claim approved" },
    ],
    Rejected: [
      { label: "Claim submitted", state: "done", note: "Submission received" },
      { label: "Finder review", state: "done", note: "Review completed" },
      { label: "Rejected", state: "current result-rejected", note: "Claim rejected" },
    ],
    Disputed: [
      { label: "Claim submitted", state: "done", note: "Submission received" },
      { label: "Finder review", state: "done", note: "Decision recorded" },
      { label: "Disputed", state: "current result-disputed", note: "Escalated" },
      { label: "Admin review", state: "", note: "Upcoming" },
    ],
  };
  const stages = stagesByStatus[status] || stagesByStatus.Pending;
  return (
    <div className="timeline">
      {stages.map((stage, i) => (
        <div className={stage.state} key={stage.label}>
          <span>{stage.state === "done" ? <Icon name="check" size={14} /> : i + 1}</span>
          <div>
            <b>{stage.label}</b>
            <small>{stage.note}</small>
          </div>
        </div>
      ))}
    </div>
  );
}

function ClaimDetail({ claimRef }: { claimRef: string | null }) {
  const claim = claimRows.find((candidate) => candidate.ref === claimRef) || claimRows[0];
  const item = items.find((candidate) => candidate.id === claim.itemId) || items[0];
  const statusMessages: Record<string, [string, string]> = {
    Pending: [
      "Awaiting finder review.",
      "Your claim has been submitted and is waiting for the finder to begin reviewing it.",
    ],
    "Under Review": [
      "Review in progress.",
      "The finder is currently reviewing your verification answers and evidence.",
    ],
    Approved: [
      "Claim approved.",
      "Permitted contact details have been released so you can arrange the return.",
    ],
    Rejected: [
      "Claim rejected.",
      "The finder determined that the submitted evidence did not verify ownership.",
    ],
    Disputed: [
      "Claim under dispute review.",
      "This claim has been escalated and may be reviewed by an administrator.",
    ],
  };
  const [statusTitle, statusText] = statusMessages[claim.status] || statusMessages.Pending;
  return (
    <Page route="claim-detail">
      <div className="breadcrumbs">
        <button onClick={() => go("claims")}>My Claims</button>
        <span>/</span>
        <b>{claim.ref}</b>
      </div>
      <div className="claim-heading">
        <div>
          <StatusBadge status={claim.status} />
          <h1>Claim Details</h1>
          <p>
            Claim <b>{claim.ref}</b> for {item.title}
          </p>
        </div>
        <button className="btn btn-secondary" onClick={() => go("item", { id: item.id })}>
          View item listing
        </button>
      </div>
      <div className="detail-columns">
        <div>
          <div className="panel">
            <h2>Claim progress</h2>
            <Timeline status={claim.status} />
            <div
              className={
                claim.status === "Rejected"
                  ? "error-banner"
                  : claim.status === "Approved"
                    ? "success-banner"
                    : claim.status === "Disputed"
                      ? "warning-banner"
                      : "info-banner"
              }
            >
              <Icon
                name={
                  claim.status === "Approved"
                    ? "check"
                    : claim.status === "Rejected" || claim.status === "Disputed"
                      ? "alert"
                      : "bell"
                }
              />
              <p>
                <b>{statusTitle}</b> {statusText}
              </p>
            </div>
          </div>
          <div className="panel">
            <h2>Your verification package</h2>
            {[
              ["1", "Secret question", "Answer submitted securely"],
              ["2", "Proof of ownership", "1 image uploaded"],
              ["3", "Specific details", `${item.category} identifying details submitted securely`],
            ].map((x) => (
              <div className="verification-row" key={x[0]}>
                <span>{x[0]}</span>
                <div>
                  <b>{x[1]}</b>
                  <p>{x[2]}</p>
                </div>
                <Icon name="check" />
              </div>
            ))}
          </div>
        </div>
        <aside>
          <div className="side-item">
            <img src={item.image} />
            <StatusBadge status={itemTypeLabel(item.type)} />
            <h3>{item.title}</h3>
            <p>{item.category}</p>
            <span>
              <Icon name="pin" size={15} />
              {item.location}
            </span>
          </div>
          <div className="info-banner">
            <Icon name="bell" />
            <p>
              <b>{statusTitle}</b> {statusText}
            </p>
          </div>
        </aside>
      </div>
    </Page>
  );
}

function Notifications() {
  const notes = [
    [
      "shield",
      "Claim under review",
      "Kwame has started reviewing your claim for the HP laptop.",
      "8 minutes ago",
      true,
    ],
    [
      "check",
      "Claim approved",
      "Your ownership claim for the silver wristwatch was approved.",
      "Yesterday",
      true,
    ],
    [
      "file",
      "New claim received",
      "Ama Owusu submitted a claim for your black laptop.",
      "Yesterday",
      false,
    ],
    [
      "alert",
      "Dispute update",
      "An administrator has been assigned to claim CLM-10472.",
      "2 days ago",
      false,
    ],
    [
      "check",
      "Item returned",
      "The wristwatch listing has been marked as returned.",
      "4 days ago",
      false,
    ],
  ];
  return (
    <Page
      route="notifications"
      title="Notifications"
      subtitle="Updates about your listings, claims and account."
      action={<button className="btn btn-secondary">Mark all as read</button>}
    >
      <div className="notification-layout">
        <div className="tabs compact-tabs">
          <button className="active">
            All <span>5</span>
          </button>
          <button>
            Unread <span>2</span>
          </button>
          <button>Claims</button>
          <button>Listings</button>
        </div>
        <div className="notification-list">
          {notes.map((n, i) => (
            <article className={n[4] ? "unread" : ""} key={n[1] as string}>
              <span className={`note-icon note-${i}`}>
                <Icon name={n[0] as string} />
              </span>
              <div>
                <h3>{n[1]}</h3>
                <p>{n[2]}</p>
                <small>{n[3]}</small>
              </div>
              {n[4] && <i />}
              <button
                className="btn btn-secondary"
                onClick={() => go(i === 2 ? "review" : "claim-detail")}
              >
                View
              </button>
            </article>
          ))}
        </div>
      </div>
    </Page>
  );
}

function Profile() {
  return (
    <Page
      route="profile"
      title="Profile & Settings"
      subtitle="Manage your FindIt UG account and preferences."
    >
      <div className="settings-layout">
        <aside className="settings-nav">
          <button className="active">
            <Icon name="user" /> Profile information
          </button>
          <button>
            <Icon name="bell" /> Notifications
          </button>
          <button>
            <Icon name="lock" /> Privacy & security
          </button>
          <button>
            <Icon name="shield" /> Verification
          </button>
        </aside>
        <div className="settings-content">
          <section className="panel profile-panel">
            <div className="profile-top">
              <span className="avatar big">AA</span>
              <div>
                <h2>Adwoa Asare</h2>
                <StatusBadge status="Approved" />
                <small>Verified UG Student</small>
              </div>
              <button className="btn btn-secondary">Change photo</button>
            </div>
            <div className="two-fields">
              <FormField label="Full name">
                <input defaultValue="Adwoa Asare" />
              </FormField>
              <FormField label="Student ID">
                <input defaultValue="UG0000000" disabled />
              </FormField>
              <FormField label="University email">
                <input defaultValue="adwoa.asare@st.ug.edu.gh" />
              </FormField>
              <FormField label="Programme">
                <input defaultValue="BSc. Computer Science" />
              </FormField>
            </div>
            <div className="form-actions">
              <button className="btn btn-primary">Save changes</button>
            </div>
          </section>
          <section className="panel">
            <h2>Notification preferences</h2>
            {[
              "Claim status updates",
              "New claims on my listings",
              "Dispute and admin updates",
              "Platform announcements",
            ].map((x, i) => (
              <label className="switch-row" key={x}>
                <span>
                  <b>{x}</b>
                  <small>
                    {i === 3
                      ? "Occasional important updates"
                      : "Receive email and in-app notifications"}
                  </small>
                </span>
                <input type="checkbox" defaultChecked={i < 3} />
              </label>
            ))}
          </section>
        </div>
      </div>
    </Page>
  );
}

function Verification() {
  const [state, setState] = useState<"form" | "pending" | "success" | "failed">("form");
  return (
    <Page route="verify">
      <div className="verify-wrap">
        <Logo />
        <div className="verify-card">
          {state === "form" && (
            <>
              <span className="verify-icon">
                <Icon name="shield" size={32} />
              </span>
              <span className="eyebrow">Student-only access</span>
              <h1>Verify your student access.</h1>
              <p>
                FindIt UG is restricted to verified University of Ghana students. Enter your
                university details to submit a verification request.
              </p>
              <FormField label="University email" required>
                <input placeholder="name@st.ug.edu.gh" />
              </FormField>
              <FormField label="Student ID" required>
                <input placeholder="UG student ID" />
              </FormField>
              <button className="btn btn-primary full" onClick={() => setState("pending")}>
                Submit for verification
              </button>
              <div className="privacy-note">
                <Icon name="lock" />
                <p>
                  We use these details only to confirm campus eligibility. This prototype does not
                  connect to a university database.
                </p>
              </div>
            </>
          )}
          {state === "pending" && (
            <StateBlock
              icon="calendar"
              title="Verification pending"
              text="Your request has been received. We’ll notify you when your student access has been reviewed."
              action="Show successful state"
              onClick={() => setState("success")}
            />
          )}
          {state === "success" && (
            <StateBlock
              icon="check"
              title="You’re verified"
              text="Your University of Ghana student access is active. You can now browse, post and claim items."
              action="Continue to FindIt UG"
              onClick={() => go("home")}
            />
          )}
          {state === "failed" && (
            <StateBlock
              icon="alert"
              title="We couldn’t verify your access"
              text="The details provided did not match the information required for review. Check your details and try again."
              action="Try again"
              onClick={() => setState("form")}
            />
          )}
          {state === "pending" && (
            <button className="text-link center" onClick={() => setState("failed")}>
              Show unsuccessful state
            </button>
          )}
        </div>
      </div>
    </Page>
  );
}

function StateBlock({
  icon,
  title,
  text,
  action,
  onClick,
}: {
  icon: string;
  title: string;
  text: string;
  action: string;
  onClick: () => void;
}) {
  return (
    <div className="state-block">
      <span className="verify-icon">
        <Icon name={icon} size={32} />
      </span>
      <h1>{title}</h1>
      <p>{text}</p>
      <button className="btn btn-primary" onClick={onClick}>
        {action}
      </button>
    </div>
  );
}

function PostForm({ edit = false }: { edit?: boolean }) {
  return (
    <Page
      route={edit ? "edit" : "post"}
      title={edit ? "Edit Listing" : "Report a Found Item"}
      subtitle={
        edit
          ? "Update the public listing and secure verification settings."
          : "Help someone get their belongings back. Add a few details about what you found."
      }
    >
      <div className="form-layout">
        <form
          className="form-card"
          onSubmit={(e) => {
            e.preventDefault();
            go(edit ? "manage" : "preview");
          }}
        >
          <FormSection
            n="1"
            title="Item information"
            text="Add enough public detail to make the item discoverable, without giving ownership clues away."
          >
            <div className="two-fields">
              <FormField label="Item name" required>
                <input
                  defaultValue={edit ? "Black HP Pavilion laptop" : ""}
                  placeholder="e.g. Black HP laptop"
                />
              </FormField>
              <FormField label="Category" required>
                <select defaultValue={edit ? "Electronics" : ""}>
                  <option value="" disabled>
                    Select category
                  </option>
                  <option>Electronics</option>
                  <option>Accessories</option>
                  <option>Bags</option>
                </select>
              </FormField>
              <FormField label="Date found" required>
                <input type="date" defaultValue={edit ? "2025-06-18" : ""} />
              </FormField>
              <FormField label="Location found" required>
                <input
                  defaultValue={edit ? "Balme Library, 2nd Floor" : ""}
                  placeholder="Building or campus area"
                />
              </FormField>
            </div>
            <FormField label="Public description" required>
              <textarea
                defaultValue={edit ? "Black 15-inch HP laptop in a slim protective sleeve." : ""}
                placeholder="Describe the item without revealing secret ownership details"
              />
            </FormField>
            <FormField label="Distinguishing details (private)">
              <textarea
                className="short"
                placeholder="Private notes that may help you review a claim"
              />
            </FormField>
          </FormSection>
          <FormSection
            n="2"
            title="Item photos"
            text="Add up to five clear photos. Avoid displaying personal information."
          >
            <UploadBox label={edit ? "Replace or add images" : "Add item photos"} />
            {edit && (
              <div className="existing-image">
                <img src={items[0].image} />
                <span>Current cover photo</span>
                <button>
                  <Icon name="close" size={16} />
                </button>
              </div>
            )}
          </FormSection>
          <FormSection
            n="3"
            title="Claim verification setup"
            text="Create a question only the true owner should be able to answer. The answer stays private."
          >
            <div className="secure-section">
              <FormField label="Secret question" required>
                <input
                  defaultValue={edit ? "What sticker is placed beside the laptop’s trackpad?" : ""}
                  placeholder="e.g. What is engraved on the back?"
                />
              </FormField>
              <FormField
                label="Expected answer"
                required
                hint="Encrypted and never shown on the public listing."
              >
                <input
                  type="password"
                  defaultValue={edit ? "verifiedanswer" : ""}
                  placeholder="Enter the expected answer"
                />
              </FormField>
            </div>
          </FormSection>
          <FormSection
            n="4"
            title="Additional information"
            text="Add an optional internal note for your own reference."
          >
            <FormField label="Private notes (optional)">
              <textarea className="short" />
            </FormField>
          </FormSection>
          <div className="form-actions spread">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => go(edit ? "manage" : "home")}
            >
              Cancel
            </button>
            <div>
              {!edit && (
                <button type="button" className="btn btn-secondary">
                  Save Draft
                </button>
              )}
              <button className="btn btn-primary">
                {edit ? "Save Changes" : "Preview Listing"} <Icon name="arrow" size={16} />
              </button>
            </div>
          </div>
        </form>
        <aside className="help-card">
          <Icon name="eye" size={28} />
          <h3>Public vs private</h3>
          <p>
            Public details help students find the listing. Keep specific identifying features and
            the expected answer private.
          </p>
          <hr />
          <small>Estimated completion time</small>
          <b>Less than 2 minutes</b>
        </aside>
      </div>
    </Page>
  );
}

function Preview() {
  return (
    <Page
      route="preview"
      title="Preview your listing"
      subtitle="Check how your item will appear before publishing."
    >
      <div className="warning-banner">
        <Icon name="eye" />
        <p>
          <b>Preview mode.</b> Your listing is not public yet. Secret verification answers are never
          shown here.
        </p>
      </div>
      <div className="detail-layout preview-detail">
        <div className="gallery">
          <div className="main-photo">
            <img src={items[0].image} />
          </div>
        </div>
        <div className="detail-copy">
          <div className="detail-kicker">
            <span>Electronics</span>
            <StatusBadge status="Active" />
          </div>
          <h1>{items[0].title}</h1>
          <p className="lead">{items[0].description}</p>
          <dl>
            <div>
              <dt>
                <Icon name="pin" />
                Found at
              </dt>
              <dd>{items[0].location}</dd>
            </div>
            <div>
              <dt>
                <Icon name="calendar" />
                Date found
              </dt>
              <dd>18 June 2025</dd>
            </div>
          </dl>
          <div className="privacy-note">
            <Icon name="lock" />
            <p>
              The secret question will only be shown inside the claim form. Your expected answer
              remains protected.
            </p>
          </div>
          <div className="preview-actions">
            <button className="btn btn-secondary" onClick={() => go("post")}>
              Edit Details
            </button>
            <button className="btn btn-primary" onClick={() => go("post-success")}>
              Publish Item
            </button>
          </div>
        </div>
      </div>
    </Page>
  );
}

function PostedItems() {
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

function ManageListing() {
  const [returned, setReturned] = useState(false);
  const [modal, setModal] = useState(false);
  return (
    <Page route="manage">
      <div className="breadcrumbs">
        <button onClick={() => go("posted")}>My Posted Items</button>
        <span>/</span>
        <b>FND-24081</b>
      </div>
      <div className="claim-heading">
        <div>
          <StatusBadge status={returned ? "Returned" : "Active"} />
          <h1>{items[0].title}</h1>
          <p>Listing FND-24081 · Posted 18 June 2025</p>
        </div>
        <div className="action-row">
          <button className="btn btn-secondary" onClick={() => go("edit")}>
            Edit Listing
          </button>
          <button className="btn btn-primary" onClick={() => go("received")}>
            View Claims <span className="count">3</span>
          </button>
        </div>
      </div>
      {returned && (
        <div className="success-banner">
          <Icon name="check" />
          <p>
            <b>Item marked as returned.</b> This listing is closed and no longer accepts claims.
          </p>
        </div>
      )}
      <div className="detail-columns manage-columns">
        <div>
          <div className="panel listing-panel">
            <img src={items[0].image} />
            <div className="listing-details">
              <h2>Listing details</h2>
              <p>{items[0].description}</p>
              <dl>
                <div>
                  <dt>Category</dt>
                  <dd>Electronics</dd>
                </div>
                <div>
                  <dt>Found at</dt>
                  <dd>{items[0].location}</dd>
                </div>
                <div>
                  <dt>Date found</dt>
                  <dd>18 June 2025</dd>
                </div>
                <div>
                  <dt>Claims received</dt>
                  <dd>3</dd>
                </div>
              </dl>
            </div>
          </div>
          <div className="panel">
            <div className="section-head">
              <h2>Associated claims</h2>
              <button className="text-link" onClick={() => go("received")}>
                View all
              </button>
            </div>
            {claimRows.slice(0, 2).map((r) => (
              <div className="mini-claim" key={r.ref}>
                <span className="avatar">
                  {r.person
                    .split(" ")
                    .map((x) => x[0])
                    .join("")}
                </span>
                <div>
                  <b>{r.person}</b>
                  <small>
                    {r.ref} · {r.date}
                  </small>
                </div>
                <StatusBadge status={r.status} />
                <button onClick={() => go("review")}>
                  <Icon name="chevron" />
                </button>
              </div>
            ))}
          </div>
        </div>
        <aside>
          <div className="panel">
            <h2>Listing actions</h2>
            <button className="action-option" onClick={() => go("edit")}>
              <Icon name="file" />
              <span>
                <b>Edit listing</b>
                <small>Update public item details</small>
              </span>
              <Icon name="chevron" />
            </button>
            <button
              className="action-option success"
              onClick={() => setModal(true)}
              disabled={returned}
            >
              <Icon name="check" />
              <span>
                <b>Mark as returned</b>
                <small>Close this listing after handover</small>
              </span>
              <Icon name="chevron" />
            </button>
            <button className="action-option danger">
              <Icon name="close" />
              <span>
                <b>Close listing</b>
                <small>Stop accepting new claims</small>
              </span>
              <Icon name="chevron" />
            </button>
          </div>
          <div className="panel">
            <h2>Activity history</h2>
            <div className="activity-mini">
              <i />
              <span>
                <b>New claim received</b>
                <small>Today, 10:42 AM</small>
              </span>
            </div>
            <div className="activity-mini">
              <i />
              <span>
                <b>Listing published</b>
                <small>18 Jun, 9:12 AM</small>
              </span>
            </div>
          </div>
        </aside>
      </div>
      {modal && (
        <Modal title="Mark item as returned?" onClose={() => setModal(false)}>
          <div className="modal-item">
            <img src={items[0].image} />
            <span>
              <b>{items[0].title}</b>
              <small>FND-24081 · Approved claim CLM-10528</small>
            </span>
          </div>
          <p>
            This will close the listing and prevent any new claims. This action will be recorded in
            the audit log.
          </p>
          <FormField label="Return note (optional)">
            <textarea className="short" placeholder="Add a private handover note" />
          </FormField>
          <div className="modal-actions">
            <button className="btn btn-secondary" onClick={() => setModal(false)}>
              Cancel
            </button>
            <button
              className="btn btn-primary"
              onClick={() => {
                setReturned(true);
                setModal(false);
              }}
            >
              Mark as Returned
            </button>
          </div>
        </Modal>
      )}
    </Page>
  );
}

function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal" onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button onClick={onClose}>
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function ReviewClaim() {
  const [modal, setModal] = useState<"approve" | "reject" | "dispute" | null>(null);
  const [decision, setDecision] = useState<string | null>(null);
  if (decision)
    return (
      <Page route="review">
        <div className="success-wrap">
          <div className="success-card">
            <span className={`success-hero ${decision === "Rejected" ? "reject" : ""}`}>
              <Icon name={decision === "Rejected" ? "close" : "check"} size={34} />
            </span>
            <span className="eyebrow">Decision recorded</span>
            <h1>Claim {decision}</h1>
            <p>
              The claimant has been notified.{" "}
              {decision === "Approved"
                ? "Permitted contact details are now available to both parties."
                : "Your review note is included with the decision."}
            </p>
            <div className="confirmation-item">
              <img src={items[0].image} />
              <div>
                <small>CLM-10528</small>
                <h3>{items[0].title}</h3>
                <span>Ama Owusu</span>
              </div>
              <StatusBadge status={decision} />
            </div>
            <button className="btn btn-primary" onClick={() => go("received")}>
              Return to Claims
            </button>
          </div>
        </div>
      </Page>
    );
  return (
    <Page route="review">
      <div className="breadcrumbs">
        <button onClick={() => go("received")}>Claims Received</button>
        <span>/</span>
        <b>CLM-10528</b>
      </div>
      <div className="claim-heading">
        <div>
          <StatusBadge status="Pending Review" />
          <h1>Review Claim</h1>
          <p>Submitted by Ama Owusu · 18 June 2025 at 10:42 AM</p>
        </div>
        <div className="secure-view">
          <Icon name="shield" /> Authorised finder view
        </div>
      </div>
      <div className="review-layout">
        <div>
          <div className="panel review-item">
            <img src={items[0].image} />
            <div>
              <small>ITEM FND-24081</small>
              <h2>{items[0].title}</h2>
              <p>{items[0].description}</p>
              <span>
                <Icon name="pin" size={15} />
                {items[0].location}
              </span>
            </div>
          </div>
          <div className="layer-card">
            <div className="layer-head">
              <span>1</span>
              <div>
                <small>VERIFICATION LAYER 1</small>
                <h2>Secret question</h2>
              </div>
              <StatusBadge status="Pending Review" />
            </div>
            <div className="question-box">
              <small>Question you created</small>
              <b>What sticker is placed beside the laptop’s trackpad?</b>
            </div>
            <div className="answer-box">
              <small>Claimant’s answer</small>
              <p>
                There is a small faded NASA astronaut sticker just below the keyboard, to the right
                of the trackpad.
              </p>
            </div>
            <div className="protected">
              <Icon name="lock" size={16} /> The stored expected answer remains protected.
            </div>
          </div>
          <div className="layer-card">
            <div className="layer-head">
              <span>2</span>
              <div>
                <small>VERIFICATION LAYER 2</small>
                <h2>Proof of ownership</h2>
              </div>
            </div>
            <div className="evidence">
              <img src="https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=800&q=80" />
              <div>
                <b>ownership-photo.jpg</b>
                <small>JPG · 2.4 MB</small>
                <button className="btn btn-secondary">
                  <Icon name="eye" size={16} /> View attachment
                </button>
              </div>
            </div>
          </div>
          <div className="layer-card">
            <div className="layer-head">
              <span>3</span>
              <div>
                <small>VERIFICATION LAYER 3</small>
                <h2>Specific details</h2>
              </div>
            </div>
            <p className="claim-text">
              The laptop has a small dent on the rear-left corner and a purple fabric lining inside
              the sleeve. The user profile photo is a yellow flower. The charger has white tape near
              the connector.
            </p>
            <div className="answer-box">
              <small>Additional note</small>
              <p>
                I can also provide the serial number from my original purchase receipt if needed.
              </p>
            </div>
          </div>
        </div>
        <aside className="decision-panel">
          <div className="panel sticky">
            <h2>Make a decision</h2>
            <p>
              Review all three verification layers before deciding. Every action is audit-logged.
            </p>
            <FormField label="Review note (optional)">
              <textarea className="short" placeholder="Add context for your decision" />
            </FormField>
            <button className="btn btn-success full" onClick={() => setModal("approve")}>
              <Icon name="check" /> Approve Claim
            </button>
            <button className="btn btn-danger-outline full" onClick={() => setModal("reject")}>
              <Icon name="close" /> Reject Claim
            </button>
            <button className="btn btn-secondary full" onClick={() => setModal("dispute")}>
              <Icon name="alert" /> Flag for Admin Review
            </button>
            <div className="privacy-note">
              <Icon name="lock" />
              <p>
                Contact details are released only after approval. FindIt UG does not provide chat or
                delivery.
              </p>
            </div>
          </div>
        </aside>
      </div>
      {modal && (
        <Modal
          title={
            modal === "approve"
              ? "Approve this claim?"
              : modal === "reject"
                ? "Reject this claim?"
                : "Flag for admin review?"
          }
          onClose={() => setModal(null)}
        >
          <div className="modal-item">
            <span className="avatar">AO</span>
            <span>
              <b>Ama Owusu</b>
              <small>CLM-10528 · {items[0].title}</small>
            </span>
          </div>
          <p>
            {modal === "approve"
              ? "Approval releases permitted contact information so both students can arrange the return."
              : modal === "reject"
                ? "The claimant will be notified of your decision. You may add a brief reason."
                : "An administrator will review the full verification package and your notes."}
          </p>
          {modal === "reject" && (
            <FormField label="Rejection note (optional)">
              <textarea className="short" />
            </FormField>
          )}
          <div className="modal-actions">
            <button className="btn btn-secondary" onClick={() => setModal(null)}>
              Cancel
            </button>
            <button
              className={modal === "reject" ? "btn btn-danger" : "btn btn-primary"}
              onClick={() => {
                setDecision(
                  modal === "approve" ? "Approved" : modal === "reject" ? "Rejected" : "Disputed",
                );
                setModal(null);
              }}
            >
              Confirm{" "}
              {modal === "approve" ? "Approval" : modal === "reject" ? "Rejection" : "Escalation"}
            </button>
          </div>
        </Modal>
      )}
    </Page>
  );
}

const adminNav: [string, Route, string][] = [
  ["Overview", "admin", "grid"],
  ["Item Listings", "admin-items", "file"],
  ["Claims", "admin-claims", "shield"],
  ["Disputes", "dispute", "alert"],
  ["Audit Log", "audit", "list"],
  ["Settings", "profile", "user"],
];

function AdminShell({
  route,
  children,
  title,
  subtitle,
}: {
  route: Route;
  children: React.ReactNode;
  title: string;
  subtitle: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="admin-shell">
      <aside className={open ? "open" : ""}>
        <div className="admin-brand">
          <Logo />
          <span>ADMIN</span>
        </div>
        <nav>
          {adminNav.map(([l, r, i]) => (
            <button
              className={route === r ? "active" : ""}
              onClick={() => {
                go(r);
                setOpen(false);
              }}
              key={r}
            >
              <Icon name={i} />
              {l}
              {l === "Disputes" && <span>3</span>}
            </button>
          ))}
        </nav>
        <div className="admin-user">
          <span className="avatar">NA</span>
          <div>
            <b>Nana Addo</b>
            <small>System Administrator</small>
          </div>
        </div>
      </aside>
      <div className="admin-main">
        <header>
          <button className="icon-btn admin-menu" onClick={() => setOpen(!open)}>
            <Icon name="menu" />
          </button>
          <div className="mini-search">
            <Icon name="search" />
            <input placeholder="Search items, claims or users..." />
          </div>
          <button className="icon-btn notification-dot">
            <Icon name="bell" />
          </button>
          <button className="avatar">NA</button>
        </header>
        <main>
          <div className="admin-page-head">
            <div>
              <span className="eyebrow">Administration</span>
              <h1>{title}</h1>
              <p>{subtitle}</p>
            </div>
            <span className="live-chip">
              <i /> System operational
            </span>
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}

function AdminDashboard() {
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

function AdminTable({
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

function AdminListPage({ kind }: { kind: "items" | "claims" }) {
  return (
    <AdminShell
      route={kind === "items" ? "admin-items" : "admin-claims"}
      title={kind === "items" ? "Item Listings" : "Claims Management"}
      subtitle={
        kind === "items"
          ? "Review and manage listings across the FindIt UG platform."
          : "Oversee claims and intervene when disputes or escalations require attention."
      }
    >
      <div className="stats-grid admin-summary">
        {kind === "items" ? (
          <>
            <Stat label="All Listings" value="1,842" />
            <Stat label="Active" value="286" />
            <Stat label="Returned" value="1,248" />
            <Stat label="Flagged" value="7" tone="danger" />
          </>
        ) : (
          <>
            <Stat label="All Claims" value="2,106" />
            <Stat label="Pending" value="42" />
            <Stat label="Approved" value="1,684" />
            <Stat label="Disputed" value="3" tone="danger" />
          </>
        )}
      </div>
      <div className="table-card">
        <div className="table-tools">
          <div className="mini-search">
            <Icon name="search" />
            <input placeholder={`Search ${kind}...`} />
          </div>
          <div>
            <select>
              <option>All statuses</option>
            </select>
            <select>
              <option>All categories</option>
            </select>
            <select>
              <option>Newest first</option>
            </select>
          </div>
        </div>
        <AdminTable type={kind} />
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

function DisputeReview() {
  const [modal, setModal] = useState(false);
  const [done, setDone] = useState(false);
  return (
    <AdminShell
      route="dispute"
      title="Dispute Review"
      subtitle="Review the full claim record and document a fair, auditable decision."
    >
      {done && (
        <div className="success-banner">
          <Icon name="check" />
          <p>
            <b>Decision recorded.</b> Both parties have been notified and the audit log has been
            updated.
          </p>
        </div>
      )}
      <div className="dispute-banner">
        <Icon name="alert" />
        <div>
          <b>Escalated claim · CLM-10472</b>
          <p>Finder rejected the claim; the claimant requested administrator review.</p>
        </div>
        <StatusBadge status="Disputed" />
      </div>
      <div className="review-layout admin-review">
        <div>
          <div className="panel case-summary">
            <div>
              <small>CLAIM REFERENCE</small>
              <b>CLM-10472</b>
            </div>
            <div>
              <small>LISTING</small>
              <b>FND-24079</b>
            </div>
            <div>
              <small>FINDER</small>
              <b>Nana Boateng</b>
            </div>
            <div>
              <small>CLAIMANT</small>
              <b>Esi Nyarko</b>
            </div>
            <div>
              <small>SUBMITTED</small>
              <b>14 Jun 2025</b>
            </div>
          </div>
          <div className="panel review-item">
            <img src={items[1].image} />
            <div>
              <small>ITEM FND-24079</small>
              <h2>{items[1].title}</h2>
              <p>{items[1].description}</p>
              <span>
                <Icon name="pin" size={15} />
                {items[1].location}
              </span>
            </div>
          </div>
          <div className="layer-card">
            <div className="layer-head">
              <span>1</span>
              <div>
                <small>VERIFICATION PACKAGE</small>
                <h2>Secret answer assessment</h2>
              </div>
            </div>
            <div className="answer-box">
              <small>Claimant response</small>
              <p>
                The left earbud has a tiny silver scratch and the Bluetooth name is “Esi’s Buds”.
              </p>
            </div>
          </div>
          <div className="layer-card">
            <div className="layer-head">
              <span>2</span>
              <div>
                <small>SUPPORTING EVIDENCE</small>
                <h2>Proof and identifying details</h2>
              </div>
            </div>
            <div className="evidence">
              <img src={items[1].image} />
              <div>
                <b>purchase-receipt.pdf</b>
                <small>PDF · 1.1 MB</small>
                <button className="btn btn-secondary">View attachment</button>
              </div>
            </div>
          </div>
          <div className="panel">
            <h2>Previous finder decision</h2>
            <div className="error-banner">
              <Icon name="close" />
              <p>
                <b>Rejected on 15 June 2025.</b> “The colour description did not seem exact.”
              </p>
            </div>
            <h3>Dispute reason</h3>
            <p className="claim-text">
              The claimant believes lighting in the listing photo changed the colour and supplied
              the original receipt with a matching serial number.
            </p>
          </div>
        </div>
        <aside className="decision-panel">
          <div className="panel sticky">
            <span className="eyebrow">Administrator decision</span>
            <h2>Resolve dispute</h2>
            <FormField label="Decision">
              <select>
                <option>Approve ownership claim</option>
                <option>Uphold rejection</option>
                <option>Return for additional review</option>
              </select>
            </FormField>
            <FormField label="Internal review notes" required>
              <textarea placeholder="Document the evidence considered and the basis for your decision" />
            </FormField>
            <label className="check-row">
              <input type="checkbox" /> I have reviewed the complete verification package
            </label>
            <button className="btn btn-primary full" onClick={() => setModal(true)}>
              Record Decision
            </button>
            <button className="btn btn-secondary full">Return for Additional Review</button>
          </div>
        </aside>
      </div>
      {modal && (
        <Modal title="Record final decision?" onClose={() => setModal(false)}>
          <p>
            This action will notify both parties and create a permanent audit log entry. The
            decision can only be changed through a new administrative review.
          </p>
          <div className="modal-actions">
            <button className="btn btn-secondary" onClick={() => setModal(false)}>
              Cancel
            </button>
            <button
              className="btn btn-primary"
              onClick={() => {
                setDone(true);
                setModal(false);
              }}
            >
              Confirm Decision
            </button>
          </div>
        </Modal>
      )}
    </AdminShell>
  );
}

function AuditLog() {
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

function Systems() {
  const empty = [
    [
      "search",
      "No items found",
      "Try another search or clear your active filters.",
      "Clear filters",
    ],
    [
      "file",
      "No posted items",
      "When you report a found item, it will appear here.",
      "Post an item",
    ],
    ["shield", "No claims submitted", "You haven’t claimed any items yet.", "Browse items"],
    [
      "bell",
      "You’re all caught up",
      "New claim and listing updates will appear here.",
      "Return home",
    ],
    ["lock", "Permission denied", "You don’t have access to this page.", "Go back"],
    ["alert", "Session expired", "Sign in again to continue securely.", "Sign in"],
  ];
  return (
    <Page
      route="systems"
      title="System states & components"
      subtitle="Shared feedback, loading, empty, error and confirmation patterns."
    >
      <div className="showcase-section">
        <h2>Banners</h2>
        <div className="banner-stack">
          <div className="success-banner">
            <Icon name="check" />
            <p>
              <b>Changes saved.</b> Your listing information is up to date.
            </p>
          </div>
          <div className="info-banner">
            <Icon name="bell" />
            <p>
              <b>Claim under review.</b> You’ll receive a notification when the finder responds.
            </p>
          </div>
          <div className="warning-banner">
            <Icon name="alert" />
            <p>
              <b>Item already returned.</b> This listing no longer accepts new claims.
            </p>
          </div>
          <div className="error-banner">
            <Icon name="close" />
            <p>
              <b>Upload failed.</b> Check your connection and try again.
            </p>
            <button>Retry</button>
          </div>
        </div>
      </div>
      <div className="showcase-section">
        <h2>Empty & error states</h2>
        <div className="state-grid">
          {empty.map((x) => (
            <div className="empty-state" key={x[1]}>
              <span>
                <Icon name={x[0]} size={26} />
              </span>
              <h3>{x[1]}</h3>
              <p>{x[2]}</p>
              <button className="btn btn-secondary">{x[3]}</button>
            </div>
          ))}
        </div>
      </div>
      <div className="showcase-section">
        <h2>Loading states</h2>
        <div className="skeleton-grid">
          {[1, 2, 3].map((i) => (
            <div className="skeleton-card" key={i}>
              <i />
              <span />
              <span />
              <small />
            </div>
          ))}
        </div>
        <div className="upload-progress">
          <span>
            <Icon name="file" />
            <b>ownership-proof.jpg</b>
          </span>
          <div>
            <i />
          </div>
          <em>68%</em>
        </div>
      </div>
      <div className="showcase-section">
        <h2>Status badges</h2>
        <div className="badge-row">
          {[
            "Active",
            "Pending Review",
            "Approved",
            "Rejected",
            "Disputed",
            "Returned",
            "Found",
            "Lost",
          ].map((s) => (
            <StatusBadge key={s} status={s} />
          ))}
        </div>
      </div>
      <div className="showcase-section">
        <h2>Confirmation dialogs</h2>
        <div className="dialog-row">
          <div className="inline-dialog">
            <span>
              <Icon name="alert" />
            </span>
            <h3>Discard unsaved changes?</h3>
            <p>Your edits will not be saved.</p>
            <div>
              <button className="btn btn-secondary">Keep editing</button>
              <button className="btn btn-danger">Discard</button>
            </div>
          </div>
          <div className="inline-dialog">
            <span className="positive">
              <Icon name="check" />
            </span>
            <h3>Action completed</h3>
            <p>The item status has been updated successfully.</p>
            <button className="btn btn-primary">Done</button>
          </div>
        </div>
      </div>
    </Page>
  );
}

export default function App() {
  const [location, setLocation] = useState(window.location.hash || "#home");
  const [routePart, query = ""] = location.replace("#", "").split("?");
  const route = (routePart || "home") as Route;
  const params = new URLSearchParams(query);
  useEffect(() => {
    const handler = () => {
      setLocation(window.location.hash || "#home");
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", handler);
    return () => window.removeEventListener("hashchange", handler);
  }, []);
  const screen = useMemo(() => {
    switch (route) {
      case "home":
        return <Home />;
      case "browse":
        return <Browse key={location} />;
      case "item":
        return <ItemDetail itemId={params.get("id")} />;
      case "claim":
        return <ClaimForm itemId={params.get("id")} />;
      case "claim-success":
        return <SuccessScreen />;
      case "claims":
        return <ClaimsDashboard />;
      case "claim-detail":
        return <ClaimDetail claimRef={params.get("ref")} />;
      case "notifications":
        return <Notifications />;
      case "profile":
        return <Profile />;
      case "verify":
        return <Verification />;
      case "post":
        return <PostForm />;
      case "preview":
        return <Preview />;
      case "post-success":
        return <SuccessScreen type="post" />;
      case "posted":
        return <PostedItems />;
      case "manage":
        return <ManageListing />;
      case "edit":
        return <PostForm edit />;
      case "received":
        return <ClaimsDashboard received />;
      case "review":
        return <ReviewClaim />;
      case "admin":
        return <AdminDashboard />;
      case "admin-items":
        return <AdminListPage kind="items" />;
      case "admin-claims":
        return <AdminListPage kind="claims" />;
      case "dispute":
        return <DisputeReview />;
      case "audit":
        return <AuditLog />;
      case "systems":
        return <Systems />;
      default:
        return <Home />;
    }
  }, [location, route]);
  return screen;
}
