/* Wayne Connect — AI Resource Assistant (on every page).
   Online: sends the question to a secure server function that calls Claude (or another AI).
   Offline / not configured: answers from the verified guide on the device. */
(() => {
  const { $, esc, searchGuide, catById, track, store } = WC;
  const CRISIS = /suicid|kill myself|end my life|self[- ]?harm|hurt myself|overdos|want to die/i;
  const EMERGENCY = /emergency|heart attack|can't breathe|cant breathe|bleeding|fire|being attacked|stroke/i;
  const history = store.get("ai-history", []).slice(-12);
  let busy = false;

  const SUGGEST = ["I need food this week", "Free things for seniors", "Help paying my heating bill", "Where can my kids swim?", "Who do I call for a birth certificate?", "What's happening this week?"];

  function mount() {
    document.body.insertAdjacentHTML("beforeend", `
      <button class="btn btn-accent ai-fab" id="ai-fab" aria-expanded="false" aria-controls="ai-panel"><span aria-hidden="true">✨</span><span class="label">Ask the AI guide</span><span class="sr-only">Open the AI resource assistant</span></button>
      <section class="ai-panel" id="ai-panel" role="dialog" aria-modal="false" aria-labelledby="ai-title">
        <header><div><b id="ai-title">Wayne Connect AI Guide</b><small id="ai-mode">Ask in your own words</small></div>
          <div><button id="ai-expand" title="Expand" aria-label="Expand the assistant" aria-pressed="false">⛶</button><button id="ai-clear" title="Clear chat" aria-label="Clear chat">🗑</button><button id="ai-close" aria-label="Close assistant">×</button></div></header>
        <div class="ai-log" id="ai-log" aria-live="polite"></div>
        <div class="ai-suggest" id="ai-suggest">${SUGGEST.map(s => `<button type="button">${esc(s)}</button>`).join("")}</div>
        <form class="ai-form" id="ai-form"><label for="ai-in" class="sr-only">Your question</label>
          <input id="ai-in" type="text" maxlength="500" autocomplete="off" placeholder="e.g. I just moved here with two kids…">
          <button class="btn btn-primary btn-sm" type="submit">Send</button></form>
        <div class="ai-foot">AI can make mistakes; confirm details with the provider. In an emergency call <a href="tel:911">911</a>; for crisis support call or text <a href="tel:988">988</a>. Please don't share private information.</div>
      </section>`);
    const fab = $("#ai-fab"), panel = $("#ai-panel");
    const toggle = (open) => { panel.classList.toggle("open", open); fab.setAttribute("aria-expanded", open); if (open) $("#ai-in").focus(); else fab.focus(); };
    fab.addEventListener("click", () => toggle(!panel.classList.contains("open")));
    $("#ai-close").addEventListener("click", () => toggle(false));
    $("#ai-expand").addEventListener("click", () => { const big = panel.classList.toggle("big"); $("#ai-expand").setAttribute("aria-pressed", big); $("#ai-expand").title = big ? "Shrink" : "Expand"; store.set("ai-big", big); $("#ai-log").scrollTop = $("#ai-log").scrollHeight; });
    if (store.get("ai-big", false)) { panel.classList.add("big"); $("#ai-expand").setAttribute("aria-pressed", "true"); }
    panel.addEventListener("keydown", e => { if (e.key === "Escape") toggle(false); });
    $("#ai-clear").addEventListener("click", () => { history.length = 0; store.set("ai-history", []); $("#ai-log").innerHTML = ""; $("#ai-suggest").hidden = false; greet(); });
    $("#ai-suggest").addEventListener("click", e => { const b = e.target.closest("button"); if (b) ask(b.textContent); });
    $("#ai-form").addEventListener("submit", e => { e.preventDefault(); const v = $("#ai-in").value.trim(); if (v) { $("#ai-in").value = ""; ask(v); } });
    document.querySelectorAll("[data-open-ai]").forEach(b => b.addEventListener("click", () => { toggle(true); if (b.dataset.openAi) ask(b.dataset.openAi); }));
    history.forEach(m => bubble(m.role === "user" ? "user" : "bot", m.content, m.ids));
    if (!history.length) greet(); else $("#ai-suggest").hidden = true;
  }

  function greet() { bubble("bot", "Hi! I'm the Wayne Connect guide. Tell me what you or your family needs (food, health care, activities, help with bills, senior programs, township services) and I'll point you to real local resources."); }

  function bubble(who, text, ids = []) {
    const log = $("#ai-log");
    const cards = (ids || []).map(id => RESOURCES.find(r => r.id === id)).filter(Boolean)
      .map(r => `<a href="resources.html?q=${encodeURIComponent(r.name)}#r-${r.id}">${esc(r.name)}<small>${r.phone ? "📞 " + esc(r.phone) + " · " : ""}${esc(catById[r.cats[0]].label)}</small></a>`).join("");
    const safe = esc(text).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\b(911|988|211)\b/g, '<a href="tel:$1">$1</a>');
    log.insertAdjacentHTML("beforeend", `<div class="msg ${who}">${safe}${cards ? `<div class="mini">${cards}</div>` : ""}</div>`);
    log.scrollTop = log.scrollHeight;
  }

  function localAnswer(q) {
    const hits = searchGuide(q).slice(0, 3);
    const upcoming = /event|happening|this week|calendar|meeting/i.test(q);
    let text;
    if (upcoming) text = "Here are regular community schedules: the Golden Age Circle meets Thursdays at 1 p.m. (September–June), the Calvary Temple pantry is open Sundays and Tuesdays, and Town Hall stays open until 7 p.m. on Tuesdays. The Events page shows exact upcoming dates you can add to your calendar.";
    else if (hits.length) text = `Here ${hits.length === 1 ? "is a resource" : "are " + hits.length + " resources"} from the verified Wayne guide that match what you described. Tap one for hours, directions and sources.`;
    else text = "I couldn't find an exact match in the local guide. NJ 211 (call 211 or text 898-211) is free, open 24/7 and can connect you to services across New Jersey. You can also try the Find Resources page with a broader word.";
    return { reply: text, ids: hits.map(r => r.id) };
  }

  async function ask(q) {
    if (busy) return; busy = true; track("ai");
    $("#ai-suggest").hidden = true;
    bubble("user", q); history.push({ role: "user", content: q });
    // Safety first, regardless of AI availability
    if (EMERGENCY.test(q)) bubble("bot", "If someone is in danger or this is a medical emergency, call 911 right now.");
    if (CRISIS.test(q)) bubble("bot", "You don't have to handle this alone. Call or text 988 any time to reach the Suicide & Crisis Lifeline, free and confidential. If you're in immediate danger, call 911.", ["988", "crisis-center"]);
    const log = $("#ai-log"); log.insertAdjacentHTML("beforeend", `<div class="msg bot" id="typing"><span class="typing"><i></i><i></i><i></i></span><span class="sr-only">The assistant is typing</span></div>`); log.scrollTop = log.scrollHeight;
    let out, mode = "AI";
    try {
      if (!navigator.onLine || !window.WC_AI_ENDPOINT) throw new Error("offline");
      const ctrl = new AbortController(); const to = setTimeout(() => ctrl.abort(), 25000);
      const res = await fetch(window.WC_AI_ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: history.slice(-10).map(m => ({ role: m.role, content: m.content })), page: document.body.dataset.page }), signal: ctrl.signal });
      clearTimeout(to);
      if (!res.ok) throw new Error("HTTP " + res.status);
      out = await res.json(); if (!out.reply) throw new Error("empty");
      $("#ai-mode").textContent = `Powered by ${out.provider || "AI"} · grounded in the verified guide`;
    } catch {
      out = CRISIS.test(q) ? { reply: "I'm here to help you find support. Talking to a trained counselor at 988 is free, and you can also call NJ 211 any time for local services.", ids: ["mha-passaic", "nj211"] } : localAnswer(q); mode = "local";
      $("#ai-mode").textContent = "Offline mode · answering from the saved guide";
    }
    $("#typing")?.remove();
    bubble("bot", out.reply, out.ids);
    history.push({ role: "assistant", content: out.reply, ids: out.ids || [], mode });
    store.set("ai-history", history.slice(-12)); busy = false;
  }

  document.addEventListener("DOMContentLoaded", mount);
})();
