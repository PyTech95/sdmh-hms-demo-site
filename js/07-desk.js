'use strict';
/* Front desk, pharmacy, laboratory and billing. Also the three actions the patient app shares
   with the staff side: booking, check-in and payment. */

function createAppt(o) {
  const d = D(o.did), ms = keyMs(o.date, o.time), p = P(o.pid);
  const a = { id: nid('AP'), pid: o.pid, did: o.did, date: o.date, time: o.time, ms, type: o.type || 'OPD', status: 'Booked', token: null, src: o.src, reason: (o.reason || '').trim() || 'Consultation', visit: S.db.encounters.some(e => e.pid === o.pid) ? 'Follow-up' : 'New', vitals: null, paid: !!o.paid, fee: d.fee, checkedInAt: null, startedAt: null, doneAt: null, encId: null };
  S.db.appts.push(a);
  if (o.paid) S.db.invoices.unshift({ id: nid('INV'), pid: o.pid, kind: 'OPD', t: NOW(), items: [{ d: 'Consultation, ' + docName(d), q: 1, r: d.fee }], total: d.fee, paid: d.fee, mode: o.mode || 'UPI', status: 'Paid', apptId: a.id });
  notifyT('appt_confirm', 'pat:' + o.pid, 'Appointment confirmed', `${docName(d)}, ${dWhen(ms)}${a.type === 'Video' ? ', video consult' : ', ' + d.room}.`);
  if (o.src === 'App') notify('role:desk', 'New booking from the app', `${p.name} with ${docName(d)}, ${dWhen(ms)}. ${o.paid ? 'Paid online.' : 'Will pay at the counter.'}`, { go: { view: 'appts' } });
  if (o.did === ROLES.doctor.did && isToday(ms)) notify('doc:' + o.did, 'New booking today', `${p.name}, ${slotLabel(o.time)}.`, { go: { view: 'd-queue' } });
  audit(`Booked ${p.name} with ${docName(d)} for ${dWhen(ms)}`);
  return a;
}
function doCheckIn(a, via) {
  const p = P(a.pid), d = D(a.did);
  const ahead = waitingFor(a.did).length + (todaysAppts(a.did).some(x => x.status === 'In consultation') ? 1 : 0);
  a.token = nextToken(a.did); a.status = 'Checked in'; a.checkedInAt = NOW();
  notifyT('token', 'pat:' + a.pid, `Token ${a.token}, ${d.room}`, (ahead ? `${ahead} patient${ahead > 1 ? 's are' : ' is'} ahead of you.` : 'You are next.') + ' The nurse will record your vitals first.');
  notify('role:nurse', `Vitals needed: token ${a.token}`, `${p.name} for ${docName(d)}.`, { go: { view: 'n-triage' } });
  if (via === 'app') notify('role:desk', 'Self check-in from the app', `${p.name}, token ${a.token}, ${docName(d)}.`, { go: { view: 'f-today' } });
  if (a.did === ROLES.doctor.did) notify('doc:' + a.did, `Checked in: token ${a.token}`, `${p.name}. ${a.reason}`, { go: { view: 'd-queue' } });
  audit(`${via === 'app' ? 'Self check-in' : 'Checked in'}: ${p.name}, token ${a.token}`);
}
function payInvoice(inv, mode, via) {
  const p = P(inv.pid);
  inv.paid = inv.total; inv.status = 'Paid'; inv.mode = mode; inv.paidAt = NOW();
  if (via === 'app') {
    notify('role:billing', `Paid in the app: ${inr(inv.total)}`, `${p.name}, ${inv.kind.toLowerCase()} bill ${inv.id}.`, { go: { view: 'invoices' } });
    if (inv.labId) notify('role:lab', 'Payment received for tests', `${p.name}: ${labTestNames(LAB(inv.labId))}.`, { go: { view: 'lab' } });
  }
  notifyT('bill', 'pat:' + inv.pid, `Payment received: ${inr(inv.total)}`, `Receipt ${inv.id} is in the app under Bills.`);
  audit(`${via === 'app' ? 'Paid in the app' : 'Collected'} ${inr(inv.total)} by ${mode} for bill ${inv.id}`);
}
function qrSVG(seed) {
  const r = rng(seed || 7), n = 25; let s = '';
  const finder = (x, y) => `<rect x="${x}" y="${y}" width="7" height="7" fill="#12241B"/><rect x="${x + 1}" y="${y + 1}" width="5" height="5" fill="#fff"/><rect x="${x + 2}" y="${y + 2}" width="3" height="3" fill="#12241B"/>`;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const f = (x < 8 && y < 8) || (x > n - 9 && y < 8) || (x < 8 && y > n - 9); if (!f && r() < 0.48) s += `<rect x="${x}" y="${y}" width="1" height="1" fill="#12241B"/>`; }
  return `<svg viewBox="-2 -2 ${n + 4} ${n + 4}" width="168" height="168" role="img" aria-label="Sample QR code" style="background:#fff;border-radius:8px;border:1px solid #D5DFD9">${s}${finder(0, 0)}${finder(n - 7, 0)}${finder(0, n - 7)}</svg>`;
}

