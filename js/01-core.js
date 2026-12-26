'use strict';
/* Core: state, clock, formatting, icons, charts, rendering, events, notifications.
   Everything is plain script scope so later files can use these helpers directly. */

const MIN = 60000, HR = 3600000, DAY = 86400000;
const SCHEMA = 3;

const S = {
  role: null, view: null, params: {}, split: false, navOpen: false, bell: false, umenu: false,
  modal: null, toasts: [], tseq: 0, filters: {}, tabs: {}, draft: null, resetScroll: false,
  clock: { base: Date.now(), start: Date.now() }, seq: 7000,
  hospital: {
    name: 'Shanti Devi Memorial Hospital', short: 'SDMH', hi: 'शांति देवी मेमोरियल हॉस्पिटल',
    tagline: 'Compassionate Care, Advanced Medicine',
    address: 'A2, Gulab Bagh, Block D, Mansa Ram Park, Nawada, New Delhi 110059',
    landmark: 'Pillar No. 733, Nawada Metro Station',
    phone: '+91 97171 20524, 95993 89717', email: 'sdevimh@gmail.com', web: 'www.sdevimh.com'
  },
  pa: { pid: 'P1001', family: ['P1001', 'P1002', 'P1003'], tab: 'home', stack: [], lang: 'en', book: null, push: null, sheet: null, seg: {}, resetScroll: false },
  db: null
};
const ACT = {}, FORM = {}, VIEWS = {}, MODALS = {}, CHANGE = {};

/* ---------- demo clock: today's date, always inside OPD hours so the queue looks alive ---------- */
function initClock(savedNow) {
  if (savedNow) { S.clock = { base: savedNow, start: Date.now() }; return; }
  const real = new Date(), mins = real.getHours() * 60 + real.getMinutes();
  if (mins < 570 || mins > 1080) real.setHours(11, 20, 0, 0);
  S.clock = { base: real.getTime(), start: Date.now() };
}
const NOW = () => S.clock.base + (Date.now() - S.clock.start);

