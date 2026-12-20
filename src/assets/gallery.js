/* Wayne Connect — "Community in pictures" gallery (home page).
   Each photograph in PHOTOS (photos.js) is test-loaded first. Only pictures that load are shown,
   in their listed order; if none load, the section stays hidden so the page never shows empty frames. */
(() => {
  const section = document.getElementById("community-photos"), grid = document.getElementById("cp-grid");
  if (!section || !grid || typeof PHOTOS === "undefined" || !PHOTOS.length) return;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const cats = typeof CATEGORIES !== "undefined" ? CATEGORIES : [];
  const label = id => (cats.find(c => c.id === id) || {}).label || "";

  const probe = p => new Promise(done => {
    const im = new Image();
    im.onload = () => done(im.naturalWidth > 0 ? p : null);
    im.onerror = () => done(null);
    im.src = p.file;
  });

  const figure = p => {
    const name = label(p.cat);
    return `<figure class="cp-item">
      <div class="cp-frame"><img class="cp-photo" src="${esc(p.file)}" alt="${esc(p.alt)}" width="900" height="675" decoding="async"></div>
      <figcaption>
        <span class="cp-cap">${esc(p.caption)}</span>
        <a class="cp-credit" href="${esc(p.page)}">${esc(p.credit)}</a>
        ${name ? `<a class="cp-more" href="resources.html?cat=${encodeURIComponent(p.cat)}">See ${esc(name)} resources <span aria-hidden="true">→</span></a>` : ""}
      </figcaption>
    </figure>`;
  };

  Promise.all(PHOTOS.map(probe)).then(found => {
    const ok = found.filter(Boolean);
    if (!ok.length) return;
    grid.innerHTML = ok.map(figure).join("");
    grid.dataset.count = ok.length;
    section.hidden = false;
  });
})();
