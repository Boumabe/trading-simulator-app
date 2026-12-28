import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { step } from '../core/services/steps';
import { useI18n } from '../core/i18n';
import { Screen } from '../ui/Screen';

const TX = {
  fr: { next: 'Suivant', go: 'J’ai compris, je commence', t: ['Un prix bouge', 'Vert monte, rouge baisse', 'Un plancher et un plafond', 'Toi, tu décides'], d: ['Comme le prix des bananes au marché : il monte, il descend. Ici, l’argent est fictif.', 'Chaque barre s’appelle une bougie. Elle raconte un petit moment.', 'Le prix est comme une balle : souvent, elle rebondit sur le sol et cogne le plafond.', 'Trois choix, et ne rien faire est un vrai choix.'], c: ['Près du plancher : ça peut monter', 'Au milieu : je ne fais rien', 'Près du plafond : ça peut baisser'] },
  en: { next: 'Next', go: 'Got it, let’s start', t: ['A price moves', 'Green up, red down', 'A floor and a ceiling', 'You decide'], d: ['Like the price of bananas at the market: it goes up, it goes down. Money here is fake.', 'Each bar is called a candle. It tells one short moment.', 'Price is like a ball: it often bounces off the floor and hits the ceiling.', 'Three choices, and doing nothing is a real one.'], c: ['Near the floor: it may go up', 'In the middle: I do nothing', 'Near the ceiling: it may go down'] },
  es: { next: 'Siguiente', go: 'Entendido, empiezo', t: ['Un precio se mueve', 'Verde sube, rojo baja', 'Un suelo y un techo', 'Tú decides'], d: ['Como el precio del plátano en el mercado: sube y baja. Aquí el dinero es ficticio.', 'Cada barra se llama vela. Cuenta un pequeño momento.', 'El precio es como una pelota: a menudo rebota en el suelo y choca con el techo.', 'Tres opciones, y no hacer nada es una de verdad.'], c: ['Cerca del suelo: puede subir', 'En el medio: no hago nada', 'Cerca del techo: puede bajar'] },
};
const HEIGHTS = [70, 100, 85, 140, 120, 175, 150, 210];
const GREEN = '#3FD9A8';
const RED = '#F2557A';

function Art({ page, labels }: { page: number; labels: string[] }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    v.setValue(0);
    const step = (toValue: number) => Animated.timing(v, { toValue, duration: 900, useNativeDriver: false });
    const anim = Animated.loop(Animated.sequence([step(1), step(0)]));
    anim.start();
    return () => anim.stop();
  }, [page, v]);
  const grow = (h: number) => v.interpolate({ inputRange: [0, 1], outputRange: [h * 0.75, h] });

  if (page === 0) return <View style={styles.bars}>{HEIGHTS.map((h, i) => <Animated.View key={i} style={{ width: 26, height: grow(h), borderRadius: 4, backgroundColor: i % 2 ? GREEN : RED }} />)}</View>;
  if (page === 1) return (
    <View style={[styles.bars, { gap: 56 }]}>
      {[GREEN, RED].map((color) => (
        <View key={color} style={{ alignItems: 'center' }}>
          <Animated.View style={{ width: 80, height: grow(200), borderRadius: 8, backgroundColor: color }} />
          <Text style={[styles.arrow, { color }]}>{color === GREEN ? '▲' : '▼'}</Text>
        </View>
      ))}
    </View>
  );
  if (page === 2) return (
    <View style={styles.box}>
      <View style={[styles.line, { top: 0 }]} />
      <Animated.View style={[styles.ball, { transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [10, 184] }) }] }]} />
      <View style={[styles.line, { bottom: 0 }]} />
    </View>
  );
  return (
    <View style={{ alignSelf: 'stretch', gap: 12 }}>
      {['📈', '✋', '📉'].map((icon, i) => (
        <View key={icon} style={[styles.choice, { borderColor: [GREEN, '#8A8FB0', RED][i] }]}>
          <Text style={{ fontSize: 36 }}>{icon}</Text>
          <Text style={styles.choiceText}>{labels[i]}</Text>
        </View>
      ))}
    </View>
  );
}

export default function TutorialScreen() {
  const { lang } = useI18n();
  const tx = TX[lang];
  const router = useRouter();
  const [page, setPage] = useState(0);
  return (
    <Screen>
      <View style={styles.root}>
        <View style={styles.dots}>{tx.t.map((title, i) => <View key={title} style={[styles.dot, i <= page && styles.dotOn]} />)}</View>
        <Text style={styles.title}>{tx.t[page]}</Text>
        <View style={styles.art}><Art page={page} labels={tx.c} /></View>
        <Text style={styles.text}>{tx.d[page]}</Text>
        <Pressable accessibilityRole="button" style={styles.btn} onPress={() => (page < 3 ? setPage(page + 1) : (void step('tuto_done'), router.replace('/onboarding')))}>
          <Text style={styles.btnText}>{page < 3 ? tx.next : tx.go}</Text>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, padding: 24, gap: 16 },
  dots: { flexDirection: 'row', gap: 8 },
  dot: { flex: 1, height: 6, borderRadius: 3, backgroundColor: '#1C2250' },
  dotOn: { backgroundColor: '#C6F135' },
  title: { color: '#F1EFFA', fontSize: 32, fontWeight: '800', textAlign: 'center' },
  art: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  text: { color: '#F1EFFA', fontSize: 20, lineHeight: 28, textAlign: 'center' },
  btn: { backgroundColor: '#C6F135', borderRadius: 16, padding: 18, alignItems: 'center' },
  btnText: { color: '#0A0B16', fontSize: 18, fontWeight: '800' },
  bars: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 10 },
  arrow: { fontSize: 48 },
  box: { width: 260, height: 240 },
  line: { position: 'absolute', left: 0, right: 0, height: 10, borderRadius: 5, backgroundColor: '#8D93E6' },
  ball: { width: 46, height: 46, borderRadius: 23, alignSelf: 'center', backgroundColor: '#F5C451' },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 14, borderWidth: 3, borderRadius: 16, padding: 14 },
  choiceText: { color: '#F1EFFA', fontSize: 18, fontWeight: '700', flex: 1 },
});
