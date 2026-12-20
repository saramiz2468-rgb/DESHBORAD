/* FOOD COMMAND – app shell, navigation and main views */
'use strict';
const $ = s => document.querySelector(s);
const IC = {
  home:'M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z', chef:'M6 13.9A5 5 0 0 1 7.5 4.1a5 5 0 0 1 9 0A5 5 0 0 1 18 13.9V21H6zM6 17h12',
  check:'M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9', coin:'M12 2v20M17 6H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6',
  grid:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z', bell:'M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0',
  plus:'M12 5v14M5 12h14', back:'M9 6l6 6-6 6', cal:'M3 5h18v16H3zM16 3v4M8 3v4M3 10h18', doc:'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h5',
  people:'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.9', tool:'M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z',
  chart:'M3 3v18h18M7 15l4-4 3 3 5-6', bolt:'M13 2L3 14h9l-1 8 10-12h-9z', gear:'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM4 12h2M18 12h2M12 4v2M12 18v2M6.3 6.3l1.4 1.4M16.3 16.3l1.4 1.4M6.3 17.7l1.4-1.4M16.3 7.7l1.4-1.4',
  flag:'M4 22V4M4 4h12l-2 4 2 4H4', search:'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-4.3-4.3', file:'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6'
};
const ic = (n, s = 22, w = 2.2) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${IC[n]}"/></svg>`;
const pill = (txt, c) => `<span class="pill" style="background:${c};color:${fgOn(c)}">${esc(txt)}</span>`;

/* ---------- state & navigation ---------- */
const V = { view: 'home', param: null, sub: null, stack: [] };
const ui = { taskFilter: 'open', taskKid: '', taskView: 'list', budgetYm: null, alertTab: 'new', calYm: null, calDay: null, eqFilter: 'open', search: '',
  reportType: 'יומי', reportScope: '', reportDay: null, reportYm: null, report: null };
const TABS = [['home','בית','home'],['kitchens','מטבחים','chef'],['tasks','משימות','check'],['budget','תקציב','coin'],['field','משובים','flag'],['more','עוד','grid']];
const TAB_OF = { home:'home', kitchens:'kitchens', kitchen:'kitchens', tasks:'tasks', budget:'budget', folder:'budget', basketPage:'budget', sourcePage:'budget', field:'field' };
function go(view, param = null, sub = null) { V.stack.push([V.view, V.param, V.sub]); V.view = view; V.param = param; V.sub = sub; render(); window.scrollTo(0, 0); }
function tab(view) { V.stack = []; V.view = view; V.param = null; V.sub = null; render(); window.scrollTo(0, 0); }
function back() { const p = V.stack.pop() || ['home']; [V.view, V.param, V.sub] = [p[0], p[1] ?? null, p[2] ?? null]; render(); }
function goTarget(t) {
  if (!t) return; const [kind, id, sub] = t;
  if (kind === 'task') { go('tasks'); taskSheet(id); }
  else if (kind === 'contract') { go('contracts'); contractSheet(id); }
  else if (kind === 'equip') { go('equipment'); equipSheet(id); }
  else if (kind === 'event') { const e = Store.get('event', id); if (e) { ui.calYm = ymOf(e.date); ui.calDay = e.date; } go('calendar'); }
  else if (kind === 'kitchen') go('kitchen', id, sub || 'wf');
  else if (kind === 'budget') tab('budget');
  else if (kind === 'folder') go('folder', id);
  else if (kind === 'survey') { go('field'); fui.tab = 'list'; render(); surveySheet(id); }
  else if (kind === 'field') { fui.tab = id || 'sum'; go('field'); }
  else if (kind === 'svsetup') go('svsetup');
}
function toast(msg, kind) {
  const t = $('#toast'); t.textContent = msg; t.style.background = kind === 'err' ? C.red : kind === 'warn' ? C.orange : C.green; t.style.color = kind === 'err' ? '#fff' : C.navy;
  t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 3600);
}
const topbar = (title, opts = {}) => `<div class="top">${opts.back ? `<button class="ibtn" data-a="back" aria-label="חזרה">${ic('back')}</button>` : ''}<div style="flex:1">${opts.pre ? `<div class="sub">${esc(opts.pre)}</div>` : ''}<h1 style="margin:0;font-size:28px;font-weight:900;line-height:1.1">${esc(title)}</h1></div>${opts.right || ''}</div>`;
const bell = () => { const n = computeAlerts().filter(a => alertStatus(a.key) === 'new').length; return `<button class="ibtn" data-a="go" data-v="alerts" aria-label="התראות – ${n} חדשות">${ic('bell')}${n ? `<span class="badge">${n}</span>` : ''}</button>`; };
const note = () => Store.note ? `<div class="sub" style="background:var(--card2);border-radius:12px;padding:8px 12px;margin-bottom:12px">${esc(Store.note)}</div>` : '';

/* ---------- render ---------- */
function render() {
  const app = $('#app');
  $('#tabs').innerHTML = '<nav aria-label="לשוניות ראשיות">' + TABS.map(([v, l, i]) => `<button class="${TAB_OF[V.view] === v || (v === 'more' && !TAB_OF[V.view]) ? 'on' : ''}" data-a="tab" data-v="${v}"><span style="position:relative">${ic(i)}${v === 'field' && Store.ready && F.unseen() ? `<b class="badge" style="top:-4px;left:2px">${F.unseen()}</b>` : ''}</span>${l}</button>`).join('') + '</nav>';
  if (!Store.ready) { app.innerHTML = '<div class="loading">טוען נתונים…</div>'; return; }
  if (!Object.keys(Store.items).length && V.view !== 'settings') { app.innerHTML = viewWelcome(); return; }
  const fn = VIEWS[V.view] || VIEWS.home; app.innerHTML = fn();
  document.title = 'FOOD COMMAND';
}
function viewWelcome() {
  return `${topbar('FOOD COMMAND', { pre: 'מרכז שליטה – רמ״ד הסעדה' })}${note()}
  <div class="tile" style="background:var(--blue)"><span class="l">ברוך הבא, סהר</span><span style="font-size:15px;font-weight:600">אין עדיין נתונים במערכת. אפשר לטעון נתוני דמה כדי לראות את המערכת עובדת, או להתחיל ריק ולמלא את נתוני 5 המטבחים.</span></div>
  <div class="stack" style="margin-top:14px"><button class="big green" data-a="seed">טעינת נתוני דמה</button><button class="big ghost" data-a="startEmpty">התחלה ריקה – 5 המטבחים בלי נתונים</button></div>
  <p class="sub" style="margin-top:14px">חשוב: בשלב הפיתוח יש להזין נתוני דמה בלבד. אין להזין מידע מסווג או מבצעי עד לאישור גורמי אבטחת המידע.</p>`;
}

