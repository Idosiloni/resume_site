/* Low-poly, toy-like models built only from three.js primitives.
   Every texture is drawn at runtime on a tiny <canvas> and shown with nearest-neighbour
   filtering, so it reads as pixel art. No external models, images or fonts.
   Palette = the site's palette (index.html :root). */
import {
  Group, Mesh, BoxGeometry, CylinderGeometry, ConeGeometry, SphereGeometry, TorusGeometry,
  IcosahedronGeometry, LatheGeometry, ExtrudeGeometry, PlaneGeometry, CapsuleGeometry, TubeGeometry,
  Shape, CatmullRomCurve3, MeshLambertMaterial, MeshBasicMaterial, CanvasTexture, Vector2, Vector3,
  Box3, BackSide, DoubleSide, NearestFilter, SRGBColorSpace
} from '../../vendor/three.custom.js';

export const C = {
  ink: '#1b1633', cream: '#fff3da', card: '#fffaf0', red: '#ff5a36', lime: '#b6f23c', sky: '#62c8ff',
  vio: '#8b5cf6', pink: '#ff8fc7', yellow: '#ffd24a', teal: '#2dd4bf', green: '#4ade80', grass: '#22a85a',
  deep: '#2b1a5e', wood: '#c4743a', grey: '#c9c3d9'
};

