import React, { useEffect, useState } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, Image,
  StyleSheet, ActivityIndicator, Alert, Linking, RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { COLORS, RADIUS, SHADOW, SHADOW_MD } from '../theme';
import { useAuth } from '../context/AuthContext';
import { SkeletonList } from '../components/SkeletonCard';
import api from '../lib/api';

const BIZ_COLORS = ['#1B3A6B', '#C026D3', '#0F6E56', '#7C3AED', '#E8763A'];

const STATUS_CONFIG = {
  pending:   { bg: '#FEF9C3', text: '#92400E', border: '#FDE68A', dot: '#F59E0B',  label: 'Pending' },
  confirmed: { bg: '#DCFCE7', text: '#166534', border: '#86EFAC', dot: '#22C55E',  label: 'Confirmed' },
  cancelled: { bg: '#FEE2E2', text: '#991B1B', border: '#FCA5A5', dot: '#EF4444',  label: 'Cancelled' },
  completed: { bg: '#E0E7FF', text: '#3730A3', border: '#A5B4FC', dot: '#6366F1',  label: 'Completed' },
};

const STATUS_FILTERS = ['all', 'pending', 'confirmed', 'cancelled', 'completed'];

export default function MyBookingsScreen({ navigation, route }) {
  const { user } = useAuth();
  const [tab, setTab]               = useState(route?.params?.tab || 'bookings');
  const [bookings, setBookings]     = useState([]);
  const [saved, setSaved]           = useState([]);
  const [loading, setLoading]       = useState(true);
  const [filter, setFilter]         = useState('all');
  const [cancelling, setCancelling] = useState(null);
  const [unsaving, setUnsaving]     = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => { if (user) fetchAll(); }, []);

  const fetchAll = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const [bData, sData] = await Promise.all([
        api.get('/user/bookings'),
        api.get('/listings/user/saved'),
      ]);
      setBookings(bData.bookings || []);
      setSaved(sData.listings || []);
    } catch (_) {}
    setLoading(false);
    setRefreshing(false);
  };

  const cancel = (id) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    Alert.alert('Cancel Booking', 'Are you sure you want to cancel this appointment?', [
      { text: 'Keep It', style: 'cancel' },
      {
        text: 'Cancel Booking', style: 'destructive',
        onPress: async () => {
          setCancelling(id);
          try {
            await api.delete(`/user/bookings/${id}`);
            setBookings(prev => prev.map(b => b._id === id ? { ...b, status: 'cancelled' } : b));
          } catch (e) { Alert.alert('Error', e.message); }
          setCancelling(null);
        },
      },
    ]);
  };

  const unsave = async (id) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setUnsaving(id);
    try {
      await api.post(`/listings/${id}/save`);
      setSaved(prev => prev.filter(l => l._id !== id));
    } catch (_) {}
    setUnsaving(null);
  };

  const callBiz = (phone) => {
    if (phone) { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); Linking.openURL(`tel:${phone}`); }
    else Alert.alert('No phone number available');
  };
  const waBiz = (phone, wa) => {
    const num = (wa || phone || '').replace(/\D/g, '');
    if (num) { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); Linking.openURL(`https://wa.me/91${num}`); }
    else Alert.alert('No phone number available');
  };

  const switchTab = (t) => {
    Haptics.selectionAsync();
    setTab(t);
  };

  if (!user) {
    return (
      <SafeAreaView style={styles.safe} edges={['bottom']}>
        <View style={styles.center}>
          <View style={styles.emptyIcon}><Text style={{ fontSize: 36 }}>📋</Text></View>
          <Text style={styles.emptyTitle}>Login to see your bookings</Text>
          <Text style={styles.emptySub}>Your appointments and saved businesses will appear here</Text>
          <TouchableOpacity style={styles.loginBtn} onPress={() => navigation.navigate('Login')} activeOpacity={0.85}>
            <LinearGradient colors={[COLORS.orange, '#f97316']} style={styles.loginBtnGrad}>
              <Text style={styles.loginBtnText}>Login / Sign Up</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  if (loading) return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.tabBar}>
        <View style={[styles.tabItem, tab === 'bookings' && styles.tabItemOn]}>
          <Text style={[styles.tabLabel, tab === 'bookings' && styles.tabLabelOn]}>Bookings</Text>
        </View>
        <View style={[styles.tabItem, tab === 'saved' && styles.tabItemOn]}>
          <Text style={[styles.tabLabel, tab === 'saved' && styles.tabLabelOn]}>Saved</Text>
        </View>
      </View>
      <View style={{ padding: 16 }}><SkeletonList count={4} /></View>
    </SafeAreaView>
  );

  const filtered = filter === 'all' ? bookings : bookings.filter(b => b.status === filter);

  return (
    <SafeAreaView style={styles.safe}>
      {/* Segmented tab bar */}
      <View style={styles.tabBarWrap}>
        <View style={styles.tabBar}>
          {[
            { key: 'bookings', label: 'Bookings', count: bookings.length, icon: 'calendar-outline' },
            { key: 'saved',    label: 'Saved',    count: saved.length,    icon: 'bookmark-outline' },
          ].map(t => (
            <TouchableOpacity key={t.key} style={[styles.tabItem, tab === t.key && styles.tabItemOn]} onPress={() => switchTab(t.key)} activeOpacity={0.8}>
              <Ionicons name={t.icon} size={15} color={tab === t.key ? COLORS.orange : COLORS.muted} />
              <Text style={[styles.tabLabel, tab === t.key && styles.tabLabelOn]}>
                {t.label}{t.count > 0 ? ` (${t.count})` : ''}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* ── BOOKINGS TAB ── */}
      {tab === 'bookings' && (
        <FlatList
          data={filtered}
          keyExtractor={b => b._id}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => fetchAll(true)} colors={[COLORS.orange]} tintColor={COLORS.orange} />}
          ListHeaderComponent={
            <View style={{ marginBottom: 4 }}>
              <Text style={styles.pageTitle}>My Appointments</Text>
              <FlatList
                horizontal
                data={STATUS_FILTERS}
                keyExtractor={f => f}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 7, paddingBottom: 14 }}
                renderItem={({ item: f }) => {
                  const cfg = STATUS_CONFIG[f];
                  return (
                    <TouchableOpacity
                      style={[styles.filterPill, filter === f && (cfg ? { backgroundColor: cfg.bg, borderColor: cfg.border } : styles.filterPillOn)]}
                      onPress={() => { Haptics.selectionAsync(); setFilter(f); }}
                    >
                      {cfg && filter === f && <View style={[styles.filterDot, { backgroundColor: cfg.dot }]} />}
                      <Text style={[styles.filterText, filter === f && (cfg ? { color: cfg.text } : styles.filterTextOn)]}>
                        {f === 'all' ? 'All' : cfg?.label || f}
                      </Text>
                    </TouchableOpacity>
                  );
                }}
              />
            </View>
          }
          renderItem={({ item: b, index: i }) => {
            const sc  = STATUS_CONFIG[b.status] || STATUS_CONFIG.pending;
            const col = BIZ_COLORS[i % BIZ_COLORS.length];
            const photo = b.listing?.photos?.[0]?.url;
            return (
              <View style={styles.card}>
                {/* Status accent top bar */}
                <View style={[styles.cardAccent, { backgroundColor: sc.dot }]} />

                {/* Biz row */}
                <View style={styles.cardBody}>
                  <View style={styles.bizRow}>
                    <View style={[styles.avatar, { backgroundColor: col }]}>
                      {photo
                        ? <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} borderRadius={12} resizeMode="cover" />
                        : <Text style={styles.avatarLetter}>{(b.listing?.name || 'B').charAt(0)}</Text>}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.bizName} numberOfLines={1}>{b.listing?.name || 'Business'}</Text>
                      {b.listing?.address?.city && <Text style={styles.bizSub}>{b.listing.address.city}</Text>}
                    </View>
                    <View style={[styles.badge, { backgroundColor: sc.bg, borderColor: sc.border }]}>
                      <View style={[styles.badgeDot, { backgroundColor: sc.dot }]} />
                      <Text style={[styles.badgeText, { color: sc.text }]}>{sc.label}</Text>
                    </View>
                  </View>

                  {/* Date/time + service */}
                  <View style={styles.dateBox}>
                    <View style={styles.dateBoxIcon}>
                      <Ionicons name="time-outline" size={14} color={COLORS.navy} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.dateVal}>{b.date} · {b.time}</Text>
                      {b.service && <Text style={styles.dateSub}>Service: {b.service}</Text>}
                      {b.notes   && <Text style={styles.dateSub}>Note: {b.notes}</Text>}
                    </View>
                  </View>

                  {/* Actions */}
                  <View style={styles.actions}>
                    <TouchableOpacity style={[styles.actionBtn, styles.callBtn]} onPress={() => callBiz(b.listing?.phone)} activeOpacity={0.8}>
                      <Ionicons name="call" size={14} color={COLORS.white} />
                      <Text style={styles.callBtnText}>Call</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.actionBtn, styles.waBtn]} onPress={() => waBiz(b.listing?.phone, b.listing?.whatsapp)} activeOpacity={0.8}>
                      <Ionicons name="logo-whatsapp" size={14} color={COLORS.white} />
                      <Text style={styles.waBtnText}>WhatsApp</Text>
                    </TouchableOpacity>
                    {b.status === 'pending' && (
                      <TouchableOpacity
                        style={[styles.actionBtn, styles.cancelBtn]}
                        disabled={cancelling === b._id}
                        onPress={() => cancel(b._id)}
                        activeOpacity={0.8}
                      >
                        {cancelling === b._id
                          ? <ActivityIndicator size="small" color={COLORS.red} />
                          : <><Ionicons name="close" size={14} color={COLORS.red} /><Text style={styles.cancelText}>Cancel</Text></>
                        }
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={styles.empty}>
              <View style={styles.emptyIcon}><Text style={{ fontSize: 36 }}>📋</Text></View>
              <Text style={styles.emptyTitle}>
                {filter === 'all' ? 'No bookings yet' : `No ${filter.charAt(0).toUpperCase() + filter.slice(1)} bookings`}
              </Text>
              <Text style={styles.emptySub}>
                {filter === 'all' ? 'Book a service and your appointments will appear here' : `You have no ${filter} bookings`}
              </Text>
              {filter === 'all' && (
                <TouchableOpacity style={styles.browseBtn} onPress={() => navigation.navigate('Main')} activeOpacity={0.85}>
                  <LinearGradient colors={[COLORS.orange, '#f97316']} style={styles.browseBtnGrad}>
                    <Text style={styles.browseBtnText}>Browse Businesses</Text>
                  </LinearGradient>
                </TouchableOpacity>
              )}
            </View>
          }
        />
      )}

      {/* ── SAVED TAB ── */}
      {tab === 'saved' && (
        <FlatList
          data={saved}
          keyExtractor={l => l._id}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => fetchAll(true)} colors={[COLORS.orange]} tintColor={COLORS.orange} />}
          ListHeaderComponent={<Text style={styles.pageTitle}>Saved Businesses</Text>}
          renderItem={({ item: l, index: i }) => {
            const col   = BIZ_COLORS[i % BIZ_COLORS.length];
            const photo = l.photos?.[0]?.url;
            return (
              <TouchableOpacity
                style={styles.card}
                onPress={() => navigation.navigate('ListingDetail', { id: l._id })}
                activeOpacity={0.88}
              >
                <View style={[styles.cardAccent, { backgroundColor: COLORS.orange }]} />
                <View style={styles.cardBody}>
                  <View style={styles.bizRow}>
                    <View style={[styles.avatar, { backgroundColor: col }]}>
                      {photo
                        ? <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} borderRadius={12} resizeMode="cover" />
                        : <Text style={styles.avatarLetter}>{(l.name || 'B').charAt(0)}</Text>}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.bizName} numberOfLines={1}>{l.name}</Text>
                      <Text style={styles.bizSub}>{[(l.subcategories?.[0] || l.subcategory), l.address?.city].filter(Boolean).join(' · ')}</Text>
                      {l.rating > 0 && (
                        <View style={styles.savedRatingRow}>
                          <Text style={styles.savedRating}>★ {l.rating?.toFixed(1)}</Text>
                          <Text style={styles.savedRatingCount}>({l.reviewCount} reviews)</Text>
                        </View>
                      )}
                    </View>
                    <TouchableOpacity
                      style={styles.removeBtn}
                      disabled={unsaving === l._id}
                      onPress={() => unsave(l._id)}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      {unsaving === l._id
                        ? <ActivityIndicator size="small" color={COLORS.muted} />
                        : <Ionicons name="bookmark" size={20} color={COLORS.orange} />
                      }
                    </TouchableOpacity>
                  </View>
                  <View style={styles.actions}>
                    <TouchableOpacity style={[styles.actionBtn, styles.callBtn]} onPress={() => callBiz(l.phone)} activeOpacity={0.8}>
                      <Ionicons name="call" size={14} color={COLORS.white} />
                      <Text style={styles.callBtnText}>Call</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.actionBtn, styles.waBtn]} onPress={() => waBiz(l.phone, l.whatsapp)} activeOpacity={0.8}>
                      <Ionicons name="logo-whatsapp" size={14} color={COLORS.white} />
                      <Text style={styles.waBtnText}>WhatsApp</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.actionBtn, styles.viewBtn]} onPress={() => navigation.navigate('ListingDetail', { id: l._id })} activeOpacity={0.8}>
                      <Text style={styles.viewBtnText}>View</Text>
                      <Ionicons name="chevron-forward" size={13} color={COLORS.navy} />
                    </TouchableOpacity>
                  </View>
                </View>
              </TouchableOpacity>
            );
          }}
          ListEmptyComponent={
            <View style={styles.empty}>
              <View style={styles.emptyIcon}><Text style={{ fontSize: 36 }}>🔖</Text></View>
              <Text style={styles.emptyTitle}>No saved businesses</Text>
              <Text style={styles.emptySub}>Tap the bookmark icon on any business to save it here</Text>
              <TouchableOpacity style={styles.browseBtn} onPress={() => navigation.navigate('Main')} activeOpacity={0.85}>
                <LinearGradient colors={[COLORS.orange, '#f97316']} style={styles.browseBtnGrad}>
                  <Text style={styles.browseBtnText}>Browse Businesses</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:    { flex: 1, backgroundColor: COLORS.bg },
  center:  { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 14 },

  /* Tab bar */
  tabBarWrap: { backgroundColor: COLORS.white, borderBottomWidth: 1, borderColor: COLORS.border, paddingHorizontal: 16, paddingVertical: 10 },
  tabBar:     { flexDirection: 'row', backgroundColor: '#F1F5F9', borderRadius: RADIUS.md, padding: 4 },
  tabItem:    { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 9, borderRadius: RADIUS.sm },
  tabItemOn:  { backgroundColor: COLORS.white, ...SHADOW },
  tabLabel:   { fontSize: 13, color: COLORS.muted, fontWeight: '600' },
  tabLabelOn: { color: COLORS.navy, fontWeight: '800' },

  list:       { padding: 16 },
  pageTitle:  { fontSize: 20, fontWeight: '800', color: COLORS.navy, marginBottom: 14 },

  filterPill:    { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 13, paddingVertical: 7, borderRadius: RADIUS.full, backgroundColor: COLORS.white, borderWidth: 1.5, borderColor: COLORS.border },
  filterPillOn:  { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  filterDot:     { width: 7, height: 7, borderRadius: RADIUS.full },
  filterText:    { fontSize: 12, color: COLORS.muted, fontWeight: '600' },
  filterTextOn:  { color: COLORS.white },

  /* Card */
  card:       { backgroundColor: COLORS.white, borderRadius: RADIUS.lg, marginBottom: 14, overflow: 'hidden', ...SHADOW_MD },
  cardAccent: { height: 4 },
  cardBody:   { padding: 14 },

  bizRow:      { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  avatar:      { width: 48, height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarLetter:{ color: COLORS.white, fontWeight: '800', fontSize: 20 },
  bizName:     { fontSize: 15, fontWeight: '800', color: COLORS.navy },
  bizSub:      { fontSize: 12, color: COLORS.muted, marginTop: 2 },

  badge:     { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 4, borderRadius: RADIUS.full, borderWidth: 1 },
  badgeDot:  { width: 6, height: 6, borderRadius: RADIUS.full },
  badgeText: { fontSize: 11, fontWeight: '700' },

  dateBox:     { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 12, backgroundColor: '#F8FAFC', borderRadius: RADIUS.md, padding: 12 },
  dateBoxIcon: { width: 28, height: 28, borderRadius: RADIUS.sm, backgroundColor: '#EEF2FF', alignItems: 'center', justifyContent: 'center' },
  dateVal:     { fontSize: 14, fontWeight: '700', color: COLORS.navy },
  dateSub:     { fontSize: 12, color: COLORS.muted, marginTop: 3 },

  actions:    { flexDirection: 'row', gap: 8 },
  actionBtn:  { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, borderRadius: RADIUS.md, paddingVertical: 10 },
  callBtn:    { backgroundColor: COLORS.navy },
  callBtnText:{ color: COLORS.white, fontWeight: '700', fontSize: 12 },
  waBtn:      { backgroundColor: '#25D366' },
  waBtnText:  { color: COLORS.white, fontWeight: '700', fontSize: 12 },
  cancelBtn:  { backgroundColor: '#FEF2F2', borderWidth: 1.5, borderColor: '#FECACA' },
  cancelText: { color: COLORS.red, fontWeight: '700', fontSize: 12 },
  viewBtn:    { backgroundColor: '#F1F5F9', flex: 0, paddingHorizontal: 14 },
  viewBtnText:{ color: COLORS.navy, fontWeight: '700', fontSize: 12 },

  savedRatingRow:  { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 },
  savedRating:     { fontSize: 12, color: '#D97706', fontWeight: '800' },
  savedRatingCount:{ fontSize: 11, color: COLORS.muted },
  removeBtn:       { padding: 6 },

  empty:      { alignItems: 'center', paddingTop: 56, paddingHorizontal: 24 },
  emptyIcon:  { width: 72, height: 72, borderRadius: 36, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: COLORS.navy, marginBottom: 8, textAlign: 'center' },
  emptySub:   { fontSize: 13, color: COLORS.muted, textAlign: 'center', lineHeight: 20, marginBottom: 20 },
  browseBtn:  { borderRadius: RADIUS.lg, overflow: 'hidden' },
  browseBtnGrad: { paddingHorizontal: 28, paddingVertical: 13 },
  browseBtnText: { color: COLORS.white, fontWeight: '800', fontSize: 14 },
  loginBtn:      { borderRadius: RADIUS.lg, overflow: 'hidden' },
  loginBtnGrad:  { paddingHorizontal: 32, paddingVertical: 14 },
  loginBtnText:  { color: COLORS.white, fontWeight: '800', fontSize: 15 },
});
