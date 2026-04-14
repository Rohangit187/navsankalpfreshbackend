const router = require('express').Router()
const {
  getPlans, createPlan, updatePlan, deletePlan,
  validateCoupon,
  getCoupons, createCoupon, updateCoupon, deleteCoupon,
} = require('../controllers/plan.controller')
const verifyToken = require('../middleware/verifyToken')
const verifyRole  = require('../middleware/verifyRole')

// ── Public ────────────────────────────────────────────────
router.get('/',                   getPlans)
router.post('/validate-coupon',   validateCoupon) // anyone can validate a coupon

// ── Admin only ────────────────────────────────────────────
router.post('/',      verifyToken, verifyRole('admin'), createPlan)
router.put('/:id',   verifyToken, verifyRole('admin'), updatePlan)
router.delete('/:id', verifyToken, verifyRole('admin'), deletePlan)

router.get('/coupons',      verifyToken, verifyRole('admin'), getCoupons)
router.post('/coupons',     verifyToken, verifyRole('admin'), createCoupon)
router.put('/coupons/:id',  verifyToken, verifyRole('admin'), updateCoupon)
router.delete('/coupons/:id', verifyToken, verifyRole('admin'), deleteCoupon)

module.exports = router
