import { useState, type FormEvent } from "react";
import { register, type Registration } from "../api/auth";
import { ApiError, errorMessage } from "../api/client";
import { useAuth } from "../auth/AuthProvider";
import { FormField } from "../components/FormField";
import { Icon } from "../components/Icon";
import { Logo } from "../components/Logo";
import { Page } from "../components/Page";
import { emailPlaceholder, useConfig } from "../config/AppConfig";
import type { AppConfig } from "../types/api";
import { Banner } from "../components/States";
import { useRedirectWhenSignedIn } from "../hooks/useRedirectWhenSignedIn";
import { go } from "../lib/router";

// The limits come from the server (GET /api/config), which remains the authority
type Field = {
  name: keyof Registration;
  label: string;
  type?: string;
  autoComplete?: string;
  placeholder?: string;
  maxLength?: number;
  minLength?: number;
  pattern?: string;
  hint?: string;
};

const registrationFields = ({ limits, account }: AppConfig): Field[] => [
  { name: "name", label: "Full name", autoComplete: "name", maxLength: limits.name },
  {
    name: "email",
    label: "University email",
    type: "email",
    autoComplete: "email",
    placeholder: emailPlaceholder(account),
  },
  { name: "studentId", label: "Student ID", placeholder: "UG student ID", maxLength: limits.studentId },
  { name: "programme", label: "Programme", placeholder: "BSc. Computer Science", maxLength: limits.programme },
  {
    name: "phone",
    label: "Phone number",
    type: "tel",
    autoComplete: "tel",
    maxLength: limits.phone,
    pattern: limits.phonePattern,
    hint: "Only shared with the other person once a claim is approved.",
  },
  {
    name: "password",
    label: "Password",
    type: "password",
    autoComplete: "new-password",
    minLength: limits.passwordMin,
    maxLength: limits.passwordMax,
    hint: `At least ${limits.passwordMin} characters.`,
  },
];

const EMPTY: Registration = {
  name: "",
  email: "",
  studentId: "",
  programme: "",
  phone: "",
  password: "",
};

export function Register({ next }: { next: string | null }) {
  const { signIn } = useAuth();
  const config = useConfig();
  const fields = registrationFields(config);
  const [values, setValues] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  useRedirectWhenSignedIn(next);

  const fieldErrors = error instanceof ApiError ? error.fields : {};

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await register(values);
    } catch (failure) {
      setError(failure);
      setBusy(false);
      return;
    }
    try {
      await signIn(values.email.trim(), values.password);
    } catch {
      // The account exists, so send them to sign in rather than to submit again
      go("login", { next: next ?? undefined });
    }
  };

  return (
    <Page route="register">
      <div className="verify-wrap">
        <Logo />
        <form className="verify-card" onSubmit={submit}>
          <span className="verify-icon">
            <Icon name="user" size={32} />
          </span>
          <span className="eyebrow">Student access</span>
          <h1>Create your account.</h1>
          <p>FindIt UG is for the University of Ghana community.</p>
          {error !== null && !Object.keys(fieldErrors).length && (
            <Banner tone="error">{errorMessage(error)}</Banner>
          )}
          {fields.map(({ name, label, hint, type = "text", ...input }) => (
            <FormField key={name} label={label} hint={hint} error={fieldErrors[name]} required>
              <input
                {...input}
                type={type}
                required
                aria-invalid={Boolean(fieldErrors[name])}
                value={values[name]}
                onChange={(e) => setValues({ ...values, [name]: e.target.value })}
              />
            </FormField>
          ))}
          <button className="btn btn-primary full" disabled={busy}>
            {busy ? "Creating account…" : "Create account"}
          </button>
          <button
            type="button"
            className="text-link center"
            onClick={() => go("login", { next: next ?? undefined })}
          >
            Already registered? Sign in
          </button>
        </form>
      </div>
    </Page>
  );
}
