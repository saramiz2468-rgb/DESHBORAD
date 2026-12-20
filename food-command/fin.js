/* FOOD COMMAND – budget baskets, catering contracts and the commander's picture.
   Baskets (transfers) and contracts are kept apart in every calculation; they meet only in the commander view. */
'use strict';

/* ---------- structure ---------- */
const REGION_NAME = { north: 'מרחב צפון', center: 'מרחב מרכז', center_branch: 'שלוחת מרכז', jerusalem: 'מרחב ירושלים', south: 'מרחב דרום' };
const BASKETS = [
  { id: 'kaveret', name: 'כוורת' }, { id: 'shufersal', name: 'שופרסל' }, { id: 'yamam', name: 'ימ״מ', fixed: 'miluim' },
  { id: 'shipurim', name: 'שיפורי מזון' }, { id: 'gudi', name: 'גודי', subs: [['rest', 'מסעדות'], ['chogar', 'הזנה לחוגר']] },
  { id: 'gidron', name: 'גידרון' }, { id: 'hasada', name: 'הסעדה' }
];
const BCOL = [C.blue, C.teal, C.purple, C.orange, C.green, C.red, C.yellow, '#B79BFF', '#5BE3A6', '#FF6B7D'];
const SCOL = [C.blue, C.orange, C.purple, C.teal, C.green, C.red];
const COST_TYPES = [['month', 'חודשית'], ['year', 'שנתית'], ['total', 'לכל תקופת החוזה']];
const COST_TYPE_NAME = Object.fromEntries(COST_TYPES);
const PMODES = [['y', 'שנה'], ['h', 'חציון'], ['q', 'רבעון'], ['m', 'חודש'], ['r', 'טווח']];
const HALF = ['חציון א׳', 'חציון ב׳'], QUART = ['רבעון א׳', 'רבעון ב׳', 'רבעון ג׳', 'רבעון ד׳'];
const fin = { tab: 'baskets', ent: '', basket: '', source: '', q: '', p: { mode: 'y', year: +today().slice(0, 4), idx: 1, from: '', to: '' } };

const FIN = {
  cfg() { return Object.assign({ baskets: [], sources: [] }, Store.meta('fincfg', {})); },
  baskets() { return BASKETS.concat(this.cfg().baskets).map((b, i) => Object.assign({ color: BCOL[i % BCOL.length] }, b)); },
  basket(id) { return this.baskets().find(b => b.id === id); },
  sources() { return CATS.map(([id, name]) => ({ id, name })).concat(this.cfg().sources).map((s, i) => Object.assign({ color: SCOL[i % SCOL.length] }, s)); },
  sname(id) { const s = this.sources().find(x => x.id === id); return s ? s.name : (id || '—'); },
  /* basket label incl. gudi sub-basket */
  bname(b, sub) { const x = this.basket(b); if (!x) return b || '—'; const s = sub && x.subs && x.subs.find(y => y[0] === sub); return s ? x.name + ' – ' + s[1] : x.name; },
  ents() {
    const regions = D.kitchens().map(k => ({ id: k.id, name: REGION_NAME[k.id], kind: 'מרחב', kitchen: k.id, kitchenName: 'מטבח ' + k.name, color: k.color }));
    const units = Store.list('unit').sort((a, b) => (a.kind || '').localeCompare(b.kind || '') || a.name.localeCompare(b.name)).map(u => ({ id: u.id, name: u.name, kind: u.kind || 'יחידה', kitchen: null, kitchenName: '', color: u.kind === 'מרכז' ? C.teal : C.mute, notes: u.notes || '' }));
    return regions.concat(units);
  },
  ent(id) { return this.ents().find(e => e.id === id) || null; },
  ename(id) { const e = this.ent(id); return e ? e.name : 'לא ידוע'; },
  /* ---- transfers ---- */
  tamount(t) { return t.sub === 'chogar' && +t.soldiers > 0 && +t.perSoldier > 0 ? +t.soldiers * +t.perSoldier : +t.amount || 0; },
  transfers(f = {}) {
    const [from, to] = f.range || ['', '9999'], q = (f.q || '').trim();
    return Store.list('transfer').filter(t => {
      if (f.ent && t.ent !== f.ent) return false;
      if (f.basket) { const [b, s] = f.basket.split(':'); if (t.basket !== b || (s && t.sub !== s)) return false; }
      if (f.source && t.source !== f.source) return false;
      if (t.date < from || t.date > to) return false;
      if (q) { const hay = [this.ename(t.ent), this.bname(t.basket, t.sub), this.sname(t.source), t.notes, String(this.tamount(t)), dmy(t.date)].join(' '); if (!hay.includes(q)) return false; }
      return true;
    }).sort((a, b) => b.date.localeCompare(a.date) || String(b.created || '').localeCompare(String(a.created || '')));
  },
  sum(list) { return list.reduce((s, t) => s + this.tamount(t), 0); },
  soldiers(list) { return list.filter(t => t.sub === 'chogar').reduce((s, t) => s + (+t.soldiers || 0), 0); },
  group(list, key) { const m = {}; list.forEach(t => { const k = key(t); m[k] = (m[k] || 0) + this.tamount(t); }); return m; },
  /* ---- contracts: cost segments, daily rates, cost within any period ---- */
  segs(c) {
    const h = (c.costHist && c.costHist.length ? c.costHist : [{ from: c.start, cost: c.cost, type: c.costType || 'year' }]).slice().sort((a, b) => a.from.localeCompare(b.from));
    if (h[0].from > c.start) h[0] = Object.assign({}, h[0], { from: c.start });
    return h;
  },
  rate(seg, c) { const cost = +seg.cost || 0; return seg.type === 'month' ? cost * 12 / 365 : seg.type === 'total' ? cost / Math.max(1, span(c.start, c.end)) : cost / 365; },
  annual(c) { const s = this.segs(c); return this.rate(s[s.length - 1], c) * 365; },
  costIn(c, from, to) {
    if (c.status === 'בוטל' || !c.start || !c.end) return 0;
    const a = from > c.start ? from : c.start, b = to < c.end ? to : c.end; if (a > b) return 0;
    const s = this.segs(c); let tot = 0;
    s.forEach((g, i) => { const gs = g.from > a ? g.from : a, nx = s[i + 1] ? addDays(s[i + 1].from, -1) : b, ge = nx < b ? nx : b; if (gs <= ge) tot += span(gs, ge) * this.rate(g, c); });
    return tot;
  },
  contracts(f = {}) { return Store.list('contract').filter(c => (!f.ent || c.kid === f.ent) && (!f.company || c.company === f.company)); },
  ccost(list, range) { return list.reduce((s, c) => s + this.costIn(c, range[0], range[1]), 0); },
  kitchenOf(c) { const e = this.ent(c.kid); return e && e.kitchen ? e.kitchenName : (c.kitchenName || ''); }
};
const span = (a, b) => Math.round((parseISO(b) - parseISO(a)) / 864e5) + 1;
const pct = (v, tot) => tot ? v / tot * 100 : 0;
const pctS = (v, tot) => pct(v, tot).toFixed(1) + '%';

/* ---------- periods ---------- */
function finRange(p = fin.p) {
  const y = p.year, e = m => { const d = new Date(y, m, 0); return y + '-' + pad(m) + '-' + pad(d.getDate()); };
  if (p.mode === 'h') return p.idx === 2 ? [y + '-07-01', y + '-12-31'] : [y + '-01-01', y + '-06-30'];
  if (p.mode === 'q') { const s = (p.idx - 1) * 3 + 1; return [y + '-' + pad(s) + '-01', e(s + 2)]; }
  if (p.mode === 'm') return [y + '-' + pad(p.idx) + '-01', e(p.idx)];
  if (p.mode === 'r') { const f = p.from || y + '-01-01', t = p.to || y + '-12-31'; return f <= t ? [f, t] : [t, f]; }
  return [y + '-01-01', y + '-12-31'];
}
function finPrev(p = fin.p) {
  const q = Object.assign({}, p), n = { h: 2, q: 4, m: 12 }[p.mode];
  if (p.mode === 'y') q.year = p.year - 1;
  else if (n) { q.idx = p.idx - 1; if (q.idx < 1) { q.idx = n; q.year = p.year - 1; } }
  else { const [f, t] = finRange(p), len = span(f, t); q.to = addDays(f, -1); q.from = addDays(f, -len); }
  return q;
}
function finLabel(p = fin.p) {
  if (p.mode === 'h') return HALF[p.idx - 1] + ' ' + p.year;
  if (p.mode === 'q') return QUART[p.idx - 1] + ' ' + p.year;
  if (p.mode === 'm') return MONTHS[p.idx - 1] + ' ' + p.year;
  if (p.mode === 'r') { const [f, t] = finRange(p); return dmy(f) + ' – ' + dmy(t); }
  return 'שנת ' + p.year;
}
function finYears() {
  const s = new Set([+today().slice(0, 4)]);
  Store.list('transfer').forEach(t => s.add(+String(t.date).slice(0, 4)));
  Store.list('contract').forEach(c => { if (c.start && c.end) for (let y = +c.start.slice(0, 4); y <= +c.end.slice(0, 4) && y < 2100; y++) s.add(y); });
  return [...s].filter(Boolean).sort((a, b) => a - b);
}
function periodBar() {
  const p = fin.p, [f, t] = finRange();
  const idx = p.mode === 'h' ? HALF : p.mode === 'q' ? QUART : p.mode === 'm' ? MONTHS : null;
  return `<div class="card stack" style="gap:8px;padding:12px">
    <div style="display:flex;gap:8px;align-items:center"><label class="f" style="flex:none;width:104px"><select data-change="finYear" aria-label="שנת פעילות">${finYears().map(y => `<option value="${y}" ${y === p.year ? 'selected' : ''}>${y}</option>`).join('')}</select></label>
    <div class="seg" style="flex:1">${PMODES.map(([m, l]) => `<button class="${p.mode === m ? 'on' : ''}" data-a="fpMode" data-v="${m}" style="min-height:40px;font-size:13px">${l}</button>`).join('')}</div></div>
    ${idx ? `<div class="hs" style="margin:0 -12px;padding:2px 12px">${idx.map((l, i) => `<button class="chip ${p.idx === i + 1 ? 'on' : ''}" data-a="fpIdx" data-v="${i + 1}" style="min-height:34px">${l}</button>`).join('')}</div>` : ''}
    ${p.mode === 'r' ? `<div class="grid2"><label class="f">מתאריך<input type="date" data-change="finFrom" value="${f}"></label><label class="f">עד תאריך<input type="date" data-change="finTo" value="${t}"></label></div>` : ''}
    <div class="sub" style="font-weight:800">${esc(finLabel())} · ${dmy(f)} – ${dmy(t)}</div></div>`;
}

