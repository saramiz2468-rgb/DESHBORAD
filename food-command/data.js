/* FOOD COMMAND – data layer: helpers, store, seed (dummy data), automation engine */
'use strict';
const C = { blue:'#2F6BFF', purple:'#7C3AED', red:'#E5243B', orange:'#FF8A1F', green:'#19C37D', teal:'#22D3EE', yellow:'#F5C518', navy:'#0E1A36', gray:'#5A6A96', mute:'#8E9CC4' };
const DARK_TEXT = new Set([C.orange, C.green, C.teal, C.yellow, C.mute]);
const fgOn = c => DARK_TEXT.has(c) ? C.navy : '#fff';

/* ---------- helpers ---------- */
const pad = n => String(n).padStart(2, '0');
const isoOf = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const today = () => isoOf(new Date());
const parseISO = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
const addDays = (iso, n) => { const d = parseISO(iso); d.setDate(d.getDate() + n); return isoOf(d); };
const daysTo = iso => Math.round((parseISO(iso) - parseISO(today())) / 864e5);
const ymOf = iso => String(iso).slice(0, 7);
const addMonths = (ym, n) => { const [y, m] = ym.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };
const MONTHS = ['ינואר','פברואר','מרץ','אפריל','מאי','יוני','יולי','אוגוסט','ספטמבר','אוקטובר','נובמבר','דצמבר'];
const monthName = ym => { const [y, m] = ym.split('-').map(Number); return MONTHS[m - 1] + ' ' + y; };
const dm = iso => iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) : '—';
const dmy = iso => iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(2, 4) : '—';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
const money = n => '₪' + Math.round(Number(n) || 0).toLocaleString('he-IL');
const kmoney = n => { n = Number(n) || 0; const a = Math.abs(n), s = n < 0 ? '-' : ''; return s + '₪' + (a >= 1e6 ? (a / 1e6).toFixed(2) + 'M' : a >= 1000 ? Math.round(a / 1000) + 'K' : Math.round(a)); };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const nowStamp = () => { const d = new Date(); return dm(isoOf(d)) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };

const CATS = [['atal','זכויות מזון אט״ל'],['miluim','זכויות מזון מילואים'],['pikud','זכויות מזון פיקוד']];
const CAT_NAME = Object.fromEntries(CATS);
const PRI = { 'קריטית':C.red, 'גבוהה':C.orange, 'בינונית':C.blue, 'נמוכה':C.mute };
const TASK_ST = { 'חדשה':C.purple, 'בטיפול':C.blue, 'ממתינה':C.orange, 'באיחור':C.red, 'טופלה':C.green, 'מבוטלת':C.gray };
const EQ_ST = { 'חדשה':C.purple, 'בטיפול':C.blue, 'ממתינה':C.orange, 'הושלמה':C.green, 'בוטלה':C.gray };
const CON_ST = ['פעיל','ממתין לחידוש','הסתיים','בוטל'];
const WF = [['keva','קבע'],['hova','חובה'],['aatz','אע״צ']];
/* the five kitchens – single source of truth for names and ids across the system */
const KITCHENS = [['north','צפון','#2F6BFF'],['center','מרכז','#22D3EE'],['center_branch','שלוחת מרכז','#7C3AED'],['jerusalem','ירושלים','#FF8A1F'],['south','דרום','#E5243B']];
const KITCHEN_IDS = KITCHENS.map(k => k[0]);
const LEGACY_KID = { k1: 'north', k2: 'center', k3: 'center_branch', k4: 'jerusalem', k5: 'south' };
const KCOLORS = [C.blue, C.teal, C.purple, C.orange, C.red, C.green, C.yellow];

const DEFAULT_SETTINGS = {
  wfOrange: 2, wfRed: 5, budget: [80, 90, 100], avgPct: 15, staleDays: 14, birthdayDays: 7, contractDays: [90, 60, 30, 0],
  rules: { taskLate: true, taskSoon: true, taskStale: true, contract: true, budget: true, budgetAvg: true, workforce: true, birthday: true, equip: true, missing: true, field: true },
  taskTypes: ['תפעולי','ביקורת','כוח אדם','רכש','תשתיות','כללי']
};

