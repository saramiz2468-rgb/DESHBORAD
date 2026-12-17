/* Transitions: flash, camera shake and light-streak helpers shared by the shots. */
(function () {
  const { clamp, hash, f } = MS;
  /* exponential-decay camera shake after an impact at t0 */
  function shake(t, t0, amp, dur) {
    const u = (t - t0) / (dur || 0.5);
    if (u < 0 || u > 1) return { x: 0, y: 0, r: 0 };
    const k = Math.exp(-5 * u) * amp, n = Math.floor((t - t0) * 60);
    return { x: (hash(n) - 0.5) * 2 * k, y: (hash(n + 17) - 0.5) * 2 * k, r: (hash(n + 33) - 0.5) * 0.6 * k * 0.05 };
  }
  /* flash envelope: instant attack, exponential release */
  function flash(t, t0, dur) {
    if (t < t0) return 0;
    return clamp(Math.exp(-(t - t0) / (dur || 0.12) * 2.3));
  }
  /* velocity-driven blur in px for motion blur on fast moves */
  function mblur(v, k) { return f(Math.min(30, Math.abs(v) * (k || 0.004)), 2); }
  MS.fx = { shake, flash, mblur };
})();