/* ---------- pixel textures ---------- */
function tex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false; draw(g, w, h);
  const t = new CanvasTexture(c);
  t.magFilter = NearestFilter; t.minFilter = NearestFilter; t.generateMipmaps = false; t.colorSpace = SRGBColorSpace;
  t.userData.canvas = c; t.userData.draw = draw;
  return t;
}
// 5x7 bitmap font: only the glyphs the models use
const FONT = {
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01111'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  1: ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
  '!': ['00100', '00100', '00100', '00100', '00100', '00000', '00100'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
  // the rest of the alphabet, digits and a few marks, for the #arcade signs
  J: ['00111', '00010', '00010', '00010', '00010', '10010', '01100'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  0: ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  2: ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  3: ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  4: ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  5: ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  6: ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
  8: ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  9: ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  "'": ['00100', '00100', '01000', '00000', '00000', '00000', '00000'],
  '/': ['00001', '00010', '00010', '00100', '01000', '01000', '10000'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  ':': ['00000', '01100', '01100', '00000', '01100', '01100', '00000'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100']
};
export function pxText(g, str, x, y, color, s = 1) {
  g.fillStyle = color;
  [...str].forEach((ch, i) => {
    const gl = FONT[ch] || FONT[' '];
    gl.forEach((row, r) => [...row].forEach((b, k) => { if (b === '1') g.fillRect(x + (i * 6 + k) * s, y + r * s, s, s); }));
  });
}
export const textWidth = (str, s = 1) => (str.length * 6 - 1) * s;
const centerText = (g, str, w, y, color, s = 1) => pxText(g, str, Math.round((w - textWidth(str, s)) / 2), y, color, s);

/* ---------- materials + outlined meshes ---------- */
const matCache = new Map();
function mat(color, opts) {
  const key = color + JSON.stringify(opts || {});
  if (!opts && matCache.has(key)) return matCache.get(key);
  const m = new MeshLambertMaterial({ color, flatShading: true, ...(opts || {}) });
  if (!opts) matCache.set(key, m);
  return m;
}
const inkMat = new MeshBasicMaterial({ color: C.ink, side: BackSide });
// Inverted-hull outline: a slightly larger back-face copy in ink, scaled about the geometry's
// centre so the outline is about `t` thick on every side. This gives the bold, bordered look
// of the rest of the site.
function m(geo, material, t = 0.025) {
  const mesh = new Mesh(geo, typeof material === 'string' ? mat(material) : material);
  mesh.castShadow = true;
  if (t > 0) {
    geo.computeBoundingBox();
    const b = geo.boundingBox, size = b.getSize(new Vector3()), c = b.getCenter(new Vector3());
    const s = new Vector3(1 + 2 * t / Math.max(size.x, 1e-3), 1 + 2 * t / Math.max(size.y, 1e-3), 1 + 2 * t / Math.max(size.z, 1e-3));
    const o = new Mesh(geo, inkMat);
    o.scale.copy(s); o.position.set(c.x * (1 - s.x), c.y * (1 - s.y), c.z * (1 - s.z));
    o.userData.outline = true;
    mesh.add(o);
  }
  return mesh;
}
const at = (obj, x, y, z, rx = 0, ry = 0, rz = 0) => { obj.position.set(x, y, z); obj.rotation.set(rx, ry, rz); return obj; };

/* ---------- the arcade cabinet (hero) ---------- */
// opts (all optional): marquee text, screen lines, side/door colours. Defaults = the hero cabinet.
export function cabinet(opts = {}) {
  const o = { marquee: 'IDO SILONI', lines: ['PLAYER ONE'], side: C.vio, door: C.red, top: C.yellow, ...opts };
  const g = new Group(), W = 1.1;
  // side profile, extruded into the two side panels
  const prof = new Shape();
  [[0, 0], [0.9, 0], [0.9, 0.86], [1.06, 0.95], [0.8, 1.12], [0.74, 1.12], [0.6, 1.76], [0.76, 1.8], [0.76, 2.06], [0, 2.06]]
    .forEach(([x, y], i) => i ? prof.lineTo(x, y) : prof.moveTo(x, y));
  const side = new ExtrudeGeometry(prof, { depth: 0.08, bevelEnabled: false });
  side.rotateY(-Math.PI / 2);
  const stripe = tex(16, 32, (c, w, h) => {
    c.fillStyle = o.side; c.fillRect(0, 0, w, h);
    [[C.lime, 18], [C.pink, 22], [C.sky, 26]].forEach(([col, y0]) => { c.fillStyle = col; for (let x = 0; x < w; x++) c.fillRect(x, y0 - Math.floor(x / 3), 1, 2); });
  });
  for (const sx of [-1, 1]) {
    const p = m(side, o.side, 0.02); p.position.x = sx > 0 ? W / 2 + 0.08 : -W / 2; g.add(p);
    // pixel stripe decal on the outside of each panel
    const d = new Mesh(new PlaneGeometry(0.72, 1.44), new MeshLambertMaterial({ map: stripe }));
    at(d, sx * (W / 2 + 0.081), 0.76, 0.45, 0, sx * Math.PI / 2, 0); g.add(d);
  }
  // body
  g.add(at(m(new BoxGeometry(W, 2.06, 0.6), C.deep, 0), 0, 1.03, 0.3));
  g.add(at(m(new BoxGeometry(W, 1.0, 0.9), C.deep, 0), 0, 0.5, 0.45));
  // coin door
  const door = tex(32, 28, (c, w, h) => {
    c.fillStyle = o.door; c.fillRect(0, 0, w, h);
    c.fillStyle = C.ink; c.fillRect(9, 6, 14, 14); c.fillStyle = C.yellow; c.fillRect(10, 7, 12, 12);
    c.fillStyle = C.ink; c.fillRect(13, 9, 2, 6); c.fillRect(17, 9, 2, 6);
    c.fillStyle = C.ink; for (let x = 2; x < w - 2; x += 4) c.fillRect(x, 24, 2, 2);
  });
  g.add(at(m(new BoxGeometry(W, 0.86, 0.04), new MeshLambertMaterial({ map: door, flatShading: true }), 0.015), 0, 0.43, 0.9));
  // control panel with joystick and buttons
  const cp = new Group(); at(cp, 0, 1.035, 0.93, Math.atan2(0.17, 0.26), 0, 0); g.add(cp);
  cp.add(m(new BoxGeometry(W + 0.02, 0.07, 0.32), C.ink, 0));
  const stick = new Group(); stick.position.set(-0.28, 0.04, 0); cp.add(stick);
  stick.add(at(m(new CylinderGeometry(0.018, 0.018, 0.16, 6), C.grey, 0.012), 0, 0.08, 0));
  stick.add(at(m(new SphereGeometry(0.055, 8, 6), C.red, 0.015), 0, 0.18, 0));
  [[C.lime, 0.02], [C.sky, 0.16], [C.pink, 0.3]].forEach(([col, x]) => cp.add(at(m(new CylinderGeometry(0.045, 0.045, 0.04, 8), col, 0.012), x, 0.05, 0.02)));
  // screen: tilted plane with a live pixel texture
  const screen = tex(88, 60, () => {});
  const drawScreen = (blink) => {
    const c = screen.userData.canvas.getContext('2d'), w = 88, h = 60;
    c.fillStyle = '#130f2b'; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,243,218,.5)'; [[6, 6], [78, 9], [14, 50], [70, 47], [44, 4], [30, 54], [82, 30], [4, 28]].forEach(([x, y]) => c.fillRect(x, y, 1, 1));
    // a little invader-ish sprite of our own
    const spr = ['00100100', '00111100', '01011010', '11111111', '10111101', '10100101', '00011000'];
    spr.forEach((row, r) => [...row].forEach((b, k) => { if (b === '1') { c.fillStyle = C.lime; c.fillRect(40 + k, 3 + r, 1, 1); } }));
    const L = o.lines, y0 = L.length > 1 ? 11 : 14;
    L.forEach((ln, i) => centerText(c, ln, w, y0 + i * 9, C.cream));
    const yl = y0 + L.length * 9 + 1;
    c.fillStyle = C.red; c.fillRect(14, yl, 60, 1);
    if (blink) centerText(c, 'PRESS START', w, yl + 5, C.yellow);
    c.fillStyle = 'rgba(0,0,0,.18)'; for (let y = 0; y < h; y += 2) c.fillRect(0, y, w, 1); // scanlines
    screen.needsUpdate = true;
  };
  drawScreen(true);
  const scr = new Mesh(new PlaneGeometry(W - 0.14, 0.62), new MeshBasicMaterial({ map: screen }));
  at(scr, 0, 1.44, 0.69, -Math.atan2(0.14, 0.64), 0, 0); g.add(scr);
  const bezel = m(new BoxGeometry(W - 0.04, 0.7, 0.04), C.ink, 0); at(bezel, 0, 1.44, 0.665, -Math.atan2(0.14, 0.64), 0, 0); g.add(bezel);
  // marquee
  const mw = Math.max(72, textWidth(o.marquee) + 8);
  const marq = tex(mw, 14, (c, w, h) => {
    c.fillStyle = o.top; c.fillRect(0, 0, w, h); c.fillStyle = C.ink; c.fillRect(0, 0, w, 1); c.fillRect(0, h - 1, w, 1);
    centerText(c, o.marquee, w, 4, C.ink);
  });
  g.add(at(m(new BoxGeometry(W, 0.24, 0.04), new MeshBasicMaterial({ map: marq }), 0.015), 0, 1.93, 0.76));
  g.add(at(m(new BoxGeometry(W + 0.2, 0.05, 0.82), C.ink, 0), 0, 2.085, 0.38));
  g.userData.stick = stick; g.userData.scr = scr;
  g.userData.tick = (t) => { const b = Math.floor(t * 1.6) % 2 === 0; if (b !== g.userData.b) { g.userData.b = b; drawScreen(b); } };
  return g;
}

/* ---------- one model per project ---------- */
function plinth(color, w = 1.5, d = 1.5, map) {
  return at(m(new BoxGeometry(w, 0.14, d), map ? new MeshLambertMaterial({ map, flatShading: true }) : color, 0.02), 0, 0.07, 0);
}
const checker = (a, b, n = 8) => tex(n, n, (c) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { c.fillStyle = (x + y) % 2 ? a : b; c.fillRect(x, y, 1, 1); } });

// Fight To Steal: treasure chest with coins
function chest() {
  const g = new Group();
  const planks = tex(16, 16, (c, w, h) => {
    c.fillStyle = C.wood; c.fillRect(0, 0, w, h); c.fillStyle = '#9b5a2a';
    for (let y = 3; y < h; y += 5) c.fillRect(0, y, w, 1);
    c.fillRect(5, 0, 1, 3); c.fillRect(11, 4, 1, 4); c.fillRect(3, 9, 1, 4); c.fillRect(12, 14, 1, 2);
  });
  const wood = new MeshLambertMaterial({ map: planks, flatShading: true });
  g.add(at(m(new BoxGeometry(1.2, 0.62, 0.8), wood), 0, 0.31, 0));
  const lid = new Group(); at(lid, 0, 0.62, -0.4, -0.55, 0, 0); g.add(lid);
  const lidGeo = new CylinderGeometry(0.4, 0.4, 1.2, 8, 1, false, 0, Math.PI); lidGeo.rotateZ(Math.PI / 2); lidGeo.rotateX(-Math.PI / 2);
  lid.add(at(m(lidGeo, wood), 0, 0, 0.4));
  for (const x of [-0.42, 0.42]) {
    g.add(at(m(new BoxGeometry(0.12, 0.64, 0.82), C.yellow, 0.015), x, 0.31, 0));
    const band = new CylinderGeometry(0.41, 0.41, 0.12, 8, 1, false, 0, Math.PI); band.rotateZ(Math.PI / 2); band.rotateX(-Math.PI / 2);
    lid.add(at(m(band, C.yellow, 0.015), x, 0, 0.4));
  }
  g.add(at(m(new BoxGeometry(0.2, 0.24, 0.06), C.yellow, 0.015), 0, 0.5, 0.42));
  g.add(at(m(new BoxGeometry(0.06, 0.08, 0.02), C.ink, 0), 0, 0.48, 0.455));
  // coins spilling out
  [[-0.2, 0.66, 0.05, 0.4], [0.15, 0.7, -0.05, -0.3], [0.32, 0.65, 0.12, 0.9], [0.62, 0.05, 0.55, 0], [0.78, 0.05, 0.3, 0], [0.7, 0.13, 0.42, 0.2]]
    .forEach(([x, y, z, r]) => g.add(at(m(new CylinderGeometry(0.11, 0.11, 0.04, 10), C.yellow, 0.015), x, y, z, r, 0, r * 0.5)));
  g.add(at(m(new SphereGeometry(0.1, 8, 6), C.lime, 0.015), -0.05, 0.72, 0.2)); // a gem
  return g;
}

// Lucky Ticket Tycoon: ticket machine printing a ticket
function ticketMachine() {
  const g = new Group();
  g.add(at(m(new BoxGeometry(0.9, 1.1, 0.7), C.pink), 0, 0.55, 0));
  const dome = new SphereGeometry(0.42, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2);
  g.add(at(m(dome, new MeshLambertMaterial({ color: C.sky, flatShading: true, transparent: true, opacity: 0.85 })), 0, 1.1, 0));
  [[C.yellow, -0.12, 1.2, 0.05], [C.red, 0.1, 1.17, -0.1], [C.lime, 0.02, 1.28, 0.12], [C.cream, 0.18, 1.2, 0.12]]
    .forEach(([col, x, y, z]) => g.add(at(m(new SphereGeometry(0.08, 6, 4), col, 0.012), x, y, z)));
  const sevens = tex(24, 12, (c, w, h) => { c.fillStyle = C.ink; c.fillRect(0, 0, w, h); ['7', '7', '7'].forEach((s, i) => pxText(c, s, 2 + i * 7, 3, [C.red, C.yellow, C.lime][i])); });
  g.add(at(new Mesh(new PlaneGeometry(0.66, 0.33), new MeshBasicMaterial({ map: sevens })), 0, 0.82, 0.352));
  g.add(at(m(new BoxGeometry(0.6, 0.05, 0.06), C.ink, 0), 0, 0.44, 0.36));
  const ticket = tex(32, 16, (c, w, h) => {
    c.fillStyle = C.cream; c.fillRect(0, 0, w, h); c.fillStyle = C.yellow; c.fillRect(0, 0, w, 3);
    pxText(c, 'LUCKY', 2, 5, C.ink); c.fillStyle = C.vio; for (let x = 1; x < w; x += 3) c.fillRect(x, 14, 1, 1);
  });
  g.add(at(m(new BoxGeometry(0.5, 0.02, 0.36), new MeshLambertMaterial({ map: ticket }), 0.012), 0, 0.42, 0.53, -0.35, 0, 0));
  // pull lever
  g.add(at(m(new CylinderGeometry(0.03, 0.03, 0.5, 6), C.grey, 0.012), 0.52, 0.85, 0, 0, 0, -0.2));
  g.add(at(m(new SphereGeometry(0.09, 8, 6), C.red, 0.015), 0.57, 1.1, 0));
  g.add(at(m(new BoxGeometry(0.1, 0.16, 0.16), C.ink, 0), 0.47, 0.6, 0));
  return g;
}

// +1 Spin to Fly: a winged wheel
function wingedWheel() {
  const g = new Group(), wheel = new Group(); wheel.position.y = 0.9; g.add(wheel);
  wheel.add(m(new TorusGeometry(0.55, 0.09, 6, 16), C.yellow));
  wheel.add(at(m(new CylinderGeometry(0.13, 0.13, 0.2, 8), C.red), 0, 0, 0, Math.PI / 2, 0, 0));
  for (let i = 0; i < 3; i++) wheel.add(at(m(new BoxGeometry(0.05, 0.9, 0.05), C.cream, 0.012), 0, 0, 0, 0, 0, i * Math.PI / 3));
  const feather = new Shape();
  feather.moveTo(0, 0); feather.lineTo(0.9, 0.35); feather.lineTo(0.85, 0.2); feather.lineTo(1.0, 0.12); feather.lineTo(0.88, 0.0);
  feather.lineTo(0.98, -0.12); feather.lineTo(0.8, -0.14); feather.lineTo(0.84, -0.26); feather.lineTo(0, -0.2); feather.lineTo(0, 0);
  const wingGeo = new ExtrudeGeometry(feather, { depth: 0.06, bevelEnabled: false }); wingGeo.scale(0.7, 0.8, 1);
  const wingTex = tex(16, 16, (c, w, h) => { c.fillStyle = C.card; c.fillRect(0, 0, w, h); c.fillStyle = C.sky; for (let x = 3; x < w; x += 4) c.fillRect(x, 0, 1, h); });
  const wingMat = new MeshLambertMaterial({ map: wingTex, flatShading: true });
  const r = m(wingGeo, wingMat, 0.02); at(r, 0.6, 0.95, -0.03, 0, 0, 0.12); g.add(r);
  const l = m(wingGeo, wingMat, 0.02); at(l, -0.6, 0.95, 0.03, 0, Math.PI, 0.12); g.add(l);
  const plus = tex(16, 9, (c, w, h) => { c.fillStyle = C.lime; c.fillRect(0, 0, w, h); pxText(c, '+1', 2, 1, C.ink); });
  g.add(at(m(new BoxGeometry(0.5, 0.28, 0.06), new MeshBasicMaterial({ map: plus }), 0.015), 0, 1.72, 0, 0, 0, -0.1));
  g.add(at(m(new CylinderGeometry(0.05, 0.05, 0.5, 6), C.grey, 0.012), 0, 0.25, 0));
  g.add(plinth(C.sky, 0.7, 0.5));
  g.userData.tick = (t) => { wheel.rotation.z = -t * 1.2; };
  return g;
}

// Family Cart: shopping cart with groceries
function shoppingCart() {
  const g = new Group();
  const grid = tex(16, 16, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = C.red; for (let i = 0; i < w; i += 4) { c.fillRect(i, 0, 1, h); c.fillRect(0, i, w, 1); } c.fillRect(w - 1, 0, 1, h); c.fillRect(0, h - 1, w, 1); });
  const wire = new MeshLambertMaterial({ map: grid, transparent: true, alphaTest: 0.5, side: DoubleSide });
  const basket = new Group(); basket.position.y = 0.7; g.add(basket);
  const bw = 1.1, bh = 0.5, bd = 0.7;
  [[bw, bh, 0, 0, bd / 2, 0], [bw, bh, 0, 0, -bd / 2, 0], [bd, bh, bw / 2, 0, 0, Math.PI / 2], [bd, bh, -bw / 2, 0, 0, Math.PI / 2]]
    .forEach(([w, h, x, y, z, ry]) => basket.add(at(new Mesh(new PlaneGeometry(w, h), wire), x, y, z, 0, ry, 0)));
  basket.add(at(new Mesh(new PlaneGeometry(bw, bd), wire), 0, -bh / 2, 0, -Math.PI / 2, 0, 0));
  // rim
  for (const z of [-bd / 2, bd / 2]) basket.add(at(m(new BoxGeometry(bw + 0.04, 0.04, 0.04), C.red, 0.01), 0, bh / 2, z));
  for (const x of [-bw / 2, bw / 2]) basket.add(at(m(new BoxGeometry(0.04, 0.04, bd + 0.04), C.red, 0.01), x, bh / 2, 0));
  // handle
  g.add(at(m(new CylinderGeometry(0.035, 0.035, 0.9, 6), C.lime, 0.012), -0.7, 1.08, 0, Math.PI / 2, 0, 0));
  for (const z of [-0.33, 0.33]) g.add(at(m(new BoxGeometry(0.2, 0.04, 0.04), C.red, 0.01), -0.62, 1.03, z, 0, 0, -0.5));
  // frame + wheels
  g.add(at(m(new BoxGeometry(1.0, 0.05, 0.6), C.ink, 0), 0, 0.2, 0));
  for (const x of [-0.42, 0.42]) for (const z of [-0.26, 0.26]) {
    g.add(at(m(new BoxGeometry(0.04, 0.3, 0.04), C.grey, 0.01), x, 0.33, z));
    g.add(at(m(new CylinderGeometry(0.08, 0.08, 0.05, 8), C.ink, 0), x, 0.09, z, Math.PI / 2, 0, 0));
  }
  // groceries
  basket.add(at(m(new SphereGeometry(0.15, 8, 6), C.red), -0.28, -0.05, 0.08));
  basket.add(at(m(new SphereGeometry(0.03, 4, 3), C.green, 0.01), -0.28, 0.11, 0.08));
  const milk = tex(8, 12, (c, w, h) => { c.fillStyle = C.card; c.fillRect(0, 0, w, h); c.fillStyle = C.sky; c.fillRect(0, 4, w, 4); c.fillStyle = C.ink; c.fillRect(3, 5, 2, 2); });
  basket.add(at(m(new BoxGeometry(0.2, 0.42, 0.2), new MeshLambertMaterial({ map: milk, flatShading: true })), 0.05, 0.0, -0.1));
  basket.add(at(m(new CapsuleGeometry(0.07, 0.55, 2, 6), C.yellow), 0.33, 0.08, 0.1, 0, 0, 0.9));
  basket.add(at(m(new BoxGeometry(0.22, 0.16, 0.16), C.lime), 0.3, -0.15, -0.15, 0, 0.4, 0));
  return g;
}

// Chess Coach: a king on a checkered board
function chessKing() {
  const g = new Group();
  g.add(plinth(null, 1.4, 1.4, checker('#b58863', '#f0d9b5', 4)));
  const pts = [[0, 0], [0.42, 0], [0.42, 0.1], [0.32, 0.16], [0.34, 0.22], [0.22, 0.3], [0.16, 0.8], [0.28, 0.86], [0.18, 0.92], [0.26, 1.2], [0.3, 1.28], [0, 1.3]]
    .map(([x, y]) => new Vector2(x, y));
  g.add(at(m(new LatheGeometry(pts, 8), C.card, 0.03), 0, 0.14, 0));
  g.add(at(m(new BoxGeometry(0.08, 0.34, 0.08), C.yellow, 0.015), 0, 1.58, 0));
  g.add(at(m(new BoxGeometry(0.26, 0.08, 0.08), C.yellow, 0.015), 0, 1.62, 0));
  // a captured pawn on the board
  const pawn = [[0, 0], [0.2, 0], [0.2, 0.06], [0.12, 0.12], [0.08, 0.34], [0.14, 0.38], [0, 0.4]].map(([x, y]) => new Vector2(x, y));
  g.add(at(m(new LatheGeometry(pawn, 6), C.ink, 0.02), 0.45, 0.14, 0.42));
  g.add(at(m(new SphereGeometry(0.11, 6, 4), C.ink, 0.02), 0.45, 0.62, 0.42));
  return g;
}

// Surf Pool Sim: surfboard on a wave
function surfWave() {
  const g = new Group();
  const water = tex(16, 16, (c, w, h) => { c.fillStyle = C.sky; c.fillRect(0, 0, w, h); c.fillStyle = '#9ddcff'; for (let y = 2; y < h; y += 5) for (let x = (y % 2) * 3; x < w; x += 7) c.fillRect(x, y, 3, 1); });
  g.add(plinth(null, 1.8, 1.2, water));
  // cross-section of a breaking wave (the lip curls toward -x), extruded along z
  const curl = new Shape();
  [[-0.85, 0], [0.75, 0], [0.62, 0.3], [0.45, 0.62], [0.22, 0.86], [-0.05, 0.95], [-0.3, 0.88], [-0.46, 0.7], [-0.4, 0.58], [-0.25, 0.64], [-0.1, 0.6], [0.0, 0.45], [-0.08, 0.26], [-0.4, 0.1], [-0.85, 0.04]]
    .forEach(([x, y], i) => i ? curl.lineTo(x, y) : curl.moveTo(x, y));
  const wave = new ExtrudeGeometry(curl, { depth: 0.9, bevelEnabled: false }); wave.translate(0, 0, -0.45);
  const waveMat = new MeshLambertMaterial({ map: water, flatShading: true });
  g.add(at(m(wave, waveMat, 0.02), 0.1, 0.14, 0));
  [[-0.32, 0.86, 0.3], [-0.2, 0.98, -0.1], [0.0, 1.06, 0.2], [-0.36, 0.84, -0.32]].forEach(([x, y, z], i) => g.add(at(m(new IcosahedronGeometry(0.11 - i * 0.012, 0), C.card, 0.012), x + 0.1, y, z)));
  const board = new Group(); at(board, -0.2, 0.42, 0.15, 0, 0.35, 0.45); g.add(board);
  const stripe = tex(4, 16, (c, w, h) => { c.fillStyle = C.red; c.fillRect(0, 0, w, h); c.fillStyle = C.cream; c.fillRect(1, 0, 2, h); });
  const bgeo = new SphereGeometry(0.5, 10, 6); bgeo.scale(0.32, 0.06, 1.0);
  board.add(at(m(bgeo, new MeshLambertMaterial({ map: stripe, flatShading: true }), 0.02), 0, 0, 0, 0, Math.PI / 2, 0));
  g.userData.tick = (t) => { board.position.y = 0.42 + Math.sin(t * 2) * 0.04; board.rotation.z = 0.5 + Math.sin(t * 2 + 1) * 0.05; };
  return g;
}

// Neighborhood Football: ball and goal
function ballGoal() {
  const g = new Group();
  const turf = tex(16, 16, (c, w, h) => { for (let x = 0; x < w; x += 4) { c.fillStyle = (x / 4) % 2 ? C.grass : '#1d9450'; c.fillRect(x, 0, 4, h); } c.fillStyle = C.card; c.fillRect(0, 12, w, 1); });
  g.add(plinth(null, 1.8, 1.3, turf));
  const goal = new Group(); at(goal, 0, 0.14, -0.35); g.add(goal);
  for (const x of [-0.7, 0.7]) goal.add(at(m(new CylinderGeometry(0.04, 0.04, 0.8, 6), C.card, 0.015), x, 0.4, 0));
  goal.add(at(m(new CylinderGeometry(0.04, 0.04, 1.44, 6), C.card, 0.015), 0, 0.8, 0, 0, 0, Math.PI / 2));
  const net = tex(16, 16, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = C.card; for (let i = 0; i < w; i += 3) { c.fillRect(i, 0, 1, h); c.fillRect(0, i, w, 1); } });
  const netMat = new MeshBasicMaterial({ map: net, transparent: true, alphaTest: 0.5, side: DoubleSide });
  goal.add(at(new Mesh(new PlaneGeometry(1.4, 0.8), netMat), 0, 0.4, -0.3));
  goal.add(at(new Mesh(new PlaneGeometry(1.4, 0.43), netMat), 0, 0.8, -0.15, Math.PI / 2, 0, 0));
  const ball = new Group(); at(ball, 0.25, 0.37, 0.3); g.add(ball);
  ball.add(m(new IcosahedronGeometry(0.22, 1), C.card, 0.02));
  // dark patches: small flat discs on the twelve icosahedron vertices
  const ico = new IcosahedronGeometry(0.22, 0).getAttribute('position'), seen = new Set();
  for (let i = 0; i < ico.count; i++) {
    const v = new Vector3().fromBufferAttribute(ico, i), k = v.toArray().map(n => n.toFixed(3)).join();
    if (seen.has(k)) continue; seen.add(k);
    const p = new Mesh(new CylinderGeometry(0.075, 0.075, 0.02, 5), mat(C.ink));
    p.position.copy(v.clone().multiplyScalar(1.0)); p.lookAt(v.clone().multiplyScalar(2)); p.rotateX(Math.PI / 2); ball.add(p);
  }
  g.userData.tick = (t) => { ball.rotation.y = t * 0.8; ball.rotation.x = t * 0.5; };
  return g;
}

