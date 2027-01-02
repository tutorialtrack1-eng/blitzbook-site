/* BlitzBook web portal - the dashboard of a role: the home screen of a company it is turned on for (BizDash.WHO)
   opens with the desk of whoever is logged in, drawn from what that login may open.

     Business     the owner, the admins and the roles that read the Sales Report (a General Manager, Finance): the
                  Business overview of bizdash.js, as it is
     Production   what was made or received by number: the units by stage (assembled, in QC, finished goods,
                  invoiced, rejected), the QC pass rate, the products, the latest runs, the spares that run low
     Stock        the warehouse: the value in hand, the quantity in and out of the last fourteen days, how many
                  items stand above their reorder level, what to reorder, the largest holdings, the latest movements
     People       the HR roles: the headcount by department, who clocked in today, the leave and the claims that
                  wait, who is away in the next seven days
     My day       an employee: the hours clocked today, the days of the month, the leave left, the own requests

   A login gets the desks its role reaches (Companies.mayOpen), the one of its role first: Production / Maintenance
   opens with Production, Warehouse with Stock, HR with People, an employee with My day; the owner, an admin and a
   General Manager have them all and choose above the desk (kept as 'rd_desk' for the login on this device). Nothing
   is shown that the screens of the role would not show.

   The look is that of the Business overview (.wx, bizdash.js) with a hue of its own a desk: a light of two colours
   behind the cards, a badge on what can be pressed, a ring that fills. The hues decorate; a figure is always in the
   ink of the text, and the colours that tell things apart (the stages of a unit, in and out) are a set checked for
   colour-blind readers on both surfaces, each with its legend and its table. The entrance and what moves under the
   mouse are DashFx; none of it for a reader who asked for less motion. */
