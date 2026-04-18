const router = require('express').Router()
const {
  createBooking, getMyBookings, cancelBooking,
  getListingBookings, updateBookingStatus,
  adminGetBookings, adminDeleteBooking,
} = require('../controllers/booking.controller')
const verifyToken = require('../middleware/verifyToken')
const verifyRole  = require('../middleware/verifyRole')

// ── User ──────────────────────────────────────────────────────
router.post('/listings/:id/bookings', verifyToken, createBooking)
router.get('/user/bookings',          verifyToken, getMyBookings)
router.delete('/user/bookings/:id',   verifyToken, cancelBooking)

// ── Owner ─────────────────────────────────────────────────────
router.get('/owner/bookings',         verifyToken, verifyRole('owner', 'admin'), getListingBookings)
router.put('/owner/bookings/:id',     verifyToken, verifyRole('owner', 'admin'), updateBookingStatus)

// ── Admin ─────────────────────────────────────────────────────
router.get('/admin/bookings',         verifyToken, verifyRole('admin'), adminGetBookings)
router.delete('/admin/bookings/:id',  verifyToken, verifyRole('admin'), adminDeleteBooking)

module.exports = router
