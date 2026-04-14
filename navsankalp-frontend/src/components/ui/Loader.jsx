"use client";
import styles from "./Loader.module.css";

/**
 * Loader component — use anywhere
 *
 * <Loader />                    → centered fullscreen (page load)
 * <Loader size="sm" />          → small inline spinner (16px)
 * <Loader size="md" />          → medium (28px) — default
 * <Loader size="lg" />          → large (48px)
 * <Loader inline />             → no wrapper, just the ring (for buttons)
 * <Loader text="Saving..." />   → ring + text below
 * <Loader page />               → full min-height center (route fallback)
 */
export default function Loader({ size = "md", inline = false, text, page = false }) {
  const ring = <div className={`${styles.ring} ${styles[size]}`} />;

  if (inline) return ring;

  if (page) {
    return (
      <div className={styles.pageWrap}>
        <div className={styles.logoMark}>
          <svg width="36" height="36" viewBox="0 0 36 36" fill="none">
            <circle cx="18" cy="18" r="16" stroke="#E8763A" strokeWidth="2.5" strokeDasharray="50 30" strokeLinecap="round">
              <animateTransform attributeName="transform" type="rotate" from="0 18 18" to="360 18 18" dur="0.9s" repeatCount="indefinite" />
            </circle>
            <circle cx="18" cy="18" r="9" stroke="#1B3A6B" strokeWidth="2" strokeDasharray="25 15" strokeLinecap="round">
              <animateTransform attributeName="transform" type="rotate" from="360 18 18" to="0 18 18" dur="1.2s" repeatCount="indefinite" />
            </circle>
            <circle cx="18" cy="18" r="3" fill="#E8763A" />
          </svg>
        </div>
        {text && <p className={styles.pageText}>{text}</p>}
      </div>
    );
  }

  return (
    <div className={styles.wrap}>
      {ring}
      {text && <p className={styles.text}>{text}</p>}
    </div>
  );
}
