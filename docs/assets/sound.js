/* Wayne Connect — music player, sound effects and voice control.
   Music: "lofi Compilation" by TAD, CC0 (public domain), OpenGameArt.org.
   Sound effects: SFX Kit by Wyzowl, CC0 (public domain).
   Music never starts by itself: the visitor presses play. Choices are remembered. */
(() => {
  const { $, store, announce, esc } = WC;
  const TRACKS = [
    { file: "rainy-forest.mp3", title: "Rainy Forest", artist: "TAD" },
    { file: "cat-caffe.mp3", title: "Cat Caffe", artist: "TAD" },
    { file: "a-cup-of-tea.mp3", title: "A Cup of Tea", artist: "TAD", optional: true },
    { file: "morning-rain.mp3", title: "Morning Rain", artist: "TAD", optional: true }
  ];
  const SFX = ["click", "hover", "sparkle", "pop", "save", "unsave", "open", "close", "message", "send", "success", "page", "start", "tick"];
  const base = "assets/audio/";
  let ctx, analyser, data, sfxGain, musicNode, buffers = {}, tracks = [];
  const st = { i: store.get("m-track", 0), vol: store.get("m-vol", 0.6), sfx: store.get("sfx-on", true), shuffle: store.get("m-shuffle", false), loop: store.get("m-loop", false) };
  const audio = new Audio(); audio.preload = "metadata"; audio.crossOrigin = "anonymous";
  // Only one tab plays at a time: tabs talk over a BroadcastChannel.
  const me = Math.random().toString(36).slice(2);
  const bc = "BroadcastChannel" in window ? new BroadcastChannel("wc-music") : null;
  let otherTabPlaying = false;
  bc?.addEventListener("message", (e) => {
    const m = e.data || {};
    if (m.from === me) return;
    if (m.type === "playing") { otherTabPlaying = true; if (!audio.paused) { audio.pause(); updateUI(); } }
    if (m.type === "stopped") otherTabPlaying = false;
    if (m.type === "who" && !audio.paused) bc.postMessage({ type: "playing", from: me });
  });
  audio.addEventListener("play", () => bc?.postMessage({ type: "playing", from: me }));
  audio.addEventListener("pause", () => bc?.postMessage({ type: "stopped", from: me }));
  window.WCAudio = { level: 0 };

  /* ---------- Web Audio graph (created on first gesture, as browsers require) ---------- */
  function ensureCtx() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return ctx; }
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    analyser = ctx.createAnalyser(); analyser.fftSize = 128; data = new Uint8Array(analyser.frequencyBinCount);
    musicNode = ctx.createMediaElementSource(audio); musicNode.connect(analyser); analyser.connect(ctx.destination);
    sfxGain = ctx.createGain(); sfxGain.gain.value = 0.35; sfxGain.connect(ctx.destination);
    SFX.forEach(n => fetch(base + "sfx/" + n + ".mp3").then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b)).then(buf => buffers[n] = buf).catch(() => {}));
    loop();
    return ctx;
  }
  function sfx(name, vol = 1) {
    if (!st.sfx || !ctx || !buffers[name] || document.documentElement.dataset.motion === "off" && name === "sparkle") return;
    const s = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = vol; s.buffer = buffers[name]; s.connect(g); g.connect(sfxGain); s.start();
  }
  window.WCAudio.sfx = sfx;

  /* ---------- Music ---------- */
  const fmt = (t) => isFinite(t) ? `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}` : "0:00";
  function load(i, time = 0) {
    st.i = (i + tracks.length) % tracks.length; store.set("m-track", st.i);
    audio.src = base + "music/" + tracks[st.i].file; audio.currentTime = time;
    updateUI();
    if ("mediaSession" in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: tracks[st.i].title, artist: tracks[st.i].artist + " (CC0)", album: "Wayne Connect" });
  }
  async function play() { ensureCtx(); otherTabPlaying = false; try { await audio.play(); store.set("m-playing", true); } catch { /* needs a tap */ } updateUI(); }
  function pause() { audio.pause(); store.set("m-playing", false); updateUI(); }
  const toggle = () => audio.paused ? play() : pause();
  function next() { load(st.shuffle ? Math.floor(Math.random() * tracks.length) : st.i + 1); play(); }
  function prev() { if (audio.currentTime > 3) audio.currentTime = 0; else { load(st.i - 1); play(); } }
  function setVol(v) { st.vol = Math.max(0, Math.min(1, v)); audio.volume = st.vol; store.set("m-vol", st.vol); const s = $("#m-vol"); if (s) s.value = st.vol; }
  audio.addEventListener("ended", () => st.loop ? (audio.currentTime = 0, play()) : next());
  audio.addEventListener("timeupdate", () => { const s = $("#m-seek"); if (s && !s.matches(":active")) { s.max = audio.duration || 1; s.value = audio.currentTime; } $("#m-time").textContent = `${fmt(audio.currentTime)} / ${fmt(audio.duration)}`; });
  addEventListener("pagehide", () => store.set("m-time", audio.currentTime));

  /* ---------- Visualizer + shared "level" that makes the sky pulse ---------- */
  function loop() {
    requestAnimationFrame(loop);
    if (!analyser) return;
    analyser.getByteFrequencyData(data);
    const bass = (data[1] + data[2] + data[3] + data[4]) / 4 / 255;
    window.WCAudio.level = audio.paused ? 0 : bass;
    const c = $("#m-viz"); if (!c || !$("#m-panel").classList.contains("open")) return;
    const g = c.getContext("2d"), W = c.width = c.clientWidth * 2, H = c.height = c.clientHeight * 2, n = 32, bw = W / n;
    g.clearRect(0, 0, W, H);
    for (let k = 0; k < n; k++) {
      const v = audio.paused ? 0.03 : data[k + 1] / 255, h = Math.max(4, v * H);
      const grad = g.createLinearGradient(0, H, 0, H - h); grad.addColorStop(0, "#5fd1d6"); grad.addColorStop(0.6, "#b07cff"); grad.addColorStop(1, "#ff9a7a");
      g.fillStyle = grad; g.beginPath(); g.roundRect(k * bw + 2, H - h, bw - 4, h, 4); g.fill();
    }
  }

  /* ---------- Player UI ---------- */
  function ui() {
    document.body.insertAdjacentHTML("beforeend", `
      <button class="btn music-fab" id="m-fab" aria-expanded="false" aria-controls="m-panel"><span aria-hidden="true">♪</span><span class="sr-only">Open music player</span></button>
      <section class="music-panel" id="m-panel" role="dialog" aria-label="Music player">
        <div class="m-head"><div><b id="m-title">Music</b><small id="m-artist"></small></div><button id="m-x" aria-label="Close music player">×</button></div>
        <canvas id="m-viz" aria-hidden="true"></canvas>
        <input type="range" id="m-seek" min="0" max="1" step="0.1" value="0" aria-label="Seek">
        <div class="m-time" id="m-time">0:00 / 0:00</div>
        <div class="m-ctrl">
          <button id="m-shuf" aria-pressed="${st.shuffle}" aria-label="Shuffle">🔀</button>
          <button id="m-prev" aria-label="Previous track">⏮</button>
          <button id="m-play" class="m-big" aria-label="Play">▶</button>
          <button id="m-next" aria-label="Next track">⏭</button>
          <button id="m-loop" aria-pressed="${st.loop}" aria-label="Repeat this track">🔁</button>
        </div>
        <label class="m-row"><span aria-hidden="true">🔈</span><span class="sr-only">Music volume</span><input type="range" id="m-vol" min="0" max="1" step="0.05" value="${st.vol}"><span aria-hidden="true">🔊</span></label>
        <label class="m-row toggle"><input type="checkbox" id="m-sfx" ${st.sfx ? "checked" : ""}> Sound effects</label>
        <ol class="m-list" id="m-list"></ol>
        <p class="m-credit">Music: TAD, "lofi Compilation" (CC0, OpenGameArt). Effects: Wyzowl SFX Kit (CC0). <a href="sources.html#s41">Credits</a></p>
      </section>`);
    const panel = $("#m-panel"), fab = $("#m-fab");
    const openP = (o) => { panel.classList.toggle("open", o); fab.setAttribute("aria-expanded", o); ensureCtx(); sfx(o ? "open" : "close", 0.6); };
    fab.onclick = () => openP(!panel.classList.contains("open"));
    $("#m-x").onclick = () => { openP(false); fab.focus(); };
    panel.addEventListener("keydown", e => { if (e.key === "Escape") { openP(false); fab.focus(); } });
    $("#m-play").onclick = toggle; $("#m-next").onclick = next; $("#m-prev").onclick = prev;
    $("#m-shuf").onclick = (e) => { st.shuffle = !st.shuffle; store.set("m-shuffle", st.shuffle); e.currentTarget.setAttribute("aria-pressed", st.shuffle); };
    $("#m-loop").onclick = (e) => { st.loop = !st.loop; store.set("m-loop", st.loop); e.currentTarget.setAttribute("aria-pressed", st.loop); };
    $("#m-vol").oninput = (e) => setVol(+e.target.value);
    $("#m-seek").oninput = (e) => { audio.currentTime = +e.target.value; };
    $("#m-sfx").onchange = (e) => { st.sfx = e.target.checked; store.set("sfx-on", st.sfx); announce(st.sfx ? "Sound effects on" : "Sound effects off"); };
    $("#m-list").onclick = (e) => { const li = e.target.closest("[data-i]"); if (li) { load(+li.dataset.i); play(); } };
  }
  function updateUI() {
    const t = tracks[st.i]; if (!t || !$("#m-title")) return;
    $("#m-title").textContent = t.title; $("#m-artist").textContent = t.artist + " · CC0";
    const p = $("#m-play"); p.textContent = audio.paused ? "▶" : "⏸"; p.setAttribute("aria-label", audio.paused ? "Play" : "Pause");
    $("#m-fab").classList.toggle("playing", !audio.paused);
    $("#m-list").innerHTML = tracks.map((x, k) => `<li><button data-i="${k}" aria-current="${k === st.i}">${k === st.i && !audio.paused ? "♫ " : ""}${esc(x.title)} <small>${esc(x.artist)}</small></button></li>`).join("");
  }
  audio.addEventListener("play", updateUI); audio.addEventListener("pause", updateUI);

  /* ---------- Sound effects wired to site actions ---------- */
  function wireSfx() {
    document.addEventListener("pointerdown", () => ensureCtx(), { once: true, capture: true });
    document.addEventListener("keydown", () => ensureCtx(), { once: true, capture: true });
    document.addEventListener("click", (e) => {
      const t = e.target;
      if (t.closest("[data-fav]")) return sfx(t.closest("[data-fav]").getAttribute("aria-pressed") === "true" ? "unsave" : "save");
      if (t.closest(".chip, [role=tab]")) return sfx("pop", 0.8);
      if (t.closest(".cal button")) return sfx("tick");
      if (t.closest("#ai-fab")) return sfx($("#ai-panel")?.classList.contains("open") ? "close" : "open", 0.7);
      if (t.closest(".cat-tile, .nav a, .quick a")) return sfx("page", 0.7);
      if (t.closest('[data-tool="vote"]')) return sfx("sparkle", 0.6);
      if (t.closest("#wiz-next") && /plan/i.test(t.closest("#wiz-next").textContent)) return sfx("success", 0.5);
      if (t.closest(".btn, .mini-btn")) return sfx("click", 0.6);
    }, true);
    document.addEventListener("submit", (e) => { if (e.target.id === "ai-form") sfx("send", 0.7); else sfx("click"); }, true);
    // Chime when the AI guide answers
    const log = () => $("#ai-log");
    new MutationObserver((ms) => ms.forEach(m => m.addedNodes.forEach(n => { if (n.classList?.contains("bot") && n.id !== "typing" && log()?.contains(n)) sfx("message", 0.6); }))).observe(document.body, { childList: true, subtree: true });
  }

  /* ---------- Voice control ---------- */
  const PAGES = { home: "index", resources: "resources", resource: "resources", find: "resources", events: "events", calendar: "events", help: "help", purpose: "purpose", about: "purpose", sources: "sources" };
  const VOICE_HELP = {
    "not-allowed": "🎙 The microphone is blocked. Click the 🔒 lock icon next to the web address → <b>Microphone</b> → <b>Allow</b>, then try again. (Some built-in app browsers never allow microphones; open the site in Chrome or Edge.)",
    "service-not-allowed": "🎙 This browser doesn't allow voice recognition. Open the site in Chrome or Edge, or type a command below.",
    "audio-capture": "🎙 No microphone was found. Plug one in or check Windows sound settings, then try again.",
    "network": "🎙 Voice recognition needs an internet connection. Check your Wi-Fi and try again.",
    "no-speech": "🎙 I didn't hear anything. Tap 🎙 Voice and speak right after the beep."
  };
  function voiceControl() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const holder = $(".a11y-tools"); if (!holder) return;
    const b = document.createElement("button"); b.id = "btn-voice"; b.textContent = "🎙 Voice";
    b.setAttribute("aria-label", "Voice control: say a command like play music or go to events");
    holder.prepend(b);
    const toast = document.createElement("div"); toast.className = "voice-toast"; toast.setAttribute("role", "status"); toast.hidden = true; document.body.appendChild(toast);
    const say = (t, ms = 4000, typed = false) => {
      toast.innerHTML = t + (typed ? `<form class="v-type"><label class="sr-only" for="v-cmd">Type a command</label><input id="v-cmd" placeholder="Type a command, e.g. play music" autocomplete="off"><button class="btn btn-accent btn-sm">Go</button></form>` : "") + `<button class="v-x" aria-label="Close">×</button>`;
      toast.hidden = false; clearTimeout(say.t); if (ms) say.t = setTimeout(() => toast.hidden = true, ms);
      toast.querySelector(".v-x").onclick = () => toast.hidden = true;
      const f = toast.querySelector(".v-type"); if (f) { const i = f.querySelector("input"); i.focus(); f.onsubmit = (e) => { e.preventDefault(); if (i.value.trim()) run(i.value.toLowerCase().trim()); }; }
    };
    const hints = "try <b>“play music”</b>, <b>“next song”</b>, <b>“go to events”</b>, <b>“search food pantry”</b>, <b>“dark mode”</b> or <b>“ask how do I get a birth certificate”</b>";
    let listening = false, rec;
    b.onclick = async () => {
      ensureCtx();
      if (!SR) { say("🎙 Voice recognition isn't supported in this browser (it works in Chrome and Edge). You can type a command instead:", 0, true); return; }
      if (listening) { rec?.stop(); return; }
      // Ask for the microphone first so the browser shows a clear permission prompt
      try { const st = await navigator.mediaDevices.getUserMedia({ audio: true }); st.getTracks().forEach(t => t.stop()); }
      catch (e) { say(VOICE_HELP[e.name === "NotFoundError" ? "audio-capture" : "not-allowed"] + "<br>Or type a command:", 0, true); return; }
      rec = new SR(); rec.lang = "en-US"; rec.interimResults = true; rec.maxAlternatives = 3;
      let heard = "";
      rec.onstart = () => { listening = true; b.setAttribute("aria-pressed", "true"); b.textContent = "🎙 Listening…"; sfx("start", 0.5); say("🎙 Listening… " + hints, 0); };
      rec.onresult = (e) => {
        heard = [...e.results].map(r => r[0].transcript).join(" ").trim();
        toast.innerHTML = `🎙 Hearing: <b>“${esc(heard)}”</b>`;
        if (e.results[e.results.length - 1].isFinal) { rec.stop(); run(heard.toLowerCase()); }
      };
      rec.onerror = (e) => { if (e.error !== "aborted") say((VOICE_HELP[e.error] || "🎙 Voice stopped (" + esc(e.error) + "). Try again.") + (e.error === "no-speech" ? "" : "<br>Or type a command:"), e.error === "no-speech" ? 5000 : 0, e.error !== "no-speech"); };
      rec.onend = () => { listening = false; b.setAttribute("aria-pressed", "false"); b.textContent = "🎙 Voice"; };
      try { rec.start(); } catch { say(VOICE_HELP["service-not-allowed"], 0, true); }
    };
    function run(c) {
      c = c.replace(/[.!?]+$/, "");
      say(`You said: “${esc(c)}”`);
      let m;
      if (/\b(play|start|resume)\b.*\b(music|song|songs)\b|^play$|^music$/.test(c)) { play(); $("#m-panel").classList.add("open"); }
      else if (/\b(pause|stop)\b/.test(c)) pause();
      else if (/\bnext\b|\bskip\b/.test(c)) next();
      else if (/\b(previous|go back a song|last song)\b/.test(c)) prev();
      else if (/\b(louder|volume up|turn it up)\b/.test(c)) setVol(st.vol + 0.15);
      else if (/\b(quieter|softer|volume down|turn it down)\b/.test(c)) setVol(st.vol - 0.15);
      else if (/\bmute\b/.test(c)) { st.sfx = false; store.set("sfx-on", false); $("#m-sfx").checked = false; setVol(0); }
      else if (/\bdark (mode|theme)\b/.test(c)) { if (document.documentElement.dataset.theme !== "dark") $("#btn-theme")?.click(); }
      else if (/\blight (mode|theme)\b/.test(c)) { if (document.documentElement.dataset.theme === "dark") $("#btn-theme")?.click(); }
      else if (/\b(bigger|larger) text\b|zoom in/.test(c)) $("#btn-text-up").click();
      else if (/\bsmaller text\b|zoom out/.test(c)) $("#btn-text-down").click();
      else if ((m = c.match(/^(?:search|find|look up|search for)\s+(?:for\s+)?(.+)/))) location.href = "resources.html?q=" + encodeURIComponent(m[1]);
      else if ((m = c.match(/^(?:ask|hey guide|question)\s+(.+)/))) { if (!$("#ai-panel").classList.contains("open")) $("#ai-fab").click(); const i = $("#ai-in"); i.value = m[1]; $("#ai-form").requestSubmit(); }
      else if ((m = c.match(/\b(?:go to|open|show)\s+(?:the\s+)?(\w+)/)) && PAGES[m[1]]) location.href = PAGES[m[1]] + ".html";
      else if (/\b(emergency|crisis)\b/.test(c)) location.href = "help.html";
      else say(`Not sure about “${esc(c)}”. ` + hints, 7000);
    }
  }

  /* ---------- Media keys / lock screen ---------- */
  function mediaSession() {
    if (!("mediaSession" in navigator)) return;
    [["play", play], ["pause", pause], ["nexttrack", next], ["previoustrack", prev]].forEach(([a, f]) => { try { navigator.mediaSession.setActionHandler(a, f); } catch { } });
  }

  document.addEventListener("DOMContentLoaded", async () => {
    // Only list tracks that exist (optional ones are added when their files are present)
    tracks = (await Promise.all(TRACKS.map(t => t.optional ? fetch(base + "music/" + t.file, { method: "HEAD" }).then(r => r.ok ? t : null).catch(() => null) : t))).filter(Boolean);
    ui(); wireSfx(); voiceControl(); mediaSession(); setVol(st.vol);
    load(Math.min(st.i, tracks.length - 1), store.get("m-time", 0));
    // Resume music only if it was playing and no other tab is already playing it
    bc?.postMessage({ type: "who", from: me });
    await new Promise(r => setTimeout(r, 250));
    if (store.get("m-playing", false) && !otherTabPlaying) {
      audio.play().catch(() => {
        const resume = () => { removeEventListener("pointerdown", resume, true); if (!otherTabPlaying) play(); };
        addEventListener("pointerdown", resume, true);
      });
    }
  });
})();
