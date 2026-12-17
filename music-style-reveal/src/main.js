/* Master timeline: one paused GSAP timeline, seeked frame by frame by HyperFrames.
   Shots 01-05 render as pure functions of the global time; global layers add the cross-cut wipe,
   impact flashes and camera shake. */
(function () {
  const { el, f, fx } = MS;
  const DUR = 37.0;
  const overlay = document.getElementById("overlay");
  const wipes = MS.globalWipes.map((w) => MS.createWipe(overlay, w));
  const world = document.getElementById("world");
  const flashEl = document.getElementById("flash");

  function render(t) {
    MS.scenes.forEach((s) => s.render(t));
    wipes.forEach((w) => w.render(t));
    let fl = 0;
    MS.flashes.forEach((q) => { const a = Array.isArray(q) ? q : [q, 0.12]; fl = Math.max(fl, fx.flash(t, a[0], Array.isArray(q) ? a[1] : 0.05) * (Array.isArray(q) ? 0.55 : 0.2)); });
    flashEl.style.opacity = f(fl, 3);
    let sx = 0, sy = 0, sr = 0;
    MS.shakes.forEach((q) => { const s = fx.shake(t, q[0], q[1], 0.5); sx += s.x; sy += s.y; sr += s.r; });
    world.style.transform = "translate(" + f(sx) + "px," + f(sy) + "px) rotate(" + f(sr, 3) + "deg)";
  }
  const tl = gsap.timeline({ paused: true });
  render(0);
  tl.to({ v: 0 }, { v: 1, duration: DUR, ease: "none", onUpdate: () => render(tl.time()) }, 0);
  MS.timeline = tl;
  window.__render = render;
})();
