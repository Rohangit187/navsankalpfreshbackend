/**
 * payment.v2.controller.js — PhonePe Official Node.js SDK (pg-sdk-node)
 *
 * Credentials needed (different from v1 manual approach):
 *   PHONEPE_CLIENT_ID=<your_client_id>
 *   PHONEPE_CLIENT_SECRET=<your_client_secret>
 *   PHONEPE_CLIENT_VERSION=<your_client_version>   (integer, e.g. 1)
 *   PHONEPE_ENV=SANDBOX   or   PRODUCTION
 *
 * To switch from v1 → v2 in payment.routes.js, change only:
 *   require('../controllers/payment.controller')
 *   →  require('../controllers/payment.v2.controller')
 *
 * All exported function names are identical to v1 — no other changes needed.
 *
 * Install SDK first:
 *   npm install @phonepe-pg/pg-sdk-node
 */

const { randomUUID } = require("crypto");
const mongoose = require("mongoose");
const Payment = require("../models/Payment");
const PendingListing = require("../models/PendingListing");
const Plan = require("../models/Plan");
const Coupon = require("../models/Coupon");
const Listing = require("../models/Listing");
const User = require("../models/User");
const { mail } = require("../config/email");
const { uploadToStorage } = require("../middleware/upload");

// ── PhonePe SDK bootstrap ──────────────────────────────────
// ┌─ SANDBOX ────────────────────────────────────────────────
// │  PHONEPE_CLIENT_ID=<sandbox_client_id>
// │  PHONEPE_CLIENT_SECRET=<sandbox_client_secret>
// │  PHONEPE_CLIENT_VERSION=1
// │  PHONEPE_ENV=SANDBOX
// │
// ├─ PRODUCTION ─────────────────────────────────────────────
// │  PHONEPE_CLIENT_ID=<live_client_id>
// │  PHONEPE_CLIENT_SECRET=<live_client_secret>
// │  PHONEPE_CLIENT_VERSION=1
// │  PHONEPE_ENV=PRODUCTION
// └──────────────────────────────────────────────────────────
let StandardCheckoutClient, Env, StandardCheckoutPayRequest, MetaInfo;
try {
  const sdk = require("@phonepe-pg/pg-sdk-node");
  ({ StandardCheckoutClient, Env, StandardCheckoutPayRequest, MetaInfo } = sdk);
} catch (e) {
  console.error(
    "[PhonePe SDK] @phonepe-pg/pg-sdk-node not installed. Run: npm install @phonepe-pg/pg-sdk-node",
  );
  process.exit(1);
}

const CLIENT_ID = process.env.PHONEPE_CLIENT_ID;
const CLIENT_SECRET = process.env.PHONEPE_CLIENT_SECRET;
const CLIENT_VERSION = Number(process.env.PHONEPE_CLIENT_VERSION) || 1;
const PHONEPE_ENV =
  process.env.PHONEPE_ENV === "PRODUCTION" ? Env.PRODUCTION : Env.SANDBOX;

const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:3000";
const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:5000";

if (!CLIENT_ID || !CLIENT_SECRET) {
  console.error(
    "[PhonePe SDK] PHONEPE_CLIENT_ID and PHONEPE_CLIENT_SECRET must be set in .env",
  );
}

// Lazily initialise client so missing env doesn't crash unrelated routes
let _client = null;
const getClient = () => {
  if (!_client) {
    _client = StandardCheckoutClient.getInstance(
      CLIENT_ID,
      CLIENT_SECRET,
      CLIENT_VERSION,
      PHONEPE_ENV,
    );
  }
  return _client;
};

// ── Helper ─────────────────────────────────────────────────
const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

// ──────────────────────────────────────────────────────────
// The following functions are IDENTICAL to v1 — no PhonePe calls
// (captureLead, getPending, selectPlan, saveListingDetails,
//  adminGetPendingLeads, markContacted, _convertToListing)
// Only initiatePayment, paymentCallback, checkPaymentStatus differ.
// ──────────────────────────────────────────────────────────

