import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  SafeAreaView, ScrollView, Dimensions, ActivityIndicator,
} from 'react-native';
import Svg, { Path, Defs, LinearGradient, Stop, Line, Circle } from 'react-native-svg';
import { Colors, W, Fs, R, S } from '../theme';
import { stocksAPI, watchlistAPI } from '../api/client';

const { width } = Dimensions.get('window');
const CHART_W = width - S[24] * 2;
const CHART_H = 180;
const PERIODS  = ['1D','1W','1M','3M','1Y','5Y'];

// Placeholder chart data per period (normalized 0–1)
const PLACEHOLDER = {
  '1D': [0.55,0.60,0.52,0.68,0.63,0.75,0.71,0.69,0.76,0.68,0.73,0.79,0.69,0.63,0.72,0.66,0.71],
  '1W': [0.38,0.52,0.47,0.62,0.58,0.72,0.68,0.79,0.69,0.83],
  '1M': [0.28,0.38,0.48,0.43,0.58,0.52,0.68,0.63,0.78,0.72,0.83,0.78,0.88,0.83,0.79],
  '3M': [0.18,0.33,0.28,0.48,0.52,0.63,0.58,0.72,0.68,0.83,0.78,0.88],
  '1Y': [0.08,0.28,0.23,0.43,0.48,0.58,0.52,0.68,0.63,0.78,0.72,0.83],
  '5Y': [0.04,0.18,0.28,0.38,0.48,0.52,0.62,0.68,0.72,0.78,0.83,0.88,0.83,0.88,0.93],
};

function StockChart({ points }) {
  if (!points || points.length < 2) return null;

  const minY = Math.min(...points);
  const maxY = Math.max(...points);
  const range = maxY - minY || 1;

  const coords = points.map((v, i) => ({
    x: (i / (points.length - 1)) * CHART_W,
    y: CHART_H - ((v - minY) / range) * CHART_H * 0.85 - CHART_H * 0.075,
  }));

  const lineD = coords.reduce((acc, p, i) => {
    if (i === 0) return `M ${p.x} ${p.y}`;
    const prev = coords[i - 1];
    const cx = (prev.x + p.x) / 2;
    return `${acc} C ${cx} ${prev.y} ${cx} ${p.y} ${p.x} ${p.y}`;
  }, '');

  const areaD = `${lineD} L ${CHART_W} ${CHART_H} L 0 ${CHART_H} Z`;

  // Peak for tooltip
  const peakIdx = coords.reduce((mi, p, i) => (p.y < coords[mi].y ? i : mi), 0);
  const peak = coords[peakIdx];

  return (
    <View style={{ marginVertical: S[8] }}>
      <Svg width={CHART_W} height={CHART_H}>
        <Defs>
          <LinearGradient id="grad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%"   stopColor={Colors.yellow} stopOpacity="0.45" />
            <Stop offset="100%" stopColor={Colors.yellow} stopOpacity="0" />
          </LinearGradient>
        </Defs>
        <Path d={areaD} fill="url(#grad)" />
        <Path d={lineD} stroke={Colors.yellow} strokeWidth="2.5" fill="none" strokeLinecap="round" />
        {/* Tooltip vertical line */}
        <Line x1={peak.x} y1={peak.y} x2={peak.x} y2={CHART_H}
          stroke="#ccc" strokeWidth="1" strokeDasharray="4,3" />
        {/* Dot at peak */}
        <Circle cx={peak.x} cy={peak.y} r={5} fill="#000" stroke={Colors.yellow} strokeWidth={2} />
      </Svg>
      {/* Tooltip bubble */}
      <View style={[styles.tip, { left: Math.max(0, peak.x - 30), top: peak.y - 34 }]}>
        <Text style={styles.tipText}>$23,425</Text>
      </View>
    </View>
  );
}

