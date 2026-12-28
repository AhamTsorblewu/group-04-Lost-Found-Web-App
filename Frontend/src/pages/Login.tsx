import { useState, type FormEvent } from "react";
import { errorMessage } from "../api/client";
import { useAuth } from "../auth/AuthProvider";
import { FormField } from "../components/FormField";
import { Icon } from "../components/Icon";
import { Logo } from "../components/Logo";
import { Page } from "../components/Page";
import { emailPlaceholder, useConfig } from "../config/AppConfig";
import { Banner } from "../components/States";
import { useRedirectWhenSignedIn } from "../hooks/useRedirectWhenSignedIn";
import { go } from "../lib/router";

export function Login({ next }: { next: string | null }) {
  const { signIn, notice } = useAuth();
  const { account } = useConfig();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useRedirectWhenSignedIn(next);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await signIn(email.trim(), password);
    } catch (failure) {
      setError(errorMessage(failure));
      setBusy(false);
    }
  };

  return (
    <Page route="login">
      <div className="verify-wrap">
        <Logo />
        <form className="verify-card" onSubmit={submit}>
          <span className="verify-icon">
            <Icon name="lock" size={32} />
          </span>
          <span className="eyebrow">Student access</span>
          <h1>Sign in to FindIt UG.</h1>
          <p>Post items, submit claims and follow your recoveries.</p>
          {notice && !error && <Banner tone="warning">{notice}</Banner>}
          {error && <Banner tone="error">{error}</Banner>}
          <FormField label="University email" required>
            <input
              type="email"
              autoComplete="email"
              placeholder={emailPlaceholder(account)}
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </FormField>
          <FormField label="Password" required>
            <input
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </FormField>
          <button className="btn btn-primary full" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
          <button
            type="button"
            className="text-link center"
            onClick={() => go("register", { next: next ?? undefined })}
          >
            New here? Create an account
          </button>
        </form>
      </div>
    </Page>
  );
}
