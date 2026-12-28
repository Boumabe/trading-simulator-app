import test from 'node:test';
import assert from 'node:assert/strict';
import { SCENARIOS } from '../src/core/data/scenarios';
import { compile } from '../src/core/engine/scenario';
import { firstEntry, realRuntime, ruleSignature } from '../src/core/engine/realism';

test('le réalisme ne change aucune règle de niveau', () => {
  for (const [id, cfg] of Object.entries(SCENARIOS)) {
    const rt = realRuntime(id, cfg);
    assert.equal(ruleSignature(rt), ruleSignature(compile(id, cfg)), id);
    assert.ok(rt.lead <= firstEntry(compile(id, cfg)) || rt.lead === compile(id, cfg).lead, id);
  }
});