/* ---------- formatting ---------- */
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const pad2 = n => String(n).padStart(2, '0');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const dkey = ms => { const d = new Date(ms); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); };
const hm = ms => { const d = new Date(ms); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); };
const slotLabel = s => { let [h, m] = s.split(':').map(Number); const ap = h < 12 ? 'am' : 'pm'; h = h % 12 || 12; return h + ':' + pad2(m) + ' ' + ap; };
const tHM = ms => slotLabel(hm(ms));
const dShort = ms => { const d = new Date(ms); return d.getDate() + ' ' + MON[d.getMonth()]; };
const dFull = ms => { const d = new Date(ms); return d.getDate() + ' ' + MON[d.getMonth()] + ' ' + d.getFullYear(); };
const dDay = ms => DOW[new Date(ms).getDay()] + ', ' + dShort(ms);
const keyMs = (key, t) => { const [y, mo, d] = key.split('-').map(Number); const [h, m] = (t || '00:00').split(':').map(Number); return new Date(y, mo - 1, d, h, m).getTime(); };
const isToday = ms => dkey(ms) === dkey(NOW());
const dWhen = ms => (isToday(ms) ? 'Today' : dkey(ms) === dkey(NOW() - DAY) ? 'Yesterday' : dkey(ms) === dkey(NOW() + DAY) ? 'Tomorrow' : dShort(ms)) + ', ' + tHM(ms);
function rel(ms) {
  const diff = NOW() - ms, a = Math.abs(diff);
  if (a < MIN) return 'just now';
  const txt = a < HR ? Math.round(a / MIN) + ' min' : a < DAY ? Math.round(a / HR) + ' h' : Math.round(a / DAY) + ' d';
  return diff >= 0 ? txt + ' ago' : 'in ' + txt;
}
function dur(ms) {
  const m = Math.max(0, Math.round(ms / MIN));
  return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : '');
}
const inr = n => '₹' + Math.round(n).toLocaleString('en-IN');
const nid = p => p + '-' + (++S.seq);
const initials = n => String(n).replace(/^(Dr\.|Sr\.|Mr\.|Mrs\.|Ms\.)\s*/, '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function setPath(obj, path, val) { const ks = path.split('.'); let o = obj; for (let i = 0; i < ks.length - 1; i++) o = o[ks[i]]; o[ks[ks.length - 1]] = val; }

/* ---------- lookups ---------- */
const P = id => S.db.patients.find(x => x.id === id);
const D = id => S.db.doctors.find(x => x.id === id);
const DEPT = id => S.db.depts.find(x => x.id === id);
const AD = id => S.db.admissions.find(x => x.id === id);
const BEDX = id => S.db.beds.find(x => x.id === id);
const WARD = id => S.db.wards.find(x => x.id === id);
const ITEM = id => S.db.items.find(x => x.id === id);
const TEST = c => S.db.tests.find(x => x.code === c);
const APPT = id => S.db.appts.find(x => x.id === id);
const ENC = id => S.db.encounters.find(x => x.id === id);
const LAB = id => S.db.labOrders.find(x => x.id === id);
const INV = id => S.db.invoices.find(x => x.id === id);
const RXO = id => S.db.rxOrders.find(x => x.id === id);
const docName = d => d ? (d.visiting ? d.name + ' (visiting)' : d.name) : '';
const bedLabel = id => { const [w, n] = id.split('-'); return w + '-' + pad2(n); };
const lastVit = a => a.vit[a.vit.length - 1];
const isR = (...r) => r.includes(S.role);

/* ---------- icons ---------- */
const ICONS = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.5c1.9.9 3 2.8 3 5.5"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  monitor: '<rect x="2.5" y="4" width="19" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
  bed: '<path d="M2.5 19V6M2.5 15h19v4M21.5 15v-2.5A3.5 3.5 0 0 0 18 9h-7.5v6"/><circle cx="6.5" cy="11.5" r="1.8"/>',
  activity: '<path d="M2 12h4l3-8 4 16 3-8h6"/>',
  siren: '<path d="M6 18v-5a6 6 0 0 1 12 0v5M4 21h16M12 3v1.5M4.5 6l1 1M19.5 6l-1 1"/>',
  scissors: '<circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><path d="M8 7.5 20 18M8 16.5 20 6"/>',
  id: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="11" r="2.2"/><path d="M5.5 16.5c.6-1.6 1.9-2.4 3.5-2.4s2.9.8 3.5 2.4M15 9.5h3.5M15 13h3.5"/>',
  pill: '<rect x="2.6" y="8.2" width="18.8" height="7.6" rx="3.8" transform="rotate(-45 12 12)"/><path d="m9 9 6 6"/>',
  box: '<path d="M3 8 12 3l9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
  flask: '<path d="M9 3h6M10 3v6l-5.2 9a2 2 0 0 0 1.7 3h11a2 2 0 0 0 1.7-3L14 9V3"/><path d="M7.5 15h9"/>',
  receipt: '<path d="M5 3h14v18l-2.5-1.5L14 21l-2-1.5L10 21l-2.5-1.5L5 21z"/><path d="M8.5 8h7M8.5 12h7"/>',
  shield: '<path d="M12 3 4.5 6v5.5c0 4.5 3 8 7.5 9.5 4.5-1.5 7.5-5 7.5-9.5V6z"/><path d="m9 12 2 2 4-4"/>',
  chart: '<path d="M4 20V4M4 20h16"/><path d="M8 16v-5M12 16V8M16 16v-3"/>',
  bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 21h4"/>',
  cog: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1"/><circle cx="3.5" cy="12" r="1"/><circle cx="3.5" cy="18" r="1"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  checkc: '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 3 3 5-6"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.5 2.8C19.5 15.4 12 20 12 20z"/>',
  swap: '<path d="M4 8h14l-3-3M20 16H6l3 3"/>',
  truck: '<path d="M2 6h11v10H2zM13 9h4.5L21 12.5V16h-8z"/><circle cx="6.5" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
  file: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  chev: '<path d="m9 5 7 7-7 7"/>',
  back: '<path d="m15 5-7 7 7 7"/>',
  down: '<path d="m5 9 7 7 7-7"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  phone: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18.5h3"/>',
  video: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3"/>',
  home: '<path d="M4 11 12 4l8 7v9h-5v-6H9v6H4z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  alert: '<path d="M12 3 2.5 20h19z"/><path d="M12 10v4.5M12 17.5v.5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  logout: '<path d="M9 4H5v16h4M15 8l4 4-4 4M19 12H9"/>',
  wallet: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M16 14.5h2"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-3-5.4 3 1.1-6L3.2 9.4l6.1-.8z"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.5M20 18v3M16 20.5h1"/>',
  drop: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>',
  spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 16l.7 2.3L22 19l-2.3.7L19 22l-.7-2.3L16 19l2.3-.7z"/>',
  send: '<path d="M21 3 10 14M21 3l-7 18-4-7-7-4z"/>',
  map: '<path d="M9 4 3 6.5V20l6-2.5 6 2.5 6-2.5V4l-6 2.5z"/><path d="M9 4v13.5M15 6.5V20"/>',
  stetho: '<path d="M5 3v6a5 5 0 0 0 10 0V3"/><path d="M10 14v2.5a4.5 4.5 0 0 0 9 0V14"/><circle cx="19" cy="12" r="2"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  chat: '<path d="M4 19.5 5.3 15A8 8 0 1 1 9 18.7z"/>',
  plusc: '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
  play: '<path d="M8.5 5.5v13l10-6.5z" fill="currentColor"/>',
  door: '<path d="M13 4h5a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-5M4 12h10M10.5 8.5 14 12l-3.5 3.5"/>'
};
const icon = (n, s = 18) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;

