/**
 * Email HTML templates — all pure functions, no side-effects.
 * Brand colours: Navy #1B3A6B · Orange #E8763A · Green #16a34a
 */

const APP_NAME = process.env.APP_NAME || "Navsankalp";
const APP_URL = process.env.FRONTEND_URL || "http://localhost:3000";
const YEAR = new Date().getFullYear();
const LOGO_URL = `${APP_URL}/logo2.png`;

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

        <!-- Header with logo -->
        <tr>
          <td style="background:#1B3A6B;padding:20px 32px;text-align:center;">
            <img
              src="${LOGO_URL}"
              alt="Nav Sankalp"
              width="140"
              style="display:inline-block;height:auto;max-height:56px;object-fit:contain;"
              onerror="this.style.display='none';document.getElementById('logoText').style.display='inline';"
            />
            <span id="logoText" style="display:none;font-size:22px;font-weight:800;color:#fff;letter-spacing:-0.5px;">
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
              · <a href="${APP_URL}/help" style="color:#9ca3af;text-decoration:none;">Support</a>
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

const body = (text) =>
  `<p style="font-size:13px;color:#374151;line-height:1.7;margin:0 0 10px;">${text}</p>`;

// ── 1. Welcome (new user signup) ──────────────────────────
const welcome = ({ name }) => ({
  subject: `Welcome to ${APP_NAME}`,
  html: wrap(
    `Welcome to ${APP_NAME}`,
    `
    ${heading(`Welcome to ${APP_NAME}`)}
    ${sub(`Hi ${name},`)}
    ${body(`We are pleased to have you on board. ${APP_NAME} helps you easily find businesses and book services as per your convenience.`)}
    <p style="font-size:13px;color:#374151;line-height:1.7;margin:0 0 10px;">You can now:</p>
    <ul style="font-size:13px;color:#374151;line-height:2;padding-left:20px;margin:0 0 18px;">
      <li>Search and discover nearby businesses</li>
      <li>Book appointments with ease</li>
      <li>Explore verified business listings</li>
    </ul>
    <p style="font-size:13px;color:#374151;margin:0 0 4px;">Start exploring now:</p>
    ${btn("Visit Navsankalp", APP_URL)}
    <p style="font-size:13px;color:#374151;margin-top:24px;">Best regards,<br/><strong>Team ${APP_NAME}</strong></p>
  `,
  ),
});

