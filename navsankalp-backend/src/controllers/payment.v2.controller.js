/**
 * payment.v2.controller.js — Razorpay payment gateway
 *
 * Required env vars:
 *   RAZORPAY_KEY_ID=rzp_test_xxxx      (test) or rzp_live_xxxx (prod)
 *   RAZORPAY_KEY_SECRET=xxxx
 *
 * Flow:
 *   1. Frontend calls POST /payments/initiate → backend creates Razorpay order
 *   2. Frontend opens Razorpay checkout modal with orderId
 *   3. On success, frontend calls POST /payments/callback with razorpay signature
 *   4. Backend verifies HMAC signature and creates the listing
 */

const { randomUUID } = require("crypto");
const crypto = require("crypto");
const mongoose = require("mongoose");
const Razorpay = require("razorpay");
const Payment = require("../models/Payment");
const PendingListing = require("../models/PendingListing");
const Plan = require("../models/Plan");
const Coupon = require("../models/Coupon");
const Listing = require("../models/Listing");
const User = require("../models/User");
const { mail } = require("../config/email");
const { uploadToStorage } = require("../middleware/upload");

const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:3000";

// ── Razorpay client ────────────────────────────────────────
if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
  console.warn("[Razorpay] RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET must be set in .env");
}
const razorpay = new Razorpay({
  key_id:     process.env.RAZORPAY_KEY_ID     || "",
  key_secret: process.env.RAZORPAY_KEY_SECRET || "",
  headers:    { "Content-Type": "application/json" },
  timeout:    10000,
});

