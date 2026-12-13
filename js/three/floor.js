/* The hero "arcade floor": a small diorama under the hero text. Ido's cabinet stands at the back,
   every project sits on its own prize pedestal in front of it, and Player One is at the controls.
   - pointer (or a phone's tilt): the floor leans toward it
   - scroll: the floor turns a little as it passes through the screen
   - hover a prize: it lifts and spins, a label names it, Player One looks at it
   - click a prize: like a game hub world, Player One runs over, the prize pops with a coin burst
     and an "OPEN!" sign, then the project opens (a second click opens it at once)
   - click the cabinet: Player One jumps, coins spill, "PRESS START", then the #arcade room opens
   - left alone, Player One now and then wanders over to look at a prize and walks back
   - always "after hours": it sits in its own night-time window, whatever the page theme
   Decoration only: the canvas is aria-hidden and every project is also a normal link on the page.
   Rendered through the site's one shared renderer (stage.js). */
import {
  Scene, PerspectiveCamera, HemisphereLight, DirectionalLight, PointLight, Group, Mesh, BoxGeometry,
  CylinderGeometry, PlaneGeometry, MeshBasicMaterial, MeshLambertMaterial, ShadowMaterial, Raycaster, Vector2, Vector3
} from '../../vendor/three.custom.js';
import { cabinet, PROJECT_MODELS, C, normalize, m, tex, at, centerText, textWidth } from './models.js';

const small = matchMedia('(pointer: coarse)').matches;

