import { FormField } from "../components/FormField";
import { Icon } from "../components/Icon";
import { Page } from "../components/Page";
import { StatusBadge } from "../components/StatusBadge";

export function Profile() {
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
