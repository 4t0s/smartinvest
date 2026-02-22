import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  SafeAreaView, Animated, RefreshControl, ActivityIndicator,
  Dimensions,
} from 'react-native';
import { Colors, W, Fs, R, S } from '../theme';
import { watchlistAPI } from '../api/client';

const { width } = Dimensions.get('window');

// ─── API call ────────────────────────────────────────────────────────────────
async function fetchRecommendations(token, sector = null, top = 10) {
  let url = `http://10.0.2.2:8000/api/recommendations/?top=${top}`;
  if (sector) url += `&sector=${encodeURIComponent(sector)}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return res.json();
}

async function sendFeedback(token, symbol, action) {
  await fetch('http://10.0.2.2:8000/api/recommendations/feedback/', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ symbol, action }),
  });
}

// ─── Score bar ────────────────────────────────────────────────────────────────
function ScoreBar({ pct }) {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(anim, {
      toValue: pct / 100, duration: 700, useNativeDriver: false,
    }).start();
  }, [pct]);

  const color = anim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: ['#F87171', '#FBD148', Colors.yellow],
  });

  return (
    <View style={styles.barTrack}>
      <Animated.View
        style={[styles.barFill, {
          width: anim.interpolate({ inputRange: [0,1], outputRange: ['0%','100%'] }),
          backgroundColor: color,
        }]}
      />
    </View>
  );
}

// ─── Sector pill ─────────────────────────────────────────────────────────────
function SectorPill({ label, active, onPress }) {
  return (
    <TouchableOpacity
      style={[styles.pill, active && styles.pillActive]}
      onPress={onPress}
      activeOpacity={0.75}
    >
      <Text style={[styles.pillText, active && styles.pillTextActive]}>{label}</Text>
    </TouchableOpacity>
  );
}

// ─── Stock card ───────────────────────────────────────────────────────────────
function StockCard({ item, index, onBuy, onDismiss, navigation }) {
  const fadeAnim  = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;
  const [liked, setLiked] = useState(false);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim,  { toValue: 1, duration: 400, delay: index * 80, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 400, delay: index * 80, useNativeDriver: true }),
    ]).start();
  }, []);

  const matchColor =
    item.recommendation_pct >= 70 ? Colors.yellow :
    item.recommendation_pct >= 45 ? '#FBD148' : Colors.textSub;

  return (
    <Animated.View style={[
      styles.card,
      { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }
    ]}>
      {/* Header row */}
      <View style={styles.cardHeader}>
        <View style={styles.cardLeft}>
          <View style={styles.symbolBadge}>
            <Text style={styles.symbolText}>{item.symbol.slice(0, 4)}</Text>
          </View>
          <View>
            <Text style={styles.cardName} numberOfLines={1}>{item.name}</Text>
            <Text style={styles.cardSector}>{item.sector}</Text>
          </View>
        </View>

        <View style={styles.cardRight}>
          <Text style={[styles.matchPct, { color: matchColor }]}>
            {item.recommendation_pct}%
          </Text>
          <Text style={styles.matchLabel}>match</Text>
        </View>
      </View>

      {/* Score bar */}
      <ScoreBar pct={item.recommendation_pct} />

      {/* Reason chip */}
      <View style={styles.reasonChip}>
        <Text style={styles.reasonText}>💡 {item.match_reason}</Text>
      </View>

      {/* Metrics row */}
      <View style={styles.metricsRow}>
        <Metric label="Price"    value={`$${item.price}`} />
        <Metric label="P/E"      value={item.pe_ratio > 0 ? item.pe_ratio.toFixed(1) : 'N/A'} />
        <Metric label="Beta"     value={item.beta.toFixed(2)} />
        <Metric label="Dividend" value={item.dividend_yield > 0 ? `${item.dividend_yield}%` : '–'} />
        <Metric label="Rev Growth" value={item.revenue_growth !== 0 ? `${item.revenue_growth}%` : 'N/A'} />
      </View>

      {/* Actions */}
      <View style={styles.cardActions}>
        <TouchableOpacity
          style={styles.detailBtn}
          onPress={() => navigation.navigate('StockDetail', { symbol: item.symbol })}
          activeOpacity={0.8}
        >
          <Text style={styles.detailBtnText}>View Details  →</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.likeBtn, liked && styles.likeBtnActive]}
          onPress={() => { setLiked(l => !l); onBuy(item.symbol); }}
        >
          <Text style={styles.likeBtnText}>{liked ? '★' : '☆'}</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.dismissBtn} onPress={() => onDismiss(item.symbol)}>
          <Text style={styles.dismissBtnText}>✕</Text>
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
}

function Metric({ label, value }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricVal}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

// ─── Profile badge ────────────────────────────────────────────────────────────
function ProfileBadge({ profile }) {
  if (!profile) return null;
  const styleEmoji = { growth: '🚀', income: '💰', balanced: '⚖️' };
  return (
    <View style={styles.profileBadge}>
      <Text style={styles.profileEmoji}>{styleEmoji[profile.investing_style] ?? '📊'}</Text>
      <View>
        <Text style={styles.profileStyle}>{profile.investing_style} · {profile.risk_level} risk</Text>
        <Text style={styles.profileGoal}>{profile.investing_goal?.replace('_', ' ')}</Text>
      </View>
    </View>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────
const SECTORS = ['All', 'Technology', 'Finance', 'Healthcare', 'Energy', 'Consumer Staples', 'Utilities'];

export default function RecommendationsScreen({ navigation, route }) {
  const token = route?.params?.token ?? null;

  const [recs,       setRecs]       = useState([]);
  const [profile,    setProfile]    = useState(null);
  const [loading,    setLoading]    = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [sector,     setSector]     = useState('All');
  const [dismissed,  setDismissed]  = useState(new Set());
  const [error,      setError]      = useState(null);

  const load = async (sec = sector) => {
    try {
      setError(null);
      const data = await fetchRecommendations(
        token,
        sec === 'All' ? null : sec,
        15,
      );
      if (data.error) { setError(data.error); return; }
      setRecs(data.recommendations ?? []);
      setProfile(data.profile);
    } catch (e) {
      setError('Could not connect to backend. Is Django running?');
    }
  };

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, []);

  const handleSectorChange = (sec) => {
    setSector(sec);
    setLoading(true);
    load(sec).finally(() => setLoading(false));
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const handleBuy = async (symbol) => {
    if (token) await sendFeedback(token, symbol, 'liked').catch(() => {});
    await watchlistAPI.add({ symbol, name: symbol, price: 0, action: 'watch' }).catch(() => {});
  };

  const handleDismiss = async (symbol) => {
    if (token) await sendFeedback(token, symbol, 'dismissed').catch(() => {});
    setDismissed(d => new Set([...d, symbol]));
  };

  const visibleRecs = recs.filter(r => !dismissed.has(r.symbol));

  return (
    <SafeAreaView style={styles.root}>
      {/* Top bar */}
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.navBtn}>
          <Text style={styles.navBtnText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.topTitle}>AI Picks</Text>
        <TouchableOpacity onPress={onRefresh} style={styles.navBtn}>
          <Text style={styles.navBtnText}>↻</Text>
        </TouchableOpacity>
      </View>

      {/* Profile badge */}
      <View style={styles.padded}>
        <ProfileBadge profile={profile} />
      </View>

      {/* Sector filters */}
      <ScrollView
        horizontal showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.pillsRow}
        style={styles.pillsScroll}
      >
        {SECTORS.map(s => (
          <SectorPill key={s} label={s} active={sector === s} onPress={() => handleSectorChange(s)} />
        ))}
      </ScrollView>

      {/* Content */}
      {loading ? (
        <View style={styles.loader}>
          <ActivityIndicator color={Colors.yellow} size="large" />
          <Text style={styles.loaderText}>Running AI analysis...</Text>
        </View>
      ) : error ? (
        <View style={styles.errorWrap}>
          <Text style={styles.errorEmoji}>🤖</Text>
          <Text style={styles.errorTitle}>Model not ready</Text>
          <Text style={styles.errorBody}>{error}</Text>
          <Text style={styles.errorHint}>Run in your terminal:{'\n'}python manage.py train_recommender --fetch</Text>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.yellow} />
          }
        >
          {/* Header */}
          <View style={styles.listHeader}>
            <Text style={styles.listHeaderTitle}>
              {visibleRecs.length} stocks picked for you
            </Text>
            <Text style={styles.listHeaderSub}>
              Ranked by our PyTorch model · Swipe ✕ to dismiss
            </Text>
          </View>

          {visibleRecs.map((item, i) => (
            <StockCard
              key={item.symbol}
              item={item}
              index={i}
              onBuy={handleBuy}
              onDismiss={handleDismiss}
              navigation={navigation}
            />
          ))}

          {visibleRecs.length === 0 && (
            <View style={styles.emptyWrap}>
              <Text style={styles.emptyEmoji}>🎯</Text>
              <Text style={styles.emptyText}>You've reviewed all picks!</Text>
              <TouchableOpacity onPress={onRefresh} style={styles.reloadBtn}>
                <Text style={styles.reloadBtnText}>Get new picks</Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bg },
  padded: { paddingHorizontal: S[24] },

  topBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: S[24], paddingTop: S[12], paddingBottom: S[8],
  },
  navBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  navBtnText: { fontSize: Fs[22], color: Colors.white },
  topTitle: { fontSize: Fs[18], fontWeight: W.bold, color: Colors.white },

  profileBadge: {
    flexDirection: 'row', alignItems: 'center', gap: S[12],
    backgroundColor: Colors.bgCard, borderRadius: R.lg,
    padding: S[12], marginBottom: S[12],
    borderWidth: 1, borderColor: Colors.bgCardBorder,
  },
  profileEmoji: { fontSize: 28 },
  profileStyle: { fontSize: Fs[14], fontWeight: W.semiBold, color: Colors.white, textTransform: 'capitalize' },
  profileGoal:  { fontSize: Fs[12], color: Colors.textSub, marginTop: 2, textTransform: 'capitalize' },

  pillsScroll: { flexGrow: 0, marginBottom: S[8] },
  pillsRow: { paddingHorizontal: S[24], gap: S[8], paddingVertical: S[4] },
  pill: {
    paddingHorizontal: S[16], paddingVertical: S[8],
    borderRadius: R.full, backgroundColor: Colors.bgCard,
    borderWidth: 1, borderColor: Colors.bgCardBorder,
  },
  pillActive: { backgroundColor: Colors.yellow, borderColor: Colors.yellow },
  pillText: { fontSize: Fs[13], color: Colors.textSub, fontWeight: W.medium },
  pillTextActive: { color: Colors.bg, fontWeight: W.bold },

  loader: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: S[16] },
  loaderText: { fontSize: Fs[14], color: Colors.textSub },

  errorWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: S[32], gap: S[12] },
  errorEmoji: { fontSize: 48 },
  errorTitle: { fontSize: Fs[20], fontWeight: W.bold, color: Colors.white },
  errorBody:  { fontSize: Fs[14], color: Colors.textSub, textAlign: 'center' },
  errorHint: {
    fontSize: Fs[12], color: Colors.yellow, textAlign: 'center',
    backgroundColor: Colors.bgCard, padding: S[16], borderRadius: R.md,
    fontFamily: 'monospace', lineHeight: 20,
  },

  list: { paddingHorizontal: S[24], paddingBottom: 40 },
  listHeader: { marginBottom: S[20], marginTop: S[8] },
  listHeaderTitle: { fontSize: Fs[22], fontWeight: W.bold, color: Colors.white },
  listHeaderSub:   { fontSize: Fs[12], color: Colors.textMuted, marginTop: 4 },

  // Card
  card: {
    backgroundColor: Colors.bgCard, borderRadius: R.xl,
    padding: S[20], marginBottom: S[16],
    borderWidth: 1, borderColor: Colors.bgCardBorder,
  },
  cardHeader: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', marginBottom: S[12],
  },
  cardLeft: { flexDirection: 'row', alignItems: 'center', gap: S[12], flex: 1 },
  symbolBadge: {
    width: 48, height: 48, borderRadius: R.md,
    backgroundColor: Colors.bgCardMid, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: Colors.bgCardBorder,
  },
  symbolText: { fontSize: Fs[12], fontWeight: W.extraBold, color: Colors.yellow, letterSpacing: 0.5 },
  cardName:   { fontSize: Fs[14], fontWeight: W.bold, color: Colors.white, maxWidth: width * 0.45 },
  cardSector: { fontSize: Fs[11], color: Colors.textMuted, marginTop: 2 },
  cardRight:  { alignItems: 'flex-end' },
  matchPct:   { fontSize: Fs[22], fontWeight: W.heavy },
  matchLabel: { fontSize: Fs[11], color: Colors.textMuted },

  barTrack: {
    height: 5, backgroundColor: Colors.bgCardLight,
    borderRadius: R.full, overflow: 'hidden', marginBottom: S[12],
  },
  barFill: { height: '100%', borderRadius: R.full },

  reasonChip: {
    backgroundColor: Colors.bgCardMid, borderRadius: R.md,
    paddingHorizontal: S[12], paddingVertical: S[8], marginBottom: S[16],
    borderWidth: 1, borderColor: Colors.bgCardBorder,
  },
  reasonText: { fontSize: Fs[12], color: Colors.textSub, lineHeight: 18 },

  metricsRow: { flexDirection: 'row', gap: S[6], marginBottom: S[16] },
  metric: {
    flex: 1, backgroundColor: Colors.bgCardMid, borderRadius: R.sm,
    padding: S[8], alignItems: 'center',
  },
  metricVal:   { fontSize: Fs[12], fontWeight: W.bold, color: Colors.white, marginBottom: 2 },
  metricLabel: { fontSize: Fs[10], color: Colors.textMuted },

  cardActions: { flexDirection: 'row', gap: S[8] },
  detailBtn: {
    flex: 1, backgroundColor: Colors.bgCardLight, borderRadius: R.full,
    paddingVertical: S[10], alignItems: 'center',
    borderWidth: 1, borderColor: Colors.bgCardBorder,
  },
  detailBtnText: { fontSize: Fs[13], color: Colors.white, fontWeight: W.semiBold },
  likeBtn: {
    width: 42, height: 42, borderRadius: R.full,
    backgroundColor: Colors.bgCardLight, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: Colors.bgCardBorder,
  },
  likeBtnActive: { backgroundColor: Colors.yellow, borderColor: Colors.yellow },
  likeBtnText:   { fontSize: Fs[18], color: Colors.white },
  dismissBtn: {
    width: 42, height: 42, borderRadius: R.full,
    backgroundColor: Colors.bgCardLight, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: Colors.bgCardBorder,
  },
  dismissBtnText: { fontSize: Fs[14], color: Colors.textSub },

  emptyWrap: { alignItems: 'center', gap: S[16], marginTop: S[48] },
  emptyEmoji: { fontSize: 48 },
  emptyText:  { fontSize: Fs[16], color: Colors.textSub },
  reloadBtn: {
    backgroundColor: Colors.yellow, borderRadius: R.full,
    paddingHorizontal: S[24], paddingVertical: S[12],
  },
  reloadBtnText: { fontSize: Fs[14], fontWeight: W.bold, color: Colors.bg },
});