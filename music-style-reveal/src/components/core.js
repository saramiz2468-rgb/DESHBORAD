/* Shared math + DOM helpers. Every shot is a pure function of time: render(t). */
(function () {
  const D2R = Math.PI / 180;
  const clamp = (x, a, b) => Math.min(b === undefined ? 1 : b, Math.max(a === undefined ? 0 : a, x));
  const lerp = (a, b, u) => a + (b - a) * u;
  const seg = (t, a, b) => clamp((t - a) / (b - a));
  const eExpoOut = (u) => (u >= 1 ? 1 : 1 - Math.pow(2, -10 * u));
  const eExpoIn = (u) => (u <= 0 ? 0 : Math.pow(2, 10 * u - 10));
  const eIO3 = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
  const eOut3 = (u) => 1 - Math.pow(1 - u, 3);
  const eIn3 = (u) => u * u * u;
  const eIO2 = (u) => 0.5 - 0.5 * Math.cos(Math.PI * u);
  const eBackOut = (u) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2); };

  /* monotone cubic keyframes (from the Motionboard folded-ribbon source): smooth, no overshoot */
  function kf(t, k) {
    const n = k.length;
    if (t <= k[0][0]) return k[0][1];
    if (t >= k[n - 1][0]) return k[n - 1][1];
    let i = 0;
    while (t > k[i + 1][0]) i++;
    const d = [], m = [];
    for (let j = 0; j < n - 1; j++) d[j] = (k[j + 1][1] - k[j][1]) / (k[j + 1][0] - k[j][0]);
    m[0] = d[0]; m[n - 1] = d[n - 2];
    for (let j = 1; j < n - 1; j++) m[j] = d[j - 1] * d[j] <= 0 ? 0 : (d[j - 1] + d[j]) / 2;
    for (let j = 0; j < n - 1; j++) {
      if (d[j] === 0) { m[j] = 0; m[j + 1] = 0; continue; }
      const a = m[j] / d[j], b = m[j + 1] / d[j], s = a * a + b * b;
      if (s > 9) { const q = 3 / Math.sqrt(s); m[j] = q * a * d[j]; m[j + 1] = q * b * d[j]; }
    }
    const h = k[i + 1][0] - k[i][0], u = (t - k[i][0]) / h;
    const u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * k[i][1] + (u3 - 2 * u2 + u) * h * m[i] + (-2 * u3 + 3 * u2) * k[i + 1][1] + (u3 - u2) * h * m[i + 1];
  }

  /* deterministic pseudo-random (no Math.random: frames must be reproducible) */
  const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  function el(tag, cls, parent, html) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    e.setAttribute("data-layout-allow-overflow", "");
    e.setAttribute("data-layout-allow-overlap", "");
    if (html !== undefined) e.innerHTML = html;
    if (parent) parent.appendChild(e);
    return e;
  }
  const f = (v, d) => v.toFixed(d === undefined ? 2 : d);

  window.MS = { flashes: [], shakes: [], globalWipes: [], D2R, clamp, lerp, seg, eExpoOut, eExpoIn, eIO3, eOut3, eIn3, eIO2, eBackOut, kf, hash, el, f, scenes: [] };
})();
