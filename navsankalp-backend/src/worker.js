require("dotenv").config();
const { notificationQueue, bookingQueue } = require("./config/redis");
const { notify } = require("./config/notify");

// notify.* are no-ops — MSG91 is disabled.
// All email notifications are fired directly from controllers via mail.*
// This worker file is kept for future queue-based tasks.

console.log("Worker started — listening for jobs...");

// ── Lead notifications ────────────────────────────────────
notificationQueue.process("lead-notification", async (job) => {
  // email already sent by lead controller via mail.newLead
  const { listingName, ownerPhone, leadType, contactName } = job.data;
  await notify.newLead(ownerPhone, listingName, leadType, contactName);
});

// ── Listing approved ──────────────────────────────────────
notificationQueue.process("listing-approved", async (job) => {
  // email already sent by admin controller via mail.listingApproved
  const { ownerPhone, listingName } = job.data;
  await notify.listingApproved(ownerPhone, listingName);
});

// ── Listing rejected ──────────────────────────────────────
notificationQueue.process("listing-rejected", async (job) => {
  // email already sent by admin controller via mail.listingRejected
  const { ownerPhone, listingName, reason } = job.data;
  await notify.listingRejected(ownerPhone, listingName, reason);
});

// ── Review notification ───────────────────────────────────
notificationQueue.process("review-notification", async (job) => {
  // email already sent by review controller via mail.newReview
  const { ownerPhone, listingName, rating } = job.data;
  await notify.newReview(ownerPhone, listingName, rating);
});

// ── Booking jobs ──────────────────────────────────────────
bookingQueue.process("booking-created", async (job) => {
  // emails already sent by booking controller via mail.bookingReceived / mail.bookingConfirmed
  const { ownerPhone, listingName, userName, date, time, userPhone } = job.data;
  await Promise.all([
    notify.bookingReceived(ownerPhone, listingName, userName, date, time),
    notify.bookingConfirmed(userPhone, listingName, date, time),
  ]);
});

bookingQueue.process("booking-confirmed", async (job) => {
  // email already sent by booking controller via mail.bookingConfirmed
  const { userPhone, listingName, date, time } = job.data;
  await notify.bookingConfirmed(userPhone, listingName, date, time);
});

bookingQueue.process("booking-rejected", async (job) => {
  // email already sent by booking controller via mail.bookingRejected
  const { userPhone, listingName, reason } = job.data;
  await notify.bookingRejected(userPhone, listingName, reason);
});

// ── Error handler ─────────────────────────────────────────
notificationQueue.on("failed", (job, err) => {
  console.error(`[notification-queue] Job ${job.id} failed:`, err.message);
});
bookingQueue.on("failed", (job, err) => {
  console.error(`[booking-queue] Job ${job.id} failed:`, err.message);
});

notificationQueue.on("completed", (job) => {
  console.log(`[notification-queue] Job ${job.id} completed`);
});
bookingQueue.on("completed", (job) => {
  console.log(`[booking-queue] Job ${job.id} completed`);
});
