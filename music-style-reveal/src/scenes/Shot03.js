/* SHOT 03 (14.0-19.0s) — OLD LOGO
   The original logo, untouched, centred on black. Slow camera push-in, a light sweep across it,
   then a metallic OLD LOGO stamp hits with a mechanical impact. The stage is shared with Shot 04. */
(function () {
  const { el, f, seg, lerp, kf, eExpoOut, eOut3, eIO2, eBackOut } = MS;
  const T0 = 14.0, DUR = 12.0; // stage lives through Shot 04 (19-26)
  const scene = el("div", "scene full s3", document.getElementById("world"));
  scene.id = "s3";
  const bg = el("div", "full s3-bg", scene);
  const cam = el("div", "full s3-cam", scene);
  const logo = el("div", "s3-logo", cam);
  const sweep = el("div", "s3-sweep", logo);
  const floor = el("div", "s3-floor", cam);
  const stamp = el("div", "s3-stamp", cam);
  el("div", "s3-stamp-tx", stamp, "OLD LOGO");
  el("div", "s3-stamp-rule t", stamp);
  el("div", "s3-stamp-rule b", stamp);

  MS.oldStage = { scene, cam, logo, stamp };

  function render(T) {
    const t = T - T0;
    const on = t >= 0 && t < DUR;
    scene.style.display = on ? "block" : "none";
    if (!on) return;
    /* push-in across Shots 03-04 */
    const sc = lerp(0.94, 1.1, eIO2(seg(t, 0, 11)));
    const sh = MS.fx.shake(T, T0 + 1.6, 16, 0.6);
    cam.style.transform = "translate(" + f(sh.x) + "px," + f(sh.y) + "px) scale(" + f(sc, 4) + ") rotateZ(" + f(sh.r, 3) + "deg)";
    logo.style.opacity = f(seg(t, 0.55, 1.1), 3);
    sweep.style.backgroundPosition = f(lerp(130, -30, eIO2(seg(t, 0.8, 2.6))), 2) + "% 0";
    /* stamp: falls from 2.6x, hits at 1.6, small rebound */
    const su = seg(t, 1.48, 1.6);
    const s = t < 1.6 ? lerp(2.8, 1, su * su) : 1 + 0.04 * Math.exp(-(t - 1.6) * 9) * Math.cos((t - 1.6) * 40);
    stamp.style.opacity = f(seg(t, 1.48, 1.52), 3);
    stamp.style.transform = "translate(-50%,-50%) rotateZ(" + f(lerp(-16, -7, eExpoOut(su)), 3) + "deg) scale(" + f(s, 4) + ")";
    stamp.style.setProperty("--sh", f(lerp(-40, 140, eIO2(seg(t, 1.7, 3.2))), 2) + "%");
  }
  MS.scenes.push({ name: "Shot03", start: T0, dur: DUR, render });
  MS.flashes.push(T0 + 1.6);
})();