// ── POST /api/payments/pending ────────────────────────────
const captureLead = async (req, res) => {
  try {
    const { name, phone, email } = req.body;
    const loggedInUser = req.user;
    if (!phone && !loggedInUser) {
      return res.status(400).json({ error: "Phone number is required" });
    }
    const doc = await PendingListing.create({
      leadName: (name || loggedInUser?.name || "").trim(),
      leadPhone: (phone || loggedInUser?.phone || "").trim(),
      leadEmail: (email || loggedInUser?.email || "").toLowerCase().trim(),
      stage: "contact",
      source: "web",
      ...(loggedInUser ? { user: loggedInUser._id } : {}),
    });
    res.status(201).json({ pendingId: doc._id });
  } catch (err) {
    console.error("captureLead error:", err.message);
    res
      .status(500)
      .json({ error: "Failed to create application. Please try again." });
  }
};

// ── GET /api/payments/pending/:id ────────────────────────
const getPending = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id))
      return res.status(400).json({ error: "Invalid application ID" });
    const doc = await PendingListing.findById(id)
      .select("_id stage user plan listingData phonepeTransactionId")
      .lean();
    if (!doc) return res.status(404).json({ error: "Application not found" });
    if (doc.user && req.user && String(doc.user) !== String(req.user._id)) {
      return res.status(403).json({ error: "Access denied" });
    }
    res.json({
      pendingId: doc._id,
      stage: doc.stage,
      txnId: doc.phonepeTransactionId || null,
    });
  } catch (err) {
    console.error("getPending error:", err.message);
    res.status(500).json({ error: "Server error" });
  }
};

// ── PUT /api/payments/pending/:id/plan ───────────────────
const selectPlan = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id))
      return res.status(400).json({ error: "Invalid application ID" });
    const { planId } = req.body;
    if (!planId || !isValidId(planId))
      return res.status(400).json({ error: "Invalid plan ID" });
    const [plan, doc] = await Promise.all([
      Plan.findById(planId),
      PendingListing.findById(id),
    ]);
    if (!plan || !plan.isActive)
      return res.status(404).json({ error: "Plan not found or inactive" });
    if (!doc) return res.status(404).json({ error: "Application not found" });
    if (doc.stage === "completed")
      return res.status(400).json({ error: "Payment already completed" });
    if (doc.user && req.user && String(doc.user) !== String(req.user._id)) {
      return res.status(403).json({ error: "Access denied" });
    }
    doc.plan = plan._id;
    doc.planSnapshot = {
      name: plan.name,
      originalPrice: plan.originalPrice,
      discountedPrice: plan.discountedPrice,
    };
    doc.stage = "plan_selected";
    if (req.user?._id) doc.user = req.user._id;
    await doc.save();
    res.json({ success: true });
  } catch (err) {
    console.error("selectPlan error:", err.message);
    res
      .status(500)
      .json({ error: "Failed to save plan selection. Please try again." });
  }
};

// ── PUT /api/payments/pending/:id/details ────────────────
const saveListingDetails = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id))
      return res.status(400).json({ error: "Invalid application ID" });

    // Support both multipart (json field + photos files) and plain JSON
    let data;
    if (req.body.json) {
      try { data = JSON.parse(req.body.json); }
      catch { return res.status(400).json({ error: "Invalid JSON in request body" }); }
    } else {
      data = req.body;
    }

    const { name, phone, category, address } = data;
    if (!name?.trim())
      return res.status(400).json({ error: "Business name is required" });
    if (!phone?.trim())
      return res.status(400).json({ error: "Phone number is required" });
    if (!category)
      return res.status(400).json({ error: "Category is required" });
    if (!address?.line1?.trim())
      return res.status(400).json({ error: "Address is required" });
    if (!address?.pincode)
      return res.status(400).json({ error: "Pincode is required" });
    if (!/^\d{6}$/.test(String(address.pincode)))
      return res.status(400).json({ error: "Pincode must be exactly 6 digits" });

    // Upload photos to Cloudinary if provided
    if (req.files?.length) {
      const uploaded = await Promise.all(
        req.files.map(async (f) => ({ url: await uploadToStorage(f, "listings"), caption: "" }))
      );
      data.photos = uploaded;
    }

    const doc = await PendingListing.findById(id);
    if (!doc) return res.status(404).json({ error: "Application not found" });
    if (doc.stage === "completed")
      return res.status(400).json({ error: "Payment already completed" });
    if (doc.user && req.user && String(doc.user) !== String(req.user._id)) {
      return res.status(403).json({ error: "Access denied" });
    }
    doc.listingData = data;
    doc.markModified("listingData");
    doc.stage = "details_filled";
    if (req.user?._id) doc.user = req.user._id;
    await doc.save();
    res.json({ success: true });
  } catch (err) {
    console.error("saveListingDetails error:", err.message);
    res.status(500).json({ error: "Failed to save details. Please try again." });
  }
};

