/* #arcade: a full-screen 3D arcade you walk into. Loaded only when the #arcade route opens and
   3D is allowed. It is its own place, not a widget on the page:
   - you arrive outside at night, in front of a neon "IDO'S ARCADE" shopfront
   - "Insert coin" (or a click on the door): the doors slide open and you walk in at eye height
   - inside, one cabinet per project stands on an arc; a spotlight follows the one you are at
   - drag to look around, click another cabinet to walk to it, click the lit one to open it
   - optional chiptune sound effects (off by default), made with oscillators: no audio files
   The page script owns the accessible controls (prev/next/open buttons, the live label, "Insert
   coin", "Skip to projects"); this module draws the place, moves the camera, positions the two
   floating labels the page hands it, and reports what happened. Rendered through the site's one
   shared renderer. Everything is built from three.js primitives with canvas-drawn pixel textures. */
import {
  Scene, PerspectiveCamera, HemisphereLight, DirectionalLight, SpotLight, PointLight, Mesh, Group, Fog, Color,
  PlaneGeometry, BoxGeometry, MeshLambertMaterial, MeshBasicMaterial, CanvasTexture, NearestFilter, SRGBColorSpace,
  RepeatWrapping, Vector2, Vector3, Raycaster
} from '../../vendor/three.custom.js';
import { cabinet, C, normalize, pxText, textWidth, PROJECT_MODELS } from './models.js';

const NIGHT = '#15112b';
const EYE = 1.62;

function pixTex(w, h, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false; draw(g, w, h);
  const t = new CanvasTexture(c); t.magFilter = t.minFilter = NearestFilter; t.generateMipmaps = false; t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(rx, ry); return t;
}
// a pixel-font sign: text centred on a dark plate with a neon border
function sign(text, fg, border, pad = 4) {
  const w = textWidth(text) + pad * 2 + 4, h = 7 + pad * 2 + 4;
  return pixTex(w, h, (g) => {
    g.fillStyle = NIGHT; g.fillRect(0, 0, w, h);
    g.fillStyle = border; g.fillRect(0, 0, w, 1); g.fillRect(0, h - 1, w, 1); g.fillRect(0, 0, 1, h); g.fillRect(w - 1, 0, 1, h);
    pxText(g, text, pad + 2, pad + 2, fg);
  });
}
const plane = (w, h, map, basic = true) => new Mesh(new PlaneGeometry(w, h), basic ? new MeshBasicMaterial({ map, transparent: false }) : new MeshLambertMaterial({ map }));
const box = (w, h, d, mat) => new Mesh(new BoxGeometry(w, h, d), mat);
const put = (o, x, y, z) => { o.position.set(x, y, z); return o; };
// split a title into screen lines of at most 13 characters
function lines(title) {
  const out = []; let cur = '';
  for (const w of title.toUpperCase().split(' ')) { if ((cur + ' ' + w).trim().length > 13) { out.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); }
  if (cur) out.push(cur); return out.slice(0, 2);
}

