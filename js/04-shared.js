'use strict';
/* Screens shared by several logins: patient record, bed board, in-patient chart, ICU, emergency,
   OT list, token board, and the printed-document previews. */

const curAdm = pid => S.db.admissions.find(a => a.pid === pid && a.status !== 'Discharged');
const dayOf = a => Math.max(1, Math.ceil(((a.dischargedAt || NOW()) - a.t0) / DAY));
const wardOf = a => WARD(a.bed.split('-')[0]);
const mapOf = v => Math.round((v.sbp + 2 * v.dbp) / 3);
const FLAG_TXT = { H: 'High', L: 'Low', CH: 'Critical high', CL: 'Critical low' };
const DOC_NOTE = `<p class="hint mt8">Demo preview. The live system prints this on the hospital letterhead and sends a PDF to the patient app.</p>`;
const docHead = () => `<div class="doc-h"><img src="assets/logo.png" alt=""><div><b>${esc(S.hospital.name)}</b><span>${esc(S.hospital.address)}</span><span>${esc(S.hospital.phone)}, ${esc(S.hospital.email)}</span></div></div>`;
function logAccess(pid, what) {
  if (!S.role || S.role === 'patient') return;
  const key = pid + S.role + what; if (S.lastAccess === key) return; S.lastAccess = key;
  S.db.access.unshift({ pid, t: NOW(), who: userName(), role: ROLES[S.role].label, what });
}
const notifyFamily = (a, title, body) => notifyT('ipd_family', 'pat:' + a.pid, title, body);

/* ---------- documents ---------- */
function rxDocHTML(e) {
  const p = P(e.pid), d = D(e.did), v = e.vitals;
  return `<div class="doc">${docHead()}
    <div class="meta"><div><b>${esc(p.name)}</b>, ${p.age} y, ${p.sex}</div><div class="tr">Date: ${dFull(e.t)}</div><div>UHID ${p.uhid}</div><div class="tr">${esc(d.name)}${d.qual ? ', ' + esc(d.qual) : ''}</div></div>
    ${p.allergies.length ? `<p class="mt8" style="color:#C3262B"><b>Allergy:</b> ${esc(p.allergies.join(', '))}</p>` : ''}
    ${v ? `<h4>Vitals</h4><p>BP ${v.sbp}/${v.dbp} mmHg, pulse ${v.hr} per minute, temperature ${v.temp} °C, SpO₂ ${v.spo2}%${v.wt ? `, weight ${v.wt} kg` : ''}</p>` : ''}
    <h4>Complaints</h4><p>${esc(e.cc) || 'Not recorded'}</p>
    ${e.exam ? `<h4>Examination</h4><p>${esc(e.exam)}</p>` : ''}
    <h4>Diagnosis</h4><p>${e.dx.map(x => esc(x.name) + ' (' + x.code + ')').join('; ') || 'Not recorded'}</p>
    ${e.rx.length ? `<div class="rx" style="margin-top:14px">℞</div><table><thead><tr><th>Medicine</th><th>Dose</th><th>When</th><th>Days</th><th>Instructions</th></tr></thead><tbody>${e.rx.map(r => `<tr><td>${esc(r.name)}</td><td>${esc(r.dose)}</td><td>${FREQ_TXT[r.freq] || esc(r.freq)}</td><td>${esc(r.days)}</td><td>${esc(r.note)}</td></tr>`).join('')}</tbody></table>` : ''}
    ${e.tests.length ? `<h4>Tests advised</h4><p>${e.tests.map(c => esc(TEST(c).name)).join(', ')}</p>` : ''}
    ${e.advice ? `<h4>Advice</h4><p>${esc(e.advice)}</p>` : ''}
    ${e.fu ? `<h4>Follow-up</h4><p>After ${e.fu} days, on ${dFull(e.t + e.fu * DAY)}</p>` : ''}
    <div class="sign"><b>${esc(d.name)}</b><br>${esc(d.role)}<br><span style="color:#4A6055">Signed digitally, ${tHM(e.t)}</span></div>
  </div>`;
}
function labDocHTML(lo) {
  const p = P(lo.pid), d = D(lo.did), rows = labRows(lo); let cur = '', body = '';
  rows.forEach(r => {
    if (r.report) { body += `<h4>${esc(r.test)}</h4><p><b>Findings:</b> ${esc(r.findings)}</p><p><b>Impression:</b> ${esc(r.impression)}</p>`; return; }
    if (r.test !== cur) { if (cur) body += '</tbody></table>'; cur = r.test; body += `<h4>${esc(r.test)}</h4><table><thead><tr><th>Test</th><th>Result</th><th>Unit</th><th>Normal range</th><th></th></tr></thead><tbody>`; }
    body += `<tr><td>${esc(r.p)}</td><td class="${r.flag ? (r.flag.includes('L') ? 'flag-l' : 'flag-h') : ''}">${esc(r.v)}</td><td>${esc(r.u)}</td><td>${esc(r.ref)}</td><td class="${r.flag ? (r.flag.includes('L') ? 'flag-l' : 'flag-h') : ''}">${FLAG_TXT[r.flag] || ''}</td></tr>`;
  });
  if (cur) body += '</tbody></table>';
  return `<div class="doc">${docHead()}
    <div class="meta"><div><b>${esc(p.name)}</b>, ${p.age} y, ${p.sex}</div><div class="tr">Sample ID: ${lo.sampleId || 'Not collected'}</div><div>UHID ${p.uhid}</div><div class="tr">Referred by ${esc(docName(d))}</div><div>Ordered: ${dWhen(lo.t)}</div><div class="tr">${lo.releasedAt ? 'Reported: ' + dWhen(lo.releasedAt) : 'Not yet released'}</div></div>
    ${body || '<p class="mt8">Results are not entered yet.</p>'}
    <div class="foot"><span>Verified by Deepak Negi, Senior Lab Technician (sample name)</span><span>${lo.id}</span></div></div>`;
}
function invDocHTML(inv) {
  const p = P(inv.pid);
  return `<div class="doc">${docHead()}
    <div class="meta"><div><b>${esc(p.name)}</b>, ${p.age} y, ${p.sex}</div><div class="tr">${inv.status === 'Paid' ? 'Receipt' : 'Bill'} no. ${inv.id}</div><div>UHID ${p.uhid}</div><div class="tr">${dWhen(inv.t)}</div></div>
    <table style="margin-top:12px"><thead><tr><th>Particulars</th><th style="text-align:right">Qty</th><th style="text-align:right">Rate</th><th style="text-align:right">Amount</th></tr></thead><tbody>${inv.items.map(i => `<tr><td>${esc(i.d)}</td><td style="text-align:right">${i.q}</td><td style="text-align:right">${inr(i.r)}</td><td style="text-align:right">${inr(i.q * i.r)}</td></tr>`).join('')}
    <tr><td colspan="3" style="text-align:right"><b>Total</b></td><td style="text-align:right"><b>${inr(inv.total)}</b></td></tr>
    <tr><td colspan="3" style="text-align:right">Paid${inv.mode ? ' by ' + inv.mode : ''}</td><td style="text-align:right">${inr(inv.paid)}</td></tr>
    <tr><td colspan="3" style="text-align:right"><b>Balance</b></td><td style="text-align:right"><b>${inr(inv.total - inv.paid)}</b></td></tr></tbody></table>
    <div class="foot"><span>Sample rates for demonstration</span><span>${inv.kind} bill</span></div></div>`;
}
function dcDocHTML(a) {
  const p = P(a.pid), d = D(a.did), s = a.dc.summary;
  return `<div class="doc">${docHead()}<h4 style="font-size:15px;margin-top:12px">Discharge summary</h4>
    <div class="meta"><div><b>${esc(p.name)}</b>, ${p.age} y, ${p.sex}</div><div class="tr">IP no. ${a.id}</div><div>UHID ${p.uhid}</div><div class="tr">Bed ${bedLabel(a.bed)}, ${esc(wardOf(a).name)}</div><div>Admitted: ${dWhen(a.t0)}</div><div class="tr">${a.dischargedAt ? 'Discharged: ' + dWhen(a.dischargedAt) : 'Discharge in progress'}</div></div>
    <h4>Diagnosis</h4><p>${esc(a.dx)} (${a.icd})</p>
    <h4>Course in hospital</h4><p>${esc(s.course)}</p>
    <h4>Condition at discharge</h4><p>Stable. Afebrile, taking orally, vitals within acceptable limits.</p>
    ${s.meds.length ? `<h4>Medicines to continue</h4><table><thead><tr><th>Medicine</th><th>Dose</th><th>When</th><th>Days</th><th>Instructions</th></tr></thead><tbody>${s.meds.map(r => `<tr><td>${esc(r.name)}</td><td>${esc(r.dose)}</td><td>${FREQ_TXT[r.freq] || esc(r.freq)}</td><td>${esc(r.days)}</td><td>${esc(r.note)}</td></tr>`).join('')}</tbody></table>` : ''}
    <h4>Advice</h4><p>${esc(s.advice)}</p>
    <h4>Follow-up</h4><p>After ${s.fu} days in ${esc(DEPT(d.dept).name)} OPD with ${esc(d.name)}. In an emergency, call ${esc(S.hospital.phone.split(',')[0])}.</p>
    <div class="sign"><b>${esc(d.name)}</b><br>${esc(d.role)}</div></div>`;
}
MODALS.rxDoc = d => ({ title: 'Prescription', size: 'wide', body: rxDocHTML(ENC(d.id)) + DOC_NOTE });
MODALS.labDoc = d => ({ title: 'Lab report', size: 'wide', body: labDocHTML(LAB(d.id)) + DOC_NOTE });
MODALS.invDoc = d => ({ title: INV(d.id).status === 'Paid' ? 'Receipt' : 'Bill', size: 'wide', body: invDocHTML(INV(d.id)) + DOC_NOTE });
MODALS.dcDoc = d => ({ title: 'Discharge summary', size: 'wide', body: dcDocHTML(AD(d.id)) + DOC_NOTE });

