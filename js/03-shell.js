'use strict';
/* Logins, app frame (sidebar, top bar, pop-overs) and the guided demo. */

const ROLES = {
  admin: { label: 'Super admin', user: 'Hospital Administrator', home: 'a-dash', nav: [
    ['a-dash', 'Dashboard', 'grid'], ['patients', 'Patients', 'users'], ['appts', 'Appointments', 'calendar'], ['queue', 'OPD token board', 'monitor'],
    ['beds', 'Bed board', 'bed'], ['icu', 'ICU', 'activity'], ['er', 'Emergency', 'siren'], ['ot', 'OT and labour room', 'scissors'],
    ['staff', 'Doctors and staff', 'id'], ['rx-queue', 'Pharmacy queue', 'pill'], ['inventory', 'Medicine stock', 'box'], ['lab', 'Laboratory', 'flask'],
    ['invoices', 'Bills', 'receipt'], ['b-ipd', 'In-patient bills', 'wallet'], ['claims', 'Insurance desk', 'shield'],
    ['reports', 'Reports', 'chart'], ['notif', 'Notifications', 'bell'], ['settings', 'Settings', 'cog']] },
  doctor: { label: 'Doctor', user: 'Dr. K. S. Shekhar', did: 'D01', home: 'd-day', nav: [
    ['d-day', 'My day', 'sun'], ['d-queue', 'OPD queue', 'list'], ['d-ipd', 'My in-patients', 'bed'], ['icu', 'ICU', 'activity'], ['d-results', 'Lab results', 'flask'],
    ['patients', 'Patients', 'users'], ['er', 'Emergency', 'siren'], ['ot', 'OT and labour room', 'scissors'], ['d-sched', 'My schedule', 'calendar']] },
  nurse: { label: 'Nurse', user: 'Sr. Reena Joseph', home: 'n-tasks', nav: [
    ['n-tasks', 'Ward tasks', 'check'], ['n-triage', 'OPD vitals', 'heart'], ['beds', 'Bed board', 'bed'], ['icu', 'ICU', 'activity'],
    ['n-handover', 'Shift handover', 'swap'], ['er', 'Emergency', 'siren'], ['ot', 'OT and labour room', 'scissors']] },
  desk: { label: 'Front desk', user: 'Pooja Rawat', home: 'f-today', nav: [
    ['f-today', 'Today', 'sun'], ['appts', 'Appointments', 'calendar'], ['patients', 'Patients', 'users'], ['queue', 'OPD token board', 'monitor'],
    ['f-adm', 'Admissions', 'plusc'], ['beds', 'Bed board', 'bed'], ['er', 'Emergency', 'siren']] },
  pharmacy: { label: 'Pharmacy', user: 'Imran Sheikh', home: 'rx-queue', nav: [
    ['rx-queue', 'Dispensing queue', 'pill'], ['inventory', 'Medicine stock', 'box'], ['po', 'Purchase orders', 'truck']] },
  lab: { label: 'Laboratory', user: 'Deepak Negi', home: 'lab', nav: [
    ['lab', 'Worklist', 'flask'], ['lab-reports', 'Released reports', 'file'], ['lab-tests', 'Test list and rates', 'list']] },
  billing: { label: 'Billing', user: 'Neha Agarwal', home: 'b-today', nav: [
    ['b-today', 'Today', 'sun'], ['invoices', 'Bills', 'receipt'], ['b-ipd', 'In-patient bills', 'wallet'], ['claims', 'Insurance desk', 'shield'], ['tariff', 'Rate list', 'list']] }
};
const HASH = { admin: 'admin', doctor: 'doctor', nurse: 'nurse', desk: 'front-desk', pharmacy: 'pharmacy', lab: 'lab', billing: 'billing', patient: 'patient-app' };
const userName = () => S.role === 'patient' ? P(S.pa.pid).name : ROLES[S.role] ? ROLES[S.role].user : 'System';

