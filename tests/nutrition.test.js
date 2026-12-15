/* Tests for computeNutrition in pwa/index.html using SEED_NUTRITION from apps-script/Code.gs.
 * Run from the repo root: node tests/nutrition.test.js  (no dependencies) */
'use strict';
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'pwa/index.html'), 'utf8');
const start = html.indexOf('/* ---------- nutrition (pure');
const end = html.indexOf('/* ---------- end nutrition ---------- */');
assert(start > 0 && end > start, 'nutrition block markers not found in index.html');
const { computeNutrition, portionOf, lastBatchNutrition } = new Function(html.slice(start, end) + '\nreturn { computeNutrition, portionOf, lastBatchNutrition };')();

const gs = fs.readFileSync(path.join(root, 'apps-script/Code.gs'), 'utf8');
const SEED = new Function(gs + '\nreturn SEED_NUTRITION;')();
const v = x => (x === '' ? null : x);
const staples = Object.keys(SEED).map(name => {
  const s = SEED[name];
  return { name, kcal: v(s[0]), protein: v(s[1]), carbs: v(s[2]), fat: v(s[3]), g_per_tbsp: v(s[4]), g_per_count: v(s[5]) };
});

const r1 = x => Math.round(x * 10) / 10;
const r3 = x => Math.round(x * 1000) / 1000;
let n = 0;
function test(name, fn) { fn(); n++; console.log('ok ' + n + ' - ' + name); }

test('reference batch: toor dal, olive oil, tomato, salt, 800 g cooked', () => {
  const rows = [
    { name: 'Toor dal', amount: 100, unit: 'g' },
    { name: 'Olive oil', amount: 1, unit: 'Tbsp' },
    { name: 'Tomato', amount: 200, unit: 'g' },
    { name: 'Salt', amount: 5, unit: 'g' }
  ];
  const res = computeNutrition(rows, staples, 800);
  assert.strictEqual(r1(res.kcal), 498.3);
  assert.strictEqual(r1(res.items[1].kcal), 119.3);
  assert.strictEqual(res.items[3].kcal, 0);
  assert.strictEqual(r1(res.protein), 23.5);
  assert.strictEqual(r1(res.carbs), 70.6);
  assert.strictEqual(r1(res.fat), 15.4);
  assert.strictEqual(r3(res.kcal_per_g), 0.623);
  assert.strictEqual(r1(portionOf(res, 300).kcal), 186.9);
  assert.strictEqual(r1(res.per100.kcal), 62.3);
  assert.deepStrictEqual(res.missing, []);
});

test('string amounts with decimal comma (draft rows) and case-insensitive names', () => {
  const res = computeNutrition([{ name: 'toor DAL', amount: '50,5', unit: 'g' }], staples, '');
  assert.strictEqual(r1(res.kcal), r1(343 * 0.505));
});

test('tsp and cup conversion', () => {
  const tsp = computeNutrition([{ name: 'Olive oil', amount: 3, unit: 'tsp' }], staples, null);
  assert.strictEqual(r1(tsp.items[0].grams), 13.5);
  assert.strictEqual(r1(tsp.kcal), r1(884 * 0.135));
  const cup = computeNutrition([{ name: 'Milk', amount: 1, unit: 'cup' }], staples, null);
  assert.strictEqual(r1(cup.items[0].grams), r1(15.3 * 16));
  assert.strictEqual(r1(cup.kcal), r1(61 * 15.3 * 16 / 100));
});

test('count unit uses g_per_count', () => {
  const res = computeNutrition([{ name: 'Eggs', amount: 2, unit: 'count' }, { name: 'Cream of corn', amount: 1, unit: 'can' }], staples, 500);
  assert.strictEqual(res.items[0].grams, 100);
  assert.strictEqual(res.items[1].grams, 418);
  assert.strictEqual(r1(res.kcal), r1(143 + 72 * 4.18));
});

test('blank nutrition is listed in missing and excluded from totals', () => {
  const res = computeNutrition([{ name: 'Chipotle sauce', amount: 24, unit: 'g' }, { name: 'Tomato', amount: 100, unit: 'g' }], staples, 200);
  assert.deepStrictEqual(res.missing, ['Chipotle sauce']);
  assert.strictEqual(res.items[0].kcal, null);
  assert.strictEqual(res.kcal, 18);
  assert.strictEqual(res.counted, 1);
});

test('ingredient not in staples at all is missing', () => {
  const res = computeNutrition([{ name: 'Mystery spice', amount: 5, unit: 'g' }], staples, 100);
  assert.deepStrictEqual(res.missing, ['Mystery spice']);
  assert.strictEqual(res.kcal, 0);
});

