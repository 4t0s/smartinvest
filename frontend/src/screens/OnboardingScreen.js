import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, FlatList, Dimensions,
  TouchableOpacity, Animated, SafeAreaView, StatusBar,
} from 'react-native';
import { Colors, W, Fs, R, S } from '../theme';
import { preferencesAPI, authAPI } from '../api/client';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width, height } = Dimensions.get('window');

const SLIDES = [
  {
    id: 'growth',
    eyebrow: 'FOR THE BOLD',
    title: 'Growth\nInvesting',
    body: 'Chase high-potential stocks and compound your wealth through market-beating returns.',
    cta: 'Start growing my wealth',
    riskLevel: 'high',
    goal: 'wealth',
    stats: [
      { label: 'Avg Return', value: '+18.4%', color: Colors.yellow },
      { label: 'Risk',       value: 'High',   color: '#F87171' },
      { label: 'Horizon',    value: '5+ yrs', color: Colors.textSub },
    ],
  },
  {
    id: 'income',
    eyebrow: 'STEADY & SAFE',
    title: 'Income\nInvesting',
    body: 'Earn consistent dividends and interest. Let your money generate passive income.',
    cta: 'Start earning passively',
    riskLevel: 'low',
    goal: 'passive_income',
    stats: [
      { label: 'Avg Yield', value: '4.2%',  color: Colors.yellow },
      { label: 'Risk',      value: 'Low',   color: '#4ADE80' },
      { label: 'Horizon',   value: '2+ yrs', color: Colors.textSub },
    ],
  },
  {
    id: 'balanced',
    eyebrow: 'BEST OF BOTH',
    title: 'Balanced\nPortfolio',
    body: 'Mix growth and stability. A diversified approach that weathers any market storm.',
    cta: 'Balance my portfolio',
    riskLevel: 'medium',
    goal: 'retirement',
    stats: [
      { label: 'Avg Return', value: '+11.6%', color: Colors.yellow },
      { label: 'Risk',       value: 'Medium', color: '#FBD148' },
      { label: 'Horizon',    value: '3+ yrs', color: Colors.textSub },
    ],
  },
];

export default function OnboardingScreen({ navigation }) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [loading, setLoading] = useState(false);
  const scrollX = useRef(new Animated.Value(0)).current;
  const flatRef  = useRef(null);

  // Fade-in on mount
  const pageOpacity = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(pageOpacity, { toValue: 1, duration: 600, useNativeDriver: true }).start();
  }, []);

  const handleSelect = async () => {
    setLoading(true);
    const slide = SLIDES[activeIdx];
    try {
      await preferencesAPI.save({
        investing_style: slide.id,
        risk_level: slide.riskLevel,
        investing_goal: slide.goal,
      });
    } catch (_) {}
    await AsyncStorage.setItem('@si_onboarded', '1');
    setLoading(false);
    navigation.replace('Home');
  };

  const handleNext = () => {
    const next = Math.min(activeIdx + 1, SLIDES.length - 1);
    flatRef.current?.scrollToIndex({ index: next, animated: true });
  };

  return (
    <Animated.View style={[styles.root, { opacity: pageOpacity }]}>
      <StatusBar barStyle="light-content" />
      <SafeAreaView style={styles.safe}>

        {/* Logo row */}
        <View style={styles.logoRow}>
          <Text style={styles.logo}>
            Smart<Text style={styles.logoAccent}>Invest</Text>
          </Text>
          <TouchableOpacity
            onPress={() => navigation.replace('Home')}
            style={styles.skipBtn}
          >
            <Text style={styles.skipText}>Skip</Text>
          </TouchableOpacity>
        </View>

        {/* Dot progress */}
        <View style={styles.dotsWrap}>
          {SLIDES.map((_, i) => {
            const w = scrollX.interpolate({
              inputRange: [(i-1)*width, i*width, (i+1)*width],
              outputRange: [8, 26, 8], extrapolate: 'clamp',
            });
            const bg = scrollX.interpolate({
              inputRange: [(i-1)*width, i*width, (i+1)*width],
              outputRange: [Colors.bgCardLight, Colors.yellow, Colors.bgCardLight],
              extrapolate: 'clamp',
            });
            return <Animated.View key={i} style={[styles.dot, { width: w, backgroundColor: bg }]} />;
          })}
        </View>

        {/* Slides */}
        <Animated.FlatList
          ref={flatRef}
          data={SLIDES}
          keyExtractor={s => s.id}
          horizontal pagingEnabled bounces={false}
          showsHorizontalScrollIndicator={false}
          onScroll={Animated.event(
            [{ nativeEvent: { contentOffset: { x: scrollX } } }],
            { useNativeDriver: false }
          )}
          onMomentumScrollEnd={e =>
            setActiveIdx(Math.round(e.nativeEvent.contentOffset.x / width))
          }
          scrollEventThrottle={16}
          renderItem={({ item, index }) => (
            <SlideCard item={item} index={index} scrollX={scrollX} />
          )}
        />

        {/* CTA */}
        <View style={styles.ctaWrap}>
          <TouchableOpacity
            style={styles.ctaBtn}
            onPress={handleSelect}
            disabled={loading}
            activeOpacity={0.88}
          >
            <Text style={styles.ctaBtnText}>
              {loading ? 'Saving...' : SLIDES[activeIdx].cta}
            </Text>
            <View style={styles.ctaArrow}>
              <Text style={styles.ctaArrowText}>›</Text>
            </View>
          </TouchableOpacity>

          {activeIdx < SLIDES.length - 1 && (
            <TouchableOpacity onPress={handleNext} style={styles.nextBtn}>
              <Text style={styles.nextText}>See next option  ↓</Text>
            </TouchableOpacity>
          )}
        </View>

      </SafeAreaView>
    </Animated.View>
  );
}

