'use client'
import { Suspense } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useAuth } from '@/context/AuthContext'
import styles from './MobileNav.module.css'

const HomeIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
    <polyline points="9 22 9 12 15 12 15 22"/>
  </svg>
)
const SearchIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="11" cy="11" r="8"/>
    <line x1="21" y1="21" x2="16.65" y2="16.65"/>
  </svg>
)
const BookingIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
    <line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/>
    <line x1="3" y1="10" x2="21" y2="10"/>
  </svg>
)
const AccountIcon = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
    <circle cx="12" cy="7" r="4"/>
  </svg>
)

function MobileNavInner() {
  const path   = usePathname()
  const { user } = useAuth()

  const isOwner = user?.role === 'owner' || user?.role === 'admin'

  const bookingsHref = user ? '/my-bookings' : '/login?redirect=/my-bookings'
  const accountHref  = !user
    ? '/login'
    : isOwner
      ? '/owner/dashboard'
      : '/profile'
  const accountLabel = !user ? 'Login' : isOwner ? 'Dashboard' : 'Account'
  const accountActive = path === '/owner/dashboard' || path === '/login' || path === '/profile'

  const items = [
    { href: '/',                   icon: <HomeIcon />,    label: 'Home',     active: path === '/' },
    { href: '/search',             icon: <SearchIcon />,  label: 'Search',   active: path.startsWith('/search') },
    { href: '/list-your-business', icon: null,            label: 'List',     active: path === '/list-your-business', center: true },
    { href: bookingsHref,          icon: <BookingIcon />, label: 'Bookings', active: path === '/my-bookings' },
    { href: accountHref,           icon: <AccountIcon />, label: accountLabel, active: accountActive },
  ]

  return (
    <nav className={styles.nav}>
      {items.map((item) => (
        <Link
          key={item.label}
          href={item.href}
          className={`${styles.item} ${item.active ? styles.active : ''}`}
        >
          {item.center ? (
            <div className={styles.centerBtn}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round">
                <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
              </svg>
            </div>
          ) : (
            <span className={styles.icon}>{item.icon}</span>
          )}
          <span className={`${styles.label} ${item.center ? styles.centerLabel : ''}`}>
            {item.label}
          </span>
        </Link>
      ))}
    </nav>
  )
}

export default function MobileNav() {
  return (
    <Suspense fallback={null}>
      <MobileNavInner />
    </Suspense>
  )
}
