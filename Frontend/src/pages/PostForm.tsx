import { FormField } from "../components/FormField";
import { FormSection } from "../components/FormSection";
import { Icon } from "../components/Icon";
import { Page } from "../components/Page";
import { UploadBox } from "../components/UploadBox";
import { go } from "../lib/router";
import { items } from "../mocks/data";

export function PostForm({ edit = false }: { edit?: boolean }) {
  return (
    <Page
      route={edit ? "edit" : "post"}
      title={edit ? "Edit Listing" : "Report a Found Item"}
      subtitle={
        edit
          ? "Update the public listing and secure verification settings."
          : "Help someone get their belongings back. Add a few details about what you found."
      }
    >
      <div className="form-layout">
        <form
          className="form-card"
          onSubmit={(e) => {
            e.preventDefault();
            go(edit ? "manage" : "preview");
          }}
        >
          <FormSection
            n="1"
            title="Item information"
            text="Add enough public detail to make the item discoverable, without giving ownership clues away."
          >
            <div className="two-fields">
              <FormField label="Item name" required>
                <input
                  defaultValue={edit ? "Black HP Pavilion laptop" : ""}
                  placeholder="e.g. Black HP laptop"
                />
              </FormField>
              <FormField label="Category" required>
                <select defaultValue={edit ? "Electronics" : ""}>
                  <option value="" disabled>
                    Select category
                  </option>
                  <option>Electronics</option>
                  <option>Accessories</option>
                  <option>Bags</option>
                </select>
              </FormField>
              <FormField label="Date found" required>
                <input type="date" defaultValue={edit ? "2025-06-18" : ""} />
              </FormField>
              <FormField label="Location found" required>
                <input
                  defaultValue={edit ? "Balme Library, 2nd Floor" : ""}
                  placeholder="Building or campus area"
                />
              </FormField>
            </div>
            <FormField label="Public description" required>
              <textarea
                defaultValue={edit ? "Black 15-inch HP laptop in a slim protective sleeve." : ""}
                placeholder="Describe the item without revealing secret ownership details"
              />
            </FormField>
            <FormField label="Distinguishing details (private)">
              <textarea
                className="short"
                placeholder="Private notes that may help you review a claim"
              />
            </FormField>
          </FormSection>
          <FormSection
            n="2"
            title="Item photos"
            text="Add up to five clear photos. Avoid displaying personal information."
          >
            <UploadBox label={edit ? "Replace or add images" : "Add item photos"} />
            {edit && (
              <div className="existing-image">
                <img src={items[0].image} />
                <span>Current cover photo</span>
                <button>
                  <Icon name="close" size={16} />
                </button>
              </div>
            )}
          </FormSection>
          <FormSection
            n="3"
            title="Claim verification setup"
            text="Create a question only the true owner should be able to answer. The answer stays private."
          >
            <div className="secure-section">
              <FormField label="Secret question" required>
                <input
                  defaultValue={edit ? "What sticker is placed beside the laptop’s trackpad?" : ""}
                  placeholder="e.g. What is engraved on the back?"
                />
              </FormField>
              <FormField
                label="Expected answer"
                required
                hint="Encrypted and never shown on the public listing."
              >
                <input
                  type="password"
                  defaultValue={edit ? "verifiedanswer" : ""}
                  placeholder="Enter the expected answer"
                />
              </FormField>
            </div>
          </FormSection>
          <FormSection
            n="4"
            title="Additional information"
            text="Add an optional internal note for your own reference."
          >
            <FormField label="Private notes (optional)">
              <textarea className="short" />
            </FormField>
          </FormSection>
          <div className="form-actions spread">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => go(edit ? "manage" : "home")}
            >
              Cancel
            </button>
            <div>
              {!edit && (
                <button type="button" className="btn btn-secondary">
                  Save Draft
                </button>
              )}
              <button className="btn btn-primary">
                {edit ? "Save Changes" : "Preview Listing"} <Icon name="arrow" size={16} />
              </button>
            </div>
          </div>
        </form>
        <aside className="help-card">
          <Icon name="eye" size={28} />
          <h3>Public vs private</h3>
          <p>
            Public details help students find the listing. Keep specific identifying features and
            the expected answer private.
          </p>
          <hr />
          <small>Estimated completion time</small>
          <b>Less than 2 minutes</b>
        </aside>
      </div>
    </Page>
  );
}