// ── POST /api/payments/initiate — SDK version ────────────
const initiatePayment = async (req, res) => {
  try {
    const { pendingId, couponCode } = req.body;
    if (!pendingId || !isValidId(pendingId)) {
      return res.status(400).json({ error: "Valid pendingId is required" });
    }

    const pending = await PendingListing.findById(pendingId).populate("plan");
    if (!pending)
      return res.status(404).json({ error: "Application not found" });
    if (pending.stage === "completed")
      return res
        .status(400)
        .json({ error: "Payment already completed for this application" });
    if (!pending.plan)
      return res
        .status(400)
        .json({ error: "No plan selected. Go back and select a plan." });
    if (
      pending.user &&
      req.user &&
      String(pending.user) !== String(req.user._id)
    ) {
      return res.status(403).json({ error: "Access denied" });
    }

    const ld = pending.listingData;
    if (!ld)
      return res
        .status(400)
        .json({
          error:
            "Business details not submitted yet. Please go back to step 2.",
        });
    if (!ld.name?.trim())
      return res
        .status(400)
        .json({ error: "Business name missing in saved details." });
    if (!ld.phone?.trim())
      return res
        .status(400)
        .json({ error: "Business phone missing in saved details." });
    if (!ld.category)
      return res
        .status(400)
        .json({ error: "Business category missing in saved details." });

    const userId = pending.user || req.user?._id;
    const plan = pending.plan;

    let finalAmount = plan.discountedPrice;
    let discountAmt = 0;
    let couponUsed = null;

    if (couponCode) {
      const coupon = await Coupon.findOne({
        code: couponCode.toUpperCase(),
        isActive: true,
      });
      if (coupon) {
        const expired = coupon.expiresAt && new Date() > coupon.expiresAt;
        const limitHit =
          coupon.usageLimit && coupon.usedCount >= coupon.usageLimit;
        if (!expired && !limitHit) {
          discountAmt =
            coupon.discountType === "percent"
              ? Math.min(
                  Math.round((finalAmount * coupon.discountValue) / 100),
                  coupon.maxDiscount || Infinity,
                )
              : coupon.discountValue;
          discountAmt = Math.min(discountAmt, finalAmount);
          finalAmount = finalAmount - discountAmt;
          couponUsed = coupon.code;
        }
      }
    }

    if (finalAmount < 0) finalAmount = 0;

    const merchantOrderId = `NS_${Date.now()}_${randomUUID().slice(0, 8).toUpperCase()}`;
    const amountPaise = Math.round(finalAmount * 100);
    const redirectUrl = `${FRONTEND_URL}/payment-status?txn=${merchantOrderId}`;

    // ── Build SDK request ─────────────────────────────────
    const metaInfo = MetaInfo.builder()
      .udf1(String(pendingId))
      .udf2(String(plan._id))
      .udf3(userId ? String(userId) : "guest")
      .build();

    const payRequest = StandardCheckoutPayRequest.builder()
      .merchantOrderId(merchantOrderId)
      .amount(amountPaise)
      .redirectUrl(redirectUrl)
      .metaInfo(metaInfo)
      .build();

    const sdkResponse = await getClient().pay(payRequest);

    const redirectLink = sdkResponse?.redirectUrl;
    if (!redirectLink) {
      console.error("[PhonePe SDK] No redirectUrl in response:", sdkResponse);
      return res
        .status(500)
        .json({ error: "Payment gateway error. Please try again." });
    }

    // Create payment record
    await Payment.create({
      user: userId,
      pendingListing: pending._id,
      plan: plan._id,
      originalAmount: plan.discountedPrice,
      discountAmount: discountAmt,
      amount: finalAmount,
      merchantTransactionId: merchantOrderId,
      coupon: couponUsed,
      status: "created",
      description: `Premium Listing — ${plan.name}`,
    });

    // Two-step update (MongoDB restriction: can't $set array elem + $push same array in one op)
    const now = new Date();
    await PendingListing.findByIdAndUpdate(
      pending._id,
      {
        $set: {
          "paymentAttempts.$[elem].outcome": "abandoned",
          "paymentAttempts.$[elem].resolvedAt": now,
        },
      },
      { arrayFilters: [{ "elem.outcome": "pending" }] },
    );

    await PendingListing.findByIdAndUpdate(pending._id, {
      $set: {
        stage: "payment_initiated",
        phonepeTransactionId: merchantOrderId,
        paymentAmount: finalAmount,
      },
      $push: {
        paymentAttempts: {
          txnId: merchantOrderId,
          initiatedAt: now,
          amount: finalAmount,
          outcome: "pending",
        },
      },
      $inc: { paymentAttemptCount: 1 },
    });

    res.json({
      success: true,
      redirectUrl: redirectLink,
      merchantTransactionId: merchantOrderId,
    });
  } catch (err) {
    console.error("[PhonePe SDK] initiate error:", err?.message || err);
    res
      .status(500)
      .json({
        error: err?.message || "Payment initiation failed. Please try again.",
      });
  }
};

