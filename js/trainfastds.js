/* BlitzBook web portal - Training: the Foreign Assets of Small Taxpayers Disclosure Scheme, 2026 (FAST-DS 2026), as the
   e-filing portal takes it. Practice only, like the rest of the group (training.js).

   The scheme   Chapter IV of the Finance Act, 2026 (sections 130 to 144) and the Foreign Assets of Small Taxpayers -
                Disclosure Scheme Rules, 2026 (Notification 114/2026). A declaration is made in Form 1 from 16 August to
                31 December 2026, of what was held or earned up to the previous year 2025-26; assets are valued as on
                31 March 2026.
   What is paid (the table of section 133)
     Sl. No. 1  an undisclosed asset outside India, or undisclosed foreign income: up to 1 crore in all. Tax at 30% of
                the value of the asset and of the income, and an amount equal to that tax: 60% in all.
     Sl. No. 2  an asset bought out of income earned abroad while non-resident, or out of income already taxed, and not
                reported in Schedule FA: up to 5 crore in all. A fee of 1,00,000 for all of them together.
   The forms    Form 1  the declaration (Part A the person, Part B the types with their annexures, Parts C and D the
                        summary and the amount payable, the verification), e-verified
                Form 2  the order of the income-tax authority with the amount payable: within one month from the end of
                        the month of Form 1. The practice issues it when it is asked for.
                        Payment by Challan ITNS 289 within two months from the end of the month of Form 2; up to two
                        months more with simple interest at 1% for a month or part of it; after that the declaration is void.
                Form 3  the intimation of the payment, with the challan
                Form 4  the certificate of the authority: within one month from the end of the month of Form 3

   A declaration is made under the PAN of a taxpayer registered on the Income Tax tab (trainitax.js) and is kept in
   it.fds of the practice. Its payment stays with it: it is not a challan of income tax and does not show in Form 26AS. */
