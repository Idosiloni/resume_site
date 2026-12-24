/* The rest of the site's toy set: one prop per section of the page (tools, experience, contact) and
   a little factory that shows how the AI team works. Same rules as models.js: three.js primitives, pixel textures drawn in code,
   ink outlines and the site's palette, so every 3D thing on the site looks like it came out of one box. */
import {
  Group, Mesh, BoxGeometry, CylinderGeometry, ConeGeometry, SphereGeometry, TorusGeometry, PlaneGeometry,
  CapsuleGeometry, ExtrudeGeometry, Shape, MeshLambertMaterial, MeshBasicMaterial, DoubleSide
} from '../../vendor/three.custom.js';
import { C, m, tex, at, checker, centerText, textWidth, playerOne } from './models.js';

const lam = (map) => new MeshLambertMaterial({ map, flatShading: true });
const disc = (color, r = 0.95) => at(m(new CylinderGeometry(r, r + 0.06, 0.12, 20), color, 0.022), 0, 0.06, 0);
function signTex(text, bg, fg) {
  const w = textWidth(text) + 8;
  return tex(w, 13, (c, W, H) => { c.fillStyle = bg; c.fillRect(0, 0, W, H); centerText(c, text, W, 3, fg); });
}

/* ---------- robots (the AI team) ---------- */
export function robot(color = C.sky) {
  const g = new Group();
  const face = tex(12, 10, (c, w, h) => { c.fillStyle = C.ink; c.fillRect(0, 0, w, h); c.fillStyle = C.lime; c.fillRect(2, 3, 2, 3); c.fillRect(8, 3, 2, 3); c.fillRect(4, 7, 4, 1); });
  g.add(at(m(new CylinderGeometry(0.2, 0.24, 0.12, 10), C.ink, 0), 0, 0.06, 0));
  g.add(at(m(new BoxGeometry(0.44, 0.42, 0.32), color, 0.018), 0, 0.33, 0));
  g.add(at(m(new BoxGeometry(0.16, 0.1, 0.02), C.yellow, 0.008), 0.08, 0.38, 0.17));
  const head = new Group(); head.position.y = 0.58; g.add(head);
  head.add(at(m(new BoxGeometry(0.5, 0.36, 0.38), C.card, 0.02), 0, 0.2, 0));
  head.add(at(new Mesh(new PlaneGeometry(0.4, 0.27), new MeshBasicMaterial({ map: face })), 0, 0.2, 0.192));
  head.add(at(m(new CylinderGeometry(0.018, 0.018, 0.14, 6), C.grey, 0.008), 0, 0.45, 0));
  const bulb = at(m(new SphereGeometry(0.055, 8, 6), C.red, 0.012), 0, 0.55, 0); head.add(bulb);
  const arms = [-1, 1].map((sx) => {
    const a = new Group(); a.position.set(sx * 0.27, 0.46, 0); g.add(a);
    a.add(at(m(new BoxGeometry(0.09, 0.3, 0.1), C.grey, 0.012), 0, -0.13, 0));
    a.add(at(m(new SphereGeometry(0.075, 8, 6), color, 0.012), 0, -0.3, 0)); return a;
  });
  g.userData = { head, arms, bulb };
  return g;
}

