/* BlitzBook web portal - tickets, twice over.

   Help & Support (route 'support'): every login raises a ticket about BlitzBook itself and talks it through. A
   student's ticket goes to the member who made the login (the teacher), who answers it or passes it on to BlitzBook
   support; anybody else's goes to BlitzBook support at once. A teacher has the tickets of their students, a support
   agent (server/supabase/helpdesk.sql, support_agents) the Support Desk with every ticket that is with support. The
   tickets are on the server (support_tickets, support_messages), read under its rules and written through its
   functions (ticket_open, ticket_reply, ticket_set); nothing of them is kept in the books.

   Helpdesk (route 'helpdesk', the Helpdesk group): a company's own desk for its customers, the way a CRM keeps one.
   A ticket is a record of the books ('tickets', tkt:<id> on the server, portal to portal like the other lists the
   app does not have): the customer and who spoke, subject and description, category, priority, the channel it came
   by, who it is assigned to, when it is due, the invoice it is about, its status (Open, In Progress, Waiting on
   Customer, Resolved, Closed) and a timeline of notes, calls and replies. Tickets (the list with its filters),
   Board (the tickets column by column, moved from one status to the next) and Reports. The owner, an admin and an
   accountant change them; the other roles of the books read them. */
(function (global) {
  'use strict';
  const { esc, num } = U;
  const pad = U.pad;
  const fmtD = (d) => pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear();
  const when = (v) => { const d = new Date(v); return isNaN(d) ? '' : fmtD(d) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  const ago = (v) => { const m = Math.max(0, Math.floor((Date.now() - new Date(v).getTime()) / 60000)); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.floor(m / 60) + ' h ago' : Math.floor(m / 1440) + ' d ago'; };
  const kv = (rows) => '<div class="kv">' + rows.map(r => '<div>' + esc(r[0]) + '</div><div class="v">' + r[1] + '</div>').join('') + '</div>';
  const table = (heads, rows, id, empty) => '<div class="tablewrap">' + (rows.length ? '<table class="list cards"' + (id ? ' id="' + id + '"' : '') + '><thead><tr>' + heads.map(h => '<th class="' + (h[0] === '#' ? 'num' : '') + '">' + esc(h.replace(/^#/, '')) + '</th>').join('') + '</tr></thead><tbody>' + rows.join('') + '</tbody></table>' : '<div class="empty">' + esc(empty) + '</div>') + '</div>';
  const stat = (label, n, cls, attr) => '<button class="hd-stat ' + (cls || '') + '"' + (attr || '') + '><b>' + n + '</b><span>' + esc(label) + '</span></button>';
  /* Who is told about a ticket: email addresses, typed with commas between them. A notification goes out through the
     server's mail (mail.js, the account that sends the OTPs), one message an address; what could not be sent is said. */
  const emailsOf = (text) => Array.from(new Set(String(text || '').split(/[\s,;]+/).map(x => x.trim().toLowerCase()).filter(Boolean)));
  const badEmail = (text) => emailsOf(text).find(e => !U.isValidEmail(e)) || '';
  const Notify = {
    // (replaced in the checks) one message to one address: { sent } or { sent: false, reason }
    mail(m) { return global.Mail ? Mail.send(m) : Promise.resolve({ sent: false, reason: 'no mail' }); },
    async all(list, m) { const sent = [], failed = []; for (const to of list) { let r; try { r = await Notify.mail(Object.assign({ to }, m)); } catch (e) { r = { sent: false, reason: e.message }; } if (r && r.sent) sent.push(to); else failed.push({ to, reason: (r && r.reason) || 'not sent' }); } return { sent, failed }; },
    said(r) { return (r.sent.length ? 'Notified ' + r.sent.join(', ') : '') + (r.failed.length ? (r.sent.length ? '. ' : '') + 'Not notified: ' + r.failed.map(f => f.to).join(', ') + ' (' + r.failed[0].reason + ')' : ''); }
  };
  const PRIOS = ['Low', 'Normal', 'High', 'Urgent'], PRIO_PILL = { Low: '', Normal: '', High: 'warn', Urgent: 'bad' };
  const prio = (p) => '<span class="pill ' + (PRIO_PILL[p] || '') + '">' + esc(p || 'Normal') + '</span>';

  // ============================================================ Help & Support (tickets to the teacher and to BlitzBook)
  const CATS = ['Login and account', 'Invoices and sales', 'Purchases and stock', 'Receipts, payments and accounts', 'GST and returns', 'Payroll and HR', 'Training', 'Plan and payment', 'Android app', 'Something is not working', 'Suggestion', 'Other'];
  // The departments of BlitzBook support, and the one a category of ticket goes to unless another is chosen
  const SDEPTS = ['Technical Support', 'Billing and Plans', 'Accounts and GST', 'Training', 'Sales and Licences', 'General'];
  const CAT_DEPT = { 'Login and account': 'Technical Support', 'Invoices and sales': 'Accounts and GST', 'Purchases and stock': 'Accounts and GST', 'Receipts, payments and accounts': 'Accounts and GST', 'GST and returns': 'Accounts and GST', 'Payroll and HR': 'Accounts and GST', 'Training': 'Training', 'Plan and payment': 'Billing and Plans', 'Android app': 'Technical Support', 'Something is not working': 'Technical Support', 'Suggestion': 'General', 'Other': 'General' };
  const ST = { open: ['Open', 'warn'], answered: ['Answered', 'ok'], resolved: ['Resolved', ''], closed: ['Closed', ''] };
  const noOf = (t) => 'TKT-' + String(t.no).padStart(6, '0');
  const Api = {
    on() { try { return !!(Sync.isSupabase && Sync.isSupabase()) && !!Companies.available(); } catch (e) { return false; } },
    said(r) { if (r && r.error) throw new Error(String(r.error)); return r; },
    uid() { try { return JSON.parse(atob(String(Sync.state().token || '').split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub || ''; } catch (e) { return ''; } },
    get(path) { return Sub.withToken((token) => Supabase.http('GET', path, undefined, token)); },
    me() { return Companies.rpc('support_me'); },
    list() { return Api.get('/rest/v1/support_tickets?select=*&order=updated_at.desc&limit=500'); },
    messages(id) { return Api.get('/rest/v1/support_messages?select=id,author_name,role,body,created_at&ticket_id=eq.' + encodeURIComponent(id) + '&order=id.asc'); },
    // (a server that does not know departments yet takes the ticket without them)
    open(o) { const base = { subject_in: o.subject, category_in: o.category, priority_in: o.priority, body_in: o.body };
      return Companies.rpc('ticket_open', Object.assign({ department_in: o.department || '', notify_in: o.notify || '' }, base)).catch(e => { if (e && e.status === 404) return Companies.rpc('ticket_open', base); throw e; }).then(Api.said); },
    reply(id, body) { return Companies.rpc('ticket_reply', { ticket_in: id, body_in: body }).then(Api.said).then(Api.rang); },
    set(id, action, value) { return Companies.rpc('ticket_set', { ticket_in: id, action_in: action, value_in: value || '' }).then(Api.said).then(Api.rang); },
    // (what was answered or closed leaves the bell at once: bell.js)
    rang(r) { try { if (global.Bell) Bell.pull(); } catch (e) { /* the bell asks again by itself */ } return r; }
  };
  const BOXES = [['mine', 'My Tickets'], ['students', 'Tickets of my Students'], ['desk', 'Support Desk']];
  /* The tickets follow the server while Help & Support is open: every few seconds (and when the tab is looked at again)
     the list is read, and when a ticket has changed - an answer, a status, a department - the screen is drawn again in
     place. A message being typed is kept; nothing is redrawn under a dialog. */
  const sigOf = (all) => (Array.isArray(all) ? all : []).map(t => [t.id, t.updated_at, t.status, t.priority, t.level, t.department].join('|')).join(';');
  let drawn = null, timer = 0, busy = false, draft = null;
  const onSupport = () => !!(App.user && App.current && App.current.route === 'support');
  const tick = () => {
    if (!onSupport()) { clearInterval(timer); timer = 0; return; }
    if (busy || drawn === null || document.hidden || $('#dialogs').children.length || !Api.on()) return;
    busy = true;
    Api.list().then(all => { busy = false;
      if (!onSupport() || $('#dialogs').children.length || sigOf(all) === drawn) return;
      const m = $('#stMsg'); draft = m && m.value ? { id: App.current.params.id, text: m.value, focus: document.activeElement === m } : null;
      App.refresh();
    }, () => { busy = false; });
  };
  const watch = (ms) => { clearInterval(timer); timer = setInterval(tick, ms || 8000); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden && timer) tick(); });
  const Support = {
    Api, CATS, watch, tick, SDEPTS, CAT_DEPT, Notify,
    // The tickets of a box: the ones I raised, the ones of my students, the ones that are with BlitzBook support
    inBox(box, t, uid) { return box === 'mine' ? t.user_id === uid : box === 'students' ? t.teacher_id === uid : t.level === 'support'; },
    open(p) {
      p = p || {};
      const go = (extra) => App.go('support', Object.assign({ box: p.box, st: p.st, q: p.q, dp: p.dp }, extra));
      const root = App.view(App.header('Help & Support', '<div class="btnrow" style="margin:0"><button class="btn sm green" id="sNew">New Ticket</button></div>') + '<div id="sBody"><div class="hint">Loading the tickets…</div></div>');
      App.wireBack(root);
      const here = () => root.isConnected && App.current && App.current.route === 'support';
      if (!Api.on()) { $('#sBody').innerHTML = '<div class="card white"><div class="bd"><p>Tickets are kept on the BlitzBook server, and this browser is not signed in to it right now. Check the connection and log in again.</p><p>You can always write to <a href="mailto:' + U.SUPPORT + '">' + U.SUPPORT + '</a>.</p></div></div>'; $('#sNew').disabled = true; return; }
      const stu = !!(App.student && App.student()), by = (App.user && App.user.by) || 'the member who made your login';
      $('#sNew').onclick = () => Support.raise(stu, by, (r) => go({ id: r.id, box: 'mine' }));
      Promise.all([Api.me(), Api.list()]).then(([me, all]) => {
        if (!here()) return;
        drawn = sigOf(all); if (!timer) watch();
        me = me || {}; all = Array.isArray(all) ? all : [];
        const uid = Api.uid(), boxes = BOXES.filter(b => b[0] === 'mine' || (b[0] === 'students' && (me.teacher || all.some(t => t.teacher_id === uid))) || (b[0] === 'desk' && me.agent));
        if (p.id) { const t = all.find(x => x.id === p.id); if (t) return Support.ticket(t, { uid, me, go, back: () => go({ id: undefined }) }); }
        const box = boxes.some(b => b[0] === p.box) ? p.box : 'mine', inBox = all.filter(t => Support.inBox(box, t, uid));
        const st = ST[p.st] ? p.st : '', q = String(p.q || '').trim().toLowerCase();
        const dp = SDEPTS.includes(p.dp) ? p.dp : '';
        const rows = inBox.filter(t => (!st || t.status === st) && (!dp || (t.department || 'General') === dp) && (!q || [noOf(t), t.subject, t.user_name, t.user_login, t.category].join(' ').toLowerCase().includes(q)));
        const count = (s) => inBox.filter(t => t.status === s).length, waiting = all.filter(t => t.status === 'open');
        const where = (t) => t.level === 'teacher' ? 'Teacher' : 'BlitzBook support';
        $('#sBody').innerHTML = (boxes.length > 1 ? '<div class="btnrow">' + boxes.map(b => { const n = waiting.filter(t => Support.inBox(b[0], t, uid)).length; return '<button class="btn sm ' + (b[0] === box ? '' : 'outline') + '" data-box="' + b[0] + '">' + b[1] + (b[0] !== 'mine' && n ? ' <span class="pill warn">' + n + ' open</span>' : '') + '</button>'; }).join('') + '</div>' : '') +
          '<div class="hd-stats">' + stat('All', inBox.length, st ? '' : 'on', ' data-st=""') + Object.keys(ST).map(s => stat(ST[s][0], count(s), (st === s ? 'on ' : '') + (s === 'open' && count(s) ? 'warn' : ''), ' data-st="' + s + '"')).join('') +
            (box !== 'mine' ? stat('Urgent or High, open', inBox.filter(t => t.status === 'open' && (t.priority === 'Urgent' || t.priority === 'High')).length, 'bad', ' disabled') + stat('Open for over a day', inBox.filter(t => t.status === 'open' && Date.now() - new Date(t.updated_at).getTime() > 86400000).length, '', ' disabled') : '') + '</div>' +
          '<div class="btnrow"><input id="sFind" placeholder="Search by number, subject or name" value="' + esc(p.q || '') + '" style="max-width:340px">' + UI.select('sDept', [['', 'Every department']].concat(SDEPTS.map(x => [x, x])), dp, { attrs: ' style="width:auto"' }) + '</div>' +
          table((box === 'mine' ? ['No', 'Subject'] : ['No', 'Subject', 'From']).concat(['Department', 'Category', 'Priority', 'Status', 'With', 'Updated', '']), rows.map(t => '<tr><td data-l="No"><b>' + esc(noOf(t)) + '</b></td><td class="left" data-l="Subject">' + esc(t.subject) + '</td>' +
            (box === 'mine' ? '' : '<td class="left" data-l="From"><b>' + esc(t.user_name || t.user_login) + '</b>' + (t.is_student ? ' <span class="pill">Student</span>' : '') + '<div class="small muted">' + esc(t.user_login) + '</div></td>') +
            '<td data-l="Department">' + esc(t.department || 'General') + '</td><td data-l="Category">' + esc(t.category) + '</td><td data-l="Priority">' + prio(t.priority) + '</td><td data-l="Status"><span class="pill ' + ST[t.status][1] + '">' + ST[t.status][0] + '</span></td><td data-l="With">' + where(t) + '</td><td data-l="Updated">' + esc(ago(t.updated_at)) + '</td><td class="actions"><button class="btn sm" data-t="' + esc(t.id) + '">Open</button></td></tr>'),
            'sList', box === 'mine' ? 'You have raised no ticket' + (st || q ? ' like that' : '') + '. Press New Ticket to ask a question or report a problem.' : 'No ticket here' + (st || q ? ' like that' : '') + '.') +
          '<div class="hint" style="margin-top:8px">' + (stu ? 'Your tickets go to ' + esc(by) + ', who can pass them on to BlitzBook support.' : 'Your tickets go to BlitzBook support. You can also write to ' + U.SUPPORT + '.') + '</div>';
        $$('[data-box]', root).forEach(b => b.onclick = () => go({ box: b.dataset.box, st: '', q: '' }));
        $$('[data-st]', root).forEach(b => b.onclick = () => go({ box, st: b.dataset.st }));
        $$('[data-t]', root).forEach(b => b.onclick = () => go({ box, id: b.dataset.t }));
        $('#sFind').addEventListener('change', e => go({ box, q: e.target.value.trim() }));
        $('#sDept').onchange = () => go({ box, dp: UI.val('sDept') });
      }, e => { if (here()) $('#sBody').innerHTML = '<div class="empty">' + esc(U.withHelp(e && e.status === 404 ? 'Help & Support is not set up on the server yet (run server/supabase/helpdesk.sql).' : 'The tickets could not be loaded: ' + ((e && e.message) || 'no connection') + '.')) + '</div>'; });
    },
    raise(stu, by, done) {
      const bg = UI.modal({ title: 'New Ticket', body: '<div class="hint" style="margin-bottom:8px">' + (stu ? 'The ticket goes to <b>' + esc(by) + '</b>, who made your login and can pass it on to BlitzBook support.' : 'The ticket goes to <b>BlitzBook support</b>.') + '</div>' +
        UI.field('Subject', UI.input('tkSub', '', { placeholder: 'A few words: what is it about?', attrs: ' maxlength="200"' }), { req: true }) + '<div class="grid2 keep2">' + UI.field('Category', UI.select('tkCat', CATS, CATS[CATS.length - 1]), { req: true }) + UI.field('Priority', UI.select('tkPri', PRIOS, 'Normal')) +
        UI.field('Department', UI.select('tkDept', SDEPTS, CAT_DEPT[CATS[CATS.length - 1]]), { req: true, hint: 'Where the ticket goes. It follows the category; choose another if you know better.' }) +
        UI.field('Also notify', UI.input('tkNotify', '', { placeholder: 'email addresses, with commas between them' }), { hint: 'Anyone who should be told by email that this ticket was raised (optional)' }) + '</div>' +
        UI.field('Describe it', '<textarea id="tkBody" rows="6" placeholder="What did you do, what did you expect, and what happened? The screen and the message shown help."></textarea>', { req: true }),
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Raise Ticket', cls: 'green', onClick: (bg) => {
          const o = { subject: String(UI.val('tkSub', bg)).trim(), category: UI.val('tkCat', bg), priority: UI.val('tkPri', bg), body: String(UI.val('tkBody', bg)).trim(), department: UI.val('tkDept', bg), notify: emailsOf(UI.val('tkNotify', bg)).join(', ') };
          if (badEmail(UI.val('tkNotify', bg))) { UI.mark('tkNotify', true, bg); UI.toast(badEmail(UI.val('tkNotify', bg)) + ' is not an email address'); return false; }
          if (o.subject.length < 5) { UI.mark('tkSub', true, bg); UI.toast('Give the ticket a subject of a few words'); return false; }
          if (o.body.length < 10) { UI.mark('tkBody', true, bg); UI.toast('Describe the problem in a sentence or more'); return false; }
          const btn = $('.mf .btn.green', bg); btn.disabled = true;
          Api.open(o).then(r => { bg.remove(); const no = 'TKT-' + String(r.no).padStart(6, '0'); UI.toast('Ticket ' + no + ' raised for ' + o.department, 4000, 'ok'); done(r);
            // BlitzBook support is told of a ticket that is with it, and so is anyone named under Also notify
            const who = (App.user && (App.user.name || App.identity())) || '', to = emailsOf((r.level === 'teacher' ? '' : U.SUPPORT + ', ') + o.notify);
            if (to.length) Notify.all(to, { subject: '[' + no + '] ' + o.department + ': ' + o.subject, text: 'A ticket was raised in BlitzBook Help & Support.\n\nTicket: ' + no + '\nDepartment: ' + o.department + '\nCategory: ' + o.category + '\nPriority: ' + o.priority + '\nRaised by: ' + who + (stu ? ' (student login of ' + by + ')' : '') + '\nSubject: ' + o.subject + '\n\n' + o.body + '\n\nThe ticket and its answers are under Help & Support at https://blitzbook.co.in.' }).then(res => { const others = res.sent.filter(x => x !== U.SUPPORT), miss = res.failed.filter(x => x.to !== U.SUPPORT); if (others.length || miss.length) UI.toast(Notify.said({ sent: others, failed: miss }), 7000, miss.length ? '' : 'ok'); });
          }, e => { btn.disabled = false; UI.toast(U.withHelp(e.message || 'no connection'), 7000); });
          return false;
        } }] });
      // The department follows the category until it is chosen by hand
      let deptByHand = false; $('#tkDept', bg).addEventListener('change', () => { deptByHand = true; });
      $('#tkCat', bg).addEventListener('change', () => { if (!deptByHand) $('#tkDept', bg).value = CAT_DEPT[UI.val('tkCat', bg)] || 'General'; });
    },
    // One ticket: what it is, the conversation, a reply, and what the one looking at it may do with it
    ticket(t, ctx) {
      const mine = t.user_id === ctx.uid, teach = t.teacher_id === ctx.uid, agent = t.level === 'support' && !!ctx.me.agent, closed = t.status === 'closed';
      const body = $('#sBody');
      body.innerHTML = '<div class="btnrow"><button class="btn sm outline" id="stBack">‹ All tickets</button></div>' +
        '<div class="card white"><div class="bd"><div class="trn-h">' + esc(noOf(t)) + ' · ' + esc(t.subject) + '</div>' + kv([['Raised by', esc(t.user_name || t.user_login) + (t.is_student ? ' <span class="pill">Student</span>' : '') + ' <span class="muted small">' + esc(t.user_login) + '</span>'], ['Department', esc(t.department || 'General')], ['Category', esc(t.category)], ['Priority', prio(t.priority)], ['Status', '<span class="pill ' + ST[t.status][1] + '">' + ST[t.status][0] + '</span>'], ['With', t.level === 'teacher' ? 'The teacher' : 'BlitzBook support'], ['Raised', esc(when(t.created_at))], ['Last change', esc(when(t.updated_at))]]) + '</div></div>' +
        '<div id="stThread"><div class="hint">Loading the conversation…</div></div>' +
        (closed ? '<div class="hint">This ticket is closed. For anything more, raise a new ticket.</div>' : '<div class="card white"><div class="bd">' + UI.field(mine ? 'Add to the ticket' : 'Reply', '<textarea id="stMsg" rows="4" placeholder="Write the message"></textarea>') +
          '<div class="btnrow"><button class="btn green" id="stSend">Send</button><span style="margin-left:auto"></span>' +
          (teach && t.level === 'teacher' ? '<button class="btn blue" data-act="escalate" title="The ticket goes to BlitzBook support; you still see it">Pass on to BlitzBook support</button>' : '') +
          (teach || agent ? '<select id="stDept" title="Move the ticket to another department" style="width:auto;min-height:38px">' + SDEPTS.concat(SDEPTS.includes(t.department || 'General') ? [] : [t.department]).map(x => '<option' + (x === (t.department || 'General') ? ' selected' : '') + '>' + esc(x) + '</option>').join('') + '</select>' : '') +
          (teach || agent ? '<select id="stPri" title="Priority" style="width:auto;min-height:38px">' + PRIOS.map(x => '<option' + (x === t.priority ? ' selected' : '') + '>' + x + '</option>').join('') + '</select>' : '') +
          (t.status !== 'resolved' ? '<button class="btn outline" data-act="resolve">Mark resolved</button>' : mine ? '<button class="btn outline" data-act="reopen">Open again</button>' : '') +
          (teach || agent ? '<button class="btn red" data-act="close" title="A closed ticket takes no more messages">Close</button>' : '') + '</div></div></div>');
      $('#stBack').onclick = ctx.back;
      if (draft && draft.id === t.id && $('#stMsg')) { $('#stMsg').value = draft.text; if (draft.focus) $('#stMsg').focus(); } draft = null;
      const again = () => ctx.go({ id: t.id }), fail = (e) => UI.toast(U.withHelp(e.message || 'no connection'), 7000);
      const who = (m) => m.role === 'agent' ? 'BlitzBook Support' : m.role === 'teacher' ? (m.author_name || 'Teacher') + ' (teacher)' : (m.author_name || t.user_name || 'User');
      Api.messages(t.id).then(ms => { if (!$('#stThread')) return; ms = Array.isArray(ms) ? ms : [];
        $('#stThread').innerHTML = ms.map(m => m.role === 'system' ? '<div class="hd-note">' + esc(m.body) + ' · ' + esc(when(m.created_at)) + '</div>' : '<div class="hd-msg ' + (m.role === 'user' ? 'user' : 'staff') + '"><div class="hd-who"><b>' + esc(who(m)) + '</b><span>' + esc(when(m.created_at)) + '</span></div><div class="hd-body">' + esc(m.body).replace(/\n/g, '<br>') + '</div></div>').join('') || '<div class="empty">No messages.</div>'; }, fail);
      if ($('#stSend')) $('#stSend').onclick = () => { const v = String(UI.val('stMsg')).trim(); if (v.length < 2) { UI.mark('stMsg', true); UI.toast('Write the message'); return; } $('#stSend').disabled = true; Api.reply(t.id, v).then(again, e => { $('#stSend').disabled = false; fail(e); }); };
      $$('[data-act]', body).forEach(b => b.onclick = () => { const a = b.dataset.act, run = () => Api.set(t.id, a).then(again, fail);
        if (a === 'close') UI.confirm('Close ticket', 'Close ' + noOf(t) + '? A closed ticket takes no more messages.', run, 'Close');
        else if (a === 'escalate') UI.confirm('Pass on to BlitzBook support', 'Pass ' + noOf(t) + ' on to BlitzBook support? They answer it from there; you still see the ticket.', run, 'Pass on');
        else run(); });
      if ($('#stPri')) $('#stPri').onchange = () => Api.set(t.id, 'priority', UI.val('stPri')).then(again, fail);
      if ($('#stDept')) $('#stDept').onchange = () => Api.set(t.id, 'department', UI.val('stDept')).then(() => { UI.toast('Moved to ' + UI.val('stDept')); again(); }, fail);
    }
  };
  App.routes.support = (p) => Support.open(p);
  global.Support = Support;

  // ============================================================ Helpdesk (a company's desk for its own customers)
  const STATUS = ['Open', 'In Progress', 'Waiting on Customer', 'Resolved', 'Closed'], S_PILL = { 'Open': 'warn', 'In Progress': '', 'Waiting on Customer': '', 'Resolved': 'ok', 'Closed': '' };
  const KINDS = ['Enquiry', 'Complaint', 'Service request', 'Billing', 'Delivery', 'Return / refund', 'Feedback', 'Other'];
  const CHANNELS = ['Phone', 'Email', 'WhatsApp', 'Walk-in', 'Website', 'Other'];
  const NOTE_KINDS = ['Note', 'Call', 'Reply to customer', 'Visit'];
  const TABS = [['list', 'Tickets'], ['board', 'Board'], ['reports', 'Reports']];
  /* Departments. A ticket goes to a department of the company: the one its category belongs to unless another is
     chosen. Each department has the email addresses of the people who are told when a ticket comes to it. The list is
     the company's own (Departments, kept with the settings of the books); these are what it starts with. */
  const DEPTS = ['Sales', 'Service and Support', 'Accounts and Billing', 'Delivery', 'General'];
  const KIND_DEPT = { 'Enquiry': 'Sales', 'Complaint': 'Service and Support', 'Service request': 'Service and Support', 'Billing': 'Accounts and Billing', 'Delivery': 'Delivery', 'Return / refund': 'Delivery', 'Feedback': 'General', 'Other': 'General' };
  const live = (t) => t.status !== 'Resolved' && t.status !== 'Closed';
  const overdue = (t) => live(t) && !!U.dateMs(t.due) && U.dateMs(t.due) < new Date().setHours(0, 0, 0, 0);
  const Desk = {
    STATUS, KINDS, DEPTS, KIND_DEPT, Notify,
    list() { return Store.list('tickets'); },
    // The departments of the company: [{ name, emails }]
    depts() { const d = (global.Settings ? Settings.doc() : {}).helpdesk, l = d && Array.isArray(d.departments) ? d.departments.filter(x => x && String(x.name || '').trim()) : []; return l.length ? l.map(x => ({ name: String(x.name).trim(), emails: String(x.emails || '') })) : DEPTS.map(name => ({ name, emails: '' })); },
    deptOf(category) { const names = Desk.depts().map(d => d.name), want = KIND_DEPT[category]; return names.includes(want) ? want : names[names.length - 1]; },
    deptEmails(name) { const d = Desk.depts().find(x => x.name === name); return d ? emailsOf(d.emails) : []; },
    // The message that tells of a ticket: what it is, and what has just happened to it
    message(t, what, extra) { const co = Store.company().name || 'the company';
      return { subject: '[' + t.no + '] ' + what + ': ' + t.subject, text: what + ' at the helpdesk of ' + co + '.\n\nTicket: ' + t.no + '\nDepartment: ' + (t.department || '-') + '\nCustomer: ' + (t.customer || '-') + (t.contact ? ' (' + t.contact + ')' : '') + '\nSubject: ' + t.subject + '\nCategory: ' + (t.category || '-') + '\nPriority: ' + (t.priority || '-') + '\nStatus: ' + t.status + '\nAssigned to: ' + (t.assignee || 'Not assigned') + (t.due ? '\nDue by: ' + t.due : '') + (t.description ? '\n\n' + t.description : '') + (extra ? '\n\n' + extra : '') + '\n\n' + co + ' (BlitzBook Helpdesk)' }; },
    // Tells the addresses and writes on the ticket's timeline who was told; the screen is drawn again when it shows the ticket
    notify(t, emails, what, extra) {
      const list = emailsOf((emails || []).join(',')); if (!list.length) return Promise.resolve(null);
      return Notify.all(list, Desk.message(t, what, extra)).then(res => {
        const cur = Store.find('tickets', t.id); if (cur) { Desk.stamp(cur, Notify.said(res), 'Status'); Store.update('tickets', cur); }
        UI.toast(Notify.said(res), 6000, res.failed.length ? '' : 'ok');
        if (App.current && App.current.route === 'helpdesk' && App.current.params.id === t.id) App.go('helpdesk', App.current.params);
        return res; });
    },
    departments(done) {
      if (!Companies.mayWrite('settings')) { UI.toast('The departments are set by the owner or an admin'); return; }
      const rowHtml = (d) => '<tr><td><input data-k="name" value="' + esc(d.name || '') + '" placeholder="Name of the department" maxlength="60"></td><td><input data-k="emails" value="' + esc(d.emails || '') + '" placeholder="who is notified: email addresses, with commas between them"></td><td class="actions"><button type="button" class="btn sm red" data-rm>Remove</button></td></tr>';
      const bg = UI.modal({ title: 'Departments', wide: true, body: '<div class="hint" style="margin-bottom:8px">A ticket goes to one of these departments. The people whose email addresses are given are told by email when a ticket comes to their department.</div><div class="tablewrap"><table class="list" id="hdDepts"><thead><tr><th>Department</th><th>Notify (email addresses)</th><th></th></tr></thead><tbody>' + Desk.depts().map(rowHtml).join('') + '</tbody></table></div><div class="btnrow"><button type="button" class="btn sm outline" id="hdDeptAdd">Add a department</button></div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Save', cls: 'green', onClick: (bg) => {
          const list = $$('#hdDepts tbody tr', bg).map(tr => ({ name: $('[data-k=name]', tr).value.trim(), emails: emailsOf($('[data-k=emails]', tr).value).join(', '), raw: $('[data-k=emails]', tr).value })).filter(d => d.name || d.raw.trim());
          if (!list.length) { UI.toast('Keep at least one department'); return false; }
          if (list.some(d => !d.name)) { UI.toast('Give every department a name'); return false; }
          if (new Set(list.map(d => d.name.toLowerCase())).size !== list.length) { UI.toast('Two departments have the same name'); return false; }
          const bad = list.map(d => badEmail(d.raw)).find(Boolean); if (bad) { UI.toast(bad + ' is not an email address'); return false; }
          if (Settings.save({ helpdesk: { departments: list.map(d => ({ name: d.name, emails: d.emails })) } }) === false) return false;
          UI.toast('Departments saved'); done();
        } }] });
      const wire = () => $$('[data-rm]', bg).forEach(b => b.onclick = () => b.closest('tr').remove());
      $('#hdDeptAdd', bg).onclick = () => { $('#hdDepts tbody', bg).insertAdjacentHTML('beforeend', rowHtml({})); wire(); };
      wire();
    },
    may() { return Companies.mayWrite('tickets'); },
    nextNo() { let max = 0; Store.all('tickets').forEach(t => { const m = /^TKT-(\d+)$/.exec(t.no || ''); if (m) max = Math.max(max, +m[1]); }); return 'TKT-' + String(max + 1).padStart(4, '0'); },
    me() { return String((App.user && App.user.name) || '').trim() || App.identity(); },
    people() { const s = new Set([Desk.me()]); Desk.list().forEach(t => { if (t.assignee) s.add(t.assignee); }); return Array.from(s).filter(Boolean).sort(); },
    stamp(t, text, kind) { (t.notes = t.notes || []).push({ at: Date.now(), by: Desk.me(), kind: kind || 'Note', text }); t.updatedAt = Date.now(); },
    // A change of status is written on the ticket's timeline, with the moment it was resolved or closed
    setStatus(t, s) { if (t.status === s) return; const was = t.status; t.status = s; if (s === 'Resolved') t.resolvedAt = Date.now(); if (s === 'Closed') { t.closedAt = Date.now(); if (!t.resolvedAt) t.resolvedAt = Date.now(); } if (live(t)) { delete t.resolvedAt; delete t.closedAt; } Desk.stamp(t, 'Status: ' + was + ' to ' + s, 'Status'); },
    open(p) {
      p = p || {};
      const tab = TABS.some(t => t[0] === p.tab) ? p.tab : 'list';
      if (p.id) { const t = Store.find('tickets', p.id); if (t) return Desk.view(t, p); }
      const all = Desk.list().slice().sort((a, b) => num(b.updatedAt || b.createdAt) - num(a.updatedAt || a.createdAt)), w = Desk.may();
      const go = (extra) => App.go('helpdesk', Object.assign({ tab, st: p.st, pr: p.pr, who: p.who, q: p.q, dp: p.dp }, extra));
      const deptNames = Desk.depts().map(d => d.name);
      const head = App.header('Helpdesk', '<div class="btnrow" style="margin:0">' + (w ? '<button class="btn sm green" id="hdNew">+ New Ticket</button>' : '') + (Companies.mayWrite('settings') ? '<button class="btn sm outline" id="hdDeptBtn" title="The departments tickets go to, and who is notified in each">Departments</button>' : '') + (all.length ? '<button class="btn sm outline" id="hdXls">Export Excel</button>' : '') + '</div>') +
        '<div class="btnrow">' + TABS.map(t => '<button class="btn sm ' + (t[0] === tab ? '' : 'outline') + '" data-tab="' + t[0] + '">' + t[1] + '</button>').join('') + '</div>';
      const cnt = (s) => all.filter(t => t.status === s).length, od = all.filter(overdue).length;
      const stats = '<div class="hd-stats">' + stat('All', all.length, p.st ? '' : 'on', ' data-st=""') + STATUS.map(s => stat(s, cnt(s), (p.st === s ? 'on ' : '') + (s === 'Open' && cnt(s) ? 'warn' : ''), ' data-st="' + esc(s) + '"')).join('') + stat('Overdue', od, (p.st === 'overdue' ? 'on ' : '') + (od ? 'bad' : ''), ' data-st="overdue"') + '</div>';
      const q = String(p.q || '').trim().toLowerCase();
      const rows = all.filter(t => (!p.st || (p.st === 'overdue' ? overdue(t) : t.status === p.st)) && (!p.pr || t.priority === p.pr) && (!p.dp || (t.department || '') === p.dp) && (!p.who || (p.who === '-' ? !t.assignee : t.assignee === p.who)) && (!q || [t.no, t.subject, t.customer, t.contact, t.phone, t.assignee, t.category, t.invoiceNo].join(' ').toLowerCase().includes(q)));
      let inner;
      if (tab === 'board') {
        inner = '<div class="hd-board">' + STATUS.map((s, i) => { const l = all.filter(t => t.status === s); return '<div class="hd-col"><div class="hd-colh">' + esc(s) + ' <span class="pill">' + l.length + '</span></div>' + (l.map(t => '<div class="hd-card' + (overdue(t) ? ' late' : '') + '"><a href="#" data-open="' + esc(t.id) + '"><b>' + esc(t.no) + '</b> ' + esc(t.subject) + '</a><div class="small muted">' + esc(t.customer || '-') + (t.assignee ? ' · ' + esc(t.assignee) : '') + '</div>' + (t.department ? '<div class="small muted">' + esc(t.department) + '</div>' : '') + '<div class="hd-cardf">' + prio(t.priority) + (t.due ? '<span class="small' + (overdue(t) ? ' red' : ' muted') + '">Due ' + esc(t.due) + '</span>' : '') +
          (w ? '<span class="hd-move">' + (i > 0 ? '<button class="btn sm outline" data-mv="' + esc(t.id) + '" data-to="' + esc(STATUS[i - 1]) + '" title="Move to ' + esc(STATUS[i - 1]) + '">‹</button>' : '') + (i < STATUS.length - 1 ? '<button class="btn sm outline" data-mv="' + esc(t.id) + '" data-to="' + esc(STATUS[i + 1]) + '" title="Move to ' + esc(STATUS[i + 1]) + '">›</button>' : '') + '</span>' : '') + '</div></div>').join('') || '<div class="small muted" style="padding:8px">Nothing here</div>') + '</div>'; }).join('') + '</div>';
      } else if (tab === 'reports') {
        const group = (title, keyOf, list) => { const m = new Map(); list.forEach(t => { const k = keyOf(t) || '(not set)'; m.set(k, (m.get(k) || 0) + 1); }); return '<div class="card white"><div class="bd"><div class="trn-h">' + esc(title) + '</div>' + (m.size ? kv(Array.from(m.entries()).sort((a, b) => b[1] - a[1]).map(e => [e[0], '<b>' + e[1] + '</b>'])) : '<div class="small muted">Nothing to count</div>') + '</div></div>'; };
        const open = all.filter(live), done = all.filter(t => t.resolvedAt), avg = done.length ? done.reduce((s, t) => s + Math.max(0, num(t.resolvedAt) - num(t.createdAt)), 0) / done.length / 86400000 : 0;
        inner = '<div class="card white"><div class="bd">' + kv([['Tickets in all', '<b>' + all.length + '</b>'], ['Open (not resolved or closed)', '<b>' + open.length + '</b>'], ['Overdue', '<b' + (od ? ' class="red"' : '') + '>' + od + '</b>'], ['Resolved or closed', '<b>' + done.length + '</b>'], ['Average time to resolve', '<b>' + (done.length ? (avg < 1 ? (avg * 24).toFixed(1) + ' hours' : avg.toFixed(1) + ' days') : '-') + '</b>']]) + '</div></div>' +
          '<div class="hd-reports">' + group('Open tickets by department', t => t.department || 'No department', open) + group('Open tickets by status', t => t.status, open) + group('Open tickets by priority', t => t.priority, open) + group('Open tickets by person', t => t.assignee || 'Not assigned', open) + group('All tickets by category', t => t.category, all) + group('All tickets by channel', t => t.channel, all) + group('Customers with the most tickets', t => t.customer, all) + '</div>';
      } else {
        inner = stats + '<div class="btnrow"><input id="hdFind" placeholder="Search by number, subject, customer or person" value="' + esc(p.q || '') + '" style="max-width:340px">' + UI.select('hdDp', [['', 'Every department']].concat(deptNames.concat(p.dp && !deptNames.includes(p.dp) ? [p.dp] : []).map(x => [x, x])), p.dp || '', { attrs: ' style="width:auto"' }) + UI.select('hdPr', [['', 'Any priority']].concat(PRIOS.map(x => [x, x])), p.pr || '', { attrs: ' style="width:auto"' }) + UI.select('hdWho', [['', 'Anybody'], ['-', 'Not assigned']].concat(Desk.people().map(x => [x, x])), p.who || '', { attrs: ' style="width:auto"' }) + '</div>' +
          table(['No', 'Date', 'Customer', 'Subject', 'Department', 'Category', 'Priority', 'Status', 'Assigned to', 'Due', ''], rows.map(t => '<tr><td data-l="No"><b>' + esc(t.no) + '</b></td><td data-l="Date">' + esc(t.date || '') + '</td><td class="left" data-l="Customer"><b>' + esc(t.customer || '-') + '</b>' + (t.contact ? '<div class="small muted">' + esc(t.contact) + '</div>' : '') + '</td><td class="left" data-l="Subject">' + esc(t.subject) + '</td><td data-l="Department">' + esc(t.department || '-') + '</td><td data-l="Category">' + esc(t.category || '-') + '</td><td data-l="Priority">' + prio(t.priority) + '</td><td data-l="Status"><span class="pill ' + (S_PILL[t.status] || '') + '">' + esc(t.status) + '</span></td><td data-l="Assigned to">' + esc(t.assignee || '-') + '</td><td data-l="Due">' + (t.due ? '<span class="' + (overdue(t) ? 'red bold' : '') + '">' + esc(t.due) + '</span>' : '-') + '</td><td class="actions"><button class="btn sm" data-open="' + esc(t.id) + '">Open</button></td></tr>'),
            'hdList', all.length ? 'No ticket like that.' : 'No ticket yet. Press + New Ticket when a customer calls, writes or walks in with a question or a complaint.');
      }
      const root = App.view(head + inner);
      App.wireBack(root);
      $$('[data-tab]', root).forEach(b => b.onclick = () => App.go('helpdesk', { tab: b.dataset.tab }));
      $$('[data-st]', root).forEach(b => b.onclick = () => go({ st: b.dataset.st }));
      $$('[data-open]', root).forEach(b => b.onclick = (e) => { e.preventDefault(); go({ id: b.dataset.open }); });
      $$('[data-mv]', root).forEach(b => b.onclick = () => { const t = Store.find('tickets', b.dataset.mv); Desk.setStatus(t, b.dataset.to); if (Store.update('tickets', t) !== false) go({}); });
      if ($('#hdNew')) $('#hdNew').onclick = () => Desk.edit(null, (t) => go({ id: t.id }));
      if ($('#hdDeptBtn')) $('#hdDeptBtn').onclick = () => Desk.departments(() => go({}));
      if ($('#hdFind')) { $('#hdDp').onchange = () => go({ dp: UI.val('hdDp') }); $('#hdFind').addEventListener('change', e => go({ q: e.target.value.trim() })); $('#hdPr').onchange = () => go({ pr: UI.val('hdPr') }); $('#hdWho').onchange = () => go({ who: UI.val('hdWho') }); }
      if ($('#hdXls')) $('#hdXls').onclick = () => UI.xls('Helpdesk_Tickets', ['No', 'Date', 'Customer', 'Contact', 'Phone', 'Email', 'Subject', 'Department', 'Category', 'Priority', 'Channel', 'Status', 'Assigned to', 'Due', 'Invoice', 'Resolved on', 'Description'],
        (tab === 'list' ? rows : all).map(t => [t.no, t.date, t.customer, t.contact, t.phone, t.email, t.subject, t.department, t.category, t.priority, t.channel, t.status, t.assignee, t.due, t.invoiceNo, t.resolvedAt ? fmtD(new Date(t.resolvedAt)) : '', t.description]));
    },
    edit(t, done) {
      const fresh = !t;
      const wasDept = t ? (t.department || '') : '';
      t = Object.assign({ no: Desk.nextNo(), date: U.today(), customer: '', contact: '', phone: '', email: '', subject: '', description: '', department: t ? '' : Desk.deptOf(KINDS[0]), notify: t ? '' : Desk.deptEmails(Desk.deptOf(KINDS[0])).join(', '), category: KINDS[0], priority: 'Normal', channel: CHANNELS[0], assignee: Desk.me(), due: '', invoiceNo: '', status: 'Open', notes: [] }, t ? JSON.parse(JSON.stringify(t)) : {});
      const customers = Store.list('contacts').filter(c => c.type !== 'Supplier'), invs = Store.list('invoices').filter(i => i.kind === 'invoice');
      const bg = UI.modal({ title: fresh ? 'New Ticket' : 'Edit ' + t.no, wide: true, body: '<div class="grid2">' + UI.field('Ticket No', UI.input('kNo', t.no, { disabled: true })) + UI.field('Date', UI.dateInput('kDate', t.date), { req: true }) +
        UI.field('Customer', UI.input('kCust', t.customer, { list: 'kCustDl', placeholder: 'Choose a customer or type a name' }) + UI.datalist('kCustDl', customers.map(c => c.name)), { req: true }) + UI.field('Contact person', UI.input('kContact', t.contact)) +
        UI.field('Phone', UI.input('kPhone', t.phone)) + UI.field('Email', UI.input('kEmail', t.email)) +
        UI.field('Subject', UI.input('kSub', t.subject, { placeholder: 'A few words', attrs: ' maxlength="200"' }), { req: true, span: true }) +
        UI.field('Description', '<textarea id="kDesc" rows="4" placeholder="What the customer said or asked for">' + esc(t.description) + '</textarea>', { span: true }) +
        UI.field('Category', UI.select('kCat', KINDS.includes(t.category) ? KINDS : KINDS.concat([t.category]), t.category)) + UI.field('Priority', UI.select('kPri', PRIOS, t.priority)) +
        UI.field('Department', UI.select('kDept', (() => { const n = Desk.depts().map(d => d.name); return t.department && !n.includes(t.department) ? n.concat([t.department]) : n; })(), t.department, { blank: 'Select' }), { req: true, hint: 'Where the ticket goes. It follows the category; choose another if it belongs elsewhere.' }) +
        UI.field('Notify', UI.input('kNotify', t.notify || '', { placeholder: 'email addresses, with commas between them' }), { hint: 'Who is told by email. The people of the department come by themselves; add or remove anyone.' }) +
        '<div class="field span">' + UI.check('kTellCust', 'Tell the customer by email as well (the email above)', false) + '</div>' +
        UI.field('Came by', UI.select('kChan', CHANNELS, t.channel)) + UI.field('Status', UI.select('kStatus', STATUS, t.status)) +
        UI.field('Assigned to', UI.input('kWho', t.assignee, { list: 'kWhoDl' }) + UI.datalist('kWhoDl', Desk.people())) + UI.field('Due by', UI.dateInput('kDue', t.due)) +
        UI.field('About invoice', UI.input('kInv', t.invoiceNo, { list: 'kInvDl', placeholder: 'Invoice number, if any' }) + '<datalist id="kInvDl"></datalist>', { span: true }) + '</div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Save', cls: 'green', onClick: (bg) => {
          const g = (id) => String(UI.val(id, bg)).trim(), was = t.status;
          $$('.err', bg).forEach(el => el.classList.remove('err'));
          if (!UI.dateVal('kDate', bg)) { UI.mark('kDate', true, bg); UI.toast('Date is required'); return false; }
          if (!g('kCust')) { UI.mark('kCust', true, bg); UI.toast('Who is the ticket from? Choose the customer or type the name'); return false; }
          if (g('kSub').length < 3) { UI.mark('kSub', true, bg); UI.toast('Give the ticket a subject'); return false; }
          if (g('kEmail') && !U.isValidEmail(g('kEmail'))) { UI.mark('kEmail', true, bg); UI.toast('This is not an email address'); return false; }
          if (UI.dateVal('kDue', bg) && U.dateMs(UI.dateVal('kDue', bg)) < U.dateMs(UI.dateVal('kDate', bg))) { UI.mark('kDue', true, bg); UI.toast('The due date cannot be before the date of the ticket'); return false; }
          if (!g('kDept')) { UI.mark('kDept', true, bg); UI.toast('Choose the department the ticket goes to'); return false; }
          if (badEmail(g('kNotify'))) { UI.mark('kNotify', true, bg); UI.toast(badEmail(g('kNotify')) + ' is not an email address'); return false; }
          if (UI.val('kTellCust', bg) && !g('kEmail')) { UI.mark('kEmail', true, bg); UI.toast('Give the email of the customer to tell them'); return false; }
          if (g('kInv') && !invs.some(i => i.no === g('kInv'))) { UI.mark('kInv', true, bg); UI.toast('There is no invoice ' + g('kInv')); return false; }
          Object.assign(t, { date: UI.dateVal('kDate', bg), customer: g('kCust'), contact: g('kContact'), phone: g('kPhone'), email: g('kEmail').toLowerCase(), subject: g('kSub'), description: g('kDesc'), department: g('kDept'), notify: emailsOf(g('kNotify')).join(', '), category: g('kCat'), priority: g('kPri'), channel: g('kChan'), assignee: g('kWho'), due: UI.dateVal('kDue', bg), invoiceNo: g('kInv'), updatedAt: Date.now() });
          const s = g('kStatus'); t.status = was;
          const moved = !fresh && wasDept !== t.department;
          if (fresh) { t.status = 'Open'; Desk.stamp(t, 'Ticket raised' + (t.channel ? ' by ' + t.channel.toLowerCase() : '') + ' for ' + t.department, 'Status'); }
          else if (moved) Desk.stamp(t, 'Department: ' + (wasDept || 'none') + ' to ' + t.department, 'Status');
          Desk.setStatus(t, s);
          const saved = fresh ? Store.add('tickets', t) : Store.update('tickets', t);
          if (saved === false) return false;
          UI.toast('Ticket ' + t.no + ' saved'); done(fresh ? saved : t);
          // A new ticket, and one moved to another department, is told to the people named, and to the customer when asked
          const tell = emailsOf(t.notify + (UI.val('kTellCust', bg) ? ', ' + t.email : ''));
          if ((fresh || moved || UI.val('kTellCust', bg)) && tell.length) Desk.notify(t, tell, fresh ? 'New ticket for ' + t.department : moved ? 'Ticket moved to ' + t.department : 'Ticket updated');
        } }] });
      // A known customer brings the phone, the email and their invoices
      const fill = (typed) => { const c = customers.find(x => String(x.name).toLowerCase() === String(UI.val('kCust', bg)).trim().toLowerCase());
        if (c && typed) { if (!UI.val('kPhone', bg)) $('#kPhone', bg).value = c.phone || ''; if (!UI.val('kEmail', bg)) $('#kEmail', bg).value = c.email || ''; }
        const name = String(UI.val('kCust', bg)).trim().toLowerCase(); $('#kInvDl', bg).innerHTML = invs.filter(i => !name || Books.partyName(i.buyer.name).toLowerCase() === name).slice(-50).map(i => '<option value="' + esc(i.no) + '">' + esc(i.date) + '</option>').join(''); };
      $('#kCust', bg).addEventListener('change', () => fill(true)); fill(false);
      // The department follows the category, and the people notified the department, until either is set by hand
      let deptByHand = !fresh, notifyByHand = !fresh && !!t.notify;
      const people = () => { if (!notifyByHand) $('#kNotify', bg).value = Desk.deptEmails(UI.val('kDept', bg)).join(', '); };
      $('#kDept', bg).addEventListener('change', () => { deptByHand = true; people(); });
      $('#kNotify', bg).addEventListener('input', () => { notifyByHand = true; });
      $('#kCat', bg).addEventListener('change', () => { if (!deptByHand) { $('#kDept', bg).value = Desk.deptOf(UI.val('kCat', bg)); people(); } });
    },
    view(t, p) {
      const w = Desk.may(), back = () => App.go('helpdesk', { tab: p.tab, st: p.st, pr: p.pr, who: p.who, q: p.q }), again = () => App.go('helpdesk', Object.assign({}, p, { id: t.id }));
      const root = App.view(App.header('Helpdesk', '<div class="btnrow" style="margin:0"><button class="btn sm outline" id="hvBack">‹ All tickets</button>' + (w ? '<button class="btn sm blue" id="hvTell" title="Tell people about this ticket by email">Notify</button><button class="btn sm" id="hvEdit">Edit</button><button class="btn sm red" id="hvDel">Delete</button>' : '') + '</div>') +
        '<div class="card white"><div class="bd"><div class="trn-h">' + esc(t.no) + ' · ' + esc(t.subject) + '</div>' + kv([['Customer', '<b>' + esc(t.customer) + '</b>' + (t.contact ? ' · ' + esc(t.contact) : '')], ['Phone / email', esc([t.phone, t.email].filter(Boolean).join(' · ') || '-')], ['Date', esc(t.date)], ['Department', '<b>' + esc(t.department || '-') + '</b>'], ['Notified', esc(t.notify || '-')], ['Category', esc(t.category)], ['Came by', esc(t.channel || '-')], ['Priority', prio(t.priority)],
          ['Status', '<span class="pill ' + (S_PILL[t.status] || '') + '">' + esc(t.status) + '</span>' + (overdue(t) ? ' <span class="pill bad">Overdue</span>' : '')], ['Assigned to', esc(t.assignee || 'Not assigned')], ['Due by', esc(t.due || '-')], ['About invoice', t.invoiceNo ? (U.noLink(t.invoiceNo) || esc(t.invoiceNo)) : '-']].concat(t.resolvedAt ? [['Resolved on', esc(when(t.resolvedAt))]] : [])) +
          (t.description ? '<div class="hd-desc">' + esc(t.description).replace(/\n/g, '<br>') + '</div>' : '') +
          (w ? '<div class="btnrow" style="margin-top:10px">' + STATUS.filter(s => s !== t.status).map(s => '<button class="btn sm outline" data-set="' + esc(s) + '">' + esc(s) + '</button>').join('') + '</div>' : '') + '</div></div>' +
        '<div class="trn-h" style="margin-top:14px">Timeline</div><div id="hvLine">' + ((t.notes || []).slice().reverse().map(n => n.kind === 'Status' ? '<div class="hd-note">' + esc(n.text) + ' · ' + esc(n.by) + ' · ' + esc(when(n.at)) + '</div>' : '<div class="hd-msg ' + (n.kind === 'Reply to customer' ? 'staff' : 'user') + '"><div class="hd-who"><b>' + esc(n.kind) + ' · ' + esc(n.by) + '</b><span>' + esc(when(n.at)) + '</span></div><div class="hd-body">' + esc(n.text).replace(/\n/g, '<br>') + '</div></div>').join('') || '<div class="empty">Nothing on the timeline yet.</div>') + '</div>' +
        (w ? '<div class="card white"><div class="bd"><div class="grid2 keep2">' + UI.field('Add to the timeline', UI.select('hvKind', NOTE_KINDS, 'Note')) + '</div>' + UI.field('What was said or done', '<textarea id="hvText" rows="3"></textarea>') + '<div class="field">' + UI.check('hvNotify', 'Notify the people on this ticket by email' + (t.notify ? ' (' + t.notify + ')' : ''), false) + '</div><div class="btnrow"><button class="btn green" id="hvAdd">Add</button></div></div></div>' : ''));
      App.wireBack(root);
      $('#hvBack').onclick = back;
      if (!w) return;
      $('#hvEdit').onclick = () => Desk.edit(t, again);
      // Notify: whoever should know, with a word of one's own
      $('#hvTell').onclick = () => UI.modal({ title: 'Notify about ' + t.no, body: UI.field('To', UI.input('ntTo', emailsOf(t.notify + ', ' + Desk.deptEmails(t.department).join(', ')).join(', '), { placeholder: 'email addresses, with commas between them' }), { req: true, hint: 'The people on the ticket and of its department; add or remove anyone' }) + (t.email ? '<div class="field">' + UI.check('ntCust', 'The customer as well (' + t.email + ')', false) + '</div>' : '') + UI.field('Message (optional)', '<textarea id="ntMsg" rows="4" placeholder="A word of your own; the details of the ticket go with it"></textarea>'),
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Send', cls: 'green', onClick: (bg) => {
          const raw = String(UI.val('ntTo', bg)), list = emailsOf(raw + (UI.val('ntCust', bg) ? ', ' + t.email : ''));
          if (badEmail(raw)) { UI.mark('ntTo', true, bg); UI.toast(badEmail(raw) + ' is not an email address'); return false; }
          if (!list.length) { UI.mark('ntTo', true, bg); UI.toast('Give at least one email address'); return false; }
          Desk.notify(t, list, 'About ticket ' + t.no, String(UI.val('ntMsg', bg)).trim());
        } }] });
      $('#hvDel').onclick = () => UI.confirm('Delete ticket', 'Delete ticket ' + t.no + ' (' + t.subject + ') with its timeline?', () => { if (Store.delete('tickets', t.id) !== false) { UI.toast('Ticket deleted'); back(); } }, 'Delete');
      $$('[data-set]', root).forEach(b => b.onclick = () => { Desk.setStatus(t, b.dataset.set); if (Store.update('tickets', t) !== false) again(); });
      $('#hvAdd').onclick = () => { const v = String(UI.val('hvText')).trim(); if (v.length < 2) { UI.mark('hvText', true); UI.toast('Write what was said or done'); return; } const kind = UI.val('hvKind'), tell = UI.val('hvNotify') ? emailsOf(t.notify) : []; if (UI.val('hvNotify') && !tell.length) { UI.toast('Nobody is named on this ticket to notify: use Notify, or Edit the ticket'); return; }
        Desk.stamp(t, v, kind); if (live(t) && t.status === 'Open') Desk.setStatus(t, 'In Progress'); if (Store.update('tickets', t) !== false) { again(); if (tell.length) Desk.notify(t, tell, kind + ' on ticket ' + t.no, v); } };
    }
  };
  App.routes.helpdesk = (p) => Desk.open(p);
  Desk.live = live; Desk.overdue = overdue;   // (the bell counts the open and the overdue tickets: bell.js)
  global.Helpdesk = Desk;
})(window);
