"use client";
import { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import api from "@/lib/api";
import styles from "./page.module.css";

function ResetPasswordForm() {
  const params   = useSearchParams();
  const router   = useRouter();
  const token    = params.get("token") || "";

  const [password,  setPassword]  = useState("");
  const [confirm,   setConfirm]   = useState("");
  const [showPw,    setShowPw]    = useState(false);
  const [loading,   setLoading]   = useState(false);
  const [error,     setError]     = useState("");
  const [done,      setDone]      = useState(false);
  const [countdown, setCountdown] = useState(5);

  // Auto-redirect after success
  useEffect(() => {
    if (!done) return;
    if (countdown <= 0) { router.push("/login"); return; }
    const t = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [done, countdown, router]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (password.length < 6) { setError("Password must be at least 6 characters"); return; }
    if (password !== confirm) { setError("Passwords do not match"); return; }
    setLoading(true);
    try {
      await api.post("/auth/reset-password", { token, password });
      setDone(true);
    } catch (err) {
      setError(err?.response?.data?.error || err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  // No token in URL
  if (!token) {
    return (
      <div className={styles.card}>
        <div className={styles.header}>
          <div className={styles.iconWrap}>🔗</div>
          <h1 className={styles.title}>Invalid Link</h1>
          <p className={styles.sub}>This reset link is missing or malformed.</p>
        </div>
        <div className={styles.body}>
          <Link href="/login" className={styles.btnPrimary}>← Back to Login</Link>
        </div>
      </div>
    );
  }

  // Success state
  if (done) {
    return (
      <div className={styles.card}>
        <div className={styles.headerSuccess}>
          <div className={styles.iconWrap}>✅</div>
          <h1 className={styles.title}>Password Reset!</h1>
          <p className={styles.sub}>Your password has been updated successfully.</p>
        </div>
        <div className={styles.body}>
          <div className={styles.successNote}>
            Redirecting to login in <strong>{countdown}s</strong>…
          </div>
          <Link href="/login" className={styles.btnPrimary}>Login Now →</Link>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <div className={styles.iconWrap}>🔒</div>
        <h1 className={styles.title}>Set New Password</h1>
        <p className={styles.sub}>Choose a strong password for your account</p>
      </div>

      <div className={styles.body}>
        <form onSubmit={handleSubmit}>
          <div className={styles.fg}>
            <label className={styles.label}>New Password</label>
            <div className={styles.pwWrap}>
              <input
                className={styles.input}
                type={showPw ? "text" : "password"}
                placeholder="Minimum 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="new-password"
                required
              />
              <button
                type="button"
                className={styles.eyeBtn}
                onClick={() => setShowPw((v) => !v)}
                tabIndex={-1}
              >
                {showPw ? "🙈" : "👁️"}
              </button>
            </div>
            {/* Strength bar */}
            {password.length > 0 && (
              <div className={styles.strengthBar}>
                <div
                  className={styles.strengthFill}
                  style={{
                    width: password.length >= 10 ? "100%" : password.length >= 6 ? "60%" : "30%",
                    background: password.length >= 10 ? "#16a34a" : password.length >= 6 ? "#f59e0b" : "#dc2626",
                  }}
                />
              </div>
            )}
          </div>

          <div className={styles.fg}>
            <label className={styles.label}>Confirm Password</label>
            <input
              className={`${styles.input} ${confirm && confirm !== password ? styles.inputError : ""}`}
              type={showPw ? "text" : "password"}
              placeholder="Re-enter password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="new-password"
              required
            />
            {confirm && confirm !== password && (
              <p className={styles.matchError}>Passwords do not match</p>
            )}
          </div>

          {error && <div className={styles.errorBox}>{error}</div>}

          <button
            className={styles.btnPrimary}
            type="submit"
            disabled={loading || !password || !confirm}
          >
            {loading ? "Updating…" : "Reset Password →"}
          </button>
        </form>

        <div className={styles.footer}>
          <Link href="/login" className={styles.backLink}>← Back to Login</Link>
        </div>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className={styles.page}>
      <Suspense fallback={<div className={styles.card}><div className={styles.body}>Loading…</div></div>}>
        <ResetPasswordForm />
      </Suspense>
    </div>
  );
}
