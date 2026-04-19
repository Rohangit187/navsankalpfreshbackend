const mongoose = require('mongoose')

const paymentSchema = new mongoose.Schema(
  {
    user:           { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    pendingListing: { type: mongoose.Schema.Types.ObjectId, ref: 'PendingListing' },
    listing:        { type: mongoose.Schema.Types.ObjectId, ref: 'Listing' },
    plan:           { type: mongoose.Schema.Types.ObjectId, ref: 'Plan' },

    // ── Amounts ────────────────────────────────────────────
    originalAmount: { type: Number },       // plan price before coupon
    discountAmount: { type: Number, default: 0 },
    amount:         { type: Number, required: true }, // final charged amount (₹)
    currency:       { type: String, default: 'INR' },

    // ── Status ─────────────────────────────────────────────
    status: {
      type:    String,
      enum:    ['created', 'paid', 'failed', 'refunded'],
      default: 'created',
    },

    // ── Razorpay ───────────────────────────────────────────
    merchantTransactionId: { type: String, unique: true }, // Razorpay order_id
    gatewayPaymentId:      { type: String },               // Razorpay payment_id
    gatewayResponse:       { type: mongoose.Schema.Types.Mixed },

    // ── Coupon ─────────────────────────────────────────────
    coupon: { type: String },

    paidAt:      { type: Date },
    description: { type: String },
  },
  { timestamps: true }
)

paymentSchema.index({ user: 1, createdAt: -1 })
paymentSchema.index({ status: 1 })

module.exports = mongoose.model('Payment', paymentSchema)
