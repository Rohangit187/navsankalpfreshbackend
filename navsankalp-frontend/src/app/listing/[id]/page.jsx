"use client";
import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import api from "@/lib/api";
import BookingModal from "@/components/booking/BookingModal";
import LoginModal from "@/components/auth/LoginModal";
import toast from "react-hot-toast";
import styles from "./page.module.css";
import Loader from "@/components/ui/Loader";
import CalIcon from "@/components/ui/CalIcon";

const COLORS = ["#1B3A6B", "#0F6E56", "#7C3AED", "#C026D3", "#E8763A"];

function getNavigationUrl(lat, lng) {
  const ua = navigator.userAgent;
  if (/iPad|iPhone|iPod/.test(ua) && !window.MSStream)
    return `maps://maps.apple.com/?daddr=${lat},${lng}&dirflg=d`;
  if (/Android/.test(ua))
    return `geo:${lat},${lng}?q=${lat},${lng}`;
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}
const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const DAY_LABELS = { sun: "Sun", mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu", fri: "Fri", sat: "Sat" };

function getOpenStatus(hours) {
  if (!hours) return null;
  const today = DAYS[new Date().getDay()];
  const h = hours[today];
  if (!h) return null;
  if (h.closed) return false;
  if (!h.open || !h.close) return null;
  const cur = new Date().getHours() * 60 + new Date().getMinutes();
  const [oh, om] = h.open.split(":").map(Number);
  const [ch, cm] = h.close.split(":").map(Number);
  return cur >= oh * 60 + om && cur < ch * 60 + cm;
}

function maskPhone(phone) {
  if (!phone) return "Call Now";
  const digits = phone.replace(/\D/g, "");
  const last10 = digits.slice(-10);
  if (last10.length < 6) return phone;
  return last10.slice(0, 5) + " *****";
}

const SORT_OPTIONS = [
  { key: "newest",  label: "Newest" },
  { key: "highest", label: "Highest Rated" },
  { key: "lowest",  label: "Lowest Rated" },
];

export default function ListingDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const { user, savedIds, toggleSave } = useAuth();

  const [listing, setListing]         = useState(null);
  const [reviews, setReviews]         = useState([]);
  const [loading, setLoading]         = useState(true);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [error, setError]             = useState(null);
  const [showBook, setShowBook]       = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [coordsCopied, setCoordsCopied] = useState(false);
  const [reviewSort, setReviewSort]   = useState("newest");
  const [reportedReviews, setReportedReviews] = useState(new Set());
  const [showLoginPrompt, setShowLoginPrompt] = useState(false);
  const [loginReason, setLoginReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const isSaved = savedIds?.has(String(id));

  // Gallery lightbox
  const [galleryOpen, setGalleryOpen]   = useState(false);
  const [galleryIndex, setGalleryIndex] = useState(0);

  const openGallery = (idx) => { setGalleryIndex(idx); setGalleryOpen(true); };
  const closeGallery = () => setGalleryOpen(false);
  const galleryPrev = () => setGalleryIndex(i => (i - 1 + (listing?.photos?.length || 1)) % (listing?.photos?.length || 1));
  const galleryNext = () => setGalleryIndex(i => (i + 1) % (listing?.photos?.length || 1));

  // Keyboard navigation for gallery
  useEffect(() => {
    if (!galleryOpen) return;
    const onKey = (e) => {
      if (e.key === "Escape")     closeGallery();
      if (e.key === "ArrowRight") galleryNext();
      if (e.key === "ArrowLeft")  galleryPrev();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [galleryOpen, listing?.photos?.length]);

  // Quote modal
  const [showQuote, setShowQuote]   = useState(false);
  const [quoteForm, setQuoteForm]   = useState({ name: "", phone: "", message: "" });
  const [quoteSending, setQuoteSending] = useState(false);

  // Review form
  const [reviewRating, setReviewRating]   = useState(0);
  const [reviewText, setReviewText]       = useState("");
  const [reviewSending, setReviewSending] = useState(false);
  const [showReviewForm, setShowReviewForm] = useState(false);

  // Owner reply
  const [replyingTo, setReplyingTo]   = useState(null);   // review _id
  const [replyText, setReplyText]     = useState("");
  const [replySending, setReplySending] = useState(false);

  const handleReply = async (reviewId) => {
    if (!replyText.trim()) return;
    setReplySending(true);
    try {
      await api.put(`/reviews/${reviewId}/reply`, { text: replyText.trim() });
      setReviews((prev) => prev.map((r) =>
        r._id === reviewId
          ? { ...r, ownerReply: { text: replyText.trim(), repliedAt: new Date() } }
          : r
      ));
      setReplyingTo(null);
      setReplyText("");
      toast.success("Reply posted.");
    } catch {
      toast.error("Failed to post reply.");
    } finally {
      setReplySending(false);
    }
  };

  const isOwner = !!(user && listing && (
    String(user._id) === String(listing.owner?._id || listing.owner)
  ));

  // Gate contact actions — show login prompt if not logged in
  const gateAction = useCallback((reason, fn) => {
    if (!user) {
      setLoginReason(reason);
      setShowLoginPrompt(true);
      return;
    }
    fn();
  }, [user]);

  // Fetch listing — falls back to owner endpoint for pending listings
  useEffect(() => {
    if (!id) return;
    const fetchListing = async () => {
      setLoading(true);
      setError(null);
      try {
        const lData = await api.get(`/listings/${id}`);
        setListing(lData);
        setIsPending(false);
      } catch (err) {
        // Try owner endpoint (works even if listing is pending/not approved)
        try {
          const ownerData = await api.get(`/listings/owner/listings/${id}`);
          setListing(ownerData);
          setIsPending(true);
        } catch {
          setError(err.message || "Listing not found");
        }
      } finally {
        setLoading(false);
      }
    };
    fetchListing();
  }, [id]);

  // Fetch reviews — re-runs when sort changes
  const fetchReviews = useCallback(async () => {
    if (!id) return;
    setReviewsLoading(true);
    try {
      const rData = await api.get(`/listings/${id}/reviews`, {
        params: { sort: reviewSort, limit: 50 },
      });
      const loaded = rData.reviews || [];
      setReviews(loaded);
      // Mark reviews already reported by this user so button shows disabled on load
      if (user) {
        const uid = String(user._id);
        setReportedReviews(new Set(
          loaded
            .filter(r => r.reportedBy?.some(id => String(id) === uid))
            .map(r => r._id)
        ));
      }
    } catch (_) {}
    setReviewsLoading(false);
  }, [id, reviewSort, user]);

  useEffect(() => { fetchReviews(); }, [fetchReviews]);

  const handleShare = async () => {
    const url = window.location.href;
    const title = listing?.name || "Business on Navsankalp";
    if (navigator.share) {
      try { await navigator.share({ title, url }); } catch (_) {}
    } else {
      await navigator.clipboard.writeText(url);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2000);
    }
  };

  const handleSendQuote = async (e) => {
    e.preventDefault();
    if (!quoteForm.name.trim() || !quoteForm.phone.trim()) {
      toast.error("Name and phone are required"); return;
    }
    setQuoteSending(true);
    try {
      await api.post(`/listings/${id}/leads`, {
        type: "quote",
        contactName: quoteForm.name,
        contactPhone: quoteForm.phone,
        message: quoteForm.message,
      });
      toast.success("Quote request sent! The business will contact you.");
      setShowQuote(false);
      setQuoteForm({ name: "", phone: "", message: "" });
    } catch (err) {
      toast.error(err.message || "Failed to send quote");
    } finally {
      setQuoteSending(false);
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (reviewRating === 0) { toast.error("Please select a rating"); return; }
    setReviewSending(true);
    try {
      const res = await api.post(`/listings/${id}/reviews`, {
        rating: reviewRating,
        text: reviewText,
      });
      toast.success("Review submitted! It will appear after moderation.");
      setReviews((prev) => [res.review, ...prev]);
      setListing((prev) => ({ ...prev, reviewCount: (prev.reviewCount || 0) + 1 }));
      setReviewRating(0);
      setReviewText("");
      setShowReviewForm(false);
    } catch (err) {
      toast.error(err.message || "Failed to submit review");
    } finally {
      setReviewSending(false);
    }
  };

  const handleReport = async (reviewId) => {
    try {
      await api.post(`/reviews/${reviewId}/report`);
      setReportedReviews((prev) => new Set([...prev, reviewId]));
      toast.success("Review reported. We'll look into it.");
    } catch (err) {
      toast.error(err.message || "Failed to report review");
    }
  };

  if (loading)
    return (
      <div className={styles.loadWrap}>
        {[1, 2, 3].map((i) => <div key={i} className={styles.skel} />)}
      </div>
    );

  if (error || !listing)
    return (
      <div style={{ padding: 60, textAlign: "center" }}>
        <div style={{ fontSize: 48, marginBottom: 12 }}>😕</div>
        <p style={{ fontWeight: 700, color: "var(--navy)", marginBottom: 8 }}>Listing not found</p>
        <p style={{ fontSize: 13, color: "var(--muted)", marginBottom: 16 }}>{error}</p>
        <Link href="/search" style={{ color: "var(--orange)", fontWeight: 700 }}>← Back to search</Link>
      </div>
    );

  const initial    = listing.name?.charAt(0).toUpperCase();
  const col        = COLORS[listing.name?.charCodeAt(0) % COLORS.length];
  const mainPhoto  = listing.photos?.[0]?.url;
  const openStatus = getOpenStatus(listing.hours);

  // Masked display values (Tasks 5)
  const displayPhone   = user ? (listing.phone || "Call Now") : maskPhone(listing.phone);
  const fullAddress    = [listing.address?.line1, listing.address?.line2, listing.address?.city, listing.address?.pincode].filter(Boolean).join(", ");
  const displayAddress = user ? fullAddress : `${listing.address?.city || "Jaipur"} · 🔒 Login to view full address`;

  return (
    <div className={styles.page}>
      {/* Pending approval banner — visible only to the owner */}
      {isPending && isOwner && (
        <div className={styles.pendingBanner}>
          <span>⏳ Your listing is <strong>pending approval</strong>. Only you can see this page until it's approved.</span>
          <button className={styles.pendingEditBtn} onClick={() => router.push(`/list-your-business?edit=${listing._id}`)}>
            Edit Listing
          </button>
        </div>
      )}

      {/* Breadcrumb */}
      <div className={styles.breadcrumb}>
        <Link href="/">Home</Link> ›
        <Link href={`/search?category=${listing.category}`}> {listing.category?.replace(/-/g, " ")}</Link> ›
        <span> {listing.name}</span>
      </div>

      {/* Photos — click any to open gallery */}
      <div className={styles.photos}>
        <div
          className={`${styles.mainPhoto} ${mainPhoto ? styles.photoClickable : ""}`}
          style={{ background: mainPhoto ? "#f0f0f0" : `linear-gradient(135deg,${col},${col}99)` }}
          onClick={() => mainPhoto && openGallery(0)}
        >
          {mainPhoto
            ? <img src={mainPhoto} alt={listing.name} loading="eager" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            : <span className={styles.photoInitial}>{initial}</span>
          }
          {listing.photos?.length > 3 && (
            <button className={styles.viewAllBtn} onClick={(e) => { e.stopPropagation(); openGallery(0); }}>
              📷 View all {listing.photos.length} photos
            </button>
          )}
        </div>
        <div className={styles.sidePhotos}>
          {[1, 2].map((i) => (
            <div
              key={i}
              className={`${styles.sidePhoto} ${listing.photos?.[i]?.url ? styles.photoClickable : ""}`}
              style={{ background: listing.photos?.[i]?.url ? "#f0f0f0" : `linear-gradient(135deg,${COLORS[(i + 1) % COLORS.length]},${COLORS[(i + 2) % COLORS.length]}99)` }}
              onClick={() => listing.photos?.[i]?.url && openGallery(i)}
            >
              {listing.photos?.[i]?.url && (
                <img src={listing.photos[i].url} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              )}
              {/* Show "+N more" overlay on last visible photo when there are extras */}
              {i === 2 && listing.photos?.length > 3 && (
                <div className={styles.moreOverlay} onClick={(e) => { e.stopPropagation(); openGallery(2); }}>
                  +{listing.photos.length - 3} more
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Fullscreen gallery lightbox */}
      {galleryOpen && listing.photos?.length > 0 && (
        <div className={styles.lightbox} onClick={closeGallery}>
          <button className={styles.lightboxClose} onClick={closeGallery}>✕</button>
          <button className={styles.lightboxPrev} onClick={(e) => { e.stopPropagation(); galleryPrev(); }}>‹</button>
          <div className={styles.lightboxImgWrap} onClick={e => e.stopPropagation()}>
            <img
              src={listing.photos[galleryIndex]?.url}
              alt={`Photo ${galleryIndex + 1}`}
              className={styles.lightboxImg}
            />
          </div>
          <button className={styles.lightboxNext} onClick={(e) => { e.stopPropagation(); galleryNext(); }}>›</button>
          <div className={styles.lightboxCounter}>{galleryIndex + 1} / {listing.photos.length}</div>
          {/* Thumbnail strip */}
          <div className={styles.lightboxThumbs} onClick={e => e.stopPropagation()}>
            {listing.photos.map((p, i) => (
              <img
                key={i}
                src={p.url}
                alt=""
                className={`${styles.lightboxThumb} ${i === galleryIndex ? styles.lightboxThumbActive : ""}`}
                onClick={() => setGalleryIndex(i)}
              />
            ))}
          </div>
        </div>
      )}

      <div className={styles.grid}>
        <div>
          {/* Main info card */}
          <div className={styles.card}>
            <div className={styles.topRow}>
              <div>
                <h1 className={styles.name}>{listing.name}</h1>
                <p className={styles.sub}>
                  {listing.subcategory || listing.category?.replace(/-/g, " ")}
                  {listing.address?.city && ` · ${listing.address.city}`}
                </p>
              </div>
              <div className={styles.topBadges}>
                {listing.isApproved && (
                  <span style={{ display:'inline-flex', alignItems:'center', gap:4, background:'linear-gradient(135deg,#E8763A,#f97316)', color:'white', fontSize:10, fontWeight:800, padding:'3px 9px 3px 6px', borderRadius:20, boxShadow:'0 1px 4px rgba(232,118,58,.35)', letterSpacing:'.02em' }}>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
                      <path d="M12 2L4 5v6c0 5.25 3.5 10.15 8 11.35C16.5 21.15 20 16.25 20 11V5l-8-3z" fill="currentColor" opacity="0.9"/>
                      <path d="M9 12l2 2 4-4" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                    </svg>
                    Nav Verified
                  </span>
                )}
                {listing.verified && !listing.isApproved && <span className="badge badge-green">✓ Verified</span>}
                {openStatus === true  && <span className="badge badge-green">Open Now</span>}
                {openStatus === false && <span className="badge badge-gray">Closed</span>}
              </div>
            </div>

            {listing.reviewCount > 0 && (
              <div className={styles.ratingRow}>
                <div className={styles.ratingBadge}>★ {listing.rating?.toFixed(1)}</div>
                <span className={styles.reviewCount}>{listing.reviewCount} reviews</span>
              </div>
            )}

            {listing.offer?.text && (
              <div className={styles.offerBanner}>🏷 {listing.offer.text}</div>
            )}

            <div className={styles.actionBtns}>
              <button
                className={styles.btnCall}
                onClick={() => gateAction("Login to view the full phone number and call this business", () => {
                  window.open(`tel:${listing.phone}`);
                  api.post(`/listings/${id}/track`, { event: "call" }).catch(() => {});
                })}
              >
                📞 {displayPhone}
              </button>
              {listing.bookingEnabled && (
                <button
                  className={styles.btnBook}
                  onClick={() => gateAction("Login to book an appointment with this business", () => setShowBook(true))}
                >
                  <CalIcon size={13} style={{ marginRight: 5 }} /> Book Appointment
                </button>
              )}
              <button
                className={styles.btnWA}
                onClick={() => gateAction("Login to WhatsApp this business", () => {
                  const num = listing.whatsapp || listing.phone;
                  if (num) {
                    window.open(`https://wa.me/91${num.replace(/\D/g, "")}`);
                    api.post(`/listings/${id}/track`, { event: "whatsapp" }).catch(() => {});
                  }
                })}
              >
                💬 WhatsApp
              </button>
              <button
                className={styles.btnQuote}
                onClick={() => gateAction("Login to send a free quote request", () => setShowQuote(true))}
              >
                📋 Get Quote
              </button>
              <button className={styles.btnShare} onClick={handleShare}>
                {shareCopied ? "✅ Copied!" : "🔗 Share"}
              </button>
              <button
                className={`${styles.btnSave} ${isSaved ? styles.btnSaved : ""}`}
                disabled={saving}
                onClick={() => gateAction("Login to save this business", async () => {
                  setSaving(true)
                  await toggleSave(id)
                  setSaving(false)
                })}
              >
                {saving ? "..." : isSaved ? "🔖 Saved" : "🔖 Save"}
              </button>
            </div>

            <div className={styles.infoList}>
              {listing.address && (
                <div className={styles.infoRow}>
                  <div className={styles.infoIcon}>📍</div>
                  <div>
                    <div className={styles.infoLabel}>Address</div>
                    <div className={styles.infoVal} style={!user ? { color: "var(--muted)", fontStyle: "italic" } : {}}>
                      {displayAddress}
                    </div>
                  </div>
                </div>
              )}

              {(listing.location?.coordinates?.length === 2 || listing.googleMapLink) && (() => {
                const hasCoords = listing.location?.coordinates?.length === 2;
                const lat = hasCoords ? listing.location.coordinates[1] : null;
                const lng = hasCoords ? listing.location.coordinates[0] : null;
                // Use GMB link for directions if available, else fall back to coordinate-based nav
                const directionsHref = listing.googleMapLink || (hasCoords ? getNavigationUrl(lat, lng) : null);
                return (
                  <div className={styles.infoRow}>
                    <div className={styles.infoIcon}>📍</div>
                    <div style={{ flex: 1 }}>
                      <div className={styles.infoLabel}>Navigate</div>
                      {user ? (
                        <div style={{ display: "flex", gap: 8, marginTop: 6, flexWrap: "wrap" }}>
                          {/* Single "Get Directions" — GMB link if available, GPS coords as fallback */}
                          {directionsHref && (
                            <a
                              href={directionsHref}
                              target="_blank"
                              rel="noreferrer"
                              style={{
                                display: "inline-flex", alignItems: "center", gap: 6,
                                background: "var(--orange)", color: "#fff",
                                fontSize: 11, fontWeight: 700, padding: "5px 11px",
                                borderRadius: 7, textDecoration: "none",
                                boxShadow: "0 1px 4px rgba(232,118,58,.3)"
                              }}
                            >
                              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polygon points="3 11 22 2 13 21 11 13 3 11"/></svg>
                              Get Directions
                            </a>
                          )}
                          {/* Copy coords */}
                          {hasCoords && (
                            <button
                              onClick={() => {
                                const text = `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
                                navigator.clipboard.writeText(text);
                                setCoordsCopied(true);
                                setTimeout(() => setCoordsCopied(false), 2000);
                              }}
                              style={{
                                display: "inline-flex", alignItems: "center", gap: 5,
                                fontSize: 11, fontWeight: 600, padding: "5px 11px",
                                borderRadius: 7, border: "1px solid var(--border)",
                                background: coordsCopied ? "#16a34a" : "#f5f5f5",
                                color: coordsCopied ? "#fff" : "var(--navy)",
                                cursor: "pointer", transition: "all .2s"
                              }}
                            >
                              {coordsCopied
                                ? <><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg> Copied!</>
                                : <><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg> Copy Coords</>
                              }
                            </button>
                          )}
                        </div>
                      ) : (
                        <div
                          className={styles.infoVal}
                          style={{ color: "var(--muted)", fontStyle: "italic", cursor: "pointer", marginTop: 2 }}
                          onClick={() => { setLoginReason("Login to get directions to this business"); setShowLoginPrompt(true); }}
                        >
                          🔒 Login to get directions
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              {listing.hours && (
                <div className={styles.infoRow}>
                  <div className={styles.infoIcon}>🕐</div>
                  <div style={{ flex: 1 }}>
                    <div className={styles.infoLabel}>Business Hours</div>
                    <div className={styles.hoursGrid}>
                      {DAYS.map((day) => {
                        const h = listing.hours[day];
                        const isToday = DAYS[new Date().getDay()] === day;
                        return (
                          <div key={day} className={`${styles.hourRow} ${isToday ? styles.hourToday : ""}`}>
                            <span className={styles.dayName}>{DAY_LABELS[day]}</span>
                            <span className={styles.dayTime}>
                              {!h || h.closed
                                ? <span style={{ color: "#A32D2D" }}>Closed</span>
                                : h.open && h.close
                                  ? <>
                                      {h.open} – {h.close}
                                      {h.open2 && h.close2 && (
                                        <span style={{ marginLeft: 6, color: "var(--muted)" }}>
                                          &amp; {h.open2} – {h.close2}
                                        </span>
                                      )}
                                    </>
                                  : "—"
                              }
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {(listing.googleMapLink || listing.location?.coordinates?.length === 2) && (() => {
                const [lng2, lat2] = listing.location?.coordinates || [];
                const directionsUrl = listing.googleMapLink || (lat2 && lng2 ? `https://www.google.com/maps/dir/?api=1&destination=${lat2},${lng2}` : null);
                return directionsUrl ? (
                  <div className={styles.infoRow}>
                    <div className={styles.infoIcon}>🗺️</div>
                    <div>
                      <div className={styles.infoLabel}>Google Maps</div>
                      <div className={styles.infoVal}>
                        {user ? (
                          <a
                            href={directionsUrl}
                            target="_blank" rel="noreferrer"
                            style={{
                              display: "inline-flex", alignItems: "center", gap: 5,
                              color: "#1a73e8", fontWeight: 700, fontSize: 12,
                              textDecoration: "none"
                            }}
                          >
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="10" r="3"/><path d="M12 2a8 8 0 0 0-8 8c0 5.25 8 14 8 14s8-8.75 8-14a8 8 0 0 0-8-8z"/></svg>
                            Get Directions on Google Maps
                          </a>
                        ) : (
                          <span style={{ color:"var(--muted)", fontStyle:"italic", fontSize:12 }}>🔒 Login to get directions</span>
                        )}
                      </div>
                    </div>
                  </div>
                ) : null;
              })()}
              {listing.website && (
                <div className={styles.infoRow}>
                  <div className={styles.infoIcon}>🌐</div>
                  <div>
                    <div className={styles.infoLabel}>Website</div>
                    <div className={styles.infoVal}>
                      <a
                        href={listing.website.startsWith("http") ? listing.website : `https://${listing.website}`}
                        target="_blank" rel="noreferrer"
                        style={{ color: "var(--orange)" }}
                      >
                        {listing.website}
                      </a>
                    </div>
                  </div>
                </div>
              )}
              {listing.email && (
                <div className={styles.infoRow}>
                  <div className={styles.infoIcon}>📧</div>
                  <div>
                    <div className={styles.infoLabel}>Email</div>
                    <div className={styles.infoVal} style={!user ? { color: "var(--muted)", fontStyle: "italic" } : {}}>
                      {user ? listing.email : "🔒 Login to view email"}
                    </div>
                  </div>
                </div>
              )}
              {listing.description && (
                <div className={styles.infoRow}>
                  <div className={styles.infoIcon}>ℹ️</div>
                  <div>
                    <div className={styles.infoLabel}>About</div>
                    <div className={styles.infoVal}>{listing.description}</div>
                  </div>
                </div>
              )}
            </div>

            {listing.tags?.length > 0 && (
              <div className={styles.tags}>
                <div className={styles.tagsLabel}>Services offered</div>
                <div className={styles.tagsList}>
                  {listing.tags.map((t) => <span key={t} className="badge badge-blue">{t}</span>)}
                </div>
              </div>
            )}
          </div>

          {/* Reviews */}
          <div className={styles.card}>
            <div className={styles.revHeader}>
              <h2 className={styles.secTitle}>Customer Reviews ({listing.reviewCount || 0})</h2>
              {/* Hide Write Review for listing owner */}
              {!isOwner && (
                <button
                  className={styles.btnBook}
                  style={{ padding: "8px 16px", fontSize: 11 }}
                  onClick={() => {
                    if (!user) {
                      setLoginReason("Login to write a review for this business");
                      setShowLoginPrompt(true);
                    } else {
                      setShowReviewForm((v) => !v);
                    }
                  }}
                >
                  {showReviewForm ? "Cancel" : "Write Review"}
                </button>
              )}
            </div>

            {/* Review form */}
            {showReviewForm && user && !isOwner && (
              <form onSubmit={handleSubmitReview} className={styles.reviewForm}>
                <div className={styles.starPicker}>
                  {[1, 2, 3, 4, 5].map((s) => (
                    <button
                      key={s}
                      type="button"
                      className={`${styles.starBtn} ${s <= reviewRating ? styles.starOn : ""}`}
                      onClick={() => setReviewRating(s)}
                    >
                      ★
                    </button>
                  ))}
                  <span className={styles.starLabel}>
                    {reviewRating > 0 ? ["", "Poor", "Fair", "Good", "Very Good", "Excellent"][reviewRating] : "Select rating"}
                  </span>
                </div>
                <textarea
                  className={styles.reviewInput}
                  placeholder="Share your experience with this business..."
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  rows={3}
                  maxLength={1000}
                />
                <button type="submit" className={styles.btnBook} disabled={reviewSending} style={{ width: "100%" }}>
                  {reviewSending ? <Loader inline size="sm" /> : "Submit Review →"}
                </button>
              </form>
            )}

            {/* Sort pills */}
            {reviews.length > 1 && (
              <div className={styles.sortRow}>
                <span className={styles.sortLabel}>Sort:</span>
                {SORT_OPTIONS.map((o) => (
                  <button
                    key={o.key}
                    className={`${styles.sortPill} ${reviewSort === o.key ? styles.sortPillOn : ""}`}
                    onClick={() => setReviewSort(o.key)}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            )}

            {listing.reviewCount > 0 && (
              <div className={styles.ratingBreakdown}>
                <div className={styles.bigRating}>
                  <div className={styles.bigNum}>{listing.rating?.toFixed(1)}</div>
                  <div className={styles.bigStars}>
                    {"★".repeat(Math.round(listing.rating || 0))}
                    {"☆".repeat(5 - Math.round(listing.rating || 0))}
                  </div>
                  <div className={styles.bigCount}>{listing.reviewCount} reviews</div>
                </div>
                <div className={styles.bars}>
                  {[5, 4, 3, 2, 1].map((s) => {
                    const count = reviews.filter((r) => Math.round(r.rating) === s).length;
                    const pct   = reviews.length > 0 ? Math.round((count / reviews.length) * 100) : 0;
                    return (
                      <div key={s} className={styles.barRow}>
                        <span className={styles.barStar}>{s} ★</span>
                        <div className={styles.barTrack}>
                          <div className={styles.barFill} style={{ width: `${pct}%` }} />
                        </div>
                        <span className={styles.barPct}>{pct}%</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {reviewsLoading ? (
              <div style={{ textAlign: "center", padding: "20px" }}><Loader inline size="sm" /></div>
            ) : reviews.length === 0 ? (
              <div style={{ textAlign: "center", padding: "24px", color: "var(--muted)", fontSize: 13 }}>
                No reviews yet. Be the first to review!
              </div>
            ) : (
              reviews.map((r, i) => (
                <div key={r._id} className={styles.review}>
                  <div className={styles.reviewer}>
                    <div className={styles.avatar} style={{ background: COLORS[i % COLORS.length] }}>
                      {(r.user?.name || "U").charAt(0)}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div className={styles.reviewerName}>{r.user?.name || "User"}</div>
                      <div className={styles.reviewDate}>
                        {new Date(r.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                        {" · "}
                        <span style={{ color: "var(--orange)" }}>{"★".repeat(r.rating)}</span>
                      </div>
                    </div>
                    {/* Report button — visible only to listing owner */}
                    {isOwner && (
                      <button
                        className={styles.reportBtn}
                        onClick={() => handleReport(r._id)}
                        disabled={reportedReviews.has(r._id)}
                        title="Report this review"
                      >
                        {reportedReviews.has(r._id) ? "✓ Reported" : "⚑ Report"}
                      </button>
                    )}
                  </div>
                  {r.text && <p className={styles.reviewText}>{r.text}</p>}
                  {r.ownerReply?.text ? (
                    <div className={styles.ownerReply}>
                      <span className={styles.ownerReplyLabel}>Owner replied</span>
                      <p className={styles.ownerReplyText}>{r.ownerReply.text}</p>
                      {isOwner && (
                        <button className={styles.editReplyBtn}
                          onClick={() => { setReplyingTo(r._id); setReplyText(r.ownerReply.text); }}>
                          Edit reply
                        </button>
                      )}
                    </div>
                  ) : isOwner && (
                    <button className={styles.replyBtn}
                      onClick={() => { setReplyingTo(r._id); setReplyText(""); }}>
                      💬 Reply as Owner
                    </button>
                  )}
                  {replyingTo === r._id && (
                    <div className={styles.replyForm}>
                      <textarea
                        className={styles.replyInput}
                        rows={2}
                        placeholder="Write your reply…"
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        autoFocus
                      />
                      <div className={styles.replyActions}>
                        <button className={styles.replyCancelBtn}
                          onClick={() => { setReplyingTo(null); setReplyText(""); }}>
                          Cancel
                        </button>
                        <button className={styles.replySubmitBtn}
                          onClick={() => handleReply(r._id)}
                          disabled={replySending || !replyText.trim()}>
                          {replySending ? "Posting…" : "Post Reply"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Sticky contact card */}
        <div>
          <div className={styles.sticky}>
            <h3 className={styles.stickyTitle}>Contact Business</h3>
            <button
              className={styles.stickyCall}
              onClick={() => gateAction("Login to view the full phone number and call this business", () => {
                window.open(`tel:${listing.phone}`);
                api.post(`/listings/${id}/track`, { event: "call" }).catch(() => {});
              })}
            >
              📞 {displayPhone}
            </button>
            {listing.bookingEnabled && (
              <button
                className={styles.stickyBook}
                onClick={() => gateAction("Login to book an appointment with this business", () => setShowBook(true))}
              >
                <CalIcon size={13} style={{ marginRight: 5 }} /> Book Appointment
              </button>
            )}
            <button
              className={styles.stickyWA}
              onClick={() => gateAction("Login to WhatsApp this business", () => {
                const num = listing.whatsapp || listing.phone;
                if (num) {
                  window.open(`https://wa.me/91${num.replace(/\D/g, "")}`);
                  api.post(`/listings/${id}/track`, { event: "whatsapp" }).catch(() => {});
                }
              })}
            >
              💬 WhatsApp Us
            </button>
            <button
              className={styles.stickyQuote}
              onClick={() => gateAction("Login to send a free quote request", () => setShowQuote(true))}
            >
              📋 Get Free Quote
            </button>
            <div className={styles.quickInfo}>
              <div className={styles.quickRow}>
                <span>Availability</span>
                <span style={{
                  color: openStatus === true ? "var(--green)" : openStatus === false ? "#A32D2D" : "var(--muted)",
                  fontWeight: 700,
                }}>
                  {openStatus === true ? "Open Now" : openStatus === false ? "Closed" : "Hours N/A"}
                </span>
              </div>
              {listing.address?.city && (
                <div className={styles.quickRow}>
                  <span>City</span>
                  <span style={{ fontWeight: 600 }}>{listing.address.city}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Quote modal */}
      {showQuote && (
        <div className={styles.modalOverlay} onClick={() => setShowQuote(false)}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <h3 className={styles.modalTitle}>Get a Free Quote</h3>
            <p className={styles.modalSub}>from {listing.name}</p>
            <form onSubmit={handleSendQuote}>
              <div className={styles.modalFg}>
                <label className={styles.modalLabel}>Your Name *</label>
                <input
                  className={styles.modalInput}
                  placeholder="Rahul Sharma"
                  value={quoteForm.name}
                  onChange={(e) => setQuoteForm((p) => ({ ...p, name: e.target.value }))}
                  autoFocus
                />
              </div>
              <div className={styles.modalFg}>
                <label className={styles.modalLabel}>Phone Number *</label>
                <input
                  className={styles.modalInput}
                  type="tel"
                  placeholder="10-digit mobile"
                  value={quoteForm.phone}
                  onChange={(e) => setQuoteForm((p) => ({ ...p, phone: e.target.value.replace(/\D/g, "").slice(0, 10) }))}
                />
              </div>
              <div className={styles.modalFg}>
                <label className={styles.modalLabel}>Message (optional)</label>
                <textarea
                  className={styles.modalInput}
                  rows={3}
                  placeholder="Describe what you need..."
                  value={quoteForm.message}
                  onChange={(e) => setQuoteForm((p) => ({ ...p, message: e.target.value }))}
                />
              </div>
              <div className={styles.modalActions}>
                <button type="button" className={styles.modalCancel} onClick={() => setShowQuote(false)}>Cancel</button>
                <button type="submit" className={styles.modalSubmit} disabled={quoteSending}>
                  {quoteSending ? "Sending..." : "Send Request →"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showBook && <BookingModal listing={listing} onClose={() => setShowBook(false)} />}

      {showLoginPrompt && (
        <LoginModal
          title={loginReason}
          onClose={() => setShowLoginPrompt(false)}
          onSuccess={() => setShowLoginPrompt(false)}
        />
      )}

      {/* ── Mobile sticky CTA bar (hidden on desktop via CSS) ── */}
      {listing && (
        <div className={styles.mobileStickyBar}>
          <button
            className={`${styles.mobileStickyBtn} ${styles.mobileStickyCall}`}
            onClick={() => gateAction("Login to view the phone number", () => {
              window.open(`tel:${listing.phone}`);
              api.post(`/listings/${id}/track`, { event: "call" }).catch(() => {});
            })}
          >
            📞 Call
          </button>
          {listing.bookingEnabled && (
            <button
              className={`${styles.mobileStickyBtn} ${styles.mobileStickyBook}`}
              onClick={() => gateAction("Login to book an appointment", () => setShowBook(true))}
            >
              <CalIcon size={13} style={{ marginRight: 4 }} /> Book
            </button>
          )}
          <button
            className={`${styles.mobileStickyBtn} ${styles.mobileStickyWA}`}
            onClick={() => gateAction("Login to WhatsApp this business", () => {
              const num = listing.whatsapp || listing.phone;
              if (num) window.open(`https://wa.me/91${num.replace(/\D/g, "")}`);
            })}
          >
            💬 WhatsApp
          </button>
        </div>
      )}
    </div>
  );
}
