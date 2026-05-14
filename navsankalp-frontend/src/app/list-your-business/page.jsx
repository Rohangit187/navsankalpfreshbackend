"use client";
import { useState, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import { useAuth } from "@/context/AuthContext";
import api from "@/lib/api";
import toast from "react-hot-toast";
import styles from "./page.module.css";
import LoginModal from "@/components/auth/LoginModal";

const LocationPicker = dynamic(() => import("@/components/map/LocationPicker"), { ssr: false });

// Compress a File to max 1200px / 80% JPEG before upload (~100–300 KB per photo)
async function compressImage(file) {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const MAX = 1200;
      let { width, height } = img;
      if (width > MAX || height > MAX) {
        if (width > height) { height = Math.round(height * MAX / width); width = MAX; }
        else                { width  = Math.round(width  * MAX / height); height = MAX; }
      }
      const canvas = document.createElement("canvas");
      canvas.width = width; canvas.height = height;
      canvas.getContext("2d").drawImage(img, 0, 0, width, height);
      URL.revokeObjectURL(url);
      canvas.toBlob(blob => resolve(new File([blob], file.name.replace(/\.\w+$/, ".jpg"), { type: "image/jpeg" })), "image/jpeg", 0.82);
    };
    img.src = url;
  });
}
async function compressAll(files) {
  return Promise.all(Array.from(files).map(compressImage));
}

// Steps: 1=Plan  2=Details  3=Checkout
const STEPS_META = [
  { num:1, label:"Plan"    },
  { num:2, label:"Details" },
  { num:3, label:"Payment" },
];

const DAYS = ["mon","tue","wed","thu","fri","sat","sun"];
const DAY_LABELS = { mon:"Mon",tue:"Tue",wed:"Wed",thu:"Thu",fri:"Fri",sat:"Sat",sun:"Sun" };

const EMPTY_HOURS = Object.fromEntries(
  DAYS.map(d => [d, { open:"09:00", close:"20:00", open2:"", close2:"", closed:false }])
);

const EMPTY_FORM = {
  name:"", category:"", subcategories:[], description:"",
  phone:"", altPhone:"", email:"", website:"", whatsapp:"", googleMapLink:"",
  address:{ line1:"", line2:"", city:"Jaipur", state:"Rajasthan", pincode:"" },
  tags:"", bookingEnabled:false, homeVisit:false,
  hours: EMPTY_HOURS,
};

const CITY_COORDS = { Jaipur:[75.7873,26.9124] };

