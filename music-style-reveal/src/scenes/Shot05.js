/* SHOT 05 (26.0-37.0s) — פותחים מיתוג חדש
   Black. A blue light far away. The Hebrew line opens the moment, then the official MS logo emerges
   from the dark, hits on the drop (28.0s), the camera approaches, orbits to show its depth, and settles
   on a static hero frame held to the end. */
(function () {
  const { el, f, seg, lerp, kf, clamp, eExpoOut, eOut3, eIO2, eIO3 } = MS;
  const T0 = 26.0, DUR = 11.0, DROP = 2.0;
  const scene = el("div", "scene full s5", document.getElementById("world"));
  scene.id = "s5";
  const far = el("div", "s5-far", scene);
  const rays = el("div", "full s5-rays", scene);
  const bokeh = el("div", "full s5-bokeh", scene);
  for (let i = 0; i < 34; i++) {
    const b = el("div", "bk" + (i % 6 === 0 ? " g" : ""), bokeh);
    const s = 14 + MS.hash(i + 3) * 70;
    b.style.cssText += ";left:" + f(MS.hash(i) * 1920) + "px;top:" + f(MS.hash(i + 50) * 1080) + "px;width:" + f(s) + "px;height:" + f(s) + "px;filter:blur(" + f(4 + MS.hash(i + 9) * 12) + "px);opacity:" + f(0.15 + MS.hash(i + 21) * 0.45, 2);
  }
  const he = el("div", "s5-he", scene, "פותחים מיתוג חדש");
  const view = el("div", "full s5-view", scene);
  const cam = el("div", "s5-cam", view);
  const logo = MS.logo3d(cam, { height: 780, depth: 36, slices: 16 });
  const refl = el("div", "s5-refl", view);
  const reflIn = el("div", "s5-refl-in", refl);
  el("div", "s5-refl-art", reflIn);
  const horizon = el("div", "s5-horizon", scene);

  function render(T) {
    const t = T - T0;
    const on = t >= 0 && t < DUR + 0.5;
    scene.style.display = on ? "block" : "none";
    if (!on) return;
    /* distant blue light */
    far.style.opacity = f(eIO2(seg(t, 0.0, 1.2)) * (0.75 + 0.25 * Math.sin(t * 9) * (1 - seg(t, 1.2, 2))), 3);
    far.style.transform = "translate(-50%,-50%) scale(" + f(lerp(0.4, 1.0, eOut3(seg(t, 0, 2.2))) + 0.6 * eExpoOut(seg(t, DROP, DROP + 0.8)), 3) + ")";
    horizon.style.opacity = f(seg(t, DROP - 0.1, DROP + 0.3), 3);
    horizon.style.transform = "translate(-50%,0) scaleX(" + f(eExpoOut(seg(t, DROP, DROP + 1.2)), 3) + ")";
    rays.style.opacity = f(0.9 * Math.exp(-(Math.max(0, t - DROP)) * 1.2) * (t >= DROP ? 1 : 0) + 0.25 * seg(t, DROP, DROP + 1), 3);
    bokeh.style.opacity = f(seg(t, DROP - 0.4, DROP + 0.6), 3);
    bokeh.style.transform = "translateX(" + f(-40 * t) + "px) scale(" + f(1 + 0.02 * t, 4) + ")";

    /* Hebrew line 0.25-1.95: letters open from the centre, then blow past the camera */
    he.style.opacity = f(seg(t, 0.08, 0.35) * (1 - seg(t, 1.8, 1.97)), 3);
    he.style.letterSpacing = f(lerp(0.12, 0.0, eOut3(seg(t, 0.08, 1.6))), 3) + "em";
    he.style.transform = "translate(-50%,-50%) scale(" + f(lerp(0.92, 1.0, eOut3(seg(t, 0.25, 1.7))) + 1.6 * Math.pow(seg(t, 1.7, 1.95), 2), 4) + ")";
    he.style.filter = "blur(" + f(5 * (1 - seg(t, 0.08, 0.5)) + 14 * seg(t, 1.7, 1.95), 2) + "px)";

    /* logo: emerges 1.2 -> hits on the drop -> approach -> orbit -> hero */
    const z = kf(t, [[1.7, -4200], [DROP, -900], [3.6, -180], [7.4, 0], [11, 40]]);
    const ry = kf(t, [[1.7, -18], [DROP, -6], [3.6, 0], [4.9, -30], [6.3, 24], [7.4, 0], [11, 0]]);
    const rx = kf(t, [[1.7, 10], [DROP, 4], [3.6, 0], [4.9, 7], [6.3, -5], [7.4, 0]]);
    const y = kf(t, [[1.7, 40], [DROP, 10], [3.6, -30], [7.4, -30]]);
    cam.style.transform = "translate3d(0," + f(y) + "px," + f(z) + "px) rotateX(" + f(rx, 3) + "deg) rotateY(" + f(ry, 3) + "deg)";
    const lit = t < DROP ? 0.25 * seg(t, 1.7, DROP) : 1;
    cam.style.opacity = f(seg(t, 1.7, 1.95), 3);
    cam.style.filter = "brightness(" + f(t < DROP ? 0.25 + 0.3 * seg(t, 1.7, DROP) : 1 + 0.9 * Math.exp(-(t - DROP) * 5), 3) + ") blur(" + f(t < DROP ? 6 * (1 - seg(t, 1.7, DROP)) : 0, 2) + "px)";
    /* chrome reflection angle follows the orbit; specular sweeps on the drop and the orbit */
    const sp = t < 4 ? lerp(110, -10, eIO3(seg(t, DROP, DROP + 1.3))) : lerp(110, -10, eIO3(seg(t, 5.0, 6.6)));
    logo.set({
      ang: 160 + ry * 2.2 + rx * 1.5,
      sp: sp, spO: t < 7.4 ? 1 : 0.9 * (1 - seg(t, 7.4, 7.6)) + seg(t, 8.6, 9.6) * (1 - seg(t, 9.7, 10.2)),
      rimB: t < DROP ? 0.8 * seg(t, 1.7, DROP) : 0.9 - 0.25 * seg(t, 7.4, 8.4) + 0.15 * Math.sin(t * 2),
      rimG: lit * (0.85 - 0.2 * seg(t, 7.4, 8.4)),
      glow: lit * (0.5 + 0.2 * Math.exp(-(Math.max(0, t - DROP)) * 2)),
      art: 0.0,
    });
    if (t >= 8.6) logo.set({ ang: 160, sp: lerp(110, -10, eIO3(seg(t, 8.6, 10.1))), spO: 1 - seg(t, 10.0, 10.4), rimB: 0.68, rimG: 0.65, glow: 0.55, art: 0 });
    /* floor reflection (the logo's own silhouette, flipped, fading) */
    refl.style.opacity = f(0.32 * seg(t, DROP, DROP + 1.2), 3);
    reflIn.style.transform = "translate3d(0," + f(-y) + "px," + f(z) + "px) rotateY(" + f(ry, 3) + "deg)";
  }
  MS.scenes.push({ name: "Shot05", start: T0, dur: DUR, render });
  MS.flashes.push([T0 + DROP, 0.16]);
  MS.shakes.push([T0 + DROP, 26]);
})();
