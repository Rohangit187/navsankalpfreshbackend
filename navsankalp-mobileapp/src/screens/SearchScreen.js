import React, { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import {
  View, Text, TextInput, FlatList, TouchableOpacity,
  StyleSheet, ActivityIndicator, ScrollView, Modal,
  TouchableWithoutFeedback, Alert, Linking, RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import * as Haptics from 'expo-haptics';
import { COLORS, RADIUS } from '../theme';
import BusinessCard from '../components/BusinessCard';
import { SkeletonList } from '../components/SkeletonCard';
import { addSearchHistory, getSearchHistory, clearSearchHistory } from '../lib/storage';
import LocationRationaleModal from '../components/LocationRationaleModal';
import api from '../lib/api';

const FILTER_PILLS = [
  { label: 'Open Now',   icon: '🟢', param: 'openNow',        value: 'true' },
  { label: 'Verified',   icon: '🛡',  param: 'verified',       value: 'true' },
  { label: 'Bookings',   icon: '🗓',  param: 'bookingEnabled', value: 'true' },
  { label: 'Home Visit', icon: '🏠', param: 'homeVisit',       value: 'true' },
  { label: 'Near Me',    icon: '📍', param: 'nearMe',          value: 'true' },
];

const SORT_OPTIONS = [
  { label: 'Relevance', value: 'relevance' },
  { label: '⭐ Rating',  value: 'rating'   },
  { label: '📏 Distance', value: 'distance' },
  { label: '🕒 Newest',  value: 'newest'   },
];

const RATING_OPTIONS = [
  { label: 'All Ratings', value: '' },
  { label: '★ 4.5+',       value: '4.5' },
  { label: '★ 4.0+',       value: '4.0' },
];

export default function SearchScreen({ route, navigation }) {
  const { q = '', category = '', label = '', subcategory: initSub = '', city: initCity = 'Jaipur' } = route.params || {};

  const [search, setSearch]         = useState(q);
  const [listings, setListings]     = useState([]);
  const [loading, setLoading]       = useState(false);
  const [page, setPage]             = useState(1);
  const [total, setTotal]           = useState(0);
  const [suggestion, setSuggestion] = useState(null);

  // Filters
  const [activeFilters, setActiveFilters] = useState([]);
  const [minRating, setMinRating]         = useState('');
  const [sortBy, setSortBy]               = useState('relevance');

  // Categories
  const [cats, setCats]   = useState([]);
  const [selCat, setSelCat] = useState(category);
  const [selSub, setSelSub] = useState(initSub);

  // City filter
  const [cityFilter, setCityFilter]     = useState(initCity);
  const [showCityModal, setShowCityModal] = useState(false);
  const [citySearch, setCitySearch]     = useState('');
  const [citySugs, setCitySugs]         = useState([]);
  const [citySearching, setCitySearching] = useState(false);
  const citySearchTimer = useRef(null);

  // Area search (coordinate-based)
  const [areaInput, setAreaInput]       = useState('');
  const [searchCoords, setSearchCoords] = useState(null);
  const [areaSugs, setAreaSugs]         = useState([]);
  const [areaSearching, setAreaSearching] = useState(false);
  const areaTimer = useRef(null);
  const searchRef = useRef(null);

  useEffect(() => {
    if (!q) setTimeout(() => searchRef.current?.focus(), 300);
    getSearchHistory().then(setSearchHistory);
  }, []);

  // Near Me
  const [geoCoords, setGeoCoords] = useState(null);
  const [geoError, setGeoError]   = useState('');

  // Active modal: 'rating' | 'filters' | 'sort' | null
  const [activeModal, setActiveModal] = useState(null);

  // Search history
  const [searchHistory, setSearchHistory] = useState([]);
  const [showHistory, setShowHistory]     = useState(false);
  const [refreshing, setRefreshing]       = useState(false);
  const [showLocRationale, setShowLocRationale] = useState(false);

  const nearMeActive    = activeFilters.includes('Near Me');
  const effectiveCoords = geoCoords || searchCoords;
  const activeCount     = activeFilters.length + (minRating ? 1 : 0) + (sortBy !== 'relevance' ? 1 : 0) + (selSub ? 1 : 0) + (cityFilter !== initCity ? 1 : 0);

  // ── Fetch categories ────────────────────────────────────────
  useEffect(() => {
    api.get('/categories/settings').then(d => setCats(d.categories || [])).catch(() => {});
  }, []);

  const currentCat   = cats.find(c => c.slug === selCat);
  const subcategories = currentCat?.subcategories || [];

  // ── Reset on filter changes ─────────────────────────────────
  useEffect(() => {
    setPage(1);
    setListings([]);
  }, [selCat, selSub, sortBy, activeFilters, minRating, searchCoords, cityFilter]);

  // ── Fetch listings ──────────────────────────────────────────
  const fetchListings = useCallback(async (p) => {
    setLoading(true);
    try {
      const params = { page: p, limit: 20 };
      // When geo coords are active the radius handles geographic filtering —
      // don't also send city or a Nominatim mismatch ("Jaipur district") kills results
      if (!effectiveCoords) params.city = cityFilter;
      if (search.trim())                        params.q           = search.trim();
      if (selCat)                               params.category    = selCat;
      if (selSub)                               params.subcategory = selSub;
      if (minRating)                            params.minRating   = minRating;
      if (sortBy !== 'relevance' && sortBy !== 'distance') params.sort = sortBy;

      activeFilters.forEach(f => {
        const def = FILTER_PILLS.find(x => x.label === f);
        if (def && def.label !== 'Near Me') params[def.param] = def.value;
      });

      if (effectiveCoords) {
        params.lat    = effectiveCoords.lat;
        params.lng    = effectiveCoords.lng;
        params.radius = 100 * 1000; // 100 km in metres
        if (sortBy === 'distance') params.sort = 'distance';
      }

      const data = await api.get('/listings/search', { params });
      let received = data.listings || [];
      if (sortBy === 'distance' && effectiveCoords) {
        received = [...received].sort((a, b) => (a.distance ?? 9e9) - (b.distance ?? 9e9));
      }
      if (p === 1) setListings(received);
      else setListings(prev => [...prev, ...received]);
      setTotal(data.total || 0);
      setSuggestion(data.suggestion || null);
    } catch (_) {}
    setLoading(false);
  }, [search, selCat, selSub, sortBy, activeFilters, minRating, effectiveCoords, cityFilter, searchCoords]);

  useEffect(() => { fetchListings(page); }, [page]);
  useEffect(() => { fetchListings(1); }, [selCat, selSub, sortBy, activeFilters, minRating, searchCoords, cityFilter]);

  // ── Near Me ─────────────────────────────────────────────────
  const doActivateNearMe = async () => {
    try {
      const existing = await Location.getForegroundPermissionsAsync();
      if (existing.status !== 'granted' && !existing.canAskAgain) {
        Alert.alert(
          'Location Permission Required',
          'Location access is disabled. Please open Settings and enable location for Navsankalp.',
          [{ text: 'Cancel', style: 'cancel' }, { text: 'Open Settings', onPress: () => Linking.openSettings() }]
        );
        return;
      }
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setGeoError('Location access denied. Please allow location to use Near Me.');
        return;
      }
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const coords = { lat: loc.coords.latitude, lng: loc.coords.longitude };
      setGeoCoords(coords);
      setActiveFilters(prev => [...prev.filter(f => f !== 'Near Me'), 'Near Me']);
      setSortBy('distance');
      setGeoError('');
    } catch (_) {
      setGeoError('Could not get location. Please try again.');
    }
  };

  const activateNearMe = async () => {
    const { status } = await Location.getForegroundPermissionsAsync();
    if (status === 'granted') { doActivateNearMe(); return; }
    setShowLocRationale(true);
  };

  const toggleFilter = (lbl) => {
    setGeoError('');
    setActiveModal(null);
    if (lbl === 'Near Me') {
      if (nearMeActive) {
        setActiveFilters(prev => prev.filter(f => f !== 'Near Me'));
        setGeoCoords(null);
        if (sortBy === 'distance') setSortBy('relevance');
      } else { activateNearMe(); }
      return;
    }
    setActiveFilters(prev => prev.includes(lbl) ? prev.filter(x => x !== lbl) : [...prev, lbl]);
  };

  // ── City search ─────────────────────────────────────────────
  const closeCityModal = () => {
    setShowCityModal(false);
    setCitySearch('');
    setCitySugs([]);
  };

  const fetchCitySugs = async (text) => {
    if (!text.trim()) { setCitySugs([]); return; }
    setCitySearching(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(text)}&format=json&limit=6&countrycodes=in&addressdetails=1`,
        { headers: { 'Accept-Language': 'en', 'User-Agent': 'NavsankalpApp/1.0' } }
      );
      const data = await res.json();
      setCitySugs(data);
    } catch (_) {}
    setCitySearching(false);
  };

  const handleCitySearch = (text) => {
    setCitySearch(text);
    clearTimeout(citySearchTimer.current);
    if (!text.trim()) { setCitySugs([]); return; }
    citySearchTimer.current = setTimeout(() => fetchCitySugs(text), 400);
  };

  const pickCity = (name) => {
    setCityFilter(name);
    closeCityModal();
  };

  const clearAll = () => {
    setActiveFilters([]);
    setMinRating('');
    setSortBy('relevance');
    setGeoCoords(null);
    setSearchCoords(null);
    setAreaInput('');
    setAreaSugs([]);
    setGeoError('');
    setSelCat(category);
    setSelSub('');
    setCityFilter(initCity);
    setActiveModal(null);
  };

  // ── Area search ──────────────────────────────────────────────
  const fetchAreaSugs = async (text) => {
    if (!text.trim()) { setAreaSugs([]); return; }
    setAreaSearching(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(text)}&format=json&limit=5&countrycodes=in&addressdetails=1`,
        { headers: { 'Accept-Language': 'en', 'User-Agent': 'NavsankalpApp/1.0' } }
      );
      const data = await res.json();
      setAreaSugs(data);
    } catch (_) {}
    setAreaSearching(false);
  };

  const handleAreaInput = (val) => {
    setAreaInput(val);
    if (!val.trim()) { setSearchCoords(null); setAreaSugs([]); return; }
    clearTimeout(areaTimer.current);
    areaTimer.current = setTimeout(() => fetchAreaSugs(val), 500);
  };

  const pickAreaSug = (s) => {
    const city = s.address?.city || s.address?.town || s.address?.county || cityFilter;
    setAreaInput(s.display_name.split(',').slice(0, 3).join(', '));
    setAreaSugs([]);
    setSearchCoords({ lat: parseFloat(s.lat), lng: parseFloat(s.lon), city });
    setSortBy('distance');
  };

  // Called when user submits the area input without picking from dropdown
  const resolveAreaOnSubmit = async () => {
    if (!areaInput.trim() || searchCoords) return;
    clearTimeout(areaTimer.current);
    setAreaSearching(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(areaInput)}&format=json&limit=1&countrycodes=in&addressdetails=1`,
        { headers: { 'Accept-Language': 'en', 'User-Agent': 'NavsankalpApp/1.0' } }
      );
      const data = await res.json();
      if (data.length > 0) {
        const s = data[0];
        const city = s.address?.city || s.address?.town || s.address?.county || cityFilter;
        setAreaSugs([]);
        setAreaInput(s.display_name.split(',').slice(0, 3).join(', '));
        setSearchCoords({ lat: parseFloat(s.lat), lng: parseFloat(s.lon), city });
        setSortBy('distance');
      }
    } catch (_) {}
    setAreaSearching(false);
  };

  // ── Dynamic title ────────────────────────────────────────────
  const title = search
    ? `${total} result${total !== 1 ? 's' : ''} for "${search}"`
    : selSub   ? `${total} ${selSub}`
    : selCat   ? `${total} ${currentCat?.label || selCat}`
    :             `${total} Businesses in ${cityFilter}`;

  const sortLabel = SORT_OPTIONS.find(s => s.value === sortBy)?.label || 'Sort';

  const onRefresh = async () => {
    setRefreshing(true);
    setPage(1);
    setListings([]);
    await fetchListings(1);
    setRefreshing(false);
  };

  const submitSearch = () => {
    const q = search.trim();
    if (q) { addSearchHistory(q); setSearchHistory(prev => [q, ...prev.filter(h => h !== q)].slice(0, 8)); }
    Haptics.selectionAsync();
    setShowHistory(false);
    setPage(1);
    setListings([]);
    fetchListings(1);
  };

  const pickHistory = (h) => {
    setSearch(h);
    setShowHistory(false);
    setPage(1);
    setListings([]);
    addSearchHistory(h);
    fetchListings(1);
  };

  const deleteHistory = async (h) => {
    const next = searchHistory.filter(x => x !== h);
    setSearchHistory(next);
    await clearSearchHistory();
    // re-save without the deleted item
    for (const item of [...next].reverse()) await addSearchHistory(item);
  };

  // ── Bottom-sheet Modal ───────────────────────────────────────
  const renderModal = (type, options) => (
    <Modal
      visible={activeModal === type}
      transparent
      animationType="fade"
      onRequestClose={() => setActiveModal(null)}
    >
      <TouchableWithoutFeedback onPress={() => setActiveModal(null)}>
        <View style={styles.modalOverlay}>
          <TouchableWithoutFeedback>
            <View style={styles.modalSheet}>
              <View style={styles.modalHandle} />
              <Text style={styles.modalTitle}>
                {type === 'rating' ? '⭐ Filter by Rating' : type === 'filters' ? 'Filters' : '↕ Sort By'}
              </Text>
              {options.map((opt, i) => {
                const isActive = type === 'rating' ? minRating === opt.value
                  : type === 'sort' ? sortBy === opt.value
                  : activeFilters.includes(opt.label);
                const lbl = opt.label || opt.label;
                return (
                  <TouchableOpacity
                    key={opt.value || opt.label}
                    style={[styles.modalItem, isActive && styles.modalItemOn, i < options.length - 1 && styles.modalItemBorder]}
                    onPress={() => {
                      if (type === 'rating') { setMinRating(opt.value); setActiveModal(null); }
                      else if (type === 'sort') {
                        if (opt.value === 'distance' && !effectiveCoords) { activateNearMe(); setActiveModal(null); }
                        else { setSortBy(opt.value); setActiveModal(null); }
                      } else { toggleFilter(opt.label); }
                    }}
                  >
                    <Text style={[styles.modalItemText, isActive && styles.modalItemTextOn]}>
                      {opt.icon ? `${opt.icon} ` : ''}{opt.label}
                    </Text>
                    {isActive && <Ionicons name="checkmark" size={16} color={COLORS.navy} />}
                  </TouchableOpacity>
                );
              })}
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* ── Fixed header ── */}
      <View style={styles.header}>
        {/* Search bar */}
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.back}>
            <Ionicons name="arrow-back" size={22} color={COLORS.navy} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.cityPill} onPress={() => setShowCityModal(true)}>
            <Ionicons name="location" size={11} color={COLORS.orange} />
            <Text style={styles.cityPillText} numberOfLines={1}>{cityFilter}</Text>
            <Ionicons name="chevron-down" size={10} color={COLORS.muted} />
          </TouchableOpacity>
          <View style={styles.searchBox}>
            <Ionicons name="search" size={16} color={COLORS.muted} />
            <TextInput
              ref={searchRef}
              style={styles.searchInput}
              placeholder={label || 'Search businesses, services…'}
              placeholderTextColor={COLORS.muted}
              value={search}
              onChangeText={v => { setSearch(v); setShowHistory(v.length === 0); }}
              onFocus={() => { if (!search) setShowHistory(true); }}
              onBlur={() => setTimeout(() => setShowHistory(false), 150)}
              onSubmitEditing={submitSearch}
              returnKeyType="search"
              autoCorrect={false}
            />
            {search.length > 0 && (
              <TouchableOpacity onPress={() => { setSearch(''); setPage(1); setListings([]); fetchListings(1); }}>
                <Ionicons name="close-circle" size={16} color={COLORS.muted} />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Search history dropdown */}
        {showHistory && searchHistory.length > 0 && (
          <View style={styles.historyBox}>
            <View style={styles.historyHeader}>
              <Text style={styles.historyTitle}>Recent Searches</Text>
              <TouchableOpacity onPress={() => { clearSearchHistory(); setSearchHistory([]); setShowHistory(false); }}>
                <Text style={styles.historyClear}>Clear all</Text>
              </TouchableOpacity>
            </View>
            {searchHistory.map((h, i) => (
              <TouchableOpacity key={i} style={styles.historyItem} onPress={() => pickHistory(h)}>
                <Ionicons name="time-outline" size={14} color={COLORS.muted} />
                <Text style={styles.historyText} numberOfLines={1}>{h}</Text>
                <TouchableOpacity onPress={() => deleteHistory(h)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Ionicons name="close" size={13} color={COLORS.muted} />
                </TouchableOpacity>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Area search */}
        <View style={styles.areaSection}>
          <View style={styles.areaBarRow}>
            <View style={styles.areaBar}>
              <Text style={styles.areaPin}>📍</Text>
              <TextInput
                style={styles.areaInput}
                placeholder="Search by area or locality…"
                placeholderTextColor={COLORS.muted}
                value={areaInput}
                onChangeText={handleAreaInput}
                onSubmitEditing={resolveAreaOnSubmit}
                returnKeyType="search"
                autoCorrect={false}
              />
              {areaSearching
                ? <ActivityIndicator size="small" color={COLORS.muted} style={{ marginRight: 4 }} />
                : searchCoords
                  ? <Text style={styles.areaLocated}>✓</Text>
                  : null
              }
              {areaInput.length > 0 && !areaSearching && (
                <TouchableOpacity onPress={() => { setAreaInput(''); setSearchCoords(null); setAreaSugs([]); }}>
                  <Ionicons name="close-circle" size={15} color={COLORS.muted} />
                </TouchableOpacity>
              )}
            </View>
            {areaInput.length > 0 && !searchCoords && (
              <TouchableOpacity style={styles.areaGoBtn} onPress={resolveAreaOnSubmit}>
                <Ionicons name="arrow-forward" size={15} color={COLORS.white} />
              </TouchableOpacity>
            )}
          </View>
          {areaSugs.length > 0 && (
            <View style={styles.areaSugBox}>
              {areaSugs.map((s, i) => (
                <TouchableOpacity
                  key={i}
                  style={[styles.areaSugItem, i < areaSugs.length - 1 && { borderBottomWidth: 1, borderColor: COLORS.border }]}
                  onPress={() => pickAreaSug(s)}
                >
                  <Ionicons name="location-outline" size={13} color={COLORS.muted} style={{ marginRight: 6, marginTop: 1 }} />
                  <Text style={styles.areaSugText} numberOfLines={2}>
                    {s.display_name.split(',').slice(0, 4).join(', ')}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        {/* Category chips */}
        {cats.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.catBar} contentContainerStyle={styles.catContent}>
            <TouchableOpacity
              style={[styles.catChip, !selCat && styles.catChipOn]}
              onPress={() => { setSelCat(''); setSelSub(''); }}
            >
              <Text style={styles.catEmoji}>🔍</Text>
              <Text style={[styles.catText, !selCat && styles.catTextOn]}>All</Text>
            </TouchableOpacity>
            {cats.map(c => (
              <TouchableOpacity
                key={c.slug}
                style={[styles.catChip, selCat === c.slug && styles.catChipOn]}
                onPress={() => { setSelCat(prev => prev === c.slug ? '' : c.slug); setSelSub(''); }}
              >
                <Text style={styles.catEmoji}>{c.emoji}</Text>
                <Text style={[styles.catText, selCat === c.slug && styles.catTextOn]}>{c.label}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        {/* Subcategory chips */}
        {selCat && subcategories.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.subBar} contentContainerStyle={styles.subContent}>
            <TouchableOpacity
              style={[styles.subChip, !selSub && styles.subChipOn]}
              onPress={() => setSelSub('')}
            >
              <Text style={[styles.subText, !selSub && styles.subTextOn]}>All</Text>
            </TouchableOpacity>
            {subcategories.map(s => (
              <TouchableOpacity
                key={s}
                style={[styles.subChip, selSub === s && styles.subChipOn]}
                onPress={() => setSelSub(prev => prev === s ? '' : s)}
              >
                <Text style={[styles.subText, selSub === s && styles.subTextOn]}>{s}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        {/* Filter bar */}
        <View style={styles.filterBar}>
          {/* Rating dropdown */}
          <TouchableOpacity
            style={[styles.fdropBtn, minRating && styles.fdropBtnOn]}
            onPress={() => { Haptics.selectionAsync(); setActiveModal(activeModal === 'rating' ? null : 'rating'); }}
          >
            <Text style={[styles.fdropText, minRating && styles.fdropTextOn]}>
              ⭐ {minRating ? `${minRating}+` : 'Rating'}
            </Text>
            <Ionicons
              name={activeModal === 'rating' ? 'chevron-up' : 'chevron-down'}
              size={10}
              color={minRating ? COLORS.white : COLORS.muted}
            />
          </TouchableOpacity>

          {/* Filters dropdown */}
          <TouchableOpacity
            style={[styles.fdropBtn, activeFilters.length > 0 && styles.fdropBtnOn]}
            onPress={() => { Haptics.selectionAsync(); setActiveModal(activeModal === 'filters' ? null : 'filters'); }}
          >
            <Text style={[styles.fdropText, activeFilters.length > 0 && styles.fdropTextOn]}>Filters</Text>
            {activeFilters.length > 0 && (
              <View style={styles.countBadge}>
                <Text style={styles.countText}>{activeFilters.length}</Text>
              </View>
            )}
            <Ionicons
              name={activeModal === 'filters' ? 'chevron-up' : 'chevron-down'}
              size={10}
              color={activeFilters.length > 0 ? COLORS.white : COLORS.muted}
            />
          </TouchableOpacity>

          {/* Sort dropdown */}
          <TouchableOpacity
            style={[styles.fdropBtn, sortBy !== 'relevance' && styles.fdropBtnOn]}
            onPress={() => { Haptics.selectionAsync(); setActiveModal(activeModal === 'sort' ? null : 'sort'); }}
          >
            <Text style={[styles.fdropText, sortBy !== 'relevance' && styles.fdropTextOn]} numberOfLines={1}>
              {sortLabel}
            </Text>
            <Ionicons
              name={activeModal === 'sort' ? 'chevron-up' : 'chevron-down'}
              size={10}
              color={sortBy !== 'relevance' ? COLORS.white : COLORS.muted}
            />
          </TouchableOpacity>

          {activeCount > 0 && (
            <TouchableOpacity style={styles.clearPill} onPress={clearAll}>
              <Text style={styles.clearPillText}>✕ Clear</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Geo messages */}
        {geoError ? (
          <View style={styles.geoError}>
            <Ionicons name="warning-outline" size={13} color="#92400e" />
            <Text style={styles.geoErrorText}>{geoError}</Text>
          </View>
        ) : searchCoords && areaInput ? (
          <View style={styles.geoSuccess}>
            <Text style={styles.geoSuccessText}>
              📍 Within 100 km of {areaInput.split(',')[0]} · sorted by distance
            </Text>
          </View>
        ) : nearMeActive && sortBy === 'distance' ? (
          <View style={styles.geoSuccess}>
            <Text style={styles.geoSuccessText}>📍 Within 100 km of your location · sorted by distance</Text>
          </View>
        ) : null}
      </View>

      {/* ── Results FlatList ── */}
      <FlatList
        data={listings}
        keyExtractor={i => i._id}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets={true}
        removeClippedSubviews={true}
        maxToRenderPerBatch={10}
        windowSize={10}
        initialNumToRender={8}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.orange} colors={[COLORS.orange]} />}
        onScroll={() => { if (activeModal) setActiveModal(null); }}
        ListHeaderComponent={
          <View>
            {/* Result title row */}
            <View style={styles.resultHdr}>
              <Text style={styles.resultTitle}>
                {loading && page === 1 ? 'Searching…' : title}
              </Text>
              {activeCount > 0 && (
                <TouchableOpacity onPress={clearAll}>
                  <Text style={styles.clearAllText}>
                    ✕ Clear {activeCount > 1 ? `${activeCount} filters` : 'filter'}
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Suggestion row */}
            {suggestion && !loading && (
              <View style={styles.sugRow}>
                <Text style={styles.sugText}>
                  Did you mean{' '}
                  <Text
                    style={styles.sugLink}
                    onPress={() => { setSearch(suggestion); fetchListings(1); }}
                  >
                    "{suggestion}"
                  </Text>
                  ?
                </Text>
              </View>
            )}

            {/* Skeleton loading */}
            {loading && page === 1 && <SkeletonList count={4} height={110} gap={12} />}
          </View>
        }
        renderItem={({ item }) => (
          <BusinessCard
            listing={item}
            onPress={() => navigation.navigate('ListingDetail', { id: item._id })}
          />
        )}
        onEndReached={() => { if (listings.length < total && !loading) setPage(p => p + 1); }}
        onEndReachedThreshold={0.4}
        ListFooterComponent={
          loading && page > 1 ? (
            <ActivityIndicator color={COLORS.navy} style={{ padding: 16 }} />
          ) : !loading && listings.length > 0 && listings.length < total ? (
            <TouchableOpacity style={styles.loadMore} onPress={() => setPage(p => p + 1)}>
              <Text style={styles.loadMoreText}>Load more · {total - listings.length} remaining</Text>
            </TouchableOpacity>
          ) : null
        }
        ListEmptyComponent={!loading ? (
          <View style={styles.empty}>
            <Text style={styles.emptyIcon}>🔍</Text>
            <Text style={styles.emptyTitle}>No businesses found</Text>
            <Text style={styles.emptySub}>Try a different search or remove some filters</Text>
            {(selCat || search || activeCount > 0) && (
              <TouchableOpacity style={styles.clearAllBtn} onPress={clearAll}>
                <Text style={styles.clearAllBtnText}>Clear all filters</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : null}
      />

      {/* ── Modals ── */}
      {renderModal('rating',  RATING_OPTIONS)}
      {renderModal('filters', FILTER_PILLS)}
      {renderModal('sort',    SORT_OPTIONS)}

      {/* ── City picker modal ── */}
      <Modal visible={showCityModal} transparent animationType="slide" onRequestClose={closeCityModal}>
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={closeCityModal}>
          <View style={styles.cityModal} onStartShouldSetResponder={() => true}>
            <View style={styles.modalHandle} />
            <View style={styles.cityModalHeader}>
              <Text style={styles.cityModalTitle}>📍 Change Location</Text>
              <TouchableOpacity onPress={closeCityModal}>
                <Ionicons name="close" size={20} color={COLORS.navy} />
              </TouchableOpacity>
            </View>

            {/* Search input */}
            <View style={styles.citySearchBar}>
              <Ionicons name="search-outline" size={15} color={COLORS.muted} />
              <TextInput
                style={styles.citySearchInput}
                placeholder="Search city, area, locality…"
                placeholderTextColor={COLORS.muted}
                value={citySearch}
                onChangeText={handleCitySearch}
                autoCorrect={false}
                autoFocus
              />
              {citySearching
                ? <ActivityIndicator size="small" color={COLORS.muted} />
                : citySearch.length > 0
                  ? <TouchableOpacity onPress={() => { setCitySearch(''); setCitySugs([]); }}>
                      <Ionicons name="close-circle" size={15} color={COLORS.muted} />
                    </TouchableOpacity>
                  : null
              }
            </View>

            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              {citySearch.trim() ? (
                citySugs.length > 0
                  ? citySugs.map((s, i) => {
                      const displayName = s.display_name.split(',').slice(0, 2).join(', ');
                      // Use actual city from Nominatim address so it matches address.city in DB
                      const realCity = s.address?.city || s.address?.town || s.address?.county || s.display_name.split(',')[0].trim();
                      return (
                        <TouchableOpacity key={i} style={styles.cityItem} onPress={() => pickCity(realCity)}>
                          <Ionicons name="location-outline" size={14} color={COLORS.muted} />
                          <Text style={styles.cityItemText} numberOfLines={2}>{displayName}</Text>
                          <Text style={styles.cityItemSub}>{realCity}</Text>
                          {cityFilter === realCity && <Ionicons name="checkmark" size={15} color={COLORS.orange} />}
                        </TouchableOpacity>
                      );
                    })
                  : !citySearching
                    ? <Text style={styles.cityNoResults}>No locations found</Text>
                    : null
              ) : (
                ['Jaipur','Delhi','Mumbai','Bangalore','Hyderabad','Chennai','Pune','Kolkata','Ahmedabad','Surat'].map(city => (
                  <TouchableOpacity key={city} style={styles.cityItem} onPress={() => pickCity(city)}>
                    <Ionicons name="business-outline" size={14} color={COLORS.muted} />
                    <Text style={[styles.cityItemText, cityFilter === city && styles.cityItemActive]}>{city}</Text>
                    {cityFilter === city && <Ionicons name="checkmark" size={15} color={COLORS.orange} />}
                  </TouchableOpacity>
                ))
              )}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>

      <LocationRationaleModal
        visible={showLocRationale}
        context="nearme"
        onAllow={() => { setShowLocRationale(false); doActivateNearMe(); }}
        onSkip={() => setShowLocRationale(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:   { flex: 1, backgroundColor: COLORS.bg },
  header: { backgroundColor: COLORS.white, borderBottomWidth: 1, borderColor: COLORS.border },

  /* Search bar */
  topBar:      { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10, gap: 8 },
  back:        { padding: 4 },
  cityPill:    { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: '#FFF7ED', borderRadius: RADIUS.full, paddingHorizontal: 9, paddingVertical: 6, borderWidth: 1, borderColor: '#FDBA74', maxWidth: 90 },
  cityPillText:{ fontSize: 11, fontWeight: '700', color: COLORS.navy, flexShrink: 1 },
  searchBox:   { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: COLORS.bg, borderRadius: RADIUS.sm, paddingHorizontal: 12, paddingVertical: 9, borderWidth: 1, borderColor: COLORS.border },
  searchInput: { flex: 1, fontSize: 14, color: COLORS.text, padding: 0 },

  /* City modal */
  cityModal:       { backgroundColor: COLORS.white, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 32, maxHeight: '70%' },
  cityModalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  cityModalTitle:  { fontSize: 15, fontWeight: '800', color: COLORS.navy },
  citySearchBar:   { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: COLORS.bg, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: COLORS.border, paddingHorizontal: 12, paddingVertical: 9, marginBottom: 10 },
  citySearchInput: { flex: 1, fontSize: 14, color: COLORS.text, padding: 0 },
  cityItem:        { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 13, borderBottomWidth: 1, borderColor: COLORS.border },
  cityItemText:    { flex: 1, fontSize: 14, color: COLORS.text, fontWeight: '600' },
  cityItemSub:     { fontSize: 11, color: COLORS.orange, fontWeight: '700' },
  cityItemActive:  { color: COLORS.orange },
  cityNoResults:   { fontSize: 13, color: COLORS.muted, textAlign: 'center', padding: 20 },

  /* Area search */
  areaSection: { paddingHorizontal: 12, paddingBottom: 8 },
  areaBarRow:  { flexDirection: 'row', alignItems: 'center', gap: 8 },
  areaBar:     { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: COLORS.bg, borderRadius: RADIUS.sm, borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 12, paddingVertical: 8 },
  areaGoBtn:   { width: 34, height: 34, borderRadius: RADIUS.sm, backgroundColor: COLORS.navy, alignItems: 'center', justifyContent: 'center' },
  areaPin:     { fontSize: 13 },
  areaInput:   { flex: 1, fontSize: 13, color: COLORS.text, padding: 0 },
  areaLocated: { fontSize: 10, fontWeight: '800', color: COLORS.green },
  areaSugBox:  { backgroundColor: COLORS.white, borderWidth: 1.5, borderColor: COLORS.border, borderRadius: RADIUS.sm, marginTop: 4, overflow: 'hidden' },
  areaSugItem: { flexDirection: 'row', alignItems: 'flex-start', padding: 10, paddingHorizontal: 12 },
  areaSugText: { flex: 1, fontSize: 12, color: COLORS.navy, lineHeight: 17 },

  /* Category chips */
  catBar:     { borderTopWidth: 1, borderColor: COLORS.border },
  catContent: { paddingHorizontal: 12, paddingVertical: 9, gap: 7, flexDirection: 'row' },
  catChip:    { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 13, paddingVertical: 6, borderRadius: RADIUS.full, backgroundColor: COLORS.bg, borderWidth: 1.5, borderColor: COLORS.border },
  catChipOn:  { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  catEmoji:   { fontSize: 13 },
  catText:    { fontSize: 12, color: COLORS.muted, fontWeight: '600' },
  catTextOn:  { color: COLORS.white },

  /* Subcategory chips */
  subBar:     { borderTopWidth: 1, borderColor: COLORS.border },
  subContent: { paddingHorizontal: 12, paddingVertical: 8, gap: 7, flexDirection: 'row' },
  subChip:    { paddingHorizontal: 13, paddingVertical: 5, borderRadius: RADIUS.full, backgroundColor: COLORS.bg, borderWidth: 1.5, borderColor: COLORS.border },
  subChipOn:  { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  subText:    { fontSize: 12, color: COLORS.muted, fontWeight: '600' },
  subTextOn:  { color: COLORS.white },

  /* Filter bar */
  filterBar:    { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10, gap: 8, borderTopWidth: 1, borderColor: COLORS.border },
  fdropBtn:     { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 13, paddingVertical: 8, borderRadius: RADIUS.full, backgroundColor: COLORS.bg, borderWidth: 1.5, borderColor: COLORS.border },
  fdropBtnOn:   { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  fdropText:    { fontSize: 12, color: COLORS.muted, fontWeight: '700' },
  fdropTextOn:  { color: COLORS.white },
  countBadge:   { backgroundColor: COLORS.orange, borderRadius: RADIUS.full, paddingHorizontal: 5, paddingVertical: 1, minWidth: 16, alignItems: 'center' },
  countText:    { color: COLORS.white, fontSize: 9, fontWeight: '800' },
  clearPill:    { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 11, paddingVertical: 7, borderRadius: RADIUS.full, borderWidth: 1.5, borderColor: '#FDA4AF', backgroundColor: '#FFF1F2' },
  clearPillText:{ fontSize: 11, color: '#E11D48', fontWeight: '800' },

  /* Geo banners */
  geoError:      { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#fffbeb', borderTopWidth: 1, borderColor: '#f5c842', paddingHorizontal: 14, paddingVertical: 8 },
  geoErrorText:  { flex: 1, fontSize: 11, fontWeight: '600', color: '#92400e' },
  geoSuccess:    { backgroundColor: '#ecfdf5', borderTopWidth: 1, borderColor: '#6ee7b7', paddingHorizontal: 14, paddingVertical: 8 },
  geoSuccessText:{ fontSize: 11, fontWeight: '600', color: '#065f46' },

  /* Results */
  list:       { padding: 14, paddingTop: 4 },
  resultHdr:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12 },
  resultTitle:{ fontSize: 14, fontWeight: '800', color: COLORS.navy, flex: 1 },
  clearAllText: { fontSize: 11, fontWeight: '800', color: COLORS.orange },

  /* Suggestion */
  sugRow:     { backgroundColor: '#fffbeb', borderRadius: RADIUS.sm, padding: 10, marginBottom: 10, borderWidth: 1, borderColor: '#fde68a' },
  sugText:    { fontSize: 12, color: COLORS.subtext, fontWeight: '600' },
  sugLink:    { color: COLORS.orange, fontWeight: '700' },


  /* Load more */
  loadMore:     { backgroundColor: COLORS.white, borderWidth: 1.5, borderColor: COLORS.border, borderRadius: RADIUS.md, padding: 14, alignItems: 'center', marginTop: 4, marginBottom: 8 },
  loadMoreText: { fontSize: 13, fontWeight: '700', color: COLORS.navy },

  /* Empty */
  empty:        { alignItems: 'center', paddingTop: 60 },
  emptyIcon:    { fontSize: 48, marginBottom: 12 },
  emptyTitle:   { fontSize: 16, fontWeight: '700', color: COLORS.navy, marginBottom: 6 },
  emptySub:     { fontSize: 13, color: COLORS.muted, marginBottom: 16, textAlign: 'center' },
  clearAllBtn:  { borderWidth: 1.5, borderColor: COLORS.orange, borderRadius: RADIUS.md, paddingHorizontal: 20, paddingVertical: 10 },
  clearAllBtnText: { color: COLORS.orange, fontWeight: '700', fontSize: 13 },

  /* Search history */
  historyBox:    { backgroundColor: COLORS.white, borderBottomWidth: 1, borderColor: COLORS.border, paddingHorizontal: 12 },
  historyHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8 },
  historyTitle:  { fontSize: 11, fontWeight: '700', color: COLORS.muted, textTransform: 'uppercase', letterSpacing: 0.5 },
  historyClear:  { fontSize: 11, fontWeight: '700', color: COLORS.orange },
  historyItem:   { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderTopWidth: 1, borderColor: COLORS.border },
  historyText:   { flex: 1, fontSize: 14, color: COLORS.text },

  /* Bottom-sheet modal */
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  modalSheet:   { backgroundColor: COLORS.white, borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingBottom: 32, paddingTop: 12 },
  modalHandle:  { width: 36, height: 4, backgroundColor: '#d1d5db', borderRadius: 2, alignSelf: 'center', marginBottom: 16 },
  modalTitle:   { fontSize: 13, fontWeight: '800', color: COLORS.muted, textTransform: 'uppercase', letterSpacing: 0.5, paddingHorizontal: 20, marginBottom: 6 },
  modalItem:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 15 },
  modalItemOn:  { backgroundColor: '#EEF2FF' },
  modalItemBorder: { borderBottomWidth: 1, borderColor: COLORS.border },
  modalItemText:   { fontSize: 14, fontWeight: '600', color: COLORS.text },
  modalItemTextOn: { color: COLORS.navy, fontWeight: '700' },
});