// Game Doctor: a game cartridge with a stethoscope
function cartridgeDoc() {
  const g = new Group();
  const label = tex(24, 22, (c, w, h) => {
    c.fillStyle = C.ink; c.fillRect(0, 0, w, h); c.fillStyle = C.vio; c.fillRect(1, 1, w - 2, 9);
    pxText(c, 'DR', 7, 2, C.cream);
    c.fillStyle = C.lime; const line = [6, 6, 6, 6, 5, 2, 9, 4, 6, 6, 6, 6, 6, 6, 3, 8, 6, 6, 6, 6, 6, 6];
    line.forEach((y, x) => c.fillRect(1 + x, 11 + y, 1, 1));
  });
  const shell = new Group(); at(shell, 0, 0.82, 0, 0, 0, 0); g.add(shell);
  shell.add(m(new BoxGeometry(1.0, 1.2, 0.2), C.grey));
  shell.add(at(new Mesh(new PlaneGeometry(0.76, 0.7), new MeshBasicMaterial({ map: label })), 0, 0.12, 0.101));
  for (let i = 0; i < 5; i++) shell.add(at(m(new BoxGeometry(0.7, 0.03, 0.03), '#a59fbd', 0), 0, -0.36 - i * 0.05, 0.11)); // grip ridges
  shell.add(at(m(new BoxGeometry(0.8, 0.12, 0.16), C.ink, 0), 0, -0.64, 0));
  // stethoscope: a tube along a curve, a chest piece and ear tips
  const curve = new CatmullRomCurve3([
    new Vector3(-0.3, 1.75, 0.15), new Vector3(-0.42, 1.45, 0.2), new Vector3(-0.3, 1.2, 0.25), new Vector3(0, 1.1, 0.28),
    new Vector3(0.3, 1.2, 0.25), new Vector3(0.42, 1.45, 0.2), new Vector3(0.3, 1.75, 0.15)]);
  const st = new Group(); at(st, 0.62, -0.45, 0.05, 0, 0, -0.32); g.add(st);
  st.add(m(new TubeGeometry(curve, 24, 0.035, 5), C.sky, 0.012));
  const drop = new CatmullRomCurve3([new Vector3(0, 1.1, 0.28), new Vector3(0.1, 0.8, 0.35), new Vector3(0.45, 0.6, 0.4), new Vector3(0.62, 0.45, 0.32)]);
  st.add(m(new TubeGeometry(drop, 16, 0.035, 5), C.sky, 0.012));
  st.add(at(m(new CylinderGeometry(0.13, 0.13, 0.07, 10), C.grey, 0.015), 0.66, 0.42, 0.32, 1.2, 0, 0.4));
  for (const x of [-0.3, 0.3]) st.add(at(m(new SphereGeometry(0.05, 6, 4), C.red, 0.012), x, 1.78, 0.15));
  g.add(at(m(new BoxGeometry(0.26, 0.26, 0.06), C.red, 0.015), -0.55, 0.25, 0.2, 0, 0, 0.785));
  g.add(at(m(new BoxGeometry(0.08, 0.16, 0.07), C.card, 0), -0.55, 0.25, 0.22));
  g.add(at(m(new BoxGeometry(0.16, 0.08, 0.07), C.card, 0), -0.55, 0.25, 0.22));
  return g;
}

