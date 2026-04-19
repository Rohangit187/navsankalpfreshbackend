'use client'
import Link from 'next/link'
import Image from 'next/image'
import { useState } from 'react'
import toast from 'react-hot-toast'
import BookingModal from '@/components/booking/BookingModal'
import LoginModal from '@/components/auth/LoginModal'
import styles from './BusinessCard.module.css'
import { getClosureInfo } from '@/lib/closedDates'
import { useUserLocation } from '@/context/UserLocationContext'
import CalIcon from '@/components/ui/CalIcon'
import { useAuth } from '@/context/AuthContext'
import api from '@/lib/api'

function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLng = (lng2 - lng1) * Math.PI / 180
  const a = Math.sin(dLat/2)**2 +
    Math.cos(lat1 * Math.PI/180) * Math.cos(lat2 * Math.PI/180) * Math.sin(dLng/2)**2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a))
}

function getOpenStatus(hours) {
  if (!hours) return null
  const days = ['sun','mon','tue','wed','thu','fri','sat']
  const today = days[new Date().getDay()]
  const h = hours[today]
  if (!h || h.closed) return false
  if (!h.open || !h.close) return null
  const cur = new Date().getHours() * 60 + new Date().getMinutes()
  const [oh, om] = h.open.split(':').map(Number)
  const [ch, cm] = h.close.split(':').map(Number)
  return cur >= oh * 60 + om && cur < ch * 60 + cm
}