/* ---------- HOME ---------- */
function viewHome() {
  const T = today(), ym = ymOf(T), ks = D.kitchens();
  const yr = +T.slice(0, 4), YR = [yr + '-01-01', yr + '-12-31'], N = cmdNumbers('', YR), MB = FIN.sum(FIN.transfers({ range: [ym + '-01', T] }));
  const tasks = D.tasks(), open = tasks.filter(D.openTask), late = open.filter(t => D.taskStatus(t) === 'באיחור'), crit = open.filter(t => t.pri === 'קריטית');
  const gap = ks.reduce((s, k) => s + D.wfGap(k), 0), short = ks.filter(k => D.wfGap(k) >= Store.settings().wfOrange).length;
  const cons = Store.list('contract').map(c => D.contractState(c)).filter(s => !s.ended && s.dl <= 90).sort((a, b) => a.dl - b.dl);
  const urgent = open.slice().sort((a, b) => (D.taskStatus(b) === 'באיחור') - (D.taskStatus(a) === 'באיחור') || (a.pri === 'קריטית' ? -1 : 0) - (b.pri === 'קריטית' ? -1 : 0) || (a.due || '9').localeCompare(b.due || '9')).slice(0, 5);
  const week = calendarItems().filter(i => { const d = daysTo(i.date); return d >= 0 && d <= 7; }).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)).slice(0, 5);
  const log = (Store.meta('log', { items: [] }).items || []).slice(0, 5);
  const d = new Date(); const dayName = ['ראשון','שני','שלישי','רביעי','חמישי','שישי','שבת'][d.getDay()];
  const QA = [['משימה','newTask',C.blue,'plus'],['העברה','newTransfer',C.green,'coin'],['אירוע','newEvent',C.orange,'cal'],['דוח יומי','dailyReport',C.purple,'doc'],['חוזה','newContract',C.teal,'file'],['שביעות רצון','goSurvey',C.yellow,'flag']];
  return `${topbar('שלום סהר', { pre: dayName + ' · ' + d.getDate() + ' ב' + MONTHS[d.getMonth()], right: bell() })}${note()}
  <button class="tile" style="width:100%;background:var(--blue);gap:10px" data-a="finTab" data-v="cmd">
    <span style="display:flex;justify-content:space-between;width:100%;font-size:14px;font-weight:800"><span>תמונת מצב למפקד · ${yr}</span><span>פרטים ←</span></span>
    <span style="display:flex;align-items:baseline;gap:8px"><b style="font-size:40px;font-weight:900;line-height:1">${kmoney(N.tot)}</b><span style="font-weight:700">עלות כוללת</span></span>
    <span class="bar" style="width:100%;background:rgba(255,255,255,.28);display:flex"><i style="width:${N.tot ? N.con / N.tot * 100 : 0}%;background:${C.teal};border-radius:0"></i><i style="width:${N.tot ? N.bas / N.tot * 100 : 0}%;background:#fff;border-radius:0"></i></span>
    <span class="grid3" style="width:100%;font-size:12px;font-weight:700"><span>חוזי הסעדה<b style="display:block;font-size:17px">${kmoney(N.con)}</b></span><span>סלים תקציביים<b style="display:block;font-size:17px">${kmoney(N.bas)}</b></span><span>העברות החודש<b style="display:block;font-size:17px">${kmoney(MB)}</b></span></span>
  </button>
  <div class="grid2" style="margin-top:10px">
    <button class="tile" style="background:var(--purple)" data-a="taskFilter" data-f="open"><span class="l">משימות פתוחות</span><span class="n">${open.length}</span><span class="s">${crit.length} קריטיות</span></button>
    <button class="tile" style="background:var(--red)" data-a="taskFilter" data-f="late"><span class="l">באיחור</span><span class="n">${late.length}</span><span class="s">מזוהות אוטומטית</span></button>
    <button class="tile dark" style="background:var(--orange)" data-a="go" data-v="workforce"><span class="l">פער כוח אדם</span><span class="n">${gap}</span><span class="s">${short} מטבחים במחסור</span></button>
    <button class="tile dark" style="background:var(--green)" data-a="go" data-v="contracts"><span class="l">חוזים לקראת סיום</span><span class="n">${cons.length}</span><span class="s">${cons.length ? 'הקרוב: עוד ' + cons[0].dl + ' ימים' : 'אין בטווח 90 יום'}</span></button>
  </div>
  <div class="hs" style="margin-top:16px" aria-label="פעולות מהירות">${QA.map(([l, a, c, i]) => `<button data-a="${a}" style="flex:none;width:72px;border:0;background:none;color:#DCE4FF;font-size:12px;font-weight:700;display:flex;flex-direction:column;align-items:center;gap:6px"><span style="width:60px;height:60px;border-radius:20px;background:${c};color:${fgOn(c)};display:flex;align-items:center;justify-content:center">${ic(i, 26)}</span>${l}</button>`).join('')}</div>
  <div class="h2">${ks.length} המטבחים <button data-a="tab" data-v="kitchens">הכל</button></div>
  <div class="hs">${ks.map(k => { const v = FIN.sum(FIN.transfers({ ent: k.id, range: YR })), g = D.wfGap(k), n = tasks.filter(t => t.kid === k.id && D.openTask(t)).length;
    return `<button data-a="kitchen" data-id="${esc(k.id)}" class="tile" style="flex:none;width:156px;background:${k.color};color:${fgOn(k.color)}"><span style="font-size:16px;font-weight:900">${esc(k.name)}</span><span class="n" style="font-size:24px">${kmoney(v)}</span><span class="s">סלים תקציביים ${yr}</span><span class="s">${n} משימות · פער ${g}</span></button>`; }).join('')}</div>
  <div class="h2">דחוף עכשיו <button data-a="tab" data-v="tasks">לכל המשימות</button></div>
  <div class="stack">${urgent.length ? urgent.map(taskRow).join('') : '<div class="empty">אין משימות פתוחות</div>'}</div>
  <div class="h2">בשבוע הקרוב <button data-a="go" data-v="calendar">ליומן</button></div>
  <div class="stack">${week.length ? week.map(calRow).join('') : '<div class="empty">אין אירועים בשבוע הקרוב</div>'}</div>
  ${log.length ? `<div class="h2">פעילות אחרונה</div><div class="card stack" style="gap:6px">${log.map(l => `<div style="display:flex;gap:10px;font-size:13px"><span class="sub" style="width:82px;flex:none">${esc(l.t)}</span><span>${esc(l.text)}</span></div>`).join('')}</div>` : ''}`;
}
function taskRow(t) {
  const st = D.taskStatus(t), dl = t.due ? daysTo(t.due) : null, open = D.openTask(t);
  const left = !t.due ? 'ללא תג״ב' : !open ? 'סגורה' : dl < 0 ? 'באיחור ' + (-dl) + ' ימים' : dl === 0 ? 'היום' : dl === 1 ? 'מחר' : 'עוד ' + dl + ' ימים';
  return `<button class="row" data-a="task" data-id="${esc(t.id)}" style="flex-direction:column;align-items:stretch;gap:8px;border-right:6px solid ${PRI[t.pri] || C.blue}">
    <span style="display:flex;justify-content:space-between;gap:8px"><span class="t">${esc(t.title)}</span>${pill(t.pri, PRI[t.pri] || C.blue)}</span>
    <span class="d">${esc(D.kname(t.kid))}${t.owner ? ' · ' + esc(t.owner) : ''}${t.type ? ' · ' + esc(t.type) : ''}</span>
    <span style="display:flex;justify-content:space-between;align-items:center"><span style="font-size:13px;font-weight:800;color:${open && dl !== null && dl < 0 ? '#FF6B7D' : open && dl !== null && dl <= 1 ? C.orange : 'var(--sub)'}">תג״ב ${dm(t.due)} · ${left}</span>${pill(st, TASK_ST[st] || C.gray)}</span></button>`;
}
function calRow(i) {
  const [y, m, d] = i.date.split('-');
  return `<button class="row" data-a="target" data-t="${esc(JSON.stringify(i.go))}"><span style="width:50px;height:50px;border-radius:14px;background:${i.color};color:${fgOn(i.color)};display:flex;flex-direction:column;align-items:center;justify-content:center;flex:none"><b style="font-size:19px;line-height:1">${+d}</b><span style="font-size:11px;font-weight:700">${MONTHS[+m - 1].slice(0, 3)}</span></span><span style="flex:1"><span class="t">${esc(i.title)}</span><span class="d">${esc(i.kind)}${i.time ? ' · ' + esc(i.time) : ''}</span></span></button>`;
}

/* ---------- KITCHENS ---------- */
function viewKitchens() {
  const ks = D.kitchens(), ym = ymOf(today());
  const diners = ks.reduce((s, k) => s + (+k.diners || 0), 0), emerg = ks.reduce((s, k) => s + (+k.emerg || 0), 0);
  const cost = Store.list('contract').filter(c => !D.contractState(c).ended).reduce((s, c) => s + FIN.annual(c), 0), yr = +today().slice(0, 4), YR = [yr + '-01-01', yr + '-12-31'];
  return `${topbar('מטבחים', { right: bell() })}${note()}
  <div class="grid3"><div class="card"><div class="sub">סועדים שגרה</div><b style="font-size:20px">${diners.toLocaleString('he-IL')}</b></div><div class="card"><div class="sub">סועדים חירום</div><b style="font-size:20px;color:#B79BFF">${emerg.toLocaleString('he-IL')}</b></div><div class="card"><div class="sub">חוזים בשנה</div><b style="font-size:20px">${kmoney(cost)}</b></div></div>
  <div class="gridk" style="margin-top:12px">${ks.map(k => {
    const tv = FIN.sum(FIN.transfers({ ent: k.id, range: YR })), g = D.wfGap(k), c = D.contractOf(k.id), fg = fgOn(k.color);
    const n = Store.list('task').filter(t => t.kid === k.id && D.openTask(t)).length;
    return `<button class="tile" data-a="kitchen" data-id="${esc(k.id)}" style="background:${k.color};color:${fg};gap:12px;padding:18px">
      <span style="display:flex;justify-content:space-between;width:100%;gap:8px"><span><b style="display:block;font-size:22px;font-weight:900">${esc(k.name)}</b><span style="font-size:13px;font-weight:700">${esc(c ? c.company : 'אין חוזה')} · ${esc(k.type || '')}</span></span>${c ? `<span class="pill" style="background:rgba(0,0,0,.16);color:${fg}">עד ${dmy(c.end)}</span>` : ''}</span>
      <span style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;width:100%;font-size:11px;font-weight:700"><span>סועדים<b style="display:block;font-size:18px">${(+k.diners || 0).toLocaleString('he-IL')}</b></span><span>סלים ${yr}<b style="display:block;font-size:18px">${kmoney(tv)}</b></span><span>משימות<b style="display:block;font-size:18px">${n}</b></span><span>פער כ״א<b style="display:block;font-size:18px">${g}</b></span></span>
      </button>`; }).join('')}</div>`;
}

