import test from 'node:test';
import assert from 'node:assert/strict';
import { HI, LO, mystery, settle } from '../src/core/engine/mystery';

test('la position du prix correspond toujours à la réponse', () => {
  for (let s = 1; s < 500; s++) {
    const m = mystery(s);
    const p = (m.bars[m.decision][3] - LO) / (HI - LO);
    assert.ok(m.answer === 'buy' ? p < 0.1 : m.answer === 'sell' ? p > 0.9 : p > 0.4 && p < 0.6, `graine ${s}`);
    assert.ok(m.bars.every(([o, h, l, c]) => h >= Math.max(o, c) - 0.5 && l <= Math.min(o, c) + 0.5), `bougie ${s}`);
    assert.ok(settle(m, 'buy', 20).gain >= -100);
  }
});
