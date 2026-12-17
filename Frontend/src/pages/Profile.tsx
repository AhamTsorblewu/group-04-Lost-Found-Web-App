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

const NOT_AVAILABLE = "Not available yet";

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
              <button type="button" className="btn btn-secondary" disabled title={NOT_AVAILABLE}>
                Change photo
              </button>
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
              Preferences aren’t stored yet. You always receive in-app notifications for claims,
              disputes and your listings.
            </p>
            {[
              "Claim status updates",
              "New claims on my listings",
              "Dispute and admin updates",
              "Platform announcements",
            ].map((label, i) => (
              <label className="switch-row" key={label}>
                <span>
                  <b>{label}</b>
                  <small>{i === 3 ? "Occasional important updates" : "Receive in-app notifications"}</small>
                </span>
                <input type="checkbox" defaultChecked={i < 3} disabled title={NOT_AVAILABLE} />
              </label>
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
