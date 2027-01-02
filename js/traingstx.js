/* BlitzBook web portal - Training: the other returns of the GST portal. Practice only, like the rest of the group
   (training.js): nothing is filed anywhere and every number is a dummy one.

   GSTR-1A  the correction of a GSTR-1 that is filed, before the GSTR-3B of the same period: records added, and B2B
            invoices amended. What it changes in the tax goes into the liability of that GSTR-3B.
   IMS      the Invoice Management System: the recipient accepts, rejects or keeps pending what the suppliers
            reported, before GSTR-2B is drafted. A rejected document and one kept pending are left out of GSTR-2B
            (traingst2.js asks imsOut); one on which nothing is done is taken as accepted.
   GSTR-5   the return of a non-resident taxable person: imports, outward supplies, the tax and its payment.
   GSTR-6   the return of an Input Service Distributor: the credit received and its distribution in the same month.
   GSTR-7   the return of a person who deducts tax at source (section 51), and the certificates in Form GSTR-7A.
   GSTR-8   the statement of an e-commerce operator who collects tax at source (section 52).

   On the real portal each of these is filed under a registration of its own kind (a non-resident taxable person, an
   ISD, a tax deductor, a tax collector). Here any approved practice GSTIN may practise them, and every screen says
   who files the form.

   Kept with the returns: <GSTIN>.<period>.1A, .IMS, .5, .6, .7 and .8. */
