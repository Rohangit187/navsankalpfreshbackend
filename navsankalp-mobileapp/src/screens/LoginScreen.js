import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, ScrollView, ActivityIndicator, Alert,
  KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { COLORS, RADIUS, SHADOW_MD } from '../theme';
import { useAuth } from '../context/AuthContext';
import api from '../lib/api';

const RESEND_SECONDS = 30;

export default function LoginScreen({ navigation }) {
  const { login } = useAuth();

  const openPolicy = (type) => navigation.navigate('Policy', { type });

  // Tab: 'otp' | 'password'
  const [authMethod, setAuthMethod] = useState('otp');

  // ── OTP flow ──────────────────────────────────────────
  const [otpStep, setOtpStep]   = useState('email');  // email → otp → profile
  const [email, setEmail]       = useState('');
  const [otp, setOtp]           = useState('');
  const [name, setName]         = useState('');
  const [phone, setPhone]       = useState('');
  const [countdown, setCountdown] = useState(0);
  const [devOtp, setDevOtp]     = useState('');

  // ── Password flow ─────────────────────────────────────
  const [isSignup, setIsSignup]     = useState(false);
  const [pwEmail, setPwEmail]       = useState('');
  const [pwPassword, setPwPassword] = useState('');
  const [pwName, setPwName]         = useState('');
  const [pwPhone, setPwPhone]       = useState('');
  const [pwConfirm, setPwConfirm]   = useState('');
  const [pwStep, setPwStep]         = useState('form');  // form → otp
  const [pwOtp, setPwOtp]           = useState('');
  const [pwCountdown, setPwCountdown] = useState(0);
  const [pwDevOtp, setPwDevOtp]     = useState('');

  // ── Forgot password ────────────────────────────────────
  const [forgotMode, setForgotMode] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotDone, setForgotDone] = useState(false);

  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (countdown <= 0) return;
    const t = setTimeout(() => setCountdown(c => c - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  useEffect(() => {
    if (pwCountdown <= 0) return;
    const t = setTimeout(() => setPwCountdown(c => c - 1), 1000);
    return () => clearTimeout(t);
  }, [pwCountdown]);

  // ── OTP handlers ──────────────────────────────────────
  const handleSendOtp = async () => {
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      Alert.alert('Error', 'Enter a valid email address'); return;
    }
    setLoading(true);
    try {
      const data = await api.post('/auth/send-otp', { email: email.trim().toLowerCase() });
      if (data.devOtp) setDevOtp(data.devOtp);
      setCountdown(RESEND_SECONDS);
      setOtpStep('otp');
    } catch (e) { Alert.alert('Error', e.message); }
    setLoading(false);
  };

  const handleVerifyOtp = async () => {
    if (otp.trim().length < 6) { Alert.alert('Error', 'Enter 6-digit OTP'); return; }
    setLoading(true);
    try {
      const data = await api.post('/auth/verify-otp', { email: email.trim().toLowerCase(), otp: otp.trim() });
      if (data.token) {
        if (!data.user?.phone) {
          setOtpStep('profile');
          setLoading(false);
          return;
        }
        await login(data.token, data.user);
        setLoading(false);
        navigation.replace('Main');
        return;
      } else if (data.isNewUser) {
        setOtpStep('profile');
      }
    } catch (e) { Alert.alert('Error', e.message); }
    setLoading(false);
  };

  const handleCompleteProfile = async () => {
    if (!name.trim()) { Alert.alert('Error', 'Enter your full name'); return; }
    if (phone.length !== 10) { Alert.alert('Error', 'Enter valid 10-digit mobile number'); return; }
    setLoading(true);
    try {
      const data = await api.post('/auth/complete-profile', {
        email: email.trim().toLowerCase(), name: name.trim(), phone,
      });
      await login(data.token, data.user);
      setLoading(false);
      navigation.replace('Main');
      return;
    } catch (e) { Alert.alert('Error', e.message); }
    setLoading(false);
  };

  // ── Password handlers ─────────────────────────────────
  const handlePwSubmit = async () => {
    if (!pwEmail.trim() || !pwPassword) { Alert.alert('Error', 'Enter email and password'); return; }
    if (isSignup) {
      if (!pwName.trim()) { Alert.alert('Error', 'Enter your name'); return; }
      if (pwPassword.length < 6) { Alert.alert('Error', 'Password must be at least 6 characters'); return; }
      if (pwPassword !== pwConfirm) { Alert.alert('Error', 'Passwords do not match'); return; }
      if (pwPhone.length !== 10) { Alert.alert('Error', 'Enter valid 10-digit mobile number'); return; }
      setLoading(true);
      try {
        const data = await api.post('/auth/send-otp', { email: pwEmail.trim().toLowerCase() });
        if (data.devOtp) setPwDevOtp(data.devOtp);
        setPwCountdown(RESEND_SECONDS);
        setPwOtp('');
        setPwStep('otp');
      } catch (e) { Alert.alert('Error', e.message); }
      setLoading(false);
    } else {
      setLoading(true);
      try {
        const data = await api.post('/auth/login-email', { email: pwEmail.trim(), password: pwPassword });
        await login(data.token, data.user);
        setLoading(false);
        navigation.replace('Main');
        return;
      } catch (e) { Alert.alert('Error', e.message); }
      setLoading(false);
    }
  };

  const handlePwOtpVerify = async () => {
    if (pwOtp.length < 6) { Alert.alert('Error', 'Enter 6-digit OTP'); return; }
    setLoading(true);
    try {
      await api.post('/auth/check-otp', { email: pwEmail.trim().toLowerCase(), otp: pwOtp });
      const data = await api.post('/auth/register-email', {
        email: pwEmail.trim(), password: pwPassword, name: pwName, phone: pwPhone,
      });
      await login(data.token, data.user);
      setLoading(false);
      navigation.replace('Main');
      return;
    } catch (e) { Alert.alert('Error', e.message); }
    setLoading(false);
  };

  const handlePwOtpResend = async () => {
    setLoading(true);
    try {
      const data = await api.post('/auth/send-otp', { email: pwEmail.trim().toLowerCase() });
      if (data.devOtp) setPwDevOtp(data.devOtp);
      setPwCountdown(RESEND_SECONDS);
      setPwOtp('');
    } catch (e) { Alert.alert('Error', e.message); }
    setLoading(false);
  };

  const resetOtpFlow = () => {
    setOtpStep('email'); setOtp(''); setDevOtp(''); setCountdown(0);
  };

  const switchTab = (tab) => {
    setAuthMethod(tab);
    resetOtpFlow();
    setPwStep('form'); setPwOtp(''); setPwDevOtp(''); setPwCountdown(0);
    setForgotMode(false); setForgotDone(false);
  };

  const handleForgotPassword = async () => {
    const em = forgotEmail.trim().toLowerCase();
    if (!em) { Alert.alert('Required', 'Enter your email address.'); return; }
    setLoading(true);
    try {
      await api.post('/auth/forgot-password', { email: em });
      setForgotDone(true);
    } catch (e) { Alert.alert('Error', e.message); }
    setLoading(false);
  };

  /* ── header text ── */
  const headerTitle =
    authMethod === 'otp'
      ? otpStep === 'email' ? 'Login or Sign Up'
        : otpStep === 'otp' ? 'Enter OTP'
        : 'Create Account'
      : pwStep === 'otp' ? 'Verify Email'
        : isSignup ? 'Create Account' : 'Sign In';

  const headerSub =
    authMethod === 'otp'
      ? otpStep === 'email' ? 'Enter your email to receive a one-time code'
        : otpStep === 'otp' ? `OTP sent to ${email}`
        : 'Just one more step'
      : pwStep === 'otp' ? `OTP sent to ${pwEmail}`
        : isSignup ? 'Sign up with your email address' : 'Welcome back!';

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">

        {/* Logo hero */}
        <LinearGradient colors={['#1a2472', '#4a1fa8']} style={styles.logoBox}>
          <Text style={styles.logo}>Navs<Text style={{ color: COLORS.orange }}>ankalp</Text></Text>
          <Text style={styles.tagline}>Jaipur's Trusted Business Platform</Text>
          <Text style={styles.taglineSub}>Dil se Dhondo, Yahi Mile</Text>
        </LinearGradient>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>{headerTitle}</Text>
          <Text style={styles.cardSub}>{headerSub}</Text>

          {/* Tabs — only on first screen of each flow */}
          {((authMethod === 'otp' && otpStep === 'email') || (authMethod === 'password' && pwStep === 'form')) && (
            <View style={styles.tabs}>
              <TouchableOpacity style={[styles.tab, authMethod === 'otp' && styles.tabActive]} onPress={() => switchTab('otp')}>
                <Text style={[styles.tabText, authMethod === 'otp' && styles.tabTextActive]}>✉️ Email OTP</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.tab, authMethod === 'password' && styles.tabActive]} onPress={() => switchTab('password')}>
                <Text style={[styles.tabText, authMethod === 'password' && styles.tabTextActive]}>🔑 Password</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* ── OTP FLOW ── */}
          {authMethod === 'otp' && (
            <>
              {otpStep === 'email' && (
                <>
                  <InputField label="Email Address" placeholder="you@example.com" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
                  <PrimaryBtn label="Send OTP →" loading={loading} onPress={handleSendOtp} />
                </>
              )}

              {otpStep === 'otp' && (
                <>
                  <InputField label="Enter 6-digit OTP" placeholder="• • • • • •" value={otp}
                    onChangeText={t => setOtp(t.replace(/\D/g, '').slice(0, 6))}
                    keyboardType="number-pad" maxLength={6} otp />
                  {devOtp ? <Text style={styles.devHint}>🛠 Dev OTP: {devOtp}</Text> : null}
                  <PrimaryBtn label="Verify OTP →" loading={loading} onPress={handleVerifyOtp} disabled={otp.length < 6} />
                  <View style={styles.resendRow}>
                    <TouchableOpacity onPress={resetOtpFlow}>
                      <Text style={styles.backText}>← Change email</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={handleSendOtp} disabled={countdown > 0 || loading}>
                      <Text style={[styles.resendText, countdown > 0 && styles.resendDisabled]}>
                        {countdown > 0 ? `Resend in ${countdown}s` : 'Resend OTP'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </>
              )}

              {otpStep === 'profile' && (
                <>
                  <View style={styles.newBadge}><Text style={styles.newBadgeText}>🎉 Welcome! Create your free account</Text></View>
                  <InputField label="Your Full Name *" placeholder="e.g. Rahul Sharma" value={name} onChangeText={setName} />
                  <InputField label="Mobile Number *" placeholder="10-digit mobile number" value={phone}
                    onChangeText={t => setPhone(t.replace(/\D/g, '').slice(0, 10))} keyboardType="phone-pad" />
                  <PrimaryBtn label="Continue →" loading={loading} onPress={handleCompleteProfile}
                    disabled={!name.trim() || phone.length !== 10} />
                </>
              )}
            </>
          )}

          {/* ── PASSWORD FLOW ── */}
          {authMethod === 'password' && (
            <>
              {/* Forgot password mode */}
              {forgotMode && (
                <>
                  {forgotDone ? (
                    <View style={styles.forgotDoneBox}>
                      <Text style={styles.forgotDoneIcon}>✉️</Text>
                      <Text style={styles.forgotDoneTitle}>Check your email</Text>
                      <Text style={styles.forgotDoneSub}>A password reset link has been sent to {forgotEmail}. Open it in your browser to set a new password.</Text>
                    </View>
                  ) : (
                    <>
                      <InputField label="Email Address *" placeholder="you@example.com" value={forgotEmail} onChangeText={setForgotEmail} keyboardType="email-address" autoCapitalize="none" />
                      <PrimaryBtn label="Send Reset Link →" loading={loading} onPress={handleForgotPassword} />
                    </>
                  )}
                  <TouchableOpacity style={styles.backRow} onPress={() => { setForgotMode(false); setForgotDone(false); setForgotEmail(''); }}>
                    <Text style={styles.backText}>← Back to sign in</Text>
                  </TouchableOpacity>
                </>
              )}

              {!forgotMode && pwStep === 'form' && (
                <>
                  {isSignup && (
                    <InputField label="Full Name *" placeholder="e.g. Rahul Sharma" value={pwName} onChangeText={setPwName} />
                  )}
                  <InputField label="Email Address *" placeholder="you@example.com" value={pwEmail} onChangeText={setPwEmail} keyboardType="email-address" autoCapitalize="none" />
                  <InputField label="Password *" placeholder={isSignup ? 'Min 6 characters' : 'Your password'} value={pwPassword} onChangeText={setPwPassword} secureTextEntry />
                  {isSignup && (
                    <>
                      <InputField label="Confirm Password *" placeholder="Re-enter password" value={pwConfirm} onChangeText={setPwConfirm} secureTextEntry />
                      <InputField label="Mobile Number *" placeholder="10-digit mobile number" value={pwPhone}
                        onChangeText={t => setPwPhone(t.replace(/\D/g, '').slice(0, 10))} keyboardType="phone-pad" />
                    </>
                  )}
                  <PrimaryBtn label={isSignup ? 'Send OTP to Verify →' : 'Sign In →'} loading={loading} onPress={handlePwSubmit} />
                  {!isSignup && (
                    <TouchableOpacity style={styles.forgotRow} onPress={() => { setForgotMode(true); setForgotEmail(pwEmail); }}>
                      <Text style={styles.forgotText}>Forgot password?</Text>
                    </TouchableOpacity>
                  )}
                  <View style={styles.switchRow}>
                    <Text style={styles.switchText}>
                      {isSignup ? 'Already have an account? ' : 'New to Navsankalp? '}
                    </Text>
                    <TouchableOpacity onPress={() => setIsSignup(s => !s)}>
                      <Text style={styles.switchBtn}>{isSignup ? 'Sign in' : 'Create account'}</Text>
                    </TouchableOpacity>
                  </View>
                </>
              )}

              {!forgotMode && pwStep === 'otp' && (
                <>
                  <InputField label="Enter 6-digit OTP" placeholder="• • • • • •" value={pwOtp}
                    onChangeText={t => setPwOtp(t.replace(/\D/g, '').slice(0, 6))}
                    keyboardType="number-pad" maxLength={6} otp />
                  {pwDevOtp ? <Text style={styles.devHint}>🛠 Dev OTP: {pwDevOtp}</Text> : null}
                  <PrimaryBtn label="Verify & Create Account →" loading={loading} onPress={handlePwOtpVerify} disabled={pwOtp.length < 6} />
                  <View style={styles.resendRow}>
                    <TouchableOpacity onPress={() => { setPwStep('form'); setPwOtp(''); }}>
                      <Text style={styles.backText}>← Change details</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={handlePwOtpResend} disabled={pwCountdown > 0 || loading}>
                      <Text style={[styles.resendText, pwCountdown > 0 && styles.resendDisabled]}>
                        {pwCountdown > 0 ? `Resend in ${pwCountdown}s` : 'Resend OTP'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </>
              )}
            </>
          )}

          <Text style={styles.terms}>
            By continuing, you agree to our{' '}
            <Text style={styles.termsLink} onPress={() => openPolicy('terms')}>Terms & Conditions</Text>
            {' '}and{' '}
            <Text style={styles.termsLink} onPress={() => openPolicy('privacy')}>Privacy Policy</Text>
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

/* ── Reusable sub-components ── */
function InputField({ label, placeholder, value, onChangeText, keyboardType, autoCapitalize, secureTextEntry, maxLength, otp }) {
  return (
    <View style={styles.inputWrap}>
      <Text style={styles.inputLabel}>{label}</Text>
      <TextInput
        style={[styles.input, otp && styles.otpInput]}
        placeholder={placeholder}
        placeholderTextColor={COLORS.muted}
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize || 'none'}
        secureTextEntry={secureTextEntry}
        maxLength={maxLength}
        autoCorrect={false}
      />
    </View>
  );
}

function PrimaryBtn({ label, loading, onPress, disabled }) {
  const handlePress = () => {
    if (!disabled && !loading) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    onPress?.();
  };
  return (
    <TouchableOpacity
      style={[styles.btn, (disabled || loading) && styles.btnDisabled]}
      onPress={handlePress}
      disabled={loading || disabled}
      activeOpacity={0.82}
    >
      {loading
        ? <ActivityIndicator color={COLORS.white} />
        : <Text style={styles.btnText}>{label}</Text>}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  safe:       { flex: 1, backgroundColor: COLORS.bg },
  container:  { flexGrow: 1 },
  logoBox:    { padding: 40, alignItems: 'center', paddingBottom: 48 },
  logo:       { fontSize: 36, fontWeight: '800', color: COLORS.white, letterSpacing: -0.5 },
  tagline:    { fontSize: 13, color: 'rgba(255,255,255,0.7)', marginTop: 6 },
  taglineSub: { fontSize: 11, color: 'rgba(255,255,255,0.45)', marginTop: 3, fontStyle: 'italic' },

  card:       { backgroundColor: COLORS.white, margin: 16, marginTop: -24, borderRadius: 20, padding: 24, ...SHADOW_MD },
  cardTitle:  { fontSize: 20, fontWeight: '800', color: COLORS.navy, marginBottom: 4 },
  cardSub:    { fontSize: 13, color: COLORS.muted, marginBottom: 16, lineHeight: 19 },

  tabs:       { flexDirection: 'row', borderRadius: RADIUS.md, backgroundColor: COLORS.bg, padding: 4, marginBottom: 20, gap: 4 },
  tab:        { flex: 1, paddingVertical: 9, alignItems: 'center', borderRadius: RADIUS.sm },
  tabActive:  { backgroundColor: COLORS.white, ...SHADOW_MD },
  tabText:    { fontSize: 13, color: COLORS.muted, fontWeight: '600' },
  tabTextActive:{ color: COLORS.navy, fontWeight: '800' },

  inputWrap:  { marginBottom: 14 },
  inputLabel: { fontSize: 11, fontWeight: '700', color: COLORS.navy, marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.3 },
  input:      { borderWidth: 1.5, borderColor: COLORS.border, borderRadius: RADIUS.sm, padding: 14, fontSize: 15, color: COLORS.text, backgroundColor: COLORS.bg },
  otpInput:   { fontSize: 26, textAlign: 'center', letterSpacing: 10, fontWeight: '800' },

  btn:        { backgroundColor: COLORS.orange, borderRadius: RADIUS.md, padding: 15, alignItems: 'center', marginTop: 4 },
  btnDisabled:{ opacity: 0.5 },
  btnText:    { color: COLORS.white, fontWeight: '800', fontSize: 15 },

  resendRow:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 14 },
  backText:   { fontSize: 13, color: COLORS.muted },
  resendText: { fontSize: 13, color: COLORS.orange, fontWeight: '600' },
  resendDisabled:{ color: COLORS.muted },

  switchRow:  { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: 16 },
  switchText: { fontSize: 13, color: COLORS.muted },
  switchBtn:  { fontSize: 13, color: COLORS.orange, fontWeight: '700' },

  newBadge:   { backgroundColor: '#f0fdf4', borderRadius: RADIUS.sm, padding: 12, marginBottom: 16, borderWidth: 1, borderColor: '#bbf7d0' },
  newBadgeText:{ fontSize: 13, color: '#15803d', fontWeight: '600', textAlign: 'center' },

  devHint:    { fontSize: 12, color: '#7C3AED', backgroundColor: '#f3f0ff', padding: 8, borderRadius: RADIUS.sm, marginBottom: 10, textAlign: 'center' },

  terms:      { fontSize: 11, color: COLORS.muted, textAlign: 'center', marginTop: 20, lineHeight: 18 },
  termsLink:  { color: COLORS.orange, fontWeight: '700' },

  forgotRow:     { alignItems: 'center', marginTop: 8, marginBottom: 4 },
  forgotText:    { fontSize: 13, color: COLORS.orange, fontWeight: '600' },
  backRow:       { alignItems: 'center', marginTop: 14 },

  forgotDoneBox: { backgroundColor: '#f0fdf4', borderRadius: RADIUS.md, padding: 20, alignItems: 'center', gap: 8, marginBottom: 8, borderWidth: 1, borderColor: '#bbf7d0' },
  forgotDoneIcon:{ fontSize: 36 },
  forgotDoneTitle:{ fontSize: 16, fontWeight: '800', color: '#15803d' },
  forgotDoneSub: { fontSize: 13, color: '#166534', textAlign: 'center', lineHeight: 19 },
});
