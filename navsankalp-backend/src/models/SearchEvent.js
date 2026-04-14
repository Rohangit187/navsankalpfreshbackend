const mongoose = require('mongoose')

/**
 * SearchEvent — captures every user search intent on the platform.
 * Used for: demand analysis, business gap discovery, UX improvement.
 */
const searchEventSchema = new mongoose.Schema({
  // ── Who ───────────────────────────────────────────────────
  userId:      { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  sessionId:   { type: String },                  // anonymous fingerprint (stored in cookie/localStorage)
  userRole:    { type: String, default: 'guest' }, // guest | searcher | owner | admin

  // ── What they searched ────────────────────────────────────
  query:       { type: String, trim: true },       // raw query string
  queryNorm:   { type: String, trim: true },       // lowercased, trimmed
  city:        { type: String },
  category:    { type: String },                   // if they filtered by category
  subcategory: { type: String },

  // ── Search outcome ────────────────────────────────────────
  resultsCount:  { type: Number, default: 0 },     // how many results returned
  hadResults:    { type: Boolean, default: true },  // false = gap in supply
  suggestion:    { type: String },                  // "did you mean" shown
  source:        { type: String, enum: ['hero', 'search_page', 'navbar', 'category'], default: 'hero' },

  // ── What they did after searching ─────────────────────────
  clickedListingId:   { type: mongoose.Schema.Types.ObjectId, ref: 'Listing', default: null },
  clickedListingName: { type: String },
  clickedCategory:    { type: String },   // if they picked a category from suggest dropdown
  action:      { type: String, enum: ['search', 'click_listing', 'click_category', 'click_suggest', 'no_action'], default: 'search' },

  // ── Context ───────────────────────────────────────────────
  // No IP, no referrer — fully anonymous behaviour tracking
  device:      { type: String, enum: ['mobile', 'tablet', 'desktop'], default: 'desktop' },

}, { timestamps: true })

// ── Indexes for analytics queries ─────────────────────────
searchEventSchema.index({ queryNorm: 1, createdAt: -1 })
searchEventSchema.index({ city: 1, createdAt: -1 })
searchEventSchema.index({ hadResults: 1, createdAt: -1 })  // find gaps
searchEventSchema.index({ userId: 1, createdAt: -1 })
searchEventSchema.index({ createdAt: -1 })

// Auto-expire old events after 1 year (optional, saves storage)
// searchEventSchema.index({ createdAt: 1 }, { expireAfterSeconds: 365 * 24 * 3600 })

module.exports = mongoose.model('SearchEvent', searchEventSchema)
