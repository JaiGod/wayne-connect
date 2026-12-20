/* Wayne Connect — book-style page turns.
   Clicking a link to another page of this site keeps you in the same tab: the next page is
   loaded behind the current one, and the current page turns over from right to left like a
   real book page (it curls up from the right edge, bends, and lands face-down on the left).
   Music, the AI guide and every other feature keep running because the shell never reloads. */
(() => {
  const root = document.documentElement;
  const calm = () => root.dataset.motion === "off";
  const cache = new Map();
  const loaded = new Set([...document.scripts].map(s => s.src && new URL(s.src, location.href).pathname));
  let busy = false;

  const isPage = (a) => {
    if (!a) return false;
    if (a.origin !== location.origin || a.hasAttribute("download") || a.classList.contains("no-newtab")) return false;
    if (!/\.html$/.test(a.pathname) && !a.pathname.endsWith("/")) return false;
    return a.pathname !== location.pathname || a.search !== location.search;
  };
  const get = (url) => {
    const key = url.split("#")[0];
    if (!cache.has(key)) cache.set(key, fetch(key, { credentials: "same-origin" }).then(r => { if (!r.ok) throw new Error(r.status); return r.text(); }).catch(e => { cache.delete(key); throw e; }));
    return cache.get(key);
  };
  const loadScript = (src) => new Promise((ok) => { const s = document.createElement("script"); s.src = src; s.onload = s.onerror = ok; document.body.appendChild(s); });

  /* The sheet that turns: a copy of what is on screen right now */
  function makeSheet() {
    const main = document.getElementById("main");
    const r = main.getBoundingClientRect();
    const turn = document.createElement("div"); turn.className = "turn"; turn.setAttribute("aria-hidden", "true");
    turn.style.top = Math.max(0, r.top) + "px";
    turn.innerHTML = `<div class="under"></div><div class="sheet"><div class="face front"><div class="old"></div><div class="curl"></div></div><div class="face back"></div></div>`;
    const old = turn.querySelector(".old");
    const copy = main.cloneNode(true); copy.removeAttribute("id"); copy.querySelectorAll("[id]").forEach(n => n.removeAttribute("id"));
    copy.querySelectorAll("canvas").forEach(c => c.replaceWith(Object.assign(document.createElement("div"), { className: "canvas-ghost" })));
    old.appendChild(copy);
    old.style.top = Math.min(0, r.top) + "px";
    old.style.width = r.width + "px"; old.style.left = r.left + "px";
    document.body.appendChild(turn);
    return turn;
  }

  async function go(url, { push = true } = {}) {
    if (busy) return; busy = true;
    let html;
    try { html = await get(url); } catch { location.href = url; return; }
    const doc = new DOMParser().parseFromString(html, "text/html");
    const next = doc.getElementById("main");
    if (!next) { location.href = url; return; }

    const turn = calm() ? null : makeSheet();
    if (turn) root.classList.add("turning");

    // Swap the page underneath the turning sheet
    document.title = doc.title;
    const slug = doc.body.dataset.page; document.body.dataset.page = slug;
    const md = doc.querySelector('meta[name="description"]'); if (md) document.querySelector('meta[name="description"]')?.setAttribute("content", md.content);
    document.querySelectorAll(".nav a, .site-footer a").forEach(a => { if (a.pathname === new URL(url, location.href).pathname) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    document.getElementById("main").innerHTML = next.innerHTML;
    if (push) history.pushState({ wc: 1 }, "", url);
    const hash = new URL(url, location.href).hash;
    if (!hash) scrollTo({ top: 0, behavior: "instant" });
    document.getElementById("menu-btn")?.setAttribute("aria-expanded", "false");
    document.getElementById("site-nav")?.classList.remove("open");

    // Page-specific styles and scripts (map library, finder, calendar, …)
    for (const l of doc.querySelectorAll('body link[rel="stylesheet"]')) if (![...document.styleSheets].some(s => s.href === l.href)) document.head.appendChild(l.cloneNode());
    let ranInit = false;
    for (const s of doc.querySelectorAll("body > script[src]")) {
      const path = new URL(s.src, location.href).pathname;
      if (loaded.has(path)) continue;
      loaded.add(path); await loadScript(s.src); ranInit = true; // a newly loaded script starts itself
    }
    const I = window.WCInit || {};
    if (!ranInit || !["resources", "events"].includes(slug)) I[slug]?.();
    I.common?.(); I.ai?.();
    if (hash) document.querySelector(hash)?.scrollIntoView();
    document.getElementById("main").focus({ preventScroll: true });
    if (typeof WC !== "undefined") WC.track("pageview", slug);
    const live = document.getElementById("sr-live"); if (live) live.textContent = doc.title.split("|")[0].trim() + " page";

    if (!turn) { busy = false; return; }
    turn.classList.add("go");
    setTimeout(() => { turn.remove(); root.classList.remove("turning"); busy = false; }, 1250);
  }

  document.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest("a[href]"); if (!a || !isPage(a)) return;
    e.preventDefault(); go(a.href);
  });
  // Pre-load a page as soon as the pointer rests on its link, so the turn starts instantly
  document.addEventListener("pointerover", (e) => { const a = e.target.closest?.("a[href]"); if (a && isPage(a)) get(a.href).catch(() => {}); }, { passive: true });
  window.addEventListener("popstate", () => go(location.href, { push: false }));
  history.replaceState({ wc: 1 }, "", location.href);
  window.WCBook = { go };
})();