/* ---------- the factory: plan, build, check, ship ---------- */
function factory() {
  const g = new Group(), LEN = 6.4;
  g.add(at(m(new BoxGeometry(LEN, 0.14, 2.0), lam(tex(64, 20, (c, w, h) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { c.fillStyle = ((x >> 1) + (y >> 1)) % 2 ? '#fff3da' : '#f5e1b8'; c.fillRect(x, y, 1, 1); } })), 0.025), 0, -0.07, 0));
  // the belt runs in front of the robots
  const beltC = tex(64, 8, (c, w, h) => { c.fillStyle = '#3a3357'; c.fillRect(0, 0, w, h); c.fillStyle = '#544c78'; for (let x = 0; x < w; x += 4) c.fillRect(x, 0, 1, h); });
  g.add(at(m(new BoxGeometry(LEN - 0.3, 0.3, 0.56), C.vio, 0.02), 0, 0.15, 0.52));
  g.add(at(m(new BoxGeometry(LEN - 0.3, 0.05, 0.5), lam(beltC), 0), 0, 0.32, 0.52));
  const steps = [['PLAN', C.sky], ['BUILD', C.yellow], ['CHECK', C.pink], ['SHIP', C.lime]];
  const bots = steps.map(([label, col], i) => {
    const x = -2.35 + i * 1.56, r = robot(col); r.scale.setScalar(1.02); at(r, x, 0, -0.18); g.add(r);
    const t = signTex(label, C.ink, col), w = (textWidth(label) + 8) * 0.031;
    g.add(at(m(new BoxGeometry(0.05, 0.9, 0.05), C.ink, 0), x, 1.0, -0.62));
    g.add(at(m(new BoxGeometry(w, 0.4, 0.06), new MeshBasicMaterial({ map: t }), 0.02), x, 1.52, -0.6));
    return r;
  });
  // the parcels: a sheet of paper, a raw block, a block with a tick, a finished box
  const mk = {
    paper: () => m(new BoxGeometry(0.34, 0.04, 0.26), C.card, 0.012),
    raw: () => m(new BoxGeometry(0.3, 0.3, 0.3), C.wood, 0.016),
    ok: () => m(new BoxGeometry(0.3, 0.3, 0.3), lam(tex(9, 9, (c) => { c.fillStyle = C.green; c.fillRect(0, 0, 9, 9); c.fillStyle = C.card; [[1, 4], [2, 5], [3, 6], [4, 5], [5, 4], [6, 3], [7, 2]].forEach(([x, y]) => c.fillRect(x, y, 1, 2)); })), 0.016)
  };
  const N = 5, parcels = Array.from({ length: N }, () => { const p = new Group(); p.position.z = 0.52; const f = { paper: mk.paper(), raw: mk.raw(), ok: mk.ok() }; Object.values(f).forEach((o) => p.add(o)); f.paper.position.y = 0.37; f.raw.position.y = f.ok.position.y = 0.5; p.userData = f; g.add(p); return p; });
  const x0 = -2.95, x1 = 2.95;
  g.userData.tick = (t) => {
    parcels.forEach((p, i) => {
      const k = ((t * 0.075 + i / N) % 1), x = x0 + (x1 - x0) * k, f = p.userData;
      p.position.x = x; const s = k < 0.03 ? k / 0.03 : k > 0.97 ? (1 - k) / 0.03 : 1; p.scale.setScalar(Math.max(0.01, s));
      f.paper.visible = x < -0.8; f.raw.visible = x >= -0.8 && x < 0.77; f.ok.visible = x >= 0.77;
    });
    bots.forEach((b, i) => {
      const near = Math.max(0, 1 - Math.min(...parcels.map((p) => Math.abs(p.position.x - b.position.x))) / 0.5), u = b.userData;
      u.arms[0].rotation.x = -0.35 - near * 0.9 + Math.sin(t * 9 + i) * 0.18 * near; u.arms[1].rotation.x = -0.35 - near * 0.9 - Math.sin(t * 9 + i) * 0.18 * near;
      u.head.rotation.x = near * 0.22; u.head.rotation.y = Math.sin(t * 0.8 + i * 1.7) * 0.25 * (1 - near); u.head.position.y = 0.58 + Math.sin(t * 2 + i) * 0.012;
    });
  };
  g.userData.tick(1.2);
  return g;
}

