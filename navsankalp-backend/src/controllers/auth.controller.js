const User   = require("../models/User");
const jwt    = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const { mail } = require("../config/email");

// ── OTP store (in-memory — fine for small scale)
// For production use Redis instead
const otpStore = new Map();

// ── Helpers ───────────────────────────────────────────────
const cleanPhone = (phone) => phone.replace(/\D/g, "").slice(-10);

const generateOTP = () =>
  Math.floor(100000 + Math.random() * 900000).toString();

// ── MSG91 SMS OTP — DISABLED (replaced with email OTP) ────
// const sendMSG91OTP = async (phone, otp) => {
//   if (!process.env.MSG91_API_KEY || process.env.MSG91_API_KEY === "skip_for_now") {
//     console.log(`[OTP-MOCK] Phone: ${phone} | OTP: ${otp}`)
//     return true
//   }
//   try {
//     await axios.post("https://api.msg91.com/api/v5/otp", {
//       template_id: process.env.MSG91_OTP_TEMPLATE_ID,
//       mobile: `91${phone}`,
//       otp,
//     }, { headers: { authkey: process.env.MSG91_API_KEY, "Content-Type": "application/json" } })
//     return true
//   } catch (err) {
//     console.error("MSG91 OTP error:", err.response?.data || err.message)
//     throw new Error("Failed to send OTP. Try again.")
//   }
// }

// ── Send OTP via email ────────────────────────────────────
const sendEmailOTP = async (email, otp, name) => {
  await mail.otpEmail({ to: email, name: name || "", otp });
};

// Mask email for safe display: abc@gmail.com → a**@g***.com
const maskEmail = (email) => {
  const [local, domain] = email.split("@");
  const maskedLocal = local[0] + "**";
  const [domainName, ...rest] = domain.split(".");
  const maskedDomain = domainName[0] + "***";
  return `${maskedLocal}@${maskedDomain}.${rest.join(".")}`;
};

const signToken = (userId) =>
  jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "30d",
  });