/* ---------- store: claude db (private per user) with local fallback ---------- */
const Store = {
  mode: 'loading', items: {}, ready: false, empty: false, note: '', listeners: [], col: null,
  on(fn) { this.listeners.push(fn); },
  emit() { this.listeners.forEach(f => f()); },
  list(type) { return Object.values(this.items).filter(x => x._t === type); },
  get(type, id) { return this.items[type + '~' + id]; },
  meta(id, def) { const m = this.items['meta~' + id]; return m ? m : def; },
  settings() { const s = this.meta('settings', null); return s ? Object.assign({}, DEFAULT_SETTINGS, s, { rules: Object.assign({}, DEFAULT_SETTINGS.rules, s.rules || {}) }) : DEFAULT_SETTINGS; },
  async init() {
    let db = null, user = null, id = null;
    try {
      const use = window.claude && window.claude.use;
      if (use) {
        const t = new Promise(r => setTimeout(() => r(null), 12000));
        db = await Promise.race([window.claude.use('db'), t]);
        user = db ? await Promise.race([window.claude.use('user'), t]) : null;
        id = user ? await Promise.race([user.id(), t]) : null;
      }
    } catch (e) { db = null; }
    if (db && id) {
      this.mode = 'db';
      this.col = db.collection('data/users/' + id);
      const timer = setTimeout(() => { if (!this.ready) { this.ready = true; this.note = 'החיבור לשמירה איטי – הנתונים יתעדכנו כשהחיבור יחזור'; this.emit(); } }, 8000);
      this.col.onSnapshot(snap => {
        const items = {};
        snap.docs.forEach(d => { const v = d.data(); if (v) items[d.id] = Object.assign({}, v); });
        this.items = items;
        if (!snap.metadata.fromCache) { this.ready = true; this.note = ''; clearTimeout(timer); this.empty = snap.empty; }
        else if (!snap.empty) this.ready = true;
        this.emit();
      }, err => { clearTimeout(timer); this.note = 'לא ניתן להתחבר לשמירה כעת (' + err.code + ')'; this.ready = true; this.emit(); });
    } else {
      this.mode = 'local';
      try { this.items = JSON.parse(localStorage.getItem('food-command-v1') || '{}'); } catch (e) { this.items = {}; }
      this.ready = true; this.empty = Object.keys(this.items).length === 0;
      this.note = 'מצב מקומי: הנתונים נשמרים רק בדפדפן הזה';
      this.emit();
    }
  },
  saveLocal() { if (this.mode === 'local') { try { localStorage.setItem('food-command-v1', JSON.stringify(this.items)); } catch (e) {} } },
  async put(type, obj) {
    const key = type + '~' + obj.id, v = JSON.parse(JSON.stringify(Object.assign({}, obj, { _t: type })));
    this.items[key] = v; this.empty = false; this.saveLocal(); this.emit();
    if (this.mode === 'db') { try { await this.col.doc(key).set(v); } catch (e) { toast('השמירה נכשלה: ' + (e.code || 'שגיאה'), 'err'); } }
  },
  async del(type, id) {
    const key = type + '~' + id; delete this.items[key]; this.saveLocal(); this.emit();
    if (this.mode === 'db') { try { await this.col.doc(key).delete(); } catch (e) { toast('המחיקה נכשלה', 'err'); } }
  },
  async log(text) {
    const l = this.meta('log', { id: 'log', items: [] });
    const items = [{ t: nowStamp(), text }].concat(l.items || []).slice(0, 60);
    await this.put('meta', { id: 'log', items });
  }
};

