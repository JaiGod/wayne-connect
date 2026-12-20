/* Wayne Connect — the Wayne Community Tree (home page).
   An original interactive tree for this site: the roots are the cited sources, the trunk is the
   community, and each of the ten branches carries a glowing lantern for one category of help.
   Tap a lantern to see what is on that branch, light the whole tree, or hang your own leaf. */
(() => {
  const NS = "http://www.w3.org/2000/svg";
  const W = 900, H = 640, BASE = { x: 450, y: 560 };
  const COLORS = { food: "#ff9f43", health: "#4fd1c5", mental: "#b794f4", seniors: "#f6ad55", recreation: "#63b3ed", education: "#f6e05e", housing: "#fc8181", government: "#68d391", transport: "#f687b3", youth: "#90cdf4" };

  // seeded random so the tree grows the same shape for every visitor
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const el = (name, attrs = {}, parent) => { const n = document.createElementNS(NS, name); for (const k in attrs) n.setAttribute(k, attrs[k]); parent?.appendChild(n); return n; };
  const bez = (p0, p1, p2, p3, t) => { const u = 1 - t; return { x: u*u*u*p0.x + 3*u*u*t*p1.x + 3*u*t*t*p2.x + t*t*t*p3.x, y: u*u*u*p0.y + 3*u*u*t*p1.y + 3*u*t*t*p2.y + t*t*t*p3.y }; };

  // a tapered limb drawn as a filled outline, like real bark that thins toward the tip
  function limb(p0, p1, p2, p3, w0, w1) {
    const L = [], R = [], N = 22;
    for (let i = 0; i <= N; i++) {
      const t = i / N, a = bez(p0, p1, p2, p3, Math.max(0, t - 0.01)), b = bez(p0, p1, p2, p3, Math.min(1, t + 0.01));
      const p = bez(p0, p1, p2, p3, t), dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, w = (w0 + (w1 - w0) * t) / 2;
      L.push(`${(p.x - dy / len * w).toFixed(1)},${(p.y + dx / len * w).toFixed(1)}`); R.unshift(`${(p.x + dy / len * w).toFixed(1)},${(p.y - dx / len * w).toFixed(1)}`);
    }
    return "M" + L.join(" L") + " L" + R.join(" L") + "Z";
  }

  function build(box) {
    const counts = Object.fromEntries(CATEGORIES.map(c => [c.id, RESOURCES.filter(r => r.cats.includes(c.id)).length]));
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, class: "ct-svg", role: "group", "aria-label": "The Wayne Community Tree. Ten branches, one for each kind of help. Choose a lantern to explore it." });
    svg.innerHTML = `<defs>
      <linearGradient id="ct-bark" x1="0" x2="1"><stop offset="0" stop-color="#4a2e1f"/><stop offset=".45" stop-color="#7a4f33"/><stop offset="1" stop-color="#3b2418"/></linearGradient>
      <radialGradient id="ct-glow"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".35" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
      <linearGradient id="ct-hill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3f8f6b"/><stop offset="1" stop-color="#1f5a45"/></linearGradient>
      <filter id="ct-soft" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter></defs>`;
    el("ellipse", { cx: 450, cy: 600, rx: 470, ry: 70, fill: "url(#ct-hill)" }, svg);

    // roots: the sources everything grows from
    const roots = el("g", { class: "ct-roots" }, svg);
    for (let i = 0; i < 9; i++) {
      const dir = i < 4 ? -1 : i > 4 ? 1 : 0, spread = (i - 4) * 46;
      const end = { x: BASE.x + spread + dir * 30, y: 600 + rnd() * 18 };
      el("path", { d: limb({ x: BASE.x + (i - 4) * 6, y: BASE.y - 10 }, { x: BASE.x + spread * 0.3, y: BASE.y + 20 }, { x: end.x - dir * 30, y: end.y - 4 }, end, 16 - Math.abs(i - 4) * 2, 2), fill: "url(#ct-bark)" }, roots);
    }

    // canopy behind the limbs
    const canopy = el("g", { class: "ct-canopy" }, svg);
    const leafTones = ["#2f855a", "#38a169", "#48bb78", "#276749", "#68d391", "#9ae6b4", "#c6f6d5", "#ecc94b"];
    for (let i = 0; i < 230; i++) {
      const a = Math.PI * (1.02 + rnd() * 0.96), r = 120 + rnd() * 230;
      el("circle", { cx: (450 + Math.cos(a) * r * 1.25).toFixed(1), cy: (300 + Math.sin(a) * r * 0.78).toFixed(1), r: (11 + rnd() * 22).toFixed(1), fill: leafTones[Math.floor(rnd() * leafTones.length)], opacity: (0.35 + rnd() * 0.45).toFixed(2) }, canopy);
    }

    // trunk
    const trunkTop = { x: 450, y: 330 };
    el("path", { d: limb(BASE, { x: 440, y: 480 }, { x: 462, y: 400 }, trunkTop, 78, 40), fill: "url(#ct-bark)" }, svg);
    for (let i = 0; i < 6; i++) el("path", { d: `M${428 + i * 9},${545 - i * 3} C ${424 + i * 9},${470} ${440 + i * 6},${420} ${438 + i * 5},${350 + i * 4}`, class: "ct-grain" }, svg);

    // ten branches, each ending in a lantern
    const branches = el("g", { class: "ct-branches" }, svg), lanterns = el("g", { class: "ct-lanterns" }, svg);
    CATEGORIES.forEach((c, i) => {
      const ang = Math.PI * (1.08 + i * (0.84 / (CATEGORIES.length - 1))), tip = { x: 450 + Math.cos(ang) * 340, y: 300 + Math.sin(ang) * 230 + (i % 2 ? 26 : -6) };
      const start = { x: trunkTop.x + (i - 4.5) * 3, y: trunkTop.y + 30 - Math.abs(i - 4.5) * 5 };
      const g = el("g", { class: "ct-branch", style: `--sway:${(i % 2 ? 1 : -1) * (1.2 + rnd())}deg;--dur:${5 + rnd() * 3}s;transform-origin:${start.x}px ${start.y}px` }, branches);
      el("path", { d: limb(start, { x: start.x + (tip.x - start.x) * 0.25, y: start.y - 60 }, { x: tip.x - (tip.x - start.x) * 0.2, y: tip.y + 40 }, tip, 22 - Math.abs(i - 4.5), 5), fill: "url(#ct-bark)" }, g);
      for (let k = 0; k < 2; k++) { // small twigs with leaf clusters
        const t = 0.45 + k * 0.25, p = bez(start, { x: start.x + (tip.x - start.x) * 0.25, y: start.y - 60 }, { x: tip.x - (tip.x - start.x) * 0.2, y: tip.y + 40 }, tip, t);
        const q = { x: p.x + (rnd() - 0.5) * 80, y: p.y - 30 - rnd() * 40 };
        el("path", { d: limb(p, { x: p.x, y: p.y - 15 }, { x: q.x, y: q.y + 10 }, q, 6, 1.5), fill: "url(#ct-bark)" }, g);
        for (let m = 0; m < 5; m++) el("ellipse", { cx: (q.x + (rnd() - 0.5) * 40).toFixed(1), cy: (q.y + (rnd() - 0.5) * 26).toFixed(1), rx: (9 + rnd() * 9).toFixed(1), ry: (6 + rnd() * 5).toFixed(1), transform: `rotate(${Math.round(rnd() * 180)} ${q.x.toFixed(1)} ${q.y.toFixed(1)})`, fill: leafTones[Math.floor(rnd() * 5)], opacity: ".9" }, g);
      }
      // the lantern: hangs from the branch tip on a short cord
      const L = el("g", { class: "ct-lantern", tabindex: "0", role: "button", "data-cat": c.id, "aria-label": `${c.label}: ${counts[c.id]} verified places. Show this branch.`, style: `--c:${COLORS[c.id]};--i:${i}` }, lanterns);
      el("line", { x1: tip.x, y1: tip.y, x2: tip.x, y2: tip.y + 16, class: "ct-cord" }, L);
      el("circle", { cx: tip.x, cy: tip.y + 40, r: 44, fill: COLORS[c.id], class: "ct-halo", filter: "url(#ct-soft)" }, L);
      el("rect", { x: tip.x - 17, y: tip.y + 16, width: 34, height: 6, rx: 2, class: "ct-cap" }, L);
      el("rect", { x: tip.x - 21, y: tip.y + 21, width: 42, height: 38, rx: 12, fill: COLORS[c.id], class: "ct-body" }, L);
      el("rect", { x: tip.x - 13, y: tip.y + 58, width: 26, height: 5, rx: 2, class: "ct-cap" }, L);
      const t = el("text", { x: tip.x, y: tip.y + 47, "text-anchor": "middle", class: "ct-ico" }, L); t.textContent = c.icon;
      const n = el("text", { x: tip.x, y: tip.y + 80, "text-anchor": "middle", class: "ct-name" }, L); n.textContent = c.label.split(" ")[0];
    });

    // fireflies
    const flies = el("g", { class: "ct-flies" }, svg);
    for (let i = 0; i < 22; i++) el("circle", { cx: (80 + rnd() * 740).toFixed(0), cy: (60 + rnd() * 460).toFixed(0), r: (1.5 + rnd() * 2).toFixed(1), style: `--dx:${Math.round((rnd() - 0.5) * 70)}px;--dy:${Math.round((rnd() - 0.5) * 50)}px;--t:${(4 + rnd() * 5).toFixed(1)}s;--d:${(rnd() * -6).toFixed(1)}s` }, flies);
    // visitors' leaves
    el("g", { class: "ct-notes" }, svg);
    box.appendChild(svg);
    return { svg, counts };
  }

  function init() {
    const box = document.getElementById("community-tree"); if (!box || box.dataset.ready) return; box.dataset.ready = "1";
    const { svg, counts } = build(box.querySelector(".ct-stage"));
    const info = box.querySelector(".ct-info"), sfx = (n, v) => window.WCAudio?.sfx?.(n, v);
    const show = (id) => {
      const c = CATEGORIES.find(x => x.id === id); if (!c) return;
      svg.querySelectorAll(".ct-lantern").forEach(l => l.classList.toggle("on", l.dataset.cat === id || l.classList.contains("lit")));
      svg.querySelectorAll(".ct-lantern").forEach(l => l.classList.toggle("picked", l.dataset.cat === id));
      const list = RESOURCES.filter(r => r.cats.includes(id)).slice(0, 4);
      info.style.setProperty("--c", COLORS[id]);
      info.innerHTML = `<div class="ct-badge" aria-hidden="true">${c.icon}</div><h3>${c.label}</h3>
        <p><b>${counts[id]}</b> verified places on this branch, plus more from the live map.</p>
        <ul>${list.map(r => `<li><b>${r.name}</b>${r.phone ? ` · <a href="tel:${r.phone.replace(/\D/g, "")}">${r.phone}</a>` : ""}</li>`).join("")}</ul>
        <a class="btn btn-primary" href="resources.html?cat=${id}">Explore ${c.label} →</a>`;
      WC.announce?.(`${c.label} branch: ${counts[id]} verified places.`);
      sfx("sparkle", 0.6);
    };
    svg.addEventListener("click", (e) => { const l = e.target.closest(".ct-lantern"); if (l) show(l.dataset.cat); });
    svg.addEventListener("keydown", (e) => { const l = e.target.closest(".ct-lantern"); if (l && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); show(l.dataset.cat); } });

    // Light the tree: lanterns glow one after another, from the roots up
    const lightBtn = box.querySelector("#ct-light");
    lightBtn.addEventListener("click", () => {
      const ls = [...svg.querySelectorAll(".ct-lantern")], on = !lightBtn.classList.contains("on");
      lightBtn.classList.toggle("on", on); lightBtn.setAttribute("aria-pressed", on);
      lightBtn.textContent = on ? "🌙 Dim the tree" : "✨ Light the tree";
      box.classList.toggle("glowing", on);
      ls.forEach((l, k) => setTimeout(() => { l.classList.toggle("lit", on); l.classList.toggle("on", on || l.classList.contains("picked")); if (on) sfx(k % 3 ? "tick" : "sparkle", 0.45); }, on ? k * 140 : 0));
      if (on) setTimeout(() => sfx("success", 0.6), ls.length * 140);
      WC.announce?.(on ? "The whole tree is lit." : "The tree is dimmed.");
    });

    // Hang a leaf: a short note about what you love in Wayne, kept on this device only
    const notesG = svg.querySelector(".ct-notes"), form = box.querySelector("#ct-form"), input = box.querySelector("#ct-note"), list = box.querySelector("#ct-notes");
    const notes = () => WC.store.get("tree-leaves", []);
    const draw = () => {
      notesG.innerHTML = ""; list.innerHTML = "";
      notes().forEach((n, i) => {
        seed = 99 + i * 31; const a = Math.PI * (1.15 + rnd() * 0.7), r = 120 + rnd() * 170, x = 450 + Math.cos(a) * r * 1.2, y = 300 + Math.sin(a) * r * 0.75;
        const g = el("g", { class: "ct-note" }, notesG);
        el("title", {}, g).textContent = n;
        el("path", { d: `M${x},${y} c 8,-14 22,-14 26,-2 c -6,12 -18,14 -26,2 z`, transform: `rotate(${Math.round(rnd() * 360)} ${x} ${y})` }, g);
        list.insertAdjacentHTML("beforeend", `<li>🍃 ${WC.esc(n)}</li>`);
      });
      box.querySelector("#ct-count").textContent = notes().length ? `${notes().length} ${notes().length > 1 ? "leaves" : "leaf"} hung on your tree` : "";
    };
    form.addEventListener("submit", (e) => {
      e.preventDefault(); const v = input.value.trim().slice(0, 80); if (!v) return;
      WC.store.set("tree-leaves", [...notes(), v].slice(-24)); input.value = ""; draw();
      notesG.lastElementChild?.classList.add("new"); sfx("save", 0.6); WC.announce?.("Your leaf is on the tree.");
    });
    draw();

    // the tree breathes with the music
    const calm = document.documentElement.dataset.motion === "off";
    if (!calm) { const tick = () => { if (!box.isConnected) return; box.style.setProperty("--beat", (window.WCAudio?.level || 0).toFixed(3)); requestAnimationFrame(tick); }; tick(); }
    // grow in when it scrolls into view
    if (calm || !("IntersectionObserver" in window)) box.classList.add("grown");
    else { const io = new IntersectionObserver((es) => { if (es[0].isIntersecting) { box.classList.add("grown"); io.disconnect(); } }, { threshold: 0.25 }); io.observe(box); }
  }
  (window.WCInit = window.WCInit || {}).tree = init;
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
