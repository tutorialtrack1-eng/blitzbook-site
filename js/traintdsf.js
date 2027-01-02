/* BlitzBook web portal - Training: the other forms of TDS and TCS, filled as a classroom's practice under the
   Income-tax Act, 2025 and the Income-tax Rules, 2026. Nothing is filed and no money moves; see training.js and
   traintds.js (the TAN, the challan, the quarterly statements and their certificates are there).

   Form 122  salary from a previous employer in the same year (the former Form 12B)
   Form 123  statement of perquisites, by the employer (12BA): under a TAN allotted in the practice
   Form 124  statement of investments and claims, to the employer (12BB)
   Form 128  application for a certificate of lower or nil deduction (13)
   Form 141  challan-cum-statement of a person without a TAN (26QB, 26QC, 26QD, 26QE): purchase of immovable
             property, rent, contract or professional fees by an individual or HUF, a virtual digital asset. The tax,
             the due date and the fee for lateness are worked out; its certificate is Form 132 (16B, 16C).
   Form 139  the deductor's claim of refund of tax paid in excess (26B): under a TAN allotted in the practice, out of
             what is left of a challan after the statements have used it
   Form 145  declaration of a remittance to a non-resident (15CA)
   Form 146  the accountant's certificate on the remittance (15CB): Form 145 quotes its acknowledgment number

   The numbers were read on 30 Dec 2026 from published old-to-new lists (TaxGuru, FilingBase, BVA, SKLA), not from the
   department's own table: 128, 141, 145 and 146 are given alike by three or four of them; 122, 123, 124 and 132 by
   one. The fields are those a classroom needs to practise the purpose of each form, not the official layout.

   Kept under 'tds' of the training record as forms; it syncs as trn:tdf:<id> (appformat.js). */
