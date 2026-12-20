/* Wayne Connect — email a listing (or the saved "My List") to other people.
   The site has no mail server. This builds a mailto: link, so the visitor's own
   email app sends the message. Nothing typed here is sent to Wayne Connect. */
(() => {
  const { $, esc, announce, favs } = WC;
  const MAX_BODY = 1800; // long mailto: links are cut off by some email apps
  const EMAIL_RE = /^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[A-Za-z]{2,}$/;
  const siteBase = () => location.origin + location.pathname.replace(/[^/]*$/, "");
  const detailUrl = (id) => siteBase() + "resource.html?id=" + encodeURIComponent(id);

  const splitAddresses = (text) => text.split(/[\s,;]+/).map(s => s.trim()).filter(Boolean);
  function checkAddresses(text) {
    const all = [...new Set(splitAddresses(text))];
    return { good: all.filter(a => EMAIL_RE.test(a)), bad: all.filter(a => !EMAIL_RE.test(a)) };
  }

  function oneResource(r) {
    return [r.name, "", r.desc,
      r.elig ? "Who it's for: " + r.elig : "",
      "Address: " + r.address,
      r.phone ? "Phone: " + r.phone : "",
      r.hours ? "Hours: " + r.hours : "",
      r.url ? "Website: " + r.url : "",
      "Full details: " + detailUrl(r.id)].filter((l, i) => l || i === 1).join("\n");
  }
  const compact = (r, i) => `${i + 1}. ${r.name}\n   ${r.address}${r.phone ? "\n   " + r.phone : ""}\n   ${detailUrl(r.id)}`;

  /* Build { subject, body } and keep the body under MAX_BODY characters. */
  function compose(target, name, note) {
    const list = Array.isArray(target), items = list ? target : [target];
    const subject = list ? `Wayne community resources (${items.length} saved)` : `${target.name} — Wayne community resource`;
    const head = (note ? note.trim() + "\n\n" : "") + (list ? "Here are community resources in and around Wayne, NJ that I saved:\n\n" : "I thought this community resource might help:\n\n");
    const foot = "\n\n" + (name ? "— " + name.trim() + "\n" : "") + "Shared from Wayne Connect: " + siteBase() + "\nHours and programs can change. Please confirm with the provider.";
    const room = MAX_BODY - head.length - foot.length;
    let main, cut = false;
    if (!list) {
      main = oneResource(target);
      if (main.length > room) { // drop the longest optional lines first, then shorten the description
        const r = target, link = "Full details: " + detailUrl(r.id);
        main = [r.name, "", "Address: " + r.address, r.phone ? "Phone: " + r.phone : "", link].filter((l, i) => l || i === 1).join("\n");
        const spare = room - main.length - 2;
        if (spare > 40) main = main.replace("\n\n", "\n\n" + (r.desc.length > spare ? r.desc.slice(0, spare - 1).trimEnd() + "…" : r.desc) + "\n");
        cut = true;
      }
    } else {
      const parts = []; let used = 0;
      for (let i = 0; i < items.length; i++) {
        const p = compact(items[i], i), more = `\n\n…and ${items.length - i} more. See them all at ${siteBase()}resources.html`;
        if (used + p.length + 2 > room - (i < items.length - 1 ? more.length : 0)) { parts.push(more.trim()); cut = true; break; }
        parts.push(p); used += p.length + 2;
      }
      main = parts.join("\n\n");
    }
    return { subject, body: (head + main + foot).slice(0, MAX_BODY + 200), cut };
  }
  const mailto = (to, subject, body) => "mailto:" + to.map(a => encodeURIComponent(a).replace(/%40/g, "@")).join(",")
    + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body.replace(/\n/g, "\r\n"));

  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch { /* fall through */ }
    const ta = document.createElement("textarea"); ta.value = text; ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;left:-9999px;top:0";
    (document.querySelector("dialog[open]") || document.body).appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand("copy"); } catch { ok = false; }
    ta.remove(); return ok;
  }

  let dlg, opener, target;
  function build() {
    dlg = document.createElement("dialog");
    dlg.id = "email-dialog"; dlg.className = "em-dialog";
    dlg.setAttribute("aria-labelledby", "em-title"); dlg.setAttribute("aria-describedby", "em-privacy");
    dlg.innerHTML = `<form id="em-form" class="em-form" novalidate>
      <div class="em-head"><h2 id="em-title">Email this resource</h2>
        <button type="button" class="btn btn-ghost btn-sm" id="em-close" aria-label="Close email dialog">✕ Close</button></div>
      <p id="em-privacy" class="em-privacy">Opens your own email app. Wayne Connect never sees the addresses.</p>
      <label for="em-to">Send to</label>
      <input id="em-to" type="text" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" aria-describedby="em-to-hint em-to-err" placeholder="name@example.com, friend@example.com">
      <p id="em-to-hint" class="em-hint">One or more email addresses, separated by commas, semicolons or spaces. You can also leave this empty and add them in your email app.</p>
      <p id="em-to-err" class="em-err" role="alert"></p>
      <label for="em-name">Your name <span class="em-opt">(optional)</span></label>
      <input id="em-name" type="text" autocomplete="name" maxlength="60">
      <label for="em-note">Add a note <span class="em-opt">(optional)</span></label>
      <textarea id="em-note" rows="2" maxlength="300"></textarea>
      <p class="em-label" id="em-prev-h">Message preview</p>
      <div class="em-preview" tabindex="0" role="group" aria-labelledby="em-prev-h"><p class="em-subject"><b>Subject:</b> <span id="em-subject"></span></p><pre id="em-body"></pre></div>
      <p id="em-cut" class="em-hint" hidden>The message was shortened so it fits in an email link. The link in it shows the full details.</p>
      <div class="em-actions"><button type="submit" class="btn btn-primary">Open in my email app</button>
        <button type="button" class="btn btn-ghost" id="em-copy">Copy message</button></div>
      <p id="em-status" class="em-hint" role="status" aria-live="polite"></p>
    </form>`;
    document.body.appendChild(dlg);
    const native = typeof dlg.showModal === "function";
    const close = () => { if (native && dlg.open) dlg.close(); else { dlg.removeAttribute("open"); dlg.classList.remove("em-fallback"); onClosed(); } };
    const onClosed = () => { if (opener && document.contains(opener)) opener.focus(); opener = null; };
    dlg.addEventListener("close", onClosed);
    dlg.addEventListener("click", (e) => { if (e.target === dlg) close(); }); // click on the dimmed backdrop
    dlg.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !native) { e.preventDefault(); close(); }
      if (e.key === "Tab" && !native) { // keep focus inside when <dialog> is not supported
        const f = [...dlg.querySelectorAll("button,input,textarea,[tabindex='0']")].filter(el => !el.disabled && el.offsetParent !== null);
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    });
    $("#em-close", dlg).addEventListener("click", close);
    const refresh = () => {
      const m = compose(target, $("#em-name", dlg).value, $("#em-note", dlg).value);
      $("#em-subject", dlg).textContent = m.subject; $("#em-body", dlg).textContent = m.body; $("#em-cut", dlg).hidden = !m.cut;
      return m;
    };
    dlg._refresh = refresh; dlg._native = native;
    ["#em-name", "#em-note"].forEach(s => $(s, dlg).addEventListener("input", refresh));
    $("#em-to", dlg).addEventListener("input", () => { $("#em-to-err", dlg).textContent = ""; $("#em-to", dlg).removeAttribute("aria-invalid"); });
    $("#em-form", dlg).addEventListener("submit", (e) => {
      e.preventDefault();
      const to = $("#em-to", dlg), { good, bad } = checkAddresses(to.value);
      if (bad.length) {
        $("#em-to-err", dlg).textContent = (bad.length === 1 ? "This doesn't look like an email address: " : "These don't look like email addresses: ") + bad.join(", ");
        to.setAttribute("aria-invalid", "true"); to.focus(); return;
      }
      const m = refresh();
      const a = document.createElement("a"); a.href = mailto(good, m.subject, m.body); a.className = "no-newtab";
      dlg.appendChild(a); a.click(); a.remove();
      $("#em-status", dlg).textContent = "Your email app should open now. If nothing happens, press “Copy message” and paste it into a new email.";
      announce("Opening your email app");
    });
    $("#em-copy", dlg).addEventListener("click", async () => {
      const m = refresh(), ok = await copyText("Subject: " + m.subject + "\n\n" + m.body);
      $("#em-status", dlg).textContent = ok ? "Message copied. Paste it into a new email." : "Copying isn't allowed in this browser. Select the preview text and copy it by hand.";
      announce(ok ? "Message copied" : "Could not copy");
    });
  }

  /* Public: WC.emailShare(resource) or WC.emailShare([resource, ...]) */
  function emailShare(what, from) {
    if (!what || (Array.isArray(what) && !what.length)) { announce("Your list is empty. Save a listing first."); return; }
    if (!dlg) build();
    target = what; opener = from || document.activeElement;
    const list = Array.isArray(what);
    $("#em-title", dlg).textContent = list ? `Email my list (${what.length} saved)` : "Email this resource";
    $("#em-to-err", dlg).textContent = ""; $("#em-status", dlg).textContent = ""; $("#em-to", dlg).removeAttribute("aria-invalid");
    dlg._refresh();
    if (dlg._native) { if (!dlg.open) dlg.showModal(); } else { dlg.setAttribute("open", ""); dlg.classList.add("em-fallback"); }
    $("#em-to", dlg).focus();
  }
  WC.emailShare = emailShare;
  WC.emailShare.compose = compose; WC.emailShare.check = checkAddresses; WC.emailShare.mailto = mailto;

  /* Find Resources page: add "Email my list" beside "Print My List" (finder.js is not changed). */
  function addListButton() {
    const print = $("#print-list"); if (!print || $("#email-list")) return;
    const b = document.createElement("button");
    b.type = "button"; b.id = "email-list"; b.className = "btn btn-ghost btn-sm no-print"; b.textContent = "✉ Email my list";
    print.insertAdjacentElement("afterend", b);
    b.addEventListener("click", () => {
      const saved = favs().map(id => RESOURCES.find(r => r.id === id)).filter(Boolean);
      if (!saved.length) { const s = $("#count"); if (s) s.textContent = "Your list is empty. Press ☆ Save on a listing first, then email your list."; announce("Your list is empty. Save a listing first."); return; }
      emailShare(saved, b);
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", addListButton); else addListButton();
})();
