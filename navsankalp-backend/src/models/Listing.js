const mongoose = require('mongoose')

const hoursSchema = new mongoose.Schema({
  open:   String,
  close:  String,
  open2:  String,   // optional second slot (e.g. evening)
  close2: String,
  closed: { type: Boolean, default: false },
}, { _id: false })

const listingSchema = new mongoose.Schema(
  {
    owner:       { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name:        { type: String, required: true, trim: true },
    slug:        { type: String, unique: true, lowercase: true },
    description: { type: String, maxlength: 2000 },

    // ── Category ───────────────────────────────────────────
    category:    { type: String, required: true },   // slug e.g. "food-dining"
    subcategory:  { type: String },                   // primary (kept for search compat)
    subcategories: { type: [String], default: [] },  // all selected (up to 5)
    tags:        [String],

    // ── Contact ────────────────────────────────────────────
    phone:         { type: String, required: true },
    altPhone:      String,
    email:         String,
    website:       String,
    whatsapp:      String,
    googleMapLink: String,   // Google Maps / GMB profile URL

    // ── Address ────────────────────────────────────────────
    address: {
      line1:   { type: String, required: true },
      line2:   String,
      city:    { type: String, required: true },
      state:   { type: String, required: true },
      pincode: { type: String, required: true },
    },

    // ── Geo (2dsphere) ─────────────────────────────────────
    location: {
      type:        { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], required: true }, // [lng, lat]
    },

    // ── Media ──────────────────────────────────────────────
    photos: [{
      url:     String,
      caption: { type: String, default: '' },
      status:  { type: String, enum: ['pending', 'approved', 'rejected'], default: 'approved' },
    }],
    logo:   String,

    // ── Business hours ─────────────────────────────────────
    hours: {
      mon: hoursSchema, tue: hoursSchema, wed: hoursSchema,
      thu: hoursSchema, fri: hoursSchema, sat: hoursSchema, sun: hoursSchema,
    },

    // ── Booking settings ───────────────────────────────────
    bookingEnabled:  { type: Boolean, default: false },
    homeVisit:       { type: Boolean, default: false },
    bookingDuration: { type: Number, default: 60 },    // minutes per slot
    bookingAdvance:  { type: Number, default: 7 },     // days in advance allowed

    // ── Ratings ────────────────────────────────────────────
    rating:      { type: Number, default: 0, min: 0, max: 5 },
    reviewCount: { type: Number, default: 0 },

    // ── Stats (owner dashboard) ────────────────────────────
    viewCount:      { type: Number, default: 0 },
    leadCount:      { type: Number, default: 0 },
    bookingCount:          { type: Number, default: 0 },
    confirmedBookingCount: { type: Number, default: 0 },
    whatsappClicks: { type: Number, default: 0 },
    callClicks:     { type: Number, default: 0 },
    shareCount:     { type: Number, default: 0 },
    saveCount:      { type: Number, default: 0 },

    // ── Plan (payment — currently free, kept for future) ───
    plan:          { type: String, enum: ['free', 'basic', 'premium'], default: 'free' },
    planExpiresAt: { type: Date },
    // planPaymentId — Razorpay payment ID (future)
    planPaymentId: { type: String },

    // ── Admin controls ─────────────────────────────────────
    verified:      { type: Boolean, default: false },
    featured:      { type: Boolean, default: false },
    featuredUntil: { type: Date },  // null = no expiry
    isApproved: { type: Boolean, default: false },
    isEdited:   { type: Boolean, default: false }, // true when owner edits an already-approved listing
    editDiff:   { type: mongoose.Schema.Types.Mixed }, // before/after snapshot of changed fields
    isActive:   { type: Boolean, default: true },

    // Soft delete — admin can hide without permanent removal
    isHidden:   { type: Boolean, default: false },
    hiddenAt:   { type: Date },
    hiddenBy:   { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    hideReason: { type: String },

    // Soft delete — full removal record
    isDeleted:  { type: Boolean, default: false },
    deletedAt:  { type: Date },
    deletedBy:  { type: mongoose.Schema.Types.ObjectId, ref: 'User' },

    // Offer / promotion badge
    offer: {
      text:      { type: String, maxlength: 80 },
      image:     { type: String },                          // banner image URL (required when setting offer)
      expiresAt: { type: Date },
      priority:  { type: Number, default: 0 },             // admin-boosted rank (higher = shown first)
      hidden:    { type: Boolean, default: false },         // admin can hide from homepage
    },

    // Temporary closure (owner-set)
    closedDates: [{
      from:   { type: Date, required: true },
      to:     { type: Date, required: true },
      reason: { type: String, maxlength: 100 },
    }],

    // Admin notes
    adminNotes: { type: String },

    // Rejection reason (shown to owner)
    rejectionReason: { type: String },
  },
  { timestamps: true }
)

// ── Indexes ────────────────────────────────────────────────
listingSchema.index({ location: '2dsphere' })
listingSchema.index({ name: 'text', description: 'text', tags: 'text', category: 'text', subcategory: 'text' })
listingSchema.index({ category: 1, 'address.city': 1, isActive: 1, isApproved: 1, isHidden: 1, isDeleted: 1 })
listingSchema.index({ owner: 1 })
listingSchema.index({ featured: -1, rating: -1 })
listingSchema.index({ isApproved: 1, isActive: 1, isHidden: 1, isDeleted: 1 })

// ── Auto slug ──────────────────────────────────────────────
listingSchema.pre('save', function (next) {
  if (this.isNew) {
    this.slug = this.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') + '-' + Date.now()
  }
  next()
})

module.exports = mongoose.model('Listing', listingSchema)
