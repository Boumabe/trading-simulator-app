/** Marché caché : graphiques SIMULÉS. La bonne décision dépend de la position du prix, jamais de la suite. */
import { mulberry32 } from './rng';

export type Choice = 'buy' | 'wait' | 'sell';
export type Bar = [open: number, high: number, low: number, close: number];
export const PROFILES = [
  { id: 'stock', vol: 1 }, { id: 'index', vol: 0.6 }, { id: 'fx', vol: 0.4 }, { id: 'crypto', vol: 2 },
] as const;
export const HISTORY = 60;
export const LIVE = 6;
export const LO = 90;
export const HI = 110;

export interface Mystery { profile: (typeof PROFILES)[number]['id']; answer: Choice; bars: Bar[]; decision: number }

export function mystery(seed: number, forced?: Choice): Mystery {
  const rnd = mulberry32(seed);
  const profile = PROFILES[Math.floor(rnd() * PROFILES.length)];
  const answer = forced ?? (['buy', 'wait', 'sell'] as const)[Math.floor(rnd() * 3)];
  const end = answer === 'buy' ? LO + 1 : answer === 'sell' ? HI - 1 : 100 + (rnd() - 0.5) * 2;
  const up = rnd() < 0.5;
  const anchors: [number, number][] = [[0, 100], [12, up ? HI - 1 : LO + 1], [27, up ? LO + 1 : HI - 1], [42, up ? HI - 2 : LO + 2], [HISTORY - 1, end]];
  const bars: Bar[] = [];
  const push = (close: number, noise: number) => {
    const open = bars.length ? bars[bars.length - 1][3] : 100;
    const wick = () => rnd() * noise;
    bars.push([open, Math.max(open, close) + wick(), Math.min(open, close) - wick(), close]);
  };
  const inside = (v: number) => Math.min(HI - 0.3, Math.max(LO + 0.3, v));
  let swing = 0;
  for (let i = 0; i < HISTORY; i++) {
    const k = anchors.findIndex((a) => a[0] >= i);
    const [b, pb] = anchors[k];
    const [a, pa] = anchors[Math.max(0, k - 1)];
    const path = b === a ? pb : pa + ((pb - pa) * (i - a)) / (b - a);
    // Bruit à mémoire : replis et accélérations, qui s'efface avant la décision.
    swing = swing * 0.65 + (rnd() - 0.5) * 6 * Math.min(1.4, profile.vol + 0.3);
    const fade = Math.min(1, (HISTORY - 1 - i) / 6);
    push(i === HISTORY - 1 ? end : inside(path + swing * fade), (0.2 + rnd() * 1.4) * Math.min(1.5, profile.vol + 0.4));
  }
  // La mèche reste dans la zone : le graphique ne montre pas de cassure avant la décision.
  for (const c of bars) { c[1] = Math.min(c[1], HI + 0.4); c[2] = Math.max(c[2], LO - 0.4); }
  const lean = answer === 'buy' ? 1 : answer === 'sell' ? -1 : 0;
  const drift = (rnd() < 0.65 ? lean : -lean) * 0.7;
  for (let i = 0; i < 15; i++) push(bars[bars.length - 1][3] + drift + (rnd() - 0.5) * 3 * profile.vol, 1.2 * profile.vol);
  return { profile: profile.id, answer, bars, decision: HISTORY - 1 };
}

/** Résultat virtuel pour une mise de 100 ; -100 = liquidé. */
export function settle(m: Mystery, choice: 'buy' | 'sell', leverage: number): { gain: number; liquidated: boolean } {
  const side = choice === 'buy' ? 1 : -1;
  const entry = m.bars[m.decision][3];
  const after = m.bars.slice(m.decision + 1);
  const liquidated = after.some((c) => side * (c[side > 0 ? 2 : 1] / entry - 1) * leverage <= -1);
  const gain = liquidated ? -100 : Math.max(-100, Math.round(100 * leverage * side * (after[after.length - 1][3] / entry - 1)));
  return { gain, liquidated };
}
