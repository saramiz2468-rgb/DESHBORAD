/* KineticTypography: true 3D extruded type (stacked translateZ slices with a chrome face),
   plus a typographic tunnel environment for the opening. */
(function () {
  const { el, f, lerp, clamp } = MS;

  /* Extruded word. opts: { font:'en'|'he', size, depth, slices, face:'chrome'|'white'|'black'|'gold', side } */
  function extruded(parent, text, opts) {
    const o = Object.assign({ font: "en", size: 200, depth: 60, slices: 16, face: "chrome", side: "steel" }, opts);
    const w = el("div", "xt xt-" + o.font, parent);
    w.style.fontSize = o.size + "px";
    for (let i = o.slices; i >= 1; i--) {
      const s = el("div", "xs xs-" + o.side, w, text);
      const u = i / o.slices;
      s.style.transform = "translate(-50%,-50%) translateZ(" + f(-u * o.depth) + "px)";
      s.style.filter = "brightness(" + f(0.35 + 0.55 * (1 - u), 3) + ")";
    }
    const face = el("div", "xf xf-" + o.face, w, text);
    const glint = el("div", "xf xg", w, text);
    return { root: w, face, glint, setSheen(p) { face.style.backgroundPosition = "0 " + f(p, 1) + "%"; glint.style.backgroundPosition = f(p, 1) + "% 0"; } };
  }

  /* Tunnel of oversized words: four walls of type strips; camera dollies through. */
  function tunnel(parent, word) {
    const view = el("div", "tun-view full", parent);
    const cam = el("div", "tun-cam full", view);
    const walls = [];
    const mk = (cls, tf) => {
      const w = el("div", "tun-wall " + cls, cam);
      w.style.transform = tf;
      for (let r = 0; r < 4; r++) {
        const strip = el("div", "tun-strip " + ((r % 2) ? "inv" : ""), w);
        strip.style.top = r * 300 + "px";
        strip.innerHTML = (word + "&nbsp;&nbsp;").repeat(14);
        walls.push({ strip, dir: r % 2 ? 1 : -1, r });
      }
      return w;
    };
    /* walls are 12000px long (along z) and 1200px high */
    mk("l", "translate3d(-1100px,-60px,-6000px) rotateY(90deg)");
    mk("r", "translate3d(1100px,-60px,-6000px) rotateY(-90deg)");
    /* floor and ceiling: glossy black planes with moving light lines (geometric structure) */
    ["fl", "ce"].forEach((k) => {
      const g = el("div", "tun-grid " + k, cam);
      g.style.transform = k === "fl" ? "translate3d(0,600px,-6000px) rotateX(90deg)" : "translate3d(0,-720px,-6000px) rotateX(-90deg)";
      walls.push({ grid: g });
    });
    const streaks = [];
    for (let i = 0; i < 26; i++) {
      const s = el("div", "streak" + (i % 5 === 0 ? " gold" : ""), cam);
      streaks.push({ s, x: (MS.hash(i) - 0.5) * 2000, y: (MS.hash(i + 40) - 0.5) * 1100, z0: -MS.hash(i + 90) * 9000, len: 600 + MS.hash(i + 7) * 1600 });
    }
    function render(t, camZ, roll) {
      cam.style.transform = "translateZ(" + f(camZ) + "px) rotateZ(" + f(roll, 3) + "deg)";
      walls.forEach((w) => { if (w.grid) { w.grid.style.backgroundPosition = "0 " + f((t * 2600) % 600) + "px, 0 0"; return; } w.strip.style.transform = "translateX(" + f(w.dir * ((t * 900) % 1400) - 1400) + "px)"; });
      streaks.forEach((q, i) => {
        /* streaks live in view space: they always rush past the lens, whatever the camera does */
        const z = -8200 + ((t * 5200 - q.z0) % 8800) - camZ;
        q.s.style.transform = "translate3d(" + f(960 + q.x) + "px," + f(540 + q.y) + "px," + f(z) + "px) rotateY(90deg)";
        q.s.style.width = q.len + "px";
      });
    }
    return { view, render };
  }

  MS.extruded = extruded;
  MS.tunnel = tunnel;
})();
