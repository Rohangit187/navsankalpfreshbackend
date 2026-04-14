"use client";
import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import api from "@/lib/api";
import toast from "react-hot-toast";
import styles from "./page.module.css";

const ADMIN_PATH = "/navsankalp-admin-2025";

const TABS = [
  { id: "overview",  icon: "📊", label: "Overview" },
  { id: "listings",  icon: "🏪", label: "Listings" },
  { id: "users",     icon: "👥", label: "Users" },
  { id: "reviews",   icon: "⭐", label: "Reviews" },
  { id: "leads",     icon: "📋", label: "Leads" },
  { id: "plans",     icon: "💎", label: "Plans" },
  { id: "coupons",   icon: "🎟", label: "Coupons" },
];

const ROLES  = ["all", "searcher", "owner", "admin"];
const STATUS = ["all", "pending", "approved", "hidden", "deleted"];
const SORT_L = ["newest", "oldest", "rating", "name"];

function StatCard({ icon, label, value, sub, color }) {
  return (
    <div className={styles.statCard} style={{ borderTop: `3px solid ${color}` }}>
      <div className={styles.statIcon}>{icon}</div>
      <div className={styles.statVal}>{value ?? "—"}</div>
      <div className={styles.statLabel}>{label}</div>
      {sub && <div className={styles.statSub}>{sub}</div>}
    </div>
  );
}

