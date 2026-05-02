import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, FlatList,
  StyleSheet, ScrollView, ActivityIndicator, RefreshControl,
  Dimensions, Image, Linking, Alert, Modal, Platform, Share,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS, RADIUS, SHADOW, SHADOW_MD } from '../theme';
import { useAuth } from '../context/AuthContext';
import api from '../lib/api';
import * as Location from 'expo-location';
import * as Haptics from 'expo-haptics';
import { SkeletonList } from '../components/SkeletonCard';
import { getRecentlyViewed } from '../lib/storage';
import LocationRationaleModal from '../components/LocationRationaleModal';

const LOGO = require('../../assets/logo.jpeg');

const { width: W } = Dimensions.get('window');

function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371, toRad = d => d * Math.PI / 180;
  const dLat = toRad(lat2 - lat1), dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat/2)**2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng/2)**2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const JAIPUR_LOCALITIES = [
  { label: 'Malviya Nagar',    lat: 26.8518, lng: 75.8033 },
  { label: 'Vaishali Nagar',   lat: 26.9124, lng: 75.7382 },
  { label: 'C-Scheme',         lat: 26.9124, lng: 75.8005 },
  { label: 'Raja Park',        lat: 26.9056, lng: 75.8199 },
  { label: 'Mansarovar',       lat: 26.8504, lng: 75.7573 },
  { label: 'Jagatpura',        lat: 26.8100, lng: 75.8466 },
  { label: 'Sikar Road',       lat: 26.9500, lng: 75.7800 },
  { label: 'Tonk Road',        lat: 26.8760, lng: 75.8130 },
  { label: 'Ajmer Road',       lat: 26.9300, lng: 75.7400 },
  { label: 'Gopalpura Bypass', lat: 26.8620, lng: 75.7760 },
  { label: 'Sanganer',         lat: 26.8060, lng: 75.8008 },
  { label: 'Nirman Nagar',     lat: 26.9220, lng: 75.7670 },
];


const FEATURED_PLACEHOLDERS = [
  { name: 'AC Repair Pro',     subcategory: 'AC Repair',        grad: ['#1B3A6B','#2a5298'], emoji: '❄️' },
  { name: 'Glow Spa & Massage',subcategory: 'Spa',              grad: ['#C026D3','#9333ea'], emoji: '💆' },
  { name: 'QuickFix Garage',   subcategory: 'Car Service',      grad: ['#E8763A','#f59e0b'], emoji: '🚗' },
  { name: 'Zen Yoga Studio',   subcategory: 'Yoga Class',       grad: ['#0F6E56','#10b981'], emoji: '🧘' },
  { name: 'The Pizza Corner',  subcategory: 'Pizza Place',      grad: ['#ff6b35','#f7931e'], emoji: '🍕' },
  { name: 'Elite Interiors',   subcategory: 'Interior Design',  grad: ['#7C3AED','#a855f7'], emoji: '🛋' },
  { name: 'PowerGrid Electric',subcategory: 'Electrician',      grad: ['#f59e0b','#f97316'], emoji: '⚡' },
  { name: 'Dream Weddings',    subcategory: 'Wedding Planner',  grad: ['#C026D3','#ec4899'], emoji: '💒' },
];

const OFFER_PLACEHOLDERS = [
  { name: 'City Restaurant', subcategory: 'Multi Cuisine', grad: ['#ff6b35','#f7931e'], emoji: '🍽', offerText: '20% off today',      rating: 4.5 },
  { name: 'Glow Salon',      subcategory: 'Beauty & Grooming', grad: ['#C026D3','#a855f7'], emoji: '💅', offerText: 'Buy 1 Get 1 Free', rating: 4.2 },
  { name: "Gold's Gym",      subcategory: 'Wellness & Fitness', grad: ['#0F6E56','#10b981'], emoji: '💪', offerText: 'Free trial week',  rating: 4.7 },
  { name: 'QuickFix Home',   subcategory: 'Home Services',  grad: ['#1B3A6B','#2a5298'], emoji: '🔧', offerText: 'Flat ₹100 off',     rating: 4.3 },
  { name: 'Hotel Grand',     subcategory: 'Hotels & Stays', grad: ['#7C3AED','#6d28d9'], emoji: '🏨', offerText: '15% weekend deal',  rating: 4.6 },
];

const LIFESTYLE_TABS = [
  { key: 'dining',   label: '🍽 Dining',          cat: 'food-dining',      bg: ['#E8763A','#f97316'], emoji: '🍽' },
  { key: 'wellness', label: '💪 Gym & Wellness',   cat: 'wellness-fitness', bg: ['#0F6E56','#10b981'], emoji: '💪' },
  { key: 'beauty',   label: '💅 Beauty & Grooming',cat: 'beauty-wellness',  bg: ['#C026D3','#ec4899'], emoji: '💅' },
  { key: 'nightlife',label: '🌙 Nightlife',        cat: 'food-dining',      bg: ['#1a0533','#6d28d9'], emoji: '🌙' },
];

