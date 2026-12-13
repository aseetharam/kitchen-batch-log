/**
 * Kitchen Batch Log - Google Apps Script backend (v1.2.0)
 * Bound to a Google Sheet. Run setup() once, then deploy as a web app
 * (Execute as: Me, Who has access: Anyone). See README.md.
 */
const VERSION = '1.2.0';
const USERS = ['Arun', 'Haninder'];

const HEADERS = {
  Dishes: ['dish', 'ingredient', 'amount', 'unit'],
  Staples: ['ingredient', 'cronometer_name', 'unit'],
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
      dishes.push({ name: name, ingredients: [], last_date: '', last_pot: '', batches: 0 });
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
    if (dt >= d.last_date) { d.last_date = dt; d.last_pot = String(b.pot || ''); }
  });
  const pots = rows_('Pots').filter(function (p) { return String(p.pot || '').trim(); })
    .map(function (p) { return { name: String(p.pot).trim(), tare: num_(p.tare_g) || 0 }; });
  const staples = rows_('Staples').filter(function (s) { return String(s.ingredient || '').trim(); })
    .map(function (s) { return { name: String(s.ingredient).trim(), cronometer_name: String(s.cronometer_name || ''), unit: String(s.unit || 'g') }; });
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
  const rec = {
    batch_id: b.id, date: b.date, dish: dish, recipe_name: dish + ' ' + b.date, cook: String(b.cook || ''),
    pot: String(b.pot || ''), tare_g: num_(b.tare) === null ? '' : num_(b.tare),
    gross_g: num_(b.gross) === null ? '' : num_(b.gross), cooked_g: num_(b.cooked) === null ? '' : num_(b.cooked),
    notes: String(b.notes || ''), saved_at: new Date()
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
      const h = name === 'Batches' ? HEADERS.Batches.concat(USERS.map(function (u) { return 'entered_' + u; })) : HEADERS[name];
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
    Object.keys(SEED_DISHES).forEach(function (d) {
      SEED_DISHES[d].forEach(function (i) { if (!seen[key_(i[0])]) { seen[key_(i[0])] = true; rows.push([i[0], '', i[2]]); } });
    });
    SEED_STAPLES_EXTRA.forEach(function (n) { if (!seen[key_(n)]) { seen[key_(n)] = true; rows.push([n, '', 'g']); } });
    rows.sort(function (a, b) { return a[0].toLowerCase() < b[0].toLowerCase() ? -1 : 1; });
    append_('Staples', rows);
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