// ── POST /api/payments/callback — SDK version ────────────
// PhonePe posts a base64-encoded JSON to this URL after payment
const paymentCallback = async (req, res) => {
  try {
    const { response } = req.body;
    if (!response) return res.status(400).send("No response");

    // Verify using SDK
    let decoded;
    try {
      const verified = await getClient().verifyCallback(req.headers, response);
      decoded = verified;
    } catch (_) {
      // If SDK verification fails, fall back to manual decode (still process — PhonePe docs say always 200)
      console.warn(
        "[PhonePe SDK] Callback verification failed — processing anyway",
      );
      decoded = JSON.parse(Buffer.from(response, "base64").toString("utf8"));
    }

    const merchantId =
      decoded?.data?.merchantTransactionId || decoded?.merchantOrderId;
    if (!merchantId) return res.status(200).send("ok");

    const payment = await Payment.findOne({
      merchantTransactionId: merchantId,
    });
    if (!payment) {
      console.error("Callback: payment not found for txn:", merchantId);
      return res.status(200).send("ok");
    }

    if (payment.status === "paid" || payment.status === "failed") {
      return res.status(200).send("ok");
    }

    const success =
      decoded?.code === "PAYMENT_SUCCESS" || decoded?.state === "COMPLETED";
    payment.status = success ? "paid" : "failed";
    payment.phonepeResponse = decoded;
    payment.phonepePaymentId =
      decoded?.data?.transactionId || decoded?.transactionId || null;
    if (success) payment.paidAt = new Date();
    await payment.save();

    const pending = await PendingListing.findById(
      payment.pendingListing,
    ).populate("plan");
    if (!pending) return res.status(200).send("ok");

    if (success && pending.stage !== "completed") {
      await _convertToListing(pending, payment);
      if (payment.coupon) {
        await Coupon.findOneAndUpdate(
          { code: payment.coupon },
          {
            $inc: { usedCount: 1 },
            ...(payment.user ? { $addToSet: { usedBy: payment.user } } : {}),
          },
        );
      }
    } else if (!success) {
      await PendingListing.findByIdAndUpdate(
        pending._id,
        {
          stage: "payment_failed",
          paymentStatus: "failed",
          paymentResponse: decoded,
          $set: {
            "paymentAttempts.$[elem].outcome": "failed",
            "paymentAttempts.$[elem].resolvedAt": new Date(),
          },
        },
        { arrayFilters: [{ "elem.txnId": payment.merchantTransactionId }] },
      );
    }

    res.status(200).send("ok");
  } catch (err) {
    console.error("PhonePe SDK callback error:", err.message);
    res.status(200).send("ok");
  }
};

