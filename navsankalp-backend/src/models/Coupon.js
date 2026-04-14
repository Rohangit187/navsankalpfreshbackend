const mongoose = require('mongoose')

const couponSchema = new mongoose.Schema(
  {
    code:           { type: String, required: true, unique: true, uppercase: true, trim: true },
    description:    { type: String },               // e.g. "Launch offer — 20% off"

    discountType:   { type: String, enum: ['percent', 'flat'], default: 'flat' },
    discountValue:  { type: Number, required: true }, // e.g. 500 (flat ₹500) or 20 (20%)
    maxDiscount:    { type: Number },               // cap for percent coupons (e.g. max ₹1000 off)

    minOrderAmount: { type: Number, default: 0 },   // min cart value to apply

    usageLimit:     { type: Number },               // null = unlimited
    usedCount:      { type: Number, default: 0 },

    // Per-user limit
    perUserLimit:   { type: Number, default: 1 },
    usedBy:         [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],

    isActive:       { type: Boolean, default: true },
    expiresAt:      { type: Date },
  },
  { timestamps: true }
)

couponSchema.index({ code: 1 })
couponSchema.index({ isActive: 1, expiresAt: 1 })

module.exports = mongoose.model('Coupon', couponSchema)