/* ---------- dummy seed (only on explicit request) ---------- */
function seedData() {
  const T = today(), ym = ymOf(T), out = [];
  const K = [
    ['north','צפון',C.blue,'מטבח מבשל','[מנהל דמה א]','03-14',16,1200,1800,{keva:[8,5],hova:[10,9],aatz:[3,2]},{atal:130000,miluim:40000,pikud:40000}],
    ['center','מרכז',C.teal,'מטבח מבשל','[מנהל דמה ב]',T.slice(5,10)==='12-31'?'01-01':addDays(T,1).slice(5,10),18,1600,2300,{keva:[9,9],hova:[12,11],aatz:[4,4]},{atal:180000,miluim:60000,pikud:40000}],
    ['center_branch','שלוחת מרכז',C.purple,'מטבח מחלק','[מנהל דמה ג]','07-02',9,800,1200,{keva:[4,3],hova:[6,5],aatz:[2,1]},{atal:90000,miluim:30000,pikud:20000}],
    ['jerusalem','ירושלים',C.orange,'מטבח מבשל','[מנהל דמה ד]','10-22',10,900,1400,{keva:[10,5],hova:[8,5],aatz:[2,2]},{atal:100000,miluim:40000,pikud:20000}],
    ['south','דרום',C.red,'מטבח מבשל','','05-09',9,1100,1700,{keva:[6,4],hova:[8,3],aatz:[2,2]},{atal:80000,miluim:35000,pikud:15000}]
  ];
  K.forEach(([id,name,color,type,manager,bday,staff,diners,emerg,wf,budget]) => {
    const w = {}; Object.keys(wf).forEach(k => w[k] = { std: wf[k][0], act: wf[k][1] });
    out.push(['kitchen', { id, name, color, type, manager, managerBday: bday, phone: '', staff, diners, emerg, wf: w, budget, notes: '' }]);
  });
  const F = [[.94,.9,.96,.97,1.0],[.97,.92,.95,.99,1.03],[.95,.93,.97,1.01,1.06]];
  const dayOfMonth = Number(T.slice(8, 10));
  const cur = [.71,.58,.66,.88,1.04].map(x => x * Math.min(1.05, Math.max(.25, dayOfMonth / 20)));
  K.forEach((k, ki) => {
    const tot = Object.values(k[10]).reduce((s, v) => s + v, 0);
    [-3, -2, -1, 0].forEach((off, mi) => {
      const m = addMonths(ym, off), f = off === 0 ? cur[ki] : F[mi][ki], total = Math.round(tot * f);
      const parts = [['atal', .62, 6, 'חשבונית ספק חודשית'], ['miluim', .26, 14, 'השלמת מנות מילואים'], ['pikud', .12, 21, 'ארוחות אירוע פיקודי']];
      parts.forEach(([cat, share, day, desc], pi) => {
        const d = off === 0 ? Math.min(day, Math.max(1, dayOfMonth - 2 + pi)) : day;
        out.push(['expense', { id: 'e' + ki + mi + pi, kid: k[0], cat, date: m + '-' + pad(d), amount: Math.round(total * share), desc, ref: 'דמה-' + (1000 + ki * 40 + mi * 4 + pi), notes: '' }]);
      });
    });
  });
  const t = (id, title, kid, owner, type, pri, off, status, notes) => ['task', { id, title, kid, owner, type, pri, due: addDays(T, off), status, rem: 1, notes: notes || '', created: addDays(T, -10), updated: addDays(T, off < 0 ? -6 : -1), hist: [{ t: dm(addDays(T, -10)), text: 'נוצרה' }] }];
  out.push(t('t1','סקר כשירות מטבח','north','קצין תפעול','ביקורת','קריטית',-4,'בטיפול','לתאם עם מנהל המטבח'));
  out.push(t('t2','החלפת מקרר חדר קירור','south','אחזקה','תשתיות','קריטית',0,'בטיפול'));
  out.push(t('t3','אישור תפריט חירום','jerusalem','דיאטנית','תפעולי','גבוהה',1,'חדשה'));
  out.push(t('t4','ביקורת תברואה רבעונית','center','קצין תברואה','ביקורת','גבוהה',2,'ממתינה'));
  out.push(t('t5','חידוש חוזה מזון פלוס','north','רכש','רכש','גבוהה',4,'ממתינה','חוזה מסתיים בקרוב'));
  out.push(t('t6','עדכון מצבת אע״צ','center_branch','שלישות','כוח אדם','בינונית',8,'בטיפול'));
  out.push(t('t7','סיכום שנתי למפקד','','סהר','כללי','בינונית',10,'חדשה'));
  out.push(t('t8','הדרכת בטיחות מזון','south','מנהל מטבח','תפעולי','נמוכה',-10,'טופלה'));
  const c = (id, kid, company, startOff, endOff, cost, status) => ['contract', { id, kid, company, num: '', start: addDays(T, startOff), end: addDays(T, endOff), cost, status, notes: '' }];
  out.push(c('c1','north','מזון פלוס בע״מ',-1066,29,1400000,'ממתין לחידוש'));
  out.push(c('c2','center','קולינר שירותי הסעדה',-1049,46,2100000,'פעיל'));
  out.push(c('c3','south','טעם השדה',-669,61,900000,'פעיל'));
  out.push(c('c4','center_branch','שף-ליין',-1007,87,1200000,'פעיל'));
  out.push(c('c5','jerusalem','מזון פלוס בע״מ',-445,284,1300000,'פעיל'));
  out.push(['equip', { id: 'q1', kid: 'south', kind: 'קירור', desc: 'מקרר חדר קירור לא מגיע לטמפרטורה', opened: addDays(T, -4), owner: 'אחזקה', due: addDays(T, -1), pri: 'קריטית', status: 'בטיפול', cost: 18000, notes: '' }]);
  out.push(['equip', { id: 'q2', kid: 'north', kind: 'מדיח כלים', desc: 'בקשה למדיח כלים תעשייתי חדש', opened: addDays(T, -12), owner: 'רכש', due: addDays(T, 20), pri: 'בינונית', status: 'ממתינה', cost: 38000, notes: '' }]);
  out.push(['equip', { id: 'q3', kid: 'center', kind: 'תנור', desc: 'החלפת אטם בתנור קומבי', opened: addDays(T, -20), owner: 'אחזקה', due: addDays(T, -14), pri: 'נמוכה', status: 'הושלמה', cost: 900, notes: '' }]);
  out.push(['event', { id: 'v1', title: 'ביקור שטח – מרכז', date: addDays(T, 1), time: '09:30', kind: 'ביקור שטח', rem: 1, kid: 'center' }]);
  out.push(['event', { id: 'v2', title: 'ישיבת ספקים רבעונית', date: addDays(T, 2), time: '11:00', kind: 'ישיבה', rem: 1, kid: '' }]);
  out.push(['event', { id: 'v3', title: 'ביקורת במטבח ירושלים', date: addDays(T, 9), time: '10:00', kind: 'ביקורת', rem: 1, kid: 'jerusalem' }]);
  out.push(['meta', Object.assign({ id: 'settings' }, JSON.parse(JSON.stringify(DEFAULT_SETTINGS)))]);
  return out;
}