test('unknown unit, and spoon or count unit without a conversion factor, are missing', () => {
  const res = computeNutrition([
    { name: 'Tomato', amount: 1, unit: 'handful' },
    { name: 'Spinach', amount: 3, unit: 'pack' },
    { name: 'Toor dal', amount: 1, unit: 'Tbsp' }
  ], staples, 300);
  assert.deepStrictEqual(res.missing, ['Tomato', 'Spinach', 'Toor dal']);
  assert.strictEqual(res.kcal, 0);
});

test('removed rows and rows with amount 0 or blank are ignored entirely', () => {
  const res = computeNutrition([
    { name: 'Chipotle sauce', amount: 24, unit: 'g', removed: true },
    { name: 'Mystery spice', amount: 0, unit: 'g' },
    { name: 'Salt', amount: '', unit: 'g' },
    { name: 'Tomato', amount: 100, unit: 'g' }
  ], staples, 100);
  assert.deepStrictEqual(res.missing, []);
  assert.strictEqual(res.items[0].ignored, true);
  assert.strictEqual(res.items[1].ignored, true);
  assert.strictEqual(res.items[2].ignored, true);
  assert.strictEqual(res.kcal, 18);
});

test('missing or non-positive cooked weight: per-gram values null, totals still returned', () => {
  [null, '', 0, -5, undefined].forEach(c => {
    const res = computeNutrition([{ name: 'Toor dal', amount: 100, unit: 'g' }], staples, c);
    assert.strictEqual(res.kcal_per_g, null);
    assert.strictEqual(res.per100, null);
    assert.strictEqual(res.kcal, 343);
    assert.strictEqual(r1(res.protein), 21.7);
    assert.strictEqual(portionOf(res, 300), null);
  });
});

const refLines = [
  { name: 'Toor dal', amount: 100, unit: 'g' },
  { name: 'Olive oil', amount: 1, unit: 'Tbsp' },
  { name: 'Tomato', amount: 200, unit: 'g' },
  { name: 'Salt', amount: 5, unit: 'g' }
];

test('last batch without stored kcal: calculated from its lines and current staples', () => {
  const lb = { date: '2026-12-01', cooked_g: 800, kcal: null, protein: null, carbs: null, fat: null, missing: [], lines: refLines };
  const res = lastBatchNutrition(lb, staples);
  assert.strictEqual(res.calculated, true);
  assert.strictEqual(r1(res.kcal), 498.3);
  assert.strictEqual(r3(res.kcal_per_g), 0.623);
  assert.strictEqual(r1(portionOf(res, 300).kcal), 186.9);
  assert.deepStrictEqual(res.missing, []);
});

test('last batch with stored kcal: stored values used unchanged, lines ignored', () => {
  const lb = { date: '2026-12-01', cooked_g: 1000, kcal: 700, protein: 30, carbs: 90, fat: 20, missing: ['Chipotle sauce'], lines: refLines };
  const res = lastBatchNutrition(lb, staples);
  assert.strictEqual(res.calculated, false);
  assert.strictEqual(res.kcal, 700);
  assert.strictEqual(res.protein, 30);
  assert.strictEqual(res.carbs, 90);
  assert.strictEqual(res.fat, 20);
  assert.strictEqual(res.kcal_per_g, 0.7);
  assert.strictEqual(res.per100.kcal, 70);
  assert.deepStrictEqual(res.missing, ['Chipotle sauce']);
});

test('last batch with stored kcal 0 is still stored (0 is a value)', () => {
  const res = lastBatchNutrition({ cooked_g: 500, kcal: 0, protein: 0, carbs: 0, fat: 0, missing: [], lines: refLines }, staples);
  assert.strictEqual(res.calculated, false);
  assert.strictEqual(res.kcal, 0);
});

test('last batch fallback without cooked weight: totals only', () => {
  const res = lastBatchNutrition({ cooked_g: null, kcal: null, lines: refLines }, staples);
  assert.strictEqual(r1(res.kcal), 498.3);
  assert.strictEqual(res.kcal_per_g, null);
  assert.strictEqual(res.per100, null);
});

test('last batch with neither stored kcal nor lines, or no last batch: null', () => {
  assert.strictEqual(lastBatchNutrition({ cooked_g: 800, kcal: null, lines: [] }, staples), null);
  assert.strictEqual(lastBatchNutrition({ cooked_g: 800, kcal: null }, staples), null);
  assert.strictEqual(lastBatchNutrition(null, staples), null);
});

console.log('all ' + n + ' tests passed');
