/**
 * Kitchen Batch Log - Google Apps Script backend (v1.4.0)
 * Bound to a Google Sheet. Run setup() once, then deploy as a web app
 * (Execute as: Me, Who has access: Anyone). See README.md.
 */
const VERSION = '1.4.0';
const USERS = ['Arun', 'Haninder'];

// Nutrition columns, appended to the right of Staples and of Batches (after the entered_* columns).
const STAPLE_NUTRITION = ['kcal_per_100g', 'protein_per_100g', 'carbs_per_100g', 'fat_per_100g', 'g_per_tbsp', 'g_per_count', 'nutrition_source'];
const BATCH_NUTRITION = ['total_kcal', 'protein_g', 'carbs_g', 'fat_g', 'kcal_per_g', 'nutrition_missing'];
// Product columns (1.4.0), appended to the right of the Staples nutrition columns. barcode is plain text.
const STAPLE_PRODUCT = ['sodium_mg_per_100g', 'barcode', 'brand', 'serving_g'];

const HEADERS = {
  Dishes: ['dish', 'ingredient', 'amount', 'unit'],
  Staples: ['ingredient', 'cronometer_name', 'unit'].concat(STAPLE_NUTRITION).concat(STAPLE_PRODUCT),
  Pots: ['pot', 'tare_g'],
  Batches: ['batch_id', 'date', 'dish', 'recipe_name', 'cook', 'pot', 'tare_g', 'gross_g', 'cooked_g', 'notes', 'saved_at'],
  BatchItems: ['batch_id', 'date', 'dish', 'ingredient', 'cronometer_name', 'amount', 'unit', 'prev_amount', 'change'],
  Config: ['key', 'value']
};

// Seed data taken from the 2023 calorie-counter workbook (last recorded weights).
const SEED_DISHES = {
  'Dosa batter': [['White rice (uncooked)', 1195, 'g'], ['Poha thin', 70, 'g'], ['Urad dal', 204, 'g'], ['Salt', 0, 'g']],
  'Idli batter': [['Idli rava', 281, 'g'], ['Urad dal', 400, 'g'], ['Salt', 0, 'g']],
  'Rava idli': [['Sooji', 325, 'g'], ['Urad dal', 15, 'g'], ['Chana dal', 20, 'g'], ['Vegetable oil', 0.5, 'Tbsp'], ['Yogurt', 250, 'g'], ['Cashew nuts', 20, 'g'], ['Eno or baking soda', 0, 'g'], ['Salt', 0, 'g']],
  'Sambar': [['Toor dal', 300, 'g'], ['Olive oil', 1, 'tsp'], ['Tomato', 160, 'g'], ['Carrot', 28, 'g'], ['Potato', 159, 'g'], ['Tamarind', 17.6, 'g'], ['Green beans', 30, 'g'], ['Onions', 98, 'g'], ['Garlic', 14.8, 'g'], ['Sambar powder', 0, 'g'], ['Salt', 0, 'g']],
  'Coconut chutney': [['Coconut (grated)', 109.3, 'g'], ['Chana dal roasted', 20, 'g'], ['Garlic', 11.4, 'g'], ['Tamarind', 3, 'g'], ['Green chilli', 15.3, 'g'], ['Curry leaf', 3.6, 'g'], ['Salt', 0, 'g']],
  'Yellow dal': [['Masoor dal', 74, 'g'], ['Mung dal', 87, 'g'], ['Olive oil', 0.5, 'Tbsp'], ['Tomato', 188, 'g'], ['Onions', 99, 'g'], ['Garlic', 13, 'g'], ['Salt', 0, 'g']],
  'Masoor dal': [['Masoor dal', 200, 'g'], ['Mustard seeds', 1, 'Tbsp'], ['Olive oil', 0.4, 'Tbsp'], ['Garam masala', 1, 'Tbsp'], ['Turmeric powder', 1, 'tsp'], ['Tomato', 411, 'g'], ['Garlic', 21, 'g'], ['Salt', 0, 'g']],
  'Chole (desi chickpea)': [['Desi chickpea (dry)', 250, 'g'], ['Vegetable oil', 1, 'Tbsp'], ['Tomato', 354, 'g'], ['Onions', 118, 'g'], ['Ginger', 5, 'g'], ['Garlic', 9, 'g'], ['Chole masala', 0, 'g'], ['Salt', 0, 'g']],
  'Chole (garbanzo)': [['Garbanzo beans (dry)', 464, 'g'], ['Vegetable oil', 1, 'Tbsp'], ['Tomato', 454, 'g'], ['Onions', 273, 'g'], ['Ginger', 6, 'g'], ['Garlic', 11, 'g'], ['Chole masala', 0, 'g'], ['Salt', 0, 'g']],
  'Rajma': [['Kidney beans (dry)', 223, 'g'], ['Olive oil', 0.5, 'Tbsp'], ['Garam masala', 1, 'Tbsp'], ['Ginger', 5, 'g'], ['Garlic', 17, 'g'], ['Tomato', 295, 'g'], ['Onions', 169, 'g'], ['Salt', 0, 'g']],
  'Kadhi': [['Besan', 60, 'g'], ['Olive oil', 1, 'Tbsp'], ['Yogurt', 250, 'g'], ['Potato', 153, 'g'], ['Serrano pepper', 18, 'g'], ['Onions', 122, 'g'], ['Salt', 0, 'g']],
  'Aloo gobi': [['Olive oil', 0.5, 'Tbsp'], ['Garam masala', 1, 'Tbsp'], ['Potato', 249, 'g'], ['Cauliflower', 443, 'g'], ['Tomato', 105, 'g'], ['Garlic', 11, 'g'], ['Ginger', 5, 'g'], ['Onions', 212, 'g'], ['Salt', 0, 'g']],
  'Soy chunk sabji': [['Soy chunks', 100, 'g'], ['Olive oil', 1, 'Tbsp'], ['Garam masala', 1, 'Tbsp'], ['Cauliflower', 456, 'g'], ['Onions', 146, 'g'], ['Ginger', 5, 'g'], ['Garlic', 11, 'g'], ['Salt', 0, 'g']],
  'Quinoa with spinach and feta': [['Quinoa', 352, 'g'], ['Olive oil', 1, 'Tbsp'], ['Feta cheese', 224, 'g'], ['Spinach', 566, 'g'], ['Tomato', 392, 'g'], ['Onions', 238, 'g'], ['Garlic', 29, 'g'], ['Salt', 0, 'g']],
  'Corn soup': [['Corn flour', 20, 'g'], ['Cream of corn', 1, 'can'], ['Green beans', 18, 'g'], ['Corn (frozen)', 109, 'g'], ['Green onion', 0, 'g'], ['Cabbage', 88, 'g'], ['Carrot', 58, 'g'], ['Soy sauce', 0, 'g'], ['Salt', 0, 'g']],
  'Pizza': [['Bread flour', 150, 'g'], ['Olive oil', 0.25, 'Tbsp'], ['Sugar', 4, 'g'], ['Salt', 4, 'g'], ['Yeast', 4, 'g'], ['Cheddar cheese', 6, 'g'], ['Mozzarella cheese', 100, 'g'], ['Marinara sauce', 90, 'g']],
  'Banana muffins': [['Coconut oil', 57, 'g'], ['Pancake mix', 253, 'g'], ['Bananas', 367, 'g'], ['Eggs', 1, 'count'], ['Brown sugar', 30, 'g'], ['Milk', 180, 'g'], ['Chocolate chips', 111, 'g'], ['Vanilla extract', 1, 'tsp']],
  'Gajar halwa': [['Cashew nuts', 24, 'g'], ['Sugar', 119, 'g'], ['Ghee', 35, 'g'], ['Milk', 240, 'g'], ['Condensed milk', 45, 'g'], ['Carrot', 731, 'g']],
  'Tikka masala': [['Onions', 104, 'g'], ['Tomato', 408, 'g'], ['Bell pepper', 141, 'g'], ['Paneer', 267, 'g'], ['Ginger', 7, 'g'], ['Garlic', 5, 'g'], ['Heavy cream', 75, 'g'], ['Olive oil', 2, 'tsp'], ['Salt', 0, 'g']],
  'Hummus': [['Chickpeas (boiled)', 447, 'g'], ['Garlic', 15.3, 'g'], ['Olive oil', 1, 'tsp'], ['Lemon juice', 29, 'g'], ['Salt', 0, 'g']],
  'Veg curry': [['Olive oil', 3, 'Tbsp'], ['Onions', 182.9, 'g'], ['Potato', 227, 'g'], ['Carrot', 156, 'g'], ['Eggplant', 341, 'g'], ['All purpose flour', 2, 'Tbsp'], ['Ginger', 6.2, 'g'], ['Vegetable broth', 3, 'cup'], ['Salt', 0, 'g']],
  'Paneer burji': [['Olive oil', 1, 'tsp'], ['Onions', 136, 'g'], ['Paneer', 557, 'g'], ['Green chilli', 2, 'g'], ['Salt', 0, 'g']],
  'Bean soup': [['16 bean mix (dry)', 570, 'g'], ['Onions', 142, 'g'], ['Vegetable broth', 2, 'cup'], ['Chipotle sauce', 24, 'g'], ['Salt', 0, 'g']],
  'Fajita': [['Olive oil', 1, 'tsp'], ['Bell pepper', 442, 'g'], ['Onions', 339, 'g'], ['Salt', 0, 'g']],
  'Spinach filling': [['Olive oil', 1, 'tsp'], ['Onions', 223, 'g'], ['Garlic', 15, 'g'], ['Spinach', 3, 'pack'], ['Salt', 0, 'g']],
  'Black beans': [['Black beans (dry)', 458, 'g'], ['Salt', 0, 'g']]
};

