/* Wayne Connect — resource detail page (resource.html?id=<id>).
   Shows one verified listing in full, plus other listings that share a category. */
(() => {
  const { $, esc, catById, favs, telHref, dirHref, announce } = WC;

  /* Up to `max` other listings that share a category, most shared categories first. */
  function connected(r, max = 6) {
    return RESOURCES.filter(o => o.id !== r.id)
      .map(o => ({ o, shared: o.cats.filter(c => r.cats.includes(c)) }))
      .filter(x => x.shared.length)
      .sort((a, b) => b.shared.length - a.shared.length || a.o.name.localeCompare(b.o.name))
      .slice(0, max);
  }
  const listWords = (a) => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1];
  const detailHref = (id) => "resource.html?id=" + encodeURIComponent(id);

  function notFound(box, id) {
    document.title = "Resource not found | Wayne Connect";
    box.innerHTML = `<div class="card rd">
      <h1>Resource not found</h1>
      <p>${id ? "There is no listing with that address. It may have been renamed or removed." : "No listing was chosen."}</p>
      <p style="margin-bottom:0"><a class="btn btn-primary" href="resources.html">Go to Find Resources</a></p>
    </div>`;
  }

  function render() {
    const box = $("#resource-detail"); if (!box) return;
    const id = new URLSearchParams(location.search).get("id");
    const r = id && RESOURCES.find(x => x.id === id);
    if (!r) return notFound(box, id);

    document.title = `${r.name} | Wayne Connect`;
    const fav = favs().includes(r.id);
    const mappable = /\d/.test(r.address) && /NJ/.test(r.address) && !/PO Box/i.test(r.address);
    const remote = /^(Statewide|Nationwide)/i.test(r.address) || /PO Box/i.test(r.address);
    const routable = !remote && (!!r.lat || mappable) && !!window.WCDirections;   // "Get there": needs a point on the map
    const viewable = !remote && mappable;                                          // "See the place": needs a street address
    const place = String(r.address).replace(/\s*\([^)]*\)/g, "").split(" or ")[0].trim();
    const placeQuery = encodeURIComponent(r.name.replace(/\s*\([^)]*\)/g, "") + ", " + place);
    const photo = viewable && typeof PLACE_PHOTOS !== "undefined" ? PLACE_PHOTOS[r.id] : null;
    const cats = r.cats.map(c => `<li><a class="pill brand" href="resources.html?cat=${encodeURIComponent(c)}"><span aria-hidden="true">${catById[c].icon}</span> ${esc(catById[c].label)}<span class="sr-only"> listings</span></a></li>`).join("");
    const sources = r.src.map(n => { const s = SOURCES[n]; return s ? `<li value="${n}"><a href="sources.html#s${n}">${esc(s[0])}<span class="sr-only"> (source ${n})</span></a></li>` : ""; }).join("");
    const related = connected(r).map(({ o, shared }) =>
      `<li><a href="${detailHref(o.id)}">${esc(o.name)}</a><small>Also listed under ${esc(listWords(shared.map(c => catById[c].label)))}</small></li>`).join("");

    box.innerHTML = `<article class="card rd" id="r-${esc(r.id)}">
      <ul class="rd-cats" aria-label="Categories">${cats}</ul>
      <h1>${esc(r.name)}</h1>
      <p class="rd-lead">${esc(r.desc)}</p>
      <dl class="rd-facts">
        <dt>Who it's for</dt><dd>${esc(r.elig || "Contact the organization to confirm who qualifies.")}</dd>
        <dt>Address</dt><dd>${esc(r.address)}${mappable ? ` · <a data-kind="directions" href="${dirHref(r.address)}">Get directions<span class="sr-only"> to ${esc(r.name)} in Google Maps</span></a>` : ""}</dd>
        ${r.phone ? `<dt>Phone</dt><dd><a href="${telHref(r.phone)}">${esc(r.phone)}</a></dd>` : ""}
        ${r.hours ? `<dt>Hours</dt><dd>${esc(r.hours)}</dd>` : ""}
        ${r.url ? `<dt>Website</dt><dd><a data-kind="website" href="${esc(r.url)}">${esc(r.url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""))}</a></dd>` : ""}
      </dl>
      <div class="rd-actions no-print">
        ${r.phone ? `<a class="btn btn-primary" href="${telHref(r.phone)}">Call<span class="sr-only"> ${esc(r.name)}</span></a>` : ""}
        <button class="btn btn-ghost fav" data-fav="${esc(r.id)}" aria-pressed="${fav}">${fav ? "★ Saved" : "☆ Save"}<span class="sr-only"> ${esc(r.name)} to My List</span></button>
        <button class="btn btn-ghost" id="rd-share" type="button">🔗 Share</button>
        ${WC.emailShare ? `<button class="btn btn-ghost" id="rd-email" type="button"><span aria-hidden="true">✉</span> Email<span class="sr-only"> ${esc(r.name)} to someone</span></button>` : ""}
        ${"speechSynthesis" in window ? `<button class="btn btn-ghost" data-tool="listen" data-id="${esc(r.id)}" aria-pressed="false">🔊 Listen</button>` : ""}
      </div>
    </article>

    ${routable ? `<section class="card rd rd-section rd-go" id="rd-go" aria-labelledby="rd-go-h"></section>` : ""}

    ${viewable ? `<section class="card rd rd-section rd-see" id="rd-see" aria-labelledby="rd-see-h">
      <h2 id="rd-see-h">See the place</h2>
      <figure class="see-photo" id="see-photo" hidden></figure>
      <div class="see-frame" id="see-frame">
        <div class="see-placeholder">
          <p>See a Google map of this address, with Google's photos of the building, so you can recognize it when you arrive.</p>
          <button class="btn btn-primary" type="button" id="see-show">Show Google map and photos</button>
          <p class="see-note">Pressing the button loads a map from Google, which then receives your internet address and may set cookies. Nothing loads from Google until you press it.</p>
        </div>
      </div>
      <ul class="see-links">
        ${r.lat ? `<li><a href="https://www.google.com/maps/@?api=1&amp;map_action=pano&amp;viewpoint=${r.lat}%2C${r.lon}">Open Street View<span class="sr-only"> near ${esc(r.name)}</span></a></li>` : ""}
        <li><a href="https://www.google.com/maps/search/?api=1&amp;query=${placeQuery}">See photos on Google Maps<span class="sr-only"> of ${esc(r.name)}</span></a></li>
      </ul>
      <p class="see-credit">Map and imagery © Google. Wayne Connect links to Google Maps and does not copy its images. Source <a href="sources.html#s59" aria-label="Source 59">[59]</a></p>
    </section>` : ""}

    <section class="card rd rd-section" aria-labelledby="rd-src-h">
      <h2 id="rd-src-h">Sources for this listing</h2>
      <ol class="rd-sources">${sources}</ol>
      <p class="rd-verified">Last verified December 2026. Hours and programs can change, so please confirm with the provider before you go.</p>
    </section>

    ${related ? `<section class="card rd rd-section" aria-labelledby="rd-rel-h">
      <h2 id="rd-rel-h">Connected resources</h2>
      <ul class="rd-related">${related}</ul>
    </section>` : ""}`;

    if (routable) WCDirections.mount($("#rd-go"), r);
    $("#rd-email")?.addEventListener("click", (e) => WC.emailShare(r, e.currentTarget));

    $("#see-show")?.addEventListener("click", () => {
      const frame = $("#see-frame");
      frame.innerHTML = `<iframe title="Google map of ${esc(r.name)}, ${esc(place)}" src="https://www.google.com/maps?q=${placeQuery}&amp;output=embed" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe>
        <p class="see-blocked">If the map stays empty, your browser or network is blocking it. Use the links below instead.</p>`;
      frame.classList.add("on");
      const f = frame.querySelector("iframe"); f.setAttribute("tabindex", "0"); f.focus();
      announce("Google map loaded");
    });
    if (photo) { // show the local copy only if the file is really there
      const src = `assets/places/${encodeURIComponent(r.id)}.webp`, probe = new Image();
      probe.onload = () => {
        const fig = $("#see-photo"); if (!fig) return;
        fig.innerHTML = `<img src="${src}" alt="${esc(photo.alt)}" width="${probe.naturalWidth}" height="${probe.naturalHeight}" loading="lazy">
          <figcaption>${photo.caption ? esc(photo.caption) + ". " : ""}Photo: ${esc(photo.author)}, <a href="${esc(photo.licenseUrl)}">${esc(photo.license)}</a>, via <a href="${esc(photo.page)}">Wikimedia Commons</a>. Source <a href="sources.html#s61" aria-label="Source 61">[61]</a></figcaption>`;
        fig.hidden = false;
      };
      probe.src = src;
    }

    $("#rd-share").addEventListener("click", async (e) => {
      const b = e.currentTarget, text = `${r.name}${r.phone ? " — " + r.phone : ""}`;
      try {
        if (navigator.share) await navigator.share({ title: r.name, text, url: location.href });
        else { await navigator.clipboard.writeText(text + "\n" + location.href); b.textContent = "✓ Link copied"; announce("Link copied"); setTimeout(() => b.textContent = "🔗 Share", 1800); }
      } catch { /* canceled, or sharing is not available */ }
    });
  }

  (window.WCInit = window.WCInit || {}).resource = render;
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", render); else render();
})();
