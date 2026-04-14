const mongoose = require('mongoose')

const leadSchema = new mongoose.Schema(
  {
    listing: { type: mongoose.Schema.Types.ObjectId, ref: 'Listing', required: true },
    user:    { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    type: {
      type:     String,
      enum:     ['call', 'quote', 'whatsapp', 'save', 'website', 'share'],
      required: true,
    },
    message:      { type: String, maxlength: 500 },
    contactName:  String,
    contactPhone: String,
    contactEmail: String,
    status: {
      type:    String,
      enum:    ['new', 'seen', 'contacted', 'closed'],
      default: 'new',
    },
    source: { type: String, enum: ['web', 'mobile', 'api'], default: 'web' },
  },
  { timestamps: true }
)

leadSchema.index({ listing: 1, status: 1, createdAt: -1 })
leadSchema.index({ listing: 1, type: 1 })

module.exports = mongoose.model('Lead', leadSchema)