/* ---------- patients ---------- */
VIEWS.patients = () => {
  const q = curF('pq').trim().toLowerCase(), f = curF('pf', 'all');
  let rows = S.db.patients.filter(p => !q || p.name.toLowerCase().includes(q) || p.uhid.toLowerCase().includes(q));
  if (f === 'ipd') rows = rows.filter(p => curAdm(p.id));
  if (f === 'today') rows = rows.filter(p => todaysAppts().some(a => a.pid === p.id));
  if (f === 'ins') rows = rows.filter(p => p.ins);
  const last = p => S.db.encounters.filter(e => e.pid === p.id).sort((a, b) => b.t - a.t)[0];
  return {
    title: 'Patients', sub: `${S.db.patients.length} registered patients in the sample data`,
    actions: isR('desk', 'admin') ? `<button class="btn primary" data-act="openModal" data-name="register">${icon('plus', 16)} Register patient</button>` : '',
    body: `<div class="row wrap g12" style="margin-bottom:12px">${searchBox('pq', 'Search by name or UHID', 300)}${chipsF('pf', [['all', 'All'], ['today', 'Visiting today'], ['ipd', 'Admitted'], ['ins', 'Insured']])}</div>
      <div class="panel">${table([
      { h: 'Patient', c: p => ptCell(p) }, { h: 'Phone', c: p => `<span class="tn nowrap">${p.phone}</span>` }, { h: 'Area', c: p => esc(p.area) },
      { h: 'Alerts', c: p => (p.allergies.map(a => pill('Allergy: ' + a, 'crit')).join(' ') + ' ' + p.conditions.slice(0, 2).map(c => pill(c, 'plain')).join(' ')) || '<span class="faint">None</span>' },
      { h: 'Payer', c: p => p.ins ? esc(p.ins.payer) : 'Self-pay' }, { h: 'Last visit', c: p => { const e = last(p); return e ? dShort(e.t) : '<span class="faint">New</span>'; } },
      { h: 'Now', c: p => { const a = curAdm(p.id); if (a) return pill('Admitted ' + bedLabel(a.bed), 'brand'); const ap = todaysAppts().find(x => x.pid === p.id); return ap ? sp(ap.status) : ''; } }
    ], rows.slice(0, 60), { row: p => `data-act="go" data-view="patient" data-id="${p.id}"`, empty: 'No patient matches this search', emptyHint: 'Check the spelling, or register a new patient.' })}</div>`
  };
};
VIEWS.patient = prm => {
  const p = P(prm.id); if (!p) return { title: 'Patient not found', body: empty('This patient record is not available') };
  logAccess(p.id, 'Opened patient record');
  const db = S.db, a = curAdm(p.id), encs = db.encounters.filter(e => e.pid === p.id).sort((x, y) => y.t - x.t), labs = db.labOrders.filter(l => l.pid === p.id).sort((x, y) => y.t - x.t);
  const invs = db.invoices.filter(i => i.pid === p.id).sort((x, y) => y.t - x.t), appts = db.appts.filter(x => x.pid === p.id && x.ms > NOW() - HR && ['Booked', 'Checked in', 'In consultation'].includes(x.status)).sort((x, y) => x.ms - y.ms);
  const tab = curTab('pt', 'sum');
  const events = [
    ...encs.map(e => ({ t: e.t, c: 'g', h: `Consultation with ${esc(D(e.did).name)}`, s: esc(e.dx.map(x => x.name).join(', ') || e.cc) })),
    ...labs.filter(l => l.releasedAt).map(l => ({ t: l.releasedAt, c: labAbn(l).length ? 'w' : '', h: 'Report released: ' + esc(labTestNames(l)), s: labAbn(l).length ? labAbn(l).length + ' value(s) outside the normal range' : 'All values in range' })),
    ...db.admissions.filter(x => x.pid === p.id).map(x => ({ t: x.t0, c: 'c', h: 'Admitted to ' + bedLabel(x.bed), s: esc(x.dx) })),
    ...invs.filter(i => i.paid).map(i => ({ t: i.t, c: '', h: `Paid ${inr(i.paid)} for ${i.kind.toLowerCase()} bill`, s: i.mode || '' }))
  ].sort((x, y) => y.t - x.t).slice(0, 9);
  const hbPts = labs.filter(l => l.results && l.results.CBC).map(l => ({ t: l.releasedAt || l.t, y: parseFloat(l.results.CBC[0].v) })).sort((x, y) => x.t - y.t);
  let body = '';
  if (tab === 'sum') body = `<div class="grid g21 mt16"><div class="col g16">
      ${panel('Recent activity', events.length ? `<div class="tl">${events.map(e => `<div class="tl-i ${e.c}"><div class="when">${dWhen(e.t)}</div><b>${e.h}</b><div class="small muted">${e.s}</div></div>`).join('')}</div>` : empty('No visits yet', 'This patient was registered recently.'))}
    </div><div class="col g16">
      ${panel('Details', kv([['Phone', p.phone], ['Area', esc(p.area) + ', New Delhi'], ['Blood group', p.blood], ['Registered', dFull(p.since)], p.kin ? ['Next of kin', esc(p.kin)] : null, ['ABHA', p.abha ? p.abha + ' ' + pill('Linked', 'good') : 'Not linked'], ['Payer', p.ins ? esc(p.ins.payer) + ', policy ' + p.ins.policy : 'Self-pay']]))}
      ${panel('Upcoming appointments', appts.length ? appts.map(x => `<div class="li" style="padding:8px 0"><div class="grow"><b>${dWhen(x.ms)}</b><div class="small muted">${esc(docName(D(x.did)))}, ${x.type === 'Video' ? 'video consult' : esc(D(x.did).room)}</div></div>${sp(x.status)}</div>`).join('') : `<span class="muted">None booked.</span>`)}
    </div></div>`;
  if (tab === 'visits') body = `<div class="panel mt16">${table([
    { h: 'Date', c: e => `<span class="nowrap">${dFull(e.t)}</span>` }, { h: 'Doctor', c: e => esc(D(e.did).name) }, { h: 'Diagnosis', c: e => esc(e.dx.map(x => x.name).join(', ')) + `<span class="sub">${esc(e.cc)}</span>` },
    { h: 'Medicines', c: e => e.rx.length, r: 1 }, { h: 'Tests', c: e => e.tests.length, r: 1 }, { h: '', cls: 'act', c: e => `<button class="btn sm" data-act="openModal" data-name="rxDoc" data-id="${e.id}">${icon('file', 14)} Prescription</button>` }
  ], encs, { empty: 'No consultations recorded' })}</div>`;
  if (tab === 'labs') body = `${hbPts.length > 1 ? `<div class="mt16">${panel('Haemoglobin trend (g/dL)', chartLine([{ name: 'Haemoglobin', c: 'var(--brand)', pts: hbPts.map(x => ({ x: dShort(x.t), y: x.y })) }], { h: 150, dec: 1, band: [12, 16], area: true, label: 'Haemoglobin over time' }) + `<p class="hint">Shaded band is the normal range, 12 to 16 g/dL.</p>`)}</div>` : ''}
    <div class="panel mt16">${table([
    { h: 'Ordered', c: l => `<span class="nowrap">${dWhen(l.t)}</span>` }, { h: 'Tests', c: l => esc(labTestNames(l)) }, { h: 'Status', c: l => sp(l.status) },
    { h: 'Result', c: l => l.status !== 'Released' ? '<span class="faint">Awaited</span>' : labHasCrit(l) ? pill('Critical value', 'crit') : labAbn(l).length ? pill(labAbn(l).length + ' out of range', 'warn') : pill('In range', 'good') },
    { h: '', cls: 'act', c: l => l.results ? `<button class="btn sm" data-act="openModal" data-name="labDoc" data-id="${l.id}">${icon('file', 14)} Report</button>` : '' }
  ], labs, { empty: 'No tests ordered' })}</div>`;
  if (tab === 'bills') body = `<div class="panel mt16">${table([
    { h: 'Date', c: i => `<span class="nowrap">${dWhen(i.t)}</span>` }, { h: 'Bill', c: i => i.id + `<span class="sub">${i.kind}</span>` }, { h: 'Amount', c: i => inr(i.total), r: 1 }, { h: 'Status', c: i => sp(i.status) + (i.mode ? ` <span class="small muted">${i.mode}</span>` : '') },
    { h: '', cls: 'act', c: i => `<button class="btn sm" data-act="openModal" data-name="invDoc" data-id="${i.id}">View</button>${i.status !== 'Paid' && isR('billing', 'desk', 'admin') ? ` <button class="btn sm primary" data-act="openModal" data-name="pay" data-id="${i.id}">Collect</button>` : ''}` }
  ], invs, { empty: 'No bills yet' })}</div>`;
  if (tab === 'access') body = `<div class="panel mt16"><div class="panel-b"><p class="muted">Every time a staff member opens this record it is logged. The patient sees the same list in the app under Privacy.</p></div>${table([
    { h: 'When', c: x => `<span class="nowrap">${dWhen(x.t)}</span>` }, { h: 'Who', c: x => esc(x.who) }, { h: 'Role', c: x => esc(x.role) }, { h: 'What', c: x => esc(x.what) }
  ], db.access.filter(x => x.pid === p.id), { empty: 'No access recorded' })}</div>`;
  return {
    title: p.name, back: ['patients', 'All patients'], sub: `${p.age} years, ${p.sex === 'M' ? 'male' : 'female'}, UHID ${p.uhid}`,
    actions: (isR('desk', 'admin') ? `<button class="btn primary" data-act="openModal" data-name="book" data-pid="${p.id}">${icon('calendar', 16)} Book appointment</button>` : '') + (isR('desk', 'admin') && !a ? `<button class="btn" data-act="openModal" data-name="admit" data-pid="${p.id}">${icon('bed', 16)} Admit</button>` : ''),
    body: `${a ? `<div class="alert info" style="margin-bottom:12px">${icon('bed')}<div class="grow">Admitted in <b>${bedLabel(a.bed)}</b>, ${esc(wardOf(a).name)}, under ${esc(D(a.did).name)} since ${dWhen(a.t0)}.</div><button class="btn sm" data-act="goAdm" data-id="${a.id}">Open in-patient chart</button></div>` : ''}
      ${p.allergies.length || p.conditions.length ? `<div class="row wrap" style="margin-bottom:12px">${p.allergies.map(x => pill('Allergy: ' + x, 'crit')).join('')}${p.conditions.map(x => pill(x, 'plain')).join('')}</div>` : ''}
      ${tabs('pt', [['sum', 'Summary'], ['visits', 'Visits', encs.length], ['labs', 'Lab reports', labs.length], ['bills', 'Bills', invs.length], ['access', 'Access log']])}${body}`
  };
};

/* ---------- bed board ---------- */
function bedTile(b) {
  const a = b.adm && AD(b.adm);
  if (a) {
    const p = P(a.pid), n = b.ward === 'ICU' ? null : news2(lastVit(a)), dcs = a.status === 'Discharge in progress';
    return `<button class="bed ${dcs ? 'dc' : n && n.band !== 'low' ? 'alert' : 'occ'}" data-act="goAdm" data-id="${a.id}" aria-label="Bed ${bedLabel(b.id)}, ${esc(p.name)}"><span class="no">${bedLabel(b.id)}</span><span class="nm">${esc(p.name)}</span><span class="mt">${p.age} ${p.sex}, day ${dayOf(a)}</span><span class="mt">${esc(D(a.did).name)}</span><span class="tag">${dcs ? pill('Discharge', 'warn plain') : n && n.band !== 'low' ? `<span class="news ${n.band}" style="padding:0 3px"><b>${n.score}</b></span>` : ''}</span></button>`;
  }
  const cls = { Available: 'free', Cleaning: 'clean', Maintenance: 'maint', Reserved: 'resv' }[b.status];
  const txt = { Available: 'Ready for a patient', Cleaning: 'Housekeeping at work', Maintenance: 'Under repair', Reserved: 'Held for a planned admission' }[b.status];
  return `<button class="bed ${cls}" data-act="openModal" data-name="bed" data-id="${b.id}"><span class="no">${bedLabel(b.id)}</span><span class="nm">${b.status}</span><span class="mt">${txt}</span></button>`;
}
VIEWS.beds = () => {
  const db = S.db, occ = db.beds.filter(b => b.adm).length, cnt = s => db.beds.filter(b => b.status === s).length, dcs = db.admissions.filter(a => a.status === 'Discharge in progress').length;
  return {
    title: 'Bed board', sub: 'Sample layout of 30 beds. Tap a bed to open the patient, or to change the status of an empty bed.',
    actions: isR('desk', 'admin') ? `<button class="btn primary" data-act="go" data-view="f-adm">${icon('plusc', 16)} Admissions</button>` : '',
    body: `<div class="kpis" style="margin-bottom:16px">${kpi('Occupied', `${occ}<small>of ${db.beds.length}</small>`, Math.round(100 * occ / db.beds.length) + '% occupancy')}${kpi('Available', cnt('Available'), 'Ready now', { color: 'good' })}${kpi('Being cleaned', cnt('Cleaning'), 'Ready soon')}${kpi('Reserved or under repair', cnt('Reserved') + cnt('Maintenance'), '')}${kpi('Discharges in progress', dcs, 'Beds freeing up today', { color: dcs ? 'warn' : '' })}</div>
      <div class="legend" style="margin-bottom:14px"><span><i style="background:var(--brand)"></i>Occupied</span><span><i style="background:var(--crit)"></i>Early warning score 5 or more</span><span><i style="background:var(--warn)"></i>Discharge in progress</span><span><i style="background:var(--good)"></i>Available</span><span><i style="background:var(--info)"></i>Cleaning</span><span><i style="background:var(--sun)"></i>Reserved</span></div>
      ${db.wards.map(w => { const bs = db.beds.filter(b => b.ward === w.id); return `<section class="ward"><div class="ward-h"><b>${esc(w.name)}</b><span class="small muted">${bs.filter(b => b.adm).length} of ${bs.length} occupied${isR('admin', 'billing', 'desk') ? ', ' + inr(w.rate) + ' a day' : ''}</span></div><div class="beds">${bs.map(bedTile).join('')}</div></section>`; }).join('')}`
  };
};
MODALS.bed = d => {
  const b = BEDX(d.id), w = WARD(b.ward), can = isR('nurse', 'desk', 'admin');
  const btn = (st, label, cls = '') => `<button class="btn ${cls}" data-act="bedStatus" data-id="${b.id}" data-st="${st}">${label}</button>`;
  return {
    title: `Bed ${bedLabel(b.id)}, ${w.name}`, size: 'narrow',
    body: `${kv([['Status', sp(b.status)], ['Ward type', w.type], ['Rate', inr(w.rate) + ' a day (sample)']])}${can ? '' : `<p class="hint mt12">Bed status is changed by nursing, the front desk or the administrator.</p>`}`,
    foot: !can ? '' : b.status === 'Available' ? (isR('desk', 'admin') ? `<button class="btn primary" data-act="openModal" data-name="admit" data-bed="${b.id}">Admit a patient here</button>` : '') + btn('Reserved', 'Hold bed') + btn('Maintenance', 'Send for repair') : btn('Available', b.status === 'Cleaning' ? 'Cleaning done, mark ready' : b.status === 'Reserved' ? 'Release hold' : 'Repair done, mark ready', 'primary')
  };
};
ACT.bedStatus = d => {
  const b = BEDX(d.id), was = b.status; b.status = d.st;
  audit(`Bed ${bedLabel(b.id)}: ${was} to ${d.st}`);
  if (d.st === 'Available') notify('role:desk', `Bed ${bedLabel(b.id)} is ready`, WARD(b.ward).name + ' can take a new admission.', { go: { view: 'f-adm' } });
  S.modal = null; toast(`Bed ${bedLabel(b.id)} marked ${d.st.toLowerCase()}`); render();
};
ACT.goAdm = d => { S.tabs.adm = d.tab || 'ov'; go('adm', { id: d.id }); };

