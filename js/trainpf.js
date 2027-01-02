/* BlitzBook web portal - Training: PF and ESI. What an employer does every month for the provident fund and the
   State insurance of the staff, as a classroom's practice. Nothing is filed and no money moves; see training.js.

   Establishment  registered for the EPF (20 or more employees, or by choice) and for the ESI (10 or more, or by
                  choice): a dummy PF code and a dummy ESI employer code.
   Employees      the pay head by head; the UAN and the ESI insurance number (dummy numbers). Whether the PF and the
                  ESI apply is worked out from the wages, month by month.
   PF return      the Electronic Challan cum Return (ECR) of a wage month: member by member the gross wages, the EPF,
                  EPS and EDLI wages, the two shares and the NCP days; approved, it gives a TRRN and the challan by
                  account (1, 2, 10, 21, 22), which is paid.
   ESI            the monthly contribution: insured person by insured person the days and the wages, the two shares,
                  the challan.

   The rules practised (the same as HR & payroll works by, hr.js; read on 18 Dec 2026):
     Wages  Code on Social Security s. 2(88): basic, DA and the special allowance, and at least half of the pay
            (what HRA and conveyance are above half is added back).
     PF     12% each on wages up to the ceiling: 15,000 up to 16 September 2026, 25,000 from 17 September 2026
            (S.O. 5109(E)). September 2026 is one return with the wages in two parts, 16 and 14 days, each held to
            its share of its ceiling; an employee whom the new ceiling brings in contributes on the 14 days only.
            Of the employer's 12%, 8.33% of the wages is EPS and the rest EPF; EDLI 0.5%; administration 0.5%, at
            least 500 a month. Nobody of 58 or more is in the pension scheme: the whole 12% goes to the EPF.
     ESI    wages of 21,000 or less (25,000 for a person with a disability): 0.75% and 3.25%, each rounded up to the
            rupee. Covered once, covered to the end of the contribution period (April - September, October - March).
            No employee's share on an average daily wage of 176 or less.
     Both are due by the 15th of the next month; after it simple interest runs at 12% a year.

   Forms          the forms and returns of the EPF Scheme, 2026, by their names (FORMS). Form VII is the ECR above; the
                  others are filled in trainpff.js.

   Kept under 'pf' of the training record (ests, members, ecrs, esis), apart from everything else there; it syncs
   as trn:pfe:, trn:pfm:, trn:pfr: and trn:esr:<id> (appformat.js). */
