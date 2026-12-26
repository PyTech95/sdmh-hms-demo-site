'use strict';
/* Patient app, drawn inside a phone frame. It reads and writes the same data as the staff logins. */

const L = (en, hi) => S.pa.lang === 'hi' ? hi : en;
const paP = () => P(S.pa.pid);
const REL = { P1001: ['Self', 'स्वयं'], P1002: ['Father-in-law', 'ससुर'], P1003: ['Son', 'बेटा'] };
const REMIND_AT = { OD: '8:00 am', BD: '8:00 am, 8:00 pm', TDS: '8:00 am, 2:00 pm, 8:00 pm', QID: '6 am, 12 noon, 6 pm, 10 pm', HS: '10:00 pm', SOS: '', STAT: '' };
const FREQ_HI = { OD: 'दिन में एक बार', BD: 'दिन में दो बार', TDS: 'दिन में तीन बार', QID: 'दिन में चार बार', HS: 'सोते समय', SOS: 'ज़रूरत पड़ने पर', STAT: 'अभी, एक खुराक' };
const freqTxt = f => S.pa.lang === 'hi' ? (FREQ_HI[f] || f) : (FREQ_TXT[f] || f);
const paTop = (title, back, right) => `<div class="ph-top">${back ? `<button class="btn ghost icon sm" data-act="paBack" aria-label="${L('Back', 'पीछे')}">${icon('back')}</button>` : ''}<h2>${title}</h2>${right || ''}</div>`;
const paUnread = () => paNotifs().filter(n => !n.read).length;
const paAppts = pid => S.db.appts.filter(a => a.pid === pid).sort((a, b) => a.ms - b.ms);
const paTodayAppt = pid => paAppts(pid).find(a => a.date === dkey(NOW()) && !['Cancelled', 'No-show'].includes(a.status));
const paDue = () => S.db.invoices.filter(i => S.pa.family.includes(i.pid) && i.status !== 'Paid').sort((a, b) => b.t - a.t);
const famAdm = () => S.pa.family.map(curAdm).filter(Boolean);
const ST_HI = { 'Booked': 'बुक', 'Checked in': 'चेक-इन हो गया', 'In consultation': 'डॉक्टर के पास', 'Completed': 'पूरा हुआ', 'Cancelled': 'रद्द', 'No-show': 'नहीं आए', 'Paid': 'भुगतान हो गया', 'Due': 'बकाया', 'Released': 'रिपोर्ट तैयार', 'Ordered': 'जाँच लिखी गई', 'Sample collected': 'सैंपल लिया गया', 'Processing': 'लैब में जाँच जारी', 'Result entered': 'लैब में जाँच जारी' };
const paSt = s => pill(S.pa.lang === 'hi' ? (ST_HI[s] || s) : (s === 'Result entered' ? 'Processing' : s), STATUS_KIND[s === 'Result entered' ? 'Processing' : s] || '');
function queuePos(a) {
  const w = waitingFor(a.did), idx = w.findIndex(x => x.id === a.id), cur = todaysAppts(a.did).find(x => x.status === 'In consultation');
  const ahead = Math.max(0, idx) + (cur ? 1 : 0);
  return { ahead, now: cur ? cur.token : null, mins: ahead * 9 };
}
/* plain-language line for a lab report */
function labPlain(lo) {
  const abn = labAbn(lo), crit = labHasCrit(lo);
  if (!abn.length) return { k: 'good', t: L('All values are in the normal range.', 'सभी मान सामान्य सीमा में हैं।') };
  const names = abn.map(r => `${r.p} ${L(r.flag.includes('L') ? 'is low' : r.report ? '' : 'is high', r.flag.includes('L') ? 'कम है' : 'ज़्यादा है')}`).join(', ');
  return { k: crit ? 'crit' : 'warn', t: L(`${abn.length} value${abn.length > 1 ? 's need' : ' needs'} your doctor's attention: ${names}.`, `${abn.length} मान पर डॉक्टर की सलाह ज़रूरी है: ${names}।`) };
}

/* ---------- navigation ---------- */
const paNav = () => { S.pa.resetScroll = true; S.pa.sheet = null; render(); };
ACT.paTab = d => { S.pa.tab = d.t; S.pa.stack = []; if (d.seg) S.pa.seg[d.t] = d.seg; paNav(); };
ACT.paGo = d => { const { act, ...p } = d; S.pa.stack.push(p); if (p.scr === 'notifs') paNotifs().forEach(n => n.read = true); paNav(); };
ACT.paBack = () => {
  const top = S.pa.stack.pop();
  if (top && NAV.on && NAV.i > 0 && NAV.keys[NAV.i - 1] === navKey()) { S.pa.stack.push(top); try { history.back(); return; } catch (e) { S.pa.stack.pop(); } }
  paNav();
};
ACT.paHome = () => { S.pa.stack = []; S.pa.tab = 'home'; paNav(); };
ACT.paSeg = d => { S.pa.seg[d.k] = d.v; render(); };
ACT.paLang = () => { S.pa.lang = S.pa.lang === 'hi' ? 'en' : 'hi'; render(); };
ACT.paProfile = d => { S.pa.pid = d.pid; S.pa.stack = []; S.pa.tab = 'home'; paNav(); };
ACT.paSheet = d => { const { act, ...p } = d; S.pa.sheet = p; render(); };
ACT.paSheetClose = () => { S.pa.sheet = null; render(); };
ACT.paSheetBg = (d, el, e) => { if (e.target === el) { S.pa.sheet = null; render(); } };
ACT.paOut = () => { S.pa.out = true; S.pa.stack = []; S.pa.sheet = null; render(); };
ACT.paIn = () => { S.pa.out = false; S.pa.tab = 'home'; paNav(); };

/* ---------- actions that reach the staff side ---------- */
ACT.paCheckIn = d => { const a = APPT(d.id); if (!a || a.status !== 'Booked') return; doCheckIn(a, 'app'); render(); };
ACT.paCancel = d => { const a = APPT(d.id); a.status = 'Cancelled'; notify('role:desk', 'Cancelled from the app', `${P(a.pid).name}, ${docName(D(a.did))}, ${dWhen(a.ms)}.`, { go: { view: 'appts' } }); notifyT('appt_confirm', 'pat:' + a.pid, L('Appointment cancelled', 'अपॉइंटमेंट रद्द हुआ'), `${docName(D(a.did))}, ${dWhen(a.ms)}.`); audit(`Cancelled own appointment with ${docName(D(a.did))}`); S.pa.sheet = null; render(); };
ACT.paBook = d => {
  const b = S.pa.book || (S.pa.book = { dept: '', did: '', date: dkey(NOW()), time: '', type: 'OPD' });
  if (d.k) b[d.k] = d.v;
  if (d.k === 'did' || d.k === 'date') b.time = '';
  if (d.start) { S.pa.book = { dept: '', did: '', date: dkey(NOW()), time: '', type: d.type || 'OPD' }; S.pa.stack = [{ scr: 'bookDept' }]; return paNav(); }
  if (d.next) { S.pa.stack.push({ scr: d.next }); return paNav(); }
  render();
};
ACT.paBookGo = d => {
  const b = S.pa.book; if (!b || !b.time) return;
  const a = createAppt({ pid: S.pa.pid, did: b.did, date: b.date, time: b.time, type: b.type, src: 'App', paid: d.pay === 'now', mode: 'UPI', reason: b.reason || '' });
  S.pa.book = null; S.pa.sheet = null; S.pa.stack = [{ scr: 'booked', id: a.id }]; paNav();
};
ACT.paPayGo = d => { const inv = INV(d.id); if (!inv || inv.status === 'Paid') return; payInvoice(inv, 'UPI', 'app'); S.pa.sheet = { name: 'paid', id: inv.id }; render(); };
ACT.paDeposit = d => {
  const a = AD(d.aid), amt = +d.amt; a.deposits.push({ amt, t: NOW(), mode: 'UPI (app)' });
  notify('role:billing', `Deposit paid in the app: ${inr(amt)}`, `${P(a.pid).name}, bed ${bedLabel(a.bed)}.`, { go: { view: 'adm', id: a.id, tab: 'bill' } });
  notifyT('bill', 'pat:' + a.pid, `${L('Payment received', 'भुगतान मिल गया')}: ${inr(amt)}`, `${P(a.pid).name}, ${bedLabel(a.bed)}.`);
  audit(`Paid a deposit of ${inr(amt)} for ${P(a.pid).name} from the app`); S.pa.sheet = { name: 'depositDone', amt }; render();
};
ACT.paAmb = () => {
  const p = P('P1001');
  S.db.enquiries.unshift({ id: nid('EQ'), pid: p.id, kind: 'Ambulance', t: NOW(), status: 'Open' });
  ['role:desk', 'role:nurse', 'doc:D01'].forEach(to => notify(to, 'Ambulance requested from the app', `${p.name}, ${p.area}. Call ${p.phone} now.`, { kind: 'crit', go: { view: 'er' } }));
  audit('Requested an ambulance from the app'); S.pa.sheet = { name: 'sos', sent: '1' }; render();
};
ACT.paEnq = d => {
  S.db.enquiries.unshift({ id: nid('EQ'), pid: S.pa.pid, kind: d.kind, t: NOW(), status: 'Open' });
  notify('role:desk', `Call-back request: ${d.kind}`, `${paP().name}, ${paP().phone}.`, { go: { view: 'f-today' } });
  audit(`Asked for a call-back: ${d.kind}`); S.pa.sheet = { name: 'enqDone', kind: d.kind }; render();
};
ACT.paRemind = d => { const r = S.db.reminders; r[d.id] = !(r[d.id] ?? true); render(); };
ACT.paStar = d => { S.pa.stars = +d.n; render(); };
ACT.paFbTag = d => { const t = S.pa.fbTags || (S.pa.fbTags = []); const i = t.indexOf(d.t); if (i >= 0) t.splice(i, 1); else t.push(d.t); render(); };
ACT.paFbSend = () => {
  if (!S.pa.stars) return;
  S.db.feedback.unshift({ pid: S.pa.pid, stars: S.pa.stars, tags: (S.pa.fbTags || []).slice(), t: NOW() });
  notify('role:admin', `Patient feedback: ${S.pa.stars} of 5`, `${paP().name}${S.pa.fbTags && S.pa.fbTags.length ? '. Mentioned: ' + S.pa.fbTags.join(', ') + '.' : '.'}`, { kind: S.pa.stars <= 2 ? 'warn' : 'info', go: { view: 'reports' } });
  audit(`Gave feedback: ${S.pa.stars} of 5`); S.pa.stars = 0; S.pa.fbTags = []; S.pa.sheet = { name: 'fbDone' }; S.pa.stack = []; S.pa.tab = 'home'; render();
};

