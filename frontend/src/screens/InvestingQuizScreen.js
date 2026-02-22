import React, { useState, useRef } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  SafeAreaView, ScrollView, Animated, Dimensions,
} from 'react-native';
import { Colors, W, Fs, R, S } from '../theme';
import { quizAPI } from '../api/client';

const { width } = Dimensions.get('window');

const QUIZ = [
  {
    id: 'starting_amount',
    question: 'HOW MUCH\nDO YOU NEED\nTO START?',
    options: [
      { id: 'a1', label: 'As little as $1', stat: '99%', peers: 4, highlighted: true  },
      { id: 'a2', label: '$100',             stat: '12%', peers: 3, highlighted: false },
      { id: 'a3', label: '$1000',            stat: '0%',  peers: 2, highlighted: false },
    ],
  },
  {
    id: 'experience',
    question: 'WHAT IS YOUR\nEXPERIENCE\nLEVEL?',
    options: [
      { id: 'b1', label: 'Complete Beginner', stat: '54%', peers: 4, highlighted: true  },
      { id: 'b2', label: 'Some experience',   stat: '38%', peers: 3, highlighted: false },
      { id: 'b3', label: 'Expert investor',   stat: '8%',  peers: 1, highlighted: false },
    ],
  },
  {
    id: 'time_horizon',
    question: 'WHEN DO YOU\nNEED YOUR\nMONEY?',
    options: [
      { id: 'c1', label: 'Less than 1 year', stat: '22%', peers: 2, highlighted: false },
      { id: 'c2', label: '1–5 years',        stat: '51%', peers: 4, highlighted: true  },
      { id: 'c3', label: '5+ years',         stat: '27%', peers: 3, highlighted: false },
    ],
  },
];

const PEER_EMOJIS = ['👩', '👨', '🧑', '👱'];

