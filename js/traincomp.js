/* BlitzBook web portal - Training: the returns of a composition taxpayer. Practice only, like the rest of the group
   (training.js). A registration with Option For Composition files these in place of GSTR-1 and GSTR-3B:

   CMP-08   the statement of a quarter, with the tax paid in cash, by the 18th of the month after it. Table 3 as it
            stands from 1 November 2026 (Notification 05/2026-Central Tax): goods, services, and apart from them the
            services supplied through an e-commerce operator who pays the tax under section 9(5); then reverse charge.
            Late payment has interest of 18% a year and no late fee. Filed in the order of the quarters.
   GSTR-4   the return of the financial year, by 30 June after it, when every CMP-08 of the year is filed. Table 4 the
            inward supplies, table 5 what the CMP-08s declared, table 6 the outward supplies of the year, table 8 the
            balance. Tax paid in CMP-08 above that of table 6 is the negative liability: the next CMP-08 takes it off.

   CMP-02   the option for the levy by a registered person, filed before the financial year begins and good from 1 April.
            In the practice it is taken as filed in time for the year that runs, while no return of that year is filed.
            The credit on stock is then paid back in Form GST ITC-03 (trainitc.js).
   CMP-04   the withdrawal from the levy, as amended from 1 November 2026: within 7 days of the day the turnover crossed
            the limit or another condition failed, or of one's own will. From that date the registration is a regular
            one (tax invoices, GSTR-1 and GSTR-3B); the part of the quarter and of the year before it is still filed in
            CMP-08 and GSTR-4. It holds for every registration of the PAN (section 10(2), rule 6(7)).

   Kept with the returns: <GSTIN>.Q<year><quarter 1-4>.CMP08 and <GSTIN>.A<year>.4. */