/* ---------- derived data ---------- */
const D = {
  kitchens() { return KITCHENS.map(([id, name, color]) => Object.assign({ type: 'מטבח מבשל', manager: '', managerBday: '', phone: '', staff: 0, diners: 0, emerg: 0, notes: '', wf: {}, budget: {} }, Store.get('kitchen', id) || {}, { id, name, color: (Store.get('kitchen', id) || {}).color || color })); },
  kitchen(id) { return this.kitchens().find(k => k.id === id) || null; },
  kname(kid) { const k = KITCHENS.find(x => x[0] === kid); return k ? k[1] : (kid ? 'לא ידוע' : 'כללית'); },
  kcolor(kid) { const k = kid && D.kitchen(kid); return k ? k.color : C.mute; },
  taskStatus(t) { return (t.status !== 'טופלה' && t.status !== 'מבוטלת' && t.due && daysTo(t.due) < 0) ? 'באיחור' : t.status; },
  openTask(t) { return t.status !== 'טופלה' && t.status !== 'מבוטלת'; },
  tasks() { return Store.list('task').sort((a, b) => (a.due || '9').localeCompare(b.due || '9')); },
  alloc(kid, ym) {
    const o = Store.get('budget', kid + '_' + ym); const k = Store.get('kitchen', kid);
    const b = o ? o : (k && k.budget) || {}; return { atal: +b.atal || 0, miluim: +b.miluim || 0, pikud: +b.pikud || 0, custom: !!o };
  },
  allocTotal(kid, ym) { const a = this.alloc(kid, ym); return a.atal + a.miluim + a.pikud; },
  expenses(kid, ym) { return Store.list('expense').filter(e => (!kid || e.kid === kid) && (!ym || ymOf(e.date) === ym)).sort((a, b) => b.date.localeCompare(a.date)); },
  spent(kid, ym, cat) { return this.expenses(kid, ym).filter(e => !cat || e.cat === cat).reduce((s, e) => s + (+e.amount || 0), 0); },
  wfGap(k) { return WF.reduce((s, [key]) => s + ((k.wf?.[key]?.std || 0) - (k.wf?.[key]?.act || 0)), 0); },
  wfTot(k, f) { return WF.reduce((s, [key]) => s + (k.wf?.[key]?.[f] || 0), 0); },
  gapColor(g) { const s = Store.settings(); return g >= s.wfRed ? C.red : g >= s.wfOrange ? C.orange : C.green; },
  contractOf(kid) { return Store.list('contract').filter(c => c.kid === kid && c.status !== 'בוטל').sort((a, b) => b.end.localeCompare(a.end))[0]; },
  contractState(c) {
    const dl = daysTo(c.end), ended = c.status === 'הסתיים' || c.status === 'בוטל' || dl < 0;
    const status = c.status === 'בוטל' ? 'בוטל' : ended ? 'הסתיים' : c.status === 'ממתין לחידוש' ? 'ממתין לחידוש' : dl <= 90 ? 'לקראת סיום' : 'פעיל';
    return { dl, ended, status, color: ended ? C.gray : dl <= 30 ? C.red : dl <= 60 ? C.orange : dl <= 90 ? C.blue : C.green };
  },
  monthsWithData() { const s = new Set(Store.list('expense').map(e => ymOf(e.date))); s.add(ymOf(today())); return [...s].sort(); },
  nextBirthday(mmdd) {
    if (!mmdd) return null; const T = today(); let iso = T.slice(0, 4) + '-' + mmdd;
    if (daysTo(iso) < 0) iso = (Number(T.slice(0, 4)) + 1) + '-' + mmdd; return iso;
  }
};

