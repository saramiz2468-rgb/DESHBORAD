/* FOOD COMMAND – FIELD REPORTS: QR → Google Forms → Sheets → FOOD COMMAND */
'use strict';
const FR_AREAS = ['חדר אוכל', 'מטבח חם', 'מטבח קר', 'מחסן מזון', 'חדר קירור והקפאה', 'אזור שטיפת כלים', 'אזור הגשה', 'תשתיות ומבנה', 'אחר'];
const FR_TYPES = ['תקלה בציוד', 'תקלה במקרר או במקפיא', 'בעיית חשמל', 'בעיית מים ואינסטלציה', 'בעיית ניקיון ותברואה', 'מחסור במזון או בציוד', 'בעיית כוח אדם', 'איכות המזון', 'מפגע בטיחותי', 'אחר'];
const FR_PRI = { 'רגילה': C.blue, 'בינונית': C.orange, 'גבוהה': C.red };
const FR_ST = { 'חדש': C.purple, 'בטיפול': C.blue, 'ממתין לספק': C.orange, 'טופל': C.green, 'נסגר': C.gray };
const FR_ROLES = ['מנהל המטבח', 'נציג החברה המפעילה', 'אחראי תשתיות', 'סהר – רמ״ד הסעדה', 'אחראי אחר'];
const FR_ME = 'סהר – רמ״ד הסעדה';
const FR_OPEN = r => r.status !== 'טופל' && r.status !== 'נסגר';

/* ---------- data ---------- */
const nowISO = () => { const d = new Date(); return isoOf(d) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()); };
const dtOf = s => { if (!s) return null; const [d, t = '00:00:00'] = String(s).split('T'); const [h, mi, se] = t.split(':').map(Number); const x = parseISO(d); x.setHours(h || 0, mi || 0, se || 0); return x; };
const fdt = s => s ? dmy(s.slice(0, 10)) + ' ' + String(s).slice(11, 16) : '—';
const hoursTxt = h => h == null ? '—' : h < 1 ? Math.round(h * 60) + ' דק׳' : h < 48 ? h.toFixed(1) + ' שעות' : (h / 24).toFixed(1) + ' ימים';
const F = {
  reports() { return Store.list('report').sort((a, b) => String(b.reported_at).localeCompare(String(a.reported_at))); },
  hist(rid) { return Store.list('rhist').filter(h => h.report_id === rid).sort((a, b) => String(a.performed_at).localeCompare(String(b.performed_at)) || (a.seq || 0) - (b.seq || 0)); },
  google() { return Object.assign({ id: 'google', integration_status: 'demo', google_account: '', forms: {}, spreadsheet_id: '', last_sync_at: '', sync_status: '', last_error: '', failed_rows: 0, log: [] }, Store.meta('google', {})); },
  status() { const g = this.google(); return KITCHEN_IDS.every(k => g.forms[k]) ? 'forms' : 'demo'; },
  unseen() { return Store.list('report').filter(r => !r.seen).length; },
  hours(a, b) { const x = dtOf(a), y = dtOf(b); return x && y ? Math.max(0, (y - x) / 36e5) : null; },
  avg(list) { const v = list.filter(x => x != null); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; },
  recurring(list) {
    const g = {}; list.forEach(r => { const k = r.kitchen_id + '|' + r.problem_type + '|' + r.area; (g[k] = g[k] || []).push(r); });
    return Object.values(g).map(rs => rs.sort((a, b) => String(a.reported_at).localeCompare(String(b.reported_at)))).filter(rs => rs.length > 1 && rs.some((r, i) => i && F.hours(rs[i - 1].reported_at, r.reported_at) <= 30 * 24));
  }
};
async function frHist(rid, action_type, previous_value, new_value, note, performed_by, at) {
  await Store.put('rhist', { id: uid(), report_id: rid, action_type, previous_value: previous_value ?? '', new_value: new_value ?? '', note: note || '', performed_by: performed_by || FR_ME, performed_at: at || nowISO(), seq: Date.now() * 100 + (frHist.n = ((frHist.n || 0) + 1) % 100) });
}
async function frNumbers(n, demo) {
  const c = Store.meta('counter', { id: 'counter', fr: 0, demo: 0 }), key = demo ? 'demo' : 'fr', start = (+c[key] || 0) + 1;
  await Store.put('meta', Object.assign({}, c, { id: 'counter', [key]: start + n - 1 }));
  const y = new Date().getFullYear();
  return Array.from({ length: n }, (_, i) => (demo ? 'FR-DEMO-' : 'FR-' + y + '-') + pad4(start + i));
}
const pad4 = n => String(n).padStart(4, '0');
async function frCreate(list, demo) {
  const nums = await frNumbers(list.length, demo), now = nowISO();
  for (let i = 0; i < list.length; i++) {
    const x = list[i], r = Object.assign({ id: uid(), report_number: nums[i], kitchen_id: x.kitchen_id, kitchen_name: D.kname(x.kitchen_id), area: '', problem_type: '', description: '', priority: 'רגילה', reporter_name: '', reported_at: now, image_references: [], status: 'חדש', assigned_to: '', assigned_role: '', due_date: '', created_at: now, updated_at: now, source: 'ידני', source_key: '', seen: false, demo: !!demo }, x);
    await Store.put('report', r);
    await frHist(r.id, 'התקבל דיווח חדש', '', r.status, r.source === 'ידני' ? 'נרשם ידנית' : 'מקור: ' + r.source, r.source === 'ידני' ? FR_ME : 'Google Forms', r.reported_at);
  }
  return nums;
}

/* ---------- alerts (called by computeAlerts) ---------- */
function fieldAlerts(add) {
  const M = 'דיווחי שטח';
  F.reports().forEach(r => {
    if (r.status === 'נסגר') return;
    const t = r.report_number + ' – ' + r.kitchen_name, d = r.problem_type + ' · ' + r.area, go = ['freport', r.id];
    if (!r.seen) add('field-new-' + r.id, r.priority === 'גבוהה' ? 'קריטית' : 'גבוהה', M, (r.priority === 'גבוהה' ? 'דיווח דחוף חדש: ' : 'דיווח חדש: ') + t, d, go);
    else if (r.priority === 'גבוהה' && r.status === 'חדש') add('field-high-' + r.id, 'גבוהה', M, 'דיווח בדחיפות גבוהה ממתין: ' + t, d, go);
    if (r.due_date && FR_OPEN(r) && daysTo(r.due_date) < 0) add('field-late-' + r.id + '-' + r.due_date, 'גבוהה', M, 'חלף מועד היעד: ' + t, 'יעד ' + dmy(r.due_date) + ' · ' + (r.assigned_to || 'ללא אחראי'), go);
    if (r.status === 'טופל') add('field-approve-' + r.id, 'בינונית', M, 'סומן כטופל – ממתין לאישור סגירה: ' + t, d, go);
  });
  Store.list('rhist').filter(h => h.performed_by !== FR_ME && h.performed_by !== 'Google Forms' && h.action_type !== 'התקבל דיווח חדש').forEach(h => {
    const r = Store.get('report', h.report_id); if (!r || r.status === 'נסגר' || daysTo(h.performed_at.slice(0, 10)) < -7) return;
    add('field-h-' + h.id, 'מידע', M, h.action_type + ': ' + r.report_number, (h.previous_value ? h.previous_value + ' ← ' : '') + h.new_value + (h.note ? ' · ' + h.note : ''), ['freport', r.id]);
  });
  const g = F.google(); if (g.failed_rows > 0) add('field-sync-' + g.last_sync_at, 'בינונית', M, g.failed_rows + ' שורות לא סונכרנו', g.last_error || 'בדקו את קובץ הייבוא', ['field', 'google']);
}