// ── 2. Login notification ─────────────────────────────────
const loginNotification = ({ name, time, ip }) => ({
  subject: `New login to your ${APP_NAME} account`,
  html: wrap(
    "Login Notification",
    `
    ${heading("New Login Detected")}
    ${sub(`Hi ${name},`)}
    ${body("We noticed a new login to your account.")}
    ${body("Details:")}
    ${infoTable(`
      ${infoRow("Time", time)}
      ${infoRow("IP Address", ip || "Unknown")}
    `)}
    <p style="font-size:13px;color:#374151;line-height:1.7;margin-top:16px;">
      If this was you, no action is required.<br/>
      If not, please contact support immediately.
    </p>
    <p style="font-size:13px;color:#374151;margin-top:16px;">Regards,<br/><strong>Team ${APP_NAME}</strong></p>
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
  subject: `New Booking Request — ${listingName}`,
  html: wrap(
    "New Booking Request",
    `
    ${heading("New Booking Request")}
    ${sub(`Hi ${ownerName},`)}
    ${body(`You have received a new booking request through ${APP_NAME}.`)}
    ${body("Details:")}
    ${infoTable(`
      ${infoRow("Customer Name", customerName)}
      ${infoRow("Phone", customerPhone)}
      ${infoRow("Date", date)}
      ${infoRow("Time", time)}
      ${notes ? infoRow("Notes", notes) : ""}
    `)}
    <p style="font-size:13px;color:#374151;line-height:1.7;margin-top:16px;">
      Please accept or reject the request from your dashboard.
    </p>
    ${btn("Open Dashboard", `${APP_URL}/owner/dashboard`)}
    <p style="font-size:13px;color:#374151;margin-top:24px;">Thank you,<br/><strong>Team ${APP_NAME}</strong></p>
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
  subject: `Booking Confirmed — ${listingName}`,
  html: wrap(
    "Booking Confirmed",
    `
    ${heading("Booking Confirmed")}
    ${sub(`Hi ${customerName},`)}
    ${body("Your booking has been successfully confirmed.")}
    ${body("Details:")}
    ${infoTable(`
      ${infoRow("Business", listingName)}
      ${infoRow("Date", date)}
      ${infoRow("Time", time)}
      ${address ? infoRow("Address", address) : ""}
    `)}
    <p style="font-size:13px;color:#374151;line-height:1.7;margin-top:16px;">
      Please arrive a few minutes early.
    </p>
    ${btn("View My Bookings", `${APP_URL}/my-bookings`)}
    <p style="font-size:13px;color:#374151;margin-top:24px;">Thank you for using ${APP_NAME}.<br/><strong>Team ${APP_NAME}</strong></p>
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
  subject: `Booking Update — ${listingName}`,
  html: wrap(
    "Booking Update",
    `
    ${heading("Booking Could Not Be Confirmed")}
    ${sub(`Hi ${customerName},`)}
    ${body("We regret to inform you that your booking request could not be confirmed.")}
    ${body("Details:")}
    ${infoTable(`
      ${infoRow("Business", listingName)}
      ${infoRow("Date", date)}
      ${infoRow("Time", time)}
      ${reason ? infoRow("Reason", reason) : ""}
    `)}
    <p style="font-size:13px;color:#374151;line-height:1.7;margin-top:16px;">
      You may try another time or explore other businesses on ${APP_NAME}.
    </p>
    ${btn("Explore Businesses", APP_URL)}
    <p style="font-size:13px;color:#374151;margin-top:24px;">Best regards,<br/><strong>Team ${APP_NAME}</strong></p>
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
  subject: `Booking Cancelled — ${listingName}`,
  html: wrap(
    "Booking Cancelled",
    `
    ${heading("Booking Cancelled")}
    ${sub(`Hi ${ownerName},`)}
    ${body("A customer has cancelled their booking.")}
    ${body("Details:")}
    ${infoTable(`
      ${infoRow("Customer", customerName)}
      ${infoRow("Date", date)}
      ${infoRow("Time", time)}
    `)}
    <p style="font-size:13px;color:#374151;line-height:1.7;margin-top:16px;">
      Please check your dashboard for updates.
    </p>
    ${btn("View Dashboard", `${APP_URL}/owner/dashboard`, "#1B3A6B")}
    <p style="font-size:13px;color:#374151;margin-top:24px;">Regards,<br/><strong>Team ${APP_NAME}</strong></p>
  `,
  ),
});

// ── 7. Listing approved — to owner ────────────────────────
const listingApproved = ({ ownerName, listingName, listingId }) => ({
  subject: `Listing Approved — ${listingName} is now live`,
  html: wrap(
    "Listing Approved",
    `
    ${heading("Listing Approved")}
    ${sub(`Hi ${ownerName},`)}
    ${body(`Your listing <strong>${listingName}</strong> has been approved and is now live on ${APP_NAME}.`)}
    ${body("Customers can now find your business and book your services.")}
    ${btn("View My Listing", `${APP_URL}/listing/${listingId}`)}
    &nbsp;
    ${btn("Owner Dashboard", `${APP_URL}/owner/dashboard`, "#1B3A6B")}
    <p style="font-size:13px;color:#374151;margin-top:24px;">Best wishes,<br/><strong>Team ${APP_NAME}</strong></p>
  `,
  ),
});

// ── 8. Listing rejected — to owner ────────────────────────
const listingRejected = ({ ownerName, listingName, reason }) => ({
  subject: `Listing Update — ${listingName}`,
  html: wrap(
    "Listing Update",
    `
    ${heading("Listing Could Not Be Approved")}
    ${sub(`Hi ${ownerName},`)}
    ${body(`Your listing <strong>${listingName}</strong> could not be approved.`)}
    ${body("Reason:")}
    ${infoTable(`
      ${infoRow("Reason", reason || "Does not meet our listing guidelines")}
    `)}
    <p style="font-size:13px;color:#374151;line-height:1.7;margin-top:16px;">
      Please update the details and resubmit for approval.
    </p>
    ${btn("Edit My Listing", `${APP_URL}/owner/dashboard`)}
    <p style="font-size:13px;color:#374151;margin-top:24px;">Thank you,<br/><strong>Team ${APP_NAME}</strong></p>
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
  subject: `New Enquiry — ${listingName}`,
  html: wrap(
    "New Enquiry",
    `
    ${heading("New Enquiry Received")}
    ${sub(`Hi ${ownerName},`)}
    ${body(`You have received a new enquiry from a potential customer.`)}
    ${body("Details:")}
    ${infoTable(`
      ${leadType ? infoRow("Type", leadType.charAt(0).toUpperCase() + leadType.slice(1)) : ""}
      ${infoRow("Name", contactName || "Anonymous")}
      ${contactPhone ? infoRow("Phone", contactPhone) : ""}
      ${message ? infoRow("Message", message) : ""}
    `)}
    <p style="font-size:13px;color:#374151;line-height:1.7;margin-top:16px;">
      We recommend responding promptly to maximize conversions.
    </p>
    ${btn("Respond in Dashboard", `${APP_URL}/owner/dashboard`)}
    <p style="font-size:13px;color:#374151;margin-top:24px;">Best regards,<br/><strong>Team ${APP_NAME}</strong></p>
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
  subject: `New Review on ${listingName}`,
  html: wrap(
    "New Review",
    `
    ${heading("New Review Received")}
    ${sub(`Hi ${ownerName},`)}
    ${body(`You have received a new review on <strong>${listingName}</strong>.`)}
    ${body("Details:")}
    ${infoTable(`
      ${infoRow("Reviewer", reviewerName)}
      ${infoRow("Rating", `${rating}/5`)}
      ${comment ? infoRow("Comment", `"${comment}"`) : ""}
    `)}
    <p style="font-size:13px;color:#374151;line-height:1.7;margin-top:16px;">
      You can respond to this review from your dashboard.
    </p>
    ${btn("View & Reply", `${APP_URL}/listing/${listingId}`)}
    <p style="font-size:13px;color:#374151;margin-top:24px;">Regards,<br/><strong>Team ${APP_NAME}</strong></p>
  `,
  ),
});

// ── 11. OTP — login / signup via email ────────────────────
const otpEmail = ({ name, otp, expiresMinutes = 10 }) => ({
  subject: `${otp} is your ${APP_NAME} verification code`,
  html: wrap(
    "Verification Code",
    `
    ${heading("Your Verification Code")}
    ${sub(`Hi ${name ? name : "there"},`)}
    ${body("Use the code below to verify your identity. Do not share it with anyone.")}
    <div style="text-align:center;margin:28px 0;">
      <span style="display:inline-block;background:#1B3A6B;color:#fff;font-size:36px;font-weight:800;letter-spacing:12px;padding:16px 32px;border-radius:12px;font-family:'Courier New',monospace;">${otp}</span>
    </div>
    <p style="font-size:12px;color:#6b7280;text-align:center;margin:0;">
      This code expires in <strong>${expiresMinutes} minutes</strong>.
    </p>
    <p style="font-size:12px;color:#ef4444;text-align:center;margin:10px 0 0;">
      Never share this code with anyone, including ${APP_NAME} staff.
    </p>
    <p style="font-size:13px;color:#374151;margin-top:24px;">Thank you,<br/><strong>Team ${APP_NAME}</strong></p>
  `,
  ),
});

// ── 12. OTP — add / verify phone number ───────────────────
const addPhoneOtp = ({ name, otp, phone, expiresMinutes = 10 }) => ({
  subject: `${otp} — Verify your phone number on ${APP_NAME}`,
  html: wrap(
    "Verify Phone Number",
    `
    ${heading("Verify Your Phone Number")}
    ${sub(`Hi ${name ? name : "there"},`)}
    ${body(`You requested to add the number <strong>${phone}</strong> to your ${APP_NAME} account. Use the code below to confirm.`)}
    <div style="text-align:center;margin:28px 0;">
      <span style="display:inline-block;background:#1B3A6B;color:#fff;font-size:36px;font-weight:800;letter-spacing:12px;padding:16px 32px;border-radius:12px;font-family:'Courier New',monospace;">${otp}</span>
    </div>
    <p style="font-size:12px;color:#6b7280;text-align:center;margin:0;">
      This code expires in <strong>${expiresMinutes} minutes</strong>.
    </p>
    <p style="font-size:12px;color:#ef4444;text-align:center;margin:10px 0 0;">
      If you did not request this, please ignore this email.
    </p>
    <p style="font-size:13px;color:#374151;margin-top:24px;">Thank you,<br/><strong>Team ${APP_NAME}</strong></p>
  `,
  ),
});

// ── 13. Password reset ────────────────────────────────────
const passwordReset = ({ name, resetUrl }) => ({
  subject: `Reset Your ${APP_NAME} Password`,
  html: wrap(
    "Password Reset",
    `
    ${heading("Password Reset Request")}
    ${sub(`Hi ${name},`)}
    ${body("We received a request to reset your password.")}
    ${body("Click below to reset your password:")}
    ${btn("Reset Password", resetUrl)}
    <p style="font-size:13px;color:#374151;line-height:1.7;margin-top:16px;">
      This link will expire in <strong>1 hour</strong>.<br/>
      If you did not request this, please ignore this email.
    </p>
    <p style="font-size:13px;color:#374151;margin-top:24px;">Best regards,<br/><strong>Team ${APP_NAME}</strong></p>
  `,
  ),
});

// ── 14. Booking pending — to customer (request received, awaiting owner) ──
const bookingPending = ({
  customerName,
  listingName,
  date,
  time,
}) => ({
  subject: `Booking Request Received — ${listingName}`,
  html: wrap(
    "Booking Request Received",
    `
    ${heading("Booking Request Received")}
    ${sub(`Hi ${customerName},`)}
    ${body(`We have received your booking request for <strong>${listingName}</strong>. The business owner will review and confirm it shortly.`)}
    ${body("Details:")}
    ${infoTable(`
      ${infoRow("Business", listingName)}
      ${infoRow("Date", date)}
      ${infoRow("Time", time)}
    `)}
    <p style="font-size:13px;color:#374151;line-height:1.7;margin-top:16px;">
      You will receive another email once the owner confirms or updates your booking.
    </p>
    ${btn("View My Bookings", `${APP_URL}/my-bookings`)}
    <p style="font-size:13px;color:#374151;margin-top:24px;">Thank you for using ${APP_NAME}.<br/><strong>Team ${APP_NAME}</strong></p>
  `,
  ),
});

// ── 15. Booking cancelled — confirmation to customer ──────────
const bookingCancelledUser = ({
  customerName,
  listingName,
  date,
  time,
}) => ({
  subject: `Booking Cancelled — ${listingName}`,
  html: wrap(
    "Booking Cancelled",
    `
    ${heading("Your Booking Has Been Cancelled")}
    ${sub(`Hi ${customerName},`)}
    ${body(`Your booking for <strong>${listingName}</strong> has been cancelled as requested.`)}
    ${body("Details:")}
    ${infoTable(`
      ${infoRow("Business", listingName)}
      ${infoRow("Date", date)}
      ${infoRow("Time", time)}
    `)}
    <p style="font-size:13px;color:#374151;line-height:1.7;margin-top:16px;">
      You can explore other businesses and book again anytime.
    </p>
    ${btn("Explore Businesses", APP_URL)}
    <p style="font-size:13px;color:#374151;margin-top:24px;">Best regards,<br/><strong>Team ${APP_NAME}</strong></p>
  `,
  ),
});

// ── 16. Support ticket created — alert to admin ───────────────
const ticketCreated = ({
  ticketId,
  name,
  email,
  category,
  subject: ticketSubject,
  message,
}) => ({
  subject: `New Support Ticket [${ticketId}] — ${ticketSubject}`,
  html: wrap(
    "New Support Ticket",
    `
    ${heading("New Support Ticket")}
    ${sub("Hi Admin,")}
    ${body(`A new support ticket has been submitted on ${APP_NAME}.`)}
    ${infoTable(`
      ${infoRow("Ticket ID", ticketId)}
      ${infoRow("From", name)}
      ${email ? infoRow("Email", email) : ""}
      ${infoRow("Category", (category || "general").charAt(0).toUpperCase() + (category || "general").slice(1))}
      ${infoRow("Subject", ticketSubject)}
      ${infoRow("Message", message)}
    `)}
    ${btn("View in Admin Panel", `${APP_URL}/admin/tickets/${ticketId}`, "#1B3A6B")}
    <p style="font-size:13px;color:#374151;margin-top:24px;">Thank you,<br/><strong>Team ${APP_NAME}</strong></p>
  `,
  ),
});

// ── 17. Admin replied to ticket — notify user ─────────────────
const ticketAdminReply = ({
  name,
  ticketId,
  ticketSubject,
  replyText,
}) => ({
  subject: `Reply to Your Support Ticket [${ticketId}]`,
  html: wrap(
    "Support Ticket Reply",
    `
    ${heading("Our Support Team Replied")}
    ${sub(`Hi ${name},`)}
    ${body(`The support team has replied to your ticket: <strong>${ticketSubject}</strong>`)}
    ${infoTable(`
      ${infoRow("Ticket ID", ticketId)}
      ${infoRow("Reply", replyText)}
    `)}
    <p style="font-size:13px;color:#374151;line-height:1.7;margin-top:16px;">
      You can reply or view the full conversation by clicking below.
    </p>
    ${btn("View Ticket", `${APP_URL}/my-tickets/${ticketId}`)}
    <p style="font-size:13px;color:#374151;margin-top:24px;">Regards,<br/><strong>Team ${APP_NAME}</strong></p>
  `,
  ),
});

// ── 18. User replied to ticket — notify admin ─────────────────
const ticketUserReply = ({
  ticketId,
  ticketSubject,
  userName,
  replyText,
}) => ({
  subject: `Customer Reply on Ticket [${ticketId}] — ${ticketSubject}`,
  html: wrap(
    "Customer Ticket Reply",
    `
    ${heading("Customer Replied to Ticket")}
    ${sub("Hi Admin,")}
    ${body(`A customer has replied to support ticket <strong>${ticketId}</strong>.`)}
    ${infoTable(`
      ${infoRow("Ticket ID", ticketId)}
      ${infoRow("Subject", ticketSubject)}
      ${infoRow("From", userName)}
      ${infoRow("Reply", replyText)}
    `)}
    ${btn("View in Admin Panel", `${APP_URL}/admin/tickets/${ticketId}`, "#1B3A6B")}
    <p style="font-size:13px;color:#374151;margin-top:24px;">Thank you,<br/><strong>Team ${APP_NAME}</strong></p>
  `,
  ),
});

// ── 19. Admin: new paid listing pending approval ───────────────
const newListingPaid = ({
  listingName,
  ownerName,
  ownerPhone,
  planName,
  amount,
  adminUrl,
}) => ({
  subject: `New Paid Listing Submitted — ${listingName}`,
  html: wrap(
    "New Paid Listing",
    `
    ${heading("New Paid Listing Submitted")}
    ${sub("Hi Admin,")}
    ${body(`A new paid listing has been submitted on ${APP_NAME}.`)}
    ${body("Details:")}
    ${infoTable(`
      ${infoRow("Business", listingName)}
      ${infoRow("Owner", ownerName || "Unknown")}
      ${infoRow("Phone", ownerPhone || "—")}
      ${infoRow("Plan", planName || "—")}
      ${infoRow("Amount Paid", amount ? `₹${amount.toLocaleString()}` : "—")}
    `)}
    <p style="font-size:13px;color:#374151;line-height:1.7;margin-top:16px;">
      Please review and approve it at your earliest convenience.
    </p>
    ${btn("Review in Admin Panel", adminUrl || `${APP_URL}/admin`, "#1B3A6B")}
    <p style="font-size:13px;color:#374151;margin-top:24px;">Thank you,<br/><strong>Team ${APP_NAME}</strong></p>
  `,
  ),
});

// ── 20. Listing submitted — to owner (awaiting review) ────────
const listingSubmitted = ({ ownerName, listingName }) => ({
  subject: `Listing Received — ${listingName}`,
  html: wrap(
    "Listing Received",
    `
    ${heading("We've Received Your Listing")}
    ${sub(`Hi ${ownerName},`)}
    ${body(`Thank you for submitting <strong>${listingName}</strong> on ${APP_NAME}.`)}
    ${body("Our team will review your listing and approve it within <strong>2 working days</strong>. You'll receive another email once it's live.")}
    <div style="background:#f0fdf4;border:1.5px solid #86efac;border-radius:10px;padding:14px 18px;margin:18px 0;">
      <p style="margin:0;font-size:13px;color:#166534;font-weight:700;">⏳ Review Timeline</p>
      <p style="margin:6px 0 0;font-size:12px;color:#166534;">Most listings are approved within 1–2 working days. We'll notify you by email as soon as it's live.</p>
    </div>
    ${body("While you wait, you can log in to your dashboard to track status or make edits:")}
    ${btn("Go to Owner Dashboard", `${APP_URL}/owner/dashboard`)}
    <p style="font-size:13px;color:#374151;margin-top:24px;">Thank you for choosing ${APP_NAME}.<br/><strong>Team ${APP_NAME}</strong></p>
  `,
  ),
});

// ── 21. Listing edit rejected — to owner (re-edit was rejected) ──
const listingEditRejected = ({ ownerName, listingName, reason }) => ({
  subject: `Listing Update Not Approved — ${listingName}`,
  html: wrap(
    "Listing Update Not Approved",
    `
    ${heading("Your Changes Could Not Be Approved")}
    ${sub(`Hi ${ownerName},`)}
    ${body(`The recent changes you made to <strong>${listingName}</strong> could not be approved.`)}
    ${infoTable(`
      ${infoRow("Reason", reason || "Changes do not meet our listing guidelines")}
    `)}
    <p style="font-size:13px;color:#374151;line-height:1.7;margin-top:16px;">
      Your original approved listing is still live. From your dashboard you can:
    </p>
    <ul style="font-size:13px;color:#374151;line-height:2;padding-left:20px;margin:0 0 18px;">
      <li><strong>Withdraw</strong> the changes to keep your original live listing</li>
      <li><strong>Fix</strong> the changes and resubmit</li>
      <li><strong>Resubmit as-is</strong> for another review</li>
    </ul>
    ${btn("Manage My Listing", `${APP_URL}/owner/dashboard`)}
    <p style="font-size:13px;color:#374151;margin-top:24px;">Thank you,<br/><strong>Team ${APP_NAME}</strong></p>
  `,
  ),
});

// ── 22. Booking reminder — to user (day before booking) ───────
const bookingReminderUser = ({ customerName, listingName, date, time, address }) => ({
  subject: `Reminder: Your Booking Tomorrow — ${listingName}`,
  html: wrap(
    "Booking Reminder",
    `
    ${heading("Booking Reminder")}
    ${sub(`Hi ${customerName},`)}
    ${body(`Just a reminder — your booking at <strong>${listingName}</strong> is tomorrow!`)}
    ${infoTable(`
      ${infoRow("Business", listingName)}
      ${infoRow("Date", date)}
      ${infoRow("Time", time)}
      ${address ? infoRow("Address", address) : ""}
    `)}
    <p style="font-size:13px;color:#374151;line-height:1.7;margin-top:16px;">
      Please arrive a few minutes early. If you need to cancel, please do so from your bookings page.
    </p>
    ${btn("View My Bookings", `${APP_URL}/my-bookings`)}
    <p style="font-size:13px;color:#374151;margin-top:24px;">See you tomorrow!<br/><strong>Team ${APP_NAME}</strong></p>
  `,
  ),
});

// ── 23. Owner nightly booking digest (tomorrow's bookings) ─────
const ownerBookingDigest = ({ ownerName, bookings }) => {
  const rows = bookings.map(b =>
    `<tr>
      <td style="padding:8px 12px;font-size:13px;color:#1B3A6B;font-weight:700;border-bottom:1px solid #f0f0f0;">${b.contactName}</td>
      <td style="padding:8px 12px;font-size:13px;color:#374151;border-bottom:1px solid #f0f0f0;">${b.time}</td>
      <td style="padding:8px 12px;font-size:13px;color:#374151;border-bottom:1px solid #f0f0f0;">${b.contactPhone}</td>
      <td style="padding:8px 12px;font-size:12px;color:#6b7280;border-bottom:1px solid #f0f0f0;">${b.listingName}</td>
    </tr>`
  ).join('');

  return {
    subject: `Tomorrow's Bookings — ${bookings.length} appointment${bookings.length > 1 ? 's' : ''} confirmed`,
    html: wrap(
      "Tomorrow's Bookings",
      `
      ${heading(`Tomorrow's Bookings (${bookings.length})`)}
      ${sub(`Hi ${ownerName},`)}
      ${body(`You have <strong>${bookings.length} confirmed booking${bookings.length > 1 ? 's' : ''}</strong> scheduled for tomorrow. Here's a quick overview:`)}
      <table cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse;margin-top:16px;border:1px solid #e5e7eb;border-radius:10px;overflow:hidden;">
        <thead>
          <tr style="background:#1B3A6B;">
            <th style="padding:10px 12px;font-size:12px;color:#fff;text-align:left;font-weight:700;">Customer</th>
            <th style="padding:10px 12px;font-size:12px;color:#fff;text-align:left;font-weight:700;">Time</th>
            <th style="padding:10px 12px;font-size:12px;color:#fff;text-align:left;font-weight:700;">Phone</th>
            <th style="padding:10px 12px;font-size:12px;color:#fff;text-align:left;font-weight:700;">Listing</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
      <p style="font-size:13px;color:#374151;line-height:1.7;margin-top:18px;">
        Please be ready on time. You can manage all bookings from your dashboard.
      </p>
      ${btn("Open Dashboard", `${APP_URL}/owner/dashboard`, "#1B3A6B")}
      <p style="font-size:13px;color:#374151;margin-top:24px;">Good luck tomorrow!<br/><strong>Team ${APP_NAME}</strong></p>
    `,
    ),
  };
};

module.exports = {
  welcome,
  loginNotification,
  bookingReceived,
  bookingConfirmed,
  bookingPending,
  bookingRejected,
  bookingCancelled,
  bookingCancelledUser,
  listingApproved,
  listingRejected,
  listingSubmitted,
  listingEditRejected,
  newLead,
  newReview,
  otpEmail,
  addPhoneOtp,
  passwordReset,
  newListingPaid,
  ticketCreated,
  ticketAdminReply,
  ticketUserReply,
  bookingReminderUser,
  ownerBookingDigest,
};
