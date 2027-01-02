/* BlitzBook web portal - what the bell shows besides the HR requests and the stock (hr.js: HR.notices, HR.bell).
   Until 15 Dec 2026 the bell knew only of leave and claims to approve, of one's own that were decided, of stock below
   nil and of the leave policy. Nobody was told of the rest:
     Training        a member (the teacher) of the GST applications their students submitted and that wait for approval;
                     a student of an application that was approved or rejected; a trainer and a master admin
                     of who tried to register with a referral code that is full; a trainer of the students who
                     registered and wait to be approved
     Help & Support  the one who raised a ticket of an answer to it; a teacher of a student's ticket that waits for
                     them; a support agent of the tickets that wait at the desk
     Helpdesk        (the company's own desk for its customers) the tickets assigned to this login that are not
                     closed, and how many tickets are overdue
   The first two live on the server (training_apps, support_tickets), so they are asked for: once after the login,
   every POLL_MS while the page is looked at, and when the page is looked at again. What came is kept here and joins
   HR.notices; App.refreshBar counts it, says a new one in a toast, and inside the Android app hands the list to the
   app (Native.notices), which shows its bell and a notification of the phone. Since 16 Dec 2026 a
   notice leaves the bell once it was read (the bell or the Notifications screen was opened with it in the list),
   whatever it is about: what still waits is on its own screen. An id says what the notice is about and since when, so
   that something new about the same thing is told again. What was read is kept in this browser and on the server
   (notice_reads, server/supabase/devices.sql): read on one device, it is read on the others and in the app. */
