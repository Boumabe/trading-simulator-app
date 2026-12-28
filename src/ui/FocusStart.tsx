import React, { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useI18n } from '../core/i18n';
import { step } from '../core/services/steps';
import { Screen } from './Screen';

const TX = {
  fr: { hi: 'Une seule chose à faire', a: '3 essais guidés', b: 'Ton premier niveau', goA: 'Faire mes essais', goB: 'Jouer le niveau 1', after: 'Le reste s’ouvre après ta première victoire.' },
  en: { hi: 'Just one thing to do', a: '3 guided tries', b: 'Your first level', goA: 'Start my tries', goB: 'Play level 1', after: 'The rest opens after your first win.' },
  es: { hi: 'Solo una cosa que hacer', a: '3 intentos guiados', b: 'Tu primer nivel', goA: 'Hacer mis intentos', goB: 'Jugar el nivel 1', after: 'Lo demás se abre tras tu primera victoria.' },
};

export function FocusStart() {
  const { lang } = useI18n();
  const tx = TX[lang];
  const router = useRouter();
  const [guidedDone, setGuidedDone] = useState<boolean | null>(null);

  useFocusEffect(useCallback(() => {
    void AsyncStorage.getItem('simtra_mystery').then((raw) => {
      try { setGuidedDone((JSON.parse(raw ?? '{}').n ?? 0) >= 3); } catch { setGuidedDone(false); }
    }).catch(() => setGuidedDone(false));
  }, []));

  if (guidedDone === null) return <Screen>{null}</Screen>;
  const go = () => {
    void step(guidedDone ? 'level1_start' : 'guided_start');
    router.push((guidedDone ? '/play/1' : '/mystery') as never);
  };
  return (
    <Screen>
      <View style={styles.root}>
        <Text style={styles.title}>{tx.hi}</Text>
        {[tx.a, tx.b].map((label, i) => {
          const done = i === 0 && guidedDone;
          const now = i === (guidedDone ? 1 : 0);
          return (
            <View key={label} style={[styles.row, now && styles.now]}>
              <Text style={styles.num}>{done ? '✅' : i + 1}</Text>
              <Text style={styles.label}>{label}</Text>
            </View>
          );
        })}
        <Pressable accessibilityRole="button" style={styles.btn} onPress={go}>
          <Text style={styles.btnText}>{guidedDone ? tx.goB : tx.goA}</Text>
        </Pressable>
        <Text style={styles.after}>🔒 {tx.after}</Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, padding: 24, gap: 16, justifyContent: 'center' },
  title: { color: '#F1EFFA', fontSize: 30, fontWeight: '800', textAlign: 'center', marginBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 18, borderRadius: 16, borderWidth: 2, borderColor: '#1C2250', opacity: 0.55 },
  now: { borderColor: '#C6F135', opacity: 1 },
  num: { color: '#C6F135', fontSize: 22, fontWeight: '800' },
  label: { color: '#F1EFFA', fontSize: 19, fontWeight: '700' },
  btn: { backgroundColor: '#C6F135', borderRadius: 16, padding: 20, alignItems: 'center', marginTop: 12 },
  btnText: { color: '#0A0B16', fontSize: 20, fontWeight: '800' },
  after: { color: '#8A8FB0', fontSize: 14, textAlign: 'center' },
});
