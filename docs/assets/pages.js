/* Wayne Connect — page-specific behavior for Home, Get Help, About and Sources. */
(() => {
  const { $, $$, esc, catById, resourceCard, store, announce } = WC;
  const page = document.body.dataset.page;

  function nextOccurrences(days = 21, limit = 6) {
    const out = [], d0 = new Date(); d0.setHours(0, 0, 0, 0);
    for (let i = 0; i < days; i++) {
      const d = new Date(d0); d.setDate(d0.getDate() + i);
      for (const ev of EVENTS) {
        if (ev.months && !ev.months.includes(d.getMonth() + 1)) continue;
        if (d.getDay() !== ev.rule.day) continue;
        if (ev.rule.type === "nth" && !ev.rule.n.includes(Math.ceil(d.getDate() / 7))) continue;
        out.push({ ev, date: d });
      }
    }
    // show variety: at most one of each event
    const seen = new Set(); return out.filter(o => !seen.has(o.ev.title) && seen.add(o.ev.title)).slice(0, limit);
  }

  function home() {
    $("#cat-tiles").innerHTML = CATEGORIES.map(c => {
      const n = RESOURCES.filter(r => r.cats.includes(c.id)).length;
      return `<a class="card cat-tile" href="resources.html?cat=${c.id}"><span class="ico" aria-hidden="true">${c.icon}</span><b>${esc(c.label)}</b><span class="count">${n} verified + live results</span></a>`;
    }).join("");
    const t = (h, m) => `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "a.m." : "p.m."}`;
    $("#home-events").innerHTML = nextOccurrences().map(o => {
      const [h, m] = o.ev.time.split(":").map(Number);
      return `<article class="card event"><div class="date-badge"><small>${o.date.toLocaleString("en-US", { month: "short" })}</small><b>${o.date.getDate()}</b><small>${o.date.toLocaleString("en-US", { weekday: "short" })}</small></div>
      <div><span class="pill brand">${catById[o.ev.cat].icon} ${esc(catById[o.ev.cat].label)}</span><h3 style="font-size:1.05rem;margin:.2em 0">${esc(o.ev.title)}</h3><div style="color:var(--ink-2);font-size:.95rem">${t(h, m)} · ${esc(o.ev.place)}</div></div></article>`;
    }).join("");
    countUp($("#st-res"), RESOURCES.length); countUp($("#st-src"), Object.keys(SOURCES).length);
  }
  function countUp(el, n) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { el.textContent = n; return; }
    let i = 0; const step = () => { i = Math.min(n, i + Math.ceil(n / 30)); el.textContent = i; if (i < n) requestAnimationFrame(step); }; step();
  }

  function help() {
    const form = $("#wizard"), steps = $$("fieldset", form);
    let step = 0;
    const show = () => {
      steps.forEach((f, i) => f.hidden = i !== step);
      $("#wiz-bar").style.width = ((step + 1) / steps.length * 100) + "%";
      $("#wiz-back").disabled = step === 0;
      $("#wiz-next").textContent = step === steps.length - 1 ? "Show my plan ✓" : "Next →";
      $("legend", steps[step]).focus?.();
    };
    $("#wiz-back").addEventListener("click", () => { step = Math.max(0, step - 1); show(); });
    form.addEventListener("submit", e => {
      e.preventDefault();
      const needs = $$("input[name=need]:checked", form).map(i => i.value);
      if (step === 1 && !needs.length) { $("#wiz-error").hidden = false; return; }
      $("#wiz-error").hidden = true;
      if (step < steps.length - 1) { step++; show(); return; }
      const who = form.who.value, when = form.when.value;
      const extra = who === "senior" ? ["seniors"] : who === "youth" || who === "family" ? ["youth"] : [];
      const want = [...new Set([...needs, ...extra])];
      let list = RESOURCES.filter(r => r.cats.some(c => want.includes(c)));
      if (who !== "senior") list = list.filter(r => !(r.cats.length === 1 && r.cats[0] === "seniors"));
      const urgentFirst = r => (r.hours || "").includes("24") || r.id === "nj211" ? 0 : 1;
      if (when === "today") list.sort((a, b) => urgentFirst(a) - urgentFirst(b));
      const top = list.slice(0, 12);
      const urgentNote = when === "today" ? `<div class="notice" style="margin-bottom:16px"><b>Need help today?</b> NJ 211 is open 24/7 at <a href="tel:211">211</a>. Wayne Social Services answers at <a href="tel:9736941800,3281">973-694-1800 ext. 3281</a> during Town Hall hours.</div>` : "";
      $("#plan").innerHTML = `<div class="section-head"><div><h2>Your resource plan</h2><p>${top.length} matches for ${want.map(c => catById[c].label).join(", ")}.</p></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap" class="no-print"><button class="btn btn-ghost btn-sm" id="plan-save">☆ Save all to My List</button><button class="btn btn-ghost btn-sm" id="plan-print">🖨 Print</button><button class="btn btn-ghost btn-sm" id="plan-share">🔗 Share</button></div></div>
        ${urgentNote}<div class="grid g-2">${top.map(resourceCard).join("")}</div>`;
      $("#plan").focus(); $("#plan").scrollIntoView({ behavior: "smooth" });
      $("#plan-print").onclick = () => print();
      $("#plan-save").onclick = () => { const f = new Set(store.get("favs", [])); top.forEach(r => f.add(r.id)); store.set("favs", [...f]); $$("#plan [data-fav]").forEach(b => { b.setAttribute("aria-pressed", "true"); b.firstChild.textContent = "★ Saved"; }); announce("All saved to My List"); };
      $("#plan-share").onclick = async () => {
        const text = "My Wayne resources:\n" + top.map(r => `• ${r.name}${r.phone ? " — " + r.phone : ""}`).join("\n");
        try { if (navigator.share) await navigator.share({ title: "My Wayne Connect plan", text }); else { await navigator.clipboard.writeText(text); announce("Plan copied to clipboard"); $("#plan-share").textContent = "✓ Copied"; } } catch { /* user canceled */ }
      };
    });
    show();
  }

  function about() {
    const draw = () => {
      const m = store.get("metrics", {}); const pv = Object.values(m.pageviews || {}).reduce((a, b) => a + b, 0);
      const conv = (m.calls || 0) + (m.directions || 0) + (m.websites || 0) + (m.favorites || 0);
      const zeroTotal = Object.values(m.zero || {}).reduce((a, b) => a + b, 0);
      const zr = m.searches ? Math.round(zeroTotal / m.searches * 100) : 0;
      const tiles = [["Sessions", m.sessions || 0], ["Page views", pv], ["Searches", m.searches || 0], ["Zero-result rate", zr + "%"], ["Conversion events", conv], ["AI questions", m.ai || 0]];
      $("#dash").innerHTML = tiles.map(([k, v]) => `<div class="card stat"><b>${v}</b><span>${k}</span></div>`).join("");
      const z = Object.entries(m.zero || {}).sort((a, b) => b[1] - a[1]);
      $("#dash-zero").textContent = z.length ? z.map(([w, n]) => `“${w}” ×${n}`).join(" · ") : "None yet. Try searching for something unusual on the Find Resources page.";
    };
    $("#dash-refresh").onclick = draw;
    $("#dash-reset").onclick = () => { store.set("metrics", { pageviews: {}, zero: {}, firstSeen: Date.now() }); draw(); announce("Usage data reset"); };
    $("#dash-vitals").onclick = () => {
      const nav = performance.getEntriesByType("navigation")[0];
      const lcpEntries = performance.getEntriesByType("largest-contentful-paint");
      const lcp = lcpEntries.length ? lcpEntries[lcpEntries.length - 1].startTime : null;
      const shifts = performance.getEntriesByType("layout-shift").filter(e => !e.hadRecentInput).reduce((s, e) => s + e.value, 0);
      $("#vitals-out").textContent = `Page fully loaded in ${nav ? Math.round(nav.loadEventEnd || nav.domComplete) : "?"} ms · DOM ready in ${nav ? Math.round(nav.domContentLoadedEventEnd) : "?"} ms` + (lcp ? ` · LCP ${Math.round(lcp)} ms` : "") + ` · Layout shift ${shifts.toFixed(3)}`;
    };
    try { new PerformanceObserver(() => {}).observe({ type: "largest-contentful-paint", buffered: true }); new PerformanceObserver(() => {}).observe({ type: "layout-shift", buffered: true }); } catch { /* not supported */ }
    draw();
  }

  function sources() {
    $("#source-list").innerHTML = Object.entries(SOURCES).map(([n, [t, u]]) =>
      `<li id="s${n}" value="${n}">${esc(t)}. <a href="${esc(u)}" target="_blank" rel="noopener">${esc(u)}</a></li>`).join("");
    if (location.hash) document.querySelector(location.hash)?.scrollIntoView();
  }

  document.addEventListener("DOMContentLoaded", () => ({ index: home, help, about, sources }[page]?.()));
})();