/* ---------- KITCHEN PAGE ---------- */
const KTABS = [['wf','כוח אדם'],['budget','תקציב'],['tasks','משימות'],['equip','ציוד'],['contract','חוזה'],['info','פרטים'],['history','היסטוריה']];
function viewKitchen() {
  const k = D.kitchen(V.param); if (!k) { V.view = 'kitchens'; return viewKitchens(); }
  const fg = fgOn(k.color), sub = V.sub || 'wf', chip = 'rgba(0,0,0,.16)', c = D.contractOf(k.id), ym = ymOf(today());
  let body = '';
  if (sub === 'wf') {
    const g = D.wfGap(k);
    body = `<div class="h2" style="margin-top:4px">כוח אדם מטבחי ${pill('פער כולל ' + g, D.gapColor(g))}</div><div class="stack">${WF.map(([key, label]) => {
      const w = (k.wf && k.wf[key]) || { std: 0, act: 0 }, gg = (w.std || 0) - (w.act || 0), gc = D.gapColor(gg);
      return `<div class="row" style="gap:10px"><b style="flex:1;font-size:17px">${label}</b>
        <label class="f" style="align-items:center">תקן<input type="number" inputmode="numeric" min="0" id="wf-${key}-std" data-wf="${key}:std" value="${+w.std || 0}" style="width:68px;text-align:center;font-weight:900"></label>
        <label class="f" style="align-items:center">מצבה<input type="number" inputmode="numeric" min="0" id="wf-${key}-act" data-wf="${key}:act" value="${+w.act || 0}" style="width:68px;text-align:center;font-weight:900"></label>
        <span class="f" style="align-items:center">פער<span style="width:58px;height:48px;border-radius:14px;background:${gc};color:${fgOn(gc)};font-size:19px;font-weight:900;display:flex;align-items:center;justify-content:center">${gg}</span></span></div>`; }).join('')}
      <div class="grid3"><div class="card"><div class="sub">סה״כ תקן</div><b style="font-size:20px">${D.wfTot(k, 'std')}</b></div><div class="card"><div class="sub">סה״כ מצבה</div><b style="font-size:20px">${D.wfTot(k, 'act')}</b></div><div class="card"><div class="sub">עובדי ספק</div><b style="font-size:20px">${+k.staff || 0}</b></div></div>
      <p class="sub" style="margin:0">הפער מחושב אוטומטית (תקן פחות מצבה) ונשמר מיד. ספי צבע: ירוק מתחת ל-${Store.settings().wfOrange}, כתום מ-${Store.settings().wfOrange}, אדום מ-${Store.settings().wfRed} – ניתן לשנות בהגדרות.</p></div>`;
  } else if (sub === 'budget') {
    const yr = +ym.slice(0, 4), YR = [yr + '-01-01', yr + '-12-31'], L = FIN.transfers({ ent: k.id, range: YR }), byB = FIN.group(L, t => t.basket), N = cmdNumbers(k.id, YR);
    body = `<div class="grid3">${bigNum('חוזה הסעדה ' + yr, kmoney(N.con), C.teal)}${bigNum('סלים ' + yr, kmoney(N.bas), C.blue)}${bigNum('סה״כ למפקד', kmoney(N.tot), C.purple)}</div>
      <div class="h2">סלים תקציביים ${yr} <button data-a="folder" data-id="${esc(k.id)}">לתיקיית ${esc(REGION_NAME[k.id])}</button></div>
      ${distRows(FIN.baskets().filter(b => byB[b.id]).map(b => ({ name: b.name, v: byB[b.id], color: b.color })), N.bas)}
      <div class="stack" style="margin-top:12px"><button class="big" data-a="newTransfer" data-ent="${esc(k.id)}">+ העברה תקציבית ל${esc(REGION_NAME[k.id])}</button>
      <div class="h2">העברות אחרונות</div>${FIN.transfers({ ent: k.id }).slice(0, 8).map(trRow).join('') || '<div class="empty">אין העברות</div>'}</div>`;
  } else if (sub === 'tasks') {
    const ts = D.tasks().filter(t => t.kid === k.id);
    body = `<div class="stack"><button class="big" data-a="newTask" data-kid="${esc(k.id)}">+ משימה למטבח</button>${ts.map(taskRow).join('') || '<div class="empty">אין משימות למטבח זה</div>'}</div>`;
  } else if (sub === 'equip') {
    const qs = Store.list('equip').filter(q => q.kid === k.id).sort((a, b) => (a.status === 'הושלמה') - (b.status === 'הושלמה'));
    body = `<div class="stack"><button class="big" data-a="newEquip" data-kid="${esc(k.id)}">+ תקלה / בקשה</button>${qs.map(equipRow).join('') || '<div class="empty">אין תקלות או בקשות</div>'}</div>`;
  } else if (sub === 'contract') {
    const cs = Store.list('contract').filter(x => x.kid === k.id);
    body = `<div class="stack">${cs.map(contractRow).join('') || '<div class="empty">אין חוזה למטבח זה</div>'}<button class="big teal" data-a="newContract" data-kid="${esc(k.id)}">+ חוזה</button></div>`;
  } else if (sub === 'info') {
    const b = D.nextBirthday(k.managerBday);
    const rows = [['מרחב', REGION_NAME[k.id]], ['סוג מטבח', k.type], ['מנהל מטבח', k.manager || 'לא הוזן'], ['טלפון מנהל', k.phone || '—'], ['יום הולדת מנהל', b ? dm(b) + ' (בעוד ' + daysTo(b) + ' ימים)' : '—'], ['עובדי ספק', k.staff], ['סועדים בשגרה', k.diners], ['סועדים בחירום', k.emerg], ['חברה מפעילה', c ? c.company : '—'], ['סיום חוזה', c ? dmy(c.end) : '—'], ['עלות שנתית', c ? money(FIN.annual(c)) : '—'], ['הערות', k.notes || '—']];
    body = `<div class="card stack" style="gap:0">${rows.map(([l, v]) => `<div style="display:flex;justify-content:space-between;gap:10px;padding:10px 0;border-bottom:1px solid var(--line)"><span class="sub">${l}</span><b style="text-align:left">${esc(v ?? '—')}</b></div>`).join('')}</div>
      <div class="stack" style="margin-top:12px"><button class="big" data-a="editKitchen" data-id="${esc(k.id)}">עריכת פרטי מטבח</button></div>`;
  } else {
    const items = (Store.meta('log', { items: [] }).items || []).filter(l => l.text.includes(k.name));
    body = `<div class="card stack" style="gap:6px">${items.map(l => `<div style="display:flex;gap:10px;font-size:13px"><span class="sub" style="width:82px;flex:none">${esc(l.t)}</span><span>${esc(l.text)}</span></div>`).join('') || '<span class="sub">אין פעילות מתועדת</span>'}</div>`;
  }
  return `<div style="background:${k.color};color:${fg};margin:calc(-22px - env(safe-area-inset-top)) -16px 14px;padding:calc(env(safe-area-inset-top) + 22px) 16px 20px;border-radius:0 0 28px 28px">
    <div style="display:flex;justify-content:space-between;align-items:center"><button class="ibtn" style="background:${chip};color:${fg}" data-a="back" aria-label="חזרה">${ic('back')}</button><span class="pill" style="background:${chip};color:${fg};font-size:12px">${esc(k.type || 'מטבח')}</span></div>
    <h1 style="margin:12px 0 0;font-size:30px;font-weight:900">${esc(k.name)}</h1>
    <div style="font-size:14px;font-weight:700">${esc(REGION_NAME[k.id])} · ${c ? esc(c.company) + ' · חוזה עד ' + dmy(c.end) + ' · ' + kmoney(FIN.annual(c)) + ' לשנה' : 'אין חוזה פעיל'}</div>
    <div class="grid3" style="margin-top:12px">${[['סועדים שגרה', k.diners], ['סועדים חירום', k.emerg], ['עובדי ספק', k.staff]].map(([l, v]) => `<div style="background:${chip};border-radius:14px;padding:8px 10px"><div style="font-size:11px;font-weight:700">${l}</div><b style="font-size:20px">${(+v || 0).toLocaleString('he-IL')}</b></div>`).join('')}</div></div>
  <div class="hs" style="margin-bottom:10px">${D.kitchens().map(x => `<button class="chip" data-a="kitchenSwap" data-id="${esc(x.id)}" style="border:2px solid ${x.color};background:${x.id === k.id ? x.color : 'transparent'};color:${x.id === k.id ? fgOn(x.color) : '#fff'}">${esc(x.name)}</button>`).join('')}</div>
  <div class="hs" style="margin-bottom:12px"><div class="seg" style="flex:none">${KTABS.map(([id, l]) => `<button class="${sub === id ? 'on' : ''}" data-a="ktab" data-v="${id}">${l}</button>`).join('')}</div></div>${body}`;
}
function equipRow(q) {
  const late = q.due && daysTo(q.due) < 0 && q.status !== 'הושלמה' && q.status !== 'בוטלה';
  return `<button class="row" data-a="equip" data-id="${esc(q.id)}"><span class="stripe" style="background:${PRI[q.pri] || C.blue}"></span><span style="flex:1"><span class="t">${esc(q.kind)} – ${esc(D.kname(q.kid))}</span><span class="d">${esc(q.desc)}</span><span class="d" style="color:${late ? '#FF6B7D' : 'var(--sub)'}">${q.owner ? esc(q.owner) + ' · ' : ''}יעד ${dm(q.due)}${late ? ' · באיחור' : ''}${q.cost ? ' · ' + kmoney(q.cost) : ''}</span></span>${pill(q.status, EQ_ST[q.status] || C.gray)}</button>`;
}
function contractRow(c) {
  const s = D.contractState(c);
  return `<button class="row" data-a="contract" data-id="${esc(c.id)}"><span style="width:60px;height:60px;border-radius:18px;background:${s.color};color:${fgOn(s.color)};display:flex;flex-direction:column;align-items:center;justify-content:center;flex:none"><b style="font-size:20px;line-height:1">${s.ended ? '—' : s.dl}</b><span style="font-size:10px;font-weight:800">${s.ended ? 'הסתיים' : 'ימים'}</span></span>
  <span style="flex:1"><span class="t">${esc(FIN.ename(c.kid))}</span><span class="d">${esc(c.company)} · ${kmoney(FIN.annual(c))} לשנה</span><span class="d">${dmy(c.start)} – ${dmy(c.end)}</span></span>${pill(s.status, s.status === 'פעיל' ? C.green : s.status === 'לקראת סיום' ? C.orange : s.status === 'ממתין לחידוש' ? C.yellow : C.gray)}</button>`;
}

/* ---------- TASKS ---------- */
function viewTasks() {
  const all = D.tasks(), F = { open: D.openTask, critical: t => D.openTask(t) && t.pri === 'קריטית', late: t => D.taskStatus(t) === 'באיחור', general: t => !t.kid, done: t => t.status === 'טופלה', all: () => true };
  const FL = [['open','פתוחות'],['critical','קריטיות'],['late','באיחור'],['general','כלליות'],['done','טופלו'],['all','הכל']];
  const base = all.filter(t => !ui.taskKid || t.kid === ui.taskKid), rows = base.filter(F[ui.taskFilter] || F.open);
  let body;
  if (ui.taskView === 'board') {
    body = `<div class="hs" style="align-items:flex-start">${['באיחור','חדשה','בטיפול','ממתינה','טופלה'].map(s => { const it = base.filter(t => D.taskStatus(t) === s);
      return `<div style="flex:none;width:260px;background:var(--card2);border-radius:20px;padding:10px" class="stack"><div style="display:flex;justify-content:space-between;align-items:center;padding:2px 6px"><b>${s}</b>${pill(it.length, TASK_ST[s])}</div>${it.map(t => `<button class="row" data-a="task" data-id="${esc(t.id)}" style="background:#1F3165;border-right:5px solid ${PRI[t.pri]};flex-direction:column;align-items:stretch;gap:4px"><span class="t" style="font-size:14px">${esc(t.title)}</span><span class="d">${esc(D.kname(t.kid))} · תג״ב ${dm(t.due)}</span></button>`).join('') || '<span class="sub" style="padding:6px">ריק</span>'}</div>`; }).join('')}</div>`;
  } else body = `<div class="stack">${rows.map(taskRow).join('') || '<div class="empty">אין משימות בסינון זה</div>'}</div>`;
  return `${topbar('משימות', { right: `<div class="seg"><button class="${ui.taskView === 'list' ? 'on' : ''}" data-a="taskView" data-v="list">רשימה</button><button class="${ui.taskView === 'board' ? 'on' : ''}" data-a="taskView" data-v="board">לוח</button></div>` })}
  <div class="hs" style="margin-bottom:10px">${FL.map(([id, l]) => `<button class="chip ${ui.taskFilter === id ? 'on' : ''}" data-a="taskFilter" data-f="${id}">${l} ${base.filter(F[id]).length}</button>`).join('')}</div>
  <label class="f" style="margin-bottom:12px">מטבח<select id="taskKid" data-change="taskKid"><option value="">כל המטבחים והכלליות</option>${D.kitchens().map(k => `<option value="${esc(k.id)}" ${ui.taskKid === k.id ? 'selected' : ''}>${esc(k.name)}</option>`).join('')}</select></label>
  ${body}<button class="fab" data-a="newTask" aria-label="משימה חדשה">${ic('plus', 30, 2.6)}</button>`;
}

