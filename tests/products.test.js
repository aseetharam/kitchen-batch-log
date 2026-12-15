/* Tests for the barcode and label functions in pwa/index.html.
 * Run from the repo root: node tests/products.test.js  (no dependencies) */
'use strict';
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.join(__dirname, '..', 'pwa/index.html'), 'utf8');
const start = html.indexOf('/* ---------- products (pure');
const end = html.indexOf('/* ---------- end products ---------- */');
assert(start > 0 && end > start, 'products block markers not found in index.html');
const { normalizeBarcode, findStapleByBarcode, labelToPer100g, labelSanity } =
  new Function(html.slice(start, end) + '\nreturn { normalizeBarcode, findStapleByBarcode, labelToPer100g, labelSanity };')();

const r1 = x => Math.round(x * 10) / 10;
let n = 0;
function test(name, fn) { fn(); n++; console.log('ok ' + n + ' - ' + name); }

test('normalizeBarcode: 12-digit UPC-A and its 13-digit EAN form match', () => {
  assert.strictEqual(normalizeBarcode('012345678905'), normalizeBarcode('0012345678905'));
  assert.strictEqual(normalizeBarcode('012345678905'), '0012345678905');
});

test('normalizeBarcode: leading zeros preserved, result is a string', () => {
  const c = normalizeBarcode('0049000028911');
  assert.strictEqual(typeof c, 'string');
  assert.strictEqual(c, '0049000028911');
  assert.strictEqual(normalizeBarcode('00490000'), '0000000490000');
});

test('normalizeBarcode: spaces and dashes stripped', () => {
  assert.strictEqual(normalizeBarcode(' 0 12345-67890 5 '), '0012345678905');
  assert.strictEqual(normalizeBarcode('5-449000-000996'), '5449000000996');
});

test('normalizeBarcode: shorter than 8 digits rejected', () => {
  assert.strictEqual(normalizeBarcode('1234567'), null);
  assert.strictEqual(normalizeBarcode('12-34 56a7'), null);
  assert.strictEqual(normalizeBarcode(''), null);
  assert.strictEqual(normalizeBarcode(null), null);
  assert.strictEqual(normalizeBarcode('12345670'), '0000012345670');
});

test('findStapleByBarcode: comma-separated cell, array, UPC/EAN equivalence', () => {
  const staples = [
    { name: 'Olive oil', barcodes: ['5449000000996'] },
    { name: 'Black beans (canned)', barcode: '0041331024419, 012345678905' },
    { name: 'Salt' }
  ];
  assert.strictEqual(findStapleByBarcode(staples, '0012345678905').name, 'Black beans (canned)');
  assert.strictEqual(findStapleByBarcode(staples, '041331024419').name, 'Black beans (canned)');
  assert.strictEqual(findStapleByBarcode(staples, '5449000000996').name, 'Olive oil');
  assert.strictEqual(findStapleByBarcode(staples, '9999999999999'), null);
  assert.strictEqual(findStapleByBarcode(staples, '123'), null);
});

test('labelToPer100g: 30 g serving label', () => {
  const p = labelToPer100g({ basis: 'serving', serving_g: 30, kcal: 110, protein: 3, carbs: 22, fat: 1, sodium_mg: 5 });
  assert.strictEqual(r1(p.kcal), 366.7);
  assert.strictEqual(r1(p.protein), 10);
  assert.strictEqual(r1(p.carbs), 73.3);
  assert.strictEqual(r1(p.fat), 3.3);
  assert.strictEqual(r1(p.sodium_mg), 16.7);
});

test('labelToPer100g: per 100 g passes through, strings and missing fields', () => {
  const p = labelToPer100g({ basis: '100g', kcal: '539', protein: '6,3', carbs: 57.5, fat: '', sodium_mg: null });
  assert.deepStrictEqual(p, { kcal: 539, protein: 6.3, carbs: 57.5, fat: null, sodium_mg: null });
  const q = labelToPer100g({ basis: 'serving', serving_g: 50, kcal: 0 });
  assert.strictEqual(q.kcal, 0);
  assert.strictEqual(q.protein, null);
});

test('labelToPer100g: serving_g missing or <= 0 rejected', () => {
  assert.strictEqual(labelToPer100g({ basis: 'serving', serving_g: 0, kcal: 110 }), null);
  assert.strictEqual(labelToPer100g({ basis: 'serving', serving_g: -5, kcal: 110 }), null);
  assert.strictEqual(labelToPer100g({ basis: 'serving', serving_g: '', kcal: 110 }), null);
});

test('labelSanity: fires on 300 kcal with 5 g protein, 10 g carbs, 2 g fat', () => {
  assert.notStrictEqual(labelSanity({ kcal: 300, protein: 5, carbs: 10, fat: 2 }), '');
});

test('labelSanity: quiet on the 30 g example, low kcal and incomplete values', () => {
  assert.strictEqual(labelSanity({ kcal: 110, protein: 3, carbs: 22, fat: 1 }), '');
  assert.strictEqual(labelSanity(labelToPer100g({ basis: 'serving', serving_g: 30, kcal: 110, protein: 3, carbs: 22, fat: 1 })), '');
  assert.strictEqual(labelSanity({ kcal: 15, protein: 0, carbs: 0, fat: 0 }), '');
  assert.strictEqual(labelSanity({ kcal: 300, protein: 5, carbs: null, fat: 2 }), '');
});

console.log('all ' + n + ' tests passed');
