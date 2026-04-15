/**
 * notify.js — push notifications to owners/users.
 *
 * MSG91 WhatsApp/SMS is DISABLED. All transactional notifications
 * are sent via email through config/email.js (mail.*).
 *
 * The `notify` object below is kept as a no-op stub so that
 * worker.js and admin.controller.js continue to compile without
 * changes. Nothing is sent — email.js handles delivery.
 */

// ── MSG91 WhatsApp — DISABLED ─────────────────────────────
// const axios = require('axios')
//
// const sendWhatsApp = async (phone, templateName, params = []) => {
//   try {
//     if (!process.env.MSG91_API_KEY || process.env.MSG91_API_KEY === 'skip_for_now') {
//       console.log(`[WA-MOCK] To: ${phone} | Template: ${templateName} | Params:`, params)
//       return
//     }
//     await axios.post(
//       'https://api.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/bulk/',
//       {
//         integrated_number: process.env.MSG91_WA_NUMBER,
//         content_type: 'template',
//         payload: {
//           to: `91${phone}`,
//           type: 'template',
//           template: {
//             name: templateName,
//             language: { code: 'en' },
//             components: params.length ? [{
//               type: 'body',
//               parameters: params.map((p) => ({ type: 'text', text: String(p) })),
//             }] : [],
//           },
//         },
//       },
//       { headers: { authkey: process.env.MSG91_API_KEY, 'Content-Type': 'application/json' } }
//     )
//   } catch (err) {
//     console.error('WhatsApp send failed:', err.message)
//   }
// }

// ── MSG91 Plain SMS — DISABLED ────────────────────────────
// const sendSMS = async (phone, message) => {
//   try {
//     if (!process.env.MSG91_API_KEY || process.env.MSG91_API_KEY === 'skip_for_now') {
//       console.log(`[SMS-MOCK] To: ${phone} | Msg: ${message}`)
//       return
//     }
//     await axios.post(
//       'https://api.msg91.com/api/v5/flow/',
//       {
//         template_id: process.env.MSG91_TEMPLATE_ID,
//         short_url: '0',
//         mobiles: `91${phone}`,
//         message,
//       },
//       { headers: { authkey: process.env.MSG91_API_KEY, 'Content-Type': 'application/json' } }
//     )
//   } catch (err) {
//     console.error('SMS send failed:', err.message)
//   }
// }

// ── No-op stubs (email notifications handled by mail.* in controllers) ──
const noop = () => Promise.resolve()

const sendWhatsApp = noop
const sendSMS      = noop

const notify = {
  newLead:          noop,   // email handled by mail.newLead in lead controller
  listingApproved:  noop,   // email handled by mail.listingApproved in admin controller
  listingRejected:  noop,   // email handled by mail.listingRejected in admin controller
  bookingReceived:  noop,   // email handled by mail.bookingReceived in booking controller
  bookingConfirmed: noop,   // email handled by mail.bookingConfirmed in booking controller
  bookingRejected:  noop,   // email handled by mail.bookingRejected in booking controller
  newReview:        noop,   // email handled by mail.newReview in review controller
}

module.exports = { sendWhatsApp, sendSMS, notify }
