// Loading, empty and error states, using the patterns from the design's "System states" screen
import type { ReactNode } from "react";
import { errorMessage } from "../api/client";
import { Icon } from "./Icon";

export function SkeletonCards({ count = 3, className = "skeleton-grid" }) {
  return (
    <div className={className} aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }, (_, i) => (
        <div className="skeleton-card" key={i}>
          <i />
          <span />
          <span />
          <small />
        </div>
      ))}
    </div>
  );
}

export function Loading({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="loading-state" role="status">
      <span className="spinner" aria-hidden />
      {label}
    </div>
  );
}

export function EmptyState({
  icon = "search",
  title,
  text,
  action,
  className = "",
}: {
  icon?: string;
  title: string;
  text: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`empty-state ${className}`}>
      <span>
        <Icon name={icon} size={26} />
      </span>
      <h3>{title}</h3>
      <p>{text}</p>
      {action}
    </div>
  );
}

export function ErrorState({
  error,
  message,
  onRetry,
  className = "",
}: {
  error?: unknown;
  /** wording for a known situation (e.g. "not found"), instead of a generic one */
  message?: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div role="alert">
      <EmptyState
        className={className}
        icon="alert"
        title="Something went wrong"
        text={message ?? errorMessage(error)}
        action={
          onRetry && (
            <button className="btn btn-secondary" onClick={onRetry}>
              Try again
            </button>
          )
        }
      />
    </div>
  );
}

export function Banner({
  tone,
  children,
}: {
  tone: "success" | "info" | "warning" | "error";
  children: ReactNode;
}) {
  const icon = { success: "check", info: "bell", warning: "alert", error: "alert" }[tone];
  return (
    <div className={`${tone}-banner`} role={tone === "error" ? "alert" : undefined}>
      <Icon name={icon} />
      <p>{children}</p>
    </div>
  );
}
