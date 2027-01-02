/* BlitzBook web portal - Training: the ledgers of a GSTIN, as the GST portal keeps them under Services > Ledgers.
   Practice only, like the rest of the group (training.js).

   Electronic Cash Ledger    every deposit made by challan (Form GST PMT-06: its CPIN, its date, its mode and its amounts
                             head by head: tax, interest, late fee), and every debit made when the liability of a
                             GSTR-3B was offset, with the balance after each.
   Electronic Credit Ledger  the input tax credit of each GSTR-3B (table 4C), the credit on stock of Form GST ITC-01,
                             what was used against the tax of a return, and what went when the composition scheme
                             was joined; with the balance after each.

   Nothing is kept here: both ledgers are read from the returns practised (the challans of a GSTR-3B and what its
   offset holds: r.challans, r.pay) and from the registration (itc01, cmp02). A challan is made here too, as under
   Services > Payments > Create Challan, for a GSTR-3B that is not yet offset.

   Purchases of my books (a training extra, an option of the credit ledger): the purchase bills, the expenses with
   GST and the debit notes of a month in the books kept here, document by document, with the credit of each. A
   document whose credit is not to be taken is removed with its reason (blocked by section 17(5), rules 42 and 43,
   not yet in GSTR-2B) and put back as easily; the tax of a reverse charge document stays payable in cash whether
   its credit is taken or not. What is left is posted to table 4 and 3.1(d) of the GSTR-3B of the month, and comes
   into the ledger, document by document, when that return is offset. Kept in gst.inw[GSTIN] = { on, skip: { period:
   { document: reason } } }, and with the return what was posted (inw). */
