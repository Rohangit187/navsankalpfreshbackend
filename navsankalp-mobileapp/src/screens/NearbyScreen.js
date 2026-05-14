import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, TextInput,
  StyleSheet, ActivityIndicator, Alert, Linking, RefreshControl,
  Keyboard,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, RADIUS } from '../theme';
import BusinessCard from '../components/BusinessCard';
import { SkeletonList } from '../components/SkeletonCard';
import LocationRationaleModal from '../components/LocationRationaleModal';
import api from '../lib/api';

export default function NearbyScreen({ navigation }) {
  const [listings, setListings]   = useState([]);
  const [loading, setLoading]     = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [initialLoad, setInitialLoad] = useState(true);
  const [denied, setDenied]       = useState(false);
  const [coords, setCoords]       = useState(null);
  const [locLabel, setLocLabel]   = useState('');
  const [isGPS, setIsGPS]         = useState(false);
  const [locErr, setLocErr]       = useState('');
  const [radius, setRadius]       = useState(5);

  // Location search
  const [locInput, setLocInput]       = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [sugLoading, setSugLoading]   = useState(false);
  const [showSug, setShowSug]         = useState(false);
  const [showRationale, setShowRationale] = useState(false);
  const debounceTimer = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    // Show rationale first if permission not yet decided; silently detect if already granted
    Location.getForegroundPermissionsAsync().then(({ status, canAskAgain }) => {
      if (status === 'granted') { detectGPS(); }
      else if (!canAskAgain) { setDenied(true); setInitialLoad(false); }
      else { setShowRationale(true); setInitialLoad(false); setLoading(false); }
    });
  }, []);

  useEffect(() => {
    if (coords) fetchNearby(coords.lat, coords.lng, radius);
  }, [radius, coords]);

  // ── Fetch listings ──────────────────────────────────────────
  const fetchNearby = async (lat, lng, r, isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const data = await api.get('/listings/nearby', {
        params: { lat, lng, radius: r * 1000, limit: 30 },
      });
      setListings(data.listings || []);
    } catch (_) {}
    setLoading(false);
    setRefreshing(false);
    setInitialLoad(false);
  };

  const onRefresh = useCallback(() => {
    if (coords) fetchNearby(coords.lat, coords.lng, radius, true);
  }, [coords, radius]);

  // ── Settings helper ─────────────────────────────────────────
  const openSettings = () => {
    Alert.alert(
      'Location Permission Required',
      'Location access is disabled. Open Settings and enable location for Navsankalp.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Open Settings', onPress: () => Linking.openSettings() },
      ]
    );
  };

  // ── GPS detection ───────────────────────────────────────────
  const detectGPS = async () => {
    setLocErr('');
    setDenied(false);
    setLoading(true);
    setInitialLoad(true);
    Keyboard.dismiss();
    try {
      const existing = await Location.getForegroundPermissionsAsync();
      if (existing.status !== 'granted' && !existing.canAskAgain) {
        setLoading(false);
        setInitialLoad(false);
        setDenied(true);
        openSettings();
        return;
      }
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setDenied(true);
        setLoading(false);
        setInitialLoad(false);
        return;
      }
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const { latitude: lat, longitude: lng } = loc.coords;

      // Reverse geocode
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json&zoom=16&addressdetails=1`,
          { headers: { 'Accept-Language': 'en', 'User-Agent': 'NavsankalpApp/1.0' } }
        );
        const data = await res.json();
        const addr = data.address || {};
        const area = addr.neighbourhood || addr.suburb || addr.quarter
          || addr.residential || addr.village || addr.city_district
          || addr.locality || addr.city || 'Your Location';
        setLocLabel(area);
        setLocInput('');
      } catch (_) {
        setLocLabel('Your GPS Location');
      }

      setIsGPS(true);
      setCoords({ lat, lng });
    } catch (_) {
      setLocErr('Location timed out. Please try again or search manually below.');
      setLoading(false);
      setInitialLoad(false);
    }
  };

  // ── Location search (debounced Nominatim) ───────────────────
  const fetchSuggestions = async (text) => {
    if (!text.trim()) { setSuggestions([]); setShowSug(false); return; }
    setSugLoading(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(text)}&format=json&limit=6&countrycodes=in`,
        { headers: { 'Accept-Language': 'en', 'User-Agent': 'NavsankalpApp/1.0' } }
      );
      const data = await res.json();
      setSuggestions(data);
      setShowSug(data.length > 0);
    } catch (_) {}
    setSugLoading(false);
  };

  const handleLocInput = (text) => {
    setLocInput(text);
    clearTimeout(debounceTimer.current);
    if (!text.trim()) { setSuggestions([]); setShowSug(false); return; }
    debounceTimer.current = setTimeout(() => fetchSuggestions(text), 400);
  };

  const pickSuggestion = (s) => {
    const shortName = s.display_name.split(',').slice(0, 3).join(', ');
    setLocInput(shortName);
    setLocLabel(shortName);
    setSuggestions([]);
    setShowSug(false);
    setIsGPS(false);
    Keyboard.dismiss();
    const c = { lat: parseFloat(s.lat), lng: parseFloat(s.lon) };
    setCoords(c);
  };

  const clearLocInput = () => {
    setLocInput('');
    setSuggestions([]);
    setShowSug(false);
  };

  const changeRadius = (delta) => {
    setRadius(r => Math.min(25, Math.max(1, r + delta)));
  };

  // ── Denied state ────────────────────────────────────────────
  if (denied && !coords) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.center}>
          <Ionicons name="location-off-outline" size={56} color={COLORS.muted} />
          <Text style={styles.deniedTitle}>Location Access Required</Text>
          <Text style={styles.deniedSub}>
            Allow location to auto-detect, or search for an area below.
          </Text>
          <TouchableOpacity style={styles.retryBtn} onPress={detectGPS}>
            <Ionicons name="navigate-outline" size={16} color={COLORS.white} />
            <Text style={styles.retryText}>Allow Location</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.settingsBtn} onPress={openSettings}>
            <Ionicons name="settings-outline" size={15} color={COLORS.navy} />
            <Text style={styles.settingsBtnText}>Open Settings</Text>
          </TouchableOpacity>

          {/* Manual search even when denied */}
          <View style={styles.manualSearchWrap}>
            <Text style={styles.orText}>— or search manually —</Text>
            <View style={styles.searchBarWrap}>
              <Ionicons name="search-outline" size={16} color={COLORS.muted} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search area, locality, city…"
                placeholderTextColor={COLORS.muted}
                value={locInput}
                onChangeText={handleLocInput}
                returnKeyType="search"
                autoCorrect={false}
              />
              {sugLoading && <ActivityIndicator size="small" color={COLORS.muted} />}
            </View>
            {showSug && suggestions.length > 0 && (
              <View style={styles.sugBox}>
                {suggestions.map((s, i) => (
                  <TouchableOpacity
                    key={i}
                    style={[styles.sugItem, i < suggestions.length - 1 && styles.sugBorder]}
                    onPress={() => { setDenied(false); pickSuggestion(s); }}
                  >
                    <Ionicons name="location-outline" size={13} color={COLORS.muted} />
                    <Text style={styles.sugText} numberOfLines={2}>
                      {s.display_name.split(',').slice(0, 4).join(', ')}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        </View>
      </SafeAreaView>
    );
  }

  // ── Main view ───────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <LocationRationaleModal
        visible={showRationale}
        context="nearby"
        onAllow={() => { setShowRationale(false); detectGPS(); }}
        onSkip={() => { setShowRationale(false); setInitialLoad(false); }}
      />

      {/* Sticky header: search + radius controls */}
      <View style={styles.stickyHeader}>
        {/* Location search bar */}
        <View style={styles.searchRow}>
          <View style={styles.searchBar}>
            <Ionicons name="search-outline" size={16} color={COLORS.muted} />
            <TextInput
              ref={inputRef}
              style={styles.searchInput}
              placeholder="Search area, locality, city…"
              placeholderTextColor={COLORS.muted}
              value={locInput}
              onChangeText={handleLocInput}
              returnKeyType="search"
              autoCorrect={false}
            />
            {sugLoading && <ActivityIndicator size="small" color={COLORS.muted} style={{ marginRight: 4 }} />}
            {locInput.length > 0 && !sugLoading && (
              <TouchableOpacity onPress={clearLocInput}>
                <Ionicons name="close-circle" size={16} color={COLORS.muted} />
              </TouchableOpacity>
            )}
          </View>
          <TouchableOpacity style={[styles.gpsBtn, isGPS && styles.gpsBtnActive]} onPress={detectGPS}>
            <Ionicons name="navigate" size={16} color={isGPS ? COLORS.white : COLORS.navy} />
          </TouchableOpacity>
        </View>

        {/* Suggestion dropdown */}
        {showSug && suggestions.length > 0 && (
          <View style={styles.sugBox}>
            {suggestions.map((s, i) => (
              <TouchableOpacity
                key={i}
                style={[styles.sugItem, i < suggestions.length - 1 && styles.sugBorder]}
                onPress={() => pickSuggestion(s)}
              >
                <Ionicons name="location-outline" size={13} color={COLORS.muted} style={{ flexShrink: 0 }} />
                <Text style={styles.sugText} numberOfLines={2}>
                  {s.display_name.split(',').slice(0, 4).join(', ')}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Active location + radius row */}
        {(locLabel || coords) && (
          <View style={styles.controlRow}>
            {/* Location pill */}
            <View style={styles.locPill}>
              <View style={[styles.locDot, isGPS && styles.locDotGPS]} />
              <Text style={styles.locPillText} numberOfLines={1}>
                {locLabel || 'Unknown location'}
              </Text>
              {isGPS && (
                <View style={styles.liveBadge}>
                  <Text style={styles.liveText}>GPS</Text>
                </View>
              )}
            </View>

            {/* Radius */}
            <View style={styles.radiusRow}>
              <TouchableOpacity
                style={[styles.radiusBtn, radius <= 1 && styles.radiusBtnOff]}
                onPress={() => changeRadius(-1)}
                disabled={radius <= 1}
              >
                <Text style={styles.radiusBtnText}>−</Text>
              </TouchableOpacity>
              <Text style={styles.radiusLabel}>{radius} km</Text>
              <TouchableOpacity
                style={[styles.radiusBtn, radius >= 25 && styles.radiusBtnOff]}
                onPress={() => changeRadius(1)}
                disabled={radius >= 25}
              >
                <Text style={styles.radiusBtnText}>+</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {locErr ? (
          <View style={styles.errBanner}>
            <Ionicons name="warning-outline" size={13} color="#92400e" />
            <Text style={styles.errText}>{locErr}</Text>
          </View>
        ) : null}
      </View>

      {/* Results */}
      {initialLoad && loading ? (
        <View style={styles.list}>
          <SkeletonList count={5} height={110} />
        </View>
      ) : !coords ? (
        <View style={styles.noCoordBox}>
          <Text style={{ fontSize: 40, marginBottom: 12 }}>🗺️</Text>
          <Text style={styles.noCoordTitle}>Search a location above</Text>
          <Text style={styles.noCoordSub}>Type any area, locality or city to find businesses nearby</Text>
        </View>
      ) : (
        <FlatList
          data={listings}
          keyExtractor={i => i._id}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets={true}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[COLORS.orange]}
              tintColor={COLORS.orange}
            />
          }
          ListHeaderComponent={
            !loading && listings.length > 0 ? (
              <Text style={styles.resultCount}>
                {listings.length} business{listings.length !== 1 ? 'es' : ''} within {radius} km
              </Text>
            ) : null
          }
          renderItem={({ item }) => (
            <BusinessCard
              listing={item}
              onPress={() => navigation.navigate('ListingDetail', { id: item._id })}
            />
          )}
          ListFooterComponent={loading && !initialLoad
            ? <ActivityIndicator color={COLORS.orange} style={{ paddingVertical: 20 }} />
            : null
          }
          ListEmptyComponent={!loading ? (
            <View style={styles.empty}>
              <Text style={{ fontSize: 44, marginBottom: 12 }}>📍</Text>
              <Text style={styles.emptyTitle}>No businesses within {radius} km</Text>
              <Text style={styles.emptySub}>Try increasing the radius or search a different area</Text>
              <TouchableOpacity style={styles.widerBtn} onPress={() => changeRadius(5)}>
                <Text style={styles.widerBtnText}>Expand to {Math.min(radius + 5, 25)} km</Text>
              </TouchableOpacity>
            </View>
          ) : null}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },

  // ── Sticky header ──────────────────────────
  stickyHeader: {
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 10,
    zIndex: 100,
    elevation: 10,
  },
  searchRow:  { flexDirection: 'row', alignItems: 'center', gap: 8 },
  searchBar:  {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: COLORS.bg, borderRadius: RADIUS.md,
    borderWidth: 1.5, borderColor: COLORS.border,
    paddingHorizontal: 12, paddingVertical: 10,
  },
  searchInput:{ flex: 1, fontSize: 14, color: COLORS.text, padding: 0 },
  gpsBtn:     {
    width: 42, height: 42, borderRadius: RADIUS.md,
    backgroundColor: COLORS.bg, borderWidth: 1.5, borderColor: COLORS.border,
    alignItems: 'center', justifyContent: 'center',
  },
  gpsBtnActive: { backgroundColor: COLORS.navy, borderColor: COLORS.navy },

  // ── Suggestions ────────────────────────────
  sugBox:   {
    backgroundColor: COLORS.white,
    borderWidth: 1.5, borderColor: COLORS.border,
    borderRadius: RADIUS.md, marginTop: 4,
    overflow: 'hidden',
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.10, shadowRadius: 8, elevation: 6,
  },
  sugItem:  { flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: 11, paddingHorizontal: 13 },
  sugBorder:{ borderBottomWidth: 1, borderColor: COLORS.border },
  sugText:  { flex: 1, fontSize: 13, color: COLORS.navy, lineHeight: 18 },

  // ── Control row ────────────────────────────
  controlRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 9, gap: 8 },

  locPill:    { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: COLORS.bg, borderRadius: RADIUS.full, paddingHorizontal: 10, paddingVertical: 6, borderWidth: 1, borderColor: COLORS.border },
  locDot:     { width: 7, height: 7, borderRadius: 4, backgroundColor: COLORS.muted, flexShrink: 0 },
  locDotGPS:  { backgroundColor: '#22c55e' },
  locPillText:{ flex: 1, fontSize: 12, color: COLORS.navy, fontWeight: '600' },
  liveBadge:  { backgroundColor: '#dcfce7', borderRadius: RADIUS.full, paddingHorizontal: 7, paddingVertical: 2 },
  liveText:   { fontSize: 9, fontWeight: '800', color: '#166534' },

  radiusRow:     { flexDirection: 'row', alignItems: 'center', gap: 6 },
  radiusLabel:   { fontSize: 13, fontWeight: '700', color: COLORS.navy, minWidth: 42, textAlign: 'center' },
  radiusBtn:     { width: 30, height: 30, borderRadius: 15, backgroundColor: COLORS.navy, alignItems: 'center', justifyContent: 'center' },
  radiusBtnOff:  { backgroundColor: COLORS.border },
  radiusBtnText: { color: COLORS.white, fontSize: 18, fontWeight: '700', lineHeight: 22 },

  errBanner:  { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8, backgroundColor: '#fffbeb', borderRadius: RADIUS.sm, padding: 8 },
  errText:    { flex: 1, fontSize: 11, color: '#92400e', fontWeight: '600' },

  // ── List ───────────────────────────────────
  list:       { padding: 14 },
  resultCount:{ fontSize: 12, color: COLORS.muted, fontWeight: '600', marginBottom: 10 },

  // ── Empty / No coords ──────────────────────
  noCoordBox:   { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  noCoordTitle: { fontSize: 16, fontWeight: '700', color: COLORS.navy, marginBottom: 8, textAlign: 'center' },
  noCoordSub:   { fontSize: 13, color: COLORS.muted, textAlign: 'center', lineHeight: 19 },
  empty:        { alignItems: 'center', paddingTop: 40 },
  emptyTitle:   { fontSize: 15, fontWeight: '700', color: COLORS.navy, marginBottom: 6, textAlign: 'center' },
  emptySub:     { fontSize: 12, color: COLORS.muted, textAlign: 'center', marginBottom: 20, lineHeight: 18 },
  widerBtn:     { backgroundColor: COLORS.navy, borderRadius: RADIUS.md, paddingHorizontal: 22, paddingVertical: 11 },
  widerBtnText: { color: COLORS.white, fontWeight: '700', fontSize: 13 },

  // ── Denied state ───────────────────────────
  center:       { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28 },
  deniedTitle:  { fontSize: 17, fontWeight: '700', color: COLORS.navy, marginTop: 16, marginBottom: 8, textAlign: 'center' },
  deniedSub:    { fontSize: 13, color: COLORS.muted, textAlign: 'center', lineHeight: 20, marginBottom: 24 },
  retryBtn:     { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: COLORS.orange, borderRadius: RADIUS.md, paddingHorizontal: 24, paddingVertical: 12 },
  retryText:    { color: COLORS.white, fontWeight: '700', fontSize: 14 },
  settingsBtn:  { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 12, paddingHorizontal: 20, paddingVertical: 10, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: COLORS.navy },
  settingsBtnText: { color: COLORS.navy, fontWeight: '700', fontSize: 13 },
  orText:       { fontSize: 12, color: COLORS.muted, textAlign: 'center', marginVertical: 16 },
  manualSearchWrap: { width: '100%', marginTop: 8 },

  // ── Misc ───────────────────────────────────
  locatingText: { marginTop: 12, color: COLORS.muted, fontSize: 14 },
});