/* ---------- small UI builders ---------- */
const pill = (t, k = '') => `<span class="pill ${k}">${esc(t)}</span>`;
const STATUS_KIND = {
  'Booked': '', 'Checked in': 'warn', 'In consultation': 'info', 'Completed': 'good', 'Cancelled': 'crit', 'No-show': 'crit',
  'Pending': 'warn', 'Dispensed': 'good', 'Ordered': '', 'Sample collected': 'info', 'Processing': 'info', 'Result entered': 'warn', 'Released': 'good',
  'Paid': 'good', 'Due': 'warn', 'Part paid': 'warn', 'Admitted': 'brand', 'Discharge in progress': 'warn', 'Discharged': 'good',
  'Sent': 'info', 'Approved': 'good', 'Query raised': 'warn', 'Rejected': 'crit', 'Available': 'good', 'Occupied': 'brand', 'Cleaning': 'info',
  'Maintenance': '', 'Reserved': 'warn', 'On duty': 'good', 'Off duty': '', 'On leave': 'warn', 'Draft': '', 'Received': 'good',
  'Waiting': 'warn', 'Under treatment': 'info', 'Scheduled': '', 'In progress': 'info', 'Done': 'good', 'Recovery': 'warn',
  'Requested': 'warn', 'Allocated': 'good', 'On the way': 'info', 'Open': 'warn', 'Closed': 'good', 'Connected': 'good', 'Not connected': ''
};
const sp = s => pill(s, STATUS_KIND[s] || '');
const av = (name, cls = '') => `<span class="av ${cls}" aria-hidden="true">${esc(initials(name))}</span>`;
const ptCell = (p, extra) => `<div class="pt">${av(p.name)}<div><b>${esc(p.name)}</b><span>${p.age} y, ${p.sex}, ${p.uhid}${extra ? ', ' + esc(extra) : ''}</span></div></div>`;
const empty = (t, hint) => `<div class="empty"><b>${esc(t)}</b>${hint ? esc(hint) : ''}</div>`;
const panel = (title, body, o = {}) => `<section class="panel ${o.cls || ''}"><div class="panel-h"><h3>${esc(title)}</h3>${o.actions || ''}</div><div class="panel-b ${o.flush ? 'flush' : ''}">${body}</div></section>`;
/* dashboard tiles: an icon chip in the corner, picked from what the tile counts */
const KPI_IC = [
  [/^(red|yellow|green):/i, 'siren', 'rose'], [/icu/i, 'activity', 'rose'], [/insur|claim|quer|approv|cashless/i, 'shield', 'plum'], [/discharg/i, 'door', 'sky'],
  [/collect|bill|receipt|revenue|deposit|balance|₹/i, 'receipt', 'sun'], [/bed|occupied|admitted|admission|in-patient|available|clean|reserved|repair/i, 'bed', 'leaf'],
  [/wait|stay|longest|due in/i, 'clock', 'sky'], [/stock|reorder|expir|medicines listed|purchase/i, 'box', 'sun'], [/dose|overdue|dispens|prescription/i, 'pill', 'leaf'],
  [/sample|result|report|test|lab/i, 'flask', 'sky'], [/review|vital|news|emergency/i, 'activity', 'rose'],
  [/appointment|opd|seen|arriv|booked|token/i, 'calendar', 'ind'], [/patient|staff|doctor/i, 'users', 'ind']
];
const kpiIcon = k => KPI_IC.find(r => r[0].test(k)) || [0, 'chart', 'ind'];
const kpi = (k, v, s, o = {}) => { const ic = kpiIcon(k), tint = o.color === 'warn' ? 'sun' : o.color === 'crit' ? 'rose' : o.color === 'good' ? 'leaf' : ic[2];
  return `<div class="kpi ${o.view ? 'click' : ''}" ${o.view ? `data-act="go" data-view="${o.view}" tabindex="0" role="button"` : ''}><span class="kic t-${tint}">${icon(o.ic || ic[1], 18)}</span><div class="k">${esc(k)}</div><div class="v tn"${o.color ? ` style="color:var(--${o.color})"` : ''}>${v}</div><div class="s">${s || '&nbsp;'}</div></div>`; };