// Labelled pots and their empty weights in grams. Written by setup() on a fresh Pots tab and by replacePots().
const SEED_POTS = [['Blue Pot', 1433], ['Blue Pan', 1094], ['Blue Stir fry', 1013], ['Grey L-Pot', 1526], ['Grey Pan', 1370], ['Grey S-Pot', 1060], ['Grey Stirfry - L', 1196], ['Grey Stirfry - M', 929], ['Small Instapot', 500], ['Large Instapot', 827], ['Dosa Pot', 1336]];

// Extra pantry items from the workbook that are not in a seeded dish (used for autocomplete).
const SEED_STAPLES_EXTRA = ['Brown rice (uncooked)', 'Dosa rice (uncooked)', 'Oats', 'Poha thick', 'Atta (Golden Temple)', 'Coarse sooji', 'Walnuts', 'Pecans', 'Peanuts', 'Methi', 'Whole yellow peas', 'Whole masoor', 'Black beans (canned)', 'Kidney beans (canned)', 'Black gram', 'Kabuli chickpea (dry)', 'Frozen peas', 'Coconut milk', 'Butter', 'Sour cream', 'Honey', 'Parmesan cheese', 'Pav bhaji masala', 'Pea protein isolate', 'Jaggery', 'Baby potatoes', 'Bell pepper', 'Water'];

