/* BlitzBook web portal - Training: the annual statement of a PAN, as TRACES and the e-filing portal show it. Practice
   only, like the rest of the group (training.js).

   Form 168    from tax year 2026-27 (section 510 of the Income-tax Act, 2025, rule 245 of the Income-tax Rules, 2026).
               Part A: the particulars of the person. Part B: seven kinds of information - TDS / TCS, specified financial
               transactions, payment of taxes, demand and refund, pending proceedings, completed proceedings, any other.
   Form 26AS   for the financial years up to 2025-26 (the Income-tax Act, 1961): Parts I to X. The taxes paid by challan,
               the financial transactions and the GST turnover are no longer in it: they are in the Annual Information
               Statement (AIS), which is shown under it.

   Where the figures come from, all of it entered in the practice:
     TDS, TCS            the filed quarterly statements that name the PAN (traintds.js); a declaration in Form 121 (the
                         former 15G / 15H) is a line with no tax and that reason
     taxes paid, refund  the challans and the filed returns (trainitax.js)
     demand              the interest and the late fee a filed TDS statement left unpaid, for the PAN of the deductor
     transactions        interest and sales of shares of the filed return
     GST turnover        the filed GSTR-3B of the GSTINs on the PAN (training.js)

   sections() makes the statement once, as tables of plain values; the screen, the print and the Excel file draw it. */
