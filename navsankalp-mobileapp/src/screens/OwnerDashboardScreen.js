import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  ActivityIndicator, ScrollView, Linking, Alert, RefreshControl,
  Modal, TextInput, Image, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { compressImage, compressAll } from '../lib/compressImage';
import { COLORS, RADIUS, SHADOW, SHADOW_MD } from '../theme';
import { useAuth } from '../context/AuthContext';
import { SkeletonList } from '../components/SkeletonCard';
import api from '../lib/api';

/* ── Constants ────────────────────────────────────────────── */

const STATUS_COLOR = {
  pending:   { bg: '#fef9c3', text: '#92400e' },
  confirmed: { bg: '#dcfce7', text: '#166534' },
  cancelled: { bg: '#fee2e2', text: '#991b1b' },
  rejected:  { bg: '#fee2e2', text: '#991b1b' },
  completed: { bg: '#e0e7ff', text: '#3730a3' },
};

const BIZ_COLORS = ['#1B3A6B','#C026D3','#0F6E56','#7C3AED','#E8763A'];

const TABS = [
  { id: 'leads',    icon: 'bar-chart-outline',   label: 'Leads'       },
  { id: 'bookings', icon: 'calendar-outline',    label: 'Bookings'    },
  { id: 'listings', icon: 'business-outline',    label: 'My Listings' },
  { id: 'analytics',icon: 'trending-up-outline', label: 'Analytics'   },
];

/* ── Listing status helper ───────────────────────────────── */
const getListingStatus = (l) => {
  if (!l.isApproved && l.rejectionReason) return { label: 'Rejected',        color: '#dc2626', bg: '#fee2e2' };
  if (!l.isApproved)                      return { label: 'Pending Review',   color: '#d97706', bg: '#fef9c3' };
  if (l.isEdited)                         return { label: 'Live · Edit Pending', color: '#d97706', bg: '#fef9c3' };
  return                                         { label: 'Live',             color: '#16a34a', bg: '#dcfce7' };
};

/* ══════════════════════════════════════════════════════════ */