// Per 100 g: kcal, protein g, carbs g, fat g; then g_per_tbsp, g_per_count, source. '' means unknown; 0 is a real value.
// Written to Staples by setup() and addNutritionColumns(). Matched to ingredient names case-insensitively.
const SEED_NUTRITION = {
  'White rice (uncooked)': [365, 7.1, 80, 0.7, '', '', 'USDA'],
  'Brown rice (uncooked)': [367, 7.5, 76.2, 3.2, '', '', 'USDA'],
  'Dosa rice (uncooked)': [365, 7.1, 80, 0.7, '', '', 'USDA'],
  'Idli rava': [360, 7, 79, 0.6, '', '', 'estimate, check label'],
  'Poha thin': [350, 6.6, 77, 1.2, '', '', 'IFCT'],
  'Poha thick': [350, 6.6, 77, 1.2, '', '', 'IFCT'],
  'Oats': [379, 13.2, 67.7, 6.5, '', '', 'USDA'],
  'Atta (Golden Temple)': [340, 13.2, 72, 2.5, '', '', 'USDA'],
  'Bread flour': [361, 12, 72.5, 1.7, '', '', 'USDA'],
  'All purpose flour': [364, 10.3, 76.3, 1, 7.8, '', 'USDA'],
  'Besan': [387, 22.4, 57.8, 6.7, '', '', 'USDA'],
  'Sooji': [360, 12.7, 72.8, 1.1, '', '', 'USDA'],
  'Coarse sooji': [360, 12.7, 72.8, 1.1, '', '', 'USDA'],
  'Corn flour': [381, 0.3, 91.3, 0.1, 8, '', 'USDA cornstarch'],
  'Quinoa': [368, 14.1, 64.2, 6.1, '', '', 'USDA'],
  'Pancake mix': [349, 9, 72, 3, '', '', 'estimate, check label'],
  'Urad dal': [341, 25.2, 59, 1.6, '', '', 'USDA'],
  'Black gram': [341, 25.2, 59, 1.6, '', '', 'USDA'],
  'Chana dal': [360, 21, 60, 5.5, '', '', 'IFCT'],
  'Chana dal roasted': [369, 22.5, 58, 5.2, '', '', 'IFCT'],
  'Toor dal': [343, 21.7, 62.8, 1.5, '', '', 'USDA'],
  'Masoor dal': [358, 23.9, 63.1, 2.2, '', '', 'USDA'],
  'Whole masoor': [352, 24.6, 63.4, 1.1, '', '', 'USDA'],
  'Mung dal': [347, 23.9, 62.6, 1.2, '', '', 'USDA'],
  'Desi chickpea (dry)': [364, 20.5, 61, 5.5, '', '', 'estimate'],
  'Garbanzo beans (dry)': [378, 20.5, 63, 6, '', '', 'USDA'],
  'Kabuli chickpea (dry)': [378, 20.5, 63, 6, '', '', 'USDA'],
  'Chickpeas (boiled)': [164, 8.9, 27.4, 2.6, '', '', 'USDA'],
  'Kidney beans (dry)': [333, 23.6, 60, 0.8, '', '', 'USDA'],
  'Kidney beans (canned)': [124, 8, 21.5, 1, '', '', 'estimate, check label'],
  'Black beans (dry)': [341, 21.6, 62.4, 1.4, '', '', 'USDA'],
  'Black beans (canned)': [91, 6, 16.6, 0.3, '', '', 'estimate, check label'],
  '16 bean mix (dry)': [340, 22, 61, 1.3, '', '', 'estimate, check label'],
  'Whole yellow peas': [352, 23.8, 63.7, 1.2, '', '', 'USDA'],
  'Soy chunks': [345, 52, 33, 0.5, '', '', 'estimate, check label'],
  'Peanuts': [567, 25.8, 16.1, 49.2, '', '', 'USDA'],
  'Cashew nuts': [553, 18.2, 30.2, 43.9, '', '', 'USDA'],
  'Walnuts': [654, 15.2, 13.7, 65.2, '', '', 'USDA'],
  'Pecans': [691, 9.2, 13.9, 72, '', '', 'USDA'],
  'Methi': [323, 23, 58.4, 6.4, '', '', 'USDA'],
  'Mustard seeds': [508, 26.1, 28.1, 36.2, 10, '', 'USDA'],
  'Olive oil': [884, 0, 0, 100, 13.5, '', 'USDA'],
  'Vegetable oil': [884, 0, 0, 100, 13.6, '', 'USDA'],
  'Coconut oil': [892, 0, 0, 99.1, 13.6, '', 'USDA'],
  'Ghee': [876, 0.3, 0, 99.5, 13, '', 'USDA'],
  'Butter': [717, 0.9, 0.1, 81.1, 14.2, '', 'USDA'],
  'Milk': [61, 3.2, 4.8, 3.3, 15.3, '', 'USDA whole milk'],
  'Yogurt': [61, 3.5, 4.7, 3.3, 15, '', 'USDA plain whole'],
  'Paneer': [270, 18, 3, 21, '', '', 'estimate, homemade from whole milk'],
  'Heavy cream': [340, 2.8, 2.7, 36.1, 15, '', 'USDA'],
  'Sour cream': [198, 2.4, 4.6, 19.4, 14.4, '', 'USDA'],
  'Condensed milk': [321, 7.9, 54.4, 8.7, '', '', 'USDA'],
  'Coconut milk': [197, 2, 2.8, 21.3, 15, '', 'USDA'],
  'Feta cheese': [264, 14.2, 4.1, 21.3, '', '', 'USDA'],
  'Cheddar cheese': [403, 22.9, 3.1, 33.3, '', '', 'USDA'],
  'Mozzarella cheese': [300, 22.2, 2.2, 22.4, '', '', 'USDA'],
  'Parmesan cheese': [392, 35.8, 3.2, 25.8, '', '', 'USDA'],
  'Eggs': [143, 12.6, 0.7, 9.5, '', 50, 'USDA'],
  'Coconut (grated)': [354, 3.3, 15.2, 33.5, '', '', 'USDA'],
  'Sugar': [387, 0, 100, 0, 12.5, '', 'USDA'],
  'Brown sugar': [380, 0.1, 98.1, 0, 13.8, '', 'USDA'],
  'Jaggery': [383, 0.4, 98, 0.1, '', '', 'IFCT'],
  'Honey': [304, 0.3, 82.4, 0, 21, '', 'USDA'],
  'Chocolate chips': [480, 4.2, 63.9, 30, '', '', 'USDA'],
  'Vanilla extract': [288, 0.1, 12.7, 0.1, 13, '', 'USDA'],
  'Bananas': [89, 1.1, 22.8, 0.3, '', 118, 'USDA'],
  'Onions': [40, 1.1, 9.3, 0.1, '', '', 'USDA'],
  'Tomato': [18, 0.9, 3.9, 0.2, '', '', 'USDA'],
  'Potato': [77, 2, 17.5, 0.1, '', '', 'USDA'],
  'Baby potatoes': [77, 2, 17.5, 0.1, '', '', 'USDA'],
  'Carrot': [41, 0.9, 9.6, 0.2, '', '', 'USDA'],
  'Cauliflower': [25, 1.9, 5, 0.3, '', '', 'USDA'],
  'Cabbage': [25, 1.3, 5.8, 0.1, '', '', 'USDA'],
  'Spinach': [23, 2.9, 3.6, 0.4, '', '', 'USDA; set g_per_count to the pack weight'],
  'Green beans': [31, 1.8, 7, 0.2, '', '', 'USDA'],
  'Corn (frozen)': [88, 3, 20.7, 0.8, '', '', 'USDA'],
  'Frozen peas': [77, 5.2, 13.6, 0.4, '', '', 'USDA'],
  'Green onion': [32, 1.8, 7.3, 0.2, '', '', 'USDA'],
  'Bell pepper': [26, 1, 6, 0.3, '', '', 'USDA'],
  'Eggplant': [25, 1, 5.9, 0.2, '', '', 'USDA'],
  'Serrano pepper': [32, 1.7, 6.7, 0.4, '', '', 'USDA'],
  'Green chilli': [40, 2, 9.5, 0.2, '', '', 'USDA'],
  'Garlic': [149, 6.4, 33.1, 0.5, '', '', 'USDA'],
  'Ginger': [80, 1.8, 17.8, 0.8, '', '', 'USDA'],
  'Cilantro': [23, 2.1, 3.7, 0.5, '', '', 'USDA'],
  'Curry leaf': [108, 6.1, 18.7, 1, '', '', 'IFCT'],
  'Tamarind': [239, 2.8, 62.5, 0.6, '', '', 'USDA'],
  'Lemon juice': [22, 0.4, 6.9, 0.2, 15, '', 'USDA'],
  'Garam masala': [350, 12, 50, 13, 6, '', 'estimate, check label'],
  'Turmeric powder': [312, 9.7, 67.1, 3.3, 9, '', 'USDA'],
  'Sambar powder': [330, 13, 50, 10, 7, '', 'estimate, check label'],
  'Chole masala': [300, 12, 45, 10, 7, '', 'estimate, check label'],
  'Pav bhaji masala': [300, 12, 45, 10, 7, '', 'estimate, check label'],
  'Yeast': [325, 40.4, 41.2, 7.6, '', '', 'USDA'],
  'Soy sauce': [53, 8.1, 4.9, 0.6, 16, '', 'USDA'],
  'Marinara sauce': [60, 1.5, 9, 2, '', '', 'estimate, check label'],
  'Cream of corn': [72, 1.7, 18.1, 0.4, '', 418, 'USDA; one 14.75 oz can'],
  'Vegetable broth': [5, 0.2, 0.9, 0.1, 15, '', 'estimate, check label'],
  'Salt': [0, 0, 0, 0, 18, '', 'fixed'],
  'Water': [0, 0, 0, 0, 15, '', 'fixed'],
  'Eno or baking soda': [0, 0, 0, 0, '', '', 'fixed'],
  'Chipotle sauce': ['', '', '', '', '', '', 'enter from label'],
  'Pea protein isolate': ['', '', '', '', '', '', 'enter from label']
};

