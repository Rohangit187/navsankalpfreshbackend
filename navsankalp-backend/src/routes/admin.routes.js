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
} = require("../controllers/admin.controller");
const { getAdminCategories, updateCategories } = require("../controllers/settings.controller");
const verifyToken = require("../middleware/verifyToken");
const verifyRole = require("../middleware/verifyRole");

// Every admin route requires token + admin role
router.use(verifyToken, verifyRole("admin"));

// ── Listings ──────────────────────────────────────────────
router.get("/listings", adminGetListings); // search by name/city/category
router.get("/listings/:id", adminGetListing); // full listing detail
router.put("/listings/:id/approve", approveListing); // approve or reject
router.put("/listings/:id/feature", featureListing); // feature / unfeature
router.put("/listings/:id/hide", hideListing); // hide / unhide from public
router.put("/listings/:id/notes", addAdminNotes); // add internal admin notes
router.put("/listings/:id/offer", setListingOffer); // set/clear promo offer badge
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

// ── Featured toggle ───────────────────────────────────────
router.put('/listings/:id/feature', async (req, res) => {
  try {
    const Listing = require('../models/Listing')
    const { featured } = req.body
    const listing = await Listing.findByIdAndUpdate(
      req.params.id,
      { featured: featured ?? true },
      { new: true }
    )
    if (!listing) return res.status(404).json({ error: 'Not found' })
    res.json({ success: true, featured: listing.featured })
  } catch (err) { res.status(500).json({ error: err.message }) }
})

// ── Category Config ────────────────────────────────────────
router.get("/settings/categories", getAdminCategories);
router.put("/settings/categories", updateCategories);

module.exports = router;
