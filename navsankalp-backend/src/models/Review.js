const mongoose = require('mongoose')

const reviewSchema = new mongoose.Schema(
  {
    listing: { type: mongoose.Schema.Types.ObjectId, ref: 'Listing', required: true },
    user:    { type: mongoose.Schema.Types.ObjectId, ref: 'User',    required: true },
    rating:  { type: Number, required: true, min: 1, max: 5 },
    text:    { type: String, maxlength: 1000 },
    photos:  [String],

    ownerReply: {
      text:      String,
      repliedAt: Date,
    },

    isApproved:  { type: Boolean, default: true },
    isReported:  { type: Boolean, default: false },
    reportCount: { type: Number,  default: 0 },
    reportedBy:  [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],

    // ── Admin soft delete / hide ───────────────────────────
    // Hide: review exists but not shown to public
    isHidden:   { type: Boolean, default: false },
    hiddenAt:   { type: Date },
    hiddenBy:   { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    hideReason: { type: String },

    // Soft delete: fully removed from all views
    isDeleted:  { type: Boolean, default: false },
    deletedAt:  { type: Date },
    deletedBy:  { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
)

// One review per user per listing
reviewSchema.index({ listing: 1, user: 1 }, { unique: true })
reviewSchema.index({ listing: 1, createdAt: -1 })
reviewSchema.index({ isDeleted: 1, isHidden: 1 })
reviewSchema.index({ isReported: 1 })

// ── Auto-update listing rating after review save ───────────
reviewSchema.post('save', async function () {
  await recalcRating(this.listing)
})

reviewSchema.post('findOneAndUpdate', async function (doc) {
  if (doc) await recalcRating(doc.listing)
})

async function recalcRating(listingId) {
  const Listing = mongoose.model('Listing')
  const stats = await mongoose.model('Review').aggregate([
    { $match: { listing: listingId, isApproved: true, isHidden: false, isDeleted: false } },
    { $group: { _id: '$listing', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ])
  if (stats.length > 0) {
    await Listing.findByIdAndUpdate(listingId, {
      rating:      Math.round(stats[0].avg * 10) / 10,
      reviewCount: stats[0].count,
    })
  } else {
    await Listing.findByIdAndUpdate(listingId, { rating: 0, reviewCount: 0 })
  }
}

module.exports = mongoose.model('Review', reviewSchema)
