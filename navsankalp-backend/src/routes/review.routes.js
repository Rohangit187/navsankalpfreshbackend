const router = require('express').Router()
const {
  getReviews, createReview, replyToReview, reportReview, deleteReview,
} = require('../controllers/review.controller')
const verifyToken = require('../middleware/verifyToken')
const verifyRole  = require('../middleware/verifyRole')
const { upload }  = require('../middleware/upload')

// Public
router.get('/listings/:id/reviews', getReviews)

// Authenticated
router.post('/listings/:id/reviews', verifyToken, upload.array('photos', 3), createReview)
router.post('/reviews/:id/report',   verifyToken, reportReview)
router.delete('/reviews/:id',        verifyToken, deleteReview)

// Owner / Admin reply
router.put('/reviews/:id/reply', verifyToken, verifyRole('owner', 'admin'), replyToReview)

module.exports = router