/* ---------- cabinet screens: a real screenshot of each game, so you can tell them apart ---------- */
// shot: { src, fx, fy, zoom } (fx/fy = the point of the image to keep in the middle of the crop), or null
// for a screen drawn in code. Draws into a 320x206 canvas (the screen's shape) with scanlines and a
// blinking PRESS START strip.
function shotScreen(shot, accent, title) {
  const w = 320, h = 206, c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'), t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace;
  let img = null;
  const draw = (blink) => {
    g.fillStyle = NIGHT; g.fillRect(0, 0, w, h);
    if (img) {
      const k = Math.max(w / img.naturalWidth, (h - 24) / img.naturalHeight) * (shot.zoom || 1), iw = img.naturalWidth * k, ih = img.naturalHeight * k;
      const x = Math.min(0, Math.max(w - iw, w / 2 - iw * shot.fx)), y = Math.min(0, Math.max(h - 24 - ih, (h - 24) / 2 - ih * shot.fy));
      g.drawImage(img, x, y, iw, ih);
    } else if (!shot) {
      // Game Doctor has no screenshot: a pixel "player data" screen (shapes only, no numbers)
      g.imageSmoothingEnabled = false; g.fillStyle = '#1d2a3a'; g.fillRect(0, 0, w, h - 24);
      pxText(g, title.toUpperCase(), 16, 14, C.lime, 2);
      [0.95, 0.78, 0.6, 0.47, 0.38].forEach((f, i) => { g.fillStyle = [C.sky, C.sky, C.pink, C.pink, C.yellow][i]; g.fillRect(16, 44 + i * 24, Math.round((w - 120) * f), 14); });
      g.strokeStyle = C.lime; g.lineWidth = 3; g.beginPath();
      [[w - 92, 120], [w - 74, 120], [w - 66, 98], [w - 56, 146], [w - 46, 112], [w - 38, 120], [w - 18, 120]].forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
    }
    g.fillStyle = 'rgba(0,0,0,.14)'; for (let y = 0; y < h; y += 3) g.fillRect(0, y, w, 1);
    g.fillStyle = NIGHT; g.fillRect(0, h - 24, w, 24); g.fillStyle = accent; g.fillRect(0, h - 25, w, 2);
    g.imageSmoothingEnabled = false;
    if (blink) pxText(g, 'PRESS START', Math.round((w - textWidth('PRESS START', 2)) / 2), h - 19, C.yellow, 2);
    t.needsUpdate = true;
  };
  draw(true);
  if (shot) { const im = new Image(); im.decoding = 'async'; im.onload = () => { img = im; draw(true); }; im.src = shot.src; }
  let b = true;
  return { tex: t, tick: (time) => { const nb = Math.floor(time * 1.6) % 2 === 0; if (nb !== b) { b = nb; draw(b); } } };
}

/* ---------- chiptune sound effects (off unless the visitor turns them on) ---------- */
function makeSfx() {
  let ctx = null, on = false;
  const tone = (f0, f1, dur, type = 'square', vol = 0.05, at = 0) => {
    if (!on) return;
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
  };
  return {
    set(v) { on = v; if (v) { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); ctx.resume && ctx.resume(); } },
    coin() { tone(988, 988, 0.08); tone(1319, 1319, 0.35, 'square', 0.05, 0.08); },
    door() { tone(180, 90, 0.6, 'triangle', 0.08); },
    step() { tone(140, 70, 0.06, 'triangle', 0.05); },
    move() { tone(523, 784, 0.12, 'square', 0.035); },
    start() { [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.12, 'square', 0.045, i * 0.09)); }
  };
}

/* projects: [{ id, title, color, shot: { src, fx, fy } | null }]
   ui: { door: element shown over the door while outside, start: element shown over the current
         cabinet, onPick(i, open), onState('outside'|'walking'|'inside'), onArrive(i) } */
