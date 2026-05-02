/**
 * Run once to verify SMTP is working:
 *   node test-email.js
 * Delete this file after testing.
 */
require("dotenv").config();
const { mail } = require("./src/config/email");

(async () => {
  console.log("Sending test email to shivamrathor13jan@gmail.com …");
  await mail.welcome({
    to: "shivamrathor13jan@gmail.com",
    name: "Shivam",
  });
  console.log("Done — check your inbox (and spam folder).");
})();
