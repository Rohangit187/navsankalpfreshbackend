"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import toast from "react-hot-toast";
import styles from "./page.module.css";

export default function ProfilePage() {
  const { user, logout, isOwner, isAdmin } = useAuth() || {};
  const router = useRouter();

  useEffect(() => {
    if (user === null) router.replace("/login?redirect=/profile");
  }, [user, router]);

  if (!user) return null;

  const initial = user.name?.charAt(0).toUpperCase() || "?";

  const handleLogout = async () => {
    await logout();
    toast.success("Logged out");
    router.push("/");
  };

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        {/* Avatar + name */}
        <div className={styles.header}>
          <div className={styles.avatar}>{initial}</div>
          <h1 className={styles.name}>{user.name || "User"}</h1>
          {isAdmin && <span className={styles.roleBadge} style={{ background: "#1B3A6B" }}>🛡 Admin</span>}
          {isOwner && !isAdmin && <span className={styles.roleBadge}>📊 Business Owner</span>}
          {!isOwner && !isAdmin && <span className={styles.roleBadge} style={{ background: "#6b7280" }}>👤 Member</span>}
        </div>

        {/* Details */}
        <div className={styles.section}>
          <div className={styles.sectionTitle}>Account Details</div>
          <div className={styles.detailRow}>
            <span className={styles.detailIcon}>👤</span>
            <div>
              <div className={styles.detailLabel}>Full Name</div>
              <div className={styles.detailValue}>{user.name || "—"}</div>
            </div>
          </div>
          {user.email && (
            <div className={styles.detailRow}>
              <span className={styles.detailIcon}>✉️</span>
              <div>
                <div className={styles.detailLabel}>Email</div>
                <div className={styles.detailValue}>{user.email}</div>
              </div>
            </div>
          )}
          {user.phone && (
            <div className={styles.detailRow}>
              <span className={styles.detailIcon}>📱</span>
              <div>
                <div className={styles.detailLabel}>Mobile</div>
                <div className={styles.detailValue}>+91 {user.phone}</div>
              </div>
            </div>
          )}
        </div>

        {/* Quick links */}
        <div className={styles.section}>
          <div className={styles.sectionTitle}>My Activity</div>
          <Link href="/my-bookings" className={styles.linkRow}>
            <span>📋</span> My Bookings
            <span className={styles.chevron}>›</span>
          </Link>
          <Link href="/my-bookings?tab=saved" className={styles.linkRow}>
            <span>🔖</span> Saved Businesses
            <span className={styles.chevron}>›</span>
          </Link>
          {isAdmin && (
            <Link href="/admin" className={styles.linkRow} style={{ color: "#1B3A6B" }}>
              <span>🛡</span> Admin Panel
              <span className={styles.chevron}>›</span>
            </Link>
          )}
          {isOwner && (
            <Link href="/owner/dashboard" className={styles.linkRow}>
              <span>📊</span> Owner Dashboard
              <span className={styles.chevron}>›</span>
            </Link>
          )}
          {!isOwner && !isAdmin && (
            <Link href="/list-your-business" className={styles.linkRow} style={{ color: "var(--orange)" }}>
              <span>💎</span> List Your Business
              <span className={styles.chevron}>›</span>
            </Link>
          )}
        </div>

        <button className={styles.logoutBtn} onClick={handleLogout}>
          🚪 Logout
        </button>
      </div>
    </div>
  );
}
