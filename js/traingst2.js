/* BlitzBook web portal - Training: GSTR-2A and GSTR-2B, the statements of input tax credit the GST portal drafts for a
   registered person from what the suppliers filed. Practice only, like the rest of the group (training.js).

   GSTR-2A  what the suppliers reported for a return period. It is live: a document is there as soon as its supplier
            files, however late.
   GSTR-2B  drafted once, on the 14th of the next month, and not changed afterwards: the documents filed from the 12th
            of the month to the 11th of the next one, whatever period they belong to. It says which credit is available
            and which is not, and table 4 of GSTR-3B is filled from it.

   Where the documents come from: the GSTR-1 filed in this practice under another GSTIN of the class (its B2B invoices
   and its credit / debit notes to this GSTIN), and the suppliers' documents entered here, kept with the returns
   under <GSTIN>.<period>.2B. */
(function (global) {
  'use strict';
  const { r2, uid, fmtD, PAT, RATES, sc, stateOf, load, save, fieldsHtml, fieldsRead, fieldsBad, frame, go, card, kvs, table, gstinFor, TAXK, TAXL, zero4, add4, recTotal, secOf, homeOf, regByGstin, approved, fpOf, fpLabel, fpOrd, fyOfFp, retKey, periodError, posName, ret1, ret3, Ret3 } = Training.kit;
  const { esc, num } = U, money = U.money, KEY = '2B';
  const KINDS = { B2B: 'Invoice (B2B)', C: 'Credit Note', D: 'Debit Note', ISD: 'ISD Invoice', IMPG: 'Import of Goods (Bill of Entry)' };
  const endOf = (fp) => new Date(+fp.slice(2), +fp.slice(0, 2), 1).getTime() - 1;                     // the last moment of the month
  // The days a GSTR-2B covers (12th of the month to 11th of the next) and the day it is drafted (the 14th)
  const windowOf = (fp) => { const y = +fp.slice(2), m = +fp.slice(0, 2); return { from: new Date(y, m - 1, 12).getTime(), to: new Date(y, m, 12).getTime() - 1, at: new Date(y, m, 14).getTime() }; };
  // The GSTR-2B a document filed on that day comes into
  const in2B = (ms) => { const d = new Date(ms), b = new Date(d.getFullYear(), d.getMonth() + (d.getDate() >= 12 ? 0 : -1), 1); return fpOf(b.getMonth(), b.getFullYear()); };

  // The documents entered here for a period, as the statement lists them
  const entered = (d, g, fp) => ((d.gst.rets[retKey(g, fp, KEY)] || {}).docs || []).map(x => Object.assign({ fp, own: true }, x));
  // The documents of the other practice GSTINs' filed GSTR-1 that name this GSTIN
  function fromClass(d, g) {
    const out = [];
    Object.keys(d.gst.rets).forEach(k => {
      const m = /^(.+)\.(\d{6})\.1$/.exec(k), r = d.gst.rets[k]; if (!m || m[1] === g || !r || r.status !== 'Filed') return;
      const reg = regByGstin(d, m[1]), name = reg ? ((reg.b || {}).biz || {}).trade || reg.a.legal : m[1];
      ['b2b', 'cdnr'].forEach(id => ((r.secs || {})[id] || []).forEach(rec => { if (String(rec.ctin || '').toUpperCase() !== g) return; const t = recTotal(secOf(id), rec);
        out.push(Object.assign({ id: k + '.' + rec.id, kind: id === 'b2b' ? 'B2B' : rec.ntty === 'D' ? 'D' : 'C', ctin: m[1], name, num: rec.inum || rec.nt_num, date: rec.idt || rec.nt_dt, pos: String(rec.pos || ''), rchrg: !!rec.rchrg, val: num(rec.val), fp: m[2], filed: num(r.filedAt) }, t)); }));
    });
    // (and the ISD invoices of a GSTR-6 filed in this practice that distribute credit to this GSTIN: traingstx.js)
    Object.keys(d.gst.rets).forEach(k => {
      const m = /^(.+)\.(\d{6})\.6$/.exec(k), r = d.gst.rets[k]; if (!m || m[1] === g || !r || r.status !== 'Filed') return;
      const reg = regByGstin(d, m[1]), name = reg ? ((reg.b || {}).biz || {}).trade || reg.a.legal : m[1];
      ((r.secs || {}).dist || []).forEach(x => { if (String(x.ctin || '').toUpperCase() !== g) return; out.push({ id: k + '.' + x.id, kind: 'ISD', ctin: m[1], name, num: x.inum, date: x.idt, pos: '', rchrg: false, val: r2(num(x.iamt) + num(x.camt) + num(x.samt) + num(x.csamt)), fp: m[2], filed: num(r.filedAt), txval: 0, iamt: num(x.iamt), camt: num(x.camt), samt: num(x.samt), csamt: num(x.csamt), inelig: x.elig === 'I' }); });
    });
    return out;
  }
  const withFiled = (x) => Object.assign({}, x, { filed: x.filed || U.dateMs(x.filedOn) || 0 });
  // GSTR-2A of a period: the documents the suppliers reported for it, filed by now
  const view2A = (d, g, fp) => entered(d, g, fp).map(withFiled).concat(fromClass(d, g).filter(x => x.fp === fp)).filter(x => x.filed <= Date.now());
  /* Whether the credit of a document is available, as GSTR-2B says: not when the place of supply is the supplier's own
     State and the recipient is in another, nor when the supplier filed after 30 November following the financial
     year of the document (section 16(4)). '' when it is. */
  function blocked(x, home) {
    if (x.inelig) return 'Distributed by the Input Service Distributor as ineligible credit';
    if (x.kind !== 'IMPG' && x.kind !== 'ISD' && x.pos && x.pos !== home && x.pos === String(x.ctin).slice(0, 2)) return 'The place of supply and the supplier are in the same State (' + posName(x.pos) + '), and the recipient is in another';
    const ms = U.dateMs(x.date), dt = new Date(ms), fy = dt.getMonth() >= 3 ? dt.getFullYear() : dt.getFullYear() - 1;
    if (ms && x.filed > new Date(fy + 1, 11, 1).getTime() - 1) return 'Filed after 30 November ' + (fy + 1) + ', the time limit of section 16(4)';
    return '';
  }
  // GSTR-2B of a period: what was filed in its window, the available and the blocked credit apart, part by part
  const PARTS = [['reg', 'I', 'All other ITC - Supplies from registered persons other than reverse charge', '4(A)(5)', '4(D)(2)'], ['isd', 'II', 'Inward Supplies from ISD', '4(A)(4)', '4(D)(2)'], ['rcm', 'III', 'Inward Supplies liable for reverse charge', '3.1(d), 4(A)(3)', '3.1(d), 4(D)(2)'], ['imp', 'IV', 'Import of Goods', '4(A)(1)', '4(D)(2)'], ['note', 'B', 'Credit notes, net-off against the ITC above', '4(A)', '4(D)(2)']];
  // (a credit note on a reverse charge supply comes off that supply: less tax to pay in 3.1(d), less credit in 4(A)(3))
  const partOf = (x) => x.rchrg ? 'rcm' : x.kind === 'C' ? 'note' : x.kind === 'ISD' ? 'isd' : x.kind === 'IMPG' ? 'imp' : 'reg';
  function make2B(d, reg, fp) {
    const g = reg.gstin, home = homeOf(reg), w = windowOf(fp), docs = [];
    Object.keys(d.gst.rets).forEach(k => { const m = /^(.+)\.(\d{6})\.2B$/.exec(k); if (m && m[1] === g) docs.push(...entered(d, g, m[2]).map(withFiled)); });
    /* (a document the recipient rejected or keeps pending in the Invoice Management System is left out: traingstx.js) */
    const list = docs.concat(fromClass(d, g)).filter(x => x.filed >= w.from && x.filed <= w.to && !(Training.imsOut && Training.imsOut(d, g, x))).map(x => Object.assign(x, { part: partOf(x), why: blocked(x, home) }));
    const sum = { yes: {}, no: {} }; PARTS.forEach(p => { sum.yes[p[0]] = zero4(); sum.no[p[0]] = zero4(); });
    list.forEach(x => add4(sum[x.why ? 'no' : 'yes'][x.part], x, x.kind === 'C' && x.part === 'rcm' ? -1 : 1));
    return { fp, at: w.at, from: w.from, to: w.to, ready: Date.now() >= w.at, list, sum };
  }
  /* Table 4 of GSTR-3B (and 3.1(d), the reverse charge to be paid) from a GSTR-2B. A credit note is taken off the
     credit of 4(A)(5); when it is more than that credit the rest is a reversal, 4(B)(2). */
  function to3B(two) {
    const y = two.sum.yes, n = two.sum.no, four = (o) => { const r = {}; TAXK.forEach(k => { r[k] = r2(o[k]); }); return r; }, t4 = { a1: { iamt: y.imp.iamt, csamt: y.imp.csamt }, a3: four(y.rcm), a4: four(y.isd), a5: {}, b2: {}, d2: {} }; TAXK.forEach(k => { t4.a3[k] = Math.max(0, t4.a3[k]); });
    TAXK.forEach(k => { const net = r2(y.reg[k] - y.note[k]); t4.a5[k] = Math.max(0, net); t4.b2[k] = Math.max(0, r2(-net)); t4.d2[k] = Math.max(0, r2(n.reg[k] + n.isd[k] + n.rcm[k] + n.imp[k] - n.note[k])); });
    const d31 = zero4(); add4(d31, y.rcm); add4(d31, n.rcm); ['txval'].concat(TAXK).forEach(k => { d31[k] = Math.max(0, d31[k]); });
    return { t4, d31 };
  }

  const FIELDS = [{ k: 'kind', t: 'Document', ty: 'sel', o: Object.keys(KINDS).map(k => [k, KINDS[k]]), def: 'B2B', req: true }, { k: 'ctin', t: 'GSTIN of the Supplier', pat: 'gstin', up: true, hint: 'Not for an import of goods' }, { k: 'name', t: 'Trade / Legal Name (for an import, the port)', req: true, up: true }, { k: 'num', t: 'Document Number', req: true }, { k: 'date', t: 'Document Date', ty: 'date', req: true },
    { k: 'pos', t: 'Place of Supply', ty: 'sel', o: [], req: true }, { k: 'txval', t: 'Taxable Value', ty: 'num', req: true }, { k: 'rt', t: 'Rate (%)', ty: 'sel', o: RATES.map(String), def: '18', req: true }, { k: 'csamt', t: 'Cess', ty: 'num' }, { k: 'filedOn', t: 'Filed by the Supplier on', ty: 'date', req: true, hint: 'The day the supplier filed the GSTR-1 of this period. It decides which GSTR-2B has the document' }, { k: 'rchrg', t: 'Supply attracts Reverse Charge', ty: 'chk' }];
  // The tax of an entered document: Integrated Tax when the supplier is in a State other than the place of supply, or on an import
  function taxOf(o) { const inter = o.kind === 'IMPG' || String(o.ctin).slice(0, 2) !== String(o.pos), t = r2(num(o.txval) * num(o.rt) / 100), h = r2(t / 2); o.iamt = inter ? t : 0; o.camt = inter ? 0 : h; o.samt = inter ? 0 : h; o.csamt = r2(o.csamt); o.val = r2(num(o.txval) + o.iamt + o.camt + o.samt + o.csamt); return o; }
  function docError(o, g, fp, others) {
    const ms = U.dateMs(o.date), f = U.dateMs(o.filedOn), imp = o.kind === 'IMPG';
    if (!imp && !PAT.gstin[0].test(o.ctin || '')) return ['ctin', 'Give the GSTIN of the supplier (15 characters)'];
    if (!imp && !stateOf(o.ctin.slice(0, 2))) return ['ctin', 'The first two digits of a GSTIN are a State code: ' + o.ctin.slice(0, 2) + ' is none'];
    if (o.ctin === g) return ['ctin', 'This is your own GSTIN: the statement lists the documents of your suppliers'];
    if (ms > endOf(fp)) return ['date', 'The document is dated after ' + fpLabel(fp)];
    if (!(num(o.txval) > 0)) return ['txval', 'The taxable value must be more than zero'];
    if (imp && o.rchrg) return ['rchrg', 'The tax of an import of goods is paid at the customs, not under reverse charge'];
    if (f > Date.now()) return ['filedOn', 'The supplier cannot have filed on a day to come'];
    if (!imp && f <= endOf(fp)) return ['filedOn', 'A GSTR-1 for ' + fpLabel(fp) + ' is filed after the month is over'];
    if (imp && f < ms) return ['filedOn', 'The bill of entry cannot reach the portal before its date'];
    if (others.some(x => x.id !== o.id && x.kind === o.kind && (x.ctin || '') === (o.ctin || '') && String(x.num).toUpperCase() === String(o.num).toUpperCase())) return ['num', 'The document ' + o.num + ' of this supplier is already there'];
    return null;
  }
  // Suppliers made up for a class: in the State, outside it, under reverse charge, a credit note, a hotel elsewhere, one who filed late, an import
  function samples(reg, fp) {
    const home = homeOf(reg), far = home === '27' ? '29' : '27', y = +fp.slice(2), m = +fp.slice(0, 2), day = (n) => U.pad(n) + '/' + U.pad(m) + '/' + y, today = Date.now(), on = (dt) => fmtD(new Date(Math.min(dt.getTime(), today))), time = on(new Date(y, m, 10)), late = on(new Date(y, m, 25));
    const A = gstinFor(home, 'AAACS4321A', 1), B = gstinFor(far, 'AAAFM5678A', 1), C = gstinFor(home, 'AAACT9012A', 1), H = gstinFor(far, 'AAACH3456A', 1);
    return [{ kind: 'B2B', ctin: A, name: 'SRI STEEL TRADERS', num: 'SST/' + m + '1', date: day(5), pos: home, txval: 100000, rt: '18', filedOn: time }, { kind: 'B2B', ctin: B, name: 'METRO PACKAGING', num: 'MP-' + m + '07', date: day(9), pos: home, txval: 40000, rt: '18', filedOn: time },
      { kind: 'C', ctin: A, name: 'SRI STEEL TRADERS', num: 'SST/CN/' + m, date: day(18), pos: home, txval: 10000, rt: '18', filedOn: time }, { kind: 'B2B', ctin: C, name: 'TEJA GOODS TRANSPORT', num: 'TGT' + m + '22', date: day(12), pos: home, txval: 20000, rt: '5', rchrg: true, filedOn: time },
      { kind: 'B2B', ctin: H, name: 'HARBOUR HOTELS', num: 'HH/' + m + '/88', date: day(15), pos: far, txval: 12000, rt: '18', filedOn: time }, { kind: 'B2B', ctin: B, name: 'METRO PACKAGING', num: 'MP-' + m + '31', date: day(27), pos: home, txval: 25000, rt: '18', filedOn: late },
      { kind: 'IMPG', ctin: '', name: 'NHAVA SHEVA', num: String(4000000 + m * 1000 + 17), date: day(20), pos: home, txval: 60000, rt: '18', filedOn: day(22) }].map(o => taxOf(Object.assign({ id: uid(), csamt: 0, rchrg: false }, o)));
  }

  const Gst2 = {
    open(p) {
      const d = load(), regs = approved(d), crumbs = ['Dashboard', 'Returns'];
      if (!regs.length) { frame('Training: GSTR-2A / GSTR-2B', 'gst2', card('GSTR-2A and GSTR-2B', '<p>The statements are drafted for a GSTIN. Apply for a practice registration first; once it is approved its dummy GSTIN appears here.</p><div class="btnrow"><button class="btn green" id="g2Reg">GST Registration</button></div>'), crumbs); $('#g2Reg').onclick = () => go({ tab: 'gstreg' }); return; }
      const reg = regs.find(r => r.gstin === p.g) || regs[0], g = reg.gstin, months = [], n = new Date();
      for (let i = 1; i <= 24; i++) { const x = new Date(n.getFullYear(), n.getMonth() - i, 1), f = fpOf(x.getMonth(), x.getFullYear()); if (!periodError(reg, f)) months.push(f); }
      const fp = months.includes(p.fp) ? p.fp : '', v = p.v === '2A' ? '2A' : '2B';
      const pick = card('Auto-drafted ITC statements', '<p><b>GSTR-2A</b> shows what the suppliers reported for a month, as they file. <b>GSTR-2B</b> is drafted on the 14th of the next month from what they filed from the 12th to the 11th, and does not change: the credit of GSTR-3B is taken from it.</p><div class="grid2">' + UI.field('GSTIN', UI.select('g2G', regs.map(r => [r.gstin, r.gstin + '  ' + r.a.legal]), g), { req: true }) + UI.field('Return Period', UI.select('g2M', months.map(f => [f, fpLabel(f) + ' (' + fyOfFp(f) + ')']), fp, { blank: 'Select' }), { req: true }) + '</div>' +
        '<div class="btnrow"><button class="btn ' + (v === '2A' && fp ? 'green' : 'outline') + '" id="g2A">View GSTR-2A</button><button class="btn ' + (v === '2B' && fp ? 'green' : 'outline') + '" id="g2B">View GSTR-2B</button></div>' + (months.length ? '' : '<div class="hint">No month is over yet since this GSTIN was registered.</div>'));
      const root = frame('Training: GSTR-2A / GSTR-2B', 'gst2', pick + (!fp ? '' : v === '2A' ? Gst2.html2A(d, reg, fp) : Gst2.html2B(d, reg, fp)), fp ? crumbs.concat('GSTR-' + v) : crumbs);
      const to = (view) => { const m = UI.val('g2M'); if (!m) { UI.mark('g2M', true, root); UI.toast('Select the return period'); return; } go({ tab: 'gst2', g: UI.val('g2G'), fp: m, v: view }); };
      $('#g2G').onchange = () => go({ tab: 'gst2', g: UI.val('g2G') }); $('#g2A').onclick = () => to('2A'); $('#g2B').onclick = () => to('2B');
      if (fp) Gst2.wire(root, reg, fp, v);
    },
    info: (reg, rows) => card('', kvs([['GSTIN', '<b>' + esc(reg.gstin) + '</b>'], ['Legal Name', esc(reg.a.legal)]].concat(rows))),
    html2A(d, reg, fp) {
      const list = view2A(d, reg.gstin, fp), tot = zero4(); list.forEach(x => add4(tot, x, x.kind === 'C' ? -1 : 1));
      return Gst2.info(reg, [['Return Period', esc(fpLabel(fp))], ['Documents', String(list.length)]]) + card('GSTR-2A - Auto Drafted details (for view only)',
        '<div class="btnrow"><button class="btn green" id="g2Add">Add a supplier\'s document</button><button class="btn outline" id="g2Sample" title="Seven documents of made-up suppliers: in the State and outside it, reverse charge, a credit note, a hotel in another State, one filed late, an import">Put in sample suppliers</button><button class="btn outline" id="g2Xls">Download Excel</button></div>' +
        '<div class="hint" style="margin-bottom:8px">In the practice the suppliers are the other GSTINs registered here (what they file in GSTR-1 to this GSTIN appears by itself) and the documents added with these buttons. On the real portal nobody can add to the statement but the suppliers.</div>' +
        table(['Document', 'Supplier', 'Number', 'Date', 'Place of Supply', '#Taxable Value', '#Integrated Tax', '#Central Tax', '#State / UT Tax', '#Cess', 'Filed on', 'In GSTR-2B of', ''], list.map(x => '<tr><td>' + esc(KINDS[x.kind]) + (x.rchrg ? '<div class="small muted">Reverse charge</div>' : '') + '</td><td class="left"><b>' + esc(x.name) + '</b><div class="small muted">' + esc(x.ctin || '') + '</div></td><td>' + esc(x.num) + '</td><td>' + esc(x.date) + '</td><td>' + esc(x.pos ? posName(x.pos) : '-') + '</td><td class="num">' + money(x.txval) + '</td>' + TAXK.map(k => '<td class="num">' + money(x[k]) + '</td>').join('') + '<td>' + esc(fmtD(new Date(x.filed))) + '</td><td>' + esc(fpLabel(in2B(x.filed))) + '</td><td class="actions">' + (x.own ? '<button class="btn sm outline" data-ed="' + esc(x.id) + '">Edit</button><button class="btn sm red" data-rm="' + esc(x.id) + '">Delete</button>' : '<span class="small muted">GSTR-1 of this practice</span>') + '</td></tr>')
          .concat(list.length ? ['<tr class="total"><td class="left" colspan="5">Total (credit notes taken off)</td><td class="num">' + money(tot.txval) + '</td>' + TAXK.map(k => '<td class="num">' + money(tot[k]) + '</td>').join('') + '<td colspan="3"></td></tr>'] : []), 'g2List', 'No supplier has reported a document for this month yet.'));
    },
    html2B(d, reg, fp) {
      const t = make2B(d, reg, fp), w = [['Return Period', esc(fpLabel(fp))], ['Documents filed', esc(fmtD(new Date(t.from))) + ' to ' + esc(fmtD(new Date(t.to)))], ['Date of generation', esc(fmtD(new Date(t.at)))]];
      if (!t.ready) return Gst2.info(reg, w) + card('GSTR-2B - Auto Drafted ITC Statement', '<p id="g2Wait">GSTR-2B of ' + esc(fpLabel(fp)) + ' is drafted on <b>' + esc(fmtD(new Date(t.at))) + '</b>. Until then GSTR-2A shows what the suppliers have filed.</p>');
      const filed = ret3(d, reg.gstin, fp).status === 'Filed', one = (title, side, col) => '<div class="trn-sub" style="margin:12px 0 6px">' + title + '</div>' + table(['S.No.', 'Heading', 'GSTR-3B table', '#Integrated Tax (₹)', '#Central Tax (₹)', '#State / UT Tax (₹)', '#Cess (₹)'], PARTS.map(p => '<tr><td>' + p[1] + '</td><td class="left">' + esc(p[2]) + '</td><td>' + esc(p[col]) + '</td>' + TAXK.map(k => '<td class="num">' + (p[0] === 'note' && t.sum[side].note[k] ? '-' : '') + money(t.sum[side][p[0]][k]) + '</td>').join('') + '</tr>'), side === 'yes' ? 'g2Yes' : 'g2No');
      return Gst2.info(reg, w) + card('GSTR-2B - Auto Drafted ITC Statement', one('Part A: ITC Available - credit that may be claimed', 'yes', 3) + one('Part B: ITC Not Available - credit that may not be claimed', 'no', 4) +
        '<div class="trn-sub" style="margin:12px 0 6px">All documents</div>' + table(['Document', 'Supplier', 'Number', 'Date', 'Period', 'Filed on', '#Taxable Value', '#Integrated Tax', '#Central Tax', '#State / UT Tax', '#Cess', 'ITC Available'], t.list.map(x => '<tr><td>' + esc(KINDS[x.kind]) + (x.rchrg ? '<div class="small muted">Reverse charge</div>' : '') + '</td><td class="left"><b>' + esc(x.name) + '</b><div class="small muted">' + esc(x.ctin || '') + '</div></td><td>' + esc(x.num) + '</td><td>' + esc(x.date) + '</td><td>' + esc(fpLabel(x.fp)) + '</td><td>' + esc(fmtD(new Date(x.filed))) + '</td><td class="num">' + money(x.txval) + '</td>' + TAXK.map(k => '<td class="num">' + money(x[k]) + '</td>').join('') + '<td class="left">' + (x.why ? '<span class="pill bad">No</span><div class="small muted">' + esc(x.why) + '</div>' : '<span class="pill ok">Yes</span>') + '</td></tr>'), 'g2Docs', 'Nothing was filed by the suppliers in these days. Open GSTR-2A to add a supplier\'s document.') +
        '<div class="hint" style="margin-top:8px">A document can be accepted, rejected or kept pending in the Invoice Management System (GST Returns &gt; IMS and GSTR-2B) before GSTR-3B is filed: a rejected one and a pending one are left out of this statement, and a document on which nothing is done is taken as accepted. The credit that is available still needs the goods or services received and the supplier paid within 180 days, and is not given for what section 17(5) blocks: such credit is reversed in table 4(B)(1).</div>' +
        '<div class="btnrow"><button class="btn outline" id="g2Xls">Download Excel</button><span style="margin-left:auto"></span>' + (filed ? '<span class="pill ok">GSTR-3B of this month is filed</span>' : '<button class="btn green" id="g2Fill">Fill table 4 of GSTR-3B</button>') + '</div>');
    },
    wire(root, reg, fp, v) {
      const g = reg.gstin, again = () => go({ tab: 'gst2', g, fp, v });
      const put = (fn) => { const x = load(), k = retKey(g, fp, KEY), y = x.gst.rets[k] || {}; y.docs = y.docs || []; fn(y.docs, y); x.gst.rets[k] = y; save(x); again(); };
      if ($('#g2Xls')) $('#g2Xls').onclick = () => { const d = load(), l = v === '2A' ? view2A(d, g, fp) : make2B(d, reg, fp).list; UI.xls('GSTR-' + v + '_' + g + '_' + fp, ['Document', 'GSTIN', 'Supplier', 'Number', 'Date', 'Period', 'Place of Supply', 'Reverse Charge', 'Taxable Value'].concat(TAXK.map(k => TAXL[k]), ['Filed on'], v === '2B' ? ['ITC Available', 'Reason'] : []), l.map(x => [KINDS[x.kind], x.ctin || '', x.name, x.num, x.date, fpLabel(x.fp), x.pos ? posName(x.pos) : '', x.rchrg ? 'Y' : 'N', x.txval].concat(TAXK.map(k => x[k]), [fmtD(new Date(x.filed))], v === '2B' ? [x.why ? 'No' : 'Yes', x.why] : []))); };
      if ($('#g2Add')) $('#g2Add').onclick = () => Gst2.edit(reg, fp, null, put);
      if ($('#g2Sample')) $('#g2Sample').onclick = () => put(docs => samples(reg, fp).forEach(s => { if (!docs.some(x => x.num === s.num && x.ctin === s.ctin)) docs.push(s); }));
      $$('[data-ed]', root).forEach(b => b.onclick = () => Gst2.edit(reg, fp, entered(load(), g, fp).find(x => x.id === b.dataset.ed), put));
      $$('[data-rm]', root).forEach(b => b.onclick = () => UI.confirm('Delete document', 'Delete this document of the supplier?', () => put((docs, y) => { y.docs = docs.filter(x => x.id !== b.dataset.rm); }), 'Delete'));
      if ($('#g2Fill')) $('#g2Fill').onclick = () => UI.confirm('Fill table 4 of GSTR-3B', 'Put the credit of this GSTR-2B into table 4 of GSTR-3B for ' + fpLabel(fp) + ', and the reverse charge supplies into 3.1(d)? They take the place of what is entered there, except import of services, the reversals of 4(B)(1) and the credit reclaimed.', () => {
        const f = to3B(make2B(load(), reg, fp));
        Ret3.put(g, fp, y => { y.t4 = Object.assign({}, y.t4, f.t4); y.t31 = Object.assign({}, y.t31, { d: f.d31 }); });
        UI.toast('Table 4 and 3.1(d) are filled from GSTR-2B', 4000, 'ok'); go({ tab: 'gstr3b', g, fp, sec: 't4' });
      }, 'Fill');
    },
    edit(reg, fp, old, put) {
      const next = new Date(+fp.slice(2), +fp.slice(0, 2), 10).getTime(), specs = FIELDS.map(f => f.k === 'pos' ? Object.assign({}, f, { o: U.STATES.map(s => [sc(s), sc(s) + '-' + U.stateName(s)]) }) : f);
      const cur = old || { pos: homeOf(reg), filedOn: fmtD(new Date(Math.min(next, Date.now()))) };
      UI.modal({ title: (old ? 'Edit' : 'Add') + ' a supplier\'s document: ' + fpLabel(fp), wide: true, body: fieldsHtml(specs, cur, 'g2_') + '<div class="hint">The tax is worked out: Integrated Tax when the supplier\'s State is not the place of supply, else Central and State / UT Tax.</div>', buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Save', cls: 'green', onClick: (bg) => {
        const o = fieldsRead(specs, bg, 'g2_', old ? { id: old.id } : { id: uid() }); if (fieldsBad(specs, o, bg, 'g2_')) return false;
        if (o.kind === 'IMPG') o.ctin = '';
        const bad = docError(o, reg.gstin, fp, entered(load(), reg.gstin, fp)); if (bad) { UI.mark('g2_' + bad[0], true, bg); UI.toast(bad[1], 7000); return false; }
        taxOf(o); put((docs) => { const at = docs.findIndex(x => x.id === o.id); if (at >= 0) docs[at] = o; else docs.push(o); });
      } }] });
    }
  };
  Object.assign(Training, { Gst2, make2B, view2A, to3B, in2B, samples2: samples });
})(window);
