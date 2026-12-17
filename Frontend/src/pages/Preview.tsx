import { Icon } from "../components/Icon";
import { Page } from "../components/Page";
import { StatusBadge } from "../components/StatusBadge";
import { go } from "../lib/router";
import { items } from "../mocks/data";

export function Preview() {
  return (
    <Page
      route="preview"
      title="Preview your listing"
      subtitle="Check how your item will appear before publishing."
    >
      <div className="warning-banner">
        <Icon name="eye" />
        <p>
          <b>Preview mode.</b> Your listing is not public yet. Secret verification answers are never
          shown here.
        </p>
      </div>
      <div className="detail-layout preview-detail">
        <div className="gallery">
          <div className="main-photo">
            <img src={items[0].image} />
          </div>
        </div>
        <div className="detail-copy">
          <div className="detail-kicker">
            <span>Electronics</span>
            <StatusBadge status="Active" />
          </div>
          <h1>{items[0].title}</h1>
          <p className="lead">{items[0].description}</p>
          <dl>
            <div>
              <dt>
                <Icon name="pin" />
                Found at
              </dt>
              <dd>{items[0].location}</dd>
            </div>
            <div>
              <dt>
                <Icon name="calendar" />
                Date found
              </dt>
              <dd>18 June 2025</dd>
            </div>
          </dl>
          <div className="privacy-note">
            <Icon name="lock" />
            <p>
              The secret question will only be shown inside the claim form. Your expected answer
              remains protected.
            </p>
          </div>
          <div className="preview-actions">
            <button className="btn btn-secondary" onClick={() => go("post")}>
              Edit Details
            </button>
            <button className="btn btn-primary" onClick={() => go("post-success")}>
              Publish Item
            </button>
          </div>
        </div>
      </div>
    </Page>
  );
}
