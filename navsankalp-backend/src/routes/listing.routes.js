const router = require('express').Router()
const {
  searchListings, suggestListings, getNearby, getCategories,
  getListing, getListingBySlug, trackEvent,
  getMyListings, getMyListingById, getListingStats,
  createListing, updateListing, setCoverPhoto, deletePhoto, deleteListing,
  saveListing, getSavedListings,
  withdrawEdit, resubmitListing,
} = require('../controllers/listing.controller')
const verifyToken = require('../middleware/verifyToken')
const verifyRole  = require('../middleware/verifyRole')
const { upload, uploadLarge } = require('../middleware/upload')

// ── Public static paths first (all named routes MUST be before /:id) ──
router.get('/categories',        getCategories)
router.get('/search',            searchListings)
router.get('/suggest',           suggestListings)
router.get('/nearby',            getNearby)
router.get('/slug/:slug',        getListingBySlug)

// Public: get all active offers sorted by priority → rating
router.get('/offers', async (req, res) => {
  try {
    const Listing = require('../models/Listing')
    const { limit = 20, page = 1 } = req.query
    const skip = (Number(page) - 1) * Number(limit)

    const query = {
      'offer.text': { $exists: true, $ne: '' },
      'offer.hidden': { $ne: true },
      isActive: true,
      isDeleted: false,
      $or: [{ 'offer.expiresAt': { $exists: false } }, { 'offer.expiresAt': null }, { 'offer.expiresAt': { $gte: new Date() } }],
    }

    const [docs, total] = await Promise.all([
      Listing.find(query)
        .select('name category subcategory address rating reviewCount photos offer phone whatsapp isApproved location')
        .sort({ 'offer.priority': -1, rating: -1, reviewCount: -1 })
        .skip(skip)
        .limit(Number(limit)),
      Listing.countDocuments(query),
    ])

    res.json({ offers: docs, total, page: Number(page), pages: Math.ceil(total / Number(limit)) })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// GET /listings/featured — admin-pinned first, then scored by rating + reviews + views + confirmed bookings
// Formula: rating×20 + reviews×2 + confirmedBookings×5 + views×0.05
router.get('/featured', async (req, res) => {
  try {
    const Listing = require('../models/Listing')
    const { city = 'Jaipur', limit = 8 } = req.query
    const base = { isActive: true, isApproved: true, isHidden: false, isDeleted: false, 'address.city': city }

    const scoreFields = { score: {
      $add: [
        { $multiply: ['$rating',                20] },  // rating (0–5) → 0–100
        { $multiply: ['$reviewCount',            2] },  // each review = 2pts
        { $multiply: ['$confirmedBookingCount',  5] },  // each confirmed booking = 5pts
        { $multiply: ['$viewCount',           0.05] },  // each visit = 0.05pts (dampened)
      ]
    }}

    // Admin-pinned: always first, sorted by score within pinned group
    const pinned = await Listing.aggregate([
      { $match: { ...base, featured: true } },
      { $addFields: scoreFields },
      { $sort: { score: -1 } },
      { $limit: Number(limit) },
      { $project: { score: 0 } },
    ])

    const needed = Number(limit) - pinned.length
    let fillers = []
    if (needed > 0) {
      const excludeIds = pinned.map(p => p._id)
      fillers = await Listing.aggregate([
        { $match: { ...base, featured: { $ne: true }, _id: { $nin: excludeIds } } },
        { $addFields: scoreFields },
        { $sort: { score: -1 } },
        { $limit: needed },
        { $project: { score: 0 } },
      ])
    }

    res.json({ listings: [...pinned, ...fillers] })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// ── Owner / Admin (must be before /:id to avoid param collision) ──
router.get('/owner/my',                  verifyToken, verifyRole('owner', 'admin'), getMyListings)
router.get('/owner/listings/:id',        verifyToken, verifyRole('owner', 'admin'), getMyListingById)
router.get('/owner/listings/:id/stats',  verifyToken, verifyRole('owner', 'admin'), getListingStats)

// ── Authenticated ─────────────────────────────────────────
router.get('/user/saved',        verifyToken, getSavedListings)
router.post('/:id/save',         verifyToken, saveListing)

// ── Public dynamic ────────────────────────────────────────
router.get('/:id',               getListing)
router.post('/:id/track',        trackEvent)

router.post('/',
  verifyToken, verifyRole('searcher', 'owner', 'admin'),
  upload.array('photos', 10),
  createListing
)
router.put('/:id',
  verifyToken, verifyRole('owner', 'admin'),
  upload.array('photos', 10),
  updateListing
)
// Owner can set/clear offer on their own listing (with optional image upload)
const { uploadToStorage } = require('../middleware/upload')
router.put('/:id/offer', verifyToken, verifyRole('owner', 'admin'), uploadLarge.single('offerImage'), async (req, res) => {
  try {
    const Listing = require('../models/Listing')
    const query = req.user.role === 'admin'
      ? { _id: req.params.id, isDeleted: false }
      : { _id: req.params.id, owner: req.user._id, isDeleted: false }
    const listing = await Listing.findOne(query)
    if (!listing) return res.status(404).json({ error: 'Listing not found' })

    if (req.body.text) {
      let imageUrl = listing.offer?.image || null
      if (req.file) {
        imageUrl = await uploadToStorage(req.file, 'offers')
      }
      listing.offer = {
        text:      req.body.text,
        image:     imageUrl,
        expiresAt: req.body.expiresAt || null,
        priority:  listing.offer?.priority || 0,
        hidden:    listing.offer?.hidden   || false,
      }
    } else {
      listing.offer = undefined
    }
    await listing.save()
    res.json({ success: true, offer: listing.offer })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

router.put('/:id/closed-dates', verifyToken, verifyRole('owner', 'admin'), async (req, res) => {
  try {
    const listing = await require('../models/Listing').findOne({ _id: req.params.id, owner: req.user._id, isDeleted: false })
    if (!listing) return res.status(404).json({ error: 'Listing not found' })
    listing.closedDates = req.body.closedDates || []
    await listing.save()
    res.json({ success: true, closedDates: listing.closedDates })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})
router.put('/:id/withdraw-edit', verifyToken, verifyRole('owner'), withdrawEdit)
router.put('/:id/resubmit',      verifyToken, verifyRole('owner'), resubmitListing)
router.put('/:id/photo/cover', verifyToken, verifyRole('owner', 'admin'), setCoverPhoto)
router.delete('/:id/photo',  verifyToken, verifyRole('owner', 'admin'), deletePhoto)
router.delete('/:id',        verifyToken, verifyRole('owner', 'admin'), deleteListing)

module.exports = router
