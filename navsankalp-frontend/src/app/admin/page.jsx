"use client";
import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { useAuth } from "@/context/AuthContext";
import api from "@/lib/api";
import toast from "react-hot-toast";
import styles from "./page.module.css";
import Loader from "@/components/ui/Loader";

const LocationPicker = dynamic(() => import("@/components/map/LocationPicker"), { ssr: false });
const ADMIN_PATH = "/admin";

const TABS = [
  { id: "overview",  icon: "📊", label: "Overview" },
  { id: "listings",  icon: "🏪", label: "Listings" },
  { id: "offers",    icon: "🏷", label: "Offers" },
  { id: "users",     icon: "👥", label: "Users" },
  { id: "reviews",   icon: "⭐", label: "Reviews" },
  { id: "leads",     icon: "📋", label: "Leads" },
  { id: "plans",     icon: "💎", label: "Plans" },
  { id: "coupons",   icon: "🎟", label: "Coupons" },
  { id: "uiconfig",  icon: "🎨", label: "UI Config" },
  { id: "intent",    icon: "🧠", label: "Search Intel" },
  { id: "payments",  icon: "💳", label: "Payments" },
  { id: "support",   icon: "🎫", label: "Support" },
];

const ROLES  = ["all", "searcher", "owner", "admin"];
const STATUS = ["all", "pending", "approved", "re_edited", "pending_photos", "hidden", "deleted"];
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

  // ── Free listing creation ──────────────────────────────
  const [freeListingModal, setFreeListingModal] = useState(false);
  const [freeListingForm, setFreeListingForm]   = useState({
    ownerPhone: "", ownerEmail: "",
    name: "", category: "", subcategories: [],
    phone: "", altPhone: "", email: "", website: "", whatsapp: "", googleMapLink: "",
    description: "", tags: "",
    address: { line1: "", line2: "", city: "", state: "", pincode: "" },
  });
  const [freeListingPhotos, setFreeListingPhotos]   = useState([]);
  const [freeListingLoading, setFreeListingLoading] = useState(false);
  const [freeListingCats, setFreeListingCats]       = useState([]);
  const [freePinCoords, setFreePinCoords]           = useState(null);

  // Offers management state
  const [adminOffers, setAdminOffers]     = useState([]);
  const [offersLoading, setOffersLoading] = useState(false);

  // UI Config state
  const [catConfig, setCatConfig]         = useState(null);
  const [catSaving, setCatSaving]         = useState(false);
  const [expandedCat, setExpandedCat]     = useState(null);
  // add-category modal
  const [newCat, setNewCat]               = useState(null); // null | {}
  // edit-category modal
  const [editCat, setEditCat]             = useState(null); // null | cat obj
  // add/edit subcategory inline
  const [newSubSlug, setNewSubSlug]       = useState(null); // slug of cat getting new sub
  const [newSubVal, setNewSubVal]         = useState("");
  const [editSubKey, setEditSubKey]       = useState(null); // {slug, name}
  const [editSubVal, setEditSubVal]       = useState("");

  // ── Featured listing time-limit ────────────────────────
  const [featureModal, setFeatureModal] = useState(null); // { id, name, featured, featuredUntil }
  const [featuredUntilInput, setFeaturedUntilInput] = useState("");

  // ── Plans ──────────────────────────────────────────────
  const [plans, setPlans]             = useState([]);
  const [planForm, setPlanForm]       = useState({ name:"", tagline:"", originalPrice:"", discountedPrice:"", features:"", badge:"", badgeColor:"#ff6b00", order:0 });
  const [editingPlan, setEditingPlan] = useState(null);
  const [planLoading, setPlanLoading] = useState(false);

  // ── Coupons ────────────────────────────────────────────
  const [coupons, setCoupons]         = useState([]);
  const [couponForm, setCouponForm]   = useState({ code:"", description:"", discountType:"flat", discountValue:"", maxDiscount:"", minOrderAmount:"", usageLimit:"", perUserLimit:1, expiresAt:"" });
  const [editingCoupon, setEditingCoupon] = useState(null);
  const [couponLoading, setCouponLoading] = useState(false);

  // ── Pending Leads ──────────────────────────────────────
  const [pendingLeads, setPendingLeads]   = useState([]);
  const [pendingTotal, setPendingTotal]   = useState(0);
  const [pendingPage, setPendingPage]     = useState(1);
  const [pendingStage, setPendingStage]   = useState("all");
  const [pendingContacted, setPendingContacted] = useState("all");
  const [pendingHasAbandoned, setPendingHasAbandoned] = useState("all");
  const [pendingLoading, setPendingLoading]     = useState(false);
  const [contactNote, setContactNote]     = useState("");
  const [contactingId, setContactingId]   = useState(null);

  // ── Payments ───────────────────────────────────────────
  const [payments, setPayments]           = useState([]);
  const [payTotal, setPayTotal]           = useState(0);
  const [payPage, setPayPage]             = useState(1);
  const [payStatus, setPayStatus]         = useState("all");
  const [payLoading, setPayLoading]       = useState(false);
  const [expandedAttempts, setExpandedAttempts] = useState(null); // lead _id whose attempts are shown

  // ── Support Tickets ────────────────────────────────────────────────────────
  const [tickets, setTickets]           = useState([]);
  const [ticketTotal, setTicketTotal]   = useState(0);
  const [ticketPage, setTicketPage]     = useState(1);
  const [ticketStatus, setTicketStatus] = useState("all");
  const [ticketPriority, setTicketPriority] = useState("all");
  const [ticketSearch, setTicketSearch] = useState("");
  const [ticketLoading, setTicketLoading] = useState(false);
  const [ticketSummary, setTicketSummary] = useState(null);
  const [openTicket, setOpenTicket]     = useState(null);   // full ticket in thread view
  const [adminReplyText, setAdminReplyText] = useState("");
  const [adminReplying, setAdminReplying]   = useState(false);
  const [adminReplyStatus, setAdminReplyStatus] = useState("");
  const [adminReplyPriority, setAdminReplyPriority] = useState("");
  const ticketTimer = useRef(null);

  // ── Auth guard ──────────────────────────────────────────────────────────────
  useEffect(() => {
    if (authLoading) return;
    if (!user) { router.push(`/login?redirect=${ADMIN_PATH}`); return; }
    if (!isAdmin) { router.push("/"); return; }
  }, [authLoading, user, isAdmin, router]);

  // ── Overview ────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (authLoading || tab !== "overview" || !isAdmin) return;
    api.get("/admin/analytics").then(setAnalytics).catch(() => {});
  }, [authLoading, tab, isAdmin]);

  // ── Support Tickets ─────────────────────────────────────────────────────────
  const fetchTickets = async (page = 1) => {
    setTicketLoading(true);
    try {
      const params = { page, limit: 15 };
      if (ticketStatus   !== "all") params.status   = ticketStatus;
      if (ticketPriority !== "all") params.priority = ticketPriority;
      if (ticketSearch.trim()) params.search = ticketSearch.trim();
      const data = await api.get("/tickets/admin/all", { params });
      setTickets(data.tickets || []);
      setTicketTotal(data.total || 0);
      setTicketSummary(data.summary || null);
      setTicketPage(page);
    } catch { toast.error("Could not load tickets."); }
    finally { setTicketLoading(false); }
  };

  useEffect(() => {
    if (tab !== "support" || !isAdmin) return;
    fetchTickets(1);
  }, [tab, isAdmin]);

  useEffect(() => {
    if (tab !== "support") return;
    clearTimeout(ticketTimer.current);
    ticketTimer.current = setTimeout(() => fetchTickets(1), 400);
  }, [ticketStatus, ticketPriority, ticketSearch]);

  const openAdminThread = async (ticketId) => {
    try {
      const data = await api.get(`/tickets/admin/${ticketId}`);
      setOpenTicket(data.ticket);
      setAdminReplyText(""); setAdminReplyStatus(""); setAdminReplyPriority("");
    } catch { toast.error("Could not open ticket."); }
  };

  const handleAdminReply = async () => {
    if (!adminReplyText.trim()) return;
    setAdminReplying(true);
    try {
      const body = { text: adminReplyText.trim() };
      if (adminReplyStatus)   body.status   = adminReplyStatus;
      if (adminReplyPriority) body.priority  = adminReplyPriority;
      const data = await api.post(`/tickets/admin/${openTicket.ticketId}/reply`, body);
      setOpenTicket(data.ticket);
      setAdminReplyText(""); setAdminReplyStatus(""); setAdminReplyPriority("");
      fetchTickets(ticketPage);
      toast.success("Reply sent.");
    } catch { toast.error("Failed to send reply."); }
    finally { setAdminReplying(false); }
  };

  // ── Listings ────────────────────────────────────────────────────────────────
  const fetchListings = async (page = 1) => {
    setListLoading(true);
    try {
      const params = { page, limit: 15, sort: listSort };
      if (listSearch) params.name = listSearch;
      if (listCity)   params.city = listCity;
      if (listStatus === "pending")        { params.approved = "false";  params.deleted = "false"; }
      if (listStatus === "approved")       { params.approved = "true";   params.deleted = "false"; }
      if (listStatus === "re_edited")      { params.reEdited = "true";   params.deleted = "false"; }
      if (listStatus === "pending_photos") { params.pendingPhotos = "true"; params.deleted = "false"; }
      if (listStatus === "hidden")         { params.hidden   = "true";   params.deleted = "false"; }
      if (listStatus === "deleted")        { params.deleted  = "true"; }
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

  // ── Users ───────────────────────────────────────────────────────────────────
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

  // ── Offers ──────────────────────────────────────────────────────────────────
  const fetchAdminOffers = async () => {
    setOffersLoading(true);
    try {
      const data = await api.get("/admin/offers");
      setAdminOffers(data.offers || []);
    } catch { toast.error("Failed to load offers"); }
    finally { setOffersLoading(false); }
  };

  useEffect(() => {
    if (tab !== "offers" || !isAdmin) return;
    fetchAdminOffers();
  }, [tab, isAdmin]);

  const handleOfferHide = async (id) => {
    try {
      const res = await api.patch(`/admin/offers/${id}/hide`);
      setAdminOffers(prev => prev.map(o => o._id === id ? { ...o, offer: { ...o.offer, hidden: res.hidden } } : o));
      toast.success(res.hidden ? "Offer hidden from homepage" : "Offer visible again");
    } catch { toast.error("Failed"); }
  };

  const handleOfferPromote = async (id, current) => {
    try {
      const priority = current > 0 ? 0 : 10;
      await api.patch(`/admin/offers/${id}/promote`, { priority });
      setAdminOffers(prev => prev.map(o => o._id === id ? { ...o, offer: { ...o.offer, priority } } : o));
      toast.success(priority > 0 ? "📌 Pinned to top!" : "Unpinned");
    } catch { toast.error("Failed"); }
  };

  // ── Reviews ─────────────────────────────────────────────────────────────────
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

  // ── UI Config ───────────────────────────────────────────────────────────────
  const fetchCatConfig = async () => {
    try {
      const d = await api.get("/admin/settings/categories");
      setCatConfig(d.categories || []);
    } catch { toast.error("Failed to load categories"); }
  };

  useEffect(() => {
    if (tab !== "uiconfig" || !isAdmin) return;
    if (!catConfig) fetchCatConfig();
  }, [tab, isAdmin]);

  const saveCatConfig = async () => {
    setCatSaving(true);
    try {
      await api.put("/admin/settings/categories", { categories: catConfig });
      toast.success("✅ Saved! All pages will reflect changes immediately.");
    } catch { toast.error("Failed to save"); }
    finally { setCatSaving(false); }
  };

  const resetCatConfig = async () => {
    if (!confirm("Reset all categories to defaults? All your customisations will be lost.")) return;
    try {
      const d = await api.put("/admin/settings/categories", { reset: true });
      setCatConfig(d.categories || []);
      toast.success("Reset to defaults");
    } catch { toast.error("Failed to reset"); }
  };

  const toggleCatVisible = (slug) => {
    setCatConfig(prev => prev.map(c => c.slug === slug ? { ...c, visible: !c.visible } : c));
  };

  const toggleSubVisible = (slug, subName) => {
    setCatConfig(prev => prev.map(c => {
      if (c.slug !== slug) return c;
      return { ...c, subcategories: c.subcategories.map(s => s.name === subName ? { ...s, visible: !s.visible } : s) };
    }));
  };

  // Add new category
  const addCategory = () => {
    if (!newCat?.label?.trim() || !newCat?.slug?.trim()) { toast.error("Label and slug required"); return; }
    const slug = newCat.slug.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
    if (catConfig.find(c => c.slug === slug)) { toast.error("Slug already exists"); return; }
    const cat = { slug, label: newCat.label.trim(), emoji: newCat.emoji || '📁', bg: newCat.bg || '#F5F5F5', visible: true, order: catConfig.length, subcategories: [] };
    setCatConfig(prev => [...prev, cat]);
    setNewCat(null);
    toast.success("Category added — click Save to persist");
  };

  // Delete category
  const deleteCategory = (slug) => {
    if (!confirm("Delete this category? This won't remove existing listings.")) return;
    setCatConfig(prev => prev.filter(c => c.slug !== slug));
    toast.success("Deleted — click Save to persist");
  };

  // Edit category label/emoji/bg
  const saveEditCat = () => {
    if (!editCat?.label?.trim()) { toast.error("Label required"); return; }
    setCatConfig(prev => prev.map(c => c.slug === editCat.slug ? { ...c, label: editCat.label, emoji: editCat.emoji, bg: editCat.bg } : c));
    setEditCat(null);
    toast.success("Updated — click Save to persist");
  };

  // Add subcategory
  const addSub = (slug) => {
    const name = newSubVal.trim();
    if (!name) return;
    const cat = catConfig.find(c => c.slug === slug);
    if (cat?.subcategories?.find(s => s.name === name)) { toast.error("Already exists"); return; }
    setCatConfig(prev => prev.map(c => c.slug !== slug ? c : { ...c, subcategories: [...(c.subcategories || []), { name, visible: true }] }));
    setNewSubVal("");
    setNewSubSlug(null);
  };

  // Delete subcategory
  const deleteSub = (slug, name) => {
    setCatConfig(prev => prev.map(c => c.slug !== slug ? c : { ...c, subcategories: c.subcategories.filter(s => s.name !== name) }));
  };

  // Edit subcategory name
  const saveEditSub = () => {
    const val = editSubVal.trim();
    if (!val) return;
    const { slug, name } = editSubKey;
    setCatConfig(prev => prev.map(c => c.slug !== slug ? c : { ...c, subcategories: c.subcategories.map(s => s.name === name ? { ...s, name: val } : s) }));
    setEditSubKey(null);
    setEditSubVal("");
  };

  // Move category up/down
  const moveCat = (slug, dir) => {
    setCatConfig(prev => {
      const arr = [...prev];
      const i = arr.findIndex(c => c.slug === slug);
      const j = i + dir;
      if (j < 0 || j >= arr.length) return arr;
      [arr[i], arr[j]] = [arr[j], arr[i]];
      return arr.map((c, idx) => ({ ...c, order: idx }));
    });
  };

  // ── Listing actions ─────────────────────────────────────────────────────────
  const approveListing = async (id, approved, reason) => {
    try {
      await api.put(`/admin/listings/${id}/approve`, { approved, verified: approved, reason });
      toast.success(approved ? "✅ Approved & Nav Verified!" : "❌ Listing rejected");
      fetchListings(listPage);
      setApprovalModal(null);
      setRejectReason("");
    } catch (err) { toast.error(err.message); }
  };

  const openFeatureModal = (l) => {
    setFeaturedUntilInput(l.featuredUntil ? l.featuredUntil.slice(0, 10) : "");
    setFeatureModal({ id: l._id, name: l.name, featured: l.featured, featuredUntil: l.featuredUntil });
  };

  const confirmFeature = async () => {
    if (!featureModal) return;
    const featured = !featureModal.featured;
    try {
      const body = { featured };
      if (featured && featuredUntilInput) body.featuredUntil = featuredUntilInput;
      await api.put(`/admin/listings/${featureModal.id}/feature`, body);
      toast.success(featured ? "⭐ Featured!" : "Feature removed");
      setFeatureModal(null);
      fetchListings(listPage);
    } catch (err) { toast.error(err.message); }
  };

  const featureListing = async (id, featured, featuredUntil) => {
    try {
      const body = { featured };
      if (featured && featuredUntil) body.featuredUntil = featuredUntil;
      await api.put(`/admin/listings/${id}/feature`, body);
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

  const openBizModal = async (id) => {
    setBizModal("loading");
    try {
      const data = await api.get(`/admin/listings/${id}`);
      setBizModal(data.listing || data);
    } catch { toast.error("Could not load listing"); setBizModal(null); }
  };

  const handlePhotoStatus = async (listingId, photoUrl, status) => {
    try {
      const res = await api.put(`/admin/listings/${listingId}/photos`, { photoUrl, status });
      setBizModal(prev => prev && prev._id === listingId ? { ...prev, photos: res.photos } : prev);
      toast.success(status === 'approved' ? '✅ Photo approved' : '❌ Photo rejected');
    } catch (err) { toast.error(err.message); }
  };

  const openFreeListingModal = () => {
    if (!freeListingCats.length) {
      api.get('/categories/settings').then(d => setFreeListingCats((d.categories || []).map(c => ({ slug: c.slug, label: c.label, subs: [...(c.subcategories || []), 'Other'] })))).catch(() => {});
    }
    setFreeListingModal(true);
  };

  const handleCreateFreeListing = async (e) => {
    e.preventDefault();
    const { ownerPhone, ownerEmail, name, category, phone, address } = freeListingForm;
    if (!name || !category || !phone || (!ownerPhone && !ownerEmail)) {
      toast.error("Name, category, business phone and owner phone/email are required"); return;
    }
    if (!address.line1.trim()) { toast.error("Address Line 1 is required"); return; }
    if (!address.city.trim())  { toast.error("City is required"); return; }
    if (freeListingPhotos.length < 2) { toast.error("Please upload at least 2 photos"); return; }
    setFreeListingLoading(true);
    try {
      const fd = new FormData();
      Object.entries(freeListingForm).forEach(([k, v]) => {
        if (k === 'address' || k === 'subcategories') fd.append(k, JSON.stringify(v));
        else fd.append(k, v);
      });
      if (freePinCoords) fd.append("location", JSON.stringify(freePinCoords));
      freeListingPhotos.forEach(f => fd.append("photos", f));
      const res = await api.post("/admin/listings/create-free", fd, { headers: { "Content-Type": "multipart/form-data" } });
      toast.success(`✅ Listing created for ${res.ownerName || "owner"}!`);
      setFreeListingModal(false);
      setFreeListingPhotos([]);
      setFreePinCoords(null);
      setFreeListingForm({ ownerPhone: "", ownerEmail: "", name: "", category: "", subcategories: [], phone: "", altPhone: "", email: "", website: "", whatsapp: "", googleMapLink: "", description: "", tags: "", address: { line1: "", line2: "", city: "", state: "", pincode: "" } });
      fetchListings(1);
    } catch (err) { toast.error(err.message || "Failed to create listing"); }
    finally { setFreeListingLoading(false); }
  };

  // ── User actions ────────────────────────────────────────────────────────────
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

  // ── Review actions ──────────────────────────────────────────────────────────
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

  // ── Plans handlers ─────────────────────────────────────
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
      setEditingPlan(null);
      setPlanForm({ name:"", tagline:"", originalPrice:"", discountedPrice:"", features:"", badge:"", badgeColor:"#ff6b00", order:0 });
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
    const { validityDays: _, ...rest } = plan;
    setPlanForm({ ...rest, features: (plan.features || []).join('\n') });
  };

  // ── Coupons handlers ────────────────────────────────────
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

  const deleteCouponItem = async (id) => {
    if (!confirm("Delete coupon?")) return;
    try { await api.delete(`/plans/coupons/${id}`); toast.success("Deleted"); fetchCoupons(); }
    catch (err) { toast.error(err.message); }
  };

  const startEditCoupon = (c) => {
    setEditingCoupon(c._id);
    setCouponForm({ ...c, expiresAt: c.expiresAt ? c.expiresAt.slice(0,10) : "" });
  };

  // ── Search Intent analytics ────────────────────────────
  const [intent, setIntent] = useState(null);
  const [intentDays, setIntentDays] = useState(30);
  const [intentLoading, setIntentLoading] = useState(false);
  const fetchIntent = async () => {
    setIntentLoading(true);
    try {
      const data = await api.get(`/analytics/overview?days=${intentDays}`);
      setIntent(data);
    } catch (err) { toast.error(err.message); }
    finally { setIntentLoading(false); }
  };
  useEffect(() => { if (tab === "intent" && isAdmin) fetchIntent(); }, [tab, intentDays, isAdmin]);

  // ── Payments ───────────────────────────────────────────
  const fetchPayments = async (page = 1) => {
    setPayLoading(true);
    try {
      const params = { page, limit: 30 };
      if (payStatus !== "all") params.status = payStatus;
      const d = await api.get("/admin/payments", { params });
      setPayments(d.payments || []);
      setPayTotal(d.total || 0);
      setPayPage(page);
    } catch { }
    setPayLoading(false);
  };
  useEffect(() => { if (tab === "payments" && isAdmin) fetchPayments(1); }, [tab, payStatus, isAdmin]);

  // ── Pending leads handlers ──────────────────────────────
  const fetchPendingLeads = async (page = 1) => {
    setPendingLoading(true);
    try {
      const params = { page, limit: 20 };
      if (pendingStage !== "all")        params.stage        = pendingStage;
      if (pendingContacted !== "all")    params.isContacted  = pendingContacted;
      if (pendingHasAbandoned === "true") params.hasAbandoned = "true";
      const d = await api.get('/payments/pending', { params });
      setPendingLeads(d.pendingLeads || []);
      setPendingTotal(d.total || 0);
      setPendingPage(page);
    } catch { toast.error("Failed to load leads"); }
    finally { setPendingLoading(false); }
  };
  useEffect(() => { if (tab === "leads" && isAdmin) fetchPendingLeads(1); }, [tab, pendingStage, pendingContacted, pendingHasAbandoned, isAdmin]);

  const markContacted = async (id) => {
    try {
      await api.put(`/payments/pending/${id}/contact`, { notes: contactNote });
      toast.success("Marked as contacted");
      setContactingId(null); setContactNote("");
      fetchPendingLeads(pendingPage);
    } catch (err) { toast.error(err.message); }
  };

  if (authLoading) return <Loader page text="Loading admin panel…" />;
  if (!user || !isAdmin) return null;

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>🛡 Admin Panel</h1>
          <p className={styles.sub}>Full control · Navsankalp platform</p>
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
          {/* Action-needed alerts */}
          {analytics && (analytics.pendingListings > 0 || analytics.pendingPhotoListings > 0 || analytics.reEditedListings > 0 || analytics.reportedReviews > 0) && (
            <div style={{ display:"flex", flexWrap:"wrap", gap:10, marginBottom:16 }}>
              {analytics.pendingListings > 0 && (
                <button onClick={() => { setTab("listings"); setTimeout(() => setListStatus("pending"), 100); }}
                  style={{ display:"flex", alignItems:"center", gap:8, background:"#fff7ed", border:"2px solid #f59e0b", borderRadius:10, padding:"10px 16px", cursor:"pointer", fontWeight:700, fontSize:13, color:"#92400e" }}>
                  <span style={{ background:"#f59e0b", color:"#fff", borderRadius:"50%", width:24, height:24, display:"flex", alignItems:"center", justifyContent:"center", fontWeight:800, fontSize:13 }}>{analytics.pendingListings}</span>
                  ⏳ Listings need approval
                </button>
              )}
              {analytics.pendingPhotoListings > 0 && (
                <button onClick={() => { setTab("listings"); setTimeout(() => setListStatus("pending_photos"), 100); }}
                  style={{ display:"flex", alignItems:"center", gap:8, background:"#fff7ed", border:"2px solid #f59e0b", borderRadius:10, padding:"10px 16px", cursor:"pointer", fontWeight:700, fontSize:13, color:"#92400e" }}>
                  <span style={{ background:"#f59e0b", color:"#fff", borderRadius:"50%", width:24, height:24, display:"flex", alignItems:"center", justifyContent:"center", fontWeight:800, fontSize:13 }}>{analytics.pendingPhotoListings}</span>
                  📷 Listings have pending photos
                </button>
              )}
              {analytics.reEditedListings > 0 && (
                <button onClick={() => { setTab("listings"); setTimeout(() => setListStatus("pending"), 100); }}
                  style={{ display:"flex", alignItems:"center", gap:8, background:"#fef3c7", border:"2px solid #d97706", borderRadius:10, padding:"10px 16px", cursor:"pointer", fontWeight:700, fontSize:13, color:"#92400e" }}>
                  <span style={{ background:"#d97706", color:"#fff", borderRadius:"50%", width:24, height:24, display:"flex", alignItems:"center", justifyContent:"center", fontWeight:800, fontSize:13 }}>{analytics.reEditedListings}</span>
                  ✏️ Re-edited listings pending
                </button>
              )}
              {analytics.reportedReviews > 0 && (
                <button onClick={() => { setTab("reviews"); setTimeout(() => setRevFilter("reported"), 100); }}
                  style={{ display:"flex", alignItems:"center", gap:8, background:"#fff1f2", border:"2px solid #f43f5e", borderRadius:10, padding:"10px 16px", cursor:"pointer", fontWeight:700, fontSize:13, color:"#9f1239" }}>
                  <span style={{ background:"#f43f5e", color:"#fff", borderRadius:"50%", width:24, height:24, display:"flex", alignItems:"center", justifyContent:"center", fontWeight:800, fontSize:13 }}>{analytics.reportedReviews}</span>
                  🚨 Reviews reported
                </button>
              )}
            </div>
          )}

          <div className={styles.statsGrid}>
            <StatCard icon="👥" label="Total Users"      value={analytics?.totalUsers}     sub={`+${analytics?.newUsersThisWeek ?? 0} this week`} color="#1B3A6B" />
            <StatCard icon="✅" label="Active Users"     value={analytics?.activeUsers}     color="#16a34a" />
            <StatCard icon="🏪" label="Total Listings"   value={analytics?.totalListings}   sub={`+${analytics?.newListingsThisWeek ?? 0} this week`} color="#E8763A" />
            <StatCard icon="⏳" label="Pending Approval" value={analytics?.pendingListings} color="#f59e0b" />
            <StatCard icon="📷" label="Pending Photos"   value={analytics?.pendingPhotoListings} color="#f59e0b" />
            <StatCard icon="✏️" label="Re-edited"        value={analytics?.reEditedListings}     color="#d97706" />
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
              <button className={styles.qaBtn} onClick={() => { setTab("listings"); setTimeout(() => setListStatus("pending_photos"), 100); }}>
                📷 Pending Photos ({analytics?.pendingPhotoListings ?? 0})
              </button>
              <button className={styles.qaBtn} onClick={() => { setTab("reviews"); setTimeout(() => setRevFilter("reported"), 100); }}>
                🚨 Reported Reviews ({analytics?.reportedReviews ?? 0})
              </button>
              <button className={styles.qaBtn} onClick={() => setTab("users")}>👥 Manage Users</button>
              <button className={styles.qaBtn} onClick={() => setTab("uiconfig")}>🎨 UI Config</button>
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
              {STATUS.map(s => <option key={s} value={s}>{{ all:"All Status", pending:"Pending", approved:"Approved", re_edited:"✏️ Re-edited", pending_photos:"📷 Pending Photos", hidden:"Hidden", deleted:"Deleted" }[s]}</option>)}
            </select>
            <select className={styles.sel} value={listSort} onChange={e => setListSort(e.target.value)}>
              {SORT_L.map(s => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
            </select>
          </div>
          <div className={styles.tableHdr}>
            <span>{listTotal} listings</span>
            {listLoading && <Loader inline size="sm" />}
            <button onClick={openFreeListingModal} style={{ marginLeft: "auto", background: "#16a34a", color: "#fff", border: "none", borderRadius: 8, padding: "6px 14px", fontWeight: 700, fontSize: 12, cursor: "pointer" }}>
              + Create Free Listing
            </button>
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
                    {l.isEdited  && <span className={styles.badgeOrange}>✏️ Re-edit</span>}
                    {l.isHidden  && <span className={styles.badgeGray}>🙈 Hidden</span>}
                    {l.isDeleted && <span className={styles.badgeRed}>🗑 Deleted</span>}
                    {l.featured  && <span className={styles.badgePurple}>⭐ Featured{l.featuredUntil ? ` until ${new Date(l.featuredUntil).toLocaleDateString("en-IN")}` : ""}</span>}
                    {l.photos?.some(p => p.status === 'pending') && <span className={styles.badgeOrange}>📷 Photos pending</span>}
                  </div>
                </div>
                <div className={styles.tcell}>{l.rating ? `★ ${l.rating.toFixed(1)} (${l.reviewCount})` : "—"}</div>
                <div className={`${styles.tcell} ${styles.actions}`}>
                  <button className={styles.actBtn} onClick={() => openBizModal(l._id)} title="Full view">👁</button>
                  <button className={styles.actBtn} onClick={() => window.open(`/listing/${l._id}`, "_blank")} title="Public page">🔗</button>
                  {!l.isApproved && !l.isDeleted && <button className={`${styles.actBtn} ${styles.green}`} onClick={() => setApprovalModal(l)} title="Approve">✅</button>}
                  {l.isApproved  && !l.isDeleted && <button className={`${styles.actBtn} ${styles.red}`}   onClick={() => setApprovalModal({ ...l, _reject: true })} title="Reject">❌</button>}
                  <button className={styles.actBtn} onClick={() => openFeatureModal(l)} title={l.featured ? "Unfeature" : "Feature"}>{l.featured ? "★" : "☆"}</button>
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

          {/* Free Listing Creation Modal */}
          {freeListingModal && (() => {
            const flf = freeListingForm;
            const setFlf = setFreeListingForm;
            const updFlf = (k, v) => setFlf(p => ({ ...p, [k]: v }));
            const updAddr = (k, v) => setFlf(p => ({ ...p, address: { ...p.address, [k]: v } }));
            const selCat = freeListingCats.find(c => c.slug === flf.category);
            const inp = { width:"100%", padding:"8px 10px", borderRadius:8, border:"1px solid #ddd", fontSize:13, boxSizing:"border-box" };
            const lbl = { fontSize:12, fontWeight:600, display:"block", marginBottom:4, color:"#374151" };
            const fg  = { marginBottom:12 };
            return (
              <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,.6)", zIndex:2000, display:"flex", alignItems:"center", justifyContent:"center", padding:16 }} onClick={() => setFreeListingModal(false)}>
                <div style={{ background:"#fff", borderRadius:16, width:"100%", maxWidth:640, maxHeight:"92vh", overflowY:"auto", display:"flex", flexDirection:"column" }} onClick={e => e.stopPropagation()}>
                  {/* Header */}
                  <div style={{ padding:"20px 24px 14px", borderBottom:"1px solid #f0f0f0", position:"sticky", top:0, background:"#fff", zIndex:1 }}>
                    <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                      <div>
                        <h3 style={{ margin:0, fontSize:16, fontWeight:800 }}>+ Create Free Listing</h3>
                        <p style={{ margin:"2px 0 0", fontSize:11, color:"#6b7280" }}>Instantly approved · Free plan · No payment required</p>
                      </div>
                      <button onClick={() => setFreeListingModal(false)} style={{ background:"none", border:"none", fontSize:18, cursor:"pointer", color:"#6b7280" }}>✕</button>
                    </div>
                  </div>

                  <form onSubmit={handleCreateFreeListing} style={{ padding:"20px 24px 24px", display:"flex", flexDirection:"column", gap:0 }}>

                    {/* Owner lookup */}
                    <div style={{ background:"#f0fdf4", border:"1px solid #bbf7d0", borderRadius:10, padding:"12px 14px", marginBottom:18 }}>
                      <div style={{ fontSize:11, fontWeight:700, color:"#15803d", marginBottom:10 }}>🔍 Owner Account Lookup</div>
                      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
                        <div><label style={lbl}>Owner Phone *</label>
                          <input style={inp} placeholder="10-digit" value={flf.ownerPhone} onChange={e => updFlf("ownerPhone", e.target.value.replace(/\D/g,"").slice(0,10))} />
                        </div>
                        <div><label style={lbl}>Owner Email (fallback)</label>
                          <input style={inp} type="email" placeholder="owner@email.com" value={flf.ownerEmail} onChange={e => updFlf("ownerEmail", e.target.value)} />
                        </div>
                      </div>
                    </div>

                    {/* Business Info */}
                    <div style={{ fontSize:11, fontWeight:700, color:"#374151", textTransform:"uppercase", letterSpacing:1, marginBottom:10 }}>🏪 Business Info</div>
                    <div style={fg}><label style={lbl}>Business Name *</label>
                      <input style={inp} placeholder="e.g. Sharma Dental Clinic" value={flf.name} onChange={e => updFlf("name", e.target.value)} />
                    </div>
                    <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, marginBottom:12 }}>
                      <div><label style={lbl}>Category *</label>
                        <select style={inp} value={flf.category} onChange={e => { updFlf("category", e.target.value); updFlf("subcategories", []); }}>
                          <option value="">Select category</option>
                          {freeListingCats.map(c => <option key={c.slug} value={c.slug}>{c.label}</option>)}
                        </select>
                      </div>
                      <div><label style={lbl}>Subcategory</label>
                        <select style={inp} value="" onChange={e => { const v = e.target.value; if (v && flf.subcategories.length < 5 && !flf.subcategories.includes(v)) updFlf("subcategories", [...flf.subcategories, v]); }}>
                          <option value="">{flf.subcategories.length ? `Add more (${5-flf.subcategories.length} left)` : "Select subcategory"}</option>
                          {selCat?.subs.filter(s => !flf.subcategories.includes(s)).map(s => <option key={s}>{s}</option>)}
                        </select>
                        {flf.subcategories.length > 0 && (
                          <div style={{ display:"flex", flexWrap:"wrap", gap:4, marginTop:6 }}>
                            {flf.subcategories.map(s => (
                              <span key={s} style={{ background:"#e8763a", color:"#fff", fontSize:10, fontWeight:700, padding:"2px 8px", borderRadius:12, display:"flex", alignItems:"center", gap:4 }}>
                                {s} <button type="button" onClick={() => updFlf("subcategories", flf.subcategories.filter(x => x !== s))} style={{ background:"none", border:"none", color:"#fff", cursor:"pointer", fontSize:11, padding:0, lineHeight:1 }}>×</button>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                    <div style={fg}><label style={lbl}>Description</label>
                      <textarea style={{ ...inp, resize:"vertical" }} rows={3} placeholder="Services offered, specialties, experience…" value={flf.description} onChange={e => updFlf("description", e.target.value)} />
                    </div>
                    <div style={fg}><label style={lbl}>Tags / Services <span style={{ fontWeight:400, color:"#9ca3af" }}>(comma separated)</span></label>
                      <input style={inp} placeholder="e.g. AC Repair, Emergency Service" value={flf.tags} onChange={e => updFlf("tags", e.target.value)} />
                    </div>

                    {/* Contact */}
                    <div style={{ fontSize:11, fontWeight:700, color:"#374151", textTransform:"uppercase", letterSpacing:1, marginBottom:10, marginTop:6 }}>📞 Contact Details</div>
                    <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10, marginBottom:12 }}>
                      <div><label style={lbl}>Business Phone *</label>
                        <input style={inp} placeholder="10-digit" value={flf.phone} onChange={e => updFlf("phone", e.target.value.replace(/\D/g,"").slice(0,10))} />
                      </div>
                      <div><label style={lbl}>WhatsApp</label>
                        <input style={inp} placeholder="If different from phone" value={flf.whatsapp} onChange={e => updFlf("whatsapp", e.target.value.replace(/\D/g,"").slice(0,10))} />
                      </div>
                      <div><label style={lbl}>Alt Phone</label>
                        <input style={inp} placeholder="Alternate number" value={flf.altPhone} onChange={e => updFlf("altPhone", e.target.value.replace(/\D/g,"").slice(0,10))} />
                      </div>
                      <div><label style={lbl}>Email</label>
                        <input style={inp} type="email" placeholder="business@email.com" value={flf.email} onChange={e => updFlf("email", e.target.value)} />
                      </div>
                      <div style={{ gridColumn:"1/-1" }}><label style={lbl}>Website</label>
                        <input style={inp} placeholder="www.yourbusiness.com" value={flf.website} onChange={e => updFlf("website", e.target.value)} />
                      </div>
                      <div style={{ gridColumn:"1/-1" }}><label style={lbl}>Google Maps / GMB Link</label>
                        <input style={inp} placeholder="https://maps.app.goo.gl/... or Google Business Profile URL" value={flf.googleMapLink} onChange={e => updFlf("googleMapLink", e.target.value)} />
                      </div>
                    </div>

                    {/* Address */}
                    <div style={{ fontSize:11, fontWeight:700, color:"#374151", textTransform:"uppercase", letterSpacing:1, marginBottom:10 }}>📍 Address</div>
                    <div style={fg}><label style={lbl}>Address Line 1 *</label>
                      <input style={inp} placeholder="Shop no, building, street" value={flf.address.line1} onChange={e => updAddr("line1", e.target.value)} />
                    </div>
                    <div style={fg}><label style={lbl}>Address Line 2</label>
                      <input style={inp} placeholder="Area, landmark" value={flf.address.line2} onChange={e => updAddr("line2", e.target.value)} />
                    </div>
                    <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:10, marginBottom:12 }}>
                      <div><label style={lbl}>City *</label>
                        <input style={inp} placeholder="e.g. Jaipur" value={flf.address.city} onChange={e => updAddr("city", e.target.value)} />
                      </div>
                      <div><label style={lbl}>State</label>
                        <input style={inp} placeholder="e.g. Rajasthan" value={flf.address.state} onChange={e => updAddr("state", e.target.value)} />
                      </div>
                      <div><label style={lbl}>Pincode</label>
                        <input style={inp} placeholder="302001" value={flf.address.pincode} onChange={e => updAddr("pincode", e.target.value.replace(/\D/g,"").slice(0,6))} />
                      </div>
                    </div>

                    {/* Map pin */}
                    <div style={{ fontSize:11, fontWeight:700, color:"#374151", textTransform:"uppercase", letterSpacing:1, marginBottom:10 }}>🗺 Pin Location on Map <span style={{ fontWeight:400, color:"#9ca3af", textTransform:"none", letterSpacing:0 }}>(improves search ranking)</span></div>
                    <div style={{ marginBottom:18 }}>
                      <LocationPicker value={freePinCoords} onChange={setFreePinCoords} />
                      {freePinCoords && <p style={{ fontSize:11, color:"#16a34a", margin:"6px 0 0" }}>📍 Pin set: {freePinCoords[1].toFixed(5)}, {freePinCoords[0].toFixed(5)}</p>}
                    </div>

                    {/* Photos */}
                    <div style={{ fontSize:11, fontWeight:700, color:"#374151", textTransform:"uppercase", letterSpacing:1, marginBottom:10 }}>📷 Photos <span style={{ color:"#dc2626" }}>* min 2 required</span></div>
                    <div style={{ marginBottom:20 }}>
                      <div style={{ display:"flex", flexWrap:"wrap", gap:8, marginBottom:8 }}>
                        {freeListingPhotos.map((f, i) => (
                          <div key={i} style={{ position:"relative", width:80, height:60 }}>
                            <img src={URL.createObjectURL(f)} alt="" loading="lazy" style={{ width:80, height:60, objectFit:"cover", borderRadius:7, border:"2px solid #16a34a" }} />
                            <button type="button" onClick={() => setFreeListingPhotos(p => p.filter((_,j) => j !== i))}
                              style={{ position:"absolute", top:-6, right:-6, width:18, height:18, borderRadius:"50%", background:"#dc2626", color:"#fff", border:"none", cursor:"pointer", fontSize:11, display:"flex", alignItems:"center", justifyContent:"center" }}>✕</button>
                          </div>
                        ))}
                        {freeListingPhotos.length < 10 && (
                          <label style={{ width:80, height:60, borderRadius:7, border:"2px dashed #d1d5db", display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", cursor:"pointer", background:"#f9fafb", fontSize:10, color:"#9ca3af", gap:2 }}>
                            <span style={{ fontSize:20 }}>+</span><span>Add photo</span>
                            <input type="file" accept="image/*" multiple style={{ display:"none" }} onChange={e => {
                              const files = Array.from(e.target.files);
                              setFreeListingPhotos(p => [...p, ...files].slice(0, 10));
                              e.target.value = "";
                            }} />
                          </label>
                        )}
                      </div>
                      {freeListingPhotos.length < 2 && (
                        <p style={{ fontSize:11, color:"#dc2626", margin:0 }}>⚠ Upload at least 2 photos to continue ({2 - freeListingPhotos.length} more needed)</p>
                      )}
                    </div>

                    {/* Actions */}
                    <div style={{ display:"flex", gap:10 }}>
                      <button type="button" onClick={() => setFreeListingModal(false)} style={{ flex:1, padding:"10px", borderRadius:8, border:"1px solid #ddd", background:"#f5f5f5", fontWeight:600, cursor:"pointer", fontSize:13 }}>Cancel</button>
                      <button type="submit" disabled={freeListingLoading} style={{ flex:2, padding:"10px", borderRadius:8, border:"none", background:"#16a34a", color:"#fff", fontWeight:700, cursor:"pointer", fontSize:13 }}>
                        {freeListingLoading ? "Creating…" : "✅ Create Free Listing →"}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            );
          })()}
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
            {userLoading && <Loader inline size="sm" />}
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

      {/* ── OFFERS ── */}
      {tab === "offers" && (
        <div>
          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:16, flexWrap:"wrap", gap:10 }}>
            <div>
              <div className={styles.secHead} style={{ marginBottom:2 }}>🏷 Offer Management</div>
              <p style={{ fontSize:11, color:"var(--muted)", margin:0 }}>Pin offers to top, hide from homepage. Sorted by priority then rating.</p>
            </div>
            <button className={styles.primaryBtn} onClick={fetchAdminOffers}>🔄 Refresh</button>
          </div>

          {offersLoading ? (
            <div style={{ padding:40, textAlign:"center", color:"var(--muted)" }}>Loading offers…</div>
          ) : adminOffers.length === 0 ? (
            <div style={{ padding:40, textAlign:"center" }}>
              <div style={{ fontSize:40, marginBottom:8 }}>🏷</div>
              <p style={{ color:"var(--muted)", fontSize:13 }}>No offers yet. Business owners can add offers from their dashboard.</p>
            </div>
          ) : (
            <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
              {adminOffers.map(b => (
                <div key={b._id} style={{
                  display:"flex", alignItems:"center", gap:14, background:"white",
                  borderRadius:14, padding:"12px 16px", border:"1px solid #e5e7eb",
                  opacity: b.offer?.hidden ? 0.5 : 1,
                  boxShadow: (b.offer?.priority||0) > 0 ? "0 0 0 2px var(--orange)" : "none",
                }}>
                  {/* Image */}
                  <div style={{ width:64, height:64, borderRadius:10, overflow:"hidden", flexShrink:0, background:"#f1f5f9", display:"flex", alignItems:"center", justifyContent:"center" }}>
                    {(b.offer?.image || b.photos?.[0]?.url)
                      ? <img src={b.offer?.image || b.photos?.[0]?.url} alt="" loading="lazy" style={{ width:"100%", height:"100%", objectFit:"cover" }} />
                      : <span style={{ fontSize:28 }}>🏢</span>
                    }
                  </div>
                  {/* Info */}
                  <div style={{ flex:1, minWidth:0 }}>
                    <div style={{ fontWeight:700, fontSize:13, color:"var(--navy)", display:"flex", alignItems:"center", gap:6 }}>
                      {b.name}
                      {(b.offer?.priority||0) > 0 && <span style={{ fontSize:10, background:"var(--orange)", color:"white", padding:"1px 7px", borderRadius:20 }}>📌 Pinned</span>}
                      {b.offer?.hidden && <span style={{ fontSize:10, background:"#e5e7eb", color:"#666", padding:"1px 7px", borderRadius:20 }}>Hidden</span>}
                    </div>
                    <div style={{ fontSize:11, color:"var(--orange)", fontWeight:700, margin:"2px 0" }}>🏷 {b.offer?.text}</div>
                    <div style={{ fontSize:10, color:"var(--muted)" }}>{b.subcategory || b.category} · {b.address?.city} {b.rating > 0 ? `· ★ ${b.rating?.toFixed(1)}` : ''}</div>
                  </div>
                  {/* Actions */}
                  <div style={{ display:"flex", gap:8, flexShrink:0 }}>
                    <button
                      onClick={() => handleOfferPromote(b._id, b.offer?.priority||0)}
                      style={{ padding:"6px 12px", borderRadius:8, border:"1.5px solid var(--orange)", background:(b.offer?.priority||0)>0?"var(--orange)":"white", color:(b.offer?.priority||0)>0?"white":"var(--orange)", fontSize:11, fontWeight:700, cursor:"pointer" }}
                    >
                      {(b.offer?.priority||0) > 0 ? "Unpin" : "📌 Pin Top"}
                    </button>
                    <button
                      onClick={() => handleOfferHide(b._id)}
                      style={{ padding:"6px 12px", borderRadius:8, border:"1.5px solid #e5e7eb", background:b.offer?.hidden?"#e5e7eb":"white", color:"var(--muted)", fontSize:11, fontWeight:700, cursor:"pointer" }}
                    >
                      {b.offer?.hidden ? "👁 Show" : "🙈 Hide"}
                    </button>
                    <a href={`/listing/${b._id}`} target="_blank" rel="noreferrer"
                      style={{ padding:"6px 12px", borderRadius:8, border:"1.5px solid #e5e7eb", background:"white", color:"var(--navy)", fontSize:11, fontWeight:700, cursor:"pointer", textDecoration:"none" }}>
                      View
                    </a>
                  </div>
                </div>
              ))}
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
          {revLoading ? <Loader text="Loading reviews…" /> : (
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
            <select className={styles.sel} value={pendingStage} onChange={e => { setPendingStage(e.target.value); setPendingPage(1); }}>
              <option value="all">All Stages</option>
              <option value="contact">Contact Only</option>
              <option value="plan_selected">Plan Selected</option>
              <option value="details_filled">Details Filled</option>
              <option value="payment_initiated">Payment Initiated</option>
              <option value="payment_failed">Payment Failed</option>
              <option value="completed">Completed ✅</option>
            </select>
            <select className={styles.sel} value={pendingContacted} onChange={e => { setPendingContacted(e.target.value); setPendingPage(1); }}>
              <option value="all">All</option>
              <option value="false">Not Contacted</option>
              <option value="true">Contacted</option>
            </select>
            <select className={styles.sel} value={pendingHasAbandoned} onChange={e => { setPendingHasAbandoned(e.target.value); setPendingPage(1); }}>
              <option value="all">All Payment Attempts</option>
              <option value="true">⚠ Has Abandoned Attempts</option>
            </select>
          </div>
          <div className={styles.tableHdr}>
            <span>{pendingTotal} leads</span>
            {pendingLoading && <span className={styles.spin}>Loading…</span>}
          </div>
          <div className={styles.table}>
            <div className={styles.thead} style={{ gridTemplateColumns:"2fr 1.3fr 1fr 0.7fr 0.9fr 1.4fr" }}>
              <span>Contact</span><span>Stage</span><span>Plan</span><span>Called</span><span>Attempts</span><span>Actions</span>
            </div>
            {pendingLeads.map(l => {
              const attempts = l.paymentAttempts || [];
              const abandonedCount = attempts.filter(a => a.outcome === "abandoned").length;
              const isExpanded = expandedAttempts === l._id;
              return (
                <div key={l._id}>
                  <div className={styles.trow} style={{ gridTemplateColumns:"2fr 1.3fr 1fr 0.7fr 0.9fr 1.4fr" }}>
                    <div className={styles.tcell}>
                      <div className={styles.ownerName}>{l.leadName || l.user?.name || "—"}</div>
                      <div className={styles.ownerPhone}>{l.leadPhone || l.user?.phone || "—"}</div>
                      <div className={styles.ownerPhone} style={{ fontSize:10 }}>{l.leadEmail || l.user?.email || ""}</div>
                    </div>
                    <div className={styles.tcell}>
                      <span className={`${styles.badgeBlue}`} style={{ textTransform:"capitalize" }}>
                        {(l.stage || "").replace(/_/g," ")}
                      </span>
                    </div>
                    <div className={styles.tcell}>{l.plan ? `${l.plan.name} ₹${l.plan.discountedPrice}` : "—"}</div>
                    <div className={styles.tcell}>{l.isContacted ? <span className={styles.badgeGreen}>✅</span> : <span className={styles.badgeGray}>No</span>}</div>
                    <div className={styles.tcell}>
                      {attempts.length > 0 ? (
                        <button
                          className={styles.attemptBadge}
                          style={{ background: abandonedCount > 0 ? "#fff3e0" : "#e8f5e9", color: abandonedCount > 0 ? "#e65100" : "#1b5e20", border: `1px solid ${abandonedCount > 0 ? "#ffb74d" : "#66bb6a"}` }}
                          onClick={() => setExpandedAttempts(isExpanded ? null : l._id)}
                          title="Click to see attempt history"
                        >
                          {attempts.length} {attempts.length === 1 ? "try" : "tries"}
                          {abandonedCount > 0 && ` · ${abandonedCount} ⚠`}
                        </button>
                      ) : (
                        <span className={styles.badgeGray}>—</span>
                      )}
                    </div>
                    <div className={`${styles.tcell} ${styles.actions}`}>
                      {l.listing && (
                        <button className={styles.actBtn} title="View listing" onClick={() => openBizModal(l.listing._id || l.listing)}>🏪</button>
                      )}
                      {contactingId === l._id ? (
                        <div style={{ display:"flex", gap:4 }}>
                          <input style={{ fontSize:11, padding:"2px 6px", border:"1px solid var(--border)", borderRadius:6, width:100 }}
                            placeholder="Note (opt.)" value={contactNote} onChange={e => setContactNote(e.target.value)} />
                          <button className={`${styles.actBtn} ${styles.green}`} onClick={() => markContacted(l._id)}>✓</button>
                          <button className={styles.actBtn} onClick={() => setContactingId(null)}>✕</button>
                        </div>
                      ) : (
                        !l.isContacted && <button className={styles.actBtn} onClick={() => setContactingId(l._id)} title="Mark contacted">📞 Called</button>
                      )}
                    </div>
                  </div>
                  {/* Expandable attempt log */}
                  {isExpanded && attempts.length > 0 && (
                    <div className={styles.attemptLog}>
                      <div className={styles.attemptLogTitle}>Payment Attempt History</div>
                      {attempts.map((a, i) => {
                        const outcomeStyle = {
                          paid:      { bg:"#e8f5e9", color:"#1b5e20", icon:"✅" },
                          failed:    { bg:"#fce4ec", color:"#b71c1c", icon:"❌" },
                          abandoned: { bg:"#fff3e0", color:"#e65100", icon:"⚠️" },
                          pending:   { bg:"#e3f2fd", color:"#0d47a1", icon:"⏳" },
                        }[a.outcome] || { bg:"#f5f5f5", color:"#555", icon:"?" };
                        return (
                          <div key={i} className={styles.attemptRow}>
                            <span className={styles.attemptNum}>#{i + 1}</span>
                            <span className={styles.attemptOutcome} style={{ background: outcomeStyle.bg, color: outcomeStyle.color }}>
                              {outcomeStyle.icon} {a.outcome}
                            </span>
                            <span className={styles.attemptAmount}>₹{(a.amount || 0).toLocaleString()}</span>
                            <span className={styles.attemptTime}>
                              {new Date(a.initiatedAt).toLocaleString("en-IN", { day:"numeric", month:"short", hour:"2-digit", minute:"2-digit" })}
                            </span>
                            {a.resolvedAt && (
                              <span className={styles.attemptResolved} title="Resolved at">
                                → {new Date(a.resolvedAt).toLocaleString("en-IN", { day:"numeric", month:"short", hour:"2-digit", minute:"2-digit" })}
                              </span>
                            )}
                            <span className={styles.attemptTxn} title={a.txnId}>{a.txnId?.slice(-10)}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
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
              <div><label className={styles.adminLabel}>Badge text</label><input className={styles.adminInput} value={planForm.badge} onChange={e => setPlanForm(p => ({ ...p, badge: e.target.value }))} placeholder="Most Popular" /></div>
              <div><label className={styles.adminLabel}>Badge color</label><input className={styles.adminInput} type="color" value={planForm.badgeColor} onChange={e => setPlanForm(p => ({ ...p, badgeColor: e.target.value }))} /></div>
              <div><label className={styles.adminLabel}>Display order</label><input className={styles.adminInput} type="number" value={planForm.order} onChange={e => setPlanForm(p => ({ ...p, order: e.target.value }))} /></div>
            </div>
            <div>
              <label className={styles.adminLabel}>Features (one per line)</label>
              <textarea className={styles.adminInput} rows={5} value={planForm.features}
                onChange={e => setPlanForm(p => ({ ...p, features: e.target.value }))}
                placeholder={"Lifetime listing\nUnlimited photo uploads\nBooking management\nAnalytics dashboard\nAdmin-verified badge"} />
            </div>
            <div style={{ display:"flex", gap:10, marginTop:14 }}>
              <button className={styles.modalBtn} style={{ background:"var(--orange)" }} onClick={savePlan} disabled={planLoading}>
                {planLoading ? "Saving…" : editingPlan ? "Update Plan" : "Create Plan"}
              </button>
              {editingPlan && (
                <button className={styles.modalBtn} style={{ background:"#6b7280" }}
                  onClick={() => { setEditingPlan(null); setPlanForm({ name:"", tagline:"", originalPrice:"", discountedPrice:"", features:"", badge:"", badgeColor:"#ff6b00", order:0 }); }}>
                  Cancel
                </button>
              )}
            </div>
          </div>

          <div style={{ marginTop:20 }}>
            {plans.map(plan => (
              <div key={plan._id} className={styles.planAdminRow}>
                <div>
                  <strong>{plan.name}</strong>
                  {plan.badge && <span className={styles.badgeBlue} style={{ marginLeft:8 }}>{plan.badge}</span>}
                  {!plan.isActive && <span className={styles.badgeGray} style={{ marginLeft:6 }}>Inactive</span>}
                  <div style={{ fontSize:12, color:"var(--muted)", marginTop:2 }}>{plan.tagline}</div>
                </div>
                <div style={{ fontSize:13 }}>
                  <s style={{ color:"var(--muted)" }}>₹{plan.originalPrice}</s>
                  {" → "}
                  <strong style={{ color:"var(--orange)" }}>₹{plan.discountedPrice}</strong>
                  <span style={{ fontSize:11, color:"var(--muted)", marginLeft:8 }}>· Lifetime</span>
                </div>
                <div style={{ fontSize:11, color:"var(--muted)" }}>{(plan.features || []).join(" · ")}</div>
                <div style={{ display:"flex", gap:8 }}>
                  <button className={styles.actBtn} onClick={() => startEditPlan(plan)}>✏️</button>
                  <button className={`${styles.actBtn} ${styles.red}`} onClick={() => deletePlan(plan._id)}>🗑</button>
                </div>
              </div>
            ))}
            {plans.length === 0 && !planLoading && (
              <div className={styles.empty}>No plans yet — create one above.<br /><span style={{ fontSize:11 }}>Or run: <code>node src/scripts/seedPlans.js</code></span></div>
            )}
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
                  <option value="flat">Flat (₹ off)</option>
                  <option value="percent">Percent (% off)</option>
                </select>
              </div>
              <div><label className={styles.adminLabel}>Value *</label><input className={styles.adminInput} type="number" value={couponForm.discountValue} onChange={e => setCouponForm(p => ({ ...p, discountValue: e.target.value }))} placeholder={couponForm.discountType === "flat" ? "500" : "20"} /></div>
              {couponForm.discountType === "percent" && (
                <div><label className={styles.adminLabel}>Max Discount (₹)</label><input className={styles.adminInput} type="number" value={couponForm.maxDiscount} onChange={e => setCouponForm(p => ({ ...p, maxDiscount: e.target.value }))} placeholder="1000" /></div>
              )}
              <div><label className={styles.adminLabel}>Min Order (₹)</label><input className={styles.adminInput} type="number" value={couponForm.minOrderAmount} onChange={e => setCouponForm(p => ({ ...p, minOrderAmount: e.target.value }))} /></div>
              <div><label className={styles.adminLabel}>Total Usage Limit</label><input className={styles.adminInput} type="number" value={couponForm.usageLimit} onChange={e => setCouponForm(p => ({ ...p, usageLimit: e.target.value }))} placeholder="Blank = unlimited" /></div>
              <div><label className={styles.adminLabel}>Per User Limit</label><input className={styles.adminInput} type="number" value={couponForm.perUserLimit} onChange={e => setCouponForm(p => ({ ...p, perUserLimit: e.target.value }))} /></div>
              <div><label className={styles.adminLabel}>Expires At</label><input className={styles.adminInput} type="date" value={couponForm.expiresAt} onChange={e => setCouponForm(p => ({ ...p, expiresAt: e.target.value }))} /></div>
            </div>
            <div style={{ display:"flex", gap:10, marginTop:14 }}>
              <button className={styles.modalBtn} style={{ background:"var(--orange)" }} onClick={saveCoupon} disabled={couponLoading}>
                {couponLoading ? "Saving…" : editingCoupon ? "Update Coupon" : "Create Coupon"}
              </button>
              {editingCoupon && (
                <button className={styles.modalBtn} style={{ background:"#6b7280" }}
                  onClick={() => { setEditingCoupon(null); setCouponForm({ code:"", description:"", discountType:"flat", discountValue:"", maxDiscount:"", minOrderAmount:"", usageLimit:"", perUserLimit:1, expiresAt:"" }); }}>
                  Cancel
                </button>
              )}
            </div>
          </div>

          <div style={{ marginTop:20 }}>
            <div className={styles.thead} style={{ gridTemplateColumns:"1.5fr 2fr 1fr 1fr 1fr 90px" }}>
              <span>Code</span><span>Description</span><span>Discount</span><span>Used</span><span>Expires</span><span>Actions</span>
            </div>
            {coupons.map(c => (
              <div key={c._id} className={styles.trow} style={{ gridTemplateColumns:"1.5fr 2fr 1fr 1fr 1fr 90px" }}>
                <div className={styles.tcell}><strong style={{ fontFamily:"monospace", letterSpacing:1, color:"var(--orange)" }}>{c.code}</strong></div>
                <div className={styles.tcell}>{c.description || "—"}</div>
                <div className={styles.tcell}>{c.discountType === "flat" ? `₹${c.discountValue} off` : `${c.discountValue}% off`}</div>
                <div className={styles.tcell}>{c.usedCount}{c.usageLimit ? `/${c.usageLimit}` : ""}</div>
                <div className={styles.tcell}>{c.expiresAt ? new Date(c.expiresAt).toLocaleDateString("en-IN") : "Never"}</div>
                <div className={`${styles.tcell} ${styles.actions}`}>
                  <button className={styles.actBtn} onClick={() => startEditCoupon(c)}>✏️</button>
                  <button className={`${styles.actBtn} ${styles.red}`} onClick={() => deleteCouponItem(c._id)}>🗑</button>
                </div>
              </div>
            ))}
            {coupons.length === 0 && !couponLoading && <div className={styles.empty}>No coupons yet</div>}
          </div>
        </div>
      )}

      {/* ── UI CONFIG ── */}
      {tab === "uiconfig" && (
        <div>
          {/* Header */}
          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:16, flexWrap:"wrap", gap:10 }}>
            <div>
              <div className={styles.secHead} style={{ marginBottom:2 }}>🎨 Category Manager</div>
              <p style={{ fontSize:11, color:"var(--muted)", margin:0 }}>
                Add, edit, delete categories &amp; subcategories. Changes go live on all pages instantly after Save.
              </p>
            </div>
            <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
              <button className={styles.qaBtnSec} onClick={resetCatConfig}>↺ Reset Defaults</button>
              <button className={styles.qaBtn} onClick={() => setNewCat({ label:"", slug:"", emoji:"📁", bg:"#F5F5F5" })}>＋ Add Category</button>
              <button className={styles.qaBtn} style={{ background:"#16a34a" }} onClick={saveCatConfig} disabled={catSaving}>
                {catSaving ? "Saving…" : "💾 Save All"}
              </button>
            </div>
          </div>

          {!catConfig ? (
            <Loader text="Loading categories…" />
          ) : (
            <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
              {catConfig.map((cat, catIdx) => {
                const visibleSubs = (cat.subcategories || []).filter(s => s.visible).length;
                const isExpanded  = expandedCat === cat.slug;
                return (
                  <div key={cat.slug} className={styles.revCard} style={{ padding:"12px 16px" }}>

                    {/* ── Category row ── */}
                    <div style={{ display:"flex", alignItems:"center", gap:10, flexWrap:"wrap" }}>
                      {/* Reorder */}
                      <div style={{ display:"flex", flexDirection:"column", gap:1 }}>
                        <button onClick={() => moveCat(cat.slug, -1)} disabled={catIdx === 0}
                          style={{ background:"none", border:"none", cursor:"pointer", fontSize:11, lineHeight:1, color: catIdx===0?"#d1d5db":"var(--muted)", padding:"1px 4px" }}>▲</button>
                        <button onClick={() => moveCat(cat.slug, 1)} disabled={catIdx === catConfig.length-1}
                          style={{ background:"none", border:"none", cursor:"pointer", fontSize:11, lineHeight:1, color: catIdx===catConfig.length-1?"#d1d5db":"var(--muted)", padding:"1px 4px" }}>▼</button>
                      </div>

                      {/* Visibility toggle */}
                      <button onClick={() => toggleCatVisible(cat.slug)} title={cat.visible ? "Hide" : "Show"}
                        style={{ width:40, height:22, borderRadius:11, border:"none", cursor:"pointer", background: cat.visible ? "var(--orange)" : "#d1d5db", position:"relative", flexShrink:0, transition:"background .2s" }}>
                        <span style={{ position:"absolute", top:3, left: cat.visible ? 21 : 3, width:16, height:16, borderRadius:"50%", background:"white", transition:"left .2s", display:"block" }} />
                      </button>

                      {/* Emoji + label */}
                      <span style={{ fontSize:20 }}>{cat.emoji}</span>
                      <div style={{ flex:1, minWidth:0 }}>
                        <span style={{ fontSize:13, fontWeight:700, color: cat.visible ? "var(--navy)" : "var(--muted)" }}>{cat.label}</span>
                        <span style={{ fontSize:10, color:"var(--muted)", marginLeft:8 }}>{cat.slug}</span>
                        <span style={{ fontSize:10, color:"var(--muted)", marginLeft:8 }}>{visibleSubs}/{(cat.subcategories||[]).length} visible</span>
                      </div>

                      {/* Actions */}
                      <div style={{ display:"flex", gap:4 }}>
                        <button className={styles.actBtn} onClick={() => setEditCat({ ...cat })} title="Edit">✏️</button>
                        <button className={styles.actBtn} onClick={() => setExpandedCat(isExpanded ? null : cat.slug)} title="Subcategories">
                          {isExpanded ? "▲" : "▼"} Subs
                        </button>
                        <button className={`${styles.actBtn} ${styles.red}`} onClick={() => deleteCategory(cat.slug)} title="Delete category">🗑</button>
                      </div>
                    </div>

                    {/* ── Subcategory list ── */}
                    {isExpanded && (
                      <div style={{ marginTop:12, paddingTop:12, borderTop:"1px solid var(--border)" }}>
                        <div style={{ display:"flex", flexWrap:"wrap", gap:6, marginBottom:10 }}>
                          {(cat.subcategories || []).map(sub => (
                            <div key={sub.name} style={{ display:"flex", alignItems:"center", gap:3,
                              padding:"4px 10px", borderRadius:20, fontSize:11, fontWeight:700,
                              border: sub.visible ? "1.5px solid var(--orange)" : "1.5px solid var(--border)",
                              background: sub.visible ? "#fff8f4" : "#f8fafc",
                            }}>
                              {/* Edit inline */}
                              {editSubKey?.slug === cat.slug && editSubKey?.name === sub.name ? (
                                <>
                                  <input value={editSubVal} onChange={e => setEditSubVal(e.target.value)}
                                    onKeyDown={e => { if(e.key==='Enter') saveEditSub(); if(e.key==='Escape'){setEditSubKey(null);setEditSubVal('');} }}
                                    autoFocus style={{ fontSize:11, width:100, border:"1px solid var(--orange)", borderRadius:4, padding:"2px 6px", outline:"none" }} />
                                  <button onClick={saveEditSub} style={{ background:"none", border:"none", cursor:"pointer", color:"#16a34a", fontSize:13, padding:0 }}>✓</button>
                                  <button onClick={() => { setEditSubKey(null); setEditSubVal(''); }} style={{ background:"none", border:"none", cursor:"pointer", color:"var(--muted)", fontSize:13, padding:0 }}>✕</button>
                                </>
                              ) : (
                                <>
                                  <button onClick={() => toggleSubVisible(cat.slug, sub.name)}
                                    style={{ background:"none", border:"none", cursor:"pointer", color: sub.visible ? "var(--orange)" : "var(--muted)", fontWeight:700, fontSize:11, padding:0 }}>
                                    {sub.visible ? "✓ " : ""}{sub.name}
                                  </button>
                                  <button onClick={() => { setEditSubKey({ slug: cat.slug, name: sub.name }); setEditSubVal(sub.name); }}
                                    style={{ background:"none", border:"none", cursor:"pointer", fontSize:11, padding:"0 2px", color:"var(--muted)" }} title="Rename">✏️</button>
                                  <button onClick={() => deleteSub(cat.slug, sub.name)}
                                    style={{ background:"none", border:"none", cursor:"pointer", fontSize:11, padding:"0 2px", color:"#dc2626" }} title="Delete">×</button>
                                </>
                              )}
                            </div>
                          ))}
                        </div>

                        {/* Add subcategory row */}
                        {newSubSlug === cat.slug ? (
                          <div style={{ display:"flex", gap:6, alignItems:"center" }}>
                            <input autoFocus value={newSubVal} onChange={e => setNewSubVal(e.target.value)}
                              onKeyDown={e => { if(e.key==='Enter') addSub(cat.slug); if(e.key==='Escape'){ setNewSubSlug(null); setNewSubVal(''); } }}
                              placeholder="Subcategory name…"
                              style={{ fontSize:12, border:"1.5px solid var(--orange)", borderRadius:8, padding:"6px 12px", outline:"none", fontFamily:"inherit" }} />
                            <button className={styles.qaBtn} style={{ padding:"6px 14px", fontSize:12 }} onClick={() => addSub(cat.slug)}>Add</button>
                            <button className={styles.qaBtnSec} style={{ padding:"6px 14px", fontSize:12 }} onClick={() => { setNewSubSlug(null); setNewSubVal(''); }}>Cancel</button>
                          </div>
                        ) : (
                          <button onClick={() => { setNewSubSlug(cat.slug); setNewSubVal(''); }}
                            style={{ fontSize:11, fontWeight:700, color:"var(--orange)", background:"none", border:"1.5px dashed var(--orange)", borderRadius:20, padding:"4px 14px", cursor:"pointer" }}>
                            ＋ Add Subcategory
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <div style={{ marginTop:16, display:"flex", gap:8, justifyContent:"flex-end" }}>
            <button className={styles.qaBtnSec} onClick={resetCatConfig}>↺ Reset Defaults</button>
            <button className={styles.qaBtn} style={{ background:"#16a34a" }} onClick={saveCatConfig} disabled={catSaving}>
              {catSaving ? "Saving…" : "💾 Save All"}
            </button>
          </div>
        </div>
      )}

      {/* ── ADD CATEGORY MODAL ── */}
      {newCat && (
        <div className={styles.overlay} onClick={() => setNewCat(null)}>
          <div className={styles.smallModal} onClick={e => e.stopPropagation()}>
            <h3 className={styles.modalTitle}>＋ New Category</h3>
            <div style={{ display:"flex", flexDirection:"column", gap:12, marginTop:14 }}>
              <div>
                <label style={{ fontSize:11, fontWeight:700, color:"var(--navy)", display:"block", marginBottom:5 }}>Label *</label>
                <input className={styles.search} value={newCat.label}
                  onChange={e => setNewCat(p => ({ ...p, label: e.target.value, slug: e.target.value.toLowerCase().replace(/\s+/g,'-').replace(/[^a-z0-9-]/g,'') }))}
                  placeholder="e.g. Pet Services" autoFocus />
              </div>
              <div>
                <label style={{ fontSize:11, fontWeight:700, color:"var(--navy)", display:"block", marginBottom:5 }}>Slug (auto-generated)</label>
                <input className={styles.search} value={newCat.slug}
                  onChange={e => setNewCat(p => ({ ...p, slug: e.target.value.toLowerCase().replace(/\s+/g,'-').replace(/[^a-z0-9-]/g,'') }))}
                  placeholder="e.g. pet-services" />
              </div>
              <div style={{ display:"flex", gap:10 }}>
                <div style={{ flex:1 }}>
                  <label style={{ fontSize:11, fontWeight:700, color:"var(--navy)", display:"block", marginBottom:5 }}>Emoji</label>
                  <input className={styles.search} value={newCat.emoji} onChange={e => setNewCat(p => ({ ...p, emoji: e.target.value }))} placeholder="🐾" style={{ maxWidth:70 }} />
                </div>
                <div style={{ flex:1 }}>
                  <label style={{ fontSize:11, fontWeight:700, color:"var(--navy)", display:"block", marginBottom:5 }}>BG Color</label>
                  <input type="color" value={newCat.bg} onChange={e => setNewCat(p => ({ ...p, bg: e.target.value }))}
                    style={{ width:"100%", height:36, border:"1.5px solid var(--border)", borderRadius:8, cursor:"pointer", padding:2 }} />
                </div>
              </div>
            </div>
            <div className={styles.modalActions} style={{ marginTop:16, padding:0, border:"none" }}>
              <button className={styles.modalBtn} style={{ background:"#6b7280" }} onClick={() => setNewCat(null)}>Cancel</button>
              <button className={styles.modalBtn} style={{ background:"#16a34a" }} onClick={addCategory}>Add Category</button>
            </div>
          </div>
        </div>
      )}

      {/* ── EDIT CATEGORY MODAL ── */}
      {editCat && (
        <div className={styles.overlay} onClick={() => setEditCat(null)}>
          <div className={styles.smallModal} onClick={e => e.stopPropagation()}>
            <h3 className={styles.modalTitle}>✏️ Edit Category</h3>
            <div style={{ display:"flex", flexDirection:"column", gap:12, marginTop:14 }}>
              <div>
                <label style={{ fontSize:11, fontWeight:700, color:"var(--navy)", display:"block", marginBottom:5 }}>Label *</label>
                <input className={styles.search} value={editCat.label} autoFocus
                  onChange={e => setEditCat(p => ({ ...p, label: e.target.value }))} />
              </div>
              <div style={{ display:"flex", gap:10 }}>
                <div style={{ flex:1 }}>
                  <label style={{ fontSize:11, fontWeight:700, color:"var(--navy)", display:"block", marginBottom:5 }}>Emoji</label>
                  <input className={styles.search} value={editCat.emoji} onChange={e => setEditCat(p => ({ ...p, emoji: e.target.value }))} style={{ maxWidth:70 }} />
                </div>
                <div style={{ flex:1 }}>
                  <label style={{ fontSize:11, fontWeight:700, color:"var(--navy)", display:"block", marginBottom:5 }}>BG Color</label>
                  <input type="color" value={editCat.bg || '#F5F5F5'} onChange={e => setEditCat(p => ({ ...p, bg: e.target.value }))}
                    style={{ width:"100%", height:36, border:"1.5px solid var(--border)", borderRadius:8, cursor:"pointer", padding:2 }} />
                </div>
              </div>
            </div>
            <div className={styles.modalActions} style={{ marginTop:16, padding:0, border:"none" }}>
              <button className={styles.modalBtn} style={{ background:"#6b7280" }} onClick={() => setEditCat(null)}>Cancel</button>
              <button className={styles.modalBtn} style={{ background:"#1B3A6B" }} onClick={saveEditCat}>Save Changes</button>
            </div>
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
                {/* ── Edit diff — prominent at top when owner re-edited ── */}
                {bizModal.isEdited && (
                  <div style={{ background: "#fffbeb", border: "2px solid #f59e0b", borderRadius: 10, padding: "12px 16px", marginBottom: 14 }}>
                    <h4 style={{ fontSize: 13, fontWeight: 800, color: "#92400e", margin: "0 0 10px", display: "flex", alignItems: "center", gap: 6 }}>
                      ✏️ Owner Re-edited — Review Changes Before Approving
                    </h4>
                    {bizModal.editDiff?.diff && Object.keys(bizModal.editDiff.diff).length > 0 ? (
                      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                        {Object.entries(bizModal.editDiff.diff).map(([field, { before, after }]) => (
                          <div key={field} style={{ background: "#fff", border: "1px solid #fcd34d", borderRadius: 8, padding: "7px 10px", fontSize: 12 }}>
                            <div style={{ fontWeight: 700, color: "#92400e", marginBottom: 3, textTransform: "capitalize" }}>{field.replace(/([A-Z])/g, ' $1')}</div>
                            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                              <span style={{ background: "#fee2e2", color: "#991b1b", padding: "2px 8px", borderRadius: 4 }}>Before: {typeof before === 'object' ? JSON.stringify(before) : String(before ?? '—')}</span>
                              <span style={{ background: "#dcfce7", color: "#166534", padding: "2px 8px", borderRadius: 4 }}>After: {typeof after === 'object' ? JSON.stringify(after) : String(after ?? '—')}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p style={{ fontSize: 12, color: "#92400e", margin: 0 }}>No text field changes detected — owner may have only updated hours, location, or photos.</p>
                    )}
                    <div style={{ marginTop: 10, display: "flex", gap: 8 }}>
                      <button className={styles.modalBtn} style={{ background: "#16a34a", fontSize: 12, padding: "6px 14px" }} onClick={() => { approveListing(bizModal._id, true); setBizModal(null); }}>✅ Approve Changes</button>
                      <button className={styles.modalBtn} style={{ background: "#dc2626", fontSize: 12, padding: "6px 14px" }} onClick={() => { setApprovalModal({ ...bizModal, _reject: true }); setBizModal(null); }}>❌ Reject</button>
                    </div>
                  </div>
                )}

                {/* ── Photos — always visible with approval controls ── */}
                <div style={{ background: bizModal.photos?.some(p => p.status === 'pending') ? "#fff7ed" : "#f9fafb", border: `2px solid ${bizModal.photos?.some(p => p.status === 'pending') ? '#f59e0b' : '#e5e7eb'}`, borderRadius: 10, padding: "12px 16px", marginBottom: 14 }}>
                  <h4 style={{ fontSize: 13, fontWeight: 700, margin: "0 0 10px", display: "flex", alignItems: "center", gap: 8 }}>
                    📷 Photos
                    {bizModal.photos?.some(p => p.status === 'pending') && (
                      <span style={{ background: "#f59e0b", color: "#fff", fontSize: 11, padding: "1px 8px", borderRadius: 10, fontWeight: 700 }}>
                        {bizModal.photos.filter(p => p.status === 'pending').length} need approval
                      </span>
                    )}
                    {!bizModal.photos?.length && <span style={{ fontSize: 11, color: "#9ca3af", fontWeight: 400 }}>No photos uploaded</span>}
                  </h4>
                  {bizModal.photos?.length > 0 ? (
                    <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                      {bizModal.photos.map((p, i) => {
                        const st = p.status || 'approved';
                        return (
                          <div key={i} style={{ width: 110 }}>
                            <div style={{ position: "relative" }}>
                              <img src={p.url} alt="" loading="lazy" style={{ width: 110, height: 80, objectFit: "cover", borderRadius: 7, border: `3px solid ${st === 'pending' ? '#f59e0b' : st === 'rejected' ? '#dc2626' : '#16a34a'}` }} />
                              <span style={{ position: "absolute", top: 3, right: 3, fontSize: 10, background: st === 'pending' ? '#f59e0b' : st === 'rejected' ? '#dc2626' : '#16a34a', color: '#fff', padding: "1px 5px", borderRadius: 4, fontWeight: 700 }}>
                                {st === 'pending' ? '⏳' : st === 'rejected' ? '✕' : '✓'}
                              </span>
                            </div>
                            {st === 'pending' && (
                              <div style={{ display: "flex", gap: 3, marginTop: 4 }}>
                                <button onClick={() => handlePhotoStatus(bizModal._id, p.url, 'approved')} style={{ flex: 1, fontSize: 11, padding: "3px 0", background: "#16a34a", color: "#fff", border: "none", borderRadius: 5, cursor: "pointer", fontWeight: 700 }}>✓ Approve</button>
                                <button onClick={() => handlePhotoStatus(bizModal._id, p.url, 'rejected')} style={{ flex: 1, fontSize: 11, padding: "3px 0", background: "#dc2626", color: "#fff", border: "none", borderRadius: 5, cursor: "pointer", fontWeight: 700 }}>✕</button>
                              </div>
                            )}
                            {st === 'rejected' && (
                              <button onClick={() => handlePhotoStatus(bizModal._id, p.url, 'approved')} style={{ width: "100%", marginTop: 4, fontSize: 10, padding: "2px 0", background: "#16a34a", color: "#fff", border: "none", borderRadius: 5, cursor: "pointer" }}>Restore</button>
                            )}
                            {st === 'approved' && (
                              <button onClick={() => handlePhotoStatus(bizModal._id, p.url, 'rejected')} style={{ width: "100%", marginTop: 4, fontSize: 10, padding: "2px 0", background: "#6b7280", color: "#fff", border: "none", borderRadius: 5, cursor: "pointer" }}>Remove</button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p style={{ fontSize: 12, color: "#9ca3af", margin: 0 }}>This listing has no photos yet.</p>
                  )}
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
                      <div className={styles.bizRow}><span>Featured</span><span>{bizModal.featured ? `⭐ Yes${bizModal.featuredUntil ? ` (until ${new Date(bizModal.featuredUntil).toLocaleDateString("en-IN")})` : " (Forever)"}` : "—"}</span></div>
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
                  <button className={styles.modalBtn} style={{ background: bizModal.featured ? "#6b7280" : "#7C3AED" }} onClick={() => { openFeatureModal(bizModal); setBizModal(null); }}>
                    {bizModal.featured ? "Remove Featured" : "⭐ Set Featured"}
                  </button>
                  {(bizModal.owner?.email || bizModal.email) && (
                    <a
                      className={styles.modalBtn}
                      style={{ background:"#0284c7", textDecoration:"none", display:"inline-flex", alignItems:"center" }}
                      href={`mailto:${bizModal.owner?.email || bizModal.email}?subject=Your NavSankalp Listing: ${encodeURIComponent(bizModal.name)}&body=Hi ${encodeURIComponent(bizModal.owner?.name || "there")},%0A%0ARegarding your listing "${encodeURIComponent(bizModal.name)}" on NavSankalp:%0A%0A`}
                    >
                      ✉️ Email Owner
                    </a>
                  )}
                  <button className={styles.modalBtn} style={{ background:"#1B3A6B" }} onClick={() => window.open(`/listing/${bizModal._id}`, "_blank")}>🔗 Public Page</button>
                  <button className={styles.modalBtn} style={{ background:"#6b7280" }} onClick={() => setBizModal(null)}>Close</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ── APPROVE / REJECT MODAL ── */}
      {/* ── Search Intent / Analytics ────────────────────── */}
      {tab === "intent" && (
        <div>
          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:20, flexWrap:"wrap", gap:10 }}>
            <div>
              <div className={styles.secHead} style={{ marginBottom:2 }}>🧠 Search Intelligence</div>
              <p style={{ fontSize:11, color:"var(--muted)", margin:0 }}>What users are searching, demand gaps, and behaviour patterns.</p>
            </div>
            <select value={intentDays} onChange={e => setIntentDays(Number(e.target.value))}
              style={{ padding:"6px 12px", borderRadius:8, border:"1px solid #e5e7eb", fontSize:13 }}>
              <option value={7}>Last 7 days</option>
              <option value={30}>Last 30 days</option>
              <option value={90}>Last 90 days</option>
            </select>
          </div>

          {intentLoading ? <Loader text="Loading analytics…" /> : !intent ? null : (
            <div style={{ display:"flex", flexDirection:"column", gap:20 }}>

              {/* Summary cards */}
              <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(160px,1fr))", gap:12 }}>
                {[
                  { label:"Total Searches", value: intent.summary.totalSearches, icon:"🔍", color:"#2563eb" },
                  { label:"Unique Users", value: intent.summary.uniqueUsers, icon:"👤", color:"#16a34a" },
                  { label:"Zero Result Searches", value: intent.summary.zeroResultSearches, icon:"❌", color:"#dc2626" },
                  { label:"Gap Rate", value: intent.summary.zeroResultRate, icon:"📉", color:"#f59e0b" },
                ].map(s => (
                  <div key={s.label} className={styles.statCard} style={{ borderTop:`3px solid ${s.color}` }}>
                    <div className={styles.statIcon}>{s.icon}</div>
                    <div className={styles.statVal}>{s.value}</div>
                    <div className={styles.statLabel}>{s.label}</div>
                  </div>
                ))}
              </div>

              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:16 }}>
                {/* Top searched queries */}
                <div className={styles.revCard}>
                  <div className={styles.secHead} style={{ fontSize:13, marginBottom:12 }}>🔥 Top Searched Keywords</div>
                  {intent.topQueries.length === 0 ? <p style={{ fontSize:12, color:"#aaa" }}>No data yet</p> : (
                    <table style={{ width:"100%", fontSize:12, borderCollapse:"collapse" }}>
                      <thead><tr style={{ color:"#888" }}>
                        <th style={{ textAlign:"left", paddingBottom:6 }}>Keyword</th>
                        <th style={{ textAlign:"right", paddingBottom:6 }}>Searches</th>
                      </tr></thead>
                      <tbody>
                        {intent.topQueries.map((q, i) => (
                          <tr key={i} style={{ borderTop:"1px solid #f0f0f0" }}>
                            <td style={{ padding:"6px 0" }}>{q._id || "(blank)"}</td>
                            <td style={{ textAlign:"right", fontWeight:700, color:"#2563eb" }}>{q.count}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>

                {/* Business gaps — zero result queries */}
                <div className={styles.revCard} style={{ border:"1px solid #fee2e2" }}>
                  <div className={styles.secHead} style={{ fontSize:13, marginBottom:4, color:"#dc2626" }}>🚨 Demand Gaps (0 results)</div>
                  <p style={{ fontSize:11, color:"#888", marginBottom:12 }}>Users searched these but found nothing — add these businesses!</p>
                  {intent.topZeroQueries.length === 0 ? <p style={{ fontSize:12, color:"#aaa" }}>No gaps found 🎉</p> : (
                    <table style={{ width:"100%", fontSize:12, borderCollapse:"collapse" }}>
                      <thead><tr style={{ color:"#888" }}>
                        <th style={{ textAlign:"left", paddingBottom:6 }}>Search Term</th>
                        <th style={{ textAlign:"right", paddingBottom:6 }}>Times</th>
                        <th style={{ textAlign:"right", paddingBottom:6 }}>Cities</th>
                      </tr></thead>
                      <tbody>
                        {intent.topZeroQueries.map((q, i) => (
                          <tr key={i} style={{ borderTop:"1px solid #fee2e2" }}>
                            <td style={{ padding:"6px 0", fontWeight:600, color:"#dc2626" }}>{q._id}</td>
                            <td style={{ textAlign:"right", fontWeight:700 }}>{q.count}</td>
                            <td style={{ textAlign:"right", fontSize:11, color:"#888" }}>{(q.cities || []).slice(0,2).join(", ")}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>

              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:16 }}>
                {/* Device breakdown */}
                <div className={styles.revCard}>
                  <div className={styles.secHead} style={{ fontSize:13, marginBottom:12 }}>📱 Device Breakdown</div>
                  {intent.deviceBreakdown.map(d => (
                    <div key={d._id} style={{ display:"flex", justifyContent:"space-between", fontSize:13, padding:"4px 0" }}>
                      <span style={{ textTransform:"capitalize" }}>{d._id}</span>
                      <strong>{d.count}</strong>
                    </div>
                  ))}
                </div>

                {/* Source breakdown */}
                <div className={styles.revCard}>
                  <div className={styles.secHead} style={{ fontSize:13, marginBottom:12 }}>📍 Traffic Source</div>
                  {intent.sourceBreakdown.map(s => (
                    <div key={s._id} style={{ display:"flex", justifyContent:"space-between", fontSize:13, padding:"4px 0" }}>
                      <span style={{ textTransform:"capitalize" }}>{s._id?.replace("_"," ")}</span>
                      <strong>{s.count}</strong>
                    </div>
                  ))}
                </div>

                {/* Top cities */}
                <div className={styles.revCard}>
                  <div className={styles.secHead} style={{ fontSize:13, marginBottom:12 }}>🌆 Top Cities</div>
                  {intent.topCities.map(c => (
                    <div key={c._id} style={{ display:"flex", justifyContent:"space-between", fontSize:13, padding:"4px 0" }}>
                      <span>{c._id}</span>
                      <strong>{c.count}</strong>
                    </div>
                  ))}
                </div>
              </div>

              {/* Daily trend */}
              <div className={styles.revCard}>
                <div className={styles.secHead} style={{ fontSize:13, marginBottom:12 }}>📈 Daily Search Trend</div>
                {intent.dailyTrend.length === 0 ? <p style={{ fontSize:12, color:"#aaa" }}>No data yet</p> : (
                  <div style={{ display:"flex", alignItems:"flex-end", gap:4, height:80, overflowX:"auto" }}>
                    {(() => {
                      const max = Math.max(...intent.dailyTrend.map(d => d.count), 1);
                      return intent.dailyTrend.map(d => (
                        <div key={d.date} title={`${d.date}: ${d.count} searches`}
                          style={{ display:"flex", flexDirection:"column", alignItems:"center", gap:2, flex:"0 0 auto", minWidth:28 }}>
                          <div style={{ width:20, background:"#2563eb", borderRadius:"4px 4px 0 0",
                            height: Math.max(4, (d.count / max) * 64) + "px", transition:"height 0.3s" }} />
                          <span style={{ fontSize:9, color:"#aaa", transform:"rotate(-45deg)", whiteSpace:"nowrap" }}>
                            {d.date?.slice(5)}
                          </span>
                        </div>
                      ));
                    })()}
                  </div>
                )}
              </div>

            </div>
          )}
        </div>
      )}

      {/* ── PAYMENTS ─────────────────────────────────────── */}
      {tab === "payments" && (
        <div className={styles.section}>
          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:16, flexWrap:"wrap", gap:10 }}>
            <div>
              <div className={styles.secHead} style={{ marginBottom:2 }}>💳 Payment Records</div>
              <p style={{ fontSize:11, color:"var(--muted)", margin:0 }}>{payTotal} total · showing page {payPage}</p>
            </div>
            <select value={payStatus} onChange={e => { setPayStatus(e.target.value); setPayPage(1); }}
              style={{ padding:"6px 12px", borderRadius:8, border:"1px solid #e5e7eb", fontSize:13 }}>
              <option value="all">All Payments</option>
              <option value="paid">✅ Paid</option>
              <option value="created">⏳ Initiated</option>
              <option value="failed">❌ Failed</option>
              <option value="refunded">↩️ Refunded</option>
            </select>
          </div>

          {payLoading ? <p style={{ color:"var(--muted)", fontSize:13 }}>Loading…</p> : payments.length === 0 ? (
            <p style={{ textAlign:"center", color:"var(--muted)", padding:32, fontSize:13 }}>No payments found</p>
          ) : (
            <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
              {payments.map(p => {
                const statusColor = p.status==="paid" ? { bg:"#dcfce7", fg:"#15803d" } : p.status==="failed" ? { bg:"#fee2e2", fg:"#b91c1c" } : p.status==="refunded" ? { bg:"#fef9c3", fg:"b45309" } : { bg:"#f3f4f6", fg:"#6b7280" };
                return (
                  <div key={p._id} style={{ background:"white", borderRadius:12, border:"1px solid var(--border)", padding:"14px 16px" }}>
                    {/* Row 1: status badge + amount + date */}
                    <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:8, flexWrap:"wrap", gap:6 }}>
                      <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                        <span style={{ padding:"3px 10px", borderRadius:20, fontSize:11, fontWeight:700, background:statusColor.bg, color:statusColor.fg }}>{p.status}</span>
                        <span style={{ fontWeight:800, fontSize:16, color:"var(--navy)" }}>₹{(p.amount||0).toLocaleString()}</span>
                        {p.discountAmount > 0 && <span style={{ fontSize:11, color:"#16a34a" }}>−₹{p.discountAmount} off</span>}
                      </div>
                      <span style={{ fontSize:11, color:"var(--muted)" }}>{new Date(p.createdAt).toLocaleDateString("en-IN", { day:"numeric", month:"short", year:"numeric", hour:"2-digit", minute:"2-digit" })}</span>
                    </div>
                    {/* Row 2: business + owner */}
                    <div style={{ display:"flex", gap:16, flexWrap:"wrap", marginBottom:6 }}>
                      <div>
                        <div style={{ fontSize:10, color:"var(--muted)", marginBottom:1 }}>BUSINESS</div>
                        <div style={{ fontWeight:700, fontSize:13 }}>{p.listing?.name || <span style={{ color:"var(--muted)" }}>Not linked</span>}</div>
                      </div>
                      <div>
                        <div style={{ fontSize:10, color:"var(--muted)", marginBottom:1 }}>OWNER</div>
                        <div style={{ fontSize:12 }}>{p.user?.name || "—"}</div>
                        {p.user?.phone && <div style={{ fontSize:11, color:"var(--muted)" }}>{p.user.phone}</div>}
                      </div>
                      <div>
                        <div style={{ fontSize:10, color:"var(--muted)", marginBottom:1 }}>PLAN</div>
                        <div style={{ fontSize:12 }}>{p.plan?.name || "—"}</div>
                      </div>
                      {p.coupon && <div>
                        <div style={{ fontSize:10, color:"var(--muted)", marginBottom:1 }}>COUPON</div>
                        <div style={{ fontSize:12, color:"#16a34a", fontWeight:700 }}>{p.coupon}</div>
                      </div>}
                    </div>
                    {/* Row 3: Razorpay IDs */}
                    <div style={{ fontSize:10, color:"var(--muted)", fontFamily:"monospace", wordBreak:"break-all" }}>
                      Order: {p.merchantTransactionId || "—"}
                      {p.gatewayPaymentId && <> · Pay: {p.gatewayPaymentId}</>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {payTotal > 30 && (
            <div style={{ display:"flex", gap:8, marginTop:14, justifyContent:"center" }}>
              {payPage > 1 && <button className={styles.pageBtn} onClick={() => fetchPayments(payPage - 1)}>← Prev</button>}
              <span style={{ fontSize:12, padding:"6px 10px" }}>Page {payPage} of {Math.ceil(payTotal/30)}</span>
              {payPage < Math.ceil(payTotal/30) && <button className={styles.pageBtn} onClick={() => fetchPayments(payPage + 1)}>Next →</button>}
            </div>
          )}
        </div>
      )}

      {/* ── SUPPORT TICKETS ──────────────────────────────── */}
      {tab === "support" && !openTicket && (
        <div className={styles.section}>
          <h2 className={styles.sectionTitle}>🎫 Support Tickets</h2>

          {/* Summary cards */}
          {ticketSummary && (
            <div className={styles.statsRow} style={{ marginBottom: 20 }}>
              {[
                { label: "Open",        val: ticketSummary.open,       color: "#DC2626" },
                { label: "In Progress", val: ticketSummary.inProgress, color: "#2563EB" },
                { label: "Resolved",    val: ticketSummary.resolved,   color: "#16A34A" },
                { label: "Total",       val: ticketSummary.total,      color: "#6B7280" },
              ].map(s => (
                <div key={s.label} className={styles.statCard} style={{ borderTop: `3px solid ${s.color}` }}>
                  <div className={styles.statVal}>{s.val}</div>
                  <div className={styles.statLabel}>{s.label}</div>
                </div>
              ))}
            </div>
          )}

          {/* Filters */}
          <div className={styles.filterRow}>
            <input className={styles.searchInput} placeholder="Search by ID, name, email…"
              value={ticketSearch} onChange={e => setTicketSearch(e.target.value)} />
            <select className={styles.filterSelect} value={ticketStatus} onChange={e => setTicketStatus(e.target.value)}>
              <option value="all">All Status</option>
              <option value="open">Open</option>
              <option value="in_progress">In Progress</option>
              <option value="resolved">Resolved</option>
              <option value="closed">Closed</option>
            </select>
            <select className={styles.filterSelect} value={ticketPriority} onChange={e => setTicketPriority(e.target.value)}>
              <option value="all">All Priority</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>

          {/* Table */}
          {ticketLoading ? <div className={styles.loading}>Loading…</div> : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Ticket ID</th><th>Subject</th><th>User / Contact</th>
                    <th>Category</th><th>Status</th><th>Priority</th>
                    <th>Replies</th><th>Date</th><th></th>
                  </tr>
                </thead>
                <tbody>
                  {tickets.map(t => {
                    const stColors = { open:"#DC2626", in_progress:"#2563EB", resolved:"#16A34A", closed:"#6B7280" };
                    const prColors = { high:"#DC2626", medium:"#E8763A", low:"#6B7280" };
                    return (
                      <tr key={t._id}>
                        <td><span style={{ fontFamily:"monospace", fontSize:11, fontWeight:700, color:"var(--orange)" }}>{t.ticketId}</span></td>
                        <td style={{ maxWidth:180 }}>
                          <div style={{ fontWeight:700, fontSize:13, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>{t.subject}</div>
                        </td>
                        <td>
                          <div style={{ fontSize:12, fontWeight:700 }}>{t.name}</div>
                          {t.email && <div style={{ fontSize:11, color:"#6B7280" }}>{t.email}</div>}
                          {t.phone && <div style={{ fontSize:11, color:"#6B7280" }}>📞 {t.phone}</div>}
                          {t.userId && <div style={{ fontSize:10, color:"#2563EB" }}>🔗 Registered User</div>}
                        </td>
                        <td style={{ fontSize:12, textTransform:"capitalize" }}>{t.category}</td>
                        <td>
                          <span style={{ background: stColors[t.status]+"22", color: stColors[t.status], fontSize:11, fontWeight:700, padding:"3px 9px", borderRadius:20 }}>
                            {t.status.replace("_"," ")}
                          </span>
                        </td>
                        <td>
                          <span style={{ color: prColors[t.priority], fontSize:12, fontWeight:700, textTransform:"uppercase" }}>{t.priority}</span>
                        </td>
                        <td style={{ fontSize:12, textAlign:"center" }}>{t.replies?.length || 0}</td>
                        <td style={{ fontSize:11, color:"#9CA3AF" }}>{new Date(t.createdAt).toLocaleDateString("en-IN",{day:"numeric",month:"short"})}</td>
                        <td>
                          <button className={styles.actionBtn} onClick={() => openAdminThread(t.ticketId)}>Open →</button>
                        </td>
                      </tr>
                    );
                  })}
                  {tickets.length === 0 && !ticketLoading && (
                    <tr><td colSpan={9} style={{ textAlign:"center", padding:32, color:"#6B7280" }}>No tickets found</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {ticketTotal > 15 && (
            <div className={styles.pagination}>
              {Array.from({ length: Math.ceil(ticketTotal / 15) }, (_, i) => i + 1)
                .map(p => <button key={p} className={`${styles.pageBtn} ${p === ticketPage ? styles.pageBtnActive : ""}`} onClick={() => fetchTickets(p)}>{p}</button>)}
            </div>
          )}
        </div>
      )}

      {/* ── Admin ticket thread view ──────────────────────── */}
      {tab === "support" && openTicket && (
        <div className={styles.section}>
          <button className={styles.backLink} onClick={() => setOpenTicket(null)}>← Back to tickets</button>

          {/* Header */}
          <div style={{ background:"white", borderRadius:14, padding:20, marginBottom:16, boxShadow:"0 1px 8px rgba(27,58,107,0.08)" }}>
            <div style={{ display:"flex", alignItems:"flex-start", justifyContent:"space-between", gap:12, flexWrap:"wrap" }}>
              <div>
                <div style={{ fontSize:11, fontWeight:700, color:"var(--orange)", marginBottom:4 }}>{openTicket.ticketId}</div>
                <h3 style={{ fontSize:18, fontWeight:800, color:"var(--navy)", margin:"0 0 8px" }}>{openTicket.subject}</h3>
                <div style={{ display:"flex", flexWrap:"wrap", gap:10, fontSize:12, color:"#6B7280" }}>
                  <span>Category: <strong style={{ textTransform:"capitalize" }}>{openTicket.category}</strong></span>
                  <span>Raised: <strong>{new Date(openTicket.createdAt).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"})}</strong></span>
                </div>
              </div>
              <div style={{ display:"flex", flex:"0 0 auto", gap:10, flexWrap:"wrap", alignItems:"center" }}>
                {/* Quick status change */}
                <select style={{ fontSize:12, fontWeight:700, border:"1.5px solid #e5e7eb", borderRadius:8, padding:"6px 10px", fontFamily:"inherit" }}
                  value={openTicket.status}
                  onChange={async e => {
                    try {
                      const data = await api.patch(`/tickets/admin/${openTicket.ticketId}`, { status: e.target.value });
                      setOpenTicket(data.ticket); fetchTickets(ticketPage);
                    } catch { toast.error("Failed to update."); }
                  }}>
                  <option value="open">Open</option>
                  <option value="in_progress">In Progress</option>
                  <option value="resolved">Resolved</option>
                  <option value="closed">Closed</option>
                </select>
                <select style={{ fontSize:12, fontWeight:700, border:"1.5px solid #e5e7eb", borderRadius:8, padding:"6px 10px", fontFamily:"inherit" }}
                  value={openTicket.priority}
                  onChange={async e => {
                    try {
                      const data = await api.patch(`/tickets/admin/${openTicket.ticketId}`, { priority: e.target.value });
                      setOpenTicket(data.ticket); fetchTickets(ticketPage);
                    } catch { toast.error("Failed to update."); }
                  }}>
                  <option value="low">Low Priority</option>
                  <option value="medium">Medium Priority</option>
                  <option value="high">High Priority</option>
                </select>
              </div>
            </div>

            {/* User contact info */}
            <div style={{ marginTop:14, background:"#F8F9FB", borderRadius:10, padding:"12px 14px", display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(160px,1fr))", gap:8 }}>
              {[
                { label:"Name",  val: openTicket.name },
                { label:"Email", val: openTicket.email || "—" },
                { label:"Phone", val: openTicket.phone || "—" },
                { label:"Account", val: openTicket.userId ? `Registered (${openTicket.userId?.role || "user"})` : "Guest" },
                { label:"Replies", val: openTicket.replies?.length || 0 },
              ].map(r => (
                <div key={r.label}>
                  <div style={{ fontSize:10, color:"#9CA3AF", fontWeight:700, textTransform:"uppercase" }}>{r.label}</div>
                  <div style={{ fontSize:13, fontWeight:700, color:"var(--navy)" }}>{r.val}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Original message */}
          <div style={{ background:"white", borderRadius:14, padding:16, marginBottom:10, boxShadow:"0 1px 6px rgba(27,58,107,0.06)" }}>
            <div style={{ fontSize:11, fontWeight:700, color:"#9CA3AF", marginBottom:6 }}>ORIGINAL MESSAGE</div>
            <p style={{ fontSize:13, color:"#374151", lineHeight:1.7, margin:0, whiteSpace:"pre-wrap" }}>{openTicket.message}</p>
          </div>

          {/* Thread */}
          {openTicket.replies.map((r, i) => (
            <div key={i} style={{
              background: r.by === "admin" ? "#EEF2FF" : "white",
              borderLeft: r.by === "admin" ? "3px solid #1B3A6B" : "3px solid var(--orange)",
              borderRadius:14, padding:14, marginBottom:10,
              boxShadow:"0 1px 6px rgba(27,58,107,0.06)"
            }}>
              <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:8 }}>
                <strong style={{ fontSize:13, color:"var(--navy)" }}>{r.by === "admin" ? `${r.name} (Support)` : r.name}</strong>
                <span style={{ fontSize:10, background: r.by==="admin"?"#1B3A6B":"var(--orange)", color:"white", padding:"2px 7px", borderRadius:20, fontWeight:700 }}>
                  {r.by === "admin" ? "ADMIN" : "USER"}
                </span>
                <span style={{ fontSize:11, color:"#9CA3AF", marginLeft:"auto" }}>
                  {new Date(r.at).toLocaleString("en-IN",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})}
                </span>
              </div>
              <p style={{ fontSize:13, color:"#374151", lineHeight:1.65, margin:0, whiteSpace:"pre-wrap" }}>{r.text}</p>
            </div>
          ))}

          {/* Admin reply form */}
          <div style={{ background:"white", borderRadius:14, padding:18, boxShadow:"0 1px 8px rgba(27,58,107,0.08)", marginTop:8 }}>
            <div style={{ fontSize:12, fontWeight:700, color:"var(--navy)", marginBottom:10 }}>Reply as Support Team</div>
            <textarea
              rows={4}
              style={{ width:"100%", border:"1.5px solid #e5e7eb", borderRadius:9, padding:"10px 13px", fontSize:13, fontFamily:"inherit", outline:"none", resize:"vertical", boxSizing:"border-box" }}
              placeholder="Type your reply to the user…"
              value={adminReplyText}
              onChange={e => setAdminReplyText(e.target.value)}
            />
            <div style={{ display:"flex", gap:10, alignItems:"center", marginTop:10, flexWrap:"wrap" }}>
              <select style={{ fontSize:12, border:"1.5px solid #e5e7eb", borderRadius:8, padding:"7px 10px", fontFamily:"inherit" }}
                value={adminReplyStatus} onChange={e => setAdminReplyStatus(e.target.value)}>
                <option value="">Keep status</option>
                <option value="in_progress">Mark In Progress</option>
                <option value="resolved">Mark Resolved</option>
                <option value="closed">Close Ticket</option>
              </select>
              <select style={{ fontSize:12, border:"1.5px solid #e5e7eb", borderRadius:8, padding:"7px 10px", fontFamily:"inherit" }}
                value={adminReplyPriority} onChange={e => setAdminReplyPriority(e.target.value)}>
                <option value="">Keep priority</option>
                <option value="high">Set High</option>
                <option value="medium">Set Medium</option>
                <option value="low">Set Low</option>
              </select>
              <button
                onClick={handleAdminReply}
                disabled={adminReplying || !adminReplyText.trim()}
                style={{ marginLeft:"auto", background:"var(--orange)", color:"white", border:"none", fontSize:13, fontWeight:700, padding:"10px 22px", borderRadius:9, cursor:"pointer", fontFamily:"inherit", opacity: adminReplying ? 0.6 : 1 }}>
                {adminReplying ? "Sending…" : "Send Reply"}
              </button>
            </div>
          </div>
        </div>
      )}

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

      {/* Featured Listing Modal */}
      {featureModal && (
        <div className={styles.overlay} onClick={() => setFeatureModal(null)}>
          <div className={styles.smallModal} onClick={e => e.stopPropagation()}>
            <h3 className={styles.modalTitle}>{featureModal.featured ? "Remove Featured" : "⭐ Set Featured"}</h3>
            <p className={styles.modalSub}>{featureModal.name}</p>
            {!featureModal.featured && (
              <div style={{ marginTop: 14 }}>
                <label style={{ fontSize: 11, fontWeight: 700, color: "var(--navy)", display: "block", marginBottom: 6 }}>
                  Featured Until <span style={{ color: "#9ca3af", fontWeight: 400 }}>(leave empty for no expiry)</span>
                </label>
                <input
                  type="date"
                  className={styles.adminInput}
                  value={featuredUntilInput}
                  min={new Date().toISOString().slice(0, 10)}
                  onChange={e => setFeaturedUntilInput(e.target.value)}
                />
              </div>
            )}
            <div className={styles.modalActions} style={{ marginTop: 16, padding: 0, border: "none" }}>
              <button className={styles.modalBtn} style={{ background: "#6b7280" }} onClick={() => setFeatureModal(null)}>Cancel</button>
              <button
                className={styles.modalBtn}
                style={{ background: featureModal.featured ? "#6b7280" : "#7C3AED" }}
                onClick={confirmFeature}
              >
                {featureModal.featured ? "Remove Featured" : "⭐ Set Featured"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
