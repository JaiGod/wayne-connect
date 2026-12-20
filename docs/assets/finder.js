/* Wayne Connect — Resource Finder.
   Combines (1) the verified local guide in data.js with (2) LIVE data pulled from
   OpenStreetMap through the public Overpass API, shown in a list and on a map. */
(() => {
  const { $, $$, esc, resourceCard, searchGuide, catById, track, store, announce, favs } = WC;
  const params = new URLSearchParams(location.search);
  const state = { q: params.get("q") || "", cat: params.get("cat") || "", live: store.get("live", true), radius: +store.get("radius", 5000),
                  center: store.get("center", { lat: TOWN.lat, lon: TOWN.lon, name: "Wayne, NJ" }), view: "all", liveItems: [], map: null, layer: null };

  // OSM tags that represent community resources, mapped to our categories
  const OSM = {
    food:       ['nwr["amenity"="food_bank"]', 'nwr["social_facility"="food_bank"]', 'nwr["amenity"="social_facility"]["social_facility:for"~"homeless|low_income"]', 'nwr["amenity"="community_fridge"]'],
    health:     ['nwr["amenity"~"^(hospital|clinic|doctors|pharmacy|dentist)$"]', 'nwr["healthcare"~"^(clinic|hospital|centre|counselling)$"]'],
    mental:     ['nwr["healthcare"~"^(psychotherapist|counselling)$"]', 'nwr["healthcare:speciality"~"psychiatry"]'],
    seniors:    ['nwr["amenity"="social_facility"]["social_facility:for"~"senior"]', 'nwr["amenity"="social_centre"]', 'nwr["social_facility"~"assisted_living|nursing_home"]'],
    recreation: ['nwr["leisure"~"^(park|sports_centre|swimming_pool|playground|nature_reserve)$"]["name"]', 'nwr["amenity"="community_centre"]'],
    education:  ['nwr["amenity"~"^(library|school|college|university|kindergarten|childcare)$"]'],
    housing:    ['nwr["amenity"="shelter"]', 'nwr["social_facility"~"shelter|group_home"]'],
    government: ['nwr["amenity"~"^(townhall|post_office|police|fire_station|courthouse|recycling)$"]["name"]', 'nwr["office"="government"]'],
    transport:  ['nwr["public_transport"="station"]', 'nwr["amenity"~"^(bus_station|ferry_terminal)$"]', 'nwr["park_ride"]'],
    youth:      ['nwr["amenity"~"^(childcare|kindergarten|community_centre)$"]', 'nwr["leisure"="playground"]["name"]']
  };
  const ENDPOINTS = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter", "https://maps.mail.ru/osm/tools/overpass/api/interpreter"];

  function osmCategory(t) {
    const a = t.amenity, l = t.leisure, h = t.healthcare;
    if (a === "food_bank" || t.social_facility === "food_bank" || a === "community_fridge") return "food";
    if (h === "psychotherapist" || h === "counselling") return "mental";
    if (/hospital|clinic|doctors|pharmacy|dentist/.test(a || "") || h) return "health";
    if (/senior/.test(t["social_facility:for"] || "") || a === "social_centre" || /assisted_living|nursing_home/.test(t.social_facility || "")) return "seniors";
    if (a === "shelter" || /shelter|group_home/.test(t.social_facility || "")) return "housing";
    if (a === "social_facility") return "food";
    if (/library|school|college|university/.test(a || "")) return "education";
    if (/childcare|kindergarten/.test(a || "") || l === "playground") return "youth";
    if (l || a === "community_centre") return "recreation";
    if (t.public_transport || /bus_station|ferry_terminal/.test(a || "") || t.park_ride) return "transport";
    return "government";
  }

  async function fetchLive() {
    const cats = state.cat ? [state.cat] : Object.keys(OSM);
    const key = `live:${state.center.lat.toFixed(3)},${state.center.lon.toFixed(3)}:${state.radius}:${cats.join("|")}`;
    const cached = store.get(key, null);
    if (cached && Date.now() - cached.t < 6 * 3600e3) return cached.items;
    const around = `(around:${state.radius},${state.center.lat},${state.center.lon})`;
    const body = `[out:json][timeout:25];(${cats.flatMap(c => OSM[c]).map(s => s + around + ";").join("")});out center tags 400;`;
    let lastErr;
    for (const url of ENDPOINTS) {
      try {
        const ctrl = new AbortController(); const to = setTimeout(() => ctrl.abort(), 20000);
        const res = await fetch(url, { method: "POST", body: "data=" + encodeURIComponent(body), headers: { "Content-Type": "application/x-www-form-urlencoded" }, signal: ctrl.signal });
        clearTimeout(to);
        if (!res.ok) throw new Error("HTTP " + res.status);
        const json = await res.json();
        const seen = new Set();
        const items = json.elements.map(el => {
          const t = el.tags || {}; if (!t.name) return null;
          const lat = el.lat ?? el.center?.lat, lon = el.lon ?? el.center?.lon; if (lat == null) return null;
          const k = t.name.toLowerCase(); if (seen.has(k)) return null; seen.add(k);
          const addr = [t["addr:housenumber"], t["addr:street"]].filter(Boolean).join(" ");
          const city = t["addr:city"] || "";
          return { id: "osm-" + el.type + el.id, name: t.name, cat: osmCategory(t), lat, lon,
                   address: addr ? `${addr}${city ? ", " + city : ""}` : "", phone: t.phone || t["contact:phone"] || "",
                   url: t.website || t["contact:website"] || "", hours: t.opening_hours || "", kind: (t.amenity || t.leisure || t.healthcare || t.public_transport || t.office || t.social_facility || "").replace(/_/g, " "),
                   osm: `https://www.openstreetmap.org/${el.type}/${el.id}` };
        }).filter(Boolean);
        store.set(key, { t: Date.now(), items });
        return items;
      } catch (e) { lastErr = e; }
    }
    if (cached) return cached.items;
    throw lastErr || new Error("Live data unavailable");
  }

  const dist = (a, b) => { const R = 6371, dLat = (b.lat - a.lat) * Math.PI / 180, dLon = (b.lon - a.lon) * Math.PI / 180;
    const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * Math.PI / 180) * Math.cos(b.lat * Math.PI / 180) * Math.sin(dLon / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)) * 0.621371; };

  function liveCard(x) {
    const c = catById[x.cat];
    return `<article class="card res live">
      <div><span class="pill">🌐 Live map data</span><span class="pill brand">${c.icon} ${esc(c.label)}</span></div>
      <h3>${esc(x.name)}</h3>
      <div class="meta">
        ${x.kind ? `<div><span aria-hidden="true">🏷️</span><span style="text-transform:capitalize">${esc(x.kind)}</span></div>` : ""}
        <div><span aria-hidden="true">📍</span><span>${esc(x.address || "Address not listed")} · ${dist(state.center, x).toFixed(1)} mi away</span></div>
        ${x.hours ? `<div><span aria-hidden="true">🕒</span><span>${esc(x.hours)}</span></div>` : ""}
        ${x.phone ? `<div><span aria-hidden="true">📞</span><span>${esc(x.phone)}</span></div>` : ""}
      </div>
      <div class="actions">
        ${x.phone ? `<a class="btn btn-primary btn-sm" href="${WC.telHref(x.phone)}">Call</a>` : ""}
        ${/^https?:/.test(x.url) ? `<a class="btn btn-ghost btn-sm" data-kind="website" href="${esc(x.url)}" target="_blank" rel="noopener">Website<span class="sr-only"> (opens in new tab)</span></a>` : ""}
        <a class="btn btn-ghost btn-sm" data-kind="directions" href="https://www.openstreetmap.org/directions?to=${x.lat},${x.lon}" target="_blank" rel="noopener">Directions<span class="sr-only"> (opens in new tab)</span></a>
        <button class="btn btn-ghost btn-sm" data-focus="${esc(x.id)}">Show on map</button>
      </div>
      <div class="src">Community-mapped data · <a href="${x.osm}" target="_blank" rel="noopener">OpenStreetMap record</a> [<a href="sources.html#s35">35</a>]</div>
    </article>`;
  }

  function filterLive() {
    const words = state.q.toLowerCase().split(/\s+/).filter(w => w.length > 1);
    return state.liveItems.filter(x => (!state.cat || x.cat === state.cat) &&
      (!words.length || words.some(w => (x.name + " " + x.kind + " " + catById[x.cat].label).toLowerCase().includes(w))))
      .sort((a, b) => dist(state.center, a) - dist(state.center, b));
  }

  function render() {
    const guide = state.view === "saved" ? RESOURCES.filter(r => favs().includes(r.id)) : searchGuide(state.q, state.cat);
    const live = state.live && state.view !== "saved" ? filterLive() : [];
    $("#count").textContent = `${guide.length} verified listing${guide.length === 1 ? "" : "s"}` + (state.live && state.view !== "saved" ? ` · ${live.length} live map result${live.length === 1 ? "" : "s"}` : "");
    const out = $("#results");
    if (!guide.length && !live.length) {
      out.innerHTML = `<div class="card"><h3>No matches yet</h3><p>${state.view === "saved" ? "You haven't saved anything yet. Tap ☆ Save on any listing to build your list." : "Try a broader word such as <b>food</b>, <b>seniors</b> or <b>library</b>, choose another category, or search the statewide directories below."}</p>${externalLinks()}</div>`;
    } else {
      out.innerHTML = (guide.length ? `<h2 class="h-sub" style="font-size:1.3rem">✅ Verified local guide</h2><div class="grid g-2">${guide.map(resourceCard).join("")}</div>` : "")
        + (live.length ? `<h2 style="font-size:1.3rem;margin-top:28px">🌐 Live from OpenStreetMap <small style="font-weight:400;color:var(--ink-2)">(within ${(state.radius / 1609).toFixed(0)} mi of ${esc(state.center.name)})</small></h2><div class="grid g-2">${live.slice(0, 60).map(liveCard).join("")}</div>` : "")
        + `<div class="card" style="margin-top:24px"><h3>Search further</h3>${externalLinks()}</div>`;
    }
    $$(".chip").forEach(c => c.setAttribute("aria-pressed", c.dataset.cat === state.cat));
    drawMap(live);
    const u = new URL(location); state.q ? u.searchParams.set("q", state.q) : u.searchParams.delete("q"); state.cat ? u.searchParams.set("cat", state.cat) : u.searchParams.delete("cat");
    history.replaceState(null, "", u);
  }

  function externalLinks() {
    const q = encodeURIComponent(state.q || (state.cat ? catById[state.cat].label : "help"));
    return `<p style="margin:.3em 0 .8em">These free directories list thousands more services across New Jersey:</p>
    <div class="actions" style="display:flex;flex-wrap:wrap;gap:8px">
      <a class="btn btn-ghost btn-sm" href="https://nj211.org/" target="_blank" rel="noopener">NJ 211 directory</a>
      <a class="btn btn-ghost btn-sm" href="https://www.findhelp.org/search_results/${TOWN.zip}?terms=${q}" target="_blank" rel="noopener">findhelp.org for "${esc(decodeURIComponent(q))}"</a>
      <a class="btn btn-ghost btn-sm" href="tel:211">Call 211</a>
    </div>`;
  }

  function drawMap(live) {
    if (!window.L) { $("#map").innerHTML = `<p style="padding:16px">The map needs an internet connection. The list still works offline.</p>`; return; }
    if (!state.map) {
      state.map = L.map("map", { scrollWheelZoom: false }).setView([state.center.lat, state.center.lon], 13);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(state.map);
      state.layer = L.layerGroup().addTo(state.map);
    }
    state.layer.clearLayers(); state.markers = {};
    L.circle([state.center.lat, state.center.lon], { radius: state.radius, color: "#0b5470", weight: 1, fillOpacity: .04 }).addTo(state.layer);
    live.slice(0, 200).forEach(x => {
      const m = L.circleMarker([x.lat, x.lon], { radius: 7, color: "#fff", weight: 2, fillColor: "#c2410c", fillOpacity: .95 })
        .bindPopup(`<b>${esc(x.name)}</b><br>${esc(catById[x.cat].label)}${x.address ? "<br>" + esc(x.address) : ""}<br><a href="https://www.openstreetmap.org/directions?to=${x.lat},${x.lon}" target="_blank" rel="noopener">Directions</a>`);
      m.addTo(state.layer); state.markers[x.id] = m;
    });
  }

  async function loadLive() {
    const st = $("#live-status");
    if (!state.live) { state.liveItems = []; st.textContent = "Live map data is off."; st.className = "status"; render(); return; }
    if (!navigator.onLine) { st.textContent = "You're offline. Showing the saved local guide."; st.className = "status"; }
    st.textContent = "Searching live community map data…"; st.className = "status";
    try {
      state.liveItems = await fetchLive();
      st.textContent = `Live: ${state.liveItems.length} places found near ${state.center.name}.`; st.className = "status live-on";
      announce(`${state.liveItems.length} live places loaded`);
    } catch {
      state.liveItems = []; st.textContent = "Live map data is unavailable right now. The verified guide still works."; st.className = "status";
    }
    render();
  }

  async function changeLocation(text) {
    const st = $("#live-status"); st.textContent = "Finding that location…";
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&q=${encodeURIComponent(text)}`, { headers: { "Accept-Language": "en" } });
      const [hit] = await r.json(); if (!hit) throw 0;
      state.center = { lat: +hit.lat, lon: +hit.lon, name: hit.display_name.split(",").slice(0, 2).join(",") };
      store.set("center", state.center);
      state.map?.setView([state.center.lat, state.center.lon], 13);
      loadLive();
    } catch { st.textContent = "Couldn't find that place. Try a town and state, such as \"Totowa, NJ\"."; }
  }

  document.addEventListener("DOMContentLoaded", () => {
    if (matchMedia("(max-width:900px)").matches) $("#more-opts").open = false;
    $("#chips").innerHTML = `<button class="chip" data-cat="" aria-pressed="true">All</button>` + CATEGORIES.map(c => `<button class="chip" data-cat="${c.id}">${c.icon} ${esc(c.label)}</button>`).join("");
    const qEl = $("#q"); qEl.value = state.q;
    let t; qEl.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => { state.q = qEl.value.trim(); render(); }, 220); });
    $("#search-form").addEventListener("submit", e => { e.preventDefault(); state.q = qEl.value.trim(); if (!state.q) return; track("searches"); render(); if (!searchGuide(state.q, state.cat).length && !filterLive().length) track("zero", state.q.toLowerCase()); $("#results").focus(); });
    $("#chips").addEventListener("click", e => { const b = e.target.closest(".chip"); if (!b) return; state.cat = b.dataset.cat; state.view = "all"; setTab("all"); loadLive(); });
    const liveEl = $("#live-toggle"); liveEl.checked = state.live;
    liveEl.addEventListener("change", () => { state.live = liveEl.checked; store.set("live", state.live); loadLive(); });
    const rad = $("#radius"); rad.value = String(state.radius);
    rad.addEventListener("change", () => { state.radius = +rad.value; store.set("radius", state.radius); loadLive(); });
    $("#loc-form").addEventListener("submit", e => { e.preventDefault(); const v = $("#loc").value.trim(); if (v) changeLocation(v); });
    $("#loc-reset").addEventListener("click", () => { state.center = { lat: TOWN.lat, lon: TOWN.lon, name: "Wayne, NJ" }; store.set("center", state.center); state.map?.setView([TOWN.lat, TOWN.lon], 13); loadLive(); });
    $("#loc-me").addEventListener("click", () => {
      if (!navigator.geolocation) return;
      navigator.geolocation.getCurrentPosition(p => { state.center = { lat: p.coords.latitude, lon: p.coords.longitude, name: "your location" }; state.map?.setView([state.center.lat, state.center.lon], 13); loadLive(); },
        () => { $("#live-status").textContent = "Location permission was not given."; });
    });
    function setTab(v) { state.view = v; $$("[role=tab]").forEach(b => b.setAttribute("aria-selected", b.dataset.view === v)); }
    $$("[role=tab]").forEach(b => b.addEventListener("click", () => { setTab(b.dataset.view); render(); }));
    document.addEventListener("favs-changed", () => { if (state.view === "saved") render(); });
    $("#results").addEventListener("click", e => { const b = e.target.closest("[data-focus]"); if (!b) return; const m = state.markers?.[b.dataset.focus]; if (m) { $("#map").scrollIntoView({ behavior: "smooth", block: "center" }); state.map.setView(m.getLatLng(), 16); m.openPopup(); } });
    $("#print-list").addEventListener("click", () => { setTab("saved"); render(); setTimeout(print, 100); });
    if (state.q) { track("searches"); if (!searchGuide(state.q, state.cat).length) track("zero", state.q.toLowerCase()); }
    render(); loadLive();
  });
})();