const kv = pairs => `<dl class="kv">${pairs.filter(Boolean).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join('')}</dl>`;
const curTab = (key, def) => S.tabs[key] || def;
function tabs(key, items) {
  const cur = curTab(key, items[0][0]);
  return `<div class="tabs" role="tablist">` + items.map(([id, label, cnt]) => `<button class="tab ${cur === id ? 'on' : ''}" role="tab" aria-selected="${cur === id}" data-act="tab" data-key="${key}" data-val="${id}">${esc(label)}${cnt != null ? `<span class="cnt">${cnt}</span>` : ''}</button>`).join('') + `</div>`;
}
const curF = (key, def = '') => S.filters[key] ?? def;
function chipsF(key, items, def) {
  const cur = curF(key, def ?? items[0][0]);
  return `<div class="chips">` + items.map(([id, label]) => `<button class="chip ${cur === id ? 'on' : ''}" data-act="filt" data-key="${key}" data-val="${id}">${esc(label)}</button>`).join('') + `</div>`;
}
const searchBox = (key, ph, w) => `<div class="search" style="${w ? `width:${w}px;max-width:100%` : ''}">${icon('search', 16)}<input class="inp" id="q-${key}" type="search" placeholder="${esc(ph)}" aria-label="${esc(ph)}" value="${esc(curF(key))}" data-filter="${key}" autocomplete="off"></div>`;
function table(cols, rows, o = {}) {
  if (!rows.length) return empty(o.empty || 'Nothing to show', o.emptyHint);
  return `<div class="tbl-wrap"><table class="tbl"><thead><tr>${cols.map(c => `<th${c.r ? ' class="tr"' : ''}>${esc(c.h)}</th>`).join('')}</tr></thead><tbody>` +
    rows.map(r => `<tr${o.row ? ` class="click" tabindex="0" ${o.row(r)}` : ''}>${cols.map(c => `<td class="${c.cls || ''}${c.r ? ' tr tn' : ''}">${c.c(r)}</td>`).join('')}</tr>`).join('') + `</tbody></table></div>`;
}
const fi = (label, name, val = '', o = {}) => `<div class="field ${o.full ? 'full' : ''}"><label for="f-${name}">${esc(label)}</label><input class="inp" id="f-${name}" name="${name}" type="${o.type || 'text'}" value="${esc(val)}"${o.ph ? ` placeholder="${esc(o.ph)}"` : ''}${o.req ? ' required' : ''}${o.attrs ? ' ' + o.attrs : ''}>${o.hint ? `<span class="hint">${esc(o.hint)}</span>` : ''}</div>`;
const fs = (label, name, opts, val = '', o = {}) => `<div class="field ${o.full ? 'full' : ''}"><label for="f-${name}">${esc(label)}</label><select class="sel" id="f-${name}" name="${name}"${o.attrs ? ' ' + o.attrs : ''}>${opts.map(op => { const [v, l] = Array.isArray(op) ? op : [op, op]; return `<option value="${esc(v)}"${String(v) === String(val) ? ' selected' : ''}>${esc(l)}</option>`; }).join('')}</select>${o.hint ? `<span class="hint">${esc(o.hint)}</span>` : ''}</div>`;
const fta = (label, name, val = '', o = {}) => `<div class="field ${o.full ? 'full' : ''}"><label for="f-${name}">${esc(label)}</label><textarea class="ta" id="f-${name}" name="${name}" rows="${o.rows || 3}"${o.ph ? ` placeholder="${esc(o.ph)}"` : ''}${o.attrs ? ' ' + o.attrs : ''}>${esc(val)}</textarea>${o.hint ? `<span class="hint">${esc(o.hint)}</span>` : ''}</div>`;
const hbars = (items, o = {}) => { const max = o.max || Math.max(1, ...items.map(i => i.v)); return `<div class="col" style="gap:10px">` + items.map(i => `<div><div class="row between small"><span>${esc(i.l)}</span><span class="tn b">${o.fmt ? o.fmt(i.v) : i.v}${i.note ? ` <span class="muted" style="font-weight:400">${esc(i.note)}</span>` : ''}</span></div><div class="bar ${i.k || ''} mt4"><i style="width:${Math.min(100, Math.round(100 * i.v / max))}%"></i></div></div>`).join('') + `</div>`; };

/* ---------- NEWS2 early warning score (Royal College of Physicians) ---------- */
function news2(v) {
  if (!v) return null;
  const s = {};
  s.rr = v.rr <= 8 ? 3 : v.rr <= 11 ? 1 : v.rr <= 20 ? 0 : v.rr <= 24 ? 2 : 3;
  s.spo2 = v.spo2 <= 91 ? 3 : v.spo2 <= 93 ? 2 : v.spo2 <= 95 ? 1 : 0;
  s.o2 = v.o2 ? 2 : 0;
  s.sbp = v.sbp <= 90 ? 3 : v.sbp <= 100 ? 2 : v.sbp <= 110 ? 1 : v.sbp <= 219 ? 0 : 3;
  s.hr = v.hr <= 40 ? 3 : v.hr <= 50 ? 1 : v.hr <= 90 ? 0 : v.hr <= 110 ? 1 : v.hr <= 130 ? 2 : 3;
  s.avpu = v.avpu && v.avpu !== 'A' ? 3 : 0;
  s.temp = v.temp <= 35 ? 3 : v.temp <= 36 ? 1 : v.temp <= 38 ? 0 : v.temp <= 39 ? 1 : 2;
  const score = Object.values(s).reduce((a, b) => a + b, 0), red = Object.values(s).some(x => x === 3);
  const band = score >= 7 ? 'hi' : (score >= 5 || red) ? 'mid' : 'low';
  const text = score >= 7 ? 'Emergency response' : score >= 5 ? 'Urgent review' : red ? 'Urgent ward review' : score >= 1 ? 'Low risk' : 'Stable';
  return { score, band, text, parts: s };
}
const newsChip = v => { const n = news2(v); return n ? `<span class="news ${n.band === 'low' ? '' : n.band}" title="NEWS2 early warning score"><b>${n.score}</b>${n.text}</span>` : ''; };

