/* BlitzBook web portal - Training: TDS and TCS. What a person who deducts or collects tax does, as a classroom's
   practice under the Income-tax Act, 2025 (tax year 2026-27 onwards). Nothing is filed and no money moves; see
   training.js.

   TAN        the application for a Tax Deduction and Collection Account Number: Form 135, and Form 134 for a
              government office (together the former Form 49B).
   Challan    the tax deducted is deposited by challan ITNS 281N, payment code by payment code.
   Statement  every quarter: Form 138 salary (the former 24Q), Form 140 other payments to residents (26Q), Form 144
              payments to non-residents (27Q), Form 143 tax collected (27EQ). Challans, deductees, validation, filing.
   Then the certificates: Form 130 (salary), Form 131 (other payments), Form 133 (tax collected).
   The other forms (122, 123, 124, 128, 141 with its certificate 132, 145, 146) are in traintdsf.js. */
(function (global) {
  'use strict';
  const { panError, r2, digits, uid, fmtD, PAT, pick, load, save, fieldsHtml, fieldsRead, fieldsBad, otp, frame, go, card, kvs, kv3, table, withStates, dummyPan } = Training.kit;
  const { esc, num } = U, money = U.money, DAY = 86400000, { EPay, tyName, fyNow } = Training;
  const TAN_RE = /^[A-Z]{4}[0-9]{5}[A-Z]$/, NOPAN = 'PANNOTAVBL';

  /* The payment codes practised: [code, nature, rate % (null: the rate is worked out case by case), the limit, the
     section of the 2025 Act (Sl. = the serial number in its table), the section of the 1961 Act it was]. Read on 15 Dec 2026 from published charts of the codes (TDSMAN, TaxGuru), which
     agree on these; codes on which they differ are left out. */
  const FORMS = {
    138: { old: '24Q', t: 'Salary', cert: 130, codes: [['1002', 'Salary: employees other than of a government', null, 'Above the basic exemption', '392(1)', '192'], ['1001', 'Salary: government employees other than of the Union', null, 'Above the basic exemption', '392(1)', '192'], ['1003', 'Salary: employees of the Union Government', null, 'Above the basic exemption', '392(1)', '192']] },
    140: { old: '26Q', t: 'Payments to residents other than salary', cert: 131, codes: [['1023', 'Contract: contractor is an individual or HUF', 1, '₹30,000 a payment / ₹1,00,000 a year', '393(1) Sl. 6(i)', '194C'], ['1024', 'Contract: any other contractor', 2, '₹30,000 a payment / ₹1,00,000 a year', '393(1) Sl. 6(i)', '194C'], ['1027', 'Professional fees', 10, '₹50,000 a year', '393(1) Sl. 6(iii)', '194J'], ['1026', 'Technical services, royalty on films, call centre', 2, '₹50,000 a year', '393(1) Sl. 6(iii)', '194J'], ['1028', 'Director\'s remuneration or fees', 10, 'No limit', '393(1) Sl. 6(iii)', '194J'], ['1006', 'Commission or brokerage', 2, '₹20,000 a year', '393(1) Sl. 1(ii)', '194H'],
      ['1008', 'Rent: plant and machinery', 2, '₹50,000 a month', '393(1) Sl. 2(ii)', '194I'], ['1009', 'Rent: land, building, furniture', 10, '₹50,000 a month', '393(1) Sl. 2(ii)', '194I'], ['1019', 'Interest on securities', 10, '₹10,000 a year', '393(1) Sl. 5(i)', '193'], ['1020', 'Interest to a senior citizen', 10, '₹1,00,000 a year', '393(1) Sl. 5(ii)', '194A'], ['1021', 'Interest by a bank or post office', 10, '₹50,000 a year', '393(1) Sl. 5(ii)', '194A'], ['1022', 'Interest: others', 10, '₹10,000 a year', '393(1) Sl. 5(iii)', '194A'],
      ['1031', 'Purchase of goods', 0.1, 'The amount above ₹50 lakh a year', '393(1) Sl. 8(ii)', '194Q'], ['1067', 'Salary, interest, bonus to a partner', 10, '₹20,000 a year', '393(3) Sl. 7', '194T']] },
    144: { old: '27Q', t: 'Payments to non-residents', cert: 131, codes: [['1057', 'Any other sum payable to a non-resident', null, 'No limit', '393(2) Sl. 17', '195'], ['1039', 'Non-resident sportsperson, entertainer or sports association', 20, 'No limit', '393(2) Sl. 1', '194E']] },
    143: { old: '27EQ', t: 'Tax collected at source', cert: 133, tcs: true, codes: [['1073', 'Sale of scrap', 2, '', '394(1) Sl. 4', '206C(1)'], ['1068', 'Sale of alcoholic liquor', 2, '', '394(1) Sl. 1', '206C(1)'], ['1069', 'Sale of tendu leaves', 2, '', '394(1) Sl. 2', '206C(1)'], ['1074', 'Sale of coal, lignite or iron ore', 2, '', '394(1) Sl. 5', '206C(1)'], ['1075', 'Sale of a motor vehicle above the limit', 1, '', '394(1) Sl. 6', '206C(1F)'], ['1087', 'Foreign remittance, purposes other than education or medical treatment', 20, 'Above ₹10 lakh', '394(1) Sl. 7', '206C(1G)']] } };
  const codeOf = (form, c) => FORMS[form].codes.find(x => x[0] === String(c)), codeName = (c) => { for (const f of Object.keys(FORMS)) { const x = codeOf(f, c); if (x) return x[1]; } return ''; };
  /* Without a PAN: TDS at 20% (5% on a purchase of goods) when that is more than the rate; TCS at twice the rate or 5%,
     whichever is more, and not above 20%. */
  const noPanRate = (form, c) => { const r = num((codeOf(form, c) || [])[2]); return FORMS[form].tcs ? Math.max(r, Math.min(20, Math.max(5, r * 2))) : Math.max(r, c === '1031' ? 5 : 20); };
  const REASONS = ['Lower or nil deduction certificate', 'Declaration for no deduction (Form 121)', 'Below the limit: no tax deducted', 'Higher rate: PAN not available'];
  const QTR = { 1: 'Q1 (April - June)', 2: 'Q2 (July - September)', 3: 'Q3 (October - December)', 4: 'Q4 (January - March)' };
  // A quarter of a tax year: its first and last moments, and the due date of its statement (31 July, 31 October, 31 January, 31 May)
  const quarter = (ty, q) => ({ from: new Date(ty, q * 3, 1).getTime(), to: new Date(ty, q * 3 + 3, 1).getTime() - 1, due: q === 4 ? new Date(ty + 1, 4, 31).getTime() : new Date(ty, q * 3 + 4, 0).getTime() });
  // Tax deducted in a month is deposited by the 7th of the next; that of March by 30 April
  const depositBy = (ms) => { const d = new Date(ms); return d.getMonth() === 2 ? new Date(d.getFullYear(), 3, 30).getTime() : new Date(d.getFullYear(), d.getMonth() + 1, 7).getTime(); };
  const monthsOf = (a, b) => (new Date(b).getFullYear() - new Date(a).getFullYear()) * 12 + new Date(b).getMonth() - new Date(a).getMonth() + 1;
  const rowTax = (r) => r2(num(r.tds) + num(r.sc) + num(r.cess));
  /* The interest on a line: 1% a month from the payment to the deduction when the tax was deducted late (TDS), and 1.5%
     a month (1% for tax collected) from the deduction to the deposit when it was deposited late; a part of a month
     is a month. */
  function interestOf(form, r, ch) {
    const paid = U.dateMs(r.paidOn), ded = U.dateMs(r.dedOn), dep = ch ? U.dateMs(ch.paidOn) : 0, tax = rowTax(r), tcs = !!FORMS[form].tcs; if (!(tax > 0)) return 0;
    const late = !tcs && ded > paid ? monthsOf(paid, ded) : 0, held = dep && dep > depositBy(ded) ? monthsOf(ded, dep) : 0;
    return Math.round(tax * late * 0.01 + tax * held * (tcs ? 0.01 : 0.015));
  }
  // The fee for a late statement (section 427): ₹200 a day, not more than the tax of the statement
  const lateFee = (ret, at) => { const days = Math.max(0, Math.floor((at - quarter(ret.ty, ret.q).due) / DAY)); return Math.min(days * 200, Math.round((ret.rows || []).reduce((s, r) => s + rowTax(r), 0))); };
  const lineTax = (l) => r2(num(l.tax) + num(l.sc) + num(l.cess));
  // What a challan holds for a payment code, and how much of it the statements already use (leaving one line out)
  const inChallan = (ch, code) => r2((ch.lines || []).filter(l => l.code === code).reduce((s, l) => s + lineTax(l), 0));
  const usedOf = (d, chId, code, but) => r2(d.tds.rets.reduce((s, r) => s + (r.rows || []).filter(x => x.ch === chId && x.code === code && x.id !== but).reduce((t, x) => t + rowTax(x), 0), 0));

  // ------------------------------------------------------------ TAN
  const CATS = [['Company', 'C'], ['Branch / Division of a Company', 'C'], ['Individual / Sole Proprietor', 'P'], ['Hindu Undivided Family', 'H'], ['Firm', 'F'], ['Limited Liability Partnership', 'F'], ['Association of Persons / Body of Individuals', 'AB'], ['Trust', 'T'], ['Statutory / Autonomous Body', ''], ['Central Government', ''], ['State Government', ''], ['Local Authority', '']];
  const isGovt = (c) => ['Central Government', 'State Government', 'Local Authority'].includes(c);
  // The area code a TAN begins with, for the larger States; any other takes the first letters of its name
  const AREA = { 36: 'HYD', 37: 'VPN', 27: 'MUM', '07': 'DEL', 29: 'BLR', 33: 'CHE', 19: 'CAL', 24: 'AHM', 32: 'TVD', '08': 'JPR', '09': 'LKN', 10: 'PTN', 21: 'BBN', 23: 'BPL', '03': 'PTL', '06': 'RTK' };
  const TAN_F = [{ ty: 'head', t: 'Category and Name' }, { k: 'cat', t: 'Category of Deductor / Collector', ty: 'sel', o: CATS.map(c => c[0]), req: true }, { k: 'name', t: 'Name of the Deductor / Collector', req: true, up: true }, { k: 'pan', t: 'PAN', pat: 'pan', up: true, hint: 'Mandatory, except for a government office' }, { k: 'born', t: 'Date of Birth / Incorporation', ty: 'date' },
    { k: 'reg', t: 'CIN (company) / LLP Identification Number', up: true, ph: 'U51909TG2020PTC123456' }, { k: 'ain', t: 'Government office: Accounts Office Identification Number (AIN)' },
    { ty: 'head', t: 'Address' }, { k: 'flat', t: 'Flat / Door / Block No.', req: true }, { k: 'road', t: 'Road / Street / Area', req: true }, { k: 'city', t: 'Town / City / District', req: true }, { k: 'state', t: 'State / Union Territory', ty: 'sel', o: [], req: true }, { k: 'pin', t: 'PIN Code', req: true, pat: 'pin' }, { k: 'mobile', t: 'Mobile Number', req: true, pat: 'mobile' }, { k: 'email', t: 'Email Address', req: true, pat: 'email' },
    { ty: 'head', t: 'Person Responsible for deducting / collecting tax' }, { k: 'rname', t: 'Full Name', req: true }, { k: 'rdesig', t: 'Designation', req: true }, { k: 'rpan', t: 'PAN', req: true, pat: 'pan', up: true }, { k: 'rmobile', t: 'Mobile Number', req: true, pat: 'mobile' },
    { ty: 'head', t: 'Documents' }, { k: 'poi', t: 'Proof of Identity', ty: 'sel', o: ['Copy of PAN card', 'Certificate of registration / incorporation', 'Partnership deed', 'Trust deed', 'Certificate of the PAO / ZAO / DTO / CDDO (government)'], req: true }, { k: 'poa', t: 'Proof of Address', ty: 'sel', o: ['Electricity bill', 'Bank account statement', 'Certificate of registration / incorporation', 'Rent / Lease agreement', 'Certificate of the PAO / ZAO / DTO / CDDO (government)'], req: true },
    { k: 'ok', t: 'I declare that what is stated above is true to the best of my knowledge and belief, and that no TAN has been allotted to this deductor before.', ty: 'chk', span: true }, { k: 'place', t: 'Place', req: true }];
  function tanError(o, d) {
    const want = (CATS.find(c => c[0] === o.cat) || [])[1], gov = isGovt(o.cat);
    if (!gov && !o.pan) return ['pan', 'The PAN of the deductor is mandatory'];
    if (o.pan && want && !want.includes(o.pan[3])) return ['pan', 'The fourth letter of the PAN says who holds it: for ' + o.cat + ' it is ' + want.split('').join(' or ') + ', not ' + o.pan[3]];
    if (!gov && !o.born) return ['born', 'Give the date of birth or of incorporation'];
    if (o.born && U.dateMs(o.born) > Date.now()) return ['born', 'This date cannot be in the future'];
    if (/Company/.test(o.cat) && !/^[LU][0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}$/.test(o.reg || '')) return ['reg', 'A company gives its CIN: 21 characters, such as U51909TG2020PTC123456'];
    if (/Liability/.test(o.cat) && !/^[A-Z]{3}-?[0-9]{4}$/.test(o.reg || '')) return ['reg', 'An LLP gives its LLPIN: three letters and four digits, such as AAB-1234'];
    if (gov && !/^[0-9]{7}$/.test(o.ain || '')) return ['ain', 'A government office gives its AIN: 7 digits'];
    if (o.rpan[3] !== 'P') return ['rpan', 'The person responsible is an individual: the fourth letter of the PAN is P'];
    if (!/Branch|Government/.test(o.cat) && o.pan && d.tds.tans.some(t => t.a.pan === o.pan && t.a.cat === o.cat)) return ['pan', 'An application on this PAN is already here: a deductor has one TAN (a branch of a company may have its own)'];
    if (!o.ok) return ['ok', 'Tick the declaration'];
    return null;
  }
  function newTan(d, a) { const head = (AREA[U.stateCode(a.state)] || (U.stateName(a.state).replace(/[^A-Za-z]/g, '') + 'XXX').slice(0, 3).toUpperCase()) + ((a.name.match(/[A-Z]/) || ['A'])[0]); let t; do { t = head + digits(5) + pick('ABCDEFGHJKLMNPQRSTUVWXYZ'); } while (d.tds.tans.some(x => x.tan === t)); return t; }

  // ------------------------------------------------------------ the statement
  const payee = (form) => FORMS[form].tcs ? 'Collectee' : form === '138' ? 'Employee' : 'Deductee', deducted = (form) => FORMS[form].tcs ? 'collected' : 'deducted';
  const rowSpecs = (form, chs) => [{ k: 'pan', t: 'PAN of the ' + payee(form), req: true, up: true, dpan: true, hint: 'Type ' + NOPAN + ' when it is not available' }, { k: 'name', t: 'Name', req: true, up: true }, { k: 'code', t: 'Payment Code', ty: 'sel', o: FORMS[form].codes.map(c => [c[0], c[0] + ' - ' + c[1] + (c[2] == null ? '' : ' @ ' + c[2] + '%')]), req: true, span: true },
    { k: 'paidOn', t: 'Date of Payment / Credit', ty: 'date', req: true }, { k: 'amt', t: 'Amount Paid / Credited', ty: 'num', req: true }, { k: 'tds', t: 'Tax ' + deducted(form), ty: 'num', req: true }].concat(form === '138' || form === '144' ? [{ k: 'sc', t: 'Surcharge', ty: 'num' }, { k: 'cess', t: 'Health and Education Cess', ty: 'num' }] : [],
    [{ k: 'dedOn', t: 'Date of ' + (FORMS[form].tcs ? 'Collection' : 'Deduction'), ty: 'date', hint: 'Blank when no tax was ' + deducted(form) }, { k: 'ch', t: 'Deposited by Challan', ty: 'sel', o: chs, hint: 'Blank when no tax was ' + deducted(form) }, { k: 'reason', t: 'Reason for no, lower or higher deduction', ty: 'sel', o: REASONS }, { k: 'cert', t: 'Certificate No. (lower or nil deduction)', up: true }]);
  // What is wrong with a line: [field, words], or null
  function rowError(o, ret, d) {
    const form = ret.form, Q = quarter(ret.ty, ret.q), c = codeOf(form, o.code), tax = rowTax(o), ded = U.dateMs(o.dedOn), paid = U.dateMs(o.paidOn), none = o.pan === NOPAN, what = deducted(form);
    for (const k of ['amt', 'tds', 'sc', 'cess']) if (num(o[k]) < 0) return [k, 'An amount cannot be negative'];
    if (!none && !PAT.pan[0].test(o.pan || '')) return ['pan', 'A PAN is 5 letters, 4 digits and a letter; type ' + NOPAN + ' when it is not available'];
    if (!none && panError(o.pan)) return ['pan', panError(o.pan)];
    if (form === '138' && !none && o.pan[3] !== 'P') return ['pan', 'An employee is an individual: the fourth letter of the PAN is P'];
    if (o.code === '1023' && !none && !'PH'.includes(o.pan[3])) return ['code', 'Code 1023 is for a contractor who is an individual or a HUF; this PAN is of another holder: code 1024'];
    if (o.code === '1024' && !none && 'PH'.includes(o.pan[3])) return ['code', 'Code 1024 is for a contractor other than an individual or a HUF: code 1023'];
    if (!c) return ['code', 'Choose a payment code of Form ' + form];
    if (!(num(o.amt) > 0)) return ['amt', 'Give the amount paid or credited'];
    if (tax > num(o.amt)) return ['tds', 'The tax cannot be more than the amount paid'];
    if (tax > 0) {
      if (!ded) return ['dedOn', 'Give the date the tax was ' + what];
      if (ded < Q.from || ded > Q.to) return ['dedOn', 'The statement of ' + QTR[ret.q] + ' has the tax ' + what + ' in that quarter, ' + fmtD(new Date(Q.from)) + ' to ' + fmtD(new Date(Q.to))];
      if (!o.ch) return ['ch', 'Choose the challan the tax was deposited by'];
      const ch = d.tds.challans.find(x => x.id === o.ch); if (!ch) return ['ch', 'This challan is no longer there'];
      const has = inChallan(ch, o.code), left = r2(has - usedOf(d, o.ch, o.code, o.id));
      if (!(has > 0)) return ['ch', 'Challan ' + ch.serial + ' has no tax under the payment code ' + o.code];
      if (tax > left + 0.5) return ['ch', 'Challan ' + ch.serial + ' has ' + money(left) + ' left under the code ' + o.code + ', less than the tax of ' + money(tax)];
    } else {
      if (o.dedOn || o.ch) return [o.dedOn ? 'dedOn' : 'ch', 'No tax was ' + what + ': leave the date and the challan blank'];
      if (paid < Q.from || paid > Q.to) return ['paidOn', 'The payment is not in ' + QTR[ret.q]];
      if (!o.reason || o.reason === REASONS[3]) return ['reason', 'Give the reason no tax was ' + what];
    }
    if (o.reason === REASONS[0] && !o.cert) return ['cert', 'Give the number of the certificate for a lower or nil deduction'];
    if (tax > 0 && [REASONS[1], REASONS[2]].includes(o.reason)) return ['reason', 'With this reason no tax is ' + what];
    if (none && o.reason !== REASONS[3]) return ['reason', 'Without a PAN the higher rate applies: choose that reason'];
    if (!none && o.reason === REASONS[3]) return ['reason', 'The PAN is given: the higher rate for want of a PAN does not apply'];
    if (c[2] != null && tax > 0 && o.reason !== REASONS[0]) {
      const rate = none ? noPanRate(form, o.code) : c[2], should = Math.round(num(o.amt) * rate / 100);
      if (Math.abs(num(o.tds) - should) > 1) return ['tds', 'The tax on ' + money(o.amt) + ' at ' + rate + '% is ' + money(should) + (none ? ' (no PAN)' : '') + (o.code === '1031' ? '. Enter the amount above ₹50 lakh, on which the tax is deducted' : '')];
    }
    if (none && c[2] == null && form === '144' && num(o.tds) < Math.round(num(o.amt) * 0.2) - 1) return ['tds', 'Without a PAN the tax is at least 20%: ' + money(Math.round(num(o.amt) * 0.2))];
    return null;
  }
  const ANN = [{ k: 'gross', t: 'Gross Salary', ty: 'num', req: true }, { k: 'std', t: 'Standard deduction and exempt allowances', ty: 'num' }, { k: 'other', t: 'Other income reported by the employee', ty: 'num' }, { k: 'via', t: 'Deductions under Chapter VIII', ty: 'num' }, { k: 'tax', t: 'Tax on total income, with surcharge and cess', ty: 'num', req: true }, { k: 'old', t: 'The employee opted for the old tax regime', ty: 'chk' }];
  const annIncome = (a) => Math.max(0, Math.round((num(a.gross) - num(a.std) + num(a.other) - num(a.via)) / 10) * 10);
  const payees = (ret) => { const m = new Map(); (ret.rows || []).forEach(r => { const k = r.pan === NOPAN ? NOPAN + '|' + r.name : r.pan, o = m.get(k) || { key: k, pan: r.pan, name: r.name, amt: 0, tax: 0, rows: [] }; o.amt = r2(o.amt + num(r.amt)); o.tax = r2(o.tax + rowTax(r)); o.rows.push(r); m.set(k, o); }); return Array.from(m.values()); };
  /* The validation of the file (the FVU): stop = what it does not pass, warn = what is passed and followed by a demand
     (interest and late fee not paid). at = the day of filing. */
  function validate(d, ret, at) {
    const stop = [], warn = [], chOf = (id) => d.tds.challans.find(c => c.id === id), rows = ret.rows || [];
    if (!rows.length) stop.push('The statement has no ' + payee(ret.form).toLowerCase() + ': add at least one line.');
    rows.forEach((r, i) => { const e = rowError(r, ret, d); if (e) stop.push('Line ' + (i + 1) + ' (' + r.name + '): ' + e[1] + '.'); });
    if (ret.form === '138' && ret.q === 4) payees(ret).forEach(p => { if (!(ret.ann || {})[p.key]) stop.push('Annexure II: the salary details of ' + p.name + ' are not given.'); });
    const chs = Array.from(new Set(rows.map(r => r.ch).filter(Boolean))).map(chOf).filter(Boolean), intr = rows.reduce((s, r) => s + interestOf(ret.form, r, chOf(r.ch)), 0), fee = lateFee(ret, at), paidI = chs.reduce((s, c) => s + num(c.intr), 0), paidF = chs.reduce((s, c) => s + num(c.fee), 0);
    if (intr > paidI) warn.push('Interest for late deduction or deposit comes to ' + money(intr) + '; the challans hold ' + money(paidI) + '. The rest is demanded with the processing.');
    if (fee > paidF) warn.push('The statement is late: the fee of section 427 comes to ' + money(fee) + ' (₹200 a day, not above the tax of the statement); the challans hold ' + money(paidF) + '.');
    rows.forEach(r => { if (r.pan === NOPAN) warn.push(r.name + ' has no PAN: no credit of the tax reaches this ' + payee(ret.form).toLowerCase() + '.'); });
    return { stop, warn, intr, fee, chs };
  }
  const tys = () => { const out = []; for (let y = Math.max(2026, fyNow()); y >= 2026; y--) out.push([y, tyName(y)]); return out; };

  const Tds = {
    open(p) { if (p.r) return Tds.ret(p.r); if (p.v === 'pay') return Tds.pay(p); return Tds.home(); },
    home() {
      const d = load(), T = d.tds, of = (id) => T.tans.find(t => t.id === id) || { a: {} };
      const root = frame('Training: TDS / TCS', 'tds', card('Tax Deduction and Collection at Source', '<p>Practise what a deductor does: apply for a <b>TAN</b>, deposit the tax by <b>challan</b>, and file the <b>statement</b> of the quarter. The forms are those of the Income-tax Act, 2025, which applies to tax deducted from 1 April 2026.</p>' +
        table(['Form', 'For', 'Was', 'Certificate'], Object.keys(FORMS).map(f => '<tr><td><b>Form ' + f + '</b></td><td class="left">' + esc(FORMS[f].t) + '</td><td>' + FORMS[f].old + '</td><td>Form ' + FORMS[f].cert + '</td></tr>')) +
        '<div class="btnrow"><button class="btn green" id="tdTan">Apply for TAN</button><button class="btn blue" id="tdPay">Pay TDS / TCS</button><button class="btn" id="tdNew">New Statement</button><button class="btn outline" id="tdForms">TDS Forms</button><button class="btn outline" id="tdCodes">Rates and Payment Codes</button></div>') +
        '<div class="trn-h" style="margin-top:14px">TAN applications</div>' + table(['Deductor', 'Category', 'Form', 'Acknowledgement No.', 'Status', 'TAN', ''], T.tans.map(t => '<tr><td class="left"><b>' + esc(t.a.name) + '</b><div class="small muted">' + esc(t.a.pan || '') + '</div></td><td class="left">' + esc(t.a.cat) + '</td><td>' + t.form + '</td><td>' + esc(t.ack) + '</td><td><span class="pill ' + (t.tan ? 'ok' : 'warn') + '">' + (t.tan ? 'Allotted' : 'Under process') + '</span></td><td><b>' + esc(t.tan || '-') + '</b></td><td class="actions">' + (t.tan ? '<button class="btn sm outline" data-let="' + t.id + '">TAN Letter</button>' : '<button class="btn sm green" data-allot="' + t.id + '" title="The Income Tax Department\'s step">Allot TAN</button>') + '<button class="btn sm red" data-delt="' + t.id + '">Delete</button></td></tr>'), 'tdTans', 'No application yet. Press Apply for TAN.') +
        '<div class="trn-h" style="margin-top:14px">Statements</div>' + table(['TAN', 'Form', 'Tax Year', 'Quarter', '#Tax (₹)', 'Status', 'Token No.', ''], T.rets.map(r => '<tr><td><b>' + esc(of(r.tan).tan || '') + '</b><div class="small muted">' + esc(of(r.tan).a.name || '') + '</div></td><td>' + r.form + '</td><td>' + tyName(r.ty) + '</td><td>' + esc(QTR[r.q]) + '</td><td class="num">' + money((r.rows || []).reduce((s, x) => s + rowTax(x), 0)) + '</td><td><span class="pill ' + (r.status === 'Filed' ? 'ok' : 'warn') + '">' + esc(r.status) + '</span></td><td>' + esc(r.token || '-') + '</td><td class="actions"><button class="btn sm" data-or="' + r.id + '">' + (r.status === 'Filed' ? 'View' : 'Continue') + '</button><button class="btn sm red" data-dr="' + r.id + '">Delete</button></td></tr>'), 'tdRets', 'No statement yet.') + Training.TdsForms.section(d), ['TDS / TCS']);
      const on = (a, fn) => $$('[data-' + a + ']', root).forEach(b => b.onclick = () => fn(b.dataset[a])), have = () => { if (load().tds.tans.some(t => t.tan)) return true; UI.alert('TAN needed', 'Apply for a TAN first: the tax is deposited and the statement is filed under it.'); return false; };
      Training.TdsForms.wire(root); $('#tdForms').onclick = () => Training.TdsForms.list(); $('#tdTan').onclick = () => Tds.apply(); $('#tdPay').onclick = () => { if (have()) go({ tab: 'tds', v: 'pay' }); }; $('#tdNew').onclick = () => { if (have()) Tds.start(); };
      $('#tdCodes').onclick = () => UI.modal({ title: 'Rates and Payment Codes (tax year 2026-27)', wide: true, body: Object.keys(FORMS).map(f => '<div class="trn-sub" style="margin:10px 0 6px">Form ' + f + ': ' + esc(FORMS[f].t) + '</div>' + table(['Code', 'Nature of Payment', '#Rate', 'Limit', 'Section'], FORMS[f].codes.map(c => '<tr><td><b>' + c[0] + '</b></td><td class="left">' + esc(c[1]) + '</td><td class="num">' + (c[2] == null ? 'As applicable' : c[2] + '%') + '</td><td class="left">' + esc(c[3] || '-') + '</td><td>' + esc(c[4]) + '</td></tr>'))).join('') + '<div class="hint" style="margin-top:8px">The payments a class practises, not every code. Without a PAN: 20% (5% on a purchase of goods) for tax deducted; twice the rate or 5%, whichever is more, up to 20%, for tax collected. Check a rate on the department\'s site before using it for a real payment.</div>', buttons: [{ label: 'Close', cls: 'outline' }] });
      on('allot', id => { const x = load(), t = x.tds.tans.find(y => y.id === id); t.tan = newTan(x, t.a); t.allottedAt = Date.now(); save(x); UI.modal({ title: 'TAN allotted', body: '<p>The Tax Deduction and Collection Account Number of ' + esc(t.a.name) + ' is</p><p class="trn-num" id="tdTanNo">' + esc(t.tan) + '</p><p class="hint">It is quoted on every challan, statement and certificate. A dummy number, for the practice only.</p>', buttons: [{ label: 'OK', cls: 'green', onClick: () => go({ tab: 'tds' }) }] }); });
      on('let', id => Print.show(Tds.letterHtml(id))); on('or', id => go({ tab: 'tds', r: id }));
      on('delt', id => UI.confirm('Delete TAN', 'Delete this application, and the challans and statements under its TAN?', () => { const x = load(); ['challans', 'rets'].forEach(k => { x.tds[k] = x.tds[k].filter(y => y.tan !== id); }); x.tds.tans = x.tds.tans.filter(y => y.id !== id); save(x); go({ tab: 'tds' }); }, 'Delete'));
      on('dr', id => UI.confirm('Delete statement', 'Delete this practice statement?', () => { const x = load(); x.tds.rets = x.tds.rets.filter(y => y.id !== id); save(x); go({ tab: 'tds' }); }, 'Delete'));
    },
    apply() {
      const specs = withStates(TAN_F);
      const bg = UI.modal({ title: 'Application for allotment of TAN (Form 135 / Form 134)', wide: true, body: '<div class="hint" style="margin-bottom:8px"><b id="tnForm">Form 135</b>. Form 134 is for the Central Government, a State Government or a local authority; Form 135 is for every other deductor. <button type="button" class="link" id="tnPan">Generate dummy PANs</button></div>' + fieldsHtml(specs, {}, 'tn_') + '<div class="hint">The fee is ₹77 with GST. In the practice nothing is paid or uploaded.</div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Submit', cls: 'green', onClick: (bg) => {
          const a = fieldsRead(specs, bg, 'tn_'); if (fieldsBad(specs, a, bg, 'tn_')) return false;
          const e = tanError(a, load()); if (e) { UI.mark('tn_' + e[0], true, bg); UI.toast(e[1], 7000); return false; }
          otp('Verify the application', 'Enter the OTP sent to ' + a.mobile + ' and ' + a.email + '.', () => { const x = load(), t = { id: uid(), createdAt: Date.now(), form: isGovt(a.cat) ? '134' : '135', a, ack: digits(14) }; x.tds.tans.push(t); save(x);
            UI.modal({ title: 'Application submitted', body: '<p>Form ' + t.form + ' is submitted. The acknowledgement number is</p><p class="trn-num" id="tnAck">' + t.ack + '</p><p>It cannot be changed now. The TAN is allotted by the Income Tax Department: in the practice press <b>Allot TAN</b> on the application.</p>', buttons: [{ label: 'OK', cls: 'green', onClick: () => go({ tab: 'tds' }) }] }); });
        } }] });
      const cat = $('#tn_cat', bg); cat.addEventListener('change', () => { $('#tnForm', bg).textContent = isGovt(cat.value) ? 'Form 134' : 'Form 135'; });
      $('#tnPan', bg).onclick = () => { const w = ((CATS.find(c => c[0] === cat.value) || [0, 'C'])[1] || 'C')[0]; $('#tn_pan', bg).value = dummyPan(w); $('#tn_rpan', bg).value = dummyPan('P'); };
    },
    // ---------------------------------------------------------- the challan, ITNS 281N
    pay(p) {
      const d = load(), tans = d.tds.tans.filter(t => t.tan); if (!tans.length) return Tds.home();
      const yrs = tys(), all = Object.keys(FORMS).reduce((l, f) => l.concat(FORMS[f].codes.map(c => [c[0], c[0] + ' - ' + c[1]])), []), rows = d.tds.challans.slice().sort((a, b) => num(b.createdAt) - num(a.createdAt)), who = (id) => tans.find(t => t.id === id) || { a: {} };
      const line = () => '<tr><td>' + '<select data-l="code"><option value="">Select</option>' + all.map(c => '<option value="' + c[0] + '">' + esc(c[1]) + '</option>').join('') + '</select></td>' + ['tax', 'sc', 'cess'].map(k => '<td class="num"><input type="number" min="0" step="1" data-l="' + k + '" style="width:120px;text-align:right"></td>').join('') + '<td class="actions"><button type="button" class="btn sm red" data-lx>Remove</button></td></tr>';
      const root = frame('Training: Pay TDS / TCS', 'tds', card('New Payment: TDS / TCS Payable by Taxpayer (200)', '<div class="grid2">' + UI.field('TAN', UI.select('tpT', tans.map(t => [t.id, t.tan + '  ' + t.a.name]), p.t || tans[0].id), { req: true }) + UI.field('Tax Year (Income-tax Act, 2025)', UI.select('tpY', yrs, yrs[0][0]), { req: true }) + UI.field('Deductee Type (Major Head)', UI.select('tpD', [['0021', 'Other than companies (0021)'], ['0020', 'Company deductees (0020)']], '0021'), { req: true, hint: 'Companies and other deductees are paid by separate challans' }) + UI.field('Residential Status', UI.select('tpR', ['Resident', 'Non-Resident'], 'Resident'), { req: true }) + '</div>' +
        '<div class="trn-sub" style="margin:10px 0 6px">Section-wise payment details</div><div class="tablewrap"><table class="list" id="tpL"><thead><tr><th>Payment Code</th><th class="num">Tax (₹)</th><th class="num">Surcharge (₹)</th><th class="num">Cess (₹)</th><th></th></tr></thead><tbody>' + line() + '</tbody></table></div><div class="btnrow"><button class="btn sm outline" id="tpAdd">Add a code</button></div>' +
        '<div class="trn-sub" style="margin:10px 0 6px">Other payments</div><div class="grid2">' + [['tpI', 'Interest'], ['tpF', 'Fee u/s 427 (late statement)'], ['tpP', 'Penalty'], ['tpO', 'Others']].map(x => UI.field(x[1], UI.input(x[0], '', { type: 'number', attrs: ' min="0" step="1"' }))).join('') + '</div><div class="hint">The tax deducted in a month is deposited by the 7th of the next month, that of March by 30 April. After that interest runs at 1.5% a month.</div>' +
        '<div class="btnrow"><button class="btn outline" id="tpBack">Back</button><span style="margin-left:auto"></span><button class="btn green" id="tpGo">Continue</button></div>') +
        '<div class="trn-h" style="margin-top:14px">Payment History</div>' + table(['CRN', 'TAN', 'Tax Year', 'Codes', 'Date', 'BSR Code', 'Challan No.', '#Amount (₹)', ''], rows.map(c => '<tr><td><b>' + esc(c.crn) + '</b></td><td>' + esc(who(c.tan).tan || '') + '</td><td>' + tyName(c.ty) + '</td><td>' + esc(c.lines.map(l => l.code).join(', ') || '-') + '</td><td>' + esc(c.paidOn) + '</td><td>' + esc(c.bsr) + '</td><td>' + esc(c.serial) + '</td><td class="num">' + money(c.total) + '</td><td class="actions"><button class="btn sm outline" data-rc="' + c.id + '">Challan Receipt</button></td></tr>'), 'tpHist', 'No payment yet.'), ['TDS / TCS', 'e-Pay Tax']);
      const wire = () => $$('[data-lx]', root).forEach(b => b.onclick = () => { if ($$('#tpL tbody tr', root).length > 1) b.closest('tr').remove(); }); wire();
      $('#tpAdd').onclick = () => { if ($$('#tpL tbody tr', root).length >= 20) { UI.toast('A challan takes up to 20 payment codes'); return; } $('#tpL tbody', root).insertAdjacentHTML('beforeend', line()); wire(); };
      $('#tpBack').onclick = () => go({ tab: 'tds' });
      $$('[data-rc]', root).forEach(b => b.onclick = () => Print.show(Tds.receiptHtml(b.dataset.rc)));
      $('#tpGo').onclick = () => {
        const lines = $$('#tpL tbody tr', root).map(tr => ({ code: $('[data-l=code]', tr).value, tax: num($('[data-l=tax]', tr).value), sc: num($('[data-l=sc]', tr).value), cess: num($('[data-l=cess]', tr).value) })).filter(l => l.code || lineTax(l)), x4 = ['tpI', 'tpF', 'tpP', 'tpO'].map(k => num(UI.val(k)));
        const ch = { tan: UI.val('tpT'), ty: +UI.val('tpY'), major: UI.val('tpD'), res: UI.val('tpR'), lines, intr: x4[0], fee: x4[1], pen: x4[2], oth: x4[3] }, e = Tds.payCheck(ch);
        if (e) { UI.toast(e, 7000); return; }
        const total = r2(lines.reduce((s, l) => s + lineTax(l), 0) + x4.reduce((s, v) => s + v, 0)), t = who(ch.tan);
        EPay.pay({ title: 'e-Pay Tax: Pay TDS / TCS', rows: Tds.chRows(ch, t), amounts: Tds.chAmounts(ch), total, check: (ms) => ms < new Date(ch.ty, 3, 1).getTime() ? 'The tax year ' + tyName(ch.ty) + ' began on 01/04/' + ch.ty : '', done: (paid) => { const x = load(); x.tds.challans.push(Object.assign(paid, ch)); save(x); UI.toast('Paid: challan ' + paid.serial, 4000, 'ok'); go({ tab: 'tds', v: 'pay', t: ch.tan }); } });
      };
    },
    payCheck(ch) {
      const all = ch.lines.reduce((l, x) => l.concat([x.tax, x.sc, x.cess]), [ch.intr, ch.fee, ch.pen, ch.oth]).map(num);
      if (all.some(v => v < 0 || v !== Math.floor(v))) return 'A challan is in whole rupees, and no amount is negative';
      if (ch.lines.some(l => !l.code)) return 'Choose the payment code of every line'; if (ch.lines.some(l => !(l.tax > 0))) return 'Give the tax of every payment code';
      if (new Set(ch.lines.map(l => l.code)).size !== ch.lines.length) return 'A payment code is entered once in a challan';
      const nr = ch.lines.filter(l => codeOf('144', l.code)), bad = ch.res === 'Non-Resident' ? ch.lines.find(l => !codeOf('144', l.code) && !codeOf('138', l.code)) : nr[0];
      if (bad) return 'Code ' + bad.code + ' is for a ' + (ch.res === 'Resident' ? 'non-resident' : 'resident') + ': change the residential status';
      return all.some(v => v > 0) ? '' : 'Enter the amount to pay';
    },
    chRows: (c, t) => [['ITNS No.', '281N'], ['TAN', t.tan || ''], ['Name', t.a.name || ''], ['Tax Year', tyName(c.ty)], ['Major Head', c.major === '0020' ? 'Corporation Tax (0020)' : 'Income Tax (Other than Companies) (0021)'], ['Minor Head', 'TDS / TCS Payable by Taxpayer (200)'], ['Residential Status', c.res]],
    chAmounts: (c) => c.lines.map(l => [l.code + ' ' + codeName(l.code), lineTax(l)]).concat([['Interest', num(c.intr)], ['Fee u/s 427', num(c.fee)], ['Penalty', num(c.pen)], ['Others', num(c.oth)]]),
    receiptHtml(id) { const d = load(), c = d.tds.challans.find(x => x.id === id), t = d.tds.tans.find(x => x.id === c.tan) || { a: {} }; return EPay.html(c, Tds.chRows(c, t), Tds.chAmounts(c).map(a => [a[0], U.indianNumber(a[1])])); },
    // ---------------------------------------------------------- the quarterly statement
    start() {
      const d = load(), tans = d.tds.tans.filter(t => t.tan), yrs = tys(); let ty = fyNow(), q = new Date().getMonth() >= 3 ? Math.floor((new Date().getMonth() - 3) / 3) : 4; if (q === 0) { ty--; q = 4; } if (ty < 2026) { ty = 2026; q = 1; }
      UI.modal({ title: 'New Statement', body: UI.field('TAN', UI.select('tsT', tans.map(t => [t.id, t.tan + '  ' + t.a.name]), tans[0].id), { req: true }) + UI.field('Form', UI.select('tsF', Object.keys(FORMS).map(f => [f, 'Form ' + f + ': ' + FORMS[f].t + ' (formerly ' + FORMS[f].old + ')']), '140'), { req: true }) + UI.field('Tax Year', UI.select('tsY', yrs, ty), { req: true }) + UI.field('Quarter', UI.select('tsQ', Object.keys(QTR).map(k => [k, QTR[k]]), q), { req: true }) + '<div class="hint">Due dates: 31 July, 31 October, 31 January and 31 May.</div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Continue', cls: 'green', onClick: (bg) => {
          const o = { tan: UI.val('tsT', bg), form: UI.val('tsF', bg), ty: +UI.val('tsY', bg), q: +UI.val('tsQ', bg) }, Q = quarter(o.ty, o.q), x = load();
          if (Date.now() <= Q.to) { UI.mark('tsQ', true, bg); UI.toast('The statement of ' + QTR[o.q] + ' is filed after the quarter is over, from ' + fmtD(new Date(Q.to + 1)), 6000); return false; }
          let r = x.tds.rets.find(y => y.tan === o.tan && y.form === o.form && y.ty === o.ty && y.q === o.q); if (!r) { r = Object.assign(o, { id: uid(), createdAt: Date.now(), status: 'Draft', rows: [], ann: {} }); x.tds.rets.push(r); save(x); }
          go({ tab: 'tds', r: r.id });
        } }] });
    },
    keep(id, fn) { const x = load(), r = x.tds.rets.find(y => y.id === id); fn(r, x); if (r.status !== 'Filed') delete r.validAt; save(x); go({ tab: 'tds', r: id }); },
    ret(id) {
      const d = load(), r = d.tds.rets.find(x => x.id === id), t = r && d.tds.tans.find(x => x.id === r.tan); if (!r || !t) return Tds.home();
      const filed = r.status === 'Filed', Q = quarter(r.ty, r.q), v = validate(d, r, r.filedAt || Date.now()), chOf = (x) => d.tds.challans.find(c => c.id === x), P = payee(r.form), full = r.form === '138' || r.form === '144', annex = r.form === '138' && r.q === 4;
      const root = frame('Training: Form ' + r.form, 'tds', card('', kvs([['Form', '<b>Form ' + r.form + '</b> ' + esc(FORMS[r.form].t)], ['TAN', '<b>' + esc(t.tan) + '</b>'], ['Name', esc(t.a.name)], ['PAN', esc(t.a.pan || '-')], ['Person responsible', esc(t.a.rname + ', ' + t.a.rdesig)], ['Tax Year', tyName(r.ty)], ['Quarter', esc(QTR[r.q])], ['Due Date', esc(fmtD(new Date(Q.due)))], ['Status', '<span class="pill ' + (filed ? 'ok' : 'warn') + '">' + esc(r.status) + '</span>' + (r.token ? '   Token ' + esc(r.token) + ' on ' + esc(fmtD(new Date(r.filedAt))) : '')]])) +
        card('Challan details', table(['Challan No.', 'BSR Code', 'Date of Deposit', 'Codes', '#Tax (₹)', '#Interest (₹)', '#Fee (₹)', '#Used in this statement (₹)'], v.chs.map(c => '<tr><td><b>' + esc(c.serial) + '</b></td><td>' + esc(c.bsr) + '</td><td>' + esc(c.paidOn) + '</td><td>' + esc(c.lines.map(l => l.code).join(', ')) + '</td><td class="num">' + money(c.lines.reduce((s, l) => s + lineTax(l), 0)) + '</td><td class="num">' + money(c.intr) + '</td><td class="num">' + money(c.fee) + '</td><td class="num">' + money(r.rows.filter(x => x.ch === c.id).reduce((s, x) => s + rowTax(x), 0)) + '</td></tr>'), 'tsChs', 'The challans appear here when a line names them.') + (filed ? '' : '<div class="btnrow"><button class="btn sm blue" id="tsPay">Pay TDS / TCS</button></div>')) +
        card((r.form === '138' ? 'Annexure I: ' : 'Annexure: ') + P + ' details', (filed ? '' : '<div class="btnrow"><button class="btn green" id="tsAdd">Add ' + P + '</button></div>') + table(['#Sr.', 'PAN', 'Name', 'Code', 'Paid on', '#Amount (₹)', '#Tax ' + deducted(r.form) + ' (₹)', 'On', 'Challan', 'Reason', ''], r.rows.map((x, i) => '<tr><td class="num">' + (i + 1) + '</td><td>' + esc(x.pan) + '</td><td class="left"><b>' + esc(x.name) + '</b></td><td title="' + esc(codeName(x.code)) + '">' + esc(x.code) + '</td><td>' + esc(x.paidOn) + '</td><td class="num">' + money(x.amt) + '</td><td class="num">' + money(rowTax(x)) + '</td><td>' + esc(x.dedOn || '-') + '</td><td>' + esc((chOf(x.ch) || {}).serial || '-') + '</td><td class="left">' + esc(x.reason || '-') + '</td><td class="actions">' + (filed ? '' : '<button class="btn sm outline" data-re="' + x.id + '">Edit</button><button class="btn sm red" data-rx="' + x.id + '">Delete</button>') + '</td></tr>')
          .concat(r.rows.length ? ['<tr class="total"><td class="left" colspan="5">Total</td><td class="num">' + money(r.rows.reduce((s, x) => s + num(x.amt), 0)) + '</td><td class="num" id="tsTotal">' + money(r.rows.reduce((s, x) => s + rowTax(x), 0)) + '</td><td colspan="4"></td></tr>'] : []), 'tsRows', 'No line yet.')) +
        (annex ? card('Annexure II: salary details of the year', '<div class="hint" style="margin-bottom:8px">Given once a year, with the statement of the last quarter.</div>' + table(['Employee', '#Gross Salary (₹)', '#Total Income (₹)', '#Tax on it (₹)', 'Regime', ''], payees(r).map(p => { const a = (r.ann || {})[p.key]; return '<tr><td class="left"><b>' + esc(p.name) + '</b><div class="small muted">' + esc(p.pan) + '</div></td><td class="num">' + (a ? money(a.gross) : '-') + '</td><td class="num">' + (a ? money(annIncome(a)) : '-') + '</td><td class="num">' + (a ? money(a.tax) : '-') + '</td><td>' + (a ? (a.old ? 'Old' : 'New') : '-') + '</td><td class="actions">' + (filed ? '' : '<button class="btn sm" data-an="' + esc(p.key) + '">' + (a ? 'Edit' : 'Fill') + '</button>') + '</td></tr>'; }), 'tsAnn', 'Add the employees first.')) : '') +
        card('Validation and filing', '<div class="hint">The file is checked by the File Validation Utility (FVU) before it is uploaded on the e-filing portal under the TAN login, or taken to a TIN facilitation centre.</div>' + (r.validAt || filed ? '<p id="tsValid"><span class="pill ok">Validated</span> No error in the file.</p>' + (v.warn.length ? '<ul style="margin:6px 0 0 18px">' + v.warn.map(w => '<li>' + esc(w) + '</li>').join('') + '</ul>' : '') : '') +
          '<div class="btnrow"><button class="btn outline" id="tsBack">Back</button><button class="btn outline" id="tsPrev">Preview</button><span style="margin-left:auto"></span>' + (filed ? '' : '<button class="btn blue" id="tsVal">Validate</button><button class="btn green" id="tsFile"' + (r.validAt ? '' : ' disabled') + '>File Statement</button>') + '</div>') +
        (filed ? card('Certificates: Form ' + FORMS[r.form].cert, r.form === '138' && r.q !== 4 ? '<p class="hint">The certificate of salary, Form 130, is given once a year, after the statement of the last quarter.</p>' : table([P, 'PAN', '#Amount (₹)', '#Tax (₹)', ''], payees(r).filter(p => p.tax > 0 && p.pan !== NOPAN).map(p => '<tr><td class="left"><b>' + esc(p.name) + '</b></td><td>' + esc(p.pan) + '</td><td class="num">' + money(p.amt) + '</td><td class="num">' + money(p.tax) + '</td><td class="actions"><button class="btn sm outline" data-ce="' + esc(p.key) + '">Form ' + FORMS[r.form].cert + '</button></td></tr>'), 'tsCerts')) : ''), ['TDS / TCS', 'Form ' + r.form, QTR[r.q]]);
      $('#tsBack').onclick = () => go({ tab: 'tds' }); $('#tsPrev').onclick = () => Print.show(Tds.statementHtml(id));
      $$('[data-ce]', root).forEach(b => b.onclick = () => Print.show(Tds.certHtml(id, b.dataset.ce)));
      if (filed) return;
      $('#tsPay').onclick = () => go({ tab: 'tds', v: 'pay', t: t.id }); $('#tsAdd').onclick = () => Tds.line(r, null, full);
      $$('[data-re]', root).forEach(b => b.onclick = () => Tds.line(r, r.rows.find(x => x.id === b.dataset.re), full));
      $$('[data-rx]', root).forEach(b => b.onclick = () => UI.confirm('Delete line', 'Delete this line?', () => Tds.keep(id, y => { y.rows = y.rows.filter(x => x.id !== b.dataset.rx); }), 'Delete'));
      $$('[data-an]', root).forEach(b => b.onclick = () => { const key = b.dataset.an, p = payees(r).find(x => x.key === key); UI.modal({ title: 'Salary details: ' + p.name, wide: true, body: fieldsHtml(ANN, (r.ann || {})[key] || { gross: p.amt }, 'ta_'), buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Save', cls: 'green', onClick: (bg) => { const a = fieldsRead(ANN, bg, 'ta_'); if (fieldsBad(ANN, a, bg, 'ta_')) return false; if (Object.keys(a).some(k => num(a[k]) < 0)) { UI.toast('An amount cannot be negative'); return false; } if (num(a.gross) < p.amt) { UI.mark('ta_gross', true, bg); UI.toast('The salary of the year is not less than that of the quarter, ' + money(p.amt)); return false; } Tds.keep(id, y => { y.ann = Object.assign({}, y.ann, { [key]: a }); }); } }] }); });
      $('#tsVal').onclick = () => { const w = validate(load(), r, Date.now()); if (w.stop.length) { UI.modal({ title: 'Validation: ' + w.stop.length + ' error' + (w.stop.length === 1 ? '' : 's'), body: '<ol id="tsErrs" style="margin:0 0 0 18px">' + w.stop.map(s => '<li>' + esc(s) + '</li>').join('') + '</ol>', buttons: [{ label: 'OK' }] }); return; } const x = load(); x.tds.rets.find(y => y.id === id).validAt = Date.now(); save(x); UI.toast('The file is validated', 3000, 'ok'); go({ tab: 'tds', r: id }); };
      $('#tsFile').onclick = () => {
        if (validate(load(), r, Date.now()).stop.length) { UI.toast('The statement does not pass the validation any more: validate it again'); return; }
        UI.modal({ title: 'File Form ' + r.form + ' for ' + QTR[r.q], body: '<div class="field">' + UI.check('tsDecl', 'I, ' + t.a.rname + ', hereby certify that all the particulars furnished above are correct and complete.', false) + '</div>' + (v.warn.length ? '<div class="hint">' + esc(v.warn[0]) + '</div>' : ''), buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'File with EVC', cls: 'green', onClick: (bg) => {
          if (!UI.val('tsDecl', bg)) { UI.toast('Tick the declaration to file'); return false; }
          otp('File with EVC', 'Enter the OTP sent to the mobile number of the person responsible.', () => { const x = load(), y = x.tds.rets.find(z => z.id === id); y.status = 'Filed'; y.filedAt = Date.now(); y.token = digits(15); save(x);
            UI.modal({ title: 'Form ' + r.form + ' filed', body: '<p>The statement of TAN ' + esc(t.tan) + ' for ' + esc(QTR[r.q]) + ' of ' + tyName(r.ty) + ' is accepted. The token number is</p><p class="trn-num" id="tsToken">' + y.token + '</p><p>A mistake found later is corrected in a correction statement that quotes this number.</p>', buttons: [{ label: 'OK', cls: 'green', onClick: () => go({ tab: 'tds', r: id }) }] }); });
        } }] });
      };
    },
    line(r, old) {
      const d = load(), form = r.form, mine = d.tds.challans.filter(c => c.tan === r.tan && c.ty === r.ty && c.lines.some(l => codeOf(form, l.code))), specs = rowSpecs(form, mine.map(c => [c.id, c.serial + ' of ' + c.paidOn + ' (' + c.lines.map(l => l.code + ': ' + money(lineTax(l))).join(', ') + ')']));
      const bg = UI.modal({ title: (old ? 'Edit ' : 'Add ') + payee(form), wide: true, body: (mine.length ? '' : '<div class="hint red" style="margin-bottom:8px">No challan of this TAN has a payment code of Form ' + form + ' yet: a line with tax names the challan it was deposited by. Press Pay TDS / TCS first.</div>') + fieldsHtml(specs, old || {}, 'tr_'),
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Save', cls: 'green', onClick: (bg) => {
          const o = fieldsRead(specs, bg, 'tr_', { id: old ? old.id : uid() }); if (fieldsBad(specs, o, bg, 'tr_')) return false;
          const e = rowError(o, r, load()); if (e) { UI.mark('tr_' + e[0], true, bg); UI.toast(e[1], 8000); return false; }
          Tds.keep(r.id, y => { const at = y.rows.findIndex(x => x.id === o.id); if (at >= 0) y.rows[at] = o; else y.rows.push(o); });
        } }] });
      // The tax follows the amount, the code and the PAN until it is typed over
      let typed = !!old; $('#tr_tds', bg).addEventListener('input', () => { typed = true; });
      const work = () => { if (typed) return; const c = codeOf(form, UI.val('tr_code', bg)), none = String(UI.val('tr_pan', bg)).trim().toUpperCase() === NOPAN; if (!c || c[2] == null) return; $('#tr_tds', bg).value = Math.round(num(UI.val('tr_amt', bg)) * (none ? noPanRate(form, c[0]) : c[2]) / 100) || ''; };
      ['tr_pan', 'tr_code', 'tr_amt'].forEach(k => ['input', 'change'].forEach(ev => $('#' + k, bg).addEventListener(ev, work)));
    },
    // ---------------------------------------------------------- the papers
    paper(name, title, inner) { return Print.page(name, Print.PAPERS.A4.css, '12mm 10mm', '<div style="font-family:Arial,sans-serif;font-size:10pt;color:#111"><div style="text-align:center;border:2px solid #b00;color:#b00;padding:6px;font-weight:bold;margin-bottom:12px">TRAINING COPY: FOR TRAINING AND EDUCATIONAL PURPOSE ONLY. Made in BlitzBook for classroom practice; not an official document: nothing was filed or paid, and every number on it is a dummy number.</div><div style="text-align:center"><b>' + title + '</b></div>' + inner + '</div>'); },
    grid(rows, head) { const td = (v, b) => '<td style="border:1px solid #999;padding:4px 6px">' + (b ? '<b>' : '') + esc(v) + (b ? '</b>' : '') + '</td>'; return '<table style="width:100%;border-collapse:collapse;margin-top:10px;font-size:9pt">' + (head ? '<tr>' + head.map(h => td(h, 1)).join('') + '</tr>' : '') + rows.map(r => '<tr>' + r.map(c => td(c)).join('') + '</tr>').join('') + '</table>'; },
    letterHtml(id) { const t = load().tds.tans.find(x => x.id === id), a = t.a; return Tds.paper('TAN_' + t.tan, 'ALLOTMENT OF TAX DEDUCTION AND COLLECTION ACCOUNT NUMBER (TAN)', Tds.grid([['TAN', t.tan], ['Name', a.name], ['Category', a.cat], ['PAN', a.pan || '-'], ['Address', [a.flat, a.road, a.city, U.stateName(a.state), a.pin].join(', ')], ['Person responsible', a.rname + ', ' + a.rdesig], ['Application', 'Form ' + t.form + ', acknowledgement ' + t.ack], ['Date of allotment', fmtD(new Date(t.allottedAt))]]) + '<p>The TAN is quoted on every challan, statement and certificate of tax deducted or collected.</p>'); },
    statementHtml(id) {
      const d = load(), r = d.tds.rets.find(x => x.id === id), t = d.tds.tans.find(x => x.id === r.tan), v = validate(d, r, r.filedAt || Date.now()), n = (x) => U.indianNumber(x), ch = (x) => (d.tds.challans.find(c => c.id === x) || {}).serial || '-';
      return Tds.paper('Form' + r.form + '_' + t.tan + '_Q' + r.q, 'FORM No. ' + r.form + '<br>Quarterly statement: ' + esc(FORMS[r.form].t), Tds.grid([['TAN', t.tan], ['Name', t.a.name], ['Tax Year', tyName(r.ty)], ['Quarter', QTR[r.q]], ['Status', r.status + (r.token ? ', token ' + r.token : '')]]) + '<p><b>Challan details</b></p>' + Tds.grid(v.chs.map(c => [c.bsr, c.serial, c.paidOn, n(c.lines.reduce((s, l) => s + lineTax(l), 0)), n(num(c.intr)), n(num(c.fee))]), ['BSR Code', 'Challan No.', 'Date', 'Tax', 'Interest', 'Fee']) +
        '<p><b>' + payee(r.form) + ' details</b></p>' + Tds.grid(r.rows.map((x, i) => [i + 1, x.pan, x.name, x.code, x.paidOn, n(num(x.amt)), n(rowTax(x)), x.dedOn || '-', ch(x.ch), x.reason || '-']), ['Sr.', 'PAN', 'Name', 'Code', 'Paid on', 'Amount', 'Tax', 'Date', 'Challan', 'Reason']));
    },
    certHtml(id, key) {
      const d = load(), r = d.tds.rets.find(x => x.id === id), t = d.tds.tans.find(x => x.id === r.tan), p = payees(r).find(x => x.key === key), n = (x) => U.indianNumber(x), ch = (x) => d.tds.challans.find(c => c.id === x) || {}, a = r.form === '138' ? (r.ann || {})[key] : null;
      return Tds.paper('Form' + FORMS[r.form].cert + '_' + p.pan, 'FORM No. ' + FORMS[r.form].cert + '<br>Certificate of tax ' + deducted(r.form) + ' at source', Tds.grid([[FORMS[r.form].tcs ? 'Collector' : 'Deductor', t.a.name + ', TAN ' + t.tan], [payee(r.form), p.name + ', PAN ' + p.pan], ['Tax Year and Quarter', tyName(r.ty) + ', ' + QTR[r.q]], ['Token No. of the statement', r.token]]) + '<p><b>Summary</b></p>' + Tds.grid(p.rows.map(x => [x.code + ' ' + codeName(x.code), x.paidOn, n(num(x.amt)), n(rowTax(x)), ch(x.ch).bsr || '-', ch(x.ch).serial || '-', ch(x.ch).paidOn || '-']).concat([['Total', '', n(p.amt), n(p.tax), '', '', '']]), ['Nature of payment', 'Paid on', 'Amount', 'Tax', 'BSR Code', 'Challan No.', 'Deposited on']) +
        (a ? '<p><b>Salary of the year</b></p>' + Tds.grid([['Gross salary', n(num(a.gross))], ['Standard deduction and exempt allowances', n(num(a.std))], ['Other income reported', n(num(a.other))], ['Deductions', n(num(a.via))], ['Total income', n(annIncome(a))], ['Tax on total income', n(num(a.tax))]]) : '') + '<p>Certified by ' + esc(t.a.rname) + ', ' + esc(t.a.rdesig) + ', ' + esc(t.a.place || '') + '.</p>');
    }
  };
  Object.assign(Training, { Tds, TDS_FORMS: FORMS, tdsQuarter: quarter, tdsRowError: rowError, tdsValidate: validate, tdsInterest: interestOf, tdsLateFee: lateFee, TAN_RE });
})(window);