function setRole(role, view) {
  S.role = role; S.view = role && role !== 'patient' ? (view || ROLES[role].home) : null; S.params = {}; S.modal = null;
  S.bell = false; S.umenu = false; S.navOpen = false; S.resetScroll = true; S.filters.g = ''; S.draft = null;
  if (!NAV.on) { try { const h = role ? '#' + HASH[role] : '#'; if (location.hash !== h && !(h === '#' && !location.hash)) location.hash = h; } catch (e) { /* hash may be unavailable in some frames */ } }
  render();
}
ACT.login = d => { setRole(d.role); if (d.role !== 'patient') audit('Signed in'); };
ACT.logout = () => { S.split = false; setRole(null); };
ACT.navToggle = () => { S.navOpen = !S.navOpen; render(); };
ACT.splitToggle = () => { S.split = !S.split; render(); };
ACT.bellToggle = () => { S.bell = !S.bell; S.umenu = false; render(); };
ACT.umenuToggle = () => { S.umenu = !S.umenu; S.bell = false; render(); };
ACT.switchRole = d => { setRole(d.role); audit('Signed in'); };
ACT.openAlongside = () => { S.split = true; setRole('desk'); };
ACT.notifOpen = d => {
  const n = S.db.notifs.find(x => x.id === d.id); if (!n) return;
  n.read = true; S.bell = false;
  if (n.go && VIEWS[n.go.view]) { const { view, ...p } = n.go; if (view === 'adm') S.tabs.adm = p.tab || 'ov'; go(view, p); } else render();
};
ACT.notifAll = () => { myNotifs().forEach(n => n.read = true); render(); };
ACT.startGuide = () => { S.split = false; setRole('desk'); openModal('guide'); };
ACT.guideGo = d => { const g = GUIDE[+d.i]; S.modal = null; if (g[0] === 'patient') { if (S.role && S.role !== 'patient' && window.innerWidth > 1180) { S.split = true; render(); } else setRole('patient'); } else setRole(g[0], g[1]); };

/* ---------- login ---------- */
/* The first screen. The left panel is live: the phone is the real patient app and the cards read the same sample data
   the logins work on, so whatever was done in a login is reflected here on the way back. */