/* ====================== FRONT DESK ====================== */
VIEWS['f-today'] = () => {
  const db = S.db, ap = todaysAppts(), f = curF('fa', 'due'), doc = curF('fd', 'all');
  let rows = ap.filter(a => doc === 'all' || a.did === doc);
  rows = f === 'due' ? rows.filter(a => a.status === 'Booked') : f === 'in' ? rows.filter(a => ['Checked in', 'In consultation'].includes(a.status)) : rows;
  const reqs = db.admReqs.filter(r => r.status === 'Requested'), enq = db.enquiries.filter(e => e.kind !== 'Ambulance' && e.status === 'Open');
  return {
    title: 'Front desk', sub: `${dDay(NOW())}. Check patients in, book visits and allot beds.`,
    actions: `<button class="btn" data-act="openModal" data-name="abha">${icon('qr', 16)} ABHA scan</button><button class="btn" data-act="openModal" data-name="register">${icon('plus', 16)} Register patient</button><button class="btn primary" data-act="openModal" data-name="book">${icon('calendar', 16)} Book appointment</button>`,
    body: `<div class="kpis">${kpi('Appointments today', ap.filter(a => !['Cancelled', 'No-show'].includes(a.status)).length, ap.filter(a => a.src === 'App').length + ' booked from the app')}${kpi('Yet to arrive', ap.filter(a => a.status === 'Booked').length, 'Booked for today')}${kpi('Waiting in OPD', ap.filter(a => a.status === 'Checked in').length, 'Checked in, token issued', { view: 'queue' })}${kpi('Bed requests', reqs.length, reqs.length ? 'Oldest ' + rel(Math.min(...reqs.map(r => r.t))) : 'None waiting', { view: 'f-adm', color: reqs.length ? 'warn' : '' })}${kpi('Beds available', db.beds.filter(b => b.status === 'Available').length, 'of ' + db.beds.length, { view: 'beds' })}</div>
      <div class="grid g21 mt16"><div>${panel('Arrivals', `<div class="row wrap g12" style="padding:12px 14px">${chipsF('fa', [['due', 'Yet to arrive'], ['in', 'Checked in'], ['all', 'All today']], 'due')}<select class="sel sm" style="width:auto;max-width:220px" aria-label="Doctor" data-filter="fd"><option value="all">All doctors</option>${db.doctors.filter(d => d.opd && todaysAppts(d.id).length).map(d => `<option value="${d.id}"${doc === d.id ? ' selected' : ''}>${esc(docName(d))}</option>`).join('')}</select></div>` + table([
      { h: 'Time', c: a => `<span class="nowrap">${slotLabel(a.time)}</span>` }, { h: 'Patient', c: a => ptCell(P(a.pid)) }, { h: 'Doctor', c: a => esc(docName(D(a.did))) + `<span class="sub">${a.type === 'Video' ? 'Video consult' : esc(D(a.did).room)}</span>` },
      { h: 'Booked by', c: a => a.src === 'App' ? pill('Patient app', 'brand plain') : esc(a.src) }, { h: 'Fee', c: a => a.paid ? pill('Paid', 'good') : pill(inr(a.fee) + ' due', 'warn') },
      { h: 'Status', c: a => a.token ? `<span class="token">${a.token}</span> ` + sp(a.status) : sp(a.status) },
      { h: '', cls: 'act', c: a => a.status === 'Booked' && a.type !== 'Video' ? `<button class="btn sm primary" data-act="checkIn" data-id="${a.id}">Check in</button>` : '' }
    ], rows, { empty: f === 'due' ? 'Everyone booked for today has arrived' : 'No appointments match', row: a => `data-act="go" data-view="patient" data-id="${a.pid}"` }), { flush: true })}</div>
      <div class="col g16">
        ${panel('Bed requests', reqs.length ? reqs.map(r => `<div class="li" style="align-items:flex-start"><div class="grow"><b>${esc(P(r.pid).name)}</b>, ${P(r.pid).age} ${P(r.pid).sex}<div class="small muted">${esc(r.dx)}. ${r.ward === 'ICU' ? 'ICU bed' : r.ward + ' bed'}, from ${r.src}, ${rel(r.t)}.</div></div><button class="btn sm primary" data-act="openModal" data-name="admit" data-req="${r.id}">Allot bed</button></div>`).join('') : `<div class="panel-b muted">No bed requests waiting.</div>`, { flush: true })}
        ${panel('Requests from the patient app', enq.length ? enq.map(e => `<div class="li" style="align-items:flex-start"><div class="grow"><b>${esc(e.kind)}</b><div class="small muted">${esc(P(e.pid).name)}, ${P(e.pid).phone}. ${rel(e.t)}.</div></div><button class="btn sm" data-act="enqDone" data-id="${e.id}">Mark as called</button></div>`).join('') : `<div class="panel-b muted">No call-back requests.</div>`, { flush: true })}
      </div></div>`
  };
};
ACT.enqDone = d => { const e = S.db.enquiries.find(x => x.id === d.id); e.status = 'Closed'; notify('pat:' + e.pid, 'We have noted your request', `${e.kind}: the front desk has called you back.`); audit(`Called back ${P(e.pid).name} about ${e.kind.toLowerCase()}`); toast('Marked as called'); render(); };
ACT.checkIn = d => {
  const a = APPT(d.id); if (!a || a.status !== 'Booked') return;
  if (!a.paid) { openModal('checkin', { id: a.id }); return; }
  doCheckIn(a, 'desk'); toast(`Token ${a.token} issued`, 'good', `${P(a.pid).name} for ${docName(D(a.did))}.`); render();
};
MODALS.checkin = d => {
  const a = APPT(d.id), p = P(a.pid), doc = D(a.did);
  return {
    title: 'Collect fee and check in', size: 'narrow', form: 'checkin',
    body: `<input type="hidden" name="id" value="${a.id}"><div class="row" style="margin-bottom:12px">${ptCell(p)}</div>${kv([['Doctor', esc(docName(doc))], ['Slot', slotLabel(a.time)], ['Consultation fee', `<b>${inr(a.fee)}</b>`]])}<div class="mt12">${fs('Paid by', 'mode', ['UPI', 'Cash', 'Card'])}</div>`,
    foot: `<button type="button" class="btn" data-act="closeModal">Cancel</button><button class="btn primary" type="submit">Collect ${inr(a.fee)} and issue token</button>`
  };
};
FORM.checkin = d => {
  const a = APPT(d.id), doc = D(a.did);
  S.db.invoices.unshift({ id: nid('INV'), pid: a.pid, kind: 'OPD', t: NOW(), items: [{ d: 'Consultation, ' + docName(doc), q: 1, r: a.fee }], total: a.fee, paid: a.fee, mode: d.mode, status: 'Paid', apptId: a.id });
  a.paid = true; doCheckIn(a, 'desk'); S.modal = null; toast(`Token ${a.token} issued`, 'good', `${inr(a.fee)} collected by ${d.mode}.`); render();
};
const ABHA_SAMPLE = { name: 'Kavita Bhardwaj', age: 41, sex: 'F', area: 'Mohan Garden', abha: '91-7305-••••-2291', phone: '+91 98••• ••274' };
MODALS.abha = () => ({
  title: 'ABHA Scan and Share', size: 'narrow',
  body: `<div class="center">${qrSVG(11)}<p class="hint mt4">Sample QR for the demo</p></div>
    <ol class="small muted" style="padding-left:18px;margin:12px 0 0;display:flex;flex-direction:column;gap:4px"><li>The patient scans the counter QR with any ABHA app.</li><li>They approve sharing their name, age, sex and ABHA number.</li><li>The registration form fills itself and a token is issued.</li></ol>
    <p class="hint mt8">This is the national Scan and Share flow. It needs the hospital to be registered with ABDM, which is part of going live.</p>`,
  foot: `<button class="btn" data-act="closeModal">Close</button><button class="btn primary" data-act="openModal" data-name="register" data-abha="1">Show a patient scanning</button>`
});
MODALS.register = d => {
  const x = d.abha ? ABHA_SAMPLE : {};
  return {
    title: 'Register patient', form: 'register',
    body: `${d.abha ? `<div class="alert good" style="margin-bottom:12px">${icon('checkc')}<div>Details received from the patient's ABHA app. Check them and save.</div></div>` : ''}
      <div class="form-grid">${fi('Full name', 'name', x.name || '', { req: true })}${fi('Mobile number', 'phone', x.phone || '', { ph: '10-digit mobile number', req: true })}${fi('Age (years)', 'age', x.age || '', { type: 'number', attrs: 'min="0" max="120"', req: true })}${fs('Sex', 'sex', [['F', 'Female'], ['M', 'Male']], x.sex || 'F')}
      ${fi('Area', 'area', x.area || '', { ph: 'For example Nawada, Uttam Nagar' })}${fs('Blood group', 'blood', ['Not known', 'A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'])}${fi('ABHA number', 'abha', x.abha || '', { ph: 'Optional' })}${fi('Known allergies', 'allergy', '', { ph: 'For example Penicillin' })}
      ${fs('Who pays', 'payer', [['', 'Self-pay'], ...INSURERS.map(i => [i, i + ' (cashless)']), ['PMJAY', 'Ayushman Bharat PM-JAY']], '', { full: true })}</div>
      <label class="row mt12"><input type="checkbox" name="book" id="f-book" checked> <span>Book an appointment after saving</span></label>`,
    foot: `<button type="button" class="btn" data-act="closeModal">Cancel</button><button class="btn primary" type="submit">Save and create UHID</button>`
  };
};
FORM.register = d => {
  if (!d.name.trim() || !d.phone.trim() || !(+d.age >= 0) || d.age === '') { toast('Name, mobile number and age are needed', 'warn'); return; }
  const db = S.db, digits = d.phone.replace(/\D/g, ''), i = db.patients.length;
  const p = { id: 'P' + (1001 + i), uhid: 'SDM-' + (110000 + i * 7), name: d.name.trim(), age: +d.age, sex: d.sex, phone: digits.length >= 10 ? '+91 ' + digits.slice(-10, -8) + '••• ••' + digits.slice(-3) : d.phone.trim(), blood: d.blood, area: d.area.trim() || 'Not recorded', abha: d.abha.trim(),
    allergies: d.allergy.trim() ? d.allergy.split(',').map(s => s.trim()).filter(Boolean) : [], conditions: [], ins: !d.payer ? null : d.payer === 'PMJAY' ? { type: 'PMJAY', payer: 'Ayushman Bharat PM-JAY', policy: 'To be verified' } : { type: 'TPA', payer: d.payer, policy: 'To be verified' }, since: NOW(), kin: '' };
  db.patients.push(p); audit(`Registered ${p.name}, UHID ${p.uhid}`);
  toast('Patient registered', 'good', `UHID ${p.uhid}`);
  if (d.book) openModal('book', { pid: p.id }); else { S.modal = null; go('patient', { id: p.id }); }
};
/* booking dialog: its choices live in S.bk so that picking a doctor or date can redraw the slots */
MODALS.book = d => {
  if (S.modal.fresh) { S.bk = { pid: d.pid || '', dept: 'GM', did: 'D01', date: dkey(NOW()), time: '', type: 'OPD', pay: 'now', mode: 'UPI', reason: '' }; S.filters.bkq = ''; }
  const db = S.db, bk = S.bk, p = bk.pid && P(bk.pid), q = curF('bkq').trim().toLowerCase();
  const docs = db.doctors.filter(x => x.opd && x.dept === bk.dept), doc = D(bk.did), slots = doc ? slotsFor(bk.did, bk.date) : [];
  const hits = !p && q.length >= 2 ? db.patients.filter(x => x.name.toLowerCase().includes(q) || x.uhid.toLowerCase().includes(q)).slice(0, 5) : [];
  const days = [0, 1, 2, 3, 4, 5, 6].map(i => NOW() + i * DAY);
  return {
    title: 'Book appointment', size: 'wide',
    body: `${p ? `<div class="row" style="margin-bottom:12px">${ptCell(p)}<span class="grow"></span>${d.pid ? '' : `<button class="btn sm" data-act="bkSet" data-k="pid" data-v="">Change patient</button>`}</div>` : `<div style="margin-bottom:12px">${searchBox('bkq', 'Find the patient by name or UHID')}${hits.length ? `<div class="card mt8">${hits.map(x => `<div class="li click" tabindex="0" data-act="bkSet" data-k="pid" data-v="${x.id}" style="padding:7px 12px">${ptCell(x)}</div>`).join('')}</div>` : `<p class="hint mt4">New to the hospital? <a href="#" data-act="openModal" data-name="register">Register the patient first</a>.</p>`}</div>`}
      <div class="form-grid">${fs('Department', 'bk-dept', db.depts.filter(x => db.doctors.some(y => y.opd && y.dept === x.id)).map(x => [x.id, x.name]), bk.dept, { attrs: 'data-change="bk" data-k="dept"' })}${fs('Doctor', 'bk-did', docs.map(x => [x.id, docName(x) + ', ' + inr(x.fee)]), bk.did, { attrs: 'data-change="bk" data-k="did"' })}</div>
      <div class="row wrap mt12"><span class="lbl">Type</span>${[['OPD', 'At the hospital'], ['Video', 'Video consult']].map(([k, l]) => `<button class="chip ${bk.type === k ? 'on' : ''}" aria-pressed="${bk.type === k}" data-act="bkSet" data-k="type" data-v="${k}">${l}</button>`).join('')}</div>
      <div class="days mt12">${days.map(t => `<button class="day ${bk.date === dkey(t) ? 'on' : ''}" aria-pressed="${bk.date === dkey(t)}" data-act="bkSet" data-k="date" data-v="${dkey(t)}">${isToday(t) ? 'Today' : DOW[new Date(t).getDay()]}<b>${new Date(t).getDate()}</b></button>`).join('')}</div>
      <div class="mt12">${slots.length ? `<div class="slots" style="grid-template-columns:repeat(auto-fill,minmax(84px,1fr))">${slots.map(s => `<button class="slot ${bk.time === s.time ? 'on' : ''}" ${s.free ? '' : 'disabled'} data-act="bkSet" data-k="time" data-v="${s.time}">${slotLabel(s.time)}</button>`).join('')}</div><p class="hint mt4">Struck-out slots are taken or already past.</p>` : `<div class="alert warn">${icon('alert')}<div>The doctor is not taking bookings on this day. Choose another day.</div></div>`}</div>
      <div class="form-grid mt12">${fi('Reason for visit', 'bk-reason', bk.reason, { ph: 'For example fever for 2 days', attrs: 'data-oninput="bkReason"' })}${fs('Fee', 'bk-pay', [['now', 'Collected now'], ['later', 'To be paid at check-in']], bk.pay, { attrs: 'data-change="bk" data-k="pay"' })}</div>`,
    foot: `<span class="grow muted small" style="align-self:center">${doc && bk.time ? `${esc(docName(doc))}, ${dWhen(keyMs(bk.date, bk.time))}, fee ${inr(doc.fee)}` : 'Choose a patient and a time slot'}</span><button class="btn" data-act="closeModal">Cancel</button><button class="btn primary" data-act="bkConfirm" ${p && bk.time ? '' : 'disabled'}>Confirm booking</button>`
  };
};
ACT.bkSet = d => {
  const bk = S.bk; bk[d.k] = d.v;
  if (d.k === 'dept') { const f = S.db.doctors.find(x => x.opd && x.dept === d.v); bk.did = f ? f.id : ''; bk.time = ''; }
  if (d.k === 'did' || d.k === 'date') bk.time = '';
  if (d.k === 'pid') S.filters.bkq = '';
  render();
};
CHANGE.bk = (val, ds) => ACT.bkSet({ k: ds.k, v: val });
CHANGE.bkReason = val => { S.bk.reason = val; };
ACT.bkConfirm = () => {
  const bk = S.bk; if (!bk.pid || !bk.time) return;
  const a = createAppt({ pid: bk.pid, did: bk.did, date: bk.date, time: bk.time, type: bk.type, src: 'Front desk', paid: bk.pay === 'now', mode: 'UPI', reason: bk.reason });
  S.modal = null; toast('Appointment booked', 'good', `${P(a.pid).name}, ${docName(D(a.did))}, ${dWhen(a.ms)}.`); render();
};
VIEWS.appts = () => {
  const db = S.db, day = curF('ad', dkey(NOW())), doc = curF('adoc', 'all'), st = curF('ast', 'all'), days = [0, 1, 2, 3, 4, 5, 6].map(i => NOW() + i * DAY);
  let rows = db.appts.filter(a => a.date === day && (doc === 'all' || a.did === doc)).sort((a, b) => a.ms - b.ms);
  if (st !== 'all') rows = rows.filter(a => st === 'open' ? ['Booked', 'Checked in', 'In consultation'].includes(a.status) : st === 'done' ? a.status === 'Completed' : ['Cancelled', 'No-show'].includes(a.status));
  const can = isR('desk', 'admin');
  return {
    title: 'Appointments', sub: 'Bookings from the patient app, the phone and the counter in one list.',
    actions: can ? `<button class="btn primary" data-act="openModal" data-name="book">${icon('calendar', 16)} Book appointment</button>` : '',
    body: `<div class="days">${days.map(t => `<button class="day ${day === dkey(t) ? 'on' : ''}" aria-pressed="${day === dkey(t)}" data-act="filt" data-key="ad" data-val="${dkey(t)}">${isToday(t) ? 'Today' : DOW[new Date(t).getDay()]}<b>${new Date(t).getDate()}</b><span class="tiny">${db.appts.filter(a => a.date === dkey(t) && !['Cancelled', 'No-show'].includes(a.status)).length} booked</span></button>`).join('')}</div>
      <div class="row wrap g12 mt12" style="margin-bottom:12px"><select class="sel sm" style="width:auto;max-width:240px" aria-label="Doctor" data-filter="adoc"><option value="all">All doctors</option>${db.doctors.filter(d => d.opd).map(d => `<option value="${d.id}"${doc === d.id ? ' selected' : ''}>${esc(docName(d))}</option>`).join('')}</select>${chipsF('ast', [['all', 'All'], ['open', 'Upcoming and waiting'], ['done', 'Seen'], ['miss', 'Cancelled or did not come']])}</div>
      <div class="panel">${table([
      { h: 'Time', c: a => `<span class="nowrap">${slotLabel(a.time)}</span>` }, { h: 'Token', c: a => a.token ? `<span class="token">${a.token}</span>` : '' }, { h: 'Patient', c: a => ptCell(P(a.pid)) },
      { h: 'Doctor', c: a => esc(docName(D(a.did))) + `<span class="sub">${a.type === 'Video' ? 'Video consult' : esc(D(a.did).room)}</span>` }, { h: 'Booked by', c: a => a.src === 'App' ? pill('Patient app', 'brand plain') : esc(a.src) },
      { h: 'Fee', c: a => a.paid ? pill('Paid', 'good') : pill('Due', 'warn') }, { h: 'Status', c: a => sp(a.status) },
      { h: '', cls: 'act', c: a => !can ? '' : (a.status === 'Booked' && a.date === dkey(NOW()) && a.type !== 'Video' ? `<button class="btn sm primary" data-act="checkIn" data-id="${a.id}">Check in</button> ` : '') + (a.status === 'Booked' ? `<button class="btn sm danger" data-act="openModal" data-name="apptCancel" data-id="${a.id}">Cancel</button>` : '') }
    ], rows, { empty: 'No appointments for this day', emptyHint: 'Use Book appointment, or wait for bookings from the app.' })}</div>`
  };
};
MODALS.apptCancel = d => { const a = APPT(d.id); return { title: 'Cancel this appointment?', size: 'narrow', body: `<div class="row" style="margin-bottom:10px">${ptCell(P(a.pid))}</div><p>${esc(docName(D(a.did)))}, ${dWhen(a.ms)}.${a.paid ? ` The fee of ${inr(a.fee)} will be refunded to the same payment method.` : ''} The patient is informed and the slot opens for others.</p>`, foot: `<button class="btn" data-act="closeModal">Keep appointment</button><button class="btn danger" data-act="apptCancelGo" data-id="${a.id}">Cancel appointment</button>` }; };
ACT.apptCancelGo = d => {
  const a = APPT(d.id); a.status = 'Cancelled';
  notifyT('appt_confirm', 'pat:' + a.pid, 'Appointment cancelled', `${docName(D(a.did))}, ${dWhen(a.ms)}.${a.paid ? ' Your fee will be refunded.' : ''}`);
  audit(`Cancelled appointment of ${P(a.pid).name} with ${docName(D(a.did))}`); S.modal = null; toast('Appointment cancelled', 'good', 'The patient has been informed.'); render();
};
VIEWS['f-adm'] = () => {
  const db = S.db, reqs = db.admReqs.filter(r => r.status === 'Requested'), today = db.admissions.filter(a => isToday(a.t0)), dcs = db.admissions.filter(a => a.status === 'Discharge in progress'), free = db.beds.filter(b => b.status === 'Available');
  return {
    title: 'Admissions', sub: 'Allot beds, collect the deposit and start the insurance request in one step.',
    actions: `<button class="btn" data-act="go" data-view="beds">${icon('bed', 16)} Bed board</button><button class="btn primary" data-act="openModal" data-name="admit">${icon('plus', 16)} New admission</button>`,
    body: `<div class="kpis">${kpi('Bed requests waiting', reqs.length, '', { color: reqs.length ? 'warn' : '' })}${kpi('Beds available', free.length, db.wards.map(w => free.filter(b => b.ward === w.id).length ? w.id + ' ' + free.filter(b => b.ward === w.id).length : '').filter(Boolean).join(', '))}${kpi('Admitted today', today.length, '')}${kpi('Discharges in progress', dcs.length, 'Beds freeing up')}</div>
      <div class="col g16 mt16">
      ${panel('Bed requests', table([
      { h: 'Patient', c: r => ptCell(P(r.pid)) }, { h: 'Reason', c: r => esc(r.dx) }, { h: 'Bed needed', c: r => r.ward === 'ICU' ? pill('ICU', 'crit plain') : esc(r.ward) }, { h: 'From', c: r => esc(r.src) + `<span class="sub">${esc(D(r.did).name)}</span>` },
      { h: 'Waiting', c: r => `<span class="nowrap">${dur(NOW() - r.t)}</span>` }, { h: 'Payer', c: r => P(r.pid).ins ? esc(P(r.pid).ins.payer) : 'Self-pay' }, { h: '', cls: 'act', c: r => `<button class="btn sm primary" data-act="openModal" data-name="admit" data-req="${r.id}">Allot bed</button>` }
    ], reqs, { empty: 'No bed requests waiting', emptyHint: 'Requests come from doctors in OPD and from Emergency.' }), { flush: true })}
      ${panel('Discharges in progress', table([
      { h: 'Bed', c: a => `<span class="token">${bedLabel(a.bed)}</span>` }, { h: 'Patient', c: a => ptCell(P(a.pid)) }, { h: 'Started', c: a => `${tHM(a.dc.t)}<span class="sub">${dur(NOW() - a.dc.t)} ago</span>` },
      { h: 'Steps done', c: a => { const n = DC_STEPS.filter(x => a.dc.steps[x[0]]).length; return `<div class="row"><div class="bar ind" style="width:90px"><i style="width:${n * 20}%"></i></div><span class="small tn">${n} of 5</span></div>`; } },
      { h: 'Waiting on', c: a => esc(DC_STEPS.filter(x => !a.dc.steps[x[0]]).map(x => x[2]).filter((v, i, arr) => arr.indexOf(v) === i).join(', ') || 'Ready to leave') }
    ], dcs, { row: a => `data-act="goAdm" data-id="${a.id}" data-tab="dc"`, empty: 'No discharge in progress' }), { flush: true })}
      ${panel('Admitted today', table([
      { h: 'Bed', c: a => `<span class="token">${bedLabel(a.bed)}</span>` }, { h: 'Patient', c: a => ptCell(P(a.pid)) }, { h: 'Diagnosis', c: a => esc(a.dx) }, { h: 'Consultant', c: a => esc(D(a.did).name) }, { h: 'Admitted', c: a => tHM(a.t0) }, { h: 'Payer', c: a => esc(a.payer.name) }
    ], today, { row: a => `data-act="goAdm" data-id="${a.id}"`, empty: 'No admissions yet today' }), { flush: true })}</div>`
  };
};
MODALS.admit = d => {
  const db = S.db, req = d.req && db.admReqs.find(r => r.id === d.req), pid = req ? req.pid : d.pid || '', p = pid && P(pid), free = db.beds.filter(b => b.status === 'Available');
  const wantW = req ? { ICU: 'ICU', General: p && p.sex === 'F' ? 'GWF' : 'GWM', 'Semi-private': 'SP', Private: 'PR' }[req.ward] : null, bedDef = d.bed || (free.find(b => b.ward === wantW) || free[0] || {}).id;
  const pts = db.patients.filter(x => !curAdm(x.id)).slice().sort((a, b) => a.name.localeCompare(b.name));
  return {
    title: req ? 'Allot bed' : 'New admission', form: 'admit',
    body: `${req ? `<input type="hidden" name="req" value="${req.id}">` : ''}${p ? `<input type="hidden" name="pid" value="${p.id}"><div class="row" style="margin-bottom:12px">${ptCell(p)}${p.allergies.length ? pill('Allergy: ' + p.allergies.join(', '), 'crit') : ''}</div>` : fs('Patient', 'pid', [['', 'Choose a registered patient'], ...pts.map(x => [x.id, `${x.name}, ${x.age} ${x.sex}, ${x.uhid}`])], '', { attrs: 'data-change="admPt"' })}
      ${free.length ? `<div class="form-grid ${p ? '' : 'mt12'}">${fs('Bed', 'bed', free.map(b => [b.id, `${bedLabel(b.id)}, ${WARD(b.ward).name}, ${inr(WARD(b.ward).rate)} a day`]), bedDef, { full: true })}${fs('Consultant', 'did', db.doctors.filter(x => !x.visiting && !x.rmo).map(x => [x.id, x.name]), req ? req.did : 'D01')}${fi('Diagnosis on admission', 'dx', req ? req.dx : '', { ph: 'For example fever under evaluation' })}
      ${fs('Who pays', 'payer', p && p.ins ? [['ins', p.ins.payer + (p.ins.type === 'TPA' ? ' (cashless)' : '')], ['self', 'Self-pay']] : [['self', 'Self-pay']], p && p.ins ? 'ins' : 'self')}${fi('Deposit collected (₹)', 'deposit', p && p.ins ? (p.ins.type === 'PMJAY' ? 0 : 5000) : 10000, { type: 'number', attrs: 'min="0" step="500"' })}${fs('Deposit paid by', 'mode', ['UPI', 'Card', 'Cash'])}</div>
      <p class="hint mt12">Saving informs the ward nurse, the consultant and the family. For insured patients the pre-authorisation request goes to the insurer at once.</p>` : `<div class="alert warn mt12">${icon('alert')}<div>No bed is available right now. Mark a cleaned bed as ready on the bed board, or wait for a discharge to complete.</div></div>`}`,
    foot: `<button type="button" class="btn" data-act="closeModal">Cancel</button>${free.length ? '<button class="btn primary" type="submit">Admit patient</button>' : ''}`
  };
};
CHANGE.admPt = val => { S.modal.data.pid = val; render(); };
FORM.admit = d => {
  if (!d.pid) { toast('Choose the patient', 'warn'); return; }
  const bed = BEDX(d.bed); if (!bed || bed.status !== 'Available') { toast('That bed is no longer available', 'warn'); return; }
  const req = d.req && S.db.admReqs.find(r => r.id === d.req);
  const a = admitPatient({ pid: d.pid, did: d.did, bed: d.bed, dx: d.dx.trim() || (req ? req.dx : ''), icd: req && req.icd, payer: d.payer, deposit: d.deposit, mode: d.mode });
  if (req) req.status = 'Allocated';
  const er = S.db.er.find(e => e.pid === d.pid && !['Admitted', 'Discharged'].includes(e.status)); if (er) er.status = 'Admitted';
  S.modal = null; toast(`Admitted to ${bedLabel(a.bed)}`, 'good', `${P(a.pid).name}. Ward, doctor and family informed.`); render();
};

/* ====================== PHARMACY ====================== */
const rxShort = r => r.items.filter(i => ITEM(i.itemId).stock < i.qty);
VIEWS['rx-queue'] = () => {
  const db = S.db, tab = curTab('rxq', 'todo'), rows = db.rxOrders.filter(r => tab === 'todo' ? r.status === 'Pending' : r.status === 'Dispensed' && isToday(r.dispensedAt)).sort((a, b) => tab === 'todo' ? (b.src === 'Discharge') - (a.src === 'Discharge') || a.t - b.t : b.dispensedAt - a.dispensedAt);
  const can = isR('pharmacy', 'admin');
  return {
    title: 'Dispensing queue', sub: 'Prescriptions arrive here the moment the doctor finishes. Discharge medicines come first.',
    body: tabs('rxq', [['todo', 'To dispense', db.rxOrders.filter(r => r.status === 'Pending').length], ['done', 'Dispensed today', db.rxOrders.filter(r => r.status === 'Dispensed' && isToday(r.dispensedAt)).length]]) + `<div class="panel mt16">${table([
      { h: 'Patient', c: r => ptCell(P(r.pid), r.admId ? 'bed ' + bedLabel(AD(r.admId).bed) : '') }, { h: 'From', c: r => pill(r.src === 'OPD' ? 'OPD prescription' : r.src, r.src === 'Discharge' ? 'warn plain' : r.src === 'OPD' ? 'plain' : 'brand plain') + `<span class="sub">${esc(D(r.did).name)}</span>` },
      { h: 'Medicines', c: r => `<b>${r.items.length} item${r.items.length > 1 ? 's' : ''}</b><span class="sub">${esc(r.items.map(i => i.name.split(' ').slice(0, 2).join(' ')).join(', '))}</span>` },
      tab === 'todo' ? { h: 'Waiting', c: r => `<span class="nowrap">${dur(NOW() - r.t)}</span>` } : { h: 'Dispensed', c: r => tHM(r.dispensedAt) },
      { h: 'Stock', c: r => tab !== 'todo' ? pill('Given', 'good') : rxShort(r).length ? pill(rxShort(r).length + ' item short', 'crit') : pill('All in stock', 'good') },
      { h: '', cls: 'act', c: r => tab === 'todo' && can ? `<button class="btn sm primary" data-act="openModal" data-name="dispense" data-id="${r.id}">Dispense</button>` : r.encId ? `<button class="btn sm" data-act="openModal" data-name="rxDoc" data-id="${r.encId}">Prescription</button>` : '' }
    ], rows, { empty: tab === 'todo' ? 'Nothing to dispense' : 'Nothing dispensed yet today', emptyHint: tab === 'todo' ? 'New prescriptions appear here on their own.' : '' })}</div>`
  };
};
MODALS.dispense = d => {
  const r = RXO(d.id), p = P(r.pid), ipd = !!r.admId, h1 = r.items.filter(i => ITEM(i.itemId).sched === 'H1');
  const total = r.items.reduce((s, i) => s + Math.min(i.qty, ITEM(i.itemId).stock) * ITEM(i.itemId).mrp, 0);
  return {
    title: 'Dispense medicines', size: 'wide', form: 'dispense',
    body: `<input type="hidden" name="id" value="${r.id}"><div class="row wrap" style="margin-bottom:12px">${ptCell(p, r.admId ? 'bed ' + bedLabel(AD(r.admId).bed) : '')}<span class="grow"></span><span class="small muted">Prescribed by ${esc(D(r.did).name)}, ${dWhen(r.t)}</span></div>
      ${p.allergies.length ? `<div class="alert crit" style="margin-bottom:10px">${icon('alert')}<div>Allergy on record: <b>${esc(p.allergies.join(', '))}</b></div></div>` : ''}
      <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Medicine</th><th>As prescribed</th><th>Batch and expiry</th><th class="tr">In stock</th><th class="tr">Give</th><th class="tr">MRP</th><th class="tr">Amount</th></tr></thead><tbody>${r.items.map((i, n) => { const it = ITEM(i.itemId), q = Math.min(i.qty, it.stock); return `<tr><td><b>${esc(it.name)}</b>${it.sched === 'H1' ? ' ' + pill('Schedule H1', 'warn plain') : ''}${it.stock < i.qty ? `<span class="sub" style="color:var(--crit)">${it.stock ? 'Only ' + it.stock + ' left. Give the rest later.' : 'Out of stock. Ask the doctor for a substitute.'}</span>` : ''}</td><td>${i.dose ? esc(i.dose) + ', ' + (FREQ_TXT[i.freq] || i.freq).toLowerCase() + ', ' + i.days + ' days' : esc(i.note || 'As indented')}<span class="sub">Quantity ${i.qty}</span></td><td>${it.batch}<span class="sub">${dFull(it.exp)}</span></td><td class="tr tn">${it.stock}</td><td class="tr"><input class="inp sm" style="width:64px;text-align:right" type="number" min="0" max="${it.stock}" name="q${n}" id="dq-${n}" value="${q}" aria-label="Quantity to give"></td><td class="tr tn">${inr(it.mrp)}</td><td class="tr tn">${inr(q * it.mrp)}</td></tr>`; }).join('')}</tbody></table></div>
      ${h1.length ? `<div class="alert warn mt12">${icon('info')}<div>${h1.map(i => esc(i.name)).join(', ')}: a Schedule H1 register entry is made automatically with the patient, the prescriber and the quantity.</div></div>` : ''}
      <div class="row wrap mt12 g16"><span>Total at prescribed quantity: <b>${inr(total)}</b></span>${ipd ? `<span class="muted small">Added to the in-patient bill. Nothing to collect now.</span>` : `<div style="width:160px">${fs('Paid by', 'mode', ['UPI', 'Cash', 'Card'])}</div>`}</div>`,
    foot: `<button type="button" class="btn" data-act="closeModal">Cancel</button><button class="btn primary" type="submit">${ipd ? 'Dispense and add to bill' : 'Dispense and collect payment'}</button>`
  };
};
FORM.dispense = d => {
  const db = S.db, r = RXO(d.id), p = P(r.pid), lines = []; let total = 0;
  r.items.forEach((i, n) => { const it = ITEM(i.itemId), q = Math.max(0, Math.min(+d['q' + n] || 0, it.stock)); if (!q) return; const was = it.stock; it.stock -= q; total += q * it.mrp; lines.push({ d: it.name, q, r: it.mrp });
    if (it.sched === 'H1') db.h1log.unshift({ t: NOW(), item: it.name, qty: q, pid: p.id, did: r.did });
    if (it.stock < it.reorder && was >= it.reorder) notifyT('stock', 'role:pharmacy', `Low stock: ${it.name}`, `${it.stock} left, reorder level ${it.reorder}.`, { kind: 'warn', go: { view: 'inventory' } });
    if (it.stock === 0) notifyT('stock', 'role:pharmacy', `Out of stock: ${it.name}`, 'Add it to a purchase order.', { kind: 'crit', go: { view: 'inventory' } }); });
  if (!lines.length) { toast('Nothing to dispense', 'warn', 'Every item is out of stock or the quantity is zero.'); return; }
  r.status = 'Dispensed'; r.dispensedAt = NOW();
  if (r.admId) {
    const a = AD(r.admId); a.charges.push({ d: 'Pharmacy and consumables', amt: total, t: NOW(), k: 'Pharmacy' });
    if (r.src === 'Discharge' && a.dc) { a.dc.steps.meds = true; notify('role:nurse', `Discharge medicines ready: ${bedLabel(a.bed)}`, `${p.name}. Collect from the pharmacy and explain to the family.`, { go: { view: 'adm', id: a.id, tab: 'dc' } }); }
    else notify('role:nurse', `Indent ready: ${bedLabel(a.bed)}`, `${lines.length} item(s) for ${p.name}.`, { go: { view: 'adm', id: a.id, tab: 'orders' } });
  } else {
    db.invoices.unshift({ id: nid('INV'), pid: p.id, kind: 'Pharmacy', t: NOW(), items: lines, total, paid: total, mode: d.mode || 'UPI', status: 'Paid', rxId: r.id, paidAt: NOW() });
    notifyT('meds', 'pat:' + p.id, 'Your medicines are ready', `${lines.length} medicine(s), ${inr(total)} paid. Dose reminders are set in the app.`);
  }
  audit(`Dispensed ${lines.length} item(s) for ${p.name}, ${inr(total)}`); S.modal = null; toast('Medicines dispensed', 'good', `${inr(total)}. Stock updated.`); render();
};
VIEWS.inventory = () => {
  const db = S.db, now = NOW(), q = curF('iq').trim().toLowerCase(), f = curF('if', 'all'), can = isR('pharmacy', 'admin');
  const low = i => i.stock > 0 && i.stock < i.reorder, soon = i => i.exp - now < 30 * DAY;
  let rows = db.items.filter(i => !q || i.name.toLowerCase().includes(q) || i.cls.toLowerCase().includes(q));
  rows = f === 'low' ? rows.filter(low) : f === 'out' ? rows.filter(i => !i.stock) : f === 'exp' ? rows.filter(soon) : f === 'h1' ? rows.filter(i => i.sched === 'H1') : rows;
  const inPo = id => db.pos.some(p => p.status !== 'Received' && p.lines.some(l => l.itemId === id));
  return {
    title: 'Medicine stock', sub: 'Stock comes down with every dispense. Reorder and expiry alerts are raised on their own.',
    actions: `<button class="btn" data-act="go" data-view="${isR('pharmacy') ? 'po' : 'rx-queue'}">${isR('pharmacy') ? icon('truck', 16) + ' Purchase orders' : icon('pill', 16) + ' Pharmacy queue'}</button>`,
    body: `<div class="kpis">${kpi('Medicines listed', db.items.length, '')}${kpi('Below reorder level', db.items.filter(low).length, '', { color: 'warn' })}${kpi('Out of stock', db.items.filter(i => !i.stock).length, '', { color: 'crit' })}${kpi('Expiring within 30 days', db.items.filter(soon).length, '', { color: 'warn' })}${kpi('Stock value at MRP', inr(db.items.reduce((s, i) => s + i.stock * i.mrp, 0)), '')}</div>
      <div class="row wrap g12 mt16" style="margin-bottom:12px">${searchBox('iq', 'Search medicine or group', 280)}${chipsF('if', [['all', 'All'], ['low', 'Low stock'], ['out', 'Out of stock'], ['exp', 'Expiring soon'], ['h1', 'Schedule H1']])}</div>
      <div class="panel">${table([
      { h: 'Medicine', c: i => `<b>${esc(i.name)}</b><span class="sub">${esc(i.cls)}</span>` }, { h: 'Batch', c: i => i.batch }, { h: 'Expiry', c: i => soon(i) ? pill(dFull(i.exp), 'warn') : dFull(i.exp) },
      { h: 'Stock', c: i => `<div class="row"><span class="tn b" style="width:44px;text-align:right">${i.stock}</span><div class="bar ${!i.stock ? 'crit' : low(i) ? 'warn' : ''}" style="width:90px"><i style="width:${Math.min(100, Math.round(50 * i.stock / i.reorder))}%"></i></div></div><span class="sub">Reorder at ${i.reorder}</span>` },
      { h: 'MRP', c: i => inr(i.mrp), r: 1 }, { h: 'Schedule', c: i => i.sched === 'H1' ? pill('H1', 'warn plain') : i.sched },
      { h: '', cls: 'act', c: i => !can || !(low(i) || !i.stock) ? '' : inPo(i.id) ? pill('On order', 'info') : `<button class="btn sm" data-act="poAdd" data-id="${i.id}">Add to purchase order</button>` }
    ], rows, { empty: 'No medicine matches' })}</div>${db.h1log.length ? `<p class="hint mt8">Schedule H1 register: ${db.h1log.length} entr${db.h1log.length > 1 ? 'ies' : 'y'} made in this session.</p>` : ''}`
  };
};
ACT.poAdd = d => {
  const db = S.db, it = ITEM(d.id); let po = db.pos.find(p => p.status === 'Draft');
  if (!po) { po = { id: 'PO-' + (2293 + db.pos.length), supplier: 'Mediline Distributors', t: NOW(), status: 'Draft', lines: [] }; db.pos.unshift(po); }
  po.lines.push({ itemId: it.id, qty: it.reorder * 2 }); audit(`Added ${it.name} to ${po.id}`); toast('Added to purchase order', 'good', `${it.name}, ${it.reorder * 2} units in ${po.id}.`); render();
};
VIEWS.po = () => {
  const db = S.db, val = p => p.lines.reduce((s, l) => s + l.qty * ITEM(l.itemId).mrp * 0.72, 0);
  return {
    title: 'Purchase orders', sub: 'Raise orders from low-stock alerts and receive goods against them.',
    body: `<div class="panel">${table([
      { h: 'Order', c: p => `<b>${p.id}</b><span class="sub">${dWhen(p.t)}</span>` }, { h: 'Supplier', c: p => esc(p.supplier) + '<span class="sub">Sample supplier</span>' },
      { h: 'Items', c: p => p.lines.map(l => esc(ITEM(l.itemId).name) + ' × ' + l.qty).join('<br>') }, { h: 'Value (est.)', c: p => inr(val(p)), r: 1 }, { h: 'Status', c: p => sp(p.status) },
      { h: '', cls: 'act', c: p => p.status === 'Draft' ? `<button class="btn sm primary" data-act="poStep" data-id="${p.id}">Send to supplier</button>` : p.status === 'Sent' ? `<button class="btn sm primary" data-act="poStep" data-id="${p.id}">Goods received</button>` : '' }
    ], db.pos.slice().sort((a, b) => b.t - a.t))}</div><p class="hint mt8">Receiving goods adds the quantity to stock with a new batch and expiry.</p>`
  };
};
ACT.poStep = d => {
  const po = S.db.pos.find(p => p.id === d.id);
  if (po.status === 'Draft') { po.status = 'Sent'; audit(`Sent ${po.id} to ${po.supplier}`); toast('Order sent to supplier', 'good', po.id); }
  else if (po.status === 'Sent') { po.status = 'Received'; po.lines.forEach(l => { const it = ITEM(l.itemId); it.stock += l.qty; it.batch = 'B' + (1000 + Math.floor(Math.random() * 9000)) + 'N'; it.exp = NOW() + 540 * DAY; }); audit(`Received goods against ${po.id}`); toast('Goods received', 'good', 'Stock, batch and expiry updated.'); }
  render();
};

/* ====================== LABORATORY ====================== */
const labPaid = l => !l.invId ? null : INV(l.invId) && INV(l.invId).status === 'Paid';
VIEWS.lab = () => {
  const db = S.db, tab = curTab('lab', 'collect'), can = isR('lab', 'admin');
  const G = { collect: l => l.status === 'Ordered', run: l => ['Sample collected', 'Processing'].includes(l.status), verify: l => l.status === 'Result entered', done: l => l.status === 'Released' && isToday(l.releasedAt) };
  const rows = db.labOrders.filter(G[tab]).sort((a, b) => (b.priority === 'Urgent') - (a.priority === 'Urgent') || (tab === 'done' ? b.releasedAt - a.releasedAt : a.t - b.t));
  const btn = l => !can ? '' : l.status === 'Ordered' ? `<button class="btn sm primary" data-act="labStep" data-id="${l.id}">Collect sample</button>` : l.status === 'Sample collected' ? `<button class="btn sm primary" data-act="labStep" data-id="${l.id}">Start processing</button>` : l.status === 'Processing' ? `<button class="btn sm primary" data-act="openModal" data-name="labResult" data-id="${l.id}">Enter results</button>` : l.status === 'Result entered' ? `<button class="btn sm primary" data-act="openModal" data-name="labVerify" data-id="${l.id}">Verify and release</button>` : `<button class="btn sm" data-act="openModal" data-name="labDoc" data-id="${l.id}">Report</button>`;
  return {
    title: 'Laboratory worklist', sub: 'Every order moves through four steps. Urgent orders stay on top.',
    body: tabs('lab', [['collect', 'To collect', db.labOrders.filter(G.collect).length], ['run', 'In the lab', db.labOrders.filter(G.run).length], ['verify', 'To verify', db.labOrders.filter(G.verify).length], ['done', 'Released today', db.labOrders.filter(G.done).length]]) + `<div class="panel mt16">${table([
      { h: 'Patient', c: l => ptCell(P(l.pid), l.admId ? 'bed ' + bedLabel(AD(l.admId).bed) : l.src) }, { h: 'Tests', c: l => `<b>${esc(labTestNames(l))}</b>` + (l.priority === 'Urgent' ? ' ' + pill('Urgent', 'warn plain') : '') + `<span class="sub">Ordered by ${esc(D(l.did).name)}, ${rel(l.t)}</span>` },
      { h: 'Sample', c: l => l.sampleId ? `<span class="tn">${l.sampleId}</span>` : '<span class="faint">Not collected</span>' },
      { h: 'Payment', c: l => labPaid(l) === null ? '<span class="small muted">In-patient bill</span>' : labPaid(l) ? pill('Paid', 'good') : pill('Due', 'warn') },
      { h: 'Status', c: l => l.status === 'Released' && labHasCrit(l) ? pill('Released, critical', 'crit') : sp(l.status) }, { h: '', cls: 'act', c: btn }
    ], rows, { empty: 'Nothing at this step', emptyHint: tab === 'collect' ? 'New orders appear here as soon as a doctor orders a test.' : '' })}</div>`
  };
};
ACT.labStep = d => {
  const l = LAB(d.id), p = P(l.pid);
  if (l.status === 'Ordered') { l.status = 'Sample collected'; l.sampleId = 'S' + (100000 + Math.floor(Math.random() * 899999)); audit(`Collected sample ${l.sampleId} from ${p.name}`); toast('Sample collected', 'good', `Barcode label ${l.sampleId} printed for the tubes.`); if (S.tabs.lab === 'collect' || !S.tabs.lab) S.tabs.lab = 'run'; }
  else if (l.status === 'Sample collected') { l.status = 'Processing'; audit(`Started processing ${l.sampleId}`); toast('Processing started', 'good', labTestNames(l)); }
  render();
};
MODALS.labResult = d => {
  const l = LAB(d.id), p = P(l.pid), pre = S.modal.data.pre || l.results || {};
  const block = c => {
    const t = TEST(c), r = pre[c];
    if (t.report) return `<h3 class="mt12">${esc(t.name)}</h3><div class="form-grid mt8">${fta('Findings', `f_${c}`, r ? r.findings : '', { full: true, rows: 2 })}${fta('Impression', `i_${c}`, r ? r.impression : '', { full: true, rows: 1 })}</div>`;
    if (t.qual) return `<h3 class="mt12">${esc(t.name)}</h3><div class="mt8" style="max-width:220px">${fs('Result', `q_${c}`, t.qual, r ? r.q : t.qual[0])}</div>`;
    return `<h3 class="mt12">${esc(t.name)}</h3><div class="form-grid c3 mt8">${t.params.map((par, i) => fi(`${par.p} (${par.u})`, `r_${c}_${i}`, r && r[i] ? r[i].v : '', { type: 'number', attrs: 'step="any"', hint: 'Normal ' + refTxt(par) })).join('')}</div>`;
  };
  return {
    title: 'Enter results', size: 'wide', form: 'labResult',
    body: `<input type="hidden" name="id" value="${l.id}"><div class="row wrap">${ptCell(p)}<span class="grow"></span><span class="small muted">Sample ${l.sampleId}</span><button type="button" class="btn sm" data-act="labFill" data-id="${l.id}">${icon('spark', 14)} Fill typical values</button></div>
      <p class="hint mt8">With analysers connected, these values arrive from the machine and the technician only verifies them.</p>${l.tests.map(block).join('')}`,
    foot: `<button type="button" class="btn" data-act="closeModal">Cancel</button><button class="btn primary" type="submit">Save results</button>`
  };
};
ACT.labFill = d => { const l = LAB(d.id); S.modal.data.pre = seedDB.genResults(l.tests, true); render(); };
FORM.labResult = d => {
  const l = LAB(d.id), res = {}; let missing = false;
  l.tests.forEach(c => { const t = TEST(c);
    if (t.report) { res[c] = { findings: (d['f_' + c] || '').trim(), impression: (d['i_' + c] || '').trim() }; if (!res[c].findings) missing = true; }
    else if (t.qual) res[c] = { q: d['q_' + c] };
    else res[c] = t.params.map((par, i) => { const v = d[`r_${c}_${i}`]; if (v === '' || v == null || isNaN(+v)) missing = true; return { p: par.p, v: par.dec ? (+v).toFixed(par.dec) : String(+v) }; }); });
  if (missing) { toast('Fill every value before saving', 'warn', 'Use Fill typical values to speed up the demo.'); return; }
  l.results = res; l.status = 'Result entered'; audit(`Entered results for ${P(l.pid).name}: ${labTestNames(l)}`);
  S.modal = null; S.tabs.lab = 'verify'; toast('Results saved', 'good', 'Now verify and release the report.'); render();
};
MODALS.labVerify = d => {
  const l = LAB(d.id), crit = labHasCrit(l);
  return {
    title: 'Verify and release', size: 'wide',
    body: `${crit ? `<div class="alert crit" style="margin-bottom:12px">${icon('alert')}<div><b>Critical value.</b> On release, ${esc(D(l.did).name)} is alerted at once by app and SMS, and must acknowledge it.</div></div>` : labAbn(l).length ? `<div class="alert warn" style="margin-bottom:12px">${icon('info')}<div>${labAbn(l).length} value(s) outside the normal range are marked on the report.</div></div>` : ''}${labDocHTML(l)}`,
    foot: `<button class="btn" data-act="openModal" data-name="labResult" data-id="${l.id}">Correct values</button><button class="btn primary" data-act="labRelease" data-id="${l.id}">${icon('check', 16)} Verify and release</button>`
  };
};
ACT.labRelease = d => {
  const l = LAB(d.id), p = P(l.pid), crit = labHasCrit(l), abn = labAbn(l), a = l.admId && AD(l.admId), where = a ? ', ' + bedLabel(a.bed) : '';
  l.status = 'Released'; l.releasedAt = NOW(); l.critical = crit; l.seen = false;
  if (crit) { const r = abn.find(x => x.flag[0] === 'C'); notifyT('crit_lab', 'doc:' + l.did, `Critical result: ${r.p.toLowerCase()} ${r.v} ${r.u}`, `${p.name}${where}. Verified by the lab.`, { kind: 'crit', go: a ? { view: 'adm', id: a.id, tab: 'orders', lab: l.id } : { view: 'd-results', lab: l.id } }); if (a) notify('role:nurse', `Critical result in ${bedLabel(a.bed)}`, `${p.name}: ${r.p.toLowerCase()} ${r.v} ${r.u}. Doctor alerted.`, { kind: 'crit', go: { view: 'adm', id: a.id, tab: 'orders' } }); }
  else notify('doc:' + l.did, `Report released: ${labTestNames(l)}`, `${p.name}${where}. ${abn.length ? abn.length + ' value(s) out of range.' : 'All values in range.'}`, { go: { view: 'd-results', lab: l.id } });
  notifyT('lab_ready', 'pat:' + p.id, `Report ready: ${labTestNames(l)}`, abn.length ? `${abn.length} value(s) need your doctor's attention. Tap to view.` : 'All values are in the normal range. Tap to view.');
  audit(`Verified and released ${labTestNames(l)} for ${p.name}${crit ? ' with a critical value' : ''}`); S.modal = null; S.tabs.lab = 'done'; toast('Report released', crit ? 'crit' : 'good', crit ? 'Critical value: the doctor has been alerted.' : 'Doctor and patient informed.'); render();
};
VIEWS['lab-reports'] = () => {
  const q = curF('lq').trim().toLowerCase(), rows = S.db.labOrders.filter(l => l.status === 'Released' && (!q || P(l.pid).name.toLowerCase().includes(q) || labTestNames(l).toLowerCase().includes(q))).sort((a, b) => b.releasedAt - a.releasedAt).slice(0, 50);
  return {
    title: 'Released reports', sub: 'Every report stays with the patient record and in the patient app.',
    body: `<div style="margin-bottom:12px">${searchBox('lq', 'Search by patient or test', 300)}</div><div class="panel">${table([
      { h: 'Released', c: l => `<span class="nowrap">${dWhen(l.releasedAt)}</span>` }, { h: 'Patient', c: l => ptCell(P(l.pid)) }, { h: 'Tests', c: l => esc(labTestNames(l)) },
      { h: 'Result', c: l => labHasCrit(l) ? pill('Critical value', 'crit') : labAbn(l).length ? pill(labAbn(l).length + ' out of range', 'warn') : pill('In range', 'good') }, { h: 'Time taken', c: l => dur(l.releasedAt - l.t), r: 1 },
      { h: '', cls: 'act', c: l => `<button class="btn sm" data-act="openModal" data-name="labDoc" data-id="${l.id}">Report</button>` }
    ], rows, { empty: 'No report matches' })}</div>`
  };
};
VIEWS['lab-tests'] = () => ({
  title: 'Test list and rates', sub: 'Sample tests and rates. The hospital\'s own list is loaded during setup.',
  body: `<div class="panel">${table([
    { h: 'Test', c: t => `<b>${esc(t.name)}</b><span class="sub">${t.code}</span>` }, { h: 'Section', c: t => esc(t.dept) },
    { h: 'What is reported', c: t => t.report ? 'Findings and impression' : t.qual ? t.qual.join(' or ') : esc(t.params.map(p => p.p).join(', ')) }, { h: 'Usual time', c: t => t.tat }, { h: 'Rate', c: t => inr(t.price), r: 1 }
  ], S.db.tests)}</div>`
});

/* ====================== BILLING ====================== */
VIEWS['b-today'] = () => {
  const db = S.db, due = db.invoices.filter(i => i.status !== 'Paid').sort((a, b) => b.t - a.t), paid = db.invoices.filter(i => i.paid && isToday(i.paidAt || i.t)).sort((a, b) => (b.paidAt || b.t) - (a.paidAt || a.t));
  const live = db.admissions.filter(a => a.status !== 'Discharged'), bal = live.reduce((s, a) => s + ipdBill(a).balance, 0), cl = db.claims.filter(c => c.status === 'Sent' || c.status === 'Query raised'), modes = {};
  paid.forEach(i => modes[i.mode] = (modes[i.mode] || 0) + i.paid);
  return {
    title: 'Billing', sub: `${dDay(NOW())}. Bills are raised by the system as care happens. Nothing is typed twice.`,
    body: `<div class="kpis">${kpi('Collected today', inr(paid.reduce((s, i) => s + i.paid, 0)), paid.length + ' itemised receipts', { view: 'invoices' })}${kpi('Bills to collect', inr(due.reduce((s, i) => s + i.total - i.paid, 0)), due.length + (due.length === 1 ? ' bill due' : ' bills due'), { color: due.length ? 'warn' : '' })}${kpi('In-patient balance', inr(bal), live.length + ' patients admitted', { view: 'b-ipd' })}${kpi('Insurance approvals pending', cl.length, cl.some(c => c.status === 'Query raised') ? 'Includes a query from the insurer' : '', { view: 'claims', color: cl.length ? 'warn' : '' })}</div>
      <div class="grid g21 mt16"><div class="col g16">
        ${panel('Bills to collect', table([
      { h: 'Patient', c: i => ptCell(P(i.pid)) }, { h: 'Bill', c: i => `<b>${i.id}</b><span class="sub">${i.kind}: ${esc(i.items.map(x => x.d).join(', ').slice(0, 60))}</span>` }, { h: 'Raised', c: i => `<span class="nowrap">${rel(i.t)}</span>` }, { h: 'Amount', c: i => `<b>${inr(i.total - i.paid)}</b>`, r: 1 },
      { h: '', cls: 'act', c: i => `<button class="btn sm primary" data-act="openModal" data-name="pay" data-id="${i.id}">Collect payment</button>` }
    ], due, { empty: 'No bills are waiting for payment' }), { flush: true })}
        ${panel('Paid today', table([
      { h: 'Time', c: i => tHM(i.paidAt || i.t) }, { h: 'Patient', c: i => esc(P(i.pid).name) }, { h: 'Bill', c: i => i.kind }, { h: 'Paid by', c: i => esc(i.mode) }, { h: 'Amount', c: i => inr(i.paid), r: 1 },
      { h: '', cls: 'act', c: i => `<button class="btn sm" data-act="openModal" data-name="invDoc" data-id="${i.id}">Receipt</button>` }
    ], paid.slice(0, 8), { empty: 'No payments yet today' }), { flush: true })}
      </div><div class="col g16">
        ${panel('How patients paid today', Object.keys(modes).length ? hbars(Object.entries(modes).sort((a, b) => b[1] - a[1]).map(([l, v]) => ({ l, v, k: 'ind' })), { fmt: inr }) : '<span class="muted">No payments yet.</span>')}
        ${panel('Discharges waiting on billing', live.filter(a => a.dc && (!a.dc.steps.bill || !a.dc.steps.clear)).map(a => `<div class="li click" tabindex="0" data-act="goAdm" data-id="${a.id}" data-tab="dc"><span class="token">${bedLabel(a.bed)}</span><div class="grow"><b>${esc(P(a.pid).name)}</b><div class="small muted">${!a.dc.steps.bill ? 'Final bill to be generated' : a.payer.type === 'Self' ? 'Balance to be collected' : 'Insurer approval awaited'}, started ${rel(a.dc.t)}</div></div>${icon('chev', 14)}</div>`).join('') || `<div class="panel-b muted">None right now.</div>`, { flush: true })}
      </div></div>`
  };
};
MODALS.pay = d => {
  const inv = INV(d.id), p = P(inv.pid);
  return {
    title: 'Collect payment', size: 'narrow', form: 'pay',
    body: `<input type="hidden" name="id" value="${inv.id}"><div class="row" style="margin-bottom:12px">${ptCell(p)}</div>${kv([['Bill', inv.id + ', ' + inv.kind], ['For', esc(inv.items.map(x => x.d).join(', '))], ['Amount', `<b>${inr(inv.total - inv.paid)}</b>`]])}<div class="mt12">${fs('Paid by', 'mode', ['UPI', 'Cash', 'Card'])}</div><p class="hint mt8">For UPI, the counter shows a QR for this exact amount and the bill is marked paid when the bank confirms.</p>`,
    foot: `<button type="button" class="btn" data-act="closeModal">Cancel</button><button class="btn primary" type="submit">Collect ${inr(inv.total - inv.paid)}</button>`
  };
};
FORM.pay = d => { const inv = INV(d.id); payInvoice(inv, d.mode, 'desk'); S.modal = null; toast('Payment collected', 'good', `${inr(inv.total)} by ${d.mode}. Receipt sent to the patient.`); render(); };
VIEWS.invoices = () => {
  const db = S.db, q = curF('bq').trim().toLowerCase(), k = curF('bk', 'all'), st = curF('bs', 'all');
  const rows = db.invoices.filter(i => (k === 'all' || i.kind === k) && (st === 'all' || (st === 'due' ? i.status !== 'Paid' : i.status === 'Paid')) && (!q || P(i.pid).name.toLowerCase().includes(q) || i.id.toLowerCase().includes(q))).sort((a, b) => b.t - a.t).slice(0, 60);
  return {
    title: 'Bills', sub: 'OPD, laboratory, pharmacy and in-patient bills in one place.',
    body: `<div class="row wrap g12" style="margin-bottom:12px">${searchBox('bq', 'Search by patient or bill number', 280)}${chipsF('bk', [['all', 'All'], ['OPD', 'OPD'], ['Lab', 'Laboratory'], ['Pharmacy', 'Pharmacy'], ['IPD', 'In-patient']])}${chipsF('bs', [['all', 'Paid and due'], ['due', 'Due'], ['paid', 'Paid']])}</div>
      <div class="panel">${table([
      { h: 'Date', c: i => `<span class="nowrap">${dWhen(i.t)}</span>` }, { h: 'Bill', c: i => `<b>${i.id}</b><span class="sub">${i.kind}</span>` }, { h: 'Patient', c: i => ptCell(P(i.pid)) }, { h: 'Amount', c: i => inr(i.total), r: 1 },
      { h: 'Status', c: i => sp(i.status) + (i.mode ? ` <span class="small muted">${esc(i.mode)}</span>` : '') },
      { h: '', cls: 'act', c: i => `<button class="btn sm" data-act="openModal" data-name="invDoc" data-id="${i.id}">View</button>${i.status !== 'Paid' && isR('billing', 'admin', 'desk') ? ` <button class="btn sm primary" data-act="openModal" data-name="pay" data-id="${i.id}">Collect</button>` : ''}` }
    ], rows, { empty: 'No bill matches' })}</div>`
  };
};
VIEWS['b-ipd'] = () => {
  const rows = S.db.admissions.filter(a => a.status !== 'Discharged').sort((a, b) => (!!b.dc) - (!!a.dc) || a.bed.localeCompare(b.bed, undefined, { numeric: true }));
  return {
    title: 'In-patient bills', sub: 'Running bills build up on their own from bed days, visits, tests and medicines.',
    body: `<div class="panel">${table([
      { h: 'Bed', c: a => `<span class="token">${bedLabel(a.bed)}</span>` }, { h: 'Patient', c: a => ptCell(P(a.pid)) }, { h: 'Payer', c: a => esc(a.payer.name) + `<span class="sub">Day ${dayOf(a)}</span>` },
      { h: 'Bill so far', c: a => inr(ipdBill(a).total), r: 1 }, { h: 'Deposit', c: a => inr(ipdBill(a).dep), r: 1 }, { h: 'Approved', c: a => a.payer.type === 'Self' ? '<span class="faint">Not applicable</span>' : inr(ipdBill(a).approved), r: 1 },
      { h: 'Balance', c: a => { const b = ipdBill(a).balance; return `<b style="color:var(--${b ? 'warn' : 'good'})">${inr(b)}</b>`; }, r: 1 }, { h: 'Status', c: a => sp(a.status) }
    ], rows, { row: a => `data-act="goAdm" data-id="${a.id}" data-tab="${a.dc ? 'dc' : 'bill'}"` })}</div>`
  };
};
MODALS.deposit = d => {
  const a = AD(d.aid), b = ipdBill(a);
  return {
    title: d.settle ? 'Collect balance' : 'Collect deposit or payment', size: 'narrow', form: 'deposit',
    body: `<input type="hidden" name="aid" value="${a.id}"><input type="hidden" name="settle" value="${d.settle || ''}"><div class="row" style="margin-bottom:12px">${ptCell(P(a.pid), 'bed ' + bedLabel(a.bed))}</div>${kv([['Bill so far', inr(b.total)], ['Already received', inr(b.dep)], ['Balance', `<b>${inr(b.balance)}</b>`]])}<div class="form-grid mt12">${fi('Amount (₹)', 'amt', d.settle ? b.balance : Math.max(5000, Math.ceil(b.balance / 1000) * 1000), { type: 'number', attrs: 'min="1"' })}${fs('Paid by', 'mode', ['UPI', 'Card', 'Cash'])}</div>`,
    foot: `<button type="button" class="btn" data-act="closeModal">Cancel</button><button class="btn primary" type="submit">Collect payment</button>`
  };
};
FORM.deposit = d => {
  const a = AD(d.aid), amt = +d.amt; if (!(amt > 0)) { toast('Enter the amount', 'warn'); return; }
  a.deposits.push({ amt, t: NOW(), mode: d.mode });
  if (a.dc && a.payer.type === 'Self' && a.dc.steps.bill && ipdBill(a).balance === 0) a.dc.steps.clear = true;
  notifyT('bill', 'pat:' + a.pid, `Payment received: ${inr(amt)}`, `For ${P(a.pid).name}, bed ${bedLabel(a.bed)}. Receipt is in the app.`);
  audit(`Collected ${inr(amt)} by ${d.mode} for ${bedLabel(a.bed)}`); S.modal = null; toast('Payment collected', 'good', `${inr(amt)} by ${d.mode}.`); render();
};
const SERVICES = [['Dressing', 350], ['ECG (12 lead)', 250], ['Nebulisation', 150], ['Physiotherapy session', 400], ['Oxygen, per hour', 120], ['Ultrasound whole abdomen', 1200], ['Injection charges', 100], ['Ambulance, within 5 km', 800]];
MODALS.addCharge = d => ({
  title: 'Add charge', size: 'narrow', form: 'addCharge',
  body: `<input type="hidden" name="aid" value="${d.aid}">${fs('Service', 'svc', SERVICES.map(([n, r]) => [n, n + ', ' + inr(r)]))}<div class="mt12">${fi('Quantity', 'qty', 1, { type: 'number', attrs: 'min="1"' })}</div><p class="hint mt8">Sample services and rates.</p>`,
  foot: `<button type="button" class="btn" data-act="closeModal">Cancel</button><button class="btn primary" type="submit">Add to bill</button>`
});
FORM.addCharge = d => { const a = AD(d.aid), s = SERVICES.find(x => x[0] === d.svc), q = Math.max(1, +d.qty || 1); a.charges.push({ d: s[0], amt: s[1] * q, t: NOW(), k: 'Service' }); audit(`Added ${s[0]} × ${q} to the bill of ${bedLabel(a.bed)}`); S.modal = null; toast('Charge added', 'good', `${s[0]} × ${q}, ${inr(s[1] * q)}`); render(); };
function slaChip(c) {
  if (c.status !== 'Sent') return '';
  if (c.ptype !== 'TPA') return `<span class="small muted">Sent ${rel(c.t)}</span>`;
  const lim = (c.stage === 'Final' ? 180 : 60) * MIN, left = lim - (NOW() - c.t);
  return left < 0 ? pill('Over the limit by ' + dur(-left), 'crit') : pill(dur(left) + ' left', left < lim * 0.25 ? 'warn' : 'info');
}
VIEWS.claims = () => {
  const db = S.db, can = isR('billing', 'admin'), rows = db.claims.slice().sort((a, b) => (['Sent', 'Query raised'].includes(b.status)) - (['Sent', 'Query raised'].includes(a.status)) || b.t - a.t);
  return {
    title: 'Insurance desk', sub: 'Cashless requests for insured and Ayushman Bharat patients, with the insurer\'s time limit on each.',
    body: `<div class="alert info" style="margin-bottom:14px">${icon('clock')}<div>Under the insurance regulator's 2024 rules, an insurer has 1 hour to decide a cashless request and 3 hours for the final approval at discharge. The timer shows how much of that is left.</div></div>
      <div class="kpis">${kpi('Waiting for the insurer', db.claims.filter(c => c.status === 'Sent').length, '', { color: 'warn' })}${kpi('Queries to answer', db.claims.filter(c => c.status === 'Query raised').length, '', { color: 'warn' })}${kpi('Approved amount, current patients', inr(db.claims.filter(c => c.status === 'Approved' && AD(c.admId) && AD(c.admId).status !== 'Discharged').reduce((s, c) => s + (c.approved || 0), 0)), '')}</div>
      <div class="panel mt16">${table([
      { h: 'Patient', c: c => { const a = AD(c.admId); return ptCell(P(c.pid), a ? 'bed ' + bedLabel(a.bed) : ''); } }, { h: 'Payer', c: c => esc(c.payer) }, { h: 'Request', c: c => `<b>${c.stage}</b><span class="sub">${c.id}</span>` },
      { h: 'Amount', c: c => inr(c.amount) + (c.approved ? `<span class="sub">${inr(c.approved)} approved</span>` : ''), r: 1 }, { h: 'Sent', c: c => `<span class="nowrap">${rel(c.t)}</span>` },
      { h: 'Status', c: c => sp(c.status) + ' ' + slaChip(c) + (c.note ? `<span class="sub">${esc(c.note)}</span>` : '') },
      { h: '', cls: 'act', c: c => !can ? '' : c.status === 'Sent' ? `<button class="btn sm primary" data-act="openModal" data-name="claimResp" data-id="${c.id}">Record insurer's reply</button>` : c.status === 'Query raised' ? `<button class="btn sm primary" data-act="claimReply" data-id="${c.id}">Send documents</button>` : c.status === 'Approved' && c.stage === 'Pre-auth' && AD(c.admId) && AD(c.admId).status === 'Admitted' && ipdBill(AD(c.admId)).total > ipdBill(AD(c.admId)).approved * 0.8 && !db.claims.some(x => x.admId === c.admId && x.stage === 'Enhancement' && x.status !== 'Rejected') ? `<button class="btn sm" data-act="claimEnh" data-id="${c.id}">Ask for more</button>` : '' }
    ], rows, { empty: 'No insurance requests' })}</div>`
  };
};
MODALS.claimResp = d => {
  const c = S.db.claims.find(x => x.id === d.id);
  return {
    title: 'Record the insurer\'s reply', size: 'narrow', form: 'claimResp',
    body: `<input type="hidden" name="id" value="${c.id}"><div class="row" style="margin-bottom:12px">${ptCell(P(c.pid))}</div>${kv([['Payer', esc(c.payer)], ['Request', c.stage], ['Amount asked', inr(c.amount)]])}<div class="form-grid mt12">${fs('Reply', 'status', ['Approved', 'Query raised', 'Rejected'])}${fi('Amount approved (₹)', 'approved', c.amount, { type: 'number', attrs: 'min="0"' })}${fi('Note', 'note', '', { full: true, ph: 'Optional' })}</div><p class="hint mt8">With the insurer portals connected, the reply is picked up automatically.</p>`,
    foot: `<button type="button" class="btn" data-act="closeModal">Cancel</button><button class="btn primary" type="submit">Save reply</button>`
  };
};
FORM.claimResp = d => {
  const c = S.db.claims.find(x => x.id === d.id), a = AD(c.admId), p = P(c.pid);
  c.status = d.status; c.respT = NOW(); c.note = d.note.trim(); c.approved = d.status === 'Approved' ? Math.max(0, +d.approved || 0) : null;
  if (d.status === 'Approved') {
    notifyFamily(a, `${c.payer} approved ${inr(c.approved)}`, c.stage === 'Final' ? 'Final approval received. Discharge can go ahead.' : `${c.stage} approval for ${p.name}'s treatment.`);
    if (c.stage === 'Final' && a.dc) { a.dc.steps.clear = true; notify('role:nurse', `Final approval received: ${bedLabel(a.bed)}`, `${p.name} can be discharged once nursing clearance is done.`, { go: { view: 'adm', id: a.id, tab: 'dc' } }); }
  }
  audit(`${c.payer} ${d.status.toLowerCase()} ${c.stage.toLowerCase()} for ${p.name}${c.approved ? ': ' + inr(c.approved) : ''}`); S.modal = null; toast('Reply recorded', d.status === 'Approved' ? 'good' : 'warn', `${c.stage}: ${d.status.toLowerCase()}${c.approved ? ', ' + inr(c.approved) : ''}.`); render();
};
ACT.claimReply = d => { const c = S.db.claims.find(x => x.id === d.id); c.status = 'Sent'; c.t = NOW(); c.note = 'Documents sent in reply to the query.'; audit(`Replied to ${c.payer}'s query for ${P(c.pid).name}`); toast('Documents sent to the insurer', 'good', 'Progress notes and charts were attached from the patient record.'); render(); };
ACT.claimEnh = d => { const c = S.db.claims.find(x => x.id === d.id), a = AD(c.admId), b = ipdBill(a); S.db.claims.unshift({ id: nid('CL'), admId: a.id, pid: a.pid, payer: c.payer, ptype: c.ptype, stage: 'Enhancement', amount: Math.ceil((b.total * 1.4 - b.approved) / 5000) * 5000, approved: null, status: 'Sent', t: NOW(), respT: null }); audit(`Asked ${c.payer} for a higher limit for ${P(a.pid).name}`); toast('Enhancement request sent', 'good', c.payer); render(); };
VIEWS.tariff = () => {
  const db = S.db, tab = curTab('tar', 'cons'); let body = '';
  if (tab === 'cons') body = table([{ h: 'Doctor', c: d => `<b>${esc(docName(d))}</b><span class="sub">${esc(d.role)}</span>` }, { h: 'Department', c: d => esc(DEPT(d.dept).name) }, { h: 'Consultation', c: d => inr(d.fee), r: 1 }, { h: 'Video consult', c: d => inr(d.fee), r: 1 }], db.doctors.filter(d => d.opd));
  if (tab === 'beds') body = table([{ h: 'Ward', c: w => `<b>${esc(w.name)}</b>` }, { h: 'Bed charge a day', c: w => inr(w.rate), r: 1 }, { h: 'Nursing a day', c: w => inr(w.id === 'ICU' ? 1200 : 300), r: 1 }, { h: 'Consultant visit', c: w => inr(w.id === 'ICU' ? 1000 : 500), r: 1 }], db.wards);
  if (tab === 'tests') body = table([{ h: 'Test', c: t => `<b>${esc(t.name)}</b>` }, { h: 'Section', c: t => esc(t.dept) }, { h: 'Rate', c: t => inr(t.price), r: 1 }], db.tests);
  if (tab === 'svc') body = table([{ h: 'Service', c: s => `<b>${s[0]}</b>` }, { h: 'Rate', c: s => inr(s[1]), r: 1 }], SERVICES);
  return { title: 'Rate list', sub: 'Sample rates for the demo. The hospital\'s own rate list is loaded during setup and can differ by payer.', body: tabs('tar', [['cons', 'Consultation'], ['beds', 'Beds'], ['tests', 'Tests'], ['svc', 'Services']]) + `<div class="panel mt16">${body}</div>` };
};