(function (global) {
  'use strict';
  const { r2, uid, fmtD, load, save, fieldsHtml, fieldsRead, fieldsBad, otp, frame, go, card, kvs, table, MONTHS, TAXK, TAXL, zero4, add4, approved, regByGstin, fpOf, fpLabel, fpOrd, homeOf, bizOf, periodsBefore, newArn, fyText, isCancelled, regOf, addrOf, pendingAmend, follow, spell } = Training.kit;
  const { esc, num } = U, money = U.money, DAY = 86400000;

  // The categories of section 10: [key, words, rate % (Central and State tax together), on taxable supplies alone]
  const CATS = [['MFR', 'Manufacturer of goods: section 10(1)(a)', 1, false], ['TRD', 'Trader of goods: section 10(1)(c)', 1, true], ['RST', 'Restaurant service: section 10(1)(b)', 5, false], ['SRV', 'Person eligible under section 10(2A): services, or goods and services', 6, false]];
  const catOf = (reg) => CATS.find(c => c[0] === (bizOf(reg).compCat || (reg.cmp04 || {}).cat)) || null;
  const SMALL = ['05', '11', '12', '13', '14', '15', '16', '17'];                 // ₹75 lakh instead of ₹1.5 crore
  const limitFor = (cat, reg) => cat === 'SRV' ? 5000000 : SMALL.includes(homeOf(reg)) ? 7500000 : 15000000, limitOf = (reg) => limitFor((catOf(reg) || [])[0], reg);

  // ------------------------------------------------------------ quarters and years
  const QN = ['', 'Quarter 1 (Apr - Jun)', 'Quarter 2 (Jul - Sep)', 'Quarter 3 (Oct - Dec)', 'Quarter 4 (Jan - Mar)'], qText = (x) => QN[x.q].slice(0, 9) + ' of ' + fyText(x.fy);
  const qOf = (fp) => { const m = +fp.slice(0, 2), y = +fp.slice(2); return m >= 4 ? { fy: y, q: Math.floor((m - 4) / 3) + 1 } : { fy: y - 1, q: 4 }; };
  const qEnd = (x) => new Date(x.fy, 3 + x.q * 3, 1).getTime() - 1, qDue = (x) => new Date(x.fy, 3 + x.q * 3, 18).getTime();
  const qStart = (x) => new Date(x.fy, x.q * 3, 1).getTime();
  const gr4Due = (fy) => fy >= 2024 ? new Date(fy + 1, 5, 30).getTime() : new Date(fy + 1, 3, 30).getTime();
  const barred = (due, at) => { const t = new Date(due); return (at || Date.now()) > new Date(t.getFullYear() + 3, t.getMonth(), t.getDate() + 1).getTime(); };
  const dayOf = (ms) => { const t = new Date(ms); return new Date(t.getFullYear(), t.getMonth(), t.getDate()).getTime(); }, lateDays = (due, at) => Math.max(0, Math.round((dayOf(at) - dayOf(due)) / DAY));
  const qKey = (g, x) => g + '.Q' + x.fy + x.q + '.CMP08', yKey = (g, fy) => g + '.A' + fy + '.4';
  const rec8 = (d, g, x) => Object.assign({ status: 'Not Filed', v: {} }, d.gst.rets[qKey(g, x)]), rec4 = (d, g, fy) => Object.assign({ status: 'Not Filed', items: [] }, d.gst.rets[yKey(g, fy)]);
  // The quarters and the years of a registration that are over by that moment, since it took effect and up to its cancellation
  function quarters(reg, at) {
    const n = new Date(at || Date.now()), out = [];
    periodsBefore(reg, fpOf(n.getMonth(), n.getFullYear()), true).forEach(f => { const x = qOf(f); if (qEnd(x) < n.getTime() && !out.some(y => y.fy === x.fy && y.q === x.q)) out.push(x); });
    return out;
  }
  const years = (reg, at) => Array.from(new Set(quarters(reg, at).map(x => x.fy))).filter(fy => new Date(fy + 1, 3, 1).getTime() <= (at || Date.now()));
  // What was due by a day and is not filed (the cancellation of the registration asks it, training.js)
  function unfiled(d, reg, date) {
    const end = U.dateMs(date) + DAY, g = reg.gstin;
    return quarters(reg, end).filter(x => rec8(d, g, x).status !== 'Filed' && !barred(qDue(x))).map(x => 'CMP-08 of ' + qText(x)).concat(years(reg, end).filter(fy => gr4Due(fy) < end && rec4(d, g, fy).status !== 'Filed' && !barred(gr4Due(fy))).map(fy => 'GSTR-4 of ' + fyText(fy)));
  }

  // ------------------------------------------------------------ the figures
  const half = (val, rate) => { const t = r2(num(val) * rate / 200); return { txval: num(val), iamt: 0, camt: t, samt: t, csamt: 0 }; };
  const sum4 = (o) => r2(TAXK.reduce((s, k) => s + num(o[k]), 0));
  // The value the tax is on: a trader pays it on taxable supplies, the others on the turnover in the State
  const base = (reg, val, ex) => (catOf(reg) || [])[3] ? r2(num(val) - num(ex)) : num(val);
  // The tax paid in excess by the GSTR-4s filed and not yet taken off by a CMP-08, head by head
  function negative(d, g, but) {
    const o = zero4(); Object.keys(d.gst.rets).forEach(k => { const r = d.gst.rets[k]; if (k.indexOf(g + '.') !== 0 || r.status !== 'Filed' || k === but) return; if (/\.A\d{4}\.4$/.test(k) && r.neg) add4(o, r.neg); if (/\.CMP08$/.test(k) && r.adj) add4(o, r.adj, -1); });
    TAXK.forEach(k => { o[k] = Math.max(0, o[k]); }); return o;
  }
  // Table 3 of CMP-08, worked out from what is typed
  function table3(d, reg, x, v, at) {
    const rate = (catOf(reg) || [0, 0, 0])[2], g = reg.gstin, tax = (val, ex) => Object.assign(half(base(reg, val, ex), rate), { txval: num(val) });
    const goods = tax(v.goods, v.goodsEx), serv = tax(v.serv, v.servEx), eco = Object.assign(zero4(), { txval: num(v.eco) }), rc = { txval: num(v.rcVal), iamt: num(v.rcI), camt: num(v.rcC), samt: num(v.rcS), csamt: num(v.rcX) };
    const due = zero4(); [goods, serv, rc].forEach(o => add4(due, o)); const neg = negative(d, g, qKey(g, x)), adj = zero4(), net = zero4(); TAXK.forEach(k => { adj[k] = Math.min(due[k] - rc[k], neg[k]); net[k] = r2(due[k] - adj[k]); });
    const days = lateDays(qDue(x), at), intr = zero4(); TAXK.forEach(k => { intr[k] = r2(net[k] * 0.18 * days / 365); });
    return { goods, serv, eco, rc, due, adj, net, intr, days, rate, total: r2(sum4(net) + sum4(intr)) };
  }
  const V8 = [{ ty: 'head', t: '1. Outward supplies of goods (including exempt supplies)' }, { k: 'goods', t: 'Value of goods supplied', ty: 'num' }, { k: 'goodsEx', t: 'of which exempt', ty: 'num' }, { ty: 'head', t: '1(a). Outward supplies of services (including exempt supplies), other than those of 1(b)' }, { k: 'serv', t: 'Value of services supplied', ty: 'num' }, { k: 'servEx', t: 'of which exempt', ty: 'num' },
    { ty: 'head', t: '1(b). Services supplied through an e-commerce operator liable to pay tax under section 9(5)' }, { k: 'eco', t: 'Value (no tax is paid on it here: the operator pays it)', ty: 'num', span: true },
    { ty: 'head', t: '2. Inward supplies attracting reverse charge, including import of services' }, { k: 'rcVal', t: 'Value', ty: 'num' }, { k: 'rcI', t: 'Integrated Tax', ty: 'num' }, { k: 'rcC', t: 'Central Tax', ty: 'num' }, { k: 'rcS', t: 'State / UT Tax', ty: 'num' }, { k: 'rcX', t: 'Cess', ty: 'num' }];
  // What keeps a CMP-08 from being filed: [field, words], or null
  function error8(d, reg, x, v, at) {
    at = at || Date.now();
    if (!catOf(reg)) return ['', 'Choose the category of the composition levy first'];
    if (qEnd(x) >= at) return ['', 'The statement of ' + qText(x) + ' is filed after the quarter is over'];
    if (barred(qDue(x), at)) return ['', 'CMP-08 of ' + qText(x) + ' was due more than three years ago and cannot be filed'];
    const before = quarters(reg, at).find(y => (y.fy < x.fy || (y.fy === x.fy && y.q < x.q)) && rec8(d, reg.gstin, y).status !== 'Filed' && !barred(qDue(y), at)); if (before) return ['', 'CMP-08 of ' + qText(before) + ' is not filed: the statements are filed in the order of their quarters'];
    const neg = V8.find(f => f.k && num(v[f.k]) < 0); if (neg) return [neg.k, 'An amount cannot be negative (give the value less the credit notes)'];
    if (num(v.goodsEx) > num(v.goods)) return ['goodsEx', 'The exempt supplies are part of the value of goods'];
    if (num(v.servEx) > num(v.serv)) return ['servEx', 'The exempt supplies are part of the value of services'];
    return rcError(v, 'rcVal', 'rcI', 'rcC', 'rcS');
  }
  function rcError(v, val, i, c, s) {
    if (Math.abs(num(v[c]) - num(v[s])) > 0.01) return [s, 'Central tax and State tax are equal'];
    if (num(v[i]) + num(v[c]) + num(v[s]) > 0 && !(num(v[val]) > 0)) return [val, 'Give the value the tax is on'];
    if (num(v[i]) + num(v[c]) + num(v[s]) > num(v[val])) return [i, 'The tax is more than the value'];
    return null;
  }
  // The turnover of a year from its CMP-08s, section 9(5) supplies counted in
  const turnover = (d, g, fy) => r2([1, 2, 3, 4].reduce((s, q) => { const r = rec8(d, g, { fy, q }); return r.status === 'Filed' ? s + num(r.v.goods) + num(r.v.serv) + num(r.v.eco) : s; }, 0));

  const T4 = [['4A', 'Inward supplies from a registered supplier (other than reverse charge)'], ['4B', 'Inward supplies from a registered supplier (attracting reverse charge)'], ['4C', 'Inward supplies from an unregistered supplier'], ['4D', 'Import of services']];
  const item4 = () => [{ k: 'tb', t: 'Table', ty: 'sel', o: T4.map(t => [t[0], t[0] + ': ' + t[1]]), req: true, span: true }, { k: 'gstin', t: 'GSTIN of the supplier', pat: 'gstin', up: true, hint: 'Tables 4A and 4B' }, { k: 'rt', t: 'Rate (%)', ty: 'sel', o: Training.kit.RATES.map(String), req: true }, { k: 'txval', t: 'Taxable Value', ty: 'num', req: true, span: true }].concat(TAXK.map(k => ({ k, t: TAXL[k], ty: 'num' })));
  function itemError(o, reg) {
    const named = o.tb === '4A' || o.tb === '4B';
    if (named && !o.gstin) return ['gstin', 'Table ' + o.tb + ' gives the GSTIN of the supplier']; if (!named && o.gstin) return ['gstin', 'Table ' + o.tb + ' has no GSTIN of a supplier: clear it'];
    if (o.gstin === reg.gstin) return ['gstin', 'The supplier is another registration, not this one'];
    if (!(num(o.txval) > 0)) return ['txval', 'Give the taxable value']; if (TAXK.some(k => num(o[k]) < 0)) return ['iamt', 'An amount cannot be negative'];
    if (num(o.iamt) > 0 && num(o.camt) + num(o.samt) > 0) return ['iamt', 'A supply has integrated tax, or central and State tax, not both'];
    if (o.tb === '4D' && num(o.camt) + num(o.samt) > 0) return ['camt', 'Integrated tax is paid on an import of services'];
    const bad = rcError(o, 'txval', 'iamt', 'camt', 'samt'); if (bad) return bad;
    const want = r2(num(o.txval) * num(o.rt) / 100), got = r2(num(o.iamt) + num(o.camt) + num(o.samt));
    if ((o.tb !== '4C' || got > 0) && Math.abs(want - got) > 1) return ['iamt', 'The tax on ' + money(num(o.txval)) + ' at ' + o.rt + '% is ' + money(want)];
    return null;
  }
  // Tables 5, 6 and 8 of GSTR-4: f = { items, out, outEx, eco, intr }
  function sums4(d, reg, fy, f, at) {
    const g = reg.gstin, rate = (catOf(reg) || [0, 0, 0])[2], five = { goods: zero4(), serv: zero4(), eco: zero4(), rc: zero4(), due: zero4(), adj: zero4(), intr: zero4() };
    [1, 2, 3, 4].forEach(q => { const r = rec8(d, g, { fy, q }); if (r.status === 'Filed' && r.t) Object.keys(five).forEach(k => add4(five[k], r.t[k] || {})); });
    const out = half(base(reg, f.out, f.outEx), rate), rc = zero4(); (f.items || []).filter(i => i.tb !== '4A').forEach(i => { if (sum4(i) > 0) add4(rc, i); });
    const due = add4(add4(zero4(), out), rc), bal = zero4(), neg = zero4(); TAXK.forEach(k => { const x = r2(due[k] - five.due[k]); bal[k] = Math.max(0, x); neg[k] = Math.max(0, -x); });
    const days = lateDays(gr4Due(fy), at), nil = !(sum4(due) > 0), fee = nil ? Math.min(500, days * 20) : Math.min(2000, days * 50);
    return { five, out, rc, due, bal, neg, days, nil, fee, rate, total: r2(sum4(bal) + num(f.intr) + fee) };
  }
  function error4(d, reg, fy, f, at) {
    at = at || Date.now(); const g = reg.gstin;
    if (!catOf(reg)) return ['', 'Choose the category of the composition levy first'];
    if (new Date(fy + 1, 3, 1).getTime() > at) return ['', 'GSTR-4 of ' + fyText(fy) + ' is filed after the financial year is over, from 1 April ' + (fy + 1)];
    if (barred(gr4Due(fy), at)) return ['', 'GSTR-4 of ' + fyText(fy) + ' was due more than three years ago and cannot be filed'];
    const want = quarters(reg, at).filter(x => x.fy === fy && rec8(d, g, x).status !== 'Filed' && !barred(qDue(x), at)); if (want.length) return ['', 'Every CMP-08 of the year is filed first. Not filed: ' + want.map(x => QN[x.q]).join(', ')];
    for (const k of ['prev', 'out', 'outEx', 'eco', 'intr']) if (num(f[k]) < 0) return [k, 'An amount cannot be negative'];
    if (f.prev === '' || f.prev == null) return ['prev', 'Give the aggregate turnover of the preceding financial year (0 when there was none)'];
    if (num(f.outEx) > num(f.out)) return ['outEx', 'The exempt supplies are part of the outward supplies'];
    return null;
  }

  // ------------------------------------------------------------ the screens
  const put = (key, fn) => { const x = load(), y = Object.assign({ status: 'Not Filed' }, x.gst.rets[key]); fn(y, x); x.gst.rets[key] = y; save(x); };
  const pill = (r) => '<span class="pill ' + (r.status === 'Filed' ? 'ok' : 'warn') + '">' + esc(r.status) + '</span>' + (r.arn ? '   ARN ' + esc(r.arn) + ' on ' + esc(fmtD(new Date(r.filedAt))) : '');
  const head = (reg, rows) => card('', kvs([['GSTIN', '<b>' + esc(reg.gstin) + '</b>'], ['Legal Name', esc(reg.a.legal)], ['Trade Name', esc(bizOf(reg).trade || '-')], ['Category', esc((catOf(reg) || ['', '-'])[1])]].concat(rows)));
  const row5 = (no, t, o, show) => '<tr><td>' + no + '</td><td class="left">' + esc(t) + '</td><td class="num">' + (show === 'tax' ? '' : money(num(o.txval))) + '</td>' + TAXK.map(k => '<td class="num">' + (show === 'val' ? '-' : money(num(o[k]))) + '</td>').join('') + '</tr>';
  const H5 = ['Sr. No.', 'Description', '#Value (₹)'].concat(TAXK.map(k => '#' + TAXL[k] + ' (₹)'));
  const rows3 = (t) => [row5('1', 'Outward supplies of goods (including exempt supplies)', t.goods), row5('1(a)', 'Outward supplies of services (including exempt supplies), other than services of 1(b)', t.serv), row5('1(b)', 'Services through an e-commerce operator liable to pay tax under section 9(5)', t.eco, 'val'), row5('2', 'Inward supplies attracting reverse charge, including import of services', t.rc), row5('3', 'Tax payable (1 + 1(a) + 2)', t.due, 'tax')];
  const foot = (who, filed, btn) => '<div class="btnrow"><button class="btn outline" id="cmBack">Back</button><span style="margin-left:auto"></span><button class="btn outline" id="cmPrint">Preview</button>' + (filed ? '' : '<button class="btn" id="cmSave">Save</button><button class="btn green" id="cmFile">' + btn + '</button>') + '</div>';
  const declare = (name, what, then) => UI.modal({ title: 'File ' + name, body: '<p>' + what + '</p>' + UI.check('cmDecl', 'I hereby solemnly affirm and declare that the information given herein above is true and correct to the best of my knowledge and belief and nothing has been concealed therefrom.', false),
    buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'File with EVC', cls: 'green', onClick: (bg) => { if (!UI.val('cmDecl', bg)) { UI.toast('Tick the declaration to file'); return false; } otp('File with EVC', 'Enter the OTP sent to the mobile number and email of the authorised signatory.', then); } }] });
  const doneBox = (name, reg, arn, more) => UI.modal({ title: name + ' filed', body: '<p>' + esc(name) + ' of GSTIN ' + esc(reg.gstin) + ' is filed. The Acknowledgment Reference Number is</p><p class="trn-num" id="cmArn">' + esc(arn) + '</p>' + more, buttons: [{ label: 'OK', cls: 'green' }] });
  const paper = (name, title, reg, period, r, html) => Print.page(name.replace(/ /g, '_') + '_' + reg.gstin, Print.PAPERS.A4.css + ' table{width:100%;border-collapse:collapse;margin:4px 0 10px} th,td{border:1px solid #999;padding:3px 5px;font-size:8pt} td.num,th.num{text-align:right}', '10mm 8mm',
    '<div style="font-family:Arial,sans-serif;font-size:9pt;color:#111"><div style="text-align:center;border:2px solid #b00;color:#b00;padding:5px;font-weight:bold;margin-bottom:10px">TRAINING COPY: FOR TRAINING AND EDUCATIONAL PURPOSE ONLY. Made in BlitzBook for classroom practice; not an official document: nothing was filed or paid, and every number on it is a dummy number.</div><div style="text-align:center"><b>FORM ' + name + '</b><br>' + title + '</div><p>' + esc(period) + '<br>GSTIN ' + esc(reg.gstin) + '<br>Legal name ' + esc(reg.a.legal) + '<br>Status: ' + esc(r.status) + (r.arn ? '   ARN ' + esc(r.arn) : '') + '</p>' + html + '</div>');

  // ------------------------------------------------------------ Form GST CMP-02
  const yearStart = () => { const n = new Date(); return new Date(n.getFullYear() - (n.getMonth() >= 3 ? 0 : 1), 3, 1); };
  const joining = (d, reg) => approved(d).filter(r => r.a.pan === reg.a.pan && !isCancelled(r));
  function cmp02Error(d, o, reg) {
    const at = yearStart().getTime(), all = joining(d, reg);
    for (const r of all) {
      const bz = bizOf(r), who = all.length > 1 ? ' (' + r.gstin + ')' : '';
      if (bz.composition) return ['', 'This registration is under the composition scheme already' + who];
      if (r.cmp04 || r.cmp02) return ['', 'The registration was under the scheme before' + who + ': the practice takes it through the scheme once'];
      if (r.cancel || pendingAmend(r)) return ['', r.gstin + ' has an amendment or a cancellation with the officer: it is decided first'];
      if (bz.casual) return ['', 'A casual taxable person cannot opt for the composition levy' + who];
      if (bz.eco95) return ['', 'An e-commerce operator liable under section 9(5) cannot opt for the composition levy' + who];
      if ((U.dateMs(bz.liability || bz.commencement) || 0) >= at) return ['', 'The registration took effect within this financial year' + who + ': a new registration opts for the scheme in its application (Form GST REG-01), and by CMP-02 from the next financial year'];
      const done = Object.keys(d.gst.rets).map(k => ({ m: /^(.+)\.(\d{6})\.(1|3B)$/.exec(k), r: d.gst.rets[k] })).find(x => x.m && x.m[1] === r.gstin && x.r.status === 'Filed' && new Date(+x.m[2].slice(2), +x.m[2].slice(0, 2) - 1, 1).getTime() >= at);
      if (done) return ['', (done.m[3] === '1' ? 'GSTR-1' : 'GSTR-3B') + ' of ' + fpLabel(done.m[2]) + ' is filed' + who + ': the year was begun as a regular taxpayer, and the scheme is joined from a 1 April'];
    }
    if (!CATS.some(c => c[0] === o.cat)) return ['cat', 'Choose the category'];
    if (o.prev === '' || o.prev == null || num(o.prev) < 0) return ['prev', 'Give the aggregate turnover of the preceding financial year'];
    const lim = Math.min(...all.map(r => limitFor(o.cat, r))); if (num(o.prev) > lim) return ['prev', 'The aggregate turnover of the preceding year is above the limit of ' + money(lim) + ' for this category'];
    return null;
  }
  // ------------------------------------------------------------ Form GST CMP-04
  const WHY = [['OVER', 'Aggregate turnover crossed the limit of the scheme'], ['COND', 'Another condition of section 10 is no longer met'], ['OWN', 'Voluntary withdrawal']];
  const withPan = (d, reg) => approved(d).filter(r => r.a.pan === reg.a.pan && bizOf(r).composition && !isCancelled(r));
  function cmp04Error(d, o, reg) {
    const ms = U.dateMs(o.date), all = withPan(d, reg);
    if (!WHY.some(w => w[0] === o.why)) return ['why', 'Choose the reason for withdrawal']; if (!o.say) return ['say', 'Write the reason for withdrawal'];
    if (!ms || ms > Date.now()) return ['date', 'Give the date from which the withdrawal is sought: in the practice a day up to today'];
    const n = new Date(), year = new Date(n.getFullYear() - (n.getMonth() >= 3 ? 0 : 1), 3, 1).getTime(); if (ms < year) return ['date', 'The withdrawal cannot be from a day before the financial year in which CMP-04 is filed, which began on ' + fmtD(new Date(year))];
    for (const r of all) {
      const from = Math.max(U.dateMs(bizOf(r).liability || bizOf(r).commencement) || 0, r.cmp02 ? U.dateMs(r.cmp02.date) : 0), who = all.length > 1 ? ' (' + r.gstin + ')' : '';
      if (ms <= from) return ['date', (r.cmp02 ? 'The scheme was joined on ' : 'The registration took effect on ') + fmtD(new Date(from)) + who + ': the withdrawal is from a later day'];
      const done = Object.keys(d.gst.rets).map(k => ({ m: /^(.+)\.Q(\d{4})([1-4])\.CMP08$/.exec(k), r: d.gst.rets[k] })).find(x => x.m && x.m[1] === r.gstin && x.r.status === 'Filed' && qStart({ fy: +x.m[2], q: +x.m[3] }) >= ms);
      if (done) return ['date', 'CMP-08 of ' + qText({ fy: +done.m[2], q: +done.m[3] }) + ' is filed' + who + ': the withdrawal cannot be from a day before that quarter'];
    }
    return null;
  }
  const Comp = {
    cmp02(id) {
      const d = load(), reg = regOf(d, id); if (!reg || reg.status !== 'approved' || bizOf(reg).composition) return Training.Reg.list();
      const at = yearStart(), fy = at.getFullYear(), p = reg.b.ppb || {}, all = joining(d, reg), sg = reg.b.signatory || {}, stop = cmp02Error(d, { cat: 'TRD', prev: 0 }, reg);
      const specs = [{ k: 'cat', t: '5. Category of Registered Person', ty: 'sel', o: CATS.map(c => [c[0], c[1] + ', ' + c[2] + '%']), req: true, span: true }, { k: 'prev', t: 'Aggregate turnover of the preceding financial year, ' + fyText(fy - 1) + ' (all registrations of the PAN)', ty: 'num', req: true, span: true }, { ty: 'head', t: '8. Declaration' },
        { k: 'd1', t: 'The business shall abide by the conditions and restrictions specified for payment of tax under section 10: no inter-State outward supply, no tax collected from the recipient, no input tax credit, a bill of supply in place of a tax invoice.', ty: 'chk', span: true }, { ty: 'head', t: '9. Verification' }, { k: 'ok', t: 'I hereby solemnly affirm and declare that the information given hereinabove is true and correct to the best of my knowledge and belief and nothing has been concealed therefrom.', ty: 'chk', span: true }, { k: 'place', t: 'Place', req: true }];
      const root = frame('Training: Option for the Composition Levy', 'gstreg', card('Intimation to pay tax under section 10 (Form GST CMP-02)', kvs([['1. GSTIN', '<b>' + esc(reg.gstin) + '</b>'], ['2. Legal name', esc(reg.a.legal)], ['3. Trade name, if any', esc(bizOf(reg).trade || '-')], ['4. Address of Principal Place of Business', esc(addrOf(p) || '-')], ['6. Financial Year from which the composition scheme is opted', '<b>' + esc(fyText(fy)) + '</b>, from ' + esc(fmtD(at))], ['7. Jurisdiction', esc([p.sjur, p.commissionerate, p.division, p.range].filter(Boolean).join(', ') || '-')]]) +
        (stop ? '<div class="trn-ban" id="c2Stop" style="margin-top:10px">' + esc(stop[1]) + '.</div>' : '') +
        '<p class="hint" style="margin-top:8px">On the portal it is filed <b>before the financial year begins</b>, by 31 March, and holds from 1 April. In the practice it is taken as filed in time for ' + esc(fyText(fy)) + ', so that the returns of the scheme can be practised.' + (all.length > 1 ? ' It holds for all the <b>' + all.length + '</b> registrations of the PAN ' + esc(reg.a.pan) + '.' : '') + ' The credit taken on the goods in stock is paid back in <b>Form GST ITC-03</b>.</p>' +
        (stop ? '' : fieldsHtml(specs, {}, 'c2_')) + '<div class="btnrow"><button class="btn outline" id="c2Back">Back</button><span style="margin-left:auto"></span>' + (stop ? '' : '<button class="btn green" id="c2Go">Submit with EVC</button>') + '</div>'), ['Home', 'Services', 'Registration', 'Application to Opt for Composition Levy']);
      $('#c2Back').onclick = () => go({ tab: 'gstreg' }); if (stop) return;
      $('#c2Go').onclick = () => {
        const o = fieldsRead(specs, root, 'c2_'); if (fieldsBad(specs, o, root, 'c2_')) return; const bad = cmp02Error(load(), o, reg); if (bad) { if (bad[0]) UI.mark('c2_' + bad[0], true, root); UI.toast(bad[1], 7000); return; }
        if (!o.d1 || !o.ok) { UI.toast('Tick both declarations to submit the application'); return; }
        otp('Submit with EVC', 'Enter the OTP sent to the mobile number and email of ' + ([sg.fname, sg.lname].filter(Boolean).join(' ') || 'the authorised signatory') + '.', () => {
          const x = load(), arn = newArn(homeOf(reg)); joining(x, reg).forEach(r => { r.cmp02 = { arn, at: Date.now(), date: fmtD(at), cat: o.cat, data: o }; r.b.biz.composition = true; r.b.biz.compCat = o.cat; }); save(x); const now = regOf(load(), id); follow(now); go({ tab: 'gstreg' });
          UI.modal({ title: 'The option for the composition levy is filed', wide: true, body: '<p>The Application Reference Number is</p><p class="trn-num" id="c2Arn">' + esc(arn) + '</p><ol style="line-height:1.7"><li>From <b>' + esc(fmtD(at)) + '</b> a <b>bill of supply</b> is issued, and no tax is collected.</li><li><b>CMP-08</b> is filed for each quarter and <b>GSTR-4</b> for the year, in place of GSTR-1 and GSTR-3B.</li><li><b>Form GST ITC-03</b>: the credit on the stock of ' + esc(fmtD(new Date(at.getTime() - DAY))) + ' is paid back by ' + esc(Training.Itc03.dueOf(now)) + ', within 60 days of the beginning of the year. Press <b>Pay Back Credit (ITC-03)</b> on the registration.</li><li>GSTR-1 and GSTR-3B of the months before are still filed, from the link on the Returns Dashboard.</li></ol>', buttons: [{ label: 'OK', cls: 'green' }] });
        });
      };
    },
    cmp04(id) {
      const d = load(), reg = regOf(d, id); if (!reg || reg.status !== 'approved' || reg.cancel || !bizOf(reg).composition) return Training.Reg.list();
      const cat = catOf(reg), all = withPan(d, reg), sg = (reg.b || {}).signatory || {}, held = all.find(r => r.cancel || pendingAmend(r)), over = cat && quarters(reg).some(x => turnover(d, reg.gstin, x.fy) > limitOf(reg));
      const specs = [{ k: 'date', t: '7. Date from which withdrawal from composition scheme is sought', ty: 'date', req: true, hint: 'The day the limit was crossed or the condition failed, or the day of a voluntary withdrawal' }, { k: 'why', t: 'Reason', ty: 'sel', o: WHY, req: true, def: over ? 'OVER' : '' }, { k: 'say', t: '9. Reasons for withdrawal from composition scheme', ty: 'area', req: true, span: true }, { ty: 'head', t: '10. Verification' }, { k: 'ok', t: 'I hereby solemnly affirm and declare that the information given hereinabove is true and correct to the best of my knowledge and belief and nothing has been concealed therefrom.', ty: 'chk', span: true }, { k: 'place', t: 'Place', req: true }], p = reg.b.ppb || {};
      const root = frame('Training: Withdrawal from Composition Levy', 'gstreg', card('Intimation / Application for Withdrawal from Composition Levy (Form GST CMP-04)', kvs([['1. GSTIN', '<b>' + esc(reg.gstin) + '</b>'], ['2. Legal name', esc(reg.a.legal)], ['3. Trade name, if any', esc(bizOf(reg).trade || '-')], ['4. Address of Principal Place of Business', esc(addrOf(p) || '-')], ['5. Category of Registered Person', esc(cat ? cat[1] : 'Not chosen yet: choose it under GST Returns')], ['6. Nature of Business', esc(Training.natureOf(p) || '-')], ['8. Jurisdiction', esc([p.sjur, p.commissionerate, p.division, p.range].filter(Boolean).join(', ') || '-')]]) +
        '<p class="hint" style="margin-top:8px">It is filed within <b>7 days</b> of the event; a voluntary withdrawal is applied for before the day it is to begin. From that day the taxpayer pays tax as a regular one: it issues tax invoices, and files GSTR-1 and GSTR-3B.' + (all.length > 1 ? ' It holds for all the <b>' + all.length + '</b> composition registrations of the PAN ' + esc(reg.a.pan) + ': ' + esc(all.map(r => r.gstin).join(', ')) + '.' : '') + '</p>' +
        fieldsHtml(specs, {}, 'cx_') + '<div class="btnrow"><button class="btn outline" id="cxBack">Back</button><span style="margin-left:auto"></span><button class="btn green" id="cxGo">Submit with EVC</button></div>'), ['Home', 'Services', 'Registration', 'Application for Withdrawal from Composition Levy']);
      $('#cxBack').onclick = () => go({ tab: 'gstreg' });
      $('#cxGo').onclick = () => {
        if (!cat) { UI.alert('Withdrawal from Composition Levy', 'The category of this registration is not chosen yet. Open GST Returns, choose it and save it first.'); return; }
        if (held) { UI.alert('Withdrawal from Composition Levy', held.gstin + ' has an amendment or a cancellation with the officer: it is decided first.'); return; }
        const o = fieldsRead(specs, root, 'cx_'); if (fieldsBad(specs, o, root, 'cx_')) return; const bad = cmp04Error(load(), o, reg); if (bad) { UI.mark('cx_' + bad[0], true, root); UI.toast(bad[1], 7000); return; }
        if (!o.ok) { UI.toast('Tick the declaration to submit the application'); return; }
        otp('Submit with EVC', 'Enter the OTP sent to the mobile number and email of ' + ([sg.fname, sg.lname].filter(Boolean).join(' ') || 'the authorised signatory') + '.', () => {
          const x = load(), arn = newArn(homeOf(reg)); withPan(x, reg).forEach(r => { r.cmp04 = { arn, at: Date.now(), date: o.date, cat: r.b.biz.compCat || cat[0], data: o }; r.b.biz.composition = false; delete r.b.biz.compCat; }); save(x); follow(regOf(load(), id)); Comp.left(regOf(load(), id), all.length);
        });
      };
    },
    // What follows the withdrawal
    left(reg, n) {
      const o = reg.cmp04, ms = U.dateMs(o.date), before = new Date(ms - DAY), last = qOf(fpOf(before.getMonth(), before.getFullYear())), late = Date.now() - ms > 8 * DAY;
      go({ tab: 'gstreg' });
      UI.modal({ title: 'Withdrawal from the composition levy is filed', wide: true, body: '<p>The Application Reference Number is</p><p class="trn-num" id="cxArn">' + esc(o.arn) + '</p><p>' + (n > 1 ? 'The <b>' + n + '</b> registrations of the PAN are' : 'The registration <b>' + esc(reg.gstin) + '</b> is') + ' under the regular scheme from <b>' + esc(o.date) + '</b>.</p><ol style="line-height:1.7"><li><b>Tax invoices</b> are issued from that day, in place of bills of supply, with tax at the rate of the goods and services.</li><li><b>GSTR-1 and GSTR-3B</b> are filed from ' + esc(fpLabel(fpOf(new Date(ms).getMonth(), new Date(ms).getFullYear()))) + '.</li><li><b>Form GST ITC-01</b>: the credit on the stock of ' + esc(fmtD(before)) + ' is claimed within 30 days (section 18(1)(c)): press <b>Credit on Stock (ITC-01)</b> on the registration.</li><li><b>CMP-08</b> of ' + esc(qText(last)) + ' is still filed for the days before, by ' + esc(fmtD(new Date(qDue(last)))) + ', and <b>GSTR-4</b> of ' + esc(fyText(last.fy)) + ' by ' + esc(fmtD(new Date(gr4Due(last.fy)))) + ': both under GST Returns > Composition returns.</li></ol>' +
        (late ? '<p class="red">' + (o.data.why === 'OWN' ? 'On the real portal a voluntary withdrawal is applied for before the day it begins.' : 'It was filed later than 7 days after the event; the scheme ended on that day all the same.') + '</p>' : ''), buttons: [{ label: 'OK', cls: 'green' }] });
    },
    CATS, paper, cmp02Error, yearStart, cmp04Error, quarters, years, unfiled, table3, sums4, error8, error4, itemError, negative, turnover, gr4Due, qDue,
    // The Returns Dashboard of a composition taxpayer: the quarters of a year, and its annual return
    home(reg, regs, p) {
      const d = load(), g = reg.gstin, cat = catOf(reg), Q = quarters(reg), now = new Date(), cur = now.getFullYear() - (now.getMonth() >= 3 ? 0 : 1), out = reg.cmp04 ? U.dateMs(reg.cmp04.date) : 0, lastFy = out ? qOf(fpOf(new Date(out - DAY).getMonth(), new Date(out - DAY).getFullYear())).fy : cur, fys = Array.from(new Set(Q.map(x => x.fy).concat(isCancelled(reg) ? [] : [lastFy]))).sort((a, b) => b - a), fy = fys.includes(+p.fy) ? +p.fy : fys[0], T = turnover(d, g, fy), lim = limitOf(reg);
      if (cat && p.q && Q.some(x => x.fy === fy && x.q === +p.q)) return Comp.cmp08(reg, { fy, q: +p.q });
      if (cat && p.form === '4' && fys.includes(fy)) return Comp.gstr4(reg, fy);
      const tile = (name, form, r, due, open, attr) => '<div class="trn-tile"><div class="th">' + esc(name) + '<br><b>' + form + '</b></div><div class="tb">' + (open ? 'Status - <b>' + esc(r.status) + '</b>' + (r.arn ? '<br>ARN ' + esc(r.arn) : '') : 'The period is not over') + '<br>Due Date - ' + esc(fmtD(new Date(due))) + '</div><div class="tf">' + (open && cat ? '<button class="btn sm ' + (r.status === 'Filed' ? 'outline' : 'green') + '" ' + attr + '>' + (r.status === 'Filed' ? 'View' : 'Prepare Online') + '</button>' : '') + '</div></div>';
      const any = (q) => out ? qStart({ fy, q }) < out && (fy < cur ? Q.some(x => x.fy === fy && x.q === q) : true) : isCancelled(reg) || fy < cur ? Q.some(x => x.fy === fy && x.q === q) : true;
      const root = frame('Training: GST Returns', 'gstret', card('File Returns: composition taxpayer',
        '<p>A composition taxpayer files <b>CMP-08</b> for each quarter, with the tax paid in cash, and <b>GSTR-4</b> once for the financial year. It collects no tax, takes no input tax credit and issues a bill of supply.</p><div class="grid2">' + UI.field('GSTIN', UI.select('cmG', regs.map(r => [r.gstin, r.gstin + '  ' + r.a.legal]), g), { req: true }) + UI.field('Financial Year', UI.select('cmFy', (fys.length ? fys : [cur]).map(f => [f, fyText(f)]), fy), { req: true }) + '</div>' +
        (cat ? '<div class="hint" id="cmCat">Category: ' + esc(cat[1]) + ', ' + cat[2] + '% (' + cat[2] / 2 + '% Central and ' + cat[2] / 2 + '% State tax) on ' + (cat[3] ? 'the taxable supplies' : 'the turnover in the State') + '. Limit of turnover ' + money(lim) + ' a year; by the CMP-08s filed: ' + money(T) + '.</div>'
          : '<div class="trn-ban">This registration was made before the category was asked for. Choose it: the rate of tax follows it.</div>' + UI.field('Category of the composition levy', UI.select('cmCatSel', CATS.map(c => [c[0], c[1] + ', ' + c[2] + '%']), '', { blank: 'Select' }), { req: true }) + '<div class="btnrow"><button class="btn green" id="cmCatGo">Save category</button></div>')) +
        (reg.cmp02 ? '<div class="hint" id="cmJoined">The scheme was joined from ' + esc(reg.cmp02.date) + ' (Form GST CMP-02). <button class="link" id="cmOld">GSTR-1 and GSTR-3B of the time before it</button></div>' : '') +
        (reg.cmp04 ? '<div class="trn-ban" id="cmLeft">This registration left the composition scheme from ' + esc(reg.cmp04.date) + ' (Form GST CMP-04, ARN ' + esc(reg.cmp04.arn) + '): the returns here are those of the time before it. <button class="link" id="cmReg">Open GSTR-1 and GSTR-3B</button></div>' : '') +
        (T > lim && !reg.cmp04 ? '<div class="trn-ban" id="cmOver">The turnover of ' + esc(fyText(fy)) + ' is above the limit of ' + esc(money(lim)) + ': the option for composition ends on the day it is crossed, and Form GST CMP-04 is filed within 7 days of it. From that day the taxpayer is a regular one. <button class="link" id="cmExit">File CMP-04</button></div>' : '') +
        '<div class="trn-tiles">' + [1, 2, 3, 4].filter(any).map(q => { const x = { fy, q }; return tile(QN[q], 'CMP-08', rec8(d, g, x), qDue(x), Q.some(y => y.fy === fy && y.q === q), 'data-cq="' + q + '"'); }).join('') + tile('Annual Return', 'GSTR-4', rec4(d, g, fy), gr4Due(fy), years(reg).includes(fy), 'data-c4="1"') + '</div>', ['Dashboard', 'Returns']);
      if ($('#cmOld')) $('#cmOld').onclick = () => go({ tab: 'gstret', g, reg: 1 });
      if ($('#cmReg')) $('#cmReg').onclick = () => go({ tab: 'gstret', g }); if ($('#cmExit')) $('#cmExit').onclick = () => go({ tab: 'gstreg', id: reg.id, step: 'cmp04' });
      $('#cmG').onchange = () => go({ tab: 'gstret', comp: 1, g: UI.val('cmG') }); $('#cmFy').onchange = () => go({ tab: 'gstret', comp: 1, g, fy: UI.val('cmFy') });
      if ($('#cmCatGo')) $('#cmCatGo').onclick = () => { const c = UI.val('cmCatSel'); if (!c) { UI.mark('cmCatSel', true, root); UI.toast('Choose the category'); return; } const x = load(); regByGstin(x, g).b.biz.compCat = c; save(x); go({ tab: 'gstret', comp: 1, g, fy }); };
      $$('[data-cq]', root).forEach(b => b.onclick = () => go({ tab: 'gstret', comp: 1, g, fy, q: b.dataset.cq })); $$('[data-c4]', root).forEach(b => b.onclick = () => go({ tab: 'gstret', comp: 1, g, fy, form: '4' }));
    },
    cmp08(reg, x) {
      const d = load(), g = reg.gstin, key = qKey(g, x), r = rec8(d, g, x), filed = r.status === 'Filed', at = filed ? r.filedAt : Date.now(), stop = filed ? null : error8(d, reg, x, {}, at), tOf = (v) => filed && r.t ? r.t : table3(d, reg, x, v, at);
      const view = (t) => table(H5, rows3(t).concat(sum4(t.adj) > 0 ? [row5('', 'Less: negative liability brought forward from GSTR-4', t.adj, 'tax')] : [], [row5('4', 'Interest payable (18% a year' + (t.days ? ', ' + t.days + ' day' + (t.days === 1 ? '' : 's') + ' late' : '') + ')', t.intr, 'tax'), '<tr class="total"><td>5</td><td class="left">Tax and interest to be paid in cash</td><td></td><td class="num" colspan="4" id="cmTotal">' + money(t.total) + '</td></tr>']), 'cmT3');
      const root = frame('Training: CMP-08', 'gstret', head(reg, [['Period', esc(QN[x.q] + ', ' + fyText(x.fy))], ['Due Date', esc(fmtD(new Date(qDue(x))))], ['Status', pill(r)]]) + (stop ? '<div class="trn-ban" id="cmStop">' + esc(stop[1]) + '.</div>' : '') +
        card('CMP-08: Statement for payment of self-assessed tax', (filed ? '' : '<div class="hint" style="margin-bottom:8px">Give the values of the quarter, less credit notes. The tax on the outward supplies is worked out at the rate of the category; a quarter with nothing in it is filed as it stands (a nil statement).</div>' + fieldsHtml(V8, r.v, 'cm_')) +
          '<div class="trn-sub" style="margin:12px 0 6px">3. Summary of self-assessed liability (net of advances, credit and debit notes and any other adjustment)</div><div id="cmSum">' + view(tOf(r.v)) + '</div><div class="hint">The services of 1(b) count in the aggregate turnover. No late fee is charged on CMP-08; tax paid late has interest.</div>' + foot(reg, filed, 'Pay in cash and file')), ['Dashboard', 'Returns', 'CMP-08']);
      const read = () => filed ? r.v : fieldsRead(V8, root, 'cm_', r.v), back = () => go({ tab: 'gstret', comp: 1, g, fy: x.fy });
      if (!filed) $$('[id^=cm_]', root).forEach(i => { i.oninput = () => { $('#cmSum').innerHTML = view(table3(d, reg, x, read(), at)); }; });
      $('#cmBack').onclick = back;
      $('#cmPrint').onclick = () => { const v = read(); Print.show(paper('GST CMP-08', 'Statement for payment of self-assessed tax', reg, QN[x.q] + ', ' + fyText(x.fy), r, view(tOf(v)))); };
      if (filed) return;
      const good = (v) => { $$('.err', root).forEach(el => el.classList.remove('err')); const bad = error8(load(), reg, x, v, Date.now()); if (!bad) return true; if (bad[0]) { UI.mark('cm_' + bad[0], true, root); UI.toast(bad[1], 7000); } else UI.alert('CMP-08', bad[1] + '.'); return false; };
      $('#cmSave').onclick = () => { const v = read(); put(key, y => { y.v = v; }); UI.toast('Saved', 2500, 'ok'); };
      $('#cmFile').onclick = () => {
        const v = read(); if (!good(v)) return; const t = table3(load(), reg, x, v, Date.now()), nil = !V8.some(f => f.k && num(v[f.k]) > 0);
        declare('CMP-08', nil ? 'This is a <b>nil</b> statement for ' + esc(qText(x)) + '.' : '<b>' + esc(money(t.total)) + '</b> is paid from the electronic cash ledger for ' + esc(qText(x)) + '.', () => {
          const arn = newArn(homeOf(reg)); put(key, (y, z) => { const n = Date.now(); y.v = v; y.t = table3(z, reg, x, v, n); y.adj = y.t.adj; y.status = 'Filed'; y.filedAt = n; y.arn = arn; });
          go({ tab: 'gstret', comp: 1, g, fy: x.fy, q: x.q }); doneBox('CMP-08', reg, arn, '<p>In the practice the payment is noted here: no challan is made for it.</p>');
        });
      };
    },
    gstr4(reg, fy) {
      const d = load(), g = reg.gstin, key = yKey(g, fy), r = rec4(d, g, fy), filed = r.status === 'Filed', at = filed ? r.filedAt : Date.now(), stop = filed ? null : error4(d, reg, fy, { prev: 0 }, at), S0 = (f) => filed && r.s ? r.s : sums4(d, reg, fy, f, at);
      const F1 = [{ k: 'prev', t: 'Aggregate turnover of the preceding financial year', ty: 'num', req: true, span: true }], F6 = [{ k: 'out', t: 'Outward supplies of the year (goods and services, including exempt)', ty: 'num' }, { k: 'outEx', t: 'of which exempt', ty: 'num' }, { k: 'eco', t: 'Services through an e-commerce operator under section 9(5) (no tax here)', ty: 'num' }], F8 = [{ k: 'intr', t: 'Interest', ty: 'num', hint: 'Typed by the taxpayer: 18% a year on tax paid late' }];
      const t4 = (edit) => T4.map(t => '<div class="trn-sub" style="margin:10px 0 6px">' + t[0] + '. ' + esc(t[1]) + '</div>' + table(['GSTIN of supplier', '#Rate (%)', '#Taxable Value (₹)'].concat(TAXK.map(k => '#' + TAXL[k] + ' (₹)'), edit ? [''] : []), r.items.filter(i => i.tb === t[0]).map(i => '<tr><td>' + esc(i.gstin || '-') + '</td><td class="num">' + esc(i.rt) + '</td><td class="num">' + money(num(i.txval)) + '</td>' + TAXK.map(k => '<td class="num">' + money(num(i[k])) + '</td>').join('') + (edit ? '<td class="actions"><button class="btn sm outline" data-ce="' + i.id + '">Edit</button><button class="btn sm red" data-cd="' + i.id + '">Delete</button></td>' : '') + '</tr>'), 'cm' + t[0], 'Nothing in this table.')).join('');
      const t5 = (s) => table(H5, rows3(s.five).concat([row5('4', 'Interest paid', s.five.intr, 'tax')]), 'cmT5');
      const t6 = (s, f) => table(H5, [row5('1', 'Outward supplies at ' + s.rate + '%', s.out), row5('2', 'Outward supplies, exempt (in the value of the year)', { txval: num(f.outEx) }, 'val'), row5('3', 'Services through an operator under section 9(5)', { txval: num(f.eco) }, 'val'), row5('4', 'Inward supplies under reverse charge (4B, 4C, 4D)', s.rc), row5('', 'Tax payable', s.due, 'tax')], 'cmT6');
      const t8 = (s, f) => table(H5, [row5('1', 'Tax payable (table 6)', s.due, 'tax'), row5('2', 'Tax declared in the CMP-08s (table 5)', s.five.due, 'tax'), row5('3', 'Balance of tax payable (1 - 2)', s.bal, 'tax'), '<tr><td>4</td><td class="left">Interest</td><td></td><td class="num" colspan="4">' + money(num(f.intr)) + '</td></tr>', '<tr><td>5</td><td class="left">Late fee' + (s.days ? ', ' + s.days + ' day' + (s.days === 1 ? '' : 's') : '') + '</td><td></td><td class="num" colspan="4" id="cmFee">' + money(s.fee) + '</td></tr>', '<tr class="total"><td></td><td class="left">To be paid in cash</td><td></td><td class="num" colspan="4" id="cmTotal">' + money(s.total) + '</td></tr>'], 'cmT8') +
        (sum4(s.neg) > 0 ? '<div class="trn-ban" id="cmNeg">The CMP-08s declared ' + esc(money(sum4(s.neg))) + ' more than table 6. It goes to the <b>Negative Liability Statement</b> and is taken off the next CMP-08.' + (s.nil ? ' Table 6 is empty: fill in the outward supplies of the year, or all the tax paid is taken as paid in excess.' : '') + '</div>' : '');
      const root = frame('Training: GSTR-4', 'gstret', head(reg, [['Financial Year', esc(fyText(fy))], ['Due Date', esc(fmtD(new Date(gr4Due(fy))))], ['Status', pill(r)]]) + (stop ? '<div class="trn-ban" id="cmStop">' + esc(stop[1]) + '.</div>' : '') +
        card('3. Aggregate turnover', filed ? kvs([['Preceding financial year', money(num(r.prev))]]) : fieldsHtml(F1, r, 'cm_')) +
        card('4. Inward supplies, including those on which tax is paid on reverse charge', (filed ? '' : '<div class="btnrow"><button class="btn sm green" id="cmAdd">Add supplies</button></div><div class="hint">One line for a supplier and a rate (4A, 4B), one for a rate (4C, 4D). Tax in 4C is given where the supply is under reverse charge.</div>') + t4(!filed)) +
        card('5. Summary of self-assessed liability as per FORM GST CMP-08', '<div class="hint" style="margin-bottom:6px">From the CMP-08s filed; it cannot be changed here.</div>' + t5(S0(r))) +
        card('6. Tax rate wise details of outward supplies, and of inward supplies under reverse charge', (filed ? '' : '<div class="hint" style="margin-bottom:6px">The outward supplies of the year are typed: they do not come from the CMP-08s.</div>' + fieldsHtml(F6, r, 'cm_')) + '<div id="cmS6">' + t6(S0(r), r) + '</div>') +
        card('7. TDS / TCS credit received', '<div class="hint">What deductors and e-commerce operators reported comes here by itself on the portal. There is none in the practice.</div>') +
        card('8. Tax, interest and late fee payable and paid', (filed ? '' : fieldsHtml(F8, r, 'cm_')) + '<div id="cmS8">' + t8(S0(r), r) + '</div><div class="hint">Late fee: ₹50 a day, not above ₹2,000; for a nil return ₹20 a day, not above ₹500 (Central and State tax together). A GSTR-4 cannot be revised.</div>' + foot(reg, filed, 'Pay in cash and file')), ['Dashboard', 'Returns', 'Annual Return', 'GSTR-4']);
      const ALL = F1.concat(F6, F8), read = () => filed ? r : Object.assign({}, r, fieldsRead(ALL, root, 'cm_', {})), back = () => go({ tab: 'gstret', comp: 1, g, fy }), again = () => go({ tab: 'gstret', comp: 1, g, fy, form: '4' });
      const keep = (fn) => { const f = read(); put(key, y => { ALL.forEach(q => { y[q.k] = f[q.k]; }); y.items = y.items || []; if (fn) fn(y); }); };
      if (!filed) $$('[id^=cm_]', root).forEach(i => { i.oninput = () => { const f = read(), s = sums4(d, reg, fy, f, at); $('#cmS6').innerHTML = t6(s, f); $('#cmS8').innerHTML = t8(s, f); }; });
      $('#cmBack').onclick = back;
      $('#cmPrint').onclick = () => { const f = read(), s = S0(f), b = (t) => '<p><b>' + t + '</b></p>'; Print.show(paper('GSTR-4', 'Return for a financial year of a registered person who has opted for the composition levy', reg, 'Financial Year ' + fyText(fy), r, b('3. Aggregate turnover of the preceding year: ' + esc(money(num(f.prev)))) + b('4. Inward supplies') + t4(false) + b('5. As per FORM GST CMP-08') + t5(s) + b('6. Outward supplies and reverse charge') + t6(s, f) + b('8. Payable and paid') + t8(s, f))); };
      if (filed) return;
      const item = (old) => { const specs = item4(); UI.modal({ title: old ? 'Edit supplies' : 'Add supplies', wide: true, body: fieldsHtml(specs, old || {}, 'ci_'), buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Save', cls: 'green', onClick: (bg) => {
        const o = fieldsRead(specs, bg, 'ci_', old || {}); if (fieldsBad(specs, o, bg, 'ci_')) return false; const bad = itemError(o, reg); if (bad) { UI.mark('ci_' + bad[0], true, bg); UI.toast(bad[1], 7000); return false; }
        o.id = o.id || uid(); keep(y => { const k = y.items.findIndex(i => i.id === o.id); if (k < 0) y.items.push(o); else y.items[k] = o; }); again();
      } }] }); };
      $('#cmAdd').onclick = () => item(null); $$('[data-ce]', root).forEach(b => b.onclick = () => item(r.items.find(i => i.id === b.dataset.ce))); $$('[data-cd]', root).forEach(b => b.onclick = () => { keep(y => { y.items = y.items.filter(i => i.id !== b.dataset.cd); }); again(); });
      $('#cmSave').onclick = () => { keep(); UI.toast('Saved', 2500, 'ok'); };
      $('#cmFile').onclick = () => {
        $$('.err', root).forEach(el => el.classList.remove('err')); const f = read(), bad = error4(load(), reg, fy, f, Date.now()); if (bad) { if (bad[0]) { UI.mark('cm_' + bad[0], true, root); UI.toast(bad[1], 7000); } else UI.alert('GSTR-4', bad[1] + '.'); return; }
        keep(); const s = sums4(load(), reg, fy, f, Date.now());
        declare('GSTR-4', (sum4(s.neg) > 0 ? '<b class="red">The CMP-08s declared ' + esc(money(sum4(s.neg))) + ' more than table 6' + (s.nil ? ', which is empty' : '') + '.</b> Go back if the outward supplies are not complete. ' : '') + '<b>' + esc(money(s.total)) + '</b> is paid from the electronic cash ledger for the financial year ' + esc(fyText(fy)) + '.', () => {
          const arn = newArn(homeOf(reg)); put(key, (y, z) => { const n = Date.now(); y.s = sums4(z, reg, fy, y, n); y.neg = y.s.neg; y.status = 'Filed'; y.filedAt = n; y.arn = arn; });
          again(); doneBox('GSTR-4', reg, arn, sum4(s.neg) > 0 ? '<p>' + esc(money(sum4(s.neg))) + ' is carried to the Negative Liability Statement.</p>' : '');
        });
      };
    }
  };
  Object.assign(Training, { Comp });
})(window);
