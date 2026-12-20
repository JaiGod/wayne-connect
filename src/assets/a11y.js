/* Wayne Connect — Accessibility Settings panel (every page).
   Self-contained: it does not depend on any other script, so it keeps working if another script fails
   or if the device has no WebGL. Every setting is saved on this device (localStorage, "wc:" prefix)
   and applied as an attribute on <html>, which the inline script in <head> also sets before first paint.

   Other scripts can read and react to the settings:
     WCPrefs.get("quality")            -> "auto" | "high" | "medium" | "low"
     WCPrefs.set("three", "off")       -> saves, applies, announces
     WCPrefs.all()                     -> { scale, contrast, motion, three, simple, lineSpacing, letterSpacing, readingFont, anim, quality, ... }
     WCPrefs.onChange(fn)              -> fn(all, changedName)
     document.addEventListener("wc:prefs", e => e.detail)   // same object as all()
*/
(() => {
  "use strict";
  if (window.WCPrefs) return;
  const root = document.documentElement;
  const PREFIX = "wc:";
  const SCALE_MIN = 0.9, SCALE_MAX = 1.5, SCALE_STEP = 0.1;
  const LEXEND = "https://fonts.googleapis.com/css2?family=Lexend:wght@400;700&display=swap";

  /* name -> allowed values (first one is the default) and the <html> attribute it drives */
  const DEFS = {
    contrast: { values: ["normal", "high"], attr: "data-contrast", show: "high" },
    three: { values: ["on", "off"], attr: "data-3d", show: "off" },
    simple: { values: ["off", "on"], attr: "data-simple", show: "on" },
    lineSpacing: { values: ["off", "on"], attr: "data-line-spacing", show: "on" },
    letterSpacing: { values: ["off", "on"], attr: "data-letter-spacing", show: "on" },
    readingFont: { values: ["off", "on"], attr: "data-reading-font", show: "on" },
    anim: { values: ["full", "reduced", "none"] },
    motion: { values: ["on", "off"] },
    quality: { values: ["auto", "high", "medium", "low"] },
    scale: {}
  };
  const NAMES = ["scale", "contrast", "motion", "three", "simple", "lineSpacing", "letterSpacing", "readingFont", "anim", "quality"];

  /* ---------- storage (safe when storage is blocked) ---------- */
  const mem = {};
  let storageOK = true;
  function read(k) {
    try { const v = localStorage.getItem(PREFIX + k); return v === null ? (k in mem ? mem[k] : null) : JSON.parse(v); }
    catch { return k in mem ? mem[k] : null; }
  }
  function write(k, v) {
    mem[k] = v;
    try { localStorage.setItem(PREFIX + k, JSON.stringify(v)); } catch { storageOK = false; }
  }
  function clear(k) {
    delete mem[k];
    try { localStorage.removeItem(PREFIX + k); } catch { storageOK = false; }
  }

  /* ---------- reading the current values ---------- */
  const osReduce = () => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return false; } };
  function motionChosen() { const m = read("motion"); return m === "on" || m === "off" || read("anim") === "none"; }
  function get(name) {
    if (name === "scale") { const s = +read("scale"); return s >= SCALE_MIN && s <= SCALE_MAX ? +s.toFixed(2) : 1; }
    if (name === "motion") return read("motion") === "off" || read("anim") === "none" ? "off" : "on";
    if (name === "anim") { if (get("motion") === "off") return "none"; const a = read("anim"); return a === "reduced" ? "reduced" : "full"; }
    const d = DEFS[name]; if (!d || !d.values) return undefined;
    const v = read(name); return d.values.includes(v) ? v : d.values[0];
  }
  /* "Automatic" graphics quality: a careful guess from what the browser tells us about the device. */
  function resolvedQuality() {
    const q = get("quality"); if (q !== "auto") return q;
    try {
      const n = navigator, mem8 = n.deviceMemory || 4, cores = n.hardwareConcurrency || 4;
      if ((n.connection && n.connection.saveData) || mem8 <= 2 || cores <= 2) return "low";
      if (mem8 <= 4 || cores <= 4 || matchMedia("(pointer: coarse)").matches) return "medium";
    } catch { /* fall through */ }
    return "high";
  }
  let webgl;
  function hasWebGL() {
    if (webgl !== undefined) return webgl;
    try { const c = document.createElement("canvas"); webgl = !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl"))); }
    catch { webgl = false; }
    return webgl;
  }
  function all() {
    const o = {}; NAMES.forEach(n => { o[n] = get(n); });
    o.qualityResolved = resolvedQuality(); o.motionChosen = motionChosen(); o.deviceReducedMotion = osReduce(); o.webgl = hasWebGL();
    return o;
  }

  /* ---------- applying to <html> ---------- */
  function apply() {
    for (const n of ["contrast", "three", "simple", "lineSpacing", "letterSpacing", "readingFont"]) {
      const d = DEFS[n], v = get(n);
      if (v === d.show) root.setAttribute(d.attr, v); else root.removeAttribute(d.attr);
    }
    const s = get("scale");
    if (s === 1 && read("scale") === null) root.style.removeProperty("--scale"); else root.style.setProperty("--scale", s);
    const anim = get("anim");
    root.setAttribute("data-anim", anim);
    root.style.setProperty("--anim", anim === "none" ? "0" : anim === "reduced" ? ".4" : "1");
    root.setAttribute("data-motion", get("motion"));
    root.setAttribute("data-quality", get("quality"));
    root.setAttribute("data-quality-resolved", resolvedQuality());
    if (!hasWebGL()) root.setAttribute("data-webgl", "none");
    if (get("readingFont") === "on" && !document.getElementById("wc-lexend")) {
      const l = document.createElement("link"); l.id = "wc-lexend"; l.rel = "stylesheet"; l.href = LEXEND; document.head.appendChild(l);
    }
  }

  /* ---------- change notification ---------- */
  const listeners = [];
  function emit(changed) {
    const detail = all();
    listeners.slice().forEach(fn => { try { fn(detail, changed); } catch (e) { console.error(e); } });
    try { document.dispatchEvent(new CustomEvent("wc:prefs", { detail })); } catch { /* very old browser */ }
    syncUI();
  }
  function say(msg) {
    if (!msg) return;
    /* WC is a top-level const in app.js (not on window); if app.js failed, even "typeof WC" throws, hence the try. */
    try { if (typeof WC.announce === "function") { WC.announce(msg); return; } } catch { /* use our own region */ }
    let live = document.getElementById("a11y-live");
    if (!live) { live = document.createElement("div"); live.id = "a11y-live"; live.className = "a11y-sr"; live.setAttribute("aria-live", "polite"); live.setAttribute("role", "status"); document.body.appendChild(live); }
    live.textContent = ""; setTimeout(() => { live.textContent = msg; }, 50);
  }

  /* Canvas effects decide once, at page load, whether to animate. So when motion is switched on or off we
     reload the page (keeping the panel open and the same control focused) to start or stop them cleanly. */
  function reloadForMotion(msg) {
    try {
      const a = document.activeElement;
      sessionStorage.setItem("wc:a11y-resume", JSON.stringify({ open: isOpen(), focus: a && a.id ? a.id : "", say: msg || "", y: window.scrollY }));
    } catch { /* no session storage: the page simply reloads */ }
    location.reload();
  }

  const LABEL = {
    contrast: v => "High contrast " + (v === "high" ? "on" : "off"),
    three: v => "3D effects " + (v === "off" ? "disabled" : "enabled"),
    simple: v => "Simplified view " + v,
    lineSpacing: v => "More line spacing " + v,
    letterSpacing: v => "More letter spacing " + v,
    readingFont: v => "Reading-friendly font " + v,
    motion: v => "Reduced motion " + (v === "off" ? "on" : "off"),
    anim: v => "Animation intensity: " + v,
    quality: v => "Graphics quality: " + (v === "auto" ? "automatic" : v),
    scale: v => "Text size " + Math.round(v * 100) + " percent"
  };

  function set(name, value, opts) {
    if (!NAMES.includes(name)) return false;
    const quiet = opts && opts.quiet;
    const before = get("motion");
    if (value === null || value === undefined) {
      clear(name);
      if (name === "motion" && read("anim") === "none") clear("anim");
      if (name === "anim" && read("motion") === "off") clear("motion");
    } else if (name === "scale") {
      const s = Math.min(SCALE_MAX, Math.max(SCALE_MIN, +(+value).toFixed(2)));
      if (!isFinite(s)) return false;
      write("scale", s);
    } else if (name === "motion") {
      if (value !== "on" && value !== "off") return false;
      write("motion", value);
      /* The switch and the "Animation intensity" choice always agree with each other. */
      if (value === "off") write("anim", "none"); else if (read("anim") === "none") write("anim", "full");
    } else if (name === "anim") {
      if (!DEFS.anim.values.includes(value)) return false;
      write("anim", value);
      if (value === "none") write("motion", "off"); else if (read("motion") === "off") write("motion", "on");
    } else {
      if (!DEFS[name].values.includes(value)) return false;
      write(name, value);
    }
    apply();
    const msg = LABEL[name](get(name)) + (storageOK ? "" : ". This browser is blocking saved settings, so it lasts for this page only");
    emit(name);
    if (get("motion") !== before && !(opts && opts.noReload)) { reloadForMotion(quiet ? "" : msg); return true; }
    if (!quiet) say(msg);
    return true;
  }

  function reset() {
    const before = get("motion");
    NAMES.forEach(clear);
    apply(); emit("reset");
    if (get("motion") !== before) reloadForMotion("All accessibility settings were reset");
    else say("All accessibility settings were reset");
  }

  window.WCPrefs = {
    get, set, all, reset,
    onChange(fn) { if (typeof fn === "function") listeners.push(fn); return () => { const i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); }; },
    resolvedQuality, hasWebGL, names: NAMES.slice()
  };

  /* ---------- the panel ---------- */
  const ICON = '<svg class="a11y-ico" viewBox="0 0 48 48" width="30" height="30" aria-hidden="true" focusable="false"><circle cx="24" cy="24" r="21" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="24" cy="13" r="3.6" fill="currentColor"/><path d="M11.5 19.5c8.3 2.4 16.7 2.4 25 0M24 22v8m0 0-6.5 9.5M24 30l6.5 9.5" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const sw = (id, name, label, help) => `<button type="button" class="a11y-switch" role="switch" aria-checked="false" id="a11y-${id}" data-pref="${name}"${help ? ` aria-describedby="a11y-${id}-help"` : ""}>
        <span class="a11y-switch-text"><span class="a11y-switch-label">${label}</span>${help ? `<span class="a11y-help" id="a11y-${id}-help">${help}</span>` : ""}</span>
        <span class="a11y-track" aria-hidden="true"><span class="a11y-thumb"></span></span><span class="a11y-state" aria-hidden="true">Off</span></button>`;
  const radios = (name, legend, help, opts) => `<fieldset class="a11y-radios"${help ? ` aria-describedby="a11y-${name}-help"` : ""}><legend>${legend}</legend>${help ? `<p class="a11y-help" id="a11y-${name}-help">${help}</p>` : ""}
        <div class="a11y-seg">${opts.map(([v, l]) => `<span class="a11y-opt"><input type="radio" name="a11y-${name}" id="a11y-${name}-${v}" value="${v}" data-pref="${name}"><label for="a11y-${name}-${v}">${l}</label></span>`).join("")}</div></fieldset>`;

  let fab, panel, lastFocus = null, closeTimer = 0;
  const isOpen = () => !!panel && !panel.hidden && panel.classList.contains("open");
  const calm = () => root.getAttribute("data-motion") === "off" || osReduce();

  function mount() {
    if (document.getElementById("a11y-fab")) return;
    const wrap = document.createElement("div");
    wrap.innerHTML = `<button type="button" class="a11y-fab" id="a11y-fab" aria-expanded="false" aria-controls="a11y-panel" aria-haspopup="dialog">${ICON}<span class="a11y-fab-label">Accessibility Settings</span></button>
    <section class="a11y-panel" id="a11y-panel" role="dialog" aria-modal="false" aria-labelledby="a11y-title" aria-describedby="a11y-intro" hidden>
      <header class="a11y-head">
        <span class="a11y-head-ico" aria-hidden="true">${ICON}</span>
        <h2 id="a11y-title" tabindex="-1">Accessibility Settings</h2>
        <button type="button" class="a11y-close" id="a11y-close" aria-label="Close accessibility settings"><span aria-hidden="true">×</span></button>
      </header>
      <div class="a11y-body">
        <p class="a11y-intro" id="a11y-intro">Make Wayne Connect easier to see, read and use. Your choices are saved on this device and apply to every page.</p>

        <section class="a11y-group" aria-labelledby="a11y-g-text"><h3 id="a11y-g-text">Text size</h3>
          <div class="a11y-size" role="group" aria-labelledby="a11y-g-text">
            <button type="button" class="a11y-btn" id="a11y-text-down" aria-label="Make text smaller">A−</button>
            <output class="a11y-pct" id="a11y-pct" aria-label="Current text size">100%</output>
            <button type="button" class="a11y-btn" id="a11y-text-up" aria-label="Make text larger">A+</button>
            <button type="button" class="a11y-btn a11y-btn-quiet" id="a11y-text-reset" aria-label="Reset text size to 100 percent">Reset</button>
          </div>
        </section>

        <section class="a11y-group" aria-labelledby="a11y-g-display"><h3 id="a11y-g-display">Display</h3>
          ${sw("contrast", "contrast", "High contrast", "Near-black background, off-white text and clear borders.")}
          ${sw("simple", "simple", "Simplified view", "Hides decorations and background art. All content stays.")}
          ${sw("three", "three", "Disable 3D effects", "Shows still pictures in place of the live 3D scenes.")}
          <p class="a11y-note" id="a11y-webgl-note" hidden>This device cannot show live 3D, so still pictures are used.</p>
        </section>

        <section class="a11y-group" aria-labelledby="a11y-g-motion"><h3 id="a11y-g-motion">Motion</h3>
          <p class="a11y-note a11y-os" id="a11y-os-note" hidden>Your device asks for less motion</p>
          ${sw("motion", "motion", "Reduced motion", "Stops animations and moving backgrounds.")}
          ${radios("anim", "Animation intensity", "", [["full", "Full"], ["reduced", "Reduced"], ["none", "None"]])}
        </section>

        <section class="a11y-group" aria-labelledby="a11y-g-read"><h3 id="a11y-g-read">Reading assistance</h3>
          ${sw("line", "lineSpacing", "More line spacing", "")}
          ${sw("letter", "letterSpacing", "More letter spacing", "")}
          ${sw("font", "readingFont", "Reading-friendly font", "Switches the site to the Lexend typeface.")}
        </section>

        <section class="a11y-group" aria-labelledby="a11y-g-gfx"><h3 id="a11y-g-gfx">Graphics</h3>
          ${radios("quality", "Graphics quality", "Lower quality is easier on older phones and computers.", [["auto", "Automatic"], ["high", "High"], ["medium", "Medium"], ["low", "Low"]])}
        </section>

        <div class="a11y-foot">
          <button type="button" class="a11y-btn a11y-reset" id="a11y-reset">Reset settings</button>
          <p class="a11y-help">Returns every setting on this panel to its default.</p>
        </div>
      </div>
    </section>`;
    fab = wrap.querySelector("#a11y-fab"); panel = wrap.querySelector("#a11y-panel");
    document.body.appendChild(fab); document.body.appendChild(panel);

    fab.addEventListener("click", () => (isOpen() ? close(true) : open()));
    panel.querySelector("#a11y-close").addEventListener("click", () => close(true));
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape" || !isOpen()) return;
      const a = document.activeElement, mine = !a || a === document.body || panel.contains(a) || a === fab;
      if (!mine && a.closest && a.closest("#ai-panel,#m-panel,#splash")) return; /* let that panel handle its own Escape */
      close(mine);
    });

    panel.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b || !panel.contains(b)) return;
      if (b.getAttribute("role") === "switch") {
        const n = b.dataset.pref, on = b.getAttribute("aria-checked") === "true";
        if (n === "contrast") set(n, on ? "normal" : "high");
        else if (n === "three") set(n, on ? "on" : "off");          /* switch on = 3D disabled */
        else if (n === "motion") set(n, on ? "on" : "off");         /* switch on = reduced motion */
        else set(n, on ? "off" : "on");
      } else if (b.id === "a11y-text-up" || b.id === "a11y-text-down") {
        const cur = get("scale"), next = +(cur + (b.id === "a11y-text-up" ? SCALE_STEP : -SCALE_STEP)).toFixed(2);
        if (next > SCALE_MAX + 0.001) say("Text is already at the largest size, 150 percent");
        else if (next < SCALE_MIN - 0.001) say("Text is already at the smallest size, 90 percent");
        else set("scale", next);
      } else if (b.id === "a11y-text-reset") { set("scale", null, { quiet: true }); say("Text size reset to 100 percent"); }
      else if (b.id === "a11y-reset") reset();
    });
    panel.addEventListener("change", (e) => { const r = e.target; if (r && r.type === "radio" && r.checked && r.dataset.pref) set(r.dataset.pref, r.value); });

    /* Stay clear of the AI guide button: sit directly above it, or beside it while its panel is open. */
    const place = () => {
      const ai = document.getElementById("ai-fab"), aiPanel = document.getElementById("ai-panel");
      const vw = root.clientWidth, vh = window.innerHeight;
      let bottom = 20, right = vw <= 600 ? 12 : 20, side = false;
      if (ai && ai.getClientRects().length) {
        const r = ai.getBoundingClientRect();
        right = Math.max(8, vw - r.right);
        if (aiPanel && aiPanel.classList.contains("open") && vw > 600 && r.left > 76) { side = true; right = vw - r.left + 12; bottom = Math.max(8, vh - r.bottom); }
        else bottom = Math.max(8, vh - r.top + 12);
      }
      root.style.setProperty("--a11y-fab-bottom", Math.round(bottom) + "px");
      root.style.setProperty("--a11y-fab-right", Math.round(right) + "px");
      fab.classList.toggle("a11y-fab-side", side);
    };
    const watchAI = () => {
      const ai = document.getElementById("ai-fab"), aiPanel = document.getElementById("ai-panel");
      if (!ai || ai.dataset.a11yWatched) return place();
      ai.dataset.a11yWatched = "1";
      try { new ResizeObserver(place).observe(ai); } catch { /* resize listener below still runs */ }
      if (aiPanel) new MutationObserver(() => { if (aiPanel.classList.contains("open") && isOpen()) close(false); place(); }).observe(aiPanel, { attributes: true, attributeFilter: ["class"] });
      place();
    };
    addEventListener("resize", place); addEventListener("load", watchAI);
    watchAI(); setTimeout(watchAI, 0); setTimeout(watchAI, 600);
    document.addEventListener("wc:prefs", () => requestAnimationFrame(place));

    syncUI();

    /* Coming back from a reload caused by a motion change: reopen and put focus back where it was. */
    try {
      const raw = sessionStorage.getItem("wc:a11y-resume");
      if (raw) {
        sessionStorage.removeItem("wc:a11y-resume");
        const st = JSON.parse(raw);
        if (st.open) { open(true); const el = st.focus && document.getElementById(st.focus); if (el) el.focus({ preventScroll: true }); }
        if (typeof st.y === "number") window.scrollTo(0, st.y);
        if (st.say) setTimeout(() => say(st.say), 400);
      }
    } catch { /* nothing to resume */ }
  }

  function open(noFocusMove) {
    if (!panel) return;
    clearTimeout(closeTimer);
    /* Only one floating panel at a time, so nothing overlaps. */
    const aiPanel = document.getElementById("ai-panel"), mPanel = document.getElementById("m-panel");
    try { if (aiPanel && aiPanel.classList.contains("open")) document.getElementById("ai-close").click(); } catch { /* ignore */ }
    try { if (mPanel && mPanel.classList.contains("open") && root.clientWidth <= 640) document.getElementById("m-x").click(); } catch { /* ignore */ }
    lastFocus = fab;
    panel.hidden = false;
    void panel.offsetWidth;            /* start the opening transition */
    panel.classList.add("open");
    fab.setAttribute("aria-expanded", "true");
    syncUI();
    if (!noFocusMove) panel.querySelector("#a11y-title").focus({ preventScroll: true });
  }
  function close(returnFocus) {
    if (!panel || panel.hidden) return;
    panel.classList.remove("open");
    fab.setAttribute("aria-expanded", "false");
    const done = () => { if (!panel.classList.contains("open")) panel.hidden = true; };
    clearTimeout(closeTimer);
    if (calm()) done(); else closeTimer = setTimeout(done, 220);
    if (returnFocus && lastFocus) lastFocus.focus({ preventScroll: true });
  }

  function syncUI() {
    if (!panel) return;
    const v = all(), q = (s) => panel.querySelector(s);
    const on = { contrast: v.contrast === "high", three: v.three === "off", simple: v.simple === "on", lineSpacing: v.lineSpacing === "on", letterSpacing: v.letterSpacing === "on", readingFont: v.readingFont === "on", motion: v.motion === "off" };
    panel.querySelectorAll('[role="switch"]').forEach(b => {
      const state = !!on[b.dataset.pref];
      b.setAttribute("aria-checked", String(state));
      const s = b.querySelector(".a11y-state"); if (s) s.textContent = state ? "On" : "Off";
    });
    ["anim", "quality"].forEach(n => panel.querySelectorAll(`input[name="a11y-${n}"]`).forEach(r => { r.checked = r.value === v[n]; }));
    const pct = Math.round(v.scale * 100) + "%";
    q("#a11y-pct").textContent = pct;
    q("#a11y-text-down").setAttribute("aria-disabled", String(v.scale <= SCALE_MIN + 0.001));
    q("#a11y-text-up").setAttribute("aria-disabled", String(v.scale >= SCALE_MAX - 0.001));
    /* Device asks for less motion, and the visitor has not chosen yet: point at the switch. */
    const hint = v.deviceReducedMotion && !v.motionChosen;
    q("#a11y-os-note").hidden = !v.deviceReducedMotion;
    q("#a11y-motion").classList.toggle("a11y-suggest", hint);
    q("#a11y-webgl-note").hidden = v.webgl;
    /* Keep the toolbar's Motion button in step. */
    const mb = document.getElementById("btn-motion");
    if (mb) { const m = v.motion !== "off"; mb.setAttribute("aria-pressed", String(m)); mb.textContent = m ? "✨ Motion" : "⏸ Motion off"; }
  }

  /* Another tab or the toolbar changed something: pick it up. */
  addEventListener("storage", (e) => { if (!e.key || e.key.indexOf(PREFIX) === 0) { apply(); emit("storage"); } });
  document.addEventListener("wc:applied", () => { apply(); syncUI(); });
  try { const mq = matchMedia("(prefers-reduced-motion: reduce)"); (mq.addEventListener ? mq.addEventListener.bind(mq, "change") : mq.addListener.bind(mq))(() => syncUI()); } catch { /* ignore */ }

  apply();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
})();
