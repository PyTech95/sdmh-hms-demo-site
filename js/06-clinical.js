'use strict';
/* Doctor and nurse screens. */

const ME = () => ROLES.doctor.did;
const RX_SETS = {
  'Fever': [['Paracetamol 650', '1 tablet', 'TDS', 5, 'After food'], ['ORS', '1 sachet in 1 litre of water', 'SOS', 3, 'Sip through the day']],
  'Acidity': [['Pantoprazole 40 mg tablet', '1 tablet', 'OD', 14, '30 minutes before breakfast'], ['Domperidone', '1 tablet', 'TDS', 5, 'Before meals']],
  'Diabetes and BP': [['Metformin', '1 tablet', 'BD', 30, 'After food'], ['Telmisartan', '1 tablet', 'OD', 30, 'Morning']],
  'Iron deficiency': [['Ferrous ascorbate', '1 tablet', 'OD', 30, 'After lunch'], ['Vitamin C', '1 tablet', 'OD', 30, 'With the iron tablet']],
  'Cold and allergy': [['Levocetirizine', '1 tablet', 'HS', 5, 'At bedtime'], ['Paracetamol 650', '1 tablet', 'SOS', 3, 'If fever']],
  'Loose motions': [['ORS', '1 sachet in 1 litre of water', 'SOS', 3, 'After every loose stool'], ['Ondansetron 4 mg tablet', '1 tablet', 'SOS', 2, 'If vomiting']]
};
const SCRIBE = [
  [/an(a)?emia|report/i, { cc: 'Follow-up after six weeks of iron tablets. Tiredness is much better and she can climb two floors without stopping. No black stools. Periods regular.', exam: 'Mild pallor. Pulse 80 per minute, regular. No oedema. Chest clear.', advice: 'Continue iron for two more months. Iron-rich diet: green leafy vegetables, jaggery, dates. Avoid tea with meals.' }],
  [/fever/i, { cc: 'Fever for 2 days, up to 38.6 °C at home, with body ache and mild headache. No cough, no burning urination, no rash.', exam: 'Throat mildly congested. Chest clear. Abdomen soft, liver and spleen not felt.', advice: 'Plenty of fluids and rest. Return at once if there is bleeding, repeated vomiting or drowsiness.' }],
  [/diabet|sugar/i, { cc: 'Routine diabetes review. Home fasting sugars between 130 and 150. No giddiness or sweating. Walking 20 minutes on most days.', exam: 'Feet examined: pulses felt, sensation intact, no ulcer. Weight unchanged.', advice: 'Increase the walk to 30 minutes daily. Keep the home sugar chart and bring it to the next visit.' }],
  [/chest/i, { cc: 'Central chest discomfort on climbing stairs for 1 week, settles with rest in about 5 minutes. No sweating, no breathlessness at rest.', exam: 'Heart sounds normal, no murmur. Chest clear. No ankle swelling.', advice: 'Avoid exertion until the tests are reviewed. Come to Emergency at once if the pain lasts more than 15 minutes or comes at rest.' }],
  [/loose|motion|vomit/i, { cc: 'Six loose stools since last night, watery, no blood. Two episodes of vomiting. Passing urine.', exam: 'Tongue dry. Abdomen soft, mild diffuse tenderness, bowel sounds increased.', advice: 'ORS after every loose stool. Light home food, no outside food for 3 days. Return if urine output falls or blood appears in stools.' }],
  [/./, { cc: 'Complaints as told by the patient, for the last few days. No fever, no weight loss.', exam: 'General condition fair. Chest clear. Abdomen soft.', advice: 'Take medicines as advised. Come back if the symptoms get worse.' }]
];
const itemByName = n => S.db.items.find(i => i.name.startsWith(n));
const bmi = v => v && v.wt && v.ht ? (v.wt / Math.pow(v.ht / 100, 2)).toFixed(1) : '';

