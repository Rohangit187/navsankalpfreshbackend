const mongoose = require('mongoose')

const bookingSchema = new mongoose.Schema(
  {
    listing: { type: mongoose.Schema.Types.ObjectId, ref: 'Listing', required: true },
    user:    { type: mongoose.Schema.Types.ObjectId, ref: 'User',    required: true },

    // ── Booking details ────────────────────────────────────
    date:    { type: String, required: true }, // "2025-04-15"
    time:    { type: String, required: true }, // "10:30 AM"
    service: { type: String, maxlength: 200 }, // requested service
    notes:   { type: String, maxlength: 500 }, // user's request notes

    // ── Contact info (in case user not logged in) ──────────
    contactName:  { type: String, required: true },
    contactPhone: { type: String, required: true },

    // ── Status flow ────────────────────────────────────────
    // pending → confirmed | rejected | cancelled
    status: {
      type:    String,
      enum:    ['pending', 'confirmed', 'rejected', 'cancelled'],
      default: 'pending',
    },

    // Reason when rejected or cancelled
    statusReason: { type: String },

    // Who changed the status and when
    statusUpdatedAt: { type: Date },
    statusUpdatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },

    // ── Notifications sent ────────────────────────────────
    ownerNotified: { type: Boolean, default: false },
    userNotified:  { type: Boolean, default: false },

    // ── Soft delete ────────────────────────────────────────
    isDeleted:  { type: Boolean, default: false },
    deletedAt:  { type: Date },
    deletedBy:  { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
)

bookingSchema.index({ listing: 1, date: 1, status: 1 })
bookingSchema.index({ user: 1, status: 1, createdAt: -1 })
bookingSchema.index({ listing: 1, createdAt: -1 })

module.exports = mongoose.model('Booking', bookingSchema)