/* ---------- MORE ---------- */
function viewMore() {
  const nA = computeAlerts().filter(a => alertStatus(a.key) === 'new').length;
  const T = [['התראות','alerts',C.red,'bell',nA ? nA + ' חדשות' : 'אין חדשות'],['כוח אדם','workforce',C.orange,'people','תקן, מצבה ופערים'],['חוזי הסעדה','contracts',C.teal,'file','עלויות, תוקף וחידוש'],
    ['ציוד ותקלות','equipment',C.purple,'tool','תקלות ובקשות'],['יומן','calendar',C.blue,'cal','אירועים ו-Apple Calendar'],['דוחות','reports',C.green,'chart','הפקה וייצוא'],['אוטומציות והגדרות','settings',C.yellow,'gear','ספים, כללים, גיבוי']];
  return `${topbar('עוד', { right: bell() })}
  <label class="f" style="margin-bottom:14px">חיפוש בכל המערכת<input type="search" id="q" data-input="search" value="${esc(ui.search)}" placeholder="משימה, מטבח, חוזה, העברה…" autocomplete="off"></label>
  <div id="searchRes">${searchResults()}</div>
  <div class="grid2">${T.map(([l, v, c, i, s]) => `<button class="tile" data-a="go" data-v="${v}" style="background:${c};color:${fgOn(c)};min-height:116px"><span>${ic(i, 26)}</span><span style="font-size:17px;font-weight:900">${l}</span><span class="s">${s}</span></button>`).join('')}</div>
  <div class="h2">שיתוף</div><div class="card"><claude-share></claude-share><p class="sub" style="margin:8px 0 0">כל משתמש רואה רק את הנתונים שלו. השיתוף נותן גישה לאפליקציה, לא לנתונים שלך.</p></div>
  <p class="sub" style="margin-top:14px">שמירה: ${Store.mode === 'db' ? 'נשמר בחשבון שלך (פרטי)' : 'מקומית בדפדפן זה בלבד'} · נתוני דמה בלבד בשלב הפיתוח.</p>`;
}
function searchResults() {
  const q = ui.search.trim(); if (q.length < 2) return '';
  const m = s => String(s || '').includes(q), R = [];
  D.kitchens().forEach(k => { if (m(k.name) || m(k.manager) || m(k.type)) R.push(['מטבח', k.name, `data-a="kitchen" data-id="${esc(k.id)}"`]); });
  Store.list('task').forEach(t => { if (m(t.title) || m(t.owner) || m(t.notes)) R.push(['משימה', t.title + ' · ' + D.kname(t.kid), `data-a="task" data-id="${esc(t.id)}"`]); });
  Store.list('contract').forEach(c => { if (m(c.company) || m(c.num)) R.push(['חוזה', c.company + ' · ' + D.kname(c.kid), `data-a="contract" data-id="${esc(c.id)}"`]); });
  Store.list('transfer').forEach(t => { if (m(t.notes) || m(FIN.ename(t.ent)) || m(FIN.bname(t.basket, t.sub)) || m(String(FIN.tamount(t)))) R.push(['העברה', money(FIN.tamount(t)) + ' · ' + FIN.bname(t.basket, t.sub) + ' · ' + FIN.ename(t.ent) + ' · ' + dmy(t.date), `data-a="transfer" data-id="${esc(t.id)}"`]); });
  Store.list('unit').forEach(u => { if (m(u.name)) R.push([u.kind || 'יחידה', u.name, `data-a="folder" data-id="${esc(u.id)}"`]); });
  Store.list('equip').forEach(x => { if (m(x.desc) || m(x.kind)) R.push(['ציוד', x.kind + ' – ' + x.desc, `data-a="equip" data-id="${esc(x.id)}"`]); });
  Store.list('event').forEach(e => { if (m(e.title)) R.push(['אירוע', e.title + ' · ' + dmy(e.date), `data-a="target" data-t="${esc(JSON.stringify(['event', e.id]))}"`]); });
  return `<div class="stack" style="margin-bottom:16px">${R.slice(0, 30).map(([k, t, a]) => `<button class="row" ${a}>${pill(k, C.blue)}<span class="t" style="flex:1">${esc(t)}</span></button>`).join('') || '<div class="empty">לא נמצאו תוצאות</div>'}</div>`;
}

/* ---------- ALERTS ---------- */
function viewAlerts() {
  const all = computeAlerts().map(a => Object.assign(a, { st: alertStatus(a.key) })), rows = all.filter(a => a.st === ui.alertTab);
  const L = [['new','חדשות'],['read','נקראו'],['handled','טופלו']];
  return `${topbar('התראות', { back: true, right: all.some(a => a.st === 'new') ? `<button class="x" data-a="readAll">סימון הכל כנקרא</button>` : '' })}
  <div class="seg" style="margin-bottom:12px">${L.map(([id, l]) => `<button class="${ui.alertTab === id ? 'on' : ''}" data-a="alertTab" data-v="${id}">${l} ${all.filter(a => a.st === id).length}</button>`).join('')}</div>
  <div class="stack">${rows.map(a => `<div class="row" style="padding:0;overflow:hidden;align-items:stretch"><span class="stripe" style="background:${LEVEL_C[a.level]};border-radius:0"></span>
    <button data-a="alert" data-k="${esc(a.key)}" style="flex:1;border:0;background:none;color:#fff;text-align:right;padding:12px 4px"><span style="display:flex;gap:6px;margin-bottom:4px">${pill(a.level, LEVEL_C[a.level])}${pill(a.module, '#2A3C72')}</span><span class="t">${esc(a.title)}</span><span class="d">${esc(a.desc)}</span></button>
    ${a.st !== 'handled' ? `<button data-a="alertDone" data-k="${esc(a.key)}" style="border:0;background:var(--card2);color:#5BE3A6;font-weight:900;padding:0 14px;font-size:13px">טופל</button>` : `<button data-a="alertUndo" data-k="${esc(a.key)}" style="border:0;background:var(--card2);color:var(--sub);font-weight:800;padding:0 12px;font-size:12px">החזרה</button>`}</div>`).join('') || '<div class="empty">אין התראות כאן</div>'}</div>
  <p class="sub" style="margin-top:14px">ההתראות נוצרות אוטומטית מהכללים בהגדרות. התראות לא נשלחות למכשיר – הן מוצגות כאן ובתג שעל הפעמון.</p>`;
}

/* ---------- WORKFORCE ---------- */
function viewWorkforce() {
  const ks = D.kitchens(), S = Store.settings();
  const tot = f => ks.reduce((s, k) => s + D.wfTot(k, f), 0), gap = ks.reduce((s, k) => s + D.wfGap(k), 0);
  const bd = ks.filter(k => k.manager && k.managerBday).map(k => ({ k, b: D.nextBirthday(k.managerBday) })).sort((a, b) => a.b.localeCompare(b.b));
  return `${topbar('כוח אדם', { back: true })}
  <div class="grid3"><div class="tile" style="background:var(--blue)"><span class="l">תקן</span><span class="n" style="font-size:28px">${tot('std')}</span></div><div class="tile" style="background:var(--purple)"><span class="l">מצבה</span><span class="n" style="font-size:28px">${tot('act')}</span></div><div class="tile" style="background:${D.gapColor(gap / Math.max(ks.length, 1))};color:${fgOn(D.gapColor(gap / Math.max(ks.length, 1)))}"><span class="l">פער</span><span class="n" style="font-size:28px">${gap}</span></div></div>
  <div class="h2">לפי מטבח <span class="sub">לחיצה = עריכה</span></div>
  <div class="stack">${ks.map(k => { const g = D.wfGap(k), c = D.gapColor(g);
    return `<button class="row" data-a="kitchenTab" data-id="${esc(k.id)}" data-v="wf" style="flex-direction:column;align-items:stretch;gap:8px"><span style="display:flex;justify-content:space-between;align-items:center"><span style="display:flex;align-items:center;gap:8px;font-weight:900"><span style="width:12px;height:12px;border-radius:4px;background:${k.color}"></span>${esc(k.name)}</span>${pill('פער ' + g, c)}</span>
    <span class="grid3" style="font-size:12px">${WF.map(([key, l]) => { const w = (k.wf && k.wf[key]) || {}; return `<span style="background:var(--card2);border-radius:12px;padding:6px 8px"><span class="sub">${l}</span><b style="display:block">${+w.act || 0}/${+w.std || 0}</b></span>`; }).join('')}</span></button>`; }).join('')}</div>
  <div class="h2">ימי הולדת מנהלי מטבח</div>
  <div class="stack">${bd.map(({ k, b }) => { const d = daysTo(b); return `<button class="row" data-a="kitchenTab" data-id="${esc(k.id)}" data-v="info"><span class="stripe" style="background:${d <= S.birthdayDays ? '#B79BFF' : k.color}"></span><span style="flex:1"><span class="t">${esc(k.manager)}</span><span class="d">${esc(k.name)} · ${dm(b)}</span></span>${pill(d === 0 ? 'היום' : 'בעוד ' + d + ' ימים', d <= S.birthdayDays ? C.purple : '#2A3C72')}</button>`; }).join('') || '<div class="empty">לא הוזנו ימי הולדת</div>'}</div>`;
}

/* ---------- CONTRACTS ---------- */
/* ---------- EQUIPMENT ---------- */
function viewEquipment() {
  const F = { open: q => q.status !== 'הושלמה' && q.status !== 'בוטלה', late: q => q.due && daysTo(q.due) < 0 && q.status !== 'הושלמה' && q.status !== 'בוטלה', done: q => q.status === 'הושלמה', all: () => true };
  const all = Store.list('equip').sort((a, b) => (a.due || '9').localeCompare(b.due || '9'));
  return `${topbar('ציוד ותקלות', { back: true })}
  <div class="hs" style="margin-bottom:12px">${[['open','פתוחות'],['late','באיחור'],['done','הושלמו'],['all','הכל']].map(([id, l]) => `<button class="chip ${ui.eqFilter === id ? 'on' : ''}" data-a="eqFilter" data-v="${id}">${l} ${all.filter(F[id]).length}</button>`).join('')}</div>
  <div class="stack">${all.filter(F[ui.eqFilter]).map(equipRow).join('') || '<div class="empty">אין פריטים</div>'}</div>
  <button class="fab" data-a="newEquip" aria-label="תקלה או בקשה חדשה">${ic('plus', 30, 2.6)}</button>`;
}

/* ---------- CALENDAR ---------- */
function viewCalendar() {
  const T = today(); ui.calYm = ui.calYm || ymOf(T); ui.calDay = ui.calDay || T;
  const ym = ui.calYm, items = calendarItems(), first = parseISO(ym + '-01'), n = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const by = {}; items.forEach(i => (by[i.date] = by[i.date] || []).push(i));
  let cells = ''; for (let i = 0; i < first.getDay(); i++) cells += '<span></span>';
  for (let d = 1; d <= n; d++) { const iso = ym + '-' + pad(d), it = by[iso] || [], cls = (iso === T ? 'today ' : '') + (iso === ui.calDay ? 'sel' : '');
    cells += `<button class="${cls}" data-a="calDay" data-v="${iso}" aria-label="${d} ${MONTHS[first.getMonth()]}${it.length ? ' – ' + it.length + ' פריטים' : ''}">${d}<span class="dots">${it.slice(0, 3).map(i => `<i style="background:${i.color}"></i>`).join('')}</span></button>`; }
  const day = (by[ui.calDay] || []).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
  const S = Store.settings(), inc = S.calSync || { 'משימה': true, 'חוזה': true, 'יום הולדת': false, 'אירוע': true };
  return `${topbar('יומן', { back: true, right: `<button class="ibtn blue" data-a="newEvent" data-date="${ui.calDay}" aria-label="אירוע חדש">${ic('plus', 24, 2.6)}</button>` })}
  <div class="card"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><button class="x" data-a="calMove" data-v="-1" aria-label="חודש קודם">›</button><b style="font-size:18px">${monthName(ym)}</b><button class="x" data-a="calMove" data-v="1" aria-label="חודש הבא">‹</button></div>
  <div class="cal">${['א','ב','ג','ד','ה','ו','ש'].map(x => `<span class="dw">${x}</span>`).join('')}${cells}</div>
  <div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:10px;font-size:11px;font-weight:700;color:var(--sub)">${[['אירוע', C.blue], ['תג״ב', C.orange], ['חוזה', C.teal], ['יום הולדת', '#B79BFF']].map(([l, c]) => `<span style="display:flex;align-items:center;gap:4px"><i style="width:8px;height:8px;border-radius:4px;background:${c}"></i>${l}</span>`).join('')}</div></div>
  <div class="h2">${+ui.calDay.slice(8)} ב${MONTHS[+ui.calDay.slice(5, 7) - 1]} <button data-a="calToday">היום</button></div>
  <div class="stack">${day.map(calRow).join('') || '<div class="empty">אין פריטים ביום זה</div>'}</div>
  <div class="h2">Apple Calendar</div>
  <div class="card stack" style="gap:10px"><div style="display:flex;justify-content:space-between;align-items:center"><b>סטטוס</b>${pill('לא מחובר', C.gray)}</div>
  <p class="sub" style="margin:0">סנכרון ישיר ל-Apple Calendar אפשרי רק באפליקציית iPhone ייעודית (שלב הבא). כרגע אפשר לייצא קובץ יומן (ICS) ולפתוח אותו ב-iPhone/Mac כדי להוסיף את האירועים. אין צורך בסיסמת Apple ID ואין שמירה של פרטי התחברות.</p>
  <div class="sub">לכלול בייצוא:</div>
  ${[['משימה','תג״ב משימות'],['חוזה','מועדי חוזים'],['אירוע','אירועים'],['יום הולדת','ימי הולדת (מידע אישי – כבוי כברירת מחדל)']].map(([k, l]) => `<label class="check"><input type="checkbox" data-change="calSync" data-k="${k}" ${inc[k] !== false ? 'checked' : ''}>${l}</label>`).join('')}
  <button class="big" data-a="exportICS">ייצוא קובץ יומן (ICS)</button></div>`;
}

