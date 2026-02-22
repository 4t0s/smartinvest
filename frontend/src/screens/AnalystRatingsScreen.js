import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  SafeAreaView, ScrollView, Animated, ActivityIndicator,
} from 'react-native';
import { Colors, W, Fs, R, S } from '../theme';
import { stocksAPI, watchlistAPI } from '../api/client';

const PLACEHOLDER_RATINGS = [
  { id: 'strong_buy', label: 'BUY',  pct: 65, count: 29, bg: Colors.yellow,    text: Colors.bg      },
  { id: 'buy',        label: 'BUY',  pct: 31, count: 14, bg: Colors.bgCardMid, text: Colors.white   },
  { id: 'sell',       label: 'SELL', pct: 5,  count: 1,  bg: Colors.bgCard,    text: Colors.textSub },
];

export default function AnalystRatingsScreen({ navigation, route }) {
  const symbol = route?.params?.symbol ?? 'AAPL';
  const [ratings,   setRatings]   = useState(PLACEHOLDER_RATINGS);
  const [loading,   setLoading]   = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [target,    setTarget]    = useState(null);

  // Animate rating cards in
  const cardAnims = [0,1,2].map(() => useRef(new Animated.Value(0)).current);

  useEffect(() => {
    loadRatings();
    Animated.stagger(120, cardAnims.map(a =>
      Animated.spring(a, { toValue: 1, useNativeDriver: true, tension: 80 })
    )).start();
  }, [symbol]);

  const loadRatings = async () => {
    setLoading(true);
    try {
      const res = await stocksAPI.getAnalystRatings(symbol);
      if (res.ok && res.data.ratings) {
        const mapped = res.data.ratings.map((r, i) => ({
          ...r,
          bg:   i === 0 ? Colors.yellow    : i === 1 ? Colors.bgCardMid : Colors.bgCard,
          text: i === 0 ? Colors.bg        : i === 1 ? Colors.white     : Colors.textSub,
        }));
        setRatings(mapped);
        setTarget(res.data.price_target);
      }
    } catch (_) {}
    setLoading(false);
  };

  const handleConfirm = async () => {
    await watchlistAPI.add({
      symbol, name: 'Apple Inc', price: 176.02, action: 'buy_confirmed',
    });
    setConfirmed(true);
  };

  const buyPct = ratings.filter(r => r.label === 'BUY').reduce((s, r) => s + r.pct, 0);

  return (
    <SafeAreaView style={styles.root}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>

        {/* Top bar */}
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.navBtn}>
            <Text style={styles.navBtnText}>←</Text>
          </TouchableOpacity>
          <Text style={styles.topTitle}>Apple Inc</Text>
          <TouchableOpacity style={styles.navBtn}>
            <Text style={styles.navBtnText}>⊞</Text>
          </TouchableOpacity>
        </View>

        {/* Big headline */}
        <View style={styles.headline}>
          <Text style={styles.headlineText}>ANALYST AAPL</Text>
          <View style={styles.headlineRow}>
            <Text style={styles.headlineText}>RATINGS</Text>
            <Text style={styles.headlineArrow}> ↗</Text>
          </View>
        </View>

        {/* Rating cards — stacked with border-radius overlap effect */}
        {loading
          ? <ActivityIndicator color={Colors.yellow} style={{ marginVertical: 40 }} />
          : (
            <View style={styles.ratingsStack}>
              {ratings.map((r, i) => {
                const scale = cardAnims[i].interpolate({
                  inputRange: [0, 1], outputRange: [0.9, 1],
                });
                const opa = cardAnims[i];
                return (
                  <Animated.View
                    key={r.id}
                    style={[
                      styles.ratingCard,
                      { backgroundColor: r.bg, opacity: opa, transform: [{ scale }] },
                      i === 0 && styles.ratingCardTop,
                      i === ratings.length - 1 && styles.ratingCardBottom,
                      i > 0 && { marginTop: 3 },
                    ]}
                  >
                    <View style={styles.ratingLeft}>
                      <Text style={[styles.ratingPct, { color: r.text }]}>{r.pct}%</Text>
                      <Text style={[styles.ratingLabel, { color: r.text, opacity: r.id === 'sell' ? 0.6 : 1 }]}>
                        {r.label}
                      </Text>
                    </View>
                    <Text style={[styles.ratingCount, { color: r.text, opacity: 0.55 }]}>
                      {r.count}
                    </Text>
                  </Animated.View>
                );
              })}
            </View>
          )
        }

        {/* Consensus bar */}
        <View style={styles.consensusCard}>
          <Text style={styles.consensusTitle}>Analyst Consensus</Text>
          <View style={styles.meterBg}>
            <Animated.View style={[styles.meterFill, { width: `${buyPct}%` }]} />
          </View>
          <View style={styles.meterLabels}>
            <Text style={styles.meterBuyLabel}>Strong Buy</Text>
            <Text style={styles.meterPct}>{buyPct}% analysts agree</Text>
            <Text style={styles.meterSellLabel}>Sell</Text>
          </View>
        </View>

        {/* Key stats */}
        <View style={styles.statsGrid}>
          {[
            { label: '12-Month Target',   value: target ? `$${target}` : '$198.60' },
            { label: 'Upside Potential',  value: '+12.8%' },
            { label: 'EPS Estimate',      value: '$6.57'  },
            { label: 'Total Analysts',    value: `${ratings.reduce((s, r) => s + r.count, 0)}` },
          ].map(s => (
            <View key={s.label} style={styles.statRow}>
              <Text style={styles.statLabel}>{s.label}</Text>
              <Text style={styles.statValue}>{s.value}</Text>
            </View>
          ))}
        </View>

      </ScrollView>

      {/* Bottom bar */}
      <View style={styles.bottomBar}>
        <TouchableOpacity
          style={[styles.confirmBtn, confirmed && styles.confirmBtnDone]}
          onPress={handleConfirm}
          disabled={confirmed}
        >
          <Text style={[styles.confirmBtnText, confirmed && { color: Colors.bg }]}>
            {confirmed ? '✓  Added to Watchlist' : '✓  Add to Watchlist'}
          </Text>
        </TouchableOpacity>

        <View style={styles.navBtns}>
          <TouchableOpacity
            style={styles.navCircle}
            onPress={() => navigation.navigate('StockDetail', { symbol })}
          >
            <Text style={styles.navCircleText}>›</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.navCircle, { opacity: confirmed ? 1 : 0.35 }]}
            onPress={handleConfirm}
          >
            <Text style={styles.navCircleText}>✓</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root:   { flex: 1, backgroundColor: Colors.bg },
  scroll: { paddingHorizontal: S[24], paddingBottom: 110 },

  topBar: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', paddingTop: S[12], paddingBottom: S[8],
  },
  navBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  navBtnText: { fontSize: Fs[22], color: Colors.white },
  topTitle: { fontSize: Fs[15], fontWeight: W.semiBold, color: Colors.white },

  headline: { marginTop: S[24], marginBottom: S[28] },
  headlineRow: { flexDirection: 'row', alignItems: 'center' },
  headlineText: {
    fontSize: 38, fontWeight: W.heavy, color: Colors.white,
    letterSpacing: -0.8, lineHeight: 42,
  },
  headlineArrow: { fontSize: 36, color: Colors.yellow, fontWeight: W.bold },

  ratingsStack: { gap: 3, marginBottom: S[20] },
  ratingCard: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: S[24], paddingVertical: S[20],
  },
  ratingCardTop: {
    borderTopLeftRadius: R.xl, borderTopRightRadius: R.xl,
  },
  ratingCardBottom: {
    borderBottomLeftRadius: R.xl, borderBottomRightRadius: R.xl,
  },
  ratingLeft: {},
  ratingPct: { fontSize: 46, fontWeight: W.heavy, letterSpacing: -1.5, lineHeight: 50 },
  ratingLabel: { fontSize: Fs[13], fontWeight: W.bold, letterSpacing: 1.5, marginTop: 2 },
  ratingCount: { fontSize: Fs[22], fontWeight: W.semiBold },

  consensusCard: {
    backgroundColor: Colors.bgCard, borderRadius: R.xl,
    padding: S[20], marginBottom: S[16],
    borderWidth: 1, borderColor: Colors.bgCardBorder,
  },
  consensusTitle: { fontSize: Fs[13], color: Colors.textSub, marginBottom: S[12], letterSpacing: 0.3 },
  meterBg: {
    height: 8, backgroundColor: Colors.bgCardLight,
    borderRadius: R.full, overflow: 'hidden', marginBottom: S[8],
  },
  meterFill: { height: '100%', backgroundColor: Colors.yellow, borderRadius: R.full },
  meterLabels: { flexDirection: 'row', justifyContent: 'space-between' },
  meterBuyLabel:  { fontSize: Fs[11], color: Colors.yellow, fontWeight: W.semiBold },
  meterPct:       { fontSize: Fs[11], color: Colors.textMuted },
  meterSellLabel: { fontSize: Fs[11], color: Colors.textMuted },

  statsGrid: { gap: 0 },
  statRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: S[14],
    borderBottomWidth: 1, borderBottomColor: Colors.bgCardMid,
  },
  statLabel: { fontSize: Fs[13], color: Colors.textSub },
  statValue: { fontSize: Fs[15], fontWeight: W.bold, color: Colors.white },

  bottomBar: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    flexDirection: 'row', alignItems: 'center', gap: S[12],
    paddingHorizontal: S[24], paddingBottom: S[40], paddingTop: S[16],
    backgroundColor: Colors.bg,
    borderTopWidth: 1, borderTopColor: Colors.bgCardMid,
  },
  confirmBtn: {
    flex: 1, height: 54, borderRadius: R.full,
    backgroundColor: Colors.white, alignItems: 'center', justifyContent: 'center',
  },
  confirmBtnDone: { backgroundColor: Colors.yellow },
  confirmBtnText: { fontSize: Fs[15], fontWeight: W.bold, color: Colors.bg },

  navBtns: { flexDirection: 'row', gap: S[8] },
  navCircle: {
    width: 54, height: 54, borderRadius: R.full,
    backgroundColor: Colors.bgCard, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: Colors.bgCardBorder,
  },
  navCircleText: { fontSize: Fs[18], color: Colors.white },
});