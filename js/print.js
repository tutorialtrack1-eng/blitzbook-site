/* BlitzBook web portal - printable documents. Two invoice layouts, matching the Android app's PDF output:
   0 = Standard (BlitzBook layout), 1 = Classic boxed (Tally style). Also delivery challan, envelopes, purchase
   records / quotations and credit / debit notes.
   Documents are rendered as HTML in a hidden iframe and sent to the browser's print dialog (Save as PDF). */
(function (global) {
  'use strict';
  const { esc, nl2br, inr: money, indianNumber, fmtQty, pct, formatState, stateNameCode, titleCase, num, rupeesPaiseWords } = U;
  // An invoice in a currency (inv.fx): its total in that currency and the rate, under the amount in words
  function fxLine(inv, cls) { const f = global.Currency ? Currency.of(inv) : null, t = inv.totals || {}; if (!f || inv.kind === 'challan') return ''; const total = num(t.rounded) || num(t.grand); return '<div class="' + cls + '">Invoice currency: <b>' + esc(f.code) + '</b> &nbsp;|&nbsp; Total: <b>' + esc(U.fxMoney(total / f.rate, f.code)) + '</b> &nbsp;|&nbsp; Exchange rate: 1 ' + esc(f.code) + ' = ' + esc(U.inr(f.rate)) + '</div>'; }

  // w / h in mm: the sheet an invoice is laid out on page by page (see paged())
  const PAPERS = {
    A4: { label: 'A4  (210 x 297 mm)', css: 'A4 portrait', scale: 1, w: 210, h: 297 },
    A5: { label: 'A5  (148 x 210 mm)', css: 'A5 portrait', scale: 0.72, w: 148, h: 210 },
    Letter: { label: 'Letter  (8.5 x 11 in)', css: 'letter portrait', scale: 1, w: 215.9, h: 279.4 },
    Legal: { label: 'Legal  (8.5 x 14 in)', css: 'legal portrait', scale: 1, w: 215.9, h: 355.6 },
    // Thermal rolls (POS / restaurant receipt printers): one continuous strip, the Thermal receipt layout only
    T80: { label: 'Thermal roll 80 mm', css: '80mm 297mm', scale: 1, w: 80, h: 297, roll: true },
    T58: { label: 'Thermal roll 58 mm', css: '58mm 297mm', scale: 1, w: 58, h: 297, roll: true },
    // Envelopes print the addresses only
    EnvDL: { label: 'Envelope DL  (220 x 110 mm)', css: '220mm 110mm', envelope: true },
    EnvC5: { label: 'Envelope C5  (229 x 162 mm)', css: '229mm 162mm', envelope: true },
    Env10: { label: 'Envelope #10  (9.5 x 4.125 in)', css: '9.5in 4.125in', envelope: true }
  };
  const SHEETS = ['A4', 'A5', 'Letter', 'Legal'];
  const ROLLS = ['T80', 'T58'];
  const LAYOUTS = ['Standard  (BlitzBook layout)', 'Classic boxed  (Tally style)', 'Thermal receipt  (restaurant / POS roll)'];

  function docTitle(inv, company) {
    if (inv.kind === 'challan') return 'DELIVERY CHALLAN';
    if (inv.kind === 'quotation') return 'QUOTATION';
    if (company.gstType === 'Composition') return 'BILL OF SUPPLY';
    if (!chargesGst(company, inv)) return 'INVOICE';
    // "Tax invoice" is the document of a VAT or GST law (India, the UAE, Australia). Sales tax in the United States has
    // no such document: a seller's bill there is an invoice
    return U.region().code === 'US' ? 'INVOICE' : 'TAX INVOICE';
  }
  // (an invoice carries GST or not as it was made: Biz.invGst, invoice.js; anything else follows the company)
  function chargesGst(company, inv) { return inv && inv.id ? Biz.invGst(inv) : inv && typeof inv.gstOn === 'boolean' ? inv.gstOn : company.gstType === 'Regular' && Biz.gstRegistered(company); }
  // A goods transport agency: its invoices carry consignment details instead of dispatch details
  function isTransporter(company) { return String(company.activity || '').toLowerCase().includes('transport'); }
  function subText(it) {
    const p = [];
    if (it.subSerial) p.push('S/N: ' + it.subSerial);
    // The chassis numbers sold on the line (production.js): a few are printed here, more go on the annexure
    if (Array.isArray(it.serials) && it.serials.length) p.push(it.serials.length <= 3 ? 'Chassis No: ' + it.serials.join(', ') : 'Chassis Nos: ' + it.serials.length + ', as per the annexure');
    if (it.subDesc) p.push(it.subDesc);
    if (it.subInfo) p.push('Info: ' + it.subInfo);
    return p.join(' ');
  }
  // A manpower and staffing invoice (inv.staff, see invoice.js) prints a line a designation (staffGroups, below); the
  // people, with their overtime and advances, are on the wage sheet or the workings that go with it
  function staffOf(inv) { return inv.kind === 'invoice' && inv.staff ? inv.staff : null; }
  function staffSub(it) {
    const s = it.staff || {}, p = [];
    if (num(s.ot) > 0) p.push('OT ' + fmtQty(s.ot) + ' hrs @ ' + indianNumber(s.otRate));
    if (num(s.advance) > 0) p.push('Advance ' + indianNumber(s.advance));
    return p.length ? '<div class="sub">' + esc(p.join('  ·  ')) + '</div>' : '';
  }
  function staffPeriod(h) { return h.from && h.to ? h.from + ' to ' + h.to : h.from || h.to || ''; }
  /* What a manpower invoice prints: not the people (they are on the annexure sent with it: the wage sheet or the
     workings, designation by designation). With Particulars typed on the staff sheet (Professional Charges ...) it is
     one line in those words for everybody; without, a line for each designation, with the billing rate when everybody of it is billed at one rate, the number of
     people (Quantity), the days or hours they put in together (Duty Performed) and the amount; then the employer's
     PF and ESI when they are billed apart, and the management fee with its percentage. */
  function staffGroups(inv) {
    const out = [], by = new Map(), h = inv.staff || {}, part = String(h.particulars || '').trim();
    inv.items.forEach(it => {
      if (it.staff && !it.auto) {
        const name = part || titleCase(String(it.staff.designation || '').trim()) || 'Staff Deployed', key = name.toLowerCase() + '|' + it.hsn + '|' + it.gst;
        let g = by.get(key);
        if (!g) { g = { desc: name, hsn: it.hsn, gst: it.gst, n: 0, duty: 0, units: new Set(), rates: new Set(), amount: 0, salary: false }; by.set(key, g); out.push(g); }
        g.n++; g.duty += num(it.qty); g.units.add(it.uqc); g.rates.add(U.round2(num(it.rate))); g.amount += num(it.taxable);
        if (h.basis === 'salary' || num(it.staff.gross) > 0) g.salary = true;
      } else out.push({ desc: it.auto === 'charge' ? 'Management Fee' : it.desc, hsn: it.auto === 'pf' || it.auto === 'esi' ? '' : it.hsn, gst: it.auto === 'pf' || it.auto === 'esi' ? '' : it.gst, auto: it.auto || 'x', amount: num(it.taxable), pct: it.auto === 'charge' ? num(h.chargePct) : it.auto === 'pf' ? num(h.pfPct) : it.auto === 'esi' ? num(h.esiPct) : 0 });
    });
    out.forEach((g, i) => {
      g.sl = i + 1;
      if (g.auto) { g.rate = ''; g.qty = ''; g.dutyText = g.pct ? fmtQty(g.pct) + '%' : ''; return; }
      const unit = g.units.size === 1 ? [...g.units][0] : '';
      g.rate = !g.salary && g.rates.size === 1 && [...g.rates][0] > 0 ? indianNumber([...g.rates][0]) : '';
      g.qty = String(g.n);
      g.dutyText = unit ? fmtQty(g.duty) + (unit === 'DAY' ? '' : ' ' + U.staffUnit(unit)) : '';
      g.amount = U.round2(g.amount);
    });
    return out;
  }
  // The footer of every document links to the portal; the browser's PDF keeps the link
  const SITE = 'https://blitzbook.co.in';
  const POWERED = '<div class="pw"><a href="' + SITE + '">Powered by BlitzBook</a></div>';
  // The company's own logo (Company Profile) at the head of its documents; a fixed height, so pages measure the same before it has loaded
  // (a student's papers carry the logo of the training company: App.logo)
  const logoOf = (company) => global.App && App.student && App.student() ? App.logo() : (company && company.logo) || '';
  function logoImg(company, cls) { const l = company ? logoOf(company) : ''; return l ? '<img class="' + (cls || 'clogo') + '" src="' + esc(l) + '" alt="">' : ''; }
  // An item is printed as it was typed ("Air Fryer 4.5L", "LED TV 750W"); only a word typed all in small letters gets its capital
  const itemName = (s) => String(s || '').trim().replace(/(^|[\s\-/(])([a-z])(?=[a-z]*(?:$|[\s\-/),.:;]))/g, (m, a, b) => a + b.toUpperCase());
  // What an invoice supplies, for the words on it: every line a service (a SAC code, 99...), every line goods, or both
  function supplyKind(inv, company) {
    if (staffOf(inv) || isTransporter(company)) return 'services';
    const l = (inv.items || []).filter(i => String(i.desc || '').trim() || String(i.hsn || '').trim()), sac = l.filter(i => /^99/.test(String(i.hsn || '').trim())).length;
    return l.length && sac === l.length ? 'services' : sac ? 'goods / services' : 'goods';
  }
  // The bank rows that hold something; none when no account, IFSC or bank is kept (the holder alone is not bank details)
  const bankRows = (bk, rows) => (bk.accountNo || bk.ifsc || bk.bankName ? rows.filter(r => String(r[1] || '').trim()) : []);
  // Who took the goods of a delivery challan: in the place of the bank details, which a challan has no use for
  const RECEIVED = [['Received by', ''], ['Date', ''], ['Signature & seal', '']];
  function partyLines(p) { return String(p.name || '').split('\n').concat(String(p.address || '').split('\n')).map(s => s.trim()).filter(Boolean); }
  // The terms & conditions block of an invoice that asked for them (one numbered line per term)
  // What an invoice under reverse charge says: India names the section of its Act; elsewhere the law asks for a plain statement
  function rcmNote() { return U.isIndia() ? 'Tax payable under reverse charge by the recipient (Sec 9(3)/9(4) CGST Act). GST shown above is not included in the total.' : 'Reverse charge applies: the recipient accounts for the GST on this supply. GST shown above is not included in the total.'; }
  // Outside India the Reverse Charge line is printed only on an invoice that is under it
  const rcmShown = (inv) => U.isIndia() || !!inv.rcm;
  function termsBlock(inv, cls) {
    if (inv.kind !== 'invoice' || !inv.termsOn || !String(inv.terms || '').trim()) return '';
    const lines = String(inv.terms).split('\n').map(s => s.trim()).filter(Boolean);
    return '<div class="' + cls + '"><div class="th">Terms &amp; Conditions</div><ol>' + lines.map(l => '<li>' + esc(l.replace(/^\d+[.)]\s*/, '')) + '</li>').join('') + '</ol></div>';
  }
  function dueDate(inv) { return inv.kind === 'invoice' && inv.dueDate ? inv.dueDate : ''; }

  // HSN-wise groups: key hsn|rate -> {hsn, rate, taxable}
  function hsnGroups(inv) {
    const g = new Map();
    inv.items.forEach(it => {
      const a = num(it.taxable); if (a <= 0) return;
      const k = (it.hsn || '') + '|' + it.gst;
      if (!g.has(k)) g.set(k, { hsn: it.hsn || '', rate: num(it.gst), taxable: 0 });
      g.get(k).taxable += a;
    });
    return Array.from(g.values());
  }
  function rateGroups(inv) {
    const g = new Map();
    inv.items.forEach(it => { const a = num(it.taxable); if (a <= 0) return; g.set(it.gst, (g.get(it.gst) || 0) + a); });
    return Array.from(g.entries()).sort((a, b) => num(a[0]) - num(b[0]));
  }

  // The company's own fields ticked "Print" (Settings > Custom Fields): [label, value] of an invoice or a purchase
  function ownFields(entity, rec) { return global.CustomFields && (entity !== 'invoice' || rec.kind === 'invoice') ? CustomFields.printPairs(entity, rec) : []; }

  /* The fields of an invoice that a company can leave out of the print (Settings > Print Layout; ps.hide, a list of
     these keys): [key, name, group]. Both sheet layouts follow them, except that Classic keeps its Sl, Quantity and
     Rate columns (its total rows are built on them); the thermal receipt is not changed. The Reverse Charge line is
     printed whatever is chosen on an invoice that is under reverse charge, and Ship To when it is another party. */
  const FIELDS = [['logo', 'Logo', 'Seller'], ['sAddr', 'Address', 'Seller'], ['sContact', 'Phone and email', 'Seller'],
    ['pay', 'Payment mode', 'Invoice details'], ['due', 'Due date', 'Invoice details'], ['rcmNo', 'Reverse Charge: No', 'Invoice details'],
    ['ship', 'Ship To, when it is the buyer itself', 'Buyer and consignee'], ['pPhone', 'Phone', 'Buyer and consignee'], ['pEmail', 'Email', 'Buyer and consignee'],
    ['oDest', 'Destination', 'Other details'], ['oVeh', 'Vehicle number and type', 'Other details'], ['oTrn', 'Transporter', 'Other details'], ['oLr', 'LR number and date', 'Other details'], ['oFrom', 'Origin (From)', 'Other details'],
    ['oChallan', 'Delivery note / challan', 'Other details'], ['oOrder', 'Order number and date', 'Other details'], ['oRef', 'Reference / e-way bill', 'Other details'], ['oInfo', 'Other info', 'Other details'],
    ['sl', 'Serial number', 'Item table'], ['hsn', 'HSN / SAC', 'Item table'], ['gstRate', 'GST rate', 'Item table'], ['qty', 'Quantity', 'Item table'], ['rate', 'Rate', 'Item table'], ['sub', 'Second line under the item', 'Item table']];
  const hidden = (ps) => new Set(ps && Array.isArray(ps.hide) ? ps.hide.filter(k => FIELDS.some(x => x[0] === k)) : []);
  // The field a line of the Other Details box belongs to, by its label (Standard) and by its caption (Classic)
  const OKEY = { 'Dest:': 'oDest', 'To:': 'oDest', 'Veh No:': 'oVeh', 'Vehicle:': 'oVeh', 'Trnsp:': 'oTrn', 'LR No:': 'oLr', 'LR Dt:': 'oLr', 'From:': 'oFrom', 'Challan:': 'oChallan', 'Ord No:': 'oOrder', 'Ord Dt:': 'oOrder', 'Ref:': 'oRef', 'E-way/Ref:': 'oRef', 'Info:': 'oInfo',
    'Delivery Note': 'oChallan', 'Reference No. & Date': 'oRef', 'E-way Bill / Reference No.': 'oRef', 'Other References': 'oInfo', "Buyer's Order No.": 'oOrder', 'Dispatched through': 'oTrn', 'Destination': 'oDest', 'To': 'oDest', 'From': 'oFrom', 'Motor Vehicle No.': 'oVeh', 'Vehicle Type': 'oVeh', 'LR / Consignment Note No.': 'oLr', 'LR Date': 'oLr' };

  // ------------------------------------------------------------ Standard layout
  function standard(inv, company, ps) {
    const H = hidden(ps);
    const noGst = !chargesGst(company, inv), intra = inv.totals.intra, t = inv.totals;
    const title = docTitle(inv, company);
    const gstLine = company.gstType === 'Composition' ? 'GSTIN: ' + esc(company.gstin) + '  (Composition Dealer)'
      : noGst ? 'GSTIN: Not Registered under GST' : 'GSTIN: ' + esc(company.gstin);
    const o = inv.other, gta = isTransporter(company), staff = staffOf(inv), adv = U.staffAdvance(inv);
    const other = (staff ? [['Period:', staffPeriod(staff)], ['Site:', titleCase(staff.site)], ['Ref:', o.reference], ['Ord No:', o.orderNo], ['Ord Dt:', o.orderDate], ['Info:', titleCase(o.info)]] : gta ? [
      ['LR No:', o.lrNo], ['LR Dt:', o.lrDate], ['From:', titleCase(o.origin)], ['To:', titleCase(o.destination)], ['Veh No:', (o.vehicleNo || '').toUpperCase()], ['Vehicle:', titleCase(o.vehicleType)], ['Goods:', o.goods],
      ['E-way/Ref:', o.reference], ['Challan:', o.deliveryNote], ['Ord No:', o.orderNo], ['Ord Dt:', o.orderDate], ['Info:', titleCase(o.info)]
    ] : [
      ['Table:', o.table], ['Steward:', titleCase(o.steward)], ['Dest:', titleCase(o.destination)], ['Veh No:', (o.vehicleNo || '').toUpperCase()], ['Trnsp:', titleCase(o.transporter)], ['LR No:', o.lrNo], ['From:', titleCase(o.origin)],
      ['Challan:', o.deliveryNote], ['Ord No:', o.orderNo], ['Ord Dt:', o.orderDate], ['Ref:', o.reference], ['Info:', titleCase(o.info)]
    ]).filter(x => !H.has(OKEY[x[0]])).concat(ownFields('invoice', inv).map(p => [p[0] + ':', p[1]])).filter(x => x[1]);
    const party = (p) => {
      const l = partyLines(p);
      return '<div class="pname">' + esc((l[0] || '').toUpperCase()) + '</div>' + l.slice(1).map(s => '<div>' + esc(s.toUpperCase()) + '</div>').join('') +
        '<div>State: ' + esc(formatState(p.state)) + '</div>' + (p.gstin ? '<div><b>GSTIN: ' + esc(p.gstin.toUpperCase()) + '</b></div>' : '') +
        (p.email && !H.has('pEmail') ? '<div>Email: ' + esc(p.email.toLowerCase()) + '</div>' : '') + (p.phone && !H.has('pPhone') ? '<div>Ph: ' + esc(p.phone) + '</div>' : '');
    };
    // The columns of the item table, each with its field: one left out of the print is left out of every row
    const on = (k) => !H.has(k), tax = !noGst && on('gstRate'), sub = (t) => t && on('sub') ? '<div class="sub">' + esc(t) + '</div>' : '';
    const cols = staff ? [].concat(on('sl') ? ['Sl'] : [], ['DETAILS'], on('hsn') ? ['HSN/SAC'] : [], tax ? ['GST RATE'] : [], ['BILLING RATE', 'QUANTITY', 'DUTY PERFORMED', 'Amount'])
      : [].concat(on('sl') ? ['Sl'] : [], ['PARTICULARS'], on('hsn') ? ['HSN/SAC'] : [], tax ? ['GST RATE'] : [], on('qty') ? ['Qty'] : [], on('rate') ? ['Rate'] : [], ['Amount']);
    const rows = staff ? staffGroups(inv).map(g => '<tr>' + (on('sl') ? '<td class="c">' + g.sl + '</td>' : '') + '<td>' + esc(g.desc) + sub(g.sub) + '</td>' + (on('hsn') ? '<td class="c">' + esc(g.hsn) + '</td>' : '') + (tax ? '<td class="c">' + (g.gst === '' ? '' : esc(g.gst) + '%') + '</td>' : '') +
      '<td class="r">' + g.rate + '</td><td class="c">' + g.qty + '</td><td class="c">' + esc(g.dutyText) + '</td><td class="r">' + indianNumber(g.amount) + '</td></tr>').join('') : inv.items.map(it => '<tr>' + (on('sl') ? '<td class="c">' + it.sl + '</td>' : '') + '<td>' + esc(itemName(it.desc)) + sub(subText(it)) + '</td>' +
      (on('hsn') ? '<td class="c">' + esc(it.hsn) + '</td>' : '') + (tax ? '<td class="c">' + esc(it.gst) + '%</td>' : '') +
      (on('qty') ? '<td class="c">' + esc(fmtQty(it.qty)) + ' ' + esc(it.uqc) + '</td>' : '') + (on('rate') ? '<td class="r">' + indianNumber(it.rate) + '</td>' : '') + '<td class="r">' + indianNumber(it.taxable) + '</td></tr>').join('');

    let breakdown = '';
    if (!noGst && inv.kind !== 'challan') {
      const hdr = intra ? ['GST Rate', 'TAXABLE', 'CGST%', 'CGST AMT', 'SGST%', 'SGST AMT', 'Total Tax Amount'] : ['GST Rate', 'TAXABLE', 'IGST%', 'IGST AMT', 'Total Tax Amount'];
      breakdown = '<div class="sect sec-gst">GST Breakdown:</div><table class="grid small sec-gst"><thead><tr>' + hdr.map(h => '<th>' + h + '</th>').join('') + '</tr></thead><tbody>' +
        rateGroups(inv).map(([rt, tx]) => {
          const r = num(rt);
          if (intra) { const h = tx * (r / 2) / 100; return '<tr><td class="c">' + rt + '%</td><td class="c">' + indianNumber(tx) + '</td><td class="c">' + (r / 2).toFixed(1) + '%</td><td class="c">' + indianNumber(h) + '</td><td class="c">' + (r / 2).toFixed(1) + '%</td><td class="c">' + indianNumber(h) + '</td><td class="c">' + indianNumber(h * 2) + '</td></tr>'; }
          const f = tx * r / 100; return '<tr><td class="c">' + rt + '%</td><td class="c">' + indianNumber(tx) + '</td><td class="c">' + r.toFixed(1) + '%</td><td class="c">' + indianNumber(f) + '</td><td class="c">' + indianNumber(f) + '</td></tr>';
        }).join('') + '</tbody></table>';
    } else if (noGst && inv.kind !== 'challan') {
      breakdown = '<div class="sect">Declaration: ' + (company.gstType === 'Composition' ? 'Composition taxable person, not eligible to collect tax on supplies.' : 'Supplier not registered under GST. No GST charged on this invoice.') + '</div>';
    }
    const bk = U.bankFor(company, inv), bank = inv.kind === 'challan' ? RECEIVED : bankRows(bk, [['Account Number', bk.accountNo], ['Account Holder Name', (bk.holder || company.name).toUpperCase()], ['IFSC Code', (bk.ifsc || '').toUpperCase()], ['Bank Name', bk.bankName], ['Branch Name', bk.branch]]);
    const payable = num(t.rounded) || num(t.grand);
    const sameParty = !String(inv.consignee.name || '').trim() || String(inv.consignee.name).trim().toLowerCase() === String(inv.buyer.name || '').trim().toLowerCase();
    const shipCol = (gta || inv.kind === 'challan' || !sameParty || supplyKind(inv, company) !== 'services') && !(sameParty && H.has('ship'));
    const totals = inv.kind === 'challan' ? '' :
      '<div class="totals"><div><span>' + (noGst ? 'Total Value:' : 'Taxable Value:') + '</span><b>' + money(t.taxable) + '</b></div>' +
      (noGst ? '' : intra ? '<div><span>CGST Amount:</span><span>' + money(t.cgst) + '</span></div><div><span>SGST Amount:</span><span>' + money(t.sgst) + '</span></div>' : '<div><span>IGST Amount:</span><span>' + money(t.igst) + '</span></div>') +
      // The total as it adds up, what rounding took or gave, and the amount to pay; one line when nothing was rounded
      (Math.abs(payable - num(t.grand)) >= 0.005 ? '<div class="line"><span>Total:</span><span>' + money(t.grand) + '</span></div><div><span>Round Off:</span><span>' + (payable > num(t.grand) ? '+' : '') + indianNumber(U.round2(payable - num(t.grand))) + '</span></div>' : '') +
      '<div class="line"><span>Grand Total:</span><b>' + money(payable) + '</b></div>' +
      (adv > 0 ? '<div><span>Less: Advances:</span><span>' + money(adv) + '</span></div><div class="line"><span>Net Payable:</span><b>' + money(U.round2(num(t.rounded) - adv)) + '</b></div>' : '') + '</div>';

    // The sections of the document, each under its name (SECTIONS)
    const challan = inv.kind === 'challan';
    const notes = challan ? '' : (inv.rcm ? '<div class="note">' + rcmNote() + '</div>' : '') + (inv.kind === 'quotation' ? '<div class="note">This quotation is valid for 30 days from the date above unless stated otherwise.</div>' : '');
    const S = {
      title: '<div class="title">' + title + '</div>',
      head: '<div class="head"><div class="seller">' + (H.has('logo') ? '' : logoImg(company)) + '<div class="sname">' + esc(company.name) + '</div>' + (H.has('sAddr') ? '' : '<div class="addr">' + nl2br(company.address) + '</div>') +
        '<div><b>' + gstLine + '</b></div>' + ((company.phone || company.email) && !H.has('sContact') ? '<div><b>' + [company.phone ? 'Phone: ' + esc(company.phone) : '', company.email ? 'Email: ' + esc(company.email) : ''].filter(Boolean).join(' | ') + '</b></div>' : '') + '</div>' +
        '<div class="meta"><div><b>' + noLabel(inv) + ':</b><b>' + esc(inv.no) + '</b></div><div><b>Date:</b><b>' + esc(inv.date) + '</b></div>' +
        (inv.kind === 'invoice' ? (H.has('pay') ? '' : '<div><b>Payment:</b><span>' + esc(inv.payment) + '</span></div>') + (dueDate(inv) && !H.has('due') ? '<div><b>Due Date:</b><b>' + esc(dueDate(inv)) + '</b></div>' : '') + (noGst || !rcmShown(inv) || (H.has('rcmNo') && !inv.rcm) ? '' : '<div><b>Reverse Charge:</b><span>' + (inv.rcm ? 'Yes' : 'No') + '</span></div>') : '') + '</div></div>',
      parties: '<table class="grid parties"><tr><th>' + (gta ? 'CONSIGNOR (BILL TO)' : 'BILL TO') + '</th>' + (shipCol ? '<th>' + (gta ? 'CONSIGNEE' : 'SHIP TO') + '</th>' : '') + '<th>' + (gta ? 'CONSIGNMENT DETAILS' : 'OTHER DETAILS') + '</th></tr><tr><td>' + party(inv.buyer) + '</td>' + (shipCol ? '<td>' + party(inv.consignee.name ? inv.consignee : inv.buyer) + '</td>' : '') + '<td>' +
        other.map(o => '<div><b>' + o[0] + '</b> ' + esc(o[1]) + '</div>').join('') + '</td></tr></table>',
      totals: totals ? '<div class="foot tot"><div></div>' + totals + '</div>' : '',
      gst: noGst ? '' : breakdown,
      words: challan ? '<div class="sect">Goods sent for delivery. Not for sale. Total quantity: ' + fmtQty(inv.items.reduce((s, i) => s + num(i.qty), 0)) + '</div>' : '<div class="sect words">Amount in Words: ' + esc(t.words) + '</div>' + fxLine(inv, 'sect words'),
      // What the law asks to be said: the declaration of a seller who charges no GST, reverse charge, the life of a quotation
      notes: (noGst ? breakdown : '') + notes,
      bank: !bank.length ? '<div style="flex:1"></div>' : '<div class="bank' + (inv.kind === 'challan' ? ' rcv' : '') + '"><div class="bt">' + (inv.kind === 'challan' ? 'RECEIVED IN GOOD CONDITION' : 'BANK DETAILS') + '</div>' + bank.map(b => '<div><span>' + b[0] + '</span><span>:</span><span>' + esc(b[1]) + '</span></div>').join('') + '</div>',
      sign: '<div class="sign"><div>For ' + esc(company.name) + '</div>' + (company.signature ? '<img src="' + company.signature + '" alt="">' : '<div class="sp"></div>') + '<div>Authorised Signatory</div></div>',
      terms: termsBlock(inv, 'terms'),
      cg: company.signature ? '' : '<div class="cg">Computer-generated document. No signature required.</div>'
    };
    const itemsT = '<table class="grid items"><thead><tr>' + cols.map(h => '<th>' + h + '</th>').join('') + '</tr></thead><tbody>' + rows + '</tbody></table>';
    // Three parts, so that paginate() can lay the document out page by page: the header (first page only),
    // the item rows (as many per page as fit, the column headings repeated) and the closing block (last page)
    const open = '<div class="doc std"' + docInfo(inv, title, company) + '><div class="part top">', list = sectionList(ps);
    if (!list) return open + S.title + S.head + S.parties + '</div>' + itemsT +
      '<div class="part tail">' + S.totals + breakdown + S.words + notes + '<div class="foot">' + S.bank + S.sign + '</div>' + S.terms + S.cg + '</div></div>';
    // The company's own order (Settings > Print Layout): each section in a box of its own that carries its gap and
    // its padding; what stands before the item table is the header, what stands after it the closing block
    const wrap = (s, inner) => {
      if (!inner) return '';
      const g = ptOf(s.gap), l = ptOf(s.pl), r = ptOf(s.pr), a = [];
      if (g) a.push('margin-top:' + g); if (l) a.push('padding-left:' + l); if (r) a.push('padding-right:' + r);
      return '<div class="sec sec-' + s.k + (g ? ' g' : '') + '"' + (a.length ? ' style="' + a.join(';') + '"' : '') + '>' + inner + '</div>';
    };
    const part = (l) => {
      let out = '';
      for (let i = 0; i < l.length; i++) {
        const s = l[i], nx = l[i + 1];
        // Bank details and signature side by side when one follows the other, as in the standard layout
        if (s.k === 'bank' && nx && nx.k === 'sign') { out += wrap({ k: 'bank', gap: s.gap, pl: s.pl, pr: nx.pr }, '<div class="foot">' + S.bank + S.sign + '</div>'); i++; }
        else if (s.k === 'bank') out += wrap(s, '<div class="foot">' + S.bank + '</div>');
        else if (s.k === 'sign') out += wrap(s, '<div class="foot"><div></div>' + S.sign + '</div>');
        else if (s.k === 'text') out += wrap(s, String(s.text || '').trim() ? '<div class="ctext" style="text-align:' + (['center', 'right'].includes(s.align) ? s.align : 'left') + (s.bold ? ';font-weight:bold' : '') + '">' + nl2br(String(s.text).trim()) + '</div>' : '');
        else if (s.k === 'space') out += '<div class="sec sec-space" style="height:' + (ptOf(s.h) || '20pt') + '"></div>';
        else if (s.k === 'line') out += wrap(s, '<div class="cline"></div>');
        else out += wrap(s, S[s.k] || '');
      }
      return out;
    };
    const at = list.findIndex(s => s.k === 'items');
    return open + part(list.slice(0, at)) + '</div>' + itemsT + '<div class="part tail">' + part(list.slice(at + 1)) + '</div></div>';
  }
  function noLabel(inv) { return inv.kind === 'challan' ? 'Challan No' : inv.kind === 'quotation' ? 'Quotation No' : 'Invoice No'; }
  // What the "(Continued)" strip at the top of the second page onwards shows
  function docInfo(inv, title, company) {
    return ' data-title="' + esc(title) + '" data-nolabel="' + esc(noLabel(inv).replace(' No', ' #')) + '" data-no="' + esc(inv.no) + '" data-date="' + esc(inv.date) + '" data-seller="' + esc(company.name) + '"';
  }

  // ------------------------------------------------------------ Classic boxed (Tally style)
  function classic(inv, company, ps) {
    const H = hidden(ps), noGst = !chargesGst(company, inv), intra = inv.totals.intra, t = inv.totals;
    const title = docTitle(inv, company);
    const party = (caption, p, gstin, state, email, phone) => {
      const l = partyLines(p);
      return '<div class="party">' + (caption ? '<div class="cap">' + caption + '</div>' : '') + '<div class="pname">' + esc(l[0] || '') + '</div>' +
        l.slice(1).map(s => '<div>' + esc(s) + '</div>').join('') +
        (gstin ? '<div><b>GSTIN/UIN : ' + esc(gstin) + '</b></div>' : '') + (state ? '<div>State Name : ' + esc(state) + '</div>' : '') +
        (email ? '<div>E-Mail : ' + esc(email) + '</div>' : '') + (phone ? '<div>Phone : ' + esc(phone) + '</div>' : '') + '</div>';
    };
    const sellerGst = company.gstType === 'Composition' ? company.gstin + ' (Composition Dealer)' : noGst ? '' : company.gstin;
    const sellerState = U.stateByCode((company.gstin || '').slice(0, 2)) || '';
    const o = inv.other, gta = isTransporter(company), payCell = inv.kind === 'invoice' ? [H.has('pay') ? '' : inv.payment, dueDate(inv) && !H.has('due') ? (H.has('pay') ? 'Due ' : 'due ') + dueDate(inv) : ''].filter(Boolean).join(', ') : '';
    const rcmCell = noGst || inv.kind !== 'invoice' || !rcmShown(inv) || (H.has('rcmNo') && !inv.rcm) ? ['', ''] : ['Reverse Charge', inv.rcm ? 'Yes' : 'No'];
    // The detail box follows the line of activity: a restaurant's table and steward, a service business's references, the dispatch details of goods
    const act = String(company.activity || '').toLowerCase(), restaurant = inv.kind !== 'challan' && U.isRestaurantCo(company), service = inv.kind !== 'challan' && /service|consult|software|it sector|profession|agency|clinic|hospital|education|school|coaching/.test(act);
    const no = [inv.kind === 'challan' ? 'Challan No.' : inv.kind === 'quotation' ? 'Quotation No.' : 'Invoice No.', inv.no, 'Dated', inv.date];
    const staff = staffOf(inv), adv = U.staffAdvance(inv);
    const cells = staff ? [
      no, ['Billing Period', staffPeriod(staff), 'Work Site / Location', titleCase(staff.site)], ['Reference No. & Date', o.reference, 'Other References', titleCase(o.info)], ["Buyer's Order No.", o.orderNo, 'Dated', o.orderDate], ['Mode/Terms of Payment', payCell, rcmCell[0], rcmCell[1]]
    ] : gta ? [
      [inv.kind === 'challan' ? 'Challan No.' : inv.kind === 'quotation' ? 'Quotation No.' : 'Invoice No.', inv.no, 'Dated', inv.date],
      ['LR / Consignment Note No.', o.lrNo, 'LR Date', o.lrDate],
      ['From', titleCase(o.origin), 'To', titleCase(o.destination)],
      ['Motor Vehicle No.', (o.vehicleNo || '').toUpperCase(), 'Vehicle Type', titleCase(o.vehicleType)],
      ['Goods / Packages / Weight', o.goods, 'Mode/Terms of Payment', payCell],
      ['E-way Bill / Reference No.', o.reference, rcmCell[0], rcmCell[1]]
    ] : restaurant ? [
      no, ['Table No.', o.table, 'Steward', titleCase(o.steward)], ['Mode/Terms of Payment', payCell, 'Other References', titleCase(o.info)], [rcmCell[0], rcmCell[1], '', '']
    ] : service ? [
      no, ['Reference No. & Date', o.reference, 'Other References', titleCase(o.info)], ["Buyer's Order No.", o.orderNo, 'Dated', o.orderDate], ['Mode/Terms of Payment', payCell, rcmCell[0], rcmCell[1]]
    ] : [
      no,
      ['Delivery Note', o.deliveryNote, 'Mode/Terms of Payment', payCell],
      ['Reference No. & Date', o.reference, 'Other References', titleCase(o.info)],
      ["Buyer's Order No.", o.orderNo, 'Dated', o.orderDate],
      ['Dispatched through', titleCase(o.transporter), 'Destination', titleCase(o.destination)],
      ['Motor Vehicle No.', (o.vehicleNo || '').toUpperCase(), rcmCell[0], rcmCell[1]]
    ];
    // A field left out of the print leaves its half of the line empty (the order date goes with the order number); a line with nothing left goes
    if (H.size) { cells.forEach((c, n) => { if (!n) return; const ord = c[0] === "Buyer's Order No." && H.has('oOrder'); [0, 2].forEach(i => { if (ord || H.has(OKEY[c[i]]) || (c[i] === 'Mode/Terms of Payment' && !payCell)) { c[i] = ''; c[i + 1] = ''; } }); });
      for (let n = cells.length - 1; n > 0; n--) if (!cells[n][0] && !cells[n][2]) cells.splice(n, 1); }
    // The company's own fields, two to a line of the detail box
    ownFields('invoice', inv).forEach((p, n, l) => { if (n % 2 === 0) cells.push([esc(p[0]), p[1], l[n + 1] ? esc(l[n + 1][0]) : '', l[n + 1] ? l[n + 1][1] : '']); });
    const kind = supplyKind(inv, company), descHdr = kind === 'services' ? 'Description of Services' : kind === 'goods' ? 'Description of Goods' : 'Description of Goods / Services';
    const hsnOn = !H.has('hsn'), tax = !noGst && !H.has('gstRate'), sub = (x) => x && !H.has('sub') ? '<div class="sub">' + esc(x) + '</div>' : '';
    const cols = staff ? ['Details'].concat(hsnOn ? ['HSN/SAC'] : [], tax ? ['GST Rate'] : [], ['Billing Rate', 'Quantity', 'Duty Performed', 'Amount']) : [descHdr].concat(hsnOn ? ['HSN/SAC'] : [], tax ? ['GST Rate'] : [], ['Quantity', 'Rate', 'per', 'Amount']);
    const span = cols.length + 1;
    const groups = staff ? staffGroups(inv) : [];
    const rows = staff ? groups.map(g => '<tr><td class="c">' + g.sl + '</td><td><b>' + esc(g.desc) + '</b>' + sub(g.sub) + '</td>' + (hsnOn ? '<td class="c">' + esc(g.hsn) + '</td>' : '') + (tax ? '<td class="c">' + (g.gst === '' ? '' : esc(g.gst) + '%') + '</td>' : '') +
      '<td class="r">' + g.rate + '</td><td class="r">' + g.qty + '</td><td class="r">' + esc(g.dutyText) + '</td><td class="r">' + indianNumber(g.amount) + '</td></tr>').join('') : inv.items.map(it => '<tr><td class="c">' + it.sl + '</td><td><b>' + esc(itemName(it.desc)) + '</b>' + sub(subText(it)) + '</td>' +
      (hsnOn ? '<td class="c">' + esc(it.hsn) + '</td>' : '') + (tax ? '<td class="c">' + esc(it.gst) + '%</td>' : '') +
      '<td class="r">' + esc(fmtQty(it.qty)) + ' ' + esc(it.uqc) + '</td><td class="r">' + indianNumber(it.rate) + '</td><td class="c">' + esc(it.uqc) + '</td><td class="r">' + indianNumber(it.taxable) + '</td></tr>').join('');
    const tot = [];
    if (inv.kind !== 'challan') {
      if (!noGst) {
        tot.push(['Taxable Value', indianNumber(t.taxable)]);
        if (intra) { tot.push(['CGST', indianNumber(t.cgst)]); tot.push(['SGST', indianNumber(t.sgst)]); } else tot.push(['IGST', indianNumber(t.igst)]);
      }
      if (Math.abs(t.rounded - t.grand) >= 0.005) tot.push(['Round Off', indianNumber(t.rounded - t.grand)]);
    }
    // On a staff sheet the quantity totalled is the days (or hours) of the people, and only when all are in one unit
    const counted = staff ? inv.items.filter(i => i.staff) : inv.items;
    const units = new Set(counted.filter(i => num(i.qty) > 0).map(i => staff ? U.staffUnit(i.uqc) : i.uqc));
    const qsum = counted.reduce((s, i) => s + num(i.qty), 0);
    const totRows = tot.map((x, i) => '<tr class="tot' + (i ? '' : ' first') + '"><td colspan="' + (span - 3) + '" class="blank"></td><td colspan="2" class="r"><b>' + x[0] + '</b></td><td class="r">' + x[1] + '</td></tr>').join('') +
      // (a manpower invoice totals the people under Quantity and their days under Duty Performed)
      (staff ? '<tr class="tot total"><td colspan="' + (span - 3) + '" class="r"><b>Total</b></td><td class="r"><b>' + counted.length + '</b></td><td class="r"><b>' + (units.size !== 1 ? '' : fmtQty(qsum) + ([...units][0] === 'days' ? '' : ' ' + esc([...units][0]))) + '</b></td><td class="r"><b>' + money(t.rounded) + '</b></td></tr>'
        : '<tr class="tot total"><td colspan="' + (span - 4) + '" class="r"><b>Total</b></td><td class="r"><b>' + (units.size === 1 ? fmtQty(qsum) + ' ' + esc([...units][0]) : '') + '</b></td><td colspan="2"></td><td class="r"><b>' + (inv.kind === 'challan' ? '' : money(t.rounded)) + '</b></td></tr>') +
      (adv > 0 ? '<tr class="tot"><td colspan="' + (span - 3) + '" class="blank"></td><td colspan="2" class="r"><b>Less: Advances</b></td><td class="r">' + indianNumber(adv) + '</td></tr>' +
        '<tr class="tot total"><td colspan="' + (span - 3) + '" class="r"></td><td colspan="2" class="r"><b>Net Payable</b></td><td class="r"><b>' + money(U.round2(num(t.rounded) - adv)) + '</b></td></tr>' : '');

    let hsn = '';
    if (!noGst && inv.kind !== 'challan') {
      const g = hsnGroups(inv); let sT = 0, sA = 0, sTax = 0;
      const body = g.map(x => { const half = x.taxable * x.rate / 200, full = x.taxable * x.rate / 100; sT += x.taxable; sA += intra ? half : full; sTax += full;
        return '<tr><td>' + esc(x.hsn) + '</td><td class="r">' + indianNumber(x.taxable) + '</td>' + (intra ? '<td class="c">' + pct(x.rate / 2) + '</td><td class="r">' + indianNumber(half) + '</td><td class="c">' + pct(x.rate / 2) + '</td><td class="r">' + indianNumber(half) + '</td>' : '<td class="c">' + pct(x.rate) + '</td><td class="r">' + indianNumber(full) + '</td>') + '<td class="r">' + indianNumber(full) + '</td></tr>'; }).join('');
      hsn = '<table class="grid hsn sec-gst"><thead><tr><th rowspan="2">HSN/SAC</th><th rowspan="2">Taxable Value</th>' + (intra ? '<th colspan="2">CGST</th><th colspan="2">SGST</th>' : '<th colspan="2">IGST</th>') + '<th rowspan="2">Total Tax Amount</th></tr>' +
        '<tr><th>Rate</th><th>Amount</th>' + (intra ? '<th>Rate</th><th>Amount</th>' : '') + '</tr></thead><tbody>' + body +
        '<tr class="total"><td><b>Total</b></td><td class="r"><b>' + indianNumber(sT) + '</b></td><td></td><td class="r"><b>' + indianNumber(sA) + '</b></td>' + (intra ? '<td></td><td class="r"><b>' + indianNumber(sA) + '</b></td>' : '') + '<td class="r"><b>' + indianNumber(sTax) + '</b></td></tr></tbody></table>' +
        '<div class="row sec-gst"><b>Tax Amount (in words) : ' + esc(rupeesPaiseWords(sTax)) + '</b></div>';
    }
    const bk = U.bankFor(company, inv), bank = inv.kind === 'challan' ? RECEIVED : bankRows(bk, [['Bank Name', bk.bankName], ["A/c Holder's Name", (bk.holder || company.name).toUpperCase()], ['A/c No.', bk.accountNo], ['IFSC Code', (bk.ifsc || '').toUpperCase()], ['Branch', bk.branch]]);

    // The same three parts as the standard layout (see there); the "after" part is the note under the frame.
    // The Buyer box and the Terms of Delivery cell stretch to the item table, so neither column leaves a gap above it.
    return '<div class="doc classic"' + docInfo(inv, title, company) + '><div class="frame">' +
      '<div class="part top"><div class="title">' + title + '</div>' +
      '<div class="head"><div class="left">' + (H.has('logo') ? '' : logoImg(company, 'clogo cl')) +
      party(null, { name: company.name, address: H.has('sAddr') ? '' : company.address }, sellerGst, sellerState ? stateNameCode(sellerState) : '', H.has('sContact') ? '' : company.email, H.has('sContact') ? '' : company.phone) +
      (inv.consignee.name && !(H.has('ship') && String(inv.consignee.name).trim().toLowerCase() === String(inv.buyer.name || '').trim().toLowerCase()) ? party(gta ? 'Consignee' : 'Consignee (Ship to)', inv.consignee, (inv.consignee.gstin || '').toUpperCase(), stateNameCode(inv.consignee.state), H.has('pEmail') ? '' : (inv.consignee.email || '').toLowerCase(), H.has('pPhone') ? '' : inv.consignee.phone) : '') +
      party(gta ? 'Consignor (Bill to)' : 'Buyer (Bill to)', inv.buyer, (inv.buyer.gstin || '').toUpperCase(), stateNameCode(inv.buyer.state), H.has('pEmail') ? '' : (inv.buyer.email || '').toLowerCase(), H.has('pPhone') ? '' : inv.buyer.phone) +
      '</div><div class="right">' + cells.map(c => '<div class="cell"><div class="lb">' + c[0] + '</div><div class="vl">' + esc(c[1]) + '</div></div><div class="cell"><div class="lb">' + c[2] + '</div><div class="vl">' + esc(c[3]) + '</div></div>').join('') +
      '<div class="cell terms"><div class="lb">' + (kind === 'services' ? '' : 'Terms of Delivery') + '</div><div class="vl"></div></div></div></div></div>' +
      '<table class="grid items"><thead><tr><th>Sl<br>No.</th>' + cols.map(h => '<th>' + (h === 'GST Rate' ? 'GST<br>Rate' : h) + '</th>').join('') + '</tr></thead><tbody>' + rows + totRows + '</tbody></table>' +
      '<div class="part tail">' +
      (inv.kind === 'challan' ? '<div class="row">Goods sent for delivery. Not for sale.</div>' :
        '<div class="row words"><div class="two"><span>Amount Chargeable (in words)</span><span>E. &amp; O.E</span></div><b>' + esc(t.words) + '</b></div>' + fxLine(inv, 'row') +
        (inv.rcm ? '<div class="row"><b>' + rcmNote() + '</b></div>' : '') +
        (noGst ? '<div class="row"><b>Declaration: ' + (company.gstType === 'Composition' ? 'Composition taxable person, not eligible to collect tax on supplies.' : 'Supplier not registered under GST. No GST charged on this invoice.') + '</b></div>' : '') +
        (inv.kind === 'quotation' ? '<div class="row">This quotation is valid for 30 days from the date above unless stated otherwise.</div>' : '')) +
      hsn + termsBlock(inv, 'row terms') +
      '<div class="foot"><div class="bank' + (inv.kind === 'challan' ? ' rcv' : '') + '">' + (inv.kind === 'challan' ? '<b>Received the goods in good condition</b>' : bank.length ? '<b>Company\'s Bank Details</b>' : '') + bank.map(b => '<div><span>' + b[0] + '</span><span>:</span><b>' + esc(b[1]) + '</b></div>').join('') + '</div>' +
      '<div class="decl"><div class="dh">Declaration</div><b>for ' + esc(company.name) + '</b><div class="dt">We declare that this ' + (inv.kind === 'invoice' ? 'invoice' : 'document') + ' shows the actual price of the ' + kind + ' described and that all particulars are true and correct.</div>' +
      (company.signature ? '<img src="' + company.signature + '" alt="">' : '') + '<div class="as">Authorised Signatory</div></div></div>' +
      '</div></div><div class="part after"><div class="cg">This is a Computer Generated ' + (inv.kind === 'invoice' ? 'Invoice' : 'Document') + (company.signature ? '' : '. No signature required.') + '</div></div></div>';
  }

  const CSS = `
    * { box-sizing: border-box; }
    html, body { margin: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body { font-family: Calibri, Carlito, "Segoe UI", Arial, sans-serif; color: #000; font-size: 9.5pt; background: #fff; }
    .sheet { width: 100%; border-collapse: collapse; } .sheet > thead > tr > td, .sheet > tbody > tr > td, .sheet > tfoot > tr > td { padding: 0; border: 0; vertical-align: top; }
    .doc { width: 100%; }
    table { border-collapse: collapse; width: 100%; }
    thead { display: table-header-group; } tfoot { display: table-footer-group; }
    /* A row, a party box or a closing block is never cut in two by a page break; long item lists break between rows */
    .grid tr, .parties, .sect, .words, .note, .foot, .sign, .cg, .pw, .terms, .classic .head, .classic .row, .classic .hsn, .classic .foot, .std .small { break-inside: avoid; page-break-inside: avoid; }
    /* Terms & conditions, when the invoice asks for them */
    .terms .th { font-weight: bold; } .terms ol { margin: 2px 0 0 14pt; padding: 0; font-size: 8pt; line-height: 1.3; }
    .std .terms { margin-top: 8px; border: 1px solid #000; padding: 4px 8px; font-size: 8.5pt; } .std .terms .th { text-decoration: underline; font-size: 9pt; }
    .classic .row.terms .th { font-size: 9pt; }
    .grid thead { break-after: avoid; page-break-after: avoid; }
    .grid th, .grid td { border: 1px solid #000; padding: 3px 4px; vertical-align: top; }
    .grid th { background: #e0e0e0; font-weight: bold; text-align: center; font-size: 9pt; }
    .c { text-align: center; } .r { text-align: right; white-space: nowrap; }
    .sub { font-size: 8pt; margin-top: 2px; }
    .cg { text-align: center; font-size: 8pt; margin-top: 6px; }
    .pw { text-align: center; font-size: 7.5pt; color: #555; margin-top: 10px; letter-spacing: .3px; }
    .pw a { color: #1565C0; text-decoration: underline; }
    .env .env-pw { position: absolute; right: 0; bottom: 0; margin: 0; }
    img { max-width: 120px; max-height: 40px; display: block; margin-left: auto; }
    /* Standard */
    .std .title { text-align: center; font-size: 15pt; font-weight: bold; text-decoration: underline; padding-bottom: 6px; border-bottom: 1.5px solid #000; margin-bottom: 8px; }
    .std .head { display: flex; justify-content: space-between; gap: 12px; margin-bottom: 10px; }
    .clogo { display: block; height: 40pt; max-height: none; max-width: 170pt; object-fit: contain; object-position: left center; margin: 0 0 4pt 0; } .clogo.cl { margin: 4pt 5pt 0; }
    .std .sname { font-size: 12pt; font-weight: bold; } .std .addr { font-size: 8.5pt; max-width: 240pt; }
    .std .meta { min-width: 170pt; } .std .meta > div { display: flex; justify-content: space-between; gap: 10px; }
    .std .parties td { width: 33.3%; } .std .parties td:first-child:nth-last-child(2), .std .parties td:first-child:nth-last-child(2) ~ td { width: 50%; } .std .parties td { font-size: 8.5pt; height: 80pt; } .std .pname { font-weight: bold; font-size: 9.5pt; }
    .std .items { margin-top: 8px; } .std .items th { font-size: 10pt; }
    /* The particulars carry no rule between one item and the next: the columns run down unbroken and one rule closes
       the table (on every page it is cut over). A report's table (.rep) keeps its rows ruled. */
    .std:not(.rep) table.items tbody td { border-top: 0; border-bottom: 0; } .std:not(.rep) table.items { border-bottom: 1px solid #000; }
    .classic .items tbody tr:not(.tot) td { border-bottom: 0; }
    .std .sect { margin-top: 12px; font-weight: bold; } .std .small th { font-size: 7.5pt; } .std .small td { font-size: 8pt; }
    .std .note { font-size: 8.5pt; font-weight: bold; margin-top: 4px; }
    .rep .sub2 { font-size: 9pt; margin: 2px 0 6px; } .rep .items th, .rep .items td { font-size: 8.5pt; } .rep .items .l { text-align: left; } .rep .items th.l { text-align: left; }
    .rep .say { font-size: 9.5pt; line-height: 1.5; margin: 5px 0; text-align: justify; } .rep .part.tail .say:first-child { margin-top: 10px; }
    .rep .signrow { display: flex; gap: 24px; margin-top: 46px; font-size: 9pt; font-weight: bold; } .rep .signrow > div { flex: 1; text-align: center; } .rep .signrow .line { border-top: 1px solid #000; margin-bottom: 4px; }
    .rep tr.b td { font-weight: bold; } .rep tr.tot td { border-top: 2px solid #000; background: #f3f3f3; }
    .std .foot { display: flex; justify-content: space-between; gap: 20px; margin-top: 10px; }
    .std .bank { border: 1px solid #000; padding: 6px 8px; width: 300pt; font-size: 9pt; } .std .bt { text-decoration: underline; font-weight: bold; font-size: 10pt; margin-bottom: 6px; }
    .std .bank > div { display: grid; grid-template-columns: 105pt 10pt 1fr; }
    .std .totals { flex: 1; font-size: 10.5pt; } .std .totals > div { display: flex; justify-content: space-between; padding: 2px 0; } .std .totals .line { border-top: 1px solid #000; margin-top: 4px; padding-top: 4px; } .std .totals > div:first-child { border-top: 1px solid #000; padding-top: 4px; }
    .std .sign { text-align: right; margin-top: 16px; font-size: 10.5pt; } .std .sign .sp { height: 40px; } .std .sign img { margin: 4px 0 4px auto; }
    /* A layout of one's own (Settings > Print Layout): a section in its box; a gap of its own replaces the section's */
    .std .sec { break-inside: avoid; page-break-inside: avoid; } .std .sec.g > :first-child { margin-top: 0; }
    .std .sec-text, .std .sec-line { margin-top: 8px; } .std .ctext { font-size: 9.5pt; line-height: 1.35; } .std .cline { border-top: 1px solid #000; }
    /* The totals sit right under the items (above the GST breakdown); the signature block stands beside the bank details */
    .std .foot.tot { margin-top: 4px; } .std .foot.tot > div:first-child { flex: 1; } .std .foot.tot .totals { flex: 0 0 48%; }
    .std .bank.rcv > div:not(.bt), .classic .bank.rcv > div { margin-top: 14pt; } .std .foot .sign { flex: 1; margin-top: 0; padding-top: 2px; }
    /* Classic */
    .classic .frame { border: 1px solid #000; }
    .classic .title { text-align: center; font-weight: bold; font-size: 12pt; padding: 4px; border-bottom: 1px solid #000; }
    .classic .head { display: flex; border-bottom: 1px solid #000; }
    /* Both columns of the head run down to the item table: the last party box and the Terms cell take up whatever is left */
    .classic .left { width: 49%; border-right: 1px solid #000; display: flex; flex-direction: column; } .classic .right { width: 51%; display: grid; grid-template-columns: 1fr 1fr; grid-template-rows: repeat(6, auto) minmax(0, 1fr); }
    .classic .party { padding: 5px 5px 4px; border-bottom: 1px solid #000; font-size: 8.5pt; line-height: 1.25; } .classic .party:last-child { border-bottom: 0; flex: 1; }
    .classic .cap { margin-bottom: 2px; } .classic .pname { font-weight: bold; font-size: 9.5pt; }
    .classic .cell { border-bottom: 1px solid #000; border-right: 1px solid #000; padding: 3px 4px; min-height: 26pt; font-size: 9pt; overflow: hidden; }
    .classic .cell:nth-child(even) { border-right: 0; } .classic .lb { font-weight: bold; font-size: 8.5pt; } .classic .vl { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .classic .cell.terms { grid-column: 1 / -1; border-right: 0; border-bottom: 0; min-height: 20pt; }
    .classic .items th, .classic .items td { border-top: 0; } .classic .items tr:first-child th { border-top: 0; } .classic .items { border-bottom: 1px solid #000; }
    .classic .items th { background: #fff; font-size: 8.5pt; }
    .classic .items td:first-child, .classic .items th:first-child { border-left: 0; } .classic .items td:last-child, .classic .items th:last-child { border-right: 0; }
    /* The totals rows: a rule closes the item grid, then only the label and the amount are boxed, the columns to their left stay blank */
    .classic .tot td { border-top: 0; border-bottom: 0; padding-top: 2px; padding-bottom: 2px; } .classic .tot td.blank { border-right: 0; } .classic .tot.first td { border-top: 1px solid #000; } .classic .total td { border-top: 1px solid #000; border-bottom: 1px solid #000; font-size: 10pt; }
    .classic .row { padding: 4px 5px; border-bottom: 1px solid #000; font-size: 9pt; } .classic .two { display: flex; justify-content: space-between; font-size: 8.5pt; }
    .classic .hsn th, .classic .hsn td { font-size: 8pt; } .classic .hsn th { background: #fff; } .classic .hsn { border-bottom: 1px solid #000; }
    .classic .hsn td:first-child, .classic .hsn th:first-child { border-left: 0; } .classic .hsn td:last-child, .classic .hsn th:last-child { border-right: 0; }
    .classic .foot { display: flex; min-height: 110pt; }
    .classic .bank { width: 52%; border-right: 1px solid #000; padding: 6px; font-size: 8.5pt; } .classic .bank > div { display: grid; grid-template-columns: 90pt 8pt 1fr; margin-top: 3px; }
    .classic .decl { flex: 1; padding: 6px; font-size: 8.5pt; position: relative; } .classic .dh { text-align: right; font-weight: bold; } .classic .dt { font-size: 8pt; margin-top: 4px; }
    /* Envelope */
    .env { position: relative; font-size: 9pt; }
    .env .from { max-width: 45%; font-size: 8pt; } .env .from b { font-size: 9.5pt; }
    .env .to { position: absolute; left: 42%; top: 44%; font-size: 10pt; } .env .to .nm { font-size: 12pt; font-weight: bold; }
    .env .ref { position: absolute; left: 0; bottom: 0; font-size: 8pt; }
    .classic .as { position: absolute; right: 6px; bottom: 6px; font-weight: bold; } .classic .decl img { position: absolute; right: 6px; bottom: 22px; }
    /* Pages made by paginate(): a fixed-size sheet each, the item rows split across them */
    .page { position: relative; box-sizing: border-box; display: flex; flex-direction: column; overflow: hidden; background: #fff; break-after: page; page-break-after: always; }
    .page.last { break-after: auto; page-break-after: auto; }
    .page .pbody { flex: 1 1 auto; min-height: 0; overflow: hidden; display: flex; flex-direction: column; }
    .page .zoom { flex: 1 1 auto; display: flex; flex-direction: column; }
    .page .doc.classic { flex: 0 0 auto; }
    .page .pfoot { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; font-size: 8pt; padding-top: 5px; }
    .page .pw { margin-top: 2px; }
    .cont { text-align: right; font-size: 8.5pt; font-style: italic; padding: 5px 6px 0; }
    .contbar { display: grid; grid-template-columns: 1fr auto; gap: 1px 16px; background: #F0F4F8; font-size: 9pt; line-height: 1.3; }
    .contbar .t { font-weight: bold; font-size: 10pt; } .contbar .r { text-align: right; }
    .std .contbar { border: 1px solid #000; padding: 4px 8px; margin-bottom: 8px; }
    .classic .contbar { border-bottom: 1px solid #000; padding: 4px 6px; }
    @media screen { body.paged { background: #d9dce3; padding: 10px 0; } body.paged .page { margin: 0 auto 10px; box-shadow: 0 2px 8px rgba(0,0,0,.25); } }
  `;

  /* Lays the document out page by page, inside the printed document itself (it runs from a <script> at the end
     of the page, see paged()). Browsers can repeat a table heading on every page but cannot say "Page 2 of 3",
     "(Continued)" or "Continued on next page...", so the pages are built here: the first carries the header,
     every page the column headings and as many item rows as fit, the last the totals, the words, the bank
     details and the signature. Each page ends with its page number; every page but the last says that the
     items continue, and every page after the first opens with a strip naming the document, its number, its
     date and the seller. The same wording as the Android app's PDF. Without JavaScript the document simply
     flows as before. */
  const PAGINATE = function () {
    // Every document of the flow in turn (an invoice, then its annexure: Print.join), each with its own page numbers
    var flow = document.getElementById('flow'), docs = flow ? [].slice.call(flow.querySelectorAll('.doc')) : [], laid = 0, all = [];
    if (!docs.length) return;
    docs.forEach(function (doc) {
    var classic = doc.classList.contains('classic'), root = classic ? doc.querySelector('.frame') : doc;
    var head = root.querySelector('.part.top'), table = root.querySelector('table.items'), tail = root.querySelector('.part.tail'), after = doc.querySelector('.part.after');
    if (!head || !table) return;
    var fit = table.offsetWidth > root.clientWidth + 2 ? Math.max(0.45, Math.floor(root.clientWidth / table.offsetWidth * 100) / 100) : 1;
    var thead = table.querySelector('thead'), rows = [].slice.call(table.querySelectorAll('tbody > tr'));
    var items = rows.filter(function (r) { return !r.classList.contains('tot'); }), tots = rows.filter(function (r) { return r.classList.contains('tot'); });
    var tailParts = tail ? [].slice.call(tail.children) : [], info = doc.dataset, pages = [];
    function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
    function strip() {
      var d = el('div', 'contbar');
      d.appendChild(el('div', 't', info.title + ' (Continued)'));
      d.appendChild(el('div', 't r', (info.nolabel ? info.nolabel + ' ' + info.no + '  |  ' : '') + 'Date: ' + info.date));
      d.appendChild(el('div', '', 'Seller: ' + info.seller));
      d.appendChild(el('div', 'r pno', ''));
      return d;
    }
    function newPage() {
      var pg = el('div', 'page'), body = el('div', 'pbody'), zoom = el('div', 'zoom'), d = el('div', doc.className), inner = d;
      if (classic) { inner = el('div', 'frame'); d.appendChild(inner); }
      if (fit < 1) d.style.zoom = fit;
      zoom.appendChild(d); body.appendChild(zoom); pg.appendChild(body);
      // The footer gets its text now so that it has its height from the start (it is filled in at the end)
      var foot = el('div', 'pfoot'); foot.appendChild(el('span', 'cont', ' ')); foot.appendChild(el('span', 'pno', 'Page 1 of 1')); pg.appendChild(foot);
      // PAGINATE runs inside the print frame, so the footer is spelt out here (the same as POWERED above)
      pg.insertAdjacentHTML('beforeend', '<div class="pw"><a href="https://blitzbook.co.in">Powered by BlitzBook</a></div>');
      inner.appendChild(pages.length ? strip() : head);
      var t = el('table', table.className), tb = el('tbody'); t.appendChild(thead.cloneNode(true)); t.appendChild(tb); inner.appendChild(t);
      document.body.appendChild(pg);
      var P = { el: pg, body: body, doc: d, inner: inner, tbody: tb };
      pages.push(P);
      return P;
    }
    function over(P) { return P.body.scrollHeight > P.body.clientHeight + 1; }
    // The page is full: say so under its table and move on; if even that line does not fit, the last row goes too
    function closePage(P) {
      var c = el('div', 'cont', 'Continued on next page...'), carry = [];
      P.inner.appendChild(c);
      if (over(P) && P.tbody.children.length > 1) carry.push(P.tbody.removeChild(P.tbody.lastElementChild));
      return carry;
    }
    var P = newPage();
    items.forEach(function (r) {
      P.tbody.appendChild(r);
      if (!over(P) || P.tbody.children.length <= 1) return;
      P.tbody.removeChild(r);
      var carry = closePage(P).concat([r]);
      P = newPage();
      carry.forEach(function (x) { P.tbody.appendChild(x); });
    });
    /* The totals and the closing blocks (the amount in words, the tax summary, the bank details, the signature) come
       after the items on the same page when they all fit. When they do not, the page that has room is filled all the
       same, so that no page is left nearly blank: the totals stay together, then the blocks follow one by one, and a
       table of several rows (the HSN / tax summary) is cut where the page ends and carries on under its own heading
       on the next. A block that does not fit whole goes to a fresh page. Every fit is tried with the "Continued on
       next page..." line in place, so that the line always has its room. */
    function place(P, x) { if (x.tagName === 'TR') P.tbody.appendChild(x); else if (x.classList.contains('cg')) P.doc.appendChild(x); else P.inner.appendChild(x); }
    function drop(x) { if (x.parentNode) x.parentNode.removeChild(x); }
    function overCont(P) { var c = el('div', 'cont', 'Continued on next page...'); P.inner.appendChild(c); var o = over(P); P.inner.removeChild(c); return o; }
    // (a page filled to its last line by the items gives its last row to the next page, as between pages of items)
    function nextPage(P) { var carry = closePage(P), N = newPage(); carry.forEach(function (x) { N.tbody.appendChild(x); }); return N; }
    // A table cut over the pages: as many rows as fit here, the rest under the heading again on the pages after
    function splitTable(P, x) {
      var trs = [].slice.call(x.tBodies[0].rows), fresh = false;
      function part() { var t = x.cloneNode(false), b = el('tbody'); if (x.tHead) t.appendChild(x.tHead.cloneNode(true)); t.appendChild(b); return { t: t, b: b }; }
      var cur = part(); place(P, cur.t);
      trs.forEach(function (r) {
        cur.b.appendChild(r);
        if (!overCont(P) || (fresh && cur.b.children.length === 1)) { fresh = false; return; }
        cur.b.removeChild(r);
        if (!cur.b.children.length) drop(cur.t);   // not even one row fits under the heading here
        P = nextPage(P); cur = part(); place(P, cur.t); cur.b.appendChild(r); fresh = true;
      });
      return P;
    }
    var afterParts = after ? [].slice.call(after.children) : [], rest = tots.concat(tailParts, afterParts);
    rest.forEach(function (x) { place(P, x); });
    if (over(P)) {
      rest.forEach(drop);
      var groups = (tots.length ? [tots] : []).concat(tailParts.concat(afterParts).map(function (x) { return [x]; }));
      groups.forEach(function (g) {
        g.forEach(function (x) { place(P, x); });
        if (!overCont(P)) return;
        g.forEach(drop);
        var x = g[0];
        if (g.length === 1 && x.tagName === 'TABLE' && x.tBodies[0] && x.tBodies[0].rows.length > 3) { P = splitTable(P, x); return; }
        P = nextPage(P);
        g.forEach(function (y) { place(P, y); });
      });
    }
    // A page that carries no item row and no total has no use for the column headings of the items
    pages.forEach(function (pg) { var t = pg.tbody.parentNode; if (!pg.tbody.children.length && t && t.parentNode) t.parentNode.removeChild(t); });
    pages[pages.length - 1].el.classList.add('last');
    pages.forEach(function (pg, i) { [].forEach.call(pg.el.querySelectorAll('.pno'), function (e) { e.textContent = 'Page ' + (i + 1) + ' of ' + pages.length; }); });
    all = all.concat(pages); laid++;
    });
    if (laid !== docs.length) return;
    // Only the very last page of the print is the last: a document before it ends its sheet
    all.forEach(function (pg, i) { if (i < all.length - 1) { pg.el.classList.remove('last'); pg.el.style.pageBreakAfter = 'always'; pg.el.style.breakAfter = 'page'; } });
    flow.parentNode.removeChild(flow);
    document.body.classList.add('paged');
  };

  // ------------------------------------------------------------ Thermal receipt (restaurant / POS roll printer)
  // One continuous strip, 80 or 58 mm wide, in a monospaced face like a POS printer's: the shop, the bill number,
  // table, covers and steward, the items, the totals, the amount in words and a thank-you line.
  function thermal(inv, company, paper) {
    const p = PAPERS[paper] && PAPERS[paper].roll ? PAPERS[paper] : PAPERS.T80, narrow = p.w < 70, noGst = !chargesGst(company, inv), t = inv.totals, o = inv.other || {}, intra = t.intra;
    const now = new Date(), tm = U.pad(now.getDate()) + '/' + U.pad(now.getMonth() + 1) + '/' + now.getFullYear() + ' ' + (now.getHours() % 12 || 12) + ':' + U.pad(now.getMinutes()) + ' ' + (now.getHours() < 12 ? 'AM' : 'PM');
    const line = (a, b) => '<div class="r2"><span>' + a + '</span><span>' + b + '</span></div>';
    const rows = inv.items.map(it => '<div class="it">' + it.sl + '. ' + esc(itemName(it.desc)) + (subText(it) ? ' (' + esc(subText(it)) + ')' : '') + '</div><div class="r2 sub"><span>' + esc(fmtQty(it.qty)) + ' ' + esc(it.uqc || '') + ' x ' + indianNumber(it.rate) + '</span><span>' + indianNumber(it.taxable) + '</span></div>').join('');
    const qty = inv.items.reduce((s, i) => s + num(i.qty), 0), buyer = String((inv.buyer || {}).name || '').split('\n')[0].trim();
    const words = String(t.words || '').replace(/^INR\s*/i, '').replace(/\s*only\.?$/i, '');
    const body = '<div class="rc' + (narrow ? ' n' : '') + '">' +
      (logoOf(company) ? '<div class="c">' + logoImg(company, 'rlogo') + '</div>' : '') + '<div class="c big b">' + esc(company.name) + '</div>' + String(company.address || '').split('\n').map(x => x.trim()).filter(Boolean).map(x => '<div class="c">' + esc(x) + '</div>').join('') +
      (company.phone ? '<div class="c">Contact No: ' + esc(company.phone) + '</div>' : '') + '<div class="hr"></div>' +
      '<div class="b">' + docTitle(inv, company) + '</div><div class="hr"></div>' +
      line(noLabel(inv).replace('Invoice No', 'Bill No') + ': ' + esc(inv.no), o.pax ? 'PAX: ' + esc(o.pax) : '') +
      line(o.table ? 'Table: ' + esc(o.table) : '', 'Date: ' + esc(inv.date)) +
      '<div>Print Time: ' + esc(tm) + '</div>' + (company.gstin && !noGst ? '<div>GSTIN: ' + esc(company.gstin) + '</div>' : '') +
      (buyer ? '<div>Customer: ' + esc(buyer) + (inv.buyer.phone ? ' (' + esc(inv.buyer.phone) + ')' : '') + '</div>' : '') + (inv.buyer && inv.buyer.gstin ? '<div>Cust GSTIN: ' + esc(inv.buyer.gstin) + '</div>' : '') +
      '<div class="hr"></div><div class="r2 b"><span>Item</span><span>Amount</span></div><div class="hr"></div>' + rows + '<div class="hr"></div>' +
      line('Net All Total', indianNumber(t.taxable)) +
      (noGst || inv.kind === 'challan' ? '' : intra ? line('CGST', indianNumber(t.cgst)) + line('SGST', indianNumber(t.sgst)) : line('IGST', indianNumber(t.igst))) +
      (Math.abs(num(t.rounded) - num(t.grand)) > 0.004 ? line('Round Off', indianNumber(num(t.rounded) - num(t.grand))) : '') +
      '<div class="dbl"></div><div class="r2 big b"><span>Gross Amount</span><span>' + indianNumber(t.rounded) + '</span></div>' +
      (U.staffAdvance(inv) > 0 ? line('Less: Advances', indianNumber(U.staffAdvance(inv))) + line('Net Payable', indianNumber(U.round2(num(t.rounded) - U.staffAdvance(inv)))) : '') +
      '<div class="c">' + esc(words ? words + ' Rupees only' : '') + '</div><div class="hr"></div>' +
      line('Total Items: ' + inv.items.length, 'Qty: ' + fmtQty(qty)) + (o.steward ? '<div>Steward: ' + esc(o.steward) + '</div>' : '') +
      (inv.kind === 'invoice' && inv.payment ? '<div>Payment: ' + esc(inv.payment) + '</div>' : '') +
      '<div class="c">Powered by: BlitzBook</div><div class="c">*** Thank you, Visit again ***</div></div>';
    const css = '@page { size: ' + p.w + 'mm 297mm; margin: 0; } html, body { margin: 0; padding: 0; background: #fff; } ' +
      '.rc, .rc * { box-sizing: border-box; } .rc { width: ' + p.w + 'mm; padding: 3mm 3mm 6mm; font-family: "Courier New", Courier, monospace; font-size: ' + (narrow ? 9 : 10.5) + 'pt; line-height: 1.35; color: #000; } ' +
      '.rc .c { text-align: center; } .rc .rlogo { height: 14mm; max-width: 100%; object-fit: contain; } .rc .b { font-weight: 700; } .rc .big { font-size: ' + (narrow ? 12 : 14) + 'pt; } .rc .hr { border-top: 1px dashed #000; margin: 3px 0; } .rc .dbl { border-top: 3px double #000; margin: 3px 0; } ' +
      '.rc .r2 { display: flex; justify-content: space-between; gap: 6px; } .rc .it { margin-top: 2px; } .rc .sub { padding-left: 4mm; } .rc table { width: 100%; border-collapse: collapse; } .rc th, .rc td { padding: 1px 2px; vertical-align: top; font-size: inherit; } .rc th { text-align: left; border-bottom: 1px dashed #000; font-weight: 700; } .rc .r { text-align: right; white-space: nowrap; } .rc td.c, .rc th.c { text-align: center; }';
    // A roll has no page end, but the print has: a bill longer than the 297 mm page was cut in two there (a long
    // table's bill ended with its thank-you line alone on a second page). The page is made as long as the bill.
    const grow = '<script>(' + ROLL_PAGE.toString() + ')(' + p.w + ');</script>';
    return '<!doctype html><html><head><meta charset="utf-8"><title>' + esc(fileName(company, '', inv.no)) + '</title><style>' + css + '</style></head><body>' + body + grow + '</body></html>';
  }
  // Runs inside the printed receipt: once it is laid out (the logo in), a receipt longer than the page gets a page of its own length
  const ROLL_PAGE = function (w) {
    var fit = function () {
      var rc = document.querySelector('.rc'); if (!rc) return;
      var mm = Math.ceil(rc.getBoundingClientRect().height * 25.4 / 96) + 2;
      if (mm <= 297) return;
      var s = document.getElementById('rollPage') || document.head.appendChild(document.createElement('style'));
      s.id = 'rollPage'; s.textContent = '@page { size: ' + w + 'mm ' + mm + 'mm; margin: 0; }';
    };
    fit(); window.addEventListener('load', fit);
  };
  // A purchase order to a supplier (procurement)
  function po(d, company, paper) {
    const sheet = PAPERS[paper] && !PAPERS[paper].envelope && !PAPERS[paper].roll ? PAPERS[paper] : PAPERS.A4, inter = num(d.igst) > 0;
    const body = '<div class="doc std">' + head('PURCHASE ORDER', company, [['PO No:', d.no, 1], ['Date:', d.date, 1], d.expected ? ['Deliver by:', d.expected] : null, d.reqNo ? ['Requisition:', d.reqNo] : null]) +
      '<table class="grid parties"><tr><th style="text-align:left">SUPPLIER</th><th style="text-align:left">DELIVER TO</th></tr><tr><td style="height:auto"><div class="pname">' + esc(String(d.supplier || '-').toUpperCase()) + '</div>' + (d.supplierGstin ? '<div>GSTIN: ' + esc(d.supplierGstin) + '</div>' : '') + '</td><td style="height:auto"><div class="pname">' + esc(String(company.name || '').toUpperCase()) + '</div><div>' + nl2br(company.address) + '</div>' + (company.phone ? '<div>Ph: ' + esc(company.phone) + '</div>' : '') + '</td></tr></table>' +
      '<table class="grid items"><thead><tr>' + ['Sl', 'DESCRIPTION', 'HSN/SAC', 'Qty', 'Rate', 'GST%', 'Amount'].map(h => '<th>' + h + '</th>').join('') + '</tr></thead><tbody>' +
      (d.items || []).map((it, k) => '<tr><td class="c">' + (k + 1) + '</td><td>' + esc(it.name) + '</td><td class="c">' + esc(it.hsn) + '</td><td class="c">' + esc(fmtQty(it.qty)) + ' ' + esc(it.uqc || 'NOS') + '</td><td class="r">' + indianNumber(it.rate) + '</td><td class="c">' + esc(it.gst) + '%</td><td class="r">' + indianNumber(it.amount) + '</td></tr>').join('') + '</tbody></table>' +
      '<div class="foot"><div></div><div class="totals" style="flex:0 0 230pt"><div><span><b>Taxable Value:</b></span><b>' + money(d.taxable) + '</b></div>' + (inter ? '<div><span><b>IGST:</b></span><span>' + money(d.igst) + '</span></div>' : '<div><span><b>CGST:</b></span><span>' + money(d.cgst) + '</span></div><div><span><b>SGST:</b></span><span>' + money(d.sgst) + '</span></div>') + '<div class="line"><span><b>Order Value:</b></span><b>' + money(d.total) + '</b></div></div></div>' +
      '<div class="sect words">Amount in Words: ' + esc(rupeesPaiseWords(num(d.total))) + '</div>' +
      (d.terms ? '<div class="sect">Terms</div><div class="note" style="font-weight:normal">' + nl2br(d.terms) + '</div>' : '') + (d.notes ? '<div class="note" style="font-weight:normal">' + esc(d.notes) + '</div>' : '') +
      signBlock(company) + POWERED + '</div>';
    return page(fileName(company, 'PO', d.no), sheet.css, '12mm 10mm', body, sheet.scale);
  }

  /* The company's own changes to the two sheet layouts (Settings > Print Layout, printlayout.js; kept as printStyle
     of the company's settings). They are CSS put after the layout's own, so a field left empty changes nothing:
       lines     'all' | 'rows' (only the lines between rows) | 'none'   the item table and the tax table
       boxes     false takes away the rule under the title, the boxes of the parties, the bank details and the
                 terms, and the frame of the Classic layout
       hideGst, hideWords, hideBank, hideCg                              a section that is not printed
       rowPad, partyH, signH                                             heights, in points
       lineH     the space between the lines of text, as a multiple (1.5 = one and a half lines)
       gapHead, gapItems, gapTotals, gapGst, gapWords, gapBank, gapTerms the space above a section, in points
                                                                         (Standard layout: Classic keeps its boxes joined)
       css       CSS of one's own, last of all (no tags, no @import, no url())
       hide      the fields left out of the print, a list of the keys of FIELDS (Settings > Print Layout; not offered
                 to a student login)
       sections  the Standard layout in an order of one's own: [{ k, gap, pl, pr }], k a name of SECTIONS or of
                 EXTRAS ({ k: 'text', text, align, bold }, { k: 'space', h }, { k: 'line' }); gap = the space above,
                 pl / pr = the padding on the left and the right, in points. A section left out is not printed
                 (the item table, the seller details, the totals and the notes always are). Absent = the standard order.
     The gap* and hide* keys are what the first version kept; sections has taken their place (printlayout.js).
     STYLE_SIZES names the number fields. */
  // [key, name, always printed]
  const SECTIONS = [['title', 'Title (TAX INVOICE)'], ['head', 'Seller details, invoice number and date', 1], ['parties', 'Bill To / Ship To / Other Details'], ['items', 'Item table', 1],
    ['totals', 'Totals: taxable value, tax, grand total', 1], ['gst', 'GST breakdown'], ['words', 'Amount in words'], ['notes', 'Notes the law asks for (reverse charge, declarations)', 1],
    ['bank', 'Bank details'], ['sign', 'Signature'], ['terms', 'Terms & conditions'], ['cg', '"Computer generated" line']];
  const EXTRAS = [['text', 'Text of your own'], ['space', 'Blank space'], ['line', 'Line across the page']];
  const ptOf = (v) => { const x = parseFloat(v); return v === '' || v == null || !isFinite(x) ? null : Math.max(0, Math.min(300, x)) + 'pt'; };
  // Where a section goes into a list that does not have it: after the last of the sections that stand before it in
  // the standard order (the seller details at the top, the totals under the item table), whatever else is there
  function sectionPlace(list, k) {
    const at = (x) => SECTIONS.findIndex(s => s[0] === x), me = at(k); let i = -1;
    list.forEach((s, n) => { const a = at(s.k); if (a >= 0 && a < me) i = n; });
    return i + 1;
  }
  /* The sections in the company's order, or null for the standard one; what cannot be left out is put back: the item
     table, the seller details with the invoice number and date, the totals and the notes the law asks for. (A layout
     built from scratch with nothing added printed the item table alone: no seller, no number, no total.) */
  function sectionList(ps) {
    if (!ps || !Array.isArray(ps.sections)) return null;
    const std = new Set(SECTIONS.map(x => x[0])), extra = new Set(EXTRAS.map(x => x[0])), seen = new Set(), out = [];
    ps.sections.forEach(s => { if (!s || typeof s !== 'object') return; if (extra.has(s.k)) out.push(s); else if (std.has(s.k) && !seen.has(s.k)) { seen.add(s.k); out.push(s); } });
    if (!seen.has('items')) out.push({ k: 'items' });
    ['head', 'totals'].forEach(k => { if (!seen.has(k)) out.splice(sectionPlace(out, k), 0, { k }); });
    if (!seen.has('notes')) { const w = out.findIndex(s => s.k === 'words'), i = out.findIndex(s => s.k === 'items'); out.splice(Math.max(w, i) + 1, 0, { k: 'notes' }); }
    return out;
  }
  const STYLE_SIZES = [['rowPad', 'Item rows: space above and below the text'], ['partyH', 'Bill To / Ship To boxes: height'], ['signH', 'Space left for the signature'],
    ['gapHead', 'Gap under the seller details'], ['gapItems', 'Gap above the item table'], ['gapTotals', 'Gap above the totals'], ['gapGst', 'Gap above the GST breakdown'],
    ['gapWords', 'Gap above the amount in words'], ['gapBank', 'Gap above bank details and signature'], ['gapTerms', 'Gap above the terms']];
  function styleCss(ps) {
    if (!ps || typeof ps !== 'object') return '';
    const pt = (k) => { const v = parseFloat(ps[k]); return ps[k] === '' || ps[k] == null || !isFinite(v) ? null : Math.max(0, Math.min(300, v)) + 'pt'; };
    const rule = (k, f) => { const v = pt(k); return v == null ? '' : f(v) + ' '; };
    const T = '.items th, .items td, .small th, .small td, .hsn th, .hsn td';
    let s = '';
    // "Only the lines between rows" asks for the rules the particulars no longer have by themselves
    if (ps.lines === 'rows') s += T + ' { border-left-color: transparent; border-right-color: transparent; } .std:not(.rep) table.items tbody td, .classic .items tbody tr:not(.tot) td { border-bottom: 1px solid #000; } ';
    if (ps.lines === 'none') s += T + ' { border-color: transparent; } .items thead th { border-bottom-color: #000; } ';
    if (ps.boxes === false) s += '.std .title { border-bottom-color: transparent; } .std .bank, .std .terms, .parties th, .parties td, .classic .frame { border-color: transparent; } ';
    // The space between the lines of text: 1 is the layout's own, 1.5 one and a half lines
    const lh = parseFloat(ps.lineH); if (isFinite(lh) && lh > 0) s += '.doc, .doc td, .doc th, .doc .party, .doc .terms ol { line-height: ' + Math.max(.8, Math.min(3, lh)) + '; } ';
    if (ps.hideGst) s += '.sec-gst { display: none; } ';
    if (ps.hideWords) s += '.std .words, .classic .row.words { display: none; } ';
    if (ps.hideBank) s += '.std .bank, .classic .bank > * { visibility: hidden; } ';
    if (ps.hideCg) s += '.cg { display: none; } ';
    s += rule('rowPad', v => '.items td { padding-top: ' + v + '; padding-bottom: ' + v + '; }') +
      rule('partyH', v => '.std .parties td { height: ' + v + '; } .classic .party { min-height: ' + v + '; }') +
      rule('signH', v => '.std .sign .sp { height: ' + v + '; } .classic .foot { min-height: calc(70pt + ' + v + '); }') +
      rule('gapHead', v => '.std .head { margin-bottom: ' + v + '; }') + rule('gapItems', v => '.std .items { margin-top: ' + v + '; }') +
      rule('gapTotals', v => '.std .foot.tot { margin-top: ' + v + '; }') + rule('gapGst', v => '.std .sect.sec-gst { margin-top: ' + v + '; }') +
      rule('gapWords', v => '.std .words { margin-top: ' + v + '; }') + rule('gapBank', v => '.std .foot:not(.tot) { margin-top: ' + v + '; }') +
      rule('gapTerms', v => '.std .terms { margin-top: ' + v + '; }');
    // An order of one's own: the item table takes its gap and padding here (the paginator makes a table per page),
    // and the Classic layout leaves out the sections that were taken out
    const list = sectionList(ps);
    if (list) {
      const has = (k) => list.some(x => x.k === k), it = list.find(x => x.k === 'items'), g = ptOf(it.gap), l = ptOf(it.pl), r = ptOf(it.pr);
      if (g || l || r) s += '.std table.items { ' + (g ? 'margin-top: ' + g + '; ' : '') + (l ? 'margin-left: ' + l + '; ' : '') + (l || r ? 'width: calc(100% - ' + (l || '0pt') + ' - ' + (r || '0pt') + '); ' : '') + '} ';
      if (!has('gst')) s += '.classic .sec-gst { display: none; } ';
      if (!has('words')) s += '.classic .row.words { display: none; } ';
      if (!has('bank')) s += '.classic .bank > * { visibility: hidden; } ';
      if (!has('cg')) s += '.classic .cg { display: none; } ';
    }
    // CSS of one's own goes into a <style> of the printed page: nothing that could close it or fetch from elsewhere
    const own = String(ps.css || '').replace(/</g, '').replace(/@import[^;]*;?/gi, '').replace(/url\s*\(/gi, 'none(').replace(/expression\s*\(/gi, 'none(').slice(0, 6000);
    return (s + own).trim();
  }

  /* The layout the company prints with. Its settings keep the layouts it has saved, printLayouts: [{ id, name,
     style }], and which of them is the default, printDefault (none = the standard layout). printStyle alone is
     what was kept before layouts had names. */
  function activeStyle() {
    const d = global.Settings ? Settings.doc() : {};
    if (Array.isArray(d.printLayouts)) { const l = d.printLayouts.find(x => x && x.id === d.printDefault); return l && l.style ? l.style : null; }
    return d.printStyle || null;
  }
  function html(inv, company, layout, paper) {
    if (+layout === 2) return thermal(inv, company, paper);
    const p = PAPERS[paper] && !PAPERS[paper].envelope && !PAPERS[paper].roll ? PAPERS[paper] : PAPERS.A4;
    // The company's own layout: of its settings (Settings > Print Layout), unless the caller hands one in (a preview)
    const ps = (company && company.printStyle) || activeStyle();
    return paged(fileName(company, inv.kind === 'challan' ? 'DC' : inv.kind === 'quotation' ? 'QTN' : '', inv.no), p, '12mm 10mm', withEDocs(inv, layout === 1 ? classic(inv, company, ps) : standard(inv, company, ps)), styleCss(ps));
  }
  // The IRN, the acknowledgement, the QR code and the e-way bill number of an invoice (edocs.js) go at the head of the
  // document: inside its top part, which is what the paginator keeps on the first page
  function withEDocs(inv, body) { const box = global.EDocs ? EDocs.printBlock(inv) : ''; return box ? body.replace('class="part top">', 'class="part top">' + box.replace(/\$/g, '$$$$')) : body; }
  // "Company Name_INV-0001": the company, then the document number (a kind such as DC or Envelope in between for the others);
  // the browser offers this as the PDF's file name
  function fileName(company, kind, no) {
    const co = String(company.name || '').replace(/[^A-Za-z0-9 ._-]/g, '').replace(/\s+/g, ' ').trim();
    return (co || 'BlitzBook') + '_' + (kind ? kind + '_' : '') + String(no || '').replace(/[^A-Za-z0-9._-]/g, '_');
  }

  /* An invoice document: the sheet size with no @page margin (so browsers add no header or footer of their
     own), the margins inside each .page, and the script that cuts the flow into pages (PAGINATE). */
  function paged(title, paper, margin, body, own) {
    const m = String(margin).trim().split(/\s+/), top = m[0], side = m[1] || m[0], bottom = m[2] || m[0];
    return '<!doctype html><html><head><meta charset="utf-8"><title>' + esc(title) + '</title><style>@page { size: ' + paper.w + 'mm ' + paper.h + 'mm; margin: 0; } body { margin: 0; }' + CSS +
      ' #flow { width: ' + paper.w + 'mm; box-sizing: border-box; padding: ' + top + ' ' + side + ' ' + bottom + '; } .page { width: ' + paper.w + 'mm; height: ' + (paper.h - 0.5) + 'mm; padding: ' + top + ' ' + side + ' ' + bottom + '; }' +
      (paper.scale && paper.scale !== 1 ? ' .zoom { zoom: ' + paper.scale + '; }' : '') + (own ? ' /* own */ ' + own : '') + '</style></head><body><div id="flow">' + body + '</div><script>(' + PAGINATE.toString() + ')();</script></body></html>';
  }

  // ------------------------------------------------------------ a report as a table (Excel's twin as a PDF)
  // headers / rows are text; opts.right = indexes of right-aligned (number) columns, opts.bold = row indexes in bold,
  // opts.total = one closing row, opts.widths = column widths. Laid out page by page like an invoice.
  // A paragraph of a report: plain words, with **a heading** in bold at its start
  function say(t) { return esc(String(t == null ? '' : t)).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'); }
  function table(title, subtitle, headers, rows, company, opts) {
    opts = opts || {};
    const right = new Set(opts.right || []), bold = new Set(opts.bold || []), widths = opts.widths || [];
    const d = new Date(), today = U.pad(d.getDate()) + '/' + U.pad(d.getMonth() + 1) + '/' + d.getFullYear();
    const cell = (v, i, tag) => '<' + tag + ' class="' + (right.has(i) ? 'r' : 'l') + '"' + (widths[i] ? ' style="width:' + widths[i] + '"' : '') + '>' + esc(v == null ? '' : String(v)) + '</' + tag + '>';
    const body = '<div class="doc std rep" data-title="' + esc(title.toUpperCase()) + '" data-nolabel="" data-no="" data-date="' + esc(today) + '" data-seller="' + esc(company.name) + '">' +
      '<div class="part top"><div class="title">' + esc(title.toUpperCase()) + '</div><div class="head"><div class="seller">' + logoImg(company) + '<div class="sname">' + esc(company.name) + '</div><div class="addr">' + nl2br(company.address) + '</div>' +
      (company.gstin ? '<div><b>GSTIN: ' + esc(company.gstin) + '</b></div>' : '') + '</div><div class="meta"><div><b>Date:</b><b>' + esc(today) + '</b></div></div></div>' +
      (subtitle ? '<div class="sub2">' + esc(subtitle) + '</div>' : '') +
      // opts.intro: paragraphs in words before the table (a covering note, the terms of a work order)
      (opts.intro || []).map(t => '<p class="say">' + say(t) + '</p>').join('') + '</div>' +
      '<table class="grid items"><thead><tr>' + headers.map((h, i) => cell(h, i, 'th')).join('') + '</tr></thead><tbody>' +
      rows.map((r, n) => '<tr' + (bold.has(n) ? ' class="b"' : '') + '>' + r.map((v, i) => cell(v, i, 'td')).join('') + '</tr>').join('') +
      (opts.total ? '<tr class="tot b">' + opts.total.map((v, i) => cell(v, i, 'td')).join('') + '</tr>' : '') + '</tbody></table>' +
      // opts.outro: paragraphs after the table; opts.sign: who signs, a column each
      '<div class="part tail">' + (opts.outro || []).map(t => '<p class="say">' + say(t) + '</p>').join('') +
      (opts.sign && opts.sign.length ? '<div class="signrow">' + opts.sign.map(x => '<div><div class="line"></div>' + esc(x) + '</div>').join('') + '</div>' : '') + '</div></div>';
    return paged(fileName(company, '', title.replace(/\s+/g, '_')), headers.length > 10 ? { w: 297, h: 210 } : PAPERS.A4, '12mm 10mm', body);
  }

  // ------------------------------------------------------------ envelope: sender top-left, buyer's postal address lower right
  function envelope(inv, company, paper) {
    const p = PAPERS[paper] || PAPERS.EnvDL, b = inv.buyer, lines = String(b.name || '').toUpperCase().split('\n').map(x => x.trim()).filter(Boolean);
    return page(fileName(company, 'Envelope', inv.no), p.css, '8mm 10mm', '<div class="env"><div class="from"><b>From: ' + esc(String(company.name || '').toUpperCase()) + '</b><div>' + nl2br(company.address) + '</div><div>Ph: ' + esc(company.phone) + (company.gstin ? '   GSTIN: ' + esc(company.gstin) : '') + '</div></div>' +
      '<div class="to"><div>To,</div><div class="nm">' + esc(lines[0] || '') + '</div>' + lines.slice(1).map(l => '<div>' + esc(l) + '</div>').join('') + '<div>' + esc(formatState(b.state)) + '</div>' +
      (b.phone ? '<div>Ph: ' + esc(b.phone) + '</div>' : '') + (b.gstin ? '<div>GSTIN: ' + esc(String(b.gstin).toUpperCase()) + '</div>' : '') + '</div>' +
      '<div class="ref">Ref: Invoice ' + esc(inv.no) + ' dated ' + esc(inv.date) + '</div><div class="pw env-pw"><a href="' + SITE + '">Powered by BlitzBook</a></div></div>');
  }

  // ------------------------------------------------------------ purchase record / quotation, in the invoice style
  function head(title, company, meta) {
    return '<div class="title">' + title + '</div><div class="head"><div class="seller">' + logoImg(company) + '<div class="sname">' + esc(company.name) + '</div><div class="addr">' + nl2br(company.address) + '</div>' +
      '<div><b>' + (company.gstin ? 'GSTIN: ' + esc(company.gstin) + '   ' : '') + (company.phone ? 'Phone: ' + esc(company.phone) : '') + '</b></div></div><div class="meta">' + meta.filter(Boolean).map(m => '<div><b>' + m[0] + '</b><' + (m[2] ? 'b' : 'span') + '>' + esc(m[1]) + '</' + (m[2] ? 'b' : 'span') + '></div>').join('') + '</div></div>';
  }
  function signBlock(company) { return '<div class="sign"><div><b>For ' + esc(company.name) + '</b></div>' + (company.signature ? '<img src="' + company.signature + '" alt="">' : '<div class="sp"></div>') + '<div>Authorised Signatory</div></div>'; }
  function purchase(p, company, paper) {
    const sheet = PAPERS[paper] || PAPERS.A4, quotation = p.kind === 'QTN', inter = num(p.igst) > 0;
    const body = '<div class="doc std">' + head(quotation ? 'QUOTATION' : 'PURCHASE RECORD', company, [[quotation ? 'Quotation No:' : 'Purchase No:', p.no, 1], ['Date:', p.date, 1], quotation ? null : ['Payment:', p.paidBy], p.rcm ? ['Reverse Charge:', 'Yes'] : null]) +
      '<table class="grid parties"><tr><th style="text-align:left">' + (quotation ? 'QUOTATION FROM / PARTY' : 'SUPPLIER') + '</th></tr><tr><td style="height:auto"><div class="pname">' + esc(String(p.supplier || '-').toUpperCase()) + '</div>' +
      (p.supplierGstin ? '<div>GSTIN: ' + esc(p.supplierGstin) + '</div>' : '') + (p.imp ? '<div><b>' + (p.imp === 'G' ? 'Import of goods' : 'Import of services') + '</b>' + (p.port ? ', port ' + esc(p.port) : '') + '</div>' : '') + (p.billNo ? '<div>' + (p.imp === 'G' ? 'Bill of Entry No: ' : 'Supplier Bill No: ') + esc(p.billNo) + (p.billDate ? ' dated ' + esc(p.billDate) : '') + '</div>' : '') + ownFields('purchase', p).map(x => '<div>' + esc(x[0]) + ': ' + esc(x[1]) + '</div>').join('') + (p.notes ? '<div>Notes: ' + esc(p.notes) + '</div>' : '') + '</td></tr></table>' +
      '<table class="grid items"><thead><tr>' + ['Sl', 'DESCRIPTION', 'HSN/SAC', 'Qty', 'Rate', 'GST%', 'Amount'].map(h => '<th>' + h + '</th>').join('') + '</tr></thead><tbody>' +
      p.items.map((it, n) => '<tr><td class="c">' + (n + 1) + '</td><td>' + esc(it.name) + (it.serial ? '<div style="font-size:8.5pt;color:#444">Serial / Batch No: ' + esc(it.serial) + '</div>' : '') + '</td><td class="c">' + esc(it.hsn) + '</td><td class="c">' + esc(fmtQty(it.qty)) + ' ' + esc(it.uqc || 'NOS') + '</td><td class="r">' + indianNumber(it.rate) + '</td><td class="c">' + esc(it.gst) + '%</td><td class="r">' + indianNumber(it.amount) + '</td></tr>').join('') + '</tbody></table>' +
      '<div class="foot"><div></div><div class="totals" style="flex:0 0 230pt">' + (p.imp === 'G' ? '<div><span><b>Assessable Value:</b></span><span>' + money(p.assessable) + '</span></div><div><span><b>Basic Customs Duty:</b></span><span>' + money(p.duty) + '</span></div><div><span><b>Social Welfare Surcharge:</b></span><span>' + money(p.sws) + '</span></div>' : '') + '<div><span><b>' + (p.imp === 'G' ? 'Value for IGST:' : 'Taxable Value:') + '</b></span><b>' + money(p.taxable) + '</b></div>' +
      (inter ? '<div><span><b>IGST:</b></span><span>' + money(p.igst) + '</span></div>' : '<div><span><b>CGST:</b></span><span>' + money(p.cgst) + '</span></div><div><span><b>SGST:</b></span><span>' + money(p.sgst) + '</span></div>') +
      (num(p.roundOff) ? '<div><span><b>Round Off:</b></span><span>' + (num(p.roundOff) > 0 ? '' : '- ') + money(Math.abs(num(p.roundOff))) + '</span></div>' : '') +
      '<div class="line"><span><b>' + (p.rcm ? 'Payable to Supplier:' : 'Total:') + '</b></span><b>' + money(p.total) + '</b></div></div></div>' +
      (p.rcm ? '<div class="note">GST of ' + money(p.gst) + ' payable under reverse charge by ' + esc(company.name) + '.</div>' : '') + (p.imp === 'G' ? '<div class="note">IGST of ' + money(p.igst) + ' and customs duty of ' + money(num(p.duty) + num(p.sws)) + ' paid at the customs on the bill of entry; they are part of the total.</div>' : '') +
      '<div class="sect words">Amount in Words: ' + esc(rupeesPaiseWords(num(p.total))) + '</div>' +
      (quotation ? '<div class="note" style="font-weight:normal">This quotation is valid for 30 days from the date above unless stated otherwise.</div>' : '') + signBlock(company) + POWERED + '</div>';
    return page(fileName(company, '', p.no), sheet.css, '12mm 10mm', body, sheet.scale);
  }

  // ------------------------------------------------------------ credit / debit note on A4
  function note(n, company) {
    // A note for goods returned lists them: the item, the quantity that came back and the rate it was billed at
    const lines = Array.isArray(n.items) ? n.items.filter(it => num(it.qty) > 0) : [];
    const credit = n.kind !== 'DN', rows = (lines.length ? lines.map(it => [esc(it.desc) + '<div style="font-size:8.5pt;color:#444">' + (credit ? 'Returned: ' : 'Returned to supplier: ') + esc(fmtQty(it.qty)) + ' ' + esc(it.uqc || '') + ' x ' + indianNumber(it.rate) + (it.hsn ? ' &nbsp; HSN/SAC ' + esc(it.hsn) : '') + '</div>', it.gst, it.taxable]) : [[credit ? 'Value of goods / services credited' : 'Value of goods / services debited', n.rate, n.taxable]]).concat(num(n.igst) > 0 || !U.region().split ? [['IGST', '', n.igst]] : [['CGST', '', n.cgst], ['SGST', '', n.sgst]]);
    const body = '<div class="doc std">' + head(credit ? 'CREDIT NOTE' : 'DEBIT NOTE', company, [['Note No:', n.no, 1], ['Date:', n.date, 1], [credit ? 'Against Invoice:' : 'Against Purchase:', n.ref || '-']]) +
      '<table class="grid parties"><tr><th style="text-align:left">' + (credit ? 'ISSUED TO (CUSTOMER)' : 'ISSUED TO (SUPPLIER)') + '</th></tr><tr><td style="height:auto"><div class="pname">' + esc(String(n.party || '').toUpperCase()) + '</div>' +
      (n.partyGstin ? '<div>GSTIN: ' + esc(n.partyGstin) + '</div>' : '') + (n.reason ? '<div>Reason: ' + esc(n.reason) + '</div>' : '') + '</td></tr></table>' +
      '<table class="grid items"><thead><tr><th>PARTICULARS</th><th style="width:80pt">GST %</th><th style="width:125pt">AMOUNT</th></tr></thead><tbody>' +
      rows.map(r => '<tr><td>' + r[0] + '</td><td class="c">' + (r[1] === '' ? '' : esc(r[1]) + '%') + '</td><td class="r">' + indianNumber(r[2]) + '</td></tr>').join('') +
      '<tr><td colspan="2" class="r"><b>TOTAL</b></td><td class="r"><b>' + money(n.total) + '</b></td></tr></tbody></table>' +
      '<div class="sect words">Amount in Words: ' + esc(rupeesPaiseWords(num(n.total))) + '</div>' +
      '<div>Settlement: ' + (n.settle === 'Credit' ? (credit ? "Adjusted against the customer's account" : "Adjusted against the supplier's account") : (credit ? 'Refunded by ' : 'Received back by ') + esc(n.settle)) + '</div>' + signBlock(company) + POWERED + '</div>';
    return page(fileName(company, '', n.no), PAPERS.A4.css, '12mm 10mm', body);
  }

  /* One printable page set. The sheet has no @page margin, which is what stops browsers printing their own
     header and footer (title, date, "about:srcdoc", page numbers) on the PDF; the margins come from the
     sheet table instead, whose header and footer rows repeat on every printed page. The title is what
     "Save as PDF" suggests as the file name. */
  function page(title, size, margin, body, scale) {
    const m = String(margin).trim().split(/\s+/), top = m[0], side = m[1] || m[0], bottom = m[2] || m[0];
    return '<!doctype html><html><head><meta charset="utf-8"><title>' + esc(title) + '</title><style>@page { size: ' + size + '; margin: 0; } body { padding: 0 ' + side + '; }' + CSS +
      ' .sheet .mt { height: ' + top + '; } .sheet .mb { height: ' + bottom + '; } .env { height: calc(100vh - ' + top + ' - ' + bottom + '); }' + (scale && scale !== 1 ? ' .sheet .doc, .sheet .env { zoom: ' + scale + '; }' : '') + '</style></head><body>' +
      '<table class="sheet"><thead><tr><td><div class="mt"></div></td></tr></thead><tbody><tr><td>' + body + '</td></tr></tbody><tfoot><tr><td><div class="mb"></div></td></tr></tfoot></table></body></html>';
  }

  /* What the browser prints as the page title when its own header is switched on (and what a PDF viewer shows as
     the document title): the document number and date, e.g. "Invoice 0001 - 03/10/2026", read from the
     document's data attributes, never the portal's own title line. */
  function printLabel(src) {
    const un = (s) => String(s || '').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
    const at = (n) => { const m = new RegExp(' data-' + n + '="([^"]*)"').exec(src); return m ? un(m[1]) : ''; };
    const no = at('no'), date = at('date'), label = at('nolabel').replace(/\s*#$/, '');
    if (no) return (label ? label + ' ' : '') + no + ' - ' + date;
    if (at('title')) return titleCase(at('title')) + (date ? ' - ' + date : '');
    const t = /<title>([^<]*)<\/title>/.exec(src); return t ? un(t[1]) : 'Document';
  }
  /* A paper of the Training screens, and whatever a student login opens: marked across every page FOR TRAINING AND EDUCATIONAL PURPOSE ONLY,
     with what it is and who answers for its misuse at the foot. */
  const DISCLAIMER = 'TRAINING SAMPLE ONLY. Not an official document and not from an official portal: for training and educational purpose only. Anyone who misuses it is personally liable.';
  function sample(src) {
    const mark = '<style>.trn-wm{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:99999}.trn-wm b{font:bold 6.4vw Arial,sans-serif;color:rgba(200,0,0,.17);transform:rotate(-30deg);white-space:nowrap;text-align:center;line-height:1.2}.trn-wf{position:fixed;left:0;right:0;bottom:0;text-align:center;font:bold 7.5pt Arial,sans-serif;color:#b00;background:#fff;pointer-events:none;z-index:99999}.trn-wm b,.trn-wf{-webkit-print-color-adjust:exact;print-color-adjust:exact}</style><div class="trn-wm"><b>FOR TRAINING AND<br>EDUCATIONAL PURPOSE ONLY</b></div><div class="trn-wf">' + DISCLAIMER + '</div>';
    const at = String(src).lastIndexOf('</body>'); return at < 0 ? src + mark : src.slice(0, at) + mark + src.slice(at);
  }
  // Sends a finished document to the browser's print dialog (inside the iOS app: to the app, which shares it as a PDF)
  function show(src) {
    // A company of another country: the document in that country's words (VAT, TRN, the currency sign; region.js)
    if (global.Region) src = Region.html(src);
    const stu = !!(global.App && App.student && App.student());
    if (stu || (global.App && App.current && App.current.route === 'training')) src = sample(src);
    // A student sees it on the screen: nothing is printed or saved
    // (and the browser's own print of that frame comes out empty)
    if (stu) { src = String(src).replace(/<\/head>|$/, (m) => '<style>@media print{html,body{display:none!important}}</style>' + m);
      const bg = UI.modal({ title: 'Training sample: ' + printLabel(src), wide: true, body: '<iframe id="stuView" title="Training sample" style="width:100%;height:68vh;border:1px solid var(--border);border-radius:8px;background:#fff"></iframe>', buttons: [{ label: 'Close', cls: 'green' }] }); bg.querySelector('#stuView').srcdoc = src; return; }
    if (global.Native && Native.shell) { const m = /<title>([^<]*)<\/title>/.exec(src); if (Native.post('print', { title: m ? m[1] : 'Document', html: src })) return; }
    let f = document.getElementById('printFrame');
    if (!f) { f = document.createElement('iframe'); f.id = 'printFrame'; f.title = 'Print'; f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;'; document.body.appendChild(f); }
    f.onload = () => {
      // Fonts and images must be in before the preview is built, or the first print comes out with the fallback font.
      // While the print dialog is up the portal's title is the document number and date (the browser's header line).
      const w = f.contentWindow, was = document.title, label = printLabel(src);
      const go = () => { document.title = label; try { w.focus(); w.print(); } catch (e) { const t = window.open('', '_blank'); t.document.write(src); t.document.close(); t.print(); } document.title = was; };
      if (w.document.fonts && w.document.fonts.ready) w.document.fonts.ready.then(go, go); else go();
    };
    f.srcdoc = src;
  }
  function open(inv, company, layout, paper) { show(html(inv, company, layout, paper)); }
  /* Two paged documents as one (an invoice and its annexure): the second's flow goes after the first's, and the
     paginator lays each out in turn. '' when either is not a paged document (the thermal receipt). */
  function join(a, b) {
    const open = '<div id="flow">', close = '</div><script>(', i = String(b).indexOf(open), j = String(b).lastIndexOf(close), k = String(a).lastIndexOf(close);
    if (i < 0 || j < i || k < 0 || String(a).indexOf(open) < 0) return '';
    return a.slice(0, k) + b.slice(i + open.length, j) + a.slice(k);
  }
  function preview(inv, company, layout, paper) { return html(inv, company, layout, paper); }

  // ------------------------------------------------------------ receipt / payment voucher on A4
  function voucher(v, company) {
    // amount = what the voucher settles on the party's account; tds = the part of it that was held back as TDS (money.js), cash = the money that moved
    const receipt = v.vtype !== 'payment', amount = v.lines.filter(l => l.side === 'Dr').reduce((s, l) => s + num(l.amount), 0);
    const tds = global.Money ? Money.tdsOf(v) : 0, cash = U.round2(amount - tds), tdsText = tds > 0 ? 'TDS deducted' + (receipt ? ' by the customer' : '') + (v.tds && v.tds.section ? ' under section ' + (global.Ledger ? Ledger.tdsSection(v.tds.section, v.date) : v.tds.section) : '') + (v.tds && num(v.tds.rate) ? ' @ ' + U.fmtQty(num(v.tds.rate)) + '%' : '') + (v.tds && num(v.tds.base) ? ' on ' + money(num(v.tds.base)) : '') : '';
    // The invoices the money is knocked off against (one for an older receipt), and the customer's details from the first
    const alloc = receipt && Array.isArray(v.alloc) && v.alloc.length ? v.alloc : (receipt && v.ref ? [{ no: String(v.ref).trim(), amount }] : []);
    const firstNo = alloc.length ? alloc[0].no : '';
    const inv = firstNo && global.Store ? Store.list('invoices').find(i => i.kind === 'invoice' && i.no === firstNo) : null;
    const dues = global.Biz && alloc.length > 1 ? new Map(Biz.outstanding().all.map(r => [r.no, r])) : null;
    const allocRows = alloc.length > 1 ? alloc.map(a => { const r = dues.get(a.no); return '<tr><td>Invoice ' + esc(a.no) + (r ? ' dated ' + esc(r.date) + ', total ' + money(r.total) + ', balance due ' + money(r.balance) : '') + '</td><td class="r">' + indianNumber(num(a.amount)) + '</td></tr>'; }).join('') : '';
    const onAccount = U.round2(amount - alloc.reduce((s, a) => s + num(a.amount), 0));
    const total = inv ? num(inv.totals.rounded) || num(inv.totals.grand) : 0;
    const got = inv && inv.payment === 'Credit' && global.Store ? Store.list('journal').filter(j => j.vtype === 'receipt' && String(j.ref || '').trim() === inv.no && j.id !== v.id).reduce((s, j) => s + (j.lines || []).filter(l => l.side === 'Dr').reduce((t, l) => t + num(l.amount), 0), 0) + amount : total;
    const cn = inv && global.Store ? Store.list('notes').filter(n => n.kind === 'CN' && n.settle === 'Credit' && String(n.ref || '').trim() === inv.no).reduce((s, n) => s + num(n.total), 0) : 0;
    const due = inv ? Math.max(0, U.round2(total - got - cn)) : 0;
    const who = inv ? partyLines(inv.buyer) : [];
    const body = '<div class="doc std">' + head(receipt ? 'RECEIPT' : 'PAYMENT VOUCHER', company, [[(receipt ? 'Receipt' : 'Voucher') + ' No:', v.no || '-', 1], ['Date:', v.date, 1], alloc.length || v.ref ? [receipt ? (alloc.length > 1 ? 'Against Invoices:' : 'Against Invoice:') : 'Against Bill:', alloc.length ? alloc.map(a => a.no).join(', ') : v.ref] : null, ['Mode:', v.mode || 'Bank Transfer']]) +
      '<table class="grid parties"><tr><th style="text-align:left">' + (receipt ? 'RECEIVED FROM' : 'PAID TO') + '</th></tr><tr><td style="height:auto"><div class="pname">' + esc(String(v.party || '').toUpperCase()) + '</div>' +
      who.slice(1).map(s => '<div>' + esc(s.toUpperCase()) + '</div>').join('') + (inv && inv.buyer.gstin ? '<div><b>GSTIN: ' + esc(inv.buyer.gstin.toUpperCase()) + '</b></div>' : '') + (inv && inv.buyer.phone ? '<div>Ph: ' + esc(inv.buyer.phone) + '</div>' : '') +
      (v.narration ? '<div>' + esc(v.narration) + '</div>' : '') + '</td></tr></table>' +
      '<table class="grid items"><thead><tr><th>PARTICULARS</th><th style="width:125pt">AMOUNT</th></tr></thead><tbody><tr><td>' + (receipt ? 'Amount received' : 'Amount paid') + ' by ' + esc(v.mode || 'Bank Transfer') + (v.bankRef ? ' (ref ' + esc(v.bankRef) + ')' : '') + (alloc.length === 1 ? ' against ' + esc(alloc[0].no) : alloc.length ? ', knocked off against the invoices below' : v.ref ? ' against ' + esc(v.ref) : '') + '</td><td class="r">' + indianNumber(cash) + '</td></tr>' + (tds > 0 ? '<tr><td>' + esc(tdsText) + '</td><td class="r">' + indianNumber(tds) + '</td></tr>' : '') + allocRows +
      (alloc.length > 1 && onAccount > 0.005 ? '<tr><td>Kept on account of ' + esc(v.party) + '</td><td class="r">' + indianNumber(onAccount) + '</td></tr>' : '') +
      '<tr><td class="r"><b>' + (tds > 0 ? 'TOTAL SETTLED' : 'TOTAL') + '</b></td><td class="r"><b>' + money(amount) + '</b></td></tr></tbody></table>' +
      '<div class="sect words">' + (tds > 0 ? 'Amount ' + (receipt ? 'Received' : 'Paid') : 'Amount') + ' in Words: ' + esc(rupeesPaiseWords(cash)) + '</div>' +
      (inv && alloc.length === 1 ? '<div class="sect">Invoice ' + esc(inv.no) + ' dated ' + esc(inv.date) + ': total ' + money(total) + (inv.payment === 'Credit' ? ', received ' + money(got) + (cn ? ', credit notes ' + money(cn) : '') + ', <b>balance due ' + money(due) + '</b>' : ', paid in full at the time of sale') + '</div>' : '') +
      (receipt ? '<div class="note" style="font-weight:normal">Received with thanks. Subject to realisation of cheque / transfer where applicable.</div>' : '') + signBlock(company) + POWERED + '</div>';
    return page(fileName(company, '', v.no || ''), PAPERS.A4.css, '12mm 10mm', body);
  }

  global.Print = { sample, DISCLAIMER, staffGroups, PAPERS, SHEETS, ROLLS, LAYOUTS, SITE, STYLE_SIZES, SECTIONS, EXTRAS, FIELDS, sectionList, sectionPlace, styleCss, activeStyle, html, open, join, show, preview, docTitle, envelope, purchase, po, thermal, note, voucher, table, page, head, signBlock, POWERED };
})(window);
