const admin = require("../config/firebase");
const jwt = require("jsonwebtoken");
const User = require("../models/User");

const verifyToken = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith("Bearer ")) {
      return res.status(401).json({ error: "No token provided" });
    }

    const token = authHeader.split("Bearer ")[1];
    let user = null;

    // ── Try our own JWT first ─────────────────────────────
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      user = await User.findOne({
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

    // ── Try Firebase token ────────────────────────────────
    let decoded;
    try {
      decoded = await admin.auth().verifyIdToken(token);
    } catch (_) {
      return res.status(401).json({ error: "Invalid or expired token" });
    }

    try {
      user = await User.findOne({ firebaseUid: decoded.uid, isDeleted: false });

      if (!user) {
        // Try to find by email (link Firebase UID to existing account)
        if (decoded.email) {
          user = await User.findOne({ email: decoded.email, isDeleted: false });
          if (user) {
            user.firebaseUid = decoded.uid;
            await user.save();
          }
        }
        // Do NOT auto-create users here — explicit login/register only
        if (!user) {
          return res
            .status(401)
            .json({ error: "Account not found. Please register first." });
        }
      }

      if (!user.isActive) {
        return res
          .status(403)
          .json({ error: "Account suspended. Contact support." });
      }

      req.user = user;
      return next();
    } catch (err) {
      console.error("verifyToken DB error:", err.message);
      return res
        .status(500)
        .json({ error: "Authentication error. Please try again." });
    }
  } catch (err) {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
};

module.exports = verifyToken;