export default function StockDetailScreen({ navigation, route }) {
  const symbol = route?.params?.symbol ?? 'AAPL';
  const [period,    setPeriod]    = useState('1D');
  const [stock,     setStock]     = useState(null);
  const [chartData, setChartData] = useState(PLACEHOLDER['1D']);
  const [loading,   setLoading]   = useState(true);
  const [inList,    setInList]    = useState(false);

  const loadStock = async () => {
    setLoading(true);
    try {
      const [stockRes, chartRes] = await Promise.all([
        stocksAPI.getDetail(symbol),
        stocksAPI.getChart(symbol, period),
      ]);
      if (stockRes.ok) setStock(stockRes.data);
      if (chartRes.ok && chartRes.data.points?.length) {
        setChartData(chartRes.data.points);
      } else {
        setChartData(PLACEHOLDER[period]);
      }
    } catch (_) {
      setChartData(PLACEHOLDER[period]);
    }
    setLoading(false);
  };

  useEffect(() => { loadStock(); }, [symbol, period]);

  const handleAddWatchlist = async () => {
    await watchlistAPI.add({ symbol, name: stock?.name ?? 'Apple Inc', price: stock?.price ?? 176.02 });
    setInList(true);
  };

  const price   = stock?.price   ?? 176.02;
  const change  = stock?.change  ?? -0.18;
  const changePct = stock?.change_pct ?? -0.10;
  const positive  = change >= 0;

  return (
    <SafeAreaView style={styles.root}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>

        {/* Top bar */}
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.navBtn}>
            <Text style={styles.navBtnText}>←</Text>
          </TouchableOpacity>
          <Text style={styles.topTitle}>Apple inc</Text>
          <TouchableOpacity onPress={handleAddWatchlist} style={styles.navBtn}>
            <Text style={styles.watchBtn}>{inList ? '★' : '☆'}</Text>
          </TouchableOpacity>
        </View>

        {/* Price */}
        <View style={styles.priceRow}>
          <Text style={styles.price}>${price.toFixed(2)}</Text>
          <Text style={styles.priceArrow}>↙</Text>
        </View>
        <Text style={[styles.priceChange, { color: positive ? '#16a34a' : '#9ca3af' }]}>
          {positive ? '+' : ''}{change.toFixed(2)} ({changePct.toFixed(2)}%)
        </Text>

        {/* Chart */}
        {loading
          ? <ActivityIndicator color={Colors.yellow} style={{ marginVertical: 60 }} />
          : <StockChart points={chartData} />
        }

        {/* Period filters */}
        <View style={styles.periodRow}>
          {PERIODS.map(p => (
            <TouchableOpacity
              key={p}
              style={[styles.periodBtn, period === p && styles.periodBtnActive]}
              onPress={() => setPeriod(p)}
            >
              <Text style={[styles.periodText, period === p && styles.periodTextActive]}>
                {p}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Metrics */}
        <View style={styles.metricsRow}>
          <MetricCard value={stock?.pe_ratio ?? '29.40'} label="P/E Ratio" />
          <MetricCard
            value={stock?.gain_5y ?? '+243.03%'}
            label="5 Years gain"
            onPress={() => navigation.navigate('AnalystRatings', { symbol })}
          />
        </View>

        {/* About */}
        <View style={styles.aboutCard}>
          <Text style={styles.aboutTitle}>About {stock?.name ?? 'Apple Inc.'}</Text>
          <Text style={styles.aboutBody}>
            {stock?.description ??
              'Apple Inc. designs, manufactures, and markets smartphones, personal computers, tablets, wearables, and accessories worldwide. The company was founded in 1976 and is headquartered in Cupertino, California.'}
          </Text>
        </View>
      </ScrollView>

      {/* Buy button */}
      <View style={styles.buyBar}>
        <TouchableOpacity
          style={styles.buyBtn}
          onPress={() => navigation.navigate('AnalystRatings', { symbol })}
        >
          <View style={styles.buyCheck}>
            <Text style={styles.buyCheckText}>✓</Text>
          </View>
          <Text style={styles.buyBtnText}>Buy Stock</Text>
          <Text style={styles.buyArrows}>›  ›</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

function MetricCard({ value, label, onPress }) {
  return (
    <TouchableOpacity style={styles.metric} onPress={onPress} activeOpacity={onPress ? 0.8 : 1}>
      <View>
        <Text style={styles.metricVal}>{value}</Text>
        <Text style={styles.metricLabel}>{label}</Text>
      </View>
      {onPress && (
        <View style={styles.metricArrow}>
          <Text style={{ fontSize: Fs[16], color: Colors.bg, fontWeight: W.bold }}>›</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  root:   { flex: 1, backgroundColor: '#FFFFFF' },
  scroll: { paddingHorizontal: S[24], paddingBottom: 110 },

  topBar: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', paddingTop: S[12], paddingBottom: S[8],
  },
  navBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  navBtnText: { fontSize: Fs[22], color: '#000' },
  topTitle: { fontSize: Fs[15], fontWeight: W.semiBold, color: '#000' },
  watchBtn: { fontSize: Fs[22], color: '#000' },

  priceRow: { flexDirection: 'row', alignItems: 'center', gap: S[10], marginTop: S[16] },
  price: { fontSize: 44, fontWeight: W.heavy, color: '#000', letterSpacing: -1.5 },
  priceArrow: { fontSize: Fs[28], color: '#000' },
  priceChange: { fontSize: Fs[13], marginBottom: S[4] },

  // Tooltip
  tip: {
    position: 'absolute', backgroundColor: '#111', borderRadius: R.sm,
    paddingHorizontal: S[8], paddingVertical: 4,
  },
  tipText: { fontSize: Fs[11], color: '#fff', fontWeight: W.bold },

  periodRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    marginVertical: S[16],
  },
  periodBtn: { paddingHorizontal: S[10], paddingVertical: S[6], borderRadius: R.sm },
  periodBtnActive: { backgroundColor: '#000' },
  periodText: { fontSize: Fs[13], color: '#888', fontWeight: W.semiBold },
  periodTextActive: { color: '#fff' },

  metricsRow: { flexDirection: 'row', gap: S[12], marginVertical: S[8] },
  metric: {
    flex: 1, backgroundColor: Colors.yellow, borderRadius: R.xl,
    padding: S[20], flexDirection: 'row',
    alignItems: 'center', justifyContent: 'space-between', minHeight: 88,
  },
  metricVal:   { fontSize: Fs[22], fontWeight: W.heavy, color: Colors.bg },
  metricLabel: { fontSize: Fs[12], color: 'rgba(0,0,0,0.55)', marginTop: 3 },
  metricArrow: {
    width: 30, height: 30, borderRadius: R.full,
    backgroundColor: 'rgba(0,0,0,0.1)',
    alignItems: 'center', justifyContent: 'center',
  },

  aboutCard: {
    backgroundColor: '#f9f9f9', borderRadius: R.xl,
    padding: S[20], marginTop: S[16],
    borderWidth: 1, borderColor: '#efefef',
  },
  aboutTitle: { fontSize: Fs[15], fontWeight: W.bold, color: '#000', marginBottom: S[8] },
  aboutBody:  { fontSize: Fs[13], color: '#555', lineHeight: 20 },

  buyBar: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    paddingHorizontal: S[24], paddingBottom: S[40], paddingTop: S[16],
    backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#f0f0f0',
  },
  buyBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: '#000', borderRadius: R.full,
    paddingVertical: S[14], paddingLeft: S[10], paddingRight: S[24],
  },
  buyCheck: {
    width: 44, height: 44, borderRadius: R.full, backgroundColor: Colors.yellow,
    alignItems: 'center', justifyContent: 'center', marginLeft: S[4],
  },
  buyCheckText: { fontSize: Fs[18], color: '#000', fontWeight: W.bold },
  buyBtnText: { fontSize: Fs[16], color: '#fff', fontWeight: W.bold, flex: 1, textAlign: 'center' },
  buyArrows: { fontSize: Fs[18], color: '#fff', letterSpacing: 2 },
});