(function (global) {
  'use strict';
  const { r2, digits, uid, fmtD, load, save, fieldsHtml, fieldsRead, fieldsBad, otp, frame, go, card, kvs, table, withStates, ageAt, MONTHS } = Training.kit;
  const { esc, num } = U, money = U.money, DAY = 86400000, { EPay } = Training;
  const ceil = (v) => Math.ceil(v - 1e-9), n0 = (v) => U.indianNumber(v);
  const R = { pf: 12, eps: 8.33, edli: 0.5, admin: 0.5, adminMin: 500, ceilOld: 15000, ceil: 25000, from: '2026-09', oldDays: 16, newDays: 14, epsAge: 58, esiEmp: 0.75, esiEr: 3.25, esiCeil: 21000, esiCeilPwd: 25000, esiDaily: 176, floor: 50, pfStaff: 20, esiStaff: 10, intr: 12, first: '2026-04' };

  // The forms and returns of the PF (EPF Scheme, 2026): [form, purpose, who makes it]. Form VII is the ECR practised here
  const FORMS = [['Form V', 'Consolidated return, within 15 days of coverage', 'Employer'], ['Form VI', 'Ownership return', 'Employer'], ['Form VII (ECR)', 'Monthly return and payment, by the 15th', 'Employer'], ['Form VIII', 'Branch and control details', 'Employer'], ['Form IX', 'Authorised signatories', 'Employer'], ['Form X', 'List of contractors', 'Employer'],
    ['Form XI', 'Contractor\'s monthly return', 'Contractor'], ['Form XII', 'Principal employer\'s return for contract labour', 'Employer'], ['Form 19', 'Final PF settlement', 'Member'], ['Form 31', 'PF advance / part withdrawal', 'Member'], ['Form 10C', 'Pension withdrawal / scheme certificate', 'Member'], ['Form 10D', 'Monthly pension claim', 'Member'], ['Form 13', 'PF transfer', 'Member'], ['Form 20', 'PF claim after the member\'s death', 'Nominee / family']];

  // ------------------------------------------------------------ months
  const ym = (d) => d.getFullYear() + '-' + U.pad(d.getMonth() + 1), parts = (m) => m.split('-').map(Number);
  const daysIn = (m) => { const [y, mo] = parts(m); return new Date(y, mo, 0).getDate(); };
  const monthName = (m) => { const [y, mo] = parts(m); return MONTHS[mo - 1] + ' ' + y; };
  const monthEnd = (m) => { const [y, mo] = parts(m); return new Date(y, mo, 1).getTime() - 1; };
  // Both contributions are due by the 15th of the month after the wage month
  const dueOf = (m) => { const [y, mo] = parts(m); return new Date(y, mo, 15).getTime(); };
  // The months a return can be made for: those that are over, from April 2026
  const months = () => { const out = [], t = new Date(); for (let d = new Date(t.getFullYear(), t.getMonth() - 1, 1); ym(d) >= R.first && out.length < 36; d = new Date(d.getFullYear(), d.getMonth() - 1, 1)) out.push(ym(d)); return out; };
  // The contribution period of the ESI a month falls in (its first month), and the benefit period that follows it
  const periodOf = (m) => { const [y, mo] = parts(m); return mo >= 10 ? y + '-10' : mo >= 4 ? y + '-04' : (y - 1) + '-10'; };
  const periodText = (m) => { const p = periodOf(m), y = +p.slice(0, 4); return p.slice(5) === '04' ? 'April - September ' + y + ' (benefit period January - June ' + (y + 1) + ')' : 'October ' + y + ' - March ' + (y + 1) + ' (benefit period July - December ' + (y + 1) + ')'; };

  // ------------------------------------------------------------ the working
  const payOf = (m) => r2(num(m.basic) + num(m.da) + num(m.hra) + num(m.conv) + num(m.special));
  // Wages under the Code: basic, DA and the special allowance, and at least half of all that is paid
  const codeWages = (core, total) => Math.max(r2(core), r2(total * R.floor / 100));
  const fullWages = (m) => codeWages(num(m.basic) + num(m.da) + num(m.special), payOf(m));
  // The PF wage ceiling of a month; September 2026 is the two parts together (15,000 x 16 / 30 + 25,000 x 14 / 30)
  const pfCeiling = (month) => month < R.from ? R.ceilOld : month === R.from ? Math.round(R.ceilOld * R.oldDays / 30 + R.ceil * R.newDays / 30) : R.ceil;
  const esiCeil = (m) => m.pwd ? R.esiCeilPwd : R.esiCeil;
  // The days of a month an employee is on the rolls: from the 1st or the day of joining to the last day or the day of leaving
  function span(m, month) {
    const total = daysIn(month), j = U.dateMs(m.doj), l = U.dateMs(m.dol); let from = 1, to = total;
    if (j) { const d = new Date(j), x = ym(d); if (x > month) to = 0; else if (x === month) from = d.getDate(); }
    if (l) { const d = new Date(l), x = ym(d); if (x < month) to = 0; else if (x === month) to = Math.min(to, d.getDate()); }
    return { from, to, days: Math.max(0, to - from + 1), total };
  }
  const estOf = (d, id) => d.pf.ests.find(e => e.id === id) || { a: {} };
  // A PF member already, whatever the wages: from an earlier job, by a joint request, or in a return approved before
  const memberBefore = (m, month) => !!(m.hasUan || m.pfOpt || (m.joinedFrom && m.joinedFrom < month));
  const pfOn = (d, m, month) => !!estOf(d, m.est).pfCode && (memberBefore(m, month) || fullWages(m) <= (month < R.from ? R.ceilOld : R.ceil));
  const esiOn = (d, m, month) => !!estOf(d, m.est).esiCode && (fullWages(m) <= esiCeil(m) || d.pf.esis.some(s => s.est === m.est && s.status !== 'Draft' && s.month >= periodOf(month) && s.month < month && (s.rows || []).some(r => r.mid === m.id && num(r.er) > 0)));
  // What decides the working of an employee in a month: in the PF, in the pension scheme, brought in on 17 September 2026, in the ESI
  const flagsOf = (d, m, month) => ({ pf: pfOn(d, m, month), esi: esiOn(d, m, month), eps: ageAt(m.dob, '01/' + month.slice(5) + '/' + month.slice(0, 4)) < R.epsAge, sepNew: month === R.from && !memberBefore(m, month) && fullWages(m) > R.ceilOld });
  /* The pay of a month and what is due on it. ncp: the days not paid (loss of pay). f: flagsOf, or for the
     calculator what the salary by itself says. */
  function work(m, month, ncp, f) {
    const sp = span(m, month), lop = Math.min(sp.days, Math.max(0, num(ncp))), paid = sp.days - lop, k = sp.total ? paid / sp.total : 0, earn = (v) => r2(num(v) * k);
    const basic = earn(m.basic), da = earn(m.da), hra = earn(m.hra), conv = earn(m.conv), special = earn(m.special), gross = r2(basic + da + hra + conv + special);
    const core = r2(basic + da + special), wages = codeWages(core, gross), added = r2(wages - core);
    const pfWage = !f.pf ? 0 : month === R.from ? Math.round((f.sepNew ? 0 : Math.min(wages * R.oldDays / 30, R.ceilOld * R.oldDays / 30)) + Math.min(wages * R.newDays / 30, R.ceil * R.newDays / 30)) : Math.round(Math.min(wages, pfCeiling(month)));
    const epsWage = f.eps === false ? 0 : pfWage, pfEmp = Math.round(pfWage * R.pf / 100), eps = Math.round(epsWage * R.eps / 100), epf = pfEmp - eps;
    const edli = Math.round(pfWage * R.edli / 100), admin = Math.round(pfWage * R.admin / 100);
    const esiWage = f.esi ? wages : 0, daily = paid > 0 ? esiWage / paid : 0, exempt = f.esi && daily > 0 && daily <= R.esiDaily;
    const esiEmp = f.esi && !exempt ? ceil(esiWage * R.esiEmp / 100) : 0, esiEr = f.esi ? ceil(esiWage * R.esiEr / 100) : 0;
    return { month, days: sp.days, total: sp.total, ncp: lop, paid, basic, da, hra, conv, special, gross, core, wages, added, pf: !!f.pf, sepNew: !!f.sepNew, epsOut: f.eps === false, pfWage, epsWage, pfEmp, eps, epf, edli, admin, esi: !!f.esi, esiWage, daily: r2(daily), exempt, esiEmp, esiEr,
      net: r2(gross - pfEmp - esiEmp), cost: r2(gross + pfEmp + edli + admin + esiEr) };
  }
  // The working in words, step by step
  function explain(w) {
    const out = [['Pay earned', money(w.gross) + ' for ' + w.paid + ' of ' + w.total + ' days' + (w.ncp ? ' (' + w.ncp + ' not paid)' : '')], ['Basic + DA + special allowance', money(w.core)], ['Half of the pay', money(r2(w.gross * R.floor / 100))],
      ['<b>Wages</b> (Code on Social Security)', '<b>' + money(w.wages) + '</b>' + (w.added > 0 ? ': ' + money(w.added) + ' of the HRA and conveyance is added, as they are more than half of the pay' : ': the larger of the two')]];
    if (!w.pf) out.push(['Provident fund', 'Not a member: the wages of a full month are above the ceiling of ' + n0(w.month < R.from ? R.ceilOld : R.ceil) + ', and no joint request was made']);
    else {
      out.push(['PF wages', '<b>' + money(w.pfWage) + '</b>' + (w.month === R.from ? (w.sepNew ? ': the 14 days from 17 September only, up to ' + n0(R.ceil) + ' x 14 / 30. The new ceiling brought this employee in on that day' : ': 16 days up to ' + n0(R.ceilOld) + ' x 16 / 30, and 14 days up to ' + n0(R.ceil) + ' x 14 / 30') : ': the wages, up to the ceiling of ' + n0(pfCeiling(w.month)))]);
      out.push(['Employee: EPF ' + R.pf + '%', money(w.pfEmp)], ['Employer: EPS ' + R.eps + '%', w.epsOut ? money(0) + ': 58 or more, not in the pension scheme' : money(w.eps)], ['Employer: EPF, the rest of ' + R.pf + '%', money(w.epf)], ['Employer: EDLI ' + R.edli + '%', money(w.edli)], ['Employer: administration ' + R.admin + '%', money(w.admin) + ' (at least ' + n0(R.adminMin) + ' a month for the establishment)']);
    }
    if (!w.esi) out.push(['ESI', 'Not covered: the wages of a full month are above the ceiling, or the establishment is not under the ESI']);
    else out.push(['ESI wages', '<b>' + money(w.esiWage) + '</b>'], ['Employee: ' + R.esiEmp + '%', w.exempt ? money(0) + ': the average daily wage is ' + money(w.daily) + ', not above ' + R.esiDaily : money(w.esiEmp) + ' (rounded up to the rupee)'], ['Employer: ' + R.esiEr + '%', money(w.esiEr) + ' (rounded up to the rupee)']);
    return out.concat([['<b>Net pay</b> after PF and ESI', '<b>' + money(w.net) + '</b>'], ['<b>Cost to the employer</b>', '<b>' + money(w.cost) + '</b>']]);
  }
  // Simple interest at 12% a year for every day after the due date
  const daysLate = (month, paidMs) => Math.max(0, Math.floor((paidMs - dueOf(month)) / DAY));
  const interest = (amount, month, paidMs) => Math.round(num(amount) * R.intr / 100 * daysLate(month, paidMs) / 365);

  // The rows of a return: frozen once it is approved or submitted, worked out from the employees until then
  const onRolls = (d, r) => d.pf.members.filter(m => m.est === r.est && span(m, r.month).days > 0);
  function ecrRows(d, r) {
    if (r.status !== 'Draft') return r.rows || [];
    return onRolls(d, r).filter(m => pfOn(d, m, r.month)).map(m => { const w = work(m, r.month, (r.ncp || {})[m.id], flagsOf(d, m, r.month)); return { mid: m.id, uan: m.uan || '', name: m.name, days: w.days, ncp: w.ncp, gross: Math.round(w.gross), pfWage: w.pfWage, epsWage: w.epsWage, pfEmp: w.pfEmp, eps: w.eps, epf: w.epf, edli: w.edli, admin: w.admin }; });
  }
  /* The challan of a PF return, account by account: 1 the EPF (both shares), 2 the administration charges (at least
     500 where a member contributes), 10 the EPS, 21 the EDLI, 22 its administration charges (nil). */
  function pfTotals(rows) {
    const sum = (k) => rows.reduce((s, r) => s + num(r[k]), 0), t = { ee: sum('pfEmp'), er: sum('epf'), eps: sum('eps'), edli: sum('edli'), gross: sum('gross'), pfWage: sum('pfWage'), epsWage: sum('epsWage') };
    t.ac1 = t.ee + t.er; t.ac2 = rows.some(r => num(r.pfWage) > 0) ? Math.max(sum('admin'), R.adminMin) : 0; t.ac10 = t.eps; t.ac21 = t.edli; t.ac22 = 0; t.total = t.ac1 + t.ac2 + t.ac10 + t.ac21 + t.ac22;
    return t;
  }
  const pfAccounts = (t) => [['A/c 1: EPF, employee\'s share', t.ee], ['A/c 1: EPF, employer\'s share', t.er], ['A/c 10: Employees\' Pension Scheme', t.ac10], ['A/c 21: EDLI', t.ac21], ['A/c 2: administration charges', t.ac2], ['A/c 22: EDLI administration charges', t.ac22]];
  function esiRows(d, r) {
    if (r.status !== 'Draft') return r.rows || [];
    return onRolls(d, r).filter(m => esiOn(d, m, r.month)).map(m => { const w = work(m, r.month, (r.ncp || {})[m.id], flagsOf(d, m, r.month)); return { mid: m.id, ip: m.ip || '', name: m.name, days: w.paid, ncp: w.ncp, wages: w.esiWage, emp: w.esiEmp, er: w.esiEr }; });
  }
  const esiTotals = (rows) => { const sum = (k) => r2(rows.reduce((s, r) => s + num(r[k]), 0)), t = { wages: sum('wages'), emp: sum('emp'), er: sum('er') }; t.total = t.emp + t.er; return t; };

  // ------------------------------------------------------------ the establishment
  const OWN = ['Proprietorship', 'Partnership', 'Limited Liability Partnership', 'Private Limited Company', 'Public Limited Company', 'Society / Trust', 'Others'];
  const EST_F = [{ ty: 'head', t: 'Establishment' }, { k: 'name', t: 'Name of the Establishment', req: true, up: true, span: true }, { k: 'own', t: 'Type of Ownership', ty: 'sel', o: OWN, req: true }, { k: 'pan', t: 'PAN of the Establishment', req: true, pat: 'pan', up: true, dpan: true }, { k: 'setup', t: 'Date of Setting Up', ty: 'date', req: true },
    { k: 'act', t: 'Nature of Business', ty: 'sel', o: ['Trading / commercial establishment', 'Manufacturing (factory)', 'Hotel / restaurant', 'Educational institution', 'Hospital / medical institution', 'Construction', 'Transport', 'Security / manpower services', 'IT / software services', 'Other'], req: true }, { k: 'staff', t: 'Number of Employees', ty: 'num', req: true, hint: 'With those engaged through a contractor' },
    { ty: 'head', t: 'Address' }, { k: 'flat', t: 'Door / Building', req: true }, { k: 'road', t: 'Road / Street / Area', req: true }, { k: 'city', t: 'Town / City / District', req: true }, { k: 'state', t: 'State / Union Territory', ty: 'sel', o: [], req: true }, { k: 'pin', t: 'PIN Code', req: true, pat: 'pin' }, { k: 'mobile', t: 'Mobile Number', req: true, pat: 'mobile' }, { k: 'email', t: 'Email Address', req: true, pat: 'email' },
    { ty: 'head', t: 'Employer / Authorised Signatory' }, { k: 'rname', t: 'Full Name', req: true }, { k: 'rdesig', t: 'Designation', req: true },
    { ty: 'head', t: 'Coverage' }, { k: 'pfOn', t: 'Employees\' Provident Fund (EPF, EPS and EDLI)', ty: 'chk', def: true, hint: 'Applies with ' + R.pfStaff + ' or more employees' }, { k: 'pfVol', t: 'EPF by choice: fewer than ' + R.pfStaff + ' employees, the employer and most of the employees agree', ty: 'chk' },
    { k: 'esiOn', t: 'Employees\' State Insurance (ESI)', ty: 'chk', def: true, hint: 'Applies with ' + R.esiStaff + ' or more employees' }, { k: 'esiVol', t: 'ESI by choice: fewer than ' + R.esiStaff + ' employees, the employer and most of the employees agree', ty: 'chk' },
    { k: 'ok', t: 'I declare that what is stated above is true to the best of my knowledge and belief.', ty: 'chk', span: true }];
  // What is wrong with an application: [field, words], or null
  function estError(o, d) {
    const n = num(o.staff);
    if (U.dateMs(o.setup) > Date.now()) return ['setup', 'This date cannot be in the future'];
    if (!(n >= 1) || n !== Math.floor(n)) return ['staff', 'Give the number of employees: 1 or more'];
    if (!o.pfOn && !o.esiOn) return ['pfOn', 'Choose the EPF, the ESI or both'];
    if (n >= R.pfStaff && !o.pfOn) return ['pfOn', 'With ' + R.pfStaff + ' or more employees the establishment is covered by the EPF: tick it'];
    if (n < R.pfStaff && o.pfOn && !o.pfVol) return ['pfVol', 'With fewer than ' + R.pfStaff + ' employees the EPF does not apply by itself: tick EPF by choice, or leave the EPF out'];
    if (n >= R.esiStaff && !o.esiOn) return ['esiOn', 'With ' + R.esiStaff + ' or more employees the establishment is covered by the ESI: tick it'];
    if (n < R.esiStaff && o.esiOn && !o.esiVol) return ['esiVol', 'With fewer than ' + R.esiStaff + ' employees the ESI does not apply by itself: tick ESI by choice, or leave the ESI out'];
    if (d.pf.ests.some(e => e.a.pan === o.pan)) return ['pan', 'An establishment on this PAN is registered here already'];
    if (!o.ok) return ['ok', 'Tick the declaration'];
    return null;
  }
  // Dummy numbers in the form of the real ones: a PF code (region, office, 7 digits, extension), a 17-digit ESI code, a 12-digit UAN, a 10-digit insurance number
  const PF_OFFICE = { 36: 'APHYD', 37: 'APVSP', 27: 'MHBAN', '07': 'DLCPM', 29: 'BGBNG', 33: 'TNMAS', 19: 'WBCAL', 24: 'GJAHD', 32: 'KRTVM', '08': 'RJRAJ', '09': 'UPKNP', 10: 'BRPAT', 21: 'ORBBS', 23: 'MPBPL', '03': 'PBCHD', '06': 'HRGGN' };
  const newPfCode = (state) => (PF_OFFICE[U.stateCode(state)] || (U.stateName(state).replace(/[^A-Za-z]/g, '') + 'XXXXX').slice(0, 5).toUpperCase()) + digits(7) + '000';
  const newEsiCode = (state) => (U.stateCode(state) || '36') + '00' + digits(6) + '0001001';
  const fresh = (list, k, make) => { let v; do { v = make(); } while (list.some(x => x[k] === v)); return v; };
  // The UAN and the insurance number are given when the employee first comes under the PF and the ESI
  function numbers(d, m, month) {
    if (!m.uan && pfOn(d, m, month)) m.uan = fresh(d.pf.members, 'uan', () => '10' + digits(10));
    if (!m.ip && esiOn(d, m, month)) m.ip = fresh(d.pf.members, 'ip', () => (U.stateCode(estOf(d, m.est).a.state) || '36') + digits(8));
  }

  // ------------------------------------------------------------ the employee
  const memSpecs = (ests) => [{ k: 'est', t: 'Establishment', ty: 'sel', o: ests.map(e => [e.id, e.a.name]), req: true, span: true }, { ty: 'head', t: 'Employee' }, { k: 'name', t: 'Name', req: true, up: true }, { k: 'father', t: 'Father\'s / Spouse\'s Name', req: true, up: true }, { k: 'dob', t: 'Date of Birth', ty: 'date', req: true }, { k: 'gender', t: 'Gender', ty: 'sel', o: ['Male', 'Female', 'Transgender'], req: true },
    { k: 'doj', t: 'Date of Joining', ty: 'date', req: true }, { k: 'dol', t: 'Date of Leaving', ty: 'date', hint: 'Blank while in service' }, { k: 'mobile', t: 'Mobile Number', pat: 'mobile' }, { k: 'pan', t: 'PAN', pat: 'pan', up: true, dpan: true, hint: 'Aadhaar is not asked for in the practice' },
    { ty: 'head', t: 'Pay of a month' }, { k: 'basic', t: 'Basic', ty: 'num', req: true }, { k: 'da', t: 'Dearness Allowance', ty: 'num' }, { k: 'hra', t: 'House Rent Allowance', ty: 'num' }, { k: 'conv', t: 'Conveyance', ty: 'num' }, { k: 'special', t: 'Special / Other Allowances', ty: 'num' },
    { ty: 'head', t: 'Coverage' }, { k: 'pwd', t: 'Person with a disability (ESI wage ceiling ' + n0(R.esiCeilPwd) + ')', ty: 'chk' }, { k: 'hasUan', t: 'A PF member from an earlier job (has a UAN)', ty: 'chk' }, { k: 'uanOld', t: 'UAN of the earlier job', hint: '12 digits' }, { k: 'pfOpt', t: 'Wages above the ceiling: joins the PF on a joint request with the employer', ty: 'chk', hint: 'The contribution stays on wages up to the ceiling' }];
  function memError(o, d) {
    const b = U.dateMs(o.dob), j = U.dateMs(o.doj), l = U.dateMs(o.dol);
    if (!d.pf.ests.some(e => e.id === o.est)) return ['est', 'Choose the establishment'];
    for (const k of ['basic', 'da', 'hra', 'conv', 'special']) if (num(o[k]) < 0) return [k, 'An amount cannot be negative'];
    if (!(num(o.basic) > 0)) return ['basic', 'Give the basic pay of a month'];
    if (j > Date.now()) return ['doj', 'The date of joining cannot be in the future'];
    if (ageAt(o.dob, o.doj) < 14 || b >= j) return ['dob', 'An employee is at least 14 years old on the day of joining'];
    if (l && l < j) return ['dol', 'The date of leaving is not before the date of joining'];
    if (o.hasUan && !/^[0-9]{12}$/.test(o.uanOld || '')) return ['uanOld', 'A UAN is 12 digits'];
    return null;
  }
  const appliesText = (d, o) => {
    const full = fullWages(o), month = ym(new Date()), e = estOf(d, o.est), pf = pfOn(d, o, month), esi = esiOn(d, o, month);
    return 'Wages of a month: ' + money(full) + ' (pay ' + money(payOf(o)) + '). PF: ' + (!e.pfCode ? 'the establishment is not under the EPF' : pf ? 'a member' + (full > R.ceil ? ', contributing on ' + n0(R.ceil) : '') : 'not a member, the wages are above ' + n0(R.ceil)) + '. ESI: ' + (!e.esiCode ? 'the establishment is not under the ESI' : esi ? 'covered' : 'not covered, the wages are above ' + n0(esiCeil(o))) + '.';
  };

  const pill = (s) => '<span class="pill ' + (s === 'Paid' ? 'ok' : 'warn') + '">' + esc(s) + '</span>';
  const lateText = (r, total, what) => { const ms = U.dateMs((r.pay || {}).paidOn), n = ms ? daysLate(r.month, ms) : 0; return n ? 'Paid ' + n + ' day' + (n === 1 ? '' : 's') + ' after the due date: simple interest at ' + R.intr + '% a year comes to ' + money(interest(total, r.month, ms)) + what : ''; };

  const Pf = {
    open(p) { if (p.e) return Pf.ecr(p.e); if (p.s) return Pf.esi(p.s); return Pf.home(); },
    home() {
      const d = load(), P = d.pf, now = ym(new Date()), est = (id) => estOf(d, id);
      const retRow = (r, rows, total, no, k) => '<tr><td class="left"><b>' + esc(est(r.est).a.name || '') + '</b></td><td>' + esc(monthName(r.month)) + '</td><td class="num">' + rows.length + '</td><td class="num">' + money(total) + '</td><td>' + esc(fmtD(new Date(dueOf(r.month)))) + '</td><td>' + pill(r.status) + '</td><td>' + esc(no || '-') + '</td><td class="actions"><button class="btn sm" data-' + k + '="' + r.id + '">' + (r.status === 'Paid' ? 'View' : 'Continue') + '</button><button class="btn sm red" data-x' + k + '="' + r.id + '">Delete</button></td></tr>';
      const root = frame('Training: PF / ESI', 'pfesi', card('Provident Fund and Employees\' State Insurance', '<p>Practise what an employer does every month: register the <b>establishment</b>, add the <b>employees</b> with their pay, then file the <b>PF return, Form VII (ECR)</b> and the <b>ESI contribution</b> of a wage month and pay their challans. The PF wage ceiling is <b>' + n0(R.ceil) + '</b> from 17 September 2026 (' + n0(R.ceilOld) + ' before it), and the wages are those of the Code on Social Security.</p>' +
        '<div class="btnrow"><button class="btn green" id="pfReg">Register Establishment</button><button class="btn blue" id="pfAdd">Add Employee</button><button class="btn" id="pfEcr">New PF Return (Form VII, ECR)</button><button class="btn" id="pfEsi">New ESI Contribution</button><button class="btn outline" id="pfCalc">Work out a Salary</button><button class="btn outline" id="pfForms">PF Forms</button><button class="btn outline" id="esiForms">ESI Forms</button><button class="btn outline" id="pfRules">Rates and Rules</button></div>') +
        '<div class="trn-h" style="margin-top:14px">Establishments</div>' + table(['Establishment', '#Employees', 'PF Code', 'ESI Employer Code', 'Registered on', ''], P.ests.map(e => '<tr><td class="left"><b>' + esc(e.a.name) + '</b><div class="small muted">' + esc(e.a.pan) + '</div></td><td class="num">' + P.members.filter(m => m.est === e.id).length + '</td><td><b>' + esc(e.pfCode || '-') + '</b></td><td><b>' + esc(e.esiCode || '-') + '</b></td><td>' + esc(fmtD(new Date(e.createdAt))) + '</td><td class="actions"><button class="btn sm outline" data-cert="' + e.id + '">Certificate</button><button class="btn sm red" data-xest="' + e.id + '">Delete</button></td></tr>'), 'pfEsts', 'No establishment yet. Press Register Establishment.') +
        '<div class="trn-h" style="margin-top:14px">Employees</div>' + table(['Employee', 'UAN', 'ESI Insurance No.', 'Joined', '#Pay (₹)', '#Wages (₹)', 'PF', 'ESI', ''], P.members.map(m => { const pf = pfOn(d, m, now), esi = esiOn(d, m, now); return '<tr><td class="left"><b>' + esc(m.name) + '</b><div class="small muted">' + esc(est(m.est).a.name || '') + (m.dol ? ', left on ' + esc(m.dol) : '') + '</div></td><td>' + esc(m.uan || '-') + '</td><td>' + esc(m.ip || '-') + '</td><td>' + esc(m.doj) + '</td><td class="num">' + money(payOf(m)) + '</td><td class="num">' + money(fullWages(m)) + '</td><td>' + (pf ? '<span class="pill ok">Member</span>' : '-') + '</td><td>' + (esi ? '<span class="pill ok">Covered</span>' : '-') + '</td><td class="actions"><button class="btn sm outline" data-em="' + m.id + '">Edit</button><button class="btn sm red" data-xm="' + m.id + '">Delete</button></td></tr>'; }), 'pfMems', 'No employee yet.') +
        '<div class="trn-h" style="margin-top:14px">PF returns: Form VII (ECR)</div>' + table(['Establishment', 'Wage Month', '#Members', '#Challan (₹)', 'Due Date', 'Status', 'TRRN', ''], P.ecrs.map(r => { const rows = ecrRows(d, r); return retRow(r, rows, pfTotals(rows).total, r.trrn, 'e'); }), 'pfEcrs', 'No PF return yet.') +
        '<div class="trn-h" style="margin-top:14px">ESI contributions</div>' + table(['Establishment', 'Wage Month', '#Insured Persons', '#Challan (₹)', 'Due Date', 'Status', 'Challan No.', ''], P.esis.map(r => { const rows = esiRows(d, r); return retRow(r, rows, esiTotals(rows).total, r.chNo, 's'); }), 'pfEsis', 'No ESI contribution yet.') + Training.PfForms.section(d), ['PF / ESI']);
      const on = (a, fn) => $$('[data-' + a + ']', root).forEach(b => b.onclick = () => fn(b.dataset[a])), drop = (title, msg, fn) => UI.confirm(title, msg, () => { const x = load(); fn(x.pf); save(x); go({ tab: 'pfesi' }); }, 'Delete');
      const have = (k, what) => { if (load().pf.ests.some(e => !k || e[k])) return true; UI.alert('Establishment needed', k ? 'No establishment here is registered under the ' + what + '.' : 'Register the establishment first: the employees and the returns are kept under it.'); return false; };
      $('#pfReg').onclick = () => Pf.register(); $('#pfAdd').onclick = () => { if (have()) Pf.member(); }; $('#pfEcr').onclick = () => { if (have('pfCode', 'EPF')) Pf.start('ecrs'); }; $('#pfEsi').onclick = () => { if (have('esiCode', 'ESI')) Pf.start('esis'); };
      $('#pfCalc').onclick = () => Pf.calc(); $('#pfRules').onclick = () => Pf.rules(); $('#esiForms').onclick = () => Training.PfForms.esiList(); $('#pfForms').onclick = () => Pf.forms(() => { if (have('pfCode', 'EPF')) Pf.start('ecrs'); });
      on('cert', id => Print.show(Pf.certHtml(id))); on('em', id => Pf.member(load().pf.members.find(m => m.id === id))); on('e', id => go({ tab: 'pfesi', e: id })); on('s', id => go({ tab: 'pfesi', s: id }));
      on('xest', id => drop('Delete establishment', 'Delete this establishment, with its employees, its returns and its forms?', p => { ['members', 'ecrs', 'esis', 'forms'].forEach(k => { p[k] = p[k].filter(y => y.est !== id); }); p.ests = p.ests.filter(y => y.id !== id); }));
      on('xm', id => drop('Delete employee', 'Delete this employee? Returns already approved keep their lines.', p => { p.members = p.members.filter(y => y.id !== id); }));
      on('xe', id => drop('Delete PF return', 'Delete this practice return?', p => { p.ecrs = p.ecrs.filter(y => y.id !== id); }));
      on('pv', id => Print.show(Training.PfForms.paperHtml(id))); on('xpv', id => drop('Delete PF form', 'Delete this practice form?', p => { p.forms = p.forms.filter(y => y.id !== id); }));
      on('xs', id => drop('Delete ESI contribution', 'Delete this practice contribution?', p => { p.esis = p.esis.filter(y => y.id !== id); }));
    },
    // The forms and returns of the PF by their names; Form VII opens a new return
    forms(newEcr) {
      const d = load(), n = (c) => d.pf.forms.filter(x => x.form === c).length, bg = UI.modal({ title: 'PF forms and returns (EPF Scheme, 2026)', wide: true, body: table(['Form / Return', 'Purpose', 'Made by', '#Submitted', ''], FORMS.map(f => { const ecr = /ECR/.test(f[0]), code = f[0].split(' ')[1]; return '<tr><td class="left"><b>' + esc(f[0]) + '</b></td><td class="left">' + esc(f[1]) + '</td><td>' + esc(f[2]) + '</td><td class="num">' + (ecr ? d.pf.ecrs.length : n(code)) + '</td><td class="actions">' + (ecr ? '<button class="btn sm green" id="pfFormEcr">New PF Return</button>' : '<button class="btn sm green" data-fill="' + code + '">Fill</button>') + '</td></tr>'; }), 'pfFormList') +
        '<div class="hint" style="margin-top:8px">Form VII (ECR) is the monthly return with its challan. A form of the employer is filled for an establishment under the EPF, a claim for a member who has a UAN. Form XI needs the contractor on Form X, and Form XII the Forms XI of the month.</div>', buttons: [{ label: 'Close', cls: 'outline' }] });
      $('#pfFormEcr', bg).onclick = () => { bg.remove(); newEcr(); }; $$('[data-fill]', bg).forEach(b => b.onclick = () => { bg.remove(); Training.PfForms.fill(b.dataset.fill); });
    },
    rules() {
      UI.modal({ title: 'PF and ESI: rates and rules', wide: true, body: '<div class="trn-sub" style="margin:0 0 6px">Wages</div><p>Code on Social Security, section 2(88): basic pay, dearness allowance and the special allowance are wages. House rent allowance, conveyance and overtime are left out, but only up to half of the pay: what they are above half is added back. So the wages are never less than ' + R.floor + '% of the pay.</p>' +
        '<div class="trn-sub" style="margin:10px 0 6px">Provident fund</div>' + table(['', 'Up to 16 September 2026', 'From 17 September 2026'], [['Wage ceiling', n0(R.ceilOld), n0(R.ceil)], ['Employee, EPF ' + R.pf + '%: at most', n0(R.ceilOld * R.pf / 100), n0(R.ceil * R.pf / 100)], ['Employer, EPS ' + R.eps + '%: at most', n0(Math.round(R.ceilOld * R.eps / 100)), n0(Math.round(R.ceil * R.eps / 100))], ['Employer, EPF (the rest of ' + R.pf + '%): at most', n0(R.ceilOld * R.pf / 100 - Math.round(R.ceilOld * R.eps / 100)), n0(R.ceil * R.pf / 100 - Math.round(R.ceil * R.eps / 100))], ['Employer, EDLI ' + R.edli + '%: at most', n0(R.ceilOld * R.edli / 100), n0(R.ceil * R.edli / 100)]].map(r => '<tr><td class="left">' + esc(r[0]) + '</td><td>' + r[1] + '</td><td><b>' + r[2] + '</b></td></tr>')) +
        '<ul style="margin:8px 0 0 18px;line-height:1.6"><li>An establishment with ' + R.pfStaff + ' or more employees is covered; a smaller one may join by choice.</li><li>An employee whose wages are within the ceiling is a member. From 17 September 2026 that takes in those between ' + n0(R.ceilOld + 1) + ' and ' + n0(R.ceil) + '. Above the ceiling one joins on a joint request, and a member stays a member.</li><li>September 2026 is one return: the wages of 1 to 16 September go by ' + n0(R.ceilOld) + ' and those of 17 to 30 September by ' + n0(R.ceil) + ', each in proportion to its days.</li><li>Administration charges are ' + R.admin + '% of the wages, at least ' + n0(R.adminMin) + ' a month. Nobody of ' + R.epsAge + ' or more is in the pension scheme.</li><li>The ECR (Form VII) is filed and the challan paid by the 15th of the next month.</li></ul>' +
        '<div class="trn-sub" style="margin:10px 0 6px">Employees\' State Insurance</div><ul style="margin:0 0 0 18px;line-height:1.6"><li>An establishment with ' + R.esiStaff + ' or more employees is covered.</li><li>An employee with wages of ' + n0(R.esiCeil) + ' or less a month is covered (' + n0(R.esiCeilPwd) + ' for a person with a disability).</li><li>Employee ' + R.esiEmp + '%, employer ' + R.esiEr + '% of the wages, each rounded up to the rupee. No employee\'s share on an average daily wage of ' + R.esiDaily + ' or less.</li><li>Contribution periods: April to September and October to March. Covered once, covered to the end of the period, even when the wages go above the ceiling.</li><li>The contribution is paid by the 15th of the next month.</li></ul>' +
        '<div class="hint" style="margin-top:8px">Paid late, simple interest runs at ' + R.intr + '% a year, and damages may be levied besides. Check a rate on the sites of the EPFO and the ESIC before using it for a real payment.</div>', buttons: [{ label: 'Close', cls: 'outline' }] });
    },
    // A salary worked out as it is typed, for any month
    calc() {
      const ms = months(), F = [['basic', 'Basic'], ['da', 'Dearness Allowance'], ['hra', 'House Rent Allowance'], ['conv', 'Conveyance'], ['special', 'Special / Other Allowances'], ['ncp', 'Days not paid']];
      const bg = UI.modal({ title: 'Work out a salary', wide: true, body: '<div class="grid2">' + UI.field('Wage Month', UI.select('pcM', ms.map(m => [m, monthName(m)]), ms[0])) + '<div class="field">' + UI.check('pcPwd', 'Person with a disability', false) + '</div>' + F.map(f => UI.field(f[1], UI.input('pc_' + f[0], '', { type: 'number', attrs: ' min="0" step="any"' }))).join('') + '</div><div id="pcOut" style="margin-top:10px"></div>', buttons: [{ label: 'Close', cls: 'outline' }] });
      const draw = () => { const m = { pwd: UI.val('pcPwd', bg) }, month = UI.val('pcM', bg); F.forEach(f => { m[f[0]] = num(UI.val('pc_' + f[0], bg)); }); if (!(payOf(m) > 0)) { $('#pcOut', bg).innerHTML = '<div class="hint">Type the pay of a month, head by head.</div>'; return; }
        const full = fullWages(m); $('#pcOut', bg).innerHTML = kvs(explain(work(m, month, m.ncp, { pf: full <= (month < R.from ? R.ceilOld : R.ceil), esi: full <= esiCeil(m), eps: true, sepNew: month === R.from && full > R.ceilOld }))); };
      $$('input, select', bg).forEach(el => ['input', 'change'].forEach(ev => el.addEventListener(ev, draw))); draw();
    },
    register() {
      const specs = withStates(EST_F);
      UI.modal({ title: 'Registration of an establishment: EPF and ESI', wide: true, body: '<div class="hint" style="margin-bottom:8px">On the real portal an establishment registers for both at once (the Shram Suvidha Portal; a new company with its incorporation). Here nothing is uploaded or sent.</div>' + fieldsHtml(specs, {}, 'pe_'),
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Submit', cls: 'green', onClick: (bg) => {
          const a = fieldsRead(specs, bg, 'pe_'); if (fieldsBad(specs, a, bg, 'pe_')) return false;
          const e = estError(a, load()); if (e) { UI.mark('pe_' + e[0], true, bg); UI.toast(e[1], 7000); return false; }
          otp('Verify the application', 'Enter the OTP sent to ' + a.mobile + ' and ' + a.email + '.', () => { const x = load(), t = { id: uid(), createdAt: Date.now(), a }; if (a.pfOn) t.pfCode = fresh(x.pf.ests, 'pfCode', () => newPfCode(a.state)); if (a.esiOn) t.esiCode = fresh(x.pf.ests, 'esiCode', () => newEsiCode(a.state)); x.pf.ests.push(t); save(x);
            UI.modal({ title: 'Establishment registered', body: '<p>' + esc(a.name) + ' is registered.</p>' + (t.pfCode ? '<p>PF Establishment Code</p><p class="trn-num" id="pePf">' + esc(t.pfCode) + '</p>' : '') + (t.esiCode ? '<p>ESI Employer Code</p><p class="trn-num" id="peEsi">' + esc(t.esiCode) + '</p>' : '') + '<p class="hint">Dummy numbers, for the practice only. Add the employees next.</p>', buttons: [{ label: 'OK', cls: 'green', onClick: () => go({ tab: 'pfesi' }) }] }); });
        } }] });
    },
    member(old) {
      const d = load(), specs = memSpecs(d.pf.ests);
      const bg = UI.modal({ title: old ? 'Edit employee' : 'Add employee', wide: true, body: fieldsHtml(specs, old || { est: d.pf.ests[0].id }, 'pm_') + '<div class="hint" id="pmApplies" style="margin-top:8px"></div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Save', cls: 'green', onClick: (bg) => {
          const o = fieldsRead(specs, bg, 'pm_', old ? JSON.parse(JSON.stringify(old)) : { id: uid(), createdAt: Date.now() }); if (fieldsBad(specs, o, bg, 'pm_')) return false;
          const x = load(), e = memError(o, x); if (e) { UI.mark('pm_' + e[0], true, bg); UI.toast(e[1], 7000); return false; }
          if (o.hasUan) o.uan = o.uanOld; numbers(x, o, ym(new Date()));
          const at = x.pf.members.findIndex(m => m.id === o.id); if (at >= 0) x.pf.members[at] = o; else x.pf.members.push(o); save(x); go({ tab: 'pfesi' });
        } }] });
      const draw = () => { const o = fieldsRead(specs, bg, 'pm_', old || {}); $('#pmApplies', bg).textContent = payOf(o) > 0 && o.est ? appliesText(d, o) : ''; };
      $$('input, select', bg).forEach(el => ['input', 'change'].forEach(ev => el.addEventListener(ev, draw))); draw();
    },
    // A new return of a wage month: list 'ecrs' (the PF) or 'esis'
    start(list) {
      const d = load(), pf = list === 'ecrs', ests = d.pf.ests.filter(e => pf ? e.pfCode : e.esiCode), ms = months();
      if (!ms.length) { UI.alert('No month yet', 'A return is made for a wage month that is over.'); return; }
      UI.modal({ title: pf ? 'New PF Return (Form VII, ECR)' : 'New ESI Contribution', body: UI.field('Establishment', UI.select('psE', ests.map(e => [e.id, (pf ? e.pfCode : e.esiCode) + '  ' + e.a.name]), ests[0].id), { req: true }) + UI.field('Wage Month', UI.select('psM', ms.map(m => [m, monthName(m)]), ms[0]), { req: true }) + '<div class="hint">Due by the 15th of the month after the wage month.</div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Continue', cls: 'green', onClick: (bg) => {
          const x = load(), o = { est: UI.val('psE', bg), month: UI.val('psM', bg) }; let r = x.pf[list].find(y => y.est === o.est && y.month === o.month);
          if (!r) { r = Object.assign(o, { id: uid(), createdAt: Date.now(), status: 'Draft', ncp: {} });
            if (!(pf ? ecrRows(x, r) : esiRows(x, r)).length) { UI.toast(pf ? 'No employee of this establishment is a PF member in ' + monthName(o.month) + ': add the employees first' : 'No employee of this establishment is covered by the ESI in ' + monthName(o.month) + ': add the employees first', 7000); return false; }
            x.pf.members.forEach(m => { if (m.est === o.est) numbers(x, m, o.month); }); x.pf[list].push(r); save(x); }
          go(pf ? { tab: 'pfesi', e: r.id } : { tab: 'pfesi', s: r.id });
        } }] });
    },
    // The days not paid of a line, typed on a draft
    ncpWire(root, list, id, p) { $$('[data-ncp]', root).forEach(el => el.onchange = () => { const x = load(), y = x.pf[list].find(z => z.id === id), max = +el.max, v = Math.min(max, Math.max(0, Math.floor(num(el.value)))); y.ncp = Object.assign({}, y.ncp, { [el.dataset.ncp]: v }); save(x); go(p); }); },
    ncpCell: (r, x, draft) => draft ? '<input type="number" min="0" max="' + x.days + '" step="1" data-ncp="' + x.mid + '" value="' + (x.ncp || 0) + '" style="width:70px;text-align:right">' : String(x.ncp || 0),
    how(r, mid) { const d = load(), m = d.pf.members.find(x => x.id === mid); if (!m) { UI.toast('This employee is no longer there'); return; } UI.modal({ title: m.name + ': ' + monthName(r.month), wide: true, body: kvs(explain(work(m, r.month, (r.ncp || {})[mid], flagsOf(d, m, r.month)))), buttons: [{ label: 'Close', cls: 'outline' }] }); },
    pay(list, r, e, total, rows, amounts, title) {
      EPay.pay({ title, rows, amounts, total, check: (ms) => ms <= monthEnd(r.month) ? 'The contribution of ' + monthName(r.month) + ' is paid after the month is over' : '',
        done: (paid) => { const x = load(), y = x.pf[list].find(z => z.id === r.id); y.status = 'Paid'; y.pay = paid; save(x); UI.toast('Paid: ' + money(total), 4000, 'ok'); go(list === 'ecrs' ? { tab: 'pfesi', e: r.id } : { tab: 'pfesi', s: r.id }); } });
    },
    // ---------------------------------------------------------- the PF return
    ecr(id) {
      const d = load(), r = d.pf.ecrs.find(x => x.id === id), e = r && d.pf.ests.find(x => x.id === r.est); if (!r || !e) return Pf.home();
      const draft = r.status === 'Draft', rows = ecrRows(d, r), t = pfTotals(rows), late = lateText(r, t.total, ' (section 7Q); damages may be levied besides.');
      const root = frame('Training: PF Return (Form VII, ECR)', 'pfesi', card('', kvs([['Establishment', '<b>' + esc(e.a.name) + '</b>'], ['PF Code', '<b>' + esc(e.pfCode) + '</b>'], ['Wage Month', esc(monthName(r.month))], ['PF wage ceiling of the month', n0(pfCeiling(r.month)) + (r.month === R.from ? ' (' + n0(R.ceilOld) + ' for 16 days, ' + n0(R.ceil) + ' for 14 days)' : '')], ['Due Date', esc(fmtD(new Date(dueOf(r.month))))], ['Status', pill(r.status) + (r.trrn ? '   TRRN ' + esc(r.trrn) : '') + (r.pay ? ', paid on ' + esc(r.pay.paidOn) : '')]]) + (late ? '<div class="hint red" id="peLate">' + esc(late) + '</div>' : '')) +
        card('Member details', (draft ? '<div class="hint" style="margin-bottom:8px">NCP days are the days of the month for which no wages were paid. Type them and the line is worked out again.</div>' : '') + table(['UAN', 'Member', '#Gross Wages', '#EPF Wages', '#EPS Wages', '#EDLI Wages', '#EPF (employee)', '#EPS (employer)', '#EPF (employer)', '#NCP Days', ''], rows.map(x => '<tr><td>' + esc(x.uan || '-') + '</td><td class="left"><b>' + esc(x.name) + '</b></td><td class="num">' + n0(x.gross) + '</td><td class="num">' + n0(x.pfWage) + '</td><td class="num">' + n0(x.epsWage) + '</td><td class="num">' + n0(x.pfWage) + '</td><td class="num">' + n0(x.pfEmp) + '</td><td class="num">' + n0(x.eps) + '</td><td class="num">' + n0(x.epf) + '</td><td class="num">' + Pf.ncpCell(r, x, draft) + '</td><td class="actions">' + (draft ? '<button class="btn sm outline" data-how="' + x.mid + '">Working</button>' : '') + '</td></tr>')
          .concat(rows.length ? ['<tr class="total"><td class="left" colspan="2">Total</td><td class="num">' + n0(t.gross) + '</td><td class="num">' + n0(t.pfWage) + '</td><td class="num">' + n0(t.epsWage) + '</td><td class="num">' + n0(t.pfWage) + '</td><td class="num" id="peEe">' + n0(t.ee) + '</td><td class="num">' + n0(t.eps) + '</td><td class="num">' + n0(t.er) + '</td><td colspan="2"></td></tr>'] : []), 'peRows', 'No employee of this establishment is a PF member in this month.')) +
        card('Challan', table(['Account', '#Amount (₹)'], pfAccounts(t).map(a => '<tr><td class="left">' + esc(a[0]) + '</td><td class="num">' + money(a[1]) + '</td></tr>').concat(['<tr class="total"><td class="left">Total</td><td class="num" id="peTotal">' + money(t.total) + '</td></tr>']), 'peCh') +
          '<div class="btnrow"><button class="btn outline" id="peBack">Back</button><button class="btn outline" id="pePrev">Preview</button><button class="btn outline" id="peTxt">ECR Text File</button><span style="margin-left:auto"></span>' + (draft ? '<button class="btn green" id="peOk"' + (rows.length ? '' : ' disabled') + '>Approve ECR</button>' : r.status === 'Approved' ? '<button class="btn green" id="pePay">Pay Challan</button>' : '') + '</div>'), ['PF / ESI', 'ECR', monthName(r.month)]);
      $('#peBack').onclick = () => go({ tab: 'pfesi' }); $('#pePrev').onclick = () => Print.show(Pf.ecrHtml(id));
      $('#peTxt').onclick = () => UI.modal({ title: 'ECR text file', wide: true, body: '<div class="hint" style="margin-bottom:8px">The file uploaded on the employer\'s portal: a line a member, the fields separated by #~#. UAN, name, gross wages, EPF wages, EPS wages, EDLI wages, EPF of the employee, EPS, EPF of the employer, NCP days, refund of advances.</div><pre id="peFile" style="white-space:pre-wrap;word-break:break-all;font-size:12px;margin:0">' + esc(Pf.ecrText(rows)) + '</pre>', buttons: [{ label: 'Close', cls: 'outline' }] });
      if (draft) {
        Pf.ncpWire(root, 'ecrs', id, { tab: 'pfesi', e: id }); $$('[data-how]', root).forEach(b => b.onclick = () => Pf.how(r, b.dataset.how));
        $('#peOk').onclick = () => UI.modal({ title: 'Approve the ECR of ' + monthName(r.month), body: '<div class="field">' + UI.check('peDecl', 'I, ' + e.a.rname + ', certify that the wages and the contributions of the ' + rows.length + ' member' + (rows.length === 1 ? '' : 's') + ' above are correct.', false) + '</div><div class="hint">An approved ECR cannot be changed. It gives the Temporary Return Reference Number (TRRN) the challan is paid under.</div>', buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Approve', cls: 'green', onClick: (bg) => {
          if (!UI.val('peDecl', bg)) { UI.toast('Tick the declaration to approve'); return false; }
          otp('Approve the ECR', 'Enter the OTP sent to the mobile number of the employer.', () => { const x = load(), y = x.pf.ecrs.find(z => z.id === id); x.pf.members.forEach(m => { if (m.est === y.est) numbers(x, m, y.month); }); y.rows = ecrRows(x, y); y.status = 'Approved'; y.approvedAt = Date.now(); y.trrn = digits(13);
            y.rows.forEach(w => { const m = x.pf.members.find(z => z.id === w.mid); if (m && w.pfWage > 0 && (!m.joinedFrom || m.joinedFrom > y.month)) m.joinedFrom = y.month; }); save(x);
            UI.modal({ title: 'ECR approved', body: '<p>The return of ' + esc(monthName(r.month)) + ' is approved. The Temporary Return Reference Number is</p><p class="trn-num" id="peTrrn">' + y.trrn + '</p><p>Pay the challan by ' + esc(fmtD(new Date(dueOf(r.month)))) + '.</p>', buttons: [{ label: 'OK', cls: 'green', onClick: () => go({ tab: 'pfesi', e: id }) }] }); });
        } }] });
      }
      if (r.status === 'Approved') $('#pePay').onclick = () => Pf.pay('ecrs', r, e, t.total, [['Establishment', e.a.name], ['PF Code', e.pfCode], ['Wage Month', monthName(r.month)], ['TRRN', r.trrn]], pfAccounts(t), 'Pay the PF challan');
    },
    ecrText: (rows) => rows.map(x => [x.uan, x.name, x.gross, x.pfWage, x.epsWage, x.pfWage, x.pfEmp, x.eps, x.epf, x.ncp || 0, 0].join('#~#')).join('\n'),
    // ---------------------------------------------------------- the ESI contribution
    esi(id) {
      const d = load(), r = d.pf.esis.find(x => x.id === id), e = r && d.pf.ests.find(x => x.id === r.est); if (!r || !e) return Pf.home();
      const draft = r.status === 'Draft', rows = esiRows(d, r), t = esiTotals(rows), late = lateText(r, t.total, '.');
      const root = frame('Training: ESI Contribution', 'pfesi', card('', kvs([['Establishment', '<b>' + esc(e.a.name) + '</b>'], ['ESI Employer Code', '<b>' + esc(e.esiCode) + '</b>'], ['Wage Month', esc(monthName(r.month))], ['Contribution Period', esc(periodText(r.month))], ['Due Date', esc(fmtD(new Date(dueOf(r.month))))], ['Status', pill(r.status) + (r.chNo ? '   Challan ' + esc(r.chNo) : '') + (r.pay ? ', paid on ' + esc(r.pay.paidOn) : '')]]) + (late ? '<div class="hint red" id="psLate">' + esc(late) + '</div>' : '')) +
        card('Monthly contribution', (draft ? '<div class="hint" style="margin-bottom:8px">Type the days for which no wages were paid; the days and the wages follow.</div>' : '') + table(['Insurance No.', 'Insured Person', '#Days Paid', '#Wages (₹)', '#Employee ' + R.esiEmp + '% (₹)', '#Employer ' + R.esiEr + '% (₹)', '#Days Not Paid', ''], rows.map(x => '<tr><td>' + esc(x.ip || '-') + '</td><td class="left"><b>' + esc(x.name) + '</b></td><td class="num">' + x.days + '</td><td class="num">' + money(x.wages) + '</td><td class="num">' + n0(x.emp) + '</td><td class="num">' + n0(x.er) + '</td><td class="num">' + Pf.ncpCell(r, Object.assign({}, x, { days: x.days + num(x.ncp) }), draft) + '</td><td class="actions">' + (draft ? '<button class="btn sm outline" data-how="' + x.mid + '">Working</button>' : '') + '</td></tr>')
          .concat(rows.length ? ['<tr class="total"><td class="left" colspan="3">Total</td><td class="num">' + money(t.wages) + '</td><td class="num">' + n0(t.emp) + '</td><td class="num">' + n0(t.er) + '</td><td colspan="2"></td></tr>', '<tr class="total"><td class="left" colspan="4">Challan</td><td class="num" colspan="2" id="psTotal">' + money(t.total) + '</td><td colspan="2"></td></tr>'] : []), 'psRows', 'No employee of this establishment is covered by the ESI in this month.') +
          '<div class="btnrow"><button class="btn outline" id="psBack">Back</button><button class="btn outline" id="psPrev">Preview</button><span style="margin-left:auto"></span>' + (draft ? '<button class="btn green" id="psOk"' + (rows.length ? '' : ' disabled') + '>Submit Contribution</button>' : r.status === 'Submitted' ? '<button class="btn green" id="psPay">Pay Challan</button>' : '') + '</div>'), ['PF / ESI', 'ESI', monthName(r.month)]);
      $('#psBack').onclick = () => go({ tab: 'pfesi' }); $('#psPrev').onclick = () => Print.show(Pf.esiHtml(id));
      if (draft) {
        Pf.ncpWire(root, 'esis', id, { tab: 'pfesi', s: id }); $$('[data-how]', root).forEach(b => b.onclick = () => Pf.how(r, b.dataset.how));
        $('#psOk').onclick = () => UI.modal({ title: 'Submit the contribution of ' + monthName(r.month), body: '<div class="field">' + UI.check('psDecl', 'I, ' + e.a.rname + ', certify that the days and the wages of the ' + rows.length + ' insured person' + (rows.length === 1 ? '' : 's') + ' above are correct.', false) + '</div><div class="hint">A contribution submitted cannot be changed. It gives the challan number it is paid under.</div>', buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Submit', cls: 'green', onClick: (bg) => {
          if (!UI.val('psDecl', bg)) { UI.toast('Tick the declaration to submit'); return false; }
          const x = load(), y = x.pf.esis.find(z => z.id === id); x.pf.members.forEach(m => { if (m.est === y.est) numbers(x, m, y.month); }); y.rows = esiRows(x, y); y.status = 'Submitted'; y.submittedAt = Date.now(); y.chNo = digits(14); save(x);
          UI.modal({ title: 'Contribution submitted', body: '<p>The contribution of ' + esc(monthName(r.month)) + ' is submitted. The challan number is</p><p class="trn-num" id="psCh">' + y.chNo + '</p><p>Pay it by ' + esc(fmtD(new Date(dueOf(r.month)))) + '.</p>', buttons: [{ label: 'OK', cls: 'green', onClick: () => go({ tab: 'pfesi', s: id }) }] });
        } }] });
      }
      if (r.status === 'Submitted') $('#psPay').onclick = () => Pf.pay('esis', r, e, t.total, [['Establishment', e.a.name], ['ESI Employer Code', e.esiCode], ['Wage Month', monthName(r.month)], ['Challan No.', r.chNo]], [['Employees\' contribution', t.emp], ['Employer\'s contribution', t.er]], 'Pay the ESI challan');
    },
    // ---------------------------------------------------------- the papers
    paper(name, title, inner) { return Print.page(name, Print.PAPERS.A4.css, '12mm 10mm', '<div style="font-family:Arial,sans-serif;font-size:10pt;color:#111"><div style="text-align:center;border:2px solid #b00;color:#b00;padding:6px;font-weight:bold;margin-bottom:12px">TRAINING COPY: FOR TRAINING AND EDUCATIONAL PURPOSE ONLY. Made in BlitzBook for classroom practice; not an official document: nothing was filed or paid, and every number on it is a dummy number.</div><div style="text-align:center"><b>' + title + '</b></div>' + inner + '</div>'); },
    grid(rows, head) { const td = (v, b) => '<td style="border:1px solid #999;padding:4px 6px">' + (b ? '<b>' : '') + esc(v) + (b ? '</b>' : '') + '</td>'; return '<table style="width:100%;border-collapse:collapse;margin-top:10px;font-size:9pt">' + (head ? '<tr>' + head.map(h => td(h, 1)).join('') + '</tr>' : '') + rows.map(r => '<tr>' + r.map(c => td(c)).join('') + '</tr>').join('') + '</table>'; },
    paidRows: (r) => r.pay ? [['Paid on', r.pay.paidOn], ['Mode', r.pay.mode], ['Bank reference (CRN)', r.pay.crn]] : [],
    certHtml(id) { const e = load().pf.ests.find(x => x.id === id), a = e.a; return Pf.paper('Registration_' + (e.pfCode || e.esiCode), 'REGISTRATION OF THE ESTABLISHMENT', Pf.grid([['Name', a.name], ['Type of ownership', a.own], ['PAN', a.pan], ['Nature of business', a.act], ['Address', [a.flat, a.road, a.city, U.stateName(a.state), a.pin].join(', ')], ['Employees', String(a.staff)], ['PF Establishment Code', e.pfCode || 'Not registered under the EPF'], ['ESI Employer Code', e.esiCode || 'Not registered under the ESI'], ['Employer / authorised signatory', a.rname + ', ' + a.rdesig], ['Date of registration', fmtD(new Date(e.createdAt))]]) + '<p>The codes are quoted on every return and challan of the establishment.</p>'); },
    ecrHtml(id) {
      const d = load(), r = d.pf.ecrs.find(x => x.id === id), e = estOf(d, r.est), rows = ecrRows(d, r), t = pfTotals(rows);
      return Pf.paper('ECR_' + e.pfCode + '_' + r.month, 'FORM VII: ELECTRONIC CHALLAN CUM RETURN (ECR)<br>Employees\' Provident Fund', Pf.grid([['Establishment', e.a.name], ['PF Code', e.pfCode], ['Wage month', monthName(r.month)], ['Due date', fmtD(new Date(dueOf(r.month)))], ['Status', r.status + (r.trrn ? ', TRRN ' + r.trrn : '')]].concat(Pf.paidRows(r))) +
        '<p><b>Member details</b></p>' + Pf.grid(rows.map((x, i) => [i + 1, x.uan || '-', x.name, n0(x.gross), n0(x.pfWage), n0(x.epsWage), n0(x.pfWage), n0(x.pfEmp), n0(x.eps), n0(x.epf), x.ncp || 0]).concat([['', '', 'Total', n0(t.gross), n0(t.pfWage), n0(t.epsWage), n0(t.pfWage), n0(t.ee), n0(t.eps), n0(t.er), '']]), ['Sr.', 'UAN', 'Name', 'Gross', 'EPF wages', 'EPS wages', 'EDLI wages', 'EPF (employee)', 'EPS', 'EPF (employer)', 'NCP']) +
        '<p><b>Challan</b></p>' + Pf.grid(pfAccounts(t).map(a => [a[0], n0(a[1])]).concat([['Total', n0(t.total)]])));
    },
    esiHtml(id) {
      const d = load(), r = d.pf.esis.find(x => x.id === id), e = estOf(d, r.est), rows = esiRows(d, r), t = esiTotals(rows);
      return Pf.paper('ESI_' + e.esiCode + '_' + r.month, 'MONTHLY CONTRIBUTION<br>Employees\' State Insurance', Pf.grid([['Establishment', e.a.name], ['ESI Employer Code', e.esiCode], ['Wage month', monthName(r.month)], ['Contribution period', periodText(r.month)], ['Due date', fmtD(new Date(dueOf(r.month)))], ['Status', r.status + (r.chNo ? ', challan ' + r.chNo : '')]].concat(Pf.paidRows(r))) +
        '<p><b>Insured persons</b></p>' + Pf.grid(rows.map((x, i) => [i + 1, x.ip || '-', x.name, x.days, n0(x.wages), n0(x.emp), n0(x.er)]).concat([['', '', 'Total', '', n0(t.wages), n0(t.emp), n0(t.er)], ['', '', 'Challan', '', '', '', n0(t.total)]]), ['Sr.', 'Insurance No.', 'Name', 'Days', 'Wages', 'Employee', 'Employer']));
    }
  };
  // For the checks (tools/trainingpf.js)
  Object.assign(Training, { Pf, PF_RULES: R, PF_FORMS: FORMS, pfMonths: months, pfMonthName: monthName, pfWork: work, pfExplain: explain, pfCeiling, pfTotals, pfInterest: interest, pfEstError: estError, pfMemError: memError, pfDue: dueOf, pfPeriod: periodOf, pfFlags: flagsOf });
})(window);
