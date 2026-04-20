"use client";
import { useEffect } from "react";

export default function AdminError({ error, reset }) {
  useEffect(() => { console.error("[Admin error]", error) }, [error]);
  return (
    <div style={{ padding: "48px 24px", textAlign: "center" }}>
      <div style={{ fontSize: 40, marginBottom: 12 }}>⚠️</div>
      <h2 style={{ fontSize: 18, fontWeight: 800, color: "#1B3A6B", marginBottom: 8 }}>Admin panel error</h2>
      <p style={{ fontSize: 13, color: "#64748b", marginBottom: 20 }}>{error?.message || "Something went wrong."}</p>
      <button
        onClick={reset}
        style={{ background: "#1B3A6B", color: "white", border: "none", padding: "10px 24px", borderRadius: 8, fontSize: 13, fontWeight: 700, cursor: "pointer" }}
      >
        Retry
      </button>
    </div>
  );
}
