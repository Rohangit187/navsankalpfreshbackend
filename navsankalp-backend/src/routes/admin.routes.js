const router = require("express").Router();
const {
  adminGetListings,
  adminGetListing,
  approveListing,
  featureListing,
  hideListing,
  adminDeleteListing,
  addAdminNotes,
  setListingOffer,
  adminGetUsers,
  adminUpdateUser,
  adminDeleteUser,
  adminGetReviews,
  hideReview,
  adminDeleteReview,
  adminAnalytics,
  adminCreateFreeListing,
  adminUpdatePhotoStatus,
} = require("../controllers/admin.controller");
const { getAdminCategories, updateCategories } = require("../controllers/settings.controller");
const verifyToken = require("../middleware/verifyToken");
const verifyRole  = require("../middleware/verifyRole");
const { upload }  = require("../middleware/upload");

// Every admin route requires token + admin role
router.use(verifyToken, verifyRole("admin"));

// ── Listings ──────────────────────────────────────────────
router.post("/listings/create-free", upload.array("photos", 10), adminCreateFreeListing); // create listing free for any owner
router.get("/listings", adminGetListings); // search by name/city/category
router.get("/listings/:id", adminGetListing); // full listing detail
router.put("/listings/:id/approve", approveListing); // approve or reject
router.put("/listings/:id/feature", featureListing); // feature / unfeature
router.put("/listings/:id/hide", hideListing); // hide / unhide from public
router.put("/listings/:id/notes", addAdminNotes); // add internal admin notes
router.put("/listings/:id/offer", setListingOffer); // set/clear promo offer badge
router.put("/listings/:id/photos", adminUpdatePhotoStatus); // approve or reject a single photo
router.delete("/listings/:id", adminDeleteListing); // soft delete

// ── Offer management ──────────────────────────────────────
router.get("/offers", async (req, res) => {
  try {
    const Listing = require('../models/Listing')
    const docs = await Listing.find({ 'offer.text': { $exists: true, $ne: '' }, isDeleted: false })
      .select('name category subcategory address rating reviewCount photos offer phone isApproved isActive')
      .sort({ 'offer.priority': -1, rating: -1 })
      .limit(100)
    res.json({ offers: docs })
  } catch (err) { res.status(500).json({ error: err.message }) }
})
router.patch("/offers/:id/promote", async (req, res) => {
  try {
    const Listing = require('../models/Listing')
    const { priority } = req.body  // pass priority value directly
    const listing = await Listing.findById(req.params.id)
    if (!listing) return res.status(404).json({ error: 'Not found' })
    listing.offer.priority = priority !== undefined ? Number(priority) : (listing.offer.priority || 0) + 1
    await listing.save()
    res.json({ success: true, priority: listing.offer.priority })
  } catch (err) { res.status(500).json({ error: err.message }) }
})
router.patch("/offers/:id/hide", async (req, res) => {
  try {
    const Listing = require('../models/Listing')
    const listing = await Listing.findById(req.params.id)
    if (!listing) return res.status(404).json({ error: 'Not found' })
    listing.offer.hidden = !listing.offer.hidden
    await listing.save()
    res.json({ success: true, hidden: listing.offer.hidden })
  } catch (err) { res.status(500).json({ error: err.message }) }
})

// ── Users ─────────────────────────────────────────────────
router.get("/users", adminGetUsers); // list + search
router.put("/users/:id", adminUpdateUser); // change role / suspend
router.delete("/users/:id", adminDeleteUser); // soft delete

// ── Reviews ───────────────────────────────────────────────
router.get("/reviews", adminGetReviews); // list + filter reported
router.put("/reviews/:id/hide", hideReview); // hide / unhide review
router.delete("/reviews/:id", adminDeleteReview); // soft delete review

// ── Analytics ─────────────────────────────────────────────
router.get("/analytics", adminAnalytics);

// ── Payments ──────────────────────────────────────────────
router.get("/payments", async (req, res) => {
  try {
    const Payment = require('../models/Payment')
    const { status, page = 1, limit = 30 } = req.query
    const filter = {}
    if (status && status !== 'all') filter.status = status
    const skip = (Number(page) - 1) * Number(limit)
    const [docs, total] = await Promise.all([
      Payment.find(filter)
        .populate('user', 'name email phone')
        .populate('plan', 'name')
        .populate('listing', 'name isApproved')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit))
        .lean(),
      Payment.countDocuments(filter),
    ])
    res.json({ payments: docs, total, page: Number(page), pages: Math.ceil(total / Number(limit)) })
  } catch (err) { res.status(500).json({ error: err.message }) }
})


// ── Category Config ────────────────────────────────────────
router.get("/settings/categories", getAdminCategories);
router.put("/settings/categories", updateCategories);

module.exports = router;