const LIFESTYLE_PLACEHOLDERS = {
  dining: [
    { name: 'City Restaurant', bg: ['#E8763A','#f97316'], emoji: '🍽', sub: 'Multi Cuisine',  loc: 'Jaipur' },
    { name: 'Spice Garden',    bg: ['#ff6b35','#f7931e'], emoji: '🍛', sub: 'North Indian',    loc: 'Jaipur' },
    { name: 'The Pizza Co.',   bg: ['#C026D3','#a855f7'], emoji: '🍕', sub: 'Pizza Place',     loc: 'Jaipur' },
    { name: 'Cafe Mocha',      bg: ['#0F6E56','#10b981'], emoji: '☕', sub: 'Cafe',            loc: 'Jaipur' },
    { name: 'Biryani House',   bg: ['#E8763A','#f97316'], emoji: '🍲', sub: 'Biryani House',   loc: 'Jaipur' },
  ],
  wellness: [
    { name: "Gold's Gym",  bg: ['#0F6E56','#10b981'], emoji: '💪', sub: 'Gym',         loc: 'Jaipur' },
    { name: 'Yoga Studio', bg: ['#7C3AED','#a855f7'], emoji: '🧘', sub: 'Yoga Class',  loc: 'Jaipur' },
    { name: 'Zumba Zone',  bg: ['#C026D3','#ec4899'], emoji: '💃', sub: 'Dance Studio',loc: 'Jaipur' },
    { name: 'CrossFit Hub',bg: ['#1B3A6B','#2a5298'], emoji: '🏋️', sub: 'CrossFit',   loc: 'Jaipur' },
    { name: 'Pilates Plus',bg: ['#0F6E56','#10b981'], emoji: '🤸', sub: 'Pilates',     loc: 'Jaipur' },
  ],
  beauty: [
    { name: 'Glow Salon',    bg: ['#C026D3','#ec4899'], emoji: '💅', sub: 'Ladies Salon',  loc: 'Jaipur' },
    { name: 'The Spa House', bg: ['#7C3AED','#a855f7'], emoji: '🧖', sub: 'Spa',           loc: 'Jaipur' },
    { name: "Men's Grooming",bg: ['#1B3A6B','#2a5298'], emoji: '✂️', sub: "Men's Salon",  loc: 'Jaipur' },
    { name: 'Nail Studio',   bg: ['#C026D3','#ec4899'], emoji: '💅', sub: 'Nail Studio',   loc: 'Jaipur' },
    { name: 'Bridal Studio', bg: ['#E8763A','#f97316'], emoji: '👰', sub: 'Bridal Makeup', loc: 'Jaipur' },
  ],
  nightlife: [
    { name: 'The Rooftop Bar',bg: ['#1a0533','#6d28d9'], emoji: '🍸', sub: 'Bar & Lounge', loc: 'Jaipur' },
    { name: 'Club Velocity',  bg: ['#0d0d2b','#4a1fa8'], emoji: '🎵', sub: 'Night Club',   loc: 'Jaipur' },
    { name: 'Pub Republic',   bg: ['#1a0533','#7C3AED'], emoji: '🍺', sub: 'Pub',          loc: 'Jaipur' },
    { name: 'Restro Vibes',   bg: ['#2d1060','#E8763A'], emoji: '🌙', sub: 'Restro-Bar',   loc: 'Jaipur' },
  ],
};

const PROPERTY_PLACEHOLDERS = [
  { name: 'Luxury Villa, Malviya Nagar',   subcategory: 'Villa / Bungalow', loc: 'Malviya Nagar', grad: ['#1B3A6B','#2a5298'], emoji: '🏡' },
  { name: '2BHK Flat, Vaishali Nagar',     subcategory: 'Flat / Apartment', loc: 'Vaishali Nagar', grad: ['#0F6E56','#10b981'], emoji: '🏢' },
  { name: 'Commercial Space, C-Scheme',    subcategory: 'Office Space',      loc: 'C-Scheme',      grad: ['#7C3AED','#a855f7'], emoji: '🏬' },
  { name: 'Plot for Sale, Jagatpura',      subcategory: 'Plot / Land',       loc: 'Jagatpura',     grad: ['#E8763A','#f97316'], emoji: '🌍' },
  { name: 'PG / Hostel, Mansarovar',       subcategory: 'PG / Hostel',       loc: 'Mansarovar',    grad: ['#C026D3','#ec4899'], emoji: '🛏' },
];

const NIGHTLIFE_SUBS = ['bar-lounge','pub','night-club','restro-bar','Bar & Lounge','Pub','Night Club','Restro-Bar'];