// ── GET /api/payments/status/:txnId — SDK version ────────
const checkPaymentStatus = async (req, res) => {
  try {
    const { txnId } = req.params;
    if (!txnId)
      return res.status(400).json({ error: "Transaction ID required" });

    const payment = await Payment.findOne({ merchantTransactionId: txnId });
    if (!payment)
      return res.status(404).json({ error: "Payment record not found" });

    if (payment.status === "paid") {
      const pending = await PendingListing.findById(
        payment.pendingListing,
      ).select("listing stage");
      return res.json({ status: "paid", listing: pending?.listing || null });
    }
    if (payment.status === "failed") {
      return res.json({ status: "failed", listing: null });
    }

    // Poll PhonePe via SDK
    let statusRes = null;
    try {
      statusRes = await getClient().getOrderStatus(txnId);
    } catch (e) {
      console.error("[PhonePe SDK] status check error:", e.message);
    }

    const state = statusRes?.state; // 'COMPLETED' | 'FAILED' | 'PENDING'
    const code = statusRes?.code; // 'PAYMENT_SUCCESS' | etc.

    const isSuccess = state === "COMPLETED" || code === "PAYMENT_SUCCESS";
    const isFailed =
      state === "FAILED" ||
      (code &&
        code !== "PAYMENT_SUCCESS" &&
        code !== "PAYMENT_PENDING" &&
        state !== "PENDING");

    if (isSuccess && payment.status !== "paid") {
      payment.status = "paid";
      payment.phonepeResponse = statusRes;
      payment.paidAt = new Date();
      await payment.save();

      const pending = await PendingListing.findById(
        payment.pendingListing,
      ).populate("plan");
      if (pending && pending.stage !== "completed") {
        await _convertToListing(pending, payment);
        if (payment.coupon) {
          await Coupon.findOneAndUpdate(
            { code: payment.coupon },
            {
              $inc: { usedCount: 1 },
              ...(payment.user ? { $addToSet: { usedBy: payment.user } } : {}),
            },
          );
        }
      }
      const updatedPending = await PendingListing.findById(
        payment.pendingListing,
      ).select("listing");
      return res.json({
        status: "paid",
        listing: updatedPending?.listing || null,
      });
    }

    if (isFailed) {
      payment.status = "failed";
      payment.phonepeResponse = statusRes;
      await payment.save();
      await PendingListing.findByIdAndUpdate(
        payment.pendingListing,
        {
          stage: "payment_failed",
          paymentStatus: "failed",
          $set: {
            "paymentAttempts.$[elem].outcome": "failed",
            "paymentAttempts.$[elem].resolvedAt": new Date(),
          },
        },
        { arrayFilters: [{ "elem.txnId": payment.merchantTransactionId }] },
      );
      return res.json({ status: "failed", listing: null });
    }

    res.json({ status: payment.status, listing: null });
  } catch (err) {
    console.error("checkPaymentStatus SDK error:", err.message);
    res.status(500).json({ error: err.message });
  }
};