/* ---------- views ---------- */
const FTABS = [['list', 'דיווחים'], ['stats', 'אנליטיקה'], ['qr', 'קודי QR'], ['google', 'חיבור Google']];
const fui = { tab: 'list', kid: '', st: '', pri: '', type: '', from: '', to: '', q: '' };
function viewField() {
  const demo = Store.list('report').some(r => r.demo), st = F.status();
  return `${topbar('FIELD REPORTS', { pre: 'תגובות ודיווחים מהשטח', right: bell() })}
  ${demo || st === 'demo' ? `<div class="card" style="background:#3A2A08;border:2px solid var(--yellow);padding:10px 12px;margin-bottom:12px;font-size:13px;font-weight:700"><b style="color:var(--yellow)">DEMO</b> · ${st === 'demo' ? 'החיבור ל-Google Forms עדיין לא הוגדר. ' : ''}${demo ? 'מוצגים דיווחי דמה שאינם אמיתיים (מסומנים DEMO).' : ''}</div>` : ''}
  <div class="hs" style="margin-bottom:14px"><div class="seg" style="flex:none">${FTABS.map(([id, l]) => `<button class="${fui.tab === id ? 'on' : ''}" data-a="fTab" data-v="${id}">${l}</button>`).join('')}</div></div>
  ${({ list: fList, stats: fStats, qr: fQR, google: fGoogle })[fui.tab]()}`;
}
function fFiltered() {
  const q = fui.q.trim();
  return F.reports().filter(r => (!fui.kid || r.kitchen_id === fui.kid) && (!fui.st || r.status === fui.st) && (!fui.pri || r.priority === fui.pri) && (!fui.type || r.problem_type === fui.type)
    && (!fui.from || String(r.reported_at).slice(0, 10) >= fui.from) && (!fui.to || String(r.reported_at).slice(0, 10) <= fui.to)
    && (!q || [r.report_number, r.kitchen_name, r.description, r.area, r.problem_type, r.reporter_name, r.assigned_to].some(v => String(v || '').includes(q))));
}
function fCards(list) {
  return list.map(r => `<button class="row" data-a="freport" data-id="${esc(r.id)}" style="flex-direction:column;align-items:stretch;gap:6px;border-right:6px solid ${FR_PRI[r.priority] || C.blue}">
    <span style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span style="font-weight:900;font-size:15px">${esc(r.report_number)} · ${esc(r.kitchen_name)}${!r.seen ? ` <span class="pill" style="background:var(--yellow);color:var(--navy)">חדש</span>` : ''}${r.demo ? ` <span class="pill" style="background:#3A2A08;color:var(--yellow)">DEMO</span>` : ''}</span>${pill(r.status, FR_ST[r.status] || C.gray)}</span>
    <span class="t" style="font-size:14px">${esc(r.problem_type)} · ${esc(r.area)}</span>
    <span class="d" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(r.description)}</span>
    <span style="display:flex;justify-content:space-between;gap:8px" class="d"><span>${fdt(r.reported_at)}${r.reporter_name ? ' · ' + esc(r.reporter_name) : ''}</span><span>${r.assigned_to ? 'אחראי: ' + esc(r.assigned_to) : 'לא הוקצה'} · <b style="color:${r.priority === 'גבוהה' ? '#FF6B7D' : 'var(--sub)'}">${esc(r.priority)}</b></span></span></button>`).join('') || '<div class="empty">אין דיווחים בסינון זה</div>';
}
function fList() {
  const all = F.reports(), cnt = s => all.filter(r => r.status === s).length;
  const K = [['סה״כ דיווחים', all.length, C.blue, ''], ['חדשים', cnt('חדש'), C.purple, 'חדש'], ['בטיפול', cnt('בטיפול'), '#1F5BE0', 'בטיפול'], ['ממתינים לספק', cnt('ממתין לספק'), C.orange, 'ממתין לספק'], ['טופלו', cnt('טופל'), C.green, 'טופל'], ['נסגרו', cnt('נסגר'), C.gray, 'נסגר']];
  const byK = D.kitchens().map(k => [k, all.filter(r => r.kitchen_id === k.id)]), mx = Math.max(1, ...byK.map(x => x[1].length));
  const chip = (g, v, l) => `<button class="chip ${fui[g] === v ? 'on' : ''}" data-a="fFilter" data-g="${g}" data-v="${esc(v)}">${esc(l)}</button>`;
  return `<div class="grid3">${K.map(([l, n, c, s]) => `<button class="tile" data-a="fFilter" data-g="st" data-v="${esc(s)}" style="background:${c};color:${fgOn(c)};padding:12px;${fui.st === s && s ? 'outline:3px solid #fff;outline-offset:2px' : ''}"><span class="l">${l}</span><span class="n" style="font-size:28px">${n}</span></button>`).join('')}</div>
  <div class="h2">דיווחים לפי מטבח</div>
  <div class="card stack" style="gap:8px" role="img" aria-label="מספר דיווחים לפי מטבח">${byK.map(([k, rs]) => { const o = rs.filter(FR_OPEN).length; return `<button data-a="fFilter" data-g="kid" data-v="${k.id}" style="display:grid;grid-template-columns:86px 1fr 54px;align-items:center;gap:8px;border:0;background:none;color:#fff;padding:2px 0;text-align:right"><b style="font-size:14px">${esc(k.name)}</b><span class="bar" style="height:14px;display:flex"><i style="width:${o / mx * 100}%;background:${k.color}"></i><i style="width:${(rs.length - o) / mx * 100}%;background:${k.color};opacity:.35;border-radius:0"></i></span><span style="font-size:13px;font-weight:800;text-align:left">${o}/${rs.length}</span></button>`; }).join('')}<span class="sub">פתוחים / סה״כ</span></div>
  <div class="h2">סינון וחיפוש</div>
  <label class="f" style="margin-bottom:10px">חיפוש<input type="search" id="frq" data-input="fsearch" value="${esc(fui.q)}" placeholder="מספר דיווח, מטבח או מילה מהתיאור" autocomplete="off"></label>
  <div class="hs" style="margin-bottom:8px">${chip('kid', '', 'כל המטבחים')}${D.kitchens().map(k => chip('kid', k.id, k.name)).join('')}</div>
  <div class="hs" style="margin-bottom:10px">${chip('st', '', 'כל הסטטוסים')}${Object.keys(FR_ST).map(s => chip('st', s, s)).join('')}</div>
  <div class="grid2" style="margin-bottom:12px">
    <label class="f">דחיפות<select id="fpri" data-change="fSel" data-g="pri"><option value="">הכל</option>${Object.keys(FR_PRI).map(p => `<option ${fui.pri === p ? 'selected' : ''}>${p}</option>`).join('')}</select></label>
    <label class="f">סוג תקלה<select id="ftype" data-change="fSel" data-g="type"><option value="">הכל</option>${FR_TYPES.map(p => `<option ${fui.type === p ? 'selected' : ''}>${p}</option>`).join('')}</select></label>
    <label class="f">מתאריך<input type="date" id="ffrom" data-change="fSel" data-g="from" value="${fui.from}"></label>
    <label class="f">עד תאריך<input type="date" id="fto" data-change="fSel" data-g="to" value="${fui.to}"></label></div>
  ${fui.kid || fui.st || fui.pri || fui.type || fui.from || fui.to || fui.q ? '<button class="x" data-a="fClear" style="margin-bottom:10px">ניקוי סינון</button>' : ''}
  <div id="frList" class="stack">${fCards(fFiltered())}</div>
  <button class="fab" data-a="newFReport" aria-label="רישום דיווח ידני">${ic('plus', 30, 2.6)}</button>`;
}

