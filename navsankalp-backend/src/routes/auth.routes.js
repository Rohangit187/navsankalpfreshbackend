const router = require("express").Router();
const {
  sendOTP,
  verifyOTP,
  completeProfile,
  checkOTP,
  addEmail,
  addPhoneSend,
  addPhoneVerify,
  registerEmail,
  loginEmail,
  forgotPassword,
  resetPasswordToken,
  getMe,
  updateMe,
  deleteMe,
  registerAsOwner,
} = require("../controllers/auth.controller");
const verifyToken = require("../middleware/verifyToken");
const verifyTokenOrCreate = require("../middleware/verifyTokenOrCreate");

// ── OTP (no auth needed) ──────────────────────────────────
router.post("/send-otp", sendOTP);
router.post("/verify-otp", verifyOTP);
router.post("/complete-profile", completeProfile);
router.post("/check-otp",       checkOTP);

// ── Email/Password (our own — no Firebase needed) ─────────
router.post("/register-email",   registerEmail);
router.post("/login-email",      loginEmail);
router.post("/forgot-password",  forgotPassword);
router.post("/reset-password",   resetPasswordToken);

// ── Authenticated ─────────────────────────────────────────
router.get("/me",    verifyTokenOrCreate, getMe);
router.put("/me",    verifyToken, updateMe);
router.delete("/me", verifyToken, deleteMe);
router.post("/register-owner", verifyToken, registerAsOwner);

// ── Profile completion (add missing contact) ──────────────
router.post("/add-email",          verifyToken, addEmail);
router.post("/add-phone/send",     verifyToken, addPhoneSend);
router.post("/add-phone/verify",   verifyToken, addPhoneVerify);

module.exports = router;