// ── POST /api/auth/send-otp ───────────────────────────────
// Now accepts { email } instead of { phone }
const sendOTP = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email)
      return res.status(400).json({ error: "Email address is required" });

    const normalised = email.toLowerCase().trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalised))
      return res.status(400).json({ error: "Enter a valid email address" });

    // Rate limit: block resend if last OTP was sent within 30 seconds
    const existing_otp = otpStore.get(normalised);
    if (existing_otp && Date.now() < existing_otp.expires && existing_otp.sentAt && Date.now() - existing_otp.sentAt < 30_000) {
      const wait = Math.ceil((30_000 - (Date.now() - existing_otp.sentAt)) / 1000);
      return res.status(429).json({ error: `Please wait ${wait}s before requesting another OTP.` });
    }

    const otp      = generateOTP();
    const expires  = Date.now() + 10 * 60 * 1000; // 10 minutes

    // Look up existing user for personalised greeting
    const existing = await User.findOne({ email: normalised, isDeleted: { $ne: true } });
    const name     = existing?.name || "";

    otpStore.set(normalised, { otp, expires, attempts: 0, sentAt: Date.now() });

    await sendEmailOTP(normalised, otp, name);

    res.json({
      success: true,
      message: `OTP sent to ${maskEmail(normalised)}`,
      // Only in dev — remove in production!
      ...(process.env.NODE_ENV === "development" && { devOtp: otp }),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ── POST /api/auth/verify-otp ─────────────────────────────
// Now accepts { email, otp, name? }
const verifyOTP = async (req, res) => {
  try {
    const { email, otp, name } = req.body;
    if (!email || !otp)
      return res.status(400).json({ error: "Email and OTP are required" });

    const normalised = email.toLowerCase().trim();
    const stored     = otpStore.get(normalised);

    if (!stored)
      return res.status(400).json({ error: "OTP expired or not sent. Request a new one." });
    if (Date.now() > stored.expires) {
      otpStore.delete(normalised);
      return res.status(400).json({ error: "OTP expired. Request a new one." });
    }
    if (stored.attempts >= 5) {
      otpStore.delete(normalised);
      return res.status(400).json({ error: "Too many attempts. Request a new OTP." });
    }
    if (stored.otp !== otp.toString()) {
      stored.attempts += 1;
      return res.status(400).json({
        error: `Invalid OTP. ${5 - stored.attempts} attempts left.`,
      });
    }

    // OTP valid — for existing users, clear immediately; for new users, keep a verified flag
    let user  = await User.findOne({ email: normalised, isDeleted: { $ne: true } });
    let isNew = false;

    if (!user) {
      // New user — ask for name first; keep verified flag so completeProfile can check it
      if (!name) {
        otpStore.set(normalised, { verified: true, expires: Date.now() + 5 * 60 * 1000 });
        return res.status(200).json({
          success:   true,
          isNewUser: true,
          message:   "OTP verified. Please provide your name to complete registration.",
          email:     normalised,
        });
      }
      otpStore.delete(normalised);
      user = await User.create({
        firebaseUid:   `email_otp_${normalised}_${Date.now()}`,
        name:          name.trim(),
        email:         normalised,
        emailVerified: true,
        phoneVerified: false,
        role:          "searcher",
      });
      isNew = true;
      mail.welcome({ to: normalised, name: name.trim() }).catch(() => {});
      await User.findByIdAndUpdate(user._id, { welcomeSent: true });
    } else {
      // Existing user — clear OTP and mark email verified
      otpStore.delete(normalised);
      if (!user.emailVerified) {
        user.emailVerified = true;
        await user.save();
      }
    }

    if (!user.isActive)
      return res.status(403).json({ error: "Account suspended. Contact support." });

    const token = signToken(user._id);
    res.json({
      success:   true,
      isNewUser: isNew,
      needsPhone: !user.phone,
      token,
      user,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ── POST /api/auth/complete-profile ──────────────────────
// Called when new user verified OTP but needs to set name
const completeProfile = async (req, res) => {
  try {
    const { email, name, phone } = req.body;
    if (!email || !name)
      return res.status(400).json({ error: "Email and name are required" });

    const normalised = email.toLowerCase().trim();

    // Verify OTP session — must have gone through verifyOTP first
    let user = await User.findOne({ email: normalised, isDeleted: { $ne: true } });
    if (!user) {
      const session = otpStore.get(normalised);
      if (!session?.verified || Date.now() > session.expires) {
        return res.status(400).json({ error: "OTP session expired. Please verify your email again." });
      }
      otpStore.delete(normalised);
    }

    if (user) {
      user = await User.findByIdAndUpdate(
        user._id,
        {
          name: name.trim(),
          ...(phone && { phone: cleanPhone(phone) }),
          emailVerified: true,
        },
        { new: true },
      );
    } else {
      user = await User.create({
        firebaseUid:   `email_otp_${normalised}_${Date.now()}`,
        name:          name.trim(),
        email:         normalised,
        ...(phone && { phone: cleanPhone(phone) }),
        emailVerified: true,
        phoneVerified: false,
        role:          "searcher",
      });
    }

    const token = signToken(user._id);
    res.json({ success: true, needsPhone: !user.phone, token, user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ── POST /api/auth/check-otp ─────────────────────────────
// Verifies OTP and marks it used — does NOT create a user.
// Used by email+password signup to confirm email before account creation.
const checkOTP = async (req, res) => {
  try {
    const { email, otp } = req.body;
    if (!email || !otp) return res.status(400).json({ error: 'Email and OTP are required' });
    const normalised = email.toLowerCase().trim();
    const stored = otpStore.get(normalised);
    if (!stored) return res.status(400).json({ error: 'OTP expired. Request a new one.' });
    if (Date.now() > stored.expires) {
      otpStore.delete(normalised);
      return res.status(400).json({ error: 'OTP expired. Request a new one.' });
    }
    if (stored.attempts >= 5) {
      otpStore.delete(normalised);
      return res.status(400).json({ error: 'Too many attempts. Request a new OTP.' });
    }
    if (stored.otp !== otp.toString()) {
      stored.attempts += 1;
      return res.status(400).json({ error: `Invalid OTP. ${5 - stored.attempts} attempts left.` });
    }
    otpStore.delete(normalised);
    res.json({ success: true, valid: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ── GET /api/auth/me ──────────────────────────────────────
const getMe = async (req, res) => {
  try {
    res.json({ user: req.user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ── PUT /api/auth/me ──────────────────────────────────────
const updateMe = async (req, res) => {
  try {
    const { name, phone, pushToken } = req.body;
    const user = await User.findByIdAndUpdate(
      req.user._id,
      {
        ...(name      && { name: name.trim() }),
        ...(phone     && { phone: cleanPhone(phone) }),
        ...(pushToken !== undefined && { pushToken }),
      },
      { new: true, runValidators: true },
    );
    res.json({ user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ── DELETE /api/auth/me ───────────────────────────────────
const deleteMe = async (req, res) => {
  try {
    await User.findByIdAndUpdate(req.user._id, {
      isDeleted:  true,
      deletedAt:  new Date(),
      deletedBy:  req.user._id,
      name:       'Deleted User',
      email:      null,
      phone:      null,
      pushToken:  null,
      avatar:     null,
    });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ── POST /api/auth/register-owner ────────────────────────
const registerAsOwner = async (req, res) => {
  try {
    if (req.user.role === "admin")
      return res.status(400).json({ error: "Admins cannot become owners" });

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { role: "owner" },
      { new: true },
    );
    res.json({ user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ── POST /api/auth/add-email ──────────────────────────────
const addEmail = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: "Email is required" });

    const existing = await User.findOne({ email: email.toLowerCase(), isDeleted: { $ne: true } });
    if (existing && String(existing._id) !== String(req.user._id))
      return res.status(400).json({ error: "This email is already linked to another account" });

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { email: email.toLowerCase() },
      { new: true },
    );
    res.json({ success: true, user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ── POST /api/auth/add-phone/send ─────────────────────────
// Sends OTP to user's email to verify adding a phone number
const addPhoneSend = async (req, res) => {
  try {
    const { phone } = req.body;
    if (!phone) return res.status(400).json({ error: "Phone is required" });

    const cleaned = cleanPhone(phone);
    if (cleaned.length !== 10)
      return res.status(400).json({ error: "Enter valid 10-digit mobile number" });

    const existing = await User.findOne({ phone: cleaned, isDeleted: { $ne: true } });
    if (existing && String(existing._id) !== String(req.user._id))
      return res.status(400).json({ error: "This number is already linked to another account" });

    // OTP sent to user's email (SMS disabled)
    const userEmail = req.user.email;
    if (!userEmail)
      return res.status(400).json({ error: "Please add an email to your account first." });

    const otp = generateOTP();
    otpStore.set(`addphone_${req.user._id}`, {
      otp,
      phone: cleaned,
      expires: Date.now() + 10 * 60 * 1000,
      attempts: 0,
    });

    // Use addPhoneOtp template so user sees which number they're verifying
    const { mail: mailSender } = require("../config/email");
    await mailSender.addPhoneOtp({
      to:    userEmail,
      name:  req.user.name,
      otp,
      phone: `+91 ${cleaned.slice(0, 5)} ${cleaned.slice(5)}`,
    });

    res.json({
      success: true,
      message: `Verification code sent to ${maskEmail(userEmail)}`,
      ...(process.env.NODE_ENV === "development" && { devOtp: otp }),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ── POST /api/auth/add-phone/verify ──────────────────────
const addPhoneVerify = async (req, res) => {
  try {
    const { otp } = req.body;
    if (!otp) return res.status(400).json({ error: "OTP is required" });

    const stored = otpStore.get(`addphone_${req.user._id}`);
    if (!stored)
      return res.status(400).json({ error: "OTP expired. Request a new one." });
    if (Date.now() > stored.expires) {
      otpStore.delete(`addphone_${req.user._id}`);
      return res.status(400).json({ error: "OTP expired. Request a new one." });
    }
    if (stored.attempts >= 5) {
      otpStore.delete(`addphone_${req.user._id}`);
      return res.status(400).json({ error: "Too many attempts. Request a new OTP." });
    }
    if (stored.otp !== otp.toString()) {
      stored.attempts += 1;
      return res.status(400).json({ error: `Invalid OTP. ${5 - stored.attempts} attempts left.` });
    }

    otpStore.delete(`addphone_${req.user._id}`);
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { phone: stored.phone, phoneVerified: true },
      { new: true },
    );
    res.json({ success: true, user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ── POST /api/auth/register-email ────────────────────────
const registerEmail = async (req, res) => {
  try {
    const { name, email, password, phone } = req.body;
    if (!name || !email || !password)
      return res.status(400).json({ error: "Name, email and password are required" });
    if (password.length < 6)
      return res.status(400).json({ error: "Password must be at least 6 characters" });

    const existing = await User.findOne({ email: email.toLowerCase(), isDeleted: { $ne: true } });
    if (existing)
      return res.status(400).json({ error: "Email already registered — please sign in" });

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({
      firebaseUid:   `email_${email.toLowerCase()}_${Date.now()}`,
      name:          name.trim(),
      email:         email.toLowerCase(),
      passwordHash,
      ...(phone && { phone: cleanPhone(phone) }),
      emailVerified: true,
      phoneVerified: false,
      welcomeSent:   true,
      role:          "searcher",
    });

    mail.welcome({ to: user.email, name: user.name }).catch(() => {});
    const token = signToken(user._id);
    res.status(201).json({ success: true, isNewUser: true, needsPhone: true, token, user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ── POST /api/auth/login-email ────────────────────────────
const loginEmail = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password)
      return res.status(400).json({ error: "Email and password are required" });

    const user = await User.findOne({ email: email.toLowerCase(), isDeleted: { $ne: true } });
    if (!user || !user.passwordHash)
      return res.status(401).json({ error: "No account with this email — please sign up" });
    if (!user.isActive)
      return res.status(403).json({ error: "Account suspended. Contact support." });

    const match = await bcrypt.compare(password, user.passwordHash);
    if (!match) return res.status(401).json({ error: "Wrong password" });

    const token = signToken(user._id);
    res.json({
      success:    true,
      needsPhone: !user.phone || !user.phoneVerified,
      token,
      user,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ── POST /api/auth/forgot-password ───────────────────────
const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: "Email is required" });

    const user = await User.findOne({ email: email.toLowerCase(), isDeleted: { $ne: true } });
    if (!user)
      return res.json({ success: true, message: "If that email exists, a reset link has been sent." });

    if (!user.passwordHash)
      return res.status(400).json({
        error: "This account uses Google Sign-In. Please login with Google instead of a password.",
      });

    const token   = crypto.randomBytes(32).toString("hex");
    const expires = Date.now() + 60 * 60 * 1000; // 1 hour
    await User.findByIdAndUpdate(user._id, { resetToken: token, resetTokenExpires: expires });

    const resetUrl = `${process.env.FRONTEND_URL}/reset-password?token=${token}`;
    mail.passwordReset({ to: user.email, name: user.name, resetUrl }).catch(() => {});

    res.json({ success: true, message: "If that email exists, a reset link has been sent." });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// ── POST /api/auth/reset-password ────────────────────────
const resetPasswordToken = async (req, res) => {
  try {
    const { token, password } = req.body;
    if (!token || !password)
      return res.status(400).json({ error: "Token and password are required" });
    if (password.length < 6)
      return res.status(400).json({ error: "Password must be at least 6 characters" });

    const user = await User.findOne({
      resetToken:        token,
      resetTokenExpires: { $gt: Date.now() },
      isDeleted:         { $ne: true },
    });
    if (!user)
      return res.status(400).json({ error: "Reset link is invalid or has expired" });

    const passwordHash = await bcrypt.hash(password, 12);
    await User.findByIdAndUpdate(user._id, {
      passwordHash,
      resetToken:        null,
      resetTokenExpires: null,
    });

    res.json({ success: true, message: "Password updated. You can now sign in." });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

module.exports = {
  sendOTP,
  verifyOTP,
  completeProfile,
  checkOTP,
  addEmail,
  addPhoneSend,
  addPhoneVerify,
  registerEmail,
  loginEmail,
  forgotPassword,
  resetPasswordToken,
  getMe,
  updateMe,
  deleteMe,
  registerAsOwner,
};
