import { Link } from "react-router-dom";
import "../styles/legal-pages.css";

const LAST_UPDATED = "January 1, 2025";
const BUSINESS_NAME = "The Barbershop";
const CONTACT_EMAIL = "hello@thebarbershop.com";

export default function PrivacyPolicy() {
  return (
    <article className="legal-shell">
      <Link to="/" className="legal-back">← Back to home</Link>

      <header className="legal-header">
        <p className="legal-tag">Legal</p>
        <h1 className="legal-title">Privacy Policy</h1>
        <p className="legal-meta">Last updated: {LAST_UPDATED}</p>
      </header>

      <div className="legal-body">

        <section className="legal-section">
          <h2>Who we are</h2>
          <p>
            {BUSINESS_NAME} ("we", "our", or "us") operates a barbershop appointment
            booking platform accessible at this website. This Privacy Policy explains how we
            collect, use, and protect the personal information you provide when using our
            online booking service.
          </p>
          <p>
            For questions or requests regarding your personal data, contact us at{" "}
            <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
          </p>
        </section>

        <section className="legal-section">
          <h2>Information we collect</h2>
          <p>When you book an appointment or interact with our service, we collect:</p>
          <ul>
            <li>
              <strong>Full name</strong> — used to identify your appointment and address
              you by name in confirmations.
            </li>
            <li>
              <strong>Email address</strong> — used to send booking confirmations,
              reminders, and cancellation notices.
            </li>
            <li>
              <strong>Phone number</strong> — used to contact you about your appointment
              and to uniquely identify your customer profile.
            </li>
            <li>
              <strong>Appointment history</strong> — dates, times, services, and barbers
              you have booked, stored to provide you with a seamless returning-customer
              experience.
            </li>
            <li>
              <strong>Technical data</strong> — standard server logs including IP address,
              browser type, and pages visited, retained for security and debugging purposes.
            </li>
          </ul>
          <p>We do not collect payment card data. Payments, if applicable, are handled by third-party processors that are PCI-DSS compliant.</p>
        </section>

        <section className="legal-section">
          <h2>How we use your information</h2>
          <p>We use your personal data solely for the following purposes:</p>
          <ul>
            <li>To process and confirm your appointment bookings.</li>
            <li>To send transactional emails (confirmation, reminders, cancellations).</li>
            <li>To allow the barber assigned to you to prepare for your visit.</li>
            <li>To maintain your appointment history for repeat bookings.</li>
            <li>To prevent abuse and enforce our booking rate limits.</li>
            <li>To comply with applicable legal obligations.</li>
          </ul>
          <p>
            We do <strong>not</strong> sell, rent, or share your personal data with third
            parties for marketing purposes.
          </p>
        </section>

        <section className="legal-section">
          <h2>Data storage and processors</h2>
          <p>
            Your data is stored securely by{" "}
            <a href="https://supabase.com" target="_blank" rel="noopener noreferrer">
              Supabase
            </a>
            , our database and authentication provider. Supabase is hosted on AWS
            infrastructure and is SOC 2 Type II compliant. Data is encrypted at rest and
            in transit using industry-standard protocols (TLS 1.2+).
          </p>
          <p>
            Transactional emails (booking confirmations and cancellations) are delivered
            via <strong>Resend</strong>, an email infrastructure provider. Only your name
            and email address are shared with Resend for this purpose.
          </p>
          <p>
            Both Supabase and Resend act as data processors under our instructions and are
            contractually bound to protect your personal data.
          </p>
        </section>

        <section className="legal-section">
          <h2>Cookies and local storage</h2>
          <p>We use the following types of client-side storage:</p>
          <ul>
            <li>
              <strong>Essential cookies</strong> — used by our authentication system to
              maintain your session if you have a staff account. These are strictly
              necessary and cannot be disabled.
            </li>
            <li>
              <strong>Local storage</strong> — used to cache your authentication state
              and your cookie consent preference. No tracking or advertising data is stored.
            </li>
          </ul>
          <p>
            We do not use analytics cookies, advertising pixels, or third-party tracking
            scripts.
          </p>
        </section>

        <section className="legal-section">
          <h2>Data retention</h2>
          <p>
            Appointment records and associated customer profiles are retained for up to
            <strong> 2 years</strong> from your last appointment to allow you to re-book
            with your preferred barber. Server logs are retained for up to 90 days.
          </p>
          <p>
            You may request deletion of your data at any time (see "Your rights" below),
            after which we will remove your personal information within 30 days unless
            retention is required by law.
          </p>
        </section>

        <section className="legal-section">
          <h2>Your rights (GDPR &amp; CCPA)</h2>
          <p>
            Depending on your location, you may have the following rights regarding your
            personal data:
          </p>
          <div className="legal-highlight">
            <ul>
              <li>
                <strong>Right of access</strong> — request a copy of the personal data we
                hold about you.
              </li>
              <li>
                <strong>Right to rectification</strong> — request correction of inaccurate
                data.
              </li>
              <li>
                <strong>Right to erasure</strong> — request deletion of your personal data
                ("right to be forgotten").
              </li>
              <li>
                <strong>Right to restriction</strong> — request that we limit processing of
                your data in certain circumstances.
              </li>
              <li>
                <strong>Right to data portability</strong> — receive your data in a
                structured, machine-readable format.
              </li>
              <li>
                <strong>Right to object</strong> — object to processing based on our
                legitimate interests.
              </li>
              <li>
                <strong>Right to opt out of sale</strong> (CCPA) — we do not sell personal
                data, so this right is already satisfied by default.
              </li>
            </ul>
          </div>
          <p>
            To exercise any of these rights, email us at{" "}
            <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. We will respond within
            30 days. You also have the right to lodge a complaint with your local data
            protection authority.
          </p>
        </section>

        <section className="legal-section">
          <h2>Children's privacy</h2>
          <p>
            Our service is not directed at children under the age of 13. We do not
            knowingly collect personal data from children. If you believe a child has
            provided us with personal information, please contact us immediately.
          </p>
        </section>

        <section className="legal-section">
          <h2>Changes to this policy</h2>
          <p>
            We may update this Privacy Policy periodically. When we do, we will revise
            the "Last updated" date at the top of this page. Continued use of the booking
            service after changes are posted constitutes acceptance of the updated policy.
          </p>
        </section>

        <nav className="legal-footer-nav" aria-label="Legal navigation">
          <Link to="/terms-of-service">Terms of Service</Link>
          <Link to="/">Home</Link>
          <a href={`mailto:${CONTACT_EMAIL}`}>Contact us</a>
        </nav>

      </div>
    </article>
  );
}
