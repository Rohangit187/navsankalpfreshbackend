import styles from "./page.module.css";
import Link from "next/link";

export const metadata = {
  title: "About Us – Navsankalp",
  description:
    "Learn about Navsankalp and RVK Software — a Jaipur-based IT company building India's trusted local business discovery platform.",
};

export default function AboutUsPage() {
  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <div className={styles.hero}>
          <h1 className={styles.title}>About Us</h1>
          <p className={styles.subtitle}>
            Connecting businesses and customers across Jaipur
          </p>
        </div>

        <div className={styles.content}>
          <section className={styles.section}>
            <h2>Company Overview</h2>
            <p>
              RVK Software is a Jaipur-based IT company, established on 1st
              July 2022, offering complete IT solutions including software
              development and digital marketing services to help businesses grow
              in the digital ecosystem.
            </p>
          </section>

          <div className={styles.twoCol}>
            <section className={styles.card}>
              <div className={styles.cardIcon}>🎯</div>
              <h3>Our Vision</h3>
              <p>
                To develop innovative digital platforms that simplify business
                discovery and deliver a seamless and enhanced user experience.
              </p>
            </section>

            <section className={styles.card}>
              <div className={styles.cardIcon}>🚀</div>
              <h3>Our Mission</h3>
              <p>
                To provide a trusted and premium platform for users in Jaipur
                to easily discover businesses and book services, while enabling
                businesses to increase their visibility and revenue.
              </p>
            </section>
          </div>

          <section className={styles.section}>
            <h2>Our Product — Navsankalp</h2>
            <p>
              Navsankalp is a business listing platform where businesses can
              showcase their services online, and users can search, explore, and
              book appointments directly with businesses.
            </p>
            <p>
              Our objective is to provide a time-saving, efficient, and premium
              booking experience so users can easily access business services
              without hassle.
            </p>
          </section>

          <div className={styles.twoCol}>
            <section className={styles.card}>
              <div className={styles.cardIcon}>🏢</div>
              <h3>For Businesses</h3>
              <p>
                Improve your online presence, generate quality leads, and
                receive direct customer inquiries — helping you grow
                consistently.
              </p>
            </section>

            <section className={styles.card}>
              <div className={styles.cardIcon}>👤</div>
              <h3>For Users</h3>
              <p>
                Find verified and trusted businesses, compare services, and
                book appointments easily without wasting time.
              </p>
            </section>
          </div>

          <section className={styles.section}>
            <h2>Our Story</h2>
            <p>
              The idea of Navsankalp came from a real challenge. One of our
              clients, while using our software services, was struggling to find
              customers. This inspired us to build a platform where businesses
              can receive direct inquiries and users can connect easily.
            </p>
            <p>
              We bridge the gap between businesses and customers by providing a
              direct, transparent, and efficient platform for discovery and
              appointment booking.
            </p>
          </section>

          <section className={styles.usp}>
            <h2>Our Unique Value</h2>
            <ul className={styles.uspList}>
              <li>✓ Verified and trusted business listings</li>
              <li>✓ Premium and user-friendly experience</li>
              <li>✓ Direct appointment booking system</li>
              <li>✓ Focus on real business growth</li>
            </ul>
          </section>

          <section className={styles.contact}>
            <h2>Contact Us</h2>
            <div className={styles.contactGrid}>
              <div>
                <strong>Company</strong>
                <p>RVK Software</p>
              </div>
              <div>
                <strong>Phone</strong>
                <p>
                  <a href="tel:9024099592">9024099592</a>
                </p>
              </div>
              <div>
                <strong>Address</strong>
                <p>
                  D-73, Kusum Vihar, Lane No. 10, Ram Nagariya Road,
                  Jagatpura, Jaipur, Rajasthan – 302017
                </p>
              </div>
              <div>
                <strong>Website</strong>
                <p>
                  <a
                    href="https://www.rvksoftware.in/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    www.rvksoftware.in
                  </a>
                </p>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
