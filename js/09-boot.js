'use strict';
/* Start-up: build or restore the data, pick the login from the address, keep the screen fresh. */

function snapshotState() {
  return { v: SCHEMA, now: NOW(), role: S.role, view: S.view, params: S.params, tabs: S.tabs, split: S.split, seq: S.seq, hospital: S.hospital, draft: S.draft, bk: S.bk || null,
    pa: { pid: S.pa.pid, tab: S.pa.tab, stack: S.pa.stack, lang: S.pa.lang, book: S.pa.book, seg: S.pa.seg, out: !!S.pa.out }, db: S.db };
}
function roleFromHash() { const h = (location.hash || '').replace('#', ''); return Object.keys(HASH).find(k => HASH[k] === h) || null; }
function boot(saved) {
  const ok = !!(saved && saved.v === SCHEMA && saved.db && saved.db.patients);
  initClock(ok ? saved.now : null);
  seedDB();
  if (ok) {
    S.db = saved.db; S.seq = saved.seq || S.seq; Object.assign(S.hospital, saved.hospital || {}); Object.assign(S.pa, saved.pa || {});
    S.tabs = saved.tabs || {}; S.split = !!saved.split; S.draft = saved.draft || null; S.bk = saved.bk || null;
    S.role = saved.role || null; S.view = saved.view || null; S.params = saved.params || {};
  } else {
    const r = roleFromHash();
    if (r) { S.role = r; S.view = r === 'patient' ? null : ROLES[r].home; }
  }
  render();
  try { if (window.claude && window.claude.hot && window.claude.hot.snapshot) window.claude.hot.snapshot(snapshotState); } catch (e) { /* preview without hot reload */ }
  window.addEventListener('popstate', navPop);
  window.addEventListener('hashchange', () => { const r = roleFromHash(), bare = !location.hash || location.hash === '#'; if (r !== S.role && (r || bare)) { if (!r) S.split = false; NAV.adopt = NAV.on; setRole(r); } });
  setInterval(tickICU, 3500);
  /* once a minute, refresh screens that show waiting times; never while someone is typing or a dialog is open */
  const LIVE = ['a-dash', 'queue', 'd-day', 'd-queue', 'f-today', 'f-adm', 'n-tasks', 'n-triage', 'claims', 'beds', 'rx-queue', 'lab', 'b-today', 'b-ipd', 'er'];
  setInterval(() => {
    if (!S.role || S.modal || S.bell || S.umenu || S.pa.sheet || document.hidden) return;
    const ae = document.activeElement;
    if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) return;
    if (S.role === 'patient' || LIVE.includes(S.view)) render();
  }, 60000);
}
(function () {
  const hot = window.claude && window.claude.hot;
  const start = data => boot(data && data.v ? data : null);
  if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || null);
})();