/* ---------- in-patient chart ---------- */
function doseState(a, m, tm) {
  if (m.given[tm]) return 'given'; if (m.held[tm]) return 'held';
  const ms = keyMs(dkey(NOW()), tm); if (ms < a.t0) return 'na';
  return ms < NOW() - 30 * MIN ? 'over' : 'due';
}
/* work that is due for one admission: overdue and upcoming doses, observations, custom tasks */
function admTasks(a) {
  const out = [], now = NOW(), icu = wardOf(a).id === 'ICU', v = lastVit(a), n = news2(v);
  if (a.status === 'Discharged') return out;
  a.mar.forEach(m => m.times.forEach(tm => {
    const st = doseState(a, m, tm), ms = keyMs(dkey(now), tm);
    if (st === 'over') out.push({ k: 'dose', pr: 0, cls: 'crit', t: ms, text: `${m.drug} ${m.dose}`, sub: 'Overdue since ' + slotLabel(tm), aid: a.id, mid: m.id, tm });
    else if (st === 'due' && ms < now + 90 * MIN) out.push({ k: 'dose', pr: 2, cls: 'info', t: ms, text: `${m.drug} ${m.dose}`, sub: 'Due at ' + slotLabel(tm), aid: a.id, mid: m.id, tm });
  }));
  const every = icu ? HR : n && n.score >= 5 ? HR : 4 * HR, due = v.t + every;
  if (due < now + 30 * MIN) out.push({ k: 'vit', pr: due < now ? 1 : 3, cls: due < now ? 'warn' : 'info', t: due, text: 'Record vitals', sub: due < now ? 'Due ' + rel(due) : 'Due at ' + tHM(due), aid: a.id });
  a.tasks.filter(t => !t.done).forEach(t => out.push({ k: 'task', pr: t.due < now ? 1 : 3, cls: t.due < now ? 'warn' : '', t: t.due, text: t.text, sub: t.due < now ? 'Due ' + rel(t.due) : 'Due at ' + tHM(t.due), aid: a.id, tid: t.id }));
  if (a.dc && !a.dc.steps.nursing) out.push({ k: 'dc', pr: 1, cls: 'warn', t: a.dc.t, text: 'Nursing clearance for discharge', sub: 'Discharge started ' + rel(a.dc.t), aid: a.id });
  return out.sort((x, y) => x.pr - y.pr || x.t - y.t);
}
function taskRow(t, showPt) {
  const a = AD(t.aid), p = P(a.pid), can = isR('nurse', 'admin');
  const btn = !can ? '' : t.k === 'dose' ? `<button class="btn sm" data-act="openModal" data-name="dose" data-aid="${t.aid}" data-mid="${t.mid}" data-tm="${t.tm}">Give</button>` : t.k === 'vit' ? `<button class="btn sm" data-act="openModal" data-name="vitals" data-aid="${t.aid}">Record</button>` : t.k === 'task' ? `<button class="btn sm" data-act="taskDone" data-aid="${t.aid}" data-tid="${t.tid}">Done</button>` : `<button class="btn sm" data-act="goAdm" data-id="${t.aid}" data-tab="dc">Open</button>`;
  return `<div class="li"><span style="color:var(--${t.cls === 'crit' ? 'crit' : t.cls === 'warn' ? 'warn' : 'ink-3'})">${icon(t.k === 'dose' ? 'pill' : t.k === 'vit' ? 'heart' : t.k === 'dc' ? 'logout' : 'check', 17)}</span><div class="grow"><b>${esc(t.text)}</b><div class="small ${t.cls === 'crit' ? '' : 'muted'}" ${t.cls === 'crit' ? 'style="color:var(--crit)"' : ''}>${showPt ? `<a href="#" data-act="goAdm" data-id="${a.id}">${bedLabel(a.bed)}, ${esc(p.name)}</a>, ` : ''}${esc(t.sub)}</div></div>${btn}</div>`;
}
ACT.taskDone = d => { const t = AD(d.aid).tasks.find(x => x.id === d.tid); if (t) { t.done = true; audit('Completed task: ' + t.text); toast('Task marked done'); } render(); };
function vitTiles(v, n) {
  const c = k => n && n.parts[k] === 3 ? 'hi' : n && n.parts[k] >= 1 ? 'mid' : '';
  return `<div class="vit"><div class="${c('hr')}"><span>Pulse</span><b>${v.hr}<small>/min</small></b></div><div class="${c('sbp')}"><span>Blood pressure</span><b>${v.sbp}/${v.dbp}</b></div><div class="${c('rr')}"><span>Breathing</span><b>${v.rr}<small>/min</small></b></div><div class="${c('spo2') || (c('o2') && 'mid')}"><span>SpO₂ ${v.o2 ? 'on oxygen' : 'on room air'}</span><b>${v.spo2}<small>%</small></b></div><div class="${c('temp')}"><span>Temperature</span><b>${v.temp.toFixed(1)}<small>°C</small></b></div><div class="${c('avpu')}"><span>Alertness</span><b>${{ A: 'Alert', C: 'Confused', V: 'Voice', P: 'Pain', U: 'None' }[v.avpu] || 'Alert'}</b></div></div>`;
}
function marHTML(a) {
  const times = [...new Set(a.mar.flatMap(m => m.times))].sort(), nowHM = hm(NOW()), next = times.find(t => t > nowHM);
  const can = isR('nurse', 'admin') && a.status !== 'Discharged';
  if (!a.mar.length) return empty('No medicines charted yet', 'The doctor adds them with Add medicine.');
  const cell = (m, tm) => {
    if (!m.times.includes(tm)) return '';
    const st = doseState(a, m, tm); if (st === 'na') return '<span class="faint">–</span>';
    const ic = { given: 'check', due: 'clock', over: 'alert', held: 'x' }[st];
    const tip = st === 'given' ? `Given at ${tHM(m.given[tm].t)} by ${m.given[tm].by}` : st === 'held' ? `Held: ${m.held[tm].reason}` : st === 'over' ? 'Overdue' : 'Due';
    return can && (st === 'due' || st === 'over') ? `<button class="dose ${st}" title="${esc(tip)}" aria-label="${esc(m.drug)}, ${slotLabel(tm)}, ${esc(tip)}" data-act="openModal" data-name="dose" data-aid="${a.id}" data-mid="${m.id}" data-tm="${tm}">${icon(ic, 15)}</button>` : `<span class="dose ${st}" title="${esc(tip)}">${icon(ic, 15)}</span>`;
  };
  return `<div class="tbl-wrap"><table class="mar"><thead><tr><th>Medicine</th>${times.map(t => `<th class="${t === next ? 'now-col' : ''}">${slotLabel(t).replace(':00', '')}</th>`).join('')}</tr></thead><tbody>${a.mar.map(m => `<tr><td><b>${esc(m.drug)}</b> ${esc(m.dose)}<span class="sub small muted" style="display:block">${esc(m.route)}, ${FREQ_TXT[m.freq] || esc(m.freq)}</span></td>${m.times.length ? times.map(t => `<td class="${t === next ? 'now-col' : ''}">${cell(m, t)}</td>`).join('') : `<td colspan="${Math.max(1, times.length)}" style="text-align:left;padding-left:12px">${m.freq === 'Continuous' ? pill('Running', 'info') : `<span class="muted small">${m.freq === 'SOS' ? 'Given only when needed' : esc(m.freq)}</span>`}</td>`}</tr>`).join('')}</tbody></table></div>
    <div class="legend mt12"><span><span class="dose given" style="width:20px;height:20px;vertical-align:-5px">${icon('check', 12)}</span> Given</span><span><span class="dose due" style="width:20px;height:20px;vertical-align:-5px">${icon('clock', 12)}</span> Due</span><span><span class="dose over" style="width:20px;height:20px;vertical-align:-5px">${icon('alert', 12)}</span> Overdue</span><span><span class="dose held" style="width:20px;height:20px;vertical-align:-5px">${icon('x', 12)}</span> Held</span>${can ? '<span>Tap a due dose to record it.</span>' : ''}</div>`;
}
function billHTML(a) {
  const b = ipdBill(a), cl = S.db.claims.filter(c => c.admId === a.id), can = isR('billing', 'admin', 'desk') && a.status !== 'Discharged';
  return `<div class="grid g21"><div>${panel('Running bill, day ' + b.days, table([
    { h: 'Particulars', c: l => esc(l.d) }, { h: 'Qty', c: l => l.q, r: 1 }, { h: 'Rate', c: l => inr(l.r), r: 1 }, { h: 'Amount', c: l => inr(l.q * l.r), r: 1 }
  ], b.lines), { flush: true, actions: can ? `<button class="btn sm" data-act="openModal" data-name="addCharge" data-aid="${a.id}">${icon('plus', 14)} Add charge</button>` : '' })}</div>
    <div class="col g16">${panel('Summary', kv([['Bill so far', `<b>${inr(b.total)}</b>`], ['Deposit received', inr(b.dep)], a.payer.type !== 'Self' ? [a.payer.type === 'PMJAY' ? 'Scheme approval' : 'Insurer approval', inr(b.approved)] : null, ['Balance to collect', `<b style="color:var(--${b.balance ? 'warn' : 'good'})">${inr(b.balance)}</b>`], b.refund ? ['Refund due', inr(b.refund)] : null]) + (can ? `<div class="row wrap mt12"><button class="btn sm" data-act="openModal" data-name="deposit" data-aid="${a.id}">Collect deposit or payment</button></div>` : ''))}
    ${a.payer.type !== 'Self' ? panel(a.payer.name, cl.length ? cl.map(c => `<div class="li" style="padding:8px 0"><div class="grow"><b>${c.stage}</b><div class="small muted">${inr(c.amount)} requested ${rel(c.t)}${c.approved ? ', ' + inr(c.approved) + ' approved' : ''}</div></div>${sp(c.status)}</div>`).join('') : '<span class="muted">No request sent yet.</span>') : ''}</div></div>`;
}
const DC_STEPS = [['summary', 'Discharge summary', 'Doctor'], ['meds', 'Discharge medicines', 'Pharmacy'], ['bill', 'Final bill', 'Billing'], ['clear', '', 'Billing'], ['nursing', 'Nursing clearance', 'Nurse']];
function dcHTML(a) {
  const p = P(a.pid);
  if (!a.dc) return `<div class="card pad">${empty('Discharge has not been started', 'When the doctor starts it, pharmacy, billing and nursing each get their step, and the family can follow progress in the app.')}${isR('doctor', 'admin') ? `<div class="center"><button class="btn primary" data-act="openModal" data-name="dcStart" data-aid="${a.id}">${icon('logout', 16)} Start discharge</button></div>` : ''}</div>`;
  const s = a.dc.steps, self = a.payer.type === 'Self', b = ipdBill(a), done = a.status === 'Discharged', all = DC_STEPS.every(x => s[x[0]]);
  const fin = S.db.claims.find(c => c.admId === a.id && c.stage === 'Final');
  const act = k => {
    if (done || s[k]) return '';
    if (k === 'meds') return isR('admin') ? `<button class="btn sm" data-act="go" data-view="rx-queue">Open pharmacy queue</button>` : '';
    if (k === 'bill') return isR('billing', 'admin') ? `<button class="btn sm primary" data-act="dcBill" data-aid="${a.id}">Generate final bill</button>` : '';
    if (k === 'clear') return !isR('billing', 'admin') || !s.bill ? '' : self ? (b.balance ? `<button class="btn sm primary" data-act="openModal" data-name="deposit" data-aid="${a.id}" data-settle="1">Collect ${inr(b.balance)}</button>` : `<button class="btn sm primary" data-act="dcClear" data-aid="${a.id}">Confirm bill settled</button>`) : !fin ? `<button class="btn sm primary" data-act="claimFinal" data-aid="${a.id}">Send for final approval</button>` : fin.status === 'Sent' ? `<button class="btn sm" data-act="go" data-view="claims">Open insurance desk</button>` : '';
    if (k === 'nursing') return isR('nurse', 'admin') ? `<button class="btn sm primary" data-act="openModal" data-name="nursingClear" data-aid="${a.id}">Complete checklist</button>` : '';
    return '';
  };
  const sub = k => k === 'summary' ? `Prepared by ${esc(a.dc.by)}` : k === 'meds' ? (s.meds ? 'Dispensed and handed over' : 'Prescription is in the pharmacy queue') : k === 'bill' ? (s.bill ? 'Final bill ' + inr(b.total) : 'Running bill ' + inr(b.total)) : k === 'clear' ? (self ? (s.clear ? 'Bill settled' : 'Balance ' + inr(b.balance)) : s.clear ? 'Approved by ' + esc(a.payer.name) : fin ? `Sent ${rel(fin.t)}. ${a.payer.type === 'TPA' ? 'Insurer must reply within 3 hours.' : ''}` : 'Not sent yet') : s.nursing ? 'Cannula removed, medicines explained, belongings returned' : 'Pending';
  return `<div class="grid g21"><div>${panel(done ? 'Discharged ' + dWhen(a.dischargedAt) : 'Discharge in progress', `<div class="steps">${DC_STEPS.map(([k, label, who]) => `<div class="step ${s[k] ? 'done' : ''}"><span class="ck">${icon('check', 13)}</span><div class="grow"><b>${k === 'clear' ? (self ? 'Payment of balance' : 'Final approval from ' + esc(a.payer.name)) : label}</b><span>${sub(k)}</span></div>${s[k] ? '' : act(k) || `<span class="small muted">With ${who.toLowerCase()}</span>`}</div>`).join('')}</div>
      ${!done && all && isR('nurse', 'desk', 'billing', 'admin') ? `<div class="mt12"><button class="btn leaf" data-act="dcComplete" data-aid="${a.id}">${icon('checkc', 16)} Complete discharge and free the bed</button></div>` : ''}`, { actions: `<button class="btn sm" data-act="openModal" data-name="dcDoc" data-id="${a.id}">${icon('file', 14)} Summary</button>` })}</div>
    <div class="col g16">${panel('Time taken', `<div class="row"><span class="num" style="font-size:40px">${dur((a.dischargedAt || NOW()) - a.dc.t)}</span></div><p class="small muted mt4">${done ? 'From the doctor\'s order to the patient leaving the bed.' : 'Since ' + esc(a.dc.by) + ' started the discharge at ' + tHM(a.dc.t) + '.'}</p><div class="bar ${(a.dischargedAt || NOW()) - a.dc.t > 3 * HR ? 'crit' : 'ind'} mt8"><i style="width:${Math.min(100, Math.round(100 * ((a.dischargedAt || NOW()) - a.dc.t) / (3 * HR)))}%"></i></div><p class="hint mt4">Bar fills at 3 hours, the hospital's target.</p>`)}
    ${panel('Family is kept informed', `<p class="small muted">${esc(p.name)}'s family sees each step in the patient app and gets an alert when the bed is cleared.</p>`)}</div></div>`;
}
VIEWS.adm = prm => {
  const a = AD(prm.id); if (!a) return { title: 'Admission not found', body: empty('This admission record is not available') };
  const p = P(a.pid), d = D(a.did), w = wardOf(a), icu = w.id === 'ICU', v = lastVit(a), n = icu ? null : news2(v), live = a.status !== 'Discharged';
  logAccess(p.id, 'Opened in-patient chart');
  const list = [['ov', 'Overview'], ['vit', 'Vitals'], ['mar', 'Medicine chart'], ['notes', 'Notes', a.notes.length], ['orders', 'Orders']];
  if (a.icu) list.push(['icu', 'ICU chart']); list.push(['bill', 'Bill'], ['dc', 'Discharge']);
  let tab = curTab('adm', 'ov'); if (!list.some(x => x[0] === tab)) tab = 'ov'; S.tabs.adm = tab;
  const notes = a.notes.slice().sort((x, y) => y.t - x.t), labs = S.db.labOrders.filter(l => l.admId === a.id).sort((x, y) => y.t - x.t), rxs = S.db.rxOrders.filter(r => r.admId === a.id).sort((x, y) => y.t - x.t);
  const noteHTML = nt => `<div class="tl-i ${nt.role === 'Doctor' ? '' : 'g'}"><div class="when">${dWhen(nt.t)}</div><b>${esc(nt.kind)}</b> <span class="small muted">by ${esc(nt.by)}</span><div style="margin-top:2px">${esc(nt.text)}</div></div>`;
  const tasks = admTasks(a); let body = '';
  if (tab === 'ov') body = `<div class="grid g21"><div class="col g16">
      ${panel('Latest vitals', vitTiles(v, n) + `<div class="row wrap g16 mt12 small muted"><span>Pulse ${spark(a.vit.map(x => x.hr), 'var(--good)')}</span><span>Systolic BP ${spark(a.vit.map(x => x.sbp), 'var(--crit)')}</span><span>Temperature ${spark(a.vit.map(x => x.temp), 'var(--warn)')}</span><span>SpO₂ ${spark(a.vit.map(x => x.spo2), 'var(--info)')}</span></div>`, { actions: `<span class="small muted">${rel(v.t)} by ${esc(v.by)}</span>` })}
      ${panel('Due now', tasks.length ? tasks.slice(0, 6).map(t => taskRow(t, false)).join('') : `<div class="panel-b muted">Nothing is due in the next hour.</div>`, { flush: true })}
    </div><div class="col g16">
      ${panel('Admission', kv([['Diagnosis', esc(a.dx) + ` <span class="muted">(${a.icd})</span>`], ['Consultant', esc(d.name)], ['Duty RMO', esc(D(a.rmo).name)], ['Admitted', dWhen(a.t0)], ['Diet', esc(a.diet)], ['Expected discharge', live ? (isToday(a.exp) ? 'Today' : dShort(a.exp)) : 'Discharged'], ['Payer', esc(a.payer.name)]]))}
      ${panel('Latest notes', `<div class="tl">${notes.slice(0, 2).map(noteHTML).join('')}</div>`)}
    </div></div>`;
  if (tab === 'vit') {
    const vs = a.vit.slice(-10), X = x => hm(x.t);
    const ch = (title, series, o) => panel(title, chartLine(series, o));
    body = `<div class="grid g2">
      ${ch('Pulse (per minute)', [{ name: 'Pulse', c: 'var(--good)', pts: vs.map(x => ({ x: X(x), y: x.hr })) }], { band: [51, 90], label: 'Pulse trend' })}
      ${ch('Blood pressure (mmHg)', [{ name: 'Systolic', c: 'var(--crit)', pts: vs.map(x => ({ x: X(x), y: x.sbp })) }, { name: 'Diastolic', c: 'var(--brand)', pts: vs.map(x => ({ x: X(x), y: x.dbp })) }], { label: 'Blood pressure trend' })}
      ${ch('Temperature (°C)', [{ name: 'Temperature', c: 'var(--warn)', pts: vs.map(x => ({ x: X(x), y: x.temp })) }], { dec: 1, band: [36.1, 38], label: 'Temperature trend' })}
      ${ch('SpO₂ (%)', [{ name: 'SpO₂', c: 'var(--info)', pts: vs.map(x => ({ x: X(x), y: x.spo2 })) }], { max: 100, label: 'Oxygen saturation trend' })}
    </div><div class="panel mt16">${table([
      { h: 'Time', c: x => `<span class="nowrap">${dWhen(x.t)}</span>` }, { h: 'Pulse', c: x => x.hr, r: 1 }, { h: 'BP', c: x => x.sbp + '/' + x.dbp, r: 1 }, { h: 'Breathing', c: x => x.rr, r: 1 }, { h: 'SpO₂', c: x => x.spo2 + '%' + (x.o2 ? ' O₂' : ''), r: 1 }, { h: 'Temp', c: x => x.temp.toFixed(1), r: 1 },
      { h: icu ? 'MAP' : 'NEWS2', c: x => icu ? mapOf(x) : newsChip(x) }, { h: 'Recorded by', c: x => esc(x.by) }
    ], a.vit.slice().reverse())}</div>`;
  }
  if (tab === 'mar') body = `${p.allergies.length ? `<div class="alert crit" style="margin-bottom:12px">${icon('alert')}<div>Allergy on record: <b>${esc(p.allergies.join(', '))}</b></div></div>` : ''}${panel('Medicine chart for ' + dDay(NOW()), marHTML(a), { actions: isR('doctor', 'admin') && live ? `<button class="btn sm" data-act="openModal" data-name="marAdd" data-aid="${a.id}">${icon('plus', 14)} Add medicine</button>` : '' })}`;
  if (tab === 'notes') body = panel('Clinical notes', `<div class="tl">${notes.map(noteHTML).join('')}</div>`, { actions: isR('doctor', 'nurse', 'admin') && live ? `<button class="btn sm primary" data-act="openModal" data-name="note" data-aid="${a.id}">${icon('plus', 14)} Add note</button>` : '' });
  if (tab === 'orders') body = `<div class="col g16">${panel('Tests', table([
    { h: 'Ordered', c: l => `<span class="nowrap">${dWhen(l.t)}</span>` }, { h: 'Tests', c: l => esc(labTestNames(l)) + (l.priority === 'Urgent' ? ' ' + pill('Urgent', 'warn plain') : '') }, { h: 'Status', c: l => sp(l.status) },
    { h: 'Result', c: l => l.status !== 'Released' ? '<span class="faint">Awaited</span>' : labHasCrit(l) ? pill('Critical value', 'crit') : labAbn(l).length ? pill(labAbn(l).length + ' out of range', 'warn') : pill('In range', 'good') },
    { h: '', cls: 'act', c: l => l.results && l.status === 'Released' ? `<button class="btn sm" data-act="openModal" data-name="labDoc" data-id="${l.id}">Report</button>` : '' }
  ], labs, { empty: 'No tests ordered in this admission' }), { flush: true, actions: isR('doctor', 'admin') && live ? `<button class="btn sm primary" data-act="openModal" data-name="orderTests" data-aid="${a.id}">${icon('plus', 14)} Order tests</button>` : '' })}
    ${panel('Medicines from pharmacy', table([
    { h: 'Raised', c: r => `<span class="nowrap">${dWhen(r.t)}</span>` }, { h: 'Type', c: r => esc(r.src) }, { h: 'Items', c: r => esc(r.items.map(i => i.name.split(' ').slice(0, 2).join(' ') + ' × ' + i.qty).join(', ')) }, { h: 'Status', c: r => sp(r.status) }
  ], rxs, { empty: 'No indents raised' }), { flush: true, actions: isR('nurse', 'admin') && live ? `<button class="btn sm" data-act="openModal" data-name="indent" data-aid="${a.id}">${icon('plus', 14)} Raise ward indent</button>` : '' })}</div>`;
  if (tab === 'icu' && a.icu) {
    const c = a.icu, net = c.io.in - c.io.out;
    body = `<div class="grid g3">
      ${panel('Breathing support', c.vent ? kv([['Mode', c.vent.mode], ['FiO₂', c.vent.fio2 + '%'], ['PEEP', c.vent.peep + ' cmH₂O'], ['Set rate', c.vent.rate + ' per minute'], ['Peak pressure', c.vent.pip + ' cmH₂O']]) : c.niv ? kv([['Mode', 'NIV (BiPAP)'], ['IPAP / EPAP', c.niv.ipap + ' / ' + c.niv.epap + ' cmH₂O'], ['FiO₂', c.niv.fio2 + '%']]) : '<span class="muted">Breathing on own, room air.</span>')}
      ${panel('Severity', kv([['GCS', c.gcs], ['RASS', c.rass], ['APACHE II', c.apache + ' (on admission)'], ['SOFA', c.sofa + ' (today)']]))}
      ${panel('Fluid balance since 8 am', kv([['Intake', c.io.in + ' ml'], ['Output', c.io.out + ' ml'], ['Balance', `<b>${net > 0 ? '+' : ''}${net} ml</b>`]]))}
      ${panel('Infusions running', c.drips.length ? c.drips.map(x => `<div class="li" style="padding:7px 0"><div class="grow"><b>${esc(x.d)}</b></div><span class="tn">${esc(x.r)}</span></div>`).join('') : '<span class="muted">None.</span>')}
      ${panel('Lines and tubes', c.lines.map(x => `<div class="li" style="padding:7px 0"><div class="grow">${esc(x.l)}</div>${pill('Day ' + x.day, x.day >= 5 ? 'warn plain' : 'plain')}</div>`).join(''))}
      ${panel('Care bundle today', ['Head end raised to 30 degrees', 'Mouth care every 6 hours', 'Clot prevention given', 'Stomach protection given', 'Daily sedation hold reviewed'].map(x => `<div class="row small" style="padding:3px 0"><span style="color:var(--good)">${icon('check', 14)}</span>${x}</div>`).join(''))}
    </div><div class="panel mt16"><div class="panel-h"><h3>Hourly chart</h3></div>${table([
      { h: 'Time', c: x => tHM(x.t) }, { h: 'Pulse', c: x => x.hr, r: 1 }, { h: 'BP', c: x => x.sbp + '/' + x.dbp, r: 1 }, { h: 'MAP', c: x => mapOf(x), r: 1 }, { h: 'Breathing', c: x => x.rr, r: 1 }, { h: 'SpO₂', c: x => x.spo2 + '%', r: 1 }, { h: 'Temp', c: x => x.temp.toFixed(1), r: 1 }, { h: 'By', c: x => esc(x.by) }
    ], a.vit.slice().reverse())}</div>`;
  }
  if (tab === 'bill') body = billHTML(a);
  if (tab === 'dc') body = dcHTML(a);
  const back = { doctor: ['d-ipd', 'My in-patients'], nurse: ['n-tasks', 'Ward tasks'], billing: ['b-ipd', 'In-patient bills'] }[S.role] || ['beds', 'Bed board'];
  return {
    title: p.name, back, sub: `${p.age} years, ${p.sex === 'M' ? 'male' : 'female'}, UHID ${p.uhid}, IP no. ${a.id}`,
    actions: !live ? '' : (isR('nurse', 'admin') ? `<button class="btn ${isR('nurse') ? 'primary' : ''}" data-act="openModal" data-name="vitals" data-aid="${a.id}">${icon('heart', 16)} Record vitals</button>` : '') + (isR('doctor') ? `<button class="btn primary" data-act="openModal" data-name="note" data-aid="${a.id}">${icon('edit', 16)} Add note</button>` : '') + (isR('doctor') && !a.dc ? `<button class="btn" data-act="openModal" data-name="dcStart" data-aid="${a.id}">${icon('logout', 16)} Start discharge</button>` : '') + (isR('desk', 'admin', 'nurse') ? `<button class="btn" data-act="openModal" data-name="shiftBed" data-aid="${a.id}">${icon('swap', 16)} Shift bed</button>` : ''),
    body: `<div class="card pad" style="margin-bottom:14px"><div class="row wrap g12"><span class="token">${bedLabel(a.bed)}</span><span>${esc(w.name)}, day ${dayOf(a)}</span>${sp(a.status)}${n ? newsChip(v) : ''}${pill(a.payer.name, 'plain')}${p.allergies.map(x => pill('Allergy: ' + x, 'crit')).join('')}<span class="grow"></span><a href="#" class="small" data-act="go" data-view="patient" data-id="${p.id}">Full patient record</a></div><div class="mt8"><b>${esc(a.dx)}</b> <span class="muted">under ${esc(d.name)}</span></div></div>
      ${tabs('adm', list)}<div class="mt16">${body}</div>`
  };
};

/* ---------- in-patient actions ---------- */
const readVit = d => ({ hr: +d.hr, sbp: +d.sbp, dbp: +d.dbp, rr: +d.rr, spo2: +d.spo2, temp: +d.temp, avpu: d.avpu || 'A', o2: d.o2 === '1', pain: +d.pain || 0 });
const vitOK = v => v.hr >= 20 && v.hr <= 250 && v.sbp >= 50 && v.sbp <= 270 && v.dbp >= 20 && v.dbp <= 170 && v.rr >= 4 && v.rr <= 70 && v.spo2 >= 50 && v.spo2 <= 100 && v.temp >= 30 && v.temp <= 43 && v.sbp > v.dbp;
MODALS.vitals = d => {
  const a = AD(d.aid), p = P(a.pid), v = lastVit(a), at = 'data-oninput="newsPrev" inputmode="decimal"';
  return {
    title: 'Record vitals', form: 'vitals',
    body: `<input type="hidden" name="aid" value="${a.id}"><div class="row" style="margin-bottom:12px">${ptCell(p, 'bed ' + bedLabel(a.bed))}</div>
      <div class="form-grid c3">${fi('Pulse (per minute)', 'hr', v.hr, { type: 'number', attrs: at })}${fi('Systolic BP', 'sbp', v.sbp, { type: 'number', attrs: at })}${fi('Diastolic BP', 'dbp', v.dbp, { type: 'number', attrs: at })}
      ${fi('Breathing rate', 'rr', v.rr, { type: 'number', attrs: at })}${fi('SpO₂ (%)', 'spo2', v.spo2, { type: 'number', attrs: at })}${fi('Temperature (°C)', 'temp', v.temp, { type: 'number', attrs: at + ' step="0.1"' })}
      ${fs('Alertness', 'avpu', [['A', 'Alert'], ['C', 'New confusion'], ['V', 'Responds to voice'], ['P', 'Responds to pain'], ['U', 'Unresponsive']], v.avpu, { attrs: 'data-oninput="newsPrev"' })}${fs('Oxygen', 'o2', [['0', 'Room air'], ['1', 'On oxygen']], v.o2 ? '1' : '0', { attrs: 'data-oninput="newsPrev"' })}${fs('Pain score', 'pain', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], v.pain)}</div>
      <div class="row mt16"><span class="muted small">Early warning score from these values:</span><span id="news-prev">${newsChip(v)}</span></div>
      <p class="hint mt8">A score of 5 or more alerts the consultant and the nurse in charge automatically.</p>`,
    foot: `<button type="button" class="btn" data-act="closeModal">Cancel</button><button class="btn primary" type="submit">Save vitals</button>`
  };
};
CHANGE.newsPrev = (val, ds, el) => { const v = readVit(Object.fromEntries(new FormData(el.form))), box = document.getElementById('news-prev'); if (box) box.innerHTML = vitOK(v) ? newsChip(v) : '<span class="muted small">Enter all values</span>'; };
FORM.vitals = d => {
  const a = AD(d.aid), p = P(a.pid), v = readVit(d);
  if (!vitOK(v)) { toast('Check the values', 'warn', 'One or more readings are missing or outside a possible range.'); return; }
  v.t = NOW(); v.by = userName(); a.vit.push(v);
  const n = news2(v), icu = wardOf(a).id === 'ICU';
  audit(`Recorded vitals for ${bedLabel(a.bed)}${icu ? '' : ', NEWS2 score ' + n.score}`);
  if (!icu && n.band !== 'low') {
    const msg = `${p.name}, ${bedLabel(a.bed)}: pulse ${v.hr}, BP ${v.sbp}/${v.dbp}, SpO₂ ${v.spo2}%, temperature ${v.temp} °C.`;
    notifyT('news', 'doc:' + a.did, `NEWS2 score ${n.score} in ${bedLabel(a.bed)}`, msg, { kind: n.band === 'hi' ? 'crit' : 'warn', go: { view: 'adm', id: a.id } });
    notifyT('news', 'role:nurse', `NEWS2 score ${n.score} in ${bedLabel(a.bed)}`, n.text + '. Consultant alerted.', { kind: n.band === 'hi' ? 'crit' : 'warn', go: { view: 'adm', id: a.id } });
  }
  S.modal = null; toast('Vitals saved', 'good', icu ? '' : `NEWS2 score ${n.score}: ${n.text.toLowerCase()}`); render();
};
MODALS.dose = d => {
  const a = AD(d.aid), p = P(a.pid), m = a.mar.find(x => x.id === d.mid), st = doseState(a, m, d.tm);
  return {
    title: 'Give medicine', size: 'narrow',
    body: `${p.allergies.length ? `<div class="alert crit" style="margin-bottom:12px">${icon('alert')}<div>Allergy on record: <b>${esc(p.allergies.join(', '))}</b></div></div>` : ''}
      ${kv([['Patient', `<b>${esc(p.name)}</b>, ${p.age} y, ${p.sex}`], ['UHID and bed', p.uhid + ', ' + bedLabel(a.bed)], ['Medicine', `<b>${esc(m.drug)}</b>`], ['Dose', esc(m.dose)], ['Route', esc(m.route)], ['Time due', slotLabel(d.tm) + (st === 'over' ? ' ' + pill('Overdue', 'crit') : '')]])}
      <div class="alert good mt12">${icon('qr')}<div>Wristband and medicine barcode matched. In the demo the scan is simulated.</div></div>
      <div class="field mt12"><label for="hold-reason">If the dose is not given, reason</label><select class="sel" id="hold-reason"><option>Patient away from bed</option><option>Nil by mouth</option><option>Refused by patient</option><option>Held on doctor's advice</option><option>Medicine not available</option></select></div>`,
    foot: `<button class="btn" data-act="doseHold" data-aid="${a.id}" data-mid="${m.id}" data-tm="${d.tm}">Hold this dose</button><button class="btn primary" data-act="doseGive" data-aid="${a.id}" data-mid="${m.id}" data-tm="${d.tm}">${icon('check', 16)} Mark as given</button>`
  };
};
ACT.doseGive = d => { const a = AD(d.aid), m = a.mar.find(x => x.id === d.mid); m.given[d.tm] = { t: NOW(), by: userName() }; audit(`Gave ${m.drug} ${m.dose} to ${bedLabel(a.bed)}`); S.modal = null; toast('Dose recorded', 'good', `${m.drug} ${m.dose}, ${bedLabel(a.bed)}`); render(); };
ACT.doseHold = d => { const a = AD(d.aid), m = a.mar.find(x => x.id === d.mid), el = document.getElementById('hold-reason'); m.held[d.tm] = { reason: el ? el.value : 'Held', by: userName(), t: NOW() }; audit(`Held ${m.drug} for ${bedLabel(a.bed)}: ${m.held[d.tm].reason}`); S.modal = null; toast('Dose held', 'warn', m.held[d.tm].reason); render(); };
MODALS.marAdd = d => {
  const a = AD(d.aid), p = P(a.pid);
  return {
    title: 'Add medicine to the chart', form: 'marAdd',
    body: `<input type="hidden" name="aid" value="${a.id}">${p.allergies.length ? `<div class="alert crit" style="margin-bottom:12px">${icon('alert')}<div>Allergy on record: <b>${esc(p.allergies.join(', '))}</b>. Medicines of that group are blocked.</div></div>` : ''}
      <div class="form-grid">${fs('Medicine', 'item', S.db.items.map(i => [i.id, i.name]), '', { full: true })}${fi('Dose', 'dose', '', { ph: 'For example 1 g, or 1 tablet', req: true })}${fs('Route', 'route', ['Oral', 'IV', 'IM', 'SC', 'Nebulised'])}${fs('How often', 'freq', [['OD', 'Once a day (8 am)'], ['BD', 'Twice a day (8 am, 8 pm)'], ['TDS', 'Three times a day (6 am, 2 pm, 10 pm)'], ['QID', 'Four times a day'], ['Continuous', 'Continuous infusion'], ['SOS', 'Only when needed']], 'BD', { full: true })}</div>`,
    foot: `<button type="button" class="btn" data-act="closeModal">Cancel</button><button class="btn primary" type="submit">Add to chart</button>`
  };
};
const MAR_TIMES = { OD: ['08:00'], BD: ['08:00', '20:00'], TDS: ['06:00', '14:00', '22:00'], QID: ['00:00', '06:00', '12:00', '18:00'], Continuous: [], SOS: [] };
FORM.marAdd = d => {
  const a = AD(d.aid), p = P(a.pid), it = ITEM(d.item), hit = allergyHit(p, it);
  if (hit) { toast('Blocked: allergy to ' + hit, 'crit', it.name + ' belongs to that group. Choose another medicine.'); return; }
  if (!d.dose.trim()) { toast('Enter the dose', 'warn'); return; }
  const pre = it.form === 'inj' ? (/saline|lactate|Dextrose/.test(it.name) ? 'IV ' : 'Inj ') : it.form === 'tab' ? 'Tab ' : '';
  a.mar.push({ id: 'm' + Date.now(), drug: pre + it.name.replace(/ (tablet|injection|capsule)$/, '').replace(/ \d.*$/, ''), dose: d.dose.trim(), route: d.route, freq: d.freq, times: MAR_TIMES[d.freq], given: {}, held: {} });
  audit(`Added ${it.name} to the chart of ${bedLabel(a.bed)}`); notify('role:nurse', `New medicine for ${bedLabel(a.bed)}`, `${it.name}, ${d.dose}, ${FREQ_TXT[d.freq] || d.freq}.`, { go: { view: 'adm', id: a.id } });
  S.modal = null; toast('Medicine added to the chart'); render();
};
MODALS.note = d => {
  const a = AD(d.aid), nurse = isR('nurse');
  return {
    title: nurse ? 'Add nursing note' : 'Add progress note', form: 'note',
    body: `<input type="hidden" name="aid" value="${a.id}">${fta(nurse ? 'Nursing note' : 'Progress note', 'text', '', { rows: 5, ph: nurse ? 'Situation, what you observed, what you did, what the next shift should watch' : 'Today\'s findings, assessment and plan' })}<p class="hint mt8">The note is signed with your name and the time, and cannot be edited later.</p>`,
    foot: `<button type="button" class="btn" data-act="closeModal">Cancel</button><button class="btn primary" type="submit">Save note</button>`
  };
};
FORM.note = d => {
  const a = AD(d.aid); if (!d.text.trim()) { toast('Write the note before saving', 'warn'); return; }
  const nurse = isR('nurse');
  a.notes.push({ t: NOW(), by: userName(), role: nurse ? 'Nurse' : 'Doctor', kind: nurse ? 'Nursing note' : 'Progress note', text: d.text.trim() });
  if (!nurse) notifyFamily(a, `Doctor visited ${P(a.pid).name}`, userName() + ' has recorded today\'s review.');
  audit(`Added a ${nurse ? 'nursing' : 'progress'} note for ${bedLabel(a.bed)}`); S.modal = null; S.tabs.adm = 'notes'; toast('Note saved'); render();
};
MODALS.orderTests = d => ({
  title: 'Order tests', form: 'orderTests',
  body: `<input type="hidden" name="aid" value="${d.aid}"><div class="form-grid">${S.db.tests.map(t => `<label class="row" style="padding:4px 0"><input type="checkbox" name="t_${t.code}" id="ot-${t.code}"> <span>${esc(t.name)} <span class="muted small">${inr(t.price)}</span></span></label>`).join('')}</div><div class="mt12" style="max-width:220px">${fs('Priority', 'priority', ['Routine', 'Urgent'])}</div>`,
  foot: `<button type="button" class="btn" data-act="closeModal">Cancel</button><button class="btn primary" type="submit">Send to lab</button>`
});
FORM.orderTests = d => {
  const a = AD(d.aid), codes = S.db.tests.map(t => t.code).filter(c => d['t_' + c]);
  if (!codes.length) { toast('Choose at least one test', 'warn'); return; }
  const lo = { id: nid('LB'), pid: a.pid, did: a.did, t: NOW(), tests: codes, status: 'Ordered', src: 'IPD', admId: a.id, priority: d.priority, sampleId: null, results: null, critical: false, releasedAt: null, invId: null };
  S.db.labOrders.unshift(lo);
  a.charges.push({ d: 'Laboratory investigations', amt: codes.reduce((s, c) => s + TEST(c).price, 0), t: NOW(), k: 'Lab' });
  notifyT('lab_order', 'role:lab', `${d.priority === 'Urgent' ? 'Urgent: ' : 'New order: '}${labTestNames(lo)}`, `${P(a.pid).name}, ${bedLabel(a.bed)}.`, { kind: d.priority === 'Urgent' ? 'warn' : 'info', go: { view: 'lab' } });
  audit(`Ordered ${codes.length} test(s) for ${bedLabel(a.bed)}`); S.modal = null; S.tabs.adm = 'orders'; toast('Order sent to the lab', 'good', labTestNames(lo)); render();
};
MODALS.indent = d => ({
  title: 'Raise ward indent', form: 'indent',
  body: `<input type="hidden" name="aid" value="${d.aid}"><p class="muted" style="margin-bottom:10px">Pharmacy gets the indent at once and the cost is added to the patient's bill when it is dispensed.</p>${[0, 1, 2].map(i => `<div class="form-grid" style="grid-template-columns:minmax(0,3fr) minmax(0,1fr);margin-bottom:8px">${fs(i ? 'Item ' + (i + 1) + ' (optional)' : 'Item 1', 'i' + i, [['', 'Choose'], ...S.db.items.filter(x => x.form === 'inj' || x.form === 'unit').map(x => [x.id, x.name + (x.stock ? '' : ' (out of stock)')])])}${fi('Quantity', 'q' + i, i ? '' : '1', { type: 'number', attrs: 'min="1"' })}</div>`).join('')}`,
  foot: `<button type="button" class="btn" data-act="closeModal">Cancel</button><button class="btn primary" type="submit">Send to pharmacy</button>`
});
FORM.indent = d => {
  const a = AD(d.aid), lines = [0, 1, 2].filter(i => d['i' + i] && +d['q' + i] > 0).map(i => { const it = ITEM(d['i' + i]); return { itemId: it.id, name: it.name, dose: '', freq: 'STAT', days: 1, note: 'Ward indent', qty: +d['q' + i] }; });
  if (!lines.length) { toast('Choose an item and a quantity', 'warn'); return; }
  S.db.rxOrders.unshift({ id: nid('RX'), pid: a.pid, did: a.did, encId: null, t: NOW(), src: 'Ward indent', admId: a.id, status: 'Pending', items: lines, dispensedAt: null });
  notifyT('rx_pharm', 'role:pharmacy', `Ward indent: ${bedLabel(a.bed)}`, `${P(a.pid).name}. ${lines.length} item(s).`, { go: { view: 'rx-queue' } });
  audit(`Raised a ward indent for ${bedLabel(a.bed)}`); S.modal = null; S.tabs.adm = 'orders'; toast('Indent sent to pharmacy'); render();
};
MODALS.dcStart = d => {
  const a = AD(d.aid), last = a.notes.slice().sort((x, y) => y.t - x.t).find(n => n.role === 'Doctor');
  const pre = [['Pantoprazole 40 mg tablet', '1 tablet', 'OD', 5], ['Paracetamol 650', '1 tablet', 'SOS', 3]].map(r => { const it = S.db.items.find(i => i.name.startsWith(r[0])); return { id: it.id, dose: r[1], freq: r[2], days: r[3] }; });
  return {
    title: 'Start discharge', size: 'wide', form: 'dcStart',
    body: `<input type="hidden" name="aid" value="${a.id}"><div class="form-grid">${fta('Course in hospital', 'course', last ? last.text : '', { full: true, rows: 3 })}${fta('Advice on discharge', 'advice', 'Take medicines as advised. Return at once if fever, breathlessness or vomiting recurs.', { full: true, rows: 2 })}${fs('Follow-up after', 'fu', [[3, '3 days'], [5, '5 days'], [7, '7 days'], [14, '2 weeks'], [30, '1 month']], 7)}</div>
      <h3 class="mt16">Medicines to take home</h3><p class="hint">These go straight to the pharmacy queue.</p>
      ${[0, 1, 2, 3].map(i => `<div class="form-grid c4 mt8" style="grid-template-columns:minmax(0,3fr) minmax(0,1.4fr) minmax(0,1.6fr) minmax(0,1fr)">${fs(i ? 'Medicine' : 'Medicine', 'm' + i, [['', 'None'], ...S.db.items.filter(x => x.form !== 'inj').map(x => [x.id, x.name])], pre[i] ? pre[i].id : '')}${fi('Dose', 'd' + i, pre[i] ? pre[i].dose : '', { ph: '1 tablet' })}${fs('When', 'f' + i, Object.keys(FREQ_TXT).filter(k => k !== 'STAT').map(k => [k, FREQ_TXT[k]]), pre[i] ? pre[i].freq : 'BD')}${fi('Days', 'n' + i, pre[i] ? pre[i].days : '', { type: 'number', attrs: 'min="1"' })}</div>`).join('')}`,
    foot: `<button type="button" class="btn" data-act="closeModal">Cancel</button><button class="btn primary" type="submit">Start discharge and inform all departments</button>`
  };
};
FORM.dcStart = d => {
  const a = AD(d.aid), p = P(a.pid);
  if (!d.course.trim()) { toast('Write the course in hospital', 'warn'); return; }
  const meds = [0, 1, 2, 3].filter(i => d['m' + i]).map(i => { const it = ITEM(d['m' + i]); return { itemId: it.id, name: it.name, dose: d['d' + i] || '1 tablet', freq: d['f' + i], days: +d['n' + i] || 5, note: '' }; });
  const bad = meds.map(m => allergyHit(p, ITEM(m.itemId)) && m.name).filter(Boolean);
  if (bad.length) { toast('Blocked: allergy on record', 'crit', bad.join(', ') + ' cannot be prescribed to this patient.'); return; }
  a.status = 'Discharge in progress';
  a.dc = { t: NOW(), by: userName(), steps: { summary: true, meds: !meds.length, bill: false, clear: false, nursing: false }, summary: { course: d.course.trim(), advice: d.advice.trim(), fu: +d.fu, meds } };
  if (meds.length) { S.db.rxOrders.unshift({ id: nid('RX'), pid: a.pid, did: a.did, encId: null, t: NOW(), src: 'Discharge', admId: a.id, status: 'Pending', items: meds.map(m => ({ ...m, qty: rxQtyLive(m) })), dispensedAt: null }); notifyT('dc_steps', 'role:pharmacy', `Discharge medicines: ${bedLabel(a.bed)}`, `${p.name}. ${meds.length} item(s) to dispense.`, { go: { view: 'rx-queue' } }); }
  notifyT('dc_steps', 'role:billing', `Discharge started: ${bedLabel(a.bed)}`, `Final bill needed for ${p.name} (${a.payer.name}).`, { go: { view: 'adm', id: a.id, tab: 'dc' } });
  notifyT('dc_steps', 'role:nurse', `Discharge started: ${bedLabel(a.bed)}`, `Nursing clearance needed for ${p.name}.`, { go: { view: 'adm', id: a.id, tab: 'dc' } });
  notifyFamily(a, `${p.name} is being discharged today`, 'The doctor has written the discharge summary. Pharmacy and billing are next. Follow the steps in the app.');
  audit(`Started discharge for ${p.name}, ${bedLabel(a.bed)}`); S.modal = null; S.tabs.adm = 'dc'; toast('Discharge started', 'good', 'Pharmacy, billing, nursing and the family have been informed.'); render();
};
ACT.dcBill = d => {
  const a = AD(d.aid), b = ipdBill(a); a.dc.steps.bill = true;
  audit(`Generated final bill of ${inr(b.total)} for ${bedLabel(a.bed)}`);
  notifyT('bill', 'pat:' + a.pid, 'Final bill is ready', `Total ${inr(b.total)}. ${a.payer.type === 'Self' ? 'Balance to pay: ' + inr(b.balance) + '.' : 'Sent to ' + a.payer.name + ' for approval.'}`);
  toast('Final bill generated', 'good', inr(b.total)); render();
};
ACT.dcClear = d => { const a = AD(d.aid); a.dc.steps.clear = true; audit(`Confirmed bill settled for ${bedLabel(a.bed)}`); toast('Bill settled'); render(); };
ACT.claimFinal = d => {
  const a = AD(d.aid), b = ipdBill(a);
  S.db.claims.unshift({ id: nid('CL'), admId: a.id, pid: a.pid, payer: a.payer.name, ptype: a.payer.type, stage: 'Final', amount: b.total, approved: null, status: 'Sent', t: NOW(), respT: null });
  audit(`Sent final bill of ${inr(b.total)} to ${a.payer.name}`); toast('Sent for final approval', 'good', a.payer.type === 'TPA' ? 'The insurer has 3 hours to reply.' : a.payer.name); render();
};
MODALS.nursingClear = d => ({
  title: 'Nursing clearance', size: 'narrow', form: 'nursingClear',
  body: `<input type="hidden" name="aid" value="${d.aid}"><div class="col">${['IV cannula removed, site checked', 'Medicines and timings explained to the family', 'Follow-up date and warning signs explained', 'Reports and belongings handed over'].map((x, i) => `<label class="row"><input type="checkbox" name="c${i}" id="nc-${i}"> <span>${x}</span></label>`).join('')}</div>`,
  foot: `<button type="button" class="btn" data-act="closeModal">Cancel</button><button class="btn primary" type="submit">Confirm clearance</button>`
});
FORM.nursingClear = d => {
  if (![0, 1, 2, 3].every(i => d['c' + i])) { toast('Tick every item to confirm', 'warn'); return; }
  const a = AD(d.aid); a.dc.steps.nursing = true; audit(`Nursing clearance given for ${bedLabel(a.bed)}`); S.modal = null; toast('Nursing clearance recorded'); render();
};
ACT.dcComplete = d => {
  const a = AD(d.aid), p = P(a.pid), bed = BEDX(a.bed);
  a.status = 'Discharged'; a.dischargedAt = NOW(); bed.status = 'Cleaning'; bed.adm = null;
  const b = ipdBill(a);
  S.db.invoices.unshift({ id: nid('INV'), pid: a.pid, kind: 'IPD', t: NOW(), items: b.lines.map(l => ({ d: l.d, q: l.q, r: l.r })), total: b.total, paid: b.total, mode: a.payer.type === 'Self' ? 'Deposit and UPI' : a.payer.name, status: 'Paid', admId: a.id });
  notifyT('discharge', 'pat:' + a.pid, `${p.name} has been discharged`, 'The discharge summary and bill are in the app under Records.');
  notify('role:nurse', `Bed ${bedLabel(bed.id)} needs cleaning`, 'Housekeeping informed. Mark the bed ready when done.', { go: { view: 'beds' } });
  notify('role:desk', `Bed ${bedLabel(bed.id)} will be free soon`, `${p.name} discharged. Cleaning in progress.`, { go: { view: 'beds' } });
  notifyT('feedback', 'pat:' + a.pid, 'How was your stay?', 'Tell us in one minute. Your feedback goes to the hospital management.');
  audit(`Discharged ${p.name} from ${bedLabel(bed.id)} in ${dur(a.dischargedAt - a.dc.t)}`); toast('Discharge complete', 'good', `Bed ${bedLabel(bed.id)} sent for cleaning. Time taken: ${dur(a.dischargedAt - a.dc.t)}.`); render();
};
MODALS.shiftBed = d => {
  const a = AD(d.aid), free = S.db.beds.filter(b => b.status === 'Available');
  return {
    title: 'Shift bed', size: 'narrow', form: 'shiftBed',
    body: `<input type="hidden" name="aid" value="${a.id}"><p class="muted" style="margin-bottom:10px">Now in ${bedLabel(a.bed)}, ${esc(wardOf(a).name)}.</p>${free.length ? fs('Move to', 'bed', free.map(b => [b.id, bedLabel(b.id) + ', ' + WARD(b.ward).name + ', ' + inr(WARD(b.ward).rate) + ' a day'])) + fs('Reason', 'reason', ['Needs closer monitoring', 'Condition improved', 'Patient request', 'Isolation needed'], '', {}) : empty('No bed is available right now', 'Mark a cleaned bed as ready on the bed board.')}`,
    foot: `<button type="button" class="btn" data-act="closeModal">Cancel</button>${free.length ? '<button class="btn primary" type="submit">Shift patient</button>' : ''}`
  };
};
FORM.shiftBed = d => {
  const a = AD(d.aid), from = BEDX(a.bed), to = BEDX(d.bed); if (!to || to.status !== 'Available') { toast('That bed is no longer available', 'warn'); return; }
  from.status = 'Cleaning'; from.adm = null; to.status = 'Occupied'; to.adm = a.id; a.bed = to.id;
  if (to.ward === 'ICU' && !a.icu) a.icu = { vent: null, drips: [], lines: [{ l: 'Peripheral IV', day: 1 }], gcs: 'E4 V5 M6', rass: 0, apache: 12, sofa: 3, io: { in: 0, out: 0 } };
  a.notes.push({ t: NOW(), by: userName(), role: 'Nurse', kind: 'Bed shifted', text: `Shifted from ${bedLabel(from.id)} to ${bedLabel(to.id)}. Reason: ${d.reason.toLowerCase()}.` });
  notifyFamily(a, `${P(a.pid).name} shifted to ${bedLabel(to.id)}`, WARD(to.ward).name + '. Reason: ' + d.reason.toLowerCase() + '.');
  audit(`Shifted ${P(a.pid).name} from ${bedLabel(from.id)} to ${bedLabel(to.id)}`); S.modal = null; toast('Patient shifted', 'good', `${bedLabel(from.id)} to ${bedLabel(to.id)}`); render();
};
/* create an admission (used by the front desk and the bed board) */
function admitPatient(o) {
  const p = P(o.pid), now = NOW(), ward = WARD(o.bed.split('-')[0]), bed = BEDX(o.bed);
  const payer = o.payer === 'ins' && p.ins ? { type: p.ins.type, name: p.ins.payer } : { type: 'Self', name: 'Self-pay' };
  const ap = S.db.appts.filter(x => x.pid === p.id && x.vitals).sort((x, y) => y.ms - x.ms)[0], ov = ap && ap.vitals;
  const a = { id: nid('IP'), pid: p.id, did: o.did, bed: o.bed, dx: o.dx || 'Under evaluation', icd: o.icd || 'R69', t0: now, payer, status: 'Admitted', exp: now + 2 * DAY, diet: p.conditions.some(c => /diabetes/i.test(c)) ? 'Diabetic diet' : 'Normal diet',
    vit: [{ t: now, hr: ov ? ov.hr : 84, sbp: ov ? ov.sbp : 124, dbp: ov ? ov.dbp : 78, rr: 18, spo2: ov ? ov.spo2 : 97, temp: ov ? ov.temp : 37, avpu: 'A', o2: false, pain: 2, by: userName() }],
    mar: [], notes: [{ t: now, by: userName(), role: 'Nurse', kind: 'Admission', text: `Admitted to ${bedLabel(o.bed)}, ${ward.name}. Identity band tied, consent forms signed, belongings listed.` }], charges: [], deposits: +o.deposit > 0 ? [{ amt: +o.deposit, t: now, mode: o.mode || 'UPI' }] : [],
    icu: ward.id === 'ICU' ? { vent: null, drips: [], lines: [{ l: 'Peripheral IV', day: 1 }], gcs: 'E4 V5 M6', rass: 0, apache: 12, sofa: 3, io: { in: 0, out: 0 } } : null, dc: null, tasks: [{ id: 't1', text: 'Admission assessment and fall-risk score', due: now + 30 * MIN, done: false }], rmo: 'D05', mkey: null };
  S.db.admissions.push(a); bed.status = 'Occupied'; bed.adm = a.id;
  if (payer.type !== 'Self') { S.db.claims.unshift({ id: nid('CL'), admId: a.id, pid: p.id, payer: payer.name, ptype: payer.type, stage: 'Pre-auth', amount: ward.id === 'ICU' ? 150000 : 50000, approved: null, status: 'Sent', t: now, respT: null }); notifyT('claim', 'role:billing', 'Pre-authorisation sent', `${p.name}, ${payer.name}. ${payer.type === 'TPA' ? 'Decision due within 1 hour.' : ''}`, { go: { view: 'claims' } }); }
  notify('role:nurse', `New admission in ${bedLabel(o.bed)}`, `${p.name}, ${p.age} y. ${a.dx}. Under ${D(o.did).name}.`, { go: { view: 'adm', id: a.id } });
  notify('doc:' + o.did, `Your patient is in ${bedLabel(o.bed)}`, `${p.name} admitted to ${ward.name}.`, { go: { view: 'adm', id: a.id } });
  notifyFamily(a, `${p.name} admitted to ${bedLabel(o.bed)}`, `${ward.name}, under ${D(o.did).name}. Follow updates in the app.`);
  audit(`Admitted ${p.name} to ${bedLabel(o.bed)}`);
  return a;
}

