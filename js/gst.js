/* BlitzBook web portal - GST returns. Fetches the sales invoices, credit notes, purchases and expenses of a return
   period from the books and writes the two JSON files the GST portal takes (Returns > Upload JSON), in the layout of
   its own offline tools:
     - GSTR-1, the outward supplies: B2B (registered buyers, invoice by invoice), B2CL (inter-state invoices above
       Rs 1,00,000 to unregistered buyers), B2CS (every other sale, summed by state and rate), credit notes (CDNR for
       registered buyers, CDNUR for B2CL invoices, the rest netted into B2CS as the rules say), nil-rated supplies,
       the HSN summary (table 12, B2B and B2C lines apart since April 2025) and the documents issued;
     - GSTR-3B, the monthly summary: outward taxable supplies (3.1 a), nil-rated (3.1 c), inward supplies under
       reverse charge (3.1 d), inter-state supplies to unregistered persons by state (3.2) and the input tax credit
       (4 A: reverse charge and all other ITC, net of debit notes).
   The GST entry in the top bar is shown to everyone; the screen works on a yearly plan or longer and during the
   30-day trial (Sub.isYearly), otherwise it says so and offers the plan. Always check the files in the offline tool before filing.
   Books kept elsewhere: a return period can be worked out from a sheet uploaded instead (Upload books, the sheet of
   the annual return: annual.js, Annual.upload and Annual.readLines). collectLines makes of its lines what collect
   makes of the books, with what the books of BlitzBook do not hold besides: exports, supplies to SEZ, deemed
   exports, exempt and non-GST supplies, debit notes issued, imports. The uploaded lines stay in this browser
   ('gstbooks', by period). A practice files for others: the return can be that of a client (Annual.clients), whose
   books are only ever uploaded. */