/* ---------- screens ---------- */
const PA = {};
function apptCard(a) {
  const d = D(a.did), q = a.status === 'Checked in' ? queuePos(a) : null, st = a.status;
  if (st === 'Booked') return `<div class="ph-card hero"><div class="small muted">${L('Your appointment today', 'आज आपका अपॉइंटमेंट')}</div><div class="row mt4"><b class="big num" style="font-size:34px">${slotLabel(a.time)}</b><span class="grow"></span>${a.paid ? pill(L('Fee paid', 'फ़ीस जमा'), 'good') : pill(inr(a.fee) + ' ' + L('at counter', 'काउंटर पर'), 'warn')}</div><div class="mt4"><b class="big">${esc(docName(d))}</b></div><div class="small muted">${a.type === 'Video' ? L('Video consult', 'वीडियो परामर्श') : esc(d.room) + ', ' + esc(DEPT(d.dept).name)}</div>${a.type === 'Video' ? `<p class="small muted mt8">${L('The doctor will call you here at the slot time.', 'डॉक्टर तय समय पर यहीं कॉल करेंगे।')}</p>` : `<button class="btn lg block mt12" style="background:var(--sun);border-color:var(--sun);color:#2B1C00" data-act="paCheckIn" data-id="${a.id}">${icon('checkc')} ${L('I have reached. Check in', 'मैं पहुँच गया/गई हूँ। चेक-इन करें')}</button><p class="tiny muted mt4 center">${L('No queue at the counter. You get a token here.', 'काउंटर की लाइन नहीं। टोकन यहीं मिलेगा।')}</p>`}</div>`;
  if (st === 'Checked in') return `<div class="ph-card hero"><div class="row top"><div><div class="small muted">${L('Your token', 'आपका टोकन')}</div><div class="num" style="font-size:64px;color:var(--sun)">${a.token}</div></div><span class="grow"></span><div class="tr"><div class="small muted">${L('Now with doctor', 'अभी डॉक्टर के पास')}</div><div class="num big" style="font-size:30px;color:#fff">${q.now || '– –'}</div></div></div><div class="mt8"><b class="big">${q.ahead ? L(`${q.ahead} ahead of you, about ${q.mins} min`, `आपसे पहले ${q.ahead} मरीज़, लगभग ${q.mins} मिनट`) : L('You are next', 'अगला नंबर आपका है')}</b></div><div class="small muted">${esc(docName(d))}, ${esc(d.room)}</div><div class="row mt12 small" style="gap:6px;flex-wrap:wrap">${pill(L('Checked in', 'चेक-इन'), 'good')}${a.vitals ? pill(L('Vitals done', 'जाँच हो गई'), 'good') : pill(L('Nurse will call for vitals', 'नर्स जाँच के लिए बुलाएँगी'), 'warn')}${pill(L('Doctor', 'डॉक्टर'), 'plain')}</div></div>`;
  if (st === 'In consultation') return `<div class="ph-card hero"><div class="small muted">${L('It is your turn', 'अब आपकी बारी है')}</div><div class="num" style="font-size:54px;color:var(--sun)">${a.token || L('Video', 'वीडियो')}</div><b class="big">${L('Please go to', 'कृपया जाएँ:')} ${esc(d.room)}</b><div class="small muted">${esc(docName(d))}</div></div>`;
  return `<div class="ph-card"><div class="row"><span style="color:var(--good)">${icon('checkc', 22)}</span><div class="grow"><b>${L('Visit finished at', 'विज़िट पूरी हुई:')} ${tHM(a.doneAt)}</b><div class="small muted">${esc(docName(d))}</div></div></div>${a.encId ? `<div class="row mt12"><button class="btn sm grow" data-act="paGo" data-scr="visit" data-id="${a.encId}">${icon('file', 14)} ${L('Prescription', 'पर्चा')}</button><button class="btn sm grow" data-act="paGo" data-scr="feedback">${icon('star', 14)} ${L('Rate the visit', 'फ़ीडबैक दें')}</button></div>` : ''}</div>`;
}
PA.home = () => {
  const p = paP(), a = paTodayAppt(p.id), next = !a && paAppts(p.id).find(x => x.ms > NOW() && x.status === 'Booked'), due = paDue(), adms = famAdm(), un = paUnread();
  const lastLab = S.db.labOrders.filter(l => l.pid === p.id && l.status === 'Released').sort((x, y) => y.releasedAt - x.releasedAt)[0];
  const pend = S.db.labOrders.filter(l => l.pid === p.id && l.status !== 'Released' && isToday(l.t));
  const qa = (ic, en, hi, attrs, cls) => `<button class="${cls || ''}" ${attrs}><span class="ic">${icon(ic, 22)}</span>${L(en, hi)}</button>`;
  return `<div style="background:var(--surface);padding:10px 16px 14px;border-bottom:1px solid var(--line-2)"><div class="row"><span class="ph-top mk" style="position:static;padding:0;border:1px solid var(--line);width:36px;height:36px;border-radius:9px;background:#fff;justify-content:center"><img src="assets/mark.png" alt="" style="height:26px"></span><div class="grow"><b>SDMH Care</b><div class="tiny muted" lang="hi">${L('Shanti Devi Memorial Hospital', 'शांति देवी मेमोरियल हॉस्पिटल')}</div></div><button class="btn sm" data-act="paLang" aria-label="Change language">${icon('globe', 14)} ${S.pa.lang === 'hi' ? 'English' : 'हिन्दी'}</button><button class="btn ghost icon bell" data-act="paGo" data-scr="notifs" aria-label="${L('Notifications', 'सूचनाएँ')}">${icon('bell')}${un ? `<span class="n">${un}</span>` : ''}</button></div>
      <div class="row mt12"><div class="grow"><div style="font-size:20px;font-weight:600">${L('Namaste', 'नमस्ते')}, ${esc(p.name.split(' ')[0])}</div><div class="small muted">UHID ${p.uhid}</div></div><button class="chip" data-act="paGo" data-scr="family">${icon('users', 14)} ${L(REL[p.id] ? REL[p.id][0] : 'Profile', REL[p.id] ? REL[p.id][1] : 'प्रोफ़ाइल')} ${icon('down', 12)}</button></div></div>
    <div class="ph-b">
      ${a ? apptCard(a) : next ? `<div class="ph-card"><div class="small muted">${L('Next appointment', 'अगला अपॉइंटमेंट')}</div><b>${dWhen(next.ms)}</b><div class="small muted">${esc(docName(D(next.did)))}</div></div>` : `<div class="ph-card"><b>${L('No appointment booked', 'कोई अपॉइंटमेंट बुक नहीं है')}</b><p class="small muted">${L('Book a doctor in under a minute.', 'एक मिनट में डॉक्टर बुक करें।')}</p><button class="btn primary block mt8" data-act="paBook" data-start="1">${icon('calendar', 16)} ${L('Book appointment', 'अपॉइंटमेंट बुक करें')}</button></div>`}
      ${pend.map(l => `<div class="ph-card"><div class="row"><span style="color:var(--info)">${icon('flask', 20)}</span><div class="grow"><b>${esc(labTestNames(l))}</b><div class="small muted">${L('Tests advised today', 'आज लिखी गई जाँच')}</div></div>${paSt(l.status)}</div>${l.invId && INV(l.invId).status !== 'Paid' ? `<button class="btn primary block mt8" data-act="paSheet" data-name="pay" data-id="${l.invId}">${L('Pay', 'भुगतान करें')} ${inr(INV(l.invId).total)}</button>` : ''}</div>`).join('')}
      <div class="qa">
        ${qa('calendar', 'Book doctor', 'डॉक्टर बुक करें', 'data-act="paBook" data-start="1"')}${qa('video', 'Video consult', 'वीडियो परामर्श', 'data-act="paBook" data-start="1" data-type="Video"')}${qa('flask', 'Reports', 'रिपोर्ट', 'data-act="paTab" data-t="records" data-seg="reports"')}${qa('file', 'Prescriptions', 'पर्चे', 'data-act="paTab" data-t="records" data-seg="visits"')}
        ${qa('wallet', 'Bills', 'बिल', 'data-act="paTab" data-t="bills"')}${qa('clock', 'Medicines', 'दवाइयाँ', 'data-act="paGo" data-scr="meds"')}${qa('heart', 'Services', 'सेवाएँ', 'data-act="paGo" data-scr="services"')}${qa('siren', 'Emergency', 'आपातकाल', 'data-act="paSheet" data-name="sos"', 'sos')}
      </div>
      ${adms.map(ad => { const x = P(ad.pid); return `<button class="ph-card" style="text-align:left;width:100%" data-act="paGo" data-scr="ipd" data-id="${ad.id}"><div class="row"><span class="token">${bedLabel(ad.bed)}</span><div class="grow"><b>${esc(x.name)} ${L('is admitted', 'भर्ती हैं')}</b><div class="small muted">${esc(wardOf(ad).name)}, ${L('day', 'दिन')} ${dayOf(ad)}${ad.dc ? ', ' + L('discharge in progress', 'डिस्चार्ज की प्रक्रिया जारी') : ''}</div></div>${icon('chev', 16)}</div></button>`; }).join('')}
      ${due.length ? `<div class="ph-card"><div class="row"><div class="grow"><div class="small muted">${L('To pay', 'बकाया')}</div><b class="num" style="font-size:30px">${inr(due.reduce((s, i) => s + i.total - i.paid, 0))}</b></div><button class="btn primary" data-act="paTab" data-t="bills">${L('View and pay', 'देखें और भुगतान करें')}</button></div></div>` : ''}
      ${lastLab ? (() => { const s = labPlain(lastLab); return `<button class="ph-card" style="text-align:left;width:100%" data-act="paGo" data-scr="report" data-id="${lastLab.id}"><div class="row top"><span style="color:var(--${s.k})">${icon('flask', 20)}</span><div class="grow"><b>${L('Latest report', 'ताज़ा रिपोर्ट')}: ${esc(labTestNames(lastLab))}</b><div class="small muted">${dFull(lastLab.releasedAt)}</div><div class="small mt4">${esc(s.t)}</div></div>${icon('chev', 16)}</div></button>`; })() : ''}
    </div>`;
};
PA.appts = () => {
  const p = paP(), seg = S.pa.seg.appts || 'up', all = paAppts(p.id), up = all.filter(a => ['Booked', 'Checked in', 'In consultation'].includes(a.status) && a.ms > NOW() - 6 * HR), past = all.filter(a => !up.includes(a)).reverse();
  const row = a => { const d = D(a.did); return `<div class="ph-card"><div class="row top"><div class="grow"><b>${dWhen(a.ms)}</b><div>${esc(docName(d))}</div><div class="small muted">${a.type === 'Video' ? L('Video consult', 'वीडियो परामर्श') : esc(d.room) + ', ' + esc(DEPT(d.dept).name)}</div></div><div class="tr">${paSt(a.status)}${a.token ? `<div class="mt4"><span class="token">${a.token}</span></div>` : ''}</div></div>${a.status === 'Booked' ? `<div class="row mt12">${a.date === dkey(NOW()) && a.type !== 'Video' ? `<button class="btn sm primary grow" data-act="paCheckIn" data-id="${a.id}">${L('Check in', 'चेक-इन करें')}</button>` : ''}<button class="btn sm grow" data-act="paSheet" data-name="cancel" data-id="${a.id}">${L('Cancel', 'रद्द करें')}</button></div>` : a.encId ? `<button class="btn sm block mt12" data-act="paGo" data-scr="visit" data-id="${a.encId}">${icon('file', 14)} ${L('Prescription and advice', 'पर्चा और सलाह')}</button>` : ''}</div>`; };
  return paTop(L('Appointments', 'अपॉइंटमेंट'), false) + `<div class="ph-b"><div class="seg"><button class="${seg === 'up' ? 'on' : ''}" data-act="paSeg" data-k="appts" data-v="up">${L('Upcoming', 'आने वाले')} (${up.length})</button><button class="${seg === 'past' ? 'on' : ''}" data-act="paSeg" data-k="appts" data-v="past">${L('Earlier', 'पिछले')} (${past.length})</button></div>
    ${(seg === 'up' ? up : past).map(row).join('') || `<div class="empty"><b>${seg === 'up' ? L('Nothing booked', 'कोई बुकिंग नहीं') : L('No earlier visits', 'कोई पिछली विज़िट नहीं')}</b></div>`}
    <button class="btn primary lg block" data-act="paBook" data-start="1">${icon('plus')} ${L('Book appointment', 'अपॉइंटमेंट बुक करें')}</button></div>`;
};
PA.bookDept = () => {
  const db = S.db, b = S.pa.book;
  return paTop(b.type === 'Video' ? L('Video consult', 'वीडियो परामर्श') : L('Book appointment', 'अपॉइंटमेंट बुक करें'), true) + `<div class="ph-b"><b>${L('Choose a department', 'विभाग चुनें')}</b><div class="ph-card" style="padding:2px 14px">${db.depts.filter(x => db.doctors.some(d => d.opd && d.dept === x.id)).map(x => `<button class="ph-li" data-act="paBook" data-k="dept" data-v="${x.id}" data-next="bookDoc"><div class="grow"><b>${L(x.name, x.hi)}</b><span>${S.pa.lang === 'hi' ? esc(x.name) : `<span lang="hi">${x.hi}</span>`}</span></div>${icon('chev', 16)}</button>`).join('')}</div></div>`;
};
const firstFree = did => { for (let i = 0; i < 7; i++) { const dt = dkey(NOW() + i * DAY), s = slotsFor(did, dt).find(x => x.free); if (s) return { date: dt, time: s.time, ms: s.ms }; } return null; };
PA.bookDoc = () => {
  const b = S.pa.book, docs = S.db.doctors.filter(d => d.opd && d.dept === b.dept);
  return paTop(L(DEPT(b.dept).name, DEPT(b.dept).hi), true) + `<div class="ph-b"><b>${L('Choose a doctor', 'डॉक्टर चुनें')}</b>${docs.map(d => { const f = firstFree(d.id); return `<button class="ph-card" style="text-align:left;width:100%" data-act="paBook" data-k="did" data-v="${d.id}" data-next="bookSlot"><div class="row top">${av(d.name, 'ind')}<div class="grow"><b>${esc(docName(d))}</b><div class="small muted">${esc(d.role)}${d.qual ? '<br>' + esc(d.qual) : ''}</div><div class="small mt4">${L('Fee', 'फ़ीस')} ${inr(d.fee)}${f ? `, ${L('next free', 'अगला खाली समय')} <b>${dWhen(f.ms)}</b>` : ''}</div></div>${icon('chev', 16)}</div></button>`; }).join('')}</div>`;
};
PA.bookSlot = () => {
  const b = S.pa.book, d = D(b.did), days = [0, 1, 2, 3, 4, 5, 6].map(i => NOW() + i * DAY), slots = slotsFor(b.did, b.date);
  return paTop(esc(docName(d)), true) + `<div class="ph-b"><div class="seg"><button class="${b.type === 'OPD' ? 'on' : ''}" data-act="paBook" data-k="type" data-v="OPD">${L('At the hospital', 'अस्पताल में')}</button><button class="${b.type === 'Video' ? 'on' : ''}" data-act="paBook" data-k="type" data-v="Video">${L('Video consult', 'वीडियो परामर्श')}</button></div>
    <div><b>${L('Choose a day', 'दिन चुनें')}</b><div class="days mt8">${days.map(t => `<button class="day ${b.date === dkey(t) ? 'on' : ''}" data-act="paBook" data-k="date" data-v="${dkey(t)}">${isToday(t) ? L('Today', 'आज') : DOW[new Date(t).getDay()]}<b>${new Date(t).getDate()}</b></button>`).join('')}</div></div>
    <div><b>${L('Choose a time', 'समय चुनें')}</b>${slots.length ? `<div class="slots mt8">${slots.map(s => `<button class="slot ${b.time === s.time ? 'on' : ''}" ${s.free ? '' : 'disabled'} data-act="paBook" data-k="time" data-v="${s.time}">${slotLabel(s.time)}</button>`).join('')}</div>` : `<p class="small muted mt8">${L('The doctor is not available on this day. Choose another day.', 'इस दिन डॉक्टर उपलब्ध नहीं हैं। कोई और दिन चुनें।')}</p>`}</div>
    <button class="btn primary lg block" data-act="paBook" data-next="bookPay" ${b.time ? '' : 'disabled'}>${L('Continue', 'आगे बढ़ें')}</button></div>`;
};
PA.bookPay = () => {
  const b = S.pa.book, d = D(b.did), p = paP();
  return paTop(L('Confirm booking', 'बुकिंग की पुष्टि'), true) + `<div class="ph-b"><div class="ph-card">${kv([[L('Patient', 'मरीज़'), esc(p.name)], [L('Doctor', 'डॉक्टर'), esc(docName(d))], [L('Department', 'विभाग'), L(DEPT(d.dept).name, DEPT(d.dept).hi)], [L('When', 'कब'), `<b>${dWhen(keyMs(b.date, b.time))}</b>`], [L('Where', 'कहाँ'), b.type === 'Video' ? L('Video consult in this app', 'इसी ऐप में वीडियो परामर्श') : esc(d.room)], [L('Fee', 'फ़ीस'), `<b>${inr(d.fee)}</b>`]])}</div>
    <button class="btn primary lg block" data-act="paSheet" data-name="bookPay">${icon('wallet')} ${L('Pay', 'भुगतान करें')} ${inr(d.fee)} ${L('and confirm', 'और पुष्टि करें')}</button>
    ${b.type === 'Video' ? '' : `<button class="btn lg block" data-act="paBookGo" data-pay="later">${L('Confirm now, pay at the hospital', 'अभी पुष्टि करें, भुगतान अस्पताल में')}</button>`}
    <p class="tiny muted center">${L('You can cancel free of charge up to 2 hours before the slot.', 'स्लॉट से 2 घंटे पहले तक बिना शुल्क रद्द कर सकते हैं।')}</p></div>`;
};
PA.booked = prm => {
  const a = APPT(prm.id), d = D(a.did);
  return `<div class="ph-b" style="padding-top:36px"><div class="center"><span style="color:var(--good)">${icon('checkc', 56)}</span><h2 class="mt8">${L('Appointment booked', 'अपॉइंटमेंट बुक हो गया')}</h2><p class="muted">${a.paid ? L('Fee paid. Receipt is under Bills.', 'फ़ीस जमा हो गई। रसीद बिल में है।') : L('Pay the fee at the counter when you arrive.', 'पहुँचने पर काउंटर पर फ़ीस जमा करें।')}</p></div>
    <div class="ph-card">${kv([[L('Doctor', 'डॉक्टर'), esc(docName(d))], [L('When', 'कब'), `<b>${dWhen(a.ms)}</b>`], [L('Where', 'कहाँ'), a.type === 'Video' ? L('Video consult', 'वीडियो परामर्श') : esc(d.room)]])}</div>
    <p class="small muted">${L('You will get reminders 24 hours and 2 hours before. On the day, tap Check in when you reach the hospital.', 'आपको 24 घंटे और 2 घंटे पहले रिमाइंडर मिलेगा। उस दिन अस्पताल पहुँचकर चेक-इन दबाएँ।')}</p>
    <button class="btn primary lg block" data-act="paTab" data-t="appts">${L('See my appointments', 'मेरे अपॉइंटमेंट देखें')}</button><button class="btn lg block" data-act="paHome">${L('Home', 'होम')}</button></div>`;
};
PA.records = () => {
  const p = paP(), db = S.db, seg = S.pa.seg.records || 'visits';
  const encs = db.encounters.filter(e => e.pid === p.id).sort((a, b) => b.t - a.t), labs = db.labOrders.filter(l => l.pid === p.id).sort((a, b) => b.t - a.t), adms = db.admissions.filter(a => a.pid === p.id).sort((a, b) => b.t0 - a.t0);
  let body = '';
  if (seg === 'visits') body = encs.map(e => `<button class="ph-card" style="text-align:left;width:100%" data-act="paGo" data-scr="visit" data-id="${e.id}"><div class="row top"><div class="grow"><div class="small muted">${dFull(e.t)}</div><b>${esc(e.dx.map(x => x.name).join(', '))}</b><div class="small muted">${esc(D(e.did).name)}. ${e.rx.length} ${L('medicine(s)', 'दवा')}${e.tests.length ? ', ' + e.tests.length + ' ' + L('test(s)', 'जाँच') : ''}</div></div>${icon('chev', 16)}</div></button>`).join('') || `<div class="empty"><b>${L('No visits yet', 'अभी कोई विज़िट नहीं')}</b></div>`;
  if (seg === 'reports') body = labs.map(l => { const rel0 = l.status === 'Released', s = rel0 ? labPlain(l) : null; return `<button class="ph-card" style="text-align:left;width:100%" ${rel0 ? `data-act="paGo" data-scr="report" data-id="${l.id}"` : 'disabled'}><div class="row top"><div class="grow"><div class="small muted">${dFull(l.releasedAt || l.t)}</div><b>${esc(labTestNames(l))}</b>${s ? `<div class="small mt4" style="color:var(--${s.k})">${esc(s.t)}</div>` : `<div class="small muted mt4">${L('We will alert you when the report is ready.', 'रिपोर्ट तैयार होते ही आपको सूचना मिलेगी।')}</div>`}</div>${rel0 ? icon('chev', 16) : paSt(l.status)}</div></button>`; }).join('') || `<div class="empty"><b>${L('No reports yet', 'अभी कोई रिपोर्ट नहीं')}</b></div>`;
  if (seg === 'stays') body = adms.map(a => `<button class="ph-card" style="text-align:left;width:100%" data-act="paGo" data-scr="ipd" data-id="${a.id}"><div class="row top"><div class="grow"><div class="small muted">${dFull(a.t0)}${a.dischargedAt ? ' ' + L('to', 'से') + ' ' + dFull(a.dischargedAt) : ''}</div><b>${esc(a.dx)}</b><div class="small muted">${esc(D(a.did).name)}, ${esc(wardOf(a).name)}</div></div>${a.status === 'Discharged' ? pill(L('Discharged', 'डिस्चार्ज'), 'good') : pill(L('Admitted', 'भर्ती'), 'brand')}</div></button>`).join('') || `<div class="empty"><b>${L('No hospital stays', 'कोई भर्ती रिकॉर्ड नहीं')}</b></div>`;
  return paTop(L('Health records', 'स्वास्थ्य रिकॉर्ड'), false, `<span class="small muted">${esc(p.name.split(' ')[0])}</span>`) + `<div class="ph-b"><div class="seg">${[['visits', L('Visits', 'विज़िट'), encs.length], ['reports', L('Reports', 'रिपोर्ट'), labs.length], ['stays', L('Stays', 'भर्ती'), adms.length]].map(([k, l, n]) => `<button class="${seg === k ? 'on' : ''}" data-act="paSeg" data-k="records" data-v="${k}">${l} (${n})</button>`).join('')}</div>${body}</div>`;
};
PA.visit = prm => {
  const e = ENC(prm.id), d = D(e.did), ro = S.db.rxOrders.find(r => r.encId === e.id), lo = e.labId && LAB(e.labId);
  return paTop(dFull(e.t), true) + `<div class="ph-b">
    <div class="ph-card"><div class="row top">${av(d.name, 'ind')}<div class="grow"><b>${esc(d.name)}</b><div class="small muted">${esc(d.role)}</div></div></div><div class="mt12"><div class="small muted">${L('Diagnosis', 'निदान')}</div><b>${esc(e.dx.map(x => x.name).join(', '))}</b></div>${e.cc ? `<div class="mt8 small muted">${esc(e.cc)}</div>` : ''}</div>
    ${e.rx.length ? `<div class="ph-card"><div class="row"><h3 class="grow">${L('Medicines', 'दवाइयाँ')}</h3>${ro ? (ro.status === 'Dispensed' ? pill(L('Collected', 'ले ली गईं'), 'good') : pill(L('Ready at pharmacy', 'फ़ार्मेसी में तैयार'), 'warn')) : ''}</div>${e.rx.map(r => `<div class="ph-li"><span style="color:var(--brand)">${icon('pill', 18)}</span><div class="grow"><b>${esc(r.name)}</b><span>${esc(r.dose)}, ${freqTxt(r.freq)}, ${r.days} ${L('days', 'दिन')}${r.note ? '. ' + esc(r.note) : ''}</span></div></div>`).join('')}</div>` : ''}
    ${lo ? `<div class="ph-card"><div class="row"><h3 class="grow">${L('Tests', 'जाँच')}</h3>${paSt(lo.status)}</div><p class="small mt4">${esc(labTestNames(lo))}</p>${lo.invId && INV(lo.invId).status !== 'Paid' ? `<button class="btn primary block mt8" data-act="paSheet" data-name="pay" data-id="${lo.invId}">${L('Pay', 'भुगतान करें')} ${inr(INV(lo.invId).total)}</button>` : lo.status === 'Released' ? `<button class="btn block mt8" data-act="paGo" data-scr="report" data-id="${lo.id}">${L('View report', 'रिपोर्ट देखें')}</button>` : ''}</div>` : ''}
    ${e.advice ? `<div class="ph-card"><h3>${L('Doctor\'s advice', 'डॉक्टर की सलाह')}</h3><p class="small mt4">${esc(e.advice)}</p></div>` : ''}
    ${e.fu ? `<div class="ph-card"><div class="row"><div class="grow"><div class="small muted">${L('Follow-up', 'फ़ॉलो-अप')}</div><b>${dFull(e.t + e.fu * DAY)}</b></div><button class="btn sm primary" data-act="paBook" data-start="1">${L('Book', 'बुक करें')}</button></div></div>` : ''}
    <p class="tiny muted center">${L('Signed digitally by', 'डिजिटल हस्ताक्षर:')} ${esc(d.name)}</p></div>`;
};
PA.report = prm => {
  const lo = LAB(prm.id), rows = labRows(lo), s = labPlain(lo), p = P(lo.pid);
  const hb = S.db.labOrders.filter(l => l.pid === p.id && l.results && l.results.CBC && l.status === 'Released').map(l => ({ t: l.releasedAt, y: parseFloat(l.results.CBC[0].v) })).sort((a, b) => a.t - b.t);
  let cur = '', body = '';
  rows.forEach(r => {
    if (r.report) { body += `<div class="ph-card"><h3>${esc(r.test)}</h3><p class="small mt4">${esc(r.findings)}</p><p class="small mt4"><b>${L('Impression', 'निष्कर्ष')}:</b> ${esc(r.impression)}</p></div>`; return; }
    if (r.test !== cur) { if (cur) body += '</div>'; cur = r.test; body += `<div class="ph-card"><h3>${esc(r.test)}</h3>`; }
    body += `<div class="ph-li"><div class="grow"><b>${esc(r.p)}</b><span>${L('Normal', 'सामान्य')}: ${esc(r.ref)} ${esc(r.u)}</span></div><div class="tr"><b class="tn" style="font-size:16px;${r.flag ? `color:var(--${r.flag[0] === 'C' ? 'crit' : 'warn'})` : ''}">${esc(r.v)}</b>${r.flag ? `<div>${pill(L(FLAG_TXT[r.flag], r.flag.includes('L') ? 'कम' : 'ज़्यादा'), r.flag[0] === 'C' ? 'crit' : 'warn')}</div>` : ''}</div></div>`;
  });
  if (cur) body += '</div>';
  return paTop(L('Lab report', 'जाँच रिपोर्ट'), true) + `<div class="ph-b"><div class="small muted">${esc(p.name)}, ${dWhen(lo.releasedAt)}. ${L('Sample', 'सैंपल')} ${lo.sampleId}</div>
    <div class="alert ${s.k === 'good' ? 'good' : s.k === 'crit' ? 'crit' : 'warn'}">${icon(s.k === 'good' ? 'checkc' : 'info')}<div><b>${L('In simple words', 'सरल शब्दों में')}</b><br>${esc(s.t)} ${s.k === 'good' ? '' : L('Your doctor has this report.', 'आपके डॉक्टर के पास यह रिपोर्ट है।')}</div></div>
    ${body}
    ${lo.results.CBC && hb.length > 1 ? `<div class="ph-card"><h3>${L('Haemoglobin over time', 'हीमोग्लोबिन का रुझान')}</h3>${chartLine([{ name: 'Hb', c: 'var(--brand)', pts: hb.map(x => ({ x: dShort(x.t), y: x.y })) }], { w: 320, h: 130, dec: 1, band: [12, 16], area: true, label: 'Haemoglobin trend' })}<p class="tiny muted">${L('Green band is the normal range.', 'हरी पट्टी सामान्य सीमा है।')}</p></div>` : ''}
    <p class="tiny muted center">${L('Verified by the hospital laboratory', 'अस्पताल की लैब द्वारा सत्यापित')}</p></div>`;
};
PA.bills = () => {
  const invs = S.db.invoices.filter(i => S.pa.family.includes(i.pid)).sort((a, b) => b.t - a.t), due = invs.filter(i => i.status !== 'Paid'), paid = invs.filter(i => i.status === 'Paid').slice(0, 12), adms = famAdm();
  const row = i => `<div class="ph-card"><div class="row top"><div class="grow"><div class="small muted">${dWhen(i.t)}, ${esc(P(i.pid).name.split(' ')[0])}</div><b>${L(i.kind === 'Lab' ? 'Laboratory' : i.kind === 'OPD' ? 'Consultation' : i.kind === 'IPD' ? 'Hospital stay' : i.kind, i.kind === 'Lab' ? 'जाँच' : i.kind === 'OPD' ? 'परामर्श' : i.kind === 'IPD' ? 'भर्ती' : 'दवाइयाँ')}</b><div class="small muted">${esc(i.items.map(x => x.d).join(', ').slice(0, 70))}</div></div><div class="tr"><b class="tn" style="font-size:16px">${inr(i.total)}</b><div>${paSt(i.status)}</div></div></div>${i.status !== 'Paid' ? `<button class="btn primary block mt12" data-act="paSheet" data-name="pay" data-id="${i.id}">${L('Pay', 'भुगतान करें')} ${inr(i.total - i.paid)}</button>` : `<button class="btn sm block mt12" data-act="paSheet" data-name="receipt" data-id="${i.id}">${icon('receipt', 14)} ${L('Receipt', 'रसीद')}</button>`}</div>`;
  return paTop(L('Bills and payments', 'बिल और भुगतान'), false) + `<div class="ph-b">
    ${adms.map(a => { const b = ipdBill(a); return `<button class="ph-card" style="text-align:left;width:100%" data-act="paGo" data-scr="ipd" data-id="${a.id}"><div class="small muted">${L('Hospital stay', 'भर्ती')}: ${esc(P(a.pid).name)}, ${bedLabel(a.bed)}</div><div class="row mt4"><div class="grow"><b class="num" style="font-size:28px">${inr(b.total)}</b><div class="small muted">${L('Bill so far', 'अब तक का बिल')}</div></div><div class="tr"><b>${inr(b.balance)}</b><div class="small muted">${L('Balance', 'बकाया')}</div></div></div></button>`; }).join('')}
    <b>${L('To pay', 'बकाया')} (${due.length})</b>${due.map(row).join('') || `<p class="small muted">${L('Nothing to pay.', 'कोई बकाया नहीं।')}</p>`}
    <b>${L('Paid', 'भुगतान किए गए')}</b>${paid.map(row).join('') || `<p class="small muted">${L('No payments yet.', 'अभी कोई भुगतान नहीं।')}</p>`}</div>`;
};
PA.ipd = prm => {
  const a = AD(prm.id), p = P(a.pid), d = D(a.did), b = ipdBill(a), v = lastVit(a), icu = a.bed.startsWith('ICU'), n = icu ? null : news2(v), today = dkey(NOW());
  const doses = a.mar.flatMap(m => m.times.map(t => !!m.given[t])), given = doses.filter(Boolean).length;
  const ev = [
    ...a.notes.filter(x => x.role === 'Doctor' && dkey(x.t) === today).map(x => ({ t: x.t, h: `${esc(x.by)} ${L('visited', 'ने देखा')}`, s: esc(x.text.split('. ')[0]) + '.' })),
    ...a.vit.filter(x => dkey(x.t) === today).slice(-2).map(x => ({ t: x.t, h: L('Nurse checked vitals', 'नर्स ने जाँच की'), s: `BP ${x.sbp}/${x.dbp}, ${L('pulse', 'नाड़ी')} ${x.hr}, ${L('temperature', 'तापमान')} ${x.temp.toFixed(1)} °C` })),
    ...S.db.labOrders.filter(l => l.admId === a.id && l.releasedAt && dkey(l.releasedAt) === today).map(l => ({ t: l.releasedAt, h: L('Report released', 'रिपोर्ट आई'), s: esc(labTestNames(l)) })),
    ...a.notes.filter(x => x.kind === 'Bed shifted' && dkey(x.t) === today).map(x => ({ t: x.t, h: L('Bed changed', 'बेड बदला गया'), s: esc(x.text) }))
  ].sort((x, y) => y.t - x.t).slice(0, 6);
  const stepL = { summary: [L('Doctor has written the discharge summary', 'डॉक्टर ने डिस्चार्ज समरी लिख दी')], meds: [L('Medicines to take home are ready', 'घर ले जाने की दवाइयाँ तैयार')], bill: [L('Final bill is ready', 'अंतिम बिल तैयार')], clear: [a.payer.type === 'Self' ? L('Bill is settled', 'बिल का भुगतान') : L('Insurance has approved the bill', 'बीमा कंपनी की मंज़ूरी')], nursing: [L('Nurse has explained medicines and follow-up', 'नर्स ने दवा और फ़ॉलो-अप समझाया')] };
  return paTop(esc(p.name), true) + `<div class="ph-b">
    <div class="ph-card hero"><div class="row top"><div class="grow"><div class="small muted">${a.status === 'Discharged' ? L('Discharged', 'डिस्चार्ज हो गए') : L('Admitted', 'भर्ती')}, ${L('day', 'दिन')} ${dayOf(a)}</div><b class="big">${esc(wardOf(a).name)}</b><div class="small muted">${esc(d.name)}</div></div><span class="num" style="font-size:38px;color:var(--sun)">${bedLabel(a.bed)}</span></div><div class="small mt8">${esc(a.dx)}</div>${a.status !== 'Discharged' ? `<div class="row mt8">${icu ? pill(L('In ICU, watched round the clock', 'ICU में, चौबीस घंटे निगरानी'), 'warn') : n.band === 'low' ? pill(L('Condition stable', 'हालत स्थिर'), 'good') : pill(L('Care team is watching closely', 'टीम लगातार निगरानी कर रही है'), 'warn')}<span class="tiny muted">${L('Vitals', 'जाँच')} ${rel(v.t)}</span></div>` : ''}</div>
    ${a.dc ? `<div class="ph-card"><div class="row"><h3 class="grow">${a.status === 'Discharged' ? L('Discharge complete', 'डिस्चार्ज पूरा') : L('Discharge in progress', 'डिस्चार्ज की प्रक्रिया')}</h3><span class="small muted">${dur((a.dischargedAt || NOW()) - a.dc.t)}</span></div><div class="steps mt8">${DC_STEPS.map(([k]) => `<div class="step ${a.dc.steps[k] ? 'done' : ''}"><span class="ck">${icon('check', 13)}</span><div class="grow"><b style="font-weight:${a.dc.steps[k] ? 600 : 400}">${stepL[k][0]}</b></div></div>`).join('')}</div>${a.status === 'Discharged' ? `<p class="small muted mt8">${L('Follow-up after', 'फ़ॉलो-अप')} ${a.dc.summary.fu} ${L('days. Advice:', 'दिन बाद। सलाह:')} ${esc(a.dc.summary.advice)}</p>` : `<p class="tiny muted mt8">${L('You will get an alert when the patient can leave.', 'मरीज़ के जाने योग्य होते ही आपको सूचना मिलेगी।')}</p>`}</div>` : ''}
    ${a.status !== 'Discharged' ? `<div class="ph-card"><h3>${L('Today', 'आज')}</h3><div class="tl mt8">${ev.map(x => `<div class="tl-i g"><div class="when">${tHM(x.t)}</div><b>${x.h}</b><div class="small muted">${x.s}</div></div>`).join('') || `<p class="small muted">${L('No updates yet today.', 'आज अभी कोई अपडेट नहीं।')}</p>`}</div>${doses.length ? `<p class="small mt8">${L('Medicine doses given today', 'आज दी गई खुराक')}: <b>${given} ${L('of', 'में से')} ${doses.length}</b></p>` : ''}</div>` : ''}
    <div class="ph-card"><h3>${L('Bill so far', 'अब तक का बिल')}</h3><div class="mt8">${kv([[L('Total', 'कुल'), `<b>${inr(b.total)}</b>`], [L('Deposit paid', 'जमा राशि'), inr(b.dep)], a.payer.type !== 'Self' ? [esc(a.payer.name), inr(b.approved) + ' ' + L('approved', 'मंज़ूर')] : null, [L('Balance', 'बकाया'), `<b>${inr(b.balance)}</b>`]])}</div>${a.status !== 'Discharged' && b.balance > 0 ? `<button class="btn primary block mt12" data-act="paSheet" data-name="deposit" data-aid="${a.id}">${L('Pay towards the bill', 'बिल के लिए भुगतान करें')}</button>` : ''}</div>
    ${a.status !== 'Discharged' ? `<div class="ph-card"><h3>${L('Visiting hours', 'मिलने का समय')}</h3><p class="small mt4">${icu ? L('ICU: 11:00 to 11:30 am and 5:00 to 5:30 pm, one visitor at a time.', 'ICU: सुबह 11:00 से 11:30 और शाम 5:00 से 5:30, एक बार में एक व्यक्ति।') : L('11:00 am to 1:00 pm and 5:00 to 7:00 pm. One attendant can stay.', 'सुबह 11 से 1 और शाम 5 से 7 बजे। एक सहायक साथ रह सकता है।')}</p><p class="tiny muted">${L('Sample timings', 'नमूना समय')}</p><button class="btn block mt8" data-act="paEnq" data-kind="Doctor call-back for ${esc(p.name)}">${icon('chat', 16)} ${L('Ask the doctor to call me', 'डॉक्टर से कॉल-बैक माँगें')}</button></div>` : ''}</div>`;
};
PA.meds = () => {
  const p = paP(), encs = S.db.encounters.filter(e => e.pid === p.id && e.rx.length).sort((a, b) => b.t - a.t), rows = [];
  encs.forEach(e => e.rx.forEach((r, i) => { const end = e.t + (+r.days || 1) * DAY; if (end > NOW() - DAY && !rows.some(x => x.r.itemId === r.itemId)) rows.push({ e, r, id: e.id + ':' + i, left: Math.max(0, Math.ceil((end - NOW()) / DAY)) }); }));
  return paTop(L('Medicines and reminders', 'दवाइयाँ और रिमाइंडर'), true) + `<div class="ph-b">${rows.length ? rows.map(x => { const on = S.db.reminders[x.id] ?? true, at = REMIND_AT[x.r.freq]; return `<div class="ph-card"><div class="row top"><span style="color:var(--brand)">${icon('pill', 20)}</span><div class="grow"><b>${esc(x.r.name)}</b><div class="small muted">${esc(x.r.dose)}, ${freqTxt(x.r.freq)}${x.r.note ? '. ' + esc(x.r.note) : ''}</div><div class="small mt4">${x.left} ${L('days left', 'दिन बाकी')}${at ? `, ${L('reminder at', 'रिमाइंडर')} ${at}` : ''}</div></div>${at ? `<button class="switch ${on ? 'on' : ''}" role="switch" aria-checked="${on}" aria-label="Reminder for ${esc(x.r.name)}" data-act="paRemind" data-id="${x.id}"></button>` : ''}</div></div>`; }).join('') : `<div class="empty"><b>${L('No medicines running now', 'अभी कोई दवा नहीं चल रही')}</b></div>`}
    <p class="tiny muted center">${L('Reminders are set by themselves from the doctor\'s prescription.', 'रिमाइंडर डॉक्टर के पर्चे से अपने आप लग जाते हैं।')}</p></div>`;
};
const SERVICES_PA = [['Home sample collection', 'घर से सैंपल कलेक्शन', 'Blood and urine tests collected at home, reports in the app.', 'खून और पेशाब की जाँच घर से, रिपोर्ट ऐप में।'], ['Full body health check-up', 'फ़ुल बॉडी हेल्थ चेक-अप', 'Package of tests with a doctor\'s review.', 'जाँच का पैकेज, डॉक्टर की सलाह के साथ।'], ['Home nursing care', 'घर पर नर्सिंग', 'A trained nurse at home for injections, dressings and elder care.', 'इंजेक्शन, ड्रेसिंग और बुज़ुर्गों की देखभाल के लिए घर पर नर्स।'], ['Ultrasound', 'अल्ट्रासाउंड', 'Book a slot at the hospital.', 'अस्पताल में स्लॉट बुक करें।'], ['Physiotherapy', 'फिजियोथेरेपी', 'Sessions for pain, stiffness and recovery after injury.', 'दर्द, जकड़न और चोट के बाद रिकवरी के लिए।'], ['Diet consultation', 'आहार परामर्श', 'A diet plan for diabetes, pregnancy or weight.', 'डायबिटीज़, गर्भावस्था या वज़न के लिए डाइट प्लान।']];
PA.services = () => paTop(L('Hospital services', 'अस्पताल की सेवाएँ'), true) + `<div class="ph-b">${SERVICES_PA.map(s => `<div class="ph-card"><b>${L(s[0], s[1])}</b><p class="small muted">${L(s[2], s[3])}</p><button class="btn sm block mt8" data-act="paEnq" data-kind="${s[0]}">${L('Ask for a call-back', 'कॉल-बैक माँगें')}</button></div>`).join('')}<p class="tiny muted center">${L('The hospital calls back within an hour.', 'अस्पताल एक घंटे में कॉल करेगा।')}</p></div>`;
PA.family = () => paTop(L('Family members', 'परिवार के सदस्य'), true) + `<div class="ph-b"><div class="ph-card" style="padding:2px 14px">${S.pa.family.map(id => { const x = P(id), ad = curAdm(id); return `<button class="ph-li" data-act="paProfile" data-pid="${id}">${av(x.name)}<div class="grow"><b>${esc(x.name)}</b><span>${L(REL[id][0], REL[id][1])}, ${x.age} ${L('years', 'वर्ष')}${ad ? ', ' + L('admitted in', 'भर्ती:') + ' ' + bedLabel(ad.bed) : ''}</span></div>${id === S.pa.pid ? pill(L('Viewing', 'चुना हुआ'), 'good') : icon('chev', 16)}</button>`; }).join('')}</div><p class="small muted">${L('One login for the whole family. A new member is added after an OTP on their own mobile number.', 'पूरे परिवार के लिए एक लॉगिन। नया सदस्य उनके अपने मोबाइल पर OTP के बाद जुड़ता है।')}</p></div>`;
PA.notifs = () => { const list = paNotifs().slice(0, 30); return paTop(L('Notifications', 'सूचनाएँ'), true) + `<div class="ph-b">${list.map(n => `<div class="ph-card"><div class="row top"><span style="color:var(--${n.kind === 'crit' || n.kind === 'warn' ? 'warn' : 'brand'})">${icon('bell', 18)}</span><div class="grow"><b>${esc(n.title)}</b><div class="small muted">${esc(n.body)}</div><div class="tiny faint mt4">${rel(n.t)}${n.ch.length > 1 ? ', ' + L('also by', 'साथ ही') + ' ' + n.ch.filter(c => c !== 'App').join(', ') : ''}</div></div></div></div>`).join('') || `<div class="empty"><b>${L('No notifications', 'कोई सूचना नहीं')}</b></div>`}</div>`; };
PA.privacy = () => {
  const p = paP(), log = S.db.access.filter(x => x.pid === p.id).slice(0, 12), c = S.db.consent;
  const sw = (k, en, hi, lock) => `<div class="ph-li"><div class="grow"><b style="font-weight:500">${L(en, hi)}</b></div><button class="switch ${c[k] ? 'on' : ''}" role="switch" aria-checked="${c[k]}" ${lock ? 'disabled' : `data-act="paConsent" data-k="${k}"`} aria-label="${en}"></button></div>`;
  return paTop(L('Privacy and consent', 'गोपनीयता और सहमति'), true) + `<div class="ph-b"><div class="ph-card"><h3>${L('Who opened my records', 'मेरे रिकॉर्ड किसने देखे')}</h3>${log.map(x => `<div class="ph-li"><div class="grow"><b style="font-weight:500">${esc(x.who)}, ${esc(x.role)}</b><span>${esc(x.what)}</span></div><span class="tiny muted nowrap">${rel(x.t)}</span></div>`).join('') || `<p class="small muted mt4">${L('No one yet.', 'अभी तक किसी ने नहीं।')}</p>`}</div>
    <div class="ph-card"><h3>${L('My choices', 'मेरी सहमति')}</h3>${sw('care', 'Doctors treating me can see my records', 'मेरा इलाज करने वाले डॉक्टर मेरे रिकॉर्ड देख सकते हैं', true)}${sw('wa', 'Send my reports on WhatsApp', 'मेरी रिपोर्ट WhatsApp पर भेजें')}${sw('tips', 'Health tips and free camp alerts', 'स्वास्थ्य सुझाव और निःशुल्क कैंप की सूचना')}</div>
    <div class="ph-card"><h3>${L('My rights', 'मेरे अधिकार')}</h3><p class="small muted mt4">${L('You can ask for a copy of your records, a correction, or deletion of your app account.', 'आप अपने रिकॉर्ड की प्रति, सुधार या ऐप खाते को हटाने का अनुरोध कर सकते हैं।')}</p><button class="btn sm block mt8" data-act="paEnq" data-kind="Records request">${L('Send a request to the hospital', 'अस्पताल को अनुरोध भेजें')}</button></div></div>`;
};
ACT.paConsent = d => { S.db.consent[d.k] = !S.db.consent[d.k]; audit(`Changed consent: ${d.k} ${S.db.consent[d.k] ? 'on' : 'off'}`); render(); };
PA.feedback = () => {
  const st = S.pa.stars || 0, tags = S.pa.fbTags || [];
  return paTop(L('Feedback', 'फ़ीडबैक'), true) + `<div class="ph-b"><div class="ph-card center"><b>${L('How was your experience?', 'आपका अनुभव कैसा रहा?')}</b><div class="row mt12" style="justify-content:center;gap:4px">${[1, 2, 3, 4, 5].map(n => `<button class="btn ghost icon" style="width:44px;height:44px;color:var(--${n <= st ? 'sun' : 'ink-3'})" data-act="paStar" data-n="${n}" aria-label="${n} of 5" aria-pressed="${n <= st}"><svg width="30" height="30" viewBox="0 0 24 24" fill="${n <= st ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true">${ICONS.star}</svg></button>`).join('')}</div></div>
    <div><b>${L('What should we know about?', 'किस बारे में बताना चाहेंगे?')}</b><div class="chips mt8">${[['Doctor', 'डॉक्टर'], ['Nursing', 'नर्सिंग'], ['Waiting time', 'इंतज़ार का समय'], ['Cleanliness', 'साफ़-सफ़ाई'], ['Billing', 'बिलिंग'], ['Pharmacy', 'फ़ार्मेसी']].map(([en, hi]) => `<button class="chip ${tags.includes(en) ? 'on' : ''}" aria-pressed="${tags.includes(en)}" data-act="paFbTag" data-t="${en}">${L(en, hi)}</button>`).join('')}</div></div>
    <button class="btn primary lg block" data-act="paFbSend" ${st ? '' : 'disabled'}>${L('Send feedback', 'फ़ीडबैक भेजें')}</button><p class="tiny muted center">${L('It goes straight to the hospital management.', 'यह सीधे अस्पताल प्रबंधन तक पहुँचता है।')}</p></div>`;
};
PA.more = () => {
  const p = paP(), li = (ic, en, hi, attrs, right) => `<button class="ph-li" ${attrs}><span style="color:var(--brand)">${icon(ic, 19)}</span><div class="grow"><b style="font-weight:500">${L(en, hi)}</b></div>${right || icon('chev', 16)}</button>`;
  return paTop(L('More', 'और'), false) + `<div class="ph-b">
    <div class="ph-card"><div class="row top">${av(p.name, 'lg')}<div class="grow"><b style="font-size:16px">${esc(p.name)}</b><div class="small muted">${p.age} ${L('years', 'वर्ष')}, ${p.sex === 'M' ? L('male', 'पुरुष') : L('female', 'महिला')}, ${p.blood}</div><div class="small muted">UHID ${p.uhid}</div><div class="small muted">${p.phone}</div></div></div><div class="row wrap mt12">${p.abha ? pill(L('ABHA linked', 'ABHA जुड़ा है'), 'good') : pill(L('ABHA not linked', 'ABHA नहीं जुड़ा'), 'plain')}${p.ins ? pill(p.ins.payer, 'brand plain') : ''}${p.allergies.map(a => pill(L('Allergy', 'एलर्जी') + ': ' + a, 'crit')).join('')}</div></div>
    <div class="ph-card" style="padding:2px 14px">
      ${li('users', 'Family members', 'परिवार के सदस्य', 'data-act="paGo" data-scr="family"')}${li('clock', 'Medicines and reminders', 'दवाइयाँ और रिमाइंडर', 'data-act="paGo" data-scr="meds"')}${li('heart', 'Hospital services', 'अस्पताल की सेवाएँ', 'data-act="paGo" data-scr="services"')}
      ${li('shield', 'Insurance', 'बीमा', 'data-act="paSheet" data-name="ins"')}${li('globe', 'Language', 'भाषा', 'data-act="paLang"', `<span class="small muted">${S.pa.lang === 'hi' ? 'हिन्दी' : 'English'}</span>`)}${li('lock', 'Privacy and consent', 'गोपनीयता और सहमति', 'data-act="paGo" data-scr="privacy"')}
      ${li('star', 'Feedback', 'फ़ीडबैक', 'data-act="paGo" data-scr="feedback"')}${li('map', 'Hospital address and phone', 'अस्पताल का पता और फ़ोन', 'data-act="paSheet" data-name="contact"')}${li('logout', 'Log out', 'लॉग आउट', 'data-act="paOut"')}
    </div><p class="tiny muted center">SDMH Care, ${L('demo with sample data', 'नमूना डेटा वाला डेमो')}</p></div>`;
};
PA.login = () => `<div class="ph-b" style="padding-top:48px"><div class="center"><div class="logo-plate" style="width:170px;margin:0 auto;border:1px solid var(--line);padding:12px 16px 10px"><img src="assets/logo.png" alt="Shanti Devi Memorial Hospital"></div><h2 class="mt16">SDMH Care</h2><p class="muted small">${L('Sign in with your mobile number', 'अपने मोबाइल नंबर से लॉग इन करें')}</p></div>
  <div class="field"><label for="pa-mob">${L('Mobile number', 'मोबाइल नंबर')}</label><input class="inp" id="pa-mob" value="+91 98••• ••412" readonly></div>
  <button class="btn primary lg block" data-act="paIn">${L('Continue with a one-time code', 'OTP से आगे बढ़ें')}</button>
  <p class="tiny muted center">${L('In the demo the code step is skipped. The live app sends a 6-digit code by SMS.', 'डेमो में OTP का चरण छोड़ा गया है। असली ऐप में SMS से 6 अंकों का कोड आता है।')}</p></div>`;

