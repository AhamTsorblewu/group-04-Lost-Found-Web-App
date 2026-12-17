import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { listNotifications, markAllRead, markRead } from "../api/notifications";
import { errorMessage } from "../api/client";
import { Icon } from "../components/Icon";
import { Page } from "../components/Page";
import { Pagination } from "../components/Pagination";
import { Banner, EmptyState, ErrorState, Loading } from "../components/States";
import { useNotificationSummary } from "../hooks/useUnreadCount";
import { timeAgo } from "../lib/format";
import { describeNotification, notificationTarget } from "../lib/notifications";
import { go } from "../lib/router";
import type { AppNotification } from "../types/api";

type Tab = "all" | "unread" | "claims" | "listings";
const PAGE_SIZE = 20;
const TONE_CLASS = { info: "", good: "note-1", bad: "note-3" };

export function Notifications() {
  const queryClient = useQueryClient();
  const summary = useNotificationSummary();
  const [tab, setTab] = useState<Tab>("all");
  const [page, setPage] = useState(1);

  const query = useQuery({
    queryKey: ["notifications", "list", tab === "unread", page],
    queryFn: () =>
      listNotifications({ unread: tab === "unread" ? "true" : undefined, page, limit: PAGE_SIZE }),
    placeholderData: (previous) => previous,
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["notifications"] });
  const readOne = useMutation({ mutationFn: markRead, onSuccess: refresh });
  const readAll = useMutation({ mutationFn: markAllRead, onSuccess: refresh });

  // "Claims" and "Listings" narrow down the page that was loaded
  const shown = (query.data?.notifications ?? []).filter(
    (n) => tab === "all" || tab === "unread" || describeNotification(n.type).group === tab,
  );

  const open = (n: AppNotification) => {
    const target = notificationTarget(n.link);
    if (!n.read) readOne.mutate(n._id);
    if (target) go(target.route, target.params);
  };

  const TABS: [Tab, string, number | undefined][] = [
    ["all", "All", summary.total],
    ["unread", "Unread", summary.unread],
    ["claims", "Claims", undefined],
    ["listings", "Listings", undefined],
  ];

  return (
    <Page
      route="notifications"
      title="Notifications"
      subtitle="Updates about your listings, claims and account."
      action={
        <button
          className="btn btn-secondary"
          disabled={readAll.isPending || summary.unread === 0}
          onClick={() => readAll.mutate()}
        >
          Mark all as read
        </button>
      }
    >
      <div className="notification-layout">
        <div className="tabs compact-tabs" role="tablist">
          {TABS.map(([id, label, count]) => (
            <button
              key={id}
              role="tab"
              aria-selected={tab === id}
              className={tab === id ? "active" : ""}
              onClick={() => {
                setTab(id);
                setPage(1);
              }}
            >
              {label}
              {count !== undefined && <span>{count}</span>}
            </button>
          ))}
        </div>
        {(readOne.isError || readAll.isError) && (
          <Banner tone="error">{errorMessage(readOne.error ?? readAll.error)}</Banner>
        )}
        {query.isError ? (
          <ErrorState error={query.error} onRetry={() => query.refetch()} />
        ) : query.isPending ? (
          <Loading label="Loading notifications…" />
        ) : shown.length === 0 ? (
          <EmptyState
            icon="bell"
            title={tab === "unread" ? "You're all caught up" : "No notifications here"}
            text={
              tab === "unread"
                ? "There is nothing new to read."
                : "Updates about your listings and claims will appear here."
            }
          />
        ) : (
          <div className="notification-list">
            {shown.map((n) => {
              const look = describeNotification(n.type);
              const target = notificationTarget(n.link);
              return (
                <article className={n.read ? "" : "unread"} key={n._id}>
                  <span className={`note-icon ${TONE_CLASS[look.tone]}`}>
                    <Icon name={look.icon} />
                  </span>
                  <div>
                    <h3>{look.title}</h3>
                    <p>{n.message}</p>
                    <small>{timeAgo(n.createdAt)}</small>
                  </div>
                  {!n.read && <i aria-label="Unread" />}
                  {(target || !n.read) && (
                    <button className="btn btn-secondary" onClick={() => open(n)}>
                      {target ? "View" : "Mark as read"}
                    </button>
                  )}
                </article>
              );
            })}
          </div>
        )}
        <Pagination page={page} pages={query.data?.pages ?? 1} onChange={setPage} />
      </div>
    </Page>
  );
}
