import React, { useEffect, useState, useRef } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, ActivityIndicator, Linking, Alert, TextInput,
  Dimensions, Modal, FlatList, RefreshControl, Share, Keyboard,
} from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import Toast from 'react-native-toast-message';
import { COLORS, RADIUS, SHADOW, SHADOW_MD } from '../theme';
import { useAuth } from '../context/AuthContext';
import { addRecentlyViewed } from '../lib/storage';
import api from '../lib/api';

const { width: W } = Dimensions.get('window');
const BIZ_COLORS = ['#1B3A6B','#0F6E56','#7C3AED','#C026D3','#E8763A'];
const DAYS = ['sun','mon','tue','wed','thu','fri','sat'];
const DAY_LABELS = { sun:'Sun',mon:'Mon',tue:'Tue',wed:'Wed',thu:'Thu',fri:'Fri',sat:'Sat' };
const STAR_LABELS = ['','Poor','Fair','Good','Very Good','Excellent'];

function toMins(t) {
  if (!t) return -1;
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

function getOpenStatus(hours) {
  if (!hours) return null;
  const today = DAYS[new Date().getDay()];
  const h = hours[today];
  if (!h || h.closed) return false;
  const cur = new Date().getHours() * 60 + new Date().getMinutes();
  const inSlot1 = h.open && h.close && cur >= toMins(h.open) && cur < toMins(h.close);
  const inSlot2 = h.open2 && h.close2 && cur >= toMins(h.open2) && cur < toMins(h.close2);
  if (h.open || h.open2) return inSlot1 || inSlot2;
  return null;
}

function maskPhone(phone) {
  if (!phone) return 'Call Now';
  const d = phone.replace(/\D/g, '');
  return d.slice(0, 5) + ' *****';
}

export default function ListingDetailScreen({ route, navigation }) {
  const { id } = route.params;
  const { user } = useAuth();

  const [listing, setListing]       = useState(null);
  const [loading, setLoading]       = useState(true);
  const [reviews, setReviews]       = useState([]);
  const [tab, setTab]               = useState('info');
  const [reviewRating, setReviewRating] = useState(0);
  const [reviewText, setReviewText]     = useState('');
  const [submitting, setSubmitting]     = useState(false);
  const [showReviewForm, setShowReviewForm] = useState(false);
  const scrollViewRef    = useRef(null);
  const showReviewFormRef = useRef(false);

  useEffect(() => { showReviewFormRef.current = showReviewForm; }, [showReviewForm]);

  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidShow', () => {
      if (!showReviewFormRef.current) return;
      scrollViewRef.current?.scrollToEnd({ animated: true });
    });
    return () => sub.remove();
  }, []);
  const [reviewSort, setReviewSort]         = useState('newest');
  const [refreshing, setRefreshing]         = useState(false);
  const [saved, setSaved]                   = useState(false);
  const [saving, setSaving]                 = useState(false);
  const [replyingTo, setReplyingTo]         = useState(null);
  const [replyText, setReplyText]           = useState('');
  const [replySending, setReplySending]     = useState(false);
  const [coordsCopied, setCoordsCopied]     = useState(false);

  // Gallery
  const [galleryOpen, setGalleryOpen]   = useState(false);
  const [galleryIndex, setGalleryIndex] = useState(0);

  // Quote
  const [showQuote, setShowQuote]   = useState(false);
  const [quoteName, setQuoteName]   = useState('');
  const [quotePhone, setQuotePhone] = useState('');
  const [quoteMsg, setQuoteMsg]     = useState('');
  const [quoteSending, setQuoteSending] = useState(false);

  useEffect(() => { fetchListing(); }, [id]);
  useEffect(() => { if (tab === 'reviews') fetchReviews(); }, [tab]);
  useEffect(() => { if (reviews.length > 0) fetchReviews(); }, [reviewSort]);
  useEffect(() => {
    if (!listing) return;
    navigation.setOptions({
      headerRight: () => (
        <TouchableOpacity onPress={shareListing} style={{ marginRight: 8 }}>
          <Ionicons name="share-outline" size={22} color={COLORS.navy} />
        </TouchableOpacity>
      ),
    });
  }, [listing]);

  const fetchListing = async () => {
    try {
      const data = await api.get(`/listings/${id}`);
      setListing(data);
      setSaved(data.isSaved || false);
      navigation.setOptions({ title: data.name });
      addRecentlyViewed(data);
      api.post(`/listings/${id}/track`, { type: 'view' }).catch(() => {});
      if (data.reviewCount > 0) fetchReviews();
    } catch (_) {}
    setLoading(false);
  };

  const toggleSave = async () => {
    if (!user) { Alert.alert('Login Required', 'Login to save businesses', [{ text: 'Cancel' }, { text: 'Login', onPress: () => navigation.navigate('Login') }]); return; }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setSaving(true);
    try {
      await api.post(`/listings/${id}/save`);
      setSaved(v => !v);
      Toast.show({ type: saved ? 'info' : 'success', text1: saved ? 'Removed from saved' : 'Saved!', visibilityTime: 1500, position: 'bottom' });
    } catch (_) {}
    setSaving(false);
  };

  const shareListing = async () => {
    try {
      await Share.share({
        title: listing?.name,
        message: `Check out ${listing?.name} on Navsankalp!\nhttps://navsankalp.com/listing/${id}`,
      });
    } catch {}
  };

  const copyPhone = async () => {
    if (!listing?.phone) return;
    await Clipboard.setStringAsync(listing.phone);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Toast.show({ type: 'success', text1: 'Phone number copied!', visibilityTime: 1500, position: 'bottom' });
  };

  const copyCoords = async () => {
    const [lng, lat] = listing?.location?.coordinates || [];
    if (!lat || !lng) return;
    await Clipboard.setStringAsync(`${lat.toFixed(6)}, ${lng.toFixed(6)}`);
    setCoordsCopied(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setTimeout(() => setCoordsCopied(false), 2000);
  };

  const handleReply = async (reviewId) => {
    if (!replyText.trim()) return;
    setReplySending(true);
    try {
      await api.put(`/reviews/${reviewId}/reply`, { text: replyText.trim() });
      setReviews(prev => prev.map(r =>
        r._id === reviewId ? { ...r, ownerReply: { text: replyText.trim(), repliedAt: new Date() } } : r
      ));
      setReplyingTo(null);
      setReplyText('');
    } catch (e) { Alert.alert('Error', e.message); }
    setReplySending(false);
  };

  const fetchReviews = async () => {
    try {
      const data = await api.get(`/listings/${id}/reviews`, { params: { limit: 50, sort: reviewSort } });
      setReviews(data.reviews || []);
    } catch (_) {}
  };

  const gate = (reason, fn) => {
    if (!user) {
      Alert.alert('Login Required', reason, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Login', onPress: () => navigation.navigate('Login') },
      ]);
      return;
    }
    fn();
  };

  const call = () => gate('Login to view the phone number and call this business', () => {
    Linking.openURL(`tel:${listing.phone}`);
    api.post(`/listings/${id}/track`, { type: 'call' }).catch(() => {});
  });

  const whatsapp = () => gate('Login to WhatsApp this business', () => {
    const num = (listing.whatsapp || listing.phone)?.replace(/\D/g, '');
    if (num) { Linking.openURL(`https://wa.me/91${num}`); api.post(`/listings/${id}/track`, { type: 'whatsapp' }).catch(() => {}); }
  });

  const directions = () => gate('Login to get directions to this business', () => {
    const [lng, lat] = listing.location?.coordinates || [];
    const url = listing.googleMapLink || (lat && lng ? `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}` : null);
    if (url) Linking.openURL(url);
  });

  const sendQuote = async () => {
    if (!quoteName.trim() || !quotePhone.trim()) { Alert.alert('Error', 'Name and phone are required'); return; }
    setQuoteSending(true);
    try {
      await api.post(`/listings/${id}/leads`, { type: 'quote', contactName: quoteName, contactPhone: quotePhone, message: quoteMsg });
      Alert.alert('Sent!', 'The business will contact you shortly.');
      setShowQuote(false); setQuoteName(''); setQuotePhone(''); setQuoteMsg('');
    } catch (e) { Alert.alert('Error', e.message); }
    setQuoteSending(false);
  };

  const submitReview = async () => {
    if (!reviewRating) { Alert.alert('Error', 'Please select a star rating'); return; }
    setSubmitting(true);
    try {
      const res = await api.post(`/listings/${id}/reviews`, { rating: reviewRating, text: reviewText });
      setReviews(prev => [res.review, ...prev]);
      setReviewRating(0); setReviewText(''); setShowReviewForm(false);
      fetchListing();
      Alert.alert('Thanks!', 'Your review was submitted.');
    } catch (e) { Alert.alert('Error', e.message); }
    setSubmitting(false);
  };

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color={COLORS.navy} /></View>;
  if (!listing) return <View style={styles.center}><Text style={styles.notFound}>Listing not found</Text></View>;

  const col        = BIZ_COLORS[(listing.name?.charCodeAt(0) || 0) % BIZ_COLORS.length];
  const initial    = listing.name?.charAt(0)?.toUpperCase() || '?';
  const openStatus = getOpenStatus(listing.hours);
  const isOwner    = !!(user && String(user._id) === String(listing.owner?._id || listing.owner));
  const displayPhone = user ? (listing.phone || 'Call Now') : maskPhone(listing.phone);
  const fullAddress  = [listing.address?.line1, listing.address?.line2, listing.address?.city, listing.address?.pincode].filter(Boolean).join(', ');
  const displayAddress = user ? fullAddress : `${listing.address?.city || 'Jaipur'} · 🔒 Login to view full address`;
  const photos = listing.photos || [];

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScrollView
        ref={scrollViewRef}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets={true}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => { setRefreshing(true); await fetchListing(); if (tab === 'reviews') await fetchReviews(); setRefreshing(false); }}
            colors={[COLORS.orange]}
            tintColor={COLORS.orange}
          />
        }
      >

        {/* ── PHOTOS ── */}
        {photos.length > 0 ? (
          <View>
            {/* Main photo — fixed height, full width */}
            <TouchableOpacity activeOpacity={0.92} onPress={() => { setGalleryIndex(0); setGalleryOpen(true); }}>
              <Image source={{ uri: photos[0].url }} style={styles.mainPhoto} contentFit="cover" />
              {photos.length > 1 && (
                <View style={styles.photoCountBadge}>
                  <Ionicons name="images-outline" size={13} color="#fff" />
                  <Text style={styles.photoCountText}>{photos.length} photos</Text>
                </View>
              )}
            </TouchableOpacity>
            {/* Thumbnail strip */}
            {photos.length > 1 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.thumbStrip} contentContainerStyle={styles.thumbRow}>
                {photos.map((p, i) => (
                  <TouchableOpacity key={i} onPress={() => { setGalleryIndex(i); setGalleryOpen(true); }}
                    style={styles.thumb}>
                    <Image source={{ uri: p.url }} style={StyleSheet.absoluteFill} contentFit="cover" />
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
          </View>
        ) : (
          <View style={[styles.mainPhoto, styles.noPhoto, { backgroundColor: col + '22' }]}>
            <Text style={[styles.photoInitial, { color: col }]}>{initial}</Text>
          </View>
        )}

        <View style={styles.body}>
          {/* ── MAIN CARD ── */}
          <View style={styles.card}>
            {/* Title row */}
            <View style={styles.titleRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{listing.name}</Text>
                <Text style={styles.sub}>{listing.subcategory || listing.category?.replace(/-/g, ' ')}{listing.address?.city ? ` · ${listing.address.city}` : ''}</Text>
              </View>
              <View style={styles.badges}>
                {listing.isApproved && (
                  <View style={styles.verBadge}>
                    <Text style={styles.verText}>✓ Nav Verified</Text>
                  </View>
                )}
                {openStatus === true  && <View style={styles.openBadge}><Text style={styles.openText}>Open Now</Text></View>}
                {openStatus === false && <View style={styles.closedBadge}><Text style={styles.closedText}>Closed</Text></View>}
              </View>
            </View>

            {/* Rating */}
            {listing.reviewCount > 0 && (
              <View style={styles.ratingRow}>
                <View style={styles.ratingBadge}>
                  <Text style={styles.ratingNum}>★ {listing.rating?.toFixed(1)}</Text>
                </View>
                <Text style={styles.ratingCount}>{listing.reviewCount} reviews</Text>
              </View>
            )}

            {/* Offer */}
            {listing.offer?.text && (
              <View style={styles.offerBanner}>
                <Text style={styles.offerText}>🏷 {listing.offer.text}</Text>
              </View>
            )}

            {/* Action buttons */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.actionsScroll}>
              <View style={styles.actions}>
                <TouchableOpacity style={styles.btnCall} onPress={call}>
                  <Text style={styles.btnCallText}>📞 {displayPhone}</Text>
                </TouchableOpacity>
                {listing.bookingEnabled && (
                  <TouchableOpacity style={styles.btnBook}
                    onPress={() => gate('Login to book an appointment', () => navigation.navigate('Booking', { listing }))}>
                    <Ionicons name="calendar-clear-outline" size={14} color={COLORS.white} />
                    <Text style={styles.btnBookText}>Book</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity style={styles.btnWA} onPress={whatsapp}>
                  <Text style={styles.btnWAText}>💬 WhatsApp</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.btnQuote}
                  onPress={() => gate('Login to send a quote request', () => setShowQuote(true))}>
                  <Text style={styles.btnQuoteText}>📋 Get Quote</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.btnDir} onPress={directions}>
                  <Text style={styles.btnDirText}>🗺 Directions</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.btnSave, saved && styles.btnSaved]} onPress={toggleSave} disabled={saving}>
                  <Ionicons name={saved ? 'bookmark' : 'bookmark-outline'} size={15} color={saved ? COLORS.orange : COLORS.navy} />
                  <Text style={[styles.btnSaveText, saved && { color: COLORS.orange }]}>{saved ? 'Saved' : 'Save'}</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>

            {/* Info rows */}
            <View style={styles.infoList}>
              {listing.address && (
                <View style={styles.infoRow}>
                  <Text style={styles.infoIcon}>📍</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.infoLabel}>Address</Text>
                    <Text style={[styles.infoVal, !user && { color: COLORS.muted, fontStyle: 'italic' }]}>{displayAddress}</Text>
                  </View>
                </View>
              )}
              {(listing.location?.coordinates?.length === 2 || listing.googleMapLink) && (
                <View style={styles.infoRow}>
                  <Text style={styles.infoIcon}>🗺</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.infoLabel}>Navigate</Text>
                    {user ? (
                      <View style={styles.navBtns}>
                        <TouchableOpacity style={styles.navDirBtn} onPress={directions}>
                          <Ionicons name="navigate" size={11} color={COLORS.white} />
                          <Text style={styles.navDirText}>Get Directions</Text>
                        </TouchableOpacity>
                        {listing.location?.coordinates?.length === 2 && (
                          <TouchableOpacity style={[styles.navCopyBtn, coordsCopied && styles.navCopyBtnDone]} onPress={copyCoords}>
                            <Ionicons name={coordsCopied ? 'checkmark' : 'copy-outline'} size={11} color={coordsCopied ? COLORS.white : COLORS.navy} />
                            <Text style={[styles.navCopyText, coordsCopied && { color: COLORS.white }]}>{coordsCopied ? 'Copied!' : 'Copy Coords'}</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    ) : (
                      <TouchableOpacity onPress={() => gate('Login to get directions', () => {})}>
                        <Text style={[styles.infoVal, { color: COLORS.muted, fontStyle: 'italic' }]}>🔒 Login to get directions</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              )}
              {listing.phone && (
                <View style={styles.infoRow}>
                  <Text style={styles.infoIcon}>📞</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.infoLabel}>Phone</Text>
                    <TouchableOpacity onPress={call}>
                      <Text style={[styles.infoVal, user && { color: COLORS.orange }]}>{displayPhone}</Text>
                    </TouchableOpacity>
                  </View>
                  {user && (
                    <TouchableOpacity onPress={copyPhone} style={{ padding: 6 }}>
                      <Ionicons name="copy-outline" size={16} color={COLORS.muted} />
                    </TouchableOpacity>
                  )}
                </View>
              )}
              {listing.website && (
                <View style={styles.infoRow}>
                  <Text style={styles.infoIcon}>🌐</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.infoLabel}>Website</Text>
                    <TouchableOpacity onPress={() => Linking.openURL(listing.website.startsWith('http') ? listing.website : `https://${listing.website}`)}>
                      <Text style={[styles.infoVal, { color: COLORS.orange }]}>{listing.website}</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}
              {listing.email && (
                <View style={styles.infoRow}>
                  <Text style={styles.infoIcon}>✉️</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.infoLabel}>Email</Text>
                    {user ? (
                      <TouchableOpacity onPress={() => Linking.openURL(`mailto:${listing.email}`)}>
                        <Text style={[styles.infoVal, { color: COLORS.orange }]}>{listing.email}</Text>
                      </TouchableOpacity>
                    ) : (
                      <Text style={[styles.infoVal, { color: COLORS.muted, fontStyle: 'italic' }]}>🔒 Login to view email</Text>
                    )}
                  </View>
                </View>
              )}
              {listing.description && (
                <View style={styles.infoRow}>
                  <Text style={styles.infoIcon}>ℹ️</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.infoLabel}>About</Text>
                    <Text style={styles.infoVal}>{listing.description}</Text>
                  </View>
                </View>
              )}
            </View>

            {/* Tags */}
            {listing.tags?.length > 0 && (
              <View style={styles.tagsWrap}>
                <Text style={styles.tagsLabel}>Services offered</Text>
                <View style={styles.tagsList}>
                  {listing.tags.map(t => (
                    <View key={t} style={styles.tag}><Text style={styles.tagText}>{t}</Text></View>
                  ))}
                </View>
              </View>
            )}
          </View>

          {/* ── HOURS ── */}
          {listing.hours && (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>🕐 Business Hours</Text>
              {DAYS.map(d => {
                const h = listing.hours?.[d];
                const isToday = DAYS[new Date().getDay()] === d;
                return (
                  <View key={d} style={[styles.hourRow, isToday && styles.hourToday]}>
                    <Text style={[styles.dayLabel, isToday && { color: COLORS.orange, fontWeight: '800' }]}>{DAY_LABELS[d]}</Text>
                    <Text style={[styles.hourText, h?.closed && { color: COLORS.red }]}>
                      {!h || h.closed
                        ? 'Closed'
                        : h.open && h.close
                          ? `${h.open} – ${h.close}${h.open2 && h.close2 ? `, ${h.open2} – ${h.close2}` : ''}`
                          : '—'}
                    </Text>
                  </View>
                );
              })}
            </View>
          )}

          {/* ── REVIEWS ── */}
          <View style={styles.card}>
            <View style={styles.revHeader}>
              <Text style={styles.cardTitle}>⭐ Reviews ({listing.reviewCount || 0})</Text>
              <TouchableOpacity onPress={() => { setTab('reviews'); gate('Login to write a review', () => setShowReviewForm(v => !v)); }}>
                <Text style={styles.writeReview}>{showReviewForm ? 'Cancel' : 'Write Review'}</Text>
              </TouchableOpacity>
            </View>

            {/* Review form */}
            {showReviewForm && user && (
              <View style={styles.reviewForm}>
                <View style={styles.starPicker}>
                  {[1,2,3,4,5].map(s => (
                    <TouchableOpacity key={s} onPress={() => setReviewRating(s)}>
                      <Text style={[styles.starBtn, s <= reviewRating && styles.starOn]}>★</Text>
                    </TouchableOpacity>
                  ))}
                  {reviewRating > 0 && <Text style={styles.starLabel}>{STAR_LABELS[reviewRating]}</Text>}
                </View>
                <TextInput

                  style={styles.reviewInput}
                  placeholder="Share your experience…"
                  placeholderTextColor={COLORS.muted}
                  multiline numberOfLines={3}
                  value={reviewText}
                  onChangeText={setReviewText}
                  textAlignVertical="top"
                />
                <TouchableOpacity style={styles.submitBtn} onPress={submitReview} disabled={submitting}>
                  <Text style={styles.submitText}>{submitting ? 'Submitting…' : 'Submit Review →'}</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Review sort */}
            {reviews.length > 1 && (
              <View style={styles.reviewSortRow}>
                {[{ label: 'Newest', val: 'newest' }, { label: '★ Highest', val: 'highest' }, { label: '★ Lowest', val: 'lowest' }].map(s => (
                  <TouchableOpacity
                    key={s.val}
                    style={[styles.sortPill, reviewSort === s.val && styles.sortPillOn]}
                    onPress={() => setReviewSort(s.val)}
                  >
                    <Text style={[styles.sortPillText, reviewSort === s.val && styles.sortPillTextOn]}>{s.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}

            {/* Rating breakdown */}
            {listing.reviewCount > 0 && (
              <View style={styles.ratingBreakdown}>
                <View style={styles.bigRating}>
                  <Text style={styles.bigNum}>{listing.rating?.toFixed(1)}</Text>
                  <Text style={{ color: '#f59e0b', fontSize: 16 }}>{'★'.repeat(Math.round(listing.rating || 0))}</Text>
                  <Text style={{ color: COLORS.muted, fontSize: 11 }}>{listing.reviewCount} reviews</Text>
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  {[5,4,3,2,1].map(s => {
                    const count = reviews.filter(r => Math.round(r.rating) === s).length;
                    const pct   = reviews.length > 0 ? (count / reviews.length) : 0;
                    return (
                      <View key={s} style={styles.barRow}>
                        <Text style={styles.barStar}>{s}★</Text>
                        <View style={styles.barTrack}>
                          <View style={[styles.barFill, { width: `${Math.round(pct * 100)}%` }]} />
                        </View>
                        <Text style={styles.barPct}>{Math.round(pct * 100)}%</Text>
                      </View>
                    );
                  })}
                </View>
              </View>
            )}

            {/* Review list */}
            <TouchableOpacity onPress={() => { if (reviews.length === 0) fetchReviews(); }}>
              {reviews.length === 0 && !showReviewForm && (
                <Text style={styles.noReviews}>No reviews yet. Be the first!</Text>
              )}
            </TouchableOpacity>
            {reviews.map((r, i) => (
              <View key={r._id} style={styles.reviewCard}>
                <View style={styles.reviewHeader}>
                  <View style={[styles.reviewAvatar, { backgroundColor: BIZ_COLORS[i % BIZ_COLORS.length] }]}>
                    <Text style={styles.reviewAvatarText}>{(r.user?.name || 'U').charAt(0)}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.reviewerName}>{r.user?.name || 'User'}</Text>
                    <Text style={styles.reviewDate}>
                      {new Date(r.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </Text>
                  </View>
                  <View style={styles.reviewRatingBadge}>
                    <Text style={styles.reviewRatingText}>★ {r.rating}</Text>
                  </View>
                </View>
                {r.text ? <Text style={styles.reviewText}>{r.text}</Text> : null}
                {r.ownerReply?.text && (
                  <View style={styles.ownerReply}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={styles.ownerReplyLabel}>🏢 Owner replied:</Text>
                      {isOwner && (
                        <TouchableOpacity onPress={() => { setReplyingTo(r._id); setReplyText(r.ownerReply.text); }}>
                          <Text style={styles.editReplyBtn}>Edit</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                    <Text style={styles.ownerReplyText}>{r.ownerReply.text}</Text>
                  </View>
                )}
                {isOwner && !r.ownerReply?.text && (
                  <TouchableOpacity style={styles.replyBtn} onPress={() => { setReplyingTo(r._id); setReplyText(''); }}>
                    <Text style={styles.replyBtnText}>💬 Reply as Owner</Text>
                  </TouchableOpacity>
                )}
                {replyingTo === r._id && (
                  <View style={styles.replyForm}>
                    <TextInput
                      style={styles.replyInput}
                      placeholder="Write your reply…"
                      placeholderTextColor={COLORS.muted}
                      value={replyText}
                      onChangeText={setReplyText}
                      multiline
                      textAlignVertical="top"
                      autoFocus
                    />
                    <View style={styles.replyActions}>
                      <TouchableOpacity style={styles.replyCancelBtn} onPress={() => { setReplyingTo(null); setReplyText(''); }}>
                        <Text style={styles.replyCancelText}>Cancel</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.replySubmitBtn, (!replyText.trim() || replySending) && { opacity: 0.5 }]}
                        onPress={() => handleReply(r._id)}
                        disabled={replySending || !replyText.trim()}
                      >
                        <Text style={styles.replySubmitText}>{replySending ? 'Posting…' : 'Post Reply'}</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              </View>
            ))}
          </View>
        </View>
      </ScrollView>

      {/* ── GALLERY LIGHTBOX ── */}
      <Modal visible={galleryOpen} transparent animationType="fade">
        <View style={styles.lightbox}>
          <TouchableOpacity style={styles.lightboxClose} onPress={() => setGalleryOpen(false)}>
            <Ionicons name="close" size={28} color={COLORS.white} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.lightboxPrev} onPress={() => setGalleryIndex(i => (i - 1 + photos.length) % photos.length)}>
            <Ionicons name="chevron-back" size={32} color={COLORS.white} />
          </TouchableOpacity>
          <Image source={{ uri: photos[galleryIndex]?.url }} style={styles.lightboxImg} contentFit="contain" />
          <TouchableOpacity style={styles.lightboxNext} onPress={() => setGalleryIndex(i => (i + 1) % photos.length)}>
            <Ionicons name="chevron-forward" size={32} color={COLORS.white} />
          </TouchableOpacity>
          <Text style={styles.lightboxCounter}>{galleryIndex + 1} / {photos.length}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.lbThumbsRow} contentContainerStyle={{ gap: 8, padding: 8 }}>
            {photos.map((p, i) => (
              <TouchableOpacity key={i} onPress={() => setGalleryIndex(i)}>
                <Image source={{ uri: p.url }} style={[styles.lbThumb, i === galleryIndex && styles.lbThumbActive]} contentFit="cover" />
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </Modal>

      {/* ── QUOTE MODAL ── */}
      <Modal visible={showQuote} transparent animationType="slide">
        <View style={styles.modalBg}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Get a Quote</Text>
            <TextInput style={styles.modalInput} placeholder="Your name *" placeholderTextColor={COLORS.muted} value={quoteName} onChangeText={setQuoteName} />
            <TextInput style={styles.modalInput} placeholder="Phone number *" placeholderTextColor={COLORS.muted} value={quotePhone} onChangeText={setQuotePhone} keyboardType="phone-pad" />
            <TextInput style={[styles.modalInput, { minHeight: 70, textAlignVertical: 'top' }]} placeholder="Message (optional)" placeholderTextColor={COLORS.muted} value={quoteMsg} onChangeText={setQuoteMsg} multiline />
            <TouchableOpacity style={styles.submitBtn} onPress={sendQuote} disabled={quoteSending}>
              <Text style={styles.submitText}>{quoteSending ? 'Sending…' : 'Send Quote Request →'}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={{ marginTop: 12, alignItems: 'center' }} onPress={() => setShowQuote(false)}>
              <Text style={{ color: COLORS.muted, fontSize: 13 }}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ── STICKY BOTTOM BAR ── */}
      <View style={styles.bottomBar}>
        <TouchableOpacity style={styles.bottomCall} onPress={call}>
          <Text style={styles.bottomCallText}>📞 Call</Text>
        </TouchableOpacity>
        {listing.bookingEnabled && (
          <TouchableOpacity style={styles.bottomBook}
            onPress={() => gate('Login to book', () => navigation.navigate('Booking', { listing }))}>
            <Ionicons name="calendar-clear-outline" size={16} color={COLORS.white} />
            <Text style={styles.bottomBookText}>Book Appointment</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity style={styles.bottomWA} onPress={whatsapp}>
          <Text style={styles.bottomWAText}>💬</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:        { flex: 1, backgroundColor: COLORS.bg },
  center:      { flex: 1, alignItems: 'center', justifyContent: 'center' },
  notFound:    { color: COLORS.muted, fontSize: 16 },

  mainPhoto:      { width: W, height: 280 },
  noPhoto:        { alignItems: 'center', justifyContent: 'center' },
  photoInitial:   { fontSize: 60, fontWeight: '800' },
  photoCountBadge:{ position: 'absolute', bottom: 10, right: 10, flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: RADIUS.full, paddingHorizontal: 10, paddingVertical: 4 },
  photoCountText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  thumbStrip:     { backgroundColor: COLORS.bg, borderBottomWidth: 1, borderColor: COLORS.border },
  thumbRow:       { flexDirection: 'row', gap: 6, padding: 8 },
  thumb:          { width: 64, height: 64, borderRadius: RADIUS.sm, overflow: 'hidden', borderWidth: 2, borderColor: 'transparent' },
  thumbActive:    { borderColor: COLORS.orange },

  body:        { padding: 12, gap: 12 },
  card:        { backgroundColor: COLORS.white, borderRadius: RADIUS.lg, padding: 16, ...SHADOW_MD },
  cardTitle:   { fontSize: 15, fontWeight: '800', color: COLORS.navy, marginBottom: 12 },

  titleRow:    { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 8 },
  name:        { fontSize: 20, fontWeight: '800', color: COLORS.navy, lineHeight: 26 },
  sub:         { fontSize: 13, color: COLORS.muted, marginTop: 2 },
  badges:      { gap: 4, alignItems: 'flex-end' },
  verBadge:    { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: COLORS.orange, borderRadius: RADIUS.full, paddingHorizontal: 9, paddingVertical: 3 },
  verText:     { color: COLORS.white, fontSize: 10, fontWeight: '800' },
  openBadge:   { backgroundColor: '#dcfce7', borderRadius: RADIUS.full, paddingHorizontal: 9, paddingVertical: 3 },
  openText:    { color: '#166534', fontSize: 10, fontWeight: '700' },
  closedBadge: { backgroundColor: '#f3f4f6', borderRadius: RADIUS.full, paddingHorizontal: 9, paddingVertical: 3 },
  closedText:  { color: COLORS.muted, fontSize: 10, fontWeight: '700' },

  ratingRow:   { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  ratingBadge: { backgroundColor: COLORS.navy, borderRadius: RADIUS.xs, paddingHorizontal: 10, paddingVertical: 4 },
  ratingNum:   { color: COLORS.white, fontSize: 14, fontWeight: '800' },
  ratingCount: { color: COLORS.muted, fontSize: 12 },

  offerBanner: { backgroundColor: '#fff7ed', borderRadius: RADIUS.sm, padding: 10, marginBottom: 12, borderLeftWidth: 3, borderLeftColor: COLORS.orange },
  offerText:   { color: COLORS.orange, fontSize: 13, fontWeight: '600' },

  actionsScroll: { marginBottom: 16 },
  actions:     { flexDirection: 'row', gap: 8, paddingVertical: 4 },
  btnCall:     { backgroundColor: COLORS.navy, borderRadius: RADIUS.md, paddingHorizontal: 16, paddingVertical: 12 },
  btnCallText: { color: COLORS.white, fontWeight: '700', fontSize: 13 },
  btnBook:     { backgroundColor: COLORS.orange, borderRadius: RADIUS.md, paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 6 },
  btnBookText: { color: COLORS.white, fontWeight: '700', fontSize: 13 },
  btnWA:       { backgroundColor: '#25D366', borderRadius: RADIUS.md, paddingHorizontal: 16, paddingVertical: 12 },
  btnWAText:   { color: COLORS.white, fontWeight: '700', fontSize: 13 },
  btnQuote:    { backgroundColor: '#f3f4f6', borderRadius: RADIUS.md, paddingHorizontal: 16, paddingVertical: 12, borderWidth: 1, borderColor: COLORS.border },
  btnQuoteText:{ color: COLORS.navy, fontWeight: '700', fontSize: 13 },
  btnDir:      { backgroundColor: '#f3f4f6', borderRadius: RADIUS.md, paddingHorizontal: 16, paddingVertical: 12, borderWidth: 1, borderColor: COLORS.border },
  btnDirText:  { color: COLORS.navy, fontWeight: '700', fontSize: 13 },
  btnSave:     { backgroundColor: '#f3f4f6', borderRadius: RADIUS.md, paddingHorizontal: 16, paddingVertical: 12, borderWidth: 1, borderColor: COLORS.border, flexDirection: 'row', alignItems: 'center', gap: 6 },
  btnSaved:    { backgroundColor: '#fff7ed', borderColor: COLORS.orange },
  btnSaveText: { color: COLORS.navy, fontWeight: '700', fontSize: 13 },

  infoList:    { gap: 14 },
  infoRow:     { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  infoIcon:    { fontSize: 16, marginTop: 1 },
  infoLabel:   { fontSize: 11, color: COLORS.muted, fontWeight: '700', marginBottom: 2, textTransform: 'uppercase', letterSpacing: 0.3 },
  infoVal:     { fontSize: 13, color: COLORS.subtext, lineHeight: 19 },

  tagsWrap:    { marginTop: 14 },
  tagsLabel:   { fontSize: 12, fontWeight: '700', color: COLORS.muted, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.3 },
  tagsList:    { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tag:         { backgroundColor: '#eff6ff', borderRadius: RADIUS.full, paddingHorizontal: 10, paddingVertical: 4 },
  tagText:     { color: COLORS.navy, fontSize: 11, fontWeight: '600' },

  hourRow:     { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderColor: COLORS.border },
  hourToday:   { backgroundColor: '#fffbeb', marginHorizontal: -4, paddingHorizontal: 4, borderRadius: RADIUS.xs },
  dayLabel:    { fontSize: 13, fontWeight: '600', color: COLORS.navy },
  hourText:    { fontSize: 13, color: COLORS.subtext },

  revHeader:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  writeReview: { color: COLORS.orange, fontWeight: '700', fontSize: 13 },
  reviewForm:  { backgroundColor: COLORS.bg, borderRadius: RADIUS.md, padding: 14, marginBottom: 16 },
  starPicker:  { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 },
  starBtn:     { fontSize: 28, color: '#d1d5db' },
  starOn:      { color: '#f59e0b' },
  starLabel:   { fontSize: 12, color: COLORS.muted, fontWeight: '600' },
  reviewInput: { borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.sm, padding: 12, fontSize: 14, color: COLORS.text, minHeight: 80, marginBottom: 12, backgroundColor: COLORS.white },
  submitBtn:   { backgroundColor: COLORS.orange, borderRadius: RADIUS.md, padding: 13, alignItems: 'center' },
  submitText:  { color: COLORS.white, fontWeight: '700', fontSize: 14 },

  ratingBreakdown: { flexDirection: 'row', gap: 16, marginBottom: 16, alignItems: 'center' },
  bigRating:   { alignItems: 'center', gap: 2 },
  bigNum:      { fontSize: 40, fontWeight: '800', color: COLORS.navy, lineHeight: 44 },
  barRow:      { flexDirection: 'row', alignItems: 'center', gap: 6 },
  barStar:     { fontSize: 11, color: COLORS.muted, width: 24 },
  barTrack:    { flex: 1, height: 6, backgroundColor: '#e5e7eb', borderRadius: 3, overflow: 'hidden' },
  barFill:     { height: '100%', backgroundColor: '#f59e0b', borderRadius: 3 },
  barPct:      { fontSize: 10, color: COLORS.muted, width: 28, textAlign: 'right' },

  reviewSortRow:  { flexDirection: 'row', gap: 7, marginBottom: 14 },
  sortPill:       { paddingHorizontal: 12, paddingVertical: 5, borderRadius: RADIUS.full, backgroundColor: COLORS.bg, borderWidth: 1.5, borderColor: COLORS.border },
  sortPillOn:     { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  sortPillText:   { fontSize: 11, color: COLORS.muted, fontWeight: '600' },
  sortPillTextOn: { color: COLORS.white },
  noReviews:   { textAlign: 'center', color: COLORS.muted, padding: 16, fontSize: 13 },
  reviewCard:  { borderTopWidth: 1, borderColor: COLORS.border, paddingTop: 14, marginTop: 14 },
  reviewHeader:{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  reviewAvatar:{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  reviewAvatarText: { color: COLORS.white, fontWeight: '800', fontSize: 15 },
  reviewerName:{ fontSize: 13, fontWeight: '700', color: COLORS.navy },
  reviewDate:  { fontSize: 11, color: COLORS.muted, marginTop: 1 },
  reviewRatingBadge: { backgroundColor: '#16a34a', borderRadius: RADIUS.full, paddingHorizontal: 9, paddingVertical: 4 },
  reviewRatingText:  { color: COLORS.white, fontSize: 12, fontWeight: '800' },
  reviewText:  { fontSize: 13, color: COLORS.subtext, lineHeight: 19 },
  ownerReply:  { backgroundColor: '#f8f9fb', borderRadius: RADIUS.sm, padding: 10, marginTop: 8, borderLeftWidth: 3, borderLeftColor: COLORS.navy },
  ownerReplyLabel: { fontSize: 11, fontWeight: '700', color: COLORS.navy, marginBottom: 3 },
  ownerReplyText:  { fontSize: 12, color: COLORS.subtext },
  editReplyBtn:    { fontSize: 11, color: COLORS.orange, fontWeight: '700' },
  replyBtn:        { marginTop: 8, alignSelf: 'flex-start', borderWidth: 1, borderColor: COLORS.navy, borderRadius: RADIUS.sm, paddingHorizontal: 10, paddingVertical: 5 },
  replyBtnText:    { fontSize: 11, color: COLORS.navy, fontWeight: '700' },
  replyForm:       { marginTop: 10, borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: 10 },
  replyInput:      { backgroundColor: '#f8f9fb', borderRadius: RADIUS.sm, borderWidth: 1, borderColor: COLORS.border, padding: 10, fontSize: 13, color: COLORS.text, minHeight: 70 },
  replyActions:    { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 8 },
  replyCancelBtn:  { paddingHorizontal: 14, paddingVertical: 7, borderRadius: RADIUS.sm, borderWidth: 1, borderColor: COLORS.border },
  replyCancelText: { fontSize: 12, color: COLORS.muted, fontWeight: '600' },
  replySubmitBtn:  { paddingHorizontal: 14, paddingVertical: 7, borderRadius: RADIUS.sm, backgroundColor: COLORS.navy },
  replySubmitText: { fontSize: 12, color: COLORS.white, fontWeight: '700' },

  // Navigate section
  navBtns:      { flexDirection: 'row', gap: 8, marginTop: 6, flexWrap: 'wrap' },
  navDirBtn:    { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: COLORS.orange, borderRadius: RADIUS.sm, paddingHorizontal: 11, paddingVertical: 6 },
  navDirText:   { fontSize: 11, fontWeight: '700', color: COLORS.white },
  navCopyBtn:   { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: RADIUS.sm, borderWidth: 1, borderColor: COLORS.border, backgroundColor: '#f5f5f5', paddingHorizontal: 11, paddingVertical: 6 },
  navCopyBtnDone: { backgroundColor: '#16a34a', borderColor: '#16a34a' },
  navCopyText:  { fontSize: 11, fontWeight: '600', color: COLORS.navy },

  // Gallery
  lightbox:    { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', justifyContent: 'center' },
  lightboxClose:{ position: 'absolute', top: 50, right: 20, zIndex: 10 },
  lightboxPrev: { position: 'absolute', left: 12, top: '45%', zIndex: 10 },
  lightboxNext: { position: 'absolute', right: 12, top: '45%', zIndex: 10 },
  lightboxImg:  { width: W, height: W, alignSelf: 'center' },
  lightboxCounter: { position: 'absolute', top: 55, alignSelf: 'center', color: COLORS.white, fontWeight: '600' },
  lbThumbsRow:  { position: 'absolute', bottom: 40, left: 0, right: 0 },
  lbThumb:      { width: 56, height: 56, borderRadius: RADIUS.xs, opacity: 0.6, overflow: 'hidden' },
  lbThumbActive:{ opacity: 1, borderWidth: 2, borderColor: COLORS.white },

  // Quote modal
  modalBg:     { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalCard:   { backgroundColor: COLORS.white, borderTopLeftRadius: RADIUS.xl, borderTopRightRadius: RADIUS.xl, padding: 24 },
  modalTitle:  { fontSize: 18, fontWeight: '800', color: COLORS.navy, marginBottom: 16 },
  modalInput:  { borderWidth: 1, borderColor: COLORS.border, borderRadius: RADIUS.sm, padding: 12, fontSize: 14, color: COLORS.text, marginBottom: 10 },

  // Bottom bar
  bottomBar:   { flexDirection: 'row', gap: 8, padding: 12, backgroundColor: COLORS.white, borderTopWidth: 1, borderColor: COLORS.border },
  bottomCall:  { flex: 1, backgroundColor: COLORS.navy, borderRadius: RADIUS.md, padding: 13, alignItems: 'center' },
  bottomCallText: { color: COLORS.white, fontWeight: '700', fontSize: 14 },
  bottomBook:  { flex: 2, backgroundColor: COLORS.orange, borderRadius: RADIUS.md, padding: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  bottomBookText: { color: COLORS.white, fontWeight: '700', fontSize: 14 },
  bottomWA:    { width: 48, backgroundColor: '#25D366', borderRadius: RADIUS.md, alignItems: 'center', justifyContent: 'center' },
  bottomWAText:{ fontSize: 20 },
});
