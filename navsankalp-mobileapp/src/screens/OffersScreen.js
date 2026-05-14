import React, { useEffect, useState, useMemo } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  TextInput, ActivityIndicator, Image, RefreshControl, ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { COLORS, RADIUS, SHADOW } from '../theme';
import api from '../lib/api';

const SORT_OPTIONS = [
  { key: 'priority', label: '⭐ Top Picks' },
  { key: 'rating',   label: '🏆 Highest Rated' },
  { key: 'newest',   label: '🕐 Newest' },
];

export default function OffersScreen({ navigation }) {
  const [offers,     setOffers]     = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [sort,       setSort]       = useState('priority');
  const [search,     setSearch]     = useState('');

  const load = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true); else setLoading(true);
    try {
      const d = await api.get('/listings/offers?limit=100');
      setOffers(d.offers || []);
    } catch (_) {}
    setLoading(false);
    setRefreshing(false);
  };

  useEffect(() => { load(); }, []);

  const sorted = useMemo(() => {
    let list = [...offers];
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(o =>
        o.offer?.text?.toLowerCase().includes(q) ||
        o.name?.toLowerCase().includes(q)
      );
    }
    if (sort === 'rating')  list.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    else if (sort === 'newest') list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    else list.sort((a, b) => (b.offer?.priority || 0) - (a.offer?.priority || 0));
    return list;
  }, [offers, sort, search]);

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <View style={styles.header}>
        <Text style={styles.title}>🏷 Offers</Text>
        <Text style={styles.sub}>Exclusive deals from local businesses</Text>
      </View>

      {/* Search bar */}
      <View style={styles.searchRow}>
        <Ionicons name="search-outline" size={16} color={COLORS.muted} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search offers or businesses..."
          placeholderTextColor={COLORS.muted}
          value={search}
          onChangeText={setSearch}
        />
        {!!search && (
          <TouchableOpacity onPress={() => setSearch('')}>
            <Ionicons name="close-circle" size={16} color={COLORS.muted} />
          </TouchableOpacity>
        )}
      </View>

      {/* Sort pills */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.sortScroll} contentContainerStyle={styles.sortRow}>
        {SORT_OPTIONS.map(s => (
          <TouchableOpacity
            key={s.key}
            style={[styles.sortPill, sort === s.key && styles.sortPillOn]}
            onPress={() => { Haptics.selectionAsync(); setSort(s.key); }}
          >
            <Text style={[styles.sortText, sort === s.key && styles.sortTextOn]}>{s.label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {loading ? (
        <ActivityIndicator style={{ marginTop: 56 }} color={COLORS.orange} size="large" />
      ) : (
        <FlatList
          data={sorted}
          keyExtractor={o => o._id}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} colors={[COLORS.orange]} tintColor={COLORS.orange} />}
          ListEmptyComponent={<Text style={styles.empty}>No offers found</Text>}
          renderItem={({ item: o }) => {
            const imgUrl = o.offer?.image || o.photos?.[0]?.url;
            return (
              <TouchableOpacity
                style={styles.card}
                activeOpacity={0.88}
                onPress={() => { Haptics.selectionAsync(); navigation.navigate('ListingDetail', { id: o._id }); }}
              >
                {imgUrl ? (
                  <Image source={{ uri: imgUrl }} style={styles.cardImg} resizeMode="cover" />
                ) : (
                  <View style={[styles.cardImg, styles.cardImgPlaceholder]}>
                    <Text style={{ fontSize: 36 }}>🏷</Text>
                  </View>
                )}
                <View style={styles.offerBadge}>
                  <Text style={styles.offerBadgeText} numberOfLines={1}>{o.offer?.text}</Text>
                </View>
                <View style={styles.cardBody}>
                  <Text style={styles.bizName} numberOfLines={1}>{o.name}</Text>
                  <Text style={styles.bizMeta} numberOfLines={1}>
                    {o.subcategory || o.category} · {o.address?.city}
                  </Text>
                  <View style={styles.cardFooter}>
                    {o.rating > 0 && (
                      <View style={styles.ratingPill}>
                        <Text style={styles.ratingText}>★ {o.rating?.toFixed(1)}</Text>
                      </View>
                    )}
                    {o.offer?.expiresAt && (
                      <Text style={styles.expiry}>
                        Expires {new Date(o.offer.expiresAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                      </Text>
                    )}
                    <View style={{ flex: 1 }} />
                    <Ionicons name="chevron-forward" size={14} color={COLORS.muted} />
                  </View>
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:   { flex: 1, backgroundColor: COLORS.bg },
  header: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6 },
  title:  { fontSize: 22, fontWeight: '800', color: COLORS.navy },
  sub:    { fontSize: 12, color: COLORS.muted, marginTop: 2 },

  searchRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    marginHorizontal: 16, marginBottom: 10,
    backgroundColor: COLORS.white, borderRadius: RADIUS.md,
    paddingHorizontal: 12, paddingVertical: 9,
    borderWidth: 1, borderColor: COLORS.border,
  },
  searchInput: { flex: 1, fontSize: 14, color: COLORS.text },

  sortScroll: { flexGrow: 0, marginBottom: 14 },
  sortRow:    { paddingHorizontal: 16, gap: 8 },
  sortPill:   { paddingHorizontal: 16, paddingVertical: 9, borderRadius: RADIUS.full, backgroundColor: COLORS.white, borderWidth: 1.5, borderColor: COLORS.border },
  sortPillOn: { backgroundColor: COLORS.navy, borderColor: COLORS.navy },
  sortText:   { fontSize: 12, fontWeight: '700', color: COLORS.muted },
  sortTextOn: { color: COLORS.white },

  list:  { padding: 16, gap: 16 },
  empty: { textAlign: 'center', color: COLORS.muted, marginTop: 56, fontSize: 14 },

  card:              { backgroundColor: COLORS.white, borderRadius: 20, overflow: 'hidden', shadowColor: '#1B3A6B', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.12, shadowRadius: 12, elevation: 5 },
  cardImg:           { width: '100%', height: 180 },
  cardImgPlaceholder:{ backgroundColor: COLORS.navy + '10', alignItems: 'center', justifyContent: 'center' },
  offerBadge:        { position: 'absolute', top: 14, left: 14, backgroundColor: COLORS.orange, borderRadius: RADIUS.full, paddingHorizontal: 14, paddingVertical: 6, maxWidth: '80%' },
  offerBadgeText:    { color: COLORS.white, fontWeight: '900', fontSize: 12 },
  cardBody:          { padding: 14 },
  bizName:           { fontSize: 16, fontWeight: '800', color: COLORS.navy },
  bizMeta:           { fontSize: 12, color: COLORS.muted, marginTop: 3 },
  cardFooter:        { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  ratingPill:        { backgroundColor: '#FEF9C3', borderRadius: RADIUS.full, paddingHorizontal: 10, paddingVertical: 4 },
  ratingText:        { fontSize: 12, fontWeight: '800', color: '#92400E' },
  expiry:            { fontSize: 11, color: COLORS.muted, fontWeight: '600' },
});