/* ---------- helpers ---------- */

function ss_() { return SpreadsheetApp.getActiveSpreadsheet(); }

function sheet_(name) {
  const s = ss_().getSheetByName(name);
  if (!s) throw new Error('Missing tab "' + name + '". Run setup() in the script editor.');
  return s;
}

function key_(v) { return String(v == null ? '' : v).trim().toLowerCase(); }

function num_(v) {
  if (v === '' || v === null || v === undefined) return null;
  const n = Number(v);
  return isNaN(n) ? null : n;
}

function round_(v, dp) {
  const n = num_(v);
  if (n === null) return '';
  const f = Math.pow(10, dp);
  return Math.round(n * f) / f;
}

function seedNutrition_() {
  const out = {};
  Object.keys(SEED_NUTRITION).forEach(function (n) { out[key_(n)] = SEED_NUTRITION[n]; });
  return out;
}

// The seven STAPLE_NUTRITION cells for an ingredient, blank when it has no seed entry.
function nutritionCells_(name, seed) {
  const v = seed[key_(name)];
  return v ? v.slice() : STAPLE_NUTRITION.map(function () { return ''; });
}

// Appends any of cols missing from the header row of a tab, to the right. Returns the number added.
function ensureColumns_(name, cols) {
  const s = sheet_(name);
  const last = s.getLastColumn();
  const head = last ? s.getRange(1, 1, 1, last).getValues()[0].map(String) : [];
  const add = cols.filter(function (c) { return head.indexOf(c) < 0; });
  if (!add.length) return 0;
  if (s.getMaxColumns() < last + add.length) s.insertColumnsAfter(s.getMaxColumns(), last + add.length - s.getMaxColumns());
  s.getRange(1, last + 1, 1, add.length).setValues([add]).setFontWeight('bold');
  return add.length;
}

// Barcode cell -> list of codes (digits only). A cell may hold several codes separated by commas.
function barcodes_(v) {
  return String(v == null ? '' : v).split(',').map(function (c) { return c.replace(/\D/g, ''); }).filter(String);
}

