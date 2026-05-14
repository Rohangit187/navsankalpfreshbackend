const router = require("express").Router();
const {
  initiatePayment,
  paymentCallback,
  razorpayWebhook,
  checkPaymentStatus,
  adminGetPendingLeads,
  markContacted,
  captureLead,
  getPending,
  selectPlan,
  saveListingDetails,
} = require("../controllers/payment.v2.controller");
const verifyToken = require("../middleware/verifyToken");
const verifyRole = require("../middleware/verifyRole");
const verifyTokenOrCreate = require("../middleware/verifyTokenOrCreate");
const verifyTokenOptional = require("../middleware/verifyTokenOptional");
const { upload } = require("../middleware/upload");

// ── Lead capture (auth optional — links user if logged in) ───
router.post("/pending", verifyTokenOptional, captureLead);

// ── Verify pending exists ──────────────────────────────────
router.get("/pending/:id", verifyTokenOptional, getPending);

// ── Plan selection + details (auth optional — links user if token present) ──
router.put("/pending/:id/plan", verifyTokenOptional, selectPlan);
router.put("/pending/:id/details", verifyTokenOptional, upload.array("photos", 10), saveListingDetails);

// ── Payment ───────────────────────────────────────────────
router.post("/initiate",  verifyTokenOptional, initiatePayment); // logged-in or guest with pendingId
router.post("/callback",  paymentCallback);     // Razorpay frontend callback — HMAC signature is the auth
router.post("/webhook",   razorpayWebhook);     // Razorpay server-to-server webhook — raw body, no auth middleware
router.get("/status/:txnId", checkPaymentStatus); // frontend polls

// ── Admin ─────────────────────────────────────────────────
router.get("/pending", verifyToken, verifyRole("admin"), adminGetPendingLeads);
router.put(
  "/pending/:id/contact",
  verifyToken,
  verifyRole("admin"),
  markContacted,
);

module.exports = router;