// ── Helper ─────────────────────────────────────────────────
const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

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
      .select("_id stage user plan listingData razorpayOrderId")
      .lean();
    if (!doc) return res.status(404).json({ error: "Application not found" });
    if (doc.user && req.user && String(doc.user) !== String(req.user._id)) {
      return res.status(403).json({ error: "Access denied" });
    }
    res.json({
      pendingId: doc._id,
      stage: doc.stage,
      txnId: doc.razorpayOrderId || null,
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
    // Only block cross-user access once payment has been initiated (money involved).
    // Before that, allow a logged-in user to claim / re-claim the pending session.
    if (
      doc.stage === "payment_initiated" &&
      doc.user && req.user &&
      String(doc.user) !== String(req.user._id)
    ) {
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

// ── POST /api/payments/initiate — Razorpay ───────────────
const initiatePayment = async (req, res) => {
  try {
    const { pendingId, couponCode } = req.body;
    if (!pendingId || !isValidId(pendingId))
      return res.status(400).json({ error: "Valid pendingId is required" });

    const pending = await PendingListing.findById(pendingId).populate("plan");
    if (!pending) return res.status(404).json({ error: "Application not found" });
    if (pending.stage === "completed")
      return res.status(400).json({ error: "Payment already completed for this application" });
    if (!pending.plan)
      return res.status(400).json({ error: "No plan selected. Go back and select a plan." });
    if (pending.user && req.user && String(pending.user) !== String(req.user._id))
      return res.status(403).json({ error: "Access denied" });

    const ld = pending.listingData;
    if (!ld)        return res.status(400).json({ error: "Business details not submitted yet. Please go back to step 2." });
    if (!ld.name?.trim())  return res.status(400).json({ error: "Business name missing in saved details." });
    if (!ld.phone?.trim()) return res.status(400).json({ error: "Business phone missing in saved details." });
    if (!ld.category)      return res.status(400).json({ error: "Business category missing in saved details." });

    const userId = pending.user || req.user?._id;
    const plan   = pending.plan;

    let finalAmount = plan.discountedPrice;
    let discountAmt = 0;
    let couponUsed  = null;

    if (couponCode) {
      const coupon = await Coupon.findOne({ code: couponCode.toUpperCase(), isActive: true });
      if (coupon) {
        const expired  = coupon.expiresAt && new Date() > coupon.expiresAt;
        const limitHit = coupon.usageLimit && coupon.usedCount >= coupon.usageLimit;
        if (!expired && !limitHit) {
          discountAmt = coupon.discountType === "percent"
            ? Math.min(Math.round((finalAmount * coupon.discountValue) / 100), coupon.maxDiscount || Infinity)
            : coupon.discountValue;
          discountAmt = Math.min(discountAmt, finalAmount);
          finalAmount -= discountAmt;
          couponUsed   = coupon.code;
        }
      }
    }

    if (finalAmount < 0) finalAmount = 0;

    // Free plan — create listing directly without payment gateway
    if (finalAmount === 0) {
      const mockPayment = await Payment.create({
        user: userId, pendingListing: pending._id, plan: plan._id,
        originalAmount: plan.discountedPrice, discountAmount: discountAmt,
        amount: 0, merchantTransactionId: `FREE_${Date.now()}`,
        coupon: couponUsed, status: "paid", paidAt: new Date(),
        description: `Free Listing — ${plan.name}`,
      });
      await _convertToListing(pending, mockPayment);
      if (couponUsed) {
        await Coupon.findOneAndUpdate({ code: couponUsed },
          { $inc: { usedCount: 1 }, ...(userId ? { $addToSet: { usedBy: userId } } : {}) });
      }
      return res.json({ free: true });
    }

    // Create Razorpay order
    const receipt = `NS_${Date.now()}_${randomUUID().slice(0, 8).toUpperCase()}`;
    const order = await razorpay.orders.create({
      amount:   Math.round(finalAmount * 100),
      currency: "INR",
      receipt,
      notes: {
        pendingId: String(pendingId),
        planId:    String(plan._id),
        userId:    userId ? String(userId) : "guest",
      },
    });

    // Save payment record
    await Payment.create({
      user: userId, pendingListing: pending._id, plan: plan._id,
      originalAmount: plan.discountedPrice, discountAmount: discountAmt,
      amount: finalAmount, merchantTransactionId: order.id,
      coupon: couponUsed, status: "created",
      description: `Premium Listing — ${plan.name}`,
    });

    // Mark pending as payment_initiated
    const now = new Date();
    await PendingListing.findByIdAndUpdate(pending._id, {
      $set: {
        "paymentAttempts.$[elem].outcome": "abandoned",
        "paymentAttempts.$[elem].resolvedAt": now,
      },
    }, { arrayFilters: [{ "elem.outcome": "pending" }] });

    await PendingListing.findByIdAndUpdate(pending._id, {
      $set: { stage: "payment_initiated", razorpayOrderId: order.id, paymentAmount: finalAmount },
      $push: { paymentAttempts: { txnId: order.id, initiatedAt: now, amount: finalAmount, outcome: "pending" } },
      $inc: { paymentAttemptCount: 1 },
    });

    res.json({
      success:               true,
      orderId:               order.id,
      amount:                order.amount,
      currency:              order.currency,
      keyId:                 process.env.RAZORPAY_KEY_ID,
      merchantTransactionId: order.id,
      prefill: {
        name:    pending.leadName  || "",
        email:   pending.leadEmail || "",
        contact: pending.leadPhone ? `+91${pending.leadPhone}` : "",
      },
    });
  } catch (err) {
    console.error("[Razorpay] initiate error:", err?.message || err);
    res.status(500).json({ error: err?.message || "Payment initiation failed. Please try again." });
  }
};

// ── POST /api/payments/callback — Razorpay signature verify
// Called by the FRONTEND after Razorpay modal success
const paymentCallback = async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature)
      return res.status(400).json({ error: "Missing Razorpay payment details" });

    // Verify HMAC-SHA256 signature (timing-safe comparison prevents timing attacks)
    const body     = `${razorpay_order_id}|${razorpay_payment_id}`;
    const expected = crypto.createHmac("sha256", process.env.RAZORPAY_KEY_SECRET || "")
      .update(body).digest("hex");
    const expectedBuf  = Buffer.from(expected);
    const signatureBuf = Buffer.from(razorpay_signature);
    const sigValid = expectedBuf.length === signatureBuf.length &&
      crypto.timingSafeEqual(expectedBuf, signatureBuf);
    if (!sigValid)
      return res.status(400).json({ error: "Invalid payment signature" });

    const payment = await Payment.findOne({ merchantTransactionId: razorpay_order_id });
    if (!payment) return res.status(404).json({ error: "Payment record not found" });

    if (payment.status === "paid") return res.json({ success: true });

    payment.status           = "paid";
    payment.gatewayPaymentId = razorpay_payment_id;
    payment.gatewayResponse  = { razorpay_order_id, razorpay_payment_id, razorpay_signature };
    payment.paidAt           = new Date();
    payment.markModified("gatewayResponse");
    await payment.save();

    const pending = await PendingListing.findById(payment.pendingListing).populate("plan");
    if (pending && pending.stage !== "completed") {
      await _convertToListing(pending, payment);
      if (payment.coupon) {
        await Coupon.findOneAndUpdate({ code: payment.coupon }, {
          $inc: { usedCount: 1 },
          ...(payment.user ? { $addToSet: { usedBy: payment.user } } : {}),
        });
      }
    }

    await PendingListing.findByIdAndUpdate(payment.pendingListing, {
      $set: {
        "paymentAttempts.$[elem].outcome":    "paid",
        "paymentAttempts.$[elem].resolvedAt": new Date(),
      },
    }, { arrayFilters: [{ "elem.txnId": razorpay_order_id }] });

    res.json({ success: true });
  } catch (err) {
    console.error("[Razorpay] callback error:", err.message, err.stack);
    res.status(500).json({ error: "Payment verification failed" });
  }
};

