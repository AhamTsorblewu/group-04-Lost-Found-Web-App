import type { Contact } from "../types/api";
import { Icon } from "./Icon";

/** Contact details the server released because a claim was approved */
export function ContactCard({ title, contact }: { title: string; contact: Contact }) {
  return (
    <div className="panel contact-card">
      <h2>{title}</h2>
      <p>Use these details to arrange the handover. FindIt UG does not provide chat or delivery.</p>
      <dl>
        <div>
          <dt>Name</dt>
          <dd>{contact.name}</dd>
        </div>
        <div>
          <dt>Email</dt>
          <dd>
            <a href={`mailto:${contact.email}`}>{contact.email}</a>
          </dd>
        </div>
        {contact.phone && (
          <div>
            <dt>Phone</dt>
            <dd>
              <a href={`tel:${contact.phone.replace(/[^\d+]/g, "")}`}>{contact.phone}</a>
            </dd>
          </div>
        )}
      </dl>
      <small>
        <Icon name="lock" size={14} /> Shown only to the two people involved in this claim.
      </small>
    </div>
  );
}