/* ---------- experience ---------- */
// Builder: a laptop with code on it, a toy block and a hammer
function workbench() {
  const g = new Group(); g.add(disc(C.red));
  const code = tex(32, 22, (c, w, h) => {
    c.fillStyle = '#130f2b'; c.fillRect(0, 0, w, h);
    [[2, 9, C.pink], [5, 14, C.sky], [5, 10, C.lime], [8, 12, C.yellow], [5, 7, C.sky], [2, 5, C.pink]].forEach(([x, l, col], i) => { c.fillStyle = col; c.fillRect(x, 3 + i * 3, l, 1); c.fillStyle = C.cream; c.fillRect(x + l + 2, 3 + i * 3, 4, 1); });
  });
  g.add(at(m(new BoxGeometry(1.1, 0.07, 0.72), C.grey, 0.018), -0.08, 0.17, 0.12));
  g.add(at(m(new BoxGeometry(0.9, 0.02, 0.34), C.ink, 0), -0.08, 0.215, 0.06));
  const lid = new Group(); at(lid, -0.08, 0.2, -0.24, -0.28, 0, 0); g.add(lid);
  lid.add(at(m(new BoxGeometry(1.1, 0.76, 0.06), C.grey, 0.018), 0, 0.38, 0));
  lid.add(at(new Mesh(new PlaneGeometry(0.98, 0.64), new MeshBasicMaterial({ map: code })), 0, 0.39, 0.032));
  g.add(at(m(new BoxGeometry(0.3, 0.3, 0.3), C.lime, 0.016), 0.72, 0.27, 0.2, 0, 0.5, 0));
  const h = new Group(); at(h, 0.66, 0.42, 0.26, 0, 0.5, 0.6); g.add(h);
  h.add(at(m(new CylinderGeometry(0.035, 0.035, 0.6, 6), C.wood, 0.012), 0, 0.32, 0)); h.add(at(m(new BoxGeometry(0.34, 0.15, 0.15), C.ink, 0), 0, 0.64, 0));
  g.userData.tick = (t) => { const k = (t * 0.9) % 1; h.rotation.z = 0.6 - (k < 0.2 ? Math.sin(k / 0.2 * Math.PI) * 0.5 : 0); };
  return g;
}
// Air Force communications unit: a radar dish on its tower, turning
function radar() {
  const g = new Group(); g.add(disc(C.lime));
  g.add(at(m(new CylinderGeometry(0.2, 0.34, 0.6, 8), C.card, 0.02), 0, 0.42, 0));
  g.add(at(m(new BoxGeometry(0.42, 0.26, 0.3), C.vio, 0.018), 0.56, 0.25, 0.32, 0, -0.5, 0));
  [[C.red, -0.1], [C.yellow, 0.02]].forEach(([c, x]) => g.add(at(m(new BoxGeometry(0.06, 0.06, 0.04), c, 0.006), 0.5 + x, 0.29, 0.47, 0, -0.5, 0)));
  const turn = new Group(); turn.position.y = 0.78; g.add(turn);
  turn.add(m(new CylinderGeometry(0.15, 0.17, 0.16, 8), C.grey, 0.016));
  const dish = new Group(); at(dish, 0, 0.42, 0.06, -0.5, 0, 0); turn.add(dish);
  const bowl = new SphereGeometry(0.62, 14, 6, 0, Math.PI * 2, 0, Math.PI * 0.36); bowl.rotateX(-Math.PI / 2); bowl.translate(0, 0, 0.55);
  dish.add(new Mesh(bowl, new MeshLambertMaterial({ color: C.card, flatShading: true, side: DoubleSide })));
  dish.add(at(m(new TorusGeometry(0.56, 0.035, 6, 18), C.ink, 0), 0, 0, 0.29));
  dish.add(at(m(new CylinderGeometry(0.02, 0.02, 0.62, 6), C.grey, 0.008), 0, 0, 0.32, Math.PI / 2, 0, 0));
  const tip = at(m(new SphereGeometry(0.075, 8, 6), C.red, 0.012), 0, 0, 0.64); dish.add(tip);
  turn.rotation.y = 0.35;
  g.userData.tick = (t) => { turn.rotation.y = 0.35 + Math.sin(t * 0.7) * 0.9; tip.scale.setScalar(1 + (Math.sin(t * 5) > 0.6 ? 0.35 : 0)); };
  return g;
}
// school: a graduation cap on a stack of books
function books() {
  const g = new Group(); g.add(disc(C.sky));
  const book = (col, w, y, ry) => { const b = new Group(); at(b, 0, y, 0, 0, ry, 0); b.add(m(new BoxGeometry(w, 0.2, 0.78), col, 0.018)); b.add(at(m(new BoxGeometry(w - 0.06, 0.13, 0.05), C.card, 0), 0.03, 0, 0.37)); b.add(at(m(new BoxGeometry(0.05, 0.13, 0.72), C.card, 0), w / 2 - 0.02, 0, 0)); g.add(b); };
  book(C.red, 1.14, 0.23, 0.12); book(C.yellow, 1.04, 0.44, -0.16); book(C.vio, 0.98, 0.65, 0.2);
  g.add(at(m(new CylinderGeometry(0.28, 0.31, 0.2, 10), C.ink, 0), 0, 0.85, 0));
  const cap = new Group(); at(cap, 0, 0.98, 0, 0.08, 0.6, 0.06); g.add(cap);
  cap.add(m(new BoxGeometry(0.98, 0.06, 0.98), '#2e2752', 0.02)); cap.add(at(m(new CylinderGeometry(0.05, 0.05, 0.05, 8), C.lime, 0.01), 0, 0.05, 0));
  cap.add(at(m(new BoxGeometry(0.5, 0.02, 0.03), C.lime, 0), 0.24, 0.045, 0.24, 0, -0.78, 0));
  const tas = new Group(); tas.position.set(0.47, 0.04, 0.47); cap.add(tas); tas.add(at(m(new CylinderGeometry(0.02, 0.055, 0.34, 6), C.lime, 0.01), 0, -0.17, 0));
  g.userData.tick = (t) => { tas.rotation.x = Math.sin(t * 2) * 0.16; cap.position.y = 0.98 + Math.sin(t * 1.4) * 0.015; };
  return g;
}
// Scouts: a tent, a flag and a campfire
function camp() {
  const g = new Group(); g.add(disc('#22a85a', 1.05));
  const tri = new Shape(); tri.moveTo(-0.62, 0); tri.lineTo(0.62, 0); tri.lineTo(0, 0.86); tri.lineTo(-0.62, 0);
  const tg = new ExtrudeGeometry(tri, { depth: 1.0, bevelEnabled: false }); tg.translate(0, 0, -0.5);
  const tent = new Group(); at(tent, -0.22, 0.12, -0.2, 0, 0.45, 0); g.add(tent); tent.add(m(tg, C.pink, 0.02));
  const door = new Shape(); door.moveTo(-0.24, 0); door.lineTo(0.24, 0); door.lineTo(0, 0.56); door.lineTo(-0.24, 0);
  const dg = new ExtrudeGeometry(door, { depth: 0.02, bevelEnabled: false }); tent.add(at(m(dg, C.ink, 0), 0, 0, 0.5));
  g.add(at(m(new CylinderGeometry(0.022, 0.022, 1.3, 6), C.card, 0.01), -0.76, 0.75, 0.1));
  const flag = at(m(new BoxGeometry(0.36, 0.22, 0.02), C.sky, 0.012), -0.56, 1.28, 0.1); g.add(flag);
  const fire = new Group(); at(fire, 0.52, 0.14, 0.5); g.add(fire);
  [0.4, 1.4, 2.5].forEach((r) => fire.add(at(m(new CylinderGeometry(0.045, 0.045, 0.42, 6), C.wood, 0.01), 0, 0.03, 0, Math.PI / 2, 0, r)));
  const fl = [[C.red, 0.15, 0.4], [C.yellow, 0.09, 0.27]].map(([c, r, h], i) => { const f = at(new Mesh(new ConeGeometry(r, h, 7), new MeshBasicMaterial({ color: c })), 0, 0.06 + h / 2, i * 0.07); fire.add(f); return f; });
  g.userData.tick = (t) => { fl.forEach((f, i) => { f.scale.y = 1 + Math.sin(t * 11 + i * 2) * 0.16; f.rotation.z = Math.sin(t * 7 + i) * 0.1; }); flag.rotation.y = Math.sin(t * 2.4) * 0.3; };
  return g;
}

