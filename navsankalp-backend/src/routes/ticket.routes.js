const router       = require('express').Router()
const verifyToken  = require('../middleware/verifyToken')
const verifyRole   = require('../middleware/verifyRole')
const {
  createTicket, getMyTickets, getTicketById, userReply,
  adminListTickets, adminGetTicket, adminReply, adminUpdateTicket,
} = require('../controllers/ticket.controller')

// ── Public / optional-auth ────────────────────────────────
// Guests can submit tickets; logged-in users get userId attached
const verifyTokenOptional = async (req, res, next) => {
  try {
    const header = req.headers.authorization
    if (!header?.startsWith('Bearer ')) return next()
    await verifyToken(req, res, next)
  } catch (_) { next() }
}

router.post('/',  verifyTokenOptional, createTicket)

// ── Authenticated user ────────────────────────────────────
router.get('/mine',            verifyToken, getMyTickets)
router.get('/:ticketId',       verifyToken, getTicketById)
router.post('/:ticketId/reply',verifyToken, userReply)

// ── Admin ─────────────────────────────────────────────────
router.get('/admin/all',                    verifyToken, verifyRole('admin'), adminListTickets)
router.get('/admin/:ticketId',              verifyToken, verifyRole('admin'), adminGetTicket)
router.post('/admin/:ticketId/reply',       verifyToken, verifyRole('admin'), adminReply)
router.patch('/admin/:ticketId',            verifyToken, verifyRole('admin'), adminUpdateTicket)

module.exports = router
