import { Link } from "react-router-dom";
import "../styles/legal-pages.css";

const LAST_UPDATED = "January 1, 2025";
const BUSINESS_NAME = "The Barbershop";
const CONTACT_EMAIL = "hello@thebarbershop.com";

export default function TermsOfService() {
  return (
    <article className="legal-shell">
      <Link to="/" className="legal-back">← Back to home</Link>

      <header className="legal-header">
        <p className="legal-tag">Legal</p>
        <h1 className="legal-title">Terms of Service</h1>
        <p className="legal-meta">Last updated: {LAST_UPDATED}</p>
      </header>

      <div className="legal-body">

        <section className="legal-section">
          <h2>Acceptance of terms</h2>
          <p>
            By using the online booking system operated by {BUSINESS_NAME} ("we", "our",
            or "us"), you agree to be bound by these Terms of Service. If you do not
            agree, please do not use this service. These terms apply to all users,
            including customers booking appointments and any registered staff members.
          </p>
        </section>

        <section className="legal-section">
          <h2>The booking service</h2>
          <p>
            Our platform allows customers to schedule barbershop appointments online. By
            submitting a booking, you represent that:
          </p>
          <ul>
            <li>
              The contact information you provide (name, email, phone number) is accurate
              and belongs to you.
            </li>
            <li>
              You are at least 18 years of age, or have the consent of a parent or
              guardian.
            </li>
            <li>
              You intend to honor the appointment at the scheduled date and time.
            </li>
          </ul>
          <p>
            Booking confirmation is subject to barber availability. We reserve the right
            to reject or cancel bookings at our discretion, in which case you will be
            notified via email.
          </p>
        </section>

        <section className="legal-section">
          <h2>Cancellation policy</h2>
          <div className="legal-highlight">
            <ul>
              <li>
                Cancellations made at least <strong>24 hours</strong> before the scheduled
                appointment time are free of charge.
              </li>
              <li>
                Cancellations made with less than 24 hours' notice may be subject to a
                cancellation fee at our discretion.
              </li>
              <li>
                <strong>No-shows</strong> (failing to arrive without prior cancellation)
                may result in a fee or temporary restriction from future bookings.
              </li>
              <li>
                To cancel or reschedule, use the link in your confirmation email or
                contact us directly.
              </li>
            </ul>
          </div>
        </section>

        <section className="legal-section">
          <h2>Appointment rescheduling</h2>
          <p>
            You may reschedule an appointment up to <strong>24 hours</strong> before the
            scheduled time, subject to barber availability. Rescheduling is available
            through the cancellation link in your confirmation email.
          </p>
          <p>
            We reserve the right to reschedule appointments due to staff illness,
            emergencies, or circumstances beyond our control. In such cases, you will be
            notified promptly and offered an alternative time slot.
          </p>
        </section>

        <section className="legal-section">
          <h2>Prohibited conduct</h2>
          <p>You agree not to:</p>
          <ul>
            <li>
              Make repeated or intentionally false bookings (including booking on behalf
              of others without their consent).
            </li>
            <li>
              Attempt to circumvent our booking rate limits or automated spam protections.
            </li>
            <li>
              Use automated tools or bots to interact with the booking system.
            </li>
            <li>
              Submit false contact information or impersonate another person.
            </li>
            <li>
              Attempt to gain unauthorized access to any administrative features of the
              platform.
            </li>
          </ul>
          <p>
            Violation of these prohibitions may result in permanent restriction from the
            booking service.
          </p>
        </section>

        <section className="legal-section">
          <h2>Pricing and payments</h2>
          <p>
            Service prices displayed during booking are accurate at time of booking but
            may be subject to change without prior notice. The final price is confirmed at
            the time of your appointment. We reserve the right to update pricing at any
            time.
          </p>
          <p>
            Payment is due at the time of service unless otherwise agreed. We accept cash
            and card payments at the shop.
          </p>
        </section>

        <section className="legal-section">
          <h2>Our responsibilities</h2>
          <p>We commit to:</p>
          <ul>
            <li>
              Providing qualified, professional barbers to perform the services you book.
            </li>
            <li>
              Sending timely booking confirmation and cancellation notifications to the
              email address you provide.
            </li>
            <li>
              Maintaining the security and availability of the booking platform to the
              best of our ability.
            </li>
            <li>
              Handling your personal data in accordance with our{" "}
              <Link to="/privacy-policy">Privacy Policy</Link>.
            </li>
          </ul>
        </section>

        <section className="legal-section">
          <h2>Limitation of liability</h2>
          <p>
            To the fullest extent permitted by applicable law, {BUSINESS_NAME} shall not
            be liable for:
          </p>
          <ul>
            <li>
              Any indirect, incidental, special, or consequential damages arising from
              your use of the booking service.
            </li>
            <li>
              Loss of profits, data, or goodwill resulting from service interruptions,
              errors in booking confirmations, or inability to access the platform.
            </li>
            <li>
              Any outcomes resulting from a booked appointment, including dissatisfaction
              with services rendered (claims for such must be raised directly with the
              shop).
            </li>
          </ul>
          <p>
            Our total liability for any claim arising from these terms or the booking
            service shall not exceed the amount you paid for the relevant appointment, if
            any.
          </p>
          <p>
            Nothing in these terms limits our liability for death, personal injury, or
            fraud caused by our negligence.
          </p>
        </section>

        <section className="legal-section">
          <h2>Intellectual property</h2>
          <p>
            All content on this platform — including the booking interface, copy, graphics,
            and software — is the property of {BUSINESS_NAME} or its licensors and is
            protected by applicable intellectual property laws. You may not reproduce,
            distribute, or create derivative works without our written consent.
          </p>
        </section>

        <section className="legal-section">
          <h2>Governing law</h2>
          <p>
            These Terms of Service are governed by and construed in accordance with the
            laws of the jurisdiction in which {BUSINESS_NAME} operates. Any disputes
            arising under these terms shall be subject to the exclusive jurisdiction of
            the courts of that jurisdiction.
          </p>
          <p>
            If you are a consumer in the European Union, you may also benefit from
            mandatory consumer protection provisions of your country of residence.
          </p>
        </section>

        <section className="legal-section">
          <h2>Changes to these terms</h2>
          <p>
            We reserve the right to modify these Terms of Service at any time. Changes
            will take effect upon posting the updated version with a revised "Last updated"
            date. Continued use of the booking service after changes are posted constitutes
            your acceptance of the new terms.
          </p>
          <p>
            For questions about these terms, contact us at{" "}
            <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
          </p>
        </section>

        <nav className="legal-footer-nav" aria-label="Legal navigation">
          <Link to="/privacy-policy">Privacy Policy</Link>
          <Link to="/">Home</Link>
          <a href={`mailto:${CONTACT_EMAIL}`}>Contact us</a>
        </nav>

      </div>
    </article>
  );
}
