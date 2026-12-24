/* One shared WebGL renderer for the whole site.
   Each "view" (the hero cabinet, the model on a project page, a cartridge thumbnail) owns a
   plain 2D <canvas>. The single renderer draws the view's scene into the top-left corner of its
   own off-DOM canvas (scissored), and the result is copied into the view's canvas. That keeps
   exactly one WebGL context no matter how many models are on screen, and works inside <dialog>s
   (top layer) where a fixed full-page canvas could not.

   Budget rules: device pixel ratio capped at 2 (1.5 on small/touch screens), and the render
   loop only runs while at least one view is active (visible on screen, tab visible). */
import { WebGLRenderer, Scene, PerspectiveCamera, HemisphereLight, DirectionalLight, PointLight, Mesh, PlaneGeometry, ShadowMaterial, PCFShadowMap, MathUtils } from '../../vendor/three.custom.js';
import { BUILDERS as MODELS, normalize } from './models.js';
import { PROPS } from './props.js';
const BUILDERS = { ...MODELS, ...PROPS };

const Motion = window.Motion;
const small = () => matchMedia('(pointer: coarse), (max-width: 760px)').matches;
const maxDpr = () => Math.min(window.devicePixelRatio || 1, small() ? 1.5 : 2);
const isDark = () => document.documentElement.dataset.theme === 'dark';
/* Lighting follows the site theme: daylight in light mode; in dark mode the arcade is "after
   hours": dimmer, cooler fill, a pink rim light, and the screens and marquees glow by contrast. */
export const THEME = {
  light: { sky: 0xfff6e6, ground: 0x5b4a9e, hemi: 2.2, sun: 0xffffff, sunI: 2.0, rim: 0, shadow: 0.16 },
  dark: { sky: 0xb9a8ff, ground: 0x15112b, hemi: 1.15, sun: 0xffe6f2, sunI: 1.25, rim: 5, shadow: 0.34 }
};