// Same canonical form as normalizeBarcode() in the app: digits, left-padded to 13, so UPC-A and EAN-13 match. null below 8 digits.
function canonBarcode_(v) {
  const d = String(v == null ? '' : v).replace(/\D/g, '');
  if (d.length < 8) return null;
  return d.length < 13 ? ('0000000000000' + d).slice(-13) : d;
}

function date_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, ss_().getSpreadsheetTimeZone(), 'yyyy-MM-dd');
  return String(v == null ? '' : v).slice(0, 10);
}

function rows_(name) {
  const v = sheet_(name).getDataRange().getValues();
  if (v.length < 2) return [];
  const h = v[0].map(String);
  const out = [];
  for (let i = 1; i < v.length; i++) {
    const r = v[i];
    if (!r.some(function (c) { return c !== '' && c !== null; })) continue;
    const o = {};
    h.forEach(function (k, j) { o[k] = r[j]; });
    out.push(o);
  }
  return out;
}

function append_(name, rows) {
  if (!rows.length) return 0;
  const s = sheet_(name);
  const start = s.getLastRow() + 1;
  s.getRange(start, 1, rows.length, rows[0].length).setValues(rows);
  return start;
}

function config_() {
  const c = {};
  rows_('Config').forEach(function (r) { c[String(r.key)] = String(r.value); });
  return c;
}

