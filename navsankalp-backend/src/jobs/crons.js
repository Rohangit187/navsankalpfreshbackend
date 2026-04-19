const cron = require('node-cron')

// Helper: tomorrow's date string in IST (YYYY-MM-DD)
function tomorrowIST() {
  const istOffset = 5.5 * 60 * 60 * 1000
  const istNow    = new Date(Date.now() + istOffset)
  const tomorrow  = new Date(istNow.getTime() + 24 * 60 * 60 * 1000)
  return tomorrow.toISOString().slice(0, 10)
}

// ── 1. User booking reminders — 8 PM IST (14:30 UTC) ─────────
// Emails every confirmed user whose booking is tomorrow
cron.schedule('30 14 * * *', async () => {
  try {
    const Booking = require('../models/Booking')
    const { mail } = require('../config/email')
    const dateStr = tomorrowIST()
    console.log(`[CRON] User booking reminders for ${dateStr}`)

    const bookings = await Booking.find({ date: dateStr, status: 'confirmed', isDeleted: false })
      .populate('user',    'name email')
      .populate('listing', 'name address')

    for (const b of bookings) {
      if (!b.user?.email) continue
      const address = [
        b.listing?.address?.line1,
        b.listing?.address?.line2,
        b.listing?.address?.city,
      ].filter(Boolean).join(', ')

      mail.bookingReminderUser({
        to:           b.user.email,
        customerName: b.user.name || b.contactName,
        listingName:  b.listing?.name || 'your appointment',
        date:         b.date,
        time:         b.time,
        address,
      }).catch(() => {})
    }

    console.log(`[CRON] Sent reminders to ${bookings.filter(b => b.user?.email).length} users`)
  } catch (err) {
    console.error('[CRON] User reminder error:', err.message)
  }
}, { timezone: 'UTC' })

// ── 2. Owner nightly digest — 10 PM IST (16:30 UTC) ──────────
// Groups tomorrow's confirmed bookings by owner and emails each owner once
cron.schedule('30 16 * * *', async () => {
  try {
    const Booking = require('../models/Booking')
    const { mail } = require('../config/email')
    const dateStr = tomorrowIST()
    console.log(`[CRON] Owner booking digest for ${dateStr}`)

    const bookings = await Booking.find({ date: dateStr, status: 'confirmed', isDeleted: false })
      .populate({ path: 'listing', populate: { path: 'owner', select: 'name email' } })

    // Group by owner email
    const byOwner = {}
    for (const b of bookings) {
      const ownerEmail = b.listing?.owner?.email
      if (!ownerEmail) continue
      if (!byOwner[ownerEmail]) {
        byOwner[ownerEmail] = {
          ownerName: b.listing.owner.name || 'Business Owner',
          email:     ownerEmail,
          bookings:  [],
        }
      }
      byOwner[ownerEmail].bookings.push({
        contactName:  b.contactName,
        contactPhone: b.contactPhone,
        time:         b.time,
        listingName:  b.listing?.name || '—',
        notes:        b.notes || '',
      })
    }

    for (const { email, ownerName, bookings: ownerBookings } of Object.values(byOwner)) {
      mail.ownerBookingDigest({ to: email, ownerName, bookings: ownerBookings }).catch(() => {})
    }

    console.log(`[CRON] Sent digest to ${Object.keys(byOwner).length} owners`)
  } catch (err) {
    console.error('[CRON] Owner digest error:', err.message)
  }
}, { timezone: 'UTC' })

// ── 3. Auto-expire featured listings — midnight UTC daily ─────
cron.schedule('0 0 * * *', async () => {
  try {
    const Listing = require('../models/Listing')
    const result  = await Listing.updateMany(
      { featured: true, featuredUntil: { $lt: new Date() } },
      { $set: { featured: false, featuredUntil: null } }
    )
    if (result.modifiedCount > 0) {
      console.log(`[CRON] Auto-unfeatured ${result.modifiedCount} expired listing(s)`)
    }
  } catch (err) {
    console.error('[CRON] Feature expiry error:', err.message)
  }
}, { timezone: 'UTC' })

console.log('[CRON] Scheduled: user reminders (8PM IST), owner digest (10PM IST), feature expiry (midnight UTC)')
