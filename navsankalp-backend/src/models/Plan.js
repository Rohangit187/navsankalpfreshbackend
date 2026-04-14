const mongoose = require('mongoose')

const planSchema = new mongoose.Schema(
  {
    name:             { type: String, required: true, trim: true }, // "Premium Listing"
    tagline:          { type: String, trim: true },                 // "Everything you need to grow"
    originalPrice:    { type: Number, required: true },             // 4999
    discountedPrice:  { type: Number, required: true },             // 1999
    validityDays:     { type: Number, default: 365 },               // plan validity
    features:         [String],                                     // bullet points on card
    badge:            { type: String },                             // "Most Popular", "Limited Offer"
    badgeColor:       { type: String, default: '#ff6b00' },
    isActive:         { type: Boolean, default: true },
    order:            { type: Number, default: 0 },                 // display order (lower = first)
  },
  { timestamps: true }
)

planSchema.index({ isActive: 1, order: 1 })

module.exports = mongoose.model('Plan', planSchema)
