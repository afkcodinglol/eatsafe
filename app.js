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

  // Picture tile: the product's photo if it has one, otherwise its food icon.
  // If a photo fails to load, it removes itself and the icon underneath shows.
  function thumb(p, size) {
    const icon = (p && p.emoji) || sectionInfo(p && p.category).emoji;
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

  // Products in the same order as their category's groups, with a heading for each group.
  function groupedRows(c, items) {
    if (!items.length) return productRows(items);
    const groups = (c.groups || []).concat(items.map(p => p.group || "Other").filter(g => !(c.groups || []).includes(g)));
    return [...new Set(groups)].map(g => {
      const inG = items.filter(p => (p.group || "Other") === g);
      return inG.length ? `<div class="group-title">${esc(g)} <span>${inG.length}</span></div>${productRows(inG)}` : "";
    }).join("");
  }

  function categoryResults(c) {
    return groupedRows(c, PRODUCTS.filter(p => p.category === c.id && matches(p)));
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
        <span class="watch-icon" aria-hidden="true">${w.emoji}</span>
        <h3>${esc(w.name)}</h3>
        ${w.iowa ? `<span class="tag iowa">🌽 Iowa crop</span>` : ""}
      </div>
      <p>${esc(w.why)}</p>
      <div class="watch-label">On the label</div>
      <div class="extras">${w.names.map(n => `<span>${esc(n)}</span>`).join("")}</div>
      <div class="watch-label">Choose instead</div>
      <p class="watch-instead">🍁 ${esc(w.instead)}</p>
      <div class="watch-label">Often found in</div>
      <div class="has">${cats.map(c => `<button class="has-item" data-cat="${c.id}"><span class="has-emoji" aria-hidden="true">${c.emoji}</span>${esc(c.name)}</button>`).join("")}</div>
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

  function productRows(items) {
    if (!items.length) {
      return `<div class="empty"><span class="big">🔍</span>Nothing matches. Try a different search or filter.</div>`;
    }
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
          const pics = inCat.filter(p => p.image).sort((a, b) => isGeneric(b) - isGeneric(a)).slice(0, 4);
          return `<button class="cat" data-cat="${c.id}">
            <span class="emoji" aria-hidden="true">${c.emoji}</span>
            <strong>${esc(c.name)}</strong>
            <small>${esc(c.blurb)}</small>
            ${pics.length ? `<span class="peek">${pics.map(p => thumb(p, "xs")).join("")}</span>` : ""}
            <small class="count">${inCat.length} product${inCat.length === 1 ? "" : "s"}</small>
          </button>`;
        }).join("")}</div>
        <p class="footnote">${usCount} of these belong to American-owned companies (marked ⚠) and ${PRODUCTS.filter(p => p.usSource).length} are often grown or made in the US (marked 🇺🇸). Tap <b>Hide anything US</b> to hide them all.</p>`;
    }
    app.innerHTML = searchBox("Search brands and foods") + filterChips() + `<div id="results">${body}</div>`;
  }

  function renderCategory(id) {
    const c = catById[id];
    if (!c) return go("#/browse");
    setHeader(`${c.emoji} ${esc(c.name)}`, true);
    const tips = (c.tips || []).length ? `<details class="card tips" open>
        <summary>🍁 Buying Canadian ${esc(c.name.toLowerCase())}: ${c.tips.length} tips</summary>
        <ul>${c.tips.map(t => `<li>${esc(t)}</li>`).join("")}</ul>
      </details>` : "";
    app.innerHTML = searchBox(`Search ${c.name.toLowerCase()}`) + filterChips() + tips +
      `<div id="results">${categoryResults(c)}</div>`;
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

  function renderList() {
    setHeader("Shopping list", false);
    const options = layout.map(id => `<option value="${id}">${esc(sectionInfo(id).name)}</option>`).join("");
    let body;
    if (!list.length) {
      body = `<div class="empty"><span class="big">🛒</span>Your list is empty.<br>Tap <b>+</b> on any product, or type an item above.</div>`;
    } else {
      let step = 0;
      body = layout.map(sec => {
        const items = list.filter(i => i.section === sec);
        if (!items.length) return "";
        step++;
        const s = sectionInfo(sec);
        return `<div class="aisle">
          <h3><span class="step">${step}</span>${s.emoji} ${esc(s.name)}</h3>
          <div class="items">${items.map(i => {
            const p = i.productId && productById[i.productId];
            return `<div class="item ${i.done ? "done" : ""}">
              <input type="checkbox" id="i-${i.uid}" data-toggle="${i.uid}" ${i.done ? "checked" : ""}>
              ${thumb(p || { category: i.section }, "sm")}
              <label for="i-${i.uid}">${esc(p ? mainName(p) : i.name)}${p ? `<span class="sub">${esc(subName(p))}${p.usOwned ? " · ⚠ US-owned" : ""}</span>` : ""}</label>
              <button class="remove" data-remove="${i.uid}" aria-label="Remove ${esc(i.name)}">×</button>
            </div>`;
          }).join("")}</div>
        </div>`;
      }).join("");
      const doneCount = list.filter(i => i.done).length;
      if (doneCount) body += `<button class="btn secondary" data-clear-done>Clear ${doneCount} checked item${doneCount === 1 ? "" : "s"}</button>`;
    }
    app.innerHTML = `
      <form class="add-row" id="addForm">
        <input id="newItem" placeholder="Add an item" autocomplete="off" enterkeyhint="done">
        <select id="newSection" aria-label="Store section">${options}</select>
        <button type="submit">Add</button>
      </form>
      ${myStore && storeById[myStore] ? (() => {
        const st = storeById[myStore], o = OWNERSHIP[st.ownership];
        return `<div class="card mystore">
          <span class="place-icon ${o.cls}" aria-hidden="true">🛒</span>
          <div><small>Shopping at</small><b>${esc(st.name)}</b><small>${esc(st.town)} · ${esc(driveTime(st.mins))} · ${o.short}</small></div>
          <a class="pbtn" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${st.name}, ${st.address || ""}, ${st.town}, Ontario`)}" target="_blank" rel="noopener">🗺</a>
          <button class="link-btn" data-go="#/local/stores">Change</button>
        </div>`;
      })() : `<button class="card mystore pick" data-go="#/local/stores"><span class="place-icon" aria-hidden="true">🛒</span><div><b>Pick your store</b><small>See who owns the grocery stores near ${esc(HOME.name)}</small></div><span class="chev" aria-hidden="true">›</span></button>`}
      <div class="store-bar">
        <span>Sorted in the order you walk the store</span>
        <button class="link-btn" data-go="#/list/layout">Edit store order</button>
      </div>
      ${body}`;
  }

  function renderLayout() {
    setHeader("Store order", true);
    app.innerHTML = `
      <p style="margin-top:0;color:var(--muted)">Put the sections in the order you walk through your store. Your list will follow this order.</p>
      <ol class="layout-list">${layout.map((id, i) => {
        const s = sectionInfo(id);
        return `<li>
          <span class="n">${i + 1}</span>
          <span class="lbl">${s.emoji} ${esc(s.name)}</span>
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
        <div class="has">${watches.map(w => `<button class="has-item" data-go="#/watch" data-watch="${esc(w.id)}"><span class="has-emoji" aria-hidden="true">${w.emoji}</span>${esc(w.names[0])}${w.iowa ? ` <span class="iowa-mini">Iowa</span>` : ""}</button>`).join("")}</div>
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
    if (e.target.id === "addForm") {
      e.preventDefault();
      const input = $("#newItem");
      const name = input.value.trim();
      if (!name) return input.focus();
      const section = $("#newSection").value;
      list.push({ uid: Date.now().toString(36), productId: null, name, section, done: false });
      saveList();
      renderList();
      $("#newSection").value = section;
      $("#newItem").focus();
    }
  });

  app.addEventListener("change", e => {
    const t = e.target.dataset.toggle;
    if (t) {
      const item = list.find(i => i.uid === t);
      if (item) { item.done = e.target.checked; saveList(); renderList(); }
    }
  });

  document.addEventListener("click", e => {
    const el = e.target.closest("[data-add],[data-open],[data-cat],[data-rating],[data-hideus],[data-go],[data-remove],[data-clear-done],[data-move],[data-reset-layout],[data-close],[data-range],[data-kind],[data-watchiowa],[data-owner],[data-mystore],.tab");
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
    else if (d.kind !== undefined) { near.kind = d.kind; renderLocal(); }
    else if (d.watchiowa !== undefined) { watchIowaOnly = d.watchiowa === "1"; renderWatch(); }
    else if (d.open !== undefined) openProduct(d.open);
    else if (d.cat !== undefined) { filters.query = ""; go("#/category/" + d.cat); }
    else if (d.rating !== undefined) { filters.rating = d.rating; refreshResults(); }
    else if (d.hideus !== undefined) { filters.hideUS = !filters.hideUS; store.set("hideUS", filters.hideUS); refreshResults(); }
    else if (d.go !== undefined) {
      closeSheet(); go(d.go);
      if (d.watch) setTimeout(() => document.getElementById("watch-" + d.watch)?.scrollIntoView({ block: "start" }), 50);
    }
    else if (d.remove !== undefined) { list = list.filter(i => i.uid !== d.remove); saveList(); renderList(); }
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
    if (parts[0] === "category") return { page: "category", id: parts[1], tab: "browse" };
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
    backTarget = r.page === "layout" ? "#/list" : "#/browse";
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
