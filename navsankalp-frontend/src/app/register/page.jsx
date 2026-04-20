"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { useAuth } from "@/context/AuthContext";
import api from "@/lib/api";
import toast from "react-hot-toast";
import styles from "./page.module.css";
import Loader from "@/components/ui/Loader";

const LocationPicker = dynamic(() => import("@/components/map/LocationPicker"), { ssr: false })

const CITY_COORDS = {
  Mumbai:     [72.8777, 19.0760],
  Delhi:      [77.2090, 28.6139],
  Bengaluru:  [77.5946, 12.9716],
  Chennai:    [80.2707, 13.0827],
  Hyderabad:  [78.4867, 17.3850],
  Pune:       [73.8567, 18.5204],
  Kolkata:    [88.3639, 22.5726],
  Ahmedabad:  [72.5714, 23.0225],
  Jaipur:     [75.7873, 26.9124],
  Surat:      [72.8311, 21.1702],
  Lucknow:    [80.9462, 26.8467],
  Chandigarh: [76.7794, 30.7333],
  Nagpur:     [79.0882, 21.1458],
  Indore:     [75.8577, 22.7196],
  Bhopal:     [77.4126, 23.2599],
};



export default function RegisterPage() {
  const {
    user,
    loading: authLoading,
    becomeOwner,
    loginWithGoogle,
  } = useAuth();
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    api.get('/categories/settings').then(d => {
      setCategories((d.categories || []).map(c => ({ slug: c.slug, label: c.label })));
    }).catch(() => {});
  }, []);
  const [showLogin, setShowLogin] = useState(false);
  const [pendingSubmit, setPendingSubmit] = useState(false);
  const [pinCoords, setPinCoords] = useState(null);

  // Fire submission once user state is populated after Google login
  useEffect(() => {
    if (pendingSubmit && user && !authLoading) {
      setPendingSubmit(false);
      submitListing();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, authLoading, pendingSubmit]);
  const [form, setForm] = useState({
    name: "",
    category: "",
    subcategory: "",
    phone: "",
    email: "",
    website: "",
    description: "",
    address: { line1: "", line2: "", city: "Jaipur", state: "Rajasthan", pincode: "" },
    bookingEnabled: false,
  });

  const upd = (k, v) => setForm((p) => ({ ...p, [k]: v }));
  const updAddr = (k, v) =>
    setForm((p) => ({ ...p, address: { ...p.address, [k]: v } }));

  const goStep2 = () => {
    if (!form.name) {
      toast.error("Enter business name");
      return;
    }
    if (!form.category) {
      toast.error("Select a category");
      return;
    }
    setStep(2);
  };

  // ── Google login then continue submission ──────────────
  const handleGoogleLogin = async () => {
    try {
      setLoading(true);
      await loginWithGoogle();
      setShowLogin(false);
      toast.success("Logged in! Submitting your listing now...");
      setPendingSubmit(true);
    } catch (err) {
      toast.error(err.message || "Login failed");
      setLoading(false);
    }
  };

  // ── Core submit logic (separated so it can be called after login) ──
  const submitListing = async () => {
    setLoading(true);
    try {
      // Upgrade to owner role if needed
      const currentUser = user;
      if (currentUser && currentUser.role === "searcher") {
        await becomeOwner();
      }

      await api.post("/listings", {
        name: form.name,
        category: form.category,
        subcategory: form.subcategory,
        description: form.description,
        phone: form.phone,
        email: form.email,
        website: form.website,
        bookingEnabled: form.bookingEnabled,
        address: form.address,
        location: { type: "Point", coordinates: pinCoords || CITY_COORDS[form.address.city] || [75.7873, 26.9124] },
      });

      toast.success(
        "🎉 Listing submitted! Admin will approve within 24 hours.",
      );
      router.push("/owner/dashboard");
    } catch (err) {
      const msg =
        err?.response?.data?.error || err.message || "Submission failed";
      toast.error(msg);
      console.error("Submit error:", err);
    } finally {
      setLoading(false);
    }
  };

  // ── Main submit handler ────────────────────────────────
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!form.phone) {
      toast.error("Enter phone number");
      return;
    }
    if (!form.address.line1) {
      toast.error("Enter address");
      return;
    }

    if (!form.address.pincode) {
      toast.error("Enter pincode");
      return;
    }

    // Not logged in → show inline login options
    if (!authLoading && !user) {
      setShowLogin(true);
      return;
    }

    await submitListing();
  };

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        {/* Header */}
        <div className={styles.cardHeader}>
          <div className={styles.headerBadge}>Free Forever</div>
          <h1 className={styles.headerTitle}>List Your Business</h1>
          <p className={styles.headerSub}>
            Start getting leads within 24 hours of approval
          </p>
        </div>

        {/* ── Inline login prompt (shows when not logged in and tries to submit) ── */}
        {showLogin && (
          <div className={styles.loginBox}>
            <div className={styles.loginBoxTitle}>
              Almost there! Login to submit your listing
            </div>
            <p className={styles.loginBoxSub}>
              Your details are saved. Just login and we'll submit immediately.
            </p>
            <button
              className={styles.btnGoogle}
              onClick={handleGoogleLogin}
              disabled={loading}
            >
              <svg width="18" height="18" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              {loading ? "Logging in..." : "Continue with Google"}
            </button>
            <button
              className={styles.btnLoginPage}
              onClick={() => router.push("/login?redirect=/register")}
            >
              Login with Email / Phone instead
            </button>
            <button
              className={styles.btnDismiss}
              onClick={() => setShowLogin(false)}
            >
              ← Go back to edit form
            </button>
          </div>
        )}

        {/* Steps */}
        {!showLogin && (
          <>
            <div className={styles.steps}>
              {["Business Info", "Contact & Address", "Done!"].map((s, i) => (
                <div
                  key={s}
                  className={`${styles.step} ${step >= i + 1 ? styles.stepDone : ""}`}
                >
                  <div className={styles.stepNum}>
                    {step > i + 1 ? "✓" : i + 1}
                  </div>
                  <span className={styles.stepLabel}>{s}</span>
                </div>
              ))}
            </div>

            <form onSubmit={handleSubmit} className={styles.form}>
              {/* STEP 1 */}
              {step === 1 && (
                <>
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
                        onChange={(e) => upd("category", e.target.value)}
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
                      <label className={styles.label}>Subcategory</label>
                      <input
                        className={styles.input}
                        placeholder="e.g. Electrician, Plumber..."
                        value={form.subcategory}
                        onChange={(e) => upd("subcategory", e.target.value)}
                      />
                    </div>
                  </div>
                  <div className={styles.fg}>
                    <label className={styles.label}>Business Description</label>
                    <textarea
                      className={styles.input}
                      rows={3}
                      placeholder="Describe your business and services..."
                      value={form.description}
                      onChange={(e) => upd("description", e.target.value)}
                    />
                  </div>
                  <div className={styles.checkRow}>
                    <input
                      type="checkbox"
                      id="booking"
                      checked={form.bookingEnabled}
                      onChange={(e) => upd("bookingEnabled", e.target.checked)}
                    />
                    <label htmlFor="booking" className={styles.checkLabel}>
                      Enable online booking for this business
                    </label>
                  </div>
                  <button
                    type="button"
                    className={styles.btnNext}
                    onClick={goStep2}
                  >
                    Next: Contact & Address →
                  </button>
                </>
              )}

              {/* STEP 2 */}
              {step === 2 && (
                <>
                  <div className={styles.frow}>
                    <div className={styles.fg}>
                      <label className={styles.label}>Phone Number *</label>
                      <input
                        className={styles.input}
                        type="tel"
                        placeholder="+91 XXXXX XXXXX"
                        value={form.phone}
                        onChange={(e) => upd("phone", e.target.value)}
                      />
                    </div>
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
                    <label className={styles.label}>Address Line 1 *</label>
                    <input
                      className={styles.input}
                      placeholder="Shop no, building name, street"
                      value={form.address.line1}
                      onChange={(e) => updAddr("line1", e.target.value)}
                    />
                  </div>
                  <div className={styles.fg}>
                    <label className={styles.label}>Address Line 2</label>
                    <input
                      className={styles.input}
                      placeholder="Area, landmark (optional)"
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
                    <label className={styles.label}>Pin Your Location on Map</label>
                    <LocationPicker value={pinCoords} onChange={setPinCoords} />
                  </div>

                  <div className={styles.formNote}>
                    ✓ Completely free &nbsp;·&nbsp; ✓ Approved within 24 hours
                    &nbsp;·&nbsp; ✓ Start getting leads immediately
                  </div>

                  <div className={styles.btnRow}>
                    <button
                      type="button"
                      className={styles.btnBack}
                      onClick={() => setStep(1)}
                    >
                      ← Back
                    </button>
                    <button
                      type="submit"
                      className={styles.btnSubmit}
                      disabled={loading}
                    >
                      {loading ? <Loader inline size="sm" /> : "Submit for Approval →"}
                    </button>
                  </div>
                </>
              )}
            </form>
          </>
        )}

        <p className={styles.terms}>
          By submitting, you agree to our Terms &amp; Privacy Policy
        </p>
      </div>
    </div>
  );
}
