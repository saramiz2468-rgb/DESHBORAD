/* RibbonText: the Motionboard "3d-ribbon-text-animation" (Folded Ribbon Text) engine, generalised.
   Fold mechanics, row multiplication, camera keyframes, band paths and the wipe are the recipe's own
   (same times, eases, angles, perspective). Only the brand layer changes: words, materials, colours.
   render(t) takes RECIPE time (0..5.8), so a shot maps its own clock onto it. */
(function () {
  const { D2R, clamp, lerp, seg, eExpoOut, eIO3, eIO2, kf, el, f } = MS;

  const PH = 150;            // panel height (recipe)
  const SP_END = 340;        // final row spacing (recipe)
  const TH = 37;             // fold angle (recipe)
  const ROW_J = [-3, -2, -1, 0, 1, 2, 3, 4];
  const XOFF = { "-3": 90, "-2": -90, "-1": 90, "0": 0, "1": 0, "2": -90, "3": 90, "4": -90 };
  const camRows = {
    pitch: [[0, 0], [1.0, 0], [2.3, 26], [3.3, 30], [4.6, 34], [5.1, 36]],
    roll: [[0, 0], [1.0, 0], [2.3, -6], [3.3, -10], [4.6, -22], [5.1, -28]],
    yaw: [[0, 0], [1.0, 0], [2.3, 2], [3.3, 3], [4.6, -3], [5.1, -4]],
    z: [[0, 0], [1.0, 40], [2.3, -300], [3.3, -560], [4.6, 400], [5.1, 640]],
    y: [[0, 0], [1.0, 0], [2.3, -40], [3.3, -70], [4.6, -40], [5.1, -30]],
  };
  /* recipe band paths: [t, x, y, z, rx, ry, rz] */
  const BAND_PATHS = [
    { bh: 300, sp: 1500, fs: 190, k: [[3.0, -3000, 900, -420, 0, 22, -32], [3.9, -420, 150, -120, 0, 14, -29], [5.1, 760, -170, 140, 0, 8, -26]] },
    { bh: 230, sp: -1300, fs: 150, k: [[3.3, 3000, 820, -700, -38, -26, 26], [4.2, -60, 260, -250, -30, -20, 23], [5.1, -760, 50, 90, -22, -16, 20]] },
    { bh: 420, sp: 1100, fs: 250, k: [[3.55, 120, -2100, -520, 68, 0, -8], [4.4, 80, -480, -160, 60, 6, -7], [5.1, 40, -180, 90, 52, 10, -6]] },
    { bh: 160, sp: -1700, fs: 100, k: [[3.75, -2800, -520, -260, 0, -30, 42], [4.6, -260, -300, -40, 0, -24, 36], [5.1, 140, -250, 130, 0, -20, 33]] },
  ];
  const camBands = { z: [[3.0, 0], [5.1, 360]], r: [[3.0, 0], [5.1, -8]] };

  /* cfg: { defs:[[ [word,panelWidth],... ], [...]], bands:[{cls,txt}x4], theme:'dark'|'light', accent:[r,g,b],
            wipe:{ start, cls, lines:[txt,txt], side:[cls,cls], hebrew }, showRows, showBands } */
  function createRibbonWorld(host, cfg) {
    const theme = cfg.theme || "dark";
    const root = el("div", "rw full rw-" + theme, host);
    const rowsV = el("div", "rw-view rw-rows full", root);
    const cam3 = el("div", "rw-cam full", rowsV);
    const bandsV = el("div", "rw-view rw-bands full", root);
    const bw = el("div", "rw-cam full", bandsV);

    const ROWS = ROW_J.map((j) => {
      const par = j <= 0 ? 0 : 1;
      const hero = j === 0 || j === 1;
      return { j, par, hero, def: cfg.defs[par], x0: XOFF[j], sgn: par ? -1 : 1, fd: 0.1 * par,
        ta: hero ? 0 : 2.25 + 0.09 * (Math.abs(j - 0.5) - 1.5) };
    });
    ROWS.forEach((r) => {
      r.dom = r.def.map((d) => {
        const p = el("div", "pn", cam3);
        p.style.width = d[1] + "px";
        p.style.left = 960 - d[1] / 2 + "px";
        p.style.top = 540 - PH / 2 + "px";
        const tx = el("div", "tx", p, d[0]);
        const ac = el("div", "tx ac", p, d[0]);
        return { p, tx, ac };
      });
    });

    function rowsState(t) {
      const cam = { pit: kf(t, camRows.pitch), rol: kf(t, camRows.roll), yaw: kf(t, camRows.yaw), z: kf(t, camRows.z), y: kf(t, camRows.y) };
      const dim = 1 - 0.68 * eIO2(seg(t, 3.4, 4.5));
      const breathe = seg(t, 2.25, 2.9);
      const SP = lerp(176, SP_END, eIO3(seg(t, 1.0, 2.4)));
      const rows = ROWS.map((r) => {
        const yTarget = (r.j - 0.5) * SP, yStart = (r.j < 0 ? r.j + 0.5 : r.j - 1.5) * SP;
        let yy = yTarget, xx = r.x0, op = 1;
        if (!r.hero) {
          const e = eExpoOut(seg(t, r.ta, r.ta + 0.95));
          yy = lerp(yStart, yTarget, e);
          xx = lerp(0, r.x0, e);
          op = Math.pow(clamp((t - r.ta) / 0.5), 2);
        }
        const fold = r.hero ? eIO3(seg(t, 1.0 + r.fd, 2.3 + r.fd)) : 1;
        const hb = r.hero ? 7 * eIO2(seg(t - r.fd, 1.1, 1.8)) * (1 - eIO2(seg(t - r.fd, 2.5, 3.4))) : 0;
        const th = (TH * fold + hb + 3 * Math.sin(((t - 2.0) / 3.4) * Math.PI * 2 + r.j * 0.9) * breathe) * D2R;
        let x = 0, zz = 0;
        const pn = [];
        r.def.forEach((d, i) => {
          const w = d[1];
          const a = r.sgn * (i % 2 ? -1 : 1) * th;
          const dx = Math.cos(a) * w, dz = -Math.sin(a) * w;
          pn.push({ w, x: x + dx / 2, z: zz + dz / 2, a });
          x += dx; zz += dz;
        });
        const ox = x / 2, oz = zz / 2;
        pn.forEach((p, i) => {
          p.x = p.x - ox + xx; p.y = yy; p.z = p.z - oz;
          p.b = 1 - 0.5 * fold * (p.a > 0 ? 1 : 0);
          const wv = seg(t, 2.95 + 0.1 * i + 0.055 * r.j, 3.45 + 0.1 * i + 0.055 * r.j);
          const w0 = seg(t, 0.3 + 0.12 * i + 0.12 * r.j, 0.8 + 0.12 * i + 0.12 * r.j);
          p.m = Math.max(wv > 0 && wv < 1 ? Math.pow(Math.sin(Math.PI * wv), 1.4) : 0, r.hero && w0 > 0 && w0 < 1 ? Math.pow(Math.sin(Math.PI * w0), 1.4) : 0);
          p.rise = r.hero ? (1 - eExpoOut(seg(t, 0.12 * r.par, 0.8 + 0.12 * r.par))) * 170 : 0;
          /* light moves with the fold: panels facing the key light catch a moving chrome highlight */
          p.sheen = 50 + 40 * Math.sin(p.a * 2 + t * 1.3 + r.j * 0.7);
        });
        return { op: op * dim, pn };
      });
      return { cam, rows };
    }

    function renderRows(t) {
      const S = rowsState(t), c = S.cam;
      cam3.style.transform = "translate3d(0," + f(c.y) + "px," + f(c.z) + "px) rotateX(" + f(c.pit, 3) + "deg) rotateY(" + f(c.yaw, 3) + "deg) rotateZ(" + f(c.rol, 3) + "deg)";
      S.rows.forEach((rs, ri) => {
        rs.pn.forEach((q, i) => {
          const d = ROWS[ri].dom[i];
          d.p.style.opacity = f(rs.op, 3);
          d.p.style.transform = "translate3d(" + f(q.x) + "px," + f(q.y) + "px," + f(q.z) + "px) rotateY(" + f(q.a / D2R, 3) + "deg)";
          const rise = "translateY(" + f(q.rise) + "px)";
          d.tx.style.transform = rise;
          d.ac.style.transform = rise;
          d.tx.style.backgroundPosition = "0 " + f(q.sheen, 1) + "%";
          d.p.style.filter = "brightness(" + f(q.b, 3) + ")";
          d.ac.style.opacity = f(q.m, 3);
        });
      });
    }

    /* bands */
    const BANDS = BAND_PATHS.map((bp, i) => {
      const b = Object.assign({}, bp, cfg.bands[i]);
      b.el = el("div", "band " + b.cls, bw);
      b.el.setAttribute("data-layout-ignore", "");
      const BW = 9000;
      b.el.style.width = BW + "px";
      b.el.style.height = b.bh + "px";
      b.el.style.left = 960 - BW / 2 + "px";
      b.el.style.top = 540 - b.bh / 2 + "px";
      b.el.style.opacity = "0";
      const bt = el("div", "bt", b.el);
      bt.style.height = b.bh + "px";
      bt.style.fontSize = b.fs + "px";
      bt.style.lineHeight = b.bh + "px";
      b.per = b.per || Math.ceil(b.txt.length * b.fs * 0.92);
      const one = '<span style="display:inline-block;flex:none;width:' + b.per + 'px">' + b.txt.replace(/ /g, "&nbsp;") + "</span>";
      bt.innerHTML = one.repeat(Math.ceil(BW / b.per) + 3);
      b.bt = bt;
      return b;
    });

    function renderBands(t) {
      bw.style.transform = "translateZ(" + f(kf(t, camBands.z)) + "px) rotateZ(" + f(kf(t, camBands.r), 3) + "deg)";
      BANDS.forEach((b) => {
        const k = b.k;
        const T = (i) => k.map((q) => [q[0], q[i]]);
        const x = kf(t, T(1)), y = kf(t, T(2)), z = kf(t, T(3)), rx = kf(t, T(4)), ry = kf(t, T(5)), rz = kf(t, T(6));
        b.el.style.opacity = t >= k[0][0] - 0.05 ? "1" : "0";
        b.el.style.transform = "translate3d(" + f(x) + "px," + f(y) + "px," + f(z) + "px) rotateZ(" + f(rz, 3) + "deg) rotateX(" + f(rx, 3) + "deg) rotateY(" + f(ry, 3) + "deg)";
        let off = (b.sp * (t - 3.0)) % b.per;
        if (off < 0) off += b.per;
        b.bt.style.transform = "translateX(" + f(-b.per - off) + "px)";
      });
    }

    function render(t) {
      const on = t < 5.05 + (cfg.hold || 0);
      root.style.display = on ? "block" : "none";
      if (!on) return;
      renderRows(t);
      renderBands(t);
    }
    return { root, render, rowsState };
  }

  /* Wipe: the recipe's 3000px band tilted -26deg, easeInOut cubic over 1.5s, full cover at start+0.75.
     Carries two lines of giant type that cross the frame just before and at the cover frame. */
  function createWipe(host, cfg) {
    const layer = el("div", "wipe full", host);
    const wg = el("div", "wg", layer);
    const W = [
      { cls: cfg.side[0], y: -1590, h: 150, txt: "→ ", fs: 120 },
      { cls: cfg.cls, y: 0, h: 3000, txt: cfg.txt, fs: cfg.fs || 620, main: true },
      { cls: cfg.side[1], y: 1560, h: 120, txt: "→ ", fs: 90 },
    ];
    W.forEach((b) => {
      const e = el("div", "band " + b.cls, wg);
      e.setAttribute("data-layout-ignore", "");
      e.style.width = "12000px";
      e.style.height = b.h + "px";
      e.style.top = b.y - b.h / 2 + "px";
      b.per = b.main ? (cfg.per || 11000) : 220;
      b.lines = (b.main ? [{ dy: -1100, ph: 6700 }, { dy: 0, ph: 0 }] : [{ dy: 0, ph: 0 }]).map((ln) => {
        const bt = el("div", "bt" + (b.main && cfg.hebrew ? " he" : ""), e);
        bt.style.top = ln.dy + "px";
        bt.style.height = b.h + "px";
        bt.style.fontSize = b.fs + "px";
        bt.style.lineHeight = b.h + "px";
        bt.innerHTML = ('<span style="display:inline-block;width:' + b.per + 'px">' + b.txt.replace(/ /g, "&nbsp;") + "</span>").repeat(b.main ? 6 : 70);
        ln.bt = bt;
        return ln;
      });
    });
    const t0 = cfg.start;
    function render(t) {
      const lt = t - t0;
      const on = lt >= 0 && lt < 1.5;
      layer.style.display = on ? "block" : "none";
      if (!on) return;
      const u = eIO3(seg(lt, 0, 1.5));
      const s = lerp(3350, -3350, u);
      wg.style.transform = "rotateY(-9deg) rotateZ(-26deg) translateY(" + f(s) + "px)";
      W.forEach((b) => b.lines.forEach((ln) => {
        const off = (b.main ? 2600 : 900) * lt + ln.ph;
        ln.bt.style.transform = "translateX(" + f(-(off % b.per) - b.per * 2) + "px)";
      }));
    }
    return { layer, render, cover: t0 + 0.75 };
  }

  MS.createRibbonWorld = createRibbonWorld;
  MS.createWipe = createWipe;
})();
