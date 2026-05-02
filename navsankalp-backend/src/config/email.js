/**
 * email.js — send transactional emails via nodemailer.
 *
 * Usage:
 *   const { mail } = require('./email')
 *   await mail.welcome({ to: 'user@example.com', name: 'Rahul' })
 *
 * To switch providers: update SMTP_* in .env — nothing else changes.
 */
const transporter = require("./mailer");
const templates = require("./emailTemplates");

// ── Core send wrapper ─────────────────────────────────────
const sendEmail = async ({ to, subject, html }) => {
  if (!to) return;
  // Lazily build FROM so it always uses the current env (not a stale module-load snapshot)
  const from = `"${process.env.APP_NAME || "Navsankalp"}" <${process.env.SMTP_FROM || "noreply@navsankalp.com"}>`;
  // If no SMTP credentials configured → just log (never throws)
  if (
    !process.env.SMTP_USER ||
    process.env.SMTP_USER === "your_mailtrap_user"
  ) {
    console.log(`[EMAIL-MOCK] To: ${to} | Subject: ${subject}`);
    return;
  }
  console.log(
    `[Email] Sending → ${to} | from: ${from} | host: ${process.env.SMTP_HOST}:${process.env.SMTP_PORT}`,
  );
  try {
    const info = await transporter.sendMail({ from, to, subject, html });
    console.log(`[Email] ✅ Sent → ${to} | ${subject} | ID: ${info.messageId}`);
  } catch (err) {
    console.error(`[Email] ❌ FAILED → ${to} | ${err.message}`);
    console.error(
      `[Email] SMTP config: host=${process.env.SMTP_HOST} port=${process.env.SMTP_PORT} user=${process.env.SMTP_USER}`,
    );
  }
};