/* ---------- charts (inline SVG, coloured from theme tokens) ---------- */
function chartBars(items, o = {}) {
  const H = o.h || 170, pt = 18, pb = 22, n = items.length, W = Math.max(320, n * 46);
  const max = Math.max(1, ...items.map(i => i.v)), iw = W / n, bw = Math.min(28, iw * 0.6), ph = H - pt - pb;
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(o.label || 'Bar chart')}">`;
  for (let g = 0; g <= 2; g++) { const y = pt + ph * g / 2; s += `<line class="${g === 2 ? 'axis' : 'gridl'}" x1="0" x2="${W}" y1="${y}" y2="${y}"/>`; }
  items.forEach((it, i) => {
    const x = iw * i + (iw - bw) / 2, bh = Math.round(ph * it.v / max), y = pt + ph - bh, cx = (x + bw / 2).toFixed(1);
    s += `<rect x="${x.toFixed(1)}" y="${y}" width="${bw.toFixed(1)}" height="${Math.max(bh, 1)}" rx="3" fill="${it.c || o.color || 'var(--leaf)'}"${it.dim ? ' opacity=".35"' : ''}/>`;
    s += `<text x="${cx}" y="${y - 4}" text-anchor="middle">${o.fmt ? o.fmt(it.v) : it.v}</text><text x="${cx}" y="${H - 6}" text-anchor="middle">${esc(it.l)}</text>`;
  });
  return s + '</svg>';
}
function chartStack(rows, keys, o = {}) {
  const H = o.h || 190, pt = 18, pb = 22, n = rows.length, W = Math.max(320, n * 64);
  const tot = r => keys.reduce((a, k) => a + (r.vals[k.k] || 0), 0), max = Math.max(1, ...rows.map(tot)), iw = W / n, bw = Math.min(34, iw * 0.55), ph = H - pt - pb;
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(o.label || 'Stacked bar chart')}">`;
  for (let g = 0; g <= 2; g++) { const y = pt + ph * g / 2; s += `<line class="${g === 2 ? 'axis' : 'gridl'}" x1="0" x2="${W}" y1="${y}" y2="${y}"/>`; }
  rows.forEach((r, i) => {
    const x = iw * i + (iw - bw) / 2; let y = pt + ph;
    keys.forEach(k => { const bh = ph * (r.vals[k.k] || 0) / max; y -= bh; s += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(bh, 0).toFixed(1)}" fill="${k.c}"/>`; });
    s += `<text x="${(x + bw / 2).toFixed(1)}" y="${(y - 4).toFixed(1)}" text-anchor="middle">${o.fmt ? o.fmt(tot(r)) : tot(r)}</text><text x="${(x + bw / 2).toFixed(1)}" y="${H - 6}" text-anchor="middle">${esc(r.l)}</text>`;
  });
  return s + '</svg>' + `<div class="legend mt8">${keys.map(k => `<span><i style="background:${k.c}"></i>${esc(k.name)}</span>`).join('')}</div>`;
}
function chartLine(series, o = {}) {
  const H = o.h || 150, W = o.w || 520, pl = 34, pr = 10, pt = 10, pb = 20, pw = W - pl - pr, ph = H - pt - pb;
  const all = series.flatMap(s => s.pts.map(p => p.y));
  let lo = o.min ?? Math.min(...all), hi = o.max ?? Math.max(...all);
  if (hi === lo) { hi += 1; lo -= 1; }
  const padY = (hi - lo) * 0.12; if (o.min == null) lo -= padY; if (o.max == null) hi += padY;
  const n = series[0].pts.length, X = i => pl + (n === 1 ? pw / 2 : pw * i / (n - 1)), Y = v => pt + ph - ph * (v - lo) / (hi - lo);
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(o.label || 'Line chart')}">`;
  [0, 0.5, 1].forEach(f => { const y = pt + ph * f, val = hi - (hi - lo) * f; s += `<line class="${f === 1 ? 'axis' : 'gridl'}" x1="${pl}" x2="${W - pr}" y1="${y}" y2="${y}"/><text x="${pl - 6}" y="${y + 4}" text-anchor="end">${o.dec ? val.toFixed(o.dec) : Math.round(val)}</text>`; });
  if (o.band) { const y1 = Y(Math.min(hi, o.band[1])), y2 = Y(Math.max(lo, o.band[0])); s += `<rect x="${pl}" y="${y1.toFixed(1)}" width="${pw}" height="${Math.max(0, y2 - y1).toFixed(1)}" fill="var(--good-soft)" opacity=".7"/>`; }
  series.forEach((se, si) => {
    const d = se.pts.map((p, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(p.y).toFixed(1)).join(' ');
    if (si === 0 && o.area) s += `<path d="${d} L${X(n - 1).toFixed(1)} ${pt + ph} L${X(0).toFixed(1)} ${pt + ph} Z" fill="${se.c}" opacity=".12"/>`;
    s += `<path d="${d}" fill="none" stroke="${se.c}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
    se.pts.forEach((p, i) => { s += `<circle cx="${X(i).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="${i === n - 1 ? 3.6 : 2.2}" fill="${i === n - 1 ? se.c : 'var(--surface)'}" stroke="${se.c}" stroke-width="1.5"/>`; });
  });
  const step = Math.max(1, Math.ceil(n / 7));
  series[0].pts.forEach((p, i) => { if (i % step === 0 || i === n - 1) s += `<text x="${X(i).toFixed(1)}" y="${H - 5}" text-anchor="${i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}">${esc(p.x)}</text>`; });
  s += '</svg>';
  if (series.length > 1) s += `<div class="legend mt4">${series.map(se => `<span><i style="background:${se.c}"></i>${esc(se.name)}</span>`).join('')}</div>`;
  return s;
}
function spark(vals, c = 'var(--brand)', w = 84, h = 24) {
  if (!vals || vals.length < 2) return '';
  const lo = Math.min(...vals), hi = Math.max(...vals), r = hi - lo || 1;
  const pts = vals.map((v, i) => [(2 + (w - 4) * i / (vals.length - 1)).toFixed(1), (h - 3 - (h - 6) * (v - lo) / r).toFixed(1)]);
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline points="${pts.map(p => p.join(',')).join(' ')}" fill="none" stroke="${c}" stroke-width="1.6" stroke-linejoin="round"/><circle cx="${pts[pts.length - 1][0]}" cy="${pts[pts.length - 1][1]}" r="2.4" fill="${c}"/></svg>`;
}
function ring(pct, size = 64, c = 'var(--leaf)') {
  const r = (size - 8) / 2, C = 2 * Math.PI * r;
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="${pct}%"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--surface-3)" stroke-width="7"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${c}" stroke-width="7" stroke-linecap="round" stroke-dasharray="${(C * pct / 100).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})"/><text x="50%" y="54%" text-anchor="middle" dominant-baseline="middle" style="font:500 ${Math.round(size / 3.4)}px var(--f-num);fill:var(--ink)">${pct}%</text></svg>`;
}