/* ---------- tools ---------- */
function gamepad() {
  const g = new Group(), pad = new Group(); at(pad, 0, 0.62, 0, 0.95, 0, 0); g.add(pad);
  pad.add(m(new BoxGeometry(1.3, 0.26, 0.66), C.vio, 0.022));
  for (const s of [-1, 1]) pad.add(at(m(new CapsuleGeometry(0.2, 0.42, 3, 8), C.vio, 0.022), s * 0.6, -0.02, 0.3, Math.PI / 2, 0, s * -0.3));
  pad.add(at(m(new BoxGeometry(0.34, 0.06, 0.11), C.ink, 0), -0.4, 0.15, -0.06)); pad.add(at(m(new BoxGeometry(0.11, 0.06, 0.34), C.ink, 0), -0.4, 0.15, -0.06));
  const btn = [[C.red, 0.12, 0], [C.yellow, 0, 0.12], [C.lime, -0.12, 0], [C.sky, 0, -0.12]].map(([c, x, z]) => { const b = at(m(new CylinderGeometry(0.058, 0.058, 0.07, 10), c, 0.01), 0.42 + x, 0.15, -0.06 + z); pad.add(b); return b; });
  const st = [-0.17, 0.17].map((x) => { const s = new Group(); at(s, x, 0.13, 0.17); s.add(at(m(new CylinderGeometry(0.05, 0.05, 0.1, 8), C.ink, 0), 0, 0.04, 0)); s.add(at(m(new CylinderGeometry(0.1, 0.09, 0.05, 10), C.card, 0.012), 0, 0.11, 0)); pad.add(s); return s; });
  g.userData.tick = (t) => { st[0].rotation.set(Math.sin(t * 2) * 0.3, 0, Math.cos(t * 2) * 0.3); st[1].rotation.set(Math.cos(t * 1.5) * 0.25, 0, Math.sin(t * 1.7) * 0.25); btn.forEach((b, i) => { b.position.y = 0.15 - (Math.floor(t * 3) % 4 === i ? 0.03 : 0); }); pad.position.y = 0.62 + Math.sin(t * 1.5) * 0.03; };
  return g;
}
function robotPal() {
  const g = new Group(); g.add(disc(C.lime, 0.5)); const r = robot(C.red); r.position.y = 0.12; r.scale.setScalar(1.25); g.add(r); const u = r.userData;
  g.userData.tick = (t) => { u.arms[1].rotation.z = 2.5 + Math.sin(t * 6) * 0.3; u.arms[0].rotation.x = -0.2; u.head.rotation.y = Math.sin(t * 0.9) * 0.3; u.bulb.scale.setScalar(1 + Math.max(0, Math.sin(t * 4)) * 0.4); };
  g.userData.tick(0.4);
  return g;
}
// web and data: a browser window next to a database
function webStack() {
  const g = new Group();
  const page = tex(34, 26, (c, w, h) => {
    c.fillStyle = C.card; c.fillRect(0, 0, w, h); c.fillStyle = C.ink; c.fillRect(0, 0, w, 5);
    [C.red, C.yellow, C.lime].forEach((k, i) => { c.fillStyle = k; c.fillRect(2 + i * 3, 2, 2, 2); });
    c.fillStyle = C.sky; c.fillRect(3, 8, 13, 10); c.fillStyle = C.pink; c.fillRect(19, 8, 12, 2); c.fillStyle = C.grey; [12, 15].forEach((y) => c.fillRect(19, y, 11, 1)); c.fillStyle = C.lime; c.fillRect(19, 18, 8, 4); c.fillStyle = C.grey; c.fillRect(3, 21, 10, 1);
  });
  g.add(at(m(new BoxGeometry(1.25, 0.95, 0.09), C.ink, 0), -0.14, 0.72, -0.12, -0.08, 0.12, 0)); g.add(at(new Mesh(new PlaneGeometry(1.18, 0.88), new MeshBasicMaterial({ map: page })), -0.134, 0.722, -0.066, -0.08, 0.12, 0));
  g.add(at(m(new BoxGeometry(0.7, 0.08, 0.34), C.vio, 0.016), -0.14, 0.12, -0.1)); g.add(at(m(new BoxGeometry(0.14, 0.2, 0.08), C.ink, 0), -0.14, 0.23, -0.14));
  const db = [C.teal, C.sky, C.lime].map((c, i) => { const d = at(m(new CylinderGeometry(0.26, 0.26, 0.18, 14), c, 0.018), 0.6, 0.17 + i * 0.22, 0.3); g.add(d); return d; });
  g.userData.tick = (t) => db.forEach((d, i) => { d.position.y = 0.17 + i * 0.22 + Math.max(0, Math.sin(t * 2.2 - i * 0.7)) * 0.05; });
  return g;
}
function toolbox() {
  const g = new Group();
  g.add(at(m(new BoxGeometry(1.3, 0.5, 0.62), C.red, 0.022), 0, 0.25, 0)); g.add(at(m(new BoxGeometry(1.34, 0.08, 0.66), C.ink, 0), 0, 0.5, 0));
  g.add(at(m(new BoxGeometry(0.22, 0.16, 0.05), C.yellow, 0.01), 0, 0.36, 0.32));
  for (const x of [-0.5, 0.5]) g.add(at(m(new BoxGeometry(0.06, 0.44, 0.08), C.grey, 0.012), x, 0.72, 0)); g.add(at(m(new CylinderGeometry(0.05, 0.05, 1.08, 8), C.wood, 0.014), 0, 0.94, 0, 0, 0, Math.PI / 2));
  const wr = new Group(); at(wr, -0.24, 0.5, 0.08, 0, 0, 0.28); g.add(wr); wr.add(at(m(new BoxGeometry(0.1, 0.72, 0.05), C.sky, 0.014), 0, 0.36, 0)); wr.add(at(m(new TorusGeometry(0.12, 0.05, 6, 10, Math.PI * 1.5), C.sky, 0.012), 0, 0.82, 0, 0, 0, -0.78 - Math.PI / 2 + Math.PI * 0.75));
  const sd = new Group(); at(sd, 0.26, 0.5, 0.1, 0, 0, -0.24); g.add(sd); sd.add(at(m(new CylinderGeometry(0.03, 0.03, 0.46, 6), C.grey, 0.01), 0, 0.2, 0)); sd.add(at(m(new CylinderGeometry(0.085, 0.075, 0.34, 8), C.lime, 0.014), 0, 0.56, 0));
  g.userData.tick = (t) => { wr.position.y = 0.5 + Math.max(0, Math.sin(t * 1.8)) * 0.07; sd.position.y = 0.5 + Math.max(0, Math.sin(t * 1.8 + Math.PI)) * 0.07; };
  return g;
}

