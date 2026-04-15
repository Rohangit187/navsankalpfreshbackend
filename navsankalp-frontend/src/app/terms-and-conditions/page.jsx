import styles from "./page.module.css";

export const metadata = {
  title: "Terms & Conditions – Navsankalp",
  description:
    "Terms and Conditions governing use of the Navsankalp platform by RVK Software.",
};

export default function TermsPage() {
  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <div className={styles.hero}>
          <h1 className={styles.title}>Terms &amp; Conditions</h1>
          <p className={styles.subtitle}>Effective Date: 12 April 2026</p>
        </div>

        <div className={styles.content}>
          <p className={styles.intro}>
            These Terms and Conditions govern your use of the Navsankalp
            platform operated by RVK Software. By accessing or using{" "}
            <a
              href="https://navsankalp.com/"
              target="_blank"
              rel="noopener noreferrer"
            >
              navsankalp.com
            </a>
            , you agree to comply with these Terms. If you do not agree, please
            do not use the platform.
          </p>

          <section className={styles.section}>
            <h2>1. About Navsankalp</h2>
            <p>
              Navsankalp is a digital platform that allows users to search for
              businesses, connect with service providers, and book appointments.
              Navsankalp acts solely as an intermediary platform to connect
              users and businesses.
            </p>
          </section>

          <section className={styles.section}>
            <h2>2. User Eligibility</h2>
            <p>
              There is no minimum age restriction to use Navsankalp. Users are
              responsible for providing accurate, complete, and valid information
              while using the platform.
            </p>
          </section>

          <section className={styles.section}>
            <h2>3. User Responsibilities</h2>
            <p>As a user, you agree:</p>
            <ul>
              <li>Not to provide false or misleading information</li>
              <li>Not to misuse the platform</li>
              <li>Not to engage in illegal, harmful, or fraudulent activities</li>
              <li>To respect other users and businesses on the platform</li>
            </ul>
          </section>

          <section className={styles.section}>
            <h2>4. Business Listings and Verification</h2>
            <p>If you are a business owner:</p>
            <ul>
              <li>You are responsible for the accuracy of your business information</li>
              <li>You must not upload fake, misleading, or illegal content</li>
              <li>You agree that your business details will be publicly visible</li>
            </ul>
            <p>
              Navsankalp reserves the right to verify any profile, request
              documents, and approve, reject, suspend, or remove listings at its
              sole discretion to maintain a premium and trusted platform.
            </p>
          </section>

          <section className={styles.section}>
            <h2>5. Payments and Fees</h2>
            <ul>
              <li>Navsankalp charges a one-time business onboarding fee for listing businesses on the platform.</li>
              <li>This onboarding fee is applicable for showcasing your business profile, including your business details, services, and visibility.</li>
              <li>Once onboarded, your business profile will remain active, subject to compliance with platform policies.</li>
              <li>Currently, additional services such as the booking system and lead notifications are provided free of cost by the company.</li>
              <li>If your business receives leads or booking requests, you will be notified accordingly.</li>
              <li>All payments made are strictly non-refundable.</li>
              <li>Payments are processed through secure third-party payment providers.</li>
            </ul>
          </section>

          <section className={styles.section}>
            <h2>6. Platform Role and Limitation of Service</h2>
            <p>Navsankalp does not guarantee:</p>
            <ul>
              <li>Customer generation</li>
              <li>Appointment confirmation</li>
              <li>Business growth or service outcomes</li>
            </ul>
            <p>Navsankalp is not responsible for:</p>
            <ul>
              <li>Quality of services provided by businesses</li>
              <li>Any interaction, dispute, or transaction between users and businesses</li>
              <li>Any failure of appointment fulfillment</li>
            </ul>
            <p>All interactions are at the sole risk of users and businesses.</p>
          </section>

          <section className={styles.section}>
            <h2>7. Account Suspension and Termination</h2>
            <p>
              Navsankalp reserves the right to suspend or remove any account or
              listing without prior notice if false information is provided,
              suspicious or harmful activity is detected, or platform rules are
              violated.
            </p>
          </section>

          <section className={styles.section}>
            <h2>8. Fraud, Misuse and Loss Recovery</h2>
            <p>
              If any business or user is found involved in suspicious, fraudulent,
              or harmful activities:
            </p>
            <ul>
              <li>The account may be suspended or permanently deleted without prior notice</li>
              <li>No refund will be provided for any fees paid</li>
              <li>RVK Software reserves the legal right to recover any financial losses or damages caused by such activities</li>
            </ul>
          </section>

          <section className={styles.section}>
            <h2>9. Service Quality, Reviews and Rating Policy</h2>
            <p>
              Users have the right to review and rate services provided by
              businesses. Businesses are expected to provide quality services,
              respond to inquiries, and maintain professional behavior.
            </p>
            <p>
              Navsankalp reserves the right to warn, suspend, restrict, or
              permanently remove a business if it fails to respond to users,
              provides poor service, or receives consistently negative reviews.
              No refund will be provided in such cases.
            </p>
          </section>

          <section className={styles.section}>
            <h2>10. Third-Party Services</h2>
            <p>
              Navsankalp may use third-party services such as cloud storage,
              hosting, and payment gateways. We are not responsible for the
              policies, performance, or actions of these services.
            </p>
          </section>

          <section className={styles.section}>
            <h2>11. Intellectual Property</h2>
            <p>
              All content on Navsankalp, including logo, design, text, and
              software, is the property of RVK Software. You may not copy,
              reproduce, distribute, or use any content without prior written
              permission.
            </p>
          </section>

          <section className={styles.section}>
            <h2>12. Privacy</h2>
            <p>
              Your use of Navsankalp is also governed by our{" "}
              <a href="/privacy-policy">Privacy Policy</a>.
            </p>
          </section>

          <section className={styles.section}>
            <h2>13. Termination of Access</h2>
            <p>
              We reserve the right to suspend or terminate access to the
              platform and remove any content, listing, or account at our sole
              discretion without prior notice.
            </p>
          </section>

          <section className={styles.section}>
            <h2>14. Changes to Terms</h2>
            <p>
              These Terms may be updated or modified at any time as per company
              requirements. Continued use of the platform indicates acceptance
              of the updated terms.
            </p>
          </section>

          <section className={styles.section}>
            <h2>15. Governing Law</h2>
            <p>
              These Terms and Conditions shall be governed by the laws of India.
              Any disputes shall be subject to the jurisdiction of Jaipur,
              Rajasthan.
            </p>
          </section>

          <section className={styles.section}>
            <h2>16. Contact Information</h2>
            <p>
              <strong>Company Name:</strong> RVK Software
              <br />
              <strong>Application:</strong> Navsankalp
              <br />
              <strong>Address:</strong> Jagatpura, Jaipur, Rajasthan – 302017, India
              <br />
              <strong>Mobile:</strong>{" "}
              <a href="tel:9024099592">9024099592</a>
              <br />
              <strong>Website:</strong>{" "}
              <a
                href="https://navsankalp.com/"
                target="_blank"
                rel="noopener noreferrer"
              >
                navsankalp.com
              </a>
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
