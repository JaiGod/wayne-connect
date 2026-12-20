/* Wayne Connect — interactive extras: one ambient forest layer (drifting leaves by day,
   stars and fireflies at night), voice search, read-aloud, sharing, helpful ratings,
   scroll reveal and live search hints.
   Every animation turns off when the visitor has "reduce motion" set. */
(() => {
  const { $, $$, store, announce } = WC;
  const rootData = document.documentElement.dataset;
  const calm = rootData.motion === "off" || rootData.simple === "on" || rootData.anim === "none";

  /* ---------- One calm ambient layer behind every page ----------
     A misty sky (CSS) sits at the very back; on top of it:
     Day (light theme): a few leaves drifting down, low opacity.
     Night (dark theme): a sparse, quiet star field and a few fireflies.
     Follows the theme and the display settings live; pauses when the tab is hidden. */
  function ambient() {
    const root = document.documentElement;
    const cv = document.createElement("canvas"); cv.id = "starfield"; cv.className = "ambient"; cv.setAttribute("aria-hidden", "true"); document.body.prepend(cv);
    // Misty sky behind the whole page (colors and drift live in forest.css)
    if (!$("#wc-sky")) document.body.insertAdjacentHTML("afterbegin", '<div id="wc-sky" aria-hidden="true"><i></i><i></i><i></i><i></i></div>');
    const ctx = cv.getContext("2d"), dpr = Math.min(2, devicePixelRatio || 1), R = Math.random;
    const LEAF = ["#6b8f3a", "#2e7d4f", "#5f7f33", "#a47148", "#c79a3a"];
    let W = 0, H = 0, mode = "", leaves = [], stars = [], flies = [], raf = 0, last = 0;
    const still = () => root.dataset.motion === "off" || root.dataset.anim === "none";
    const simple = () => root.dataset.simple === "on" || root.dataset.contrast === "high";
    const low = () => root.dataset.quality === "low";
    const newLeaf = (anywhere) => ({ x: R() * W, y: anywhere ? R() * H : -30, s: 9 + R() * 9, vy: 9 + R() * 13, vx: -5 + R() * 10, rot: R() * 6.28, vr: (R() - 0.5) * 0.5, sw: R() * 6.28, a: 0.24 + R() * 0.16, c: LEAF[Math.floor(R() * LEAF.length)] });
    function setup() {
      cancelAnimationFrame(raf); raf = 0;
      W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      mode = simple() ? "off" : root.dataset.theme === "dark" ? "night" : "day";
      leaves = []; stars = []; flies = [];
      if (mode === "day" && !still()) leaves = Array.from({ length: Math.min(low() ? 6 : 14, Math.max(3, Math.round(W / (low() ? 220 : 105)))) }, () => newLeaf(true));
      if (mode === "night") {
        // about 40% of the old star density
        stars = Array.from({ length: Math.round(W * H / (low() ? 32000 : 16250)) }, () => ({ x: R() * W, y: R() * H, r: 0.5 + R() * 1.1, p: R() * 6.28, s: 0.3 + R() * 0.9 }));
        if (!still()) flies = Array.from({ length: low() ? 3 : W < 600 ? 4 : 7 }, () => ({ x: R() * W, y: H * (0.35 + R() * 0.65), p: R() * 6.28, q: R() * 6.28, v: 5 + R() * 9 }));
      }
      ctx.clearRect(0, 0, W, H);
      if (mode === "off" || (mode === "day" && still())) return;
      if (still()) draw(0, 0); else if (!document.hidden) { last = 0; raf = requestAnimationFrame(frame); }
    }
    function leafShape(l) {
      const s = l.s;
      ctx.save(); ctx.translate(l.x, l.y); ctx.rotate(l.rot); ctx.globalAlpha = l.a; ctx.fillStyle = l.c;
      ctx.beginPath(); ctx.moveTo(-s, 0); ctx.quadraticCurveTo(0, -s * 0.62, s, 0); ctx.quadraticCurveTo(0, s * 0.62, -s, 0); ctx.fill();
      ctx.globalAlpha = l.a * 0.9; ctx.strokeStyle = "#f6f0e1"; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(-s * 0.85, 0); ctx.lineTo(s * 0.8, 0); ctx.stroke();
      ctx.restore();
    }
    function draw(t, dt) {
      ctx.clearRect(0, 0, W, H);
      if (mode === "day") {
        for (let i = 0; i < leaves.length; i++) {
          const l = leaves[i];
          l.sw += dt * 0.9; l.y += l.vy * dt; l.x += (l.vx + Math.sin(l.sw) * 14) * dt; l.rot += l.vr * dt + Math.cos(l.sw) * 0.004;
          if (l.y > H + 30 || l.x < -40 || l.x > W + 40) leaves[i] = newLeaf(false);
          leafShape(l);
        }
      } else if (mode === "night") {
        ctx.fillStyle = "#f6f0e1";
        for (const q of stars) { ctx.globalAlpha = 0.22 + 0.38 * (0.5 + 0.5 * Math.sin(q.p + t / 1000 * q.s)); ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, 6.28); ctx.fill(); }
        for (const f of flies) {
          f.p += dt * 0.5; f.q += dt * 1.3;
          f.x += Math.cos(f.p) * f.v * dt; f.y += Math.sin(f.p * 1.7) * f.v * 0.6 * dt;
          if (f.x < -10) f.x = W + 10; if (f.x > W + 10) f.x = -10; f.y = Math.max(H * 0.25, Math.min(H - 6, f.y));
          const glow = Math.max(0, Math.sin(f.q)); if (glow < 0.05) continue;
          ctx.globalAlpha = glow * 0.16; ctx.fillStyle = "#e3b23c"; ctx.beginPath(); ctx.arc(f.x, f.y, 6, 0, 6.28); ctx.fill();
          ctx.globalAlpha = glow * 0.85; ctx.fillStyle = "#f3d98c"; ctx.beginPath(); ctx.arc(f.x, f.y, 1.6, 0, 6.28); ctx.fill();
        }
        ctx.fillStyle = "#f6f0e1";
      }
      ctx.globalAlpha = 1;
    }
    function frame(t) {
      raf = requestAnimationFrame(frame);
      if (t - last < 32) return; // ~30 fps is plenty for slow drift
      const dt = last ? Math.min(0.1, (t - last) / 1000) : 0; last = t; draw(t, dt);
    }
    let rz; addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(setup, 150); });
    document.addEventListener("visibilitychange", () => { cancelAnimationFrame(raf); raf = 0; if (!document.hidden && mode !== "off" && !still()) { last = 0; raf = requestAnimationFrame(frame); } });
    new MutationObserver(setup).observe(root, { attributes: true, attributeFilter: ["data-theme", "data-motion", "data-simple", "data-anim", "data-quality", "data-contrast"] });
    setup();
    window.WCAmbient = { get mode() { return mode; }, get count() { return leaves.length + flies.length; }, get stars() { return stars.length; }, get running() { return !!raf; } };
  }

  /* ---------- Animated hero headline: words rise in, then a vine underline draws itself ---------- */
  function heroTitle() {
    const h = $(".hero h1"); if (!h || h.dataset.anim) return; h.dataset.anim = "1";
    h.setAttribute("aria-label", h.textContent.trim());
    let i = 0;
    const wrap = (text, extra = "") => text.split(/(\s+)/).map(t => /^\s+$/.test(t) || !t ? t : `<span class="w ${extra}" aria-hidden="true" style="--i:${i++}">${t}</span>`).join("");
    const parts = [...h.childNodes].map(n => n.nodeType === 3 ? wrap(n.textContent) : n.classList?.contains("shimmer") ? `<span class="hl">${wrap(n.textContent, "shimmer")}<svg class="swoosh" viewBox="0 0 300 24" preserveAspectRatio="none" aria-hidden="true"><path d="M4 16 C 60 4, 140 4, 200 12 S 280 22, 296 8"/></svg></span>` : n.outerHTML);
    h.innerHTML = parts.join("");
    h.style.setProperty("--n", i);
    // Replay the reveal when the headline is clicked, just for fun
    h.addEventListener("click", () => { h.classList.remove("go"); void h.offsetWidth; h.classList.add("go"); });
    requestAnimationFrame(() => h.classList.add("go"));
    document.querySelectorAll(".hero .pill, .hero .lead, .hero-search, .hero .quick").forEach((el, k) => { el.classList.add("rise"); el.style.setProperty("--d", (k === 0 ? 0 : 700 + k * 150) + "ms"); });
  }

  /* ---------- Cards fade in as you scroll ---------- */
  function reveal() {
    if (calm || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver((es) => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -40px 0px" });
    const watch = () => $$("section.block .card:not(.reveal)").forEach(c => { if (c.getBoundingClientRect().top > innerHeight) { c.classList.add("reveal"); io.observe(c); } });
    watch(); new MutationObserver(watch).observe(document.body, { childList: true, subtree: true });
  }

  /* ---------- Rotating search ideas typed into the home search box ---------- */
  function typewriter() {
    const el = $("#home-q"); if (!el || calm) return;
    const ideas = ["food pantry open Tuesday", "free things for seniors", "swim lessons for kids", "help with my heating bill", "flu shot near me", "quiet place to study", "rides to appointments"];
    let i = 0, j = 0, del = false;
    const tick = () => {
      if (document.activeElement === el || el.value) { setTimeout(tick, 800); return; }
      const w = ideas[i]; j += del ? -1 : 1; el.placeholder = "Try “" + w.slice(0, j) + "”";
      if (!del && j === w.length) { del = true; setTimeout(tick, 1600); return; }
      if (del && j === 0) { del = false; i = (i + 1) % ideas.length; }
      setTimeout(tick, del ? 30 : 70);
    };
    setTimeout(tick, 1200);
  }

  /* ---------- Voice search (where the browser supports it) ---------- */
  function voice() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) return;
    [["#home-q", ".hero-search"], ["#q", "#search-form"]].forEach(([inp, form]) => {
      const input = $(inp), f = $(form); if (!input || !f || input.nextElementSibling?.classList.contains("mic")) return;
      const btn = document.createElement("button"); btn.type = "button"; btn.className = "btn btn-ghost mic"; btn.setAttribute("aria-label", "Search by voice"); btn.textContent = "🎤";
      input.insertAdjacentElement("afterend", btn);
      btn.addEventListener("click", () => {
        const rec = new SR(); rec.lang = "en-US"; rec.interimResults = true;
        btn.classList.add("listening"); announce("Listening. Say what you need.");
        rec.onresult = (e) => { input.value = [...e.results].map(r => r[0].transcript).join(""); input.dispatchEvent(new Event("input", { bubbles: true })); };
        rec.onend = () => { btn.classList.remove("listening"); if (input.value.trim()) f.requestSubmit(); };
        rec.onerror = (e) => { btn.classList.remove("listening"); if (e.error !== "aborted" && e.error !== "no-speech") announce("Voice search is unavailable here: " + (e.error === "not-allowed" ? "the microphone is blocked. Click the lock icon by the web address and allow the microphone." : e.error)); if (e.error === "not-allowed") alertBox("🎙 The microphone is blocked. Click the 🔒 lock icon next to the web address → Microphone → Allow. Built-in app browsers may never allow it; Chrome and Edge do."); };
        rec.start();
      });
    });
  }

  function alertBox(msg) { const t = document.querySelector(".voice-toast"); if (!t) return; t.innerHTML = msg + '<button class="v-x" aria-label="Close">×</button>'; t.hidden = false; t.querySelector(".v-x").onclick = () => t.hidden = true; }

  /* ---------- Card tools: listen, share, helpful ---------- */
  function cardTools() {
    const votes = () => store.get("votes", {});
    document.addEventListener("click", async (e) => {
      const b = e.target.closest("[data-tool]"); if (!b) return;
      const card = b.closest(".res"), id = b.dataset.id, r = RESOURCES.find(x => x.id === id);
      if (b.dataset.tool === "listen") {
        if (!("speechSynthesis" in window)) return;
        if (speechSynthesis.speaking) { speechSynthesis.cancel(); b.setAttribute("aria-pressed", "false"); return; }
        const text = r ? `${r.name}. ${r.desc} Address: ${r.address}. ${r.hours ? "Hours: " + r.hours + "." : ""} ${r.phone ? "Phone: " + r.phone.split("").join(" ") + "." : ""}` : card.innerText;
        const u = new SpeechSynthesisUtterance(text); u.rate = 0.95; u.onend = () => b.setAttribute("aria-pressed", "false");
        b.setAttribute("aria-pressed", "true"); speechSynthesis.speak(u);
      } else if (b.dataset.tool === "share") {
        const url = new URL(`resources.html?q=${encodeURIComponent(r?.name || "")}#r-${id}`, location.href).href;
        const text = r ? `${r.name}${r.phone ? " — " + r.phone : ""}` : "";
        try { if (navigator.share) await navigator.share({ title: r?.name, text, url }); else { await navigator.clipboard.writeText(text + "\n" + url); b.textContent = "✓ Link copied"; setTimeout(() => b.textContent = "🔗 Share", 1800); } } catch { /* canceled */ }
      } else if (b.dataset.tool === "vote") {
        const v = votes(); v[id] = b.dataset.v; store.set("votes", v);
        card.querySelectorAll('[data-tool="vote"]').forEach(x => x.setAttribute("aria-pressed", x.dataset.v === v[id]));
        announce(b.dataset.v === "up" ? "Thanks! Marked as helpful." : "Thanks for the feedback.");
        card.querySelector(".vote-msg").textContent = b.dataset.v === "up" ? "Thanks!" : "Thanks. We'll recheck it.";
      }
    });
    // Restore previous votes when cards render
    new MutationObserver(() => { const v = votes(); $$('[data-tool="vote"]').forEach(x => x.setAttribute("aria-pressed", v[x.dataset.id] === x.dataset.v)); }).observe(document.body, { childList: true, subtree: true });
  }

  /* ---------- Back-to-top button ---------- */
  function backToTop() {
    const b = document.createElement("button"); b.className = "btn btn-ghost btn-sm"; b.id = "to-top"; b.textContent = "↑ Top"; b.hidden = true;
    b.style.cssText = "position:fixed;left:20px;bottom:20px;z-index:70;background:var(--surface)";
    b.onclick = () => { scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" }); $("#main").focus({ preventScroll: true }); };
    document.body.appendChild(b); addEventListener("scroll", () => b.hidden = scrollY < 700, { passive: true });
  }

  // Things that belong to a page's own content; re-run after a book-turn swaps the page in
  (window.WCInit = window.WCInit || {}).common = () => { heroTitle(); typewriter(); voice(); };
  document.addEventListener("DOMContentLoaded", () => { heroTitle(); ambient(); reveal(); typewriter(); voice(); cardTools(); backToTop(); });
})();
