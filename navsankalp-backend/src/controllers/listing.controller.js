const Listing  = require('../models/Listing')
const { redisClient } = require('../config/redis')
const { uploadToStorage, deleteFromStorage } = require('../middleware/upload')
const { CATEGORIES } = require('../data/categories')
const { getSynonymCategory } = require('../data/synonyms')
const { fuzzySearchBusinesses, fuzzySearchCategories, didYouMean, invalidateFuzzyCache } = require('../utils/fuzzySearch')
const { getActiveCategories, isCategoryActive } = require('../utils/activeCategories')

// ── Helpers ───────────────────────────────────────────────
const VISIBLE = { isActive: true, isApproved: true, isHidden: false, isDeleted: false }

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const invalidateListingCache = async (id) => {
  try { await redisClient.del(`listing:${id}`) } catch (_) {}
}

// Wipe all search result caches (call when listings change so results are fresh)
const invalidateSearchCache = async () => {
  try {
    let cursor = '0'
    do {
      const reply = await redisClient.scan(cursor, { MATCH: 'search:v5:*', COUNT: 100 })
      cursor = reply.cursor
      if (reply.keys.length) await redisClient.del(reply.keys)
    } while (cursor !== '0')
  } catch (_) {}
}

// ── PUBLIC ────────────────────────────────────────────────

