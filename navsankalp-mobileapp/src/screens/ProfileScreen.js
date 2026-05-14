import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView, Alert,
  TextInput, ActivityIndicator, Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { COLORS, RADIUS, SHADOW, SHADOW_MD } from '../theme';
import { useAuth } from '../context/AuthContext';
import api from '../lib/api';

const MenuItem = ({ icon, label, sub, onPress, danger, tint, rightBadge }) => (
  <TouchableOpacity
    style={styles.menuItem}
    onPress={() => { Haptics.selectionAsync(); onPress?.(); }}
    activeOpacity={0.7}
  >
    <LinearGradient
      colors={danger ? ['#fee2e2', '#fecaca'] : tint ? [tint + '25', tint + '10'] : ['#EEF2FF', '#E0E7FF']}
      style={styles.menuIconWrap}
    >
      <Ionicons name={icon} size={18} color={danger ? COLORS.red : tint || COLORS.navy} />
    </LinearGradient>
    <View style={{ flex: 1 }}>
      <Text style={[styles.menuLabel, danger && { color: COLORS.red }, tint && { color: tint }]}>{label}</Text>
      {sub ? <Text style={styles.menuSub}>{sub}</Text> : null}
    </View>
    {rightBadge ? (
      <View style={styles.menuBadge}><Text style={styles.menuBadgeText}>{rightBadge}</Text></View>
    ) : !danger ? (
      <Ionicons name="chevron-forward" size={16} color={COLORS.border} />
    ) : null}
  </TouchableOpacity>
);

