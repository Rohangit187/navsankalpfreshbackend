const mongoose = require('mongoose')

const userSchema = new mongoose.Schema(
  {
    firebaseUid: { type: String, required: true, unique: true },
    name:        { type: String, required: true, trim: true },
    phone:       { type: String, unique: true, sparse: true },
    email:       { type: String, unique: true, sparse: true, lowercase: true },
    role: {
      type:    String,
      enum:    ['searcher', 'owner', 'admin'],
      default: 'searcher',
    },
    avatar:        { type: String },
    passwordHash:  { type: String },                       // for email/password auth (no Firebase needed)
    savedListings: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Listing' }],
    isActive:      { type: Boolean, default: true },

    // ── Verification ───────────────────────────────────────
    phoneVerified:  { type: Boolean, default: false },
    emailVerified:  { type: Boolean, default: false },
    welcomeSent:    { type: Boolean, default: false },     // prevents duplicate welcome emails

    // ── Password reset ─────────────────────────────────────
    resetToken:        { type: String },
    resetTokenExpires: { type: Date },

    // ── Push notifications ─────────────────────────────────
    pushToken:  { type: String },

    // ── Soft delete ────────────────────────────────────────
    isDeleted:  { type: Boolean, default: false },
    deletedAt:  { type: Date },
    deletedBy:  { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
)

// firebaseUid, phone, email already indexed via unique:true on the field — no separate index needed
userSchema.index({ role: 1 })
userSchema.index({ isDeleted: 1 })

module.exports = mongoose.model('User', userSchema)