// ── GET /api/payments/status/:txnId — poll by Razorpay orderId
const checkPaymentStatus = async (req, res) => {
  try {
    const { txnId } = req.params;
    if (!txnId) return res.status(400).json({ error: "Transaction ID required" });

    const payment = await Payment.findOne({ merchantTransactionId: txnId });
    if (!payment) return res.status(404).json({ error: "Payment record not found" });

    if (payment.status === "paid") {
      const pending = await PendingListing.findById(payment.pendingListing).select("listing stage");
      return res.json({ status: "paid", listing: pending?.listing || null });
    }
    if (payment.status === "failed")
      return res.json({ status: "failed", listing: null });

    // Cross-check with Razorpay (for cases where callback was missed)
    try {
      const order = await razorpay.orders.fetch(txnId);
      if (order.status === "paid") {
        payment.status = "paid";
        payment.paidAt = new Date();
        await payment.save();
        const pending = await PendingListing.findById(payment.pendingListing).populate("plan");
        if (pending && pending.stage !== "completed") {
          await _convertToListing(pending, payment);
          if (payment.coupon) {
            await Coupon.findOneAndUpdate({ code: payment.coupon }, {
              $inc: { usedCount: 1 },
              ...(payment.user ? { $addToSet: { usedBy: payment.user } } : {}),
            });
          }
        }
        const updated = await PendingListing.findById(payment.pendingListing).select("listing");
        return res.json({ status: "paid", listing: updated?.listing || null });
      }
    } catch (e) {
      console.error("[Razorpay] order fetch error:", e?.error?.description || e?.message || JSON.stringify(e));
    }

    res.json({ status: payment.status, listing: null });
  } catch (err) {
    console.error("[Razorpay] checkPaymentStatus error:", err.message);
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
      googleMapLink: data.googleMapLink || "",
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
      planExpiresAt: null,
      planPaymentId: String(payment._id),
      isApproved: false,
      isActive: true,
    });
    if (userId)
      await User.findByIdAndUpdate(userId, { $set: { role: "owner" } });
    await PendingListing.findByIdAndUpdate(
      pending._id,
      {
        $set: {
          stage: "completed",
          paymentStatus: "paid",
          paidAt: new Date(),
          listing: listing._id,
          paymentResponse: payment.gatewayResponse,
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
        .listingSubmitted({
          to: emailAddr.email,
          ownerName: emailAddr.name || "Business Owner",
          listingName: listing.name,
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
    return listing;
  } catch (err) {
    console.error("_convertToListing error:", err.message, err.stack);
    // Alert admin — payment taken but listing not created, needs manual fix
    if (process.env.ADMIN_EMAIL) {
      const { sendEmail } = require('../config/email');
      sendEmail({
        to:      process.env.ADMIN_EMAIL,
        subject: '🚨 URGENT: Payment received but listing creation failed',
        html:    `<p><strong>Payment ID:</strong> ${payment._id}</p>
                  <p><strong>Order ID:</strong> ${payment.merchantTransactionId}</p>
                  <p><strong>Amount:</strong> ₹${payment.amount}</p>
                  <p><strong>Pending ID:</strong> ${pending._id}</p>
                  <p><strong>Error:</strong> ${err.message}</p>
                  <p>Please create the listing manually from the admin panel.</p>
                  <p><a href="${FRONTEND_URL}/admin">Open Admin Panel</a></p>`,
      }).catch(() => {});
    }
    return null;
  }
}

// ── POST /api/payments/webhook — Razorpay server-to-server webhook ──────────
// Razorpay calls this directly — no client involvement needed.
// This is the safety net: fires even if the user closes their browser after paying.
// Register URL https://navsankalp.com/api/payments/webhook in Razorpay Dashboard →
//   Settings → Webhooks. Set a Webhook Secret and store it as RAZORPAY_WEBHOOK_SECRET.
// Events to subscribe: payment.captured, order.paid
const razorpayWebhook = async (req, res) => {
  // Always respond 200 quickly — Razorpay retries on non-200 for up to 24h
  res.status(200).json({ received: true });

  try {
    const signature = req.headers['x-razorpay-signature'];
    const rawBody   = req.body; // Buffer — express.raw() gives us this

    if (!signature || !Buffer.isBuffer(rawBody)) {
      console.warn('[Webhook] Missing signature or raw body');
      return;
    }

    // Verify HMAC-SHA256 with webhook secret (different from key_secret)
    const expected    = crypto.createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET || '')
      .update(rawBody).digest('hex');
    const expectedBuf = Buffer.from(expected);
    const sigBuf      = Buffer.from(signature);
    if (expectedBuf.length !== sigBuf.length || !crypto.timingSafeEqual(expectedBuf, sigBuf)) {
      console.warn('[Webhook] Invalid signature — ignoring');
      return;
    }

    const event     = JSON.parse(rawBody.toString());
    const eventType = event.event;

    // Handle both payment.captured and order.paid
    if (eventType !== 'payment.captured' && eventType !== 'order.paid') return;

    const orderId = event.payload?.payment?.entity?.order_id
      || event.payload?.order?.entity?.id;
    if (!orderId) { console.warn('[Webhook] No orderId in event', eventType); return; }

    const payment = await Payment.findOne({ merchantTransactionId: orderId });
    if (!payment) { console.warn('[Webhook] No payment record for order', orderId); return; }
    if (payment.status === 'paid') return; // already processed — idempotent

    payment.status           = 'paid';
    payment.paidAt           = new Date();
    payment.gatewayPaymentId = event.payload?.payment?.entity?.id || '';
    payment.gatewayResponse  = event.payload;
    payment.markModified('gatewayResponse');
    await payment.save();

    const pending = await PendingListing.findById(payment.pendingListing).populate('plan');
    if (pending && pending.stage !== 'completed') {
      await _convertToListing(pending, payment);
      if (payment.coupon) {
        await Coupon.findOneAndUpdate({ code: payment.coupon }, {
          $inc: { usedCount: 1 },
          ...(payment.user ? { $addToSet: { usedBy: payment.user } } : {}),
        });
      }
    }

    await PendingListing.findByIdAndUpdate(payment.pendingListing, {
      $set: {
        'paymentAttempts.$[elem].outcome':    'paid',
        'paymentAttempts.$[elem].resolvedAt': new Date(),
      },
    }, { arrayFilters: [{ 'elem.txnId': orderId }] });

    console.log(`[Webhook] Payment ${orderId} processed via webhook (${eventType})`);
  } catch (err) {
    console.error('[Webhook] Processing error:', err.message, err.stack);
  }
};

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
  razorpayWebhook,
  checkPaymentStatus,
  adminGetPendingLeads,
  markContacted,
  captureLead,
  getPending,
  selectPlan,
  saveListingDetails,
};