(function (global) {
  'use strict';
  const { r2, uid, fmtD, RATES, sc, stateOf, load, save, fieldsHtml, fieldsRead, fieldsBad, otp, frame, go, card, kvs, table, newArn, digits, TAXK, TAXL, zero4, add4, recTotal, secOf, homeOf, regByGstin, approved, fpOf, fpLabel, fyOfFp, retKey, periodError, posName, ret1, ret3 } = Training.kit;
  const { esc, num } = U, money = U.money;
  const endOf = (fp) => new Date(+fp.slice(2), +fp.slice(0, 2), 1).getTime() - 1;
  const due = (fp, day) => fmtD(new Date(+fp.slice(2), +fp.slice(0, 2), day));
  const stOf = (gstin) => String(gstin || '').slice(0, 2);
  // The tax on a value at a rate: Integrated Tax between two States, else Central and State / UT Tax in halves
  const taxAt = (val, rate, inter) => { const t = r2(num(val) * num(rate) / 100), h = r2(t / 2); return inter ? { iamt: t, camt: 0, samt: 0 } : { iamt: 0, camt: h, samt: h }; };
  const sum4 = (o) => r2(TAXK.reduce((s, k) => s + num(o[k]), 0));
  const states = () => U.STATES.map(s => [sc(s), sc(s) + '-' + U.stateName(s)]);

  // ------------------------------------------------------------ the fields the tables share
  const fCtin = (t) => ({ k: 'ctin', t, pat: 'gstin', up: true, req: true });
  const fNum = (t) => ({ k: 'inum', t, req: true, up: true }), fDate = (t) => ({ k: 'idt', t, ty: 'date', req: true });
  const fPos = { k: 'pos', t: 'Place of Supply', ty: 'sel', o: [], req: true };
  const fVal = (t) => ({ k: 'txval', t: t || 'Taxable Value', ty: 'num', req: true }), fRate = { k: 'rt', t: 'Rate (%)', ty: 'sel', o: RATES.map(String), def: '18', req: true }, fCess = { k: 'csamt', t: 'Cess', ty: 'num' };
  const fNote = { k: 'ntty', t: 'Note Type', ty: 'sel', o: [['C', 'Credit Note'], ['D', 'Debit Note']], def: 'C', req: true };
  const fElig = { k: 'elig', t: 'Eligibility of the credit', ty: 'sel', o: [['E', 'Eligible'], ['I', 'Ineligible']], def: 'E', req: true };
  const withTax = (o, inter) => Object.assign(o, taxAt(o.txval, o.rt, inter), { csamt: r2(o.csamt) });
  const dated = (o, fp, k, what) => U.dateMs(o[k]) > endOf(fp) ? [k, what + ' is dated after ' + fpLabel(fp)] : null;
  const notOwn = (o, reg, what) => o.ctin === reg.gstin ? ['ctin', 'This is your own GSTIN: give the GSTIN of ' + what] : !stateOf(stOf(o.ctin)) ? ['ctin', 'The first two digits of a GSTIN are a State code: ' + stOf(o.ctin) + ' is none'] : null;
  const positive = (o, k, what) => num(o[k]) > 0 ? null : [k, what + ' must be more than zero'];
  const cTax = [['#Taxable Value', (x) => money(x.txval)], ['#Integrated Tax', (x) => money(x.iamt)], ['#Central Tax', (x) => money(x.camt)], ['#State / UT Tax', (x) => money(x.samt)], ['#Cess', (x) => money(x.csamt)]];

  /* The forms. A table: its records are a list under its id; fields are what Add Record asks, cols what the list
     shows, calc works the tax out, check refuses a record ([field, why]), sign is -1 for a record that takes away
     (a credit note), and side says where its tax goes in the summary: 'out' (tax due), 'in' (credit), '' (neither). */
  const FORMS = {
    '1A': {
      name: 'GSTR-1A', long: 'Amendment of outward supplies of goods or services for the current tax period', code: 'GA', dueText: () => 'Before GSTR-3B of the same period is filed',
      who: 'Any registered person who has filed GSTR-1 (or the IFF) of a period and finds a mistake or a document left out: it is filed once for the period, before its GSTR-3B (rule 59(1), from August 2024). A change of the GSTIN of the recipient is not made here but in the GSTR-1 of a later period.',
      pre(d, reg, fp) { return ret1(d, reg.gstin, fp).status !== 'Filed' ? 'GSTR-1A of ' + fpLabel(fp) + ' opens once the GSTR-1 of that period is filed: it corrects what that GSTR-1 reported.' : ret3(d, reg.gstin, fp).status === 'Filed' && !(d.gst.rets[retKey(reg.gstin, fp, '1A')] || {}).arn ? 'GSTR-3B of ' + fpLabel(fp) + ' is filed: GSTR-1A can no longer be filed for it. Amend the record in the GSTR-1 of a later period (table 9A).' : ''; },
      tables: [
        { id: 'b2b', t: '4A - B2B Invoices (added or amended)', side: 'out', note: 'Add an invoice that was left out of GSTR-1, or amend one that was reported: for an amendment give the number as it was reported, and the invoice as it should read. The difference is what changes in the tax.',
          fields: [{ k: 'act', t: 'Action', ty: 'sel', o: [['A', 'Add a new invoice'], ['M', 'Amend a reported invoice']], def: 'A', req: true }, { k: 'oinum', t: 'Invoice No. as reported in GSTR-1 (for an amendment)', up: true }, fCtin('GSTIN of the Recipient'), fNum('Invoice No.'), fDate('Invoice Date'), fPos, fVal(), fRate, fCess],
          calc(o, reg, d, fp) { withTax(o, o.pos !== homeOf(reg)); o.was = zero4(); if (o.act === 'M') { const old = FORMS['1A'].original(d, reg.gstin, fp, o); if (old) o.was = recTotal(secOf('b2b'), old); } ['txval'].concat(TAXK).forEach(k => { o['d_' + k] = r2(num(o[k]) - num(o.was[k])); }); },
          check(o, reg, fp, list, d) { return notOwn(o, reg, 'the recipient') || dated(o, fp, 'idt', 'The invoice') || positive(o, 'txval', 'The taxable value') || (o.act === 'M' && !o.oinum ? ['oinum', 'Give the invoice number as it was reported in GSTR-1'] : null) || (o.act === 'M' && !FORMS['1A'].original(d, reg.gstin, fp, o) ? ['oinum', 'GSTR-1 of ' + fpLabel(fp) + ' has no B2B invoice ' + o.oinum + ' to ' + o.ctin + ': an amendment needs the invoice as it was reported'] : null) || (o.act === 'A' && ((ret1(d, reg.gstin, fp).secs || {}).b2b || []).some(x => String(x.inum).toUpperCase() === o.inum && String(x.ctin).toUpperCase() === o.ctin) ? ['inum', 'Invoice ' + o.inum + ' to this recipient is already in GSTR-1: choose Amend'] : null) || (list.some(x => x.id !== o.id && x.inum === o.inum && x.ctin === o.ctin) ? ['inum', 'Invoice ' + o.inum + ' is already in this table'] : null); },
          cols: [['Action', (x) => x.act === 'M' ? 'Amend ' + x.oinum : 'Add'], ['Recipient', 'ctin'], ['Invoice No.', 'inum'], ['Date', 'idt'], ['POS', (x) => posName(x.pos)], ['#Taxable Value', (x) => money(x.txval)], ['#Change in Taxable Value', (x) => money(x.d_txval)], ['#Change in Tax', (x) => money(r2(TAXK.reduce((s, k) => s + num(x['d_' + k]), 0)))]],
          effect: (x) => ({ txval: x.d_txval, iamt: x.d_iamt, camt: x.d_camt, samt: x.d_samt, csamt: x.d_csamt }) },
        { id: 'b2cs', t: '7 - B2C (Others), added or reduced', side: 'out', note: 'Supplies to unregistered persons are reported place of supply and rate wise. Enter the amount by which the value reported in GSTR-1 goes up or comes down.',
          fields: [{ k: 'dir', t: 'Change', ty: 'sel', o: [['U', 'Increase'], ['D', 'Decrease']], def: 'U', req: true }, fPos, fRate, fVal('Taxable Value of the change'), fCess],
          calc(o, reg) { withTax(o, o.pos !== homeOf(reg)); }, check: (o) => positive(o, 'txval', 'The taxable value'), sign: (x) => x.dir === 'D' ? -1 : 1,
          cols: [['Change', (x) => x.dir === 'D' ? 'Decrease' : 'Increase'], ['POS', (x) => posName(x.pos)], ['#Rate (%)', 'rt']].concat(cTax) },
        { id: 'cdnr', t: '9B - Credit / Debit Notes (Registered), added', side: 'out', note: 'A credit or debit note to a registered recipient that was left out of GSTR-1.',
          fields: [fCtin('GSTIN of the Recipient'), fNum('Note No.'), fDate('Note Date'), fNote, fPos, fVal(), fRate, fCess],
          calc(o, reg) { withTax(o, o.pos !== homeOf(reg)); }, check: (o, reg, fp, list) => notOwn(o, reg, 'the recipient') || dated(o, fp, 'idt', 'The note') || positive(o, 'txval', 'The taxable value') || (list.some(x => x.id !== o.id && x.inum === o.inum && x.ctin === o.ctin) ? ['inum', 'Note ' + o.inum + ' is already in this table'] : null), sign: (x) => x.ntty === 'C' ? -1 : 1,
          cols: [['Recipient', 'ctin'], ['Note No.', 'inum'], ['Date', 'idt'], ['Type', (x) => x.ntty === 'C' ? 'Credit' : 'Debit'], ['POS', (x) => posName(x.pos)]].concat(cTax) }],
      original(d, g, fp, o) { return ((ret1(d, g, fp).secs || {}).b2b || []).find(x => String(x.inum).toUpperCase() === String(o.oinum).toUpperCase() && String(x.ctin).toUpperCase() === String(o.ctin).toUpperCase()) || null; },
      summary(reg, r, t) { return { title: 'Net change in the liability of the period', rows: [['Net change in outward supplies and tax', t.out]], note: 'This change is part of the liability of GSTR-3B of the same period: on the real portal table 3.1 and 3.2 of GSTR-3B are auto-populated from GSTR-1 together with GSTR-1A. It is drawn into table 3.1(a) and 3.2 of GSTR-3B of this period with GSTR-1: fill GSTR-3B from GSTR-1 after filing this.', pay: null }; } },

    '5': {
      name: 'GSTR-5', long: 'Return for a non-resident taxable person', code: 'GN', dueText: (fp) => due(fp, 13),
      who: 'A non-resident taxable person (section 24, registered in Form GST REG-09 with an advance deposit of tax): for every month or part of a month the registration is valid, by the 13th of the next month or within 7 days of the last day of the registration, whichever is earlier. No annual return is filed.',
      tables: [
        { id: 'imp', t: '3 - Inputs / capital goods received from overseas (import of goods)', side: 'in', note: 'The Integrated Tax paid at the customs on a bill of entry is the only credit a non-resident taxable person has (section 16, proviso to section 17(5)).',
          fields: [fNum('Bill of Entry No.'), fDate('Bill of Entry Date'), fVal('Taxable Value (assessable value and customs duty)'), fRate, fCess],
          calc(o) { withTax(o, true); }, check: (o, reg, fp, list) => dated(o, fp, 'idt', 'The bill of entry') || positive(o, 'txval', 'The taxable value') || (list.some(x => x.id !== o.id && x.inum === o.inum) ? ['inum', 'Bill of entry ' + o.inum + ' is already there'] : null),
          cols: [['Bill of Entry No.', 'inum'], ['Date', 'idt'], ['#Rate (%)', 'rt'], ['#Taxable Value', (x) => money(x.txval)], ['#Integrated Tax', (x) => money(x.iamt)], ['#Cess', (x) => money(x.csamt)]] },
        { id: 'b2b', t: '5 - Taxable outward supplies made to registered persons (including UIN holders)', side: 'out',
          fields: [fCtin('GSTIN / UIN of the Recipient'), fNum('Invoice No.'), fDate('Invoice Date'), fPos, fVal(), fRate, fCess],
          calc(o, reg) { withTax(o, o.pos !== homeOf(reg)); }, check: (o, reg, fp, list) => notOwn(o, reg, 'the recipient') || dated(o, fp, 'idt', 'The invoice') || positive(o, 'txval', 'The taxable value') || (list.some(x => x.id !== o.id && x.inum === o.inum) ? ['inum', 'Invoice ' + o.inum + ' is already there'] : null),
          cols: [['Recipient', 'ctin'], ['Invoice No.', 'inum'], ['Date', 'idt'], ['POS', (x) => posName(x.pos)], ['#Rate (%)', 'rt']].concat(cTax) },
        { id: 'b2cl', t: '6 - Taxable outward inter-State supplies to unregistered persons (B2C Large)', side: 'out', note: 'Invoice wise, for the inter-State invoices above the B2C Large limit of GSTR-1.',
          fields: [fNum('Invoice No.'), fDate('Invoice Date'), fPos, fVal(), fRate, fCess],
          calc(o) { withTax(o, true); }, check: (o, reg, fp, list) => (o.pos === homeOf(reg) ? ['pos', 'Table 6 is for inter-State supplies: the place of supply is another State. A supply in your own State goes in table 7'] : null) || dated(o, fp, 'idt', 'The invoice') || positive(o, 'txval', 'The taxable value') || (list.some(x => x.id !== o.id && x.inum === o.inum) ? ['inum', 'Invoice ' + o.inum + ' is already there'] : null),
          cols: [['Invoice No.', 'inum'], ['Date', 'idt'], ['POS', (x) => posName(x.pos)], ['#Rate (%)', 'rt']].concat(cTax) },
        { id: 'b2cs', t: '7 - Taxable supplies to unregistered persons, other than those of table 6', side: 'out', note: 'Consolidated: one line for a place of supply and a rate.',
          fields: [fPos, fRate, fVal(), fCess], calc(o, reg) { withTax(o, o.pos !== homeOf(reg)); },
          check: (o, reg, fp, list) => positive(o, 'txval', 'The taxable value') || (list.some(x => x.id !== o.id && x.pos === o.pos && String(x.rt) === String(o.rt)) ? ['rt', 'There is a line for this place of supply and rate already: edit it'] : null),
          cols: [['POS', (x) => posName(x.pos)], ['#Rate (%)', 'rt']].concat(cTax) },
        { id: 'cdn', t: '8 - Debit notes / credit notes issued to registered persons', side: 'out',
          fields: [fCtin('GSTIN of the Recipient'), fNum('Note No.'), fDate('Note Date'), fNote, fPos, fVal(), fRate, fCess],
          calc(o, reg) { withTax(o, o.pos !== homeOf(reg)); }, check: (o, reg, fp, list) => notOwn(o, reg, 'the recipient') || dated(o, fp, 'idt', 'The note') || positive(o, 'txval', 'The taxable value') || (list.some(x => x.id !== o.id && x.inum === o.inum) ? ['inum', 'Note ' + o.inum + ' is already there'] : null), sign: (x) => x.ntty === 'C' ? -1 : 1,
          cols: [['Recipient', 'ctin'], ['Note No.', 'inum'], ['Date', 'idt'], ['Type', (x) => x.ntty === 'C' ? 'Credit' : 'Debit'], ['POS', (x) => posName(x.pos)]].concat(cTax) }],
      summary(reg, r, t) {
        // The credit of Integrated Tax pays Integrated Tax first, then Central Tax, then State / UT Tax (section 49(5)); cess pays cess
        const out = t.out, by = { iamt: 0, camt: 0, samt: 0, csamt: Math.min(Math.max(0, out.csamt), t.in.csamt) }; let left = t.in.iamt;
        ['iamt', 'camt', 'samt'].forEach(k => { const u = Math.min(Math.max(0, out[k]), left); by[k] = r2(u); left = r2(left - u); });
        const pay = zero4(); TAXK.forEach(k => { pay[k] = r2(Math.max(0, out[k]) - by[k]); });
        return { title: 'Table 10 - Total tax liability, and Table 12 - its payment', rows: [['Tax on outward supplies (tables 5 to 8)', out], ['Input tax credit on imports (table 3)', t.in], ['Paid through the credit', Object.assign({ txval: 0 }, by)], ['Payable in cash', pay]], pay,
          note: 'The cash comes from the advance deposit made with the application and from challans (Form GST PMT-06). Credit left over is not carried anywhere: a non-resident taxable person claims the balance of the deposit as a refund after the last return.' };
      } },

    '6': {
      name: 'GSTR-6', long: 'Return for an Input Service Distributor', code: 'GI', dueText: (fp) => due(fp, 13),
      who: 'An Input Service Distributor (section 2(61), section 20): an office that receives the invoices of services used by other registrations of the same PAN, and passes the credit on to them by ISD invoices. Filed every month by the 13th of the next month, even when there is nothing to distribute. No tax is paid in it.',
      tables: [
        { id: 'rec', t: '3 - Input tax credit received for distribution', side: 'in', note: 'The invoices of the suppliers, as they come into GSTR-6A.',
          fields: [fCtin('GSTIN of the Supplier'), fNum('Invoice No.'), fDate('Invoice Date'), fVal(), fRate, fCess, fElig],
          calc(o, reg) { withTax(o, stOf(o.ctin) !== homeOf(reg)); }, check: (o, reg, fp, list) => notOwn(o, reg, 'the supplier') || dated(o, fp, 'idt', 'The invoice') || positive(o, 'txval', 'The taxable value') || (list.some(x => x.id !== o.id && x.inum === o.inum && x.ctin === o.ctin) ? ['inum', 'Invoice ' + o.inum + ' of this supplier is already there'] : null),
          cols: [['Supplier', 'ctin'], ['Invoice No.', 'inum'], ['Date', 'idt'], ['Credit', (x) => x.elig === 'I' ? 'Ineligible' : 'Eligible']].concat(cTax) },
        { id: 'cdn', t: '6B - Debit notes / credit notes received', side: 'in',
          fields: [fCtin('GSTIN of the Supplier'), fNum('Note No.'), fDate('Note Date'), fNote, fVal(), fRate, fCess, fElig],
          calc(o, reg) { withTax(o, stOf(o.ctin) !== homeOf(reg)); }, check: (o, reg, fp, list) => notOwn(o, reg, 'the supplier') || dated(o, fp, 'idt', 'The note') || positive(o, 'txval', 'The taxable value') || (list.some(x => x.id !== o.id && x.inum === o.inum && x.ctin === o.ctin) ? ['inum', 'Note ' + o.inum + ' of this supplier is already there'] : null), sign: (x) => x.ntty === 'C' ? -1 : 1,
          cols: [['Supplier', 'ctin'], ['Note No.', 'inum'], ['Date', 'idt'], ['Type', (x) => x.ntty === 'C' ? 'Credit' : 'Debit'], ['Credit', (x) => x.elig === 'I' ? 'Ineligible' : 'Eligible']].concat(cTax) },
        { id: 'dist', t: '5 - Distribution of input tax credit (ISD invoices)', side: '', note: 'One ISD invoice for a recipient and a kind of credit. To a recipient in another State the credit of Central and State / UT Tax is distributed as Integrated Tax; in the ISD\'s own State each tax is distributed as itself (rule 39(1)).',
          fields: [fCtin('GSTIN of the Recipient of the credit'), fNum('ISD Invoice No.'), fDate('ISD Invoice Date'), fElig, { k: 'iamt', t: 'Integrated Tax', ty: 'num' }, { k: 'camt', t: 'Central Tax', ty: 'num' }, { k: 'samt', t: 'State / UT Tax', ty: 'num' }, fCess],
          calc(o) { TAXK.forEach(k => { o[k] = r2(o[k]); }); o.txval = 0; },
          check: (o, reg, fp, list) => notOwn(o, reg, 'the recipient') || (o.ctin.slice(2, 12) !== reg.gstin.slice(2, 12) ? ['ctin', 'An ISD distributes credit to the registrations of its own PAN (' + reg.gstin.slice(2, 12) + '): this GSTIN is of another person'] : null) || dated(o, fp, 'idt', 'The ISD invoice') || (sum4(o) > 0 ? null : ['iamt', 'Give the credit this ISD invoice distributes'])
            || (stOf(o.ctin) !== homeOf(reg) && (num(o.camt) || num(o.samt)) ? ['camt', 'The recipient is in another State: the credit of Central and State / UT Tax is distributed to it as Integrated Tax (rule 39(1)(f))'] : null) || (list.some(x => x.id !== o.id && x.inum === o.inum) ? ['inum', 'ISD invoice ' + o.inum + ' is already there'] : null),
          cols: [['Recipient', 'ctin'], ['ISD Invoice No.', 'inum'], ['Date', 'idt'], ['Credit', (x) => x.elig === 'I' ? 'Ineligible' : 'Eligible'], ['#Integrated Tax', (x) => money(x.iamt)], ['#Central Tax', (x) => money(x.camt)], ['#State / UT Tax', (x) => money(x.samt)], ['#Cess', (x) => money(x.csamt)]] }],
      summary(reg, r) {
        const got = { E: zero4(), I: zero4() }, given = { E: zero4(), I: zero4() };
        ['rec', 'cdn'].forEach(id => (r.secs[id] || []).forEach(x => add4(got[x.elig === 'I' ? 'I' : 'E'], x, id === 'cdn' && x.ntty === 'C' ? -1 : 1)));
        (r.secs.dist || []).forEach(x => add4(given[x.elig === 'I' ? 'I' : 'E'], x));
        const gap = (k) => r2(sum4(got[k]) - sum4(given[k])), bad = Math.abs(gap('E')) > 0.5 ? 'eligible' : Math.abs(gap('I')) > 0.5 ? 'ineligible' : '';
        return { title: 'Table 4 - Total credit for the tax period, and its distribution', rows: [['Eligible credit received (net of credit notes)', got.E], ['Eligible credit distributed (table 5)', given.E], ['Ineligible credit received (net of credit notes)', got.I], ['Ineligible credit distributed (table 5)', given.I]], pay: null, hideTxval: true,
          error: bad ? 'The ' + bad + ' credit received is ' + money(sum4(got[bad === 'eligible' ? 'E' : 'I'])) + ' and the ' + bad + ' credit distributed is ' + money(sum4(given[bad === 'eligible' ? 'E' : 'I'])) + '. The credit available for distribution in a month is distributed in the same month, eligible and ineligible apart (rule 39(1)(a) and (b)): add or correct the ISD invoices of table 5.' : '',
          note: 'The amounts are compared in total: Central and State / UT Tax received may go out as Integrated Tax. The recipients see the ISD invoices in their GSTR-2B (Inward Supplies from ISD) and take the credit in table 4(A)(4) of GSTR-3B.' };
      } },

    '7': {
      name: 'GSTR-7', long: 'Return for tax deducted at source', code: 'GT', dueText: (fp) => due(fp, 10),
      who: 'A person who deducts tax at source under section 51 (a department or establishment of the Government, a local authority, a Governmental agency, a notified body or undertaking), registered as a Tax Deductor: 2% of the payment made to a supplier where the value of the supply under a contract is above ₹2.5 lakh. Filed by the 10th of the next month, with the tax deposited.',
      tables: [
        { id: 'tds', t: '3 - Details of the tax deducted at source', side: 'out', note: 'One line for an invoice of a deductee. The tax is 2%: Integrated Tax when the deductee is in another State, else Central Tax 1% and State / UT Tax 1%. No tax is deducted when the supplier and the place of supply are in a State other than that of the deductor.',
          fields: [fCtin('GSTIN of the Deductee'), fNum('Invoice No.'), fDate('Invoice Date'), { k: 'txval', t: 'Amount paid to the deductee on which tax is deducted', ty: 'num', req: true }],
          calc(o, reg) { o.rt = 2; Object.assign(o, taxAt(o.txval, 2, stOf(o.ctin) !== homeOf(reg)), { csamt: 0 }); }, check: (o, reg, fp, list) => notOwn(o, reg, 'the deductee') || dated(o, fp, 'idt', 'The invoice') || positive(o, 'txval', 'The amount paid') || (list.some(x => x.id !== o.id && x.inum === o.inum && x.ctin === o.ctin) ? ['inum', 'Invoice ' + o.inum + ' of this deductee is already there'] : null),
          cols: [['Deductee', 'ctin'], ['Invoice No.', 'inum'], ['Date', 'idt'], ['#Amount paid', (x) => money(x.txval)], ['#Integrated Tax', (x) => money(x.iamt)], ['#Central Tax', (x) => money(x.camt)], ['#State / UT Tax', (x) => money(x.samt)]] }],
      summary(reg, r, t) { return { title: 'Table 5 - Tax deducted at source and paid', rows: [['Tax deducted at source (table 3)', t.out]], pay: t.out, note: 'Once the return is filed each deductee gets a certificate in Form GSTR-7A, and the tax deducted is credited to the deductee\'s Electronic Cash Ledger when the deductee accepts it (the TDS and TCS credit received).' }; } },

    '8': {
      name: 'GSTR-8', long: 'Statement for tax collection at source', code: 'GC', dueText: (fp) => due(fp, 10),
      who: 'An e-commerce operator who collects tax at source under section 52, registered as a Tax Collector: 0.5% of the net value of the taxable supplies made through it by other suppliers, where the operator collects the consideration. Filed by the 10th of the next month, with the tax deposited; an annual statement follows in Form GSTR-9B.',
      tables: [
        { id: 'reg', t: '3A - Supplies made through the operator by registered suppliers', side: 'out', note: 'One line for a supplier. The net value is what was supplied less what was returned; the tax is 0.5% of it: Integrated Tax when the supplier is in another State, else Central Tax 0.25% and State / UT Tax 0.25%.',
          fields: [fCtin('GSTIN of the Supplier'), { k: 'gross', t: 'Gross value of supplies made', ty: 'num', req: true }, { k: 'ret', t: 'Value of supplies returned', ty: 'num' }],
          calc(o, reg) { o.txval = r2(num(o.gross) - num(o.ret)); o.rt = 0.5; Object.assign(o, taxAt(Math.max(0, o.txval), 0.5, stOf(o.ctin) !== homeOf(reg)), { csamt: 0 }); },
          check: (o, reg, fp, list) => notOwn(o, reg, 'the supplier') || positive(o, 'gross', 'The gross value') || (num(o.ret) > num(o.gross) ? ['ret', 'The returns of the month cannot be more than the supplies made in it here: take the rest off in the next statement'] : null) || (list.some(x => x.id !== o.id && x.ctin === o.ctin) ? ['ctin', 'There is a line for this supplier already: edit it'] : null),
          cols: [['Supplier', 'ctin'], ['#Gross value', (x) => money(x.gross)], ['#Returned', (x) => money(x.ret)], ['#Net value', (x) => money(x.txval)], ['#Integrated Tax', (x) => money(x.iamt)], ['#Central Tax', (x) => money(x.camt)], ['#State / UT Tax', (x) => money(x.samt)]] },
        { id: 'unreg', t: '3B - Supplies made through the operator by unregistered suppliers', side: '', note: 'For the record only: one line for a supplier, by the enrolment number the portal gave an unregistered supplier who sells through operators. No tax is collected on these.',
          fields: [{ k: 'enr', t: 'Enrolment No. of the Supplier', req: true, up: true }, { k: 'name', t: 'Name of the Supplier', req: true, up: true }, { k: 'gross', t: 'Gross value of supplies made', ty: 'num', req: true }, { k: 'ret', t: 'Value of supplies returned', ty: 'num' }],
          calc(o) { o.txval = r2(num(o.gross) - num(o.ret)); TAXK.forEach(k => { o[k] = 0; }); }, check: (o, reg, fp, list) => positive(o, 'gross', 'The gross value') || (num(o.ret) > num(o.gross) ? ['ret', 'The returns cannot be more than the supplies made'] : null) || (list.some(x => x.id !== o.id && x.enr === o.enr) ? ['enr', 'There is a line for this supplier already: edit it'] : null),
          cols: [['Enrolment No.', 'enr'], ['Supplier', 'name'], ['#Gross value', (x) => money(x.gross)], ['#Returned', (x) => money(x.ret)], ['#Net value', (x) => money(x.txval)]] }],
      summary(reg, r, t) { return { title: 'Table 7 - Tax collected at source, payable and paid', rows: [['Tax collected at source (table 3A)', t.out]], pay: t.out, note: 'The tax collected is credited to the Electronic Cash Ledger of each supplier when the supplier accepts it (the TDS and TCS credit received). What the operator reports is matched with the outward supplies the supplier declares in GSTR-1.' }; } }
  };
  const ORDER = ['1A', '5', '6', '7', '8'];

  // ------------------------------------------------------------ the record of a return
  const rec = (d, g, fp, f) => { const r = Object.assign({ status: 'Not Filed' }, d.gst.rets[retKey(g, fp, f)]); r.secs = r.secs || {}; return r; };
  const put = (g, fp, f, fn) => { const x = load(), y = rec(x, g, fp, f); fn(y); y.changedAt = Date.now(); x.gst.rets[retKey(g, fp, f)] = y; save(x); return y; };
  const effectOf = (T, x) => T.effect ? T.effect(x) : x;
  function totals(F, r) {
    const t = { out: zero4(), in: zero4(), by: {} };
    F.tables.forEach(T => { const s = zero4(); (r.secs[T.id] || []).forEach(x => add4(s, effectOf(T, x), T.sign ? T.sign(x) : 1)); t.by[T.id] = { n: (r.secs[T.id] || []).length, sum: s }; if (T.side) add4(t[T.side], s); });
    return t;
  }
  const months = (reg) => { const out = [], n = new Date(); for (let i = 1; i <= 24; i++) { const x = new Date(n.getFullYear(), n.getMonth() - i, 1), f = fpOf(x.getMonth(), x.getFullYear()); if (!periodError(reg, f)) out.push(f); } return out; };
  const four = (title, rows, hideTxval) => table(['Description'].concat(hideTxval ? [] : ['#Taxable Value (₹)'], TAXK.map(k => '#' + TAXL[k] + ' (₹)'), ['#Total Tax (₹)']), rows.map(r => '<tr><td class="left">' + esc(r[0]) + '</td>' + (hideTxval ? '' : '<td class="num">' + money(r[1].txval) + '</td>') + TAXK.map(k => '<td class="num">' + money(r[1][k]) + '</td>').join('') + '<td class="num"><b>' + money(sum4(r[1])) + '</b></td></tr>'), title);

  const GstX = {
    FORMS, ORDER,
    open(p) {
      p = p || {};
      if (p.f === 'IMS') return GstX.ims(p);
      const F = FORMS[p.f]; if (!F) return GstX.menu(p);
      const d = load(), regs = approved(d).filter(r => r.gstin), crumbs = ['Dashboard', 'Returns', F.name];
      if (!regs.length) { frame('Training: ' + F.name, 'gstret', card(F.name + ' - ' + esc(F.long), '<p>Returns are filed under a GSTIN. Apply for a practice registration first; once it is approved its dummy GSTIN appears here.</p><div class="btnrow"><button class="btn green" id="gxReg">GST Registration</button></div>'), crumbs); $('#gxReg').onclick = () => go({ tab: 'gstreg' }); return; }
      const reg = regs.find(r => r.gstin === p.g) || regs[0], g = reg.gstin, ms = months(reg), fp = ms.includes(p.fp) ? p.fp : '';
      const pre = fp && F.pre ? F.pre(d, reg, fp) : '';
      if (fp && !pre && p.sec && F.tables.some(T => T.id === p.sec)) return GstX.section(F, p.f, reg, fp, F.tables.find(T => T.id === p.sec));
      if (fp && !pre && p.view === 'summary') return GstX.summary(F, p.f, reg, fp);
      const pick = card(F.name + ' - ' + esc(F.long), '<div class="hint" style="margin-bottom:10px"><b>Who files it:</b> ' + esc(F.who) + ' In the practice any approved GSTIN may fill it.</div><div class="grid2">' + UI.field('GSTIN', UI.select('gxG', regs.map(r => [r.gstin, r.gstin + '  ' + r.a.legal]), g), { req: true }) + UI.field('Return Period', UI.select('gxM', ms.map(f => [f, fpLabel(f) + ' (' + fyOfFp(f) + ')']), fp, { blank: 'Select' }), { req: true }) + '</div>' +
        '<div class="btnrow"><button class="btn outline" id="gxAll">All returns</button><span style="margin-left:auto"></span><button class="btn green" id="gxGo">Search</button></div>' + (ms.length ? '' : '<div class="hint">No month is over yet since this GSTIN was registered.</div>'));
      let body = '';
      if (fp && pre) body = '<div class="trn-ban" id="gxPre">' + esc(pre) + '</div>';
      else if (fp) {
        const r = rec(d, g, fp, p.f), filed = r.status === 'Filed', t = totals(F, r);
        body = card('', kvs([['GSTIN', '<b>' + esc(g) + '</b>'], ['Legal Name', esc(reg.a.legal)], ['FY', esc(fyOfFp(fp))], ['Tax Period', esc(fpLabel(fp))], ['Status', '<span class="pill ' + (filed ? 'ok' : 'warn') + '" id="gxStatus">' + esc(r.status) + '</span>' + (r.arn ? '   ARN ' + esc(r.arn) + ' on ' + esc(fmtD(new Date(r.filedAt))) : '')], ['Due Date', esc(F.dueText(fp))]])) +
          '<div class="trn-h" style="margin-top:14px">' + esc(F.name) + ' - ' + esc(F.long) + '</div><div class="hint">Open a table to add its records. Then Proceed to File.</div>' +
          '<div class="trn-tiles">' + F.tables.map(T => { const b = t.by[T.id]; return '<button class="trn-tile sec" data-sec="' + T.id + '"><div class="th">' + esc(T.t) + '</div><div class="tb"><b>' + b.n + '</b> record' + (b.n === 1 ? '' : 's') + (b.n ? '<br>Tax ' + money(sum4(b.sum)) : '') + '</div></button>'; }).join('') + '</div>' +
          '<div class="btnrow"><button class="btn outline" id="gxBack">Back</button><span style="margin-left:auto"></span>' + (filed ? (p.f === '7' ? '<button class="btn outline" id="gx7A">Certificates (Form GSTR-7A)</button>' : '') : '<button class="btn outline" id="gxReset">Reset</button>') + '<button class="btn green" id="gxSum">' + (filed ? 'View Summary' : 'Proceed to File / Summary') + '</button></div>';
      } else body = '<div class="hint" id="gxHint" style="margin-top:12px">Select the Return Period and press Search.</div>';
      const root = frame('Training: ' + F.name, 'gstret', pick + body, crumbs);
      $('#gxG').onchange = () => go({ tab: 'gstx', f: p.f, g: UI.val('gxG') });
      $('#gxAll').onclick = () => go({ tab: 'gstx' });
      $('#gxGo').onclick = () => { const m = UI.val('gxM'); if (!m) { UI.mark('gxM', true, root); UI.toast('Select the return period'); return; } go({ tab: 'gstx', f: p.f, g: UI.val('gxG'), fp: m }); };
      if (!fp || pre) return;
      $('#gxBack').onclick = () => go({ tab: 'gstx', f: p.f, g });
      $$('[data-sec]', root).forEach(b => b.onclick = () => go({ tab: 'gstx', f: p.f, g, fp, sec: b.dataset.sec }));
      $('#gxSum').onclick = () => go({ tab: 'gstx', f: p.f, g, fp, view: 'summary' });
      if ($('#gxReset')) $('#gxReset').onclick = () => UI.confirm('Reset ' + F.name, 'Delete every record entered in ' + F.name + ' for ' + fpLabel(fp) + '?', () => { const x = load(); delete x.gst.rets[retKey(g, fp, p.f)]; save(x); go({ tab: 'gstx', f: p.f, g, fp }); }, 'Reset');
      if ($('#gx7A')) $('#gx7A').onclick = () => GstX.certificates(reg, fp);
    },
    // The other returns, one tile each (Training > GST > GST Returns)
    menu(p) {
      const tiles = [['1A', 'GSTR-1A', 'Correction of GSTR-1 before GSTR-3B'], ['IMS', 'IMS', 'Invoice action before GSTR-2B'], ['5', 'GSTR-5', 'Non-resident taxable person'], ['6', 'GSTR-6', 'Input Service Distributor'], ['7', 'GSTR-7', 'TDS under GST'], ['8', 'GSTR-8', 'TCS by e-commerce operators']];
      const root = frame('Training: GST Returns', 'gstret', card('Other returns of the GST portal', '<p>GSTR-1 / IFF, GSTR-3B, CMP-08 and GSTR-4 are on the Returns Dashboard. These are the others.</p><div class="trn-tiles">' + tiles.map(t => '<button class="trn-tile sec" data-f="' + t[0] + '"><div class="th">' + esc(t[1]) + '</div><div class="tb">' + esc(t[2]) + '</div></button>').join('') + '</div><div class="btnrow"><button class="btn outline" id="gxDash">Returns Dashboard</button></div>'), ['Dashboard', 'Returns']);
      $$('[data-f]', root).forEach(b => b.onclick = () => go(Object.assign({ tab: 'gstx', f: b.dataset.f }, p.g ? { g: p.g } : {})));
      $('#gxDash').onclick = () => go({ tab: 'gstret' });
    },
    section(F, f, reg, fp, T) {
      const d = load(), g = reg.gstin, r = rec(d, g, fp, f), filed = r.status === 'Filed', list = r.secs[T.id] || [], back = () => go({ tab: 'gstx', f, g, fp }), again = () => go({ tab: 'gstx', f, g, fp, sec: T.id });
      const cell = (c, x) => { const v = typeof c[1] === 'function' ? c[1](x) : x[c[1]]; return '<td class="' + (c[0][0] === '#' ? 'num' : 'left') + '">' + esc(v == null || v === '' ? '-' : v) + '</td>'; };
      const root = frame('Training: ' + F.name, 'gstret', card(esc(T.t), (T.note ? '<div class="hint" style="margin-bottom:8px">' + esc(T.note) + '</div>' : '') +
        '<div class="btnrow"><button class="btn outline" id="gxBack">Back</button><span style="margin-left:auto"></span>' + (filed ? '' : '<button class="btn green" id="gxAdd">Add Record</button>') + '</div>' +
        table(T.cols.map(c => c[0]).concat(['']), list.map(x => '<tr>' + T.cols.map(c => cell(c, x)).join('') + '<td class="actions">' + (filed ? '' : '<button class="btn sm outline" data-e="' + esc(x.id) + '">Edit</button><button class="btn sm red" data-x="' + esc(x.id) + '">Delete</button>') + '</td></tr>'), 'gxList', 'No record in this table.' + (filed ? '' : ' Press Add Record.'))), ['Dashboard', 'Returns', F.name, T.t]);
      $('#gxBack').onclick = back;
      const edit = (old) => {
        const specs = T.fields.map(s => s.k === 'pos' ? Object.assign({}, s, { o: states() }) : s), cur = old || (specs.some(s => s.k === 'pos') ? { pos: homeOf(reg) } : {});
        UI.modal({ title: (old ? 'Edit' : 'Add') + ' record: ' + T.t, wide: true, body: fieldsHtml(specs, cur, 'gx_') + '<div class="hint">The tax is worked out from what is entered.</div>', buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Save', cls: 'green', onClick: (bg) => {
          const o = fieldsRead(specs, bg, 'gx_', old ? { id: old.id } : { id: uid() }); if (fieldsBad(specs, o, bg, 'gx_')) return false;
          const x = load(), bad = T.check ? T.check(o, reg, fp, rec(x, g, fp, f).secs[T.id] || [], x) : null; if (bad) { UI.mark('gx_' + bad[0], true, bg); UI.toast(bad[1], 8000); return false; }
          T.calc(o, reg, x, fp);
          put(g, fp, f, y => { const l = y.secs[T.id] = y.secs[T.id] || [], at = l.findIndex(z => z.id === o.id); if (at >= 0) l[at] = o; else l.push(o); }); again();
        } }] });
      };
      if ($('#gxAdd')) $('#gxAdd').onclick = () => edit(null);
      $$('[data-e]', root).forEach(b => b.onclick = () => edit(list.find(x => x.id === b.dataset.e)));
      $$('[data-x]', root).forEach(b => b.onclick = () => UI.confirm('Delete record', 'Delete this record?', () => { put(g, fp, f, y => { y.secs[T.id] = (y.secs[T.id] || []).filter(x => x.id !== b.dataset.x); }); again(); }, 'Delete'));
    },
    summary(F, f, reg, fp) {
      const d = load(), g = reg.gstin, r = rec(d, g, fp, f), filed = r.status === 'Filed', t = totals(F, r), s = F.summary(reg, r, t), payable = s.pay ? sum4(s.pay) : 0;
      const root = frame('Training: ' + F.name, 'gstret', card(F.name + ' - Summary for ' + esc(fpLabel(fp)),
        table(['Table', '#Records', '#Taxable Value (₹)', '#Tax (₹)'], F.tables.map(T => '<tr><td class="left">' + esc(T.t) + '</td><td class="num">' + t.by[T.id].n + '</td><td class="num">' + money(t.by[T.id].sum.txval) + '</td><td class="num">' + money(sum4(t.by[T.id].sum)) + '</td></tr>'), 'gxTabs') +
        '<div class="trn-sub" style="margin:12px 0 6px">' + esc(s.title) + '</div>' + four('gxSumT', s.rows, s.hideTxval) +
        (s.error && !filed ? '<div class="trn-ban" id="gxErr" style="margin-top:10px">' + esc(s.error) + '</div>' : '') + (s.note ? '<div class="hint" style="margin-top:8px">' + esc(s.note) + '</div>' : '') +
        (filed ? '<div class="hint" id="gxFiled" style="margin-top:8px">Filed on ' + esc(fmtD(new Date(r.filedAt))) + ' with ARN <b>' + esc(r.arn) + '</b>.' + (r.challan ? ' Paid by challan CPIN <b>' + esc(r.challan.cpin) + '</b> (Form GST PMT-06): ' + money(r.challan.total) + '.' : '') + '</div>' : (s.pay ? '<div class="hint" style="margin-top:8px">Tax to be paid in cash: <b id="gxPay">' + money(payable) + '</b>. Filing deposits it by a practice challan (Form GST PMT-06) and sets it off: both show in the Electronic Cash Ledger.</div>' : '')) +
        '<div class="btnrow"><button class="btn outline" id="gxBack">Back</button><span style="margin-left:auto"></span>' + (filed ? '' : '<button class="btn green" id="gxFile">File ' + esc(F.name) + ' with EVC</button>') + '</div>'), ['Dashboard', 'Returns', F.name, 'Summary']);
      $('#gxBack').onclick = () => go({ tab: 'gstx', f, g, fp });
      if (!$('#gxFile')) return;
      $('#gxFile').onclick = () => {
        const x = load(), pre = F.pre ? F.pre(x, reg, fp) : '', now = F.summary(reg, rec(x, g, fp, f), totals(F, rec(x, g, fp, f)));
        if (pre) { UI.alert(F.name + ' cannot be filed', pre); return; }
        if (now.error) { UI.alert(F.name + ' cannot be filed yet', now.error); return; }
        const nil = !F.tables.some(T => (rec(x, g, fp, f).secs[T.id] || []).length);
        UI.confirm('File ' + F.name, (nil ? 'There is no record in any table: this is a nil ' + F.name + ' for ' + fpLabel(fp) + '. ' : '') + 'A return that is filed cannot be changed. File ' + F.name + ' for ' + fpLabel(fp) + '?', () => otp('File with EVC', 'An OTP is sent to the mobile number and email of the authorised signatory of ' + g + '.', () => {
          const y = put(g, fp, f, z => { z.status = 'Filed'; z.filedAt = Date.now(); z.arn = newArn(F.code);
            if (now.pay && sum4(now.pay) > 0) { const at = new Date(); z.challan = { cpin: String(at.getFullYear()).slice(2) + U.pad(at.getMonth() + 1) + g.slice(0, 2) + digits(8), at: at.getTime(), amt: Object.assign({}, now.pay), total: sum4(now.pay) }; } });
          UI.modal({ title: F.name + ' filed', body: '<p>' + esc(F.name) + ' of ' + esc(fpLabel(fp)) + ' is filed. Its <b>Acknowledgement Reference Number (ARN)</b> is</p><p class="trn-num" id="gxArn">' + esc(y.arn) + '</p>' + (y.challan ? '<p>Tax of ' + money(y.challan.total) + ' was deposited by challan CPIN <b>' + esc(y.challan.cpin) + '</b> and set off.</p>' : '') + '<p class="hint">A practice number: nothing was filed anywhere.</p>',
            buttons: [{ label: 'OK', cls: 'green', onClick: () => { go({ tab: 'gstx', f, g, fp }); } }] });
        }), 'File');
      };
    },
    // Form GSTR-7A: the certificate of the tax deducted, one for a deductee
    certificates(reg, fp) {
      const r = rec(load(), reg.gstin, fp, '7'), by = {}; (r.secs.tds || []).forEach(x => { const o = by[x.ctin] = by[x.ctin] || zero4(); add4(o, x); });
      const list = Object.keys(by).sort();
      UI.modal({ title: 'TDS Certificates (Form GSTR-7A): ' + fpLabel(fp), wide: true, body: '<div style="position:relative;overflow:hidden">' + Training.WM_IN + '<div class="trn-ban" id="gx7ABan" style="margin-bottom:8px">' + Training.COPY + '</div><p>Deductor: <b>' + esc(reg.a.legal) + '</b> (' + esc(reg.gstin) + '). One certificate for each deductee, made by the portal once GSTR-7 is filed.</p>' +
        table(['Certificate No.', 'GSTIN of the Deductee', '#Amount paid (₹)', '#Integrated Tax (₹)', '#Central Tax (₹)', '#State / UT Tax (₹)', '#Tax deducted (₹)'], list.map((c, i) => '<tr><td>' + esc('7A' + fp + reg.gstin.slice(0, 2) + U.pad(i + 1)) + '</td><td><b>' + esc(c) + '</b></td><td class="num">' + money(by[c].txval) + '</td><td class="num">' + money(by[c].iamt) + '</td><td class="num">' + money(by[c].camt) + '</td><td class="num">' + money(by[c].samt) + '</td><td class="num"><b>' + money(sum4(by[c])) + '</b></td></tr>'), 'gx7AList', 'No tax was deducted in this period: there is no certificate.') + '</div>',
        buttons: [{ label: 'Close', cls: 'outline' }] });
    },

    // ---------------------------------------------------------- the Invoice Management System
    ACTS: { A: 'Accepted', R: 'Rejected', P: 'Pending' },
    // The documents the IMS shows: invoices and notes of registered suppliers. Imports, ISD invoices and reverse charge supplies are not in it
    imsDocs(d, g, fp) { return Training.view2A(d, g, fp).filter(x => (x.kind === 'B2B' || x.kind === 'C' || x.kind === 'D') && !x.rchrg); },
    imsAct(d, g, x) { return (((d.gst.rets[retKey(g, x.fp, 'IMS')] || {}).acts) || {})[x.id] || ''; },
    // Whether a document is kept out of GSTR-2B: rejected, or pending (traingst2.js, make2B)
    imsOut(d, g, x) { if (!x || x.rchrg || !(x.kind === 'B2B' || x.kind === 'C' || x.kind === 'D')) return false; const a = GstX.imsAct(d, g, x); return a === 'R' || a === 'P'; },
    ims(p) {
      const d = load(), regs = approved(d).filter(r => r.gstin), crumbs = ['Dashboard', 'Returns', 'IMS'];
      if (!regs.length) { frame('Training: Invoice Management System', 'gst2', card('Invoice Management System (IMS)', '<p>The IMS belongs to a GSTIN. Apply for a practice registration first; once it is approved its dummy GSTIN appears here.</p><div class="btnrow"><button class="btn green" id="gxReg">GST Registration</button></div>'), crumbs); $('#gxReg').onclick = () => go({ tab: 'gstreg' }); return; }
      const reg = regs.find(r => r.gstin === p.g) || regs[0], g = reg.gstin, ms = months(reg), fp = ms.includes(p.fp) ? p.fp : '';
      const pick = card('Invoice Management System (IMS)', '<p>Before GSTR-2B is drafted the recipient looks at what the suppliers reported and <b>accepts</b>, <b>rejects</b> or keeps <b>pending</b> each document. An accepted document is in GSTR-2B and its credit can be taken. A rejected one is left out, and the supplier is told. A pending one waits for a later month. A document on which nothing is done is taken as accepted.</p><div class="grid2">' +
        UI.field('GSTIN', UI.select('imG', regs.map(r => [r.gstin, r.gstin + '  ' + r.a.legal]), g), { req: true }) + UI.field('Period of the documents', UI.select('imM', ms.map(f => [f, fpLabel(f) + ' (' + fyOfFp(f) + ')']), fp, { blank: 'Select' }), { req: true }) + '</div><div class="btnrow"><button class="btn outline" id="imAll">All returns</button><span style="margin-left:auto"></span><button class="btn green" id="imGo">Search</button></div>');
      let body = '<div class="hint" id="imHint" style="margin-top:12px">Select the period and press Search: the documents the suppliers reported for it are listed.</div>';
      const list = fp ? GstX.imsDocs(d, g, fp) : [], locked = fp ? ret3(d, g, fp).status === 'Filed' : false;
      if (fp) {
        const n = { A: 0, R: 0, P: 0, '': 0 }; list.forEach(x => { n[GstX.imsAct(d, g, x)]++; });
        body = card('Inward supplies of ' + esc(fpLabel(fp)), '<div class="kv"><div>No action (taken as accepted)</div><div class="v"><b id="imN0">' + n[''] + '</b></div><div>Accepted</div><div class="v"><b id="imNA">' + n.A + '</b></div><div>Rejected</div><div class="v"><b id="imNR">' + n.R + '</b></div><div>Pending</div><div class="v"><b id="imNP">' + n.P + '</b></div></div>' +
          (locked ? '<div class="trn-ban" id="imLock">GSTR-3B of ' + esc(fpLabel(fp)) + ' is filed: the action on these documents can no longer be changed.</div>' : '') +
          table(['Document', 'Supplier', 'Number', 'Date', '#Taxable Value', '#Tax', 'Action taken', ''], list.map(x => { const a = GstX.imsAct(d, g, x), t = sum4(x); return '<tr><td>' + (x.kind === 'B2B' ? 'Invoice' : x.kind === 'C' ? 'Credit Note' : 'Debit Note') + '</td><td class="left"><b>' + esc(x.name) + '</b><div class="small muted">' + esc(x.ctin || '') + '</div></td><td>' + esc(x.num) + '</td><td>' + esc(x.date) + '</td><td class="num">' + money(x.txval) + '</td><td class="num">' + money(t) + '</td><td><span class="pill ' + (a === 'R' ? 'bad' : a === 'P' ? 'warn' : 'ok') + '">' + esc(GstX.ACTS[a] || 'No action') + '</span></td><td class="actions">' +
            (locked ? '' : ['A', 'R', 'P'].map(k => '<button class="btn sm ' + (a === k ? '' : 'outline') + '" data-act="' + k + '" data-id="' + esc(x.id) + '">' + (k === 'A' ? 'Accept' : k === 'R' ? 'Reject' : 'Pending') + '</button>').join('') + (a ? '<button class="btn sm outline" data-act="" data-id="' + esc(x.id) + '">Clear</button>' : '')) + '</td></tr>'; }), 'imList', 'No supplier has reported an invoice or a note for this month. Add suppliers\' documents under GSTR-2A.') +
          '<div class="hint" style="margin-top:8px">A credit note cannot be kept pending: it is accepted or rejected, because it takes credit away. Imports, ISD invoices and supplies under reverse charge are not in the IMS: they go to GSTR-2B as they are.</div>' +
          '<div class="btnrow"><button class="btn outline" id="im2A">GSTR-2A</button><span style="margin-left:auto"></span><button class="btn green" id="im2B">Compute and view GSTR-2B</button></div>');
      }
      const root = frame('Training: Invoice Management System', 'gst2', pick + body, crumbs);
      $('#imG').onchange = () => go({ tab: 'gstx', f: 'IMS', g: UI.val('imG') });
      $('#imAll').onclick = () => go({ tab: 'gstx' });
      $('#imGo').onclick = () => { const m = UI.val('imM'); if (!m) { UI.mark('imM', true, root); UI.toast('Select the period'); return; } go({ tab: 'gstx', f: 'IMS', g: UI.val('imG'), fp: m }); };
      if (!fp) return;
      $('#im2A').onclick = () => go({ tab: 'gst2', g, fp, v: '2A' });
      $('#im2B').onclick = () => go({ tab: 'gst2', g, fp, v: '2B' });
      $$('[data-act]', root).forEach(b => b.onclick = () => {
        const x = list.find(z => z.id === b.dataset.id), a = b.dataset.act; if (!x) return;
        if (a === 'P' && x.kind === 'C') { UI.alert('Invoice Management System', 'A credit note cannot be kept pending: accept it or reject it.'); return; }
        const s = load(), k = retKey(g, fp, 'IMS'), y = s.gst.rets[k] || {}; y.acts = y.acts || {}; if (a) y.acts[x.id] = a; else delete y.acts[x.id]; y.at = Date.now(); s.gst.rets[k] = y; save(s);
        go({ tab: 'gstx', f: 'IMS', g, fp });
      });
    }
  };
  /* What a filed GSTR-1A changes in GSTR-3B of its period: its net effect goes into 3.1(a) (a), and its inter-State
     supplies to unregistered persons into 3.2 (un: place of supply -> { pos, txval, iamt }); training.js, sys3. */
  GstX.into3B = (r1a, home, a, un) => {
    FORMS['1A'].tables.forEach(T => (((r1a.secs || {})[T.id]) || []).forEach(x => { const e = effectOf(T, x), sign = T.sign ? T.sign(x) : 1; add4(a, e, sign);
      if (T.id === 'b2cs' && x.pos && String(x.pos) !== home) { const o = un.get(x.pos) || { pos: x.pos, txval: 0, iamt: 0 }; o.txval = r2(o.txval + sign * num(e.txval)); o.iamt = r2(o.iamt + sign * num(e.iamt)); un.set(x.pos, o); } }));
  };
  Training.GstX = GstX; Training.imsOut = GstX.imsOut;
})(window);