export default function OwnerDashboardScreen({ navigation }) {
  const { user } = useAuth();

  const [tab,       setTab]       = useState('leads');
  const [bookings,  setBookings]  = useState([]);
  const [leads,     setLeads]     = useState([]);
  const [listings,  setListings]  = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading,   setLoading]   = useState(true);
  const [refreshing,setRefreshing]= useState(false);
  const [leadFilter,setLeadFilter]= useState('all');

  /* ── Photo modal ─────────────────────────────────────────── */
  const [photoModal, setPhotoModal] = useState(null);   // listing object
  const [photoUploading, setPhotoUploading] = useState(false);

  /* ── Offer modal ─────────────────────────────────────────── */
  const [offerModal,       setOfferModal]       = useState(null); // listing object
  const [offerText,        setOfferText]        = useState('');
  const [offerExpiry,      setOfferExpiry]      = useState('');
  const [offerImageUri,    setOfferImageUri]    = useState('');   // local uri or existing url
  const [offerSaving,      setOfferSaving]      = useState(false);

  /* ── Closed dates modal ──────────────────────────────────── */
  const [closedModal,  setClosedModal]  = useState(null); // listing object
  const [closedDates,  setClosedDates]  = useState([]);
  const [closedSaving, setClosedSaving] = useState(false);

  /* ── Data fetch ──────────────────────────────────────────── */
  const fetchAll = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true); else setLoading(true);
    try {
      const [lData, bData, liData, aData] = await Promise.all([
        api.get('/owner/leads?limit=50'),
        api.get('/owner/bookings?limit=50'),
        api.get('/listings/owner/my'),
        api.get('/owner/analytics'),
      ]);
      setLeads(lData.leads || []);
      setBookings(bData.bookings || []);
      setListings(liData.listings || []);
      setAnalytics(aData);
    } catch (_) {}
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => { fetchAll(); }, []);

  // Auto-mark new leads as seen when leads tab opens (matches web behaviour)
  useEffect(() => {
    if (tab !== 'leads') return;
    const newLeads = leads.filter(l => !l.status || l.status === 'new');
    if (!newLeads.length) return;
    newLeads.forEach(l => api.put(`/owner/leads/${l._id}`, { status: 'seen' }).catch(() => {}));
    setLeads(prev => prev.map(l => (!l.status || l.status === 'new') ? { ...l, status: 'seen' } : l));
  }, [tab]);

  /* ── Actions ─────────────────────────────────────────────── */

  const handleBookingAction = async (id, status) => {
    try {
      await api.put(`/owner/bookings/${id}`, { status });
      setBookings(prev => prev.map(b => b._id === id ? { ...b, status } : b));
    } catch (e) { Alert.alert('Error', e.message); }
  };

  const markLeadContacted = async (id) => {
    try {
      await api.put(`/owner/leads/${id}`, { status: 'contacted' });
      setLeads(prev => prev.map(l => l._id === id ? { ...l, status: 'contacted' } : l));
    } catch (_) {}
  };

  const handleWithdrawEdit = (listing) => {
    Alert.alert(
      'Withdraw Edit',
      'This will undo your pending changes and restore the currently approved version. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Withdraw', style: 'destructive', onPress: async () => {
          try {
            await api.put(`/listings/${listing._id}/withdraw-edit`);
            setListings(prev => prev.map(l => l._id === listing._id ? { ...l, isEdited: false, editDiff: null } : l));
          } catch (e) { Alert.alert('Error', e.message); }
        }},
      ],
    );
  };

  const handleResubmit = async (listing) => {
    try {
      await api.put(`/listings/${listing._id}/resubmit`);
      setListings(prev => prev.map(l => l._id === listing._id ? { ...l, rejectionReason: null } : l));
      Alert.alert('Resubmitted', 'Your listing has been resubmitted for review.');
    } catch (e) { Alert.alert('Error', e.message); }
  };

  /* ── Photo management ────────────────────────────────────── */

  const openPhotoModal = (listing) => {
    setPhotoModal(listing);
  };

  const addPhotos = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') { Alert.alert('Permission needed', 'Allow photo library access.'); return; }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.75,
      allowsMultipleSelection: true,
      selectionLimit: 10 - (photoModal?.photos?.length || 0),
    });
    if (result.canceled || !result.assets?.length) return;
    setPhotoUploading(true);
    try {
      const compressed = await compressAll(result.assets.map(a => a.uri));
      const body = new FormData();
      compressed.forEach((uri, i) => {
        body.append('photos', {
          uri:  Platform.OS === 'ios' ? uri.replace('file://', '') : uri,
          name: `photo_${i}.jpg`,
          type: 'image/jpeg',
        });
      });
      const data = await api.put(`/listings/${photoModal._id}`, body, { headers: { 'Content-Type': 'multipart/form-data' } });
      const updated = data.listing;
      setListings(prev => prev.map(l => l._id === updated._id ? updated : l));
      setPhotoModal(updated);
    } catch (e) { Alert.alert('Error', e.message); }
    setPhotoUploading(false);
  };

  const deletePhoto = (photoUrl) => {
    Alert.alert('Delete Photo', 'Remove this photo from your listing?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        try {
          await api.delete(`/listings/${photoModal._id}/photo`, { data: { photoUrl } });
          const newPhotos = photoModal.photos.filter(p => p.url !== photoUrl);
          const updated = { ...photoModal, photos: newPhotos };
          setListings(prev => prev.map(l => l._id === photoModal._id ? { ...l, photos: newPhotos } : l));
          setPhotoModal(updated);
        } catch (e) { Alert.alert('Error', e.message); }
      }},
    ]);
  };

  const setCoverPhoto = async (photoUrl) => {
    try {
      const data = await api.put(`/listings/${photoModal._id}/photo/cover`, { photoUrl });
      const newPhotos = data.photos;
      const updated = { ...photoModal, photos: newPhotos };
      setListings(prev => prev.map(l => l._id === photoModal._id ? { ...l, photos: newPhotos } : l));
      setPhotoModal(updated);
    } catch (e) { Alert.alert('Error', e.message); }
  };

  /* ── Offer management ────────────────────────────────────── */

  const openOfferModal = (listing) => {
    setOfferModal(listing);
    setOfferText(listing.offer?.text || '');
    setOfferExpiry(listing.offer?.expiresAt ? listing.offer.expiresAt.slice(0, 10) : '');
    setOfferImageUri(listing.offer?.image || '');
  };

  const pickOfferImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') { Alert.alert('Permission needed', 'Allow photo library access.'); return; }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, quality: 0.8 });
    if (!result.canceled && result.assets?.[0]) {
      const uri = await compressImage(result.assets[0].uri);
      setOfferImageUri(uri);
    }
  };

  const saveOffer = async () => {
    if (!offerText.trim()) { Alert.alert('Required', 'Enter offer text.'); return; }
    setOfferSaving(true);
    try {
      const body = new FormData();
      body.append('text', offerText.trim());
      if (offerExpiry) body.append('expiresAt', offerExpiry);
      if (offerImageUri && !offerImageUri.startsWith('http')) {
        const ext = offerImageUri.split('.').pop()?.toLowerCase() || 'jpg';
        body.append('offerImage', {
          uri:  Platform.OS === 'ios' ? offerImageUri.replace('file://', '') : offerImageUri,
          name: `offer.${ext}`,
          type: `image/${ext === 'jpg' ? 'jpeg' : ext}`,
        });
      }
      const data = await api.put(`/listings/${offerModal._id}/offer`, body, { headers: { 'Content-Type': 'multipart/form-data' } });
      setListings(prev => prev.map(l => l._id === offerModal._id ? { ...l, offer: data.offer } : l));
      setOfferModal(null);
    } catch (e) { Alert.alert('Error', e.message); }
    setOfferSaving(false);
  };

  const removeOffer = async () => {
    Alert.alert('Remove Offer', 'Remove the current offer from this listing?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: async () => {
        try {
          const body = new FormData();
          body.append('text', '');
          await api.put(`/listings/${offerModal._id}/offer`, body, { headers: { 'Content-Type': 'multipart/form-data' } });
          setListings(prev => prev.map(l => l._id === offerModal._id ? { ...l, offer: undefined } : l));
          setOfferModal(null);
        } catch (e) { Alert.alert('Error', e.message); }
      }},
    ]);
  };

  /* ── Closed dates management ─────────────────────────────── */

  const openClosedModal = (listing) => {
    setClosedModal(listing);
    setClosedDates((listing.closedDates || []).map(d => ({
      from:   d.from?.slice(0, 10) || '',
      to:     d.to?.slice(0, 10)   || '',
      reason: d.reason             || '',
    })));
  };

  const saveClosedDates = async () => {
    const valid = closedDates.filter(d => d.from && d.to);
    setClosedSaving(true);
    try {
      const data = await api.put(`/listings/${closedModal._id}/closed-dates`, { closedDates: valid });
      setListings(prev => prev.map(l => l._id === data.listing._id ? data.listing : l));
      setClosedModal(null);
    } catch (e) { Alert.alert('Error', e.message); }
    setClosedSaving(false);
  };

  /* ── Derived data ────────────────────────────────────────── */

  const filteredLeads = leadFilter === 'all' ? leads
    : leads.filter(l => l.status === leadFilter || (!l.status && leadFilter === 'new'));

  const summary = analytics?.summary || {};

  const ANALYTICS_ITEMS = [
    { icon: '📞', label: 'Call Clicks',    val: summary.totalCalls    ?? 0, col: COLORS.navy   },
    { icon: '💬', label: 'WhatsApp',       val: summary.totalWhatsapp ?? 0, col: '#25D366'     },
    { icon: '📅', label: 'Bookings',       val: summary.totalBookings ?? 0, col: COLORS.orange },
    { icon: '👁',  label: 'Profile Views', val: summary.totalViews    ?? 0, col: '#7C3AED'     },
    { icon: '📋', label: 'Total Leads',    val: summary.totalLeads    ?? 0, col: '#0F6E56'     },
    { icon: '🔖', label: 'Saves',          val: summary.totalSaves    ?? 0, col: COLORS.orange },
    { icon: '⭐', label: 'Avg Rating',     val: analytics?.listings?.[0]?.rating?.toFixed(1) ?? 'N/A', col: '#f59e0b' },
  ];

  /* ── Pending counts for badges ───────────────────────────── */
  const newLeadsCount    = leads.filter(l => !l.status || l.status === 'new').length;
  const pendingBookings  = bookings.filter(b => b.status === 'pending').length;

  /* ══════════════════════════════════════════════════════════ */
  /* ── Render ──────────────────────────────────────────────── */
  /* ══════════════════════════════════════════════════════════ */

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>

      {/* ── Tab bar ─────────────────────────────────────── */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabScroll} contentContainerStyle={styles.tabRow}>
        {TABS.map(t => {
          const badge = t.id === 'leads' ? newLeadsCount : t.id === 'bookings' ? pendingBookings : 0;
          return (
            <TouchableOpacity key={t.id} style={[styles.tabBtn, tab === t.id && styles.tabActive]} onPress={() => setTab(t.id)}>
              <Ionicons name={t.icon} size={15} color={tab === t.id ? COLORS.orange : COLORS.muted} />
              <Text style={[styles.tabText, tab === t.id && styles.tabTextActive]}>{t.label}</Text>
              {badge > 0 && <View style={styles.tabBadge}><Text style={styles.tabBadgeText}>{badge}</Text></View>}
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {loading ? (
        <View style={{ padding: 14 }}><SkeletonList count={4} /></View>

      ) : tab === 'bookings' ? (
        /* ══ BOOKINGS ══════════════════════════════════════ */
        <FlatList
          data={bookings}
          keyExtractor={b => b._id}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => fetchAll(true)} colors={[COLORS.orange]} tintColor={COLORS.orange} />}
          ListHeaderComponent={<Text style={styles.tabTitle}>Customer Bookings</Text>}
          ListEmptyComponent={<Text style={styles.empty}>No bookings yet</Text>}
          renderItem={({ item: b }) => {
            const sc = STATUS_COLOR[b.status] || STATUS_COLOR.pending;
            return (
              <View style={styles.card}>
                <View style={styles.cardHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.customerName}>{b.contactName || b.user?.name || 'Customer'}</Text>
                    <Text style={styles.detail}>📅 {b.date} · {b.time}</Text>
                    {b.service && <Text style={styles.detail}>✂️ {b.service}</Text>}
                    {(b.contactPhone || b.user?.phone) && (
                      <TouchableOpacity onPress={() => Linking.openURL(`tel:${b.contactPhone || b.user.phone}`)}>
                        <Text style={styles.detailLink}>📞 {b.contactPhone || b.user.phone}</Text>
                      </TouchableOpacity>
                    )}
                    {b.notes && <Text style={styles.notes}>📝 {b.notes}</Text>}
                  </View>
                  <View style={[styles.badge, { backgroundColor: sc.bg }]}>
                    <Text style={[styles.badgeText, { color: sc.text }]}>{b.status}</Text>
                  </View>
                </View>
                {b.status === 'pending' && (
                  <View style={styles.actionRow}>
                    <TouchableOpacity style={[styles.actionBtn, { backgroundColor: COLORS.green }]} onPress={() => handleBookingAction(b._id, 'confirmed')}>
                      <Ionicons name="checkmark" size={14} color="#fff" />
                      <Text style={styles.actionText}>Confirm</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.actionBtn, { backgroundColor: COLORS.red }]} onPress={() => handleBookingAction(b._id, 'rejected')}>
                      <Ionicons name="close" size={14} color="#fff" />
                      <Text style={styles.actionText}>Decline</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            );
          }}
        />

      ) : tab === 'leads' ? (
        /* ══ LEADS ════════════════════════════════════════ */
        <FlatList
          data={filteredLeads}
          keyExtractor={l => l._id}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => fetchAll(true)} colors={[COLORS.orange]} tintColor={COLORS.orange} />}
          ListHeaderComponent={
            <View>
              <Text style={styles.tabTitle}>Customer Leads</Text>
              <View style={styles.filterRow}>
                {['all','new','seen'].map(f => (
                  <TouchableOpacity key={f} style={[styles.filterPill, leadFilter === f && styles.filterPillOn]} onPress={() => setLeadFilter(f)}>
                    <Text style={[styles.filterText, leadFilter === f && styles.filterTextOn]}>
                      {f.charAt(0).toUpperCase() + f.slice(1)}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          }
          ListEmptyComponent={<Text style={styles.empty}>No {leadFilter !== 'all' ? leadFilter + ' ' : ''}leads yet</Text>}
          renderItem={({ item: l }) => {
            const isNew = !l.status || l.status === 'new';
            return (
              <View style={[styles.card, isNew && { borderLeftWidth: 3, borderLeftColor: COLORS.orange }]}>
                <View style={styles.leadHeader}>
                  <View style={{ flex: 1 }}>
                    <View style={styles.leadTypeRow}>
                      <Text style={styles.leadType}>{l.type?.toUpperCase() || 'GENERAL'} Lead</Text>
                      {isNew && <View style={styles.newBadge}><Text style={styles.newBadgeText}>New</Text></View>}
                    </View>
                    {l.contactName  && <Text style={styles.detail}>👤 {l.contactName}</Text>}
                    {l.contactPhone && (
                      <TouchableOpacity onPress={() => Linking.openURL(`tel:${l.contactPhone}`)}>
                        <Text style={styles.detailLink}>📞 {l.contactPhone}</Text>
                      </TouchableOpacity>
                    )}
                    {l.message && <Text style={styles.notes}>💬 {l.message}</Text>}
                    <Text style={styles.dateText}>{new Date(l.createdAt).toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric' })}</Text>
                  </View>
                </View>
                <View style={styles.leadActions}>
                  {l.contactPhone && (
                    <TouchableOpacity style={styles.waLeadBtn} onPress={() => {
                      const num = l.contactPhone.replace(/\D/g,'');
                      Linking.openURL(`https://wa.me/91${num}?text=${encodeURIComponent('Hello! Thanks for your inquiry. How can we help you?')}`);
                    }}>
                      <Text style={styles.waLeadText}>💬 Reply on WhatsApp</Text>
                    </TouchableOpacity>
                  )}
                  {l.status !== 'contacted' && (
                    <TouchableOpacity style={styles.markSeenBtn} onPress={() => markLeadContacted(l._id)}>
                      <Ionicons name="checkmark-circle-outline" size={14} color={COLORS.muted} />
                      <Text style={styles.markSeenText}>Mark done</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            );
          }}
        />

      ) : tab === 'listings' ? (
        /* ══ MY LISTINGS ══════════════════════════════════ */
        <FlatList
          data={listings}
          keyExtractor={l => l._id}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => fetchAll(true)} colors={[COLORS.orange]} tintColor={COLORS.orange} />}
          ListHeaderComponent={
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
              <Text style={styles.tabTitle}>My Listings</Text>
              <TouchableOpacity style={styles.addListingBtn} onPress={() => navigation.navigate('ListingForm')}>
                <Ionicons name="add" size={16} color="#fff" />
                <Text style={styles.addListingText}>Add</Text>
              </TouchableOpacity>
            </View>
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Text style={{ fontSize: 40, marginBottom: 10 }}>🏢</Text>
              <Text style={styles.emptyTitle}>No listings yet</Text>
              <Text style={styles.emptySub}>Add your business to start receiving leads</Text>
              <TouchableOpacity style={styles.addBtn} onPress={() => navigation.navigate('ListingForm')}>
                <Ionicons name="add-circle-outline" size={18} color="#fff" />
                <Text style={styles.addBtnText}>Add Your Business</Text>
              </TouchableOpacity>
            </View>
          }
          renderItem={({ item: l, index: i }) => {
            const photo  = l.photos?.[0]?.url;
            const col    = BIZ_COLORS[i % BIZ_COLORS.length];
            const status = getListingStatus(l);
            return (
              <View style={styles.listingCard}>
                {/* Header row */}
                <View style={styles.listingTop}>
                  <View style={[styles.listingPhoto, { backgroundColor: col + '22' }]}>
                    {photo
                      ? <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} resizeMode="cover" borderRadius={RADIUS.sm} />
                      : <Text style={[styles.listingInitial, { color: col }]}>{(l.name || '?')[0]}</Text>}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.listingName} numberOfLines={1}>{l.name}</Text>
                    <Text style={styles.listingSub} numberOfLines={1}>{(l.subcategories?.[0] || l.subcategory) || l.category}</Text>
                    <View style={{ flexDirection: 'row', gap: 6, marginTop: 4, flexWrap: 'wrap' }}>
                      <View style={[styles.statusBadge, { backgroundColor: status.bg }]}>
                        <Text style={[styles.statusText, { color: status.color }]}>{status.label}</Text>
                      </View>
                      {l.plan && l.plan !== 'free' && (
                        <View style={[styles.statusBadge, { backgroundColor: '#fef3c7' }]}>
                          <Text style={[styles.statusText, { color: '#d97706' }]}>⭐ {l.plan.charAt(0).toUpperCase() + l.plan.slice(1)}</Text>
                        </View>
                      )}
                    </View>
                  </View>
                  <View style={styles.listingStatCol}>
                    <Text style={styles.listingStat}>👁 {l.viewCount || 0}</Text>
                    <Text style={styles.listingStat}>📞 {l.callClicks || 0}</Text>
                    {l.rating > 0 && <Text style={styles.listingStat}>★ {l.rating?.toFixed(1)}</Text>}
                  </View>
                </View>

                {/* Rejection reason */}
                {!l.isApproved && l.rejectionReason && (
                  <View style={styles.rejectionBox}>
                    <Text style={styles.rejectionText}>⚠️ {l.rejectionReason}</Text>
                    <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                      <TouchableOpacity style={styles.resubmitBtn} onPress={() => navigation.navigate('ListingForm', { listing: l })}>
                        <Text style={styles.resubmitBtnText}>Edit & Resubmit</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={[styles.resubmitBtn, { backgroundColor: '#fee2e2', borderColor: COLORS.red }]} onPress={() => handleResubmit(l)}>
                        <Text style={[styles.resubmitBtnText, { color: COLORS.red }]}>Resubmit as-is</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}

                {/* Edit pending — withdraw option */}
                {l.isApproved && l.isEdited && (
                  <View style={styles.editPendingBox}>
                    <Ionicons name="time-outline" size={14} color="#d97706" />
                    <Text style={styles.editPendingText}>Your edits are under review</Text>
                    <TouchableOpacity onPress={() => handleWithdrawEdit(l)}>
                      <Text style={styles.withdrawText}>Withdraw</Text>
                    </TouchableOpacity>
                  </View>
                )}

                {/* Action buttons */}
                <View style={styles.listingActions}>
                  <ActionBtn icon="eye-outline"      label="View"    onPress={() => navigation.navigate('ListingDetail', { id: l._id })} />
                  <ActionBtn icon="create-outline"   label="Edit"    onPress={() => navigation.navigate('ListingForm', { listing: l })} />
                  <ActionBtn icon="images-outline"   label="Photos"  onPress={() => openPhotoModal(l)} />
                  {l.isApproved && <ActionBtn icon="pricetag-outline" label="Offer" onPress={() => openOfferModal(l)} />}
                  <ActionBtn icon="lock-closed-outline" label="Closed" onPress={() => openClosedModal(l)} />
                </View>
              </View>
            );
          }}
        />

      ) : (
        /* ══ ANALYTICS ════════════════════════════════════ */
        <ScrollView contentContainerStyle={styles.list} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => fetchAll(true)} colors={[COLORS.orange]} tintColor={COLORS.orange} />}>
          <Text style={styles.tabTitle}>Analytics — All Time</Text>
          <View style={styles.analyticsGrid}>
            {ANALYTICS_ITEMS.map(a => (
              <View key={a.label} style={[styles.analyticCard, { borderTopColor: a.col }]}>
                <Text style={styles.analyticIcon}>{a.icon}</Text>
                <Text style={styles.analyticVal}>{typeof a.val === 'number' ? a.val.toLocaleString() : a.val}</Text>
                <Text style={styles.analyticLabel}>{a.label}</Text>
              </View>
            ))}
          </View>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryTitle}>My Listings Summary</Text>
            {(analytics?.listings || []).map(l => (
              <View key={l._id} style={styles.summaryRow}>
                <Text style={styles.summaryName} numberOfLines={1}>{l.name}</Text>
                <Text style={styles.summaryStat}>★ {l.rating?.toFixed(1) || '0.0'} · {l.reviewCount || 0} reviews</Text>
              </View>
            ))}
            {(!analytics?.listings?.length) && <Text style={styles.empty}>No data yet</Text>}
          </View>
        </ScrollView>
      )}

      {/* ══ PHOTO MANAGEMENT MODAL ════════════════════════ */}
      <Modal visible={!!photoModal} animationType="slide" transparent onRequestClose={() => setPhotoModal(null)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalSheet, { maxHeight: '85%' }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Manage Photos</Text>
              <TouchableOpacity onPress={() => setPhotoModal(null)}>
                <Ionicons name="close" size={22} color={COLORS.navy} />
              </TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={{ padding: 16 }} automaticallyAdjustKeyboardInsets={true}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 16 }}>
                {(photoModal?.photos || []).map((p, idx) => (
                  <View key={p._id || idx} style={styles.photoThumb}>
                    <Image source={{ uri: p.url }} style={StyleSheet.absoluteFill} resizeMode="cover" borderRadius={RADIUS.sm} />
                    {idx === 0 && (
                      <View style={styles.coverBadge}><Text style={styles.coverBadgeText}>Cover</Text></View>
                    )}
                    <View style={styles.photoActions}>
                      {idx !== 0 && (
                        <TouchableOpacity style={styles.photoActionBtn} onPress={() => setCoverPhoto(p.url)}>
                          <Ionicons name="star-outline" size={13} color="#fff" />
                        </TouchableOpacity>
                      )}
                      <TouchableOpacity style={[styles.photoActionBtn, { backgroundColor: 'rgba(220,38,38,0.85)' }]} onPress={() => deletePhoto(p.url)}>
                        <Ionicons name="trash-outline" size={13} color="#fff" />
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </View>
              {(photoModal?.photos?.length || 0) < 10 && (
                <TouchableOpacity style={styles.addPhotoBtn} onPress={addPhotos} disabled={photoUploading}>
                  {photoUploading
                    ? <ActivityIndicator color={COLORS.orange} />
                    : <><Ionicons name="add-circle-outline" size={18} color={COLORS.orange} /><Text style={styles.addPhotoBtnText}>Add Photos ({photoModal?.photos?.length || 0}/10)</Text></>}
                </TouchableOpacity>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ══ OFFER MODAL ═══════════════════════════════════ */}
      <Modal visible={!!offerModal} animationType="slide" transparent onRequestClose={() => setOfferModal(null)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalSheet, { maxHeight: '85%' }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{offerModal?.offer?.text ? 'Edit Offer' : 'Add Offer'}</Text>
              <TouchableOpacity onPress={() => setOfferModal(null)}>
                <Ionicons name="close" size={22} color={COLORS.navy} />
              </TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }} automaticallyAdjustKeyboardInsets={true}>
              <View>
                <Text style={styles.modalLabel}>Offer Text * (max 80 chars)</Text>
                <TextInput
                  style={styles.modalInput} value={offerText} onChangeText={setOfferText}
                  placeholder="e.g. 20% off on first visit" maxLength={80}
                  placeholderTextColor={COLORS.muted}
                />
                <Text style={{ fontSize: 11, color: COLORS.muted, marginTop: 4 }}>{offerText.length}/80</Text>
              </View>
              <View>
                <Text style={styles.modalLabel}>Banner Image (optional)</Text>
                {offerImageUri ? (
                  <View style={{ borderRadius: RADIUS.sm, overflow: 'hidden', height: 110, marginBottom: 6 }}>
                    <Image source={{ uri: offerImageUri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
                    <TouchableOpacity
                      style={{ position: 'absolute', top: 6, right: 6, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 12, width: 24, height: 24, alignItems: 'center', justifyContent: 'center' }}
                      onPress={() => setOfferImageUri('')}
                    >
                      <Ionicons name="close" size={14} color="#fff" />
                    </TouchableOpacity>
                  </View>
                ) : (
                  <TouchableOpacity style={styles.addPhotoBtn} onPress={pickOfferImage}>
                    <Ionicons name="image-outline" size={18} color={COLORS.orange} />
                    <Text style={styles.addPhotoBtnText}>Upload Banner Image</Text>
                  </TouchableOpacity>
                )}
              </View>
              <View>
                <Text style={styles.modalLabel}>Expiry Date (optional, YYYY-MM-DD)</Text>
                <TextInput
                  style={styles.modalInput} value={offerExpiry} onChangeText={setOfferExpiry}
                  placeholder="2025-12-31" placeholderTextColor={COLORS.muted}
                />
              </View>
              <TouchableOpacity style={styles.modalSaveBtn} onPress={saveOffer} disabled={offerSaving}>
                {offerSaving ? <ActivityIndicator color="#fff" /> : <Text style={styles.modalSaveBtnText}>Save Offer</Text>}
              </TouchableOpacity>
              {offerModal?.offer?.text && (
                <TouchableOpacity style={styles.modalRemoveBtn} onPress={removeOffer}>
                  <Text style={styles.modalRemoveBtnText}>Remove Offer</Text>
                </TouchableOpacity>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ══ CLOSED DATES MODAL ════════════════════════════ */}
      <Modal visible={!!closedModal} animationType="slide" transparent onRequestClose={() => setClosedModal(null)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalSheet, { maxHeight: '80%' }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Shop Closed Dates</Text>
              <TouchableOpacity onPress={() => setClosedModal(null)}>
                <Ionicons name="close" size={22} color={COLORS.navy} />
              </TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }} automaticallyAdjustKeyboardInsets={true}>
              {closedDates.map((d, i) => (
                <View key={i} style={styles.closedDateRow}>
                  <View style={{ flex: 1, gap: 6 }}>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <TextInput style={[styles.modalInput, { flex: 1 }]} value={d.from} onChangeText={v => setClosedDates(prev => prev.map((x,j) => j===i ? {...x, from:v} : x))} placeholder="From YYYY-MM-DD" placeholderTextColor={COLORS.muted} />
                      <TextInput style={[styles.modalInput, { flex: 1 }]} value={d.to} onChangeText={v => setClosedDates(prev => prev.map((x,j) => j===i ? {...x, to:v} : x))} placeholder="To YYYY-MM-DD" placeholderTextColor={COLORS.muted} />
                    </View>
                    <TextInput style={styles.modalInput} value={d.reason} onChangeText={v => setClosedDates(prev => prev.map((x,j) => j===i ? {...x, reason:v} : x))} placeholder="Reason (optional)" placeholderTextColor={COLORS.muted} />
                  </View>
                  <TouchableOpacity style={{ padding: 8 }} onPress={() => setClosedDates(prev => prev.filter((_,j) => j!==i))}>
                    <Ionicons name="trash-outline" size={18} color={COLORS.red} />
                  </TouchableOpacity>
                </View>
              ))}
              <TouchableOpacity style={styles.addDateBtn} onPress={() => setClosedDates(prev => [...prev, { from:'', to:'', reason:'' }])}>
                <Ionicons name="add" size={16} color={COLORS.navy} />
                <Text style={styles.addDateBtnText}>Add Closure Period</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalSaveBtn} onPress={saveClosedDates} disabled={closedSaving}>
                {closedSaving ? <ActivityIndicator color="#fff" /> : <Text style={styles.modalSaveBtnText}>Save</Text>}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

    </SafeAreaView>
  );
}

/* ── Sub-components ─────────────────────────────────────── */

function ActionBtn({ icon, label, onPress }) {
  return (
    <TouchableOpacity style={styles.actionBtnSm} onPress={onPress}>
      <Ionicons name={icon} size={14} color={COLORS.navy} />
      <Text style={styles.actionBtnSmText}>{label}</Text>
    </TouchableOpacity>
  );
}

/* ── Styles ─────────────────────────────────────────────── */

const styles = StyleSheet.create({
  safe:    { flex: 1, backgroundColor: COLORS.bg },

  /* Tab bar */
  tabScroll:  { backgroundColor: COLORS.white, borderBottomWidth: 1, borderColor: COLORS.border, flexGrow: 0 },
  tabRow:     { flexDirection: 'row', paddingHorizontal: 4 },
  tabBtn:     { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 14, paddingVertical: 13 },
  tabActive:  { borderBottomWidth: 2, borderColor: COLORS.orange },
  tabText:    { fontSize: 12, color: COLORS.muted, fontWeight: '600' },
  tabTextActive: { color: COLORS.orange },
  tabBadge:   { backgroundColor: COLORS.orange, borderRadius: 8, paddingHorizontal: 5, paddingVertical: 1, marginLeft: 2 },
  tabBadgeText: { fontSize: 9, color: '#fff', fontWeight: '800' },

  list:    { padding: 14 },
  tabTitle:{ fontSize: 17, fontWeight: '800', color: COLORS.navy, marginBottom: 12 },
  empty:   { textAlign: 'center', color: COLORS.muted, marginTop: 48, fontSize: 14 },

  /* Cards */
  card: { backgroundColor: COLORS.white, borderRadius: RADIUS.md, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: COLORS.border },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginBottom: 10 },
  customerName: { fontSize: 14, fontWeight: '700', color: COLORS.navy, marginBottom: 4 },
  detail:     { fontSize: 12, color: COLORS.subtext, marginBottom: 3 },
  detailLink: { fontSize: 12, color: COLORS.orange, fontWeight: '600', marginBottom: 3 },
  notes:      { fontSize: 12, color: COLORS.muted, fontStyle: 'italic', marginBottom: 3 },
  badge:      { paddingHorizontal: 10, paddingVertical: 3, borderRadius: RADIUS.full },
  badgeText:  { fontSize: 10, fontWeight: '700', textTransform: 'capitalize' },
  actionRow:  { flexDirection: 'row', gap: 8 },
  actionBtn:  { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, borderRadius: RADIUS.sm, paddingVertical: 9 },
  actionText: { color: COLORS.white, fontWeight: '700', fontSize: 13 },

  /* Leads */
  filterRow:   { flexDirection: 'row', gap: 7, marginBottom: 14 },
  filterPill:  { paddingHorizontal: 14, paddingVertical: 6, borderRadius: RADIUS.full, backgroundColor: COLORS.bg, borderWidth: 1.5, borderColor: COLORS.border },
  filterPillOn:{ backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  filterText:  { fontSize: 12, color: COLORS.muted, fontWeight: '600' },
  filterTextOn:{ color: COLORS.white },
  leadHeader:  { marginBottom: 8 },
  leadTypeRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  leadType:    { fontSize: 13, fontWeight: '700', color: COLORS.navy },
  newBadge:    { backgroundColor: '#fff7ed', borderRadius: RADIUS.full, paddingHorizontal: 8, paddingVertical: 2, borderWidth: 1, borderColor: COLORS.orange },
  newBadgeText:{ fontSize: 10, fontWeight: '800', color: COLORS.orange },
  dateText:    { fontSize: 11, color: COLORS.muted, marginTop: 4 },
  leadActions: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  waLeadBtn:   { flex: 1, backgroundColor: '#f0fdf4', borderRadius: RADIUS.sm, paddingVertical: 8, alignItems: 'center', borderWidth: 1, borderColor: '#bbf7d0' },
  waLeadText:  { fontSize: 12, fontWeight: '700', color: '#166534' },
  markSeenBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 8, borderRadius: RADIUS.sm, backgroundColor: COLORS.bg, borderWidth: 1, borderColor: COLORS.border },
  markSeenText:{ fontSize: 12, color: COLORS.muted, fontWeight: '600' },

  /* Listing cards */
  listingCard:  { backgroundColor: COLORS.white, borderRadius: RADIUS.md, padding: 14, marginBottom: 12, borderWidth: 1, borderColor: COLORS.border },
  listingTop:   { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 10 },
  listingPhoto: { width: 60, height: 60, borderRadius: RADIUS.sm, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  listingInitial: { fontSize: 22, fontWeight: '800' },
  listingName:  { fontSize: 14, fontWeight: '700', color: COLORS.navy },
  listingSub:   { fontSize: 12, color: COLORS.muted },
  listingStatCol: { alignItems: 'flex-end', gap: 3 },
  listingStat:  { fontSize: 11, color: COLORS.muted, fontWeight: '600' },
  statusBadge:  { borderRadius: RADIUS.full, paddingHorizontal: 8, paddingVertical: 3 },
  statusText:   { fontSize: 10, fontWeight: '700' },

  rejectionBox: { backgroundColor: '#fff1f2', borderRadius: RADIUS.sm, padding: 10, marginBottom: 10, borderLeftWidth: 3, borderLeftColor: COLORS.red },
  rejectionText:{ fontSize: 12, color: '#991b1b', lineHeight: 17 },
  resubmitBtn:  { flex: 1, alignItems: 'center', paddingVertical: 7, borderRadius: RADIUS.sm, backgroundColor: '#fef3c7', borderWidth: 1, borderColor: '#fde68a' },
  resubmitBtnText: { fontSize: 12, fontWeight: '700', color: '#92400e' },

  editPendingBox: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#fffbeb', borderRadius: RADIUS.sm, padding: 8, marginBottom: 10, borderWidth: 1, borderColor: '#fde68a' },
  editPendingText:{ fontSize: 12, color: '#d97706', flex: 1 },
  withdrawText:   { fontSize: 12, fontWeight: '700', color: COLORS.orange },

  listingActions: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  actionBtnSm:    { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 7, borderRadius: RADIUS.sm, backgroundColor: COLORS.bg, borderWidth: 1, borderColor: COLORS.border },
  actionBtnSmText:{ fontSize: 11, fontWeight: '600', color: COLORS.navy },

  addListingBtn:  { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: COLORS.orange, borderRadius: RADIUS.md, paddingHorizontal: 12, paddingVertical: 7 },
  addListingText: { color: '#fff', fontWeight: '700', fontSize: 13 },

  /* Analytics */
  analyticsGrid:  { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 16 },
  analyticCard:   { width: '47%', backgroundColor: COLORS.white, borderRadius: RADIUS.md, padding: 16, alignItems: 'center', borderTopWidth: 3, borderWidth: 1, borderColor: COLORS.border },
  analyticIcon:   { fontSize: 22, marginBottom: 6 },
  analyticVal:    { fontSize: 26, fontWeight: '800', color: COLORS.navy },
  analyticLabel:  { fontSize: 11, color: COLORS.muted, marginTop: 3, textAlign: 'center' },
  summaryCard:    { backgroundColor: COLORS.white, borderRadius: RADIUS.md, padding: 16, borderWidth: 1, borderColor: COLORS.border },
  summaryTitle:   { fontSize: 13, fontWeight: '800', color: COLORS.navy, marginBottom: 10 },
  summaryRow:     { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderTopWidth: 1, borderColor: COLORS.border },
  summaryName:    { fontSize: 13, fontWeight: '600', color: COLORS.text, flex: 1, marginRight: 8 },
  summaryStat:    { fontSize: 12, color: COLORS.muted },

  emptyBox:   { alignItems: 'center', paddingTop: 48 },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: COLORS.navy, marginBottom: 6 },
  emptySub:   { fontSize: 12, color: COLORS.muted, textAlign: 'center', marginBottom: 20 },
  addBtn:     { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: COLORS.orange, borderRadius: RADIUS.md, paddingHorizontal: 20, paddingVertical: 12 },
  addBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },

  /* Modals */
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  modalSheet:   { backgroundColor: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  modalHeader:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 18, borderBottomWidth: 1, borderColor: COLORS.border },
  modalTitle:   { fontSize: 15, fontWeight: '800', color: COLORS.navy },
  modalLabel:   { fontSize: 11, fontWeight: '700', color: COLORS.muted, textTransform: 'uppercase', letterSpacing: 0.3, marginBottom: 6 },
  modalInput:   { backgroundColor: COLORS.bg, borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.sm, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, color: COLORS.text },
  modalSaveBtn: { backgroundColor: COLORS.orange, borderRadius: RADIUS.md, paddingVertical: 13, alignItems: 'center' },
  modalSaveBtnText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  modalRemoveBtn: { borderRadius: RADIUS.md, paddingVertical: 11, alignItems: 'center', borderWidth: 1, borderColor: COLORS.red },
  modalRemoveBtnText: { color: COLORS.red, fontWeight: '700', fontSize: 14 },

  /* Photo modal */
  photoThumb:   { width: 90, height: 90, borderRadius: RADIUS.sm, overflow: 'hidden', backgroundColor: COLORS.border },
  coverBadge:   { position: 'absolute', bottom: 4, left: 4, zIndex: 2, backgroundColor: COLORS.orange, borderRadius: 4, paddingHorizontal: 5, paddingVertical: 2 },
  coverBadgeText: { fontSize: 9, color: '#fff', fontWeight: '800' },
  photoActions: { position: 'absolute', top: 4, right: 4, gap: 4, zIndex: 2 },
  photoActionBtn: { width: 26, height: 26, borderRadius: 13, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
  addPhotoBtn:  { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1.5, borderColor: COLORS.orange, borderRadius: RADIUS.md, paddingVertical: 12, paddingHorizontal: 16, borderStyle: 'dashed' },
  addPhotoBtnText: { fontSize: 13, color: COLORS.orange, fontWeight: '700' },

  /* Closed dates */
  closedDateRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, backgroundColor: COLORS.bg, borderRadius: RADIUS.sm, padding: 10, borderWidth: 1, borderColor: COLORS.border },
  addDateBtn:    { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 10 },
  addDateBtnText:{ fontSize: 13, color: COLORS.navy, fontWeight: '600' },
});
