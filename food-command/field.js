/* FOOD COMMAND – משובים: סקר שביעות רצון, QR → Google Forms → Sheets → FOOD COMMAND */
'use strict';
const SV_Q = [['taste', 'טעם ואיכות המזון'], ['variety', 'מגוון המנות'], ['quantity', 'כמות המזון'], ['clean', 'ניקיון חדר האוכל'], ['service', 'שירות צוות המטבח'], ['overall', 'שביעות רצון כללית']];
const SV_ST = { 'חדש': C.purple, 'נקרא': C.blue, 'טופל': C.green };
const SV_TITLE = 'סקר שביעות רצון – מדור הסעדה';

/* ---------- data ---------- */
const nowISO = () => { const d = new Date(); return isoOf(d) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()); };
const fdt = s => s ? dmy(s.slice(0, 10)) + ' ' + String(s).slice(11, 16) : '—';
const scoreC = v => v == null ? C.gray : v >= 4 ? C.green : v >= 3 ? C.orange : C.red;
const scoreT = v => v == null ? 'var(--sub)' : v >= 4 ? '#5BE3A6' : v >= 3 ? C.orange : '#FF6B7D';
const fmt1 = v => v == null ? '—' : v.toFixed(1);
const F = {
  all() { return Store.list('survey').sort((a, b) => String(b.submitted_at).localeCompare(String(a.submitted_at))); },
  google() { return Object.assign({ id: 'google', forms: {}, last_sync_at: '', sync_status: '', last_error: '', failed_rows: 0, log: [] }, Store.meta('google', {})); },
  status() { const g = this.google(); return g.sheet_id && g.drive_ok ? 'drive' : KITCHEN_IDS.every(k => g.forms[k]) ? 'forms' : 'demo'; },
  unseen() { return Store.list('survey').filter(s => s.comment && s.status === 'חדש').length; },
  avg(list, q) { const v = list.map(s => +(s.ratings || {})[q]).filter(x => x >= 1 && x <= 5); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; },
  inRange(list) {
    if (fui.range === 'month') { const ym = fui.ym || ymOf(today()); return list.filter(s => String(s.submitted_at).slice(0, 7) === ym); }
    if (fui.range === '90') return list.filter(s => daysTo(String(s.submitted_at).slice(0, 10)) >= -90);
    return list;
  }
};
const rangeLabel = () => fui.range === 'month' ? monthName(fui.ym || ymOf(today())) : fui.range === '90' ? '90 הימים האחרונים' : 'כל התקופה';

/* ---------- alerts (called by computeAlerts) ---------- */
function fieldAlerts(add) {
  const M = 'משובים', th = +Store.settings().svLow || 3.5, ym = ymOf(today());
  F.all().forEach(s => {
    const o = +(s.ratings || {}).overall;
    if (s.comment && s.status === 'חדש') add('sv-new-' + s.id, o && o <= 2 ? 'גבוהה' : 'מידע', M, 'משוב חדש – ' + s.kitchen_name, s.comment.slice(0, 90), ['survey', s.id]);
  });
  D.kitchens().forEach(k => {
    const list = F.all().filter(s => s.kitchen_id === k.id && String(s.submitted_at).slice(0, 7) === ym), a = F.avg(list, 'overall');
    if (list.length >= 5 && a != null && a < th) add('sv-avg-' + k.id + '-' + ym, 'גבוהה', M, 'שביעות רצון נמוכה – ' + k.name, 'ממוצע כללי ' + a.toFixed(1) + ' החודש (' + list.length + ' משיבים)', ['field', 'sum']);
  });
  const g = F.google(); if (g.failed_rows > 0) add('sv-sync-' + g.last_sync_at, 'בינונית', M, g.failed_rows + ' שורות לא נקלטו בייבוא', g.last_error || 'בדקו את קובץ הייבוא', ['svsetup']);
}