/* ---------- ICU ---------- */
function ecgPath(w) {
  let d = 'M0 18'; for (let x = 0; x < w; x += 48) d += ` L${x + 8} 18 L${x + 11} 15 L${x + 14} 18 L${x + 19} 18 L${x + 21} 21 L${x + 23} 3 L${x + 25} 27 L${x + 27} 18 L${x + 33} 18 L${x + 37} 12 L${x + 41} 18 L${x + 48} 18`;
  return d;
}
VIEWS.icu = () => {
  const db = S.db, beds = db.beds.filter(b => b.ward === 'ICU'), adms = beds.map(b => b.adm && AD(b.adm)).filter(Boolean);
  const mon = a => {
    const p = P(a.pid), v = lastVit(a), c = a.icu || {}, crit = db.labOrders.find(l => l.admId === a.id && l.critical && !l.seen);
    return `<div class="mon click" tabindex="0" role="button" data-act="goAdm" data-id="${a.id}" data-tab="icu" aria-label="Open ICU chart of ${esc(p.name)}"><div class="mon-h"><b>${bedLabel(a.bed)}</b><div class="grow"><div class="b" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(p.name)}, ${p.age} ${p.sex}</div><div class="tiny" style="color:#9DBBAC">Day ${dayOf(a)}, ${esc(D(a.did).name)}</div></div></div>
      <svg class="ecg" viewBox="0 0 240 30" preserveAspectRatio="none" aria-hidden="true"><path d="${ecgPath(240)}" fill="none" stroke="#6EE7A0" stroke-width="1.4"/></svg>
      <div class="mon-g"><div class="hr"><span>Pulse</span><b id="mon-${a.id}-hr">${v.hr}</b></div><div class="bp"><span>BP</span><b id="mon-${a.id}-bp">${v.sbp}/${v.dbp}</b></div><div class="mp"><span>MAP</span><b id="mon-${a.id}-map">${mapOf(v)}</b></div><div class="sp"><span>SpO₂</span><b id="mon-${a.id}-sp">${v.spo2}</b></div><div class="rr"><span>Breathing</span><b id="mon-${a.id}-rr">${v.rr}</b></div><div class="tp"><span>Temp</span><b>${v.temp.toFixed(1)}</b></div></div>
      <div class="small" style="color:#C9DDD2">${esc(a.dx)}</div>
      <div class="tags">${c.vent ? `<i>Ventilator ${c.vent.mode}, FiO₂ ${c.vent.fio2}%</i>` : c.niv ? `<i>NIV ${c.niv.ipap}/${c.niv.epap}</i>` : '<i>Room air</i>'}${(c.drips || []).map(x => `<i>${esc(x.d)}</i>`).join('')}<i>GCS ${esc(c.gcs || '15')}</i>${crit ? `<i class="c">Critical lab value</i>` : ''}</div></div>`;
  };
  return {
    title: 'ICU', sub: `${adms.length} of ${beds.length} beds occupied. Readings refresh every few seconds from a simulated monitor feed.`,
    body: `<div class="grid g3">${adms.map(mon).join('')}${beds.filter(b => !b.adm).map(b => `<div class="card pad col" style="justify-content:center;align-items:center;min-height:200px"><span class="num" style="font-size:30px">${bedLabel(b.id)}</span>${sp(b.status)}${isR('desk', 'admin') && b.status === 'Available' ? `<button class="btn sm mt8" data-act="openModal" data-name="admit" data-bed="${b.id}">Admit here</button>` : ''}</div>`).join('')}</div>
      <div class="panel mt16"><div class="panel-h"><h3>ICU summary</h3></div>${table([
      { h: 'Bed', c: a => `<span class="token">${bedLabel(a.bed)}</span>` }, { h: 'Patient', c: a => ptCell(P(a.pid)) }, { h: 'Diagnosis', c: a => esc(a.dx) },
      { h: 'Support', c: a => a.icu.vent ? 'Ventilator' : a.icu.niv ? 'NIV' : 'None' }, { h: 'APACHE II', c: a => a.icu.apache, r: 1 }, { h: 'SOFA', c: a => a.icu.sofa, r: 1 },
      { h: 'Fluid balance', c: a => { const n = a.icu.io.in - a.icu.io.out; return (n > 0 ? '+' : '') + n + ' ml'; }, r: 1 }, { h: 'Oldest line', c: a => 'Day ' + Math.max(...a.icu.lines.map(l => l.day)), r: 1 }
    ], adms.filter(a => a.icu), { row: a => `data-act="goAdm" data-id="${a.id}" data-tab="icu"`, empty: 'No patient in ICU' })}</div>
      <p class="hint mt8">In the live system these numbers come from the bedside monitors and ventilators through a device gateway.</p>`
  };
};
/* gentle movement of the monitor numbers, only while the ICU screen is open */
function tickICU() {
  if (!S.role || S.role === 'patient' || S.view !== 'icu' || S.modal || document.hidden) return;
  S.db.admissions.filter(a => a.bed.startsWith('ICU') && a.status !== 'Discharged').forEach(a => {
    const v = lastVit(a), j = k => Math.round((Math.random() - 0.5) * 2 * k);
    const hr = v.hr + j(2), sbp = v.sbp + j(2), dbp = v.dbp + j(1), sp = Math.min(100, v.spo2 + j(1)), rr = v.rr + (a.icu && a.icu.vent ? 0 : j(1));
    const set = (k, val) => { const el = document.getElementById(`mon-${a.id}-${k}`); if (el) el.textContent = val; };
    set('hr', hr); set('bp', sbp + '/' + dbp); set('map', Math.round((sbp + 2 * dbp) / 3)); set('sp', sp); set('rr', rr);
  });
}

