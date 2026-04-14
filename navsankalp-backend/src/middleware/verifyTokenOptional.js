const admin = require("../config/firebase");
const jwt   = require("jsonwebtoken");
const User  = require("../models/User");

// Like verifyToken but never rejects — sets req.user if token is valid, else null
const verifyTokenOptional = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith("Bearer ")) return next();

    const token = authHeader.split("Bearer ")[1];

    // Try own JWT first
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findOne({ _id: decoded.id, isDeleted: false, isActive: true });
      if (user) { req.user = user; return next(); }
    } catch (_) {}

    // Try Firebase token
    try {
      const decoded = await admin.auth().verifyIdToken(token);
      const user = await User.findOne({ firebaseUid: decoded.uid, isDeleted: false });
      if (user) { req.user = user; }
    } catch (_) {}

    next();
  } catch (_) {
    next();
  }
};

module.exports = verifyTokenOptional;
