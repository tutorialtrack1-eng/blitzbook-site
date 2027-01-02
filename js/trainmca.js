/* BlitzBook web portal - Training: MCA - Companies. The forms a company files with the Registrar of Companies on the
   portal of the Ministry of Corporate Affairs, as a classroom's practice. Nothing is filed and every number (SRN, CIN,
   DIN, PAN, TAN) is a dummy one; see training.js.

   SPICe+ (INC-32)   incorporation: Part A the name, Part B the company, with the e-MoA (INC-33), the e-AoA (INC-34),
                     the declaration INC-9 and AGILE-PRO-S. Approved, it gives a CIN, a PAN, a TAN and the certificate.
   INC-20A           the declaration of commencement of business, within 180 days of incorporation (section 10A).
   INC-22            the registered office: its change within the State, within 30 days (section 12).
   ADT-1             the appointment of the auditor, within 15 days of the meeting (section 139).
   AOC-4             the financial statements, within 30 days of the annual general meeting (section 137).
   MGT-7 / MGT-7A    the annual return, within 60 days of the meeting (section 92); MGT-7A for a One Person Company
                     and a small company.
   MGT-14            the resolutions and agreements of section 117, within 30 days of passing.
   DIR-12            the appointment of a director and the changes among the directors, within 30 days (section 170).

   The fee is that of the Companies (Registration Offices and Fees) Rules, 2014, by the authorised capital, and the
   additional fee of a late filing: a multiple of the fee, and for AOC-4 and MGT-7 a hundred rupees a day.

   More forms of a company (2 Jan 2027): DIR-3 KYC, DPT-3, MSME-1, PAS-3, SH-7, CHG-1 and CHG-4 (the charges of the
   company are kept, and a satisfied one is off), BEN-2 and STK-2 (strike-off: the company files nothing after it).
   MCA - LLP: FiLLiP incorporates a practice LLP (LLPIN, PAN, TAN); Form 3 the LLP agreement, Form 4 the partners,
   Form 8 the statement of account and solvency, Form 11 the annual return, Form 24 strike-off. An LLP is kept with
   the companies (llp: true). Its fee is by the contribution, and a late filing adds a multiple of it.

   Kept under 'mca' of the training record (cos: the companies incorporated here, forms: what was filed); it syncs
   as trn:mco:<id> and trn:mcf:<id> (appformat.js). */