/* ---------- emergency ---------- */
const TRI = { Red: 'crit', Yellow: 'warn', Green: 'good' };
VIEWS.er = () => {
  const db = S.db, ord = { Red: 0, Yellow: 1, Green: 2 }, rows = db.er.slice().sort((a, b) => (a.status === 'Admitted' || a.status === 'Discharged') - (b.status === 'Admitted' || b.status === 'Discharged') || ord[a.triage] - ord[b.triage] || a.t - b.t);
  const amb = db.enquiries.filter(e => e.kind === 'Ambulance'), can = isR('desk', 'nurse', 'doctor', 'admin');
  return {
    title: 'Emergency', sub: 'Open 24 hours. Patients are seen by triage colour, not by arrival time.',
    actions: can ? `<button class="btn primary" data-act="openModal" data-name="erNew">${icon('plus', 16)} Register emergency patient</button>` : '',
    body: `${amb.length ? `<div style="margin-bottom:16px">${panel('Ambulance requests from the patient app', amb.map(e => `<div class="li"><span style="color:var(--crit)">${icon('truck')}</span><div class="grow"><b>${esc(P(e.pid).name)}</b>, ${esc(P(e.pid).area)}<div class="small muted">Requested ${rel(e.t)}. Phone ${P(e.pid).phone}</div></div>${sp(e.status)}${e.status === 'Open' && can ? `<button class="btn sm primary" data-act="ambGo" data-id="${e.id}">Send ambulance</button>` : ''}</div>`).join(''), { flush: true })}</div>` : ''}
      <div class="kpis" style="margin-bottom:16px">${['Red', 'Yellow', 'Green'].map(t => kpi(t === 'Red' ? 'Red: see at once' : t === 'Yellow' ? 'Yellow: within 30 minutes' : 'Green: can wait', rows.filter(r => r.triage === t && !['Admitted', 'Discharged'].includes(r.status)).length, '', { color: TRI[t] })).join('')}${kpi('Emergency beds free', db.beds.filter(b => b.ward === 'ER' && b.status === 'Available').length, 'of ' + db.beds.filter(b => b.ward === 'ER').length)}</div>
      <div class="panel">${table([
      { h: 'Triage', c: r => pill(r.triage, TRI[r.triage]) }, { h: 'Patient', c: r => `<b>${esc(r.name)}</b><span class="sub">${r.age} y, ${r.sex}</span>` }, { h: 'Arrived', c: r => `<span class="nowrap">${rel(r.t)}</span>` },
      { h: 'Complaint', c: r => esc(r.complaint) + (r.note ? `<span class="sub">${esc(r.note)}</span>` : '') }, { h: 'Seen by', c: r => esc(r.by) || '<span class="faint">Not yet</span>' },
      { h: 'Status', c: r => can && !['Admitted', 'Discharged'].includes(r.status) ? `<select class="sel sm" style="width:150px" aria-label="Status of ${esc(r.name)}" data-change="erStatus" data-id="${r.id}">${['Waiting', 'Under treatment', 'Discharged'].map(s => `<option${s === r.status ? ' selected' : ''}>${s}</option>`).join('')}</select>` : sp(r.status) },
      { h: '', cls: 'act', c: r => can && r.status === 'Under treatment' && !db.admReqs.some(q => q.pid === r.pid && q.status === 'Requested') ? `<button class="btn sm" data-act="erBed" data-id="${r.id}">Request a bed</button>` : db.admReqs.some(q => q.pid === r.pid && q.status === 'Requested') ? pill('Bed requested', 'warn') : '' }
    ], rows, { empty: 'No patient in emergency' })}</div>`
  };
};
CHANGE.erStatus = (val, ds) => { const r = S.db.er.find(x => x.id === ds.id); r.status = val; if (val === 'Under treatment' && !r.by) r.by = isR('doctor') ? userName() : 'Dr. Anand Yadav'; audit(`Emergency: ${r.name} marked ${val.toLowerCase()}`); render(); };
ACT.erBed = d => {
  const r = S.db.er.find(x => x.id === d.id);
  S.db.admReqs.unshift({ id: nid('AR'), pid: r.pid, did: 'D01', t: NOW(), dx: r.complaint, ward: r.triage === 'Red' ? 'ICU' : 'General', src: 'Emergency', status: 'Requested' });
  notifyT('adm_req', 'role:desk', 'Admission request from Emergency', `${r.name}, ${r.triage === 'Red' ? 'ICU bed' : 'general ward'}. ${r.complaint}.`, { kind: r.triage === 'Red' ? 'warn' : 'info', go: { view: 'f-adm' } });
  audit(`Requested a bed for ${r.name} from Emergency`); toast('Bed requested', 'good', 'The front desk has been alerted.'); render();
};
ACT.ambGo = d => { const e = S.db.enquiries.find(x => x.id === d.id); e.status = 'On the way'; notify('pat:' + e.pid, 'Ambulance is on the way', 'The driver will call you. Keep the phone line free.', { kind: 'warn' }); audit(`Sent ambulance for ${P(e.pid).name}`); toast('Ambulance sent', 'good', 'The patient has been informed in the app.'); render(); };
MODALS.erNew = () => ({
  title: 'Register emergency patient', form: 'erNew',
  body: `<p class="muted" style="margin-bottom:10px">Only the minimum is needed to start treatment. Full registration can be done later.</p><div class="form-grid">${fi('Name', 'name', '', { ph: 'Unknown if not available', req: true })}${fi('Age', 'age', '', { type: 'number', attrs: 'min="0" max="120"' })}${fs('Sex', 'sex', [['M', 'Male'], ['F', 'Female']])}${fs('Triage', 'triage', [['Red', 'Red: life threatening'], ['Yellow', 'Yellow: urgent'], ['Green', 'Green: minor']], 'Yellow')}${fi('Main complaint', 'complaint', '', { full: true, req: true })}</div>`,
  foot: `<button type="button" class="btn" data-act="closeModal">Cancel</button><button class="btn primary" type="submit">Register and start</button>`
});
FORM.erNew = d => {
  if (!d.complaint.trim()) { toast('Enter the main complaint', 'warn'); return; }
  const name = d.name.trim() || 'Unknown patient', age = +d.age || 40;
  const p = { id: 'P' + (1001 + S.db.patients.length), uhid: 'SDM-' + (110000 + S.db.patients.length * 7), name, age, sex: d.sex, phone: 'Not recorded', blood: 'Not known', area: 'Not recorded', abha: '', allergies: [], conditions: [], ins: null, since: NOW(), kin: '' };
  S.db.patients.push(p);
  S.db.er.unshift({ id: nid('ER'), pid: p.id, name, age, sex: d.sex, t: NOW(), triage: d.triage, complaint: d.complaint.trim(), status: d.triage === 'Red' ? 'Under treatment' : 'Waiting', by: d.triage === 'Red' ? 'Dr. Anand Yadav' : '', note: '' });
  if (d.triage === 'Red') notify('doc:D01', 'Red triage in Emergency', `${name}, ${age} y: ${d.complaint.trim()}.`, { kind: 'crit', go: { view: 'er' } });
  audit(`Registered emergency patient ${name} (${d.triage})`); S.modal = null; toast('Emergency patient registered', d.triage === 'Red' ? 'crit' : 'good', d.triage === 'Red' ? 'Duty doctor and physician alerted.' : 'UHID ' + p.uhid); render();
};

