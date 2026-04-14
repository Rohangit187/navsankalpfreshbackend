const mongoose = require('mongoose')
const { Schema } = mongoose

// Auto-generate readable ticket ID: NS-YYYYMMDD-XXXX
async function generateTicketId() {
  const today  = new Date()
  const prefix = `NS-${today.getFullYear()}${String(today.getMonth() + 1).padStart(2,'0')}${String(today.getDate()).padStart(2,'0')}`
  const last   = await mongoose.model('Ticket').findOne({ ticketId: new RegExp(`^${prefix}`) }).sort({ ticketId: -1 })
  const seq    = last ? parseInt(last.ticketId.split('-')[2], 10) + 1 : 1
  return `${prefix}-${String(seq).padStart(4,'0')}`
}

const replySchema = new Schema({
  by:     { type: String, enum: ['user','admin'], required: true },
  name:   { type: String, required: true },
  text:   { type: String, required: true, maxlength: 2000 },
  at:     { type: Date,   default: Date.now },
}, { _id: false })

const ticketSchema = new Schema({
  // Readable ID shown to user
  ticketId: { type: String, unique: true },

  // Who raised it (userId null = guest)
  userId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  name:   { type: String, required: true, trim: true },
  email:  { type: String, trim: true, lowercase: true },
  phone:  { type: String, trim: true },

  // Issue details
  category: {
    type: String,
    enum: ['general','listing','booking','payment','account','review','other'],
    default: 'general',
  },
  subject: { type: String, required: true, trim: true, maxlength: 200 },
  message: { type: String, required: true, trim: true, maxlength: 3000 },

  // Lifecycle
  status:   { type: String, enum: ['open','in_progress','resolved','closed'], default: 'open' },
  priority: { type: String, enum: ['low','medium','high'], default: 'medium' },

  // Conversation thread
  replies: [replySchema],

  // Timestamps
  resolvedAt: Date,
  closedAt:   Date,
  lastActivityAt: { type: Date, default: Date.now },
}, { timestamps: true })

ticketSchema.index({ userId: 1, createdAt: -1 })
ticketSchema.index({ status: 1, priority: -1, createdAt: -1 })
ticketSchema.index({ email: 1 })

ticketSchema.pre('save', async function () {
  if (!this.ticketId) this.ticketId = await generateTicketId()
})

module.exports = mongoose.model('Ticket', ticketSchema)
