require("dotenv").config();
const { notificationQueue, bookingQueue } = require("./config/redis");
const { notify, sendSMS } = require("./config/notify");

console.log("Worker started — listening for jobs...");

// ── Lead notifications ────────────────────────────────────
notificationQueue.process("lead-notification", async (job) => {
  const { listingName, ownerPhone, leadType, contactName } = job.data;
  await notify.newLead(ownerPhone, listingName, leadType, contactName);
});

// ── Listing approved ──────────────────────────────────────
notificationQueue.process("listing-approved", async (job) => {
  const { ownerPhone, listingName } = job.data;
  await notify.listingApproved(ownerPhone, listingName);
});

// ── Listing rejected ──────────────────────────────────────
notificationQueue.process("listing-rejected", async (job) => {
  const { ownerPhone, listingName, reason } = job.data;
  await notify.listingRejected(ownerPhone, listingName, reason);
});

// ── Review notification ───────────────────────────────────
notificationQueue.process("review-notification", async (job) => {
  const { ownerPhone, listingName, rating } = job.data;
  await notify.newReview(ownerPhone, listingName, rating);
});

// ── Booking jobs ──────────────────────────────────────────
bookingQueue.process("booking-created", async (job) => {
  const { ownerPhone, listingName, userName, date, time, userPhone } = job.data;
  await Promise.all([
    notify.bookingReceived(ownerPhone, listingName, userName, date, time),
    notify.bookingConfirmed(userPhone, listingName, date, time),
  ]);
});

bookingQueue.process("booking-confirmed", async (job) => {
  const { userPhone, listingName, date, time } = job.data;
  await notify.bookingConfirmed(userPhone, listingName, date, time);
});

bookingQueue.process("booking-rejected", async (job) => {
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