export default function BusinessCard({ listing }) {
  const [showBooking, setShowBooking] = useState(false)
  const [showQuote, setShowQuote]     = useState(false)
  const [quoteForm, setQuoteForm]     = useState({ name: '', phone: '', message: '' })
  const [quoteSending, setQuoteSending] = useState(false)
  const [showLoginPrompt, setShowLoginPrompt] = useState(false)
  const [loginReason, setLoginReason]         = useState('')
  const { referenceCoords } = useUserLocation() || {}
  const { user, savedIds, toggleSave } = useAuth() || {}
  const [saving, setSaving] = useState(false)
  const isSaved = savedIds?.has(String(listing._id))

  const gateAction = (reason, fn) => (e) => {
    if (e) { e.preventDefault(); e.stopPropagation() }
    if (!user) { setLoginReason(reason); setShowLoginPrompt(true); return }
    fn(e)
  }

  const initial = listing.name?.charAt(0).toUpperCase()
  const colors  = ['#1B3A6B','#0F6E56','#7C3AED','#C026D3','#E8763A','#0284C7']
  const color   = colors[listing.name?.charCodeAt(0) % colors.length] || '#1B3A6B'

  const distanceKm = listing.distance != null
    ? (listing.distance / 1000)
    : (referenceCoords && listing.location?.coordinates?.length === 2)
      ? haversineKm(referenceCoords.lat, referenceCoords.lng, listing.location.coordinates[1], listing.location.coordinates[0])
      : null

  const handleCall = gateAction('Login to view the contact number and call this business', () => {
    api.post(`/listings/${listing._id}/track`, { event: 'call' }).catch(() => {})
    if (listing.phone) window.open(`tel:${listing.phone}`)
  })

  const handleWA = gateAction('Login to WhatsApp this business', () => {
    api.post(`/listings/${listing._id}/track`, { event: 'whatsapp' }).catch(() => {})
    const num = listing.whatsapp || listing.phone
    if (num) window.open(`https://wa.me/91${num}`)
  })

  const handleSendQuote = async (e) => {
    e.preventDefault()
    if (!quoteForm.name.trim() || !quoteForm.phone.trim()) {
      toast.error('Name and phone are required'); return
    }
    setQuoteSending(true)
    try {
      await api.post(`/listings/${listing._id}/leads`, {
        type: 'quote',
        contactName: quoteForm.name,
        contactPhone: quoteForm.phone,
        message: quoteForm.message || 'Quote request',
        source: 'web',
      })
      toast.success('Quote request sent! Business will contact you.')
      setShowQuote(false)
      setQuoteForm({ name: '', phone: '', message: '' })
    } catch (_) {
      toast.error('Failed to send. Please try again.')
    } finally {
      setQuoteSending(false)
    }
  }

  const ratingColor = listing.rating >= 4.5 ? '#16a34a' : listing.rating >= 4 ? '#E8763A' : '#6b7280'
  const closureInfo = getClosureInfo(listing.closedDates)
  const openStatus  = !closureInfo ? getOpenStatus(listing.hours) : false

  // Quick-info pills shown below location
  const pills = []
  if (listing.homeVisit)      pills.push({ icon: '🏠', label: 'Home Visit' })
  if (listing.bookingEnabled) pills.push({ icon: '📅', label: 'Online Booking' })
  if (listing.whatsapp)       pills.push({ icon: '💬', label: 'WhatsApp' })
  if (listing.tags?.length)   pills.push({ icon: '🔧', label: listing.tags[0] })

  return (
    <>
      <Link href={`/listing/${listing._id}`} className={styles.card}>

        {/* Offer banner — full width top strip when present */}
        {listing.offer?.text && (
          <div className={styles.offerStrip}>
            <span className={styles.offerTag}>OFFER</span>
            <span className={styles.offerText}>{listing.offer.text}</span>
            {listing.offer.expiresAt && (
              <span className={styles.offerExpiry}>
                · ends {new Date(listing.offer.expiresAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
              </span>
            )}
          </div>
        )}

        {/* Top: photo + info row */}
        <div className={styles.body}>
          {/* Photo */}
          <div className={styles.photo} style={{ background: color }}>
            {listing.photos?.[0]?.url
              ? <Image
                  src={listing.photos[0].url}
                  alt={listing.name}
                  fill
                  sizes="80px"
                  className={styles.img}
                  style={{ objectFit: 'cover' }}
                />
              : <span className={styles.initial}>{initial}</span>
            }
            {closureInfo ? (
              <span className={styles.statusDot} style={{ background: '#dc2626' }} />
            ) : openStatus === true ? (
              <span className={styles.statusDot} style={{ background: '#16a34a' }} />
            ) : openStatus === false ? (
              <span className={styles.statusDot} style={{ background: '#6b7280' }} />
            ) : null}
          </div>

          {/* Info */}
          <div className={styles.info}>
            <div className={styles.nameRow}>
              <span className={styles.name}>{listing.name}</span>
              {listing.isApproved && (
                <span className={styles.approvedBadge} title="Navsankalp Approved Business">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
                    <path d="M12 2L4 5v6c0 5.25 3.5 10.15 8 11.35C16.5 21.15 20 16.25 20 11V5l-8-3z" fill="currentColor" opacity="0.9"/>
                    <path d="M9 12l2 2 4-4" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                  Nav Verified
                </span>
              )}
              {listing.verified && !listing.isApproved && (
                <span className={styles.verifiedBadge} title="Verified Business">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
                    <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                  Verified
                </span>
              )}
              {listing.featured && <span className={styles.featuredBadge}>⭐ Featured</span>}
            </div>

            <div className={styles.loc}>
              <span className={styles.locDot} />
              <span className={styles.locCat}>
                {(listing.subcategories?.length ? listing.subcategories : listing.subcategory ? [listing.subcategory] : [listing.category?.replace(/-/g,' ')]).join(' · ')}
              </span>
              {listing.address?.city && <span className={styles.locCity}>· {listing.address.city}</span>}
              {distanceKm != null && distanceKm < 100 && (
                <span className={styles.distBadge}>📍 {distanceKm.toFixed(1)} km</span>
              )}
            </div>

            <div className={styles.statusRow}>
              {closureInfo ? (
                <span className={styles.closedBadge}>
                  🔴 Closed till {closureInfo.till}
                  {closureInfo.reason ? ` — ${closureInfo.reason}` : ''}
                </span>
              ) : openStatus === true ? (
                <span className={styles.openBadge}>● Open Now</span>
              ) : openStatus === false ? (
                <span className={styles.closedNowBadge}>● Closed</span>
              ) : null}
              {listing.reviewCount > 0 && (
                <span className={styles.ratingPill} style={{ background: ratingColor }}>
                  ★ {listing.rating?.toFixed(1)}
                  <span className={styles.ratingCount}> ({listing.reviewCount})</span>
                </span>
              )}
            </div>

            {pills.length > 0 && (
              <div className={styles.pills}>
                {pills.map((p) => (
                  <span key={p.label} className={styles.pill}>{p.icon} {p.label}</span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Bottom: full-width action buttons */}
        <div className={styles.actions} onClick={(e) => e.preventDefault()}>
          <button className={styles.btnCall} onClick={handleCall} title="Call">📞 Call</button>
          <button className={styles.btnWA} onClick={handleWA} title="WhatsApp">💬 WA</button>
          <button className={styles.btnQuote} onClick={gateAction('Login to send a free quote request', () => setShowQuote(true))}>Quote</button>
          {listing.bookingEnabled && (
            <button
              className={styles.btnBook}
              onClick={gateAction('Login to book an appointment with this business', () => setShowBooking(true))}
            >
              <CalIcon size={13} style={{ marginRight: 4 }} /> Book
            </button>
          )}
          <button
            className={`${styles.btnSave} ${isSaved ? styles.btnSaved : ''}`}
            onClick={gateAction('Login to save this business', async () => {
              setSaving(true)
              await toggleSave(listing._id)
              setSaving(false)
            })}
            disabled={saving}
            title={isSaved ? 'Remove from saved' : 'Save business'}
          >
            {isSaved ? '🔖' : '🔖'}
          </button>
        </div>
      </Link>

      {showBooking && (
        <BookingModal listing={listing} onClose={() => setShowBooking(false)} />
      )}

      {showLoginPrompt && (
        <LoginModal
          title={loginReason}
          onClose={() => setShowLoginPrompt(false)}
          onSuccess={() => setShowLoginPrompt(false)}
        />
      )}

      {/* Quote modal */}
      {showQuote && (
        <div
          style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.45)', zIndex:1000, display:'flex', alignItems:'center', justifyContent:'center', padding:24 }}
          onClick={() => setShowQuote(false)}
        >
          <div
            style={{ background:'white', borderRadius:16, padding:24, width:'100%', maxWidth:380 }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ fontSize:16, fontWeight:800, color:'var(--navy)', marginBottom:2 }}>Get a Free Quote</h3>
            <p style={{ fontSize:11, color:'var(--muted)', marginBottom:16 }}>from {listing.name}</p>
            <form onSubmit={handleSendQuote}>
              <div style={{ marginBottom:12 }}>
                <label style={{ fontSize:11, fontWeight:700, color:'var(--navy)', display:'block', marginBottom:5 }}>Your Name *</label>
                <input
                  style={{ width:'100%', border:'1.5px solid var(--border)', borderRadius:9, padding:'10px 13px', fontSize:13, fontFamily:'inherit', outline:'none', boxSizing:'border-box' }}
                  placeholder="Rahul Sharma"
                  value={quoteForm.name}
                  onChange={(e) => setQuoteForm(p => ({ ...p, name: e.target.value }))}
                  autoFocus
                />
              </div>
              <div style={{ marginBottom:12 }}>
                <label style={{ fontSize:11, fontWeight:700, color:'var(--navy)', display:'block', marginBottom:5 }}>Phone Number *</label>
                <input
                  type="tel"
                  style={{ width:'100%', border:'1.5px solid var(--border)', borderRadius:9, padding:'10px 13px', fontSize:13, fontFamily:'inherit', outline:'none', boxSizing:'border-box' }}
                  placeholder="10-digit mobile"
                  value={quoteForm.phone}
                  onChange={(e) => setQuoteForm(p => ({ ...p, phone: e.target.value.replace(/\D/g,'').slice(0,10) }))}
                />
              </div>
              <div style={{ marginBottom:16 }}>
                <label style={{ fontSize:11, fontWeight:700, color:'var(--navy)', display:'block', marginBottom:5 }}>Message (optional)</label>
                <textarea
                  rows={2}
                  style={{ width:'100%', border:'1.5px solid var(--border)', borderRadius:9, padding:'10px 13px', fontSize:13, fontFamily:'inherit', outline:'none', resize:'vertical', boxSizing:'border-box' }}
                  placeholder="Describe what you need..."
                  value={quoteForm.message}
                  onChange={(e) => setQuoteForm(p => ({ ...p, message: e.target.value }))}
                />
              </div>
              <div style={{ display:'flex', gap:8, justifyContent:'flex-end' }}>
                <button type="button" onClick={() => setShowQuote(false)}
                  style={{ background:'none', border:'1.5px solid var(--border)', color:'var(--muted)', fontSize:12, fontWeight:700, padding:'9px 16px', borderRadius:8, cursor:'pointer', fontFamily:'inherit' }}>
                  Cancel
                </button>
                <button type="submit" disabled={quoteSending}
                  style={{ background:'var(--orange)', color:'white', border:'none', fontSize:12, fontWeight:700, padding:'9px 20px', borderRadius:8, cursor:'pointer', fontFamily:'inherit', opacity: quoteSending ? 0.6 : 1 }}>
                  {quoteSending ? 'Sending...' : 'Send Request →'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  )
}
