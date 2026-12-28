import React, { useEffect, useRef, useState } from 'react';
import { Animated, Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Svg, { Circle, Line, Rect } from 'react-native-svg';
import { HI, LIVE, LO, mystery, settle, type Choice, type Mystery } from '../core/engine/mystery';
import { useRouter } from 'expo-router';
import { useActions } from '../core/store/game';
import { useI18n } from '../core/i18n';
import { step as markStep } from '../core/services/steps';
import { track } from '../core/services/analytics';
import { Screen } from '../ui/Screen';

const TX = {
  fr: { title: 'Marché caché (simulé)', up: '📈 Ça va monter', no: '✋ Je ne fais rien', down: '📉 Ça va baisser', next: 'Marché suivant', floor: 'Le prix est tout en bas, au plancher (« support »).', ceil: 'Le prix est tout en haut, au plafond (« résistance »).', mid: 'Le prix est au milieu : le plus malin est de ne rien faire.', tap: 'Touche le bouton entouré.', go: 'Décide ! 10 secondes.', wait: 'Le marché bouge…', good: '✅ Bonne décision', bad: '❌ Hors règle', lev: 'Levier', lose: 'tu perds ta mise si le prix va contre toi de', liq: '💥 Liquidé', up2: 'NIVEAU SUPÉRIEUR', disc: 'Discipline', ok: 'Continuer', money: 'Argent fictif. 🟩 le prix monte, 🟥 il baisse.', ranks: 'Curieux,Observateur,Patient,Discipliné,Stratège,Trader' },
  en: { title: 'Hidden market (simulated)', up: '📈 Going up', no: '✋ Do nothing', down: '📉 Going down', next: 'Next market', floor: 'Price is at the bottom, on the floor (“support”).', ceil: 'Price is at the top, on the ceiling (“resistance”).', mid: 'Price is in the middle: the smart move is to do nothing.', tap: 'Tap the outlined button.', go: 'Decide! 10 seconds.', wait: 'The market is moving…', good: '✅ Good decision', bad: '❌ Against the rule', lev: 'Leverage', lose: 'you lose your stake if price moves against you by', liq: '💥 Liquidated', up2: 'LEVEL UP', disc: 'Discipline', ok: 'Continue', money: 'Play money. 🟩 price goes up, 🟥 it goes down.', ranks: 'Curious,Observer,Patient,Disciplined,Strategist,Trader' },
  es: { title: 'Mercado oculto (simulado)', up: '📈 Va a subir', no: '✋ No hago nada', down: '📉 Va a bajar', next: 'Siguiente mercado', floor: 'El precio está abajo, en el suelo (“soporte”).', ceil: 'El precio está arriba, en el techo (“resistencia”).', mid: 'El precio está en el medio: lo mejor es no hacer nada.', tap: 'Toca el botón marcado.', go: '¡Decide! 10 segundos.', wait: 'El mercado se mueve…', good: '✅ Buena decisión', bad: '❌ Fuera de la regla', lev: 'Apalancamiento', lose: 'pierdes tu apuesta si el precio va en tu contra un', liq: '💥 Liquidado', up2: 'SUBES DE NIVEL', disc: 'Disciplina', ok: 'Continuar', money: 'Dinero ficticio. 🟩 el precio sube, 🟥 baja.', ranks: 'Curioso,Observador,Paciente,Disciplinado,Estratega,Trader' },
};
const KEY = 'simtra_mystery';
const START = { cap: 1000, xp: 0, n: 0, ok: 0 };
const GUIDE: Choice[] = ['buy', 'sell', 'wait'];

export default function MysteryScreen() {
  const { lang } = useI18n();
  const tx = TX[lang];
  const actions = useActions();
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const [stats, setStats] = useState<typeof START | null>(null);
  const [round, setRound] = useState<{ m: Mystery; shown: number; phase: 'feed' | 'ask' | 'reveal' | 'end'; choice?: Choice; result: string } | null>(null);
  const [lev, setLev] = useState(1);
  const [passport, setPassport] = useState(false);
  const barW = useRef(1);
  /** Le dernier essai guidé : après lui, on ramène le joueur à l'étape suivante. */
  const firstDone = useRef<Mystery | null>(null);
  const pop = useRef(new Animated.Value(0)).current;
  const time = useRef(new Animated.Value(1)).current;

  const next = (n: number) => {
    const m = mystery(Math.floor(Math.random() * 1e9), GUIDE[n]);
    setLev(1);
    setRound({ m, shown: m.decision + 1 - LIVE, phase: 'feed', result: '' });
  };

  useEffect(() => {
    void AsyncStorage.getItem(KEY).catch(() => null).then((raw) => {
      let saved = START;
      try { saved = { ...START, ...JSON.parse(raw ?? '{}') }; } catch { /* sauvegarde illisible : on repart de zéro */ }
      setStats(saved);
      next(saved.n);
    });
  }, []);

  const guided = !!stats && stats.n < GUIDE.length;

  const decide = (choice: Choice | 'late') => {
    if (!stats || !round || round.phase !== 'ask') return;
    const ok = choice === round.m.answer;
    const money = choice === 'buy' || choice === 'sell' ? settle(round.m, choice, lev) : null;
    const s = { cap: Math.max(0, stats.cap + (money?.gain ?? 0)), xp: stats.xp + (ok ? (money && lev > 5 ? 10 : 20) : 0), n: stats.n + (guided && !ok ? 0 : 1), ok: stats.ok + (ok ? 1 : 0) };
    const why = round.m.answer === 'buy' ? tx.floor : round.m.answer === 'sell' ? tx.ceil : tx.mid;
    const gain = money ? `\n${money.liquidated ? tx.liq : `x${lev}`} : ${money.gain >= 0 ? '+' : ''}${money.gain} 💰` : '';
    const up = Math.floor(s.xp / 100) > Math.floor(stats.xp / 100);
    setStats(s);
    if (guided && s.n === GUIDE.length) firstDone.current = round.m;
    void AsyncStorage.setItem(KEY, JSON.stringify(s)).catch(() => {});
    track({ e: 'mystery', ok });
    setRound({ ...round, phase: 'reveal', choice: choice === 'late' ? undefined : choice, result: `${ok ? tx.good : tx.bad}. ${why}${gain}` });
    if (up) setPassport(true);
  };

  useEffect(() => {
    if (!round || round.phase === 'end') return;
    if (round.phase === 'ask') {
      if (guided) return;
      time.setValue(1);
      const anim = Animated.timing(time, { toValue: 0, duration: 10000, useNativeDriver: false });
      anim.start();
      const id = setTimeout(() => decide('late'), 10000);
      return () => { clearTimeout(id); anim.stop(); };
    }
    const id = setTimeout(() => {
      const last = round.phase === 'feed' ? round.m.decision + 1 : round.m.bars.length;
      if (round.shown < last) setRound({ ...round, shown: round.shown + 1 });
      else setRound({ ...round, phase: round.phase === 'feed' ? 'ask' : 'end' });
    }, round.phase === 'feed' ? 450 : 250);
    return () => clearTimeout(id);
  }, [round, lev]);

  useEffect(() => {
    pop.setValue(0);
    if (passport) Animated.spring(pop, { toValue: 1, friction: 5, useNativeDriver: true }).start();
  }, [passport]);

  if (!stats || !round) return <Screen>{null}</Screen>;

  const w = width - 24, h = Math.max(220, Math.min(380, height * 0.4));
  const bars = round.m.bars.slice(0, round.shown);
  const min = Math.min(LO - 2, ...bars.map((b) => b[2])), max = Math.max(HI + 2, ...bars.map((b) => b[1]));
  const y = (p: number) => h - ((p - min) / (max - min)) * h;
  const step = w / round.m.bars.length;
  const rank = Math.min(5, Math.floor(stats.xp / 100));
  const ring = 2 * Math.PI * 60;
  const slide = (x: number) => setLev(Math.round(1 + 19 * Math.min(1, Math.max(0, x / barW.current))));
  const msg = round.phase === 'feed' ? (stats.n ? tx.wait : tx.money) : round.phase === 'ask' ? (guided ? `${{ buy: tx.floor, sell: tx.ceil, wait: tx.mid }[round.m.answer]} ${tx.tap}` : tx.go) : round.phase === 'reveal' ? tx.wait : round.result;

  return (
    <Screen>
      <View style={styles.body}>
        <Pressable onPress={() => setPassport(true)} style={styles.head}>
          <Text style={styles.title} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}>‹ {tx.title}</Text>
          <Text style={styles.text}>🛂 {stats.xp} XP · {stats.cap} 💰</Text>
        </Pressable>
        <Svg width={w} height={h}>
          {[LO, HI].map((p) => <Line key={p} x1={0} x2={w} y1={y(p)} y2={y(p)} stroke="#8D93E6" strokeWidth={2} strokeDasharray="6 4" />)}
          {bars.map(([o, hi, lo, c], i) => {
            const col = c >= o ? '#3FD9A8' : '#F2557A';
            const x = i * step + step / 2;
            return (
              <React.Fragment key={i}>
                <Line x1={x} x2={x} y1={y(hi)} y2={y(lo)} stroke={col} strokeWidth={1} />
                <Rect x={x - step * 0.35} y={y(Math.max(o, c))} width={step * 0.7} height={Math.max(1.5, Math.abs(y(o) - y(c)))} fill={col} />
              </React.Fragment>
            );
          })}
        </Svg>
        <Animated.View style={[styles.timer, { width: time.interpolate({ inputRange: [0, 1], outputRange: [0, w] }), opacity: round.phase === 'ask' && !guided ? 1 : 0 }]} />
        <Text style={[styles.msg, guided && styles.coach]}>{msg}</Text>
        {!guided && round.phase !== 'end' && (
          <View>
            <Text style={styles.small}>{tx.lev} x{lev} : {tx.lose} {Math.round(1000 / lev) / 10} %.</Text>
            <View
              style={styles.slider}
              onLayout={(e) => { barW.current = e.nativeEvent.layout.width; }}
              onStartShouldSetResponder={() => true}
              onResponderGrant={(e) => slide(e.nativeEvent.locationX)}
              onResponderMove={(e) => slide(e.nativeEvent.locationX)}
              onResponderTerminationRequest={() => false}
            >
              <View pointerEvents="none" style={[styles.fill, { width: `${((lev - 1) / 19) * 100}%`, backgroundColor: lev > 10 ? '#F2557A' : lev > 5 ? '#F5C451' : '#3FD9A8' }]} />
            </View>
          </View>
        )}
        {round.phase === 'end' ? (
          <Pressable accessibilityRole="button" style={[styles.btn, { backgroundColor: '#C6F135' }]} onPress={() => { if (stats.n === GUIDE.length && round.m === firstDone.current) { void markStep('guided_done'); actions.markTourSeen(); router.replace('/map'); } else next(stats.n); }}>
            <Text style={styles.btnDark}>{round.m === firstDone.current ? tx.ok : tx.next}</Text>
          </Pressable>
        ) : (
          <View style={styles.row}>
            {([['buy', tx.up, '#3FD9A8'], ['wait', tx.no, '#8A8FB0'], ['sell', tx.down, '#F2557A']] as const).map(([id, label, color]) => (
              <Pressable key={id} accessibilityRole="button" onPress={() => { if (!guided || id === round.m.answer) decide(id); }}
                style={[styles.btn, styles.flex, { backgroundColor: color, opacity: round.phase === 'ask' ? 1 : 0.35 }, guided && round.phase === 'ask' && id === round.m.answer && styles.glow]}>
                <Text style={styles.btnDark}>{label}</Text>
              </Pressable>
            ))}
          </View>
        )}
      </View>
      <Modal transparent visible={passport} onRequestClose={() => setPassport(false)}>
        <View style={styles.shade}>
          <Animated.View style={[styles.card, { transform: [{ scale: pop }] }]}>
            <Text style={styles.text}>{stats.xp % 100 < 20 && rank > 0 ? tx.up2 : '🛂'}</Text>
            <Svg width={150} height={150}>
              <Circle cx={75} cy={75} r={60} stroke="#ffffff22" strokeWidth={10} fill="none" />
              <Circle cx={75} cy={75} r={60} stroke="#F5C451" strokeWidth={10} fill="none" strokeDasharray={`${ring}`} strokeDashoffset={ring * (1 - (stats.xp % 100) / 100)} strokeLinecap="round" />
            </Svg>
            <Text style={styles.rank}>{tx.ranks.split(',')[rank]}</Text>
            <Text style={styles.text}>{tx.disc} : {stats.n ? Math.min(100, Math.round((stats.ok / stats.n) * 100)) : 0} %</Text>
            <Pressable accessibilityRole="button" style={[styles.btn, { backgroundColor: '#F5C451', alignSelf: 'stretch' }]} onPress={() => setPassport(false)}>
              <Text style={styles.btnDark}>{tx.ok}</Text>
            </Pressable>
          </Animated.View>
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1, padding: 12, gap: 10 },
  head: { gap: 4 },
  title: { color: '#F1EFFA', fontSize: 18, fontWeight: '800' },
  text: { color: '#F1EFFA', fontSize: 14 },
  small: { color: '#8A8FB0', fontSize: 13, marginBottom: 6 },
  msg: { color: '#F1EFFA', fontSize: 15, minHeight: 66 },
  coach: { fontSize: 20, lineHeight: 28, fontWeight: '700', padding: 16, borderRadius: 16, borderWidth: 2, borderColor: '#F5C451', backgroundColor: '#1C2250' },
  timer: { height: 5, borderRadius: 3, backgroundColor: '#F5C451' },
  slider: { height: 28, borderRadius: 14, backgroundColor: '#1C2250', overflow: 'hidden' },
  fill: { height: '100%' },
  row: { flexDirection: 'row', gap: 8 },
  flex: { flex: 1 },
  btn: { padding: 14, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: 'transparent' },
  glow: { borderColor: '#F5C451' },
  btnDark: { color: '#0A0B16', fontWeight: '800', textAlign: 'center' },
  shade: { flex: 1, backgroundColor: '#080914EE', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 340, borderRadius: 24, borderWidth: 2, borderColor: '#F5C451', backgroundColor: '#1C2250', alignItems: 'center', padding: 24, gap: 10 },
  rank: { color: '#F5C451', fontSize: 24, fontWeight: '800' },
});
