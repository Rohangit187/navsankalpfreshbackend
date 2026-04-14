/**
 * Email HTML templates — all pure functions, no side-effects.
 * Brand colours: Navy #1B3A6B · Orange #E8763A · Green #16a34a
 */

const APP_NAME = process.env.APP_NAME || "Nav Sankalp";
const APP_URL = process.env.FRONTEND_URL || "http://localhost:3000";
const YEAR = new Date().getFullYear();

// ── Shared layout wrapper ──────────────────────────────────
const wrap = (title, bodyHtml) => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${title}</title>
</head>
<body style="margin:0;padding:0;background:#f4f6fb;font-family:'Segoe UI',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f6fb;padding:32px 0;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(27,58,107,0.08);">

        <!-- Header -->
        <tr>
          <td style="background:#1B3A6B;padding:24px 32px;text-align:center;">
            <span style="font-size:22px;font-weight:800;color:#fff;letter-spacing:-0.5px;">
              Nav <span style="color:#E8763A;">Sankalp</span>
            </span>
          </td>
        </tr>

        <!-- Body -->
        <tr><td style="padding:32px 32px 24px;">
          ${bodyHtml}
        </td></tr>

        <!-- Footer -->
        <tr>
          <td style="background:#f8fafc;border-top:1px solid #e5e7eb;padding:18px 32px;text-align:center;">
            <p style="margin:0;font-size:11px;color:#9ca3af;">
              © ${YEAR} ${APP_NAME} · <a href="${APP_URL}" style="color:#E8763A;text-decoration:none;">Visit Site</a>
              · <a href="${APP_URL}/contact" style="color:#9ca3af;text-decoration:none;">Support</a>
            </p>
            <p style="margin:6px 0 0;font-size:10px;color:#d1d5db;">
              You are receiving this because you have an account on ${APP_NAME}.
            </p>
          </td>
        </tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;

// ── Helper snippets ────────────────────────────────────────
const btn = (text, url, color = "#E8763A") =>
  `<a href="${url}" style="display:inline-block;background:${color};color:#fff;font-size:13px;font-weight:700;padding:12px 28px;border-radius:9px;text-decoration:none;margin-top:18px;">${text}</a>`;

const infoRow = (label, value) =>
  `<tr>
    <td style="padding:7px 12px;font-size:12px;color:#6b7280;font-weight:600;width:140px;">${label}</td>
    <td style="padding:7px 12px;font-size:13px;color:#1B3A6B;font-weight:700;">${value}</td>
  </tr>`;

const infoTable = (rows) =>
  `<table cellpadding="0" cellspacing="0" style="background:#f8fafc;border:1px solid #e5e7eb;border-radius:10px;width:100%;margin-top:16px;">${rows}</table>`;

const heading = (text) =>
  `<h1 style="margin:0 0 6px;font-size:20px;font-weight:800;color:#1B3A6B;">${text}</h1>`;

const sub = (text) =>
  `<p style="margin:0 0 18px;font-size:13px;color:#6b7280;">${text}</p>`;