(function (global) {
  'use strict';
  const POLL_MS = 120000, STALE_MS = 30000;
  const tno = (t) => 'TKT-' + String(t.no).padStart(6, '0');
  const uidOf = () => { try { return JSON.parse(atob(String(Sync.state().token || '').split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub || ''; } catch (e) { return ''; } };
  const Bell = {
    remote: [], reads: new Set(), page: null, key: '', at: 0, busy: false, timer: 0, wired: false,
    who() { return App.user ? String(App.user.id) + '|' + (Store.cid || '') : ''; },
    on() { try { return !!App.user && !!(Sync.isSupabase && Sync.isSupabase()) && !!Companies.available(); } catch (e) { return false; } },
    // The tickets of the company's own helpdesk, from the books that are open
    desk() {
      const out = [];
      try {
        if (!global.Helpdesk || !Helpdesk.live || !Companies.mayOpen('helpdesk')) return out;
        const me = Helpdesk.me(), all = Helpdesk.list(), mine = all.filter(t => Helpdesk.live(t) && t.assignee && t.assignee === me);
        mine.slice(0, 12).forEach(t => { const late = Helpdesk.overdue(t); out.push({ id: 'hd:' + t.id + (late ? ':late' : ''), kind: 'ticket', label: 'Helpdesk', pill: late ? 'bad' : 'warn', route: 'helpdesk', params: { id: t.id }, title: 'Ticket ' + t.no + ' is assigned to you: ' + t.subject, sub: [t.customer, t.status, t.due ? 'due ' + t.due + (late ? ' (overdue)' : '') : ''].filter(Boolean).join(' · ') }); });
        if (mine.length > 12) out.push({ id: 'hdm:' + mine.length, kind: 'ticket', label: 'Helpdesk', pill: 'warn', route: 'helpdesk', params: { who: me }, title: (mine.length - 12) + ' more tickets are assigned to you', sub: '' });
        const late = all.filter(t => Helpdesk.overdue(t) && t.assignee !== me);
        if (late.length) out.push({ id: 'hdo:' + late.length, kind: 'ticket', label: 'Helpdesk', pill: 'bad', route: 'helpdesk', params: { st: 'overdue' }, title: late.length + ' helpdesk ticket' + (late.length === 1 ? ' is' : 's are') + ' overdue', sub: 'Past the due date and not resolved' });
      } catch (e) { /* the desk is not there for this login */ }
      return out;
    },
    // What HR.notices adds to its own
    more(out) {
      this.desk().forEach(n => out.push(n));
      if (this.key === this.who()) this.remote.forEach(n => out.push(n));
      return out;
    },
    // A notice as the server keeps it: those of the account by their id, those of the books with the company before it
    readKey(id) { return (/^(tk|tw|ap|ad|lk|rf|sa):/.test(id) ? id : (Store.cid || 'own') + '|' + id).slice(0, 300); },
    wasRead(id) { return this.key === this.who() && this.reads.has(this.readKey(id)); },
    read(list) {
      const k = 'notice_seen:' + (Store.cid || 'own'), seen = Store.peek(App.user.id, k, {}) || {}, old = Date.now() - 90 * 86400000;
      Object.keys(seen).forEach(x => { if (seen[x] < old) delete seen[x]; });
      list.forEach(n => { seen[n.id] = Date.now(); this.reads.add(this.readKey(n.id)); }); Store.poke(App.user.id, k, seen);
      if (!this.on() || !list.length) return;
      const uid = uidOf(); if (!uid) return;
      Sub.withToken((token) => Supabase.http('POST', '/rest/v1/notice_reads?on_conflict=user_id,id', list.map(n => ({ user_id: uid, id: this.readKey(n.id) })), token, { Prefer: 'resolution=merge-duplicates,return=minimal' })).catch(() => { /* kept in this browser */ });
    },
    // The students whose login is locked, for their trainer and for a master admin (devices.sql)
    fromLocks(r) { return ((r && r.locked) || []).map(s => ({ id: 'lk:' + s.id + ':' + s.locked_at, kind: 'locked', label: 'Locked', pill: 'bad', route: 'training', params: { tab: 'students' }, title: 'The login of ' + (s.name || s.login) + ' is locked', sub: 'Switched devices while still logged in (max 2 devices)' + (s.mine ? '' : ' · student of ' + (s.by || 'nobody')) + ' · Training > Student Logins' })); },
    // Who registered with a referral code and waits for the trainer's approval (referrals.sql, student_waiting)
    fromWaiting(r) { return (Array.isArray(r) ? r : []).map(s => ({ id: 'sa:' + s.id + ':' + s.at, kind: 'approve', route: 'training', params: { tab: 'students' }, title: (s.name || s.login) + (s.course ? ' asks to join another course' : s.again ? ' asks for your approval again' : ' registered as your student'), sub: 'Waiting for your approval · ' + [s.login, s.label || s.code].filter(Boolean).join(' · ') + ' · Training > Student Logins' })); },
    // Who tried to register with a referral code that is full, for the trainer whose code it is and for a master admin (referrals.sql)
    fromRefused(r) { return (Array.isArray(r) ? r : []).map(x => ({ id: 'rf:' + x.code + ':' + x.contact, kind: 'refused', label: 'Code full', pill: 'warn', route: 'training', params: { tab: 'students' }, title: (x.name || x.contact) + ' tried to register with the referral code ' + x.code + ', which is full', sub: 'All ' + x.max + ' places are taken · ' + [x.contact, x.phone !== x.contact ? x.phone : ''].filter(Boolean).join(' · ') + (x.mine ? '' : ' · code of ' + (x.by || 'nobody')) + ' · Training > Student Logins' })); },
    // Payments by UPI (student_upi.sql): to a Master Admin those that wait for approval, to the trainer what became of theirs
    fromPays(r) {
      const rs = (n) => '₹ ' + Math.round(Number(n) || 0).toLocaleString('en-IN'), what = (p) => p.kind === 'referral' ? 'referral code ' + p.code : p.qty + ' student licences', out = [];
      if (!r || typeof r !== 'object') return out;
      (r.master && Array.isArray(r.waiting) ? r.waiting : []).forEach(p => out.push({ id: 'pw:' + p.id, kind: 'approve', route: 'training', params: { tab: 'students' }, title: (p.by || p.phone || 'A trainer') + ' paid ' + rs(p.amount) + ' for ' + what(p), sub: 'Waiting for your approval · UPI reference ' + p.utr + ' · Training > Student Logins' }));
      (Array.isArray(r.mine) ? r.mine : []).forEach(p => { if (p.status === 'asked' || !p.decided || Date.now() - Date.parse(p.decided) > 14 * 86400000) return; out.push({ id: 'pd:' + p.id + ':' + p.status, once: true, kind: p.status === 'approved' ? 'answered' : 'refused', label: p.status === 'approved' ? 'Approved' : 'Declined', pill: p.status === 'approved' ? 'ok' : 'bad', route: 'training', params: { tab: 'students' }, title: 'Your payment of ' + rs(p.amount) + ' for ' + what(p) + ' was ' + p.status, sub: (p.status === 'approved' ? (p.kind === 'referral' ? 'The code is open for your students' : 'The licences are added') : p.note || 'Pay again, or write to us') + ' · Training > Student Logins' }); });
      return out;
    },
    // The server's part, as notices
    fromTickets(rows, uid) {
      const out = [];
      (Array.isArray(rows) ? rows : []).forEach(t => {
        if (t.user_id === uid) { if (t.status === 'answered') out.push({ id: 'tk:' + t.id + ':' + t.updated_at, once: true, kind: 'answered', label: 'Ticket', pill: 'ok', route: 'support', params: { box: 'mine', id: t.id }, title: 'Your ticket ' + tno(t) + ' was answered: ' + t.subject, sub: 'Help & Support' }); return; }
        if (t.status !== 'open') return;
        if (t.level === 'teacher' && t.teacher_id === uid) out.push({ id: 'tw:' + t.id + ':' + t.updated_at, kind: 'ticket', label: 'Ticket', pill: 'warn', route: 'support', params: { box: 'students', id: t.id }, title: (t.user_name || 'A student') + ' raised ticket ' + tno(t) + ': ' + t.subject, sub: 'Waiting for your answer' });
        else if (t.level === 'support' && t.teacher_id !== uid) out.push({ id: 'tw:' + t.id + ':' + t.updated_at, kind: 'ticket', label: 'Support Desk', pill: 'warn', route: 'support', params: { box: 'desk', id: t.id }, title: tno(t) + ' from ' + (t.user_name || 'a user') + ': ' + t.subject, sub: 'Waiting at the Support Desk' + (t.priority && t.priority !== 'Normal' ? ' · ' + t.priority : '') });
      });
      return out;
    },
    fromApps(rows, student) {
      const out = [];
      (Array.isArray(rows) ? rows : []).forEach(r => {
        if (!student) { if (r.status === 'submitted') out.push({ id: 'ap:' + r.student_id + ':' + r.id + ':' + r.updated_at, kind: 'approve', route: 'training', params: { tab: 'gstreg' }, title: (r.student || 'A student') + ' submitted a GST application', sub: 'Waiting for your approval · Training > GST Registration' }); return; }
        if (r.status === 'approved') out.push({ id: 'ad:' + r.id + ':approved', once: true, kind: 'approved', route: 'training', params: { tab: 'gstreg' }, title: 'Your GST application was approved' + (r.gstin ? ': GSTIN ' + r.gstin : ''), sub: 'Training > GST Registration' });
        else if (r.status === 'rejected') out.push({ id: 'ad:' + r.id + ':rejected:' + r.updated_at, once: true, kind: 'rejected', route: 'training', params: { tab: 'gstreg' }, title: 'Your GST application was rejected', sub: r.remark ? 'Reason: ' + r.remark : 'Correct it and submit it again' });
      });
      return out;
    },
    // Asks the server; resolves true when what the bell shows has changed
    async pull() {
      if (this.busy || !this.on()) return false;
      const key = this.who(), student = !!(App.student && App.student()), uid = uidOf();
      this.busy = true;
      try {
        const get = (path) => Sub.withToken((token) => Supabase.http('GET', path, undefined, token)).catch(() => []);
        const [tk, ap, rd, lk, rf, sw, py] = await Promise.all([
          get('/rest/v1/support_tickets?select=id,no,user_id,teacher_id,level,status,priority,subject,user_name,updated_at&status=in.(open,answered)&order=updated_at.desc&limit=60'),
          get('/rest/v1/training_apps?select=student_id,id,student,status,gstin,remark,updated_at&status=' + (student ? 'in.(approved,rejected)' : 'eq.submitted') + '&order=updated_at.desc&limit=60'),
          get('/rest/v1/notice_reads?select=id&order=at.desc&limit=1000'), student ? null : Companies.rpc('student_locks').catch(() => null), student ? null : Companies.rpc('referral_alerts').catch(() => null), student ? null : Companies.rpc('student_waiting').catch(() => null), student ? null : Companies.rpc('student_pay_list').catch(() => null)]);
        if (key !== this.who()) return false;
        if (this.key !== key) this.reads = new Set();
        const left = () => this.remote.filter(n => !this.reads.has(n.id)).map(n => n.id).join('|');
        // (Training is open in a training company alone: from another one a notice about it leads to the list of companies)
        const at = (l) => student || Companies.trains() ? l : l.map(n => n.route === 'training' ? Object.assign({}, n, { route: 'companies', params: {}, sub: n.sub + ' (open the training company first)' }) : n);
        const next = at(this.fromWaiting(sw).concat(this.fromPays(py), this.fromLocks(lk), this.fromRefused(rf), this.fromTickets(tk, uid), this.fromApps(ap, student))), was = this.key === key ? left() : null;
        (Array.isArray(rd) ? rd : []).forEach(x => this.reads.add(x.id));
        this.remote = next; this.key = key; this.at = Date.now();
        // A student's registration was approved: the company of the books follows it (training.js)
        if (student && global.Training && (Array.isArray(ap) ? ap : []).some(r => r.status === 'approved' && r.gstin) && !Training.mineNow()) Training.syncMine();
        const changed = was !== left();
        if (changed && App.user && App.refreshBar) App.refreshBar();
        return changed;
      } catch (e) { return false; } finally { this.busy = false; }
    },
    // Called when the bar is drawn after a login: the asking begins, and goes on while the page is open
    start() {
      if (this.key !== this.who()) { this.remote = []; this.reads = new Set(); this.key = ''; this.at = 0; }
      if (!this.wired) {
        this.wired = true;
        document.addEventListener('visibilitychange', () => { if (!document.hidden && App.user && Date.now() - this.at > STALE_MS) this.pull(); });
        this.timer = setInterval(() => { if (App.user && !document.hidden) this.pull(); }, POLL_MS);
      }
      if (Date.now() - this.at > STALE_MS) setTimeout(() => { if (App.user) this.pull(); }, 2500);
    },
    stop() { this.remote = []; this.reads = new Set(); this.page = null; this.key = ''; this.at = 0; },
    /* The notices as a screen (route 'notices'): what the Android app opens from the bell of its dashboard and from a
       notification of several things at once. The same list as the bell, and read here too; drawn again while it is open
       (a sync, an answer of the server), it keeps what it has shown. */
    screen() {
      const was = this.page && this.page.cur === App.current ? this.page.list : [], fresh = HR.notices(), list = fresh.concat(was.filter(n => !fresh.some(x => x.id === n.id)));
      this.page = { cur: App.current, list };
      const esc = U.esc, pill = (n) => n.pill || (n.kind === 'approve' ? 'warn' : n.kind === 'rejected' || n.kind === 'stock' ? 'bad' : 'ok'), label = (n) => n.label || (n.kind === 'approve' ? 'To approve' : n.kind === 'policy' ? 'Policy' : n.kind[0].toUpperCase() + n.kind.slice(1));
      const root = App.view(App.header('Notifications') + '<div class="card white"><div class="bd" id="ntList">' + (list.length ? '<div class="menu-list">' + list.map((n, i) => '<button data-n="' + i + '" style="text-align:left;white-space:normal"><span class="pill ' + pill(n) + '" style="margin-right:8px">' + esc(label(n)) + '</span><b>' + esc(n.title) + '</b>' + (n.sub ? '<div class="small muted" style="margin-top:2px">' + esc(n.sub) + '</div>' : '') + '</button>').join('') + '</div>' : '<div class="hint">Nothing waits for you.</div>') + '</div></div>');
      if (App.wireBack) App.wireBack(root);
      root.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { const n = list[+b.dataset.n]; App.go(n.route, n.params); });
      if (fresh.length) { this.read(fresh); setTimeout(() => { if (App.user) App.refreshBar(); }, 0); }
      if (Date.now() - this.at > STALE_MS) this.pull().then(ch => { if (ch && App.current && App.current.route === 'notices') App.refresh(); });
    }
  };
  App.routes.notices = () => Bell.screen();
  global.Bell = Bell;
})(window);