/* ---------- notifications, audit, toasts ---------- */
const CH_NAME = { app: 'App', sms: 'SMS', wa: 'WhatsApp' };
function phoneVisible() { return S.role === 'patient' || (S.split && !!S.role); }
function isMine(n) {
  if (!S.role || S.role === 'patient') return false;
  if (n.to.startsWith('pat:')) return false;
  if (S.role === 'admin') return n.to === 'role:admin' || n.kind === 'crit' || n.kind === 'warn';
  if (S.role === 'doctor' && n.to === 'doc:' + ROLES.doctor.did) return true;
  return n.to === 'role:' + S.role;
}
function notify(to, title, body, o = {}) {
  const n = { id: nid('N'), to, title, body: body || '', t: NOW(), ch: o.ch || ['App'], kind: o.kind || 'info', read: false, go: o.go || null };
  S.db.notifs.unshift(n);
  if (S.db.notifs.length > 300) S.db.notifs.length = 300;
  if (isMine(n)) toast(title, n.kind === 'info' ? 'info' : n.kind, body);
  if (to.startsWith('pat:') && S.pa.family.includes(to.slice(4)) && phoneVisible()) pushPhone(title, body);
  return n;
}
function notifyT(trig, to, title, body, o = {}) {
  const t = S.db.triggers.find(x => x.id === trig);
  if (t && !t.on) return null;
  const ch = t ? Object.keys(CH_NAME).filter(c => t.ch[c]).map(c => CH_NAME[c]) : ['App'];
  return notify(to, title, body, { ...o, ch });
}
const myNotifs = () => S.db.notifs.filter(isMine);
const paNotifs = () => S.db.notifs.filter(n => n.to.startsWith('pat:') && S.pa.family.includes(n.to.slice(4)));
function audit(text) {
  const r = ROLES[S.role];
  S.db.audit.unshift({ t: NOW(), who: S.role === 'patient' ? P(S.pa.pid).name : r ? r.user : 'System', role: S.role === 'patient' ? 'Patient app' : r ? r.label : 'System', text });
  if (S.db.audit.length > 250) S.db.audit.length = 250;
}
function toast(title, kind = 'good', body = '') {
  const t = { id: ++S.tseq, title, body, kind };
  S.toasts.push(t); renderToasts(t.id);
  setTimeout(() => { S.toasts = S.toasts.filter(x => x !== t); renderToasts(); }, 4500);
}
function renderToasts(newId) {
  const el = document.getElementById('toasts'); if (!el) return;
  el.innerHTML = S.toasts.slice(-4).map(t => `<div class="toast ${t.kind}${t.id === newId ? ' is-new' : ''}" role="status">${icon(t.kind === 'crit' || t.kind === 'warn' ? 'alert' : t.kind === 'info' ? 'bell' : 'checkc')}<div><b>${esc(t.title)}</b>${t.body ? esc(t.body) : ''}</div></div>`).join('');
}
function pushPhone(title, body) {
  const id = ++S.tseq; S.pa.push = { title, body, id };
  setTimeout(() => { if (S.pa.push && S.pa.push.id === id) { S.pa.push = null; const el = document.getElementById('ph-push'); if (el) el.remove(); } }, 5500);
}