// ── 1. Welcome (new user signup) ──────────────────────────
const welcome = ({ name }) => ({
  subject: `Welcome to ${APP_NAME}! 🎉`,
  html: wrap(
    `Welcome to ${APP_NAME}`,
    `
    ${heading(`Hi ${name}, welcome aboard! 👋`)}
    ${sub(`You've successfully joined ${APP_NAME} — your local business discovery platform.`)}
    <p style="font-size:13px;color:#374151;line-height:1.7;margin:0 0 10px;">
      Here's what you can do:
    </p>
    <ul style="font-size:13px;color:#374151;line-height:2;padding-left:20px;margin:0 0 18px;">
      <li>🔍 Search &amp; discover local businesses near you</li>
      <li>📅 Book appointments online</li>
      <li>⭐ Leave reviews for businesses you've visited</li>
      <li>🔖 Save your favourite businesses</li>
      <li>🏪 List your own business for free</li>
    </ul>
    ${btn("Explore Businesses", APP_URL)}
  `,
  ),
});

// ── 2. Login notification ─────────────────────────────────
const loginNotification = ({ name, time, ip }) => ({
  subject: `New login to your ${APP_NAME} account`,
  html: wrap(
    "Login Notification",
    `
    ${heading("New sign-in detected")}
    ${sub(`Hi ${name}, a new login was recorded for your account.`)}
    ${infoTable(`
      ${infoRow("Time", time)}
      ${infoRow("IP Address", ip || "Unknown")}
    `)}
    <p style="font-size:12px;color:#6b7280;margin-top:16px;line-height:1.6;">
      If this was you, no action needed. If you didn't sign in, please contact support immediately.
    </p>
    ${btn("Secure My Account", `${APP_URL}/contact`, "#1B3A6B")}
  `,
  ),
});

// ── 3. Booking request received — to business owner ───────
const bookingReceived = ({
  ownerName,
  listingName,
  customerName,
  customerPhone,
  date,
  time,
  notes,
}) => ({
  subject: `📅 New booking request — ${listingName}`,
  html: wrap(
    "New Booking Request",
    `
    ${heading("New Booking Request!")}
    ${sub(`Hi ${ownerName}, you have a new appointment request for <strong>${listingName}</strong>.`)}
    ${infoTable(`
      ${infoRow("Customer", customerName)}
      ${infoRow("Phone", customerPhone)}
      ${infoRow("Date", date)}
      ${infoRow("Time", time)}
      ${notes ? infoRow("Notes", notes) : ""}
    `)}
    <p style="font-size:12px;color:#6b7280;margin-top:16px;">
      Please confirm or reject from your owner dashboard.
    </p>
    ${btn("Open Dashboard", `${APP_URL}/owner/dashboard`)}
  `,
  ),
});

// ── 4. Booking confirmed — to customer ────────────────────
const bookingConfirmed = ({
  customerName,
  listingName,
  date,
  time,
  address,
}) => ({
  subject: `✅ Booking confirmed — ${listingName}`,
  html: wrap(
    "Booking Confirmed",
    `
    ${heading("Your booking is confirmed! ✅")}
    ${sub(`Hi ${customerName}, great news — your appointment has been confirmed.`)}
    ${infoTable(`
      ${infoRow("Business", listingName)}
      ${infoRow("Date", date)}
      ${infoRow("Time", time)}
      ${address ? infoRow("Address", address) : ""}
    `)}
    <p style="font-size:12px;color:#6b7280;margin-top:16px;">
      Please arrive 5 minutes early. You can view or cancel from My Bookings.
    </p>
    ${btn("View My Bookings", `${APP_URL}/my-bookings`)}
  `,
  ),
});

// ── 5. Booking rejected — to customer ─────────────────────
const bookingRejected = ({
  customerName,
  listingName,
  date,
  time,
  reason,
}) => ({
  subject: `❌ Booking update — ${listingName}`,
  html: wrap(
    "Booking Update",
    `
    ${heading("Booking could not be confirmed")}
    ${sub(`Hi ${customerName}, unfortunately your booking request was not accepted.`)}
    ${infoTable(`
      ${infoRow("Business", listingName)}
      ${infoRow("Date", date)}
      ${infoRow("Time", time)}
      ${reason ? infoRow("Reason", reason) : ""}
    `)}
    <p style="font-size:12px;color:#6b7280;margin-top:16px;">
      You can search for another available slot or try a different business.
    </p>
    ${btn("Find Another Business", APP_URL)}
  `,
  ),
});

// ── 6. Booking cancelled by user — to owner ───────────────
const bookingCancelled = ({
  ownerName,
  listingName,
  customerName,
  date,
  time,
}) => ({
  subject: `🗑 Booking cancelled — ${listingName}`,
  html: wrap(
    "Booking Cancelled",
    `
    ${heading("A booking was cancelled")}
    ${sub(`Hi ${ownerName}, a customer has cancelled their appointment at <strong>${listingName}</strong>.`)}
    ${infoTable(`
      ${infoRow("Customer", customerName)}
      ${infoRow("Date", date)}
      ${infoRow("Time", time)}
    `)}
    ${btn("View Dashboard", `${APP_URL}/owner/dashboard`, "#6b7280")}
  `,
  ),
});

// ── 7. Listing approved — to owner ────────────────────────
const listingApproved = ({ ownerName, listingName, listingId }) => ({
  subject: `🎉 Your listing is live — ${listingName}`,
  html: wrap(
    "Listing Approved",
    `
    ${heading("Your listing is approved! 🎉")}
    ${sub(`Hi ${ownerName}, great news — <strong>${listingName}</strong> has been reviewed and is now live on ${APP_NAME}.`)}
    <p style="font-size:13px;color:#374151;line-height:1.7;margin:0 0 18px;">
      Customers can now find you, call you, book appointments, and leave reviews.
      Share your listing to start getting more enquiries!
    </p>
    ${btn("View My Listing", `${APP_URL}/listing/${listingId}`)}
    &nbsp;
    ${btn("Owner Dashboard", `${APP_URL}/owner/dashboard`, "#1B3A6B")}
  `,
  ),
});

// ── 8. Listing rejected — to owner ────────────────────────
const listingRejected = ({ ownerName, listingName, reason }) => ({
  subject: `Action required — ${listingName} listing`,
  html: wrap(
    "Listing Review",
    `
    ${heading("Listing needs updates")}
    ${sub(`Hi ${ownerName}, your listing <strong>${listingName}</strong> could not be approved at this time.`)}
    ${infoTable(`
      ${infoRow("Reason", reason || "Does not meet our listing guidelines")}
    `)}
    <p style="font-size:13px;color:#374151;line-height:1.7;margin-top:16px;">
      Please update your listing and resubmit. Our team will review it again within 24 hours.
    </p>
    ${btn("Edit My Listing", `${APP_URL}/owner/dashboard`)}
  `,
  ),
});

// ── 9. New lead received — to owner ───────────────────────
const newLead = ({
  ownerName,
  listingName,
  leadType,
  contactName,
  contactPhone,
  message,
}) => ({
  subject: `📋 New ${leadType} enquiry — ${listingName}`,
  html: wrap(
    "New Lead",
    `
    ${heading(`New ${leadType} enquiry! 📋`)}
    ${sub(`Hi ${ownerName}, someone is interested in <strong>${listingName}</strong>.`)}
    ${infoTable(`
      ${infoRow("Type", leadType.charAt(0).toUpperCase() + leadType.slice(1))}
      ${infoRow("From", contactName || "Anonymous")}
      ${contactPhone ? infoRow("Phone", contactPhone) : ""}
      ${message ? infoRow("Message", message) : ""}
    `)}
    <p style="font-size:12px;color:#6b7280;margin-top:16px;">
      Respond quickly — businesses that reply within 1 hour get 3× more bookings.
    </p>
    ${btn("Respond in Dashboard", `${APP_URL}/owner/dashboard`)}
  `,
  ),
});

// ── 10. New review posted — to owner ──────────────────────
const newReview = ({
  ownerName,
  listingName,
  reviewerName,
  rating,
  comment,
  listingId,
}) => ({
  subject: `⭐ New ${rating}-star review on ${listingName}`,
  html: wrap(
    "New Review",
    `
    ${heading(`You received a ${rating}★ review!`)}
    ${sub(`Hi ${ownerName}, <strong>${reviewerName}</strong> left a review on <strong>${listingName}</strong>.`)}
    <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:10px;padding:14px 16px;margin-top:16px;">
      <div style="color:#E8763A;font-size:18px;margin-bottom:6px;">${"★".repeat(rating)}${"☆".repeat(5 - rating)}</div>
      <p style="margin:0;font-size:13px;color:#374151;font-style:italic;">"${comment || "No comment provided."}"</p>
    </div>
    <p style="font-size:12px;color:#6b7280;margin-top:14px;">
      You can reply to this review from your listing page.
    </p>
    ${btn("View & Reply", `${APP_URL}/listing/${listingId}`)}
  `,
  ),
});

// ── 11. OTP / verification email ─────────────────────────
const otpEmail = ({ name, otp, expiresMinutes = 10 }) => ({
  subject: `${otp} is your ${APP_NAME} verification code`,
  html: wrap(
    "Verify Your Account",
    `
    ${heading("Your verification code")}
    ${sub(`Hi${name ? ` ${name}` : ""}, use the code below to verify your account.`)}
    <div style="text-align:center;margin:24px 0;">
      <span style="display:inline-block;background:#1B3A6B;color:#fff;font-size:32px;font-weight:800;letter-spacing:10px;padding:14px 28px;border-radius:12px;">${otp}</span>
    </div>
    <p style="font-size:12px;color:#6b7280;text-align:center;margin:0;">
      This code expires in <strong>${expiresMinutes} minutes</strong>. Do not share it with anyone.
    </p>
  `,
  ),
});

// ── 12. Password reset ────────────────────────────────────
const passwordReset = ({ name, resetUrl }) => ({
  subject: `Reset your ${APP_NAME} password`,
  html: wrap(
    "Password Reset",
    `
    ${heading("Password reset request")}
    ${sub(`Hi ${name}, we received a request to reset your password.`)}
    <p style="font-size:13px;color:#374151;line-height:1.7;margin:0 0 4px;">
      Click the button below. This link expires in <strong>1 hour</strong>.
    </p>
    ${btn("Reset My Password", resetUrl)}
    <p style="font-size:11px;color:#9ca3af;margin-top:16px;">
      If you didn't request a password reset, you can safely ignore this email.
    </p>
  `,
  ),
});

// ── Admin: new paid listing pending approval ───────────────
const newListingPaid = ({
  listingName,
  ownerName,
  ownerPhone,
  planName,
  amount,
  adminUrl,
}) => ({
  subject: `💰 New paid listing — ${listingName} (pending approval)`,
  html: wrap(
    "New Paid Listing",
    `
    ${heading("New premium listing received 💰")}
    ${sub(`A business owner just completed payment and is awaiting approval.`)}
    ${infoTable(`
      ${infoRow("Business", listingName)}
      ${infoRow("Owner", ownerName || "Unknown")}
      ${infoRow("Phone", ownerPhone || "—")}
      ${infoRow("Plan", planName || "—")}
      ${infoRow("Amount paid", amount ? `₹${amount.toLocaleString()}` : "—")}
    `)}
    ${btn("Review in Admin Panel", adminUrl || `${APP_URL}/admin`, "#1B3A6B")}
  `,
  ),
});

module.exports = {
  welcome,
  loginNotification,
  bookingReceived,
  bookingConfirmed,
  bookingRejected,
  bookingCancelled,
  listingApproved,
  listingRejected,
  newLead,
  newReview,
  otpEmail,
  passwordReset,
  newListingPaid,
};