// ── Pre-built senders — one per event ────────────────────
const mail = {
  /** New user signed up */
  welcome: ({ to, name }) => {
    const { subject, html } = templates.welcome({ name });
    return sendEmail({ to, subject, html });
  },

  /** Login notification (fire-and-forget, skip if no email) */
  loginNotification: ({ to, name, time, ip }) => {
    if (!to) return;
    const { subject, html } = templates.loginNotification({ name, time, ip });
    return sendEmail({ to, subject, html });
  },

  /** OTP code via email — login / signup */
  otpEmail: ({ to, name, otp }) => {
    const { subject, html } = templates.otpEmail({ name, otp });
    return sendEmail({ to, subject, html });
  },

  /** OTP code via email — add / verify phone number */
  addPhoneOtp: ({ to, name, otp, phone }) => {
    const { subject, html } = templates.addPhoneOtp({ name, otp, phone });
    return sendEmail({ to, subject, html });
  },

  /** Booking request → business owner */
  bookingReceived: ({
    to,
    ownerName,
    listingName,
    customerName,
    customerPhone,
    date,
    time,
    notes,
  }) => {
    if (!to) return;
    const { subject, html } = templates.bookingReceived({
      ownerName,
      listingName,
      customerName,
      customerPhone,
      date,
      time,
      notes,
    });
    return sendEmail({ to, subject, html });
  },

  /** Booking confirmed → customer */
  bookingConfirmed: ({
    to,
    customerName,
    listingName,
    date,
    time,
    address,
  }) => {
    if (!to) return;
    const { subject, html } = templates.bookingConfirmed({
      customerName,
      listingName,
      date,
      time,
      address,
    });
    return sendEmail({ to, subject, html });
  },

  /** Booking rejected → customer */
  bookingRejected: ({ to, customerName, listingName, date, time, reason }) => {
    if (!to) return;
    const { subject, html } = templates.bookingRejected({
      customerName,
      listingName,
      date,
      time,
      reason,
    });
    return sendEmail({ to, subject, html });
  },

  /** Booking cancelled by user → owner */
  bookingCancelled: ({
    to,
    ownerName,
    listingName,
    customerName,
    date,
    time,
  }) => {
    if (!to) return;
    const { subject, html } = templates.bookingCancelled({
      ownerName,
      listingName,
      customerName,
      date,
      time,
    });
    return sendEmail({ to, subject, html });
  },

  /** Listing approved → owner */
  listingApproved: ({ to, ownerName, listingName, listingId }) => {
    if (!to) return;
    const { subject, html } = templates.listingApproved({
      ownerName,
      listingName,
      listingId,
    });
    return sendEmail({ to, subject, html });
  },

  /** Listing rejected → owner */
  listingRejected: ({ to, ownerName, listingName, reason }) => {
    if (!to) return;
    const { subject, html } = templates.listingRejected({
      ownerName,
      listingName,
      reason,
    });
    return sendEmail({ to, subject, html });
  },

  /** New lead enquiry → owner */
  newLead: ({
    to,
    ownerName,
    listingName,
    leadType,
    contactName,
    contactPhone,
    message,
  }) => {
    if (!to) return;
    const { subject, html } = templates.newLead({
      ownerName,
      listingName,
      leadType,
      contactName,
      contactPhone,
      message,
    });
    return sendEmail({ to, subject, html });
  },

  /** New review → owner */
  newReview: ({
    to,
    ownerName,
    listingName,
    reviewerName,
    rating,
    comment,
    listingId,
  }) => {
    if (!to) return;
    const { subject, html } = templates.newReview({
      ownerName,
      listingName,
      reviewerName,
      rating,
      comment,
      listingId,
    });
    return sendEmail({ to, subject, html });
  },

  /** Password reset link */
  passwordReset: ({ to, name, resetUrl }) => {
    const { subject, html } = templates.passwordReset({ name, resetUrl });
    return sendEmail({ to, subject, html });
  },

  /** Booking request received (pending) — to customer */
  bookingPending: ({ to, customerName, listingName, date, time }) => {
    if (!to) return;
    const { subject, html } = templates.bookingPending({
      customerName,
      listingName,
      date,
      time,
    });
    return sendEmail({ to, subject, html });
  },

  /** Booking cancelled — confirmation to the customer who cancelled */
  bookingCancelledUser: ({ to, customerName, listingName, date, time }) => {
    if (!to) return;
    const { subject, html } = templates.bookingCancelledUser({
      customerName,
      listingName,
      date,
      time,
    });
    return sendEmail({ to, subject, html });
  },

  /** New support ticket → admin */
  ticketCreated: ({
    ticketId,
    name,
    email,
    category,
    subject: ticketSubject,
    message,
  }) => {
    const adminEmail = process.env.ADMIN_EMAIL;
    if (!adminEmail) return Promise.resolve();
    const { subject, html } = templates.ticketCreated({
      ticketId,
      name,
      email,
      category,
      subject: ticketSubject,
      message,
    });
    return sendEmail({ to: adminEmail, subject, html });
  },

  /** Admin replied to ticket → user */
  ticketAdminReply: ({ to, name, ticketId, ticketSubject, replyText }) => {
    if (!to) return;
    const { subject, html } = templates.ticketAdminReply({
      name,
      ticketId,
      ticketSubject,
      replyText,
    });
    return sendEmail({ to, subject, html });
  },

  /** User replied to ticket → admin */
  ticketUserReply: ({ ticketId, ticketSubject, userName, replyText }) => {
    const adminEmail = process.env.ADMIN_EMAIL;
    if (!adminEmail) return Promise.resolve();
    const { subject, html } = templates.ticketUserReply({
      ticketId,
      ticketSubject,
      userName,
      replyText,
    });
    return sendEmail({ to: adminEmail, subject, html });
  },

  /** Listing submitted for first review — to owner */
  listingSubmitted: ({ to, ownerName, listingName }) => {
    if (!to) return;
    const { subject, html } = templates.listingSubmitted({
      ownerName,
      listingName,
    });
    return sendEmail({ to, subject, html });
  },

  /** Owner's edit/changes rejected — to owner */
  listingEditRejected: ({ to, ownerName, listingName, reason }) => {
    if (!to) return;
    const { subject, html } = templates.listingEditRejected({
      ownerName,
      listingName,
      reason,
    });
    return sendEmail({ to, subject, html });
  },

  /** Booking reminder — to user, day before appointment */
  bookingReminderUser: ({
    to,
    customerName,
    listingName,
    date,
    time,
    address,
  }) => {
    if (!to) return;
    const { subject, html } = templates.bookingReminderUser({
      customerName,
      listingName,
      date,
      time,
      address,
    });
    return sendEmail({ to, subject, html });
  },

  /** Nightly digest — to owner, tomorrow's confirmed bookings */
  ownerBookingDigest: ({ to, ownerName, bookings }) => {
    if (!to || !bookings?.length) return;
    const { subject, html } = templates.ownerBookingDigest({
      ownerName,
      bookings,
    });
    return sendEmail({ to, subject, html });
  },

  /** Admin alert: new paid listing awaiting approval */
  newListingPaid: ({
    listingName,
    ownerName,
    ownerPhone,
    planName,
    amount,
    adminUrl,
  }) => {
    const adminEmail = process.env.ADMIN_EMAIL;
    if (!adminEmail) return Promise.resolve();
    const { subject, html } = templates.newListingPaid({
      listingName,
      ownerName,
      ownerPhone,
      planName,
      amount,
      adminUrl,
    });
    return sendEmail({ to: adminEmail, subject, html });
  },
};

module.exports = { sendEmail, mail };