(function (global) {
  'use strict';
  const { esc, num, inr: money } = U;
  const r2 = (v) => Math.round((num(v) + Number.EPSILON) * 100) / 100;
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  // An inter-state invoice to an unregistered buyer above this is reported invoice by invoice (B2CL), Rs 1,00,000 since 1 August 2024
  const B2CL_LIMIT = 100000;
  // The unit codes the GST portal's JSON carries (the code alone, "PCS", not the "PCS-PIECES" label of the Excel template);
  // services (SAC, 99...) go with "NA" and no quantity
  const UQC = ['BAG', 'BAL', 'BDL', 'BKL', 'BOU', 'BOX', 'BTL', 'BUN', 'CAN', 'CBM', 'CCM', 'CMS', 'CTN', 'DOZ', 'DRM', 'GGK', 'GMS', 'GRS', 'GYD', 'KGS', 'KLR', 'KME', 'LTR', 'MLT', 'MTR', 'MTS', 'NOS', 'PAC', 'PCS', 'PRS', 'QTL', 'ROL', 'SET', 'SQF', 'SQM', 'SQY', 'TBS', 'TGM', 'THD', 'TON', 'TUB', 'UGS', 'UNT', 'YDS', 'OTH'];
  /* A code the GST portal's HSN summary is sure to refuse ("The HSN code entered is not valid", RET191349), told
     without the whole list: goods are 4, 6 or 8 digits in chapters 01 to 98 (77 is kept empty), services 4 to 6 digits
     under one of the headings of chapter 99. A code that passes here can still be one the list does not have. */
  const SAC = ['9954', '9961', '9962', '9963', '9964', '9965', '9966', '9967', '9968', '9969', '9971', '9972', '9973', '9981', '9982', '9983', '9984', '9985', '9986', '9987', '9988', '9989', '9991', '9992', '9993', '9994', '9995', '9996', '9997', '9998', '9999'];
  function badHsn(code) {
    code = String(code || '').trim(); if (!code) return false; // a missing code has its own warning
    if (/^99/.test(code)) return !/^[0-9]{4,6}$/.test(code) || !SAC.includes(code.slice(0, 4));
    return !/^([0-9]{4}|[0-9]{6}|[0-9]{8})$/.test(code) || code.slice(0, 2) === '00' || code.slice(0, 2) === '77';
  }
  const uqcOf = (hsn, uqc) => /^99/.test(hsn) ? 'NA' : UQC.includes(String(uqc || 'NOS').toUpperCase()) ? String(uqc || 'NOS').toUpperCase() : 'OTH';

  // ------------------------------------------------------------ return periods
  // {fp: 'MMYYYY' (the month, or the last month of a quarter), from / to in ms, label, q}
  function monthPeriod(m, y) { const a = new Date(y, m, 1), b = new Date(y, m + 1, 0); return { fp: U.pad(a.getMonth() + 1) + a.getFullYear(), from: a.getTime(), to: b.getTime(), label: MONTHS[a.getMonth()] + ' ' + a.getFullYear(), q: false }; }
  function quarterPeriod(mEnd, y) {
    const b = new Date(y, mEnd + 1, 0), a = new Date(b.getFullYear(), b.getMonth() - 2, 1);
    return { fp: U.pad(b.getMonth() + 1) + b.getFullYear(), from: a.getTime(), to: b.getTime(), label: 'Quarter ' + MONTHS[a.getMonth()].slice(0, 3) + ' - ' + MONTHS[b.getMonth()].slice(0, 3) + ' ' + b.getFullYear(), q: true };
  }
  const keyOf = (p) => (p.q ? 'Q' : 'M') + p.fp;
  function periodOf(key) { const m = /^([MQ])(\d{2})(\d{4})$/.exec(key || ''); if (!m) return null; return m[1] === 'Q' ? quarterPeriod(+m[2] - 1, +m[3]) : monthPeriod(+m[2] - 1, +m[3]); }
  // The last 24 months and the last 8 quarters, newest first
  function periods() {
    const out = [], n = new Date();
    for (let i = 0; i < 24; i++) { const d = new Date(n.getFullYear(), n.getMonth() - i, 1); out.push(monthPeriod(d.getMonth(), d.getFullYear())); }
    for (let i = 0; i < 8; i++) { const d = new Date(n.getFullYear(), Math.floor(n.getMonth() / 3) * 3 + 2 - 3 * i, 1); out.push(quarterPeriod(d.getMonth(), d.getFullYear())); }
    return out;
  }
  // Returns are filed for the month gone by
  function defaultPeriod() { const n = new Date(), d = new Date(n.getFullYear(), n.getMonth() - 1, 1); return monthPeriod(d.getMonth(), d.getFullYear()); }

  // ------------------------------------------------------------ the figures of a period
  function dt(d) { const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(d || ''); return m ? m[1] + '-' + m[2] + '-' + m[3] : String(d || ''); }
  function valid(g) { g = String(g || '').trim().toUpperCase(); return g.length === 15 && U.knownTaxId(g) ? g : ''; }
  /* Place of supply: the party's state, else the state in its GSTIN, else our own. The GST portal takes only the two
     digits of an Indian state there and refuses the whole file for anything else. An invoice made while the company
     was set to another country keeps a state of that country ("Abu Dhabi (AZ)"): the invoice screen has no such
     state to offer in India, so it is read as the company's own state, as a buyer with no state is, and listed under
     the things to check (stray). */
  const indian = (code) => /^[0-9]{2}$/.test(code);
  function posOf(party, seller) { const c = U.stateCode(party.state), g = valid(party.gstin); return indian(c) ? c : g ? g.slice(0, 2) : seller; }
  const stray = (party) => { const c = U.stateCode(party.state); return !!c && !indian(c); };
  const byNo = (a, b) => U.dateMs(a.date) - U.dateMs(b.date) || String(a.no).localeCompare(String(b.no), undefined, { numeric: true });
  const tax = (txval, rt, intra) => intra ? { iamt: 0, camt: r2(txval * rt / 200), samt: r2(txval * rt / 200) } : { iamt: r2(txval * rt / 100), camt: 0, samt: 0 };
  // An invoice / note line as the offline tool's itm_det: CGST + SGST on an intra-state line, IGST on an inter-state one
  const det = (txval, rt, intra) => { const t = tax(txval, rt, intra); return Object.assign({ txval: r2(txval), rt }, intra ? { camt: t.camt, samt: t.samt } : { iamt: t.iamt }, { csamt: 0 }); };
  const addTo = (o, d, sign) => { ['txval', 'iamt', 'camt', 'samt'].forEach(k => { o[k] = r2(o[k] + (sign || 1) * num(d[k])); }); };
  const zero = () => ({ txval: 0, iamt: 0, camt: 0, samt: 0 });
  // First-to-last document numbers of a series, for table 13
  function series(list) { const nos = list.map(x => String(x.no || '')).filter(Boolean).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })); return nos.length ? { from: nos[0], to: nos[nos.length - 1], totnum: nos.length } : null; }

  function collect(p) {
    const seller = Biz.sellerStateCode(), warn = [], rows = [];
    const inRange = (d) => Books.inRange(d, p.from, p.to);
    // (a registered business reports the invoices that carry GST: the ones it made before it registered are no part of a return)
    const invs = Biz.invoices().filter(i => inRange(i.date) && (!Biz.chargesGst() || Biz.invGst(i))).sort(byNo);
    const notes = Store.list('notes').filter(n => inRange(n.date)).sort(byNo), cns = notes.filter(n => n.kind === 'CN'), dns = notes.filter(n => n.kind === 'DN');
    const purchases = Store.list('purchases').filter(x => x.kind === 'PUR' && inRange(x.date)), expenses = Store.list('expenses').filter(x => inRange(x.date)), challans = Store.list('challans').filter(d => inRange(d.date));
    const b2b = new Map(), b2cl = new Map(), b2cs = new Map(), cdnr = new Map(), cdnur = [], hsn = { b2b: new Map(), b2c: new Map() };
    const nil = { INTRB2B: 0, INTRB2C: 0, INTRAB2B: 0, INTRAB2C: 0 };
    const byRt = new Map(), addRt = (d, sign) => { const k = num(d.rt); if (!byRt.has(k)) byRt.set(k, Object.assign({ rt: k }, zero())); addTo(byRt.get(k), d, sign); };
    const bad = new Map(), out = zero(), rcm = zero(), cn = zero(), count = { b2b: 0, b2cl: 0, b2cs: 0, nil: 0, cn: 0, noHsn: 0 };
    const b2csKey = (intra, pos, rt) => (intra ? 'INTRA' : 'INTER') + '|' + pos + '|' + rt;
    const b2csEntry = (intra, pos, rt) => { const k = b2csKey(intra, pos, rt); let e = b2cs.get(k); if (!e) { e = Object.assign({ sply_ty: intra ? 'INTRA' : 'INTER', rt, typ: 'OE', pos }, zero()); b2cs.set(k, e); } return e; };

    invs.forEach(inv => {
      const ctin = valid(inv.buyer.gstin), pos = posOf(inv.buyer, seller), intra = pos === seller, val = r2(num(inv.totals.rounded) || num(inv.totals.grand));
      if (String(inv.buyer.gstin || '').trim() && !ctin) warn.push('Invoice ' + inv.no + ': buyer GSTIN "' + inv.buyer.gstin + '" is not valid, so it is reported as a B2C sale');
      if (stray(inv.buyer) && !ctin) warn.push('Invoice ' + inv.no + ': the state of the buyer is kept as "' + inv.buyer.state + '", which is not a state of India (the invoice was made while the company was set to another country). It is reported here as a sale in your own state at the GST rates of its lines, but the invoice itself was saved without GST: open it, choose the state of the buyer and save it, so that its total and the books carry the tax');
      const byRate = new Map(); let nilAmt = 0;
      inv.items.forEach(it => {
        const txval = r2(it.taxable), rt = num(it.gst); if (txval <= 0) return;
        if (!String(it.hsn || '').trim()) count.noHsn++;
        if (badHsn(it.hsn)) { const c = String(it.hsn).trim(); if (!bad.has(c)) bad.set(c, { items: new Set(), invs: new Set() }); bad.get(c).items.add(String(it.desc || '').trim()); bad.get(c).invs.add(String(inv.no)); }
        if (rt === 0) nilAmt = r2(nilAmt + txval); else { const k = String(rt); byRate.set(k, r2((byRate.get(k) || 0) + txval)); }
        // Table 12, HSN-wise, by HSN, rate and unit (nil-rated lines included), registered buyers apart from the rest
        const hsn_sc = String(it.hsn || '').trim(), uqc = uqcOf(hsn_sc, it.uqc), hk = hsn_sc + '|' + rt + '|' + uqc, hm = ctin ? hsn.b2b : hsn.b2c;
        let h = hm.get(hk); if (!h) { h = Object.assign({ hsn_sc, desc: String(it.desc || '').trim().slice(0, 30), uqc, qty: 0, rt }, zero()); hm.set(hk, h); }
        if (uqc !== 'NA') h.qty = r2(h.qty + num(it.qty)); addTo(h, det(txval, rt, intra));
      });
      if (nilAmt > 0) { const k = (intra ? 'INTRA' : 'INTR') + (ctin ? 'B2B' : 'B2C'); nil[k] = r2(nil[k] + nilAmt); count.nil++; }
      const itms = Array.from(byRate.entries()).sort((a, b) => num(a[0]) - num(b[0])).map(([k, txval], n) => ({ num: n + 1, itm_det: det(txval, num(k), intra) }));
      const sum = zero(); itms.forEach(x => addTo(sum, x.itm_det));
      let table = nilAmt > 0 && !itms.length ? 'Nil-rated' : 'No value';
      if (itms.length) {
        if (inv.rcm) addTo(rcm, sum); else { addTo(out, sum); itms.forEach(x => addRt(x.itm_det)); }
        if (ctin) {
          table = 'B2B'; count.b2b++;
          if (!b2b.has(ctin)) b2b.set(ctin, { ctin, inv: [] });
          b2b.get(ctin).inv.push({ inum: String(inv.no), idt: dt(inv.date), val, pos, rchrg: inv.rcm ? 'Y' : 'N', inv_typ: 'R', itms });
        } else if (!intra && val > B2CL_LIMIT) {
          table = 'B2CL'; count.b2cl++;
          if (!b2cl.has(pos)) b2cl.set(pos, { pos, inv: [] });
          b2cl.get(pos).inv.push({ inum: String(inv.no), idt: dt(inv.date), val, itms });
        } else {
          table = 'B2CS'; count.b2cs++;
          itms.forEach(x => addTo(b2csEntry(intra, pos, x.itm_det.rt), x.itm_det));
        }
      }
      rows.push({ kind: 'Invoice', no: inv.no, date: inv.date, party: Books.partyName(inv.buyer.name) || '(cash sale)', gstin: ctin, pos, table: table + (inv.rcm ? ' (RCM)' : ''), txval: r2(sum.txval + nilAmt), tax: r2(sum.iamt + sum.camt + sum.samt), val });
    });

    // Credit notes: table 9B for registered buyers, CDNUR for the B2CL kind, the rest come off B2CS (table 7)
    const allInvs = Biz.invoices();
    cns.forEach(n => {
      const ctin = valid(n.partyGstin), ref = allInvs.find(i => i.no === String(n.ref || '').trim()) || null;
      const refPos = ref && !stray(ref.buyer) ? posOf(ref.buyer, seller) : ''; // a stray state says nothing: the GSTIN of the note, else our own
      const pos = indian(refPos) ? refPos : ctin ? ctin.slice(0, 2) : seller;
      const intra = num(n.igst) > 0 ? false : num(n.cgst) > 0 || num(n.sgst) > 0 ? true : pos === seller;
      const rt = num(n.rate), txval = r2(n.taxable), val = r2(n.total);
      const d = Object.assign({ txval, rt }, intra ? { camt: r2(n.cgst), samt: r2(n.sgst) } : { iamt: r2(n.igst) }, { csamt: 0 });
      count.cn++;
      addTo(cn, d); addRt(d, -1);
      let table;
      if (ctin) {
        table = 'CDNR';
        if (!cdnr.has(ctin)) cdnr.set(ctin, { ctin, nt: [] });
        cdnr.get(ctin).nt.push({ nt_num: String(n.no), nt_dt: dt(n.date), ntty: 'C', val, pos, rchrg: 'N', inv_typ: 'R', itms: [{ num: 1, itm_det: d }] });
      } else if (!intra && ref && (num(ref.totals.rounded) || num(ref.totals.grand)) > B2CL_LIMIT) {
        table = 'CDNUR';
        cdnur.push({ typ: 'B2CL', ntty: 'C', nt_num: String(n.no), nt_dt: dt(n.date), val, pos, itms: [{ num: 1, itm_det: d }] });
      } else {
        table = 'B2CS (netted)';
        if (rt > 0) addTo(b2csEntry(intra, pos, rt), d, -1);
      }
      rows.push({ kind: 'Credit note', no: n.no, date: n.date, party: n.party, gstin: ctin, pos, table, txval: -txval, tax: -r2(num(n.igst) + num(n.cgst) + num(n.sgst)), val: -val });
    });
    b2cs.forEach((e, k) => { if (e.txval < -0.005) { warn.push('B2C sales in state ' + e.pos + ' at ' + e.rt + '% come to less than the credit notes against them (' + money(e.txval) + '): reported as nil; adjust it on the portal'); ['txval', 'iamt', 'camt', 'samt'].forEach(x => { e[x] = Math.max(0, e[x]); }); } if (e.txval <= 0) b2cs.delete(k); });
    bad.forEach((b, c) => warn.push('HSN / SAC "' + c + '" (' + Array.from(b.items).slice(0, 3).join(', ') + '; invoice' + (b.invs.size === 1 ? ' ' : 's ') + Array.from(b.invs).slice(0, 6).join(', ') + (b.invs.size > 6 ? ' and more' : '') + ') is not a code of the GST list: the portal refuses that line of the HSN summary. Correct it on the item and on ' + (b.invs.size === 1 ? 'that invoice' : 'those invoices') + ', then download the file again'));
    if (count.noHsn) warn.push(count.noHsn + ' invoice line' + (count.noHsn === 1 ? ' has' : 's have') + ' no HSN / SAC: fill them in before uploading the HSN summary');

    // Inward side (GSTR-3B): tax payable under reverse charge, and the input tax credit
    // (an import of goods pays its tax at the customs: credit alone, 4(A)(1); an import of services is under reverse charge, 3.1(d) and 4(A)(2))
    const inRcm = zero(), itc = zero(), itcRcm = zero(), itcImpg = zero(), itcImps = zero();
    purchases.forEach(x => { const s = Books.gstSplit(x), d = { txval: num(x.taxable), camt: s[0], samt: s[1], iamt: s[2] }; if (x.imp === 'G') addTo(itcImpg, d); else if (x.imp === 'S') { addTo(inRcm, d); addTo(itcImps, d); } else if (x.rcm) { addTo(inRcm, d); addTo(itcRcm, d); } else addTo(itc, d); });
    expenses.forEach(x => { const e = Books.expenseAmounts(x), d = { txval: e.taxable, camt: e.cgst, samt: e.sgst, iamt: e.igst }; if (x.rcm) { addTo(inRcm, d); addTo(itcRcm, d); } else addTo(itc, d); });
    dns.forEach(n => addTo(itc, { txval: num(n.taxable), camt: num(n.cgst), samt: num(n.sgst), iamt: num(n.igst) }, -1));
    // Outward figures net of credit notes, as GSTR-3B 3.1(a) wants them
    const net = zero(); addTo(net, out); addTo(net, cn, -1);
    // Inter-state supplies to unregistered persons by place of supply (3.2), from B2CL and B2CS
    const unreg = new Map();
    const addUnreg = (pos, d) => { if (!unreg.has(pos)) unreg.set(pos, { pos, txval: 0, iamt: 0 }); const u = unreg.get(pos); u.txval = r2(u.txval + num(d.txval)); u.iamt = r2(u.iamt + num(d.iamt)); };
    b2cl.forEach(g => g.inv.forEach(i => i.itms.forEach(x => addUnreg(g.pos, x.itm_det))));
    cdnur.forEach(n => n.itms.forEach(x => addUnreg(n.pos, { txval: -x.itm_det.txval, iamt: -num(x.itm_det.iamt) })));
    b2cs.forEach(e => { if (e.sply_ty === 'INTER') addUnreg(e.pos, e); });
    const nilTotal = r2(nil.INTRB2B + nil.INTRB2C + nil.INTRAB2B + nil.INTRAB2C);
    return { p, invs, cns, dns, purchases, expenses, challans, b2b: Array.from(b2b.values()), b2cl: Array.from(b2cl.values()), b2cs: Array.from(b2cs.values()), cdnr: Array.from(cdnr.values()), cdnur, nil, nilTotal, hsn: { b2b: Array.from(hsn.b2b.values()), b2c: Array.from(hsn.b2c.values()) },
      // The taxed outward supplies rate by rate, net of credit notes (the annual reconciliation, annual.js)
      byRate: Array.from(byRt.values()).sort((a, b) => a.rt - b.rt),
      out, rcm, cn, net, inRcm, itc, itcRcm, itcImpg, itcImps, unreg: Array.from(unreg.values()).filter(u => u.txval > 0), count, warn, rows };
  }

  /* The same from uploaded books: lines (annual.js: a line a rate of a document) of the return period p, of a
     taxpayer whose state code is seller. The lines of one document number go together; its place of supply is that
     of its first line. Returns what collect returns, and besides: up (true), exp (exports, with and without tax),
     zr (zero-rated supplies: exports and SEZ), ngTotal (non-GST supplies), expt / ngsup (exempt and non-GST by the
     keys of nil), itcImpg / itcImps (credit on imports), sdns (debit notes issued). */
  function collectLines(p, lines, seller) {
    const warn = [], rows = [], NILK = ['INTRB2B', 'INTRB2C', 'INTRAB2B', 'INTRAB2C'], four = () => ({ INTRB2B: 0, INTRB2C: 0, INTRAB2B: 0, INTRAB2C: 0 });
    const b2b = new Map(), b2cl = new Map(), b2cs = new Map(), cdnr = new Map(), cdnur = [], hsn = { b2b: new Map(), b2c: new Map() }, exp = { WPAY: [], WOPAY: [] };
    const nil = four(), expt = four(), ngsup = four(), byRt = new Map(), addRt = (d, sign) => { const k = num(d.rt); if (!byRt.has(k)) byRt.set(k, Object.assign({ rt: k }, zero())); addTo(byRt.get(k), d, sign); };
    const bad = new Map(), out = zero(), rcm = zero(), cn = zero(), zr = zero(), count = { b2b: 0, b2cl: 0, b2cs: 0, nil: 0, cn: 0, noHsn: 0, exp: 0 };
    const b2csEntry = (intra, pos, rt) => { const k = (intra ? 'INTRA' : 'INTER') + '|' + pos + '|' + rt; let e = b2cs.get(k); if (!e) { e = Object.assign({ sply_ty: intra ? 'INTRA' : 'INTER', rt, typ: 'OE', pos }, zero()); b2cs.set(k, e); } return e; };
    const taxOf = (L) => num(L.camt) + num(L.samt) + num(L.iamt), cessOf = (list) => r2(list.reduce((t, L) => t + num(L.csamt), 0));
    // The documents of a register: the lines of a number (and GSTIN) together, in the order of the numbers
    const docs = (t) => { const m = new Map(); lines.forEach((L, i) => { if (L.t !== t) return; const k = L.no ? L.no + '|' + L.gstin : '#' + i; if (!m.has(k)) m.set(k, { no: L.no, date: L.date, party: L.party, ctin: valid(L.gstin), rawGstin: L.gstin, pos: indian(L.pos) ? L.pos : seller, st: L.st, rc: !!L.rc, lines: [] }); m.get(k).lines.push(L); }); return Array.from(m.values()).sort(byNo); };
    // A document rate by rate as itm_det: the tax as the sheet has it, integrated or central + state
    const items = (D, list) => { const m = new Map(); list.forEach(L => { const o = m.get(L.rt) || { txval: 0, camt: 0, samt: 0, iamt: 0, csamt: 0 }; ['txval', 'camt', 'samt', 'iamt', 'csamt'].forEach(k => { o[k] = r2(o[k] + num(L[k])); }); m.set(L.rt, o); });
      return Array.from(m.keys()).sort((a, b) => a - b).map((rt, n) => { const o = m.get(rt); return { num: n + 1, itm_det: Object.assign({ txval: o.txval, rt }, D.intra ? { camt: o.camt, samt: o.samt } : { iamt: o.iamt }, { csamt: o.csamt }) }; }); };
    const outward = (t) => docs(t).map(D => {
      D.intra = D.lines.some(L => num(L.iamt)) ? false : D.lines.some(L => num(L.camt) || num(L.samt)) ? true : D.pos === seller;
      if (!D.intra && D.pos === seller && !/^(EXP|SEZ)/.test(D.st)) warn.push(D.no + ': integrated tax on a supply with no place of supply in another state. Fill the Place of supply column; it is reported under your own state code ' + seller);
      if (String(D.rawGstin || '').trim() && !D.ctin) warn.push(D.no + ': GSTIN "' + D.rawGstin + '" is not valid, so it is reported as a supply to an unregistered buyer');
      D.val = r2(D.lines.reduce((x, L) => x + num(L.txval) + taxOf(L) + num(L.csamt), 0));
      // Lines without tax: nil rated, exempt, non-GST
      D.free = D.lines.filter(L => ['EXEMPT', 'NIL', 'NONGST'].includes(L.st) || (!L.st && !(L.rt > 0) && Math.abs(taxOf(L)) < 0.005));
      D.taxed = D.lines.filter(L => !D.free.includes(L));
      D.nilKey = (D.intra ? 'INTRA' : 'INTR') + (D.ctin ? 'B2B' : 'B2C');
      return D;
    });
    const freeTo = (D, sign) => { D.free.forEach(L => { const o = L.st === 'NONGST' ? ngsup : L.st === 'EXEMPT' ? expt : nil; o[D.nilKey] = r2(o[D.nilKey] + sign * num(L.txval)); }); return r2(D.free.reduce((t, L) => t + num(L.txval), 0)); };
    const sales = outward('S'), cns = outward('SR'), sdns = outward('SD');

    sales.forEach(D => {
      D.lines.forEach(L => {
        if (!(num(L.txval) > 0)) return;
        if (!String(L.hsn || '').trim()) count.noHsn++;
        if (badHsn(L.hsn)) { const c = String(L.hsn).trim(); if (!bad.has(c)) bad.set(c, { items: new Set(), invs: new Set() }); bad.get(c).items.add(String(L.desc || '').trim()); bad.get(c).invs.add(String(D.no)); }
        const hsn_sc = String(L.hsn || '').trim(), uqc = uqcOf(hsn_sc, L.uqc), hk = hsn_sc + '|' + L.rt + '|' + uqc, hm = D.ctin ? hsn.b2b : hsn.b2c;
        let h = hm.get(hk); if (!h) { h = Object.assign({ hsn_sc, desc: String(L.desc || '').trim().slice(0, 30), uqc, qty: 0, rt: L.rt }, zero()); hm.set(hk, h); }
        if (uqc !== 'NA') h.qty = r2(h.qty + num(L.qty)); addTo(h, L);
      });
      const nilAmt = freeTo(D, 1); if (nilAmt > 0) count.nil++;
      const itms = items(D, D.taxed), sum = zero(); itms.forEach(x => addTo(sum, x.itm_det));
      let table = nilAmt > 0 && !itms.length ? 'Nil-rated' : 'No value';
      const inv = { inum: String(D.no), idt: dt(D.date), val: D.val };
      if (itms.length || /^(EXP|SEZ)/.test(D.st)) {
        const lines0 = itms.length ? itms : items(D, D.lines);
        if (/^EXP/.test(D.st)) {
          table = D.st === 'EXPT' ? 'EXP (with tax)' : 'EXP (without tax)'; count.exp++;
          const z = zero(); lines0.forEach(x => addTo(z, x.itm_det)); addTo(zr, z); sum.txval = z.txval; sum.iamt = z.iamt; sum.camt = sum.samt = 0;
          exp[D.st === 'EXPT' ? 'WPAY' : 'WOPAY'].push(Object.assign({}, inv, { itms: lines0.map(x => ({ txval: x.itm_det.txval, rt: x.itm_det.rt, iamt: D.st === 'EXPT' ? num(x.itm_det.iamt) : 0, csamt: x.itm_det.csamt })) }));
        } else if (/^SEZ/.test(D.st) && D.ctin) {
          table = D.st === 'SEZT' ? 'B2B (SEZ with tax)' : 'B2B (SEZ without tax)'; count.b2b++;
          const z = zero(); lines0.forEach(x => addTo(z, x.itm_det)); addTo(zr, z); sum.txval = z.txval; sum.iamt = z.iamt; sum.camt = sum.samt = 0;
          if (!b2b.has(D.ctin)) b2b.set(D.ctin, { ctin: D.ctin, inv: [] });
          b2b.get(D.ctin).inv.push(Object.assign({}, inv, { pos: D.pos, rchrg: 'N', inv_typ: D.st === 'SEZT' ? 'SEWP' : 'SEWOP', itms: lines0 }));
        } else if (itms.length) {
          if (/^SEZ/.test(D.st)) warn.push(D.no + ': a supply to SEZ needs the GSTIN of the SEZ unit; it is reported as an ordinary sale');
          if (D.rc) addTo(rcm, sum); else { addTo(out, sum); itms.forEach(x => addRt(x.itm_det)); }
          if (D.ctin) {
            table = D.st === 'DE' ? 'B2B (deemed export)' : 'B2B'; count.b2b++;
            if (!b2b.has(D.ctin)) b2b.set(D.ctin, { ctin: D.ctin, inv: [] });
            b2b.get(D.ctin).inv.push(Object.assign({}, inv, { pos: D.pos, rchrg: D.rc ? 'Y' : 'N', inv_typ: D.st === 'DE' ? 'DE' : 'R', itms }));
          } else if (!D.intra && D.val > B2CL_LIMIT) {
            table = 'B2CL'; count.b2cl++;
            if (!b2cl.has(D.pos)) b2cl.set(D.pos, { pos: D.pos, inv: [] });
            b2cl.get(D.pos).inv.push(Object.assign({}, inv, { itms }));
          } else {
            table = 'B2CS'; count.b2cs++;
            itms.forEach(x => addTo(b2csEntry(D.intra, D.pos, x.itm_det.rt), x.itm_det));
          }
        }
      }
      rows.push({ kind: 'Invoice', no: D.no, date: D.date, party: D.party || '(cash sale)', gstin: D.ctin, pos: D.pos, table: table + (D.rc ? ' (RCM)' : ''), txval: r2(sum.txval + nilAmt), tax: r2(sum.iamt + sum.camt + sum.samt), val: D.val });
    });

    // Notes: to registered buyers in table 9B (C or D), the rest into B2CS (table 7)
    let strayNotes = 0;
    [[cns, 'C', -1], [sdns, 'D', 1]].forEach(([list, ntty, sign]) => list.forEach(D => {
      const itms = items(D, D.taxed), sum = zero(); itms.forEach(x => addTo(sum, x.itm_det));
      const nilAmt = freeTo(D, sign);
      if (ntty === 'C') { count.cn++; addTo(cn, sum); } else addTo(out, sum);
      itms.forEach(x => addRt(x.itm_det, sign));
      let table = 'Nil-rated';
      if (itms.length) {
        if (D.ctin) {
          table = 'CDNR';
          if (!cdnr.has(D.ctin)) cdnr.set(D.ctin, { ctin: D.ctin, nt: [] });
          cdnr.get(D.ctin).nt.push({ nt_num: String(D.no), nt_dt: dt(D.date), ntty, val: D.val, pos: D.pos, rchrg: 'N', inv_typ: 'R', itms });
        } else {
          table = 'B2CS (netted)'; if (!D.intra) strayNotes++;
          itms.forEach(x => addTo(b2csEntry(D.intra, D.pos, x.itm_det.rt), x.itm_det, sign));
        }
      }
      rows.push({ kind: ntty === 'C' ? 'Credit note' : 'Debit note', no: D.no, date: D.date, party: D.party, gstin: D.ctin, pos: D.pos, table, txval: sign * r2(sum.txval + nilAmt), tax: sign * r2(sum.iamt + sum.camt + sum.samt), val: sign * D.val });
    }));
    if (strayNotes) warn.push(strayNotes + ' note' + (strayNotes === 1 ? '' : 's') + ' to unregistered buyers of another state ' + (strayNotes === 1 ? 'is' : 'are') + ' netted into B2CS: one issued against a B2CL invoice belongs under CDNUR, move it there in the offline tool');
    b2cs.forEach((e, k) => { if (e.txval < -0.005) { warn.push('B2C sales in state ' + e.pos + ' at ' + e.rt + '% come to less than the credit notes against them (' + money(e.txval) + '): reported as nil; adjust it on the portal'); ['txval', 'iamt', 'camt', 'samt'].forEach(x => { e[x] = Math.max(0, e[x]); }); } if (e.txval <= 0) b2cs.delete(k); });
    bad.forEach((b, c) => warn.push('HSN / SAC "' + c + '" (' + Array.from(b.items).slice(0, 3).join(', ') + '; invoice' + (b.invs.size === 1 ? ' ' : 's ') + Array.from(b.invs).slice(0, 6).join(', ') + (b.invs.size > 6 ? ' and more' : '') + ') is not a code of the GST list: the portal refuses that line of the HSN summary. Correct it in the sheet and upload it again'));
    if (count.noHsn) warn.push(count.noHsn + ' sale line' + (count.noHsn === 1 ? ' has' : 's have') + ' no HSN / SAC: fill them in before uploading the HSN summary');
    if (count.exp) warn.push('Exports are in the GSTR-1 file without their shipping bills: add the port code, the number and the date of each in the offline tool');
    NILK.forEach(k => { [nil, expt, ngsup].forEach(o => { o[k] = Math.max(0, o[k]); }); });

    // Inward side (GSTR-3B): reverse charge, imports, and the input tax credit
    const inRcm = zero(), itc = zero(), itcRcm = zero(), itcImpg = zero(), itcImps = zero();
    lines.forEach(L => {
      if (L.t !== 'P' && L.t !== 'E' && L.t !== 'PR') return;
      const sign = L.t === 'PR' ? -1 : 1;
      if (L.st === 'IMPS') { addTo(inRcm, L, sign); addTo(itcImps, L, sign); }
      else if (L.st === 'IMPG' || L.st === 'IMPCG') addTo(itcImpg, L, sign);
      else if (L.rc) { addTo(inRcm, L, sign); addTo(itcRcm, L, sign); }
      else addTo(itc, L, sign);
    });
    const net = zero(); addTo(net, out); addTo(net, cn, -1);
    const unreg = new Map();
    const addUnreg = (pos, d) => { if (!unreg.has(pos)) unreg.set(pos, { pos, txval: 0, iamt: 0 }); const u = unreg.get(pos); u.txval = r2(u.txval + num(d.txval)); u.iamt = r2(u.iamt + num(d.iamt)); };
    b2cl.forEach(g => g.inv.forEach(i => i.itms.forEach(x => addUnreg(g.pos, x.itm_det))));
    b2cs.forEach(e => { if (e.sply_ty === 'INTER') addUnreg(e.pos, e); });
    const total = (o) => r2(NILK.reduce((t, k) => t + o[k], 0)), inward = (t) => { const seen = new Set(), list = []; lines.forEach((L, i) => { if (L.t !== t) return; const k = L.no ? L.no + '|' + L.gstin : '#' + i; if (!seen.has(k)) { seen.add(k); list.push({ no: L.no, date: L.date }); } }); return list; };
    return { p, up: true, invs: sales, cns, sdns, dns: inward('PR'), purchases: inward('P'), expenses: inward('E'), challans: [], b2b: Array.from(b2b.values()), b2cl: Array.from(b2cl.values()), b2cs: Array.from(b2cs.values()), cdnr: Array.from(cdnr.values()), cdnur,
      nil, expt, ngsup, nilTotal: r2(total(nil) + total(expt)), ngTotal: total(ngsup), exp, zr, hsn: { b2b: Array.from(hsn.b2b.values()), b2c: Array.from(hsn.b2c.values()) },
      byRate: Array.from(byRt.values()).sort((a, b) => a.rt - b.rt), out, rcm, cn, net, inRcm, itc, itcRcm, itcImpg, itcImps, unreg: Array.from(unreg.values()).filter(u => u.txval > 0), count, warn, rows };
  }

  // ------------------------------------------------------------ the two files
  /* The file the GST portal's Upload JSON takes is the one its own Returns Offline Tool (V3.2.4) generates, and the
     portal rejects anything else ("File could not be uploaded! Download the latest version of Offline tool").
     Read from the tool's code (utility/common.js, utility/returnStructure.js): gstin, fp, version "GST3.2.4" and
     hash "hash" (literal), then only the sections with data; no filing type, file date, turnover (asked only for
     2017-18), flags or checksums (those are the portal's own, in the file it lets you download). Lines carry CGST +
     SGST or IGST, never both; a place of supply is the two digits of an Indian state. Since May 2025 the HSN summary is hsn_b2b / hsn_b2c with the unit code alone (NA
     for services). Table 13 lists only the document types issued, each with its name. */
  const DOC_TYPES = ['Invoices for outward supply', 'Invoices for inward supply from unregistered person', 'Revised Invoice', 'Debit Note', 'Credit Note', 'Receipt Voucher', 'Payment Voucher', 'Refund Voucher',
    'Delivery Challan for job work', 'Delivery Challan for supply on approval', 'Delivery Challan in case of liquid gas', 'Delivery Challan in case other than by way of supply (excluding at S no. 9 to 11)'];
  const GSTR1_VERSION = 'GST3.2.4';
  function gstr1(d, gstin) {
    const j = { gstin, fp: d.p.fp, version: GSTR1_VERSION, hash: 'hash' };
    if (d.b2b.length) j.b2b = d.b2b;
    if (d.b2cl.length) j.b2cl = d.b2cl;
    if (d.b2cs.length) j.b2cs = d.b2cs.map(e => Object.assign({ sply_ty: e.sply_ty, rt: e.rt, typ: 'OE', pos: e.pos, txval: e.txval }, e.sply_ty === 'INTRA' ? { camt: e.camt, samt: e.samt } : { iamt: e.iamt }, { csamt: 0 }));
    if (d.cdnr.length) j.cdnr = d.cdnr;
    if (d.cdnur.length) j.cdnur = d.cdnur;
    // Exports of uploaded books (table 6A), with and without payment of tax
    if (d.exp && (d.exp.WPAY.length || d.exp.WOPAY.length)) j.exp = ['WPAY', 'WOPAY'].filter(k => d.exp[k].length).map(k => ({ exp_typ: k, inv: d.exp[k] }));
    const ex = d.expt || {}, ng = d.ngsup || {};
    if (d.nilTotal > 0 || d.ngTotal > 0) j.nil = { inv: ['INTRB2B', 'INTRB2C', 'INTRAB2B', 'INTRAB2C'].filter(k => d.nil[k] > 0 || ex[k] > 0 || ng[k] > 0).map(sply_ty => ({ sply_ty, expt_amt: ex[sply_ty] || 0, nil_amt: d.nil[sply_ty], ngsup_amt: ng[sply_ty] || 0 })) };
    const hsnRows = (list) => list.map((h, n) => ({ num: n + 1, hsn_sc: h.hsn_sc, desc: h.desc, uqc: h.uqc, qty: h.qty, rt: h.rt, txval: h.txval, iamt: h.iamt, samt: h.samt, camt: h.camt, csamt: 0 }));
    if (d.hsn.b2b.length || d.hsn.b2c.length) { j.hsn = {}; if (d.hsn.b2b.length) j.hsn.hsn_b2b = hsnRows(d.hsn.b2b); if (d.hsn.b2c.length) j.hsn.hsn_b2c = hsnRows(d.hsn.b2c); }
    // Table 13: the document types issued (1 invoices, 5 credit notes, 12 delivery challans), each one series
    const issued = [[1, d.invs], [4, d.sdns || []], [5, d.cns], [12, d.challans]].map(([n, list]) => [n, series(list)]).filter(([, s]) => s);
    if (issued.length) j.doc_issue = { doc_det: issued.map(([n, s]) => ({ doc_num: n, doc_typ: DOC_TYPES[n - 1], docs: [Object.assign({ num: 1 }, s, { cancel: 0, net_issue: s.totnum })] })) };
    return j;
  }
  /* 3.1(c) of GSTR-3B: the nil-rated and exempt supplies, and with them the value of the outward supplies under
     reverse charge (table 4B of GSTR-1). Their tax is paid by the buyer, so they are no part of 3.1(a). */
  const other3 = (d) => r2(num(d.nilTotal) + Math.max(0, num((d.rcm || {}).txval)));
  function gstr3b(d, gstin) {
    const amt = (o) => ({ iamt: r2(o.iamt), camt: r2(o.camt), samt: r2(o.samt), csamt: 0 });
    const none = { iamt: 0, camt: 0, samt: 0, csamt: 0 }, impg = d.itcImpg || none, imps = d.itcImps || none, zr = d.zr || { txval: 0, iamt: 0 };
    const itcNet = { iamt: r2(d.itc.iamt + d.itcRcm.iamt + impg.iamt + imps.iamt), camt: r2(d.itc.camt + d.itcRcm.camt), samt: r2(d.itc.samt + d.itcRcm.samt), csamt: 0 };
    return {
      gstin, ret_period: d.p.fp,
      sup_details: {
        osup_det: Object.assign({ txval: r2(Math.max(0, d.net.txval)) }, amt(d.net)),
        osup_zero: { txval: r2(zr.txval), iamt: r2(zr.iamt), csamt: 0 },
        osup_nil_exmp: { txval: other3(d) },
        isup_rev: Object.assign({ txval: r2(d.inRcm.txval) }, amt(d.inRcm)),
        osup_nongst: { txval: d.ngTotal || 0 }
      },
      inter_sup: { unreg_details: d.unreg.map(u => ({ pos: u.pos, txval: u.txval, iamt: u.iamt })), comp_details: [], uin_details: [] },
      itc_elg: {
        itc_avl: [Object.assign({ ty: 'IMPG' }, amt(impg)), Object.assign({ ty: 'IMPS' }, amt(imps)), Object.assign({ ty: 'ISRC' }, amt(d.itcRcm)), Object.assign({ ty: 'ISD' }, none), Object.assign({ ty: 'OTH' }, amt(d.itc))],
        itc_rev: [Object.assign({ ty: 'RUL' }, none), Object.assign({ ty: 'OTH' }, none)],
        itc_net: itcNet,
        itc_inelg: [Object.assign({ ty: 'RUL' }, none), Object.assign({ ty: 'OTH' }, none)]
      },
      inward_sup: { isup_details: [{ ty: 'GST', inter: 0, intra: 0 }, { ty: 'NONGST', inter: 0, intra: 0 }] },
      intr_ltfee: { intr_details: none }
    };
  }

  // ------------------------------------------------------------ the screen
  const GST = {
    // Everyone sees the GST entry; this is what those not on a yearly plan get when they open it
    locked() {
      return UI.modal({ title: 'Yearly subscription required', body: '<p>GSTR-1 and GSTR-3B JSON files are part of the <b>yearly plan</b>. ' + esc(Sub.statusText()) + '.</p>' +
        '<p>On a yearly plan this screen fetches the sales, credit notes, purchases and expenses of a return period from your books and writes the JSON files that upload to the GST portal through its offline tool.</p>',
        buttons: [{ label: 'Close', cls: 'outline' }, { label: 'Buy yearly plan', cls: 'blue', onClick: () => { Subscription.plans(); return false; } }] });
    },
    // The books uploaded for a return period (of the company, or of a client): {name, at, lines}, kept in this browser
    upKey(p, cl) { return (cl && cl.id ? cl.id + ':' : '') + keyOf(p); },
    uploaded(p, cl) { const all = Store.get('gstbooks', null), u = all && typeof all === 'object' ? all[GST.upKey(p, cl)] : null; return u && Array.isArray(u.lines) && u.lines.length ? u : null; },
    setUploaded(p, u, cl) { const all = Object.assign({}, Store.get('gstbooks', null)), k = GST.upKey(p, cl); if (u) all[k] = u; else delete all[k]; return Store.set('gstbooks', all, true); },
    // The return period from the uploaded books when there are any; for a client from nothing else
    books(p, cl) {
      const up = GST.uploaded(p, cl), seller = cl ? cl.gstin.slice(0, 2) : Biz.sellerStateCode();
      return up ? Object.assign(collectLines(p, up.lines.map(Annual.fullLine), seller), { src: up }) : cl ? collectLines(p, [], seller) : collect(p);
    },
    uploadDialog(p, done, cl) {
      const a = new Date(p.from), b = new Date(p.to), span = Math.max(1, Math.round((p.to - p.from) / 86400000)), at = (dd, mm) => { const d = new Date(p.from + ((dd * 7 + mm * 3) % span) * 86400000); return U.pad(d.getDate()) + '/' + U.pad(d.getMonth() + 1) + '/' + d.getFullYear(); };
      Annual.upload({ label: p.label, forms: 'GSTR-1 and GSTR-3B', r: { from: p.from, to: p.to }, rangeText: U.dmy(a) + ' to ' + U.dmy(b), cl, seller: cl ? cl.gstin.slice(0, 2) : Biz.sellerStateCode(), up: GST.uploaded(p, cl), file: 'BlitzBook_GST_books_template.csv',
        template: () => Annual.template(a.getFullYear(), at), keep: (u) => GST.setUploaded(p, u, cl), done });
    },
    // Named as the GST offline tool names its own files: returns_<ddmmyyyy>_R1_<gstin>_offline.json, GSTR3B_<gstin>_<period>.json
    fileName(which, d, gstin) { const t = new Date(), today = U.pad(t.getDate()) + U.pad(t.getMonth() + 1) + t.getFullYear(); return which === '3B' ? 'GSTR3B_' + gstin + '_' + d.p.fp + '.json' : 'returns_' + today + '_R1_' + gstin + '_offline.json'; },
    // The files written this session, by return and period, so the filing guide knows the upload step has its file
    downloaded: {},
    download(which, d, gstin) {
      const j = which === '3B' ? gstr3b(d, gstin) : gstr1(d, gstin), name = GST.fileName(which, d, gstin);
      UI.download(name, JSON.stringify(j, null, 2), 'application/json');
      GST.downloaded[which + d.p.fp] = name;
      UI.toast('GSTR-' + which + ' JSON for ' + d.p.label + ' downloaded. Check it in the GST offline tool before filing.', 5000, 'ok');
      return j;
    },

    /* ---- filing on the GST portal, guided
       The GST portal has no free API for a taxpayer's login or for filing: the return APIs are open only to licensed
       GST Suvidha Providers (paid), and the login captcha is there precisely so that nothing logs in on a taxpayer's
       behalf. So BlitzBook does not try: it writes the file, opens the portal's login page in a new tab, and walks
       beside the user step by step, with a review table of what the portal's summary has to match before Submit and
       File. The username, password, captcha and the filing OTP are typed on the portal alone; BlitzBook never sees them. */
    PORTAL_LOGIN: 'https://services.gst.gov.in/services/login',
    PORTAL_RETURNS: 'https://return.gst.gov.in/returns/auth/dashboard',
    // The financial year a return period belongs to, as the portal's dropdown names it ("2026-27")
    fyOf(fp) { const m = +fp.slice(0, 2), y = +fp.slice(2); const a = m >= 4 ? y : y - 1; return a + '-' + String(a + 1).slice(2); },
    guideKey(which, fp, gstin) { return gstin + '.' + fp + '.' + which; },
    guideState(which, fp, gstin) { const all = Store.get('gstfile', {}) || {}; return all[GST.guideKey(which, fp, gstin)] || { steps: {}, review: {} }; },
    saveGuide(which, fp, gstin, st) { const all = Store.get('gstfile', {}) || {}; all[GST.guideKey(which, fp, gstin)] = st; Store.set('gstfile', all, true); },
    // What the portal shows after the upload (GSTR-1) or in the 3B form, figure by figure, from the same numbers the file carries
    reviewRows(which, d) {
      const sum = (list, f) => r2(list.reduce((s, x) => s + f(x), 0)), taxOf = (i) => num(i.iamt) + num(i.camt) + num(i.samt);
      const invs = (groups) => groups.reduce((a, g) => a.concat(g.inv || g.nt || []), []);
      const itms = (list) => list.reduce((a, i) => a.concat(i.itms || []), []).map(x => x.itm_det);
      if (which === '3B') {
        const outTax = r2(taxOf(d.net)), rcmTax = r2(taxOf(d.inRcm)), itcRcm = r2(taxOf(d.itcRcm)), itcOth = r2(taxOf(d.itc)), zr = d.zr || zero(), itcImp = r2(taxOf(d.itcImpg || zero()) + taxOf(d.itcImps || zero()));
        return [
          { key: 'a', label: '3.1(a) Outward taxable supplies (net of credit notes)', value: 'Taxable ' + money(Math.max(0, d.net.txval)) + ', IGST ' + money(d.net.iamt) + ', CGST ' + money(d.net.camt) + ', SGST ' + money(d.net.samt) + ' (tax ' + money(outTax) + ')' },
          { key: 'b', label: '3.1(b) Zero-rated supplies (exports and SEZ)', value: 'Taxable ' + money(zr.txval) + ', IGST ' + money(zr.iamt), only: zr.txval > 0 },
          { key: 'c', label: '3.1(c) Nil-rated / exempt supplies' + (d.rcm.txval > 0 ? ', and sales under reverse charge' : ''), value: money(other3(d)) },
          { key: 'd', label: '3.1(d) Inward supplies liable to reverse charge', value: 'Taxable ' + money(d.inRcm.txval) + ', tax ' + money(rcmTax) },
          { key: 'e', label: '3.1(e) Non-GST outward supplies', value: money(d.ngTotal || 0), only: d.ngTotal > 0 },
          { key: 'u', label: '3.2 Inter-state supplies to unregistered persons', value: d.unreg.length ? d.unreg.map(u => 'POS ' + u.pos + ': ' + money(u.txval) + ' (IGST ' + money(u.iamt) + ')').join('; ') : 'none' },
          { key: 'i1', label: '4(A)(1) and (2) ITC on import of goods and of services', value: 'Goods ' + money(taxOf(d.itcImpg || zero())) + ', services ' + money(taxOf(d.itcImps || zero())), only: itcImp > 0 },
          { key: 'i3', label: '4(A)(3) ITC on inward supplies under reverse charge', value: money(itcRcm) },
          { key: 'i5', label: '4(A)(5) All other ITC', value: money(itcOth) },
          { key: 'net', label: 'Tax payable in cash after ITC (before credit brought forward)', value: money(Math.max(0, r2(outTax + zr.iamt + rcmTax - itcRcm - itcOth - itcImp))) }
        ].filter(x => x.only !== false);
      }
      const b2b = invs(d.b2b), b2cl = invs(d.b2cl), cdnr = invs(d.cdnr), hsnAll = d.hsn.b2b.concat(d.hsn.b2c);
      const line = (list) => { const it = itms(list); return 'taxable ' + money(sum(it, x => x.txval)) + ', tax ' + money(sum(it, taxOf)); };
      const rows = [
        { key: 'b2b', label: 'Table 4 B2B: invoices to registered buyers', value: b2b.length + ' invoice' + (b2b.length === 1 ? '' : 's') + ' to ' + d.b2b.length + ' GSTIN' + (d.b2b.length === 1 ? '' : 's') + ', ' + line(b2b) + ', invoice value ' + money(sum(b2b, i => i.val)) },
        { key: 'b2cl', label: 'Table 5 B2CL: inter-state invoices above ' + money(B2CL_LIMIT) + ' to unregistered buyers', value: b2cl.length ? b2cl.length + ' invoice' + (b2cl.length === 1 ? '' : 's') + ', ' + line(b2cl) : 'none' },
        { key: 'b2cs', label: 'Table 7 B2CS: other sales, summed by state and rate', value: d.b2cs.length ? d.b2cs.length + ' line' + (d.b2cs.length === 1 ? '' : 's') + ', taxable ' + money(sum(d.b2cs, e => e.txval)) + ', tax ' + money(sum(d.b2cs, taxOf)) : 'none' },
        { key: 'cdn', label: 'Tables 9B CDNR / CDNUR: credit notes', value: (cdnr.length || d.cdnur.length) ? cdnr.length + ' to registered buyers (value ' + money(sum(cdnr, n => n.val)) + '), ' + d.cdnur.length + ' CDNUR (value ' + money(sum(d.cdnur, n => n.val)) + ')' : 'none' },
        { key: 'nil', label: 'Table 8 Nil-rated / exempt', value: d.nilTotal > 0 ? money(d.nilTotal) : 'none' },
        { key: 'hsn', label: 'Table 12 HSN summary', value: hsnAll.length + ' line' + (hsnAll.length === 1 ? '' : 's') + ' (' + d.hsn.b2b.length + ' B2B, ' + d.hsn.b2c.length + ' B2C), qty ' + U.fmtQty(sum(hsnAll, h => h.qty)) + ', taxable ' + money(sum(hsnAll, h => h.txval)) + ', tax ' + money(sum(hsnAll, taxOf)) }
      ];
      if (d.exp && (d.exp.WPAY.length || d.exp.WOPAY.length)) { const e = d.exp.WPAY.concat(d.exp.WOPAY); rows.splice(2, 0, { key: 'exp', label: 'Table 6A Exports', value: e.length + ' invoice' + (e.length === 1 ? '' : 's') + ' (' + d.exp.WPAY.length + ' with tax, ' + d.exp.WOPAY.length + ' without), taxable ' + money(sum(e, i => sum(i.itms, x => x.txval))) + ', IGST ' + money(sum(e, i => sum(i.itms, x => x.iamt))) }); }
      const issued = [[1, 'Invoices', d.invs], [4, 'Debit notes', d.sdns || []], [5, 'Credit notes', d.cns], [12, 'Delivery challans', d.challans]].map(([n, l, list]) => [n, l, series(list)]).filter(x => x[2]);
      rows.push({ key: 'doc', label: 'Table 13 Documents issued', value: issued.length ? issued.map(x => x[1] + ' ' + x[2].from + ' to ' + x[2].to + ' (' + x[2].totnum + ', none cancelled)').join('; ') : 'none' });
      rows.push({ key: 'tot', label: 'Totals of the return (before credit notes)', value: 'Taxable ' + money(d.out.txval) + ', IGST ' + money(d.out.iamt) + ', CGST ' + money(d.out.camt) + ', SGST ' + money(d.out.samt) + ', tax ' + money(r2(taxOf(d.out))) });
      return rows;
    },
    openPortal(url) {
      let w = null; try { w = window.open(url || GST.PORTAL_LOGIN, '_blank', 'noopener'); } catch (e) { w = null; }
      if (!w) UI.toast('The browser blocked the new tab. Allow pop-ups for blitzbook.co.in, or open ' + (url || GST.PORTAL_LOGIN) + ' yourself.', 7000);
      return !!w;
    },
    // The guided filing panel for a return of a period
    guide(which, d, gstin) {
      const is3b = which === '3B', name = 'GSTR-' + which, fp = d.p.fp, st = GST.guideState(which, fp, gstin), rows = GST.reviewRows(which, d);
      const file = () => GST.downloaded[which + fp] || GST.fileName(which, d, gstin);
      const save = () => GST.saveGuide(which, fp, gstin, st);
      const tick = (k, label, body) => '<li class="gstep' + (st.steps[k] ? ' done' : '') + '" data-k="' + k + '"><label class="check"><input type="checkbox" data-step="' + k + '"' + (st.steps[k] ? ' checked' : '') + '> <b>' + label + '</b></label><div class="gbody">' + body + '</div></li>';
      const reviewTable = '<table class="list review"><thead><tr><th>What the portal shows</th><th>BlitzBook has</th><th>Matches</th></tr></thead><tbody>' +
        rows.map(r => '<tr><td style="text-align:left">' + esc(r.label) + '</td><td style="text-align:left">' + esc(r.value) + '</td><td><input type="checkbox" data-rev="' + r.key + '"' + (st.review[r.key] ? ' checked' : '') + ' aria-label="matches the portal"></td></tr>').join('') + '</tbody></table>';
      const allChecked = () => rows.every(r => st.review[r.key]);
      const body = '<div class="gstguide">' +
        (st.filed ? '<div class="hint" style="margin-bottom:10px"><span class="pill ok">Marked as filed on ' + esc(st.filed) + '</span></div>' : '') +
        (d.warn.length ? '<div class="card white" style="margin-bottom:10px"><div class="hd">Check before uploading</div><div class="bd"><ul style="margin:0 0 0 18px;padding:0;line-height:1.7">' + d.warn.map(w => '<li>' + esc(w) + '</li>').join('') + '</ul></div></div>' : '') +
        '<ol class="gsteps">' +
        tick('download', '1. Download the ' + name + ' JSON', '<div>File: <code id="gFileName">' + esc(file()) + '</code>' + (GST.downloaded[which + fp] ? ' <span class="pill ok">downloaded</span>' : '') + ' <button class="btn sm outline" id="gDl">Download' + (GST.downloaded[which + fp] ? ' again' : '') + '</button></div>') +
        tick('login', '2. Log in to the GST portal', '<div><button class="btn sm blue" id="gOpen">Open GST portal login</button> <span class="hint">opens in a new tab (allow pop-ups if nothing opens)</span></div><div class="hint">Type your portal username and password, type the captcha shown there, and Login. Nothing of this passes through BlitzBook.</div>') +
        tick('dash', '3. Open the return', '<div class="hint">Services &gt; Returns &gt; <b>Returns Dashboard</b> &gt; Financial Year <b>' + esc(GST.fyOf(fp)) + '</b>, ' + (d.p.q ? 'Quarter and Period' : 'Period') + ' <b>' + esc(d.p.label) + '</b> &gt; Search &gt; on the <b>' + name + '</b> tile choose <b>Prepare Offline</b>' + (is3b ? ' (or Prepare Online to key the figures in from the review table below)' : '') + '.</div>') +
        tick('upload', '4. Upload the file', '<div class="hint">Under <b>Upload</b> choose the file <code>' + esc(file()) + '</code> from your Downloads and press Upload. The status shows "In progress"; refresh after a minute until it says <b>Processed</b>. If it says "Processed with error", download the error report, fix the entry in BlitzBook, write the file again and upload again (the portal replaces the earlier data).</div>') +
        '<li class="gstep rev"><b>5. Check before filing</b><div class="gbody"><div class="hint" style="margin-bottom:6px">Back on the Returns Dashboard open ' + name + ' &gt; <b>Prepare Online</b> and compare each table\'s summary with the figures below. Tick each line that matches; the filing step opens when every line is ticked.</div><div class="tablewrap">' + reviewTable + '</div></div></li>' +
        '<li class="gstep final' + (allChecked() ? '' : ' locked') + '" id="gFinal"><b>6. Submit and file ' + name + '</b><div class="gbody"><div class="hint lockedhint">' + (allChecked() ? '' : 'Tick every line of step 5 first.') + '</div><div class="finalbody' + (allChecked() ? '' : ' hidden') + '"><div class="hint" style="line-height:1.7">' +
          (is3b ? 'Tables 3.1 and 3.2 come filled from the GSTR-1 (GSTR-1A, IFF) of the period. <b>Table 3.2 cannot be edited</b> since the November 2025 period: if it differs from the figure above, correct the outward supplies in GSTR-1A first. The interest of table 5.1 is worked out by the portal (from January 2026 it leaves out the cash that lay in the cash ledger since the due date) and can be raised, not lowered. Press <b>Save GSTR-3B</b>, then <b>Preview Draft GSTR-3B</b> (a PDF) and compare it with the review table once more. Pay any tax due under <b>Payment of Tax</b> (Create Challan if the cash ledger is short). Then <b>Proceed to File</b>, tick the declaration, choose the authorised signatory and <b>File GSTR-3B with DSC</b> or <b>with EVC</b> (the OTP goes to the signatory\'s registered mobile and email).'
            : 'GSTR-1 is taken only when the bank account of the registration is on the portal (rule 10A), and with supplies it is not filed while <b>table 13</b> (documents issued) is empty; table 12 takes the HSN code from its drop-down, B2B and B2C apart, and warns when its value differs from the tables of supplies. Press <b>Generate GSTR-1 Summary</b>, wait a minute and refresh, then <b>Preview</b> (a PDF) and compare it with the review table once more. Tick the declaration, press <b>Submit</b> (this freezes the return), then <b>File GSTR-1</b>, choose the authorised signatory and file <b>with DSC</b> or <b>with EVC</b> (the OTP goes to the signatory\'s registered mobile and email).') +
          ' The portal shows "Filing successful" with an ARN; keep it.</div><div class="hint red" style="margin-top:6px"><b>Filing is final.</b> A filed return cannot be revised' + (is3b ? '; a mistake is corrected in the next period\'s return.' : ': a mistake in GSTR-1 is corrected in <b>GSTR-1A</b> of the same period, before its GSTR-3B is filed, or in the GSTR-1 of a later period.') + ' No return can be filed after three years from its due date.</div>' +
          '<div class="btnrow" style="margin:10px 0 0"><button class="btn sm green" id="gFiled">Mark ' + name + ' for ' + esc(d.p.label) + ' as filed</button></div></div></div></li>' +
        '</ol></div>';
      const bg = UI.modal({ title: 'File ' + name + ' for ' + d.p.label, wide: true, focus: false, body, buttons: [{ label: 'Close', cls: 'outline' }] });
      const refreshFinal = () => { const ok = allChecked(); $('#gFinal', bg).classList.toggle('locked', !ok); $('#gFinal .finalbody', bg).classList.toggle('hidden', !ok); $('#gFinal .lockedhint', bg).textContent = ok ? '' : 'Tick every line of step 5 first.'; };
      $('#gDl', bg).onclick = () => { GST.download(which, d, gstin); st.steps.download = true; save(); $('[data-step=download]', bg).checked = true; $('[data-step=download]', bg).closest('.gstep').classList.add('done'); $('#gFileName', bg).textContent = file(); $$('code', bg).forEach(c => { if (c.id !== 'gFileName' && /\.json$/.test(c.textContent)) c.textContent = file(); }); };
      $('#gOpen', bg).onclick = () => { if (GST.openPortal(GST.PORTAL_LOGIN)) { st.steps.login = true; save(); $('[data-step=login]', bg).checked = true; $('[data-step=login]', bg).closest('.gstep').classList.add('done'); } };
      $$('input[data-step]', bg).forEach(c => c.addEventListener('change', () => { st.steps[c.dataset.step] = c.checked; save(); c.closest('.gstep').classList.toggle('done', c.checked); }));
      $$('input[data-rev]', bg).forEach(c => c.addEventListener('change', () => { st.review[c.dataset.rev] = c.checked; save(); refreshFinal(); }));
      $('#gFiled', bg).onclick = () => { st.filed = U.today(); save(); UI.toast(name + ' for ' + d.p.label + ' marked as filed', 3500, 'ok'); bg.remove(); if (App.current && App.current.route === 'gst') App.refresh(); };
      return bg;
    },
    collect, gstr1, gstr3b, badHsn, periodOf, keyOf, periods, defaultPeriod, UQC, B2CL_LIMIT
  };

  App.routes.gst = function (params) {
    const p = periodOf(params.period) || defaultPeriod(), co = Store.company(), yearly = Sub.isYearly(), cl = global.Annual ? Annual.client(params.cl) : null, clId = cl ? cl.id : undefined, gstin = cl ? cl.gstin : valid(co.gstin);
    // Whose return: the company that is open, or a client of the practice whose books are uploaded (annual.js)
    const who = !global.Annual ? '' : '<select id="gstWho" style="min-height:36px;width:auto;max-width:260px" title="Whose return: this company, or a client whose books you upload">' + [['', (co.name || 'This company') + ' (this company)']].concat(Annual.clients().map(c => [c.id, 'Client: ' + c.name + ' - ' + c.gstin]), [['+', '+ New client ...']]).map(o => '<option value="' + esc(o[0]) + '"' + (o[0] === (clId || '') ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>';
    const again = () => App.go('gst', { period: keyOf(p), cl: clId });
    const picker = UI.select('gstPeriod', periods().map(x => [keyOf(x), x.label]), keyOf(p), { attrs: ' style="min-height:36px;width:auto"' });
    const head = App.header('GST Returns', '<div class="btnrow" style="margin:0;flex-wrap:wrap;justify-content:flex-end">' + who + (cl ? '<button class="btn sm outline" id="gstCl" title="The name and GSTIN of the client; delete the client">Edit client</button>' : '') + picker + '<button class="btn sm outline" id="gUp" title="' + (cl ? 'The books of the client for this return period, as a sheet (.xlsx or .csv)' : 'Books kept elsewhere: work the return period out from a sheet (.xlsx or .csv) instead of the books of BlitzBook') + '">Upload books</button><button class="btn sm green" id="g1">GSTR-1 JSON</button><button class="btn sm blue" id="g3">GSTR-3B JSON</button><button class="btn sm outline" id="gFile">File on GST portal</button></div>');
    const wirePeriod = () => {
      $('#gstPeriod').onchange = e => App.go('gst', { period: e.target.value, cl: clId });
      if ($('#gstWho')) $('#gstWho').onchange = (e) => { const v = e.target.value; if (v !== '+') return App.go('gst', { period: keyOf(p), cl: v || undefined }); e.target.value = clId || ''; Annual.clientDialog(null, (c) => App.go('gst', { period: keyOf(p), cl: c ? c.id : undefined })); };
      if ($('#gstCl')) $('#gstCl').onclick = () => Annual.clientDialog(cl, (c) => App.go('gst', { period: keyOf(p), cl: c ? c.id : undefined }));
    };
    if (!yearly) {
      const root = App.view(head + '<div class="card white"><div class="bd gstlock"><div class="big">' + icon('lock') + '</div><div><h3>Yearly subscription required</h3><p class="muted">GSTR-1 and GSTR-3B JSON files for the GST portal come with the yearly plan and longer. ' + esc(Sub.statusText()) + '.</p><button class="btn blue" id="gBuy">Buy yearly plan</button></div></div></div>');
      App.wireBack(root); wirePeriod();
      $('#gBuy').onclick = () => Subscription.plans(); $('#g1').onclick = $('#g3').onclick = $('#gFile').onclick = $('#gUp').onclick = () => GST.locked();
      GST.locked();
      return;
    }
    if (!cl && (co.gstType !== 'Regular' || !gstin)) {
      const root = App.view(head + '<div class="card white"><div class="bd"><p>GSTR-1 and GSTR-3B are the returns of a <b>regular</b> GST registration. ' + (co.gstType === 'Composition' ? 'This company is a composition dealer, which files CMP-08 and GSTR-4 instead.' : !gstin ? 'Enter a valid GSTIN under Company Profile first.' : 'This company is not registered under GST.') + '</p>' + (who ? '<p class="muted" id="gstForClient" style="margin-bottom:0">Filing for a client? Choose the client above, or <b>+ New client</b>, and upload its books: nothing of this company is needed for that.</p>' : '') + '</div></div>');
      App.wireBack(root); wirePeriod(); $('#g1').onclick = $('#g3').onclick = $('#gFile').onclick = $('#gUp').onclick = () => UI.toast('Only a regular GST registration files these returns');
      return;
    }
    const d = GST.books(p, cl), zr = d.zr || zero(), itcImp = r2(['itcImpg', 'itcImps'].reduce((t, x) => t + (d[x] ? d[x].iamt + d[x].camt + d[x].samt : 0), 0)), k = (key, v, cls) => '<div class="' + (cls || '') + '">' + key + '</div><div class="v ' + (cls || '') + '">' + v + '</div>';
    const outTax = r2(d.net.iamt + d.net.camt + d.net.samt), rcmTax = r2(d.inRcm.iamt + d.inRcm.camt + d.inRcm.samt), itcTax = r2(d.itc.iamt + d.itc.camt + d.itc.samt + d.itcRcm.iamt + d.itcRcm.camt + d.itcRcm.samt + itcImp);
    const payable = r2(outTax + zr.iamt + rcmTax - itcTax), n = (c, one) => c + ' ' + one + (c === 1 ? '' : 's');
    const filed1 = GST.guideState('1', d.p.fp, gstin).filed, filed3 = GST.guideState('3B', d.p.fp, gstin).filed;
    const root = App.view(head +
      '<div class="hint" style="margin-bottom:12px">' + (d.src ? 'Worked out from the <b>uploaded books</b>' : cl ? 'The books to be uploaded' : 'Fetched from the books') + ' for <b>' + esc(d.p.label) + '</b> (return period ' + esc(d.p.fp) + ', ' + (cl ? 'client <b>' + esc(cl.name) + '</b>, ' : '') + 'GSTIN ' + esc(gstin) + '): ' + n(d.invs.length, 'invoice') + ', ' + n(d.cns.length, 'credit note') + (d.sdns && d.sdns.length ? ', ' + n(d.sdns.length, 'debit note') + ' issued' : '') + ', ' + n(d.purchases.length, 'purchase') + ', ' + n(d.expenses.length, 'expense') + '. <b>File on GST portal</b> writes the JSON, opens the portal and walks through the upload, the checks and the filing step by step (the portal login stays yours: BlitzBook has no way to log in or file for you).' +
      (filed1 ? ' <span class="pill ok">GSTR-1 filed ' + esc(filed1) + '</span>' : '') + (filed3 ? ' <span class="pill ok">GSTR-3B filed ' + esc(filed3) + '</span>' : '') + '</div>' +
      (d.src ? '<div class="card white" id="gSrc"><div class="bd"><div class="hint" style="margin:0"><b>Uploaded books in use.</b> ' + esc(d.src.name || 'a sheet') + ' (' + n(d.src.lines.length, 'line') + ', uploaded on ' + esc(d.src.at || '') + '). ' + (cl ? 'Both returns of ' + esc(cl.name) + ' are worked out from it.' : 'The books of BlitzBook are not read for this return period, in either return.') + ' <button class="link" id="gOwn">' + (cl ? 'Remove the uploaded books' : 'Go back to the books of BlitzBook') + '</button></div></div></div>'
        : cl ? '<div class="card white" id="gNoBooks"><div class="bd"><p style="margin-top:0"><b>No books yet for ' + esc(cl.name) + ', ' + esc(d.p.label) + '.</b> Upload the books of the return period as one sheet (sales, credit and debit notes, purchases, expenses) and GSTR-1 and GSTR-3B are worked out from them. Nothing of ' + esc(co.name || 'the company that is open') + ' is read for a client.</p><button class="btn green" id="gUp2">Upload books</button></div></div>' : '') +
      '<div class="grid2"><div class="card white"><div class="hd">GSTR-1 - Outward supplies</div><div class="bd"><div class="kv">' +
      k('B2B invoices (registered buyers, table 4)', d.count.b2b) + k('B2CL invoices (inter-state above ' + money(B2CL_LIMIT) + ', table 5)', d.count.b2cl) + k('B2CS sales (summed by state and rate, table 7)', d.count.b2cs) + k('Credit notes (tables 9B / 7)', d.count.cn) + (d.count.exp ? k('Export invoices (table 6A)', d.count.exp) : '') +
      k('Nil-rated supplies (table 8)', money(d.nilTotal)) + k('HSN lines (table 12)', d.hsn.b2b.length + d.hsn.b2c.length) + k('Taxable value (before credit notes)', money(d.out.txval)) + (d.rcm.txval ? k('Of which under reverse charge (tax paid by buyers)', money(d.rcm.txval)) : '') +
      k('IGST', money(d.out.iamt)) + k('CGST', money(d.out.camt)) + k('SGST', money(d.out.samt)) + '</div></div></div>' +
      '<div class="card white"><div class="hd">GSTR-3B - Summary</div><div class="bd"><div class="kv">' +
      k('3.1(a) Outward taxable supplies, net of credit notes', money(d.net.txval)) + k('      Tax on them', money(outTax)) + (zr.txval ? k('3.1(b) Zero-rated supplies (exports and SEZ)', money(zr.txval)) + k('      Tax on them', money(zr.iamt)) : '') + k('3.1(c) Nil-rated / exempt' + (d.rcm.txval > 0 ? ', and sales under reverse charge' : ''), money(other3(d))) + (d.ngTotal ? k('3.1(e) Non-GST outward supplies', money(d.ngTotal)) : '') + k('3.1(d) Inward supplies under reverse charge', money(d.inRcm.txval)) + k('      Tax payable on them', money(rcmTax)) +
      k('3.2 Inter-state supplies to unregistered persons', d.unreg.length + ' state' + (d.unreg.length === 1 ? '' : 's')) + (itcImp ? k('4(A)(1) and (2) ITC on imports of goods and services', money(itcImp)) : '') + k('4(A)(3) ITC on reverse charge', money(d.itcRcm.iamt + d.itcRcm.camt + d.itcRcm.samt)) + k('4(A)(5) All other ITC (purchases and expenses, less debit notes)', money(d.itc.iamt + d.itc.camt + d.itc.samt)) +
      k(payable >= 0 ? 'Net tax payable in cash (before credit carried forward)' : 'Input credit exceeds the tax', money(Math.abs(payable)), 'tot') + '</div></div></div></div>' +
      (d.warn.length ? '<div class="card white"><div class="hd">Check before filing</div><div class="bd"><ul style="margin:0 0 0 18px;padding:0;line-height:1.7">' + d.warn.map(w => '<li>' + esc(w) + '</li>').join('') + '</ul></div></div>' : '') +
      '<div class="tablewrap">' + (d.rows.length ? '<table class="list cards"><thead><tr><th>Document</th><th>Date</th><th>Party</th><th>GSTIN</th><th>POS</th><th>GSTR-1 table</th><th class="num">Taxable</th><th class="num">Tax</th><th class="num">Value</th></tr></thead><tbody>' +
        d.rows.map(r => '<tr><td data-l="Document"><b>' + (d.up ? esc(r.no) : U.noLink(r.no)) + '</b><div class="small muted">' + r.kind + '</div></td><td data-l="Date">' + esc(r.date) + '</td><td data-l="Party">' + esc(U.titleCase(r.party)) + '</td><td data-l="GSTIN">' + (r.gstin ? esc(r.gstin) : '<span class="muted">unregistered</span>') + '</td><td data-l="POS">' + esc(r.pos) + '</td><td data-l="Table"><span class="pill">' + esc(r.table) + '</span></td><td class="num" data-l="Taxable">' + money(r.txval) + '</td><td class="num" data-l="Tax">' + money(r.tax) + '</td><td class="num" data-l="Value">' + money(r.val) + '</td></tr>').join('') +
        '</tbody></table>' : '<div class="empty">No invoices or credit notes dated in ' + esc(d.p.label) + '.</div>') + '</div>');
    App.wireBack(root); wirePeriod();
    $('#gUp').onclick = () => GST.uploadDialog(p, again, cl); if ($('#gUp2')) $('#gUp2').onclick = $('#gUp').onclick;
    if ($('#gOwn')) $('#gOwn').onclick = () => UI.confirm(cl ? 'Uploaded books' : 'Books of BlitzBook', 'Remove the books uploaded for ' + d.p.label + ' (' + (d.src.name || 'a sheet') + ')' + (cl ? ' of ' + cl.name + '?' : ' and work the return period out from the books of BlitzBook again?'), () => { if (GST.setUploaded(p, null, cl) === false) return; again(); }, 'Remove them');
    $('#g1').onclick = () => GST.download('1', d, gstin);
    $('#g3').onclick = () => GST.download('3B', d, gstin);
    // File on GST portal: GSTR-1 (the outward supplies, filed first) or GSTR-3B; the file is written if it is not yet, the portal opens
    $('#gFile').onclick = () => UI.menu('File on GST portal', ['GSTR-1 for ' + d.p.label + (filed1 ? '  (filed ' + filed1 + ')' : ''), 'GSTR-3B for ' + d.p.label + (filed3 ? '  (filed ' + filed3 + ')' : '')], (i) => {
      const which = i === 0 ? '1' : '3B';
      if (!GST.downloaded[which + d.p.fp]) GST.download(which, d, gstin);
      GST.openPortal(GST.PORTAL_LOGIN);
      const st = GST.guideState(which, d.p.fp, gstin); st.steps.download = true; GST.saveGuide(which, d.p.fp, gstin, st);
      GST.guide(which, d, gstin);
    });
  };

  GST.collectLines = collectLines;
  // For the Training screens (training.js): the return of a month as the portal's JSON, from the books
  GST.json = { gstr1, gstr3b }; GST.period = monthPeriod;
  global.GST = GST;
})(window);
