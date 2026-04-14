import Link from 'next/link'
import styles from './not-found.module.css'

export const metadata = {
  title: 'Page Not Found | Nav Sankalp',
}

export default function NotFound() {
  return (
    <div className={styles.page}>
      <div className={styles.box}>
        <div className={styles.code}>404</div>
        <div className={styles.icon}>🔍</div>
        <h1 className={styles.title}>Page not found</h1>
        <p className={styles.sub}>
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className={styles.actions}>
          <Link href="/" className={styles.btnHome}>Go to Home</Link>
          <Link href="/search" className={styles.btnSearch}>Browse Businesses</Link>
        </div>
      </div>
    </div>
  )
}
