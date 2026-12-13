/* #arcade: a small 3D room with one cabinet per project. Loaded only when the #arcade route opens
   and 3D is allowed. The page script owns the accessible controls (prev/next/open buttons, live
   label, "Skip to projects"); this module only draws the room, moves the camera and reports
   clicks on cabinets. Rendered through the site's one shared renderer. */
import { Scene, PerspectiveCamera, HemisphereLight, DirectionalLight, SpotLight, PointLight, Mesh, PlaneGeometry, MeshLambertMaterial, MeshBasicMaterial, CanvasTexture, NearestFilter, SRGBColorSpace, RepeatWrapping, Vector2, Vector3, Raycaster, Group } from '../../vendor/three.custom.js';
import { cabinet, C, normalize } from './models.js';

function pixTex(w, h, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new CanvasTexture(c); t.magFilter = t.minFilter = NearestFilter; t.generateMipmaps = false; t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(rx, ry); return t;
}
// split a title into screen lines of at most 13 characters
function lines(title) {
  const out = []; let cur = '';
  for (const w of title.toUpperCase().split(' ')) { if ((cur + ' ' + w).trim().length > 13) { out.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); }
  if (cur) out.push(cur); return out.slice(0, 2);
}

/* projects: [{ id, title, color }], onPick(index) when a cabinet is clicked */
export function createArcade(stage, canvas, projects, onPick) {
  const scene = new Scene();
  const hemi = new HemisphereLight(0xfff6e6, 0x3b2f7a, 1.5); scene.add(hemi);
  const sun = new DirectionalLight(0xffffff, 1.1); sun.position.set(3, 9, 6); scene.add(sun);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 30 });
  sun.shadow.radius = 4; sun.shadow.bias = -0.0006;
  // a stage spotlight that follows the selected cabinet, plus two coloured fills
  const spot = new SpotLight(0xfff1d8, 200, 16, 0.36, 0.5, 1); spot.castShadow = true; spot.shadow.mapSize.set(1024, 1024);
  scene.add(spot, spot.target);
  const fillA = new PointLight(0xff8fc7, 8, 16, 1.2); fillA.position.set(-6, 4, 2);
  const fillB = new PointLight(0x62c8ff, 8, 16, 1.2); fillB.position.set(6, 4, 2); scene.add(fillA, fillB);
  const camera = new PerspectiveCamera(42, 1, 0.1, 80);

  // floor: pixel checker carpet; back wall: dark with pixel stars
  const floor = new Mesh(new PlaneGeometry(40, 40), new MeshLambertMaterial({ map: pixTex(8, 8, (g) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#2b1a5e' : '#3a2678'; g.fillRect(x, y, 1, 1); } g.fillStyle = C.pink; g.fillRect(1, 1, 1, 1); g.fillStyle = C.lime; g.fillRect(5, 4, 1, 1); }, 20, 20) }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const wall = new Mesh(new PlaneGeometry(60, 18), new MeshBasicMaterial({ map: pixTex(32, 16, (g, w, h) => { g.fillStyle = '#15112b'; g.fillRect(0, 0, w, h); for (let i = 0; i < 18; i++) { g.fillStyle = ['#fff3da', '#62c8ff', '#ff8fc7'][i % 3]; g.fillRect((i * 13) % w, (i * 7) % h, 1, 1); } }, 6, 2) }));
  wall.position.set(0, 9, -9); scene.add(wall);

  // cabinets on an arc facing the middle of the room
  const R = 8, spread = 1.5, cabs = [];
  projects.forEach((p, i) => {
    const a = -spread / 2 + spread * (i / Math.max(1, projects.length - 1));
    const cab = normalize(cabinet({ marquee: p.title.toUpperCase(), lines: lines(p.title), side: p.color, door: C.red, top: C.yellow }), 2.1);
    const holder = new Group(); holder.add(cab);
    holder.position.set(Math.sin(a) * R, 0, -Math.cos(a) * R + R - 3);
    holder.lookAt(0, 0, R - 3 + 4); // face the room centre (slightly in front)
    holder.userData.index = i; holder.userData.tick = cab.userData.tick;
    scene.add(holder); cabs.push(holder);
  });

  // camera: stands in front of the current cabinet and glides to the next one
  let cur = 0, from = 0, to = 0, k = 1;
  const pose = (i) => {
    const h = cabs[i], dir = new Vector3(0, 0, 1).applyQuaternion(h.quaternion);
    return { pos: h.position.clone().add(dir.multiplyScalar(4.4)).add(new Vector3(0, 1.75, 0)), look: h.position.clone().add(new Vector3(0, 1.05, 0)) };
  };
  const look = new Vector3(), mid = new Vector3(), tmp = new Vector3();
  function place(t) {
    const a = pose(from), b = pose(to), e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    // a quadratic curve through a point pulled back toward the room centre, so the camera glides
    // around the arc instead of cutting through it
    mid.lerpVectors(a.pos, b.pos, 0.5); mid.z += a.pos.distanceTo(b.pos) * 0.35; mid.y += 0.3;
    const u = 1 - e;
    camera.position.set(0, 0, 0).addScaledVector(a.pos, u * u).addScaledVector(mid, 2 * u * e).addScaledVector(b.pos, e * e);
    look.lerpVectors(a.look, b.look, e); camera.lookAt(look);
    // the spotlight lands on the cabinet we are heading to
    tmp.copy(b.look); spot.target.position.lerp(tmp, Math.min(1, 0.08 + e));
    spot.position.set(spot.target.position.x, 7.5, spot.target.position.z + 2.5);
  }
  place(1);

  const view = stage.addView({
    canvas, kind: 'custom', onReady: () => canvas.parentElement.classList.add('is-3d'), onFail: () => canvas.parentElement.classList.remove('is-3d'),
    custom: {
      scene, camera,
      update(t, dt) {
        if (k < 1) { k = Math.min(1, k + dt / 0.7); place(k); }
        // every screen blinks; the selected cabinet bobs gently, the others sway a touch
        cabs.forEach((c, i) => { c.userData.tick && c.userData.tick(t + i * 0.37); c.children[0].position.y = i === cur ? Math.sin(t * 2) * 0.04 + 0.05 : 0; });
        return true;
      },
      theme(dark) {
        hemi.intensity = dark ? 0.55 : 0.95; sun.intensity = dark ? 0.25 : 0.6;
        fillA.intensity = fillB.intensity = dark ? 14 : 6; spot.intensity = dark ? 260 : 200;
      }
    }
  });

  // click a cabinet: the current one opens, another one becomes current
  const ray = new Raycaster(), ndc = new Vector2();
  let down = null;
  canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
  canvas.addEventListener('pointerup', (e) => {
    if (!down) return; const dx = e.clientX - down.x, dy = e.clientY - down.y; down = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { onPick(cur + (dx < 0 ? 1 : -1), false); return; } // swipe
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(cabs, true)[0];
    if (!hit) return;
    let o = hit.object; while (o && o.userData.index === undefined) o = o.parent;
    if (o) onPick(o.userData.index, o.userData.index === cur);
  });

  return {
    go(i) { i = (i + cabs.length) % cabs.length; if (i === cur) return; from = cur; to = cur = i; k = 0; },
    dispose() { view.dispose(); }
  };
}
