/* Wayne Connect — Community Calendar. Builds real upcoming dates from published recurring schedules. */
(() => {
  const { $, $$, esc, catById } = WC;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const state = { month: new Date(today.getFullYear(), today.getMonth(), 1), day: null, cat: "", q: "" };
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const same = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

  function occursOn(ev, d) {
    if (ev.months && !ev.months.includes(d.getMonth() + 1)) return false;
    if (d.getDay() !== ev.rule.day) return false;
    if (ev.rule.type === "weekly") return true;
    const nth = Math.ceil(d.getDate() / 7);
    return ev.rule.n.includes(nth);
  }
  function between(start, end) {
    const out = [];
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1))
      for (const ev of EVENTS) if (match(ev) && occursOn(ev, d)) out.push({ ev, date: new Date(d) });
    return out.sort((a, b) => a.date - b.date || a.ev.time.localeCompare(b.ev.time));
  }
  const match = (ev) => (!state.cat || ev.cat === state.cat) && (!state.q || (ev.title + " " + ev.place + " " + catById[ev.cat].label).toLowerCase().includes(state.q));
  const fmtTime = (t) => { const [h, m] = t.split(":").map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "a.m." : "p.m."}`; };

  function gcal(o) {
    const [h, m] = o.ev.time.split(":").map(Number); const s = new Date(o.date); s.setHours(h, m); const e = new Date(s.getTime() + o.ev.dur * 60000);
    const f = d => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}T${String(d.getHours()).padStart(2, "0")}${String(d.getMinutes()).padStart(2, "0")}00`;
    return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(o.ev.title)}&dates=${f(s)}/${f(e)}&ctz=America/New_York&location=${encodeURIComponent(o.ev.place + ", Wayne, NJ")}&details=${encodeURIComponent("From Wayne Connect. Please confirm with the organizer.")}`;
  }
  function ics(o) {
    const [h, m] = o.ev.time.split(":").map(Number);
    const s = new Date(o.date); s.setHours(h, m);
    const e = new Date(s.getTime() + o.ev.dur * 60000);
    const f = d => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}T${String(d.getHours()).padStart(2, "0")}${String(d.getMinutes()).padStart(2, "0")}00`;
    const tx = (t) => String(t).replace(/([\\;,])/g, "\\$1").replace(/\n/g, "\\n"); // RFC 5545 text escaping
    const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, ""); // DTSTAMP must be UTC
    const txt = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Wayne Connect//EN", "BEGIN:VEVENT", `UID:${o.ev.id}-${f(s)}@wayneconnect`, `DTSTAMP:${stamp}`,
      `DTSTART;TZID=America/New_York:${f(s)}`, `DTEND;TZID=America/New_York:${f(e)}`, `SUMMARY:${tx(o.ev.title)}`, `LOCATION:${tx(o.ev.place + ", Wayne, NJ")}`,
      "DESCRIPTION:From Wayne Connect. Please confirm with the organizer before attending.", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([txt], { type: "text/calendar" }));
    a.download = o.ev.id + ".ics"; document.body.appendChild(a); a.click(); a.remove();
  }

  function renderCal() {
    const y = state.month.getFullYear(), mo = state.month.getMonth();
    $("#cal-title").textContent = state.month.toLocaleString("en-US", { month: "long", year: "numeric" });
    const first = new Date(y, mo, 1), start = new Date(first); start.setDate(1 - first.getDay());
    let html = DOW.map(d => `<div class="dow" aria-hidden="true">${d}</div>`).join("");
    for (let i = 0; i < 42; i++) {
      const d = new Date(start); d.setDate(start.getDate() + i);
      const evs = EVENTS.filter(ev => match(ev) && occursOn(ev, d));
      const label = `${d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}, ${evs.length} event${evs.length === 1 ? "" : "s"}`;
      html += `<button type="button" class="${d.getMonth() !== mo ? "other" : ""} ${same(d, today) ? "today" : ""}" data-date="${d.toISOString()}" aria-pressed="${state.day && same(d, state.day)}" aria-label="${label}">
        <span>${d.getDate()}</span><span class="dots">${evs.map(() => "<i></i>").join("")}</span></button>`;
    }
    $("#cal").innerHTML = html;
  }

  function renderList() {
    let items, heading;
    if (state.day) { const e = new Date(state.day); items = between(state.day, e); heading = state.day.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }); }
    else { const end = new Date(today); end.setDate(end.getDate() + 30); items = between(today, end); heading = "Next 30 days"; }
    $("#list-title").textContent = heading;
    $("#ev-count").textContent = `${items.length} event${items.length === 1 ? "" : "s"}`;
    $("#events").innerHTML = items.length ? items.map((o, i) => {
      const c = catById[o.ev.cat];
      return `<article class="card event">
        <div class="date-badge"><small>${MON[o.date.getMonth()]}</small><b>${o.date.getDate()}</b><small>${DOW[o.date.getDay()]}</small></div>
        <div>
          <span class="pill brand">${c.icon} ${esc(c.label)}</span>
          <h3 style="margin:.2em 0">${esc(o.ev.title)}</h3>
          <div style="color:var(--ink-2)">🕒 ${fmtTime(o.ev.time)}${o.ev.timeNote ? ` <em>(${esc(o.ev.timeNote)})</em>` : ""} · 📍 ${esc(o.ev.place)}</div>
          <div class="actions" style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">
            <button class="btn btn-ghost btn-sm" data-ics="${i}">📅 Download .ics</button>
            <a class="btn btn-ghost btn-sm" href="${gcal(o)}" target="_blank" rel="noopener">Add to Google Calendar<span class="sr-only"> (opens in new tab)</span></a>
            <a class="btn btn-ghost btn-sm" href="resources.html?q=${encodeURIComponent(RESOURCES.find(r => r.id === o.ev.res)?.name || "")}">About the organizer</a>
          </div>
          <div class="src" style="font-size:.8rem;color:var(--ink-2);margin-top:6px">Published schedule ${o.ev.src.map(n => `<a href="sources.html#s${n}">[${n}]</a>`).join(" ")} · Holidays may change dates.</div>
        </div></article>`;
    }).join("") : `<div class="card"><p>No scheduled events match. Try another day or category, or check the official calendars below.</p></div>`;
    $("#events").onclick = e => { const b = e.target.closest("[data-ics]"); if (b) { ics(items[+b.dataset.ics]); WC.announce("Calendar file downloaded"); } };
  }

  const render = () => { renderCal(); renderList(); $$("#ev-chips .chip").forEach(c => c.setAttribute("aria-pressed", c.dataset.cat === state.cat)); };

  const init = () => {
    Object.assign(state, { month: new Date(today.getFullYear(), today.getMonth(), 1), day: null, cat: "", q: "" });
    const cats = [...new Set(EVENTS.map(e => e.cat))];
    $("#ev-chips").innerHTML = `<button class="chip" data-cat="">All</button>` + cats.map(c => `<button class="chip" data-cat="${c}">${catById[c].icon} ${esc(catById[c].label)}</button>`).join("");
    $("#ev-chips").addEventListener("click", e => { const b = e.target.closest(".chip"); if (b) { state.cat = b.dataset.cat; render(); } });
    $("#cal").addEventListener("click", e => { const b = e.target.closest("[data-date]"); if (!b) return; const d = new Date(b.dataset.date); state.day = state.day && same(d, state.day) ? null : d; render(); $("#list-title").focus(); });
    $("#ev-q").addEventListener("input", (e) => { state.q = e.target.value.trim().toLowerCase(); render(); });
    $("#prev").addEventListener("click", () => { state.month.setMonth(state.month.getMonth() - 1); render(); });
    $("#next").addEventListener("click", () => { state.month.setMonth(state.month.getMonth() + 1); render(); });
    $("#show-all").addEventListener("click", () => { state.day = null; render(); });
    render();
  };
  (window.WCInit = window.WCInit || {}).events = init;
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
