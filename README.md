# Kitchen Batch Log

A small PWA for recording ingredient weights each time a dish is cooked. Data is stored in a Google Sheet through an Apps Script web app. Version 1.3.1.

- `pwa/` static app (index.html, manifest, service worker, icons). Host on GitHub Pages.
- `apps-script/Code.gs` backend, pasted into the sheet's script editor.
- `tests/nutrition.test.js` calorie calculation test: `node tests/nutrition.test.js` (plain node, no packages).

## 1. Sheet and script (once)

1. Create a blank Google Sheet (any name).
2. Extensions > Apps Script. Delete the sample code, paste all of `apps-script/Code.gs`, save.
3. Select the `setup` function in the toolbar and click Run. Approve the permission prompt.
   This creates the tabs `Dishes`, `Staples`, `Pots`, `Batches`, `BatchItems`, `Config` and seeds 26 dishes and 11 labelled pots.
4. Deploy > New deployment > type Web app. Execute as: Me. Who has access: Anyone. Deploy and copy the URL ending in `/exec`.
5. Open the `Config` tab and copy the `token` value.

"Anyone" is required so the phones can call the script without a Google login. The token is the access control, so do not commit it or share the setup link publicly.

After any later change to `Code.gs`: Deploy > Manage deployments > edit (pencil) > Version: New version > Deploy. This keeps the same URL.

## 2. Host the app

```bash
cd ~/svn && mkdir kitchen-batch-log && cd kitchen-batch-log
# copy pwa/, apps-script/ and README.md here
git init -b main && git add . && git commit -m "Kitchen Batch Log 1.1.0"
gh repo create kitchen-batch-log --public --source=. --push
```

Repo Settings > Pages > Deploy from branch `main`, folder `/ (root)`. The app is then at `https://<user>.github.io/kitchen-batch-log/pwa/`.

## 3. Phones

1. Open the app URL in Chrome, paste the `/exec` URL and the token, tap "Test and save".
2. Chrome menu > Add to Home screen.
3. For the second phone: Setup > "Copy setup link for another phone", send it, open it once there.

## Using it

- Tap a dish. If it has been cooked before, a "Last batch" card at the top shows what was saved: date, cook, pot, cooked weight, calories and macros, and a portion calculator. "waiting to sync" means it is still only on this phone.
- The form below it, headed "New batch", always starts a new entry; an empty cooked weight there does not mean the last batch was lost. Saving a second batch for the same dish and date asks for a second tap first.
- Amounts are pre-filled from the last batch. Change what differs. 0 or blank skips an ingredient for this batch only; the x removes it from the dish.
- After cooking, pick the pot and enter the full pot weight. The draft stays on the phone between weighing and saving.
- Save. The result screen shows the recipe name (`Dish YYYY-MM-DD`), each ingredient with what changed since the last batch, and the cooked weight, ready to enter in Cronometer.
- Saves made offline are queued and sent when the phone is back online.

## Sodium tracking

- Every savoury dish has a `Salt` row (grams). If it is left blank the app asks before saving; type 0 when no salt was added.
- Weigh salt in grams, not spoons: a teaspoon of table salt and a teaspoon of kosher salt differ by about a factor of two.
- Spice blends that contain salt (sambar powder, chole masala, pav bhaji masala and similar) are seeded as rows where typical. Add others per dish as needed.
- A sheet created with v1.0.0: paste the new `Code.gs`, run `addSaltToAllDishes` once, then redeploy as a new version.

## Calories and macros

The dish screen shows batch kcal, protein, carbs and fat as you type, per 100 g and kcal per g once the cooked weight is in, and a portion calculator (type grams to get kcal, or kcal to get grams). The Saved screen shows the same and adds the lines to "Copy ingredient list". On the home screen, a dish whose last batch has calories shows kcal per 100 g and a "Portion" button for serving leftovers. Everything is calculated on the phone, so it works offline. Only calories and the three macros are tracked.

Values come from these `Staples` columns (per 100 g as weighed raw or dry):

| Column | Meaning |
|---|---|
| `kcal_per_100g`, `protein_per_100g`, `carbs_per_100g`, `fat_per_100g` | Energy and grams of each macro per 100 g |
| `g_per_tbsp` | Grams in one tablespoon; needed for `Tbsp`, `tsp` and `cup` |
| `g_per_count` | Grams in one item, can or pack; needed for `count`, `can` and `pack` |
| `nutrition_source` | Where the numbers came from |

