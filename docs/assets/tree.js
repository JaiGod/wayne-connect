/* Wayne Connect — the Wayne Community Tree (home page).
   A realistic oak modeled and rendered in Blender (assets/tree/). Ten paper lanterns hang from its
   branches, one for each kind of help. Their positions come from the Blender camera (spots.json),
   so the clickable lanterns line up exactly with the rendered ones. */
(() => {
  const COLORS = { food: "#ff7a2f", health: "#2fc4a6", mental: "#8a5cf0", seniors: "#ff9b2f", recreation: "#3b82f6", education: "#f5c518", housing: "#e5484d", government: "#3fa34d", transport: "#ff4f8b", youth: "#4cb0ff" };

  async function init() {
    const box = document.getElementById("community-tree"); if (!box || box.dataset.ready) return; box.dataset.ready = "1";
    const stage = box.querySelector(".ct-stage"), info = box.querySelector(".ct-info");
    const sfx = (n, v) => window.WCAudio?.sfx?.(n, v);
    let spots = [];
    try { spots = (await (await fetch("assets/tree/spots.json")).json()).lanterns; } catch { /* offline without cache: picture only */ }
    const counts = Object.fromEntries(CATEGORIES.map(c => [c.id, RESOURCES.filter(r => r.cats.includes(c.id)).length]));
    stage.innerHTML = `<div class="ct-pic">
        <img class="ct-day" src="assets/tree/tree-day.webp" width="1200" height="1030" alt="A large oak tree with ten paper lanterns hanging from its branches" decoding="async">
        <img class="ct-lit" src="assets/tree/tree-lit.webp" width="1200" height="1030" alt="" aria-hidden="true" decoding="async">
        <div class="ct-flies" aria-hidden="true">${Array.from({ length: 16 }, (_, i) => `<i style="left:${8 + (i * 53) % 84}%;top:${10 + (i * 37) % 70}%;--t:${4 + i % 5}s;--d:${-i * 0.7}s"></i>`).join("")}</div>
        ${spots.map(s => { const c = CATEGORIES.find(x => x.id === s.cat); return c ? `<button class="ct-spot" type="button" data-cat="${c.id}" style="left:${s.x}%;top:${s.y}%;--c:${COLORS[c.id]}" aria-label="${c.label}: ${counts[c.id]} verified places"><span class="ct-tag">${c.icon} ${c.label}</span></button>` : ""; }).join("")}
        <div class="ct-leaves" aria-hidden="true"></div>
      </div>`;

    const show = (id) => {
      const c = CATEGORIES.find(x => x.id === id); if (!c) return;
      stage.querySelectorAll(".ct-spot").forEach(b => b.classList.toggle("picked", b.dataset.cat === id));
      const list = RESOURCES.filter(r => r.cats.includes(id)).slice(0, 4);
      info.style.setProperty("--c", COLORS[id]);
      info.innerHTML = `<div class="ct-badge" aria-hidden="true">${c.icon}</div><h3>${c.label}</h3>
        <p><b>${counts[id]}</b> verified places on this branch, plus more from the live map.</p>
        <ul>${list.map(r => `<li><b>${WC.esc(r.name)}</b>${r.phone ? ` · <a href="tel:${r.phone.replace(/\D/g, "")}">${r.phone}</a>` : ""}</li>`).join("")}</ul>
        <a class="btn btn-primary" href="resources.html?cat=${id}">Explore ${c.label} →</a>`;
      WC.announce?.(`${c.label}: ${counts[id]} verified places.`);
      sfx("sparkle", 0.6);
    };
    stage.addEventListener("click", (e) => { const b = e.target.closest(".ct-spot"); if (b) show(b.dataset.cat); });

    // Light the lanterns: cross-fade to the night render where every lantern glows
    const lightBtn = box.querySelector("#ct-light");
    lightBtn.addEventListener("click", () => {
      const on = !box.classList.contains("glowing");
      box.classList.toggle("glowing", on); lightBtn.setAttribute("aria-pressed", on);
      lightBtn.textContent = on ? "🌙 Turn lanterns off" : "🏮 Light the lanterns";
      sfx(on ? "success" : "close", 0.6);
      WC.announce?.(on ? "The lanterns are lit." : "The lanterns are off.");
    });

    // Hang a leaf: a short note about Wayne, kept on this device only
    const leaves = stage.querySelector(".ct-leaves"), form = box.querySelector("#ct-form"), input = box.querySelector("#ct-note"), list = box.querySelector("#ct-notes");
    const notes = () => WC.store.get("tree-leaves", []);
    const draw = (fresh) => {
      leaves.innerHTML = ""; list.innerHTML = "";
      notes().forEach((n, i) => {
        const x = 22 + ((i * 47) % 56), y = 14 + ((i * 29) % 40);
        leaves.insertAdjacentHTML("beforeend", `<span class="ct-leaf${fresh && i === notes().length - 1 ? " new" : ""}" style="left:${x}%;top:${y}%" title="${WC.esc(n)}">🍃</span>`);
        list.insertAdjacentHTML("beforeend", `<li>🍃 ${WC.esc(n)}</li>`);
      });
      const k = notes().length; box.querySelector("#ct-count").textContent = k ? `${k} ${k > 1 ? "leaves" : "leaf"} on your tree` : "";
    };
    form.addEventListener("submit", (e) => {
      e.preventDefault(); const v = input.value.trim().slice(0, 80); if (!v) return;
      WC.store.set("tree-leaves", [...notes(), v].slice(-24)); input.value = ""; draw(true);
      sfx("save", 0.6); WC.announce?.("Your leaf is on the tree.");
    });
    draw();
  }
  (window.WCInit = window.WCInit || {}).tree = init;
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