(function (global) {
  'use strict';
  const { r2, digits, uid, fmtD, load, save, frame, go, card, kvs, kv3, table, otp } = Training.kit;
  const { esc, num } = U, money = U.money;

  const NAME = 'Foreign Assets of Small Taxpayers Disclosure Scheme, 2026', TILE = NAME + ' [Challan No. ITNS 289]';
  const OPEN = '16/08/2026', CLOSE = '31/12/2026', VALUED = '31/03/2026', LIMIT1 = 10000000, LIMIT2 = 50000000, FEE = 100000, RATE = 30;
  const TYPES = { 1: 'Type 1: Undisclosed asset located outside India', 2: 'Type 2: Undisclosed foreign income', 3: 'Type 3: Asset acquired out of income earned outside India while non-resident', 4: 'Type 4: Asset acquired out of income already charged to tax, not reported in Schedule FA' };
  const KINDS = { A1: 'A1: Bank account', A2: 'A2: Immovable property', A3: 'A3: Jewellery', A4: 'A4: Artistic work', A5: 'A5: Shares and securities', A6: 'A6: Any other asset', I1: 'I1: Any income' };
  const STATUS = ['Resident', 'Resident but Not Ordinarily Resident', 'Non-resident'];
  const COUNTRIES = ['United States of America', 'United Kingdom', 'United Arab Emirates', 'Singapore', 'Canada', 'Australia', 'Germany', 'Switzerland', 'Mauritius', 'Other'];
  const MODES = ['Net Banking', 'Debit Card', 'Pay at Bank Counter', 'RTGS / NEFT', 'Payment Gateway'];
  const YEARS = (() => { const l = []; for (let y = 2025; y >= 2005; y--) l.push(y + '-' + String(y + 1).slice(2)); return l; })();
  const fullName = (u) => [u.fname, u.mname, u.lname].filter(Boolean).join(' ');
  const cat = (it) => it.type === 1 || it.type === 2 ? 1 : 2;
  // The value an entry is declared at: the income; all the deposits of a bank account; the higher of cost and market price
  const valueOf = (it) => it.kind === 'I1' ? num(it.income) : it.kind === 'A1' ? num(it.credits) : Math.max(num(it.cost), num(it.market));
  const monthEnd = (ms, plus) => { const d = new Date(ms); return new Date(d.getFullYear(), d.getMonth() + 1 + (plus || 0), 0, 23, 59, 59).getTime(); };
  const day = (ms) => fmtD(new Date(ms));

  // Parts C and D: the summary by type and the amount payable (section 133)
  function compute(f) {
    const L = f.items || [], sum = (fn) => r2(L.filter(fn).reduce((s, x) => s + valueOf(x), 0));
    const byType = [1, 2, 3, 4].map(t => ({ type: t, n: L.filter(x => x.type === t).length, value: sum(x => x.type === t) }));
    const assets = byType[0].value, income = byType[1].value, base1 = r2(assets + income), base2 = r2(byType[2].value + byType[3].value);
    const taxA = r2(assets * RATE / 100), taxI = r2(income * RATE / 100), tax = r2(taxA + taxI), fee = L.some(x => cat(x) === 2) ? FEE : 0;
    return { byType, assets, income, base1, base2, taxA, taxI, tax, extra: tax, pay1: r2(tax * 2), fee, total: r2(tax * 2 + fee) };
  }
  // Why a declaration cannot be submitted ('' when it can)
  function formError(f) {
    const c = compute(f);
    if (!(f.items || []).length) return 'Add at least one asset or income in Part B';
    if (c.base1 > LIMIT1) return 'The undisclosed assets and income (types 1 and 2) come to ' + money(c.base1) + ': more than ' + money(LIMIT1) + '. Sl. No. 1 of the table of section 133 is for a total up to 1 crore, so none of them can be declared under the scheme';
    if (c.base2 > LIMIT2) return 'The assets of types 3 and 4 come to ' + money(c.base2) + ': more than ' + money(LIMIT2) + '. Sl. No. 2 of the table of section 133 is for a total up to 5 crore, so none of them can be declared under the scheme';
    if (f.items.some(x => x.status === 'Non-resident') && !String((f.a || {}).passport || '').trim()) return 'Passport number is required in Part A when non-resident status is claimed for a year';
    return '';
  }
  function itemError(o) {
    if (o.type === 2 && o.kind !== 'I1') return 'Type 2 is foreign income: choose I1: Any income';
    if (o.type !== 2 && o.kind === 'I1') return 'I1: Any income is declared under Type 2: Undisclosed foreign income';
    if ((o.type === 1 || o.type === 2) && o.status === 'Non-resident') return 'An undisclosed asset or income is declared by a person who was resident in that year. What was earned abroad while non-resident goes under Type 3';
    if (o.type === 3 && o.status === 'Resident') return 'Type 3 is for an asset bought out of income earned outside India while non-resident: the residential status of that year cannot be Resident';
    if (!(valueOf(o) > 0)) return o.kind === 'I1' ? 'Give the amount of the income' : o.kind === 'A1' ? 'Give the sum of all the deposits in the account' : 'Give the cost or the market price of the asset';
    if (o.kind === 'A1' && !U.dateMs(o.opened)) return 'Give the date the account was opened';
    if (o.kind === 'A1' && U.dateMs(o.opened) > U.dateMs(VALUED)) return 'The scheme covers what was held up to ' + VALUED + ': the account was opened after that';
    return '';
  }
  // The time to pay: two months from the end of the month of Form 2, two more with interest, and no more after that
  function payTerms(f, ms) {
    const at = U.dateMs(f.form2.date), due = monthEnd(at, 2), last = monthEnd(at, 4), d1 = new Date(due), d2 = new Date(ms);
    if (ms < at) return { error: 'The payment cannot be dated before the order in Form 2 (' + f.form2.date + ')' };
    if (ms > last) return { error: 'The time to pay ended on ' + day(last) + ' (four months from the end of the month of Form 2). A declaration not paid for by then is void and is deemed never to have been made. In the practice, give an earlier date of payment or make a new declaration' };
    const months = ms > due ? (d2.getFullYear() * 12 + d2.getMonth()) - (d1.getFullYear() * 12 + d1.getMonth()) : 0, intr = r2(f.form2.amount * months / 100);
    return { due, last, months, intr, total: r2(f.form2.amount + intr) };
  }
  const minorOf = (pan) => String(pan)[3] === 'C' ? '115' : '116';
  const stepOf = (f) => f.form4 ? 'Certificate issued (Form 4)' : f.form3 ? 'Payment intimated (Form 3)' : f.pay ? 'Paid' : f.form2 ? 'Order issued (Form 2)' : f.ack ? 'Form 1 submitted' : 'Draft';
  const find = (d, id) => (d.it.fds || []).find(x => x.id === id);
  const change = (id, fn) => { const d = load(), f = find(d, id); if (!f) return null; fn(f, d); save(d); return f; };

  const ABOUT = '<p>The <b>' + esc(NAME) + '</b> (FAST-DS 2026) is a one-time window of Chapter IV of the Finance Act, 2026. A person who held an asset outside India or earned foreign income up to the previous year 2025-26, and did not report it, declares it in <b>Form 1</b> between <b>' + OPEN + '</b> and <b>' + CLOSE + '</b>, pays what is due and gets immunity under the Black Money Act for what is declared. Assets are valued as on <b>' + VALUED + '</b>.</p>';
  const WHAT = () => table(['Table of section 133', 'What is declared', 'Limit (all together)', 'What is paid'], [
    '<tr><td><b>Sl. No. 1</b></td><td class="left">An undisclosed asset located outside India (Type 1), or undisclosed foreign income (Type 2)</td><td>' + money(LIMIT1) + '</td><td class="left">Tax at 30% of the value of the asset and of the income, and an amount equal to that tax: 60% in all</td></tr>',
    '<tr><td><b>Sl. No. 2</b></td><td class="left">An asset bought out of income earned outside India while non-resident (Type 3), or out of income already taxed and not reported in Schedule FA (Type 4)</td><td>' + money(LIMIT2) + '</td><td class="left">A fee of ' + money(FEE) + ' for all such assets together</td></tr>']);
  const STEPS = () => table(['Form', 'By whom', 'What it is', 'Time'], [
    ['Form 1', 'The declarant', 'The declaration of the foreign assets and income, e-verified', OPEN + ' to ' + CLOSE],
    ['Form 2', 'The income-tax authority', 'The order that determines the amount payable', 'Within one month from the end of the month of Form 1'],
    ['Challan ITNS 289', 'The declarant', 'The payment, through e-Pay Tax', 'Within two months from the end of the month of Form 2; two months more with interest at 1% a month'],
    ['Form 3', 'The declarant', 'The intimation of the payment, with the challan', 'After the payment'],
    ['Form 4', 'The income-tax authority', 'The certificate that the declaration is valid and paid for', 'Within one month from the end of the month of Form 3']
  ].map(r => '<tr><td><b>' + r[0] + '</b></td><td class="left">' + esc(r[1]) + '</td><td class="left">' + esc(r[2]) + '</td><td class="left">' + esc(r[3]) + '</td></tr>'));

  const FastDs = {
    compute, formError, itemError, payTerms, valueOf,
    open(p) { return p.id && find(load(), p.id) ? FastDs.form(p) : FastDs.home(); },
    home() {
      const d = load(), users = d.it.users, list = (d.it.fds || []).slice().sort((a, b) => b.createdAt - a.createdAt), crumbs = ['e-File', 'Income Tax Forms', 'File Income Tax Forms', 'Forms as per Other Acts'];
      const who = (f) => users.find(u => u.id === f.uid) || {};
      const root = frame('Training: FAST-DS 2026', 'fastds',
        card('Foreign Assets of Small Taxpayers Disclosure Scheme, 2026', ABOUT + WHAT() + '<div class="trn-sub" style="margin:14px 0 6px">The forms, in their order</div>' + STEPS() +
          '<div class="hint" style="margin-top:8px">Not under the scheme: proceeds of crime with proceedings under the Prevention of Money Laundering Act, and a year whose assessment under the Black Money Act is completed. Nothing paid under the scheme is refunded.</div>') +
        card('File Form 1', users.length
          ? '<p>On the portal: e-File &rsaquo; Income Tax Forms &rsaquo; File Income Tax Forms &rsaquo; Forms as per Other Acts &rsaquo; Foreign Assets of Small Taxpayers\' Disclosure Scheme 2026 (Form 1). The form is filed under the PAN that is logged in.</p><div class="grid2">' + UI.field('PAN', UI.select('fdU', users.map(u => [u.id, u.pan + '  ' + fullName(u)]), users[0].id), { req: true }) + '</div><div class="btnrow"><button class="btn green" id="fdNew">File Now</button></div>'
          : '<p>Form 1 is filed under a PAN. Register a taxpayer on the Income Tax tab first.</p><div class="btnrow"><button class="btn green" id="fdReg">Register on Income Tax</button></div>') +
        card('Declarations', table(['PAN', 'Name', 'Acknowledgement No.', 'Date', '#Amount payable (₹)', 'Status', ''], list.map(f => '<tr><td><b>' + esc(f.pan) + '</b></td><td class="left">' + esc(fullName(who(f)) || f.name || '') + '</td><td>' + esc(f.ack || '-') + '</td><td>' + esc(f.date || '-') + '</td><td class="num">' + money(f.form2 ? f.form2.amount : compute(f).total) + '</td><td>' + esc(stepOf(f)) + '</td><td class="actions"><button class="btn sm blue" data-open="' + f.id + '">' + (f.ack ? 'View' : 'Continue') + '</button><button class="btn sm outline" data-del="' + f.id + '">Delete</button></td></tr>'), 'fdList', 'No declaration yet. Choose the PAN and press File Now.')), crumbs);
      if ($('#fdReg')) $('#fdReg').onclick = () => go({ tab: 'itax' });
      if ($('#fdNew')) $('#fdNew').onclick = () => {
        const x = load(), u = x.it.users.find(y => y.id === UI.val('fdU')); if (!u) return;
        const f = { id: uid(), createdAt: Date.now(), uid: u.id, pan: u.pan, name: fullName(u), a: { address: u.address || u.addr || '', mobile: u.mobile || '', email: u.email || '', passport: '' }, items: [] };
        x.it.fds = x.it.fds || []; x.it.fds.push(f); save(x); go({ tab: 'fastds', id: f.id });
      };
      $$('[data-open]', root).forEach(b => b.onclick = () => go({ tab: 'fastds', id: b.dataset.open }));
      $$('[data-del]', root).forEach(b => b.onclick = () => UI.confirm('Delete the declaration', 'This practice declaration and its forms are removed. On the real portal a submitted Form 1 is not deleted: a new one is uploaded in its place until Form 2 is issued.', () => { const x = load(); x.it.fds = (x.it.fds || []).filter(f => f.id !== b.dataset.del); save(x); go({ tab: 'fastds' }); }, 'Delete'));
    },

    // ---------------------------------------------------------- Form 1, and what follows it
    form(p) {
      const d = load(), f = find(d, p.id), u = d.it.users.find(x => x.id === f.uid) || {}, c = compute(f), draft = !f.ack, crumbs = ['e-File', 'Income Tax Forms', 'Forms as per Other Acts', 'FAST-DS 2026: Form 1'];
      const again = () => go({ tab: 'fastds', id: f.id });
      const partA = card('Part A: Basic Information', kv3([['Name', fullName(u) || f.name], ['PAN', f.pan], ['Date of Birth / Incorporation', u.dob || '-']]) +
        (draft ? '<div class="grid2" style="margin-top:10px">' + UI.field('Address', UI.input('fdAddr', f.a.address), { req: true, span: true }) + UI.field('Mobile', UI.input('fdMob', f.a.mobile)) + UI.field('Email', UI.input('fdMail', f.a.email)) + UI.field('Passport Number', UI.input('fdPass', f.a.passport, { attrs: ' style="text-transform:uppercase"' }), { hint: 'Required when non-resident status is claimed for any year of the declaration. In the practice, a made-up number.' }) + '</div>'
          : kv3([['Address', f.a.address], ['Mobile', f.a.mobile || '-'], ['Email', f.a.email || '-'], ['Passport Number', f.a.passport || '-']])));
      const rows = f.items.map((x, i) => '<tr><td>' + (i + 1) + '</td><td class="left">' + esc(TYPES[x.type].split(':')[0]) + '</td><td class="left">' + esc(KINDS[x.kind]) + '</td><td>' + esc(x.py) + '</td><td class="left">' + esc(x.status) + '</td><td class="left">' + esc(x.country) + '</td><td class="left">' + esc(x.desc) + '</td><td class="num">' + money(valueOf(x)) + '</td>' + (draft ? '<td class="actions"><button class="btn sm outline" data-edit="' + x.id + '">Edit</button><button class="btn sm outline" data-rm="' + x.id + '">Remove</button></td>' : '') + '</tr>');
      const partB = card('Part B and Annexures: Assets and Income', '<p class="hint">One line for each asset or income: its type under section 133, the previous year it was acquired or earned in, the residential status of that year and its value. Amounts are in rupees, converted at the reference rate of the Reserve Bank of India for the valuation date.</p>' +
        table(['Sr.', 'Type', 'Category', 'Previous Year', 'Residential Status', 'Country', 'Description', '#Value (₹)'].concat(draft ? [''] : []), rows, 'fdItems', 'Nothing added yet.') + (draft ? '<div class="btnrow" style="margin-top:8px"><button class="btn blue" id="fdAdd">Add Asset / Income</button></div>' : ''));
      const partC = card('Part C: Summary', table(['Type under section 133', 'Entries', '#Value (₹)'], c.byType.map(t => '<tr><td class="left">' + esc(TYPES[t.type]) + '</td><td>' + t.n + '</td><td class="num">' + money(t.value) + '</td></tr>'), 'fdSum'));
      const partD = card('Part D: Amount Payable', kvs([
        ['Sl. No. 1: value of undisclosed assets outside India (as on ' + VALUED + ')', money(c.assets)], ['Tax at ' + RATE + '% of the value of the assets', money(c.taxA)],
        ['Sl. No. 1: undisclosed foreign income', money(c.income)], ['Tax at ' + RATE + '% of the income', money(c.taxI)],
        ['Amount equal to the tax (100% of the tax)', money(c.extra)], ['Sl. No. 2: fee for the assets of types 3 and 4', money(c.fee)],
        ['<b>Total amount payable</b>', '<b id="fdTotal">' + money(c.total) + '</b>']].map(r => [r[0].replace(/<\/?b>/g, ''), r[1]])) +
        (c.base1 > LIMIT1 || c.base2 > LIMIT2 ? '<div class="hint" style="color:#B91C1C;margin-top:8px" id="fdOver">' + esc(formError(f)) + '.</div>' : ''));
      let tail = '';
      if (draft) {
        const def = Date.now() >= U.dateMs(OPEN) && Date.now() <= monthEnd(U.dateMs(CLOSE)) ? U.today() : CLOSE;
        tail = card('Verification', '<div class="grid2">' + UI.field('Place', UI.input('fdPlace', f.place || ''), { req: true }) + UI.field('Date of Declaration', UI.dateInput('fdDate', f.date || def), { req: true, hint: 'Form 1 is taken from ' + OPEN + ' to ' + CLOSE + '. In the practice any day of the window can be given.' }) + '</div>' +
          '<div class="field">' + UI.check('fdAgree', 'I, ' + (fullName(u) || f.name) + ', declare that the information given in this declaration is correct and complete, that the assets and income declared are not proceeds of crime, and that I shall pay the amount determined in the order in Form 2.', false) + '</div>' +
          '<div class="btnrow"><button class="btn outline" id="fdSave">Save Draft</button><button class="btn green" id="fdSubmit">Preview and Proceed to e-Verify</button></div>');
      } else {
        const t = f.form2 ? payTerms(f, U.dateMs(f.form2.date)) : null;
        tail = card('Acknowledgement', '<p>Form 1 was submitted and e-verified on ' + esc(f.date) + ' at ' + esc(f.place) + '. The acknowledgement number is</p><p class="trn-num" id="fdAck">' + esc(f.ack) + '</p>') +
          card('Form 2: Order of the amount payable', f.form2
            ? kv3([['Order No.', f.form2.no], ['Date of the order', f.form2.date], ['Amount payable', money(f.form2.amount)], ['Pay without interest by', day(t.due)], ['Pay with interest at 1% a month by', day(t.last)]])
            : '<p>The income-tax authority passes the order in Form 2 within one month from the end of the month in which Form 1 is submitted (here, by ' + day(monthEnd(U.dateMs(f.date), 1)) + '). Until then a new Form 1 can be uploaded in place of this one. In the practice the order is issued when it is asked for.</p><div class="btnrow"><button class="btn green" id="fdF2">Receive the order in Form 2</button></div>') +
          (f.form2 ? card('Payment: Challan ITNS 289', f.pay
            ? kv3([['CRN', f.pay.crn], ['BSR Code', f.pay.bsr], ['Challan Serial No.', f.pay.serial], ['Date of Deposit', f.pay.paidOn], ['Mode', f.pay.mode], ['Amount as per Form 2', money(f.form2.amount)], ['Interest', money(f.pay.intr)], ['Total paid', money(f.pay.total)]])
            : '<p>On the portal: e-File &rsaquo; e-Pay Tax &rsaquo; New Payment &rsaquo; ' + esc(TILE) + '. The assessment year 2026-27 and the minor head are filled by the portal. A payment made under ITNS 289 by mistake is not corrected or refunded.</p><div class="btnrow"><button class="btn green" id="fdPay">Pay ' + money(f.form2.amount) + '</button></div>') : '') +
          (f.pay ? card('Form 3: Intimation of payment', f.form3
            ? kv3([['Acknowledgement No.', f.form3.no], ['Date', f.form3.date], ['Challan', 'BSR ' + f.pay.bsr + ', ' + f.pay.paidOn + ', serial no. ' + f.pay.serial]])
            : '<p>The payment is intimated to the authority in Form 3, with the BSR code, the date and the serial number of the challan.</p><div class="btnrow"><button class="btn green" id="fdF3">Submit Form 3</button></div>') : '') +
          (f.form3 ? card('Form 4: Certificate', f.form4
            ? kv3([['Certificate No.', f.form4.no], ['Date', f.form4.date]]) + '<p style="margin-top:8px">The declaration is certified as valid and paid for. What is declared is not charged again under the Income-tax Act or the Black Money Act, and no penalty or prosecution under the Black Money Act follows for it. From 2026-27 the asset is reported in Schedule FA of the return.</p>'
            : '<p>The authority issues the certificate in Form 4 within one month from the end of the month in which Form 3 is submitted (here, by ' + day(monthEnd(U.dateMs(f.form3.date), 1)) + '). In the practice it is issued when it is asked for.</p><div class="btnrow"><button class="btn green" id="fdF4">Receive the certificate in Form 4</button></div>') : '') +
          '<div class="btnrow"><button class="btn outline" id="fdPrint">Print</button><button class="btn outline" id="fdBack">All Declarations</button></div>';
      }
      const root = frame('Training: FAST-DS 2026', 'fastds', '<div style="text-align:center;margin-bottom:12px"><div class="trn-sub" style="font-size:14px">FORM 1</div><div class="hint">Declaration under rule 5 of the Foreign Assets of Small Taxpayers - Disclosure Scheme Rules, 2026 [Chapter IV of the Finance Act, 2026] &middot; ' + esc(stepOf(f)) + '</div></div>' + partA + partB + partC + partD + tail, crumbs);

      if (draft) {
        // What is typed in Part A and the verification is kept whenever the screen is drawn again
        const keep = () => change(f.id, (y) => { y.a = { address: String(UI.val('fdAddr')).trim(), mobile: String(UI.val('fdMob')).trim(), email: String(UI.val('fdMail')).trim(), passport: String(UI.val('fdPass')).trim().toUpperCase() }; y.place = String(UI.val('fdPlace')).trim(); y.date = UI.dateVal('fdDate'); });
        $('#fdAdd').onclick = () => { keep(); FastDs.item(f.id, null, again); };
        $$('[data-edit]', root).forEach(b => b.onclick = () => { keep(); FastDs.item(f.id, b.dataset.edit, again); });
        $$('[data-rm]', root).forEach(b => b.onclick = () => { keep(); change(f.id, (y) => { y.items = y.items.filter(x => x.id !== b.dataset.rm); }); again(); });
        $('#fdSave').onclick = () => { keep(); UI.toast('Draft saved', 3000, 'ok'); };
        $('#fdSubmit').onclick = () => {
          const y = keep(), ms = U.dateMs(y.date), bad = (id, msg) => { UI.mark(id, true, root); UI.toast(msg, 9000); };
          if (!y.a.address) return bad('fdAddr', 'Address is required');
          if (!y.place) return bad('fdPlace', 'Place is required');
          if (!ms || ms < U.dateMs(OPEN) || ms > U.dateMs(CLOSE)) return bad('fdDate', 'Form 1 is taken from ' + OPEN + ' to ' + CLOSE + ': no declaration is accepted before or after');
          const e = formError(y); if (e) { UI.alert('Form 1', e + '.'); return; }
          if (!UI.val('fdAgree')) return bad('fdAgree', 'Tick the declaration to verify the form');
          const t = compute(y);
          UI.modal({ title: 'Preview: Form 1', body: kv3([['PAN', y.pan], ['Entries declared', String(y.items.length)], ['Sl. No. 1: assets and income', money(t.base1)], ['Tax and the equal amount (60%)', money(t.pay1)], ['Sl. No. 2: assets of types 3 and 4', money(t.base2)], ['Fee', money(t.fee)], ['Total amount payable', money(t.total)]]) + '<p class="hint">After e-verification the form is submitted. A declaration with false particulars is void.</p>',
            buttons: [{ label: 'Edit', cls: 'outline' }, { label: 'Proceed to e-Verify', cls: 'green', onClick: (bg) => { bg.remove();
              otp('e-Verify Form 1', 'Enter the OTP sent to the mobile number linked with Aadhaar' + (y.a.mobile ? ' (' + y.a.mobile + ')' : '') + '.', () => { change(f.id, (z) => { z.ack = digits(15); z.submittedAt = Date.now(); }); UI.toast('Form 1 is submitted', 4000, 'ok'); again(); }); return false; } }] });
        };
        return;
      }
      $('#fdBack').onclick = () => go({ tab: 'fastds' });
      $('#fdPrint').onclick = () => Print.show(FastDs.printHtml(find(load(), f.id)));
      if ($('#fdF2')) $('#fdF2').onclick = () => { change(f.id, (y) => { y.form2 = { no: 'FADS/F2/2026/' + digits(8), date: y.date, amount: compute(y).total }; }); UI.toast('The order in Form 2 is received', 4000, 'ok'); again(); };
      if ($('#fdPay')) $('#fdPay').onclick = () => FastDs.pay(f.id, again);
      if ($('#fdF3')) $('#fdF3').onclick = () => otp('e-Verify Form 3', 'Enter the OTP to submit the intimation of payment.', () => { change(f.id, (y) => { y.form3 = { no: digits(15), date: y.pay.paidOn }; }); UI.toast('Form 3 is submitted', 4000, 'ok'); again(); });
      if ($('#fdF4')) $('#fdF4').onclick = () => { change(f.id, (y) => { y.form4 = { no: 'FADS/F4/2026/' + digits(8), date: y.form3.date }; }); UI.toast('The certificate in Form 4 is received', 4000, 'ok'); again(); };
    },

    // One asset or income of Part B, with the fields of its annexure
    item(fid, iid, done) {
      const f = find(load(), fid), old = (f.items.find(x => x.id === iid)) || { type: 1, kind: 'A1', py: YEARS[0], status: STATUS[0], country: COUNTRIES[0] };
      const bg = UI.modal({ title: iid ? 'Edit Asset / Income' : 'Add Asset / Income', wide: true, body: '<div class="grid2">' +
        UI.field('Type under section 133', UI.select('fiType', Object.keys(TYPES).map(k => [k, TYPES[k]]), String(old.type)), { req: true, span: true }) +
        UI.field('Category', UI.select('fiKind', Object.keys(KINDS).map(k => [k, KINDS[k]]), old.kind), { req: true }) +
        UI.field('Previous Year of acquisition / income', UI.select('fiPy', YEARS, old.py), { req: true, hint: 'The scheme covers the previous year 2025-26 and the years before it.' }) +
        UI.field('Residential Status in that year', UI.select('fiStatus', STATUS, old.status), { req: true }) +
        UI.field('Country', UI.select('fiCountry', COUNTRIES, old.country), { req: true }) +
        UI.field('Description', UI.input('fiDesc', old.desc || '', { placeholder: 'Name of the bank and account, address of the property, name of the company ...' }), { req: true, span: true, hint: 'In the practice, made-up details only.' }) +
        UI.field('Source of the funds / nature of the income', UI.input('fiSrc', old.source || '', { placeholder: 'Salary abroad, gift, dividend, interest ...' }), { span: true }) + '</div>' +
        '<div class="grid2" data-for="A1">' + UI.field('Date of opening of the account', UI.dateInput('fiOpened', old.opened || ''), { req: true }) + UI.field('Sum of all deposits up to ' + VALUED + ' (₹)', UI.input('fiCredits', old.credits || '', { type: 'number', attrs: ' step="any" min="0"' }), { req: true, hint: 'Every deposit since the account was opened; money withdrawn and put back in the same account is not counted again.' }) + '</div>' +
        '<div class="grid2" data-for="I1">' + UI.field('Amount of the income (₹)', UI.input('fiIncome', old.income || '', { type: 'number', attrs: ' step="any" min="0"' }), { req: true }) + '</div>' +
        '<div class="grid2" data-for="AX">' + UI.field('Cost of acquisition (₹)', UI.input('fiCost', old.cost || '', { type: 'number', attrs: ' step="any" min="0"' }), { req: true }) + UI.field('Market price as on ' + VALUED + ' (₹)', UI.input('fiMarket', old.market || '', { type: 'number', attrs: ' step="any" min="0"' }), { hint: 'The fair market value is the higher of the cost and this price. For an asset sold before that day: the sale price.' }) + '</div>' +
        '<div class="hint" id="fiFmv"></div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: iid ? 'Save' : 'Add', cls: 'green', onClick: (m) => {
          const o = read(m), e = !o.desc ? 'Description is required' : itemError(o); if (e) { UI.toast(e, 9000); return false; }
          change(fid, (y) => { const at = y.items.findIndex(x => x.id === iid); if (at >= 0) y.items[at] = Object.assign({ id: iid }, o); else y.items.push(Object.assign({ id: uid() }, o)); }); done();
        } }] });
      const read = (m) => { const k = UI.val('fiKind', m), o = { type: +UI.val('fiType', m), kind: k, py: UI.val('fiPy', m), status: UI.val('fiStatus', m), country: UI.val('fiCountry', m), desc: String(UI.val('fiDesc', m)).trim(), source: String(UI.val('fiSrc', m)).trim() };
        if (k === 'A1') { o.opened = UI.dateVal('fiOpened', m); o.credits = num(UI.val('fiCredits', m)); } else if (k === 'I1') o.income = num(UI.val('fiIncome', m)); else { o.cost = num(UI.val('fiCost', m)); o.market = num(UI.val('fiMarket', m)); }
        return o; };
      // The fields follow the category; income goes with type 2 and type 2 with income
      const show = () => { const k = UI.val('fiKind', bg), grp = k === 'A1' || k === 'I1' ? k : 'AX'; $$('[data-for]', bg).forEach(el => { el.style.display = el.dataset.for === grp ? '' : 'none'; }); const o = read(bg), c1 = cat(o) === 1; $('#fiFmv', bg).textContent = 'Declared at ' + money(valueOf(o)) + (c1 ? ': tax and the equal amount at 60% come to ' + money(r2(valueOf(o) * RATE * 2 / 100)) + '.' : ': covered by the one fee of ' + money(FEE) + ' for all assets of types 3 and 4.'); };
      $('#fiType', bg).onchange = () => { const t = +UI.val('fiType', bg), k = $('#fiKind', bg); if (t === 2) k.value = 'I1'; else if (k.value === 'I1') k.value = 'A1'; show(); };
      $('#fiKind', bg).onchange = () => { const k = UI.val('fiKind', bg), t = $('#fiType', bg); if (k === 'I1') t.value = '2'; else if (t.value === '2') t.value = '1'; show(); };
      $$('input', bg).forEach(el => el.addEventListener('input', show)); show();
    },

    // e-Pay Tax, Challan ITNS 289: the amount of Form 2, with interest when it is paid in the two further months
    pay(fid, done) {
      const f = find(load(), fid);
      const bg = UI.modal({ title: 'e-Pay Tax: Challan No. ITNS 289', wide: true, body: kv3([['PAN', f.pan], ['Name', f.name], ['Assessment Year', '2026-27'], ['Type of Payment (Minor Head)', minorOf(f.pan) + ' (filled by the portal)'], ['Scheme', NAME], ['Order in Form 2', f.form2.no + ' of ' + f.form2.date]]) +
        '<div class="grid2" style="margin-top:10px">' + UI.field('Payment Mode', UI.select('fpMode', MODES, MODES[0]), { req: true }) + UI.field('Date of Payment', UI.dateInput('fpDate', U.dateMs(f.form2.date) > Date.now() ? f.form2.date : U.today()), { req: true, hint: 'Today, on the real portal. In the practice another day can be given, to see the interest of a late payment.' }) + '</div><div id="fpBreak"></div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Preview and Make Payment', cls: 'green', onClick: (m) => {
          const ms = U.dateMs(UI.dateVal('fpDate', m)), t = ms ? payTerms(f, ms) : { error: 'Give the date of payment' }; if (t.error) { UI.mark('fpDate', true, m); UI.toast(t.error, 10000); return false; }
          const dt = new Date(ms), crn = String(dt.getFullYear()).slice(2) + U.pad(dt.getMonth() + 1) + digits(10), mode = UI.val('fpMode', m), date = UI.dateVal('fpDate', m); m.remove();
          UI.modal({ title: 'Preview and Make Payment', body: '<p>The Challan Reference Number (CRN) is</p><p class="trn-num" id="fpCrn">' + crn + '</p>' + kv3([['Amount', money(t.total)], ['Mode', mode]]) + '<p class="hint">On the real portal the bank\'s page opens now. Here, press Pay Now: no money moves.</p>',
            buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Pay Now', cls: 'green', onClick: () => { change(fid, (y) => { y.pay = { crn, bsr: digits(7), serial: digits(5), mode, paidOn: date, intr: t.intr, months: t.months, total: t.total }; }); UI.toast('Paid: the challan is ready. Intimate it in Form 3.', 5000, 'ok'); done(); } }] });
          return false;
        } }] });
      const draw = () => { const ms = U.dateMs(UI.dateVal('fpDate', bg)), t = ms ? payTerms(f, ms) : { error: 'Give the date of payment' };
        $('#fpBreak', bg).innerHTML = t.error ? '<div class="hint" style="color:#B91C1C">' + esc(t.error) + '.</div>' : table(['Tax break up', '#Amount (₹)'], [['Amount payable as per the order in Form 2', f.form2.amount], ['Interest at 1% for a month or part of it (' + t.months + ' month' + (t.months === 1 ? '' : 's') + ' after ' + day(t.due) + ')', t.intr]].map(r => '<tr><td class="left">' + esc(r[0]) + '</td><td class="num">' + money(r[1]) + '</td></tr>').concat(['<tr class="total"><td class="left">Total</td><td class="num" id="fpTotal">' + money(t.total) + '</td></tr>'])); };
      $('#fpDate', bg).addEventListener('change', draw); $('#fpDate', bg).addEventListener('input', draw); draw();
    },

    printHtml(f) {
      const c = compute(f), td = (v, right, bold) => '<td style="border:1px solid #999;padding:3px 5px;font-size:8.5pt' + (right ? ';text-align:right' : '') + (bold ? ';font-weight:bold;background:#f0f0f0' : '') + '">' + esc(v) + '</td>';
      const tab = (rows) => '<table style="width:100%;border-collapse:collapse;margin-bottom:8px">' + rows.map(r => '<tr>' + td(r[0], false, true) + td(r[1]) + '</tr>').join('') + '</table>', h = (t) => '<p style="margin:12px 0 4px"><b>' + esc(t) + '</b></p>', n = (v) => U.indianNumber(v);
      let body = '<div style="font-family:Arial,sans-serif;font-size:9.5pt;color:#111"><div style="text-align:center;border:2px solid #b00;color:#b00;padding:6px;font-weight:bold;margin-bottom:12px">TRAINING COPY: FOR TRAINING AND EDUCATIONAL PURPOSE ONLY. Made in BlitzBook for classroom practice; not a declaration under the scheme, and nothing was filed or paid.</div>' +
        '<div style="text-align:center"><b>FORM 1</b><br>Declaration under rule 5 of the Foreign Assets of Small Taxpayers - Disclosure Scheme Rules, 2026<br>[Chapter IV of the Finance Act, 2026]</div>' +
        h('Part A: Basic Information') + tab([['Name', f.name], ['PAN', f.pan], ['Address', f.a.address], ['Mobile', f.a.mobile || '-'], ['Email', f.a.email || '-'], ['Passport Number', f.a.passport || '-']]) +
        h('Part B and Annexures: Assets and Income') + '<table style="width:100%;border-collapse:collapse"><tr>' + ['Sr.', 'Type', 'Category', 'Previous Year', 'Residential Status', 'Country', 'Description', 'Source'].map(x => td(x, false, true)).join('') + td('Value (₹)', true, true) + '</tr>' +
        f.items.map((x, i) => '<tr>' + [i + 1, TYPES[x.type].split(':')[0], KINDS[x.kind], x.py, x.status, x.country, x.desc, x.source || ''].map(v => td(v)).join('') + td(n(valueOf(x)), true) + '</tr>').join('') + '</table>' +
        h('Part C: Summary') + tab(c.byType.map(t => [TYPES[t.type], t.n + ' entr' + (t.n === 1 ? 'y' : 'ies') + ', ₹ ' + n(t.value)])) +
        h('Part D: Amount Payable') + tab([['Value of undisclosed assets outside India (as on ' + VALUED + ')', n(c.assets)], ['Tax at ' + RATE + '%', n(c.taxA)], ['Undisclosed foreign income', n(c.income)], ['Tax at ' + RATE + '%', n(c.taxI)], ['Amount equal to the tax', n(c.extra)], ['Fee for the assets of types 3 and 4', n(c.fee)], ['Total amount payable', n(c.total)]]) +
        h('Verification') + tab([['Place', f.place || ''], ['Date', f.date || ''], ['Acknowledgement No.', f.ack || '']]);
      if (f.form2) body += h('FORM 2: Order of the amount payable') + tab([['Order No.', f.form2.no], ['Date', f.form2.date], ['Amount payable', n(f.form2.amount)]]);
      if (f.pay) body += h('Challan No. ITNS 289') + tab([['Assessment Year', '2026-27'], ['Minor Head', minorOf(f.pan)], ['CRN', f.pay.crn], ['BSR Code', f.pay.bsr], ['Challan Serial No.', f.pay.serial], ['Date of Deposit', f.pay.paidOn], ['Mode of Payment', f.pay.mode], ['Amount as per Form 2', n(f.form2.amount)], ['Interest', n(f.pay.intr)], ['Total', n(f.pay.total)]]);
      if (f.form3) body += h('FORM 3: Intimation of payment') + tab([['Acknowledgement No.', f.form3.no], ['Date', f.form3.date]]);
      if (f.form4) body += h('FORM 4: Certificate') + tab([['Certificate No.', f.form4.no], ['Date', f.form4.date], ['Certified', 'The declaration in Form 1 is valid and the amount payable under the order in Form 2 is paid.']]);
      return Print.page('FASTDS_' + f.pan + '_' + (f.ack || 'draft'), Print.PAPERS.A4.css, '12mm 10mm', body + '</div>');
    }
  };

  Object.assign(Training, { FastDs });
})(window);
