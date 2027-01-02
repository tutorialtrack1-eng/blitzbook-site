/* BlitzBook web portal - Training: the portfolio of a student (the dashboard of a student login, and Training Home).

   A student sees at one look where the practice stands: that the login is registered (with whom, since when, for
   which courses), the GST registration (TRN, ARN, the dummy GSTIN and its status), the returns filed, the books, the
   income tax, TDS / TCS and PF / ESI practice, and the next step to take. Nothing is kept for it: every figure is
   counted from what the student entered (Training.load, the invoices and the purchases of the books that are open),
   so it is right on any device the login is used on. Each company of a student has a practice of its own
   (traincos.js): the portfolio is that of the company that is open, and names it.

   Training.Folio.html()      the section, for a student login ('' for anybody else)
   Training.Folio.wire(root)  its buttons, and the courses of the login (asked of the server, when there is one)
   Training.Folio.figures(d)  the figures alone (tools/studentfolio.js checks them)
   Training.Board.open()      the Student Dashboard of the trainer: the same for every student (below) */
(function (global) {
  'use strict';
  const { esc, num } = U;
  const K = Training.kit;
  // The returns counted, by the last part of their key (training.js retKey, annKey; traincomp.js qKey, yKey)
  const FORMS = { '1': 'GSTR-1', '3B': 'GSTR-3B', 'CMP08': 'CMP-08', '4': 'GSTR-4', '9': 'GSTR-9', '9C': 'GSTR-9C', '1A': 'GSTR-1A', '5': 'GSTR-5', '6': 'GSTR-6', '7': 'GSTR-7', '8': 'GSTR-8' };
  const PARTS_B = 11;   // the tabs of Part B of Form GST REG-01
  const n1 = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');
  const day = (ms) => ms ? K.fmtD(new Date(ms)) : '';
  const list = (key) => { try { return Store.list(key) || []; } catch (e) { return []; } };

  /* Where a registration stands: [the words, the class of its pill, the step it has reached: 1 TRN, 2 ARN, 3 GSTIN] */
  function stage(r) {
    if (r.cancel) return K.isCancelled(r) ? ['Cancelled', 'bad', 3] : ['Suspended', 'warn', 3];
    if (r.status === 'approved') return ['Approved', 'ok', 3];
    if (r.status === 'submitted') return ['Pending for Processing', '', 2];
    return [r.remark ? 'Sent back: to be corrected' : 'Draft', 'warn', 1];
  }

  function figures(d) {
    d = d || Training.load();
    const regs = d.gst.regs.slice().sort((a, b) => num(b.createdAt) - num(a.createdAt)), ok = regs.filter(r => r.status === 'approved' && r.gstin);
    // The registration the portfolio speaks of: the one the books stand under, else the latest active GSTIN, else the latest application
    const main = Training.mineNow() || ok.filter(r => !K.isCancelled(r)).sort((a, b) => num(b.approvedAt) - num(a.approvedAt))[0] || regs[0] || null;
    const byForm = {}, byGstin = {}; let filed = 0, last = 0;
    Object.keys(d.gst.rets).forEach(k => { const r = d.gst.rets[k], p = k.split('.'), f = FORMS[p[p.length - 1]]; if (!r || r.status !== 'Filed' || !f) return;
      filed++; byForm[f] = (byForm[f] || 0) + 1; byGstin[p[0]] = (byGstin[p[0]] || 0) + 1; last = Math.max(last, num(r.filedAt)); });
    const invs = (global.Biz && Biz.invoices && Biz.invoices()) || [], purchases = list('purchases');
    const it = { users: d.it.users.length, filed: d.it.rets.filter(r => r.status === 'Filed').length, drafts: d.it.rets.filter(r => r.status !== 'Filed').length, challans: d.it.challans.length, fds: d.it.fds.filter(x => x.ack).length };
    const tds = { tans: d.tds.tans.filter(t => t.tan).length, challans: d.tds.challans.length, filed: d.tds.rets.filter(r => r.status === 'Filed').length, drafts: d.tds.rets.filter(r => r.status !== 'Filed').length };
    const pfr = d.pf.ecrs.concat(d.pf.esis), pf = { ests: d.pf.ests.length, members: d.pf.members.length, paid: pfr.filter(r => r.status === 'Paid').length, open: pfr.filter(r => r.status !== 'Paid').length };
    /* The steps of the practice, in the order a class takes them: [key, the step, done, where it is taken] */
    const steps = [
      ['login', 'Registered as a student', true, null],
      ['trn', 'GST application started (TRN)', regs.length > 0, { tab: 'gstreg' }],
      ['arn', 'Application submitted (ARN)', regs.some(r => r.status !== 'draft'), { tab: 'gstreg' }],
      ['gstin', 'GSTIN approved', ok.length > 0, { tab: 'gstreg' }],
      ['invoice', 'First invoice in the books', invs.length > 0, 'invoice'],
      ['gstr1', 'GSTR-1 or CMP-08 filed', !!(byForm['GSTR-1'] || byForm['CMP-08']), { tab: 'gstret' }],
      ['gstr3b', 'GSTR-3B or GSTR-4 filed', !!(byForm['GSTR-3B'] || byForm['GSTR-4']), { tab: 'gstret' }],
      ['itr', 'Income tax return filed', it.filed > 0, { tab: 'itax' }],
      ['tds', 'TDS / TCS statement filed', tds.filed > 0, { tab: 'tds' }],
      ['pf', 'PF or ESI challan paid', pf.paid > 0, { tab: 'pfesi' }]
    ].map(s => ({ k: s[0], t: s[1], done: !!s[2], to: s[3] }));
    const done = steps.filter(s => s.done).length;
    return { regs, ok, main, filed, byForm, byGstin, last, invoices: invs.length, purchases: purchases.length, it, tds, pf, steps, done, pct: Math.round(done * 100 / steps.length), next: steps.find(s => !s.done) || null };
  }

  const CSS = '.pf-top { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 20px; align-items: center; padding: 20px; border-radius: 22px; background: var(--card); border: 1px solid var(--border); box-shadow: var(--shadow); }' +
    '.pf-ring { --p: 0; position: relative; width: 112px; height: 112px; border-radius: 50%; background: conic-gradient(var(--green) calc(var(--p) * 1%), var(--tint) 0); display: grid; place-items: center; flex: none; }' +
    '.pf-ring::before { content: ""; position: absolute; inset: 11px; border-radius: 50%; background: var(--card); }' +
    '.pf-ring > div { position: relative; text-align: center; line-height: 1.15; } .pf-ring b { display: block; font-size: 25px; font-weight: 800; color: var(--ink); font-variant-numeric: tabular-nums; } .pf-ring span { font-size: 11px; font-weight: 700; color: var(--label); }' +
    '.pf-who { min-width: 0; } .pf-who h3 { margin: 0 0 4px; font-size: 19px; font-weight: 800; letter-spacing: -.3px; color: var(--ink); overflow-wrap: anywhere; }' +
    '.pf-who .ln { font-size: 13px; color: var(--label); line-height: 1.6; } .pf-who .ln b { color: var(--text); }' +
    '.pf-who .pills { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; } .pf-who .btnrow { margin: 12px 0 0; }' +
    '.pf-steps { list-style: none; margin: 14px 0 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(215px, 1fr)); gap: 8px; }' +
    '.pf-step { display: flex; align-items: center; gap: 9px; min-width: 0; padding: 9px 12px; border-radius: 13px; border: 1px solid var(--border); background: var(--card); font: inherit; font-size: 12.5px; font-weight: 600; color: var(--label); text-align: left; }' +
    'button.pf-step { cursor: pointer; } button.pf-step:hover, button.pf-step:focus-visible { border-color: var(--brand); color: var(--text); outline: none; }' +
    '.pf-step i { flex: none; display: grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; border: 2px solid var(--input-border); font-style: normal; font-size: 11px; font-weight: 800; }' +
    '.pf-step.done { color: var(--text); } .pf-step.done i { border-color: var(--green); background: var(--green); color: #fff; }' +
    '.pf-step.next { border-color: var(--brand); color: var(--text); box-shadow: 0 0 0 3px var(--tint); } .pf-step.next i { border-color: var(--brand); color: var(--brand); }' +
    '.pf-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 14px; margin: 14px 0 0; }' +
    '.pf-card { position: relative; overflow: hidden; display: flex; flex-direction: column; gap: 4px; min-width: 0; padding: 16px 16px 14px; border-radius: 20px; border: 1px solid var(--border); background: var(--card); box-shadow: var(--shadow); color: var(--text); font: inherit; text-align: left; cursor: pointer; transition: transform .2s, box-shadow .2s; }' +
    '.pf-card::before { content: ""; position: absolute; left: 0; top: 0; bottom: 0; width: 5px; background: linear-gradient(180deg, var(--a), var(--b)); }' +
    '.pf-card:hover, .pf-card:focus-visible { transform: translateY(-3px); box-shadow: 0 22px 40px -22px var(--a); outline: none; }' +
    '.pf-card .hd { display: flex; align-items: center; gap: 10px; } .pf-card .bdg { display: grid; place-items: center; flex: none; width: 38px; height: 38px; border-radius: 12px; color: #fff; background: linear-gradient(135deg, var(--a), var(--b)); } .pf-card .bdg svg.ic { width: 20px; height: 20px; }' +
    '.pf-card .k { font-size: 11.5px; font-weight: 800; text-transform: uppercase; letter-spacing: .7px; color: var(--label); }' +
    '.pf-card .v { margin-top: 6px; font-size: 21px; line-height: 1.2; font-weight: 800; letter-spacing: -.4px; color: var(--ink); overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }' +
    '.pf-card .v.id { font-size: 17px; letter-spacing: .3px; } .pf-card .s { font-size: 12.5px; line-height: 1.5; color: var(--label); } .pf-card .s b { color: var(--text); }' +
    '.pf-card .ft { margin-top: auto; padding-top: 8px; font-size: 12.5px; font-weight: 700; color: var(--brand); }' +
    '.pf-regs { margin-top: 14px; } .pf-note { margin-top: 10px; }' +
    // (the Student Dashboard of the trainer)
    '.bd-prog .bar { display: block; height: 10px; border-radius: 999px; background: var(--tint); overflow: hidden; } .bd-prog .bar i { display: block; height: 100%; border-radius: 999px; background: #257de0; }' +
    // (its diagrams: one hue for an amount, --v1; a fixed colour a stage of the registration, --v1 to --v6 in this order,
    //  checked for colour-blind readers on both surfaces; the dark ones are chosen for the dark card, not flipped)
    '.bd-viz { --v1: #257de0; --v2: #f47230; --v3: #00b894; --v4: #f2a600; --v5: #ee7fac; --v6: #008a17; --vtrack: #cce3fd; --vline: #e2e8f0; display: grid; grid-template-columns: repeat(auto-fit, minmax(330px, 1fr)); gap: 14px; margin: 14px 0 0; align-items: start; }' +
    ':root[data-theme="dark"] .bd-viz { --v1: #338ced; --v2: #e76624; --v3: #00a888; --v4: #d28e05; --v5: #e24d8b; --v6: #0aac23; --vtrack: #16305c; --vline: #283150; } :root[data-theme="dark"] .bd-prog .bar i { background: #338ced; }' +
    '.bd-fig { margin: 0; min-width: 0; padding: 16px; border-radius: 18px; border: 1px solid var(--border); background: var(--card); } .bd-fig figcaption { margin: 0 0 12px; } .bd-fig figcaption b { display: block; font-size: 14.5px; font-weight: 800; color: var(--ink); } .bd-fig figcaption span { font-size: 12.5px; color: var(--label); }' +
    '.bd-seg { display: flex; gap: 2px; height: 28px; } .bd-seg > span { min-width: 4px; border-radius: 4px; display: flex; align-items: center; padding: 0 8px; font-size: 12.5px; color: #fff; outline-offset: 2px; } .bd-seg > span b { font-weight: 700; } .bd-seg > span:hover, .bd-bar:hover .tr i, .bd-col:hover .plot i { filter: brightness(1.12); }' +
    '.bd-viz .s1 { background: var(--v1); } .bd-viz .s2 { background: var(--v2); } .bd-viz .s3 { background: var(--v3); } .bd-viz .s4 { background: var(--v4); } .bd-viz .s5 { background: var(--v5); } .bd-viz .s6 { background: var(--v6); } .bd-seg > .s4 { color: #0b0b0b; } :root[data-theme="dark"] .bd-seg > .s4 { color: #fff; }' +
    '.bd-leg { display: flex; flex-wrap: wrap; gap: 6px 14px; margin-top: 10px; font-size: 12.5px; color: var(--label); } .bd-leg span { display: inline-flex; align-items: center; gap: 6px; } .bd-leg i { width: 10px; height: 10px; border-radius: 3px; flex: none; }' +
    '.bd-bars { display: grid; gap: 8px; } .bd-bar { display: grid; grid-template-columns: minmax(110px, 46%) minmax(40px, 1fr) auto; gap: 10px; align-items: center; font-size: 12.5px; border-radius: 6px; outline-offset: 2px; } .bd-bar .t { color: var(--text); font-weight: 600; overflow-wrap: anywhere; } .bd-bar .c { color: var(--label); white-space: nowrap; min-width: 26px; text-align: right; font-variant-numeric: tabular-nums; } .bd-bar .c b { color: var(--ink); }' +
    '.bd-bar .tr { display: block; height: 12px; border-left: 1px solid var(--vline); } .bd-bar .tr i { display: block; height: 100%; min-width: 0; border-radius: 0 4px 4px 0; background: var(--v1); } .bd-bars.meter .tr { border-left: 0; border-radius: 999px; background: var(--vtrack); overflow: hidden; } .bd-bars.meter .tr i { border-radius: 999px; }' +
    '.bd-cols { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 6px; } .bd-col { display: flex; flex-direction: column; align-items: center; min-width: 0; border-radius: 6px; outline-offset: 2px; } .bd-col .plot { display: flex; flex-direction: column; justify-content: flex-end; align-items: center; width: 100%; height: 132px; border-bottom: 1px solid var(--vline); } .bd-col .plot b { font-size: 12.5px; color: var(--ink); margin-bottom: 3px; } .bd-col .plot i { display: block; width: 24px; max-width: 70%; border-radius: 4px 4px 0 0; background: var(--v1); } .bd-col .x { margin-top: 6px; font-size: 11.5px; line-height: 1.25; color: var(--label); text-align: center; }' +
    '.bd-tv { margin-top: 12px; font-size: 12.5px; } .bd-tv summary { cursor: pointer; color: var(--label); font-weight: 600; width: max-content; } .bd-tv table { width: 100%; margin-top: 8px; border-collapse: collapse; } .bd-tv th, .bd-tv td { padding: 5px 6px; border-bottom: 1px solid var(--vline); text-align: left; color: var(--text); } .bd-tv th { color: var(--label); font-weight: 700; } .bd-tv .num { text-align: right; font-variant-numeric: tabular-nums; }' +
    '.bd-filters { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 10px 12px; margin: 4px 0 14px; padding: 12px; border-radius: 14px; border: 1px solid var(--border); background: var(--card); } .bd-filters .inp { flex: 1 1 220px; max-width: 320px; min-width: 0; } .bd-filters label { display: flex; flex-direction: column; gap: 3px; font-size: 11.5px; font-weight: 700; color: var(--label); } .bd-filters select { min-width: 130px; max-width: 220px; } .bd-filters [hidden] { display: none; }' +
    '.bd-pager { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 16px; margin-top: 10px; } .bd-pager label { display: inline-flex; align-items: center; gap: 6px; } .bd-pager select { min-width: 72px; width: auto; } .bd-pager .pg { margin-left: auto; display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }' +
    '.bd-acts { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 10px; margin: 0 0 14px; } .bd-acth { grid-column: 1 / -1; font-size: 14.5px; font-weight: 800; color: var(--ink); } .bd-act { display: flex; align-items: center; gap: 12px; min-width: 0; padding: 12px 14px; border-radius: 16px; border: 1px solid var(--border); background: var(--card); box-shadow: var(--shadow); } .bd-act .n { flex: none; min-width: 40px; height: 40px; padding: 0 8px; display: grid; place-items: center; border-radius: 12px; background: var(--tint); color: var(--ink); font-size: 18px; font-weight: 800; } .bd-act .tx { flex: 1; min-width: 0; display: flex; flex-direction: column; font-size: 12.5px; color: var(--label); } .bd-act .tx b { font-size: 13.5px; color: var(--text); } .bd-act.none { grid-column: 1 / -1; box-shadow: none; }' +
    /* The calm look of the dashboards of a trainer (.bd-calm: My students, My dashboard, the Student Dashboard): cards on a soft
       shadow with no border and no colour of their own, figures in a thin weight, diagrams in greys (the status pills of the list of students keep their colours). One colour
       besides, an orange, and only on what has just changed since this login last looked (.fresh, Board.fresh): it glows. */
    '.bd-calm { --bd-soft: 0 1px 2px rgba(15,23,42,.04), 0 14px 34px -20px rgba(15,23,42,.22); --bd-o: #f97316; --bd-ot: #c2410c; } :root[data-theme="dark"] .bd-calm { --bd-soft: 0 1px 2px rgba(0,0,0,.35), 0 14px 34px -20px rgba(0,0,0,.7); --bd-ot: #fb923c; }' +
    '.bd-calm .stat, .bd-calm .bd-act, .bd-calm .bd-fig, .bd-calm .bd-filters { background: var(--card); border: 0; box-shadow: var(--bd-soft); backdrop-filter: none; } .bd-calm .stat::after { display: none; } .bd-calm .stat:hover { transform: translateY(-2px); box-shadow: 0 1px 2px rgba(15,23,42,.05), 0 20px 40px -22px rgba(15,23,42,.3); }' +
    '.bd-calm .stat .ic-badge { background: var(--tint); color: var(--label); box-shadow: none; } .bd-calm .stat .k { font-weight: 600; letter-spacing: .6px; } .bd-calm .stat .v { font-weight: 200; font-size: clamp(28px, 3vw, 38px); letter-spacing: -1px; line-height: 1.1; }' +
    '.bd-calm .bd-act.none { box-shadow: none; } .bd-calm .bd-act .n { background: none; min-width: 44px; height: auto; padding: 0; font-weight: 200; font-size: 34px; line-height: 1; letter-spacing: -1px; font-variant-numeric: tabular-nums; } .bd-calm .bd-act .btn.green { background: var(--tint); color: var(--ink); box-shadow: none; } .bd-calm .bd-acth, .bd-calm .bd-fig figcaption b { font-weight: 600; }' +
    '.bd-calm .bd-viz { --v1: #64748b; --v2: #94a3b8; --v3: #475569; --v4: #cbd5e1; --v5: #334155; --v6: #1e293b; --vtrack: #e2e8f0; } :root[data-theme="dark"] .bd-calm .bd-viz { --v1: #94a3b8; --v2: #64748b; --v3: #cbd5e1; --v4: #475569; --v5: #e2e8f0; --v6: #f1f5f9; --vtrack: #1e293b; } :root[data-theme="dark"] .bd-calm .bd-seg > .s3, :root[data-theme="dark"] .bd-calm .bd-seg > .s5, :root[data-theme="dark"] .bd-calm .bd-seg > .s6 { color: #0b0b0b; }' +
    '.bd-calm .bd-prog .bar i, :root[data-theme="dark"] .bd-calm .bd-prog .bar i { background: #64748b; } .bd-calm .bd-col .plot b, .bd-calm .bd-bar .c b, .bd-calm .bd-prog b { font-weight: 500; }' +
    '.bd-calm .trn-h { color: var(--ink); font-weight: 600; }' +
    '.bd-calm .fresh { box-shadow: 0 0 0 1px rgba(249,115,22,.4), 0 0 26px -2px rgba(249,115,22,.5); animation: bdGlow 2.6s ease-in-out 3; } .bd-calm .fresh .v, .bd-calm .fresh .n { color: var(--bd-ot); } .bd-calm .fresh .ic-badge { background: rgba(249,115,22,.14); color: var(--bd-ot); }' +
    '@keyframes bdGlow { 0%, 100% { box-shadow: 0 0 0 1px rgba(249,115,22,.4), 0 0 26px -2px rgba(249,115,22,.5); } 50% { box-shadow: 0 0 0 1px rgba(249,115,22,.75), 0 0 44px 4px rgba(249,115,22,.6); } } @media (prefers-reduced-motion: reduce) { .bd-calm .fresh { animation: none; } }' +
    '.bd-prog { display: flex; align-items: center; gap: 8px; min-width: 130px; } .bd-prog .bar { flex: 1; height: 8px; } .bd-prog b { font-variant-numeric: tabular-nums; color: var(--ink); }' +
    '@media (max-width: 640px) { .bd-viz { grid-template-columns: 1fr; } .bd-filters label, .bd-filters select { flex: 1 1 140px; max-width: none; } .bd-bar { grid-template-columns: 1fr auto; } .bd-bar .t { grid-column: 1 / -1; } }' +
    '@media (max-width: 640px) { .pf-top { grid-template-columns: 1fr; justify-items: start; padding: 16px; gap: 12px; } .pf-ring { width: 92px; height: 92px; } .pf-ring b { font-size: 21px; } .pf-steps { grid-template-columns: 1fr; } .pf-cards { grid-template-columns: 1fr; gap: 10px; } }' +
    '@media (prefers-reduced-motion: reduce) { .pf-card { transition: none; } }';
  function style() { if (document.getElementById('pf-style')) return; const st = document.createElement('style'); st.id = 'pf-style'; st.textContent = CSS; document.head.appendChild(st); }

  const pill = (cls, t) => '<span class="pill' + (cls ? ' ' + cls : '') + '">' + esc(t) + '</span>';
  // A card of the portfolio: opens a Training screen (data-pfto is its tab) or a screen of the books (data-pfgo)
  const cardOf = (id, ic, a, b, k, v, s, to, ft, vid) => '<button type="button" class="pf-card" id="' + id + '" style="--a:' + a + ';--b:' + b + '" ' + (typeof to === 'string' ? 'data-pfgo="' + to + '"' : 'data-pfto="' + to.tab + '"') + '>' +
    '<span class="hd"><span class="bdg">' + icon(ic) + '</span><span class="k">' + esc(k) + '</span></span><span class="v' + (vid ? ' id' : '') + '">' + v + '</span><span class="s">' + s + '</span><span class="ft">' + esc(ft) + ' ›</span></button>';

  const Folio = {
    figures, stage,
    // My portfolio on the Dashboard of a student is turned off since 29 Dec 2026 (js/app.js asks this). Nothing was
    // deleted: true brings it back.
    onDash: false,
    html() {
      if (!K.isStudent() || !U.isIndia()) return '';
      style();
      const f = figures(), u = App.user || {}, c = Store.company(), m = f.main, st = m ? stage(m) : null, bz = m ? K.bizOf(m) : {};
      const forms = Object.keys(FORMS).map(x => FORMS[x]).filter(x => f.byForm[x]).map(x => x + ': <b>' + f.byForm[x] + '</b>').join(' · ');
      const top = '<div class="pf-top" id="pfTop"><div class="pf-ring" id="pfRing" style="--p:' + f.pct + '" role="img" aria-label="' + f.done + ' of ' + f.steps.length + ' steps done"><div><b>' + f.pct + '%</b><span>' + f.done + ' of ' + f.steps.length + ' steps</span></div></div>' +
        '<div class="pf-who"><h3>' + esc(String(u.name || '').trim() || App.identity()) + '</h3>' +
        '<div class="ln">' + pill('ok', 'Registered') + ' Student login' + (u.by ? ' of <b>' + esc(u.by) + '</b>' : '') + (num(u.createdAt) ? ' · since <b>' + esc(day(num(u.createdAt))) + '</b>' : '') + '</div>' +
        '<div class="ln">Practice company: <b>' + esc(c.name || 'Practice books') + '</b> · ' + (c.gstin && Training.mineNow() ? (c.gstType === 'Composition' ? 'Composition' : 'With GST') + ', GSTIN <b>' + esc(c.gstin) + '</b>' : 'Without GST') + '</div>' +
        '<div class="pills" id="pfCourses"></div>' +
        '<div class="btnrow">' + (f.next ? '<button class="btn green sm" id="pfNext" ' + (typeof f.next.to === 'string' ? 'data-pfgo="' + f.next.to + '"' : 'data-pfto="' + f.next.to.tab + '"') + '>Next step: ' + esc(f.next.t) + '</button>' : pill('ok', 'Every step of the practice is done')) + '</div></div></div>';
      const steps = '<ol class="pf-steps" id="pfSteps">' + f.steps.map((s, i) => { const cls = 'pf-step' + (s.done ? ' done' : s === f.next ? ' next' : ''), inner = '<i>' + (s.done ? '✓' : i + 1) + '</i><span>' + esc(s.t) + '</span>';
        return '<li>' + (s.to ? '<button type="button" class="' + cls + '" data-step="' + s.k + '" ' + (typeof s.to === 'string' ? 'data-pfgo="' + s.to + '"' : 'data-pfto="' + s.to.tab + '"') + '>' + inner + '</button>' : '<div class="' + cls + '" data-step="' + s.k + '">' + inner + '</div>') + '</li>'; }).join('') + '</ol>';
      const cards = '<div class="pf-cards" id="pfCards">' +
        cardOf('pfReg', 'file', '#1E40AF', '#60A5FA', 'GST Registration', m ? (m.gstin ? esc(m.gstin) : esc(st[0])) : 'Not applied yet',
          m ? pill(st[1], st[0]) + ' ' + esc(bz.trade || m.a.legal || '') + '<br>' + (m.gstin ? (bz.composition ? 'Composition scheme' : 'Regular taxpayer') + (m.approvedAt ? ' · approved ' + esc(day(num(m.approvedAt))) : '') : m.arn ? 'ARN <b>' + esc(m.arn) + '</b>' + (u.by ? ' · with ' + esc(u.by) + ' for approval' : '') : 'TRN <b>' + esc(m.trn || '') + '</b> · ' + Object.keys(m.done || {}).filter(x => m.done[x]).length + ' of ' + PARTS_B + ' tabs of Part B saved') +
            (m.remark ? '<br>Remark: ' + esc(m.remark) : '') + '<br>' + n1(f.regs.length, 'application') + ', ' + n1(f.ok.length, 'GSTIN')
            : 'Apply in Form GST REG-01: Part A gives the TRN, Part B the ARN, and the approval a dummy GSTIN.', { tab: 'gstreg' }, m ? 'Open GST Registration' : 'Apply for registration', !!(m && m.gstin)) +
        cardOf('pfRet', 'chart', '#0F766E', '#14B8A6', 'GST Returns', n1(f.filed, 'return') + ' filed',
          f.filed ? forms + (f.last ? '<br>Last filed on ' + esc(day(f.last)) : '') : f.ok.length ? 'Nothing filed yet: choose the period, then GSTR-1 and GSTR-3B.' : 'Returns are filed under a GSTIN: the registration comes first.', { tab: 'gstret' }, 'Open GST Returns') +
        cardOf('pfBooks', 'receipt', '#4F46E5', '#818CF8', 'Books', n1(f.invoices, 'invoice'),
          n1(f.purchases, 'purchase') + ' entered<br>' + (f.invoices || f.purchases ? 'GSTR-1 and GSTR-3B can be filled from them.' : 'Make practice invoices and purchases dated in the month whose returns you will file.'), f.invoices ? 'sales' : 'invoice', f.invoices ? 'Open Sales' : 'New Invoice') +
        cardOf('pfIt', 'rupee', '#B45309', '#F59E0B', 'Income Tax', n1(f.it.filed, 'return') + ' filed',
          n1(f.it.users, 'PAN') + ' registered · ' + n1(f.it.challans, 'challan') + (f.it.drafts ? '<br>' + n1(f.it.drafts, 'return') + ' in draft' : '') + (f.it.fds ? '<br>FAST-DS 2026: ' + n1(f.it.fds, 'declaration') : ''), { tab: 'itax' }, 'Open Income Tax') +
        cardOf('pfTds', 'wallet', '#BE123C', '#F43F5E', 'TDS / TCS', n1(f.tds.filed, 'statement') + ' filed',
          n1(f.tds.tans, 'TAN') + ' · ' + n1(f.tds.challans, 'challan') + (f.tds.drafts ? '<br>' + n1(f.tds.drafts, 'statement') + ' in draft' : ''), { tab: 'tds' }, 'Open TDS / TCS') +
        cardOf('pfPf', 'users', '#4D7C0F', '#84CC16', 'PF / ESI', n1(f.pf.paid, 'challan') + ' paid',
          n1(f.pf.ests, 'establishment') + ' · ' + n1(f.pf.members, 'employee') + (f.pf.open ? '<br>' + n1(f.pf.open, 'return') + ' not paid yet' : ''), { tab: 'pfesi' }, 'Open PF / ESI') + '</div>';
      // Every application of the company, when there is more than the one the card speaks of
      const regs = f.regs.length > 1 ? '<div class="pf-regs">' + K.table(['Legal Name', 'State', 'TRN', 'ARN', 'Status', 'GSTIN', '#Returns filed'], f.regs.map(r => { const s = stage(r);
        return '<tr><td class="left"><b>' + esc(r.a.legal || '') + '</b></td><td>' + esc(U.stateName(r.a.state)) + '</td><td>' + esc(r.trn || '-') + '</td><td>' + esc(r.arn || '-') + '</td><td>' + pill(s[1], s[0]) + '</td><td>' + (r.gstin ? '<b>' + esc(r.gstin) + '</b>' : '-') + '</td><td class="num">' + (r.gstin ? f.byGstin[r.gstin] || 0 : '-') + '</td></tr>'; }), 'pfRegs') + '</div>' : '';
      return '<div class="pf" id="pfFolio">' + top + steps + cards + regs +
        '<div class="hint pf-note">The portfolio counts the practice of the company that is open' + (Training.Cos ? '; each company under My Companies has its own' : '') + '. Everything in it is training only: the numbers are dummy numbers and nothing is filed anywhere.</div></div>';
    },
    wire(root) {
      const box = $('#pfFolio', root); if (!box) return;
      $$('[data-pfto]', box).forEach(b => b.onclick = () => K.go({ tab: b.dataset.pfto }));
      $$('[data-pfgo]', box).forEach(b => b.onclick = () => App.go(b.dataset.pfgo));
      this.courses(box);
      // (its entrance, bizdash.js DashFx: the ring fills, the steps and the cards come up one after another, a card leans to the pointer)
      if (global.DashFx && DashFx.play(box, { parts: '.pf-top, .pf-steps li, .pf-card, .pf-regs, .pf-note' })) { const ring = $('#pfRing', box), b = ring && $('b', ring), p = ring ? num(ring.style.getPropertyValue('--p')) : 0; DashFx.ring(ring, p); if (b) DashFx.count(b, p, (v) => Math.round(v) + '%'); DashFx.more(box, { tilt: '.pf-card', sheen: '#pfNext' }); }
    },
    // The courses of the login (server/supabase/referrals.sql, student_courses_mine), each with where its request stands
    courses(box) {
      const at = $('#pfCourses', box); if (!at || !Training.Students.available()) return;
      const PILL = { approved: ['ok', 'approved'], waiting: ['warn', 'waiting for approval'], declined: ['bad', 'declined'] };
      Promise.resolve().then(() => Companies.rpc('student_courses_mine')).then(l => {
        if (!at.isConnected || !Array.isArray(l) || !l.length) return;
        at.innerHTML = l.map(c => { const p = PILL[c.status] || PILL.waiting; return pill(p[0], 'Course: ' + (c.label || c.code) + ' · ' + p[1]); }).join('');
      }).catch(() => { /* a server without the courses: nothing is shown */ });
    }
  };
  Training.Folio = Folio;

  /* ============================================================ the trainer: the practice of every student
     Training > Student Dashboard (tab 'board'), and My students on the home dashboard of the owner and the admins of a
     company that trains. The books of a student are not the trainer's to read, so the server counts them
     (server/supabase/student_portfolio.sql, student_portfolios) and hands out the counts: the same ten steps as My
     portfolio. Whose students: the owner and every admin of the training company see the whole class, each trainer's
     students; the Master Admin every student of every institute. Managing a student (the log, the approvals, the
     licences) stays with the trainer and those above (Student Logins): a row the login does not manage has no Logs.
     A server that does not have the function yet answers with the applications alone (training_apps): the
     registration is then shown, and the screen says what is missing. */
  const STEP_T = { login: 'Registered', trn: 'GST application started (TRN)', arn: 'Application submitted (ARN)', gstin: 'GSTIN approved', invoice: 'First invoice', gstr1: 'GSTR-1 or CMP-08 filed', gstr3b: 'GSTR-3B or GSTR-4 filed', itr: 'Income tax return filed', tds: 'TDS / TCS statement filed', pf: 'PF or ESI challan paid' };
  const STEP_K = Object.keys(STEP_T), FIRST = STEP_K.slice(0, 4);   // FIRST: what the applications alone tell
  const when = (v) => { const t = v ? new Date(v) : null; return t && !isNaN(t) ? K.fmtD(t) : ''; };
  const Board = {
    STEP_K,
    // The figures of one student: p = what the server counted (null on a server without it), apps = the applications of the student
    of(s, p, apps, waits) {
      const full = !!p, a = apps || [];
      p = Object.assign({ wait: !!(waits && waits.has(s.id)), regs: 0, apps: a.length, pending: a.filter(x => x.status === 'submitted').length, gstins: a.filter(x => x.status === 'approved').length,
        gstin: (a.find(x => x.status === 'approved') || {}).gstin || '', inv: 0, pur: 0, g1: 0, g3: 0, cmp: 0, g4: 0, ann: 0, itr: 0, tdr: 0, pf: 0, last: null, seen: null }, p || {});
      const n = (k) => num(p[k]), done = { login: !p.wait, trn: n('regs') > 0 || n('apps') > 0, arn: n('apps') > 0, gstin: n('gstins') > 0, invoice: n('inv') > 0, gstr1: n('g1') + n('cmp') > 0, gstr3b: n('g3') + n('g4') > 0, itr: n('itr') > 0, tds: n('tdr') > 0, pf: n('pf') > 0 };
      const keys = full ? STEP_K : FIRST, cnt = keys.filter(k => done[k]).length;
      return { s, p, full, done, n: cnt, of: keys.length, pct: Math.round(cnt * 100 / keys.length), next: keys.find(k => !done[k]) || '', returns: n('g1') + n('g3') + n('cmp') + n('g4') + n('ann'),
        reg: p.wait ? ['Waiting for approval', 'warn'] : n('gstins') ? ['GSTIN', 'ok'] : n('pending') ? ['ARN: waiting to be decided', 'warn'] : n('apps') ? ['Sent back', 'bad'] : n('regs') ? ['Draft (TRN)', ''] : ['Not applied', ''] };
    },
    /* The class as the server knows it: { rows (the furthest first), full, lic, tot, keys, team, cos, until(s) }.
       The students the login manages come from the list of Student Logins; those it only sees on the dashboard (the
       other trainers' of the company for an admin, every institute's for the Master Admin) from the counts themselves. */
    load() {
      const S = Training.Students;
      return Promise.all([S.call({ action: 'list' }).catch(e => { if (e && e.status === 401) throw e; return { students: [], failed: e }; }), Companies.rpc('student_portfolios').catch(() => null), Companies.rpc('student_licences').catch(() => null), Training.Apps.mine().catch(() => []), Companies.rpc('student_waiting').catch(() => null), Companies.rpc('student_locks').catch(() => null)]).then(([r, folios, lic, apps, wait, locks]) => {
        const full = !!folios && typeof folios === 'object' && !folios.error, waitList = Array.isArray(wait) ? wait : [], waits = new Set(waitList.filter(w => !w.course).map(w => w.id));
        if (!full && r.failed) throw r.failed;
        const list = (r.students || []).map(s => Object.assign({ can: true }, s)), known = new Set(list.map(s => s.id));
        if (full) Object.keys(folios).forEach(id => { const f = folios[id] || {}; if (!known.has(id) && f.sl) list.push({ id, login: f.sl, name: f.sn || '', created_at: f.at, mine: false, by: f.by || '', can: !!f.can }); });
        if (full) list.forEach(s => { const f = folios[s.id]; if (f) { s.co = f.co || ''; if (!s.by && f.by) s.by = f.by; if (!s.ref && f.ref) s.ref = f.ref; s.rl = f.rl || ''; } });
        const byStu = {}; (Array.isArray(apps) ? apps : []).forEach(a => { (byStu[a.student_id] = byStu[a.student_id] || []).push(a); });
        const rows = list.map(s => Board.of(s, full ? folios[s.id] || {} : null, byStu[s.id], waits)).sort((a, b) => b.pct - a.pct || String(a.s.name || a.s.login).localeCompare(String(b.s.name || b.s.login)));
        const until = (s) => num(lic && lic.until && lic.until[s.id]) || num(full && folios[s.id] && folios[s.id].until), cos = new Set(list.map(s => s.co).filter(Boolean));
        return { rows, list, full, lic: lic || (full ? {} : null), until, tot: rows.length, keys: full ? STEP_K : FIRST, team: list.some(s => s.mine === false), cos: cos.size > 1, waiting: rows.filter(x => x.p.wait).length,
          waitList, locked: (locks && Array.isArray(locks.locked) ? locks.locked : []) };
      });
    },
    // The figures of the class, a card each
    stats(c) {
      const sum = (f) => c.rows.reduce((t, x) => t + f(x), 0), pending = sum(x => x.s.can ? num(x.p.pending) : 0), withG = c.rows.filter(x => x.done.gstin).length, avg = Math.round(sum(x => x.pct) / c.tot);
      const stat = (id, ic, a, b, k, v, s, to) => '<div class="stat' + (to ? ' tap' : '') + '" id="' + id + '" style="--a:' + a + ';--b:' + b + '"' + (to ? ' data-bdto="' + to + '" role="button" tabindex="0"' : '') + '><div class="ic-badge">' + icon(ic) + '</div><div class="meta"><div class="k">' + esc(k) + '</div><div class="v">' + v + '</div><div class="s">' + esc(s) + '</div></div></div>';
      return '<div class="stats" id="bdStats">' +
        stat('bdN', 'users', '#4F46E5', '#818CF8', 'Students', c.tot, (c.waiting ? c.waiting + ' waiting for approval' : 'All registered') + (c.lic ? ' · ' + c.rows.filter(x => c.until(x.s) > Date.now()).length + ' with a running licence' : ''), 'students') +
        stat('bdPend', 'file', '#B45309', '#F59E0B', 'GST applications waiting', pending, pending ? 'Tap to approve or send back' : 'Nothing waits for you', 'gstreg') +
        stat('bdGst', 'receipt', '#059669', '#34D399', 'Students with a GSTIN', withG + ' of ' + c.tot, Math.round(withG * 100 / c.tot) + '% of the class is registered for GST') +
        (c.full ? stat('bdRet', 'chart', '#0F766E', '#14B8A6', 'Returns filed', sum(x => x.returns), 'GSTR-1: ' + sum(x => num(x.p.g1)) + ' · GSTR-3B: ' + sum(x => num(x.p.g3)) + ' · CMP-08: ' + sum(x => num(x.p.cmp)) + ' · GSTR-4: ' + sum(x => num(x.p.g4))) : '') +
        stat('bdAvg', 'star', '#7C3AED', '#C084FC', 'Average progress', avg + '%', 'Of the ' + c.keys.length + ' steps of the practice' + (c.full ? '' : ' that are known')) + '</div>';
    },
    wireStats(root) { $$('[data-bdto]', root).forEach(b => b.onclick = () => K.go({ tab: b.dataset.bdto })); },
    /* What the server says of this login (student_portfolio.sql, student_board_me): whole = it has the Student Dashboard
       (the owner; an admin, unless the company names who has it), lead = the company names it, so its home screen opens
       with a dashboard of its own. Kept with the account, asked once a session; a server that does not know the
       question leaves every trainer the Student Dashboard, as before. */
    // (since 2 Jan 2027 every admin of a company that trains has a dashboard of their own on the home screen, named or not)
    me() { const u = App.user, m = u ? Store.peek(u.id, 'board_me', null) : null; this.ask(); let adm = false; try { adm = Companies.role() === 'admin' && Companies.trains(); } catch (e) { adm = false; } return m && typeof m === 'object' ? { whole: m.whole !== false, lead: m.lead === true || adm } : { whole: true, lead: adm }; },
    /* What has just changed glows (.fresh, the one orange of .bd-calm): the figures of the home dashboard are kept with
       the account as this login last saw them, and a card whose figure is another now is marked. Nothing glows the
       first time. While the dashboard is open it asks again every minute, so what happens meanwhile shows by itself. */
    fresh(box) {
      const u = App.user; if (!u) return 0;
      const key = 'bd_seen:' + (Store.cid || '') + (box.closest('.lead') ? ':mine' : ''), was = Store.peek(u.id, key, null), now = {}; let n = 0;
      $$('.stat[id], .bd-act[data-act]', box).forEach(el => { const k = el.id || 'act:' + el.dataset.act, v = (($('.v', el) || $('.n', el) || {}).textContent || '').trim(); now[k] = v; if (was && typeof was === 'object' && (was[k] === undefined ? !el.id : was[k] !== v)) { el.classList.add('fresh'); n++; } });
      Store.poke(u.id, key, now); return n;
    },
    sigOf: (c) => JSON.stringify(c.rows.map(x => [x.s.id, x.p])) + '|' + c.waitList.length + '|' + c.locked.length,
    watch(box, draw) {
      clearInterval(this.timer);
      this.timer = setInterval(() => {
        if (!box.isConnected) { clearInterval(this.timer); this.timer = null; return; }
        // (not while a filter narrows the figures, nor while the page is out of sight)
        if (document.hidden || this.busy || $$('#bdFilters select, #bdFind', box).some(f => f.value)) return;
        this.busy = true;
        this.load().then(c => { if (!box.isConnected) return; const sig = this.sigOf(c); if (sig === this.sig) return; this.sig = sig; this.kept = { key: (App.user ? App.user.id : '') + '|' + (Store.cid || ''), at: Date.now(), c }; draw(c, true); }, () => { /* asked again in a minute */ }).then(() => { this.busy = false; });
      }, this.EVERY);
    },
    EVERY: 60000,
    ask() {
      const u = App.user; if (!u || this.asked === u.id || K.isStudent()) return; this.asked = u.id;
      try { if (!Training.Students.available()) return; } catch (e) { return; }
      Companies.rpc('student_board_me').then(m => { if (App.user !== u || !m || typeof m !== 'object' || m.error) return; const was = JSON.stringify(Store.peek(u.id, 'board_me', null)); Store.poke(u.id, 'board_me', { whole: m.whole !== false, lead: m.lead === true });
        if (was !== JSON.stringify(Store.peek(u.id, 'board_me', null))) { this.kept = null; App.refreshNav(); if (App.current && (App.current.route === 'dashboard' || App.current.route === 'training')) App.refresh(); } }).catch(() => { /* a server without it */ });
    },
    // Whether the home dashboard of this login has My students: the owner and the admins of the company that trains
    onHome() { try { return !K.isStudent() && U.isIndia() && ['owner', 'admin'].includes(Companies.role()) && Companies.trains() && Companies.mayOpen('training') && Training.Students.available(); } catch (e) { return false; } },
    homeHtml() { if (!this.onHome()) return ''; const m = this.me();
      return '<div id="bdHome" class="bd-calm' + (m.lead ? ' lead' : '') + '" hidden><div class="section-title">' + (m.lead ? 'My dashboard' : 'My students') + (m.whole ? '<span class="tilehint"><button class="link small" id="bdHomeAll">' + (m.lead ? 'Student Dashboard of the institute' : 'Student Dashboard') + ' ›</button></span>' : '') + '</div><div id="bdHomeBody"></div></div>'; },
    // (asked of the server once a minute at most: the home dashboard is opened again and again)
    home(root) {
      const box = $('#bdHome', root); if (!box) return;
      style();
      const lead = box.classList.contains('lead'), key = (App.user ? App.user.id : '') + '|' + (Store.cid || ''), hit = this.kept && this.kept.key === key && Date.now() - this.kept.at < 60000 ? this.kept.c : null;
      const draw = (c, again) => { if (!box.isConnected || (!c.tot && !lead)) return; if (lead) this.lead($('#bdHomeBody', box), c, again); else { $('#bdHomeBody', box).innerHTML = this.stats(c); this.wireStats(box); this.fresh(box); } box.hidden = false;
        if (!again) { this.sig = this.sigOf(c); this.watch(box, draw); }
        if (!lead && global.DashFx && !again) { DashFx.play($('#bdHomeBody', box), { parts: '.stat', count: '.stat .v' }); DashFx.more($('#bdHomeBody', box), { lean: '.stat' }); } if ($('#bdHomeAll', box)) $('#bdHomeAll', box).onclick = () => K.go({ tab: 'board' }); };
      if (hit) { draw(hit); return; }
      this.load().then(c => { this.kept = { key, at: Date.now(), c }; draw(c); }, () => { /* no connection: the home dashboard goes without it */ });
    },
    /* The dashboard of an admin the company names (Board.me().lead), on the home screen: what waits for that login, then
       its own students alone - the figures, the diagrams, the referral codes and the list, under the same filters. */
    waitingFor(c, mine) {
      const ids = new Set(mine.map(x => x.s.id)), now = Date.now(), own = (w) => w.mine !== false;
      const off = mine.filter(x => !x.p.wait && c.until(x.s) <= now).length;
      return [
        ['reg', c.waitList.filter(w => !w.course && own(w)).length, 'registration', 'to approve or decline', 'Students who registered with one of your referral codes', 'students', 'Approve'],
        ['course', c.waitList.filter(w => w.course && own(w)).length, 'course request', 'to approve or decline', 'Students of yours who ask to join another course', 'students', 'Approve'],
        ['gst', mine.reduce((t, x) => t + num(x.p.pending), 0), 'GST application', 'to approve or send back', 'Practice GST registrations submitted with an ARN', 'gstreg', 'Decide'],
        ['lock', c.locked.filter(l => ids.has(l.id)).length, 'locked login', 'to unlock', 'Students who switched devices too often', 'students', 'Unlock'],
        ['off', off, 'student', 'without a running licence', 'Their logins do not open the books', 'students', 'Add licence']
      ].map(a => ({ k: a[0], n: a[1], t: (a[1] === 1 ? a[2] : a[2] + 's') + ' ' + a[3], s: a[4], to: a[5], go: a[6] }));
    },
    /* What the Student Dashboard tile of the Android app opens (PortalActivity, "mydash"; route training, tab mydash): My
       dashboard of an admin the company names, the Student Dashboard of anybody else who has it, else My students. */
    mine() {
      const m = this.me();
      if (!this.onHome()) return Training.home();
      if (!m.lead && m.whole) return this.open();
      const root = K.frame('Training: ' + (m.lead ? 'My dashboard' : 'My students'), 'mydash', this.homeHtml());
      this.home(root);
    },
    lead(body, c, again) {
      const mine = c.rows.filter(x => x.s.mine !== false), v = Object.assign({}, c, { rows: mine, list: c.list.filter(s => s.mine !== false), tot: mine.length, team: false, cos: false, waiting: mine.filter(x => x.p.wait).length });
      const acts = this.waitingFor(c, mine).filter(a => a.n);
      body.innerHTML = '<div class="bd-acts" id="bdActs"><div class="bd-acth">Waiting for you</div>' + (acts.length ? acts.map(a => '<div class="bd-act" data-act="' + a.k + '"><b class="n">' + a.n + '</b><span class="tx"><b>' + esc(a.t.charAt(0).toUpperCase() + a.t.slice(1)) + '</b><span>' + esc(a.s) + '</span></span><button class="btn sm green" data-bdto="' + a.to + '">' + esc(a.go) + '</button></div>').join('')
        : '<div class="bd-act none" id="bdActNone"><span class="tx"><b>Nothing is waiting for you</b><span>No registration, application, locked login or licence needs you right now.</span></span></div>') + '</div><div id="bdMine"></div>';
      this.wireStats(body);
      if (!mine.length) { $('#bdMine', body).innerHTML = '<div class="empty">You have no student yet. Make the logins, or a referral code, under Student Logins.</div>'; this.fresh(body); if (!again) this.enter(body); return; }
      this.render($('#bdMine', body), v, { codes: true });
      this.fresh(body);
      // (a look taken again a minute later does not play the entrance once more: only what changed glows)
      if (!again) this.enter(body);
    },
    // The entrance of that dashboard (bizdash.js, DashFx): its parts come up one after another, its bars grow, its figures count up
    enter(body) { if (!global.DashFx) return; DashFx.play(body, { parts: '.bd-acth, .bd-act, .bd-filters, .stat, .bd-fig, #bdCodes, #bdListH, #bdTable, .bd-pager', x: '.bd-bar .tr i, .bd-prog .bar i, .bd-seg', y: '.bd-col .plot i', count: '.stat .v, .bd-act .n' }); this.hover(body, true); },
    // ... and what it does under the mouse: the cards lean towards the pointer, the counts that wait beat, the buttons have their sheen
    hover(body, first) { if (global.DashFx) DashFx.more(body, { tilt: '.bd-act, .bd-fig', lean: '.stat', pulse: first ? '.bd-act .n' : '', sheen: first ? '.bd-act .btn' : '' }); },
    // The students by the referral code they registered with (the course of the code), the largest first
    codes(v) {
      const by = new Map(); v.rows.forEach(x => { const k = x.s.ref || '', g = by.get(k) || { code: k, label: x.s.rl || '', l: [] }; g.l.push(x); if (!g.label && x.s.rl) g.label = x.s.rl; by.set(k, g); });
      const l = Array.from(by.values()).sort((a, b) => b.l.length - a.l.length || (a.code ? 0 : 1) - (b.code ? 0 : 1));
      return '<div class="trn-h" style="margin-top:14px">My referral codes and courses</div>' + K.table(['Course', 'Referral code', '#Registered', '#Approved', '#Waiting', '#With a GSTIN', 'Average progress'], l.map(g => { const n = g.l.length, w = g.l.filter(x => x.p.wait).length, avg = Math.round(g.l.reduce((t, x) => t + x.pct, 0) / n);
        return '<tr><td class="left"><b>' + esc(g.code ? g.label || g.code : 'Logins you made yourself') + '</b></td><td>' + esc(g.code || '-') + '</td><td class="num">' + n + '</td><td class="num">' + (n - w) + '</td><td class="num">' + w + '</td><td class="num">' + g.l.filter(x => x.done.gstin).length + '</td><td class="left"><div class="bd-prog"><span class="bar"><i style="width:' + avg + '%"></i></span><b>' + avg + '%</b></div></td></tr>'; }), 'bdCodes');
    },
    /* ---- the diagrams of the Student Dashboard. Each is a figure with its table (the same numbers, read without the
       colours), a mark says what it is on hover and on focus (Tip, data-tip), and text is never in a series colour.
       The colours are those of .bd-viz in the style above: one hue for an amount, a fixed colour a stage of the
       registration (the stage keeps its colour whatever the filters leave of the class). */
    REG: ['Waiting for approval', 'Not applied', 'Draft (TRN)', 'ARN: waiting to be decided', 'Sent back', 'GSTIN'],
    BANDS: [['Not started', x => x.pct === 0], ['1 to 25%', x => x.pct > 0 && x.pct <= 25], ['26 to 50%', x => x.pct > 25 && x.pct <= 50], ['51 to 75%', x => x.pct > 50 && x.pct <= 75], ['76 to 99%', x => x.pct > 75 && x.pct < 100], ['All done', x => x.pct === 100]],
    fig(id, title, sub, inner, heads, rows) {
      return '<figure class="bd-fig" id="' + id + '"><figcaption><b>' + esc(title) + '</b><span>' + esc(sub) + '</span></figcaption>' + inner +
        '<details class="bd-tv"><summary>Table</summary><table><thead><tr>' + heads.map((h, i) => '<th' + (i ? ' class="num"' : '') + '>' + esc(h) + '</th>').join('') + '</tr></thead><tbody>' + rows.map(r => '<tr>' + r.map((v, i) => '<td' + (i ? ' class="num"' : '') + '>' + esc(v) + '</td>').join('') + '</tr>').join('') + '</tbody></table></details></figure>';
    },
    // Rows of a name, a bar and a figure, on one baseline: [name, value, what the tip adds]; of = what a full bar stands for
    bars(list, of, unit) {
      const max = Math.max(1, of || Math.max.apply(null, list.map(r => r[1])));
      return '<div class="bd-bars' + (of ? ' meter' : '') + '">' + list.map(r => '<div class="bd-bar" tabindex="0" data-tip="' + esc(r[0] + ': ' + r[1] + (of ? ' of ' + of : '') + ' ' + unit + (r[2] ? ' · ' + r[2] : '')) + '"><span class="t">' + esc(r[0]) + '</span><span class="tr"><i style="width:' + (r[1] * 100 / max) + '%"></i></span><span class="c"><b>' + r[1] + '</b>' + (of ? ' of ' + of : '') + '</span></div>').join('') + '</div>';
    },
    charts(c) {
      const rows = c.rows, tot = c.tot, pct = (n) => Math.round(n * 100 / tot) + '%', out = [];
      // 1. One whole, the class, split by where the GST registration stands: a segmented bar, its legend, its table
      const reg = this.REG.map((t, i) => [t, rows.filter(x => x.reg[0] === t).length, i + 1]).filter(r => r[1]);
      out.push(this.fig('bdCReg', 'GST registration of the class', n1(tot, 'student') + ', by where the practice registration stands',
        '<div class="bd-seg" role="img" aria-label="' + esc(reg.map(r => r[0] + ' ' + r[1]).join(', ')) + '">' + reg.map(r => '<span class="s' + r[2] + '" style="flex:' + r[1] + ' 1 0" tabindex="0" data-tip="' + esc(r[0] + ': ' + n1(r[1], 'student') + ' · ' + pct(r[1])) + '">' + (r[1] / tot >= 0.09 ? '<b>' + r[1] + '</b>' : '') + '</span>').join('') + '</div>' +
        '<div class="bd-leg">' + reg.map(r => '<span><i class="s' + r[2] + '"></i>' + esc(r[0]) + '</span>').join('') + '</div>', ['GST registration', 'Students', 'Share'], reg.map(r => [r[0], r[1], pct(r[1])])));
      // 2. The steps of the practice: how many of the class took each
      const steps = c.keys.map((k, i) => [(i + 1) + '. ' + STEP_T[k], rows.filter(x => x.done[k]).length, k]);
      out.push(this.fig('bdFun', 'The class, step by step', 'How many students have taken each step of the practice', this.bars(steps.map(r => [r[0], r[1], pct(r[1]) + ' of the class']), tot, 'students'), ['Step', 'Students', 'Of the class'], steps.map(r => [r[0], r[1], pct(r[1])])));
      // 3. How far the students are: a column a band of progress
      const bands = this.BANDS.map(b => [b[0], rows.filter(b[1]).length]), top = Math.max(1, Math.max.apply(null, bands.map(b => b[1])));
      out.push(this.fig('bdCProg', 'Progress of the students', 'Students by how much of the ' + c.keys.length + ' steps they have done',
        '<div class="bd-cols">' + bands.map(b => '<div class="bd-col" tabindex="0" data-tip="' + esc(b[0] + ': ' + n1(b[1], 'student') + ' · ' + pct(b[1])) + '"><span class="plot"><b>' + b[1] + '</b><i style="height:' + (b[1] * 100 / top) + '%"></i></span><span class="x">' + esc(b[0]) + '</span></div>').join('') + '</div>', ['Progress', 'Students', 'Share'], bands.map(b => [b[0], b[1], pct(b[1])])));
      // 4. What the class has filed and paid, the most first
      if (c.full) { const sum = (k) => rows.reduce((t, x) => t + num(x.p[k]), 0), filed = [['GSTR-1', sum('g1')], ['GSTR-3B', sum('g3')], ['CMP-08', sum('cmp')], ['GSTR-4', sum('g4')], ['GSTR-9 / 9C', sum('ann')], ['Income tax returns', sum('itr')], ['TDS / TCS statements', sum('tdr')], ['PF / ESI challans', sum('pf')]].sort((a, b) => b[1] - a[1]);
        out.push(this.fig('bdCFiled', 'Filed by the class', 'Returns and statements filed, challans paid', this.bars(filed.map(r => [r[0], r[1], '']), 0, 'filed'), ['Form', 'Filed'], filed)); }
      // 5. The class by trainer, the largest first; past eight trainers the rest are one bar
      if (c.team) { const by = new Map(); rows.forEach(x => { const k = x.s.mine === false ? x.s.by || 'Another trainer' : 'You', v = by.get(k) || [0, 0]; v[0]++; v[1] += x.pct; by.set(k, v); });
        let tr = Array.from(by, ([k, v]) => [k, v[0], Math.round(v[1] / v[0])]).sort((a, b) => b[1] - a[1]);
        if (tr.length > 8) { const rest = tr.slice(7), n = rest.reduce((t, r) => t + r[1], 0); tr = tr.slice(0, 7).concat([['Other trainers (' + rest.length + ')', n, Math.round(rest.reduce((t, r) => t + r[2] * r[1], 0) / n)]]); }
        out.push(this.fig('bdCTrainer', 'Students by trainer', 'Whose students they are', this.bars(tr.map(r => [r[0], r[1], 'average progress ' + r[2] + '%']), 0, 'students'), ['Trainer', 'Students', 'Average progress'], tr.map(r => [r[0], r[1], r[2] + '%']))); }
      return '<div class="bd-viz" id="bdViz">' + out.join('') + '</div>';
    },
    /* The filters of the Student Dashboard, one row above everything they narrow (the figures, the diagrams and the
       list alike): [key, the label, the choices as [value, words], what a row has]. A filter with one choice is left out. */
    filters(c) {
      const uniq = (l) => Array.from(new Set(l)).sort((a, b) => a.localeCompare(b)), DAY = 86400000, age = (x) => x.p.last ? (Date.now() - Date.parse(x.p.last)) / DAY : Infinity;
      const who = (x) => x.s.mine === false ? x.s.by || 'Another trainer' : 'You', lic = (x) => { const u = c.until(x.s); return u > Date.now() ? 'on' : u > 0 ? 'ended' : 'none'; };
      return [
        c.team ? ['trainer', 'Trainer', uniq(c.rows.map(who)).map(v => [v, v]), who] : null,
        c.cos ? ['co', 'Institute', uniq(c.rows.map(x => x.s.co || '')).filter(Boolean).map(v => [v, v]), x => x.s.co || ''] : null,
        ['reg', 'GST registration', this.REG.filter(t => c.rows.some(x => x.reg[0] === t)).map(t => [t, t]), x => x.reg[0]],
        ['prog', 'Progress', [['0', 'Not started'], ['mid', 'In progress'], ['done', 'All done']], x => x.pct === 0 ? '0' : x.pct === 100 ? 'done' : 'mid'],
        c.lic ? ['lic', 'Licence', [['on', 'Running'], ['ended', 'Ended'], ['none', 'No licence']], lic] : null,
        c.full ? ['act', 'Last activity', [['7', 'In the last 7 days'], ['30', 'In the last 30 days'], ['old', 'Not in the last 30 days'], ['never', 'Nothing saved yet']], x => { const a = age(x); return a === Infinity ? ['never', 'old'] : a <= 7 ? ['7', '30'] : a <= 30 ? ['30'] : ['old']; }] : null
      ].filter(f => f && f[2].length > 1);
    },
    // The pages of the list: which students are shown, how many a page, and the way to the other pages
    pager(page, pages, per, from, n, tot) {
      const nums = []; for (let i = 1; i <= pages; i++) { if (i === 1 || i === pages || Math.abs(i - page) <= 1) nums.push(i); else if (nums[nums.length - 1] !== 0) nums.push(0); }
      const btn = (p, t, off, cur) => '<button class="btn sm' + (cur ? '' : ' outline') + '" data-bdpage="' + p + '"' + (off ? ' disabled' : '') + (cur ? ' aria-current="page"' : '') + '>' + t + '</button>';
      return '<div class="bd-pager" id="bdPager"><span class="small muted" id="bdRange">Showing ' + (from + 1) + ' to ' + (from + n) + ' of ' + n1(tot, 'student') + '</span><label class="small muted">Rows a page ' + UI.select('bdPer', [['10', '10'], ['25', '25'], ['50', '50'], ['100000', 'All']], String(per)) + '</label>' +
        (pages > 1 ? '<span class="pg">' + btn(page - 1, '‹ Previous', page === 1) + nums.map(i => i ? btn(i, i, false, i === page) : '<span class="small muted">…</span>').join('') + btn(page + 1, 'Next ›', page === pages) + '</span>' : '') + '</div>';
    },
    // The filters, and under them the figures, the diagrams and the list of the class c (o.codes: the referral codes too)
    render(body, c, o) {
      o = o || {};
      const full = c.full, keys = c.keys, lic = c.lic, until = c.until, fl = this.filters(c), text = (x) => [x.s.name, x.s.login, x.s.by, x.s.co, x.p.gstin, x.reg[0]].join(' ').toLowerCase();
      body.innerHTML = '<div class="bd-filters" id="bdFilters"><input id="bdFind" class="inp" placeholder="Find a student, a login, a trainer, a GSTIN…" autocomplete="off" aria-label="Find">' +
        fl.map(f => '<label><span>' + esc(f[1]) + '</span>' + UI.select('bdF_' + f[0], f[2], '', { blank: 'All' }) + '</label>').join('') + '<button class="btn sm outline" id="bdClear" hidden>Clear filters</button><span class="small muted" id="bdCount"></span></div><div id="bdOut"></div>' +
        (full ? '<div class="hint" style="margin-top:8px">Counted on the server from what each student saved, in every practice company of the login: a student who has not synced yet shows less. A return counts once it is filed.</div>'
          : '<div class="hint" id="bdPartial" style="margin-top:8px"><b>Only the registration is shown.</b> The invoices and the returns of the students are counted by the server once <code>server/supabase/student_portfolio.sql</code> has been run on it.</div>');
      const out = $('#bdOut', body), find = $('#bdFind', body), cell = (v) => full ? '<td class="num">' + v + '</td>' : '<td class="num muted">-</td>';
      // (the list is shown a page at a time: page, and per = how many students a page; a filter starts at the first page again)
      let page = 1, per = 10;
      const draw = (keep) => {
        if (keep !== true) page = 1;
        const q = find.value.trim().toLowerCase(), on = fl.map(f => [f, $('#bdF_' + f[0], body).value]).filter(p => p[1]);
        const rows = c.rows.filter(x => (!q || text(x).includes(q)) && on.every(p => [].concat(p[0][3](x)).includes(p[1]))), tot = rows.length, v = Object.assign({}, c, { rows, tot, waiting: rows.filter(x => x.p.wait).length });
        $('#bdClear', body).hidden = !q && !on.length; $('#bdCount', body).textContent = tot === c.tot ? n1(tot, 'student') : tot + ' of ' + c.tot + ' students';
        if (!tot) { out.innerHTML = '<div class="empty" id="bdNone">No student matches these filters.</div>'; return; }
        const others = rows.filter(x => x.s.mine === false).length, pages = Math.max(1, Math.ceil(tot / per)); page = Math.min(Math.max(1, page), pages);
        const from = (page - 1) * per, shown = rows.slice(from, from + per);
        out.innerHTML = this.stats(v) + this.charts(v) + (o.codes ? this.codes(v) : '') + '<div class="trn-h" id="bdListH" style="margin-top:14px">' + (o.codes ? 'My students' : 'Students') + '</div>' +
          K.table(['Student'].concat(c.team ? ['Trainer'] : [], lic ? ['Licence'] : [], ['Progress', 'GST registration', '#Invoices', '#GST returns', 'Income tax · TDS · PF', 'Last activity', '']), shown.map((x) => { const s = x.s, p = x.p, u = until(s);
            return '<tr><td class="left"><b>' + esc(s.name || s.login) + '</b><div class="small muted">' + esc(s.login) + (when(s.created_at) ? ' · since ' + esc(when(s.created_at)) : '') + '</div></td>' +
              (c.team ? '<td class="left">' + (s.mine === false ? esc(s.by || 'Another trainer') : '<b>You</b>') + (c.cos && s.co ? '<div class="small muted">' + esc(s.co) + '</div>' : '') + '</td>' : '') +
              (lic ? '<td>' + (u > Date.now() ? pill('ok', 'Till ' + K.fmtD(new Date(u))) : pill('bad', u > 0 ? 'Ended' : 'No licence')) + '</td>' : '') +
              '<td class="left"><div class="bd-prog" title="' + esc(keys.filter(k => x.done[k]).map(k => STEP_T[k]).join(', ') || 'Nothing yet') + '"><span class="bar"><i style="width:' + x.pct + '%"></i></span><b>' + x.pct + '%</b></div><div class="small muted">' + x.n + ' of ' + x.of + (x.next ? ' · next: ' + esc(STEP_T[x.next]) : ' · all done') + '</div></td>' +
              '<td class="left">' + pill(x.reg[1], x.reg[0]) + (p.gstin ? '<div class="small"><b>' + esc(p.gstin) + '</b></div>' : '') + (num(p.gstins) > 1 ? '<div class="small muted">' + p.gstins + ' GSTINs</div>' : '') + '</td>' +
              cell(num(p.inv) + (num(p.pur) ? '<div class="small muted">' + n1(num(p.pur), 'purchase') + '</div>' : '')) + cell(x.returns + (x.returns ? '<div class="small muted">' + [['g1', 'GSTR-1'], ['g3', '3B'], ['cmp', 'CMP-08'], ['g4', 'GSTR-4'], ['ann', '9 / 9C']].filter(f => num(p[f[0]])).map(f => f[1] + ': ' + p[f[0]]).join(' · ') + '</div>' : '')) +
              (full ? '<td title="Income tax returns filed · TDS / TCS statements filed · PF and ESI challans paid">' + num(p.itr) + ' · ' + num(p.tdr) + ' · ' + num(p.pf) + '</td>' : '<td class="muted">-</td>') +
              '<td>' + (full ? esc(when(p.last) || '-') + (p.seen ? '<div class="small muted">Login ' + esc(when(p.seen)) + '</div>' : '') : '<span class="muted">-</span>') + '</td><td class="actions">' + (s.can ? '<button class="btn sm outline" data-bdlog="' + esc(s.id) + '" title="What this student did, event by event">Logs</button>' : '') + '</td></tr>'; }), 'bdTable') + this.pager(page, pages, per, from, shown.length, tot) +
          (c.team ? '<div class="hint" id="bdWhose" style="margin-top:8px">' + (tot - others) + ' of your own students and ' + others + ' of ' + new Set(rows.filter(x => x.s.mine === false).map(x => x.s.by || '-')).size + ' other trainer(s)' + (c.cos ? ', in ' + new Set(rows.map(x => x.s.co).filter(Boolean)).size + ' institutes' : '') + '.</div>' : '');
        this.wireStats(out); this.hover(out);
        $$('[data-bdpage]', out).forEach(b => b.onclick = () => { page = +b.dataset.bdpage; draw(true); const h = $('#bdListH', out); if (h && h.getBoundingClientRect().top < 0) h.scrollIntoView({ block: 'start' }); });
        $('#bdPer', out).onchange = (e) => { per = +e.target.value || 10; draw(); };
        $$('[data-bdlog]', out).forEach(b => b.onclick = () => Training.Students.log(c.list.find(s => s.id === b.dataset.bdlog)));
      };
      find.oninput = draw; fl.forEach(f => { $('#bdF_' + f[0], body).onchange = draw; });
      $('#bdClear', body).onclick = () => { find.value = ''; fl.forEach(f => { $('#bdF_' + f[0], body).value = ''; }); draw(); };
      draw();
    },
    open() {
      if (!this.me().whole) return Training.home();
      style();
      const root = K.frame('Training: Student Dashboard', 'board', K.card('Student Dashboard', '<p style="margin:0 0 8px">Where the practice of every student stands: registered, the practice GST registration (TRN, ARN, GSTIN), the invoices, the returns filed, income tax, TDS / TCS and PF / ESI. Only the counts are shown: the books of a student stay the student\'s own. The logins, the licences and the approvals are under <a href="#" id="bdLogins">Student Logins</a>.</p><div id="bdBody"><div class="hint">Loading the students…</div></div>'));
      const here = () => root.isConnected && App.current && App.current.route === 'training' && ['board', 'mydash'].includes(App.current.params.tab), body = $('#bdBody', root), S = Training.Students;
      body.classList.add('bd-calm');
      $('#bdLogins', root).onclick = (e) => { e.preventDefault(); K.go({ tab: 'students' }); };
      if (!S.available()) { body.innerHTML = '<div class="empty">' + esc(U.withHelp('The students are kept in your BlitzBook account on the server. This browser is not signed in to the server right now.')) + '</div>'; return; }
      this.load().then(c => {
        if (!here()) return;
        this.kept = { key: (App.user ? App.user.id : '') + '|' + (Store.cid || ''), at: Date.now(), c };
        if (!c.tot) { body.innerHTML = '<div class="empty">No student login yet. Make the logins, or a referral code, under Student Logins.</div>'; return; }
        this.render(body, c); this.enter(body);
      }, e => { if (here()) body.innerHTML = '<div class="empty">' + esc(U.withHelp('The students could not be loaded: ' + (e.message || 'no connection') + '.')) + '</div>'; });
    }
  };
  Training.Board = Board;

  /* ============================================================ the owner: till when each admin works in the company
     Training > Admin Validity (tab 'validity'). The owner of the company picks the last day of an admin, or leaves it
     open; past it the admin has no role in the company and is a trainer of it no more (server/supabase/companies.sql,
     set_member_validity). The same date as Valid till under Companies > Members. */
  const DAY = 86400000, IST = 19800000;
  const Validity = {
    may() { try { return !K.isStudent() && Companies.role() === 'owner' && Training.Students.available(); } catch (e) { return false; } },
    lastDay: (ms) => ms ? new Date(ms - 1 + IST).toISOString().slice(0, 10) : '',
    ymd: (ms) => new Date(ms + IST).toISOString().slice(0, 10),
    dmy: (s) => String(s || '').split('-').reverse().join('/'),
    state(ms) {
      if (!ms) return ['', 'No end'];
      const left = Math.ceil((ms - Date.now()) / DAY);
      return ms <= Date.now() ? ['bad', 'Expired on ' + this.dmy(this.lastDay(ms))] : left <= 1 ? ['warn', 'Last day today'] : left <= 7 ? ['warn', (left - 1) + ' day' + (left - 1 === 1 ? '' : 's') + ' left'] : ['ok', (left - 1) + ' days left'];
    },
    open() {
      if (!this.may()) return Training.home();
      style();
      const cid = Store.cid || Companies.myUid();
      const root = K.frame('Training: Admin Validity', 'validity', K.card('Admin Validity', '<p style="margin:0 0 10px">Till when each admin works in this company. Pick the last day, or leave it empty for no end. After that day the admin cannot open the company or its students, and stays on this list so that you can give more time. The students of an admin stay with the company.</p><div id="vlBody"><div class="hint">Loading the admins…</div></div>'));
      const body = $('#vlBody', root), here = () => root.isConnected && App.current && App.current.route === 'training' && App.current.params.tab === 'validity';
      const draw = async () => {
        let list;
        try { list = Companies.checked(await Companies.rpc('list_members', { cid }), 'Members'); } catch (e) { if (here()) body.innerHTML = '<div class="empty">' + esc(U.withHelp('The admins could not be loaded: ' + (e.message || 'no connection') + '.')) + '</div>'; return; }
        if (!here()) return;
        const adm = (Array.isArray(list) ? list : []).filter(m => m.user_id && !m.invited && m.role === 'admin');
        if (!adm.length) { body.innerHTML = '<div class="empty" id="vlNone">This company has no admin yet. Add one under Companies, Members.</div>'; return; }
        if (adm[0].valid_until === undefined) { body.innerHTML = '<div class="empty">The validity of an admin is not set up on the server yet (companies.sql).</div>'; return; }
        body.innerHTML = K.table(['Admin', 'Login', 'Valid till', 'Status', ''], adm.map(m => { const st = this.state(m.valid_until);
          return '<tr data-vl="' + esc(m.user_id) + '"><td class="left"><b>' + esc(m.name || '-') + '</b></td><td class="left">' + esc(m.email || m.phone || '-') + '</td><td><input type="date" data-vldate="' + esc(m.user_id) + '" value="' + this.lastDay(m.valid_until) + '" aria-label="Valid till" style="min-height:34px;padding:4px 8px"></td><td>' + pill(st[0], st[1]) + '</td>' +
            '<td class="actions"><button class="btn sm outline" data-vladd="30" data-id="' + esc(m.user_id) + '">+30 days</button> <button class="btn sm outline" data-vladd="365" data-id="' + esc(m.user_id) + '">+1 year</button> <button class="btn sm outline" data-vladd="0" data-id="' + esc(m.user_id) + '"' + (m.valid_until ? '' : ' disabled') + '>No end</button></td></tr>'; }), 'vlTable');
        const set = async (id, day) => { const m = adm.find(x => x.user_id === id), who = (m && (m.name || m.email || m.phone)) || 'The admin';
          try { const r = Companies.checked(await Companies.rpc('set_member_validity', { cid, member: id, until_in: day || '' }), 'Valid till'); UI.toast(r.valid_until ? who + ' works here till ' + this.dmy(day) + (r.valid_until <= Date.now() ? ': that day is over, so they are out now' : '') : who + ' has no end date now', 6000, 'ok'); } catch (e) { UI.toast(e.message, 6000); }
          if (here()) draw(); };
        $$('[data-vldate]', body).forEach(i => i.onchange = () => set(i.dataset.vldate, i.value));
        // (more time is counted from the day the admin has, or from today when that day is over or there is none)
        $$('[data-vladd]', body).forEach(b => b.onclick = () => { const m = adm.find(x => x.user_id === b.dataset.id), n = +b.dataset.vladd; if (!n) return set(b.dataset.id, ''); const from = m.valid_until > Date.now() ? m.valid_until - 1 : Date.now(); set(b.dataset.id, this.ymd(from + n * DAY)); });
      };
      draw();
    }
  };
  Training.Validity = Validity;
})(window);