/* ---------- my day ---------- */
VIEWS['d-day'] = () => {
  const db = S.db, did = ME(), ap = todaysAppts(did), wait = waitingFor(did), cur = ap.find(a => a.status === 'In consultation'), next = cur || wait[0];
  const ipd = db.admissions.filter(a => a.did === did && a.status !== 'Discharged'), res = db.labOrders.filter(l => l.did === did && l.status === 'Released' && !l.seen && isToday(l.releasedAt));
  const mine = attention().filter(x => /goAdm|patient/.test(x.act) && (x.k === 'crit' || x.k === 'warn')).filter(x => { const m = x.act.match(/data-id="([^"]+)"/); if (!m) return false; const a = AD(m[1]); return a ? a.did === did : true; });
  const hero = next ? (() => { const p = P(next.pid), v = next.vitals; return `<div class="card pad" style="border-left:4px solid var(--sun)"><div class="row wrap g16"><span class="token live" style="font-size:34px;padding:8px 12px 3px">${next.token || 'Video'}</span><div class="grow" style="min-width:200px"><div class="small muted">${cur ? 'In consultation now' : 'Next patient, waiting ' + dur(NOW() - next.checkedInAt)}</div><div style="font-size:18px;font-weight:600">${esc(p.name)}, ${p.age} ${p.sex}</div><div class="muted">${esc(next.reason)}${p.allergies.length ? ' ' + pill('Allergy: ' + p.allergies.join(', '), 'crit') : ''}</div><div class="small mt4">${v ? `BP ${v.sbp}/${v.dbp}, pulse ${v.hr}, temperature ${v.temp} °C, SpO₂ ${v.spo2}%` : 'Vitals not recorded yet'}</div></div><button class="btn primary lg" data-act="consultStart" data-id="${next.id}">${icon('stetho')} ${cur ? 'Continue consultation' : 'Start consultation'}</button></div></div>`; })() : `<div class="card pad">${empty('No one is waiting', 'Patients appear here as soon as they check in.')}</div>`;
  return {
    title: 'Good day, Dr. Shekhar', sub: `${dDay(NOW())}. ${D(did).room}, ${DEPT(D(did).dept).name}.`,
    body: `<div class="kpis">${kpi('Waiting now', wait.length, wait[0] ? 'Longest wait ' + dur(NOW() - wait[0].checkedInAt) : 'No one waiting', { view: 'd-queue', color: wait.length ? 'warn' : '' })}${kpi('Seen today', `${ap.filter(a => a.status === 'Completed').length}<small>of ${ap.filter(a => !['Cancelled', 'No-show'].includes(a.status)).length}</small>`, 'Booked for today', { view: 'd-queue' })}${kpi('My in-patients', ipd.length, ipd.filter(a => a.bed.startsWith('ICU')).length + ' in ICU', { view: 'd-ipd' })}${kpi('Results to review', res.length, res.some(l => l.critical) ? 'Includes a critical value' : 'Released today', { view: 'd-results', color: res.some(l => l.critical) ? 'crit' : '' })}</div>
      <div class="mt16">${hero}</div>
      <div class="grid g2 mt16">
        ${panel('Alerts for my patients', mine.length ? mine.map(attnRow).join('') : `<div class="panel-b muted">No alerts.</div>`, { flush: true })}
        ${panel('My in-patients', ipd.length ? ipd.map(a => `<div class="li click" tabindex="0" data-act="goAdm" data-id="${a.id}"><span class="token">${bedLabel(a.bed)}</span><div class="grow"><b>${esc(P(a.pid).name)}</b><div class="small muted">${esc(a.dx)}, day ${dayOf(a)}</div></div>${a.bed.startsWith('ICU') ? pill('ICU', 'brand plain') : newsChip(lastVit(a))}</div>`).join('') : `<div class="panel-b muted">No in-patients.</div>`, { flush: true })}
      </div>
      <div class="mt16">${panel('Today\'s OPD list', table([
      { h: 'Time', c: a => slotLabel(a.time) }, { h: 'Token', c: a => a.token ? `<span class="token">${a.token}</span>` : '' }, { h: 'Patient', c: a => ptCell(P(a.pid)) }, { h: 'Reason', c: a => esc(a.reason) + (a.type === 'Video' ? ' ' + pill('Video', 'info plain') : '') }, { h: 'Status', c: a => sp(a.status) }
    ], ap, { row: a => a.status === 'Checked in' || a.status === 'In consultation' ? `data-act="consultStart" data-id="${a.id}"` : `data-act="go" data-view="patient" data-id="${a.pid}"` }), { flush: true })}</div>`
  };
};

/* ---------- OPD queue ---------- */
VIEWS['d-queue'] = () => {
  const did = ME(), ap = todaysAppts(did), tab = curTab('dq', 'wait');
  const grp = { wait: ap.filter(a => ['Checked in', 'In consultation'].includes(a.status)).sort((a, b) => (b.status === 'In consultation') - (a.status === 'In consultation') || a.checkedInAt - b.checkedInAt), booked: ap.filter(a => a.status === 'Booked'), seen: ap.filter(a => a.status === 'Completed').reverse(), miss: ap.filter(a => ['No-show', 'Cancelled'].includes(a.status)) };
  const vit = a => a.vitals ? `<span class="small tn">BP ${a.vitals.sbp}/${a.vitals.dbp}, ${a.vitals.temp} °C</span>` : pill('Vitals pending', 'warn');
  const cols = [
    { h: 'Token', c: a => a.token ? `<span class="token ${a.status === 'In consultation' ? 'live' : ''}">${a.token}</span>` : '<span class="faint">None</span>' }, { h: 'Patient', c: a => ptCell(P(a.pid)) },
    { h: 'Reason', c: a => esc(a.reason) + `<span class="sub">${a.visit} visit, booked by ${a.src === 'App' ? 'patient app' : a.src.toLowerCase()}${a.type === 'Video' ? ', video consult' : ''}</span>` },
    { h: 'Slot', c: a => `<span class="nowrap">${slotLabel(a.time)}</span>` }
  ];
  if (tab === 'wait') cols.push({ h: 'Waiting', c: a => a.status === 'In consultation' ? pill('With you now', 'info') : `<span class="nowrap">${dur(NOW() - a.checkedInAt)}</span>` }, { h: 'Vitals', c: vit }, { h: '', cls: 'act', c: a => `<button class="btn sm primary" data-act="consultStart" data-id="${a.id}">${a.status === 'In consultation' ? 'Continue' : 'Start'}</button>` });
  if (tab === 'booked') cols.push({ h: 'Paid', c: a => a.paid ? pill('Paid', 'good') : pill('At counter', 'plain') }, { h: '', cls: 'act', c: a => a.type === 'Video' ? `<button class="btn sm" data-act="consultStart" data-id="${a.id}">${icon('video', 14)} Start video consult</button>` : '<span class="small muted">Not arrived yet</span>' });
  if (tab === 'seen') cols.push({ h: 'Finished', c: a => tHM(a.doneAt) }, { h: '', cls: 'act', c: a => a.encId ? `<button class="btn sm" data-act="openModal" data-name="rxDoc" data-id="${a.encId}">${icon('file', 14)} Prescription</button>` : '' });
  if (tab === 'miss') cols.push({ h: 'Status', c: a => sp(a.status) });
  return {
    title: 'OPD queue', sub: `${D(did).room}. Patients are listed in the order they checked in.`,
    body: tabs('dq', [['wait', 'Waiting', grp.wait.length], ['booked', 'Booked, not arrived', grp.booked.length], ['seen', 'Seen', grp.seen.length], ['miss', 'Did not come', grp.miss.length]]) + `<div class="panel mt16">${table(cols, grp[tab], { empty: tab === 'wait' ? 'No one is waiting' : 'Nothing here', emptyHint: tab === 'wait' ? 'Patients appear here as soon as the front desk or the app checks them in.' : '' })}</div>`
  };
};
ACT.consultStart = d => {
  const a = APPT(d.id), open = todaysAppts(a.did).find(x => x.status === 'In consultation' && x.id !== a.id);
  if (open) { toast('Finish the open consultation first', 'warn', P(open.pid).name + ' is still in consultation.'); if (!S.draft || S.draft.apptId !== open.id) S.draft = newDraft(open); go('consult', { id: open.id }); return; }
  if (a.status !== 'In consultation') {
    a.status = 'In consultation'; a.startedAt = NOW(); if (!a.checkedInAt) a.checkedInAt = NOW();
    notifyT('turn', 'pat:' + a.pid, a.type === 'Video' ? 'The doctor is ready for your video consult' : `Your turn: token ${a.token}`, a.type === 'Video' ? 'Open the app to join.' : `Please go to ${D(a.did).room}. ${D(a.did).name} is ready for you.`);
    audit(`Started consultation for ${P(a.pid).name}`);
  }
  if (!S.draft || S.draft.apptId !== a.id) S.draft = newDraft(a);
  logAccess(a.pid, 'Opened record during consultation');
  go('consult', { id: a.id });
};
const newDraft = a => ({ apptId: a.id, cc: a.reason + '.', exam: '', dx: [], rx: [], tests: [], advice: '', fu: '7', admit: false, admitWard: 'General', scribed: false });

/* ---------- consultation ---------- */
VIEWS.consult = prm => {
  const a = APPT(prm.id); if (!a) return { title: 'Consultation not found', body: empty('This appointment is not available') };
  if (a.status === 'Completed') {   /* reached again with the Back button: show the result, never a second blank form */
    const e = a.encId && S.db.encounters.find(x => x.id === a.encId);
    return { title: 'Consultation', back: ['d-queue', 'OPD queue'], sub: `${esc(P(a.pid).name)}, ${esc(D(a.did).name)}. Finished${a.doneAt ? ' at ' + tHM(a.doneAt) : ''}.`,
      body: `<div class="alert good">${icon('checkc')}<div>This consultation is finished. The prescription and orders have gone to pharmacy, laboratory, billing and the patient app.</div></div>
      <div class="row wrap mt16">${e ? `<button class="btn primary" data-act="openModal" data-name="rxDoc" data-id="${e.id}">${icon('file', 16)} View prescription</button>` : ''}<button class="btn" data-act="go" data-view="d-queue">Open the OPD queue</button><button class="btn" data-act="go" data-view="patient" data-id="${a.pid}">Patient record</button></div>` };
  }
  if (!S.draft || S.draft.apptId !== a.id) S.draft = newDraft(a);
  const db = S.db, dr = S.draft, p = P(a.pid), v = a.vitals, encs = db.encounters.filter(e => e.pid === p.id).sort((x, y) => y.t - x.t), labs = db.labOrders.filter(l => l.pid === p.id && l.status === 'Released').sort((x, y) => y.releasedAt - x.releasedAt);
  const dxq = curF('dxq').trim().toLowerCase(), rxq = curF('rxq').trim().toLowerCase();
  const dxHits = dxq.length >= 2 ? ICD.filter(([c, n]) => (n.toLowerCase().includes(dxq) || c.toLowerCase().startsWith(dxq)) && !dr.dx.some(x => x.code === c)).slice(0, 6) : [];
  const rxHits = rxq.length >= 2 ? db.items.filter(i => i.name.toLowerCase().includes(rxq) && !dr.rx.some(r => r.itemId === i.id)).slice(0, 6) : [];
  const hits = dr.rx.map(r => allergyHit(p, ITEM(r.itemId)) && r.name).filter(Boolean), cost = dr.tests.reduce((s, c) => s + TEST(c).price, 0);
  const left = `<div class="col g16">
    <div class="card pad"><div class="pt">${av(p.name, 'lg')}<div><b style="font-size:16px">${esc(p.name)}</b><span>${p.age} years, ${p.sex === 'M' ? 'male' : 'female'}</span><span>UHID ${p.uhid}</span></div></div>
      <div class="row wrap mt12">${a.token ? `<span class="token live">${a.token}</span>` : pill('Video consult', 'info plain')}${pill(a.visit + ' visit', 'plain')}${pill(p.ins ? p.ins.payer : 'Self-pay', 'plain')}</div>
      ${p.allergies.length ? `<div class="alert crit mt12">${icon('alert')}<div><b>Allergy:</b> ${esc(p.allergies.join(', '))}</div></div>` : ''}
      ${p.conditions.length ? `<div class="mt12 small"><span class="muted">Known conditions:</span> ${esc(p.conditions.join(', '))}</div>` : ''}</div>
    ${a.type === 'Video' ? `<div class="mon"><div class="mon-h"><b>Video consult</b></div><div class="center" style="padding:26px 0;color:#9DBBAC">${icon('video', 34)}<div class="small mt8">${esc(p.name)} is connected.<br>Video is simulated in the demo.</div></div></div>` : ''}
    ${panel('Vitals today', v ? `<div class="vit"><div><span>BP</span><b>${v.sbp}/${v.dbp}</b></div><div><span>Pulse</span><b>${v.hr}</b></div><div class="${v.temp >= 38 ? 'mid' : ''}"><span>Temp °C</span><b>${v.temp}</b></div><div><span>SpO₂</span><b>${v.spo2}<small>%</small></b></div><div><span>Weight</span><b>${v.wt}<small>kg</small></b></div><div><span>BMI</span><b>${bmi(v)}</b></div></div><p class="hint mt8">Recorded by ${esc(v.by)} at ${tHM(v.t)}.</p>` : `<span class="muted">Not recorded yet. The nurse records them under OPD vitals.</span>`)}
    ${panel('Earlier visits', encs.length ? encs.slice(0, 3).map(e => `<div class="li" style="padding:8px 0"><div class="grow"><b>${esc(e.dx.map(x => x.name).join(', '))}</b><div class="small muted">${dFull(e.t)}, ${esc(D(e.did).name)}. ${e.rx.length} medicine(s).</div></div><button class="btn sm" data-act="openModal" data-name="rxDoc" data-id="${e.id}">View</button></div>`).join('') : `<span class="muted">First visit to this hospital.</span>`)}
    ${panel('Latest reports', labs.length ? labs.slice(0, 2).map(l => `<div class="li" style="padding:8px 0;align-items:flex-start"><div class="grow"><b>${esc(labTestNames(l))}</b><div class="small muted">${dFull(l.releasedAt)}</div>${labAbn(l).length ? `<div class="small" style="color:var(--warn)">${labAbn(l).map(r => `${esc(r.p)} ${esc(r.v)} ${esc(r.u)} (${FLAG_TXT[r.flag].toLowerCase()})`).join(', ')}</div>` : '<div class="small" style="color:var(--good)">All values in range</div>'}</div><button class="btn sm" data-act="openModal" data-name="labDoc" data-id="${l.id}">Report</button></div>`).join('') : `<span class="muted">No reports on record.</span>`)}
  </div>`;
  const right = `<div class="col g16">
    <div class="alert info">${icon('spark')}<div class="grow"><b>AI scribe</b> listens to the consultation and drafts the notes for you to correct.${dr.scribed ? ' <b>Sample draft added below. Review it before finishing.</b>' : ''}</div><button class="btn sm" data-act="cxScribe">${icon('mic', 14)} ${dr.scribed ? 'Draft again' : 'Draft from conversation'}</button></div>
    ${panel('Complaints and examination', `<div class="field"><label for="cx-cc">Complaints</label><textarea class="ta" id="cx-cc" rows="2" data-draft="cc">${esc(dr.cc)}</textarea></div><div class="chips mt8">${COMPLAINT_CHIPS.map(c => `<button class="chip" data-act="cxChip" data-t="${c}">${icon('plus', 12)}${c}</button>`).join('')}</div><div class="field mt12"><label for="cx-exam">Examination findings</label><textarea class="ta" id="cx-exam" rows="2" data-draft="exam">${esc(dr.exam)}</textarea></div>`)}
    ${panel('Diagnosis', `${dr.dx.length ? `<div class="chips" style="margin-bottom:10px">${dr.dx.map((x, i) => `<span class="chip on">${esc(x.name)} <span class="muted">${x.code}</span><button class="btn ghost icon sm" style="width:18px;height:18px" data-act="dxDel" data-i="${i}" aria-label="Remove ${esc(x.name)}">${icon('x', 12)}</button></span>`).join('')}</div>` : ''}${searchBox('dxq', 'Type a diagnosis or ICD-10 code, for example fever or E11')}${dxHits.length ? `<div class="card mt8">${dxHits.map(([c, n]) => `<div class="li click" tabindex="0" data-act="dxAdd" data-code="${c}" style="padding:7px 12px"><div class="grow">${esc(n)}</div><span class="small muted">${c}</span></div>`).join('')}</div>` : dxq.length >= 2 ? `<p class="hint mt8">No match in the sample ICD-10 list.</p>` : ''}`)}
    ${panel('Prescription', `${hits.length ? `<div class="alert crit" style="margin-bottom:10px">${icon('alert')}<div><b>Allergy alert.</b> ${esc(hits.join(', '))} belongs to a group this patient is allergic to (${esc(p.allergies.join(', '))}). Remove it to continue.</div></div>` : ''}
      ${dr.rx.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Medicine</th><th>Dose</th><th>When</th><th>Days</th><th>Instructions</th><th></th></tr></thead><tbody>${dr.rx.map((r, i) => { const it = ITEM(r.itemId); return `<tr><td><b>${esc(r.name)}</b>${it.stock === 0 ? `<span class="sub" style="color:var(--crit)">Out of stock in pharmacy</span>` : allergyHit(p, it) ? `<span class="sub" style="color:var(--crit)">Allergy group</span>` : ''}</td><td><input class="inp sm" style="width:92px" id="rx-d-${i}" aria-label="Dose" value="${esc(r.dose)}" data-draft="rx.${i}.dose"></td><td><select class="sel sm" style="width:150px" id="rx-f-${i}" aria-label="When" data-draft="rx.${i}.freq">${Object.keys(FREQ_TXT).map(k => `<option value="${k}"${k === r.freq ? ' selected' : ''}>${FREQ_TXT[k]}</option>`).join('')}</select></td><td><input class="inp sm" style="width:58px" id="rx-n-${i}" type="number" min="1" aria-label="Days" value="${esc(r.days)}" data-draft="rx.${i}.days"></td><td><input class="inp sm" style="min-width:140px" id="rx-i-${i}" aria-label="Instructions" value="${esc(r.note)}" data-draft="rx.${i}.note"></td><td class="act"><button class="btn ghost icon sm" data-act="rxDel" data-i="${i}" aria-label="Remove ${esc(r.name)}">${icon('x', 14)}</button></td></tr>`; }).join('')}</tbody></table></div>` : `<p class="muted">No medicines added yet.</p>`}
      <div class="mt12">${searchBox('rxq', 'Add a medicine: type its name')}</div>${rxHits.length ? `<div class="card mt8">${rxHits.map(i => `<div class="li click" tabindex="0" data-act="rxAdd" data-id="${i.id}" style="padding:7px 12px"><div class="grow">${esc(i.name)}</div>${allergyHit(p, i) ? pill('Allergy group', 'crit') : i.stock === 0 ? pill('Out of stock', 'crit') : `<span class="small muted">${i.stock} in stock</span>`}</div>`).join('')}</div>` : ''}
      <div class="row wrap mt12"><span class="small muted">Quick sets:</span>${Object.keys(RX_SETS).map(k => `<button class="chip" data-act="rxSet" data-k="${k}">${k}</button>`).join('')}</div>`, {})}
    ${panel('Tests', `<div class="chips">${db.tests.map(t => `<button class="chip ${dr.tests.includes(t.code) ? 'on' : ''}" aria-pressed="${dr.tests.includes(t.code)}" data-act="testTog" data-c="${t.code}">${esc(t.name)}</button>`).join('')}</div>${dr.tests.length ? `<p class="hint mt8">${dr.tests.length} test(s), ${inr(cost)} at sample rates. The order goes to the lab and the bill to the patient's app.</p>` : ''}`)}
    ${panel('Advice and plan', `<div class="field"><label for="cx-adv">Advice</label><textarea class="ta" id="cx-adv" rows="2" data-draft="advice">${esc(dr.advice)}</textarea></div>
      <div class="form-grid mt12"><div class="field"><label for="cx-fu">Follow-up</label><select class="sel" id="cx-fu" data-draft="fu">${[['0', 'Not needed'], ['3', 'After 3 days'], ['5', 'After 5 days'], ['7', 'After 7 days'], ['14', 'After 2 weeks'], ['30', 'After 1 month']].map(([k, l]) => `<option value="${k}"${k === String(dr.fu) ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
      <div class="field"><span class="lbl">Plan</span><div class="chips"><button class="chip ${dr.admit ? '' : 'on'}" aria-pressed="${!dr.admit}" data-act="cxPlan" data-v="0">Send home</button><button class="chip ${dr.admit ? 'on' : ''}" aria-pressed="${dr.admit}" data-act="cxPlan" data-v="1">Advise admission</button></div></div>
      ${dr.admit ? `<div class="field full"><label for="cx-ward">Bed needed</label><select class="sel" id="cx-ward" data-draft="admitWard">${['General', 'Semi-private', 'Private', 'ICU'].map(w => `<option${w === dr.admitWard ? ' selected' : ''}>${w}</option>`).join('')}</select><span class="hint">The front desk gets the request and allots a bed.</span></div>` : ''}</div>`)}
    <div class="row wrap"><button class="btn primary lg" data-act="consultFinish">${icon('check')} Finish consultation</button><button class="btn lg" data-act="consultPause">Keep open and go back to queue</button></div>
  </div>`;
  return { title: 'Consultation', back: ['d-queue', 'OPD queue'], sub: `${esc(D(a.did).name)}, ${esc(D(a.did).room)}. Started ${a.startedAt ? tHM(a.startedAt) : 'now'}.`, body: `<div class="grid g12c">${left}${right}</div>` };
};
ACT.cxChip = d => { const dr = S.draft, t = d.t.toLowerCase(); dr.cc = dr.cc.trim() ? dr.cc.trim().replace(/\.$/, '') + ', ' + t + '.' : d.t + '.'; render(); };
ACT.cxScribe = () => { const a = APPT(S.draft.apptId), s = SCRIBE.find(x => x[0].test(a.reason))[1]; Object.assign(S.draft, { cc: s.cc, exam: s.exam, advice: s.advice, scribed: true }); toast('Draft added from the conversation', 'info', 'Sample output. Read and correct it before finishing.'); render(); };
ACT.dxAdd = d => { const x = ICD.find(i => i[0] === d.code); S.draft.dx.push({ code: x[0], name: x[1] }); S.filters.dxq = ''; render(); };
ACT.dxDel = d => { S.draft.dx.splice(+d.i, 1); render(); };
const addRx = (it, dose, freq, days, note) => { if (!S.draft.rx.some(r => r.itemId === it.id)) S.draft.rx.push({ itemId: it.id, name: it.name, dose: dose || (it.form === 'tab' ? '1 tablet' : it.form === 'syr' ? '5 ml' : 'As directed'), freq: freq || 'BD', days: days || 5, note: note || '' }); };
ACT.rxAdd = d => { addRx(ITEM(d.id)); S.filters.rxq = ''; render(); };
ACT.rxDel = d => { S.draft.rx.splice(+d.i, 1); render(); };
ACT.rxSet = d => { RX_SETS[d.k].forEach(r => addRx(itemByName(r[0]), r[1], r[2], r[3], r[4])); render(); };
ACT.testTog = d => { const t = S.draft.tests, i = t.indexOf(d.c); if (i >= 0) t.splice(i, 1); else t.push(d.c); render(); };
ACT.cxPlan = d => { S.draft.admit = d.v === '1'; render(); };
ACT.consultPause = () => go('d-queue');
ACT.consultFinish = () => {
  const dr = S.draft, a = APPT(dr.apptId), p = P(a.pid), doc = D(a.did), db = S.db, now = NOW();
  if (!dr.dx.length) { toast('Add a diagnosis before finishing', 'warn', 'Search by name or ICD-10 code under Diagnosis.'); return; }
  const bad = dr.rx.filter(r => allergyHit(p, ITEM(r.itemId)));
  if (bad.length) { toast('Allergy alert: remove ' + bad.map(r => r.name).join(', '), 'crit', 'This patient is allergic to ' + p.allergies.join(', ') + '.'); return; }
  const e = { id: nid('EN'), apptId: a.id, pid: p.id, did: doc.id, t: now, cc: dr.cc.trim(), exam: dr.exam.trim(), dx: dr.dx.slice(), rx: dr.rx.map(r => ({ ...r, days: +r.days || 1 })), tests: dr.tests.slice(), advice: dr.advice.trim(), fu: +dr.fu || 0, admit: dr.admit, vitals: a.vitals, labId: null };
  db.encounters.unshift(e); a.status = 'Completed'; a.doneAt = now; a.encId = e.id;
  const did = [];
  if (e.rx.length) {
    db.rxOrders.unshift({ id: nid('RX'), pid: p.id, did: doc.id, encId: e.id, t: now, src: 'OPD', admId: null, status: 'Pending', items: e.rx.map(r => ({ ...r, qty: rxQtyLive(r) })), dispensedAt: null });
    notifyT('rx_pharm', 'role:pharmacy', `New prescription: ${p.name}`, `${e.rx.length} medicine(s) from ${doc.name}.`, { go: { view: 'rx-queue' } });
    notifyT('rx_ready', 'pat:' + p.id, 'Your prescription is ready', `${doc.name} prescribed ${e.rx.length} medicine(s). Collect them from the hospital pharmacy.`);
    did.push(['pill', `Prescription sent to the pharmacy queue: ${e.rx.length} medicine(s)`]);
  }
  if (e.tests.length) {
    const lo = { id: nid('LB'), pid: p.id, did: doc.id, t: now, tests: e.tests.slice(), status: 'Ordered', src: 'OPD', admId: null, priority: 'Routine', sampleId: null, results: null, critical: false, releasedAt: null, invId: null };
    const items = e.tests.map(c => ({ d: TEST(c).name, q: 1, r: TEST(c).price })), total = items.reduce((s, i) => s + i.r, 0);
    const inv = { id: nid('INV'), pid: p.id, kind: 'Lab', t: now, items, total, paid: 0, mode: null, status: 'Due', labId: lo.id };
    lo.invId = inv.id; e.labId = lo.id; db.labOrders.unshift(lo); db.invoices.unshift(inv);
    notifyT('lab_order', 'role:lab', `New order: ${labTestNames(lo)}`, `${p.name}, from ${doc.room}.`, { go: { view: 'lab' } });
    notifyT('bill', 'pat:' + p.id, `Tests advised: ${inr(total)} to pay`, `${labTestNames(lo)}. Pay in the app or at the counter, then go to the lab.`);
    notify('role:billing', `Lab bill raised: ${p.name}`, `${inr(total)} due for ${e.tests.length} test(s).`, { go: { view: 'b-today' } });
    did.push(['flask', `Tests sent to the laboratory: ${labTestNames(lo)}`], ['receipt', `Bill of ${inr(total)} raised and sent to the patient's app`]);
  }
  if (e.admit) {
    db.admReqs.unshift({ id: nid('AR'), pid: p.id, did: doc.id, t: now, dx: e.dx[0].name, icd: e.dx[0].code, ward: dr.admitWard, src: 'OPD', status: 'Requested' });
    notifyT('adm_req', 'role:desk', `Admission request from ${doc.room}`, `${p.name}, ${dr.admitWard.toLowerCase()} bed. ${e.dx[0].name}.`, { kind: dr.admitWard === 'ICU' ? 'warn' : 'info', go: { view: 'f-adm' } });
    did.push(['bed', `Admission request sent to the front desk: ${dr.admitWard.toLowerCase()} bed`]);
  }
  if (e.fu) { notifyT('followup', 'pat:' + p.id, `Follow-up on ${dShort(now + e.fu * DAY)}`, `${doc.name} has asked you to come back after ${e.fu} days. Book from the app.`); did.push(['calendar', `Follow-up reminder set for ${dFull(now + e.fu * DAY)}`]); }
  did.push(['chat', 'Patient informed in the app, by SMS and by WhatsApp as per the alert settings']);
  audit(`Finished consultation for ${p.name}: ${e.dx.map(x => x.name).join(', ')}`);
  S.draft = null; S.filters.dxq = ''; S.filters.rxq = ''; S.view = 'd-queue'; S.params = {}; S.resetScroll = true;
  openModal('consultDone', { id: e.id, did: JSON.stringify(did) });
};
MODALS.consultDone = d => {
  const e = ENC(d.id), p = P(e.pid), did = JSON.parse(d.did), next = waitingFor(e.did)[0];
  return {
    title: 'Consultation finished',
    body: `<div class="row" style="margin-bottom:12px">${ptCell(p)}</div><p class="muted">In the same second, the system did all of this:</p>
      <div class="steps mt8">${did.map(([ic, t]) => `<div class="step done"><span class="ck">${icon('check', 13)}</span><div class="grow"><b>${esc(t)}</b></div><span style="color:var(--ink-3)">${icon(ic, 16)}</span></div>`).join('')}</div>`,
    foot: `<button class="btn" data-act="openModal" data-name="rxDoc" data-id="${e.id}">${icon('file', 16)} View prescription</button>${next ? `<button class="btn primary" data-act="consultStart" data-id="${next.id}">Call next: ${next.token}</button>` : `<button class="btn primary" data-act="closeModal">Back to queue</button>`}`
  };
};

/* ---------- my in-patients, results, schedule ---------- */
VIEWS['d-ipd'] = () => {
  const db = S.db, did = ME(), rows = db.admissions.filter(a => a.did === did && a.status !== 'Discharged').sort((a, b) => (b.bed.startsWith('ICU')) - (a.bed.startsWith('ICU')) || a.bed.localeCompare(b.bed));
  const crit = a => db.labOrders.some(l => l.admId === a.id && l.critical && !l.seen);
  return {
    title: 'My in-patients', sub: 'Open a patient for vitals, the medicine chart, notes, orders and discharge.',
    body: `<div class="kpis" style="margin-bottom:16px">${kpi('In-patients', rows.length, '')}${kpi('In ICU', rows.filter(a => a.bed.startsWith('ICU')).length, '')}${kpi('Need review', rows.filter(a => crit(a) || (!a.bed.startsWith('ICU') && news2(lastVit(a)).band !== 'low')).length, 'Critical result or early warning score', { color: 'warn' })}${kpi('Discharges in progress', rows.filter(a => a.dc).length, '')}</div>
      <div class="panel">${table([
      { h: 'Bed', c: a => `<span class="token">${bedLabel(a.bed)}</span>` }, { h: 'Patient', c: a => ptCell(P(a.pid)) }, { h: 'Diagnosis', c: a => esc(a.dx) + `<span class="sub">Day ${dayOf(a)}, ${esc(a.payer.name)}</span>` },
      { h: 'Condition', c: a => (a.bed.startsWith('ICU') ? pill('ICU', 'brand plain') : newsChip(lastVit(a))) + (crit(a) ? ' ' + pill('Critical result', 'crit') : '') },
      { h: 'Vitals taken', c: a => `<span class="nowrap">${rel(lastVit(a).t)}</span>` }, { h: 'Status', c: a => sp(a.status) }
    ], rows, { row: a => `data-act="goAdm" data-id="${a.id}"`, empty: 'You have no in-patients' })}</div>`
  };
};
VIEWS['d-results'] = () => {
  const db = S.db, did = ME(), tab = curTab('dres', 'new'), all = db.labOrders.filter(l => l.did === did && l.status === 'Released').sort((a, b) => b.releasedAt - a.releasedAt);
  const rows = tab === 'new' ? all.filter(l => !l.seen && isToday(l.releasedAt)) : all.slice(0, 30);
  return {
    title: 'Lab results', sub: 'Reports for tests you ordered. Critical values come to you the moment the lab verifies them.',
    body: tabs('dres', [['new', 'To review', all.filter(l => !l.seen && isToday(l.releasedAt)).length], ['all', 'All recent']]) + `<div class="panel mt16">${table([
      { h: 'Patient', c: l => ptCell(P(l.pid), l.admId ? 'bed ' + bedLabel(AD(l.admId).bed) : '') }, { h: 'Tests', c: l => esc(labTestNames(l)) }, { h: 'Released', c: l => `<span class="nowrap">${dWhen(l.releasedAt)}</span>` },
      { h: 'Result', c: l => labHasCrit(l) ? pill('Critical value', 'crit') + `<span class="sub">${labAbn(l).map(r => esc(r.p) + ' ' + esc(r.v)).join(', ')}</span>` : labAbn(l).length ? pill(labAbn(l).length + ' out of range', 'warn') + `<span class="sub">${labAbn(l).map(r => esc(r.p) + ' ' + esc(r.v)).join(', ')}</span>` : pill('In range', 'good') },
      { h: '', cls: 'act', c: l => `<button class="btn sm" data-act="openModal" data-name="labDoc" data-id="${l.id}">Report</button>${l.seen ? '' : ` <button class="btn sm primary" data-act="labSeen" data-id="${l.id}">Mark reviewed</button>`}` }
    ], rows, { empty: 'No new results', emptyHint: 'Results appear here when the lab releases them.' })}</div>`
  };
};
ACT.labSeen = d => { const l = LAB(d.id); l.seen = true; S.db.notifs.forEach(n => { if (n.go && n.go.lab === l.id) n.read = true; }); audit(`${l.critical ? 'Acknowledged critical value' : 'Reviewed report'} for ${P(l.pid).name}`); toast(l.critical ? 'Critical value acknowledged' : 'Marked as reviewed'); render(); };
VIEWS['d-sched'] = () => {
  const db = S.db, did = ME(), d = D(did), days = [0, 1, 2, 3, 4, 5, 6].map(i => NOW() + i * DAY), cap = 36;
  return {
    title: 'My schedule', sub: 'Sample OPD sessions: 10:00 am to 1:30 pm and 5:00 pm to 7:30 pm, 10 minutes a patient.',
    body: `<div class="panel">${table([
      { h: 'Day', c: t => `<b>${dDay(t)}</b>` }, { h: 'Booked', c: t => db.appts.filter(a => a.did === did && a.date === dkey(t) && !['Cancelled', 'No-show'].includes(a.status)).length + ' of ' + cap, r: 1 },
      { h: 'Load', c: t => { const n = db.appts.filter(a => a.did === did && a.date === dkey(t) && !['Cancelled', 'No-show'].includes(a.status)).length; return `<div class="bar ind" style="width:160px"><i style="width:${Math.round(100 * n / cap)}%"></i></div>`; } },
      { h: 'Video consults', c: t => db.appts.filter(a => a.did === did && a.date === dkey(t) && a.type === 'Video').length, r: 1 },
      { h: 'Bookings', c: t => db.blocks.some(b => b.did === did && b.date === dkey(t)) ? pill('Closed', 'crit') : pill('Open', 'good') },
      { h: '', cls: 'act', c: t => isToday(t) ? '' : `<button class="btn sm" data-act="blockDay" data-date="${dkey(t)}">${db.blocks.some(b => b.did === did && b.date === dkey(t)) ? 'Open for booking' : 'Close this day'}</button>` }
    ], days)}</div><p class="hint mt8">Closing a day removes its free slots from the patient app and the front desk at once. Patients already booked are listed for the front desk to call.</p>`
  };
};
ACT.blockDay = d => { const db = S.db, did = ME(), i = db.blocks.findIndex(b => b.did === did && b.date === d.date); if (i >= 0) db.blocks.splice(i, 1); else db.blocks.push({ did, date: d.date }); audit(`${i >= 0 ? 'Opened' : 'Closed'} bookings for ${d.date}`); toast(i >= 0 ? 'Day opened for booking' : 'Day closed for booking'); render(); };

/* ---------- nurse: ward tasks ---------- */
const NW = () => curF('nw', 'GWM');
const wardChips = () => chipsF('nw', [...S.db.wards.map(w => [w.id, w.name.replace('General Ward ', 'GW ').replace(' rooms', '').replace(' ward', '')]), ['all', 'All wards']], 'GWM');
const wardAdms = () => S.db.admissions.filter(a => a.status !== 'Discharged' && (NW() === 'all' || a.bed.startsWith(NW() + '-'))).sort((a, b) => a.bed.localeCompare(b.bed, undefined, { numeric: true }));
VIEWS['n-tasks'] = () => {
  const adms = wardAdms(), tasks = adms.flatMap(admTasks).sort((x, y) => x.pr - y.pr || x.t - y.t), over = tasks.filter(t => t.cls === 'crit' || (t.cls === 'warn' && t.k !== 'dc')).length;
  return {
    title: 'Ward tasks', sub: 'Everything due for your patients, most urgent first.',
    body: `<div style="margin-bottom:14px">${wardChips()}</div>
      <div class="kpis">${kpi('Patients', adms.length, NW() === 'all' ? 'All wards' : WARD(NW()).name)}${kpi('Overdue', over, 'Doses and observations', { color: over ? 'crit' : '' })}${kpi('Due in the next 90 minutes', tasks.filter(t => t.cls === 'info' || t.cls === '').length, '')}${kpi('Discharges in progress', adms.filter(a => a.dc).length, '')}</div>
      <div class="grid g2 mt16">
        ${panel('Due now', tasks.length ? tasks.slice(0, 14).map(t => taskRow(t, true)).join('') : `<div class="panel-b muted">Nothing is due for this ward.</div>`, { flush: true })}
        ${panel('Patients in this ward', adms.length ? adms.map(a => { const p = P(a.pid), v = lastVit(a); return `<div class="li click" tabindex="0" data-act="goAdm" data-id="${a.id}"><span class="token">${bedLabel(a.bed)}</span><div class="grow"><b>${esc(p.name)}</b>, ${p.age} ${p.sex}${p.allergies.length ? ' ' + pill('Allergy', 'crit plain') : ''}<div class="small muted">${esc(a.dx)}. Vitals ${rel(v.t)}.</div></div>${a.bed.startsWith('ICU') ? pill('ICU', 'brand plain') : newsChip(v)}<button class="btn sm" data-act="openModal" data-name="vitals" data-aid="${a.id}">Vitals</button></div>`; }).join('') : `<div class="panel-b muted">No patients in this ward.</div>`, { flush: true })}
      </div>`
  };
};
/* ---------- nurse: OPD vitals ---------- */
VIEWS['n-triage'] = () => {
  const ap = todaysAppts().filter(a => a.status === 'Checked in'), tab = curTab('tri', 'todo'), rows = ap.filter(a => tab === 'todo' ? !a.vitals : a.vitals).sort((a, b) => a.checkedInAt - b.checkedInAt);
  return {
    title: 'OPD vitals', sub: 'Record vitals for checked-in patients before they see the doctor.',
    body: tabs('tri', [['todo', 'To record', ap.filter(a => !a.vitals).length], ['done', 'Recorded, waiting for doctor', ap.filter(a => a.vitals).length]]) + `<div class="panel mt16">${table([
      { h: 'Token', c: a => `<span class="token">${a.token}</span>` }, { h: 'Patient', c: a => ptCell(P(a.pid)) }, { h: 'Doctor', c: a => esc(docName(D(a.did))) + `<span class="sub">${esc(D(a.did).room)}</span>` },
      { h: 'Checked in', c: a => `<span class="nowrap">${rel(a.checkedInAt)}</span>` }, { h: 'Reason', c: a => esc(a.reason) },
      tab === 'todo' ? { h: '', cls: 'act', c: a => `<button class="btn sm primary" data-act="openModal" data-name="opdVitals" data-id="${a.id}">${icon('heart', 14)} Record vitals</button>` } : { h: 'Vitals', c: a => `<span class="small tn">BP ${a.vitals.sbp}/${a.vitals.dbp}, pulse ${a.vitals.hr}, ${a.vitals.temp} °C, SpO₂ ${a.vitals.spo2}%</span>` }
    ], rows, { empty: tab === 'todo' ? 'No one is waiting for vitals' : 'Nothing here yet', emptyHint: tab === 'todo' ? 'Patients appear here when they check in at the desk or from the app.' : '' })}</div>`
  };
};
MODALS.opdVitals = d => {
  const a = APPT(d.id), p = P(a.pid), hot = /fever/i.test(a.reason);
  return {
    title: 'Record OPD vitals', form: 'opdVitals',
    body: `<input type="hidden" name="id" value="${a.id}"><div class="row" style="margin-bottom:12px">${ptCell(p, 'token ' + a.token)}</div>
      <div class="form-grid c3">${fi('Systolic BP', 'sbp', 122, { type: 'number' })}${fi('Diastolic BP', 'dbp', 78, { type: 'number' })}${fi('Pulse (per minute)', 'hr', hot ? 98 : 80, { type: 'number' })}${fi('Temperature (°C)', 'temp', hot ? 38.4 : 36.9, { type: 'number', attrs: 'step="0.1"' })}${fi('SpO₂ (%)', 'spo2', 98, { type: 'number' })}${fi('Weight (kg)', 'wt', p.age < 13 ? 20 : 62, { type: 'number' })}${fi('Height (cm)', 'ht', p.age < 13 ? 115 : 160, { type: 'number' })}</div>
      <p class="hint mt12">Typical values are filled in to save time in the demo. Change them as measured.</p>`,
    foot: `<button type="button" class="btn" data-act="closeModal">Cancel</button><button class="btn primary" type="submit">Save and send to doctor</button>`
  };
};
FORM.opdVitals = d => {
  const a = APPT(d.id), v = { sbp: +d.sbp, dbp: +d.dbp, hr: +d.hr, temp: +d.temp, spo2: +d.spo2, wt: +d.wt, ht: +d.ht, by: userName(), t: NOW() };
  if (!(v.sbp > v.dbp && v.sbp >= 50 && v.sbp <= 270 && v.hr >= 20 && v.hr <= 250 && v.temp >= 30 && v.temp <= 43 && v.spo2 >= 50 && v.spo2 <= 100 && v.wt > 0 && v.ht > 0)) { toast('Check the values', 'warn', 'One or more readings are missing or outside a possible range.'); return; }
  a.vitals = v; notify('doc:' + a.did, `Vitals ready: token ${a.token}`, `${P(a.pid).name}. BP ${v.sbp}/${v.dbp}, temperature ${v.temp} °C.`, { go: { view: 'd-queue' } });
  audit(`Recorded OPD vitals for ${P(a.pid).name}`); S.modal = null; toast('Vitals saved', 'good', `Token ${a.token} is ready for ${D(a.did).name}.`); render();
};
/* ---------- nurse: handover ---------- */
VIEWS['n-handover'] = () => {
  const adms = wardAdms(), signed = S.db.handover && S.db.handover[NW()];
  return {
    title: 'Shift handover', sub: 'One line for each patient, built from the chart, so nothing is missed between shifts.',
    actions: `<button class="btn primary" data-act="handSign" ${signed ? 'disabled' : ''}>${icon('check', 16)} ${signed ? 'Signed at ' + tHM(signed.t) : 'Sign handover'}</button>`,
    body: `<div style="margin-bottom:14px">${wardChips()}</div><div class="panel">${table([
      { h: 'Bed', c: a => `<span class="token">${bedLabel(a.bed)}</span>` }, { h: 'Patient', c: a => { const p = P(a.pid); return `<b>${esc(p.name)}</b>, ${p.age} ${p.sex}<span class="sub">${esc(a.dx)}, day ${dayOf(a)}</span>`; } },
      { h: 'Condition', c: a => a.bed.startsWith('ICU') ? pill('ICU', 'brand plain') : newsChip(lastVit(a)) },
      { h: 'Watch for', c: a => { const p = P(a.pid), x = []; if (p.allergies.length) x.push('Allergy: ' + p.allergies.join(', ')); x.push(a.diet); if (a.mar.some(m => m.freq === 'Continuous')) x.push('IV running'); if (a.dc) x.push('Discharge in progress'); return esc(x.join('. ')); } },
      { h: 'Due next', c: a => { const t = admTasks(a)[0]; return t ? `<span class="${t.cls === 'crit' ? 'b' : ''}" ${t.cls === 'crit' ? 'style="color:var(--crit)"' : ''}>${esc(t.text)}</span><span class="sub">${esc(t.sub)}</span>` : '<span class="faint">Nothing due</span>'; } },
      { h: 'Last nursing note', c: a => { const n = a.notes.filter(x => x.role === 'Nurse').sort((x, y) => y.t - x.t)[0]; return n ? `<span class="small">${esc(n.text.length > 90 ? n.text.slice(0, 88) + '…' : n.text)}</span>` : ''; } },
      { h: '', cls: 'act', c: a => `<button class="btn sm" data-act="openModal" data-name="note" data-aid="${a.id}">Add note</button>` }
    ], adms, { empty: 'No patients in this ward' })}</div>${signed ? `<p class="hint mt8">Signed by ${esc(signed.by)}. The incoming nurse countersigns at the start of the next shift.</p>` : ''}`
  };
};
ACT.handSign = () => { S.db.handover = S.db.handover || {}; S.db.handover[NW()] = { t: NOW(), by: userName() }; audit(`Signed shift handover for ${NW() === 'all' ? 'all wards' : WARD(NW()).name}`); toast('Handover signed', 'good', 'The incoming nurse will countersign.'); render(); };
