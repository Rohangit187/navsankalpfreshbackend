const mongoose = require('mongoose')

// Tracks every lead who starts the "List Your Business" journey.
// Even unauthenticated visitors are recorded (contact stage).
// Admin uses this for CRM — calling leads who dropped off.

const pendingListingSchema = new mongoose.Schema(
  {
    // ── Lead contact (captured even before login) ──────────
    leadName:  { type: String, trim: true },
    leadPhone: { type: String },
    leadEmail: { type: String, lowercase: true },

    // ── Logged-in user (set after login) ───────────────────
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },

    // ── Journey stage ──────────────────────────────────────
    stage: {
      type: String,
      enum: [
        'contact',             // captured name/phone/email — not yet logged in
        'plan_selected',       // chose a plan (logged in)
        'details_filled',      // submitted listing form
        'payment_initiated',   // sent to PhonePe
        'payment_failed',      // PhonePe returned failure
        'completed',           // paid + listing created
      ],
      default: 'contact',
    },

    // ── Plan chosen ────────────────────────────────────────
    plan:         { type: mongoose.Schema.Types.ObjectId, ref: 'Plan' },
    planSnapshot: { type: mongoose.Schema.Types.Mixed }, // copy at time of selection (price may change later)

    // ── Listing form data (filled before payment) ──────────
    listingData: { type: mongoose.Schema.Types.Mixed },

    // ── Payment tracking ───────────────────────────────────
    phonepeTransactionId: { type: String, unique: true, sparse: true },
    paymentStatus:        { type: String, enum: ['pending', 'paid', 'failed'], default: 'pending' },
    paymentAmount:        { type: Number },
    paymentResponse:      { type: mongoose.Schema.Types.Mixed },
    paidAt:               { type: Date },

    // ── Payment attempt log ────────────────────────────────
    // Each call to /payments/initiate pushes one entry.
    // outcome: 'pending' → user left before PhonePe responded
    //          'paid'    → payment succeeded
    //          'failed'  → PhonePe returned failure
    //          'abandoned' → user came back and tried again (auto-marked)
    paymentAttempts: [{
      txnId:       { type: String },
      initiatedAt: { type: Date, default: Date.now },
      amount:      { type: Number },
      outcome:     { type: String, enum: ['pending', 'paid', 'failed', 'abandoned'], default: 'pending' },
      resolvedAt:  { type: Date },   // when outcome changed from 'pending'
    }],
    paymentAttemptCount: { type: Number, default: 0 }, // denormalised for fast admin sorting

    // ── Resulting listing (after payment success) ──────────
    listing: { type: mongoose.Schema.Types.ObjectId, ref: 'Listing' },

    // ── Admin CRM ──────────────────────────────────────────
    adminNotes:  { type: String },
    isContacted: { type: Boolean, default: false },
    contactedAt: { type: Date },
    contactedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },

    // ── Source tracking ────────────────────────────────────
    source: { type: String }, // 'web', 'mobile', 'referral'
  },
  { timestamps: true }
)

pendingListingSchema.index({ stage: 1, createdAt: -1 })
pendingListingSchema.index({ user: 1 })
pendingListingSchema.index({ leadPhone: 1 })
pendingListingSchema.index({ paymentStatus: 1 })
pendingListingSchema.index({ isContacted: 1, stage: 1 })

module.exports = mongoose.model('PendingListing', pendingListingSchema)