/* detail */
const fd = {};
function viewFReport() {
  const r = Store.get('report', V.param); if (!r) { V.view = 'field'; return viewField(); }
  const d = fd[r.id] = fd[r.id] || { status: r.status, role: r.assigned_role || '', name: r.assigned_role && r.assigned_to === r.assigned_role ? '' : (r.assigned_to || ''), priority: r.priority, due: r.due_date || '', note: '', ust: 'בטיפול', unote: '' };
  const H = F.hist(r.id), pc = FR_PRI[r.priority] || C.blue;
  const row = (l, v) => `<div style="display:flex;justify-content:space-between;gap:12px;padding:9px 0;border-bottom:1px solid var(--line)"><span class="sub">${l}</span><b style="text-align:left">${v}</b></div>`;
  const stOpts = Object.keys(FR_ST).filter(s => s !== 'נסגר');
  return `<div class="top"><button class="ibtn" data-a="back" aria-label="חזרה">${ic('back')}</button><div style="flex:1"><div class="sub">FIELD REPORTS · דיווח</div><h1 style="margin:0;font-size:26px;font-weight:900">${esc(r.report_number)}</h1></div>${r.demo ? pill('DEMO', C.yellow) : ''}</div>
  <div class="tile" style="background:${pc};color:${fgOn(pc)};gap:8px"><span style="display:flex;justify-content:space-between;gap:8px;font-weight:900"><span>${esc(r.kitchen_name)} · ${esc(r.area)}</span><span class="pill" style="background:rgba(0,0,0,.2);color:inherit">${esc(r.status)}</span></span>
    <span style="font-size:21px;font-weight:900">${esc(r.problem_type)}</span><span class="s">דחיפות ${esc(r.priority)} · התקבל ${fdt(r.reported_at)}</span></div>
  <div class="h2">פרטי הדיווח</div>
  <div class="card" style="padding:4px 14px">${row('מספר דיווח', esc(r.report_number))}${row('מטבח', esc(r.kitchen_name))}${row('אזור התקלה', esc(r.area))}${row('סוג הבעיה', esc(r.problem_type))}${row('רמת דחיפות', esc(r.priority))}${row('שם המדווח', esc(r.reporter_name || 'לא צוין'))}${row('תאריך ושעת קבלה', fdt(r.reported_at))}${row('מקור', esc(r.source))}${row('אחראי', esc(r.assigned_to || 'לא הוקצה'))}${row('תאריך יעד', r.due_date ? dmy(r.due_date) : '—')}
    <div style="padding:10px 0"><div class="sub">תיאור מלא</div><div style="white-space:pre-wrap;font-weight:600;margin-top:4px">${esc(r.description)}</div></div>
    <div style="padding:0 0 10px" class="sub">תמונות מצורפות: ${(r.image_references || []).length ? (r.image_references || []).map(u => /^https:\/\//.test(u) ? `<a href="${esc(u)}" target="_blank" rel="noopener">קישור לתמונה</a>` : esc(u)).join(' · ') : 'אין (הטופס ללא צירוף תמונות)'}</div></div>
  ${r.status === 'טופל' ? `<div class="card stack" style="margin-top:12px;border:2px solid var(--green)"><b>האחראי סימן שהתקלה טופלה – ממתין לאישורך</b><div class="grid2"><button class="big green" data-a="frClose">אישור סגירה</button><button class="big ghost" data-a="frReopen" data-v="בטיפול">החזרה לטיפול</button></div></div>` : ''}
  ${r.status === 'נסגר' ? `<div class="card stack" style="margin-top:12px"><b>הדיווח נסגר${r.closed_at ? ' ב-' + fdt(r.closed_at) : ''}</b><button class="big ghost" data-a="frReopen" data-v="בטיפול">פתיחה מחדש</button></div>` : `
  <div class="h2">ניהול הטיפול</div>
  <div class="card stack">
    <div class="f">סטטוס<div class="opts" data-g="status" style="grid-template-columns:repeat(4,minmax(0,1fr))">${stOpts.map(s => `<button type="button" data-a="fdOpt" data-k="status" data-v="${s}" class="${d.status === s ? 'on' : ''}" style="--c:${FR_ST[s]};--fc:${fgOn(FR_ST[s])}">${s}</button>`).join('')}</div></div>
    <div class="grid2"><label class="f">אחראי מטפל<select id="fd-role" data-fd="role"><option value="">ללא</option>${FR_ROLES.map(x => `<option ${d.role === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label>
    <label class="f">שם האחראי (ידני)<input id="fd-name" data-fd="name" maxlength="60" value="${esc(d.name)}" placeholder="אופציונלי"></label></div>
    <div class="f">דחיפות<div class="opts" data-g="priority" style="grid-template-columns:repeat(3,minmax(0,1fr))">${Object.keys(FR_PRI).map(s => `<button type="button" data-a="fdOpt" data-k="priority" data-v="${s}" class="${d.priority === s ? 'on' : ''}" style="--c:${FR_PRI[s]};--fc:${fgOn(FR_PRI[s])}">${s}</button>`).join('')}</div></div>
    <label class="f">תאריך יעד לטיפול<input type="date" id="fd-due" data-fd="due" value="${esc(d.due)}"></label>
    <label class="f">הערות והנחיות לטיפול<textarea id="fd-note" data-fd="note" maxlength="1000">${esc(d.note)}</textarea></label>
    <button class="big green" data-a="frSave">שמירת עדכון</button></div>
  <div class="h2">עדכון מהאחראי</div>
  <div class="card stack">${r.assigned_to ? `<span class="sub">רישום עדכון שהתקבל מ: <b style="color:#fff">${esc(r.assigned_to)}</b></span>
    <div class="grid2"><label class="f">מצב שדווח<select id="fu-st" data-fd="ust">${['בטיפול', 'ממתין לספק', 'טופל'].map(s => `<option ${d.ust === s ? 'selected' : ''}>${s}</option>`).join('')}</select></label><label class="f">הערה<input id="fu-note" data-fd="unote" maxlength="300" value="${esc(d.unote)}"></label></div>
    <button class="big" data-a="frUpd">רישום עדכון מהאחראי</button><span class="sub">"טופל" לא סוגר את הדיווח – הסגירה רק באישורך.</span>` : '<span class="sub">יש להקצות אחראי כדי לרשום עדכונים ממנו.</span>'}</div>`}
  <div class="h2">היסטוריית טיפול <span class="sub">${H.length} פעולות</span></div>
  <div class="card stack" style="gap:0">${H.map((h, i) => `<div style="display:grid;grid-template-columns:18px 1fr;gap:10px"><span style="display:flex;flex-direction:column;align-items:center"><i style="width:12px;height:12px;border-radius:6px;background:${h.action_type === 'אישור סגירה' ? C.green : h.action_type === 'התקבל דיווח חדש' ? C.purple : C.blue};margin-top:5px"></i>${i < H.length - 1 ? '<i style="flex:1;width:2px;background:var(--line)"></i>' : ''}</span>
    <div style="padding-bottom:12px"><div class="sub">${fdt(h.performed_at)} · ${esc(h.performed_by)}</div><div style="font-weight:800">${esc(h.action_type)}${h.previous_value || h.new_value ? `: <span style="font-weight:600">${h.previous_value ? esc(h.previous_value) + ' ← ' : ''}${esc(h.new_value)}</span>` : ''}</div>${h.note ? `<div style="font-size:13px;color:#DCE4FF">${esc(h.note)}</div>` : ''}</div></div>`).join('')}</div>`;
}

/* analytics */
function bars(rows, color) {
  const mx = Math.max(1, ...rows.map(r => r[1]));
  return `<div class="card stack" style="gap:8px">${rows.map(([l, n, c]) => `<div style="display:grid;grid-template-columns:minmax(0,40%) 1fr 34px;align-items:center;gap:8px;font-size:13px"><span style="font-weight:700">${esc(l)}</span><span class="bar" style="height:12px"><i style="width:${n / mx * 100}%;background:${c || color}"></i></span><b style="text-align:left">${n}</b></div>`).join('') || '<span class="sub">אין נתונים</span>'}</div>`;
}
function fStats() {
  const all = F.reports(), open = all.filter(FR_OPEN), done = all.filter(r => !FR_OPEN(r));
  const tStart = F.avg(all.map(r => r.started_at ? F.hours(r.reported_at, r.started_at) : null)), tClose = F.avg(all.map(r => r.closed_at ? F.hours(r.reported_at, r.closed_at) : null));
  const rec = F.recurring(all), recN = rec.reduce((s, g) => s + g.length, 0);
  const comp = {}; all.forEach(r => { const c = D.contractOf(r.kitchen_id), n = c ? c.company : 'ללא חוזה משויך'; comp[n] = (comp[n] || 0) + 1; });
  return `<div class="grid2">
    <div class="tile" style="background:var(--purple)"><span class="l">תקלות פתוחות</span><span class="n">${open.length}</span></div>
    <div class="tile dark" style="background:var(--green)"><span class="l">טופלו / נסגרו</span><span class="n">${done.length}</span></div>
    <div class="tile" style="background:var(--blue)"><span class="l">זמן ממוצע עד תחילת טיפול</span><span class="n" style="font-size:24px">${hoursTxt(tStart)}</span></div>
    <div class="tile dark" style="background:var(--teal)"><span class="l">זמן ממוצע עד סגירה</span><span class="n" style="font-size:24px">${hoursTxt(tClose)}</span></div></div>
  <div class="tile dark" style="background:var(--orange);margin-top:10px"><span class="l">תקלות חוזרות (אותו מטבח, סוג ואזור תוך 30 יום)</span><span class="n">${recN}</span><span class="s">${rec.length} מוקדים</span></div>
  <div class="h2">לפי מטבח</div>${bars(D.kitchens().map(k => [k.name, all.filter(r => r.kitchen_id === k.id).length, k.color]))}
  <div class="h2">לפי סוג תקלה</div>${bars(FR_TYPES.map(t => [t, all.filter(r => r.problem_type === t).length]).filter(x => x[1]).sort((a, b) => b[1] - a[1]), C.blue)}
  <div class="h2">לפי דחיפות</div>${bars(Object.keys(FR_PRI).map(p => [p, all.filter(r => r.priority === p).length, FR_PRI[p]]))}
  <div class="h2">לפי חברה מפעילה</div>${bars(Object.entries(comp).sort((a, b) => b[1] - a[1]), C.teal)}
  <div class="h2">השוואה בין המטבחים</div>
  <div class="doc"><div style="overflow-x:auto"><table><thead><tr><th>מטבח</th><th>סה״כ</th><th>פתוחות</th><th>דחופות</th><th>חוזרות</th><th>זמן לסגירה</th></tr></thead><tbody>${D.kitchens().map(k => { const rs = all.filter(r => r.kitchen_id === k.id); return `<tr><td><b>${esc(k.name)}</b></td><td>${rs.length}</td><td>${rs.filter(FR_OPEN).length}</td><td>${rs.filter(r => r.priority === 'גבוהה').length}</td><td>${rec.filter(g => g[0].kitchen_id === k.id).reduce((s, g) => s + g.length, 0)}</td><td>${hoursTxt(F.avg(rs.map(r => r.closed_at ? F.hours(r.reported_at, r.closed_at) : null)))}</td></tr>`; }).join('')}</tbody></table></div></div>
  ${rec.length ? `<div class="h2">מוקדי תקלות חוזרות</div><div class="stack">${rec.map(g => `<button class="row" data-a="freport" data-id="${esc(g[g.length - 1].id)}"><span class="stripe" style="background:${C.orange}"></span><span style="flex:1"><span class="t">${esc(g[0].kitchen_name)} · ${esc(g[0].problem_type)}</span><span class="d">${esc(g[0].area)} · ${g.length} דיווחים · אחרון ${fdt(g[g.length - 1].reported_at)}</span></span></button>`).join('')}</div>` : ''}
  <button class="big green" style="margin-top:14px" data-a="frExport">הפקת דוח דיווחי שטח (Excel / PDF)</button>`;
}

/* QR codes & signs */
function qrSvg(text, cell) {
  try { const q = qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ cellSize: cell || 6, margin: 4, scalable: true }); }
  catch (e) { return '<div class="sub">לא ניתן ליצור קוד</div>'; }
}
const qrPayload = id => F.google().forms[id] || 'https://example.invalid/food-command-demo/' + id;
function fQR() {
  const g = F.google();
  return `<p class="sub" style="margin-top:0">כל קוד פותח את טופס Google Forms של המטבח שלו, כך שהמטבח מזוהה אוטומטית והמדווח לא יכול לשנות אותו.</p>
  <div class="grid2" style="margin-bottom:12px"><button class="big" data-a="qrAll">כל הקודים בקובץ אחד</button><button class="big green" data-a="qrSigns">כל השלטים להדפסה</button></div>
  <div class="gridk">${D.kitchens().map(k => { const url = g.forms[k.id]; return `<div class="card stack" style="gap:10px;border-top:6px solid ${k.color}">
    <div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:20px">${esc(k.name)}</b>${url ? pill('מחובר לטופס', C.green) : pill('DEMO', C.yellow)}</div>
    <div style="background:#fff;border-radius:16px;padding:10px;max-width:220px;width:100%;align-self:center;position:relative">${qrSvg(qrPayload(k.id))}${url ? '' : '<span style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:30px;color:#E5243B;transform:rotate(-18deg)">DEMO</span>'}</div>
    <div class="sub" style="word-break:break-all;font-size:12px">${url ? esc(url) : 'לא הוזנה כתובת טופס – הקוד לא פותח טופס אמיתי. יש להזין כתובת בלשונית "חיבור Google".'}</div>
    <div class="grid2"><button class="big ghost" data-a="qrOne" data-id="${k.id}">הורדת QR</button><button class="big ghost" data-a="qrSign" data-id="${k.id}">שלט להדפסה</button></div></div>`; }).join('')}</div>`;
}
function signHTML(ids) {
  const g = F.google();
  const page = id => { const k = D.kitchen(id), url = g.forms[id];
    return `<section><div class="hd"><b>FOOD COMMAND</b><span>FIELD REPORT</span></div><div class="k" style="color:${k.color}">${esc(k.name)}</div>
    <h2>דיווח תקלה או מפגע במטבח</h2><p>נתקלתם בתקלה או בבעיה במטבח? סרקו, דווחו והדיווח יועבר ישירות למערכת ניהול ההסעדה.</p>
    <div class="qr">${qrSvg(qrPayload(id), 10)}${url ? '' : '<span class="demo">DEMO</span>'}</div>
    <ol><li>סורקים במצלמת הטלפון</li><li>ממלאים את הטופס הקצר</li><li>שולחים – וזהו</li></ol>
    <div class="ft">אין להזין מידע מסווג, מבצעי או פרטים אישיים רגישים${url ? '' : ' · DEMO – הקוד אינו פותח טופס אמיתי'}</div></section>`; };
  return `<!DOCTYPE html><html lang="he" dir="rtl"><head><meta charset="utf-8"><title>FOOD COMMAND – שלטי QR</title><style>
  @page{size:A4;margin:12mm}*{box-sizing:border-box}body{margin:0 auto;max-width:186mm;font-family:Arial,sans-serif;color:#0E1A36;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  section{min-height:270mm;display:flex;flex-direction:column;align-items:center;text-align:center;gap:10px;page-break-after:always;break-after:page;padding:8mm 0}
  section:last-child{page-break-after:auto;break-after:auto}.hd{width:100%;background:#0E1A36;color:#fff;border-radius:16px;padding:14px 20px;display:flex;justify-content:space-between;font-size:22px}
  .hd span{color:#22D3EE;font-weight:700}.k{font-size:64px;font-weight:900;line-height:1.1;margin-top:8px}h2{margin:0;font-size:30px}p{margin:0;font-size:18px;max-width:150mm}
  .qr{width:105mm;position:relative;margin:6px 0}.qr svg{width:100%;height:auto;display:block}.demo{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:64px;font-weight:900;color:#E5243B;transform:rotate(-18deg)}
  ol{font-size:18px;text-align:right;margin:0}.ft{margin-top:auto;font-size:13px;color:#4A5578;border-top:2px solid #DCE1EE;padding-top:8px;width:100%}</style></head>
  <body>${ids.map(page).join('')}<script>window.onload=function(){window.print()}<\/script></body></html>`;
}
function allCodesHTML() {
  const g = F.google();
  return `<!DOCTYPE html><html lang="he" dir="rtl"><head><meta charset="utf-8"><title>FOOD COMMAND – קודי QR</title><style>body{font-family:Arial,sans-serif;color:#0E1A36;margin:16px}h1{font-size:22px}.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(60mm,1fr));gap:12px}.c{border:2px solid #DCE1EE;border-radius:14px;padding:10px;text-align:center}.c svg{width:100%;height:auto}b{font-size:22px}small{display:block;word-break:break-all;color:#4A5578}</style></head>
  <body><h1>FOOD COMMAND · FIELD REPORTS – קודי QR</h1><div class="g">${D.kitchens().map(k => `<div class="c"><b>${esc(k.name)}</b>${qrSvg(qrPayload(k.id), 8)}<small>${g.forms[k.id] ? esc(g.forms[k.id]) : 'DEMO – לא הוזנה כתובת טופס'}</small></div>`).join('')}</div></body></html>`;
}

/* Google connection */
function fGoogle() {
  const g = F.google(), st = F.status(), lg = (g.log || []).slice(0, 10);
  const row = (l, v) => `<div style="display:flex;justify-content:space-between;gap:10px;padding:8px 0;border-bottom:1px solid var(--line);font-size:14px"><span class="sub">${l}</span><b style="text-align:left;word-break:break-all">${v}</b></div>`;
  return `<div class="card" style="padding:6px 14px">
    <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0"><b style="font-size:17px">מצב החיבור</b>${st === 'forms' ? pill('טפסים מוגדרים · ייבוא מקובץ', C.green) : pill('DEMO – לא מחובר', C.yellow)}</div>
    ${row('חשבון Google', esc(g.google_account || 'לא הוגדר'))}${row('מזהה גיליון', esc(g.spreadsheet_id || '—'))}${row('טפסים שהוגדרו', KITCHEN_IDS.filter(k => g.forms[k]).length + ' מתוך 5')}
    ${row('סנכרון אחרון', g.last_sync_at ? fdt(g.last_sync_at) : '—')}${row('מצב סנכרון', esc(g.sync_status || '—'))}${row('שגיאה אחרונה', g.last_error ? `<span style="color:#FF6B7D">${esc(g.last_error)}</span>` : '—')}
    ${g.failed_rows ? row('שורות שלא סונכרנו', `<span style="color:#FF6B7D">${g.failed_rows}</span>`) : ''}</div>
  <div class="h2">1 · יצירת 5 הטפסים</div>
  <div class="card stack"><span style="font-size:14px;font-weight:600">סקריפט Google Apps Script יוצר בבת אחת 5 טפסים זהים (אחד לכל מטבח) וגיליון תשובות אחד. יש להריץ רק בחשבון Google ארגוני שאושר ע״י אבטחת מידע.</span>
    <ol class="sub" style="margin:0;padding-inline-start:18px;font-size:13px"><li>script.google.com ← פרויקט חדש ← הדבקת הסקריפט</li><li>בחירת הפונקציה setupFieldReports ← הפעלה ← אישור הרשאות</li><li>בגיליון שנוצר, בלשונית config, מופיעות 5 כתובות הטפסים</li></ol>
    <div class="grid2"><button class="big" data-a="gsCopy">העתקת הסקריפט</button><button class="big ghost" data-a="gsDl">הורדת הסקריפט</button></div></div>
  <div class="h2">2 · כתובות הטפסים</div>
  <div class="card stack">${D.kitchens().map(k => `<label class="f">${esc(k.name)}<input id="g-${k.id}" type="url" inputmode="url" value="${esc(g.forms[k.id] || '')}" placeholder="https://docs.google.com/forms/…"></label>`).join('')}
    <label class="f">כתובת או מזהה הגיליון<input id="g-ss" value="${esc(g.spreadsheet_id)}" placeholder="https://docs.google.com/spreadsheets/…"></label>
    <label class="f">חשבון Google ארגוני (לתיעוד בלבד, ללא סיסמה)<input id="g-acc" value="${esc(g.google_account)}" maxlength="80"></label>
    <button class="big green" data-a="gSave">שמירת הגדרות החיבור</button></div>
  <div class="h2">3 · ייבוא דיווחים מהגיליון</div>
  <div class="card stack"><span style="font-size:14px;font-weight:600">ב-Google Sheets: קובץ ← הורדה ← Microsoft Excel (.xlsx). הלשוניות מזהות את המטבח. דיווחים שכבר נקלטו לא ייקלטו שוב.</span>
    <label class="f">שיוך מטבח (לקובץ CSV של לשונית בודדת)<select id="g-kid"><option value="">אוטומטי לפי שם הלשונית / הקובץ</option>${D.kitchens().map(k => `<option value="${k.id}">${esc(k.name)}</option>`).join('')}</select></label>
    <label class="big" style="display:flex;align-items:center;justify-content:center;cursor:pointer">בחירת קובץ תשובות (xlsx / csv)<input type="file" accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" data-change="frImport" style="display:none"></label>
    <span class="sub">סנכרון אוטומטי ישיר מהגיליון יופעל רק לאחר אישור גורמי אבטחת המידע לחיבור חשבון Google.</span></div>
  <div class="h2">היסטוריית סנכרון</div>
  <div class="card stack" style="gap:6px">${lg.map(l => `<div style="font-size:13px"><b>${fdt(l.at)}</b> · ${esc(l.source)}<br><span class="sub">נקלטו ${l.added} · כפולים ${l.dup} · נכשלו ${l.failed}${l.error ? ' · ' + esc(l.error) : ''}</span></div>`).join('') || '<span class="sub">עדיין לא בוצע סנכרון</span>'}</div>
  <div class="h2">נתוני דמה</div>
  <div class="grid2"><button class="big ghost" data-a="frDemo">יצירת דיווחי דמה</button><button class="big ghost" data-a="frDemoDel" style="color:#FF6B7D">מחיקת דיווחי דמה</button></div>`;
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
  if (v instanceof Date && !isNaN(v)) return isoOf(v) + 'T' + pad(v.getHours()) + ':' + pad(v.getMinutes()) + ':' + pad(v.getSeconds());
  if (typeof v === 'number' && v > 20000 && v < 80000) { const d = new Date(Math.round((v - 25569) * 864e5)); const u = new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()); return parseTS(u); }
  const m = String(v || '').trim().match(/^(\d{1,4})[\/.\-](\d{1,2})[\/.\-](\d{1,4})[ ,T]+(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (!m) return '';
  let [, a, b, c, h, mi, se] = m; let y, mo, d;
  if (a.length === 4) { y = a; mo = b; d = c; } else { y = c.length === 2 ? '20' + c : c; d = a; mo = b; if (+mo > 12 && +d <= 12) [d, mo] = [mo, d]; }
  if (+mo < 1 || +mo > 12 || +d < 1 || +d > 31) return '';
  return y + '-' + pad(+mo) + '-' + pad(+d) + 'T' + pad(+h) + ':' + mi + ':' + pad(+(se || 0));
}
function mapRows(rows, kidFixed) {
  const head = (rows[0] || []).map(h => String(h || '').trim()), col = re => head.findIndex(h => re.test(h));
  const ix = { ts: col(/חותמת|timestamp|זמן/i), area: col(/אזור/), type: col(/סוג/), pri: col(/דחיפות/), desc: col(/תיאור/), name: col(/שם המדווח|שם/), kit: col(/^מטבח/) };
  const out = [], bad = [];
  if (ix.ts < 0 || ix.desc < 0) return { out, bad: [{ row: 1, why: 'לא נמצאו עמודות חותמת זמן / תיאור התקלה' }], headerMissing: true };
  rows.slice(1).forEach((r, i) => {
    if (!r || r.every(c => String(c ?? '').trim() === '')) return;
    const get = k => ix[k] >= 0 ? r[ix[k]] : '', ts = parseTS(get('ts')), desc = String(get('desc') || '').trim();
    const kid = kidFixed || kidFromName(get('kit'));
    if (!kid) return bad.push({ row: i + 2, why: 'לא זוהה מטבח' });
    if (!ts) return bad.push({ row: i + 2, why: 'חותמת זמן לא תקינה' });
    if (!desc) return bad.push({ row: i + 2, why: 'חסר תיאור' });
    const area = String(get('area') || '').trim(), type = String(get('type') || '').trim(), pri = String(get('pri') || '').trim();
    out.push({ kitchen_id: kid, reported_at: ts, area: area || 'אחר', problem_type: type || 'אחר', priority: FR_PRI[pri] ? pri : 'רגילה', description: desc.slice(0, 4000), reporter_name: String(get('name') || '').trim().slice(0, 80), source: 'Google Forms', source_key: kid + '|' + ts + '|' + desc.slice(0, 60) });
  });
  return { out, bad };
}
async function frImportFile(file, kidSel) {
  const g = F.google(), name = file.name || 'קובץ', logE = { at: nowISO(), source: name, added: 0, dup: 0, failed: 0, error: '' };
  let sheets = [];
  try {
    if (/\.csv$/i.test(name)) sheets = [{ name, rows: csvRows((await file.text()).replace(/^\uFEFF/, '')) }];
    else { toast('קורא את הקובץ…', 'warn'); const X = await loadXLSX(), wb = X.read(new Uint8Array(await file.arrayBuffer()), { type: 'array', cellDates: true });
      sheets = wb.SheetNames.filter(n => n.toLowerCase() !== 'config').map(n => ({ name: n, rows: X.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: '' }) })); }
  } catch (e) { logE.error = 'לא ניתן לקרוא את הקובץ'; }
  const seen = new Set(Store.list('report').map(r => r.source_key).filter(Boolean)), add = [], errs = [];
  sheets.forEach(s => {
    const kid = kidSel || kidFromName(s.name) || '', res = mapRows(s.rows, kid);
    if (res.headerMissing) { if (s.rows.length > 1) { logE.failed += s.rows.length - 1; errs.push(s.name + ': ' + res.bad[0].why); } return; }
    res.bad.forEach(b => errs.push(s.name + ' שורה ' + b.row + ': ' + b.why)); logE.failed += res.bad.length;
    res.out.forEach(r => { if (seen.has(r.source_key)) logE.dup++; else { seen.add(r.source_key); add.push(r); } });
  });
  add.sort((a, b) => a.reported_at.localeCompare(b.reported_at));
  if (add.length) await frCreate(add, false);
  logE.added = add.length; logE.error = logE.error || errs.slice(0, 3).join(' | ');
  const status = logE.error && !add.length && !logE.dup ? 'נכשל' : logE.failed ? 'הצליח חלקית' : 'הצליח';
  await Store.put('meta', Object.assign({}, g, { id: 'google', last_sync_at: logE.at, sync_status: status, last_error: logE.error, failed_rows: logE.failed, log: [logE].concat(g.log || []).slice(0, 30) }));
  Store.log('סנכרון דיווחי שטח: נקלטו ' + logE.added + ', כפולים ' + logE.dup + ', נכשלו ' + logE.failed);
  toast('נקלטו ' + logE.added + ' דיווחים · כפולים ' + logE.dup + (logE.failed ? ' · נכשלו ' + logE.failed : ''), logE.failed ? 'warn' : undefined);
}

/* ---------- demo ---------- */
async function frDemo() {
  const T = today(), at = (d, h) => addDays(T, d) + 'T' + h + ':00';
  const L = [['north', 'חדר קירור והקפאה', 'תקלה במקרר או במקפיא', 'גבוהה', 'המקפיא המרכזי מראה מינוס 8 במקום מינוס 18', -9, '07:40', 'נסגר'], ['north', 'חדר קירור והקפאה', 'תקלה במקרר או במקפיא', 'גבוהה', 'שוב עלייה בטמפרטורת המקפיא', -2, '06:55', 'בטיפול'],
    ['center', 'אזור שטיפת כלים', 'בעיית מים ואינסטלציה', 'בינונית', 'דליפה מתחת למדיח', -5, '13:20', 'ממתין לספק'], ['center', 'חדר אוכל', 'בעיית ניקיון ותברואה', 'רגילה', 'פחים לא רוקנו אחרי ארוחת צהריים', -1, '15:05', 'טופל'],
    ['center_branch', 'מחסן מזון', 'מחסור במזון או בציוד', 'בינונית', 'חסרים מגשי הגשה חד פעמיים', 0, '09:10', 'חדש'], ['center_branch', 'מטבח חם', 'תקלה בציוד', 'רגילה', 'אחד המבערים לא נדלק', -6, '11:00', 'נסגר'],
    ['jerusalem', 'מטבח חם', 'בעיית חשמל', 'גבוהה', 'שקע ליד הסיר הגדול מתחמם ומריח שרוף', 0, '07:15', 'חדש'], ['jerusalem', 'אזור הגשה', 'איכות המזון', 'בינונית', 'האוכל בפס ההגשה מגיע פושר', -3, '12:40', 'בטיפול'],
    ['south', 'תשתיות ומבנה', 'מפגע בטיחותי', 'גבוהה', 'אריח שבור בכניסה למטבח', -4, '08:30', 'בטיפול'], ['south', 'מטבח קר', 'בעיית כוח אדם', 'בינונית', 'חסרים שני עובדים במשמרת בוקר', -1, '06:20', 'חדש'],
    ['south', 'חדר קירור והקפאה', 'תקלה במקרר או במקפיא', 'רגילה', 'דלת חדר הקירור לא נסגרת עד הסוף', -12, '10:00', 'נסגר'], ['north', 'אחר', 'אחר', 'רגילה', 'בקשה לשלט הכוונה לחדר האוכל', -7, '14:00', 'טופל']];
  const list = L.map(([kid, area, type, pri, desc, d, h, status], i) => ({ kitchen_id: kid, area, problem_type: type, priority: pri, description: desc, reported_at: at(d, h), reporter_name: i % 3 ? '' : 'מדווח דמה', source: 'DEMO', seen: status !== 'חדש', _st: status }));
  toast('יוצר דיווחי דמה…', 'warn'); await frCreate(list.map(x => { const y = Object.assign({}, x); delete y._st; return y; }), true);
  const made = Store.list('report').filter(r => r.demo && r.status === 'חדש');
  for (const x of list) {
    if (x._st === 'חדש') continue; const r = made.find(m => m.description === x.description && m.reported_at === x.reported_at); if (!r) continue;
    const t0 = dtOf(r.reported_at), s = n => { const d = new Date(t0.getTime() + n * 36e5); return isoOf(d) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':00'; };
    const role = r.problem_type.includes('מקרר') || r.area === 'תשתיות ומבנה' || r.problem_type.includes('חשמל') ? 'אחראי תשתיות' : r.problem_type === 'בעיית כוח אדם' ? 'מנהל המטבח' : 'נציג החברה המפעילה';
    const u = Object.assign({}, r, { assigned_role: role, assigned_to: role, status: x._st, started_at: s(1), due_date: addDays(r.reported_at.slice(0, 10), 3), updated_at: s(2) });
    await Store.put('rassign', { id: uid(), report_id: r.id, assigned_to: role, assigned_role: role, assigned_at: s(.5), assigned_by: FR_ME });
    await frHist(r.id, 'הקצאת אחראי', '', role, '', FR_ME, s(.5)); await frHist(r.id, 'שינוי סטטוס', 'חדש', 'בטיפול', '', role + ' (נרשם ע״י סהר)', s(1));
    if (x._st === 'ממתין לספק') await frHist(r.id, 'עדכון מהאחראי', 'בטיפול', 'ממתין לספק', 'הוזמן חלק חילוף', role + ' (נרשם ע״י סהר)', s(5));
    if (x._st === 'טופל' || x._st === 'נסגר') { u.resolved_at = s(20); await frHist(r.id, 'עדכון מהאחראי', 'בטיפול', 'טופל', 'הטיפול הושלם', role + ' (נרשם ע״י סהר)', s(20)); }
    if (x._st === 'נסגר') { u.closed_at = s(26); await frHist(r.id, 'אישור סגירה', 'טופל', 'נסגר', '', FR_ME, s(26)); }
    await Store.put('report', u);
  }
  Store.log('נוצרו דיווחי שטח לדמה'); toast('נוצרו ' + list.length + ' דיווחי דמה');
}

/* ---------- actions ---------- */
function frSheet() {
  const now = nowISO().slice(0, 16);
  openSheet('רישום דיווח ידני', `<div class="grid2">${fld('מטבח', sel('n-kid', D.kitchens().map(k => [k.id, k.name]), ''))}${fld('אזור התקלה', sel('n-area', FR_AREAS.map(x => [x, x]), ''))}</div>
    ${fld('סוג הבעיה', sel('n-type', FR_TYPES.map(x => [x, x]), ''))}
    <div class="f">רמת דחיפות<div class="opts" data-g="pri" style="grid-template-columns:repeat(3,minmax(0,1fr))">${Object.keys(FR_PRI).map(p => `<button type="button" data-a="opt" data-v="${p}" class="${p === 'רגילה' ? 'on' : ''}" style="--c:${FR_PRI[p]};--fc:${fgOn(FR_PRI[p])}">${p}</button>`).join('')}</div></div>
    ${fld('תיאור התקלה', '<textarea id="n-desc" maxlength="4000"></textarea>')}
    <div class="grid2">${fld('שם המדווח (לא חובה)', inp('n-name', '', 'text', 'maxlength="80"'))}${fld('מועד הדיווח', inp('n-at', now, 'datetime-local'))}</div>`,
    { save: async () => {
        const desc = val('n-desc'); if (!desc) return bad('חובה להזין תיאור');
        const at = (val('n-at') || now).slice(0, 16) + ':00';
        const [n] = await frCreate([{ kitchen_id: val('n-kid'), area: val('n-area'), problem_type: val('n-type'), priority: optVal('pri') || 'רגילה', description: desc, reporter_name: val('n-name'), reported_at: at, source: 'ידני', seen: true }], false);
        Store.log('דיווח שטח ידני ' + n + ' · ' + D.kname(val('n-kid'))); toast('נרשם דיווח ' + n); return true; } });
}
async function frSave() {
  const r = Store.get('report', V.param); if (!r) return; const d = fd[r.id], ch = [], now = nowISO();
  const who = d.name.trim() || d.role, u = Object.assign({}, r, { updated_at: now });
  if (d.status !== r.status) { ch.push(['שינוי סטטוס', r.status, d.status]); u.status = d.status; if (d.status === 'בטיפול' && !r.started_at) u.started_at = now; if (d.status === 'טופל') u.resolved_at = now; }
  if (who !== (r.assigned_to || '')) { ch.push(['הקצאת אחראי', r.assigned_to || '', who || 'ללא']); u.assigned_to = who; u.assigned_role = d.role; }
  if (d.priority !== r.priority) { ch.push(['עדכון דחיפות', r.priority, d.priority]); u.priority = d.priority; }
  if ((d.due || '') !== (r.due_date || '')) { ch.push(['תאריך יעד', r.due_date ? dmy(r.due_date) : '', d.due ? dmy(d.due) : 'ללא']); u.due_date = d.due; }
  const note = d.note.trim();
  if (!ch.length && !note) return toast('אין שינויים לשמירה', 'warn');
  await Store.put('report', u);
  if (who && who !== (r.assigned_to || '')) await Store.put('rassign', { id: uid(), report_id: r.id, assigned_to: who, assigned_role: d.role || 'אחראי אחר', assigned_at: now, assigned_by: FR_ME });
  if (!ch.length) await frHist(r.id, 'הערה', '', '', note);
  for (let i = 0; i < ch.length; i++) await frHist(r.id, ch[i][0], ch[i][1], ch[i][2], i === 0 ? note : '');
  delete fd[r.id]; Store.log('דיווח ' + r.report_number + ' עודכן'); toast('העדכון נשמר'); render();
}
async function frStatus(to, action, by, note) {
  const r = Store.get('report', V.param); if (!r) return; const now = nowISO(), u = Object.assign({}, r, { status: to, updated_at: now });
  if (to === 'נסגר') u.closed_at = now; if (to === 'טופל') u.resolved_at = now; if (to === 'בטיפול' && !r.started_at) u.started_at = now; if (to !== 'נסגר') u.closed_at = '';
  await Store.put('report', u); await frHist(r.id, action, r.status, to, note || '', by || FR_ME);
  delete fd[r.id]; Store.log('דיווח ' + r.report_number + ': ' + action); toast(action === 'אישור סגירה' ? 'הדיווח נסגר' : 'עודכן'); render();
}
async function openReport(id) {
  const r = Store.get('report', id); if (!r) return toast('הדיווח לא נמצא', 'err');
  if (!r.seen) await Store.put('report', Object.assign({}, r, { seen: true }));
  if (V.view === 'freport') { V.param = id; render(); } else go('freport', id);
}
const FIELD_ACTIONS = {
  fTab: b => { fui.tab = b.dataset.v; render(); },
  fFilter: b => { const g = b.dataset.g; fui[g] = fui[g] === b.dataset.v && b.dataset.v ? '' : b.dataset.v; if (fui.tab !== 'list') fui.tab = 'list'; render(); },
  fClear: () => { Object.assign(fui, { kid: '', st: '', pri: '', type: '', from: '', to: '', q: '' }); render(); },
  freport: b => openReport(b.dataset.id),
  newFReport: () => frSheet(),
  fdOpt: b => { const r = Store.get('report', V.param); if (!r) return; fd[r.id][b.dataset.k] = b.dataset.v; b.closest('.opts').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); },
  frSave: () => frSave(),
  frClose: () => frStatus('נסגר', 'אישור סגירה'),
  frReopen: b => frStatus(b.dataset.v, Store.get('report', V.param)?.status === 'נסגר' ? 'פתיחה מחדש' : 'החזרה לטיפול'),
  frUpd: () => { const r = Store.get('report', V.param); if (!r) return; const d = fd[r.id]; if (d.ust === r.status && !d.unote.trim()) return toast('אין עדכון לרשום', 'warn'); frStatus(d.ust, 'עדכון מהאחראי', r.assigned_to + ' (נרשם ע״י סהר)', d.unote.trim()); },
  frExport: () => { ui.reportType = 'דיווחי שטח'; ui.reportScope = ''; makeReport(); go('reports'); },
  qrOne: b => { const k = D.kitchen(b.dataset.id); download('FOOD-COMMAND-QR-' + b.dataset.id + '.svg', qrSvg(qrPayload(b.dataset.id), 10).replace('<svg ', '<svg width="600" height="600" ')); },
  qrSign: b => download('FOOD-COMMAND-שלט-' + D.kname(b.dataset.id).replace(/\s+/g, '-') + '.html', signHTML([b.dataset.id])),
  qrSigns: () => download('FOOD-COMMAND-שלטים-5-מטבחים.html', signHTML(KITCHEN_IDS)),
  qrAll: () => download('FOOD-COMMAND-קודי-QR.html', allCodesHTML()),
  gsCopy: async () => { try { await navigator.clipboard.writeText(GS_SCRIPT); toast('הסקריפט הועתק'); } catch (e) { toast('ההעתקה נחסמה – השתמשו בהורדה', 'err'); } },
  gsDl: () => download('food-command-field-reports.gs.txt', GS_SCRIPT),
  gSave: async () => {
    const g = F.google(), forms = {}; let badUrl = '';
    KITCHEN_IDS.forEach(k => { const v = val('g-' + k); if (v && !/^https:\/\/(docs\.google\.com\/forms\/|forms\.gle\/)/.test(v)) badUrl = D.kname(k); if (v) forms[k] = v; });
    if (badUrl) return toast('כתובת לא תקינה עבור ' + badUrl + ' – נדרשת כתובת Google Forms', 'err');
    const ssRaw = val('g-ss'), m = ssRaw.match(/\/d\/([A-Za-z0-9_-]{20,})/), ss = m ? m[1] : ssRaw;
    if (ss && !/^[A-Za-z0-9_-]{20,}$/.test(ss)) return toast('מזהה הגיליון לא תקין', 'err');
    const next = Object.assign({}, g, { id: 'google', forms, spreadsheet_id: ss, google_account: val('g-acc') });
    next.integration_status = KITCHEN_IDS.every(k => forms[k]) ? 'forms' : 'demo';
    await Store.put('meta', next); Store.log('הגדרות חיבור Google עודכנו'); toast('ההגדרות נשמרו');
  },
  frDemo: () => frDemo(),
  frDemoDel: () => openSheet('מחיקת דיווחי דמה', '<p style="margin:0;font-weight:600">כל הדיווחים המסומנים DEMO וההיסטוריה שלהם יימחקו. דיווחים אמיתיים לא יושפעו.</p>', { del: async () => {
      const ids = new Set(Store.list('report').filter(r => r.demo).map(r => r.id));
      for (const t of ['rhist', 'rassign']) for (const h of Store.list(t).filter(h => ids.has(h.report_id))) await Store.del(t, h.id);
      for (const id of ids) await Store.del('report', id);
      toast('נמחקו ' + ids.size + ' דיווחי דמה'); return true; }, delLabel: 'מחיקת דיווחי הדמה' })
};
const FIELD_CHANGE = {
  fSel: e => { fui[e.dataset.g] = e.value; render(); },
  frImport: async e => { const f = e.files && e.files[0]; if (f) await frImportFile(f, val('g-kid')); e.value = ''; }
};
function fieldInput(e) {
  if (e.dataset.input === 'fsearch') { fui.q = e.value; const l = $('#frList'); if (l) l.innerHTML = fCards(fFiltered()); return true; }
  if (e.dataset.fd && V.view === 'freport' && fd[V.param]) { fd[V.param][e.dataset.fd] = e.value; return true; }
  return false;
}

/* report builder section for the reports screen */
function fieldReportData(kid, ym) {
  const all = F.reports().filter(r => (!kid || r.kitchen_id === kid) && (!ym || String(r.reported_at).slice(0, 7) === ym));
  const ks = D.kitchens().filter(k => !kid || k.id === kid), rec = F.recurring(all);
  return {
    kpis: [['דיווחים', all.length, C.blue], ['פתוחים', all.filter(FR_OPEN).length, C.purple], ['דחופים', all.filter(r => r.priority === 'גבוהה').length, C.red], ['זמן לסגירה', hoursTxt(F.avg(all.map(r => r.closed_at ? F.hours(r.reported_at, r.closed_at) : null))), C.teal]],
    sections: [
      { h: 'לפי מטבח', head: ['מטבח', 'סה״כ', 'פתוחים', 'דחופים', 'חוזרות'], rows: ks.map(k => { const rs = all.filter(r => r.kitchen_id === k.id); return [k.name, rs.length, rs.filter(FR_OPEN).length, rs.filter(r => r.priority === 'גבוהה').length, rec.filter(g => g[0].kitchen_id === k.id).reduce((s, g) => s + g.length, 0)]; }) },
      { h: 'לפי סוג תקלה', head: ['סוג', 'כמות'], rows: FR_TYPES.map(t => [t, all.filter(r => r.problem_type === t).length]).filter(x => x[1]) },
      { h: 'פירוט דיווחים', head: ['מספר', 'מטבח', 'אזור', 'סוג', 'דחיפות', 'התקבל', 'סטטוס', 'אחראי'], rows: all.map(r => [r.report_number + (r.demo ? ' (DEMO)' : ''), r.kitchen_name, r.area, r.problem_type, r.priority, fdt(r.reported_at), r.status, r.assigned_to || '']) }
    ]
  };
}

/* migrate data saved with the earlier kitchen ids (k1…k5) */
async function migrateKitchens() {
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
