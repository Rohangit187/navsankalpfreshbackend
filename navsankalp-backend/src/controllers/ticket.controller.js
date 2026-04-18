const Ticket = require('../models/Ticket')
const { mail } = require('../config/email')

// ── USER: POST /api/tickets  (logged-in or guest) ─────────
const createTicket = async (req, res) => {
  try {
    const { name, email, phone, category, subject, message } = req.body
    if (!name?.trim() || !subject?.trim() || !message?.trim()) {
      return res.status(400).json({ error: 'name, subject and message are required' })
    }

    const ticket = await Ticket.create({
      userId:   req.user?._id || null,
      name:     name.trim(),
      email:    email?.trim() || req.user?.email || '',
      phone:    phone?.trim() || req.user?.phone || '',
      category: category || 'general',
      subject:  subject.trim(),
      message:  message.trim(),
      priority: 'medium',
    })

    // Notify admin about new ticket
    mail.ticketCreated({
      ticketId: ticket.ticketId, name: ticket.name, email: ticket.email,
      category: ticket.category, subject: ticket.subject, message: ticket.message,
    }).catch(() => {})

    res.status(201).json({ ticket })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// ── USER: GET /api/tickets/mine  (own tickets) ────────────
const getMyTickets = async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query
    const skip = (Number(page) - 1) * Number(limit)

    // Match by userId OR email (for guests who later log in)
    const orClauses = [{ userId: req.user._id }]
    if (req.user.email) orClauses.push({ email: req.user.email.toLowerCase() })

    const query = { $or: orClauses }
    const [tickets, total] = await Promise.all([
      Ticket.find(query).sort({ lastActivityAt: -1 }).skip(skip).limit(Number(limit)),
      Ticket.countDocuments(query),
    ])

    res.json({ tickets, total, page: Number(page), pages: Math.ceil(total / Number(limit)) })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// ── USER: GET /api/tickets/:ticketId  (single ticket by readable ID) ──
const getTicketById = async (req, res) => {
  try {
    const ticket = await Ticket.findOne({ ticketId: req.params.ticketId })
    if (!ticket) return res.status(404).json({ error: 'Ticket not found' })

    // Only owner or admin can view
    const isOwner = req.user && (
      String(ticket.userId) === String(req.user._id) ||
      ticket.email === req.user.email?.toLowerCase()
    )
    if (!isOwner && req.user?.role !== 'admin') {
      return res.status(403).json({ error: 'Access denied' })
    }

    res.json({ ticket })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// ── USER: POST /api/tickets/:ticketId/reply  (user adds message) ──
const userReply = async (req, res) => {
  try {
    const { text } = req.body
    if (!text?.trim()) return res.status(400).json({ error: 'text is required' })

    const ticket = await Ticket.findOne({ ticketId: req.params.ticketId })
    if (!ticket) return res.status(404).json({ error: 'Ticket not found' })

    const isOwner = (
      String(ticket.userId) === String(req.user._id) ||
      ticket.email === req.user.email?.toLowerCase()
    )
    if (!isOwner && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Access denied' })
    }

    ticket.replies.push({ by: 'user', name: req.user.name || ticket.name, text: text.trim() })
    if (ticket.status === 'resolved') ticket.status = 'open'  // re-open if user replies after resolution
    ticket.lastActivityAt = new Date()
    await ticket.save()

    // Notify admin about user reply
    mail.ticketUserReply({
      ticketId: ticket.ticketId, ticketSubject: ticket.subject,
      userName: req.user.name || ticket.name, replyText: text.trim(),
    }).catch(() => {})

    res.json({ ticket })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// ── ADMIN: GET /api/admin/tickets  (all tickets) ──────────
const adminListTickets = async (req, res) => {
  try {
    const { page = 1, limit = 20, status, priority, category, search } = req.query
    const skip = (Number(page) - 1) * Number(limit)

    const query = {}
    if (status && status !== 'all')   query.status   = status
    if (priority && priority !== 'all') query.priority = priority
    if (category && category !== 'all') query.category = category
    if (search) {
      const re = new RegExp(search, 'i')
      query.$or = [
        { ticketId: re }, { name: re }, { email: re },
        { phone: re }, { subject: re },
      ]
    }

    const [tickets, total] = await Promise.all([
      Ticket.find(query)
        .populate('userId', 'name email phone role')
        .sort({ priority: -1, lastActivityAt: -1 })
        .skip(skip)
        .limit(Number(limit)),
      Ticket.countDocuments(query),
    ])

    // Summary counts
    const [open, inProgress, resolved] = await Promise.all([
      Ticket.countDocuments({ status: 'open' }),
      Ticket.countDocuments({ status: 'in_progress' }),
      Ticket.countDocuments({ status: 'resolved' }),
    ])

    res.json({
      tickets, total,
      page: Number(page),
      pages: Math.ceil(total / Number(limit)),
      summary: { open, inProgress, resolved, total: open + inProgress + resolved },
    })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// ── ADMIN: GET /api/admin/tickets/:ticketId  ──────────────
const adminGetTicket = async (req, res) => {
  try {
    const ticket = await Ticket.findOne({ ticketId: req.params.ticketId })
      .populate('userId', 'name email phone role createdAt')
    if (!ticket) return res.status(404).json({ error: 'Ticket not found' })
    res.json({ ticket })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// ── ADMIN: POST /api/admin/tickets/:ticketId/reply  ───────
const adminReply = async (req, res) => {
  try {
    const { text, status, priority } = req.body
    if (!text?.trim()) return res.status(400).json({ error: 'text is required' })

    const ticket = await Ticket.findOne({ ticketId: req.params.ticketId })
    if (!ticket) return res.status(404).json({ error: 'Ticket not found' })

    ticket.replies.push({ by: 'admin', name: req.user.name || 'Support Team', text: text.trim() })
    if (status)   ticket.status   = status
    if (priority) ticket.priority = priority

    if (status === 'resolved') ticket.resolvedAt = new Date()
    if (status === 'closed')   ticket.closedAt   = new Date()

    ticket.lastActivityAt = new Date()
    await ticket.save()

    // Notify user that admin replied
    if (ticket.email) {
      mail.ticketAdminReply({
        to: ticket.email, name: ticket.name, ticketId: ticket.ticketId,
        ticketSubject: ticket.subject, replyText: text.trim(),
      }).catch(() => {})
    }

    res.json({ ticket })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// ── ADMIN: PATCH /api/admin/tickets/:ticketId  (status/priority only) ──
const adminUpdateTicket = async (req, res) => {
  try {
    const { status, priority } = req.body
    const ticket = await Ticket.findOne({ ticketId: req.params.ticketId })
    if (!ticket) return res.status(404).json({ error: 'Ticket not found' })

    if (status)   { ticket.status   = status;   if (status === 'resolved') ticket.resolvedAt = new Date() }
    if (priority) { ticket.priority = priority }
    ticket.lastActivityAt = new Date()
    await ticket.save()

    res.json({ ticket })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

module.exports = {
  createTicket, getMyTickets, getTicketById, userReply,
  adminListTickets, adminGetTicket, adminReply, adminUpdateTicket,
}
