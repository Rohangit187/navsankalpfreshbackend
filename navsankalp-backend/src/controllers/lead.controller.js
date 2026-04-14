const Lead    = require('../models/Lead')
const Listing = require('../models/Listing')
const User    = require('../models/User')
const { notificationQueue } = require('../config/redis')
const { mail } = require('../config/email')

// POST /api/listings/:id/leads
const createLead = async (req, res) => {
  try {
    const listing = await Listing.findOne({ _id: req.params.id, isActive: true, isDeleted: false })
    if (!listing) return res.status(404).json({ error: 'Listing not found' })

    const lead = await Lead.create({
      listing:      req.params.id,
      user:         req.user?._id || null,
      type:         req.body.type,
      message:      req.body.message,
      contactName:  req.body.contactName,
      contactPhone: req.body.contactPhone,
      contactEmail: req.body.contactEmail,
      source:       req.body.source || 'web',
    })

    // Increment listing lead count
    await Listing.findByIdAndUpdate(req.params.id, { $inc: { leadCount: 1 } })

    // Fire-and-forget — don't block response on Redis
    notificationQueue.add('lead-notification', {
      listingId:   req.params.id,
      listingName: listing.name,
      ownerPhone:  listing.phone,
      leadType:    lead.type,
      contactName: lead.contactName,
    }).catch((err) => console.error('Queue error:', err.message))

    // Email owner about new lead
    const owner = await User.findById(listing.owner).select('name email').lean()
    if (owner?.email) {
      mail.newLead({
        to: owner.email, ownerName: owner.name, listingName: listing.name,
        leadType: lead.type, contactName: lead.contactName,
        contactPhone: lead.contactPhone, message: lead.message,
      }).catch(() => {})
    }

    res.status(201).json({ lead })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// GET /api/owner/leads
const getMyLeads = async (req, res) => {
  try {
    const { page = 1, limit = 20, status, listingId, type } = req.query
    const skip = (Number(page) - 1) * Number(limit)

    const myListings = await Listing.find({ owner: req.user._id, isDeleted: false }).select('_id')
    const listingIds = listingId ? [listingId] : myListings.map((l) => l._id)

    const query = { listing: { $in: listingIds } }
    if (status) query.status = status
    if (type)   query.type   = type

    const [leads, total] = await Promise.all([
      Lead.find(query)
        .populate('listing', 'name')
        .populate('user', 'name phone')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit)),
      Lead.countDocuments(query),
    ])

    res.json({ leads, total, page: Number(page), pages: Math.ceil(total / Number(limit)) })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// PUT /api/owner/leads/:id
const updateLeadStatus = async (req, res) => {
  try {
    const lead = await Lead.findById(req.params.id).populate('listing')
    if (!lead) return res.status(404).json({ error: 'Lead not found' })

    if (String(lead.listing.owner) !== String(req.user._id)) {
      return res.status(403).json({ error: 'Not your lead' })
    }

    lead.status = req.body.status
    await lead.save()
    res.json({ lead })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// GET /api/owner/analytics
const getOwnerAnalytics = async (req, res) => {
  try {
    const listings   = await Listing.find({ owner: req.user._id, isDeleted: false }).select('_id name viewCount leadCount bookingCount whatsappClicks callClicks saveCount rating reviewCount')
    const listingIds = listings.map((l) => l._id)

    const [leadStats, bookingStats] = await Promise.all([
      Lead.aggregate([
        { $match: { listing: { $in: listingIds } } },
        { $group: { _id: { listing: '$listing', type: '$type' }, count: { $sum: 1 } } },
      ]),
      require('../models/Booking').aggregate([
        { $match: { listing: { $in: listingIds }, isDeleted: false } },
        { $group: { _id: { listing: '$listing', status: '$status' }, count: { $sum: 1 } } },
      ]),
    ])

    const summary = listings.reduce((acc, l) => ({
      totalViews:      acc.totalViews      + l.viewCount,
      totalLeads:      acc.totalLeads      + l.leadCount,
      totalBookings:   acc.totalBookings   + l.bookingCount,
      totalWhatsapp:   acc.totalWhatsapp   + l.whatsappClicks,
      totalCalls:      acc.totalCalls      + l.callClicks,
      totalSaves:      acc.totalSaves      + (l.saveCount || 0),
    }), { totalViews: 0, totalLeads: 0, totalBookings: 0, totalWhatsapp: 0, totalCalls: 0, totalSaves: 0 })

    res.json({ listings, leadStats, bookingStats, summary })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

module.exports = { createLead, getMyLeads, updateLeadStatus, getOwnerAnalytics, Lead }
