/* SHOT 04 (19.0-26.0s) — נפרדים מהישן
   Back into the ribbon world (same Motionboard engine and timing). Black and white only: the old
   identity is covered by folding ribbons carrying OLD / OLD LOGO / MUSIC STYLE; the last band sweeps
   over the lens to full black (25.05s), a metallic hit, and a held beat of black before Shot 05. */
(function () {
  const { el, f, seg, lerp, kf, eExpoOut, eIO2 } = MS;
  const T0 = 19.0, DUR = 7.0, RIB = 1.0; // ribbon recipe clock starts at local 1.0
  const scene = el("div", "full s4", document.getElementById("world"));
  scene.id = "s4";
  const DEFS = [
    [["OLD", 353], ["LOGO", 468]],
    [["MUSIC", 547], ["STYLE", 532]],
  ];
  const world = MS.createRibbonWorld(scene, {
    theme: "old", defs: DEFS,
    bands: [
      { cls: "white", txt: "OLD LOGO → MUSIC STYLE → " },
      { cls: "black", txt: "OLD → OLD → OLD → OLD LOGO → " },
      { cls: "chrome", txt: "MUSIC STYLE → OLD LOGO → " },
      { cls: "white", txt: "OLD → " },
    ],
  });
  world.root.classList.add("rw-old");
  const heScrim = el("div", "full s4-scrim", scene);
  const heStage = el("div", "full s4-he", scene);
  const he = MS.extruded(heStage, "נפרדים מהישן", { font: "he", size: 200, depth: 50, slices: 16, face: "chrome", side: "steel" });
  const wipe = MS.createWipe(scene, { start: RIB + 4.3, cls: "black", side: ["white", "chrome"], txt: "נפרדים מהישן   ", hebrew: true, fs: 600, per: 7400 });
  const black = el("div", "full s4-black", scene);

  function render(T) {
    const t = T - T0;
    const on = t >= 0 && t < DUR;
    scene.style.display = on ? "block" : "none";
    if (!on) return;
    const st = MS.oldStage;
    /* the old logo dims and desaturates as the ribbons take the frame */
    const d = 1 - 0.6 * eIO2(seg(t, 0.0, 0.3)) + 0.25 * eIO2(seg(t, 1.0, 1.4)) - 0.35 * eIO2(seg(t, RIB + 2.0, RIB + 3.6));
    st.logo.style.filter = "brightness(" + f(d, 3) + ") saturate(" + f(1 - 0.8 * seg(t, RIB + 1.5, RIB + 3.5), 3) + ")";
    st.stamp.style.filter = "brightness(" + f(d, 3) + ")";
    /* Hebrew line over the old logo, then the camera flies through it as the ribbons rise */
    const zh = kf(t, [[0.0, -1600], [0.35, 0], [1.05, 120], [1.3, 1300]]);
    he.root.style.transform = "translate3d(960px,540px," + f(zh) + "px) rotateX(" + f(kf(t, [[0, 12], [0.35, 0]]), 2) + "deg)";
    heScrim.style.opacity = f(seg(t, 0, 0.2) * (1 - seg(t, 1.0, 1.3)), 3);
    he.setSheen(lerp(-20, 120, seg(t, 0.35, 1.1)));
    he.root.style.opacity = t < 1.28 ? f(seg(t, 0, 0.12), 3) : "0";
    he.root.style.filter = "blur(" + (t < 0.3 || t > 1.08 ? 6 : 0) + "px)";
    world.render(t - RIB);
    wipe.render(t - 0);
    /* after the cover frame: full black and a held beat */
    black.style.opacity = t >= wipe.cover ? "1" : "0";
  }
  MS.scenes.push({ name: "Shot04", start: T0, dur: DUR, render });
  MS.flashes.push(T0 + 0.35);
  MS.shakes.push([T0 + 0.35, 12], [T0 + RIB + 5.05, 22]);
})();