/* ---------- automation engine: rules → alerts (deduplicated by stable key) ---------- */
function computeAlerts() {
  const S = Store.settings(), R = S.rules, out = [], T = today(), ym = ymOf(T);
  const add = (key, level, module, title, desc, go) => out.push({ key, level, module, title, desc, go });
  D.tasks().forEach(t => {
    if (!D.openTask(t) || !t.due) return; const dl = daysTo(t.due), k = D.kname(t.kid);
    if (R.taskLate && dl < 0) add('task-late-' + t.id + '-' + t.due, 'קריטית', 'משימות', 'משימה באיחור: ' + t.title, k + ' · תג״ב ' + dm(t.due) + ' · באיחור ' + (-dl) + ' ימים', ['task', t.id]);
    else if (R.taskSoon && dl <= (+t.rem || 1)) add('task-soon-' + t.id + '-' + t.due, t.pri === 'קריטית' ? 'קריטית' : 'גבוהה', 'משימות', (dl === 0 ? 'תג״ב היום: ' : 'תג״ב מתקרב: ') + t.title, k + ' · תג״ב ' + dm(t.due), ['task', t.id]);
    if (R.taskStale && t.updated && daysTo(t.updated) <= -S.staleDays) add('task-stale-' + t.id + '-' + t.updated, 'בינונית', 'משימות', 'משימה לא עודכנה ' + (-daysTo(t.updated)) + ' ימים', t.title, ['task', t.id]);
  });
  D.kitchens().forEach(k => {
    const alloc = D.allocTotal(k.id, ym), sp = D.spent(k.id, ym), pct = alloc ? sp / alloc * 100 : 0;
    if (R.budget && alloc) {
      const lvl = [...S.budget].sort((a, b) => b - a).find(v => pct >= v);
      if (lvl) add('budget-' + k.id + '-' + ym + '-' + lvl, lvl >= 100 ? 'קריטית' : 'גבוהה', 'תקציב', (pct > 100 ? 'חריגה תקציבית – ' : 'ניצול תקציב עבר ' + lvl + '% – ') + k.name, monthName(ym) + ' · ניצול ' + pct.toFixed(1) + '% · ' + kmoney(sp) + ' מתוך ' + kmoney(alloc), ['budget', ym]);
      CATS.forEach(([cat, cn]) => { const a = D.alloc(k.id, ym)[cat], s = D.spent(k.id, ym, cat); if (a && s > a) add('budgetcat-' + k.id + '-' + ym + '-' + cat, 'קריטית', 'תקציב', 'חריגה ב' + cn + ' – ' + k.name, kmoney(s) + ' מתוך ' + kmoney(a) + ' (' + Math.round(s / a * 100) + '%)', ['budget', ym]); });
    }
    if (R.budgetAvg) {
      const prev = [1, 2, 3].map(n => D.spent(k.id, addMonths(ym, -n))).filter(v => v > 0);
      if (prev.length) { const avg = prev.reduce((s, v) => s + v, 0) / prev.length; if (sp > avg * (1 + S.avgPct / 100)) add('budgetavg-' + k.id + '-' + ym, 'בינונית', 'תקציב', 'הוצאות החודש מעל הממוצע – ' + k.name, kmoney(sp) + ' מול ממוצע ' + kmoney(avg), ['budget', ym]); }
    }
    const g = D.wfGap(k);
    if (R.workforce && g >= S.wfOrange) add('wf-' + k.id + '-' + g, g >= S.wfRed ? 'גבוהה' : 'בינונית', 'כוח אדם', 'פער כוח אדם – ' + k.name, 'חסרים ' + g + ' מול התקן', ['kitchen', k.id, 'wf']);
    if (R.birthday && k.managerBday && k.manager) { const b = D.nextBirthday(k.managerBday), dl = daysTo(b); if (dl <= S.birthdayDays) add('bday-' + k.id + '-' + b, 'מידע', 'כוח אדם', (dl === 0 ? 'היום יום הולדת – ' : 'יום הולדת בעוד ' + dl + ' ימים – ') + k.manager, k.name + ' · ' + dm(b), ['kitchen', k.id, 'info']); }
    if (R.missing) { const miss = []; if (!k.manager) miss.push('מנהל מטבח'); if (!D.contractOf(k.id)) miss.push('חוזה'); if (!k.diners) miss.push('מספר סועדים'); if (miss.length) add('missing-' + k.id + '-' + miss.join(','), 'בינונית', 'מטבחים', 'נתונים חסרים – ' + k.name, 'חסר: ' + miss.join(', '), ['kitchen', k.id, 'info']); }
  });
  if (R.contract) Store.list('contract').forEach(c => {
    const st = D.contractState(c); if (st.ended && st.dl < -1) return;
    const lvl = [...S.contractDays].sort((a, b) => a - b).find(v => st.dl <= v);
    if (lvl !== undefined) add('contract-' + c.id + '-' + c.end + '-' + lvl, st.dl <= 30 ? 'גבוהה' : 'בינונית', 'חוזים', st.dl <= 0 ? 'חוזה הסתיים היום – ' + c.company : 'חוזה ' + c.company + ' – ' + st.dl + ' ימים לסיום', D.kname(c.kid) + ' · סיום ' + dmy(c.end), ['contract', c.id]);
  });
  if (R.equip) Store.list('equip').forEach(q => {
    if (q.status === 'הושלמה' || q.status === 'בוטלה') return; const dl = q.due ? daysTo(q.due) : 1;
    add('equip-' + q.id + '-' + (dl < 0 ? 'late' : 'open'), dl < 0 || q.pri === 'קריטית' ? 'גבוהה' : 'בינונית', 'ציוד', (dl < 0 ? 'תקלה באיחור: ' : 'תקלה פתוחה: ') + q.kind, D.kname(q.kid) + ' · ' + q.desc, ['equip', q.id]);
  });
  if (R.field && typeof fieldAlerts === 'function') fieldAlerts(add);
  const order = { 'קריטית': 0, 'גבוהה': 1, 'בינונית': 2, 'מידע': 3 };
  return out.sort((a, b) => order[a.level] - order[b.level]);
}
const LEVEL_C = { 'קריטית': C.red, 'גבוהה': C.orange, 'בינונית': C.blue, 'מידע': C.purple };
function alertStatus(key) { const st = Store.meta('alerts', { map: {} }).map || {}; return st[key] || 'new'; }
async function setAlertStatus(keys, status) {
  const cur = Store.meta('alerts', { id: 'alerts', map: {} }); const map = Object.assign({}, cur.map || {});
  keys.forEach(k => map[k] = status);
  const live = new Set(computeAlerts().map(a => a.key)); Object.keys(map).forEach(k => { if (!live.has(k) && map[k] !== 'handled') delete map[k]; });
  const keysAll = Object.keys(map); if (keysAll.length > 400) keysAll.slice(0, keysAll.length - 400).forEach(k => delete map[k]);
  await Store.put('meta', { id: 'alerts', map });
}

