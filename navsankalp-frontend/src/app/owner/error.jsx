"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function OwnerError({ error, reset }) {
  useEffect(() => { console.error("[Owner error]", error) }, [error]);
  const router = useRouter();
  return (
    <div style={{ padding: "48px 24px", textAlign: "center" }}>
      <div style={{ fontSize: 40, marginBottom: 12 }}>⚠️</div>
      <h2 style={{ fontSize: 18, fontWeight: 800, color: "#1B3A6B", marginBottom: 8 }}>Something went wrong</h2>
      <p style={{ fontSize: 13, color: "#64748b", marginBottom: 20 }}>{error?.message || "An error occurred in the owner dashboard."}</p>
      <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
        <button
          onClick={reset}
          style={{ background: "#1B3A6B", color: "white", border: "none", padding: "10px 24px", borderRadius: 8, fontSize: 13, fontWeight: 700, cursor: "pointer" }}
        >
          Retry
        </button>
        <button
          onClick={() => router.push("/owner/dashboard")}
          style={{ background: "white", color: "#E8763A", border: "2px solid #E8763A", padding: "10px 24px", borderRadius: 8, fontSize: 13, fontWeight: 700, cursor: "pointer" }}
        >
          Dashboard
        </button>
      </div>
    </div>
  );
}
