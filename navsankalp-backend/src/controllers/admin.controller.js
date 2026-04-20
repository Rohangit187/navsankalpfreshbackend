const Listing = require('../models/Listing')
const User    = require('../models/User')

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const Review  = require('../models/Review')
const Lead    = require('../models/Lead')
const Booking = require('../models/Booking')
const { notify } = require('../config/notify')
const { mail }   = require('../config/email')
const { redisClient } = require('../config/redis')

// ── LISTINGS ──────────────────────────────────────────────

// GET /api/admin/listings
// Supports: ?approved=false&hidden=false&name=sharma&city=mumbai&category=food-dining&page=1
const adminGetListings = async (req, res) => {
  try {
    const { approved, hidden, deleted, pendingPhotos, reEdited, name, city, category, page = 1, limit = 20 } = req.query
    const skip  = (Number(page) - 1) * Number(limit)
    const query = {}

    if (approved      !== undefined) query.isApproved = approved === 'true'
    if (hidden        !== undefined) query.isHidden   = hidden   === 'true'
    if (pendingPhotos === 'true')    query['photos.status'] = 'pending'
    if (reEdited      === 'true')    query.isEdited   = true
    if (deleted       !== undefined) query.isDeleted  = deleted  === 'true'
    else                             query.isDeleted  = false

    // Admin can search by business name
    if (name)     query.name            = new RegExp(escapeRegex(name), 'i')
    if (city)     query['address.city'] = new RegExp(escapeRegex(city), 'i')
    if (category) query.category        = category

    const [listings, total] = await Promise.all([
      Listing.find(query)
        .populate('owner', 'name phone email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit)),
      Listing.countDocuments(query),
    ])

    res.json({ listings, total, page: Number(page), pages: Math.ceil(total / Number(limit)) })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// GET /api/admin/listings/:id  (admin views any listing in full)
const adminGetListing = async (req, res) => {
  try {
    const listing = await Listing.findById(req.params.id)
      .populate('owner', 'name phone email role')
    if (!listing) return res.status(404).json({ error: 'Listing not found' })
    res.json({ listing })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// PUT /api/admin/listings/:id/approve
const approveListing = async (req, res) => {
  try {
    const { approved, verified, reason } = req.body
    const listing = await Listing.findById(req.params.id).populate('owner', 'phone name email')
    if (!listing) return res.status(404).json({ error: 'Listing not found' })

    const wasEdited = listing.isEdited  // capture before clearing

    if (wasEdited && listing.editDiff?.pending) {
      // Re-edit of an already-approved listing
      if (approved) {
        // Apply the pending changes to the live listing fields
        const pending = listing.editDiff.pending
        const applyFields = [
          'name', 'category', 'subcategory', 'subcategories', 'description', 'tags',
          'phone', 'altPhone', 'email', 'website', 'whatsapp', 'googleMapLink',
          'address', 'location', 'hours',
          'bookingEnabled', 'homeVisit', 'bookingDuration', 'bookingAdvance',
        ]
        applyFields.forEach(f => { if (pending[f] !== undefined) listing[f] = pending[f] })
        // markModified so Mongoose detects nested object changes
        listing.markModified('address')
        listing.markModified('location')
        listing.markModified('hours')
        listing.markModified('subcategories')
        listing.markModified('tags')
        if (pending.photos) {
          listing.photos = pending.photos.map(p => ({ ...p, status: 'approved' }))
        }
        listing.verified        = verified || false
        listing.rejectionReason = null
      } else {
        // Reject: discard the pending edit — old approved data stays, listing stays live
        listing.rejectionReason = reason || 'Your recent changes were not approved'
      }
      // Either way the listing stays approved and published
      listing.isApproved = true
      listing.isEdited   = false
      listing.editDiff   = null
    } else {
      // First-time listing: normal approve/reject flow
      listing.isApproved      = approved
      listing.isEdited        = false
      listing.editDiff        = null
      listing.verified        = verified || false
      listing.rejectionReason = approved ? null : (reason || 'Does not meet our guidelines')
      if (approved) {
        listing.photos = listing.photos.map(p =>
          p.status === 'pending' ? { ...p.toObject(), status: 'approved' } : p
        )
      }
    }

    if (req.body.adminNotes) listing.adminNotes = req.body.adminNotes
    await listing.save()

    // Invalidate cache
    try { await redisClient.del(`listing:${listing._id}`) } catch (_) {}

    // Notify owner via WhatsApp + Email
    if (listing.owner?.phone) {
      if (approved) notify.listingApproved(listing.owner.phone, listing.name).catch(() => {})
      else notify.listingRejected(listing.owner.phone, listing.name, listing.rejectionReason).catch(() => {})
    }
    if (listing.owner?.email) {
      if (approved) {
        mail.listingApproved({
          to: listing.owner.email, ownerName: listing.owner.name,
          listingName: listing.name, listingId: listing._id,
        }).catch(() => {})
      } else if (wasEdited) {
        mail.listingEditRejected({
          to: listing.owner.email, ownerName: listing.owner.name,
          listingName: listing.name, reason: listing.rejectionReason,
        }).catch(() => {})
      } else {
        mail.listingRejected({
          to: listing.owner.email, ownerName: listing.owner.name,
          listingName: listing.name, reason: listing.rejectionReason,
        }).catch(() => {})
      }
    }

    res.json({ listing })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// PUT /api/admin/listings/:id/feature
const featureListing = async (req, res) => {
  try {
    const { featured, featuredUntil } = req.body
    const update = { featured }
    if (featured && featuredUntil) update.featuredUntil = new Date(featuredUntil)
    else if (!featured) update.featuredUntil = null
    const listing = await Listing.findByIdAndUpdate(req.params.id, update, { new: true })
    try { await redisClient.del(`listing:${req.params.id}`) } catch (_) {}
    res.json({ listing })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// PUT /api/admin/listings/:id/hide  (soft hide — shown in admin but not to public)
const hideListing = async (req, res) => {
  try {
    const { hide, reason } = req.body
    const listing = await Listing.findByIdAndUpdate(
      req.params.id,
      {
        isHidden:   hide,
        hiddenAt:   hide ? new Date() : null,
        hiddenBy:   hide ? req.user._id : null,
        hideReason: hide ? (reason || 'Violated guidelines') : null,
      },
      { new: true }
    )
    if (!listing) return res.status(404).json({ error: 'Listing not found' })
    try { await redisClient.del(`listing:${req.params.id}`) } catch (_) {}
    res.json({ listing, message: hide ? 'Listing hidden from public' : 'Listing unhidden' })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// DELETE /api/admin/listings/:id  (soft delete — permanent removal from public + admin marked)
const adminDeleteListing = async (req, res) => {
  try {
    const listing = await Listing.findByIdAndUpdate(
      req.params.id,
      {
        isDeleted: true, deletedAt: new Date(), deletedBy: req.user._id,
        isActive:  false, isHidden: true,
      },
      { new: true }
    )
    if (!listing) return res.status(404).json({ error: 'Listing not found' })
    try { await redisClient.del(`listing:${req.params.id}`) } catch (_) {}
    res.json({ message: 'Listing soft-deleted' })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// PUT /api/admin/listings/:id/offer  (admin sets/clears promo offer badge)
const setListingOffer = async (req, res) => {
  try {
    const { text, expiresAt } = req.body
    const update = text
      ? { offer: { text: String(text).slice(0, 80), expiresAt: expiresAt || null } }
      : { offer: { text: null, expiresAt: null } }
    const listing = await Listing.findByIdAndUpdate(req.params.id, update, { new: true })
    if (!listing) return res.status(404).json({ error: 'Listing not found' })
    try { await redisClient.del(`listing:${req.params.id}`) } catch (_) {}
    res.json({ listing, message: text ? 'Offer set' : 'Offer removed' })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// PUT /api/admin/listings/:id/notes  (admin adds internal notes)
const addAdminNotes = async (req, res) => {
  try {
    const listing = await Listing.findByIdAndUpdate(
      req.params.id,
      { adminNotes: req.body.notes },
      { new: true }
    )
    res.json({ listing })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// ── USERS ─────────────────────────────────────────────────

// GET /api/admin/users
const adminGetUsers = async (req, res) => {
  try {
    const { role, page = 1, limit = 20, name, phone } = req.query
    const skip  = (Number(page) - 1) * Number(limit)
    const query = { isDeleted: false }
    if (role)  query.role  = role
    if (name)  query.name  = new RegExp(escapeRegex(name), 'i')
    if (phone) query.phone = new RegExp(escapeRegex(phone))

    const [users, total] = await Promise.all([
      User.find(query).select('-passwordHash -firebaseUid').sort({ createdAt: -1 }).skip(skip).limit(Number(limit)),
      User.countDocuments(query),
    ])

    res.json({ users, total, page: Number(page), pages: Math.ceil(total / Number(limit)) })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// PUT /api/admin/users/:id
const adminUpdateUser = async (req, res) => {
  try {
    const { role, isActive } = req.body
    const user = await User.findByIdAndUpdate(
      req.params.id,
      {
        ...(role     !== undefined && { role }),
        ...(isActive !== undefined && { isActive }),
      },
      { new: true }
    )
    res.json({ user })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// DELETE /api/admin/users/:id  (soft delete)
const adminDeleteUser = async (req, res) => {
  try {
    await User.findByIdAndUpdate(req.params.id, {
      isDeleted: true, deletedAt: new Date(), deletedBy: req.user._id, isActive: false,
    })
    res.json({ message: 'User soft-deleted' })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// ── REVIEWS ───────────────────────────────────────────────

// GET /api/admin/reviews
const adminGetReviews = async (req, res) => {
  try {
    const { reported, hidden, deleted, listingId, page = 1, limit = 20 } = req.query
    const skip  = (Number(page) - 1) * Number(limit)
    const query = {}

    if (reported  !== undefined) query.isReported = reported === 'true'
    if (hidden    !== undefined) query.isHidden   = hidden   === 'true'
    if (deleted   !== undefined) query.isDeleted  = deleted  === 'true'
    else                         query.isDeleted  = false
    if (listingId) query.listing = listingId

    const reviews = await Review.find(query)
      .populate('user',    'name phone')
      .populate('listing', 'name')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit))

    res.json({ reviews })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// PUT /api/admin/reviews/:id/hide  (hide from public but keep in DB)
const hideReview = async (req, res) => {
  try {
    const { hide, reason } = req.body
    const review = await Review.findByIdAndUpdate(
      req.params.id,
      {
        isHidden:   hide,
        hiddenAt:   hide ? new Date() : null,
        hiddenBy:   hide ? req.user._id : null,
        hideReason: hide ? (reason || 'Violates review policy') : null,
      },
      { new: true }
    )
    if (!review) return res.status(404).json({ error: 'Review not found' })
    res.json({ review, message: hide ? 'Review hidden' : 'Review unhidden' })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// DELETE /api/admin/reviews/:id  (soft delete)
const adminDeleteReview = async (req, res) => {
  try {
    const review = await Review.findByIdAndUpdate(
      req.params.id,
      { isDeleted: true, deletedAt: new Date(), deletedBy: req.user._id, isHidden: true },
      { new: true }
    )
    if (!review) return res.status(404).json({ error: 'Review not found' })
    res.json({ message: 'Review soft-deleted' })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// ── ANALYTICS ─────────────────────────────────────────────

// GET /api/admin/analytics
const adminAnalytics = async (req, res) => {
  try {
    const [
      totalUsers, activeUsers, totalListings,
      pendingListings, hiddenListings,
      totalReviews, reportedReviews,
      totalLeads, totalBookings,
      newUsersThisWeek, newListingsThisWeek,
      pendingPhotoListings, reEditedListings,
    ] = await Promise.all([
      User.countDocuments({ isDeleted: false }),
      User.countDocuments({ isDeleted: false, isActive: true }),
      Listing.countDocuments({ isDeleted: false }),
      Listing.countDocuments({ isApproved: false, isDeleted: false }),
      Listing.countDocuments({ isHidden: true, isDeleted: false }),
      Review.countDocuments({ isDeleted: false }),
      Review.countDocuments({ isReported: true, isDeleted: false }),
      Lead.countDocuments(),
      Booking.countDocuments({ isDeleted: false }),
      User.countDocuments({ createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } }),
      Listing.countDocuments({ createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } }),
      Listing.countDocuments({ 'photos.status': 'pending', isDeleted: false }),
      Listing.countDocuments({ isEdited: true, isDeleted: false }),
    ])

    res.json({
      totalUsers, activeUsers,
      totalListings, pendingListings, hiddenListings,
      totalReviews, reportedReviews,
      totalLeads, totalBookings,
      newUsersThisWeek, newListingsThisWeek,
      pendingPhotoListings, reEditedListings,
    })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// PUT /api/admin/listings/:id/photos  { photoUrl, status: 'approved'|'rejected' }
const adminUpdatePhotoStatus = async (req, res) => {
  try {
    const { photoUrl, status } = req.body
    if (!photoUrl || !['approved', 'rejected'].includes(status))
      return res.status(400).json({ error: 'photoUrl and status (approved|rejected) required' })

    const listing = await Listing.findById(req.params.id)
    if (!listing) return res.status(404).json({ error: 'Listing not found' })

    const photo = listing.photos.find(p => p.url === photoUrl)
    if (!photo) return res.status(404).json({ error: 'Photo not found' })

    photo.status = status
    await listing.save()
    try { await redisClient.del(`listing:${listing._id}`) } catch (_) {}

    res.json({ success: true, photos: listing.photos })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// POST /api/admin/listings/create-free
// Admin creates a listing directly for any owner, bypassing payment
const { uploadToStorage } = require('../middleware/upload')

const adminCreateFreeListing = async (req, res) => {
  try {
    const {
      ownerPhone, ownerEmail, name, category, phone,
      altPhone, email, website, whatsapp, googleMapLink, description,
      subcategories, tags, address, location,
      bookingEnabled, homeVisit,
    } = req.body

    if (!name || !category || !phone) return res.status(400).json({ error: 'name, category and phone are required' })

    // Find owner by phone or email
    let owner = null
    if (ownerPhone) owner = await User.findOne({ phone: ownerPhone.replace(/\D/g,''), isDeleted: false })
    if (!owner && ownerEmail) owner = await User.findOne({ email: ownerEmail.toLowerCase().trim(), isDeleted: false })
    if (!owner) return res.status(404).json({ error: 'Owner not found. Make sure they have registered first.' })

    const addressObj = typeof address === 'string' ? JSON.parse(address) : (address || {})
    const subcatsArr  = typeof subcategories === 'string' ? JSON.parse(subcategories) : (subcategories || [])
    const tagsArr     = typeof tags === 'string' ? tags.split(',').map(t => t.trim()).filter(Boolean) : (tags || [])
    const coordsArr   = location
      ? (typeof location === 'string' ? JSON.parse(location) : location)
      : [75.7873, 26.9124] // fallback Jaipur coords

    // Upload photos if provided
    let photos = []
    if (req.files?.length) {
      const urls = await Promise.all(req.files.map(f => uploadToStorage(f, 'listings')))
      photos = urls.map(url => ({ url, status: 'approved' }))
    }

    const listing = await Listing.create({
      name,
      category,
      subcategory: subcatsArr[0] || '',
      subcategories: subcatsArr,
      phone,
      altPhone:  altPhone  || '',
      email:     email     || '',
      website:       website       || '',
      whatsapp:      whatsapp      || '',
      googleMapLink: googleMapLink || '',
      description:   description   || '',
      tags: tagsArr,
      address: addressObj,
      location: { type: 'Point', coordinates: coordsArr },
      photos,
      bookingEnabled: bookingEnabled === 'true' || bookingEnabled === true,
      homeVisit:      homeVisit      === 'true' || homeVisit      === true,
      owner: owner._id,
      isApproved: true,
      verified:   true,
      isActive:   true,
      plan: 'free',
      planExpiresAt: null,
    })

    // Upgrade owner role if needed
    if (owner.role === 'searcher') {
      await User.findByIdAndUpdate(owner._id, { role: 'owner' })
    }

    res.status(201).json({ listing, ownerName: owner.name })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

module.exports = {
  adminGetListings, adminGetListing,
  approveListing, featureListing, hideListing, adminDeleteListing, addAdminNotes, setListingOffer,
  adminGetUsers, adminUpdateUser, adminDeleteUser,
  adminGetReviews, hideReview, adminDeleteReview,
  adminAnalytics, adminCreateFreeListing, adminUpdatePhotoStatus,
}
