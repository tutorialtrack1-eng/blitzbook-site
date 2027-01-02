/* BlitzBook web portal - the Android app's data layout. The app keeps its books in SQLite tables; the portal keeps
   nested documents. This file converts both ways, one record at a time, and is used for two things:
     - sync: every record travels as the app's row (keyed "inv:<no>", "item:<name>", "contact:<id>" ...)
     - backup files: Export writes the app's table layout, so the file restores in the app and in the portal.
   Column names are the ones in DatabaseHelper.java / Ledger.java. */
(function (global) {
  'use strict';
  const { num, round2 } = U;
  const s = (v) => v == null ? '' : String(v);
  const b01 = (v) => v ? 1 : 0;
  const lower = (v) => s(v).trim().toLowerCase();
  // SQLite NULLs are simply left out of a row
  const clean = (o) => { Object.keys(o).forEach(k => { if (o[k] == null) delete o[k]; }); return o; };
  const PUR_KIND = { PUR: 'Purchase', QTN: 'Quotation', STK: 'Stock' };
  const NOTE_KIND = { CN: 'Credit Note', DN: 'Debit Note' };

  function sellerCode() { const g = s(Store.company().gstin).trim(); return /^\d{2}/.test(g) ? g.slice(0, 2) : '37'; }
  function isInter(gstin) { if (!U.region().split) return true; const g = s(gstin).trim(); return /^\d{2}/.test(g) && g.slice(0, 2) !== sellerCode(); }
  function split(gst, inter) { return inter ? [0, 0, gst] : [gst / 2, gst / 2, 0]; }
  // One unpaid bill an opening voucher carries forward: side 'recv' = a sales invoice the customer still owes, 'pay' = a purchase bill still owed to the supplier
  function billRow(b) { return { no: s(b && b.no).trim(), date: s(b && b.date), party: s(b && b.party).trim(), amount: num(b && b.amount), side: b && b.side === 'pay' ? 'pay' : 'recv' }; }
  // The portal-only parts of an invoice: a row that does not carry them (the app, an older portal) leaves what is here
  function invExtras(r, old) {
    const o = {};
    if (r.cf !== undefined) { const p = parseExtra(r.cf); o.cf = p.v && typeof p.v === 'object' ? p.v : undefined; o.cfManual = Array.isArray(p.m) && p.m.length ? p.m : undefined; }
    // From a row that carries it; a row from the app (which has no such column) leaves what this device knew
    const SRC = ['rentalTenancy', 'rentalMonth', 'hotelStay', 'project', 'projectBill', 'projectUnit', 'projectStage'];
    if (r.src !== undefined) { const p = parseExtra(r.src); SRC.forEach(k => { o[k] = p[k] ? s(p[k]) : undefined; }); } else if (old) SRC.forEach(k => { if (old[k]) o[k] = old[k]; });
    if (r.edocs !== undefined) { const p = parseExtra(r.edocs); ['einv', 'ewb', 'trans', 'skip'].forEach(k => { o[k] = p[k] && typeof p[k] === 'object' ? p[k] : undefined; }); }
    return o;
  }
  function parseExtra(v) { if (v && typeof v === 'object') return v; try { const o = JSON.parse(s(v) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }

  const termsKnown = (c) => c.termsSet === true || !!s(c.terms).trim() || c.termsOn === false || (c.creditDays !== undefined && num(c.creditDays) !== 30);
  // ------------------------------------------------------------ portal document -> app row
  const row = {
    company(c) {
      return clean({ company_name: c.name, gstin: c.gstin, address: c.address, phone: c.phone, email: c.email, bank_name: c.bankName, account_no: c.bankAccountNo,
        ifsc_code: c.bankIfsc, branch_name: c.bankBranch, account_holder: c.bankHolder, gst_reg_type: c.gstType, invoice_format: c.invoiceFormat, line_of_activity: c.activity, activity_sub: c.activitySub || '', service_type: c.serviceType || '', signature: c.signature || '', logo: c.logo || '', logo_size: c.logoSize || '', pin_code: s(c.pin), web_sub: c.webSub ? '1' : '',
        // The financial year the books begin from, once chosen (left out until then, as in the app)
        fy_start: c.fyStart ? String(c.fyStart) : null, fy_month: c.fyStart ? U.fyMonthOf(c.fyMonth) : null,
        // The day the books begin, when it is not the first day of that financial year
        books_from: U.dateMs(c.booksFrom) ? s(c.booksFrom) : null,
        // The last day of the books of a company that keeps the earlier years of a split (split.js)
        books_to: U.dateMs(c.booksTo) ? s(c.booksTo) : null,
        // The further bank accounts (the first is the columns above), as JSON text
        bank_accounts: JSON.stringify(Array.isArray(c.banks) ? c.banks : []),
        // The CIN details and the other addresses of the company (app.js Company.edit), the addresses as JSON text
        cin: s(c.cin), inc_date: s(c.incDate), addresses: JSON.stringify(Array.isArray(c.addresses) ? c.addresses : []),
        // The country the books are kept in (left out until one is chosen, as before), the company's state there and its own tax rates
        country: c.country ? s(c.country) : null, home_state: c.homeState ? s(c.homeState) : null, tax_rates: c.taxRates ? s(c.taxRates) : null,
        // The invoice terms, whether a new invoice includes them, and the credit period: sent once they are other than
        // what a new company starts with, or were changed (termsSet), so that a browser that never had them set does
        // not send blanks over the ones typed on another device. The phone app keeps no such fields (healCompany)
        terms: termsKnown(c) ? s(c.terms) : null, terms_on: termsKnown(c) ? (c.termsOn === false ? '0' : '1') : null, credit_days: termsKnown(c) ? s(num(c.creditDays)) : null });
    },
    item(i) {
      return clean({ item_name: s(i.name).trim(), hsn: s(i.hsn), gst_rate: s(i.gst == null || i.gst === '' ? U.defaultRate() : i.gst), rate: i.rate === '' || i.rate == null ? null : num(i.rate),
        category: s(i.category), hidden: b01(i.hidden), item_code: s(i.code),
        // The company's own fields of an item (Settings > Custom Fields; portal only), as JSON text
        cf: i.cf && Object.keys(i.cf).length ? JSON.stringify(i.cf) : null });
    },
    account(a) { return { name: s(a.name).trim(), nature: s(a.nature) }; },
    contact(c) {
      // contact_no (CUST-0001 / SUPP-0001) and the own columns (extra) are the portal's; the app keeps the columns it has
      return { name: s(c.name), address: s(c.address), phone: s(c.phone), gstin: s(c.gstin), state: s(c.state), email: s(c.email), type: c.type || 'Customer', pin_code: s(c.pin), contact_no: s(c.no), extra: JSON.stringify(c.extra || {}), addresses: JSON.stringify(Array.isArray(c.addresses) ? c.addresses : []),
        // The sales people the customer is assigned to: their mobile numbers or emails, commas between
        assigned_to: (Array.isArray(c.assignedTo) ? c.assignedTo : []).join(','),
        tds_applicable: b01(c.tds), tds_section: c.tds ? s(c.tdsSection) : '', tds_rate: c.tds ? num(c.tdsRate) : 0 };
    },
    invoice(i) {
      const o = i.other || {}, t = i.totals || {}, b = i.buyer || {}, c = i.sameShip ? b : (i.consignee || {}), rcm = !!i.rcm;
      // uid: what tells this invoice from another one given the same number elsewhere; an invoice from before it has none
      /* Who made and who last changed the invoice, and when; the chassis / serial numbers sold on each line (inventory.js,
         Production & QC), a list a line. Both portal only, as JSON text, and only on an invoice that has them: a row
         that never had them stays as it was, so nothing is sent again for the invoices of before. An invoice saved
         here since (it says by whom) always says what its lines hold, so that numbers taken off it go everywhere. */
      const hasSer = (i.items || []).some(it => Array.isArray(it.serials) && it.serials.length), by = i.createdBy || i.updatedBy;
      const more = {}; if (by) more.edit = JSON.stringify(clean({ ca: i.createdAt || null, cb: i.createdBy || null, ua: i.updatedAt || null, ub: i.updatedBy || null }));
      if (hasSer || by) more.serials = hasSer ? JSON.stringify((i.items || []).map(it => Array.isArray(it.serials) && it.serials.length ? it.serials.map(s) : null)) : '';
      return Object.assign(s(i.uid) ? { uid: s(i.uid) } : {}, more, { invoice_no: s(i.no).trim(), date: s(i.date), payment_mode: s(i.payment),
        buyer_name_addr: s(b.name), buyer_phone: s(b.phone), buyer_email: s(b.email), buyer_gstin: s(b.gstin), buyer_state: s(b.state),
        same_as_billing: b01(i.sameShip), consignee_name_addr: s(c.name), consignee_phone: s(c.phone), consignee_email: s(c.email), consignee_gstin: s(c.gstin), consignee_state: s(c.state),
        destination: s(o.destination), vehicle: s(o.vehicleType), vehicle_number: s(o.vehicleNo),
        others_checked: b01(o.transporter || o.deliveryNote || o.orderNo || o.orderDate || o.reference || o.info),
        transporter: s(o.transporter), delivery_challan: s(o.deliveryNote), order_no: s(o.orderNo), order_date: s(o.orderDate), ref_no: s(o.reference), additional_info: s(o.info),
        // Consignment details of a transporter's invoice (LR = lorry receipt / consignment note)
        lr_no: s(o.lrNo), lr_date: s(o.lrDate), origin: s(o.origin), goods_desc: s(o.goods),
        // A restaurant's table and steward
        table_no: s(o.table), steward: s(o.steward), pax: s(o.pax),
        // Under reverse charge nothing is collected, so the app's sales register records no GST
        taxable_value: num(t.taxable), cgst: rcm ? 0 : num(t.cgst), sgst: rcm ? 0 : num(t.sgst), igst: rcm ? 0 : num(t.igst),
        // Whether the invoice carries GST, settled when it was made (Biz.invGst); portal only
        gst_on: typeof i.gstOn === 'boolean' ? b01(i.gstOn) : undefined,
        grand_total: num(t.grand), rounded_total: num(t.rounded), amount_words: s(t.words), rcm: b01(rcm),
        // Payment due date and the terms & conditions printed on this invoice (blank when not included)
        due_date: s(i.dueDate), terms: i.termsOn ? s(i.terms) : '',
        // The bank account printed on the invoice: its account number, blank = the company's main account
        bank_ac: s(i.bankAc),
        // A manpower and staffing invoice (portal only): the sheet's settings and, line by line, what the columns of an
        // invoice line do not hold (employee ID, designation, overtime, advance), as JSON text. The app does not know the column.
        // The currency and the exchange rate of the invoice (portal only), as JSON text
        fx: i.fx && i.fx.code ? JSON.stringify({ code: s(i.fx.code), rate: num(i.fx.rate) }) : '',
        // The company's own fields (Settings > Custom Fields) and which of them were typed over their auto-fill rule
        cf: (i.cf && Object.keys(i.cf).length) || (i.cfManual && i.cfManual.length) ? JSON.stringify({ v: i.cf || {}, m: i.cfManual || [] }) : '',
        // The e-invoice (IRN, acknowledgement, signed QR), the e-way bill, its transport details and what was marked as not needed (edocs.js)
        // with the PIN codes of the buyer and of the consignee (pins: b, c), which the app's columns do not hold
        edocs: i.einv || i.ewb || i.trans || i.skip || s(b.pin) || (!i.sameShip && s(c.pin)) ? JSON.stringify(clean({ einv: i.einv || null, ewb: i.ewb || null, trans: i.trans || null, skip: i.skip || null, pins: s(b.pin) || (!i.sameShip && s(c.pin)) ? { b: s(b.pin), c: i.sameShip ? '' : s(c.pin) } : null })) : '',
        // What the invoice was made from (rental.js, hotel.js, projects.js): the tenancy and month, the stay, the project with its bill or unit and stage
        src: i.rentalTenancy || i.hotelStay || i.project ? JSON.stringify({ rentalTenancy: i.rentalTenancy || undefined, rentalMonth: i.rentalMonth || undefined, hotelStay: i.hotelStay || undefined, project: i.project || undefined, projectBill: i.projectBill || undefined, projectUnit: i.projectUnit || undefined, projectStage: i.projectStage || undefined }) : '',
        staff: i.staff ? JSON.stringify({ h: i.staff, rows: (i.items || []).map(it => it.staff ? { s: it.staff } : it.auto ? { a: it.auto } : null) }) : '',
        items: (i.items || []).map((it, n) => ({ sl_no: n + 1, particulars: s(it.desc), hsn: s(it.hsn), gst_rate: s(it.gst), qty: num(it.qty), uqc: s(it.uqc) || 'NOS', rate: num(it.rate), amount: num(it.taxable),
          sub_serial_no: s(it.subSerial), sub_description: s(it.subDesc), sub_other_info: s(it.subInfo) })) });
    },
    // A delivery challan is an invoice-shaped document of its own: challan_no is its number, invoice_no the invoice
    // it was turned into (blank while it is open)
    challan(d) { const r = row.invoice(d); r.challan_no = r.invoice_no; r.invoice_no = s(d.invoiceNo); return r; },
    expense(e) {
      const gst = num(e.gst), sp = e.cgst == null ? split(gst, isInter(e.vendorGstin)) : [num(e.cgst), num(e.sgst), num(e.igst)];
      // doc_no: the expense's number (EXP-0001), sent once it has one; the app numbers the ones that arrive without
      return Object.assign({ date: s(e.date), category: s(e.category), description: s(e.description), amount: num(e.amount), payment_mode: s(e.paidBy) || 'Cash',
        taxable: num(e.taxable), gst_rate: s(e.rate || '0'), gst, cgst: sp[0], sgst: sp[1], igst: sp[2], rcm: b01(e.rcm), vendor_gstin: s(e.vendorGstin) }, s(e.no).trim() ? { doc_no: s(e.no).trim() } : {});
    },
    purchase(p) {
      return { doc_no: s(p.no), kind: PUR_KIND[p.kind] || 'Purchase', date: s(p.date), supplier: s(p.supplier), supplier_gstin: s(p.supplierGstin), payment_mode: s(p.paidBy) || 'Cash', notes: s(p.notes),
        // The supplier's own bill number and date (Tax Reconciliation) and the company's own fields; portal only
        // (with them, in the same text: the round off of the bill, ro, and the serial / batch numbers of its lines, sn)
        bill_no: s(p.billNo), bill_date: s(p.billDate), cf: (() => { const sn = (p.items || []).map(it => s(it.serial)), ro = num(p.roundOff), own = (p.cf && Object.keys(p.cf).length) || (p.cfManual && p.cfManual.length);
          const im = p.imp === 'G' ? ['G', num(p.duty), num(p.sws), s(p.port)] : p.imp === 'S' ? ['S'] : null;   // (an import: its kind, the customs duty, the surcharge, the port)
          return own || ro || sn.some(Boolean) || im ? JSON.stringify(Object.assign({ v: p.cf || {}, m: p.cfManual || [] }, ro ? { ro } : {}, sn.some(Boolean) ? { sn } : {}, im ? { im } : {})) : ''; })(),
        taxable: num(p.taxable), gst: num(p.gst), total: num(p.total), rcm: b01(p.rcm), cgst: num(p.cgst), sgst: num(p.sgst), igst: num(p.igst), inclusive: b01(p.inclusive), tds_rate: num(p.tdsRate), tds: num(p.tds),
        items: (p.items || []).map(it => ({ item_name: s(it.name), hsn: s(it.hsn), qty: num(it.qty), uqc: s(it.uqc) || 'NOS', rate: num(it.rate), gst_rate: s(it.gst || '0'), amount: num(it.amount), is_stock: b01(it.stock) })) };
    },
    note(n) {
      return { kind: NOTE_KIND[n.kind] || 'Credit Note', note_no: s(n.no), date: s(n.date), party: s(n.party), party_gstin: s(n.partyGstin), ref_no: s(n.ref), reason: s(n.reason),
        taxable: num(n.taxable), gst_rate: s(n.rate || '0'), cgst: num(n.cgst), sgst: num(n.sgst), igst: num(n.igst), total: num(n.total), settlement: s(n.settle) || 'Credit',
        // The items returned and whether they move the stock (portal only), as JSON text
        lines: Array.isArray(n.items) && n.items.length ? JSON.stringify({ l: n.items, s: n.restock !== false }) : '' };
    },
    // Receipts and payments are journal vouchers with a few more columns; a plain entry carries none of them
    journal(j) {
      const kind = j.vtype === 'receipt' ? 'Receipt' : j.vtype === 'payment' ? 'Payment' : '';
      // alloc: the invoices a receipt is knocked off against, [{no, amount}] as JSON text (the app keeps it as a column)
      return clean({ date: s(j.date), narration: s(j.narration), kind: kind || null, doc_no: kind ? s(j.no) : (s(j.no).trim() || null), party: kind ? s(j.party) : null, ref_no: kind ? s(j.ref) : null, mode: kind ? s(j.mode) : null, bank_ref: kind ? s(j.bankRef) : null,
        alloc: kind && Array.isArray(j.alloc) && j.alloc.length ? JSON.stringify(j.alloc.map(a => ({ no: s(a.no).trim(), amount: num(a.amount) }))) : null,
        // tds: the working of the TDS on a receipt or a payment (money.js), {section, rate, base, amount} as JSON text; the amount itself is in the lines
        tds: kind && j.tds && num(j.tds.amount) > 0 ? JSON.stringify({ section: s(j.tds.section), rate: num(j.tds.rate), base: num(j.tds.base), amount: num(j.tds.amount) }) : null,
        // bills: the unpaid bills an opening voucher carries forward (split.js), [{no, date, party, amount, side}] as JSON
        // text (the app keeps it as a column), so receipts and payments of the new year knock off against them
        bills: !kind && Array.isArray(j.bills) && j.bills.length ? JSON.stringify(j.bills.map(billRow)) : null,
        lines: (j.lines || []).map(l => ({ account: s(l.account), side: l.side === 'Cr' ? 'Cr' : 'Dr', amount: num(l.amount) })) });
    },
    employee(e) { return JSON.parse(JSON.stringify(e)); },
    procure(p) { return JSON.parse(JSON.stringify(p)); },
    bank(p) { return JSON.parse(JSON.stringify(p)); },
    inventory(p) { return JSON.parse(JSON.stringify(p)); },
    manpower(p) { return JSON.parse(JSON.stringify(p)); },
    stay(p) { return JSON.parse(JSON.stringify(p)); },
    tenancy(p) { return JSON.parse(JSON.stringify(p)); },
    // A banquet booking (banquet.js) and a restaurant order with its KOTs (restaurant.js): kept whole
    banquet(p) { return JSON.parse(JSON.stringify(p)); },
    order(p) { return JSON.parse(JSON.stringify(p)); },
    project(p) { return JSON.parse(JSON.stringify(p)); },
    // The records of the company's own objects and its saved reports (objects.js, builder.js): kept whole
    cobj(p) { return JSON.parse(JSON.stringify(p)); },
    // A ticket of the company's helpdesk (helpdesk.js): kept whole
    ticket(p) { return JSON.parse(JSON.stringify(p)); },
    hk(p) { return JSON.parse(JSON.stringify(p)); },
    attendance(a) { return JSON.parse(JSON.stringify(a)); },
    clock(c) { return JSON.parse(JSON.stringify(c)); },
    timesheet(t) { return JSON.parse(JSON.stringify(t)); },
    reimbursement(r) { return JSON.parse(JSON.stringify(r)); },
    payroll(p) { return JSON.parse(JSON.stringify(p)); },
    sub(x) { return { registered_at: num(x.registered_at), valid_until: num(x.valid_until), used_codes: (x.used_codes || []).slice().sort(), inv_quota: num(x.inv_quota), inv_used: num(x.inv_used), inv_until: num(x.inv_until), yearly_until: num(x.yearly_until), full_until: num(x.full_until) }; }
  };

  // ------------------------------------------------------------ app row -> portal document (old = the record already here, if any)
  const doc = {
    company(r, old) {
      const act = s(r.line_of_activity);
      return Object.assign({}, old, { name: s(r.company_name), gstin: s(r.gstin), address: s(r.address), phone: s(r.phone), email: s(r.email),
        bankName: s(r.bank_name), bankAccountNo: s(r.account_no), bankIfsc: s(r.ifsc_code), bankBranch: s(r.branch_name), bankHolder: s(r.account_holder),
        gstType: s(r.gst_reg_type) || (s(r.gstin).trim() ? 'Regular' : 'Unregistered'), invoiceFormat: s(r.invoice_format).includes('#') ? s(r.invoice_format) : U.DEFAULT_INVOICE_FORMAT,
        activity: act && !act.startsWith('Select') ? act : 'General', signature: r.signature === undefined && old ? s(old.signature) : s(r.signature),
        // Fields an older app does not send stay as they are here
        activitySub: r.activity_sub === undefined && old ? s(old.activitySub) : s(r.activity_sub), serviceType: r.service_type === undefined && old ? s(old.serviceType) : s(r.service_type), logo: r.logo === undefined && old ? s(old.logo) : s(r.logo), logoSize: r.logo_size === undefined && old ? s(old.logoSize) : s(r.logo_size), pin: r.pin_code === undefined && old ? s(old.pin) : s(r.pin_code), webSub: r.web_sub === undefined && old ? !!old.webSub : !!r.web_sub && r.web_sub !== '0',
        // (an app that does not know the CIN details and the other addresses yet leaves them as they are here)
        cin: r.cin === undefined && old ? s(old.cin) : s(r.cin), incDate: r.inc_date === undefined && old ? s(old.incDate) : s(r.inc_date),
        addresses: r.addresses === undefined ? (old && Array.isArray(old.addresses) ? old.addresses : []) : (() => { try { const a = typeof r.addresses === 'string' ? JSON.parse(r.addresses || '[]') : r.addresses; return Array.isArray(a) ? a : []; } catch (e) { return []; } })(),
        fyMonth: r.fy_month == null || r.fy_month === '' ? (old && old.fyMonth ? U.fyMonthOf(old.fyMonth) : 4) : U.fyMonthOf(r.fy_month),
        // A record written by an app that does not know the field yet leaves the year chosen here as it is
        fyStart: s(r.fy_start).trim() || (old && old.fyStart ? s(old.fyStart) : ''),
        booksFrom: s(r.books_from).trim() || (old && old.booksFrom ? s(old.booksFrom) : ''),
        booksTo: s(r.books_to).trim() || (old && old.booksTo ? s(old.booksTo) : ''),
        country: r.country == null ? ((old && old.country) || '') : s(r.country), homeState: r.home_state == null ? ((old && old.homeState) || '') : s(r.home_state), taxRates: r.tax_rates == null ? ((old && old.taxRates) || '') : s(r.tax_rates),
        banks: r.bank_accounts === undefined ? ((old && old.banks) || []) : (() => { try { const l = JSON.parse(s(r.bank_accounts) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return (old && old.banks) || []; } })() },
        r.terms === undefined && r.credit_days === undefined ? {} : { terms: s(r.terms), termsOn: s(r.terms_on) !== '0', creditDays: Math.max(0, Math.min(365, Math.round(num(r.credit_days)))), termsSet: true });
    },
    item(r, old) {
      return Object.assign({}, old, { name: s(r.item_name), hsn: s(r.hsn), gst: s(r.gst_rate) || U.defaultRate(), rate: r.rate == null ? '' : num(r.rate), category: s(r.category), hidden: num(r.hidden) === 1, code: s(r.item_code) }, r.cf === undefined ? {} : { cf: parseExtra(r.cf) });
    },
    account(r, old) { return Object.assign({}, old, { name: s(r.name), nature: s(r.nature) }); },
    contact(r, old) {
      return Object.assign({}, old, { type: /^supp/i.test(s(r.type)) ? 'Supplier' : 'Customer', name: s(r.name), phone: s(r.phone), email: s(r.email), gstin: s(r.gstin), state: s(r.state), address: s(r.address),
        tds: num(r.tds_applicable) === 1, tdsSection: s(r.tds_section), tdsRate: num(r.tds_rate),
        pin: r.pin_code === undefined && old ? s(old.pin) : s(r.pin_code), no: r.contact_no === undefined && old ? s(old.no) : s(r.contact_no), extra: r.extra === undefined && old ? (old.extra || {}) : parseExtra(r.extra),
        // (the further addresses of the party, each with its type: ledger.js Contacts.edit)
        addresses: r.addresses === undefined ? (old && Array.isArray(old.addresses) ? old.addresses : []) : (() => { try { const a = typeof r.addresses === 'string' ? JSON.parse(r.addresses || '[]') : r.addresses; return Array.isArray(a) ? a : []; } catch (e) { return []; } })(),
        assignedTo: r.assigned_to == null ? (old && Array.isArray(old.assignedTo) ? old.assignedTo : []) : s(r.assigned_to).split(',').map(x => x.trim().toLowerCase()).filter(Boolean) });
    },
    invoice(r, old) {
      // The PIN codes travel in edocs; a row without it (the app) leaves the PIN code of a party whose name and address it did not change
      const pins = r.edocs !== undefined ? (parseExtra(r.edocs).pins || {}) : null;
      const party = (p) => { const o = { name: s(r[p + '_name_addr']), phone: s(r[p + '_phone']), email: s(r[p + '_email']), gstin: s(r[p + '_gstin']), state: s(r[p + '_state']) }, w = old && old[p]; const pin = pins ? s(pins[p === 'buyer' ? 'b' : 'c']) : (w && w.pin && s(w.name) === o.name ? s(w.pin) : ''); if (pin) o.pin = pin; return o; };
      const was = (old && old.items) || [];
      const items = (r.items || []).map((it, n) => {
        const amt = num(it.amount) || round2(num(it.qty) * num(it.rate)), g = num(it.gst_rate), o = was[n];
        // "Inc. GST" is how the row was typed here; keep it while the row itself is unchanged
        const same = o && s(o.desc) === s(it.particulars) && Math.abs(num(o.taxable) - amt) < 0.005;
        return { sl: n + 1, desc: s(it.particulars), hsn: s(it.hsn), gst: s(it.gst_rate) || '0', inc: same ? !!o.inc : false, qty: num(it.qty), uqc: s(it.uqc) || 'NOS', rate: num(it.rate),
          taxable: amt, totalIncl: round2(amt * (1 + g / 100)), subSerial: s(it.sub_serial_no), subDesc: s(it.sub_description), subInfo: s(it.sub_other_info) };
      });
      // The staff sheet: from the row when it carries one, else (a row from the app) kept on the lines that are unchanged
      let staff = null;
      if (r.staff === undefined) { if (old && old.staff) { staff = old.staff; items.forEach((it, n) => { const o = was[n]; if (o && s(o.desc) === it.desc) { if (o.staff) it.staff = o.staff; if (o.auto) it.auto = o.auto; } }); } }
      else if (s(r.staff)) { const p = parseExtra(r.staff); if (p.h && typeof p.h === 'object') { staff = p.h; (Array.isArray(p.rows) ? p.rows : []).forEach((x, n) => { if (x && items[n]) { if (x.s) items[n].staff = x.s; if (x.a) items[n].auto = x.a; } }); } }
      // The chassis numbers of the lines: from the row when it carries them, else (a row from the app) kept on the lines that are unchanged
      if (r.serials === undefined) items.forEach((it, n) => { const o = was[n]; if (o && Array.isArray(o.serials) && o.serials.length && s(o.desc) === it.desc && num(o.qty) === it.qty) it.serials = o.serials; });
      else if (s(r.serials)) { let p = null; try { p = JSON.parse(s(r.serials)); } catch (e) { p = null; } (Array.isArray(p) ? p : []).forEach((x, n) => { if (Array.isArray(x) && x.length && items[n]) items[n].serials = x.map(s); }); }
      const stamps = {}; if (r.edit !== undefined && s(r.edit)) { const p = parseExtra(r.edit); if (num(p.ca)) stamps.createdAt = num(p.ca); if (p.cb) stamps.createdBy = s(p.cb); if (num(p.ua)) stamps.updatedAt = num(p.ua); if (p.ub) stamps.updatedBy = s(p.ub); }
      const rcm = num(r.rcm) === 1, intra = s(r.buyer_state).includes('(' + sellerCode() + ')');
      let cgst = num(r.cgst), sgst = num(r.sgst), igst = num(r.igst);
      if (rcm) { // stored as zero by the app; the invoice still shows what the buyer has to pay
        const gst = items.reduce((t, it) => t + it.taxable * num(it.gst) / 100, 0);
        [cgst, sgst, igst] = split(round2(gst), !intra).map(round2);
      }
      const grand = num(r.grand_total), rounded = num(r.rounded_total) || Math.round(grand);
      // A row from a device that does not know the due date or the terms (the app) leaves what was here
      const dueDate = r.due_date === undefined && old ? s(old.dueDate) : s(r.due_date);
      const terms = r.terms === undefined && old ? { terms: s(old.terms), termsOn: !!old.termsOn } : { terms: s(r.terms), termsOn: !!s(r.terms) };
      return Object.assign({}, old, { kind: 'invoice', no: s(r.invoice_no).trim(), date: s(r.date), payment: s(r.payment_mode) || 'Cash', rcm, dueDate, terms: terms.terms, termsOn: terms.termsOn,
        buyer: party('buyer'), sameShip: num(r.same_as_billing) === 1, consignee: party('consignee'),
        other: { destination: s(r.destination), vehicleType: s(r.vehicle), vehicleNo: s(r.vehicle_number), transporter: s(r.transporter), deliveryNote: s(r.delivery_challan),
          orderNo: s(r.order_no), orderDate: s(r.order_date), reference: s(r.ref_no), info: s(r.additional_info),
          // A row from an app that does not know the consignment columns yet leaves what was here
          lrNo: r.lr_no === undefined && old ? s((old.other || {}).lrNo) : s(r.lr_no), lrDate: r.lr_date === undefined && old ? s((old.other || {}).lrDate) : s(r.lr_date),
          origin: r.origin === undefined && old ? s((old.other || {}).origin) : s(r.origin), goods: r.goods_desc === undefined && old ? s((old.other || {}).goods) : s(r.goods_desc),
          table: r.table_no === undefined && old ? s((old.other || {}).table) : s(r.table_no), steward: r.steward === undefined && old ? s((old.other || {}).steward) : s(r.steward), pax: r.pax === undefined && old ? s((old.other || {}).pax) : s(r.pax) },
        items, totals: { intra, taxable: num(r.taxable_value), cgst, sgst, igst, grand, rounded, words: s(r.amount_words) || U.toIndianWords(rounded) } }, invExtras(r, old), stamps, r.gst_on === undefined || r.gst_on === null || r.gst_on === '' ? (old && typeof old.gstOn === 'boolean' ? { gstOn: old.gstOn } : {}) : { gstOn: !!num(r.gst_on) }, { bankAc: r.bank_ac === undefined ? ((old && old.bankAc) || '') : s(r.bank_ac), uid: r.uid === undefined ? ((old && old.uid) || undefined) : (s(r.uid) || undefined), staff: staff || undefined, fx: r.fx === undefined ? ((old && old.fx) || undefined) : (s(r.fx) && parseExtra(r.fx).code ? { code: s(parseExtra(r.fx).code), rate: num(parseExtra(r.fx).rate) } : undefined) });
    },
    challan(r, old) {
      const d = doc.invoice(Object.assign({}, r, { invoice_no: r.challan_no }), old);
      d.kind = 'challan'; d.invoiceNo = s(r.invoice_no).trim();
      return d;
    },
    expense(r, old) {
      const gst = num(r.gst), amount = num(r.amount);
      return Object.assign({ mode: 'taxable' }, old, { date: s(r.date), paidBy: s(r.payment_mode) || 'Cash', category: s(r.category), description: s(r.description),
        rate: s(r.gst_rate) || '0', taxable: num(r.taxable) || (gst ? 0 : amount), gst, cgst: num(r.cgst), sgst: num(r.sgst), igst: num(r.igst), amount, bill: amount, vendorGstin: s(r.vendor_gstin), rcm: num(r.rcm) === 1 }, s(r.doc_no).trim() ? { no: s(r.doc_no).trim() } : {});
    },
    purchase(r, old) {
      const kind = /quot/i.test(s(r.kind)) ? 'QTN' : /stock/i.test(s(r.kind)) ? 'STK' : 'PUR', total = num(r.total), tds = num(r.tds);
      return Object.assign({}, old, { kind, no: s(r.doc_no), date: s(r.date), supplier: s(r.supplier), supplierGstin: s(r.supplier_gstin), paidBy: s(r.payment_mode) || 'Cash', notes: s(r.notes),
        billNo: r.bill_no === undefined ? ((old && old.billNo) || '') : s(r.bill_no), billDate: r.bill_date === undefined ? ((old && old.billDate) || '') : s(r.bill_date),
        cf: r.cf === undefined ? (old && old.cf) || undefined : (parseExtra(r.cf).v && typeof parseExtra(r.cf).v === 'object' ? parseExtra(r.cf).v : undefined), cfManual: r.cf === undefined ? (old && old.cfManual) || undefined : (Array.isArray(parseExtra(r.cf).m) && parseExtra(r.cf).m.length ? parseExtra(r.cf).m : undefined),
        rcm: num(r.rcm) === 1, inclusive: num(r.inclusive) === 1, tdsRate: num(r.tds_rate), tdsSection: (old && old.tdsSection) || '',
        roundOff: r.cf === undefined ? num(old && old.roundOff) : num(parseExtra(r.cf).ro),
        ...(() => { const im = r.cf === undefined ? (old && old.imp === 'G' ? ['G', old.duty, old.sws, old.port] : old && old.imp === 'S' ? ['S'] : null) : parseExtra(r.cf).im, k = Array.isArray(im) ? im[0] : '';
          return k === 'G' ? { imp: 'G', duty: num(im[1]), sws: num(im[2]), port: s(im[3]), assessable: round2(num(r.taxable) - num(im[1]) - num(im[2])) } : k === 'S' ? { imp: 'S', duty: undefined, sws: undefined, port: undefined, assessable: undefined } : { imp: undefined, duty: undefined, sws: undefined, port: undefined, assessable: undefined }; })(),
        items: (r.items || []).map((it, i) => { const sn = r.cf === undefined ? s(((old && old.items) || [])[i] && old.items[i].name === s(it.item_name) ? old.items[i].serial : '') : s((parseExtra(r.cf).sn || [])[i]);
          return Object.assign({ name: s(it.item_name), hsn: s(it.hsn), qty: num(it.qty), uqc: s(it.uqc) || 'NOS', rate: num(it.rate), gst: s(it.gst_rate) || '0', stock: num(it.is_stock) === 1,
          amount: num(it.amount), gstAmt: round2(num(it.amount) * num(it.gst_rate) / 100) }, sn ? { serial: sn } : {}); }),
        taxable: num(r.taxable), gst: num(r.gst), cgst: num(r.cgst), sgst: num(r.sgst), igst: num(r.igst), total, tds, payable: round2(total - tds) });
    },
    note(r, old) {
      const cgst = num(r.cgst), sgst = num(r.sgst), igst = num(r.igst);
      return Object.assign({}, old, { kind: /debit/i.test(s(r.kind)) ? 'DN' : 'CN', no: s(r.note_no), date: s(r.date), party: s(r.party), partyGstin: s(r.party_gstin), ref: s(r.ref_no), reason: s(r.reason),
        taxable: num(r.taxable), rate: s(r.gst_rate) || '0', settle: s(r.settlement) || 'Credit', gst: round2(cgst + sgst + igst), cgst, sgst, igst, total: num(r.total) },
        r.lines === undefined ? {} : (Array.isArray(parseExtra(r.lines).l) && parseExtra(r.lines).l.length ? { items: parseExtra(r.lines).l, restock: parseExtra(r.lines).s !== false } : { items: undefined, restock: undefined }));
    },
    employee(r, old) { return Object.assign({}, old, JSON.parse(JSON.stringify(r))); },
    procure(r, old) { return Object.assign({}, old, JSON.parse(JSON.stringify(r))); },
    // A bank statement line is taken as it is: a line no longer posted must lose its entry
    bank(r) { return JSON.parse(JSON.stringify(r)); },
    inventory(r, old) { return Object.assign({}, old, JSON.parse(JSON.stringify(r))); },
    manpower(r, old) { return Object.assign({}, old, JSON.parse(JSON.stringify(r))); },
    stay(r, old) { return Object.assign({}, old, JSON.parse(JSON.stringify(r))); },
    tenancy(r, old) { return Object.assign({}, old, JSON.parse(JSON.stringify(r))); },
    banquet(r, old) { return Object.assign({}, old, JSON.parse(JSON.stringify(r))); },
    // An order that is here already and arrives again is merged with the one here, never replaced by it (Restaurant.merge)
    order(r, old) { const got = JSON.parse(JSON.stringify(r)); return old && global.Restaurant && Restaurant.merge ? Restaurant.merge(old, got) : Object.assign({}, old, got); },
    project(r, old) { return Object.assign({}, old, JSON.parse(JSON.stringify(r))); },
    cobj(r, old) { return Object.assign({}, old, JSON.parse(JSON.stringify(r))); },
    ticket(r, old) { return Object.assign({}, old, JSON.parse(JSON.stringify(r))); },
    hk(r, old) { return Object.assign({}, old, JSON.parse(JSON.stringify(r))); },
    attendance(r, old) { return Object.assign({}, old, JSON.parse(JSON.stringify(r))); },
    clock(r, old) { return Object.assign({}, old, JSON.parse(JSON.stringify(r))); },
    timesheet(r, old) { return Object.assign({}, old, JSON.parse(JSON.stringify(r))); },
    reimbursement(r, old) { return Object.assign({}, old, JSON.parse(JSON.stringify(r))); },
    payroll(r, old) { return Object.assign({}, old, JSON.parse(JSON.stringify(r))); },
    journal(r, old) {
      const kind = /^rec/i.test(s(r.kind)) ? 'receipt' : /^pay/i.test(s(r.kind)) ? 'payment' : '';
      const j = Object.assign({}, old, { date: s(r.date), narration: s(r.narration), lines: (r.lines || []).map(l => ({ account: s(l.account), side: s(l.side) === 'Cr' ? 'Cr' : 'Dr', amount: num(l.amount) })) });
      ['vtype', 'no', 'party', 'ref', 'mode', 'bankRef', 'alloc', 'bills'].forEach(k => delete j[k]);
      if (!kind && r.bills) { try { const b = typeof r.bills === 'string' ? JSON.parse(r.bills) : r.bills; if (Array.isArray(b)) j.bills = b.map(billRow).filter(x => x.no && x.amount > 0); } catch (e) { /* not ours */ } }
      // A plain entry keeps the number it was given (JV- in the app, CTR- for a contra posted from the bank statement)
      if (!kind && s(r.doc_no).trim()) j.no = s(r.doc_no).trim(); else if (!kind && old && old.no && r.doc_no === undefined) j.no = old.no;
      if (kind) {
        let alloc = []; try { const a = typeof r.alloc === 'string' ? JSON.parse(r.alloc) : r.alloc; if (Array.isArray(a)) alloc = a.map(x => ({ no: s(x.no).trim(), amount: num(x.amount) })).filter(x => x.no && x.amount > 0); } catch (e) { /* not ours */ }
        Object.assign(j, { vtype: kind, no: s(r.doc_no), party: s(r.party), ref: s(r.ref_no), mode: s(r.mode), bankRef: s(r.bank_ref) });
        if (alloc.length) j.alloc = alloc;
        // The working of the TDS: as it comes; a device that does not carry the column (the app) leaves what is kept here
        if (r.tds !== undefined) { delete j.tds; try { const t = typeof r.tds === 'string' ? JSON.parse(r.tds) : r.tds; if (t && num(t.amount) > 0) j.tds = { section: s(t.section), rate: num(t.rate), base: num(t.base), amount: num(t.amount) }; } catch (e) { /* not ours */ } }
      } else delete j.tds;
      return j;
    }
  };

  // ------------------------------------------------------------ keyed records for sync
  // name = record kind, col = Store collection, key = what identifies the record on every device
  const KINDS = [
    { name: 'item', col: 'items', prefix: 'item:', key: (d) => lower(d.name) },
    { name: 'account', col: 'accounts', prefix: 'acct:', key: (d) => lower(d.name) },
    { name: 'invoice', col: 'invoices', prefix: 'inv:', key: (d) => d.kind === 'invoice' ? s(d.no).trim() : '' },
    { name: 'challan', col: 'challans', prefix: 'dc:', key: (d) => s(d.no).trim() },
    { name: 'contact', col: 'contacts', prefix: 'contact:', key: (d) => s(d.id), byId: true },
    { name: 'expense', col: 'expenses', prefix: 'exp:', key: (d) => s(d.id), byId: true },
    { name: 'purchase', col: 'purchases', prefix: 'pur:', key: (d) => s(d.id), byId: true },
    { name: 'note', col: 'notes', prefix: 'note:', key: (d) => s(d.id), byId: true },
    { name: 'journal', col: 'journal', prefix: 'jrn:', key: (d) => s(d.id), byId: true },
    // HR (hr.js): employees, one attendance record per employee and month, one payroll run per month; kept as they are
    { name: 'employee', col: 'employees', prefix: 'emp:', key: (d) => s(d.id), byId: true },
    { name: 'attendance', col: 'attendance', prefix: 'att:', key: (d) => s(d.id), byId: true },
    { name: 'clock', col: 'clock', prefix: 'clk:', key: (d) => s(d.id), byId: true },
    { name: 'timesheet', col: 'timesheets', prefix: 'ts:', key: (d) => s(d.id), byId: true },
    { name: 'reimbursement', col: 'reimbursements', prefix: 'rb:', key: (d) => s(d.id), byId: true },
    { name: 'payroll', col: 'payroll', prefix: 'pay:', key: (d) => s(d.id), byId: true },
    // Procurement (requisitions, purchase orders, goods receipts): portal to portal; the app leaves the prefix alone
    { name: 'procure', col: 'procure', prefix: 'prc:', key: (d) => s(d.id), byId: true },
    // Inventory: adjustments, transfers, stock counts, recipes, item settings (inventory.js); portal only, like procure
    { name: 'inventory', col: 'inventory', prefix: 'ivt:', key: (d) => s(d.id), byId: true },
    // The roster of a manpower and staffing agency (manpower.js): portal only, like procure
    { name: 'manpower', col: 'manpower', prefix: 'mpw:', key: (d) => s(d.id), byId: true },
    // A hotel (hotel.js): the stays (reservations and their folios) and the housekeeping status of each room; portal only
    { name: 'stay', col: 'stays', prefix: 'stay:', key: (d) => s(d.id), byId: true },
    { name: 'hk', col: 'hk', prefix: 'hk:', key: (d) => s(d.id), byId: true },
    // Property let by the month (rental.js): each tenancy with its rent charges and collections; portal only
    { name: 'tenancy', col: 'tenancies', prefix: 'tnc:', key: (d) => s(d.id), byId: true },
    // The bookings of the banquet halls (banquet.js) and the orders of a restaurant with their KOTs (restaurant.js); portal only
    { name: 'banquet', col: 'banquets', prefix: 'bqt:', key: (d) => s(d.id), byId: true },
    { name: 'order', col: 'orders', prefix: 'ord:', key: (d) => s(d.id), byId: true },
    // Projects (projects.js): a work order, a development or an engagement with its items, bills, costs, time and units; portal only
    { name: 'project', col: 'projects', prefix: 'prj:', key: (d) => s(d.id), byId: true },
    // The lines of the bank statement and what each was posted as (bank.js): portal only, like procure
    { name: 'bank', col: 'bank', prefix: 'bnk:', key: (d) => s(d.id), byId: true },
    // The records of the company's own objects (objects.js) and the reports saved in the Report Builder (builder.js): portal only, kept whole
    { name: 'cobj', col: 'cobj', prefix: 'cob:', key: (d) => s(d.id), byId: true },
    // The tickets of the company's helpdesk (helpdesk.js): portal only, kept whole
    { name: 'ticket', col: 'tickets', prefix: 'tkt:', key: (d) => s(d.id), byId: true }
  ];
  function subState() { return { registered_at: Store.get('registered_at', 0), valid_until: Store.get('valid_until', 0), used_codes: Store.get('used_codes', []), inv_quota: Store.get('inv_quota', 0), inv_used: Store.get('inv_used', 0), inv_until: Store.get('inv_until', 0), yearly_until: Store.get('yearly_until', 0), full_until: Store.get('full_until', 0) }; }

  /* A kind of KINDS that has no converter of its own (a portal-only record kept whole) travels as it is. Projects were
     listed in KINDS without one in 3.3 and 3.4: the snapshot then threw, and nothing at all was synced from a browser
     that held a project. A missing converter must never stop the sync again. */
  const asIs = (d) => JSON.parse(JSON.stringify(d)), asIsDoc = (r, old) => Object.assign({}, old, JSON.parse(JSON.stringify(r)));
  /* Training (training.js) keeps its practice in one record of the browser ('training'). It travels piece by piece, so
     that what two devices each added is kept by both: trn:reg:<id> an application for GST registration (with its
     GSTIN and bank account once approved), trn:msr:<id> a Multistate Registration, trn:ret:<GSTIN.period.form> a
     return practised, trn:itu:<id> and trn:itr:<id> the income tax users and returns, trn:itc:<id> the tax
     challans, trn:fds:<id> the declarations of FAST-DS 2026 (trainfastds.js), trn:tan:, trn:tdc: and trn:tdr:<id> the TANs, TDS challans and TDS returns, trn:tdf:<id> the other TDS forms (traintdsf.js), trn:pfe:, trn:pfm:, trn:pfr: and
     trn:esr:<id> the establishments, employees, PF returns and ESI contributions (trainpf.js), trn:pff:<id> the other PF forms (trainpff.js), trn:mco: and trn:mcf:<id> the practice companies and the forms filed with the Registrar (trainmca.js), trn:gsf:<id> the other GST forms (traingstf.js), trn:pan the counters of the
     dummy PANs. They are the books' own records on the server: an account's own books take them, and another
     company's for the roles that write its accounts (owner, admin, accountant); for the other roles the practice
     stays in the browser, as the server would refuse it. */
  const TRN_LISTS = [['reg:', 'gst', 'regs'], ['msr:', 'gst', 'msr'], ['itu:', 'it', 'users'], ['itr:', 'it', 'rets'], ['itc:', 'it', 'challans'], ['fds:', 'it', 'fds'], ['itf:', 'it', 'forms'], ['tan:', 'tds', 'tans'], ['tdc:', 'tds', 'challans'], ['tdr:', 'tds', 'rets'], ['tdf:', 'tds', 'forms'], ['pfe:', 'pf', 'ests'], ['pfm:', 'pf', 'members'], ['pfr:', 'pf', 'ecrs'], ['esr:', 'pf', 'esis'], ['pff:', 'pf', 'forms'], ['mco:', 'mca', 'cos'], ['mcf:', 'mca', 'forms'], ['gsf:', 'gst', 'forms']];
  function trainingMay() { return !Store.cid || !global.Companies || ['owner', 'admin', 'accountant'].includes(Companies.role()); }
  function trainingRows() {
    const out = {}, t = Store.get('training', null); if (!t || typeof t !== 'object' || !trainingMay()) return out;
    TRN_LISTS.forEach(([pre, a, b]) => ((t[a] || {})[b] || []).forEach(r => { if (r && r.id) out['trn:' + pre + r.id] = asIs(r); }));
    const rets = (t.gst || {}).rets || {}; Object.keys(rets).forEach(k => { if (rets[k]) out['trn:ret:' + k] = asIs(rets[k]); });
    if (t.pan && Object.keys(t.pan).length) out['trn:pan'] = asIs(t.pan);
    return out;
  }
  function trainingApply(changes, done) {
    if (!changes.length || !trainingMay()) return;
    const t = asIs(Store.get('training', null) || {}); t.gst = t.gst || {}; t.gst.regs = t.gst.regs || []; t.gst.msr = t.gst.msr || []; t.gst.rets = t.gst.rets || {}; t.it = t.it || {}; t.it.users = t.it.users || []; t.it.rets = t.it.rets || []; TRN_LISTS.forEach(L => { t[L[1]] = t[L[1]] || {}; t[L[1]][L[2]] = t[L[1]][L[2]] || []; });
    changes.forEach(c => {
      const k = c.k.slice(4), L = TRN_LISTS.find(x => k.indexOf(x[0]) === 0);
      if (L) { const id = k.slice(L[0].length), list = t[L[1]][L[2]], at = list.findIndex(x => x && s(x.id) === id);
        if (c.x) { if (at < 0) return; list.splice(at, 1); } else { if (!c.d || typeof c.d !== 'object') return; const d = asIs(c.d); d.id = id; if (at >= 0) list[at] = d; else list.push(d); } }
      else if (k.indexOf('ret:') === 0) { const id = k.slice(4); if (c.x) { if (!(id in t.gst.rets)) return; delete t.gst.rets[id]; } else { if (!c.d || typeof c.d !== 'object') return; t.gst.rets[id] = asIs(c.d); } }
      // the counters only go up: a dummy PAN given on one device is not given again on another
      else if (k === 'pan') { if (c.x || !c.d || typeof c.d !== 'object') return; t.pan = t.pan || {}; Object.keys(c.d).forEach(h => { t.pan[h] = Math.max(num(t.pan[h]), num(c.d[h])); }); }
      else return;
      done.push(c.k);
    });
    Store.set('training', t, true);
  }
  // Every record of the signed-in user as {key: app row}
  function snapshot() {
    const out = {};
    const c = Store.get('company', null);
    if (c && s(c.name).trim()) out.company = row.company(Store.company());
    KINDS.forEach(k => Store.list(k.col).forEach(d => { const id = k.key(d); if (id) out[k.prefix + id] = (row[k.name] || asIs)(d); }));
    const hr = Store.get('hr', null); if (hr && Object.keys(hr).length) out.hr = JSON.parse(JSON.stringify(hr)); // HR settings (hr.js)
    const roles = Store.get('roles', null); if (roles && Object.keys(roles).length) out.roles = JSON.parse(JSON.stringify(roles)); // custom roles and the hierarchy (companies.js)
    const fx = Store.get('fx', null); if (fx && Object.keys(fx).length) out.fx = JSON.parse(JSON.stringify(fx)); // currencies and exchange rates (currency.js)
    const pro = Store.get('pro', null); if (pro && Object.keys(pro).length) out.pro = JSON.parse(JSON.stringify(pro)); // the project report (professional.js)
    const hotel = Store.get('hotel', null); if (hotel && Object.keys(hotel).length) out.hotel = JSON.parse(JSON.stringify(hotel)); // rooms, rates and settings of a hotel (hotel.js)
    const biz = Store.get('biz', null); if (biz && Object.keys(biz).length) out.biz = JSON.parse(JSON.stringify(biz)); // the businesses and the menu groups shown (business.js)
    const rental = Store.get('rental', null); if (rental && Object.keys(rental).length) out.rental = JSON.parse(JSON.stringify(rental)); // buildings, rooms, beds, furniture and settings of a rental business (rental.js)
    const restaurant = Store.get('restaurant', null); if (restaurant && Object.keys(restaurant).length) out.restaurant = JSON.parse(JSON.stringify(restaurant)); // the tables and settings of a restaurant (restaurant.js)
    const settings = Store.get('settings', null); if (settings && Object.keys(settings).length) out.settings = JSON.parse(JSON.stringify(settings)); // the company's settings: the fields of an invoice ... (settings.js; the app reads it too)
    Object.assign(out, trainingRows());
    out.sub = row.sub(subState());
    return out;
  }

  // Applies records received from another device: [{k, d}] to store, [{k, x: 1}] to delete. synced(key) tells
  // whether a record here is already known to the server. Returns the keys that were applied.
  function apply(changes, synced) {
    const done = [], lists = {};
    const list = (col) => lists[col] || (lists[col] = Store.list(col));
    const company = changes.find(c => c.k === 'company'); // first: invoices read the seller's state from it
    if (company && !company.x) { Store.saveCompany(doc.company(company.d, Store.company())); done.push('company'); }
    trainingApply(changes.filter(c => s(c.k).indexOf('trn:') === 0), done);
    changes.forEach(c => {
      if (c.k === 'company' || s(c.k).indexOf('trn:') === 0) return;
      if (c.k === 'hr') { if (!c.x) { Store.set('hr', c.d, true); done.push('hr'); } return; }
      if (c.k === 'roles') { if (!c.x) { Store.set('roles', c.d, true); done.push('roles'); } return; }
      if (c.k === 'fx') { if (!c.x) { Store.set('fx', c.d, true); done.push('fx'); } return; }
      if (c.k === 'pro') { if (!c.x) { Store.set('pro', c.d, true); done.push('pro'); } return; }
      if (c.k === 'hotel') { if (!c.x) { Store.set('hotel', c.d, true); done.push('hotel'); } return; }
      if (c.k === 'biz') { if (!c.x) { Store.set('biz', c.d, true); done.push('biz'); } return; }
      if (c.k === 'rental') { if (!c.x) { Store.set('rental', c.d, true); done.push('rental'); } return; }
      if (c.k === 'restaurant') { if (!c.x) { Store.set('restaurant', c.d, true); done.push('restaurant'); } return; }
      if (c.k === 'settings') { if (!c.x) { Store.set('settings', c.d, true); done.push('settings'); } return; }
      if (c.k === 'sub') {
        if (c.x) return;
        // Trial start is the earliest seen, validity the latest, a code used anywhere is used everywhere, and the
        // invoice pack counters (bought, used) and the pack's date are the highest seen on any device
        const a = subState(), b = row.sub(c.d);
        const starts = [a.registered_at, b.registered_at].filter(v => v > 0);
        if (starts.length) Store.set('registered_at', Math.min.apply(null, starts));
        Store.set('valid_until', Math.max(a.valid_until, b.valid_until));
        // A yearly plan activated in the app shows up here as a validity stretched by a year or more
        Store.set('yearly_until', Math.max(a.yearly_until, b.yearly_until, b.valid_until - Math.max(a.valid_until, Date.now()) >= 360 * 24 * 3600 * 1000 ? b.valid_until : 0));
        Store.set('full_until', Math.max(num(a.full_until), num(b.full_until)));
        Store.set('used_codes', Array.from(new Set(a.used_codes.concat(b.used_codes))));
        Store.set('inv_quota', Math.max(num(a.inv_quota), num(b.inv_quota)));
        Store.set('inv_used', Math.max(num(a.inv_used), num(b.inv_used)));
        Store.set('inv_until', Math.max(num(a.inv_until), num(b.inv_until)));
        done.push('sub'); return;
      }
      const kind = KINDS.find(k => c.k.startsWith(k.prefix)); if (!kind) return;
      const id = c.k.slice(kind.prefix.length), l = list(kind.col);
      let at = l.findIndex(d => k_eq(kind, d, id));
      if (c.x) { if (at >= 0) { for (let n = l.length - 1; n >= 0; n--) if (k_eq(kind, l[n], id)) l.splice(n, 1); done.push(c.k); } return; }
      // The same party typed on two devices before they first met becomes one contact, not two
      if (at < 0 && kind.name === 'contact') at = l.findIndex(d => lower(d.name) === lower(c.d.name) && s(d.type || 'Customer') === (/^supp/i.test(s(c.d.type)) ? 'Supplier' : 'Customer') && !synced(kind.prefix + d.id));
      const fresh = (doc[kind.name] || asIsDoc)(c.d, at >= 0 ? l[at] : null);
      if (kind.byId) fresh.id = id; else if (!fresh.id) fresh.id = U.uid();
      if (!fresh.createdAt) fresh.createdAt = Date.now();
      if (at >= 0) l[at] = fresh; else l.push(fresh);
      done.push(c.k);
    });
    Object.keys(lists).forEach(col => Store.saveList(col, lists[col]));
    return done;
  }
  function k_eq(kind, d, id) { return kind.key(d) === id; }

  /* Invoices made here whose number belongs to another invoice on the server: clashes = [{k, d}], d the invoice that
     holds the number there (sync.js). Each of ours moves to the next free number, and so does what was entered against
     it here and has not gone up either (unsent = the keys of the records the server does not have as they are: a record
     it has came from there and is about the other invoice). The other invoice is then stored under the number.
     used = numbers in use that this browser may not hold yet. Returns {old number: new number}. */
  function renumber(clashes, unsent, used) {
    const moved = {}, invs = Store.list('invoices');
    const taken = new Set(invs.filter(d => d.kind === 'invoice').map(d => s(d.no).trim()).concat(used || []).concat(clashes.map(c => s(c.k).slice(4))));
    const fmt = Store.company().invoiceFormat || U.DEFAULT_INVOICE_FORMAT;
    const nextNo = (no) => {
      let max = 0; taken.forEach(n => { max = Math.max(max, U.parseInvoiceCounter(fmt, n)); });
      let next = U.formatInvoiceNo(fmt, max + 1);
      for (let i = 2; taken.has(next); i++) next = no + '-' + i;
      return next;
    };
    clashes.forEach(c => {
      if (s(c.k).indexOf('inv:') !== 0 || !c.d) return;
      const no = c.k.slice(4), mine = invs.find(d => d.kind === 'invoice' && s(d.no).trim() === no);
      if (!mine || (mine.uid && mine.uid === s(c.d.uid))) return; // gone meanwhile, or the same invoice
      const next = nextNo(no); taken.add(next);
      mine.no = next; mine.updatedAt = Date.now(); moved[no] = next;
    });
    if (!Object.keys(moved).length) return moved;
    Store.saveList('invoices', invs);
    const has = (k) => !unsent || unsent.has(k), to = (no) => moved[s(no).trim()];
    // a receipt knocked off against it, a credit note issued against it, the challan it closed
    const fix = (col, prefix, fn) => { const l = Store.list(col); let hit = false; l.forEach(d => { if (has(prefix + s(d.id)) && fn(d)) hit = true; }); if (hit) Store.saveList(col, l); };
    fix('journal', 'jrn:', j => { if (j.vtype !== 'receipt') return false; let hit = false; if (to(j.ref)) { j.ref = to(j.ref); hit = true; } (Array.isArray(j.alloc) ? j.alloc : []).forEach(a => { if (a && to(a.no)) { a.no = to(a.no); hit = true; } }); return hit; });
    fix('notes', 'note:', n => { if (n.kind === 'DN' || !to(n.ref)) return false; n.ref = to(n.ref); return true; });
    const dcs = Store.list('challans'); let dcHit = false;
    dcs.forEach(d => { if (has('dc:' + s(d.no).trim()) && to(d.invoiceNo)) { d.invoiceNo = to(d.invoiceNo); dcHit = true; } });
    if (dcHit) Store.saveList('challans', dcs);
    // the stay, the booking, the tenancy, the order or the project the invoice was made from: wherever it names the invoice
    const walk = (v) => { let hit = false; if (Array.isArray(v)) v.forEach(x => { if (walk(x)) hit = true; }); else if (v && typeof v === 'object') Object.keys(v).forEach(k => { if (k === 'invoiceNo' && typeof v[k] === 'string' && to(v[k])) { v[k] = to(v[k]); hit = true; } else if (v[k] && typeof v[k] === 'object' && walk(v[k])) hit = true; }); return hit; };
    [['stays', 'stay:'], ['banquets', 'bqt:'], ['tenancies', 'tnc:'], ['orders', 'ord:'], ['projects', 'prj:']].forEach(x => fix(x[0], x[1], walk));
    apply(clashes.filter(c => moved[s(c.k).slice(4)]).map(c => ({ k: c.k, d: c.d })), () => true);
    return moved;
  }

  // ------------------------------------------------------------ backup files in the app's table layout
  const TABLES = ['company_master', 'items_master', 'contacts', 'history', 'invoices', 'invoice_items', 'challans', 'challan_items', 'expenses', 'purchases', 'purchase_items', 'journal', 'journal_vouchers', 'journal_lines', 'ledger_accounts', 'notes', 'employees', 'attendance', 'clock', 'timesheets', 'reimbursements', 'payroll', 'manpower', 'sync_docs'];

  function exportTables() {
    const t = { company_master: [], items_master: [], contacts: [], history: [], invoices: [], invoice_items: [], challans: [], challan_items: [], expenses: [], purchases: [], purchase_items: [], journal_vouchers: [], journal_lines: [], ledger_accounts: [], notes: [] };
    const co = Store.company(), c = row.company(co), sig = c.signature; delete c.signature;
    if (s(co.name).trim()) t.company_master.push(Object.assign({ id: 1 }, c));
    const add = (table, r, extra) => { const o = Object.assign({ id: t[table].length + 1 }, extra, r); t[table].push(o); return o.id; };
    const children = (parent, r, field, table, fk, extra) => { const kids = r[field]; delete r[field]; const id = add(parent, r, extra); kids.forEach(k => add(table, k, { [fk]: id })); };
    Store.list('items').forEach(d => { if (s(d.name).trim()) add('items_master', row.item(d)); });
    Store.list('contacts').forEach(d => add('contacts', row.contact(d), { sync_id: s(d.id) }));
    Store.list('invoices').forEach(d => { if (d.kind === 'invoice' && s(d.no).trim()) children('invoices', row.invoice(d), 'items', 'invoice_items', 'invoice_id'); });
    Store.list('challans').forEach(d => { if (s(d.no).trim()) children('challans', row.challan(d), 'items', 'challan_items', 'challan_id'); });
    Store.list('expenses').forEach(d => add('expenses', row.expense(d), { sync_id: s(d.id) }));
    Store.list('purchases').forEach(d => children('purchases', row.purchase(d), 'items', 'purchase_items', 'purchase_id', { sync_id: s(d.id) }));
    Store.list('journal').forEach(d => children('journal_vouchers', row.journal(d), 'lines', 'journal_lines', 'voucher_id', { sync_id: s(d.id) }));
    Store.list('accounts').forEach(d => { if (s(d.name).trim()) add('ledger_accounts', row.account(d)); });
    Store.list('notes').forEach(d => add('notes', row.note(d), { sync_id: s(d.id) }));
    // HR records (hr.js) go as they are; read by the portal only, the app skips tables and keys it does not know
    t.employees = Store.list('employees'); t.attendance = Store.list('attendance'); t.clock = Store.list('clock'); t.timesheets = Store.list('timesheets'); t.reimbursements = Store.list('reimbursements'); t.payroll = Store.list('payroll');
    t.manpower = Store.list('manpower'); // the roster of a staffing agency (manpower.js), as it is
    t.stays = Store.list('stays'); t.hk = Store.list('hk'); // a hotel's stays and housekeeping (hotel.js)
    t.projects = Store.list('projects'); // the projects of a contractor, a developer or a services business (projects.js)
    t.tenancies = Store.list('tenancies'); // the tenancies of a rental business (rental.js)
    t.banquets = Store.list('banquets'); t.orders = Store.list('orders'); // banquet bookings (banquet.js) and restaurant orders (restaurant.js)
    t.bank = Store.list('bank'); // the bank statement's lines (bank.js)
    t.tickets = Store.list('tickets'); // the company's helpdesk (helpdesk.js)
    t.cobj = Store.list('cobj'); // the records of the company's own objects and its saved reports (objects.js, builder.js)
    // The records the app keeps whole (Inventory.java, table sync_docs): the inventory documents and the roles of the company
    t.sync_docs = Store.list('inventory').map(d => ({ k: 'ivt:' + s(d.id), body: JSON.stringify(d) }));
    const roles = Store.get('roles', null); if (roles && Object.keys(roles).length) t.sync_docs.push({ k: 'roles', body: JSON.stringify(roles) });
    t.blitzbook_web = { version: 2, exportedAt: new Date().toISOString(), signature: sig || '', pdfLayout: co.pdfLayout || 0, paper: co.paper || 'A4', hr: Store.get('hr', null), hotel: Store.get('hotel', null), biz: Store.get('biz', null), rental: Store.get('rental', null), restaurant: Store.get('restaurant', null), settings: Store.get('settings', null) };
    return t;
  }

  function isTables(obj) { return !!obj && typeof obj === 'object' && TABLES.some(t => Array.isArray(obj[t])); }

  // Replaces everything in the portal with the contents of an app (or portal) backup. Returns record counts.
  function importTables(obj) {
    if (!isTables(obj)) throw new Error('That is not a BlitzBook backup file');
    const rows = (t) => Array.isArray(obj[t]) ? obj[t] : [];
    const web = obj.blitzbook_web || {};
    const co = rows('company_master');
    if (co.length) {
      const r = co.slice().sort((a, b) => num(b.id) - num(a.id))[0];
      const c = doc.company(Object.assign({}, r, web.signature === undefined ? {} : { signature: web.signature }), Store.company());
      if (web.pdfLayout != null) c.pdfLayout = web.pdfLayout;
      if (web.paper) c.paper = web.paper;
      Store.saveCompany(c);
    }
    const mk = (name, r, id) => Object.assign(doc[name](r, null), { id: id || U.uid(), createdAt: Date.now() });
    const group = (table, fk) => { const m = new Map(); rows(table).slice().sort((a, b) => num(a.sl_no) - num(b.sl_no) || num(a.id) - num(b.id)).forEach(r => { const k = s(r[fk]); if (!m.has(k)) m.set(k, []); m.get(k).push(r); }); return m; };
    const put = (col, table, fn) => { if (Array.isArray(obj[table])) Store.saveList(col, rows(table).map(fn).filter(Boolean)); };
    put('items', 'items_master', r => s(r.item_name).trim() ? mk('item', r) : null);
    put('contacts', 'contacts', r => s(r.name).trim() ? mk('contact', r, s(r.sync_id)) : null);
    const invItems = group('invoice_items', 'invoice_id');
    put('invoices', 'invoices', r => s(r.invoice_no).trim() ? mk('invoice', Object.assign({}, r, { items: invItems.get(s(r.id)) || [] })) : null);
    const dcItems = group('challan_items', 'challan_id');
    put('challans', 'challans', r => s(r.challan_no).trim() ? mk('challan', Object.assign({}, r, { items: dcItems.get(s(r.id)) || [] })) : null);
    put('expenses', 'expenses', r => mk('expense', r, s(r.sync_id)));
    const purItems = group('purchase_items', 'purchase_id');
    put('purchases', 'purchases', r => mk('purchase', Object.assign({}, r, { items: purItems.get(s(r.id)) || [] }), s(r.sync_id)));
    put('accounts', 'ledger_accounts', r => s(r.name).trim() ? mk('account', r) : null);
    put('notes', 'notes', r => mk('note', r, s(r.sync_id)));
    ['employees', 'attendance', 'clock', 'timesheets', 'reimbursements', 'payroll', 'manpower', 'stays', 'hk', 'tenancies', 'banquets', 'orders', 'projects', 'bank', 'cobj', 'tickets'].forEach(col => { if (Array.isArray(obj[col])) Store.saveList(col, obj[col]); });
    if (web.hr) Store.set('hr', web.hr);
    if (web.hotel) Store.set('hotel', web.hotel);
    if (web.biz) Store.set('biz', web.biz);
    if (web.rental) Store.set('rental', web.rental);
    if (web.restaurant) Store.set('restaurant', web.restaurant);
    if (web.settings) Store.set('settings', web.settings);
    // A backup from before the inventory documents has none: the stock is then what its purchases and invoices say
    const inv = [];
    rows('sync_docs').forEach(r => { try { const d = JSON.parse(r.body); if (s(r.k).startsWith('ivt:')) inv.push(Object.assign(d, { id: s(r.k).slice(4) })); else if (r.k === 'roles') Store.set('roles', d); } catch (e) { /* an unreadable record is left out */ } });
    Store.saveList('inventory', inv);
    if (Array.isArray(obj.journal_vouchers) || Array.isArray(obj.journal)) {
      const lines = group('journal_lines', 'voucher_id');
      const list = rows('journal_vouchers').map(r => mk('journal', Object.assign({}, r, { lines: lines.get(s(r.id)) || [] }), s(r.sync_id)));
      // Backups from before multi-line vouchers hold one debit and one credit account per row
      rows('journal').forEach(r => list.push(mk('journal', { date: r.date, narration: r.narration, lines: [{ account: r.debit_account, side: 'Dr', amount: r.amount }, { account: r.credit_account, side: 'Cr', amount: r.amount }] })));
      Store.saveList('journal', list);
    }
    return { invoices: Store.list('invoices').length, items: Store.list('items').filter(i => !i.hidden).length, contacts: Store.list('contacts').length, company: co.length > 0 };
  }

  // Sync and backups always work on the whole lists, whatever part of them the login sees (Store.whole)
  const whole = (fn) => function () { const a = arguments; return Store.whole(() => fn.apply(null, a)); };
  global.AppFormat = { row, doc, KINDS, snapshot: whole(snapshot), apply: whole(apply), renumber: whole(renumber), exportTables: whole(exportTables), importTables: whole(importTables), isTables, sellerCode, isInter };
})(typeof window !== 'undefined' ? window : globalThis);
