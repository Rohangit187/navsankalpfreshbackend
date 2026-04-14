/**
 * Used ONLY for GET /auth/me — acts as the login gate.
 * For Firebase tokens, creates a new DB user on first login (upsert).
 * All other routes use verifyToken (strict — no auto-creation).
 */
const admin = require("../config/firebase");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { mail } = require("../config/email");

const verifyTokenOrCreate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith("Bearer ")) {
      return res.status(401).json({ error: "No token provided" });
    }

    const token = authHeader.split("Bearer ")[1];

    // ── Try our own JWT first ─────────────────────────────
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findOne({
        _id: decoded.id,
        isDeleted: false,
        isActive: true,
      });
      if (user) {
        req.user = user;
        return next();
      }
    } catch (_) {
      // Not our JWT — try Firebase
    }

    // ── Firebase token ────────────────────────────────────
    let decoded;
    try {
      decoded = await admin.auth().verifyIdToken(token);
    } catch (_) {
      return res.status(401).json({ error: "Invalid or expired token" });
    }

    // Try find by firebaseUid
    let user = await User.findOne({ firebaseUid: decoded.uid, isDeleted: false });

    if (!user && decoded.email) {
      // Try link by email (existing OTP account)
      user = await User.findOne({ email: decoded.email, isDeleted: false });
      if (user) {
        user.firebaseUid = decoded.uid;
        await user.save();
      }
    }

    if (!user) {
      // First-time Firebase login — create account
      const name = decoded.name || decoded.email?.split("@")[0] || "User";
      user = await User.create({
        firebaseUid:   decoded.uid,
        name,
        email:         decoded.email || null,
        phone:         decoded.phone_number?.replace(/^\+91/, '') || null,
        emailVerified: !!decoded.email,
        phoneVerified: !!decoded.phone_number,
        welcomeSent:   true,
        role: "searcher",
      });
      if (decoded.email) mail.welcome({ to: decoded.email, name }).catch(() => {})
    } else {
      // Existing user — sync verification flags if not already set
      const updates = {};
      if (decoded.email && !user.emailVerified) updates.emailVerified = true;
      if (decoded.phone_number && !user.phoneVerified) updates.phoneVerified = true;
      if (Object.keys(updates).length) {
        user = await User.findByIdAndUpdate(user._id, updates, { new: true });
      }
    }

    if (!user.isActive) {
      return res.status(403).json({ error: "Account suspended. Contact support." });
    }

    req.user = user;
    return next();
  } catch (err) {
    console.error("verifyTokenOrCreate error:", err.message);
    return res.status(401).json({ error: "Invalid or expired token" });
  }
};

module.exports = verifyTokenOrCreate;