/* ---------- bottom sheets ---------- */
function sheetHTML() {
  const s = S.pa.sheet, wrap = h => `<div class="ph-sheet-bg" data-act="paSheetBg"><div class="ph-sheet" role="dialog" aria-modal="true">${h}</div></div>`;
  const close = `<button class="btn lg block mt12" data-act="paSheetClose">${L('Close', 'बंद करें')}</button>`;
  const upi = (attrs) => `<div class="col mt12">${[[L('UPI app on this phone', 'इस फ़ोन का UPI ऐप'), 'phone'], [L('Enter a UPI ID', 'UPI ID डालें'), 'edit'], [L('Debit or credit card', 'डेबिट या क्रेडिट कार्ड'), 'wallet']].map(([l, ic]) => `<button class="btn lg block" style="justify-content:flex-start" ${attrs}>${icon(ic)} ${l}</button>`).join('')}</div><p class="tiny muted center mt8">${L('Demo payment. No money moves.', 'डेमो भुगतान। कोई पैसा नहीं कटेगा।')}</p>`;
  if (s.name === 'pay') { const i = INV(s.id); return wrap(`<h2>${L('Pay', 'भुगतान')} ${inr(i.total - i.paid)}</h2><p class="small muted">${esc(i.items.map(x => x.d).join(', '))}</p>${upi(`data-act="paPayGo" data-id="${i.id}"`)}`); }
  if (s.name === 'paid') { const i = INV(s.id); return wrap(`<div class="center"><span style="color:var(--good)">${icon('checkc', 52)}</span><h2 class="mt8">${L('Payment successful', 'भुगतान सफल')}</h2><p class="muted">${inr(i.total)}, ${L('receipt', 'रसीद')} ${i.id}</p>${i.labId ? `<p class="small mt8">${L('Please go to the laboratory on the ground floor for your sample.', 'कृपया सैंपल के लिए भूतल पर लैब में जाएँ।')}</p>` : ''}</div>${close}`); }
  if (s.name === 'receipt') { const i = INV(s.id); return wrap(`<h2>${L('Receipt', 'रसीद')} ${i.id}</h2><p class="small muted">${dWhen(i.paidAt || i.t)}, ${esc(i.mode || '')}</p><div class="mt8">${i.items.map(x => `<div class="ph-li"><div class="grow">${esc(x.d)}${x.q > 1 ? ' × ' + x.q : ''}</div><b class="tn">${inr(x.q * x.r)}</b></div>`).join('')}<div class="ph-li"><div class="grow"><b>${L('Total paid', 'कुल भुगतान')}</b></div><b class="tn">${inr(i.paid)}</b></div></div>${close}`); }
  if (s.name === 'bookPay') { const d = D(S.pa.book.did); return wrap(`<h2>${L('Pay', 'भुगतान')} ${inr(d.fee)}</h2><p class="small muted">${L('Consultation', 'परामर्श')}, ${esc(docName(d))}</p>${upi('data-act="paBookGo" data-pay="now"')}`); }
  if (s.name === 'deposit') { const a = AD(s.aid), b = ipdBill(a); return wrap(`<h2>${L('Pay towards the bill', 'बिल के लिए भुगतान')}</h2><p class="small muted">${esc(P(a.pid).name)}, ${bedLabel(a.bed)}. ${L('Balance', 'बकाया')} ${inr(b.balance)}</p><div class="col mt12">${[5000, 10000, b.balance].filter((v, i, arr) => v > 0 && arr.indexOf(v) === i).map(v => `<button class="btn lg block" data-act="paDeposit" data-aid="${a.id}" data-amt="${v}">${inr(v)}${v === b.balance ? ' (' + L('full balance', 'पूरा बकाया') + ')' : ''}</button>`).join('')}</div><p class="tiny muted center mt8">${L('Demo payment. No money moves.', 'डेमो भुगतान। कोई पैसा नहीं कटेगा।')}</p>`); }
  if (s.name === 'depositDone') return wrap(`<div class="center"><span style="color:var(--good)">${icon('checkc', 52)}</span><h2 class="mt8">${L('Payment successful', 'भुगतान सफल')}</h2><p class="muted">${inr(s.amt)} ${L('added to the deposit', 'जमा राशि में जुड़ गया')}</p></div>${close}`);
  if (s.name === 'cancel') { const a = APPT(s.id); return wrap(`<h2>${L('Cancel this appointment?', 'यह अपॉइंटमेंट रद्द करें?')}</h2><p class="small muted">${esc(docName(D(a.did)))}, ${dWhen(a.ms)}.${a.paid ? ' ' + L('Your fee will be refunded in 3 to 5 working days.', 'आपकी फ़ीस 3 से 5 कार्य दिवस में वापस होगी।') : ''}</p><button class="btn danger lg block mt12" data-act="paCancel" data-id="${a.id}">${L('Yes, cancel it', 'हाँ, रद्द करें')}</button><button class="btn lg block mt8" data-act="paSheetClose">${L('Keep it', 'रहने दें')}</button>`); }
  if (s.name === 'sos') return wrap(s.sent ? `<div class="center"><span style="color:var(--crit)">${icon('truck', 52)}</span><h2 class="mt8">${L('Request sent', 'अनुरोध भेज दिया गया')}</h2><p class="muted">${L('The emergency desk is calling you now. Keep your phone free.', 'इमरजेंसी डेस्क आपको अभी कॉल कर रहा है। फ़ोन खाली रखें।')}</p></div>${close}` : `<h2 style="color:var(--crit)">${L('Emergency', 'आपातकाल')}</h2><p class="small muted">${L('Open 24 hours.', '24 घंटे खुला।')} ${esc(S.hospital.landmark)}</p><button class="btn lg block mt12" style="background:var(--crit);border-color:var(--crit);color:#fff" data-act="paAmb">${icon('truck')} ${L('Send an ambulance to me', 'मेरे पास एम्बुलेंस भेजें')}</button><div class="ph-card mt12"><div class="small muted">${L('Hospital emergency phone', 'अस्पताल का आपातकालीन फ़ोन')}</div><b style="font-size:17px">${esc(S.hospital.phone.split(',')[0])}</b><div class="small muted mt8">${L('National emergency number', 'राष्ट्रीय आपातकालीन नंबर')}</div><b style="font-size:17px">112</b></div>${close}`);
  if (s.name === 'enqDone') return wrap(`<div class="center"><span style="color:var(--good)">${icon('checkc', 52)}</span><h2 class="mt8">${L('Request sent', 'अनुरोध भेज दिया गया')}</h2><p class="muted">${L('The hospital will call you within an hour.', 'अस्पताल एक घंटे में आपको कॉल करेगा।')}</p></div>${close}`);
  if (s.name === 'fbDone') return wrap(`<div class="center"><span style="color:var(--sun)">${icon('star', 52)}</span><h2 class="mt8">${L('Thank you', 'धन्यवाद')}</h2><p class="muted">${L('Your feedback has reached the hospital management.', 'आपका फ़ीडबैक अस्पताल प्रबंधन तक पहुँच गया है।')}</p></div>${close}`);
  if (s.name === 'ins') { const p = paP(); return wrap(`<h2>${L('Insurance', 'बीमा')}</h2>${p.ins ? `<div class="ph-card mt12">${kv([[L('Insurer', 'बीमा कंपनी'), esc(p.ins.payer)], [L('Policy', 'पॉलिसी'), p.ins.policy], [L('Type', 'प्रकार'), p.ins.type === 'PMJAY' ? 'Ayushman Bharat' : L('Cashless', 'कैशलेस')]])}</div><p class="small muted mt8">${L('For a planned admission, the hospital sends the cashless request for you and you can follow the approval here.', 'भर्ती होने पर अस्पताल आपकी ओर से कैशलेस अनुरोध भेजता है और मंज़ूरी आप यहीं देख सकते हैं।')}</p>` : `<p class="muted mt8">${L('No insurance on record. Show your card at the front desk to add it.', 'कोई बीमा दर्ज नहीं है। जोड़ने के लिए फ़्रंट डेस्क पर कार्ड दिखाएँ।')}</p>`}${close}`); }
  if (s.name === 'contact') { const H = S.hospital; return wrap(`<h2>${esc(H.name)}</h2><p class="small muted" lang="hi">${H.hi}</p><div class="ph-card mt12">${kv([[L('Address', 'पता'), esc(H.address)], [L('Landmark', 'पहचान'), esc(H.landmark)], [L('Phone', 'फ़ोन'), esc(H.phone)], [L('Email', 'ईमेल'), esc(H.email)], [L('Open', 'समय'), L('24 hours, every day', '24 घंटे, हर दिन')]])}</div>${close}`); }
  return '';
}

