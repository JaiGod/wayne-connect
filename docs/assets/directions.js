/* Wayne Connect — "Get there" directions on the resource detail page.
   Map: Leaflet + OpenStreetMap tiles. Start address lookup: OpenStreetMap Nominatim
   (one request per button press, never while typing). Routes: OSRM on the free FOSSGIS
   servers (routing.openstreetmap.de). Nothing is requested until the visitor asks. */
(() => {
  const { $, esc, store, announce, dirHref } = WC;
  const TIMEOUT = 12000;
  const MODES = {
    car:  { label: "Drive", icon: "🚗", path: "routed-car/route/v1/driving", gmaps: "driving", verb: "driving" },
    foot: { label: "Walk", icon: "🚶", path: "routed-foot/route/v1/foot", gmaps: "walking", verb: "walking" },
    bike: { label: "Bike", icon: "🚲", path: "routed-bike/route/v1/bike", gmaps: "bicycling", verb: "biking" },
    transit: { label: "Bus or train", icon: "🚌", gmaps: "transit", verb: "bus or train" }
  };
  const NJ_VIEWBOX = "-75.60,41.36,-73.88,38.90"; // left,top,right,bottom: biases (does not limit) address search to New Jersey
  const NJT_PLANNER = "https://www.njtransit.com/trip-planner-to";

  /* ---------- wording ---------- */
  const miles = (m) => {
    const mi = m / 1609.344;
    if (mi < 0.1) { const ft = Math.max(50, Math.round(m * 3.28084 / 50) * 50); return ft + " ft"; }
    return (mi < 10 ? mi.toFixed(1) : Math.round(mi)) + " mi";
  };
  const duration = (s) => {
    const min = Math.max(1, Math.round(s / 60));
    if (min < 60) return min + " min";
    const h = Math.floor(min / 60), m = min % 60;
    return h + " hr" + (m ? " " + m + " min" : "");
  };
  const compass = (deg) => ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"][Math.round((((deg % 360) + 360) % 360) / 45) % 8];
  const ordinal = (n) => ["", "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth"][n] || n + "th";
  function roadName(step) {
    const name = (step.name || "").trim(), ref = (step.ref || "").split(";")[0].trim();
    if (name && ref && !name.includes(ref)) return `${name} (${ref})`;
    return name || ref || "the road";
  }
  const side = (mod) => /left/.test(mod || "") ? "left" : /right/.test(mod || "") ? "right" : "";
  function turnPhrase(mod) {
    switch (mod) {
      case "left": return "Turn left";
      case "right": return "Turn right";
      case "slight left": return "Bear left";
      case "slight right": return "Bear right";
      case "sharp left": return "Turn sharply left";
      case "sharp right": return "Turn sharply right";
      case "uturn": return "Make a U-turn";
      default: return "Go straight";
    }
  }
  /* One OSRM step -> one plain sentence (without the distance). */
  function sentence(step, destName) {
    const m = step.maneuver || {}, type = m.type || "", mod = m.modifier || "", road = roadName(step);
    const onto = " onto " + road, toward = step.destinations ? " toward " + step.destinations.split(",")[0].trim() : "";
    const exitNo = m.exit ? `take the ${ordinal(m.exit)} exit` : "take the exit";
    switch (type) {
      case "depart": return `Head ${compass(m.bearing_after || 0)} on ${road}`;
      case "arrive": return `Arrive at ${destName}` + (side(mod) ? `, on your ${side(mod)}` : "");
      case "turn": return mod === "uturn" ? `Make a U-turn onto ${road}` : turnPhrase(mod) + onto;
      case "new name": return `Continue onto ${road}`;
      case "continue":
        if (mod === "uturn") return `Make a U-turn and stay on ${road}`;
        if (!mod || mod === "straight") return `Continue straight on ${road}`;
        return `${turnPhrase(mod)} to stay on ${road}`;
      case "merge": return `Merge${side(mod) ? " " + side(mod) : ""}${onto}`;
      case "on ramp": return `Take the ramp${side(mod) ? " on the " + side(mod) : ""}` + (step.name || step.ref ? onto : toward);
      case "off ramp": return (step.exits ? `Take exit ${step.exits.split(";")[0].trim()}` : "Take the exit") + (side(mod) ? ` on the ${side(mod)}` : "") + (toward || (step.name || step.ref ? onto : ""));
      case "fork": return `Keep ${side(mod) || "straight"} at the fork${onto}`;
      case "end of road": return `At the end of the road, ${turnPhrase(mod).toLowerCase()}${onto}`;
      case "roundabout": return `At the roundabout, ${exitNo}${onto}`;
      case "rotary": return (step.rotary_name ? `Enter ${step.rotary_name} and ` : "At the traffic circle, ") + exitNo + onto;
      case "roundabout turn": return `At the roundabout, ${turnPhrase(mod).toLowerCase()}${onto}`;
      case "exit roundabout": case "exit rotary": return `Leave the roundabout${onto}`;
      case "use lane": return `Stay in your lane and continue on ${road}`;
      default: return `Continue on ${road}`;
    }
  }
  function buildSteps(route, destName) {
    return route.legs.flatMap(l => l.steps).map(s => {
      const t = sentence(s, destName);
      return (s.maneuver || {}).type === "arrive" || !s.distance ? t : `${t} — ${miles(s.distance)}`;
    });
  }

  /* ---------- network ---------- */
  async function getJSON(url, allow400) {
    const ctrl = new AbortController(), to = setTimeout(() => ctrl.abort(), TIMEOUT);
    try {
      const res = await fetch(url, { signal: ctrl.signal, headers: { "Accept-Language": "en" } });
      if (!res.ok && !(allow400 && res.status === 400)) throw new Error("HTTP " + res.status); // OSRM answers "no route" with status 400 and a JSON body
      return await res.json();
    } finally { clearTimeout(to); }
  }
  let lastGeo = 0;
  async function geocode(text) {
    const key = "geo:" + text.toLowerCase(), hit = store.get(key, null);
    if (hit) return hit; // the usage policy asks sites to remember answers instead of asking twice
    const wait = 1100 - (Date.now() - lastGeo); if (wait > 0) await new Promise(r => setTimeout(r, wait)); // at most one request a second
    lastGeo = Date.now();
    const rows = await getJSON(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=us&viewbox=${NJ_VIEWBOX}&q=${encodeURIComponent(text)}`);
    if (!Array.isArray(rows) || !rows.length) return null;
    const out = { lat: +rows[0].lat, lon: +rows[0].lon, label: String(rows[0].display_name || text).split(",").slice(0, 3).join(",") };
    if (!isFinite(out.lat) || !isFinite(out.lon)) return null;
    store.set(key, out);
    return out;
  }
  let lastRoute = 0;
  async function osrm(mode, from, to) {
    const wait = 1100 - (Date.now() - lastRoute); if (wait > 0) await new Promise(r => setTimeout(r, wait)); // FOSSGIS asks for at most one request a second
    lastRoute = Date.now();
    const url = `https://routing.openstreetmap.de/${MODES[mode].path}/${from.lon.toFixed(6)},${from.lat.toFixed(6)};${to.lon.toFixed(6)},${to.lat.toFixed(6)}?overview=full&geometries=geojson&steps=true`;
    const json = await getJSON(url, true);
    if (json.code !== "Ok" || !json.routes || !json.routes.length) { const e = new Error(json.code || "no route"); e.noRoute = true; throw e; }
    return json.routes[0];
  }
  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch { /* fall through */ }
    const ta = document.createElement("textarea"); ta.value = text; ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;left:-9999px;top:0";
    document.body.appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand("copy"); } catch { ok = false; }
    ta.remove(); return ok;
  }

  /* ---------- the section ---------- */
  function mount(box, r) {
    const cleanAddr = String(r.address).replace(/\s*\([^)]*\)/g, "").split(" or ")[0].trim();
    const st = { mode: "car", from: null, dest: r.lat ? { lat: r.lat, lon: r.lon } : null, busy: false, map: null, line: null, fromMarker: null, steps: [], summary: "" };
    const gmaps = (mode) => "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(cleanAddr)
      + (st.from ? "&origin=" + encodeURIComponent(st.from.typed || (st.from.lat.toFixed(5) + "," + st.from.lon.toFixed(5))) : "")
      + (mode ? "&travelmode=" + MODES[mode].gmaps : "");

    box.innerHTML = `
      <h2 id="rd-go-h">Get there</h2>
      <p class="go-print-only">Directions to ${esc(r.name)}, ${esc(r.address)}${r.phone ? " · " + esc(r.phone) : ""}</p>
      <div id="rd-map" class="go-map" role="region" aria-label="Map showing ${esc(r.name)}${st.dest ? "" : " (appears after you ask for directions)"}">${st.dest ? "" : `<p class="go-map-note">The map appears when you ask for directions.</p>`}</div>
      <div class="go-controls no-print">
        <fieldset class="go-modes">
          <legend>How are you getting there?</legend>
          ${Object.entries(MODES).map(([k, m]) => `<label class="go-mode"><input type="radio" name="go-mode" value="${k}"${k === "car" ? " checked" : ""}> <span><span aria-hidden="true">${m.icon}</span> ${m.label}</span></label>`).join("")}
        </fieldset>
        <div class="go-start">
          <p class="go-start-h" id="go-start-h">Where are you starting from?</p>
          <button class="btn btn-primary" type="button" id="go-locate"><span aria-hidden="true">📍</span> Use my location</button>
          <form id="go-form" class="go-form" novalidate>
            <label for="go-from">Or type a starting address</label>
            <div class="go-row"><input id="go-from" type="text" autocomplete="street-address" placeholder="e.g. 12 Oak Street, Wayne, NJ" maxlength="160">
            <button class="btn btn-ghost" type="submit">Get directions</button></div>
          </form>
        </div>
      </div>
      <p id="go-status" class="go-status" role="status" aria-live="polite"></p>
      <div id="go-result" class="go-result" tabindex="-1"></div>
      <p class="go-fallback no-print"><a id="go-gmaps" data-kind="directions" href="${esc(dirHref(r.address))}">Open in Google Maps</a></p>
      <p class="go-privacy">Your location is used only in your browser to ask the routing service for a route. It is not saved. To draw the route, your start point and this destination are sent to routing.openstreetmap.de; a typed address is sent to nominatim.openstreetmap.org to find it on the map. Wayne Connect itself receives nothing.</p>
      <p class="go-credit">Routes by <a href="https://project-osrm.org/">OSRM</a> on <a href="https://routing.openstreetmap.de/about.html">FOSSGIS servers</a>; map data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors. Address search by Nominatim. See something wrong on the map? <a href="https://www.openstreetmap.org/fixthemap">Fix the map</a>. Sources <a href="sources.html#s35" aria-label="Source 35">[35]</a> <a href="sources.html#s56" aria-label="Source 56">[56]</a> <a href="sources.html#s57" aria-label="Source 57">[57]</a> <a href="sources.html#s58" aria-label="Source 58">[58]</a></p>`;

    const status = $("#go-status", box), result = $("#go-result", box), mapEl = $("#rd-map", box);
    const say = (msg, kind) => { status.textContent = msg; status.className = "go-status" + (kind ? " " + kind : ""); if (msg) announce(msg); };
    const setBusy = (b) => { st.busy = b; box.querySelectorAll("#go-locate,#go-form button").forEach(el => el.disabled = b); box.setAttribute("aria-busy", b); };
    const fallbackHTML = (mode) => `<a href="${esc(gmaps(mode))}" data-kind="directions">Open these directions in Google Maps</a>`;
    const fail = (msg, mode) => { result.innerHTML = `<div class="go-error"><p>${esc(msg)}</p><p>${fallbackHTML(mode)}</p></div>`; say(msg, "err"); };
    const syncFallback = () => { $("#go-gmaps", box).href = st.from ? gmaps(st.mode) : dirHref(r.address); };

    function drawMap() {
      if (!st.dest || st.map) return;
      if (!window.L) { mapEl.innerHTML = `<p class="go-map-note">The map could not load (it needs an internet connection). The written directions still work when you are online.</p>`; return; }
      mapEl.textContent = "";
      mapEl.setAttribute("aria-label", "Map showing " + r.name);
      st.map = L.map(mapEl, { scrollWheelZoom: false }).setView([st.dest.lat, st.dest.lon], 15);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(st.map);
      L.circleMarker([st.dest.lat, st.dest.lon], { radius: 10, color: "#fff", weight: 3, fillColor: "#c2410c", fillOpacity: 1 }).addTo(st.map).bindPopup(`<b>${esc(r.name)}</b><br>${esc(r.address)}`);
    }
    function drawRoute(route) {
      if (!st.map) return;
      if (st.line) st.line.remove();
      if (st.fromMarker) st.fromMarker.remove();
      st.line = L.geoJSON(route.geometry, { style: { color: "#0b5470", weight: 6, opacity: .85 } }).addTo(st.map);
      st.fromMarker = L.circleMarker([st.from.lat, st.from.lon], { radius: 8, color: "#fff", weight: 3, fillColor: "#0b5470", fillOpacity: 1 }).addTo(st.map).bindPopup("Your starting point");
      st.map.fitBounds(st.line.getBounds(), { padding: [24, 24] });
    }
    function clearRoute() { if (st.line) { st.line.remove(); st.line = null; } st.steps = []; }

    function showTransit() {
      clearRoute();
      result.innerHTML = `<div class="go-transit">
        <p><b>Live transit routing isn't available on this site.</b> No free bus and train planner can be built into a page like this one, so these two trusted planners open with this address filled in where possible.</p>
        <p class="go-actions"><a class="btn btn-primary" data-kind="directions" href="${esc(gmaps("transit"))}"><span aria-hidden="true">🚌</span> Open transit directions in Google Maps</a>
        <a class="btn btn-ghost" href="${NJT_PLANNER}">NJ Transit trip planner</a></p>
        <p class="go-hint">In the NJ Transit planner, type this as your destination: <b>${esc(cleanAddr)}</b></p>
      </div>`;
      say("Bus or train: use the Google Maps or NJ Transit links below.");
    }

    async function ensureDest() {
      if (st.dest) return true;
      const hit = await geocode(cleanAddr) || await geocode(r.name + ", " + TOWN.name + ", " + TOWN.state);
      if (!hit) return false;
      st.dest = hit; drawMap(); return true;
    }

    async function go() {
      syncFallback();
      if (st.mode === "transit") return showTransit();
      if (!st.from) { result.innerHTML = ""; return say("Choose a starting point: press “Use my location” or type an address."); }
      if (st.busy) return;
      if (!navigator.onLine) return fail("You're offline, so a route can't be worked out right now. The address is " + r.address + ".", st.mode);
      const asked = st.mode;
      setBusy(true); say(`Finding the best ${MODES[st.mode].verb} route…`);
      try {
        if (!await ensureDest()) return fail("We couldn't place this address on the map.", st.mode);
        const route = await osrm(st.mode, st.from, st.dest);
        st.steps = buildSteps(route, r.name);
        st.summary = `${MODES[st.mode].label}: ${miles(route.distance)}, about ${duration(route.duration)}`;
        drawRoute(route);
        result.innerHTML = `<h3 class="go-sum"><span aria-hidden="true">${MODES[st.mode].icon}</span> ${esc(st.summary)}</h3>
          <p class="go-from-line">From ${esc(st.from.label)} to ${esc(r.name)}</p>
          <ol class="go-steps">${st.steps.map(s => `<li>${esc(s)}</li>`).join("")}</ol>
          <p class="go-actions no-print"><button class="btn btn-ghost btn-sm" type="button" id="go-print"><span aria-hidden="true">🖨</span> Print directions</button>
          <button class="btn btn-ghost btn-sm" type="button" id="go-copy"><span aria-hidden="true">📋</span> Copy steps</button>
          ${fallbackHTML(st.mode)}</p>
          <p class="go-hint">Times are estimates without live traffic. Follow road signs and local rules.</p>`;
        say(`${st.summary}. ${st.steps.length} steps listed below.`, "ok");
      } catch (e) {
        clearRoute();
        if (e && e.noRoute) fail(`No ${MODES[st.mode].verb} route was found between those two places.`, st.mode);
        else if (e && e.name === "AbortError") fail("The routing service took too long to answer. Please try again in a moment.", st.mode);
        else fail("The routing service can't be reached right now. Please try again in a moment.", st.mode);
      } finally { setBusy(false); }
      if (st.mode !== asked) go(); // the travel mode was changed while this route was loading
    }

    box.addEventListener("change", (e) => { if (e.target.name === "go-mode") { st.mode = e.target.value; go(); } });
    $("#go-locate", box).addEventListener("click", () => {
      if (!navigator.geolocation) return say("This browser can't share a location. Type a starting address instead.", "err");
      setBusy(true); say("Asking your device for your location…");
      navigator.geolocation.getCurrentPosition(
        (p) => { setBusy(false); st.from = { lat: p.coords.latitude, lon: p.coords.longitude, label: "your location" }; go(); },
        (err) => { setBusy(false);
          say(err.code === 1 ? "Location permission was not given. You can type a starting address instead."
            : err.code === 3 ? "Finding your location took too long. Try again, or type a starting address."
            : "Your location isn't available right now. Type a starting address instead.", "err"); },
        { enableHighAccuracy: false, timeout: TIMEOUT, maximumAge: 60000 });
    });
    $("#go-form", box).addEventListener("submit", async (e) => {
      e.preventDefault(); if (st.busy) return;
      const input = $("#go-from", box), text = input.value.trim();
      if (text.length < 3) { say("Type a street address or town, such as “12 Oak Street, Wayne, NJ”.", "err"); input.focus(); return; }
      if (!navigator.onLine) return fail("You're offline, so the address can't be looked up right now.", st.mode);
      setBusy(true); say("Looking up that address…");
      let hit = null, failed = false;
      try { hit = await geocode(text); } catch { failed = true; }
      setBusy(false);
      if (failed) return fail("The address search can't be reached right now. Please try again in a moment.", st.mode);
      if (!hit) { say("We couldn't find that address. Add the town and state, such as “Totowa, NJ”.", "err"); input.focus(); return; }
      st.from = { ...hit, label: text, typed: text }; go();
    });
    result.addEventListener("click", async (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.id === "go-print") {
        document.documentElement.classList.add("print-dir");
        addEventListener("afterprint", () => document.documentElement.classList.remove("print-dir"), { once: true });
        window.print();
      }
      if (b.id === "go-copy") {
        const text = `Directions to ${r.name}\n${r.address}${r.phone ? "\n" + r.phone : ""}\n${st.summary} (from ${st.from.label})\n\n` + st.steps.map((s, i) => `${i + 1}. ${s}`).join("\n") + "\n\nRoutes by OSRM on FOSSGIS servers; map data © OpenStreetMap contributors.";
        const ok = await copyText(text);
        say(ok ? "Steps copied." : "Copying isn't allowed in this browser. Select the steps and copy them by hand.", ok ? "ok" : "err");
      }
    });
    drawMap();
  }

  window.WCDirections = { mount, sentence, buildSteps, miles, duration };
})();
