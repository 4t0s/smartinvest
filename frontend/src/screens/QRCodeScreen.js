import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  SafeAreaView, Share, Animated, Dimensions,
} from 'react-native';
import Svg, { Rect, G } from 'react-native-svg';
import { Colors, W, Fs, R, S } from '../theme';
import { profileAPI } from '../api/client';

const { width } = Dimensions.get('window');
const QR_SIZE = width * 0.62;

// Deterministic QR-like pattern from a seed string
function buildPattern(seed, size) {
  const mat = [];
  for (let r = 0; r < size; r++) {
    mat[r] = [];
    for (let c = 0; c < size; c++) {
      const v = (seed.charCodeAt((r * size + c) % seed.length) + r * 3 + c * 7) % 5;
      mat[r][c] = v > 1 ? 1 : 0;
    }
  }
  // Force finder patterns (top-left, top-right, bottom-left)
  const fp = [[0,0],[0,size-7],[size-7,0]];
  fp.forEach(([rr, cc]) => {
    for (let dr = 0; dr < 7; dr++) for (let dc = 0; dc < 7; dc++) {
      const outer = dr === 0 || dr === 6 || dc === 0 || dc === 6;
      const inner = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
      mat[rr+dr][cc+dc] = (outer || inner) ? 1 : 0;
    }
  });
  return mat;
}

function QRCodeSVG({ value }) {
  const SIZE = 21;
  const CELL = QR_SIZE / SIZE;
  const pattern = buildPattern(value || 'smartinvest', SIZE);

  return (
    <Svg width={QR_SIZE} height={QR_SIZE}>
      <Rect width={QR_SIZE} height={QR_SIZE} fill="#1A1A1A" rx={12} />
      <G>
        {pattern.map((row, r) =>
          row.map((cell, c) =>
            cell ? (
              <Rect
                key={`${r}-${c}`}
                x={c * CELL + 2} y={r * CELL + 2}
                width={CELL - 1.5} height={CELL - 1.5}
                fill="#888" rx={1.5}
              />
            ) : null
          )
        )}
      </G>
    </Svg>
  );
}

export default function QRCodeScreen({ navigation }) {
  const [profile, setProfile] = useState({ name: 'Zahra Mhmdi', email: 'zahrauix@gmail.com' });
  const fadeAnim = React.useRef(new Animated.Value(0)).current;
  const qrScale  = React.useRef(new Animated.Value(0.8)).current;

  useEffect(() => {
    profileAPI.get().then(r => { if (r.ok) setProfile(r.data); }).catch(() => {});
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 500, useNativeDriver: true }),
      Animated.spring(qrScale, { toValue: 1, tension: 70, friction: 8, useNativeDriver: true }),
    ]).start();
  }, []);

  const handleShare = () => {
    Share.share({
      message: `Scan my SmartInvest QR to send me money:\n${profile.email}`,
    });
  };

  return (
    <Animated.View style={[styles.root, { opacity: fadeAnim }]}>
      <SafeAreaView style={styles.safe}>

        {/* Top bar */}
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.navBtn}>
            <Text style={styles.navBtnText}>←</Text>
          </TouchableOpacity>
          <Text style={styles.topTitle}>QR Code</Text>
          <View style={{ width: 36 }} />
        </View>

        <View style={styles.content}>

          {/* Upload button — overlaps avatar */}
          <View style={styles.uploadRow}>
            <TouchableOpacity style={styles.uploadBtn}>
              <Text style={styles.uploadIcon}>↑</Text>
            </TouchableOpacity>
          </View>

          {/* Avatar */}
          <View style={styles.avatarRing}>
            <View style={styles.avatar}>
              <Text style={{ fontSize: 52 }}>👩</Text>
            </View>
          </View>

          {/* Name & email */}
          <Text style={styles.name}>{profile.name}</Text>
          <Text style={styles.email}>{profile.email}</Text>

          {/* QR */}
          <Animated.View style={[styles.qrContainer, { transform: [{ scale: qrScale }] }]}>
            <QRCodeSVG value={profile.email} />
          </Animated.View>

          <Text style={styles.caption}>Scan this for receiving transactions</Text>

          {/* Share button */}
          <TouchableOpacity style={styles.shareBtn} onPress={handleShare} activeOpacity={0.85}>
            <Text style={styles.shareIcon}>↗</Text>
          </TouchableOpacity>
        </View>

      </SafeAreaView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bg },
  safe: { flex: 1 },

  topBar: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: S[24], paddingTop: S[12], paddingBottom: S[8],
  },
  navBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  navBtnText: { fontSize: Fs[22], color: Colors.white },
  topTitle: { fontSize: Fs[15], fontWeight: W.semiBold, color: Colors.white, letterSpacing: 0.3 },

  content: { flex: 1, alignItems: 'center', paddingTop: S[16] },

  uploadRow: { alignSelf: 'flex-end', paddingRight: width * 0.19 + 10, marginBottom: -18, zIndex: 10 },
  uploadBtn: {
    width: 34, height: 34, borderRadius: R.full,
    backgroundColor: Colors.yellow, alignItems: 'center', justifyContent: 'center',
    shadowColor: Colors.yellow, shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4, shadowRadius: 8, elevation: 6,
  },
  uploadIcon: { fontSize: Fs[16], color: Colors.bg, fontWeight: W.bold },

  avatarRing: {
    padding: 3, borderRadius: R.full,
    borderWidth: 2, borderColor: Colors.bgCardBorder, marginBottom: S[20],
  },
  avatar: {
    width: 100, height: 100, borderRadius: R.full,
    backgroundColor: Colors.bgCard, alignItems: 'center', justifyContent: 'center',
  },

  name: { fontSize: Fs[20], fontWeight: W.bold, color: Colors.white, marginBottom: S[4] },
  email: { fontSize: Fs[13], color: Colors.textSub, marginBottom: S[28] },

  qrContainer: {
    padding: S[16], backgroundColor: Colors.bgCard,
    borderRadius: R.xl, borderWidth: 1, borderColor: Colors.bgCardBorder,
    marginBottom: S[20],
    shadowColor: '#000', shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4, shadowRadius: 20, elevation: 8,
  },

  caption: { fontSize: Fs[12], color: Colors.textMuted, letterSpacing: 0.2, marginBottom: S[28] },

  shareBtn: {
    width: 58, height: 58, borderRadius: R.full,
    backgroundColor: Colors.yellow, alignItems: 'center', justifyContent: 'center',
    shadowColor: Colors.yellow, shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.45, shadowRadius: 14, elevation: 8,
  },
  shareIcon: { fontSize: Fs[22], color: Colors.bg, fontWeight: W.bold },
});