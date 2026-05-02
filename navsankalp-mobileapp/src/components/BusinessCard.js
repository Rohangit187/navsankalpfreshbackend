import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Linking, Share } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { COLORS, RADIUS } from '../theme';

const GRAD_PAIRS = [
  ['#1B3A6B', '#2a5298'],
  ['#0F6E56', '#10b981'],
  ['#7C3AED', '#a855f7'],
  ['#C026D3', '#ec4899'],
  ['#E8763A', '#f97316'],
  ['#0284C7', '#0ea5e9'],
];

function distLabel(metres) {
  if (metres == null) return null;
  return metres < 1000 ? `${Math.round(metres)} m` : `${(metres / 1000).toFixed(1)} km`;
}

function openCall(phone) {
  if (!phone) return;
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  Linking.openURL(`tel:${phone}`);
}

function openWA(phone) {
  if (!phone) return;
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  const digits = phone.replace(/\D/g, '');
  const num = digits.startsWith('91') ? digits : `91${digits}`;
  Linking.openURL(`https://wa.me/${num}`);
}

async function shareListing(listing) {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  try {
    await Share.share({
      title: listing.name,
      message: `Check out ${listing.name} on Navsankalp!\nhttps://navsankalp.com/listing/${listing._id}`,
    });
  } catch {}
}