/* Player One: a blocky toy figure (not a likeness of anyone) */
export function playerOne() {
  const g = new Group();
  const tee = tex(16, 16, (c, w, h) => { c.fillStyle = C.red; c.fillRect(0, 0, w, h); centerText(c, 'P1', w, 5, C.cream); });
  const face = tex(8, 8, (c) => { c.fillStyle = '#f2c9a0'; c.fillRect(0, 0, 8, 8); c.fillStyle = C.ink; c.fillRect(2, 3, 1, 2); c.fillRect(5, 3, 1, 2); c.fillStyle = '#e59a86'; c.fillRect(3, 6, 2, 1); });
  const skin = new MeshLambertMaterial({ color: '#f2c9a0', flatShading: true });
  const legs = [-0.09, 0.09].map((x) => { const l = at(m(new BoxGeometry(0.13, 0.42, 0.15), C.ink, 0.015), x, 0.21, 0); g.add(l); return l; });
  const body = new Group(); body.position.y = 0.42; g.add(body);
  body.add(at(m(new BoxGeometry(0.38, 0.42, 0.22), new MeshLambertMaterial({ map: tee, flatShading: true }), 0.018), 0, 0.21, 0));
  const arms = [-1, 1].map((sx) => {
    const a = new Group(); a.position.set(sx * 0.25, 0.38, 0); body.add(a);
    a.add(at(m(new BoxGeometry(0.1, 0.34, 0.12), C.red, 0.014), 0, -0.13, 0));
    a.add(at(m(new BoxGeometry(0.09, 0.08, 0.1), skin, 0.012), 0, -0.33, 0));
    return a;
  });
  const head = new Group(); head.position.y = 0.44; body.add(head);
  // face texture only on the front (+z) side
  const mats = [skin, skin, skin, skin, new MeshLambertMaterial({ map: face, flatShading: true }), skin];
  head.add(at(m(new BoxGeometry(0.3, 0.3, 0.3), mats, 0.02), 0, 0.15, 0));
  head.add(at(m(new BoxGeometry(0.33, 0.1, 0.33), C.ink, 0.015), 0, 0.31, -0.01)); // hair
  head.add(at(m(new BoxGeometry(0.33, 0.06, 0.2), C.lime, 0.012), 0, 0.27, 0.12)); // cap peak
  g.userData = { legs, arms, head, body };
  return g;
}



