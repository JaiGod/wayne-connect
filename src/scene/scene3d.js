/* Wayne Connect — live 3D community tree (home page).
   Source for assets/scene3d.js (bundled with esbuild, see README).
   The oak, lantern, stone, grass blade and ivy leaf are Blender models (assets/forest/*.glb);
   the bark and leaf-sprig textures are Blender renders. Vines are grown here from curves, and
   the grass is the Blender blade instanced a few thousand times.
   Everything interactive is a real HTML button/link positioned over the 3D objects, so the
   scene works with keyboard, touch and screen readers, and the page works without it. */
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

const QUALITY = {
  high:   { dpr: 2,    grass: 26000, stoneGrass: 900, shadows: true,  leafSkip: 1, ivy: 1 },
  medium: { dpr: 1.5,  grass: 12000, stoneGrass: 500, shadows: false, leafSkip: 1, ivy: 0.7 },
  low:    { dpr: 1,    grass: 4000, stoneGrass: 220, shadows: false, leafSkip: 2, ivy: 0.4 }
};
const rand = (() => { let s = 1234567; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
const ground = (x, z) => 0.16 * Math.exp(-(x * x + z * z) / 40) + 0.05 * Math.sin(x * 0.7) * Math.cos(z * 0.6);

export async function createScene(host, opts) {
  const { categories, colors, stones, base = "assets/forest/", onLantern, onReady } = opts;
  let level = opts.quality, motion = opts.motion, lit = !!opts.lit, dark = !!opts.dark;
  const Q = QUALITY[level] || QUALITY.medium;
  const canvas = host.querySelector("canvas"), layer = host.querySelector(".scene3d-labels");

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: level !== "low", powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, Q.dpr));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = Q.shadows; renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(dark ? 0x12201a : 0xeef0dc, 26, 64);   // light haze so the far grass melts into the misty sky
  const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 120);
  const hemi = new THREE.HemisphereLight(0xfff4d6, 0x3a4a2a, 1.15); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffe2b0, 2.6); sun.position.set(-9, 14, 10); scene.add(sun);
  if (Q.shadows) {
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
    Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -6, near: 1, far: 45 });
  }

  const uniforms = { uTime: { value: 0 }, uWind: { value: motion ? 1 : 0 } };
  const withWind = (mat, code) => { mat.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, uniforms, mat.userData.u || {});
    sh.vertexShader = "uniform float uTime; uniform float uWind; uniform float uBend;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n" + code); }; return mat; };

  // ---------- load Blender assets
  const loader = new GLTFLoader(), tl = new THREE.TextureLoader();
  const [treeG, propsG, barkT, sprigT] = await Promise.all([loader.loadAsync(base + "tree.glb"), loader.loadAsync(base + "props.glb"), tl.loadAsync(base + "bark.jpg"), tl.loadAsync(base + "sprig.png")]);
  const tex = (f, repeat) => { const t = f === "bark.jpg" ? barkT : sprigT; t.colorSpace = THREE.SRGBColorSpace; if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; } t.anisotropy = 4; return t; };
  const get = (g, n) => g.scene.getObjectByName(n);

  // ---------- ground: a low grassy mound that fades out at the rim so it sits on the page
  const R = 14;
  // rings of vertices so the mound and the faded rim have something to live on
  const groundGeo = (() => { const g = new THREE.RingGeometry(0.001, R, 72, 14).rotateX(-Math.PI / 2); const p = g.attributes.position, c = new Float32Array(p.count * 4);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z); p.setY(i, ground(x, z));
      const n = 0.5 + 0.5 * Math.sin(x * 1.7 + z * 0.9) * Math.cos(z * 1.3), near = Math.min(1, r / 1.4);
      c[i * 4] = 0.10 * near + 0.11 * (1 - near) + n * 0.02; c[i * 4 + 1] = 0.19 * near + 0.09 * (1 - near) + n * 0.04; c[i * 4 + 2] = 0.05 * near + 0.05 * (1 - near); c[i * 4 + 3] = r > R * 0.7 ? Math.max(0, 1 - (r - R * 0.7) / (R * 0.28)) : 1; }
    g.setAttribute("color", new THREE.BufferAttribute(c, 4)); g.computeVertexNormals(); return g; })();
  const groundMesh = new THREE.Mesh(groundGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, transparent: true }));
  groundMesh.receiveShadow = true; scene.add(groundMesh);

  // ---------- the oak
  const tree = new THREE.Group(); scene.add(tree);
  const bark = get(treeG, "Bark"); const barkTex = tex("bark.jpg", true);
  bark.material = new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.95, color: 0xcdbfae });
  bark.castShadow = true; bark.receiveShadow = true; tree.add(bark);
  const leaves = get(treeG, "Leaves");
  const leafMat = withWind(new THREE.MeshStandardMaterial({ map: tex("sprig.png"), alphaTest: 0.45, side: THREE.DoubleSide, vertexColors: true, roughness: 0.75, color: 0xffffff }),
    "float lw = sin(uTime * 1.25 + position.x * 0.9 + position.z * 0.7); transformed.x += lw * 0.055 * uv.y * uWind; transformed.y += cos(uTime * 0.9 + position.x * 1.3) * 0.03 * uv.y * uWind;");
  leaves.material = leafMat; leaves.castShadow = Q.shadows; tree.add(leaves);
  if (Q.leafSkip > 1) leaves.geometry.setDrawRange(0, Math.floor(leaves.geometry.index.count / Q.leafSkip / 6) * 6);

  // ---------- lanterns, one per category, hanging where Blender put the L_<category> empties
  const bodyGeo = get(treeG, "LanternBody").geometry, capGeo = get(treeG, "LanternCap").geometry;
  const capMat = new THREE.MeshStandardMaterial({ color: 0x1c1a17, roughness: 0.5, metalness: 0.6 });
  const cordMat = new THREE.LineBasicMaterial({ color: 0x2a2118 });
  const lanterns = [];
  for (const c of categories) {
    const node = get(treeG, "L_" + c.id); if (!node) continue;
    const g = new THREE.Group(); const pos = node.getWorldPosition(new THREE.Vector3());
    g.position.copy(pos).add(new THREE.Vector3(0, 0.8, 0));               // pivot at the branch tip so it swings like a hanging lamp
    const col = new THREE.Color(colors[c.id] || "#ffd08a");
    const mat = new THREE.MeshStandardMaterial({ color: col.clone().lerp(new THREE.Color(0xfff3dc), 0.35), roughness: 0.85, emissive: col, emissiveIntensity: 0.12 });
    const body = new THREE.Mesh(bodyGeo, mat); body.position.y = -0.8; body.castShadow = Q.shadows;
    const cap = new THREE.Mesh(capGeo, capMat); cap.position.y = -0.8;
    const cord = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -0.58, 0)]), cordMat);
    g.add(body, cap, cord); tree.add(g);
    lanterns.push({ id: c.id, group: g, mat, body, phase: rand() * 6.28, hover: 0, picked: false, anchor: pos.clone(), el: null });
  }
  const lampLight = new THREE.PointLight(0xffc27a, 0, 16, 1.6); lampLight.position.set(0, 5.5, 2.5); scene.add(lampLight);

  // ---------- stones (the big buttons), their grass, and the vines that tie each one to the tree
  const stoneSrc = get(propsG, "Stone"), bladeGeo = get(propsG, "Blade").geometry, ivyGeo = get(propsG, "IvyLeaf").geometry;
  const stoneMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
  const grassMat = (u) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 }); m.userData.u = { uBend: u };
    return withWind(m, "vec4 ip = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0); float ph = ip.x * 0.9 + ip.z * 1.3; float hh = position.y * position.y; transformed.x += (sin(uTime * 1.8 + ph) * 0.14 * uWind + uBend * 0.55) * hh; transformed.z += cos(uTime * 1.4 + ph * 1.7) * 0.09 * uWind * hh;"); };
  const vineMat = new THREE.MeshStandardMaterial({ color: 0x4a3a22, roughness: 0.9 });
  const ivyMat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.6 });
  const pulseMat = new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0 });
  const M = new THREE.Matrix4(), Qt = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), E = new THREE.Euler(), C = new THREE.Color();
  const stoneObjs = [];
  const SCALE = 1.75;
  stones.forEach((s, i) => {
    const grp = new THREE.Group(); scene.add(grp);
    const mesh = new THREE.Mesh(stoneSrc.geometry, stoneMat); mesh.scale.setScalar(SCALE); mesh.castShadow = mesh.receiveShadow = true; grp.add(mesh);
    const uBend = { value: 0 };
    const n = Q.stoneGrass, gm = new THREE.InstancedMesh(bladeGeo, grassMat(uBend), n);
    for (let k = 0; k < n; k++) { const x = (rand() - 0.5) * 1.36 * SCALE, z = (rand() - 0.5) * 0.66 * SCALE, edge = Math.max(Math.abs(x) / (0.68 * SCALE), Math.abs(z) / (0.33 * SCALE));
      const h = (0.1 + rand() * 0.14) * (edge > 0.8 ? 1.5 : 0.8);
      E.set((rand() - 0.5) * 0.3, rand() * 6.28, (rand() - 0.5) * 0.3); Qt.setFromEuler(E); P.set(x, 0.165 * SCALE - (edge > 0.85 ? 0.03 : 0), z); S.set(0.5, h * 1.2, 0.5);
      gm.setMatrixAt(k, M.compose(P, Qt, S)); gm.setColorAt(k, C.setHSL(0.27 + rand() * 0.05, 0.5, 0.42 + rand() * 0.2)); }
    gm.castShadow = Q.shadows; grp.add(gm);
    const pulse = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), pulseMat.clone()); scene.add(pulse);
    stoneObjs.push({ ...s, grp, mesh, uBend, hover: 0, press: 0, vine: null, ivy: null, pulse, pulseT: -1, curve: null, el: null });
  });

  function layoutStones(narrow) {
    const n = stoneObjs.length;
    stoneObjs.forEach((s, i) => {
      let x, z, ry;
      if (narrow) { const col = i % 2, row = Math.floor(i / 2); x = (col ? 1 : -1) * 3.1; z = 3.9 + row * 5.3; ry = (col ? -1 : 1) * 0.1; }
      else { const t = n > 1 ? i / (n - 1) : 0.5; x = (t - 0.5) * 11.0; z = 6.4 - Math.abs(t - 0.5) * 2.2; ry = -(t - 0.5) * 0.4; }
      s.grp.position.set(x, ground(x, z) + 0.1 * SCALE, z); s.grp.rotation.y = ry;
      // vine: leaves the root flare, snakes across the grass and climbs the back of the stone
      const a = Math.atan2(z, x), pts = [new THREE.Vector3(Math.cos(a) * 0.5, 0.5, Math.sin(a) * 0.5), new THREE.Vector3(Math.cos(a) * 1.1, 0.12, Math.sin(a) * 1.1)];
      const L = Math.hypot(x, z), steps = 6;
      for (let k = 1; k <= steps; k++) { const t = 0.22 + 0.7 * k / steps, w = Math.sin(k * 2.1 + i) * 0.45 * (1 - k / steps * 0.6); const px = x * t - Math.sin(a) * w, pz = z * t + Math.cos(a) * w; pts.push(new THREE.Vector3(px, ground(px, pz) + 0.05, pz)); }
      pts.push(new THREE.Vector3(x * 0.99, s.grp.position.y + 0.02, z - 0.5), new THREE.Vector3(x, s.grp.position.y + 0.3 * SCALE * 0.6, z - 0.2), new THREE.Vector3(x + 0.35, s.grp.position.y + 0.19 * SCALE, z + 0.1));
      s.curve = new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.5);
      if (s.vine) { scene.remove(s.vine, s.ivy); s.vine.geometry.dispose(); s.ivy.dispose(); }
      s.vine = new THREE.Mesh(new THREE.TubeGeometry(s.curve, 90, 0.075, 6, false), vineMat); s.vine.castShadow = Q.shadows; scene.add(s.vine);
      const len = s.curve.getLength(), count = Math.floor(len / 0.16 * Q.ivy); s.path = s.curve.getSpacedPoints(40); s.ivy = new THREE.InstancedMesh(ivyGeo, ivyMat, count); s.ivyT = [];
      for (let k = 0; k < count; k++) { const t = (k + 0.5) / count; s.curve.getPointAt(t, P); const tan = s.curve.getTangentAt(t); const side = k % 2 ? 1 : -1;
        E.set(-0.5 + rand() * 0.5, Math.atan2(tan.x, tan.z) + side * (0.9 + rand() * 0.6), (rand() - 0.5) * 0.5); Qt.setFromEuler(E); const sc = 0.3 + rand() * 0.2; P.y += 0.08; S.set(sc, sc, sc);
        s.ivy.setMatrixAt(k, M.compose(P, Qt, S)); s.ivy.setColorAt(k, C.setHSL(0.28 + rand() * 0.06, 0.45, 0.5 + rand() * 0.25)); s.ivyT.push({ t, m: M.clone() }); }
      s.ivy.castShadow = Q.shadows; scene.add(s.ivy); s.vineIndex = s.vine.geometry.index.count;
    });
  }

  // ---------- meadow grass
  let meadow = null;
  function plantMeadow() {
    if (meadow) { scene.remove(meadow); meadow.dispose(); }
    const n = Q.grass; meadow = new THREE.InstancedMesh(bladeGeo, grassMat({ value: 0 }), n); let k = 0, guard = 0;
    while (k < n && guard++ < n * 6) { const r = Math.sqrt(rand()) * R * 0.92, a = rand() * 6.28, x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (r < 0.75 || stoneObjs.some(s => (Math.abs(x - s.grp.position.x) < 0.9 * SCALE && Math.abs(z - s.grp.position.z) < 0.55 * SCALE) || s.path.some(q => (q.x - x) * (q.x - x) + (q.z - z) * (q.z - z) < 0.2))) continue;
      const fade = r > R * 0.66 ? 1 - (r - R * 0.66) / (R * 0.26) : 1; if (rand() > fade) continue;
      const h = 0.22 + rand() * 0.3 + (rand() < 0.06 ? 0.25 : 0);
      E.set((rand() - 0.5) * 0.35, rand() * 6.28, (rand() - 0.5) * 0.35); Qt.setFromEuler(E); P.set(x, ground(x, z) - 0.01, z); S.set(0.55, h, 0.55);
      meadow.setMatrixAt(k, M.compose(P, Qt, S)); meadow.setColorAt(k, C.setHSL(0.25 + rand() * 0.07, 0.45 + rand() * 0.15, 0.3 + rand() * 0.22)); k++; }
    meadow.count = k; meadow.receiveShadow = Q.shadows; scene.add(meadow);
  }

  // ---------- HTML controls that ride on the 3D objects
  layer.innerHTML = "";
  for (const l of lanterns) { const c = categories.find(x => x.id === l.id); const b = document.createElement("button"); b.type = "button"; b.className = "s3-lantern"; b.dataset.cat = l.id; b.style.setProperty("--c", colors[l.id]);
    b.setAttribute("aria-label", `${c.label}: ${c.count} verified places`); b.innerHTML = `<span class="s3-ico" aria-hidden="true">${c.icon}</span><span class="s3-tag">${c.label}</span>`;
    b.addEventListener("click", () => pick(l.id, true)); b.addEventListener("pointerenter", () => l.over = true); b.addEventListener("pointerleave", () => l.over = false);
    b.addEventListener("focus", () => l.over = true); b.addEventListener("blur", () => l.over = false); layer.appendChild(b); l.el = b; }
  for (const s of stoneObjs) { const a = document.createElement("a"); a.className = "s3-stone"; a.href = s.href; a.innerHTML = `<span aria-hidden="true">${s.icon}</span> ${s.label}`;
    const on = () => s.over = true, off = () => s.over = false; a.addEventListener("pointerenter", on); a.addEventListener("pointerleave", off); a.addEventListener("focus", on); a.addEventListener("blur", off);
    a.addEventListener("pointerdown", () => { s.press = 1; }); a.addEventListener("click", () => { s.press = 1; s.pulseT = 0; opts.onStone?.(s); });
    layer.appendChild(a); s.el = a; }

  function pick(id, user) { lanterns.forEach(l => { l.picked = l.id === id; l.el.classList.toggle("picked", l.picked); if (l.picked) l.flash = 1; }); if (user) onLantern?.(id); needsLabels = true; }

  // ---------- camera, sizing
  const target = new THREE.Vector3(0, 3.7, 0.6); let yaw = 0, yawGoal = 0, pitchGoal = 0, pitch = 0, narrow = null, needsLabels = true, dist = 24;
  function resize() {
    const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    const isNarrow = camera.aspect < 0.95 || w < 560; host.classList.toggle("s3-compact", w < 780);
    if (isNarrow !== narrow) { narrow = isNarrow; layoutStones(narrow); plantMeadow(); if (!motion) grow = 1; }
    const halfW = narrow ? 6.4 : 7.6, halfH = narrow ? 6.0 : 5.0, t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    dist = Math.max(halfH / t, halfW / (t * camera.aspect)) + (narrow ? 0.5 : 2.5); target.set(0, narrow ? 1.5 : 3.55, narrow ? 3.6 : 1.5);
    scene.fog.near = dist + 3; scene.fog.far = dist + 42;
    camera.updateProjectionMatrix(); needsLabels = true; kick();
  }
  function placeCamera() { const y = narrow ? 21 : 7; camera.position.set(target.x + Math.sin(yaw) * dist, y + pitch * 3, target.z + Math.cos(yaw) * dist); camera.lookAt(target); }

  const v = new THREE.Vector3();
  function placeLabels() {
    const w = host.clientWidth, h = host.clientHeight;
    for (const l of lanterns) { l.body.getWorldPosition(v).project(camera); l.el.style.transform = `translate(-50%,-50%) translate(${((v.x + 1) / 2 * w).toFixed(1)}px,${((1 - v.y) / 2 * h).toFixed(1)}px)`; l.el.style.zIndex = String(1000 - Math.round(v.z * 1000) + 100); }
    for (const s of stoneObjs) { v.set(0, s.mesh.position.y + 0.17 * SCALE + 0.5, 0).applyMatrix4(s.grp.matrixWorld).project(camera); s.el.style.transform = `translate(-50%,-50%) translate(${((v.x + 1) / 2 * w).toFixed(1)}px,${((1 - v.y) / 2 * h).toFixed(1)}px)`; }
  }

  // pointer parallax + drag/swipe to look around (never required; all controls are plain buttons)
  let drag = null;
  const onMove = (e) => { const r = host.getBoundingClientRect(); if (drag) { yawGoal = THREE.MathUtils.clamp(drag.yaw - (e.clientX - drag.x) / r.width * 1.6, -0.6, 0.6); } else if (motion && e.pointerType === "mouse") { yawGoal = ((e.clientX - r.left) / r.width - 0.5) * 0.16; pitchGoal = ((e.clientY - r.top) / r.height - 0.5) * 0.08; } };
  const onDown = (e) => { if (e.target === canvas) { drag = { x: e.clientX, yaw: yawGoal }; canvas.setPointerCapture?.(e.pointerId); } };
  const onUp = () => { drag = null; };
  host.addEventListener("pointermove", onMove); canvas.addEventListener("pointerdown", onDown); window.addEventListener("pointerup", onUp);
  canvas.style.touchAction = "pan-y";

  // ---------- animation
  let grow = motion ? 0 : 1, raf = 0, running = false, visible = true, last = performance.now(), frames = 0, slow = 0, t0 = 0, disposed = false;
  const ro = new ResizeObserver(resize); ro.observe(host);
  const io = new IntersectionObserver((es) => { visible = es[0].isIntersecting; kick(); }, { threshold: 0.02 }); io.observe(host);
  const onVis = () => kick(); document.addEventListener("visibilitychange", onVis);
  function kick() { const should = visible && !document.hidden && !disposed; if (should && !running) { running = true; last = performance.now(); raf = requestAnimationFrame(frame); } else if (!should) { running = false; cancelAnimationFrame(raf); } }

  function setLit(on) { lit = on; }
  function applyLight(k) { // k: 0 day … 1 lanterns lit / night
    const night = dark ? 0.55 : 0;
    const d = Math.max(k, night);
    sun.intensity = 2.6 - 1.9 * d; hemi.intensity = 1.15 - 0.6 * d; sun.color.setHex(d > 0.5 ? 0x9fb4ff : 0xffe2b0);
    scene.fog.color.setHex(dark ? 0x12201a : 0xeef0dc).lerp(new THREE.Color(0x101a22), k * 0.6);
    lampLight.intensity = 6 * k; renderer.toneMappingExposure = 1.05 - 0.15 * d;
  }
  let litK = lit ? 1 : 0;

  function frame(now) {
    if (!running) return; raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now; t0 += dt;
    // adaptive quality: if the first seconds are slow, ask the page to step the quality down
    if (opts.auto && frames < 150) { frames++; if (dt > 0.036) slow++; if (frames === 150 && slow > 75 && level !== "low") { opts.onSlow?.(level); return; } }
    uniforms.uTime.value = motion ? t0 : 0;
    const k = 1 - Math.exp(-dt * 6);
    yaw += (yawGoal - yaw) * k; pitch += (pitchGoal - pitch) * k;
    if (Math.abs(yawGoal - yaw) > 0.0005 || Math.abs(pitchGoal - pitch) > 0.0005) needsLabels = true;
    placeCamera();
    litK += ((lit ? 1 : 0) - litK) * (motion ? 1 - Math.exp(-dt * 2.5) : 1); applyLight(litK);

    for (const l of lanterns) {
      l.hover += ((l.over || l.picked ? 1 : 0) - l.hover) * k; l.flash = Math.max(0, (l.flash || 0) - dt * 1.2);
      if (motion) { l.group.rotation.z = Math.sin(t0 * 1.1 + l.phase) * 0.06; l.group.rotation.x = Math.cos(t0 * 0.9 + l.phase) * 0.04; needsLabels = true; }
      l.mat.emissiveIntensity = 0.12 + litK * 1.1 + l.hover * 0.7 + l.flash * 1.0; l.body.scale.setScalar(1 + l.hover * 0.12);
    }
    for (const s of stoneObjs) {
      s.hover += ((s.over ? 1 : 0) - s.hover) * k; s.press = Math.max(0, s.press - dt * 3.2);
      const sq = motion ? s.press : 0;
      s.mesh.position.y = (motion ? s.hover * 0.07 : 0) - sq * 0.08; s.mesh.scale.set(SCALE * (1 + sq * 0.03), SCALE * (1 - sq * 0.14), SCALE * (1 + sq * 0.03));
      s.grp.children[1].position.y = s.mesh.position.y - sq * 0.03; s.grp.children[1].scale.y = 1 - sq * 0.35;
      if (s.press > 0 || (s.hover > 0.01 && s.hover < 0.99)) needsLabels = true;
      s.uBend.value = motion ? Math.sin(t0 * 5) * 0.25 * s.hover + sq * 0.8 : 0;
      if (s.pulseT >= 0) { s.pulseT += dt / 0.7; const t = 1 - Math.min(1, s.pulseT); s.curve.getPointAt(Math.max(0, Math.min(1, t)), s.pulse.position); s.pulse.position.y += 0.06; s.pulse.material.opacity = Math.sin(Math.min(1, s.pulseT) * Math.PI); if (s.pulseT >= 1) { s.pulseT = -1; s.pulse.material.opacity = 0; } }
      if (grow < 1) { s.vine.geometry.setDrawRange(0, Math.floor(s.vineIndex * grow / 36) * 36); s.ivyT.forEach((it, i2) => { const g2 = THREE.MathUtils.clamp((grow - it.t) * 6, 0, 1); M.copy(it.m).scale(S.setScalar(Math.max(0.001, g2))); s.ivy.setMatrixAt(i2, M); }); s.ivy.instanceMatrix.needsUpdate = true; }
    }
    if (grow < 1) { grow = Math.min(1, grow + dt / 2.2); if (grow === 1) stoneObjs.forEach(s => { s.vine.geometry.setDrawRange(0, Infinity); s.ivyT.forEach((it, i2) => s.ivy.setMatrixAt(i2, it.m)); s.ivy.instanceMatrix.needsUpdate = true; }); }
    if (needsLabels) { scene.updateMatrixWorld(); placeLabels(); needsLabels = false; }
    renderer.render(scene, camera);
    if (!motion && !lanterns.some(l => l.hover > 0.01 && l.hover < 0.99) && !stoneObjs.some(s => s.press > 0 || s.pulseT >= 0 || (s.hover > 0.01 && s.hover < 0.99)) && Math.abs((lit ? 1 : 0) - litK) < 0.01 && !drag) { running = false; }   // still scene: stop drawing until something changes
  }
  const wake = () => { if (!running) kick(); };
  layer.addEventListener("pointerover", wake); layer.addEventListener("focusin", wake); layer.addEventListener("click", wake); canvas.addEventListener("pointerdown", wake);

  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); opts.onLost?.(); });
  resize(); placeCamera(); scene.updateMatrixWorld(); placeLabels(); renderer.render(scene, camera); kick(); onReady?.();

  return {
    pick: (id) => { pick(id, false); wake(); },
    setLit: (on) => { setLit(on); wake(); },
    setMotion: (on) => { motion = on; uniforms.uWind.value = on ? 1 : 0; if (!on) { grow = 1; yawGoal = pitchGoal = 0; } wake(); },
    setDark: (on) => { dark = on; wake(); },
    dispose() { disposed = true; running = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); document.removeEventListener("visibilitychange", onVis); window.removeEventListener("pointerup", onUp); host.removeEventListener("pointermove", onMove);
      scene.traverse(o => { o.geometry?.dispose?.(); const m = o.material; (Array.isArray(m) ? m : m ? [m] : []).forEach(x => { x.map?.dispose?.(); x.dispose?.(); }); }); renderer.dispose(); layer.innerHTML = ""; }
  };
}