/* ---------- REPORTS ---------- */
const RTYPES = ['יומי','שבועי','חודשי'].concat(FIN_RTYPES, ['כוח אדם','משימות','ציוד','מטבח','שביעות רצון']);
function buildReport() {
  if (FIN_RTYPES.includes(ui.reportType)) return finReportData(ui.reportType, ui.reportScope && FIN.ent(ui.reportScope) ? ui.reportScope : '');
  const type = ui.reportType, kid = ui.reportScope, ks = D.kitchens().filter(k => !kid || k.id === kid), T = today();
  const day = ui.reportDay || T, ym = ui.reportYm || ymOf(T), S = [], K = [];
  const scope = kid ? D.kname(kid) : 'כל המטבחים';
  const taskTab = ts => ({ h: 'משימות', head: ['משימה', 'מטבח', 'אחראי', 'תג״ב', 'עדיפות', 'סטטוס'], rows: ts.map(t => [t.title, D.kname(t.kid), t.owner || '', dmy(t.due), t.pri, D.taskStatus(t)]) });
  const budTab = m => { const r = [m + '-01', m + '-' + pad(new Date(+m.slice(0, 4), +m.slice(5), 0).getDate())]; return { h: 'סלים תקציביים – ' + monthName(m), head: ['מרחב', 'העברות', 'חוזה הסעדה', 'סה״כ'], rows: ks.map(k => { const n = cmdNumbers(k.id, r); return [REGION_NAME[k.id], money(n.bas), money(n.con), money(n.tot)]; }) }; };
  const wfTab = () => ({ h: 'כוח אדם', head: ['מטבח'].concat(WF.map(w => w[1] + ' מצבה/תקן'), ['פער']), rows: ks.map(k => [k.name].concat(WF.map(([key]) => { const w = (k.wf && k.wf[key]) || {}; return (+w.act || 0) + '/' + (+w.std || 0); }), [D.wfGap(k)])) });
  const ts = D.tasks().filter(t => !kid || t.kid === kid);
  const conTab = () => ({ h: 'חוזים', head: ['מרחב / יחידה', 'חברה', 'סיום', 'ימים', 'עלות שנתית', 'סטטוס'], rows: Store.list('contract').filter(c => !kid || c.kid === kid).sort((a, b) => a.end.localeCompare(b.end)).map(c => { const s = D.contractState(c); return [FIN.ename(c.kid), c.company, dmy(c.end), s.ended ? '—' : s.dl, money(FIN.annual(c)), s.status]; }) });
  const eqTab = qs => ({ h: 'ציוד ותקלות', head: ['מטבח', 'סוג', 'תיאור', 'יעד', 'סטטוס'], rows: qs.map(q => [D.kname(q.kid), q.kind, q.desc, dmy(q.due), q.status]) });
  const eqs = Store.list('equip').filter(q => !kid || q.kid === kid);
  const trTab = list => ({ h: 'העברות תקציביות', head: ['תאריך', 'מרחב / יחידה', 'סל', 'מקור', 'סכום'], rows: list.map(t => [dmy(t.date), FIN.ename(t.ent), FIN.bname(t.basket, t.sub), FIN.sname(t.source), money(FIN.tamount(t))]) });
  let title, period;
  const mR = m => [m + '-01', m + '-' + pad(new Date(+m.slice(0, 4), +m.slice(5), 0).getDate())], sumT = (m, k) => FIN.sum(FIN.transfers({ ent: k, range: mR(m) }));
  if (type === 'יומי' || type === 'שבועי') {
    const from = type === 'יומי' ? day : addDays(day, -6), inR = d => d && d >= from && d <= day;
    title = 'דוח ' + type; period = type === 'יומי' ? dmy(day) : dmy(from) + ' – ' + dmy(day);
    const open = ts.filter(D.openTask), m = ymOf(day);
    K.push(['העברות ' + MONTHS[+m.slice(5) - 1], kmoney(sumT(m, kid)), C.blue], ['משימות פתוחות', open.length, C.purple], ['באיחור', open.filter(t => D.taskStatus(t) === 'באיחור').length, C.red], ['פער כ״א', ks.reduce((s, k) => s + D.wfGap(k), 0), C.orange]);
    S.push(taskTab(open.filter(t => D.taskStatus(t) === 'באיחור' || (t.due && daysTo(t.due) <= 7))));
    S.push(Object.assign(trTab(FIN.transfers({ ent: kid, range: [from, day] }).reverse()), { h: 'העברות תקציביות בתקופה' }));
    S.push({ h: 'אירועים בתקופה', head: ['תאריך', 'שעה', 'אירוע'], rows: calendarItems().filter(i => inR(i.date)).sort((a, b) => a.date.localeCompare(b.date)).map(i => [dmy(i.date), i.time || '', i.title]) });
    S.push(wfTab());
  } else if (type === 'חודשי') {
    title = 'דוח חודשי'; period = monthName(ym); const o = ts.filter(D.openTask);
    K.push(['העברות בחודש', kmoney(sumT(ym, kid)), C.blue], ['משימות פתוחות', o.length, C.purple], ['באיחור', o.filter(t => D.taskStatus(t) === 'באיחור').length, C.red], ['פער כ״א', ks.reduce((s, k) => s + D.wfGap(k), 0), C.orange]);
    S.push(budTab(ym)); S.push(trTab(FIN.transfers({ ent: kid, range: mR(ym) }).reverse())); S.push(taskTab(ts.filter(t => t.due && ymOf(t.due) === ym))); S.push(wfTab());
  } else if (type === 'כוח אדם') { title = 'דוח כוח אדם'; period = dmy(T); K.push(['תקן', ks.reduce((s, k) => s + D.wfTot(k, 'std'), 0), C.blue], ['מצבה', ks.reduce((s, k) => s + D.wfTot(k, 'act'), 0), C.purple], ['פער', ks.reduce((s, k) => s + D.wfGap(k), 0), C.orange]); S.push(wfTab()); }
  else if (type === 'משימות') { title = 'דוח משימות'; period = dmy(T); const o = ts.filter(D.openTask); K.push(['פתוחות', o.length, C.purple], ['באיחור', o.filter(t => D.taskStatus(t) === 'באיחור').length, C.red], ['טופלו', ts.filter(t => t.status === 'טופלה').length, C.green]); S.push(taskTab(ts)); }
  else if (type === 'ציוד') { title = 'דוח ציוד ותקלות'; period = dmy(T); K.push(['פתוחות', eqs.filter(q => q.status !== 'הושלמה' && q.status !== 'בוטלה').length, C.purple]); S.push(eqTab(eqs)); }
  else if (type === 'שביעות רצון') { title = 'דוח שביעות רצון'; period = monthName(ym); const fr = fieldReportData(kid, ym); K.push(...fr.kpis); S.push(...fr.sections); }
  else { title = 'דוח מטבח'; period = monthName(ym); S.push(budTab(ym), wfTab(), taskTab(ts.filter(D.openTask)), conTab(), eqTab(eqs.filter(q => q.status !== 'הושלמה'))); }
  return { title, scope, period, kpis: K, sections: S, made: nowStamp() };
}
function reportHTML(r, standalone) {
  const body = `<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px"><div><h3 style="font-size:20px">${esc(r.title)} – FOOD COMMAND</h3><div style="font-size:13px;font-weight:700;color:#4A5578">${esc(r.scope)} · ${esc(r.period)}</div></div><span style="font-size:11px;font-weight:800;color:#4A5578">הופק ${esc(r.made)}</span></div>
  ${r.kpis.length ? `<div style="display:grid;grid-template-columns:repeat(${Math.min(r.kpis.length, 4)},minmax(0,1fr));gap:6px">${r.kpis.map(([l, v, c]) => `<div class="k" style="background:${c};color:${fgOn(c)};border-radius:12px;padding:8px 10px"><span style="font-size:11px;font-weight:800">${esc(l)}</span><b style="display:block;font-size:20px">${esc(v)}</b></div>`).join('')}</div>` : ''}
  ${r.sections.map(s => `<div><h3>${esc(s.h)}</h3>${s.rows.length ? `<div style="overflow-x:auto"><table><thead><tr>${s.head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${s.rows.map(row => `<tr>${row.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '<div style="font-size:13px;color:#4A5578">אין נתונים</div>'}</div>`).join('')}
  <div style="font-size:11px;color:#4A5578">נתוני דמה בלבד – לא להזין מידע מסווג.</div>`;
  if (!standalone) return `<div class="doc">${body}</div>`;
  return `<!DOCTYPE html><html lang="he" dir="rtl"><head><meta charset="utf-8"><title>${esc(r.title)}</title><style>body{font-family:Arial,sans-serif;color:#0E1A36;margin:24px}table{width:100%;border-collapse:collapse;font-size:13px;margin-bottom:8px}th,td{text-align:right;padding:6px;border-bottom:1px solid #ccc}h3{margin:14px 0 6px}@media print{body{margin:0}}</style></head><body>${body}<script>window.onload=()=>window.print()<\/script></body></html>`;
}
function viewReports() {
  const T = today(); ui.reportDay = ui.reportDay || T; ui.reportYm = ui.reportYm || ymOf(T);
  const t = ui.reportType, isFin = FIN_RTYPES.includes(t), needMonth = ['חודשי', 'מטבח', 'שביעות רצון'].includes(t), needDay = ['יומי', 'שבועי'].includes(t);
  const hist = (Store.meta('reports', { items: [] }).items || []).slice(0, 8);
  return `${topbar('דוחות', { back: true })}
  <button class="tile" data-a="dailyReport" style="width:100%;background:var(--purple)"><span class="l">פעולה מהירה</span><span style="font-size:20px;font-weight:900">דוח יומי בלחיצה אחת</span><span class="s">משימות דחופות, העברות, אירועים וכוח אדם</span></button>
  <div class="h2">סוג דוח</div>
  <div class="hs">${RTYPES.map(x => `<button class="chip ${t === x ? 'on' : ''}" data-a="rType" data-v="${x}">${x}</button>`).join('')}</div>
  ${isFin ? `<div class="grid2" style="margin-top:12px"><label class="f" style="grid-column:1/-1">היקף<select data-change="rScope">${t === 'תיקייה' ? '' : '<option value="">כלל המערך</option>'}${entOpts(ui.reportScope)}</select></label></div><div style="margin-top:10px">${periodBar()}</div>` : `<div class="grid2" style="margin-top:12px">
    <label class="f">היקף<select data-change="rScope"><option value="">כל המטבחים</option>${D.kitchens().map(k => `<option value="${esc(k.id)}" ${ui.reportScope === k.id ? 'selected' : ''}>${esc(k.name)}</option>`).join('')}</select></label>
    ${needMonth ? `<label class="f">חודש<input type="month" data-change="rYm" value="${ui.reportYm}"></label>` : needDay ? `<label class="f">${t === 'שבועי' ? 'עד תאריך' : 'תאריך'}<input type="date" data-change="rDay" value="${ui.reportDay}"></label>` : '<span></span>'}
  </div>`}
  <button class="big green" style="margin-top:12px" data-a="makeReport">הפקת דוח</button>
  ${ui.report ? `<div class="h2">תצוגה</div>${reportHTML(ui.report)}<div class="grid3" style="margin-top:10px"><button class="big" data-a="rx" data-v="xlsx">Excel</button><button class="big ghost" data-a="rx" data-v="csv">CSV</button><button class="big ghost" data-a="rx" data-v="html">הדפסה / PDF</button></div><p class="sub">קובץ ההדפסה נפתח במכשיר ומשם אפשר לשמור כ-PDF.</p>` : ''}
  ${hist.length ? `<div class="h2">דוחות אחרונים</div><div class="card stack" style="gap:6px">${hist.map(h => `<div style="display:flex;justify-content:space-between;font-size:13px"><span>${esc(h.title)} · ${esc(h.scope)} · ${esc(h.period)}</span><span class="sub">${esc(h.t)}</span></div>`).join('')}</div>` : ''}`;
}

/* ---------- SETTINGS / AUTOMATIONS ---------- */
const RULES = [['taskLate','משימה באיחור'],['taskSoon','תג״ב מתקרב (לפי תזכורת המשימה)'],['taskStale','משימה שלא עודכנה'],['contract','חוזה הסעדה לקראת סיום'],['workforce','פער כוח אדם'],['birthday','יום הולדת מנהל מטבח'],['equip','תקלות ציוד פתוחות'],['field','סקר שביעות רצון: משוב חדש, דירוג נמוך, ממוצע מטבח נמוך'],['missing','נתונים חסרים במטבח']];
function viewSettings() {
  const S = Store.settings(), num = (k, l, v) => `<label class="f">${l}<input type="number" inputmode="numeric" data-change="set" data-k="${k}" value="${esc(v)}"></label>`;
  return `${topbar('אוטומציות והגדרות', { back: true })}
  <div class="h2" style="margin-top:0">כללי אוטומציה</div>
  <div class="card">${RULES.map(([k, l]) => `<label class="check"><input type="checkbox" data-change="rule" data-k="${k}" ${S.rules[k] ? 'checked' : ''}>${l}</label>`).join('')}</div>
  <div class="h2">ספים</div>
  <div class="card grid2">${num('wfOrange', 'פער כ״א – כתום מ', S.wfOrange)}${num('wfRed', 'פער כ״א – אדום מ', S.wfRed)}${num('staleDays', 'משימה לא עודכנה (ימים)', S.staleDays)}${num('svLow', 'שביעות רצון נמוכה מתחת ל', S.svLow || 3.5)}${num('birthdayDays', 'יום הולדת – ימים מראש', S.birthdayDays)}${num('contractDays', 'חוזים – ימים לפני סיום', S.contractDays.join(','))}</div>
  <p class="sub">ספים עם כמה ערכים – מופרדים בפסיק (למשל 90,60,30,0).</p>
  ${finSettings()}
  <div class="h2">סקר שביעות רצון</div>
  <button class="big ghost" data-a="go" data-v="svsetup" style="width:100%">חיבור הסקר – גיליון Google, כתובות, ייבוא ידני</button>
  <div class="h2">סוגי משימות</div>
  <label class="f">מופרדים בפסיק<input data-change="set" data-k="taskTypes" value="${esc(S.taskTypes.join(', '))}"></label>
  <div class="h2">גיבוי ונתונים</div>
  <div class="stack"><button class="big" data-a="backup">ייצוא גיבוי (JSON)</button>
  <label class="big ghost" style="display:flex;align-items:center;justify-content:center;cursor:pointer">ייבוא מגיבוי<input type="file" accept=".json,application/json" data-change="restore" style="display:none"></label>
  <button class="big ghost" data-a="seed">טעינת נתוני דמה (מחליף נתוני דמה קיימים)</button>
  <button class="big red" data-a="wipe">מחיקת כל הנתונים</button></div>
  <div class="h2">אבטחת מידע</div>
  <div class="card sub" style="font-size:13px">בשלב הפיתוח והבדיקות יש להשתמש בנתוני דמה בלבד. אין להזין מידע מסווג או מבצעי בסביבה זו. לפני שימוש במידע אמיתי יש לקבל אישור מגורמי אבטחת המידע. המערכת לא מבקשת ולא שומרת סיסמת Apple ID או פרטי iCloud. ${Store.mode === 'db' ? 'הנתונים נשמרים בחשבון שלך ונראים רק לך.' : 'הנתונים נשמרים מקומית בדפדפן זה.'}</div>`;
}
const VIEWS = { field: viewField, home: viewHome, kitchens: viewKitchens, kitchen: viewKitchen, tasks: viewTasks, budget: viewFin, folder: viewFolder, basketPage: viewBasketPage, sourcePage: viewSourcePage, more: viewMore, alerts: viewAlerts, workforce: viewWorkforce, contracts: viewContracts, equipment: viewEquipment, calendar: viewCalendar, reports: viewReports, settings: viewSettings, svsetup: viewSvSetup };

/* ---------- sheets (bottom dialogs) ---------- */
const SH = { save: null, del: null, armed: false };
const fld = (label, html, wide) => `<label class="f"${wide ? ' style="grid-column:1/-1"' : ''}>${label}${html}</label>`;
const inp = (id, v, type = 'text', extra = '') => `<input id="${id}" type="${type}" value="${esc(v ?? '')}" ${extra}>`;
const sel = (id, opts, v) => `<select id="${id}">${opts.map(([val, l]) => `<option value="${esc(val)}" ${String(v ?? '') === String(val) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
const kOpts = (none) => (none ? [['', none]] : []).concat(D.kitchens().map(k => [k.id, k.name]));
const optsHtml = (g, map, cur, cols = 4) => `<div class="opts" data-g="${g}" style="grid-template-columns:repeat(${cols},minmax(0,1fr))">${Object.keys(map).map(v => `<button type="button" data-a="opt" data-v="${esc(v)}" class="${v === cur ? 'on' : ''}" style="--c:${map[v]};--fc:${fgOn(map[v])}">${esc(v)}</button>`).join('')}</div>`;
const optVal = g => { const b = document.querySelector(`#sheet .opts[data-g="${g}"] button.on`); return b ? b.dataset.v : ''; };
const val = id => { const e = document.getElementById(id); return e ? e.value.trim() : ''; };
function openSheet(title, html, o = {}) {
  SH.save = o.save || null; SH.del = o.del || null; SH.armed = false;
  $('#sheet').innerHTML = `<div class="box" role="dialog" aria-modal="true" aria-label="${esc(title)}"><span class="grab"></span><div class="hd"><h2>${esc(title)}</h2><button class="x" data-a="closeSheet">סגירה</button></div>${html}
  ${SH.save ? `<button class="big green" data-a="sheetSave">${esc(o.saveLabel || 'שמירה')}</button>` : ''}${SH.del ? `<button class="big ghost" data-a="sheetDel" style="color:#FF6B7D">${esc(o.delLabel || 'מחיקה')}</button>` : ''}</div>`;
  $('#sheet').classList.add('open'); document.body.style.overflow = 'hidden';
  const f = $('#sheet input:not([type=checkbox]),#sheet select'); if (f && !o.noFocus && !matchMedia('(pointer:coarse)').matches) f.focus();
}
function closeSheet() { $('#sheet').classList.remove('open'); $('#sheet').innerHTML = ''; document.body.style.overflow = ''; SH.save = SH.del = null; }
const bad = (msg) => { toast(msg, 'err'); return false; };

function taskSheet(id, pre = {}) {
  const t = id ? Store.get('task', id) : null; if (id && !t) return toast('המשימה לא נמצאה', 'err');
  const x = t || { id: uid(), title: '', kid: pre.kid || '', type: 'תפעולי', owner: '', due: addDays(today(), 7), rem: 1, pri: 'בינונית', status: 'חדשה', notes: '', hist: [] };
  const S = Store.settings(), ST = Object.fromEntries(Object.entries(TASK_ST).filter(([k]) => k !== 'באיחור'));
  const late = t && D.taskStatus(t) === 'באיחור';
  openSheet(t ? 'עריכת משימה' : 'משימה חדשה', `
    ${late ? `<div class="pill" style="background:${C.red};color:#fff;align-self:flex-start;font-size:13px">באיחור ${-daysTo(t.due)} ימים</div>` : ''}
    ${fld('כותרת', inp('f-title', x.title, 'text', 'maxlength="140" placeholder="מה צריך לבצע?"'))}
    <div class="grid2">${fld('מטבח', sel('f-kid', kOpts('כללית (לא משויכת)'), x.kid))}${fld('סוג (הקלדה חופשית)', inp('f-type', x.type, 'text', 'maxlength="40" list="f-types" placeholder="למשל: תפעולי" autocomplete="off"') + `<datalist id="f-types">${S.taskTypes.map(v => `<option value="${esc(v)}"></option>`).join('')}</datalist>`)}
    ${fld('אחראי', inp('f-owner', x.owner, 'text', 'maxlength="60"'))}${fld('תזכורת (ימים לפני)', inp('f-rem', x.rem, 'number', 'min="0" max="60" inputmode="numeric"'))}</div>
    ${fld('תג״ב – תאריך גמר ביצוע', inp('f-due', x.due, 'date'))}
    <div class="hs" style="margin:0">${[['היום', 0], ['מחר', 1], ['עוד 3 ימים', 3], ['שבוע', 7], ['שבועיים', 14], ['חודש', 30]].map(([l, n]) => `<button type="button" class="chip" data-a="dueQuick" data-v="${n}">${l}</button>`).join('')}</div>
    <div class="f">עדיפות${optsHtml('pri', PRI, x.pri)}</div>
    <div class="f">סטטוס${optsHtml('status', ST, x.status, 3)}</div>
    ${fld('הערות', `<textarea id="f-notes" maxlength="2000">${esc(x.notes)}</textarea>`)}
    ${t ? `<div class="f">היסטוריה<div class="card stack" style="gap:4px;background:var(--bg)">${(t.hist || []).slice().reverse().map(h => `<div style="font-size:13px;color:#fff;font-weight:600"><span class="sub">${esc(h.t)}</span> · ${esc(h.text)}</div>`).join('') || '<span class="sub">אין</span>'}</div></div><div class="sub">עודכן לאחרונה: ${dmy(t.updated)}</div>` : ''}`,
    { save: async () => {
        const n = Object.assign({}, x, { title: val('f-title'), kid: val('f-kid'), type: val('f-type'), owner: val('f-owner'), due: val('f-due'), rem: Math.max(0, +val('f-rem') || 0), pri: optVal('pri') || x.pri, status: optVal('status') || x.status, notes: val('f-notes') });
        if (!n.title) return bad('חובה להזין כותרת');
        const h = (x.hist || []).slice(), s = nowStamp();
        if (!t) h.push({ t: s, text: 'נוצרה' });
        else { if (t.status !== n.status) h.push({ t: s, text: 'סטטוס: ' + t.status + ' ← ' + n.status }); if (t.due !== n.due) h.push({ t: s, text: 'תג״ב: ' + dmy(t.due) + ' ← ' + dmy(n.due) }); if (t.pri !== n.pri) h.push({ t: s, text: 'עדיפות: ' + n.pri }); if (h.length === (t.hist || []).length) h.push({ t: s, text: 'עודכנה' }); }
        n.hist = h.slice(-40); n.updated = today(); n.created = n.created || today();
        if (n.type && !S.taskTypes.includes(n.type)) { const St = JSON.parse(JSON.stringify(Store.settings())); St.taskTypes = St.taskTypes.concat(n.type).slice(-30); await Store.put('meta', Object.assign(St, { id: 'settings' })); }
        await Store.put('task', n); Store.log((t ? 'משימה עודכנה: ' : 'משימה חדשה: ') + n.title + (n.kid ? ' · ' + D.kname(n.kid) : '')); toast('המשימה נשמרה'); return true; },
      del: t ? async () => { await Store.del('task', t.id); Store.log('משימה נמחקה: ' + t.title); toast('המשימה נמחקה'); return true; } : null });
}
function kitchenSheet(id) {
  const x = D.kitchen(id); if (!x) return;
  const CM = Object.fromEntries(KCOLORS.map(c => [c, c]));
  openSheet('עריכת ' + x.name, `<div class="sub">שם המטבח קבוע במערכת: <b style="color:#fff">${esc(x.name)}</b></div>
    <div class="grid2">${fld('סוג', sel('f-type', [['מטבח מבשל', 'מטבח מבשל'], ['מטבח מחלק', 'מטבח מחלק'], ['שלוחה', 'שלוחה']], x.type))}${fld('עובדי ספק', inp('f-staff', x.staff, 'number', 'min="0"'))}
    ${fld('סועדים בשגרה', inp('f-diners', x.diners, 'number', 'min="0"'))}${fld('סועדים בחירום', inp('f-emerg', x.emerg, 'number', 'min="0"'))}
    ${fld('מנהל מטבח', inp('f-manager', x.manager, 'text', 'maxlength="60"'))}${fld('טלפון', inp('f-phone', x.phone, 'tel', 'maxlength="20"'))}</div>
    ${fld('יום הולדת מנהל (יום וחודש)', inp('f-bday', x.managerBday ? '2000-' + x.managerBday : '', 'date'))}
    <div class="f">צבע<div class="opts" data-g="color" style="grid-template-columns:repeat(7,minmax(0,1fr))">${KCOLORS.map(c => `<button type="button" data-a="opt" data-v="${c}" class="${c === x.color ? 'on' : ''}" style="--c:${c};background:${c};min-height:40px;${c === x.color ? 'outline:3px solid #fff;outline-offset:2px' : ''}" aria-label="צבע"></button>`).join('')}</div></div>
    ${fld('הערות', `<textarea id="f-notes">${esc(x.notes)}</textarea>`)}`,
    { save: async () => {
        const n = Object.assign({}, Store.get('kitchen', id) || {}, { id, type: val('f-type'), staff: +val('f-staff') || 0, diners: +val('f-diners') || 0, emerg: +val('f-emerg') || 0, manager: val('f-manager'), phone: val('f-phone'), managerBday: val('f-bday') ? val('f-bday').slice(5) : '', color: optVal('color') || x.color, notes: val('f-notes') });
        delete n.name; await Store.put('kitchen', n); Store.log('פרטי מטבח עודכנו: ' + x.name); toast('המטבח נשמר'); return true; } });
}
function equipSheet(id, pre = {}) {
  const q = id ? Store.get('equip', id) : null, T = today();
  const x = q || { id: uid(), kid: pre.kid || (D.kitchens()[0] || {}).id || '', kind: '', desc: '', opened: T, owner: '', due: addDays(T, 7), pri: 'בינונית', status: 'חדשה', cost: '', notes: '' };
  openSheet(q ? 'עריכת תקלה / בקשה' : 'תקלה / בקשה חדשה', `<div class="grid2">${fld('מטבח', sel('f-kid', kOpts(), x.kid))}${fld('סוג ציוד', inp('f-kind', x.kind, 'text', 'maxlength="40" placeholder="קירור, תנור…"'))}</div>
    ${fld('תיאור', inp('f-desc', x.desc, 'text', 'maxlength="160"'))}
    <div class="grid2">${fld('אחראי', inp('f-owner', x.owner, 'text', 'maxlength="60"'))}${fld('עלות משוערת ₪', inp('f-cost', x.cost, 'number', 'min="0"'))}${fld('נפתח', inp('f-opened', x.opened, 'date'))}${fld('יעד טיפול', inp('f-due', x.due, 'date'))}</div>
    <div class="f">עדיפות${optsHtml('pri', PRI, x.pri)}</div><div class="f">סטטוס${optsHtml('status', EQ_ST, x.status, 3)}</div>
    ${fld('הערות', `<textarea id="f-notes">${esc(x.notes)}</textarea>`)}`,
    { save: async () => {
        const n = Object.assign({}, x, { kid: val('f-kid'), kind: val('f-kind'), desc: val('f-desc'), owner: val('f-owner'), cost: +val('f-cost') || 0, opened: val('f-opened'), due: val('f-due'), pri: optVal('pri') || x.pri, status: optVal('status') || x.status, notes: val('f-notes') });
        if (!n.kid) return bad('יש לבחור מטבח'); if (!n.kind && !n.desc) return bad('יש להזין סוג או תיאור');
        n.kind = n.kind || 'ציוד'; await Store.put('equip', n); Store.log('ציוד: ' + n.kind + ' · ' + D.kname(n.kid) + ' · ' + n.status); toast('נשמר'); return true; },
      del: q ? async () => { await Store.del('equip', q.id); toast('נמחק'); return true; } : null });
}
function eventSheet(id, pre = {}) {
  const e = id ? Store.get('event', id) : null;
  const x = e || { id: uid(), title: '', date: pre.date || today(), time: '09:00', kind: 'ישיבה', rem: 1, kid: '' };
  openSheet(e ? 'עריכת אירוע' : 'אירוע חדש', `${fld('כותרת', inp('f-title', x.title, 'text', 'maxlength="100"'))}
    <div class="grid2">${fld('תאריך', inp('f-date', x.date, 'date'))}${fld('שעה', inp('f-time', x.time, 'time'))}
    ${fld('סוג', sel('f-kind', ['ישיבה', 'ביקור שטח', 'ביקורת', 'הדרכה', 'אחר'].map(v => [v, v]), x.kind))}${fld('תזכורת (ימים לפני)', inp('f-rem', x.rem, 'number', 'min="0" max="30"'))}</div>
    ${fld('מטבח', sel('f-kid', kOpts('ללא'), x.kid))}`,
    { save: async () => {
        const n = Object.assign({}, x, { title: val('f-title'), date: val('f-date'), time: val('f-time'), kind: val('f-kind'), rem: Math.max(0, +val('f-rem') || 0), kid: val('f-kid') });
        if (!n.title) return bad('חובה להזין כותרת'); if (!n.date) return bad('יש לבחור תאריך');
        await Store.put('event', n); Store.log('אירוע: ' + n.title + ' · ' + dmy(n.date)); ui.calDay = n.date; ui.calYm = ymOf(n.date); toast('האירוע נשמר'); return true; },
      del: e ? async () => { await Store.del('event', e.id); toast('האירוע נמחק'); return true; } : null });
}

/* ---------- files ---------- */
async function download(filename, data) {
  let dl = null; try { dl = window.claude && window.claude.use ? await window.claude.use('downloads') : null; } catch (e) { dl = null; }
  if (!dl) { toast('הורדת קבצים לא זמינה בתצוגה הזו', 'err'); return false; }
  try { await dl.save({ filename, data }); toast('הקובץ נשמר: ' + filename); return true; }
  catch (e) { const c = e && e.code; toast(c === 'declined' ? 'ההורדה בוטלה' : c === 'rate_limited' ? 'יש כבר חלון הורדה פתוח – נסו שוב בעוד רגע' : c === 'host_unavailable' ? 'האפליקציה הזו לא שומרת קבצים – פתחו בדפדפן' : 'ההורדה לא זמינה כאן', c === 'declined' ? 'warn' : 'err'); return false; }
}
let XLSXp = null;
function loadXLSX() {
  if (window.XLSX) return Promise.resolve(window.XLSX);
  return XLSXp = XLSXp || new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'; s.onload = () => res(window.XLSX); s.onerror = () => { XLSXp = null; rej(new Error('load')); }; document.head.appendChild(s); });
}
const fname = r => ('FOOD-COMMAND-' + r.title.replace(/^דוח /, '') + '-' + r.period).replace(/[\/\\:*?"<>|]/g, '-').replace(/\s+/g, '-');
async function exportReport(kind) {
  const r = ui.report; if (!r) return;
  if (kind === 'html') return download(fname(r) + '.html', reportHTML(r, true));
  const rows = [[r.title, r.scope, r.period]].concat(r.kpis.map(([l, v]) => [l, String(v)]));
  r.sections.forEach(s => { rows.push([], [s.h], s.head); s.rows.forEach(x => rows.push(x.map(String))); });
  if (kind === 'csv') return download(fname(r) + '.csv', '\uFEFF' + rows.map(x => x.map(c => /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c).join(',')).join('\r\n'));
  toast('מכין קובץ Excel…', 'warn');
  try {
    const X = await loadXLSX(), wb = X.utils.book_new(); wb.Workbook = { Views: [{ RTL: true }] };
    const sum = X.utils.aoa_to_sheet([[r.title, r.scope, r.period], [], ...r.kpis.map(([l, v]) => [l, v])]); X.utils.book_append_sheet(wb, sum, 'סיכום');
    r.sections.forEach((s, i) => { const ws = X.utils.aoa_to_sheet([s.head, ...s.rows]); ws['!cols'] = s.head.map(() => ({ wch: 18 })); X.utils.book_append_sheet(wb, ws, (s.h.replace(/[\\\/?*\[\]:]/g, ' ').slice(0, 28) || 'גיליון') + (i ? '' : '')); });
    const out = X.write(wb, { bookType: 'xlsx', type: 'array' });
    return download(fname(r) + '.xlsx', new Uint8Array(out));
  } catch (e) { toast('לא ניתן לטעון את רכיב ה-Excel כרגע. נסו שוב.', 'err'); }
}
async function runSeed() {
  const list = seedData().concat(finSeed()); toast('טוען נתוני דמה…', 'warn');
  if (Store.mode === 'db') { for (let i = 0; i < list.length; i += 10) await Promise.all(list.slice(i, i + 10).map(([t, o]) => Store.put(t, o))); }
  else list.forEach(([t, o]) => Store.put(t, o));
  if (!Store.list('survey').some(r => r.demo)) await frDemo();
  await Store.log('נטענו נתוני דמה'); toast('נתוני הדמה נטענו'); tab('home');
}
async function wipeAll() {
  const keys = Object.keys(Store.items);
  for (const k of keys) { const i = k.indexOf('~'); await Store.del(k.slice(0, i), k.slice(i + 1)); }
  toast('כל הנתונים נמחקו'); tab('home');
}

/* ---------- events ---------- */
const QUICK = { newTask: b => taskSheet(null, { kid: b.dataset.kid }), newEvent: b => eventSheet(null, { date: b.dataset.date }),
  newContract: b => contractSheet(null, { kid: b.dataset.kid }), goSurvey: () => tab('field'), startEmpty: () => Store.put('meta', { id: 'started', at: today() }), newEquip: b => equipSheet(null, { kid: b.dataset.kid }),
  dailyReport: () => { ui.reportType = 'יומי'; ui.reportDay = today(); ui.reportScope = ''; makeReport(); if (V.view !== 'reports') go('reports'); else render(); } };
function makeReport() {
  ui.report = buildReport(); const h = Store.meta('reports', { id: 'reports', items: [] });
  Store.put('meta', { id: 'reports', items: [{ t: nowStamp(), title: ui.report.title, scope: ui.report.scope, period: ui.report.period }].concat(h.items || []).slice(0, 20) });
}
document.addEventListener('click', async ev => {
  const b = ev.target.closest('[data-a]'); if (!b) { if (ev.target.id === 'sheet') closeSheet(); return; }
  const a = b.dataset.a, id = b.dataset.id, v = b.dataset.v;
  if (QUICK[a]) return QUICK[a](b);
  if (FIELD_ACTIONS[a]) return FIELD_ACTIONS[a](b, ev);
  if (FIN_ACTIONS[a]) return FIN_ACTIONS[a](b, ev);
  switch (a) {
    case 'tab': return tab(v);
    case 'go': return go(v);
    case 'back': return back();
    case 'target': return goTarget(JSON.parse(b.dataset.t));
    case 'kitchen': return go('kitchen', id, 'wf');
    case 'kitchenTab': return go('kitchen', id, v);
    case 'kitchenSwap': V.param = id; return render();
    case 'ktab': V.sub = v; return render();
    case 'task': return taskSheet(id);
    case 'contract': return contractSheet(id);
    case 'equip': return equipSheet(id);
    case 'editKitchen': return kitchenSheet(id);
    case 'taskFilter': ui.taskFilter = b.dataset.f; if (V.view !== 'tasks') return tab('tasks'); return render();
    case 'taskView': ui.taskView = v; return render();
    case 'alertTab': ui.alertTab = v; return render();
    case 'eqFilter': ui.eqFilter = v; return render();
    case 'alert': { await setAlertStatus([b.dataset.k], alertStatus(b.dataset.k) === 'handled' ? 'handled' : 'read'); const al = computeAlerts().find(x => x.key === b.dataset.k); return al && goTarget(al.go); }
    case 'alertDone': await setAlertStatus([b.dataset.k], 'handled'); return toast('סומן כטופל');
    case 'alertUndo': return setAlertStatus([b.dataset.k], 'new');
    case 'readAll': return setAlertStatus(computeAlerts().filter(x => alertStatus(x.key) === 'new').map(x => x.key), 'read');
    case 'calDay': ui.calDay = v; return render();
    case 'calMove': ui.calYm = addMonths(ui.calYm, +v); ui.calDay = ui.calYm + '-01'; return render();
    case 'calToday': ui.calYm = ymOf(today()); ui.calDay = today(); return render();
    case 'exportICS': return download('FOOD-COMMAND.ics', buildICS(calendarItems()));
    case 'rType': ui.rType = v; ui.reportType = v; ui.report = null; return render();
    case 'makeReport': makeReport(); render(); return toast('הדוח הופק');
    case 'rx': return exportReport(v);
    case 'backup': return download('FOOD-COMMAND-גיבוי-' + today() + '.json', JSON.stringify({ app: 'food-command', v: 1, made: new Date().toISOString(), items: Store.items }, null, 1));
    case 'seed': return runSeed();
    case 'wipe': return openSheet('מחיקת כל הנתונים', '<p style="margin:0;font-weight:600">כל המטבחים, המשימות, ההעברות התקציביות, המרכזים והיחידות, החוזים, האירועים וההגדרות יימחקו. מומלץ לייצא גיבוי קודם.</p>', { del: async () => { await wipeAll(); return true; }, delLabel: 'מחיקת הכל' });
    case 'closeSheet': return closeSheet();
    case 'opt': { const g = b.closest('.opts'); g.querySelectorAll('button').forEach(x => { x.classList.toggle('on', x === b); if (g.dataset.g === 'color') x.style.outline = x === b ? '3px solid #fff' : ''; }); return; }
    case 'dueQuick': $('#f-due').value = addDays(today(), +v); return;
    case 'sheetSave': { if (!SH.save) return; b.disabled = true; const ok = await SH.save(); b.disabled = false; if (ok) closeSheet(); return; }
    case 'sheetDel': { if (!SH.del) return; if (!SH.armed) { SH.armed = true; b.textContent = 'לחצו שוב לאישור המחיקה'; b.classList.remove('ghost'); b.classList.add('red'); b.style.color = '#fff'; return; } b.disabled = true; const ok = await SH.del(); if (ok) { closeSheet(); render(); } return; }
  }
});
document.addEventListener('change', async ev => {
  const e = ev.target, w = e.dataset.wf, c = e.dataset.change;
  if (e.dataset.fd) { fieldInput(e); return; }
  if (w) {
    const k = D.kitchen(V.param); if (!k) return; const [key, f] = w.split(':'), wf = JSON.parse(JSON.stringify(k.wf || {}));
    wf[key] = wf[key] || { std: 0, act: 0 }; wf[key][f] = Math.max(0, Math.round(+e.value || 0));
    const base = Object.assign({}, Store.get('kitchen', k.id) || { id: k.id }, { wf }); delete base.name; await Store.put('kitchen', base); Store.log('כוח אדם עודכן · ' + k.name); return;
  }
  if (!c) return;
  if (FIELD_CHANGE[c]) return FIELD_CHANGE[c](e);
  if (FIN_CHANGE[c]) return FIN_CHANGE[c](e);
  const S = JSON.parse(JSON.stringify(Store.settings())); const saveS = async () => { await Store.put('meta', Object.assign(S, { id: 'settings' })); toast('ההגדרה נשמרה'); };
  if (c === 'taskKid') { ui.taskKid = e.value; render(); }
  else if (c === 'rScope') { ui.reportScope = e.value; ui.report = null; render(); }
  else if (c === 'rYm') { ui.reportYm = e.value || ui.reportYm; ui.report = null; render(); }
  else if (c === 'rDay') { ui.reportDay = e.value || ui.reportDay; ui.report = null; render(); }
  else if (c === 'rule') { S.rules[e.dataset.k] = e.checked; await saveS(); }
  else if (c === 'calSync') { S.calSync = Object.assign({ 'משימה': true, 'חוזה': true, 'יום הולדת': false, 'אירוע': true }, S.calSync || {}); S.calSync[e.dataset.k] = e.checked; await saveS(); }
  else if (c === 'set') {
    const k = e.dataset.k, raw = e.value;
    if (k === 'taskTypes') { const t = raw.split(',').map(s => s.trim()).filter(Boolean); if (!t.length) return toast('יש להזין לפחות סוג אחד', 'err'); S.taskTypes = t; }
    else if (k === 'contractDays') { const n = raw.split(',').map(s => +s.trim()).filter(x => Number.isFinite(x) && x >= 0); if (!n.length) return toast('ערך לא תקין', 'err'); S[k] = n; }
    else { const n = +raw; if (!Number.isFinite(n) || n < 0) return toast('ערך לא תקין', 'err'); S[k] = n; }
    await saveS();
  } else if (c === 'restore') {
    const f = e.files && e.files[0]; if (!f) return;
    try { const j = JSON.parse(await f.text()); if (!j || j.app !== 'food-command' || typeof j.items !== 'object') throw 0;
      const list = Object.entries(j.items).filter(([k, o]) => o && o._t && k.includes('~'));
      for (let i = 0; i < list.length; i += 10) await Promise.all(list.slice(i, i + 10).map(([k, o]) => Store.put(o._t, Object.assign({}, o, { id: k.slice(k.indexOf('~') + 1) }))));
      toast('שוחזרו ' + list.length + ' רשומות'); tab('home');
    } catch (x) { toast('הקובץ אינו גיבוי תקין של FOOD COMMAND', 'err'); }
    e.value = '';
  }
});
document.addEventListener('input', ev => { if (fieldInput(ev.target)) return; if (finInput(ev.target)) return; if (ev.target.dataset.input === 'search') { ui.search = ev.target.value; const r = $('#searchRes'); if (r) r.innerHTML = searchResults(); } });
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && $('#sheet').classList.contains('open')) closeSheet(); });

/* ---------- boot ---------- */
{
  let raf = 0; Store.on(() => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; const ae = document.activeElement; if (ae && ae.closest && ae.closest('#app') && /INPUT|SELECT|TEXTAREA/.test(ae.tagName)) { const id = ae.id; render(); if (id) { const n = document.getElementById(id); if (n) n.focus(); } } else render(); }); });
  let migrated = false; Store.on(() => { if (!migrated && Store.ready && !Store.note.includes('איטי')) { migrated = true; migrateKitchens(); } });
  render(); Store.init();
}
