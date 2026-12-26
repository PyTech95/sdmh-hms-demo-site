'use strict';
/* Super admin: dashboard, staff, reports, notification rules, settings. */

function revToday() {
  const db = S.db, sum = k => db.invoices.filter(i => i.kind === k && i.paid && isToday(i.paidAt || i.t)).reduce((s, i) => s + i.paid, 0);
  const dep = db.admissions.reduce((s, a) => s + a.deposits.filter(d => isToday(d.t)).reduce((x, d) => x + d.amt, 0), 0);
  return { opd: sum('OPD'), lab: sum('Lab') + db.todayBase.lab, ph: sum('Pharmacy') + db.todayBase.ph, ipd: db.todayBase.ipd + dep };
}
const REV_KEYS = [{ k: 'opd', name: 'OPD', c: 'var(--brand)' }, { k: 'ipd', name: 'In-patient', c: 'var(--leaf)' }, { k: 'ph', name: 'Pharmacy', c: 'var(--sun)' }, { k: 'lab', name: 'Laboratory', c: 'var(--info)' }];
function avgWait() {
  const done = todaysAppts().filter(a => a.startedAt && a.checkedInAt);
  return done.length ? done.reduce((s, a) => s + Math.max(0, a.startedAt - a.checkedInAt), 0) / done.length : 0;
}
/* everything that needs someone's attention right now, most serious first */
function attention() {
  const db = S.db, out = [], now = NOW();
  db.labOrders.filter(l => l.critical && !l.seen && l.status === 'Released').forEach(l => { const r = labRows(l).find(x => x.flag && x.flag[0] === 'C'); out.push({ k: 'crit', ic: 'flask', t: `Critical result: ${r ? r.p.toLowerCase() + ' ' + r.v + ' ' + r.u : labTestNames(l)}`, s: `${P(l.pid).name}${l.admId ? ', ' + bedLabel(AD(l.admId).bed) : ''}. Released ${rel(l.releasedAt)}.`, act: l.admId ? `data-act="goAdm" data-id="${l.admId}" data-tab="orders"` : `data-act="go" data-view="patient" data-id="${l.pid}"` }); });
  db.admissions.filter(a => a.status !== 'Discharged' && !a.bed.startsWith('ICU')).forEach(a => { const n = news2(lastVit(a)); if (n.band !== 'low') out.push({ k: n.band === 'hi' ? 'crit' : 'warn', ic: 'activity', t: `NEWS2 score ${n.score} in ${bedLabel(a.bed)}`, s: `${P(a.pid).name}: ${n.text.toLowerCase()}. Vitals taken ${rel(lastVit(a).t)}.`, act: `data-act="goAdm" data-id="${a.id}"` }); });
  db.er.filter(e => e.triage === 'Red' && e.status !== 'Admitted' && e.status !== 'Discharged').forEach(e => out.push({ k: 'crit', ic: 'siren', t: 'Red triage in Emergency', s: `${e.name}: ${e.complaint}. Arrived ${rel(e.t)}.`, act: 'data-act="go" data-view="er"' }));
  const od = db.admissions.filter(a => a.status !== 'Discharged').flatMap(a => admTasks(a).filter(t => t.k === 'dose' && t.cls === 'crit'));
  if (od.length) out.push({ k: 'warn', ic: 'pill', t: `${od.length} dose${od.length > 1 ? 's' : ''} overdue on the wards`, s: od.slice(0, 2).map(t => bedLabel(AD(t.aid).bed) + ': ' + t.text).join('; '), act: isR('nurse') ? 'data-act="go" data-view="n-tasks"' : `data-act="goAdm" data-id="${od[0].aid}" data-tab="mar"` });
  db.claims.filter(c => c.status === 'Sent' && c.ptype === 'TPA').forEach(c => { const lim = c.stage === 'Final' ? 180 : 60, el = (now - c.t) / MIN; if (el > lim * 0.4) out.push({ k: el > lim ? 'crit' : 'warn', ic: 'shield', t: `${c.stage} approval waiting ${dur(now - c.t)}`, s: `${P(c.pid).name}, ${c.payer}. Insurer's limit is ${c.stage === 'Final' ? '3 hours' : '1 hour'}.`, act: 'data-act="go" data-view="claims"' }); });
  db.admReqs.filter(r => r.status === 'Requested').forEach(r => out.push({ k: r.ward === 'ICU' ? 'warn' : 'info', ic: 'bed', t: `Bed needed: ${r.ward === 'ICU' ? 'ICU' : 'ward'}`, s: `${P(r.pid).name}, from ${r.src}. Waiting ${dur(now - r.t)}.`, act: 'data-act="go" data-view="f-adm"' }));
  const out0 = db.items.filter(i => i.stock === 0), low = db.items.filter(i => i.stock > 0 && i.stock < i.reorder), exp = db.items.filter(i => i.exp - now < 30 * DAY);
  if (out0.length) out.push({ k: 'crit', ic: 'box', t: `Out of stock: ${out0.map(i => i.name).join(', ')}`, s: 'Raise or follow up the purchase order.', act: 'data-act="go" data-view="inventory"' });
  if (low.length || exp.length) out.push({ k: 'info', ic: 'box', t: `${low.length} medicines below reorder level, ${exp.length} expiring within 30 days`, s: low.slice(0, 3).map(i => i.name.split(' ').slice(0, 2).join(' ')).join(', '), act: 'data-act="go" data-view="inventory"' });
  const ord = { crit: 0, warn: 1, info: 2 };
  return out.sort((a, b) => ord[a.k] - ord[b.k]);
}
const attnRow = x => `<div class="li click" tabindex="0" ${x.act} style="align-items:flex-start"><span style="color:var(--${x.k === 'info' ? 'info' : x.k});margin-top:1px">${icon(x.ic, 17)}</span><div class="grow"><b>${esc(x.t)}</b><div class="small muted">${esc(x.s)}</div></div>${icon('chev', 14)}</div>`;