// GET /api/listings/search
const searchListings = async (req, res) => {
  try {
    const { q, city, lat, lng, radius, category, subcategory, page = 1, limit = 20, sort = 'rating', verified, minRating, openNow, bookingEnabled, homeVisit } = req.query
    const skip = (Number(page) - 1) * Number(limit)

    const cacheKey = `search:v5:${q}:${city}:${lat}:${lng}:${radius}:${category}:${subcategory}:${sort}:${page}:${verified}:${minRating}:${openNow}:${bookingEnabled}:${homeVisit}`
    try {
      const cached = await redisClient.get(cacheKey)
      if (cached) return res.json(JSON.parse(cached))
    } catch (_) {}

    let query = { ...VISIBLE }

    // ── Synonym expansion: "meal" → food-dining, "doctor" → health-medical, etc.
    // Skip synonym if admin has disabled that category
    const rawSynonym = q ? getSynonymCategory(q) : null
    const synonymCategory = rawSynonym && isCategoryActive(rawSynonym) ? rawSynonym : null
    const effectiveCategory = category || synonymCategory || null

    if (effectiveCategory)    query.category       = effectiveCategory
    if (subcategory)          query.subcategory    = subcategory
    if (city)                 query['address.city'] = new RegExp(escapeRegex(city), 'i')
    if (verified === 'true')  query.isApproved     = true
    if (minRating)            query.rating         = { $gte: Number(minRating) }

    // Open Now: check actual current time against stored hours
    if (openNow === 'true') {
      const dayMap = ['sun','mon','tue','wed','thu','fri','sat']
      const today  = dayMap[new Date().getDay()]
      const now    = new Date()
      const curMin = now.getHours() * 60 + now.getMinutes()
      // Filter: not closed today AND has hours set
      query[`hours.${today}.closed`] = { $ne: true }
      query[`hours.${today}.open`]   = { $exists: true }
      query[`hours.${today}.close`]  = { $exists: true }
      // Post-filter in JS for time range (MongoDB can't compare time strings natively)
      // We'll do the string-time check after fetching (see below)
    }
    if (bookingEnabled === 'true') query.bookingEnabled = true
    if (homeVisit === 'true')      query.homeVisit       = true

    let listings
    let geoTotal = null  // set only for geo path; null means use countDocuments below

    if (lat && lng) {
      // Geo search — use $facet so total reflects actual geo radius, not all docs
      // radius param (metres) takes priority; else distance sort = no cap, others = 15km
      const maxDist = radius ? Number(radius) : (sort === 'distance' ? undefined : 15000)

      const geoStage = {
        $geoNear: {
          near:          { type: 'Point', coordinates: [parseFloat(lng), parseFloat(lat)] },
          distanceField: 'distance',
          ...(maxDist ? { maxDistance: maxDist } : {}),
          spherical:     true,
          query,
        },
      }
      const geoSortObj = sort === 'distance' ? { distance: 1 }
                       : sort === 'rating'   ? { featured: -1, rating: -1 }
                       : sort === 'newest'   ? { createdAt: -1 }
                       : sort === 'category' ? { category: 1, name: 1 }
                       : { featured: -1, rating: -1, distance: 1 }

      const projectStage = { $project: {
        name: 1, category: 1, subcategory: 1, subcategories: 1, address: 1, rating: 1,
        reviewCount: 1, photos: { $slice: ['$photos', 1] }, phone: 1,
        verified: 1, isApproved: 1, featured: 1, distance: 1, bookingEnabled: 1,
        hours: 1, offer: 1, whatsapp: 1, closedDates: 1, location: 1,
        homeVisit: 1, tags: 1, isActive: 1,
      }}

      // If synonym resolved to a category, still narrow by the original term
      // (e.g. "dhaba" → food-dining AND subcategory/name contains "dhaba")
      // Otherwise use $text search + regex fallback on name
      const qMatchStage = q
        ? [{ $match: { $or: [
            ...(!synonymCategory ? [{ $text: { $search: q } }] : []),
            { name: new RegExp(escapeRegex(q), 'i') },
            { subcategory: new RegExp(escapeRegex(q), 'i') },
            { tags: new RegExp(escapeRegex(q), 'i') },
          ]}}]
        : []

      const pipeline = [
        geoStage,
        ...qMatchStage,
        { $sort: geoSortObj },
        { $facet: {
          data:  [{ $skip: skip }, { $limit: Number(limit) }, projectStage],
          total: [{ $count: 'n' }],
        }},
      ]

      const [facet] = await Listing.aggregate(pipeline)
      listings = facet?.data || []
      geoTotal = facet?.total?.[0]?.n ?? 0
    } else {
      if (q) {
        // Try text search (skip if synonym resolved — avoid double-category bias)
        // Always add regex filters so "dhaba" finds dhaba-specific businesses within food-dining
        query.$or = [
          ...(!synonymCategory ? [{ $text: { $search: q } }] : []),
          { name: new RegExp(escapeRegex(q), 'i') },
          { subcategory: new RegExp(escapeRegex(q), 'i') },
          { tags: new RegExp(escapeRegex(q), 'i') },
        ]
      }
      const sortObj = sort === 'rating'   ? { featured: -1, rating: -1 }
                    : sort === 'newest'   ? { createdAt: -1 }
                    : sort === 'reviews'  ? { reviewCount: -1 }
                    : sort === 'category' ? { category: 1, name: 1 }
                    : { featured: -1, rating: -1 }
      listings = await Listing.find(query)
        .sort(sortObj)
        .skip(skip)
        .limit(Number(limit))
        .select('name category subcategory subcategories address rating reviewCount photos phone verified isApproved featured bookingEnabled homeVisit hours offer whatsapp tags closedDates location isActive saveCount')
    }

    // Post-filter openNow by actual time range (MongoDB can't compare "HH:MM" strings)
    if (openNow === 'true') {
      const dayMap = ['sun','mon','tue','wed','thu','fri','sat']
      const today  = dayMap[new Date().getDay()]
      const now    = new Date()
      const curMin = now.getHours() * 60 + now.getMinutes()
      listings = listings.filter(l => {
        const h = l.hours?.[today]
        if (!h || h.closed || !h.open || !h.close) return false
        const [oh, om] = h.open.split(':').map(Number)
        const [ch, cm] = h.close.split(':').map(Number)
        return curMin >= oh * 60 + om && curMin < ch * 60 + cm
      })
    }

    // For geo path, total is already known from $facet; for regular path count documents
    const total  = geoTotal !== null ? geoTotal : await Listing.countDocuments(query)

    // ── Did you mean? fuzzy suggestion when 0 results ────
    let suggestion = null
    if (total === 0 && q && !synonymCategory) {
      suggestion = await didYouMean(q)
    }

    const result = {
      listings,
      total,
      page:             Number(page),
      pages:            Math.ceil(total / Number(limit)),
      suggestion,
      resolvedCategory: synonymCategory || null,  // tells frontend which category was auto-detected
    }

    // Don't cache openNow results (time-sensitive)
    if (openNow !== 'true') {
      try { await redisClient.setEx(cacheKey, 60, JSON.stringify(result)) } catch (_) {}
    }

    res.json(result)
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// GET /api/listings/nearby
const getNearby = async (req, res) => {
  try {
    const { lat, lng, radius = 5000, category, limit = 20 } = req.query
    if (!lat || !lng) return res.status(400).json({ error: 'lat and lng are required' })

    const query = { ...VISIBLE }
    if (category) query.category = category

    const listings = await Listing.aggregate([
      {
        $geoNear: {
          near:          { type: 'Point', coordinates: [parseFloat(lng), parseFloat(lat)] },
          distanceField: 'distance',
          maxDistance:   Number(radius),
          spherical:     true,
          query,
        },
      },
      { $sort: { featured: -1, rating: -1 } },
      { $limit: Number(limit) },
      { $project: {
        name: 1, category: 1, subcategory: 1, subcategories: 1, address: 1,
        rating: 1, reviewCount: 1, photos: { $slice: ['$photos', 1] },
        location: 1, distance: 1, phone: 1, whatsapp: 1,
        verified: 1, isApproved: 1, featured: 1, offer: 1, isActive: 1,
        bookingEnabled: 1, homeVisit: 1, tags: 1, hours: 1, closedDates: 1,
      }},
    ])

    res.json({ listings, count: listings.length })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// GET /api/listings/categories
const getCategories = async (req, res) => {
  try {
    res.json({ categories: CATEGORIES })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// GET /api/listings/:id
const getListing = async (req, res) => {
  try {
    const cacheKey = `listing:${req.params.id}`
    try {
      const cached = await redisClient.get(cacheKey)
      if (cached) {
        // Fire-and-forget view count
        Listing.findByIdAndUpdate(req.params.id, { $inc: { viewCount: 1 } }).exec()
        return res.json(JSON.parse(cached))
      }
    } catch (_) {}

    const listing = await Listing.findOne({
      _id: req.params.id, ...VISIBLE,
    }).populate('owner', 'name')

    if (!listing) return res.status(404).json({ error: 'Listing not found' })

    await Listing.findByIdAndUpdate(req.params.id, { $inc: { viewCount: 1 } })

    // Strip pending/rejected photos before serving publicly
    const data = listing.toObject()
    data.photos = (data.photos || []).filter(p => !p.status || p.status === 'approved')

    try { await redisClient.setEx(cacheKey, 600, JSON.stringify(data)) } catch (_) {}

    res.json(data)
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// GET /api/listings/slug/:slug
const getListingBySlug = async (req, res) => {
  try {
    const listing = await Listing.findOne({ slug: req.params.slug, ...VISIBLE })
      .populate('owner', 'name')
    if (!listing) return res.status(404).json({ error: 'Listing not found' })
    await Listing.findByIdAndUpdate(listing._id, { $inc: { viewCount: 1 } })
    res.json(listing)
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// POST /api/listings/:id/track  (track whatsapp/call/share clicks)
const trackEvent = async (req, res) => {
  try {
    const { event } = req.body
    const inc = {}
    if (event === 'whatsapp') inc.whatsappClicks = 1
    else if (event === 'call')  inc.callClicks    = 1
    else if (event === 'share') inc.shareCount    = 1
    else if (event === 'view')  inc.viewCount     = 1
    else return res.status(400).json({ error: 'Invalid event' })

    await Listing.findByIdAndUpdate(req.params.id, { $inc: inc })
    res.json({ ok: true })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// ── OWNER ─────────────────────────────────────────────────

// GET /api/owner/listings
const getMyListings = async (req, res) => {
  try {
    const listings = await Listing.find({ owner: req.user._id, isDeleted: false })
      .sort({ createdAt: -1 })
    res.json({ listings })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// GET /api/listings/owner/:id  — owner can fetch their own listing even if pending/not approved
const getMyListingById = async (req, res) => {
  try {
    const listing = await Listing.findOne({
      _id: req.params.id,
      owner: req.user._id,
      isDeleted: false,
    }).populate('owner', 'name')
    if (!listing) return res.status(404).json({ error: 'Listing not found' })
    res.json(listing)
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// GET /api/owner/listings/:id/stats
const getListingStats = async (req, res) => {
  try {
    const listing = await Listing.findOne({ _id: req.params.id, owner: req.user._id })
    if (!listing) return res.status(404).json({ error: 'Listing not found' })

    const Lead    = require('./lead.controller').Lead    || require('../models/Lead')
    const Review  = require('../models/Review')
    const Booking = require('../models/Booking')

    const [leadStats, reviewStats, bookingStats] = await Promise.all([
      require('../models/Lead').aggregate([
        { $match: { listing: listing._id } },
        { $group: { _id: '$type', count: { $sum: 1 } } },
      ]),
      Review.aggregate([
        { $match: { listing: listing._id, isDeleted: false, isHidden: false } },
        { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
      ]),
      Booking.aggregate([
        { $match: { listing: listing._id, isDeleted: false } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
    ])

    res.json({
      listing: {
        name:           listing.name,
        viewCount:      listing.viewCount,
        leadCount:      listing.leadCount,
        bookingCount:   listing.bookingCount,
        whatsappClicks: listing.whatsappClicks,
        callClicks:     listing.callClicks,
        shareCount:     listing.shareCount,
        rating:         listing.rating,
        reviewCount:    listing.reviewCount,
      },
      leadBreakdown:    leadStats,
      reviewSummary:    reviewStats[0] || { avg: 0, count: 0 },
      bookingBreakdown: bookingStats,
    })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// POST /api/owner/listings
const createListing = async (req, res) => {
  try {
    const data = { ...req.body, owner: req.user._id }
    if (typeof data.location      === 'string') data.location      = JSON.parse(data.location)
    if (typeof data.address       === 'string') data.address       = JSON.parse(data.address)
    if (typeof data.hours         === 'string') data.hours         = JSON.parse(data.hours)
    if (typeof data.tags          === 'string') data.tags          = JSON.parse(data.tags)
    if (typeof data.closedDates   === 'string') data.closedDates   = JSON.parse(data.closedDates)
    if (typeof data.subcategories === 'string') data.subcategories = JSON.parse(data.subcategories)
    // Keep legacy subcategory field in sync with first selected
    if (Array.isArray(data.subcategories) && data.subcategories.length) {
      data.subcategory = data.subcategories[0]
    }

    if (req.files?.length) {
      data.photos = await Promise.all(
        req.files.map(async (f) => ({ url: await uploadToStorage(f, 'listings'), caption: '' }))
      )
    }

    const listing = await Listing.create(data)

    // Auto-upgrade searcher to owner on first listing
    const User = require('../models/User')
    if (req.user.role === 'searcher') {
      await User.findByIdAndUpdate(req.user._id, { role: 'owner' })
    }

    // Email owner: listing received, review within 2 working days
    const { mail } = require('../config/email')
    const owner = await User.findById(req.user._id).select('name email').lean()
    if (owner?.email) {
      mail.listingSubmitted({ to: owner.email, ownerName: owner.name, listingName: listing.name }).catch(() => {})
    }

    invalidateFuzzyCache().catch(() => {})
    invalidateSearchCache().catch(() => {})
    res.status(201).json({ listing })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// PUT /api/owner/listings/:id
const updateListing = async (req, res) => {
  try {
    const isAdmin = req.user.role === 'admin'
    const query = isAdmin
      ? { _id: req.params.id, isDeleted: false }
      : { _id: req.params.id, owner: req.user._id, isDeleted: false }
    const listing = await Listing.findOne(query)
    if (!listing) return res.status(404).json({ error: 'Listing not found or not yours' })

    // Photo-only upload = FormData with only files, no body fields (from dashboard photo manager)
    const isPhotoOnly = req.files?.length && Object.keys(req.body).length === 0

    if (req.files?.length) {
      const photoStatus = isPhotoOnly && listing.isApproved ? 'pending' : 'approved'
      const newPhotos = await Promise.all(
        req.files.map(async (f) => ({
          url: await uploadToStorage(f, 'listings'),
          caption: '',
          status: photoStatus,
        }))
      )
      if (isPhotoOnly) {
        // Only add new photos, don't touch rest of listing
        listing.photos.push(...newPhotos)
        await listing.save()
        await invalidateListingCache(req.params.id)
        return res.json({ listing })
      }
      req.body.photos = [...(listing.photos || []), ...newPhotos]
    }

    // Full edit flow
    if (typeof req.body.location      === 'string') req.body.location      = JSON.parse(req.body.location)
    if (typeof req.body.address       === 'string') req.body.address       = JSON.parse(req.body.address)
    if (typeof req.body.hours         === 'string') req.body.hours         = JSON.parse(req.body.hours)
    if (typeof req.body.tags          === 'string') req.body.tags          = JSON.parse(req.body.tags)
    if (typeof req.body.closedDates   === 'string') req.body.closedDates   = JSON.parse(req.body.closedDates)
    if (typeof req.body.subcategories === 'string') req.body.subcategories = JSON.parse(req.body.subcategories)
    if (Array.isArray(req.body.subcategories) && req.body.subcategories.length) {
      req.body.subcategory = req.body.subcategories[0]
    }

    // Owner editing an already-approved listing:
    // Store the full new payload as a pending edit — DON'T touch live fields or isApproved.
    // The listing stays visible in search with the old approved data until admin reviews.
    if (!isAdmin && listing.isApproved) {
      const pending = {}
      const editableFields = [
        'name', 'category', 'subcategory', 'subcategories', 'description', 'tags',
        'phone', 'altPhone', 'email', 'website', 'whatsapp', 'googleMapLink',
        'address', 'location', 'hours',
        'bookingEnabled', 'homeVisit', 'bookingDuration', 'bookingAdvance',
      ]
      const diff = {}
      editableFields.forEach(f => {
        if (req.body[f] !== undefined) {
          pending[f] = req.body[f]
          if (JSON.stringify(listing[f]) !== JSON.stringify(req.body[f]))
            diff[f] = { before: listing[f], after: req.body[f] }
        }
      })
      if (req.body.photos !== undefined) pending.photos = req.body.photos

      listing.isEdited        = true
      listing.editDiff        = { pending, diff }
      listing.rejectionReason = null  // clear any prior edit-rejection notice
      // isApproved stays true — listing remains live with old data
      await listing.save()
      await invalidateListingCache(req.params.id)
      return res.json({ listing, pendingEdit: true })
    }

    Object.assign(listing, req.body)
    await listing.save()
    await invalidateListingCache(req.params.id)
    invalidateSearchCache().catch(() => {})
    invalidateFuzzyCache().catch(() => {})

    res.json({ listing })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// DELETE /api/owner/listings/:id/photo
const deletePhoto = async (req, res) => {
  try {
    const { photoUrl } = req.body
    const listing = await Listing.findOne({ _id: req.params.id, owner: req.user._id })
    if (!listing) return res.status(404).json({ error: 'Listing not found' })

    await deleteFromStorage(photoUrl)
    listing.photos = listing.photos.filter((p) => p.url !== photoUrl)
    await listing.save()
    await invalidateListingCache(req.params.id)

    res.json({ message: 'Photo deleted' })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// PUT /api/listings/:id/photo/cover — move a photo to index 0 (make it the cover)
const setCoverPhoto = async (req, res) => {
  try {
    const { photoUrl } = req.body
    if (!photoUrl) return res.status(400).json({ error: 'photoUrl is required' })
    const query = req.user.role === 'admin'
      ? { _id: req.params.id, isDeleted: false }
      : { _id: req.params.id, owner: req.user._id, isDeleted: false }
    const listing = await Listing.findOne(query)
    if (!listing) return res.status(404).json({ error: 'Listing not found' })

    const idx = listing.photos.findIndex(p => p.url === photoUrl)
    if (idx === -1) return res.status(404).json({ error: 'Photo not found in listing' })

    // Move selected photo to front
    const [cover] = listing.photos.splice(idx, 1)
    listing.photos.unshift(cover)
    listing.markModified('photos')
    await listing.save()
    await invalidateListingCache(req.params.id)

    res.json({ success: true, photos: listing.photos })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// DELETE /api/owner/listings/:id  (soft delete)
const deleteListing = async (req, res) => {
  try {
    const listing = await Listing.findOneAndUpdate(
      { _id: req.params.id, owner: req.user._id },
      { isDeleted: true, deletedAt: new Date(), deletedBy: req.user._id, isActive: false },
      { new: true }
    )
    if (!listing) return res.status(404).json({ error: 'Listing not found' })
    await invalidateListingCache(req.params.id)
    res.json({ message: 'Listing deleted' })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// POST /api/listings/:id/save
const saveListing = async (req, res) => {
  try {
    const User    = require('../models/User')
    const user    = await User.findById(req.user._id)
    const listId  = req.params.id
    const isSaved = user.savedListings.map(String).includes(String(listId))

    if (isSaved) {
      user.savedListings.pull(listId)
      await Listing.findByIdAndUpdate(listId, { $inc: { saveCount: -1 } })
    } else {
      user.savedListings.push(listId)
      await Listing.findByIdAndUpdate(listId, { $inc: { saveCount: 1 } })
    }
    await user.save()

    res.json({ saved: !isSaved })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// GET /api/user/saved
const getSavedListings = async (req, res) => {
  try {
    const User = require('../models/User')
    const user = await User.findById(req.user._id).populate({
      path:   'savedListings',
      select: 'name category subcategory address rating reviewCount photos phone bookingEnabled isApproved saveCount offer whatsapp tags location hours closedDates isActive',
      match:  { isDeleted: false, isActive: true },
    })
    res.json({ listings: user.savedListings || [] })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// GET /api/listings/suggest?q=...&city=...
// Fast autocomplete with fuzzy fallback — handles typos like "docter" → "doctor"
const suggestListings = async (req, res) => {
  try {
    const { q, city } = req.query
    if (!q || q.trim().length < 2) return res.json({ businesses: [], categories: [] })

    const baseQuery = { ...VISIBLE }
    if (city) baseQuery['address.city'] = new RegExp(escapeRegex(city), 'i')

    const lq = q.trim().toLowerCase()
    // Respect admin visibility — if synonym maps to a disabled category, ignore it
    const rawSynonym = getSynonymCategory(q)
    const synonymCategory = rawSynonym && isCategoryActive(rawSynonym) ? rawSynonym : null
    const qWords = lq.split(/\s+/).filter(w => w.length >= 2)
    const activeCategories = await getActiveCategories()

    // ── Step 1: Exact/regex on full query ─────────────────
    const nameQuery = {
      ...baseQuery,
      $or: [
        { name: new RegExp(escapeRegex(q), 'i') },
        { tags: new RegExp(escapeRegex(q), 'i') },
        { subcategory: new RegExp(escapeRegex(q), 'i') },
      ],
    }
    let businesses = await Listing.find(nameQuery)
      .sort({ featured: -1, rating: -1 })
      .limit(8)
      .select('name category subcategory address rating photos _id slug')
      .lean()

    // ── Step 1b: Word-split subcategory search ─────────────
    // Handles "men saloon" → "Men's Salon", "sharma dhaba" within food-dining
    // Each word matched against name/subcategory/tags — union across all words
    if (businesses.length < 4 && qWords.length > 1) {
      const wordOrClauses = qWords.flatMap(w => [
        { name:       new RegExp(escapeRegex(w), 'i') },
        { subcategory: new RegExp(escapeRegex(w), 'i') },
        { tags:       new RegExp(escapeRegex(w), 'i') },
      ])
      // If synonym resolved, also filter by category to keep results relevant
      const wordQuery = {
        ...baseQuery,
        ...(synonymCategory ? { category: synonymCategory } : {}),
        $or: wordOrClauses,
      }
      const wordHits = await Listing.find(wordQuery)
        .sort({ featured: -1, rating: -1 })
        .limit(8)
        .select('name category subcategory address rating photos _id slug')
        .lean()
      const existingIds = new Set(businesses.map(b => String(b._id)))
      for (const doc of wordHits) {
        if (!existingIds.has(String(doc._id))) {
          businesses.push(doc)
          existingIds.add(String(doc._id))
        }
      }
      businesses = businesses.slice(0, 6)
    }

    // ── Step 2: Fuzzy fallback if still < 2 results ───────
    // Handles typos: "docter"→doctor, "rstrnt"→restaurant, "jeam"→gym
    if (businesses.length < 2) {
      const fuzzyHits = await fuzzySearchBusinesses(q, 8)
      const filtered = city
        ? fuzzyHits.filter(h => h.city.toLowerCase().includes(city.toLowerCase()))
        : fuzzyHits
      if (filtered.length > 0) {
        const ids = filtered.map(h => h._id)
        const fuzzyDocs = await Listing.find({ _id: { $in: ids }, ...VISIBLE })
          .select('name category subcategory address rating photos _id slug')
          .lean()
        const existingIds = new Set(businesses.map(b => String(b._id)))
        for (const doc of fuzzyDocs) {
          if (!existingIds.has(String(doc._id))) businesses.push(doc)
        }
        businesses = businesses.slice(0, 6)
      }
    }

    // ── Step 3: Categories — only admin-active, exact first, fuzzy fallback ──
    // Also attach matchedSubcategory so the frontend can pre-filter by subcategory
    const attachMatchedSub = (c) => {
      // Try full phrase first, then first query word that hits a subcategory
      let matchedSubcategory = c.subcategories.find(s => s.toLowerCase().includes(lq)) || null
      if (!matchedSubcategory) {
        for (const w of qWords) {
          const hit = c.subcategories.find(s => s.toLowerCase().includes(w))
          if (hit) { matchedSubcategory = hit; break }
        }
      }
      return { ...c, matchedSubcategory }
    }

    let matchedCategories = activeCategories.filter(c =>
      c.label.toLowerCase().includes(lq) ||
      c.slug.toLowerCase().includes(lq) ||
      c.slug === synonymCategory ||
      c.subcategories.some(s => s.toLowerCase().includes(lq)) ||
      // Word-level subcategory match (handles "men saloon" → beauty-wellness)
      (qWords.length > 1 && c.subcategories.some(s =>
        qWords.some(w => s.toLowerCase().includes(w))
      ))
    ).map(attachMatchedSub).slice(0, 3)

    // If synonym resolved but not yet in matchedCategories, prepend it
    if (synonymCategory && !matchedCategories.find(c => c.slug === synonymCategory)) {
      const synCat = activeCategories.find(c => c.slug === synonymCategory)
      if (synCat) matchedCategories = [attachMatchedSub(synCat), ...matchedCategories].slice(0, 3)
    }

    // Fuzzy category fallback if < 1 exact match (also respects active-only via catFuse)
    if (matchedCategories.length < 1) {
      matchedCategories = (await fuzzySearchCategories(q, 3)).map(attachMatchedSub)
    }

    // Quick total count for "See all N results" — only if there are matches
    let total = 0
    if (businesses.length > 0 || matchedCategories.length > 0) {
      try {
        const countQuery = {
          ...baseQuery,
          $or: [
            { name: new RegExp(escapeRegex(q), 'i') },
            { subcategory: new RegExp(escapeRegex(q), 'i') },
            { tags: new RegExp(escapeRegex(q), 'i') },
            ...(synonymCategory ? [{ category: synonymCategory }] : []),
          ],
        }
        total = await Listing.countDocuments(countQuery)
      } catch (_) {}
    }

    res.json({ businesses, categories: matchedCategories, total })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// PUT /api/listings/:id/withdraw-edit
// Owner withdraws their pending re-edit — live data was never changed, so just discard the pending edit
const withdrawEdit = async (req, res) => {
  try {
    const listing = await Listing.findOne({ _id: req.params.id, owner: req.user._id, isDeleted: false })
    if (!listing) return res.status(404).json({ error: 'Listing not found' })
    if (!listing.isEdited) return res.status(400).json({ error: 'No pending edit to withdraw' })

    listing.isEdited        = false
    listing.editDiff        = null
    listing.rejectionReason = null
    await listing.save()
    await invalidateListingCache(listing._id)

    res.json({ listing, message: 'Changes withdrawn — your listing continues to show the approved version' })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// PUT /api/listings/:id/resubmit
// Owner clears rejection reason and re-submits for admin review
const resubmitListing = async (req, res) => {
  try {
    const listing = await Listing.findOne({ _id: req.params.id, owner: req.user._id })
    if (!listing) return res.status(404).json({ error: 'Listing not found' })
    if (listing.isApproved) return res.status(400).json({ error: 'Listing is already approved' })

    listing.rejectionReason = null
    await listing.save()

    res.json({ listing, message: 'Resubmitted for admin review' })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

module.exports = {
  searchListings, suggestListings, getNearby, getCategories,
  getListing, getListingBySlug, trackEvent,
  getMyListings, getMyListingById, getListingStats,
  createListing, updateListing, setCoverPhoto, deletePhoto, deleteListing,
  saveListing, getSavedListings,
  withdrawEdit, resubmitListing,
}
