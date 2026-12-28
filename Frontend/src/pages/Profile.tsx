import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { ApiError, errorMessage } from "../api/client";
import { updateMe } from "../api/users";
import { ME_KEY, useAuth } from "../auth/AuthProvider";
import { FormField } from "../components/FormField";
import { Icon } from "../components/Icon";
import { Page } from "../components/Page";
import { Banner } from "../components/States";
import { useConfig } from "../config/AppConfig";
import { StatusBadge } from "../components/StatusBadge";
import { initials } from "../lib/format";
import { isAdmin } from "../lib/roles";
import { go } from "../lib/router";
import type { User } from "../types/api";


// What the backend really does: it always creates these in-app notifications and has no setting
// to turn them off. There is nothing to announce, so that row says so.
const NOTIFICATION_KINDS = [
  { label: "Claim status updates", text: "In-app notifications", always: true },
  { label: "New claims on my listings", text: "In-app notifications", always: true },
  { label: "Dispute and admin updates", text: "In-app notifications", always: true },
  { label: "Platform announcements", text: "There are no platform announcements yet", always: false },
];

function verificationLook(user: User): { badge?: string; text: string } {
  if (isAdmin(user)) return { text: "Administrator" };
  if (user.isVerified) return { badge: "Approved", text: "Verified UG Student" };
  const status = user.verification?.status ?? "none";
  if (status === "pending") return { badge: "Pending Review", text: "Verification pending" };
  if (status === "rejected") return { badge: "Rejected", text: "Verification rejected" };
  return { text: "Not yet verified" };
}

export function Profile() {
  const { user, signOut } = useAuth();
  const { limits } = useConfig();
  const queryClient = useQueryClient();
  const [values, setValues] = useState({
    name: user?.name ?? "",
    programme: user?.programme ?? "",
    phone: user?.phone ?? "",
  });
  const [saved, setSaved] = useState(false);
  const [signOutError, setSignOutError] = useState("");

  const save = useMutation({
    mutationFn: (changes: Partial<typeof values>) => updateMe(changes),
    onSuccess: (updated) => {
      queryClient.setQueryData(ME_KEY, updated);
      setSaved(true);
    },
  });

  if (!user) return null; // the route guard shows the sign-in page
  const look = verificationLook(user);
  const fieldErrors = save.error instanceof ApiError ? save.error.fields : {};
  const set = (key: keyof typeof values) => (e: { target: { value: string } }) => {
    setSaved(false);
    setValues({ ...values, [key]: e.target.value });
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    // Only what changed: admins have no programme, and the server rejects blank values
    const changes = Object.fromEntries(
      (Object.keys(values) as (keyof typeof values)[])
        .filter((key) => values[key].trim() !== (user[key] ?? ""))
        .map((key) => [key, values[key].trim()]),
    );
    if (Object.keys(changes).length) save.mutate(changes);
    else setSaved(true);
  };
  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });

  return (
    <Page
      route="profile"
      title="Profile & Settings"
      subtitle="Manage your FindIt UG account and preferences."
    >
      <div className="settings-layout">
        <aside className="settings-nav">
          <button className="active" onClick={() => scrollTo("profile-info")}>
            <Icon name="user" /> Profile information
          </button>
          <button onClick={() => scrollTo("profile-notifications")}>
            <Icon name="bell" /> Notifications
          </button>
          <button onClick={() => scrollTo("profile-security")}>
            <Icon name="lock" /> Privacy & security
          </button>
          {!isAdmin(user) && (
            <button onClick={() => go("verify")}>
              <Icon name="shield" /> Verification
            </button>
          )}
        </aside>
        <div className="settings-content">
          <form className="panel profile-panel" id="profile-info" onSubmit={onSubmit}>
            <div className="profile-top">
              <span className="avatar big">{initials(user.name)}</span>
              <div>
                <h2>{user.name}</h2>
                {look.badge && <StatusBadge status={look.badge} />}
                <small>{look.text}</small>
              </div>
              <span className="photo-action">
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled
                  aria-describedby="photo-unavailable"
                >
                  Change photo
                </button>
                <small id="photo-unavailable" className="unavailable-note">
                  Not available yet
                </small>
              </span>
            </div>
            {saved && !save.isError && <Banner tone="success">Your profile has been updated.</Banner>}
            {save.isError && !Object.keys(fieldErrors).length && (
              <Banner tone="error">{errorMessage(save.error)}</Banner>
            )}
            <div className="two-fields">
              <FormField label="Full name" required error={fieldErrors.name}>
                <input required maxLength={limits.name} value={values.name} onChange={set("name")} />
              </FormField>
              <FormField label="Student ID" hint="Contact an administrator to change this.">
                <input value={user.studentId ?? "—"} disabled readOnly />
              </FormField>
              <FormField label="University email" hint="Your sign-in email can’t be changed.">
                <input value={user.email} disabled readOnly />
              </FormField>
              <FormField label="Programme" error={fieldErrors.programme}>
                <input maxLength={limits.programme} value={values.programme} onChange={set("programme")} />
              </FormField>
              <FormField
                label="Phone number"
                error={fieldErrors.phone}
                hint="Shared only with the other person once a claim is approved."
              >
                <input type="tel" maxLength={limits.phone} value={values.phone} onChange={set("phone")} />
              </FormField>
            </div>
            <div className="form-actions">
              <button className="btn btn-primary" disabled={save.isPending}>
                {save.isPending ? "Saving…" : "Save changes"}
              </button>
            </div>
          </form>
          <section className="panel" id="profile-notifications">
            <h2>Notification preferences</h2>
            <p className="muted-note">
              Choosing which notifications you receive isn’t available yet. In-app notifications
              about your claims, disputes and listings are always on.
            </p>
            {NOTIFICATION_KINDS.map(({ label, text, always }) => (
              <div className="switch-row" key={label}>
                <span>
                  <b>{label}</b>
                  <small>{text}</small>
                </span>
                <span className={`switch-state ${always ? "on" : ""}`}>
                  {always ? "Always on" : "Not available yet"}
                </span>
              </div>
            ))}
          </section>
          <section className="panel" id="profile-security">
            <h2>Privacy & security</h2>
            <p className="muted-note">
              Changing your password isn’t available yet. Sign out here, especially on a shared
              computer.
            </p>
            {signOutError && <Banner tone="error">{signOutError}</Banner>}
            <div className="claim-actions">
              <button
                className="btn btn-secondary"
                onClick={() => signOut().catch((error) => setSignOutError(errorMessage(error)))}
              >
                <Icon name="lock" size={16} /> Sign out
              </button>
            </div>
          </section>
        </div>
      </div>
    </Page>
  );
}
