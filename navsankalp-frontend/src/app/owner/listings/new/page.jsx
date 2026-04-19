"use client";
import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import api from "@/lib/api";
import toast from "react-hot-toast";
import { useAuth } from "@/context/AuthContext";
import styles from "./page.module.css";
import Loader from "@/components/ui/Loader";

const LocationPicker = dynamic(
  () => import("@/components/map/LocationPicker"),
  { ssr: false },
);

const compressImage = (file) => new Promise((resolve) => {
  try {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onerror = () => { URL.revokeObjectURL(url); resolve(file) }
    img.onload = () => {
      URL.revokeObjectURL(url)
      try {
        const canvas = document.createElement('canvas')
        let { width, height } = img
        const MAX_DIM = 1080
        if (width > MAX_DIM || height > MAX_DIM) {
          if (width > height) { height = Math.round(height * MAX_DIM / width); width = MAX_DIM }
          else { width = Math.round(width * MAX_DIM / height); height = MAX_DIM }
        }
        canvas.width = width; canvas.height = height
        canvas.getContext('2d').drawImage(img, 0, 0, width, height)
        canvas.toBlob((blob) => {
          if (!blob) return resolve(file)
          resolve(new File([blob], file.name.replace(/\.[^.]+$/, '.jpg'), { type: 'image/jpeg' }))
        }, 'image/jpeg', 0.7)
      } catch { resolve(file) }
    }
    img.src = url
  } catch { resolve(file) }
})

const CITY_COORDS = {
  Mumbai: [72.8777, 19.076],
  Delhi: [77.209, 28.6139],
  Bengaluru: [77.5946, 12.9716],
  Chennai: [80.2707, 13.0827],
  Hyderabad: [78.4867, 17.385],
  Pune: [73.8567, 18.5204],
  Kolkata: [88.3639, 22.5726],
  Ahmedabad: [72.5714, 23.0225],
  Jaipur: [75.7873, 26.9124],
  Surat: [72.8311, 21.1702],
  Lucknow: [80.9462, 26.8467],
  Chandigarh: [76.7794, 30.7333],
  Nagpur: [79.0882, 21.1458],
  Indore: [75.8577, 22.7196],
  Bhopal: [77.4126, 23.2599],
};


const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const DAY_LABELS = {
  mon: "Mon",
  tue: "Tue",
  wed: "Wed",
  thu: "Thu",
  fri: "Fri",
  sat: "Sat",
  sun: "Sun",
};

const EMPTY_FORM = {
  name: "",
  category: "",
  subcategories: [],
  description: "",
  phone: "",
  altPhone: "",
  email: "",
  website: "",
  whatsapp: "",
  googleMapLink: "",
  address: { line1: "", line2: "", city: "Jaipur", state: "Rajasthan", pincode: "" },
  tags: "",
  bookingEnabled: false,
  homeVisit: false,
  hours: Object.fromEntries(
    DAYS.map((d) => [d, { open: "09:00", close: "20:00", open2: "", close2: "", closed: false }]),
  ),
};

const STEPS = [
  { num: 1, label: "Business Info", icon: "🏪" },
  { num: 2, label: "Location", icon: "📍" },
  { num: 3, label: "Hours & Settings", icon: "⚙️" },
];