/* ---------- about + contact ---------- */
function playerWave() {
  const g = new Group(); g.add(disc(C.yellow, 0.5)); const p = playerOne(); p.position.y = 0.12; g.add(p); const u = p.userData;
  g.userData.tick = (t) => { u.arms[1].rotation.z = 2.6 + Math.sin(t * 7) * 0.28; u.head.rotation.y = Math.sin(t * 0.8) * 0.25; u.body.position.y = 0.42 + Math.sin(t * 2) * 0.01; };
  g.userData.tick(0.3);
  return g;
}
function mailbox() {
  const g = new Group(); g.add(disc(C.yellow, 0.62));
  g.add(at(m(new BoxGeometry(0.16, 0.8, 0.16), C.wood, 0.016), 0, 0.5, 0));
  const tunnel = new CylinderGeometry(0.34, 0.34, 1.0, 12, 1, false, 0, Math.PI); tunnel.rotateZ(Math.PI / 2); tunnel.rotateX(-Math.PI / 2); tunnel.rotateY(-Math.PI / 2);
  g.add(at(m(new BoxGeometry(0.68, 0.34, 1.0), C.sky, 0.02), 0, 1.05, 0)); g.add(at(m(tunnel, C.sky, 0.02), 0, 1.22, 0));
  g.add(at(m(new BoxGeometry(0.54, 0.4, 0.03), C.ink, 0), 0, 1.1, 0.505));
  const env = tex(20, 13, (c, w, h) => { c.fillStyle = C.card; c.fillRect(0, 0, w, h); c.fillStyle = C.ink; for (let i = 0; i < 10; i++) { c.fillRect(i, Math.floor(i * 0.7), 1, 1); c.fillRect(19 - i, Math.floor(i * 0.7), 1, 1); } c.fillStyle = C.red; c.fillRect(8, 5, 4, 3); c.fillRect(9, 8, 2, 1); });
  const letter = at(m(new BoxGeometry(0.46, 0.3, 0.04), lam(env), 0.014), 0, 1.13, 0.62, -0.25, 0, 0.06); g.add(letter);
  const flag = new Group(); at(flag, 0.37, 1.12, 0.1); g.add(flag); flag.add(at(m(new BoxGeometry(0.04, 0.44, 0.05), C.red, 0.01), 0, 0.2, 0)); flag.add(at(m(new BoxGeometry(0.04, 0.16, 0.22), C.red, 0.01), 0, 0.36, 0.1));
  g.userData.tick = (t) => { letter.position.z = 0.62 + Math.max(0, Math.sin(t * 1.6)) * 0.12; flag.rotation.x = -Math.max(0, Math.sin(t * 1.6 - 0.6)) * 0.25; };
  return g;
}

export const PROPS = { factory, bench: workbench, radar, books, camp, pad: gamepad, bot: robotPal, web: webStack, kit: toolbox, p1: playerWave, mail: mailbox };