// ── sessionStorage helpers ─────────────────────────────────
const NS_KEYS = ["ns_pending_id","ns_pending_step","ns_selected_plan","ns_coupon_result","ns_form","ns_user_id"];
const SS = {
  get: (k, fallback = null) => {
    try { const v = sessionStorage.getItem(k); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
  },
  set: (k, v) => { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch {} },
  del: (k)    => { try { sessionStorage.removeItem(k); } catch {} },
  clear: ()   => NS_KEYS.forEach(k => { try { sessionStorage.removeItem(k); } catch {} }),
};

export default function ListYourBusinessPage() {
  const { user, loading: authLoading, saveToken } = useAuth();

  // Auto-login when app passes ?ns_token= (mobile deep-link handoff)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tok = params.get('ns_token');
    if (tok) {
      // Always apply mobile token — overwrites any existing browser session
      import('@/lib/api').then(({ default: apiMod }) => {
        apiMod.defaults.headers.common['Authorization'] = `Bearer ${tok}`;
        apiMod.get('/auth/me').then(data => {
          saveToken(tok, data.user);
          params.delete('ns_token');
          const clean = params.toString() ? `?${params}` : window.location.pathname;
          window.history.replaceState({}, '', clean);
        }).catch(() => {
          delete apiMod.defaults.headers.common['Authorization'];
        });
      });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Gate: show login modal if not logged in
  const [showLogin, setShowLogin] = useState(false);

  const [step, setStep]         = useState(1); // 1=plan 2=details 3=checkout
  const [pendingId, setPendingId] = useState(null);
  const initDoneRef = useRef(false);

  // Step 1 — plan
  const [plans, setPlans]             = useState([]);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [planSaving, setPlanSaving]   = useState(false);
  const [couponCode, setCouponCode]   = useState("");
  const [couponResult, setCouponResult] = useState(null);
  const [couponLoading, setCouponLoading] = useState(false);

  // Step 2 — details
  const [form, setForm]         = useState(EMPTY_FORM);
  const [photos, setPhotos]     = useState([]);
  const [pinCoords, setPinCoords] = useState(null);
  const [categories, setCategories] = useState([]);
  const [customSlot, setCustomSlot] = useState({ open:"09:00", close:"21:00", open2:"", close2:"" });

  // Step 3 — checkout
  const [paying, setPaying]     = useState(false);
  const [paymentAborted, setPaymentAborted] = useState(false);
  const [abortedTxnId, setAbortedTxnId]     = useState(null);
  const paymentHandled = useRef(false); // true once Razorpay handler fires — blocks ondismiss cancel toast

  const [loading, setLoading]   = useState(false);

  // ── Load plans & categories ───────────────────────────────
  const fetchPlans = () => {
    api.get('/plans').then(d => {
      const fresh = d.plans || [];
      setPlans(fresh);
      // Sync selectedPlan with fresh price in case admin updated it
      setSelectedPlan(prev => {
        if (!prev) return prev;
        const updated = fresh.find(p => p._id === prev._id);
        return updated || prev;
      });
    }).catch(() => {});
  };
  useEffect(() => {
    fetchPlans();
    api.get('/categories/settings').then(d => {
      setCategories((d.categories || []).map(c => ({
        slug: c.slug, label: c.label, subs: [...(c.subcategories || []), 'Other'],
      })));
    }).catch(() => {});
  }, []);

  // ── On mount: restore session OR create new pending for logged-in user ──
  useEffect(() => {
    if (authLoading) return;

    // Not logged in — show login modal, don't initialize anything yet
    if (!user) {
      setShowLogin(true);
      return;
    }

    if (initDoneRef.current) return;
    initDoneRef.current = true;

    // ── User-switch guard: if a different user is logged in, wipe the old session ──
    const savedUserId = SS.get('ns_user_id');
    const currentId   = String(user._id || user.id || '');
    if (savedUserId && savedUserId !== currentId) {
      // Different user logged in — clear stale session entirely
      SS.clear();
    }

    // Save current user ID so next init can detect a switch
    SS.set('ns_user_id', currentId);

    // Restore existing session (now safe — same user)
    const savedId     = SS.get('ns_pending_id');
    const savedStep   = SS.get('ns_pending_step');
    const savedPlan   = SS.get('ns_selected_plan');
    const savedCoupon = SS.get('ns_coupon_result');
    const savedForm   = SS.get('ns_form');

    const createFresh = () => api.post('/payments/pending', {
      name: user.name || '', phone: user.phone || '', email: user.email || '',
    }).then(data => {
      setPendingId(data.pendingId);
      SS.set('ns_pending_id', data.pendingId);
      SS.set('ns_pending_step', 1);
    }).catch(() => {});

    if (savedId) {
      // Verify the saved pendingId still exists in the DB before trusting it
      api.get(`/payments/pending/${savedId}`).then(data => {
        // If payment was initiated but user came back (browser back / tab close / refresh)
        if (data.stage === 'payment_initiated') {
          setPendingId(savedId);
          if (savedPlan)   setSelectedPlan(savedPlan);
          if (savedCoupon) { setCouponResult(savedCoupon.result); setCouponCode(savedCoupon.code || ""); }
          if (savedForm)   setForm(savedForm);
          setPaymentAborted(true);
          setAbortedTxnId(data.txnId || null);
          setStep(3);
          SS.set('ns_pending_step', 3);
          return;
        }
        // Still alive — restore session as-is
        setPendingId(savedId);
        if (savedStep)   setStep(savedStep);
        if (savedPlan)   setSelectedPlan(savedPlan);
        if (savedCoupon) { setCouponResult(savedCoupon.result); setCouponCode(savedCoupon.code || ""); }
        if (savedForm)   setForm(savedForm);
      }).catch(() => {
        // Stale/deleted — clear session and start fresh
        SS.clear();
        SS.set('ns_user_id', currentId);
        createFresh();
      });
      return;
    }

    // No session — create a fresh pending record for this logged-in user
    createFresh();
  }, [user, authLoading]);

  // After login modal succeeds, re-run init and re-fetch plans
  const handleLoginSuccess = () => {
    setShowLogin(false);
    initDoneRef.current = false;
    fetchPlans(); // in case initial fetch failed before auth was ready
  };

  // ── Persist step ──────────────────────────────────────────
  const goToStep = (n) => {
    setStep(n);
    SS.set('ns_pending_step', n);
  };


  // ── Form helpers ─────────────────────────────────────────
  const upd     = (k, v) => setForm(p => { const next = { ...p, [k]: v }; SS.set('ns_form', next); return next; });
  const updAddr = (k, v) => setForm(p => { const next = { ...p, address: { ...p.address, [k]: v } }; SS.set('ns_form', next); return next; });
  const updHours = (day, k, v) => setForm(p => { const next = { ...p, hours: { ...p.hours, [day]: { ...p.hours[day], [k]: v } } }; SS.set('ns_form', next); return next; });
  const selectedCat = categories.find(c => c.slug === form.category);

  // ── Step 1: Select plan ───────────────────────────────────
  const handleSelectPlan = async (plan) => {
    if (!pendingId) { toast.error("Session error — please refresh the page."); return; }
    if (planSaving) return;
    setSelectedPlan(plan);
    SS.set('ns_selected_plan', plan);
    setPlanSaving(true);
    try {
      await api.put(`/payments/pending/${pendingId}/plan`, { planId: plan._id });
    } catch (err) {
      setSelectedPlan(null);
      SS.del('ns_selected_plan');
      toast.error(err.message || "Failed to save plan. Please try again.");
    } finally {
      setPlanSaving(false);
    }
  };

  const handleValidateCoupon = async () => {
    if (!couponCode.trim()) return;
    setCouponLoading(true);
    try {
      const data = await api.post('/plans/validate-coupon', {
        code: couponCode, planId: selectedPlan?._id, userId: user?._id,
      });
      setCouponResult(data);
      SS.set('ns_coupon_result', { result: data, code: couponCode });
      toast.success(`Coupon applied! You save ₹${data.discount}`);
    } catch (err) {
      setCouponResult(null);
      SS.del('ns_coupon_result');
      toast.error(err.message || "Invalid coupon");
    } finally {
      setCouponLoading(false);
    }
  };

  const handlePlanNext = () => {
    if (!selectedPlan) { toast.error("Please select a plan"); return; }
    if (planSaving)    { toast.error("Saving plan, please wait..."); return; }
    if (!pendingId)    { toast.error("Session error — please refresh the page."); return; }
    goToStep(2);
  };

  // ── Step 2: Details ───────────────────────────────────────
  const validateDetails = () => {
    if (!form.name.trim())                              { toast.error("Business name is required"); return false; }
    if (!form.category)                                 { toast.error("Category is required"); return false; }
    if (!form.phone.trim())                             { toast.error("Phone number is required"); return false; }
    if (!form.address.line1.trim())                     { toast.error("Address is required"); return false; }
    if (!form.address.pincode)                          { toast.error("Pincode is required"); return false; }
    if (!/^\d{6}$/.test(form.address.pincode))          { toast.error("Pincode must be exactly 6 digits"); return false; }
    if (photos.length < 2)                              { toast.error("Please upload at least 2 photos of your business"); return false; }
    return true;
  };

  const handleDetailsNext = async (e) => {
    e.preventDefault();
    if (!validateDetails()) return;
    if (!pendingId) { toast.error("Session expired. Please refresh and start again."); return; }
    setLoading(true);
    try {
      const coords = pinCoords || CITY_COORDS[form.address.city] || [75.7873, 26.9124];
      const data = {
        ...form,
        tags: form.tags.split(",").map(t => t.trim()).filter(Boolean),
        location: { type:"Point", coordinates: coords },
      };
      // Build FormData so we can include photo files along with JSON fields
      const fd = new FormData();
      fd.append("json", JSON.stringify(data));
      photos.forEach(f => fd.append("photos", f));
      await api.put(`/payments/pending/${pendingId}/details`, fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      goToStep(3);
    } catch (err) {
      toast.error(err.message || "Failed to save details. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // ── Razorpay script loader ────────────────────────────────
  const loadRazorpayScript = () => new Promise((resolve, reject) => {
    if (window.Razorpay) { resolve(); return; }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload  = resolve;
    script.onerror = () => reject(new Error('Failed to load Razorpay SDK'));
    document.body.appendChild(script);
  });

  // ── Step 3: Pay ───────────────────────────────────────────
  const handlePay = async () => {
    if (!pendingId)   { toast.error("Session error — please go back to step 1."); return; }
    if (!selectedPlan){ toast.error("No plan selected — go back to step 1."); return; }
    setPaymentAborted(false);
    setPaying(true);
    try {
      const data = await api.post('/payments/initiate', {
        pendingId,
        couponCode: couponResult ? couponCode : undefined,
      });

      if (data.free) {
        toast.success("Listing submitted! Redirecting to your dashboard...");
        SS.clear();
        window.location.href = "/owner/dashboard";
        return;
      }

      // Razorpay modal flow
      await loadRazorpayScript();

      const options = {
        key:      data.keyId,
        amount:   data.amount,
        currency: data.currency || 'INR',
        order_id: data.orderId,
        name:     'Navsankalp',
        description: selectedPlan.name,
        image:    'https://navsankalp.com/logo.jpeg',
        prefill:  data.prefill || {},
        theme:    { color: '#1B3A6B' },
        config: {
          display: {
            blocks: {
              banks: { name: 'Pay via UPI',         instruments: [{ method: 'upi' }] },
              card:  { name: 'Pay via Card',        instruments: [{ method: 'card' }] },
              nb:    { name: 'Pay via Net Banking',  instruments: [{ method: 'netbanking' }] },
            },
            sequence: ['block.banks', 'block.card', 'block.nb'],
            preferences: { show_default_blocks: false },
          },
        },
        handler: async (response) => {
          paymentHandled.current = true;
          // Retry callback up to 3 times — payment is confirmed by Razorpay so we must not give up
          let callbackOk = false;
          for (let attempt = 0; attempt < 3; attempt++) {
            try {
              await api.post('/payments/callback', {
                razorpay_order_id:   response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature:  response.razorpay_signature,
              });
              callbackOk = true;
              break;
            } catch (_) {
              if (attempt < 2) await new Promise(r => setTimeout(r, 1500 * (attempt + 1)));
            }
          }
          // Always redirect to status page — it will cross-check with Razorpay API and recover
          // even if our callback failed (payment_status polls razorpay.orders.fetch)
          if (callbackOk) toast.success("Payment received! Verifying…");
          SS.clear();
          window.location.href = `/payment-status?txn=${data.orderId}`;
        },
        modal: {
          ondismiss: () => {
            if (paymentHandled.current) return; // handler already fired — not a real cancel
            toast.error("Payment cancelled. You can retry anytime.");
            setPaying(false);
          },
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', (response) => {
        toast.error(`Payment failed: ${response.error?.description || 'Unknown error'}`);
        setPaying(false);
      });
      rzp.open();
    } catch (err) {
      toast.error(err.message || "Payment initiation failed. Please try again.");
      setPaying(false);
    }
  };

  const finalPrice = selectedPlan
    ? Math.max(0, selectedPlan.discountedPrice - (couponResult?.discount || 0))
    : 0;

  if (authLoading) return null;

  return (
    <div className={styles.page}>
      {/* Login modal for unauthenticated visitors */}
      {showLogin && (
        <LoginModal
          title="Login to list your business"
          onClose={() => setShowLogin(false)}
          onSuccess={handleLoginSuccess}
        />
      )}

      {/* Hero */}
      <div className={styles.hero}>
        <div className={styles.heroBadge}>Premium Listing</div>
        <h1 className={styles.heroTitle}>Grow Your Business with Navsankalp</h1>
        <p className={styles.heroSub}>
          Reach thousands of customers in Jaipur. Get calls, bookings &amp; leads — all in one place.
        </p>
      </div>

      {/* Stepper */}
      <div className={styles.stepper}>
        {STEPS_META.map((s, i) => (
          <div key={s.num} className={styles.stepWrap}>
            <div className={`${styles.stepCircle} ${step > s.num ? styles.stepDone : step === s.num ? styles.stepActive : styles.stepPending}`}>
              {step > s.num ? "✓" : s.num}
            </div>
            <div className={styles.stepLabel}>{s.label}</div>
            {i < STEPS_META.length - 1 && (
              <div className={`${styles.stepLine} ${step > s.num ? styles.stepLineDone : ""}`} />
            )}
          </div>
        ))}
      </div>

      <div className={styles.card}>

        {/* ── STEP 1: Plan ─────────────────────────────────── */}
        {step === 1 && (
          <div>
            <h2 className={styles.cardTitle}>Choose Your Plan</h2>
            <p className={styles.cardSub}>One-time payment · Lifetime listing · Pending admin approval</p>

            {plans.length === 0 && (
              <div style={{ textAlign:"center", padding:"32px 0", color:"var(--muted)" }}>
                <div style={{ fontSize:13, marginBottom:12 }}>Loading plans...</div>
                <button type="button" onClick={fetchPlans}
                  style={{ fontSize:13, color:"var(--orange)", background:"none", border:"none", cursor:"pointer", textDecoration:"underline" }}>
                  Tap to retry
                </button>
              </div>
            )}
            <div className={styles.planGrid}>
              {plans.map(plan => {
                const isSelected = selectedPlan?._id === plan._id;
                const savings    = plan.originalPrice - plan.discountedPrice;
                return (
                  <div key={plan._id}
                    className={`${styles.planCard} ${isSelected ? styles.planCardSelected : ""}`}
                    onClick={() => handleSelectPlan(plan)}>
                    {plan.badge && (
                      <div className={styles.planBadge} style={{ background: plan.badgeColor || '#ff6b00' }}>
                        {plan.badge}
                      </div>
                    )}
                    <div className={styles.planName}>{plan.name}</div>
                    {plan.tagline && <div className={styles.planTagline}>{plan.tagline}</div>}
                    <div className={styles.planPricing}>
                      <span className={styles.planOriginal}>₹{plan.originalPrice.toLocaleString()}</span>
                      <span className={styles.planPrice}>₹{plan.discountedPrice.toLocaleString()}</span>
                    </div>
                    {savings > 0 && (
                      <div className={styles.planSavings}>Save ₹{savings.toLocaleString()}</div>
                    )}
                    <ul className={styles.planFeatures}>
                      {(plan.features || []).map((f, i) => (
                        <li key={i}><span className={styles.planCheck}>✓</span>{f}</li>
                      ))}
                    </ul>
                    <div className={`${styles.planSelectBtn} ${isSelected ? styles.planSelectBtnActive : ""}`}>
                      {isSelected ? "✓ Selected" : "Select Plan"}
                    </div>
                  </div>
                );
              })}
            </div>

            {selectedPlan && (
              <div className={styles.summaryRow}>
                <span>Plan: <strong>{selectedPlan.name}</strong></span>
                <strong>₹{selectedPlan.discountedPrice.toLocaleString()}</strong>
              </div>
            )}

            <button className={styles.btnPrimary} onClick={handlePlanNext} disabled={!selectedPlan || planSaving}>
              {planSaving ? "Saving..." : "Continue to Business Details →"}
            </button>
          </div>
        )}

        {/* ── STEP 2: Details ──────────────────────────────── */}
        {step === 2 && (
          <form onSubmit={handleDetailsNext} onKeyDown={e => { if (e.key === "Enter" && e.target.tagName !== "BUTTON") e.preventDefault(); }}>
            <h2 className={styles.cardTitle}>Business Information</h2>
            <p className={styles.cardSub}>These details will appear on your public listing page.</p>

            <div className={styles.fg}>
              <label className={styles.label}>Business Name *</label>
              <input className={styles.input} placeholder="e.g. Sharma Electricals" value={form.name}
                onChange={e => upd("name", e.target.value)} />
            </div>

            <div className={styles.frow}>
              <div className={styles.fg}>
                <label className={styles.label}>Category *</label>
                <select className={styles.input} value={form.category}
                  onChange={e => { upd("category", e.target.value); upd("subcategories", []); }}>
                  <option value="">Select category</option>
                  {categories.map(c => <option key={c.slug} value={c.slug}>{c.label}</option>)}
                </select>
              </div>
              <div className={styles.fg}>
                <label className={styles.label}>Subcategory <span className={styles.hint}>(up to 5)</span></label>
                {form.subcategories.length > 0 && (
                  <div style={{ display:"flex", flexWrap:"wrap", gap:6, marginBottom:8 }}>
                    {form.subcategories.map(s => (
                      <span key={s} style={{ display:"inline-flex", alignItems:"center", gap:5, background:"var(--orange)", color:"white", fontSize:11, fontWeight:700, padding:"4px 10px", borderRadius:20 }}>
                        {s}
                        <button type="button" onClick={() => upd("subcategories", form.subcategories.filter(x => x !== s))}
                          style={{ background:"none", border:"none", color:"white", cursor:"pointer", fontSize:13, lineHeight:1, padding:0 }}>×</button>
                      </span>
                    ))}
                  </div>
                )}
                {form.subcategories.length < 5 && (
                  <select className={styles.input} value=""
                    onChange={e => { const v=e.target.value; if(v && !form.subcategories.includes(v)) upd("subcategories",[...form.subcategories,v]); }}>
                    <option value="">{form.subcategories.length === 0 ? "Select subcategory" : `Add more (${5-form.subcategories.length} left)`}</option>
                    {selectedCat?.subs.filter(s => !form.subcategories.includes(s)).map(s => <option key={s}>{s}</option>)}
                  </select>
                )}
              </div>
            </div>

            <div className={styles.fg}>
              <label className={styles.label}>Description</label>
              <textarea className={styles.input} rows={3} placeholder="What makes your business unique?"
                value={form.description} onChange={e => upd("description", e.target.value)} maxLength={2000} />
            </div>

            <div className={styles.fg}>
              <label className={styles.label}>Services / Tags <span className={styles.hint}>(comma separated)</span></label>
              <input className={styles.input} placeholder="Write Your Concern"
                value={form.tags} onChange={e => upd("tags", e.target.value)} />
            </div>

            <div className={styles.divider} />
            <div className={styles.secSubHead}>📞 Contact Details</div>
            <div className={styles.frow}>
              <div className={styles.fg}>
                <label className={styles.label}>Phone Number *</label>
                <input className={styles.input} type="tel" placeholder="10-digit mobile" value={form.phone}
                  onChange={e => upd("phone", e.target.value.replace(/\D/g,"").slice(0,10))} />
              </div>
              <div className={styles.fg}>
                <label className={styles.label}>WhatsApp</label>
                <input className={styles.input} type="tel" placeholder="If different from phone" value={form.whatsapp}
                  onChange={e => upd("whatsapp", e.target.value.replace(/\D/g,"").slice(0,10))} />
              </div>
            </div>
            <div className={styles.frow}>
              <div className={styles.fg}>
                <label className={styles.label}>Email</label>
                <input className={styles.input} type="email" placeholder="business@email.com" value={form.email}
                  onChange={e => upd("email", e.target.value)} />
              </div>
              <div className={styles.fg}>
                <label className={styles.label}>Website</label>
                <input className={styles.input} placeholder="www.yourbusiness.com" value={form.website}
                  onChange={e => upd("website", e.target.value)} />
              </div>
            </div>
            <div className={styles.fg}>
              <label className={styles.label}>
                Google Maps / GMB Link
                <span className={styles.hint}> — paste your Google Business Profile or Maps link</span>
              </label>
              <input className={styles.input} placeholder="https://maps.app.goo.gl/..." value={form.googleMapLink}
                onChange={e => upd("googleMapLink", e.target.value)} />
              <div style={{ fontSize:11, color:"var(--muted)", marginTop:4 }}>
                Go to Google Maps → search your business → click Share → Copy link
              </div>
            </div>

            <div className={styles.divider} />
            <div className={styles.secSubHead}>📍 Business Address</div>
            <div className={styles.fg}>
              <label className={styles.label}>Address Line 1 * <span className={styles.hint}>(Shop no, building, street)</span></label>
              <input className={styles.input} placeholder="e.g. Shop 12, Sunrise Complex, MG Road"
                value={form.address.line1} onChange={e => updAddr("line1", e.target.value)} />
            </div>
            <div className={styles.fg}>
              <label className={styles.label}>Address Line 2 <span className={styles.hint}>(Area, landmark)</span></label>
              <input className={styles.input} placeholder="e.g. Near City Hospital, Malviya Nagar"
                value={form.address.line2} onChange={e => updAddr("line2", e.target.value)} />
            </div>
            <div className={styles.frow3}>
              <div className={styles.fg}>
                <label className={styles.label}>City</label>
                <input className={styles.input} value="Jaipur" disabled style={{ background:"#f1f5f9", color:"var(--muted)", cursor:"not-allowed" }} />
              </div>
              <div className={styles.fg}>
                <label className={styles.label}>State</label>
                <input className={styles.input} value="Rajasthan" disabled style={{ background:"#f1f5f9", color:"var(--muted)", cursor:"not-allowed" }} />
              </div>
              <div className={styles.fg}>
                <label className={styles.label}>Pincode *</label>
                <input className={styles.input} placeholder="302001" value={form.address.pincode}
                  onChange={e => updAddr("pincode", e.target.value.replace(/\D/g,"").slice(0,6))} maxLength={6} />
              </div>
            </div>
            <div className={styles.fg}>
              <label className={styles.label}>Pin on Map <span className={styles.hint}>(improves search ranking)</span></label>
              <LocationPicker value={pinCoords} onChange={setPinCoords} />
            </div>

            <div className={styles.divider} />
            <div className={styles.secSubHead}>🕐 Business Hours</div>

            <div className={styles.hoursPresets}>
              {[
                { label:"9am–9pm",  open:"09:00", close:"21:00" },
                { label:"10am–8pm", open:"10:00", close:"20:00" },
                { label:"8am–10pm", open:"08:00", close:"22:00" },
                { label:"24 Hours", open:"00:00", close:"23:59" },
                { label:"10am–1pm & 5pm–8pm", open:"10:00", close:"13:00", open2:"17:00", close2:"20:00" },
                { label:"9am–2pm & 4pm–8pm",  open:"09:00", close:"14:00", open2:"16:00", close2:"20:00" },
              ].map(p => (
                <button key={p.label} type="button" className={styles.presetBtn}
                  onClick={() => { const next = { ...form, hours: Object.fromEntries(DAYS.map(d => [d, { open:p.open, close:p.close, open2:p.open2||"", close2:p.close2||"", closed:false }])) }; setForm(next); SS.set('ns_form', next); }}>
                  {p.label}
                </button>
              ))}
              <button type="button" className={`${styles.presetBtn} ${styles.presetBtnRed}`}
                onClick={() => { const next = { ...form, hours: Object.fromEntries(DAYS.map(d => [d, { ...form.hours[d], closed: d === "sun" }])) }; setForm(next); SS.set('ns_form', next); }}>
                Close Sun
              </button>
              <button type="button" className={`${styles.presetBtn} ${styles.presetBtnRed}`}
                onClick={() => { const next = { ...form, hours: Object.fromEntries(DAYS.map(d => [d, { ...form.hours[d], closed: d === "sat" || d === "sun" }])) }; setForm(next); SS.set('ns_form', next); }}>
                Close Sat–Sun
              </button>
            </div>

            <div className={styles.customPreset}>
              <span className={styles.customPresetLabel}>Custom:</span>
              <input type="time" className={styles.timeInput} value={customSlot.open}
                onChange={e => setCustomSlot(p => ({ ...p, open: e.target.value }))} />
              <span className={styles.timeSep}>–</span>
              <input type="time" className={styles.timeInput} value={customSlot.close}
                onChange={e => setCustomSlot(p => ({ ...p, close: e.target.value }))} />
              {customSlot.open2 ? (
                <>
                  <span className={styles.slot2Label}>+</span>
                  <input type="time" className={styles.timeInput} value={customSlot.open2}
                    onChange={e => setCustomSlot(p => ({ ...p, open2: e.target.value }))} />
                  <span className={styles.timeSep}>–</span>
                  <input type="time" className={styles.timeInput} value={customSlot.close2}
                    onChange={e => setCustomSlot(p => ({ ...p, close2: e.target.value }))} />
                  <button type="button" className={styles.removeSlotBtn}
                    onClick={() => setCustomSlot(p => ({ ...p, open2:"", close2:"" }))}>✕</button>
                </>
              ) : (
                <button type="button" className={styles.addSlotBtn}
                  onClick={() => setCustomSlot(p => ({ ...p, open2:"17:00", close2:"20:00" }))}>
                  + slot 2
                </button>
              )}
              <button type="button" className={styles.customApplyBtn}
                onClick={() => { const next = { ...form, hours: Object.fromEntries(DAYS.map(d => [d, form.hours[d].closed ? form.hours[d] : { ...form.hours[d], open:customSlot.open, close:customSlot.close, open2:customSlot.open2||"", close2:customSlot.close2||"" }])) }; setForm(next); SS.set('ns_form', next); }}>
                Apply to all
              </button>
            </div>

            <div className={styles.hoursGrid}>
              {DAYS.map(day => {
                const h = form.hours[day];
                const hasSlot2 = !!h.open2;
                return (
                  <div key={day} className={`${styles.hourRow} ${h.closed ? styles.hourRowClosed : ""}`}>
                    <span className={styles.dayLabel}>{DAY_LABELS[day]}</span>
                    {h.closed ? (
                      <span className={styles.closedTag}>Closed</span>
                    ) : (
                      <div className={styles.slotsWrap}>
                        <div className={styles.timeRange}>
                          <input type="time" className={styles.timeInput} value={h.open} onChange={e => updHours(day,"open",e.target.value)} />
                          <span className={styles.timeSep}>–</span>
                          <input type="time" className={styles.timeInput} value={h.close} onChange={e => updHours(day,"close",e.target.value)} />
                        </div>
                        {hasSlot2 ? (
                          <div className={styles.timeRange}>
                            <span className={styles.slot2Label}>+</span>
                            <input type="time" className={styles.timeInput} value={h.open2} onChange={e => updHours(day,"open2",e.target.value)} />
                            <span className={styles.timeSep}>–</span>
                            <input type="time" className={styles.timeInput} value={h.close2} onChange={e => updHours(day,"close2",e.target.value)} />
                            <button type="button" className={styles.removeSlotBtn}
                              onClick={() => { updHours(day,"open2",""); updHours(day,"close2",""); }}>✕</button>
                          </div>
                        ) : (
                          <button type="button" className={styles.addSlotBtn}
                            onClick={() => { updHours(day,"open2","17:00"); updHours(day,"close2","20:00"); }}>
                            + Add slot
                          </button>
                        )}
                      </div>
                    )}
                    <button type="button"
                      className={`${styles.dayToggleBtn} ${h.closed ? styles.dayToggleBtnOpen : styles.dayToggleBtnClose}`}
                      onClick={() => updHours(day,"closed",!h.closed)}>
                      {h.closed ? "Open" : "Close"}
                    </button>
                  </div>
                );
              })}
            </div>

            <button type="button" className={styles.applyAllBtn}
              onClick={() => {
                const refDay = DAYS.find(d => !form.hours[d].closed) || "mon";
                const { open, close, open2, close2 } = form.hours[refDay];
                const next = { ...form, hours: Object.fromEntries(DAYS.map(d => [d, form.hours[d].closed ? form.hours[d] : { ...form.hours[d], open, close, open2:open2||"", close2:close2||"" }])) };
                setForm(next); SS.set('ns_form', next);
              }}>
              ↻ Apply first day's time to all open days
            </button>

            <div className={styles.divider} />
            <div className={styles.secSubHead}>📋 Booking &amp; Service Options</div>
            <label className={styles.toggleRow} onClick={() => upd("bookingEnabled", !form.bookingEnabled)}>
              <div>
                <div className={styles.toggleTitle}>Enable Online Booking</div>
                <div className={styles.toggleSub}>Customers can book appointments directly through Navsankalp</div>
              </div>
              <div className={`${styles.toggle} ${form.bookingEnabled ? styles.toggleOn : ""}`}>
                <div className={styles.toggleThumb} />
              </div>
            </label>
            <label className={styles.toggleRow} onClick={() => upd("homeVisit", !form.homeVisit)}>
              <div>
                <div className={styles.toggleTitle}>Home Visit Available</div>
                <div className={styles.toggleSub}>You can visit customers at their home or office</div>
              </div>
              <div className={`${styles.toggle} ${form.homeVisit ? styles.toggleOn : ""}`}>
                <div className={styles.toggleThumb} />
              </div>
            </label>

            <div className={styles.divider} />
            <div className={styles.secSubHead}>📷 Photos <span className={styles.hint}>(minimum 2 required)</span></div>
            {photos.length === 0 ? (
              <label className={styles.photoUpload}>
                <input type="file" accept="image/*" multiple style={{ display:"none" }}
                  onChange={async e => setPhotos((await compressAll(e.target.files)).slice(0,10))} />
                <div className={styles.photoPlaceholder}>
                  <span style={{ fontSize:32 }}>📷</span>
                  <span>Click to upload photos</span>
                  <span style={{ fontSize:11, color:"var(--muted)" }}>JPG, PNG — up to 10 images</span>
                </div>
              </label>
            ) : (
              <div className={styles.photoPreviewGrid}>
                {photos.map((f,i) => (
                  <div key={i} className={styles.photoThumb}>
                    <img src={URL.createObjectURL(f)} alt="" style={{ width:"100%", height:"100%", objectFit:"cover", borderRadius:8 }} />
                    <button type="button" className={styles.photoRemove}
                      onClick={() => setPhotos(p => p.filter((_,j) => j !== i))}>✕</button>
                  </div>
                ))}
                {photos.length < 10 && (
                  <label className={styles.photoAddMore}>
                    <input type="file" accept="image/*" multiple style={{ display:"none" }}
                      onChange={async e => { const f = await compressAll(e.target.files); setPhotos(p => [...p,...f].slice(0,10)); }} />
                    <span style={{ fontSize:24 }}>+</span>
                  </label>
                )}
              </div>
            )}

            <div className={styles.navRow}>
              <button type="button" className={styles.btnBack} onClick={() => goToStep(1)}>← Back</button>
              <button type="submit" className={styles.btnPrimary} disabled={loading}>
                {loading ? "Saving..." : "Continue to Payment →"}
              </button>
            </div>
          </form>
        )}

        {/* ── STEP 3: Checkout ─────────────────────────────── */}
        {step === 3 && selectedPlan && (
          <div>
            {/* Payment aborted banner */}
            {paymentAborted && (
              <div className={styles.abortedBanner}>
                <div className={styles.abortedIcon}>⚠️</div>
                <div>
                  <div className={styles.abortedTitle}>Payment not completed</div>
                  <div className={styles.abortedSub}>
                    You left before finishing the payment. Your details are saved — you can retry below or go back to edit.
                  </div>
                  {abortedTxnId && (
                    <a href={`/payment-status?txn=${abortedTxnId}`} className={styles.abortedCheck}>
                      Check payment status →
                    </a>
                  )}
                </div>
              </div>
            )}

            <h2 className={styles.cardTitle}>{paymentAborted ? "Retry Payment" : "Review & Pay"}</h2>
            <p className={styles.cardSub}>Your listing goes live after payment and admin approval (within 24 hours).</p>

            <div className={styles.orderBox}>
              <div className={styles.orderRow}><span>Plan</span><strong>{selectedPlan.name}</strong></div>
              <div className={styles.orderRow}><span>Validity</span><strong>Lifetime</strong></div>
              <div className={styles.orderRow}><span>Original price</span><span>₹{selectedPlan.originalPrice.toLocaleString()}</span></div>
              <div className={styles.orderRow}>
                <span>Discount</span>
                <span style={{ color:"#16a34a" }}>−₹{(selectedPlan.originalPrice - selectedPlan.discountedPrice).toLocaleString()}</span>
              </div>
              {couponResult && (
                <div className={styles.orderRow}>
                  <span>Coupon ({couponCode})</span>
                  <span style={{ color:"#16a34a" }}>−₹{couponResult.discount}</span>
                </div>
              )}
              <div className={`${styles.orderRow} ${styles.orderTotal}`}>
                <strong>Total</strong>
                <strong style={{ color:"var(--orange)", fontSize:20 }}>₹{finalPrice.toLocaleString()}</strong>
              </div>
            </div>

            {/* Coupon input */}
            <div className={styles.couponRow}>
              <input className={styles.couponInput} placeholder="Have a coupon or referral code?"
                value={couponCode}
                onChange={e => { setCouponCode(e.target.value.toUpperCase()); setCouponResult(null); SS.del('ns_coupon_result'); }} />
              <button className={styles.couponBtn} onClick={handleValidateCoupon} disabled={couponLoading || !couponCode.trim()}>
                {couponLoading ? "..." : "Apply"}
              </button>
            </div>
            {couponResult && (
              <div className={styles.couponSuccess}>
                🎉 {couponResult.coupon?.description || "Coupon applied"} — You save ₹{couponResult.discount}
              </div>
            )}

            <div className={styles.phonePeNote}>
              🔐 Secure payment via Razorpay — UPI, cards, net banking accepted
            </div>

            <button className={`${styles.btnPrimary} ${styles.btnPay}`} onClick={handlePay} disabled={paying}>
              {paying ? (finalPrice === 0 ? "Submitting..." : "Opening payment...") : (finalPrice === 0 ? "Submit for Free →" : `Pay ₹${finalPrice.toLocaleString()} →`)}
            </button>

            <div className={styles.guarantee}>
              🔒 100% secure · 📋 Listing live within 24 hours · ✉️ Confirmation sent to email
            </div>

            <div className={styles.backRow}>
              <button className={styles.btnBack} onClick={() => { setPaymentAborted(false); goToStep(2); }}>← Edit Details</button>
              <button className={styles.btnBackMuted} onClick={() => { setPaymentAborted(false); goToStep(1); }}>↩ Change Plan</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
