import SiteFrame from "../components/screening/SiteFrame";
import { sectionMetadata } from "../components/screening/metadata";
import ContactForm from "./ContactForm";
import "./contact.css";

export const metadata = sectionMetadata(
  "Contact",
  "/contact",
  "Get in touch with Kai Andersen about a collaboration, panel or business inquiry.",
);

export default function ContactPage() {
  return (
    <SiteFrame>
      <div className="cs-contact">
        <div>
          <p className="cs-kicker">Contact</p>
          <h1>
            Send a <i>message</i>
          </h1>
          <p className="cs-summary">
            Get in touch with Kai about a collaboration, a panel or a business inquiry.
          </p>
        </div>
        <ContactForm />
      </div>
    </SiteFrame>
  );
}