let stage = null;
export function getStage() {
  if (stage) return stage;
  let renderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power', preserveDrawingBuffer: false });
  } catch (e) { return null; }
  renderer.setPixelRatio(1);
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = false;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap;
  const glCanvas = renderer.domElement;
  let W = 1, H = 1;
  const views = new Set();
  let raf = 0, last = 0, lost = false;

  function ensure(w, h) {
    if (w <= W && h <= H) return;
    W = Math.max(W, w); H = Math.max(H, h);
    renderer.setSize(W, H, false);
  }
  function draw(v) {
    const w = v.canvas.width, h = v.canvas.height;
    if (!w || !h || lost) return;
    ensure(w, h);
    renderer.setViewport(0, H - h, w, h); renderer.setScissor(0, H - h, w, h); renderer.setScissorTest(true);
    renderer.clear();
    v.camera.aspect = w / h; v.camera.updateProjectionMatrix();
    renderer.render(v.scene, v.camera);
    v.ctx.clearRect(0, 0, w, h);
    v.ctx.drawImage(glCanvas, 0, 0, w, h, 0, 0, w, h);
    if (!v.ready) { v.ready = true; v.onReady && v.onReady(); }
  }
  function loop(t) {
    raf = 0;
    const dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
    let any = false;
    // a full-screen dialog (a project page, the arcade) hides the page behind it: only the views
    // inside the open dialog are drawn, so the hero floor never renders under the arcade
    const modal = document.querySelector('dialog[open]');
    for (const v of views) {
      if (!v.active) continue;
      any = true;
      if (modal && !modal.contains(v.canvas)) continue;
      // a view can ask for a lower frame rate (the hero floor runs at 30fps)
      v.acc += dt; if (v.minDt && v.acc < v.minDt) continue;
      const step = Math.min(0.05, v.acc); v.acc = 0;
      v.time += step;
      const keep = v.update(v.time, step);
      if (v.model && v.model.userData.tick) v.model.userData.tick(v.time);
      draw(v);
      if (keep === false) v.active = false; // a view can ask to stop (e.g. thumbnail settled)
    }
    if (any) raf = requestAnimationFrame(loop); else last = 0;
  }
  function kick() { if (!raf && !lost) raf = requestAnimationFrame(loop); }

  glCanvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault(); lost = true; cancelAnimationFrame(raf); raf = 0;
    views.forEach(v => { v.ready = false; v.onFail && v.onFail(); });
  });

  /* addView({ canvas, model, kind, onReady, onFail })
     kind: 'hero'  tilts toward the mouse, sways on touch
           'spin'  slow continuous rotation (project pages)
           'prop'  the section props: alive while on screen, swaying a little; a full turn on arrival and on a tap
           'thumb' a still; spins while hovered/focused, then settles back and stops
     custom: { scene, camera, update(t, dt) -> bool } supplies its own scene (the #arcade room) */
  function addView(opt) {
    const canvas = opt.canvas;
    const v = {
      canvas, ctx: canvas.getContext('2d'), kind: opt.kind || 'spin', time: 0, ready: false, active: false,
      onReady: opt.onReady, onFail: opt.onFail, visible: false, hover: false, wantSpin: false, acc: 0, minDt: opt.fps ? 1 / opt.fps - 0.004 : 0
    };
    v.scene = new Scene();
    v.hemi = new HemisphereLight(0xfff6e6, 0x5b4a9e, 2.2); v.scene.add(v.hemi);
    const sun = v.sun = new DirectionalLight(0xffffff, 2.0); sun.position.set(2.5, 4, 3); v.scene.add(sun);
    // soft contact shadow on an invisible floor, so the models sit on the page
    sun.castShadow = true; sun.shadow.mapSize.set(v.kind === 'thumb' || v.kind === 'prop' ? 512 : 1024, v.kind === 'thumb' || v.kind === 'prop' ? 512 : 1024);
    Object.assign(sun.shadow.camera, { left: -(opt.size || 2), right: opt.size || 2, top: 2, bottom: -2, near: 0.5, far: 12 });
    sun.shadow.radius = 5; sun.shadow.bias = -0.0008;
    v.ground = new Mesh(new PlaneGeometry(12, 8), new ShadowMaterial({ color: 0x1b1633, opacity: 0.16 }));
    v.ground.rotation.x = -Math.PI / 2; v.ground.receiveShadow = true; v.scene.add(v.ground);
    v.rim = new PointLight(0xff8fc7, 0, 9, 1.6); v.rim.position.set(-2.4, 2.6, -1.6); v.scene.add(v.rim);
    v.camera = new PerspectiveCamera(v.kind === 'hero' ? 26 : 30, 1, 0.1, 50);
    v.pivot = null; v.model = null;
    if (opt.custom) { v.scene = opt.custom.scene; v.camera = opt.custom.camera; }
    v.applyTheme = () => {
      const T = isDark() ? THEME.dark : THEME.light;
      if (opt.custom) { opt.custom.theme && opt.custom.theme(isDark(), T); return; }
      v.hemi.color.set(T.sky); v.hemi.groundColor.set(T.ground); v.hemi.intensity = T.hemi;
      v.sun.color.set(T.sun); v.sun.intensity = T.sunI; v.rim.intensity = T.rim; v.ground.material.opacity = T.shadow;
    };
    v.applyTheme();

    v.setModel = (id) => {
      if (v.pivot) v.scene.remove(v.pivot);
      v.id = id;
      v.model = normalize(BUILDERS[id](), opt.size || 2);
      // a pivot so interaction rotates the model around its own centre line
      v.pivot = v.model; v.scene.add(v.pivot);
      const hgt = v.model.userData.height;
      const dist = opt.dist || (v.kind === 'hero' ? 5.7 : 5.1); // frames a 2-unit model with a small margin
      const target = [0, hgt / 2, 0];
      v.camera.position.set(dist * (opt.front ? 0 : 0.42), hgt / 2 + dist * 0.28, dist * (opt.front ? 0.96 : 0.86));
      v.camera.lookAt(...target);
      v.base = opt.front ? 0 : v.kind === 'hero' ? -0.38 : v.kind === 'prop' ? 0.1 : -0.5;
      v.pivot.rotation.y = v.base;
      v.time = 0;
      v.ready = false;
      v.renderOnce();
    };

    // interaction state
    let tx = 0, ty = 0, cx = 0, cy = 0, touchUntil = 0;
    if (v.kind === 'hero') {
      v.onPointer = (e) => {
        const r = canvas.getBoundingClientRect();
        const nx = ((e.clientX - (r.left + r.width / 2)) / innerWidth) * 2, ny = ((e.clientY - (r.top + r.height / 2)) / innerHeight) * 2;
        tx = MathUtils.clamp(nx, -1, 1); ty = MathUtils.clamp(ny, -1, 1);
        if (e.pointerType === 'touch') touchUntil = v.time + 2.5;
      };
      addEventListener('pointermove', v.onPointer, { passive: true });
      canvas.addEventListener('pointerdown', v.onPointer, { passive: true });
    }
    // project pages: drag to turn (with inertia), lean toward the pointer, slow spin otherwise
    let vel = 0, drag = null, ax = 0, ay = 0, lx = 0, ly = 0;
    if (v.kind === 'spin') {
      canvas.addEventListener('pointerdown', (e) => {
        drag = { x: e.clientX, id: e.pointerId }; vel = 0; canvas.setPointerCapture(e.pointerId);
        canvas.parentElement.classList.add('is-drag'); v.onDragStart && v.onDragStart();
      });
      canvas.addEventListener('pointermove', (e) => {
        const r = canvas.getBoundingClientRect();
        ax = ((e.clientX - r.left) / r.width) * 2 - 1; ay = ((e.clientY - r.top) / r.height) * 2 - 1;
        if (drag && v.pivot) { const dx = e.clientX - drag.x; drag.x = e.clientX; v.pivot.rotation.y += dx * 0.012; vel = dx * 0.012; }
      });
      const up = () => { drag = null; canvas.parentElement.classList.remove('is-drag'); };
      canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
      canvas.addEventListener('pointerleave', () => { ax = ay = 0; });
    }
    // card stickers: one full turn when the Work section arrives (staggered by the page)
    let intro = null;
    v.intro = (delay = 0) => { intro = { at: v.time + delay }; v.active = v.visible; if (v.active) kick(); };
    const touchy = small();
    v.update = (t, dt) => {
      const p = v.pivot; if (!p) return false;
      if (v.kind === 'hero') {
        // on touch screens, sway gently on its own; a touch nudges it toward the finger
        const idle = touchy && t > touchUntil;
        const gx = idle ? Math.sin(t * 0.7) * 0.5 : tx, gy = idle ? Math.sin(t * 0.5) * 0.25 : ty;
        cx += (gx - cx) * Math.min(1, dt * 4); cy += (gy - cy) * Math.min(1, dt * 4);
        p.rotation.y = v.base + cx * 0.5; p.rotation.x = cy * 0.12;
        return true;
      }
      if (v.kind === 'spin') {
        if (!drag) { p.rotation.y += vel + dt * 0.35; vel *= 0.94; }
        lx += (ax - lx) * Math.min(1, dt * 4); ly += (ay - ly) * Math.min(1, dt * 4);
        p.rotation.x = ly * 0.1; p.rotation.z = -lx * 0.05;
        return true;
      }
      if (v.kind === 'prop') {
        let turn = 0;
        if (intro) { const k = (t - intro.at) / 1.0; if (k >= 1) intro = null; else if (k > 0) turn = (1 - Math.pow(1 - k, 3)) * Math.PI * 2; }
        p.rotation.y = v.base + turn + Math.sin(t * 0.55) * (opt.front ? 0.07 : 0.32);
        return true;
      }
      if (intro) {
        const k = (t - intro.at) / 0.9;
        if (k < 0) return true;
        if (k < 1) { const e = 1 - Math.pow(1 - k, 3); p.rotation.y = v.base + e * Math.PI * 2; p.position.y = Math.sin(k * Math.PI) * 0.25; return true; }
        intro = null; p.rotation.y = v.base; p.position.y = 0;
      }
      // thumb: spin while hovered; afterwards ease back to the resting angle and stop
      if (v.hover) { p.rotation.y += dt * 1.6; return true; }
      const full = Math.PI * 2;
      let d = ((p.rotation.y - v.base) % full + full) % full; if (d > Math.PI) d -= full;
      if (Math.abs(d) < 0.01) { p.rotation.y = v.base; return false; }
      p.rotation.y -= d * Math.min(1, dt * 6);
      return true;
    };
    if (opt.custom) v.update = opt.custom.update;
    v.renderOnce = () => { if ((v.pivot || opt.custom) && v.canvas.width) draw(v); };
    v.setHover = (on) => { v.hover = on; v.active = v.visible; if (v.active) kick(); };

    const resize = () => {
      const r = canvas.getBoundingClientRect(), d = Math.min(maxDpr(), opt.maxDpr || 3);
      const w = Math.round(r.width * d), h = Math.round(r.height * d);
      if (w && h && (w !== canvas.width || h !== canvas.height)) { canvas.width = w; canvas.height = h; v.renderOnce(); }
    };
    v.ro = new ResizeObserver(resize); v.ro.observe(canvas); resize();
    v.unwatch = Motion.watchVisible(canvas, (vis) => {
      v.visible = vis;
      if (v.kind === 'thumb') { v.active = vis && v.hover; if (vis && !v.ready) v.renderOnce(); }
      else v.active = vis;
      if (v.active) kick();
    });
    v.dispose = () => {
      views.delete(v); v.ro.disconnect(); v.unwatch();
      if (v.onPointer) { removeEventListener('pointermove', v.onPointer); canvas.removeEventListener('pointerdown', v.onPointer); }
    };
    views.add(v);
    if (opt.model) v.setModel(opt.model);
    return v;
  }

  // follow the theme toggle
  new MutationObserver(() => views.forEach(v => { v.applyTheme(); v.renderOnce(); }))
    .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  stage = { addView, renderer };
  return stage;
}
