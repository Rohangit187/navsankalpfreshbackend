const axios = require('axios')

// ── WhatsApp via MSG91 ────────────────────────────────────
const sendWhatsApp = async (phone, templateName, params = []) => {
  try {
    if (!process.env.MSG91_API_KEY || process.env.MSG91_API_KEY === 'skip_for_now') {
      console.log(`[WA-MOCK] To: ${phone} | Template: ${templateName} | Params:`, params)
      return
    }
    await axios.post(
      'https://api.msg91.com/api/v5/whatsapp/whatsapp-outbound-message/bulk/',
      {
        integrated_number: process.env.MSG91_WA_NUMBER,
        content_type: 'template',
        payload: {
          to:       `91${phone}`,
          type:     'template',
          template: {
            name:     templateName,
            language: { code: 'en' },
            components: params.length ? [{
              type: 'body',
              parameters: params.map((p) => ({ type: 'text', text: String(p) })),
            }] : [],
          },
        },
      },
      { headers: { authkey: process.env.MSG91_API_KEY, 'Content-Type': 'application/json' } }
    )
  } catch (err) {
    console.error('WhatsApp send failed:', err.message)
  }
}

// ── Plain SMS via MSG91 (fallback) ────────────────────────
const sendSMS = async (phone, message) => {
  try {
    if (!process.env.MSG91_API_KEY || process.env.MSG91_API_KEY === 'skip_for_now') {
      console.log(`[SMS-MOCK] To: ${phone} | Msg: ${message}`)
      return
    }
    await axios.post(
      'https://api.msg91.com/api/v5/flow/',
      {
        template_id: process.env.MSG91_TEMPLATE_ID,
        short_url:   '0',
        mobiles:     `91${phone}`,
        message,
      },
      { headers: { authkey: process.env.MSG91_API_KEY, 'Content-Type': 'application/json' } }
    )
  } catch (err) {
    console.error('SMS send failed:', err.message)
  }
}

// ── Pre-built notification messages ──────────────────────
const notify = {
  // Lead received by business owner
  newLead: (phone, listingName, type, contactName) =>
    sendWhatsApp(phone, 'lead_notification', [listingName, type, contactName || 'a user']),

  // Listing approved by admin
  listingApproved: (phone, listingName) =>
    sendWhatsApp(phone, 'listing_approved', [listingName]),

  // Listing rejected by admin
  listingRejected: (phone, listingName, reason) =>
    sendWhatsApp(phone, 'listing_rejected', [listingName, reason || 'does not meet guidelines']),

  // Booking received — to owner
  bookingReceived: (phone, listingName, userName, date, time) =>
    sendWhatsApp(phone, 'booking_received', [listingName, userName, date, time]),

  // Booking confirmed — to user
  bookingConfirmed: (phone, listingName, date, time) =>
    sendWhatsApp(phone, 'booking_confirmed', [listingName, date, time]),

  // Booking rejected — to user
  bookingRejected: (phone, listingName, reason) =>
    sendWhatsApp(phone, 'booking_rejected', [listingName, reason || 'unavailable']),

  // Review posted — to owner
  newReview: (phone, listingName, rating) =>
    sendWhatsApp(phone, 'review_notification', [listingName, String(rating)]),
}

module.exports = { sendWhatsApp, sendSMS, notify }