function SlideCard({ item, index, scrollX }) {
  const inputRange = [(index-1)*width, index*width, (index+1)*width];
  const scale = scrollX.interpolate({ inputRange, outputRange: [0.88, 1, 0.88], extrapolate: 'clamp' });
  const opa   = scrollX.interpolate({ inputRange, outputRange: [0.35, 1, 0.35],  extrapolate: 'clamp' });
  const ty    = scrollX.interpolate({ inputRange, outputRange: [28, 0, 28],        extrapolate: 'clamp' });

  return (
    <View style={{ width, paddingHorizontal: S[24] }}>
      <Animated.View style={[styles.card, { opacity: opa, transform: [{ scale }, { translateY: ty }] }]}>

        {/* Eyebrow */}
        <Text style={styles.eyebrow}>{item.eyebrow}</Text>

        {/* Title */}
        <Text style={styles.cardTitle}>{item.title}</Text>

        {/* Body */}
        <Text style={styles.cardBody}>{item.body}</Text>

        {/* Stats row */}
        <View style={styles.statsRow}>
          {item.stats.map((s, i) => (
            <View key={i} style={styles.statPill}>
              <Text style={[styles.statValue, { color: s.color }]}>{s.value}</Text>
              <Text style={styles.statLabel}>{s.label}</Text>
            </View>
          ))}
        </View>

        {/* Decorative corner glow */}
        <View style={styles.cornerGlow} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bg },
  safe: { flex: 1 },

  logoRow: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: S[24], paddingTop: S[16], paddingBottom: S[8],
  },
  logo: { fontSize: Fs[24], fontWeight: W.extraBold, color: Colors.white, letterSpacing: -0.3 },
  logoAccent: { color: Colors.yellow },
  skipBtn: { paddingVertical: S[6], paddingHorizontal: S[12] },
  skipText: { fontSize: Fs[13], color: Colors.textSub },

  dotsWrap: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: 6,
    paddingVertical: S[16],
  },
  dot: { height: 4, borderRadius: R.full },

  card: {
    backgroundColor: Colors.bgCard,
    borderRadius: R.xl, padding: S[28],
    borderWidth: 1, borderColor: Colors.bgCardBorder,
    minHeight: height * 0.43, overflow: 'hidden',
  },
  eyebrow: {
    fontSize: Fs[11], fontWeight: W.bold, letterSpacing: 2.5,
    color: Colors.yellow, marginBottom: S[12],
  },
  cardTitle: {
    fontSize: Fs[40], fontWeight: W.heavy, color: Colors.white,
    lineHeight: 44, letterSpacing: -1, marginBottom: S[16],
  },
  cardBody: {
    fontSize: Fs[14], fontWeight: W.regular, color: Colors.textSub,
    lineHeight: 22, marginBottom: S[28],
  },
  statsRow: { flexDirection: 'row', gap: S[8] },
  statPill: {
    flex: 1, backgroundColor: Colors.bgCardMid,
    borderRadius: R.md, padding: S[12], alignItems: 'center',
    borderWidth: 1, borderColor: Colors.bgCardBorder,
  },
  statValue: { fontSize: Fs[16], fontWeight: W.bold, marginBottom: 2 },
  statLabel: { fontSize: Fs[11], color: Colors.textMuted },
  cornerGlow: {
    position: 'absolute', top: -60, right: -60,
    width: 200, height: 200, borderRadius: 100,
    backgroundColor: Colors.yellow, opacity: 0.03,
  },

  ctaWrap: {
    paddingHorizontal: S[24], paddingBottom: S[32],
    paddingTop: S[16], gap: S[12],
  },
  ctaBtn: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.yellow, borderRadius: R.full,
    paddingVertical: S[16], paddingLeft: S[28], paddingRight: S[8],
  },
  ctaBtnText: { fontSize: Fs[16], fontWeight: W.bold, color: Colors.bg },
  ctaArrow: {
    width: 44, height: 44, borderRadius: R.full,
    backgroundColor: 'rgba(0,0,0,0.15)',
    alignItems: 'center', justifyContent: 'center',
  },
  ctaArrowText: { fontSize: 26, color: Colors.bg, fontWeight: W.bold, lineHeight: 30 },
  nextBtn: { alignItems: 'center', paddingVertical: S[4] },
  nextText: { fontSize: Fs[13], color: Colors.textSub },
});