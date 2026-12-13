/* Shared motion module for the whole site.
   Motion here is decoration only: every element is fully visible and usable without this file,
   without WebGL, and under prefers-reduced-motion. Durations/easings mirror the CSS tokens in
   index.html (:root --ease-out, --dur-*), so CSS and JS animations feel the same.
   Loaded as a classic script before the page script; exposes window.Motion. */
(function () {
  'use strict';
  const root = document.documentElement;
  const mq = matchMedia('(prefers-reduced-motion: reduce)');
  // ?nomotion=1 is a manual "animations off" switch, handy for testing and for people who want it
  const forcedOff = /[?&]nomotion=1\b/.test(location.search);
  if (forcedOff) root.classList.add('no-motion');

  const Motion = {
    tokens: {
      ease: 'cubic-bezier(.2,.8,.2,1)',
      easeInOut: 'cubic-bezier(.65,0,.35,1)',
      fast: 150, med: 350, slow: 600, stagger: 60, rise: 14
    },
    get reduced() { return forcedOff || mq.matches; },
    onReducedChange(fn) { mq.addEventListener('change', () => fn(Motion.reduced)); }
  };

  /* ---------- scroll reveal: fade + slight rise, staggered children ---------- */
  // .reveal      -> the element itself fades up once
  // .stag        -> its children fade up one after another (index in --i)
  // Hidden state is only applied by CSS under html.js and when motion is allowed, so without JS
  // or with reduced motion everything is visible from the start.
  function indexChildren(el) { [...el.children].forEach((k, i) => k.style.setProperty('--i', Math.min(i, 12))); }
  let io = null;
  function show(el) {
    el.classList.add('in');
    if (el.classList.contains('stag')) {
      // drop the animation afterwards so hover transforms are not fighting fill-mode
      setTimeout(() => el.classList.add('done'), Motion.tokens.slow + Motion.tokens.stagger * 12 + 100);
    }
  }
  Motion.reveal = function (scope) {
    const els = (scope || document).querySelectorAll('.reveal:not(.in), .stag:not(.in)');
    els.forEach(el => { if (el.classList.contains('stag')) indexChildren(el); });
    if (Motion.reduced || !('IntersectionObserver' in window)) { els.forEach(show); return; }
    io = io || new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { io.unobserve(e.target); show(e.target); }
    }), { threshold: 0.08, rootMargin: '0px 0px -6% 0px' });
    els.forEach(el => io.observe(el));
  };
  Motion.restagger = indexChildren;

  /* ---------- View Transitions with a CSS fade fallback ---------- */
  // Motion.transition(update) runs `update` (a DOM change such as opening a dialog) inside
  // document.startViewTransition when supported and motion is allowed. Without support, the
  // CSS fallback (dialog fade keyframes) runs instead. Returns a promise for when it is done.
  Motion.transition = function (update) {
    if (Motion.reduced || !document.startViewTransition) { update(); return Promise.resolve(); }
    root.classList.add('vt');
    let t;
    try { t = document.startViewTransition(update); } catch (e) { root.classList.remove('vt'); update(); return Promise.resolve(); }
    // a transition interrupted by a newer one rejects these promises; that is expected
    t.ready.catch(() => {}); t.updateCallbackDone.catch(() => {});
    return t.finished.catch(() => {}).finally(() => root.classList.remove('vt'));
  };

  /* ---------- visibility helpers used by the canvases ---------- */
  // whenNear(el, cb, margin): call cb once when el comes within `margin` of the viewport
  Motion.whenNear = function (el, cb, margin) {
    if (!('IntersectionObserver' in window)) { cb(); return; }
    const o = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { o.disconnect(); cb(); } }, { rootMargin: margin || '300px' });
    o.observe(el);
  };
  // watchVisible(el, cb): cb(true/false) whenever el enters/leaves the viewport or the tab hides
  Motion.watchVisible = function (el, cb) {
    let inView = false;
    const emit = () => cb(inView && !document.hidden);
    const o = new IntersectionObserver(es => { inView = es[es.length - 1].isIntersecting; emit(); });
    o.observe(el);
    document.addEventListener('visibilitychange', emit);
    return () => { o.disconnect(); document.removeEventListener('visibilitychange', emit); };
  };

  /* ---------- run decoration after the page has loaded and the main thread is idle ---------- */
  Motion.afterLoad = function (cb) {
    const idle = () => (window.requestIdleCallback ? requestIdleCallback(cb, { timeout: 1500 }) : setTimeout(cb, 200));
    if (document.readyState === 'complete') idle(); else addEventListener('load', idle, { once: true });
  };

  /* ---------- ambient canvas: slow drifting pixel stars ---------- */
  // Low contrast, behind the hero only. Paused when off-screen or the tab is hidden; never runs
  // with reduced motion (the canvas stays empty and CSS hides it).
  Motion.stars = function (canvas) {
    if (!canvas || !canvas.getContext) return;
    const ctx = canvas.getContext('2d');
    let w = 0, h = 0, dpr = 1, stars = [], raf = 0, running = false, last = 0;
    const N = () => Math.round(Math.min(70, (w * h) / 16000));
    const night = canvas.hasAttribute('data-night'); // on a night-time background: light stars, a bit brighter
    function color() {
      const dark = night || root.dataset.theme === 'dark';
      return dark ? ['255,243,218', '182,242,60', '98,200,255'] : ['27,22,51', '139,92,246', '255,90,54'];
    }
    function resize() {
      const r = canvas.getBoundingClientRect();
      dpr = Math.min(devicePixelRatio || 1, 2); w = r.width; h = r.height;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      const n = N();
      while (stars.length < n) stars.push({ x: Math.random() * w, y: Math.random() * h, s: Math.random() < 0.2 ? 3 : 2, v: 4 + Math.random() * 8, p: Math.random() * 6.28, c: Math.random() < 0.75 ? 0 : 1 + (Math.random() < 0.5 ? 1 : 0) });
      stars.length = n;
    }
    function frame(t) {
      if (!running) return;
      raf = requestAnimationFrame(frame);
      // the drift is slow, so ~30fps is plenty and halves the main-thread cost
      if (last && t - last < 32) return;
      const dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
      const cols = color();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      for (const s of stars) {
        s.y -= s.v * dt; s.x += s.v * 0.35 * dt; s.p += dt * 0.8;
        if (s.y < -4) { s.y = h + 4; s.x = Math.random() * w; }
        if (s.x > w + 4) s.x = -4;
        const a = (s.c ? 0.16 : 0.12) * (night ? 3 : 1) * (0.55 + 0.45 * Math.sin(s.p));
        ctx.fillStyle = `rgba(${cols[s.c]},${a.toFixed(3)})`;
        // snap to whole CSS pixels so the stars stay crisp "pixels"
        ctx.fillRect(Math.round(s.x), Math.round(s.y), s.s, s.s);
      }
    }
    function set(on) {
      on = on && !Motion.reduced;
      if (on === running) return;
      running = on; last = 0;
      if (on) { resize(); raf = requestAnimationFrame(frame); }
      else { cancelAnimationFrame(raf); ctx.clearRect(0, 0, canvas.width, canvas.height); }
    }
    let visible = false, ready = false;
    // start only once the page has loaded and gone idle, so the stars never compete with first paint
    Motion.afterLoad(() => { ready = true; set(visible); });
    Motion.watchVisible(canvas, v => { visible = v; if (ready) set(v); });
    Motion.onReducedChange(() => set(visible));
    let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => running && resize(), 150); });
  };

  window.Motion = Motion;
})();