export default function AdminPage() {
  const { user, isAdmin, loading: authLoading } = useAuth();
  const router = useRouter();
  const [tab, setTab] = useState("overview");

  const [analytics, setAnalytics] = useState(null);

  const [listings, setListings]       = useState([]);
  const [listTotal, setListTotal]     = useState(0);
  const [listPage, setListPage]       = useState(1);
  const [listSearch, setListSearch]   = useState("");
  const [listCity, setListCity]       = useState("");
  const [listStatus, setListStatus]   = useState("all");
  const [listSort, setListSort]       = useState("newest");
  const [listLoading, setListLoading] = useState(false);
  const listTimer = useRef(null);

  const [users, setUsers]             = useState([]);
  const [userTotal, setUserTotal]     = useState(0);
  const [userPage, setUserPage]       = useState(1);
  const [userSearch, setUserSearch]   = useState("");
  const [userRole, setUserRole]       = useState("all");
  const [userLoading, setUserLoading] = useState(false);
  const userTimer = useRef(null);

  const [reviews, setReviews]         = useState([]);
  const [revLoading, setRevLoading]   = useState(false);
  const [revFilter, setRevFilter]     = useState("all");

  const [bizModal, setBizModal]       = useState(null);
  const [approvalModal, setApprovalModal] = useState(null);
  const [rejectReason, setRejectReason]   = useState("");

  // ── Plans ──────────────────────────────────────────────
  const [plans, setPlans]           = useState([]);
  const [planForm, setPlanForm]     = useState({ name:"", tagline:"", originalPrice:"", discountedPrice:"", validityDays:365, features:"", badge:"", badgeColor:"#ff6b00", order:0 });
  const [editingPlan, setEditingPlan] = useState(null);
  const [planLoading, setPlanLoading] = useState(false);

  // ── Coupons ────────────────────────────────────────────
  const [coupons, setCoupons]       = useState([]);
  const [couponForm, setCouponForm] = useState({ code:"", description:"", discountType:"flat", discountValue:"", maxDiscount:"", minOrderAmount:"", usageLimit:"", perUserLimit:1, expiresAt:"" });
  const [editingCoupon, setEditingCoupon] = useState(null);
  const [couponLoading, setCouponLoading] = useState(false);

  // ── Pending Leads ──────────────────────────────────────
  const [pendingLeads, setPendingLeads]   = useState([]);
  const [pendingTotal, setPendingTotal]   = useState(0);
  const [pendingPage, setPendingPage]     = useState(1);
  const [pendingStage, setPendingStage]   = useState("all");
  const [pendingContacted, setPendingContacted] = useState("all");
  const [pendingLoading, setPendingLoading]     = useState(false);
  const [contactNote, setContactNote]     = useState("");
  const [contactingId, setContactingId]   = useState(null);

  // ── Auth guard: admin only, redirect non-admin silently to home ──
  useEffect(() => {
    if (authLoading) return;
    if (!user) { router.push(`/login?redirect=${ADMIN_PATH}`); return; }
    if (!isAdmin) { router.push("/"); return; }
  }, [authLoading, user, isAdmin, router]);

  useEffect(() => {
    if (tab !== "overview" || !isAdmin) return;
    api.get("/admin/analytics").then(setAnalytics).catch(() => {});
  }, [tab, isAdmin]);

  const fetchListings = async (page = 1) => {
    setListLoading(true);
    try {
      const params = { page, limit: 15, sort: listSort };
      if (listSearch) params.name = listSearch;
      if (listCity)   params.city = listCity;
      if (listStatus === "pending")  { params.approved = "false"; params.deleted = "false"; }
      if (listStatus === "approved") { params.approved = "true";  params.deleted = "false"; }
      if (listStatus === "hidden")   { params.hidden   = "true";  params.deleted = "false"; }
      if (listStatus === "deleted")  { params.deleted  = "true"; }
      const data = await api.get("/admin/listings", { params });
      setListings(data.listings || []);
      setListTotal(data.total || 0);
      setListPage(page);
    } catch { toast.error("Failed to load listings"); }
    finally { setListLoading(false); }
  };

  useEffect(() => {
    if (tab !== "listings" || !isAdmin) return;
    clearTimeout(listTimer.current);
    listTimer.current = setTimeout(() => fetchListings(1), 400);
  }, [tab, listSearch, listCity, listStatus, listSort, isAdmin]);

  const fetchUsers = async (page = 1) => {
    setUserLoading(true);
    try {
      const params = { page, limit: 15 };
      if (userSearch) params.name = userSearch;
      if (userRole !== "all") params.role = userRole;
      const data = await api.get("/admin/users", { params });
      setUsers(data.users || []);
      setUserTotal(data.total || 0);
      setUserPage(page);
    } catch { toast.error("Failed to load users"); }
    finally { setUserLoading(false); }
  };

  useEffect(() => {
    if (tab !== "users" || !isAdmin) return;
    clearTimeout(userTimer.current);
    userTimer.current = setTimeout(() => fetchUsers(1), 400);
  }, [tab, userSearch, userRole, isAdmin]);

  const fetchReviews = async () => {
    setRevLoading(true);
    try {
      const params = { limit: 30 };
      if (revFilter === "reported") params.reported = "true";
      if (revFilter === "hidden")   params.hidden   = "true";
      const data = await api.get("/admin/reviews", { params });
      setReviews(data.reviews || []);
    } catch { toast.error("Failed to load reviews"); }
    finally { setRevLoading(false); }
  };

  useEffect(() => {
    if (tab !== "reviews" || !isAdmin) return;
    fetchReviews();
  }, [tab, revFilter, isAdmin]);

  const approveListing = async (id, approved, reason) => {
    try {
      await api.put(`/admin/listings/${id}/approve`, { approved, verified: approved, reason });
      toast.success(approved ? "✅ Approved & Nav Verified!" : "❌ Listing rejected");
      fetchListings(listPage);
      setApprovalModal(null);
      setRejectReason("");
    } catch (err) { toast.error(err.message); }
  };

  const featureListing = async (id, featured) => {
    try {
      await api.put(`/admin/listings/${id}/feature`, { featured });
      toast.success(featured ? "⭐ Featured!" : "Feature removed");
      fetchListings(listPage);
    } catch (err) { toast.error(err.message); }
  };

  const hideListing = async (id, hide) => {
    try {
      await api.put(`/admin/listings/${id}/hide`, { hide });
      toast.success(hide ? "🙈 Hidden" : "👁 Visible");
      fetchListings(listPage);
    } catch (err) { toast.error(err.message); }
  };

  const deleteListing = async (id) => {
    if (!confirm("Permanently delete this listing?")) return;
    try {
      await api.delete(`/admin/listings/${id}`);
      toast.success("Listing deleted");
      fetchListings(listPage);
    } catch (err) { toast.error(err.message); }
  };

  const updateUserRole = async (id, role) => {
    try {
      await api.put(`/admin/users/${id}`, { role });
      toast.success(`Role → ${role}`);
      fetchUsers(userPage);
    } catch (err) { toast.error(err.message); }
  };

  const toggleUserActive = async (id, isActive) => {
    try {
      await api.put(`/admin/users/${id}`, { isActive });
      toast.success(isActive ? "User activated" : "User suspended");
      fetchUsers(userPage);
    } catch (err) { toast.error(err.message); }
  };

  const deleteUser = async (id) => {
    if (!confirm("Delete this user?")) return;
    try {
      await api.delete(`/admin/users/${id}`);
      toast.success("User deleted");
      fetchUsers(userPage);
    } catch (err) { toast.error(err.message); }
  };

  const hideReview = async (id, hide) => {
    try {
      await api.put(`/admin/reviews/${id}/hide`, { hide });
      toast.success(hide ? "Review hidden" : "Review visible");
      fetchReviews();
    } catch (err) { toast.error(err.message); }
  };

  const deleteReview = async (id) => {
    if (!confirm("Delete this review?")) return;
    try {
      await api.delete(`/admin/reviews/${id}`);
      toast.success("Review deleted");
      fetchReviews();
    } catch (err) { toast.error(err.message); }
  };

  const openBizModal = async (id) => {
    setBizModal("loading");
    try {
      const data = await api.get(`/admin/listings/${id}`);
      setBizModal(data.listing || data);
    } catch { toast.error("Could not load listing"); setBizModal(null); }
  };

  // ── Plans & Coupons helpers ─────────────────────────────
  const fetchPlans = async () => {
    setPlanLoading(true);
    try { const d = await api.get('/plans'); setPlans(d.plans || []); }
    catch { toast.error("Failed to load plans"); }
    finally { setPlanLoading(false); }
  };
  useEffect(() => { if (tab === "plans" && isAdmin) fetchPlans(); }, [tab, isAdmin]);

  const savePlan = async () => {
    setPlanLoading(true);
    try {
      const body = { ...planForm, features: planForm.features.split('\n').map(s => s.trim()).filter(Boolean) };
      if (editingPlan) { await api.put(`/plans/${editingPlan}`, body); toast.success("Plan updated"); }
      else             { await api.post('/plans', body); toast.success("Plan created"); }
      setEditingPlan(null); setPlanForm({ name:"", tagline:"", originalPrice:"", discountedPrice:"", validityDays:365, features:"", badge:"", badgeColor:"#ff6b00", order:0 });
      fetchPlans();
    } catch (err) { toast.error(err.message); }
    finally { setPlanLoading(false); }
  };

  const deletePlan = async (id) => {
    if (!confirm("Deactivate this plan?")) return;
    try { await api.delete(`/plans/${id}`); toast.success("Plan deactivated"); fetchPlans(); }
    catch (err) { toast.error(err.message); }
  };

  const startEditPlan = (plan) => {
    setEditingPlan(plan._id);
    setPlanForm({ ...plan, features: (plan.features || []).join('\n') });
  };

  const fetchCoupons = async () => {
    setCouponLoading(true);
    try { const d = await api.get('/plans/coupons'); setCoupons(d.coupons || []); }
    catch { toast.error("Failed to load coupons"); }
    finally { setCouponLoading(false); }
  };
  useEffect(() => { if (tab === "coupons" && isAdmin) fetchCoupons(); }, [tab, isAdmin]);

  const saveCoupon = async () => {
    setCouponLoading(true);
    try {
      if (editingCoupon) { await api.put(`/plans/coupons/${editingCoupon}`, couponForm); toast.success("Coupon updated"); }
      else               { await api.post('/plans/coupons', couponForm); toast.success("Coupon created"); }
      setEditingCoupon(null);
      setCouponForm({ code:"", description:"", discountType:"flat", discountValue:"", maxDiscount:"", minOrderAmount:"", usageLimit:"", perUserLimit:1, expiresAt:"" });
      fetchCoupons();
    } catch (err) { toast.error(err.message); }
    finally { setCouponLoading(false); }
  };

  const deleteCoupon = async (id) => {
    if (!confirm("Delete coupon?")) return;
    try { await api.delete(`/plans/coupons/${id}`); toast.success("Deleted"); fetchCoupons(); }
    catch (err) { toast.error(err.message); }
  };

  const startEditCoupon = (c) => { setEditingCoupon(c._id); setCouponForm({ ...c, expiresAt: c.expiresAt ? c.expiresAt.slice(0,10) : "" }); };

  // ── Pending leads helpers ───────────────────────────────
  const fetchPendingLeads = async (page = 1) => {
    setPendingLoading(true);
    try {
      const params = { page, limit: 20 };
      if (pendingStage !== "all")     params.stage       = pendingStage;
      if (pendingContacted !== "all") params.isContacted = pendingContacted;
      const d = await api.get('/payments/pending', { params });
      setPendingLeads(d.pendingLeads || []);
      setPendingTotal(d.total || 0);
      setPendingPage(page);
    } catch { toast.error("Failed to load leads"); }
    finally { setPendingLoading(false); }
  };
  useEffect(() => { if (tab === "leads" && isAdmin) fetchPendingLeads(1); }, [tab, pendingStage, pendingContacted, isAdmin]);

  const markContacted = async (id) => {
    try {
      await api.put(`/payments/pending/${id}/contact`, { notes: contactNote });
      toast.success("Marked as contacted");
      setContactingId(null); setContactNote("");
      fetchPendingLeads(pendingPage);
    } catch (err) { toast.error(err.message); }
  };

  if (authLoading || !user || !isAdmin) return null;

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>🛡 Admin Panel</h1>
          <p className={styles.sub}>Full control · Nav Sankalp platform</p>
        </div>
        <div className={styles.adminBadge}>👑 {user.name}</div>
      </div>

      <div className={styles.tabs}>
        {TABS.map(t => (
          <button key={t.id} className={`${styles.tab} ${tab === t.id ? styles.tabActive : ""}`} onClick={() => setTab(t.id)}>
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {/* ── OVERVIEW ── */}
      {tab === "overview" && (
        <div>
          <div className={styles.statsGrid}>
            <StatCard icon="👥" label="Total Users"      value={analytics?.totalUsers}     sub={`+${analytics?.newUsersThisWeek ?? 0} this week`} color="#1B3A6B" />
            <StatCard icon="✅" label="Active Users"     value={analytics?.activeUsers}     color="#16a34a" />
            <StatCard icon="🏪" label="Total Listings"   value={analytics?.totalListings}   sub={`+${analytics?.newListingsThisWeek ?? 0} this week`} color="#E8763A" />
            <StatCard icon="⏳" label="Pending Approval" value={analytics?.pendingListings} color="#f59e0b" />
            <StatCard icon="🙈" label="Hidden Listings"  value={analytics?.hiddenListings}  color="#6b7280" />
            <StatCard icon="⭐" label="Total Reviews"    value={analytics?.totalReviews}    sub={analytics?.reportedReviews ? `${analytics.reportedReviews} reported` : ""} color="#7C3AED" />
            <StatCard icon="📩" label="Total Leads"      value={analytics?.totalLeads}      color="#0284C7" />
            <StatCard icon="📅" label="Total Bookings"   value={analytics?.totalBookings}   color="#C026D3" />
          </div>
          <div className={styles.quickActions}>
            <h3 className={styles.secHead}>Quick Actions</h3>
            <div className={styles.qaRow}>
              <button className={styles.qaBtn} onClick={() => { setTab("listings"); setTimeout(() => setListStatus("pending"), 100); }}>
                ⏳ Pending ({analytics?.pendingListings ?? 0})
              </button>
              <button className={styles.qaBtn} onClick={() => { setTab("reviews"); setTimeout(() => setRevFilter("reported"), 100); }}>
                🚨 Reported Reviews ({analytics?.reportedReviews ?? 0})
              </button>
              <button className={styles.qaBtn} onClick={() => setTab("users")}>👥 Manage Users</button>
              <button className={styles.qaBtnSec} onClick={() => api.get("/admin/analytics").then(setAnalytics).catch(() => {})}>🔄 Refresh</button>
            </div>
          </div>
        </div>
      )}

      {/* ── LISTINGS ── */}
      {tab === "listings" && (
        <div>
          <div className={styles.filterRow}>
            <input className={styles.search} placeholder="🔍 Search by name…" value={listSearch} onChange={e => setListSearch(e.target.value)} />
            <input className={styles.search} placeholder="🏙 City…" value={listCity} onChange={e => setListCity(e.target.value)} style={{ maxWidth: 140 }} />
            <select className={styles.sel} value={listStatus} onChange={e => setListStatus(e.target.value)}>
              {STATUS.map(s => <option key={s} value={s}>{s === "all" ? "All Status" : s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
            </select>
            <select className={styles.sel} value={listSort} onChange={e => setListSort(e.target.value)}>
              {SORT_L.map(s => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
            </select>
          </div>
          <div className={styles.tableHdr}>
            <span>{listTotal} listings</span>
            {listLoading && <span className={styles.spin}>Loading…</span>}
          </div>
          <div className={styles.table}>
            <div className={styles.thead}>
              <span>Business</span><span>Owner</span><span>City</span><span>Status</span><span>Rating</span><span>Actions</span>
            </div>
            {listings.map(l => (
              <div key={l._id} className={styles.trow}>
                <div className={styles.tcell}>
                  <button className={styles.listingName} onClick={() => openBizModal(l._id)}>{l.name}</button>
                  <div className={styles.listingMeta}>{l.category?.replace(/-/g," ")} · {l.subcategory}</div>
                </div>
                <div className={styles.tcell}>
                  <div className={styles.ownerName}>{l.owner?.name || "—"}</div>
                  <div className={styles.ownerPhone}>{l.owner?.phone || l.owner?.email || ""}</div>
                </div>
                <div className={styles.tcell}>{l.address?.city || "—"}</div>
                <div className={styles.tcell}>
                  <div className={styles.statusFlags}>
                    {l.isApproved ? <span className={styles.badgeGreen}>✓ Approved</span> : <span className={styles.badgeOrange}>⏳ Pending</span>}
                    {l.isHidden  && <span className={styles.badgeGray}>🙈 Hidden</span>}
                    {l.isDeleted && <span className={styles.badgeRed}>🗑 Deleted</span>}
                    {l.featured  && <span className={styles.badgePurple}>⭐ Featured</span>}
                  </div>
                </div>
                <div className={styles.tcell}>{l.rating ? `★ ${l.rating.toFixed(1)} (${l.reviewCount})` : "—"}</div>
                <div className={`${styles.tcell} ${styles.actions}`}>
                  <button className={styles.actBtn} onClick={() => openBizModal(l._id)} title="Full view">👁</button>
                  <button className={styles.actBtn} onClick={() => window.open(`/listing/${l._id}`, "_blank")} title="Public page">🔗</button>
                  {!l.isApproved && !l.isDeleted && <button className={`${styles.actBtn} ${styles.green}`} onClick={() => setApprovalModal(l)} title="Approve">✅</button>}
                  {l.isApproved  && !l.isDeleted && <button className={`${styles.actBtn} ${styles.red}`}   onClick={() => setApprovalModal({ ...l, _reject: true })} title="Reject">❌</button>}
                  <button className={styles.actBtn} onClick={() => featureListing(l._id, !l.featured)} title={l.featured ? "Unfeature" : "Feature"}>{l.featured ? "★" : "☆"}</button>
                  <button className={styles.actBtn} onClick={() => hideListing(l._id, !l.isHidden)} title={l.isHidden ? "Unhide" : "Hide"}>{l.isHidden ? "👁" : "🙈"}</button>
                  {!l.isDeleted && <button className={`${styles.actBtn} ${styles.red}`} onClick={() => deleteListing(l._id)} title="Delete">🗑</button>}
                </div>
              </div>
            ))}
            {!listLoading && listings.length === 0 && <div className={styles.empty}>No listings found</div>}
          </div>
          {listTotal > 15 && (
            <div className={styles.pages}>
              {Array.from({ length: Math.ceil(listTotal / 15) }, (_, i) => i + 1)
                .slice(Math.max(0, listPage - 3), listPage + 2)
                .map(p => <button key={p} className={`${styles.pageBtn} ${p === listPage ? styles.pageBtnActive : ""}`} onClick={() => fetchListings(p)}>{p}</button>)}
            </div>
          )}
        </div>
      )}

      {/* ── USERS ── */}
      {tab === "users" && (
        <div>
          <div className={styles.filterRow}>
            <input className={styles.search} placeholder="🔍 Search name or phone…" value={userSearch} onChange={e => setUserSearch(e.target.value)} />
            <select className={styles.sel} value={userRole} onChange={e => setUserRole(e.target.value)}>
              {ROLES.map(r => <option key={r} value={r}>{r === "all" ? "All Roles" : r.charAt(0).toUpperCase() + r.slice(1)}</option>)}
            </select>
          </div>
          <div className={styles.tableHdr}>
            <span>{userTotal} users</span>
            {userLoading && <span className={styles.spin}>Loading…</span>}
          </div>
          <div className={styles.table}>
            <div className={styles.thead} style={{ gridTemplateColumns: "2fr 1fr 1fr 1fr 1.5fr" }}>
              <span>User</span><span>Role</span><span>Status</span><span>Joined</span><span>Actions</span>
            </div>
            {users.map(u => (
              <div key={u._id} className={styles.trow} style={{ gridTemplateColumns: "2fr 1fr 1fr 1fr 1.5fr" }}>
                <div className={styles.tcell}>
                  <div className={styles.ownerName}>{u.name}</div>
                  <div className={styles.ownerPhone}>{u.phone || u.email || "—"}</div>
                </div>
                <div className={styles.tcell}>
                  <select className={styles.roleSelect} value={u.role} onChange={e => updateUserRole(u._id, e.target.value)}>
                    <option value="searcher">Searcher</option>
                    <option value="owner">Owner</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
                <div className={styles.tcell}>
                  {u.isActive ? <span className={styles.badgeGreen}>Active</span> : <span className={styles.badgeRed}>Suspended</span>}
                </div>
                <div className={styles.tcell}>
                  {new Date(u.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "2-digit" })}
                </div>
                <div className={`${styles.tcell} ${styles.actions}`}>
                  <button
                    className={`${styles.actBtn} ${u.isActive ? styles.red : styles.green}`}
                    onClick={() => toggleUserActive(u._id, !u.isActive)}
                    title={u.isActive ? "Suspend" : "Activate"}
                  >{u.isActive ? "🚫" : "✅"}</button>
                  {u.role === "owner" && (
                    <button className={styles.actBtn} title="View listings"
                      onClick={() => { setTab("listings"); setTimeout(() => { setListStatus("all"); setListSearch(u.name); }, 150); }}>🏪</button>
                  )}
                  <button className={`${styles.actBtn} ${styles.red}`} onClick={() => deleteUser(u._id)} title="Delete">🗑</button>
                </div>
              </div>
            ))}
            {!userLoading && users.length === 0 && <div className={styles.empty}>No users found</div>}
          </div>
          {userTotal > 15 && (
            <div className={styles.pages}>
              {Array.from({ length: Math.ceil(userTotal / 15) }, (_, i) => i + 1)
                .slice(Math.max(0, userPage - 3), userPage + 2)
                .map(p => <button key={p} className={`${styles.pageBtn} ${p === userPage ? styles.pageBtnActive : ""}`} onClick={() => fetchUsers(p)}>{p}</button>)}
            </div>
          )}
        </div>
      )}

      {/* ── REVIEWS ── */}
      {tab === "reviews" && (
        <div>
          <div className={styles.filterRow}>
            {["all","reported","hidden"].map(f => (
              <button key={f} className={`${styles.fpill} ${revFilter === f ? styles.fpillOn : ""}`} onClick={() => setRevFilter(f)}>
                {f === "all" ? "All Reviews" : f === "reported" ? "🚨 Reported" : "🙈 Hidden"}
              </button>
            ))}
          </div>
          {revLoading ? <div className={styles.spin} style={{ padding: 24 }}>Loading…</div> : (
            <div className={styles.revList}>
              {reviews.map(r => (
                <div key={r._id} className={styles.revCard}>
                  <div className={styles.revTop}>
                    <div>
                      <span className={styles.revUser}>{r.user?.name || "Anonymous"}</span>
                      <span className={styles.revListing}> → {r.listing?.name}</span>
                    </div>
                    <div className={styles.revRating}>{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</div>
                  </div>
                  <p className={styles.revText}>{r.text}</p>
                  <div className={styles.revActions}>
                    {r.isReported && <span className={styles.badgeRed}>🚨 Reported</span>}
                    {r.isHidden   && <span className={styles.badgeGray}>🙈 Hidden</span>}
                    <span className={styles.revDate}>{new Date(r.createdAt).toLocaleDateString("en-IN")}</span>
                    <button className={styles.actBtn} onClick={() => hideReview(r._id, !r.isHidden)}>{r.isHidden ? "👁 Show" : "🙈 Hide"}</button>
                    <button className={`${styles.actBtn} ${styles.red}`} onClick={() => deleteReview(r._id)}>🗑 Delete</button>
                  </div>
                </div>
              ))}
              {reviews.length === 0 && <div className={styles.empty}>No reviews found</div>}
            </div>
          )}
        </div>
      )}

      {/* ── LEADS (Pending Listing Applications) ── */}
      {tab === "leads" && (
        <div>
          <div className={styles.filterRow}>
            <select className={styles.sel} value={pendingStage} onChange={e => setPendingStage(e.target.value)}>
              <option value="all">All Stages</option>
              <option value="contact">Contact Only</option>
              <option value="plan_selected">Plan Selected</option>
              <option value="details_filled">Details Filled</option>
              <option value="payment_initiated">Payment Initiated</option>
              <option value="payment_failed">Payment Failed</option>
              <option value="completed">Completed ✅</option>
            </select>
            <select className={styles.sel} value={pendingContacted} onChange={e => setPendingContacted(e.target.value)}>
              <option value="all">All</option>
              <option value="false">Not Contacted</option>
              <option value="true">Contacted</option>
            </select>
          </div>
          <div className={styles.tableHdr}><span>{pendingTotal} leads</span>{pendingLoading && <span className={styles.spin}>Loading…</span>}</div>
          <div className={styles.table}>
            <div className={styles.thead} style={{ gridTemplateColumns:"2fr 1.2fr 1.2fr 1fr 1.2fr" }}>
              <span>Contact</span><span>Stage</span><span>Plan</span><span>Contacted</span><span>Actions</span>
            </div>
            {pendingLeads.map(l => (
              <div key={l._id} className={styles.trow} style={{ gridTemplateColumns:"2fr 1.2fr 1.2fr 1fr 1.2fr" }}>
                <div className={styles.tcell}>
                  <div className={styles.ownerName}>{l.leadName || l.user?.name || "—"}</div>
                  <div className={styles.ownerPhone}>{l.leadPhone || l.user?.phone || "—"}</div>
                  <div className={styles.ownerPhone} style={{ fontSize:10 }}>{l.leadEmail || l.user?.email || ""}</div>
                </div>
                <div className={styles.tcell}>
                  <span className={`${styles.badge} ${l.stage === "completed" ? styles.badgeGreen : l.stage === "payment_failed" ? styles.badgeRed : styles.badgeBlue}`}>
                    {l.stage?.replace(/_/g," ")}
                  </span>
                </div>
                <div className={styles.tcell}>{l.plan ? `${l.plan.name} ₹${l.plan.discountedPrice}` : "—"}</div>
                <div className={styles.tcell}>{l.isContacted ? <span className={styles.badgeGreen}>✅</span> : <span className={styles.badgeGray}>No</span>}</div>
                <div className={`${styles.tcell} ${styles.actions}`}>
                  {l.listing && (
                    <button className={styles.actBtn} title="View listing" onClick={() => openBizModal(l.listing._id || l.listing)}>🏪</button>
                  )}
                  {contactingId === l._id ? (
                    <div style={{ display:"flex", gap:4 }}>
                      <input style={{ fontSize:11, padding:"2px 6px", border:"1px solid var(--border)", borderRadius:6, width:120 }}
                        placeholder="Note (optional)" value={contactNote} onChange={e => setContactNote(e.target.value)} />
                      <button className={`${styles.actBtn} ${styles.green}`} onClick={() => markContacted(l._id)}>✓</button>
                      <button className={styles.actBtn} onClick={() => setContactingId(null)}>✕</button>
                    </div>
                  ) : (
                    !l.isContacted && <button className={styles.actBtn} onClick={() => setContactingId(l._id)} title="Mark contacted">📞</button>
                  )}
                </div>
              </div>
            ))}
            {!pendingLoading && pendingLeads.length === 0 && <div className={styles.empty}>No leads found</div>}
          </div>
          {pendingTotal > 20 && (
            <div className={styles.pages}>
              {Array.from({ length: Math.ceil(pendingTotal / 20) }, (_, i) => i + 1)
                .slice(Math.max(0, pendingPage - 3), pendingPage + 2)
                .map(p => <button key={p} className={`${styles.pageBtn} ${p === pendingPage ? styles.pageBtnActive : ""}`} onClick={() => fetchPendingLeads(p)}>{p}</button>)}
            </div>
          )}
        </div>
      )}

      {/* ── PLANS ── */}
      {tab === "plans" && (
        <div>
          <div className={styles.adminFormCard}>
            <h3 className={styles.adminFormTitle}>{editingPlan ? "✏️ Edit Plan" : "➕ New Plan"}</h3>
            <div className={styles.adminFormGrid}>
              <div><label className={styles.adminLabel}>Name *</label><input className={styles.adminInput} value={planForm.name} onChange={e => setPlanForm(p => ({ ...p, name: e.target.value }))} placeholder="Premium Listing" /></div>
              <div><label className={styles.adminLabel}>Tagline</label><input className={styles.adminInput} value={planForm.tagline} onChange={e => setPlanForm(p => ({ ...p, tagline: e.target.value }))} placeholder="Everything you need to grow" /></div>
              <div><label className={styles.adminLabel}>Original Price (₹) *</label><input className={styles.adminInput} type="number" value={planForm.originalPrice} onChange={e => setPlanForm(p => ({ ...p, originalPrice: e.target.value }))} placeholder="4999" /></div>
              <div><label className={styles.adminLabel}>Discounted Price (₹) *</label><input className={styles.adminInput} type="number" value={planForm.discountedPrice} onChange={e => setPlanForm(p => ({ ...p, discountedPrice: e.target.value }))} placeholder="1999" /></div>
              <div><label className={styles.adminLabel}>Validity (days)</label><input className={styles.adminInput} type="number" value={planForm.validityDays} onChange={e => setPlanForm(p => ({ ...p, validityDays: e.target.value }))} /></div>
              <div><label className={styles.adminLabel}>Badge text</label><input className={styles.adminInput} value={planForm.badge} onChange={e => setPlanForm(p => ({ ...p, badge: e.target.value }))} placeholder="Most Popular" /></div>
              <div><label className={styles.adminLabel}>Badge color</label><input className={styles.adminInput} type="color" value={planForm.badgeColor} onChange={e => setPlanForm(p => ({ ...p, badgeColor: e.target.value }))} /></div>
              <div><label className={styles.adminLabel}>Display order</label><input className={styles.adminInput} type="number" value={planForm.order} onChange={e => setPlanForm(p => ({ ...p, order: e.target.value }))} /></div>
            </div>
            <div><label className={styles.adminLabel}>Features (one per line)</label>
              <textarea className={styles.adminInput} rows={4} value={planForm.features} onChange={e => setPlanForm(p => ({ ...p, features: e.target.value }))} placeholder={"1 year listing\nUnlimited photo uploads\nBooking management"} />
            </div>
            <div style={{ display:"flex", gap:10, marginTop:12 }}>
              <button className={styles.modalBtn} style={{ background:"var(--orange)" }} onClick={savePlan} disabled={planLoading}>{planLoading ? "Saving…" : editingPlan ? "Update Plan" : "Create Plan"}</button>
              {editingPlan && <button className={styles.modalBtn} style={{ background:"#6b7280" }} onClick={() => { setEditingPlan(null); setPlanForm({ name:"", tagline:"", originalPrice:"", discountedPrice:"", validityDays:365, features:"", badge:"", badgeColor:"#ff6b00", order:0 }); }}>Cancel</button>}
            </div>
          </div>

          <div style={{ marginTop:24 }}>
            {plans.map(plan => (
              <div key={plan._id} className={styles.planAdminRow}>
                <div>
                  <strong>{plan.name}</strong>
                  {plan.badge && <span className={styles.badgeBlue} style={{ marginLeft:8 }}>{plan.badge}</span>}
                  <div style={{ fontSize:12, color:"var(--muted)", marginTop:2 }}>{plan.tagline}</div>
                </div>
                <div style={{ fontSize:13 }}>
                  <s style={{ color:"var(--muted)" }}>₹{plan.originalPrice}</s>
                  {" → "}
                  <strong style={{ color:"var(--orange)" }}>₹{plan.discountedPrice}</strong>
                  <span style={{ fontSize:11, color:"var(--muted)", marginLeft:8 }}>· {plan.validityDays}d</span>
                </div>
                <div style={{ fontSize:11, color:"var(--muted)" }}>{(plan.features || []).join(" · ")}</div>
                <div style={{ display:"flex", gap:8 }}>
                  <button className={styles.actBtn} onClick={() => startEditPlan(plan)}>✏️</button>
                  <button className={`${styles.actBtn} ${styles.red}`} onClick={() => deletePlan(plan._id)}>🗑</button>
                </div>
              </div>
            ))}
            {plans.length === 0 && !planLoading && <div className={styles.empty}>No plans yet — create one above</div>}
          </div>
        </div>
      )}

      {/* ── COUPONS ── */}
      {tab === "coupons" && (
        <div>
          <div className={styles.adminFormCard}>
            <h3 className={styles.adminFormTitle}>{editingCoupon ? "✏️ Edit Coupon" : "➕ New Coupon"}</h3>
            <div className={styles.adminFormGrid}>
              <div><label className={styles.adminLabel}>Code *</label><input className={styles.adminInput} value={couponForm.code} onChange={e => setCouponForm(p => ({ ...p, code: e.target.value.toUpperCase() }))} placeholder="LAUNCH50" /></div>
              <div><label className={styles.adminLabel}>Description</label><input className={styles.adminInput} value={couponForm.description} onChange={e => setCouponForm(p => ({ ...p, description: e.target.value }))} placeholder="Launch offer — ₹500 off" /></div>
              <div>
                <label className={styles.adminLabel}>Discount Type</label>
                <select className={styles.adminInput} value={couponForm.discountType} onChange={e => setCouponForm(p => ({ ...p, discountType: e.target.value }))}>
                  <option value="flat">Flat (₹)</option>
                  <option value="percent">Percent (%)</option>
                </select>
              </div>
              <div><label className={styles.adminLabel}>Discount Value *</label><input className={styles.adminInput} type="number" value={couponForm.discountValue} onChange={e => setCouponForm(p => ({ ...p, discountValue: e.target.value }))} placeholder={couponForm.discountType === "flat" ? "500" : "20"} /></div>
              {couponForm.discountType === "percent" && (
                <div><label className={styles.adminLabel}>Max Discount (₹)</label><input className={styles.adminInput} type="number" value={couponForm.maxDiscount} onChange={e => setCouponForm(p => ({ ...p, maxDiscount: e.target.value }))} placeholder="1000" /></div>
              )}
              <div><label className={styles.adminLabel}>Min Order (₹)</label><input className={styles.adminInput} type="number" value={couponForm.minOrderAmount} onChange={e => setCouponForm(p => ({ ...p, minOrderAmount: e.target.value }))} placeholder="0" /></div>
              <div><label className={styles.adminLabel}>Usage Limit (blank = unlimited)</label><input className={styles.adminInput} type="number" value={couponForm.usageLimit} onChange={e => setCouponForm(p => ({ ...p, usageLimit: e.target.value }))} /></div>
              <div><label className={styles.adminLabel}>Per User Limit</label><input className={styles.adminInput} type="number" value={couponForm.perUserLimit} onChange={e => setCouponForm(p => ({ ...p, perUserLimit: e.target.value }))} /></div>
              <div><label className={styles.adminLabel}>Expires At</label><input className={styles.adminInput} type="date" value={couponForm.expiresAt} onChange={e => setCouponForm(p => ({ ...p, expiresAt: e.target.value }))} /></div>
            </div>
            <div style={{ display:"flex", gap:10, marginTop:12 }}>
              <button className={styles.modalBtn} style={{ background:"var(--orange)" }} onClick={saveCoupon} disabled={couponLoading}>{couponLoading ? "Saving…" : editingCoupon ? "Update Coupon" : "Create Coupon"}</button>
              {editingCoupon && <button className={styles.modalBtn} style={{ background:"#6b7280" }} onClick={() => { setEditingCoupon(null); setCouponForm({ code:"", description:"", discountType:"flat", discountValue:"", maxDiscount:"", minOrderAmount:"", usageLimit:"", perUserLimit:1, expiresAt:"" }); }}>Cancel</button>}
            </div>
          </div>

          <div style={{ marginTop:24 }}>
            <div className={styles.thead} style={{ gridTemplateColumns:"1.5fr 2fr 1fr 1fr 1fr 1fr" }}>
              <span>Code</span><span>Description</span><span>Discount</span><span>Used</span><span>Expires</span><span>Actions</span>
            </div>
            {coupons.map(c => (
              <div key={c._id} className={styles.trow} style={{ gridTemplateColumns:"1.5fr 2fr 1fr 1fr 1fr 1fr" }}>
                <div className={styles.tcell}><strong style={{ fontFamily:"monospace", letterSpacing:1 }}>{c.code}</strong></div>
                <div className={styles.tcell}>{c.description || "—"}</div>
                <div className={styles.tcell}>{c.discountType === "flat" ? `₹${c.discountValue}` : `${c.discountValue}%`}</div>
                <div className={styles.tcell}>{c.usedCount}{c.usageLimit ? `/${c.usageLimit}` : ""}</div>
                <div className={styles.tcell}>{c.expiresAt ? new Date(c.expiresAt).toLocaleDateString("en-IN") : "Never"}</div>
                <div className={`${styles.tcell} ${styles.actions}`}>
                  <button className={styles.actBtn} onClick={() => startEditCoupon(c)}>✏️</button>
                  <button className={`${styles.actBtn} ${styles.red}`} onClick={() => deleteCoupon(c._id)}>🗑</button>
                </div>
              </div>
            ))}
            {coupons.length === 0 && !couponLoading && <div className={styles.empty}>No coupons yet</div>}
          </div>
        </div>
      )}

      {/* ── BUSINESS DETAIL MODAL ── */}
      {bizModal && (
        <div className={styles.overlay} onClick={() => setBizModal(null)}>
          <div className={styles.modal} onClick={e => e.stopPropagation()}>
            {bizModal === "loading" ? (
              <div className={styles.modalLoading}>Loading business data…</div>
            ) : (
              <>
                <div className={styles.modalHead}>
                  <div>
                    <h2 className={styles.modalTitle}>{bizModal.name}</h2>
                    <p className={styles.modalSub}>{bizModal.category?.replace(/-/g," ")} · {bizModal.address?.city}</p>
                  </div>
                  <button className={styles.modalClose} onClick={() => setBizModal(null)}>✕</button>
                </div>
                <div className={styles.bizGrid}>
                  <div>
                    <div className={styles.bizSection}>
                      <h4 className={styles.bizSecHead}>📋 Business Info</h4>
                      <div className={styles.bizRow}><span>Owner</span><span>{bizModal.owner?.name} ({bizModal.owner?.phone || bizModal.owner?.email})</span></div>
                      <div className={styles.bizRow}><span>Phone</span><span>{bizModal.phone || "—"}</span></div>
                      <div className={styles.bizRow}><span>WhatsApp</span><span>{bizModal.whatsapp || "—"}</span></div>
                      <div className={styles.bizRow}><span>Email</span><span>{bizModal.email || "—"}</span></div>
                      <div className={styles.bizRow}><span>Website</span><span>{bizModal.website || "—"}</span></div>
                      <div className={styles.bizRow}><span>Address</span><span>{[bizModal.address?.line1, bizModal.address?.line2, bizModal.address?.city, bizModal.address?.pincode].filter(Boolean).join(", ")}</span></div>
                    </div>
                    <div className={styles.bizSection}>
                      <h4 className={styles.bizSecHead}>📊 Analytics</h4>
                      <div className={styles.bizRow}><span>Views</span><span>{bizModal.viewCount ?? 0}</span></div>
                      <div className={styles.bizRow}><span>Call Clicks</span><span>{bizModal.callClicks ?? 0}</span></div>
                      <div className={styles.bizRow}><span>WhatsApp Clicks</span><span>{bizModal.whatsappClicks ?? 0}</span></div>
                      <div className={styles.bizRow}><span>Rating</span><span>{bizModal.rating ? `★ ${bizModal.rating.toFixed(1)} (${bizModal.reviewCount} reviews)` : "No ratings yet"}</span></div>
                    </div>
                    {bizModal.description && (
                      <div className={styles.bizSection}>
                        <h4 className={styles.bizSecHead}>📝 Description</h4>
                        <p className={styles.bizDesc}>{bizModal.description}</p>
                      </div>
                    )}
                  </div>
                  <div>
                    <div className={styles.bizSection}>
                      <h4 className={styles.bizSecHead}>🏷 Status & Flags</h4>
                      <div className={styles.bizRow}><span>Approved</span><span>{bizModal.isApproved ? "✅ Yes" : "❌ No"}</span></div>
                      <div className={styles.bizRow}><span>Featured</span><span>{bizModal.featured ? "⭐ Yes" : "—"}</span></div>
                      <div className={styles.bizRow}><span>Hidden</span><span>{bizModal.isHidden ? "🙈 Yes" : "—"}</span></div>
                      <div className={styles.bizRow}><span>Active</span><span>{bizModal.isActive ? "✅ Yes" : "❌ No"}</span></div>
                      <div className={styles.bizRow}><span>Booking</span><span>{bizModal.bookingEnabled ? "✅ Enabled" : "—"}</span></div>
                      <div className={styles.bizRow}><span>Home Visit</span><span>{bizModal.homeVisit ? "✅ Yes" : "—"}</span></div>
                    </div>
                    {bizModal.offer?.text && (
                      <div className={styles.bizSection}>
                        <h4 className={styles.bizSecHead}>🏷 Active Offer</h4>
                        <div className={styles.bizRow}><span>Offer</span><span>{bizModal.offer.text}</span></div>
                        {bizModal.offer.expiresAt && <div className={styles.bizRow}><span>Expires</span><span>{new Date(bizModal.offer.expiresAt).toLocaleDateString("en-IN")}</span></div>}
                      </div>
                    )}
                    {bizModal.adminNotes && (
                      <div className={styles.bizSection}>
                        <h4 className={styles.bizSecHead}>📌 Admin Notes</h4>
                        <p className={styles.bizDesc}>{bizModal.adminNotes}</p>
                      </div>
                    )}
                  </div>
                </div>
                <div className={styles.modalActions}>
                  {!bizModal.isApproved && <button className={styles.modalBtn} style={{ background:"#16a34a" }} onClick={() => { approveListing(bizModal._id, true); setBizModal(null); }}>✅ Approve & Nav Verify</button>}
                  {bizModal.isApproved  && <button className={styles.modalBtn} style={{ background:"#dc2626" }} onClick={() => { setApprovalModal({ ...bizModal, _reject: true }); setBizModal(null); }}>❌ Revoke Approval</button>}
                  <button className={styles.modalBtn} style={{ background: bizModal.featured ? "#6b7280" : "#7C3AED" }} onClick={() => { featureListing(bizModal._id, !bizModal.featured); setBizModal(null); }}>
                    {bizModal.featured ? "Remove Featured" : "⭐ Set Featured"}
                  </button>
                  <button className={styles.modalBtn} style={{ background:"#1B3A6B" }} onClick={() => window.open(`/listing/${bizModal._id}`, "_blank")}>🔗 Public Page</button>
                  <button className={styles.modalBtn} style={{ background:"#6b7280" }} onClick={() => setBizModal(null)}>Close</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ── APPROVE / REJECT MODAL ── */}
      {approvalModal && (
        <div className={styles.overlay} onClick={() => setApprovalModal(null)}>
          <div className={styles.smallModal} onClick={e => e.stopPropagation()}>
            <h3 className={styles.modalTitle}>{approvalModal._reject ? "❌ Reject Listing" : "✅ Approve Listing"}</h3>
            <p className={styles.modalSub}>{approvalModal.name}</p>
            {approvalModal._reject && (
              <div style={{ marginTop: 12 }}>
                <label style={{ fontSize:11, fontWeight:700, color:"var(--navy)", display:"block", marginBottom:6 }}>Rejection Reason</label>
                <textarea rows={3} className={styles.rejectInput} placeholder="e.g. Incomplete info, duplicate…" value={rejectReason} onChange={e => setRejectReason(e.target.value)} />
              </div>
            )}
            <div className={styles.modalActions} style={{ marginTop:16, padding:0, border:"none" }}>
              <button className={styles.modalBtn} style={{ background:"#6b7280" }} onClick={() => setApprovalModal(null)}>Cancel</button>
              <button className={styles.modalBtn} style={{ background: approvalModal._reject ? "#dc2626" : "#16a34a" }}
                onClick={() => approveListing(approvalModal._id, !approvalModal._reject, rejectReason)}>
                {approvalModal._reject ? "Reject" : "Approve & Nav Verify"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