/* ---------- calendar feed (tasks, contracts, birthdays, manual events) ---------- */
function calendarItems() {
  const items = [];
  Store.list('event').forEach(e => items.push({ uid: 'ev-' + e.id, date: e.date, time: e.time || '', title: e.title, kind: e.kind || 'אירוע', color: C.blue, rem: e.rem ?? 1, go: ['event', e.id] }));
  D.tasks().forEach(t => { if (t.due && t.status !== 'מבוטלת') items.push({ uid: 'task-' + t.id, date: t.due, time: '', title: 'תג״ב: ' + t.title, kind: 'משימה', color: t.status === 'טופלה' ? C.green : PRI[t.pri] === C.red ? C.red : C.orange, rem: t.rem ?? 1, go: ['task', t.id] }); });
  Store.list('contract').forEach(c => {
    if (c.status === 'בוטל') return;
    items.push({ uid: 'con-' + c.id + '-end', date: c.end, time: '', title: 'סיום חוזה ' + c.company + ' – ' + D.kname(c.kid), kind: 'חוזה', color: C.teal, rem: 7, go: ['contract', c.id] });
    [90, 60, 30].forEach(n => items.push({ uid: 'con-' + c.id + '-' + n, date: addDays(c.end, -n), time: '', title: n + ' יום לסיום חוזה ' + c.company, kind: 'חוזה', color: C.teal, rem: 0, go: ['contract', c.id] }));
  });
  D.kitchens().forEach(k => { if (k.manager && k.managerBday) { const b = D.nextBirthday(k.managerBday); items.push({ uid: 'bday-' + k.id + '-' + b.slice(0, 4), date: b, time: '', title: 'יום הולדת – ' + k.manager, kind: 'יום הולדת', color: '#B79BFF', rem: 0, go: ['kitchen', k.id, 'info'] }); } });
  return items;
}
function buildICS(items) {
  const st = Store.settings(); const inc = st.calSync || { 'משימה': true, 'חוזה': true, 'יום הולדת': false, 'אירוע': true };
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//FOOD COMMAND//HE', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:FOOD COMMAND', 'X-WR-TIMEZONE:Asia/Jerusalem'];
  const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const tx = s => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  items.forEach(i => {
    const kindKey = i.kind === 'משימה' || i.kind === 'חוזה' || i.kind === 'יום הולדת' ? i.kind : 'אירוע'; if (inc[kindKey] === false) return;
    const d = i.date.replace(/-/g, '');
    L.push('BEGIN:VEVENT', 'UID:' + i.uid + '@food-command', 'DTSTAMP:' + stamp);
    if (i.time) { const t = i.time.replace(':', '') + '00'; L.push('DTSTART;TZID=Asia/Jerusalem:' + d + 'T' + t, 'DURATION:PT1H'); }
    else { L.push('DTSTART;VALUE=DATE:' + d, 'DTEND;VALUE=DATE:' + addDays(i.date, 1).replace(/-/g, '')); }
    L.push('SUMMARY:' + tx(i.title), 'CATEGORIES:' + tx(i.kind));
    if (i.rem) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + tx(i.title), 'TRIGGER:-P' + i.rem + 'D', 'END:VALARM');
    L.push('END:VEVENT');
  });
  L.push('END:VCALENDAR'); return L.join('\r\n');
}