function phonePreviewHTML() {
  const pa = S.pa, keep = { tab: pa.tab, stack: pa.stack, sheet: pa.sheet, push: pa.push, out: pa.out };
  Object.assign(pa, { tab: 'home', stack: [], sheet: null, push: null, out: false });
  let html = '';
  try { html = phoneHTML(); } catch (err) { console.error(err); } finally { Object.assign(pa, keep); }
  return html.replace('id="ph-scroll"', '').replace('id="ph-push"', '');
}
function heroLiveHTML() {
  const db = S.db, d = D('D01') || db.doctors[0], H = S.hospital;
  let cards = '';
  try {
    const now = todaysAppts(d.id).find(a => a.status === 'In consultation'), next = waitingFor(d.id), big = now || next[0], rest = now ? next : next.slice(1);
    const ap = todaysAppts().filter(a => !['Cancelled', 'No-show'].includes(a.status)).length, occ = db.beds.filter(b => b.adm).length, last = db.audit[0];
    cards = `<div class="lv lv-token"><div class="lv-k">${now ? 'Now with the doctor' : 'Next token to be called'}, ${esc(d.room)}</div><div class="lv-tok">${big ? big.token : '– –'}</div>
        <div class="lv-next">${rest.length ? 'Then ' + rest.slice(0, 3).map(a => `<i>${a.token}</i>`).join('') : esc(docName(d))}</div></div>
      <div class="lv lv-nums"><div><b class="tn">${ap}</b><span>OPD today</span></div><div><b class="tn">${occ}<small>/${db.beds.length}</small></b><span>beds in use</span></div><div><b class="tn">${db.doctors.filter(x => !x.visiting).length}</b><span>doctors</span></div></div>
      ${last ? `<div class="lv lv-act"><div class="lv-k">${icon('activity', 13)} Latest in the record, ${rel(last.t)}</div><b>${esc(last.text)}</b><span>${esc(last.who)}, ${esc(last.role)}</span></div>` : ''}`;
  } catch (err) { console.error(err); }
  return `<div class="lp-live">
      <div class="lp-cards">${cards}</div>
      <div class="lp-phone" role="button" tabindex="0" data-act="login" data-role="patient" aria-label="Open the patient app" title="Open the patient app"><div class="lp-phone-in" inert aria-hidden="true">${phonePreviewHTML()}</div></div>
    </div>
    <div class="lp-foot"><span>${esc(H.address)}</span><span class="lm">${esc(H.landmark)}</span><span class="nowrap">${esc(H.phone)}</span></div>`;
}
function loginHTML() {
  const H = S.hospital; NAV.title = 'all logins';
  const role = (id, ic, tint, title, desc) => `<button class="role t-${tint}" data-act="login" data-role="${id}"><span class="ic">${icon(ic, 22)}</span><b>${title}</b><span class="d">${desc}</span><span class="go">${icon('chev', 16)}</span></button>`;
  return `<div class="lp login">
    <aside class="lp-hero">
      <div class="lp-id"><div class="logo-plate"><img src="assets/logo.png" alt="${esc(H.name)} logo" width="720" height="556"></div>
        <div><h1>${esc(H.name)}</h1><div class="hi" lang="hi">${H.hi}</div><div class="tag">${esc(H.tagline)}</div></div></div>
      ${heroLiveHTML()}
    </aside>
    <main class="lp-main">
      <div class="lp-top"><span class="lp-prod">Hospital management system</span><span class="demo-flag">Demo, sample data</span></div>
      <div><h2 class="lp-h">One live record, from OPD token to discharge</h2>
        <p class="lp-sub">Choose a login to step in. Every login works on the same data, so a change made in one shows up in all the others at once.</p></div>
      <button class="lp-guide" data-act="startGuide"><span class="pl">${icon('play', 20)}</span><span class="tx"><b>Start the guided demo</b><span>Follows one patient from booking to discharge, in ${GUIDE.length} steps</span></span><span class="go">${icon('chev', 20)}</span></button>
      <div class="roles">
        ${role('patient', 'phone', 'leaf', 'Patient app', 'For patients and families, on their phone')}
        ${role('admin', 'grid', 'ind', 'Super admin', 'The whole hospital at a glance')}
        ${role('doctor', 'stetho', 'sky', 'Doctor', 'OPD queue, prescriptions, rounds')}
        ${role('nurse', 'heart', 'rose', 'Nurse', 'Vitals, medicine chart, ICU, handover')}
        ${role('desk', 'calendar', 'sun', 'Front desk', 'Registration, tokens, admissions')}
        ${role('pharmacy', 'pill', 'leaf', 'Pharmacy', 'Dispensing, stock, purchase orders')}
        ${role('lab', 'flask', 'plum', 'Laboratory', 'Samples, results, verified reports')}
        ${role('billing', 'receipt', 'ind', 'Billing', 'Bills, payments, cashless insurance')}
      </div>
      <p class="lp-note">Patients and rates are sample data. Hospital details and doctors are from ${esc(H.web)}. Prepared by Pytech Digital.</p>
    </main>
  </div>`;
}

