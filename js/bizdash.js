/* BlitzBook web portal - the business overview of a company's home screen, and the effects of a dashboard.

   BizDash   the home screen of the owner and the admins of the company it is turned on for (WHO: Wellexsa) opens
             with Business overview, drawn from the books that are open: the sales of a period and how they stand
             against the period before, the invoices, what customers still owe and what is owed to suppliers; the
             sales of the last twelve months, a column of dots a month; the receivables by age; the customers and
             the products that sold most; and Needs you, the invoices longest unpaid and the bills overdue. One
             choice of period above narrows the figures and the two lists; the outstanding is as it stands today.
             Every diagram has its table, and a mark says what it is on hover and on keyboard focus (Tip).
             It replaces At a glance there, which says less of the same.
   DashFx    the effects of a dashboard. The entrance (play): its parts come up one after another and settle,
             those further down the page as they are scrolled to; its bars and columns grow, its figures count
             up, a ring fills (ring). Once, when the dashboard is first drawn: not on a filter. And under the
             mouse (more): a card leans towards the pointer with a light that follows it (tilt), a glow moves
             under the cards of a surface (spot), a count that waits for somebody beats three times (pulse), a
             sheen passes once over what is to be pressed (sheen). None of it for a reader who asked for less
             motion (prefers-reduced-motion), nor on a screen held still (#view.still); the leaning is the
             mouse's alone, never a finger's. The business overview, the dashboards of a trainer and the
             portfolio of a student (trainfolio.js) use it.

   The colours are its own (.wx): ink on a quiet surface, one accent, chosen apart for the light and the dark
   theme; an amount has one hue, the four ages of a receivable an ordered ramp of one hue (checked for
   colour-blind readers on both surfaces). Text is never in a colour of the data. */
