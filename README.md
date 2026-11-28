# 🍁 O Canada

A free web app for finding foods and brands made in Canada, with a warning on anything US-owned.
It runs in any phone browser and can be installed on an iPhone like a regular app.

## What's in it

- **Browse:** 1,060 foods, drinks, brands and restaurants in 11 aisles (including Beer, Wine & Spirits and Restaurants & Takeout), with photos, search and rating filters. Each aisle opens as photo tiles for its groups (like Condiments), then tiles for finer types (like Hot sauce, BBQ & steak sauce). Every list puts the most Canadian items first and US-owned ones last. You can also switch an aisle to **Brands** (A–Z, with who owns each one) or **Owners** (brands grouped under their parent company, filterable to Canadian, American or other countries), show products as a **photo grid**, **cards** or **compact** rows, and sort by most Canadian, local to Windsor, or A–Z. Anything US-owned or US-grown shows a **🍁 Try instead** line with tappable Canadian swaps.
  Canadian foods are rated by their label. Foods that can't come from Canada (bananas, coffee, black pepper, rice…) are marked
  🌍 Always imported, with where they usually come from, and 🇺🇸 when the US is a common source. A "Hide anything US" switch
  hides US-owned brands and US-grown imports.
- **Category pages:** buying-Canadian tips for each aisle, and products grouped under headings (Fruit, Berries, Vegetables…)
- **Product details:** rating, who owns the brand, the owner's country, where it's from, when it's in season, what to look for on the label, and Canadian-owned alternatives for US-owned brands
- **Ingredient watch:** 13 ingredients that often come from the US (corn sweeteners, soy, pork, eggs, peanuts…), what
  they're called on labels and what to buy instead. The 4 big Iowa crops are marked, with an update on the November 2026
  Iowa lead azide detonation. Products that might contain them show a warning in their details.
- **Local (Windsor):** 40 places from Windsor out to London: orchards, farm stands, farmers' markets, berry farms, Wheatley
  fish markets, a farm butcher, honey farms and a sugar bush. Each one is on its own card with
  drive time and distance from downtown Windsor, address with directions, phone, website, season and what they sell.
  Filter by how far you'll drive (under 30 min, 1 hour, 2 hours, or any) and by type (pick your own, farm stand, market).
  Products sold there (like apples) show the same cards in their details.
- **Grocery stores (Local tab):** 70 grocery stores, butchers and markets in Windsor and Essex County, each showing who owns
  it and where that company is based. Canadian chains are green, independents are blue and the 5 US-owned stores
  (Walmart, Costco) are red. Filter by drive time and owner. Pick "My store" and your shopping list tells you whether it has everything.
- **Did you know?** a different Canadian food fact each time you open the app
- **Shopping list:** type or paste your list (one item per line, or commas). Each item is matched to the Canadian version in the
  catalog, shown as a card with a checkbox, and sorted in the order you walk through the store. Tap **Change** to pick a different match.
  Beside it, the **Locations** panel shows the closest place for each item. Tap that card to see the next closest places. Any store or
  farm that has *everything* still on your list is highlighted in green with a neon check. You can use your own location instead of
  downtown Windsor, and skip US-owned stores. The app guesses what a store carries from the kind of store (supermarket, independent
  grocer, butcher, produce market, Bulk Barn, farm); it doesn't see live stock. The list is saved on the phone.
- **Works offline** once it has been opened once
- **Scan:** placeholder for the barcode scanner (next phase)

## Files

| File | What it is |
|---|---|
| `data/products.js` | **The product list.** This is the file you'll edit most. Instructions are at the top. |
| `index.html` | The page itself |
| `styles.css` | Colours and layout. Colours are at the top. |
| `app.js` | How the app works |
| `sw.js` | Offline support. **Bump the version number in it every time you publish changes.** |
| `manifest.json`, `icons/` | App name and icon for the home screen |

## Before you share it

The 1,060 products are a starting point from general knowledge and **none have been checked yet**. Companies get bought and sold, so ownership can change. They all show
"Needs checking" in the app. For each one, check the package and the company's website, then
fill in `source` (a link) and `checked` (the date) in `data/products.js`.

## Local farms and markets

They're in `data/places.js`, with instructions at the top. Windsor-Essex farms come from Tourism Windsor Essex's
Fall 2026 Pick Your Own guide. The fish markets, butcher and honey farms come from Tourism Windsor Essex listings, and the
sugar bush from the Ontario Maple Syrup Producers' Association. The ones farther out come from Chatham-Kent, Sarnia-Lambton and London tourism listings.
Drive times come from OpenStreetMap and are rough. Like the products, none have been checked in person, so call before
you drive out.

## Grocery stores

They're in `data/stores.js`. The store locations, addresses and hours come from OpenStreetMap, a free map that anyone
can edit, so a few may be missing, closed or out of date. You can fix one right in the file. A store that isn't part of
a known chain is listed as an independent.

## Ingredient watch

The list is in `data/watch.js`, with instructions at the top. The Iowa update is at the top of that file. Update it
when testing results come out.

## Adding product photos

1,004 of the 1,060 products have photos: 397 package photos from Open Food Facts and 607 photos
from Wikimedia Commons. The rest show a food icon until they get a photo. To add one:

1. Find the product on [Open Food Facts](https://world.openfoodfacts.org) or take your own photo.
   About 300–400 pixels wide is plenty.
2. Put it in the `images` folder with a simple name, like `natrel.jpg`.
3. In `data/products.js`, set that product's `image` to `"images/natrel.jpg"` and its `imageCredit`
   to who took it (for Open Food Facts: `"Open Food Facts contributors, CC BY-SA 3.0"`).

Open Food Facts photos are free to use as long as the app credits them, and the credits show in the app.
Photos copied from store or brand websites are copyrighted, so avoid those.

## Put it online with GitHub Pages (free)

1. Create a free account at github.com.
2. Click **+** (top right) → **New repository**. Name it `o-canada`, set it to **Public**, and click **Create repository**.
3. On the new repository page, click **uploading an existing file**. Drag in everything from this folder
   **except** the `.claude` folder. Make sure the `data` and `icons` folders go in too. Click **Commit changes**.
4. Go to **Settings** → **Pages**. Under "Branch", pick **main** and **/(root)**, then click **Save**.
5. After a minute or two your app is live at `https://YOUR-USERNAME.github.io/o-canada/`.

## Install it on an iPhone

1. Open the link in **Safari**.
2. Tap the **Share** button → **Add to Home Screen** → **Add**.

It now opens full-screen from its own icon, like a normal app.

## Updating it later

Edit the files, change `ocanada-v1` to `ocanada-v2` (then v3, and so on) in `sw.js`, and upload the changed
files to GitHub again. Phones pick up the new version the next time the app is opened with a connection.
