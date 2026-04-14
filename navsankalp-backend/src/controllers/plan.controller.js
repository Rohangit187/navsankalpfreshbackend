const Plan    = require('../models/Plan')
const Coupon  = require('../models/Coupon')

// ── GET /api/plans — public list of active plans ─────────
const getPlans = async (req, res) => {
  try {
    const plans = await Plan.find({ isActive: true }).sort({ order: 1, createdAt: 1 })
    res.json({ plans })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// ── POST /api/plans — admin create plan ───────────────────
const createPlan = async (req, res) => {
  try {
    const { name, tagline, originalPrice, discountedPrice, validityDays, features, badge, badgeColor, order } = req.body
    if (!name || !originalPrice || !discountedPrice) {
      return res.status(400).json({ error: 'name, originalPrice, discountedPrice are required' })
    }
    const plan = await Plan.create({ name, tagline, originalPrice, discountedPrice, validityDays, features, badge, badgeColor, order })
    res.status(201).json({ plan })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// ── PUT /api/plans/:id — admin update plan ────────────────
const updatePlan = async (req, res) => {
  try {
    const plan = await Plan.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true })
    if (!plan) return res.status(404).json({ error: 'Plan not found' })
    res.json({ plan })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// ── DELETE /api/plans/:id — admin delete (soft via isActive) ─
const deletePlan = async (req, res) => {
  try {
    await Plan.findByIdAndUpdate(req.params.id, { isActive: false })
    res.json({ success: true })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// ── POST /api/plans/validate-coupon — check coupon ────────
const validateCoupon = async (req, res) => {
  try {
    const { code, planId, userId } = req.body
    if (!code) return res.status(400).json({ error: 'Coupon code required' })

    const coupon = await Coupon.findOne({ code: code.toUpperCase(), isActive: true })
    if (!coupon) return res.status(404).json({ error: 'Invalid coupon code' })

    if (coupon.expiresAt && new Date() > coupon.expiresAt) {
      return res.status(400).json({ error: 'Coupon has expired' })
    }
    if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) {
      return res.status(400).json({ error: 'Coupon usage limit reached' })
    }
    if (userId && coupon.perUserLimit) {
      const userUses = coupon.usedBy.filter(id => String(id) === String(userId)).length
      if (userUses >= coupon.perUserLimit) {
        return res.status(400).json({ error: 'You have already used this coupon' })
      }
    }

    // Calculate discount
    let discount = 0
    if (planId) {
      const plan = await Plan.findById(planId)
      if (plan) {
        const base = plan.discountedPrice
        if (base < (coupon.minOrderAmount || 0)) {
          return res.status(400).json({ error: `Minimum order ₹${coupon.minOrderAmount} required` })
        }
        discount = coupon.discountType === 'percent'
          ? Math.min(Math.round(base * coupon.discountValue / 100), coupon.maxDiscount || Infinity)
          : coupon.discountValue
        discount = Math.min(discount, base) // can't discount more than price
      }
    }

    res.json({
      valid: true,
      coupon: {
        code:          coupon.code,
        description:   coupon.description,
        discountType:  coupon.discountType,
        discountValue: coupon.discountValue,
      },
      discount,
    })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

// ── Admin Coupon CRUD ─────────────────────────────────────

const getCoupons = async (req, res) => {
  try {
    const coupons = await Coupon.find().sort({ createdAt: -1 })
    res.json({ coupons })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

const createCoupon = async (req, res) => {
  try {
    const coupon = await Coupon.create(req.body)
    res.status(201).json({ coupon })
  } catch (err) {
    res.status(err.code === 11000 ? 400 : 500).json({ error: err.code === 11000 ? 'Coupon code already exists' : err.message })
  }
}

const updateCoupon = async (req, res) => {
  try {
    const coupon = await Coupon.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true })
    if (!coupon) return res.status(404).json({ error: 'Not found' })
    res.json({ coupon })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

const deleteCoupon = async (req, res) => {
  try {
    await Coupon.findByIdAndDelete(req.params.id)
    res.json({ success: true })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
}

module.exports = { getPlans, createPlan, updatePlan, deletePlan, validateCoupon, getCoupons, createCoupon, updateCoupon, deleteCoupon }