function BusinessCard({ listing, onPress, horizontal }) {
  const photo   = listing.photos?.[0]?.url;
  const initial = (listing.name || '?').charAt(0).toUpperCase();
  const grad    = GRAD_PAIRS[(listing.name?.charCodeAt(0) || 0) % GRAD_PAIRS.length];
  const city    = listing.address?.city;
  const area    = listing.address?.line2;
  const phone   = listing.phone;
  const wa      = listing.whatsapp || listing.phone;
  const dist    = distLabel(listing.distance);
  const cat     = listing.subcategory || listing.category?.replace(/-/g, ' ');

  // Dot-separated meta: "Category · Area · 1.2 km"
  const metaParts = [cat, area || city, dist].filter(Boolean);
  const metaLine  = metaParts.join('  ·  ');

  const handlePress = () => {
    Haptics.selectionAsync();
    onPress?.();
  };

  /* ── Horizontal card (HomeScreen sections) ─────────────────────────────── */
  if (horizontal) {
    return (
      <TouchableOpacity
        style={styles.hCard}
        onPress={handlePress}
        onLongPress={() => shareListing(listing)}
        activeOpacity={0.9}
      >
        {/* Image with overlays */}
        <View style={styles.hPhoto}>
          {photo
            ? <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} contentFit="cover" transition={250} />
            : <LinearGradient colors={grad} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
                <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={styles.hInitial}>{initial}</Text>
                </View>
              </LinearGradient>
          }

          {/* Gradient: top 40% stays clear, then fades dark */}
          <LinearGradient
            colors={['transparent', 'transparent', 'rgba(0,0,0,0.82)']}
            locations={[0, 0.4, 1]}
            style={styles.hOverlay}
          />

          {/* Rating — top-right green badge */}
          {listing.rating > 0 && (
            <View style={styles.hRatingBadge}>
              <Text style={styles.hRatingText}>★ {listing.rating.toFixed(1)}</Text>
            </View>
          )}

          {/* Verified — top-left icon */}
          {listing.isApproved && (
            <View style={styles.hVerBadge}>
              <Ionicons name="shield-checkmark" size={10} color={COLORS.white} />
            </View>
          )}

          {/* Name + distance ON the image (Swiggy-style) */}
          <View style={styles.hPhotoBottom}>
            <Text style={styles.hPhotoName} numberOfLines={2}>{listing.name}</Text>
            {dist && <Text style={styles.hPhotoDist}>{dist} away</Text>}
          </View>
        </View>

        {/* Compact body — just category and rating */}
        <View style={styles.hBody}>
          <Text style={styles.hCat} numberOfLines={1}>
            {cat}{city ? `  ·  ${city}` : ''}
          </Text>
          <View style={styles.hRatingRow}>
            {listing.reviewCount > 0 ? (
              <>
                <Text style={styles.hStarIcon}>★</Text>
                <Text style={styles.hStarVal}>{listing.rating?.toFixed(1)}</Text>
                <Text style={styles.hRevCount}> ({listing.reviewCount})</Text>
              </>
            ) : (
              <View style={styles.hNewBadge}>
                <Text style={styles.hNewText}>New</Text>
              </View>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  }

  /* ── Vertical card (Search / Nearby / Featured) ─────────────────────────── */
  return (
    <TouchableOpacity
      style={styles.card}
      onPress={handlePress}
      onLongPress={() => shareListing(listing)}
      activeOpacity={0.95}
    >
      {/* ── Image section ── */}
      <View style={styles.photo}>
        {photo
          ? <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} contentFit="cover" transition={250} />
          : <LinearGradient colors={grad} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
              <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={styles.initial}>{initial}</Text>
              </View>
            </LinearGradient>
        }

        {/* Rich gradient — Swiggy covers ~55% from bottom */}
        <LinearGradient
          colors={['transparent', 'transparent', 'rgba(0,0,0,0.78)']}
          locations={[0, 0.35, 1]}
          style={styles.photoOverlay}
        />

        {/* Top-left: Verified */}
        {listing.isApproved && (
          <View style={styles.verBadge}>
            <Ionicons name="shield-checkmark" size={10} color={COLORS.white} />
            <Text style={styles.verText}>Verified</Text>
          </View>
        )}

        {/* Top-right: Rating — Swiggy green */}
        {listing.rating > 0 && (
          <View style={styles.ratingBadge}>
            <Text style={styles.ratingBadgeText}>★ {listing.rating.toFixed(1)}</Text>
          </View>
        )}

        {/* Bottom of image: offer text + distance pill */}
        <View style={styles.photoBottom}>
          {listing.offer?.text ? (
            <Text style={styles.offerOnImg} numberOfLines={1}>🏷 {listing.offer.text}</Text>
          ) : <View style={{ flex: 1 }} />}
          {dist && (
            <View style={styles.distPill}>
              <Ionicons name="navigate" size={9} color={COLORS.white} />
              <Text style={styles.distText}>{dist}</Text>
            </View>
          )}
        </View>
      </View>

      {/* ── Body section ── */}
      <View style={styles.body}>

        {/* Name + share */}
        <View style={styles.nameRow}>
          <Text style={styles.name} numberOfLines={1}>{listing.name}</Text>
          <TouchableOpacity
            onPress={() => shareListing(listing)}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            style={styles.shareBtn}
          >
            <Ionicons name="share-social-outline" size={18} color={COLORS.muted} />
          </TouchableOpacity>
        </View>

        {/* Meta: Category · Area · Distance */}
        {metaLine ? <Text style={styles.meta} numberOfLines={1}>{metaLine}</Text> : null}

        {/* Rating row */}
        {listing.reviewCount > 0 ? (
          <View style={styles.ratingRow}>
            <Text style={styles.ratingStar}>★</Text>
            <Text style={styles.ratingVal}>{listing.rating?.toFixed(1)}</Text>
            <Text style={styles.ratingReviews}> · {listing.reviewCount} reviews</Text>
          </View>
        ) : (
          <View style={styles.newBadge}>
            <Text style={styles.newText}>✨ New on Navsankalp</Text>
          </View>
        )}

        {/* Feature tags */}
        {(listing.bookingEnabled || listing.homeVisit) && (
          <View style={styles.tagsRow}>
            {listing.bookingEnabled && (
              <View style={styles.tag}>
                <Ionicons name="calendar-outline" size={10} color="#7C3AED" />
                <Text style={styles.tagText}>Bookings</Text>
              </View>
            )}
            {listing.homeVisit && (
              <View style={[styles.tag, styles.tagHome]}>
                <Ionicons name="home-outline" size={10} color="#0F6E56" />
                <Text style={[styles.tagText, styles.tagHomeText]}>Home Visit</Text>
              </View>
            )}
          </View>
        )}

        {/* Divider */}
        <View style={styles.divider} />

        {/* Action row — Swiggy-style compact pills */}
        <View style={styles.actionsRow}>
          {phone && (
            <TouchableOpacity style={[styles.actionBtn, styles.btnCall]} onPress={() => openCall(phone)} activeOpacity={0.8}>
              <Ionicons name="call" size={14} color={COLORS.white} />
              <Text style={styles.btnCallText}>Call</Text>
            </TouchableOpacity>
          )}
          {wa && (
            <TouchableOpacity style={[styles.actionBtn, styles.btnWA]} onPress={() => openWA(wa)} activeOpacity={0.8}>
              <Ionicons name="logo-whatsapp" size={14} color={COLORS.white} />
              <Text style={styles.btnWAText}>Chat</Text>
            </TouchableOpacity>
          )}
          {listing.bookingEnabled ? (
            <TouchableOpacity style={[styles.actionBtn, styles.btnBook]} onPress={handlePress} activeOpacity={0.8}>
              <LinearGradient
                colors={[COLORS.orange, '#f97316']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.btnBookGrad}
              >
                <Ionicons name="calendar-clear-outline" size={13} color={COLORS.white} />
                <Text style={styles.btnBookText}>Book</Text>
              </LinearGradient>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity style={[styles.actionBtn, styles.btnView]} onPress={handlePress} activeOpacity={0.8}>
              <Text style={styles.btnViewText}>View</Text>
              <Ionicons name="chevron-forward" size={13} color={COLORS.navy} />
            </TouchableOpacity>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
}

export default React.memo(BusinessCard);

const styles = StyleSheet.create({
  /* ══════════════════════════════════════════
     VERTICAL CARD
  ══════════════════════════════════════════ */
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    marginBottom: 16,
    overflow: 'hidden',
    // Swiggy-style shadow: soft, wide spread
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.10,
    shadowRadius: 14,
    elevation: 4,
  },

  photo: { width: '100%', height: 190, backgroundColor: '#e2e8f0' },
  initial: { fontSize: 56, fontWeight: '900', color: COLORS.white },

  // Covers bottom 65% of image
  photoOverlay: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 },

  verBadge: {
    position: 'absolute', top: 12, left: 12,
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: COLORS.orange,
    borderRadius: RADIUS.full,
    paddingHorizontal: 10, paddingVertical: 4,
  },
  verText: { color: COLORS.white, fontSize: 10, fontWeight: '800' },

  // Green rating badge — Swiggy signature
  ratingBadge: {
    position: 'absolute', top: 12, right: 12,
    backgroundColor: '#16a34a',
    borderRadius: RADIUS.full,
    paddingHorizontal: 10, paddingVertical: 4,
  },
  ratingBadgeText: { color: COLORS.white, fontSize: 12, fontWeight: '800' },

  photoBottom: {
    position: 'absolute', bottom: 12, left: 12, right: 12,
    flexDirection: 'row', alignItems: 'flex-end', gap: 8,
  },
  offerOnImg: {
    flex: 1,
    color: COLORS.white,
    fontSize: 11,
    fontWeight: '800',
    textShadowColor: 'rgba(0,0,0,0.4)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  distPill: {
    flexDirection: 'row', alignItems: 'center', gap: 3,
    backgroundColor: 'rgba(255,255,255,0.22)',
    borderRadius: RADIUS.full,
    paddingHorizontal: 9, paddingVertical: 4,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)',
  },
  distText: { fontSize: 10, fontWeight: '700', color: COLORS.white },

  /* Body */
  body: { paddingHorizontal: 14, paddingTop: 13, paddingBottom: 12 },

  nameRow: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', marginBottom: 4,
  },
  name: { flex: 1, fontSize: 17, fontWeight: '800', color: '#0F172A', marginRight: 8 },
  shareBtn: { padding: 2 },

  meta: { fontSize: 12, color: COLORS.muted, marginBottom: 6, lineHeight: 17 },

  // Rating row — green star (Zomato/Swiggy)
  ratingRow: {
    flexDirection: 'row', alignItems: 'center', marginBottom: 10,
  },
  ratingStar: { fontSize: 13, color: '#16a34a', fontWeight: '900' },
  ratingVal:  { fontSize: 13, color: '#15803D', fontWeight: '800', marginLeft: 3 },
  ratingReviews: { fontSize: 12, color: COLORS.muted, fontWeight: '500' },

  newBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#FFF7ED',
    borderRadius: RADIUS.full,
    paddingHorizontal: 10, paddingVertical: 4,
    marginBottom: 10,
    borderWidth: 1, borderColor: '#FED7AA',
  },
  newText: { fontSize: 11, color: COLORS.orange, fontWeight: '700' },

  tagsRow:  { flexDirection: 'row', gap: 7, marginBottom: 10, flexWrap: 'wrap' },
  tag:      {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: '#F5F3FF',
    borderRadius: RADIUS.full,
    paddingHorizontal: 10, paddingVertical: 4,
    borderWidth: 1, borderColor: '#DDD6FE',
  },
  tagText:  { fontSize: 10, fontWeight: '700', color: '#7C3AED' },
  tagHome:  { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' },
  tagHomeText: { color: '#0F6E56' },

  divider: { height: 1, backgroundColor: '#F1F5F9', marginBottom: 11 },

  // Action row — compact pill buttons
  actionsRow: { flexDirection: 'row', gap: 8 },
  actionBtn:  {
    flex: 1, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: 5,
    borderRadius: RADIUS.full, paddingVertical: 10,
  },

  btnCall:     { backgroundColor: COLORS.navy },
  btnCallText: { color: COLORS.white, fontSize: 12, fontWeight: '700' },

  btnWA:     { backgroundColor: '#25D366' },
  btnWAText: { color: COLORS.white, fontSize: 12, fontWeight: '700' },

  btnBook:     { overflow: 'hidden', borderRadius: RADIUS.full, paddingVertical: 0 },
  btnBookGrad: {
    width: '100%',
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: 5,
    paddingVertical: 10,
  },
  btnBookText: { color: COLORS.white, fontSize: 12, fontWeight: '700' },

  btnView:     { flex: 0, paddingHorizontal: 18, backgroundColor: '#F1F5F9', borderRadius: RADIUS.full },
  btnViewText: { color: COLORS.navy, fontSize: 12, fontWeight: '700' },

  /* ══════════════════════════════════════════
     HORIZONTAL CARD (HomeScreen)
     Name lives ON the image — Swiggy-style
  ══════════════════════════════════════════ */
  hCard: {
    width: 172,
    backgroundColor: COLORS.white,
    borderRadius: 14,
    marginRight: 12,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.09,
    shadowRadius: 10,
    elevation: 3,
  },

  hPhoto: {
    width: '100%', height: 118,
    backgroundColor: '#e2e8f0',
  },
  hInitial: { fontSize: 38, fontWeight: '900', color: COLORS.white },

  // Covers ~70% from bottom so name is always readable
  hOverlay: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 },

  hRatingBadge: {
    position: 'absolute', top: 8, right: 8,
    backgroundColor: '#16a34a',
    borderRadius: RADIUS.full,
    paddingHorizontal: 7, paddingVertical: 3,
  },
  hRatingText: { color: COLORS.white, fontSize: 10, fontWeight: '800' },

  hVerBadge: {
    position: 'absolute', top: 8, left: 8,
    backgroundColor: COLORS.orange,
    borderRadius: RADIUS.full,
    width: 20, height: 20,
    alignItems: 'center', justifyContent: 'center',
  },

  // Name at bottom of image
  hPhotoBottom: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    padding: 9,
  },
  hPhotoName: {
    fontSize: 13, fontWeight: '800', color: COLORS.white,
    lineHeight: 17,
    textShadowColor: 'rgba(0,0,0,0.3)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  hPhotoDist: { fontSize: 10, color: 'rgba(255,255,255,0.8)', fontWeight: '600', marginTop: 2 },

  // Compact body — just category + rating
  hBody: { paddingHorizontal: 10, paddingVertical: 8, gap: 5 },
  hCat:  { fontSize: 11, color: COLORS.muted, marginBottom: 5, lineHeight: 14 },

  hRatingRow: { flexDirection: 'row', alignItems: 'center' },
  hStarIcon:  { fontSize: 12, color: '#16a34a', fontWeight: '900' },
  hStarVal:   { fontSize: 12, color: '#15803D', fontWeight: '800', marginLeft: 3 },
  hRevCount:  { fontSize: 11, color: COLORS.muted },

  hNewBadge: {
    backgroundColor: '#FFF7ED', borderRadius: RADIUS.full,
    paddingHorizontal: 8, paddingVertical: 2,
    borderWidth: 1, borderColor: '#FED7AA',
  },
  hNewText: { fontSize: 10, fontWeight: '700', color: COLORS.orange },
});
