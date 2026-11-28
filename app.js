/* ===========================================================
   O Canada — app logic
   Plain JavaScript, no build step. Pages are drawn by the
   render functions below, based on the address (#/browse etc.).
   =========================================================== */
(function () {
  "use strict";

  const CATS = window.CATEGORIES;
  const PRODUCTS = window.PRODUCTS;
  const catById = Object.fromEntries(CATS.map(c => [c.id, c]));
  const productById = Object.fromEntries(PRODUCTS.map(p => [p.id, p]));
  const OTHER = { id: "other", name: "Other", emoji: "🛒" };
  const PLACES = window.PLACES || [];
  const HOME = window.HOME || { name: "Windsor" };
  const WATCH = window.WATCH || [];
  const STORES = window.STORES || [];
  const storeById = Object.fromEntries(STORES.map(st => [st.id, st]));
  const WATCH_ALERT = window.WATCH_ALERT || null;

  const RATINGS = {
    verified: { label: "Verified US-free", icon: "🍁🍁🍁", cls: "verified",
      about: "Product of Canada label, Canadian-owned company, and the ingredients have been checked." },
    product:  { label: "Product of Canada", icon: "🍁🍁", cls: "pofc",
      about: "Meets the legal \"Product of Canada\" label. Small amounts of minor ingredients like spices may still be imported." },
    made:     { label: "Made in Canada", icon: "🍁", cls: "made",
      about: "Made or packed here, but some ingredients are imported." },
    imported: { label: "Always imported", icon: "🌍", cls: "imported",
      about: "This can't be grown or made in Canada, or the brand only makes it elsewhere. Check where it's from on the label, and pick a non-US country or a Canadian-owned brand when you can." }
  };

  /* ---------- Saved data (kept on this phone only) ---------- */
  const store = {
    get(key, fallback) {
      try { const v = localStorage.getItem("ocanada:" + key); return v ? JSON.parse(v) : fallback; }
      catch (e) { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem("ocanada:" + key, JSON.stringify(value)); } catch (e) { /* storage off: app still works */ }
    }
  };

  let list = store.get("list", []);           // [{ uid, productId, name, section, done }]
  let layout = store.get("layout", null);     // [sectionId, ...] in walking order
  const filters = { query: "", rating: "all", hideUS: store.get("hideUS", false) };
  const near = { range: store.get("range", 60), kind: "all" };   // Local page filters
  let watchIowaOnly = false;
  let storeOwner = "all";                          // grocery store filter
  let myStore = store.get("myStore", null);        // the store you shop at

  function defaultLayout() { return CATS.map(c => c.id).concat(OTHER.id); }
  function cleanLayout(l) {
    const all = defaultLayout();
    const kept = (Array.isArray(l) ? l : []).filter(id => all.includes(id));
    return kept.concat(all.filter(id => !kept.includes(id)));
  }
  layout = cleanLayout(layout);

  function saveList() { store.set("list", list); updateBadge(); }

  /* ---------- Helpers ---------- */
  const $ = sel => document.querySelector(sel);
  const app = $("#app");
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const sectionInfo = id => catById[id] || OTHER;
  const inList = productId => list.some(i => i.productId === productId);
  // Branded items lead with the brand; generic ones ("Various …") lead with the food.
  const isGeneric = p => /^various/i.test(p.brand || "");
  const mainName = p => isGeneric(p) ? p.name : p.brand;
  const subName = p => isGeneric(p) ? p.brand : p.name;

  // Older Windows and some phones can't draw newer emoji (🫒 🫐 🫘 …) and show an empty box instead.
  // The first time each one is needed, draw it on a hidden canvas: a real emoji has colour, an empty
  // box doesn't. If it can't be drawn, use an older look-alike.
  const EMOJI_FALLBACK = {
    "🫐": "🍇", "🫑": "🌶️", "🫚": "🌿", "🫓": "🍞", "🫒": "🥗", "🫙": "🥫", "🫘": "🥜", "🧋": "🥤",
    "🫛": "🌱", "🫧": "💧", "🦬": "🐄", "🫗": "🥛", "🫕": "🍲", "🫔": "🌯", "🫖": "🍵", "🪿": "🦆",
    "🧄": "🌿", "🧅": "🌰", "🧇": "🥞", "🧈": "🧀", "🦪": "🐚", "🧃": "🥤", "🧉": "🍵", "🧊": "❄️"
  };
  const emojiOK = {};
  function canDraw(e) {
    if (e in emojiOK) return emojiOK[e];
    let ok = true;
    try {
      const cv = document.createElement("canvas");
      cv.width = cv.height = 32;
      const x = cv.getContext("2d", { willReadFrequently: true });
      x.textBaseline = "top";
      x.font = "26px 'Segoe UI Emoji','Apple Color Emoji','Noto Color Emoji',sans-serif";
      x.fillStyle = "#000";
      x.fillText(e, 2, 2);
      const d = x.getImageData(0, 0, 32, 32).data;
      ok = false;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] > 40 && Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) > 25) { ok = true; break; }
      }
    } catch (err) { ok = true; }
    return (emojiOK[e] = ok);
  }
  const em = e => (e && EMOJI_FALLBACK[e] && !canDraw(e)) ? EMOJI_FALLBACK[e] : e;

  // Picture tile: the product's photo if it has one, otherwise its food icon.
  // If a photo fails to load, it removes itself and the icon underneath shows.
  function thumb(p, size) {
    const icon = em((p && p.emoji) || sectionInfo(p && p.category).emoji);
    const cat = p ? p.category : "other";
    const img = p && p.image
      ? `<img src="${esc(p.image)}" alt="" loading="lazy" onload="this.classList.add('ok')" onerror="this.remove()">` : "";
    // Package photos are shown whole; food photos fill the tile.
    const fit = p && p.image && !isGeneric(p) ? "fit" : "";
    return `<span class="thumb ${size || ""} ${fit}" data-tint="${esc(cat)}" aria-hidden="true"><span>${icon}</span>${img}</span>`;
  }

  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => t.classList.remove("show"), 1600);
  }

  function updateBadge() {
    const left = list.filter(i => !i.done).length;
    const b = $("#listBadge");
    b.textContent = left;
    b.hidden = left === 0;
  }

  function tags(p) {
    const r = RATINGS[p.rating];
    let html = r ? `<span class="tag ${r.cls}">${r.icon} ${r.label}</span>` : "";
    if (!r && p.ownerCountry === "Canada") html += `<span class="tag verified">🍁 Canadian-owned</span>`;
    if (p.usOwned) html += `<span class="tag warn">⚠ US-owned</span>`;
    if (p.usSource) html += `<span class="tag warn">🇺🇸 Often from the US</span>`;
    if (!p.checked) html += `<span class="tag check">Needs checking</span>`;
    return html;
  }

  function matches(p) {
    if (filters.hideUS && (p.usOwned || p.usSource)) return false;
    if (filters.rating !== "all" && p.rating !== filters.rating) return false;
    const q = filters.query.trim().toLowerCase();
    if (!q) return true;
    return [p.name, p.brand, p.owner, p.province, p.group, p.origins, sectionInfo(p.category).name]
      .some(f => String(f || "").toLowerCase().includes(q));
  }

  // Short facts shown on the Browse page, one at a time.
  const FACTS = [
    "Quebec makes about 70% of the world's maple syrup.",
    "Chicken, turkey, eggs and milk are \"supply managed\" in Canada, so almost all of the fresh kind in stores is Canadian.",
    "Canada exports more lentils and peas than any other country, and most of them are grown in Saskatchewan.",
    "Canola was bred in Canada in the 1970s. The name comes from \"Canada\" + \"oil\".",
    "Prince Edward Island grows most of the mussels eaten in North America.",
    "The McIntosh apple was found on an Ontario farm in 1811.",
    "Canada Dry ginger ale was created in Toronto, but the brand is American-owned.",
    "The blue cow logo on dairy means it's made with 100% Canadian milk.",
    "Southern Ontario has the biggest cluster of greenhouses in North America, around Leamington.",
    "McCain, from Florenceville, NB, is the world's biggest maker of frozen fries.",
    "Canadian Smarties are chocolate. American \"Smarties\" are a totally different candy.",
    "Rogers white sugar from Taber, Alberta is made from Canadian-grown sugar beets.",
    "Atlantic Canada catches more lobster than anywhere else in the world.",
    "The PLU number on a produce sticker doesn't tell you the country. Read the small print.",
    "Ganong in St. Stephen, NB is Canada's oldest candy company, started in 1873.",
    "Leamington and Kingsville, just outside Windsor, have the biggest cluster of greenhouses in North America. Many of the tomatoes, peppers and cucumbers in Ontario stores come from there.",
    "Essex County is the southern tip of mainland Canada, and it has one of the longest growing seasons in the country.",
    "Pelee Island, south of Leamington, is the southernmost town in Canada. It's on the same line of latitude as northern California.",
    "Most pick-your-own apple orchards around Windsor open in early September. Check the Local tab for drive times."
  ];

  /* ---------- Inside an aisle: tiles, types, brands and owners ---------- */
  const SUBS = window.SUBTYPES || {};
  const catNav = { cat: null, group: "all", sub: "all", mode: store.get("catMode", "type"), ownf: "all" };
  // How products are shown (cards, slim rows or a photo grid) and in what order. Both are remembered.
  let view = store.get("view", store.get("compact", false) ? "compact" : "cards");
  let sortBy = store.get("sortBy", "canadian");
  const VIEWS = [["grid", "▦", "Photo grid"], ["cards", "☰", "Cards"], ["compact", "▤", "Compact rows"]];
  const SORTS = [["canadian", "🍁 Most Canadian first"], ["local", "🚗 Local to Windsor first"], ["az", "A–Z"]];
  const LOCAL_TOWNS = /windsor|essex|leamington|kingsville|tecumseh|lasalle|amherstburg|lakeshore|harrow|ruthven|chatham|pelee|belle river|comber|wheatley/i;
  const localRank = p => placesFor(p.id).length * 2 + (LOCAL_TOWNS.test(p.province || "") ? 3 : 0);
  const SORTERS = {
    canadian: (a, b) => byCanadian(a, b),
    local: (a, b) => localRank(b) - localRank(a) || byCanadian(a, b),
    az: (a, b) => mainName(a).localeCompare(mainName(b), "en", { sensitivity: "base" }) || subName(a).localeCompare(subName(b))
  };
  const grp = p => p.group || "Other";
  const subOf = p => {
    const rules = SUBS[p.group];
    if (!rules) return null;
    const t = `${p.id} ${p.name} ${p.brand}`.toLowerCase();
    return (rules.find(([, re]) => re.test(t)) || rules[rules.length - 1])[0];
  };
  const subLabels = g => [...new Set((SUBS[g] || []).map(([l]) => l))];
  const countIn = (items, f) => items.filter(f).length;
  const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
  // "#/category/pantry/Condiments/Jam%20%26%20spreads": the aisle, then the group, then the type.
  const catHash = (id, g, s) => "#/category/" + id +
    (g && g !== "all" ? "/" + encodeURIComponent(g) + (s && s !== "all" ? "/" + encodeURIComponent(s) : "") : "");

  // Most Canadian first: Verified, Product of Canada, Made in Canada, then unknown, then imported.
  // American-owned brands and US-grown items sink to the bottom.
  const RANK = { verified: 0, product: 1, made: 2, "": 3, imported: 4 };
  const canRank = p => (RANK[p.rating] ?? 3) - (!p.rating && p.ownerCountry === "Canada" ? 1 : 0) + (p.usOwned ? 10 : 0) + (p.usSource ? 5 : 0);
  const byCanadian = (a, b) => canRank(a) - canRank(b);
  const isCanadianPick = p => !p.usOwned && (["verified", "product", "made"].includes(p.rating) || (!p.rating && p.ownerCountry === "Canada"));

  function groupsOf(c, items) {
    return [...new Set((c.groups || []).concat(items.map(grp)))].filter(g => items.some(p => grp(p) === g));
  }

  // Products in the same order as their category's groups, with a heading for each group.
  function groupedRows(c, items, links) {
    if (!items.length) return productRows(items);
    return groupsOf(c, items).map(g => {
      const inG = items.filter(p => grp(p) === g);
      const title = links
        ? `<button class="group-title group-link" data-go="${catHash(c.id, g)}">${esc(g)} <span>${inG.length}</span><em>Open ›</em></button>`
        : `<div class="group-title">${esc(g)} <span>${inG.length}</span></div>`;
      return title + productRows(inG);
    }).join("");
  }

  // Up to four photos in a square, food photos first.
  function mosaic(ps) {
    const pics = ps.filter(p => p.image).sort((a, b) => (isGeneric(b) - isGeneric(a)) || byCanadian(a, b)).slice(0, 4);
    if (!pics.length) return `<span class="mosaic n1">${thumb(ps[0])}</span>`;
    return `<span class="mosaic n${pics.length}">${pics.map(p => thumb(p)).join("")}</span>`;
  }
  function subTile(label, ps, hash, extra, cls) {
    const ca = ps.filter(isCanadianPick).length;
    return `<button class="subtile ${cls || ""}" data-go="${hash}">
      ${mosaic(ps)}
      <span class="subtile-txt"><strong>${esc(label)}</strong>
        <small>${plural(ps.length, "item")}${ca ? ` · <b class="ca">🍁 ${ca} Canadian</b>` : ""}</small>
        ${extra ? `<small class="subtile-extra">${esc(extra)} ›</small>` : ""}</span>
    </button>`;
  }

  function categoryResults(c) {
    const items = PRODUCTS.filter(p => p.category === c.id && matches(p)).sort(SORTERS[sortBy] || SORTERS.canadian);
    const body = catNav.mode === "brand" ? brandRows(items) : catNav.mode === "owner" ? ownerRows(items) : typeRows(c, items);
    return catNavBar(c, items) + body;
  }

  function catNavBar(c, items) {
    const { mode, group: g, sub: s } = catNav;
    let rows = "";
    if (mode === "type") {
      // The tiles do the work on the aisle's front page; inside a group, its types sit in one row.
      // Groups without types get a row of their neighbours instead, to hop sideways.
      if (g !== "all" && g !== "*" && !SUBS[g]) {
        const groups = groupsOf(c, items);
        rows += `<div class="chips subnav" role="group" aria-label="Sub-categories">
          ${groups.map(x => `<button class="chip" data-go="${catHash(c.id, x)}" aria-pressed="${g === x}">${esc(x)} <span class="chip-n">${countIn(items, p => grp(p) === x)}</span></button>`).join("")}
        </div>`;
      }
      if (SUBS[g]) {
        const inG = items.filter(p => grp(p) === g);
        const subs = subLabels(g).filter(l => inG.some(p => subOf(p) === l));
        rows += `<div class="chips subnav subnav2" role="group" aria-label="${esc(g)} types">
          <button class="chip" data-go="${catHash(c.id, g)}" aria-pressed="${s === "all"}">All ${esc(g.toLowerCase())}</button>
          ${subs.map(l => `<button class="chip" data-go="${catHash(c.id, g, l)}" aria-pressed="${s === l}">${esc(l)} <span class="chip-n">${countIn(inG, p => subOf(p) === l)}</span></button>`).join("")}
        </div>`;
      }
    } else if (mode === "brand") {
      const letters = [...new Set(items.filter(brandKey).map(p => letterOf(brandKey(p))))].sort((a, b) => a === "#" ? 1 : b === "#" ? -1 : a.localeCompare(b));
      rows += `<div class="chips subnav letters" role="group" aria-label="Jump to letter">
        ${letters.map(l => `<button class="chip" data-letter="${esc(l)}">${esc(l)}</button>`).join("")}
        ${items.some(p => !brandKey(p)) ? `<button class="chip" data-letter="generic">No brand</button>` : ""}
      </div>`;
    } else {
      rows += `<div class="chips subnav" role="group" aria-label="Who owns it">
        ${OWNER_KINDS.map(([k, l]) => {
          const n = k === "all" ? items.length : countIn(items, p => ownerKind(p) === k);
          return n || k === "all" ? `<button class="chip" data-ownf="${k}" aria-pressed="${catNav.ownf === k}">${l} <span class="chip-n">${n}</span></button>` : "";
        }).join("")}
      </div>`;
    }
    // Where you are: Pantry › Condiments › Jam & spreads
    const crumbs = mode === "type" && g !== "all"
      ? `<nav class="crumbs" aria-label="You are here"><button data-go="${catHash(c.id)}">${esc(c.name)}</button>
          › ${s === "all" ? `<b>${esc(g === "*" ? "Everything" : g)}</b>` : `<button data-go="${catHash(c.id, g)}">${esc(g)}</button> › <b>${esc(s === "*" ? "All" : s)}</b>`}</nav>`
      : `<span class="crumbs">${plural(items.length, "item")}</span>`;
    const nBrands = new Set(items.map(brandKey).filter(Boolean)).size;
    const nOwners = new Set(items.map(ownerKey).filter(Boolean)).size;
    return `<div class="catnav">
      <div class="seg seg-sm" role="tablist" aria-label="Show this aisle">
        <button class="seg-btn" role="tab" data-cmode="type" aria-selected="${mode === "type"}">🗂 By type</button>
        <button class="seg-btn" role="tab" data-cmode="brand" aria-selected="${mode === "brand"}">🏷 Brands <span>${nBrands}</span></button>
        <button class="seg-btn" role="tab" data-cmode="owner" aria-selected="${mode === "owner"}">🏢 Owners <span>${nOwners}</span></button>
      </div>
      ${rows}
      <div class="navrow">${crumbs}
        <span class="tools">
          <label class="sortsel"><span class="sr">Sort</span><select id="sortSel" aria-label="Sort">${SORTS.map(([k, l]) => `<option value="${k}" ${sortBy === k ? "selected" : ""}>${l}</option>`).join("")}</select></label>
          <span class="viewseg" role="group" aria-label="Show as">${VIEWS.map(([k, i, l]) => `<button data-view="${k}" aria-pressed="${view === k}" title="${l}" aria-label="${l}">${i}</button>`).join("")}</span>
        </span>
      </div>
    </div>`;
  }

  function typeRows(c, items) {
    const { group: g, sub: s } = catNav, searching = !!filters.query.trim();
    if (!items.length) return productRows(items);
    if (g === "all") {
      if (searching) return groupedRows(c, items, true);
      return `<div class="subtiles">${groupsOf(c, items).map(x => {
        const inG = items.filter(p => grp(p) === x);
        const n = SUBS[x] ? subLabels(x).filter(l => inG.some(p => subOf(p) === l)).length : 0;
        return subTile(x, inG, catHash(c.id, x), n > 1 ? n + " types" : "");
      }).join("")}
        ${subTile("Everything in " + c.name, items, catHash(c.id, "*"), "See the full list", "everything")}</div>`;
    }
    if (g === "*") return groupedRows(c, items, true);
    const inG = items.filter(p => grp(p) === g);
    if (!inG.length) return productRows([]);
    if (!SUBS[g]) return `<div class="group-title">${esc(g)} <span>${inG.length}</span></div>` + productRows(inG);
    const labels = subLabels(g).filter(l => inG.some(p => subOf(p) === l));
    if (s === "all" && !searching) {
      return `<div class="subtiles">${labels.map(l => subTile(l, inG.filter(p => subOf(p) === l), catHash(c.id, g, l))).join("")}
        ${subTile("All " + g.toLowerCase(), inG, catHash(c.id, g, "*"), "See the full list", "everything")}</div>`;
    }
    const show = s === "all" || s === "*" ? labels : [s];
    const html = show.map(l => {
      const inS = inG.filter(p => subOf(p) === l);
      return inS.length ? `<div class="group-title">${esc(l)} <span>${inS.length}</span></div>${productRows(inS)}` : "";
    }).join("");
    return html || productRows([]);
  }

  /* Brands A–Z: generic entries ("Various…", "Store brands", "Canadian goat farms") go in one pile at the end. */
  const GENERIC = /^(various|store brands|small canadian|canadian .*(farms|dairies|makers)|atlantic |windsor-essex|local )/i;
  const brandKey = p => GENERIC.test(p.brand || "") || !p.brand ? "" : p.brand.trim();
  const letterOf = b => { const ch = b.replace(/^the\s+/i, "").normalize("NFD").replace(/[^\p{L}\p{N}]/gu, "").charAt(0).toUpperCase(); return /[A-Z]/.test(ch) ? ch : "#"; };
  const sortName = b => b.replace(/^the\s+/i, "").normalize("NFD").replace(/[^\p{L}\p{N} ]/gu, "").toLowerCase();

  function ownerNote(p) {
    if (p.ownerCountry === "Canada") return `<small class="own-ok">🍁 Canadian-owned</small>`;
    if (p.usOwned) return `<small class="own-us">⚠ ${esc(p.owner)} (US)</small>`;
    return p.owner && p.owner !== "Various" ? `<small>${esc(p.owner)}${p.ownerCountry ? ` (${esc(p.ownerCountry)})` : ""}</small>` : "";
  }

  function brandRows(items) {
    if (!items.length) return productRows(items);
    const byBrand = new Map();
    for (const p of items) { const k = brandKey(p); if (!byBrand.has(k)) byBrand.set(k, []); byBrand.get(k).push(p); }
    const named = [...byBrand.keys()].filter(Boolean).sort((a, b) => {
      const la = letterOf(a), lb = letterOf(b);
      if (la !== lb) return la === "#" ? 1 : lb === "#" ? -1 : la.localeCompare(lb);
      return sortName(a).localeCompare(sortName(b));
    });
    let lastLetter = "";
    const html = named.map(b => {
      const ps = byBrand.get(b), l = letterOf(b);
      const head = l !== lastLetter ? `<div class="letter-head" id="letter-${esc(l)}">${esc(l)}</div>` : "";
      lastLetter = l;
      return `${head}<div class="group-title brand-title">${esc(b)} <span>${ps.length}</span>${ownerNote(ps[0])}</div>${productRows(ps)}`;
    }).join("");
    const generic = byBrand.get("");
    return html + (generic ? `<div class="letter-head" id="letter-generic">No brand / any brand</div>
      <p class="footnote" style="margin-top:0">Fresh foods and items sold under many names.</p>${productRows(generic)}` : "");
  }

  /* By owner: brands grouped under the company that owns them. */
  const OWNER_KINDS = [["all", "All"], ["ca", "🍁 Canadian"], ["us", "⚠ American"], ["other", "🌍 Other countries"], ["various", "Many owners"]];
  const ownerName = p => (p.owner || "").replace(/\s*\([^)]*\)/g, "").trim();
  const ownerKey = p => {
    const o = ownerName(p);
    if (!o || /^(various|unclear|several|many)/i.test(o)) return "";
    return o.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
      .replace(/\b(the|inc|ltd|limited|corp|corporation|company|co|group|canada|dairy cooperative|cooperative|co-op)\b\.?/g, "")
      .replace(/[^a-z0-9/&]+/g, " ").trim();
  };
  const ownerKind = p => !ownerKey(p) ? "various" : p.ownerCountry === "Canada" ? "ca" : (p.usOwned || p.ownerCountry === "United States") ? "us" : "other";
  const KIND_FLAG = { ca: "🍁", us: "⚠", other: "🌍", various: "" };

  function ownerRows(items) {
    const shown = catNav.ownf === "all" ? items : items.filter(p => ownerKind(p) === catNav.ownf);
    if (!shown.length) return productRows([]);
    const byOwner = new Map();
    for (const p of shown) { const k = ownerKey(p); if (!byOwner.has(k)) byOwner.set(k, []); byOwner.get(k).push(p); }
    const owners = [...byOwner.keys()].filter(Boolean).sort((a, b) => byOwner.get(b).length - byOwner.get(a).length || a.localeCompare(b));
    const section = (ps, title, kind, country) => {
      const brands = [...new Set(ps.map(brandKey).filter(Boolean))];
      return `<div class="owner-head own-${kind}">
          <div class="owner-name">${KIND_FLAG[kind] ? `<span aria-hidden="true">${KIND_FLAG[kind]}</span>` : ""}<b>${esc(title)}</b>${country ? `<small>${esc(country)}</small>` : ""}</div>
          <small class="owner-sum">${brands.length ? plural(brands.length, "brand") + " · " : ""}${plural(ps.length, "item")}${brands.length ? ": " + esc(brands.slice(0, 8).join(", ")) + (brands.length > 8 ? "…" : "") : ""}</small>
        </div>${productRows(ps)}`;
    };
    const html = owners.map(k => {
      const ps = byOwner.get(k), p0 = ps[0];
      return section(ps, ownerName(p0), ownerKind(p0), p0.ownerCountry === "Canada" ? "Canada" : p0.ownerCountry);
    }).join("");
    const rest = byOwner.get("");
    return html + (rest ? section(rest, "Many owners or no single owner", "various", "") : "");
  }

  // On phones each chip row scrolls sideways: bring the chosen chip into view.
  function showPicked() {
    document.querySelectorAll(".subnav").forEach(row => {
      const on = row.querySelector('.chip[aria-pressed="true"]');
      if (on && row.scrollWidth > row.clientWidth) row.scrollLeft = on.offsetLeft - row.clientWidth / 2 + on.offsetWidth / 2;
    });
  }

  function refreshCategory() {
    const r = parseRoute(), c = catById[r.id], res = $("#results");
    if (!c || !res) return;
    res.innerHTML = categoryResults(c);
    showPicked();
    // If the list was scrolled, jump back so the new list starts right under the bar.
    const top = res.getBoundingClientRect().top - $(".topbar").offsetHeight;
    if (top < 0) window.scrollTo(0, window.scrollY + top);
  }

  /* ---------- Farms, orchards and markets near Windsor ---------- */
  const KINDS = {
    pyo:    { icon: "🍎", label: "Pick your own" },
    stand:  { icon: "🧺", label: "Farm stand" },
    market: { icon: "🏪", label: "Farmers' market" },
    berries:{ icon: "🍓", label: "Berry farm" },
    fish:   { icon: "🐟", label: "Fish market" },
    meat:   { icon: "🥩", label: "Farm butcher" },
    maple:  { icon: "🍁", label: "Sugar bush" },
    honey:  { icon: "🍯", label: "Honey farm" }
  };
  const RANGES = [[30, "30 min"], [60, "1 hour"], [120, "2 hours"], [0, "Any distance"]];
  const placesFor = id => PLACES.filter(pl => pl.sells.includes(id));
  const inRange = pl => !near.range || pl.mins <= near.range;
  function driveTime(m) {
    if (m < 60) return m + " min";
    const h = Math.floor(m / 60), r = m % 60;
    return h + " hr" + (r ? " " + r + " min" : "");
  }
  function webLink(w) {
    if (!w) return "";
    if (/^facebook:/i.test(w)) return "https://www.facebook.com/search/top?q=" + encodeURIComponent(w.replace(/^facebook:\s*/i, ""));
    return "https://" + w.replace(/^https?:\/\//, "");
  }
  function placeCard(pl, skipId) {
    const k = KINDS[pl.kind] || KINDS.stand;
    const mapUrl = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(`${pl.name}, ${pl.address}, ${pl.town}, Ontario`);
    const has = pl.sells.filter(id => id !== skipId).map(id => productById[id]).filter(Boolean);
    const hasLabel = pl.kind === "market" ? "Look for" : skipId ? "Also has" : "Has";
    const facts = [["🗓", pl.season], ["🕘", pl.hours], ["📍", `${pl.address}, ${pl.town}`]].filter(([, v]) => v);
    return `<article class="place">
      <div class="place-head">
        <span class="place-icon" aria-hidden="true">${k.icon}</span>
        <div class="place-title">
          <h3>${esc(pl.name)}</h3>
          <div class="place-kind">${esc(k.label)} · ${esc(pl.town)}</div>
        </div>
        <div class="drive" title="Driving from downtown ${esc(HOME.name)}">
          <b>${pl.approx ? "~" : ""}${esc(driveTime(pl.mins))}</b><small>${pl.km} km</small>
        </div>
      </div>
      ${pl.about ? `<p class="place-about">${esc(pl.about)}</p>` : ""}
      <ul class="place-facts">${facts.map(([i, v]) => `<li><span aria-hidden="true">${i}</span>${esc(v)}</li>`).join("")}</ul>
      ${pl.extras.length ? `<div class="extras">${pl.extras.map(x => `<span>${esc(x)}</span>`).join("")}</div>` : ""}
      ${has.length ? `<div class="has"><span class="has-label">${hasLabel}</span>${has.slice(0, 6).map(p => `<button class="has-item" data-open="${esc(p.id)}">${thumb(p, "xs")}${esc(p.name.replace(/^Ontario /, ""))}</button>`).join("")}${has.length > 6 ? `<span class="has-more">+${has.length - 6} more</span>` : ""}</div>` : ""}
      <div class="place-actions">
        <a class="pbtn" href="${esc(mapUrl)}" target="_blank" rel="noopener">🗺 Directions</a>
        ${pl.phone ? `<a class="pbtn" href="tel:${esc(pl.phone.replace(/[^0-9]/g, ""))}">📞 Call</a>` : ""}
        ${pl.web ? `<a class="pbtn" href="${esc(webLink(pl.web))}" target="_blank" rel="noopener">${/^facebook/i.test(pl.web) ? "👍 Facebook" : "🌐 Website"}</a>` : ""}
      </div>
      <p class="source">From: ${pl.sourceUrl ? `<a href="${esc(pl.sourceUrl)}" target="_blank" rel="noopener">${esc(pl.source)}</a>` : esc(pl.source)}${pl.approx ? " · Drive time is to the town." : ""}</p>
    </article>`;
  }
  function rangeChips(pool) {
    return `<div class="chips" role="group" aria-label="How far will you drive?">
      ${RANGES.map(([v, l]) => {
        const n = pool.filter(pl => !v || pl.mins <= v).length;
        return `<button class="chip" data-range="${v}" aria-pressed="${near.range === v}">🚗 ${v ? "Under " + l : l} <span class="chip-n">${n}</span></button>`;
      }).join("")}
    </div>`;
  }
  function placeCards(pool, skipId) {
    const shown = pool.filter(inRange).sort((a, b) => a.mins - b.mins);
    if (!shown.length) {
      const next = pool.slice().sort((a, b) => a.mins - b.mins)[0];
      return `<div class="empty"><span class="big">🚗</span>Nothing this close.${next ? ` The nearest is ${esc(next.name)}, ${esc(driveTime(next.mins))} away.` : ""}<br>Try a longer drive.</div>`;
    }
    return `<div class="places">${shown.map(pl => placeCard(pl, skipId)).join("")}</div>`;
  }

  /* ---------- Grocery stores ---------- */
  const OWNERSHIP = {
    canada: { label: "Canadian-owned", short: "🍁 Canadian chain", cls: "own-ca" },
    local:  { label: "Local independent", short: "🏠 Independent", cls: "own-local" },
    us:     { label: "US-owned", short: "⚠ US-owned", cls: "own-us" }
  };
  const DAYS = { Mo: "Mon", Tu: "Tue", We: "Wed", Th: "Thu", Fr: "Fri", Sa: "Sat", Su: "Sun", PH: "Holidays" };
  function prettyHours(h) {
    if (!h) return "";
    if (/^24\/7$/.test(h.trim())) return "Open 24 hours";
    return h.replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su|PH)\b/g, d => DAYS[d]).replace(/-/g, "–").replace(/;\s*/g, " · ").replace(/,(?=\S)/g, ", ");
  }
  function storeCard(st) {
    const o = OWNERSHIP[st.ownership];
    const mapUrl = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(`${st.name}, ${st.address || ""}, ${st.town}, Ontario`);
    const mine = myStore === st.id;
    const facts = [["📍", [st.address, st.town].filter(Boolean).join(", ")], ["🕘", prettyHours(st.hours)]].filter(([, v]) => v);
    return `<article class="place store ${mine ? "mine" : ""}">
      <div class="place-head">
        <span class="place-icon ${o.cls}" aria-hidden="true">🛒</span>
        <div class="place-title">
          <h3>${esc(st.name)}${mine ? ` <span class="my-badge">⭐ My store</span>` : ""}</h3>
          <div class="place-kind">${esc(st.chain || "Independent grocer")} · ${esc(st.town)}</div>
        </div>
        <div class="drive" title="Driving from downtown ${esc(HOME.name)}"><b>${esc(driveTime(st.mins))}</b><small>${st.km} km</small></div>
      </div>
      <div class="owner-line ${o.cls}">
        <b>${o.short}</b>
        <span>${st.ownership === "local" ? "Not part of a big chain. Most are locally owned, but ask if you want to be sure." : `Owned by ${esc(st.owner)}${st.hq ? `, based in ${esc(st.hq)}` : ""}.`}</span>
      </div>
      ${st.note ? `<p class="place-about">${esc(st.note)}</p>` : ""}
      ${facts.length ? `<ul class="place-facts">${facts.map(([i, v]) => `<li><span aria-hidden="true">${i}</span>${esc(v)}</li>`).join("")}</ul>` : ""}
      <div class="place-actions">
        <a class="pbtn" href="${esc(mapUrl)}" target="_blank" rel="noopener">🗺 Directions</a>
        ${st.phone ? `<a class="pbtn" href="tel:${esc(st.phone.replace(/[^0-9+]/g, ""))}">📞 Call</a>` : ""}
        ${st.web ? `<a class="pbtn" href="${esc(st.web)}" target="_blank" rel="noopener">🌐 Website</a>` : ""}
        <button class="pbtn star" data-mystore="${esc(st.id)}">${mine ? "★ Your store" : "☆ Make this my store"}</button>
      </div>
    </article>`;
  }

  /* ---------- Ingredient watch: ingredients often from the US ---------- */
  const watchMatches = (w, p) => w.watchIn.some(t => t === p.category || t === p.category + "/" + p.group);
  const watchFor = p => WATCH.filter(w => watchMatches(w, p));
  function watchCard(w) {
    const prods = PRODUCTS.filter(p => watchMatches(w, p));
    const cats = [...new Set(w.watchIn.map(t => t.split("/")[0]))].map(id => catById[id]).filter(Boolean);
    return `<article class="watch" id="watch-${esc(w.id)}">
      <div class="watch-head">
        <span class="watch-icon" aria-hidden="true">${em(w.emoji)}</span>
        <h3>${esc(w.name)}</h3>
        ${w.iowa ? `<span class="tag iowa">🌽 Iowa crop</span>` : ""}
      </div>
      <p>${esc(w.why)}</p>
      <div class="watch-label">On the label</div>
      <div class="extras">${w.names.map(n => `<span>${esc(n)}</span>`).join("")}</div>
      <div class="watch-label">Choose instead</div>
      <p class="watch-instead">🍁 ${esc(w.instead)}</p>
      <div class="watch-label">Often found in</div>
      <div class="has">${cats.map(c => `<button class="has-item" data-cat="${c.id}"><span class="has-emoji" aria-hidden="true">${em(c.emoji)}</span>${esc(c.name)}</button>`).join("")}</div>
      <p class="watch-count">${prods.length} product${prods.length === 1 ? "" : "s"} in this app could contain it. Check their labels.</p>
    </article>`;
  }

  /* ---------- Shared pieces ---------- */
  const searchIcon = `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="M20 20l-4-4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;

  function searchBox(placeholder) {
    return `<label class="search">${searchIcon}
      <input id="search" type="search" placeholder="${esc(placeholder)}" value="${esc(filters.query)}" autocomplete="off" enterkeyhint="search">
    </label>`;
  }

  function filterChips() {
    const opts = [["all", "All"], ["verified", "🍁🍁🍁 Verified"], ["product", "🍁🍁 Product of Canada"], ["made", "🍁 Made in Canada"], ["imported", "🌍 Always imported"]];
    return `<div class="chips" role="group" aria-label="Filter">
      ${opts.map(([v, l]) => `<button class="chip" data-rating="${v}" aria-pressed="${filters.rating === v}">${l}</button>`).join("")}
      <button class="chip" data-hideus aria-pressed="${filters.hideUS}">Hide anything US</button>
    </div>`;
  }

  // Small flags: the rating's maple leaves, and ⚠ / 🇺🇸 for American owners or ingredients.
  function miniFlags(p) {
    const r = RATINGS[p.rating];
    let f = r ? `<span class="cf cf-${r.cls}" title="${esc(r.label)}">${r.icon}</span>`
      : p.ownerCountry === "Canada" ? `<span class="cf cf-verified" title="Canadian-owned">🍁</span>` : "";
    if (p.usOwned) f += `<span class="cf cf-us" title="US-owned">⚠</span>`;
    if (p.usSource) f += `<span class="cf cf-us" title="Often from the US">🇺🇸</span>`;
    return f;
  }
  const addBtn = p => `<button class="add-btn ${inList(p.id) ? "added" : ""}" data-add="${esc(p.id)}"
    aria-label="${inList(p.id) ? "On your list" : "Add to list"}">${inList(p.id) ? "✓" : "+"}</button>`;

  // On anything American-owned or American-grown: up to three Canadian swaps you can tap.
  function swapLine(p, short) {
    if (!(p.usOwned || p.usSource)) return "";
    const swaps = (p.swap || []).map(id => productById[id]).filter(q => q && isCanadianPick(q)).slice(0, short ? 2 : 3);
    if (!swaps.length) return "";
    return `<div class="swapline"><span>🍁 Try instead:</span>${swaps.map(q =>
      `<button class="swap-chip" data-open="${esc(q.id)}">${esc(mainName(q))}</button>`).join("")}</div>`;
  }

  // Slim one-line rows: photo, name, a few flags and the + button.
  function compactRows(items) {
    return `<div class="products compact">${items.map(p => `
      <div class="product prow" data-open="${esc(p.id)}" role="button" tabindex="0">
        ${thumb(p, "sm")}
        <div class="info"><div class="name">${esc(mainName(p))}</div><div class="brand">${esc(subName(p))}</div>${swapLine(p, true)}</div>
        <span class="cflags">${miniFlags(p)}</span>
        ${addBtn(p)}
      </div>`).join("")}</div>`;
  }

  // Grid of photo cards, like a store website.
  function gridRows(items) {
    return `<div class="pgrid">${items.map(p => `
      <div class="pcard" data-open="${esc(p.id)}" role="button" tabindex="0">
        ${thumb(p, "cover")}
        <div class="pcard-body">
          <div class="name">${esc(mainName(p))}</div>
          <div class="brand">${esc(subName(p))}</div>
          ${swapLine(p, true)}
          <div class="pcard-foot"><span class="cflags">${miniFlags(p)}</span>${addBtn(p)}</div>
        </div>
      </div>`).join("")}</div>`;
  }

  function productRows(items) {
    if (!items.length) {
      return `<div class="empty"><span class="big">🔍</span>Nothing matches. Try a different search or filter.</div>`;
    }
    if (view === "grid") return gridRows(items);
    if (view === "compact") return compactRows(items);
    return `<div class="products">${items.map(p => `
      <div class="product" data-open="${esc(p.id)}" role="button" tabindex="0">
        ${thumb(p)}
        <div class="info">
          <div class="name">${esc(mainName(p))}</div>
          <div class="brand">${esc(subName(p))}</div>
          ${p.province || p.season ? `<div class="where">${p.province ? `📍 ${esc(p.province)}` : ""}${p.province && p.season ? " · " : ""}${p.season ? `🗓 ${esc(p.season)}` : ""}</div>` : ""}
          ${p.origins ? `<div class="where">🌍 ${esc(p.origins)}</div>` : ""}
          ${placesFor(p.id).length ? `<div class="near">🚗 ${placesFor(p.id).length} place${placesFor(p.id).length === 1 ? "" : "s"} near ${esc(HOME.name)}</div>` : ""}
          <div class="tags">${tags(p)}</div>
          ${swapLine(p)}
        </div>
        <button class="add-btn ${inList(p.id) ? "added" : ""}" data-add="${esc(p.id)}"
          aria-label="${inList(p.id) ? "On your list" : "Add to list"}">${inList(p.id) ? "✓" : "+"}</button>
      </div>`).join("")}</div>`;
  }

  /* ---------- Pages ---------- */
  function renderBrowse() {
    setHeader('<span class="leaf" aria-hidden="true">🍁</span> O Canada', false);
    const q = filters.query.trim();
    let body;
    if (q || filters.rating !== "all" || filters.hideUS) {
      const results = PRODUCTS.filter(matches);
      body = `<div class="section-title">${results.length} result${results.length === 1 ? "" : "s"}</div>${productRows(results)}`;
    } else {
      const fact = FACTS[Math.floor(Math.random() * FACTS.length)];
      const usCount = PRODUCTS.filter(p => p.usOwned).length;
      const closest = PLACES.length ? Math.min(...PLACES.map(pl => pl.mins)) : 0;
      body = `<div class="card fact"><span class="fact-icon" aria-hidden="true">💡</span><div><b>Did you know?</b> ${esc(fact)}</div></div>
        ${PLACES.length ? `<button class="card local-banner" data-go="#/local">
          <span class="local-icon" aria-hidden="true">🍎</span>
          <span><b>Buy local near ${esc(HOME.name)}</b>
          <small>${PLACES.length} farms, orchards, fish markets and more. The closest is ${esc(driveTime(closest))} from downtown.</small></span>
          <span class="chev" aria-hidden="true">›</span>
        </button>` : ""}
        ${WATCH.length ? `<button class="card watch-banner" data-go="#/watch">
          <span class="local-icon" aria-hidden="true">🔍</span>
          <span><b>Ingredient watch</b>
          <small>${WATCH.length} ingredients that often come from the US, ${WATCH.filter(w => w.iowa).length} of them big Iowa crops. Includes an update on the Iowa lead detonation.</small></span>
          <span class="chev" aria-hidden="true">›</span>
        </button>` : ""}
        <div class="section-title">Categories · ${PRODUCTS.length} foods and brands</div>
        <div class="grid">${CATS.map(c => {
          const inCat = PRODUCTS.filter(p => p.category === c.id);
          // Food photos read better than tiny packages, so show those first.
          const ca = inCat.filter(isCanadianPick).length;
          return `<button class="cat aisle" data-cat="${c.id}">
            ${mosaic(inCat)}
            <span class="subtile-txt">
              <strong><span aria-hidden="true">${em(c.emoji)}</span> ${esc(c.name)}</strong>
              <small class="blurb">${esc(c.blurb)}</small>
              <small>${plural(inCat.length, "item")}${ca ? ` · <b class="ca">🍁 ${ca} Canadian</b>` : ""}</small>
            </span>
          </button>`;
        }).join("")}</div>
        <p class="footnote">${usCount} of these belong to American-owned companies (marked ⚠) and ${PRODUCTS.filter(p => p.usSource).length} are often grown or made in the US (marked 🇺🇸). Tap <b>Hide anything US</b> to hide them all.</p>`;
    }
    app.innerHTML = searchBox("Search brands and foods") + filterChips() + `<div id="results">${body}</div>`;
  }

  function renderCategory(id) {
    const c = catById[id];
    if (!c) return go("#/browse");
    setHeader(`${em(c.emoji)} ${esc(c.name)}`, true);
    const r = parseRoute();
    if (catNav.cat !== id) catNav.ownf = "all";
    Object.assign(catNav, { cat: id, group: r.group || "all", sub: r.sub || "all" });
    // The aisle's tips show on its front page only, not on every group and type.
    const tips = (c.tips || []).length && catNav.group === "all" ? `<details class="card tips">
        <summary>🍁 Buying Canadian ${esc(c.name.toLowerCase())}: ${c.tips.length} tips</summary>
        <ul>${c.tips.map(t => `<li>${esc(t)}</li>`).join("")}</ul>
      </details>` : "";
    app.innerHTML = searchBox(`Search ${c.name.toLowerCase()}`) + filterChips() + tips +
      `<div id="results">${categoryResults(c)}</div>`;
    showPicked();
  }

  function renderWatch() {
    setHeader("🔍 Ingredient watch", true);
    const a = WATCH_ALERT;
    app.innerHTML = `
      ${a ? `<details class="card alert" open>
        <summary>⚠ ${esc(a.title)} <span class="alert-date">${esc(a.date)}</span></summary>
        <p>${esc(a.happened)}</p>
        <div class="watch-label">What's known so far</div>
        <ul>${a.known.map(k => `<li>${esc(k)}</li>`).join("")}</ul>
        <div class="watch-label">Why it matters here</div>
        <p>${esc(a.why)}</p>
        <p class="source">Sources: ${a.sources.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`).join(" · ")}</p>
      </details>` : ""}
      <div class="card">
        <p style="margin:0">"Made in Canada" food can still use ingredients grown in the US. These are the common ones, what they're called on the ingredient list, and what to buy instead.
        Products that might contain them show a <b>🔍 Ingredients to watch</b> note in their details.</p>
      </div>
      <div class="chips" role="group" aria-label="Show">
        <button class="chip" data-watchiowa="0" aria-pressed="${!watchIowaOnly}">All ${WATCH.length}</button>
        <button class="chip" data-watchiowa="1" aria-pressed="${watchIowaOnly}">🌽 Iowa crops only ${WATCH.filter(w => w.iowa).length}</button>
      </div>
      <div class="places">${WATCH.filter(w => !watchIowaOnly || w.iowa).map(watchCard).join("")}</div>
      <p class="footnote">This is about where ingredients usually come from, not about any single product. A product can use Canadian corn, eggs or pork. The label or the company can tell you for sure.</p>`;
  }

  function localSwitch(which) {
    return `<div class="seg" role="tablist">
      <button class="seg-btn" role="tab" data-go="#/local" aria-selected="${which === "farms"}">🚜 Farms & markets <span>${PLACES.length}</span></button>
      <button class="seg-btn" role="tab" data-go="#/local/stores" aria-selected="${which === "stores"}">🛒 Grocery stores <span>${STORES.length}</span></button>
    </div>`;
  }

  function renderStores() {
    setHeader(`🛒 Stores near ${esc(HOME.name)}`, false);
    const count = k => STORES.filter(st => st.ownership === k).length;
    const pool = STORES.filter(st => storeOwner === "all" || st.ownership === storeOwner);
    const shown = pool.filter(inRange).sort((a, b) => a.mins - b.mins);
    // Group the big chains by parent company for the summary.
    const parents = {};
    STORES.filter(st => st.ownership !== "local").forEach(st => {
      const k = st.parent || st.owner;
      parents[k] = parents[k] || { n: 0, us: st.ownership === "us", chains: new Set() };
      parents[k].n++; parents[k].chains.add(st.chain);
    });
    const mine = myStore && storeById[myStore];
    app.innerHTML = `${localSwitch("stores")}
      <div class="card">
        <p style="margin:0"><b>${STORES.length} grocery stores</b> around ${esc(HOME.name)} and Essex County, and who owns them.
        ${count("canada")} belong to Canadian chains, ${count("local")} are independents and <b>${count("us")} are American-owned</b>.
        Tap <b>☆ Make this my store</b> to pin the one you shop at to your shopping list.</p>
      </div>
      <details class="card tips">
        <summary>🏢 Who owns ${esc(HOME.name)}'s grocery stores</summary>
        <ul class="owners">${Object.entries(parents).sort((a, b) => b[1].n - a[1].n).map(([k, v]) =>
          `<li class="${v.us ? "own-us" : ""}"><b>${esc(k)}</b> ${v.us ? "⚠ American" : "🍁 Canadian"} · ${v.n} store${v.n === 1 ? "" : "s"}<br><small>${esc([...v.chains].join(", "))}</small></li>`).join("")}</ul>
        <p style="font-size:13px;color:var(--muted);margin:8px 0 0">Where you shop decides where the store's profit goes. US-owned stores still sell lots of Canadian food, and Canadian stores sell American food, so check the labels either way.</p>
      </details>
      ${mine ? `<div class="card mystore-note">⭐ Your store: <b>${esc(mine.name)}</b>, ${esc(driveTime(mine.mins))} from downtown.</div>` : ""}
      ${rangeChips(pool)}
      <div class="chips" role="group" aria-label="Who owns it">
        <button class="chip" data-owner="all" aria-pressed="${storeOwner === "all"}">All</button>
        ${Object.entries(OWNERSHIP).map(([k, o]) => `<button class="chip" data-owner="${k}" aria-pressed="${storeOwner === k}">${o.short} <span class="chip-n">${count(k)}</span></button>`).join("")}
      </div>
      ${shown.length ? `<div class="places">${shown.map(storeCard).join("")}</div>`
        : `<div class="empty"><span class="big">🛒</span>No stores match. Try a longer drive or a different filter.</div>`}
      <p class="footnote">Store locations and hours come from OpenStreetMap (© OpenStreetMap contributors) and can be out of date. Owners are the parent companies as of 2026.</p>`;
  }

  function renderLocal() {
    setHeader(`📍 Near ${esc(HOME.name)}`, false);
    const kinds = [["all", "All"]].concat(Object.entries(KINDS).map(([v, k]) => [v, k.icon + " " + k.label]));
    const pool = PLACES.filter(pl => near.kind === "all" || pl.kind === near.kind);
    const regions = [...new Set(PLACES.map(pl => pl.region))];
    app.innerHTML = `${STORES.length ? localSwitch("farms") : ""}
      <div class="card local-intro">
        <p><b>${PLACES.length} farms, orchards, fish markets and farmers' markets</b> within a drive of ${esc(HOME.name)}, closest first.
        Drive times are from downtown ${esc(HOME.name)} and are rough. Pick how far you're willing to go.</p>
        <p class="local-regions">${regions.map(r => `<span>${esc(r)} <b>${PLACES.filter(pl => pl.region === r).length}</b></span>`).join("")}</p>
      </div>
      <details class="card tips">
        <summary>🗓 What's in season around ${esc(HOME.name)}</summary>
        <ul>
          <li><b>Late winter (Feb to April):</b> maple syrup. Sugar bushes boil sap when nights freeze and days thaw.</li>
          <li><b>May and June:</b> asparagus, then strawberries from early June into July.</li>
          <li><b>Spring to fall:</b> fresh Lake Erie perch and pickerel at the Wheatley fish markets. Most close for the winter.</li>
          <li><b>July and August:</b> sweet corn, peaches, cherries, blueberries and field tomatoes.</li>
          <li>Most pick-your-own orchards in Windsor-Essex open for apples in early September and run through October.</li>
          <li>Early apples like Paula Red and Ginger Gold start in August. McIntosh, Honeycrisp and Gala come in September. Empire, Spartan, Ambrosia and Northern Spy finish the season in October.</li>
          <li>Farm stands sell stored Ontario apples into winter, and the Sarnia Farmers' Market runs all year.</li>
          <li>Bring cash. Many small farm stands don't take cards.</li>
          <li>Hours change with the weather and the crop. Call before you drive out, especially for the longer trips.</li>
        </ul>
      </details>
      ${rangeChips(pool)}
      <div class="chips" role="group" aria-label="Type of place">
        ${kinds.map(([v, l]) => `<button class="chip" data-kind="${v}" aria-pressed="${near.kind === v}">${l}</button>`).join("")}
      </div>
      ${placeCards(pool)}
      <p class="footnote">Most Windsor-Essex orchards and stands are from Tourism Windsor Essex's Fall 2026 Pick Your Own guide. The fish markets, butcher, honey and maple farms are from Tourism Windsor Essex listings and producer associations. The rest are from local tourism listings. None have been checked in person yet.</p>`;
  }

  /* ---------- Shopping list builder: turn typed words into foods ---------- */
  const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9%\s-]/g, " ");
  // Simple plural → singular so "tomatoes" finds "tomato" (the same rule runs on both sides).
  const sing = w => w.length < 4 || /(ss|us|is)$/.test(w) ? w
    : w.replace(/ies$/, "y").replace(/(oes|ches|shes|xes)$/, m => m.slice(0, -2)).replace(/s$/, "");
  const SYN = { pierogy: "perogy", pierogi: "perogy", perogi: "perogy", yoghurt: "yogurt", catsup: "ketchup", veggie: "vegetable", veg: "vegetable" };
  const words = s => norm(s).split(/[\s-]+/).filter(Boolean).map(sing).map(w => SYN[w] || w);
  const FILLER = new Set(["fresh", "organic", "some", "a", "an", "the", "of", "and", "for", "bag", "box", "pack", "lb", "kg", "g",
    "dozen", "x", "bunch", "can", "jar", "bottle", "few", "big", "small", "large", "medium", "cut", "pound"]);
  // Words that mean a processed version. Skip those unless the person typed them.
  const PROCESSED = new Set(["canned", "juice", "chip", "sauce", "frozen", "dried", "soup", "candy", "ketchup", "paste", "powder",
    "snack", "sprout", "seed", "flour", "oil", "cereal", "bar", "drink", "mix", "imported", "winter", "cake", "pie", "salad",
    "spread", "pickle", "jam", "fry", "tart", "cracker", "cookie", "patty", "bagel", "pudding", "smoked", "deli", "kit", "baby", "puree", "free", "gluten"]);
  const INDEX = PRODUCTS.map(p => ({
    p, name: new Set(words(p.name)), len: words(p.name).length,
    brand: new Set(isGeneric(p) ? [] : words(p.brand)),
    group: new Set(words((p.group || "") + " " + (catById[p.category] ? catById[p.category].name : "")))
  }));
  const month = new Date().getMonth() + 1;
  // Common shopping words that should go straight to the Canadian version.
  const ALIASES = [
    [/\b(pork|ham|pork chops?|spare ?ribs?|back ?ribs?|pork shoulder|pork belly)\b/, "canadian-pork"],
    [/\b(steaks?|sirloin|rib ?eye|striploin|strip loin|tenderloin|brisket|roasts?|ground beef|hamburger|beef|chuck|flank|skirt|short ribs?|stew meat|prime rib|t-bone)\b/, "canadian-beef"],
    [/^(whole )?chicken( breasts?| thighs?| legs?| drumsticks?| wings?)?$/, "canadian-chicken"],
    [/^(ground )?turkey( breasts?)?$/, "canadian-turkey"],
    [/^(free run |free range |brown |white |large )?eggs?$/, "canadian-eggs"],
    [/^((2|1|3\.25)%|skim|whole|homo|homogenized|chocolate|lactose free)? ?milk$/, "canadian-milk"],
    [/^(salted |unsalted )?butter$/, "gay-lea"],
    [/^(dry |dried |black |kidney |pinto |navy |white |red )?beans$/, "dry-beans"],
    [/^(lamb|lamb chops?|leg of lamb)$/, "lamb"],
    [/^(fish|perch|pickerel|walleye)$/, "lake-erie-perch"],
    [/^salmon$/, "bc-salmon"],
    [/^(white |brown |basmati |jasmine |long grain )?rice$/, "rice"],
    [/^bananas?$/, "bananas"],
    [/^apples?$/, "apples"],
    [/^(white |brown |granulated |icing |cane )?sugar$/, "lantic"],
    [/^(oatmeal|oats|rolled oats|quick oats|steel cut oats)$/, "canadian-oats"],
    [/^(hot ?dogs?|wieners?|franks?)$/, "schneiders"],
    [/^frozen (fruit|berries|blueberries|mixed berries)$/, "oxford-blueberries"],
    [/^(tomato|tomatoes)$/, () => month >= 7 && month <= 10 ? "field-tomatoes" : "greenhouse-veg"],
    [/^(cucumbers?|english cucumbers?)$/, () => month >= 7 && month <= 9 ? "field-cucumbers" : "greenhouse-veg"],
    [/^(peppers?|bell peppers?|sweet peppers?)$/, () => month >= 8 && month <= 10 ? "field-peppers" : "greenhouse-veg"]
  ];
  function rankMatches(text) {
    const qs = words(text).filter(w => !FILLER.has(w));
    if (!qs.length) return [];
    const res = [];
    for (const e of INDEX) {
      let s = 0, hit = 0;
      for (const w of qs) {
        if (e.name.has(w)) { s += 10; hit++; }
        else if (e.brand.has(w)) { s += 9; hit++; }
        else if (e.group.has(w)) { s += 4; hit++; }
        else if (w.length >= 4 && [...e.name].some(n => n.startsWith(w) || (n.length >= 5 && w.startsWith(n)))) { s += 6; hit++; }
        else s -= 7;
      }
      if (!hit || s <= 0) continue;
      for (const n of e.name) if (PROCESSED.has(n) && !qs.includes(n)) s -= 4;
      s -= Math.max(0, e.len - qs.length) * 0.4;
      const p = e.p;
      if (isGeneric(p)) s += 1.5;
      if (p.rating === "verified" || p.rating === "product") s += 2; else if (p.rating === "made") s += 1; else if (p.rating === "imported") s -= 1;
      if (p.usOwned || p.usSource) s -= 1.5;
      if (p.category === "restaurants") s -= 8;
      res.push([s, p]);
    }
    return res.sort((a, b) => b[0] - a[0]).map(r => r[1]);
  }
  function matchItem(text) {
    const t = norm(text).replace(/\s+/g, " ").trim();
    const ranked = rankMatches(text);
    if (!/jerky|canned|soup|broth|stock|patt|dinner|\bmeals?\b|sauce|chips|baby/.test(t)) {
      for (const [re, id] of ALIASES) {
        const pid = typeof id === "function" ? id() : id;
        if (re.test(t) && productById[pid]) return [productById[pid], ...ranked.filter(p => p.id !== pid)];
      }
    }
    return ranked;
  }
  // "1. 2 lbs ground beef" → "ground beef"
  function parseList(raw) {
    return String(raw || "").split(/\n|,|;|•/)
      .map(s => s.replace(/^\s*([-*•▪◦>]|\d+[.)]|\[ ?x? ?\])\s*/i, "")
        .replace(/^\s*\d+(\.\d+)?\s*(x|lbs?|kg|g|pounds?|oz|dozen|bags?|cans?|packs?|boxes|box|bunch(es)?|jars?)?\.?\s+(of\s+)?/i, "")
        .replace(/\s+/g, " ").trim())
      .filter(s => s.length > 1).slice(0, 80);
  }
  const pretty = s => s.charAt(0).toUpperCase() + s.slice(1);
  const newUid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  /* ---------- Where to buy each item ---------- */
  const STORE_KIND = st => /butcher/i.test(st.chain) ? "butcher" : /produce/i.test(st.chain) ? "produce" : /bulk barn/i.test(st.chain) ? "bulk"
    : /independent/i.test(st.chain || "Independent") ? "grocer" : "full";
  const LOC_KIND = {
    full:    { icon: "🛒", label: "Supermarket" },
    grocer:  { icon: "🧺", label: "Independent grocer" },
    butcher: { icon: "🥩", label: "Butcher" },
    produce: { icon: "🥕", label: "Produce market" },
    bulk:    { icon: "🥜", label: "Bulk food store" }
  };
  // Store brands are only sold by their own chains.
  const STORE_BRANDS = {
    "presidents-choice": /superstore|no frills|zehrs|wholesale club|valu-mart|loblaw|independent/i,
    "compliments": /sobeys|freshco|foodland/i,
    "selection": /metro|food basics/i,
    "great-value": /walmart/i,
    "kirkland": /costco/i,
    "irresistibles": /metro|food basics|shoppers/i,
    "giant-tiger": /giant tiger/i,
    "western-family": /^$/, "co-op-gold": /^$/
  };
  const LOCS = STORES.map(st => {
    const kind = STORE_KIND(st);
    return { key: "s" + st.id, store: st, kind, icon: LOC_KIND[kind].icon, name: st.name, sub: st.chain || "Independent grocer",
      town: st.town, own: st.ownership, lat: st.lat, lng: st.lng, mins: st.mins, km: st.km, address: st.address, phone: st.phone };
  }).concat(PLACES.map(pl => {
    const k = KINDS[pl.kind] || KINDS.stand;
    return { key: "p" + pl.id, place: pl, kind: "farm", icon: k.icon, name: pl.name, sub: k.label, town: pl.town, own: "local",
      lat: pl.lat, lng: pl.lng, mins: pl.mins, km: pl.km, approx: pl.approx, season: pl.season, address: pl.address, phone: pl.phone };
  }));
  const NO_STORE = { alcohol: true, restaurants: true };
  function carries(loc, item) {
    const p = item.productId && productById[item.productId];
    const cat = p ? p.category : item.section;
    if (loc.place) return !!p && loc.place.sells.includes(p.id);
    if (NO_STORE[cat]) return false;
    if (p && STORE_BRANDS[p.id]) return STORE_BRANDS[p.id].test(loc.sub + " " + loc.name);
    if (loc.kind === "full") return true;
    if (!p) return false;
    if (loc.kind === "grocer") return cat !== "meat" && cat !== "deli";
    if (loc.kind === "butcher") return (cat === "meat" && p.group !== "Fish & seafood") || cat === "deli";
    if (loc.kind === "produce") return cat === "produce";
    if (loc.kind === "bulk") return cat === "snacks" || (cat === "pantry" && !["Baby food", "Vitamins & supplements", "Canned fish", "Canned meat", "Store brands", "Breakfast"].includes(p.group));
    return false;
  }

  let here = store.get("here", null);                 // { lat, lng } if the person shared their location
  let skipUSStores = store.get("skipUSStores", false);
  let openLoc = null;                                  // which item's location list is open
  let pickFor = null;                                  // which item is showing other matches
  let listView = "list";                               // phones: "list" or "loc"
  function haversine(a, b) {
    const r = x => x * Math.PI / 180, dLat = r(b.lat - a.lat), dLng = r(b.lng - a.lng);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.sqrt(h));
  }
  function distOf(loc) {
    if (!here || loc.lat == null) return { mins: loc.mins, km: loc.km, approx: !!loc.approx };
    const km = haversine(here, loc) * 1.3;   // roads aren't straight
    return { km: km < 10 ? Math.round(km * 10) / 10 : Math.round(km), mins: Math.max(1, Math.round(km / 50 * 60 + 2)), approx: true };
  }
  const mapsUrl = l => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(`${l.name}, ${l.address || ""}, ${l.town}, Ontario`);
  const subTown = l => (l.sub && l.sub !== l.name ? l.sub + " · " : "") + l.town;
  const NEON = `<span class="neon-check" aria-label="Has everything on your list">✓</span>`;
  function ownBadge(l) {
    if (l.kind === "farm") return `<span class="own-pill own-local">🚜 Local farm</span>`;
    const o = OWNERSHIP[l.own];
    return o ? `<span class="own-pill ${o.cls}">${o.short}</span>` : "";
  }
  function miniTags(p) {
    const r = RATINGS[p.rating];
    let h = r ? `<span class="tag ${r.cls}">${r.icon} ${r.label}</span>` : "";
    if (!r && p.ownerCountry === "Canada") h += `<span class="tag verified">🍁 Canadian-owned</span>`;
    if (p.usOwned) h += `<span class="tag warn">⚠ US-owned</span>`;
    if (p.usSource) h += `<span class="tag warn">🇺🇸 Often from the US</span>`;
    return h;
  }

  function listCard(i) {
    const p = i.productId && productById[i.productId];
    const typed = i.q || i.name;
    const alts = pickFor === i.uid ? matchItem(typed).filter(x => x.id !== i.productId).slice(0, 6) : [];
    return `<div class="lcard ${i.done ? "done" : ""} ${pickFor === i.uid ? "picking" : ""}">
      <label class="lcheck" aria-label="Got ${esc(typed)}"><input type="checkbox" data-toggle="${i.uid}" ${i.done ? "checked" : ""}><span class="box" aria-hidden="true"></span></label>
      ${thumb(p || { category: i.section }, "")}
      <div class="lmain">
        <b class="ltyped">${esc(typed)}</b>
        ${p ? `<button class="lmatch" data-open="${esc(p.id)}">${esc(mainName(p))}${subName(p) && subName(p) !== typed ? ` <span>· ${esc(subName(p))}</span>` : ""}</button>
          <div class="ltags">${miniTags(p)}</div>`
          : `<span class="lnomatch">Not in the catalog yet. Supermarkets usually carry it.</span>`}
      </div>
      <div class="lact">
        <button class="lchange" data-pick="${i.uid}" aria-expanded="${pickFor === i.uid}">${pickFor === i.uid ? "Done" : "Change"}</button>
        <button class="remove" data-remove="${i.uid}" aria-label="Remove ${esc(typed)}">×</button>
      </div>
      ${pickFor === i.uid ? `<div class="alts">
        <span class="alts-label">Did you mean:</span>
        ${alts.map(a => `<button class="alt" data-choose="${i.uid}" data-pid="${esc(a.id)}">${thumb(a, "xs")}<span><b>${esc(mainName(a))}</b><small>${esc(subName(a))}</small></span>${RATINGS[a.rating] ? `<em>${RATINGS[a.rating].icon}</em>` : ""}${a.usOwned || a.usSource ? `<em class="us">⚠</em>` : ""}</button>`).join("")}
        <button class="alt plain" data-choose="${i.uid}" data-pid="">✍️ Keep it as "${esc(typed)}"</button>
      </div>` : ""}
    </div>`;
  }

  function locLine(l, n, allKeys) {
    const d = l.d, all = allKeys.has(l.key);
    return `<div class="locline ${all ? "all" : ""}">
      <span class="rank">${n}</span>
      <span class="loc-ic" aria-hidden="true">${l.icon}</span>
      <span class="loc-txt"><b>${esc(l.name)}</b><small>${esc(subTown(l))}${l.season ? ` · 🗓 ${esc(l.season)}` : ""}</small>${ownBadge(l)}</span>
      <span class="loc-time"><b>${d.approx ? "~" : ""}${esc(driveTime(d.mins))}</b><small>${d.km} km</small></span>
      ${all ? NEON : ""}
      <a class="loc-go" href="${esc(mapsUrl(l))}" target="_blank" rel="noopener" aria-label="Directions to ${esc(l.name)}">🗺</a>
    </div>`;
  }

  function locPanel(todo) {
    const pool = LOCS.filter(l => !skipUSStores || l.own !== "us").map(l => Object.assign({}, l, { d: distOf(l) }))
      .sort((a, b) => a.d.mins - b.d.mins || a.d.km - b.d.km);
    const buyable = todo.filter(i => !NO_STORE[i.section]);
    const allIn = buyable.length ? pool.filter(l => buyable.every(i => carries(l, i))) : [];
    const allKeys = new Set(allIn.map(l => l.key));
    const rows = todo.map(i => ({ i, locs: pool.filter(l => carries(l, i)) }))
      .sort((a, b) => (a.locs[0] ? a.locs[0].d.mins : 1e9) - (b.locs[0] ? b.locs[0].d.mins : 1e9));
    const from = here ? "from you" : `from downtown ${esc(HOME.name)}`;
    const usCount = LOCS.filter(l => l.own === "us").length;
    const mine = myStore && pool.find(l => l.store && l.store.id === myStore);
    const best = allIn[0];

    let hero = "";
    if (!todo.length) hero = `<div class="loc-empty">Add items to see where to get them.</div>`;
    else if (best) hero = `<div class="allin">
        <div class="allin-top"><span class="allin-badge">${NEON} Has everything</span><span class="allin-count">${buyable.length} of ${buyable.length} items</span></div>
        <div class="allin-main">
          <span class="loc-ic big" aria-hidden="true">${best.icon}</span>
          <div class="loc-txt"><b>${esc(best.name)}</b><small>${esc(subTown(best))}</small>${ownBadge(best)}</div>
          <div class="loc-time big"><b>${best.d.approx ? "~" : ""}${esc(driveTime(best.d.mins))}</b><small>${best.d.km} km</small></div>
        </div>
        <div class="allin-actions">
          <a class="pbtn" href="${esc(mapsUrl(best))}" target="_blank" rel="noopener">🗺 Directions</a>
          ${best.phone ? `<a class="pbtn" href="tel:${esc(best.phone.replace(/[^0-9+]/g, ""))}">📞 Call</a>` : ""}
        </div>
        ${allIn.length > 1 ? `<div class="allin-more"><span>Also has everything:</span>${allIn.slice(1, 5).map(l => `<a href="${esc(mapsUrl(l))}" target="_blank" rel="noopener" class="allin-chip">${NEON}${esc(l.name)} <small>${l.d.approx ? "~" : ""}${esc(driveTime(l.d.mins))}</small></a>`).join("")}</div>` : ""}
      </div>`;
    else if (buyable.length) hero = `<div class="noall">🧭 No single place has all ${buyable.length} items. Here's the closest spot for each one.</div>`;

    const mineNote = mine && buyable.length ? (() => {
      const n = buyable.filter(i => carries(mine, i)).length;
      return `<div class="mine-note ${n === buyable.length ? "ok" : ""}">⭐ Your store, <b>${esc(mine.name)}</b>, ${n === buyable.length ? "has everything" : `has ${n} of ${buyable.length} items`}.</div>`;
    })() : "";

    return `<section class="lp-loc ${listView === "loc" ? "show" : ""}" aria-label="Locations">
      <div class="lp-head">
        <h2>📍 Locations</h2>
        <span class="lp-sub">Closest first, ${from}</span>
      </div>
      <div class="loc-tools">
        ${here ? `<button class="tool on" data-unlocate>📍 Using your location · Reset</button>` : `<button class="tool" data-locate>📍 Use my location</button>`}
        <button class="tool ${skipUSStores ? "on" : ""}" data-skipus aria-pressed="${skipUSStores}">🍁 Skip US-owned stores <span>${usCount}</span></button>
      </div>
      ${hero}${mineNote}
      ${rows.length ? `<div class="loc-rows">${rows.map(({ i, locs }) => {
        const p = i.productId && productById[i.productId];
        const near1 = locs[0], open = openLoc === i.uid;
        let right;
        if (near1) right = `<button class="loc-near ${allKeys.has(near1.key) ? "all" : ""}" data-loc="${i.uid}" aria-expanded="${open}">
            <span class="loc-ic" aria-hidden="true">${near1.icon}</span>
            <span class="loc-txt"><small class="lbl">Closest</small><b>${esc(near1.name)}</b><small>${esc(subTown(near1))}</small></span>
            <span class="loc-time"><b>${near1.d.approx ? "~" : ""}${esc(driveTime(near1.d.mins))}</b><small>${near1.d.km} km</small></span>
            ${allKeys.has(near1.key) ? NEON : ""}
            <span class="chev" aria-hidden="true">▾</span>
          </button>`;
        else if (i.section === "alcohol") right = `<div class="loc-near none">🍷 LCBO, The Beer Store and many grocery stores. Not mapped in the app yet.</div>`;
        else if (i.section === "restaurants") right = `<div class="loc-near none">🍔 That's a restaurant. Tap it on the left to read about it.</div>`;
        else right = `<div class="loc-near none">🤷 No place in the app sells this yet.</div>`;
        return `<div class="locrow ${open ? "open" : ""}">
          <div class="locrow-item">${thumb(p || { category: i.section }, "sm")}<span><b>${esc(i.q || i.name)}</b><small>${locs.length ? `${locs.length} place${locs.length === 1 ? "" : "s"}` : ""}</small></span></div>
          ${right}
          ${open && locs.length ? `<div class="loc-more">
            <div class="loc-more-head">Closest places for <b>${esc(i.q || i.name)}</b></div>
            ${locs.slice(0, 8).map((l, n) => locLine(l, n + 1, allKeys)).join("")}
            ${locs.length > 8 ? `<p class="loc-more-foot">+ ${locs.length - 8} more farther away</p>` : ""}
          </div>` : ""}
        </div>`;
      }).join("")}</div>` : ""}
      <p class="footnote">The app doesn't see live stock. It goes by the kind of store: supermarkets carry almost everything, small independent grocers carry everything but fresh meat (some do have a meat counter), butchers carry meat, produce markets carry fruit and vegetables, Bulk Barn carries pantry food and snacks, and farms carry what they grow (in season). Call ahead for special cuts like skirt steak. ${here ? "Distances from you are straight-line estimates." : "Drive times are from downtown " + esc(HOME.name) + "."}</p>
    </section>`;
  }

  function renderList() {
    setHeader("Shopping list", false);
    const todo = list.filter(i => !i.done);
    const doneCount = list.length - todo.length;
    const pct = list.length ? Math.round(doneCount / list.length * 100) : 0;
    let body;
    if (!list.length) {
      body = `<div class="empty"><span class="big">🛒</span>Your list is empty.<br>Type what you need above, or tap <b>+</b> on any product.</div>`;
    } else {
      let step = 0;
      body = layout.map(sec => {
        const items = list.filter(i => i.section === sec);
        if (!items.length) return "";
        step++;
        const s = sectionInfo(sec);
        return `<div class="aisle">
          <h3><span class="step">${step}</span>${em(s.emoji)} ${esc(s.name)} <span class="aisle-n">${items.filter(i => !i.done).length}</span></h3>
          <div class="lcards">${items.map(listCard).join("")}</div>
        </div>`;
      }).join("");
      body += `<div class="list-foot">
        ${doneCount ? `<button class="btn secondary" data-clear-done>Clear ${doneCount} checked item${doneCount === 1 ? "" : "s"}</button>` : ""}
        <button class="link-btn danger" data-clear-all>Start a new list</button>
      </div>`;
    }
    app.innerHTML = `
      <form class="builder" id="buildForm">
        <div class="builder-head">
          <h2>✍️ What do you need?</h2>
          <span>One item per line, or separate them with commas. We'll find the Canadian version and where to buy it.</span>
        </div>
        <textarea id="bulkItems" rows="${list.length ? 3 : 7}" placeholder="${list.length ? "Add more items…" : "tomatoes\npotatoes\nrice\nbeans\ncarrots\nskirt steak\nfrozen fruit"}" aria-label="Your shopping list"></textarea>
        <div class="builder-foot">
          <span class="hint">Amounts like "2 lbs" are skipped.</span>
          <button type="submit" class="build-btn">${list.length ? "Add to my list" : "Build my list"} ✨</button>
        </div>
      </form>
      ${list.length ? `<div class="lp-switch" role="tablist">
        <button role="tab" data-lview="list" aria-selected="${listView === "list"}">📝 My list <span>${todo.length}</span></button>
        <button role="tab" data-lview="loc" aria-selected="${listView === "loc"}">📍 Locations</button>
      </div>` : ""}
      <div class="lp ${list.length ? "" : "solo"}">
        <section class="lp-list ${listView === "list" ? "show" : ""}" aria-label="Your list">
          ${list.length ? `<div class="lp-head">
            <h2>📝 My list</h2>
            <span class="lp-sub">${doneCount} of ${list.length} in the cart</span>
          </div>
          <div class="progress" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><span style="width:${pct}%"></span></div>
          <div class="store-bar">
            <span>In the order you walk the store</span>
            <button class="link-btn" data-go="#/list/layout">Edit store order</button>
          </div>` : ""}
          ${body}
        </section>
        ${list.length ? locPanel(todo) : ""}
      </div>`;
  }

  function keepScroll(fn) { const y = window.scrollY, lp = document.querySelector(".lp-loc"), ly = lp ? lp.scrollTop : 0; fn(); window.scrollTo(0, y); const lp2 = document.querySelector(".lp-loc"); if (lp2) lp2.scrollTop = ly; }

  function renderLayout() {
    setHeader("Store order", true);
    app.innerHTML = `
      <p style="margin-top:0;color:var(--muted)">Put the sections in the order you walk through your store. Your list will follow this order.</p>
      <ol class="layout-list">${layout.map((id, i) => {
        const s = sectionInfo(id);
        return `<li>
          <span class="n">${i + 1}</span>
          <span class="lbl">${em(s.emoji)} ${esc(s.name)}</span>
          <button class="move" data-move="${i}" data-dir="-1" aria-label="Move ${esc(s.name)} up" ${i === 0 ? "disabled" : ""}>↑</button>
          <button class="move" data-move="${i}" data-dir="1" aria-label="Move ${esc(s.name)} down" ${i === layout.length - 1 ? "disabled" : ""}>↓</button>
        </li>`;
      }).join("")}</ol>
      <button class="btn secondary" data-reset-layout>Reset to typical store order</button>`;
  }

  function renderScan() {
    setHeader("Scan a barcode", false);
    app.innerHTML = `
      <div class="card hero">
        <div class="big" aria-hidden="true">📷</div>
        <h2>Coming soon</h2>
        <p>Point your camera at a barcode in the store to see where a product is made and who owns it.</p>
        <p style="color:var(--muted);font-size:14px">The barcode scanner is planned for the next phase.</p>
      </div>`;
  }

  function renderAbout() {
    setHeader("About", false);
    app.innerHTML = `
      <div class="card">
        <h2>What the ratings mean</h2>
        <div class="legend">
          ${Object.values(RATINGS).map(r => `<div><span class="tag ${r.cls}">${r.icon} ${r.label}</span><p>${esc(r.about)}</p></div>`).join("")}
          <div><span class="tag warn">⚠ US-owned</span><p>Made in Canada, but the brand is owned by an American company.</p></div>
          <div><span class="tag warn">🇺🇸 Often from the US</span><p>Always imported, and the US is one of the usual sources. Read the label for the country.</p></div>
          <div><span class="tag check">Needs checking</span><p>Not confirmed against the label yet. Check the package before you buy.</p></div>
        </div>
      </div>
      <div class="card">
        <h2>"Product of Canada" vs "Made in Canada"</h2>
        <p><b>Product of Canada</b> means all or nearly all of the ingredients, processing and labour are Canadian.</p>
        <p><b>Made in Canada from domestic and imported ingredients</b> means it was made here, but some ingredients came from elsewhere.</p>
        <p>The barcode number doesn't tell you where food was made. Always check the label.</p>
      </div>
      <div class="card">
        <h2>Please note</h2>
        <p>Product info is researched in good faith but can be wrong or go out of date when companies change suppliers or owners. Always check the package.</p>
        <p style="color:var(--muted);font-size:14px">Your shopping list is saved on this device only.</p>
      </div>
      <div class="card">
        <h2>Local farm info</h2>
        <p>Farms in Windsor-Essex come from Tourism Windsor Essex's <a href="https://www.visitwindsoressex.com/places/self-guided-pick-your-own-pyo-farm-tour/" target="_blank" rel="noopener">Fall 2026 Pick Your Own guide</a>. Farms farther away come from Chatham-Kent, Sarnia-Lambton and London tourism listings.</p>
        <p>Drive times are worked out with <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> data (© OpenStreetMap contributors) and are rough. Call ahead, because hours change with the season.</p>
      </div>
      <div class="card">
        <h2>Photo credits</h2>
        <p>Package photos come from <a href="https://world.openfoodfacts.org" target="_blank" rel="noopener">Open Food Facts</a>, a free food database built by volunteers, under the <a href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noopener">CC BY-SA 3.0</a> licence. Packaging may have changed since a photo was taken.</p>
        <ul class="credits">${PRODUCTS.filter(p => p.image && p.imageCredit && !/open food facts/i.test(p.imageCredit))
          .map(p => `<li>${esc(mainName(p))}: ${esc(p.imageCredit)}</li>`).join("")}</ul>
      </div>`;
  }

  /* ---------- Product detail sheet ---------- */
  let openId = null;
  function openProduct(id) {
    const p = productById[id];
    if (!p) return;
    openId = id;
    const r = RATINGS[p.rating];
    const rows = [
      ["Category", sectionInfo(p.category).name + (p.group ? " · " + p.group : "")],
      ["Owned by", p.owner],
      ["Owner's country", p.ownerCountry],
      ["Where it's from", p.province],
      ["Usually from", p.origins],
      ["In season", p.season],
      ["Last checked", p.checked || "Not yet"]
    ].filter(([, v]) => v);
    const swaps = (p.swap || []).map(s => productById[s]).filter(Boolean);
    const spots = placesFor(p.id);
    const watches = watchFor(p);
    const sheet = $("#sheet");
    sheet.innerHTML = `
      <div class="grip"></div>
      <div class="sheet-head">
        ${thumb(p, "lg")}
        <div>
          <h2 id="sheetTitle">${esc(mainName(p))}</h2>
          <p class="brand">${esc(subName(p))}</p>
        </div>
      </div>
      <div class="tags" style="display:flex;flex-wrap:wrap;gap:6px">${tags(p)}</div>
      ${p.usOwned ? `<div class="warning"><span aria-hidden="true">⚠</span><span>This brand is owned by <b>${esc(p.owner)}</b>, an American company, even though the product is made in Canada.</span></div>` : ""}
      ${r ? `<p class="note" style="color:var(--muted)">${esc(r.about)}</p>` : ""}
      <dl class="facts">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
      ${p.note ? `<p class="note">${esc(p.note)}</p>` : ""}
      ${p.lookFor ? `<div class="lookfor"><b>🔎 What to look for</b><p>${esc(p.lookFor)}</p></div>` : ""}
      ${watches.length ? `<div class="watchbox">
        <b>🔍 Ingredients to watch</b>
        <p>Products like this often contain ingredients that can come from the US. Check the label for:</p>
        <div class="has">${watches.map(w => `<button class="has-item" data-go="#/watch" data-watch="${esc(w.id)}"><span class="has-emoji" aria-hidden="true">${em(w.emoji)}</span>${esc(w.names[0])}${w.iowa ? ` <span class="iowa-mini">Iowa</span>` : ""}</button>`).join("")}</div>
        ${watches.some(w => w.iowa) ? `<p class="watch-iowa"><span class="iowa-mini">Iowa</span> = one of Iowa's biggest crops. <a href="#/watch">Read the Iowa lead detonation update</a>.</p>` : ""}
      </div>` : ""}
      ${swaps.length ? `<div class="section-title">🍁 Canadian-owned instead</div>${productRows(swaps)}` : ""}
      ${spots.length ? `<div class="section-title">🚗 Where to get it near ${esc(HOME.name)} <span class="muted">${spots.length}</span></div>
        <p class="note" style="color:var(--muted);margin-top:0">Closest first. Drive times are from downtown ${esc(HOME.name)}.</p>
        ${rangeChips(spots)}${placeCards(spots, p.id)}` : ""}
      ${p.source ? `<p class="source">Source: <a href="${esc(p.source)}" target="_blank" rel="noopener">${esc(p.source)}</a></p>` : ""}
      ${p.image && p.imageCredit ? `<p class="source">Photo: ${esc(p.imageCredit)}</p>` : ""}
      <button class="btn" data-add="${esc(p.id)}">${inList(p.id) ? "✓ On your list" : "Add to shopping list"}</button>
      <button class="btn secondary" data-close>Close</button>`;
    $("#sheetBackdrop").hidden = false;
    sheet.hidden = false;
    sheet.scrollTop = 0;
  }
  function closeSheet() { $("#sheet").hidden = true; $("#sheetBackdrop").hidden = true; }

  /* ---------- Actions ---------- */
  function addProduct(id) {
    const p = productById[id];
    if (!p) return;
    if (inList(id)) {
      list = list.filter(i => i.productId !== id);
      toast("Removed from list");
    } else {
      list.push({ uid: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), productId: id, name: mainName(p), section: p.category, done: false });
      toast("Added to list");
    }
    saveList();
  }

  function refreshResults() {
    const r = parseRoute();
    if (r.page === "browse") renderBrowse();
    else if (r.page === "category") renderCategory(r.id);
    else render();
  }

  app.addEventListener("input", e => {
    if (e.target.id === "search") {
      filters.query = e.target.value;
      // Only redraw the results so the keyboard stays open
      const r = parseRoute();
      const items = PRODUCTS.filter(p => (r.page !== "category" || p.category === r.id) && matches(p));
      const res = $("#results");
      if (r.page === "browse" && !filters.query.trim() && filters.rating === "all" && !filters.hideUS) {
        renderBrowse(); const s = $("#search"); s.focus();
      } else if (res) {
        res.innerHTML = r.page === "category" && catById[r.id]
          ? categoryResults(catById[r.id])
          : `<div class="section-title">${items.length} result${items.length === 1 ? "" : "s"}</div>` + productRows(items);
      }
    }
  });

  app.addEventListener("submit", e => {
    if (e.target.id === "buildForm") {
      e.preventDefault();
      const box = $("#bulkItems");
      const lines = parseList(box.value);
      if (!lines.length) { box.focus(); return toast("Type at least one item"); }
      let added = 0, matched = 0;
      for (const line of lines) {
        const typed = pretty(line);
        if (list.some(i => !i.done && (i.q || i.name).toLowerCase() === typed.toLowerCase())) continue;
        const m = matchItem(line)[0];
        list.push({ uid: newUid(), productId: m ? m.id : null, name: m ? mainName(m) : typed, q: typed, section: m ? m.category : "other", done: false });
        added++; if (m) matched++;
      }
      saveList();
      listView = "list";
      renderList();
      toast(added ? `Added ${added} item${added === 1 ? "" : "s"}${matched < added ? `, ${added - matched} not in the catalog` : ""}` : "Already on your list");
    }
  });

  app.addEventListener("change", e => {
    if (e.target.id === "sortSel") {
      sortBy = e.target.value; store.set("sortBy", sortBy);
      const y = window.scrollY; refreshCategory(); window.scrollTo(0, y);
      return;
    }
    const t = e.target.dataset.toggle;
    if (t) {
      const item = list.find(i => i.uid === t);
      if (item) { item.done = e.target.checked; saveList(); keepScroll(renderList); }
    }
  });

  document.addEventListener("click", e => {
    const el = e.target.closest("[data-add],[data-open],[data-cat],[data-cmode],[data-ownf],[data-view],[data-letter],[data-rating],[data-hideus],[data-go],[data-remove],[data-clear-done],[data-move],[data-reset-layout],[data-close],[data-range],[data-kind],[data-watchiowa],[data-owner],[data-mystore],[data-loc],[data-pick],[data-choose],[data-skipus],[data-locate],[data-unlocate],[data-lview],[data-clear-all],.tab");
    if (!el) {
      if (e.target.id === "sheetBackdrop") closeSheet();
      return;
    }
    const d = el.dataset;
    if (d.add !== undefined) {
      e.stopPropagation();
      addProduct(d.add);
      if (!$("#sheet").hidden) { const top = $("#sheet").scrollTop; openProduct(openId); $("#sheet").scrollTop = top; }
      const r = parseRoute();
      if (r.page === "browse" || r.page === "category") {
        // Update just the + / ✓ buttons for this product
        document.querySelectorAll(`[data-add="${CSS.escape(d.add)}"].add-btn`).forEach(b => {
          const on = inList(d.add);
          b.classList.toggle("added", on);
          b.textContent = on ? "✓" : "+";
          b.setAttribute("aria-label", on ? "On your list" : "Add to list");
        });
      }
    }
    else if (d.range !== undefined) {
      near.range = +d.range; store.set("range", near.range);
      if (!$("#sheet").hidden && $("#sheet").contains(el)) { const top = $("#sheet").scrollTop; openProduct(openId); $("#sheet").scrollTop = top; }
      else if (parseRoute().page === "local") renderLocal();
      else if (parseRoute().page === "stores") renderStores();
    }
    else if (d.owner !== undefined) { storeOwner = d.owner; renderStores(); }
    else if (d.mystore !== undefined) {
      myStore = myStore === d.mystore ? null : d.mystore;
      store.set("myStore", myStore);
      toast(myStore ? "Saved as your store" : "Removed");
      const y = window.scrollY; renderStores(); window.scrollTo(0, y);
    }
    else if (d.loc !== undefined) { openLoc = openLoc === d.loc ? null : d.loc; keepScroll(renderList); }
    else if (d.pick !== undefined) { pickFor = pickFor === d.pick ? null : d.pick; keepScroll(renderList); }
    else if (d.choose !== undefined) {
      const item = list.find(i => i.uid === d.choose), p = productById[d.pid];
      if (item) {
        item.productId = p ? p.id : null;
        item.name = p ? mainName(p) : (item.q || item.name);
        item.section = p ? p.category : "other";
        saveList(); toast(p ? "Changed to " + mainName(p) : "Kept as typed");
      }
      pickFor = null; keepScroll(renderList);
    }
    else if (d.skipus !== undefined) { skipUSStores = !skipUSStores; store.set("skipUSStores", skipUSStores); keepScroll(renderList); }
    else if (d.locate !== undefined) {
      if (!navigator.geolocation) return toast("This browser can't share location");
      toast("Finding you…");
      navigator.geolocation.getCurrentPosition(pos => {
        here = { lat: +pos.coords.latitude.toFixed(4), lng: +pos.coords.longitude.toFixed(4) };
        store.set("here", here); toast("Sorted by distance from you"); keepScroll(renderList);
      }, () => toast("Couldn't get your location"), { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 });
    }
    else if (d.unlocate !== undefined) { here = null; store.set("here", null); toast("Back to downtown " + HOME.name); keepScroll(renderList); }
    else if (d.lview !== undefined) { listView = d.lview; renderList(); }
    else if (d.clearAll !== undefined) {
      if (confirm("Start a new list? This removes every item on your current list.")) { list = []; openLoc = pickFor = null; saveList(); renderList(); toast("New list"); }
    }
    else if (d.kind !== undefined) { near.kind = d.kind; renderLocal(); }
    else if (d.watchiowa !== undefined) { watchIowaOnly = d.watchiowa === "1"; renderWatch(); }
    else if (d.open !== undefined) openProduct(d.open);
    else if (d.cat !== undefined) { filters.query = ""; go("#/category/" + d.cat); }
    else if (d.cmode !== undefined) { catNav.mode = d.cmode; store.set("catMode", d.cmode); refreshCategory(); }
    else if (d.ownf !== undefined) { catNav.ownf = d.ownf; refreshCategory(); }
    else if (d.view !== undefined) {
      view = d.view; store.set("view", view);
      const y = window.scrollY; refreshResults(); window.scrollTo(0, y);
      toast((VIEWS.find(v => v[0] === view) || [])[2] || "");
    }
    else if (d.letter !== undefined) {
      const t = document.getElementById("letter-" + d.letter);
      const nav = $(".catnav"), pinned = nav && getComputedStyle(nav).position === "sticky";
      const above = $(".topbar").offsetHeight + (pinned ? nav.offsetHeight : 0) + 8;
      if (t) window.scrollTo({ top: window.scrollY + t.getBoundingClientRect().top - above, behavior: "smooth" });
    }
    else if (d.rating !== undefined) { filters.rating = d.rating; refreshResults(); }
    else if (d.hideus !== undefined) { filters.hideUS = !filters.hideUS; store.set("hideUS", filters.hideUS); refreshResults(); }
    else if (d.go !== undefined) {
      closeSheet(); go(d.go);
      if (d.watch) setTimeout(() => document.getElementById("watch-" + d.watch)?.scrollIntoView({ block: "start" }), 50);
    }
    else if (d.remove !== undefined) { list = list.filter(i => i.uid !== d.remove); saveList(); keepScroll(renderList); }
    else if (d.clearDone !== undefined) { list = list.filter(i => !i.done); saveList(); renderList(); toast("Cleared"); }
    else if (d.move !== undefined) {
      const i = +d.move, j = i + +d.dir;
      [layout[i], layout[j]] = [layout[j], layout[i]];
      store.set("layout", layout);
      renderLayout();
      document.querySelector(`[data-move="${j}"][data-dir="${d.dir}"]`)?.focus();
    }
    else if (d.resetLayout !== undefined) { layout = defaultLayout(); store.set("layout", layout); renderLayout(); toast("Reset"); }
    else if (d.close !== undefined) closeSheet();
    else if (el.classList.contains("tab")) { closeSheet(); go("#/" + d.tab); }
  });

  // Enter/Space opens a product row from the keyboard
  app.addEventListener("keydown", e => {
    const row = e.target.closest?.("[data-open]");
    if (row && e.target === row && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); openProduct(row.dataset.open); }
  });
  document.addEventListener("keydown", e => { if (e.key === "Escape") closeSheet(); });

  /* ---------- Routing ---------- */
  function parseRoute() {
    const parts = (location.hash || "#/browse").slice(2).split("/");
    if (parts[0] === "category") {
      const dec = x => { try { return decodeURIComponent(x); } catch (e) { return x; } };
      return { page: "category", id: parts[1], group: parts[2] ? dec(parts[2]) : "all", sub: parts[3] ? dec(parts[3]) : "all", tab: "browse" };
    }
    if (parts[0] === "watch") return { page: "watch", tab: "browse" };
    if (parts[0] === "local" && parts[1] === "stores") return { page: "stores", tab: "local" };
    if (parts[0] === "list" && parts[1] === "layout") return { page: "layout", tab: "list" };
    if (["browse", "local", "list", "scan", "about"].includes(parts[0])) return { page: parts[0], tab: parts[0] };
    return { page: "browse", tab: "browse" };
  }
  function go(hash) { if (location.hash === hash) render(); else location.hash = hash; }

  let backTarget = "#/browse";
  function setHeader(html, showBack) {
    $("#pageTitle").innerHTML = html;
    $("#backBtn").hidden = !showBack;
  }
  $("#backBtn").addEventListener("click", () => go(backTarget));

  function render() {
    const r = parseRoute();
    document.querySelectorAll(".tab").forEach(t => t.classList.toggle("active", t.dataset.tab === r.tab));
    document.body.classList.toggle("wide", r.page === "list");
    backTarget = r.page === "layout" ? "#/list"
      : r.page === "category" && r.sub !== "all" ? catHash(r.id, r.group)
      : r.page === "category" && r.group !== "all" ? catHash(r.id)
      : "#/browse";
    if (r.page === "browse") renderBrowse();
    else if (r.page === "category") renderCategory(r.id);
    else if (r.page === "local") renderLocal();
    else if (r.page === "watch") renderWatch();
    else if (r.page === "stores") renderStores();
    else if (r.page === "list") renderList();
    else if (r.page === "layout") renderLayout();
    else if (r.page === "scan") renderScan();
    else if (r.page === "about") renderAbout();
    window.scrollTo(0, 0);
  }

  window.addEventListener("hashchange", () => { closeSheet(); render(); });
  updateBadge();
  render();

  /* ---------- Offline support ---------- */
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
})();
