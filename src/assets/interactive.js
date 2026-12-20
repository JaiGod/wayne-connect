/* Wayne Connect — interactive extras: animated twilight sky, sparkles, voice search,
   read-aloud, sharing, helpful ratings, scroll reveal and live search hints.
   Every animation turns off when the visitor has "reduce motion" set. */
(() => {
  const { $, $$, store, announce } = WC;
  const calm = document.documentElement.dataset.motion === "off";

  /* ---------- Twilight sky with drifting haze and twinkling stars (home hero) ---------- */
  function sky() {
    const hero = $(".hero"); if (!hero) return;
    hero.insertAdjacentHTML("afterbegin", `<div class="sky" aria-hidden="true"><div class="haze h1"></div><div class="haze h2"></div><div class="haze h3"></div><canvas id="stars"></canvas></div>`);
    const cv = $("#stars"), ctx = cv.getContext("2d");
    let W, H, stars = [], shoot = null, raf, dpr = Math.min(2, devicePixelRatio || 1);
    const size = () => {
      W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const tints = ["#ffffff", "#ffffff", "#ffffff", "#ffe1c7", "#d9c6ff", "#bff3f5"];
      stars = Array.from({ length: Math.round(W * H / 1700) }, () => ({ x: Math.random() * W, y: Math.random() * H, r: Math.random() < 0.08 ? 1.6 + Math.random() * 1.2 : Math.random() * 1.3 + 0.3, p: Math.random() * 6.28, s: 0.6 + Math.random() * 2.2, c: tints[Math.floor(Math.random() * tints.length)] }));
    };
    const skyEl = $(".sky");
    const draw = (t) => {
      if (!cv.isConnected) return; // page was swapped by a book turn
      ctx.clearRect(0, 0, W, H);
      const L = window.WCAudio?.level || 0; // music bass level: the sky pulses with the beat
      skyEl.style.setProperty("--pulse", L.toFixed(3));
      for (const s of stars) {
        const a = Math.min(1, 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(s.p + t / 1000 * s.s)) + L * 0.6);
        ctx.globalAlpha = a; ctx.fillStyle = s.c; ctx.beginPath(); ctx.arc(s.x, s.y, s.r * (1 + L * 1.2), 0, 6.28); ctx.fill();
        if (s.r > 1.5) { const g = (a - 0.4) * 1.6; if (g > 0) { const len = 5 + s.r * 4 * g; ctx.globalAlpha = g * 0.8; ctx.fillRect(s.x - len, s.y - 0.5, len * 2, 1); ctx.fillRect(s.x - 0.5, s.y - len, 1, len * 2); } }
      }
      if (!shoot && Math.random() < 0.012) shoot = { x: Math.random() * W * 0.7, y: Math.random() * H * 0.3, v: 9, life: 1 };
      if (shoot) {
        const g = ctx.createLinearGradient(shoot.x, shoot.y, shoot.x - 90, shoot.y - 36);
        g.addColorStop(0, "rgba(255,255,255,.95)"); g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.globalAlpha = shoot.life; ctx.strokeStyle = g; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(shoot.x, shoot.y); ctx.lineTo(shoot.x - 90, shoot.y - 36); ctx.stroke();
        shoot.x += shoot.v; shoot.y += shoot.v * 0.4; shoot.life -= 0.02; if (shoot.life <= 0) shoot = null;
      }
      ctx.globalAlpha = 1;
      if (!calm) raf = requestAnimationFrame(draw);
    };
    const ro = new ResizeObserver(() => { size(); if (calm) draw(0); }); ro.observe(cv);
    size(); draw(0);
    document.addEventListener("visibilitychange", () => { cancelAnimationFrame(raf); if (!document.hidden && !calm) raf = requestAnimationFrame(draw); });
  }

  /* ---------- Twinkling star field behind every page ---------- */
  function starfield() {
    const cv = document.createElement("canvas"); cv.id = "starfield"; cv.setAttribute("aria-hidden", "true"); document.body.prepend(cv);
    const ctx = cv.getContext("2d"); let W, H, pts = [], raf;
    const dpr = Math.min(2, devicePixelRatio || 1);
    const size = () => {
      W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const tints = ["#b07cff", "#ff9a7a", "#5fd1d6", "#f6c445", "#7aa7ff"];
      pts = Array.from({ length: Math.round(W * H / 6500) }, () => ({ x: Math.random() * W, y: Math.random() * H, r: 0.6 + Math.random() * 1.8, p: Math.random() * 6.28, s: 0.4 + Math.random() * 1.4, c: tints[Math.floor(Math.random() * tints.length)], star: Math.random() < 0.25 }));
    };
    const four = (x, y, r) => { ctx.beginPath(); ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.quadraticCurveTo(x, y, x, y + r); ctx.quadraticCurveTo(x, y, x - r, y); ctx.quadraticCurveTo(x, y, x, y - r); ctx.fill(); };
    const draw = (t) => {
      const dark = document.documentElement.dataset.theme === "dark";
      ctx.clearRect(0, 0, W, H);
      for (const q of pts) {
        const tw = 0.5 + 0.5 * Math.sin(q.p + t / 1000 * q.s);
        ctx.globalAlpha = (dark ? 0.35 : 0.28) + tw * (dark ? 0.6 : 0.55);
        ctx.fillStyle = dark ? "#ffffff" : q.c;
        if (q.star) four(q.x, q.y, q.r * (2.2 + tw * 2.2)); else { ctx.beginPath(); ctx.arc(q.x, q.y, q.r * (0.7 + tw * 0.5), 0, 6.28); ctx.fill(); }
      }
      ctx.globalAlpha = 1;
      if (!calm) raf = requestAnimationFrame(draw);
    };
    addEventListener("resize", () => { size(); if (calm) draw(0); }); size(); draw(0);
    document.addEventListener("visibilitychange", () => { cancelAnimationFrame(raf); if (!document.hidden && !calm) raf = requestAnimationFrame(draw); });
  }

  /* ---------- Sparkle trail that follows the mouse ---------- */
  function trail() {
    if (calm || matchMedia("(pointer: coarse)").matches) return;
    const colors = ["#ffd27a", "#ff9a7a", "#b07cff", "#5fd1d6", "#ffffff"]; let last = 0, k = 0;
    addEventListener("pointermove", (e) => {
      const now = performance.now(); if (now - last < 40) return; last = now;
      const s = document.createElement("i"); s.className = "trail"; s.textContent = "✦";
      s.style.cssText = `left:${e.clientX}px;top:${e.clientY}px;color:${colors[k++ % colors.length]};font-size:${8 + Math.random() * 10}px`;
      document.body.appendChild(s); setTimeout(() => s.remove(), 900);
    }, { passive: true });
  }

  /* ---------- Twinkling stars beside section headings ---------- */
  function headingStars() {
    document.querySelectorAll("main h2").forEach((h, i) => {
      if (h.querySelector(".twinkle")) return;
      h.insertAdjacentHTML("beforeend", `<span class="twinkle" aria-hidden="true" style="animation-delay:${(i % 5) * 0.4}s">✦</span><span class="twinkle sm" aria-hidden="true" style="animation-delay:${(i % 5) * 0.4 + 0.7}s">✦</span>`);
    });
  }

  /* ---------- Animated hero headline: words rise in, underline swoosh, sparkle burst ---------- */
  function heroTitle() {
    const h = $(".hero h1"); if (!h || h.dataset.anim) return; h.dataset.anim = "1";
    h.setAttribute("aria-label", h.textContent.trim());
    let i = 0;
    const wrap = (text, extra = "") => text.split(/(\s+)/).map(t => /^\s+$/.test(t) || !t ? t : `<span class="w ${extra}" aria-hidden="true" style="--i:${i++}">${t}</span>`).join("");
    const parts = [...h.childNodes].map(n => n.nodeType === 3 ? wrap(n.textContent) : n.classList?.contains("shimmer") ? `<span class="hl">${wrap(n.textContent, "shimmer")}<svg class="swoosh" viewBox="0 0 300 24" preserveAspectRatio="none" aria-hidden="true"><path d="M4 16 C 60 4, 140 4, 200 12 S 280 22, 296 8"/></svg></span>` : n.outerHTML);
    h.innerHTML = parts.join("") + `<span class="burst" aria-hidden="true">${"✦".repeat(8).split("").map((c, k) => `<i style="--a:${k * 45}deg;--d:${k % 2 ? 34 : 52}px">${c}</i>`).join("")}</span>`;
    h.style.setProperty("--n", i);
    // Replay the reveal when the headline is clicked, just for fun
    h.addEventListener("click", () => { h.classList.remove("go"); void h.offsetWidth; h.classList.add("go"); });
    requestAnimationFrame(() => h.classList.add("go"));
    document.querySelectorAll(".hero .pill, .hero .lead, .hero-search, .hero .quick").forEach((el, k) => { el.classList.add("rise"); el.style.setProperty("--d", (k === 0 ? 0 : 700 + k * 150) + "ms"); });
  }

  /* ---------- Sparkle burst on buttons ---------- */
  function sparkles() {
    if (calm) return;
    const colors = ["#ffd27a", "#ff9a7a", "#b07cff", "#5fd1d6", "#ffffff"];
    document.addEventListener("click", (e) => {
      const b = e.target.closest(".btn, .chip, .cat-tile, .mini-btn"); if (!b) return;
      for (let i = 0; i < 12; i++) {
        const s = document.createElement("i"); s.className = "spark";
        const ang = Math.random() * 6.28, d = 30 + Math.random() * 40;
        s.style.cssText = `left:${e.clientX - 4}px;top:${e.clientY - 4}px;background:${colors[i % colors.length]};--dx:${Math.cos(ang) * d}px;--dy:${Math.sin(ang) * d}px`;
        document.body.appendChild(s); setTimeout(() => s.remove(), 750);
      }
    });
    // Glow that follows the pointer on category tiles
    document.addEventListener("pointermove", (e) => {
      const t = e.target.closest(".cat-tile"); if (!t) return;
      const r = t.getBoundingClientRect(); t.style.setProperty("--mx", e.clientX - r.left + "px"); t.style.setProperty("--my", e.clientY - r.top + "px");
    });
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
      const input = $(inp), f = $(form); if (!input || !f) return;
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
  (window.WCInit = window.WCInit || {}).common = () => { heroTitle(); sky(); headingStars(); typewriter(); voice(); };
  document.addEventListener("DOMContentLoaded", () => { heroTitle(); starfield(); sky(); sparkles(); trail(); headingStars(); reveal(); typewriter(); voice(); cardTools(); backToTop(); });
})();
