import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  SafeAreaView, StatusBar, Animated, Dimensions, RefreshControl,
} from 'react-native';
import { Colors, W, Fs, R, S } from '../theme';
import { cardsAPI, paymentsAPI, transactionsAPI } from '../api/client';

const { width } = Dimensions.get('window');
const CARD_W = width - S[24] * 2;

// ─── Animated header avatar ───────────────────────────────────────────────────
function Avatar({ onPress }) {
  return (
    <TouchableOpacity onPress={onPress} style={styles.avatar}>
      <Text style={{ fontSize: 22 }}>👩</Text>
    </TouchableOpacity>
  );
}

// ─── Top header ───────────────────────────────────────────────────────────────
function Header({ navigation }) {
  return (
    <View style={styles.header}>
      <Avatar onPress={() => navigation.navigate('QRCode')} />
      <View style={{ flex: 1 }} />
      <TouchableOpacity style={styles.iconBtn}>
        <Text style={styles.headerIcon}>🔍</Text>
      </TouchableOpacity>
      <TouchableOpacity style={[styles.iconBtn, { marginLeft: S[10] }]}>
        <Text style={styles.headerIcon}>🔔</Text>
        <View style={styles.notifBadge} />
      </TouchableOpacity>
    </View>
  );
}

// ─── VISA Card ────────────────────────────────────────────────────────────────
function VisaCard({ card }) {
  const shimmer = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(shimmer, { toValue: 1, duration: 2800, useNativeDriver: true }),
        Animated.timing(shimmer, { toValue: 0, duration: 0, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  const shimmerX = shimmer.interpolate({
    inputRange: [0, 1], outputRange: [-CARD_W, CARD_W],
  });

  const balance = card?.balance ?? 40500.80;
  const label   = card?.label ?? 'Family Card';
  const last4   = card?.last4 ?? '9934';
  const expiry  = card?.expiry ?? '05/28';

  return (
    <View style={styles.visaCard}>
      {/* Shimmer effect */}
      <Animated.View
        style={[styles.shimmer, { transform: [{ translateX: shimmerX }] }]}
        pointerEvents="none"
      />

      {/* Decorative circles */}
      <View style={styles.cardCircle1} />
      <View style={styles.cardCircle2} />

      {/* Top row */}
      <View style={styles.cardTopRow}>
        <Text style={styles.cardLabel}>{label}</Text>
        <Text style={styles.visaWordmark}>VISA</Text>
      </View>

      {/* Balance */}
      <Text style={styles.cardBalance}>
        ${balance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
      </Text>

      {/* Avatar group + add */}
      <View style={styles.cardMidRow}>
        <View style={styles.avatarGroup}>
          {['👩‍🦳', '👧'].map((em, i) => (
            <View key={i} style={[styles.groupAv, { marginLeft: i > 0 ? -10 : 0 }]}>
              <Text style={{ fontSize: 16 }}>{em}</Text>
            </View>
          ))}
          <TouchableOpacity style={[styles.groupAv, styles.addAv]}>
            <Text style={styles.addAvText}>+</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Bottom info row */}
      <View style={styles.cardInfoRow}>
        <View>
          <Text style={styles.cardInfoLabel}>Account number</Text>
          <Text style={styles.cardInfoVal}>•••• {last4}</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={styles.cardInfoLabel}>Valid Thru</Text>
          <Text style={styles.cardInfoVal}>{expiry}</Text>
        </View>
      </View>
    </View>
  );
}

// ─── Section header ───────────────────────────────────────────────────────────
function SectionHeader({ title, onPress }) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {onPress && (
        <TouchableOpacity onPress={onPress}>
          <Text style={styles.sectionArrow}>→</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

// ─── Payment cards row ────────────────────────────────────────────────────────
function PaymentsRow({ payments, navigation }) {
  const defaults = [
    { id: 'internet', label: 'Internet', amount: '$3,500', highlighted: false },
    { id: 'network',  label: 'Network',  amount: '$3,500', highlighted: true  },
  ];
  const data = payments?.length ? payments : defaults;

  return (
    <View style={styles.paymentsRow}>
      {data.map(p => (
        <TouchableOpacity
          key={p.id}
          style={[styles.payCard, p.highlighted ? styles.payCardHL : styles.payCardDef]}
          activeOpacity={0.85}
        >
          {/* Arrow button top-right */}
          <View style={styles.payCardTop}>
            <View style={[
              styles.payArrow,
              { backgroundColor: p.highlighted ? 'rgba(0,0,0,0.18)' : Colors.bgCardLight },
            ]}>
              <Text style={[styles.payArrowIcon, { color: p.highlighted ? Colors.bg : Colors.white }]}>
                ↗
              </Text>
            </View>
          </View>

          <View style={styles.payCardBottom}>
            <Text style={[styles.payAmount, { color: p.highlighted ? Colors.bg : Colors.textSub }]}>
              {p.amount}
            </Text>
            <Text style={[styles.payLabel, { color: p.highlighted ? Colors.bg : Colors.white }]}>
              {p.label}
            </Text>
          </View>
        </TouchableOpacity>
      ))}
    </View>
  );
}

// ─── Quick actions grid ───────────────────────────────────────────────────────
function QuickActions({ navigation }) {
  const actions = [
    { emoji: '📈', label: 'Invest',  screen: 'InvestingQuiz' },
    { emoji: '📊', label: 'Stocks',  screen: 'StockDetail'   },
    { emoji: '🏆', label: 'Analyst', screen: 'AnalystRatings'},
    { emoji: '⊞',  label: 'QR Code', screen: 'QRCode'        },
  ];
  return (
    <View style={styles.actionsRow}>
      {actions.map(a => (
        <TouchableOpacity
          key={a.label}
          style={styles.actionItem}
          onPress={() => navigation.navigate(a.screen)}
          activeOpacity={0.75}
        >
          <View style={styles.actionIcon}>
            <Text style={{ fontSize: 24 }}>{a.emoji}</Text>
          </View>
          <Text style={styles.actionLabel}>{a.label}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

// ─── Transaction row ──────────────────────────────────────────────────────────
function TxnRow({ txn }) {
  const positive = txn.amount > 0;
  return (
    <View style={styles.txnRow}>
      <View style={styles.txnIconWrap}>
        <Text style={{ fontSize: 18 }}>{txn.icon ?? (positive ? '💹' : '💸')}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.txnLabel}>{txn.label}</Text>
        <Text style={styles.txnSub}>{txn.subtitle}</Text>
      </View>
      <Text style={[styles.txnAmount, { color: positive ? Colors.green : Colors.white }]}>
        {positive ? '+' : ''}{txn.displayAmount ?? `$${Math.abs(txn.amount).toLocaleString()}`}
      </Text>
    </View>
  );
}

// ─── Main Screen ──────────────────────────────────────────────────────────────
const PLACEHOLDER_TXNS = [
  { id: 1, label: 'Apple Inc.',   subtitle: 'Stock purchase',   amount: -420,   displayAmount: '-$420.00' },
  { id: 2, label: 'Dividend',     subtitle: 'Microsoft Corp.',  amount: 12.8,   displayAmount: '+$12.80'  },
  { id: 3, label: 'Network Bill', subtitle: 'Monthly payment',  amount: -3500,  displayAmount: '-$3,500'  },
];

export default function HomeScreen({ navigation }) {
  const [card,       setCard]       = useState(null);
  const [payments,   setPayments]   = useState([]);
  const [txns,       setTxns]       = useState(PLACEHOLDER_TXNS);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    try {
      const [cardRes, payRes, txnRes] = await Promise.all([
        cardsAPI.get(),
        paymentsAPI.get(),
        transactionsAPI.get(),
      ]);
      if (cardRes.ok && cardRes.data.length) setCard(cardRes.data[0]);
      if (payRes.ok  && payRes.data.length)  setPayments(payRes.data);
      if (txnRes.ok  && txnRes.data.length)  setTxns(txnRes.data);
    } catch (_) {}
  };

  useEffect(() => { load(); }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  // Scroll-based header fade
  const scrollY = useRef(new Animated.Value(0)).current;
  const headerBg = scrollY.interpolate({
    inputRange: [0, 80], outputRange: ['rgba(10,10,10,0)', 'rgba(10,10,10,1)'],
    extrapolate: 'clamp',
  });

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" />

      {/* Floating sticky header */}
      <Animated.View style={[styles.stickyHeader, { backgroundColor: headerBg }]}>
        <SafeAreaView>
          <Header navigation={navigation} />
        </SafeAreaView>
      </Animated.View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: false })}
        scrollEventThrottle={16}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.yellow} />}
        contentContainerStyle={{ paddingTop: 110, paddingBottom: 40 }}
      >
        {/* Hero */}
        <View style={styles.padded}>
          <Text style={styles.heroText}>
            Manage <Text style={styles.heroBold}>your Finance{'\n'}</Text>
            <Text style={styles.heroText}>Easily</Text>
          </Text>
        </View>

        {/* VISA Card */}
        <View style={[styles.padded, { marginTop: S[20] }]}>
          <VisaCard card={card} />
        </View>

        {/* Payments */}
        <View style={[styles.padded, { marginTop: S[28] }]}>
          <SectionHeader title="Payments" onPress={() => {}} />
          <PaymentsRow payments={payments} navigation={navigation} />
        </View>

        {/* Quick Actions */}
        <View style={[styles.padded, { marginTop: S[28] }]}>
          <SectionHeader title="Quick Actions" />
          <QuickActions navigation={navigation} />
        </View>

        {/* Recent Transactions */}
        <View style={[styles.padded, { marginTop: S[28] }]}>
          <SectionHeader title="Recent" onPress={() => {}} />
          {txns.map(t => <TxnRow key={t.id} txn={t} />)}
        </View>
      </ScrollView>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bg },
  padded: { paddingHorizontal: S[24] },

  stickyHeader: {
    position: 'absolute', top: 0, left: 0, right: 0, zIndex: 100,
  },
  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: S[24], paddingTop: S[8], paddingBottom: S[8],
  },
  avatar: {
    width: 44, height: 44, borderRadius: R.full,
    backgroundColor: Colors.bgCard, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1.5, borderColor: Colors.bgCardBorder,
  },
  iconBtn: {
    width: 44, height: 44, borderRadius: R.full,
    backgroundColor: Colors.bgCard, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: Colors.bgCardBorder, position: 'relative',
  },
  headerIcon: { fontSize: 18 },
  notifBadge: {
    position: 'absolute', top: 9, right: 9,
    width: 8, height: 8, borderRadius: R.full,
    backgroundColor: Colors.yellow, borderWidth: 1.5, borderColor: Colors.bg,
  },

  heroText: {
    fontSize: Fs[32], fontWeight: W.light, color: Colors.white,
    lineHeight: Fs[32] * 1.25, letterSpacing: -0.3,
  },
  heroBold: { fontWeight: W.heavy },

  // VISA card
  visaCard: {
    backgroundColor: Colors.bgCard, borderRadius: R.xl,
    padding: S[24], overflow: 'hidden',
    borderWidth: 1, borderColor: Colors.bgCardBorder,
    position: 'relative',
    shadowColor: '#000', shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4, shadowRadius: 20, elevation: 10,
  },
  cardCircle1: {
    position: 'absolute', top: -50, right: -50,
    width: 220, height: 220, borderRadius: 110,
    backgroundColor: Colors.yellow, opacity: 0.04,
  },
  cardCircle2: {
    position: 'absolute', bottom: -80, left: -30,
    width: 200, height: 200, borderRadius: 100,
    backgroundColor: Colors.yellow, opacity: 0.025,
  },
  shimmer: {
    position: 'absolute', top: 0, bottom: 0, width: 60,
    backgroundColor: 'rgba(255,255,255,0.03)',
    transform: [{ skewX: '-20deg' }],
  },
  cardTopRow: {
    flexDirection: 'row', justifyContent: 'space-between', marginBottom: S[4],
  },
  cardLabel: { fontSize: Fs[13], color: Colors.textSub, fontWeight: W.medium },
  visaWordmark: {
    fontSize: Fs[16], color: Colors.white, fontWeight: W.extraBold,
    fontStyle: 'italic', letterSpacing: 1.5,
  },
  cardBalance: {
    fontSize: Fs[36], fontWeight: W.extraBold, color: Colors.yellow,
    letterSpacing: -1, marginVertical: S[12],
  },
  cardMidRow: { flexDirection: 'row', alignItems: 'center', marginBottom: S[20] },
  avatarGroup: { flexDirection: 'row', alignItems: 'center' },
  groupAv: {
    width: 36, height: 36, borderRadius: R.full,
    backgroundColor: Colors.bgCardMid, alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: Colors.bgCard,
  },
  addAv: { marginLeft: -10, backgroundColor: Colors.bgCardLight },
  addAvText: { fontSize: 22, color: Colors.white, fontWeight: W.light, lineHeight: 26 },
  cardInfoRow: { flexDirection: 'row', justifyContent: 'space-between' },
  cardInfoLabel: { fontSize: Fs[11], color: Colors.textMuted, marginBottom: 3, letterSpacing: 0.3 },
  cardInfoVal: { fontSize: Fs[13], color: Colors.white, fontWeight: W.semiBold, letterSpacing: 0.8 },

  sectionHeader: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginBottom: S[16],
  },
  sectionTitle: { fontSize: Fs[22], fontWeight: W.bold, color: Colors.white },
  sectionArrow: { fontSize: Fs[22], color: Colors.white },

  // Payments
  paymentsRow: { flexDirection: 'row', gap: S[12] },
  payCard: {
    flex: 1, borderRadius: R.lg, padding: S[16],
    minHeight: 148, justifyContent: 'space-between',
  },
  payCardDef: { backgroundColor: Colors.bgCard, borderWidth: 1, borderColor: Colors.bgCardBorder },
  payCardHL:  { backgroundColor: Colors.yellow },
  payCardTop: { alignItems: 'flex-end' },
  payArrow: {
    width: 36, height: 36, borderRadius: R.full,
    alignItems: 'center', justifyContent: 'center',
  },
  payArrowIcon: { fontSize: 16, fontWeight: W.bold },
  payCardBottom: {},
  payAmount: { fontSize: Fs[12], fontWeight: W.medium, marginBottom: 3 },
  payLabel:  { fontSize: Fs[22], fontWeight: W.extraBold },

  // Quick actions
  actionsRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: S[4] },
  actionItem: { alignItems: 'center', gap: S[8] },
  actionIcon: {
    width: 60, height: 60, borderRadius: R.lg,
    backgroundColor: Colors.bgCard, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: Colors.bgCardBorder,
  },
  actionLabel: { fontSize: Fs[12], color: Colors.textSub, fontWeight: W.medium },

  // Transactions
  txnRow: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: S[16], gap: S[14],
    borderBottomWidth: 1, borderBottomColor: Colors.bgCardMid,
  },
  txnIconWrap: {
    width: 44, height: 44, borderRadius: R.md,
    backgroundColor: Colors.bgCard, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: Colors.bgCardBorder,
  },
  txnLabel:  { fontSize: Fs[15], color: Colors.white, fontWeight: W.semiBold },
  txnSub:    { fontSize: Fs[12], color: Colors.textSub, marginTop: 2 },
  txnAmount: { fontSize: Fs[15], fontWeight: W.bold },
});