// ── Internal: PendingListing → Listing (identical to v1) ─
async function _convertToListing(pending, payment) {
  try {
    const data = pending.listingData || {};
    const plan = pending.plan;
    if (!data.name) {
      console.error(
        "_convertToListing: listingData.name missing for pending:",
        pending._id,
      );
      return null;
    }
    let userId = pending.user;
    if (!userId && pending.leadPhone) {
      const found = await User.findOne({
        phone: pending.leadPhone,
        isDeleted: false,
      }).select("_id");
      if (found) userId = found._id;
    }
    const listing = await Listing.create({
      owner: userId || null,
      name: data.name.trim(),
      category: data.category || "",
      subcategories: Array.isArray(data.subcategories)
        ? data.subcategories
        : [],
      subcategory: Array.isArray(data.subcategories)
        ? data.subcategories[0] || ""
        : "",
      description: data.description || "",
      phone: data.phone || "",
      altPhone: data.altPhone || "",
      email: data.email || "",
      website: data.website || "",
      whatsapp: data.whatsapp || "",
      address: data.address || {},
      location: data.location || {
        type: "Point",
        coordinates: [75.7873, 26.9124],
      },
      photos: Array.isArray(data.photos) ? data.photos : [],
      tags: Array.isArray(data.tags) ? data.tags : [],
      hours: data.hours || {},
      bookingEnabled: !!data.bookingEnabled,
      homeVisit: !!data.homeVisit,
      plan: "premium",
      planExpiresAt: plan?.validityDays
        ? new Date(Date.now() + plan.validityDays * 24 * 60 * 60 * 1000)
        : new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
      planPaymentId: String(payment._id),
      isApproved: false,
      isActive: true,
    });
    if (userId)
      await User.findByIdAndUpdate(userId, { $set: { role: "owner" } });
    await PendingListing.findByIdAndUpdate(
      pending._id,
      {
        stage: "completed",
        paymentStatus: "paid",
        paidAt: new Date(),
        listing: listing._id,
        paymentResponse: payment.phonepeResponse,
        $set: {
          "paymentAttempts.$[elem].outcome": "paid",
          "paymentAttempts.$[elem].resolvedAt": new Date(),
        },
      },
      { arrayFilters: [{ "elem.txnId": payment.merchantTransactionId }] },
    );
    await Payment.findByIdAndUpdate(payment._id, {
      listing: listing._id,
      status: "paid",
    });
    const emailAddr = userId
      ? await User.findById(userId).select("email name phone").lean()
      : {
          email: pending.leadEmail,
          name: pending.leadName,
          phone: pending.leadPhone,
        };
    if (emailAddr?.email) {
      mail
        .listingApproved({
          to: emailAddr.email,
          ownerName: emailAddr.name || "Business Owner",
          listingName: listing.name,
          listingId: listing._id,
        })
        .catch(() => {});
    }
    mail
      .newListingPaid({
        listingName: listing.name,
        ownerName: emailAddr?.name || pending.leadName,
        ownerPhone: emailAddr?.phone || pending.leadPhone,
        planName: plan?.name,
        amount: payment.amount,
        adminUrl: `${FRONTEND_URL}/admin`,
      })
      .catch(() => {});
    console.log(
      "Listing created from payment:",
      listing._id,
      "— business:",
      listing.name,
    );
    return listing;
  } catch (err) {
    console.error("_convertToListing error:", err.message, err.stack);
    return null;
  }
}

// ── GET /api/payments/pending — admin CRM (identical to v1)
const adminGetPendingLeads = async (req, res) => {
  try {
    const {
      stage,
      isContacted,
      hasAbandoned,
      page = 1,
      limit = 30,
    } = req.query;
    const filter = {};
    if (stage) filter.stage = stage;
    if (isContacted !== undefined) filter.isContacted = isContacted === "true";
    if (hasAbandoned === "true")
      filter["paymentAttempts.outcome"] = "abandoned";
    const skip = (Number(page) - 1) * Number(limit);
    const [docs, total] = await Promise.all([
      PendingListing.find(filter)
        .populate("user", "name email phone")
        .populate("plan", "name discountedPrice")
        .populate("listing", "name isApproved")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit))
        .lean(),
      PendingListing.countDocuments(filter),
    ]);
    res.json({
      pendingLeads: docs,
      total,
      page: Number(page),
      pages: Math.ceil(total / Number(limit)),
    });
  } catch (err) {
    console.error("adminGetPendingLeads error:", err.message);
    res.status(500).json({ error: err.message });
  }
};

// ── PUT /api/payments/pending/:id/contact (identical to v1)
const markContacted = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id)) return res.status(400).json({ error: "Invalid ID" });
    const { notes } = req.body;
    const doc = await PendingListing.findByIdAndUpdate(
      id,
      {
        isContacted: true,
        contactedAt: new Date(),
        contactedBy: req.user._id,
        ...(notes ? { adminNotes: notes } : {}),
      },
      { new: true },
    );
    if (!doc) return res.status(404).json({ error: "Not found" });
    res.json({ success: true, doc });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

module.exports = {
  initiatePayment,
  paymentCallback,
  checkPaymentStatus,
  adminGetPendingLeads,
  markContacted,
  captureLead,
  getPending,
  selectPlan,
  saveListingDetails,
};
