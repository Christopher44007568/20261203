import { test } from 'node:test';
import assert from 'node:assert/strict';
import { INVALID, effectiveRange, normalizeSelection, parseBound, } from '../src/model.js';
import { createScale } from '../src/scale.js';
import { parseSelectionParam, serializeSelections } from '../src/url.js';
const domain = { min: 0, max: 100 };
test('parseBound: empty is null, "0" is real zero, garbage is INVALID', () => {
    assert.equal(parseBound(''), null);
    assert.equal(parseBound('   '), null);
    assert.equal(parseBound('0'), 0);
    assert.equal(parseBound(' 3.5 '), 3.5);
    assert.equal(parseBound('-2'), -2);
    assert.equal(parseBound('abc'), INVALID);
    assert.equal(parseBound('1..2'), INVALID);
});
test('normalizeSelection clamps to domain', () => {
    assert.deepEqual(normalizeSelection({ lo: -5, hi: 250 }, domain), { lo: 0, hi: 100 });
});
test('normalizeSelection recovers inverted ranges by swapping', () => {
    assert.deepEqual(normalizeSelection({ lo: 80, hi: 20 }, domain), { lo: 20, hi: 80 });
});
test('normalizeSelection snaps integers but keeps decimals', () => {
    assert.deepEqual(normalizeSelection({ lo: 1.6, hi: 9.4 }, domain, { integer: true }), {
        lo: 2,
        hi: 9,
    });
    assert.deepEqual(normalizeSelection({ lo: 1.6, hi: 9.4 }, domain), { lo: 1.6, hi: 9.4 });
});
test('cleared side is null and real zero is preserved end-to-end', () => {
    const wide = { min: -50, max: 100 };
    const sel = normalizeSelection({ lo: 0, hi: null }, wide);
    assert.deepEqual(sel, { lo: 0, hi: null });
    assert.deepEqual(effectiveRange(sel, wide), { lo: 0, hi: 100 });
    // A cleared side falls back to the domain bound, never to 0.
    assert.deepEqual(effectiveRange({ lo: null, hi: null }, wide), { lo: -50, hi: 100 });
});
test('linear scale round-trips positions', () => {
    const s = createScale('linear', 10, 20);
    assert.equal(s.toPos(15), 0.5);
    assert.equal(s.fromPos(0.25), 12.5);
    assert.equal(s.toPos(999), 1);
});
test('log scale round-trips and guards non-positive domains', () => {
    const s = createScale('log', 1, 1000);
    assert.ok(Math.abs(s.toPos(10) - 1 / 3) < 1e-9);
    assert.ok(Math.abs(s.fromPos(s.toPos(42)) - 42) < 1e-9);
    const guarded = createScale('log', 0, 100);
    assert.equal(guarded.toPos(0), 0);
    assert.ok(guarded.fromPos(0) > 0);
});
test('drag-equivalent positions normalize to the same interval as input', () => {
    const s = createScale('linear', 0, 100);
    const viaDrag = normalizeSelection({ lo: s.fromPos(0.2), hi: s.fromPos(0.6) }, domain, { integer: true });
    const viaInput = normalizeSelection({ lo: 20, hi: 60 }, domain, { integer: true });
    assert.deepEqual(viaDrag, viaInput);
});
test('URL param round-trips selections including zero and open sides', () => {
    const map = new Map([
        ['price', { lo: 0, hi: 42.5 }],
        ['stock', { lo: null, hi: 30 }],
        ['rating', { lo: null, hi: null }],
    ]);
    const query = serializeSelections(map);
    const params = new URLSearchParams(query);
    assert.equal(params.get('price'), '0..42.5');
    assert.equal(params.get('stock'), '..30');
    assert.equal(params.has('rating'), false);
    assert.deepEqual(parseSelectionParam('0..42.5'), { lo: 0, hi: 42.5 });
    assert.deepEqual(parseSelectionParam('..30'), { lo: null, hi: 30 });
    assert.deepEqual(parseSelectionParam('5..'), { lo: 5, hi: null });
});
test('URL restore recovers garbage and inverted ranges like any input', () => {
    assert.deepEqual(parseSelectionParam('abc..10'), { lo: null, hi: 10 });
    const restored = parseSelectionParam('90..10');
    assert.deepEqual(normalizeSelection(restored, domain), { lo: 10, hi: 90 });
});
