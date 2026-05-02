import React, { useEffect, useRef } from 'react';
import { View, Animated, StyleSheet } from 'react-native';
import { RADIUS } from '../theme';

function SkeletonBlock({ style }) {
  return <View style={[styles.block, style]} />;
}

function SkeletonCard({ horizontal, style }) {
  const opacity = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.85, duration: 750, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.35, duration: 750, useNativeDriver: true }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, []);

  if (horizontal) {
    return (
      <Animated.View style={[styles.hCard, { opacity }, style]}>
        {/* Photo area (name lives on image, no separate name block needed) */}
        <View style={styles.hPhoto} />
        {/* Compact body: category + rating */}
        <View style={styles.hBody}>
          <SkeletonBlock style={styles.hCat} />
          <SkeletonBlock style={styles.hRating} />
        </View>
      </Animated.View>
    );
  }

  return (
    <Animated.View style={[styles.card, { opacity }, style]}>
      <View style={styles.photo} />
      <View style={styles.body}>
        {/* Name + share icon */}
        <View style={styles.nameRow}>
          <SkeletonBlock style={styles.name} />
          <SkeletonBlock style={styles.shareIcon} />
        </View>
        {/* Meta line */}
        <SkeletonBlock style={styles.meta} />
        {/* Rating */}
        <SkeletonBlock style={styles.rating} />
        {/* Divider */}
        <View style={styles.divider} />
        {/* Action buttons */}
        <View style={styles.btnRow}>
          <SkeletonBlock style={styles.btn} />
          <SkeletonBlock style={styles.btn} />
          <SkeletonBlock style={styles.btn} />
        </View>
      </View>
    </Animated.View>
  );
}

export default React.memo(SkeletonCard);

export function SkeletonList({ count = 4, horizontal, gap = 12 }) {
  return (
    <View style={horizontal ? { flexDirection: 'row', gap } : { gap }}>
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonCard key={i} horizontal={horizontal} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { backgroundColor: '#CBD5E1', borderRadius: RADIUS.sm },

  /* Vertical card — matches BusinessCard vertical */
  card:     { backgroundColor: '#F8FAFC', borderRadius: 16, marginBottom: 16, overflow: 'hidden' },
  photo:    { width: '100%', height: 190, backgroundColor: '#E2E8F0' },
  body:     { paddingHorizontal: 14, paddingTop: 13, paddingBottom: 12 },
  nameRow:  { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  name:     { height: 17, width: '60%' },
  shareIcon:{ height: 18, width: 18, borderRadius: 9 },
  meta:     { height: 12, width: '78%', marginBottom: 8 },
  rating:   { height: 13, width: '35%', marginBottom: 12 },
  divider:  { height: 1, backgroundColor: '#E2E8F0', marginBottom: 11 },
  btnRow:   { flexDirection: 'row', gap: 8 },
  btn:      { height: 38, flex: 1, borderRadius: RADIUS.full },

  /* Horizontal card — 172×118, name on image */
  hCard:   { width: 172, backgroundColor: '#F8FAFC', borderRadius: 14, marginRight: 12, overflow: 'hidden' },
  hPhoto:  { width: '100%', height: 118, backgroundColor: '#E2E8F0' },
  hBody:   { paddingHorizontal: 10, paddingVertical: 8, gap: 6 },
  hCat:    { height: 11, width: '70%' },
  hRating: { height: 12, width: '40%', borderRadius: RADIUS.full },
});
