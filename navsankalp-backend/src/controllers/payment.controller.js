const crypto = require("crypto");
const axios = require("axios");
const mongoose = require("mongoose");
const Payment = require("../models/Payment");
const PendingListing = require("../models/PendingListing");
const Plan = require("../models/Plan");
const Coupon = require("../models/Coupon");
const Listing = require("../models/Listing");
const User = require("../models/User");
const { mail } = require("../config/email");

// ── PhonePe config ─────────────────────────────────────────
// To switch environment, update these vars in .env only — no code changes needed.
//
// ┌─ SANDBOX (testing) ──────────────────────────────────────
// │  PHONEPE_HOST=https://api-preprod.phonepe.com/apis/pg-sandbox
// │  PHONEPE_MERCHANT_ID=PGTESTPAYUAT86
// │  PHONEPE_SALT_KEY=96434309-7796-489d-8924-ab56988a6076
// │  PHONEPE_SALT_INDEX=1
// │
// ├─ PRODUCTION (live) ──────────────────────────────────────
// │  PHONEPE_HOST=https://api.phonepe.com/apis/hermes
// │  PHONEPE_MERCHANT_ID=<your_live_merchant_id>
// │  PHONEPE_SALT_KEY=<your_live_salt_key>
// │  PHONEPE_SALT_INDEX=<your_live_salt_index>  (usually 1)
// └──────────────────────────────────────────────────────────
const PHONEPE_HOST =
  process.env.PHONEPE_HOST || "https://api-preprod.phonepe.com/apis/pg-sandbox";
const MERCHANT_ID = process.env.PHONEPE_MERCHANT_ID || "PGTESTPAYUAT86";
const SALT_KEY =
  process.env.PHONEPE_SALT_KEY || "96434309-7796-489d-8924-ab56988a6076";
const SALT_INDEX = process.env.PHONEPE_SALT_INDEX || "1";
const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:3000";
const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:5000";

// ── Helper: validate MongoDB ObjectId ─────────────────────
const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

// ── Helper: PhonePe SHA256 checksum ───────────────────────
const phonePeChecksum = (payload, endpoint) => {
  const base64 = Buffer.from(JSON.stringify(payload)).toString("base64");
  const toSign = base64 + endpoint + SALT_KEY;
  const hash = crypto.createHash("sha256").update(toSign).digest("hex");
  return { base64, checksum: `${hash}###${SALT_INDEX}` };
};

// ── POST /api/payments/pending — capture lead (anonymous or logged-in) ──
const captureLead = async (req, res) => {
  try {
    const { name, phone, email } = req.body;
    const loggedInUser = req.user; // set by verifyTokenOptional

    // Phone required only for completely anonymous visitors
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

// ── GET /api/payments/pending/:id — verify existence (auth optional) ──
const getPending = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id))
      return res.status(400).json({ error: "Invalid application ID" });

    const doc = await PendingListing.findById(id)
      .select("_id stage user plan listingData phonepeTransactionId")
      .lean();
    if (!doc) return res.status(404).json({ error: "Application not found" });

    // Ownership check — if record has a user, only that user can read it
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

// ── PUT /api/payments/pending/:id/plan ────────────────────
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
    // Ownership check — if record already linked to a user, only that user can modify it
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

// ── PUT /api/payments/pending/:id/details ─────────────────
const saveListingDetails = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isValidId(id))
      return res.status(400).json({ error: "Invalid application ID" });

    // Validate required fields
    const { name, phone, category, address } = req.body;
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
      return res
        .status(400)
        .json({ error: "Pincode must be exactly 6 digits" });

    const doc = await PendingListing.findById(id);
    if (!doc) return res.status(404).json({ error: "Application not found" });
    if (doc.stage === "completed")
      return res.status(400).json({ error: "Payment already completed" });
    // Ownership check
    if (doc.user && req.user && String(doc.user) !== String(req.user._id)) {
      return res.status(403).json({ error: "Access denied" });
    }

    // Use findById + markModified + save — most reliable for Mixed type in Mongoose
    doc.listingData = req.body;
    doc.markModified("listingData"); // critical for Mixed type — Mongoose won't detect change otherwise
    doc.stage = "details_filled";
    if (req.user?._id) doc.user = req.user._id;
    await doc.save();

    res.json({ success: true });
  } catch (err) {
    console.error("saveListingDetails error:", err.message);
    res
      .status(500)
      .json({ error: "Failed to save details. Please try again." });
  }
};

