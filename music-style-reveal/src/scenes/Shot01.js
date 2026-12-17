/* SHOT 01 (0.0-6.0s) — משהו גדול מגיע
   Black, a deep pulse, NEW x3 slams in three dimensions, the camera dives through a tunnel of
   oversized type and light streaks, then the Hebrew line lands in extruded chrome. */
(function () {
  const { el, f, kf, seg, clamp, lerp, eExpoOut, eOut3, eIO2, fx } = MS;
  const T0 = 0, DUR = 6.0;
  const scene = el("div", "scene full s1", document.getElementById("world"));
  scene.id = "s1";

  /* pulse line */
  const pulse = el("div", "s1-pulse", scene);
  /* tunnel */
  const tun = MS.tunnel(scene, "NEW");
  /* white inversion panel for NEW #2 */
  const inv = el("div", "full s1-inv", scene);
  const stage = el("div", "full s1-stage", scene);
  const cam = el("div", "full s1-cam", stage);
  const n1 = MS.extruded(cam, "NEW", { size: 330, depth: 110, slices: 22, face: "chrome", side: "steel" });
  const n2 = MS.extruded(cam, "NEW", { size: 380, depth: 120, slices: 22, face: "black", side: "white" });
  const n3 = MS.extruded(cam, "NEW", { size: 560, depth: 160, slices: 26, face: "chrome", side: "steel" });
  const scrim = el("div", "full s1-scrim", scene);
  const heStage = el("div", "full s1-stage", scene);
  const heCam = el("div", "full s1-cam", heStage);
  const he = MS.extruded(heCam, "משהו גדול מגיע", { font: "he", size: 170, depth: 46, slices: 16, face: "chrome", side: "steel" });
  const blueBar = el("div", "s1-bluebar", scene);

  function place(x, y, z, rx, ry, rz, s) {
    return "translate3d(" + f(960 + x) + "px," + f(540 + y) + "px," + f(z) + "px) rotateX(" + f(rx, 2) + "deg) rotateY(" + f(ry, 2) + "deg) rotateZ(" + f(rz, 2) + "deg) scale(" + f(s === undefined ? 1 : s, 4) + ")";
  }

  function render(T) {
    const t = T - T0;
    const on = t >= 0 && t < DUR;
    scene.style.display = on ? "block" : "none";
    if (!on) return;

    /* 0.0-1.0: the pulse, two beats */
    const pu = Math.max(fx.flash(t, 0.0, 0.35), fx.flash(t, 0.5, 0.35)) * (1 - seg(t, 0.95, 1.05));
    pulse.style.opacity = f(pu, 3);
    pulse.style.transform = "translate(-50%,-50%) scaleX(" + f(0.15 + 0.85 * eExpoOut(seg(t % 0.5, 0, 0.3)), 3) + ")";

    /* NEW #1 — straight down the lens, passes the camera */
    const z1 = kf(t, [[0.9, -7000], [1.12, 0], [1.42, 160], [1.52, 1400]]);
    n1.root.style.transform = place(0, 0, z1, 0, kf(t, [[0.9, -20], [1.12, 0], [1.5, 6]]), 0);
    n1.root.style.opacity = t > 0.88 && t < 1.5 ? "1" : "0";
    n1.root.style.filter = "blur(" + (t < 1.1 || t > 1.43 ? 6 : 0) + "px)";
    n1.setSheen(lerp(20, 80, seg(t, 1.0, 1.5)));

    /* NEW #2 — inverted (white world, black type), sweeps in from the left with a Y rotation */
    const inv2 = t >= 1.5 && t < 2.0;
    inv.style.opacity = inv2 ? "1" : "0";
    const x2 = kf(t, [[1.47, -2600], [1.6, 0], [1.92, 90], [2.02, 2600]]);
    n2.root.style.transform = place(x2, 0, 0, 0, kf(t, [[1.47, 55], [1.6, 0], [1.92, -8], [2.02, -40]]), 0);
    n2.root.style.opacity = inv2 ? "1" : "0";
    n2.root.style.filter = "blur(" + (t < 1.58 || t > 1.93 ? 8 : 0) + "px)";

    /* NEW #3 — giant, drops from above, then the camera flies through it into the tunnel */
    const y3 = kf(t, [[1.97, -1500], [2.1, 0], [2.45, 30]]);
    const z3 = kf(t, [[2.0, -400], [2.1, 0], [2.45, 120], [2.62, 1500]]);
    n3.root.style.transform = place(0, y3, z3, kf(t, [[1.97, -70], [2.1, 0], [2.6, 8]]), 0, 0);
    n3.root.style.opacity = t >= 1.97 && t < 2.6 ? "1" : "0";
    n3.root.style.filter = "blur(" + (t < 2.08 || t > 2.47 ? 7 : 0) + "px)";
    n3.setSheen(lerp(10, 90, seg(t, 2.0, 2.6)));

    /* tunnel 2.0-6.0: dolly through, roll, black/white inversions on the beat */
    const tv = t >= 2.0;
    tun.view.style.display = tv ? "block" : "none";
    if (tv) {
      tun.render(t, kf(t, [[2.0, -1800], [4.4, 4300], [6.0, 5600]]), kf(t, [[2.0, 0], [4.4, -9], [6.0, -4]]));
      const invOn = (t >= 3.0 && t < 3.12) || (t >= 3.5 && t < 3.62) || (t >= 3.75 && t < 3.85);
      tun.view.style.filter = (invOn ? "invert(1) " : "") + "brightness(" + f(1 - 0.55 * seg(t, 4.1, 4.7), 3) + ")";
      tun.view.style.opacity = f(seg(t, 2.0, 2.25) * (1 - seg(t, 5.8, 6.0)), 3);
    }

    /* Hebrew line 4.1-6.0 */
    scrim.style.opacity = f(eIO2(seg(t, 4.0, 4.6)) * (1 - seg(t, 5.85, 6.0)), 3);
    const zh = kf(t, [[4.1, -2600], [4.6, 0], [5.9, 170]]);
    he.root.style.transform = place(0, 0, zh, kf(t, [[4.1, 18], [4.6, 0], [5.9, -3]]), kf(t, [[4.1, -14], [4.6, 0], [5.9, 4]]), 0);
    he.root.style.opacity = f(seg(t, 4.08, 4.3) * (1 - seg(t, 5.82, 6.0)), 3);
    he.root.style.filter = "blur(" + f(6 * (1 - seg(t, 4.3, 4.6)), 2) + "px)";
    he.setSheen(lerp(-30, 130, eIO2(seg(t, 4.6, 5.7))));
    blueBar.style.opacity = f(eOut3(seg(t, 4.6, 4.9)) * (1 - seg(t, 5.8, 6.0)), 3);
    blueBar.style.transform = "translate(-50%,0) scaleX(" + f(eExpoOut(seg(t, 4.6, 5.4)), 3) + ")";
  }
  MS.scenes.push({ name: "Shot01", start: T0, dur: DUR, render });
  MS.flashes.push(1.12, 1.6, 2.1);
  MS.shakes.push([1.12, 18], [1.6, 14], [2.1, 26], [4.6, 10]);
})();
