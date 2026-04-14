const router = require('express').Router()
const {
  createLead, getMyLeads, updateLeadStatus, getOwnerAnalytics,
} = require('../controllers/lead.controller')
const verifyToken = require('../middleware/verifyToken')
const verifyRole  = require('../middleware/verifyRole')

// Any authenticated user can create a lead
router.post('/listings/:id/leads',  verifyToken, createLead)

// Owner routes
router.get('/owner/leads',          verifyToken, verifyRole('owner', 'admin'), getMyLeads)
router.put('/owner/leads/:id',      verifyToken, verifyRole('owner', 'admin'), updateLeadStatus)
router.get('/owner/analytics',      verifyToken, verifyRole('owner', 'admin'), getOwnerAnalytics)

module.exports = router