(function (global) {
  'use strict';
  const { r2, digits, pick, uid, fmtD, load, save, fieldsHtml, fieldsRead, fieldsBad, otp, frame, go, card, kvs, table, dummyPan, sc, newTrn } = Training.kit;
  const { esc, num } = U, money = U.money, DAY = 86400000;
  const ms = (s) => U.dateMs(s), today = () => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime(); };
  const daysFrom = (a, b) => Math.round((b - a) / DAY);
  const data = () => { const d = load(); d.mca = d.mca || {}; d.mca.cos = d.mca.cos || []; d.mca.forms = d.mca.forms || []; return d; };

  // The company types of SPICe+: [key, words, what the name ends in, the letters of the CIN, the least directors, the least members]
  const TYPES = [['PVT', 'Private Limited Company', 'PRIVATE LIMITED', 'PTC', 2, 2], ['PUB', 'Public Limited Company', 'LIMITED', 'PLC', 3, 7], ['OPC', 'One Person Company', '(OPC) PRIVATE LIMITED', 'OPC', 1, 1]];
  const typeOf = (co) => TYPES.find(t => t[0] === co.type) || TYPES[0];
  // The letters of the State in a CIN (the Registrar it is registered with)
  const ROC = { 'Andhra Pradesh': 'AP', 'Arunachal Pradesh': 'AR', 'Assam': 'AS', 'Bihar': 'BR', 'Chhattisgarh': 'CT', 'Goa': 'GA', 'Gujarat': 'GJ', 'Haryana': 'HR', 'Himachal Pradesh': 'HP', 'Jharkhand': 'JH', 'Karnataka': 'KA', 'Kerala': 'KL', 'Madhya Pradesh': 'MP', 'Maharashtra': 'MH', 'Manipur': 'MN', 'Meghalaya': 'ML', 'Mizoram': 'MZ', 'Nagaland': 'NL', 'Odisha': 'OR', 'Punjab': 'PB', 'Rajasthan': 'RJ', 'Sikkim': 'SK', 'Tamil Nadu': 'TN', 'Telangana': 'TG', 'Tripura': 'TR', 'Uttar Pradesh': 'UP', 'Uttarakhand': 'UR', 'West Bengal': 'WB', 'Delhi': 'DL', 'Chandigarh': 'CH', 'Jammu and Kashmir': 'JK', 'Puducherry': 'PY' };
  const rocOf = (state) => ROC[U.stateName(state)] || U.stateName(state).replace(/[^A-Za-z]/g, '').slice(0, 2).toUpperCase() || 'XX';
  const newSrn = () => pick('ABCFGHRSTUX') + pick('ABCDEFGH') + digits(7);
  const newDin = () => '0' + (1 + Math.floor(Math.random() * 9)) + digits(6);
  // The financial years of a company that are over: [first year, words]
  const fyOf = (t) => { const d = new Date(t); return d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1; };
  const fyEnd = (fy) => new Date(fy + 1, 2, 31).getTime(), fyText = (fy) => fy + '-' + String(fy + 1).slice(2);
  const yearsOf = (co) => { const out = []; for (let fy = fyOf(ms(co.incDate)); fyEnd(fy) < today(); fy++) out.push(fy); return out; };
  // The last day for the annual general meeting of a year: six months from its end; the first one within nine months
  const agmBy = (co, fy) => { const first = fyOf(ms(co.incDate)) === fy, e = new Date(fyEnd(fy)); return new Date(e.getFullYear(), e.getMonth() + (first ? 9 : 6) + 1, 0).getTime(); };

  /* The fee of a form by the authorised capital, and what a late filing adds to it. */
  const feeOf = (co) => { const c = num(co.authCap); return c < 100000 ? 200 : c < 500000 ? 300 : c < 2500000 ? 400 : c < 10000000 ? 500 : 600; };
  const lateTimes = (days) => days <= 0 ? 0 : days <= 30 ? 2 : days <= 60 ? 4 : days <= 90 ? 6 : days <= 180 ? 10 : 12;
  // An LLP: the fee of a form by the contribution, and the multiple a late filing adds (LLP Rules, 2009, Annexure A)
  const llpFee = (co) => { const c = num(co.contribution); return c <= 100000 ? 50 : c <= 500000 ? 100 : c <= 1000000 ? 150 : c <= 2500000 ? 200 : c <= 10000000 ? 400 : 600; };
  const llpLate = (days) => days <= 0 ? 0 : days <= 15 ? 1 : days <= 30 ? 2 : days <= 60 ? 4 : days <= 90 ? 6 : days <= 180 ? 10 : days <= 360 ? 15 : 25;
  function feeFor(F, co, late) { const fee = F.noFee ? 0 : F.fix ? F.fix : co.llp ? llpFee(co) : feeOf(co), add = late <= 0 ? 0 : F.perDay ? late * 100 : fee * (co.llp ? llpLate(late) : lateTimes(late)); return { fee, add, total: fee + add }; }
  // The half-years of a company that are over: '2026-1' April to September 2026, '2026-2' October 2026 to March 2027
  const halfEnd = (h) => { const y = +String(h).slice(0, 4); return String(h).slice(5) === '1' ? new Date(y, 8, 30).getTime() : new Date(y + 1, 2, 31).getTime(); };
  const halfText = (h) => { const y = +String(h).slice(0, 4); return String(h).slice(5) === '1' ? 'April to September ' + y : 'October ' + y + ' to March ' + (y + 1); };
  const halvesOf = (co) => { const out = []; for (let y = fyOf(ms(co.incDate)); y <= fyOf(today()); y++) for (const n of [1, 2]) { const h = y + '-' + n; if (halfEnd(h) < today() && halfEnd(h) >= ms(co.incDate)) out.push(h); } return out; };

  const chk = (k, t, hint) => ({ k, t, ty: 'chk', span: true, hint });
  const need = (o, k, why) => o[k] ? null : [k, why];
  const notAfterToday = (o, k, what) => ms(o[k]) > today() ? [k, what + ' cannot be a day to come'] : null;
  const notBeforeInc = (o, k, co, what) => ms(o[k]) < ms(co.incDate) ? [k, what + ' cannot be before the company was incorporated (' + co.incDate + ')'] : null;
  const DESIG = ['Director', 'Additional Director', 'Managing Director', 'Whole-time Director', 'Independent Director', 'Nominee Director'];
  const RESOLUTIONS = ['Alteration of the Articles of Association (section 14)', 'Change of the name of the company (section 13)', 'Alteration of the objects in the Memorandum (section 13)', 'Shifting of the registered office outside the local limits (section 12(5))', 'Borrowing above the paid-up capital and free reserves (section 180(1)(c))', 'Sale of an undertaking (section 180(1)(a))', 'Loans and investments above the limits (section 186)', 'Buy-back of shares (section 68)', 'Reduction of share capital (section 66)', 'Issue of shares on a preferential basis (section 62(1)(c))', 'Appointment of a managing director (section 196)', 'Voluntary winding up', 'Other'];

  /* The forms: fields is what the form asks; when(o) is the day the time to file runs from and days the time allowed;
     check refuses ([field, why]); effect changes the company once the form is approved; lines is what the filed form shows. */
  const FORMS = {
    INC32: { name: 'SPICe+ (INC-32)', long: 'Incorporation of a company', noCo: true, noFee: true,
      about: 'Part A reserves the name; Part B is the company itself. Filed with it: the e-Memorandum (INC-33), the e-Articles (INC-34), the declaration of the subscribers and first directors (INC-9, made by the system) and AGILE-PRO-S for the GSTIN, EPFO, ESIC, profession tax and the bank account. Approved, the PAN of the company is registered for income tax and its TAN for TDS / TCS in the practice, and with the GSTIN ticked its application for GST registration is begun. No fee for an authorised capital up to ₹15 lakh; the stamp duty of the State is apart and is not worked out here.',
      fields: [{ ty: 'head', t: 'Part A - Name reservation' }, { k: 'type', t: 'Type of company', ty: 'sel', o: TYPES.map(t => [t[0], t[1]]), def: 'PVT', req: true }, { k: 'name', t: 'Proposed name (with its ending)', req: true, up: true, span: true, hint: 'Ends in PRIVATE LIMITED, LIMITED or (OPC) PRIVATE LIMITED, by the type' }, { k: 'nic', t: 'Main division of industrial activity (NIC code, 5 digits)', req: true, ph: 'e.g. 62011' }, { k: 'object', t: 'Main object of the company', req: true, span: true },
        { ty: 'head', t: 'Part B - The company' }, { k: 'state', t: 'State of the registered office', ty: 'sel', o: [], req: true }, { k: 'district', t: 'District', ty: 'sel', o: [], dist: 'state', req: true }, { k: 'pin', t: 'PIN Code', req: true }, { k: 'address', t: 'Address of the registered office', ty: 'area', req: true, span: true }, { k: 'email', t: 'Email of the company', req: true }, { k: 'mobile', t: 'Mobile number of the company', req: true, pat: 'mobile' }, { k: 'authCap', t: 'Authorised share capital (₹)', ty: 'num', req: true }, { k: 'paidCap', t: 'Subscribed share capital (₹)', ty: 'num', req: true }, { k: 'members', t: 'Number of subscribers to the Memorandum', ty: 'num', req: true },
        { ty: 'head', t: 'First directors (those without a DIN are allotted one: up to three through SPICe+)' }, { k: 'd1', t: 'Director 1: name', req: true, up: true }, { k: 'din1', t: 'Director 1: DIN (blank to apply)' }, { k: 'd2', t: 'Director 2: name', up: true }, { k: 'din2', t: 'Director 2: DIN (blank to apply)' }, { k: 'd3', t: 'Director 3: name', up: true }, { k: 'din3', t: 'Director 3: DIN (blank to apply)' },
        { ty: 'head', t: 'Linked forms' }, chk('inc33', 'e-MoA (INC-33): the Memorandum of Association is prepared and signed by the subscribers'), chk('inc34', 'e-AoA (INC-34): the Articles of Association are prepared and signed by the subscribers'), chk('inc9', 'INC-9: the declaration of the subscribers and the first directors'), chk('agile', 'AGILE-PRO-S: EPFO, ESIC and the bank account (mandatory); GSTIN and profession tax where wanted'), chk('gst', 'Apply for a GSTIN through AGILE-PRO-S')],
      check(o) {
        const T = TYPES.find(t => t[0] === o.type), dirs = [1, 2, 3].filter(i => o['d' + i]);
        if (!new RegExp(T[2].replace(/[()]/g, '\\$&') + '$').test(o.name) || (o.type === 'PUB' && /PRIVATE LIMITED$/.test(o.name))) return ['name', 'The name of a ' + T[1] + ' ends in ' + T[2]];
        if (o.name.replace(T[2], '').trim().length < 3) return ['name', 'Give the name itself before ' + T[2]];
        if (data().mca.cos.some(c => c.name === o.name)) return ['name', 'A company of this name is already incorporated here: a name must not be identical to one that exists'];
        if (!/^[0-9]{5}$/.test(o.nic)) return ['nic', 'The NIC code has 5 digits'];
        if (!U.isValidPin(o.pin)) return ['pin', 'The PIN code has 6 digits'];
        if (!U.isValidEmail(o.email)) return ['email', 'Give a valid email address'];
        if (!(num(o.authCap) > 0)) return ['authCap', 'The authorised capital must be more than zero'];
        if (!(num(o.paidCap) > 0)) return ['paidCap', 'The subscribers take at least one share: the subscribed capital must be more than zero'];
        if (num(o.paidCap) > num(o.authCap)) return ['paidCap', 'The subscribed capital cannot be more than the authorised capital'];
        if (num(o.members) < T[5]) return ['members', 'A ' + T[1] + ' has at least ' + T[5] + ' subscriber' + (T[5] === 1 ? '' : 's')];
        if (o.type === 'OPC' && num(o.members) !== 1) return ['members', 'A One Person Company has one member'];
        if (o.type === 'PVT' && num(o.members) > 200) return ['members', 'A private company has at most 200 members'];
        if (dirs.length < T[4]) return ['d' + (dirs.length + 1), 'A ' + T[1] + ' has at least ' + T[4] + ' director' + (T[4] === 1 ? '' : 's')];
        for (const i of [1, 2, 3]) { if (o['din' + i] && !o['d' + i]) return ['d' + i, 'Give the name of the director of this DIN']; if (o['din' + i] && !/^[0-9]{8}$/.test(o['din' + i])) return ['din' + i, 'A DIN has 8 digits']; }
        for (const k of ['inc33', 'inc34', 'inc9', 'agile']) if (!o[k]) return [k, 'SPICe+ is filed together with INC-33, INC-34, INC-9 and AGILE-PRO-S: tick each once it is ready'];
        return null;
      },
      lines: (o) => [['Company', o.name], ['Type', (TYPES.find(t => t[0] === o.type) || [])[1]], ['Registered office', o.address + ', ' + U.stateName(o.state) + ' - ' + o.pin], ['Authorised / subscribed capital', money(o.authCap) + ' / ' + money(o.paidCap)], ['Linked forms', 'INC-33, INC-34, INC-9, AGILE-PRO-S' + (o.gst ? ' (with GSTIN)' : '')]] },

    INC20A: { name: 'INC-20A', long: 'Declaration for commencement of business', days: 180, when: (o, co) => ms(co.incDate),
      about: 'A company with a share capital does not begin its business or borrow until a director declares that every subscriber has paid for the shares taken, and the registered office is verified (section 10A). Within 180 days of incorporation; after that the company and its officers are liable to a penalty and the Registrar may strike the name off.',
      fields: [{ k: 'paidOn', t: 'Date the subscribers paid for their shares', ty: 'date', req: true }, { k: 'received', t: 'Amount received from the subscribers (₹)', ty: 'num', req: true }, chk('bank', 'The bank statement of the company showing the receipt is attached'), chk('office', 'The registered office is verified (given in SPICe+ or in INC-22)')],
      check: (o, co) => (co.commenced ? ['paidOn', 'INC-20A is already filed for this company: business commenced on ' + co.commenced] : null) || notAfterToday(o, 'paidOn', 'The date') || notBeforeInc(o, 'paidOn', co, 'The payment') || (num(o.received) < num(co.paidCap) ? ['received', 'Every subscriber pays the value of the shares taken: the subscribed capital is ' + money(co.paidCap)] : null) || need(o, 'bank', 'The bank statement is the proof of the payment: attach it') || need(o, 'office', 'The registered office must be verified first'),
      effect(o, co, f) { co.commenced = fmtD(new Date(f.at)); }, lines: (o) => [['Subscription received', money(o.received) + ' on ' + o.paidOn]] },

    INC22: { name: 'INC-22', long: 'Notice of situation or change of situation of the registered office', days: 30, when: (o) => ms(o.changedOn),
      about: 'The registered office is where the company receives its notices. A change within the same city, town or village needs a resolution of the Board; outside those limits but within the State, a special resolution (filed in MGT-14). Filed within 30 days of the change (section 12). A change to another State alters the Memorandum and needs the approval of the Regional Director (INC-23) first: it is not done by INC-22 alone.',
      fields: [{ k: 'changedOn', t: 'Date of the change', ty: 'date', req: true }, { k: 'scope', t: 'The new office is', ty: 'sel', o: [['L', 'within the local limits of the same city, town or village'], ['S', 'outside the local limits, within the same State']], def: 'L', req: true }, { k: 'address', t: 'New address of the registered office', ty: 'area', req: true, span: true }, { k: 'pin', t: 'PIN Code', req: true }, { k: 'proof', t: 'Proof of the office', ty: 'sel', o: ['Registered document of title', 'Lease / rent agreement with the rent receipt', 'Authorisation of the owner with proof of ownership'], req: true }, chk('bill', 'A utility bill of the premises, not older than two months, is attached'), chk('noc', 'The no-objection certificate of the owner is attached (premises not owned by the company)')],
      check: (o, co, d) => notAfterToday(o, 'changedOn', 'The change') || notBeforeInc(o, 'changedOn', co, 'The change') || (!U.isValidPin(o.pin) ? ['pin', 'The PIN code has 6 digits'] : null) || (o.address.toUpperCase() === String(co.address).toUpperCase() ? ['address', 'This is the registered office as it stands: give the new address'] : null) || need(o, 'bill', 'The utility bill of the premises is attached to INC-22')
        || (o.scope === 'S' && !d.mca.forms.some(f => f.coId === co.id && f.form === 'MGT14' && /section 12\(5\)/.test(f.data.purpose)) ? ['scope', 'A change outside the local limits needs a special resolution: file MGT-14 for "Shifting of the registered office outside the local limits" first'] : null),
      effect(o, co) { co.address = o.address.toUpperCase(); co.pin = o.pin; }, lines: (o) => [['New registered office', o.address + ' - ' + o.pin], ['With effect from', o.changedOn]] },

    ADT1: { name: 'ADT-1', long: 'Notice to the Registrar of the appointment of an auditor', days: 15, when: (o) => ms(o.apptOn),
      about: 'The first auditor is appointed by the Board within 30 days of incorporation and holds office till the first annual general meeting; there the members appoint an auditor for five years. The company tells the Registrar within 15 days of the meeting in which the auditor is appointed (section 139(1)).',
      fields: [{ k: 'nature', t: 'Nature of the appointment', ty: 'sel', o: ['First auditor, by the Board', 'Appointment at the annual general meeting', 'Casual vacancy'], req: true }, { k: 'cat', t: 'The auditor is', ty: 'sel', o: [['I', 'an individual'], ['F', 'a firm']], def: 'F', req: true }, { k: 'aname', t: 'Name of the auditor or the firm', req: true, up: true, span: true }, { k: 'regno', t: 'Membership No. (individual) or Firm Registration No.', req: true, up: true, hint: 'Membership No.: 6 digits. FRN: 6 digits and a letter, e.g. 012345S' }, { k: 'apan', t: 'PAN of the auditor', req: true, up: true, pat: 'pan', dpan: true }, { k: 'apptOn', t: 'Date of the appointment (the meeting)', ty: 'date', req: true }, { k: 'years', t: 'Number of financial years the appointment is for', ty: 'sel', o: ['1', '2', '3', '4', '5'], def: '5', req: true }, chk('consent', 'The written consent of the auditor and the certificate under section 141 are attached')],
      check: (o, co) => notAfterToday(o, 'apptOn', 'The appointment') || notBeforeInc(o, 'apptOn', co, 'The appointment') || (o.cat === 'I' && !/^[0-9]{6}$/.test(o.regno) ? ['regno', 'The membership number of a chartered accountant has 6 digits'] : null) || (o.cat === 'F' && !/^[0-9]{6}[A-Z]$/.test(o.regno) ? ['regno', 'A Firm Registration Number is 6 digits and a letter, e.g. 012345S'] : null) || (/^First/.test(o.nature) && o.years !== '1' ? ['years', 'The first auditor holds office till the conclusion of the first annual general meeting: one financial year'] : null) || need(o, 'consent', 'The consent and the certificate of the auditor are attached to ADT-1'),
      effect(o, co) { co.auditor = { name: o.aname, regno: o.regno, from: o.apptOn, years: num(o.years) }; }, lines: (o) => [['Auditor', o.aname + ' (' + o.regno + ')'], ['Appointed on', o.apptOn + ', for ' + o.years + ' financial year' + (o.years === '1' ? '' : 's')]] },

    AOC4: { name: 'AOC-4', long: 'Filing of the financial statements', days: 30, perDay: true, when: (o) => ms(o.agm), yearly: true,
      about: 'The financial statements adopted at the annual general meeting, with the Board\'s report and the auditor\'s report, within 30 days of the meeting (section 137). The meeting is held within six months of the end of the financial year (the first one within nine months). A late filing costs ₹100 for every day.',
      fields: [{ k: 'fy', t: 'Financial year', ty: 'sel', o: [], req: true }, { k: 'board', t: 'Date the Board approved the financial statements', ty: 'date', req: true }, { k: 'audit', t: 'Date of the auditor\'s report', ty: 'date', req: true }, { k: 'agm', t: 'Date of the annual general meeting', ty: 'date', req: true },
        { ty: 'head', t: 'Balance sheet at the end of the year (₹)' }, { k: 'capital', t: 'Share capital', ty: 'num', req: true }, { k: 'reserves', t: 'Reserves and surplus (a loss as it is entered below)', ty: 'num' }, { k: 'loss', t: 'Debit balance of profit and loss (accumulated loss)', ty: 'num' }, { k: 'liab', t: 'Liabilities (borrowings, payables, provisions)', ty: 'num' }, { k: 'assets', t: 'Total assets', ty: 'num', req: true },
        { ty: 'head', t: 'Statement of profit and loss of the year (₹)' }, { k: 'revenue', t: 'Revenue from operations and other income', ty: 'num' }, { k: 'pbt', t: 'Profit before tax (a loss: enter in the next field)', ty: 'num' }, { k: 'lossYr', t: 'Loss before tax', ty: 'num' }, { k: 'tax', t: 'Tax expense', ty: 'num' },
        chk('docs', 'The financial statements, the Board\'s report and the auditor\'s report are attached')],
      check(o, co, d) {
        const fy = +o.fy, eq = r2(num(o.capital) + num(o.reserves) - num(o.loss) + num(o.liab));
        if (d.mca.forms.some(f => f.coId === co.id && f.form === 'AOC4' && +f.data.fy === fy)) return ['fy', 'AOC-4 of ' + fyText(fy) + ' is already filed for this company'];
        if (!co.auditor) return ['fy', 'The financial statements are audited: appoint the auditor first (ADT-1)'];
        for (const [k, w] of [['board', 'The Board\'s approval'], ['audit', 'The auditor\'s report'], ['agm', 'The meeting']]) { if (ms(o[k]) <= fyEnd(fy)) return [k, w + ' comes after the financial year ends (31/03/' + (fy + 1) + ')']; const e = notAfterToday(o, k, w); if (e) return e; }
        if (ms(o.audit) < ms(o.board)) return ['audit', 'The auditor reports on the statements the Board has approved: the report cannot be dated before the approval'];
        if (ms(o.agm) < ms(o.audit)) return ['agm', 'The statements are laid before the meeting with the auditor\'s report: the meeting cannot be before the report'];
        if (ms(o.agm) > agmBy(co, fy)) return ['agm', 'The annual general meeting of ' + fyText(fy) + ' is to be held by ' + fmtD(new Date(agmBy(co, fy))) + ' (section 96). A later date needs an extension from the Registrar, which is not practised here'];
        if (num(o.capital) !== num(co.paidCap)) return ['capital', 'The paid-up share capital of this company is ' + money(co.paidCap)];
        if (Math.abs(eq - num(o.assets)) > 0.5) return ['assets', 'The balance sheet does not balance: share capital, reserves less the loss, and liabilities come to ' + money(eq) + ', the assets to ' + money(o.assets)];
        if (num(o.pbt) && num(o.lossYr)) return ['lossYr', 'Enter either the profit or the loss of the year, not both'];
        return need(o, 'docs', 'The financial statements and the two reports are attached to AOC-4');
      },
      lines: (o) => [['Financial year', fyText(+o.fy)], ['Annual general meeting', o.agm], ['Total of the balance sheet', money(o.assets)], ['Revenue', money(o.revenue)], [num(o.lossYr) ? 'Loss after tax' : 'Profit after tax', money(r2(num(o.pbt) - num(o.lossYr) - num(o.tax)))]] },

    MGT7: { name: 'MGT-7 / MGT-7A', long: 'Annual return', days: 60, perDay: true, when: (o) => ms(o.agm), yearly: true,
      about: 'The annual return of the company as on the close of the financial year: its shares, members, directors and meetings, within 60 days of the annual general meeting (section 92). A One Person Company and a small company (paid-up capital up to ₹4 crore and turnover up to ₹40 crore, not a public company) file the shorter MGT-7A; the others MGT-7. A late filing costs ₹100 for every day.',
      fields: [{ k: 'fy', t: 'Financial year', ty: 'sel', o: [], req: true }, { k: 'agm', t: 'Date of the annual general meeting', ty: 'date', req: true }, { k: 'turnover', t: 'Turnover of the year (₹)', ty: 'num', req: true }, { k: 'members', t: 'Number of members at the end of the year', ty: 'num', req: true }, { k: 'meetings', t: 'Number of Board meetings held in the year', ty: 'num', req: true }, chk('mgt8', 'Certified by a company secretary in practice in Form MGT-8 (paid-up capital of ₹10 crore or more, or turnover of ₹50 crore or more)')],
      which: (o, co) => co.type === 'OPC' || (co.type === 'PVT' && num(co.paidCap) <= 40000000 && num(o.turnover) <= 400000000) ? 'MGT-7A' : 'MGT-7',
      check(o, co, d) {
        const fy = +o.fy, T = typeOf(co), small = FORMS.MGT7.which(o, co) === 'MGT-7A', least = small ? 2 : 4, aoc = d.mca.forms.find(f => f.coId === co.id && f.form === 'AOC4' && +f.data.fy === fy);
        if (d.mca.forms.some(f => f.coId === co.id && f.form === 'MGT7' && +f.data.fy === fy)) return ['fy', 'The annual return of ' + fyText(fy) + ' is already filed for this company'];
        if (ms(o.agm) <= fyEnd(fy)) return ['agm', 'The meeting comes after the financial year ends (31/03/' + (fy + 1) + ')'];
        const e = notAfterToday(o, 'agm', 'The meeting'); if (e) return e;
        if (ms(o.agm) > agmBy(co, fy)) return ['agm', 'The annual general meeting of ' + fyText(fy) + ' is to be held by ' + fmtD(new Date(agmBy(co, fy))) + ' (section 96)'];
        if (aoc && aoc.data.agm !== o.agm) return ['agm', 'AOC-4 of this year gives the meeting on ' + aoc.data.agm + ': the annual return carries the same date'];
        if (num(o.members) < T[5]) return ['members', 'A ' + T[1] + ' has at least ' + T[5] + ' member' + (T[5] === 1 ? '' : 's')];
        if (co.type === 'OPC' && num(o.members) !== 1) return ['members', 'A One Person Company has one member'];
        if (co.type === 'PVT' && num(o.members) > 200) return ['members', 'A private company has at most 200 members'];
        if (num(o.meetings) < least) return ['meetings', (small ? 'A One Person Company and a small company hold at least one Board meeting in each half of the year: 2' : 'A company holds at least 4 Board meetings in a year, not more than 120 days apart') + ' (section 173)'];
        if ((num(co.paidCap) >= 100000000 || num(o.turnover) >= 500000000) && !o.mgt8) return ['mgt8', 'With this capital or turnover the annual return is certified in Form MGT-8'];
        return null;
      },
      lines: (o, co) => [['Form', FORMS.MGT7.which(o, co)], ['Financial year', fyText(+o.fy)], ['Annual general meeting', o.agm], ['Members', String(o.members)], ['Board meetings', String(o.meetings)]] },

    MGT14: { name: 'MGT-14', long: 'Filing of resolutions and agreements with the Registrar', days: 30, when: (o) => ms(o.passedOn),
      about: 'Every special resolution, and the other resolutions and agreements of section 117(3), within 30 days of passing, with the explanatory statement of section 102. A private company does not file the Board resolutions of section 179(3). A general meeting is called by a notice of 21 clear days, unless members holding 95% of the votes agree to a shorter one.',
      fields: [{ k: 'kind', t: 'What is filed', ty: 'sel', o: ['Special resolution', 'Ordinary resolution that is to be filed', 'Board resolution under section 179(3)', 'Agreement'], req: true }, { k: 'purpose', t: 'Purpose', ty: 'sel', o: RESOLUTIONS, req: true, span: true }, { k: 'meeting', t: 'Passed at', ty: 'sel', o: ['Annual general meeting', 'Extraordinary general meeting', 'Postal ballot', 'Meeting of the Board'], req: true }, { k: 'noticeOn', t: 'Date of the notice of the meeting', ty: 'date', req: true }, { k: 'passedOn', t: 'Date of passing', ty: 'date', req: true }, chk('shorter', 'Consent to a shorter notice was given by the members (95% of the voting power)'), chk('copy', 'A certified copy of the resolution with the explanatory statement is attached')],
      check: (o, co) => notAfterToday(o, 'passedOn', 'The passing') || notBeforeInc(o, 'noticeOn', co, 'The notice') || (ms(o.noticeOn) > ms(o.passedOn) ? ['noticeOn', 'The notice comes before the meeting'] : null)
        || (/Board resolution/.test(o.kind) && co.type !== 'PUB' ? ['kind', 'A private company is exempt from filing the Board resolutions of section 179(3)'] : null) || (o.kind !== 'Agreement' && /Board resolution/.test(o.kind) !== /Board/.test(o.meeting) ? ['meeting', /Board resolution/.test(o.kind) ? 'A Board resolution is passed at a meeting of the Board' : 'A resolution of the members is passed at a general meeting or by postal ballot'] : null)
        || (/general meeting/.test(o.meeting) && daysFrom(ms(o.noticeOn), ms(o.passedOn)) < 22 && !o.shorter ? ['noticeOn', 'A general meeting needs a notice of 21 clear days (the day of the notice and the day of the meeting are not counted): give an earlier notice, or tick the consent to a shorter notice'] : null) || need(o, 'copy', 'The certified copy and the explanatory statement are attached to MGT-14'),
      lines: (o) => [['Filed', o.kind], ['Purpose', o.purpose], ['Passed on', o.passedOn + ', at: ' + o.meeting]] },

    DIR12: { name: 'DIR-12', long: 'Particulars of appointment of directors and key managerial personnel, and the changes among them', days: 30, when: (o) => ms(o.on),
      about: 'Within 30 days of the appointment of a director or of a change (section 170(2)). A person holds a DIN before being appointed and gives a consent in Form DIR-2. A company keeps its least number of directors (one in a One Person Company, two in a private company, three in a public one) and at most fifteen.',
      fields: [{ k: 'event', t: 'Event', ty: 'sel', o: [['A', 'Appointment'], ['R', 'Resignation / cessation'], ['D', 'Change in designation']], def: 'A', req: true }, { k: 'din', t: 'DIN', req: true, hint: '8 digits. A new director without one: use Fill a dummy DIN' }, { k: 'dname', t: 'Name of the director', req: true, up: true }, { k: 'desig', t: 'Designation', ty: 'sel', o: DESIG, def: 'Director', req: true }, { k: 'on', t: 'Date of the appointment or the change', ty: 'date', req: true }, chk('paper', 'The consent in Form DIR-2 (appointment), or the letter of resignation with proof of its dispatch, is attached')],
      check(o, co) {
        const T = typeOf(co), is = (co.directors || []).find(x => x.din === o.din);
        if (!/^[0-9]{8}$/.test(o.din)) return ['din', 'A DIN has 8 digits'];
        const e = notAfterToday(o, 'on', 'The date') || notBeforeInc(o, 'on', co, 'The date'); if (e) return e;
        if (o.event === 'A' && is) return ['din', is.name + ' (DIN ' + o.din + ') is already a director of this company'];
        if (o.event === 'A' && (co.directors || []).length >= 15) return ['din', 'A company has at most 15 directors without a special resolution (section 149)'];
        if (o.event !== 'A' && !is) return ['din', 'No director of this company has the DIN ' + o.din];
        if (o.event === 'R' && (co.directors || []).length <= T[4]) return ['event', 'A ' + T[1] + ' has at least ' + T[4] + ' director' + (T[4] === 1 ? '' : 's') + ': appoint another before this one leaves'];
        if (o.event === 'D' && is.desig === o.desig) return ['desig', is.name + ' is ' + o.desig + ' already'];
        return need(o, 'paper', 'The consent or the resignation letter is attached to DIR-12');
      },
      effect(o, co) { co.directors = co.directors || []; if (o.event === 'A') co.directors.push({ din: o.din, name: o.dname, desig: o.desig, from: o.on }); else if (o.event === 'R') co.directors = co.directors.filter(x => x.din !== o.din); else co.directors.find(x => x.din === o.din).desig = o.desig; },
      lines: (o) => [['Event', o.event === 'A' ? 'Appointment' : o.event === 'R' ? 'Resignation / cessation' : 'Change in designation'], ['Director', o.dname + ' (DIN ' + o.din + ')'], ['Designation', o.desig], ['With effect from', o.on]] },

    /* ---- more forms of a company (2 Jan 2027) */
    DIR3KYC: { name: 'DIR-3 KYC', long: 'KYC of a director', noFee: true,
      about: 'Every person who holds a DIN keeps the mobile number, the email and the address on the record of the Ministry up to date: the KYC is done once in three years, by 30 June of the year in which it falls due. The mobile number and the email are each verified by an OTP. No fee when it is done in time; a DIN whose KYC is overdue is deactivated until it is done with a fee of ₹5,000.',
      fields: [{ k: 'din', t: 'DIN of the director', req: true, hint: '8 digits: a director of this company' }, { k: 'mobile', t: 'Mobile number of the director', req: true, pat: 'mobile' }, { k: 'email', t: 'Email of the director', req: true }, { k: 'proof', t: 'Proof of the present address', ty: 'sel', o: ['Aadhaar', 'Passport', 'Voter identity card', 'Driving licence', 'Utility bill, not older than two months'], req: true }, chk('otpm', 'The OTP sent to the mobile number is verified'), chk('otpe', 'The OTP sent to the email is verified'), chk('cert', 'Certified by a chartered accountant, company secretary or cost accountant in practice')],
      check(o, co, d) {
        const is = (co.directors || []).find(x => x.din === o.din), last = d.mca.forms.filter(f => f.form === 'DIR3KYC' && f.data.din === o.din).sort((a, b) => b.at - a.at)[0];
        if (!/^[0-9]{8}$/.test(o.din)) return ['din', 'A DIN has 8 digits'];
        if (!is) return ['din', 'No director of this company has the DIN ' + o.din + ': its directors are ' + (co.directors || []).map(x => x.name + ' (' + x.din + ')').join(', ')];
        if (!U.isValidEmail(o.email)) return ['email', 'Give a valid email address'];
        if (last && today() - last.at < 3 * 365 * DAY) return ['din', 'The KYC of ' + is.name + ' was done on ' + fmtD(new Date(last.at)) + ': it is done once in three years'];
        return need(o, 'otpm', 'The mobile number is verified by its OTP') || need(o, 'otpe', 'The email is verified by its OTP') || need(o, 'cert', 'DIR-3 KYC is certified by a professional in practice');
      },
      effect(o, co, f) { const x = co.directors.find(y => y.din === o.din); x.kyc = fmtD(new Date(f.at)); },
      lines: (o, co) => [['Director', ((co.directors || []).find(x => x.din === o.din) || {}).name + ' (DIN ' + o.din + ')'], ['Mobile / email on record', o.mobile + ' / ' + o.email], ['Next KYC', 'Once in three years']] },

    DPT3: { name: 'DPT-3', long: 'Return of deposits, and of the loans and other money that are not deposits', days: 91, when: (o) => fyEnd(+o.fy), yearly: true,
      about: 'Every company other than a government company tells the Registrar, as on 31 March, what it holds as deposits and what it has received that is not a deposit (loans from banks, from other companies, from its directors): by 30 June every year, with the certificate of the auditor (rule 16 of the Companies (Acceptance of Deposits) Rules, 2014). A private company takes deposits from its members only.',
      fields: [{ k: 'fy', t: 'Financial year', ty: 'sel', o: [], req: true }, { k: 'kind', t: 'What is returned', ty: 'sel', o: ['Return of deposits', 'Particulars of transactions not considered as deposits', 'Both'], req: true }, { ty: 'head', t: 'Outstanding on 31 March (₹)' }, { k: 'deposits', t: 'Deposits', ty: 'num' }, { k: 'loansDir', t: 'Loans from the directors', ty: 'num' }, { k: 'loansBank', t: 'Loans from banks and financial institutions', ty: 'num' }, { k: 'loansCo', t: 'Loans from other companies', ty: 'num' }, chk('cert', 'The certificate of the auditor is attached')],
      check(o, co, d) {
        const fy = +o.fy, loans = num(o.loansDir) + num(o.loansBank) + num(o.loansCo);
        if (d.mca.forms.some(f => f.coId === co.id && f.form === 'DPT3' && +f.data.fy === fy)) return ['fy', 'DPT-3 of ' + fyText(fy) + ' is already filed for this company'];
        if (!co.auditor) return ['fy', 'DPT-3 carries the certificate of the auditor: appoint the auditor first (ADT-1)'];
        for (const k of ['deposits', 'loansDir', 'loansBank', 'loansCo']) if (num(o[k]) < 0) return [k, 'An amount cannot be negative'];
        if (o.kind !== 'Particulars of transactions not considered as deposits' && !(num(o.deposits) > 0)) return ['deposits', 'A return of deposits gives the deposits outstanding: with none, return the particulars of what is not a deposit'];
        if (o.kind === 'Particulars of transactions not considered as deposits' && num(o.deposits) > 0) return ['kind', 'There are deposits outstanding: choose Both'];
        if (o.kind !== 'Return of deposits' && !(loans > 0)) return ['loansBank', 'Give the loans outstanding: with none, there is nothing of this kind to return'];
        return need(o, 'cert', 'The auditor\'s certificate is attached to DPT-3');
      },
      lines: (o) => [['Financial year', fyText(+o.fy)], ['Returned', o.kind], ['Deposits outstanding', money(o.deposits)], ['Loans and other money that are not deposits', money(num(o.loansDir) + num(o.loansBank) + num(o.loansCo))]] },

    MSME1: { name: 'MSME-1', long: 'Half-yearly return of the dues to micro and small enterprises', noFee: true, days: 30, when: (o) => halfEnd(o.half),
      about: 'A company that has bought goods or services from a micro or small enterprise and has not paid within 45 days of accepting them tells the Registrar what is outstanding and why: for April to September by 31 October, for October to March by 30 April (the Specified Companies (Furnishing of information about payment to micro and small enterprise suppliers) Order, 2019). No fee.',
      fields: [{ k: 'half', t: 'Half-year', ty: 'sel', o: [], req: true }, { k: 'suppliers', t: 'Number of micro and small suppliers with dues beyond 45 days', ty: 'num', req: true }, { k: 'amount', t: 'Amount outstanding beyond 45 days (₹)', ty: 'num', req: true }, { k: 'reason', t: 'Reason for the delay', req: true, span: true }, chk('udyam', 'The suppliers are registered as micro or small enterprises (Udyam)')],
      check: (o, co, d) => (d.mca.forms.some(f => f.coId === co.id && f.form === 'MSME1' && f.data.half === o.half) ? ['half', 'MSME-1 of ' + halfText(o.half) + ' is already filed for this company'] : null) || (!(num(o.suppliers) >= 1) ? ['suppliers', 'MSME-1 is filed when something is due to a micro or small supplier for more than 45 days: give how many'] : null) || (!(num(o.amount) > 0) ? ['amount', 'Give the amount that is outstanding beyond 45 days'] : null) || need(o, 'udyam', 'The return is of dues to micro and small enterprises: medium enterprises and others are not in it'),
      lines: (o) => [['Half-year', halfText(o.half)], ['Suppliers', String(o.suppliers)], ['Outstanding beyond 45 days', money(o.amount)], ['Reason', o.reason]] },

    PAS3: { name: 'PAS-3', long: 'Return of allotment of shares', days: (o) => /^Preferential/.test(o.kind) ? 15 : 30, when: (o) => ms(o.allotOn),
      about: 'A company that allots shares tells the Registrar who got how many: within 30 days of the allotment (section 39(4)), and within 15 days for a private placement (section 42(8)). The paid-up capital after the allotment stays within the authorised capital: increase that first (SH-7). A preferential allotment needs a special resolution (MGT-14).',
      fields: [{ k: 'kind', t: 'Allotment', ty: 'sel', o: ['Rights issue (section 62(1)(a))', 'Preferential allotment / private placement (sections 42 and 62(1)(c))', 'Bonus issue (section 63)', 'Employees\' stock options (section 62(1)(b))'], req: true, span: true }, { k: 'allotOn', t: 'Date of the allotment', ty: 'date', req: true }, { k: 'shares', t: 'Number of shares allotted', ty: 'num', req: true }, { k: 'nominal', t: 'Nominal value of a share (₹)', ty: 'num', req: true, def: 10 }, { k: 'premium', t: 'Premium on a share (₹)', ty: 'num' }, { k: 'allottees', t: 'Number of allottees', ty: 'num', req: true }, chk('list', 'The list of allottees is attached'), chk('board', 'The resolution of the Board making the allotment is attached')],
      check(o, co, d) {
        const add = r2(num(o.shares) * num(o.nominal));
        const e = notAfterToday(o, 'allotOn', 'The allotment') || notBeforeInc(o, 'allotOn', co, 'The allotment'); if (e) return e;
        if (!(num(o.shares) >= 1) || num(o.shares) % 1) return ['shares', 'Give the number of shares allotted'];
        if (!(num(o.nominal) > 0)) return ['nominal', 'Give the nominal value of a share'];
        if (num(o.premium) < 0) return ['premium', 'A premium cannot be negative'];
        if (/^Bonus/.test(o.kind) && num(o.premium) > 0) return ['premium', 'Bonus shares are issued out of reserves, fully paid: nothing is received on them'];
        if (!(num(o.allottees) >= 1)) return ['allottees', 'Give the number of allottees'];
        if (num(co.paidCap) + add > num(co.authCap)) return ['shares', 'The paid-up capital would be ' + money(num(co.paidCap) + add) + ', above the authorised capital of ' + money(co.authCap) + ': increase the authorised capital first (SH-7)'];
        if (/^Preferential/.test(o.kind) && !d.mca.forms.some(f => f.coId === co.id && f.form === 'MGT14' && /section 62\(1\)\(c\)/.test(f.data.purpose))) return ['kind', 'A preferential allotment needs a special resolution: file MGT-14 for "Issue of shares on a preferential basis" first'];
        if (co.type === 'OPC') return ['kind', 'A One Person Company has one member: it does not allot shares to others'];
        if (co.type === 'PVT' && !/^Rights|^Bonus/.test(o.kind) && num(co.members) + num(o.allottees) > 200) return ['allottees', 'A private company has at most 200 members'];
        return need(o, 'list', 'The list of allottees is attached to PAS-3') || need(o, 'board', 'The resolution of the Board is attached to PAS-3');
      },
      effect(o, co) { co.paidCap = r2(num(co.paidCap) + num(o.shares) * num(o.nominal)); if (!/^Rights|^Bonus/.test(o.kind)) co.members = num(co.members) + num(o.allottees); },
      lines: (o) => [['Allotment', o.kind], ['Allotted on', o.allotOn], ['Shares', o.shares + ' of ' + money(o.nominal) + (num(o.premium) ? ' at a premium of ' + money(o.premium) : '')], ['Paid-up capital added', money(r2(num(o.shares) * num(o.nominal)))], ['Allottees', String(o.allottees)]] },

    SH7: { name: 'SH-7', long: 'Notice to the Registrar of an alteration of the share capital', days: 30, when: (o) => ms(o.resOn),
      about: 'A company whose articles allow it increases its authorised share capital by an ordinary resolution in general meeting, and gives notice to the Registrar within 30 days with the altered Memorandum (sections 61 and 64). On the real portal the fee is charged on the increase.',
      fields: [{ k: 'resOn', t: 'Date of the resolution', ty: 'date', req: true }, { k: 'meeting', t: 'Passed at', ty: 'sel', o: ['Annual general meeting', 'Extraordinary general meeting'], req: true }, { k: 'newCap', t: 'Authorised share capital after the increase (₹)', ty: 'num', req: true }, chk('moa', 'The altered Memorandum of Association is attached'), chk('copy', 'A certified copy of the resolution is attached')],
      check: (o, co) => notAfterToday(o, 'resOn', 'The resolution') || notBeforeInc(o, 'resOn', co, 'The resolution') || (!(num(o.newCap) > num(co.authCap)) ? ['newCap', 'The authorised capital is ' + money(co.authCap) + ' now: give a higher figure'] : null) || need(o, 'moa', 'The altered Memorandum is attached to SH-7') || need(o, 'copy', 'The resolution is attached to SH-7'),
      effect(o, co, f) { f.data.was = num(co.authCap); co.authCap = num(o.newCap); },
      lines: (o) => [['Resolution', o.resOn + ', at: ' + o.meeting], ['Authorised capital', (o.was ? money(o.was) + ' to ' : '') + money(o.newCap)]] },

    CHG1: { name: 'CHG-1', long: 'Application for registration of creation or modification of a charge', days: 30, when: (o) => ms(o.instrOn),
      about: 'A company that gives its property as security for a loan registers the charge with the Registrar within 30 days of creating it (section 77); with additional fees it is taken up to 120 days in all, and not after that. A charge that is not registered is not good against the liquidator or another creditor. The Registrar gives a certificate with a Charge ID.',
      fields: [{ k: 'kind', t: 'Application for', ty: 'sel', o: [['C', 'Creation of a charge'], ['M', 'Modification of a charge']], def: 'C', req: true }, { k: 'chargeId', t: 'Charge ID (modification)', hint: 'The ID the Registrar gave when the charge was registered' }, { k: 'holder', t: 'Charge holder (the lender)', req: true, up: true, span: true }, { k: 'instrOn', t: 'Date of the instrument creating or modifying the charge', ty: 'date', req: true }, { k: 'amount', t: 'Amount secured by the charge (₹)', ty: 'num', req: true }, { k: 'property', t: 'Property charged', ty: 'sel', o: ['Immovable property', 'Movable property (plant, machinery, vehicles)', 'Book debts', 'Stock in trade', 'Floating charge on the undertaking', 'Other'], req: true }, chk('instr', 'The instrument creating or modifying the charge is attached')],
      check(o, co) {
        const e = notAfterToday(o, 'instrOn', 'The instrument') || notBeforeInc(o, 'instrOn', co, 'The instrument'); if (e) return e;
        if (!(num(o.amount) > 0)) return ['amount', 'Give the amount secured'];
        if (daysFrom(ms(o.instrOn), today()) > 120) return ['instrOn', 'A charge is registered within 30 days of its creation, and with additional fees within 120 days in all (section 77): after that the Registrar does not register it'];
        const open = (co.charges || []).filter(c => !c.satisfied);
        if (o.kind === 'M' && !open.some(c => c.id === o.chargeId)) return ['chargeId', open.length ? 'Give the Charge ID of a charge of this company that is not satisfied: ' + open.map(c => c.id + ' (' + c.holder + ')').join(', ') : 'This company has no registered charge to modify: create one first'];
        if (o.kind === 'C' && o.chargeId) return ['chargeId', 'A new charge has no ID yet: the Registrar gives it'];
        return need(o, 'instr', 'The instrument is attached to CHG-1');
      },
      effect(o, co, f) { co.charges = co.charges || []; if (o.kind === 'C') { const id = '1' + digits(8); co.charges.push({ id, holder: o.holder, amount: num(o.amount), on: o.instrOn, property: o.property }); f.data.chargeId = id; } else { const c = co.charges.find(x => x.id === o.chargeId); c.amount = num(o.amount); c.holder = o.holder; c.property = o.property; } },
      lines: (o) => [['Application', o.kind === 'C' ? 'Creation of a charge' : 'Modification of a charge'], ['Charge ID', o.chargeId || '-'], ['Charge holder', o.holder], ['Amount secured', money(o.amount)], ['Property charged', o.property], ['Instrument dated', o.instrOn]] },

    CHG4: { name: 'CHG-4', long: 'Particulars of the satisfaction of a charge', days: 30, when: (o) => ms(o.satOn),
      gate: (co) => (co.charges || []).some(c => !c.satisfied) ? '' : 'This company has no registered charge that is outstanding: CHG-4 is filed when a charge registered with CHG-1 is paid off.',
      about: 'When the loan is repaid in full the company tells the Registrar within 30 days, with the letter of the charge holder that nothing is due (section 82). The Registrar enters a memorandum of satisfaction, and the charge is off the register.',
      fields: [{ k: 'charge', t: 'Charge', ty: 'sel', o: [], req: true, span: true }, { k: 'satOn', t: 'Date of satisfaction (the loan repaid in full)', ty: 'date', req: true }, chk('letter', 'The letter of the charge holder that the loan is repaid is attached')],
      check(o, co) { const c = (co.charges || []).find(x => x.id === o.charge); return (!c || c.satisfied ? ['charge', 'Choose a charge that is outstanding'] : null) || notAfterToday(o, 'satOn', 'The satisfaction') || (ms(o.satOn) < ms(c.on) ? ['satOn', 'The charge was created on ' + c.on + ': it is satisfied after that'] : null) || need(o, 'letter', 'The letter of the charge holder is attached to CHG-4'); },
      effect(o, co, f) { const c = co.charges.find(x => x.id === o.charge); c.satisfied = o.satOn; f.data.holder = c.holder; f.data.amount = c.amount; },
      lines: (o) => [['Charge ID', o.charge], ['Charge holder', o.holder || '-'], ['Amount that was secured', money(o.amount)], ['Satisfied on', o.satOn]] },

    BEN2: { name: 'BEN-2', long: 'Return of the significant beneficial owners', days: 30, when: (o) => ms(o.decOn),
      about: 'An individual who holds, alone or with others and whether directly or through other entities, 10% or more of the shares, the voting rights or the right to dividend of a company, or has significant influence or control over it, declares it to the company in Form BEN-1; the company files the return within 30 days of receiving the declaration (section 90).',
      fields: [{ k: 'sbo', t: 'Name of the significant beneficial owner', req: true, up: true, span: true }, { k: 'span', t: 'PAN of the owner', req: true, up: true, pat: 'pan', dpan: true }, { k: 'nature', t: 'Nature of the interest', ty: 'sel', o: ['Shares', 'Voting rights', 'Right to dividend', 'Significant influence or control'], req: true }, { k: 'pct', t: 'Holding or right (%)', ty: 'num', req: true }, { k: 'through', t: 'Held through (the member on the register, where it is not the owner)', up: true, span: true }, { k: 'decOn', t: 'Date the declaration in Form BEN-1 was received', ty: 'date', req: true }, chk('ben1', 'The declaration in Form BEN-1 is attached')],
      check: (o, co) => (!(num(o.pct) >= 10 && num(o.pct) <= 100) ? ['pct', 'A significant beneficial owner holds at least 10%: give a figure from 10 to 100'] : null) || notAfterToday(o, 'decOn', 'The declaration') || notBeforeInc(o, 'decOn', co, 'The declaration') || need(o, 'ben1', 'The declaration in BEN-1 is attached to BEN-2'),
      lines: (o) => [['Significant beneficial owner', o.sbo + ' (PAN ' + o.span + ')'], ['Interest', o.nature + ': ' + o.pct + '%'], ['Held through', o.through || 'Directly'], ['Declaration received on', o.decOn]] },

    STK2: { name: 'STK-2', long: 'Application by a company for removal of its name from the register', fix: 10000,
      about: 'A company that has not begun business within a year of incorporation, or has done no business for the two financial years before and has not asked to be a dormant company, may apply to be struck off, once it has paid off all its liabilities, by a special resolution or the consent of 75% of the members (section 248(2)). With it: the indemnity bond of the directors (STK-3), their affidavit (STK-4) and a statement of accounts not more than 30 days old, certified by a chartered accountant (STK-8). The fee is ₹10,000. The overdue annual filings are made first.',
      fields: [{ k: 'ground', t: 'Ground', ty: 'sel', o: [['N', 'Has not commenced business within one year of incorporation'], ['D', 'Has carried on no business in the two preceding financial years, and has not applied to be dormant']], req: true, span: true }, { k: 'resOn', t: 'Date of the special resolution, or of the consent of 75% of the members', ty: 'date', req: true }, { k: 'stmtOn', t: 'Date of the statement of accounts', ty: 'date', req: true }, chk('nil', 'The statement shows no assets and no liabilities'), chk('stk3', 'STK-3: the indemnity bond of every director is attached'), chk('stk4', 'STK-4: the affidavit of every director is attached'), chk('stk8', 'STK-8: the statement of accounts is certified by a chartered accountant')],
      check(o, co) {
        const e = notAfterToday(o, 'resOn', 'The resolution') || notBeforeInc(o, 'resOn', co, 'The resolution') || notAfterToday(o, 'stmtOn', 'The statement'); if (e) return e;
        if (o.ground === 'N' && co.commenced) return ['ground', 'This company declared the commencement of its business on ' + co.commenced + ' (INC-20A): this ground is for one that never began'];
        if (o.ground === 'N' && daysFrom(ms(co.incDate), today()) < 365) return ['ground', 'The company was incorporated on ' + co.incDate + ': this ground needs a year without beginning business'];
        if (o.ground === 'D' && yearsOf(co).length < 2) return ['ground', 'Two financial years of this company are not over yet: this ground needs two years without business'];
        if (daysFrom(ms(o.stmtOn), today()) > 30) return ['stmtOn', 'The statement of accounts is not more than 30 days old on the day of the application'];
        if ((co.charges || []).some(c => !c.satisfied)) return ['nil', 'A charge of this company is outstanding: a company is struck off after its liabilities are paid (file CHG-4)'];
        return need(o, 'nil', 'A company is struck off only when it has no assets and no liabilities') || need(o, 'stk3', 'The indemnity bond (STK-3) is attached to STK-2') || need(o, 'stk4', 'The affidavit (STK-4) is attached to STK-2') || need(o, 'stk8', 'The certified statement of accounts (STK-8) is attached to STK-2');
      },
      effect(o, co, f) { co.struck = fmtD(new Date(f.at)); },
      lines: (o) => [['Ground', o.ground === 'N' ? 'Business not commenced within one year' : 'No business in the two preceding financial years'], ['Resolution or consent', o.resOn], ['Statement of accounts', o.stmtOn + ': no assets, no liabilities'], ['Attached', 'STK-3, STK-4, STK-8']] },

    /* ---- MCA - LLP: the forms of a limited liability partnership (the LLP Act, 2008 and the LLP Rules, 2009) */
    FILLIP: { name: 'FiLLiP', long: 'Form for incorporation of a limited liability partnership', noCo: true, llp: true,
      feeNew: (o) => { const c = num(o.contribution); return c <= 100000 ? 500 : c <= 500000 ? 2000 : c <= 1000000 ? 4000 : 5000; },
      about: 'The name is reserved and the LLP incorporated in the one form. An LLP has at least two partners, and at least two designated partners who are individuals, one of them resident in India; a designated partner holds a DIN (a DPIN), and those without one are allotted it through the form. With it: the subscribers\' sheet with the consent of the partners (Form 9) and the proof of the registered office. Approved, it gives an LLPIN, a PAN and a TAN. The fee is by the contribution: ₹500 up to ₹1 lakh, ₹2,000 up to ₹5 lakh, ₹4,000 up to ₹10 lakh, ₹5,000 above.',
      fields: [{ ty: 'head', t: 'Name and business' }, { k: 'name', t: 'Proposed name (with its ending)', req: true, up: true, span: true, hint: 'Ends in LLP or LIMITED LIABILITY PARTNERSHIP' }, { k: 'nic', t: 'Main division of industrial activity (NIC code, 5 digits)', req: true, ph: 'e.g. 69201' }, { k: 'object', t: 'Business of the LLP', req: true, span: true },
        { ty: 'head', t: 'Registered office' }, { k: 'state', t: 'State of the registered office', ty: 'sel', o: [], req: true }, { k: 'district', t: 'District', ty: 'sel', o: [], dist: 'state', req: true }, { k: 'pin', t: 'PIN Code', req: true }, { k: 'address', t: 'Address of the registered office', ty: 'area', req: true, span: true }, { k: 'email', t: 'Email of the LLP', req: true }, { k: 'mobile', t: 'Mobile number of the LLP', req: true, pat: 'mobile' },
        { ty: 'head', t: 'Partners and contribution' }, { k: 'contribution', t: 'Total monetary value of the contribution (₹)', ty: 'num', req: true }, { k: 'partners', t: 'Number of partners', ty: 'num', req: true },
        { ty: 'head', t: 'Designated partners (those without a DIN are allotted one)' }, { k: 'd1', t: 'Designated partner 1: name', req: true, up: true }, { k: 'din1', t: 'Designated partner 1: DIN (blank to apply)' }, { k: 'd2', t: 'Designated partner 2: name', req: true, up: true }, { k: 'din2', t: 'Designated partner 2: DIN (blank to apply)' }, { k: 'd3', t: 'Designated partner 3: name', up: true }, { k: 'din3', t: 'Designated partner 3: DIN (blank to apply)' },
        { ty: 'head', t: 'Attachments' }, chk('resident', 'At least one designated partner is resident in India'), chk('sheet', 'The subscribers\' sheet with the consent of the partners (Form 9) is attached'), chk('office', 'The proof of the registered office and a utility bill not older than two months are attached')],
      check(o) {
        if (!/(LLP|LIMITED LIABILITY PARTNERSHIP)$/.test(o.name)) return ['name', 'The name of a limited liability partnership ends in LLP or LIMITED LIABILITY PARTNERSHIP'];
        if (o.name.replace(/(LLP|LIMITED LIABILITY PARTNERSHIP)$/, '').trim().length < 3) return ['name', 'Give the name itself before LLP'];
        if (data().mca.cos.some(c => c.name === o.name)) return ['name', 'An LLP or a company of this name is already incorporated here: a name must not be identical to one that exists'];
        if (!/^[0-9]{5}$/.test(o.nic)) return ['nic', 'The NIC code has 5 digits'];
        if (!U.isValidPin(o.pin)) return ['pin', 'The PIN code has 6 digits'];
        if (!U.isValidEmail(o.email)) return ['email', 'Give a valid email address'];
        if (!(num(o.contribution) > 0)) return ['contribution', 'The partners bring in a contribution: it must be more than zero'];
        if (num(o.partners) < 2) return ['partners', 'A limited liability partnership has at least two partners'];
        const dps = [1, 2, 3].filter(i => o['d' + i]);
        if (num(o.partners) < dps.length) return ['partners', 'The designated partners are among the partners: ' + dps.length + ' are named'];
        for (const i of [1, 2, 3]) { if (o['din' + i] && !o['d' + i]) return ['d' + i, 'Give the name of the designated partner of this DIN']; if (o['din' + i] && !/^[0-9]{8}$/.test(o['din' + i])) return ['din' + i, 'A DIN has 8 digits']; }
        return need(o, 'resident', 'One designated partner at least is resident in India') || need(o, 'sheet', 'The subscribers\' sheet and the consent of the partners are attached to FiLLiP') || need(o, 'office', 'The proof of the registered office is attached to FiLLiP');
      },
      lines: (o) => [['LLP', o.name], ['Registered office', o.address + ', ' + U.stateName(o.state) + ' - ' + o.pin], ['Contribution', money(o.contribution)], ['Partners', String(o.partners)], ['Attached', 'Subscribers\' sheet, consent of the partners (Form 9), proof of the office']] },

    LLP3: { name: 'Form 3 (LLP)', long: 'Information with regard to the LLP agreement and the changes made in it', llp: true, days: 30, when: (o) => ms(o.agreedOn),
      about: 'The partners write down their rights and duties, the contribution of each and the sharing of profit in the LLP agreement. The first agreement is filed within 30 days of incorporation, and every change in it within 30 days of the change (section 23). Until it is filed the First Schedule of the Act governs the partners.',
      fields: [{ k: 'kind', t: 'What is filed', ty: 'sel', o: [['I', 'The initial LLP agreement'], ['C', 'A change in the LLP agreement']], def: 'I', req: true }, { k: 'agreedOn', t: 'Date of the agreement, or of the change', ty: 'date', req: true }, { k: 'contribution', t: 'Total contribution of the partners under the agreement (₹)', ty: 'num', req: true }, { k: 'ratio', t: 'Sharing of profit and loss among the partners', req: true, ph: 'e.g. 50 : 50', span: true }, chk('stamp', 'The agreement, on stamp paper of the value the State asks, is attached')],
      check: (o, co) => (o.kind === 'I' && co.agreement ? ['kind', 'The LLP agreement of ' + co.name + ' was filed (dated ' + co.agreement + '): file a change'] : null) || (o.kind === 'C' && !co.agreement ? ['kind', 'The initial LLP agreement is filed first'] : null) || notAfterToday(o, 'agreedOn', 'The agreement') || notBeforeInc(o, 'agreedOn', co, 'The agreement') || (!(num(o.contribution) > 0) ? ['contribution', 'Give the total contribution of the partners'] : null) || need(o, 'stamp', 'The stamped agreement is attached to Form 3'),
      effect(o, co) { co.agreement = o.agreedOn; co.contribution = num(o.contribution); },
      lines: (o) => [['Filed', o.kind === 'I' ? 'Initial LLP agreement' : 'Change in the LLP agreement'], ['Dated', o.agreedOn], ['Contribution', money(o.contribution)], ['Profit sharing', o.ratio]] },

    LLP4: { name: 'Form 4 (LLP)', long: 'Notice of appointment, cessation and change in the particulars of a partner or designated partner', llp: true, days: 30, when: (o) => ms(o.on),
      about: 'Within 30 days of a partner coming in or going out, or of a change in the name, the address or the designation of one (section 25). An incoming partner gives a consent in Form 9; a designated partner holds a DIN. The LLP keeps at least two designated partners, one of them resident in India, and at least two partners.',
      fields: [{ k: 'event', t: 'Event', ty: 'sel', o: [['A', 'Admission of a partner'], ['R', 'Cessation of a partner'], ['D', 'Change in designation']], def: 'A', req: true }, { k: 'din', t: 'DIN / DPIN', req: true, hint: '8 digits. A new partner without one: use Fill a dummy DIN' }, { k: 'pname', t: 'Name of the partner', req: true, up: true }, { k: 'role', t: 'As', ty: 'sel', o: ['Designated Partner', 'Partner'], def: 'Partner', req: true }, { k: 'on', t: 'Date of the admission, cessation or change', ty: 'date', req: true }, chk('paper', 'The consent in Form 9 (admission), or the notice of resignation or the evidence of cessation, is attached')],
      check(o, co) {
        const L = co.partners || [], is = L.find(x => x.din === o.din), dps = L.filter(x => x.role === 'Designated Partner').length;
        if (!/^[0-9]{8}$/.test(o.din)) return ['din', 'A DIN has 8 digits'];
        const e = notAfterToday(o, 'on', 'The date') || notBeforeInc(o, 'on', co, 'The date'); if (e) return e;
        if (o.event === 'A' && is) return ['din', is.name + ' (DIN ' + o.din + ') is already a partner of this LLP'];
        if (o.event !== 'A' && !is) return ['din', 'No partner of this LLP has the DIN ' + o.din + ': its partners are ' + L.map(x => x.name + ' (' + x.din + ')').join(', ')];
        if (o.event === 'R' && L.length <= 2) return ['event', 'A limited liability partnership has at least two partners: admit another before this one leaves'];
        if (o.event === 'R' && is.role === 'Designated Partner' && dps <= 2) return ['event', 'An LLP has at least two designated partners: appoint another before this one leaves'];
        if (o.event === 'D' && is.role === o.role) return ['role', is.name + ' is ' + o.role + ' already'];
        if (o.event === 'D' && is.role === 'Designated Partner' && dps <= 2) return ['role', 'An LLP has at least two designated partners'];
        return need(o, 'paper', 'The consent or the evidence of cessation is attached to Form 4');
      },
      effect(o, co) { co.partners = co.partners || []; if (o.event === 'A') co.partners.push({ din: o.din, name: o.pname, role: o.role, from: o.on }); else if (o.event === 'R') co.partners = co.partners.filter(x => x.din !== o.din); else co.partners.find(x => x.din === o.din).role = o.role; },
      lines: (o) => [['Event', o.event === 'A' ? 'Admission' : o.event === 'R' ? 'Cessation' : 'Change in designation'], ['Partner', o.pname + ' (DIN ' + o.din + ')'], ['As', o.role], ['With effect from', o.on]] },

    LLP8: { name: 'Form 8 (LLP)', long: 'Statement of account and solvency', llp: true, days: 30, when: (o) => new Date(+o.fy + 1, 8, 30).getTime(), yearly: true,
      about: 'Within six months of the end of the financial year the designated partners sign a statement of the accounts of the year and declare whether the LLP can pay its debts in full as they fall due; it is filed within 30 days after those six months, that is by 30 October (section 34). The accounts are audited where the turnover is above ₹40 lakh or the contribution above ₹25 lakh.',
      fields: [{ k: 'fy', t: 'Financial year', ty: 'sel', o: [], req: true }, { k: 'signedOn', t: 'Date the designated partners signed the statement', ty: 'date', req: true }, { ty: 'head', t: 'Statement of assets and liabilities at the end of the year (₹)' }, { k: 'contribution', t: 'Contribution of the partners', ty: 'num', req: true }, { k: 'reserves', t: 'Reserves and surplus', ty: 'num' }, { k: 'liab', t: 'Liabilities (borrowings, payables, provisions)', ty: 'num' }, { k: 'assets', t: 'Total assets', ty: 'num', req: true },
        { ty: 'head', t: 'Statement of income and expenditure of the year (₹)' }, { k: 'turnover', t: 'Turnover', ty: 'num' }, { k: 'profit', t: 'Profit of the year (a loss: leave blank)', ty: 'num' }, chk('solvent', 'The designated partners declare that the LLP is able to pay its debts in full as they become due'), chk('audited', 'The accounts are audited, and the auditor\'s report is attached')],
      check(o, co, d) {
        const fy = +o.fy, eq = r2(num(o.contribution) + num(o.reserves) + num(o.liab));
        if (d.mca.forms.some(f => f.coId === co.id && f.form === 'LLP8' && +f.data.fy === fy)) return ['fy', 'Form 8 of ' + fyText(fy) + ' is already filed for this LLP'];
        if (ms(o.signedOn) <= fyEnd(fy)) return ['signedOn', 'The statement is signed after the financial year ends (31/03/' + (fy + 1) + ')'];
        const e = notAfterToday(o, 'signedOn', 'The signing'); if (e) return e;
        if (num(o.contribution) !== num(co.contribution)) return ['contribution', 'The contribution of the partners of this LLP is ' + money(co.contribution)];
        if (Math.abs(eq - num(o.assets)) > 0.5) return ['assets', 'The statement does not balance: contribution, reserves and liabilities come to ' + money(eq) + ', the assets to ' + money(o.assets)];
        if ((num(o.turnover) > 4000000 || num(co.contribution) > 2500000) && !o.audited) return ['audited', 'With a turnover above ₹40 lakh or a contribution above ₹25 lakh the accounts of an LLP are audited'];
        return need(o, 'solvent', 'Form 8 carries the declaration of solvency of the designated partners');
      },
      lines: (o) => [['Financial year', fyText(+o.fy)], ['Signed on', o.signedOn], ['Total of the statement', money(o.assets)], ['Turnover', money(o.turnover)], ['Accounts', o.audited ? 'Audited' : 'Not liable to audit'], ['Solvency', 'Declared by the designated partners']] },

    LLP11: { name: 'Form 11 (LLP)', long: 'Annual return of a limited liability partnership', llp: true, days: 60, when: (o) => fyEnd(+o.fy), yearly: true,
      about: 'The partners of the LLP and what each has contributed, as on the close of the financial year: within 60 days of the close, that is by 30 May (section 35). Where the turnover is above ₹5 crore or the contribution above ₹50 lakh it is certified by a company secretary in practice. It is filed whether or not the LLP did any business.',
      fields: [{ k: 'fy', t: 'Financial year', ty: 'sel', o: [], req: true }, { k: 'partners', t: 'Number of partners at the end of the year', ty: 'num', req: true }, { k: 'contribution', t: 'Contribution received from the partners (₹)', ty: 'num', req: true }, { k: 'turnover', t: 'Turnover of the year (₹)', ty: 'num' }, chk('cs', 'Certified by a company secretary in practice')],
      check(o, co, d) {
        const fy = +o.fy;
        if (d.mca.forms.some(f => f.coId === co.id && f.form === 'LLP11' && +f.data.fy === fy)) return ['fy', 'The annual return of ' + fyText(fy) + ' is already filed for this LLP'];
        if (num(o.partners) < 2) return ['partners', 'A limited liability partnership has at least two partners'];
        if (num(o.contribution) < 0 || num(o.contribution) > num(co.contribution)) return ['contribution', 'What is received is not more than the contribution agreed, ' + money(co.contribution)];
        if ((num(o.turnover) > 50000000 || num(co.contribution) > 5000000) && !o.cs) return ['cs', 'With a turnover above ₹5 crore or a contribution above ₹50 lakh the annual return is certified by a company secretary in practice'];
        return null;
      },
      lines: (o) => [['Financial year', fyText(+o.fy)], ['Partners', String(o.partners)], ['Contribution received', money(o.contribution)], ['Turnover', money(o.turnover)]] },

    LLP24: { name: 'Form 24 (LLP)', long: 'Application to the Registrar for striking off the name of an LLP', llp: true, fix: 500,
      about: 'An LLP that has done no business for a year or more, or never began, may apply to be struck off with the consent of all its partners (rule 37). With it: a statement of account showing no assets and no liabilities, not more than 30 days old and certified by a chartered accountant, and the affidavit and indemnity of the designated partners. The overdue Form 8 and Form 11 are filed up to the year in which the business stopped.',
      fields: [{ k: 'ground', t: 'Ground', ty: 'sel', o: [['S', 'Has carried on no business for one year or more'], ['N', 'Has not commenced business since incorporation']], req: true, span: true }, { k: 'ceasedOn', t: 'Date the business stopped (where it had begun)', ty: 'date' }, { k: 'stmtOn', t: 'Date of the statement of account', ty: 'date', req: true }, chk('nil', 'The statement shows no assets and no liabilities'), chk('consent', 'All the partners have consented'), chk('affidavit', 'The affidavit and the indemnity bond of the designated partners are attached'), chk('filed', 'Form 8 and Form 11 are filed up to the year in which the business stopped')],
      check(o, co) {
        const e = notAfterToday(o, 'stmtOn', 'The statement'); if (e) return e;
        if (o.ground === 'S' && !o.ceasedOn) return ['ceasedOn', 'Give the day the business stopped'];
        if (o.ground === 'S') { const x = notAfterToday(o, 'ceasedOn', 'The day') || notBeforeInc(o, 'ceasedOn', co, 'The day'); if (x) return x; if (daysFrom(ms(o.ceasedOn), today()) < 365) return ['ceasedOn', 'The LLP is struck off after a year without business: it stopped on ' + o.ceasedOn]; }
        if (o.ground === 'N' && daysFrom(ms(co.incDate), today()) < 365) return ['ground', 'The LLP was incorporated on ' + co.incDate + ': a year without business has not passed'];
        if (daysFrom(ms(o.stmtOn), today()) > 30) return ['stmtOn', 'The statement of account is not more than 30 days old on the day of the application'];
        return need(o, 'nil', 'An LLP is struck off only when it has no assets and no liabilities') || need(o, 'consent', 'Every partner consents to the application') || need(o, 'affidavit', 'The affidavit and the indemnity bond are attached to Form 24') || need(o, 'filed', 'The overdue Form 8 and Form 11 are filed first');
      },
      effect(o, co, f) { co.struck = fmtD(new Date(f.at)); },
      lines: (o) => [['Ground', o.ground === 'S' ? 'No business for one year or more' + (o.ceasedOn ? ', since ' + o.ceasedOn : '') : 'Business not commenced'], ['Statement of account', o.stmtOn + ': no assets, no liabilities'], ['Consent', 'Of all the partners']] }
  };
  const ORDER = ['INC32', 'INC20A', 'INC22', 'ADT1', 'AOC4', 'MGT7', 'MGT14', 'DIR12', 'DIR3KYC', 'DPT3', 'MSME1', 'PAS3', 'SH7', 'CHG1', 'CHG4', 'BEN2', 'STK2'], LLP_ORDER = ['FILLIP', 'LLP3', 'LLP4', 'LLP8', 'LLP11', 'LLP24'];
  const PURPOSE = { INC32: 'Company incorporation, with INC-33, INC-34, INC-9 and AGILE-PRO-S', INC20A: 'Commencement of business', INC22: 'Registered office change', ADT1: 'Auditor appointment', AOC4: 'Financial statements', MGT7: 'Annual return', MGT14: 'Filing of resolutions', DIR12: 'Director appointment / resignation', DIR3KYC: 'Director KYC, once in 3 years', DPT3: 'Return of deposits and loans', MSME1: 'Half-yearly MSME dues', PAS3: 'Allotment of shares', SH7: 'Increase in share capital', CHG1: 'Charge creation / modification', CHG4: 'Charge satisfaction', BEN2: 'Significant beneficial owner', STK2: 'Company strike-off',
    FILLIP: 'LLP incorporation', LLP3: 'LLP agreement and changes', LLP4: 'Partner appointment / change', LLP8: 'Statement of account and solvency', LLP11: 'Annual return', LLP24: 'LLP strike-off' };
  const kindOf = (F) => F.llp ? 'LLP' : 'company', idOf = (c) => c.llp ? c.llpin : c.cin;
  const TITLE = 'Training: MCA - Companies and LLP';

  const Mca = {
    FORMS, ORDER, LLP_ORDER,
    open(p) { p = p || {}; if (p.v && p.id) return Mca.view(p.id); return FORMS[p.f] ? Mca.form(p) : Mca.home(); },
    home() {
      const d = data(), all = d.mca.cos, cos = all.filter(c => !c.llp), llps = all.filter(c => c.llp), forms = d.mca.forms.slice().sort((a, b) => b.at - a.at), coName = (id) => (all.find(c => c.id === id) || {}).name || '-';
      const root = frame(TITLE, 'mca', card('MCA - Companies: e-Filing', '<p>The forms a company files with the Registrar of Companies. Begin with <b>SPICe+</b>: it incorporates a practice company and gives its dummy CIN; the other forms are filed for a company incorporated here.</p>' +
          '<div class="trn-tiles">' + ORDER.map(k => '<button class="trn-tile sec" data-f="' + k + '"><div class="th">' + esc(FORMS[k].name) + '</div><div class="tb">' + esc(PURPOSE[k]) + '</div></button>').join('') + '</div>') +
        card('Companies incorporated here', table(['CIN', 'Company', 'Incorporated on', 'Registered office', 'Directors', 'Business commenced', 'Auditor'], cos.map(c => '<tr><td><b>' + esc(c.cin) + '</b></td><td class="left">' + esc(c.name) + '<div class="small muted">PAN ' + esc(c.pan) + ' · TAN ' + esc(c.tan) + '</div></td><td>' + esc(c.incDate) + '</td><td class="left">' + esc(c.address) + ', ' + esc(U.stateName(c.state)) + ' - ' + esc(c.pin) + '</td><td class="left">' + (c.directors || []).map(x => esc(x.name) + ' <span class="small muted">(' + esc(x.din) + ')</span>').join('<br>') + '</td><td>' + (c.struck ? '<span class="pill bad">Strike-off applied ' + esc(c.struck) + '</span>' : c.commenced ? esc(c.commenced) : '<span class="pill warn">INC-20A not filed</span>') + '</td><td class="left">' + (c.auditor ? esc(c.auditor.name) : '<span class="small muted">Not appointed</span>') + '</td></tr>'), 'mcCos', 'No company yet. File SPICe+ (INC-32) to incorporate one.')) +
        card('MCA - LLP: e-Filing', '<p>The forms of a limited liability partnership. Begin with <b>FiLLiP</b>: it incorporates a practice LLP and gives its dummy LLPIN; the other forms are filed for an LLP incorporated here.</p><div class="trn-tiles">' + LLP_ORDER.map(k => '<button class="trn-tile sec" data-f="' + k + '"><div class="th">' + esc(FORMS[k].name) + '</div><div class="tb">' + esc(PURPOSE[k]) + '</div></button>').join('') + '</div>') +
        card('LLPs incorporated here', table(['LLPIN', 'LLP', 'Incorporated on', 'Registered office', 'Partners', '#Contribution (₹)', 'LLP agreement'], llps.map(c => '<tr><td><b>' + esc(c.llpin) + '</b></td><td class="left">' + esc(c.name) + '<div class="small muted">PAN ' + esc(c.pan) + ' · TAN ' + esc(c.tan) + '</div></td><td>' + esc(c.incDate) + '</td><td class="left">' + esc(c.address) + ', ' + esc(U.stateName(c.state)) + ' - ' + esc(c.pin) + '</td><td class="left">' + (c.partners || []).map(x => esc(x.name) + ' <span class="small muted">(' + esc(x.din) + ', ' + esc(x.role) + ')</span>').join('<br>') + '</td><td class="num">' + money(c.contribution) + '</td><td>' + (c.struck ? '<span class="pill bad">Strike-off applied ' + esc(c.struck) + '</span>' : c.agreement ? esc(c.agreement) : '<span class="pill warn">Form 3 not filed</span>') + '</td></tr>'), 'mcLlps', 'No LLP yet. File FiLLiP to incorporate one.')) +
        card('Forms filed', table(['SRN', 'Form', 'Company / LLP', 'Filed on', '#Fee (₹)', 'Status', ''], forms.map(f => '<tr><td><b>' + esc(f.srn) + '</b></td><td>' + esc(f.label || FORMS[f.form].name) + '</td><td class="left">' + esc(coName(f.coId)) + '</td><td>' + esc(fmtD(new Date(f.at))) + '</td><td class="num">' + money(f.fee.total) + (f.fee.add ? '<div class="small muted">late by ' + f.late + ' days</div>' : '') + '</td><td><span class="pill ok">Approved</span></td><td class="actions"><button class="btn sm outline" data-view="' + esc(f.id) + '">View</button></td></tr>'), 'mcForms', 'Nothing is filed yet.')));
      $$('[data-f]', root).forEach(b => b.onclick = () => go({ tab: 'mca', f: b.dataset.f }));
      $$('[data-view]', root).forEach(b => b.onclick = () => go({ tab: 'mca', v: 1, id: b.dataset.view }));
    },
    form(p) {
      // (the companies, or the LLPs, that can still file: one that applied for strike-off files nothing more)
      const d = data(), F = FORMS[p.f], L = !!F.llp, TITLE = L ? 'Training: MCA - LLP' : 'Training: MCA - Companies', cos = d.mca.cos.filter(c => !!c.llp === L && !c.struck), crumbs = ['MCA Services', (L ? 'LLP' : 'Company') + ' Forms Download / e-Filing', F.name];
      if (!F.noCo && !cos.length) { const root = frame(TITLE, 'mca', card(esc(F.name) + ' - ' + esc(F.long), L ? '<p>' + esc(F.name) + ' is filed for a limited liability partnership. Incorporate a practice LLP first: FiLLiP gives its LLPIN.</p><div class="btnrow"><button class="btn green" id="mcInc">FiLLiP</button></div>' : '<p>' + esc(F.name) + ' is filed for a company. Incorporate a practice company first: SPICe+ gives its CIN.</p><div class="btnrow"><button class="btn green" id="mcInc">SPICe+ (INC-32)</button></div>'), crumbs); $('#mcInc', root).onclick = () => go({ tab: 'mca', f: L ? 'FILLIP' : 'INC32' }); return; }
      const co = F.noCo ? null : cos.find(c => c.id === p.co) || cos[0], fys = co && F.yearly ? yearsOf(co) : [], gate = co && F.gate ? F.gate(co) : '';
      const specs = F.fields.map(s => s.k === 'state' ? Object.assign({}, s, { o: U.STATES }) : s.k === 'fy' ? Object.assign({}, s, { o: fys.map(y => [String(y), fyText(y)]) }) : s.k === 'half' ? Object.assign({}, s, { o: halvesOf(co).map(h => [h, halfText(h)]) }) : s.k === 'charge' ? Object.assign({}, s, { o: (co.charges || []).filter(c => !c.satisfied).map(c => [c.id, c.id + '  ' + c.holder + ', ' + money(c.amount)]) }) : s);
      const none = gate || (F.yearly && !fys.length ? 'No financial year of this ' + kindOf(F) + ' is over yet: ' + F.name + ' is filed after the year ends.' : specs.some(s => s.k === 'half') && !halvesOf(co).length ? 'No half-year of this company is over yet: MSME-1 is filed after 30 September and after 31 March.' : '');
      const root = frame(TITLE, 'mca', card(esc(F.name) + ' - ' + esc(F.long), '<div class="hint" style="margin-bottom:10px">' + esc(F.about) + '</div>' +
        (co ? '<div class="grid2">' + UI.field(L ? 'LLP (LLPIN)' : 'Company (CIN)', UI.select('mcCo', cos.map(c => [c.id, idOf(c) + '  ' + c.name]), co.id), { req: true }) + '</div>' + kvs([['Incorporated on', esc(co.incDate)], L ? ['Contribution of the partners', money(co.contribution)] : ['Authorised / paid-up capital', money(co.authCap) + ' / ' + money(co.paidCap)], ['Fee of this form', F.noFee ? 'Nil' : F.fix ? money(F.fix) : L ? money(llpFee(co)) + ' (by the contribution)' : money(feeOf(co)) + ' (by the authorised capital)']]) : '') +
        (none ? '<div class="trn-ban" id="mcNoFy">' + esc(none) + '</div>' : fieldsHtml(specs, F.noCo ? { state: 'Telangana (36)' } : {}, 'mc_')) +
        (['DIR12', 'LLP4'].includes(p.f) ? '<div class="hint"><button type="button" class="link" id="mcDin">Fill a dummy DIN</button></div>' : '') +
        '<div class="btnrow"><button class="btn outline" id="mcBack">Back</button><span style="margin-left:auto"></span>' + (none ? '' : '<button class="btn green" id="mcSubmit">Check Form and Submit</button>') + '</div>'), crumbs);
      $('#mcBack').onclick = () => go({ tab: 'mca' });
      if ($('#mcCo')) $('#mcCo').onchange = () => go({ tab: 'mca', f: p.f, co: UI.val('mcCo') });
      if ($('#mcDin')) $('#mcDin').onclick = () => { $('#mc_din').value = newDin(); };
      if (!$('#mcSubmit')) return;
      $('#mcSubmit').onclick = () => {
        const o = fieldsRead(specs, root, 'mc_', {}); if (fieldsBad(specs, o, root, 'mc_')) return;
        const x = data(), cur = co ? x.mca.cos.find(c => c.id === co.id) : null, bad = F.check ? F.check(o, cur, x) : null;
        if (bad) { UI.mark('mc_' + bad[0], true, root); UI.toast(bad[1], 9000); const el = $('#mc_' + bad[0], root); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center' }); return; }
        const allowed = typeof F.days === 'function' ? F.days(o, cur) : F.days, late = allowed ? Math.max(0, daysFrom(F.when(o, cur), today()) - allowed) : 0, fee = cur ? feeFor(F, cur, late) : F.feeNew ? { fee: F.feeNew(o), add: 0, total: F.feeNew(o) } : { fee: 0, add: 0, total: 0 }, label = F.which ? F.which(o, cur) : F.name;
        UI.confirm('Submit ' + label, (late ? 'This form is ' + late + ' day' + (late === 1 ? '' : 's') + ' late: the time allowed is ' + allowed + ' days. An additional fee of ' + money(fee.add) + ' is added. ' : '') + 'Fee payable: ' + money(fee.total) + '. Affix the digital signature and submit ' + label + '?', () => otp('Affix DSC', 'On the real portal the form is signed with the Digital Signature Certificate of a ' + (L ? 'designated partner' : 'director') + ' and, where the form asks, certified by a professional. In the practice an OTP stands for it.', () => {
          const y = data(), at = Date.now(), f = { id: uid(), form: p.f, label, srn: newSrn(), at, data: o, late, fee };
          if (p.f === 'INC32') {
            const T = TYPES.find(t => t[0] === o.type), n = new Date(at), c = { id: uid(), type: o.type, name: o.name, state: o.state, address: String(o.address).toUpperCase(), pin: o.pin, email: o.email, nic: o.nic, authCap: num(o.authCap), paidCap: num(o.paidCap), members: num(o.members), incDate: fmtD(n),
              cin: 'U' + o.nic + rocOf(o.state) + n.getFullYear() + T[3] + digits(6), pan: dummyPan('C'), tan: rocOf(o.state).slice(0, 1) + 'YD' + pick('ABCDEFGHJKLMNPRSTW') + digits(5) + pick('ABCDEFGH'),
              directors: [1, 2, 3].filter(i => o['d' + i]).map(i => ({ din: o['din' + i] || newDin(), name: o['d' + i], desig: 'Director', from: fmtD(n) })) };
            /* What the incorporation gives the rest of the practice, as on the portal: the PAN is the user of the income tax
               e-filing practice, the TAN is with TDS / TCS, and with AGILE-PRO-S the application for the GSTIN is begun
               (Part A done: its TRN), to be continued under GST Registration. */
            if (!y.it.users.some(u => u.pan === c.pan)) y.it.users.push({ id: uid(), createdAt: at, status: 'Company', pan: c.pan, lname: c.name, dob: c.incDate, mobile: o.mobile, email: o.email, flat: c.address, road: '', city: o.district, state: o.state, pin: o.pin, mca: c.cin });
            y.tds.tans.push({ id: uid(), createdAt: at, form: '135', ack: digits(14), tan: c.tan, allottedAt: at, mca: c.cin, a: { cat: 'Company', name: c.name, pan: c.pan, born: c.incDate, reg: c.cin, flat: c.address, road: '-', city: o.district, state: o.state, pin: o.pin, mobile: o.mobile, email: o.email, rname: c.directors[0].name, rdesig: 'Director', rpan: dummyPan('P'), rmobile: o.mobile, poi: 'Certificate of registration / incorporation', poa: 'Certificate of registration / incorporation', ok: true, place: o.district } });
            if (o.gst) { const gr = { id: uid(), createdAt: at, a: { iam: 'Taxpayer', state: o.state, district: o.district, legal: c.name, pan: c.pan, email: o.email, mobile: o.mobile }, trn: newTrn(sc(o.state)), status: 'draft', b: {}, done: {}, mca: c.cin }; y.gst.regs.push(gr); c.gstTrn = gr.trn; }
            y.mca.cos.push(c); f.coId = c.id; f.cin = c.cin;
          } else if (p.f === 'FILLIP') {
            // (an LLP is kept with the companies: llp, its LLPIN in the place of the CIN, its partners in the place of the directors)
            const n = new Date(at), c = { id: uid(), llp: true, type: 'LLP', name: o.name, state: o.state, address: String(o.address).toUpperCase(), pin: o.pin, email: o.email, nic: o.nic, contribution: num(o.contribution), members: num(o.partners), incDate: fmtD(n),
              llpin: pick('A') + pick('ABCDEFGH') + pick('ABCDEFGHJKLMNPQRSTUVWXYZ') + '-' + digits(4), pan: dummyPan('F'), tan: rocOf(o.state).slice(0, 1) + 'YD' + pick('ABCDEFGHJKLMNPRSTW') + digits(5) + pick('ABCDEFGH'),
              partners: [1, 2, 3].filter(i => o['d' + i]).map(i => ({ din: o['din' + i] || newDin(), name: o['d' + i], role: 'Designated Partner', from: fmtD(n) })) };
            y.mca.cos.push(c); f.coId = c.id; f.cin = c.llpin;
          } else { const c = y.mca.cos.find(z => z.id === cur.id); f.coId = c.id; f.cin = idOf(c); if (F.effect) F.effect(o, c, f); }
          y.mca.forms.push(f); save(y);
          UI.modal({ title: label + ' submitted', body: '<p>' + esc(label) + ' is submitted and approved. Its <b>Service Request Number (SRN)</b> is</p><p class="trn-num" id="mcSrn">' + esc(f.srn) + '</p>' + (p.f === 'FILLIP' ? '<p>The LLP is incorporated. Its <b>LLP Identification Number (LLPIN)</b> is</p><p class="trn-num" id="mcCin">' + esc(f.cin) + '</p><p>File its LLP agreement in Form 3 within 30 days.</p>' : '') + (f.data.chargeId && p.f === 'CHG1' && o.kind === 'C' ? '<p>The charge is registered. Its <b>Charge ID</b> is</p><p class="trn-num" id="mcCharge">' + esc(f.data.chargeId) + '</p>' : '') + (p.f === 'INC32' ? '<p>The company is incorporated. Its <b>Corporate Identity Number (CIN)</b> is</p><p class="trn-num" id="mcCin">' + esc(f.cin) + '</p><p id="mcGave">Its PAN is registered on the income tax e-filing practice, and its TAN is under TDS / TCS.' + (o.gst ? ' Its application for GST registration is begun (Part A): continue it under GST Registration.' : '') + '</p>' : '') + '<p class="hint">Practice numbers: nothing was filed anywhere.</p>',
            buttons: [{ label: 'OK', cls: 'green', onClick: () => { go({ tab: 'mca', v: 1, id: f.id }); } }] });
        }), 'Submit');
      };
    },
    // A form that is filed: its acknowledgement, and for SPICe+ the certificate of incorporation
    view(id) {
      const d = data(), f = d.mca.forms.find(x => x.id === id); if (!f) return Mca.home();
      const F = FORMS[f.form], co = d.mca.cos.find(c => c.id === f.coId) || {}, label = f.label || F.name, L = !!F.llp, TITLE = L ? 'Training: MCA - LLP' : 'Training: MCA - Companies';
      const cert = f.form === 'FILLIP' ? card('Certificate of Incorporation (practice)', '<div id="mcCert" style="position:relative;overflow:hidden">' + Training.WM_IN + '<div class="trn-ban" style="margin-bottom:10px">' + Training.COPY + '</div><p style="text-align:center"><b>CERTIFICATE OF INCORPORATION</b><br>Practice copy of a classroom: FiLLiP</p><p>This practice paper records that <b id="mcCertName">' + esc(co.name) + '</b> is taken as incorporated in the practice on ' + esc(co.incDate) + ', as a limited liability partnership.</p>' +
        kvs([['LLP Identification Number (LLPIN)', '<b id="mcCertCin">' + esc(co.llpin) + '</b>'], ['Permanent Account Number (PAN)', esc(co.pan)], ['Tax Deduction and Collection Account Number (TAN)', esc(co.tan)], ['Registered office', esc(co.address) + ', ' + esc(U.stateName(co.state)) + ' - ' + esc(co.pin)], ['Designated partners', (co.partners || []).map(x => esc(x.name) + ' (DIN ' + esc(x.din) + ')').join(', ')]]) + '</div>') : f.form !== 'INC32' ? '' : card('Certificate of Incorporation (practice)', '<div id="mcCert" style="position:relative;overflow:hidden">' + Training.WM_IN + '<div class="trn-ban" style="margin-bottom:10px">' + Training.COPY + '</div><p style="text-align:center"><b>CERTIFICATE OF INCORPORATION</b><br>Practice copy of a classroom: SPICe+ (INC-32)</p><p>This practice paper records that <b id="mcCertName">' + esc(co.name) + '</b> is taken as incorporated in the practice on ' + esc(co.incDate) + ', as a company limited by shares.</p>' +
        kvs([['Corporate Identity Number (CIN)', '<b id="mcCertCin">' + esc(co.cin) + '</b>'], ['Permanent Account Number (PAN)', esc(co.pan)], ['Tax Deduction and Collection Account Number (TAN)', esc(co.tan)], ['Registered office', esc(co.address) + ', ' + esc(U.stateName(co.state)) + ' - ' + esc(co.pin)], ['First directors', (co.directors || []).map(x => esc(x.name) + ' (DIN ' + esc(x.din) + ')').join(', ')]]) + '</div>');
      const root = frame(TITLE, 'mca', card(esc(label) + ' - Acknowledgement', kvs([['SRN', '<b>' + esc(f.srn) + '</b>'], ['Form', esc(label) + ': ' + esc(F.long)], [L ? 'LLP' : 'Company', esc(co.name || '-')], [L ? 'LLPIN' : 'CIN', esc(f.cin || '-')], ['Filed on', esc(fmtD(new Date(f.at)))], ['Status', '<span class="pill ok">Approved</span>'], ['Fee paid', money(f.fee.total) + (f.fee.add ? ' (fee ' + money(f.fee.fee) + ', additional fee ' + money(f.fee.add) + ' for ' + f.late + ' days of delay)' : '')]].concat(F.lines(f.data, co).map(l => [l[0], esc(l[1])]))) +
        '<div class="btnrow"><button class="btn outline" id="mcBack">Back</button><span style="margin-left:auto"></span>' + (f.form === 'INC32' && co.cin ? '<button class="btn outline" id="mcToIt" title="The PAN of the company is registered on the income tax e-filing practice">Income Tax of the company</button><button class="btn outline" id="mcToTds" title="The TAN of the company is under TDS / TCS">Its TAN</button><button class="btn outline" id="mcToGst" title="The application for the GSTIN of the company, in Form GST REG-01">Its GST registration</button><button class="btn green" id="mcToProfile" title="Company > Company Profile of the books that are open">Put the CIN in the Company Profile</button>' : '') + '</div>') + cert, ['MCA Services', 'Track SRN', f.srn]);
      $('#mcBack', root).onclick = () => go({ tab: 'mca' });
      // What the incorporation gives to the rest: the CIN and its date to the Company Profile of the books, the PAN to income tax, the company to GST
      if ($('#mcToProfile', root)) { $('#mcToProfile', root).onclick = () => { const c = Store.company(); if (Store.saveCompany(Object.assign({}, c, { cin: co.cin, incDate: co.incDate, name: c.name || co.name })) === false) return; UI.toast('The CIN ' + co.cin + ' and the date of incorporation are in the Company Profile', 5000, 'ok'); };
        $('#mcToIt', root).onclick = () => { go({ tab: 'itax' }); UI.toast(co.name + ' is registered with its PAN ' + co.pan, 6000, 'ok'); }; $('#mcToTds', root).onclick = () => { go({ tab: 'tds' }); UI.toast('The TAN of ' + co.name + ' is ' + co.tan, 6000, 'ok'); };
        $('#mcToGst', root).onclick = () => { go({ tab: 'gstreg' }); UI.toast(co.gstTrn ? 'The application of ' + co.name + ' is saved with TRN ' + co.gstTrn + ': press Continue on it' : 'GST was not applied for with SPICe+: press New Registration (legal name ' + co.name + ', PAN ' + co.pan + ')', 9000); }; }
    }
  };
  Training.Mca = Mca;
})(window);