/* ---------- phone frame ---------- */
function phoneHTML() {
  const pa = S.pa, top = pa.stack[pa.stack.length - 1];
  let body;
  try { body = pa.out ? PA.login() : top ? PA[top.scr](top) : PA[pa.tab](); } catch (err) { console.error(err); body = paTop('SDMH Care', !!top) + `<div class="ph-b"><div class="alert crit">${icon('alert')}<div>${esc(err.message)}</div></div><button class="btn block" data-act="paHome">Home</button></div>`; }
  const tab = (id, ic, en, hi) => `<button class="${pa.tab === id ? 'on' : ''}" data-act="paTab" data-t="${id}" aria-current="${pa.tab === id ? 'page' : 'false'}">${icon(ic, 21)}${L(en, hi)}</button>`;
  return `<div class="phone" role="region" aria-label="Patient app" ${S.pa.lang === 'hi' ? 'lang="hi"' : ''}>
    <div class="ph-status"><span class="tn">${hm(NOW())}</span><span class="ph-demo">${L('Demo, sample data', 'डेमो, नमूना डेटा')}</span><span class="row g4">${icon('activity', 13)}<svg width="22" height="11" viewBox="0 0 22 11" aria-hidden="true"><rect x=".5" y=".5" width="18" height="10" rx="2.5" fill="none" stroke="currentColor"/><rect x="2" y="2" width="13" height="7" rx="1.2" fill="currentColor"/><rect x="20" y="3.5" width="1.5" height="4" rx=".7" fill="currentColor"/></svg></span></div>
    ${pa.push ? `<div class="ph-push" id="ph-push" role="status">${icon('bell', 16)}<div><b>${esc(pa.push.title)}</b>${esc(pa.push.body)}</div></div>` : ''}
    <div class="ph-scroll" id="ph-scroll">${body}</div>
    ${top || pa.out ? '' : `<nav class="ph-tabs" aria-label="App sections">${tab('home', 'home', 'Home', 'होम')}${tab('appts', 'calendar', 'Visits', 'अपॉइंटमेंट')}${tab('records', 'file', 'Records', 'रिकॉर्ड')}${tab('bills', 'wallet', 'Bills', 'बिल')}${tab('more', 'menu', 'More', 'और')}</nav>`}
    ${pa.sheet ? sheetHTML() : ''}
  </div>`;
}
