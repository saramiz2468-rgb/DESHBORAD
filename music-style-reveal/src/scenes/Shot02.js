/* SHOT 02 (6.0-14.0s) — מיתוג חדש
   The Motionboard 3d-ribbon-text-animation, one to one in motion: the title rises, folds at its word
   breaks, multiplies into a field of rows, wide bands fly past the lens and a giant band wipes the frame.
   Brand layer: NEW NEW NEW / BRAND MUSIC STYLE in chrome, blue as the accent sweep.
   The wipe carries the Hebrew line and flips the world to white (black type), then a black band
   carrying OLD LOGO wipes into Shot 03. */
(function () {
  const { el, f, seg, clamp, lerp, eExpoOut, eOut3, eIO2, eIO3 } = MS;
  const T0 = 6.0, DUR = 8.0;
  const scene = el("div", "scene full s2", document.getElementById("world"));
  scene.id = "s2";

  /* panel widths = measured word width (Unbounded 900, 120px) + 18px each side, as in the recipe */
  const DEFS = [
    [["NEW", 412], ["NEW", 412], ["NEW", 412]],
    [["BRAND", 589], ["MUSIC", 547], ["STYLE", 532]],
  ];
  const dark = MS.createRibbonWorld(scene, {
    theme: "dark", defs: DEFS,
    bands: [
      { cls: "chrome", txt: "NEW → BRAND → MUSIC → STYLE → " },
      { cls: "white", txt: "MUSIC → STYLE → NEW → BRAND → " },
      { cls: "black", txt: "NEW → NEW → NEW → BRAND → " },
      { cls: "blue", txt: "MUSIC STYLE → " },
    ],
  });
  /* white world after the first wipe */
  const lightBg = el("div", "full s2-light", scene);
  const light = MS.createRibbonWorld(lightBg, {
    theme: "light", defs: DEFS,
    bands: [
      { cls: "black", txt: "NEW → BRAND → " }, { cls: "chrome", txt: "MUSIC → STYLE → " },
      { cls: "white", txt: "NEW → NEW → " }, { cls: "blue", txt: "BRAND → " },
    ],
  });
  /* Hebrew label ribbon across the white world */
  const lab = el("div", "s2-label", lightBg);
  const labIn = el("div", "s2-label-in", lab);
  const labTxt = el("div", "s2-label-tx", labIn, "מיתוג חדש");
  const labEdge = el("div", "s2-label-edge", labIn);

  const wipeA = MS.createWipe(scene, { start: 4.3, cls: "white", side: ["black", "blue"], txt: "מיתוג חדש   ", hebrew: true, fs: 600, per: 7400 });

  function render(T) {
    const t = T - T0;
    const on = t >= 0 && t < DUR;
    scene.style.display = on ? "block" : "none";
    if (!on) return;
    dark.render(t);
    wipeA.render(t);
    const lw = t >= 5.05;
    lightBg.style.display = lw ? "block" : "none";
    if (lw) {
      /* the light world picks the recipe up mid-fold and keeps folding / multiplying (no bands) */
      const tr = Math.min(2.9, 1.0 + (t - 5.05) * 0.75);
      light.render(tr);
      /* label ribbon: slides in from the right with a fold, settles, holds */
      const u = eExpoOut(seg(t, 5.3, 6.1));
      const x = lerp(2300, 0, u);
      lab.style.transform = "translate3d(" + f(x) + "px,0,0) rotateZ(" + f(lerp(-9, -3, u), 3) + "deg) rotateY(" + f(lerp(-38, -6, u) + 3 * Math.sin(t * 1.6), 3) + "deg)";
      labTxt.style.backgroundPosition = f(lerp(0, 100, eIO2(seg(t, 5.8, 7.6))), 2) + "% 0";
      labEdge.style.transform = "translateX(" + f(lerp(-1600, 1600, eIO2(seg(t, 6.0, 7.4)))) + "px)";
    }
  }
  MS.scenes.push({ name: "Shot02", start: T0, dur: DUR, render });
  /* the black OLD LOGO wipe runs across the cut into Shot 03, on the global overlay */
  MS.globalWipes.push({ start: T0 + 7.25, cls: "black", side: ["white", "chrome"], txt: "OLD LOGO → ", fs: 600, per: 6400 });
  MS.shakes.push([T0 + 5.05, 10], [T0 + 6.1, 8]);
})();
