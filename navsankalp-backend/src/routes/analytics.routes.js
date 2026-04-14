const router = require('express').Router()
const { trackSearch, trackClick, getOverview, getUserIntent } = require('../controllers/analytics.controller')
const verifyToken = require('../middleware/verifyToken')
const verifyTokenOptional = require('../middleware/verifyTokenOptional')
const verifyRole = require('../middleware/verifyRole')

// Public (with optional auth to capture userId)
router.post('/search', verifyTokenOptional, trackSearch)
router.post('/click',  verifyTokenOptional, trackClick)

// Admin only
router.get('/overview',      verifyToken, verifyRole('admin'), getOverview)
router.get('/user/:id',      verifyToken, verifyRole('admin'), getUserIntent)

module.exports = router