/* ---------- OT and labour room ---------- */
VIEWS.ot = () => {
  const can = isR('nurse', 'doctor', 'admin'), rows = S.db.ot.slice().sort((a, b) => a.t - b.t), NEXT = { Scheduled: 'In progress', 'In progress': 'Done' };
  return {
    title: 'OT and labour room', sub: 'Procedures for today and tomorrow, with the three-step surgical safety check.',
    body: `<div class="panel">${table([
      { h: 'Time', c: r => `<span class="nowrap">${dWhen(r.t)}</span>` }, { h: 'Room', c: r => esc(r.room) }, { h: 'Procedure', c: r => `<b>${esc(r.proc)}</b><span class="sub">${esc(r.pt)}</span>` }, { h: 'Team', c: r => esc(r.team) + `<span class="sub">${esc(r.anaes)}</span>` },
      { h: 'Safety check', c: r => `<div class="row g4">${['Sign in', 'Time out', 'Sign out'].map((l, i) => `<button class="chip ${r.chk[i] ? 'on' : ''}" ${can ? `data-act="otChk" data-id="${r.id}" data-i="${i}"` : 'disabled'} aria-pressed="${!!r.chk[i]}">${r.chk[i] ? icon('check', 12) : ''}${l}</button>`).join('')}</div>` },
      { h: 'Status', c: r => sp(r.status) }, { h: '', cls: 'act', c: r => can && NEXT[r.status] ? `<button class="btn sm" data-act="otNext" data-id="${r.id}">${r.status === 'Scheduled' ? 'Start' : 'Finish'}</button>` : '' }
    ], rows)}</div><p class="hint mt8">Visiting consultants and the anaesthesia team are added to each case from the staff list.</p>`
  };
};
ACT.otChk = d => { const r = S.db.ot.find(x => x.id === d.id); r.chk[+d.i] = r.chk[+d.i] ? 0 : 1; render(); };
ACT.otNext = d => {
  const r = S.db.ot.find(x => x.id === d.id);
  if (r.status === 'Scheduled') { if (!r.chk[0]) { toast('Complete Sign in before starting', 'warn', 'Identity, site and consent are confirmed at Sign in.'); return; } r.status = 'In progress'; }
  else if (r.status === 'In progress') { if (!r.chk[2]) { toast('Complete Sign out before finishing', 'warn', 'Counts and specimen labels are confirmed at Sign out.'); return; } r.status = 'Done'; }
  audit(`${r.proc}: ${r.status.toLowerCase()}`); toast(r.proc + ': ' + r.status.toLowerCase()); render();
};

