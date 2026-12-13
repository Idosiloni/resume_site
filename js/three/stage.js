/* One shared WebGL renderer for the whole site.
   Each "view" (the hero cabinet, the model on a project page, a cartridge thumbnail) owns a
   plain 2D <canvas>. The single renderer draws the view's scene into the top-left corner of its
   own off-DOM canvas (scissored), and the result is copied into the view's canvas. That keeps
   exactly one WebGL context no matter how many models are on screen, and works inside <dialog>s
   (top layer) where a fixed full-page canvas could not.

   Budget rules: device pixel ratio capped at 2 (1.5 on small/touch screens), and the render
   loop only runs while at least one view is active (visible on screen, tab visible). */
import { WebGLRenderer, Scene, PerspectiveCamera, HemisphereLight, DirectionalLight, MathUtils } from '../../vendor/three.custom.js';
import { BUILDERS, normalize } from './models.js';

const Motion = window.Motion;
const small = () => matchMedia('(pointer: coarse), (max-width: 760px)').matches;
const maxDpr = () => Math.min(window.devicePixelRatio || 1, small() ? 1.5 : 2);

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
    for (const v of views) {
      if (!v.active) continue;
      any = true;
      v.time += dt;
      const keep = v.update(v.time, dt);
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
           'thumb' a still; spins while hovered/focused, then settles back and stops
     custom: { scene, camera, update(t, dt) -> bool } supplies its own scene (the #arcade room) */
  function addView(opt) {
    const canvas = opt.canvas;
    const v = {
      canvas, ctx: canvas.getContext('2d'), kind: opt.kind || 'spin', time: 0, ready: false, active: false,
      onReady: opt.onReady, onFail: opt.onFail, visible: false, hover: false, wantSpin: false
    };
    v.scene = new Scene();
    v.scene.add(new HemisphereLight(0xfff6e6, 0x5b4a9e, 2.2));
    const sun = new DirectionalLight(0xffffff, 2.0); sun.position.set(2.5, 4, 3); v.scene.add(sun);
    v.camera = new PerspectiveCamera(v.kind === 'hero' ? 26 : 30, 1, 0.1, 50);
    v.pivot = null; v.model = null;
    if (opt.custom) { v.scene = opt.custom.scene; v.camera = opt.custom.camera; }

    v.setModel = (id) => {
      if (v.pivot) v.scene.remove(v.pivot);
      v.id = id;
      v.model = normalize(BUILDERS[id](), 2);
      // a pivot so interaction rotates the model around its own centre line
      v.pivot = v.model; v.scene.add(v.pivot);
      const hgt = v.model.userData.height;
      const dist = v.kind === 'hero' ? 5.7 : 5.1; // frames a 2-unit model with a small margin
      const target = [0, hgt / 2, 0];
      v.camera.position.set(dist * 0.42, hgt / 2 + dist * 0.28, dist * 0.86);
      v.camera.lookAt(...target);
      v.base = v.kind === 'hero' ? -0.38 : -0.5;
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
      if (v.kind === 'spin') { p.rotation.y += dt * 0.35; return true; }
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
      const r = canvas.getBoundingClientRect(), d = maxDpr();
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

  stage = { addView, renderer };
  return stage;
}