/* Player One: a blocky toy figure (not a likeness of anyone) */
function playerOne() {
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

/* a round pedestal in the project's colour, with a lit ring that shows on hover */
function pedestal(color) {
  const g = new Group();
  g.add(at(m(new CylinderGeometry(0.42, 0.48, 0.34, 16), color, 0.025), 0, 0.17, 0));
  g.add(at(m(new CylinderGeometry(0.44, 0.44, 0.05, 16), C.cream, 0.015), 0, 0.36, 0));
  const ring = new Mesh(new CylinderGeometry(0.52, 0.52, 0.02, 24, 1, true), new MeshBasicMaterial({ color: C.lime, transparent: true, opacity: 0 }));
  ring.position.y = 0.05; g.add(ring);
  return { g, ring };
}

/* projects: [{ id, color }]. on: { pick(id), cabinet(), hover(label|null, x, y) } */
export function createFloor(stage, canvas, projects, on) {
  const scene = new Scene();
  const hemi = new HemisphereLight(0xfff6e6, 0x5b4a9e, 2.2); scene.add(hemi);
  const sun = new DirectionalLight(0xffffff, 2.0); sun.position.set(3, 7, 5); scene.add(sun);
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 512);
  Object.assign(sun.shadow.camera, { left: -5.5, right: 5.5, top: 3.5, bottom: -3.5, near: 1, far: 20 });
  sun.shadow.radius = 4; sun.shadow.bias = -0.0006;
  const glowA = new PointLight(0xff8fc7, 0, 7, 1.5); glowA.position.set(-1.6, 2.2, 0.6); scene.add(glowA);
  const glowB = new PointLight(0x62c8ff, 0, 7, 1.5); glowB.position.set(1.6, 2.2, 0.6); scene.add(glowB);
  const camera = new PerspectiveCamera(26, 2.5, 0.1, 60);

  const world = new Group(); scene.add(world);
  // the floor slab: a checker rug on a deep base with a neon edge (glows in dark mode)
  const W = 9.2, D = 3.6;
  const top = tex(46, 18, (c, w, h) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { c.fillStyle = (x + y) % 2 ? '#fff3da' : '#f5e1b8'; c.fillRect(x, y, 1, 1); } c.fillStyle = C.ink; c.fillRect(0, 0, w, 1); c.fillRect(0, h - 1, w, 1); });
  const slab = at(m(new BoxGeometry(W, 0.24, D), C.deep, 0.03), 0, -0.12, 0); slab.receiveShadow = true; world.add(slab);
  const rugMesh = new Mesh(new PlaneGeometry(W - 0.2, D - 0.2), new MeshLambertMaterial({ map: top })); rugMesh.rotation.x = -Math.PI / 2; rugMesh.position.y = 0.002; rugMesh.receiveShadow = true; world.add(rugMesh);
  const neonMat = new MeshBasicMaterial({ color: C.lime });
  const neon = at(new Mesh(new BoxGeometry(W + 0.02, 0.04, D + 0.02), neonMat), 0, -0.2, 0); world.add(neon);
  // soft shadow of the slab on the page itself
  const pageShadow = new Mesh(new PlaneGeometry(30, 14), new ShadowMaterial({ color: 0x1b1633, opacity: 0.14 }));
  pageShadow.rotation.x = -Math.PI / 2; pageShadow.position.y = -0.25; pageShadow.receiveShadow = true; scene.add(pageShadow);

  // the cabinet, at the back in the middle
  const cab = normalize(cabinet(), 2.3); cab.position.set(0, 0, -0.95); world.add(cab);
  const cabHit = new Mesh(new BoxGeometry(1.3, 2.4, 1.2), new MeshBasicMaterial({ visible: false })); cabHit.position.set(0, 1.2, -0.7); world.add(cabHit);

  // Player One at the controls, facing the cabinet (the head turns toward a hovered prize)
  const p1 = playerOne(); world.add(p1);

  const items = projects.map((p, i) => {
    const ped = pedestal(p.color); world.add(ped.g);
    const model = normalize(PROJECT_MODELS[p.id](), 0.95); const lift = new Group(); lift.position.y = 0.38; lift.add(model); ped.g.add(lift);
    const hit = new Mesh(new CylinderGeometry(0.5, 0.5, 1.4, 10), new MeshBasicMaterial({ visible: false })); hit.position.y = 0.7; ped.g.add(hit);
    return { id: p.id, ped, lift, model, hit, ring: ped.ring, h: 0, spin: 0, phase: i * 0.9, base: 0 };
  });
  const hits = [...items.map((i) => i.hit), cabHit];

  /* layout: wide screens get one long floor with the prizes either side of the cabinet;
     narrow screens get a deeper floor with the prizes in two rows in front of it */
  let narrow = null, FW = W, FD = D, aisleZ = 1.4, gapX = -0.72, homeRy = 0, away = false;
  const home = new Vector3();
  function layout(n) {
    narrow = n; FW = n ? 5.4 : W; FD = n ? 4.6 : D;
    for (const o of [slab, rugMesh, neon]) o.scale.set(FW / W, 1, o === rugMesh ? 1 : FD / D);
    rugMesh.scale.set(FW / W, FD / D, 1);
    const back = n ? -1.55 : -0.95;
    cab.position.set(0, 0, back); cabHit.position.set(0, 1.2, back + 0.25);
    home.set(-0.72, 0, back + 1.05); homeRy = Math.atan2(0.72, -1.0);
    aisleZ = n ? 1.05 : 1.4; gapX = n ? -0.3 : home.x;
    if (!away) { p1.position.copy(home); p1.rotation.y = homeRy; }
    const N = items.length, half = Math.ceil(N / 2);
    items.forEach((it, i) => {
      let x, z;
      if (n) { const row = i < half ? 0 : 1, col = i % half; x = -1.95 + col * 1.3 + (row ? 0.3 : -0.3); z = row ? 1.65 : 0.45; }
      else { const left = i < half, j = left ? half - 1 - i : i - half; x = (left ? -1 : 1) * (1.5 + j * 0.85); z = 0.5 - Math.abs(x) * 0.05 + (j % 2 ? -0.45 : 0.35); }
      it.ped.g.position.set(x, 0, z); it.ped.g.scale.setScalar(n ? 1.12 : 1);
      it.base = -x * 0.12; // each prize turns a little toward the middle
    });
  }

  /* ----- input ----- */
  let hover = null, aimX = 0, aimY = 0, curX = 0, curY = 0, scrollAim = 0, scrollCur = 0, tilted = false;
  const ray = new Raycaster(), ndc = new Vector2();
  function pick(e) {
    const r = canvas.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return null;
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    scene.updateMatrixWorld(true); ray.setFromCamera(ndc, camera);
    const h = ray.intersectObjects(hits, false)[0];
    if (!h) return null;
    return h.object === cabHit ? 'cabinet' : items.find((i) => i.hit === h.object).id;
  }
  const onMove = (e) => {
    aimX = (e.clientX / innerWidth) * 2 - 1; aimY = (e.clientY / innerHeight) * 2 - 1;
    if (e.pointerType === 'touch') return;
    const id = pick(e);
    if (id !== hover) { hover = id; canvas.style.cursor = id ? 'pointer' : ''; }
    const r = canvas.getBoundingClientRect();
    on.hover(id, e.clientX - r.left, e.clientY - r.top);
  };
  addEventListener('pointermove', onMove, { passive: true });
  canvas.addEventListener('pointerleave', () => { hover = null; canvas.style.cursor = ''; on.hover(null); });
  canvas.addEventListener('click', (e) => {
    const id = pick(e);
    if (!id) return;
    on.hover(null);
    if (id === 'cabinet') pressStart(); else pickPrize(id);
  });
  // phones: lean with the device (where the browser gives orientation without a prompt)
  const onTilt = (e) => { if (e.gamma == null) return; tilted = true; aimX = Math.max(-1, Math.min(1, e.gamma / 30)); aimY = Math.max(-1, Math.min(1, (e.beta - 45) / 40)); };
  addEventListener('deviceorientation', onTilt, { passive: true });
  // scroll: -1 when the floor enters at the bottom of the screen, +1 when it leaves at the top
  const onScroll = () => { const r = canvas.getBoundingClientRect(); scrollAim = Math.max(-1, Math.min(1, ((r.top + r.height / 2) - innerHeight / 2) / (innerHeight / 2))); };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  /* ----- hub world: Player One walks to what you pick ----- */
  const wrap = (a) => ((a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  const SPEED = 6, tmpV = new Vector3();
  let walk = null, task = null, nextWander = 7, stride = 0, jump = -10, face = null;
  // coin burst: a small pool of pixel coins with simple gravity
  const coinGeo = new BoxGeometry(0.1, 0.1, 0.035), coins = [];
  for (let i = 0; i < 18; i++) { const c = new Mesh(coinGeo, new MeshBasicMaterial({ color: C.yellow })); c.visible = false; world.add(c); coins.push({ mesh: c, v: new Vector3(), life: 0 }); }
  function burst(pos, color) {
    coins.forEach((c, i) => {
      const a = (i / coins.length) * Math.PI * 2 + Math.random() * 0.4, s = 0.7 + Math.random() * 0.8;
      c.mesh.position.copy(pos); c.mesh.material.color.set(i % 3 ? C.yellow : color);
      c.v.set(Math.cos(a) * s, 2.6 + Math.random() * 1.6, Math.sin(a) * s); c.life = 0.8 + Math.random() * 0.4; c.mesh.visible = true;
    });
  }
  // a pixel sign ("OPEN!", "PRESS START") that pops up over what you picked and always faces you
  const signTex = tex(72, 11, () => {}), sign = new Mesh(new PlaneGeometry(2.0, 0.305), new MeshBasicMaterial({ map: signTex, transparent: true, depthTest: false }));
  sign.visible = false; sign.renderOrder = 10; scene.add(sign);
  let signAt = -10; const signPos = new Vector3();
  function showSign(text, localPos) {
    const c = signTex.userData.canvas.getContext('2d'), w = textWidth(text) + 6, x0 = Math.round((72 - w) / 2);
    c.clearRect(0, 0, 72, 11); c.fillStyle = C.ink; c.fillRect(x0, 0, w, 11); c.fillStyle = C.lime; c.fillRect(x0, 10, w, 1);
    centerText(c, text, 72, 2, C.lime); signTex.needsUpdate = true;
    signPos.copy(localPos); signAt = time; sign.visible = true;
  }
  const standFor = (it) => { const p = it.ped.g.position, k = it.ped.g.scale.x; return new Vector3(p.x, 0, p.z + (p.z < aisleZ ? 1 : -1) * 0.62 * k); };
  // paths go through an aisle in front of the pedestals, so Player One never walks through one
  function routeTo(dest) {
    const c = p1.position, pts = away ? [new Vector3(c.x, 0, aisleZ)] : [new Vector3(gapX, 0, home.z), new Vector3(gapX, 0, aisleZ)];
    pts.push(new Vector3(dest.x, 0, aisleZ), dest.clone()); away = true; return pts;
  }
  const routeHome = () => [new Vector3(p1.position.x, 0, aisleZ), new Vector3(gapX, 0, aisleZ), new Vector3(gapX, 0, home.z), home.clone()];
  function goHome() { face = null; walk = { pts: routeHome(), i: 0, onEnd: () => { away = false; task = null; nextWander = time + 9 + Math.random() * 6; } }; }

  function pickPrize(id) {
    if (task && task.kind === 'pick' && task.id === id && !task.opened) { task.openAt = time; return; } // second click: open now
    const it = items.find((i) => i.id === id);
    task = { kind: 'pick', id, it, opened: false, openAt: Infinity, deadline: time + 2.2 };
    face = null;
    walk = { pts: routeTo(standFor(it)), i: 0, onEnd: () => {
      face = it; jump = time; it.pop = time;
      burst(tmpV.copy(it.ped.g.position).setY(1.25 * it.ped.g.scale.x), ARC(it));
      showSign('OPEN!', tmpV.copy(it.ped.g.position).setY(2.05));
      task.openAt = time + 0.45;
    } };
  }
  function pressStart() {
    jump = time; task = { kind: 'cab', openAt: time + 0.6, opened: false };
    burst(tmpV.set(cab.position.x, 0.55, cab.position.z + 0.75), C.red);
    showSign('PRESS START', tmpV.set(cab.position.x, 1.95, cab.position.z + 0.95));
  }
  const ARC = (it) => projects.find((p) => p.id === it.id).color;

  function hub(t, dt) {
    const u = p1.userData;
    // tasks: open the project (or the arcade) once the celebration has played, then walk home
    if (task && !task.opened && (t >= task.openAt || (task.deadline && t >= task.deadline))) {
      task.opened = true;
      if (task.kind === 'cab') { task = null; on.cabinet(); } else { on.pick(task.id); task.homeAt = t + 0.7; }
    }
    if (task && task.kind === 'pick' && task.opened && t >= task.homeAt) { task.homeAt = Infinity; goHome(); }
    if (task && task.kind === 'peek' && task.until && t >= task.until) { task.until = 0; goHome(); }
    // left alone for a while: wander over to look at a random prize
    if (!task && !walk && !hover && !away && t > nextWander) {
      const it = items[Math.floor(Math.random() * items.length)];
      task = { kind: 'peek', it };
      walk = { pts: routeTo(standFor(it)), i: 0, onEnd: () => { face = it; task.until = time + 1.6; } };
    }
    // walking
    const walking = !!walk;
    if (walk) {
      const tgt = walk.pts[walk.i], d = tmpV.subVectors(tgt, p1.position); d.y = 0;
      const L = d.length(), step = SPEED * dt;
      if (L <= step) { p1.position.x = tgt.x; p1.position.z = tgt.z; if (++walk.i >= walk.pts.length) { const done = walk.onEnd; walk = null; done && done(); } }
      else { p1.position.addScaledVector(d, step / L); p1.rotation.y += wrap(Math.atan2(d.x, d.z) - p1.rotation.y) * Math.min(1, dt * 14); }
      stride += dt * 15;
    } else if (face) {
      const p = face.ped.g.position; p1.rotation.y += wrap(Math.atan2(p.x - p1.position.x, p.z - p1.position.z) - p1.rotation.y) * Math.min(1, dt * 10);
    } else if (!away) p1.rotation.y += wrap(homeRy - p1.rotation.y) * Math.min(1, dt * 10);
    // pose
    const playing = !away && !walking, sw = Math.sin(stride);
    u.legs[0].rotation.x = walking ? sw * 0.7 : 0; u.legs[1].rotation.x = walking ? -sw * 0.7 : 0;
    if (playing) { u.arms[1].rotation.x = -1.2 + Math.sin(t * 9) * 0.12; u.arms[0].rotation.x = -1.05 + Math.sin(t * 7 + 1) * 0.08; }
    else { u.arms[0].rotation.x = walking ? -sw * 0.8 : 0; u.arms[1].rotation.x = walking ? sw * 0.8 : 0; }
    if (cab.userData.stick) cab.userData.stick.rotation.z = playing ? Math.sin(t * 9) * 0.35 : 0;
    u.body.position.y = 0.42 + (walking ? Math.abs(sw) * 0.05 : Math.sin(t * 2) * 0.008);
    // head: looks at the hovered prize
    const look = hover && hover !== 'cabinet' ? items.find((i) => i.id === hover).ped.g.position : null;
    const want = look ? wrap(Math.atan2(look.x - p1.position.x, look.z - p1.position.z) - p1.rotation.y) : 0;
    u.head.rotation.y += (Math.max(-1.1, Math.min(1.1, want)) - u.head.rotation.y) * Math.min(1, dt * 6);
    // jump + cheer
    const j = t - jump;
    if (j >= 0 && j < 0.6) { p1.position.y = Math.sin((j / 0.6) * Math.PI) * 0.4; u.arms.forEach((a) => (a.rotation.x = -2.9)); } else p1.position.y = 0;
    // coins
    for (const c of coins) {
      if (!c.mesh.visible) continue;
      c.life -= dt; c.v.y -= 9 * dt; c.mesh.position.addScaledVector(c.v, dt); c.mesh.rotation.y += dt * 12;
      if (c.mesh.position.y < 0.05) { c.mesh.position.y = 0.05; c.v.y *= -0.35; c.v.x *= 0.6; c.v.z *= 0.6; }
      if (c.life <= 0) c.mesh.visible = false;
    }
    // sign: pops in, floats up, fades out after ~1.3s
    const sa = t - signAt;
    if (sign.visible) {
      if (sa > 1.3) sign.visible = false;
      else {
        sign.position.copy(world.localToWorld(tmpV.copy(signPos))).y += sa * 0.35;
        sign.quaternion.copy(camera.quaternion);
        sign.scale.setScalar(Math.min(1, sa / 0.15) * (narrow ? 1.25 : 1));
        sign.material.opacity = sa < 1 ? 1 : 1 - (sa - 1) / 0.3;
      }
    }
  }

  /* ----- camera fit: keep the whole floor in view at any aspect ----- */
  const look = new Vector3(0, 0.75, 0);
  function fit(aspect) {
    const vfov = camera.fov * Math.PI / 180, hfov = 2 * Math.atan(Math.tan(vfov / 2) * aspect);
    const needW = (FW + 0.5) / 2 / Math.tan(hfov / 2), needH = (narrow ? 4.8 : 3.4) / 2 / Math.tan(vfov / 2);
    const dist = (Math.max(needW, needH) + FD / 2) * 0.9;
    camera.position.set(0, dist * 0.42 + 0.6, dist);
    camera.lookAt(look);
  }

  let time = 0;
  function update(t, dt) {
    time = t;
    const aspect = canvas.width / Math.max(1, canvas.height);
    if (narrow !== aspect < 1.7) layout(aspect < 1.7);
    fit(aspect);
    const k = Math.min(1, dt * 4);
    const idle = !tilted && small ? Math.sin(t * 0.5) * 0.35 : 0;
    curX += (aimX + idle - curX) * k; curY += (aimY - curY) * k; scrollCur += (scrollAim - scrollCur) * Math.min(1, dt * 6);
    world.rotation.y = curX * 0.22 + scrollCur * 0.28;
    world.rotation.x = curY * 0.05 - scrollCur * 0.05;
    world.position.y = -scrollCur * 0.25;
    for (const it of items) {
      const want = hover === it.id ? 1 : 0; it.h += (want - it.h) * Math.min(1, dt * 8);
      const pk = it.pop ? (t - it.pop) / 0.7 : 2, pop = pk >= 0 && pk < 1 ? Math.sin(pk * Math.PI) : 0;
      it.lift.position.y = 0.38 + it.h * 0.28 + pop * 0.7 + Math.sin(t * 1.3 + it.phase) * 0.03;
      it.spin += dt * (2.6 * it.h + pop * 16);
      it.model.rotation.y = it.base + Math.sin(t * 0.5 + it.phase) * 0.3 * (1 - it.h) + it.spin;
      it.lift.scale.setScalar(1 + it.h * 0.12);
      it.ring.material.opacity = it.h * 0.9;
    }
    hub(t, dt);
    cab.userData.tick && cab.userData.tick(t);
    return true;
  }

  // the floor lives in its own night-time window on the page, so it is lit the same in both themes
  function theme() {
    const dark = true, T = { sky: 0xb9a8ff, ground: 0x15112b, hemi: 1.35, sun: 0xffe6f2, sunI: 1.45, shadow: 0.42 };
    hemi.color.set(T.sky); hemi.groundColor.set(T.ground); hemi.intensity = T.hemi;
    sun.color.set(T.sun); sun.intensity = T.sunI;
    glowA.intensity = glowB.intensity = dark ? 7 : 0;
    neonMat.color.set(dark ? C.lime : C.ink);
    pageShadow.material.opacity = T.shadow;
  }

  const view = stage.addView({
    canvas, kind: 'custom', maxDpr: 1.5, fps: 30,
    onReady: () => canvas.parentElement.classList.add('is-3d'), onFail: () => canvas.parentElement.classList.remove('is-3d'),
    custom: { scene, camera, update, theme }
  });
  return {
    view,
    // a still frame for the fallback images (tools/stills): resting pose, no scroll or pointer
    freeze() { aimX = aimY = curX = curY = scrollAim = scrollCur = 0; tilted = true; view.active = false; update(0.3, 1); world.rotation.set(0, 0, 0); world.position.y = 0; view.renderOnce(); },
    dispose() { view.dispose(); removeEventListener('pointermove', onMove); removeEventListener('scroll', onScroll); removeEventListener('deviceorientation', onTilt); }
  };
}
