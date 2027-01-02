/* BlitzBook web portal - New Invoice editor, quick item picker, print flow, Sales list, Credit / Debit notes. */
(function (global) {
  'use strict';
  const { esc, num, money, indianNumber } = U;

  /* GST is charged by a business that is registered for it and by no other: in India that takes a GSTIN in the Company
     Profile, not the registration type alone (a profile that was never filled in says Regular). The Company Profile
     takes a real GSTIN only for an account of its own (its check character is tested there); a student has the dummy
     GSTIN of the practice registration. Here the form of a GSTIN is enough. Without it the document is an INVOICE
     without tax components. */
  function gstRegistered(c) { c = c || Store.company(); if (!U.isIndia()) return true; const g = String(c.gstin || '').trim().toUpperCase(); return /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/.test(g); }
  function chargesGst() { const c = Store.company(); return c.gstType === 'Regular' && gstRegistered(c); }
  /* Whether an invoice carries GST is settled when it is made, and stays with it (inv.gstOn): the invoices of a business
     that was not registered then remain invoices without tax components after it registers, and the ones made from
     then on are tax invoices. An invoice that is not saved yet follows the Company Profile as it stands. A saved one
     that does not say (made before this was kept, or come from the app, which has no such column) is read from what it
     holds: tax on it means it was taxed; a rate on its lines and no tax means it was not. */
  function invGst(inv) {
    if (!inv || !inv.id) return chargesGst();
    if (typeof inv.gstOn === 'boolean') return inv.gstOn;
    const t = inv.totals || {};
    if (num(t.cgst) + num(t.sgst) + num(t.igst) > 0) return true;
    if (!inv.rcm && (inv.items || []).some(it => num(it.gst) > 0 && num(it.taxable) > 0)) return false;
    return chargesGst();
  }
  function isComposition() { return Store.company().gstType === 'Composition'; }
  // Outside India the company's own state / emirate is the one chosen in the profile (no code hides in a tax number there)
  function sellerStateCode() { if (!U.isIndia()) return U.stateCode(U.matchState(Store.company().homeState, '')) || U.stateCode(U.STATES[0]); const g = (Store.company().gstin || '').trim(); return /^\d{2}/.test(g) ? g.slice(0, 2) : '37'; }
  function sellerStateName() { return U.stateName(U.stateByCode(sellerStateCode())) || 'your state'; }
  // A GSTIN whose first two digits differ from ours belongs to another state; blank counts as local
  // A country with one tax (VAT, sales tax, Australian GST) has no split: its tax is carried whole, where India carries IGST
  function isInter(gstin) { if (!U.region().split) return true; const g = String(gstin || '').trim(); return /^\d{2}/.test(g) && g.slice(0, 2) !== sellerStateCode(); }
  function activity() { const a = Store.company().activity || ''; return a && !a.startsWith('Select') ? a : 'General'; }
  // A goods transport agency bills freight: its documents are consignment notes, with a consignor, a consignee,
  // the route and the vehicle, and GST on freight is usually paid by the recipient under reverse charge
  function isTransporter() { return activity().toLowerCase().includes('transport'); }
  // A restaurant, cafe or canteen (Food and Beverages): invoices carry the table number and the steward
  // A Food and Beverages company that trades or distributes (Company Profile) is not one: it bills like any goods business
  function isRestaurant() { return U.isRestaurantCo(Store.company()); }
  const stewards = () => global.HR && HR.employees ? HR.employees().map(e => e.name) : [];
  // Which extra fields an invoice needs: a restaurant the table and the steward, a service business its references,
  // a transporter the consignment, anyone moving goods the dispatch details
  function vertical() { const a = activity().toLowerCase(); return isRestaurant() ? 'restaurant' : isTransporter() ? 'transport' : /service|consult|software|it sector|profession|agency|clinic|hospital|education|school|coaching/.test(a) ? 'service' : 'goods'; }
  /* Other Details of a goods or a services invoice: the fields the company chose (Settings > Invoice Fields: the
     'settings' record, which the app reads too) and any field that already holds a value, so nothing typed is ever
     hidden. Destination and the vehicle sit in the open, the rest behind "Show additional details"; with none of the
     first three in use the rest are the card. A delivery challan keeps every field. */
  function otherCard(inv, challan) {
    const service = vertical() === 'service', F = global.Settings ? Settings.INV_FIELDS : [], o = inv.other;
    const shown = challan ? F.map(f => f.key) : Settings.invShown(service), on = F.filter(f => shown.includes(f.key) || String(o[f.f] || '').trim());
    const label = (f) => service && f.key === 'order_no' ? 'Order / PO No' : service && f.key === 'order_date' ? 'Order Date' : f.t;
    const input = (f) => UI.field(label(f), f.date ? UI.dateInput(f.id, o[f.f]) : UI.input(f.id, o[f.f]));
    const top = on.filter(f => !f.more), more = on.filter(f => f.more);
    return '<div class="card"><div class="hd">Other Details' + (challan ? '' : ' <span class="inline"><button type="button" class="link small" id="oFields" title="Choose the fields of Other Details for this company (Settings > Invoice Fields)">Add / remove fields</button></span>') + '</div><div class="bd">' +
      (top.length ? '<div class="grid3">' + top.map(input).join('') + '</div>' : '') +
      (top.length && more.length ? UI.check('oMore', 'Show additional details', more.some(f => String(o[f.f] || '').trim())) : '') +
      (more.length ? '<div id="moreBox" class="grid3' + (top.length ? ' hidden' : '') + '">' + more.map(input).join('') + '</div>' : '') +
      (on.length ? '' : '<div class="hint" style="margin:0">No field of Other Details is in use for this company: Add / remove fields brings them back.</div>') + '</div></div>';
  }
  // Reverse charge on a sale: in India only for notified services (transport, security, legal ...). In the UAE and
  // Australia a registered business may make a supply on which the recipient accounts for the tax (the UAE's domestic
  // reverse charge on gold, electronics and the like; an Australian reverse-charge agreement), so the tick is there for
  // any registered company. The US has no tax of this kind on a sale.
  function rcmAllowed() { if (!chargesGst()) return false; if (!U.isIndia()) return U.region().code !== 'US'; return activity().toLowerCase().includes('service') || isTransporter(); }
  function contactsOf(type) { return Store.list('contacts').filter(c => !type || (c.type || 'Customer') === type).sort((a, b) => a.name.localeCompare(b.name)); }
  // The PIN code of a buyer or a consignee: the one typed in its field, else the one written in the address (under the name)
  function partyPin(p) { const own = String((p && p.pin) || '').trim(); return /^[1-9]\d{5}$/.test(own) ? own : U.pinOf(String((p && p.name) || '').split('\n').slice(1).join(' ')); }
  // (a: one of the further addresses of the contact, ledger.js; what it leaves blank is the party's own)
  function partyFromContact(c, a) {
    if (a) { const g = a.gstin || c.gstin || ''; return { name: c.name + (a.address ? '\n' + a.address : ''), pin: a.pin || U.pinOf(a.address) || '', phone: a.phone || c.phone || '', email: c.email || '', gstin: g, state: U.matchState(a.state || (a.gstin ? '' : c.state), g) || U.stateByCode(sellerStateCode()), addrType: a.type || '' }; }
    return { name: c.name + (c.address ? '\n' + c.address : ''), pin: c.pin || '', phone: c.phone || '', email: c.email || '', gstin: c.gstin || '', state: U.matchState(c.state, c.gstin) || U.stateByCode(sellerStateCode()) };
  }
  function blankParty() { return { name: '', phone: '', email: '', gstin: '', state: U.stateByCode(sellerStateCode()) || U.STATES[0] }; }
  // Quick item and item master prices are what the customer pays, GST included. Invoice rows carry the rate before
  // GST, so the GST is worked back out of the price (to 4 decimals, so qty x rate x (1 + GST) lands on the price again).
  function exclRate(price, gst) { const p = num(price), g = chargesGst() ? num(gst) : 0; return p > 0 && g > 0 ? Math.round(p / (1 + g / 100) * 10000) / 10000 : p; }
  function inclPrice(rate, gst) { const g = chargesGst() ? num(gst) : 0; return U.round2(num(rate) * (1 + g / 100)); }
  function priceLabel() { return chargesGst() ? 'Unit Price ₹ (inclusive of tax)' : 'Unit Price ₹'; }
  // A line whose item is made under Inventory > Production & QC: it is sold by its chassis numbers (never on a challan)
  function serialOn(inv, it) { return inv.kind !== 'challan' && !inv.staff && !!global.Inv && !!Inv.tracked && Inv.tracked(it.desc); }
  function blankItem(sl) { return { sl, desc: '', hsn: '', gst: U.defaultRate(), inc: false, qty: '', uqc: 'NOS', rate: '', taxable: 0, totalIncl: 0, subSerial: '', subDesc: '', subInfo: '' }; }
  // Saved invoices, newest first: by date, then by number
  function invoices() {
    return Store.list('invoices').filter(i => i.kind === 'invoice').sort((a, b) => U.dateMs(b.date) - U.dateMs(a.date) || String(b.no).localeCompare(String(a.no), undefined, { numeric: true }));
  }
  // Delivery challans, newest first. They have a number series of their own (DC-0001, DC-0002 ...), and an
  // invoiceNo once they have been turned into an invoice.
  function challans() {
    return Store.list('challans').sort((a, b) => U.dateMs(b.date) - U.dateMs(a.date) || String(b.no).localeCompare(String(a.no), undefined, { numeric: true }));
  }
  function nextChallanNo() {
    let max = 0; Store.all('challans').forEach(d => { const m = /(\d+)\s*$/.exec(String(d.no || '')); if (m) max = Math.max(max, +m[1]); });
    return 'DC-' + String(max + 1).padStart(4, '0');
  }
  function stepChallanNo(no, dir) {
    const m = /^(.*?)(\d+)\s*$/.exec(String(no || '')); if (!m) return nextChallanNo();
    return m[1] + String(Math.max(1, +m[2] + dir)).padStart(m[2].length, '0');
  }
  function nextInvoiceNo() {
    const fmt = Store.company().invoiceFormat || U.DEFAULT_INVOICE_FORMAT;
    let max = 0; Store.all('invoices').forEach(i => { if (i.kind === 'invoice') max = Math.max(max, U.parseInvoiceCounter(fmt, i.no)); });
    return U.formatInvoiceNo(fmt, max + 1);
  }
  function stepInvoiceNo(s, delta) {
    const fmt = Store.company().invoiceFormat || U.DEFAULT_INVOICE_FORMAT;
    const cur = U.parseInvoiceCounter(fmt, s);
    if (cur > 0) return U.formatInvoiceNo(fmt, Math.max(1, cur + delta));
    const m = /(\d+)\s*$/.exec(s); if (!m) return s;
    const n = Math.max(0, parseInt(m[1], 10) + delta); return s.slice(0, m.index) + String(n).padStart(m[1].length, '0');
  }
  // Credit notes against an invoice cannot return more than the invoice; debit notes likewise against a purchase.
  // Returns what is still open on the referenced document (before GST), or -1 when the reference is unknown.
  function noteCap(kind, ref, exceptId) {
    ref = String(ref || '').trim(); if (!ref) return -1;
    let base;
    if (kind === 'CN') { const inv = Store.list('invoices').find(i => i.kind === 'invoice' && i.no === ref); if (!inv) return -1; base = num(inv.totals.taxable); }
    else { const p = Store.list('purchases').find(x => x.kind === 'PUR' && x.no === ref); if (!p) return -1; base = num(p.taxable); }
    const used = Store.list('notes').filter(x => x.kind === kind && x.ref === ref && x.id !== exceptId).reduce((s, x) => s + num(x.taxable), 0);
    return U.round2(base - used);
  }
  function creditNotesFor(invoiceNo) { return Store.list('notes').filter(x => x.kind === 'CN' && x.ref === invoiceNo).map(x => x.no); }
  /* Why a note is issued: picked from a list, with remarks typed beside it. The two are kept as one text in the
     note's reason ("Price adjustment: rate agreed at 450"), which is what the app keeps too, so a note made on either
     side reads the same on the other. A reason typed before the list existed shows as Other with its words as the
     remarks. */
  const NOTE_REASONS = { CN: ['Price adjustment', 'Quantity issue', 'Goods returned', 'Damaged or defective goods', 'Discount allowed', 'Wrong billing', 'Deficiency in service', 'Order cancelled', 'Other'],
    DN: ['Price adjustment', 'Quantity issue', 'Goods returned to supplier', 'Damaged or defective goods', 'Discount received', 'Wrong billing', 'Deficiency in service', 'Order cancelled', 'Other'] };
  function splitReason(kind, reason) {
    const list = NOTE_REASONS[kind] || NOTE_REASONS.CN, r = String(reason || '').trim(); if (!r) return { cat: '', remarks: '' };
    const hit = list.find(c => c !== 'Other' && (r.toLowerCase() === c.toLowerCase() || r.toLowerCase().startsWith(c.toLowerCase() + ': ')));
    return hit ? { cat: hit, remarks: r.slice(hit.length + 1).trim() } : { cat: 'Other', remarks: /^other$/i.test(r) ? '' : r.replace(/^other:\s*/i, '') };
  }
  function joinReason(cat, remarks) { remarks = String(remarks || '').trim(); return !cat ? remarks : cat === 'Other' ? (remarks || 'Other') : cat + (remarks ? ': ' + remarks : ''); }
  // The credit notes issued against an invoice, with what they come to
  function creditNotesOf(invoiceNo) { return Store.list('notes').filter(x => x.kind === 'CN' && x.ref === invoiceNo); }
  // The GST rate most of an invoice's value is at (a credit note against it starts from this rate)
  function invoiceRate(inv) { const by = new Map(); (inv.items || []).forEach(it => { if (!it.desc && !num(it.rate)) return; const k = String(num(it.gst)); by.set(k, (by.get(k) || 0) + num(it.qty) * num(it.rate)); }); let best = '0', top = -1; by.forEach((v, k) => { if (v > top) { top = v; best = k; } }); return best; }
  /* Credit invoices and what is still due on each as at a date (today when none is given): the invoice total less
     the receipts recorded against that invoice number and the credit notes adjusted against it on account. A
     receipt that names no invoice (or not a credit one) is money on account of the customer and is reported as
     such, so it still shows in the party balance but does not clear a particular invoice. days = age of the
     invoice, bucket = 0: up to 30 days, 1: 31-60, 2: 61-90, 3: over 90. */
  function outstanding(asAt) {
    const at = asAt == null ? Date.now() : asAt, key = (s) => String(s || '').trim().toLowerCase();
    const amountOf = (v) => (v.lines || []).filter(l => l.side === 'Dr').reduce((s, l) => s + num(l.amount), 0);
    const receipts = Store.list('journal').filter(j => j.vtype === 'receipt' && Books.inRange(j.date, null, at));
    // A receipt knocked off against several invoices carries its allocations; an older one names one invoice
    const allocs = (v) => Array.isArray(v.alloc) && v.alloc.length ? v.alloc : (key(v.ref) ? [{ no: v.ref, amount: amountOf(v) }] : []);
    const byRef = new Map(); receipts.forEach(v => allocs(v).forEach(a => { const k = key(a.no); if (k) byRef.set(k, (byRef.get(k) || 0) + num(a.amount)); }));
    const credited = new Map(); Store.list('notes').forEach(n => { if (n.kind === 'CN' && n.settle === 'Credit' && Books.inRange(n.date, null, at)) { const k = key(n.ref); credited.set(k, (credited.get(k) || 0) + num(n.total)); } });
    const all = [];
    invoices().forEach(i => {
      if (i.payment !== 'Credit' || !Books.inRange(i.date, null, at)) return;
      const total = num(i.totals.rounded) || num(i.totals.grand), received = byRef.get(key(i.no)) || 0, cn = credited.get(key(i.no)) || 0;
      const days = Math.max(0, Math.floor((at - U.dateMs(i.date)) / 86400000));
      all.push({ id: i.id, no: i.no, date: i.date, party: Books.partyName(i.buyer.name) || '(cash sale)', total, received, credited: cn, balance: U.round2(total - received - cn), days, bucket: days <= 30 ? 0 : days <= 60 ? 1 : days <= 90 ? 2 : 3 });
    });
    // The invoices an opening voucher brought forward from the earlier years (split.js), aged from their own date
    Books.openingBills('recv', at).forEach(b => {
      const received = byRef.get(key(b.no)) || 0, cn = credited.get(key(b.no)) || 0, days = Math.max(0, Math.floor((at - (U.dateMs(b.date) || at)) / 86400000));
      all.push({ id: b.id, no: b.no, date: b.date, party: b.party || '(cash sale)', total: b.amount, received, credited: cn, balance: U.round2(b.amount - received - cn), days, bucket: days <= 30 ? 0 : days <= 60 ? 1 : days <= 90 ? 2 : 3, opening: true });
    });
    // What a receipt does not knock off against a credit invoice stays on account of the party
    const nos = new Set(all.map(r => key(r.no))), onAccount = new Map();
    receipts.forEach(v => {
      const used = allocs(v).filter(a => nos.has(key(a.no))).reduce((s, a) => s + num(a.amount), 0), rest = U.round2(amountOf(v) - used);
      if (rest <= 0.005) return;
      const k = key(v.party); if (k) onAccount.set(k, { party: v.party, amount: (onAccount.get(k) || { amount: 0 }).amount + rest });
    });
    return { all, open: all.filter(r => r.balance > 0.005), onAccount: Array.from(onAccount.values()) };
  }
  // What is still due on one credit invoice, null when it is not a credit invoice
  function invoiceBalance(no) { const r = outstanding().all.find(x => x.no === String(no || '').trim()); return r ? r : null; }
  // On an invoice pack a saved invoice or note is not deleted (it used one invoice of the pack): say so and stop.
  // It can be opened, changed and saved again, which uses no further invoice of the pack.
  function packLocked(what) { if (Sub.isTimeActive() || !Sub.invoiceQuota()) return false; UI.alert('Invoice pack', 'On an invoice pack a saved ' + what + ' cannot be deleted. Open it, choose Edit, change it and Save; or issue a credit or debit note to cancel it.'); return true; }
  // Whether one more invoice / note may be saved on the pack; opens the subscription dialog when the pack is used up
  function packAllows() { if (Sub.canAddInvoice()) return true; UI.toast('Your invoice pack is used up. Buy another pack or a plan to continue.', 6000); Subscription.dialog(false); return false; }
  // An invoice with credit notes against it stays until those are deleted
  function deleteInvoice(inv, then) {
    if (packLocked('invoice')) return;
    if (U.lockStop(inv.date)) return;
    const cns = creditNotesFor(inv.no);
    if (cns.length) { UI.alert('Cannot Delete Invoice', 'Credit note' + (cns.length > 1 ? 's ' : ' ') + cns.join(', ') + ' ' + (cns.length > 1 ? 'were' : 'was') + ' issued against invoice ' + inv.no + '. Delete ' + (cns.length > 1 ? 'them' : 'it') + ' first.'); return; }
    UI.confirm('Delete Invoice', 'Delete invoice ' + inv.no + '? This cannot be undone.', () => {
      Store.delete('invoices', inv.id); // (a challan, stay, rent month or project bill that named it is open again: released, below)
      UI.toast('Invoice ' + inv.no + ' deleted'); then();
    }, 'Delete');
  }
  function deleteChallan(dc, then) {
    if (dc.invoiceNo) { UI.alert('Cannot Delete Challan', 'Delivery challan ' + dc.no + ' was turned into invoice ' + dc.invoiceNo + '. Delete that invoice first if the challan has to go.'); return; }
    UI.confirm('Delete Delivery Challan', 'Delete delivery challan ' + dc.no + '? This cannot be undone.', () => { Store.delete('challans', dc.id); UI.toast('Delivery challan ' + dc.no + ' deleted'); then(); }, 'Delete');
  }
  // What a saved document leaves behind: its items join the item master (an item already there keeps its
  // customised price and category) and a new buyer becomes a customer contact
  function absorb(inv) {
    inv.items.forEach(it => { const name = String(it.desc).trim(); if (!name || it.staff || it.auto) return; if (findMaster(name)) upsertMaster(name, { hsn: String(it.hsn).trim(), gst: String(it.gst), hidden: false }); else upsertMaster(name, Object.assign({ hsn: String(it.hsn).trim(), gst: String(it.gst) }, num(it.rate) > 0 ? { rate: inclPrice(it.rate, it.gst) } : {})); });
    const bn = inv.buyer.name.trim();
    if (bn) { const first = bn.split('\n')[0].trim(); const contacts = Store.list('contacts'); if (!contacts.find(x => x.name.toLowerCase() === first.toLowerCase())) { contacts.push({ id: U.uid(), createdAt: Date.now(), type: 'Customer', name: first, address: bn.split('\n').slice(1).join('\n').trim().toUpperCase(), pin: partyPin(inv.buyer), phone: inv.buyer.phone, email: inv.buyer.email.toLowerCase(), gstin: inv.buyer.gstin, state: inv.buyer.state, tds: false }); Store.saveList('contacts', contacts); } }
  }
  function newInvoice() {
    const c = Store.company(), no = nextInvoiceNo();
    // autoNo: the number the portal gave (not one typed over it). When it has gone to another invoice by the time
    // this one is saved (it arrived from another device while the form was open), Save takes the next number.
    return { id: null, kind: 'invoice', no, autoNo: no, date: U.today(), payment: 'Cash', rcm: false, buyer: blankParty(), sameShip: true, consignee: blankParty(),
      other: { destination: '', vehicleType: '', vehicleNo: '', transporter: '', deliveryNote: '', orderNo: '', orderDate: '', reference: '', info: '', lrNo: '', lrDate: '', origin: '', goods: '' }, items: [blankItem(1)], totals: {},
      // Payment due date (set for Credit invoices from the company's credit period) and whether the company's
      // terms & conditions print on this invoice
      dueDate: '', termsOn: c.termsOn !== false && !!c.terms, terms: c.terms || '' };
  }
  // A manpower and staffing agency starts every invoice on the staff sheet
  function newSalesInvoice() { const inv = newInvoice(); if (isStaffing()) { inv.staff = staffHeader(); inv.items = [blankStaff(1, inv.staff)]; } return inv; }
  // dd/mm/yyyy a number of days after a dd/mm/yyyy date
  function plusDays(date, days) { const ms = U.dateMs(date); if (!ms) return ''; const d = new Date(ms + Math.round(num(days)) * 86400000); return U.pad(d.getDate()) + '/' + U.pad(d.getMonth() + 1) + '/' + d.getFullYear(); }
  function dueDateFor(inv) { return inv.payment === 'Credit' ? plusDays(inv.date, Store.company().creditDays) : ''; }
  // Row maths, as in ItemRow.updateAmounts()
  function newChallan() { return Object.assign(newInvoice(), { kind: 'challan', no: nextChallanNo(), payment: 'Credit', invoiceNo: '' }); }
  // The invoice for a delivery challan: the same parties and goods, the challan number under Delivery Note
  function invoiceFromChallan(dc) {
    const copy = (v) => JSON.parse(JSON.stringify(v));
    return Object.assign(newInvoice(), { payment: 'Credit', buyer: copy(dc.buyer), sameShip: dc.sameShip, consignee: copy(dc.consignee), items: copy(dc.items).map((it, n) => Object.assign(it, { sl: n + 1 })),
      other: Object.assign({}, dc.other, { deliveryNote: dc.no }), fromChallan: dc.id });
  }
  // A copy of a saved invoice as a new one: the same buyer, consignee, goods, payment mode and terms under the next
  // number and today's date. What belongs to the original consignment (delivery note, order, e-way bill / reference,
  // vehicle and LR) is left blank; the due date follows the new date.
  function duplicateInvoice(src) {
    const copy = JSON.parse(JSON.stringify(src));
    ['id', 'createdAt', 'updatedAt', 'createdBy', 'updatedBy', 'fromChallan', 'totals', 'einv', 'ewb', 'skip', 'trans'].forEach(k => delete copy[k]);
    // A chassis number is sold once: the copy chooses its own
    (copy.items || []).forEach(it => { delete it.serials; });
    delete copy.uid; delete copy.autoNo;
    const inv = Object.assign(newInvoice(), copy, { id: null, no: nextInvoiceNo(), date: U.today(), duplicateOf: src.no,
      other: Object.assign({}, copy.other, { deliveryNote: '', orderNo: '', orderDate: '', reference: '', vehicleNo: '', lrNo: '', lrDate: '' }) });
    inv.items = (inv.items.length ? inv.items : [blankItem(1)]).map((it, n) => Object.assign(it, { sl: n + 1 }));
    // A staff sheet copied for the next bill: the same people, rates and charges, the period of the new date, no advances
    if (inv.staff) { Object.assign(inv.staff, staffPeriod(inv.date)); inv.items.forEach(it => { if (it.staff) it.staff.advance = ''; }); }
    inv.dueDate = dueDateFor(inv);
    return inv;
  }
  function computeItem(it, on) {
    const q = num(it.qty), g = (on === undefined ? chargesGst() : on) ? num(it.gst) : 0;
    // A person on a staff sheet: days or hours worked x rate, plus the overtime hours at their rate
    if (it.staff) { it.inc = false; it.taxable = U.round2(q * num(it.rate) + num(it.staff.ot) * num(it.staff.otRate)); it.totalIncl = U.round2(it.taxable * (1 + g / 100)); return; }
    if (!it.inc) { const r = num(it.rate); it.taxable = U.round2(q * r); it.totalIncl = U.round2(q * r * (1 + g / 100)); }
    else { const tot = num(it.totalIncl); it.taxable = U.round2(tot / (1 + g / 100)); it.rate = q > 0 ? U.round2(it.taxable / q) : 0; }
  }
  function isIntra(inv) { return U.region().split && String(inv.buyer.state || '').includes('(' + sellerStateCode() + ')'); }
  /* The place of supply of an invoice is the State chosen for the buyer: it decides integrated tax against central and
     State tax (isIntra). What is wrong with it, by the law: [{ stop, id, msg }], stop for what the law does not allow
     at all, the rest to be looked at before saving (Invoice.posGate asks). Read on 18 Dec 2026.
       IGST Act s. 10(1)(a)  goods that move: where the movement ends for delivery
                s. 10(1)(b)  goods sent to another person on the buyer's direction (bill to, ship to): the buyer's place
                s. 12(2)     services: a registered recipient's location (the State of the GSTIN); an unregistered
                             one's, where the address is on record, else the supplier's location
                s. 12(3)-(6) services on immovable property, lodging, restaurants, personal care, health, training,
                             and admission to an event: where the property is or the service is performed
       CGST Act s. 10(2)     a composition taxpayer makes no inter-State outward supply
       CGST Rules, rule 46   an invoice of 50,000 or more to an unregistered buyer carries the name and address of the
                             buyer and the address of delivery, with the State and its code */
  const POS_FIXED = [['9972', 'services on immovable property (renting, real estate)', 'the property is', '12(3)'], ['9954', 'construction services', 'the property is', '12(3)'], ['9963', 'accommodation, food and beverage services', 'the property is or the food is served', '12(3) and 12(4)'],
    ['99972', 'beauty and personal care services', 'the service is performed', '12(4)'], ['9993', 'health services', 'the service is performed', '12(4)'], ['9996', 'admission to an event or an amusement', 'the event is held', '12(6)']];
  function posIssues(inv) {
    const out = [], reg = U.region();
    if (!U.isIndia() || !reg.split || inv.kind === 'challan' || !(invGst(inv) || isComposition()) || (global.Currency && Currency.of(inv))) return out;
    const home = sellerStateCode(), b = inv.buyer || {}, bs = U.stateCode(b.state || ''), g = String(b.gstin || '').trim().toUpperCase(), gs = g.length === 15 ? g.slice(0, 2) : '', nm = (c) => U.stateName(U.stateByCode(c)) || c;
    const sacs = inv.items.filter(it => String(it.desc || '').trim()).map(it => String(it.hsn || (inv.staff && inv.staff.sac) || '').trim()), allSvc = sacs.length > 0 && sacs.every(h => /^99/.test(h)), tax = bs === home ? 'CGST and SGST' : 'IGST';
    const lines = String(b.name || '').split('\n').map(x => x.trim()).filter(Boolean), c = inv.consignee || {}, cs = inv.sameShip ? '' : U.stateCode(c.state || ''), cg = String(c.gstin || '').trim().toUpperCase();
    const add = (stop, id, msg) => out.push({ stop, id, msg });
    if (!bs) return out;
    if (isComposition() && bs !== home) add(true, 'bState', 'A composition taxpayer cannot make a supply to another State (CGST Act, section 10(2)). The buyer\'s State is ' + nm(bs) + ' and yours is ' + nm(home) + '.');
    // The goods go to the buyer itself in another State: the delivery ends there
    const self = cg ? cg === g : !String(c.name || '').trim() || String(c.name).split('\n')[0].trim().toLowerCase() === (lines[0] || '').toLowerCase();
    const sameParty = !inv.sameShip && cs && cs !== bs && !allSvc && !isTransporter() && self;
    // Bill to, ship to: the goods go to another person on the buyer's direction, and are supplied in the buyer's own State
    const third = !inv.sameShip && !allSvc && !isTransporter() && !self;
    if (sameParty) add(false, 'bState', 'The goods are delivered to the buyer in ' + nm(cs) + ', but the place of supply is taken as ' + nm(bs) + '. Goods that move are supplied where the delivery ends (IGST Act, section 10(1)(a)): choose ' + nm(cs) + ' as the buyer\'s State. Only when the goods go to another person on the buyer\'s direction is it the buyer\'s own State (section 10(1)(b)): then name that person as the consignee.');
    if (gs && gs !== bs && third) add(false, 'bState', 'Bill to, ship to: the goods go to ' + String(c.name || '').split('\n')[0].trim().slice(0, 40) + (cs ? ' in ' + nm(cs) : '') + ' on the buyer\'s direction, so the place of supply is the buyer\'s own State and not where the goods are sent (IGST Act, section 10(1)(b)). The buyer\'s GSTIN is of ' + nm(gs) + ' (' + gs + '), but the State chosen is ' + nm(bs) + ' (' + bs + ') and charges ' + tax + ': choose ' + nm(gs) + ' as the buyer\'s State.');
    else if (gs && gs !== bs && !(!inv.sameShip && cs === bs && !allSvc)) add(false, 'bState', 'The buyer\'s GSTIN is of ' + nm(gs) + ' (' + gs + '), but the State chosen is ' + nm(bs) + ' (' + bs + '). The State chosen is the place of supply and charges ' + tax + '. ' + (allSvc ? 'For a service to a registered person it is the State of the GSTIN (IGST Act, section 12(2)(a)), unless the service is tied to a place (section 12(3) to 12(7)).' : 'For goods it is where the delivery ends (IGST Act, section 10(1)(a)); when they go to another person on the buyer\'s direction it is the buyer\'s State (section 10(1)(b)).'));
    if (!g && allSvc && bs !== home && lines.length < 2) add(false, 'bName', 'A service to an unregistered buyer is supplied in the buyer\'s State only when the buyer\'s address is on record; without it the place of supply is your own State, ' + nm(home) + ' (IGST Act, section 12(2)(b)). Add the address under the buyer\'s name, or choose ' + nm(home) + '.');
    const fixed = POS_FIXED.find(f => sacs.some(h => h.indexOf(f[0]) === 0));
    if (fixed && bs !== home) add(false, 'bState', 'SAC ' + fixed[0] + ', ' + fixed[1] + ': the place of supply is where ' + fixed[2] + ', not the State of the buyer (IGST Act, section ' + fixed[3] + '). ' + nm(bs) + ' is chosen: choose the State where ' + fixed[2] + ' (' + nm(home) + ', when that is in your own State).');
    computeTotals(inv);
    if (!g && invGst(inv) && num(inv.totals.rounded) >= 50000 && lines.length < 2) add(false, 'bName', 'This invoice is of ' + U.money(inv.totals.rounded) + ' to a buyer without a GSTIN. From 50,000 the invoice carries the name and address of the buyer and the address of delivery, with the State and its code (CGST Rules, rule 46): give the name on the first line and the address under it.');
    return out;
  }
  // Whether an invoice is a bill to, ship to: [consignee, State code of the delivery], for what is said under the buyer
  function billShip(inv) {
    const b = inv.buyer || {}, c = inv.consignee || {}, g = String(b.gstin || '').trim().toUpperCase(), cg = String(c.gstin || '').trim().toUpperCase(), cn = String(c.name || '').split('\n')[0].trim();
    if (inv.sameShip || isTransporter() || !(cg ? cg !== g : cn && cn.toLowerCase() !== String(b.name || '').split('\n')[0].trim().toLowerCase())) return null;
    const sacs = inv.items.filter(it => String(it.desc || '').trim()).map(it => String(it.hsn || (inv.staff && inv.staff.sac) || '').trim());
    return sacs.length && sacs.every(h => /^99/.test(h)) ? null : [cn || cg, U.stateCode(c.state || '')];
  }
  /* The time of supply of an invoice: the day the tax on it becomes due, and so the return it is paid in.
       CGST Act s. 12(2)  goods: the date of the invoice, or the last day it should have been issued, whichever is
                          earlier; an invoice for goods is issued before or at the time of removal (s. 31(1)). An
                          advance for goods is not taxed when it is received (Notification 66/2017-Central Tax)
                s. 13(2)  services: the date of the invoice, when it is issued within 30 days of the service
                          (s. 31(2), rule 47), or the receipt of the payment, whichever is earlier; an invoice issued
                          later than that, the day the service was provided
                s. 12(3), 13(3)  under reverse charge the tax is the recipient's, and so is its time of supply
     Returns null where it does not apply, else { date, text, warn: [..] }. */
  function tosInfo(inv) {
    if (!U.isIndia() || !U.region().split || inv.kind !== 'invoice' || !invGst(inv) || !U.dateMs(inv.date)) return null;
    const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], month = (d) => { const x = new Date(U.dateMs(d)); return MON[x.getMonth()] + ' ' + x.getFullYear(); };
    const sacs = inv.items.filter(it => String(it.desc || '').trim()).map(it => String(it.hsn || (inv.staff && inv.staff.sac) || '').trim()), svc = sacs.length > 0 && sacs.every(h => /^99/.test(h)), warn = [];
    if (inv.rcm) return { date: inv.date, warn, text: 'Time of supply: the tax of this invoice is paid by the recipient under reverse charge, at the recipient\'s own time of supply (CGST Act, section ' + (svc ? '13(3)' : '12(3)') + '). You report its value in GSTR-1 of ' + month(inv.date) + '.' };
    let date = inv.date;
    if (!svc) {
      // The goods left before the invoice was made, on the delivery challan the invoice names
      const dn = String((inv.other || {}).deliveryNote || '').trim(), ch = inv.fromChallan || dn ? Store.list('challans').find(d => d.id === inv.fromChallan || (dn && String(d.no) === dn)) : null;
      const left = ch && U.dateMs(ch.date) && U.dateMs(ch.date) < U.dateMs(inv.date) ? [ch.date, 'delivery challan ' + ch.no] : null;
      if (left) { date = left[0]; warn.push('The goods left on ' + left[0] + ' (' + left[1].trim() + '), before the date of the invoice. An invoice for goods is issued before or at the time of removal (CGST Act, section 31(1)), and the time of supply is the earlier of the two days (section 12(2))' + (month(left[0]) !== month(inv.date) ? ': the tax belongs to the return of ' + month(left[0]) + ', not ' + month(inv.date) : '') + '. Goods sent on approval, for job work or where the quantity is not known at removal go on a challan and are invoiced later (rule 55).'); }
    }
    return { date, warn, text: 'Time of supply: <b>' + esc(date) + '</b>, ' + (date === inv.date ? 'the date of the invoice' : 'the day the goods left') + ' (CGST Act, section ' + (svc ? '13(2)' : '12(2)') + '): the tax is paid in the return of ' + month(date) + '.' +
      (svc ? ' For a service the invoice is issued within 30 days of the service; a payment received before the invoice is taxed on the day it is received.' : ' An advance for goods is not taxed when it is received.') };
  }
  function computeTotals(inv) {
    staffSync(inv);
    const intra = isIntra(inv); let taxable = 0, c = 0, s = 0, i = 0;
    const on = invGst(inv); inv.gstOn = on;
    inv.items.forEach(it => { computeItem(it, on); const tx = it.taxable, g = on ? num(it.gst) : 0; taxable += tx; if (intra) { c += tx * (g / 2) / 100; s += tx * (g / 2) / 100; } else i += tx * g / 100; });
    const rcm = inv.rcm && rcmAllowed();
    const grand = rcm ? taxable : taxable + c + s + i, rounded = Math.round(grand);
    inv.totals = { intra, taxable: U.round2(taxable), cgst: U.round2(c), sgst: U.round2(s), igst: U.round2(i), grand: U.round2(grand), rounded, words: U.toIndianWords(rounded) };
    return inv.totals;
  }

  // ------------------------------------------------------------ manpower and staffing invoices
  // A Services company of the type Manpower and Staffing Services (Company Profile) bills staff-wise. inv.staff is the
  // sheet: the billing period, the work site, the SAC and GST rate of every line and the charges on top of the wages.
  // Every person is an invoice line (desc = the name, qty = the days / hours / months worked, uqc = DAY / HRS / MON,
  // rate) with it.staff = { empId, designation, ot, otRate, advance }, so the books, the reports and the GST returns
  // read it like any invoice. The employer's PF and ESI and the service charge are lines worked out here (it.auto).
  // GST is on the full value; the advances come off the invoice total afterwards (U.staffAdvance).
  const STAFF_BASIS = [['DAY', 'Days'], ['HRS', 'Hours'], ['MON', 'Months']];
  const STAFF_SAC = [['998519', 'Other employment and labour supply services'], ['998513', 'Contract staffing services'], ['998514', 'Temporary staffing services'], ['998515', 'Long-term staffing (payroll) services'], ['998516', 'Temporary staffing to permanent placement'], ['998512', 'Permanent placement services'], ['998525', 'Guard / security services'], ['998533', 'General cleaning / housekeeping services']];
  function isStaffing() { return U.isStaffingCo(Store.company()); }
  // The month a bill raised on this date is usually for: the month just ended up to the 10th, else the month running
  function staffPeriod(date) { const d = new Date(U.dateMs(date) || Date.now()), m = new Date(d.getFullYear(), d.getMonth() - (d.getDate() <= 10 ? 1 : 0), 1); return { from: U.dmy(m), to: U.dmy(new Date(m.getFullYear(), m.getMonth() + 1, 0)) }; }
  // What the line of a staff invoice says: as on the last staff invoice (emptied there: a line a designation); Professional Charges to begin with
  const STAFF_PARTICULARS = ['Professional Charges', 'Manpower Supply Charges', 'Contract Staffing Charges', 'Security Services Charges', 'Housekeeping Services Charges', 'Facility Management Charges'];
  function staffParticulars() { const last = invoices().find(i => i.staff); return last && last.staff.particulars != null ? String(last.staff.particulars) : STAFF_PARTICULARS[0]; }
  // A new sheet takes the particulars, the SAC, the GST rate and the charges of the last staff invoice
  function staffHeader() {
    const last = invoices().find(i => i.staff), h = (last && last.staff) || {};
    return Object.assign({ site: '', particulars: staffParticulars(), sac: h.sac || '998519', gst: h.gst == null || h.gst === '' ? U.defaultRate() : String(h.gst), pfPct: h.pfPct || '', esiPct: h.esiPct || '', chargePct: h.chargePct || '', chargeOn: h.chargeOn === 'all' ? 'all' : 'wages', basis: h.basis === 'salary' ? 'salary' : 'rate', mdays: h.basis === 'salary' && h.mdays ? h.mdays : '' }, staffPeriod(U.today()));
  }
  function staffFields(s) { return Object.assign({ empId: '', designation: '', ot: '', otRate: '', advance: '', gross: '', mdays: '' }, s); }
  /* Billed on salary (staff.basis 'salary'): a person is billed the cost of their month, not days at a rate. The line
     keeps the monthly salary (it.staff.gross) and the days of the month it is worked on (it.staff.mdays, else the
     sheet's Month Days, else the days of the billing month); the quantity is the days present. The amount is the
     pro-rata CTC of U.wageRow: the pro-rata earnings and the employer's PF and ESI, so those two are not lines of
     their own. The people are listed on the wage sheet (Manpower.wageSheet); the invoice prints a line a designation. */
  const isSalary = (inv) => !!(inv && inv.staff && inv.staff.basis === 'salary');
  // The salary structure of the company (Settings record, `wage`; Manpower.wageDialog changes it). An invoice billed
  // on salary keeps the structure it was made with (staff.wage), so a change made later does not change its amounts
  const coWage = () => U.wageNorm((global.Settings ? Settings.doc() : {}).wage);
  // The pay rate of the roster as a month's salary: a rate per day or per hour is taken over the month days
  function monthlyPay(k, h) { const p = num(k.pay), md = staffMonthDays(h); return U.round2(k.payUnit === 'MON' ? p : k.payUnit === 'HRS' ? p * 8 * md : p * md); }
  function staffMonthDays(h, it) { const own = it && it.staff ? num(it.staff.mdays) : 0; if (own > 0) return own; if (num(h.mdays) > 0) return num(h.mdays); const t = U.dateMs(h.from) || Date.now(), d = new Date(t); return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); }
  function blankStaff(sl, h) { return Object.assign(blankItem(sl), { hsn: h.sac, gst: h.gst, uqc: 'DAY', staff: staffFields() }); }
  const staffRows = (inv) => inv.items.filter(it => !it.auto);
  // Brings the lines of a staff invoice in step with its sheet: every person carries the sheet's SAC and GST rate, and
  // the employer PF, employer ESI and service charge lines follow the wages
  function staffSync(inv) {
    if (!inv.staff || inv.kind === 'challan') return;
    const h = inv.staff, base = staffRows(inv), sal = h.basis === 'salary';
    if (sal && !h.wage) h.wage = coWage();
    base.forEach(it => {
      it.staff = staffFields(it.staff); if (!STAFF_BASIS.some(b => b[0] === it.uqc)) it.uqc = 'DAY'; it.hsn = h.sac; it.gst = h.gst;
      // On salary: the days present at the rate that makes the line the pro-rata CTC of the person; no overtime
      if (sal) { it.uqc = 'DAY'; it.staff.ot = ''; it.staff.otRate = ''; const q = num(it.qty); it.rate = q > 0 && num(it.staff.gross) > 0 ? Math.round(U.wageRow(it.staff.gross, staffMonthDays(h, it), q, h.wage).pro.ctc / q * 1e6) / 1e6 : 0; }   // six decimals: what the app keeps of a rate
      computeItem(it);
    });
    const wages = base.reduce((t, it) => t + it.taxable, 0), pf = sal ? 0 : U.round2(wages * num(h.pfPct) / 100), esi = sal ? 0 : U.round2(wages * num(h.esiPct) / 100);
    const all = h.chargeOn === 'all', charge = U.round2((all ? wages + pf + esi : wages) * num(h.chargePct) / 100);
    // The employer's PF and ESI are passed on as they are paid: no SAC and no GST on them; the service charge carries the sheet's
    const plain = (auto) => auto === 'pf' || auto === 'esi';
    const line = (auto, desc, amt) => amt > 0 ? Object.assign(blankItem(0), { auto, desc, hsn: plain(auto) ? '' : h.sac, gst: plain(auto) ? '0' : h.gst, qty: 1, uqc: 'OTH', rate: amt }) : null;
    inv.items = base.concat([line('pf', 'Employer PF contribution @ ' + num(h.pfPct) + '% of wages', pf), line('esi', 'Employer ESI contribution @ ' + num(h.esiPct) + '% of wages', esi),
      line('charge', sal ? 'Management fee @ ' + num(h.chargePct) + '% of the cost to company' : 'Service charge @ ' + num(h.chargePct) + '% of wages' + (all && pf + esi > 0 ? ' and employer PF / ESI' : ''), charge)].filter(Boolean));
    inv.items.forEach((x, n) => { x.sl = n + 1; });
  }
  /* The invoice of a client for a month, made from the Manpower roster (Manpower > Generate Invoice): the client is the
     buyer (the contact of that name when there is one), the month the billing period, and every person Manpower.billLines
     gives is a line with the days (or hours, months) worked, the bill rate and the overtime. inv.staff.mp remembers the
     month and whether the days came from the workings or the attendance. null when there is nothing to bill. */
  /* An invoice made from workings has an annexure to send with it: the workings themselves. Which one: 'staff' (a
     manpower invoice: days, rate, wages and overtime of each person), 'rent' (a month of a tenancy: the days let, the
     rent, the meter readings and other charges, what was collected) or 'stay' (a hotel stay: the folio night by
     night, the charges and the payments); '' for any other invoice. */
  function annexOf(inv) {
    if (!inv || inv.kind === 'challan') return '';
    if (inv.staff && global.Manpower && Manpower.printWorkings) return 'staff';
    if (global.Rental && Rental.annexSource && Rental.annexSource(inv)) return 'rent';
    if (global.Hotel && Hotel.annexSource && Hotel.annexSource(inv)) return 'stay';
    if (global.Projects && Projects.annexSource(inv)) return 'project';
    // The chassis numbers of what was sold from the finished goods (production.js)
    if (global.Inv && Inv.hasSerials && Inv.hasSerials(inv)) return 'serial';
    return '';
  }
  function manpowerInvoice(p) {
    const b = Manpower.billLines(p.client, p.month, p.source, p.basis, p.mdays);
    if (!b || !b.lines.length) return null;
    const inv = newInvoice(), [y, mo] = b.ym.split('-').map(Number), k = b.client.toLowerCase();
    const c = Store.list('contacts').find(x => (x.type || 'Customer') !== 'Supplier' && String(x.name || '').split('\n')[0].trim().toLowerCase() === k);
    inv.buyer = c ? partyFromContact(c) : Object.assign(blankParty(), { name: b.client });
    inv.sameShip = true; inv.consignee = JSON.parse(JSON.stringify(inv.buyer));
    inv.payment = 'Credit';   // a month's bill is paid after it is raised
    inv.staff = Object.assign(staffHeader(), { from: U.dmy(new Date(y, mo - 1, 1)), to: U.dmy(new Date(y, mo, 0)), site: b.site || '', mp: { month: b.ym, source: b.source }, basis: b.basis === 'salary' ? 'salary' : 'rate', mdays: b.basis === 'salary' ? b.mdays : '' });
    if (p.fee !== undefined && p.fee !== '') inv.staff.chargePct = String(p.fee);
    if (p.particulars != null) inv.staff.particulars = String(p.particulars).trim();
    inv.items = b.lines.map((l, n) => { const it = blankStaff(n + 1, inv.staff); it.desc = l.name; it.qty = l.qty; it.uqc = STAFF_BASIS.some(x => x[0] === l.uqc) ? l.uqc : 'DAY'; it.rate = l.rate; Object.assign(it.staff, { empId: l.empId || '', designation: l.designation || '', ot: l.ot || '', otRate: l.otRate || '', gross: l.gross || '', mdays: l.mdays || '' }); return it; });
    staffSync(inv);
    return inv;
  }
  // The people billed before and the employees under HR, by name: what a name typed on the sheet fills in (the
  // employee ID and designation, and from the last bill the unit and the rates). The salary under HR is never the rate.
  const roster = () => global.Manpower ? Manpower.billing() : [];
  function staffKnown() {
    const m = new Map();
    invoices().forEach(i => { if (i.staff) i.items.forEach(it => { const k = String(it.desc || '').trim().toLowerCase(); if (it.staff && k && !m.has(k)) m.set(k, { name: String(it.desc).trim(), empId: it.staff.empId || '', designation: it.staff.designation || '', uqc: it.uqc, rate: it.rate, otRate: it.staff.otRate || '' }); }); });
    // The Manpower roster (manpower.js) is where the code, the trade and the bill rate are kept up: they win over the last bill
    roster().forEach(r => { const k = r.name.toLowerCase(), x = m.get(k) || { name: r.name, empId: '', designation: '' }; if (r.empId) x.empId = r.empId; if (r.designation) x.designation = r.designation; if (num(r.rate) > 0) { x.rate = r.rate; x.uqc = r.uqc; x.otRate = r.otRate; } if (num(r.pay) > 0) { x.pay = r.pay; x.payUnit = r.uqc; } m.set(k, x); });
    (global.HR && HR.employees ? HR.employees() : []).forEach(e => { const k = String(e.name || '').trim().toLowerCase(); if (!k) return; const x = m.get(k); if (!x) m.set(k, { name: String(e.name).trim(), empId: e.code || '', designation: e.designation || '' }); else { if (!x.empId) x.empId = e.code || ''; if (!x.designation) x.designation = e.designation || ''; } });
    return m;
  }

  // ------------------------------------------------------------ item master helpers (shared with the Item Master screen)
  // Names are matched without regard to case: "Tea" and "tea" are the same item on every device
  function findMaster(name) { const k = String(name || '').trim().toLowerCase(); return k ? Store.list('items').find(x => String(x.name).trim().toLowerCase() === k) || null : null; }
  // Inserts or updates one item by name without dropping its other details
  function upsertMaster(name, fields) {
    const list = Store.list('items'), k = name.trim().toLowerCase();
    const at = list.findIndex(x => String(x.name).trim().toLowerCase() === k);
    if (at >= 0) Object.assign(list[at], fields, { updatedAt: Date.now() });
    else list.push(Object.assign({ id: U.uid(), createdAt: Date.now(), name: name.trim(), code: '', category: '', hsn: '', gst: U.defaultRate(), rate: '', hidden: false }, fields));
    Store.saveList('items', list);
  }
  function hideMaster(name) { upsertMaster(name, { hidden: true }); }
  function categories() { return Array.from(new Set(Store.items().map(i => i.category).filter(Boolean))).sort(); }
  // Suggestions for an item name box: every item, "Name - CODE" for items with a code, and the well-known HSN names
  function itemLabels() {
    const out = new Set();
    Store.items().slice().sort((a, b) => a.name.localeCompare(b.name)).forEach(i => { out.add(i.name); if (i.code) out.add(i.name + ' - ' + i.code); });
    Object.keys(U.HSN_MAP).forEach(n => out.add(n));
    return Array.from(out);
  }
  // The master item a typed name or "Name - CODE" suggestion stands for
  function itemFromLabel(text) {
    const t = String(text || '').trim().toLowerCase(); if (!t) return null;
    return Store.items().find(x => x.name.toLowerCase() === t || (x.code && (x.name + ' - ' + x.code).toLowerCase() === t)) || null;
  }

  // ------------------------------------------------------------ quick items (POS style picker)
  // Starter items per line of activity. A saved item with the same name replaces the sample; removing a sample
  // leaves a hidden item behind so it does not come back.
  const SAMPLES = {
    food: [['Tea / Chai', '2101', 'Beverages', '5', 20], ['Coffee', '2101', 'Beverages', '5', 30], ['Masala Chai', '2101', 'Beverages', '5', 25], ['Mineral Water 1L', '2201', 'Beverages', '18', 20], ['Soft Drink 300ml', '2202', 'Beverages', '40', 40],
      ['Veg Sandwich', '2106', 'Snacks', '5', 60], ['Cheese Burger', '2106', 'Snacks', '5', 100], ['Veg Pizza', '2106', 'Snacks', '5', 200], ['French Fries', '2106', 'Snacks', '5', 80], ['Masala Dosa', '2106', 'Snacks', '5', 90],
      ['Special Veg Thali', '2106', 'Meals', '5', 150], ['Special Non-Veg Thali', '2106', 'Meals', '5', 220], ['Red Sauce Pasta', '2106', 'Meals', '5', 120], ['Ice Cream Scoop', '2105', 'Desserts', '18', 50], ['Gulab Jamun (2 pcs)', '2106', 'Desserts', '5', 60]],
    retail: [['Cotton Shirt', '6205', 'Apparel', '5', 850], ['Denim Jeans', '6203', 'Apparel', '12', 1200], ['Leather Wallet', '4202', 'Accessories', '18', 450], ['Stainless Steel Bottle', '7323', 'Accessories', '18', 350], ['A4 Notebook', '4820', 'Stationery', '12', 80], ['Ball Pen Pack', '9608', 'Stationery', '18', 50]],
    service: [['Consulting Service', '9983', 'Professional', '18', 1500], ['Retainer Fee (per month)', '9983', 'Professional', '18', 25000], ['Professional Fee (per hour)', '9983', 'Professional', '18', 2000], ['Audit and Accounting Fee', '9982', 'Professional', '18', 15000], ['Legal Fee', '9982', 'Professional', '18', 10000],
      ['Software Development (per hour)', '9983', 'IT', '18', 1800], ['Website Design', '9983', 'IT', '18', 30000], ['Annual Maintenance Contract (AMC)', '9987', 'IT', '18', 12000], ['Cloud Hosting / Subscription', '9984', 'IT', '18', 2500],
      ['Design & Branding', '9983', 'Design & Marketing', '18', 2500], ['Digital Marketing (per month)', '9983', 'Design & Marketing', '18', 20000], ['Photography / Video', '9983', 'Design & Marketing', '18', 8000],
      ['Maintenance & Repair', '9987', 'Maintenance', '18', 800], ['Installation Fee', '9987', 'Maintenance', '18', 500], ['Service Visit Charges', '9987', 'Maintenance', '18', 350], ['Housekeeping (per month)', '9985', 'Facility', '18', 18000], ['Security Service (per month)', '9985', 'Facility', '18', 22000],
      ['Training Programme (per day)', '9992', 'Training', '18', 15000], ['Delivery & Logistics', '9968', 'Logistics', '18', 200], ['Travel and Out-of-pocket Expenses', '9983', 'Reimbursement', '18', 1000]],
    // Textile: a mill, a fabric or saree trader, a garment maker or shop, and job work on cloth. Fabric, yarn and job work
    // carry 5%; a garment 5% up to Rs 2,500 a piece and 18% above it (GST from 22 Sep 2025): the rate of an item is changed where it differs
    textile: [['Cotton Fabric (per metre)', '5208', 'Fabrics', '5', 120], ['Polyester Fabric (per metre)', '5407', 'Fabrics', '5', 90], ['Suiting (per metre)', '5515', 'Fabrics', '5', 450], ['Shirting (per metre)', '5208', 'Fabrics', '5', 220], ['Knitted Fabric (per kg)', '6006', 'Fabrics', '5', 380], ['Dress Material (set)', '5208', 'Fabrics', '5', 750],
      ['Cotton Saree', '5208', 'Sarees', '5', 900], ['Silk Saree', '5007', 'Sarees', '5', 4500], ['Synthetic Saree', '5407', 'Sarees', '5', 650],
      ['Shirt', '6205', 'Garments', '5', 850], ['Trousers', '6203', 'Garments', '5', 1100], ['Kurti', '6211', 'Garments', '5', 700], ['T-Shirt', '6109', 'Garments', '5', 350], ['Bedsheet (double)', '6302', 'Home Textiles', '5', 950], ['Towel', '6302', 'Home Textiles', '5', 250],
      ['Cotton Yarn (per kg)', '5205', 'Yarn', '5', 280], ['Polyester Yarn (per kg)', '5402', 'Yarn', '5', 140],
      ['Dyeing / Printing Job Work (per metre)', '998821', 'Job Work', '5', 18], ['Embroidery Job Work (per piece)', '998821', 'Job Work', '5', 120], ['Stitching / Tailoring Job Work (per piece)', '998821', 'Job Work', '5', 90]],
    // A marketing agency: retainers by the month, campaign and creative work, and media bought for the client (SAC 99836, 99837, 99839)
    marketing: [['Social Media Management (per month)', '998361', 'Retainers', '18', 25000], ['SEO Retainer (per month)', '998361', 'Retainers', '18', 20000], ['Performance Marketing Management Fee (per month)', '998361', 'Retainers', '18', 30000], ['Content Marketing Retainer (per month)', '998361', 'Retainers', '18', 18000],
      ['Campaign Strategy and Planning', '998361', 'Campaigns', '18', 40000], ['Creative Design (per creative)', '998391', 'Creative', '18', 1500], ['Logo and Brand Identity', '998391', 'Creative', '18', 35000], ['Video Production', '998361', 'Creative', '18', 50000], ['Copywriting (per piece)', '998361', 'Creative', '18', 2000],
      ['Influencer Campaign Management', '998361', 'Campaigns', '18', 30000], ['Market Research', '998371', 'Campaigns', '18', 45000], ['Website Design and Development', '998314', 'Digital', '18', 60000], ['Email / WhatsApp Campaign', '998361', 'Digital', '18', 8000],
      ['Media Spend - Google Ads (at actuals)', '998362', 'Media', '18', 50000], ['Media Spend - Meta Ads (at actuals)', '998362', 'Media', '18', 50000], ['Agency Commission on Media', '998362', 'Media', '18', 7500]],
    // An IT company: development and consulting by the hour or the project, support and AMC, hosting, licences and people by the month (SAC 99831, 99733)
    it: [['Software Development (per hour)', '998314', 'Development', '18', 1800], ['Web Application Development', '998314', 'Development', '18', 150000], ['Mobile App Development', '998314', 'Development', '18', 250000], ['UI / UX Design', '998314', 'Development', '18', 40000], ['Testing and QA (per hour)', '998314', 'Development', '18', 1200],
      ['IT Consulting (per hour)', '998313', 'Consulting', '18', 2500], ['Implementation and Onboarding', '998313', 'Consulting', '18', 50000], ['Training (per day)', '998313', 'Consulting', '18', 15000],
      ['Annual Maintenance Contract (AMC)', '998316', 'Support', '18', 60000], ['Support Retainer (per month)', '998313', 'Support', '18', 20000], ['Support Hours (per hour)', '998313', 'Support', '18', 1500], ['Hardware Maintenance and Repair', '998713', 'Support', '18', 3000],
      ['Cloud Hosting (per month)', '998315', 'Hosting & Licences', '18', 5000], ['Software Licence / Subscription', '997331', 'Hosting & Licences', '18', 12000], ['Domain and SSL (per year)', '998315', 'Hosting & Licences', '18', 2500],
      ['Staff Augmentation - Developer (per month)', '998313', 'People', '18', 120000]],
    // Real estate: what a developer bills a buyer (construction services 9954) and the charges on the way to possession
    realestate: [['Booking Amount', '9954', 'Sale of Units', '5', 100000], ['Instalment - Construction Linked', '9954', 'Sale of Units', '5', 500000], ['Preferential Location Charges (PLC)', '9954', 'Sale of Units', '5', 75000], ['Car Parking', '9954', 'Sale of Units', '5', 150000], ['Club Membership', '9995', 'Other Charges', '18', 50000],
      ['Maintenance Charges (advance)', '9972', 'Other Charges', '18', 36000], ['Legal and Documentation Charges', '9982', 'Other Charges', '18', 15000], ['Electricity and Water Connection Charges', '9954', 'Other Charges', '18', 25000], ['Brokerage / Commission', '9972', 'Brokerage', '18', 50000], ['Transfer / Assignment Fee', '9972', 'Other Charges', '18', 25000]],
    trade: [['Raw Material Pack', '9999', 'Materials', '18', 5000], ['Finished Goods Unit', '9999', 'Products', '18', 2500], ['Bulk Packaging Box', '4819', 'Packaging', '12', 150], ['Freight Charges', '9965', 'Logistics', '18', 1200]],
    // Goods transport: freight at 5% (reverse charge, or forward charge without ITC) and the usual extras
    transport: [['Freight Charges', '9965', 'Freight', '5', 5000], ['Door Delivery Charges', '9965', 'Freight', '5', 800], ['Detention / Halting Charges', '9965', 'Freight', '5', 1000], ['Loading & Unloading Charges', '9967', 'Handling', '18', 500], ['Toll & Parking Charges', '9965', 'Freight', '5', 300], ['Hamali / Labour Charges', '9967', 'Handling', '18', 400]],
    // Construction: the materials a builder or a building-material dealer bills, and the works contract and labour (SAC 9954)
    construction: [['Cement (50 kg bag)', '2523', 'Building Materials', '18', 380], ['TMT Steel Bar (per kg)', '7214', 'Building Materials', '18', 65], ['River Sand (per tonne)', '2505', 'Building Materials', '5', 1500], ['Aggregate / Jelly 20 mm (per tonne)', '2517', 'Building Materials', '5', 1100], ['Solid Concrete Block', '6810', 'Building Materials', '18', 45], ['Ready Mix Concrete M20 (per cu.m)', '3824', 'Building Materials', '18', 4800],
      ['Vitrified Floor Tiles (per box)', '6907', 'Finishing', '18', 950], ['Wall Putty (40 kg bag)', '3214', 'Finishing', '18', 850], ['Emulsion Paint (20 L)', '3209', 'Finishing', '18', 4200],
      ['PVC Pipe 4 inch (3 m)', '3917', 'Plumbing & Electrical', '18', 520], ['Electrical Wire 1.5 sq mm (90 m coil)', '8544', 'Plumbing & Electrical', '18', 1650],
      ['Civil Works Contract (per sq ft)', '9954', 'Works & Labour', '18', 1800], ['Masonry Labour Charges (per day)', '9954', 'Works & Labour', '18', 900], ['Plastering Work (per sq ft)', '9954', 'Works & Labour', '18', 45], ['Painting Work (per sq ft)', '9954', 'Works & Labour', '18', 22], ['Earthwork Excavation (per hour)', '9954', 'Works & Labour', '18', 1200]],
    // Medical: a pharmacy's medicines and consumables, and the exempt health care services of a clinic or a lab (SAC 9993)
    medical: [['Paracetamol 500 mg (strip of 10)', '3004', 'Medicines', '5', 20], ['Amoxicillin 500 mg (strip of 10)', '3004', 'Medicines', '5', 85], ['Cough Syrup 100 ml', '3004', 'Medicines', '5', 95], ['ORS Sachet', '3004', 'Medicines', '5', 22], ['Pain Relief Gel 30 g', '3004', 'Medicines', '5', 110], ['Antiseptic Liquid 100 ml', '3808', 'Medicines', '18', 75],
      ['Surgical Gloves (pair)', '4015', 'Surgical & Consumables', '5', 25], ['Bandage Roll', '3005', 'Surgical & Consumables', '5', 30], ['Cotton Roll 100 g', '3005', 'Surgical & Consumables', '5', 60], ['Disposable Syringe 5 ml', '9018', 'Surgical & Consumables', '5', 8], ['Face Mask (pack of 10)', '6307', 'Surgical & Consumables', '5', 50],
      ['Digital Thermometer', '9025', 'Devices', '5', 250], ['BP Monitor', '9018', 'Devices', '5', 1800], ['Glucometer Test Strips (50)', '3822', 'Devices', '5', 750],
      ['Doctor Consultation', '9993', 'Health Services', '0', 500], ['Blood Test (CBC)', '9993', 'Health Services', '0', 300], ['X-Ray', '9993', 'Health Services', '0', 400], ['Dressing / Injection Charges', '9993', 'Health Services', '0', 100]],
    general: [['General Goods Item', '9999', 'General', '18', 100], ['Standard Product Unit', '9999', 'General', '18', 250], ['Service Charge', '9987', 'General', '18', 500]]
  };
  const MEDICAL = /medical|pharma|clinic|hospital/;
  function quickLabel(act) { const a = String(act || '').toLowerCase(); return /food|beverage/.test(a) ? 'Food Items' : a.includes('transport') ? 'Freight Services' : a.includes('construct') ? 'Materials & Works' : MEDICAL.test(a) ? 'Medicines & Services' : a.includes('textile') ? 'Fabrics & Garments' : a.includes('marketing') ? 'Marketing Services' : a.includes('it sector') ? 'IT Services' : a.includes('service') ? 'Services' : /retail|wholesale|manufactur/.test(a) ? 'Products' : 'Items'; }
  /* The trades whose starter items any business can add to its own quick items (the Quick dialog, "Add items of"): a
     General business bills whatever it sells, and a business of one line now and then sells something of another.
     What is added is kept for the company on this device (blitzbook.trades.<books>), so the next invoice has it too. */
  const TRADES = [['retail', 'Retail shop'], ['textile', 'Textile: fabrics and garments'], ['wholesale', 'Manufacturing and wholesale'], ['food', 'Food and beverages'], ['medical', 'Medical'], ['construct', 'Construction: materials and works'],
    ['service', 'Services'], ['it sector', 'IT'], ['marketing', 'Marketing'], ['transport', 'Transport: freight'], ['real estate', 'Real estate']];
  const tradesKey = () => 'blitzbook.trades.' + (Store.cid || Store.uid || '');
  function tradesOn() { try { const l = JSON.parse(localStorage.getItem(tradesKey()) || '[]'); return Array.isArray(l) ? l.filter(k => TRADES.some(t => t[0] === k)) : []; } catch (e) { return []; } }
  function tradesSave(l) { try { localStorage.setItem(tradesKey(), JSON.stringify(l)); } catch (e) { /* blocked */ } }
  // (kind: the starter set of a line of activity whatever the company's main one is - a hotel's own restaurant asks for 'food')
  function quickItems(kind) {
    const a = String(kind || activity()).toLowerCase();
    const own = sampleSet(a), seen = new Set(own.map(x => x[0].toLowerCase()));
    // The trades added to the company's own (not for a set asked for by name)
    const set = own.concat(kind ? [] : tradesOn().reduce((l, k) => l.concat(sampleSet(k).filter(x => !seen.has(x[0].toLowerCase()) && seen.add(x[0].toLowerCase()))), []));
    return quickMenu(set);
  }
  function sampleSet(a) {
    return /food|beverage/.test(a) ? SAMPLES.food : a.includes('retail') ? SAMPLES.retail : a.includes('transport') ? SAMPLES.transport : a.includes('real estate') ? SAMPLES.realestate : a.includes('construct') ? SAMPLES.construction : MEDICAL.test(a) ? SAMPLES.medical : a.includes('textile') ? SAMPLES.textile : a.includes('marketing') ? SAMPLES.marketing : a.includes('it sector') ? SAMPLES.it : a.includes('service') ? SAMPLES.service : /manufactur|wholesale/.test(a) ? SAMPLES.trade : SAMPLES.general;
  }
  function quickMenu(set) {
    // The samples carry India's HSN codes and GST rates: another country gets them at its own usual rate, without a code
    const home = U.isIndia(), items = set.map(x => ({ name: x[0], hsn: home ? x[1] : '', category: x[2], gst: home ? x[3] : U.defaultRate(), rate: x[4], code: '', qty: 0 }));
    Store.list('items').slice().sort((x, y) => String(x.name).localeCompare(String(y.name))).forEach(m => {
      if (!String(m.name || '').trim()) return;
      const at = items.findIndex(q => q.name.toLowerCase() === m.name.trim().toLowerCase()), hasRate = m.rate !== '' && m.rate != null;
      if (m.hidden) { if (at >= 0) items.splice(at, 1); return; }
      if (at < 0) items.push({ name: m.name, hsn: m.hsn || '', category: m.category || 'Catalog', gst: m.gst || U.defaultRate(), rate: hasRate ? num(m.rate) : 100, code: m.code || '', qty: 0 });
      else { const q = items[at]; if (m.hsn) q.hsn = m.hsn; q.gst = m.gst || U.defaultRate(); if (hasRate) q.rate = num(m.rate); if (m.category) q.category = m.category; q.code = m.code || ''; }
    });
    return items;
  }
  const Quick = {
    grid: false, items: quickItems,
    // Add (item == null) or customise an item. Saved to the item master so it persists.
    editItem(item, onSaved) {
      const cfItem = item ? (findMaster(item.name) || item) : {};
      const bg = UI.modal({ title: item ? 'Customise Item' : 'Add Item', body: '<div class="grid2">' + UI.field('Item Name', UI.input('mName', item ? item.name : ''), { req: true, span: true }) +
        UI.field('Item Code', UI.input('mCode', item ? item.code : '', { placeholder: 'e.g. SKU-101', attrs: ' maxlength="20" style="text-transform:uppercase"' })) + UI.field('Category', UI.input('mCat', item ? item.category : '', { placeholder: 'e.g. Beverages', list: 'mCatDl' }) + UI.datalist('mCatDl', categories())) +
        UI.field('HSN / SAC', UI.input('mHsn', item ? item.hsn : '', { attrs: ' inputmode="numeric"' })) + UI.field('GST Rate %', UI.select('mGst', U.GST_RATES, item ? item.gst : U.defaultRate())) +
        UI.field(priceLabel(), UI.input('mRate', item && item.rate !== '' && item.rate != null ? num(item.rate).toFixed(2) : '', { type: 'number', placeholder: '0.00', attrs: ' step="any" min="0"' }), chargesGst() ? { hint: 'The price the customer pays; the GST is worked back out of it on the invoice' } : {}) + (global.CustomFields ? CustomFields.inputs('item', cfItem) : '') + '</div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }].concat(item ? [{ label: 'Remove', cls: 'red outline', onClick: () => { hideMaster(item.name); UI.toast(item.name + ' removed from quick items'); onSaved(); } }] : []).concat([{ label: 'Save', cls: 'green', onClick: (bg) => {
          const v = (id) => UI.val(id, bg).trim(), name = U.nameCase(v('mName'));
          if (!name) { UI.mark('mName', true, bg); UI.toast('Item name is required'); return false; }
          if (num(v('mRate')) < 0) { UI.mark('mRate', true, bg); UI.toast('Enter a valid price'); return false; }
          const renamed = item && item.name.toLowerCase() !== name.toLowerCase();
          if ((!item || renamed) && Store.items().some(x => x.name.toLowerCase() === name.toLowerCase())) { UI.toast('An item with this name already exists'); return false; }
          // Renaming leaves the old entry behind as hidden so a built-in sample does not reappear
          if (renamed) hideMaster(item.name);
          const fields = { name, hsn: v('mHsn'), code: v('mCode').toUpperCase(), gst: v('mGst'), rate: num(v('mRate')), category: U.nameCase(v('mCat')) || 'Catalog', hidden: false };
          // The company's own fields of an item (Settings > Custom Fields)
          if (global.CustomFields && CustomFields.of('item').length) { const rec = Object.assign({}, cfItem, fields); if (!CustomFields.collect(bg, 'item', rec)) return false; fields.cf = rec.cf || {}; }
          upsertMaster(name, fields);
          UI.toast('Item saved'); onSaved();
        } }]) });
      if (global.CustomFields) CustomFields.wire(bg, 'item', JSON.parse(JSON.stringify(cfItem)));
      return bg;
    },
    // Price (and GST) of a quick item for this invoice only
    price(item, gstOn, reload, redraw) {
      UI.modal({ title: item.name, body: '<div class="grid2 keep2">' + UI.field(priceLabel(), UI.input('qpRate', num(item.rate).toFixed(2), { type: 'number', attrs: ' step="any" min="0"' })) + (gstOn ? UI.field('GST Rate %', UI.select('qpGst', U.GST_RATES, item.gst)) : '') + '</div>' +
        '<div class="hint">Applies to this invoice only. Use "Customise Item" to change the saved name, category, HSN or price.</div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Customise Item', cls: 'outline', onClick: () => { Quick.editItem(item, reload); } }, { label: 'Apply', cls: 'green', onClick: (bg) => {
          const p = UI.val('qpRate', bg).trim();
          if (p !== '' && (isNaN(parseFloat(p)) || parseFloat(p) < 0)) { UI.mark('qpRate', true, bg); UI.toast('Enter a valid price'); return false; }
          item.rate = num(p); if (gstOn) item.gst = UI.val('qpGst', bg);
          redraw();
        } }] });
    },
    // Rename a category (every item in it moves to the new name) or remove it (items go to "Catalog")
    category(cat, menu, reload) {
      const move = (to) => { menu.forEach(q => { if (String(q.category).toLowerCase() === cat.toLowerCase()) upsertMaster(q.name, Object.assign({ category: to, hidden: false, gst: q.gst, rate: q.rate }, q.hsn ? { hsn: q.hsn } : {})); }); UI.toast('Category updated'); reload(); };
      UI.menu('Category: ' + cat, ['Rename category', 'Remove category (items move to Catalog)'], (i) => {
        if (i === 1) { move('Catalog'); return; }
        UI.prompt('Rename Category', 'Category', cat, (v) => { const name = U.nameCase(v); if (name && name.toLowerCase() !== cat.toLowerCase()) move(name); }, { okLabel: 'Rename' });
      });
    },
    open(inv, onApply) {
      const label = quickLabel(activity()), gstOn = chargesGst();
      let menu = quickItems(), cat = 'All';
      // Start from what is already on the invoice
      const fromInvoice = () => menu.forEach(q => { const r = inv.items.find(x => String(x.desc).trim().toLowerCase() === q.name.toLowerCase()); if (r) { q.qty = Math.floor(num(r.qty)); if (num(r.rate) > 0) q.rate = num(r.rate); q.gst = String(r.gst); } });
      fromInvoice();
      const bg = UI.modal({ title: 'Quick ' + label, wide: true, focus: false,
        body: '<div class="qbar"><input id="qSearch" placeholder="Search ' + esc(label.toLowerCase()) + '..."><button class="btn sm green" id="qAdd">+ Add</button><button class="btn sm outline" id="qView" title="List / grid view"></button></div>' +
          // The starter items of another trade, for a business that sells something of it too (a General business: whatever it needs)
          '<div class="qbar" style="margin-top:6px"><select id="qTrade" style="width:auto;min-height:34px" title="Adds the usual items of that trade to this list, with their HSN / SAC codes and GST rates; change or remove any of them afterwards"><option value="">Add items of another line of business…</option>' + TRADES.map(t => '<option value="' + t[0] + '">' + esc(t[1]) + (tradesOn().includes(t[0]) ? ' (added)' : '') + '</option>').join('') + '</select><span class="small muted" id="qTradeOn"></span></div>' +
          '<div class="qcats" id="qCats"></div><div class="qsum" id="qSum"></div><div id="qList"></div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Apply to Invoice', cls: 'green', onClick: () => { onApply(menu); } }] });
      const cats = () => ['All'].concat(Array.from(new Set(menu.map(q => q.category).filter(Boolean))));
      const summary = () => { const n = menu.reduce((s, q) => s + q.qty, 0), t = menu.reduce((s, q) => s + q.qty * q.rate, 0); $('#qSum', bg).textContent = n ? 'Selected: ' + n + (n === 1 ? ' item' : ' items') + '   |   Total: ₹ ' + t.toFixed(2) : 'Nothing selected yet. Tap + on an item to add it.'; };
      const sub = (q) => [q.code, q.category, q.hsn && 'HSN ' + q.hsn].filter(Boolean).join(' · ');
      const drawCats = () => {
        const list = cats(); if (!list.includes(cat)) cat = 'All';
        $('#qCats', bg).innerHTML = list.map(c => '<button class="btn sm ' + (c === cat ? '' : 'outline') + '" data-c="' + esc(c) + '">' + esc(c) + '</button>').join('') + (cat !== 'All' ? '<button class="link" id="qCatEdit" title="Rename or remove this category">' + icon('edit') + ' ' + esc(cat) + '</button>' : '');
        $$('[data-c]', bg).forEach(b => b.onclick = () => { cat = b.dataset.c; drawCats(); draw(); });
        if ($('#qCatEdit', bg)) $('#qCatEdit', bg).onclick = () => Quick.category(cat, menu, reload);
      };
      const draw = () => {
        const q = $('#qSearch', bg).value.trim().toLowerCase();
        const shown = menu.filter(x => (cat === 'All' || String(x.category).toLowerCase() === cat.toLowerCase()) && (!q || x.name.toLowerCase().includes(q) || (x.code && x.code.toLowerCase().includes(q))));
        $('#qView', bg).innerHTML = Quick.grid ? icon('list') : icon('grid');
        $('#qList', bg).className = 'qlist' + (Quick.grid ? ' grid' : '');
        $('#qList', bg).innerHTML = shown.map(x => '<div class="qitem' + (x.qty > 0 ? ' on' : '') + '" data-n="' + esc(x.name) + '"><div class="qname"><b>' + esc(x.name) + '</b><span>' + esc(sub(x)) + '</span></div>' +
          '<div class="qside"><button class="qprice" data-price>₹ ' + num(x.rate).toFixed(2) + (gstOn ? ' incl. · GST ' + esc(x.gst) + '%' : '') + '  ' + icon('edit') + '</button>' +
          '<div class="qstep"><button data-d="-1" aria-label="Less">−</button><input type="number" min="0" step="1" value="' + x.qty + '" aria-label="Quantity"><button data-d="1" aria-label="More">+</button></div></div></div>').join('') ||
          '<div class="empty">' + esc(q ? "No matching " + label.toLowerCase() + " found for '" + q + "'." : 'No ' + label.toLowerCase() + ' in this category. Tap "+ Add" to create one.') + '</div>';
        $$('.qitem', bg).forEach(el => {
          const x = menu.find(m => m.name === el.dataset.n), input = $('input', el);
          const set = (n) => { x.qty = Math.max(0, Math.floor(num(n))); input.value = x.qty; el.classList.toggle('on', x.qty > 0); summary(); };
          $$('[data-d]', el).forEach(b => b.onclick = () => set(x.qty + (+b.dataset.d)));
          input.addEventListener('input', () => { x.qty = Math.max(0, Math.floor(num(input.value))); el.classList.toggle('on', x.qty > 0); summary(); });
          input.addEventListener('blur', () => set(input.value));
          $('[data-price]', el).onclick = () => Quick.price(x, gstOn, reload, () => { draw(); summary(); });
        });
      };
      // After an item is added or customised: read the master again, keeping quantities already chosen
      const reload = () => {
        const qty = new Map(menu.filter(x => x.qty > 0).map(x => [x.name.toLowerCase(), x.qty]));
        menu = quickItems(); menu.forEach(x => { if (qty.has(x.name.toLowerCase())) x.qty = qty.get(x.name.toLowerCase()); });
        drawCats(); draw(); summary();
      };
      // Another trade's items are added to the list, or taken off again when chosen a second time
      const tradeNote = () => { const on = tradesOn(); $('#qTradeOn', bg).textContent = on.length ? 'Added: ' + on.map(k => (TRADES.find(t => t[0] === k) || [k, k])[1]).join(', ') + '. Choose one again to take it off.' : ''; Array.from($('#qTrade', bg).options).forEach(o => { const t = TRADES.find(x => x[0] === o.value); if (t) o.textContent = t[1] + (on.includes(t[0]) ? ' (added)' : ''); }); };
      $('#qTrade', bg).onchange = (e) => { const k = e.target.value; e.target.value = ''; if (!k) return; const on = tradesOn(), had = on.includes(k); tradesSave(had ? on.filter(x => x !== k) : on.concat([k])); cat = 'All'; reload(); tradeNote();
        UI.toast(had ? 'The items of ' + TRADES.find(t => t[0] === k)[1] + ' are taken off the list (the ones you have used stay)' : 'The items of ' + TRADES.find(t => t[0] === k)[1] + ' are added: tap + on what you sell', 4000, 'ok'); };
      tradeNote();
      $('#qSearch', bg).addEventListener('input', draw);
      $('#qAdd', bg).onclick = () => Quick.editItem(null, reload);
      $('#qView', bg).onclick = () => { Quick.grid = !Quick.grid; draw(); };
      drawCats(); draw(); summary();
    },
    // The menu belongs to the invoice it was opened on: it goes when another document is opened
    closeMenu() { $$('#dialogs .modal-bg').forEach(b => { if ($('#mSecs', b)) b.remove(); }); },
    // A restaurant's menu, laid out like a food ordering app: the categories down the side, the dishes of each under
    // its heading. Tapping a dish puts it on the invoice straight away (onChange after every tap); ADD turns into − n +.
    menu(inv, onChange) {
      Quick.closeMenu();
      const gstOn = chargesGst();
      let menu = quickItems(), active = '';
      menu.forEach(q => { const r = inv.items.find(x => String(x.desc).trim().toLowerCase() === q.name.toLowerCase()); if (r) { q.qty = Math.floor(num(r.qty)); if (num(r.rate) > 0) q.rate = inclPrice(r.rate, r.gst); q.gst = String(r.gst); } });
      const bg = UI.modal({ title: 'Menu', wide: true, focus: false,
        body: '<div class="qbar"><input id="mSearch" placeholder="Search the menu..."><button class="btn sm green" id="mAdd">+ Add Dish</button></div>' +
          '<div class="menu2"><div class="mcats" id="mCats"></div><div class="msecs" id="mSecs"></div></div><div class="qsum" id="mSum"></div>',
        buttons: [{ label: 'Go to Invoice →', cls: 'green' }] });
      const secs = $('#mSecs', bg), catOf = (x) => String(x.category || '').trim() || 'Catalog';
      const shown = () => { const q = $('#mSearch', bg).value.trim().toLowerCase(); return menu.filter(x => !q || x.name.toLowerCase().includes(q) || (x.code && x.code.toLowerCase().includes(q))); };
      const groups = () => { const m = new Map(); shown().forEach(x => { const c = catOf(x); if (!m.has(c)) m.set(c, []); m.get(c).push(x); }); return m; };
      const summary = () => { const n = menu.reduce((s, q) => s + q.qty, 0), t = menu.reduce((s, q) => s + q.qty * q.rate, 0); $('#mSum', bg).textContent = n ? n + (n === 1 ? ' item' : ' items') + ' on the invoice   |   ₹ ' + t.toFixed(2) : 'Tap a dish to add it to the invoice.'; };
      let picked = '';
      const mark = () => $$('#mCats button', bg).forEach(b => b.classList.toggle('on', b.dataset.c === active));
      const drawCats = (g) => {
        if (!g.has(active)) active = g.size ? g.keys().next().value : '';
        $('#mCats', bg).innerHTML = Array.from(g).map(([c, list]) => { const n = list.reduce((s, x) => s + x.qty, 0); return '<button data-c="' + esc(c) + '"><span>' + esc(c) + '</span><i' + (n ? ' class="has"' : '') + '>' + (n || list.length) + '</i></button>'; }).join('');
        $$('#mCats button', bg).forEach(b => b.onclick = () => { active = picked = b.dataset.c; mark(); const sec = $$('.msec', secs).find(s => s.dataset.c === active); if (sec) secs.scrollTop = sec.offsetTop; });
        mark();
      };
      const act = (x) => x.qty > 0 ? '<div class="mstep"><button data-d="-1" aria-label="Less">−</button><b>' + x.qty + '</b><button data-d="1" aria-label="More">+</button></div>' : '<button class="madd" data-d="1">ADD</button>';
      const draw = () => {
        const g = groups(), top = secs.scrollTop, q = $('#mSearch', bg).value.trim();
        secs.innerHTML = Array.from(g).map(([c, list]) => '<div class="msec" data-c="' + esc(c) + '"><h4>' + esc(c) + ' <span>(' + list.length + ')</span><button class="link" data-cat title="Rename or remove this category">' + icon('edit') + '</button></h4>' +
          list.map(x => '<div class="mitem' + (x.qty > 0 ? ' on' : '') + '" data-n="' + esc(x.name) + '"><div class="qname"><b>' + esc(x.name) + '</b><button class="qprice" data-price title="Change the price">₹ ' + num(x.rate).toFixed(2) + (gstOn ? ' incl. · GST ' + esc(x.gst) + '%' : '') + '  ' + icon('edit') + '</button></div>' + act(x) + '</div>').join('') + '</div>').join('') ||
          '<div class="empty">' + esc(q ? "No dish found for '" + q + "'." : 'The menu is empty. Tap "+ Add Dish" to create one.') + '</div>';
        secs.scrollTop = top;
        $$('.msec', secs).forEach(sec => { $('[data-cat]', sec).onclick = () => Quick.category(sec.dataset.c, menu, reload); });
        $$('.mitem', secs).forEach(el => {
          const x = menu.find(m => m.name === el.dataset.n);
          const set = (n) => { x.qty = Math.max(0, n); onChange(menu); draw(); summary(); };
          // The whole row adds one; the buttons on it do their own work
          el.onclick = (e) => { const b = e.target.closest('button'); if (!b) set(x.qty + 1); else if (b.dataset.d) set(x.qty + (+b.dataset.d)); else if (b.hasAttribute('data-price')) Quick.price(x, gstOn, reload, () => { if (x.qty > 0) onChange(menu); draw(); summary(); }); };
        });
        drawCats(g);
      };
      const reload = () => {
        const qty = new Map(menu.filter(x => x.qty > 0).map(x => [x.name.toLowerCase(), x.qty]));
        menu = quickItems(); menu.forEach(x => { if (qty.has(x.name.toLowerCase())) x.qty = qty.get(x.name.toLowerCase()); });
        draw(); summary();
      };
      // The category of the dishes in view lights up while the list is scrolled
      // (a category just chosen whose dishes cannot come to the top, the list ending first, stays the one marked)
      secs.addEventListener('scroll', () => { let cur = ''; $$('.msec', secs).forEach(s => { if (s.offsetTop <= secs.scrollTop + 8) cur = s.dataset.c; });
        const sec = picked ? $$('.msec', secs).find(s => s.dataset.c === picked) : null;
        if (sec && sec.offsetTop > secs.scrollTop + 8 && secs.scrollTop + secs.clientHeight >= secs.scrollHeight - 2) cur = picked; else picked = '';
        if (cur && cur !== active) { active = cur; mark(); } });
      $('#mSearch', bg).addEventListener('input', draw);
      $('#mAdd', bg).onclick = () => Quick.editItem(null, reload);
      draw(); summary();
      return bg;
    }
  };

  // ------------------------------------------------------------ drafts
  // Save Draft keeps whatever is on the editor, half-filled or not, under its number without touching the books
  // (as in the Android app); Drafts lists them to pick up later. Drafts stay in this browser and are not synced.
  // Saving the real invoice or challan drops its draft.
  const draftKey = (kind, no) => kind + '|' + String(no || '').trim().toLowerCase();
  function drafts() { const a = Store.get('drafts', []); return Array.isArray(a) ? a : []; }
  function storeDrafts(list) { Store.set('drafts', list, true); const b = $('#iDrafts'); if (b) b.textContent = list.length ? 'Drafts (' + list.length + ')' : 'Drafts'; }
  function removeDraft(kind, no) { const k = draftKey(kind, no), list = drafts(); if (list.some(d => d.key === k)) storeDrafts(list.filter(d => d.key !== k)); }
  function draftTime(ms) { const d = new Date(num(ms)); return d.getDate() + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()] + ', ' + U.pad(d.getHours()) + ':' + U.pad(d.getMinutes()); }

  // ------------------------------------------------------------ editor
  const Invoice = {
    inv: null,
    // A saved invoice or challan opens locked so it is not changed by accident; Edit (after a confirmation) unlocks it
    locked: false,
    open(params) {
      params = params || {};
      Quick.closeMenu();
      let inv = null, fromDraft = false;
      if (params.challan) inv = JSON.parse(JSON.stringify(Store.find('challans', params.challan) || {}));
      else if (params.id) inv = JSON.parse(JSON.stringify(Store.find('invoices', params.id) || {}));
      else if (params.fromChallan) { const dc = Store.find('challans', params.fromChallan); if (dc) inv = invoiceFromChallan(dc); }
      // The tax invoice of a hotel stay at check-out (hotel.js): the room nights and the folio's charges, the guest as the buyer
      else if (params.fromStay && global.Hotel) inv = Hotel.invoiceFor(params.fromStay, newInvoice());
      // The rent invoice of a tenancy for a month (rental.js): the rent and the month's other charges, the tenant as the buyer
      else if (params.fromRent && global.Rental) inv = Rental.invoiceFor(params.fromRent, params.month, newInvoice());
      // The invoice of a banquet booking (banquet.js): the hall, the plates and the extras a line each, the host the buyer
      else if (params.fromBanquet && global.Banquet) inv = Banquet.invoiceFor(params.fromBanquet, newInvoice());
      // The invoice of an RA bill, of a services bill or of a stage of a buyer's payment plan (projects.js)
      else if (params.fromProject && global.Projects) { inv = Projects.invoiceFor(params, newInvoice()); if (!inv) UI.toast('That bill or demand was not found in the project', 5000); }
      // The invoice of a client for a month from the Manpower roster (manpower.js, Generate Invoice): the people a line each
      else if (params.fromManpower && global.Manpower) { inv = manpowerInvoice(params); if (!inv) UI.toast('Nothing to bill ' + (params.client || 'the client') + ' for that month: enter the days under Manpower first', 6000); }
      else if (params.duplicate) { const src = Store.find('invoices', params.duplicate); if (src) inv = duplicateInvoice(src); }
      else if (params.draft) { const d = drafts().find(x => x.key === params.draft); if (d && d.inv) { inv = JSON.parse(JSON.stringify(d.inv)); fromDraft = true; } }
      if (!inv || !inv.no) inv = params.kind === 'challan' ? newChallan() : params.quickItem ? newInvoice() : newSalesInvoice();
      // In a restaurant a new invoice names the steward: the employee the login belongs to
      if (!inv.id && isRestaurant() && global.HR && HR.myEmployee) { const me = HR.myEmployee(); if (me && !(inv.other && inv.other.steward)) { inv.other = inv.other || {}; inv.other.steward = me.name; } }
      if (params.quickItem) { const m = findMaster(params.quickItem); Object.assign(inv.items[0], { desc: params.quickItem, hsn: m && !m.hidden ? m.hsn : U.hsnFor(params.quickItem), gst: m && !m.hidden ? m.gst : U.defaultRate(), qty: 1, rate: m && !m.hidden && num(m.rate) > 0 ? exclRate(m.rate, m.gst) : '' }); }
      this.inv = inv;
      // Only an entry that is already in the books is locked; a draft continued over a saved number is being edited on purpose
      this.locked = !!inv.id && !fromDraft && !params.edit;
      this.render();
      if (fromDraft) UI.toast('Draft loaded', 2000, 'ok');
      if (params.fromManpower && inv.staff && inv.staff.mp && !inv.id) UI.toast(staffRows(inv).length + ' staff of ' + String(inv.buyer.name).split('\n')[0] + ' for ' + Manpower.monthName(inv.staff.mp.month) + ', from the ' + (inv.staff.mp.source === 'att' ? 'attendance' : 'workings') + '. Check the sheet, then Save. ' + (inv.staff.basis === 'salary' ? 'Wage Sheet (PDF)' : 'Workings') + ' is its annexure: the people, designation by designation. It follows the invoice in Print / PDF.', 8000, 'ok');
      // A restaurant starts a new invoice from its menu: the dishes tapped there are on the invoice when it closes
      if (!inv.id && !fromDraft && inv.kind !== 'challan' && !params.quickItem && !params.fromChallan && !params.duplicate && !params.fromStay && !params.fromRent && !params.fromBanquet && !params.fromProject && !params.noMenu && isRestaurant() && $('#quickBtn') && !$('#quickBtn').disabled) Quick.menu(inv, (menu) => this.applyQuick(menu, true));
      if (params.print) this.print(params.print === 'challan' ? 'challan' : 'invoice');
    },
    // Everything on the form disabled while the saved entry is locked; the buttons that do not change it stay
    applyLock() {
      if (!this.locked) return;
      const root = $('#view'); if (!root) return;
      $$('input, select, textarea, .step, .subbtn, .delbtn, #addRow, #chUp, #quickBtn, #staffPick, #bPick, #cPick', root).forEach(el => { el.disabled = true; });
      if ($('#iSave')) $('#iSave').classList.add('hidden');
    },
    unlock() {
      const inv = this.inv, challan = inv.kind === 'challan';
      UI.modal({ title: challan ? 'Edit saved challan?' : 'Edit saved invoice?',
        body: '<p>' + (challan ? 'Delivery challan ' : 'Invoice ') + '<b>' + esc(inv.no) + '</b> is already in the books. Changing it alters the saved entry, and any PDF already sent to the ' + (challan ? 'party' : 'buyer') + ' will differ from it.</p><p>To correct a sale that has gone out, a credit or debit note is the usual way. Continue only if this ' + (challan ? 'challan' : 'invoice') + ' really has to change.</p>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: challan ? 'Edit challan' : 'Edit invoice', cls: 'blue', onClick: () => { this.locked = false; this.render(); UI.toast((challan ? 'Challan ' : 'Invoice ') + inv.no + ' unlocked for editing. Save when done.', 3500); } }] });
    },
    saveDraft() {
      const inv = this.inv, kind = inv.kind === 'challan' ? 'challan' : 'invoice';
      const no = (($('#iNo') && $('#iNo').value.trim()) || inv.no || '').trim();
      if (!no) { UI.toast('Give the ' + kind + ' a number first'); return; }
      inv.no = no;
      const copy = JSON.parse(JSON.stringify(inv)); computeTotals(copy);
      const d = { key: draftKey(kind, no), kind, no, party: String(inv.buyer.name || '').split('\n')[0].trim(), total: copy.totals.rounded, saved: Date.now(), inv: copy };
      storeDrafts([d].concat(drafts().filter(x => x.key !== d.key)).slice(0, 50));
      UI.toast('Draft saved successfully', 2600, 'ok');
    },
    draftsDialog() {
      const list = drafts();
      const bg = UI.modal({ title: 'Drafts', focus: false,
        body: (list.length ? '' : '<div class="hint">No drafts yet.</div>') +
          (list.length ? '<div class="drafts">' + list.map(d => '<div class="draft"><button class="dload" data-load="' + esc(d.key) + '"><b>' + (d.kind === 'challan' ? 'Challan ' : 'Invoice ') + esc(d.no) + '</b><span>' + esc(d.party ? U.titleCase(d.party) : '(no party yet)') + '  ·  ' + money(d.total) + '  ·  saved ' + esc(draftTime(d.saved)) + '</span></button><button class="delbtn" title="Delete draft" data-x="' + esc(d.key) + '">' + icon('trash') + '</button></div>').join('') + '</div>' : ''),
        buttons: [{ label: 'Close', cls: 'outline' }] });
      $$('[data-load]', bg).forEach(b => b.onclick = () => { bg.remove(); Invoice.open({ draft: b.dataset.load }); });
      $$('[data-x]', bg).forEach(b => b.onclick = () => { storeDrafts(drafts().filter(d => d.key !== b.dataset.x)); bg.remove(); this.draftsDialog(); });
    },
    render() {
      const inv = this.inv, c = Store.company(), gst = invGst(inv), challan = inv.kind === 'challan', gta = isTransporter();
      inv.other = Object.assign({ lrNo: '', lrDate: '', origin: '', goods: '', table: '', steward: '', pax: '' }, inv.other);
      const nextNo = () => challan ? nextChallanNo() : nextInvoiceNo(), stepNo = (no, d) => challan ? stepChallanNo(no, d) : stepInvoiceNo(no, d);
      const allContacts = contactsOf(null);
      // Name & address on the left with the contact picker beside it, then phone, email, GSTIN and state in one line
      const partyBlock = (p, pre, label) =>
        '<div class="grid2 party-top">' + UI.field(label, '<textarea id="' + pre + 'Name" placeholder="' + (pre === 'b' ? 'Buyer' : 'Consignee') + ' Name &amp; Address (name on the first line)">' + esc(p.name) + '</textarea>', { req: pre === 'b' }) +
        '<div>' + UI.field('Choose from contacts', UI.select(pre + 'Pick', allContacts.map(x => [x.id, x.name + ' (' + (x.type || 'Customer') + ')']), '', { blank: '— select a saved party —' }), { hint: 'Fills in the name, address, phone, email, GSTIN and state' }) +
        // (the party has more than one address: which one this is billed or shipped to)
        '<div class="field hidden" id="' + pre + 'AddrBox" style="margin-top:10px"><label>' + (pre === 'b' ? 'Billing address' : 'Shipping address') + '</label><select id="' + pre + 'Addr"></select><div class="hint">The addresses kept on the contact, each with its type</div></div>' +
        // The PIN code, a field of its own in India: the e-way bill and the e-invoice need it (edocs.js)
        (U.isIndia() ? '<div style="margin-top:10px">' + UI.field('PIN Code', UI.input(pre + 'Pin', partyPin(p), { placeholder: '6 digits: for the e-way bill and the e-invoice', attrs: ' maxlength="6" inputmode="numeric"' })) + '</div>' : '') + '</div></div>' +
        '<div class="grid4 keep2 party-line">' +
        UI.field('Phone', UI.input(pre + 'Phone', p.phone, { type: 'tel', placeholder: 'Phone Number', attrs: ' maxlength="10"' })) + UI.field('Email', UI.input(pre + 'Email', p.email, { type: 'email', placeholder: 'Email Address' })) +
        UI.field('GSTIN', UI.input(pre + 'Gstin', p.gstin, { placeholder: 'GSTIN Number', attrs: ' maxlength="15" style="text-transform:uppercase"' })) +
        UI.field(pre === 'b' && U.isIndia() && U.region().split ? 'State (Place of Supply)' : 'State', UI.select(pre + 'State', !p.state || U.matchState(p.state, '') ? U.STATES : [p.state].concat(U.STATES), U.matchState(p.state, '') || p.state)) + '</div>';
      // A saved entry opens locked until Edit (on an invoice pack too: saving it again uses no further invoice of the pack)
      const locked = this.locked, nDrafts = drafts().length;
      // A manpower and staffing agency bills on the staff sheet; the tick takes an invoice back to plain lines
      const staffCo = isStaffing() && !challan, staff = !challan && inv.staff ? inv.staff : null;
      const staffTick = staffCo || staff ? '<label class="check" style="padding:0;font-weight:600;text-transform:none;letter-spacing:0"><input type="checkbox" id="iStaffOn"' + (staff ? ' checked' : '') + '> Staff-wise billing</label>' : '';
      const pctIn = (id, v) => UI.input(id, v, { type: 'number', placeholder: '0', attrs: ' min="0" max="100" step="any"' });
      const itemsCard = staff ? '<div class="card" id="staffCard"><div class="hd">Staff Deployed <span class="inline">' + staffTick + '<button class="btn sm green" id="staffPick">+ From ' + (roster().length ? 'Manpower' : 'Employees') + '</button>' + (global.Manpower ? '' + (staff.basis === 'salary' ? '<button class="btn sm outline" id="staffStruct" type="button" title="The salary heads, the PF and ESI percentages and the professional tax slabs this company bills on">Salary Structure</button>' : '') + '<button class="btn sm outline" id="staffWork" type="button" title="Prints the sheet that goes with this invoice: the wage sheet when it is billed on salary, else the days, rate, wages and overtime of each person">' + (staff.basis === 'salary' ? 'Wage Sheet (PDF)' : 'Workings') + '</button><button class="btn sm outline" id="staffAtt" type="button" title="Prints the attendance of the people on this invoice for the month of the billing period">Attendance</button>' : '') + '</span></div><div class="bd" style="padding:8px">' +
        '<div class="grid4 keep2" style="padding:4px 6px 12px">' + UI.field('Billing Period From', UI.dateInput('sFrom', staff.from)) + UI.field('Billing Period To', UI.dateInput('sTo', staff.to)) +
        UI.field('Work Site / Location', UI.input('sSite', staff.site, { placeholder: 'Where the staff are deployed' })) +
        UI.field('Particulars on the invoice', UI.input('sPart', staff.particulars || '', { placeholder: 'e.g. Professional Charges', list: 'sPartDl' }) + UI.datalist('sPartDl', STAFF_PARTICULARS), { hint: 'What the invoice says, in your words: one line for everybody. The designations and the people are on the annexure. Left empty, the invoice has a line for each designation.' }) +
        UI.field('SAC', UI.input('sSac', staff.sac, { list: 'sacDl', attrs: ' maxlength="8" inputmode="numeric"' }) + '<datalist id="sacDl">' + STAFF_SAC.map(x => '<option value="' + x[0] + '">' + esc(x[1]) + '</option>').join('') + '</datalist>') +
        (gst ? UI.field('GST %', UI.select('sGst', U.GST_RATES.map(r => [r, r + '%']), staff.gst)) : '') +
        UI.field('Bill By', UI.select('sBasis', [['rate', 'Bill rate x days or hours worked'], ['salary', 'Salary: cost to company (wage sheet)']], staff.basis === 'salary' ? 'salary' : 'rate'), { hint: 'Salary: each person is billed the pro-rata salary with the employer PF and ESI; the people go on the wage sheet' }) +
        (staff.basis === 'salary' ? UI.field('Month Days', UI.input('sMd', staff.mdays, { type: 'number', placeholder: String(staffMonthDays(Object.assign({}, staff, { mdays: '' }))), attrs: ' min="1" max="31" step="1"' }), { hint: 'The days a full salary is for: 30, 26, 25 ... Blank: the days of the month' }) : '') + '</div>' +
        // What the invoice prints: a line a designation, not the people
        '<div id="staffSum" style="padding:0 6px 10px"></div>' +
        '<div class="section-title" style="margin:2px 6px 6px">' + (staff.basis === 'salary' ? 'Wage sheet: the people billed (not printed on the invoice)' : 'Staff sheet: the people billed (not printed on the invoice)') + '</div>' +
        '<div class="tablewrap" style="border:0"><table class="items staff"><thead><tr><th class="sl">Sl</th><th class="desc">Name *</th><th class="eid">Employee ID</th><th class="desg"' + (staff.basis === 'salary' ? ' style="width:170px"' : '') + '>Designation</th>' + (staff.basis === 'salary' ? '<th class="uqc" style="width:88px">Month Days</th><th class="qty" style="width:104px">Days Present *</th><th class="rate" style="width:120px">Monthly Salary *</th>' : '<th class="uqc">Per</th><th class="qty">Worked *</th><th class="rate">Rate *</th><th class="ot">OT Hrs</th><th class="otr">OT Rate</th>') + '<th class="tax">Amount</th><th class="adv">Advance</th><th class="del"></th></tr></thead><tbody id="rows"></tbody></table></div>' +
        '<datalist id="staffDl"></datalist><datalist id="desgDl"></datalist>' +
        '<div class="btnrow"><button class="btn sm" id="addRow">+ Add Staff</button></div>' +
        '<div class="grid4 keep2" style="padding:4px 6px">' + (staff.basis === 'salary' ? UI.field('Management Fee %', pctIn('sChg', staff.chargePct), { hint: 'The agency fee on the cost to company; prints as a line of its own' }) :
          UI.field('Employer PF % (of wages)', pctIn('sPf', staff.pfPct), { hint: 'Usually 13 (12 + 1 admin and EDLI); blank when not billed' }) + UI.field('Employer ESI % (of wages)', pctIn('sEsi', staff.esiPct), { hint: 'Usually 3.25; blank when not billed' }) +
          UI.field('Management Fee / Service Charge %', pctIn('sChg', staff.chargePct), { hint: 'The agency commission; prints as Management Fee' }) + UI.field('Service Charge On', UI.select('sChgOn', [['wages', 'Wages'], ['all', 'Wages + employer PF & ESI']], staff.chargeOn))) + '</div>' +
        '<div class="hint" style="padding:0 6px 6px">' + (staff.basis === 'salary' ? (() => { const w = U.wageNorm(staff.wage || coWage()); return 'Amount = the salary for the days present out of the month days (basic ' + w.basic + '%, HRA ' + w.hra + '%, conveyance ' + w.conv + '%, special ' + w.spl + '%) + employer PF ' + w.pfEr + '% and ESI ' + w.esiEr + '% of the basic (Salary Structure changes these). '; })() : 'Amount = worked x rate + OT hours x OT rate. ') + 'The invoice prints a line for each designation with the number of people and the duty performed; the names are on the ' + (staff.basis === 'salary' ? 'wage sheet' : 'workings') + ' sent with it. GST is charged on the wages and the service charge; the employer PF and ESI are billed as they are paid, without a SAC and without GST. Advances already paid come off the invoice total after GST: the tax does not change. Record the advance under Receipts &amp; Payments against this invoice so the outstanding shows the balance.</div></div></div>' : null;
      const root = App.view(App.header(inv.id ? (challan ? 'Delivery Challan ' : 'Invoice ') + inv.no : challan ? 'New Delivery Challan' : 'New Invoice', '<span class="muted">' + esc(App.coName() || (App.student() ? 'Practice books' : 'My Company Profile')) + '</span> <button class="btn sm outline" id="iDrafts" title="Half-done invoices and challans kept outside the books">' + (nDrafts ? 'Drafts (' + nDrafts + ')' : 'Drafts') + '</button>') +
        '<div class="inv-hero"><div><div class="ih-kind">' + (challan ? 'DELIVERY CHALLAN' : c.gstType === 'Composition' ? 'BILL OF SUPPLY' : invGst(inv) && U.region().code !== 'US' ? 'TAX INVOICE' : 'INVOICE') + '</div><div class="ih-co">' + esc(c.name || 'My Company Profile') + '</div>' +
        '<div class="chips"><span class="chip">' + (challan ? 'Challan ' : 'Invoice ') + esc(inv.no) + '</span><span class="chip">' + esc(inv.date) + '</span>' + (c.gstin ? '<span class="chip">GSTIN ' + esc(c.gstin) + '</span>' : '') + '</div></div>' +
        '<div class="ih-total"><div class="k">' + (challan ? 'Value of goods' : 'Amount payable') + '</div><div class="v" id="ihTotal">' + money(0) + '</div></div></div>' +
        (locked ? '<div class="lockbar" id="iLock"><span>' + icon('lock') + ' Saved ' + (challan ? 'delivery challan ' : 'invoice ') + '<b>' + esc(inv.no) + '</b>. It is locked so it is not changed by accident. Tap Edit to change it.</span><button class="btn sm blue" id="iEdit">Edit</button></div>' : '') +
        // The credit notes issued against this invoice, each a link
        (!challan && inv.id && creditNotesOf(inv.no).length ? '<div class="lockbar" id="iCnBar" style="background:#FFF7ED;border-color:#FDBA74"><span>Credit note' + (creditNotesOf(inv.no).length > 1 ? 's' : '') + ' against this invoice: ' + creditNotesOf(inv.no).map(n => '<b>' + U.noLink(n.no) + '</b> ' + money(n.total) + (n.reason ? ' (' + esc(n.reason) + ')' : '')).join(', ') + '</span></div>' : '') +
        '<div class="card"><div class="hd">' + (challan ? 'Challan Details' : 'Invoice Details') + '</div><div class="bd"><div class="grid3">' +
        UI.field(challan ? 'Challan No' : 'Invoice No', '<div class="inline">' + UI.input('iNo', inv.no) + '<button class="step" id="iUp" title="Next number">▲</button><button class="step" id="iDn" title="Previous number">▼</button></div>', { req: true }) +
        UI.field('Dated', UI.dateInput('iDate', inv.date), { req: true }) +
        (challan ? UI.field('Status', UI.input('iStatus', inv.invoiceNo ? 'Invoiced: ' + inv.invoiceNo : 'Open - not invoiced yet', { disabled: true }), { hint: 'Make Invoice turns the challan into a sales invoice' }) : UI.field('Payment Mode', UI.select('iPay', U.PAYMENT_MODES, inv.payment)) + this.bankField(inv)) + '</div>' +
        (challan ? '' : '<div class="grid3" style="margin-top:12px">' + UI.field('Payment Due Date', UI.dateInput('iDue', inv.dueDate), { hint: 'Prints on the PDF. A Credit invoice gets ' + (num(c.creditDays) || 0) + ' days from the invoice date (Company Profile)' }) +
          '<div class="field"><label>Terms &amp; Conditions</label>' + UI.check('iTerms', 'Include terms & conditions on the PDF', !!inv.termsOn) + '<div class="hint">' + (c.terms ? esc(c.terms.split('\n')[0]) + (c.terms.includes('\n') ? ' ...' : '') : 'No terms yet: add them under Company Profile') + '</div></div></div>') +
        (rcmAllowed() ? UI.check('iRcm', 'Reverse charge (RCM) - GST payable by the recipient', inv.rcm) : '') + '<div class="hint" id="tosSay"></div></div></div>' +
        '<div class="card"><div class="hd">' + (gta ? 'Consignor & Consignee' : 'Buyer & Shipping Details') + '</div><div class="bd">' + partyBlock(inv.buyer, 'b', gta ? 'Consignor (Bill To)' : 'Buyer (Bill To)') + '<div class="hint" id="posSay"></div>' +
        UI.check('iSame', gta ? 'Consignee same as Consignor' : 'Shipping same as Billing', inv.sameShip) + '<div id="shipBox" class="' + (inv.sameShip ? 'hidden' : '') + '">' + partyBlock(inv.consignee, 'c', gta ? 'Consignee (Deliver To)' : 'Consignee (Ship To)') + '</div></div></div>' +
        (gta ? '<div class="card"><div class="hd">Consignment Details</div><div class="bd"><div class="grid3">' +
          UI.field('LR / Consignment Note No', UI.input('oLr', inv.other.lrNo, { placeholder: 'LR No' })) + UI.field('LR Date', UI.dateInput('oLrDt', inv.other.lrDate)) + UI.field('Vehicle Number', UI.input('oVNo', inv.other.vehicleNo, { attrs: ' style="text-transform:uppercase"' })) +
          UI.field('From (Origin)', UI.input('oFrom', inv.other.origin, { placeholder: 'Place loaded' })) + UI.field('To (Destination)', UI.input('oDest', inv.other.destination, { placeholder: 'Place delivered' })) + UI.field('Vehicle Type', UI.input('oVType', inv.other.vehicleType, { placeholder: 'e.g. 32 ft container, 10-wheeler' })) + '</div>' +
          UI.field('Goods / Packages / Weight', UI.input('oGoods', inv.other.goods, { placeholder: 'e.g. 120 cartons of ceramic tiles, 8.5 MT' })) +
          UI.check('oMore', 'Show additional details', !!(inv.other.deliveryNote || inv.other.orderNo || inv.other.orderDate || inv.other.reference || inv.other.info)) +
          '<div id="moreBox" class="grid3 hidden">' + UI.field('E-way Bill / Reference No', UI.input('oRef', inv.other.reference)) + UI.field('Delivery Note / Challan', UI.input('oDN', inv.other.deliveryNote)) + UI.field('Order No', UI.input('oOrd', inv.other.orderNo)) +
          UI.field('Order Date', UI.dateInput('oOrdDt', inv.other.orderDate)) + UI.field('Other Info', UI.input('oInfo', inv.other.info), { span: true }) + '</div></div></div>'
        : !challan && vertical() === 'restaurant' ? '<div class="card"><div class="hd">Table &amp; Service</div><div class="bd"><div class="grid3">' +
          UI.field('Table No', UI.input('oTable', inv.other.table, { placeholder: 'e.g. 5' })) + UI.field('PAX (covers)', UI.input('oPax', inv.other.pax, { type: 'number', attrs: ' min="0" step="1"' })) + UI.field('Steward', UI.input('oSteward', inv.other.steward, { list: 'stewardDl', placeholder: 'Who served the table' }) + UI.datalist('stewardDl', stewards())) + UI.field('Other Info', UI.input('oInfo', inv.other.info, { placeholder: 'e.g. Birthday table' })) + '</div></div></div>'
        : otherCard(inv, challan)) +
        (itemsCard || '<div class="card"><div class="hd">' + (gta ? 'Freight & Charges' : 'Goods / Services') + ' <span class="inline">' + staffTick + '<button class="btn sm green" id="quickBtn">' + (isRestaurant() && !challan ? icon('dish') + ' Menu' : 'Quick ' + esc(quickLabel(activity()))) + '</button></span></div><div class="bd" style="padding:8px">' +
        '<div class="tablewrap" style="border:0"><table class="items"><thead><tr><th class="sl">Sl</th><th class="desc">Particulars</th><th class="hsn">HSN/SAC</th>' + (gst ? '<th class="gst">GST %</th><th class="inc">Inc?</th>' : '') + '<th class="qty">Qty *</th><th class="uqc">UQC</th><th class="rate">Rate *</th><th class="tax">' + (gst ? 'Taxable' : 'Amount') + '</th>' + (gst ? '<th class="tot">Total Incl.</th>' : '') + '<th class="del"></th></tr></thead><tbody id="rows"></tbody></table></div>' +
        UI.datalist('itemsDl', itemLabels()) +
        '<div class="btnrow"><button class="btn sm" id="addRow">+ Add Particular / Row</button>' + (!challan && global.Inv && Inv.units && Inv.units().length ? '<button class="btn sm outline" id="chUp" title="An Excel or CSV file with the chassis numbers sold: their items are put on the invoice, with those numbers chosen">Upload Chassis (Excel)</button>' : '') + '</div></div></div>') +
        (!challan && global.CustomFields ? CustomFields.card('invoice', inv) : '') +
        '<div class="card"><div class="hd">Totals Summary</div><div class="bd">' + (challan ? '' : '<div class="grid2" id="fxBox" style="margin-bottom:8px">' + UI.field('Invoice currency', UI.select('iFx', [['', U.isIndia() ? '₹ INR (rupees)' : U.region().currency + ' (the currency of the books)']].concat(Array.from(new Set(Currency.codes().concat(inv.fx && inv.fx.code ? [inv.fx.code] : []))).map(c => [c, c + ' - ' + Currency.info(c).name])), inv.fx && inv.fx.code ? inv.fx.code : ''), { hint: 'The invoice is entered and booked in rupees; it shows and prints its total in this currency. Currencies are added under Company > Currencies & Rates.' }) + UI.field('Exchange rate (₹ for 1 unit)', UI.input('iFxRate', inv.fx && inv.fx.code ? inv.fx.rate : '', { type: 'number', attrs: ' min="0" step="any"' + (inv.fx && inv.fx.code ? '' : ' disabled') })) + '</div>') + '<div class="totals" id="totals"></div><div class="words" id="words"></div></div></div>' +
        (inv.id && U.editedText(inv) ? '<div class="hint" id="iEdited" style="text-align:right;margin:0 0 6px">' + esc(U.editedText(inv)) + (inv.updatedAt && inv.createdBy ? ' · created by ' + esc(inv.createdBy) + ' on ' + U.dateTime(inv.createdAt) : '') + '</div>' : '') +
        '<div class="btnrow end"><button class="btn red outline" id="iDel" ' + (inv.id ? '' : 'disabled') + '>' + icon('trash') + ' Delete</button><button class="btn outline" id="iNew">+ New</button><button class="btn outline" id="iSettings">Print Settings</button><button class="btn outline" id="iDraft" title="Keep this ' + (challan ? 'challan' : 'invoice') + ' as it is, outside the books, to finish later">Save Draft</button>' +
        (challan ? (inv.id && !inv.invoiceNo ? '<button class="btn" id="iMakeInv">Make Invoice</button>' : '') + '<button class="btn blue" id="iSave">Save</button><button class="btn green" id="iPrint">Print Challan</button>'
          : (Features.on('challans') ? '<button class="btn" id="iChallan">Delivery Challan</button>' : '') + (inv.id ? (!Features.tabOn('notes:CN') ? '' : '<button class="btn" id="iCN" title="Issue a credit note against this invoice: price adjustment, quantity issue, goods returned ...">Credit Note</button>') + (Features.on('invReceipt') ? '<button class="btn" id="iReceipt" title="Record the money received against this invoice and print the receipt">Receipt</button>' : '') + (Features.on('invEmail') ? '<button class="btn" id="iMail" title="Email this invoice to the buyer">Email</button>' : '') + (Features.on('invDuplicate') ? '<button class="btn" id="iDup" title="A new invoice with the same buyer and items, under the next number">Duplicate</button>' : '') : '') + (annexOf(inv) ? '<button class="btn" id="iAnnex" title="Prints the annexure to send with this invoice: the workings it was made from">Annexure</button>' : '') + (annexOf(inv) === 'serial' ? '<button class="btn" id="iAnnexXls" title="The annexure of chassis numbers as an Excel file">Annexure Excel</button>' : '') + '<button class="btn blue" id="iSave">Save</button><button class="btn green" id="iPrint">Print / PDF</button>') + '</div>');
      App.wireBack(root);
      const bind = (id, fn) => { const el = $('#' + id); if (el) el.addEventListener('input', fn), el.addEventListener('change', fn); };
      bind('iNo', e => {
        inv.no = e.target.value.trim();
        const ex = challan ? Store.list('challans').find(x => x.no === inv.no && x.id !== inv.id) : Store.list('invoices').find(x => x.kind === 'invoice' && x.no === inv.no && x.id !== inv.id);
        if (ex && !$('#dialogs').children.length) UI.confirm(challan ? 'Load challan' : 'Load invoice', (challan ? 'Delivery challan ' : 'Invoice ') + ex.no + ' already exists. Open it?', () => Invoice.open(challan ? { challan: ex.id } : { id: ex.id }), 'Open');
      });
      // The running number is never left blank: leaving the field empty restores the next number in sequence
      $('#iNo').addEventListener('blur', e => { if (!e.target.value.trim()) e.target.value = inv.no = nextNo(); });
      $('#iUp').onclick = () => { $('#iNo').value = inv.no = stepNo($('#iNo').value.trim() || nextNo(), 1); $('#iNo').dispatchEvent(new Event('change')); };
      $('#iDn').onclick = () => { $('#iNo').value = inv.no = stepNo($('#iNo').value.trim() || nextNo(), -1); $('#iNo').dispatchEvent(new Event('change')); };
      // Dated and the payment mode keep the due date of a Credit invoice in step until one is typed by hand
      let dueAuto = !inv.dueDate || inv.dueDate === dueDateFor(inv);
      /* The fields the company uses (Settings > Features & Buttons): one that is off is hidden, and a new invoice does not
         carry it (no due date worked out, no terms printed). A field in use on this invoice is always shown, so nothing
         typed is ever hidden; a transporter's consignment note keeps its consignee. */
      if (!challan) {
        const fOn = { due: Features.on('fldDue'), terms: Features.on('fldTerms'), ship: gta || Features.on('fldShip'), fx: Features.on('fldCurrency') }, hide = (el) => { if (el) el.classList.add('hidden'); };
        if (!inv.id && !fOn.due) { inv.dueDate = ''; dueAuto = false; $('#iDue').value = ''; }
        if (!inv.id && !fOn.terms) { inv.termsOn = false; $('#iTerms').checked = false; }
        if (!fOn.due && !inv.dueDate) { dueAuto = false; hide($('#iDue').closest('.field')); }
        if (!fOn.terms && !inv.termsOn) hide($('#iTerms').closest('.field'));
        if (!fOn.ship && inv.sameShip) { hide($('#iSame').closest('label')); hide($('#shipBox')); }
        if (!fOn.fx && !(inv.fx && inv.fx.code)) hide($('#fxBox'));
      }
      const refreshDue = () => { if (!dueAuto || challan) return; inv.dueDate = dueDateFor(inv); $('#iDue').value = U.toIso(inv.dueDate); };
      if ($('#iFx')) { $('#iFx').addEventListener('change', e => { const c = e.target.value, r = $('#iFxRate'); inv.fx = c ? { code: c, rate: Currency.rate(c) || (inv.fx && inv.fx.code === c ? inv.fx.rate : 0) } : null; r.disabled = !c; r.value = c ? inv.fx.rate || '' : ''; this.updateTotals(); });
        $('#iFxRate').addEventListener('input', e => { if (inv.fx) { inv.fx.rate = num(e.target.value); this.updateTotals(); } }); }
      bind('iDate', e => { inv.date = U.fromIso(e.target.value); refreshDue(); this.tosSay(); }); bind('iPay', e => { inv.payment = e.target.value; refreshDue(); }); bind('iBank', e => { inv.bankAc = e.target.value; }); bind('iRcm', e => { inv.rcm = e.target.checked; this.updateTotals(); });
      bind('iDue', e => { inv.dueDate = U.fromIso(e.target.value); dueAuto = !inv.dueDate; }); bind('iTerms', e => inv.termsOn = e.target.checked);
      const wireParty = (pre, p) => {
        p.state = $('#' + pre + 'State').value;
        bind(pre + 'Name', e => { p.name = e.target.value; this.posSay(); });
        /* The PIN code and the address go together: a PIN code typed in its field is written into the address (so it
           prints), and one typed in the address shows in the field, unless the field's own is still in the address */
        const pinEl = $('#' + pre + 'Pin'), nameEl = $('#' + pre + 'Name'), okPin = (x) => /^[1-9]\d{5}$/.test(String(x || ''));
        if (pinEl) {
          let pinWas = partyPin(p);
          pinEl.addEventListener('input', () => { const d = pinEl.value.replace(/\D/g, '').slice(0, 6); if (d !== pinEl.value) pinEl.value = d; p.pin = d; pinEl.classList.toggle('err', d.length === 6 && !okPin(d)); });
          pinEl.addEventListener('change', () => { if (!okPin(p.pin) || !String(p.name || '').trim()) return; p.name = U.partyWithPin(p.name, p.pin, pinWas); nameEl.value = p.name; pinWas = p.pin; });
          nameEl.addEventListener('change', () => { const rest = String(p.name || '').split('\n').slice(1).join('\n'), f = U.pinOf(rest); if (okPin(p.pin) && new RegExp('\\b' + p.pin + '\\b').test(rest)) return; if (f) { p.pin = f; pinEl.value = f; pinWas = f; pinEl.classList.remove('err'); } else if (okPin(p.pin) && rest.trim()) { p.name = U.partyWithPin(p.name, p.pin, ''); nameEl.value = p.name; } });
        } bind(pre + 'State', e => { p.state = e.target.value; this.updateTotals(); });
        bind(pre + 'Phone', e => { p.phone = e.target.value.trim(); e.target.classList.toggle('err', p.phone.length >= 10 && !U.isValidPhone(p.phone)); });
        bind(pre + 'Email', e => p.email = e.target.value.trim());
        bind(pre + 'Gstin', e => { p.gstin = e.target.value.trim().toUpperCase(); e.target.classList.toggle('err', p.gstin.length >= 15 && !U.isValidGstin(p.gstin)); if (p.gstin.length >= 2 && U.stateByCode(p.gstin.slice(0, 2))) { p.state = U.stateByCode(p.gstin.slice(0, 2)); $('#' + pre + 'State').value = p.state; this.updateTotals(); } });
        const fill = (ct, a) => { delete p.addrType; Object.assign(p, partyFromContact(ct, a)); $('#' + pre + 'Name').value = p.name; $('#' + pre + 'State').value = p.state; $('#' + pre + 'Phone').value = p.phone; $('#' + pre + 'Email').value = p.email; $('#' + pre + 'Gstin').value = p.gstin; if ($('#' + pre + 'Pin')) { $('#' + pre + 'Pin').value = partyPin(p); $('#' + pre + 'Pin').classList.remove('err'); } this.updateTotals(); this.posSay(); };
        /* The addresses of the party chosen: its own first, then the further ones; for Bill To the billing ones lead, for
           Ship To the shipping ones. Shown only for a party that has more than its own. */
        const addrList = (ct) => { const more = (Array.isArray(ct.addresses) ? ct.addresses : []).map((a, i) => ({ a, i })).filter(x => String(x.a.address || '').trim()), lead = pre === 'b' ? /bill/i : /ship|deliver|site|warehouse|godown/i; return more.sort((x, y) => (lead.test(y.a.type) ? 1 : 0) - (lead.test(x.a.type) ? 1 : 0) || x.i - y.i); };
        const offer = (ct, chosen) => { const box = $('#' + pre + 'AddrBox'), sel = $('#' + pre + 'Addr'); if (!box || !sel) return; const more = ct ? addrList(ct) : []; box.classList.toggle('hidden', !more.length); sel.dataset.ct = ct ? ct.id : ''; sel.innerHTML = more.length ? '<option value="">Main address' + (ct.address ? ': ' + esc(String(ct.address).replace(/\s*\n\s*/g, ', ').slice(0, 56)) : '') + '</option>' + more.map(x => '<option value="' + x.i + '"' + (String(chosen) === String(x.i) ? ' selected' : '') + '>' + esc(Ledger.Contacts.addrLabel(x.a)) + '</option>').join('') : ''; };
        bind(pre + 'Pick', e => { const ct = Store.find('contacts', e.target.value); if (!ct) { offer(null); return; } fill(ct); offer(ct, ''); });
        bind(pre + 'Addr', e => { const ct = Store.find('contacts', e.target.dataset.ct); if (!ct) return; const a = e.target.value === '' ? null : (ct.addresses || [])[+e.target.value]; fill(ct, a || null); });
        // (an invoice opened again: the list of the party it was made for, by its name)
        { const nm = String(p.name || '').split('\n')[0].trim().toLowerCase(), ct = nm ? allContacts.find(x => String(x.name || '').trim().toLowerCase() === nm) : null; if (ct && addrList(ct).length) { const rest = String(p.name || '').split('\n').slice(1).join('\n').trim().toUpperCase(), at = (ct.addresses || []).findIndex(a => { const t = String(a.address || '').trim().toUpperCase(); return t && rest.indexOf(t) === 0; }); offer(ct, at >= 0 ? at : ''); } }
      };
      wireParty('b', inv.buyer); wireParty('c', inv.consignee);
      bind('iSame', e => { inv.sameShip = e.target.checked; $('#shipBox').classList.toggle('hidden', inv.sameShip); });
      ['oDest', 'destination', 'oVType', 'vehicleType', 'oVNo', 'vehicleNo', 'oTrans', 'transporter', 'oDN', 'deliveryNote', 'oOrd', 'orderNo', 'oRef', 'reference', 'oInfo', 'info', 'oLr', 'lrNo', 'oFrom', 'origin', 'oGoods', 'goods', 'oTable', 'table', 'oSteward', 'steward', 'oPax', 'pax'].forEach((k, i, a) => { if (i % 2 === 0) bind(k, e => inv.other[a[i + 1]] = e.target.value.trim()); });
      bind('oOrdDt', e => inv.other.orderDate = U.fromIso(e.target.value)); bind('oLrDt', e => inv.other.lrDate = U.fromIso(e.target.value));
      if ($('#iReceipt')) $('#iReceipt').onclick = () => Invoice.receipt(inv, () => Invoice.open({ id: inv.id }));
      if ($('#iMail')) $('#iMail').onclick = () => Mail.dialog(Mail.invoice(inv, Store.company()), { title: 'Email invoice ' + inv.no });
      if ($('#iAnnex')) $('#iAnnex').onclick = () => Invoice.annexure(inv);
      if ($('#iAnnexXls')) $('#iAnnexXls').onclick = () => Inv.annexXls(inv);
      if ($('#oFields')) $('#oFields').onclick = () => Settings.invDialog(() => this.render());
      const more = $('#oMore'); if (more) { const showMore = () => $('#moreBox').classList.toggle('hidden', !more.checked); more.addEventListener('change', showMore); showMore(); }
      // The staff sheet: its settings follow what is typed, the tick turns the sheet on and off
      if ($('#iStaffOn')) $('#iStaffOn').addEventListener('change', e => {
        if (e.target.checked) { inv.staff = staffHeader(); inv.items = inv.items.filter(it => String(it.desc).trim()); inv.items.forEach(it => { it.staff = staffFields(); it.uqc = 'DAY'; it.inc = false; }); if (!inv.items.length) inv.items.push(blankStaff(1, inv.staff)); }
        else { delete inv.staff; inv.items = staffRows(inv).filter(it => String(it.desc).trim()); inv.items.forEach((it, n) => { delete it.staff; it.uqc = 'OTH'; it.sl = n + 1; }); if (!inv.items.length) inv.items.push(blankItem(1)); }
        this.render();
      });
      if (staff) {
        bind('sFrom', e => { staff.from = U.fromIso(e.target.value); }); bind('sTo', e => { staff.to = U.fromIso(e.target.value); }); bind('sSite', e => { staff.site = e.target.value.trim(); }); bind('sPart', e => { staff.particulars = e.target.value.trim(); this.updateTotals(); });
        const reTotal = () => { this.updateTotals(); };
        bind('sSac', e => { staff.sac = e.target.value.trim(); reTotal(); }); bind('sGst', e => { staff.gst = e.target.value; reTotal(); });
        if ($('#sPf')) { bind('sPf', e => { staff.pfPct = e.target.value; reTotal(); }); bind('sEsi', e => { staff.esiPct = e.target.value; reTotal(); }); bind('sChgOn', e => { staff.chargeOn = e.target.value; reTotal(); }); }
        bind('sChg', e => { staff.chargePct = e.target.value; reTotal(); });
        // Bill by: the sheet is drawn again with the columns of that way of billing; a salary from the roster fills in
        bind('sBasis', e => { staff.basis = e.target.value === 'salary' ? 'salary' : 'rate'; if (staff.basis === 'salary') { const known = staffKnown(); staffRows(inv).forEach(it => { const k = known.get(String(it.desc).trim().toLowerCase()); if (!num(it.staff.gross) && k && num(k.pay) > 0) it.staff.gross = monthlyPay(k, staff); }); } this.render(); });
        if ($('#sMd')) bind('sMd', e => { staff.mdays = e.target.value; this.renderStaffRows(); });
        // Salary Structure: the company's own; saved, it is also the structure of this invoice (unless it is locked)
        if ($('#staffStruct')) $('#staffStruct').onclick = () => Manpower.wageDialog((w) => { if (!this.locked) { staff.wage = w; this.render(); } });
        $('#staffPick').onclick = () => this.pickStaff();
        // The sheets that go with a staff invoice (manpower.js): they print a saved, locked invoice too
        if ($('#staffWork')) $('#staffWork').onclick = () => { staffSync(inv); Manpower.printWorkings(inv); };
        if ($('#staffAtt')) $('#staffAtt').onclick = () => Manpower.printAttendance(inv);
      }
      if ($('#chUp')) $('#chUp').onclick = () => UI.pickSheet((rows) => this.uploadChassis(rows));
      $('#addRow').onclick = () => {
        if (staff) {
          const rows = staffRows(inv), end = rows[rows.length - 1];
          if (end && !String(end.desc).trim()) { UI.toast('Enter the name on the current row before adding another.'); return; }
          inv.items = rows.concat([blankStaff(rows.length + 1, staff)]); this.renderRows();
          const trs = $$('#rows tr'), el = $('[data-k=desc]', trs[trs.length - 1]); if (el) el.focus();
          return;
        }
        const last = inv.items[inv.items.length - 1];
        if (last && !String(last.desc).trim()) { UI.toast('Please enter particulars for the current item before adding a new item.'); return; }
        if (last && num(last.qty) <= 0) { UI.toast('Quantity is required for the current item'); return; }
        if (last && num(last.rate) <= 0) { UI.toast('Rate is required for the current item'); return; }
        inv.items.push(blankItem(inv.items.length + 1)); this.renderRows();
        const rows = $$('#rows tr'); const el = $('[data-k=desc]', rows[rows.length - 1]); if (el) el.focus();
      };
      // A restaurant picks from its menu (category > dish), everyone else from the quick items
      if ($('#quickBtn')) $('#quickBtn').onclick = () => isRestaurant() && !challan ? Quick.menu(inv, (menu) => this.applyQuick(menu, true)) : Quick.open(inv, (menu) => this.applyQuick(menu));
      $('#iNew').onclick = () => Invoice.open(challan ? { kind: 'challan' } : {});
      $('#iDel').onclick = () => challan ? deleteChallan(inv, () => Invoice.open({ kind: 'challan' })) : deleteInvoice(inv, () => Invoice.open({}));
      $('#iSave').onclick = () => this.saveOnly();
      $('#iPrint').onclick = () => this.print(challan ? 'challan' : 'invoice');
      $('#iSettings').onclick = () => this.printSettings();
      if ($('#iChallan')) $('#iChallan').onclick = () => this.print('challan');
      if ($('#iMakeInv')) $('#iMakeInv').onclick = () => Invoice.open({ fromChallan: inv.id });
      if ($('#iDup')) $('#iDup').onclick = () => Invoice.open({ duplicate: inv.id });
      if ($('#iCN')) $('#iCN').onclick = () => Notes.forInvoice(Store.find('invoices', inv.id), () => Invoice.open({ id: inv.id }));
      $('#iDraft').onclick = () => this.saveDraft();
      $('#iDrafts').onclick = () => this.draftsDialog();
      if ($('#iEdit')) $('#iEdit').onclick = () => this.unlock();
      this.renderRows();
      // The company's own fields (Settings > Custom Fields): typed into inv.cf, the formulas worked out as the invoice changes
      if (!challan && global.CustomFields) CustomFields.wire(root, 'invoice', inv);
      if (inv.fromChallan) UI.toast('Invoice prepared from delivery challan ' + inv.other.deliveryNote + '. Check it and Save.', 5000);
      if (inv.duplicateOf) UI.toast('Copy of invoice ' + inv.duplicateOf + ' as ' + inv.no + ' dated today. Check it and Save.', 5000);
      // On an invoice pack a saved invoice is changed (Edit, then Save) but not deleted: it used one invoice of the pack
      if (inv.id && Sub.isLite() && !challan) $('#iDel').classList.add('hidden');
    },
    // The rows of a staff sheet: a person a row. The PF, ESI and service charge lines are not rows: they show in the totals.
    renderStaffRows() {
      const inv = this.inv; staffSync(inv);
      const rows = staffRows(inv), tb = $('#rows'), known = staffKnown(), sal = isSalary(inv);
      $('#staffDl').innerHTML = Array.from(known.values()).map(k => '<option value="' + esc(k.name) + '">' + esc([k.empId, k.designation].filter(Boolean).join(' · ')) + '</option>').join('');
      $('#desgDl').innerHTML = Array.from(new Set(Array.from(known.values()).map(k => k.designation).filter(Boolean))).sort().map(d => '<option value="' + esc(d) + '">').join('');
      const n = (cls, label, attr, v) => '<td class="' + cls + '" data-l="' + label + '"><input class="num" type="number" step="any" min="0" ' + attr + ' value="' + esc(v) + '"></td>';
      tb.innerHTML = rows.map((it, i) => '<tr data-i="' + i + '"><td class="sl" data-l="Sl"><input class="num" value="' + (i + 1) + '" disabled></td>' +
        '<td class="desc" data-l="Name"><input data-k="desc" list="staffDl" autocomplete="off" placeholder="Name of the person" value="' + esc(it.desc) + '"></td>' +
        '<td class="eid" data-l="Employee ID"><input data-s="empId" placeholder="ID" value="' + esc(it.staff.empId) + '"></td>' +
        '<td class="desg" data-l="Designation"><input data-s="designation" list="desgDl" autocomplete="off" placeholder="Designation" value="' + esc(it.staff.designation) + '"></td>' +
        (sal ? n('uqc', 'Month Days', 'data-s="mdays" placeholder="' + staffMonthDays(inv.staff) + '"', it.staff.mdays) + n('qty', 'Days Present', 'data-k="qty"', it.qty) + n('rate', 'Monthly Salary', 'data-s="gross"', it.staff.gross)
          : '<td class="uqc" data-l="Per">' + UI.select('', STAFF_BASIS, it.uqc, { attrs: ' data-k="uqc"' }) + '</td>' +
        n('qty', 'Worked', 'data-k="qty"', it.qty) + n('rate', 'Rate', 'data-k="rate"', it.rate) + n('ot', 'OT Hours', 'data-s="ot"', it.staff.ot) + n('otr', 'OT Rate / Hour', 'data-s="otRate"', it.staff.otRate)) +
        '<td class="tax" data-l="Amount"><input class="num" data-k="taxable" value="' + indianNumber(it.taxable) + '" disabled></td>' +
        n('adv', 'Advance', 'data-s="advance"', it.staff.advance) +
        '<td class="del"><button class="delbtn" title="Remove row" data-del>' + icon('trash') + '</button></td></tr>').join('');
      $$('tr', tb).forEach(tr => {
        const it = rows[+tr.dataset.i], set = (sel, v) => { const el = $(sel, tr); if (el) el.value = v; };
        $$('[data-k], [data-s]', tr).forEach(el => {
          if (el.dataset.k === 'taxable') return;
          const h = () => {
            if (el.dataset.s) it.staff[el.dataset.s] = el.value.trim(); else it[el.dataset.k] = el.dataset.k === 'desc' ? el.value : el.value.trim();
            if (el.dataset.k === 'desc') {
              // A name billed before, or an employee under HR, fills in what is still empty on the row
              const k = known.get(el.value.trim().toLowerCase());
              if (k) {
                if (!it.staff.empId && k.empId) { it.staff.empId = k.empId; set('[data-s=empId]', k.empId); }
                if (!it.staff.designation && k.designation) { it.staff.designation = k.designation; set('[data-s=designation]', k.designation); }
                if (sal && !num(it.staff.gross) && num(k.pay) > 0) { it.staff.gross = monthlyPay(k, inv.staff); set('[data-s=gross]', it.staff.gross); }
                if (!sal && !num(it.rate) && num(k.rate) > 0) { it.rate = k.rate; set('[data-k=rate]', k.rate); if (k.uqc) { it.uqc = k.uqc; set('[data-k=uqc]', k.uqc); } if (!num(it.staff.otRate) && num(k.otRate) > 0) { it.staff.otRate = k.otRate; set('[data-s=otRate]', k.otRate); } }
              }
            }
            this.updateTotals();
            set('[data-k=taxable]', indianNumber(it.taxable));
          };
          el.addEventListener('input', h); el.addEventListener('change', h);
        });
        $('[data-del]', tr).onclick = () => { const left = rows.filter(x => x !== it); inv.items = left.length ? left : [blankStaff(1, inv.staff)]; this.renderRows(); };
      });
      this.updateTotals();
      this.applyLock();
    },
    // + From Manpower / Employees: the members of the Manpower roster (manpower.js) and the employees under HR, ticked,
    // become rows with their code, designation and, from the roster, the bill rate. The members deployed at the
    // buyer of the invoice come first, ticked already.
    pickStaff() {
      const inv = this.inv, on = new Set(staffRows(inv).map(it => String(it.desc).trim().toLowerCase()).filter(Boolean)), low = (v) => String(v || '').trim().toLowerCase();
      const buyerName = String(inv.buyer.name || '').split('\n')[0].trim(), buyer = low(buyerName), members = roster(), named = new Set(members.map(r => r.name.toLowerCase()));
      const hr = (global.HR && HR.employees ? HR.employees() : []).filter(e => String(e.name || '').trim() && !named.has(low(e.name)));
      const everyone = members.map(r => ({ id: 'm:' + r.id, name: r.name, code: r.empId, designation: r.designation, extra: r.status === 'deployed' ? [r.client, r.site].filter(Boolean).join(', ') : r.status === 'leave' ? 'On leave' : 'Available', here: !!buyer && r.status === 'deployed' && low(r.client) === buyer }))
        .concat(hr.map(e => ({ id: 'e:' + e.id, name: String(e.name).trim(), code: e.code || '', designation: e.designation || '', extra: e.department || '', here: false })));
      const emps = everyone.filter(e => !on.has(e.name.toLowerCase())).sort((x, y) => (y.here ? 1 : 0) - (x.here ? 1 : 0));
      const title = 'Add staff from ' + (members.length ? 'Manpower' : 'Employees');
      if (!emps.length) { UI.modal({ title, body: '<p>' + (everyone.length ? 'Everybody on the roster is already on this invoice.' : 'There is nobody on the Manpower roster (Manpower &gt; Members) or under HR &gt; Employees yet. Add them there to pick them here, or type the names on the sheet: a name billed once is remembered with its employee ID, designation and rate.') + '</p>', buttons: [{ label: 'Close', cls: 'outline' }] }); return; }
      const bg = UI.modal({ title, focus: false,
        body: '<div class="qbar"><input id="spFind" placeholder="Search name, code, designation, client or site"><label class="check" style="white-space:nowrap"><input type="checkbox" id="spAll"> All</label></div>' +
          (emps.some(e => e.here) ? '<div class="hint">The members deployed at ' + esc(buyerName) + ' are ticked.</div>' : '') +
          '<div id="spList" style="max-height:52vh;overflow:auto">' + emps.map(e => '<label class="check" data-f="' + esc([e.name, e.code, e.designation, e.extra].join(' ').toLowerCase()) + '" style="border-bottom:1px dashed var(--border)"><input type="checkbox" value="' + esc(e.id) + '"' + (e.here ? ' checked' : '') + '> <span><b>' + esc(e.name) + '</b><span class="muted"> ' + esc([e.code, e.designation, e.extra].filter(Boolean).join(' · ')) + '</span></span></label>').join('') + '</div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Add to invoice', cls: 'green', onClick: (bg) => {
          const ids = new Set($$('#spList input:checked', bg).map(x => x.value)), known = staffKnown();
          if (!ids.size) { UI.toast('Tick the people to add'); return false; }
          const rows = staffRows(inv).filter(it => String(it.desc).trim() || num(it.qty) || num(it.rate));
          emps.filter(e => ids.has(String(e.id))).forEach(e => { const k = known.get(e.name.toLowerCase()) || {}, it = blankStaff(0, inv.staff); it.desc = e.name; it.staff.empId = e.code || k.empId || ''; it.staff.designation = e.designation || k.designation || ''; if (isSalary(inv)) { if (num(k.pay) > 0) it.staff.gross = monthlyPay(k, inv.staff); } else if (num(k.rate) > 0) { it.rate = k.rate; it.uqc = k.uqc || 'DAY'; it.staff.otRate = k.otRate || ''; } rows.push(it); });
          inv.items = rows; this.renderRows(); UI.toast(ids.size + ' staff added. Enter the ' + (isSalary(inv) ? 'days present' + (rows.every(it => num(it.staff.gross) > 0) ? '.' : ' and the monthly salary.') : 'days or hours worked' + (rows.every(it => num(it.rate) > 0) ? '.' : ' and the rate.')), 3500, 'ok');
        } }] });
      const shown = () => $$('#spList label', bg).filter(l => l.style.display !== 'none');
      $('#spFind', bg).addEventListener('input', e => { const q = e.target.value.trim().toLowerCase(); $$('#spList label', bg).forEach(l => { l.style.display = !q || l.dataset.f.includes(q) ? '' : 'none'; }); });
      $('#spAll', bg).addEventListener('change', e => shown().forEach(l => { $('input', l).checked = e.target.checked; }));
    },
    renderRows() {
      if (this.inv.staff && this.inv.kind !== 'challan') return this.renderStaffRows();
      const inv = this.inv, gst = invGst(inv);
      inv.items.forEach(computeItem); // rows added by the quick picker show their amounts straight away
      const tb = $('#rows');
      tb.innerHTML = inv.items.map((it, i) => '<tr data-i="' + i + '"><td class="sl" data-l="Sl"><input class="num" value="' + (i + 1) + '" disabled></td>' +
        '<td class="desc" data-l="Particulars"><div class="descwrap"><input data-k="desc" list="itemsDl" placeholder="Item Name" value="' + esc(it.desc) + '"><button class="subbtn" title="Product sub-details" data-sub>+</button>' + (serialOn(inv, it) ? '<button class="subbtn" style="width:auto;padding:0 8px;white-space:nowrap" title="Chassis numbers, from the finished goods" data-ser>Ch. No</button>' : '') + '</div>' + (serialOn(inv, it) ? '<div class="subline" data-serline' + (it.serials && it.serials.length === num(it.qty) ? '' : ' style="color:var(--red, #c62828);font-weight:600"') + '>' + esc(it.serials && it.serials.length ? 'Chassis (' + it.serials.length + '): ' + it.serials.slice(0, 4).join(', ') + (it.serials.length > 4 ? ' … and ' + (it.serials.length - 4) + ' more' : '') : 'Chassis numbers not chosen: press Ch. No') + '</div>' : '') + (it.subSerial || it.subDesc || it.subInfo ? '<div class="subline">' + esc([it.subSerial && 'S/N: ' + it.subSerial, it.subDesc, it.subInfo && 'Info: ' + it.subInfo].filter(Boolean).join(' · ')) + '</div>' : '') + '</td>' +
        '<td class="hsn" data-l="HSN/SAC"><input class="num" data-k="hsn" value="' + esc(it.hsn) + '"></td>' +
        (gst ? '<td class="gst" data-l="GST %">' + UI.select('', U.GST_RATES.map(r => [r, r + '%']), it.gst, { attrs: ' data-k="gst"' }) + '</td><td class="inc" data-l="Inc. GST?"><input type="checkbox" data-k="inc"' + (it.inc ? ' checked' : '') + '></td>' : '') +
        '<td class="qty" data-l="Qty"><input class="num" type="number" step="any" min="0" data-k="qty" value="' + esc(it.qty) + '"></td>' +
        '<td class="uqc" data-l="UQC">' + UI.select('', U.UQC_CODES, it.uqc, { attrs: ' data-k="uqc"' }) + '</td>' +
        '<td class="rate" data-l="Rate"><input class="num" type="number" step="any" min="0" data-k="rate" value="' + esc(it.rate) + '"' + (it.inc ? ' disabled' : '') + '></td>' +
        '<td class="tax" data-l="' + (gst ? 'Taxable' : 'Amount') + '"><input class="num" data-k="taxable" value="' + indianNumber(it.taxable) + '" disabled></td>' +
        (gst ? '<td class="tot" data-l="Total Incl."><input class="num" type="number" step="any" min="0" data-k="totalIncl" value="' + esc(it.inc ? it.totalIncl : num(it.totalIncl).toFixed(2)) + '"' + (it.inc ? '' : ' disabled') + '></td>' : '') +
        '<td class="del"><button class="delbtn" title="Remove row" data-del>' + icon('trash') + '</button></td></tr>').join('');
      $$('tr', tb).forEach(tr => {
        const i = +tr.dataset.i, it = inv.items[i];
        $$('[data-k]', tr).forEach(el => {
          const k = el.dataset.k;
          const h = () => {
            if (k === 'inc') { it.inc = el.checked; $('[data-k=rate]', tr).disabled = it.inc; const t = $('[data-k=totalIncl]', tr); if (t) t.disabled = !it.inc; }
            else it[k] = el.value;
            if (k === 'desc') {
              if (it.serials && !serialOn(inv, it)) delete it.serials;
              // A saved item fills HSN, GST and price; otherwise a well-known item name fills the HSN
              const m = itemFromLabel(el.value);
              if (m) { it.desc = m.name; if (el.value !== m.name) el.value = m.name; it.hsn = m.hsn || ''; if (m.gst) it.gst = m.gst; if (num(m.rate) > 0 && !num(it.rate)) it.rate = exclRate(m.rate, it.gst); const g = $('[data-k=gst]', tr); if (g) g.value = it.gst; $('[data-k=rate]', tr).value = it.rate; }
              else { const hsn = U.hsnFor(el.value); if (hsn) it.hsn = hsn; }
              $('[data-k=hsn]', tr).value = it.hsn;
            }
            computeItem(it, invGst(inv));
            $('[data-k=taxable]', tr).value = indianNumber(it.taxable);
            if (!it.inc) { const t = $('[data-k=totalIncl]', tr); if (t) t.value = it.totalIncl.toFixed(2); } else $('[data-k=rate]', tr).value = it.rate;
            this.updateTotals();
          };
          el.addEventListener('input', h); el.addEventListener('change', h);
        });
        $('[data-sub]', tr).onclick = () => this.subDetails(i);
        // A product made under Production & QC: its chassis numbers are picked from the finished goods
        if ($('[data-ser]', tr)) $('[data-ser]', tr).onclick = () => Inv.pickUnits(inv, it, () => this.renderRows());
        // (a moment later, so the row is not redrawn under the field that is being left; the field the cursor went to keeps it)
        $('[data-k=desc]', tr).addEventListener('change', () => setTimeout(() => { if (!tr.isConnected || serialOn(inv, it) === !!$('[data-ser]', tr)) return; const at = document.activeElement, k = at && at.dataset ? at.dataset.k : '', row = at && at.closest ? at.closest('#rows tr') : null, n = row ? row.dataset.i : ''; this.renderRows(); const el = k && n !== '' ? $('#rows tr[data-i="' + n + '"] [data-k="' + k + '"]') : null; if (el) el.focus(); }, 0));
        $('[data-del]', tr).onclick = () => { if (inv.items.length <= 1) return; inv.items.splice(i, 1); inv.items.forEach((x, n) => x.sl = n + 1); this.renderRows(); };
      });
      this.updateTotals();
      this.applyLock();
    },
    updateTotals() {
      const t = computeTotals(this.inv), gst = invGst(this.inv), rcm = this.inv.rcm && rcmAllowed(), sfx = rcm ? ' (RCM, payable by buyer)' : '';
      const row = (k, v, cls) => '<div class="k ' + (cls || '') + '">' + k + '</div><div class="v ' + (cls || '') + '">' + v + '</div>';
      // A staff invoice shows what the value is made of, and what is left to pay after the advances
      const staff = this.inv.staff && this.inv.kind !== 'challan', adv = U.staffAdvance(this.inv);
      const parts = staff ? (() => { const rows = staffRows(this.inv).filter(it => String(it.desc).trim()), auto = this.inv.items.filter(it => it.auto); return auto.length ? row('Wages (' + rows.length + ' staff)', money(rows.reduce((s, it) => s + it.taxable, 0))) + auto.map(it => row(esc(it.desc), money(it.taxable))).join('') : ''; })() : '';
      $('#totals').innerHTML = parts + row(gst ? 'Taxable Value' : 'Total Value', money(t.taxable)) + (gst ? (t.intra ? row('CGST Amount' + sfx, money(t.cgst)) + row('SGST Amount' + sfx, money(t.sgst)) : row('IGST Amount' + sfx, money(t.igst))) : '') + row('Grand Total', money(t.grand), 'grand') + row('Rounded Total', money(t.rounded), 'grand') + (adv > 0 ? row('Less: Advances', '− ' + money(adv)) + row('Net Payable', money(U.round2(t.rounded - adv)), 'grand') : '') +
        (Currency.of(this.inv) && this.inv.kind !== 'challan' ? row('Total in ' + Currency.of(this.inv).code + ' (' + esc(Currency.rateText(Currency.of(this.inv))) + ')', esc(Currency.invText(this.inv, U.round2(t.rounded - adv))), 'grand') : '');
      $('#words').textContent = 'Amount in Words: ' + t.words;
      this.posSay();
      // A staff invoice: the lines as the invoice prints them, a designation a line
      if (staff && $('#staffSum')) {
        const g = Print.staffGroups(this.inv).filter(x => x.auto || x.amount > 0 || x.n);
        $('#staffSum').innerHTML = g.length && staffRows(this.inv).some(it => String(it.desc).trim()) ? '<div class="section-title" style="margin:0 0 6px">Invoice lines, as printed</div><div class="tablewrap"><table class="list" id="staffLines"><thead><tr><th>S.No</th><th>Details</th><th>HSN/SAC</th><th class="num">Billing Rate</th><th class="num">Quantity</th><th class="num">Duty Performed</th><th class="num">Amount</th></tr></thead><tbody>' +
          g.map(x => '<tr><td>' + x.sl + '</td><td><b>' + esc(x.desc) + '</b>' + (x.sub ? '<div class="small muted">' + esc(x.sub) + '</div>' : '') + '</td><td>' + esc(x.hsn) + '</td><td class="num">' + x.rate + '</td><td class="num">' + x.qty + '</td><td class="num">' + esc(x.dutyText) + '</td><td class="num">' + indianNumber(x.amount) + '</td></tr>').join('') + '</tbody></table></div>' : '';
      }
      const ih = $('#ihTotal'); if (ih) ih.textContent = money(U.round2(t.rounded - adv));
    },
    subDetails(i) {
      const it = this.inv.items[i];
      UI.modal({ title: 'Product Sub-Details - Item #' + (i + 1), body: UI.field('Serial No.', UI.input('sS', it.subSerial, { placeholder: 'Serial No. (e.g. SN12345)' })) + UI.field('Description / Details', UI.input('sD', it.subDesc, { placeholder: 'Product Description / Details' })) + UI.field('Other Info', UI.input('sI', it.subInfo, { placeholder: 'Other Product Info / Warranty' })),
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Clear', cls: 'outline', onClick: () => { it.subSerial = it.subDesc = it.subInfo = ''; this.renderRows(); } },
          { label: 'Save', cls: 'green', onClick: (bg) => { it.subSerial = UI.val('sS', bg).trim(); it.subDesc = UI.val('sD', bg).trim(); it.subInfo = UI.val('sI', bg).trim(); this.renderRows(); UI.toast('Sub-details saved for Item #' + (i + 1)); } }] });
    },
    /* Upload Chassis: a sheet of the chassis numbers sold (production.js, sheetSale). Each number is looked up in the
       stock by number; the item it belongs to is put on the invoice (its row when it is there already, a new one with
       the item's HSN, GST and price otherwise), with the numbers of the sheet chosen and their count as the quantity.
       Numbers that cannot be invoiced (not known, sold already, not yet through QC) are told and left out. */
    uploadChassis(rows) {
      const inv = this.inv, r = Inv.sheetSale(rows, inv);
      if (r.error) { UI.alert('Upload Chassis', r.error); return; }
      const left = Inv.sheetSaleSay(r);
      if (!r.byItem.size) { UI.alert('Upload Chassis', 'None of the ' + r.n + ' chassis numbers of the file can be invoiced.\n\n' + left.join('\n')); return; }
      inv.items = inv.items.filter(x => String(x.desc).trim() || num(x.qty) || num(x.rate) || num(x.totalIncl));
      const low = (s) => String(s || '').trim().replace(/\s+/g, ' ').toLowerCase(), put = [];
      r.byItem.forEach((list, name) => {
        let it = inv.items.find(x => low(x.desc) === low(name));
        if (!it) { const m = Store.items().find(i => low(i.name) === low(name)) || {}, gst = m.gst || U.defaultRate(); it = Object.assign(blankItem(0), { desc: m.name || name, hsn: m.hsn || U.hsnFor(name) || '', gst, rate: num(m.rate) > 0 ? exclRate(m.rate, gst) : '' }); inv.items.push(it); }
        it.serials = list.slice(); it.qty = list.length; put.push(list.length + ' x ' + it.desc);
      });
      inv.items.forEach((x, n) => x.sl = n + 1);
      this.renderRows();
      const n = put.reduce((t, p) => t + parseInt(p, 10), 0), noRate = inv.items.filter(x => Array.isArray(x.serials) && x.serials.length && !(num(x.rate) > 0)).map(x => x.desc);
      const more = left.concat(noRate.length ? ['Type the rate of ' + noRate.join(', ') + '.'] : []);
      if (more.length) UI.alert('Upload Chassis', n + ' of the ' + r.n + ' chassis numbers are on the invoice: ' + put.join(', ') + '.\n\n' + more.join('\n')); else UI.toast(n + ' chassis numbers on the invoice: ' + put.join(', '), 6000, 'ok');
    },
    // Quantities chosen in the quick picker become invoice rows; an item taken back to zero leaves the invoice
    applyQuick(menu, quiet) {
      const inv = this.inv;
      inv.items = inv.items.filter(x => String(x.desc).trim() || num(x.qty) || num(x.rate) || num(x.totalIncl));
      menu.forEach(q => {
        const at = inv.items.findIndex(x => String(x.desc).trim().toLowerCase() === q.name.toLowerCase());
        if (q.qty > 0) {
          if (at >= 0) Object.assign(inv.items[at], { qty: q.qty, rate: exclRate(q.rate, q.gst), gst: q.gst, inc: false });
          else inv.items.push(Object.assign(blankItem(0), { desc: q.name, hsn: q.hsn || '', gst: q.gst, qty: q.qty, rate: exclRate(q.rate, q.gst) }));
        } else if (at >= 0) inv.items.splice(at, 1);
      });
      if (!inv.items.length) inv.items.push(blankItem(1));
      inv.items.forEach((x, n) => x.sl = n + 1);
      this.renderRows(); if (!quiet) UI.toast('Invoice updated with selected items!');
    },
    validate() {
      const inv = this.inv;
      // Completely blank rows are dropped; any row with an item needs both quantity and rate
      const staff = inv.kind !== 'challan' && inv.staff ? inv.staff : null;
      inv.items = inv.items.filter(it => String(it.desc).trim() || num(it.qty) || num(it.rate) || num(it.totalIncl));
      if (!inv.items.some(it => !it.auto)) inv.items = [staff ? blankStaff(1, staff) : blankItem(1)];
      inv.items.forEach((x, n) => x.sl = n + 1);
      this.renderRows();
      const bad = (msg, id) => { UI.toast(msg); if (id) UI.mark(id, true); return false; };
      const challan = inv.kind === 'challan';
      if (!inv.no.trim()) { inv.no = challan ? nextChallanNo() : nextInvoiceNo(); $('#iNo').value = inv.no; }
      if (!inv.date) return bad((challan ? 'Challan' : 'Invoice') + ' date is required', 'iDate');
      if (U.booksDateError(inv.date)) { UI.toast(U.booksDateError(inv.date), 6000); UI.mark('iDate', true); return false; }
      const buyerName = inv.buyer.name.trim();
      if (challan && !buyerName) return bad('The party the goods go to is required on a delivery challan', 'bName');
      if ((inv.payment === 'Credit' || inv.payment === 'Cheque') && !buyerName) return bad('Buyer details are mandatory for Credit sales', 'bName');
      if (!U.isValidPin(inv.buyer.pin)) return bad('The buyer PIN code has 6 digits', 'bPin');
      if (!inv.sameShip && !U.isValidPin(inv.consignee.pin)) return bad('The Ship To PIN code has 6 digits', 'cPin');
      if (!U.isValidPhone(inv.buyer.phone)) return bad('Enter correct buyer phone number', 'bPhone');
      if (!U.isValidEmail(inv.buyer.email)) return bad('Enter correct buyer email address', 'bEmail');
      if (!inv.sameShip) { if (!U.isValidPhone(inv.consignee.phone)) return bad('Enter correct Ship To phone number', 'cPhone'); if (!U.isValidEmail(inv.consignee.email)) return bad('Enter correct Ship To email address', 'cEmail'); }
      if (!U.isValidGstin(inv.buyer.gstin)) return bad('Enter a valid buyer GSTIN (15 characters, e.g. 37ABCDE1234F1ZZ)', 'bGstin');
      if (!inv.sameShip && !U.isValidGstin(inv.consignee.gstin)) return bad('Enter a valid Ship To GSTIN (15 characters, e.g. 37ABCDE1234F1ZZ)', 'cGstin');
      if (staff) {
        if (staff.from && staff.to && U.dateMs(staff.to) < U.dateMs(staff.from)) return bad('The billing period ends before it begins', 'sTo');
        if (!/^\d{4,8}$/.test(String(staff.sac || '').trim())) return bad('Enter the SAC of the service (for example 998519)', 'sSac');
        const rows = staffRows(inv);
        for (const it of rows) {
          const who = String(it.desc).trim();
          if (!who) return bad(rows.length === 1 && !num(it.qty) && !num(it.rate) && !num(it.staff.gross) ? 'Add at least one person to the staff sheet' : 'The name is required on staff row #' + it.sl);
          if (num(it.qty) <= 0) return bad(staff.basis === 'salary' ? 'Enter the days present of ' + who : 'Enter the ' + U.staffUnit(it.uqc) + ' worked by ' + who);
          if (staff.basis === 'salary') { if (num(it.staff.gross) <= 0) return bad('Enter the monthly salary of ' + who); continue; }
          if (num(it.rate) <= 0) return bad('Enter the rate for ' + who);
          if (num(it.staff.ot) > 0 && num(it.staff.otRate) <= 0) return bad('Enter the OT rate for ' + who);
          if (num(it.staff.advance) < 0) return bad('The advance of ' + who + ' cannot be negative');
        }
        computeTotals(inv);
        if (U.staffAdvance(inv) > inv.totals.rounded + 0.005) return bad('The advances (' + money(U.staffAdvance(inv)) + ') are more than the invoice total (' + money(inv.totals.rounded) + ')');
      }
      for (const it of inv.items) {
        if (!String(it.desc).trim()) return bad(inv.items.length === 1 && !num(it.qty) && !num(it.rate) ? 'Please add at least one item' : 'Item Particulars is required for row #' + it.sl);
        if (num(it.qty) <= 0) return bad('Quantity is required for item #' + it.sl);
        if (!challan && num(it.rate) <= 0) return bad('Rate is required for item #' + it.sl);
      }
      // What is sold by chassis number needs one number a unit, each of them in the finished goods
      if (!challan && global.Inv && Inv.serialCheck) { const msg = Inv.serialCheck(inv); if (msg) { this.renderRows(); return bad(msg); } }
      computeTotals(inv);
      const stop = posIssues(inv).find(p => p.stop); if (stop) { UI.toast(stop.msg, 9000); UI.mark(stop.id, true); return false; }
      return true;
    },
    // Under the buyer: the place of supply and the tax it brings, and what is wrong with it, as it is typed
    // Under the date: the time of supply, and the return the tax is paid in
    tosSay() {
      const el = $('#tosSay'); if (!el) return; const t = tosInfo(this.inv);
      el.innerHTML = t ? t.text + (t.warn.length ? '<div class="red" id="tosWarn">' + t.warn.map(x => esc(x)).join('<br>') + '</div>' : '') : '';
    },
    posSay() {
      this.tosSay();
      const el = $('#posSay'); if (!el) return; const inv = this.inv, on = U.isIndia() && U.region().split && inv.kind !== 'challan' && (invGst(inv) || isComposition()) && !(global.Currency && Currency.of(inv));
      if (!on || !inv.buyer.state) { el.innerHTML = ''; return; }
      const p = posIssues(inv), bsh = billShip(inv);
      el.innerHTML = 'Place of supply: <b>' + esc(inv.buyer.state) + '</b>' + (invGst(inv) ? ', ' + (isIntra(inv) ? 'CGST and SGST' : 'IGST') : '') + (bsh ? '<div id="posBillShip">Bill to, ship to: the goods go to ' + esc(bsh[0]) + (bsh[1] ? ' in ' + esc(U.stateName(U.stateByCode(bsh[1])) || bsh[1]) : '') + ' on the buyer\'s direction. The place of supply is the buyer\'s own State, not where the goods are sent (IGST Act, section 10(1)(b)).</div>' : '') + (p.length ? '<div class="red" id="posWarn">' + p.map(x => esc(x.msg)).join('<br>') + '</div>' : '');
    },
    /* Before an invoice is saved: what is doubtful about its place of supply is shown, with the provision, and the
       user corrects it or saves it as it is (a delivery in another State is sometimes right). For every login, a
       student's too. */
    posGate(go) {
      const p = posIssues(this.inv).filter(x => !x.stop); if (!p.length) return go();
      UI.modal({ title: 'Check the place of supply', body: '<ol id="posList" style="margin:0 0 0 18px;padding:0;line-height:1.6">' + p.map(x => '<li>' + esc(x.msg) + '</li>').join('') + '</ol><p class="hint">The place of supply decides whether the invoice carries IGST or CGST and SGST, and the State the tax goes to. A wrong one means the tax is paid again under the right head and the first is claimed as a refund.</p>',
        buttons: [{ label: 'Correct it', cls: 'outline', onClick: () => { UI.mark(p[0].id, true); } }, { label: 'Save anyway', cls: 'red', onClick: () => { go(); } }] });
    },
    /* A sale of more than is in stock does not go through unnoticed: the items this invoice would take below nil are
       listed first, with what is in hand and what would be left. Inventory > Settings says what happens then: ask
       (Save anyway / Cancel, as it starts), refuse, or save without asking. The bell in the top bar lists the items
       whose stock is below nil until a purchase, opening stock or an adjustment brings them back. */
    stockGate(go) {
      const inv = this.inv, mode = global.Inv ? Inv.settings().negative : 'allow';
      if (mode === 'allow' || inv.kind === 'challan') return go();
      let short = []; try { short = Inv.shortfall(inv); } catch (e) { short = []; }
      if (!short.length) return go();
      const q = (v) => U.fmtQty(Math.round(v * 1000) / 1000), block = mode === 'block';
      const body = '<p>' + (block ? 'This invoice sells more than is in stock, and Inventory &gt; Settings does not let stock go below nil:' : 'This invoice sells more than is in stock. Saving it takes the stock of ' + (short.length === 1 ? 'this item' : 'these items') + ' below nil:') + '</p>' +
        '<div class="tablewrap"><table class="list stmt" id="stockShort"><thead><tr><th>Item</th><th class="num">In hand now</th><th class="num">After this invoice</th></tr></thead><tbody>' +
        short.map(s => '<tr><td class="left"><b>' + esc(s.name) + '</b></td><td class="num">' + q(s.before) + ' ' + esc(s.uqc || '') + '</td><td class="num red"><b>' + q(s.after) + ' ' + esc(s.uqc || '') + '</b></td></tr>').join('') + '</tbody></table></div>' +
        '<p class="hint">' + (block ? 'Enter the purchase or the opening stock first, or reduce the quantity.' : 'If a purchase or the opening stock is still to be entered, enter it; otherwise reduce the quantity. Saved as it is, the item shows as negative stock under the bell in the top bar.') + ' Inventory &gt; Settings says whether this is asked, refused or let through.</p>';
      if (block) { UI.modal({ title: 'Not enough stock', body, buttons: [{ label: 'OK' }] }); return; }
      UI.modal({ title: 'Stock will go negative', body, buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Save anyway', cls: 'red', onClick: () => { go(); /* the bell counts the item; its own note would only hide "saved" */ App.bellIds = null; App.refreshBar(); } }] });
    },
    // The bank account printed on the invoice, offered when the company has more than one (Company Profile)
    bankField(inv) {
      const l = U.bankAccounts(Store.company()).filter(b => b.accountNo || b.bankName);
      if (l.length < 2) return '';
      return UI.field('Bank Account on the Invoice', UI.select('iBank', l.map(b => [b.primary ? '' : b.accountNo, b.label]), l.some(b => !b.primary && b.accountNo === inv.bankAc) ? inv.bankAc : ''), { hint: 'Its details print under Bank Details' });
    },
    save() {
      const inv = this.inv;
      if (inv.kind === 'challan') return this.saveChallan();
      // An invoice of a locked period stays as it is, whatever date it is now given
      if (inv.id) { const was = Store.find('invoices', inv.id); if (was && U.lockStop(was.date)) return null; }
      if (U.lockStop(inv.date)) return null;
      // A new invoice under the number the portal gave it, and the number has gone to another invoice since the form
      // was opened (it came from another device): this one takes the next number, the other stays as it is
      if (!inv.id && inv.autoNo && inv.autoNo === inv.no && Store.all('invoices').some(x => x.kind === 'invoice' && x.no === inv.no)) {
        const was = inv.no; inv.no = inv.autoNo = nextInvoiceNo();
        const f = $('#iNo'); if (f && f.value.trim() === was) f.value = inv.no;
        UI.toast('Invoice number ' + was + ' was used on another device meanwhile. This invoice is saved as ' + inv.no + '.', 7000);
      }
      // Invoice pack: a new invoice needs an invoice left in the pack; a saved one is saved again without using another
      if (!Sub.isTimeActive() && !(inv.id || Store.list('invoices').some(x => x.kind === 'invoice' && x.no === inv.no)) && !packAllows()) return null;
      inv.rcm = !!inv.rcm && rcmAllowed();
      // The terms printed are the company's as they stand when the invoice is saved
      inv.terms = inv.termsOn ? Store.company().terms || '' : ''; inv.termsOn = !!inv.termsOn && !!inv.terms;
      if (inv.sameShip) inv.consignee = JSON.parse(JSON.stringify(inv.buyer));
      const ex = Store.list('invoices').find(x => x.kind === 'invoice' && x.no === inv.no && x.id !== inv.id);
      // A number taken by an invoice this login does not see (a sales person and somebody else's customer) is not used again
      if (!ex && Store.all('invoices').some(x => x.kind === 'invoice' && x.no === inv.no && x.id !== inv.id)) { UI.toast('Invoice number ' + inv.no + ' is already in use. The next free number is ' + nextInvoiceNo() + '.', 6000); UI.mark('iNo', true); return null; }
      if (ex) { inv.id = ex.id; if (ex.uid) inv.uid = ex.uid; else delete inv.uid; }
      inv.kind = 'invoice';
      const fresh = !inv.id, from = inv.fromChallan; delete inv.fromChallan; delete inv.duplicateOf; delete inv.autoNo;
      const saved = inv.id ? Store.update('invoices', inv) : Store.add('invoices', inv);
      inv.id = saved.id;
      if (fresh) Sub.useInvoice();
      if (from) { const dc = Store.find('challans', from); if (dc) { dc.invoiceNo = inv.no; Store.update('challans', dc); } }
      absorb(inv);
      removeDraft('invoice', inv.no);
      if (inv.hotelStay && global.Hotel) Hotel.invoiced(inv);
      if (inv.rentalTenancy && global.Rental) Rental.invoiced(inv);
      if (inv.project && global.Projects) Projects.invoiced(inv);
      if (inv.banquetBooking && global.Banquet) Banquet.invoiced(inv);
      return inv;
    },
    /* An invoice made by another screen and saved as it stands, without the editor: the bill of a restaurant order
       (restaurant.js). blank() is a new invoice under the next number; auto() works out its totals and saves it the
       way Save does (the pack, the period lock, the item master, the customer). Answers the saved invoice, or null. */
    blank() { return newInvoice(); },
    // The invoice of a client for a month from the Manpower roster, with its totals, not saved (Manpower > Month Run
    // shows what it will bill and saves it with auto()); null when there is nothing to bill
    STAFF_PARTICULARS, staffParticulars,
    manpower(p) { const inv = manpowerInvoice(p || {}); if (inv) { if (inv.payment === 'Credit') inv.dueDate = dueDateFor(inv); computeTotals(inv); } return inv; },
    /* The invoice of a hotel stay (fromStay), of a month's rent (fromRent, month) or of a banquet booking (fromBanquet),
       saved at once: built the way the editor would open it, saved as it stands, then shown as the saved invoice it
       is (locked, with Print), so that nothing has to be pressed for it to reach the books. The editor's own routes
       (invoice?fromStay= ...) still open it unsaved. Answers the saved invoice, or null with the reason said. */
    make(params) {
      params = params || {};
      if (!Companies.mayWrite('invoices')) { UI.toast(Companies.readOnlyText('invoices'), 4500); return null; }
      const b = newInvoice();
      const inv = params.fromStay && global.Hotel ? Hotel.invoiceFor(params.fromStay, b) : params.fromRent && global.Rental ? Rental.invoiceFor(params.fromRent, params.month, b) : params.fromBanquet && global.Banquet ? Banquet.invoiceFor(params.fromBanquet, b) : null;
      if (!inv || !inv.items.length) { UI.toast('There is nothing to invoice there'); return null; }
      const saved = this.auto(inv); if (!saved) return null;
      App.go('invoice', { id: saved.id });
      UI.toast('Invoice ' + saved.no + ' saved for ' + (String(saved.buyer.name || '').split('\n')[0].trim() || 'the customer') + ' · ' + money(saved.totals.rounded) + '. Print it from here.', 5000, 'ok');
      return saved;
    },
    auto(inv) {
      if (U.booksDateError(inv.date)) { UI.toast(U.booksDateError(inv.date), 6000); return null; }
      const keep = this.inv;
      try { inv.items.forEach((x, n) => { x.sl = n + 1; }); if (inv.payment === 'Credit' && !inv.dueDate) inv.dueDate = dueDateFor(inv); computeTotals(inv); this.inv = inv; return this.save(); } finally { this.inv = keep; }
    },
    /* The invoice and its annexure as one document, to save as one PDF: the annexure is drawn as it is on its own
       (the sheet it prints is caught instead of shown) and laid out after the invoice's own pages. */
    annexHtml(inv) { const show = Print.show; let got = ''; Print.show = (h) => { got = h; }; try { this.annexure(inv); } finally { Print.show = show; } return got; },
    printWithAnnexure(inv, c, layout, paper) { const a = Print.html(inv, c, layout, paper), b = this.annexHtml(inv), one = b ? Print.join(a, b) : ''; if (one) Print.show(one); else { Print.show(a); UI.toast('The annexure could not be joined to this layout: print it with Print Annexure', 5000); } },
    // The annexure of an invoice made from workings (annexOf): the sheet to send with it
    annexure(inv) { const a = annexOf(inv); if (a === 'staff') { staffSync(inv); Manpower.printWorkings(inv); } else if (a === 'rent') Rental.printAnnexure(inv); else if (a === 'stay') Hotel.printAnnexure(inv); else if (a === 'project') Projects.printAnnexure(inv); else if (a === 'serial') Inv.printAnnexure(inv); },
    /* The rent invoices of a month in one go (Rental > Rent & collections, Make invoices): one invoice a tenancy, the
       same invoice Make invoice opens for it (Rental.invoiceFor), under the next numbers and today's date, saved as it
       stands. Stops at the first that cannot be saved (an invoice pack used up). Answers the numbers made. */
    rentInvoices(ids, ym) {
      const made = [], keep = this.inv;
      if (U.booksDateError(U.today())) { UI.toast(U.booksDateError(U.today()), 6000); return made; }
      try {
        for (const id of ids) {
          const inv = Rental.invoiceFor(id, ym, newInvoice()); if (!inv || !inv.items.length) continue;
          if (inv.payment === 'Credit' && !inv.dueDate && num(Store.company().creditDays) > 0) inv.dueDate = plusDays(inv.date, Store.company().creditDays);
          computeTotals(inv); this.inv = inv;
          const saved = this.save(); if (!saved) break;
          made.push(saved.no);
        }
      } finally { this.inv = keep; }
      return made;
    },
    // A delivery challan uses no invoice of a pack; it needs a running subscription or pack like everything else
    saveChallan() {
      const inv = this.inv;
      if (!Sub.isActive()) { UI.toast('Your subscription has ended. Renew to continue.', 6000); Subscription.dialog(false); return null; }
      if (inv.sameShip) inv.consignee = JSON.parse(JSON.stringify(inv.buyer));
      const ex = Store.list('challans').find(x => x.no === inv.no && x.id !== inv.id);
      if (!ex && Store.all('challans').some(x => x.no === inv.no && x.id !== inv.id)) { UI.toast('Challan number ' + inv.no + ' is already in use. The next free number is ' + nextChallanNo() + '.', 6000); UI.mark('iNo', true); return null; }
      if (ex) inv.id = ex.id;
      delete inv.autoNo; delete inv.uid;
      inv.kind = 'challan'; inv.invoiceNo = inv.invoiceNo || '';
      const saved = inv.id ? Store.update('challans', inv) : Store.add('challans', inv);
      inv.id = saved.id;
      absorb(inv);
      removeDraft('challan', inv.no);
      return inv;
    },
    // Receipt for a saved invoice. Money still due on a credit invoice is recorded as a receipt first (Receipts &
    // Payments), and the receipt comes out as a voucher to print or save as a PDF; an invoice paid at the time of
    // sale, or a credit invoice already settled, gets its receipt printed straight away.
    receipt(inv, then) {
      const c = Store.company(), party = (inv.buyer.name || '').split('\n')[0].trim() || 'Cash sale';
      const total = num(inv.totals.rounded) || num(inv.totals.grand), bal = invoiceBalance(inv.no);
      if (inv.payment === 'Credit' && bal && bal.balance > 0.005 && global.Money) { Money.edit('receipt', { party: bal.party, ref: inv.no, amount: bal.balance }, then); return; }
      const got = Store.list('journal').filter(j => j.vtype === 'receipt' && String(j.ref || '').trim() === inv.no).sort((a, b) => U.dateMs(a.date) - U.dateMs(b.date) || num(a.createdAt) - num(b.createdAt));
      // Paid at the time of sale: the invoice itself is the record, the receipt shows it
      const v = inv.payment !== 'Credit' ? { vtype: 'receipt', no: 'RCT-' + inv.no, date: inv.date, party, mode: inv.payment, ref: inv.no, bankRef: '', narration: 'Received at the time of sale',
        lines: [{ account: inv.payment === 'Cash' ? 'Cash' : 'Bank', side: 'Dr', amount: total }, { account: party, side: 'Cr', amount: total }] } : got[got.length - 1];
      if (!v) { UI.toast('No receipt is recorded against invoice ' + inv.no + ' yet'); return; }
      Print.show(Print.voucher(v, c));
    },
    /* Save: the invoice is kept and stays on screen (locked, like any saved one), and two ticks ask what follows:
       Next invoice (the editor moves on to the next number) and Print / PDF (the saved invoice is printed). Either,
       both or neither; the ticks are remembered on this device, so the usual choice is one press of Continue. */
    afterSavePref() { try { const p = JSON.parse(localStorage.getItem('blitzbook.aftersave') || 'null'); if (p && typeof p === 'object') return { next: !!p.next, print: !!p.print }; } catch (e) { /* blocked */ } return { next: true, print: false }; },
    // A saved invoice or challan printed as it is, with the layout and paper of Print Settings (an invoice made from workings: with its annexure)
    printSaved(inv) {
      const c = Store.company(), layout = Invoice.layoutOf(c), paper = Invoice.paperOf(c, layout);
      if (inv.kind === 'challan') Print.open(inv, c, 0, paper);
      else if (annexOf(inv) && +layout !== 2) Invoice.printWithAnnexure(inv, c, layout, paper);
      else Print.open(inv, c, layout, paper);
    },
    saveOnly() {
      if (!this.validate()) return;
      this.posGate(() => this.stockGate(() => {
        const inv = this.save(); if (!inv) return;
        const challan = inv.kind === 'challan', what = challan ? 'challan' : 'invoice', pref = this.afterSavePref();
        Invoice.open(challan ? { challan: inv.id } : { id: inv.id });
        UI.toast((challan ? 'Delivery challan ' : 'Invoice ') + inv.no + ' saved', 3500);
        UI.modal({ title: (challan ? 'Delivery Challan ' : 'Invoice ') + inv.no + ' Saved', focus: false,
          body: '<p>What next? Tick what you want and press Continue.</p><div id="afterSave">' + UI.check('asNext', 'Next ' + what, pref.next) + UI.check('asPrint', challan ? 'Print challan' : 'Print / PDF', pref.print) + '</div>',
          buttons: [{ label: 'Stay Here', cls: 'outline' }, { label: 'Continue', cls: 'green', onClick: (bg) => {
            const next = UI.val('asNext', bg), print = UI.val('asPrint', bg);
            try { localStorage.setItem('blitzbook.aftersave', JSON.stringify({ next: !!next, print: !!print })); } catch (e) { /* kept for this time only */ }
            // What is printed is the invoice as it stands now (an IRN typed in after the save is on it)
            if (print) this.printSaved(Store.find(challan ? 'challans' : 'invoices', inv.id) || inv);
            if (next) { Invoice.open(challan ? { kind: 'challan' } : {}); UI.toast((challan ? 'Delivery challan ' : 'Invoice ') + inv.no + ' saved. Next ' + what + ': ' + this.inv.no, 3500); }
          } }] });
        if (!challan && global.EDocs) EDocs.afterSave(inv);
      }));
    },
    // Print / PDF: saves, then prints with the layout and paper chosen under Print Settings (A4 unless changed)
    print(kind) {
      if (!this.validate()) return;
      const c = Store.company(), isDoc = this.inv.kind === 'challan', challan = kind === 'challan' || isDoc, layout = Invoice.layoutOf(c), paper = Invoice.paperOf(c, layout);
      const go = () => {
        if (isDoc) {
          // A locked (saved, unchanged) challan is printed as it is
          const dc = this.locked && this.inv.id ? this.inv : this.save(); if (!dc) return;
          $('#iDel').disabled = false;
          Print.open(dc, c, 0, paper);
          UI.modal({ title: 'Delivery Challan ' + dc.no + ' Saved', body: '<p>The print dialog is open: choose "Save as PDF" or a printer.</p><p>Choose an action:</p>', buttons: [
            { label: 'Stay Here', cls: 'outline' }, { label: 'Next Challan', onClick: () => Invoice.open({ kind: 'challan' }) }, { label: 'Print again', cls: 'outline', onClick: () => { Print.open(dc, c, 0, paper); return false; } },
            dc.invoiceNo ? null : { label: 'Make Invoice', cls: 'green', onClick: () => Invoice.open({ fromChallan: dc.id }) }].filter(Boolean) });
          return;
        }
        if (challan) { Print.open(Object.assign(JSON.parse(JSON.stringify(this.inv)), { kind: 'challan', consignee: this.inv.sameShip ? this.inv.buyer : this.inv.consignee }), c, 0, paper); return; }
        // A saved invoice that is still locked is printed as it is, not saved again
        const inv = this.inv.id && this.locked ? this.inv : this.save(); if (!inv) return;
        $('#iDel').disabled = false;
        // An invoice made from workings goes out with them: its annexure follows it in the same PDF, starting on the next page
        const withAnnex = !!annexOf(inv) && +layout !== 2, go = () => withAnnex ? Invoice.printWithAnnexure(inv, c, layout, paper) : Print.open(inv, c, layout, paper);
        go();
        UI.modal({ title: 'Invoice ' + inv.no + ' Saved', body: '<p>The print dialog is open: choose "Save as PDF" or a printer.' + (withAnnex ? ' The annexure follows the invoice, from the next page.' : '') + '</p><p>Choose an action:</p>', buttons: [
          { label: 'Stay Here', cls: 'outline' }, { label: 'Next Invoice', onClick: () => Invoice.open({}) },
          // An invoice made from workings: its annexure is printed after it, to go out with it
          annexOf(inv) ? { label: 'Annexure only', cls: 'blue', onClick: () => { Invoice.annexure(inv); return false; } } : null,
          annexOf(inv) === 'serial' ? { label: 'Annexure Excel', cls: 'outline', onClick: () => { Inv.annexXls(inv); return false; } } : null,
          withAnnex ? { label: 'Invoice only', cls: 'blue', onClick: () => { Print.open(inv, c, layout, paper); return false; } } : null,
          { label: 'Print again', cls: 'green', onClick: () => { go(); return false; } }].filter(Boolean) });
      };
      // An invoice about to be saved is checked against the stock first; a challan, or a saved invoice printed as it is, moves no stock
      if (!isDoc && !challan && !(this.inv.id && this.locked)) { const save = go; return this.posGate(() => this.stockGate(() => this.eway(save))); }
      this.eway(go);
    },
    eway(go) {
      const amount = this.inv.totals.rounded, special = ['Maharashtra', 'Delhi', 'Tamil Nadu', 'Bihar'].some(s => sellerStateName().startsWith(s));
      const threshold = special ? 100000 : 50000;
      if (amount > threshold) UI.modal({ title: 'E-Way Bill Warning', body: '<p>Invoice value is ' + money(amount) + '.</p><p>For ' + esc(sellerStateName()) + ', the configured warning threshold is ' + money(threshold) + '. Please generate/verify the E-Way Bill before proceeding.</p>', buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Continue', cls: 'green', onClick: go }] });
      else go();
    },
    // The two layouts shown as they will print, with the one in use marked; also paper size and envelopes
    // The layout a company prints with: a restaurant starts on the thermal receipt until Print Settings says otherwise
    // Everybody else starts on Classic boxed; a company that has made a layout of its own (Settings > Print Layout,
    // which arranges the Standard layout) stays on Standard
    layoutOf(c) { return c.pdfLayoutSet ? (+c.pdfLayout || 0) : isRestaurant() ? 2 : (+c.pdfLayout || (Print.activeStyle() ? 0 : 1)); },
    paperOf(c, layout) { const p = Print.PAPERS[c.paper]; return +layout === 2 ? (p && p.roll ? c.paper : 'T80') : (p && !p.envelope && !p.roll ? c.paper : 'A4'); },
    printSettings() {
      const c = Store.company(), inv = this.inv;
      computeTotals(inv);
      const sample = Object.assign(JSON.parse(JSON.stringify(inv)), { consignee: inv.sameShip ? inv.buyer : inv.consignee });
      if (!sample.items.some(it => String(it.desc).trim())) sample.items = [Object.assign(blankItem(1), { desc: 'Sample item', hsn: '9999', qty: 1, rate: 100 })];
      if (!sample.buyer.name.trim()) sample.buyer.name = 'Buyer name\nAddress';
      computeTotals(sample);
      const current = Invoice.layoutOf(c);
      // Lines, gaps, padding and the order of the sections are the company's, under Settings > Print Layout (printlayout.js)
      const custom = global.PrintLayout && Settings.sections().some(s => s.id === 'print') ? '<div class="hint" style="margin-top:12px">To move the sections, change lines, gaps and padding, or build a layout from scratch: <a href="#" id="psOpen"><b>Settings &gt; Print Layout</b></a> (save the invoice first).</div>' : '';
      const bg = UI.modal({ title: 'Print Settings', wide: true, focus: false,
        body: '<div class="hint">Tap the layout you want to print with. It is used for every invoice until changed.</div><div class="previews">' +
          [0, 1, 2].map(l => '<label class="pv' + (l === current ? ' on' : '') + '"><span class="frame" data-w="' + (l === 2 ? 302 : 794) + '"><iframe sandbox="allow-scripts" title="Layout ' + (l + 1) + '" srcdoc="' + esc(Print.html(sample, c, l, l === 2 ? 'T80' : 'A4')) + '"></iframe></span><span class="pvname">' + esc(Print.LAYOUTS[l].split('  ')[0]) + '</span><span class="pick"><input type="radio" name="pvLayout" value="' + l + '"' + (l === current ? ' checked' : '') + '> ' + (l === current ? 'In use' : 'Use this layout') + '</span></label>').join('') + '</div>' +
          '<div class="grid2 keep2">' + UI.field('Paper size', UI.select('pvPaper', Print.SHEETS.concat(Print.ROLLS).map(p => [p, Print.PAPERS[p].label]), Invoice.paperOf(c, current))) +
          '<div class="field"><label>Envelope (addresses only)</label><div class="btnrow" style="margin:0">' + Object.keys(Print.PAPERS).filter(k => Print.PAPERS[k].envelope).map(k => '<button class="btn sm outline" data-env="' + k + '">' + esc(Print.PAPERS[k].label.split('  ')[0]) + '</button>').join('') + '</div></div></div>' + custom,
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Save', cls: 'green', onClick: (bg) => {
          const picked = $('input[name=pvLayout]:checked', bg);
          // The layout and paper are this device's choice, not part of the profile only an admin may change
          Store.set('company', Object.assign(Store.company(), { pdfLayout: picked ? +picked.value : current, pdfLayoutSet: true, paper: UI.val('pvPaper', bg) }), !Companies.mayWrite('company'));
          UI.toast('Print settings saved');
        } }] });
      // Each preview is a full A4 page scaled to the width it gets
      const fit = () => $$('.pv .frame', bg).forEach(f => { const w = +f.dataset.w || 794, fr = $('iframe', f); fr.style.width = w + 'px'; fr.style.transform = 'scale(' + (f.clientWidth / w) + ')'; });
      setTimeout(fit, 0); window.addEventListener('resize', fit);
      if ($('#psOpen', bg)) $('#psOpen', bg).onclick = (e) => { e.preventDefault(); bg.remove(); App.go('settings', { tab: 'print' }); };
      $$('input[name=pvLayout]', bg).forEach(r => r.addEventListener('change', () => {
        $$('.pv', bg).forEach(p => { const on = $('input', p).checked; p.classList.toggle('on', on); $('.pick', p).lastChild.textContent = ' ' + (on ? 'In use' : 'Use this layout'); });
        // The thermal receipt prints on a roll, the others on a sheet
        const l = +$('input[name=pvLayout]:checked', bg).value, sel = $('#pvPaper', bg), roll = Print.PAPERS[sel.value] && Print.PAPERS[sel.value].roll;
        if (l === 2 && !roll) sel.value = 'T80'; if (l !== 2 && roll) sel.value = 'A4';
      }));
      $$('[data-env]', bg).forEach(b => b.onclick = () => { if (!inv.buyer.name.trim()) { UI.toast('Enter the buyer name & address first'); return; } Print.show(Print.envelope(inv, Store.company(), b.dataset.env)); });
    }
  };
  App.routes.invoice = (p) => Invoice.open(p);

  // ------------------------------------------------------------ sales register
  // Every saved invoice, newest first: open it on the invoice screen, print it again, or delete it
  App.routes.sales = function () {
    const invs = invoices(), due = new Map(outstanding().all.map(r => [r.no, r]));
    // Credit invoices show what is still due on them (receipts mapped to the invoice bring it down)
    const dueCell = (i) => { const r = due.get(i.no); if (!r) return '-'; return r.balance > 0.005 ? '<span class="pill bad">' + money(r.balance) + ' due</span> <span class="small muted">' + r.days + ' d</span>' : '<span class="pill ok">Settled</span>'; };
    // Everything about an invoice that a search may hit: number, date, buyer (every line), phone, email, GSTIN,
    // state, payment mode, total and the item names
    const hay = (i) => [i.no, i.date, i.buyer.name, i.buyer.phone, i.buyer.email, i.buyer.gstin, i.buyer.state, i.payment, String(num(i.totals.rounded) || num(i.totals.grand)), money(num(i.totals.rounded) || num(i.totals.grand))].concat(i.items.map(x => x.desc)).join(' ').toLowerCase();
    const lite = Sub.isLite(), cfCols = global.CustomFields ? CustomFields.listed('invoice') : [];
    // The credit notes against each invoice, shown under its number
    const cnBy = new Map(); Store.list('notes').forEach(n => { if (n.kind === 'CN' && n.ref) cnBy.set(n.ref, (cnBy.get(n.ref) || []).concat([n])); });
    const cnCell = (i) => (cnBy.get(i.no) || []).map(n => '<div class="small"><span class="pill warn" title="Credit note' + (n.reason ? ': ' + esc(n.reason) : '') + '">' + U.noLink(n.no) + ' ' + money(n.total) + '</span></div>').join('');
    // The buttons the company uses (Settings > Features & Buttons): a tab that is off takes its button along
    const ft = { po: Features.on('poUpload'), dc: Features.on('challans'), cn: Features.tabOn('notes:CN'), rct: Features.on('invReceipt'), mail: Features.on('invEmail'), dup: Features.on('invDuplicate'), out: Features.tabOn('aging'), rep: Features.tabOn('salesReport') };
    const root = App.view(App.header('Sales', '<div class="btnrow" style="margin:0"><button class="btn sm green" id="sNew">+ New Invoice</button>' + (ft.po ? '<button class="btn sm outline" id="sPO">Upload PO</button>' : '') + (ft.dc ? '<button class="btn sm outline" id="sDC">Delivery Challans</button>' : '') + (ft.cn ? '<button class="btn sm outline" id="sCN">Credit Notes</button>' : '') + (lite ? '' : (ft.rct ? '<button class="btn sm outline" id="sRct">Receipts</button>' : '') + (ft.out ? '<button class="btn sm outline" id="sOut">Outstanding</button>' : '')) + (ft.rep ? '<button class="btn sm outline" id="sRep">Report</button>' : '') + '</div>') +
      (invs.length ? '<div class="btnrow"><input id="sSearch" class="search" placeholder="Search by invoice no, party, phone, GSTIN, item, amount..." autocomplete="off"><span class="hint" id="sCount"></span></div>' : '') +
      '<div class="tablewrap">' + (invs.length ? '<table class="list cards"><thead><tr><th>Invoice</th><th>Date</th><th>Buyer</th><th>Phone</th><th class="num">Total</th><th>Mode</th><th>Due</th>' + cfCols.map(f => '<th>' + esc(f.label) + '</th>').join('') + '<th></th></tr></thead><tbody>' +
        invs.map(i => '<tr data-s="' + esc(hay(i)) + '"><td data-l="Invoice"><b>' + U.noLink(i.no) + '</b>' + cnCell(i) + '</td><td data-l="Date">' + esc(i.date) + '</td><td data-l="Buyer">' + esc(U.titleCase((i.buyer.name || '').split('\n')[0]) || '(cash sale)') + '</td><td data-l="Phone">' + esc(i.buyer.phone || '-') + '</td><td class="num" data-l="Total">' + money(num(i.totals.rounded) || num(i.totals.grand)) + '</td><td data-l="Mode"><span class="pill ' + (i.payment === 'Credit' ? 'warn' : '') + '">' + esc(i.payment) + '</span>' + (i.rcm ? ' <span class="pill">RCM</span>' : '') + '</td><td data-l="Due">' + dueCell(i) + '</td>' + cfCols.map(f => '<td data-l="' + esc(f.label) + '">' + CustomFields.cell('invoice', i, f) + '</td>').join('') +
          '<td class="actions"><div class="ibtns">' + UI.ibtn('printer', 'Print', 'data-print="' + esc(i.id) + '"', 'primary') + (ft.mail ? UI.ibtn('mail', 'Email', 'data-mail="' + esc(i.id) + '"') : '') + (ft.dup ? UI.ibtn('copy', 'Duplicate', 'data-dup="' + esc(i.id) + '"') : '') + (ft.dc ? UI.ibtn('truck', 'Delivery Challan', 'data-dc="' + esc(i.id) + '"') : '') + (ft.rct ? UI.ibtn('cash', i.payment === 'Credit' ? 'Receipt: record the money received' : 'Receipt', 'data-rct="' + esc(i.id) + '"') : '') + (ft.cn ? UI.ibtn('creditnote', 'Credit Note', 'data-cn="' + esc(i.id) + '"') : '') + (lite ? '' : UI.ibtn('trash', 'Delete', 'data-del="' + esc(i.id) + '"', 'danger')) + '</div></td></tr>').join('') + '</tbody></table><div class="empty hidden" id="sNone">No invoice matches the search.</div>' : '<div class="empty">No invoices saved yet. Tap "+ New Invoice" to make the first one, or "Upload PO" to make invoices from purchase orders.</div>') + '</div>');
    App.wireBack(root);
    if ($('#sSearch')) {
      // Every word typed has to appear somewhere in the invoice
      const filter = () => {
        const words = $('#sSearch').value.toLowerCase().split(/\s+/).filter(Boolean); let shown = 0;
        $$('tbody tr', root).forEach(tr => { const hit = words.every(w => tr.dataset.s.includes(w)); tr.classList.toggle('hidden', !hit); if (hit) shown++; });
        $('#sNone').classList.toggle('hidden', shown > 0); $('#sCount').textContent = words.length ? shown + ' of ' + invs.length + ' invoices' : invs.length + ' invoices';
      };
      $('#sSearch').addEventListener('input', filter); filter();
    }
    const tap = (id, fn) => { const b = $('#' + id); if (b) b.onclick = fn; };
    $('#sNew').onclick = () => App.go('invoice'); tap('sCN', () => App.go('notes', { kind: 'CN' })); tap('sRep', () => App.go('salesReport'));
    tap('sPO', () => PurchaseOrders.dialog()); tap('sDC', () => App.go('challans'));
    tap('sRct', () => App.go('money', { kind: 'receipt' })); tap('sOut', () => App.go('aging'));
    $$('[data-open]', root).forEach(b => b.onclick = () => App.go('invoice', { id: b.dataset.open }));
    $$('[data-print]', root).forEach(b => b.onclick = () => App.go('invoice', { id: b.dataset.print, print: true }));
    $$('[data-mail]', root).forEach(b => b.onclick = () => { const i = Store.find('invoices', b.dataset.mail); Mail.dialog(Mail.invoice(i, Store.company()), { title: 'Email invoice ' + i.no }); });
    $$('[data-dc]', root).forEach(b => b.onclick = () => App.go('invoice', { id: b.dataset.dc, print: 'challan' }));
    $$('[data-dup]', root).forEach(b => b.onclick = () => App.go('invoice', { duplicate: b.dataset.dup }));
    $$('[data-rct]', root).forEach(b => b.onclick = () => Invoice.receipt(Store.find('invoices', b.dataset.rct), () => App.go('sales')));
    $$('[data-cn]', root).forEach(b => b.onclick = () => Notes.forInvoice(Store.find('invoices', b.dataset.cn), () => App.go('sales')));
    $$('[data-del]', root).forEach(b => b.onclick = () => deleteInvoice(Store.find('invoices', b.dataset.del), () => App.go('sales')));
  };

  // ------------------------------------------------------------ delivery challans
  // Goods sent out before (or without) an invoice: numbered DC-0001 onwards, printed as a challan, and turned
  // into a sales invoice with one tap. The invoice carries the challan number under Delivery Note.
  App.routes.challans = function () {
    const list = challans();
    const qty = (d) => U.fmtQty(d.items.reduce((s, i) => s + num(i.qty), 0));
    const hay = (d) => [d.no, d.date, d.buyer.name, d.buyer.phone, d.buyer.gstin, d.invoiceNo].concat(d.items.map(x => x.desc)).join(' ').toLowerCase();
    const root = App.view(App.header('Delivery Challans', '<div class="btnrow" style="margin:0"><button class="btn sm green" id="dNew">+ New Challan</button><button class="btn sm outline" id="dSales">Sales</button></div>') +
      (list.length ? '<div class="btnrow"><input id="dSearch" class="search" placeholder="Search by challan no, party, item, invoice no..." autocomplete="off"><span class="hint" id="dCount"></span></div>' : '') +
      '<div class="tablewrap">' + (list.length ? '<table class="list cards"><thead><tr><th>Challan</th><th>Date</th><th>Party</th><th>Phone</th><th class="num">Qty</th><th class="num">Items</th><th>Status</th><th></th></tr></thead><tbody>' +
        list.map(d => '<tr data-s="' + esc(hay(d)) + '"><td data-l="Challan"><b>' + U.noLink(d.no) + '</b></td><td data-l="Date">' + esc(d.date) + '</td><td data-l="Party">' + esc(U.titleCase((d.buyer.name || '').split('\n')[0])) + '</td><td data-l="Phone">' + esc(d.buyer.phone || '-') + '</td><td class="num" data-l="Qty">' + qty(d) + '</td><td class="num" data-l="Items">' + d.items.length + '</td>' +
          '<td data-l="Status">' + (d.invoiceNo ? '<span class="pill ok">Invoice ' + U.noLink(d.invoiceNo) + '</span>' : '<span class="pill warn">Open</span>') + '</td>' +
          '<td class="actions"><button class="btn sm" data-print="' + esc(d.id) + '">Print</button>' + (d.invoiceNo ? '<button class="btn sm outline" data-inv="' + esc(d.invoiceNo) + '">View Invoice</button>' : '<button class="btn sm green" data-conv="' + esc(d.id) + '">Make Invoice</button>') + '<button class="btn sm red" data-del="' + esc(d.id) + '">Delete</button></td></tr>').join('') +
        '</tbody></table><div class="empty hidden" id="dNone">No challan matches the search.</div>' : '<div class="empty">No delivery challans yet. Tap "+ New Challan" to send goods out before the invoice, or print a challan for any saved invoice from Sales.</div>') + '</div>');
    App.wireBack(root);
    if ($('#dSearch')) {
      const filter = () => {
        const words = $('#dSearch').value.toLowerCase().split(/\s+/).filter(Boolean); let shown = 0;
        $$('tbody tr', root).forEach(tr => { const hit = words.every(w => tr.dataset.s.includes(w)); tr.classList.toggle('hidden', !hit); if (hit) shown++; });
        $('#dNone').classList.toggle('hidden', shown > 0); $('#dCount').textContent = words.length ? shown + ' of ' + list.length + ' challans' : list.length + ' challans';
      };
      $('#dSearch').addEventListener('input', filter); filter();
    }
    $('#dNew').onclick = () => App.go('invoice', { kind: 'challan' }); $('#dSales').onclick = () => App.go('sales');
    $$('[data-open]', root).forEach(b => b.onclick = () => App.go('invoice', { challan: b.dataset.open }));
    $$('[data-print]', root).forEach(b => b.onclick = () => App.go('invoice', { challan: b.dataset.print, print: 'challan' }));
    $$('[data-conv]', root).forEach(b => b.onclick = () => App.go('invoice', { fromChallan: b.dataset.conv }));
    $$('[data-inv]', root).forEach(b => b.onclick = () => { const inv = invoices().find(i => i.no === b.dataset.inv); if (inv) App.go('invoice', { id: inv.id }); else UI.toast('Invoice ' + b.dataset.inv + ' is not on this device'); });
    $$('[data-del]', root).forEach(b => b.onclick = () => deleteChallan(Store.find('challans', b.dataset.del), () => App.go('challans')));
  };

  // ------------------------------------------------------------ purchase orders -> sales invoices
  // A CSV / Excel file in the BlitzBook template, one row per line of a purchase order, with the PO number on
  // every row (a blank PO number continues the row above). Each PO becomes one invoice: a PO number already on an
  // invoice updates that invoice, the rest are inserted. Customers and items are upserted into the masters.
  const PO_TEMPLATE = 'PO Number,PO Date,Customer,GSTIN,Phone,Email,Address,State,Item,HSN,Qty,UQC,Rate,GST%\n' +
    'PO-1001,02/10/2026,Ramesh Traders,37ABCDE1234F1ZZ,9876543210,ramesh@gmail.com,100 Feet Road Vijayawada,Andhra Pradesh,Steel Pipe 2 inch,7306,10,NOS,450,18\n' +
    'PO-1001,,,,,,,,Welding Rods,8311,5,BOX,320,18\n' +
    'PO-1002,02/10/2026,Suresh Enterprises,36XYZAB5678G2ZY,9123456789,suresh@gmail.com,MG Road Hyderabad,Telangana,Office Chair,9401,4,NOS,3200,18\n';
  // dd/mm/yyyy from what a sheet may hold (U.sheetDate: an Excel serial, an ISO date, or d/m/y with any separator)
  const poDate = (v) => U.sheetDate(v);
  // The purchase orders in the uploaded rows: [{no, date, customer, gstin, phone, email, address, state, items: [{desc, hsn, qty, uqc, rate, gst}]}]
  function parsePurchaseOrders(rows) {
    const head = rows.length ? rows[0].map(c => String(c == null ? '' : c).trim().toLowerCase().replace(/[^a-z]/g, '')) : [];
    const at = {};
    ['customer', 'gstin', 'phone', 'email', 'address', 'state', 'item', 'hsn', 'qty', 'uqc', 'rate'].forEach(n => { at[n] = head.findIndex(h => h.startsWith(n)); });
    at.ponumber = head.findIndex(h => h.startsWith('ponum') || h.startsWith('pono') || h === 'po');
    at.podate = head.findIndex(h => h.startsWith('podat'));
    at.gst = head.findIndex(h => h.startsWith('gst') && !h.startsWith('gstin'));
    if (at.ponumber < 0 || at.item < 0 || at.qty < 0) throw new Error('The first row must carry the template headings: PO Number, PO Date, Customer, GSTIN, Phone, Email, Address, State, Item, HSN, Qty, UQC, Rate, GST%. Download the template from Upload PO.');
    const pos = [], byNo = new Map(); let cur = null;
    rows.slice(1).forEach(r => {
      const g = (n) => at[n] >= 0 && r[at[n]] != null ? String(r[at[n]]).trim() : '';
      const no = g('ponumber');
      if (no) { cur = byNo.get(no.toLowerCase()); if (!cur) { cur = { no, date: '', customer: '', gstin: '', phone: '', email: '', address: '', state: '', items: [] }; byNo.set(no.toLowerCase(), cur); pos.push(cur); } }
      if (!cur) return;
      [['date', 'podate'], ['customer', 'customer'], ['gstin', 'gstin'], ['phone', 'phone'], ['email', 'email'], ['address', 'address'], ['state', 'state']].forEach(([k, col]) => { const v = g(col); if (v && !cur[k]) cur[k] = v; });
      const item = g('item'); if (!item) return;
      cur.items.push({ desc: item, hsn: g('hsn'), qty: num(g('qty')), uqc: g('uqc').toUpperCase(), rate: g('rate'), gst: g('gst').replace('%', '').trim() });
    });
    return pos;
  }
  // What each purchase order will do: a new invoice, an update of the invoice that already carries the PO number
  // (upsert) or, with insert only, nothing for those; skipped rows carry the reason. The invoice is built here so
  // the preview can show its total.
  function planPurchaseOrders(pos, mode) {
    const contacts = Store.list('contacts'), existing = invoices();
    return pos.map(po => {
      const p = { po, action: 'new', reason: '', inv: null, contact: null };
      const skip = (reason) => Object.assign(p, { action: 'skip', reason });
      const gstin = po.gstin.toUpperCase();
      if (gstin && !U.isValidGstin(gstin)) return skip('Invalid GSTIN ' + gstin);
      const items = po.items.filter(it => it.desc && it.qty > 0);
      if (!items.length) return skip('No item with a quantity');
      const ct = (gstin && contacts.find(c => String(c.gstin || '').toUpperCase() === gstin)) || (po.customer && contacts.find(c => c.name.toLowerCase() === po.customer.toLowerCase())) || null;
      const name = po.customer || (ct && ct.name) || '';
      if (!name) return skip('No customer name');
      const address = po.address || (ct && ct.address) || '', phone = po.phone || (ct && ct.phone) || '', email = (po.email || (ct && ct.email) || '').toLowerCase();
      const state = U.matchState(po.state, gstin) || (ct && U.matchState(ct.state, ct.gstin)) || U.stateByCode(sellerStateCode()) || U.STATES[0];
      const buyer = { name: name + (address ? '\n' + address : ''), phone: U.isValidPhone(phone) ? phone : '', email: U.isValidEmail(email) ? email : '', gstin: gstin || (ct && ct.gstin) || '', state };
      const ex = existing.find(i => String((i.other || {}).orderNo || '').trim().toLowerCase() === po.no.toLowerCase());
      const inv = ex ? JSON.parse(JSON.stringify(ex)) : newInvoice();
      if (!ex) { inv.payment = 'Credit'; inv.dueDate = dueDateFor(inv); }
      inv.buyer = buyer; inv.sameShip = true; inv.consignee = JSON.parse(JSON.stringify(buyer));
      inv.other.orderNo = po.no; inv.other.orderDate = poDate(po.date) || inv.other.orderDate;
      inv.items = items.map((it, n) => {
        const m = findMaster(it.desc), gst = it.gst !== '' ? String(num(it.gst)) : (m && m.gst) || U.defaultRate();
        const rate = num(it.rate) > 0 ? num(it.rate) : m && num(m.rate) > 0 ? exclRate(m.rate, gst) : 0;
        return Object.assign(blankItem(n + 1), { desc: m ? m.name : it.desc, hsn: it.hsn || (m && m.hsn) || U.hsnFor(it.desc) || '', gst, qty: it.qty, uqc: U.UQC_CODES.includes(it.uqc) ? it.uqc : 'NOS', rate });
      });
      const noRate = inv.items.find(it => num(it.rate) <= 0);
      if (noRate) return skip('No rate for "' + noRate.desc + '" and no price in the item master');
      computeTotals(inv);
      p.inv = inv; p.contact = { name, address, phone: buyer.phone, email: buyer.email, gstin: buyer.gstin, state };
      if (ex) { p.action = 'update'; if (mode === 'insert') skip('Already on invoice ' + ex.no + ' (insert only)'); }
      return p;
    });
  }
  function applyPurchaseOrders(plan) {
    let created = 0, updated = 0, skipped = 0;
    const contacts = Store.list('contacts'); let touched = false;
    plan.forEach(p => {
      if (p.action === 'new' && !Sub.isTimeActive() && !Sub.canAddInvoice()) { p.action = 'skip'; p.reason = 'Invoice pack used up'; }
      if (p.action === 'skip') { skipped++; return; }
      const inv = p.inv;
      if (p.action === 'new') { inv.no = nextInvoiceNo(); inv.id = null; Store.add('invoices', inv); Sub.useInvoice(); created++; }
      else { Store.update('invoices', inv); updated++; }
      // The customer: a known one takes the PO's details, a new one is added
      const c = p.contact;
      const ct = (c.gstin && contacts.find(x => String(x.gstin || '').toUpperCase() === c.gstin)) || contacts.find(x => x.name.toLowerCase() === c.name.toLowerCase());
      if (ct) Object.assign(ct, { address: c.address || ct.address, phone: c.phone || ct.phone, email: c.email || ct.email, gstin: c.gstin || ct.gstin, state: c.state, updatedAt: Date.now() });
      else contacts.push({ id: U.uid(), createdAt: Date.now(), type: 'Customer', name: c.name, address: c.address.toUpperCase(), phone: c.phone, email: c.email, gstin: c.gstin, state: c.state, tds: false, tdsSection: '', tdsRate: 0 });
      touched = true;
      inv.items.forEach(it => { const name = String(it.desc).trim(); if (findMaster(name)) upsertMaster(name, { hsn: String(it.hsn).trim(), gst: String(it.gst), hidden: false }); else upsertMaster(name, { hsn: String(it.hsn).trim(), gst: String(it.gst), rate: inclPrice(it.rate, it.gst) }); });
    });
    if (touched) Store.saveList('contacts', contacts);
    return { created, updated, skipped };
  }
  const PurchaseOrders = {
    template() { UI.download('BlitzBook_PurchaseOrders_Template.csv', PO_TEMPLATE, 'text/csv'); UI.toast('Template downloaded'); },
    dialog() {
      UI.modal({ title: 'Upload Purchase Orders', body: '<p>Upload a CSV or Excel file of customer purchase orders in the BlitzBook template and every purchase order becomes a sales invoice.</p>' +
        '<ul class="hint"><li>One row per item, with the <b>PO Number</b> on each row (a blank PO Number continues the row above).</li><li><b>Rate</b> is the unit price before GST; left blank, the item master price is used.</li><li>With <b>Upsert</b> a PO number already on an invoice <b>updates</b> that invoice and the others are <b>inserted</b> as new Credit invoices; with <b>Insert only</b> those POs are skipped. The choice is made on the preview.</li><li>New customers and items join the masters; known ones are updated.</li></ul>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Download template', cls: 'outline', onClick: () => { PurchaseOrders.template(); return false; } }, { label: 'Choose file', cls: 'green', onClick: () => PurchaseOrders.upload() }] });
    },
    upload() {
      UI.pickSheet((rows) => {
        let pos; try { pos = parsePurchaseOrders(rows); } catch (e) { UI.alert('Upload Purchase Orders', e.message); return; }
        if (!pos.length) { UI.alert('Upload Purchase Orders', 'No purchase orders found: every row needs a PO Number, an Item and a Qty.'); return; }
        let plan = planPurchaseOrders(pos, Store.get('upload_mode', 'upsert'));
        const label = (p) => p.action === 'new' ? '<span class="pill ok">New invoice</span>' : p.action === 'update' ? '<span class="pill warn">Update ' + esc(p.inv.no) + '</span>' : '<span class="pill bad">Skip</span><div class="small muted">' + esc(p.reason) + '</div>';
        const todo = () => plan.filter(p => p.action !== 'skip').length;
        const table = () => '<table class="list"><thead><tr><th>PO</th><th>Customer</th><th class="num">Items</th><th class="num">Total</th><th>Action</th></tr></thead><tbody>' +
          plan.map(p => '<tr><td>' + esc(p.po.no) + (p.po.date ? '<div class="small muted">' + esc(poDate(p.po.date)) + '</div>' : '') + '</td><td>' + esc(p.contact ? p.contact.name : p.po.customer || '-') + '</td><td class="num">' + p.po.items.length + '</td><td class="num">' + (p.inv ? money(p.inv.totals.rounded) : '-') + '</td><td>' + label(p) + '</td></tr>').join('') + '</tbody></table>';
        const goLabel = () => { const n = todo(); return n ? (n === 1 ? 'Create / update 1 invoice' : 'Create / update ' + n + ' invoices') : 'Nothing to do'; };
        const bg = UI.modal({ title: 'Upload Purchase Orders', wide: true, focus: false, body: '<p>' + plan.length + ' purchase order' + (plan.length === 1 ? '' : 's') + ' in the file.</p>' + UI.modeField('Purchase orders') + '<div class="tablewrap" id="poPlan">' + table() + '</div>',
          buttons: [{ label: 'Cancel', cls: 'outline' }, { label: goLabel(), cls: 'green', onClick: () => {
            if (!todo()) return false;
            const r = applyPurchaseOrders(plan);
            UI.importResult('Purchase orders uploaded', { inserted: r.created, updated: r.updated, skipped: r.skipped, note: r.created + ' new invoice' + (r.created === 1 ? '' : 's') + ' inserted, ' + r.updated + ' existing invoice' + (r.updated === 1 ? '' : 's') + ' updated.', lines: plan.filter(p => p.action === 'skip').map(p => p.po.no + ': ' + p.reason) }, () => App.go('sales'));
          } }] });
        // Switching between upsert and insert only redraws the plan
        $$('input[name=impMode]', bg).forEach(r => r.addEventListener('change', () => { plan = planPurchaseOrders(pos, UI.modeOf(bg)); $('#poPlan', bg).innerHTML = table(); $$('.mf .btn', bg)[1].textContent = goLabel(); }));
      });
    }
  };
  global.PurchaseOrders = PurchaseOrders;

  // ------------------------------------------------------------ credit / debit notes
  function noteTotals(n) {
    // A note that names the items returned (quantity x the rate of the invoice or purchase) is worked out line by line,
    // each line at its own GST rate; the note's rate is then that rate, or the average when the lines differ
    const its = Array.isArray(n.items) ? n.items.filter(it => num(it.qty) > 0) : [], gstOn = chargesGst();
    let rate = gstOn ? num(n.rate) : 0, taxable = num(n.taxable), gst = taxable * rate / 100;
    if (its.length) {
      taxable = 0; gst = 0;
      its.forEach(it => { it.taxable = U.round2(num(it.qty) * num(it.rate)); taxable += it.taxable; gst += gstOn ? it.taxable * num(it.gst) / 100 : 0; });
      taxable = U.round2(taxable); n.taxable = taxable;
      const rates = Array.from(new Set(its.map(it => String(num(it.gst)))));
      n.rate = !gstOn ? '0' : rates.length === 1 ? rates[0] : String(taxable ? Math.round(gst / taxable * 10000) / 100 : 0);
    }
    const inter = isInter(n.partyGstin);
    n.gst = U.round2(gst); n.cgst = inter ? 0 : U.round2(gst / 2); n.sgst = inter ? 0 : U.round2(gst / 2); n.igst = inter ? U.round2(gst) : 0; n.total = U.round2(taxable + gst);
    return n;
  }
  const Notes = {
    open(p) {
      const kind = p.kind || 'CN', isCN = kind === 'CN', label = isCN ? 'Credit Notes' : 'Debit Notes';
      const notes = Store.list('notes').filter(n => n.kind === kind).sort((a, b) => String(b.no).localeCompare(String(a.no), undefined, { numeric: true }));
      const root = App.view(App.header(label, '<button class="btn sm green" id="nNew">+ New ' + (isCN ? 'Credit' : 'Debit') + ' Note</button>') +
        
        '<div class="tablewrap">' + (notes.length ? '<table class="list cards"><thead><tr><th>Note</th><th>Date</th><th>Party</th><th>Reason</th><th>Against</th><th class="num">Taxable</th><th class="num">GST</th><th class="num">Total</th><th>Settlement</th><th></th></tr></thead><tbody>' +
          notes.map(n => '<tr><td data-l="Note"><b>' + U.noLink(n.no) + '</b></td><td data-l="Date">' + esc(n.date) + '</td><td data-l="Party">' + esc(n.party || '-') + '</td><td data-l="Reason">' + esc(n.reason || '-') + '</td><td data-l="Against">' + (U.noLink(n.ref) || '-') + '</td><td class="num" data-l="Taxable">' + money(n.taxable) + '</td><td class="num" data-l="GST">' + money(n.gst) + '</td><td class="num" data-l="Total">' + money(n.total) + '</td><td data-l="Settlement">' + esc(n.settle) + '</td>' +
            '<td class="actions"><button class="btn sm" data-p="' + esc(n.id) + '">Print</button>' + (Sub.isLite() ? '' : '<button class="btn sm red" data-d="' + esc(n.id) + '">Delete</button>') + '</td></tr>').join('') + '</tbody></table>' : '<div class="empty">No ' + label.toLowerCase() + ' yet.</div>') + '</div>');
      App.wireBack(root);
      $('#nNew').onclick = () => Notes.edit(kind, null);
      $$('[data-p]', root).forEach(b => b.onclick = () => Print.show(Print.note(Store.find('notes', b.dataset.p), Store.company())));
      $$('[data-e]', root).forEach(b => b.onclick = () => Notes.edit(kind, Store.find('notes', b.dataset.e)));
      $$('[data-d]', root).forEach(b => b.onclick = () => { const n = Store.find('notes', b.dataset.d); if (U.lockStop(n.date)) return; UI.confirm('Delete ' + (isCN ? 'Credit Note' : 'Debit Note'), 'Delete ' + n.no + '?', () => { Store.delete('notes', n.id); Notes.open({ kind }); }, 'Delete'); });
    },
    /* A credit note for one invoice, from the invoice itself or its line on the Sales list: the invoice, the customer,
       the GSTIN and the GST rate are filled in, and what can still be credited is shown. */
    forInvoice(inv, onDone) {
      if (!inv || !inv.id || inv.kind === 'challan') return;
      const cap = noteCap('CN', inv.no);
      if (cap <= 0.005) { UI.alert('Credit Note', 'Invoice ' + inv.no + ' is already credited in full by ' + creditNotesFor(inv.no).join(', ') + '.'); return; }
      Notes.edit('CN', null, { invoice: inv, onDone });
    },
    edit(kind, n, opts) {
      const isCN = kind === 'CN', from = (opts && opts.invoice) || null, onDone = (opts && opts.onDone) || null;
      if (!n) { let max = 0; Store.all('notes').forEach(x => { const m = new RegExp('^' + kind + '-(\\d+)$').exec(x.no || ''); if (m) max = Math.max(max, +m[1]); }); n = { kind, no: kind + '-' + String(max + 1).padStart(4, '0'), date: U.today(), party: '', partyGstin: '', ref: '', reason: '', taxable: '', rate: '0', settle: 'Credit' }; if (from) Object.assign(n, { ref: from.no, party: Books.partyName(from.buyer && from.buyer.name), partyGstin: (from.buyer && from.buyer.gstin) || '', rate: invoiceRate(from), settle: from.payment === 'Credit' ? 'Credit' : n.settle }); }
      const why = splitReason(kind, n.reason), reasons = NOTE_REASONS[kind], dateWas = n.id ? n.date : '';
      // What can still be credited on the invoice a credit note is against
      const openOn = (ref) => { const c = noteCap(kind, ref, n.id), inv = isCN ? invoices().find(i => i.no === String(ref || '').trim()) : null; return c < 0 ? '' : (inv ? 'Invoice ' + inv.no + ' of ' + inv.date + ', taxable value ' + money(inv.totals.taxable) + '. ' : '') + 'Still open for a ' + (isCN ? 'credit' : 'debit') + ' note: ' + money(c) + ' (before GST)'; };
      // Reference document numbers come from the sales or purchase register
      const parties = contactsOf(isCN ? null : 'Supplier'), low = (v) => String(v || '').trim().toLowerCase();
      /* The documents a note can be against, each with its party. Once the customer (or supplier) is named, only the
         invoices (purchases) of that party are offered, none for a name that nothing was sold to (bought from);
         with no party named yet, all of them are, and the one chosen names its party. */
      const refDocs = isCN ? invoices().map(i => ({ no: i.no, party: low(Books.partyName(i.buyer && i.buyer.name)), name: Books.partyName(i.buyer && i.buyer.name), gstin: low(i.buyer && i.buyer.gstin) })) : Store.list('purchases').filter(x => x.kind !== 'QTN' && x.kind !== 'STK').map(x => ({ no: x.no, party: low(Books.partyName(x.supplier)), name: Books.partyName(x.supplier), gstin: low(x.supplierGstin) }));
      /* A note is made only against a document of the party it names: an invoice billed to somebody else (a purchase
         from somebody else) is refused when the note is saved, whatever was typed or picked. The party is told by
         its name (capitals apart), as everywhere in the books. */
      const sameParty = (doc, party) => !!doc && doc.party === low(Books.partyName(party));
      const refsOf = (party) => { const k = low(party); return refDocs.filter(d => !k || d.party === k).map(d => d.no); };
      const refs = refsOf(n.party);
      const bg = UI.modal({ title: (n.id ? 'Edit ' : 'New ') + (isCN ? 'Credit Note' : 'Debit Note') + (from ? ' for invoice ' + from.no : ''), body: '<div class="grid2">' +
        UI.field('Note No', UI.input('nNo', n.no)) + UI.field('Date', UI.dateInput('nDate', n.date), { req: true }) +
        UI.field(isCN ? 'Customer' : 'Supplier', UI.input('nParty', n.party, { list: 'nPartyDl' }) + UI.datalist('nPartyDl', parties.map(x => x.name)), { req: true, span: true }) +
        UI.field(isCN ? 'Against Invoice' : 'Against Purchase', UI.input('nRef', n.ref, { list: 'nRefDl', placeholder: isCN ? 'Invoice No' : 'Purchase No' }) + UI.datalist('nRefDl', refs), { req: true, hint: isCN ? 'A credit note cannot exceed the invoice value' : 'A debit note cannot exceed the purchase value' }) +
        UI.field('Party GSTIN', UI.input('nGstin', n.partyGstin, { attrs: ' maxlength="15" style="text-transform:uppercase"' })) +
        '<div class="field span"><div class="hint" id="nOpen"></div><div class="hint red" id="nRefNone"></div></div>' +
        '<div class="field span hidden" id="nItemsBox"></div>' +
        UI.field('Reason', UI.select('nWhy', reasons, why.cat, { blank: '— choose the reason —' }), { req: true }) + UI.field('Remarks', UI.input('nReason', why.remarks, { placeholder: isCN ? 'e.g. rate agreed at 450, 2 pcs short' : 'e.g. 3 bags short, damaged in transit' }), { hint: 'Printed with the reason on the note' }) +
        UI.field('Taxable Value', UI.input('nTax', n.taxable, { type: 'number', placeholder: '0.00', attrs: ' step="any" min="0"' }), { req: true }) + (chargesGst() ? UI.field('GST Rate %', UI.select('nRate', U.GST_RATES, n.rate)) : '') +
        UI.field('Settlement', UI.select('nSettle', ['Credit', 'Cash', 'Online', 'Cheque'], n.settle), { span: true, hint: isCN ? "Credit = adjust customer's account, else refunded" : "Credit = adjust supplier's account, else money received back" }) +
        '<div class="field span"><div id="nTotal" class="bold"></div></div></div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Save', cls: 'green', onClick: (bg) => {
          const v = (id) => UI.val(id, bg);
          if (dateWas && U.lockStop(dateWas)) return false;
          // The items returned (when quantities are typed): never more than was billed less what earlier notes took back
          const picked = lines.filter(l => num(l.qty) > 0), over = picked.find(l => num(l.qty) > l.max + 1e-9);
          if (over) { UI.toast('Only ' + U.fmtQty(over.max) + ' ' + (over.uqc || '') + ' of ' + over.desc + ' can still be returned', 5000); return false; }
          if (picked.length) { n.items = picked.map(l => ({ desc: l.desc, hsn: l.hsn, uqc: l.uqc, qty: num(l.qty), rate: l.rate, gst: l.gst })); n.restock = !!($('#nStock', bg) && $('#nStock', bg).checked); } else { delete n.items; delete n.restock; }
          Object.assign(n, { no: v('nNo').trim(), date: UI.dateVal('nDate', bg), party: (parties.find(x => x.name.toLowerCase() === v('nParty').trim().toLowerCase()) || { name: U.nameCase(v('nParty')) }).name, ref: v('nRef').trim(), partyGstin: v('nGstin').trim().toUpperCase(), reason: joinReason(v('nWhy'), v('nReason')), taxable: num(v('nTax')), rate: chargesGst() ? (n.items ? n.rate : v('nRate')) : '0', settle: v('nSettle') });
          if (n.items) noteTotals(n);
          if (!n.date) { UI.toast('Date is required'); return false; } if (U.booksDateError(n.date)) { UI.toast(U.booksDateError(n.date), 6000); return false; } if (!n.party) { UI.mark('nParty', true, bg); UI.toast('Party is required'); return false; }
          if (!v('nWhy')) { UI.mark('nWhy', true, bg); UI.toast('Choose the reason for the ' + (isCN ? 'credit' : 'debit') + ' note'); return false; } if (v('nWhy') === 'Other' && !v('nReason').trim()) { UI.mark('nReason', true, bg); UI.toast('Say in the remarks what the note is for'); return false; }
          if (n.taxable <= 0) { UI.mark('nTax', true, bg); UI.toast('Enter the taxable value'); return false; } if (!U.isValidGstin(n.partyGstin)) { UI.mark('nGstin', true, bg); UI.toast('Enter a valid party GSTIN (15 characters, e.g. 37ABCDE1234F1ZZ)'); return false; }
          const cap = noteCap(kind, n.ref, n.id);
          if (cap < 0) { UI.mark('nRef', true, bg); UI.toast(isCN ? 'Choose the invoice this credit note is against' : 'Choose the purchase this debit note is against'); return false; }
          const against = refDocs.find(d => d.no === n.ref);
          if (!sameParty(against, n.party)) { UI.mark('nRef', true, bg); UI.mark('nParty', true, bg); UI.alert(isCN ? 'Credit Note' : 'Debit Note', (isCN ? 'Invoice ' : 'Purchase ') + n.ref + (isCN ? ' was billed to ' : ' is from ') + ((against && against.name) || 'another party') + ', not ' + n.party + '.\n\nA ' + (isCN ? 'credit' : 'debit') + ' note is made only against ' + (isCN ? 'an invoice of that customer' : 'a purchase from that supplier') + '. Choose ' + (isCN ? 'the customer of the invoice, or one of the invoices of ' : 'the supplier of the purchase, or one of the purchases from ') + n.party + '.'); return false; }
          if (n.taxable > cap + 0.005) { UI.mark('nTax', true, bg); UI.toast('Cannot exceed the remaining value of ' + n.ref + ': ' + money(cap), 4000); return false; }
          if (!n.id && !packAllows()) return false;
          noteTotals(n); if (n.id) Store.update('notes', n); else { Store.add('notes', n); Sub.useInvoice(); } UI.toast((isCN ? 'Credit Note ' : 'Debit Note ') + n.no + ' saved' + (n.ref ? ' against ' + n.ref : '')); if (onDone) onDone(n); else Notes.open({ kind });
        } }] });
      /* Part of the goods comes back (short, damaged, rejected): the lines of the invoice (or purchase) the note is
         against, each with the quantity returned. The value is then quantity x the rate billed, at the line's own GST
         rate, and the taxable value is no longer typed. A note for a price difference leaves the quantities blank. */
      let lines = [], drawn = null;
      const docLines = (ref) => {
        ref = String(ref || '').trim(); if (!ref) return [];
        const src = isCN ? invoices().find(i => i.no === ref) : Store.list('purchases').find(x => x.kind === 'PUR' && x.no === ref); if (!src) return [];
        const before = new Map(); Store.list('notes').forEach(x => { if (x.kind !== kind || x.id === n.id || String(x.ref || '').trim() !== ref) return; (x.items || []).forEach(it => before.set(String(it.desc).toLowerCase(), (before.get(String(it.desc).toLowerCase()) || 0) + num(it.qty))); });
        return (src.items || []).map(it => { const desc = String(isCN ? it.desc : it.name || '').trim(), q = num(it.qty), val = isCN ? num(it.taxable) : (num(it.amount) || num(it.qty) * num(it.rate)); if (!desc || q <= 0) return null;
          const was = before.get(desc.toLowerCase()) || 0, mine = (n.items || []).find(x => String(x.desc).toLowerCase() === desc.toLowerCase() && String(n.ref || '').trim() === ref);
          return { desc, hsn: it.hsn || '', uqc: it.uqc || 'NOS', billed: q, was, max: Math.max(0, q - was), rate: Math.round(val / q * 10000) / 10000, gst: String(it.gst == null ? '0' : it.gst), qty: mine ? mine.qty : '' }; }).filter(Boolean);
      };
      const byItems = () => lines.some(l => num(l.qty) > 0);
      const drawLines = () => {
        // The same document again (the field only lost the focus): the table and what is typed in it stay as they are
        const box = $('#nItemsBox', bg), ref = UI.val('nRef', bg).trim(); if (ref === drawn) return; drawn = ref; lines = docLines(ref);
        box.classList.toggle('hidden', !lines.length); if (!lines.length) { syncItems(); return; }
        box.innerHTML = '<label>' + (isCN ? 'Items returned by the customer' : 'Items returned to the supplier') + '</label><div class="tablewrap"><table class="list nitems"><thead><tr><th>Item</th><th class="num">Billed</th><th class="num">Returned before</th><th class="num">Qty returned now</th><th class="num">Rate</th><th class="num">Value</th></tr></thead><tbody>' +
          lines.map((l, i) => '<tr><td>' + esc(l.desc) + '</td><td class="num">' + U.fmtQty(l.billed) + ' ' + esc(l.uqc) + '</td><td class="num">' + (l.was ? U.fmtQty(l.was) : '-') + '</td><td class="num"><input type="number" class="nQty" data-i="' + i + '" min="0" max="' + l.max + '" step="any" value="' + esc(l.qty) + '" placeholder="0"' + (l.max <= 0 ? ' disabled' : '') + '></td><td class="num">' + money(l.rate) + '</td><td class="num" data-v="' + i + '">' + (num(l.qty) ? money(num(l.qty) * l.rate) : '-') + '</td></tr>').join('') + '</tbody></table></div>' +
          (!Features.stockOn() ? '' : UI.check('nStock', isCN ? 'The returned goods go back into stock (untick for damaged goods that are written off)' : 'The returned goods leave the stock', n.restock !== false)) +
          '<div class="hint">Type the quantity that came back, for a shortage, damage or rejection: the value follows. Leave the quantities blank for a note that only changes a price.</div>';
        $$('.nQty', box).forEach(el => el.addEventListener('input', () => { const l = lines[+el.dataset.i]; l.qty = el.value; el.classList.toggle('err', num(l.qty) > l.max + 1e-9); $('[data-v="' + el.dataset.i + '"]', box).textContent = num(l.qty) ? money(num(l.qty) * l.rate) : '-'; syncItems(); }));
        syncItems();
      };
      // With quantities typed the taxable value and the GST rate are the lines' own
      const syncItems = () => { const on = byItems(), tx = $('#nTax', bg), rt = $('#nRate', bg); tx.readOnly = on; if (rt) rt.disabled = on; if (on) { const t = noteTotals({ items: lines.map(l => Object.assign({}, l)), partyGstin: UI.val('nGstin', bg) }); tx.value = t.taxable; if (rt && Array.from(rt.options).some(o => o.value === String(t.rate))) rt.value = String(t.rate); } recalc(); };
      const recalc = () => { const t = noteTotals(byItems() ? { items: lines.map(l => Object.assign({}, l)), partyGstin: UI.val('nGstin', bg) } : { taxable: UI.val('nTax', bg), rate: chargesGst() ? UI.val('nRate', bg) : 0, partyGstin: UI.val('nGstin', bg) }); $('#nTotal', bg).textContent = 'GST ' + money(t.gst) + '   Total ' + money(t.total); };
      ['nTax', 'nRate', 'nGstin'].forEach(id => { const el = $('#' + id, bg); if (el) { el.addEventListener('input', recalc); el.addEventListener('change', recalc); } });
      // The invoice chosen fills in its customer, GSTIN and GST rate (while they are blank) and shows what is open on it
      const refChanged = (fill) => { const ref = UI.val('nRef', bg).trim(); $('#nOpen', bg).textContent = openOn(ref); if (!fill || !isCN) return; const inv = invoices().find(i => i.no === ref); if (!inv) return; if (!UI.val('nParty', bg).trim()) $('#nParty', bg).value = Books.partyName(inv.buyer && inv.buyer.name); if (!UI.val('nGstin', bg).trim() && inv.buyer && inv.buyer.gstin) $('#nGstin', bg).value = inv.buyer.gstin; if ($('#nRate', bg) && !num(UI.val('nTax', bg))) $('#nRate', bg).value = invoiceRate(inv); recalc(); };
      $('#nRef', bg).addEventListener('change', () => { refChanged(true); drawLines(); partyRefs(false); }); // (the lines are drawn as the number is typed, so that nothing moves under the pointer when the field loses the focus)
      $('#nRef', bg).addEventListener('input', () => { refChanged(false); drawLines(); });
      // The party named: the list under "Against" is that party's documents only, and a document of somebody else is taken out
      const partyRefs = (clear) => { const party = UI.val('nParty', bg), list = refsOf(party), k = low(party), ref = UI.val('nRef', bg).trim(), el = $('#nRefDl', bg);
        if (el) el.innerHTML = list.map(v => '<option value="' + esc(v) + '">').join('');
        const mine = refDocs.find(d => d.no === ref);
        if (clear && k && mine && mine.party !== k) { $('#nRef', bg).value = ''; refChanged(false); drawLines(); UI.toast(ref + ' is not ' + (isCN ? 'an invoice' : 'a purchase') + ' of ' + party.trim() + ': choose one of theirs', 5000); }
        const h = $('#nRefNone', bg); if (h) h.textContent = k && !list.length ? 'No ' + (isCN ? 'invoices' : 'purchases') + ' of ' + party.trim() + ' in the books: a ' + (isCN ? 'credit' : 'debit') + ' note is made only against ' + (isCN ? 'an invoice of the customer.' : 'a purchase from the supplier.') : ''; };
      $('#nParty', bg).addEventListener('input', () => partyRefs(false)); $('#nParty', bg).addEventListener('change', () => partyRefs(true));
      $('#nParty', bg).addEventListener('change', e => { const c = parties.find(x => x.name.toLowerCase() === e.target.value.trim().toLowerCase()); if (c && c.gstin) { $('#nGstin', bg).value = c.gstin; recalc(); } });
      recalc(); refChanged(false); drawLines(); partyRefs(false);
    }
  };
  App.routes.notes = (p) => Notes.open(p);
  // #open?no=<number>: the link every entry carries (https://blitzbook.co.in/open/#<number>) lands here when the
  // app is not at hand. An invoice or challan opens itself; anything else opens the list it is on.
  App.routes.open = function (p) {
    const no = String((p && p.no) || '').trim(), key = no.toLowerCase();
    const same = (x) => String(x || '').trim().toLowerCase() === key;
    if (!no) { App.go('dashboard'); return; }
    const inv = Store.list('invoices').find(i => same(i.no));
    if (inv) { App.go('invoice', { id: inv.id }); return; }
    const dc = Store.list('challans').find(d => same(d.no));
    if (dc) { App.go('invoice', { challan: dc.id }); return; }
    // The others live in a list: open the list, then the entry's editor over it
    const pur = Store.list('purchases').find(x => same(x.no));
    if (pur) { if (pur.kind === 'STK') { App.go('stock'); return; } App.go('purchases'); if (global.Ledger && Ledger.Purchases) Ledger.Purchases.edit(pur); return; }
    const note = Store.list('notes').find(n => same(n.no));
    if (note) { App.go('notes', { kind: note.kind }); Notes.edit(note.kind, note); return; }
    const j = Store.list('journal').find(x => same(x.no));
    if (j) {
      if (j.vtype === 'receipt' || j.vtype === 'payment') { App.go('money', { kind: j.vtype }); if (global.Money) Money.edit(j.vtype, j, () => App.go('money', { kind: j.vtype })); }
      else { App.go('journal'); if (global.Ledger && Ledger.Journal) Ledger.Journal.edit(j); }
      return;
    }
    const x = Store.list('expenses').find(e => same(e.no));
    if (x) { App.go('expenses'); if (global.Ledger && Ledger.Expenses) Ledger.Expenses.edit(x); return; }
    const ct = Store.list('contacts').find(c => same(c.no));
    if (ct) { const type = ct.type || 'Customer'; App.go('contacts', { type }); Ledger.Contacts.edit(ct, () => App.go('contacts', { type })); return; }
    const emp = Store.list('employees').find(e => same(e.code));
    if (emp && global.HR) { App.go('employees'); if (App.current && App.current.route === 'employees') HR.editEmployee(emp); return; }
    const mp = Store.list('manpower').find(m => same(m.code));
    if (mp && global.Manpower && Companies.mayOpen('manpower')) { App.go('manpower', { tab: 'members' }); if (App.current && App.current.route === 'manpower') Manpower.edit(mp, () => App.go('manpower', { tab: 'members' })); return; }
    const iv = Store.list('inventory').find(d => d.no && same(d.no));
    if (iv && global.Inv) { App.go('inventory', { tab: iv.kind === 'TRF' ? 'transfer' : iv.kind === 'CNT' ? 'count' : 'adjust' }); return; }
    const pr = Store.list('procure').find(d => same(d.no));
    if (pr && global.Procure) { App.go('procurement', { tab: pr.kind === 'REQ' ? 'req' : pr.kind === 'GRN' ? 'grn' : 'po' }); if (pr.kind !== 'GRN') Procure.edit(pr); return; }
    UI.toast('No entry numbered ' + no + ' in these books', 5000);
    App.go('dashboard');
  };

  /* What a deleted entry leaves behind. Other entries name it by its number (a requisition its purchase order, a
     challan / hotel stay / rent month / project bill or stage its invoice) or by its id (a project's cost, sub-contract
     bill or unit receipt the expense, purchase or voucher it was entered as). Wherever the entry is deleted from,
     Store.delete calls this and those let go of it, so that nothing points at a number that is no longer there and
     what was "ordered" or "invoiced" can be ordered or invoiced again. Deletions that come by sync bring the released
     records with them. */
  function released(col, doc) {
    const no = String((doc && doc.no) || '').trim(), id = doc && doc.id;
    // Every record of a list (the whole list, whatever part of it the login sees) that fn changes is saved
    const fix = (c, fn) => { if (global.Companies && !Companies.mayWrite(c)) return; Store.whole(() => { const list = Store.list(c); let n = 0; list.forEach(x => { if (x && fn(x)) { x.updatedAt = Date.now(); n++; } }); if (n) Store.saveList(c, list); }); };
    const is = (v) => !!no && String(v || '').trim() === no;
    if (col === 'invoices' && no) {
      fix('challans', dc => { if (!is(dc.invoiceNo)) return false; dc.invoiceNo = ''; return true; });
      fix('stays', s => { if (!is(s.invoiceNo)) return false; s.invoiceNo = ''; return true; });
      // The bill of a restaurant order is gone: the order is open again, to be billed again. A banquet booking the same.
      // (reopened counts it: a device that still holds the order as billed must not win it back when the two are merged, restaurant.js)
      fix('orders', o => { if (!is(o.invoiceNo)) return false; o.invoiceNo = ''; if (o.status === 'billed') { o.status = 'open'; o.reopened = (Number(o.reopened) || 0) + 1; } o.hAt = Date.now(); return true; });
      // ... and the second invoice of an order (the dishes that came after its bill, restaurant.js): those dishes are not on a bill again
      fix('orders', o => { const m = (o.moreInvoices || []).find(x => x && is(x.no)); if (!m) return false; o.moreInvoices = o.moreInvoices.filter(x => x !== m); o.billedIds = (o.billedIds || []).filter(i => !(m.ids || []).includes(i)); o.total = U.round2((Number(o.total) || 0) - (Number(m.total) || 0)); o.hAt = Date.now(); return true; });
      fix('banquets', b => { if (!is(b.invoiceNo)) return false; b.invoiceNo = ''; return true; });
      fix('tenancies', t => { let hit = false; Object.keys(t.months || {}).forEach(k => { const m = t.months[k]; if (m && is(m.invoiceNo)) { m.invoiceNo = ''; hit = true; } }); return hit; });
      fix('projects', p => { let hit = false;
        (p.bills || []).forEach(b => { if (is(b.invoiceNo)) { b.invoiceNo = ''; hit = true; } });
        (p.units || []).forEach(u => (u.stages || []).forEach(s => { if (is(s.invoiceNo)) { s.invoiceNo = ''; s.demandedOn = ''; hit = true; } }));
        return hit; });
    }
    const unlink = (list, idKey, noKey) => { let hit = false; (list || []).forEach(x => { if (x && x[idKey] === id) { delete x[idKey]; delete x[noKey]; hit = true; } }); return hit; };
    if (col === 'purchases' && id) fix('projects', p => unlink(p.subs, 'purchaseId', 'purchaseNo'));
    if (col === 'expenses' && id) fix('projects', p => unlink(p.costs, 'expenseId', 'expenseNo'));
    if (col === 'journal' && id) fix('projects', p => (p.units || []).map(u => unlink(u.receipts, 'voucherId', 'voucherNo')).some(Boolean));
    if (col === 'procure' && no) {
      // The order of a requisition is gone: the requisition is open again. A receipt is gone: its order is as far along as the receipts left
      if (doc.kind === 'PO') fix('procure', r => { if (r.kind !== 'REQ' || !is(r.poNo)) return false; r.poNo = ''; if (r.status === 'ordered') r.status = 'open'; return true; });
      if (doc.kind === 'GRN' && global.Procure) fix('procure', po => { if (po.kind !== 'PO' || String(po.no || '').trim() !== String(doc.poNo || '').trim() || (po.status !== 'partly' && po.status !== 'received')) return false; po.status = Procure.poStatus(Object.assign({}, po, { status: 'sent' })); return true; });
    }
  }
  Store.onDelete = released;

  global.Invoice = Invoice; global.Notes = Notes; global.Quick = Quick;
  global.Biz = { posIssues, tosInfo, billShip, chargesGst, gstRegistered, invGst, isComposition, sellerStateCode, sellerStateName, isInter, activity, vertical, isTransporter, contactsOf, computeTotals, noteTotals, invoices, noteCap, creditNotesFor, creditNotesOf, NOTE_REASONS, splitReason, joinReason, outstanding, invoiceBalance,
    findMaster, upsertMaster, hideMaster, categories, itemLabels, itemFromLabel, exclRate, isRestaurant, isStaffing, staffSync, staffPeriod };
})(window);