// A pool deck where the same wave grows from small to huge, with a surfer on the big one
function growingWave() {
  const g = new Group(), out = new Group(); out.add(g); g.rotation.y = Math.PI; // the open side of the waves faces the viewer
  const water = tex(16, 16, (c, w, h) => { c.fillStyle = '#35b6ff'; c.fillRect(0, 0, w, h); c.fillStyle = '#a6e6ff'; for (let y = 1; y < h; y += 5) for (let x = (y % 2) * 3; x < w; x += 7) c.fillRect(x, y, 3, 1); });
  const wm = new MeshLambertMaterial({ map: water, flatShading: true });
  const tiles = checker('#fff3da', '#ff8fc7', 10);
  g.add(at(m(new BoxGeometry(2.5, 0.16, 1.5), new MeshLambertMaterial({ map: tiles, flatShading: true }), 0.02), 0, 0.08, 0));
  g.add(at(m(new BoxGeometry(2.24, 0.1, 1.14), wm, 0.012), 0, 0.18, 0));
  const curl = () => {
    const s = new Shape();
    [[-0.6, 0], [0.7, 0], [0.6, 0.3], [0.45, 0.62], [0.22, 0.86], [-0.05, 0.95], [-0.3, 0.88], [-0.46, 0.7], [-0.4, 0.58], [-0.25, 0.64], [-0.1, 0.6], [0.0, 0.45], [-0.08, 0.26], [-0.35, 0.1]]
      .forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y));
    const e = new ExtrudeGeometry(s, { depth: 0.9, bevelEnabled: false }); e.translate(0, 0, -0.45); return e;
  };
  const waves = [[-0.88, 0.36], [-0.3, 0.68], [0.58, 1.15]].map(([x, k]) => {
    const w = new Group(); w.position.set(x, 0.2, 0); w.scale.set(k * 0.86, k, 1); w.userData.k = k;
    w.add(m(curl(), wm, 0.02));
    [[-0.44, 0.72, 0.28], [-0.34, 0.9, -0.12], [-0.12, 0.98, 0.16]].forEach(([fx, fy, fz]) => w.add(at(m(new IcosahedronGeometry(0.1, 0), C.card, 0.012), fx, fy, fz)));
    g.add(w); return w;
  });
  // the surfer: Player One on a yellow board, riding the crest of the big wave
  const rider = new Group(); at(rider, 0.55, 1.3, 0.05, 0, 0.2, 0.18); g.add(rider);
  const bgeo = new SphereGeometry(0.5, 10, 6); bgeo.scale(1.0, 0.07, 0.3);
  rider.add(at(m(bgeo, C.yellow, 0.016), 0, 0, 0));
  const p = playerOne(); p.scale.setScalar(0.58); at(p, 0, 0.04, 0, 0, 0.9 + Math.PI, 0); p.userData.arms[0].rotation.z = -1.2; p.userData.arms[1].rotation.z = 1.2; rider.add(p);
  // a coin over the small wave: riding pays
  const coin = at(m(new CylinderGeometry(0.15, 0.15, 0.05, 12), C.yellow, 0.016), -0.86, 0.92, 0.1, Math.PI / 2, 0, 0.4); g.add(coin);
  out.userData.tick = (t) => {
    rider.position.y = 1.3 + Math.sin(t * 2.1) * 0.05; rider.rotation.z = 0.16 + Math.sin(t * 2.1 + 1) * 0.08;
    waves.forEach((w, i) => { w.scale.y = w.userData.k * (1 + Math.sin(t * 2.1 - i * 0.9) * 0.05); });
    coin.rotation.z = t * 2; coin.position.y = 0.92 + Math.sin(t * 2.6) * 0.05;
  };
  return out;
}
// Trip Helper: a packed suitcase with a map pin on top and a paper plane going round it
function suitcase() {
  const g = new Group();
  const shell = tex(24, 16, (c, w, h) => { c.fillStyle = C.sky; c.fillRect(0, 0, w, h); c.fillStyle = '#3fa9e6'; for (let x = 3; x < w; x += 6) c.fillRect(x, 0, 1, h); });
  g.add(at(m(new BoxGeometry(1.3, 0.92, 0.46), new MeshLambertMaterial({ map: shell, flatShading: true })), 0, 0.56, 0));
  for (const x of [-0.4, 0.4]) {
    g.add(at(m(new BoxGeometry(0.12, 0.95, 0.49), C.wood, 0.012), x, 0.56, 0));
    g.add(at(m(new BoxGeometry(0.16, 0.12, 0.05), C.yellow, 0.01), x, 0.74, 0.26));
    g.add(at(m(new CylinderGeometry(0.07, 0.07, 0.1, 8), C.ink, 0), x, 0.06, 0, Math.PI / 2, 0, 0));
  }
  // checklist sticker: three ticked lines and one to go
  const list = tex(16, 18, (c, w, h) => {
    c.fillStyle = C.card; c.fillRect(0, 0, w, h);
    [2, 6, 10, 14].forEach((y, i) => { c.fillStyle = i < 3 ? C.green : C.grey; c.fillRect(2, y, 2, 2); c.fillStyle = C.ink; c.fillRect(6, y, i % 2 ? 6 : 8, 1); });
  });
  g.add(at(m(new BoxGeometry(0.4, 0.46, 0.03), new MeshLambertMaterial({ map: list, flatShading: true }), 0.012), 0, 0.54, 0.25, 0, 0, -0.08));
  for (const x of [-0.16, 0.16]) g.add(at(m(new BoxGeometry(0.05, 0.16, 0.06), C.ink, 0), x, 1.08, 0));
  g.add(at(m(new BoxGeometry(0.4, 0.06, 0.08), C.ink, 0), 0, 1.17, 0));
  const pin = new Group(); at(pin, 0, 1.24, 0); g.add(pin);
  pin.add(at(m(new ConeGeometry(0.17, 0.42, 10), C.red, 0.016), 0, 0.21, 0, Math.PI, 0, 0));
  pin.add(at(m(new SphereGeometry(0.21, 10, 8), C.red, 0.018), 0, 0.5, 0));
  pin.add(at(m(new SphereGeometry(0.09, 8, 6), C.card, 0), 0, 0.52, 0.15));
  const fly = new Group(); fly.position.y = 1.38; g.add(fly);
  const wing = new Shape(); wing.moveTo(0, 0.34); wing.lineTo(0.26, -0.24); wing.lineTo(0, -0.12); wing.lineTo(-0.26, -0.24); wing.lineTo(0, 0.34);
  const plane = new Group(); plane.position.set(0.85, 0, 0); plane.rotation.set(-Math.PI / 2 + 0.25, 0, 0); fly.add(plane);
  const wg = new ExtrudeGeometry(wing, { depth: 0.03, bevelEnabled: false }); plane.add(m(wg, C.lime, 0.014));
  fly.rotation.y = -0.6;
  g.userData.tick = (t) => { fly.rotation.y = -0.6 + t * 0.9; plane.position.y = Math.sin(t * 1.8) * 0.08; pin.position.y = 1.24 + Math.abs(Math.sin(t * 1.6)) * 0.07; };
  return g;
}

export const PROJECT_MODELS = {
  fts: chest, ltt: ticketMachine, stf: wingedWheel, fam: shoppingCart,
  chess: chessKing, surf: surfWave, nf: ballGoal, doc: cartridgeDoc,
  gyw: growingWave, trip: suitcase
};
export const BUILDERS = { cabinet, ...PROJECT_MODELS };
// building blocks for other scenes (the hero floor)
export { m, mat, tex, at, checker, centerText };

/* Centre a model on the origin (horizontally), sit it on y=0 and scale it to `size` tall-ish. */
export function normalize(obj, size = 2) {
  const b = new Box3().setFromObject(obj, true), s = b.getSize(new Vector3()), c = b.getCenter(new Vector3());
  const k = size / Math.max(s.x, s.y, s.z);
  const wrap = new Group(); obj.position.set(-c.x, -b.min.y, -c.z); wrap.add(obj); wrap.scale.setScalar(k);
  wrap.userData.tick = obj.userData.tick; wrap.userData.height = s.y * k;
  return wrap;
}