/* ---------- small visual helpers ---------- */
const trend = (cur, prev) => { if (!prev && !cur) return ''; if (!prev) return '<span class="sub">אין נתונים לתקופה הקודמת</span>'; const d = (cur - prev) / prev * 100; return `<span style="font-size:12px;font-weight:800;color:${d > 0 ? C.orange : d < 0 ? '#7FD3FF' : 'var(--sub)'}">${d > 0 ? '▲' : d < 0 ? '▼' : '■'} ${Math.abs(d).toFixed(1)}% מול ${esc(finLabel(finPrev()))}</span>`; };
function distRows(items, total, opts = {}) {
  if (!items.length) return '<div class="empty">אין נתונים בתקופה ובסינון שנבחרו</div>';
  return `<div class="stack" style="gap:8px">${items.map(it => `<${it.a ? 'button' : 'div'} class="row" ${it.a || ''} style="flex-direction:column;align-items:stretch;gap:6px;${it.indent ? 'margin-inline-start:18px;background:var(--card2)' : ''}">
    <span style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span style="display:flex;align-items:center;gap:8px;font-weight:800;font-size:15px"><span style="width:12px;height:12px;border-radius:4px;background:${it.color};flex:none"></span>${esc(it.name)}</span><span style="display:flex;align-items:center;gap:6px"><b>${money(it.v)}</b>${opts.noPct ? '' : pill(pctS(it.v, total), it.color)}</span></span>
    <span class="bar" style="background:var(--bg)"><i style="width:${Math.min(100, pct(it.v, opts.max || total))}%;background:${it.color}"></i></span>${it.d ? `<span class="d">${it.d}</span>` : ''}</${it.a ? 'button' : 'div'}>`).join('')}</div>`;
}
/* 12 monthly bars of the selected year; months inside the selected period are highlighted */
function monthBars(vals, opts = {}) {
  const [f, t] = finRange(), y = fin.p.year, max = Math.max(1, ...vals.map((v, i) => v + ((opts.second || [])[i] || 0)));
  const total = vals.reduce((s, v) => s + v, 0) + (opts.second || []).reduce((s, v) => s + v, 0);
  return `<div class="card" style="padding:14px 8px 10px" role="img" aria-label="${esc(opts.label || 'התפלגות חודשית')} ${y}">
    <div style="display:flex;align-items:flex-end;gap:3px;height:132px">${vals.map((v, i) => { const s2 = (opts.second || [])[i] || 0, m = y + '-' + pad(i + 1), on = m >= f.slice(0, 7) && m <= t.slice(0, 7), h = (v + s2) / max * 104;
      return `<span style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:132px;gap:2px" title="${MONTHS[i]}: ${money(v + s2)}"><span style="font-size:8.5px;font-weight:800;color:${on ? '#fff' : 'var(--mute)'};white-space:nowrap">${v + s2 ? kmoney(v + s2).replace('₪', '') : ''}</span>
        <span style="width:100%;max-width:22px;height:${Math.max(v + s2 ? 3 : 0, h)}px;border-radius:5px 5px 2px 2px;overflow:hidden;display:flex;flex-direction:column;opacity:${on ? 1 : .38}">${s2 ? `<i style="flex:${s2};background:${opts.color2 || C.orange}"></i>` : ''}<i style="flex:${v || (s2 ? 0 : 1)};background:${opts.color || C.blue}"></i></span></span>`; }).join('')}</div>
    <div style="display:flex;gap:3px;margin-top:6px">${MONTHS.map((m, i) => `<span style="flex:1;text-align:center;font-size:9.5px;font-weight:800;color:var(--mute)">${m.slice(0, 3)}</span>`).join('')}</div>
    <div class="sub" style="margin-top:6px;text-align:center">${opts.legend || ''}סה״כ ${y}: ${money(total)} · ₪ באלפים</div></div>`;
}
const monthVals = fn => MONTHS.map((_, i) => { const y = fin.p.year, m = i + 1, e = new Date(y, m, 0).getDate(); return fn(y + '-' + pad(m) + '-01', y + '-' + pad(m) + '-' + pad(e)); });
function matrix(head, rows, foot) {
  return `<div class="card" style="padding:6px;overflow-x:auto"><table class="mtx"><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td${i ? '' : ' class="h"'}>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody>${foot ? `<tfoot><tr>${foot.map((c, i) => `<td${i ? '' : ' class="h"'}>${esc(c)}</td>`).join('')}</tr></tfoot>` : ''}</table></div>`;
}
const bigNum = (l, v, c, s) => `<div class="tile" style="background:${c};color:${fgOn(c)};padding:14px"><span class="l">${l}</span><b style="font-size:24px;font-weight:900;line-height:1.1">${v}</b>${s ? `<span class="s">${s}</span>` : ''}</div>`;
function filterBar(withBasket = true) {
  const B = FIN.baskets(), E = FIN.ents();
  return `<div class="grid${withBasket ? '3' : '2'}" style="margin-top:10px">
    <label class="f">מרחב / מרכז / יחידה<select data-change="finEnt"><option value="">הכל</option>${entOpts(fin.ent)}</select></label>
    ${withBasket ? `<label class="f">סל תקציבי<select data-change="finBasket"><option value="">כל הסלים</option>${B.map(b => `<option value="${b.id}" ${fin.basket === b.id ? 'selected' : ''}>${esc(b.name)}</option>${(b.subs || []).map(([s, l]) => `<option value="${b.id}:${s}" ${fin.basket === b.id + ':' + s ? 'selected' : ''}>${esc(b.name + ' – ' + l)}</option>`).join('')}`).join('')}</select></label>
    <label class="f">מקור תקציבי<select data-change="finSource"><option value="">כל המקורות</option>${FIN.sources().map(s => `<option value="${s.id}" ${fin.source === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>` : ''}</div>`;
}
function entOpts(cur) {
  const E = FIN.ents(), g = (k, l) => { const x = E.filter(e => (k === 'מרחב' ? e.kind === 'מרחב' : e.kind === k)); return x.length ? `<optgroup label="${l}">${x.map(e => `<option value="${esc(e.id)}" ${cur === e.id ? 'selected' : ''}>${esc(e.name)}</option>`).join('')}</optgroup>` : ''; };
  return g('מרחב', 'מרחבים') + g('מרכז', 'מרכזים') + g('יחידה', 'יחידות');
}

/* ---------- main budget tab ---------- */
const FTABS2 = [['baskets', 'סלים תקציביים'], ['contracts', 'חוזי הסעדה'], ['cmd', 'תמונת מצב למפקד'], ['list', 'העברות']];
function viewFin() {
  const body = { baskets: finBaskets, contracts: finContracts, cmd: finCmd, list: finList }[fin.tab] || finBaskets;
  return `${topbar('תקציב', { pre: 'סלים תקציביים · חוזי הסעדה · תמונת מצב', right: `<button class="ibtn blue" data-a="newTransfer" aria-label="העברה תקציבית חדשה">${ic('plus', 24, 2.6)}</button>` })}
  <div class="hs" style="margin-bottom:12px"><div class="seg" style="flex:none">${FTABS2.map(([id, l]) => `<button class="${fin.tab === id ? 'on' : ''}" data-a="finTab" data-v="${id}">${l}</button>`).join('')}</div></div>
  ${fin.tab === 'list' ? '' : periodBar()}${body()}`;
}
function finBaskets() {
  const R = finRange(), f = { ent: fin.ent, basket: fin.basket, source: fin.source }, L = FIN.transfers(Object.assign({ range: R }, f)), tot = FIN.sum(L);
  const prev = FIN.sum(FIN.transfers(Object.assign({ range: finRange(finPrev()) }, f)));
  const gudi = L.filter(t => t.basket === 'gudi'), rest = FIN.sum(gudi.filter(t => t.sub === 'rest')), chog = FIN.sum(gudi.filter(t => t.sub === 'chogar'));
  const byB = FIN.group(L, t => t.basket), byS = FIN.group(L, t => t.source), byE = FIN.group(L, t => t.ent);
  const B = FIN.baskets(), S = FIN.sources(), E = FIN.ents();
  const bItems = []; B.forEach(b => { if (!byB[b.id]) return; bItems.push({ name: b.name, v: byB[b.id], color: b.color, a: `data-a="finBasketPage" data-id="${b.id}"` });
    (b.subs || []).forEach(([s, l]) => { const v = FIN.sum(L.filter(t => t.basket === b.id && t.sub === s)); if (v) bItems.push({ name: l, v, color: b.color, indent: true, d: pctS(v, byB[b.id]) + ' מתוך ' + b.name + (s === 'chogar' ? ' · ' + FIN.soldiers(L).toLocaleString('he-IL') + ' הזנות לחיילים' : '') }); }); });
  const eItems = k => E.filter(e => (k === 'מרחב') === (e.kind === 'מרחב') && byE[e.id]).map(e => ({ name: e.name, v: byE[e.id], color: e.color, a: `data-a="folder" data-id="${esc(e.id)}"`, d: e.kind !== 'מרחב' ? e.kind : '' }));
  const mv = monthVals((a, b) => FIN.sum(FIN.transfers(Object.assign({ range: [a, b] }, f))));
  return `${filterBar()}
  <div class="tile" style="background:var(--blue);margin-top:12px;gap:6px"><span class="l">סך ההעברות התקציביות · ${esc(finLabel())}</span><b style="font-size:38px;font-weight:900;line-height:1">${money(tot)}</b><span class="s">${L.length} העברות · ${trend(tot, prev)}</span></div>
  <div class="grid3" style="margin-top:10px">${bigNum('גודי – סה״כ', kmoney(rest + chog), C.green, pctS(rest + chog, tot) + ' מהסלים')}${bigNum('מסעדות גודי', kmoney(rest), C.teal, pctS(rest, rest + chog) + ' מגודי')}${bigNum('הזנה לחוגר', kmoney(chog), C.orange, FIN.soldiers(L).toLocaleString('he-IL') + ' הזנות')}</div>
  <div class="h2">התפלגות חודשית</div>${monthBars(mv, { label: 'העברות לפי חודש' })}
  <div class="h2">לפי סל תקציבי <span class="sub">לחיצה = פירוט הסל</span></div>${distRows(bItems, tot)}
  <div class="h2">לפי מקור תקציבי</div>${distRows(S.filter(s => byS[s.id]).map(s => ({ name: s.name, v: byS[s.id], color: s.color, a: `data-a="finSourcePage" data-id="${s.id}"` })), tot)}
  <div class="h2">לפי מרחבים <span class="sub">לחיצה = תיקיית המרחב</span></div>${distRows(eItems('מרחב'), tot)}
  <div class="h2">מרכזים ויחידות <button data-a="newUnit">+ מרכז / יחידה</button></div>${distRows(eItems('other'), tot)}
  <div class="h2">סל × מקור תקציבי</div>${matrix(['סל'].concat(S.map(s => s.name), ['סה״כ', '%']), B.filter(b => byB[b.id]).map(b => [b.name].concat(S.map(s => kmoney(FIN.sum(L.filter(t => t.basket === b.id && t.source === s.id)))), [kmoney(byB[b.id]), pctS(byB[b.id], tot)])), ['סה״כ'].concat(S.map(s => kmoney(byS[s.id] || 0)), [kmoney(tot), '100%']))}
  <div class="h2">העברות אחרונות <button data-a="finTab" data-v="list">לכל ההעברות</button></div>
  <div class="stack">${L.slice(0, 6).map(trRow).join('') || '<div class="empty">אין העברות בתקופה</div>'}<button class="big" data-a="newTransfer">+ העברה תקציבית</button></div>
  <div class="grid2" style="margin-top:12px"><button class="big ghost" data-a="finReport" data-v="סלים תקציביים">דוח סלים</button><button class="big ghost" data-a="finReport" data-v="תמונת מצב למפקד">דוח למפקד</button></div>`;
}
function trRow(t) {
  const b = FIN.basket(t.basket), e = FIN.ent(t.ent);
  return `<button class="row" data-a="transfer" data-id="${esc(t.id)}"><span class="stripe" style="background:${b ? b.color : C.gray}"></span><span style="flex:1;min-width:0"><span class="t">${esc(FIN.ename(t.ent))} · ${money(FIN.tamount(t))}</span><span class="d">${dmy(t.date)} · ${esc(FIN.bname(t.basket, t.sub))} · ${esc(FIN.sname(t.source))}${t.sub === 'chogar' && t.soldiers ? ' · ' + (+t.soldiers).toLocaleString('he-IL') + ' חיילים × ' + money(t.perSoldier) : ''}</span>${t.notes ? `<span class="d" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(t.notes)}</span>` : ''}</span>${e && e.kind !== 'מרחב' ? pill(e.kind, e.color) : ''}</button>`;
}
function finList() {
  const L = FIN.transfers({ ent: fin.ent, basket: fin.basket, source: fin.source, q: fin.q });
  return `<label class="f">חיפוש העברות<input type="search" id="finQ" data-input="finQ" value="${esc(fin.q)}" placeholder="סכום, הערה, מרחב, סל…" autocomplete="off"></label>${filterBar()}
  <div class="sub" style="margin:10px 0">${L.length} העברות · ${money(FIN.sum(L))} (כל התקופות)</div>
  <div class="stack" id="finListBox">${finListRows(L)}</div><button class="fab" data-a="newTransfer" aria-label="העברה חדשה">${ic('plus', 30, 2.6)}</button>`;
}
const finListRows = L => L.slice(0, 200).map(trRow).join('') + (L.length > 200 ? `<div class="sub">מוצגות 200 הראשונות – צמצמו בחיפוש</div>` : '') || '<div class="empty">לא נמצאו העברות</div>';

/* ---------- contracts dashboard ---------- */
function contractInfo(c, R) { const s = D.contractState(c); return { c, s, cost: FIN.costIn(c, R[0], R[1]), annual: FIN.annual(c) }; }
function finContracts(embedded) {
  const R = finRange(), all = FIN.contracts({ ent: fin.ent }), I = all.map(c => contractInfo(c, R)), tot = I.reduce((s, x) => s + x.cost, 0);
  const prev = FIN.ccost(all, finRange(finPrev()));
  const active = I.filter(x => !x.s.ended), kitchens = new Set(active.map(x => FIN.kitchenOf(x.c) || x.c.kid)).size;
  const ending = active.filter(x => x.s.dl <= 90).sort((a, b) => a.s.dl - b.s.dl), ended = I.filter(x => x.s.ended);
  const byCo = {}; I.forEach(x => { if (x.cost) byCo[x.c.company] = (byCo[x.c.company] || 0) + x.cost; });
  const byE = {}; I.forEach(x => { if (x.cost) byE[x.c.kid] = (byE[x.c.kid] || 0) + x.cost; });
  const mv = monthVals((a, b) => FIN.ccost(all, [a, b]));
  return `${embedded ? '' : filterBar(false)}
  <div class="tile" style="background:var(--teal);color:var(--navy);margin-top:12px;gap:6px"><span class="l">עלות חוזי ההסעדה · ${esc(finLabel())}</span><b style="font-size:38px;font-weight:900;line-height:1">${money(tot)}</b><span class="s">${trend(tot, prev)}</span></div>
  <div class="grid3" style="margin-top:10px">${bigNum('מטבחים מאוזרחים', kitchens, C.purple, 'בחוזה פעיל')}${bigNum('חוזים פעילים', active.length, C.green, 'מתוך ' + I.length)}${bigNum('לקראת סיום', ending.length, ending.length ? C.red : C.gray, 'עד 90 יום')}</div>
  <div class="h2">עלות לפי חודש</div>${monthBars(mv, { color: C.teal, label: 'עלות חוזים לפי חודש' })}
  <div class="h2">חוזים ועלויות <button data-a="newContract">+ חוזה</button></div>
  <div class="stack">${I.sort((a, b) => b.cost - a.cost || a.c.end.localeCompare(b.c.end)).map(x => conRow2(x)).join('') || '<div class="empty">אין חוזים</div>'}</div>
  <div class="h2">לפי חברה אזרחית</div>${distRows(Object.keys(byCo).sort((a, b) => byCo[b] - byCo[a]).map((co, i) => ({ name: co, v: byCo[co], color: BCOL[i % BCOL.length], d: I.filter(x => x.c.company === co).map(x => FIN.ename(x.c.kid)).join(' · ') })), tot)}
  <div class="h2">לפי מרחב / מרכז / יחידה</div>${distRows(Object.keys(byE).sort((a, b) => byE[b] - byE[a]).map(id => { const e = FIN.ent(id) || { name: 'לא ידוע', color: C.gray }; return { name: e.name, v: byE[id], color: e.color, a: `data-a="folder" data-id="${esc(id)}"` }; }), tot)}
  ${ending.length ? `<div class="h2">מתקרבים לסיום</div><div class="stack">${ending.map(x => conRow2(x, true)).join('')}</div>` : ''}
  ${ended.length ? `<div class="h2">חוזים שהסתיימו</div><div class="stack">${ended.map(x => conRow2(x, true)).join('')}</div>` : ''}
  <p class="sub">עלויות החוזים מחושבות לפי תוקף החוזה, סוג העלות והשינויים בעלות לאורך ההתקשרות. הן נפרדות לגמרי מהסלים התקציביים. בחוזים עם תשלומים משתנים נדרש לוח תשלומים לחישוב מדויק.</p>
  ${embedded ? '' : `<button class="big ghost" data-a="finReport" data-v="חוזי הסעדה">דוח חוזי הסעדה</button>`}`;
}
function conRow2(x, short) {
  const { c, s } = x, col = s.status === 'פעיל' ? C.green : s.status === 'לקראת סיום' ? C.orange : s.status === 'ממתין לחידוש' ? C.yellow : C.gray;
  return `<button class="row" data-a="contract" data-id="${esc(c.id)}" style="flex-direction:column;align-items:stretch;gap:4px;border-right:6px solid ${s.color}">
    <span style="display:flex;justify-content:space-between;gap:8px"><span class="t">${esc(FIN.ename(c.kid))}${FIN.kitchenOf(c) ? ' · ' + esc(FIN.kitchenOf(c)) : ''}</span>${pill(s.status, col)}</span>
    <span class="d">${esc(c.company)} · ${money(c.cost)} ${esc(COST_TYPE_NAME[c.costType || 'year'])} · ${kmoney(x.annual)} לשנה</span>
    <span class="d">${dmy(c.start)} – ${dmy(c.end)}${s.ended ? '' : ' · עוד ' + s.dl + ' ימים'}${(c.costHist || []).length > 1 ? ' · ' + c.costHist.length + ' שינויי עלות' : ''}</span>
    ${short ? '' : `<span style="display:flex;justify-content:space-between;font-weight:800;font-size:14px"><span>בתקופה הנבחרת</span><span>${money(x.cost)}</span></span>`}</button>`;
}
function viewContracts() { return `${topbar('חוזי הסעדה', { back: true, right: `<button class="ibtn teal" data-a="newContract" aria-label="חוזה חדש">${ic('plus', 24, 2.6)}</button>` })}${periodBar()}${finContracts()}`; }

/* ---------- commander picture ---------- */
function cmdNumbers(ent, R) {
  const con = FIN.ccost(FIN.contracts({ ent }), R), bas = FIN.sum(FIN.transfers({ ent, range: R }));
  return { con, bas, tot: con + bas };
}
function finCmd() {
  const R = finRange(), N = cmdNumbers('', R), P = cmdNumbers('', finRange(finPrev()));
  const E = FIN.ents().map(e => Object.assign({ e }, cmdNumbers(e.id, R))).filter(x => x.tot).sort((a, b) => b.tot - a.tot), max = Math.max(1, ...E.map(x => x.tot));
  const mc = monthVals((a, b) => FIN.ccost(FIN.contracts({}), [a, b])), mb = monthVals((a, b) => FIN.sum(FIN.transfers({ range: [a, b] })));
  const years = finYears().map(y => { const r = [y + '-01-01', y + '-12-31'], n = cmdNumbers('', r); return [String(y), kmoney(n.con), kmoney(n.bas), kmoney(n.tot)]; }).filter(r => r.slice(1).some(v => v !== '₪0'));
  return `<div class="tile" style="background:linear-gradient(135deg,#2F6BFF,#7C3AED);margin-top:12px;gap:6px"><span class="l">סך העלות הכוללת · ${esc(finLabel())}</span><b style="font-size:40px;font-weight:900;line-height:1">${money(N.tot)}</b><span class="s">חוזי הסעדה + כלל הסלים התקציביים · ${trend(N.tot, P.tot)}</span>
    <span class="bar" style="background:rgba(255,255,255,.25);height:14px;margin-top:6px;display:flex"><i style="width:${pct(N.con, N.tot)}%;background:${C.teal};border-radius:0"></i><i style="width:${pct(N.bas, N.tot)}%;background:${C.yellow};border-radius:0"></i></span></div>
  <div class="grid2" style="margin-top:10px"><button class="tile" data-a="finTab" data-v="contracts" style="background:var(--teal);color:var(--navy)"><span class="l">עלויות חוזי הסעדה</span><b style="font-size:24px;font-weight:900">${money(N.con)}</b><span class="s">${pctS(N.con, N.tot)} מהעלות הכוללת</span></button>
    <button class="tile" data-a="finTab" data-v="baskets" style="background:var(--yellow);color:var(--navy)"><span class="l">כלל הסלים התקציביים</span><b style="font-size:24px;font-weight:900">${money(N.bas)}</b><span class="s">${pctS(N.bas, N.tot)} מהעלות הכוללת</span></button></div>
  <div class="h2">עלות כוללת לפי חודש</div>${monthBars(mb, { second: mc, color: C.yellow, color2: C.teal, legend: '<span style="color:' + C.teal + '">■</span> חוזים <span style="color:' + C.yellow + '">■</span> סלים · ', label: 'עלות כוללת לפי חודש' })}
  <div class="h2">לפי מרחב / מרכז / יחידה <span class="sub">לחיצה = התיקייה</span></div>
  <div class="stack" style="gap:8px">${E.map(x => `<button class="row" data-a="folder" data-id="${esc(x.e.id)}" style="flex-direction:column;align-items:stretch;gap:6px">
    <span style="display:flex;justify-content:space-between;align-items:center"><span style="display:flex;align-items:center;gap:8px;font-weight:900;font-size:16px"><span style="width:12px;height:12px;border-radius:4px;background:${x.e.color}"></span>${esc(x.e.name)}</span><b>${money(x.tot)}</b></span>
    <span class="bar" style="background:var(--bg);display:flex"><i style="width:${x.con / max * 100}%;background:${C.teal};border-radius:0"></i><i style="width:${x.bas / max * 100}%;background:${C.yellow};border-radius:0"></i></span>
    <span class="d">חוזים ${kmoney(x.con)} · סלים ${kmoney(x.bas)} · ${pctS(x.tot, N.tot)} מהעלות הכוללת</span></button>`).join('') || '<div class="empty">אין נתונים בתקופה</div>'}</div>
  ${years.length > 1 ? `<div class="h2">השוואה בין שנות פעילות</div>${matrix(['שנה', 'חוזים', 'סלים', 'סה״כ'], years)}` : ''}
  <p class="sub">העלות הכוללת מחברת את עלויות החוזים וההעברות התקציביות בלי ספירה כפולה, ואינה בהכרח ההוצאה ששולמה בפועל.</p>
  <button class="big green" data-a="finReport" data-v="תמונת מצב למפקד">הפקת דוח מסכם למפקד</button>`;
}

/* ---------- folder of a region / centre / unit ---------- */
function viewFolder() {
  const e = FIN.ent(V.param); if (!e) { V.view = 'budget'; return viewFin(); }
  const R = finRange(), L = FIN.transfers({ ent: e.id, range: R }), tot = FIN.sum(L), all = FIN.sum(FIN.transfers({ range: R }));
  const cons = FIN.contracts({ ent: e.id }), conCost = FIN.ccost(cons, R), k = e.kitchen ? D.kitchen(e.kitchen) : null;
  const B = FIN.baskets(), S = FIN.sources(), byB = FIN.group(L, t => t.basket), byS = FIN.group(L, t => t.source);
  const sysB = FIN.group(FIN.transfers({ range: R }), t => t.basket), sysS = FIN.group(FIN.transfers({ range: R }), t => t.source);
  const gudi = L.filter(t => t.basket === 'gudi'), rest = FIN.sum(gudi.filter(t => t.sub === 'rest')), chog = FIN.sum(gudi.filter(t => t.sub === 'chogar'));
  const fg = fgOn(e.color), chip = 'rgba(0,0,0,.16)';
  const mv = monthVals((a, b) => FIN.sum(FIN.transfers({ ent: e.id, range: [a, b] })));
  const bItems = []; B.forEach(b => { if (!byB[b.id]) return; bItems.push({ name: b.name, v: byB[b.id], color: b.color, d: S.filter(s => L.some(t => t.basket === b.id && t.source === s.id)).map(s => s.name.replace('זכויות מזון ', '') + ' ' + kmoney(FIN.sum(L.filter(t => t.basket === b.id && t.source === s.id)))).join(' · ') + ' · ' + pctS(byB[b.id], sysB[b.id]) + ' מהסל במערך' });
    (b.subs || []).forEach(([s, l]) => { const v = FIN.sum(L.filter(t => t.basket === b.id && t.sub === s)); if (v) bItems.push({ name: l, v, color: b.color, indent: true }); }); });
  return `<div style="background:${e.color};color:${fg};margin:calc(-22px - env(safe-area-inset-top)) -16px 14px;padding:calc(env(safe-area-inset-top) + 22px) 16px 20px;border-radius:0 0 28px 28px">
    <div style="display:flex;justify-content:space-between;align-items:center"><button class="ibtn" style="background:${chip};color:${fg}" data-a="back" aria-label="חזרה">${ic('back')}</button><span class="pill" style="background:${chip};color:${fg};font-size:12px">${esc(e.kind)}</span></div>
    <h1 style="margin:12px 0 0;font-size:30px;font-weight:900">${esc(e.name)}</h1>
    <div style="font-size:14px;font-weight:700">${e.kitchen ? esc(e.kitchenName) + (k && k.manager ? ' · מנהל: ' + esc(k.manager) : '') : 'אין מטבח משויך'}</div>
    <div class="grid3" style="margin-top:12px">${[['חוזי הסעדה', cons.length ? kmoney(conCost) : '—'], ['סלים תקציביים', kmoney(tot)], ['סה״כ למפקד', kmoney(conCost + tot)]].map(([l, v]) => `<div style="background:${chip};border-radius:14px;padding:8px 10px"><div style="font-size:11px;font-weight:700">${l}</div><b style="font-size:19px">${v}</b></div>`).join('')}</div></div>
  <div class="hs" style="margin-bottom:10px">${FIN.ents().map(x => `<button class="chip" data-a="folderSwap" data-id="${esc(x.id)}" style="border:2px solid ${x.color};background:${x.id === e.id ? x.color : 'transparent'};color:${x.id === e.id ? fgOn(x.color) : '#fff'}">${esc(x.name)}</button>`).join('')}</div>
  ${periodBar()}
  <div class="grid2" style="margin-top:10px"><button class="big" data-a="newTransfer" data-ent="${esc(e.id)}">+ העברה</button><button class="big teal" data-a="newContract" data-kid="${esc(e.id)}" style="background:var(--teal);color:var(--navy)">+ חוזה</button></div>
  <div class="h2">חוזה הסעדה</div>
  ${cons.length ? `<div class="stack">${cons.map(c => { const x = contractInfo(c, R); return conRow2(x) + `<div class="card" style="padding:10px 14px;font-size:13px">${[['חברה אזרחית', c.company], ['מטבח', FIN.kitchenOf(c) || '—'], ['עלות', money(c.cost) + ' · ' + COST_TYPE_NAME[c.costType || 'year']], ['קצב שנתי', money(x.annual)], ['תוקף', dmy(c.start) + ' – ' + dmy(c.end)], ['עלות לכל תקופת החוזה', money(FIN.costIn(c, c.start, c.end))]].map(([l, v]) => `<div style="display:flex;justify-content:space-between;padding:5px 0;border-bottom:1px solid var(--line)"><span class="sub">${l}</span><b>${esc(v)}</b></div>`).join('')}
      ${(c.costHist || []).length > 1 ? `<div class="sub" style="margin-top:8px">היסטוריית עלויות: ${c.costHist.map(h => dmy(h.from) + ' ' + money(h.cost) + ' ' + COST_TYPE_NAME[h.type]).join(' ← ')}</div>` : ''}</div>`; }).join('')}</div>`
    : `<div class="empty">${e.kind === 'מרחב' ? 'לא הוזן חוזה הסעדה למרחב' : 'אין חוזה הסעדה משויך – מוצגים הסלים התקציביים בלבד'}</div>`}
  <div class="h2">סלים תקציביים · ${money(tot)}</div>
  <div class="grid3">${bigNum('מכלל ההעברות', pctS(tot, all), C.blue, 'במערך בתקופה')}${bigNum('גודי – סה״כ', kmoney(rest + chog), C.green, 'מסעדות ' + kmoney(rest))}${bigNum('הזנה לחוגר', kmoney(chog), C.orange, FIN.soldiers(L).toLocaleString('he-IL') + ' הזנות')}</div>
  <div class="h2">לפי סל תקציבי</div>${distRows(bItems, tot)}
  <div class="h2">לפי מקור תקציבי</div>${distRows(S.filter(s => byS[s.id]).map(s => ({ name: s.name, v: byS[s.id], color: s.color, d: pctS(byS[s.id], sysS[s.id]) + ' מהמקור במערך' })), tot)}
  <div class="h2">התפלגות חודשית</div>${monthBars(mv)}
  <div class="h2">היסטוריית העברות</div><div class="stack">${FIN.transfers({ ent: e.id }).slice(0, 30).map(trRow).join('') || '<div class="empty">אין העברות</div>'}</div>
  ${e.kind !== 'מרחב' ? `<button class="big ghost" style="margin-top:12px" data-a="editUnit" data-id="${esc(e.id)}">עריכת ${esc(e.kind)}</button>` : ''}
  <button class="big green" style="margin-top:12px" data-a="finReport" data-v="תיקייה" data-id="${esc(e.id)}">דוח ייעודי – ${esc(e.name)}</button>`;
}

/* ---------- basket and source pages ---------- */
function viewBasketPage() {
  const b = FIN.basket(V.param); if (!b) { V.view = 'budget'; return viewFin(); }
  const R = finRange(), L = FIN.transfers({ basket: b.id, range: R }), tot = FIN.sum(L), all = FIN.sum(FIN.transfers({ range: R }));
  const byE = FIN.group(L, t => t.ent), byS = FIN.group(L, t => t.source), E = FIN.ents(), S = FIN.sources();
  const subs = (b.subs || []).map(([s, l]) => ({ name: l, v: FIN.sum(L.filter(t => t.sub === s)), color: b.color, d: s === 'chogar' ? FIN.soldiers(L).toLocaleString('he-IL') + ' הזנות לחיילים' : '' }));
  return `${topbar('סל ' + b.name, { back: true, pre: 'סל תקציבי' })}${periodBar()}
  <div class="tile" style="background:${b.color};color:${fgOn(b.color)};margin-top:12px;gap:6px"><span class="l">${esc(finLabel())}</span><b style="font-size:36px;font-weight:900;line-height:1">${money(tot)}</b><span class="s">${pctS(tot, all)} מכלל ההעברות במערך · ${L.length} העברות${b.fixed ? ' · מקור קבוע: ' + esc(FIN.sname(b.fixed)) : ''}</span></div>
  ${subs.length ? `<div class="h2">תתי־סלים</div>${distRows(subs, tot)}` : ''}
  <div class="h2">לפי מרחב / מרכז / יחידה</div>${distRows(E.filter(e => byE[e.id]).map(e => ({ name: e.name, v: byE[e.id], color: e.color, a: `data-a="folder" data-id="${esc(e.id)}"` })), tot)}
  <div class="h2">לפי מקור תקציבי</div>${distRows(S.filter(s => byS[s.id]).map(s => ({ name: s.name, v: byS[s.id], color: s.color })), tot)}
  <div class="h2">התפלגות חודשית</div>${monthBars(monthVals((a, c) => FIN.sum(FIN.transfers({ basket: b.id, range: [a, c] }))), { color: b.color })}
  <div class="h2">העברות בתקופה</div><div class="stack">${L.slice(0, 40).map(trRow).join('') || '<div class="empty">אין העברות</div>'}</div>`;
}
function viewSourcePage() {
  const s = FIN.sources().find(x => x.id === V.param); if (!s) { V.view = 'budget'; return viewFin(); }
  const R = finRange(), L = FIN.transfers({ source: s.id, range: R }), tot = FIN.sum(L), all = FIN.sum(FIN.transfers({ range: R }));
  const byE = FIN.group(L, t => t.ent), byB = FIN.group(L, t => t.basket), E = FIN.ents(), B = FIN.baskets().filter(b => byB[b.id]);
  return `${topbar(s.name, { back: true, pre: 'מקור תקציבי' })}${periodBar()}
  <div class="tile" style="background:${s.color};color:${fgOn(s.color)};margin-top:12px;gap:6px"><span class="l">${esc(finLabel())}</span><b style="font-size:36px;font-weight:900;line-height:1">${money(tot)}</b><span class="s">${pctS(tot, all)} מכלל ההעברות במערך</span></div>
  <div class="h2">לפי סל תקציבי</div>${distRows(B.map(b => ({ name: b.name, v: byB[b.id], color: b.color })), tot)}
  <div class="h2">לפי מרחב / מרכז / יחידה</div>${distRows(E.filter(e => byE[e.id]).map(e => ({ name: e.name, v: byE[e.id], color: e.color, a: `data-a="folder" data-id="${esc(e.id)}"` })), tot)}
  <div class="h2">סל × מרחב / מרכז / יחידה</div>${matrix(['מרחב / יחידה'].concat(B.map(b => b.name), ['סה״כ']), E.filter(e => byE[e.id]).map(e => [e.name].concat(B.map(b => kmoney(FIN.sum(L.filter(t => t.ent === e.id && t.basket === b.id)))), [kmoney(byE[e.id])])))}
  <div class="h2">התפלגות חודשית</div>${monthBars(monthVals((a, c) => FIN.sum(FIN.transfers({ source: s.id, range: [a, c] }))), { color: s.color })}`;
}

/* ---------- sheets ---------- */
function transferSheet(id, pre = {}) {
  const t = id ? Store.get('transfer', id) : null; if (id && !t) return toast('ההעברה לא נמצאה', 'err');
  const x = t || { id: uid(), ent: pre.ent || fin.ent || '', basket: pre.basket || 'kaveret', sub: '', source: 'atal', amount: '', soldiers: '', perSoldier: '', date: today(), notes: '', hist: [] };
  openSheet(t ? 'עריכת העברה תקציבית' : 'העברה תקציבית חדשה', `
    <label class="f">מרחב / מרכז / יחידה<select id="t-ent"><option value="">בחירה…</option>${entOpts(x.ent)}</select></label>
    <button type="button" class="chip" data-a="newUnit" style="align-self:flex-start">+ הוספת מרכז / יחידה</button>
    <div class="grid2"><label class="f">סל תקציבי<select id="t-basket" data-change="tBasket">${FIN.baskets().map(b => `<option value="${b.id}" ${x.basket === b.id ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}</select></label>
    <label class="f">מקור תקציבי<select id="t-source">${FIN.sources().map(s => `<option value="${s.id}" ${x.source === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label></div>
    <div id="t-subBox"></div>
    <div id="t-amtBox"></div>
    <label class="f">תאריך${x.sub === 'chogar' ? ' ההזנה' : ''}<input id="t-date" type="date" value="${esc(x.date)}"></label>
    <label class="f">הערות<textarea id="t-notes" maxlength="1000">${esc(x.notes)}</textarea></label>
    ${t && (t.hist || []).length ? `<div class="f">היסטוריית שינויים<div class="card stack" style="gap:4px;background:var(--bg)">${t.hist.slice().reverse().map(h => `<div style="font-size:13px;color:#fff;font-weight:600"><span class="sub">${esc(h.t)}</span> · ${esc(h.text)}</div>`).join('')}</div></div>` : ''}`,
    { save: async () => {
        const basket = val('t-basket'), b = FIN.basket(basket), sub = b && b.subs ? (document.querySelector('#t-sub button.on') || {}).dataset?.v || '' : '';
        const n = Object.assign({}, x, { ent: val('t-ent'), basket, sub, source: b && b.fixed ? b.fixed : val('t-source'), date: val('t-date'), notes: val('t-notes') });
        if (sub === 'chogar') { n.soldiers = Math.round(+val('t-soldiers') || 0); n.perSoldier = +val('t-per') || 0; n.amount = n.soldiers * n.perSoldier; if (!(n.soldiers > 0)) return bad('יש להזין כמות חיילים'); if (!(n.perSoldier > 0)) return bad('יש להזין סכום הזנה לחייל'); }
        else { n.amount = +val('t-amount'); n.soldiers = ''; n.perSoldier = ''; if (!(n.amount > 0)) return bad('יש להזין סכום חיובי'); }
        if (!n.ent) return bad('יש לבחור מרחב / מרכז / יחידה'); if (b && b.subs && !sub) return bad('יש לבחור תת־סל בגודי'); if (!n.date) return bad('יש לבחור תאריך');
        const h = (x.hist || []).slice(), st = nowStamp();
        if (!t) h.push({ t: st, text: 'נוצרה · ' + money(n.amount) });
        else { const ch = []; if (t.amount !== n.amount) ch.push('סכום ' + money(t.amount) + ' ← ' + money(n.amount)); if (t.ent !== n.ent) ch.push('שיוך ' + FIN.ename(t.ent) + ' ← ' + FIN.ename(n.ent)); if (t.basket !== n.basket || t.sub !== n.sub) ch.push('סל ' + FIN.bname(n.basket, n.sub)); if (t.source !== n.source) ch.push('מקור ' + FIN.sname(n.source)); if (t.date !== n.date) ch.push('תאריך ' + dmy(n.date)); h.push({ t: st, text: ch.join(' · ') || 'עודכנה' }); }
        n.hist = h.slice(-30); n.created = n.created || new Date().toISOString();
        await Store.put('transfer', n); Store.log('העברה ' + money(n.amount) + ' · ' + FIN.bname(n.basket, n.sub) + ' · ' + FIN.ename(n.ent)); toast('ההעברה נשמרה'); return true; },
      del: t ? async () => { await Store.del('transfer', t.id); Store.log('העברה נמחקה · ' + money(FIN.tamount(t)) + ' · ' + FIN.ename(t.ent)); toast('ההעברה נמחקה'); return true; } : null });
  tFields(x);
}
/* sub-basket and amount fields follow the chosen basket (gudi → sub-basket; chogar → soldiers × amount; ימ״מ → fixed source) */
function tFields(x) {
  const b = FIN.basket(val('t-basket')), sub = b && b.subs ? (x.sub || (document.querySelector('#t-sub button.on') || {}).dataset?.v || '') : '';
  const srcSel = document.getElementById('t-source');
  if (srcSel) { srcSel.disabled = !!(b && b.fixed); if (b && b.fixed) srcSel.value = b.fixed; }
  const sb = document.getElementById('t-subBox');
  sb.innerHTML = b && b.subs ? `<div class="f">תת־סל<div class="opts" id="t-sub" style="grid-template-columns:repeat(${b.subs.length},minmax(0,1fr))">${b.subs.map(([s, l]) => `<button type="button" data-a="tSub" data-v="${s}" class="${sub === s ? 'on' : ''}" style="--c:${b.color || C.green};--fc:${fgOn(b.color || C.green)}">${esc(l)}</button>`).join('')}</div></div>` : (b && b.fixed ? `<div class="sub">מקור קבוע לסל ${esc(b.name)}: <b style="color:#fff">${esc(FIN.sname(b.fixed))}</b></div>` : '');
  const ab = document.getElementById('t-amtBox');
  ab.innerHTML = sub === 'chogar'
    ? `<div class="sub">מענה לחיילים שאינם מקבלים מענה הזנה בתוך היחידה</div><div class="grid2"><label class="f">כמות חיילים<input id="t-soldiers" type="number" min="1" inputmode="numeric" data-input="tCalc" value="${esc(x.soldiers || '')}"></label><label class="f">סכום הזנה לחייל ₪<input id="t-per" type="number" min="0" inputmode="decimal" data-input="tCalc" value="${esc(x.perSoldier || '')}"></label></div><div class="card" style="background:var(--bg);padding:10px 14px;display:flex;justify-content:space-between"><span class="sub">סך עלות ההזנה</span><b id="t-total">${money((+x.soldiers || 0) * (+x.perSoldier || 0))}</b></div>`
    : `<label class="f">סכום שהועבר ₪<input id="t-amount" type="number" min="0" inputmode="decimal" value="${esc(x.amount || '')}"></label>`;
}
function unitSheet(id) {
  const u = id ? Store.get('unit', id) : null, x = u || { id: 'u' + uid(), name: '', kind: 'יחידה', notes: '' };
  const linked = u ? Store.list('transfer').filter(t => t.ent === u.id).length + Store.list('contract').filter(c => c.kid === u.id).length : 0;
  const back = SH.reopen; SH.reopen = null;
  openSheet(u ? 'עריכת ' + u.kind : 'מרכז / יחידה חדשים', `<div class="grid2"><label class="f">סוג<select id="u-kind">${['מרכז', 'יחידה'].map(k => `<option ${x.kind === k ? 'selected' : ''}>${k}</option>`).join('')}</select></label><label class="f">שם<input id="u-name" value="${esc(x.name)}" maxlength="60"></label></div>
    <label class="f">הערות<textarea id="u-notes" maxlength="500">${esc(x.notes)}</textarea></label>
    <p class="sub" style="margin:0">לכל מרכז או יחידה נפתחת תיקייה ייעודית, והם מופיעים אוטומטית ברשימות הבחירה, בדוחות ובלוח הבקרה. הם לא משויכים למרחב או למטבח.</p>
    ${u && linked ? `<p class="sub" style="margin:0">משויכות ${linked} רשומות – לא ניתן למחוק עד שהן יועברו או יימחקו.</p>` : ''}`,
    { save: async () => {
        const n = Object.assign({}, x, { name: val('u-name'), kind: val('u-kind'), notes: val('u-notes') });
        if (!n.name) return bad('יש להזין שם'); if (FIN.ents().some(e => e.id !== n.id && e.name === n.name)) return bad('כבר קיים שם כזה');
        await Store.put('unit', n); Store.log((u ? 'עודכן ' : 'נוסף ') + n.kind + ': ' + n.name); toast('נשמר'); if (back) setTimeout(() => back(n.id), 50); return true; },
      del: u && !linked ? async () => { await Store.del('unit', u.id); Store.log('נמחק ' + u.kind + ': ' + u.name); toast('נמחק'); if (V.view === 'folder' && V.param === u.id) back0(); return true; } : null });
}
const back0 = () => { V.stack = []; V.view = 'budget'; V.param = null; };
function contractSheet(id, pre = {}) {
  const c = id ? Store.get('contract', id) : null, T = today();
  const x = c || { id: uid(), kid: pre.kid || fin.ent || '', kitchenName: '', company: '', num: '', start: T, end: addDays(T, 365), cost: '', costType: 'year', status: 'פעיל', notes: '', costHist: [] };
  const s = c ? D.contractState(c) : null, cos = [...new Set(Store.list('contract').map(k => k.company).filter(Boolean))];
  openSheet(c ? 'חוזה – ' + FIN.ename(c.kid) : 'חוזה הסעדה חדש', `${s ? `<div class="tile" style="background:${s.color};color:${fgOn(s.color)}"><span class="l">${s.status}</span><span class="n">${s.ended ? 'הסתיים' : s.dl + ' ימים'}</span><span class="s">לסיום ב-${dmy(c.end)} · קצב שנתי ${money(FIN.annual(c))}</span></div>` : ''}
    <label class="f">מרחב / מרכז / יחידה<select id="f-kid" data-change="cEnt"><option value="">בחירה…</option>${entOpts(x.kid)}</select></label>
    <label class="f">שם המטבח<input id="f-kname" value="${esc(FIN.ent(x.kid) && FIN.ent(x.kid).kitchen ? FIN.ent(x.kid).kitchenName : x.kitchenName || '')}" maxlength="60" ${FIN.ent(x.kid) && FIN.ent(x.kid).kitchen ? 'readonly' : ''} placeholder="שיוך אוטומטי במרחבים הקבועים"></label>
    <div class="grid2"><label class="f">חברה אזרחית<input id="f-company" value="${esc(x.company)}" maxlength="60" list="f-cos" autocomplete="off"><datalist id="f-cos">${cos.map(v => `<option value="${esc(v)}"></option>`).join('')}</datalist></label><label class="f">מספר חוזה<input id="f-num" value="${esc(x.num || '')}" maxlength="30"></label>
    <label class="f">עלות החוזה ₪<input id="f-cost" type="number" min="0" inputmode="decimal" value="${esc(x.cost)}"></label><label class="f">סוג העלות<select id="f-ctype">${COST_TYPES.map(([v, l]) => `<option value="${v}" ${(x.costType || 'year') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <label class="f">תחילת חוזה<input id="f-start" type="date" value="${esc(x.start)}"></label><label class="f">סיום חוזה<input id="f-end" type="date" value="${esc(x.end)}"></label></div>
    ${c ? `<label class="f">אם העלות השתנתה – בתוקף מתאריך<input id="f-from" type="date" value="${T < c.start ? c.start : T > c.end ? c.end : T}"></label>` : ''}
    <label class="f">סטטוס<select id="f-status">${CON_ST.map(v => `<option ${x.status === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    ${c && (c.costHist || []).length ? `<div class="f">היסטוריית עלויות<div class="card stack" style="gap:4px;background:var(--bg)">${c.costHist.map(h => `<div style="font-size:13px;color:#fff;font-weight:600">${dmy(h.from)} · ${money(h.cost)} ${COST_TYPE_NAME[h.type]}${h.at ? ` <span class="sub">(עודכן ${esc(h.at)})</span>` : ''}</div>`).join('')}</div></div>` : ''}
    ${c ? `<div class="f">לוח התראות<div class="grid2">${Store.settings().contractDays.map(n => { const d = addDays(c.end, -n), p = daysTo(d) < 0; return `<div class="card" style="background:var(--bg);padding:10px"><b style="color:${p ? 'var(--sub)' : '#fff'}">${n ? n + ' יום לפני' : 'יום הסיום'}</b><div class="sub">${dmy(d)}${p ? ' · עבר' : ''}</div></div>`; }).join('')}</div></div>` : ''}
    <label class="f">הערות<textarea id="f-notes">${esc(x.notes || '')}</textarea></label>`,
    { save: async () => {
        const e = FIN.ent(val('f-kid'));
        const n = Object.assign({}, x, { kid: val('f-kid'), kitchenName: e && e.kitchen ? e.kitchenName : val('f-kname'), company: val('f-company'), num: val('f-num'), cost: +val('f-cost') || 0, costType: val('f-ctype'), start: val('f-start'), end: val('f-end'), status: val('f-status'), notes: val('f-notes') });
        if (!n.kid) return bad('יש לבחור מרחב / מרכז / יחידה'); if (!n.company) return bad('יש להזין חברה אזרחית'); if (!(n.cost > 0)) return bad('יש להזין עלות חוזה'); if (!n.start || !n.end) return bad('יש להזין תאריכי תחילה וסיום'); if (n.start > n.end) return bad('תאריך הסיום לפני ההתחלה');
        const hist = (c && c.costHist && c.costHist.length ? c.costHist : c ? [{ from: c.start, cost: +c.cost || 0, type: c.costType || 'year' }] : []).map(h => Object.assign({}, h));
        if (!c) hist.push({ from: n.start, cost: n.cost, type: n.costType, at: nowStamp() });
        else if (+c.cost !== n.cost || (c.costType || 'year') !== n.costType) {
          let from = val('f-from') || today(); if (from < n.start) from = n.start; if (from > n.end) from = n.end;
          const keep = hist.filter(h => h.from < from); if (!keep.length) keep.push({ from: n.start, cost: n.cost, type: n.costType, at: nowStamp() }); else keep.push({ from, cost: n.cost, type: n.costType, at: nowStamp() });
          hist.length = 0; hist.push(...keep);
        }
        if (hist.length) hist[0].from = n.start;
        n.costHist = hist;
        await Store.put('contract', n); Store.log('חוזה ' + n.company + ' · ' + FIN.ename(n.kid) + (c && +c.cost !== n.cost ? ' · עלות ' + money(c.cost) + ' ← ' + money(n.cost) : '')); toast('החוזה נשמר'); return true; },
      del: c ? async () => { await Store.del('contract', c.id); Store.log('חוזה נמחק: ' + c.company); toast('החוזה נמחק'); return true; } : null });
}

/* ---------- reports ---------- */
const FIN_RTYPES = ['סלים תקציביים', 'חוזי הסעדה', 'תמונת מצב למפקד', 'תיקייה'];
function finReportData(type, ent) {
  const R = finRange(), K = [], S = [], E = FIN.ents().filter(e => !ent || e.id === ent), B = FIN.baskets(), SO = FIN.sources();
  const L = FIN.transfers({ ent, range: R }), tot = FIN.sum(L), y = fin.p.year;
  const monthsRows = fn => MONTHS.map((m, i) => { const a = y + '-' + pad(i + 1) + '-01', b = y + '-' + pad(i + 1) + '-' + pad(new Date(y, i + 1, 0).getDate()); return [m].concat(fn(a, b)); });
  const basketsPart = () => {
    const byB = FIN.group(L, t => t.basket), byS = FIN.group(L, t => t.source), gudi = L.filter(t => t.basket === 'gudi'), rest = FIN.sum(gudi.filter(t => t.sub === 'rest')), chog = FIN.sum(gudi.filter(t => t.sub === 'chogar'));
    K.push(['סך הסלים התקציביים', money(tot), C.blue], ['גודי – סה״כ', money(rest + chog), C.green], ['הזנות לחוגר', FIN.soldiers(L).toLocaleString('he-IL') + ' חיילים', C.orange], ['עלות הזנה לחוגר', money(chog), C.purple]);
    const bRows = []; B.forEach(b => { if (!byB[b.id]) return; bRows.push([b.name, money(byB[b.id]), pctS(byB[b.id], tot)]); (b.subs || []).forEach(([s, l]) => { const v = FIN.sum(L.filter(t => t.basket === b.id && t.sub === s)); if (v) bRows.push(['  ' + b.name + ' – ' + l, money(v), pctS(v, byB[b.id]) + ' מגודי']); }); });
    S.push({ h: 'לפי סל תקציבי', head: ['סל', 'סכום', '%'], rows: bRows });
    S.push({ h: 'לפי מקור תקציבי', head: ['מקור', 'סכום', '%'], rows: SO.filter(s => byS[s.id]).map(s => [s.name, money(byS[s.id]), pctS(byS[s.id], tot)]) });
    if (!ent) { const byE = FIN.group(L, t => t.ent); S.push({ h: 'לפי מרחב / מרכז / יחידה', head: ['שם', 'סוג', 'סכום', '%'], rows: E.filter(e => byE[e.id]).map(e => [e.name, e.kind, money(byE[e.id]), pctS(byE[e.id], tot)]) });
      S.push({ h: 'סל × מרחב / מרכז / יחידה', head: ['שם'].concat(B.filter(b => byB[b.id]).map(b => b.name)), rows: E.filter(e => byE[e.id]).map(e => [e.name].concat(B.filter(b => byB[b.id]).map(b => money(FIN.sum(L.filter(t => t.ent === e.id && t.basket === b.id)))))) }); }
    S.push({ h: 'סל × מקור תקציבי', head: ['סל'].concat(SO.map(s => s.name)), rows: B.filter(b => byB[b.id]).map(b => [b.name].concat(SO.map(s => money(FIN.sum(L.filter(t => t.basket === b.id && t.source === s.id)))))) });
    const yl = FIN.transfers({ ent, range: [y + '-01-01', y + '-12-31'] }), yt = FIN.sum(yl);
    S.push({ h: 'סכומים ואחוזים לפי חודש – ' + y, head: ['חודש', 'סכום', '% מהשנה'].concat(B.filter(b => yl.some(t => t.basket === b.id)).map(b => b.name)), rows: monthsRows((a, b) => { const ml = yl.filter(t => t.date >= a && t.date <= b), v = FIN.sum(ml); return [money(v), pctS(v, yt)].concat(B.filter(x => yl.some(t => t.basket === x.id)).map(x => money(FIN.sum(ml.filter(t => t.basket === x.id))))); }) });
    S.push({ h: 'רבעונים וחציונים – ' + y, head: ['תקופה', 'סכום', '%'], rows: [1, 2, 3, 4].map(q => { const r = finRange({ mode: 'q', year: y, idx: q }), v = FIN.sum(yl.filter(t => t.date >= r[0] && t.date <= r[1])); return [QUART[q - 1], money(v), pctS(v, yt)]; }).concat([1, 2].map(h => { const r = finRange({ mode: 'h', year: y, idx: h }), v = FIN.sum(yl.filter(t => t.date >= r[0] && t.date <= r[1])); return [HALF[h - 1], money(v), pctS(v, yt)]; })) });
    S.push({ h: 'הזנות לחוגר', head: ['תאריך', 'שם', 'מקור', 'חיילים', 'לחייל', 'סה״כ'], rows: L.filter(t => t.sub === 'chogar').map(t => [dmy(t.date), FIN.ename(t.ent), FIN.sname(t.source), t.soldiers, money(t.perSoldier), money(FIN.tamount(t))]) });
    S.push({ h: 'פירוט העברות', head: ['תאריך', 'שם', 'סל', 'מקור', 'סכום', 'הערות'], rows: L.slice().reverse().map(t => [dmy(t.date), FIN.ename(t.ent), FIN.bname(t.basket, t.sub), FIN.sname(t.source), money(FIN.tamount(t)), t.notes || '']) });
  };
  const contractsPart = () => {
    const cs = FIN.contracts({ ent }), I = cs.map(c => contractInfo(c, R)), ct = I.reduce((s, x) => s + x.cost, 0), act = I.filter(x => !x.s.ended);
    K.push(['עלות חוזים בתקופה', money(ct), C.teal], ['חוזים פעילים', act.length, C.green], ['מטבחים מאוזרחים', new Set(act.map(x => FIN.kitchenOf(x.c) || x.c.kid)).size, C.purple], ['לקראת סיום (90 יום)', act.filter(x => x.s.dl <= 90).length, C.red]);
    S.push({ h: 'חוזי הסעדה', head: ['שם', 'מטבח', 'חברה', 'עלות', 'סוג', 'קצב שנתי', 'בתקופה', 'תחילה', 'סיום', 'סטטוס'], rows: I.map(x => [FIN.ename(x.c.kid), FIN.kitchenOf(x.c), x.c.company, money(x.c.cost), COST_TYPE_NAME[x.c.costType || 'year'], money(x.annual), money(x.cost), dmy(x.c.start), dmy(x.c.end), x.s.status]) });
    const byCo = {}; I.forEach(x => byCo[x.c.company] = (byCo[x.c.company] || 0) + x.cost);
    S.push({ h: 'לפי חברה אזרחית', head: ['חברה', 'עלות בתקופה', '%'], rows: Object.keys(byCo).map(k => [k, money(byCo[k]), pctS(byCo[k], ct)]) });
    S.push({ h: 'עלות חוזים לפי חודש – ' + y, head: ['חודש', 'עלות'], rows: monthsRows((a, b) => [money(FIN.ccost(cs, [a, b]))]) });
    S.push({ h: 'היסטוריית עלויות', head: ['חוזה', 'מתאריך', 'עלות', 'סוג'], rows: [].concat(...cs.map(c => FIN.segs(c).map(h => [FIN.ename(c.kid) + ' · ' + c.company, dmy(h.from), money(h.cost), COST_TYPE_NAME[h.type]]))) });
  };
  const cmdPart = () => {
    const N = cmdNumbers(ent, R);
    K.push(['עלויות חוזי הסעדה', money(N.con), C.teal], ['כלל הסלים התקציביים', money(N.bas), C.yellow], ['סך העלות הכוללת', money(N.tot), C.blue], ['חוזים / סלים', pctS(N.con, N.tot) + ' / ' + pctS(N.bas, N.tot), C.purple]);
    S.push({ h: 'עלות כוללת לפי מרחב / מרכז / יחידה', head: ['שם', 'סוג', 'חוזים', 'סלים', 'סה״כ', '% מהכולל'], rows: E.map(e => Object.assign({ e }, cmdNumbers(e.id, R))).filter(x => x.tot).sort((a, b) => b.tot - a.tot).map(x => [x.e.name, x.e.kind, money(x.con), money(x.bas), money(x.tot), pctS(x.tot, N.tot)]) });
    S.push({ h: 'לפי חודש – ' + y, head: ['חודש', 'חוזים', 'סלים', 'סה״כ'], rows: monthsRows((a, b) => { const n = cmdNumbers(ent, [a, b]); return [money(n.con), money(n.bas), money(n.tot)]; }) });
    S.push({ h: 'השוואה בין שנות פעילות', head: ['שנה', 'חוזים', 'סלים', 'סה״כ'], rows: finYears().map(yy => { const n = cmdNumbers(ent, [yy + '-01-01', yy + '-12-31']); return [String(yy), money(n.con), money(n.bas), money(n.tot)]; }) });
  };
  let title;
  if (type === 'סלים תקציביים') { title = 'דוח סלים תקציביים'; basketsPart(); }
  else if (type === 'חוזי הסעדה') { title = 'דוח חוזי הסעדה'; contractsPart(); }
  else if (type === 'תמונת מצב למפקד') { title = 'דוח מסכם למפקד'; cmdPart(); const k = K.splice(0); basketsPart(); contractsPart(); K.splice(0, K.length, ...k); }
  else { title = 'דוח תיקייה'; cmdPart(); const k = K.splice(0); contractsPart(); basketsPart(); K.splice(0, K.length, ...k); }
  return { title, scope: ent ? FIN.ename(ent) : 'כלל המערך', period: finLabel(), kpis: K, sections: S, made: nowStamp() };
}

/* ---------- alerts: none beyond contract dates (handled in the general engine) ---------- */

/* ---------- actions ---------- */
const FIN_ACTIONS = {
  finTab: b => { fin.tab = b.dataset.v; if (V.view !== 'budget') tab('budget'); else render(); },
  fpMode: b => { const m = b.dataset.v, T = today(); fin.p.mode = m; const mo = +T.slice(5, 7);
    if (m === 'h') fin.p.idx = mo <= 6 ? 1 : 2; else if (m === 'q') fin.p.idx = Math.ceil(mo / 3); else if (m === 'm') fin.p.idx = mo;
    if (m === 'r' && !fin.p.from) { fin.p.from = fin.p.year + '-01-01'; fin.p.to = fin.p.year === +T.slice(0, 4) ? T : fin.p.year + '-12-31'; }
    if (V.view === 'reports') ui.report = null; render(); },
  fpIdx: b => { fin.p.idx = +b.dataset.v; if (V.view === 'reports') ui.report = null; render(); },
  folder: b => go('folder', b.dataset.id),
  folderSwap: b => { V.param = b.dataset.id; render(); },
  finBasketPage: b => go('basketPage', b.dataset.id),
  finSourcePage: b => go('sourcePage', b.dataset.id),
  newTransfer: b => transferSheet(null, { ent: b.dataset.ent }),
  transfer: b => transferSheet(b.dataset.id),
  newUnit: () => { if ($('#sheet').classList.contains('open') && $('#t-ent')) { const keep = { ent: '', basket: val('t-basket') }; SH.reopen = id => transferSheet(null, Object.assign(keep, { ent: id })); } unitSheet(null); },
  editUnit: b => unitSheet(b.dataset.id),
  tSub: b => { b.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); tFields({ sub: b.dataset.v, soldiers: val('t-soldiers'), perSoldier: val('t-per'), amount: val('t-amount') }); },
  finReport: b => { ui.reportType = b.dataset.v; ui.reportScope = b.dataset.id || (b.dataset.v === 'תיקייה' ? V.param : fin.ent) || ''; makeReport(); go('reports'); },
  addBasket: async () => { const n = val('cfg-basket'); if (!n) return toast('יש להזין שם סל', 'err'); if (FIN.baskets().some(b => b.name === n)) return toast('הסל כבר קיים', 'err'); const c = FIN.cfg(); await Store.put('meta', Object.assign({}, c, { id: 'fincfg', baskets: c.baskets.concat({ id: 'b' + uid(), name: n }) })); Store.log('נוסף סל תקציבי: ' + n); toast('הסל נוסף'); },
  addSource: async () => { const n = val('cfg-source'); if (!n) return toast('יש להזין שם מקור', 'err'); if (FIN.sources().some(s => s.name === n)) return toast('המקור כבר קיים', 'err'); const c = FIN.cfg(); await Store.put('meta', Object.assign({}, c, { id: 'fincfg', sources: c.sources.concat({ id: 's' + uid(), name: n }) })); Store.log('נוסף מקור תקציבי: ' + n); toast('המקור נוסף'); }
};
const FIN_CHANGE = {
  finYear: e => { fin.p.year = +e.value; if (fin.p.mode === 'r') { fin.p.from = fin.p.year + '-01-01'; fin.p.to = fin.p.year + '-12-31'; } if (V.view === 'reports') ui.report = null; render(); },
  finFrom: e => { if (e.value) { fin.p.from = e.value; fin.p.year = +e.value.slice(0, 4); } if (V.view === 'reports') ui.report = null; render(); },
  finTo: e => { if (e.value) fin.p.to = e.value; if (V.view === 'reports') ui.report = null; render(); },
  finEnt: e => { fin.ent = e.value; render(); },
  finBasket: e => { fin.basket = e.value; render(); },
  finSource: e => { fin.source = e.value; render(); },
  tBasket: () => tFields({ sub: '', soldiers: val('t-soldiers'), perSoldier: val('t-per'), amount: val('t-amount') }),
  cEnt: e => { const x = FIN.ent(e.value), k = $('#f-kname'); if (!k) return; if (x && x.kitchen) { k.value = x.kitchenName; k.readOnly = true; } else { if (k.readOnly) k.value = ''; k.readOnly = false; } }
};
function finInput(e) {
  if (e.dataset.input === 'finQ') { fin.q = e.value; const l = $('#finListBox'); if (l) l.innerHTML = finListRows(FIN.transfers({ ent: fin.ent, basket: fin.basket, source: fin.source, q: fin.q })); return true; }
  if (e.dataset.input === 'tCalc') { const t = $('#t-total'); if (t) t.textContent = money((+val('t-soldiers') || 0) * (+val('t-per') || 0)); return true; }
  return false;
}
function finSettings() {
  const units = FIN.ents().filter(e => e.kind !== 'מרחב'), c = FIN.cfg();
  return `<div class="h2">מרחבים, מרכזים ויחידות <button data-a="newUnit">+ הוספה</button></div>
  <div class="card stack" style="gap:6px"><div class="sub">5 המרחבים קבועים, וכל מרחב משויך למטבח שלו: ${FIN.ents().filter(e => e.kind === 'מרחב').map(e => esc(e.name) + ' ← ' + esc(e.kitchenName)).join(' · ')}</div>
  ${units.map(u => `<button class="row" data-a="editUnit" data-id="${esc(u.id)}" style="background:var(--bg)"><span class="stripe" style="background:${u.color}"></span><span style="flex:1"><span class="t">${esc(u.name)}</span><span class="d">${esc(u.kind)}</span></span></button>`).join('') || '<span class="sub">עדיין לא נוספו מרכזים או יחידות</span>'}</div>
  <div class="h2">סלים ומקורות תקציביים</div>
  <div class="card stack" style="gap:8px"><div class="sub">סלים: ${FIN.baskets().map(b => esc(b.name) + (b.subs ? ' (' + b.subs.map(s => s[1]).join(', ') + ')' : '')).join(' · ')}</div>
  <div style="display:flex;gap:8px"><label class="f" style="flex:1"><input id="cfg-basket" placeholder="שם סל חדש" maxlength="40"></label><button class="big" style="width:auto;padding:0 18px" data-a="addBasket">הוספת סל</button></div>
  <div class="sub">מקורות: ${FIN.sources().map(s => esc(s.name)).join(' · ')} · בימ״מ המקור קבוע: זכויות מזון מילואים</div>
  <div style="display:flex;gap:8px"><label class="f" style="flex:1"><input id="cfg-source" placeholder="שם מקור חדש" maxlength="40"></label><button class="big" style="width:auto;padding:0 18px" data-a="addSource">הוספת מקור</button></div></div>`;
}

/* ---------- demo data (only on explicit request) ---------- */
function finSeed() {
  const out = [], T = today(), y = +T.slice(0, 4), curM = +T.slice(5, 7);
  out.push(['unit', { id: 'u_demo1', name: 'מרכז הדרכה [דמה]', kind: 'מרכז', notes: '' }], ['unit', { id: 'u_demo2', name: 'יחידה א׳ [דמה]', kind: 'יחידה', notes: '' }]);
  let seed = 11; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const ents = KITCHEN_IDS.concat(['u_demo1', 'u_demo2']), scale = { north: 1.1, center: 1.3, center_branch: .7, jerusalem: .9, south: 1, u_demo1: .45, u_demo2: .3 };
  const plan = [['kaveret', 14000, 'atal'], ['shufersal', 9000, 'pikud'], ['yamam', 6000, 'miluim'], ['shipurim', 5000, 'atal'], ['gudi:rest', 7000, 'pikud'], ['gudi:chogar', 0, 'atal'], ['gidron', 4000, 'miluim'], ['hasada', 11000, 'atal']];
  let n = 0;
  [y - 1, y].forEach(yy => { const last = yy === y ? curM : 12;
    for (let m = 1; m <= last; m++) ents.forEach(ent => plan.forEach(([bk, base, src]) => {
      if (rnd() > (yy === y ? .26 : .16)) return; const [b, sub] = bk.split(':'), d = yy + '-' + pad(m) + '-' + pad(1 + Math.floor(rnd() * (yy === y && m === curM ? Math.max(1, +T.slice(8, 10) - 1) : 27)));
      const source = b === 'yamam' ? 'miluim' : rnd() < .7 ? src : CATS[Math.floor(rnd() * 3)][0];
      const t = { id: 'tr' + (n++), ent, basket: b, sub: sub || '', source, date: d, notes: 'נתוני דמה', hist: [{ t: dm(d), text: 'נוצרה (דמה)' }], created: d };
      if (sub === 'chogar') { t.soldiers = 10 + Math.floor(rnd() * 60); t.perSoldier = [35, 40, 45, 50][Math.floor(rnd() * 4)]; t.amount = t.soldiers * t.perSoldier; }
      else t.amount = Math.round(base * scale[ent] * (.6 + rnd() * .8) / 100) * 100;
      out.push(['transfer', t]);
    }));
  });
  return out;
}