export default function ProfileScreen({ navigation }) {
  const { user, token, logout, isAdmin, isOwner, refreshUser } = useAuth();

  const [editing,   setEditing]   = useState(false);
  const [editName,  setEditName]  = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [saving,    setSaving]    = useState(false);

  const startEdit = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setEditName(user.name || '');
    setEditPhone(user.phone || '');
    setEditing(true);
  };

  const saveProfile = async () => {
    if (!editName.trim()) { Alert.alert('Required', 'Name cannot be empty.'); return; }
    setSaving(true);
    try {
      await api.put('/auth/me', { name: editName.trim(), phone: editPhone.trim() || undefined });
      await refreshUser();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setEditing(false);
    } catch (e) { Alert.alert('Error', e.message); }
    setSaving(false);
  };

  const handleLogout = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Logout', style: 'destructive', onPress: logout },
    ]);
  };

  const handleDeleteAccount = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    Alert.alert(
      'Delete Account',
      'This will permanently delete your account and all personal data. Booking history will be anonymised. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete My Account',
          style: 'destructive',
          onPress: () => {
            Alert.alert(
              'Are you absolutely sure?',
              'Your account will be gone forever.',
              [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Yes, Delete',
                  style: 'destructive',
                  onPress: async () => {
                    try { await api.delete('/auth/me'); } catch (_) {}
                    logout();
                  },
                },
              ],
            );
          },
        },
      ],
    );
  };

  if (!user) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>
          <LinearGradient colors={['#0f1a3e', '#1B3A6B', '#2a5298']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.guestHero}>
            <View style={styles.guestAvatarWrap}>
              <Ionicons name="person-circle-outline" size={64} color="rgba(255,255,255,0.5)" />
            </View>
            <Text style={styles.guestTitle}>Welcome to Navsankalp</Text>
            <Text style={styles.guestSub}>Login to access your bookings, saved businesses, and more</Text>
            <TouchableOpacity style={styles.loginBtn} onPress={() => navigation.navigate('Login')} activeOpacity={0.85}>
              <LinearGradient colors={[COLORS.orange, '#f97316']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.loginBtnGrad}>
                <Text style={styles.loginBtnText}>Login / Sign Up</Text>
                <Ionicons name="arrow-forward" size={16} color={COLORS.white} />
              </LinearGradient>
            </TouchableOpacity>
          </LinearGradient>
          <View style={{ padding: 16, gap: 12 }}>
            <View style={styles.card}>
              <MenuItem icon="search-outline"   label="Browse Businesses" onPress={() => navigation.navigate('Search', {})} />
              <MenuItem icon="navigate-outline" label="Find Nearby"       onPress={() => navigation.navigate('Nearby')} />
            </View>
            <View style={styles.card}>
              <MenuItem icon="document-text-outline" label="Terms & Conditions" sub="Usage rules and platform policies"     onPress={() => navigation.navigate('Policy', { type: 'terms' })} />
              <MenuItem icon="shield-outline"        label="Privacy Policy"     sub="How we collect and protect your data" onPress={() => navigation.navigate('Policy', { type: 'privacy' })} />
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  const roleLabel = isAdmin ? 'Admin' : isOwner ? 'Business Owner' : 'Member';
  const roleGrad  = isAdmin ? ['#dc2626', '#b91c1c'] : isOwner ? [COLORS.orange, '#f97316'] : ['#4b5563', '#6b7280'];

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView showsVerticalScrollIndicator={false} automaticallyAdjustKeyboardInsets={true}>
        {/* Hero */}
        <LinearGradient colors={['#0f1a3e', '#1B3A6B', '#2a5298']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarLetter}>{(user.name || user.email || '?')[0].toUpperCase()}</Text>
          </View>
          <Text style={styles.userName}>{user.name || 'User'}</Text>
          {user.email ? <Text style={styles.userEmail}>{user.email}</Text> : null}
          <LinearGradient colors={roleGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.roleBadge}>
            <Text style={styles.roleText}>
              {isAdmin ? '🛡 ' : isOwner ? '📊 ' : '👤 '}{roleLabel}
            </Text>
          </LinearGradient>
          <TouchableOpacity style={styles.editHeroBtn} onPress={startEdit} activeOpacity={0.8}>
            <Ionicons name="create-outline" size={14} color="rgba(255,255,255,0.85)" />
            <Text style={styles.editHeroBtnText}>Edit Profile</Text>
          </TouchableOpacity>
        </LinearGradient>

        <View style={styles.body}>
          {/* Account Details */}
          <Text style={styles.sectionLabel}>Account Details</Text>
          {editing ? (
            <View style={styles.card}>
              <View style={styles.editRow}>
                <View style={styles.detailIcon}><Ionicons name="person-outline" size={17} color={COLORS.navy} /></View>
                <View style={{ flex: 1, gap: 5 }}>
                  <Text style={styles.detailLabel}>Full Name</Text>
                  <TextInput
                    style={styles.editInput}
                    value={editName}
                    onChangeText={setEditName}
                    placeholder="Your full name"
                    placeholderTextColor={COLORS.muted}
                    autoFocus
                  />
                </View>
              </View>
              <View style={styles.editRow}>
                <View style={styles.detailIcon}><Ionicons name="phone-portrait-outline" size={17} color={COLORS.navy} /></View>
                <View style={{ flex: 1, gap: 5 }}>
                  <Text style={styles.detailLabel}>Mobile</Text>
                  <TextInput
                    style={styles.editInput}
                    value={editPhone}
                    onChangeText={t => setEditPhone(t.replace(/\D/g, '').slice(0, 10))}
                    placeholder="10-digit mobile number"
                    placeholderTextColor={COLORS.muted}
                    keyboardType="phone-pad"
                    maxLength={10}
                  />
                </View>
              </View>
              <View style={styles.editActions}>
                <TouchableOpacity style={styles.cancelEditBtn} onPress={() => setEditing(false)}>
                  <Text style={styles.cancelEditText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.saveEditBtnWrap} onPress={saveProfile} disabled={saving} activeOpacity={0.85}>
                  <LinearGradient colors={[COLORS.orange, '#f97316']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.saveEditBtn}>
                    {saving
                      ? <ActivityIndicator color="#fff" size="small" />
                      : <Text style={styles.saveEditText}>Save Changes</Text>
                    }
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={styles.card}>
              <View style={styles.detailRow}>
                <View style={styles.detailIcon}><Ionicons name="person-outline" size={17} color={COLORS.navy} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.detailLabel}>Full Name</Text>
                  <Text style={styles.detailValue}>{user.name || '—'}</Text>
                </View>
              </View>
              {user.email && (
                <View style={styles.detailRow}>
                  <View style={styles.detailIcon}><Ionicons name="mail-outline" size={17} color={COLORS.navy} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.detailLabel}>Email</Text>
                    <Text style={styles.detailValue}>{user.email}</Text>
                  </View>
                </View>
              )}
              {user.phone && (
                <View style={styles.detailRow}>
                  <View style={styles.detailIcon}><Ionicons name="phone-portrait-outline" size={17} color={COLORS.navy} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.detailLabel}>Mobile</Text>
                    <Text style={styles.detailValue}>+91 {user.phone}</Text>
                  </View>
                </View>
              )}
            </View>
          )}

          {/* My Activity */}
          <Text style={styles.sectionLabel}>My Activity</Text>
          <View style={styles.card}>
            <MenuItem icon="calendar-outline"  label="My Bookings"      sub="View and manage appointments"    onPress={() => navigation.navigate('MyBookings')} />
            <MenuItem icon="bookmark-outline"  label="Saved Businesses" sub="Your saved listings"             onPress={() => navigation.navigate('MyBookings', { tab: 'saved' })} />
            <MenuItem icon="pricetag-outline"  label="Offers & Deals"   sub="Browse exclusive deals near you" onPress={() => navigation.navigate('Offers')} tint={COLORS.orange} />
            {(isOwner || isAdmin) && (
              <MenuItem icon="bar-chart-outline" label="My Business Dashboard" sub="Leads, bookings & analytics" onPress={() => navigation.navigate('Business')} tint={COLORS.orange} />
            )}
            {!isOwner && !isAdmin && (
              <MenuItem icon="storefront-outline" label="List Your Business" sub="Register your business on Navsankalp" tint={COLORS.orange} onPress={() => Linking.openURL(`https://navsankalp.com/list-your-business?ns_token=${token}`)} />
            )}
          </View>

          {/* Legal */}
          <Text style={styles.sectionLabel}>Legal</Text>
          <View style={styles.card}>
            <MenuItem icon="document-text-outline" label="Terms & Conditions" sub="Usage rules and platform policies" onPress={() => navigation.navigate('Policy', { type: 'terms' })} />
            <MenuItem icon="shield-outline"        label="Privacy Policy"     sub="How we collect and protect your data" onPress={() => navigation.navigate('Policy', { type: 'privacy' })} />
          </View>

          {/* Danger zone */}
          <View style={[styles.card, { marginBottom: 32 }]}>
            <MenuItem icon="log-out-outline" label="Logout"         danger onPress={handleLogout} />
            <MenuItem icon="trash-outline"   label="Delete Account" danger onPress={handleDeleteAccount} />
          </View>

          <Text style={styles.version}>Navsankalp v1.0.0 · Made with ❤️ for Jaipur</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },

  /* Guest */
  guestHero:      { alignItems: 'center', padding: 44, paddingTop: 56, gap: 14 },
  guestAvatarWrap:{ width: 96, height: 96, borderRadius: 48, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  guestTitle:     { fontSize: 22, fontWeight: '900', color: COLORS.white, textAlign: 'center' },
  guestSub:       { fontSize: 13, color: 'rgba(255,255,255,0.6)', textAlign: 'center', lineHeight: 20 },
  loginBtn:       { borderRadius: RADIUS.lg, overflow: 'hidden', marginTop: 8, width: '100%' },
  loginBtnGrad:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 16 },
  loginBtnText:   { color: COLORS.white, fontWeight: '800', fontSize: 15 },

  /* Hero */
  hero:        { alignItems: 'center', padding: 32, paddingBottom: 32 },
  avatarCircle:{ width: 84, height: 84, borderRadius: 42, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center', marginBottom: 14, borderWidth: 2.5, borderColor: 'rgba(255,255,255,0.35)' },
  avatarLetter:{ color: COLORS.white, fontSize: 34, fontWeight: '900' },
  userName:    { fontSize: 22, fontWeight: '900', color: COLORS.white },
  userEmail:   { fontSize: 13, color: 'rgba(255,255,255,0.6)', marginTop: 4 },
  roleBadge:   { marginTop: 12, borderRadius: RADIUS.full, paddingHorizontal: 16, paddingVertical: 5 },
  roleText:    { color: COLORS.white, fontWeight: '800', fontSize: 12 },

  editHeroBtn:     { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 14, backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: RADIUS.full, paddingHorizontal: 16, paddingVertical: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)' },
  editHeroBtnText: { color: 'rgba(255,255,255,0.9)', fontSize: 12, fontWeight: '700' },

  /* Body */
  body:         { padding: 16, gap: 6 },
  sectionLabel: { fontSize: 11, fontWeight: '800', color: COLORS.muted, textTransform: 'uppercase', letterSpacing: 0.7, marginTop: 14, marginBottom: 8, paddingLeft: 4 },
  card:         { backgroundColor: COLORS.white, borderRadius: RADIUS.lg, overflow: 'hidden', ...SHADOW },

  /* Account detail rows */
  detailRow:  { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 15, borderBottomWidth: 1, borderColor: COLORS.border },
  detailIcon: { width: 38, height: 38, borderRadius: RADIUS.md, backgroundColor: '#EEF2FF', alignItems: 'center', justifyContent: 'center' },
  detailLabel:{ fontSize: 10, fontWeight: '700', color: COLORS.muted, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 3 },
  detailValue:{ fontSize: 15, color: COLORS.text, fontWeight: '600' },

  /* Menu items */
  menuItem:    { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 15, borderBottomWidth: 1, borderColor: COLORS.border },
  menuIconWrap:{ width: 38, height: 38, borderRadius: RADIUS.md, alignItems: 'center', justifyContent: 'center' },
  menuLabel:   { fontSize: 14, color: COLORS.text, fontWeight: '700' },
  menuSub:     { fontSize: 11, color: COLORS.muted, marginTop: 2, lineHeight: 16 },
  menuBadge:   { backgroundColor: COLORS.orange, borderRadius: RADIUS.full, paddingHorizontal: 8, paddingVertical: 3 },
  menuBadgeText: { color: COLORS.white, fontSize: 10, fontWeight: '800' },

  /* Edit form */
  editRow:    { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 15, borderBottomWidth: 1, borderColor: COLORS.border },
  editInput:  { backgroundColor: COLORS.bg, borderWidth: 1.5, borderColor: COLORS.border, borderRadius: RADIUS.md, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: COLORS.text },
  editActions:{ flexDirection: 'row', gap: 10, padding: 14 },
  cancelEditBtn:  { flex: 1, alignItems: 'center', paddingVertical: 11, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: COLORS.border },
  cancelEditText: { fontSize: 14, fontWeight: '700', color: COLORS.muted },
  saveEditBtnWrap:{ flex: 1, borderRadius: RADIUS.md, overflow: 'hidden' },
  saveEditBtn:    { alignItems: 'center', paddingVertical: 11 },
  saveEditText:   { fontSize: 14, fontWeight: '800', color: COLORS.white },

  version: { textAlign: 'center', color: COLORS.muted, fontSize: 11, marginTop: 8, marginBottom: 8 },
});
