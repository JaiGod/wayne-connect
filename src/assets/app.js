/* Wayne Connect — shared site behavior (every page). */
const WC = (() => {
  const store = {
    get(k, d) { try { const v = localStorage.getItem("wc:" + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem("wc:" + k, JSON.stringify(v)); } catch { /* storage unavailable */ } }
  };
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const catById = Object.fromEntries(CATEGORIES.map(c => [c.id, c]));

  /* ---- Privacy-friendly, on-device analytics (no cookies, nothing sent anywhere) ---- */
  function track(event, detail) {
    const m = store.get("metrics", { pageviews: {}, searches: 0, zero: {}, calls: 0, directions: 0, websites: 0, favorites: 0, ai: 0, sessions: 0, firstSeen: Date.now() });
    if (event === "pageview") m.pageviews[detail] = (m.pageviews[detail] || 0) + 1;
    else if (event === "zero") m.zero[detail] = (m.zero[detail] || 0) + 1;
    else m[event] = (m[event] || 0) + 1;
    store.set("metrics", m);
  }

  /* ---- Preferences: theme, contrast, text size ---- */
  function applyPrefs() {
    const root = document.documentElement;
    const theme = store.get("theme", matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    root.dataset.theme = theme;
    root.style.setProperty("--scale", store.get("scale", 1));
    const t = $("#btn-theme");
    if (t) { t.setAttribute("aria-pressed", theme === "dark"); t.textContent = theme === "dark" ? "☀️ Light" : "🌙 Dark"; }
    document.dispatchEvent(new CustomEvent("wc:applied")); // keeps the Accessibility Settings panel (a11y.js) in step
  }

  /* Every link opens in a new tab (music and work in progress stay put in this one).
     In-page jumps (#...), phone links and downloads keep their normal behavior. */
  function newTabLinks(root = document) {
    root?.querySelectorAll?.("a[href]").forEach(a => {
      const h = a.getAttribute("href") || "";
      if (h.startsWith("#") || /^(tel|mailto|sms|javascript):/i.test(h) || a.hasAttribute("download") || a.classList.contains("skip") || a.classList.contains("no-newtab")) return;
      // pages of this site open in the same tab; only other websites open a new tab
      let same = false; try { same = new URL(a.href, location.href).origin === location.origin; } catch { /* leave as external */ }
      if (same) { if (a.target === "_blank") a.removeAttribute("target"); a.querySelector(".nt")?.remove(); return; }
      a.target = "_blank"; a.rel = "noopener";
      if (!a.querySelector(".nt") && !/new tab/i.test(a.textContent)) a.insertAdjacentHTML("beforeend", '<span class="sr-only nt"> (opens in a new tab)</span>');
    });
  }
  function initShell() {
    newTabLinks();
    new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => n.nodeType === 1 && (n.matches?.("a[href]") ? newTabLinks(n.parentNode) : newTabLinks(n))))).observe(document.body, { childList: true, subtree: true });
    applyPrefs();
    const mb = $("#btn-motion");
    if (mb) { const sync = () => { const on = document.documentElement.dataset.motion !== "off"; mb.setAttribute("aria-pressed", on); mb.textContent = on ? "✨ Motion" : "⏸ Motion off"; }; sync();
      mb.addEventListener("click", () => { const on = document.documentElement.dataset.motion !== "off"; if (window.WCPrefs) { WCPrefs.set("motion", on ? "off" : "on"); return; } store.set("motion", on ? "off" : "on"); location.reload(); }); }
    $("#btn-theme")?.addEventListener("click", () => { store.set("theme", document.documentElement.dataset.theme === "dark" ? "light" : "dark"); applyPrefs(); });
    $("#btn-text-up")?.addEventListener("click", () => { store.set("scale", Math.min(1.5, +(store.get("scale", 1) + 0.1).toFixed(2))); applyPrefs(); });
    $("#btn-text-down")?.addEventListener("click", () => { store.set("scale", Math.max(0.9, +(store.get("scale", 1) - 0.1).toFixed(2))); applyPrefs(); });
    $("#lang")?.addEventListener("change", (e) => {
      const lang = e.target.value; if (!lang) return;
      if (location.protocol.startsWith("http") && !/localhost|127\.0\.0\.1/.test(location.hostname)) {
        location.href = `https://translate.google.com/translate?sl=en&tl=${lang}&u=${encodeURIComponent(location.href)}`;
      } else { alert("Translation works once the site is online."); e.target.value = ""; }
    });
    const menu = $("#menu-btn"), nav = $("#site-nav");
    menu?.addEventListener("click", () => { const open = nav.classList.toggle("open"); menu.setAttribute("aria-expanded", open); });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && nav?.classList.contains("open")) { nav.classList.remove("open"); menu.setAttribute("aria-expanded", "false"); menu.focus(); } });

    // Count outbound actions as conversions
    document.addEventListener("click", (e) => {
      const a = e.target.closest("a"); if (!a) return;
      if (a.href.startsWith("tel:")) track("calls");
      else if (a.dataset.kind === "directions") track("directions");
      else if (a.dataset.kind === "website") track("websites");
    });
    track("pageview", document.body.dataset.page || "page");
    if (!sessionStorage.getItem("wc:session")) { sessionStorage.setItem("wc:session", "1"); track("sessions"); }

    // Offline support
    if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(() => {});
    const net = $("#net-status");
    const upd = () => { if (net) net.textContent = navigator.onLine ? "● Online — live search on" : "○ Offline — showing saved guide"; };
    addEventListener("online", upd); addEventListener("offline", upd); upd();
  }

  /* ---- Favorites ("My List") ---- */
  const favs = () => store.get("favs", []);
  function toggleFav(id) {
    const f = favs(); const i = f.indexOf(id);
    if (i >= 0) f.splice(i, 1); else { f.push(id); track("favorites"); }
    store.set("favs", f); document.dispatchEvent(new CustomEvent("favs-changed"));
    return i < 0;
  }

  const telHref = (p) => "tel:" + p.replace(/ext\.?\s*(\d+)/i, ",$1").replace(/[^\d,+]/g, "");
  /* Google Maps directions: opens the Maps app on phones and turn-by-turn directions on computers. */
  const dirHref = (dest) => "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(String(dest).replace(/\s*\([^)]*\)/g, "").split(" or ")[0]);

  function resourceCard(r) {
    const fav = favs().includes(r.id);
    const cats = r.cats.map(c => `<span class="pill brand">${catById[c].icon} ${esc(catById[c].label)}</span>`).join("");
    const cites = r.src.map(n => `<a href="sources.html#s${n}" aria-label="Source ${n}">[${n}]</a>`).join(" ");
    const mappable = /\d/.test(r.address) && /NJ/.test(r.address) && !/PO Box/i.test(r.address);
    return `<article class="card res" id="r-${esc(r.id)}">
      <div>${cats}</div>
      <h3><a href="resource.html?id=${encodeURIComponent(r.id)}" style="color:inherit">${esc(r.name)}<span class="sr-only">: full details</span></a></h3>
      <p style="margin:0">${esc(r.desc)}</p>
      ${r.elig ? `<p class="elig" style="margin:0;font-size:.95rem"><b>Who it's for:</b> ${esc(r.elig)}</p>` : ""}
      <div class="meta">
        <div><span aria-hidden="true">📍</span><span>${esc(r.address)}</span></div>
        ${r.hours ? `<div><span aria-hidden="true">🕒</span><span>${esc(r.hours)}</span></div>` : ""}
        ${r.phone ? `<div><span aria-hidden="true">📞</span><span>${esc(r.phone)}</span></div>` : ""}
      </div>
      <div class="actions">
        ${r.phone ? `<a class="btn btn-primary btn-sm" href="${telHref(r.phone)}">Call</a>` : ""}
        ${r.url ? `<a class="btn btn-ghost btn-sm" data-kind="website" href="${esc(r.url)}" target="_blank" rel="noopener">Website<span class="sr-only"> for ${esc(r.name)} (opens in new tab)</span></a>` : ""}
        ${mappable ? `<a class="btn btn-ghost btn-sm" data-kind="directions" href="${dirHref(r.address)}" target="_blank" rel="noopener">Directions<span class="sr-only"> (opens in new tab)</span></a>` : ""}
        ${r.lat && document.getElementById("map") ? `<button class="btn btn-ghost btn-sm" data-focus="${esc(r.id)}">Show on map</button>` : ""}
        <button class="btn btn-ghost btn-sm fav" data-fav="${esc(r.id)}" aria-pressed="${fav}">${fav ? "★ Saved" : "☆ Save"}<span class="sr-only"> ${esc(r.name)}</span></button>
      </div>
      <div class="card-tools">
        <button class="mini-btn" data-tool="listen" data-id="${esc(r.id)}" aria-pressed="false">🔊 Listen</button>
        <button class="mini-btn" data-tool="share" data-id="${esc(r.id)}">🔗 Share</button>
        <span style="font-size:.85rem;color:var(--ink-2);margin-left:auto">Helpful?</span>
        <button class="mini-btn" data-tool="vote" data-v="up" data-id="${esc(r.id)}" aria-label="Yes, helpful">👍</button>
        <button class="mini-btn" data-tool="vote" data-v="down" data-id="${esc(r.id)}" aria-label="Not helpful or outdated">👎</button>
        <span class="vote-msg" aria-live="polite" style="font-size:.8rem;color:var(--ok)"></span>
      </div>
      <div class="src">Verified Dec. 2026 · Sources ${cites}</div>
    </article>`;
  }

  // Delegate favorite buttons everywhere
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-fav]"); if (!b) return;
    const on = toggleFav(b.dataset.fav);
    b.setAttribute("aria-pressed", on);
    b.firstChild.textContent = on ? "★ Saved" : "☆ Save";
    announce(on ? "Saved to My List" : "Removed from My List");
  });

  function announce(msg) {
    let live = $("#live-region");
    if (!live) { live = document.createElement("div"); live.id = "live-region"; live.className = "sr-only"; live.setAttribute("aria-live", "polite"); document.body.appendChild(live); }
    live.textContent = ""; setTimeout(() => live.textContent = msg, 50);
  }

  /* ---- Simple relevance search over the verified guide (also used by the AI fallback) ---- */
  const SYN = { food: "pantry groceries hungry meal", hungry: "food pantry", rent: "housing", bill: "utilities energy heating", heat: "energy heating", sad: "mental crisis", depressed: "mental crisis", anxiety: "mental", drugs: "addiction", alcohol: "addiction", senior: "seniors 55+ 50+", elderly: "seniors", kids: "youth families", teen: "youth teens", swim: "pool", rides: "transportation senior bus", ride: "transportation senior bus", mom: "seniors", dad: "seniors", grandma: "seniors", grandpa: "seniors", appointment: "transportation health", therapy: "mental counseling", counselor: "mental counseling", lonely: "seniors social mental", money: "utilities energy food", job: "library internet", homework: "library study", study: "library study", bus: "transit transportation", doctor: "health clinic", shot: "flu vaccine", wifi: "internet", job: "library", trash: "recycling",
    volunteering: "volunteer", volunteers: "volunteer", service: "volunteer", give: "volunteer", giving: "volunteer", emt: "ambulance first aid", ambulance: "first aid", firefighter: "fire volunteer", firefighters: "fire volunteer", tutor: "tutoring reading", tutoring: "tutor reading" };
  function searchGuide(q, cat) {
    const STOP = new Set("help need needs my the for where can what who how do does want some this week me is are get find with and to of in on at near any there our you your am have has free please looking".split(" "));
    const words = q.toLowerCase().split(/[^a-z0-9+]+/).filter(w => w.length > 1 && !STOP.has(w));
    const expanded = words.flatMap(w => [[w, 1], ...(SYN[w] || "").split(" ").filter(Boolean).map(x => [x, 0.6])]);
    if (!words.length && q.trim()) return [];
    return RESOURCES.filter(r => !cat || r.cats.includes(cat)).map(r => {
      const hay = (r.name + " " + r.desc + " " + r.tags + " " + r.cats.map(c => catById[c].label).join(" ")).toLowerCase();
      let score = 0;
      for (const [w, wt] of expanded) if (hay.includes(w)) score += wt * (r.name.toLowerCase().includes(w) && wt === 1 ? 3 : 1);
      return { r, score };
    }).filter(x => !words.length || x.score > 0).sort((a, b) => b.score - a.score).map(x => x.r);
  }

  return { store, $, $$, esc, track, initShell, resourceCard, searchGuide, catById, favs, announce, telHref, dirHref };
})();
document.addEventListener("DOMContentLoaded", WC.initShell);