(function (global) {
  'use strict';
  const { digits, uid, fmtD, load, save, fieldsHtml, fieldsRead, fieldsBad, otp, go, table } = Training.kit;
  const { esc, num } = U, money = U.money, DAY = 86400000, { tyName, fyNow, TAN_RE } = Training;
  const ms = (v) => U.dateMs(v) || 0, lakh = 100000, START = new Date(2026, 3, 1).getTime();
  const future = (o, k, what) => ms(o[k]) > Date.now() ? [k, what + ' cannot be in the future'] : null;
  const early = (o, k, what) => ms(o[k]) < START ? [k, what + ' is on or after 1 April 2026: the forms of the Income-tax Act, 2025 begin then'] : null;
  const neg = (o, ks) => { for (const k of ks) if (num(o[k]) < 0) return [k, 'An amount cannot be negative']; return null; };
  const tanBad = (o, k) => o[k] && !TAN_RE.test(o[k]) ? [k, 'A TAN is 4 letters, 5 digits and a letter, such as HYDS12345A'] : null;
  const pan = (k, t) => ({ k, t, req: true, pat: 'pan', up: true, dpan: true });
  // Every form of TDS and TCS by its name: [form, purpose, what it was, how it is practised]
  const LIST = [['Form 134 / 135', 'Application for a TAN (134: a government office)', '49B', 'tan'], ['ITNS 281N', 'Challan for the tax deducted or collected', 'ITNS 281', 'pay'], ['Form 138', 'Quarterly statement: salary', '24Q', 'ret'], ['Form 140', 'Quarterly statement: payments to residents other than salary', '26Q', 'ret'], ['Form 144', 'Quarterly statement: payments to non-residents', '27Q', 'ret'], ['Form 143', 'Quarterly statement: tax collected at source', '27EQ', 'ret'],
    ['Form 130', 'Certificate of tax deducted: salary', '16', 'cert'], ['Form 131', 'Certificate of tax deducted: other payments', '16A', 'cert'], ['Form 133', 'Certificate of tax collected', '27D', 'cert'], ['Form 121', 'Declaration that no tax is due, so that none is deducted', '15G / 15H', 'itax'],
    ['Form 122', 'Salary from a previous employer in the same year', '12B', '122'], ['Form 123', 'Statement of perquisites, by the employer', '12BA', '123'], ['Form 124', 'Statement of investments and claims, to the employer', '12BB', '124'], ['Form 128', 'Application for a certificate of lower or nil deduction', '13', '128'],
    ['Form 139', 'Claim of refund of tax deducted or collected that was paid in excess', '26B', '139'],
    ['Form 141', 'Challan-cum-statement of a person without a TAN: property, rent, contract, virtual digital asset', '26QB / 26QC / 26QD / 26QE', '141'], ['Form 132', 'Certificate of the tax deducted in Form 141', '16B / 16C', 'c132'], ['Form 145', 'Declaration of a remittance to a non-resident', '15CA', '145'], ['Form 146', 'Accountant\'s certificate on the remittance', '15CB', '146']];
  /* Form 141, payment by payment: [what it is, what it was, rate %, the limit below which nothing is deducted (0: none),
     what the amount is, what the limit is in words] */
  const K141 = [['Purchase of immovable property', '26QB', 1, 50 * lakh, 'Consideration for the Property (₹)', 'a consideration of ₹50 lakh or more'], ['Rent paid by an individual or HUF', '26QC', 2, 50000.01, 'Rent of the Month (₹)', 'rent above ₹50,000 a month'],
    ['Contract, commission or professional fees paid by an individual or HUF', '26QD', 2, 50 * lakh + 0.01, 'Amount Paid in the Year (₹)', 'payments above ₹50 lakh in the year'], ['Transfer of a virtual digital asset', '26QE', 1, 0, 'Consideration for the Asset (₹)', '']];
  const REMIT = ['Royalty', 'Fees for technical services', 'Interest', 'Dividend', 'Import of goods', 'Import of services', 'Gift or maintenance of a relative', 'Education abroad', 'Other'];
  const BASIS = ['Chargeable to tax: remittances of the year up to ₹5 lakh', 'Chargeable to tax: above ₹5 lakh, with the accountant\'s certificate (Form 146)', 'Chargeable to tax: under an order or certificate of the Assessing Officer', 'Not chargeable to tax'];
  const tys = () => { const out = []; for (let y = Math.max(2026, fyNow()); y >= 2026; y--) out.push([String(y), tyName(y)]); return out; };
  const filed = (d, code, fn) => d.tds.forms.filter(f => f.form === code && (!fn || fn(f)));

  /* A form: specs(d) the fields, check(o, d) what is wrong as [field, words] or null, calc(o, d, at) what is worked
     out when it is submitted ({ rows, n }), who(o) the name it is listed under. */
  const DEFS = {
    122: { specs: () => [{ ty: 'head', t: 'Employee' }, { k: 'name', t: 'Name of the Employee', req: true, up: true }, pan('pan', 'PAN of the Employee'), { k: 'ty', t: 'Tax Year', ty: 'sel', o: tys(), req: true, def: String(fyNow()) }, { k: 'now', t: 'Present Employer, to whom it is Given', req: true, up: true },
        { ty: 'head', t: 'Previous employer' }, { k: 'pname', t: 'Name of the Previous Employer', req: true, up: true }, { k: 'ptan', t: 'TAN of the Previous Employer', req: true, up: true }, { k: 'from', t: 'Employed From', ty: 'date', req: true }, { k: 'to', t: 'To', ty: 'date', req: true }, { k: 'salary', t: 'Salary Paid in the Period (₹)', ty: 'num', req: true }, { k: 'tds', t: 'Tax Deducted on it (₹)', ty: 'num', req: true }],
      who: (o) => o.name,
      check: (o) => { const y = +o.ty, a = new Date(y, 3, 1).getTime(), b = new Date(y + 1, 3, 1).getTime() - 1; return tanBad(o, 'ptan') || (ms(o.to) < ms(o.from) ? ['to', 'The period does not end before it begins'] : null) || (ms(o.from) < a || ms(o.to) > b ? ['from', 'The period lies within the tax year ' + tyName(y) + ': the form is for another job in the same year'] : null) || future(o, 'to', 'The last day') || neg(o, ['salary', 'tds']) || (!(num(o.salary) > 0) ? ['salary', 'Give the salary paid in the period'] : null) || (num(o.tds) > num(o.salary) ? ['tds', 'The tax is not more than the salary'] : null); } },
    123: { tan: true, specs: (d) => [{ ty: 'head', t: 'Employer and employee' }, { k: 'tan', t: 'TAN of the Employer', ty: 'sel', o: d.tds.tans.filter(t => t.tan).map(t => [t.id, t.tan + '  ' + t.a.name]), req: true, span: true }, { k: 'name', t: 'Name of the Employee', req: true, up: true }, pan('pan', 'PAN of the Employee'), { k: 'ty', t: 'Tax Year', ty: 'sel', o: tys(), req: true, def: String(fyNow()) }, { k: 'salary', t: 'Salary of the Year, without Perquisites (₹)', ty: 'num', req: true },
        { ty: 'head', t: 'Value of the perquisites' }, { k: 'house', t: 'Accommodation (₹)', ty: 'num' }, { k: 'car', t: 'Motor Car (₹)', ty: 'num' }, { k: 'loan', t: 'Interest-free or Concessional Loan (₹)', ty: 'num' }, { k: 'other', t: 'Other Perquisites (₹)', ty: 'num' }, { k: 'back', t: 'Recovered from the Employee (₹)', ty: 'num' }],
      who: (o) => o.name,
      check: (o, d) => { const sum = num(o.house) + num(o.car) + num(o.loan) + num(o.other); return neg(o, ['salary', 'house', 'car', 'loan', 'other', 'back']) || (!(sum > 0) ? ['house', 'Give the value of one perquisite at least'] : null) || (num(o.back) > sum ? ['back', 'What is recovered is not more than the value of the perquisites, ' + money(sum)] : null) || (filed(d, '123', f => f.data.tan === o.tan && f.data.pan === o.pan && f.data.ty === o.ty).length ? ['pan', 'The statement of this employee for ' + tyName(+o.ty) + ' is given already'] : null); },
      calc: (o) => { const sum = num(o.house) + num(o.car) + num(o.loan) + num(o.other); return { rows: [['Value of the perquisites', money(sum)], ['Perquisites charged to tax', money(sum - num(o.back))], ['Salary with perquisites', money(num(o.salary) + sum - num(o.back))]] }; } },
    124: { specs: () => [{ ty: 'head', t: 'Employee' }, { k: 'name', t: 'Name of the Employee', req: true, up: true }, pan('pan', 'PAN of the Employee'), { k: 'ty', t: 'Tax Year', ty: 'sel', o: tys(), req: true, def: String(fyNow()) }, { k: 'regime', t: 'Tax Regime', ty: 'sel', o: ['New regime', 'Old regime'], req: true }, { k: 'emp', t: 'Employer, to whom it is Given', req: true, up: true, span: true },
        { ty: 'head', t: 'Claims, with the evidence kept' }, { k: 'rent', t: 'House Rent Paid in the Year (₹)', ty: 'num' }, { k: 'lname', t: 'Name of the Landlord', up: true }, { k: 'lpan', t: 'PAN of the Landlord', pat: 'pan', up: true, dpan: true, hint: 'Needed where the rent of the year is above ₹1,00,000' }, { k: 'ltc', t: 'Leave Travel Concession (₹)', ty: 'num' }, { k: 'hloan', t: 'Interest on a Housing Loan (₹)', ty: 'num' }, { k: 'lender', t: 'Name of the Lender', up: true }, { k: 'inv', t: 'Investments and Other Deductions (₹)', ty: 'num' }],
      who: (o) => o.name,
      check: (o) => { const any = num(o.rent) + num(o.ltc) + num(o.hloan) + num(o.inv); return neg(o, ['rent', 'ltc', 'hloan', 'inv']) || (!(any > 0) ? ['rent', 'Give one claim at least: without a claim there is nothing to state'] : null) || (o.regime === 'New regime' ? ['regime', 'House rent, leave travel, housing loan interest and investments are claimed in the old regime: choose it, or give no statement'] : null) ||
        (num(o.rent) > 0 && !o.lname ? ['lname', 'Give the name of the landlord'] : null) || (num(o.rent) > lakh && !o.lpan ? ['lpan', 'The rent of the year is above ₹1,00,000: give the PAN of the landlord'] : null) || (o.lpan && o.lpan === o.pan ? ['lpan', 'The landlord is another person'] : null) || (num(o.hloan) > 0 && !o.lender ? ['lender', 'Give the name of the lender'] : null); },
      calc: (o) => ({ rows: [['Claims of the year', money(num(o.rent) + num(o.ltc) + num(o.hloan) + num(o.inv))]] }) },
    128: { specs: () => [{ ty: 'head', t: 'Applicant' }, { k: 'name', t: 'Name of the Applicant', req: true, up: true }, pan('pan', 'PAN of the Applicant'), { k: 'ty', t: 'Tax Year', ty: 'sel', o: tys(), req: true, def: String(fyNow()) }, { k: 'kind', t: 'Certificate Asked For', ty: 'sel', o: ['Deduction at a lower rate', 'No deduction'], req: true },
        { ty: 'head', t: 'The income and who pays it' }, { k: 'nature', t: 'Nature of the Income', ty: 'sel', o: ['Contract receipts', 'Professional fees', 'Rent', 'Interest', 'Commission or brokerage', 'Salary', 'Other'], req: true }, { k: 'payer', t: 'Name of the Payer', req: true, up: true }, { k: 'ptan', t: 'TAN of the Payer', req: true, up: true }, { k: 'receipt', t: 'Receipts Expected from the Payer (₹)', ty: 'num', req: true },
        { ty: 'head', t: 'Estimate of the year' }, { k: 'income', t: 'Estimated Total Income (₹)', ty: 'num', req: true }, { k: 'tax', t: 'Estimated Tax on it (₹)', ty: 'num', req: true }, { k: 'paid', t: 'Tax Already Paid or Deducted (₹)', ty: 'num' }, { k: 'rate', t: 'Rate Asked For (%)', ty: 'num', hint: 'Blank for no deduction' }],
      who: (o) => o.name,
      check: (o) => tanBad(o, 'ptan') || neg(o, ['receipt', 'income', 'tax', 'paid', 'rate']) || (!(num(o.receipt) > 0) ? ['receipt', 'Give the receipts expected from the payer'] : null) || (num(o.tax) > num(o.income) ? ['tax', 'The tax is not more than the income'] : null) ||
        (o.kind === 'No deduction' && num(o.tax) - num(o.paid) > 0 ? ['kind', 'Tax of ' + money(num(o.tax) - num(o.paid)) + ' is still due on the estimate: ask for a lower rate, not for no deduction'] : null) || (o.kind === 'No deduction' && num(o.rate) > 0 ? ['rate', 'Leave the rate blank for no deduction'] : null) || (o.kind !== 'No deduction' && !(num(o.rate) > 0 && num(o.rate) < 30) ? ['rate', 'Give the lower rate asked for, in per cent'] : null),
      calc: (o) => ({ rows: [['Tax still due on the estimate', money(Math.max(0, num(o.tax) - num(o.paid)))], ['That is, of the receipts from the payer', (num(o.receipt) ? Math.round(Math.max(0, num(o.tax) - num(o.paid)) / num(o.receipt) * 10000) / 100 : 0) + '%']] }) },
    139: { tan: true, specs: (d) => [{ ty: 'head', t: 'Deductor' }, { k: 'tan', t: 'TAN of the Deductor', ty: 'sel', o: d.tds.tans.filter(t => t.tan).map(t => [t.id, t.tan + '  ' + t.a.name]), req: true, span: true }, { k: 'ty', t: 'Tax Year of the Challan', ty: 'sel', o: tys(), req: true, def: String(fyNow()) },
        { ty: 'head', t: 'Challan the refund is claimed from' }, { k: 'bsr', t: 'BSR Code of the Bank Branch', req: true, hint: '7 digits' }, { k: 'chDate', t: 'Date of Deposit', ty: 'date', req: true }, { k: 'chSerial', t: 'Challan Serial Number', req: true, hint: 'Up to 5 digits' }, { k: 'chAmount', t: 'Amount of the Challan (₹)', ty: 'num', req: true }, { k: 'used', t: 'Amount Already Used in the Statements (₹)', ty: 'num', req: true, hint: '0 where no statement has used the challan' },
        { ty: 'head', t: 'Refund' }, { k: 'reason', t: 'Reason for the Excess Payment', ty: 'sel', o: ['Tax paid in excess of what was deducted', 'Challan paid twice for the same deduction', 'Tax paid under a wrong section', 'Tax paid for a wrong tax year', 'Other'], req: true }, { k: 'claim', t: 'Refund Claimed (₹)', ty: 'num', req: true },
        { ty: 'head', t: 'Bank account for the refund' }, { k: 'acc', t: 'Account Number', req: true }, { k: 'ifsc', t: 'IFSC', req: true, up: true }, { k: 'dues', t: 'No demand is outstanding against this TAN', ty: 'chk' }],
      who: (o, d) => ((((d && d.tds.tans) || []).find(t => t.id === o.tan) || {}).a || {}).name || 'Deductor',
      check: (o, d) => { const left = num(o.chAmount) - num(o.used);
        return (!/^[0-9]{7}$/.test(o.bsr) ? ['bsr', 'The BSR code of a bank branch is 7 digits'] : null) || (!/^[0-9]{1,5}$/.test(o.chSerial) ? ['chSerial', 'The challan serial number is up to 5 digits'] : null) || future(o, 'chDate', 'The date of deposit') || early(o, 'chDate', 'A challan of this form') || neg(o, ['chAmount', 'used', 'claim']) || (!(num(o.chAmount) > 0) ? ['chAmount', 'Give the amount of the challan'] : null) ||
          (num(o.used) > num(o.chAmount) ? ['used', 'The statements cannot have used more than the challan'] : null) || (!(num(o.claim) > 0) ? ['claim', 'Give the refund claimed'] : null) || (num(o.claim) > left ? ['claim', 'Only what is left of the challan is refunded: ' + money(left) + ' of it is not used'] : null) ||
          (!/^[0-9]{9,18}$/.test(o.acc) ? ['acc', 'An account number is 9 to 18 digits'] : null) || (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(o.ifsc) ? ['ifsc', 'An IFSC is 4 letters, a zero and 6 more, such as SBIN0001234'] : null) || (!o.dues ? ['dues', 'A refund is given only when no demand is outstanding against the TAN: it is adjusted first'] : null) ||
          (filed(d, '139', f => f.data.tan === o.tan && f.data.bsr === o.bsr && f.data.chDate === o.chDate && f.data.chSerial === o.chSerial).length ? ['chSerial', 'A refund is already claimed from this challan'] : null); },
      calc: (o) => ({ rows: [['Left of the challan, not used in a statement', money(num(o.chAmount) - num(o.used))], ['Refund claimed', money(num(o.claim))], ['Left after the refund', money(num(o.chAmount) - num(o.used) - num(o.claim))], ['Decided by', 'The Assessing Officer (TDS), who credits the refund to the bank account']] }) },
    141: { specs: () => [{ ty: 'head', t: 'Payment' }, { k: 'kind', t: 'Payment', ty: 'sel', o: K141.map(k => [k[1], k[0] + ' (formerly ' + k[1] + ')']), req: true, span: true }, { k: 'amount', t: 'Amount (₹)', ty: 'num', req: true, hint: 'Property or asset: the consideration. Rent: the rent of the month. Contract or fees: what is paid in the year' }, { k: 'what', t: 'Particulars', req: true, hint: 'The property, the premises, the work or the asset' }, { k: 'paidOn', t: 'Date of Payment or Credit', ty: 'date', req: true }, { k: 'dedOn', t: 'Date of Deduction', ty: 'date', req: true },
        { ty: 'head', t: 'Who deducts (no TAN is needed)' }, { k: 'name', t: 'Name of the Payer', req: true, up: true }, pan('pan', 'PAN of the Payer'), { ty: 'head', t: 'Who is paid' }, { k: 'pname', t: 'Name of the Payee', req: true, up: true }, pan('ppan', 'PAN of the Payee')],
      who: (o) => o.name,
      check: (o) => { const k = K141.find(x => x[1] === o.kind); return (o.pan === o.ppan ? ['ppan', 'The payer and the payee are two persons'] : null) || (!(num(o.amount) > 0) ? ['amount', 'Give the amount'] : null) || (k[3] && num(o.amount) < k[3] ? ['amount', 'No tax is deducted on this: it is deducted on ' + k[5]] : null) || future(o, 'paidOn', 'The date of payment') || future(o, 'dedOn', 'The date of deduction') || early(o, 'paidOn', 'A payment in this form') || (ms(o.dedOn) < ms(o.paidOn) - 366 * DAY ? ['dedOn', 'Check the date of deduction'] : null); },
      calc: (o, d, at) => { const k = K141.find(x => x[1] === o.kind), tax = Math.round(num(o.amount) * k[2] / 100), dd = new Date(ms(o.dedOn)), due = new Date(dd.getFullYear(), dd.getMonth() + 1, 0).getTime() + 30 * DAY, late = Math.max(0, Math.floor((at - due) / DAY) ), fee = Math.min(late * 200, tax);
        return { n: { tax, fee }, rows: [[k[4], money(num(o.amount))], ['Rate', k[2] + '%'], ['Tax deducted', money(tax)], ['Due date of the challan-cum-statement', fmtD(new Date(due)) + ' (30 days from the end of the month of deduction)'], ['Furnished', late ? late + ' day' + (late === 1 ? '' : 's') + ' late: fee of ₹200 a day, not more than the tax, ' + money(fee) : 'In time'], ['Paid with the statement', money(tax + fee)], ['Certificate to the payee', 'Form 132, within 15 days of the due date']] }; } },
    146: { specs: () => [{ ty: 'head', t: 'Accountant' }, { k: 'ca', t: 'Name of the Accountant', req: true, up: true }, { k: 'mno', t: 'Membership Number', req: true, hint: '6 digits' }, { k: 'firm', t: 'Firm', up: true }, { ty: 'head', t: 'Remittance' }, { k: 'name', t: 'Name of the Remitter', req: true, up: true }, pan('pan', 'PAN of the Remitter'), { k: 'rname', t: 'Name of the Non-resident', req: true, up: true }, { k: 'country', t: 'Country of the Non-resident', req: true },
        { k: 'nature', t: 'Nature of the Remittance', ty: 'sel', o: REMIT, req: true }, { k: 'amount', t: 'Amount of the Remittance (₹)', ty: 'num', req: true }, { k: 'rate', t: 'Rate of Tax Deducted (%)', ty: 'num', req: true, hint: '0 where no tax is deducted' }, { k: 'dtaa', t: 'The rate is that of a tax treaty (DTAA)', ty: 'chk' }, { k: 'trc', t: 'The tax residency certificate of the non-resident is on hand', ty: 'chk' }],
      who: (o) => o.name,
      check: (o) => (!/^[0-9]{6}$/.test(o.mno) ? ['mno', 'A membership number is 6 digits'] : null) || (!(num(o.amount) > 0) ? ['amount', 'Give the amount of the remittance'] : null) || (num(o.rate) < 0 || num(o.rate) > 40 ? ['rate', 'Give the rate in per cent'] : null) || (o.dtaa && !o.trc ? ['trc', 'The treaty rate is given only with the tax residency certificate of the non-resident'] : null),
      calc: (o) => ({ rows: [['Tax deducted', money(Math.round(num(o.amount) * num(o.rate) / 100))], ['Remitted after tax', money(num(o.amount) - Math.round(num(o.amount) * num(o.rate) / 100))]] }) },
    145: { specs: () => [{ ty: 'head', t: 'Remitter and non-resident' }, { k: 'name', t: 'Name of the Remitter', req: true, up: true }, pan('pan', 'PAN of the Remitter'), { k: 'rname', t: 'Name of the Non-resident', req: true, up: true }, { k: 'country', t: 'Country to which it is Remitted', req: true }, { k: 'bank', t: 'Authorised Dealer (Bank)', req: true },
        { ty: 'head', t: 'Remittance' }, { k: 'nature', t: 'Nature of the Remittance', ty: 'sel', o: REMIT, req: true }, { k: 'on', t: 'Proposed Date of the Remittance', ty: 'date', req: true }, { k: 'amount', t: 'Amount of the Remittance (₹)', ty: 'num', req: true }, { k: 'year', t: 'Remittances of the Year with this One (₹)', ty: 'num', req: true }, { k: 'basis', t: 'The Remittance Is', ty: 'sel', o: BASIS, req: true, span: true }, { k: 'f146', t: 'Acknowledgment No. of Form 146', hint: 'Where the accountant\'s certificate is needed' }, { k: 'tds', t: 'Tax Deducted (₹)', ty: 'num' }],
      who: (o) => o.name,
      check: (o, d) => { const b = BASIS.indexOf(o.basis), c = filed(d, '146', f => f.ack === o.f146)[0];
        if (!(num(o.amount) > 0)) return ['amount', 'Give the amount of the remittance']; if (num(o.year) < num(o.amount)) return ['year', 'The remittances of the year include this one'];
        if (b === 0 && num(o.year) > 5 * lakh) return ['basis', 'The remittances of the year are above ₹5 lakh: the accountant\'s certificate (Form 146) is needed'];
        if (b === 1 && num(o.year) <= 5 * lakh) return ['basis', 'The remittances of the year are not above ₹5 lakh: no accountant\'s certificate is needed'];
        if (b === 1 && !o.f146) return ['f146', 'Get the accountant\'s certificate (Form 146) first, and give its acknowledgment number here'];
        if (b === 1 && !c) return ['f146', 'No Form 146 with this acknowledgment number is made in the practice'];
        if (b === 1 && (c.data.pan !== o.pan || num(c.data.amount) !== num(o.amount))) return ['f146', 'That Form 146 is for ' + c.data.name + ' and ' + money(c.data.amount) + ': the remitter and the amount are the same in both'];
        if (b === 3 && num(o.tds) > 0) return ['tds', 'Nothing is deducted on a remittance that is not chargeable to tax'];
        return neg(o, ['tds']) || (num(o.tds) > num(o.amount) ? ['tds', 'The tax is not more than the remittance'] : null); } }
  };
  const info = (code) => { const f = LIST.find(x => x[3] === String(code)) || ['Form ' + code, '', '']; return { label: f[0], purpose: f[1], was: f[2] }; };
  const shown = (specs, o) => specs.filter(f => f.ty !== 'head' && f.k !== 'ok').map(f => { const v = o[f.k], pair = f.ty === 'sel' && (f.o || []).find(x => Array.isArray(x) && String(x[0]) === String(v)); return [f.t, f.ty === 'chk' ? (v ? 'Yes' : 'No') : pair ? pair[1] : v === '' || v == null ? '-' : /₹/.test(f.t) ? money(v) : String(v)]; });
  const DECL = { k: 'ok', t: 'I declare that what is stated above is true to the best of my knowledge and belief.', ty: 'chk', span: true };

  const TdsForms = {
    DEFS, LIST,
    // Every form by its name; those of traintds.js open there
    list() {
      const d = load(), n = (c) => d.tds.forms.filter(x => x.form === c).length, R = d.tds.rets, hasTan = d.tds.tans.some(t => t.tan);
      const cell = (f) => { const a = f[3]; return a === 'tan' ? [d.tds.tans.length, '<button class="btn sm green" data-act="tdTan">Apply for TAN</button>'] : a === 'pay' ? [d.tds.challans.length, '<button class="btn sm green" data-act="tdPay">Pay TDS / TCS</button>'] : a === 'ret' ? [R.filter(r => 'Form ' + r.form === f[0]).length, '<button class="btn sm green" data-act="tdNew">New Statement</button>'] : a === 'cert' ? ['', '<span class="small muted">From a filed statement</span>'] : a === 'itax' ? ['', '<span class="small muted">Income Tax, Forms</span>'] : a === 'c132' ? ['', '<span class="small muted">From Form 141</span>'] : [n(a), '<button class="btn sm green" data-fill="' + a + '">Fill</button>']; };
      const bg = UI.modal({ title: 'TDS / TCS forms (Income-tax Rules, 2026)', wide: true, body: table(['Form', 'Purpose', 'Was', '#Made', ''], LIST.map(f => { const c = cell(f); return '<tr><td class="left"><b>' + esc(f[0]) + '</b></td><td class="left">' + esc(f[1]) + '</td><td>' + esc(f[2]) + '</td><td class="num">' + c[0] + '</td><td class="actions">' + c[1] + '</td></tr>'; }), 'tdFormList') +
        '<div class="hint" style="margin-top:8px">Form 141 is made by a person who has no TAN, on the PAN. Form 123 and Form 139 are made under a TAN allotted here. Form 145 for a remittance above ₹5 lakh in the year quotes the Form 146 of the accountant. Check a form number on the department\'s site before using it for a real filing.</div>', buttons: [{ label: 'Close', cls: 'outline' }] });
      $$('[data-act]', bg).forEach(b => b.onclick = () => { bg.remove(); const x = $('#' + b.dataset.act); if (x) x.click(); }); $$('[data-fill]', bg).forEach(b => b.onclick = () => { bg.remove(); TdsForms.fill(b.dataset.fill); });
      return hasTan;
    },
    fill(code) {
      const F = DEFS[code], I = info(code), d = load();
      if (F.tan && !d.tds.tans.some(t => t.tan)) { UI.alert('TAN needed', I.label + ' is made by an employer under its TAN: apply for a TAN and have it allotted first.'); return; }
      const specs = F.specs(d).concat([DECL]);
      UI.modal({ title: I.label + ': ' + I.purpose, wide: true, body: '<div class="hint" style="margin-bottom:8px">The former Form ' + esc(I.was) + '. A practice form: nothing is sent to the Income Tax Department and nothing is paid.</div>' + fieldsHtml(specs, {}, 'tf_'),
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Submit', cls: 'green', onClick: (bg) => {
          const o = fieldsRead(specs, bg, 'tf_'); if (fieldsBad(specs, o, bg, 'tf_')) return false;
          const e = F.check(o, load()) || (o.ok ? null : ['ok', 'Tick the declaration']); if (e) { UI.mark('tf_' + e[0], true, bg); UI.toast(e[1], 8000); return false; }
          otp('Submit ' + I.label, 'Enter the OTP sent to the registered mobile number.', () => {
            const y = load(), f = { id: uid(), at: Date.now(), form: String(code), who: F.who(o, y), pan: o.pan || '', data: o, ack: digits(15) }, w = F.calc ? F.calc(o, y, f.at) : null;
            f.rows = shown(specs, o).concat(w ? w.rows : []); if (w && w.n) f.n = w.n; y.tds.forms.push(f); save(y);
            UI.modal({ title: I.label + ' submitted', body: '<p>' + esc(I.label) + ' of ' + esc(f.who) + ' is submitted. The acknowledgment number is</p><p class="trn-num" id="tfAck">' + f.ack + '</p><p class="hint">A dummy number, for the practice only.</p>', buttons: [{ label: 'OK', cls: 'green', onClick: () => go({ tab: 'tds' }) }] });
          });
        } }] });
    },
    section(d) {
      return '<div class="trn-h" style="margin-top:14px">Other forms submitted</div>' + table(['Form', 'Purpose', 'By / For', 'Submitted on', 'Acknowledgment No.', ''], d.tds.forms.slice().sort((a, b) => b.at - a.at).map(f => { const I = info(f.form); return '<tr><td class="left"><b>' + esc(I.label) + '</b></td><td class="left">' + esc(I.purpose) + '</td><td class="left"><b>' + esc(f.who) + '</b><div class="small muted">' + esc(f.pan) + '</div></td><td>' + esc(fmtD(new Date(f.at))) + '</td><td>' + esc(f.ack) + '</td><td class="actions"><button class="btn sm" data-tfv="' + f.id + '">View</button>' + (f.form === '141' ? '<button class="btn sm outline" data-tfc="' + f.id + '">Form 132</button>' : '') + '<button class="btn sm red" data-tfx="' + f.id + '">Delete</button></td></tr>'; }), 'tdFiled', 'No form submitted yet. Press TDS Forms and fill one.');
    },
    wire(root) {
      const on = (a, fn) => $$('[data-' + a + ']', root).forEach(b => b.onclick = () => fn(b.dataset[a]));
      on('tfv', id => Print.show(TdsForms.paperHtml(id))); on('tfc', id => Print.show(TdsForms.certHtml(id)));
      on('tfx', id => UI.confirm('Delete form', 'Delete this practice form?', () => { const x = load(); x.tds.forms = x.tds.forms.filter(f => f.id !== id); save(x); go({ tab: 'tds' }); }, 'Delete'));
    },
    paperHtml(id) { const f = load().tds.forms.find(x => x.id === id), I = info(f.form), T = Training.Tds; return T.paper(I.label.replace(/\W+/g, '') + '_' + f.ack, 'FORM No. ' + esc(f.form) + '<br>' + esc(I.purpose), T.grid((f.rows || []).concat([['Acknowledgment No.', f.ack], ['Submitted on', fmtD(new Date(f.at))]]))); },
    // Form 132: the certificate the payer of Form 141 gives to the payee
    certHtml(id) { const f = load().tds.forms.find(x => x.id === id), o = f.data, k = K141.find(x => x[1] === o.kind), T = Training.Tds; return T.paper('Form132_' + o.ppan, 'FORM No. 132<br>Certificate of tax deducted at source: ' + esc(k[0].toLowerCase()), T.grid([['Deductor', o.name + ', PAN ' + o.pan], ['Deductee', o.pname + ', PAN ' + o.ppan], ['Particulars', o.what], [k[4].replace(' (₹)', ''), U.indianNumber(num(o.amount))], ['Date of payment or credit', o.paidOn], ['Date of deduction', o.dedOn], ['Tax deducted and deposited', U.indianNumber((f.n || {}).tax || 0)], ['Acknowledgment No. of Form 141', f.ack], ['Deposited on', fmtD(new Date(f.at))]]) + '<p>Certified by ' + esc(o.name) + ' that the tax above was deducted and deposited to the credit of the Central Government.</p>'); }
  };
  Training.TdsForms = TdsForms;
})(window);
