import { useState, type FormEvent } from "react";
import { register, type Registration } from "../api/auth";
import { ApiError, errorMessage } from "../api/client";
import { useAuth } from "../auth/AuthProvider";
import { FormField } from "../components/FormField";
import { Icon } from "../components/Icon";
import { Logo } from "../components/Logo";
import { Page } from "../components/Page";
import { Banner } from "../components/States";
import { useRedirectWhenSignedIn } from "../hooks/useRedirectWhenSignedIn";
import { go } from "../lib/router";

// Limits mirror Backend/validators: the server remains the authority
const FIELDS: {
  name: keyof Registration;
  label: string;
  type?: string;
  autoComplete?: string;
  placeholder?: string;
  maxLength?: number;
  minLength?: number;
  pattern?: string;
  hint?: string;
}[] = [
  { name: "name", label: "Full name", autoComplete: "name", maxLength: 100 },
  {
    name: "email",
    label: "University email",
    type: "email",
    autoComplete: "email",
    placeholder: "name@st.ug.edu.gh",
  },
  { name: "studentId", label: "Student ID", placeholder: "UG student ID", maxLength: 30 },
  { name: "programme", label: "Programme", placeholder: "BSc. Computer Science", maxLength: 100 },
  {
    name: "phone",
    label: "Phone number",
    type: "tel",
    autoComplete: "tel",
    maxLength: 20,
    pattern: "\\+?[0-9][0-9 \\(\\)\\-]{6,19}",
    hint: "Only shared with the other person once a claim is approved.",
  },
  {
    name: "password",
    label: "Password",
    type: "password",
    autoComplete: "new-password",
    minLength: 8,
    maxLength: 72,
    hint: "At least 8 characters.",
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
          {FIELDS.map(({ name, label, hint, type = "text", ...input }) => (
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
