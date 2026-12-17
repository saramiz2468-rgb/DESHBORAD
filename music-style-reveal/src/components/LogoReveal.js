/* LogoReveal: the official MS logo as a real 3D object.
   The shape comes only from the supplied logo file (split into its white and gold parts by colour, no redrawing).
   Depth = stacked translateZ slices of the logo's own silhouette; face = chrome (white parts) and gold chrome
   (gold parts); blue rim light from the left, gold from the right, moving specular sweep. */
(function () {
  const { el, f } = MS;
  const LOGO_W = 1222, LOGO_H = 1286; // ms-logo-official.png crop size

  function logo3d(parent, opts) {
    const o = Object.assign({ height: 760, depth: 34, slices: 30 }, opts);
    const h = o.height, w = (h * LOGO_W) / LOGO_H;
    const root = el("div", "lg3", parent);
    root.style.width = f(w) + "px";
    root.style.height = h + "px";
    root.style.marginLeft = f(-w / 2) + "px";
    root.style.marginTop = f(-h / 2) + "px";
    const glow = el("div", "lgl m-all lg-glow", root);
    glow.style.transform = "translateZ(" + (-o.depth - 20) + "px) scale(1.05)";
    for (let i = o.slices; i >= 1; i--) {
      const u = i / o.slices;
      const br = f(0.28 + 0.6 * (1 - u), 3);
      ["w", "g"].forEach((k) => {
        const s = el("div", "lgl m-" + k + " lg-side-" + k, root);
        s.style.transform = "translateZ(" + f(-u * o.depth) + "px)";
        s.style.filter = "brightness(" + br + ")";
      });
    }
    const faceW = el("div", "lgl m-w lg-face-w", root);
    const faceG = el("div", "lgl m-g lg-face-g", root);
    const spec = el("div", "lgl m-all lg-spec", root);
    const rimB = el("div", "lgl m-all lg-rim-b", root);
    const rimG = el("div", "lgl m-all lg-rim-g", root);
    /* the untouched official artwork, on top: guarantees the exact logo is what reads at rest */
    const art = el("div", "lgl lg-art", root);
    return {
      root, w, h,
      /* ang: chrome reflection angle (follows the camera), sp: specular sweep 0..100, rimB/rimG: rim light 0..1, art: original artwork opacity */
      set(p) {
        const a = f(p.ang, 2) + "deg";
        faceW.style.setProperty("--ang", a);
        faceG.style.setProperty("--ang", a);
        spec.style.backgroundPosition = f(p.sp, 2) + "% 0";
        spec.style.opacity = f(p.spO === undefined ? 1 : p.spO, 3);
        rimB.style.opacity = f(p.rimB, 3);
        rimG.style.opacity = f(p.rimG, 3);
        glow.style.opacity = f(p.glow, 3);
        art.style.opacity = f(p.art || 0, 3);
      },
    };
  }
  MS.logo3d = logo3d;
})();
