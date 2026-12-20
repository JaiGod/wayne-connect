/* Wayne Connect — the Wayne Community Tree (home page).
   One oak, eleven paper lanterns (one per kind of help) and four stone buttons.
   - Live 3D: Blender models drawn with Three.js (assets/scene3d.js, loaded only when it can run).
   - Fallback: the same tree as two Blender renders with clickable lantern spots (assets/tree/).
   Either way every control is a normal HTML button or link. */
(() => {
  const COLORS = { food: "#ff7a2f", health: "#2fc4a6", mental: "#8a5cf0", seniors: "#ff9b2f", recreation: "#3b82f6", education: "#f5c518", housing: "#e5484d", government: "#3fa34d", transport: "#ff4f8b", youth: "#4cb0ff", volunteer: "#9ccc3c" };
  const STONES = [
    { label: "Find Resources", href: "resources.html", icon: "🔎" },
    { label: "Events", href: "events.html", icon: "📅" },
    { label: "Volunteer", href: "resources.html?cat=volunteer", icon: "🤝" },
    { label: "Get Help Now", href: "help.html", icon: "🆘" }
  ];
  const root = document.documentElement;
  const sfx = (n, v) => window.WCAudio?.sfx?.(n, v);
  const motionOn = () => root.dataset.motion !== "off" && root.dataset.anim !== "none";
  const webgl = () => { try { const c = document.createElement("canvas"); return !!(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl"))); } catch { return false; } };
  const autoQuality = () => { const small = Math.min(screen.width, screen.height) < 700, weak = (navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4; return small && weak ? "low" : small || weak ? "medium" : "high"; };

  async function init() {
    const box = document.getElementById("community-tree"); if (!box || box.dataset.ready) return; box.dataset.ready = "1";
    const host = box.querySelector(".scene3d"), fallback = box.querySelector(".scene3d-fallback"), info = box.querySelector(".ct-info"), status = box.querySelector(".scene3d-status");
    const cats = CATEGORIES.map(c => ({ ...c, count: RESOURCES.filter(r => r.cats.includes(c.id)).length }));
    let scene = null, lit = false, picked = null, stepped = null, token = 0;

    // ---- fallback picture with lantern spots (also what loads first, and what "3D off" shows)
    let spots = [];
    try { spots = (await (await fetch("assets/tree/spots.json")).json()).lanterns; } catch { /* offline without cache: picture only */ }
    fallback.innerHTML = `<div class="ct-pic">
        <img class="ct-day" src="assets/tree/tree-day.webp" width="1200" height="1030" alt="A large oak tree with paper lanterns hanging from its branches" decoding="async">
        <img class="ct-lit" src="assets/tree/tree-lit.webp" width="1200" height="1030" alt="" aria-hidden="true" decoding="async" loading="lazy">
        ${spots.map(s => { const c = cats.find(x => x.id === s.cat); return c ? `<button class="ct-spot" type="button" data-cat="${c.id}" style="left:${s.x}%;top:${s.y}%;--c:${COLORS[c.id]}" aria-label="${c.label}: ${c.count} verified places"><span class="ct-tag">${c.icon} ${c.label}</span></button>` : ""; }).join("")}
      </div>`;
    fallback.addEventListener("click", (e) => { const b = e.target.closest(".ct-spot"); if (b) show(b.dataset.cat); });

    function show(id) {
      const c = cats.find(x => x.id === id); if (!c) return; picked = id;
      fallback.querySelectorAll(".ct-spot").forEach(b => b.classList.toggle("picked", b.dataset.cat === id));
      scene?.pick(id);
      const list = RESOURCES.filter(r => r.cats.includes(id)).slice(0, 4);
      info.style.setProperty("--c", COLORS[id]);
      info.innerHTML = `<div class="ct-badge" aria-hidden="true">${c.icon}</div><h3>${c.label}</h3>
        <p><b>${c.count}</b> verified ${c.count === 1 ? "place" : "places"} on this branch, plus more from the live map.</p>
        <ul>${list.map(r => `<li><a href="resource.html?id=${encodeURIComponent(r.id)}"><b>${WC.esc(r.name)}</b></a>${r.phone ? ` · <a href="tel:${r.phone.replace(/\D/g, "")}">${r.phone}</a>` : ""}</li>`).join("")}</ul>
        <a class="btn btn-primary" href="resources.html?cat=${id}">Explore ${c.label} →</a>`;
      WC.announce?.(`${c.label}: ${c.count} verified places.`);
      sfx("sparkle", 0.6);
    }

    // ---- lantern light
    const lightBtn = box.querySelector("#ct-light");
    lightBtn.addEventListener("click", () => {
      lit = !lit; box.classList.toggle("glowing", lit); lightBtn.setAttribute("aria-pressed", lit);
      lightBtn.textContent = lit ? "🌙 Turn lanterns off" : "🏮 Light the lanterns";
      scene?.setLit(lit); sfx(lit ? "success" : "close", 0.6); WC.announce?.(lit ? "The lanterns are lit." : "The lanterns are off.");
    });

    // ---- live 3D: start, stop and restart as settings change
    const want3d = () => root.dataset["3d"] !== "off" && root.dataset.simple !== "on" && root.dataset.contrast !== "high" && webgl();
    const quality = () => stepped || (["high", "medium", "low"].includes(root.dataset.quality) ? root.dataset.quality : autoQuality());
    let busy = false, again = false;
    async function start() {
      if (busy) { again = true; return; }          // one scene at a time: a second start waits for the first to finish
      busy = true;
      try { await startNow(); } finally { busy = false; if (again) { again = false; start(); } }
    }
    async function startNow() {
      const mine = ++token;
      if (scene) { scene.dispose(); scene = null; }
      box.classList.remove("is-3d");
      if (!want3d()) { status.textContent = ""; return; }
      status.textContent = "Loading the 3D tree…";
      try {
        const mod = await import(new URL("scene3d.js?v=" + (document.currentScript?.dataset.v || WC_VERSION), SCRIPT_BASE).href);
        if (mine !== token) return;
        const sc = await mod.createScene(host, {
          categories: cats, colors: COLORS, stones: STONES, quality: quality(), auto: !["high", "medium", "low"].includes(root.dataset.quality) && !stepped,
          motion: motionOn(), lit, dark: root.dataset.theme === "dark",
          onLantern: show, onStone: () => sfx("click", 0.5),
          onSlow: (lv) => { stepped = lv === "high" ? "medium" : "low"; start(); },
          onLost: () => { root.dataset.webglLost = "1"; if (scene) { scene.dispose(); scene = null; } box.classList.remove("is-3d"); status.textContent = ""; }
        });
        if (mine !== token) { sc.dispose(); return; }
        scene = sc; box.classList.add("is-3d"); status.textContent = ""; if (picked) scene.pick(picked);
      } catch (err) { console.warn("3D tree unavailable, showing the picture instead.", err); status.textContent = ""; box.classList.remove("is-3d"); }
    }
    let last = "";
    const key = () => [root.dataset["3d"], root.dataset.simple, root.dataset.quality, root.dataset.contrast].join("|");
    let syncT = 0;
    const syncNow = () => { if (key() !== last) { last = key(); stepped = null; start(); } else if (scene) { scene.setMotion(motionOn()); scene.setDark(root.dataset.theme === "dark"); } };
    const sync = () => { clearTimeout(syncT); syncT = setTimeout(syncNow, 150); };   // several settings can change at once (Reset)
    document.addEventListener("wc:prefs", sync);
    new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ["data-theme", "data-motion", "data-3d", "data-simple", "data-quality", "data-anim", "data-contrast"] });
    last = key();
    // wait until the tree is near the screen before downloading the 3D files
    if ("IntersectionObserver" in window) { const io = new IntersectionObserver((es) => { if (es.some(e => e.isIntersecting)) { io.disconnect(); start(); } }, { rootMargin: "300px" }); io.observe(host); } else start();

    // ---- hang a leaf (kept on this device only)
    const form = box.querySelector("#ct-form"), input = box.querySelector("#ct-note"), list = box.querySelector("#ct-notes");
    const notes = () => WC.store.get("tree-leaves", []);
    const draw = () => { list.innerHTML = notes().map(n => `<li>🍃 ${WC.esc(n)}</li>`).join(""); const k = notes().length; box.querySelector("#ct-count").textContent = k ? `${k} ${k > 1 ? "leaves" : "leaf"} on your tree` : ""; };
    form.addEventListener("submit", (e) => { e.preventDefault(); const v = input.value.trim().slice(0, 80); if (!v) return; WC.store.set("tree-leaves", [...notes(), v].slice(-24)); input.value = ""; draw(); sfx("save", 0.6); WC.announce?.("Your leaf is on the tree."); });
    draw();
  }
  const SCRIPT_BASE = document.currentScript ? document.currentScript.src : location.href;
  const WC_VERSION = (SCRIPT_BASE.match(/[?&]v=([\w.]+)/) || [])[1] || "1";
  (window.WCInit = window.WCInit || {}).tree = init;
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