function auth_(token) {
  const t = config_().token;
  if (!t || String(token || '') !== t) throw new Error('Wrong or missing token.');
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/* ---------- reads ---------- */

function getState_() {
  const dishes = [];
  const idx = {};
  rows_('Dishes').forEach(function (r) {
    const name = String(r.dish == null ? '' : r.dish).trim();
    if (!name) return;
    const k = key_(name);
    if (!(k in idx)) {
      idx[k] = dishes.length;
      dishes.push({ name: name, ingredients: [], last_date: '', last_pot: '', batches: 0, batch_dates: [], last_batch: null });
    }
    const ing = String(r.ingredient == null ? '' : r.ingredient).trim();
    if (ing) dishes[idx[k]].ingredients.push({ name: ing, amount: num_(r.amount) || 0, unit: String(r.unit || 'g') });
  });
  rows_('Batches').forEach(function (b) {
    const k = key_(b.dish);
    if (!(k in idx)) return;
    const d = dishes[idx[k]];
    const dt = date_(b.date);
    d.batches++;
    if (d.batch_dates.indexOf(dt) < 0) d.batch_dates.push(dt);
    if (dt >= d.last_date) {
      d.last_date = dt; d.last_pot = String(b.pot || '');
      d.last_batch = {
        batch_id: String(b.batch_id), date: dt, cook: String(b.cook || ''), pot: String(b.pot || ''),
        cooked_g: num_(b.cooked_g), kcal: num_(b.total_kcal), protein: num_(b.protein_g), carbs: num_(b.carbs_g), fat: num_(b.fat_g),
        missing: String(b.nutrition_missing == null ? '' : b.nutrition_missing).split(',').map(function (m) { return m.trim(); }).filter(String),
        lines: []
      };
    }
  });
  // Ingredient lines of each last batch, so the app can calculate nutrition for batches saved before 1.3.0.
  const lastById = {};
  dishes.forEach(function (d) { if (d.last_batch) lastById[d.last_batch.batch_id] = d.last_batch; });
  rows_('BatchItems').forEach(function (r) {
    const lb = lastById[String(r.batch_id)];
    if (!lb || String(r.change) === 'omitted') return;
    lb.lines.push({ name: String(r.ingredient == null ? '' : r.ingredient).trim(), amount: num_(r.amount) || 0, unit: String(r.unit || 'g') });
  });
  const pots = rows_('Pots').filter(function (p) { return String(p.pot || '').trim(); })
    .map(function (p) { return { name: String(p.pot).trim(), tare: num_(p.tare_g) || 0 }; });
  const staples = rows_('Staples').filter(function (s) { return String(s.ingredient || '').trim(); })
    .map(function (s) {
      return {
        name: String(s.ingredient).trim(), cronometer_name: String(s.cronometer_name || ''), unit: String(s.unit || 'g'),
        kcal: num_(s.kcal_per_100g), protein: num_(s.protein_per_100g), carbs: num_(s.carbs_per_100g), fat: num_(s.fat_per_100g),
        g_per_tbsp: num_(s.g_per_tbsp), g_per_count: num_(s.g_per_count),
        sodium: num_(s.sodium_mg_per_100g), barcodes: barcodes_(s.barcode), brand: String(s.brand == null ? '' : s.brand), serving_g: num_(s.serving_g),
        source: String(s.nutrition_source == null ? '' : s.nutrition_source)
      };
    });
  const users = String(config_().users || USERS.join(',')).split(',').map(function (u) { return u.trim(); }).filter(String);
  return { dishes: dishes, pots: pots, staples: staples, users: users };
}

/* ---------- writes ---------- */

function cleanItems_(list) {
  const out = [];
  const seen = {};
  (list || []).forEach(function (it) {
    const name = String((it && it.name) || '').trim();
    const k = key_(name);
    if (!name || seen[k]) return;
    seen[k] = true;
    out.push({ name: name, amount: num_(it.amount) || 0, unit: String(it.unit || 'g') });
  });
  return out;
}

function replaceTemplate_(dish, template) {
  const s = sheet_('Dishes');
  const k = key_(dish);
  const mine = template.length
    ? template.map(function (t) { return [dish, t.name, t.amount, t.unit]; })
    : [[dish, '', '', '']];
  const out = [];
  let placed = false;
  rows_('Dishes').forEach(function (r) {
    if (key_(r.dish) === k) {
      if (!placed) { mine.forEach(function (m) { out.push(m); }); placed = true; }
    } else {
      out.push([r.dish, r.ingredient, r.amount, r.unit]);
    }
  });
  if (!placed) mine.forEach(function (m) { out.push(m); });
  const last = s.getLastRow();
  if (last > 1) s.getRange(2, 1, last - 1, 4).clearContent();
  s.getRange(2, 1, out.length, 4).setValues(out);
}

function addStaples_(items) {
  const have = {};
  rows_('Staples').forEach(function (s) { have[key_(s.ingredient)] = true; });
  const add = [];
  items.forEach(function (it) {
    const k = key_(it.name);
    if (!k || have[k]) return;
    have[k] = true;
    add.push([it.name, '', it.unit || 'g']);
  });
  append_('Staples', add);
}

function saveBatch_(b) {
  const dish = String(b.dish || '').trim();
  if (!b.id || !dish || !b.date) throw new Error('Batch needs id, dish and date.');
  const items = cleanItems_(b.items).filter(function (it) { return it.amount > 0; });
  const template = b.template ? cleanItems_(b.template) : items;

  if (rows_('Batches').some(function (r) { return String(r.batch_id) === String(b.id); })) {
    return { ok: true, duplicate: true };
  }

  const crono = {};
  rows_('Staples').forEach(function (s) { crono[key_(s.ingredient)] = String(s.cronometer_name || ''); });

  const old = {};
  const oldOrder = [];
  const dk = key_(dish);
  rows_('Dishes').forEach(function (r) {
    const ing = String(r.ingredient == null ? '' : r.ingredient).trim();
    if (key_(r.dish) !== dk || !ing) return;
    old[key_(ing)] = { name: ing, amount: num_(r.amount) || 0, unit: String(r.unit || 'g') };
    oldOrder.push(key_(ing));
  });
  const firstBatch = oldOrder.length === 0;

  const used = {};
  const itemRows = [];
  items.forEach(function (it) {
    const k = key_(it.name);
    used[k] = true;
    const p = old[k];
    let change;
    if (firstBatch) change = 'first';
    else if (!p || !(p.amount > 0)) change = 'new';
    else change = (p.amount !== it.amount || p.unit !== it.unit) ? 'changed' : 'same';
    itemRows.push([b.id, b.date, dish, it.name, crono[k] || '', it.amount, it.unit, p && p.amount > 0 ? p.amount : '', change]);
  });
  oldOrder.forEach(function (k) {
    if (used[k] || !(old[k].amount > 0)) return;
    itemRows.push([b.id, b.date, dish, old[k].name, crono[k] || '', 0, old[k].unit, old[k].amount, 'omitted']);
  });
  append_('BatchItems', itemRows);

  const sh = sheet_('Batches');
  const head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
  const nu = b.nutrition && typeof b.nutrition === 'object' ? b.nutrition : {};
  const rec = {
    batch_id: b.id, date: b.date, dish: dish, recipe_name: dish + ' ' + b.date, cook: String(b.cook || ''),
    pot: String(b.pot || ''), tare_g: num_(b.tare) === null ? '' : num_(b.tare),
    gross_g: num_(b.gross) === null ? '' : num_(b.gross), cooked_g: num_(b.cooked) === null ? '' : num_(b.cooked),
    notes: String(b.notes || ''), saved_at: new Date(),
    total_kcal: round_(nu.kcal, 1), protein_g: round_(nu.protein, 1), carbs_g: round_(nu.carbs, 1), fat_g: round_(nu.fat, 1),
    kcal_per_g: round_(nu.kcal_per_g, 3), nutrition_missing: (Array.isArray(nu.missing) ? nu.missing : []).map(String).join(', ')
  };
  const row = head.map(function (h) { return h.indexOf('entered_') === 0 ? false : (h in rec ? rec[h] : ''); });
  const at = append_('Batches', [row]);
  head.forEach(function (h, i) { if (h.indexOf('entered_') === 0) sh.getRange(at, i + 1, 1, 1).insertCheckboxes(); });

  replaceTemplate_(dish, template);
  addStaples_(template);
  return { ok: true };
}

function saveDish_(d) {
  const dish = String(d.dish || '').trim();
  if (!dish) throw new Error('Dish needs a name.');
  const template = cleanItems_(d.template);
  replaceTemplate_(dish, template);
  addStaples_(template);
  return { ok: true };
}

/**
 * Upserts a Staples row by ingredient name (case-insensitive). Header-driven; only the cells named below are written.
 * Convention: a field that is missing, null or '' leaves the cell as it is. To blank a cell, list the field name in
 * p.clear (for example clear: ['g_per_tbsp']). barcode is merged into the cell's comma list, never replaced.
 */
function saveProduct_(p) {
  const name = String(p.name || '').trim();
  if (!name) throw new Error('Product needs a name.');
  const NUMERIC = ['serving_g', 'kcal_per_100g', 'protein_per_100g', 'carbs_per_100g', 'fat_per_100g', 'sodium_mg_per_100g', 'g_per_tbsp', 'g_per_count'];
  const TEXT = ['brand', 'unit', 'nutrition_source'];
  const s = sheet_('Staples');
  const v = s.getDataRange().getValues();
  const head = v[0].map(String);
  const col = {};
  head.forEach(function (h, j) { if (!(h in col)) col[h] = j; });
  const need = ['ingredient', 'unit', 'barcode'].concat(NUMERIC).concat(TEXT);
  const absent = need.filter(function (h) { return !(h in col); });
  if (absent.length) throw new Error('Staples is missing columns ' + absent.join(', ') + '. Run addProductColumns() in the script editor.');

  const code = String(p.barcode == null ? '' : p.barcode).replace(/\D/g, '');
  if (code && !canonBarcode_(code)) throw new Error('Barcode ' + code + ' is too short (8 digits or more).');
  let at = -1;
  for (let i = 1; i < v.length; i++) { if (key_(v[i][col.ingredient]) === key_(name)) { at = i; break; } }
  if (code) {
    for (let i = 1; i < v.length; i++) {
      if (i === at) continue;
      const hit = barcodes_(v[i][col.barcode]).some(function (c) { return canonBarcode_(c) === canonBarcode_(code); });
      if (hit) throw new Error('Barcode ' + code + ' already belongs to "' + String(v[i][col.ingredient]).trim() + '".');
    }
  }

  const set = {};
  const clear = Array.isArray(p.clear) ? p.clear.map(String) : [];
  NUMERIC.forEach(function (f) {
    if (clear.indexOf(f) >= 0) { set[f] = ''; return; }
    if (p[f] === undefined || p[f] === null || p[f] === '') return;
    const n = num_(p[f]);
    if (n === null || n < 0) throw new Error(f + ' must be a number of 0 or more.');
    set[f] = n;
  });
  TEXT.forEach(function (f) {
    if (clear.indexOf(f) >= 0) { set[f] = ''; return; }
    if (p[f] === undefined || p[f] === null || String(p[f]).trim() === '') return;
    set[f] = String(p[f]).trim();
  });
  const codes = at > 0 ? barcodes_(v[at][col.barcode]) : [];
  if (clear.indexOf('barcode') >= 0) codes.length = 0;
  if (code && !codes.some(function (c) { return canonBarcode_(c) === canonBarcode_(code); })) codes.push(code);
  const codeCell = codes.join(',');
  const bcCol = col.barcode + 1;

  if (at < 0) {
    const row = head.map(function () { return ''; });
    row[col.ingredient] = name;
    if (!set.unit) set.unit = 'g';
    Object.keys(set).forEach(function (f) { row[col[f]] = set[f]; });
    row[col.barcode] = codeCell;
    const r = s.getLastRow() + 1;
    s.getRange(r, bcCol, 1, 1).setNumberFormat('@');
    s.getRange(r, 1, 1, row.length).setValues([row]);
    return { ok: true, created: true };
  }
  Object.keys(set).forEach(function (f) { s.getRange(at + 1, col[f] + 1, 1, 1).setValue(set[f]); });
  if (codeCell !== barcodes_(v[at][col.barcode]).join(',') || typeof v[at][col.barcode] === 'number') {
    s.getRange(at + 1, bcCol, 1, 1).setNumberFormat('@').setValue(codeCell);
  }
  return { ok: true, created: false };
}

function addPot_(p) {
  const name = String(p.name || '').trim();
  const tare = num_(p.tare);
  if (!name || tare === null) throw new Error('Pot needs a name and a tare weight.');
  const s = sheet_('Pots');
  const v = s.getDataRange().getValues();
  for (let i = 1; i < v.length; i++) {
    if (key_(v[i][0]) === key_(name)) { s.getRange(i + 1, 2, 1, 1).setValues([[tare]]); return { ok: true }; }
  }
  append_('Pots', [[name, tare]]);
  return { ok: true };
}

/* ---------- web app entry points ---------- */

function doGet(e) {
  try {
    auth_(e && e.parameter && e.parameter.token);
    return json_({ ok: true, version: VERSION, state: getState_() });
  } catch (err) {
    return json_({ ok: false, error: String((err && err.message) || err) });
  }
}

function doPost(e) {
  let lock = null;
  try {
    const body = JSON.parse(e.postData.contents);
    auth_(body.token);
    lock = LockService.getScriptLock();
    lock.waitLock(20000);
    let res;
    if (body.action === 'saveBatch') res = saveBatch_(body.batch || {});
    else if (body.action === 'saveDish') res = saveDish_(body);
    else if (body.action === 'addPot') res = addPot_(body);
    else if (body.action === 'saveProduct') res = saveProduct_(body.product || {});
    else throw new Error('Unknown action: ' + body.action);
    res.version = VERSION;
    res.state = getState_();
    return json_(res);
  } catch (err) {
    return json_({ ok: false, error: String((err && err.message) || err) });
  } finally {
    if (lock) { try { lock.releaseLock(); } catch (x) { /* not held */ } }
  }
}

/* ---------- one-time setup (safe to run again) ---------- */

function setup() {
  const ss = ss_();
  const fresh = {};
  Object.keys(HEADERS).forEach(function (name) {
    let s = ss.getSheetByName(name);
    if (!s) s = ss.insertSheet(name);
    if (s.getLastRow() === 0) {
      const h = name === 'Batches' ? HEADERS.Batches.concat(USERS.map(function (u) { return 'entered_' + u; })).concat(BATCH_NUTRITION) : HEADERS[name];
      s.getRange(1, 1, 1, h.length).setValues([h]);
      s.getRange(1, 1, 1, h.length).setFontWeight('bold');
      s.setFrozenRows(1);
      fresh[name] = true;
    }
  });

  if (fresh.Dishes) {
    const rows = [];
    Object.keys(SEED_DISHES).forEach(function (d) { SEED_DISHES[d].forEach(function (i) { rows.push([d, i[0], i[1], i[2]]); }); });
    append_('Dishes', rows);
  }
  if (fresh.Pots) append_('Pots', SEED_POTS);
  if (fresh.Staples) {
    const seen = {};
    const rows = [];
    const seed = seedNutrition_();
    Object.keys(SEED_DISHES).forEach(function (d) {
      SEED_DISHES[d].forEach(function (i) { if (!seen[key_(i[0])]) { seen[key_(i[0])] = true; rows.push([i[0], '', i[2]].concat(nutritionCells_(i[0], seed))); } });
    });
    SEED_STAPLES_EXTRA.concat(Object.keys(SEED_NUTRITION)).forEach(function (n) {
      if (!seen[key_(n)]) { seen[key_(n)] = true; rows.push([n, '', 'g'].concat(nutritionCells_(n, seed))); }
    });
    rows.sort(function (a, b) { return a[0].toLowerCase() < b[0].toLowerCase() ? -1 : 1; });
    append_('Staples', rows);
    barcodeColumnAsText_();
  }
  const cfg = config_();
  const add = [];
  if (!cfg.token) add.push(['token', Utilities.getUuid().replace(/-/g, '')]);
  if (!cfg.users) add.push(['users', USERS.join(',')]);
  append_('Config', add);
  Logger.log('Setup complete. Token: ' + config_().token);
}

/* ---------- maintenance: run once from the editor on a sheet that was set up with v1.0.0 ---------- */

/** Adds a blank Salt row to every dish that does not have one (sweets listed in SKIP are left alone). */
function addSaltToAllDishes() {
  const SKIP = ['gajar halwa', 'banana muffins'];
  const state = getState_();
  let n = 0;
  state.dishes.forEach(function (d) {
    if (SKIP.indexOf(key_(d.name)) >= 0) return;
    if (d.ingredients.some(function (i) { return key_(i.name) === 'salt'; })) return;
    replaceTemplate_(d.name, d.ingredients.concat([{ name: 'Salt', amount: 0, unit: 'g' }]));
    n++;
  });
  addStaples_([{ name: 'Salt', unit: 'g' }]);
  Logger.log('Salt row added to ' + n + ' dishes.');
}

/** Replaces every pot in the Pots tab with SEED_POTS. Safe to run again; Batches and BatchItems keep their old pot names. */
function replacePots() {
  const s = sheet_('Pots');
  const last = s.getLastRow();
  if (last > 1) s.getRange(2, 1, last - 1, 2).clearContent();
  s.getRange(2, 1, SEED_POTS.length, 2).setValues(SEED_POTS);
  Logger.log('Pots replaced: ' + SEED_POTS.length + ' pots written.');
}

/** Writes the SEED_DISHES template for the dishes added or changed in 1.2.0. Existing rows are replaced in place; safe to run again. */
function addNewDishes() {
  const NAMES = ['Tikka masala', 'Hummus', 'Veg curry', 'Paneer burji', 'Bean soup', 'Fajita', 'Spinach filling', 'Black beans', 'Coconut chutney', 'Sambar'];
  const staples = [];
  NAMES.forEach(function (d) {
    const template = SEED_DISHES[d].map(function (i) { return { name: i[0], amount: i[1], unit: i[2] }; });
    replaceTemplate_(d, template);
    template.forEach(function (t) { staples.push(t); });
  });
  addStaples_(staples);
  Logger.log('Dishes written: ' + NAMES.length + '.');
}

/**
 * 1.3.0: adds the nutrition columns to Staples and Batches (to the right, existing columns stay put),
 * fills Staples nutrition from SEED_NUTRITION where kcal_per_100g is blank (cells you typed are kept),
 * and appends SEED_NUTRITION ingredients missing from Staples. Dishes and BatchItems are not touched. Safe to run again.
 */
function addNutritionColumns() {
  const colsStaples = ensureColumns_('Staples', STAPLE_NUTRITION);
  const colsBatches = ensureColumns_('Batches', BATCH_NUTRITION);
  const seed = seedNutrition_();
  const s = sheet_('Staples');
  const v = s.getDataRange().getValues();
  const head = v[0].map(String);
  const col = {};
  head.forEach(function (h, j) { if (!(h in col)) col[h] = j; });
  const have = {};
  let filled = 0;
  for (let i = 1; i < v.length; i++) {
    const name = String(v[i][col.ingredient] == null ? '' : v[i][col.ingredient]).trim();
    if (!name) continue;
    have[key_(name)] = true;
    const sd = seed[key_(name)];
    if (!sd || v[i][col.kcal_per_100g] !== '') continue;
    let changed = false;
    STAPLE_NUTRITION.forEach(function (h, j) {
      if (v[i][col[h]] === '' && sd[j] !== '') { v[i][col[h]] = sd[j]; changed = true; }
    });
    if (changed) filled++;
  }
  if (v.length > 1) {
    STAPLE_NUTRITION.forEach(function (h) {
      s.getRange(2, col[h] + 1, v.length - 1, 1).setValues(v.slice(1).map(function (r) { return [r[col[h]]]; }));
    });
  }
  const add = [];
  Object.keys(SEED_NUTRITION).forEach(function (n) {
    if (have[key_(n)]) return;
    have[key_(n)] = true;
    const row = head.map(function () { return ''; });
    row[col.ingredient] = n;
    row[col.unit] = 'g';
    STAPLE_NUTRITION.forEach(function (h, j) { row[col[h]] = SEED_NUTRITION[n][j]; });
    add.push(row);
  });
  append_('Staples', add);
  Logger.log('Columns added: Staples ' + colsStaples + ', Batches ' + colsBatches + '. Staples rows filled from SEED_NUTRITION: ' + filled +
    '. Ingredients appended to Staples: ' + add.length + '.');
}

// Sets the whole Staples barcode column to plain text so codes keep their leading zeros.
function barcodeColumnAsText_() {
  const s = sheet_('Staples');
  const head = s.getRange(1, 1, 1, s.getLastColumn()).getValues()[0].map(String);
  const c = head.indexOf('barcode');
  if (c < 0) return false;
  s.getRange(1, c + 1, s.getMaxRows(), 1).setNumberFormat('@');
  return true;
}

/** 1.4.0: adds sodium_mg_per_100g, barcode, brand, serving_g to the right of Staples and formats barcode as plain text. Safe to run again. */
function addProductColumns() {
  const added = ensureColumns_('Staples', STAPLE_PRODUCT);
  const fmt = barcodeColumnAsText_();
  Logger.log('Staples product columns added: ' + added + ' (' + STAPLE_PRODUCT.join(', ') + ' checked). Barcode column set to plain text: ' + (fmt ? 'yes' : 'no') + '.');
}