/* ---------- frame ---------- */
const NAV_PARENT = { patient: 'patients', consult: 'd-queue' };
function navOn(id, v) {
  if (id === v) return true;
  if (v === 'adm') return id === ({ doctor: 'd-ipd', nurse: 'n-tasks', admin: 'beds', desk: 'beds', billing: 'b-ipd' }[S.role]);
  return NAV_PARENT[v] === id;
}
function navBadge(id) {
  const db = S.db;
  switch (id) {
    case 'd-queue': return waitingFor(ROLES.doctor.did).length;
    case 'd-results': return db.labOrders.filter(l => l.did === ROLES.doctor.did && l.status === 'Released' && !l.seen && isToday(l.releasedAt)).length;
    case 'n-triage': return todaysAppts().filter(a => a.status === 'Checked in' && !a.vitals).length;
    case 'rx-queue': return db.rxOrders.filter(r => r.status === 'Pending').length;
    case 'lab': return db.labOrders.filter(l => l.status !== 'Released').length;
    case 'f-adm': return db.admReqs.filter(r => r.status === 'Requested').length;
    case 'claims': return db.claims.filter(c => c.status === 'Sent' || c.status === 'Query raised').length;
    case 'er': return db.er.filter(e => e.status === 'Waiting').length + db.enquiries.filter(e => e.kind === 'Ambulance' && e.status === 'Open').length;
    default: return 0;
  }
}
function sideHTML(r, v) {
  return `<nav class="side" aria-label="Main menu"><div class="side-brand"><span class="mk"><img src="assets/mark.png" alt=""></span><div><b>Shanti Devi Memorial</b><span>Hospital, ${esc(r.label.toLowerCase())}</span></div></div>
    <div class="nav" id="side-nav">${r.nav.map(([id, label, ic]) => { const n = navBadge(id), on = navOn(id, v); return `<a href="#" class="${on ? 'on' : ''}" data-act="go" data-view="${id}" title="${label}"${on ? ' aria-current="page"' : ''}>${icon(ic)}<span>${label}</span>${n ? `<span class="bdg">${n}</span>` : ''}</a>`; }).join('')}</div>
    <div class="side-foot"><button type="button" class="side-all" data-act="logout" title="All logins">${icon('back', 14)}<span>All logins</span></button><span class="side-note">Sample data for demonstration.<br>No real patient information.</span></div></nav>`;
}
function searchPop(q) {
  const s = q.trim().toLowerCase(), digits = s.replace(/\D/g, '');
  const hits = S.db.patients.filter(p => p.name.toLowerCase().includes(s) || p.uhid.toLowerCase().includes(s) || (digits.length >= 3 && p.phone.replace(/\D/g, '').includes(digits))).slice(0, 8);
  return `<div class="pop results" role="listbox"><h4>${hits.length ? 'Patients' : 'No patient found for “' + esc(q) + '”'}</h4>${hits.map(p => `<div class="li click" role="option" tabindex="0" data-act="go" data-view="patient" data-id="${p.id}">${ptCell(p)}</div>`).join('')}</div>`;
}
function bellPop() {
  const list = myNotifs().slice(0, 14);
  return `<div class="pop" role="dialog" aria-label="Notifications"><div class="row" style="padding:10px 14px 4px"><h3 class="grow">Notifications</h3><button class="btn ghost sm" data-act="notifAll">Mark all as read</button></div>${list.length ? list.map(n => `<div class="li click" tabindex="0" data-act="notifOpen" data-id="${n.id}" style="align-items:flex-start"><span style="color:var(--${n.kind === 'crit' ? 'crit' : n.kind === 'warn' ? 'warn' : 'info'});margin-top:2px">${icon(n.kind === 'info' ? 'bell' : 'alert', 16)}</span><div class="grow"><div class="${n.read ? '' : 'b'}">${esc(n.title)}</div><div class="small muted">${esc(n.body)}</div><div class="tiny faint">${rel(n.t)}${n.ch.length > 1 ? ', also by ' + n.ch.filter(c => c !== 'App').join(' and ') : ''}</div></div>${n.read ? '' : '<span class="dotn" style="min-width:8px;width:8px;height:8px;padding:0;margin-top:6px"></span>'}</div>`).join('') : empty('No notifications yet')}</div>`;
}
function userPop() {
  const r = ROLES[S.role];
  return `<div class="pop" style="width:270px" role="menu"><div style="padding:12px 14px 4px"><b>${esc(r.user)}</b><div class="small muted">${esc(r.label)}, sample login</div></div><h4>Switch login</h4>${Object.entries(ROLES).filter(([k]) => k !== S.role).map(([k, x]) => `<div class="li click" role="menuitem" tabindex="0" data-act="switchRole" data-role="${k}" style="padding:7px 14px">${av(x.user, 'sm ind')}<div class="grow"><div>${esc(x.label)}</div></div></div>`).join('')}<div class="li click" role="menuitem" tabindex="0" data-act="login" data-role="patient" style="padding:7px 14px"><span class="av sm">${icon('phone', 14)}</span><div class="grow">Patient app, full screen</div></div><div class="li click" role="menuitem" tabindex="0" data-act="logout" style="padding:9px 14px">${icon('logout', 16)}<div class="grow">All logins</div></div></div>`;
}
function topHTML(r) {
  const q = curF('g'), un = myNotifs().filter(n => !n.read).length;
  return `<header class="topbar">
    <button class="btn ghost icon menu-btn" data-act="navToggle" aria-label="Open menu">${icon('menu')}</button>
    <div class="search">${icon('search', 16)}<input class="inp" id="q-g" type="search" placeholder="Find a patient by name, UHID or phone" aria-label="Find a patient" value="${esc(q)}" data-filter="g" autocomplete="off"></div>
    <span class="grow"></span>
    <span class="demo-flag">Demo<span class="hide-sm">, sample data</span></span>
    <button class="btn sm hide-sm" data-act="openModal" data-name="guide">${icon('map', 16)} Guided demo</button>
    <button class="btn sm split-btn ${S.split ? 'primary' : ''}" data-act="splitToggle" aria-pressed="${S.split}">${icon('phone', 16)} Patient app</button>
    <button class="btn ghost icon bell" data-act="bellToggle" data-pop aria-label="Notifications, ${un} unread">${icon('bell')}${un ? `<span class="n">${un}</span>` : ''}</button>
    <button class="user" data-act="umenuToggle" data-pop aria-haspopup="true" aria-expanded="${S.umenu}">${av(r.user, 'sm ind')}<span class="n"><b>${esc(r.user)}</b><span>${esc(r.label)}</span></span>${icon('down', 14)}</button>
    ${q.trim().length >= 2 ? searchPop(q) : ''}${S.bell ? bellPop() : ''}${S.umenu ? userPop() : ''}
  </header>`;
}
function backLinkHTML(p, v) {
  const r = ROLES[S.role], detail = !r.nav.some(n => n[0] === v);
  if (!p.back && !detail) return '';
  const t = navBackTarget(), css = 'class="row small back-link" style="margin-bottom:8px;text-decoration:none;width:max-content"';
  if (t) return `<a href="#" ${css} data-act="navBack" data-n="${t.n}">${icon('back', 14)} Back${t.title ? ' to ' + esc(t.title) : ''}</a>`;
  const b = p.back || [r.home, r.nav[0][1]];
  return `<a href="#" ${css} data-act="go" data-view="${b[0]}">${icon('back', 14)} ${esc(b[1])}</a>`;
}
function pageHTML(p, v) {
  return `${backLinkHTML(p, v)}<div class="page-h"><div class="t"><h1>${esc(p.title)}</h1>${p.sub ? `<p>${p.sub}</p>` : ''}</div>${p.actions ? `<div class="row wrap">${p.actions}</div>` : ''}</div>${p.body}`;
}
function shellHTML() {
  const r = ROLES[S.role], v = VIEWS[S.view] ? S.view : r.home;
  let page;
  try { page = VIEWS[v](S.params); NAV.title = page.title || ''; } catch (err) { NAV.title = ''; console.error(err); page = { title: 'This screen could not be shown', body: `<div class="alert crit">${icon('alert')}<div>${esc(err.message)}. Go back to <a href="#" data-act="go" data-view="${r.home}">the first screen</a>.</div></div>` }; }
  return `<div class="shell ${S.split ? 'split' : ''} ${S.navOpen ? 'nav-open' : ''}">
    ${sideHTML(r, v)}
    <div class="scrim" data-act="navToggle"></div>
    <div class="main">${topHTML(r)}<main class="content" id="main-scroll">${pageHTML(page, v)}</main></div>
    ${S.split ? `<aside class="dock" aria-label="Patient app"><span class="cap">Patient app, live on the same data</span>${phoneHTML()}</aside>` : ''}
  </div>`;
}
function stageHTML() {
  const H = S.hospital; NAV.title = 'the patient app';
  return `<div class="stage">
    <div class="stage-l">
      <div class="logo-plate"><img src="assets/logo.png" alt="${esc(H.name)} logo" width="720" height="556"></div>
      <h1>Patient app</h1>
      <p class="muted">What patients and families of ${esc(H.name)} get on their phone. It runs on the same data as the staff logins.</p>
      <ul class="small">
        <li>Book a doctor and pay online</li><li>Check in on arrival and watch the live token</li><li>Prescriptions and lab reports, with a plain-language summary</li>
        <li>Bills and UPI payment</li><li>Updates on an admitted family member, up to discharge</li><li>English and हिन्दी</li>
      </ul>
      <div class="row wrap"><button class="btn primary" data-act="openAlongside">${icon('monitor', 16)} Open beside the staff screen</button><button class="btn" data-act="logout">${icon('back', 16)} All logins</button></div>
    </div>
    ${phoneHTML()}
    <div class="stage-r">
      <h3>Try this</h3>
      <ol class="small muted" style="margin:0;padding-left:18px;display:flex;flex-direction:column;gap:5px">
        <li>Check in for today's appointment from the home screen.</li><li>Book another appointment under Appointments.</li><li>Open Records to see reports and the haemoglobin trend.</li>
        <li>Open Bills and pay the pending amount.</li><li>Under More, switch to Ramesh Chauhan to follow his hospital stay.</li>
      </ol>
      <p class="small muted">Sample patient: Sunita Chauhan. No real patient information is shown.</p>
    </div>
  </div>`;
}