(function (global) {
  'use strict';
  const { r2, fmtD, load, save, frame, go, card, kvs, kv3, table, TAXK, TAXL, approved, fpOf, fpLabel, fpOrd, periodError, bizOf, Ret3 } = Training.kit;
  const { esc, num } = U, money = U.money;
  // (pen: the penalty of a Form GST DRC-03, which only the forms outside GSTR-3B pay)
  const MINOR = ['tax', 'intr', 'fee', 'pen'], MINOR_L = { tax: 'Tax', intr: 'Interest', fee: 'Late fee', pen: 'Penalty' };
  const cashZero = () => { const o = {}; TAXK.forEach(k => { o[k] = { tax: 0, intr: 0, fee: 0, pen: 0 }; }); return o; };
  const cashAdd = (a, b, sign) => { TAXK.forEach(k => MINOR.forEach(m => { a[k][m] = r2(num(a[k][m]) + (sign || 1) * num(((b || {})[k] || {})[m])); })); return a; };
  const headSum = (a, k) => r2(MINOR.reduce((t, m) => t + num(((a || {})[k] || {})[m]), 0));
  const cashSum = (a) => r2(TAXK.reduce((s, k) => s + headSum(a, k), 0));
  const zero4 = () => { const o = {}; TAXK.forEach(k => { o[k] = 0; }); return o; };
  const sum4 = (a) => r2(TAXK.reduce((s, k) => s + num(a[k]), 0));
  const when = (ms) => ms ? fmtD(new Date(ms)) : '-';
  // The GSTR-3B of a GSTIN, period by period: [fp, the return]
  const threeBs = (d, g) => Object.keys(d.gst.rets).map(k => { const m = /^(.+)\.(\d{6})\.3B$/.exec(k); return m && m[1] === g ? [m[2], d.gst.rets[k]] : null; }).filter(Boolean).sort((a, b) => fpOrd(a[0]) - fpOrd(b[0]));
  const offset = (r) => !!(r && r.pay && (r.paid || r.status === 'Filed'));
  const endOf = (fp) => new Date(+fp.slice(2), +fp.slice(0, 2), 1).getTime() - 1;

  /* The cash ledger: { rows: [{ at, ref, fp, what, cr, amt, bal, ch }], bal }. A deposit is a credit, the payment of a
     return a debit; the rows are in the order they happened. */
  function cashLedger(d, g) {
    const rows = [];
    threeBs(d, g).forEach(([fp, r]) => {
      (r.challans || []).forEach(c => rows.push({ at: num(c.at), ref: c.cpin, fp, what: 'Deposit by challan (Form GST PMT-06)', cr: true, amt: c.amt, ch: c }));
      if (offset(r) && cashSum(r.pay.need) > 0) rows.push({ at: num(r.pay.paidAt) || num(r.filedAt) || Math.max(endOf(fp), ...(r.challans || []).map(c => num(c.at) + 1)), ref: r.arn || '-', fp, what: 'Paid for GSTR-3B: offset of the liability', cr: false, amt: r.pay.need });
    });
    // (what the other forms deposited and paid, and the tax deducted or collected at source by others: traingstf.js)
    (Training.ledgerMoves ? Training.ledgerMoves(d, g) : []).forEach(m => { if (m.cash) rows.push({ at: m.at, ref: m.ref, fp: m.fp, what: m.what, cr: m.cr, amt: m.cash, ch: m.ch }); });
    rows.sort((a, b) => a.at - b.at || (a.cr ? -1 : 1));
    const bal = cashZero(); rows.forEach(x => { cashAdd(bal, x.amt, x.cr ? 1 : -1); x.bal = JSON.parse(JSON.stringify(bal)); });
    return { rows, bal };
  }
  /* The credit ledger: { rows: [{ at, ref, fp, what, cr, amt (by head), bal }], bal }. After a GSTR-3B the balance is
     what that return carried forward (pay.closing): the ledger of the returns is the one that counts. */
  function creditLedger(d, g) {
    const reg = Training.kit.regByGstin(d, g) || {}, ev = [];
    if (reg.itc01) ev.push({ at: num(reg.itc01.at) || U.dateMs(reg.itc01.date), kind: 'itc01' });
    if (reg.cmp02) ev.push({ at: U.dateMs(reg.cmp02.date), kind: 'cmp02' });
    threeBs(d, g).forEach(([fp, r]) => { if (offset(r)) ev.push({ at: num(r.pay.paidAt) || num(r.filedAt) || endOf(fp), kind: '3b', fp, r }); });
    (Training.ledgerMoves ? Training.ledgerMoves(d, g) : []).forEach(m => { if (m.credit) ev.push({ at: m.at, kind: 'move', m }); });
    ev.sort((a, b) => a.at - b.at);
    const rows = [], bal = zero4(), put = (x) => { TAXK.forEach(k => { bal[k] = r2(bal[k] + (x.cr ? 1 : -1) * num(x.amt[k])); }); x.bal = Object.assign({}, bal); rows.push(x); };
    ev.forEach(e => {
      if (e.kind === 'move') put({ at: e.at, ref: e.m.ref, fp: '', what: e.m.what, cr: e.m.cr, amt: Object.assign(zero4(), e.m.credit) });
      else if (e.kind === 'itc01') put({ at: e.at, ref: reg.itc01.arn || '-', fp: '', what: 'Credit on stock (Form GST ITC-01)', cr: true, amt: Object.assign(zero4(), reg.itc01.credit) });
      else if (e.kind === 'cmp02') { if (sum4(bal) > 0) put({ at: e.at, ref: (reg.itc03 && reg.itc03.arn) || reg.cmp02.arn || '-', fp: '', what: 'Composition scheme joined (Form GST CMP-02): the credit is paid back in Form GST ITC-03, and what is left lapses', cr: false, amt: Object.assign({}, bal) }); }
      else {
        const p = e.r.pay, itc = Object.assign(zero4(), p.itc), used = zero4(); TAXK.forEach(c => { used[c] = r2(TAXK.reduce((s, h) => s + num(((p.used || {})[h] || {})[c]), 0)); });
        const plus = zero4(), minus = zero4(); TAXK.forEach(k => { if (itc[k] >= 0) plus[k] = itc[k]; else minus[k] = -itc[k]; });
        // (docs: the documents of the books this credit was posted from, while table 4 is still what they came to)
        const docs = e.r.inw && Array.isArray(e.r.inw.docs) && sameNet(claimOf(e.r.inw.docs).net, itc) ? e.r.inw.docs : null;
        if (sum4(plus) > 0) put({ at: e.at, ref: e.r.arn || '-', fp: e.fp, what: 'Input tax credit of GSTR-3B (table 4C)', cr: true, amt: plus, docs });
        if (sum4(minus) > 0) put({ at: e.at, ref: e.r.arn || '-', fp: e.fp, what: 'Net reversal of credit in GSTR-3B (table 4B over 4A)', cr: false, amt: minus });
        if (sum4(used) > 0) put({ at: e.at, ref: e.r.arn || '-', fp: e.fp, what: 'Used against the tax of GSTR-3B (table 6.1)', cr: false, amt: used });
        if (p.closing) { TAXK.forEach(k => { bal[k] = r2(num(p.closing[k])); }); if (rows.length) rows[rows.length - 1].bal = Object.assign({}, bal); }
      }
    });
    return { rows, bal };
  }

  // ------------------------------------------------------------ the purchases of the books
  /* Why the credit of a document is not taken. keep: it is still claimed in table 4(A) and reversed in 4(B)(1), as
     the return wants blocked credit shown; without it the document is left out of the return altogether. */
  const REASONS = [['s175', 'Ineligible credit: blocked by section 17(5)', true], ['rule', 'Not for the business, or used for exempt supplies: rules 42 and 43', true], ['later', 'Not in GSTR-2B yet: to be claimed in a later period', false]];
  const reasonOf = (why) => REASONS.find(x => x[0] === why) || null;
  const optOf = (d, g) => (d.gst.inw || {})[g] || {};
  const setOpt = (g, fn) => { const x = load(); x.gst.inw = x.gst.inw || {}; const o = x.gst.inw[g] = x.gst.inw[g] || {}; o.skip = o.skip || {}; fn(o); save(x); };
  /* The inward documents of a month in the books that carry tax: [{ key, kind, no, date, party, gstin, rcm, dn,
     txval, iamt, camt, samt, csamt, why }]. A debit note (dn) takes the credit of a purchase back. */
  function inward(d, g, fp) {
    const per = GST.period(+fp.slice(0, 2) - 1, +fp.slice(2)), skip = (optOf(d, g).skip || {})[fp] || {}, out = [], inR = (x) => Books.inRange(x.date, per.from, per.to);
    const put = (key, kind, x, party, gstin, c, s, i, more) => { if (!(c + s + i > 0.005)) return; out.push(Object.assign({ key, kind, no: String(x.no || x.docNo || ''), date: x.date, party: party || '', gstin: String(gstin || '').toUpperCase(), rcm: !!x.rcm, dn: false, txval: r2(x.taxable), iamt: r2(i), camt: r2(c), samt: r2(s), csamt: 0, why: reasonOf(skip[key]) ? skip[key] : '' }, more)); };
    Store.list('purchases').filter(x => x.kind === 'PUR' && inR(x)).forEach(x => { const s = Books.gstSplit(x); put('P:' + (x.id || x.no), x.imp === 'G' ? 'Import of goods' : x.imp === 'S' ? 'Import of services' : 'Purchase bill', x, x.supplier, x.supplierGstin, s[0], s[1], s[2], x.imp === 'G' ? { imp: 'G', rcm: false, no: String(x.billNo || x.no || '') } : x.imp === 'S' ? { imp: 'S', rcm: true } : {}); });
    Store.list('expenses').filter(inR).forEach(x => { const e = Books.expenseAmounts(x); put('E:' + (x.id || x.no), 'Expense', x, x.vendor || x.description || x.category, x.vendorGstin, e.cgst, e.sgst, e.igst, { txval: r2(e.taxable) }); });
    Store.list('notes').filter(x => x.kind === 'DN' && inR(x)).forEach(x => put('N:' + (x.id || x.no), 'Debit note', x, x.party, x.partyGstin, num(x.cgst), num(x.sgst), num(x.igst), { rcm: false, dn: true, why: '' }));
    return out.sort((a, b) => U.dateMs(a.date) - U.dateMs(b.date) || a.key.localeCompare(b.key));
  }
  /* What a list of inward documents comes to in GSTR-3B. Reverse charge: the tax of every such document is payable
     in cash (3.1(d)), and its credit is that of 4(A)(3); the rest is 4(A)(5), less the debit notes (what they take
     beyond it is a reversal, 4(B)(2)). A removed document that is kept is in 4(A) and again in 4(B)(1).
     net = table 4(C), what the credit ledger gets; off = the credit not taken. */
  function claimOf(list) {
    const a1 = zero4(), a2 = zero4(), a3 = zero4(), a5 = zero4(), b1 = zero4(), b2 = zero4(), dn = zero4(), off = zero4(), net = zero4(), d31 = Object.assign({ txval: 0 }, zero4()), plus = (o, x) => TAXK.forEach(k => { o[k] = r2(o[k] + num(x[k])); });
    list.forEach(x => {
      if (x.dn) { plus(dn, x); return; }
      if (x.rcm) { plus(d31, x); d31.txval = r2(d31.txval + num(x.txval)); }
      const why = reasonOf(x.why);
      if (why) plus(off, x);
      if (why && !why[2]) return;
      plus(x.imp === 'G' ? a1 : x.imp === 'S' ? a2 : x.rcm ? a3 : a5, x); if (why) plus(b1, x);
    });
    TAXK.forEach(k => { const left = r2(a5[k] - dn[k]); a5[k] = Math.max(0, left); b2[k] = Math.max(0, r2(-left)); net[k] = r2(a1[k] + a2[k] + a3[k] + a5[k] - b1[k] - b2[k]); });
    // (the imports of the books take the place of 4(A)(1) and 4(A)(2) only when the books have any: else what is typed there stays)
    const imps = list.some(x => x.imp && !x.dn);
    return { t4: Object.assign(imps ? { a1, a2 } : {}, { a3, a5, b1, b2 }), d31, off, net, imp: { a1, a2 } };
  }
  // What is posted to a GSTR-3B from the books: its figures and the documents behind them
  function claim(d, g, fp) { const docs = inward(d, g, fp); return Object.assign(claimOf(docs), { docs }); }
  const sameNet = (a, b) => TAXK.every(k => Math.abs(num(a[k]) - num(b[k])) < 0.01);

  const HEADS4 = ['#Integrated Tax (₹)', '#Central Tax (₹)', '#State / UT Tax (₹)', '#Cess (₹)', '#Total (₹)'];
  const pill = (cr) => '<span class="pill ' + (cr ? 'ok">Credit' : 'warn">Debit') + '</span>';
  // A challan, head by head, as the portal shows it under Challan History
  function challanView(reg, x) {
    const c = x.ch, H = [['camt', 'CGST (0005)'], ['iamt', 'IGST (0008)'], ['csamt', 'CESS (0009)'], ['samt', 'SGST (0006)']];
    UI.modal({ title: 'Challan ' + c.cpin, wide: true, body: kv3([['GSTIN', reg.gstin], ['Name', reg.a.legal], ['CPIN', c.cpin]].concat(c.cin ? [['CIN (the bank\'s reference)', c.cin]] : []).concat([['Deposited on', when(c.at) + ' ' + new Date(c.at).toTimeString().slice(0, 5)], ['Mode of Payment', c.mode || '-'], ['Tax Period', fpLabel(x.fp)], ['Status', 'Paid']])) +
      '<div class="trn-sub" style="margin:10px 0 6px">Details of Deposit (all amounts in ₹)</div>' + table(['', '#Tax', '#Interest', '#Penalty', '#Fees', '#Other', '#Total'], H.map(h => '<tr><td class="left"><b>' + h[1] + '</b></td>' + ['tax', 'intr', 'pen', 'fee', null].map(m => '<td class="num">' + money(m ? num((c.amt[h[0]] || {})[m]) : 0) + '</td>').join('') + '<td class="num"><b>' + money(headSum(c.amt, h[0])) + '</b></td></tr>')
        .concat(['<tr class="total"><td class="left" colspan="6">Total Challan Amount</td><td class="num">' + money(cashSum(c.amt)) + '</td></tr>']), 'lgChallan'), buttons: [{ label: 'Close', cls: 'green' }] });
  }

  const Ledger = {
    cashLedger, creditLedger, inward, claimOf, claim, REASONS,
    open(p) {
      p = p || {};
      const d = load(), regs = approved(d).filter(r => r.gstin);
      if (!regs.length) { frame('Training: GST Ledgers', 'gstled', card('Services &rsaquo; Ledgers', '<p>The Electronic Cash Ledger and the Electronic Credit Ledger belong to a GSTIN. There is none yet: apply for a registration first.</p><div class="btnrow"><button class="btn green" id="lgReg">GST Registration</button></div>')); $('#lgReg').onclick = () => go({ tab: 'gstreg' }); return; }
      const own = String(Store.company().gstin || ''), reg = regs.find(r => r.gstin === p.g) || regs.find(r => r.gstin === own) || regs[0], g = reg.gstin, v = p.v === 'credit' ? 'credit' : 'cash';
      const cash = cashLedger(d, g), credit = creditLedger(d, g), comp = !!bizOf(reg).composition;
      const tile = (key, name, total, sub) => '<button class="trn-tile sec"' + (v === key ? ' style="outline:2px solid var(--brand)"' : '') + ' data-lv="' + key + '"><div class="th">' + name + '</div><div class="tb">Balance<br><b>' + money(total) + '</b>' + (sub ? '<br><span class="small muted">' + sub + '</span>' : '') + '</div></button>';
      let body, bk = null;
      if (v === 'cash') {
        const paid = cash.rows.filter(x => x.cr && x.ch);
        body = card('Electronic Cash Ledger',
          '<p class="hint">Money deposited by challan (Form GST PMT-06) is credited here, under the head and the kind it was paid for; tax, interest and late fee are each paid from their own. It is debited when the liability of a return is offset. On the portal: Services &rsaquo; Ledgers &rsaquo; Electronic Cash Ledger.</p>' +
          '<div class="trn-sub">Cash balance as on ' + esc(fmtD(new Date())) + '</div>' + table([''].concat(HEADS4), MINOR.map(m => '<tr><td class="left">' + MINOR_L[m] + '</td>' + TAXK.map(k => '<td class="num">' + money(cash.bal[k][m]) + '</td>').join('') + '<td class="num">' + money(TAXK.reduce((s, k) => s + cash.bal[k][m], 0)) + '</td></tr>')
            .concat(['<tr class="total"><td class="left">Balance</td>' + TAXK.map(k => '<td class="num">' + money(headSum(cash.bal, k)) + '</td>').join('') + '<td class="num" id="lgCashBal">' + money(cashSum(cash.bal)) + '</td></tr>']), 'lgCashHeads') +
          '<div class="trn-sub" style="margin-top:12px">Transactions</div>' + table(['Date', 'Reference No.', 'Tax Period', 'Description', 'Type'].concat(HEADS4).concat(['#Balance (₹)']), cash.rows.map((x, i) => '<tr><td>' + esc(when(x.at)) + '</td><td>' + (x.ch ? '<button class="link" data-lch="' + i + '" title="The challan, head by head"><b>' + esc(x.ref) + '</b></button>' : esc(x.ref)) + '</td><td>' + esc(fpLabel(x.fp)) + '</td><td class="left">' + esc(x.what) + (x.ch ? '<div class="small muted">' + esc(x.ch.mode || '') + '</div>' : '') + '</td><td>' + pill(x.cr) + '</td>' +
            TAXK.map(k => '<td class="num">' + money(headSum(x.amt, k)) + '</td>').join('') + '<td class="num"><b>' + money(cashSum(x.amt)) + '</b></td><td class="num">' + money(cashSum(x.bal)) + '</td></tr>'), 'lgCash', 'No deposit yet. A challan paid for a GSTR-3B, or made here, shows in this ledger.') +
          '<div class="trn-sub" style="margin-top:12px">Challan History</div>' + table(['CPIN', 'Deposited on', 'Tax Period', 'Mode', '#Tax (₹)', '#Interest (₹)', '#Late fee (₹)', '#Penalty (₹)', '#Amount (₹)', 'Status', ''], paid.map((x) => '<tr><td><b>' + esc(x.ref) + '</b></td><td>' + esc(when(x.at)) + '</td><td>' + esc(fpLabel(x.fp)) + '</td><td class="left">' + esc(x.ch.mode || '') + '</td>' + MINOR.map(m => '<td class="num">' + money(TAXK.reduce((s, k) => s + num((x.amt[k] || {})[m]), 0)) + '</td>').join('') + '<td class="num"><b>' + money(cashSum(x.amt)) + '</b></td><td><span class="pill ok">Paid</span></td><td class="actions"><button class="btn sm outline" data-lch="' + cash.rows.indexOf(x) + '">View</button></td></tr>'), 'lgChallans', 'No challan yet.') +
          '<div class="hint" style="margin-top:8px">' + (comp ? 'A composition taxpayer pays in cash alone. In the practice the payment of CMP-08 and GSTR-4 is noted in the statement itself: no challan is made for it, so it is not in this ledger.' : 'What Form GST DRC-03, an appeal, GSTR-5, GSTR-7 and GSTR-8 pay comes here with its challan, and so does the tax another GSTIN of the practice deducted or collected at source (GSTR-7, GSTR-8). The cash of Form GST ITC-03, of a cancellation and the late fee of GSTR-9 are noted in their own forms: no challan is made for them, so they are not in this ledger.') + '</div>' +
          '<div class="btnrow">' + (comp ? '' : '<button class="btn blue" id="lgNew" title="Services > Payments > Create Challan: a deposit for a GSTR-3B that is not yet offset">Create Challan</button>') + '<span style="margin-left:auto"></span><button class="btn outline" id="lgRet">File Returns</button></div>');
      } else {
        body = card('Electronic Credit Ledger',
          '<p class="hint">The input tax credit claimed in a return is credited here and is used to pay tax alone, in the order of the law: Integrated Tax credit first, then Central Tax and State / UT Tax credit, each against its own tax and then against Integrated Tax. Interest and late fee are never paid from it. On the portal: Services &rsaquo; Ledgers &rsaquo; Electronic Credit Ledger.</p>' +
          (comp ? '<div class="trn-ban">This registration is under the composition scheme: it takes no input tax credit, so nothing is credited here while it is.</div>' : '') +
          '<div class="trn-sub">Credit balance as on ' + esc(fmtD(new Date())) + '</div>' + table([''].concat(HEADS4), ['<tr class="total"><td class="left">Balance</td>' + TAXK.map(k => '<td class="num">' + money(credit.bal[k]) + '</td>').join('') + '<td class="num" id="lgCreditBal">' + money(sum4(credit.bal)) + '</td></tr>'], 'lgCreditHeads') +
          (comp ? '' : '<div style="margin-top:10px">' + UI.check('lgBooks', 'Show the purchases of my books in this ledger (training extra)', !!optOf(d, g).on) + '</div>') +
          '<div class="trn-sub" style="margin-top:12px">Transactions</div>' + table(['Date', 'Reference No.', 'Tax Period', 'Description', 'Type'].concat(HEADS4).concat(['#Balance (₹)']), credit.rows.map(x => '<tr><td>' + esc(when(x.at)) + '</td><td>' + esc(x.ref) + '</td><td>' + esc(x.fp ? fpLabel(x.fp) : '-') + '</td><td class="left">' + esc(x.what) + '</td><td>' + pill(x.cr) + '</td>' + TAXK.map(k => '<td class="num">' + money(x.amt[k]) + '</td>').join('') + '<td class="num"><b>' + money(sum4(x.amt)) + '</b></td><td class="num">' + money(sum4(x.bal)) + '</td></tr>' +
            // The documents of the books behind the credit of a return, when the option is on
            (optOf(d, g).on && x.docs ? x.docs.map(y => { const why = reasonOf(y.why), gone = y.dn || why, part = why ? (why[2] ? 'claimed in 4(A) and reversed in 4(B)(1)' : 'not claimed') : y.dn ? 'taken off 4(A)(5)' : y.rcm ? '4(A)(3), reverse charge' : '4(A)(5)';
              return '<tr class="lg-doc"><td class="small muted">' + esc(y.date) + '</td><td class="small muted">' + esc(y.no || '-') + '</td><td></td><td class="left small muted">' + esc(y.kind) + (y.party ? ': ' + esc(y.party) : '') + ' <span class="small">(' + part + ')</span></td><td></td>' + TAXK.map(k => '<td class="num small muted">' + (gone ? (y.dn ? (y[k] > 0 ? '-' : '') + money(y[k]) : '<s>' + money(y[k]) + '</s>') : money(y[k])) + '</td>').join('') + '<td class="num small muted">' + (gone ? (y.dn ? '-' + money(sum4(y)) : '<s>' + money(sum4(y)) + '</s>') : money(sum4(y))) + '</td><td></td></tr>'; }).join('') : '')), 'lgCredit', 'Nothing yet. The credit of a GSTR-3B comes here when its liability is offset (6.1 Payment of tax).') +
          '<div class="hint" style="margin-top:8px">The credit of a return is posted when its liability is offset. A GSTR-3B that is still open shows what it has to use under its own 6.1 Payment of tax.</div>' +
          '<div class="btnrow"><span style="margin-left:auto"></span><button class="btn outline" id="lgRet">File Returns</button></div>');
        if (!comp && optOf(d, g).on) { bk = Ledger.books(d, reg, p.fp); body += bk.html; }
      }
      const root = frame('Training: GST Ledgers', 'gstled', card('Services &rsaquo; Ledgers',
        '<div class="grid2">' + UI.field('GSTIN', UI.select('lgG', regs.map(r => [r.gstin, r.gstin + '  ' + r.a.legal]), g), { req: true }) + '</div>' +
        '<div class="trn-tiles wide">' + tile('cash', 'Electronic Cash Ledger', cashSum(cash.bal), cash.rows.filter(x => x.cr).length + ' challan' + (cash.rows.filter(x => x.cr).length === 1 ? '' : 's') + ' paid') + tile('credit', 'Electronic Credit Ledger', sum4(credit.bal), TAXK.filter(k => credit.bal[k] > 0).map(k => TAXL[k] + ' ' + money(credit.bal[k])).join(', ')) + '</div>') + body, ['Home', 'Services', 'Ledgers', v === 'cash' ? 'Electronic Cash Ledger' : 'Electronic Credit Ledger']);
      $('#lgG').onchange = () => go({ tab: 'gstled', g: UI.val('lgG'), v });
      $$('[data-lv]', root).forEach(b => b.onclick = () => go({ tab: 'gstled', g, v: b.dataset.lv }));
      $$('[data-lch]', root).forEach(b => b.onclick = () => challanView(reg, cash.rows[+b.dataset.lch]));
      if ($('#lgRet')) $('#lgRet').onclick = () => go({ tab: 'gstret', g });
      if ($('#lgNew')) $('#lgNew').onclick = () => Ledger.create(reg);
      // (the screen is drawn again here: the address is the same, so going to it would change nothing)
      if ($('#lgBooks')) $('#lgBooks').onchange = (e) => { setOpt(g, o => { o.on = e.target.checked; }); Ledger.open({ g, v: 'credit', fp: p.fp }); };
      if (bk) bk.wire(root);
    },
    /* The purchases of the books for a month, document by document: { html, wire }. A month whose GSTR-3B is offset
       or filed is shown as it was posted and cannot be changed. */
    books(d, reg, want) {
      const g = reg.gstin, now = new Date(), fps = [];
      for (let i = 0; i < 13; i++) { const t = new Date(now.getFullYear(), now.getMonth() - i, 1), f = fpOf(t.getMonth(), t.getFullYear()); if (i === 0 || !periodError(reg, f)) fps.push(f); }
      const r3 = (f) => d.gst.rets[g + '.' + f + '.3B'], shut = (f) => { const r = r3(f); return !!(r && (r.paid || r.status === 'Filed')); };
      const fp = fps.includes(want) ? want : fps.find(f => !shut(f) && inward(d, g, f).length) || fps.find(f => !shut(f)) || fps[0];
      const r = r3(fp), done = shut(fp), early = periodError(reg, fp), posted = r && r.inw && Array.isArray(r.inw.docs) ? r.inw.docs : null;
      const list = done && posted ? posted : inward(d, g, fp), c = claimOf(list), stale = !done && posted && !sameNet(claimOf(posted).net, c.net);
      // The credit of the months not yet in an offset return, as the books have it now
      const wait = zero4(); fps.forEach(f => { if (!shut(f)) { const n = claimOf(inward(d, g, f)).net; TAXK.forEach(k => { wait[k] = r2(wait[k] + n[k]); }); } });
      const stat = (x) => { const why = reasonOf(x.why); return x.dn ? '<span class="pill">Taken off the credit</span>' : why ? '<span class="pill bad">Removed</span><div class="small muted">' + esc(why[1]) + '</div>' : '<span class="pill ok">Credit taken</span>' + (x.rcm ? '<div class="small muted">4(A)(3)</div>' : ''); };
      const act = (x) => done || x.dn ? '' : x.why ? '<button class="btn sm outline" data-lback="' + esc(x.key) + '">Put back</button>' : '<button class="btn sm red" data-lrm="' + esc(x.key) + '">Remove</button>';
      const line = (name, o, id) => '<tr><td class="left">' + name + '</td>' + TAXK.map(k => '<td class="num">' + money(o[k]) + '</td>').join('') + '<td class="num"' + (id ? ' id="' + id + '"' : '') + '>' + money(sum4(o)) + '</td></tr>';
      const html = card('Purchases of my books',
        '<p class="hint">Training extra: the purchase bills, the expenses with GST and the debit notes of a month in the books of ' + esc(Store.company().name || 'this company') + ', with the credit of each. Remove a document whose credit is not to be taken (blocked credit, exempt supplies, not yet in GSTR-2B) and post the rest to the GSTR-3B of the month: the credit comes into this ledger when that return is offset. On the real portal the credit reaches the ledger through table 4 of GSTR-3B alone.</p>' +
        '<div class="grid2">' + UI.field('Tax period', UI.select('lgFp', fps.map(f => [f, fpLabel(f) + (shut(f) ? ' (GSTR-3B offset)' : '')]), fp)) + '</div>' +
        table(['Document', 'Number', 'Date', 'Supplier', '#Taxable Value (₹)', '#Integrated Tax (₹)', '#Central Tax (₹)', '#State / UT Tax (₹)', 'Credit', ''], list.map(x => '<tr><td>' + esc(x.kind) + (x.rcm ? '<div class="small muted">Reverse charge</div>' : x.imp === 'G' ? '<div class="small muted">Bill of entry</div>' : '') + '</td><td>' + esc(x.no || '-') + '</td><td>' + esc(x.date) + '</td><td class="left"><b>' + esc(x.party || '-') + '</b><div class="small muted">' + esc(x.gstin) + '</div></td><td class="num">' + money(x.txval) + '</td>' + ['iamt', 'camt', 'samt'].map(k => '<td class="num">' + (x.dn && x[k] > 0 ? '-' : '') + money(x[k]) + '</td>').join('') + '<td class="left">' + stat(x) + '</td><td class="actions">' + act(x) + '</td></tr>'), 'lgDocs', 'The books have no purchase, expense or debit note with GST dated in ' + esc(fpLabel(fp)) + '.') +
        (list.length ? '<div class="trn-sub" style="margin-top:12px">What these documents come to in GSTR-3B of ' + esc(fpLabel(fp)) + '</div>' + table([''].concat(HEADS4), (sum4(c.imp.a1) + sum4(c.imp.a2) > 0 ? [line('4(A)(1) Import of goods (tax paid at the customs)', c.imp.a1), line('4(A)(2) Import of services (under reverse charge)', c.imp.a2)] : []).concat([line('4(A)(3) Credit on inward supplies liable to reverse charge', c.t4.a3), line('4(A)(5) All other ITC (less the debit notes)', c.t4.a5), line('4(B)(1) Reversed: removed as blocked, or under rules 42 and 43', c.t4.b1)]).concat(sum4(c.t4.b2) > 0 ? [line('4(B)(2) Reversed: debit notes beyond the credit of the month', c.t4.b2)] : []).concat(['<tr class="total"><td class="left">4(C) Net credit, to the Electronic Credit Ledger</td>' + TAXK.map(k => '<td class="num">' + money(c.net[k]) + '</td>').join('') + '<td class="num" id="lgNet">' + money(sum4(c.net)) + '</td></tr>', line('Credit not taken (removed documents)', c.off, 'lgOff'), line('3.1(d) Tax payable under reverse charge, in cash', c.d31, 'lgRc')]), 'lgClaim') +
          '<div class="hint" style="margin-top:8px">Tax under reverse charge is paid in cash with the return, never from the credit ledger, and it stays payable when the credit of the document is removed. Its credit, when taken, is that of the same return.</div>' : '') +
        '<div class="trn-sub" style="margin-top:12px">Credit of the books not yet in an offset return</div>' + table([''].concat(HEADS4), [line('Awaiting GSTR-3B (all open months)', wait, 'lgWait'), '<tr class="total"><td class="left">Balance of the ledger with it</td>' + TAXK.map(k => '<td class="num">' + money(r2(num(creditLedger(d, g).bal[k]) + wait[k])) + '</td>').join('') + '<td class="num" id="lgWith">' + money(r2(sum4(creditLedger(d, g).bal) + sum4(wait))) + '</td></tr>'], 'lgAwait') +
        '<div class="hint" id="lgSay" style="margin-top:8px">' + (done ? 'GSTR-3B of ' + esc(fpLabel(fp)) + ' is offset' + (posted ? ': these are the documents it was posted from.' : ': its table 4 was not posted from here.') : early ? esc(fpLabel(fp)) + ' is not over: its GSTR-3B can be filled after the month ends.' : stale ? '<b>The books have changed since table 4 was posted.</b> Post again to bring GSTR-3B up to date.' : posted ? 'Posted to GSTR-3B of ' + esc(fpLabel(fp)) + '. Offset its liability (6.1 Payment of tax) and the credit is in the ledger.' : 'Not posted to GSTR-3B yet.') + '</div>' +
        '<div class="btnrow"><span style="margin-left:auto"></span>' + (done || early ? '' : '<button class="btn outline" id="lgOpen3">Open GSTR-3B</button><button class="btn green" id="lgPost"' + (list.length ? '' : ' disabled') + '>Post to GSTR-3B of ' + esc(fpLabel(fp)) + '</button>') + '</div>');
      const again = () => Ledger.open({ g, v: 'credit', fp });
      const wire = (root) => {
        $('#lgFp').onchange = () => go({ tab: 'gstled', g, v: 'credit', fp: UI.val('lgFp') });
        $$('[data-lback]', root).forEach(b => b.onclick = () => { setOpt(g, o => { if (o.skip[fp]) delete o.skip[fp][b.dataset.lback]; }); again(); });
        $$('[data-lrm]', root).forEach(b => b.onclick = () => { const x = list.find(y => y.key === b.dataset.lrm);
          UI.modal({ title: 'Remove the credit of ' + x.kind.toLowerCase() + ' ' + (x.no || ''), body: UI.field('Why the credit is not taken', UI.select('lgWhy', REASONS.map(y => [y[0], y[1]]), 's175'), { req: true }) + '<div class="hint">Blocked credit and credit under rules 42 and 43 is shown in table 4(A) and reversed in 4(B)(1). A document not yet in GSTR-2B is left out of the return and can be claimed later.' + (x.rcm ? ' This is a reverse charge document: its tax (' + money(sum4(x)) + ') stays payable in cash.' : '') + '</div>',
            buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Remove', cls: 'red', onClick: (bg) => { const why = UI.val('lgWhy', bg); setOpt(g, o => { (o.skip[fp] = o.skip[fp] || {})[x.key] = why; }); again(); } }] }); });
        if ($('#lgOpen3')) $('#lgOpen3').onclick = () => go({ tab: 'gstr3b', g, fp });
        if ($('#lgPost')) $('#lgPost').onclick = () => UI.confirm('Post to GSTR-3B', 'Put the credit of these documents into table 4 of GSTR-3B for ' + fpLabel(fp) + ' (4(A)(3), 4(A)(5), 4(B)(1), 4(B)(2)) and the reverse charge tax into 3.1(d)? They take the place of what is entered there; imports, ISD credit and the credit reclaimed stay as they are.', () => {
          Ledger.post(g, fp); UI.toast('Table 4 and 3.1(d) of GSTR-3B are filled from the books', 4000, 'ok'); again();
        }, 'Post');
      };
      return { html, wire };
    },
    // Table 4 and 3.1(d) of a GSTR-3B from the books, with the documents they came from
    post(g, fp) { const c = claim(load(), g, fp); Ret3.put(g, fp, y => { y.t4 = Object.assign({}, y.t4, c.t4); y.t31 = Object.assign({}, y.t31, { d: c.d31 }); y.inw = { at: Date.now(), docs: c.docs }; }); return c; },
    /* Create Challan from the ledger: the period it is for is chosen first. It is one whose GSTR-3B is not yet offset,
       so that the money is there for that return; a later return finds what is left of it carried forward. */
    create(reg) {
      const d = load(), g = reg.gstin, now = new Date(), fps = [];
      for (let i = 0; i < 12; i++) { const t = new Date(now.getFullYear(), now.getMonth() - i, 1), fp = fpOf(t.getMonth(), t.getFullYear()), r = d.gst.rets[g + '.' + fp + '.3B']; if (!periodError(reg, fp) && !(r && (r.paid || r.status === 'Filed'))) fps.push(fp); }
      if (!fps.length) { UI.alert('Create Challan', 'The GSTR-3B of every period of the last twelve months is offset or filed: there is no return to deposit for.'); return; }
      UI.modal({ title: 'Create Challan', body: UI.field('Tax period the deposit is for', UI.select('lgFp', fps.map(f => [f, fpLabel(f)]), fps[fps.length - 1]), { req: true }) + '<div class="hint">The deposit goes into the Electronic Cash Ledger at once and stays there until a return uses it. The period is the GSTR-3B it is meant for: one that is not offset yet.</div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Proceed', cls: 'green', onClick: (bg) => { const fp = UI.val('lgFp', bg); Ret3.challan(reg, fp, cashZero(), () => go({ tab: 'gstled', g, v: 'cash' })); } }] });
    }
  };
  Training.Ledger = Ledger;
})(window);
