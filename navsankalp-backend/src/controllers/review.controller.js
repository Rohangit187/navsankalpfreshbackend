const Review  = require('../models/Review')
const Listing = require('../models/Listing')
const User    = require('../models/User')
const { uploadToStorage } = require('../middleware/upload')
const { mail }       = require('../config/email')

// GET /api/listings/:id/reviews
const getReviews = async (req, res) => {
  try {
    const { page = 1, limit = 10, sort = 'newest' } = req.query
    const safeLimit = Math.min(Number(limit) || 10, 100)
    const skip = (Number(page) - 1) * safeLimit

    const query = {
      listing:    req.params.id,
      isApproved: true,
      isHidden:   false,
      isDeleted:  false,
    }

    const sortMap = {
      newest:  { createdAt: -1 },
      highest: { rating: -1 },
      lowest:  { rating: 1 },
    }
    const sortObj = sortMap[sort] || { createdAt: -1 }

    const [reviews, total] = await Promise.all([
      Review.find(query)
        .populate('user', 'name avatar')
        .sort(sortObj)
        .skip(skip)
        .limit(safeLimit),
      Review.countDocuments(query),
    ])

    res.json({ reviews, total, page: Number(page), pages: Math.ceil(total / Number(limit)) })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// POST /api/listings/:id/reviews
const createReview = async (req, res) => {
  try {
    const listing = await Listing.findOne({ _id: req.params.id, isActive: true, isApproved: true, isDeleted: false })
    if (!listing) return res.status(404).json({ error: 'Listing not found' })

    // Prevent owner from reviewing own listing
    if (String(listing.owner) === String(req.user._id)) {
      return res.status(403).json({ error: 'You cannot review your own business' })
    }

    const existing = await Review.findOne({ listing: req.params.id, user: req.user._id })
    if (existing) return res.status(400).json({ error: 'You already reviewed this listing' })

    const photos = req.files?.length
      ? await Promise.all(req.files.map((f) => uploadToStorage(f, 'reviews')))
      : []

    const review = await Review.create({
      listing: req.params.id,
      user:    req.user._id,
      rating:  req.body.rating,
      text:    req.body.text,
      photos,
    })

    // Update listing rating + reviewCount
    const allReviews = await Review.find({ listing: req.params.id, isApproved: true, isHidden: false, isDeleted: false }).select('rating')
    const avg = allReviews.length
      ? Math.round((allReviews.reduce((s, r) => s + r.rating, 0) / allReviews.length) * 10) / 10
      : 0
    await Listing.findByIdAndUpdate(req.params.id, { rating: avg, reviewCount: allReviews.length })

    await review.populate('user', 'name avatar')

    // Email owner about new review
    const owner = await User.findById(listing.owner).select('name email').lean()
    if (owner?.email) {
      mail.newReview({
        to: owner.email, ownerName: owner.name, listingName: listing.name,
        reviewerName: req.user.name, rating: review.rating,
        comment: review.text, listingId: listing._id,
      }).catch(() => {})
    }

    res.status(201).json({ review })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// PUT /api/reviews/:id/reply  (owner replies)
const replyToReview = async (req, res) => {
  try {
    const review = await Review.findById(req.params.id).populate('listing')
    if (!review) return res.status(404).json({ error: 'Review not found' })

    if (String(review.listing.owner) !== String(req.user._id) && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Only listing owner can reply' })
    }

    review.ownerReply = { text: req.body.text, repliedAt: new Date() }
    await review.save()

    res.json({ review })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// POST /api/reviews/:id/report  (user reports a review)
const reportReview = async (req, res) => {
  try {
    const review = await Review.findById(req.params.id)
    if (!review) return res.status(404).json({ error: 'Review not found' })

    if (review.reportedBy.map(String).includes(String(req.user._id))) {
      return res.status(400).json({ error: 'You already reported this review' })
    }

    review.isReported = true
    review.reportCount += 1
    review.reportedBy.push(req.user._id)
    await review.save()

    res.json({ message: 'Review reported. We will review it.' })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// DELETE /api/reviews/:id  (user deletes own review)
const deleteReview = async (req, res) => {
  try {
    const review = await Review.findOne({ _id: req.params.id, user: req.user._id })
    if (!review) return res.status(404).json({ error: 'Review not found' })

    review.isDeleted = true
    review.deletedAt = new Date()
    review.deletedBy = req.user._id
    await review.save()

    // Recalculate listing rating after deletion
    const allReviews = await Review.find({ listing: review.listing, isApproved: true, isDeleted: false }).select('rating')
    const avg = allReviews.length
      ? Math.round((allReviews.reduce((s, r) => s + r.rating, 0) / allReviews.length) * 10) / 10
      : 0
    await Listing.findByIdAndUpdate(review.listing, { rating: avg, reviewCount: allReviews.length })

    res.json({ message: 'Review deleted' })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

module.exports = { getReviews, createReview, replyToReview, reportReview, deleteReview }