/* ---------- guided demo ---------- */
const GUIDE = [
  ['patient', null, 'Patient checks in from the app', 'Sunita Chauhan has an appointment today with Dr. K. S. Shekhar. On the app home screen, tap Check in. She gets a token.'],
  ['desk', 'f-today', 'Front desk sees the token at once', 'The appointment list shows her as checked in. Walk-in patients are registered and given a token here.'],
  ['nurse', 'n-triage', 'Nurse records vitals before the consultation', 'Open OPD vitals and record BP, pulse, temperature and SpO₂ for Sunita.'],
  ['doctor', 'd-queue', 'Doctor consults, prescribes and orders tests', 'Start her consultation, add a diagnosis, medicines and a blood count, then finish. Pharmacy, lab, billing and the patient are told automatically.'],
  ['lab', 'lab', 'Lab collects the sample and releases the report', 'Move the order through sample, result and verification. The report reaches the doctor and the patient app.'],
  ['pharmacy', 'rx-queue', 'Pharmacy dispenses against the prescription', 'Stock comes down, the bill is raised, and the patient is told the medicines are ready.'],
  ['billing', 'b-today', 'Payment at the counter or in the app', 'Collect the due amount here, or open Bills in the patient app and pay by UPI.'],
  ['doctor', 'd-ipd', 'Admission, ward care and discharge', 'Open an in-patient to see vitals, the medicine chart, notes, the running bill and the tracked discharge. Ramesh Chauhan in GWM-02 belongs to the same family in the app.']
];
MODALS.guide = () => ({
  title: 'Guided demo: one patient, every department', size: 'wide',
  body: `<p class="muted">Each step opens the right login and screen. Keep the patient app docked on the right (the Patient app button in the top bar) to watch both sides change together.</p>
    <div class="steps mt12">${GUIDE.map((g, i) => `<div class="step"><span class="num" style="font-size:26px;width:26px;color:var(--brand);text-align:center">${i + 1}</span><div class="grow"><b>${esc(g[2])}</b><span>${esc(g[3])}</span></div><button class="btn sm" data-act="guideGo" data-i="${i}">Open as ${g[0] === 'patient' ? 'patient' : esc(ROLES[g[0]].label.toLowerCase())}</button></div>`).join('')}</div>`
});
