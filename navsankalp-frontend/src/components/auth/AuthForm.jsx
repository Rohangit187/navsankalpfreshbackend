"use client";
import { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import toast from "react-hot-toast";
import styles from "@/app/login/page.module.css";

const RESEND_SECONDS = 30;

const GoogleIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24">
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
  </svg>
);

/**
 * AuthForm — the full login/signup card.
 * Used inside LoginModal (overlay) and login/page (full page).
 *
 * Props:
 *   onSuccess(user) — called after successful auth
 *   title           — optional override for the header title
 *   onClose         — optional, shows ✕ button when provided (modal mode)
 */
export default function AuthForm({ onSuccess, title, onClose }) {
  const {
    sendOTP, verifyOTP, completeProfile,
    loginWithGoogle, loginWithEmail, signupWithEmail, forgotPassword,
    checkEmailOTP, updatePhone,
    sendPhoneOTP, verifyPhoneOTP,
  } = useAuth();

  const [authMethod, setAuthMethod] = useState("otp"); // "otp" | "email"

  // ── Email OTP flow ────────────────────────────────────────
  const [phoneStep, setPhoneStep] = useState("phone"); // phone → otp → name
  const [email, setEmail]         = useState("");
  const [otp, setOtp]             = useState("");
  const [name, setName]           = useState("");
  const [devOtp, setDevOtp]       = useState("");
  const [countdown, setCountdown] = useState(0);

  // ── Password flow ─────────────────────────────────────────
  const [emailAddr, setEmailAddr]     = useState("");
  const [password, setPassword]       = useState("");
  const [emailName, setEmailName]     = useState("");
  const [isSignup, setIsSignup]       = useState(false);
  const [confirmPass, setConfirmPass] = useState("");
  const [signupPhone, setSignupPhone] = useState("");
  const [emailStep, setEmailStep]     = useState("form"); // "form" | "otp"
  const [emailOtp, setEmailOtp]       = useState("");
  const [emailCountdown, setEmailCountdown] = useState(0);

  // ── Phone collection (no OTP — just save) ─────────────────
  const [showPhoneCollect, setShowPhoneCollect] = useState(false)
  const [collectPhone, setCollectPhone]         = useState('')
  const [pendingUser, setPendingUser]           = useState(null)

  // ── Forgot password ───────────────────────────────────────
  const [showForgot, setShowForgot]   = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotSent, setForgotSent]   = useState(false);
  const [forgotLoading, setForgotLoading] = useState(false);

  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (countdown <= 0) return;
    const t = setTimeout(() => setCountdown(c => c - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  useEffect(() => {
    if (emailCountdown <= 0) return;
    const t = setTimeout(() => setEmailCountdown(c => c - 1), 1000);
    return () => clearTimeout(t);
  }, [emailCountdown]);

  const finish = (user) => {
    toast.success("Welcome to Navsankalp!");
    onSuccess(user);
  };

  // ── OTP handlers ──────────────────────────────────────────
  const handleSendOTP = async (e) => {
    e?.preventDefault();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      toast.error("Enter a valid email address"); return;
    }
    setLoading(true);
    try {
      const data = await sendOTP(email.trim().toLowerCase());
      if (data.devOtp) setDevOtp(data.devOtp);
      setCountdown(RESEND_SECONDS);
      setPhoneStep("otp");
    } catch (err) { toast.error(err.message || "Failed to send OTP"); }
    finally { setLoading(false); }
  };

  const handleVerifyOTP = async (e) => {
    e?.preventDefault();
    if (otp.length < 6) { toast.error("Enter 6-digit OTP"); return; }
    setLoading(true);
    try {
      const data = await verifyOTP(email.trim().toLowerCase(), otp);
      if (data.isNewUser && !data.token) {
        setPhoneStep("name");
      } else if (!data.user?.phone) {
        setPendingUser(data.user);
        setShowPhoneCollect(true);
      } else {
        finish(data.user);
      }
    } catch (err) { toast.error(err.message || "Invalid OTP"); }
    finally { setLoading(false); }
  };

  const handleCompleteName = async (e) => {
    e?.preventDefault();
    if (!name.trim()) { toast.error("Enter your name"); return; }
    if (collectPhone.length !== 10) { toast.error("Enter valid 10-digit mobile number"); return; }
    setLoading(true);
    try {
      const data = await completeProfile(email.trim().toLowerCase(), name, collectPhone);
      finish(data.user);
    } catch (err) { toast.error(err.message || "Failed to create account"); }
    finally { setLoading(false); }
  };

  // ── Password handlers ─────────────────────────────────────
  const handleEmailAuth = async (e) => {
    e.preventDefault();
    if (!emailAddr || !password) { toast.error("Enter email and password"); return; }
    if (isSignup) {
      if (!emailName.trim()) { toast.error("Enter your name"); return; }
      if (password.length < 6) { toast.error("Password must be at least 6 characters"); return; }
      if (password !== confirmPass) { toast.error("Passwords do not match"); return; }
      if (signupPhone.length !== 10) { toast.error("Enter valid 10-digit mobile number"); return; }
      // Send OTP to verify email before creating account
      setLoading(true);
      try {
        const data = await sendOTP(emailAddr.trim().toLowerCase());
        if (data.devOtp) setDevOtp(data.devOtp);
        setEmailCountdown(RESEND_SECONDS);
        setEmailStep("otp");
        setEmailOtp("");
      } catch (err) { toast.error(err.message || "Failed to send OTP"); }
      finally { setLoading(false); }
      return;
    }
    setLoading(true);
    try {
      const data = await loginWithEmail(emailAddr, password);
      finish(data.user);
    } catch (err) {
      const msg =
        err.code === "auth/wrong-password"       ? "Wrong password" :
        err.code === "auth/invalid-credential"   ? "Wrong email or password" :
        err.code === "auth/email-already-in-use" ? "Email already registered — try Sign In" :
        err.code === "auth/too-many-requests"    ? "Too many attempts. Try again later." :
        err.message || "Login failed";
      toast.error(msg);
    } finally { setLoading(false); }
  };

  const handleEmailOTPVerify = async (e) => {
    e.preventDefault();
    if (emailOtp.length < 6) { toast.error("Enter 6-digit OTP"); return; }
    setLoading(true);
    try {
      await checkEmailOTP(emailAddr.trim().toLowerCase(), emailOtp);
      const data = await signupWithEmail(emailAddr, password, emailName, signupPhone);
      finish(data.user);
    } catch (err) { toast.error(err.message || "Invalid OTP"); }
    finally { setLoading(false); }
  };

  const handleEmailOTPResend = async () => {
    setLoading(true);
    try {
      const data = await sendOTP(emailAddr.trim().toLowerCase());
      if (data.devOtp) setDevOtp(data.devOtp);
      setEmailCountdown(RESEND_SECONDS);
      setEmailOtp("");
      toast.success("OTP resent!");
    } catch (err) { toast.error(err.message || "Failed to resend OTP"); }
    finally { setLoading(false); }
  };

  // ── Google ────────────────────────────────────────────────
  const handleGoogle = async () => {
    setLoading(true);
    try {
      const user = await loginWithGoogle();
      if (!user.phone) {
        setPendingUser(user);
        setShowPhoneCollect(true);
      } else {
        finish(user);
      }
    } catch (err) {
      toast.error(err.message || "Google login failed");
    } finally { setLoading(false); }
  };

  const handlePhoneCollect = async (e, skip = false) => {
    if (e) e.preventDefault();
    if (skip) { finish(pendingUser); return; }
    const cleaned = collectPhone.replace(/\D/g, '').slice(0, 10);
    if (cleaned.length !== 10) { toast.error('Enter valid 10-digit mobile number'); return; }
    setLoading(true);
    try {
      const updatedUser = await updatePhone(cleaned);
      finish(updatedUser);
    } catch (err) {
      toast.error(err.message || 'Failed to save number');
    } finally { setLoading(false); }
  };

  // ── Forgot password ───────────────────────────────────────
  const handleForgot = async (e) => {
    e.preventDefault();
    if (!forgotEmail) { toast.error("Enter your email"); return; }
    setForgotLoading(true);
    try {
      await forgotPassword(forgotEmail);
      setForgotSent(true);
    } catch (err) {
      toast.error(err.message || "Failed to send reset email");
    } finally { setForgotLoading(false); }
  };

  // ── Derived header text ───────────────────────────────────
  const headerTitle = title || (
    showPhoneCollect ? "Add Mobile Number"
    : authMethod === "email"
      ? (showForgot ? "Reset Password" : emailStep === "otp" ? "Verify Email" : isSignup ? "Create Account" : "Sign In")
      : phoneStep === "phone" ? "Login or Sign Up"
      : phoneStep === "otp"  ? "Enter OTP"
      : "Create Account"
  );
  const headerSub =
    showPhoneCollect ? "We'll save it to your account — no OTP needed"
    : authMethod === "email"
      ? (showForgot ? "We'll send a reset link to your email" : emailStep === "otp" ? `OTP sent to ${emailAddr}` : isSignup ? "Sign up with your email address" : "Welcome back!")
      : phoneStep === "phone" ? "Enter your email to receive a one-time code"
      : phoneStep === "otp"  ? `OTP sent to ${email}`
      : "Just one more step";

  return (
    <div className={`${styles.card} ${onClose ? styles.cardModal : ""}`}>

      {/* Header */}
      <div className={styles.header} style={{ position: "relative" }}>
        {/* Drag handle — visible on mobile sheet only */}
        {onClose && <div className={styles.sheetHandle} />}
        {onClose && (
          <button
            onClick={onClose}
            style={{ position: "absolute", top: 12, right: 14, background: "none", border: "none", color: "rgba(255,255,255,0.7)", fontSize: 18, cursor: "pointer", lineHeight: 1 }}
            aria-label="Close"
          >✕</button>
        )}
        <div className={styles.logo}>
          <div className={styles.logoIcon}><div className={styles.diamond} /></div>
        </div>
        <h2 className={styles.title}>{headerTitle}</h2>
        <p className={styles.sub}>{headerSub}</p>
        {authMethod === "otp" && (
          <div className={styles.steps}>
            {["phone", "otp", "name"].map((s, i) => (
              <div key={s} className={`${styles.dot} ${["phone","otp","name"].indexOf(phoneStep) >= i ? styles.dotActive : ""}`} />
            ))}
          </div>
        )}
      </div>

      {/* Body */}
      <div className={styles.body}>

        {/* ── PHONE COLLECT STEP (after OTP/Google login when phone missing) ── */}
        {showPhoneCollect && (
          <form onSubmit={handlePhoneCollect}>
            <div className={styles.newBadge}>📱 One last step</div>
            <div className={styles.fg}>
              <label className={styles.label}>Mobile Number</label>
              <input className={styles.input} type="tel" placeholder="10-digit mobile number"
                value={collectPhone}
                onChange={e => setCollectPhone(e.target.value.replace(/\D/g,'').slice(0,10))}
                autoFocus />
            </div>
            <button className={styles.btnPrimary} type="submit" disabled={loading || collectPhone.length !== 10}>
              {loading ? "Saving..." : "Save & Continue →"}
            </button>
          </form>
        )}

        {/* Tabs */}
        {!showPhoneCollect && ((authMethod === "otp" && phoneStep === "phone") || (authMethod === "email" && !showForgot && emailStep === "form")) && (
          <div className={styles.tabs}>
            <button className={`${styles.tab} ${authMethod === "otp" ? styles.tabActive : ""}`} onClick={() => { setAuthMethod("otp"); setPhoneStep("phone"); setEmail(""); setOtp(""); setDevOtp(""); setCountdown(0); }} type="button">
              ✉️ Email OTP
            </button>
            <button className={`${styles.tab} ${authMethod === "email" ? styles.tabActive : ""}`} onClick={() => { setAuthMethod("email"); setEmailStep("form"); setEmailAddr(""); setPassword(""); setEmailName(""); setSignupPhone(""); setEmailOtp(""); setEmailCountdown(0); setIsSignup(false); }} type="button">
              🔑 Password
            </button>
          </div>
        )}

        {/* ── OTP FLOW ── */}
        {!showPhoneCollect && authMethod === "otp" && (
          <>
            {phoneStep === "phone" && (
              <form onSubmit={handleSendOTP}>
                <div className={styles.fg}>
                  <label className={styles.label}>Email Address</label>
                  <input className={styles.input} type="email" placeholder="you@example.com"
                    value={email} onChange={e => setEmail(e.target.value)} autoFocus />
                </div>
                <button className={styles.btnPrimary} type="submit" disabled={loading || !email.trim()}>
                  {loading ? "Sending OTP..." : "Send OTP →"}
                </button>
                <div className={styles.divider}><span>or</span></div>
                <button className={styles.btnGoogle} onClick={handleGoogle} disabled={loading} type="button">
                  <GoogleIcon /> {loading ? "Please wait..." : "Continue with Google"}
                </button>
              </form>
            )}

            {phoneStep === "otp" && (
              <form onSubmit={handleVerifyOTP}>
                <div className={styles.fg}>
                  <label className={styles.label}>Enter 6-digit OTP</label>
                  <input className={styles.input} placeholder="• • • • • •"
                    value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g,"").slice(0,6))}
                    type="tel" maxLength={6} autoFocus
                    style={{ textAlign:"center", fontSize:22, letterSpacing:10, fontWeight:700 }} />
                  {devOtp && <div className={styles.devHint}>🛠 Dev OTP: <strong>{devOtp}</strong></div>}
                </div>
                <button className={styles.btnPrimary} type="submit" disabled={loading || otp.length < 6}>
                  {loading ? "Verifying..." : "Verify OTP →"}
                </button>
                <div className={styles.resendRow}>
                  <button type="button" className={styles.btnBack} onClick={() => { setPhoneStep("phone"); setOtp(""); setDevOtp(""); }}>
                    ← Change email
                  </button>
                  <button type="button"
                    className={`${styles.resendBtn} ${countdown > 0 ? styles.resendDisabled : ""}`}
                    onClick={handleSendOTP} disabled={countdown > 0 || loading}>
                    {countdown > 0 ? `Resend in ${countdown}s` : "Resend OTP"}
                  </button>
                </div>
              </form>
            )}

            {phoneStep === "name" && (
              <form onSubmit={handleCompleteName}>
                <div className={styles.newBadge}>🎉 Welcome! Create your free account</div>
                <div className={styles.fg}>
                  <label className={styles.label}>Your Full Name *</label>
                  <input className={styles.input} placeholder="e.g. Rahul Sharma"
                    value={name} onChange={e => setName(e.target.value)} autoFocus />
                </div>
                <div className={styles.fg}>
                  <label className={styles.label}>Mobile Number</label>
                  <input className={styles.input} type="tel" placeholder="10-digit mobile number"
                    value={collectPhone}
                    onChange={e => setCollectPhone(e.target.value.replace(/\D/g,'').slice(0,10))} />
                </div>
                <button className={styles.btnPrimary} type="submit" disabled={loading || !name.trim() || collectPhone.length !== 10}>
                  {loading ? "Creating..." : "Continue →"}
                </button>
              </form>
            )}
          </>
        )}

        {/* ── PASSWORD FLOW — OTP VERIFY STEP ── */}
        {!showPhoneCollect && authMethod === "email" && !showForgot && emailStep === "otp" && (
          <form onSubmit={handleEmailOTPVerify}>
            <p style={{ fontSize: 12, color: "var(--muted)", marginBottom: 14 }}>
              OTP sent to <strong>{emailAddr}</strong>. Enter it below to verify your email.
            </p>
            <div className={styles.fg}>
              <label className={styles.label}>Enter 6-digit OTP</label>
              <input className={styles.input} placeholder="• • • • • •"
                value={emailOtp} onChange={e => setEmailOtp(e.target.value.replace(/\D/g,"").slice(0,6))}
                type="tel" maxLength={6} autoFocus
                style={{ textAlign:"center", fontSize:22, letterSpacing:10, fontWeight:700 }} />
              {devOtp && <div className={styles.devHint}>🛠 Dev OTP: <strong>{devOtp}</strong></div>}
            </div>
            <button className={styles.btnPrimary} type="submit" disabled={loading || emailOtp.length < 6}>
              {loading ? "Verifying..." : "Verify & Create Account →"}
            </button>
            <div className={styles.resendRow}>
              <button type="button" className={styles.btnBack}
                onClick={() => { setEmailStep("form"); setEmailOtp(""); setDevOtp(""); }}>
                ← Change details
              </button>
              <button type="button"
                className={`${styles.resendBtn} ${emailCountdown > 0 ? styles.resendDisabled : ""}`}
                onClick={handleEmailOTPResend} disabled={emailCountdown > 0 || loading}>
                {emailCountdown > 0 ? `Resend in ${emailCountdown}s` : "Resend OTP"}
              </button>
            </div>
          </form>
        )}

        {/* ── PASSWORD FLOW — FORM ── */}
        {!showPhoneCollect && authMethod === "email" && !showForgot && emailStep === "form" && (
          <form onSubmit={handleEmailAuth}>
            {isSignup && (
              <div className={styles.fg}>
                <label className={styles.label}>Full Name *</label>
                <input className={styles.input} placeholder="e.g. Rahul Sharma"
                  value={emailName} onChange={e => setEmailName(e.target.value)} autoFocus />
              </div>
            )}
            <div className={styles.fg}>
              <label className={styles.label}>Email Address *</label>
              <input className={styles.input} type="email" placeholder="you@example.com"
                value={emailAddr} onChange={e => setEmailAddr(e.target.value)} autoFocus={!isSignup} />
            </div>
            <div className={styles.fg}>
              <div className={styles.labelRow}>
                <label className={styles.label}>Password *</label>
                {!isSignup && (
                  <button type="button" className={styles.forgotLink}
                    onClick={() => { setShowForgot(true); setForgotEmail(emailAddr); setForgotSent(false); }}>
                    Forgot password?
                  </button>
                )}
              </div>
              <input className={styles.input} type="password"
                placeholder={isSignup ? "Min 6 characters" : "Your password"}
                value={password} onChange={e => setPassword(e.target.value)} />
            </div>
            {isSignup && (
              <div className={styles.fg}>
                <label className={styles.label}>Confirm Password *</label>
                <input className={styles.input} type="password" placeholder="Re-enter password"
                  value={confirmPass} onChange={e => setConfirmPass(e.target.value)} />
              </div>
            )}
            {isSignup && (
              <div className={styles.fg}>
                <label className={styles.label}>Mobile Number *</label>
                <input className={styles.input} type="tel" placeholder="10-digit mobile number"
                  value={signupPhone}
                  onChange={e => setSignupPhone(e.target.value.replace(/\D/g,'').slice(0,10))} />
              </div>
            )}
            <button className={styles.btnPrimary} type="submit" disabled={loading}>
              {loading ? (isSignup ? "Sending OTP..." : "Signing in...") : (isSignup ? "Send OTP to Verify →" : "Sign In →")}
            </button>
            <div className={styles.switchRow}>
              {isSignup
                ? <>Already have an account? <button type="button" className={styles.switchBtn} onClick={() => { setIsSignup(false); setEmailStep("form"); }}>Sign in</button></>
                : <>New to Navsankalp? <button type="button" className={styles.switchBtn} onClick={() => { setIsSignup(true); setEmailStep("form"); }}>Create account</button></>
              }
            </div>
            <div className={styles.divider}><span>or</span></div>
            <button className={styles.btnGoogle} onClick={handleGoogle} disabled={loading} type="button">
              <GoogleIcon /> {loading ? "Please wait..." : "Continue with Google"}
            </button>
          </form>
        )}

        {/* ── FORGOT PASSWORD ── */}
        {!showPhoneCollect && authMethod === "email" && showForgot && (
          forgotSent ? (
            <div className={styles.forgotSuccess}>
              <div style={{ fontSize: 36, marginBottom: 8 }}>📧</div>
              <p style={{ fontWeight: 700, color: "var(--navy)", marginBottom: 4 }}>Reset email sent!</p>
              <p style={{ fontSize: 13, color: "var(--muted)", marginBottom: 16 }}>Check your inbox at <strong>{forgotEmail}</strong></p>
              <button className={styles.btnPrimary} onClick={() => setShowForgot(false)}>Back to Sign In</button>
            </div>
          ) : (
            <form onSubmit={handleForgot}>
              <p style={{ fontSize: 13, color: "var(--muted)", marginBottom: 16 }}>
                Enter your email and we&apos;ll send a reset link.
              </p>
              <div className={styles.fg}>
                <label className={styles.label}>Email Address *</label>
                <input className={styles.input} type="email" placeholder="you@example.com"
                  value={forgotEmail} onChange={e => setForgotEmail(e.target.value)} autoFocus />
              </div>
              <button className={styles.btnPrimary} type="submit" disabled={forgotLoading}>
                {forgotLoading ? "Sending…" : "Send Reset Link →"}
              </button>
              <div className={styles.switchRow}>
                <button type="button" className={styles.switchBtn} onClick={() => setShowForgot(false)}>← Back to Sign In</button>
              </div>
            </form>
          )
        )}

        <p className={styles.terms}>
          By continuing, you agree to our <span>Terms</span> &amp; <span>Privacy Policy</span>
        </p>
      </div>
    </div>
  );
}
