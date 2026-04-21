"use client";
import { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import api from "@/lib/api";
import toast from "react-hot-toast";
import Link from "next/link";
import styles from "./page.module.css";

const CATEGORIES = [
  { value: "general",  label: "General Query" },
  { value: "listing",  label: "Business Listing" },
  { value: "booking",  label: "Booking Issue" },
  { value: "payment",  label: "Payment Problem" },
  { value: "account",  label: "Account Issue" },
  { value: "review",   label: "Review / Rating" },
  { value: "other",    label: "Other" },
];

const STATUS_COLOR = {
  open:        { bg: "#FEF3C7", color: "#92400E", label: "Open" },
  in_progress: { bg: "#DBEAFE", color: "#1E40AF", label: "In Progress" },
  resolved:    { bg: "#D1FAE5", color: "#065F46", label: "Resolved" },
  closed:      { bg: "#F3F4F6", color: "#6B7280", label: "Closed" },
};

const PRIORITY_COLOR = {
  low:    { color: "#6B7280" },
  medium: { color: "#E8763A" },
  high:   { color: "#DC2626" },
};

export default function HelpPage() {
  const { user } = useAuth() || {};

  // Form state
  const [form, setForm]       = useState({ name: "", email: "", phone: "", category: "general", subject: "", message: "" });
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted]   = useState(null);  // { ticketId }

  // My tickets
  const [tickets, setTickets]     = useState([]);
  const [ticketsLoading, setTicketsLoading] = useState(false);
  const [openTicket, setOpenTicket]         = useState(null);  // full ticket for thread view
  const [replyText, setReplyText]           = useState("");
  const [replying, setReplying]             = useState(false);

  // Track by ID (guests)
  const [trackId, setTrackId]   = useState("");
  const [tracking, setTracking] = useState(false);
  const [tracked, setTracked]   = useState(null);

  const [activeTab, setActiveTab] = useState(user ? "my" : "new");

  // Pre-fill name/email from logged-in user
  useEffect(() => {
    if (user) {
      setForm(f => ({ ...f, name: user.name || "", email: user.email || "", phone: user.phone || "" }));
      setActiveTab("my");
      fetchMyTickets();
    }
  }, [user]);

  const fetchMyTickets = async () => {
    if (!user) return;
    setTicketsLoading(true);
    try {
      const data = await api.get("/tickets/mine");
      setTickets(data.tickets || []);
    } catch { toast.error("Could not load tickets."); }
    finally { setTicketsLoading(false); }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.subject.trim() || !form.message.trim()) {
      toast.error("Name, subject and message are required."); return;
    }
    setSubmitting(true);
    try {
      const data = await api.post("/tickets", form);
      setSubmitted({ ticketId: data.ticket.ticketId });
      setForm({ name: user?.name || "", email: user?.email || "", phone: user?.phone || "", category: "general", subject: "", message: "" });
      toast.success("Complaint submitted!");
      if (user) fetchMyTickets();
    } catch (err) {
      toast.error(err.message || "Failed to submit. Try again.");
    } finally { setSubmitting(false); }
  };

  const openThread = async (ticketId) => {
    try {
      const data = await api.get(`/tickets/${ticketId}`);
      setOpenTicket(data.ticket);
      setReplyText("");
    } catch { toast.error("Could not open ticket."); }
  };

  const handleReply = async () => {
    if (!replyText.trim()) return;
    setReplying(true);
    try {
      const data = await api.post(`/tickets/${openTicket.ticketId}/reply`, { text: replyText });
      setOpenTicket(data.ticket);
      setReplyText("");
      fetchMyTickets();
    } catch { toast.error("Failed to send reply."); }
    finally { setReplying(false); }
  };

  const handleTrack = async () => {
    if (!trackId.trim()) return;
    setTracking(true);
    setTracked(null);
    try {
      const data = await api.get(`/tickets/${trackId.trim().toUpperCase()}`);
      setTracked(data.ticket);
    } catch { toast.error("Ticket not found. Check the ID and make sure you're logged in."); }
    finally { setTracking(false); }
  };

  const statusBadge = (s) => {
    const st = STATUS_COLOR[s] || STATUS_COLOR.open;
    return <span style={{ background: st.bg, color: st.color, fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 20 }}>{st.label}</span>;
  };

  // ── Thread modal ──────────────────────────────────────────
  if (openTicket) return (
    <div className={styles.page}>
      <div className={styles.threadWrap}>
        <button className={styles.backBtn} onClick={() => setOpenTicket(null)}>← Back to my tickets</button>
        <div className={styles.threadHeader}>
          <div>
            <span className={styles.threadId}>{openTicket.ticketId}</span>
            <h2 className={styles.threadSubject}>{openTicket.subject}</h2>
            <div className={styles.threadMeta}>
              {statusBadge(openTicket.status)}
              <span style={{ color: PRIORITY_COLOR[openTicket.priority]?.color, fontSize: 11, fontWeight: 700 }}>
                {openTicket.priority?.toUpperCase()} PRIORITY
              </span>
              <span style={{ fontSize: 11, color: "#6B7280" }}>
                {CATEGORIES.find(c => c.value === openTicket.category)?.label}
              </span>
            </div>
          </div>
        </div>

        {/* Original message */}
        <div className={styles.msgBubble} data-by="user">
          <div className={styles.msgMeta}>
            <strong>{openTicket.name}</strong>
            <span>{new Date(openTicket.createdAt).toLocaleString("en-IN", { day:"numeric", month:"short", year:"numeric", hour:"2-digit", minute:"2-digit" })}</span>
          </div>
          <p className={styles.msgText}>{openTicket.message}</p>
        </div>

        {/* Reply thread */}
        {openTicket.replies.map((r, i) => (
          <div key={i} className={styles.msgBubble} data-by={r.by}>
            <div className={styles.msgMeta}>
              <strong>{r.by === "admin" ? "Support Team" : r.name}</strong>
              {r.by === "admin" && <span className={styles.adminTag}>Admin</span>}
              <span>{new Date(r.at).toLocaleString("en-IN", { day:"numeric", month:"short", hour:"2-digit", minute:"2-digit" })}</span>
            </div>
            <p className={styles.msgText}>{r.text}</p>
          </div>
        ))}

        {/* Reply box — only if not closed */}
        {openTicket.status !== "closed" && (
          <div className={styles.replyBox}>
            <textarea
              className={styles.replyInput}
              rows={3}
              placeholder="Add a reply or more details…"
              value={replyText}
              onChange={e => setReplyText(e.target.value)}
            />
            <div style={{ display:"flex", justifyContent:"flex-end", marginTop:8 }}>
              <button className={styles.replyBtn} onClick={handleReply} disabled={replying || !replyText.trim()}>
                {replying ? "Sending…" : "Send Reply"}
              </button>
            </div>
          </div>
        )}
        {openTicket.status === "closed" && (
          <p className={styles.closedNote}>This ticket is closed. Raise a new complaint if you need further help.</p>
        )}
      </div>
    </div>
  );

  return (
    <div className={styles.page}>
      <div className={styles.hero}>
        <h1 className={styles.heroTitle}>Help & Support</h1>
        <p className={styles.heroSub}>Raise a complaint, track your existing tickets, or search for answers.</p>
      </div>

      <div className={styles.wrap}>
        {/* Tabs */}
        <div className={styles.tabs}>
          <button className={`${styles.tab} ${activeTab === "new" ? styles.tabActive : ""}`} onClick={() => setActiveTab("new")}>
            📝 New Complaint
          </button>
          {user && (
            <button className={`${styles.tab} ${activeTab === "my" ? styles.tabActive : ""}`} onClick={() => { setActiveTab("my"); fetchMyTickets(); }}>
              📋 My Tickets {tickets.length > 0 && <span className={styles.badge}>{tickets.length}</span>}
            </button>
          )}
          <button className={`${styles.tab} ${activeTab === "track" ? styles.tabActive : ""}`} onClick={() => setActiveTab("track")}>
            🔍 Track Ticket
          </button>
        </div>

        {/* ── NEW COMPLAINT ── */}
        {activeTab === "new" && (
          <div className={styles.card}>
            {submitted ? (
              <div className={styles.successBox}>
                <div className={styles.successIcon}>✅</div>
                <h3>Complaint Submitted!</h3>
                <p>Your ticket ID is</p>
                <div className={styles.ticketIdBox}>{submitted.ticketId}</div>
                <p style={{ fontSize:13, color:"#6B7280" }}>Save this ID to track your complaint. Our team will respond within 24 hours.</p>
                <div style={{ display:"flex", gap:10, justifyContent:"center", marginTop:16 }}>
                  <button className={styles.btnOutline} onClick={() => { setSubmitted(null); }}>Raise Another</button>
                  {user && <button className={styles.btnPrimary} onClick={() => setActiveTab("my")}>View My Tickets</button>}
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className={styles.form}>
                <h2 className={styles.formTitle}>Raise a Complaint</h2>
                <p className={styles.formSub}>Fill in the details below. We'll get back to you within 24 hours.</p>

                <div className={styles.row2}>
                  <div className={styles.field}>
                    <label>Your Name *</label>
                    <input placeholder="Rahul Sharma" value={form.name} onChange={e => setForm(f => ({...f, name: e.target.value}))} required />
                  </div>
                  <div className={styles.field}>
                    <label>Phone Number</label>
                    <input type="tel" placeholder="10-digit mobile" value={form.phone}
                      onChange={e => setForm(f => ({...f, phone: e.target.value.replace(/\D/g,"").slice(0,10)}))} />
                  </div>
                </div>

                <div className={styles.field}>
                  <label>Email Address</label>
                  <input type="email" placeholder="you@example.com" value={form.email} onChange={e => setForm(f => ({...f, email: e.target.value}))} />
                </div>

                <div className={styles.row2}>
                  <div className={styles.field}>
                    <label>Category *</label>
                    <select value={form.category} onChange={e => setForm(f => ({...f, category: e.target.value}))}>
                      {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                    </select>
                  </div>
                  <div className={styles.field}>
                    <label>Subject *</label>
                    <input placeholder="Brief subject of your issue" value={form.subject} onChange={e => setForm(f => ({...f, subject: e.target.value}))} required />
                  </div>
                </div>

                <div className={styles.field}>
                  <label>Describe Your Issue *</label>
                  <textarea rows={5} placeholder="Please describe your issue in detail — include business name, date, order ID, or any other relevant info…"
                    value={form.message} onChange={e => setForm(f => ({...f, message: e.target.value}))} required />
                </div>

                <button type="submit" className={styles.btnPrimary} disabled={submitting}>
                  {submitting ? "Submitting…" : "Submit Complaint →"}
                </button>
              </form>
            )}
          </div>
        )}

        {/* ── MY TICKETS ── */}
        {activeTab === "my" && user && (
          <div className={styles.card}>
            <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:20 }}>
              <h2 className={styles.formTitle}>My Tickets</h2>
              <button className={styles.btnOutline} onClick={() => setActiveTab("new")}>+ New Complaint</button>
            </div>
            {ticketsLoading ? (
              <div className={styles.loading}>Loading tickets…</div>
            ) : tickets.length === 0 ? (
              <div className={styles.emptyState}>
                <div style={{ fontSize:48 }}>📋</div>
                <p>No complaints raised yet.</p>
                <button className={styles.btnPrimary} onClick={() => setActiveTab("new")}>Raise a Complaint</button>
              </div>
            ) : (
              <div className={styles.ticketList}>
                {tickets.map(t => (
                  <div key={t._id} className={styles.ticketRow} onClick={() => openThread(t.ticketId)}>
                    <div className={styles.ticketLeft}>
                      <span className={styles.ticketRowId}>{t.ticketId}</span>
                      <span className={styles.ticketRowSubject}>{t.subject}</span>
                      <span className={styles.ticketRowCat}>{CATEGORIES.find(c => c.value === t.category)?.label}</span>
                    </div>
                    <div className={styles.ticketRight}>
                      {statusBadge(t.status)}
                      <span className={styles.ticketRowDate}>
                        {new Date(t.lastActivityAt).toLocaleDateString("en-IN", { day:"numeric", month:"short", year:"numeric" })}
                      </span>
                      {t.replies?.length > 0 && (
                        <span className={styles.replyCount}>💬 {t.replies.length}</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── TRACK TICKET ── */}
        {activeTab === "track" && (
          <div className={styles.card}>
            <h2 className={styles.formTitle}>Track Your Ticket</h2>
            <p className={styles.formSub}>Enter your ticket ID (e.g. NS-20240415-0001) to check its status.</p>
            <div className={styles.trackRow}>
              <input
                className={styles.trackInput}
                placeholder="NS-YYYYMMDD-0001"
                value={trackId}
                onChange={e => setTrackId(e.target.value.toUpperCase())}
                onKeyDown={e => e.key === "Enter" && handleTrack()}
              />
              <button className={styles.btnPrimary} onClick={handleTrack} disabled={tracking || !trackId.trim()}>
                {tracking ? "Searching…" : "Track"}
              </button>
            </div>

            {tracked && (
              <div className={styles.trackedCard}>
                <div className={styles.trackedHeader}>
                  <div>
                    <span className={styles.threadId}>{tracked.ticketId}</span>
                    <h3 className={styles.trackedSubject}>{tracked.subject}</h3>
                  </div>
                  {statusBadge(tracked.status)}
                </div>
                <div className={styles.trackedMeta}>
                  <span>Category: <strong>{CATEGORIES.find(c => c.value === tracked.category)?.label}</strong></span>
                  <span>Raised: <strong>{new Date(tracked.createdAt).toLocaleDateString("en-IN", { day:"numeric", month:"short", year:"numeric" })}</strong></span>
                  <span>Last update: <strong>{new Date(tracked.lastActivityAt).toLocaleDateString("en-IN", { day:"numeric", month:"short", year:"numeric" })}</strong></span>
                  <span>Replies: <strong>{tracked.replies?.length || 0}</strong></span>
                </div>
                <p className={styles.trackedMsg}>{tracked.message}</p>
                {tracked.replies?.length > 0 && (
                  <div className={styles.latestReply}>
                    <span className={styles.latestReplyLabel}>Latest reply from {tracked.replies.at(-1).by === "admin" ? "Support Team" : "You"}:</span>
                    <p>{tracked.replies.at(-1).text}</p>
                  </div>
                )}
                {user && (
                  <button className={styles.btnOutline} style={{ marginTop:12 }} onClick={() => openThread(tracked.ticketId)}>
                    Open Full Thread →
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* FAQ */}
        <div className={styles.faqSection}>
          <h3 className={styles.faqTitle}>Common Questions</h3>
          <div className={styles.faqGrid}>
            {[
              { q: "How long does it take to resolve?", a: "Most tickets are resolved within 24–48 hours." },
              { q: "Can I attach a screenshot?", a: "Please describe the issue in detail and our support team will assist you." },
              { q: "Can I update my complaint?", a: "Yes — open the ticket thread and add a reply with more details." },
              { q: "Who can see my complaint?", a: "Only you and our support team can see the details of your ticket." },
            ].map((f, i) => (
              <div key={i} className={styles.faqCard}>
                <p className={styles.faqQ}>Q: {f.q}</p>
                <p className={styles.faqA}>{f.a}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