/* ---------- views ---------- */
const FTABS = [['sum', 'סיכום'], ['list', 'משובים'], ['qr', 'קודי QR']];
const fui = { tab: 'sum', range: 'month', ym: '', kid: '', tkid: '', onlyText: true, st: '', q: '' };
function viewField() {
  const demo = Store.list('survey').some(s => s.demo), st = F.status(), n = F.unseen();
  return `${topbar('משובים', { pre: SV_TITLE, right: bell() })}
  ${demo || st === 'demo' ? `<div class="card" style="background:#3A2A08;border:2px solid var(--yellow);padding:10px 12px;margin-bottom:12px;font-size:13px;font-weight:700"><b style="color:var(--yellow)">DEMO</b> · ${st === 'demo' ? 'גיליון התשובות עדיין לא חובר. ' : ''}${demo ? 'מוצגות תשובות דמה שאינן אמיתיות.' : ''}</div>` : ''}
  <div class="hs" style="margin-bottom:14px"><div class="seg" style="flex:none">${FTABS.map(([id, l]) => `<button class="${fui.tab === id ? 'on' : ''}" data-a="fTab" data-v="${id}">${l}${id === 'list' && n ? ' (' + n + ')' : ''}</button>`).join('')}</div></div>
  ${syncLine()}
  ${({ sum: fSum, list: fList, qr: fQR })[fui.tab] ? ({ sum: fSum, list: fList, qr: fQR })[fui.tab]() : fSum()}`;
}
function syncLine() {
  const g = F.google(); if (!g.sheet_id) return '';
  const err = !g.drive_ok && g.last_error;
  return `<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin:-4px 0 12px;font-size:13px;font-weight:700">
    <span style="color:${err ? '#FF6B7D' : 'var(--sub)'}">${err ? 'הסנכרון מהגיליון נכשל · ' + esc(g.last_error) : 'מתעדכן אוטומטית מהגיליון' + (g.last_sync_at ? ' · עודכן ' + fdt(g.last_sync_at) : '')}</span>
    <button class="ghost" style="flex:none;padding:6px 12px;border-radius:10px;font-weight:800" data-a="gSync">${syncing ? 'מסנכרן…' : 'רענון'}</button></div>`;
}
function viewSvSetup() {
  return `${topbar('חיבור הסקר', { back: true, pre: SV_TITLE })}${fGoogle()}`;
}
function rangeBar() {
  return `<div class="grid2" style="margin-bottom:12px"><label class="f">תקופה<select id="sv-range" data-change="fSel" data-g="range">${[['month', 'חודש'], ['90', '90 יום'], ['all', 'הכל']].map(([v, l]) => `<option value="${v}" ${fui.range === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
  ${fui.range === 'month' ? `<label class="f">חודש<input type="month" id="sv-ym" data-change="fSel" data-g="ym" value="${fui.ym || ymOf(today())}"></label>` : '<span></span>'}</div>`;
}
function fSum() {
  const all = F.inRange(F.all()), ks = D.kitchens(), ov = F.avg(all, 'overall');
  const qa = SV_Q.slice(0, 5).map(([q, l]) => [l, F.avg(all, q)]).filter(x => x[1] != null).sort((a, b) => a[1] - b[1]);
  const months = [-5, -4, -3, -2, -1, 0].map(n => addMonths(ymOf(today()), n));
  const weak = qa.length ? qa[0] : null;
  return `${rangeBar()}
  <div class="grid2">
    <div class="tile" style="background:${scoreC(ov)};color:${fgOn(scoreC(ov))}"><span class="l">שביעות רצון כללית</span><span class="n">${fmt1(ov)}<span style="font-size:16px"> / 5</span></span><span class="s">${rangeLabel()}</span></div>
    <div class="tile" style="background:var(--blue)"><span class="l">משיבים</span><span class="n">${all.length}</span><span class="s">${all.filter(s => s.comment).length} כתבו מלל חופשי</span></div>
    <div class="tile" style="background:${weak ? scoreC(weak[1]) : C.gray};color:${fgOn(weak ? scoreC(weak[1]) : C.gray)}"><span class="l">הנושא הכי חלש</span><span style="font-size:17px;font-weight:900">${weak ? esc(weak[0]) : '—'}</span><span class="s">${weak ? fmt1(weak[1]) : ''}</span></div>
    <button class="tile" data-a="fTab" data-v="list" style="background:var(--purple)"><span class="l">משובים חדשים</span><span class="n">${F.unseen()}</span><span class="s">ממתינים לקריאה ←</span></button></div>
  <div class="h2">לפי מטבח <span class="sub">לחיצה = המשובים של המטבח</span></div>
  <div class="stack">${ks.map(k => { const l = all.filter(s => s.kitchen_id === k.id), o = F.avg(l, 'overall');
    return `<button class="card" data-a="svKitchen" data-id="${k.id}" style="border:0;color:#fff;text-align:right;border-top:5px solid ${k.color};display:flex;flex-direction:column;gap:8px">
      <span style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:18px">${esc(k.name)}</b><span style="display:flex;align-items:baseline;gap:6px"><span class="sub">${l.length} משיבים · כללי</span><b style="font-size:26px;color:${scoreT(o)}">${fmt1(o)}</b></span></span>
      ${SV_Q.slice(0, 5).map(([q, lbl]) => { const a = F.avg(l, q); return `<span style="display:grid;grid-template-columns:minmax(0,42%) 1fr 30px;gap:8px;align-items:center;font-size:12px"><span class="sub">${lbl}</span><span class="bar" style="height:9px"><i style="width:${a ? a / 5 * 100 : 0}%;background:${scoreC(a)}"></i></span><b style="text-align:left">${fmt1(a)}</b></span>`; }).join('')}</button>`; }).join('')}</div>
  <div class="h2">השוואה בין המטבחים</div>
  <div class="doc"><div style="overflow-x:auto"><table><thead><tr><th>נושא</th>${ks.map(k => `<th>${esc(k.name)}</th>`).join('')}</tr></thead><tbody>${SV_Q.map(([q, l]) => `<tr><td><b>${l}</b></td>${ks.map(k => { const a = F.avg(all.filter(s => s.kitchen_id === k.id), q); return `<td style="font-weight:800;color:${a == null ? '#4A5578' : a >= 4 ? '#0E8A55' : a >= 3 ? '#B85A00' : '#C0152A'}">${fmt1(a)}</td>`; }).join('')}</tr>`).join('')}<tr><td>משיבים</td>${ks.map(k => `<td>${all.filter(s => s.kitchen_id === k.id).length}</td>`).join('')}</tr></tbody></table></div>
  <div style="font-size:11px;color:#4A5578">ירוק 4 ומעלה · כתום 3 עד 3.9 · אדום מתחת ל-3</div></div>
  <div class="h2">מגמה – שביעות רצון כללית <span class="sub">6 חודשים</span></div>
  <div class="card"><div role="img" aria-label="ממוצע שביעות רצון כללית לפי חודש" style="display:flex;align-items:flex-end;gap:8px;height:120px">${months.map(m => { const l = F.all().filter(s => String(s.submitted_at).slice(0, 7) === m && (!fui.tkid || s.kitchen_id === fui.tkid)), a = F.avg(l, 'overall');
    return `<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px;height:100%;justify-content:flex-end"><b style="font-size:12px">${fmt1(a)}</b><span style="width:100%;max-width:34px;height:${a ? a / 5 * 80 : 2}px;border-radius:6px 6px 3px 3px;background:${scoreC(a)}"></span><span style="font-size:10px;font-weight:800;color:var(--mute)">${MONTHS[+m.slice(5) - 1].slice(0, 3)}</span></div>`; }).join('')}</div>
  <div class="hs" style="margin-top:10px">${[['', 'כל המטבחים']].concat(ks.map(k => [k.id, k.name])).map(([v, l]) => `<button class="chip ${fui.tkid === v ? 'on' : ''}" data-a="svTrend" data-v="${v}">${esc(l)}</button>`).join('')}</div></div>
  <button class="big green" style="margin-top:14px" data-a="frExport">הפקת דוח שביעות רצון (Excel / PDF)</button>`;
}
function svFiltered() {
  const q = fui.q.trim();
  return F.inRange(F.all()).filter(s => (!fui.kid || s.kitchen_id === fui.kid) && (!fui.onlyText || s.comment) && (!fui.st || s.status === fui.st) && (!q || [s.comment, s.kitchen_name, s.note].some(v => String(v || '').includes(q))));
}
function svCards(list) {
  return list.map(s => { const o = +(s.ratings || {}).overall || null;
    return `<button class="row" data-a="survey" data-id="${esc(s.id)}" style="flex-direction:column;align-items:stretch;gap:6px;border-right:6px solid ${scoreC(o)}">
    <span style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span style="font-weight:900">${esc(s.kitchen_name)} <span class="sub">· ${fdt(s.submitted_at)}</span>${s.demo ? ` <span class="pill" style="background:#3A2A08;color:var(--yellow)">DEMO</span>` : ''}</span>${s.comment ? pill(s.status || 'חדש', SV_ST[s.status] || C.purple) : ''}</span>
    <span style="display:flex;align-items:center;gap:8px"><span class="sub">כללי</span><b style="font-size:20px;color:${scoreT(o)}">${o || '—'}</b><span style="display:flex;gap:3px;flex:1">${SV_Q.slice(0, 5).map(([q, l]) => { const v = +(s.ratings || {})[q] || null; return `<i title="${l}: ${v || '—'}" style="flex:1;height:8px;border-radius:3px;background:${scoreC(v)}"></i>`; }).join('')}</span></span>
    ${s.comment ? `<span style="font-size:14px;font-weight:600;white-space:pre-wrap;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden">${esc(s.comment)}</span>` : '<span class="d">ללא מלל חופשי</span>'}</button>`; }).join('') || '<div class="empty">אין משובים בסינון זה</div>';
}
function fList() {
  const chip = (g, v, l) => `<button class="chip ${fui[g] === v ? 'on' : ''}" data-a="fFilter" data-g="${g}" data-v="${esc(v)}">${esc(l)}</button>`;
  return `${rangeBar()}
  <label class="f" style="margin-bottom:10px">חיפוש במשובים<input type="search" id="frq" data-input="fsearch" value="${esc(fui.q)}" placeholder="מילה מתוך המשוב" autocomplete="off"></label>
  <div class="hs" style="margin-bottom:8px">${chip('kid', '', 'כל המטבחים')}${D.kitchens().map(k => chip('kid', k.id, k.name)).join('')}</div>
  <div class="hs" style="margin-bottom:12px">${chip('st', '', 'כל הסטטוסים')}${Object.keys(SV_ST).map(s => chip('st', s, s)).join('')}<button class="chip ${fui.onlyText ? 'on' : ''}" data-a="svOnlyText">רק עם מלל חופשי</button></div>
  <div id="frList" class="stack">${svCards(svFiltered())}</div>`;
}
function surveySheet(id) {
  const s = Store.get('survey', id); if (!s) return toast('המשוב לא נמצא', 'err');
  if (s.comment && s.status === 'חדש') Store.put('survey', Object.assign({}, s, { status: 'נקרא', read_at: nowISO() }));
  const cur = s.status === 'טופל' ? 'טופל' : 'נקרא';
  openSheet('משוב – ' + s.kitchen_name, `<div class="sub">${fdt(s.submitted_at)} · ${esc(s.source || '')}</div>
    <div class="card stack" style="background:var(--bg);gap:8px">${SV_Q.map(([q, l]) => { const v = +(s.ratings || {})[q] || 0; return `<div style="display:grid;grid-template-columns:minmax(0,1fr) 110px 22px;gap:8px;align-items:center;font-size:14px"><span style="font-weight:700">${l}</span><span style="display:flex;gap:3px">${[1, 2, 3, 4, 5].map(n => `<i style="flex:1;height:10px;border-radius:3px;background:${n <= v ? scoreC(v) : 'var(--line)'}"></i>`).join('')}</span><b style="text-align:left">${v || '—'}</b></div>`; }).join('')}</div>
    <div class="f">מלל חופשי<div class="card" style="background:var(--bg);color:#fff;font-size:15px;font-weight:600;white-space:pre-wrap">${s.comment ? esc(s.comment) : '<span class="sub">לא נכתב</span>'}</div></div>
    ${s.comment ? `<div class="f">סטטוס<div class="opts" data-g="st" style="grid-template-columns:repeat(2,minmax(0,1fr))">${['נקרא', 'טופל'].map(v => `<button type="button" data-a="opt" data-v="${v}" class="${cur === v ? 'on' : ''}" style="--c:${SV_ST[v]};--fc:${fgOn(SV_ST[v])}">${v}</button>`).join('')}</div></div>
    ${fld('הערה שלי', `<textarea id="sv-note" maxlength="1000">${esc(s.note || '')}</textarea>`)}
    <button class="big ghost" data-a="svTask" data-id="${esc(s.id)}">יצירת משימה מהמשוב</button>` : ''}`,
    { save: s.comment ? async () => { const n = Object.assign({}, Store.get('survey', id) || s, { status: optVal('st') || 'נקרא', note: val('sv-note'), updated_at: nowISO() }); await Store.put('survey', n); toast('נשמר'); return true; } : null,
      del: async () => { await Store.del('survey', id); toast('התשובה נמחקה'); return true; }, delLabel: 'מחיקת התשובה' });
}

/* ---------- QR codes & signs ---------- */
function qrSvg(text, cell) {
  try { const q = qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ cellSize: cell || 6, margin: 4, scalable: true }); }
  catch (e) { return '<div class="sub">לא ניתן ליצור קוד</div>'; }
}
const qrPayload = id => F.google().forms[id] || 'https://example.invalid/food-command-demo/' + id;
function fQR() {
  const g = F.google();
  return `<p class="sub" style="margin-top:0">כל קוד פותח את הסקר של המטבח שלו, כך שהמטבח מזוהה אוטומטית.</p>
  <div class="grid2" style="margin-bottom:12px"><button class="big" data-a="qrAll">כל הקודים בקובץ אחד</button><button class="big green" data-a="qrSigns">כל השלטים להדפסה</button></div>
  <div class="gridk">${D.kitchens().map(k => { const url = g.forms[k.id]; return `<div class="card stack" style="gap:10px;border-top:6px solid ${k.color}">
    <div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:20px">${esc(k.name)}</b>${url ? pill('מחובר לסקר', C.green) : pill('DEMO', C.yellow)}</div>
    <div style="background:#fff;border-radius:16px;padding:10px;max-width:220px;width:100%;align-self:center;position:relative">${qrSvg(qrPayload(k.id))}${url ? '' : '<span style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:30px;color:#E5243B;transform:rotate(-18deg)">DEMO</span>'}</div>
    <div class="sub" style="word-break:break-all;font-size:12px">${url ? esc(url) : 'לא הוזנה כתובת סקר – הקוד לא פותח סקר אמיתי. יש לחבר את הגיליון ב"עוד ← אוטומציות והגדרות ← חיבור הסקר".'}</div>
    <div class="grid2"><button class="big ghost" data-a="qrOne" data-id="${k.id}">הורדת QR</button><button class="big ghost" data-a="qrSign" data-id="${k.id}">שלט להדפסה</button></div></div>`; }).join('')}</div>`;
}
function signHTML(ids) {
  const g = F.google();
  const page = id => { const k = D.kitchen(id), url = g.forms[id];
    return `<section><div class="hd"><b>FOOD COMMAND</b><span>מדור הסעדה</span></div><div class="k" style="color:${k.color}">${esc(k.name)}</div>
    <h2>סקר שביעות רצון</h2><p>דעתך חשובה לנו! סרקו את הקוד ודרגו את האוכל, הניקיון והשירות. זה לוקח פחות מדקה.</p>
    <div class="qr">${qrSvg(qrPayload(id), 10)}${url ? '' : '<span class="demo">DEMO</span>'}</div>
    <ol><li>סורקים במצלמת הטלפון</li><li>מדרגים מ-1 עד 5</li><li>אפשר להוסיף הערה ושולחים</li></ol>
    <div class="ft">תודה על שיתוף הפעולה!${url ? '' : ' · DEMO – הקוד אינו פותח סקר אמיתי'}</div></section>`; };
  return `<!DOCTYPE html><html lang="he" dir="rtl"><head><meta charset="utf-8"><title>FOOD COMMAND – שלטי סקר</title><style>
  @page{size:A4;margin:12mm}*{box-sizing:border-box}body{margin:0 auto;max-width:186mm;font-family:Arial,sans-serif;color:#0E1A36;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  section{min-height:270mm;display:flex;flex-direction:column;align-items:center;text-align:center;gap:10px;page-break-after:always;break-after:page;padding:8mm 0}
  section:last-child{page-break-after:auto;break-after:auto}.hd{width:100%;background:#0E1A36;color:#fff;border-radius:16px;padding:14px 20px;display:flex;justify-content:space-between;font-size:22px}
  .hd span{color:#22D3EE;font-weight:700}.k{font-size:64px;font-weight:900;line-height:1.1;margin-top:8px}h2{margin:0;font-size:34px}p{margin:0;font-size:18px;max-width:150mm}
  .qr{width:105mm;position:relative;margin:6px 0}.qr svg{width:100%;height:auto;display:block}.demo{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:64px;font-weight:900;color:#E5243B;transform:rotate(-18deg)}
  ol{font-size:18px;text-align:right;margin:0}.ft{margin-top:auto;font-size:15px;color:#4A5578;border-top:2px solid #DCE1EE;padding-top:8px;width:100%}</style></head>
  <body>${ids.map(page).join('')}<script>window.onload=function(){window.print()}<\/script></body></html>`;
}
function allCodesHTML() {
  const g = F.google();
  return `<!DOCTYPE html><html lang="he" dir="rtl"><head><meta charset="utf-8"><title>FOOD COMMAND – קודי QR לסקר</title><style>body{font-family:Arial,sans-serif;color:#0E1A36;margin:16px}h1{font-size:22px}.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(60mm,1fr));gap:12px}.c{border:2px solid #DCE1EE;border-radius:14px;padding:10px;text-align:center}.c svg{width:100%;height:auto}b{font-size:22px}small{display:block;word-break:break-all;color:#4A5578}</style></head>
  <body><h1>${SV_TITLE} – קודי QR</h1><div class="g">${D.kitchens().map(k => `<div class="c"><b>${esc(k.name)}</b>${qrSvg(qrPayload(k.id), 8)}<small>${g.forms[k.id] ? esc(g.forms[k.id]) : 'DEMO – לא הוזנה כתובת סקר'}</small></div>`).join('')}</div></body></html>`;
}

/* ---------- Google connection ---------- */
function fGoogle() {
  const g = F.google(), st = F.status(), lg = (g.log || []).slice(0, 10);
  const row = (l, v) => `<div style="display:flex;justify-content:space-between;gap:10px;padding:8px 0;border-bottom:1px solid var(--line);font-size:14px"><span class="sub">${l}</span><b style="text-align:left;word-break:break-all">${v}</b></div>`;
  return `<div class="card" style="padding:6px 14px">
    <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0"><b style="font-size:17px">מצב החיבור</b>${st === 'drive' ? pill('מחובר לגיליון · סנכרון אוטומטי', C.green) : st === 'forms' ? pill('סקרים מוגדרים · ייבוא מקובץ', C.blue) : pill('DEMO – לא מחובר', C.yellow)}</div>
    ${row('גיליון תשובות', g.sheet_id ? (g.drive_ok ? 'מחובר' : 'הוגדר · עדיין לא סונכרן בהצלחה') : 'לא הוגדר')}${row('סקרים שהוגדרו', KITCHEN_IDS.filter(k => g.forms[k]).length + ' מתוך 5')}${row('עדכון אחרון', g.last_sync_at ? fdt(g.last_sync_at) : '—')}${row('בדיקה אחרונה', g.last_try_at ? fdt(g.last_try_at) : '—')}${row('מצב', esc(g.sync_status || '—'))}${row('שגיאה אחרונה', g.last_error ? `<span style="color:#FF6B7D">${esc(g.last_error)}</span>` : '—')}</div>
  <div class="h2">סנכרון אוטומטי מהגיליון</div>
  <div class="card stack"><span style="font-size:14px;font-weight:600">מדביקים את הקישור לגיליון התשובות. האפליקציה קוראת אותו דרך חשבון Google Drive שמחובר ל-Claude שלך – בכל פתיחה ובכל 5 דקות כשהיא פתוחה. כתובות הסקרים ל-QR נלקחות מלשונית config.</span>
    <label class="f">קישור לגיליון התשובות<input id="g-sheet" type="url" inputmode="url" value="${esc(g.sheet_id ? 'https://docs.google.com/spreadsheets/d/' + g.sheet_id + '/edit' : '')}" placeholder="https://docs.google.com/spreadsheets/d/…"></label>
    <div class="grid2"><button class="big green" data-a="gSheet">שמירה וסנכרון</button><button class="big ghost" data-a="gSync"${g.sheet_id ? '' : ' disabled'}>${syncing ? 'מסנכרן…' : 'סנכרון עכשיו'}</button></div>
    <span class="sub">דורש חיבור Google Drive ב-Claude (הגדרות ← Connectors) עם חשבון שיש לו גישה לגיליון. לפני שימוש בנתונים אמיתיים נדרש אישור אבטחת מידע.</span></div>
  <div class="h2">כתובות הסקרים</div>
  <div class="card stack"><span class="sub">את הכתובות מעתיקים מ"יומן ביצוע" של הסקריפט, או מלשונית config בגיליון התשובות (עמודה form_url).</span>
    ${D.kitchens().map(k => `<label class="f">${esc(k.name)}<input id="g-${k.id}" type="url" inputmode="url" value="${esc(g.forms[k.id] || '')}" placeholder="https://docs.google.com/forms/…"></label>`).join('')}
    <button class="big green" data-a="gSave">שמירת הכתובות</button></div>
  <div class="h2">ייבוא ידני מקובץ (גיבוי)</div>
  <div class="card stack"><span style="font-size:14px;font-weight:600">ב-Google Sheets: קובץ ← הורדה ← Microsoft Excel (.xlsx), ואז לבחור כאן את הקובץ. הלשוניות מזהות את המטבח, ותשובות שכבר נקלטו לא ייקלטו שוב.</span>
    <label class="big" style="display:flex;align-items:center;justify-content:center;cursor:pointer">בחירת קובץ תשובות (xlsx / csv)<input type="file" accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" data-change="frImport" style="display:none"></label>
    <label class="f">שיוך מטבח (רק לקובץ CSV של לשונית אחת)<select id="g-kid"><option value="">אוטומטי לפי שם הלשונית / הקובץ</option>${D.kitchens().map(k => `<option value="${k.id}">${esc(k.name)}</option>`).join('')}</select></label></div>
  <div class="h2">היסטוריית ייבוא</div>
  <div class="card stack" style="gap:6px">${lg.map(l => `<div style="font-size:13px"><b>${fdt(l.at)}</b> · ${esc(l.source)}<br><span class="sub">נקלטו ${l.added} · כבר קיימות ${l.dup} · נכשלו ${l.failed}${l.error ? ' · ' + esc(l.error) : ''}</span></div>`).join('') || '<span class="sub">עדיין לא בוצע ייבוא</span>'}</div>
  <div class="h2">הסקריפט שיוצר את הסקרים</div>
  <div class="grid2"><button class="big ghost" data-a="gsCopy">העתקת הסקריפט</button><button class="big ghost" data-a="gsDl">הורדת הסקריפט</button></div>
  <div class="h2">נתוני דמה</div>
  <div class="grid2"><button class="big ghost" data-a="frDemo">יצירת תשובות דמה</button><button class="big ghost" data-a="frDemoDel" style="color:#FF6B7D">מחיקת תשובות דמה</button></div>`;
}

/* ---------- import (xlsx / csv from Google Sheets) ---------- */
function csvRows(t) {
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < t.length; i++) { const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(cur); cur = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; } else cur += c; }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows;
}
function kidFromName(n) {
  const s = String(n || '').toLowerCase();
  const byId = KITCHEN_IDS.slice().sort((a, b) => b.length - a.length).find(id => s.includes(id));
  if (byId) return byId;
  const byName = KITCHENS.slice().sort((a, b) => b[1].length - a[1].length).find(k => s.includes(k[1]));
  return byName ? byName[0] : '';
}
function parseTS(v) {
  if (v instanceof Date && !isNaN(v)) { v = new Date(Math.round(v.getTime() / 1000) * 1000); return isoOf(v) + 'T' + pad(v.getHours()) + ':' + pad(v.getMinutes()) + ':' + pad(v.getSeconds()); }
  if (typeof v === 'number' && v > 20000 && v < 80000) { const d = new Date(Math.round((v - 25569) * 864e5)); return parseTS(new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds())); }
  const m = String(v || '').trim().match(/^(\d{1,4})[\/.\-](\d{1,2})[\/.\-](\d{1,4})[ ,T]+(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (!m) return '';
  let [, a, b, c, h, mi, se] = m, y, mo, d;
  if (a.length === 4) { y = a; mo = b; d = c; } else { y = c.length === 2 ? '20' + c : c; d = a; mo = b; if (+mo > 12 && +d <= 12) [d, mo] = [mo, d]; }
  if (+mo < 1 || +mo > 12 || +d < 1 || +d > 31) return '';
  return y + '-' + pad(+mo) + '-' + pad(+d) + 'T' + pad(+h) + ':' + mi + ':' + pad(+(se || 0));
}
function mapRows(rows, kidFixed) {
  const head = (rows[0] || []).map(h => String(h || '').trim()), col = test => head.findIndex(test);
  const ix = { ts: col(h => /חותמת|timestamp/i.test(h)), text: col(h => /מלל|הערות/.test(h)), kit: col(h => /^מטבח/.test(h)) };
  SV_Q.forEach(([q, l]) => { ix[q] = col(h => h.includes(l)); });
  const out = [], bad = [];
  if (ix.ts < 0 || SV_Q.every(([q]) => ix[q] < 0)) return { out, bad: [{ row: 1, why: 'לא נמצאו עמודות הסקר (חותמת זמן ושאלות הדירוג)' }], headerMissing: true };
  rows.slice(1).forEach((r, i) => {
    if (!r || r.every(c => String(c ?? '').trim() === '')) return;
    const ts = parseTS(r[ix.ts]), kid = kidFixed || (ix.kit >= 0 ? kidFromName(r[ix.kit]) : '');
    if (!kid) return bad.push({ row: i + 2, why: 'לא זוהה מטבח' });
    if (!ts) return bad.push({ row: i + 2, why: 'חותמת זמן לא תקינה' });
    const ratings = {}; SV_Q.forEach(([q]) => { const v = ix[q] >= 0 ? parseInt(String(r[ix[q]]).trim(), 10) : NaN; if (v >= 1 && v <= 5) ratings[q] = v; });
    const comment = ix.text >= 0 ? String(r[ix.text] ?? '').trim().slice(0, 4000) : '';
    if (!Object.keys(ratings).length && !comment) return bad.push({ row: i + 2, why: 'שורה ללא דירוג וללא מלל' });
    out.push({ kitchen_id: kid, submitted_at: ts, ratings, comment, source: 'Google Forms', source_key: kid + '|' + ts + '|' + SV_Q.map(([q]) => ratings[q] || '').join('') + '|' + comment.slice(0, 40) });
  });
  return { out, bad };
}
async function svCreate(list, demo) {
  const now = nowISO();
  for (let i = 0; i < list.length; i += 10) await Promise.all(list.slice(i, i + 10).map(x => Store.put('survey', Object.assign({ id: uid(), kitchen_name: D.kname(x.kitchen_id), imported_at: now, status: x.comment ? 'חדש' : '', note: '', demo: !!demo }, x))));
}
async function frImportFile(file, kidSel) {
  const name = file.name || 'קובץ';
  let sheets = [], err = '';
  try {
    if (/\.csv$/i.test(name)) sheets = [{ name, rows: csvRows((await file.text()).replace(/^\uFEFF/, '')) }];
    else { toast('קורא את הקובץ…', 'warn'); sheets = await xlsxSheets(new Uint8Array(await file.arrayBuffer())); }
  } catch (e) { err = 'לא ניתן לקרוא את הקובץ'; }
  return importSheets(sheets, name, kidSel, err);
}
async function xlsxSheets(bytes) {
  const X = await loadXLSX(), wb = X.read(bytes, { type: 'array', cellDates: true });
  return wb.SheetNames.map(n => ({ name: n, rows: X.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: '' }) }));
}
async function importSheets(all, name, kidSel, err, extra) {
  const g = F.google(), logE = { at: nowISO(), source: name, added: 0, dup: 0, failed: 0, error: err || '' };
  const sheets = all.filter(s => String(s.name).toLowerCase() !== 'config');
  const seen = new Set(Store.list('survey').map(s => s.source_key).filter(Boolean)), add = [], errs = [];
  sheets.forEach(s => {
    const kid = kidSel || kidFromName(s.name) || '', res = mapRows(s.rows, kid);
    if (res.headerMissing) { if (s.rows.length > 1) { logE.failed += s.rows.length - 1; errs.push(s.name + ': ' + res.bad[0].why); } return; }
    res.bad.forEach(b => errs.push(s.name + ' שורה ' + b.row + ': ' + b.why)); logE.failed += res.bad.length;
    res.out.forEach(r => { if (seen.has(r.source_key)) logE.dup++; else { seen.add(r.source_key); add.push(r); } });
  });
  if (!sheets.length && !logE.error) logE.error = 'הקובץ ריק';
  if (add.length) await svCreate(add, false);
  logE.added = add.length; logE.error = logE.error || errs.slice(0, 3).join(' | ');
  const status = logE.error && !add.length && !logE.dup ? 'נכשל' : logE.failed ? 'הצליח חלקית' : 'הצליח';
  const quiet = extra && extra.quiet && !add.length && !logE.failed && !logE.error;
  const g2 = Object.assign({}, g, extra && extra.patch || {}, { id: 'google', last_sync_at: logE.at, sync_status: status, last_error: logE.error, failed_rows: logE.failed });
  if (!quiet) g2.log = [logE].concat(g.log || []).slice(0, 30);
  await Store.put('meta', g2);
  if (!quiet) { Store.log((extra && extra.drive ? 'סנכרון' : 'ייבוא') + ' סקר שביעות רצון: נקלטו ' + logE.added + ', כבר קיימות ' + logE.dup + ', נכשלו ' + logE.failed);
    toast('נקלטו ' + logE.added + ' תשובות חדשות · כבר קיימות ' + logE.dup + (logE.failed ? ' · נכשלו ' + logE.failed : ''), logE.failed ? 'warn' : undefined); }
  return logE;
}

/* ---------- live sync from the Google Sheet via the viewer's Google Drive connector ---------- */
const DRIVE = 'Google Drive';
const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const sheetIdOf = v => { const m = String(v || '').match(/\/spreadsheets\/d\/([A-Za-z0-9_-]{20,})/) || String(v || '').trim().match(/^([A-Za-z0-9_-]{25,})$/); return m ? m[1] : ''; };
const MCP_ERR = {
  server_not_connected: 'Google Drive לא מחובר ל-Claude. יש לחבר אותו בהגדרות Claude ← Connectors.',
  needs_reauth: 'פג תוקף החיבור ל-Google Drive. יש להתחבר מחדש בהגדרות Claude ← Connectors.',
  selection_required: 'יש יותר מחשבון Google Drive אחד – יש לבחור חשבון בחלון ש-Claude מציג.',
  not_in_manifest: 'האפליקציה לא קיבלה הרשאה לקרוא מ-Google Drive.',
  blocked_by_policy: 'החיבור ל-Google Drive חסום במדיניות הארגון.',
  approval_required: 'נדרש אישור לגישה ל-Google Drive.',
  tool_error: 'Google Drive לא החזיר את הגיליון – ודאו שהקישור נכון ושיש לחשבון גישה אליו.'
};
let syncing = false;
function b64bytes(b64) { const bin = atob(String(b64).replace(/\s+/g, '')), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
function findB64(res) {
  for (const c of (res && res.content) || []) { if (c && c.resource && c.resource.blob) return c.resource.blob; if (c && c.type === 'blob' && c.data) return c.data; }
  const p = res && res.payload;
  if (p && typeof p === 'object') { if (typeof p.content === 'string' && p.content.length > 100 && !/\s/.test(p.content.slice(0, 200))) return p.content; if (typeof p.data === 'string') return p.data; }
  return '';
}
/* fallback: the connector's text rendering of a sheet (markdown tables per tab) */
function mdSheets(text) {
  const out = []; let cur = null;
  String(text || '').split('\n').forEach(line => {
    const m = line.match(/^#+\s*Sheet Name:\s*(.+?)\s*$/); if (m) { cur = { name: m[1].replace(/\\_/g, '_'), rows: [], tbl: true }; out.push(cur); return; }
    if (/^#+\s*Table Columns/.test(line)) { if (cur) cur.tbl = false; return; }
    if (!cur || !cur.tbl || !/^\s*\|/.test(line)) return;
    const cells = line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim().replace(/\\(.)/g, '$1'));
    if (cells.every(c => /^:?-*:?$/.test(c))) return;
    cur.rows.push(cells);
  });
  return out.map(s => ({ name: s.name, rows: s.rows.filter(r => r.some(c => c)) }));
}
function configForms(sheets) {
  const c = sheets.find(s => String(s.name).toLowerCase() === 'config'); if (!c || !c.rows.length) return null;
  const h = c.rows[0].map(x => String(x).trim()), ki = h.indexOf('kitchen_id'), fi = h.indexOf('form_url'); if (ki < 0 || fi < 0) return null;
  const forms = {}; c.rows.slice(1).forEach(r => { const k = String(r[ki] || '').trim(), u = String(r[fi] || '').trim(); if (KITCHEN_IDS.includes(k) && /^https:\/\/docs\.google\.com\/forms\//.test(u)) forms[k] = u; });
  return Object.keys(forms).length ? forms : null;
}
async function syncDrive(manual) {
  const g = F.google(); if (!g.sheet_id || syncing) return;
  syncing = true; if (manual) { toast('מסנכרן מהגיליון…', 'warn'); render(); }
  const fail = async msg => { await Store.put('meta', Object.assign({}, F.google(), { id: 'google', drive_ok: false, sync_status: 'נכשל', last_error: msg, last_try_at: nowISO() })); if (manual) toast(msg, 'err'); };
  try {
    const mcp = window.claude && window.claude.use ? await window.claude.use('mcp') : null;
    if (!mcp) return await fail('החיבור ל-Google Drive לא זמין בתצוגה הזו (יש לפתוח את האפליקציה מתוך Claude כשהחשבון מחובר).');
    let sheets = [];
    try {
      const r = await mcp.callTool(DRIVE, 'download_file_content', { fileId: g.sheet_id, exportMimeType: XLSX_MIME }, { cache: false });
      const b = findB64(r); if (b) sheets = await xlsxSheets(b64bytes(b));
    } catch (e) { if (e && e.code && e.code !== 'tool_error' && e.code !== 'bad_request' && e.code !== 'upstream_error') throw e; }
    if (!sheets.length) {
      const r2 = await mcp.callTool(DRIVE, 'read_file_content', { fileId: g.sheet_id }, { cache: false });
      const p = r2 && r2.payload, txt = p && typeof p === 'object' ? p.fileContent || p.content || '' : String(p || '');
      sheets = mdSheets(txt || ((r2 && r2.content) || []).map(c => c.text || '').join('\n'));
    }
    if (!sheets.length) return await fail('הגיליון התקבל אבל לא נמצאו בו לשוניות של הסקר.');
    const forms = configForms(sheets), patch = { drive_ok: true, last_try_at: nowISO() };
    if (forms) patch.forms = Object.assign({}, g.forms, forms);
    await importSheets(sheets, 'סנכרון מהגיליון', '', '', { drive: true, quiet: !manual, patch });
  } catch (e) {
    await fail((e && MCP_ERR[e.code]) || ('הסנכרון נכשל' + (e && e.message ? ': ' + String(e.message).slice(0, 120) : '')));
  } finally { syncing = false; render(); }
}
let autoSyncT = null;
function startAutoSync() {
  if (autoSyncT) return;
  const tick = () => { const g = F.google(); if (g.sheet_id && !document.hidden) syncDrive(false); };
  setTimeout(tick, 1500); autoSyncT = setInterval(tick, 5 * 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { const g = F.google(); if (g.sheet_id && (!g.last_try_at || Date.now() - new Date(g.last_try_at) > 60000)) syncDrive(false); } });
}

/* ---------- demo ---------- */
async function frDemo() {
  const base = { north: 4.2, center: 3.6, center_branch: 4.4, jerusalem: 3.1, south: 3.8 }, T = today();
  const texts = ['האוכל היה טעים מאוד, תודה לצוות!', 'חסר מגוון בארוחת ערב', 'השולחנות לא נוקו בזמן', 'צוות אדיב ונעים', 'הכמויות קטנות בארוחת צהריים', 'כדאי להוסיף סלטים', 'המזגן בחדר האוכל לא עובד', 'הכי טוב שהיה פה!', 'המנה העיקרית הגיעה קרה', 'תודה על יום שישי, היה מעולה'];
  let seed = 7; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const list = [];
  KITCHEN_IDS.forEach(kid => { for (let i = 0; i < 18; i++) {
    const d = -Math.floor(rnd() * 120), h = 8 + Math.floor(rnd() * 12), ratings = {};
    SV_Q.forEach(([q]) => { ratings[q] = Math.max(1, Math.min(5, Math.round(base[kid] + (rnd() - .5) * 2.2 - (q === 'variety' ? .4 : 0) + (d > -30 ? .2 : 0)))); });
    const comment = rnd() < .35 ? texts[Math.floor(rnd() * texts.length)] : '';
    list.push({ kitchen_id: kid, submitted_at: addDays(T, d) + 'T' + pad(h) + ':' + pad(Math.floor(rnd() * 60)) + ':00', ratings, comment, source: 'DEMO', source_key: 'demo|' + kid + '|' + i, status: comment ? (rnd() < .5 ? 'חדש' : 'נקרא') : '' });
  } });
  toast('יוצר תשובות דמה…', 'warn'); await svCreate(list, true); Store.log('נוצרו תשובות דמה לסקר'); toast('נוצרו ' + list.length + ' תשובות דמה');
}

/* ---------- actions ---------- */
const FIELD_ACTIONS = {
  fTab: b => { fui.tab = b.dataset.v; render(); },
  fFilter: b => { const g = b.dataset.g; fui[g] = fui[g] === b.dataset.v && b.dataset.v ? '' : b.dataset.v; render(); },
  svOnlyText: () => { fui.onlyText = !fui.onlyText; render(); },
  svTrend: b => { fui.tkid = b.dataset.v; render(); },
  svKitchen: b => { fui.kid = b.dataset.id; fui.tab = 'list'; render(); },
  survey: b => surveySheet(b.dataset.id),
  svTask: b => { const s = Store.get('survey', b.dataset.id); if (!s) return; closeSheet(); taskSheet(null, { kid: s.kitchen_id }); const t = $('#f-title'), n = $('#f-notes'); if (t) t.value = 'טיפול במשוב – ' + s.kitchen_name; if (n) n.value = 'משוב מ-' + fdt(s.submitted_at) + ':\n' + s.comment; },
  frExport: () => { ui.reportType = 'שביעות רצון'; ui.reportScope = ''; ui.reportYm = fui.range === 'month' ? (fui.ym || ymOf(today())) : ymOf(today()); makeReport(); go('reports'); },
  qrOne: b => download('FOOD-COMMAND-QR-' + b.dataset.id + '.svg', qrSvg(qrPayload(b.dataset.id), 10).replace('<svg ', '<svg width="600" height="600" ')),
  qrSign: b => download('FOOD-COMMAND-שלט-סקר-' + D.kname(b.dataset.id).replace(/\s+/g, '-') + '.html', signHTML([b.dataset.id])),
  qrSigns: () => download('FOOD-COMMAND-שלטי-סקר-5-מטבחים.html', signHTML(KITCHEN_IDS)),
  qrAll: () => download('FOOD-COMMAND-קודי-QR-סקר.html', allCodesHTML()),
  gsCopy: async () => { try { await navigator.clipboard.writeText(GS_SCRIPT); toast('הסקריפט הועתק'); } catch (e) { toast('ההעתקה נחסמה – השתמשו בהורדה', 'err'); } },
  gsDl: () => download('food-command-satisfaction-survey.gs.txt', GS_SCRIPT),
  gSave: async () => {
    const g = F.google(), forms = {}; let badUrl = '';
    KITCHEN_IDS.forEach(k => { const v = val('g-' + k); if (v && !/^https:\/\/(docs\.google\.com\/forms\/|forms\.gle\/)/.test(v)) badUrl = D.kname(k); if (v) forms[k] = v; });
    if (badUrl) return toast('כתובת לא תקינה עבור ' + badUrl + ' – נדרשת כתובת Google Forms', 'err');
    await Store.put('meta', Object.assign({}, g, { id: 'google', forms })); Store.log('כתובות סקר שביעות רצון עודכנו'); toast('הכתובות נשמרו');
  },
  gSheet: async () => {
    const raw = val('g-sheet'), id = sheetIdOf(raw), g = F.google();
    if (raw && !id) return toast('קישור לא תקין – נדרש קישור ל-Google Sheets', 'err');
    await Store.put('meta', Object.assign({}, g, { id: 'google', sheet_id: id, drive_ok: false, last_error: '' }));
    Store.log(id ? 'הוגדר גיליון תשובות לסנכרון' : 'הוסר גיליון תשובות'); if (id) { startAutoSync(); syncDrive(true); } else toast('הגיליון הוסר');
  },
  gSync: () => syncDrive(true),
  frDemo: () => frDemo(),
  frDemoDel: () => openSheet('מחיקת תשובות דמה', '<p style="margin:0;font-weight:600">כל התשובות המסומנות DEMO יימחקו. תשובות אמיתיות לא יושפעו.</p>', { del: async () => {
      const ids = Store.list('survey').filter(s => s.demo).map(s => s.id);
      for (let i = 0; i < ids.length; i += 10) await Promise.all(ids.slice(i, i + 10).map(id => Store.del('survey', id)));
      toast('נמחקו ' + ids.length + ' תשובות דמה'); return true; }, delLabel: 'מחיקת תשובות הדמה' })
};
const FIELD_CHANGE = {
  fSel: e => { fui[e.dataset.g] = e.value; render(); },
  frImport: async e => { const f = e.files && e.files[0]; if (f) await frImportFile(f, val('g-kid')); e.value = ''; }
};
function fieldInput(e) {
  if (e.dataset.input === 'fsearch') { fui.q = e.value; const l = $('#frList'); if (l) l.innerHTML = svCards(svFiltered()); return true; }
  return false;
}

/* report builder section for the reports screen */
function fieldReportData(kid, ym) {
  const all = F.all().filter(s => (!kid || s.kitchen_id === kid) && (!ym || String(s.submitted_at).slice(0, 7) === ym)), ks = D.kitchens().filter(k => !kid || k.id === kid);
  return {
    kpis: [['משיבים', all.length, C.blue], ['שביעות רצון כללית', fmt1(F.avg(all, 'overall')), C.green], ['כתבו מלל חופשי', all.filter(s => s.comment).length, C.purple]],
    sections: [
      { h: 'ממוצעים לפי מטבח', head: ['נושא'].concat(ks.map(k => k.name)), rows: SV_Q.map(([q, l]) => [l].concat(ks.map(k => fmt1(F.avg(all.filter(s => s.kitchen_id === k.id), q))))).concat([['משיבים'].concat(ks.map(k => all.filter(s => s.kitchen_id === k.id).length))]) },
      { h: 'משובים במלל חופשי', head: ['תאריך', 'מטבח', 'כללי', 'משוב', 'סטטוס'], rows: all.filter(s => s.comment).map(s => [fdt(s.submitted_at), s.kitchen_name, (s.ratings || {}).overall || '', s.comment + (s.demo ? ' (DEMO)' : ''), s.status || '']) }
    ]
  };
}

/* migrate data saved with the earlier kitchen ids (k1…k5) */
async function migrateKitchens() {
  startAutoSync();
  const legacy = Object.keys(Store.items).filter(k => { const o = Store.items[k]; return (o._t === 'kitchen' && LEGACY_KID[o.id]) || (o.kid && LEGACY_KID[o.kid]) || (o._t === 'budget' && LEGACY_KID[String(o.id).split('_')[0]]); });
  if (!legacy.length) return;
  for (const key of legacy) {
    const o = Object.assign({}, Store.items[key]), t = o._t, oldId = o.id; delete o._t;
    if (t === 'kitchen') { o.id = LEGACY_KID[oldId]; delete o.name; delete o.color; await Store.put('kitchen', Object.assign({}, Store.get('kitchen', o.id) || {}, o)); await Store.del('kitchen', oldId); }
    else if (t === 'budget') { const [k, ym] = String(oldId).split('_'); o.id = LEGACY_KID[k] + '_' + ym; await Store.put('budget', o); await Store.del('budget', oldId); }
    else { o.kid = LEGACY_KID[o.kid]; await Store.put(t, o); }
  }
  Store.log('שמות המטבחים עודכנו לרשימה הקבועה');
}
