import { useState } from "react";
import { FormField } from "../components/FormField";
import { Icon } from "../components/Icon";
import { Logo } from "../components/Logo";
import { Page } from "../components/Page";
import { StateBlock } from "../components/StateBlock";
import { go } from "../lib/router";

export function Verification() {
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
