/** Rend un niveau plus proche d'un vrai marché SANS changer ses règles : historique, mèches, départ près de l'action. */
import { SESSION } from '../constants';
import type { ScenarioConfig } from '../types';
import { entryStatus } from './rules';
import { hashString, mulberry32 } from './rng';
import { compile, type Candle, type Runtime } from './scenario';

function roughen(id: string, cfg: ScenarioConfig, amp: number): ScenarioConfig {
  const rnd = mulberry32(hashString(`${id}:real`));
  const candles = cfg.candles.map((c) => ({ ...c, path: [...c.path] }));
  const plain = candles.map((c) => !c.touch && !c.pattern && c.path.length === 2);
  for (let i = 0; i < candles.length - 1; i++) {
    const d = (rnd() - 0.5) * 2.4 * amp;
    if (plain[i] && plain[i + 1]) candles[i].path[1] = candles[i + 1].path[0] = candles[i].path[1] + d;
  }
  candles.forEach((c, i) => {
    const up = rnd() * 1.6 * amp;
    const down = rnd() * 1.6 * amp;
    if (!plain[i]) return;
    const [o, e] = c.path;
    const hi = Math.max(o, e) + up;
    const lo = Math.min(o, e) - down;
    c.path = e >= o ? [o, lo, hi, e] : [o, hi, lo, e];
  });
  return { ...cfg, candles };
}

/** Tout ce qui compte pour les règles : signaux, contacts avec les zones, verdict à l'ouverture et à la clôture. */
export function ruleSignature(rt: Runtime): string {
  return JSON.stringify([
    rt.signals,
    rt.candles.map((c, i) => [
      (rt.cfg.zones ?? []).map((z) => c.low <= z.high + SESSION.ZONE_TOL && c.high >= z.low - SESSION.ZONE_TOL),
      ...[c.open, c.close].flatMap((price) => (['buy', 'sell'] as const).map((type) => entryStatus(rt, { type, price, closed: i }).reason)),
    ]),
  ]);
}

/** Première bougie pendant laquelle une entrée conforme est possible. */
export function firstEntry(rt: Runtime): number {
  for (let i = rt.lead; i < rt.n; i++) {
    if (rt.ticks[i].some((price) => (['buy', 'sell'] as const).some((type) => entryStatus(rt, { type, price, closed: i }).compliant))) return i;
  }
  return rt.lead;
}

/** Bougies purement décoratives avant le scénario : elles ne touchent ni les zones ni les règles. */
function prelude(id: string, rt: Runtime, count: number): Candle[] {
  const rnd = mulberry32(hashString(`${id}:prelude`));
  const zones = rt.cfg.zones ?? [];
  const lo = Math.max(rt.priceMin + 1.2, ...zones.filter((z) => z.direction === 'buy').map((z) => z.high + 1));
  const hi = Math.min(rt.priceMax - 1.2, ...zones.filter((z) => z.direction === 'sell').map((z) => z.low - 1));
  const clamp = (v: number) => Math.min(hi, Math.max(lo, v));
  const out: Candle[] = [];
  let close = rt.candles[0].open;
  for (let i = 0; i < count; i++) {
    const open = clamp(close + (rnd() - 0.5) * 6);
    const high = Math.max(Math.min(hi, Math.max(open, close) + rnd() * 2), open, close);
    const low = Math.min(Math.max(lo, Math.min(open, close) - rnd() * 2), open, close);
    out.unshift({ open, close, high, low, touch: false, pattern: false });
    close = open;
  }
  return out;
}

export function realRuntime(id: string, source: ScenarioConfig): Runtime {
  const base = compile(id, source);
  const signature = ruleSignature(base);
  let rt = base;
  for (const amp of [1, 0.6, 0.35, 0.15]) {
    const next = compile(id, roughen(id, source, amp));
    if (ruleSignature(next) === signature) { rt = next; break; }
  }
  const startAt = Math.max(rt.lead, firstEntry(rt) - 2);
  return { ...rt, lead: startAt, prelude: prelude(id, rt, 24) };
}
