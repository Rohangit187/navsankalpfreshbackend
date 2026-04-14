"use client";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import toast from "react-hot-toast";
import styles from "./LoginModal.module.css";

export default function LoginModal({ onClose, onSuccess, title = "Login to continue" }) {
  const { loginWithGoogle, sendOTP, verifyOTP, completeProfile } = useAuth();
  const [phone, setPhone]   = useState("");
  const [otp, setOtp]       = useState("");
  const [name, setName]     = useState("");
  const [devOtp, setDevOtp] = useState("");
  const [step, setStep]     = useState("phone"); // phone | otp | name
  const [countdown, setCountdown] = useState(0);
  const [loading, setLoading]     = useState(false);
  const overlayRef = useRef(null);

  // Countdown timer for resend
  useEffect(() => {
    if (countdown <= 0) return;
    const t = setTimeout(() => setCountdown(c => c - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  // Close on overlay click
  const handleOverlayClick = (e) => {
    if (e.target === overlayRef.current) onClose();
  };

  // Close on Escape
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const handleGoogle = async () => {
    setLoading(true);
    try {
      const user = await loginWithGoogle();
      toast.success("Logged in!");
      onSuccess(user);
    } catch (err) {
      toast.error(err.message || "Google login failed");
    } finally {
      setLoading(false);
    }
  };

  const handleSendOTP = async () => {
    if (!phone || phone.length < 10) { toast.error("Enter valid 10-digit number"); return; }
    setLoading(true);
    try {
      const res = await sendOTP(phone);
      setStep("otp");
      setCountdown(30);
      if (res?.devOtp) setDevOtp(res.devOtp); // dev mode — backend returns devOtp in NODE_ENV=development
    } catch (err) {
      toast.error(err.message || "Failed to send OTP");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOTP = async () => {
    if (!otp || otp.length < 4) { toast.error("Enter OTP"); return; }
    setLoading(true);
    try {
      const res = await verifyOTP(phone, otp);
      if (res?.isNewUser) {
        setStep("name");
      } else {
        toast.success("Logged in!");
        onSuccess(res?.user);
      }
    } catch (err) {
      toast.error(err.message || "Invalid OTP");
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteName = async () => {
    if (!name.trim()) { toast.error("Enter your name"); return; }
    setLoading(true);
    try {
      const res = await completeProfile(phone, name);
      toast.success("Welcome to Nav Sankalp!");
      onSuccess(res?.user);
    } catch (err) {
      toast.error(err.message || "Failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.overlay} ref={overlayRef} onClick={handleOverlayClick}>
      <div className={styles.modal}>
        <button className={styles.close} onClick={onClose}>✕</button>

        <div className={styles.logo}>
          <span className={styles.logoIcon}>💎</span>
          <span className={styles.logoText}>Nav Sankalp</span>
        </div>
        <h2 className={styles.title}>{title}</h2>
        <p className={styles.sub}>Sign in to list your business and reach thousands of customers in Jaipur.</p>

        {/* Google */}
        <button className={styles.googleBtn} onClick={handleGoogle} disabled={loading}>
          <svg width="18" height="18" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20H24v8h11.3C33.6 33.2 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 2.9l5.7-5.7C34.1 6.5 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20c11 0 19.7-8 19.7-20 0-1.3-.1-2.7-.1-4z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.5 15.1 18.9 12 24 12c3 0 5.8 1.1 7.9 2.9l5.7-5.7C34.1 6.5 29.3 4 24 4c-7.8 0-14.5 4.3-18.1 10.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-1.9 13.5-5l-6.2-5.2C29.5 35.5 26.9 36 24 36c-5.3 0-9.7-2.8-11.3-7l-6.6 4.8C9.5 39.7 16.3 44 24 44z"/><path fill="#1976D2" d="M43.6 20H24v8h11.3c-.8 2.2-2.2 4-4.1 5.3l6.2 5.2C40.9 35.4 44 30.1 44 24c0-1.3-.1-2.7-.4-4z"/></svg>
          Continue with Google
        </button>

        <div className={styles.divRow}><div className={styles.divLine}/><span className={styles.divText}>or</span><div className={styles.divLine}/></div>

        {/* Phone OTP */}
        {step === "phone" && (
          <div>
            <label className={styles.label}>Mobile Number</label>
            <div className={styles.phoneRow}>
              <span className={styles.code}>+91</span>
              <input className={styles.input} type="tel" maxLength={10} placeholder="10-digit number"
                value={phone} onChange={e => setPhone(e.target.value.replace(/\D/g,"").slice(0,10))}
                onKeyDown={e => e.key === "Enter" && handleSendOTP()} autoFocus />
            </div>
            <button className={styles.btn} onClick={handleSendOTP} disabled={loading || phone.length < 10}>
              {loading ? "Sending..." : "Send OTP →"}
            </button>
          </div>
        )}

        {step === "otp" && (
          <div>
            <label className={styles.label}>Enter OTP sent to +91 {phone}</label>
            {devOtp && <p className={styles.devOtp}>Dev OTP: <strong>{devOtp}</strong></p>}
            <input className={styles.input} type="tel" maxLength={6} placeholder="6-digit OTP"
              value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g,"").slice(0,6))}
              onKeyDown={e => e.key === "Enter" && handleVerifyOTP()} autoFocus />
            <button className={styles.btn} onClick={handleVerifyOTP} disabled={loading || otp.length < 4}>
              {loading ? "Verifying..." : "Verify OTP →"}
            </button>
            <div className={styles.resendRow}>
              {countdown > 0
                ? <span className={styles.resendWait}>Resend in {countdown}s</span>
                : <button className={styles.resendBtn} onClick={() => { setOtp(""); setDevOtp(""); handleSendOTP(); }}>Resend OTP</button>
              }
              <button className={styles.changeBtn} onClick={() => { setStep("phone"); setOtp(""); }}>Change number</button>
            </div>
          </div>
        )}

        {step === "name" && (
          <div>
            <label className={styles.label}>Your Name</label>
            <input className={styles.input} placeholder="e.g. Rahul Sharma" value={name}
              onChange={e => setName(e.target.value)} autoFocus
              onKeyDown={e => e.key === "Enter" && handleCompleteName()} />
            <button className={styles.btn} onClick={handleCompleteName} disabled={loading || !name.trim()}>
              {loading ? "Setting up..." : "Continue →"}
            </button>
          </div>
        )}

        <p className={styles.terms}>By continuing you agree to our Terms &amp; Privacy Policy.</p>
      </div>
    </div>
  );
}