VIEWS['a-dash'] = () => {
  const db = S.db, ap = todaysAppts(), booked = ap.filter(a => !['Cancelled', 'No-show'].includes(a.status)).length, seen = ap.filter(a => a.status === 'Completed').length, waiting = ap.filter(a => a.status === 'Checked in').length;
  const occ = db.beds.filter(b => b.adm).length, icu = db.beds.filter(b => b.ward === 'ICU'), rev = revToday(), revTot = rev.opd + rev.ipd + rev.ph + rev.lab;
  const due = db.invoices.filter(i => i.status !== 'Paid'), dueAmt = due.reduce((s, i) => s + i.total - i.paid, 0), dcs = db.admissions.filter(a => a.status === 'Discharge in progress').length, dcd = db.admissions.filter(a => a.dischargedAt && isToday(a.dischargedAt)).length;
  const cl = db.claims.filter(c => c.status === 'Sent' || c.status === 'Query raised'), attn = attention(), nowH = new Date(NOW()).getHours();
  const byHour = {}; ap.forEach(a => { const h = +a.time.slice(0, 2); byHour[h] = (byHour[h] || 0) + 1; });
  const hours = Object.keys(byHour).map(Number).sort((a, b) => a - b);
  const hrItems = []; if (hours.length) for (let h = hours[0]; h <= hours[hours.length - 1]; h++) hrItems.push({ l: (h % 12 || 12) + (h < 12 ? ' am' : ' pm'), v: byHour[h] || 0, dim: h > nowH });
  const revRows = db.revHist.map(r => ({ l: DOW[new Date(r.t).getDay()], vals: { opd: r.opd / 1000, ipd: r.ipd / 1000, ph: r.ph / 1000, lab: r.lab / 1000 } })).concat([{ l: 'Today', vals: { opd: rev.opd / 1000, ipd: rev.ipd / 1000, ph: rev.ph / 1000, lab: rev.lab / 1000 } }]);
  const deptCnt = {}; ap.forEach(a => { const dn = DEPT(D(a.did).dept).name; deptCnt[dn] = (deptCnt[dn] || 0) + 1; });
  return {
    title: 'Hospital dashboard', sub: `${dDay(NOW())}. Figures change as staff and patients use the system.`,
    actions: `<button class="btn" data-act="go" data-view="reports">${icon('chart', 16)} Reports</button>`,
    body: `<div class="kpis k4">
        ${kpi('OPD patients today', booked, `${seen} seen, ${waiting} waiting now`, { view: 'appts' })}
        ${kpi('Admitted now', `${occ}<small>of ${db.beds.length} beds</small>`, Math.round(100 * occ / db.beds.length) + '% occupancy', { view: 'beds' })}
        ${kpi('ICU', `${icu.filter(b => b.adm).length}<small>of ${icu.length}</small>`, icu.filter(b => b.status === 'Available').length + ' bed free', { view: 'icu' })}
        ${kpi('Collected today', inr(revTot), 'OPD, pharmacy, lab and deposits', { view: 'invoices' })}
        ${kpi('Bills to collect', inr(dueAmt), due.length + (due.length === 1 ? ' bill due' : ' bills due'), { view: 'invoices', color: dueAmt ? 'warn' : '' })}
        ${kpi('Average OPD wait', dur(avgWait()), 'Check-in to consultation. Target 20 min', { view: 'queue' })}
        ${kpi('Discharges today', dcs + dcd, `${dcs} in progress, ${dcd} done`, { view: 'beds' })}
        ${kpi('Insurance approvals pending', cl.length, cl.length ? 'Oldest sent ' + rel(Math.min(...cl.map(c => c.t))) : 'None waiting', { view: 'claims', color: cl.length ? 'warn' : '' })}
      </div>
      <div class="grid g21 mt16"><div class="col g16">
        ${panel('Needs attention', attn.length ? attn.slice(0, 7).map(attnRow).join('') : `<div class="panel-b muted">Nothing needs attention right now.</div>`, { flush: true, actions: `<span class="small muted">${attn.length} open</span>` })}
        ${panel('Collections in the last 7 days (₹ thousand)', chartStack(revRows, REV_KEYS, { fmt: v => Math.round(v), label: 'Collections by day and department' }) + `<p class="hint mt4">Today's bar is the day so far.</p>`)}
        ${panel('OPD appointments by hour today', hrItems.length ? chartBars(hrItems, { color: 'var(--brand)', label: 'Appointments by hour' }) + `<p class="hint mt4">Lighter bars are hours still to come.</p>` : empty('No appointments today'))}
      </div><div class="col g16">
        ${panel('Beds by ward', hbars(db.wards.map(w => { const bs = db.beds.filter(b => b.ward === w.id), o = bs.filter(b => b.adm).length; return { l: w.name, v: o, note: 'of ' + bs.length, k: o === bs.length ? 'crit' : '' }; }), { max: 6 }), { actions: `<a href="#" class="small" data-act="go" data-view="beds">Bed board</a>` })}
        ${panel('OPD by department today', hbars(Object.entries(deptCnt).sort((a, b) => b[1] - a[1]).map(([l, v]) => ({ l, v, k: 'ind' }))))}
        ${panel('Latest activity', db.audit.slice(0, 7).map(x => `<div class="li" style="padding:7px 14px;align-items:flex-start"><div class="grow"><div>${esc(x.text)}</div><div class="tiny faint">${esc(x.who)}, ${esc(x.role)}, ${rel(x.t)}</div></div></div>`).join(''), { flush: true, actions: `<a href="#" class="small" data-act="setTab" data-key="set" data-val="audit" data-view="settings">Full log</a>` })}
      </div></div>`
  };
};
ACT.setTab = d => { S.tabs[d.key] = d.val; go(d.view); };

/* ---------- doctors and staff ---------- */
VIEWS.staff = () => {
  const db = S.db, tab = curTab('staff', 'docs'), load = d => todaysAppts(d.id).filter(a => !['Cancelled', 'No-show'].includes(a.status)).length;
  let body = '';
  if (tab === 'docs') body = `<div class="alert info mt16">${icon('info')}<div>The eight doctors, their qualifications and the departments are taken from the hospital website. Rooms, fees and timings are sample values. Visiting consultants are shown without names until the hospital adds them.</div></div>
    <div class="panel mt12">${table([
    { h: 'Doctor', c: d => `<div class="pt">${av(d.name, 'ind')}<div><b>${esc(d.name)}</b><span>${esc(d.qual) || (d.visiting ? 'Name to be added' : esc(d.focus))}</span></div></div>` },
    { h: 'Role', c: d => esc(d.role) + (d.focus && d.qual ? `<span class="sub">${esc(d.focus)}</span>` : '') }, { h: 'Department', c: d => esc(DEPT(d.dept).name) },
    { h: 'OPD room', c: d => d.opd ? esc(d.room) : '<span class="faint">Ward duty</span>' }, { h: 'Fee', c: d => d.fee ? inr(d.fee) : '', r: 1 },
    { h: 'OPD today', c: d => d.opd ? load(d) : '', r: 1 }, { h: 'In-patients', c: d => db.admissions.filter(a => a.did === d.id && a.status !== 'Discharged').length || '', r: 1 }
  ], db.doctors)}</div>`;
  if (tab === 'staff') body = `<div class="panel mt16">${table([
    { h: 'Name', c: s => `<div class="pt">${av(s.name)}<div><b>${esc(s.name)}</b><span>${esc(s.role)}</span></div></div>` }, { h: 'Department', c: s => esc(s.dept) }, { h: 'Shift', c: s => esc(s.shift) }, { h: 'Today', c: s => sp(s.status) }
  ], db.staff.filter(s => !s.real))}</div><p class="hint mt8">Staff names here are sample entries.</p>`;
  if (tab === 'roster') {
    const rmos = db.doctors.filter(d => d.rmo), code = ['M', 'M', 'E', 'N', 'Off', 'M', 'E'], days = [0, 1, 2, 3, 4, 5, 6].map(i => NOW() + i * DAY);
    body = `<div class="panel mt16"><div class="panel-h"><h3>Resident doctors, next 7 days</h3></div><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Doctor</th>${days.map(t => `<th>${DOW[new Date(t).getDay()]} ${new Date(t).getDate()}</th>`).join('')}</tr></thead><tbody>${rmos.map((d, r) => `<tr><td><b>${esc(d.name)}</b></td>${days.map((t, i) => { const c = code[(i + r * 2) % 7]; return `<td>${pill({ M: 'Morning', E: 'Evening', N: 'Night', Off: 'Off' }[c], c === 'Off' ? 'plain' : c === 'N' ? 'brand plain' : c === 'E' ? 'warn plain' : 'good plain')}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div></div><p class="hint mt8">Sample roster. Morning is 8 am to 2 pm, evening 2 pm to 8 pm, night 8 pm to 8 am.</p>`;
  }
  return {
    title: 'Doctors and staff', sub: `${db.doctors.filter(d => !d.visiting).length} doctors, ${db.doctors.filter(d => d.visiting).length} visiting slots, ${db.staff.filter(s => !s.real).length} other staff`,
    actions: `<button class="btn primary" data-act="openModal" data-name="staffAdd">${icon('plus', 16)} Add staff member</button>`,
    body: tabs('staff', [['docs', 'Doctors'], ['staff', 'Nursing and other staff'], ['roster', 'Duty roster']]) + body
  };
};
MODALS.staffAdd = () => ({
  title: 'Add staff member', form: 'staffAdd',
  body: `<div class="form-grid">${fi('Full name', 'name', '', { req: true })}${fs('Role', 'role', ['Staff nurse', 'ICU nurse', 'Front office executive', 'Pharmacist', 'Lab technician', 'Billing executive', 'Ward attendant', 'Housekeeping'])}${fs('Department', 'dept', ['General Ward (Male)', 'General Ward (Female)', 'ICU', 'Maternity ward', 'Emergency', 'Reception', 'Pharmacy', 'Laboratory', 'Billing', 'Housekeeping'])}${fs('Shift', 'shift', ['Morning', 'Evening', 'Night', 'General'])}</div><p class="hint mt12">A login is created for the role, with access limited to that role's screens.</p>`,
  foot: `<button type="button" class="btn" data-act="closeModal">Cancel</button><button class="btn primary" type="submit">Add staff member</button>`
});
FORM.staffAdd = d => {
  if (!d.name.trim()) { toast('Enter the name', 'warn'); return; }
  S.db.staff.push({ id: nid('ST'), name: d.name.trim(), role: d.role, dept: d.dept, shift: d.shift, status: 'Off duty', real: false });
  audit(`Added staff member ${d.name.trim()} (${d.role})`); S.modal = null; S.tabs.staff = 'staff'; toast('Staff member added', 'good', d.name.trim()); render();
};

/* ---------- reports ---------- */
VIEWS.reports = () => {
  const db = S.db, tab = curTab('rep', 'opd'), rev = revToday(), ap = todaysAppts(); let body = '';
  if (tab === 'opd') {
    const docs = db.doctors.filter(d => d.opd && todaysAppts(d.id).length);
    body = `<div class="grid g2 mt16">${panel('OPD visits, last 7 days', chartLine([{ name: 'Visits', c: 'var(--brand)', pts: db.revHist.map(r => ({ x: DOW[new Date(r.t).getDay()], y: r.visits })).concat([{ x: 'Today', y: ap.filter(a => !['Cancelled', 'No-show'].includes(a.status)).length }]) }], { area: true, min: 0, label: 'OPD visits by day' }))}
      ${panel('How patients booked today', hbars(['App', 'Front desk', 'Phone'].map(s => ({ l: s === 'App' ? 'Patient app' : s, v: ap.filter(a => a.src === s).length, k: 'ind' }))))}</div>
      <div class="panel mt16"><div class="panel-h"><h3>Doctor-wise OPD today</h3></div>${table([
      { h: 'Doctor', c: d => esc(docName(d)) }, { h: 'Booked', c: d => todaysAppts(d.id).length, r: 1 }, { h: 'Seen', c: d => todaysAppts(d.id).filter(a => a.status === 'Completed').length, r: 1 },
      { h: 'Waiting', c: d => waitingFor(d.id).length, r: 1 }, { h: 'Did not come', c: d => todaysAppts(d.id).filter(a => a.status === 'No-show').length, r: 1 },
      { h: 'Average consultation', c: d => { const x = todaysAppts(d.id).filter(a => a.doneAt); return x.length ? dur(x.reduce((s, a) => s + a.doneAt - a.startedAt, 0) / x.length) : ''; }, r: 1 }
    ], docs)}</div>`;
  }
  if (tab === 'ipd') {
    const live = db.admissions.filter(a => a.status !== 'Discharged'), alos = live.reduce((s, a) => s + dayOf(a), 0) / (live.length || 1), mix = {};
    live.forEach(a => { const k = a.payer.type === 'Self' ? 'Self-pay' : a.payer.type === 'PMJAY' ? 'Ayushman Bharat PM-JAY' : 'Insurance (cashless)'; mix[k] = (mix[k] || 0) + 1; });
    body = `<div class="kpis mt16">${kpi('Admitted now', live.length, 'of ' + db.beds.length + ' beds')}${kpi('Average stay so far', alos.toFixed(1) + '<small>days</small>', 'Patients now in hospital')}${kpi('Admissions, last 7 days', db.revHist.reduce((s, r) => s + r.adm, 0), 'Sample history')}${kpi('Discharges, last 7 days', db.revHist.reduce((s, r) => s + r.dis, 0), 'Sample history')}</div>
      <div class="grid g2 mt16">${panel('Admissions and discharges by day', chartStack(db.revHist.map(r => ({ l: DOW[new Date(r.t).getDay()], vals: { adm: r.adm, dis: r.dis } })), [{ k: 'adm', name: 'Admissions', c: 'var(--brand)' }, { k: 'dis', name: 'Discharges', c: 'var(--leaf)' }], { label: 'Admissions and discharges' }))}
      ${panel('Who pays for current in-patients', hbars(Object.entries(mix).map(([l, v]) => ({ l, v }))))}</div>`;
  }
  if (tab === 'rev') {
    const rows = db.revHist.map(r => ({ l: DOW[new Date(r.t).getDay()], vals: { opd: r.opd / 1000, ipd: r.ipd / 1000, ph: r.ph / 1000, lab: r.lab / 1000 } })).concat([{ l: 'Today', vals: { opd: rev.opd / 1000, ipd: rev.ipd / 1000, ph: rev.ph / 1000, lab: rev.lab / 1000 } }]);
    const modes = {}; db.invoices.filter(i => isToday(i.t) && i.mode).forEach(i => modes[i.mode] = (modes[i.mode] || 0) + i.paid);
    body = `<div class="grid g21 mt16">${panel('Collections by department (₹ thousand)', chartStack(rows, REV_KEYS, { fmt: v => Math.round(v), label: 'Collections by day' }))}
      <div class="col g16">${panel('Today so far', kv(REV_KEYS.map(k => [k.name, inr(rev[k.k])]).concat([['Total', `<b>${inr(rev.opd + rev.ipd + rev.ph + rev.lab)}</b>`]])))}${panel('How itemised bills were paid today', hbars(Object.entries(modes).map(([l, v]) => ({ l, v, k: 'ind' })), { fmt: inr }))}</div></div>`;
  }
  if (tab === 'ph') {
    const val = db.items.map(i => ({ i, v: i.stock * i.mrp })).sort((a, b) => b.v - a.v);
    body = `<div class="grid g2 mt16">${panel('Stock value at MRP, top 8', hbars(val.slice(0, 8).map(x => ({ l: x.i.name, v: x.v, k: 'ind' })), { fmt: inr }), { actions: `<span class="small muted">Total ${inr(val.reduce((s, x) => s + x.v, 0))}</span>` })}
      ${panel('Expiring within 60 days', table([{ h: 'Medicine', c: i => esc(i.name) }, { h: 'Batch', c: i => i.batch }, { h: 'Expiry', c: i => dFull(i.exp) }, { h: 'Stock', c: i => i.stock, r: 1 }], db.items.filter(i => i.exp - NOW() < 60 * DAY), { empty: 'Nothing expiring soon' }), { flush: true })}</div>`;
  }
  if (tab === 'q') {
    const fb = db.feedback, w = avgWait();
    const rows = [
      ['OPD waiting time', w ? dur(w) : 'No data yet', 'Under 20 min', w && w <= 20 * MIN ? 'good' : 'warn', 'Live, from today\'s check-in and consultation times'],
      ['Discharge time', '2 h 35 min', 'Under 3 hours', 'good', 'Sample monthly figure'], ['Lab report time, routine tests', '2 h 10 min', 'Under 3 hours', 'good', 'Sample monthly figure'],
      ['Medicine doses given on time', '96%', '95% or more', 'good', 'Sample monthly figure'], ['Medication errors reported', '2', 'All reported and reviewed', 'warn', 'Sample monthly figure'],
      ['Patient falls', '0', 'Zero', 'good', 'Sample monthly figure'], ['Hand hygiene compliance', '88%', '90% or more', 'warn', 'Sample audit figure'],
      ['Return to hospital within 30 days', '3.1%', 'Under 5%', 'good', 'Sample monthly figure'], ['Patient feedback', fb.length ? (fb.reduce((s, f) => s + f.stars, 0) / fb.length).toFixed(1) + ' of 5' : '4.4 of 5', '4 or more', 'good', fb.length ? 'Live, from ' + fb.length + ' app response(s)' : 'Sample figure, updates with app feedback']
    ];
    body = `<div class="panel mt16">${table([{ h: 'Quality indicator', c: r => `<b>${r[0]}</b><span class="sub">${r[4]}</span>` }, { h: 'This month', c: r => r[1], r: 1 }, { h: 'Target', c: r => r[2] }, { h: '', c: r => pill(r[3] === 'good' ? 'On target' : 'Watch', r[3]) }], rows)}</div><p class="hint mt8">These are the indicators NABH assessors usually ask for. The live system fills them from daily work, with no separate registers.</p>`;
  }
  return { title: 'Reports', sub: 'Live figures come from today\'s work in the demo. Earlier days are sample history.', body: tabs('rep', [['opd', 'OPD'], ['ipd', 'In-patients'], ['rev', 'Collections'], ['ph', 'Pharmacy'], ['q', 'Quality']]) + body };
};

/* ---------- notification rules ---------- */
VIEWS.notif = () => {
  const db = S.db, sw = (t, c) => `<button class="switch ${t.ch[c] ? 'on' : ''}" role="switch" aria-checked="${t.ch[c]}" aria-label="${esc(t.name)} by ${CH_NAME[c]}" data-act="trigCh" data-id="${t.id}" data-ch="${c}"></button>`;
  const who = n => n.to.startsWith('pat:') ? P(n.to.slice(4)).name : n.to.startsWith('doc:') ? D(n.to.slice(4)).name : ROLES[n.to.slice(5)] ? ROLES[n.to.slice(5)].label : n.to;
  return {
    title: 'Notifications', sub: 'Choose what is sent, to whom and by which channel. Changes apply at once.',
    body: `<div class="grid g21"><div>${panel('Automatic alerts', table([
      { h: 'Alert', c: t => `<b>${esc(t.name)}</b><span class="sub">${esc(t.when)}</span>` }, { h: 'Goes to', c: t => esc(t.aud) },
      { h: 'App', c: t => sw(t, 'app') }, { h: 'SMS', c: t => sw(t, 'sms') }, { h: 'WhatsApp', c: t => sw(t, 'wa') },
      { h: 'On', c: t => `<button class="switch ${t.on ? 'on' : ''}" role="switch" aria-checked="${t.on}" aria-label="${esc(t.name)} on or off" data-act="trigOn" data-id="${t.id}"></button>` }
    ], db.triggers), { flush: true })}</div>
      <div>${panel('Sent in this session', db.notifs.slice(0, 14).map(n => `<div class="li" style="align-items:flex-start;padding:8px 14px"><div class="grow"><b>${esc(n.title)}</b><div class="small muted">To ${esc(who(n))}, ${rel(n.t)}</div></div><div class="row g4 wrap" style="justify-content:flex-end;max-width:120px">${n.ch.map(c => pill(c, 'plain')).join('')}</div></div>`).join(''), { flush: true })}
      <p class="hint mt8">In the demo, SMS and WhatsApp are shown as labels only. The live system sends them through an approved SMS route and the WhatsApp Business API.</p></div></div>`
  };
};
ACT.trigCh = d => { const t = S.db.triggers.find(x => x.id === d.id); t.ch[d.ch] = !t.ch[d.ch]; audit(`Changed alert channels for "${t.name}"`); render(); };
ACT.trigOn = d => { const t = S.db.triggers.find(x => x.id === d.id); t.on = !t.on; audit(`Turned ${t.on ? 'on' : 'off'} alert "${t.name}"`); render(); };

/* ---------- settings ---------- */
const PERM_MODS = ['Patient registration', 'Appointments and tokens', 'Consultation and prescription', 'In-patient chart', 'Medicine chart', 'Lab results', 'Pharmacy stock', 'Bills and payments', 'Insurance desk', 'Reports', 'Settings'];
const PERM = { 'Super admin': 'FFFFFFFFFFF', Doctor: 'VVFFVVNNNVN', Nurse: 'VVVFFVNNNNN', 'Front desk': 'FFNVNNNFVNN', Pharmacy: 'NNVNVNFFNVN', Laboratory: 'NNNNNFNVNVN', Billing: 'VVNVNNNFFVN' };
const INTEG = [
  ['ABDM: ABHA and Scan and Share', 'Patients scan a QR at the counter and their ABHA details fill the registration form. Records link to their health account.'],
  ['WhatsApp Business and SMS', 'Appointment, token, report and bill messages on approved templates.'],
  ['UPI and card payments', 'Pay-now links in the app and a QR at the counter, matched to the bill automatically.'],
  ['Lab analysers', 'Results flow in from the machines, so there is no typing and no transcription error.'],
  ['Bedside monitors and ventilators', 'ICU readings arrive on the chart every minute through a device gateway.'],
  ['Insurance and TPA portals', 'Pre-authorisation and final bills are submitted from the insurance desk with documents attached.'],
  ['Accounting export', 'Daily collection and purchase entries export to the accountant\'s software.'],
  ['Biometric attendance', 'Staff attendance feeds the duty roster and payroll.']
];
VIEWS.settings = () => {
  const db = S.db, H = S.hospital, tab = curTab('set', 'prof'); let body = '';
  if (tab === 'prof') body = `<div class="grid g21 mt16"><form class="card pad" data-form="profile" novalidate><div class="form-grid">${fi('Hospital name', 'name', H.name, { full: true })}${fi('Name in Hindi', 'hi', H.hi, { full: true })}${fi('Tagline', 'tagline', H.tagline, { full: true })}${fi('Address', 'address', H.address, { full: true })}${fi('Landmark', 'landmark', H.landmark)}${fi('Phone numbers', 'phone', H.phone)}${fi('Email', 'email', H.email)}${fi('Website', 'web', H.web)}</div><div class="row mt16"><button class="btn primary" type="submit">Save hospital details</button><span class="hint">Used on prescriptions, reports, bills and in the patient app.</span></div></form>
      <div class="col g16">${panel('Logo', `<div class="logo-plate" style="width:200px;border:1px solid var(--line)"><img src="assets/logo.png" alt="${esc(H.name)} logo"></div><p class="hint mt8">Logo supplied by the hospital. Green and indigo from it are used across the system.</p>`)}${panel('Demo data', `<p class="small muted">Start again with the original sample patients, beds and stock.</p><button class="btn danger mt8" data-act="openModal" data-name="resetAsk">Reset demo data</button>`)}</div></div>`;
  if (tab === 'dept') body = `<div class="grid g2 mt16">${panel('Departments', db.depts.map(d => `<div class="li" style="padding:8px 14px"><div class="grow"><b>${esc(d.name)}</b> <span class="muted" lang="hi">${d.hi}</span></div><span class="small muted">${db.doctors.filter(x => x.dept === d.id).length} doctor(s)</span></div>`).join(''), { flush: true })}
      ${panel('Wards and bed rates', table([{ h: 'Ward', c: w => esc(w.name) }, { h: 'Beds', c: w => w.n, r: 1 }, { h: 'Rate a day', c: w => inr(w.rate), r: 1 }], db.wards) + `<div class="panel-b"><p class="hint">Sample bed count and rates. Test and consultation rates are under Rate list in the billing login.</p></div>`, { flush: true })}</div>`;
  if (tab === 'perm') body = `<div class="panel mt16"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Screen</th>${Object.keys(PERM).map(r => `<th>${r}</th>`).join('')}</tr></thead><tbody>${PERM_MODS.map((m, i) => `<tr><td><b>${m}</b></td>${Object.values(PERM).map(p => `<td>${p[i] === 'F' ? pill('Full', 'good plain') : p[i] === 'V' ? pill('View', 'plain') : '<span class="faint">No access</span>'}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div><p class="hint mt8">Each login sees only its own menu. The administrator can change any cell in the live system, and every change is written to the audit log.</p>`;
  if (tab === 'int') body = `<div class="panel mt16">${INTEG.map(x => `<div class="li" style="align-items:flex-start"><div class="grow"><b>${x[0]}</b><div class="small muted">${x[1]}</div></div>${pill('Sample data in demo', 'plain')}</div>`).join('')}</div><p class="hint mt8">Each connection is switched on during implementation once the hospital's accounts and devices are available.</p>`;
  if (tab === 'audit') body = `<div class="panel mt16">${table([{ h: 'When', c: x => `<span class="nowrap">${dWhen(x.t)}</span>` }, { h: 'Who', c: x => esc(x.who) }, { h: 'Login', c: x => esc(x.role) }, { h: 'What', c: x => esc(x.text) }], db.audit.slice(0, 80))}</div>`;
  return { title: 'Settings', sub: 'Hospital details, departments, access and connections.', body: tabs('set', [['prof', 'Hospital details'], ['dept', 'Departments and wards'], ['perm', 'Roles and access'], ['int', 'Connections'], ['audit', 'Audit log', db.audit.length]]) + body };
};
FORM.profile = d => {
  if (!d.name.trim()) { toast('Hospital name cannot be empty', 'warn'); return; }
  Object.assign(S.hospital, { name: d.name.trim(), hi: d.hi.trim(), tagline: d.tagline.trim(), address: d.address.trim(), landmark: d.landmark.trim(), phone: d.phone.trim(), email: d.email.trim(), web: d.web.trim() });
  audit('Updated hospital details'); toast('Hospital details saved', 'good', 'Documents and the patient app now show the new details.'); render();
};
MODALS.resetAsk = () => ({ title: 'Reset demo data?', size: 'narrow', body: `<p>Everything done in this session will be cleared and the original sample data will load again.</p>`, foot: `<button class="btn" data-act="closeModal">Keep my changes</button><button class="btn danger" data-act="resetDemo">Reset demo data</button>` });
ACT.resetDemo = () => { const role = S.role; S.seq = 7000; initClock(); seedDB(); S.modal = null; S.draft = null; S.tabs = {}; S.filters = {}; S.pa.stack = []; S.pa.tab = 'home'; S.pa.pid = 'P1001'; S.pa.book = null; S.pa.sheet = null; setRole(role); toast('Demo data reset'); };