Unit conversion:

| Unit | Grams |
|---|---|
| `g` | amount |
| `ml` | amount (1 g per ml) |
| `Tbsp` | amount x `g_per_tbsp` |
| `tsp` | amount x `g_per_tbsp` / 3 |
| `cup` | amount x `g_per_tbsp` x 16 |
| `count`, `can`, `pack` | amount x `g_per_count` |

- A blank cell means unknown. 0 is a real value (salt, water).
- An ingredient with a blank value, or a unit it cannot convert (for example `pack` with no `g_per_count`), is left out of the totals. The app names it and marks the totals as incomplete.
- Rows with `nutrition_source` "estimate, check label" are rough. Replace them with the numbers from the package you buy.
- Spinach is seeded without `g_per_count`. Weigh it in grams, or enter the pack weight in `g_per_count`.
- Each saved batch stores `total_kcal`, `protein_g`, `carbs_g`, `fat_g`, `kcal_per_g` and `nutrition_missing` in `Batches`. Changing `Staples` later does not change batches already saved.

Example (seed values): Toor dal 100 g, Olive oil 1 Tbsp, Tomato 200 g, Salt 5 g, cooked weight 800 g gives 498 kcal, protein 23.5 g, carbs 70.6 g, fat 15.4 g, 0.62 kcal per g; a 300 g portion is 187 kcal.

## Upgrading an existing sheet to 1.3.1

1. Paste the new `Code.gs` into the script editor and save. No function needs to be run.
2. Deploy > Manage deployments > edit (pencil) > Version: New version > Deploy.
3. Open the app once on each phone while online. If it still shows the old dish screen, close the app fully and open it again.

Batches saved before 1.3.0 have no stored calories. For those, the app calculates them from the batch's ingredients in `BatchItems` and the current `Staples` values, and labels them "calculated from current values". Stored values are always used when present.

## Upgrading an existing sheet to 1.3.0

1. Paste the new `Code.gs` into the script editor and save.
2. Select `addNutritionColumns` and click Run once. It adds the nutrition columns to the right of `Staples` and `Batches` without moving existing columns, fills `Staples` from `SEED_NUTRITION` only where `kcal_per_100g` is blank (values you typed are kept), and appends seeded ingredients missing from `Staples`. The log shows the counts. `Dishes` and `BatchItems` are not touched. It is safe to run again.
3. Deploy > Manage deployments > edit (pencil) > Version: New version > Deploy.
4. Open the app once on each phone while online, so it loads the new version and the nutrition data. If a phone still shows the old screens, close the app fully and open it again.

Batches saved before 1.3.0 have blank nutrition columns.

## Upgrading an existing sheet to 1.2.0

1. Paste the new `Code.gs` into the script editor and save.
2. Run `replacePots` once. It overwrites the whole `Pots` tab with `SEED_POTS`, so a pot added in the app since setup is dropped; add it again if needed.
3. Run `addNewDishes` once. It writes the eight new dishes and the updated `Coconut chutney` and `Sambar` templates, and adds new ingredient names to `Staples`. Other dishes are not touched.
4. Deploy > Manage deployments > edit (pencil) > Version: New version > Deploy.

Batches already saved keep their old pot names and amounts. Both functions are safe to run again.

## The sheet

| Tab | Purpose | Edit by hand? |
|---|---|---|
| `Dishes` | One row per dish ingredient with the last amount | Yes. Add dishes here or in the app. Keep the four columns. |
| `Staples` | Ingredient names for autocomplete. `cronometer_name` is the exact food you pick in Cronometer; when filled, the app shows it. Nutrition columns per 100 g plus `g_per_tbsp`, `g_per_count`, `nutrition_source` (see Calories and macros). | Yes |
| `Pots` | Pot names and empty weights (grams). Seeded with the labelled pots in `SEED_POTS`. | Yes |
| `Batches` | One row per batch, with `entered_<name>` checkboxes to tick once it is in Cronometer, then `total_kcal`, `protein_g`, `carbs_g`, `fat_g`, `kcal_per_g`, `nutrition_missing` | Checkboxes and notes |
| `BatchItems` | One row per ingredient per batch, with previous amount and change | No |
| `Config` | Token and user names | Users only |

If you rename a pot, batches already saved keep the old name.

## Updating the app

Edit files in `pwa/`, bump `CACHE` in `sw.js` (for example `kbl-v2`), commit and push. Phones pick it up on the next online launch.