export function createArcade(stage, canvas, projects, ui) {
  const scene = new Scene();
  scene.background = new Color(NIGHT);
  scene.fog = new Fog(NIGHT, 16, 40);
  const camera = new PerspectiveCamera(48, 1, 0.1, 90);
  const sfx = makeSfx();

  /* ----- lights ----- */
  const hemi = new HemisphereLight(0xb9a8ff, 0x15112b, 0.75); scene.add(hemi);
  const sun = new DirectionalLight(0xffe6f2, 0.45); sun.position.set(3, 12, 4); scene.add(sun, sun.target);
  // only the spotlight casts shadows: one shadow map keeps the full-screen view smooth
  const spot = new SpotLight(0xfff1d8, 260, 16, 0.38, 0.5, 1); spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024);
  scene.add(spot, spot.target);
  const fillA = new PointLight(0xff8fc7, 16, 16, 1.2); fillA.position.set(-6, 4, 0);
  const fillB = new PointLight(0x62c8ff, 16, 16, 1.2); fillB.position.set(6, 4, 0);
  const neonGlow = new PointLight(0xff8fc7, 22, 12, 1.3); neonGlow.position.set(0, 3.6, 6.4);
  const lamp = new PointLight(0xffd9a0, 14, 10, 1.4); lamp.position.set(-6.8, 3.9, 6.6);
  scene.add(fillA, fillB, neonGlow, lamp);

  /* ----- the room: x -8.5..8.5, z -7..5, 5.2 high; the shopfront is its front wall ----- */
  const RX = 8.5, ZB = -7, ZF = 5, RH = 5.2, DW = 1.1, DH = 2.8;
  const carpet = pixTex(8, 8, (g) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#2b1a5e' : '#3a2678'; g.fillRect(x, y, 1, 1); } g.fillStyle = C.pink; g.fillRect(1, 1, 1, 1); g.fillStyle = C.lime; g.fillRect(5, 4, 1, 1); g.fillStyle = C.sky; g.fillRect(3, 6, 1, 1); }, 17, 12);
  const floor = plane(2 * RX, ZF - ZB, carpet, false); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, (ZF + ZB) / 2); floor.receiveShadow = true; scene.add(floor);
  // inside walls: deep violet with a lime dado line and pixel stars
  const wallT = (rx) => pixTex(32, 32, (g, w, h) => { g.fillStyle = '#211845'; g.fillRect(0, 0, w, h); g.fillStyle = '#271c52'; for (let x = 0; x < w; x += 8) g.fillRect(x, 0, 1, 22); g.fillStyle = '#2b1f5a'; g.fillRect(0, 24, w, 8); g.fillStyle = C.lime; g.fillRect(0, 23, w, 1); }, rx, 1);
  const wallMat = (rx) => new MeshLambertMaterial({ map: wallT(rx) });
  const back = plane(2 * RX, RH, wallT(6), false); back.position.set(0, RH / 2, ZB); back.receiveShadow = true; scene.add(back);
  for (const sx of [-1, 1]) {
    const s = plane(ZF - ZB, RH, wallT(4), false); s.rotation.y = -sx * Math.PI / 2; s.position.set(sx * RX, RH / 2, (ZF + ZB) / 2); scene.add(s);
  }
  const ceil = plane(2 * RX, ZF - ZB, pixTex(8, 8, (g) => { g.fillStyle = '#120e26'; g.fillRect(0, 0, 8, 8); g.fillStyle = '#fff3da'; g.fillRect(3, 3, 2, 2); }, 8, 6));
  ceil.rotation.x = Math.PI / 2; ceil.position.set(0, RH, (ZF + ZB) / 2); scene.add(ceil);
  // neon strips along the top of the walls
  const neon = (c) => new MeshBasicMaterial({ color: c });
  scene.add(put(box(2 * RX, 0.08, 0.08, neon(C.lime)), 0, RH - 0.5, ZB + 0.05));
  scene.add(put(box(0.08, 0.08, ZF - ZB, neon(C.pink)), -RX + 0.05, RH - 0.5, (ZF + ZB) / 2));
  scene.add(put(box(0.08, 0.08, ZF - ZB, neon(C.sky)), RX - 0.05, RH - 0.5, (ZF + ZB) / 2));
  // the back-wall banner
  const banner = plane(7.2, 1.05, sign('SELECT YOUR GAME', C.cream, C.pink)); banner.position.set(0, 3.85, ZB + 0.02); scene.add(banner);

  // the shopfront: brick outside, room wall inside, a doorway in the middle
  const brick = (rx, ry) => pixTex(16, 8, (g) => { g.fillStyle = '#3b2a72'; g.fillRect(0, 0, 16, 8); g.fillStyle = '#2a1d55'; for (let y = 0; y < 8; y += 4) { g.fillRect(0, y, 16, 1); const o = (y / 4) % 2 ? 4 : 0; g.fillRect(o, y, 1, 4); g.fillRect(o + 8, y, 1, 4); } }, rx, ry);
  const T = 0.4, FWID = 24;
  const front = (x0, x1, y0, y1) => {
    const w = x1 - x0, h = y1 - y0;
    const mats = [wallMat(1), wallMat(1), wallMat(1), wallMat(1), new MeshLambertMaterial({ map: brick(Math.max(1, w / 1.6), Math.max(1, h / 0.8)) }), wallMat(Math.max(1, w / 4))];
    const b = box(w, h, T, mats); b.position.set((x0 + x1) / 2, (y0 + y1) / 2, ZF + T / 2); b.receiveShadow = true; scene.add(b); return b;
  };
  const FH = 5.6;
  front(-FWID, -DW, 0, FH); front(DW, FWID, 0, FH); front(-DW, DW, DH, FH);
  scene.add(put(box(2 * FWID, 0.1, 0.1, neon(C.pink)), 0, FH - 0.05, ZF + T + 0.06)); // roof-line neon
  const signM = plane(6.4, 1.15, sign("IDO'S ARCADE", C.pink, C.lime)); signM.position.set(0, 3.75, ZF + T + 0.02); scene.add(signM);
  const open247 = plane(2.2, 0.5, sign('OPEN 24/7', C.lime, C.sky, 2)); open247.position.set(3.3, 2.55, ZF + T + 0.02); scene.add(open247);
  // shop windows: glowing glimpses of the cabinets inside
  const winT = pixTex(40, 18, (g, w, h) => {
    g.fillStyle = '#2b1f5a'; g.fillRect(0, 0, w, h);
    [C.yellow, C.pink, C.lime, C.sky].forEach((c, i) => { const x = 3 + i * 9; g.fillStyle = c; g.fillRect(x, 5, 6, 13); g.fillStyle = NIGHT; g.fillRect(x + 1, 7, 4, 3); g.fillStyle = '#62c8ff'; g.fillRect(x + 2, 8, 2, 1); });
    g.fillStyle = C.cream; g.fillRect(0, 0, w, 1); g.fillRect(0, h - 1, w, 1); g.fillRect(0, 0, 1, h); g.fillRect(w - 1, 0, 1, h);
  });
  for (const sx of [-1, 1]) { const wdw = plane(4.2, 1.9, winT); wdw.position.set(sx * 4.6, 1.45, ZF + T + 0.015); scene.add(wdw); }
  // sliding glass doors
  const glass = new MeshLambertMaterial({ map: pixTex(12, 28, (g, w, h) => { g.fillStyle = '#3a6f9c'; g.fillRect(0, 0, w, h); g.fillStyle = '#62c8ff'; g.fillRect(2, 2, 1, 10); g.fillRect(4, 2, 1, 5); g.fillStyle = C.ink; g.fillRect(0, 0, w, 1); g.fillRect(0, h - 1, w, 1); g.fillRect(0, 0, 1, h); g.fillRect(w - 1, 0, 1, h); }), transparent: true, opacity: 0.85 });
  const doors = [-1, 1].map((sx) => { const d = box(DW, DH, 0.08, glass); d.position.set(sx * DW / 2, DH / 2, ZF + T / 2); scene.add(d); return d; });
  const doorHit = box(2 * DW, DH, 0.5, new MeshBasicMaterial({ visible: false })); doorHit.position.set(0, DH / 2, ZF + T / 2); scene.add(doorHit);
  // the street: a pavement, a kerb, the road, a lamp post and a starry sky
  const pave = plane(2 * FWID, 9, pixTex(8, 8, (g) => { g.fillStyle = '#4a4466'; g.fillRect(0, 0, 8, 8); g.fillStyle = '#3d3858'; g.fillRect(0, 0, 8, 1); g.fillRect(0, 0, 1, 8); }, 24, 4.5), false);
  pave.rotation.x = -Math.PI / 2; pave.position.set(0, 0.004, ZF + T + 4.5); pave.receiveShadow = true; scene.add(pave);
  const road = plane(2 * FWID * 2, 30, pixTex(16, 8, (g) => { g.fillStyle = '#1d1838'; g.fillRect(0, 0, 16, 8); g.fillStyle = C.yellow; g.fillRect(2, 4, 6, 1); }, 6, 3), false);
  road.rotation.x = -Math.PI / 2; road.position.set(0, -0.02, ZF + T + 9 + 15); scene.add(road);
  const post = new Group();
  post.add(put(box(0.14, 4.3, 0.14, new MeshLambertMaterial({ color: '#2a2348' })), 0, 2.15, 0));
  post.add(put(box(0.9, 0.12, 0.14, new MeshLambertMaterial({ color: '#2a2348' })), 0.38, 4.28, 0));
  post.add(put(box(0.4, 0.12, 0.3, new MeshBasicMaterial({ color: '#ffe3a8' })), 0.7, 4.18, 0));
  post.position.set(-7.4, 0, 6.4); post.rotation.y = 0; post.children.forEach(c => c.castShadow = true); scene.add(post);
  const post2 = post.clone(); post2.rotation.y = Math.PI; post2.position.set(7.4, 0, 6.4); scene.add(post2);
  const lamp2 = lamp.clone(); lamp2.position.set(6.8, 3.9, 6.6); scene.add(lamp2);
  const sky = plane(140, 40, pixTex(560, 160, (g, w, h) => { g.fillStyle = NIGHT; g.fillRect(0, 0, w, h); for (let i = 0; i < 160; i++) { g.fillStyle = [C.cream, C.sky, C.pink][i % 3]; g.fillRect((i * 337) % w, (i * 113 + (i >> 2)) % h, 1, 1); } }));
  sky.material.fog = false; sky.position.set(0, 20, -30); scene.add(sky);
  const skyB = sky.clone(); skyB.rotation.y = Math.PI; skyB.position.set(0, 18, 60); scene.add(skyB);

  /* ----- the cabinets, on an arc facing the middle of the room ----- */
  const R = 8, spread = 1.5, cabs = [];
  projects.forEach((p, i) => {
    const a = -spread / 2 + spread * (i / Math.max(1, projects.length - 1));
    const cab = normalize(cabinet({ marquee: p.title.toUpperCase(), lines: lines(p.title), side: p.color, door: C.red, top: C.yellow }), 2.1);
    const holder = new Group(); holder.add(cab);
    holder.position.set(Math.sin(a) * R, 0, -Math.cos(a) * R + R - 4);
    holder.lookAt(0, 0, R - 4 + 4);
    // the screen shows the game itself, and the project's own model stands on top as a topper
    const scr = shotScreen(p.shot, p.color, p.title), inner = cab.children[0];
    inner.userData.scr.material.map = scr.tex; inner.userData.scr.material.needsUpdate = true;
    const topper = PROJECT_MODELS[p.id] ? normalize(PROJECT_MODELS[p.id](), 0.66) : null;
    if (topper) { topper.position.set(0, 2.14, 0); topper.rotation.y = 0.5; holder.add(topper); }
    holder.userData.topper = topper;
    holder.userData.index = i; holder.userData.tick = (t) => { scr.tick(t); topper && topper.userData.tick && topper.userData.tick(t); };
    scene.add(holder); cabs.push(holder);
  });

  /* ----- camera: a position, a point to look at, plus the visitor's own look offset ----- */
  let aspect = 16 / 9;
  const pose = (i) => {
    const h = cabs[i], dir = new Vector3(0, 0, 1).applyQuaternion(h.quaternion);
    // portrait screens step back so the whole cabinet fits; the HUD card sits at the bottom, so
    // the camera aims a little low and the cabinet sits higher on the screen
    const dist = aspect < 1 ? Math.min(7.6, 4.2 / Math.max(0.55, aspect)) : 5.0;
    return { pos: h.position.clone().add(dir.clone().multiplyScalar(dist)).setY(EYE), look: h.position.clone().add(new Vector3(0, aspect < 1 ? 0.75 : 1.35, 0)) };
  };
  const OUT = () => ({ pos: new Vector3(0, EYE, aspect < 1 ? 17.5 : 15.2), look: new Vector3(0, aspect < 1 ? 2.2 : 2.45, ZF) });
  const cam = { pos: new Vector3(), look: new Vector3() };
  const lk = { yaw: 0, pitch: 0, yawGoal: 0, pitchGoal: 0, hx: 0, hy: 0 };
  let state = 'outside', cur = 0, move = null, doorT = 0, doorGoal = 0, time = 0;
  Object.assign(cam, OUT());

  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const bez = (a, b, c, t, out) => { const u = 1 - t; return out.set(0, 0, 0).addScaledVector(a, u * u).addScaledVector(b, 2 * u * t).addScaledVector(c, t * t); };
  // walk to a pose along a curve through `via` (look target eases through `viaLook`)
  function travel(to, { via, viaLook, dur = 0.8, delay = 0, walk = false, done } = {}) {
    const p0 = cam.pos.clone(), l0 = cam.look.clone();
    const p1 = via || p0.clone().lerp(to.pos, 0.5), l1 = viaLook || l0.clone().lerp(to.look, 0.5);
    move = { p0, p1, p2: to.pos, l0, l1, l2: to.look, t0: time + delay, dur, walk, done, step: -1 };
    lk.yawGoal = lk.pitchGoal = 0;
  }
  function stopPose(i, d) {
    const a = cam.pos, b = pose(i);
    const mid = a.clone().lerp(b.pos, 0.5); mid.z += a.distanceTo(b.pos) * 0.35;
    travel(b, { via: mid, dur: d });
  }
  function setState(s) { state = s; ui.onState && ui.onState(s); }

  function enter(then) {
    if (state !== 'outside') return;
    if (then != null) cur = then;
    setState('walking'); sfx.coin(); setTimeout(() => sfx.door(), 260);
    doorGoal = 1;
    const to = pose(cur);
    travel(to, { via: new Vector3(0, EYE, ZF - 0.6), viaLook: new Vector3(0, 1.7, ZF - 6), dur: 2.3, delay: 0.55, walk: true,
      done: () => { setState('inside'); ui.onArrive && ui.onArrive(cur); sfx.start(); } });
  }

  /* ----- labels the page hands us, pinned to points in the room ----- */
  const v3 = new Vector3();
  function pin(el, p, show) {
    if (!el) return;
    if (!show) { el.classList.remove('is-pinned'); return; }
    v3.copy(p).project(camera);
    if (v3.z > 1 || Math.abs(v3.x) > 1.1 || Math.abs(v3.y) > 1.1) { el.classList.remove('is-pinned'); return; }
    el.classList.add('is-pinned');
    el.style.left = ((v3.x + 1) / 2 * 100).toFixed(2) + '%'; el.style.top = ((1 - v3.y) / 2 * 100).toFixed(2) + '%';
  }
  const doorPin = new Vector3(0, 1.45, ZF + T + 0.1), cabPin = new Vector3();

  /* ----- frame ----- */
  const dir = new Vector3(), tmp = new Vector3(), eye = new Vector3();
  function update(t, dt) {
    time = t;
    const r = canvas.getBoundingClientRect(), a = r.width / Math.max(1, r.height);
    if (Math.abs(a - aspect) > 0.01) { aspect = a; if (!move) Object.assign(cam, state === 'outside' ? OUT() : pose(cur)); }
    let bob = 0;
    if (move && t >= move.t0) {
      const p = Math.min(1, (t - move.t0) / move.dur), e = ease(p);
      bez(move.p0, move.p1, move.p2, e, cam.pos); bez(move.l0, move.l1, move.l2, e, cam.look);
      if (move.walk && p < 1) {
        const steps = Math.floor((t - move.t0) * 3.2);
        bob = Math.abs(Math.sin((t - move.t0) * 3.2 * Math.PI)) * 0.05 * Math.sin(p * Math.PI);
        if (steps !== move.step) { move.step = steps; if (p < 0.9) sfx.step(); }
      }
      if (p >= 1) { const d = move.done; move = null; d && d(); }
    }
    doorT += (doorGoal - doorT) * Math.min(1, dt * 3);
    doors[0].position.x = -DW / 2 - doorT * DW * 0.95; doors[1].position.x = DW / 2 + doorT * DW * 0.95;
    // look: drag offset plus a small turn toward the pointer
    const k = Math.min(1, dt * 10);
    lk.yaw += (lk.yawGoal + lk.hx * 0.06 - lk.yaw) * k; lk.pitch += (lk.pitchGoal - lk.hy * 0.04 - lk.pitch) * k;
    dir.subVectors(cam.look, cam.pos);
    const len = dir.length(), yaw = Math.atan2(dir.x, dir.z) + lk.yaw, pitch = Math.max(-1.1, Math.min(1.1, Math.asin(dir.y / len) + lk.pitch));
    dir.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(len);
    eye.copy(cam.pos); eye.y += bob;
    camera.position.copy(eye); camera.lookAt(tmp.copy(eye).add(dir)); camera.updateMatrixWorld();
    // the spotlight sits over the cabinet we are at (or heading to)
    const target = cabs[cur].position;
    spot.target.position.lerp(tmp.set(target.x, 1.0, target.z), Math.min(1, dt * 5));
    spot.position.set(spot.target.position.x, 7.5, spot.target.position.z + 2.5);
    neonGlow.intensity = 22 + Math.sin(t * 9) * (Math.sin(t * 0.7) > 0.93 ? 10 : 0); // the odd neon flicker
    cabs.forEach((c, i) => {
      c.userData.tick(t + i * 0.37);
      const on = i === cur && state === 'inside';
      c.children[0].position.y = on ? Math.sin(t * 2) * 0.04 + 0.05 : 0;
      const tp = c.userData.topper; if (tp) { tp.rotation.y += dt * (on ? 1.4 : 0.35); tp.position.y = 2.14 + (on ? 0.12 + Math.sin(t * 2.4) * 0.06 : 0); }
    });
    camera.aspect = aspect; camera.updateProjectionMatrix();
    pin(ui.door, doorPin, state === 'outside' && !move);
    cabs[cur].localToWorld(cabPin.set(0, 3.0, 0.3));
    pin(ui.start, cabPin, state === 'inside' && !move);
    return true;
  }

  const view = stage.addView({
    canvas, kind: 'custom', maxDpr: 1.25,
    onReady: () => { canvas.parentElement.classList.add('is-3d'); setState(state); },
    onFail: () => canvas.parentElement.classList.remove('is-3d'),
    custom: { scene, camera, update, theme() {} } // always night in here, whatever the page theme
  });

  /* ----- input: drag to look, click to walk or open ----- */
  const ray = new Raycaster(), ndc = new Vector2();
  function pick(e) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(state === 'outside' ? [doorHit] : cabs, true)[0];
    if (!hit) return null;
    if (hit.object === doorHit) return 'door';
    let o = hit.object; while (o && o.userData.index === undefined) o = o.parent;
    return o ? o.userData.index : null;
  }
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, yaw: lk.yawGoal, pitch: lk.pitchGoal, moved: false }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    if (e.pointerType === 'mouse') { lk.hx = -(((e.clientX - r.left) / r.width) * 2 - 1); lk.hy = ((e.clientY - r.top) / r.height) * 2 - 1; }
    if (drag) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 6) { drag.moved = true; canvas.classList.add('is-drag'); }
      const lim = state === 'outside' ? 0.35 : 1.3;
      lk.yawGoal = Math.max(-lim, Math.min(lim, drag.yaw + dx * 0.006));
      lk.pitchGoal = Math.max(-0.35, Math.min(0.35, drag.pitch + dy * 0.004));
    } else if (!move) {
      const p = pick(e); canvas.style.cursor = p === null ? 'grab' : 'pointer';
    }
  });
  const end = () => { drag = null; canvas.classList.remove('is-drag'); };
  canvas.addEventListener('pointerup', (e) => {
    const was = drag; end();
    if (!was || was.moved || move) return;
    const p = pick(e);
    if (p === 'door') { enter(); return; }
    if (p === null || state !== 'inside') return;
    ui.onPick(p, p === cur);
  });
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('pointerleave', () => { lk.hx = lk.hy = 0; });

  return {
    get state() { return state; },
    enter() { enter(); },
    go(i) {
      i = (i + cabs.length) % cabs.length;
      if (state === 'outside') { enter(i); return; }
      if (state === 'walking') { cur = i; const q = pose(i); if (move) { move.p2 = q.pos; move.l2 = q.look; } return; }
      if (i === cur && !move) return;
      cur = i; sfx.move(); stopPose(i, 0.8);
      move.done = () => ui.onArrive && ui.onArrive(cur);
    },
    sound(on) { sfx.set(on); },
    dispose() { view.dispose(); }
  };
}