/* ---------- navigation, modal, render ---------- */
function go(view, params = {}) { S.view = view; S.params = params; S.resetScroll = true; S.navOpen = false; S.bell = false; S.umenu = false; S.filters.g = ''; render(); }
function openModal(name, data = {}) { S.modal = { name, data, fresh: true }; S.bell = false; S.umenu = false; render(); }
function closeModal() { if (S.modal) { S.modal = null; render(); } }

/* ---------- browser history ----------
   Every screen change adds a history entry, so the browser's Back and Forward buttons, the phone's back
   gesture and Alt+Left all move inside the demo instead of leaving it. Back first closes an open dialog. */
const NAV = { on: true, i: -1, last: null, keys: [], sks: [], titles: [], title: '', sc: null, restoring: false, adopt: false };
const navStaffKey = () => JSON.stringify([S.role, S.view, S.params]);
const navKey = () => JSON.stringify([S.role, S.view, S.params, !!S.split, (S.role === 'patient' || S.split) ? [S.pa.pid, S.pa.tab, S.pa.stack, !!S.pa.out] : 0]);
const navSnap = i => ({ hms: 1, i, role: S.role, view: S.view, params: S.params, split: !!S.split, pa: { pid: S.pa.pid, tab: S.pa.tab, stack: S.pa.stack, out: !!S.pa.out } });
const navURL = () => '#' + (S.role ? HASH[S.role] : '');
function navMark() { NAV.keys.length = NAV.sks.length = NAV.titles.length = NAV.i; NAV.keys[NAV.i] = navKey(); NAV.sks[NAV.i] = navStaffKey(); NAV.titles[NAV.i] = NAV.title; }
function navBefore() {
  const m = document.getElementById('main-scroll'), p = document.getElementById('ph-scroll');
  NAV.sc = { m: m ? m.scrollTop : 0, p: p ? p.scrollTop : 0 };
}
function navSync() {
  if (!NAV.on) return;
  const k = navKey();
  if (k === NAV.last) { if (NAV.i >= 0) NAV.titles[NAV.i] = NAV.title; return; }
  NAV.last = k;
  if (NAV.restoring) return;
  try {
    if (NAV.i < 0) { NAV.i = 0; history.replaceState(navSnap(0), '', navURL()); }
    else if (NAV.adopt) { NAV.adopt = false; NAV.i++; history.replaceState(navSnap(NAV.i), '', navURL()); }
    else { history.replaceState(Object.assign({}, history.state, { sc: NAV.sc }), ''); NAV.i++; history.pushState(navSnap(NAV.i), '', navURL()); }
    navMark();
  } catch (e) { NAV.on = false; }
}
/* nearest earlier entry that shows a different staff screen: where the page's Back link goes */
function navBackTarget() {
  if (!NAV.on || NAV.i < 0) return null;
  const pending = navKey() !== NAV.last, cur = navStaffKey(), here = pending ? NAV.i + 1 : NAV.i;
  let j = here - 1;
  while (j >= 0 && NAV.sks[j] === cur) j--;
  return j >= 0 ? { n: here - j, title: NAV.titles[j] || '' } : null;
}
ACT.navBack = d => { try { history.go(-(+d.n || 1)); } catch (e) { go(ROLES[S.role].home); } };
function navPop(e) {
  if (!NAV.on) return;
  const st = e.state;
  if (!st || !st.hms) return;
  if (S.modal || S.pa.sheet || S.bell || S.umenu || S.navOpen) {
    S.modal = null; S.pa.sheet = null; S.bell = false; S.umenu = false; S.navOpen = false;
    NAV.i = st.i;
    try { NAV.i++; history.pushState(navSnap(NAV.i), '', navURL()); navMark(); } catch (err) { NAV.on = false; }
    render(); return;
  }
  NAV.restoring = true; NAV.i = st.i;
  /* copy, never share: the browser hands back the same state object it stores */
  const copy = v => JSON.parse(JSON.stringify(v));
  S.role = st.role; S.view = st.view; S.params = copy(st.params || {}); S.split = !!st.split;
  if (st.pa) { S.pa.pid = st.pa.pid || S.pa.pid; S.pa.tab = st.pa.tab || 'home'; S.pa.stack = copy(st.pa.stack || []); S.pa.out = !!st.pa.out; }
  S.resetScroll = true; S.pa.resetScroll = true; S.filters.g = '';
  NAV.last = navKey();
  render();
  NAV.restoring = false;
  NAV.keys[NAV.i] = NAV.last; NAV.sks[NAV.i] = navStaffKey(); NAV.titles[NAV.i] = NAV.title;
  if (st.sc) { const m = document.getElementById('main-scroll'), p = document.getElementById('ph-scroll'); if (m) m.scrollTop = st.sc.m || 0; if (p) p.scrollTop = st.sc.p || 0; }
}
ACT.go = d => { const { act, view, ...p } = d; go(view, p); };
ACT.tab = d => { S.tabs[d.key] = d.val; render(); };
ACT.filt = d => { S.filters[d.key] = d.val; render(); };
ACT.closeModal = () => closeModal();
ACT.modalBg = (d, el, e) => { if (e.target === el) closeModal(); };
ACT.openModal = d => { const { act, name, ...p } = d; openModal(name, p); };
ACT.noop = () => {};