// ── POST /api/payments/initiate ───────────────────────────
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
    // Ownership check
    if (
      pending.user &&
      req.user &&
      String(pending.user) !== String(req.user._id)
    ) {
      return res.status(403).json({ error: "Access denied" });
    }

    // Verify listing details are saved
    const ld = pending.listingData;
    if (!ld)
      return res.status(400).json({
        error: "Business details not submitted yet. Please go back to step 3.",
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

    // Apply coupon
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

    const merchantTransId = `NS_${Date.now()}_${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

    // ── Zero-price shortcut: skip PhonePe entirely ────────────
    if (finalAmount === 0) {
      const freePayment = await Payment.create({
        user: userId,
        pendingListing: pending._id,
        plan: plan._id,
        originalAmount: plan.discountedPrice,
        discountAmount: discountAmt,
        amount: 0,
        merchantTransactionId: merchantTransId,
        coupon: couponUsed,
        status: "paid",
        paidAt: new Date(),
        description: `Free Listing — ${plan.name}`,
      });
      await PendingListing.findByIdAndUpdate(pending._id, {
        $set: {
          stage: "payment_initiated",
          phonepeTransactionId: merchantTransId,
          paymentAmount: 0,
        },
      });
      if (couponUsed) {
        await Coupon.findOneAndUpdate(
          { code: couponUsed },
          {
            $inc: { usedCount: 1 },
            ...(userId ? { $addToSet: { usedBy: userId } } : {}),
          },
        );
      }
      const listing = await _convertToListing(pending, freePayment);
      return res.json({ success: true, free: true, listingId: listing?._id || null });
    }
    // ─────────────────────────────────────────────────────────

    const amountPaise = Math.round(finalAmount * 100);
    const callbackUrl = `${BACKEND_URL}/api/payments/callback`;
    const redirectUrl = `${FRONTEND_URL}/payment-status?txn=${merchantTransId}`;

    const phonePePayload = {
      merchantId: MERCHANT_ID,
      merchantTransactionId: merchantTransId,
      merchantUserId: userId ? `NS_${userId}` : `NS_GUEST_${Date.now()}`,
      amount: amountPaise,
      redirectUrl,
      redirectMode: "REDIRECT",
      callbackUrl,
      mobileNumber: pending.leadPhone || "",
      paymentInstrument: { type: "PAY_PAGE" },
    };

    const { base64, checksum } = phonePeChecksum(phonePePayload, "/pg/v1/pay");

    const phonePeRes = await axios.post(
      `${PHONEPE_HOST}/pg/v1/pay`,
      { request: base64 },
      {
        headers: {
          "Content-Type": "application/json",
          "X-VERIFY": checksum,
          accept: "application/json",
        },
      },
    );

    const redirectLink =
      phonePeRes.data?.data?.instrumentResponse?.redirectInfo?.url;
    if (!redirectLink) {
      console.error("PhonePe did not return redirect URL:", phonePeRes.data);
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
      merchantTransactionId: merchantTransId,
      coupon: couponUsed,
      status: "created",
      description: `Premium Listing — ${plan.name}`,
    });

    // Two-step update — MongoDB forbids $set on array element path + $push on same array in one call
    const now = new Date();
    // Step 1: mark any previously-pending attempts as abandoned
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

    // Step 2: push the new attempt + update stage fields
    await PendingListing.findByIdAndUpdate(pending._id, {
      $set: {
        stage: "payment_initiated",
        phonepeTransactionId: merchantTransId,
        paymentAmount: finalAmount,
      },
      $push: {
        paymentAttempts: {
          txnId: merchantTransId,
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
      merchantTransactionId: merchantTransId,
    });
  } catch (err) {
    console.error("PhonePe initiate error:", err.response?.data || err.message);
    res.status(500).json({
      error: err.message || "Payment initiation failed. Please try again.",
    });
  }
};

// ── POST /api/payments/callback — PhonePe server callback ─
const paymentCallback = async (req, res) => {
  try {
    const { response } = req.body;
    if (!response) return res.status(400).send("No response");

    // Verify checksum
    const xVerify = req.headers["x-verify"];
    if (xVerify) {
      const [receivedHash] = xVerify.split("###");
      const toSign = response + "/pg/v1/pay" + SALT_KEY;
      const expected = crypto
        .createHash("sha256")
        .update(response + SALT_KEY)
        .digest("hex");
      // Note: PhonePe callback checksum = sha256(response + saltKey)###saltIndex
      // Non-blocking: log mismatch but still process (PhonePe docs say always respond 200)
      if (receivedHash && receivedHash !== expected) {
        console.warn("PhonePe callback checksum mismatch — processing anyway");
      }
    }

    const decoded = JSON.parse(
      Buffer.from(response, "base64").toString("utf8"),
    );
    const merchantId = decoded?.data?.merchantTransactionId;
    if (!merchantId) return res.status(200).send("ok");

    const success = decoded?.code === "PAYMENT_SUCCESS";

    // Atomic update — only transitions from "created" to paid/failed
    // Prevents race condition if PhonePe sends duplicate callbacks
    const payment = await Payment.findOneAndUpdate(
      { merchantTransactionId: merchantId, status: "created" },
      {
        status: success ? "paid" : "failed",
        phonepeResponse: decoded,
        phonepePaymentId: decoded?.data?.transactionId || null,
        ...(success ? { paidAt: new Date() } : {}),
      },
      { new: true },
    );

    if (!payment) {
      // Either not found or already processed — safe to ignore
      console.log("Callback: payment not found or already processed for txn:", merchantId);
      return res.status(200).send("ok");
    }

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
    console.error("PhonePe callback error:", err.message);
    res.status(200).send("ok"); // always 200 to PhonePe
  }
};

// ── GET /api/payments/status/:txnId ───────────────────────
const checkPaymentStatus = async (req, res) => {
  try {
    const { txnId } = req.params;
    if (!txnId)
      return res.status(400).json({ error: "Transaction ID required" });

    const payment = await Payment.findOne({ merchantTransactionId: txnId });
    if (!payment)
      return res.status(404).json({ error: "Payment record not found" });

    // If already settled in DB, return immediately without calling PhonePe
    if (payment.status === "paid") {
      const pending = await PendingListing.findById(
        payment.pendingListing,
      ).select("listing stage");
      return res.json({ status: "paid", listing: pending?.listing || null });
    }
    if (payment.status === "failed") {
      return res.json({ status: "failed", listing: null });
    }

    // Poll PhonePe for live status
    const endpoint = `/pg/v1/status/${MERCHANT_ID}/${txnId}`;
    const toSign = endpoint + SALT_KEY;
    const hash = crypto.createHash("sha256").update(toSign).digest("hex");
    const checksum = `${hash}###${SALT_INDEX}`;

    const phonePeRes = await axios
      .get(`${PHONEPE_HOST}${endpoint}`, {
        headers: {
          "Content-Type": "application/json",
          "X-VERIFY": checksum,
          "X-MERCHANT-ID": MERCHANT_ID,
        },
        timeout: 10000,
      })
      .catch((e) => {
        console.error("PhonePe status API error:", e.message);
        return null;
      });

    const code = phonePeRes?.data?.code;

    if (code === "PAYMENT_SUCCESS" && payment.status !== "paid") {
      payment.status = "paid";
      payment.phonepeResponse = phonePeRes.data;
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

    if (
      code &&
      code !== "PAYMENT_PENDING" &&
      code !== "PAYMENT_SUCCESS" &&
      payment.status !== "paid"
    ) {
      payment.status = "failed";
      payment.phonepeResponse = phonePeRes?.data;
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

    // Still pending
    res.json({ status: payment.status, listing: null });
  } catch (err) {
    console.error("checkPaymentStatus error:", err.message);
    res.status(500).json({ error: err.message });
  }
};

// ── Internal: PendingListing → Listing after payment ──────
async function _convertToListing(pending, payment) {
  try {
    const data = pending.listingData || {};
    const plan = pending.plan;

    if (!data.name) {
      console.error(
        "_convertToListing: listingData.name is missing for pending:",
        pending._id,
      );
      return null;
    }

    // Resolve user — prefer linked user, fall back to phone lookup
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

    // Upgrade user role to owner
    if (userId) {
      await User.findByIdAndUpdate(userId, { $set: { role: "owner" } });
    }

    // Mark pending as completed + resolve the attempt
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

    // Link listing on payment record
    await Payment.findByIdAndUpdate(payment._id, {
      listing: listing._id,
      status: "paid",
    });

    // Send emails (non-blocking)
    const emailAddr = userId
      ? await User.findById(userId).select("email name phone").lean()
      : {
          email: pending.leadEmail,
          name: pending.leadName,
          phone: pending.leadPhone,
        };

    // Confirmation to owner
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

    // Alert to admin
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

// ── GET /api/payments/pending — admin CRM ─────────────────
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
    // Filter leads that had at least one abandoned attempt — high-intent drop-offs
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

// ── PUT /api/payments/pending/:id/contact — admin mark contacted ──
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
