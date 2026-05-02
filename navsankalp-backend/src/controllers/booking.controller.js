const Booking = require('../models/Booking')
const Listing = require('../models/Listing')
const User    = require('../models/User')
const { notify } = require('../config/notify')
const { mail }   = require('../config/email')
const axios  = require('axios')

const sendExpoPush = async (pushToken, title, body, data = {}) => {
  if (!pushToken || !pushToken.startsWith('ExponentPushToken')) return
  try {
    await axios.post('https://exp.host/--/api/v2/push/send', {
      to: pushToken, title, body, data,
      sound: 'default', priority: 'high',
    }, { headers: { 'Content-Type': 'application/json' } })
  } catch {}
}

// ── USER ──────────────────────────────────────────────────────

// POST /api/listings/:id/bookings
const createBooking = async (req, res) => {
  try {
    const listing = await Listing.findOne({
      _id: req.params.id, isActive: true, isApproved: true,
      isHidden: false, isDeleted: false,
    })
    if (!listing)               return res.status(404).json({ error: 'Listing not found' })
    if (!listing.bookingEnabled) return res.status(400).json({ error: 'This business does not accept online bookings' })

    const { date, time, notes, service, contactName, contactPhone } = req.body
    if (!date || !time || !contactName || !contactPhone) {
      return res.status(422).json({ error: 'date, time, contactName, contactPhone are required' })
    }

    // Reject bookings for past dates or past times on today (IST = UTC+5:30)
    const IST_OFFSET = 5.5 * 60 * 60 * 1000
    const nowIST = new Date(Date.now() + IST_OFFSET)
    const today = nowIST.toISOString().slice(0, 10)
    if (date < today) {
      return res.status(400).json({ error: 'Cannot book for a past date' })
    }
    if (date === today) {
      const [timePart, period] = time.split(' ')
      if (timePart && period) {
        let [h, m] = timePart.split(':').map(Number)
        if (period === 'PM' && h !== 12) h += 12
        if (period === 'AM' && h === 12) h = 0
        const nowMinutes = nowIST.getUTCHours() * 60 + nowIST.getUTCMinutes()
        if (h * 60 + (m || 0) <= nowMinutes) {
          return res.status(400).json({ error: 'Please select a future time for today' })
        }
      }
    }

    // Check duplicate booking by same user on same date+time
    const duplicate = await Booking.findOne({
      listing: req.params.id,
      user:    req.user._id,
      date,
      time,
      status:  { $in: ['pending', 'confirmed'] },
    })
    if (duplicate) return res.status(400).json({ error: 'You already have a booking for this slot' })

    const booking = await Booking.create({
      listing:      req.params.id,
      user:         req.user._id,
      date, time, service, notes,
      contactName, contactPhone,
    })

    // Increment booking count
    await Listing.findByIdAndUpdate(req.params.id, { $inc: { bookingCount: 1 } })

    await booking.populate([
      { path: 'listing', select: 'name address phone' },
      { path: 'user',    select: 'name phone email' },
    ])

    // Email: booking request → owner; confirmation pending → customer
    const owner = await User.findById(listing.owner).select('name email').lean()
    const address = [listing.address?.line1, listing.address?.city].filter(Boolean).join(', ')
    if (owner?.email) {
      mail.bookingReceived({
        to: owner.email, ownerName: owner.name, listingName: listing.name,
        customerName: contactName, customerPhone: contactPhone, date, time, notes,
      }).catch(() => {})
    }
    if (req.user.email) {
      mail.bookingPending({
        to: req.user.email, customerName: contactName, listingName: listing.name,
        date, time,
      }).catch(() => {})
    }

    res.status(201).json({ booking })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// GET /api/user/bookings  (user's own bookings)
const getMyBookings = async (req, res) => {
  try {
    const { page = 1, limit = 10, status } = req.query
    const safeLimit = Math.min(Number(limit) || 10, 100)
    const skip  = (Number(page) - 1) * safeLimit
    const query = { user: req.user._id, isDeleted: false }
    if (status) query.status = status

    const [bookings, total] = await Promise.all([
      Booking.find(query)
        .populate('listing', 'name address photos phone')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(safeLimit),
      Booking.countDocuments(query),
    ])

    res.json({ bookings, total, page: Number(page), pages: Math.ceil(total / Number(limit)) })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// DELETE /api/user/bookings/:id  (user cancels booking)
const cancelBooking = async (req, res) => {
  try {
    const booking = await Booking.findOne({ _id: req.params.id, user: req.user._id, isDeleted: false })
    if (!booking) return res.status(404).json({ error: 'Booking not found' })

    if (booking.status !== 'pending') {
      return res.status(400).json({ error: `Cannot cancel a ${booking.status} booking` })
    }

    booking.status          = 'cancelled'
    booking.statusReason    = req.body.reason || 'Cancelled by user'
    booking.statusUpdatedAt = new Date()
    booking.statusUpdatedBy = req.user._id
    await booking.save()

    // Email owner and customer about cancellation
    await booking.populate([
      { path: 'listing', select: 'name owner' },
    ])
    const owner = await User.findById(booking.listing.owner).select('name email').lean()
    if (owner?.email) {
      mail.bookingCancelled({
        to: owner.email, ownerName: owner.name, listingName: booking.listing.name,
        customerName: booking.contactName, date: booking.date, time: booking.time,
      }).catch(() => {})
    }
    if (req.user.email) {
      mail.bookingCancelledUser({
        to: req.user.email, customerName: booking.contactName,
        listingName: booking.listing.name, date: booking.date, time: booking.time,
      }).catch(() => {})
    }

    res.json({ booking })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// ── OWNER ─────────────────────────────────────────────────────

// GET /api/owner/bookings
const getListingBookings = async (req, res) => {
  try {
    const { page = 1, limit = 20, status, listingId, date } = req.query
    const skip = (Number(page) - 1) * Number(limit)

    const myListings = await Listing.find({ owner: req.user._id, isDeleted: false }).select('_id')
    const listingIds = listingId ? [listingId] : myListings.map((l) => l._id)

    const query = { listing: { $in: listingIds }, isDeleted: false }
    if (status) query.status = status
    if (date)   query.date   = date

    const [bookings, total] = await Promise.all([
      Booking.find(query)
        .populate('listing', 'name')
        .populate('user', 'name phone')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit)),
      Booking.countDocuments(query),
    ])

    res.json({ bookings, total, page: Number(page), pages: Math.ceil(total / Number(limit)) })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// PUT /api/owner/bookings/:id  (owner accepts or rejects)
const updateBookingStatus = async (req, res) => {
  try {
    const { status, reason } = req.body
    if (!['confirmed', 'rejected'].includes(status)) {
      return res.status(400).json({ error: 'status must be confirmed or rejected' })
    }

    const booking = await Booking.findById(req.params.id)
      .populate('listing')
      .populate('user', 'name phone')

    if (!booking) return res.status(404).json({ error: 'Booking not found' })

    // Verify ownership
    if (String(booking.listing.owner) !== String(req.user._id)) {
      return res.status(403).json({ error: 'Not your booking' })
    }

    if (booking.status !== 'pending') {
      return res.status(400).json({ error: `Booking is already ${booking.status}` })
    }

    booking.status          = status
    booking.statusReason    = reason
    booking.statusUpdatedAt = new Date()
    booking.statusUpdatedBy = req.user._id
    await booking.save()

    // Track confirmed bookings for featured scoring
    if (status === 'confirmed') {
      await Listing.findByIdAndUpdate(booking.listing._id, { $inc: { confirmedBookingCount: 1 } })
    }

    // Email + push customer about confirmation or rejection
    const customer = await User.findById(booking.user._id || booking.user).select('name email pushToken').lean()
    const address  = [booking.listing.address?.line1, booking.listing.address?.city].filter(Boolean).join(', ')
    if (customer?.email) {
      if (status === 'confirmed') {
        mail.bookingConfirmed({
          to: customer.email, customerName: booking.contactName, listingName: booking.listing.name,
          date: booking.date, time: booking.time, address,
        }).catch(() => {})
      } else {
        mail.bookingRejected({
          to: customer.email, customerName: booking.contactName, listingName: booking.listing.name,
          date: booking.date, time: booking.time, reason,
        }).catch(() => {})
      }
    }
    if (customer?.pushToken) {
      const pushTitle = status === 'confirmed'
        ? `Booking Confirmed ✓`
        : `Booking Update`
      const pushBody = status === 'confirmed'
        ? `Your appointment at ${booking.listing.name} on ${booking.date} at ${booking.time} is confirmed.`
        : `Your booking at ${booking.listing.name} was not accepted${reason ? ': ' + reason : '.'}`
      sendExpoPush(customer.pushToken, pushTitle, pushBody, { screen: 'MyBookings' }).catch(() => {})
    }

    res.json({ booking })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// ── ADMIN ─────────────────────────────────────────────────────

// GET /api/admin/bookings
const adminGetBookings = async (req, res) => {
  try {
    const { page = 1, limit = 20, status, listingId } = req.query
    const skip  = (Number(page) - 1) * Number(limit)
    const query = { isDeleted: false }
    if (status)    query.status  = status
    if (listingId) query.listing = listingId

    const [bookings, total] = await Promise.all([
      Booking.find(query)
        .populate('listing', 'name address')
        .populate('user', 'name phone')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit)),
      Booking.countDocuments(query),
    ])

    res.json({ bookings, total, page: Number(page), pages: Math.ceil(total / Number(limit)) })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// DELETE /api/admin/bookings/:id  (admin soft deletes)
const adminDeleteBooking = async (req, res) => {
  try {
    await Booking.findByIdAndUpdate(req.params.id, {
      isDeleted: true, deletedAt: new Date(), deletedBy: req.user._id,
    })
    res.json({ message: 'Booking deleted' })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

module.exports = {
  createBooking, getMyBookings, cancelBooking,
  getListingBookings, updateBookingStatus,
  adminGetBookings, adminDeleteBooking,
}
