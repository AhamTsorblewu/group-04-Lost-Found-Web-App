import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { ApiError, errorMessage } from "../api/client";
import { submitVerification } from "../api/users";
import { ME_KEY, useAuth } from "../auth/AuthProvider";
import { FormField } from "../components/FormField";
import { Icon } from "../components/Icon";
import { Logo } from "../components/Logo";
import { Page } from "../components/Page";
import { StateBlock } from "../components/StateBlock";
import { Banner } from "../components/States";
import { UploadBox } from "../components/UploadBox";
import { useConfig } from "../config/AppConfig";
import { formatDateTime } from "../lib/format";
import { isAdmin } from "../lib/roles";
import { go } from "../lib/router";

export function Verification({ required = false }: { required?: boolean }) {
  const { user } = useAuth();
  const { uploads, account } = useConfig();
  const queryClient = useQueryClient();
  const [files, setFiles] = useState<File[]>([]);
  const [retry, setRetry] = useState(false);

  const submit = useMutation({
    mutationFn: () => submitVerification(files[0]),
    onSuccess: (updated) => {
      queryClient.setQueryData(ME_KEY, updated);
      setFiles([]);
      setRetry(false);
    },
  });

  if (!user) return null; // the route guard shows the sign-in page
  const status = user.verification?.status ?? "none";

  let body;
  if (isAdmin(user)) {
    body = (
      <StateBlock
        icon="shield"
        title="Administrators don’t need verification"
        text="Student verification applies to student accounts."
        action="Return home"
        onClick={() => go("home")}
      />
    );
  } else if (user.isVerified) {
    body = (
      <StateBlock
        icon="check"
        title="You’re verified"
        text="Your University of Ghana student access is active. You can now browse, post and claim items."
        action="Continue to FindIt UG"
        onClick={() => go("home")}
      />
    );
  } else if (status === "pending") {
    body = (
      <StateBlock
        icon="calendar"
        title="Verification pending"
        text={`Your student ID was received${user.verification?.submittedAt ? ` on ${formatDateTime(user.verification.submittedAt)}` : ""}. We’ll notify you when it has been reviewed.`}
        action="Continue to FindIt UG"
        onClick={() => go("home")}
      />
    );
  } else if (status === "rejected" && !retry) {
    body = (
      <>
        <StateBlock
          icon="alert"
          title="We couldn’t verify your access"
          text={
            user.verification?.note
              ? `Reason given: ${user.verification.note}`
              : "The student ID provided could not be accepted. Check that it is clear and try again."
          }
          action="Try again"
          onClick={() => setRetry(true)}
        />
      </>
    );
  } else {
    const onSubmit = (event: FormEvent) => {
      event.preventDefault();
      submit.mutate();
    };
    body = (
      <form onSubmit={onSubmit}>
        <span className="verify-icon">
          <Icon name="shield" size={32} />
        </span>
        <span className="eyebrow">Student-only access</span>
        <h1>Verify your student access.</h1>
        <p>
          {account.requireVerification
            ? "FindIt UG is restricted to verified University of Ghana students. "
            : "Verifying is optional, and verified students are marked as such. "}
          Upload a clear photo or PDF of your student ID for an administrator to review.
        </p>
        {required && !submit.isError && (
          <Banner tone="warning">You need to verify your student ID before you can post or claim items.</Banner>
        )}
        {submit.isError && (
          <Banner tone="error">
            {submit.error instanceof ApiError && submit.error.status === 409
              ? "Your verification is already waiting for review."
              : errorMessage(submit.error)}
          </Banner>
        )}
        <FormField label="University email">
          <input value={user.email} disabled readOnly />
        </FormField>
        <FormField label="Student ID">
          <input value={user.studentId ?? ""} disabled readOnly />
        </FormField>
        <UploadBox
          label="Add your student ID"
          files={files}
          onChange={setFiles}
          max={uploads.maxVerificationFiles}
        />
        <button className="btn btn-primary full" disabled={files.length < 1 || submit.isPending}>
          {submit.isPending ? "Submitting…" : "Submit for verification"}
        </button>
        <div className="privacy-note">
          <Icon name="lock" />
          <p>
            Your student ID is stored privately and only seen by administrators reviewing your
            request.
          </p>
        </div>
      </form>
    );
  }

  return (
    <Page route="verify">
      <div className="verify-wrap">
        <Logo />
        <div className="verify-card">{body}</div>
      </div>
    </Page>
  );
}