/* ---------- OPD token board ---------- */
VIEWS.queue = () => {
  const docs = S.db.doctors.filter(d => d.opd && todaysAppts(d.id).length);
  const room = d => {
    const now = todaysAppts(d.id).find(a => a.status === 'In consultation'), next = waitingFor(d.id);
    return `<div class="tv-room"><div class="r">${esc(d.room)}, ${esc(DEPT(d.dept).name)}</div><div class="d">${esc(docName(d))}</div><div class="tv-now ${now ? '' : 'idle'}">${now ? now.token : '– –'}</div><div class="tv-lab">Next</div><div class="tv-next">${next.slice(0, 4).map(a => `<i>${a.token}</i>`).join('') || '<span class="tv-lab">No one waiting</span>'}</div></div>`;
  };
  return {
    title: 'OPD token board', sub: 'Made for the waiting-hall TV. It changes the moment a doctor calls the next patient.',
    body: `<div class="tv"><div class="tv-h"><b lang="hi">टोकन डिस्प्ले</b><b>OPD TOKEN</b><span>${dDay(NOW())}</span><span class="right" lang="hi">कृपया अपनी बारी की प्रतीक्षा करें</span></div><div class="tv-grid">${docs.map(room).join('')}</div></div>
      <div class="panel mt16"><div class="panel-h"><h3>Queue by doctor</h3></div>${table([
      { h: 'Doctor', c: d => `<b>${esc(docName(d))}</b><span class="sub">${esc(d.room)}</span>` }, { h: 'Booked today', c: d => todaysAppts(d.id).filter(a => !['Cancelled', 'No-show'].includes(a.status)).length, r: 1 },
      { h: 'Waiting', c: d => waitingFor(d.id).length, r: 1 }, { h: 'Seen', c: d => todaysAppts(d.id).filter(a => a.status === 'Completed').length, r: 1 },
      { h: 'Longest wait', c: d => { const w = waitingFor(d.id)[0]; return w ? dur(NOW() - w.checkedInAt) : '<span class="faint">None</span>'; }, r: 1 }
    ], docs)}</div>`
  };
};