export default function NewListingPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get("edit");
  const { user, loading: authLoading, refreshUser } = useAuth();

  const [step, setStep] = useState(1);
  const [stepReady, setStepReady] = useState(true); // guards against button-swap race
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(!!editId);
  const [photos, setPhotos] = useState([]);
  const [pinCoords, setPinCoords] = useState(null);
  const [customSlot, setCustomSlot] = useState({ open: "09:00", close: "21:00", open2: "", close2: "" });
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    api.get('/categories/settings').then(d => {
      setCategories((d.categories || []).map(c => ({
        slug: c.slug,
        label: c.label,
        subs: [...(c.subcategories || []), 'Other'],
      })));
    }).catch(() => {});
  }, []);

  const [form, setForm] = useState(EMPTY_FORM);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push(
        "/login?redirect=" +
          encodeURIComponent(
            "/owner/listings/new" + (editId ? `?edit=${editId}` : ""),
          ),
      );
    }
  }, [user, authLoading, router, editId]);

  useEffect(() => {
    if (!editId) return;
    const load = async () => {
      setFetching(true);
      try {
        const data = await api.get(`/listings/owner/listings/${editId}`);
        const l = data.listing || data;
        // If a pending edit exists, pre-populate form from it so owner continues from where they left off
        const src = (l.isEdited && l.editDiff?.pending) ? { ...l, ...l.editDiff.pending } : l;
        setForm({
          name: src.name || "",
          category: src.category || "",
          subcategories: src.subcategories?.length ? src.subcategories : (src.subcategory ? [src.subcategory] : []),
          description: src.description || "",
          phone: src.phone || "",
          altPhone: src.altPhone || "",
          email: src.email || "",
          website: src.website || "",
          whatsapp: src.whatsapp || "",
          googleMapLink: src.googleMapLink || "",
          address: src.address || EMPTY_FORM.address,
          tags: Array.isArray(src.tags) ? src.tags.join(", ") : (src.tags || ""),
          bookingEnabled: src.bookingEnabled || false,
          homeVisit: src.homeVisit || false,
          hours: src.hours || EMPTY_FORM.hours,
        });
        if (src.location?.coordinates) setPinCoords(src.location.coordinates);
      } catch {
        toast.error("Could not load listing for editing");
        router.push("/owner/dashboard");
      } finally {
        setFetching(false);
      }
    };
    load();
  }, [editId, router]);

  const upd = (k, v) => setForm((p) => ({ ...p, [k]: v }));
  const updAddr = (k, v) =>
    setForm((p) => ({ ...p, address: { ...p.address, [k]: v } }));
  const updHours = (day, k, v) =>
    setForm((p) => ({
      ...p,
      hours: { ...p.hours, [day]: { ...p.hours[day], [k]: v } },
    }));
  const selectedCat = categories.find((c) => c.slug === form.category);

  const validateStep = (s) => {
    if (s === 1) {
      if (!form.name.trim()) {
        toast.error("Business name is required");
        return false;
      }
      if (!form.category) {
        toast.error("Category is required");
        return false;
      }
      if (!form.phone.trim()) {
        toast.error("Phone number is required");
        return false;
      }
    }
    if (s === 2) {
      if (!form.address.line1.trim()) {
        toast.error("Address Line 1 is required");
        return false;
      }
      if (!form.address.city) {
        toast.error("City is required — select from the dropdown");
        return false;
      }
    }
    return true;
  };

  const nextStep = () => {
    if (validateStep(step)) {
      setStepReady(false);
      setStep((s) => s + 1);
      setTimeout(() => setStepReady(true), 350);
    }
  };
  const prevStep = () => setStep((s) => s - 1);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateStep(3)) return;
    if (!editId && photos.length < 2) {
      toast.error("Please upload at least 2 photos of your business");
      return;
    }
    setLoading(true);
    try {
      const coords = pinCoords ||
        CITY_COORDS[form.address.city] || [75.7873, 26.9124];
      const formData = new FormData();
      const payload = {
        ...form,
        tags: form.tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        location: { type: "Point", coordinates: coords },
      };
      Object.keys(payload).forEach((k) => {
        if (typeof payload[k] === "object" && !(payload[k] instanceof File)) {
          formData.append(k, JSON.stringify(payload[k]));
        } else {
          formData.append(k, payload[k]);
        }
      });
      photos.forEach((p) => formData.append("photos", p));

      if (editId) {
        const res = await api.put(`/listings/${editId}`, formData, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        toast.success(res.pendingEdit
          ? "Changes submitted! Admin will review shortly."
          : "Listing updated!");
      } else {
        await api.post("/listings", formData, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        toast.success("🎉 Listing submitted! Pending admin approval.");
        // Refresh user so role updates to "owner" before navigating to dashboard
        await refreshUser();
      }
      router.push("/owner/dashboard");
    } catch (err) {
      toast.error(err.message || "Submission failed");
    } finally {
      setLoading(false);
    }
  };

  if (fetching) return <Loader page text="Loading listing…" />;

  return (
    <div className={styles.page}>
      {/* Header */}
      <div className={styles.header}>
        <h1 className={styles.title}>
          {editId ? "✏️ Edit Listing" : "🏪 Add Your Business"}
        </h1>
        <p className={styles.sub}>
          {editId
            ? "Update your business details below."
            : "Add or update your premium business listing."}
        </p>
      </div>

      {/* Step indicator */}
      <div className={styles.stepper}>
        {STEPS.map((s, i) => (
          <div key={s.num} className={styles.stepWrap}>
            <div
              className={`${styles.stepCircle} ${step > s.num ? styles.stepDone : step === s.num ? styles.stepActive : styles.stepPending}`}
            >
              {step > s.num ? "✓" : s.icon}
            </div>
            <div className={styles.stepLabel}>{s.label}</div>
            {i < STEPS.length - 1 && (
              <div
                className={`${styles.stepLine} ${step > s.num ? styles.stepLineDone : ""}`}
              />
            )}
          </div>
        ))}
      </div>

      <form
        onSubmit={handleSubmit}
        onKeyDown={(e) => {
          if (e.key === "Enter" && e.target.tagName !== "BUTTON")
            e.preventDefault();
        }}
      >
        {/* ── STEP 1: Business Info ─────────────────────────── */}
        {step === 1 && (
          <div className={styles.section}>
            <div className={styles.secHead}>
              <span className={styles.secIcon}>🏪</span>
              <div>
                <h2 className={styles.secTitle}>Business Information</h2>
                <p className={styles.secSub}>
                  Basic details about your business
                </p>
              </div>
            </div>

            <div className={styles.fg}>
              <label className={styles.label}>Business Name *</label>
              <input
                className={styles.input}
                placeholder="e.g. Sharma Electricals"
                value={form.name}
                onChange={(e) => upd("name", e.target.value)}
              />
            </div>

            <div className={styles.frow}>
              <div className={styles.fg}>
                <label className={styles.label}>Category *</label>
                <select
                  className={styles.input}
                  value={form.category}
                  onChange={(e) => {
                    upd("category", e.target.value);
                    upd("subcategories", []);
                  }}
                >
                  <option value="">Select category</option>
                  {categories.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className={styles.fg}>
                <label className={styles.label}>
                  Subcategory
                  <span className={styles.hint}> (pick up to 5)</span>
                </label>
                {/* Selected pills */}
                {form.subcategories.length > 0 && (
                  <div style={{ display:"flex", flexWrap:"wrap", gap:6, marginBottom:8 }}>
                    {form.subcategories.map((s) => (
                      <span key={s} style={{
                        display:"inline-flex", alignItems:"center", gap:5,
                        background:"var(--orange)", color:"white",
                        fontSize:11, fontWeight:700, padding:"4px 10px",
                        borderRadius:20,
                      }}>
                        {s}
                        <button
                          type="button"
                          onClick={() => upd("subcategories", form.subcategories.filter(x => x !== s))}
                          style={{ background:"none", border:"none", color:"white", cursor:"pointer", fontSize:13, lineHeight:1, padding:0 }}
                        >×</button>
                      </span>
                    ))}
                  </div>
                )}
                {/* Dropdown to add */}
                {form.subcategories.length < 5 && (
                  <select
                    className={styles.input}
                    value=""
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val && !form.subcategories.includes(val)) {
                        upd("subcategories", [...form.subcategories, val]);
                      }
                    }}
                  >
                    <option value="">
                      {form.subcategories.length === 0 ? "Select subcategory" : `Add another (${5 - form.subcategories.length} left)`}
                    </option>
                    {selectedCat?.subs
                      .filter(s => !form.subcategories.includes(s))
                      .map((s) => <option key={s}>{s}</option>)}
                  </select>
                )}
                {form.subcategories.length >= 5 && (
                  <p style={{ fontSize:11, color:"var(--orange)", fontWeight:700, margin:"4px 0 0" }}>
                    Maximum 5 subcategories selected
                  </p>
                )}
              </div>
            </div>

            <div className={styles.fg}>
              <label className={styles.label}>Description</label>
              <textarea
                className={styles.input}
                rows={3}
                placeholder="What makes your business unique? Services offered, experience, specialties..."
                value={form.description}
                onChange={(e) => upd("description", e.target.value)}
                maxLength={2000}
              />
            </div>

            <div className={styles.fg}>
              <label className={styles.label}>
                Services / Tags{" "}
                <span className={styles.hint}>(comma separated)</span>
              </label>
              <input
                className={styles.input}
                placeholder="e.g. AC Repair, Emergency Service, Free Inspection"
                value={form.tags}
                onChange={(e) => upd("tags", e.target.value)}
              />
            </div>

            <div className={styles.divider} />

            <div className={styles.secSubHead}>📞 Contact Details</div>
            <div className={styles.frow}>
              <div className={styles.fg}>
                <label className={styles.label}>Phone Number *</label>
                <input
                  className={styles.input}
                  type="tel"
                  placeholder="10-digit mobile"
                  value={form.phone}
                  onChange={(e) =>
                    upd("phone", e.target.value.replace(/\D/g, "").slice(0, 10))
                  }
                />
              </div>
              <div className={styles.fg}>
                <label className={styles.label}>WhatsApp Number</label>
                <input
                  className={styles.input}
                  type="tel"
                  placeholder="If different from phone"
                  value={form.whatsapp}
                  onChange={(e) =>
                    upd(
                      "whatsapp",
                      e.target.value.replace(/\D/g, "").slice(0, 10),
                    )
                  }
                />
              </div>
            </div>
            <div className={styles.frow}>
              <div className={styles.fg}>
                <label className={styles.label}>Email</label>
                <input
                  className={styles.input}
                  type="email"
                  placeholder="business@email.com"
                  value={form.email}
                  onChange={(e) => upd("email", e.target.value)}
                />
              </div>
              <div className={styles.fg}>
                <label className={styles.label}>Website</label>
                <input
                  className={styles.input}
                  placeholder="www.yourbusiness.com"
                  value={form.website}
                  onChange={(e) => upd("website", e.target.value)}
                />
              </div>
              <div className={styles.fg}>
                <label className={styles.label}>
                  Google Maps / GMB Link
                  <span className={styles.hint}> — paste your Google Business Profile or Maps link</span>
                </label>
                <input
                  className={styles.input}
                  placeholder="https://maps.app.goo.gl/... or https://www.google.com/maps/place/..."
                  value={form.googleMapLink}
                  onChange={(e) => upd("googleMapLink", e.target.value)}
                />
                <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 4 }}>
                  💡 Go to Google Maps → search your business → click Share → Copy link. Paste it here. Customers will get directions directly to your Google listing.
                </div>
              </div>
            </div>

            <div className={styles.divider} />

            <div className={styles.secSubHead}>📷 Photos <span style={{ color:"#dc2626", fontSize:12 }}>* minimum 2 required</span></div>
            {photos.length === 0 ? (
              <label className={styles.photoUpload}>
                <input type="file" accept="image/*" multiple style={{ display:"none" }}
                  onChange={async e => {
                    const files = Array.from(e.target.files).slice(0, 10)
                    const compressed = await Promise.all(files.map(f => compressImage(f)))
                    setPhotos(compressed)
                  }} />
                <div className={styles.photoPlaceholder}>
                  <span style={{ fontSize: 32 }}>📷</span>
                  <span className={styles.photoLabel}>Click to upload photos</span>
                  <span className={styles.photoSub}>JPG, PNG or WebP — max 5MB each</span>
                </div>
              </label>
            ) : (
              <div className={styles.photoPreviewGrid}>
                {photos.map((f, i) => (
                  <div key={i} className={styles.photoThumb}>
                    <img src={URL.createObjectURL(f)} alt="" style={{ width:'100%', height:'100%', objectFit:'cover', borderRadius: 8 }} />
                    <button type="button" className={styles.photoRemove}
                      onClick={() => setPhotos(p => p.filter((_, j) => j !== i))}>✕</button>
                  </div>
                ))}
                {photos.length < 10 && (
                  <label className={styles.photoAddMore}>
                    <input type="file" accept="image/*" multiple style={{ display:"none" }}
                      onChange={async e => {
                        const newFiles = Array.from(e.target.files)
                        const compressed = await Promise.all(newFiles.map(f => compressImage(f)))
                        setPhotos(p => [...p, ...compressed].slice(0, 10))
                      }} />
                    <span style={{ fontSize: 24 }}>+</span>
                    <span style={{ fontSize: 11, color: 'var(--muted)' }}>Add more</span>
                  </label>
                )}
              </div>
            )}
          </div>
        )}

        {/* ── STEP 2: Location ──────────────────────────────── */}
        {step === 2 && (
          <div className={styles.section}>
            <div className={styles.secHead}>
              <span className={styles.secIcon}>📍</span>
              <div>
                <h2 className={styles.secTitle}>Business Location</h2>
                <p className={styles.secSub}>Help customers find you easily</p>
              </div>
            </div>

            <div className={styles.fg}>
              <label className={styles.label}>
                Address Line 1 *{" "}
                <span className={styles.hint}>(Shop no, building, street)</span>
              </label>
              <input
                className={styles.input}
                placeholder="e.g. Shop 12, Sunrise Complex, MG Road"
                value={form.address.line1}
                onChange={(e) => updAddr("line1", e.target.value)}
              />
            </div>
            <div className={styles.fg}>
              <label className={styles.label}>
                Address Line 2{" "}
                <span className={styles.hint}>(Area, landmark)</span>
              </label>
              <input
                className={styles.input}
                placeholder="e.g. Near City Hospital, Malviya Nagar"
                value={form.address.line2}
                onChange={(e) => updAddr("line2", e.target.value)}
              />
            </div>

            <div className={styles.frow3}>
              <div className={styles.fg}>
                <label className={styles.label}>City</label>
                <input
                  className={styles.input}
                  value="Jaipur"
                  disabled
                  style={{ background: "#f1f5f9", color: "var(--muted)", cursor: "not-allowed" }}
                />
              </div>
              <div className={styles.fg}>
                <label className={styles.label}>State</label>
                <input
                  className={styles.input}
                  value="Rajasthan"
                  disabled
                  style={{ background: "#f1f5f9", color: "var(--muted)", cursor: "not-allowed" }}
                />
              </div>
              <div className={styles.fg}>
                <label className={styles.label}>Pincode *</label>
                <input
                  className={styles.input}
                  placeholder="400001"
                  value={form.address.pincode}
                  onChange={(e) =>
                    updAddr(
                      "pincode",
                      e.target.value.replace(/\D/g, "").slice(0, 6),
                    )
                  }
                  maxLength={6}
                />
              </div>
            </div>

            <div className={styles.fg}>
              <label className={styles.label}>
                Pin Exact Location on Map{" "}
                <span className={styles.hint}>
                  (improves distance & search ranking)
                </span>
              </label>
              <LocationPicker value={pinCoords} onChange={setPinCoords} />
            </div>
          </div>
        )}

        {/* ── STEP 3: Hours & Settings ──────────────────────── */}
        {step === 3 && (
          <div className={styles.section}>
            <div className={styles.secHead}>
              <span className={styles.secIcon}>⚙️</span>
              <div>
                <h2 className={styles.secTitle}>Hours & Settings</h2>
                <p className={styles.secSub}>
                  Business hours and booking preferences
                </p>
              </div>
            </div>

            <div className={styles.secSubHead}>🕐 Business Hours</div>

            {/* Quick presets */}
            <div className={styles.hoursPresets}>
              {[
                { label: "9am–9pm",   open: "09:00", close: "21:00" },
                { label: "10am–8pm",  open: "10:00", close: "20:00" },
                { label: "8am–10pm",  open: "08:00", close: "22:00" },
                { label: "24 Hours",  open: "00:00", close: "23:59" },
                { label: "10am–1pm & 5pm–8pm", open: "10:00", close: "13:00", open2: "17:00", close2: "20:00" },
                { label: "9am–2pm & 4pm–8pm",  open: "09:00", close: "14:00", open2: "16:00", close2: "20:00" },
              ].map(p => (
                <button key={p.label} type="button" className={styles.presetBtn}
                  onClick={() => setForm(f => ({
                    ...f,
                    hours: Object.fromEntries(DAYS.map(d => [d, { open: p.open, close: p.close, open2: p.open2||"", close2: p.close2||"", closed: false }]))
                  }))}>
                  {p.label}
                </button>
              ))}
              <button type="button" className={`${styles.presetBtn} ${styles.presetBtnRed}`}
                onClick={() => setForm(f => ({
                  ...f,
                  hours: Object.fromEntries(DAYS.map(d => [d, { ...f.hours[d], closed: d === "sun" }]))
                }))}>
                Close Sun
              </button>
              <button type="button" className={`${styles.presetBtn} ${styles.presetBtnRed}`}
                onClick={() => setForm(f => ({
                  ...f,
                  hours: Object.fromEntries(DAYS.map(d => [d, { ...f.hours[d], closed: d === "sat" || d === "sun" }]))
                }))}>
                Close Sat–Sun
              </button>
            </div>

            {/* Custom preset */}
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
                    onClick={() => setCustomSlot(p => ({ ...p, open2: "", close2: "" }))}>✕</button>
                </>
              ) : (
                <button type="button" className={styles.addSlotBtn}
                  onClick={() => setCustomSlot(p => ({ ...p, open2: "17:00", close2: "20:00" }))}>
                  + slot 2
                </button>
              )}
              <button type="button" className={styles.customApplyBtn}
                onClick={() => setForm(f => ({
                  ...f,
                  hours: Object.fromEntries(DAYS.map(d => [d, f.hours[d].closed ? f.hours[d] : {
                    ...f.hours[d],
                    open: customSlot.open, close: customSlot.close,
                    open2: customSlot.open2 || "", close2: customSlot.close2 || "",
                  }]))
                }))}>
                Apply to all
              </button>
            </div>

            <div className={styles.hoursGrid}>
              {DAYS.map((day) => {
                const h = form.hours[day];
                const hasSlot2 = !!h.open2;
                return (
                  <div key={day} className={`${styles.hourRow} ${h.closed ? styles.hourRowClosed : ''}`}>
                    <span className={styles.dayLabel}>{DAY_LABELS[day]}</span>
                    {h.closed ? (
                      <span className={styles.closedTag}>Closed</span>
                    ) : (
                      <div className={styles.slotsWrap}>
                        {/* Slot 1 */}
                        <div className={styles.timeRange}>
                          <input type="time" className={styles.timeInput}
                            value={h.open} onChange={e => updHours(day, "open", e.target.value)} />
                          <span className={styles.timeSep}>–</span>
                          <input type="time" className={styles.timeInput}
                            value={h.close} onChange={e => updHours(day, "close", e.target.value)} />
                        </div>
                        {/* Slot 2 */}
                        {hasSlot2 ? (
                          <div className={styles.timeRange}>
                            <span className={styles.slot2Label}>+</span>
                            <input type="time" className={styles.timeInput}
                              value={h.open2} onChange={e => updHours(day, "open2", e.target.value)} />
                            <span className={styles.timeSep}>–</span>
                            <input type="time" className={styles.timeInput}
                              value={h.close2} onChange={e => updHours(day, "close2", e.target.value)} />
                            <button type="button" className={styles.removeSlotBtn}
                              onClick={() => { updHours(day, "open2", ""); updHours(day, "close2", ""); }}>✕</button>
                          </div>
                        ) : (
                          <button type="button" className={styles.addSlotBtn}
                            onClick={() => { updHours(day, "open2", "17:00"); updHours(day, "close2", "20:00"); }}>
                            + Add slot
                          </button>
                        )}
                      </div>
                    )}
                    <button type="button"
                      className={`${styles.dayToggleBtn} ${h.closed ? styles.dayToggleBtnOpen : styles.dayToggleBtnClose}`}
                      onClick={() => updHours(day, "closed", !h.closed)}>
                      {h.closed ? "Open" : "Close"}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Apply first day's hours to all open days */}
            <button type="button" className={styles.applyAllBtn}
              onClick={() => {
                const refDay = DAYS.find(d => !form.hours[d].closed) || "mon";
                const { open, close, open2, close2 } = form.hours[refDay];
                setForm(f => ({
                  ...f,
                  hours: Object.fromEntries(DAYS.map(d => [d, f.hours[d].closed ? f.hours[d] : { ...f.hours[d], open, close, open2: open2||"", close2: close2||"" }]))
                }));
              }}>
              ↻ Apply first day's time to all open days
            </button>

            <div className={styles.divider} />

            <div className={styles.secSubHead}>
              📋 Booking & Service Options
            </div>
            <label className={styles.toggleRow}>
              <div>
                <div className={styles.toggleTitle}>Enable Online Booking</div>
                <div className={styles.toggleSub}>
                  Customers can book appointments directly through Navsankalp
                </div>
              </div>
              <div
                className={`${styles.toggle} ${form.bookingEnabled ? styles.toggleOn : ""}`}
                onClick={() => upd("bookingEnabled", !form.bookingEnabled)}
              >
                <div className={styles.toggleThumb} />
              </div>
            </label>
            <label className={styles.toggleRow}>
              <div>
                <div className={styles.toggleTitle}>Home Visit Available</div>
                <div className={styles.toggleSub}>
                  You can visit customers at their home or office
                </div>
              </div>
              <div
                className={`${styles.toggle} ${form.homeVisit ? styles.toggleOn : ""}`}
                onClick={() => upd("homeVisit", !form.homeVisit)}
              >
                <div className={styles.toggleThumb} />
              </div>
            </label>
          </div>
        )}

        {/* Navigation buttons */}
        <div className={styles.navRow}>
          <button
            type="button"
            className={styles.cancelBtn}
            onClick={() =>
              step === 1 ? router.push("/owner/dashboard") : prevStep()
            }
          >
            {step === 1 ? "Cancel" : "← Back"}
          </button>
          {step < 3 ? (
            <button
              type="button"
              className={styles.submitBtn}
              onClick={nextStep}
            >
              Next: {STEPS[step].label} →
            </button>
          ) : (
            <button
              type="submit"
              className={styles.submitBtn}
              disabled={loading || !stepReady}
            >
              {loading
                ? <Loader inline size="sm" />
                : editId ? "✓ Save Changes" : "🚀 Submit for Approval"}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