(function (global) {
  'use strict';
  const { esc, num } = U, DAY = 86400000;
  // The companies whose owner and admins have the business overview, by a word of their name
  const WHO = /wellexsa/i;
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const PERIODS = [['m', 'This month'], ['lm', 'Last month'], ['q', 'This quarter'], ['fy', 'This financial year'], ['12', 'Last 12 months']];
  const AGES = ['0 to 30 days', '31 to 60 days', '61 to 90 days', 'Above 90 days'];
  const r2 = (v) => Math.round((num(v) + Number.EPSILON) * 100) / 100;
  // An amount in a few characters, the Indian way: 12.4 L, 3.25 Cr
  const short = (v) => { const a = Math.abs(num(v)), s = v < 0 ? '-' : ''; return s + '₹' + (a >= 1e7 ? (a / 1e7).toFixed(2).replace(/\.?0+$/, '') + ' Cr' : a >= 1e5 ? (a / 1e5).toFixed(2).replace(/\.?0+$/, '') + ' L' : a >= 1e3 ? (a / 1e3).toFixed(1).replace(/\.0$/, '') + 'K' : String(Math.round(a))); };
  const invTotal = (i) => num((i.totals || {}).rounded) || num((i.totals || {}).grand);
  const mAdd = (d, n) => new Date(d.getFullYear(), d.getMonth() + n, 1);

  // ------------------------------------------------------------ the effects
  const CSS_FX = '@keyframes fxIn { from { opacity: 0; transform: perspective(1100px) translate3d(0, 26px, 0) rotateX(11deg) scale(.97); filter: blur(5px); } to { opacity: 1; transform: none; filter: none; } }' +
    '@keyframes fxGrowX { from { transform: scaleX(0); } to { transform: none; } } @keyframes fxGrowY { from { transform: scaleY(0); } to { transform: none; } } @keyframes fxPop { from { opacity: 0; transform: scale(.2); } to { opacity: 1; transform: none; } }' +
    '.fx-in [data-fx] { animation: fxIn .7s cubic-bezier(.2, .8, .2, 1) both; animation-delay: calc(var(--fxi, 0) * 55ms); will-change: transform, opacity; }' +
    '.fx-in [data-fxx] { transform-origin: left center; animation: fxGrowX .9s cubic-bezier(.2, .8, .2, 1) both; animation-delay: calc(var(--fxd, 6) * 55ms); }' +
    '.fx-in [data-fxy] { transform-origin: center bottom; animation: fxGrowY .9s cubic-bezier(.2, .8, .2, 1) both; animation-delay: calc(var(--fxd, 6) * 55ms); }' +
    '.fx-in [data-fxp] { animation: fxPop .34s cubic-bezier(.2, 1.3, .4, 1) both; animation-delay: calc(var(--fxd, 0) * 1ms); }' +
    // (a part further down the page waits, unseen, and comes up when it is scrolled to)
    '.fx-late { opacity: 0; } .fx-rise { animation: fxIn .7s cubic-bezier(.2, .8, .2, 1) both; } .fx-fade { animation: fxFade .35s ease both; } @keyframes fxFade { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }' +
    // (a card leans towards the pointer, with a light that follows it)
    '.fx-tilt { transition: transform .18s ease-out, box-shadow .2s; transform-style: preserve-3d; will-change: transform; } .fx-tilt.fx-glare { position: relative; } .fx-tilt.fx-glare::after { content: ""; position: absolute; inset: 0; border-radius: inherit; pointer-events: none; background: radial-gradient(260px circle at var(--gx, 50%) var(--gy, 50%), rgba(255, 255, 255, .38), transparent 62%); opacity: 0; transition: opacity .25s; } .fx-tilt.fx-glare.fx-over::after { opacity: 1; }' +
    ':root[data-theme="dark"] .fx-tilt.fx-glare::after { background: radial-gradient(260px circle at var(--gx, 50%) var(--gy, 50%), rgba(255, 255, 255, .09), transparent 62%); } .fx-tilt.fx-over { box-shadow: 0 22px 44px -26px rgba(15, 23, 42, .55); }' +
    // (a glow that moves under the cards of a surface)
    '.fx-spot { position: relative; } .fx-spot > * { position: relative; } .fx-spot::before { content: ""; position: absolute; inset: 0; border-radius: inherit; pointer-events: none; background: radial-gradient(460px circle at var(--mx, 50%) var(--my, 0%), var(--fx-glow, rgba(99, 102, 241, .16)), transparent 66%); opacity: 0; transition: opacity .35s; } .fx-spot.fx-over::before { opacity: 1; }' +
    // (a count that waits for somebody beats three times; a sheen passes once over what is to be pressed)
    '@keyframes fxPulse { 0% { box-shadow: 0 0 0 0 var(--fx-ring, rgba(99, 102, 241, .55)); } 70%, 100% { box-shadow: 0 0 0 12px transparent; } } .fx-pulse { animation: fxPulse 1.6s ease-out 1s 3; }' +
    '@keyframes fxSheen { from { left: -60%; } to { left: 130%; } } .fx-sheen { position: relative; overflow: hidden; } .fx-sheen::before { content: ""; position: absolute; top: 0; bottom: 0; left: -60%; width: 42%; pointer-events: none; background: linear-gradient(100deg, transparent, rgba(255, 255, 255, .6), transparent); animation: fxSheen 1.1s ease-in-out 1.3s 1 both; }' +
    '@media (prefers-reduced-motion: reduce) { .fx-in [data-fx], .fx-in [data-fxx], .fx-in [data-fxy], .fx-in [data-fxp], .fx-rise, .fx-fade, .fx-pulse, .fx-sheen::before { animation: none; } .fx-late { opacity: 1; } .fx-tilt { transition: none; } }';
  const DashFx = {
    still() { try { return !global.requestAnimationFrame || global.matchMedia('(prefers-reduced-motion: reduce)').matches || !!($('#view') && $('#view').classList.contains('still')); } catch (e) { return true; } },
    style() { if (document.getElementById('fx-style')) return; const st = document.createElement('style'); st.id = 'fx-style'; st.textContent = CSS_FX; document.head.appendChild(st); },
    /* Plays the entrance of what is inside root. o.parts: the selector of what comes up one after another; o.x and
       o.y: of what grows along and up; o.count: of the figures that count up (a whole number, with a % or not;
       anything else is left as it stands). True when it played. */
    play(root, o) {
      if (!root || this.still()) return false;
      this.style(); o = o || {};
      const all = o.parts ? $$(o.parts, root) : $$('[data-fx]', root), vh = global.innerHeight || 800, later = global.IntersectionObserver ? all.filter(el => el.getBoundingClientRect().top > vh - 40) : [], parts = all.filter(el => !later.includes(el));
      parts.forEach((el, i) => { el.setAttribute('data-fx', ''); el.style.setProperty('--fxi', Math.min(i, 26)); });
      // (what is further down the page comes up as it is scrolled to; after a while, by itself, so that nothing stays unseen)
      if (later.length) {
        const show = (el) => { if (!el.classList.contains('fx-late')) return; el.classList.remove('fx-late'); el.classList.add('fx-rise'); el.addEventListener('animationend', () => el.classList.remove('fx-rise'), { once: true }); };
        const io = new IntersectionObserver((l) => l.forEach(x => { if (x.isIntersecting) { show(x.target); io.unobserve(x.target); } }), { rootMargin: '0px 0px -8% 0px' });
        later.forEach(el => { el.removeAttribute('data-fx'); el.classList.add('fx-late'); io.observe(el); });
        setTimeout(() => { io.disconnect(); later.forEach(el => { el.classList.remove('fx-late'); }); }, 9000);
      }
      const after = Math.min(parts.length, 12);
      if (o.x) $$(o.x, root).forEach(el => { el.setAttribute('data-fxx', ''); el.style.setProperty('--fxd', after); });
      if (o.y) $$(o.y, root).forEach(el => { el.setAttribute('data-fxy', ''); el.style.setProperty('--fxd', after); });
      root.classList.add('fx-in');
      if (o.count) $$(o.count, root).forEach(el => { const m = /^(\d[\d,]*)(%?)$/.exec(el.textContent.trim()); if (m) this.count(el, +m[1].replace(/,/g, ''), (v) => U.indianNumber(Math.round(v)) + m[2]); });
      // (when it is over the marks go, so that nothing of it is left on what the page draws next)
      setTimeout(() => { root.classList.remove('fx-in'); $$('[data-fx], [data-fxx], [data-fxy], [data-fxp]', root).forEach(el => { el.removeAttribute('data-fx'); el.removeAttribute('data-fxx'); el.removeAttribute('data-fxy'); el.removeAttribute('data-fxp'); }); }, 3200);
      return true;
    },
    /* What a dashboard does under the mouse, and once after its entrance. o.tilt: the cards that lean towards the pointer
       with a light on them; o.lean: those that lean without the light (they have a mark of their own there); o.spot: true
       for a glow under the cards of root; o.pulse: the counts that beat; o.sheen: what a sheen passes over. */
    more(root, o) {
      if (!root || this.still()) return false;
      this.style(); o = o || {};
      const fine = (e) => e.pointerType === 'mouse';
      const lean = (el, glare) => { if (el.fxTilt) return; el.fxTilt = true; el.classList.add('fx-tilt'); if (glare) el.classList.add('fx-glare');
        el.addEventListener('pointermove', (e) => { if (!fine(e)) return; const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height, k = Math.min(1, 320 / Math.max(r.width, 1));
          el.classList.add('fx-over'); el.style.transform = 'perspective(900px) rotateX(' + ((0.5 - y) * 7 * k).toFixed(2) + 'deg) rotateY(' + ((x - 0.5) * 9 * k).toFixed(2) + 'deg) translateY(-2px)'; el.style.setProperty('--gx', (x * 100).toFixed(1) + '%'); el.style.setProperty('--gy', (y * 100).toFixed(1) + '%'); });
        el.addEventListener('pointerleave', () => { el.classList.remove('fx-over'); el.style.transform = ''; }); };
      if (o.tilt) $$(o.tilt, root).forEach(el => lean(el, true));
      if (o.lean) $$(o.lean, root).forEach(el => lean(el, false));
      if (o.spot && !root.fxSpot) { root.fxSpot = true; root.classList.add('fx-spot'); root.addEventListener('pointermove', (e) => { if (!fine(e)) return; const r = root.getBoundingClientRect(); root.classList.add('fx-over'); root.style.setProperty('--mx', (e.clientX - r.left) + 'px'); root.style.setProperty('--my', (e.clientY - r.top) + 'px'); }); root.addEventListener('pointerleave', () => root.classList.remove('fx-over')); }
      if (o.pulse) $$(o.pulse, root).forEach(el => { el.classList.add('fx-pulse'); el.addEventListener('animationend', () => el.classList.remove('fx-pulse'), { once: true }); });
      if (o.sheen) $$(o.sheen, root).forEach(el => { el.classList.add('fx-sheen'); setTimeout(() => el.classList.remove('fx-sheen'), 3000); });
      return true;
    },
    // Fills a ring from nothing up to its share (the custom property --p of the element, 0 to 100)
    ring(el, to) {
      if (!el || !(to > 0) || this.still()) return;
      const t0 = performance.now(), dur = 1100, step = (t) => { const p = Math.min(1, (t - t0) / dur); if (!el.isConnected) return; el.style.setProperty('--p', (to * (1 - Math.pow(1 - p, 3))).toFixed(1)); if (p < 1) requestAnimationFrame(step); else el.style.setProperty('--p', to); };
      el.style.setProperty('--p', 0); requestAnimationFrame(step);
    },
    // Rolls a figure from nothing up to its value; the element holds the final words already
    count(el, to, fmt) {
      if (!el || !(to > 0) || this.still()) return;
      const end = el.textContent, t0 = performance.now(), dur = 900;
      const step = (t) => { const p = Math.min(1, (t - t0) / dur); if (!el.isConnected) return; if (p >= 1) { el.textContent = end; return; } el.textContent = fmt(to * (1 - Math.pow(1 - p, 3))); requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }
  };

  // ------------------------------------------------------------ the figures
  // The days a period runs over, [from, to) in ms, and the same span just before it
  function range(p, now) {
    const d = now ? new Date(now) : new Date(), m0 = new Date(d.getFullYear(), d.getMonth(), 1), fm = (Math.min(12, Math.max(1, Math.floor(num(Store.company().fyMonth)) || 4))) - 1;
    const fy = new Date(d.getMonth() < fm ? d.getFullYear() - 1 : d.getFullYear(), fm, 1), q = mAdd(fy, Math.floor(((d.getFullYear() - fy.getFullYear()) * 12 + d.getMonth() - fy.getMonth()) / 3) * 3), end = mAdd(m0, 1);
    const a = p === 'lm' ? mAdd(m0, -1) : p === 'q' ? q : p === 'fy' ? fy : p === '12' ? mAdd(m0, -11) : m0, b = p === 'lm' ? m0 : end, back = p === 'q' ? -3 : p === 'fy' || p === '12' ? -12 : -1;
    // (a period still running is set against as many days of the one before)
    const pa = mAdd(a, back), pb = p === 'lm' ? a : new Date(Math.min(a.getTime(), new Date(d.getFullYear(), d.getMonth() + back, d.getDate() + 1).getTime()));
    return { from: a.getTime(), to: b.getTime(), pfrom: pa.getTime(), pto: Math.max(pa.getTime(), pb.getTime()), label: PERIODS.find(x => x[0] === p)[1] };
  }
  function figures(p, now) {
    p = PERIODS.some(x => x[0] === p) ? p : 'm';
    const at = now || Date.now(), R = range(p, at), invs = Biz.invoices(), inR = (i, a, b) => { const ms = U.dateMs(i.date); return ms >= a && ms < b; };
    const cur = invs.filter(i => inR(i, R.from, R.to)), prev = invs.filter(i => inR(i, R.pfrom, R.pto)), sum = (l) => r2(l.reduce((s, i) => s + invTotal(i), 0));
    const sales = sum(cur), before = sum(prev), delta = before > 0 ? Math.round((sales - before) * 1000 / before) / 10 : null;
    // the last twelve months, the oldest first
    const m0 = new Date(new Date(at).getFullYear(), new Date(at).getMonth(), 1), months = [];
    for (let k = 11; k >= 0; k--) { const a = mAdd(m0, -k), b = mAdd(a, 1), l = invs.filter(i => inR(i, a.getTime(), b.getTime())); months.push({ t: MON[a.getMonth()], y: a.getFullYear(), v: sum(l), n: l.length, now: k === 0 }); }
    const open = Biz.outstanding(at).open, bills = Books.payables(at).open, tot = (l) => r2(l.reduce((s, r) => s + num(r.balance), 0));
    const ages = AGES.map((t, i) => ({ t, v: tot(open.filter(r => r.bucket === i)), n: open.filter(r => r.bucket === i).length }));
    const rank = (map, n) => { const l = Array.from(map, ([k, v]) => ({ t: k, v: r2(v) })).filter(x => x.v > 0).sort((a, b) => b.v - a.v); if (l.length <= n) return l; const rest = l.slice(n - 1); return l.slice(0, n - 1).concat([{ t: 'Others (' + rest.length + ')', v: r2(rest.reduce((s, x) => s + x.v, 0)), other: true }]); };
    const byParty = new Map(), byItem = new Map();
    cur.forEach(i => { const k = Books.partyName((i.buyer || {}).name) || '(cash sale)'; byParty.set(k, (byParty.get(k) || 0) + invTotal(i));
      (i.items || []).forEach(it => { const d = String(it.desc || '').trim(); if (d) byItem.set(d, (byItem.get(d) || 0) + num(it.qty) * num(it.rate)); }); });
    const late = open.filter(r => r.days > 30).sort((a, b) => b.days - a.days || b.balance - a.balance), lateBills = bills.filter(r => r.days > 30).sort((a, b) => b.days - a.days || b.balance - a.balance);
    return { p, R, sales, before, delta, count: cur.length, avg: cur.length ? r2(sales / cur.length) : 0, months, recv: tot(open), recvN: open.length, overdue: tot(late), overdueN: late.length, pay: tot(bills), payN: bills.length, payLate: tot(lateBills), payLateN: lateBills.length, ages,
      customers: rank(byParty, 6), products: rank(byItem, 6), late: late.slice(0, 5), lateBills: lateBills.slice(0, 3) };
  }

  // ------------------------------------------------------------ the screen
  const CSS = '.wx { --fx-glow: rgba(212, 240, 74, .30); --fx-ring: rgba(11, 12, 16, .45); --wx-surface: #F1F2F4; --wx-card: #FFFFFF; --wx-ink: #0B0C10; --wx-ink2: #5B6270; --wx-line: #E3E5E9; --wx-dot: #D9DCE1; --wx-accent: #D4F04A; --wx-on-accent: #0B0C10; --wx-a1: #84b9f3; --wx-a2: #519ced; --wx-a3: #257de0; --wx-a4: #0f4a96; position: relative; margin: 0 0 8px; padding: 18px; border-radius: 26px; background: var(--wx-surface); border: 1px solid var(--wx-line); color: var(--wx-ink); }' +
    ':root[data-theme="dark"] .wx { --fx-glow: rgba(212, 240, 74, .14); --fx-ring: rgba(212, 240, 74, .5); --wx-surface: #0D0F15; --wx-card: #161922; --wx-ink: #F2F3F5; --wx-ink2: #9BA1AD; --wx-line: #252A36; --wx-dot: #2B303C; --wx-accent: #D4F04A; --wx-on-accent: #0B0C10; --wx-a1: #1757ac; --wx-a2: #257de0; --wx-a3: #519ced; --wx-a4: #9dc8f7; }' +
    '.wx-top { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 14px; margin: 0 2px 14px; } .wx-top h3 { margin: 0; font-size: 19px; font-weight: 800; letter-spacing: -.3px; color: var(--wx-ink); } .wx-top .sub { font-size: 12.5px; color: var(--wx-ink2); }' +
    '.wx-seg { margin-left: auto; display: inline-flex; flex-wrap: wrap; gap: 2px; padding: 3px; border-radius: 999px; background: var(--wx-card); border: 1px solid var(--wx-line); } .wx-seg button { border: 0; background: none; font: inherit; font-size: 12.5px; font-weight: 700; color: var(--wx-ink2); padding: 6px 12px; border-radius: 999px; cursor: pointer; } .wx-seg button:hover { color: var(--wx-ink); } .wx-seg button[aria-pressed="true"] { background: var(--wx-ink); color: var(--wx-card); }' +
    '.wx-grid { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: 12px; } .wx-c { min-width: 0; margin: 0; padding: 16px; border-radius: 18px; background: var(--wx-card); border: 1px solid var(--wx-line); } .wx-c.s8 { grid-column: span 8; } .wx-c.s4 { grid-column: span 4; } .wx-c.s6 { grid-column: span 6; } .wx-c.s3 { grid-column: span 3; } .wx-c.s12 { grid-column: span 12; } @media (min-width: 1101px) { .wx-c.r2 { grid-row: span 2; } }' +
    /* Customise: the twelve columns of the grid show, and every card has its handle and its buttons */
    '.wx-edit .wx-grid { border-radius: 18px; background-image: repeating-linear-gradient(to right, var(--wx-dot) 0 1px, transparent 1px calc((100% + 12px) / 12)); } .wx-edit .wx-c { position: relative; padding-top: 50px; border-style: dashed; border-color: var(--wx-ink2); cursor: default; text-align: left; } .wx-c.wx-drag { opacity: .55; pointer-events: none; }' +
    '.wx-tools { position: absolute; top: 9px; left: 9px; right: 9px; z-index: 3; display: flex; align-items: center; gap: 5px; } .wx-tools span { display: inline-flex; align-items: center; justify-content: center; min-width: 30px; height: 30px; padding: 0 8px; border-radius: 9px; border: 1px solid var(--wx-line); background: var(--wx-surface); color: var(--wx-ink); font-size: 13px; font-weight: 800; line-height: 1; cursor: pointer; user-select: none; -webkit-user-select: none; } .wx-tools span:hover { border-color: var(--wx-ink2); } .wx-tools .wx-grip { margin-right: auto; cursor: grab; touch-action: none; } .wx-tools .wx-sz { border: 0; background: none; cursor: default; color: var(--wx-ink2); font-weight: 700; min-width: 0; padding: 0 2px; } .wx-tools .off { opacity: .35; pointer-events: none; }' +
    '.wx-c { container-type: inline-size; } .wx-tools { flex-wrap: wrap; }' +
    '.wx-edit .wx-c { padding-top: 54px; } @container (max-width: 300px) { .wx-tools .wx-sz { display: none; } }' +
    '.wx-how { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; margin: 0 2px 12px; font-size: 12.5px; color: var(--wx-ink2); } .wx-how .sp { margin-left: auto; display: inline-flex; flex-wrap: wrap; gap: 8px; } .wx-top .wx-seg + .wx-btn { margin-left: 0; }' +
    '.wx-k { font-size: 11.5px; font-weight: 800; text-transform: uppercase; letter-spacing: .7px; color: var(--wx-ink2); } .wx-cap { margin: 0 0 12px; } .wx-cap b { display: block; font-size: 14.5px; font-weight: 800; color: var(--wx-ink); } .wx-cap span { font-size: 12.5px; color: var(--wx-ink2); }' +
    '.wx-hero { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 6px 14px; margin: 6px 0 4px; } .wx-big { font-size: clamp(38px, 5.2vw, 62px); line-height: 1; font-weight: 300; letter-spacing: -1.5px; color: var(--wx-ink); } .wx-chip { display: inline-flex; align-items: center; gap: 5px; padding: 4px 10px; border-radius: 999px; font-size: 12.5px; font-weight: 800; border: 1px solid var(--wx-line); color: var(--wx-ink); white-space: nowrap; } .wx-chip.up { background: var(--wx-accent); border-color: var(--wx-accent); color: var(--wx-on-accent); }' +
    '.wx-s { font-size: 12.5px; line-height: 1.5; color: var(--wx-ink2); } .wx-s b { color: var(--wx-ink); } .wx-v { margin: 6px 0 2px; font-size: 26px; line-height: 1.15; font-weight: 700; letter-spacing: -.5px; color: var(--wx-ink); overflow-wrap: anywhere; } .wx-tap { cursor: pointer; text-align: left; font: inherit; color: inherit; transition: transform .2s, box-shadow .2s; } .wx-tap:hover, .wx-tap:focus-visible { transform: translateY(-3px); box-shadow: 0 18px 34px -22px var(--wx-ink); outline: none; }' +
    // (the sales of twelve months: a column of ten dots a month, as many filled as its share of the best month)
    '.wx-dots { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: 4px; margin-top: 14px; } .wx-col { display: flex; flex-direction: column; align-items: center; gap: 3px; min-width: 0; padding: 4px 0 0; border-radius: 8px; outline-offset: 2px; } .wx-col .top { height: 20px; display: flex; align-items: flex-end; font-size: 11px; font-weight: 700; color: var(--wx-ink); white-space: nowrap; } .wx-col .top .now { padding: 1px 6px; border-radius: 6px; background: var(--wx-accent); color: var(--wx-on-accent); }' +
    '.wx-col .stack { display: flex; flex-direction: column-reverse; gap: 3px; } .wx-col i { display: block; width: 9px; height: 9px; border-radius: 50%; background: var(--wx-dot); } .wx-col i.on { background: var(--wx-ink); } .wx-col .stack { transition: transform .2s; } .wx-col:hover .stack, .wx-col:focus-visible .stack { transform: translateY(-3px); } .wx-col:hover i.on, .wx-col:focus-visible i.on { opacity: .72; } .wx-col .x { margin-top: 3px; font-size: 11px; color: var(--wx-ink2); } .wx-col .x b { color: var(--wx-ink); }' +
    '.wx-age { display: flex; gap: 2px; height: 28px; } .wx-age > span { min-width: 4px; border-radius: 4px; display: flex; align-items: center; padding: 0 8px; font-size: 12px; font-weight: 700; white-space: nowrap; outline-offset: 2px; } .wx-age .a1 { background: var(--wx-a1); color: #0b0b0b; } .wx-age .a2 { background: var(--wx-a2); color: #0b0b0b; } .wx-age .a3 { background: var(--wx-a3); color: #fff; } .wx-age .a4 { background: var(--wx-a4); color: #fff; }' +
    ':root[data-theme="dark"] .wx-age .a1, :root[data-theme="dark"] .wx-age .a2 { color: #fff; } :root[data-theme="dark"] .wx-age .a3, :root[data-theme="dark"] .wx-age .a4 { color: #0b0b0b; } .wx-age > span:hover { filter: brightness(1.1); }' +
    '.wx-leg { display: flex; flex-wrap: wrap; gap: 6px 14px; margin-top: 10px; font-size: 12.5px; color: var(--wx-ink2); } .wx-leg span { display: inline-flex; align-items: center; gap: 6px; } .wx-leg i { width: 10px; height: 10px; border-radius: 3px; flex: none; } .wx-leg .a1 { background: var(--wx-a1); } .wx-leg .a2 { background: var(--wx-a2); } .wx-leg .a3 { background: var(--wx-a3); } .wx-leg .a4 { background: var(--wx-a4); }' +
    '.wx-bars { display: grid; gap: 9px; } .wx-bar { display: grid; grid-template-columns: minmax(90px, 40%) minmax(40px, 1fr) auto; gap: 10px; align-items: center; font-size: 12.5px; border-radius: 6px; outline-offset: 2px; } .wx-bar .t { color: var(--wx-ink); font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .wx-bar .tr { display: block; height: 10px; border-left: 1px solid var(--wx-line); } .wx-bar .tr i { display: block; height: 100%; border-radius: 0 4px 4px 0; background: var(--wx-ink); } .wx-bar.other .tr i { background: var(--wx-ink2); } .wx-bar:hover .tr i { opacity: .72; } .wx-bar .c { color: var(--wx-ink); font-weight: 700; white-space: nowrap; font-variant-numeric: tabular-nums; }' +
    '.wx-need { display: grid; gap: 8px; } .wx-row { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 14px; border: 1px solid var(--wx-line); background: var(--wx-surface); } .wx-row .n { flex: none; min-width: 46px; padding: 4px 8px; border-radius: 10px; background: var(--wx-ink); color: var(--wx-card); font-size: 12px; font-weight: 800; text-align: center; } .wx-row .tx { flex: 1; min-width: 0; display: flex; flex-direction: column; font-size: 12px; color: var(--wx-ink2); } .wx-row .tx b { font-size: 13px; color: var(--wx-ink); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .wx-row .amt { font-size: 13px; font-weight: 800; color: var(--wx-ink); white-space: nowrap; }' +
    '.wx-btn { border: 0; cursor: pointer; font: inherit; font-size: 12.5px; font-weight: 800; padding: 7px 13px; border-radius: 999px; background: var(--wx-ink); color: var(--wx-card); white-space: nowrap; } .wx-btn.ghost { background: none; color: var(--wx-ink); border: 1px solid var(--wx-line); } .wx-btn:hover { opacity: .86; } .wx-links { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }' +
    '.wx-tv { margin-top: 12px; font-size: 12.5px; } .wx-tv summary { cursor: pointer; color: var(--wx-ink2); font-weight: 600; width: max-content; } .wx-tv table { width: 100%; margin-top: 8px; border-collapse: collapse; } .wx-tv th, .wx-tv td { padding: 5px 6px; border-bottom: 1px solid var(--wx-line); text-align: left; color: var(--wx-ink); } .wx-tv th { color: var(--wx-ink2); font-weight: 700; } .wx-tv .num { text-align: right; font-variant-numeric: tabular-nums; }' +
    '.wx-empty { padding: 18px 8px; text-align: center; font-size: 13px; color: var(--wx-ink2); }' +
    '@media (max-width: 1100px) { .wx-c.s8, .wx-c.s4, .wx-c.s6 { grid-column: span 12; } .wx-c.s3 { grid-column: span 6; } } @media (max-width: 640px) { .wx { padding: 12px; border-radius: 20px; } .wx-c.s3 { grid-column: span 12; } .wx-seg { margin-left: 0; } .wx-col i { width: 6px; height: 6px; } .wx-col .top { font-size: 9.5px; } .wx-col .x { font-size: 9.5px; } .wx-bar { grid-template-columns: 1fr auto; } .wx-bar .t { grid-column: 1 / -1; } }' +
    '@container (max-width: 470px) { .wx-row { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 6px 10px; } .wx-row .tx b, .wx-row .tx span { white-space: normal; overflow-wrap: anywhere; } .wx-row .amt, .wx-row .wx-btn { grid-column: 1 / -1; } .wx-row .wx-btn { justify-self: start; } .wx-bar { grid-template-columns: minmax(0, 1fr) auto; } .wx-bar .t { grid-column: 1 / -1; white-space: normal; overflow-wrap: anywhere; } .wx-big { font-size: clamp(20px, 12.5cqw, 40px); letter-spacing: -1px; white-space: nowrap; } .wx-chip { white-space: normal; } .wx-col i { width: 6px; height: 6px; } .wx-col .top, .wx-col .x { font-size: 9.5px; } .wx-age > span { padding: 0 4px; font-size: 11px; overflow: hidden; } .wx-cap span { display: block; } }' +
    '@container (max-width: 300px) { .wx-v { font-size: clamp(16px, 9cqw, 22px); } .wx-row { padding: 8px; } .wx-row .wx-btn { justify-self: stretch; } .wx-col { gap: 2px; } .wx-col i { width: 4px; height: 4px; } .wx-col .top { visibility: hidden; height: 4px; } .wx-col .x { font-size: 8px; letter-spacing: -.4px; } .wx-tv table { font-size: 11.5px; } }' +
    '@media (prefers-reduced-motion: reduce) { .wx-tap { transition: none; } }';
  function style() { if (document.getElementById('wx-style')) return; const st = document.createElement('style'); st.id = 'wx-style'; st.textContent = CSS; document.head.appendChild(st); }
  const tv = (heads, rows) => '<details class="wx-tv"><summary>Table</summary><table><thead><tr>' + heads.map((h, i) => '<th' + (i ? ' class="num"' : '') + '>' + esc(h) + '</th>').join('') + '</tr></thead><tbody>' + rows.map(r => '<tr>' + r.map((v, i) => '<td' + (i ? ' class="num"' : '') + '>' + esc(v) + '</td>').join('') + '</tr>').join('') + '</tbody></table></details>';
  const cap = (t, s) => '<figcaption class="wx-cap"><b>' + esc(t) + '</b><span>' + esc(s) + '</span></figcaption>';
  const bars = (l, unit) => { const max = Math.max(1, Math.max.apply(null, l.map(x => x.v))); return '<div class="wx-bars">' + l.map(x => '<div class="wx-bar' + (x.other ? ' other' : '') + '" tabindex="0" data-tip="' + esc(x.t + ': ' + U.money(x.v) + ' ' + unit) + '"><span class="t">' + esc(x.t) + '</span><span class="tr"><i style="width:' + (x.v * 100 / max) + '%"></i></span><span class="c">' + esc(short(x.v)) + '</span></div>').join('') + '</div>'; };

  const BizDash = {
    WHO, figures, range, short,
    // What the dashboard of a role (roledash.js) draws with
    _: { tv, style },
    // Whether the home screen of this login has the business overview: the owner and the admins of a company it is turned on
    // for, and a role of the books that reads the Sales Report there (a General Manager, Finance)
    on() { try { return !(App.student && App.student()) && WHO.test(String(Store.company().name || '') + ' ' + String((Companies.current() || {}).name || '')) && ['owner', 'admin', 'accountant'].includes(Companies.role()) && Companies.mayOpen('salesReport'); } catch (e) { return false; } },
    period() { const p = Store.get('wx_period', 'm'); return PERIODS.some(x => x[0] === p) ? p : 'm'; },
    /* The cards of the grid can be arranged by the login (Customise, beside the period): moved by their handle, made
       narrower or wider (a quarter, a third, half, two thirds or the whole of the twelve columns), a row or two rows
       high, and taken off (Hidden brings them back). Kept for this login on this device, like the order of the tiles
       ('wx_layout': { order, w, h, hide }); the heading with the period is not part of the grid and stays. On a narrow
       screen the cards stand one under the other in that order. */
    CARDS: { wxSales: [8, 2, 'Sales'], wxRecv: [4, 1, 'Outstanding from customers'], wxPay: [4, 1, 'Payable to suppliers'], wxAge: [6, 1, 'Receivables by age'], wxNeed: [6, 1, 'Needs you'], wxCust: [6, 1, 'Customers who bought most'], wxProd: [6, 1, 'Products that sold most'] },
    WIDTHS: [3, 4, 6, 8, 12], editing: false,
    layout() {
      const ids = Object.keys(this.CARDS), s = Store.get('wx_layout', null) || {}, w = {}, h = {};
      const order = (Array.isArray(s.order) ? s.order.filter((k, i, a) => ids.includes(k) && a.indexOf(k) === i) : []); ids.forEach(k => { if (!order.includes(k)) order.push(k); });
      ids.forEach(k => { const d = this.CARDS[k]; w[k] = this.WIDTHS.includes(+(s.w || {})[k]) ? +s.w[k] : d[0]; h[k] = [1, 2].includes(+(s.h || {})[k]) ? +s.h[k] : d[1]; });
      return { order, w, h, hide: (Array.isArray(s.hide) ? s.hide : []).filter(k => ids.includes(k)), own: !!(s.order || s.w || s.h || s.hide) };
    },
    saveLayout(l) { Store.set('wx_layout', l ? { order: l.order, w: l.w, h: l.h, hide: l.hide } : null, true); },
    html() { style(); return '<div class="wx' + (this.editing ? ' wx-edit' : '') + '" id="wxDash">' + this.inner(this.period()) + '</div>'; },
    inner(p) {
      const f = figures(p), co = Store.company().name || 'Business', none = !Biz.invoices().length && !f.payN, L = this.layout(), sz = (id) => 's' + L.w[id] + (L.h[id] === 2 ? ' r2' : '') + '" data-card="' + id;
      const top = '<div class="wx-top" data-fx><div><h3>Business overview</h3><div class="sub">' + esc(co) + ' · sales with tax, from the books that are open</div></div><div class="wx-seg" id="wxPeriod" role="group" aria-label="Period">' + PERIODS.map(x => '<button type="button" data-wxp="' + x[0] + '" aria-pressed="' + (x[0] === f.p) + '">' + x[1] + '</button>').join('') + '</div>' + (none ? '' : '<button type="button" class="wx-btn' + (this.editing ? '' : ' ghost') + '" id="wxEdit" title="Move the cards, change their size, take one off">' + (this.editing ? 'Done' : 'Customise') + '</button>') + '</div>' +
        (this.editing && !none ? '<div class="wx-how" id="wxHow"><span>Drag a card by <b>⠿ Move</b>. <b>−</b> and <b>+</b> make it narrower or wider, <b>↕</b> one or two rows high, <b>×</b> takes it off. Kept for your login on this device.</span><span class="sp">' + (L.hide.length ? '<button type="button" class="wx-btn ghost" id="wxHidden">Hidden (' + L.hide.length + ')</button>' : '') + (L.own ? '<button type="button" class="wx-btn ghost" id="wxReset">Reset layout</button>' : '') + '</span></div>' : '');
      if (none) return top + '<div class="wx-c wx-empty" id="wxNone" data-fx>Nothing is in the books yet. Raise the first invoice, and this screen shows the sales, what is outstanding and who buys the most.<div class="wx-links" style="justify-content:center"><button class="wx-btn" data-wxgo="invoice">New Invoice</button></div></div>';
      const best = Math.max(1, Math.max.apply(null, f.months.map(m => m.v))), peak = f.months.reduce((a, m) => m.v > a.v ? m : a, f.months[0]);
      const chip = f.delta == null ? '<span class="wx-chip" id="wxDelta">No sales in the period before</span>' : '<span class="wx-chip' + (f.delta >= 0 ? ' up' : '') + '" id="wxDelta">' + (f.delta >= 0 ? '▲ ' : '▼ ') + Math.abs(f.delta) + '% against the period before</span>';
      const sales = '<figure class="wx-c ' + sz('wxSales') + '" id="wxSales" data-fx><div class="wx-k">Sales · ' + esc(f.R.label) + '</div><div class="wx-hero"><span class="wx-big" id="wxBig">' + esc(U.money(f.sales).replace(/\.00$/, '')) + '</span>' + chip + '</div>' +
        '<div class="wx-s"><b id="wxCount">' + f.count + '</b> invoice' + (f.count === 1 ? '' : 's') + ' · average <b>' + esc(short(f.avg)) + '</b> · the period before <b>' + esc(short(f.before)) + '</b></div>' +
        '<div class="wx-dots" id="wxDots" role="img" aria-label="Sales of the last twelve months">' + f.months.map((m, c) => { const on = m.v > 0 ? Math.max(1, Math.round(m.v * 10 / best)) : 0, lab = m.now ? '<span class="now">' + esc(short(m.v)) + '</span>' : m === peak && m.v > 0 ? esc(short(m.v)) : '';
          return '<div class="wx-col" tabindex="0" data-tip="' + esc(m.t + ' ' + m.y + ': ' + U.money(m.v) + ' · ' + m.n + ' invoice' + (m.n === 1 ? '' : 's')) + '"><span class="top">' + lab + '</span><span class="stack">' + Array.from({ length: 10 }, (x, r) => '<i' + (r < on ? ' class="on" data-fxp style="--fxd:' + (420 + c * 45 + r * 28) + '"' : '') + '></i>').join('') + '</span><span class="x">' + (m.now ? '<b>' + m.t + '</b>' : m.t) + '</span></div>'; }).join('') + '</div>' +
        '<div class="wx-s" style="margin-top:8px">The last twelve months, a dot a tenth of the best month (' + esc(peak.t + ' ' + peak.y) + ').</div>' + tv(['Month', 'Sales', 'Invoices'], f.months.map(m => [m.t + ' ' + m.y, U.money(m.v), m.n])) + '</figure>';
      const tile = (id, k, v, s, go) => '<button type="button" class="wx-c wx-tap ' + sz(id) + '" id="' + id + '" data-wxgo="' + go + '" data-fx><div class="wx-k">' + esc(k) + '</div><div class="wx-v">' + esc(v) + '</div><div class="wx-s">' + s + '</div></button>';
      const parts = {}; parts.wxRecv =
        tile('wxRecv', 'Outstanding from customers', U.money(f.recv), f.recvN ? 'On <b>' + f.recvN + '</b> invoice' + (f.recvN === 1 ? '' : 's') + ', as on today · <b>' + esc(short(f.overdue)) + '</b> older than 30 days' : 'Nothing is due on credit invoices', 'aging'); parts.wxPay =
        tile('wxPay', 'Payable to suppliers', U.money(f.pay), f.payN ? 'On <b>' + f.payN + '</b> bill' + (f.payN === 1 ? '' : 's') + ' · <b>' + esc(short(f.payLate)) + '</b> older than 30 days' : 'Nothing is owed on credit purchases', 'payables');
      const aged = f.ages.filter(a => a.v > 0);
      const age = '<figure class="wx-c ' + sz('wxAge') + '" id="wxAge" data-fx>' + cap('Receivables by age', f.recv > 0 ? U.money(f.recv) + ' outstanding, by the days since the invoice' : 'What customers owe, by the days since the invoice') +
        (f.recv > 0 ? '<div class="wx-age" role="img" aria-label="' + esc(aged.map(a => a.t + ' ' + short(a.v)).join(', ')) + '" data-fxx>' + f.ages.map((a, i) => a.v > 0 ? '<span class="a' + (i + 1) + '" style="flex:' + a.v + ' 1 0" tabindex="0" data-tip="' + esc(a.t + ': ' + U.money(a.v) + ' on ' + a.n + ' invoice' + (a.n === 1 ? '' : 's') + ' · ' + Math.round(a.v * 100 / f.recv) + '%') + '">' + (a.v / f.recv >= 0.16 ? esc(short(a.v)) : '') + '</span>' : '').join('') + '</div>' +
          '<div class="wx-leg">' + f.ages.map((a, i) => a.v > 0 ? '<span><i class="a' + (i + 1) + '"></i>' + esc(a.t) + '</span>' : '').join('') + '</div>' + tv(['Age', 'Outstanding', 'Invoices'], f.ages.map(a => [a.t, U.money(a.v), a.n]))
          : '<div class="wx-empty">Nothing is outstanding.</div>') + '</figure>';
      const need = '<div class="wx-c ' + sz('wxNeed') + '" id="wxNeed" data-fx><div class="wx-cap"><b>Needs you</b><span>The invoices longest unpaid, and the bills overdue</span></div>' +
        (f.late.length || f.lateBills.length ? '<div class="wx-need">' + f.late.map(r => '<div class="wx-row" data-need="recv"><span class="n">' + r.days + ' d</span><span class="tx"><b>' + esc(r.party) + '</b><span>Invoice ' + esc(r.no) + ' of ' + esc(r.date) + '</span></span><span class="amt">' + esc(U.money(r.balance)) + '</span><button class="wx-btn" data-wxgo="aging">Collect</button></div>').join('') +
          f.lateBills.map(r => '<div class="wx-row" data-need="pay"><span class="n">' + r.days + ' d</span><span class="tx"><b>' + esc(r.party) + '</b><span>Bill ' + esc(r.no) + ' of ' + esc(r.date) + ', to pay</span></span><span class="amt">' + esc(U.money(r.balance)) + '</span><button class="wx-btn ghost" data-wxgo="payables">Pay</button></div>').join('') + '</div>'
          : '<div class="wx-empty" id="wxNoNeed">Nothing is older than 30 days: no invoice to chase, no bill overdue.</div>') + '</div>';
      const list = (id, t, s, l, unit, heads) => '<figure class="wx-c ' + sz(id) + '" id="' + id + '" data-fx>' + cap(t, s) + (l.length ? bars(l, unit) + tv(heads, l.map(x => [x.t, U.money(x.v)])) : '<div class="wx-empty">No sales in this period.</div>') + '</figure>';
      Object.assign(parts, { wxSales: sales, wxAge: age, wxNeed: need, wxCust: list('wxCust', 'Customers who bought most', f.R.label + ', by the value invoiced', f.customers, 'invoiced', ['Customer', 'Invoiced']), wxProd: list('wxProd', 'Products that sold most', f.R.label + ', by quantity × rate, before tax', f.products, 'sold', ['Product', 'Sold']) });
      return top + '<div class="wx-grid" id="wxGrid">' + L.order.filter(k => !L.hide.includes(k)).map(k => parts[k]).join('') + '</div>' +
        '<div class="wx-links" data-fx><button class="wx-btn" data-wxgo="salesReport">Sales Report</button><button class="wx-btn ghost" data-wxgo="aging">Outstanding &amp; Ageing</button><button class="wx-btn ghost" data-wxgo="payables">Supplier Outstanding</button><button class="wx-btn ghost" data-wxgo="invoice">New Invoice</button></div>';
    },
    // Customise is on: the cards do not open anything; each has its handle and its buttons
    customise(box, redraw) {
      const grid = $('#wxGrid', box), W = this.WIDTHS, cards = () => Array.from(grid.children).filter(c => c.dataset.card), L = this.layout();
      const tool = (act, text, tip, off) => '<span role="button" tabindex="0" data-act="' + act + '" title="' + tip + '" aria-label="' + tip + '"' + (off ? ' class="off"' : '') + '>' + text + '</span>';
      cards().forEach(c => { const k = c.dataset.card, i = W.indexOf(L.w[k]); c.removeAttribute('data-wxgo');
        c.insertAdjacentHTML('afterbegin', '<span class="wx-tools"><span class="wx-grip" title="Drag to move" aria-label="Move ' + esc(this.CARDS[k][2]) + '">⠿ Move</span><span class="wx-sz">' + L.w[k] + '/12</span>' + tool('narrow', '−', 'Narrower', i <= 0) + tool('wide', '+', 'Wider', i >= W.length - 1) + tool('tall', '↕', L.h[k] === 2 ? 'One row high' : 'Two rows high') + tool('hide', '×', 'Take off the dashboard') + '</span>'); });
      const act = (k, a) => { const l = this.layout(), i = W.indexOf(l.w[k]);
        if (a === 'narrow' && i > 0) l.w[k] = W[i - 1]; else if (a === 'wide' && i < W.length - 1) l.w[k] = W[i + 1]; else if (a === 'tall') l.h[k] = l.h[k] === 2 ? 1 : 2; else if (a === 'hide') { l.hide.push(k); UI.toast(this.CARDS[k][2] + ' taken off · Hidden brings it back', 3500); } else return;
        this.saveLayout(l); redraw(); };
      grid.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); const t = e.target.closest('[data-act]'), c = e.target.closest('[data-card]'); if (t && c) act(c.dataset.card, t.dataset.act); }, true);
      grid.addEventListener('keydown', e => { const t = e.target.closest && e.target.closest('[data-act]'); if (t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); act(t.closest('[data-card]').dataset.card, t.dataset.act); } });
      // (held near the top or the foot of the window, the page scrolls under the card that is dragged)
      let drag = null, moved = false, at = null, roll = 0;
      const place = () => { if (!drag || !at) return; const over = document.elementFromPoint(at.x, at.y), t = over && over.closest('[data-card]'); if (!t || t === drag || t.parentNode !== grid) return; const kids = cards(); if (kids.indexOf(drag) < kids.indexOf(t)) t.after(drag); else t.before(drag); moved = true; };
      const rolling = () => { if (!drag || !at) return; const dy = at.y < 90 ? -18 : at.y > window.innerHeight - 90 ? 18 : 0; if (dy) { window.scrollBy(0, dy); place(); } };
      grid.addEventListener('pointerdown', e => { const g = e.target.closest('.wx-grip'); if (!g || e.button) return; drag = g.closest('[data-card]'); moved = false; at = { x: e.clientX, y: e.clientY }; drag.classList.add('wx-drag'); clearInterval(roll); roll = setInterval(rolling, 30); try { grid.setPointerCapture(e.pointerId); } catch (x) { /* not needed */ } e.preventDefault(); });
      grid.addEventListener('pointermove', e => { if (!drag) return; e.preventDefault(); at = { x: e.clientX, y: e.clientY }; place(); });
      const drop = () => { clearInterval(roll); if (!drag) return; drag.classList.remove('wx-drag'); drag = null; if (!moved) return; const l = this.layout(), now = cards().map(c => c.dataset.card); l.order = now.concat(l.order.filter(k => !now.includes(k))); this.saveLayout(l); if (!$('#wxReset', box)) redraw(); };
      grid.addEventListener('pointerup', drop); grid.addEventListener('pointercancel', drop);
      if ($('#wxReset', box)) $('#wxReset', box).onclick = () => { this.saveLayout(null); redraw(); UI.toast('The standard layout is back'); };
      if ($('#wxHidden', box)) $('#wxHidden', box).onclick = () => { const l = this.layout(), names = l.hide.map(k => this.CARDS[k][2]); UI.menu('Bring back to the dashboard', names.concat(names.length > 1 ? ['Bring back all'] : []), (i) => { const l2 = this.layout(); l2.hide = i < names.length ? l2.hide.filter(k => k !== l.hide[i]) : []; this.saveLayout(l2); redraw(); }); };
      $$('[data-wxp]', box).forEach(b => b.onclick = () => { Store.set('wx_period', b.dataset.wxp, true); redraw(); });
    },
    wire(root, quiet) {
      const box = $('#wxDash', root); if (!box) return;
      const redraw = () => { box.classList.remove('fx-in'); box.classList.toggle('wx-edit', this.editing); box.innerHTML = this.inner(this.period()); this.wire(root, true); };
      if ($('#wxEdit', box)) $('#wxEdit', box).onclick = () => { this.editing = !this.editing; redraw(); };
      if (this.editing && $('#wxGrid', box)) return this.customise(box, redraw);
      $$('[data-wxgo]', box).forEach(b => b.onclick = () => { const k = b.dataset.wxgo; if (Companies.mayOpen(k)) App.go(k); else UI.toast('Your role in this company does not open this screen'); });
      // (another period: what it shows comes in softly, and the figure counts up again)
      $$('[data-wxp]', box).forEach(b => b.onclick = () => { Store.set('wx_period', b.dataset.wxp, true); box.classList.remove('fx-in'); box.innerHTML = this.inner(b.dataset.wxp); this.wire(root, true);
        if (!DashFx.still()) { const g = $('.wx-grid', box), f = figures(b.dataset.wxp); if (g) { g.classList.add('fx-fade'); g.addEventListener('animationend', () => g.classList.remove('fx-fade'), { once: true }); } DashFx.count($('#wxBig', box), f.sales, (v) => U.money(Math.round(v)).replace(/\.00$/, '')); } });
      DashFx.more(box, { spot: true, tilt: '.wx-c', pulse: quiet ? '' : '#wxNeed .wx-row:first-child .n', sheen: quiet ? '' : '.wx-chip.up, .wx-links .wx-btn:first-child' });
      // (the entrance plays when the screen is first drawn, not when the period is changed)
      if (!quiet && DashFx.play(box, { x: '.wx-bar .tr i' })) { const f = figures(this.period()); DashFx.count($('#wxBig', box), f.sales, (v) => U.money(Math.round(v)).replace(/\.00$/, '')); DashFx.count($('#wxCount', box), f.count, (v) => String(Math.round(v))); }
    }
  };
  global.BizDash = BizDash; global.DashFx = DashFx;
})(window);