(function (global) {
  'use strict';
  const { esc, num } = U, DAY = 86400000;
  const DESKS = { biz: ['Business', 'chart', '#6366F1', '#A3E635'], make: ['Production', 'bolt', '#F59E0B', '#EF4444'], stock: ['Stock', 'box', '#14B8A6', '#3B82F6'], people: ['People', 'users', '#EC4899', '#8B5CF6'], me: ['My day', 'sun', '#38BDF8', '#6366F1'] };
  const STAGES = [['asm', 'Assembled'], ['qc', 'In QC'], ['fg', 'Finished goods'], ['sold', 'Invoiced'], ['rej', 'Rejected']];
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const qty = (v) => U.fmtQty ? U.fmtQty(Math.round(num(v) * 1000) / 1000) : String(Math.round(num(v) * 1000) / 1000);
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');
  const midnight = (t) => { const d = new Date(t || Date.now()); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const hm = (h) => { const m = Math.round(num(h) * 60); return Math.floor(m / 60) + ' h ' + U.pad(m % 60) + ' m'; };
  const clockAt = (ms) => { const d = new Date(ms); return U.pad(d.getHours()) + ':' + U.pad(d.getMinutes()); };

  // ------------------------------------------------------------ the figures
  function stockFigures(now) {
    const rows = Inv.stock(null), low = Inv.lowStock().sort((a, b) => a.onHand - b.onHand || a.name.localeCompare(b.name)), out = low.filter(r => r.onHand <= 0).length;
    const value = rows.reduce((s, r) => s + num(r.value), 0), inStock = rows.filter(r => r.onHand > 0).length, t0 = midnight(now), start = t0 - 13 * DAY;
    const moves = Inv.moves(null).filter(m => !/^Transfer/.test(m.type));
    const days = Array.from({ length: 14 }, (x, i) => { const d = new Date(start + i * DAY + DAY / 2); return { d: d.getDate(), t: d.getDate() + ' ' + MON[d.getMonth()], inQ: 0, outQ: 0, now: i === 13 }; });
    moves.forEach(m => { const i = Math.round((midnight(m.ms) - start) / DAY); if (i < 0 || i > 13) return; if (m.qty > 0) days[i].inQ += m.qty; else days[i].outQ -= m.qty; });
    const byValue = value > 0.005, top = rows.filter(r => r.onHand > 0).map(r => ({ t: r.name, v: byValue ? num(r.value) : r.onHand, uqc: r.uqc })).filter(x => x.v > 0).sort((a, b) => b.v - a.v).slice(0, 6);
    return { n: rows.length, inStock, value, low: low.length - out, out, need: low.slice(0, 5), ok: rows.length - low.length, days, moved: days.some(d => d.inQ || d.outQ), top, byValue, recent: moves.slice(-6).reverse() };
  }
  function makeFigures(now) {
    const us = Inv.units ? Inv.units() : [], runs = Inv._.docs('PRD').slice().sort(Inv._.byNo), d = new Date(now || Date.now()), m0 = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
    const stages = STAGES.map(([k, t]) => ({ k, t, n: us.filter(u => u.stage === k).length }));
    const made = us.filter(u => !u.direct), passed = made.filter(u => u.stage === 'fg' || u.stage === 'sold').length, rej = made.filter(u => u.stage === 'rej').length, checked = passed + rej;
    const sold = us.filter(u => u.stage === 'sold').length, byItem = new Map(); us.forEach(u => byItem.set(u.item, (byItem.get(u.item) || 0) + 1));
    return { n: us.length, stages, month: runs.filter(r => U.dateMs(r.date) >= m0).reduce((s, r) => s + (r.units || []).length, 0), wait: us.filter(u => u.stage === 'qc').length, ready: us.filter(u => u.stage === 'fg').length,
      ring: checked ? { t: 'QC pass rate', p: Math.round(passed * 100 / checked), s: passed + ' of ' + plural(checked, 'unit') + ' checked passed' + (rej ? ' · ' + rej + ' rejected' : '') } : { t: 'Invoiced so far', p: us.length ? Math.round(sold * 100 / us.length) : 0, s: sold + ' of ' + plural(us.length, 'unit') + ' on an invoice' },
      items: Array.from(byItem, ([t, v]) => ({ t, v })).sort((a, b) => b.v - a.v).slice(0, 6), runs: runs.slice(0, 5).map(r => ({ no: r.no, date: r.date, item: r.item, batch: r.batch || '', n: (r.units || []).length, direct: !!r.direct })),
      spares: Inv.lowStock().sort((a, b) => a.onHand - b.onHand).slice(0, 4) };
  }
  function peopleFigures() {
    const emps = HR.employees(), today = HR.todayIso(), name = (id) => (HR.employee(id) || {}).name || 'Employee', d = HR.now(), m0 = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
    const inToday = emps.filter(e => { const r = HR.clockRec(e.id, today); return !!(r && Array.isArray(r.punches) && r.punches.length); }).length;
    const byDept = new Map(); emps.forEach(e => { const k = String(e.department || '').trim() || 'No department'; byDept.set(k, (byDept.get(k) || 0) + 1); });
    const week = Array.from({ length: 8 }, (x, i) => { const t = new Date(d.getFullYear(), d.getMonth(), d.getDate() + i); return t.getFullYear() + '-' + U.pad(t.getMonth() + 1) + '-' + U.pad(t.getDate()); });
    const lv = HR.leaves(), cl = HR.claims(), waitL = lv.filter(r => r.status === 'pending'), waitC = cl.filter(r => r.status === 'pending');
    const away = lv.filter(r => r.status === 'approved').map(r => { const ds = HR.leaveDates(r).filter(x => week.includes(x)); return ds.length ? { name: name(r.empId), type: r.type || 'Leave', from: r.from, to: r.to || r.from, today: ds.includes(today), n: ds.length } : null; }).filter(Boolean).sort((a, b) => (b.today - a.today) || U.dateMs(a.from) - U.dateMs(b.from));
    const run = Store.list('payroll').slice().sort((a, b) => String(b.month).localeCompare(String(a.month)))[0] || null;
    return { n: emps.length, inToday, joined: emps.filter(e => U.dateMs(e.doj) >= m0).length, depts: Array.from(byDept, ([t, v]) => ({ t, v })).sort((a, b) => b.v - a.v).slice(0, 6),
      waitL: waitL.length, waitC: waitC.length, claimAmt: waitC.reduce((s, r) => s + num(r.amount), 0), away, awayToday: away.filter(a => a.today).length, run,
      need: waitL.slice(0, 3).map(r => ({ kind: 'leave', name: name(r.empId), t: (r.type || 'Leave') + ' · ' + r.from + (r.to && r.to !== r.from ? ' to ' + r.to : ''), n: HR.leaveCount(r) + ' d' })).concat(waitC.slice(0, 3).map(r => ({ kind: 'reimbursements', name: name(r.empId), t: (r.category || 'Claim') + ' · ' + r.date, n: BizDash.short(num(r.amount)) }))) };
  }
  function meFigures() {
    const e = HR.myEmployee(); if (!e) return null;
    const today = HR.todayIso(), month = today.slice(0, 7), dNow = +today.slice(8), rec = HR.clockRec(e.id, today), a = HR.attendance(e.id, month), de = HR.defaults(month, e), s = HR.summary(e, month), bal = HR.leaveBalance(e, month);
    // (a day still to come shows what is known of it: a leave approved, a weekly off, a holiday)
    const days = Array.from({ length: s.total }, (x, i) => { const d = i + 1, m = HR.dayMark(e, month, d, a, de) || 'NA'; return { d, m, late: d > dNow, now: d === dNow }; });
    const mine = HR.leaves().concat(HR.claims()).filter(r => r.empId === e.id && r.status === 'pending');
    return { e, month, open: HR.clockOpen(rec), hours: HR.clockHours(rec), since: rec && Array.isArray(rec.punches) && rec.punches.length ? rec.punches[0].in : 0, days, s, bal, mine: mine.length };
  }

  // ------------------------------------------------------------ the screen
  const TOKENS_L = '--wx-surface: #F1F2F4; --wx-card: #FFFFFF; --wx-ink: #0B0C10; --wx-ink2: #5B6270; --wx-line: #E3E5E9; --wx-dot: #D9DCE1; --rd-s1: #257de0; --rd-s2: #f47230; --rd-s3: #00b894; --rd-s4: #f2a600; --rd-s5: #dc3c3d; --rd-on1: #fff; --rd-on5: #fff; --rd-mix: 34%; --rd-tint: 9%;';
  const TOKENS_D = '--wx-surface: #0D0F15; --wx-card: #161922; --wx-ink: #F2F3F5; --wx-ink2: #9BA1AD; --wx-line: #252A36; --wx-dot: #2B303C; --rd-s1: #338ced; --rd-s2: #e76624; --rd-s3: #00a888; --rd-s4: #d28e05; --rd-s5: #dc3c3d; --rd-on1: #0b0b0b; --rd-on5: #0b0b0b; --rd-mix: 30%; --rd-tint: 13%;';
  const CSS = '.rd { ' + TOKENS_L + ' --rd-a: #6366F1; --rd-b: #A3E635; margin: 0 0 8px; } :root[data-theme="dark"] .rd { ' + TOKENS_D + ' }' +
    Object.keys(DESKS).map(k => '.rd[data-desk="' + k + '"], .rd-tab[data-rd="' + k + '"] { --rd-a: ' + DESKS[k][2] + '; --rd-b: ' + DESKS[k][3] + '; }').join('') +
    // (the desks of the login, to choose from)
    '.rd-tabs { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 0 0 12px; } .rd-tabs .lbl { font-size: 11.5px; font-weight: 800; text-transform: uppercase; letter-spacing: .7px; color: var(--wx-ink2); margin-right: 2px; }' +
    '.rd-tab { display: inline-flex; align-items: center; gap: 9px; padding: 5px 16px 5px 5px; border-radius: 999px; border: 1px solid var(--wx-line); background: var(--wx-card); color: var(--wx-ink2); font: inherit; font-size: 13px; font-weight: 800; cursor: pointer; transition: transform .2s, box-shadow .2s, color .2s; } .rd-tab:hover { color: var(--wx-ink); transform: translateY(-2px); }' +
    '.rd-tab .rd-ic { width: 30px; height: 30px; border-radius: 50%; box-shadow: none; opacity: .55; transition: opacity .2s; } .rd-tab:hover .rd-ic { opacity: .85; } .rd-tab[aria-pressed="true"] { color: var(--wx-ink); border-color: transparent; background: linear-gradient(var(--wx-card), var(--wx-card)) padding-box, linear-gradient(120deg, var(--rd-a), var(--rd-b)) border-box; border: 1.5px solid transparent; box-shadow: 0 14px 26px -18px var(--rd-a); } .rd-tab[aria-pressed="true"] .rd-ic { opacity: 1; }' +
    '.rd-ic { flex: none; display: inline-grid; place-items: center; width: 40px; height: 40px; border-radius: 13px; background: linear-gradient(135deg, var(--rd-a), var(--rd-b)); color: #fff; box-shadow: 0 12px 22px -12px var(--rd-a); } .rd-ic svg.ic { width: 20px; height: 20px; } .rd-tab .rd-ic svg.ic { width: 16px; height: 16px; }' +
    // (the light of the desk behind its cards; it drifts slowly)
    '@keyframes rdDrift { from { background-position: 0% 0%, 100% 0%, 0 0; } to { background-position: 30% 20%, 70% 30%, 0 0; } } @keyframes rdFloat { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-4px); } }' +
    '.rd .wx { background: radial-gradient(closest-side, color-mix(in srgb, var(--rd-a) var(--rd-mix), transparent), transparent) 0% 0% / 720px 420px no-repeat, radial-gradient(closest-side, color-mix(in srgb, var(--rd-b) var(--rd-mix), transparent), transparent) 100% 0% / 760px 440px no-repeat, var(--wx-surface); animation: rdDrift 14s ease-in-out infinite alternate; }' +
    '.rd-head { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 14px; margin: 0 2px 14px; } .rd-head .rd-ic { width: 48px; height: 48px; border-radius: 16px; animation: rdFloat 5s ease-in-out infinite; } .rd-head .rd-ic svg.ic { width: 24px; height: 24px; } .rd-head h3 { margin: 0; font-size: 21px; font-weight: 800; letter-spacing: -.4px; color: var(--wx-ink); } .rd-head .sub { font-size: 12.5px; color: var(--wx-ink2); } .rd-head .who { margin-left: auto; }' +
    // (the first card of a desk has the two colours round it)
    '.rd-lead { border: 1.5px solid transparent; background: linear-gradient(140deg, color-mix(in srgb, var(--rd-a) var(--rd-tint), var(--wx-card)), var(--wx-card) 46%, color-mix(in srgb, var(--rd-b) var(--rd-tint), var(--wx-card))) padding-box, linear-gradient(135deg, var(--rd-a), color-mix(in srgb, var(--rd-b) 70%, var(--wx-line)) 55%, var(--wx-line)) border-box; }' +
    '.rd .wx-tap { background: radial-gradient(220px 130px at 100% 0%, color-mix(in srgb, var(--rd-b) calc(var(--rd-tint) * 1.6), transparent), transparent 72%), var(--wx-card); } .rd-kt { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; } .rd-kt .rd-ic { width: 36px; height: 36px; border-radius: 12px; } .rd-kt .rd-ic svg.ic { width: 18px; height: 18px; }' +
    // (a ring that fills up to a share, the figure inside it)
    '.rd-gauge { display: flex; flex-wrap: wrap; align-items: center; gap: 14px 18px; } .rd-rw { position: relative; flex: none; width: 128px; height: 128px; } .rd-ring { --p: 0; position: absolute; inset: 0; border-radius: 50%; background: conic-gradient(var(--rd-a), var(--rd-b) calc(var(--p) * 1%), var(--wx-dot) 0); -webkit-mask: radial-gradient(farthest-side, transparent calc(100% - 14px), #000 calc(100% - 13px)); mask: radial-gradient(farthest-side, transparent calc(100% - 14px), #000 calc(100% - 13px)); }' +
    '.rd-mid { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; } .rd-mid b { font-size: 27px; font-weight: 800; letter-spacing: -.6px; color: var(--wx-ink); line-height: 1.1; } .rd-mid span { font-size: 11px; color: var(--wx-ink2); } .rd-gl { flex: 1; min-width: 130px; display: grid; gap: 6px; font-size: 12.5px; color: var(--wx-ink2); } .rd-gl div { display: flex; justify-content: space-between; gap: 10px; padding-bottom: 6px; border-bottom: 1px solid var(--wx-line); } .rd-gl div:last-child { border: 0; } .rd-gl b { color: var(--wx-ink); font-variant-numeric: tabular-nums; }' +
    // (fourteen days: what came in stands on the line, what went out hangs under it, on one scale)
    '.rd-io { display: grid; grid-template-columns: repeat(14, minmax(0, 1fr)); gap: 2px; margin-top: 14px; } .rd-ioc { display: flex; flex-direction: column; align-items: stretch; min-width: 0; border-radius: 8px; outline-offset: 2px; } .rd-ioc .up, .rd-ioc .dn { height: 54px; display: flex; justify-content: center; } .rd-ioc .up { align-items: flex-end; border-bottom: 1px solid var(--wx-line); } .rd-ioc .dn { align-items: flex-start; }' +
    '.rd-ioc i { display: block; width: min(16px, 62%); min-height: 0; } .rd-ioc .up i { background: var(--rd-s1); border-radius: 4px 4px 0 0; } .rd-ioc .dn i { background: var(--rd-s2); border-radius: 0 0 4px 4px; } .rd-ioc:hover i, .rd-ioc:focus-visible i { opacity: .72; } .rd-ioc .x { margin-top: 4px; text-align: center; font-size: 10.5px; color: var(--wx-ink2); } .rd-ioc .x b { color: var(--wx-ink); }' +
    '.rd-leg { display: flex; flex-wrap: wrap; gap: 6px 14px; margin-top: 10px; font-size: 12.5px; color: var(--wx-ink2); } .rd-leg span { display: inline-flex; align-items: center; gap: 6px; } .rd-leg i { width: 10px; height: 10px; border-radius: 3px; flex: none; } .rd-leg b { color: var(--wx-ink); }' +
    '.g1 { background: var(--rd-s1); } .g2 { background: var(--rd-s2); } .g3 { background: var(--rd-s3); } .g4 { background: var(--rd-s4); } .g5 { background: var(--rd-s5); }' +
    // (the units by stage, one bar; a gap of the surface between the stages)
    '.rd-seg { display: flex; gap: 2px; height: 30px; margin-top: 14px; } .rd-seg > span { min-width: 5px; border-radius: 4px; display: flex; align-items: center; padding: 0 8px; font-size: 12px; font-weight: 800; white-space: nowrap; color: #0b0b0b; outline-offset: 2px; } .rd-seg > span.g1 { color: var(--rd-on1); } .rd-seg > span.g5 { color: var(--rd-on5); } .rd-seg > span:hover { filter: brightness(1.1); }' +
    // (the days of a month, a mark a day)
    '.rd-days { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 14px; } .rd-d { width: 26px; height: 26px; border-radius: 9px; display: grid; place-items: center; font-size: 10.5px; font-weight: 700; color: var(--wx-ink2); background: var(--wx-dot); outline-offset: 2px; } .rd-d.p { background: var(--wx-ink); color: var(--wx-card); } .rd-d.l { background: var(--rd-s1); color: var(--rd-on1); } .rd-d.a { background: none; border: 2px solid var(--rd-s5); color: var(--wx-ink); } .rd-d.o { background: none; border: 1px dashed var(--wx-dot); } .rd-d.late { opacity: .55; } .rd-d.now { box-shadow: 0 0 0 2px var(--wx-card), 0 0 0 4px var(--rd-a); opacity: 1; }' +
    '.rd-leg i.p { background: var(--wx-ink); } .rd-leg i.l { background: var(--rd-s1); } .rd-leg i.a { border: 2px solid var(--rd-s5); } .rd-leg i.o { border: 1px dashed var(--wx-ink2); } .rd-leg i.w { background: var(--wx-dot); }' +
    '.rd-qty { font-size: 13px; font-weight: 800; white-space: nowrap; color: var(--wx-ink); font-variant-numeric: tabular-nums; } .rd-row .n.wide { min-width: 62px; } .rd-acts { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }' +
    '@media (max-width: 640px) { .rd-tab { padding-right: 12px; font-size: 12.5px; } .rd-head .who { margin-left: 0; } .rd-ioc .x { font-size: 9px; } .rd-rw { width: 108px; height: 108px; } }' +
    '@container (max-width: 300px) { .rd-rw { width: 96px; height: 96px; } .rd-mid b { font-size: 21px; } .rd-d { width: 21px; height: 21px; font-size: 9.5px; } }' +
    '@media (prefers-reduced-motion: reduce) { .rd .wx, .rd-head .rd-ic { animation: none; } .rd-tab { transition: none; } }';
  function style() { BizDash._.style(); if (document.getElementById('rd-style')) return; const st = document.createElement('style'); st.id = 'rd-style'; st.textContent = CSS; document.head.appendChild(st); }

  const tv = (h, r) => BizDash._.tv(h, r), cap = (t, s) => '<div class="wx-cap"><b>' + esc(t) + '</b><span>' + esc(s) + '</span></div>';
  const badge = (ic) => '<span class="rd-ic" aria-hidden="true">' + icon(ic) + '</span>';
  const go = (route, p) => ' data-rdgo="' + route + '"' + (p ? ' data-rdp="' + esc(JSON.stringify(p)) + '"' : '');
  const btn = (t, route, p, ghost) => Companies.mayOpen(route) ? '<button type="button" class="wx-btn' + (ghost ? ' ghost' : '') + '"' + go(route, p) + '>' + esc(t) + '</button>' : '';
  const tile = (id, w, ic, k, v, s, route, p) => '<button type="button" class="wx-c wx-tap s' + w + '" id="' + id + '"' + go(route, p) + ' data-fx><div class="rd-kt"><div class="wx-k">' + esc(k) + '</div>' + badge(ic) + '</div><div class="wx-v"><span class="rd-n">' + esc(v) + '</span></div><div class="wx-s">' + s + '</div></button>';
  const ring = (id, w, t, s, p, mid, under, lines) => '<figure class="wx-c s' + w + '" id="' + id + '" data-fx>' + cap(t, s) + '<div class="rd-gauge"><div class="rd-rw" role="img" aria-label="' + esc(t + ': ' + mid + ' ' + under) + '"><div class="rd-ring" data-p="' + p + '" style="--p:' + p + '"></div><div class="rd-mid"><b>' + esc(mid) + '</b><span>' + esc(under) + '</span></div></div><div class="rd-gl">' + lines.map(l => '<div><span>' + esc(l[0]) + '</span><b>' + esc(l[1]) + '</b></div>').join('') + '</div></div></figure>';
  // Bars of a count or a quantity, the longest the whole width
  const bars = (l, say, tip) => { const max = Math.max(1, Math.max.apply(null, l.map(x => x.v))); return '<div class="wx-bars">' + l.map(x => '<div class="wx-bar" tabindex="0" data-tip="' + esc(tip(x)) + '"><span class="t">' + esc(x.t) + '</span><span class="tr"><i style="width:' + (x.v * 100 / max) + '%"></i></span><span class="c">' + esc(say(x)) + '</span></div>').join('') + '</div>'; };
  const row = (n, b, s, right, wide) => '<div class="wx-row rd-row"><span class="n' + (wide ? ' wide' : '') + '">' + esc(n) + '</span><span class="tx"><b>' + esc(b) + '</b><span>' + esc(s) + '</span></span>' + (right || '') + '</div>';
  const empty = (t) => '<div class="wx-empty">' + esc(t) + '</div>';
  const head = (desk, title, sub) => '<div class="rd-head" data-fx>' + badge(DESKS[desk][1]) + '<div><h3>' + esc(title) + '</h3><div class="sub">' + esc(sub) + '</div></div><span class="wx-chip who" id="rdWho">' + esc(Companies.memberLabel ? Companies.memberLabel() : Companies.roleLabel()) + '</span></div>';
  const co = () => Store.company().name || 'the company';

  const SCREENS = {
    stock() {
      const f = stockFigures(), max = Math.max(1, Math.max.apply(null, f.days.map(d => Math.max(d.inQ, d.outQ))));
      if (!f.n) return head('stock', 'Stock desk', co() + ' · as on today') + '<div class="wx-c wx-empty" id="rdNone" data-fx>Nothing is in stock yet. Enter a purchase or upload the opening stock, and this desk shows what is in hand, what moves and what to reorder.<div class="wx-links" style="justify-content:center">' + btn('Stock in hand', 'stock') + btn('Inventory', 'inventory', null, true) + '</div></div>';
      const lead = '<figure class="wx-c rd-lead s8 r2" id="rdLead" data-fx><div class="wx-k">Stock in hand · value</div><div class="wx-hero"><span class="wx-big" id="rdBig" data-v="' + Math.round(f.value) + '">' + esc(U.money(f.value).replace(/\.00$/, '')) + '</span><span class="wx-chip' + (f.low + f.out ? '' : ' up') + '">' + (f.low + f.out ? plural(f.low + f.out, 'item') + ' to reorder' : '✓ Every item above its reorder level') + '</span></div>' +
        '<div class="wx-s"><b class="rd-n">' + f.inStock + '</b> of <b>' + f.n + '</b> items in hand' + (f.byValue ? '' : ' · the items carry no rate yet, so the value is nil') + '</div>' +
        (f.moved ? '<div class="rd-io" role="img" aria-label="Quantity in and out, the last fourteen days">' + f.days.map(d => '<div class="rd-ioc" tabindex="0" data-tip="' + esc(d.t + ': in ' + qty(d.inQ) + ' · out ' + qty(d.outQ)) + '"><span class="up"><i style="height:' + (d.inQ * 100 / max) + '%"></i></span><span class="dn"><i style="height:' + (d.outQ * 100 / max) + '%"></i></span><span class="x">' + (d.now ? '<b>' + d.d + '</b>' : d.d) + '</span></div>').join('') + '</div>' +
          '<div class="rd-leg"><span><i class="g1"></i>In</span><span><i class="g2"></i>Out</span><span>Quantity of all items, the last fourteen days</span></div>' + tv(['Day', 'In', 'Out'], f.days.map(d => [d.t, qty(d.inQ), qty(d.outQ)]))
          : '<div class="wx-empty">Nothing came in or went out in the last fourteen days.</div>') + '</figure>';
      const health = ring('rdRing', 4, 'Shelf health', 'Items above their reorder level', f.n ? Math.round(f.ok * 100 / f.n) : 0, (f.n ? Math.round(f.ok * 100 / f.n) : 0) + '%', 'healthy', [['In good supply', f.ok], ['Low', f.low], ['Out of stock', f.out]]);
      const need = '<div class="wx-c s6 rd-need" id="rdNeed" data-fx>' + cap('Needs you', 'What is out of stock, or at its reorder level') + (f.need.length ? '<div class="wx-need">' + f.need.map(r => row(r.onHand <= 0 ? 'Out' : 'Low', r.name, 'In hand ' + qty(r.onHand) + ' ' + (r.uqc || '') + (r.min ? ' · reorder at ' + qty(r.min) : ''), btn('Reorder', 'procurement') || btn('Open', 'inventory', null, true))).join('') + '</div>' : empty('Every item is above its reorder level.')) + '</div>';
      const top = '<figure class="wx-c s6" id="rdTop" data-fx>' + cap('Largest holdings', f.byValue ? 'By the value in hand' : 'By the quantity in hand') + (f.top.length ? bars(f.top, x => f.byValue ? BizDash.short(x.v) : qty(x.v), x => x.t + ': ' + (f.byValue ? U.money(x.v) : qty(x.v) + ' ' + (x.uqc || ''))) + tv(['Item', f.byValue ? 'Value' : 'Quantity'], f.top.map(x => [x.t, f.byValue ? U.money(x.v) : qty(x.v)])) : empty('Nothing is in hand.')) + '</figure>';
      const moves = '<div class="wx-c s12" id="rdMoves" data-fx>' + cap('Latest movements', 'What last came in and went out') + (f.recent.length ? '<div class="wx-need">' + f.recent.map(m => row(m.qty > 0 ? 'In' : 'Out', m.name, m.type + ' · ' + m.no + ' · ' + m.date, '<span class="rd-qty">' + (m.qty > 0 ? '+' : '−') + qty(Math.abs(m.qty)) + ' ' + esc(m.uqc || '') + '</span>')).join('') + '</div>' : empty('No movements yet.')) + '</div>';
      return head('stock', 'Stock desk', co() + ' · what is in hand, as on today') + '<div class="wx-grid">' + lead + health + tile('rdLow', 4, 'alert', 'To reorder', String(f.low + f.out), '<b>' + f.out + '</b> out of stock · <b>' + f.low + '</b> low', 'inventory') + need + top + moves + '</div>' +
        '<div class="wx-links" data-fx>' + btn('Inventory', 'inventory') + btn('Stock in hand', 'stock', null, true) + btn('Stock count', 'inventory', { tab: 'count' }, true) + btn('Procurement', 'procurement', null, true) + btn('Delivery challans', 'challans', null, true) + '</div>';
    },
    make() {
      const f = makeFigures();
      if (!f.n) return head('make', 'Production desk', co() + ' · made and received by number') + '<div class="wx-c wx-empty" id="rdNone" data-fx>Nothing is made or received by number yet. Start a production run, and this desk follows every unit from assembly through QC to its invoice.<div class="wx-links" style="justify-content:center">' + btn('Production & QC', 'inventory', { tab: 'production' }) + btn('Spares', 'inventory', { tab: 'spares' }, true) + '</div></div>';
      const st = f.stages.filter(s => s.n > 0), ix = (s) => STAGES.findIndex(x => x[0] === s.k) + 1;
      const lead = '<figure class="wx-c rd-lead s8" id="rdLead" data-fx><div class="wx-k">Units by number</div><div class="wx-hero"><span class="wx-big rd-n" id="rdBig">' + f.n + '</span><span class="wx-chip' + (f.month ? ' up' : '') + '">' + (f.month ? '▲ ' + f.month + ' this month' : 'None added this month') + '</span></div>' +
        '<div class="wx-s"><b>' + f.ready + '</b> ready to sell · <b>' + f.wait + '</b> waiting in QC</div>' +
        '<div class="rd-seg" role="img" aria-label="' + esc(st.map(s => s.t + ' ' + s.n).join(', ')) + '" data-fxx>' + st.map(s => '<span class="g' + ix(s) + '" style="flex:' + s.n + ' 1 0" tabindex="0" data-tip="' + esc(s.t + ': ' + plural(s.n, 'unit') + ' · ' + Math.round(s.n * 100 / f.n) + '%') + '">' + (s.n / f.n >= 0.12 ? s.n : '') + '</span>').join('') + '</div>' +
        '<div class="rd-leg">' + st.map(s => '<span><i class="g' + ix(s) + '"></i>' + esc(s.t) + ' <b>' + s.n + '</b></span>').join('') + '</div>' + tv(['Stage', 'Units'], f.stages.map(s => [s.t, s.n])) + '</figure>';
      const items = '<figure class="wx-c s6" id="rdItems" data-fx>' + cap('Products', 'The units of each, in every stage') + bars(f.items, x => String(x.v), x => x.t + ': ' + plural(x.v, 'unit')) + tv(['Product', 'Units'], f.items.map(x => [x.t, x.v])) + '</figure>';
      const runs = '<div class="wx-c s6" id="rdRuns" data-fx>' + cap('Latest runs and batches', 'The newest first') + '<div class="wx-need">' + f.runs.map(r => row(r.no, r.item, (r.direct ? 'Received' : 'Produced') + ' ' + r.date + (r.batch ? ' · ' + r.batch : ''), '<span class="rd-qty">' + plural(r.n, 'unit') + '</span>', true)).join('') + '</div></div>';
      const spares = '<div class="wx-c s12 rd-need" id="rdNeed" data-fx>' + cap('Spares running low', 'Out of stock, or at the reorder level') + (f.spares.length ? '<div class="wx-need">' + f.spares.map(r => row(r.onHand <= 0 ? 'Out' : 'Low', r.name, 'In hand ' + qty(r.onHand) + ' ' + (r.uqc || '') + (r.min ? ' · reorder at ' + qty(r.min) : ''), btn('Spares', 'inventory', { tab: 'spares' }, true))).join('') + '</div>' : empty('Every spare is above its reorder level.')) + '</div>';
      return head('make', 'Production desk', co() + ' · every unit, from assembly to its invoice') + '<div class="wx-grid">' + lead + ring('rdRing', 4, f.ring.t, f.ring.s, f.ring.p, f.ring.p + '%', f.ring.t === 'QC pass rate' ? 'passed' : 'invoiced', [['Ready to sell', f.ready], ['Waiting in QC', f.wait], ['Added this month', f.month]]) +
        tile('rdWait', 6, 'shield', 'Waiting in QC', String(f.wait), f.wait ? 'To be checked, then moved to the finished goods' : 'Nothing waits to be checked', 'inventory', { tab: 'production' }) + tile('rdReady', 6, 'truck', 'Ready to sell', String(f.ready), 'Finished goods, each with its number', 'inventory', { tab: 'numbers' }) + items + runs + spares + '</div>' +
        '<div class="wx-links" data-fx>' + btn('Production & QC', 'inventory', { tab: 'production' }) + btn('Stock by Number', 'inventory', { tab: 'numbers' }, true) + btn('Spares', 'inventory', { tab: 'spares' }, true) + btn('Stock Ledger', 'inventory', { tab: 'ledger' }, true) + '</div>';
    },
    people() {
      const f = peopleFigures(), p = f.n ? Math.round(f.inToday * 100 / f.n) : 0;
      if (!f.n) return head('people', 'People desk', co() + ' · today') + '<div class="wx-c wx-empty" id="rdNone" data-fx>No employee is on the rolls yet. Add the first, and this desk shows who is in, who is away and what waits for an answer.<div class="wx-links" style="justify-content:center">' + btn('Employees', 'employees') + '</div></div>';
      const lead = '<figure class="wx-c rd-lead s8" id="rdLead" data-fx><div class="wx-k">People on the rolls</div><div class="wx-hero"><span class="wx-big rd-n" id="rdBig">' + f.n + '</span><span class="wx-chip' + (f.joined ? ' up' : '') + '">' + (f.joined ? '▲ ' + f.joined + ' joined this month' : 'Nobody joined this month') + '</span></div>' +
        '<div class="wx-s"><b>' + f.inToday + '</b> clocked in today · <b>' + f.awayToday + '</b> on leave today' + (f.run ? ' · payroll of <b>' + esc(MON[+String(f.run.month).slice(5, 7) - 1] + ' ' + String(f.run.month).slice(0, 4)) + '</b> ' + (f.run.status === 'final' ? 'is final' : 'is a draft') : '') + '</div>' +
        '<div style="margin-top:14px">' + bars(f.depts, x => String(x.v), x => x.t + ': ' + plural(x.v, 'person', 'people')) + '</div>' + tv(['Department', 'People'], f.depts.map(x => [x.t, x.v])) + '</figure>';
      const need = '<div class="wx-c s6 rd-need" id="rdNeed" data-fx>' + cap('Needs you', 'Leave and claims that wait for an answer') + (f.need.length ? '<div class="wx-need">' + f.need.map(r => row(r.n, r.name, r.t, btn('Open', r.kind), true)).join('') + '</div>' : empty('Nothing waits: no leave to answer, no claim to approve.')) + '</div>';
      const away = '<div class="wx-c s6" id="rdAway" data-fx>' + cap('Away', 'On approved leave, today and the next seven days') + (f.away.length ? '<div class="wx-need">' + f.away.slice(0, 5).map(a => row(a.today ? 'Today' : a.from.slice(0, 5), a.name, a.type + ' · ' + a.from + (a.to !== a.from ? ' to ' + a.to : ''), '<span class="rd-qty">' + a.n + ' d</span>', true)).join('') + '</div>' : empty('Nobody is on leave in the next seven days.')) + '</div>';
      return head('people', 'People desk', co() + ' · who is in, who is away, what waits') + '<div class="wx-grid">' + lead + ring('rdRing', 4, 'In today', 'Clocked in on the Web Clock', p, p + '%', 'clocked in', [['Clocked in', f.inToday], ['On leave', f.awayToday], ['On the rolls', f.n]]) +
        tile('rdLeave', 6, 'sun', 'Leave to answer', String(f.waitL), f.waitL ? 'Requests that wait for an approval' : 'No request waits', 'leave') + tile('rdClaims', 6, 'wallet', 'Claims to approve', String(f.waitC), f.waitC ? 'Worth <b>' + esc(U.money(f.claimAmt)) + '</b>' : 'No claim waits', 'reimbursements') + need + away + '</div>' +
        '<div class="wx-links" data-fx>' + btn('Employees', 'employees') + btn('Attendance', 'attendance', null, true) + btn('Leave', 'leave', null, true) + btn('Reimbursements', 'reimbursements', null, true) + btn('Payroll', 'payroll', null, true) + '</div>';
    },
    me() {
      const f = meFigures(), links = '<div class="wx-links" data-fx>' + btn('Web Clock', 'clock') + btn('Timesheets', 'timesheets', null, true) + btn('Leave', 'leave', null, true) + btn('Claims', 'reimbursements', null, true) + btn('Payslips', 'payslips', null, true) + '</div>';
      if (!f) return head('me', 'My day', co()) + '<div class="wx-c wx-empty" id="rdNone" data-fx>Your login is not on an employee record yet. Once HR adds your mobile number or email to yours, this desk shows your hours, your month and your leave.</div>' + links;
      const first = String(f.e.name || '').trim().split(/\s+/)[0] || 'there', cls = { P: 'p', L: 'l', HL: 'l', A: 'a', HD: 'a', W: 'w', H: 'w', NA: 'o' }, word = { P: 'Present', L: 'Leave', HL: 'Half-day leave', A: 'Absent', HD: 'Half day', W: 'Weekly off', H: 'Holiday', NA: 'Not marked' };
      const mName = MON[+f.month.slice(5, 7) - 1] + ' ' + f.month.slice(0, 4), p = f.bal.accrued > 0 ? Math.round(f.bal.left * 100 / f.bal.accrued) : 0;
      const lead = '<figure class="wx-c rd-lead s8" id="rdLead" data-fx><div class="wx-k">Hello, ' + esc(first) + ' · today</div><div class="wx-hero"><span class="wx-big" id="rdBig">' + esc(hm(f.hours)) + '</span><span class="wx-chip' + (f.open ? ' up' : '') + '" id="rdClock">' + (f.open ? '● Clocked in since ' + clockAt(f.since) : f.since ? 'Clocked out' : 'Not clocked in yet') + '</span></div>' +
        '<div class="wx-s">' + esc(mName) + ': <b>' + f.s.P + '</b> present · <b>' + qty(f.s.leave) + '</b> on leave · <b>' + qty(f.s.lop) + '</b> loss of pay</div>' +
        '<div class="rd-days" role="img" aria-label="' + esc('The days of ' + mName) + '">' + f.days.map(d => '<span class="rd-d ' + cls[d.m] + (d.late ? ' late' : '') + (d.now ? ' now' : '') + '" tabindex="0" data-tip="' + esc(d.d + ' ' + mName + ': ' + (d.late && d.m === 'NA' ? 'Still to come' : word[d.m] || d.m)) + '">' + d.d + '</span>').join('') + '</div>' +
        '<div class="rd-leg"><span><i class="p"></i>Present</span><span><i class="l"></i>Leave</span><span><i class="a"></i>Absent or half day</span><span><i class="w"></i>Weekly off, holiday</span><span><i class="o"></i>Not marked, still to come</span></div>' +
        tv(['Day', 'Status'], f.days.filter(d => !(d.late && d.m === 'NA')).map(d => [d.d + ' ' + mName, word[d.m] || d.m])) + '<div class="rd-acts">' + btn(f.open ? 'Clock out' : 'Clock in', 'clock') + '</div></figure>';
      return head('me', 'My day', co() + ' · ' + (f.e.designation || 'your hours, your month, your leave')) + '<div class="wx-grid">' + lead +
        ring('rdRing', 4, 'Leave left', 'Of what is earned so far this year', p, qty(f.bal.left), 'days left', f.bal.types.slice(0, 4).map(t => [t.name, qty(t.left) + ' of ' + qty(t.accrued)])) +
        tile('rdMine', 6, 'bell', 'My requests', String(f.mine), f.mine ? 'Leave and claims that wait for an answer' : 'Nothing of yours waits for an answer', 'leave') + tile('rdSlip', 6, 'receipt', 'Days paid this month', qty(f.s.paid), 'Of <b>' + f.s.days + '</b> in the pay period · open the payslips', 'payslips') + '</div>' + links;
    }
  };

  const RoleDash = {
    DESKS, stockFigures, makeFigures, peopleFigures, meFigures,
    // The desks of this login in this company, the one of its role first; none where the dashboard is not turned on
    desks() {
      try {
        if ((App.student && App.student()) || !BizDash.WHO.test(String(Store.company().name || '') + ' ' + String((Companies.current() || {}).name || ''))) return [];
        const may = (k) => Companies.mayOpen(k), role = Companies.role(), label = String(Companies.roleLabel() || ''), self = Companies.selfService(), inv = !!global.Inv && !self && may('inventory');
        const makes = /production|maint|assembl|factory/i.test(label), has = { biz: BizDash.on(), stock: inv, make: inv && !!Inv.units && (makes || Inv.units().length > 0),
          people: !!global.HR && !self && ['owner', 'admin', 'manager', 'hr'].includes(role) && may('employees') && (['manager', 'hr'].includes(role) || HR.employees().length > 0), me: !!global.HR && self };
        const order = makes ? ['make', 'stock', 'biz', 'people', 'me'] : /warehouse|store|godown/i.test(label) ? ['stock', 'make', 'biz', 'people', 'me'] : ['biz', 'make', 'stock', 'people', 'me'];
        return order.filter(k => has[k]);
      } catch (e) { return []; }
    },
    on() { return this.desks().length > 0; },
    desk() { const l = this.desks(), d = Store.get('rd_desk', ''); return l.includes(d) ? d : l[0]; },
    body(d) { return d === 'biz' ? BizDash.html() : '<div class="wx" id="rdDesk">' + SCREENS[d]() + '</div>'; },
    html() {
      style(); const l = this.desks(), d = this.desk();
      return '<div class="rd" id="rdDash" data-desk="' + d + '">' + (l.length > 1 ? '<div class="rd-tabs" id="rdTabs" role="group" aria-label="Desk"><span class="lbl">Desk</span>' + l.map(k => '<button type="button" class="rd-tab" data-rd="' + k + '" aria-pressed="' + (k === d) + '">' + badge(DESKS[k][1]) + DESKS[k][0] + '</button>').join('') + '</div>' : '') + '<div id="rdBody">' + this.body(d) + '</div></div>';
    },
    wire(root) {
      const box = $('#rdDash', root); if (!box) return;
      $$('[data-rd]', box).forEach(b => b.onclick = () => { const k = b.dataset.rd; if (k === box.dataset.desk) return; Store.set('rd_desk', k, true); box.dataset.desk = k; $$('[data-rd]', box).forEach(x => x.setAttribute('aria-pressed', String(x === b))); BizDash.editing = false; $('#rdBody', box).innerHTML = this.body(k); this.wireBody(root, box); });
      this.wireBody(root, box);
    },
    wireBody(root, box) {
      if (box.dataset.desk === 'biz') return BizDash.wire(root);
      const desk = $('#rdDesk', box); if (!desk) return;
      $$('[data-rdgo]', desk).forEach(b => b.onclick = () => { const k = b.dataset.rdgo; let p; try { p = b.dataset.rdp ? JSON.parse(b.dataset.rdp) : undefined; } catch (e) { p = undefined; } if (Companies.mayOpen(k)) App.go(k, p); else UI.toast('Your role in this company does not open this screen'); });
      DashFx.more(desk, { spot: true, tilt: '.wx-c', pulse: '.rd-need .wx-row:first-child .n', sheen: '.wx-chip.up, .wx-links .wx-btn:first-child' });
      if (DashFx.play(desk, { x: '.wx-bar .tr i', y: '.rd-ioc .up i', count: '.rd-n' })) {
        const big = $('#rdBig[data-v]', desk); if (big) DashFx.count(big, +big.dataset.v, (v) => U.money(Math.round(v)).replace(/\.00$/, ''));
        $$('.rd-ring', desk).forEach(r => DashFx.ring(r, +r.dataset.p));
      }
    }
  };
  global.RoleDash = RoleDash;
})(window);
