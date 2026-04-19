"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import api from "@/lib/api";
import toast from "react-hot-toast";
import styles from "./page.module.css";
import Loader from "@/components/ui/Loader";

const TABS = [
  { id: "leads", icon: "📊", label: "Leads" },
  { id: "bookings", icon: "📅", label: "Bookings" },
  { id: "listings", icon: "📋", label: "My Listings" },
  { id: "analytics", icon: "📈", label: "Analytics" },
];

export default function OwnerDashboard() {
  const { user, isOwner, loading: authLoading } = useAuth();
  const router = useRouter();
  const [tab, setTab] = useState("leads");
  const [leads, setLeads] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [listings, setListings] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [leadFilter, setLeadFilter] = useState("all");
  const [closureModal, setClosureModal] = useState(null);
  const [closureDates, setClosureDates] = useState([]);
  const [withdrawingId, setWithdrawingId] = useState(null);
  const [resubmittingId, setResubmittingId] = useState(null);
  const [offerModal, setOfferModal]     = useState(null); // { id, name, offer }
  const [offerText, setOfferText]       = useState('');
  const [offerExpiry, setOfferExpiry]   = useState('');
  const [offerImage, setOfferImage]     = useState(null);   // File object
  const [offerImagePreview, setOfferImagePreview] = useState(''); // existing URL or local blob
  const [offerSaving, setOfferSaving]   = useState(false);

  // Photo management modal
  const [photoModal, setPhotoModal]     = useState(null); // listing object
  const [photoUploading, setPhotoUploading] = useState(false);
  const [photoDeleting, setPhotoDeleting]   = useState(null); // url being deleted
  const [photoCovering, setPhotoCovering]   = useState(null); // url being set as cover

  const openPhotoModal = (listing) => setPhotoModal({ ...listing });

  const handleAddPhotos = async (files) => {
    if (!files.length || !photoModal) return;
    setPhotoUploading(true);
    try {
      const fd = new FormData();
      Array.from(files).forEach(f => fd.append("photos", f));
      const res = await api.put(`/listings/${photoModal._id}`, fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const updated = res.listing;
      setPhotoModal(updated);
      setListings(prev => prev.map(l => l._id === updated._id ? { ...l, photos: updated.photos } : l));
      toast.success("Photos added!");
    } catch (err) {
      toast.error(err.message || "Upload failed");
    } finally {
      setPhotoUploading(false);
    }
  };

  const handleDeletePhoto = async (url) => {
    if (!photoModal) return;
    setPhotoDeleting(url);
    try {
      await api.delete(`/listings/${photoModal._id}/photo`, { data: { photoUrl: url } });
      const newPhotos = photoModal.photos.filter(p => p.url !== url);
      setPhotoModal(m => ({ ...m, photos: newPhotos }));
      setListings(prev => prev.map(l => l._id === photoModal._id ? { ...l, photos: newPhotos } : l));
      toast.success("Photo deleted");
    } catch (err) {
      toast.error(err.message || "Delete failed");
    } finally {
      setPhotoDeleting(null);
    }
  };

  const handleSetCover = async (url) => {
    if (!photoModal) return;
    setPhotoCovering(url);
    try {
      const res = await api.put(`/listings/${photoModal._id}/photo/cover`, { photoUrl: url });
      setPhotoModal(m => ({ ...m, photos: res.photos }));
      setListings(prev => prev.map(l => l._id === photoModal._id ? { ...l, photos: res.photos } : l));
      toast.success("Cover photo updated!");
    } catch (err) {
      toast.error(err.message || "Failed");
    } finally {
      setPhotoCovering(null);
    }
  };

  useEffect(() => {
    if (authLoading) return;
    if (!user) { router.push("/login?redirect=/owner/dashboard"); return; }
    if (!isOwner) { router.push("/owner/listings/new"); return; }

    const fetchAll = async () => {
      setLoading(true);
      try {
        const [lData, bData, liData, aData] = await Promise.all([
          api.get("/owner/leads?limit=20"),
          api.get("/owner/bookings?limit=20"),
          api.get("/listings/owner/my"),
          api.get("/owner/analytics"),
        ]);
        setLeads(lData.leads || []);
        setBookings(bData.bookings || []);
        setListings(liData.listings || []);
        setAnalytics(aData);
      } catch (err) {
        console.error("Dashboard fetch error:", err.message);
        toast.error("Failed to load dashboard data");
      } finally {
        setLoading(false);
      }
    };
    fetchAll();
  }, [authLoading, isOwner]);

  const handleBookingAction = async (id, status) => {
    try {
      await api.put(`/owner/bookings/${id}`, { status });
      toast.success(
        status === "confirmed"
          ? "✓ Booking confirmed! User notified on WhatsApp."
          : "Booking rejected. User notified.",
      );
      setBookings((prev) =>
        prev.map((b) => (b._id === id ? { ...b, status } : b)),
      );
    } catch (err) {
      toast.error(err.message || "Action failed");
    }
  };

  const openClosureModal = (l) => {
    setClosureDates(
      (l.closedDates || []).map((cd) => ({
        from: cd.from?.slice(0, 10) || "",
        to:   cd.to?.slice(0, 10) || "",
        reason: cd.reason || "",
      }))
    );
    setClosureModal({ id: l._id, name: l.name });
  };

  const handleSaveClosure = async () => {
    if (!closureModal) return;
    try {
      const payload = closureDates
        .filter((cd) => cd.from && cd.to)
        .map((cd) => ({ from: cd.from, to: cd.to, reason: cd.reason }));
      await api.put(`/listings/${closureModal.id}/closed-dates`, { closedDates: payload });
      toast.success("Closure dates saved!");
      setListings((prev) =>
        prev.map((l) => l._id === closureModal.id ? { ...l, closedDates: payload } : l)
      );
      setClosureModal(null);
    } catch (err) {
      toast.error(err.message || "Failed to save");
    }
  };

  const openOfferModal = (l) => {
    setOfferText(l.offer?.text || '');
    setOfferExpiry(l.offer?.expiresAt ? l.offer.expiresAt.slice(0, 10) : '');
    setOfferImage(null);
    setOfferImagePreview(l.offer?.image || '');
    setOfferModal({ id: l._id, name: l.name, existingImage: l.offer?.image || '' });
  };

  const handleOfferImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setOfferImage(file);
    setOfferImagePreview(URL.createObjectURL(file));
  };

  const handleSaveOffer = async () => {
    if (!offerModal) return;
    const text = offerText.trim();
    // No image required — listing cover photo is used as fallback on offer cards
    setOfferSaving(true);
    try {
      const fd = new FormData();
      fd.append('text', text || '');
      if (offerExpiry) fd.append('expiresAt', offerExpiry);
      if (offerImage) fd.append('offerImage', offerImage);

      const res = await api.put(`/listings/${offerModal.id}/offer`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success(text ? 'Offer saved!' : 'Offer removed.');
      setListings((prev) =>
        prev.map((l) => l._id === offerModal.id ? { ...l, offer: res.offer } : l)
      );
      setOfferModal(null);
    } catch (err) {
      toast.error(err.message || 'Failed to save offer');
    } finally {
      setOfferSaving(false);
    }
  };

  // Refresh analytics when analytics tab is opened
  useEffect(() => {
    if (tab !== 'analytics') return;
    api.get('/owner/analytics').then((aData) => setAnalytics(aData)).catch(() => {});
  }, [tab]);

  // Auto-mark new leads as seen when leads tab is opened
  useEffect(() => {
    if (tab !== 'leads') return;
    const newLeads = leads.filter((l) => l.status === 'new');
    if (newLeads.length === 0) return;
    newLeads.forEach((l) => {
      api.put(`/owner/leads/${l._id}`, { status: 'seen' }).catch(() => {});
    });
    setLeads((prev) => prev.map((l) => l.status === 'new' ? { ...l, status: 'seen' } : l));
  }, [tab]);

  const handleLeadStatus = async (id, status) => {
    try {
      await api.put(`/owner/leads/${id}`, { status });
      setLeads((prev) =>
        prev.map((l) => (l._id === id ? { ...l, status } : l)),
      );
      toast.success("Lead updated");
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleWithdrawEdit = async (id) => {
    if (!confirm("This will undo your recent changes and restore the previously approved listing. Continue?")) return;
    setWithdrawingId(id);
    try {
      const res = await api.put(`/listings/${id}/withdraw-edit`);
      setListings(prev => prev.map(l => l._id === id ? { ...l, ...res.listing } : l));
      toast.success("✅ Changes withdrawn — your listing is live again!");
    } catch (err) { toast.error(err.message || "Failed to withdraw"); }
    finally { setWithdrawingId(null); }
  };

  const handleResubmit = async (id) => {
    setResubmittingId(id);
    try {
      const res = await api.put(`/listings/${id}/resubmit`);
      setListings(prev => prev.map(l => l._id === id ? { ...l, ...res.listing } : l));
      toast.success("🔄 Resubmitted! Admin will review shortly.");
    } catch (err) { toast.error(err.message || "Failed to resubmit"); }
    finally { setResubmittingId(null); }
  };

  if (authLoading || loading) return <Loader page text="Loading dashboard…" />;

  const summary = analytics?.summary || {};
  const COLORS = ["#1B3A6B", "#C026D3", "#0F6E56", "#7C3AED", "#E8763A"];

  return (
    <>
    <div className={styles.layout}>
      {/* Sidebar */}
      <aside className={styles.sidebar}>
        <div className={styles.sideTop}>
          <div className={styles.sideAvatar}>
            {user?.name?.charAt(0) || "O"}
          </div>
          <div>
            <div className={styles.sideName}>
              {user?.name || "Business Owner"}
            </div>
            <div className={styles.sideRole}>Owner Dashboard</div>
          </div>
        </div>
        <nav>
          {TABS.map((t) => (
            <button
              key={t.id}
              className={`${styles.navItem} ${tab === t.id ? styles.navActive : ""}`}
              onClick={() => setTab(t.id)}
            >
              <span className={styles.navIcon}>{t.icon}</span>
              {t.label}
              {t.id === "leads" &&
                leads.filter((l) => l.status === "new").length > 0 && (
                  <span className={styles.navBadge}>
                    {leads.filter((l) => l.status === "new").length}
                  </span>
                )}
              {t.id === "bookings" &&
                bookings.filter((b) => b.status === "pending").length > 0 && (
                  <span className={styles.navBadge}>
                    {bookings.filter((b) => b.status === "pending").length}
                  </span>
                )}
            </button>
          ))}
          <button className={styles.navLogout} onClick={() => router.push("/")}>
            🚪 Back to Site
          </button>
        </nav>
      </aside>

      {/* Main */}
      <div className={styles.main}>
        {/* Stats */}
        <div className={styles.statsGrid}>
          {[
            {
              label: "My Listings",
              val: listings.length,
              col: "#0284c7",
            },
            {
              label: "Total Leads",
              val: summary.totalLeads ?? leads.length,
              col: "var(--navy)",
            },
            {
              label: "Bookings",
              val: summary.totalBookings ?? bookings.length,
              col: "var(--orange)",
            },
            {
              label: "Profile Views",
              val: summary.totalViews ?? 0,
              col: "#7C3AED",
            },
            {
              label: "WhatsApp Clicks",
              val: summary.totalWhatsapp ?? 0,
              col: "#25D366",
            },
          ].map((s) => (
            <div
              key={s.label}
              className={styles.statCard}
              style={{ borderTopColor: s.col }}
            >
              <div className={styles.statLabel}>{s.label}</div>
              <div className={styles.statNum}>
                {s.val?.toLocaleString() ?? 0}
              </div>
            </div>
          ))}
        </div>

        {/* LEADS */}
        {tab === "leads" && (
          <div className={styles.section}>
            <div className={styles.secHeader}>
              <h2 className={styles.secTitle}>Recent Leads</h2>
              <div style={{ display: "flex", gap: 6 }}>
                {[
                  { label: "All", val: "all" },
                  { label: "New", val: "new" },
                  { label: "Seen", val: "seen" },
                ].map((f) => (
                  <button
                    key={f.val}
                    className={`${styles.fpill} ${leadFilter === f.val ? styles.fpillOn : ""}`}
                    onClick={() => setLeadFilter(f.val)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
            {leads.filter((l) => leadFilter === "all" || l.status === leadFilter).length === 0 ? (
              <div className={styles.empty}>
                {leadFilter === "all" ? "No leads yet. Share your listing to get leads!" : `No ${leadFilter} leads.`}
              </div>
            ) : (
              leads.filter((l) => leadFilter === "all" || l.status === leadFilter).map((lead) => (
                <div key={lead._id} className={styles.leadItem}>
                  <div
                    className={styles.leadIcon}
                    style={{ background: "#1B3A6B20", color: "#1B3A6B" }}
                  >
                    {lead.type === "call"
                      ? "📞"
                      : lead.type === "quote"
                        ? "📋"
                        : lead.type === "whatsapp"
                          ? "💬"
                          : "📅"}
                  </div>
                  <div className={styles.leadInfo}>
                    <div className={styles.leadName}>
                      {lead.contactName || lead.user?.name || "Unknown"}
                    </div>
                    <div className={styles.leadMeta}>
                      {lead.message || `${lead.type} enquiry`} ·{" "}
                      {new Date(lead.createdAt).toLocaleDateString("en-IN")}
                    </div>
                  </div>
                  <span
                    className={`${styles.statusPill} ${styles[`status_${lead.status}`]}`}
                  >
                    {lead.status}
                  </span>
                  {(lead.contactPhone || lead.user?.phone) && (
                    <button
                      className={styles.waBtn}
                      title="Reply on WhatsApp"
                      onClick={() => window.open(`https://wa.me/91${lead.contactPhone || lead.user?.phone}`)}
                    >
                      💬
                    </button>
                  )}
                  <button
                    className={styles.doneBtn}
                    onClick={() => handleLeadStatus(lead._id, "contacted")}
                  >
                    ✓
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {/* BOOKINGS */}
        {tab === "bookings" && (
          <div className={styles.section}>
            <h2 className={styles.secTitle} style={{ marginBottom: 14 }}>
              Booking Requests
            </h2>
            {bookings.length === 0 ? (
              <div className={styles.empty}>No bookings yet.</div>
            ) : (
              bookings.map((b) => (
                <div
                  key={b._id}
                  className={styles.bookingCard}
                  style={{
                    borderLeftColor:
                      b.status === "confirmed"
                        ? "var(--green)"
                        : "var(--orange)",
                  }}
                >
                  <div className={styles.bookingTop}>
                    <div className={styles.bookingUser}>
                      <div className={styles.bookingAvatar}>
                        {(b.contactName || "U").charAt(0)}
                      </div>
                      <div>
                        <div className={styles.bookingName}>
                          {b.contactName}
                        </div>
                        <div className={styles.bookingMeta}>
                          {b.date} · {b.time} · 📞 {b.contactPhone}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`${styles.statusPill} ${styles[`status_${b.status}`]}`}
                    >
                      {b.status}
                    </span>
                  </div>
                  {b.notes && (
                    <div className={styles.bookingNotes}>📝 {b.notes}</div>
                  )}
                  {b.status === "pending" && (
                    <div className={styles.bookingBtns}>
                      <button
                        className={styles.acceptBtn}
                        onClick={() => handleBookingAction(b._id, "confirmed")}
                      >
                        ✓ Accept
                      </button>
                      <button
                        className={styles.rejectBtn}
                        onClick={() => handleBookingAction(b._id, "rejected")}
                      >
                        ✗ Reject
                      </button>
                    </div>
                  )}
                  {b.status === "confirmed" && (
                    <div className={styles.confirmedNote}>
                      ✓ Confirmed — User notified via WhatsApp
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* LISTINGS */}
        {tab === "listings" && (
          <div className={styles.section}>
            <div className={styles.secHeader}>
              <h2 className={styles.secTitle}>My Listings</h2>
              <button
                className={styles.addBtn}
                onClick={() => router.push("/owner/listings/new")}
              >
                + Add Listing
              </button>
            </div>
            {listings.length === 0 ? (
              <div className={styles.empty}>
                No listings yet.{" "}
                <span
                  style={{
                    color: "var(--orange)",
                    cursor: "pointer",
                    fontWeight: 700,
                  }}
                  onClick={() => router.push("/owner/listings/new")}
                >
                  Add your first listing →
                </span>
              </div>
            ) : (
              listings.map((l, i) => (
                <div key={l._id} className={styles.listingRow}>
                  <div
                    className={styles.listingPhoto}
                    style={{ background: COLORS[i % COLORS.length] }}
                  >
                    {l.photos?.[0]?.url ? (
                      <img
                        src={l.photos[0].url}
                        alt=""
                        loading="lazy"
                        style={{
                          width: "100%",
                          height: "100%",
                          objectFit: "cover",
                          borderRadius: 10,
                        }}
                      />
                    ) : (
                      l.name?.charAt(0)
                    )}
                  </div>
                  <div className={styles.listingInfo}>
                    <div className={styles.listingName}>{l.name}</div>
                    <div className={styles.listingMeta}>
                      {l.subcategory} · {l.address?.city}
                    </div>
                    <div style={{ display: "flex", gap: 6, marginTop: 4, flexWrap: "wrap" }}>
                      {l.isApproved ? (
                        <span className="badge badge-green">✓ Approved</span>
                      ) : l.rejectionReason ? (
                        <span className="badge badge-red">❌ Rejected</span>
                      ) : (
                        <span className="badge badge-orange">⏳ Pending Approval</span>
                      )}
                      {l.isEdited && !l.isApproved && <span className="badge badge-orange">✏️ Changes pending</span>}
                      <span className="badge badge-blue">{l.viewCount || 0} views</span>
                      {l.rating > 0 && <span className="badge badge-blue">★ {l.rating?.toFixed(1)}</span>}
                      {l.plan === 'premium' && <span className="badge badge-green">✓ Premium (Lifetime)</span>}
                      {(() => { const p = l.photos?.filter(p => p.status === 'pending').length; return p > 0 ? <span className="badge badge-orange">📷 {p} photo{p > 1 ? 's' : ''} pending review</span> : null; })()}
                    </div>

                    {/* ── Rejection notice + action panel ── */}
                    {!l.isApproved && l.rejectionReason && (
                      <div style={{ marginTop: 10, background: "#fff1f1", border: "1.5px solid #fca5a5", borderRadius: 10, padding: "10px 14px" }}>
                        <div style={{ fontSize: 12, color: "#7f1d1d", fontWeight: 700, marginBottom: 4 }}>
                          {l.isEdited ? "⚠️ Your recent changes were rejected" : "❌ Listing rejected"}
                        </div>
                        <div style={{ fontSize: 11, color: "#991b1b", marginBottom: 10 }}>
                          <strong>Admin reason:</strong> {l.rejectionReason}
                        </div>

                        {l.isEdited ? (
                          /* Re-edit was rejected: two choices */
                          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                            <button
                              onClick={() => handleWithdrawEdit(l._id)}
                              disabled={withdrawingId === l._id}
                              style={{ padding: "7px 14px", borderRadius: 8, border: "1.5px solid #dc2626", background: "#fff", color: "#dc2626", fontWeight: 700, fontSize: 12, cursor: "pointer" }}
                            >
                              {withdrawingId === l._id ? "Withdrawing…" : "↩ Withdraw Changes"}
                            </button>
                            <button
                              onClick={() => router.push(`/owner/listings/new?edit=${l._id}`)}
                              style={{ padding: "7px 14px", borderRadius: 8, border: "1.5px solid #f59e0b", background: "#fffbeb", color: "#92400e", fontWeight: 700, fontSize: 12, cursor: "pointer" }}
                            >
                              ✏️ Fix Changes
                            </button>
                            <button
                              onClick={() => handleResubmit(l._id)}
                              disabled={resubmittingId === l._id}
                              style={{ padding: "7px 14px", borderRadius: 8, border: "none", background: "#1B3A6B", color: "#fff", fontWeight: 700, fontSize: 12, cursor: "pointer" }}
                            >
                              {resubmittingId === l._id ? "Resubmitting…" : "🔄 Resubmit As-Is"}
                            </button>
                          </div>
                        ) : (
                          /* First-time rejection: fix and resubmit */
                          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                            <button
                              onClick={() => router.push(`/owner/listings/new?edit=${l._id}`)}
                              style={{ padding: "7px 16px", borderRadius: 8, border: "none", background: "#E8763A", color: "#fff", fontWeight: 700, fontSize: 12, cursor: "pointer" }}
                            >
                              ✏️ Fix & Resubmit
                            </button>
                            <button
                              onClick={() => handleResubmit(l._id)}
                              disabled={resubmittingId === l._id}
                              style={{ padding: "7px 14px", borderRadius: 8, border: "1.5px solid #6b7280", background: "#fff", color: "#6b7280", fontWeight: 700, fontSize: 12, cursor: "pointer" }}
                            >
                              {resubmittingId === l._id ? "Resubmitting…" : "🔄 Resubmit As-Is"}
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  <div className={styles.listingBtns}>
                    <button className={styles.editBtn} data-tooltip="Update your listing details, contact info & hours" onClick={() => router.push(`/owner/listings/new?edit=${l._id}`)}>
                      ✏️ Edit
                    </button>
                    <button className={styles.viewBtn} data-tooltip="See your listing page as customers see it" onClick={() => router.push(`/listing/${l._id}`)}>
                      👁 View
                    </button>
                    <button className={styles.closureBtn} data-tooltip="Mark dates when your shop will be closed (holidays, breaks etc.)" onClick={() => openClosureModal(l)}>
                      🔒 Shop Closed Days
                    </button>
                    <button className={styles.offerBtn} data-tooltip="Add a discount or special deal to attract more customers" onClick={() => openOfferModal(l)}>
                      🏷 {l.offer?.text ? 'Edit Offer' : 'Add Offer'}
                    </button>
                    <button className={styles.photoBtn} data-tooltip="Add, remove or manage your listing photos" onClick={() => openPhotoModal(l)}>
                      📷 Photos {l.photos?.length ? `(${l.photos.length})` : ""}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* ANALYTICS */}
        {tab === "analytics" && (
          <div className={styles.section}>
            <h2 className={styles.secTitle} style={{ marginBottom: 14 }}>
              Analytics — All Time
            </h2>
            <div className={styles.analyticsGrid}>
              {[
                {
                  icon: "📞",
                  label: "Call Clicks",
                  val: summary.totalCalls ?? 0,
                  col: "var(--navy)",
                },
                {
                  icon: "💬",
                  label: "WhatsApp",
                  val: summary.totalWhatsapp ?? 0,
                  col: "#25D366",
                },
                {
                  icon: "📅",
                  label: "Bookings",
                  val: summary.totalBookings ?? 0,
                  col: "var(--orange)",
                },
                {
                  icon: "👁",
                  label: "Profile Views",
                  val: summary.totalViews ?? 0,
                  col: "#7C3AED",
                },
                {
                  icon: "📋",
                  label: "Total Leads",
                  val: summary.totalLeads ?? 0,
                  col: "#0F6E56",
                },
                {
                  icon: "🔖",
                  label: "Saves",
                  val: summary.totalSaves ?? 0,
                  col: "var(--orange)",
                },
                {
                  icon: "⭐",
                  label: "Avg Rating",
                  val: analytics?.listings?.[0]?.rating?.toFixed(1) ?? "N/A",
                  col: "#f59e0b",
                },
              ].map((a) => (
                <div
                  key={a.label}
                  className={styles.analyticCard}
                  style={{ borderTopColor: a.col }}
                >
                  <div style={{ fontSize: 22, marginBottom: 6 }}>{a.icon}</div>
                  <div className={styles.analyticVal}>
                    {typeof a.val === "number" ? a.val.toLocaleString() : a.val}
                  </div>
                  <div className={styles.analyticLabel}>{a.label}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>

      {/* ── PHOTO MANAGEMENT MODAL ── */}
      {photoModal && (
        <div className={styles.modalOverlay} onClick={() => setPhotoModal(null)}>
          <div className={styles.modal} onClick={e => e.stopPropagation()} style={{ maxWidth: 580 }}>
            <h3 className={styles.modalTitle}>📷 Photos — {photoModal.name}</h3>
            <p style={{ fontSize: 12, color: "var(--muted)", marginBottom: 16 }}>
              First photo is the <strong>cover</strong> shown on search cards. Click "Set Cover" to change it.
            </p>

            {/* Existing photos grid */}
            {photoModal.photos?.length > 0 ? (
              <div className={styles.photoMgmtGrid}>
                {photoModal.photos.map((p, i) => (
                  <div key={p.url} className={styles.photoMgmtItem}>
                    <img src={p.url} alt="" className={styles.photoMgmtImg} />
                    {i === 0 && <div className={styles.coverBadge}>⭐ Cover</div>}
                    <div className={styles.photoMgmtActions}>
                      {i !== 0 && (
                        <button
                          className={styles.photoMgmtCoverBtn}
                          disabled={!!photoCovering}
                          onClick={() => handleSetCover(p.url)}
                        >
                          {photoCovering === p.url ? "…" : "Set Cover"}
                        </button>
                      )}
                      <button
                        className={styles.photoMgmtDeleteBtn}
                        disabled={!!photoDeleting}
                        onClick={() => handleDeletePhoto(p.url)}
                      >
                        {photoDeleting === p.url ? "…" : "✕"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ fontSize: 13, color: "var(--muted)", marginBottom: 12 }}>No photos yet — upload some below.</p>
            )}

            {/* Upload more photos */}
            <label className={styles.photoMgmtUpload}>
              <input
                type="file"
                accept="image/*"
                multiple
                style={{ display: "none" }}
                disabled={photoUploading}
                onChange={e => handleAddPhotos(e.target.files)}
              />
              {photoUploading
                ? "Uploading…"
                : `+ Add more photos ${photoModal.photos?.length ? `(${photoModal.photos.length} / 10)` : ""}`}
            </label>

            <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 16 }}>
              <button className={styles.modalClose} onClick={() => setPhotoModal(null)}>Done</button>
            </div>
          </div>
        </div>
      )}

      {/* Offer modal */}
      {offerModal && (
        <div className={styles.modalOverlay} onClick={() => setOfferModal(null)}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()} style={{ maxWidth: 460 }}>
            <h3 className={styles.modalTitle}>🏷 Offer — {offerModal.name}</h3>
            <p className={styles.modalSub}>This offer card will appear on the homepage. Image is required.</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 14 }}>

              {/* Offer text */}
              <input
                className={styles.reasonInput}
                placeholder="Offer text (e.g. 20% off, Free consultation)"
                value={offerText}
                maxLength={80}
                onChange={(e) => setOfferText(e.target.value)}
              />

              {/* Offer image — compulsory */}
              <div>
                <label style={{ fontSize: 11, fontWeight: 700, color: 'var(--navy)', display: 'block', marginBottom: 6 }}>
                  Offer Banner Image <span style={{ fontWeight: 400, color: 'var(--muted)' }}>(optional)</span>
                  <span style={{ fontWeight: 400, color: 'var(--muted)', marginLeft: 6 }}>— if blank, your cover photo is used</span>
                </label>
                {offerImagePreview ? (
                  <div style={{ position: 'relative', borderRadius: 10, overflow: 'hidden', height: 140, background: '#f1f5f9' }}>
                    <img src={offerImagePreview} alt="offer" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    <button
                      type="button"
                      onClick={() => { setOfferImage(null); setOfferImagePreview(''); }}
                      style={{ position: 'absolute', top: 6, right: 6, background: 'rgba(0,0,0,0.55)', color: 'white', border: 'none', borderRadius: '50%', width: 24, height: 24, cursor: 'pointer', fontSize: 12, fontWeight: 700 }}
                    >×</button>
                    {offerText && (
                      <div style={{ position: 'absolute', bottom: 8, left: 8, background: 'rgba(0,0,0,0.6)', color: 'white', fontSize: 10, fontWeight: 700, padding: '3px 10px', borderRadius: 20 }}>
                        🏷 {offerText}
                      </div>
                    )}
                  </div>
                ) : (
                  <label style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6, height: 100, border: '2px dashed #cbd5e1', borderRadius: 10, cursor: 'pointer', background: '#f8fafc', fontSize: 12, color: 'var(--muted)' }}>
                    <span style={{ fontSize: 28 }}>🖼</span>
                    <span>Click to upload offer image</span>
                    <input type="file" accept="image/*" style={{ display: 'none' }} onChange={handleOfferImageChange} />
                  </label>
                )}
                {/* Pick from existing listing photos */}
                {offerModal.existingImage && !offerImagePreview && (
                  <button type="button"
                    style={{ marginTop: 6, fontSize: 11, color: 'var(--orange)', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600 }}
                    onClick={() => setOfferImagePreview(offerModal.existingImage)}>
                    ↩ Use previous offer image
                  </button>
                )}
              </div>

              {/* Expiry */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <label style={{ fontSize: 12, color: 'var(--muted)', whiteSpace: 'nowrap' }}>Expires on (optional)</label>
                <input type="date" className={styles.dateInput} value={offerExpiry} onChange={(e) => setOfferExpiry(e.target.value)} min={new Date().toISOString().slice(0,10)} />
              </div>
            </div>

            <div className={styles.modalActions}>
              <button className={styles.cancelBtn} onClick={() => setOfferModal(null)}>Cancel</button>
              {offerModal.existingImage || offerText ? (
                <button className={styles.rejectBtn} onClick={async () => {
                  try {
                    const fd = new FormData(); fd.append('text', '');
                    await api.put(`/listings/${offerModal.id}/offer`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
                    toast.success('Offer removed.');
                    setListings((prev) => prev.map((l) => l._id === offerModal.id ? { ...l, offer: undefined } : l));
                    setOfferModal(null);
                  } catch (err) { toast.error(err.message || 'Failed'); }
                }}>Remove Offer</button>
              ) : null}
              <button className={styles.acceptBtn} onClick={handleSaveOffer} disabled={offerSaving}>
                {offerSaving ? 'Saving…' : 'Save Offer'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Closure modal */}
      {closureModal && (
        <div className={styles.modalOverlay} onClick={() => setClosureModal(null)}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <h3 className={styles.modalTitle}>🔒 Shop Closed Days — {closureModal.name}</h3>
            <p className={styles.modalSub}>Add dates when your shop will be closed — holidays, festivals, renovation, etc. Customers will see "Closed" on these days.</p>
            <div className={styles.closureDates}>
              {closureDates.map((cd, i) => (
                <div key={i} className={styles.closureRow}>
                  <input
                    type="date"
                    className={styles.dateInput}
                    value={cd.from}
                    onChange={(e) => setClosureDates((prev) => prev.map((x, j) => j === i ? { ...x, from: e.target.value } : x))}
                  />
                  <span style={{ fontSize: 11, color: "var(--muted)" }}>to</span>
                  <input
                    type="date"
                    className={styles.dateInput}
                    value={cd.to}
                    onChange={(e) => setClosureDates((prev) => prev.map((x, j) => j === i ? { ...x, to: e.target.value } : x))}
                  />
                  <input
                    className={styles.reasonInput}
                    placeholder="Reason (optional)"
                    value={cd.reason}
                    onChange={(e) => setClosureDates((prev) => prev.map((x, j) => j === i ? { ...x, reason: e.target.value } : x))}
                  />
                  <button className={styles.removeRow} onClick={() => setClosureDates((prev) => prev.filter((_, j) => j !== i))}>✕</button>
                </div>
              ))}
              <button
                className={styles.addRowBtn}
                onClick={() => setClosureDates((prev) => [...prev, { from: "", to: "", reason: "" }])}
              >
                + Add another closed period
              </button>
            </div>
            <div className={styles.modalActions}>
              <button className={styles.cancelBtn} onClick={() => setClosureModal(null)}>Cancel</button>
              <button className={styles.acceptBtn} onClick={handleSaveClosure}>Save Closure Dates</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
