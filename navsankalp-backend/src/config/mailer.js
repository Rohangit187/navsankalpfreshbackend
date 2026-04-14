/**
 * Nodemailer transport — reads from env vars only.
 * To swap mail providers: change SMTP_* vars in .env, nothing else.
 *
 *  Mailtrap sandbox  →  SMTP_HOST=sandbox.smtp.mailtrap.io  SMTP_PORT=2525
 *  SendGrid          →  SMTP_HOST=smtp.sendgrid.net          SMTP_PORT=587   SMTP_USER=apikey
 *  AWS SES           →  SMTP_HOST=email-smtp.<region>.amazonaws.com  SMTP_PORT=587
 *  Brevo (Sendinblue)→  SMTP_HOST=smtp-relay.brevo.com      SMTP_PORT=587
 *  Gmail (dev only)  →  SMTP_HOST=smtp.gmail.com             SMTP_PORT=587   (use App Password)
 */
const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || "sandbox.smtp.mailtrap.io",
  port: Number(process.env.SMTP_PORT) || 2525,
  secure: process.env.SMTP_SECURE === "true", // true only for port 465
  auth: {
    user: process.env.SMTP_USER || "",
    pass: process.env.SMTP_PASS || "",
  },
});

// Verify on startup (non-fatal — only logs)
if (process.env.NODE_ENV !== "test") {
  transporter
    .verify()
    .then(() => {
      console.log("[Mailer] SMTP connected ✓");
    })
    .catch((err) => {
      console.warn(
        "[Mailer] SMTP not connected — emails will be logged only:",
        err.message,
      );
    });
}

module.exports = transporter;