export default function HomeScreen({ navigation }) {
  const { user } = useAuth();
  const [heroQuery, setHeroQuery]     = useState('');
  const [suggest, setSuggest]         = useState({ businesses: [], categories: [] });
  const [showSuggest, setShowSuggest] = useState(false);
  const [cityDisplay, setCityDisplay] = useState('Jaipur'); // UI label only
  const [apiCity, setApiCity]         = useState('Jaipur'); // actual city sent to API
  const [showLocDrop, setShowLocDrop] = useState(false);
  const [detectingLoc, setDetectingLoc] = useState(false);
  const [cats, setCats]               = useState([]);
  const [featured, setFeatured]       = useState([]);
  const [offers, setOffers]           = useState([]);
  const [offerSort, setOfferSort]     = useState('priority');
  const [lifestyleTab, setLifestyleTab] = useState('dining');
  const [lifestyleData, setLifestyleData] = useState({ dining:[], wellness:[], beauty:[], nightlife:[] });
  const [properties, setProperties]   = useState([]);
  const [nearby, setNearby]           = useState([]);
  const [loading, setLoading]         = useState(true);
  const [refreshing, setRefreshing]   = useState(false);
  const [recentlyViewed, setRecentlyViewed] = useState([]);
  const [locSearch, setLocSearch]     = useState('');
  const [locSuggestions, setLocSuggestions] = useState([]);
  const [locSearching, setLocSearching] = useState(false);
  const [showLocRationale, setShowLocRationale] = useState(false);
  const suggestTimer = useRef(null);
  const locSearchTimer = useRef(null);

  const fetchNearby = useCallback(async () => {
    try {
      let lat = 26.9124, lng = 75.7873; // Jaipur center default
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        lat = pos.coords.latitude;
        lng = pos.coords.longitude;
      }
      const data = await api.get('/listings/nearby', { params: { lat, lng, radius: 10000, limit: 6 } });
      setNearby(data.listings || []);
    } catch (_) {
      // fallback: city search
      try {
        const data = await api.get('/listings/search', { params: { city: 'Jaipur', limit: 6 } });
        setNearby(data.listings || []);
      } catch (__) {}
    }
  }, []);

  const fetchAll = useCallback(async (city = 'Jaipur') => {
    fetchNearby();
    try {
      const c = city || 'Jaipur';
      const [catsRes, featRes, ofrsRes, diningRes, wellnessRes, beautyRes, propRes] = await Promise.all([
        api.get('/categories/settings'),
        api.get(`/listings/featured?city=${c}&limit=8`),
        api.get('/listings/offers?limit=20'),
        api.get(`/listings/search?category=food-dining&city=${c}&limit=10`),
        api.get(`/listings/search?category=wellness-fitness&city=${c}&limit=10`),
        api.get(`/listings/search?category=beauty-wellness&city=${c}&limit=10`),
        api.get(`/listings/search?category=real-estate&city=${c}&limit=6`),
      ]);
      setCats(catsRes.categories || []);
      setFeatured(featRes.listings || []);
      setOffers(ofrsRes.offers || []);
      const dining = diningRes.listings || [];
      setLifestyleData({
        dining,
        wellness: wellnessRes.listings || [],
        beauty:   beautyRes.listings || [],
        nightlife: dining.filter(b => NIGHTLIFE_SUBS.includes(b.subcategory)),
      });
      setProperties(propRes.listings || []);
    } catch (_) {}
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => { fetchAll(apiCity); }, [apiCity]);
  useEffect(() => { getRecentlyViewed().then(setRecentlyViewed); }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchAll(apiCity);
    getRecentlyViewed().then(setRecentlyViewed);
  };

  const handleSearch = (q = heroQuery) => {
    setSuggest({ businesses: [], categories: [] });
    setShowSuggest(false);
    navigation.navigate('Search', { q: q.trim(), city: apiCity });
  };

  const handleInput = (val) => {
    setHeroQuery(val);
    clearTimeout(suggestTimer.current);
    if (val.trim().length < 2) { setSuggest({ businesses: [], categories: [] }); setShowSuggest(false); return; }
    suggestTimer.current = setTimeout(async () => {
      try {
        const d = await api.get(`/listings/suggest?q=${encodeURIComponent(val)}&city=${encodeURIComponent(apiCity)}`);
        setSuggest(d);
        setShowSuggest(true);
      } catch (_) {}
    }, 200);
  };

  const goListing = (id) => navigation.navigate('ListingDetail', { id });

  const callBusiness = (phone) => {
    if (!user) { Alert.alert('Login Required', 'Login to view contact number', [{ text: 'Cancel', style: 'cancel' }, { text: 'Login', onPress: () => navigation.navigate('Login') }]); return; }
    Linking.openURL(`tel:${phone}`);
  };

  const shareBusiness = async (b) => {
    const url = `https://navsankalp.com/listing/${b._id}`;
    try {
      await Share.share({ title: b.name, message: `${b.name}\n${url}` });
    } catch (_) {}
  };

  const sortedOffers = offerSort === 'rating'
    ? [...offers].sort((a, b) => (b.rating || 0) - (a.rating || 0))
    : offers;
  const displayOffers = sortedOffers.slice(0, 5);

  const activeLifestyle = lifestyleData[lifestyleTab] || [];
  const activeTab = LIFESTYLE_TABS.find(t => t.key === lifestyleTab);

  const closeLocDrop = () => {
    setShowLocDrop(false);
    setLocSearch('');
    setLocSuggestions([]);
  };

  const fetchLocSuggestions = async (text) => {
    if (!text.trim()) { setLocSuggestions([]); return; }
    setLocSearching(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(text)}&format=json&limit=6&countrycodes=in&addressdetails=1`,
        { headers: { 'Accept-Language': 'en', 'User-Agent': 'NavsankalpApp/1.0' } }
      );
      const data = await res.json();
      setLocSuggestions(data);
    } catch (_) {}
    setLocSearching(false);
  };

  const handleLocSearch = (text) => {
    setLocSearch(text);
    clearTimeout(locSearchTimer.current);
    if (!text.trim()) { setLocSuggestions([]); return; }
    locSearchTimer.current = setTimeout(() => fetchLocSuggestions(text), 400);
  };

  const detectLocation = async () => {
    setDetectingLoc(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission denied', 'Location permission is needed to detect your area.');
        setDetectingLoc(false);
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const { latitude: lat, longitude: lng } = pos.coords;

      // Try reverse geocode first (gets actual neighbourhood name)
      try {
        const [place] = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
        const area = place?.district || place?.subregion || place?.city;
        const city = place?.city || 'Jaipur'; // actual city for API
        if (area && area !== 'Jaipur') {
          setCityDisplay(area);
          setApiCity(city); // e.g. 'Jaipur' even when area = 'Malviya Nagar'
          closeLocDrop();
          setDetectingLoc(false);
          return;
        }
      } catch (_) {}

      // Fallback: nearest pre-defined locality within 6 km
      let best = null, bestDist = Infinity;
      for (const loc of JAIPUR_LOCALITIES) {
        const d = haversineKm(lat, lng, loc.lat, loc.lng);
        if (d < bestDist) { bestDist = d; best = loc.label; }
      }
      setCityDisplay(bestDist <= 6 ? best || 'Jaipur' : 'Jaipur');
      setApiCity('Jaipur');
      closeLocDrop();
    } catch (e) {
      Alert.alert('Error', 'Could not detect location. Please select manually.');
    }
    setDetectingLoc(false);
  };

  const getCardLoc = (b) => {
    const parts = [b.address?.line2, b.address?.city].filter(Boolean);
    return parts.join(', ');
  };

  /* ── Inline card components ── */
  const LifestyleCard = ({ b, isPlaceholder, tabBg, tabEmoji }) => {
    const photo = b.photos?.[0]?.url;
    const loc   = isPlaceholder ? b.loc : getCardLoc(b);
    return (
      <View style={styles.lsCardWrap}>
        <TouchableOpacity
          style={styles.lsCard}
          activeOpacity={isPlaceholder ? 1 : 0.88}
          onPress={isPlaceholder ? null : () => goListing(b._id)}
        >
          <View style={styles.lsCardImg}>
            {photo
              ? <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} resizeMode="cover" />
              : <LinearGradient colors={b.bg || b.grad || tabBg} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
                  <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ fontSize: 36 }}>{b.emoji || tabEmoji || '🏢'}</Text>
                  </View>
                </LinearGradient>
            }
            <LinearGradient colors={['transparent','transparent','rgba(0,0,0,0.55)']} locations={[0,0.4,1]} style={StyleSheet.absoluteFill} />
            {b.rating > 0 && <View style={styles.ratingBadge}><Text style={styles.ratingBadgeText}>★ {b.rating.toFixed(1)}</Text></View>}
            {b.isApproved && <View style={styles.verBadge}><Text style={styles.verBadgeText}>✓ Verified</Text></View>}
          </View>
          <View style={styles.lsCardBody}>
            <Text style={styles.lsCardName} numberOfLines={1}>{b.name}</Text>
            <Text style={styles.lsCardSub} numberOfLines={1}>{b.subcategory || b.sub || ''}</Text>
            {loc ? <Text style={styles.lsCardLoc} numberOfLines={1}>📍 {loc}</Text> : null}
          </View>
          {!isPlaceholder && (
            <View style={styles.cardActions}>
              {b.phone && (
                <>
                  <TouchableOpacity style={styles.actionBtn} onPress={() => callBusiness(b.phone)}>
                    <Ionicons name="call" size={12} color={COLORS.navy} />
                    <Text style={styles.actionBtnText}>Call</Text>
                  </TouchableOpacity>
                  <View style={styles.actionDivider} />
                </>
              )}
              {b.bookingEnabled && (
                <>
                  <TouchableOpacity style={styles.actionBtn} onPress={() => goListing(b._id)}>
                    <Ionicons name="calendar-clear-outline" size={12} color={COLORS.orange} />
                    <Text style={[styles.actionBtnText, { color: COLORS.orange }]}>Book</Text>
                  </TouchableOpacity>
                  <View style={styles.actionDivider} />
                </>
              )}
              <TouchableOpacity style={styles.actionBtn} onPress={() => shareBusiness(b)}>
                <Ionicons name="share-social-outline" size={12} color={COLORS.muted} />
                <Text style={[styles.actionBtnText, { color: COLORS.muted }]}>Share</Text>
              </TouchableOpacity>
            </View>
          )}
        </TouchableOpacity>
      </View>
    );
  };

  const OfferCard = ({ b, isPlaceholder }) => {
    const photo = b.offer?.image || b.photos?.[0]?.url;
    const offerText = b.offer?.text || b.offerText || '';
    const loc = isPlaceholder ? '' : getCardLoc(b);
    return (
      <View style={styles.offerCardWrap}>
        <TouchableOpacity
          style={styles.offerCard}
          activeOpacity={isPlaceholder ? 1 : 0.88}
          onPress={isPlaceholder ? null : () => goListing(b._id)}
        >
          <View style={styles.offerCardImg}>
            {photo
              ? <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} resizeMode="cover" />
              : <LinearGradient colors={b.grad || ['#7C3AED','#a855f7']} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
                  <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ fontSize: 40 }}>{b.emoji || '🏢'}</Text>
                  </View>
                </LinearGradient>
            }
            <LinearGradient colors={['transparent','transparent','rgba(0,0,0,0.55)']} locations={[0,0.4,1]} style={StyleSheet.absoluteFill} />
            {b.rating > 0 && <View style={styles.ratingBadge}><Text style={styles.ratingBadgeText}>★ {b.rating.toFixed(1)}</Text></View>}
            {b.isApproved && <View style={styles.verBadge}><Text style={styles.verBadgeText}>✓ Verified</Text></View>}
            {offerText ? <View style={styles.offerBadge}><Text style={styles.offerBadgeText} numberOfLines={1}>🏷 {offerText}</Text></View> : null}
          </View>
          <View style={styles.lsCardBody}>
            <Text style={styles.lsCardName} numberOfLines={1}>{b.name}</Text>
            <Text style={styles.lsCardSub} numberOfLines={1}>{b.subcategory || b.sub || b.category?.replace(/-/g, ' ')}</Text>
            {loc ? <Text style={styles.lsCardLoc} numberOfLines={1}>📍 {loc}</Text> : null}
          </View>
          {!isPlaceholder && (
            <View style={styles.cardActions}>
              {b.phone && (
                <>
                  <TouchableOpacity style={styles.actionBtn} onPress={() => callBusiness(b.phone)}>
                    <Ionicons name="call" size={12} color={COLORS.navy} />
                    <Text style={styles.actionBtnText}>Call</Text>
                  </TouchableOpacity>
                  <View style={styles.actionDivider} />
                </>
              )}
              {b.bookingEnabled && (
                <>
                  <TouchableOpacity style={styles.actionBtn} onPress={() => goListing(b._id)}>
                    <Ionicons name="calendar-clear-outline" size={12} color={COLORS.orange} />
                    <Text style={[styles.actionBtnText, { color: COLORS.orange }]}>Book</Text>
                  </TouchableOpacity>
                  <View style={styles.actionDivider} />
                </>
              )}
              <TouchableOpacity style={styles.actionBtn} onPress={() => shareBusiness(b)}>
                <Ionicons name="share-social-outline" size={12} color={COLORS.muted} />
                <Text style={[styles.actionBtnText, { color: COLORS.muted }]}>Share</Text>
              </TouchableOpacity>
            </View>
          )}
        </TouchableOpacity>
      </View>
    );
  };

  const PropCard = ({ b, isPlaceholder }) => {
    const photo = b.photos?.[0]?.url;
    const loc = isPlaceholder ? (b.loc ? `${b.loc}, Jaipur` : '') : getCardLoc(b);
    return (
      <View style={styles.lsCardWrap}>
        <TouchableOpacity
          style={styles.lsCard}
          activeOpacity={isPlaceholder ? 1 : 0.88}
          onPress={isPlaceholder ? null : () => goListing(b._id)}
        >
          <View style={styles.lsCardImg}>
            {photo
              ? <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} resizeMode="cover" />
              : <LinearGradient colors={b.grad || ['#1B3A6B','#2a5298']} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
                  <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ fontSize: 36 }}>{b.emoji || '🏢'}</Text>
                  </View>
                </LinearGradient>
            }
            {b.rating > 0 && <View style={styles.ratingBadge}><Text style={styles.ratingBadgeText}>★ {b.rating.toFixed(1)}</Text></View>}
            {b.isApproved && <View style={styles.verBadge}><Text style={styles.verBadgeText}>✓ Verified</Text></View>}
          </View>
          <View style={styles.lsCardBody}>
            <Text style={styles.lsCardName} numberOfLines={2}>{b.name}</Text>
            <Text style={styles.lsCardSub} numberOfLines={1}>{b.subcategory}</Text>
            {loc ? <Text style={styles.lsCardLoc} numberOfLines={1}>📍 {loc}</Text> : null}
          </View>
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <FlatList
        data={[]}
        keyExtractor={() => 'x'}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.white} />}
        ListHeaderComponent={
          <>
            {/* ── HERO ── */}
            <LinearGradient
              colors={['#1a2472', '#2e1a8a', '#4a1fa8', '#2a3a9a', '#1B3A6B']}
              start={{ x: 0.1, y: 0 }} end={{ x: 1, y: 1 }}
              style={styles.hero}
            >
              <View style={styles.topBar}>
                <Image source={LOGO} style={styles.logoImg} resizeMode="contain" />
                <TouchableOpacity onPress={() => navigation.navigate('Profile')} style={styles.avatar}>
                  <Ionicons name={user ? 'person' : 'person-outline'} size={20} color={COLORS.white} />
                </TouchableOpacity>
              </View>

              <View style={styles.heroBadge}>
                <Text style={styles.heroBadgeText}>🏙 Jaipur's Trusted Business Platform</Text>
              </View>

              <Text style={styles.heroTitle}>
                Jaipur's Premium <Text style={{ color: COLORS.orange }}>Businesses</Text>{'\n'}& Booking App
              </Text>
              <Text style={styles.heroSub}>Doctors · Salons · Gyms · Restaurants · and more</Text>

              <View style={styles.searchWrap}>
                <View style={styles.searchBox}>
                  {/* Location pill */}
                  <TouchableOpacity style={styles.locPill} onPress={() => setShowLocDrop(true)}>
                    <View style={styles.locDot} />
                    <Text style={styles.locPillText} numberOfLines={1}>{cityDisplay}</Text>
                    <Text style={styles.locChevron}>▾</Text>
                  </TouchableOpacity>
                  <View style={styles.searchDivider} />
                  <Text style={styles.searchIcon}>🔍</Text>
                  <TextInput
                    style={styles.searchInput}
                    placeholder="Search businesses…"
                    placeholderTextColor="rgba(27,58,107,0.45)"
                    value={heroQuery}
                    onChangeText={handleInput}
                    onSubmitEditing={() => handleSearch()}
                    returnKeyType="search"
                    autoCorrect={false}
                  />
                  <TouchableOpacity onPress={() => handleSearch()} style={styles.searchBtn}>
                    <Text style={styles.searchBtnText}>Search</Text>
                  </TouchableOpacity>
                </View>

                {showSuggest && (suggest.businesses.length > 0 || suggest.categories.length > 0) && (
                  <View style={styles.suggestDrop}>
                    {suggest.categories.length > 0 && (
                      <>
                        <Text style={styles.sugLabel}>Categories</Text>
                        {suggest.categories.map(c => (
                          <TouchableOpacity key={c.slug} style={styles.sugItem} onPress={() => { setShowSuggest(false); navigation.navigate('Search', { category: c.slug, label: c.label }); }}>
                            <Text style={styles.sugIcon}>{c.emoji}</Text>
                            <Text style={styles.sugText}>{c.label}</Text>
                          </TouchableOpacity>
                        ))}
                      </>
                    )}
                    {suggest.businesses.length > 0 && (
                      <>
                        <Text style={styles.sugLabel}>Businesses</Text>
                        {suggest.businesses.map(b => (
                          <TouchableOpacity key={b._id} style={styles.sugItem} onPress={() => { setShowSuggest(false); goListing(b._id); }}>
                            <Text style={styles.sugIcon}>🏢</Text>
                            <View>
                              <Text style={styles.sugBizName}>{b.name}</Text>
                              <Text style={styles.sugBizSub}>{b.subcategory} · {b.address?.city}</Text>
                            </View>
                          </TouchableOpacity>
                        ))}
                      </>
                    )}
                    <TouchableOpacity style={styles.sugAll} onPress={() => handleSearch()}>
                      <Text style={styles.sugAllText}>See all results for "{heroQuery}" →</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            </LinearGradient>

            {/* ── Location dropdown Modal ── */}
            <Modal visible={showLocDrop} transparent animationType="slide" onRequestClose={closeLocDrop}>
              <TouchableOpacity style={styles.locModalOverlay} activeOpacity={1} onPress={closeLocDrop}>
                <View style={styles.locModal} onStartShouldSetResponder={() => true}>
                  <View style={styles.locModalHeader}>
                    <Text style={styles.locModalTitle}>📍 Select Location</Text>
                    <TouchableOpacity onPress={closeLocDrop}>
                      <Ionicons name="close" size={22} color={COLORS.navy} />
                    </TouchableOpacity>
                  </View>

                  {/* Location search bar */}
                  <View style={styles.locSearchBar}>
                    <Ionicons name="search-outline" size={16} color={COLORS.muted} />
                    <TextInput
                      style={styles.locSearchInput}
                      placeholder="Search city, area, locality…"
                      placeholderTextColor={COLORS.muted}
                      value={locSearch}
                      onChangeText={handleLocSearch}
                      autoCorrect={false}
                    />
                    {locSearching
                      ? <ActivityIndicator size="small" color={COLORS.muted} />
                      : locSearch.length > 0
                        ? <TouchableOpacity onPress={() => { setLocSearch(''); setLocSuggestions([]); }}>
                            <Ionicons name="close-circle" size={16} color={COLORS.muted} />
                          </TouchableOpacity>
                        : null
                    }
                  </View>

                  <TouchableOpacity style={styles.locDetectBtn} onPress={async () => {
                    const { status } = await Location.getForegroundPermissionsAsync();
                    if (status === 'granted') { detectLocation(); }
                    else { closeLocDrop(); setShowLocRationale(true); }
                  }} disabled={detectingLoc}>
                    <Text style={styles.locDetectIcon}>{detectingLoc ? '⏳' : '📍'}</Text>
                    <Text style={styles.locDetectText}>{detectingLoc ? 'Detecting your location…' : 'Detect my location'}</Text>
                  </TouchableOpacity>
                  <View style={styles.locDivider} />

                  <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                    {locSearch.trim() ? (
                      locSuggestions.length > 0 ? (
                        locSuggestions.map((s, i) => {
                          const name = s.display_name.split(',').slice(0, 2).join(', ');
                          // Extract real city from Nominatim address details
                          const city = s.address?.city || s.address?.town || s.address?.county || s.display_name.split(',')[0].trim();
                          return (
                            <TouchableOpacity key={i} style={styles.locItem} onPress={() => { setCityDisplay(name); setApiCity(city); closeLocDrop(); }}>
                              <Text style={[styles.locItemText, cityDisplay === name && styles.locItemActive]}>📍 {name}</Text>
                            </TouchableOpacity>
                          );
                        })
                      ) : !locSearching ? (
                        <Text style={styles.locNoResults}>No locations found. Try a different search.</Text>
                      ) : null
                    ) : (
                      <>
                        <TouchableOpacity style={styles.locItem} onPress={() => { setCityDisplay('Jaipur'); setApiCity('Jaipur'); closeLocDrop(); }}>
                          <Text style={[styles.locItemText, cityDisplay === 'Jaipur' && styles.locItemActive]}>All of Jaipur</Text>
                        </TouchableOpacity>
                        {JAIPUR_LOCALITIES.map(loc => (
                          <TouchableOpacity key={loc.label} style={styles.locItem} onPress={() => { setCityDisplay(loc.label); setApiCity('Jaipur'); closeLocDrop(); }}>
                            <Text style={[styles.locItemText, cityDisplay === loc.label && styles.locItemActive]}>📍 {loc.label}</Text>
                          </TouchableOpacity>
                        ))}
                      </>
                    )}
                  </ScrollView>
                </View>
              </TouchableOpacity>
            </Modal>

            {/* ── Category chips ── */}
            <View style={styles.catsFloat}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.catsRow}>
                {cats.slice(0, 8).map(cat => (
                  <TouchableOpacity key={cat.slug} style={styles.catCard}
                    onPress={() => navigation.navigate('Search', { category: cat.slug, label: cat.label })}>
                    <View style={[styles.catIcon, { backgroundColor: cat.bg || COLORS.navy + '18' }]}>
                      <Text style={{ fontSize: 22 }}>{cat.emoji}</Text>
                    </View>
                    <Text style={styles.catLabel}>{cat.label}</Text>
                  </TouchableOpacity>
                ))}
                <TouchableOpacity style={styles.catCard} onPress={() => navigation.navigate('Search', {})}>
                  <LinearGradient colors={[COLORS.orange, '#f97316']} style={styles.catIcon}>
                    <Ionicons name="grid-outline" size={20} color={COLORS.white} />
                  </LinearGradient>
                  <Text style={styles.catLabel}>View all</Text>
                </TouchableOpacity>
              </ScrollView>
            </View>

            <View style={styles.main}>
              {/* ── RECENTLY VIEWED (commented out) ── */}
              {/* {recentlyViewed.length > 0 && (
                <>
                  <View style={styles.secHeader}>
                    <View style={styles.secLeft}>
                      <View style={[styles.secBadge, { backgroundColor: '#7C3AED' }]}>
                        <Text style={styles.secBadgeText}>🕐 Recent</Text>
                      </View>
                      <Text style={styles.secTitle}>Recently Viewed</Text>
                    </View>
                    <TouchableOpacity onPress={() => navigation.navigate('MyBookings', { tab: 'saved' })}>
                      <Text style={styles.seeAll}>View saved →</Text>
                    </TouchableOpacity>
                  </View>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 24 }}>
                    <View style={styles.hRow}>
                      {recentlyViewed.slice(0, 6).map((b) => (
                        <LifestyleCard key={b._id} b={b} isPlaceholder={false} tabBg={['#7C3AED','#a855f7']} tabEmoji="🏢" />
                      ))}
                    </View>
                  </ScrollView>
                </>
              )} */}

              {/* ── FEATURED BUSINESSES ── */}
              <View style={styles.secHeader}>
                <View style={styles.secLeft}>
                  <LinearGradient colors={['#f59e0b','#f97316']} style={styles.secBadge}>
                    <Text style={styles.secBadgeText}>⭐ Featured</Text>
                  </LinearGradient>
                  <Text style={styles.secTitle}>Featured Businesses</Text>
                </View>
                <TouchableOpacity onPress={() => navigation.navigate('Search', {})}>
                  <Text style={styles.seeAll}>Browse all →</Text>
                </TouchableOpacity>
              </View>

              {loading ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 24 }}>
                  <View style={{ flexDirection: 'row', gap: 12, paddingHorizontal: 4 }}>
                    <SkeletonList count={4} horizontal />
                  </View>
                </ScrollView>
              ) : (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 24 }}>
                  <View style={styles.hRow}>
                    {(featured.length > 0 ? featured : FEATURED_PLACEHOLDERS).map((b, i) => {
                      const isPlaceholder = !b._id;
                      return (
                        <LifestyleCard key={b._id || i} b={b} isPlaceholder={isPlaceholder} tabBg={b.grad || ['#1B3A6B','#2a5298']} tabEmoji={b.emoji || '🏢'} />
                      );
                    })}
                  </View>
                </ScrollView>
              )}

              {/* ── EXCLUSIVE OFFERS ── */}
              <View style={styles.secHeader}>
                <View style={styles.secLeft}>
                  <LinearGradient colors={['#E8763A','#f97316']} style={styles.secBadge}>
                    <Text style={styles.secBadgeText}>🏷 Exclusive</Text>
                  </LinearGradient>
                  <Text style={styles.secTitle}>Offers & Deals</Text>
                </View>
                <TouchableOpacity onPress={() => navigation.navigate('Offers')}>
                  <Text style={styles.seeAll}>See all {offers.length > 0 ? `(${offers.length})` : ''} →</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.offerSortRow}>
                {[{ key: 'priority', label: '⭐ Top Picks' }, { key: 'rating', label: '🏆 Highest Rated' }].map(s => (
                  <TouchableOpacity key={s.key}
                    style={[styles.sortPill, offerSort === s.key && styles.sortPillActive]}
                    onPress={() => setOfferSort(s.key)}>
                    <Text style={[styles.sortPillText, offerSort === s.key && styles.sortPillTextActive]}>{s.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 24 }}>
                <View style={styles.hRow}>
                  {(displayOffers.length > 0 ? displayOffers : OFFER_PLACEHOLDERS).map((b, i) => (
                    <OfferCard key={b._id || i} b={b} isPlaceholder={!b._id} />
                  ))}
                </View>
              </ScrollView>

              {/* ── LIFESTYLE ── */}
              <View style={styles.secHeader}>
                <View style={styles.secLeft}>
                  <LinearGradient colors={['#0F6E56','#10b981']} style={styles.secBadge}>
                    <Text style={styles.secBadgeText}>✨ Explore</Text>
                  </LinearGradient>
                  <Text style={styles.secTitle}>Lifestyle</Text>
                </View>
              </View>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.lifeTabs} contentContainerStyle={{ gap: 8, paddingRight: 4 }}>
                {LIFESTYLE_TABS.map(t => (
                  <TouchableOpacity key={t.key}
                    style={[styles.lifeTab, lifestyleTab === t.key && styles.lifeTabActive]}
                    onPress={() => setLifestyleTab(t.key)}>
                    <Text style={[styles.lifeTabText, lifestyleTab === t.key && styles.lifeTabTextActive]}>
                      {t.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
                <View style={styles.hRow}>
                  {(activeLifestyle.length > 0 ? activeLifestyle : LIFESTYLE_PLACEHOLDERS[lifestyleTab]).map((b, i) => {
                    const isPlaceholder = !b._id;
                    return (
                      <LifestyleCard key={b._id || i} b={b} isPlaceholder={isPlaceholder} tabBg={activeTab?.bg || ['#E8763A','#f97316']} tabEmoji={activeTab?.emoji || '🏢'} />
                    );
                  })}
                </View>
              </ScrollView>

              <TouchableOpacity style={{ alignSelf: 'flex-end', marginBottom: 24 }} onPress={() => navigation.navigate('Search', { category: activeTab?.cat })}>
                <Text style={styles.seeAll}>View all {activeTab?.label?.replace(/^[^ ]+ /, '')} →</Text>
              </TouchableOpacity>

              {/* ── PROPERTIES ── */}
              <View style={styles.secHeader}>
                <View style={styles.secLeft}>
                  <LinearGradient colors={['#1B3A6B','#2a5298']} style={styles.secBadge}>
                    <Text style={styles.secBadgeText}>🏠 Real Estate</Text>
                  </LinearGradient>
                  <Text style={styles.secTitle}>Properties in Jaipur</Text>
                </View>
                <TouchableOpacity onPress={() => navigation.navigate('Search', { category: 'real-estate' })}>
                  <Text style={styles.seeAll}>See all →</Text>
                </TouchableOpacity>
              </View>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 24 }}>
                <View style={styles.hRow}>
                  {(properties.length > 0 ? properties : PROPERTY_PLACEHOLDERS).map((b, i) => (
                    <PropCard key={b._id || i} b={b} isPlaceholder={!b._id} />
                  ))}
                </View>
              </ScrollView>

              {/* ── NEARBY BUSINESSES ── */}
              {nearby.length > 0 && (
                <>
                  <View style={styles.secHeader}>
                    <View style={styles.secLeft}>
                      <LinearGradient colors={[COLORS.navy, '#2a5298']} style={styles.secBadge}>
                        <Text style={styles.secBadgeText}>📍 Nearby</Text>
                      </LinearGradient>
                      <Text style={styles.secTitle}>Near You</Text>
                    </View>
                    <TouchableOpacity onPress={() => navigation.navigate('Nearby')}>
                      <Text style={styles.seeAll}>See all →</Text>
                    </TouchableOpacity>
                  </View>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 24 }}>
                    <View style={styles.hRow}>
                      {nearby.map((b) => (
                        <LifestyleCard key={b._id} b={b} isPlaceholder={false} tabBg={[COLORS.navy,'#2a5298']} tabEmoji="🏢" />
                      ))}
                    </View>
                  </ScrollView>
                </>
              )}

              {/* ── NEARBY BUTTON ── */}
              <TouchableOpacity style={styles.nearbyBtn} onPress={() => navigation.navigate('Nearby')}>
                <LinearGradient colors={[COLORS.navy, '#2a5298']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.nearbyGrad}>
                  <Ionicons name="navigate" size={18} color={COLORS.white} />
                  <Text style={styles.nearbyText}>Find Businesses Near Me</Text>
                  <Ionicons name="arrow-forward" size={16} color={COLORS.white} />
                </LinearGradient>
              </TouchableOpacity>

              {/* ── CTA for owners ── */}
              <LinearGradient colors={['#1a2472','#4a1fa8']} style={styles.ctaBanner}>
                <Text style={styles.ctaTitle}>Own a Business?</Text>
                <Text style={styles.ctaSub}>List your business and reach thousands of customers in Jaipur</Text>
                <TouchableOpacity style={styles.ctaBtn}>
                  <Text style={styles.ctaBtnText}>List Your Business →</Text>
                </TouchableOpacity>
              </LinearGradient>
            </View>
          </>
        }
        renderItem={null}
        ListEmptyComponent={null}
      />

      <LocationRationaleModal
        visible={showLocRationale}
        context="detect"
        onAllow={() => { setShowLocRationale(false); detectLocation(); }}
        onSkip={() => setShowLocRationale(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:        { flex: 1, backgroundColor: COLORS.bg },
  hero:        { paddingBottom: 32 },
  topBar:      { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 8, marginBottom: 16 },
  logoImg:     { width: 130, height: 36 },
  avatar:      { width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.25)' },
  heroBadge:   { alignSelf: 'center', backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)', borderRadius: RADIUS.full, paddingHorizontal: 14, paddingVertical: 5, marginBottom: 12 },
  heroBadgeText:{ color: 'rgba(255,255,255,0.9)', fontSize: 10, fontWeight: '700', letterSpacing: 0.5 },
  heroTitle:   { color: COLORS.white, fontSize: 24, fontWeight: '800', textAlign: 'center', lineHeight: 32, marginBottom: 5, paddingHorizontal: 20 },
  heroSub:     { color: 'rgba(255,255,255,0.55)', fontSize: 12, textAlign: 'center', marginBottom: 14, paddingHorizontal: 20 },

  searchWrap:  { marginHorizontal: 16, position: 'relative', zIndex: 10 },
  searchBox:   { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.white, borderRadius: RADIUS.xl, paddingHorizontal: 10, paddingVertical: 0, height: 46, gap: 6, ...SHADOW_MD },
  locPill:     { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4 },
  locDot:      { width: 7, height: 7, borderRadius: 4, backgroundColor: COLORS.orange },
  locPillText: { fontSize: 12, fontWeight: '700', color: COLORS.navy, maxWidth: 80 },
  locChevron:  { fontSize: 10, color: COLORS.muted },
  searchDivider:{ width: 1, height: 22, backgroundColor: COLORS.border },
  searchIcon:  { fontSize: 14 },
  searchInput: { flex: 1, fontSize: 13, color: COLORS.text, paddingVertical: 0 },
  searchBtn:   { backgroundColor: COLORS.orange, borderRadius: RADIUS.md, paddingHorizontal: 12, paddingVertical: 6, marginRight: 2 },
  searchBtnText:{ color: COLORS.white, fontWeight: '700', fontSize: 12 },

  locModalOverlay:{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  locModal:    { backgroundColor: COLORS.white, borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, maxHeight: '75%' },
  locModalHeader:{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  locModalTitle:{ fontSize: 16, fontWeight: '800', color: COLORS.navy },
  locSearchBar: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: COLORS.bg, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: COLORS.border, paddingHorizontal: 12, paddingVertical: 9, marginBottom: 12 },
  locSearchInput:{ flex: 1, fontSize: 14, color: COLORS.text, padding: 0 },
  locNoResults: { fontSize: 13, color: COLORS.muted, textAlign: 'center', padding: 20 },
  locDetectBtn: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 14, paddingHorizontal: 4 },
  locDetectIcon:{ fontSize: 18 },
  locDetectText:{ fontSize: 14, fontWeight: '700', color: COLORS.navy },
  locDivider:   { height: 1, backgroundColor: COLORS.border, marginBottom: 8 },
  locItem:     { paddingVertical: 12, borderBottomWidth: 1, borderColor: COLORS.border },
  locItemText: { fontSize: 14, color: COLORS.text },
  locItemActive:{ color: COLORS.orange, fontWeight: '700' },

  suggestDrop: { backgroundColor: COLORS.white, borderRadius: RADIUS.md, marginTop: 6, ...SHADOW_MD, overflow: 'hidden' },
  sugLabel:    { fontSize: 10, fontWeight: '700', color: COLORS.muted, paddingHorizontal: 14, paddingTop: 10, paddingBottom: 4, textTransform: 'uppercase', letterSpacing: 0.5 },
  sugItem:     { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1, borderColor: COLORS.border },
  sugIcon:     { fontSize: 18 },
  sugText:     { fontSize: 14, color: COLORS.text },
  sugBizName:  { fontSize: 14, color: COLORS.text, fontWeight: '600' },
  sugBizSub:   { fontSize: 11, color: COLORS.muted, marginTop: 1 },
  sugAll:      { padding: 14, backgroundColor: COLORS.bg },
  sugAllText:  { fontSize: 13, color: COLORS.orange, fontWeight: '600' },

  catsFloat:   { backgroundColor: COLORS.white, paddingVertical: 14, ...SHADOW },
  catsRow:     { paddingHorizontal: 16, gap: 12, flexDirection: 'row' },
  catCard:     { alignItems: 'center', width: 64 },
  catIcon:     { width: 48, height: 48, borderRadius: RADIUS.md, alignItems: 'center', justifyContent: 'center', marginBottom: 5 },
  catLabel:    { fontSize: 10, fontWeight: '600', color: COLORS.navy, textAlign: 'center' },

  main:        { padding: 16 },

  trustRow:    { flexDirection: 'row', gap: 12, paddingRight: 4 },
  trustCard:   { backgroundColor: COLORS.white, borderRadius: RADIUS.md, padding: 14, width: 150, ...SHADOW },
  trustIcon:   { fontSize: 22, marginBottom: 6 },
  trustTitle:  { fontSize: 12, fontWeight: '700', color: COLORS.navy, marginBottom: 3 },
  trustSub:    { fontSize: 10, color: COLORS.muted, lineHeight: 14 },

  secHeader:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  secLeft:     { flexDirection: 'row', alignItems: 'center', gap: 9 },
  secBadge:    { borderRadius: RADIUS.full, paddingHorizontal: 10, paddingVertical: 4 },
  secBadgeText:{ color: COLORS.white, fontSize: 10, fontWeight: '800' },
  secTitle:    { fontSize: 17, fontWeight: '900', color: COLORS.navy },
  seeAll:      { fontSize: 12, color: COLORS.orange, fontWeight: '800' },

  hRow:        { flexDirection: 'row', paddingBottom: 10, paddingTop: 4, paddingRight: 16 },

  /* Lifestyle / Featured card */
  lsCardWrap: {
    borderRadius: RADIUS.lg, backgroundColor: COLORS.white, marginRight: 12,
    shadowColor: '#1B3A6B', shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16, shadowRadius: 14, elevation: 7,
  },
  lsCard:     { width: 160, backgroundColor: COLORS.white, borderRadius: RADIUS.lg, overflow: 'hidden' },
  lsCardImg:  { width: '100%', height: 120 },
  lsCardBody: { paddingHorizontal: 10, paddingTop: 9, paddingBottom: 8 },
  lsCardName: { fontSize: 13, fontWeight: '800', color: '#0F172A', marginBottom: 2 },
  lsCardSub:  { fontSize: 11, color: COLORS.muted, marginBottom: 2 },
  lsCardLoc:  { fontSize: 10, color: COLORS.muted },

  /* Offer card */
  offerCardWrap: {
    borderRadius: RADIUS.lg, backgroundColor: COLORS.white, marginRight: 12,
    shadowColor: '#1B3A6B', shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.16, shadowRadius: 14, elevation: 7,
  },
  offerCard:    { width: 170, backgroundColor: COLORS.white, borderRadius: RADIUS.lg, overflow: 'hidden' },
  offerCardImg: { width: '100%', height: 130, overflow: 'hidden' },
  offerBadge:   { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: 'rgba(232,118,58,0.92)', paddingHorizontal: 10, paddingVertical: 5 },
  offerBadgeText:{ color: COLORS.white, fontSize: 11, fontWeight: '700' },

  /* Rating / verified badge on card image */
  ratingBadge:  { position: 'absolute', top: 8, right: 8, backgroundColor: '#16a34a', borderRadius: RADIUS.full, paddingHorizontal: 8, paddingVertical: 3 },
  ratingBadgeText:{ color: COLORS.white, fontSize: 11, fontWeight: '800' },
  verBadge:     { position: 'absolute', top: 8, left: 8, backgroundColor: COLORS.orange, borderRadius: RADIUS.full, paddingHorizontal: 8, paddingVertical: 3 },
  verBadgeText: { color: COLORS.white, fontSize: 10, fontWeight: '800' },

  /* Card action row */
  cardActions:  { flexDirection: 'row', borderTopWidth: 1, borderTopColor: '#EEF2F7' },
  actionBtn:    { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingVertical: 10 },
  actionBtnText:{ fontSize: 11, color: COLORS.navy, fontWeight: '700' },
  actionDivider:{ width: 1, height: 18, backgroundColor: '#E2E8F0', alignSelf: 'center' },

  /* Offer sort pills */
  offerSortRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  sortPill:     { paddingHorizontal: 14, paddingVertical: 8, borderRadius: RADIUS.full, backgroundColor: COLORS.white, borderWidth: 1.5, borderColor: COLORS.border },
  sortPillActive:{ backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  sortPillText: { fontSize: 12, color: COLORS.muted, fontWeight: '700' },
  sortPillTextActive:{ color: COLORS.white },

  /* Lifestyle tabs */
  lifeTabs:    { marginBottom: 14 },
  lifeTab:     { paddingHorizontal: 16, paddingVertical: 9, borderRadius: RADIUS.full, backgroundColor: COLORS.white, borderWidth: 1.5, borderColor: COLORS.border },
  lifeTabActive:{ backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  lifeTabText: { fontSize: 12, color: COLORS.muted, fontWeight: '700' },
  lifeTabTextActive:{ color: COLORS.white },

  /* Nearby */
  nearbyBtn:   { marginBottom: 20, borderRadius: RADIUS.xl, overflow: 'hidden', shadowColor: COLORS.navy, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.25, shadowRadius: 12, elevation: 6 },
  nearbyGrad:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, padding: 18 },
  nearbyText:  { color: COLORS.white, fontWeight: '800', fontSize: 15, flex: 1, textAlign: 'center' },

  /* CTA */
  ctaBanner:   { borderRadius: RADIUS.xl, padding: 28, alignItems: 'center', marginBottom: 32 },
  ctaTitle:    { fontSize: 22, fontWeight: '900', color: COLORS.white, marginBottom: 8 },
  ctaSub:      { fontSize: 13, color: 'rgba(255,255,255,0.72)', textAlign: 'center', lineHeight: 19, marginBottom: 18 },
  ctaBtn:      { backgroundColor: COLORS.orange, borderRadius: RADIUS.lg, paddingHorizontal: 28, paddingVertical: 14 },
  ctaBtnText:  { color: COLORS.white, fontWeight: '800', fontSize: 14 },
});