function modalHTML() {
  if (!S.modal) return '';
  const fn = MODALS[S.modal.name]; if (!fn) return '';
  const m = fn(S.modal.data || {});
  const inner = `<div class="modal-h"><h2>${esc(m.title)}</h2><button type="button" class="btn ghost icon" data-act="closeModal" aria-label="Close">${icon('x')}</button></div><div class="modal-b" id="modal-b">${m.body}</div>${m.foot ? `<div class="modal-f">${m.foot}</div>` : ''}`;
  return `<div class="modal-bg" data-act="modalBg"><div class="modal ${m.size || ''}${S.modal.fresh ? ' is-new' : ''}" role="dialog" aria-modal="true" aria-label="${esc(m.title)}">${m.form ? `<form data-form="${m.form}" novalidate>${inner}</form>` : inner}</div></div>`;
}

function render() {
  const app = document.getElementById('app');
  navBefore();
  const ae = document.activeElement, fid = ae && ae.id; let ss = null;
  try { if (fid && typeof ae.selectionStart === 'number') ss = [ae.selectionStart, ae.selectionEnd]; } catch (e) { /* number inputs have no selection */ }
  const keep = {};
  ['main-scroll', 'ph-scroll', 'side-nav'].forEach(id => { const el = document.getElementById(id); if (el) keep[id] = el.scrollTop; });
  const mbg0 = document.querySelector('.modal-bg'); const mScroll = mbg0 ? mbg0.scrollTop : 0;
  app.innerHTML = (!S.role ? loginHTML() : S.role === 'patient' ? stageHTML() : shellHTML()) + modalHTML();
  if (S.resetScroll) { delete keep['main-scroll']; S.resetScroll = false; }
  if (S.pa.resetScroll) { delete keep['ph-scroll']; S.pa.resetScroll = false; }
  for (const id in keep) { const el = document.getElementById(id); if (el) el.scrollTop = keep[id]; }
  const mbg = document.querySelector('.modal-bg');
  if (S.modal && S.modal.fresh) {
    S.modal.fresh = false;
    const f = document.querySelector('.modal [data-autofocus], .modal-b input:not([type=hidden]):not([readonly]), .modal-b select, .modal-b textarea, .modal-f .btn.primary');
    if (f) try { f.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
  } else {
    if (mbg) mbg.scrollTop = mScroll;
    if (fid) { const el = document.getElementById(fid); if (el && el !== document.activeElement) { try { el.focus({ preventScroll: true }); if (ss && el.setSelectionRange) el.setSelectionRange(ss[0], ss[1]); } catch (e) { /* ignore */ } } }
  }
  navSync();
}

/* ---------- event delegation ---------- */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  let closed = false;
  if ((S.bell || S.umenu || S.filters.g) && !e.target.closest('.pop,[data-pop],#q-g')) { S.bell = false; S.umenu = false; S.filters.g = ''; closed = true; }
  if (!el) { if (closed) render(); return; }
  if (el.tagName === 'A') e.preventDefault();
  if (el.hasAttribute('disabled')) return;
  const fn = ACT[el.dataset.act];
  if (fn) fn(el.dataset, el, e); else if (closed) render();
});
document.addEventListener('submit', e => {
  const f = e.target.closest('form[data-form]'); if (!f) return;
  e.preventDefault();
  const fn = FORM[f.dataset.form]; if (fn) fn(Object.fromEntries(new FormData(f)), f);
});
document.addEventListener('input', e => {
  const el = e.target; if (!el.dataset) return;
  if (el.tagName === 'SELECT' || el.type === 'checkbox' || el.type === 'radio') return;
  if (el.dataset.filter) { S.filters[el.dataset.filter] = el.value; render(); }
  else if (el.dataset.draft && S.draft) setPath(S.draft, el.dataset.draft, el.value);
  else if (el.dataset.oninput && CHANGE[el.dataset.oninput]) CHANGE[el.dataset.oninput](el.value, el.dataset, el);
});
document.addEventListener('change', e => {
  const el = e.target; if (!el.dataset) return;
  const isChoice = el.tagName === 'SELECT' || el.type === 'checkbox' || el.type === 'radio';
  if (!isChoice) return;
  const val = el.type === 'checkbox' ? el.checked : el.value;
  if (el.dataset.filter) { S.filters[el.dataset.filter] = val; render(); }
  else if (el.dataset.draft && S.draft) { setPath(S.draft, el.dataset.draft, val); if (el.dataset.rerender != null) render(); }
  else if (el.dataset.change && CHANGE[el.dataset.change]) CHANGE[el.dataset.change](val, el.dataset, el);
  else if (el.dataset.oninput && CHANGE[el.dataset.oninput]) CHANGE[el.dataset.oninput](val, el.dataset, el);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (S.modal) closeModal(); else if (S.bell || S.umenu || S.filters.g || S.pa.sheet) { S.bell = false; S.umenu = false; S.filters.g = ''; S.pa.sheet = null; render(); } return; }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[data-act][tabindex]:not(button):not(a)')) { e.preventDefault(); e.target.click(); }
});