(function (global) {
  'use strict';
  const { r2, fmtD, load, frame, go, card, kvs, table, fpLabel } = Training.kit;
  const { esc, num } = U, money = U.money, TDS_FORMS = Training.TDS_FORMS;

  const NOPAN = 'PANNOTAVBL', NEW_FROM = 2026, DECL = /Form 121/;
  const fyLabel = (fy) => fy + '-' + String(fy + 1).slice(2), ayOf = (fy) => fyLabel(fy + 1);
  const is168 = (fy) => fy >= NEW_FROM, formName = (fy) => is168(fy) ? 'Form 168' : 'Form 26AS';
  const yearRow = (fy) => is168(fy) ? [['Tax Year', fyLabel(fy)]] : [['Financial Year', fyLabel(fy)], ['Assessment Year', ayOf(fy)]];
  const fullName = (u) => [u.fname, u.mname, u.lname].filter(Boolean).join(' ');
  const rowTax = (r) => r2(num(r.tds) + num(r.sc) + num(r.cess)), sum = (l, k) => r2(l.reduce((s, x) => s + num(x[k]), 0));
  const userOf = (d, pan) => d.it.users.find(u => u.pan === pan);
  // The year a challan of income tax belongs to: an assessment year of the old Act, a tax year of the new one
  const fyOfChallan = (c) => +String(c.yr).slice(0, 4) - (c.act === '1961' ? 1 : 0);

  function availableYears(d) {
    const now = new Date(), cur = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1, years = new Set([cur, cur - 1]);
    d.tds.rets.forEach(r => { if (r.status === 'Filed') years.add(r.ty); });
    d.it.challans.forEach(c => years.add(fyOfChallan(c)));
    return Array.from(years).sort((a, b) => b - a);
  }

  // Every PAN of the practice: the taxpayers, the deductees, the deductors and the holders of a GSTIN
  function allPans(d) {
    const pans = new Map(), put = (pan, name) => { if (pan && pan !== NOPAN && !pans.has(pan)) pans.set(pan, { pan, name: name || pan }); };
    d.it.users.forEach(u => put(u.pan, fullName(u)));
    d.tds.rets.forEach(r => { if (r.status === 'Filed') (r.rows || []).forEach(x => put(String(x.pan || '').toUpperCase(), x.name)); });
    d.tds.tans.forEach(t => { if (t.tan) put(t.a.pan, t.a.name); });
    d.gst.regs.forEach(r => { if (r.gstin) put(r.a.pan, r.a.legal); });
    return Array.from(pans.values());
  }

  // ------------------------------------------------------------ the figures
  // The lines of the filed statements of the year that name the PAN
  function lines(d, pan, fy) {
    const out = [];
    d.tds.rets.forEach(r => {
      if (r.status !== 'Filed' || r.ty !== fy) return;
      const t = d.tds.tans.find(x => x.id === r.tan), F = TDS_FORMS[r.form]; if (!t || !t.tan) return;
      (r.rows || []).forEach(x => {
        if (String(x.pan).toUpperCase() !== pan) return;
        const c = F.codes.find(y => y[0] === x.code) || [], ch = d.tds.challans.find(y => y.id === x.ch), tax = rowTax(x);
        out.push({ tcs: !!F.tcs, form: r.form, q: 'Q' + r.q, code: x.code, what: c[1] || '', section: c[4] || '', was: c[5] || x.code, tan: t.tan, name: t.a.name, paidOn: x.paidOn || '', on: x.dedOn || x.paidOn || '', depOn: ch ? ch.paidOn : '', booked: fmtD(new Date(r.filedAt || Date.now())), amt: num(x.amt), tax, decl: !(tax > 0) && DECL.test(x.reason || '') });
      });
    });
    return out;
  }
  const paidTax = (d, pan, fy) => { const u = userOf(d, pan); return u ? d.it.challans.filter(c => c.uid === u.id && fyOfChallan(c) === fy) : []; };
  const MINOR = { 100: 'Advance Tax (100)', 300: 'Self-Assessment Tax (300)', 400: 'Tax on Regular Assessment (400)' };
  const returnOf = (d, pan, fy) => { const u = userOf(d, pan); return u ? d.it.rets.find(r => r.uid === u.id && r.ay === ayOf(fy) && r.status === 'Filed') : null; };
  // The refund of the filed return; the practice pays it 30 days after the filing
  function refunds(d, pan, fy) {
    const r = returnOf(d, pan, fy); if (!r || !r.calc || !(r.calc.refund > 0)) return [];
    const on = num(r.filedAt) + 30 * 86400000, paid = on <= Date.now();
    return [{ ay: r.ay, mode: paid ? 'Direct Credit (ECS)' : '-', amt: r.calc.refund, intr: 0, on: paid ? fmtD(new Date(on)) : '-', note: paid ? 'Paid' : 'Being processed' }];
  }
  // What the processing of the TDS statements of this deductor demands: interest and late fee its challans do not hold
  function defaults(d, pan, fy) {
    return d.tds.rets.filter(r => r.status === 'Filed' && r.ty === fy).map(r => {
      const t = d.tds.tans.find(x => x.id === r.tan); if (!t || t.a.pan !== pan) return null;
      const v = Training.tdsValidate(d, r, r.filedAt || Date.now()), intr = Math.max(0, r2(v.intr - sum(v.chs, 'intr'))), fee = Math.max(0, r2(v.fee - sum(v.chs, 'fee')));
      return intr + fee > 0 ? { tan: t.tan, form: r.form, q: 'Q' + r.q, intr, fee, total: r2(intr + fee) } : null;
    }).filter(Boolean);
  }
  // Transactions the banks and the depositories report, from the figures of the filed return
  function sft(d, pan, fy) {
    const r = returnOf(d, pan, fy), x = (r && r.d) || {}, os = x.os || {}, cg = x.cg || {}, out = [];
    const add = (code, what, src, amt) => { if (num(amt) > 0) out.push({ code, what, src, amt: num(amt) }); };
    add('SFT-016(SB)', 'Interest income: savings account', 'Bank', os.sav); add('SFT-016(TD)', 'Interest income: term deposit', 'Bank', os.dep);
    add('SFT-017', 'Sale of listed shares and units of equity funds', 'Depository', num(cg.ca_sale) + num(cg.cc_sale));
    return out;
  }
  // The outward supplies of the filed GSTR-3B of the GSTINs on the PAN: the taxable value, without the tax; 3.1(d) is inward
  function gst(d, pan, fy) {
    const out = [], R = d.gst.rets || {}, SUP = ['a', 'b', 'c', 'e'], T = ['iamt', 'camt', 'samt', 'csamt'];
    Object.keys(R).forEach(k => {
      const m = /^(.+)\.(\d{6})\.3B$/.exec(k); if (!m || R[k].status !== 'Filed' || m[1].slice(2, 12) !== pan) return;
      const mo = +m[2].slice(0, 2), y = +m[2].slice(2); if ((mo >= 4 ? y : y - 1) !== fy) return;
      const t = R[k].t31 || {}, reg = d.gst.regs.find(r => r.gstin === m[1]);
      out.push({ gstin: m[1], name: reg ? ((reg.b || {}).biz || {}).trade || reg.a.legal : m[1], ord: y * 100 + mo, fp: fpLabel(m[2]), val: r2(SUP.reduce((s, r) => s + num((t[r] || {}).txval), 0)), tax: r2(SUP.concat(['d']).reduce((s, r) => s + T.reduce((q, c) => q + num((t[r] || {})[c]), 0), 0)) });
    });
    return out.sort((a, b) => a.ord - b.ord);
  }

  // ------------------------------------------------------------ the statement
  /* [{ id, group, title, heads, rows, total, none }]: a head that begins with # is a column of amounts, and 'total' names
     the row of totals (made here from those columns). group = the heading the section stands under. */
  function sections(d, pan, fy) {
    const L = lines(d, pan, fy), tds = L.filter(x => !x.tcs && x.tax > 0), tcs = L.filter(x => x.tcs && x.tax > 0), decl = L.filter(x => x.decl), pay = paidTax(d, pan, fy), ref = refunds(d, pan, fy), def = defaults(d, pan, fy), tr = sft(d, pan, fy), g = gst(d, pan, fy);
    const S = (id, group, title, heads, rows, none, total) => ({ id, group, title, heads, rows, none, total });
    const payT = ['BSR Code', 'Date of Deposit', 'Challan Serial No.', 'CRN', 'Minor Head', '#Tax and other amounts (₹)'], payR = pay.map(c => [c.bsr, c.paidOn, c.serial, c.crn, MINOR[c.minor] || c.minor, num(c.total)]);
    const sftT = ['Information Code', 'Information Description', 'Information Source', '#Amount (₹)'], sftR = tr.map(x => [x.code, x.what, x.src, x.amt]);
    const gstT = ['GSTIN', 'Trade Name', 'Return Period', '#Turnover (₹)', '#Tax (₹)'], gstR = g.map(x => [x.gstin, x.name, x.fp, x.val, x.tax]);
    const payNone = 'No tax paid by challan. Pay advance tax or self-assessment tax through e-Pay Tax on the Income Tax tab.', sftNone = 'No transaction reported. Interest and sales of shares of the filed return appear here.', gstNone = 'No GST turnover. It comes from the filed GSTR-3B of a GSTIN on this PAN.';
    if (is168(fy)) {
      const B1 = '1. TDS / TCS Information', B4 = '4. Demand and Refund';
      return [
        S('asTds', B1, 'Tax Deducted at Source', ['TAN of Deductor', 'Name of Deductor', 'Form', 'Quarter', 'Section', 'Payment Code', 'Nature of Payment', 'Date of Payment / Credit', '#Amount Paid / Credited (₹)', '#Tax Deducted (₹)', '#TDS Deposited (₹)', 'Status of Booking'], tds.map(x => [x.tan, x.name, x.form, x.q, x.section, x.code, x.what, x.paidOn, x.amt, x.tax, x.depOn ? x.tax : 0, x.depOn ? 'F' : 'U']), 'No TDS entries. When a filed statement (Form 138, 140 or 144) names this PAN, its entries appear here.', 'Total'),
        S('asDecl', B1, 'Payments without deduction on a declaration (Form 121, the former Form 15G / 15H)', ['TAN of Deductor', 'Name of Deductor', 'Section', 'Payment Code', 'Nature of Payment', 'Date of Payment / Credit', '#Amount Paid / Credited (₹)'], decl.map(x => [x.tan, x.name, x.section, x.code, x.what, x.paidOn, x.amt]), 'No payment on a declaration in Form 121.', 'Total'),
        S('asTcs', B1, 'Tax Collected at Source', ['TAN of Collector', 'Name of Collector', 'Quarter', 'Section', 'Collection Code', 'Nature of Receipt', 'Date of Collection', '#Amount Paid / Debited (₹)', '#Tax Collected (₹)', '#TCS Deposited (₹)', 'Status of Booking'], tcs.map(x => [x.tan, x.name, x.q, x.section, x.code, x.what, x.on, x.amt, x.tax, x.depOn ? x.tax : 0, x.depOn ? 'F' : 'U']), 'No TCS entries. When a filed Form 143 names this PAN, its entries appear here.', 'Total'),
        S('asSft', '2. Specified Financial Transactions (SFT)', '', sftT, sftR, sftNone, ''),
        S('asPaid', '3. Payment of Taxes', '', payT, payR, payNone, 'Total'),
        S('asDemand', B4, 'Demand: processing of TDS / TCS statements', ['TAN', 'Form', 'Quarter', '#Interest (₹)', '#Fee for late statement, section 427 (₹)', '#Total (₹)'], def.map(x => [x.tan, x.form, x.q, x.intr, x.fee, x.total]), 'No demand is outstanding.', 'Total'),
        S('asRefund', B4, 'Refund', ['Year', 'Mode', '#Amount of Refund (₹)', '#Interest (₹)', 'Date of Payment', 'Remarks'], ref.map(x => [x.ay, x.mode, x.amt, x.intr, x.on, x.note]), 'No refund.', ''),
        S('asPend', '5. Pending Proceedings', '', [], [], 'No proceeding is pending. Assessments are not practised here.', ''),
        S('asDone', '6. Completed Proceedings', '', [], [], 'No proceeding is completed.', ''),
        S('asGst', '7. Any Other Information', 'GST turnover (GSTR-3B)', gstT, gstR, gstNone, 'Total')
      ];
    }
    const AIS = 'Annual Information Statement (AIS)', P = (n, t) => 'PART-' + n + ' - ' + t, prop = ['Acknowledgement Number', 'Name', 'PAN', 'Transaction Date', '#Total Transaction Amount (₹)', '#Total TDS Deposited (₹)'], notHere = 'No transactions present.';
    return [
      S('asTds', P('I', 'Details of Tax Deducted at Source'), '', ['Name of Deductor', 'TAN of Deductor', 'Section', 'Transaction Date', 'Status of Booking', 'Date of Booking', '#Amount Paid / Credited (₹)', '#Tax Deducted (₹)', '#TDS Deposited (₹)'], tds.map(x => [x.name, x.tan, x.was, x.paidOn, x.depOn ? 'F' : 'U', x.booked, x.amt, x.tax, x.depOn ? x.tax : 0]), 'No transactions present. The TDS practice begins with tax year 2026-27: its statements show in Form 168 of that year.', 'Total'),
      S('asDecl', P('II', 'Details of Tax Deducted at Source for 15G / 15H'), '', ['Name of Deductor', 'TAN of Deductor', 'Section', 'Transaction Date', '#Amount Paid / Credited (₹)', '#Tax Deducted (₹)'], decl.map(x => [x.name, x.tan, x.was, x.paidOn, x.amt, 0]), notHere, 'Total'),
      S('asP3', P('III', 'Details of Transactions under Proviso to section 194B / First Proviso to sub-section (1) of section 194R / Proviso to sub-section (1) of section 194S / Sub-section (2) of section 194BA'), '', ['Name of Deductor', 'TAN of Deductor', '#Amount Paid / Credited (₹)'], [], notHere, ''),
      S('asP4', P('IV', 'Details of Tax Deducted at Source u/s 194IA / 194IB / 194M / 194S (For Seller / Landlord of Property / Contractors or Professionals / Seller of Virtual Digital Asset)'), '', prop, [], notHere, ''),
      S('asP5', P('V', 'Details of Transactions under Proviso to sub-section (1) of section 194S as per Form 26QE (For Seller of Virtual Digital Asset)'), '', prop, [], notHere, ''),
      S('asTcs', P('VI', 'Details of Tax Collected at Source'), '', ['Name of Collector', 'TAN of Collector', 'Section', 'Transaction Date', 'Status of Booking', 'Date of Booking', '#Amount Paid / Debited (₹)', '#Tax Collected (₹)', '#TCS Deposited (₹)'], tcs.map(x => [x.name, x.tan, x.was, x.on, x.depOn ? 'F' : 'U', x.booked, x.amt, x.tax, x.depOn ? x.tax : 0]), notHere, 'Total'),
      S('asRefund', P('VII', 'Details of Paid Refund'), '', ['Assessment Year', 'Mode', '#Amount of Refund (₹)', '#Interest (₹)', 'Date of Payment', 'Remarks'], ref.map(x => [x.ay, x.mode, x.amt, x.intr, x.on, x.note]), 'No refund. When a filed return shows a refund, it appears here.', ''),
      S('asP8', P('VIII', 'Details of Tax Deducted at Source u/s 194IA / 194IB / 194M / 194S (For Buyer / Tenant of Property / Person making payment to Contractors or Professionals / Buyer of Virtual Digital Asset)'), '', prop, [], notHere, ''),
      S('asP9', P('IX', 'Details of Transactions / Demand Payments under Proviso to sub-section (1) of section 194S as per Form 26QE (For Buyer of Virtual Digital Asset)'), '', prop, [], notHere, ''),
      S('asDemand', P('X', 'TDS / TCS Defaults (Processing of Statements)'), '', ['TAN', 'Form', 'Quarter', '#Interest (₹)', '#Late Filing Fee u/s 234E (₹)', '#Total Default (₹)'], def.map(x => [x.tan, x.form, x.q, x.intr, x.fee, x.total]), notHere, 'Total'),
      S('asPaid', AIS, 'Payment of Taxes', payT, payR, payNone, 'Total'),
      S('asSft', AIS, 'SFT Information', sftT, sftR, sftNone, ''),
      S('asGst', AIS, 'Other Information: GST turnover (GSTR-3B)', gstT, gstR, gstNone, 'Total')
    ];
  }
  const isNum = (h) => h[0] === '#', headOf = (h) => h.replace(/^#/, '');
  // The row of totals of a section: its name in the first column, the sums under the columns of amounts
  const totalRow = (s) => s.total && s.rows.length ? s.heads.map((h, i) => isNum(h) ? r2(s.rows.reduce((t, r) => t + num(r[i]), 0)) : i ? '' : s.total) : null;
  const credit = (d, pan, fy) => { const L = lines(d, pan, fy).filter(x => x.depOn), a = sum(L.filter(x => !x.tcs), 'tax'), b = sum(L.filter(x => x.tcs), 'tax'), c = r2(paidTax(d, pan, fy).reduce((s, x) => s + num(x.total), 0)); return { tds: a, tcs: b, paid: c, total: r2(a + b + c) }; };
  const BOOKING = [['F', 'Final: the tax is deposited and matched with the challan'], ['U', 'Unmatched: no matching challan; the credit is not final'], ['P', 'Provisional: a government deductor, the payment is still to be verified'], ['O', 'Overbooked: more is claimed in the statement than the challan holds']];
  // Part A of Form 168, and the head of Form 26AS
  function person(d, pan, fy) {
    const u = userOf(d, pan) || {}, t = (d.tds.tans.find(x => x.a.pan === pan) || {}).a || {}, g = (d.gst.regs.find(r => r.gstin && r.a.pan === pan) || {}).a || {}, name = (allPans(d).find(x => x.pan === pan) || {}).name || pan;
    return is168(fy) ? [['Name', name], ['Date of Birth / Incorporation', u.dob || t.born || '-'], ['PAN', pan], ['Address', u.address || u.addr || [t.flat, t.road, t.city, t.pin].filter(Boolean).join(', ') || '-'], ['Email', u.email || t.email || g.email || '-'], ['Contact Number', u.mobile || t.mobile || g.mobile || '-']].concat(yearRow(fy)) : [['Permanent Account Number (PAN)', pan], ['Name of Assessee', name]].concat(yearRow(fy));
  }
  const under = (fy) => is168(fy) ? 'Annual Information Statement under section 510 of the Income-tax Act, 2025 and rule 245 of the Income-tax Rules, 2026' : 'Annual Tax Statement under the Income-tax Act, 1961';

  // ------------------------------------------------------------ the view
  const F26AS = {
    sections, allPans, credit,
    open(p) {
      const d = load(), pans = allPans(d), crumbs = ['e-File', 'Income Tax Returns', 'View Form 26AS / Form 168'];
      const about = '<p><b>Form 168</b> is the annual statement from tax year 2026-27, under the Income-tax Act, 2025. <b>Form 26AS</b> stays for the financial years up to 2025-26, whose returns are still filed on it. Choose the year: the form follows it.</p>';
      if (!pans.length) {
        frame('Training: Form 168 / Form 26AS', '26as', card('The annual statement of a PAN', about +
          '<p>Register a taxpayer on the Income Tax tab, or file a TDS statement on the TDS / TCS tab that names a PAN as deductee. Any PAN of the practice is then shown here.</p>' +
          '<div class="btnrow"><button class="btn green" id="asReg">Register on Income Tax</button><button class="btn blue" id="asGoTds">TDS / TCS</button></div>'), crumbs);
        $('#asReg').onclick = () => go({ tab: 'itax' }); $('#asGoTds').onclick = () => go({ tab: 'tds' });
        return;
      }
      const years = availableYears(d), pan = pans.some(x => x.pan === p.pan) ? p.pan : pans[0].pan, fy = years.includes(+p.fy) ? +p.fy : years[0];
      frame('Training: Form 168 / Form 26AS', '26as',
        card('The annual statement of a PAN', about + '<div class="grid2">' + UI.field('PAN', UI.select('asPan', pans.map(x => [x.pan, x.pan + '  ' + x.name]), pan), { req: true }) +
          UI.field('Year', UI.select('asFy', years.map(y => [y, is168(y) ? 'Tax Year ' + fyLabel(y) + ' (Form 168)' : 'Financial Year ' + fyLabel(y) + ', Assessment Year ' + ayOf(y) + ' (Form 26AS)']), fy), { req: true }) + '</div>' +
          '<div class="btnrow"><button class="btn green" id="asView">View / Download</button></div>') + (p.pan && p.fy ? F26AS.statement(d, pan, fy) : ''), crumbs);
      const show = () => go({ tab: '26as', pan: UI.val('asPan'), fy: UI.val('asFy') });
      $('#asPan').onchange = show; $('#asFy').onchange = show; $('#asView').onclick = show;
      if ($('#asPrint')) $('#asPrint').onclick = () => Print.show(F26AS.printHtml(d, pan, fy));
      if ($('#asXls')) $('#asXls').onclick = () => F26AS.downloadXls(d, pan, fy);
    },
    statement(d, pan, fy) {
      const c = credit(d, pan, fy), cell = (h, v) => '<td class="' + (isNum(h) ? 'num' : 'left') + '">' + (isNum(h) && v !== '' ? money(v) : esc(v)) + '</td>';
      let group = '', html = '<div style="text-align:center;margin-bottom:12px"><div class="trn-sub" style="font-size:14px">' + esc(formName(fy)) + '</div><div class="hint">' + esc(under(fy)) + '</div></div>' +
        (is168(fy) ? '<div class="trn-h">Part A: Particulars of the Person</div>' : '') + kvs(person(d, pan, fy).map(r => [r[0], esc(r[1])])) +
        '<div class="btnrow" style="margin-top:10px"><button class="btn outline" id="asPrint">Print</button><button class="btn outline" id="asXls">Download Excel</button></div>' +
        '<div class="trn-sub" style="margin:14px 0 6px">Credit for the return</div>' + table(['#TDS deposited (₹)', '#TCS deposited (₹)', '#Taxes paid by challan (₹)', '#Total (₹)'], ['<tr>' + ['tds', 'tcs', 'paid', 'total'].map(k => '<td class="num">' + (k === 'total' ? '<b>' + money(c[k]) + '</b>' : money(c[k])) + '</td>').join('') + '</tr>'], 'asCredit') +
        (is168(fy) ? '<div class="trn-h" style="margin-top:16px">Part B: Nature of Information</div>' : '');
      sections(d, pan, fy).forEach(s => {
        if (s.group !== group) { group = s.group; html += '<div class="trn-h" style="margin:16px 0 6px">' + esc(group) + '</div>'; if (/AIS/.test(group)) html += '<div class="hint" style="margin-bottom:6px">Not part of Form 26AS any more: on the e-filing portal these are read in the AIS.</div>'; }
        if (s.title) html += '<div class="trn-sub" style="margin:10px 0 6px">' + esc(s.title) + '</div>';
        const t = totalRow(s);
        html += table(['Sr. No.'].concat(s.heads), s.rows.map((r, i) => '<tr><td>' + (i + 1) + '</td>' + r.map((v, j) => cell(s.heads[j], v)).join('') + '</tr>').concat(t ? ['<tr class="total"><td></td>' + t.map((v, j) => cell(s.heads[j], v)).join('') + '</tr>'] : []), s.id, s.none);
      });
      html += '<div class="trn-sub" style="margin:16px 0 6px">Status of Booking</div>' + table(['Legend', 'Meaning'], BOOKING.map(b => '<tr><td><b>' + b[0] + '</b></td><td class="left">' + esc(b[1]) + '</td></tr>'), 'asLegend');
      return card('', html);
    },
    printHtml(d, pan, fy) {
      const td = (v, right, bold) => '<td style="border:1px solid #999;padding:3px 5px;font-size:8pt' + (right ? ';text-align:right' : '') + (bold ? ';font-weight:bold;background:#f0f0f0' : '') + '">' + esc(v) + '</td>';
      const row = (r, heads, bold) => '<tr>' + r.map((v, i) => td(isNum(heads[i]) && v !== '' ? U.indianNumber(v) : v, isNum(heads[i]), bold)).join('') + '</tr>';
      let group = '', body = '<div style="font-family:Arial,sans-serif;font-size:9.5pt;color:#111"><div style="text-align:center;border:2px solid #b00;color:#b00;padding:6px;font-weight:bold;margin-bottom:12px">TRAINING COPY: FOR TRAINING AND EDUCATIONAL PURPOSE ONLY. Made in BlitzBook for classroom practice; not an official ' + esc(formName(fy)) + '.</div>' +
        '<div style="text-align:center"><b>' + esc(formName(fy).toUpperCase()) + '</b><br>' + esc(under(fy)) + '</div>' + (is168(fy) ? '<p><b>Part A: Particulars of the Person</b></p>' : '<br>') +
        '<table style="width:100%;border-collapse:collapse">' + person(d, pan, fy).map(r => '<tr>' + td(r[0], false, true) + td(r[1]) + '</tr>').join('') + '</table>' + (is168(fy) ? '<p><b>Part B: Nature of Information</b></p>' : '');
      sections(d, pan, fy).forEach(s => {
        if (s.group !== group) { group = s.group; body += '<p style="margin:12px 0 4px"><b>' + esc(group) + '</b></p>'; }
        if (s.title) body += '<p style="margin:6px 0 4px">' + esc(s.title) + '</p>';
        const t = totalRow(s);
        body += s.rows.length ? '<table style="width:100%;border-collapse:collapse"><tr>' + s.heads.map(h => td(headOf(h), isNum(h), true)).join('') + '</tr>' + s.rows.map(r => row(r, s.heads)).join('') + (t ? row(t, s.heads, true) : '') + '</table>' : '<div style="font-size:8.5pt;color:#555">No transactions present.</div>';
      });
      return Print.page(formName(fy).replace(' ', '') + '_' + pan + '_' + fyLabel(fy), Print.PAPERS.A4.css, '12mm 10mm', body + '</div>');
    },
    downloadXls(d, pan, fy) {
      const S = sections(d, pan, fy), n = Math.max(2, ...S.map(s => s.heads.length)), pad = (r) => r.concat(Array(Math.max(0, n - r.length)).fill('')), rows = person(d, pan, fy).map(pad); let group = '';
      S.forEach(s => {
        rows.push(pad([])); if (s.group !== group) { group = s.group; rows.push(pad([group])); } if (s.title) rows.push(pad([s.title]));
        if (!s.rows.length) { rows.push(pad(['No transactions present.'])); return; }
        rows.push(pad(s.heads.map(headOf))); s.rows.forEach(r => rows.push(pad(r))); const t = totalRow(s); if (t) rows.push(pad(t));
      });
      UI.xls(formName(fy).replace(' ', '') + '_' + pan + '_' + fyLabel(fy), pad([formName(fy)]), rows);
    }
  };

  Object.assign(Training, { F26AS });
})(window);