export default function InvestingQuizScreen({ navigation }) {
  const [step,     setStep]     = useState(0);
  const [answers,  setAnswers]  = useState({});
  const [selected, setSelected] = useState(null);
  const [saving,   setSaving]   = useState(false);

  const quiz = QUIZ[step];

  // Animation for answer rows
  const rowAnims = QUIZ[0].options.map(() => useRef(new Animated.Value(0)).current);

  const handleSelect = async (optId) => {
    if (selected === optId) return;
    setSelected(optId);
    const updated = { ...answers, [quiz.id]: optId };
    setAnswers(updated);

    // Fire-and-forget API call
    quizAPI.saveAnswer(quiz.id, optId).catch(() => {});
  };

  const handleNext = async () => {
    if (!selected) return;
    if (step < QUIZ.length - 1) {
      setStep(s => s + 1);
      setSelected(answers[QUIZ[step + 1]?.id] || null);
    } else {
      setSaving(true);
      await quizAPI.submitAll(answers).catch(() => {});
      setSaving(false);
      navigation.navigate('StockDetail', { quizAnswers: answers });
    }
  };

  const handleBack = () => {
    if (step > 0) {
      setStep(s => s - 1);
      setSelected(answers[QUIZ[step - 1]?.id] || null);
    } else {
      navigation.goBack();
    }
  };

  return (
    <SafeAreaView style={styles.root}>
      {/* Top bar */}
      <View style={styles.topBar}>
        <TouchableOpacity onPress={handleBack} style={styles.navBtn}>
          <Text style={styles.navBtnText}>←</Text>
        </TouchableOpacity>
        <Text style={styles.topTitle}>Investing Quiz</Text>
        <TouchableOpacity style={styles.navBtn}>
          <Text style={styles.navBtnText}>⋯</Text>
        </TouchableOpacity>
      </View>

      {/* Progress segments */}
      <View style={styles.progressRow}>
        {QUIZ.map((_, i) => (
          <View
            key={i}
            style={[
              styles.progSeg,
              { backgroundColor: i <= step ? Colors.yellow : Colors.bgCardLight },
            ]}
          />
        ))}
        {/* Sub-divider gray bar */}
        <View style={styles.progGrayFull} pointerEvents="none" />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {/* Question */}
        <Text style={styles.question}>{quiz.question}</Text>

        {/* Options */}
        <View style={styles.optionsWrap}>
          {quiz.options.map((opt, i) => {
            const isSelected = selected === opt.id;
            return (
              <TouchableOpacity
                key={opt.id}
                style={[styles.optRow, isSelected ? styles.optRowSel : styles.optRowDef]}
                onPress={() => handleSelect(opt.id)}
                activeOpacity={0.82}
              >
                {/* Left check circle */}
                <View style={[styles.check, isSelected ? styles.checkSel : styles.checkDef]}>
                  {isSelected && <Text style={styles.checkMark}>✓</Text>}
                </View>

                {/* Center content */}
                <View style={styles.optContent}>
                  <Text style={[styles.optLabel, { color: isSelected ? Colors.bg : Colors.textSub }]}>
                    {opt.label}
                  </Text>
                  <Text style={[styles.optStat, { color: isSelected ? Colors.bg : Colors.yellow }]}>
                    {opt.stat}
                  </Text>
                </View>

                {/* Peer avatars */}
                <View style={styles.peers}>
                  {PEER_EMOJIS.slice(0, opt.peers).map((em, j) => (
                    <View
                      key={j}
                      style={[
                        styles.peer,
                        { marginLeft: j > 0 ? -9 : 0 },
                        {
                          backgroundColor: isSelected
                            ? 'rgba(0,0,0,0.15)'
                            : Colors.bgCardLight,
                        },
                      ]}
                    >
                      <Text style={{ fontSize: 12 }}>{em}</Text>
                    </View>
                  ))}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      {/* Bottom action bar */}
      <View style={styles.bottomBar}>
        <TouchableOpacity
          style={[styles.confirmBtn, !selected && styles.confirmBtnDisabled]}
          onPress={handleNext}
          disabled={!selected || saving}
        >
          <Text style={[styles.confirmBtnText, !selected && { color: Colors.textMuted }]}>
            {saving ? '...' : '✓'}
          </Text>
        </TouchableOpacity>

        {/* Step indicator */}
        <View style={styles.stepIndicator}>
          <Text style={styles.stepText}>{step + 1} / {QUIZ.length}</Text>
        </View>

        {/* Forward tap */}
        <TouchableOpacity
          style={[styles.fwdBtn, !selected && { opacity: 0.3 }]}
          onPress={handleNext}
          disabled={!selected}
        >
          <Text style={styles.fwdBtnText}>›  ✓</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.bg },

  topBar: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: S[24], paddingTop: S[12], paddingBottom: S[8],
  },
  navBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  navBtnText: { fontSize: Fs[20], color: Colors.white },
  topTitle: { fontSize: Fs[15], fontWeight: W.semiBold, color: Colors.white },

  progressRow: {
    flexDirection: 'row', gap: 5,
    paddingHorizontal: S[24], marginBottom: S[28], position: 'relative',
  },
  progSeg: { flex: 1, height: 4, borderRadius: R.full },
  progGrayFull: {
    position: 'absolute', left: S[24], right: S[24],
    height: 4, backgroundColor: Colors.bgCardLight,
    zIndex: -1, top: 0, borderRadius: R.full,
  },

  scrollContent: { paddingHorizontal: S[24], paddingBottom: 110 },

  question: {
    fontSize: 42, fontWeight: W.heavy, color: Colors.white,
    letterSpacing: -1.5, lineHeight: 46, marginBottom: S[32],
  },

  optionsWrap: { gap: S[10] },
  optRow: {
    flexDirection: 'row', alignItems: 'center',
    borderRadius: R.xl, paddingVertical: S[16], paddingHorizontal: S[16],
    gap: S[14], minHeight: 80,
  },
  optRowDef: { backgroundColor: Colors.bgCard, borderWidth: 1, borderColor: Colors.bgCardBorder },
  optRowSel: { backgroundColor: Colors.yellow },

  check: {
    width: 38, height: 38, borderRadius: R.full,
    alignItems: 'center', justifyContent: 'center',
    flexShrink: 0,
  },
  checkDef: { backgroundColor: Colors.bgCardLight, borderWidth: 1, borderColor: '#383838' },
  checkSel: { backgroundColor: Colors.bg },
  checkMark: { fontSize: Fs[16], color: Colors.yellow, fontWeight: W.bold },

  optContent: { flex: 1 },
  optLabel: { fontSize: Fs[13], fontWeight: W.medium, marginBottom: 4 },
  optStat:  { fontSize: Fs[22], fontWeight: W.heavy },

  peers: { flexDirection: 'row', alignItems: 'center' },
  peer: {
    width: 28, height: 28, borderRadius: R.full,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1.5, borderColor: Colors.bg,
  },

  bottomBar: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: S[24], paddingBottom: S[40], paddingTop: S[16],
    backgroundColor: Colors.bg,
    borderTopWidth: 1, borderTopColor: Colors.bgCardMid,
  },
  confirmBtn: {
    width: 56, height: 56, borderRadius: R.full,
    backgroundColor: Colors.white, alignItems: 'center', justifyContent: 'center',
  },
  confirmBtnDisabled: { backgroundColor: Colors.bgCardLight },
  confirmBtnText: { fontSize: Fs[20], color: Colors.bg, fontWeight: W.bold },

  stepIndicator: {
    backgroundColor: Colors.bgCard, paddingHorizontal: S[16], paddingVertical: S[8],
    borderRadius: R.full, borderWidth: 1, borderColor: Colors.bgCardBorder,
  },
  stepText: { fontSize: Fs[13], color: Colors.textSub, fontWeight: W.medium },

  fwdBtn: {
    width: 56, height: 56, borderRadius: R.full,
    backgroundColor: Colors.bgCard, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: Colors.bgCardBorder,
  },
  fwdBtnText: { fontSize: Fs[14], color: Colors.white, letterSpacing: 2 },
});