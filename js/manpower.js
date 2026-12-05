/* BlitzBook web portal - Manpower: the roster of a manpower and staffing agency (a Services company of the type
   Manpower and Staffing Services, Company Profile). Such a company has little or no stock; what it keeps is people.
   The Manpower tab holds every member the agency can send out, for reference: who they are, what they can do, where
   they are deployed, what they are paid and billed at, and which of their papers are due.

   A member is not an employee under HR: the HR attendance and payroll are not run from here. The roster has an
   attendance of its own (the Attendance tab) and a sheet of the days worked and the pay of each month. Members on the agency's own payroll
   can be copied over from HR > Employees (From Employees) and are then kept in step by hand.

   What a member carries, and where the list of fields comes from:
     Identity     code (MP001 ...), name, gender, date of birth, father's / spouse's name, mobile, address, emergency
                  contact: the columns of the register of workmen a contractor keeps (Form XIII, Contract Labour
                  Central Rules, rule 75: name, sex, father's / husband's name, designation, address, commencement and
                  termination of employment)
     Skill set    trade / designation, the skill category of the minimum wages notifications (Unskilled, Semi-skilled,
                  Skilled, Highly skilled), skills as tags, experience, education, languages, certificates and
                  licences with their numbers and validity: the education / occupation / skill type of e-Shram and the
                  skills and qualifications of a staffing system's candidate record (Bullhorn, Zoho Recruit)
     Engagement   on our rolls / contract / daily wage / through a sub-contractor, joined on, engagement ends
     Deployment   status (Available, Deployed, On leave, Inactive), the client and the site, since when, till when,
                  the shift; every deployment that ended stays as history. Availability and the job a temp is on are
                  what Zoho Workerly schedules by
     Rates        pay rate (what the member gets) and bill rate (what the client is charged) per day, hour or month,
                  and the overtime rate per hour: Workerly's base pay rate and job rate. The invoice's staff sheet
                  takes the bill rate, the unit and the overtime rate from here (invoice.js staffKnown, pickStaff)
     Papers       Aadhaar, PAN, UAN, ESI number, bank account; police verification (status, valid till), medical
                  fitness (valid till); the Papers tab lists what is missing and what runs out in the next 60 days

   Tabs: Members (the list, search, filters, upload / export), Month Run (the month-end of every client in one place:
   mark the attendance, fill the days worked and create the invoices of all the clients at once), Deployment (who is where, client by client, and the
   bench), Skills (how many people of each skill and category, free or deployed), Papers (missing and expiring),
   Attendance (the month as a grid, a mark a day for each member: present, absent, half day, weekly off, holiday,
   leave; kept on the member as att['YYYY-MM']), Days Worked (the month's days, overtime and advance of each member, kept on the member as work['YYYY-MM']) and
   Reports (wage register, days worked, man-days by client, month by month, strength, clients and billing, margin,
   bench, movements, billed): both in modreports.js.

   Kept in the 'manpower' collection (mpw:<id> on the server), portal to portal like procure and inventory: the app
   leaves the prefix alone. The owner, an admin and an accountant change it, a viewer reads it; the HR roles, sales
   and employee logins do not open it (the server gives the HR roles nothing but the HR records). */
(function (global) {
  'use strict';
  const { esc, num, money } = U;
  const td = (l, v, c) => Ledger.td(l, v, c);
  const CATS = ['Unskilled', 'Semi-skilled', 'Skilled', 'Highly skilled'];
  const ENGAGE = ['On our rolls', 'Contract', 'Daily wage', 'Through a sub-contractor', 'Freelance'];
  const STATUS = [['available', 'Available'], ['deployed', 'Deployed'], ['leave', 'On leave'], ['inactive', 'Inactive']];
  const STATUS_PILL = { available: 'ok', deployed: '', leave: 'warn', inactive: 'bad' };
  const UNITS = [['DAY', 'Day'], ['HRS', 'Hour'], ['MON', 'Month']];
  const PV = ['Not done', 'Applied', 'Verified'];
  // The month's work, always in view; the other tabs open from More
  const MAIN_TABS = ['members', 'run', 'wage'];
  const TABS = [['members', 'Members'], ['run', 'Month Run'], ['wage', 'Wage Sheet'], ['deploy', 'Deployment'], ['skills', 'Skills'], ['papers', 'Papers'], ['att', 'Attendance'], ['work', 'Days Worked'], ['reports', 'Reports']];
  // Trades and skills offered while typing (anything else can be typed)
  const TRADES = ['Security Guard', 'Security Supervisor', 'Gunman', 'Housekeeping', 'Housekeeping Supervisor', 'Helper', 'Loader', 'Packer', 'Driver', 'Electrician', 'Plumber', 'Carpenter', 'Welder', 'Fitter', 'Mason', 'Painter', 'AC Technician',
    'Machine Operator', 'Forklift Operator', 'Data Entry Operator', 'Office Assistant', 'Receptionist', 'Cook', 'Gardener', 'Caretaker', 'Nurse', 'Site Supervisor', 'Storekeeper', 'Delivery Executive', 'Lift Operator'];
  const SOON_DAYS = 60;
  // The upload: the template's columns and the headings accepted for each field (letters only, lower case)
  const COLUMNS = ['Code', 'Name', 'Gender', 'Date of birth', 'Father / spouse', 'Phone', 'Trade', 'Category', 'Skills', 'Experience (years)', 'Education', 'Languages', 'Engagement', 'Joined', 'Status', 'Client', 'Site', 'Deployed from', 'Deployed till', 'Shift', 'Pay rate', 'Bill rate', 'Per', 'OT rate',
    'Aadhaar', 'PAN', 'UAN', 'ESI No', 'Bank', 'Account', 'IFSC', 'Police verification', 'Police verification till', 'Medical till', 'Engagement ends', 'Address', 'Emergency contact', 'Notes'];
  const HEADS = { code: ['code', 'membercode', 'empcode', 'employeeid', 'id'], name: ['name', 'fullname', 'member', 'membername'], gender: ['gender', 'sex'], dob: ['dateofbirth', 'dob', 'birthdate'], father: ['fatherspouse', 'father', 'fathersname', 'fathername', 'spouse', 'husband', 'fatherhusband'],
    phone: ['phone', 'mobile', 'mobilenumber', 'phonenumber'], trade: ['trade', 'designation', 'role', 'title', 'natureofemployment'], category: ['category', 'skillcategory', 'skilllevel'], skills: ['skills', 'skillset', 'skill'], experience: ['experienceyears', 'experience', 'exp', 'years'],
    education: ['education', 'qualification'], languages: ['languages', 'language'], engagement: ['engagement', 'engagementtype', 'type'], doj: ['joined', 'dateofjoining', 'doj', 'joiningdate', 'dateofcommencement'], status: ['status', 'availability'],
    client: ['client', 'customer', 'deployedat', 'principalemployer'], site: ['site', 'location', 'worksite'], from: ['deployedfrom', 'since', 'deployedsince'], till: ['deployedtill', 'till', 'deployedupto'], shift: ['shift'],
    payRate: ['payrate', 'pay', 'wage', 'wages'], billRate: ['billrate', 'bill', 'billingrate', 'rate'], unit: ['per', 'unit', 'rateper'], otRate: ['otrate', 'overtimerate'],
    aadhaar: ['aadhaar', 'aadhar'], pan: ['pan'], uan: ['uan', 'pfuan'], esiNo: ['esino', 'esinumber', 'ipnumber'], bankName: ['bank', 'bankname'], bankAccount: ['account', 'accountnumber', 'accountno', 'bankaccount'], bankIfsc: ['ifsc', 'ifsccode'],
    pv: ['policeverification', 'pv'], pvTill: ['policeverificationtill', 'pvtill', 'policeverificationvalidtill'], medicalTill: ['medicaltill', 'medical', 'medicalvalidtill'], endsOn: ['engagementends', 'contractends', 'contracttill'], address: ['address', 'permanentaddress'], emergency: ['emergencycontact', 'emergency'], notes: ['notes', 'remarks'] };
  const SAMPLE = [['MP001', 'Ravi Kumar', 'Male', '12/05/1994', 'Narayana Rao', '9876543210', 'Security Guard', 'Semi-skilled', 'Access control, CCTV monitoring, Fire safety', '6', '10th', 'Telugu, Hindi', 'On our rolls', '01/04/2026', 'Deployed', 'Apex Towers Pvt Ltd', 'Guntur', '01/10/2026', '', 'Night', '650', '800', 'Day', '120',
    '', '', '100123456789', '', 'SBI', '30012345678', 'SBIN0001234', 'Verified', '30/09/2027', '31/03/2027', '', '12 MG Road Vijayawada', 'Sita 9123456780', ''],
  ['MP002', 'Lakshmi Devi', 'Female', '', '', '9123456789', 'Housekeeping', 'Unskilled', 'Floor care, Pantry', '3', '', 'Telugu', 'Contract', '15/06/2026', 'Available', '', '', '', '', '', '500', '620', 'Day', '',
    '', '', '', '', '', '', '', 'Applied', '', '', '31/03/2027', '', '', '']];

  const lower = (v) => String(v == null ? '' : v).trim().toLowerCase();
  const list = () => Store.list('manpower');
  const mayW = () => Companies.mayWrite('manpower');
  const statusOf = (m) => STATUS.some(s => s[0] === m.status) ? m.status : 'available';
  const statusName = (k) => (STATUS.find(s => s[0] === k) || STATUS[0])[1];
  const skillsOf = (m) => (Array.isArray(m.skills) ? m.skills : String(m.skills || '').split(/[,;\n]/)).map(s => String(s).trim()).filter(Boolean);
  const unitName = (u) => (UNITS.find(x => x[0] === u) || UNITS[0])[1].toLowerCase();
  const unitOf = (v) => { const t = lower(v); return /^(hr|hour)/.test(t) ? 'HRS' : /^mon/.test(t) ? 'MON' : 'DAY'; };
  const todayMs = () => U.dateMs(U.today());
  const daysTo = (date) => { const ms = U.dateMs(date); return ms ? Math.round((ms - todayMs()) / 86400000) : null; };
  const customers = () => Store.list('contacts').filter(c => (c.type || 'Customer') !== 'Supplier').map(c => String(c.name || '').split('\n')[0].trim()).filter(Boolean);
  const first = (v) => String(v || '').split('\n')[0].trim();
  // The month asked for; else the one a bill is usually for: the month just ended up to the 10th, else the month running
  const monthOr = (v) => { if (/^\d{4}-\d{2}$/.test(v || '')) return v; const d = new Date(), def = new Date(d.getFullYear(), d.getMonth() - (d.getDate() <= 10 ? 1 : 0), 1); return def.getFullYear() + '-' + String(def.getMonth() + 1).padStart(2, '0'); };
  const spanOf = (ym) => { const [y, mo] = ym.split('-').map(Number); return { y, mo, a: new Date(y, mo - 1, 1).getTime(), b: new Date(y, mo, 1).getTime(), n: new Date(y, mo, 0).getDate() }; };
  // When a member was on a site: the deployment now and the ones in the history, [{ a, b, client, site }] (b: the last day; open-ended: Infinity)
  const spans = (m) => { const out = [], d = m.deploy || {}; if (statusOf(m) === 'deployed') out.push({ a: U.dateMs(d.from) || 0, b: U.dateMs(d.till) || Infinity, client: d.client || '', site: d.site || '' }); (Array.isArray(m.history) ? m.history : []).forEach(h => { if (h) out.push({ a: U.dateMs(h.from) || 0, b: U.dateMs(h.to) || Infinity, client: h.client || '', site: h.site || '' }); }); return out; };
  const blank = () => ({ code: '', name: '', gender: '', dob: '', father: '', phone: '', address: '', emergency: '', trade: '', category: '', skills: [], experience: '', education: '', languages: '', certs: [], engagement: ENGAGE[0], doj: U.today(), endsOn: '',
    status: 'available', deploy: { client: '', site: '', from: '', till: '', shift: '' }, history: [], payRate: '', billRate: '', unit: 'DAY', otRate: '', aadhaar: '', pan: '', uan: '', esiNo: '', bankName: '', bankAccount: '', bankIfsc: '', pv: PV[0], pvTill: '', medicalTill: '', notes: '' });
  const full = (m) => { const o = Object.assign(blank(), m); o.deploy = Object.assign(blank().deploy, m && m.deploy); o.skills = skillsOf(o); o.certs = Array.isArray(o.certs) ? o.certs : []; o.history = Array.isArray(o.history) ? o.history : []; return o; };

  const Manpower = {
    CATS, ENGAGE, STATUS, COLUMNS,
    // Every member, by code then name; without the inactive ones unless asked
    members(all) { return list().map(full).filter(m => all || statusOf(m) !== 'inactive').sort((a, b) => String(a.code).localeCompare(String(b.code), undefined, { numeric: true }) || String(a.name).localeCompare(String(b.name))); },
    nextCode() { let max = 0; list().forEach(x => { const m = /(\d+)$/.exec(x.code || ''); if (m) max = Math.max(max, +m[1]); }); return 'MP' + String(max + 1).padStart(3, '0'); },
    skillsOf, statusOf,
    // Every skill and trade on the roster, as typed the first time
    allSkills() { const seen = new Map(); list().forEach(m => skillsOf(m).concat(m.trade ? [m.trade] : []).forEach(s => { if (!seen.has(lower(s))) seen.set(lower(s), s); })); return Array.from(seen.values()).sort((a, b) => a.localeCompare(b)); },
    /* What is wrong with the papers of a member: [{ what, when, state }] with state 'expired', 'soon' (within 60 days)
       or 'missing'. An inactive member is not chased. */
    papers(m) {
      const out = []; if (statusOf(m) === 'inactive') return out;
      const due = (what, date) => { const d = daysTo(date); if (d == null) return; if (d < 0) out.push({ what, when: date, state: 'expired' }); else if (d <= SOON_DAYS) out.push({ what, when: date, state: 'soon' }); };
      if (m.pv !== 'Verified') out.push({ what: 'Police verification ' + (m.pv === 'Applied' ? 'applied, not received' : 'not done'), when: '', state: 'missing' }); else due('Police verification', m.pvTill);
      due('Medical fitness', m.medicalTill); due('Engagement', m.endsOn);
      (m.certs || []).forEach(c => { if (c && c.name) due(c.name, c.till); });
      if (statusOf(m) === 'deployed') due('Deployment at ' + (m.deploy.client || m.deploy.site || 'the site'), m.deploy.till);
      if (!String(m.aadhaar || '').trim()) out.push({ what: 'Aadhaar not on record', when: '', state: 'missing' });
      if (!String(m.bankAccount || '').trim()) out.push({ what: 'Bank account not on record', when: '', state: 'missing' });
      return out;
    },
    // What the invoice's staff sheet takes for a name: the code, the trade, and the bill rate with its unit and the OT rate
    billing() { return this.members().filter(m => String(m.name).trim()).map(m => ({ id: m.id, name: String(m.name).trim(), empId: m.code || '', designation: m.trade || '', uqc: m.unit || 'DAY', rate: num(m.billRate) > 0 ? num(m.billRate) : '', pay: num(m.payRate) > 0 ? num(m.payRate) : '', otRate: num(m.otRate) > 0 ? num(m.otRate) : '', client: m.deploy.client || '', site: m.deploy.site || '', status: statusOf(m), category: m.category || '' })); },

    // ------------------------------------------------------------ the invoice of a client for a month
    // Every client the roster knows: where people are deployed now, were before, or have days entered
    clients() {
      const seen = new Map(), add = (c) => { c = String(c || '').trim(); if (c && !seen.has(lower(c))) seen.set(lower(c), c); };
      list().map(full).forEach(m => { if (statusOf(m) === 'deployed') add(m.deploy.client); (m.history || []).forEach(h => add(h && h.client)); Object.keys(m.work || {}).forEach(k => add(m.work[k] && m.work[k].client)); });
      return Array.from(seen.values()).sort((a, b) => a.localeCompare(b));
    },
    /* What the invoice of a client for a month bills, a person a line: { client, ym, source, site, lines: [{ name, empId,
       designation, uqc, qty, rate, ot, otRate }], missing: [names] }. source is where the quantities come from:
         'work'  the workings: the Days Worked sheet of the month (days, hours or months, overtime hours, and the bill
                 rate the month was saved at), for the members whose sheet names the client;
         'att'   the attendance: the days marked for the members who were at the client in the month, at the bill rate
                 on the roster (a rate per hour takes 8 hours a day worked, a rate per month the paid days of the month).
       missing names the members at the client with nothing to bill from that source.
       basis 'salary' bills the cost of each person's month instead of days at a bill rate: a line then carries gross
       (the pay rate of the roster as a month's salary: a rate per day or hour over mdays) and the days present as its
       quantity; the amount is the pro-rata CTC of U.wageRow (invoice.js, staffSync). mdays: the days a full salary
       is for (the days of the month unless given). */
    billLines(client, month, source, basis, mdays) {
      const now = new Date(), ym = /^\d{4}-\d{2}$/.test(month || '') ? month : now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
      const k = lower(client), [y, mo] = ym.split('-').map(Number), a = new Date(y, mo - 1, 1).getTime(), b = new Date(y, mo, 1).getTime(), inMonth = new Date(y, mo, 0).getDate();
      const src = source === 'att' ? 'att' : 'work', lines = [], missing = [], sites = new Set();
      const sal = basis === 'salary', md = sal && num(mdays) > 0 ? num(mdays) : inMonth;
      const grossOf = (m) => { const p = num(m.payRate); return p > 0 ? U.round2(m.unit === 'MON' ? p : m.unit === 'HRS' ? p * 8 * md : p * md) : ''; };
      // The site of the member at the client in the month ('' when none is named), null when the member was not there
      const siteAt = (m) => {
        const d = m.deploy;
        if (statusOf(m) === 'deployed' && lower(d.client) === k && (!U.dateMs(d.from) || U.dateMs(d.from) < b) && (!U.dateMs(d.till) || U.dateMs(d.till) >= a)) return d.site || '';
        const h = (m.history || []).find(x => x && lower(x.client) === k && (U.dateMs(x.from) || 0) < b && (U.dateMs(x.to) || b) >= a);
        return h ? h.site || '' : null;
      };
      if (k) this.members(true).forEach(m => {
        const name = String(m.name || '').trim(); if (!name) return;
        const e = m.work && m.work[ym], inSheet = !!e && (num(e.qty) > 0 || num(e.ot) > 0) && lower(e.client) === k, site = siteAt(m), who = { name, empId: m.code || '', designation: m.trade || '' };
        if (src === 'work') {
          if (inSheet && sal) { const u = e.unit || m.unit || 'DAY'; lines.push(Object.assign(who, { uqc: 'DAY', qty: U.round2(u === 'MON' ? num(e.qty) * md : u === 'HRS' ? num(e.qty) / 8 : num(e.qty)), rate: '', ot: '', otRate: '', gross: num(e.gross) > 0 ? num(e.gross) : grossOf(m), mdays: num(e.md) > 0 && num(e.md) !== md ? num(e.md) : '' })); if (e.site) sites.add(e.site); }
          else if (inSheet) { lines.push(Object.assign(who, { uqc: e.unit || m.unit || 'DAY', qty: num(e.qty), rate: num(e.bill) || num(m.billRate) || '', ot: num(e.ot) || '', otRate: num(e.ot) > 0 ? (num(e.otBill) || num(m.otRate) || '') : '' })); if (e.site) sites.add(e.site); }
          else if (site !== null && statusOf(m) !== 'inactive') missing.push(name);
          return;
        }
        if (site === null && !inSheet) return;
        const c = this.attCount ? this.attCount(m, ym) : null;   // attCount: modreports.js
        if (!c || !c.marked) { if (statusOf(m) !== 'inactive') missing.push(name); return; }
        const unit = m.unit === 'HRS' || m.unit === 'MON' ? m.unit : 'DAY', qty = unit === 'HRS' ? c.worked * 8 : unit === 'MON' ? U.round2(c.paid / inMonth) : c.worked;
        if (sal) { if (!(c.paid > 0)) return; lines.push(Object.assign(who, { uqc: 'DAY', qty: c.paid, rate: '', ot: '', otRate: '', gross: grossOf(m) })); }   // the days present: worked, weekly offs, holidays and leave
        else {
        if (!(qty > 0)) return;   // marked absent the whole month: nothing to bill
        lines.push(Object.assign(who, { uqc: unit, qty, rate: num(m.billRate) || '', ot: '', otRate: '' }));
        }
        if (site || (inSheet && e.site)) sites.add(site || e.site);
      });
      return { client: String(client || '').trim(), ym, source: src, basis: sal ? 'salary' : 'rate', mdays: md, lines, missing, site: sites.size === 1 ? Array.from(sites)[0] : '' };
    },
    monthName(ym) { const [y, mo] = String(ym).split('-'); return ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][+mo - 1] + ' ' + y; },
    /* Generate Invoice: the client, the month, and whether the days come from the workings (Days Worked) or from the
       attendance. What will be billed is shown before the invoice is opened (invoice.js, the fromManpower route); on the
       invoice the Workings and Attendance buttons print the sheets that go with it. */
    invoiceDialog(pre) {
      pre = pre || {};
      const cl = this.clients();
      if (!cl.length) { UI.alert('Generate Invoice', 'Nobody is deployed at a client yet. Deploy the members (Members > Deploy), mark the attendance or enter the days worked, then generate the invoice of the client here.'); return; }
      const d = new Date(), def = new Date(d.getFullYear(), d.getMonth() - (d.getDate() <= 10 ? 1 : 0), 1), ym0 = /^\d{4}-\d{2}$/.test(pre.month || '') ? pre.month : def.getFullYear() + '-' + String(def.getMonth() + 1).padStart(2, '0');
      const c0 = cl.find(c => lower(c) === lower(pre.client)) || cl[0];
      // As the last staff invoice was made: billed on salary or at a rate, with which management fee and GST
      const last = Store.list('invoices').find(i => i.staff), lh = (last && last.staff) || {};
      // Bill by, to begin with: as the last staff invoice; else at the bill rate when the roster keeps bill rates, on salary when it does not
      const basis0 = this.defaultBasis();
      const read = (bg) => this.billLines(UI.val('giClient', bg), UI.val('giMonth', bg), UI.val('giSrc', bg), UI.val('giBasis', bg), UI.val('giMd', bg));
      const bg = UI.modal({ title: 'Generate Invoice from Manpower', focus: false, wide: true,
        body: '<div class="grid2">' + UI.field('Client', UI.select('giClient', cl, c0), { req: true, span: true }) +
          UI.field('Month', UI.input('giMonth', ym0, { type: 'month' }), { req: true }) +
          UI.field('Take the days from', UI.select('giSrc', [['work', 'Workings (Days Worked sheet)'], ['att', 'Attendance']], pre.source === 'att' ? 'att' : 'work')) +
          UI.field('Bill by', UI.select('giBasis', [['salary', 'Salary: cost to company (wage sheet)'], ['rate', 'Bill rate x days or hours worked']], pre.basis || basis0), { hint: 'Salary: the pay rate of each member as a month\'s salary, for the days present, with employer PF and ESI' }) +
          '<div id="giMdBox">' + UI.field('Month days', UI.input('giMd', pre.mdays || '', { type: 'number', attrs: ' min="1" max="31" step="1"' }), { hint: 'The days a full salary is for (30, 26, 25 ...). Blank: the days of the month' }) + '<button type="button" class="link" id="giStruct" style="margin:-6px 0 8px">Salary structure: heads, PF, ESI, professional tax</button></div>' +
          UI.field('Management fee %', UI.input('giFee', pre.fee != null ? pre.fee : (lh.chargePct || ''), { type: 'number', placeholder: '0', attrs: ' min="0" max="100" step="any"' }), { hint: 'A line of its own on the invoice' }) +
          '<div class="field span"><div class="hint">The invoice has a line for each designation with the number of people and the duty performed. The people themselves go on the wage sheet (or the workings) sent with it.</div><div id="giPrev" style="margin-top:8px"></div></div></div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Create Invoice', cls: 'green', onClick: (bg) => {
          const b = read(bg);
          if (!b.lines.length) { UI.toast('Nothing to bill ' + b.client + ' for ' + this.monthName(b.ym) + ' from the ' + (b.source === 'att' ? 'attendance' : 'workings'), 5000); return false; }
          App.go('invoice', { fromManpower: '1', client: b.client, month: b.ym, source: b.source, basis: b.basis, mdays: b.basis === 'salary' ? UI.val('giMd', bg) : '', fee: UI.val('giFee', bg) });
        } }] });
      const show = () => {
        const b = read(bg), sal = b.basis === 'salary', fee = num(UI.val('giFee', bg)), gst = num(lh.gst == null || lh.gst === '' ? U.defaultRate() : lh.gst);
        $('#giMdBox', bg).style.display = sal ? '' : 'none'; $('#giMd', bg).placeholder = String(b.mdays);
        const amt = (l) => sal ? U.round2(U.wageRow(l.gross, l.mdays || b.mdays, l.qty, this.wage()).pro.ctc) : U.round2(num(l.qty) * num(l.rate) + num(l.ot) * num(l.otRate));
        // The lines of the invoice: a designation a line
        const groups = [], by = new Map();
        b.lines.forEach(l => { const d = String(l.designation || '').trim() || 'Staff Deployed', k = lower(d); let g = by.get(k); if (!g) { g = { d, n: 0, duty: 0, amount: 0, units: new Set(), rates: new Set() }; by.set(k, g); groups.push(g); } g.n++; g.duty += num(l.qty); g.amount += amt(l); g.units.add(l.uqc); g.rates.add(num(l.rate)); });
        const sub0 = U.round2(groups.reduce((t, g) => t + g.amount, 0)), feeAmt = U.round2(sub0 * fee / 100), sub = U.round2(sub0 + feeAmt), tax = U.round2(sub * gst / 100);
        const nopay = b.lines.filter(l => sal ? !(num(l.gross) > 0) : !(num(l.rate) > 0)).length;
        const where = b.source === 'att' ? 'Attendance' : 'Days Worked';
        const tr = (c) => '<tr>' + c.map((x, i) => '<td' + (i > 1 ? ' class="num"' : '') + '>' + x + '</td>').join('') + '</tr>';
        $('#giPrev', bg).innerHTML = (b.lines.length ? '<div class="tablewrap" style="max-height:38vh;overflow:auto"><table class="list" id="giLines"><thead><tr><th>S.No</th><th>Details</th><th class="num">Billing rate</th><th class="num">Quantity</th><th class="num">Duty performed</th><th class="num">Amount</th></tr></thead><tbody>' +
            groups.map((g, i) => tr([i + 1, '<b>' + esc(g.d) + '</b>', !sal && g.rates.size === 1 && [...g.rates][0] > 0 ? money([...g.rates][0]) : '', g.n, g.units.size === 1 ? U.fmtQty(U.round2(g.duty)) + ([...g.units][0] === 'DAY' ? '' : ' ' + unitName([...g.units][0]) + 's') : '', money(U.round2(g.amount))])).join('') +
            (feeAmt > 0 ? tr([groups.length + 1, '<b>Management Fee</b>', '', '', U.fmtQty(fee) + '%', money(feeAmt)]) : '') +
            tr(['', '<b>Sub total</b>', '', '', '', '<b>' + money(sub) + '</b>']) + tr(['', 'GST @ ' + U.fmtQty(gst) + '%', '', '', '', money(tax)]) + tr(['', '<b>Total invoice amount</b>', '', '', '', '<b>' + money(U.round2(sub + tax)) + '</b>']) +
            '</tbody></table></div><div class="bold" style="margin-top:6px">' + b.lines.length + ' people on the ' + (sal ? 'wage sheet' : 'workings') + (sal ? ' · a full salary is for ' + b.mdays + ' days' : '') + '</div>'
            : '<div class="empty">Nothing to bill ' + esc(b.client) + ' for ' + esc(this.monthName(b.ym)) + ' from the ' + (b.source === 'att' ? 'attendance' : 'workings') + '. ' + (b.source === 'att' ? 'Mark the month under Attendance, or take the days from the workings.' : 'Enter the month under Days Worked (Fill from attendance does it in one go), or take the days from the attendance.') + '</div>') +
          (this.billed(b.client, b.ym).length ? '<div class="hint red" id="giBilled"><b>Already billed:</b> ' + esc(b.client) + ' has invoice ' + esc(this.billed(b.client, b.ym).map(i => i.no).join(', ')) + ' for ' + esc(this.monthName(b.ym)) + '. Another invoice bills the month twice.</div>' : '') +
          (b.missing.length && b.lines.length ? '<div class="hint red">Not on the invoice, nothing under ' + where + ' for the month: ' + esc(b.missing.join(', ')) + '</div>' : '') +
          (nopay ? '<div class="hint red">' + nopay + (sal ? ' without a pay rate: enter the monthly salary on the invoice, or the pay rate on the member first.' : ' without a bill rate: enter it on the invoice, or on the member first.') + '</div>' : '');
      };
      ['giClient', 'giMonth', 'giSrc', 'giBasis'].forEach(id => { $('#' + id, bg).addEventListener('change', show); });
      ['giMd', 'giFee'].forEach(id => { $('#' + id, bg).addEventListener('input', show); });
      if ($('#giStruct', bg)) $('#giStruct', bg).onclick = (e) => { e.preventDefault(); this.wageDialog(() => show()); };
      show();
    },
    // The staff lines of an invoice (not the PF / ESI / service charge lines worked out from them)
    staffLines(inv) { return ((inv && inv.items) || []).filter(it => it.staff && !it.auto && String(it.desc || '').trim()); },
    invoiceSub(inv) { const s = inv.staff || {}; return [String((inv.buyer && inv.buyer.name) || '').split('\n')[0].trim(), s.from && s.to ? s.from + ' to ' + s.to : '', s.site ? 'Site: ' + s.site : '', inv.no ? 'Invoice ' + inv.no : ''].filter(Boolean).join(' · '); },
    /* The workings of a staff invoice, to send with it: a person a line with the days (or hours, months) worked, the
       rate, the wages, the overtime and the amount, then the charges on top, as they stand on the invoice. */
    printWorkings(inv) {
      const ls = this.staffLines(inv);
      if (!ls.length) { UI.toast('There is nobody on the staff sheet yet'); return; }
      if (inv.staff && inv.staff.basis === 'salary') return this.printWageSheet(inv);
      const n2 = (v) => U.indianNumber ? U.indianNumber(v) : U.round2(v).toFixed(2);
      let total = 0, wagesAll = 0, otAll = 0;
      const rows = ls.map((it, i) => { const wages = U.round2(num(it.qty) * num(it.rate)), ot = U.round2(num(it.staff.ot) * num(it.staff.otRate)); wagesAll += wages; otAll += ot; total += wages + ot;
        return [i + 1, it.desc, it.staff.empId || '', it.staff.designation || '', U.fmtQty(num(it.qty)) + ' ' + unitName(it.uqc) + (num(it.qty) === 1 ? '' : 's'), n2(num(it.rate)), n2(wages), num(it.staff.ot) > 0 ? U.fmtQty(num(it.staff.ot)) : '', num(it.staff.ot) > 0 ? n2(num(it.staff.otRate)) : '', ot ? n2(ot) : '', n2(wages + ot)]; });
      const bold = [rows.length];
      rows.push(['', 'Wages and overtime', '', '', '', '', n2(wagesAll), '', '', otAll ? n2(otAll) : '', n2(total)]);
      ((inv && inv.items) || []).filter(it => it.auto).forEach(it => { const v = U.round2(num(it.qty) * num(it.rate)); total += v; rows.push(['', it.desc, '', '', '', '', '', '', '', '', n2(v)]); });
      // Without overtime the wages are the amount: the overtime columns, and Wages beside Amount, are left out
      const cut = (r) => otAll ? r : r.filter((x, i) => i < 6 || i > 9);
      if (!otAll) rows[bold[0]][1] = 'Wages';
      UI.pdf('Workings', this.invoiceSub(inv), cut(['Sl', 'Name', 'Emp ID', 'Designation', 'Worked', 'Rate', 'Wages', 'OT hours', 'OT rate', 'OT amount', 'Amount']), rows.map(cut),
        { right: otAll ? [5, 6, 7, 8, 9, 10] : [5, 6], bold, total: cut(['', 'Value before GST', '', '', '', '', '', '', '', '', n2(U.round2(total))]) });
    },
    // ---- the salary structure of the company
    // What a new invoice billed on salary is worked out with (Settings record, `wage`); the usual figures until changed
    wage() { return U.wageNorm((global.Settings ? Settings.doc() : {}).wage); },
    /* Salary Structure: the heads of a salary as percentages of it (they come to 100), the employer's and the employee's
       PF and ESI as percentages of the basic, and the slabs of professional tax. Kept for the company; the owner or
       an admin changes it. An invoice already saved keeps the structure it was made with. done(w) after a save. */
    wageDialog(done) {
      const w = this.wage(), edit = !global.Settings || Settings.mayEdit(), std = U.wageNorm({});
      const n = (id, v) => UI.input(id, v, { type: 'number', attrs: ' min="0" step="any"' + (edit ? '' : ' disabled') });
      const slabs = w.pt.concat([['', ''], ['', ''], ['', '']]).slice(0, Math.max(3, w.pt.length + 1));
      const bg = UI.modal({ title: 'Salary Structure', focus: false,
        body: (edit ? '' : '<div class="hint" style="margin-bottom:8px">Only the owner or an admin changes the salary structure.</div>') +
          '<div class="section-title" style="margin-top:0">Salary heads, % of the monthly salary</div><div class="grid4 keep2">' + UI.field('Basic %', n('wsBasic', w.basic)) + UI.field('HRA %', n('wsHra', w.hra)) + UI.field('Conveyance %', n('wsConv', w.conv)) + UI.field('Special %', n('wsSpl', w.spl)) + '</div>' +
          '<div class="hint" id="wsSum"></div>' +
          '<div class="section-title">PF and ESI, % of the basic</div><div class="grid4 keep2">' + UI.field('PF - employer %', n('wsPfEr', w.pfEr)) + UI.field('ESI - employer %', n('wsEsiEr', w.esiEr)) + UI.field('PF - employee %', n('wsPfEe', w.pfEe)) + UI.field('ESI - employee %', n('wsEsiEe', w.esiEe)) + '</div>' +
          '<div class="hint">The employer\'s PF and ESI are billed to the client with the salary. The employee\'s come off the net pay on the wage sheet.</div>' +
          '<div class="section-title">Professional tax a month</div><div id="wsPt">' + slabs.map((x, i) => '<div class="grid2 keep2" style="margin-bottom:6px">' + UI.field(i ? '' : 'Earnings above', n('wsPa' + i, x[0])) + UI.field(i ? '' : 'Tax', n('wsPv' + i, x[1])) + '</div>').join('') + '</div>' +
          '<div class="hint">The tax of the highest slab the month\'s earnings are above; none at or below the lowest. Leave a row blank to drop it. The slabs differ from state to state.</div>' +
          '<div class="hint">A change is used for the invoices made from now on. An invoice already saved keeps the structure it was made with.</div>',
        buttons: [{ label: edit ? 'Cancel' : 'Close', cls: 'outline' }].concat(edit ? [{ label: 'Usual figures', cls: 'outline', onClick: (bg) => {
            [['wsBasic', std.basic], ['wsHra', std.hra], ['wsConv', std.conv], ['wsSpl', std.spl], ['wsPfEr', std.pfEr], ['wsEsiEr', std.esiEr], ['wsPfEe', std.pfEe], ['wsEsiEe', std.esiEe]].forEach(([id, v]) => { $('#' + id, bg).value = v; });
            slabs.forEach((x, i) => { $('#wsPa' + i, bg).value = std.pt[i] ? std.pt[i][0] : ''; $('#wsPv' + i, bg).value = std.pt[i] ? std.pt[i][1] : ''; });
            sum(); return false; } },
          { label: 'Save', cls: 'green', onClick: (bg) => {
            const v = (id) => UI.val(id, bg), bad = (m, id) => { UI.toast(m, 5000); if (id && $('#' + id, bg)) $('#' + id, bg).focus(); return false; };
            const out = {};
            for (const [k, id, t] of [['basic', 'wsBasic', 'Basic'], ['hra', 'wsHra', 'HRA'], ['conv', 'wsConv', 'Conveyance'], ['spl', 'wsSpl', 'Special'], ['pfEr', 'wsPfEr', 'PF - employer'], ['esiEr', 'wsEsiEr', 'ESI - employer'], ['pfEe', 'wsPfEe', 'PF - employee'], ['esiEe', 'wsEsiEe', 'ESI - employee']]) {
              if (v(id) === '' || !isFinite(+v(id)) || +v(id) < 0 || +v(id) > 100) return bad(t + ' % is a number from 0 to 100', id);
              out[k] = +v(id);
            }
            if (Math.abs(out.basic + out.hra + out.conv + out.spl - 100) > 0.005) return bad('Basic, HRA, Conveyance and Special come to ' + U.fmtQty(U.round2(out.basic + out.hra + out.conv + out.spl)) + '%: they have to come to 100%', 'wsBasic');
            out.pt = [];
            for (let i = 0; i < slabs.length; i++) { const a = v('wsPa' + i), t = v('wsPv' + i); if (a === '' && t === '') continue;
              if (a === '' || t === '' || !(+a >= 0) || !(+t > 0)) return bad('A slab of professional tax needs the earnings it starts above and its tax', 'wsPa' + i);
              if (out.pt.some(x => x[0] === +a)) return bad('Two slabs start above ' + a, 'wsPa' + i);
              out.pt.push([+a, +t]); }
            const w2 = U.wageNorm(out), same = JSON.stringify(w2) === JSON.stringify(std);
            if (global.Settings && Settings.save({ wage: same ? undefined : w2 }) === false) return false;
            UI.toast('Salary structure saved', 3000, 'ok');
            if (done) done(w2);
          } }] : []) });
      const sum = () => { const t = ['wsBasic', 'wsHra', 'wsConv', 'wsSpl'].reduce((s2, id) => s2 + num(UI.val(id, bg)), 0); $('#wsSum', bg).innerHTML = 'Together ' + U.fmtQty(U.round2(t)) + '%' + (Math.abs(t - 100) > 0.005 ? ' <span class="pill warn">must be 100%</span>' : ''); };
      ['wsBasic', 'wsHra', 'wsConv', 'wsSpl'].forEach(id => $('#' + id, bg).addEventListener('input', sum));
      sum();
    },
    // ---- the wage sheet of an invoice billed on salary
    wageMonth(inv) { const s = (inv && inv.staff) || {}, d = new Date(U.dateMs(s.from) || U.dateMs(inv && inv.date) || Date.now()); return ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()] + ' ' + d.getFullYear(); },
    wageMonthDays(inv, it) { const h = inv.staff || {}; if (num(it.staff.mdays) > 0) return num(it.staff.mdays); if (num(h.mdays) > 0) return num(h.mdays); const d = new Date(U.dateMs(h.from) || Date.now()); return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); },
    // The people of the invoice by designation, each with the figures of U.wageRow
    wageGroups(inv, byTeam) {
      const groups = [], by = new Map();
      this.staffLines(inv).forEach(it => { const team = byTeam ? String(it.staff.team || '').trim() : '', d = team || String(it.staff.designation || '').trim() || 'Staff Deployed', k = lower(d); let g = by.get(k); if (!g) { g = { name: team || (U.titleCase ? U.titleCase(d) : d), rows: [] }; by.set(k, g); groups.push(g); }
        g.rows.push({ it, w: U.wageRow(it.staff.gross, this.wageMonthDays(inv, it), it.qty, (inv.staff || {}).wage) }); });
      return groups;
    },
    /* Wage Sheet (PDF): a person a line with the month days, the days present, the monthly salary, the pro-rata
       earnings, the employer's PF and ESI, the pro-rata CTC, the management fee, GST and the total. */
    printWageSheet(inv) {
      const h = inv.staff || {}, fee = num(h.chargePct), gst = num(h.gst), n2 = (v) => U.indianNumber(U.round2(v)), rows = [], bold = [], T = [0, 0, 0, 0, 0, 0, 0, 0, 0];
      let sl = 0;
      this.wageGroups(inv).forEach(g => {
        const s = [0, 0, 0, 0, 0, 0, 0, 0, 0];
        g.rows.forEach(({ it, w }) => { const f = w.pro.ctc * fee / 100, t = (w.pro.ctc + f) * gst / 100, v = [w.present, w.full.earn, w.pro.earn, w.pro.pfEr, w.pro.esiEr, w.pro.ctc, f, t, w.pro.ctc + f + t];
          v.forEach((x, i) => { s[i] += x; T[i] += x; });
          rows.push([++sl, it.staff.empId || '', it.desc, g.name, U.fmtQty(w.mdays), U.fmtQty(w.present)].concat(v.slice(1).map(n2))); });
        bold.push(rows.length); rows.push(['', '', g.name + ' (' + g.rows.length + ')', '', '', U.fmtQty(U.round2(s[0]))].concat(s.slice(1).map(n2)));
      });
      UI.pdf('Wage Sheet', this.invoiceSub(inv), ['Sl', 'Emp ID', 'Candidate Name', 'Designation', 'Month Days', 'Days Present', 'Monthly Salary', 'Pro-rata Earnings', 'PF - ER', 'ESI - ER', 'Pro-rata CTC', 'Mgmt Fee ' + U.fmtQty(fee) + '%', 'GST ' + U.fmtQty(gst) + '%', 'Total Invoice'], rows,
        { right: [4, 5, 6, 7, 8, 9, 10, 11, 12, 13], bold, total: ['', '', 'Total (' + sl + ' people)', '', '', U.fmtQty(U.round2(T[0]))].concat(T.slice(1).map(n2)) });
    },
    /* Wage Sheet (Excel): a workbook named "<client> Wage Sheet <Mon YYYY>.xlsx". Its first sheet is the invoice (a
       line a designation, the management fee, the tax and the total); then a sheet for each designation with a
       person a row: the full salary by its heads, the employer's and the employee's PF and ESI, professional tax and
       the net pay; the same pro-rata for the days present; the management fee, GST and the total invoice. The
       figures are formulas, as in the sheet an agency sends its client, so the client can follow them. */
    wageBook(inv, peopleOnly) {
      const h = inv.staff || {}, W = U.wageNorm(h.wage), fee = num(h.chargePct), gst = num(h.gst), month = this.wageMonth(inv), c = Store.company(), t = inv.totals || {};
      const head = (v) => ({ v, b: true, c: true, fill: true }), B = (v) => ({ v, b: true }), N = (v, f) => ({ v, f, n: true }), pc = (p) => p + '%';
      const PT = (x) => U.wagePtFormula(x, W.pt);
      const sheets = [];
      const groups = this.wageGroups(inv, peopleOnly), invRows = [], sum = (a, b) => U.round2(a + b);   // the Wage Sheet tab: a sheet a team (the designation where no team is typed)
      // ---- the invoice
      const buyer = String((inv.buyer && inv.buyer.name) || '').split('\n').map(x => x.trim()).filter(Boolean);
      const R = [[head('TAX INVOICE'), null, null, null, null, null, null], [B(c.name || ''), null, null, null, 'Invoice Date:', inv.date || ''], ['GSTIN: ' + (c.gstin || ''), null, null, null, 'Invoice No:', inv.no || ''],
        [String(c.address || '').replace(/\s*\n\s*/g, ', '), null, null, null, 'Service Period:', (h.from || '') + (h.to ? ' to ' + h.to : '')], [c.email ? 'E-mail: ' + c.email : '', null, null, null, 'Place of Supply:', h.site || String((inv.buyer && inv.buyer.state) || '')],
        [c.phone ? 'Ph: ' + c.phone : '', null, null, null, 'PO No:', (inv.other && inv.other.orderNo) || ''], [B('Billing Address:'), null, null, null, B('Shipping Address:')],
        [buyer.join(', '), null, null, null, (inv.sameShip || !inv.consignee ? buyer : String(inv.consignee.name || '').split('\n').map(x => x.trim()).filter(Boolean)).join(', ')],
        ['GSTIN: ' + ((inv.buyer && inv.buyer.gstin) || ''), null, null, null, 'State: ' + ((inv.buyer && inv.buyer.state) || '')],
        [head('S.No'), head('Details'), head('HSN/SAC'), head('Billing Rates'), head('Quantity'), head('Duty Performed'), head('Amount')]];
      const first = R.length + 1;
      groups.forEach((g, i) => { R.push([i + 1, g.name, h.sac || '', null, g.rows.length, U.round2(g.rows.reduce((s, r) => s + r.w.present, 0)), N(U.round2(g.rows.reduce((s, r) => s + r.it.taxable, 0)))]); });
      const lastLine = R.length;
      if (fee > 0) R.push([groups.length + 1, 'Management Fee', null, null, null, pc(fee), N(U.round2(groups.reduce((s, g) => s + g.rows.reduce((q, r) => q + r.it.taxable, 0), 0) * fee / 100), 'ROUND(SUM(G' + first + ':G' + lastLine + ')*' + fee + '%,2)')]);
      const endLine = R.length, sub = R.length + 1;
      R.push([null, null, null, null, B('Sub Total'), null, N(num(t.taxable), 'SUM(G' + first + ':G' + endLine + ')')]);
      if (t.intra) { R.push([null, null, null, null, 'CGST @ ' + gst / 2 + '%', null, N(num(t.cgst), 'ROUND(G' + sub + '*' + gst / 2 + '%,2)')]); R.push([null, null, null, null, 'SGST @ ' + gst / 2 + '%', null, N(num(t.sgst), 'ROUND(G' + sub + '*' + gst / 2 + '%,2)')]); }
      else R.push([null, null, null, null, 'IGST @ ' + gst + '%', null, N(num(t.igst), 'ROUND(G' + sub + '*' + gst + '%,2)')]);
      R.push([null, null, null, null, B('Total Invoice Amount'), null, { v: num(t.grand), f: 'SUM(G' + sub + ':G' + R.length + ')', n: true, b: true }]);
      R.push(['Amount In Words: ' + (t.words || '')]);
      if (c.bankName || c.bankAccountNo) { R.push([B('Bank Details')]); R.push(['Bank Name: ' + (c.bankName || '')]); R.push(['Account No: ' + (c.bankAccountNo || '')]); R.push(['Branch: ' + (c.bankBranch || '')]); R.push(['IFSC Code: ' + (c.bankIfsc || '')]); }
      sheets.push({ name: 'Invoice ' + month, cols: [7, 30, 11, 13, 22, 16, 16], merges: ['A1:G1'], rows: R });
      // ---- a sheet a designation
      const COLS = ['S.NO', 'EMP ID', 'Candidate Names', 'Month Days', 'Total day present', 'Basic', 'HRA', 'Conveyance', 'Special', 'Total Earnings', 'PF - ER', 'ESI - ER', 'Gross CTC', 'PF - EE', 'ESI - EE', 'PT', 'Net Pay',
        'Basic', 'HRA', 'Conveyance', 'Special', 'Total Earnings', 'PF - ER', 'ESI - ER', 'Pro-Rata CTC', 'PF - EE', 'ESI - EE', 'PT - EE', 'Pro Rata Net Salary (In-Hand)', 'Service Charges', 'Pro-Rata CTC + Service charges', 'GST', 'Total Invoice'];
      groups.forEach(g => {
        const rows = [[null, null, null, null, null, head('Full Salary')].concat(new Array(11).fill(null), [head('Pro-Rata Salary')], new Array(11).fill(null), [head('Billing'), null, null, null]), COLS.map(head)];
        g.rows.forEach(({ it, w }, i) => { const r = i + 3, f = w.full, p = w.pro, sc = p.ctc * fee / 100, tx = (p.ctc + sc) * gst / 100;
          rows.push([i + 1, it.staff.empId || '', it.desc, w.mdays, w.present,
            N(f.basic, 'J' + r + '*' + pc(W.basic)), N(f.hra, 'J' + r + '*' + pc(W.hra)), N(f.conv, 'J' + r + '*' + pc(W.conv)), N(f.spl, 'J' + r + '*' + pc(W.spl)), { v: f.earn, n: true },
            N(f.pfEr, 'F' + r + '*' + pc(W.pfEr)), N(f.esiEr, 'F' + r + '*' + pc(W.esiEr)), N(f.ctc, 'SUM(J' + r + ':L' + r + ')'), N(f.pfEe, 'F' + r + '*' + pc(W.pfEe)), N(f.esiEe, 'F' + r + '*' + pc(W.esiEe)), N(f.pt, PT('J' + r)), N(f.net, 'J' + r + '-SUM(N' + r + ':P' + r + ')'),
            N(p.basic, 'F' + r + '/$D' + r + '*$E' + r), N(p.hra, 'G' + r + '/$D' + r + '*$E' + r), N(p.conv, 'H' + r + '/$D' + r + '*$E' + r), N(p.spl, 'I' + r + '/$D' + r + '*$E' + r), N(p.earn, 'SUM(R' + r + ':U' + r + ')'),
            N(p.pfEr, 'R' + r + '*' + pc(W.pfEr)), N(p.esiEr, 'R' + r + '*' + pc(W.esiEr)), N(p.ctc, 'SUM(V' + r + ':X' + r + ')'), N(p.pfEe, 'R' + r + '*' + pc(W.pfEe)), N(p.esiEe, 'R' + r + '*' + pc(W.esiEe)), N(p.pt, PT('V' + r)), N(p.net, 'V' + r + '-SUM(Z' + r + ':AB' + r + ')'),
            N(sc, 'Y' + r + '*' + pc(fee)), N(p.ctc + sc, 'Y' + r + '+AD' + r), N(tx, 'AE' + r + '*' + pc(gst)), N(p.ctc + sc + tx, 'AE' + r + '+AF' + r)]); });
        const lastR = g.rows.length + 2, tot = [null, null, B('Total')];
        for (let ci = 3; ci < COLS.length; ci++) { const L = (() => { let s2 = '', i = ci + 1; for (; i > 0; i = Math.floor((i - 1) / 26)) s2 = String.fromCharCode(65 + (i - 1) % 26) + s2; return s2; })(); tot.push({ f: 'SUM(' + L + '3:' + L + lastR + ')', b: true, n: ci > 4 }); }
        rows.push(tot);
        sheets.push({ name: g.name + ' ' + month, cols: [6, 11, 28, 8, 9].concat(new Array(COLS.length - 5).fill(12)), merges: ['F1:Q1', 'R1:AC1', 'AD1:AG1'], rows });
      });
      return peopleOnly ? sheets.slice(1) : sheets;
    },
    wageFile(inv) { const who = String((inv.buyer && inv.buyer.name) || 'Client').split('\n')[0].replace(/[\\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim() || 'Client'; return who + ' Wage Sheet ' + this.wageMonth(inv) + '.xlsx'; },
    wageSheet(inv) {
      if (!this.staffLines(inv).length) { UI.toast('There is nobody on the wage sheet yet'); return; }
      if (!(inv.staff && inv.staff.basis === 'salary')) { UI.toast('The wage sheet is for an invoice billed on salary (Bill By: Salary)'); return; }
      UI.download(this.wageFile(inv), U.xlsx(this.wageBook(inv)), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      UI.toast(this.wageFile(inv) + ' downloaded', 4000, 'ok');
    },
    /* The attendance of the people on a staff invoice for the month of its period, to send with it: a column a day,
       then the days present, half days, absent, weekly offs, holidays, leave and the days worked (modreports.js). */
    printAttendance(inv) {
      const ls = this.staffLines(inv), s = (inv && inv.staff) || {}, t = U.dateMs(s.from) || U.dateMs(inv && inv.date) || Date.now(), d = new Date(t), ym = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
      if (!ls.length) { UI.toast('There is nobody on the staff sheet yet'); return; }
      if (!this.marksOf) { UI.toast('The attendance is not available here'); return; }
      const all = this.members(true), n = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(), rows = [], none = [];
      ls.forEach(it => {
        const m = all.find(x => it.staff.empId && lower(x.code) === lower(it.staff.empId)) || all.find(x => lower(x.name) === lower(it.desc));
        const c = m ? this.attCount(m, ym) : null;
        if (!m || !c.marked) { none.push(it.desc); return; }
        rows.push([m.code || '', m.name, m.trade || ''].concat(this.marksOf(m, ym).split('').map(x => this.markLabel(x)), [c.P, c.D, c.A, c.W, c.O, c.L, U.fmtQty(c.worked)]));
      });
      if (!rows.length) { UI.toast('No attendance is marked for ' + this.monthName(ym) + ' for the people on this invoice. Mark it under Manpower > Attendance.', 6000); return; }
      if (none.length) UI.toast('No attendance marked for: ' + none.join(', '), 6000);
      UI.pdf('Attendance ' + this.monthName(ym), this.invoiceSub(inv) + ' · P present, HD half day, A absent, WO weekly off, H holiday, L leave',
        ['Code', 'Name', 'Designation'].concat(Array.from({ length: n }, (_, i) => String(i + 1)), ['P', 'HD', 'A', 'WO', 'H', 'L', 'Worked']), rows, { right: [n + 3, n + 4, n + 5, n + 6, n + 7, n + 8, n + 9] });
    },

    // ------------------------------------------------------------ the Wage Sheet tab
    /* The wage sheet of a client for a month, on the screen as an agency keeps it in Excel: a person a row with the
       month days, the days present and the monthly salary typed in, and everything else worked out beside them: the
       full salary by its heads, PF and ESI of employer and employee, professional tax, net pay; the same pro-rata
       for the days present; the service charge, GST and the total invoice. Save keeps the days and the salary as the
       month's entry of each member (work[ym]: qty in days, gross, md), which Days Worked, the reports and Generate
       Invoice read. Download Excel writes the same columns as formulas (wageBook). */
    WAGE_COLS: [['basic', 'Basic'], ['hra', 'HRA'], ['conv', 'Conveyance'], ['spl', 'Special'], ['earn', 'Total Earnings'], ['pfEr', 'PF - ER'], ['esiEr', 'ESI - ER'], ['ctc', 'Gross CTC'], ['pfEe', 'PF - EE'], ['esiEe', 'ESI - EE'], ['pt', 'PT'], ['net', 'Net Pay']],
    // The people of a client in a month: deployed there in the month, or with the month entered for the client
    wagePeople(client, ym) {
      const k = lower(client), [y, mo] = ym.split('-').map(Number), a = new Date(y, mo - 1, 1).getTime(), b = new Date(y, mo, 1).getTime();
      return this.members(true).filter(m => {
        if (!String(m.name || '').trim()) return false;
        const e = m.work && m.work[ym], d = m.deploy || {};
        if (e && lower(e.client) === k && (num(e.qty) > 0 || num(e.ot) > 0)) return true;
        if (statusOf(m) === 'inactive') return false;
        if (statusOf(m) === 'deployed' && lower(d.client) === k && (!U.dateMs(d.from) || U.dateMs(d.from) < b) && (!U.dateMs(d.till) || U.dateMs(d.till) >= a)) return true;
        return (m.history || []).some(x => x && lower(x.client) === k && (U.dateMs(x.from) || 0) < b && (U.dateMs(x.to) || b) >= a);
      });
    },
    wageState(p) {
      const cl = this.clients(), d = new Date(), def = new Date(d.getFullYear(), d.getMonth() - (d.getDate() <= 10 ? 1 : 0), 1);
      // A customer nobody is deployed at yet can be chosen too: the people are typed into the sheet
      Store.list('contacts').filter(c => (c.type || 'Customer') === 'Customer').map(c => String(c.name || '').split('\n')[0].trim()).filter(Boolean).sort((a, b) => a.localeCompare(b)).forEach(c => { if (!cl.some(x => lower(x) === lower(c))) cl.push(c); });
      const ym = /^[0-9]{4}-[0-9]{2}$/.test(p.month || '') ? p.month : def.getFullYear() + '-' + String(def.getMonth() + 1).padStart(2, '0');
      const client = cl.find(c => lower(c) === lower(p.client)) || cl[0] || '', [y, mo] = ym.split('-').map(Number), inMonth = new Date(y, mo, 0).getDate();
      const people = client ? this.wagePeople(client, ym) : [], kept = people.map(m => m.work && m.work[ym]).find(e => e && lower(e.client) === lower(client) && num(e.md) > 0);
      const last = Store.list('invoices').find(i => i.staff && i.staff.basis === 'salary'), lh = (last && last.staff) || {};
      let mem = {}; try { mem = JSON.parse(localStorage.getItem('blitzbook.wagesheet') || '{}') || {}; } catch (e) { mem = {}; }
      const pick = (...v) => { const x = v.find(z => z !== undefined && z !== null && z !== ''); return x === undefined ? '' : x; };
      return { cl, client, ym, inMonth, people, md: num(pick(p.md, kept && kept.md, inMonth)) || inMonth, fee: pick(p.fee, mem.fee, lh.chargePct), gst: pick(p.gst, mem.gst, lh.gst, U.defaultRate()) };
    },
    wageTab(p, w) {
      const s = this.wageState(p), dis = w ? '' : ' disabled', C = this.WAGE_COLS;
      if (!s.cl.length) return '<div class="empty">There is no client yet. Add the client as a customer (Sales > Customers); it can then be chosen here and its people typed into the sheet.</div>';
      const md0 = (m) => { const u = m.unit, pr = num(m.payRate); return pr > 0 ? U.round2(u === 'MON' ? pr : u === 'HRS' ? pr * 8 * s.md : pr * s.md) : ''; };
      const th = (x, cls) => '<th class="num' + (cls ? ' ' + cls : '') + '">' + x + '</th>';
      const teams = new Set();
      const rows = s.people.map((m, i) => {
        const e = (m.work && m.work[s.ym]) || null, mine = e && lower(e.client) === lower(s.client);
        const md = mine && num(e.md) > 0 ? num(e.md) : s.md, d = m.deploy || {}, team = (mine && e.site) || (lower(d.client) === lower(s.client) ? d.site || '' : '');
        if (team) teams.add(team);
        const days = mine && num(e.qty) > 0 ? (e.unit === 'MON' ? U.round2(num(e.qty) * md) : e.unit === 'HRS' ? U.round2(num(e.qty) / 8) : num(e.qty)) : '';
        const gross = mine && num(e.gross) > 0 ? num(e.gross) : md0(m);
        return '<tr data-id="' + esc(m.id) + '"><td>' + (i + 1) + '</td><td>' + esc(m.code || '') + '</td><td class="left"><b>' + esc(m.name) + '</b><div class="small muted">' + esc(m.trade || '') + '</div></td><td><input data-w="team" list="wsTeams" value="' + esc(team) + '" placeholder="Team" style="width:130px;min-height:32px"' + dis + '></td>' + this.wageCells(days, gross, dis, md);
      }).join('');
      const pro = C.map(c => c[0] === 'ctc' ? 'Pro-Rata CTC' : c[0] === 'net' ? 'Pro-Rata Net Salary' : c[1]);
      return '<div class="btnrow" style="align-items:flex-end;flex-wrap:wrap;gap:10px">' +
          '<label class="small">Client<br>' + UI.select('wsClient', s.cl, s.client) + '</label>' +
          '<label class="small">Month<br><input type="month" id="wsMonth" value="' + s.ym + '" style="width:auto"></label>' +
          '<label class="small">Month days<br><input type="number" id="wsMd" min="1" max="31" step="1" value="' + s.md + '" style="width:84px;min-height:34px"' + dis + '></label>' +
          '<label class="small">Service charge %<br><input type="number" id="wsFee" min="0" max="100" step="any" value="' + esc(String(s.fee)) + '" placeholder="0" style="width:104px;min-height:34px"></label>' +
          '<label class="small">GST %<br><input type="number" id="wsGst" min="0" max="100" step="any" value="' + esc(String(s.gst)) + '" style="width:84px;min-height:34px"></label>' +
          (w ? '<button class="btn sm outline" id="wsAdd" title="A new row to type a person into: the name, the employee ID and the designation">+ Add person</button>' : '') +
          (w ? '<button class="btn sm outline" id="wsAll" title="Fills the month days as the days present where nothing is typed yet">All present</button><button class="btn sm green" id="wsSave">Save</button>' : '') +
          '<button class="btn sm blue" id="wsXls">Download Excel</button>' +
          (w && Companies.mayWrite('invoices') ? '<button class="btn sm outline" id="wsInv">Create Invoice</button>' : '') + '</div>' +
        '<div class="hint" style="margin:6px 0 8px">Type the <b>days present</b> and the <b>monthly salary</b> (Total Earnings) of each person. Everything else is worked out. <b>+ Add person</b> gives a row to type somebody new into. The Excel file has a sheet for each <b>team</b>. <button type="button" class="link" id="wsStruct">Salary structure: heads, PF, ESI, professional tax</button><datalist id="wsTeams">' + Array.from(teams).sort().map(x => '<option value="' + esc(x) + '">').join('') + '</datalist></div>' +
        (s.people.length || w ? '<div class="tablewrap ws" style="max-height:66vh;overflow:auto"><table class="list" id="wsList"><thead><tr><th colspan="6"></th><th colspan="12" style="text-align:center">Full Salary</th><th colspan="12" style="text-align:center">Pro-Rata Salary</th><th colspan="4" style="text-align:center">Billing</th></tr>' +
            '<tr><th>S.No</th><th>Emp ID</th><th>Candidate Name</th><th>Team</th><th>Month Days</th><th>Days Present</th>' + C.map(c => c[0] === 'earn' ? '<th>Total Earnings</th>' : th(c[1])).join('') + pro.map(x => th(x)).join('') + th('Service Charges') + th('Pro-Rata CTC + Service Charges') + th('GST') + th('Total Invoice') + '</tr></thead>' +
            '<tbody>' + rows + (w && !s.people.length ? this.wageNewRow(1, s.md) : '') + '</tbody><tfoot><tr class="bold"><td></td><td></td><td class="left"><b>Total</b></td><td></td><td></td><td class="num" data-t="days"></td>' + C.map(c => '<td class="num" data-t="f.' + c[0] + '"></td>').join('') + C.map(c => '<td class="num" data-t="p.' + c[0] + '"></td>').join('') + ['sc', 'cs', 'tx', 'tot'].map(c => '<td class="num" data-t="' + c + '"></td>').join('') + '</tr></tfoot></table></div>'
          : '<div class="empty">Nobody was deployed at ' + esc(s.client) + ' in ' + esc(this.monthName(s.ym)) + '.</div>');
    },
    // The cells of a row after the name: month days, days present, the full salary, the pro-rata salary, the billing
    wageCells(days, gross, dis, md) {
      const C = this.WAGE_COLS;
      return '<td><input type="number" min="1" max="31" step="1" data-w="md" value="' + esc(String(md || '')) + '" style="width:66px;min-height:32px"' + dis + '></td>' +
          '<td><input type="number" min="0" max="31" step="any" data-w="days" value="' + esc(String(days)) + '" style="width:74px;min-height:32px"' + dis + '></td>' +
          C.slice(0, 4).map(c => '<td class="num" data-c="f.' + c[0] + '"></td>').join('') +
          '<td><input type="number" min="0" step="any" data-w="gross" value="' + esc(String(gross)) + '" style="width:104px;min-height:32px"' + dis + '></td>' +
          C.slice(5).map(c => '<td class="num" data-c="f.' + c[0] + '"></td>').join('') + C.map(c => '<td class="num" data-c="p.' + c[0] + '"></td>').join('') +
          ['sc', 'cs', 'tx', 'tot'].map(c => '<td class="num" data-c="' + c + '"></td>').join('') + '</tr>';
    },
    /* A row to type a person into: the employee ID (blank: the next code of the roster), the name and the designation.
       Save puts the person on the roster, deployed at the client from the first of the month, with the salary typed as
       the pay rate; a name or an ID the roster has already is that member, not a second one. */
    wageNewRow(n, md) {
      const TR = '<datalist id="wsTrades">' + TRADES.map(x => '<option value="' + esc(x) + '">').join('') + '</datalist>';
      return '<tr data-new="1"><td>' + n + '</td><td><input data-w="code" placeholder="Emp ID" style="width:92px;min-height:32px"></td><td class="left"><input data-w="name" placeholder="Name" style="width:190px;min-height:32px"><br><input data-w="trade" list="wsTrades" placeholder="Designation" style="width:190px;min-height:30px;margin-top:4px">' + (n === 1 || !document.getElementById('wsTrades') ? TR : '') + '</td><td><input data-w="team" list="wsTeams" placeholder="Team" style="width:130px;min-height:32px"></td>' + this.wageCells('', '', '', md);
    },
    // What the grid holds now: [{ m, days, gross, w }] with the figures of U.wageRow, and the controls above it
    wageRead(root, p) {
      const s = this.wageState(p), md = num(UI.val('wsMd', root)) > 0 ? num(UI.val('wsMd', root)) : s.inMonth, fee = num(UI.val('wsFee', root)), gst = num(UI.val('wsGst', root)), W = this.wage();
      const txt = (tr, k) => { const el = $('[data-w=' + k + ']', tr); return el ? String(el.value || '').trim() : ''; };
      const rows = $$('#wsList tbody tr', root).map(tr => { const m = tr.dataset.new ? (txt(tr, 'name') ? { id: '', fresh: true, name: txt(tr, 'name'), code: txt(tr, 'code'), trade: txt(tr, 'trade') } : null) : s.people.find(x => String(x.id) === tr.dataset.id), days = num($('[data-w=days]', tr).value), gross = num($('[data-w=gross]', tr).value), own = num(txt(tr, 'md')) > 0 ? num(txt(tr, 'md')) : md;
        return { tr, m, days, gross, md: own, team: txt(tr, 'team'), w: U.wageRow(gross, own, days, W) }; }).filter(r => r.m);
      return { s, md, fee, gst, W, rows };
    },
    wireWage(root, p) {
      if (!$('#wsClient', root)) return;
      const go = (extra) => App.go('manpower', Object.assign({ tab: 'wage', client: UI.val('wsClient', root), month: UI.val('wsMonth', root) }, extra || {}));
      $('#wsClient', root).onchange = () => go(); $('#wsMonth', root).onchange = () => { if (UI.val('wsMonth', root)) go(); };
      if ($('#wsStruct', root)) $('#wsStruct', root).onclick = (e) => { e.preventDefault(); this.wageDialog(() => show()); };
      const n0 = (v) => Math.round(num(v)).toLocaleString('en-IN');
      const show = () => {
        const g = this.wageRead(root, p), T = {}, add = (k, v) => { T[k] = (T[k] || 0) + v; };
        g.rows.forEach(r => {
          const on = r.gross > 0, put = (k, v, live) => { const c = $('[data-c="' + k + '"]', r.tr); if (c) c.textContent = live ? n0(v) : ''; if (live) add(k, v); };
          add('days', r.days);
          this.WAGE_COLS.forEach(c => { if (c[0] !== 'earn') put('f.' + c[0], r.w.full[c[0]], on); put('p.' + c[0], r.w.pro[c[0]], on && r.days > 0); });
          if (on) add('f.earn', r.gross);
          const sc = r.w.pro.ctc * g.fee / 100, tx = (r.w.pro.ctc + sc) * g.gst / 100, live = on && r.days > 0;
          put('sc', sc, live); put('cs', r.w.pro.ctc + sc, live); put('tx', tx, live); put('tot', r.w.pro.ctc + sc + tx, live);
        });
        $$('#wsList tfoot [data-t]', root).forEach(c => { const k = c.dataset.t; c.textContent = k === 'days' ? U.fmtQty(U.round2(T.days || 0)) : n0(T[k] || 0); });
        try { localStorage.setItem('blitzbook.wagesheet', JSON.stringify({ fee: UI.val('wsFee', root), gst: UI.val('wsGst', root) })); } catch (e) { /* blocked */ }
      };
      $$('#wsFee, #wsGst', root).forEach(i => i.addEventListener('input', show));
      // The month days above the sheet are those of every row that has not been given its own
      let lastMd = num(UI.val('wsMd', root));
      $('#wsMd', root).addEventListener('input', () => { const v = num(UI.val('wsMd', root)); if (v > 0) { $$('#wsList [data-w=md]', root).forEach(i => { if (i.value === '' || num(i.value) === lastMd) i.value = v; }); lastMd = v; } show(); });
      if ($('#wsList', root)) $('#wsList', root).addEventListener('input', show);
      show();
      if ($('#wsAdd', root)) $('#wsAdd', root).onclick = () => { const tb = $('#wsList tbody', root); if (!tb) return; tb.insertAdjacentHTML('beforeend', this.wageNewRow(tb.children.length + 1, num(UI.val('wsMd', root)) || '')); show(); const i = $('[data-w=name]', tb.lastElementChild); if (i) { i.scrollIntoView({ block: 'nearest' }); i.focus(); } };
      if ($('#wsAll', root)) $('#wsAll', root).onclick = () => { let n = 0; $$('#wsList tbody tr', root).forEach(tr => { const i = $('[data-w=days]', tr), md = num($('[data-w=md]', tr).value) || num(UI.val('wsMd', root)); if (i.value === '' && md > 0) { i.value = md; n++; } }); show(); UI.toast(n ? n + ' filled with the month days. Change the ones who were absent, then Save.' : 'The days present are typed for everyone already', 5000); };
      const save = (quiet) => {
        const g = this.wageRead(root, p), l = Store.list('manpower'), k = lower(g.s.client); let n = 0, added = 0;
        const first = (() => { const [y, mo] = g.s.ym.split('-').map(Number); return U.dmy(new Date(y, mo - 1, 1)); })();
        g.rows.forEach(r => {
          let m = r.m.fresh ? l.find(x => (r.m.code && lower(x.code) === lower(r.m.code)) || lower(x.name) === lower(r.m.name)) : l.find(x => String(x.id) === String(r.m.id));
          if (!m && r.m.fresh) { let max = 0, pre = 'MP', len = 3; l.forEach(x => { const q = /^(.*?)([0-9]+)$/.exec(x.code || ''); if (q && +q[2] >= max) { max = +q[2]; pre = q[1]; len = q[2].length; } });   // the next number, in the roster's own numbering (HCS341 -> HCS342)
            m = Object.assign(blank(), { id: U.uid(), createdAt: Date.now(), code: r.m.code || pre + String(max + 1).padStart(len, '0'), name: r.m.name, trade: r.m.trade, unit: 'MON', payRate: r.gross > 0 ? r.gross : '' }); l.push(m); added++; }
          if (!m) return;
          // Somebody typed into the sheet is at this client from the month of the sheet, unless deployed elsewhere already
          if (r.m.fresh && !(statusOf(m) === 'deployed' && String((m.deploy || {}).client || '').trim())) { m.status = 'deployed'; m.deploy = Object.assign(blank().deploy, m.deploy, { client: g.s.client, site: r.team, from: first }); m.updatedAt = Date.now(); }
          // The team typed on the sheet is the site the member is deployed at, so that next month starts with it
          if (lower((m.deploy || {}).client) === k && String((m.deploy || {}).site || '') !== r.team && (r.team || r.days > 0)) { m.deploy = Object.assign({}, m.deploy, { site: r.team }); m.updatedAt = Date.now(); }
          const work = Object.assign({}, m.work), old = work[g.s.ym], mine = old && lower(old.client) === k;
          if (!(r.days > 0)) { if (mine) { delete work[g.s.ym]; m.work = work; m.updatedAt = Date.now(); } return; }
          const e = Object.assign({ ot: 0, otPay: 0, adv: 0, bill: num(m.billRate), otBill: num(m.otRate) }, mine ? old : {}, { qty: r.days, unit: 'DAY', pay: U.round2(r.gross / r.md), gross: r.gross, md: r.md, client: g.s.client, site: r.team });
          if (JSON.stringify(old || null) !== JSON.stringify(e)) { work[g.s.ym] = e; m.work = work; m.updatedAt = Date.now(); }
          // A member with no pay rate yet takes the salary typed here, so that next month starts with it
          if (!(num(m.payRate) > 0) && r.gross > 0) { const u = m.unit === 'HRS' || m.unit === 'DAY' ? (num(m.billRate) > 0 ? m.unit : 'MON') : 'MON'; m.unit = u; m.payRate = u === 'MON' ? r.gross : U.round2(u === 'HRS' ? r.gross / r.md / 8 : r.gross / r.md); m.updatedAt = Date.now(); }
          n++;
        });
        if (Store.saveList('manpower', l) === false) return false;
        if (!quiet) UI.toast('Wage sheet of ' + g.s.client + ' for ' + this.monthName(g.s.ym) + ' saved: ' + n + ' ' + (n === 1 ? 'person' : 'people') + (added ? ' (' + added + ' added to the roster)' : ''), 4000, 'ok');
        return g;
      };
      if ($('#wsSave', root)) $('#wsSave', root).onclick = () => { const g = save(); if (g) go({ md: g.md, fee: UI.val('wsFee', root), gst: UI.val('wsGst', root) }); };
      if ($('#wsXls', root)) $('#wsXls', root).onclick = () => {
        const g = this.wageRead(root, p), on = g.rows.filter(r => r.days > 0 && r.gross > 0);
        if (!on.length) { UI.toast('Type the days present and the monthly salary first'); return; }
        const [y, mo] = g.s.ym.split('-').map(Number);
        const inv = { date: U.today(), buyer: { name: g.s.client }, totals: {}, staff: { basis: 'salary', wage: g.W, chargePct: g.fee, gst: g.gst, from: U.dmy(new Date(y, mo - 1, 1)), to: U.dmy(new Date(y, mo, 0)), mdays: g.md },
          items: on.map(r => ({ desc: r.m.name, qty: r.days, taxable: U.round2(r.w.pro.ctc), staff: { empId: r.m.code || '', designation: r.m.trade || '', team: r.team, gross: r.gross, mdays: r.md } })) };
        UI.download(this.wageFile(inv), U.xlsx(this.wageBook(inv, true)), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        UI.toast(this.wageFile(inv) + ' downloaded', 4000, 'ok');
      };
      if ($('#wsInv', root)) $('#wsInv', root).onclick = () => { const g = save(true); if (!g) return; this.invoiceDialog({ client: g.s.client, month: g.s.ym, source: 'work', basis: 'salary', mdays: g.md, fee: UI.val('wsFee', root) }); };
    },

    // ------------------------------------------------------------ the Month Run tab
    /* The month-end of the agency in one place. A line a client that had people in the month: how many of them have
       their attendance marked and their days entered, what the month bills, and the invoice once it is made. Three
       things are done here for every client at once instead of screen by screen:
         Mark attendance   everybody present on the days they were on a site (up to today), the Sundays weekly off,
                           where nothing is marked yet; the absentees are then changed under Attendance
         Fill days worked  the Days Worked sheet of the month from the attendance, for everyone with nothing entered
         Create invoices   the invoice of every client not billed for the month yet, saved in one go after a look at
                           what each will bill (the days from the workings, else from the attendance)
       Needs attention lists what the roster shows by itself: deployments whose last day has passed (released in one
       click), people on a site with no rate, papers that have run out. */
    // Bill by, to begin with: as the last staff invoice; else at the bill rate when the roster keeps bill rates, on salary when it does not
    defaultBasis() { const last = Store.list('invoices').find(i => i.staff), lh = (last && last.staff) || {}; return lh.basis === 'salary' || lh.basis === 'rate' ? lh.basis : this.members(true).some(m => num(m.billRate) > 0) ? 'rate' : 'salary'; },
    // The month a staff invoice is for: the month it was generated for, else the month its period begins in
    billMonth(inv) { const s = (inv && inv.staff) || {}; if (s.mp && s.mp.month) return s.mp.month; const t = U.dateMs(s.from); if (!t) return ''; const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); },
    // The staff invoices a client has for a month
    billed(client, ym) { const k = lower(client); return k ? Store.list('invoices').filter(i => (i.kind || 'invoice') === 'invoice' && i.staff && lower(first(i.buyer && i.buyer.name)) === k && this.billMonth(i) === ym) : []; },
    // Deployed, and the last day of the deployment has passed
    ended() { return this.members().filter(m => statusOf(m) === 'deployed' && m.deploy.till && daysTo(m.deploy.till) < 0); },
    runState(p) {
      const ym = monthOr(p.month), basis = p.basis === 'salary' || p.basis === 'rate' ? p.basis : this.defaultBasis();
      let fee = p.fee;
      if (fee === undefined || fee === null) { const last = Store.list('invoices').find(i => i.staff); fee = last && last.staff ? last.staff.chargePct || '' : ''; if (fee === '') { try { fee = (JSON.parse(localStorage.getItem('blitzbook.wagesheet') || '{}') || {}).fee || ''; } catch (e) { fee = ''; } } }
      const rows = this.clients().map(client => {
        const people = this.wagePeople(client, ym); if (!people.length) return null;
        const k = lower(client), att = people.filter(m => this.attCount && this.attCount(m, ym).marked).length;
        const days = people.filter(m => { const e = m.work && m.work[ym]; return e && lower(e.client) === k && (num(e.qty) > 0 || num(e.ot) > 0); }).length;
        // The days from the workings; from the attendance where the month is not entered
        let bill = this.billLines(client, ym, 'work', basis); if (!bill.lines.length) { const b2 = this.billLines(client, ym, 'att', basis); if (b2.lines.length) bill = b2; }
        const norate = bill.lines.filter(l => basis === 'salary' ? !(num(l.gross) > 0) : !(num(l.rate) > 0)).length;
        const invs = this.billed(client, ym), ready = bill.lines.length > 0 && !norate;
        const inv = ready && !invs.length && global.Invoice && Invoice.manpower ? Invoice.manpower({ client, month: ym, source: bill.source, basis, fee }) : null;
        return { client, people, att, days, bill, norate, invs, ready: ready && !!inv, inv };
      }).filter(Boolean);
      return { ym, basis, fee, rows };
    },
    runTab(p, w) {
      const st = this.runState(p), mayBill = Companies.mayWrite('invoices'), name = this.monthName(st.ym), ended = this.ended();
      const tot = (i) => num((i.totals || {}).rounded || (i.totals || {}).grand), todo = st.rows.filter(r => !r.invs.length), ready = todo.filter(r => r.ready);
      const billedAmt = st.rows.reduce((t, r) => t + r.invs.reduce((q, i) => q + tot(i), 0), 0), readyAmt = ready.reduce((t, r) => t + tot(r.inv), 0);
      const stage = (r) => r.invs.length ? '<span class="pill ok">Billed</span> ' + r.invs.map(i => '<a class="nolink" href="#" data-rinv="' + esc(i.id) + '" title="Open the invoice"><b>' + esc(i.no) + '</b></a>').join(', ')
        : r.ready ? '<span class="pill">Ready to bill</span>' + (r.bill.missing.length ? '<div class="small muted">' + r.bill.missing.length + ' with nothing entered: ' + esc(r.bill.missing.slice(0, 3).join(', ')) + (r.bill.missing.length > 3 ? ' ...' : '') + '</div>' : '')
        : r.bill.lines.length ? '<span class="pill warn">' + r.norate + ' without a ' + (st.basis === 'salary' ? 'pay rate' : 'bill rate') + '</span>'
        : r.att || r.days ? '<span class="pill warn">Nothing to bill</span>' : '<span class="pill warn">Attendance not marked</span>';
      const frac = (n, of) => n >= of ? '<span class="pill ok">' + n + ' of ' + of + '</span>' : n ? '<span class="pill warn">' + n + ' of ' + of + '</span>' : '<span class="muted">0 of ' + of + '</span>';
      const noRate = this.members().filter(m => statusOf(m) === 'deployed' && !(num(m.payRate) > 0) && !(num(m.billRate) > 0)), expired = this.members().filter(m => this.papers(m).some(x => x.state === 'expired')).length;
      const names = (l) => esc(l.slice(0, 5).map(m => m.name).join(', ')) + (l.length > 5 ? ' and ' + (l.length - 5) + ' more' : '');
      const todoList = [
        ended.length ? '<div class="mrNote" style="margin:6px 0"><span class="pill bad">' + ended.length + '</span> deployment' + (ended.length === 1 ? '' : 's') + ' past the last day and still shown as deployed: ' + names(ended) + (w ? ' <button class="btn sm outline" id="mrRelease">Release ' + (ended.length === 1 ? 'it' : 'them') + '</button>' : '') + '</div>' : '',
        noRate.length ? '<div class="mrNote" style="margin:6px 0"><span class="pill warn">' + noRate.length + '</span> on a site with neither a pay rate nor a bill rate: ' + names(noRate) + '. Open the member to enter them.</div>' : '',
        expired ? '<div class="mrNote" style="margin:6px 0"><span class="pill bad">' + expired + '</span> with papers that have run out <button class="btn sm outline" data-tab="papers">Papers</button></div>' : ''].filter(Boolean).join('');
      return '<div class="btnrow" style="align-items:flex-end;flex-wrap:wrap;gap:10px">' +
          '<label class="small">Month<br><input type="month" id="mrMonth" value="' + st.ym + '" style="width:auto;min-height:34px"></label>' +
          '<label class="small">Bill by<br>' + UI.select('mrBasis', [['salary', 'Salary: cost to company'], ['rate', 'Bill rate x days or hours']], st.basis, { attrs: ' style="width:auto;min-height:34px"' }) + '</label>' +
          '<label class="small">Management fee %<br><input type="number" id="mrFee" min="0" max="100" step="any" value="' + esc(String(st.fee)) + '" placeholder="0" style="width:120px;min-height:34px"></label>' +
          (w && st.rows.length ? '<button class="btn sm outline" id="mrMark" title="Everybody present on the days they were on a site in ' + esc(name) + ' (up to today) and the Sundays weekly off, where nothing is marked yet">1 · Mark attendance</button><button class="btn sm outline" id="mrFill" title="The Days Worked sheet of ' + esc(name) + ' from the attendance, for everyone with nothing entered yet">2 · Fill days worked</button>' : '') +
          (mayBill && st.rows.length ? '<button class="btn sm green" id="mrBill" title="The invoice of every client not billed for ' + esc(name) + ' yet, after a look at what each will bill">3 · Create invoices' + (ready.length ? ' (' + ready.length + ')' : '') + '</button>' : '') + '</div>' +
        '<div class="hint" id="mrSum" style="margin:6px 0 8px">' + (st.rows.length ? '<b>' + esc(name) + '</b>: ' + st.rows.length + ' client' + (st.rows.length === 1 ? '' : 's') + ' · ' + (st.rows.length - todo.length) + ' billed' + (billedAmt ? ' (' + money(billedAmt) + ')' : '') + ' · ' + ready.length + ' ready to bill' + (readyAmt ? ' (' + money(readyAmt) + ')' : '') + (todo.length - ready.length ? ' · ' + (todo.length - ready.length) + ' waiting for attendance or rates' : '') + '. The month in three steps: mark the attendance, fill the days worked, create the invoices.' : '') + '</div>' +
        '<div id="mrList">' + Ledger.listTable(['Client', '#People', 'Attendance marked', 'Days entered', 'Days from', '#Value before GST', '#Invoice total', 'Stage', ''], st.rows.map(r => { const i = r.invs[0] || r.inv, sum = (k) => r.invs.length ? r.invs.reduce((t, x) => t + num((x.totals || {})[k]), 0) : i ? num(i.totals[k]) : 0;
          return '<tr data-client="' + esc(r.client) + '">' + td('Client', '<b>' + esc(r.client) + '</b>' + (r.bill.site ? '<div class="small muted">' + esc(r.bill.site) + '</div>' : '')) + td('People', String(r.people.length), 'num') + td('Attendance marked', frac(r.att, r.people.length)) + td('Days entered', frac(r.days, r.people.length)) +
            td('Days from', r.bill.lines.length ? (r.bill.source === 'att' ? 'Attendance' : 'Days Worked') : '-') + td('Value before GST', i ? money(sum('taxable')) : '-', 'num') + td('Invoice total', i ? '<b>' + money(r.invs.length ? r.invs.reduce((t, x) => t + tot(x), 0) : tot(i)) + '</b>' : '-', 'num') + td('Stage', '<div style="white-space:nowrap">' + stage(r) + '</div>') +
            '<td class="actions"><button class="btn sm outline" data-rwage="' + esc(r.client) + '">Wage Sheet</button>' + (r.invs.length ? '<button class="btn sm outline" data-rinv="' + esc(r.invs[0].id) + '">Open invoice</button>' : mayBill ? '<button class="btn sm blue" data-rone="' + esc(r.client) + '" data-src="' + r.bill.source + '">Invoice</button>' : '') + '</td></tr>'; }),
          'Nobody was at a client in ' + name + '. Deploy the members (Members > Deploy), or type the people of a client into its Wage Sheet.') + '</div>' +
        (todoList ? '<div class="card" id="mrTodo" style="margin-top:12px"><div class="hd">Needs attention</div><div class="bd">' + todoList + '</div></div>' : '');
    },
    // Mark attendance: present on the days on a site (not after today), the Sundays weekly off, where nothing is marked. { people, days }
    runMark(ym) {
      const S = spanOf(ym), today = todayMs(), l = Store.list('manpower'); let people = 0, days = 0;
      l.forEach(raw => {
        const m = full(raw); if (statusOf(m) === 'inactive' || !String(m.name || '').trim()) return;
        const sp = spans(m).filter(x => x.a < S.b && x.b >= S.a); if (!sp.length) return;
        const s = this.marksOf(m, ym).split(''); let n = 0;
        for (let i = 0; i < S.n; i++) { const t = new Date(S.y, S.mo - 1, i + 1).getTime(); if (t > today || s[i] !== '-' || !sp.some(x => t >= x.a && t <= x.b)) continue; s[i] = new Date(t).getDay() === 0 ? 'W' : 'P'; n++; }
        if (n) { raw.att = Object.assign({}, raw.att, { [ym]: s.join('') }); raw.updatedAt = Date.now(); people++; days += n; }
      });
      if (people && Store.saveList('manpower', l) === false) return null;
      return { people, days };
    },
    /* Fill days worked: the month of everyone at a client with nothing entered, from the attendance (the days worked;
       hours at 8 a day; a rate per month by the paid days), kept with the rates and the site of the month as Days
       Worked keeps it. { n, none: the names with no attendance marked } */
    runFill(ym) {
      const S = spanOf(ym), l = Store.list('manpower'), seen = new Set(), none = []; let n = 0;
      this.clients().forEach(client => this.wagePeople(client, ym).forEach(pm => {
        if (seen.has(pm.id)) return; seen.add(pm.id);
        const m = l.find(x => String(x.id) === String(pm.id)), old = m && m.work && m.work[ym]; if (!m || (old && (num(old.qty) || num(old.ot) || num(old.adv)))) return;
        const c = this.attCount(pm, ym); if (!c.marked) { none.push(pm.name); return; }
        const unit = pm.unit === 'HRS' || pm.unit === 'MON' ? pm.unit : 'DAY', qty = unit === 'HRS' ? c.worked * 8 : unit === 'MON' ? U.round2(c.paid / S.n) : c.worked;
        if (!(qty > 0)) return;   // absent the whole month
        const at = spans(pm).find(x => lower(x.client) === lower(client) && x.a < S.b && x.b >= S.a);
        m.work = Object.assign({}, m.work, { [ym]: { qty, ot: 0, otPay: 0, adv: 0, pay: num(pm.payRate), bill: num(pm.billRate), otBill: num(pm.otRate), unit, client, site: at ? at.site : '' } }); m.updatedAt = Date.now(); n++;
      }));
      if (n && Store.saveList('manpower', l) === false) return null;
      return { n, none };
    },
    // The deployments past their last day end on that day: to the history, the member available again
    releaseEnded(done) {
      const ids = new Set(this.ended().map(m => String(m.id))); if (!ids.size) return;
      UI.confirm('Release Ended Deployments', ids.size + ' deployment' + (ids.size === 1 ? ' is' : 's are') + ' past the last day. Each ends on its last day: it goes to the history of the member, who is available again.', () => {
        const l = Store.list('manpower');
        l.forEach(m => { if (!ids.has(String(m.id))) return; const d = m.deploy || {}; m.history = (Array.isArray(m.history) ? m.history : []).concat([{ client: d.client || '', site: d.site || '', from: d.from || '', to: d.till, shift: d.shift || '' }]); m.deploy = blank().deploy; m.status = 'available'; m.updatedAt = Date.now(); });
        if (Store.saveList('manpower', l) === false) return;
        UI.toast(ids.size + ' released: available again', 4000, 'ok'); if (done) done();
      }, 'Release');
    },
    /* Create invoices: what every client not billed for the month will be billed, then the invoices saved in one go
       (Invoice.auto: the next numbers, the period lock and the invoice pack as Save has them). */
    runInvoices(p, done) {
      if (!Companies.mayWrite('invoices')) { UI.toast(Companies.readOnlyText('invoices'), 4500); return; }
      const st = this.runState(p), name = this.monthName(st.ym), todo = st.rows.filter(r => !r.invs.length), can = todo.filter(r => r.ready);
      if (!todo.length) { UI.toast(st.rows.length ? 'Every client is billed for ' + name + ' already' : 'Nobody was at a client in ' + name, 5000); return; }
      const why = (r) => r.bill.lines.length ? r.norate + ' without a ' + (st.basis === 'salary' ? 'pay rate' : 'bill rate') + ': enter it on the member' : 'No attendance and no days worked for the month';
      const tr = (c) => '<tr>' + c.map((x, i) => '<td' + (i > 0 && i < 5 ? ' class="num"' : '') + '>' + x + '</td>').join('') + '</tr>';
      const T = (k) => can.reduce((t, r) => t + num(r.inv.totals[k]), 0);
      UI.modal({ title: 'Create Invoices for ' + name, wide: true, focus: false,
        body: '<div class="hint" style="margin-bottom:8px">' + (can.length ? can.length + ' invoice' + (can.length === 1 ? '' : 's') + ' dated ' + esc(U.today()) + ', billed ' + (st.basis === 'salary' ? 'on salary (cost to company)' : 'at the bill rate') + (num(st.fee) > 0 ? ' with a management fee of ' + U.fmtQty(num(st.fee)) + '%' : '') + '. Each is saved under the next invoice number and can be opened and changed afterwards.' : 'No client can be billed yet.') + '</div>' +
          '<div class="tablewrap" style="max-height:50vh;overflow:auto"><table class="list" id="mrPrev"><thead><tr><th>Client</th><th class="num">People</th><th class="num">Value before GST</th><th class="num">GST</th><th class="num">Total</th><th>Days from</th></tr></thead><tbody>' +
          can.map(r => tr(['<b>' + esc(r.client) + '</b>', r.bill.lines.length, money(num(r.inv.totals.taxable)), money(U.round2(num(r.inv.totals.cgst) + num(r.inv.totals.sgst) + num(r.inv.totals.igst))), '<b>' + money(num(r.inv.totals.rounded)) + '</b>', (r.bill.source === 'att' ? 'Attendance' : 'Days Worked') + (r.bill.missing.length ? '<div class="small muted">' + r.bill.missing.length + ' left out, nothing entered</div>' : '')])).join('') +
          (can.length > 1 ? tr(['<b>Total</b>', can.reduce((t, r) => t + r.bill.lines.length, 0), '<b>' + money(U.round2(T('taxable'))) + '</b>', '<b>' + money(U.round2(T('cgst') + T('sgst') + T('igst'))) + '</b>', '<b>' + money(T('rounded')) + '</b>', '']) : '') +
          todo.filter(r => !r.ready).map(r => '<tr class="muted"><td>' + esc(r.client) + '</td><td class="num">' + r.people.length + '</td><td colspan="4">Not billed: ' + esc(why(r)) + '</td></tr>').join('') + '</tbody></table></div>',
        buttons: [{ label: can.length ? 'Cancel' : 'Close', cls: 'outline' }].concat(can.length ? [{ label: 'Create ' + can.length + ' invoice' + (can.length === 1 ? '' : 's'), cls: 'green', onClick: () => {
          const made = [];
          for (const r of can) {
            if (this.billed(r.client, st.ym).length) continue;   // billed meanwhile
            const inv = Invoice.manpower({ client: r.client, month: st.ym, source: r.bill.source, basis: st.basis, fee: st.fee }), saved = inv && Invoice.auto(inv);
            if (!saved) break;   // the reason is said by Save: a locked period, the invoice pack
            made.push(saved);
          }
          if (made.length) UI.toast(made.length + ' invoice' + (made.length === 1 ? '' : 's') + ' saved for ' + name + ': ' + made.map(i => i.no).join(', ') + (made.length < can.length ? '. The rest were not made.' : ''), 7000, 'ok');
          if (done) done();
        } }] : []) });
    },
    wireRun(root, p) {
      if (!$('#mrMonth', root)) return;
      const ym = monthOr(p.month), name = this.monthName(ym);
      const go = () => App.go('manpower', { tab: 'run', month: UI.val('mrMonth', root) || ym, basis: UI.val('mrBasis', root), fee: UI.val('mrFee', root) });
      $('#mrMonth', root).onchange = () => { if (UI.val('mrMonth', root)) go(); }; $('#mrBasis', root).onchange = go; $('#mrFee', root).onchange = go;
      const now = () => ({ month: ym, basis: UI.val('mrBasis', root), fee: UI.val('mrFee', root) });
      if ($('#mrMark', root)) $('#mrMark', root).onclick = () => UI.confirm('Mark Attendance of ' + name, 'Everybody is marked present on the days they were on a site in ' + name + ' (up to today) and the Sundays as weekly off, where nothing is marked yet. Change the absentees, the leave and the holidays under Attendance afterwards.', () => {
        const r = this.runMark(ym); if (!r) return;
        UI.toast(r.people ? 'Attendance of ' + name + ' marked for ' + r.people + ' ' + (r.people === 1 ? 'person' : 'people') + ' (' + r.days + ' days). Change the absentees under Attendance.' : 'Nothing to mark: the attendance of ' + name + ' is marked already, or nobody was on a site', 6000, r.people ? 'ok' : undefined); go();
      }, 'Mark');
      if ($('#mrFill', root)) $('#mrFill', root).onclick = () => { const r = this.runFill(ym); if (!r) return;
        UI.toast((r.n ? 'Days worked of ' + name + ' filled for ' + r.n + ' ' + (r.n === 1 ? 'person' : 'people') + ' from the attendance.' : 'Nothing to fill: the days of ' + name + ' are entered already.') + (r.none.length ? ' No attendance marked for ' + r.none.length + ': ' + r.none.slice(0, 4).join(', ') + (r.none.length > 4 ? ' ...' : '') + '.' : ''), 7000, r.n ? 'ok' : undefined); go(); };
      if ($('#mrBill', root)) $('#mrBill', root).onclick = () => { const r = this.runFill(ym); if (!r) return; this.runInvoices(now(), go); };
      if ($('#mrRelease', root)) $('#mrRelease', root).onclick = () => this.releaseEnded(go);
      $$('[data-rwage]', root).forEach(b => b.onclick = () => App.go('manpower', { tab: 'wage', client: b.dataset.rwage, month: ym }));
      $$('[data-rinv]', root).forEach(b => b.onclick = (e) => { e.preventDefault(); App.go('invoice', { id: b.dataset.rinv }); });
      $$('[data-rone]', root).forEach(b => b.onclick = () => this.invoiceDialog({ client: b.dataset.rone, month: ym, source: b.dataset.src, basis: UI.val('mrBasis', root), fee: UI.val('mrFee', root) }));
    },

    // ------------------------------------------------------------ the screen
    screen(p) {
      const tab = TABS.some(t => t[0] === p.tab) ? p.tab : 'members', w = mayW(), every = this.members(true);
      const staffingCo = U.isStaffingCo(Store.company());
      const body = { members: () => this.membersTab(p, every, w), run: () => this.runTab(p, w), wage: () => this.wageTab(p, w), deploy: () => this.deployTab(every, w), skills: () => this.skillsTab(every), papers: () => this.papersTab(every), att: () => this.attTab ? this.attTab(p, every, w) : '', work: () => this.workTab ? this.workTab(p, every, w) : '', reports: () => this.reportsTab ? this.reportsTab(p, every) : '' }[tab]();   // reportsTab: modreports.js
      const count = (k) => every.filter(m => statusOf(m) === k).length, flagged = every.filter(m => this.papers(m).some(x => x.state !== 'missing')).length;
      const stat = (k, v, cls, go) => '<div class="istat ' + cls + '"' + (go ? ' data-stat="' + go + '" style="cursor:pointer"' : '') + '><div class="v">' + v + '</div><div class="k">' + k + '</div></div>';
      const mayBill = Companies.mayWrite('invoices');
      const root = App.view(App.header('Manpower', '<div class="btnrow" style="margin:0">' + (mayBill ? '<button class="btn sm blue" id="mpInv" title="The invoice of a client for a month, from the days worked or the attendance">Generate Invoice</button>' : '') + (w ? '<button class="btn sm green" id="mpAdd">+ Add Member</button>' : '') + '<button class="btn sm outline" id="mpMore" title="Upload, export and the register of workmen">More &#9662;</button>' +
        // What is used now and then sits behind More: the buttons are kept (hidden) and More presses them
        '<span class="hidden">' + (w ? '<button id="mpCsv">Upload CSV / Excel</button><button id="mpTpl">Download the upload template</button><button id="mpEmp">Copy from Employees (HR)</button>' : '') + '<button id="mpXls">Export Excel</button><button id="mpReg">Register of workmen (Form XIII)</button></span></div>') +
        (staffingCo ? '' : '<div class="card white"><div class="bd"><div class="hint" style="margin:0">The Manpower tab is shown to a company whose line of activity is <b>Services</b> of the type <b>Manpower and Staffing Services</b> (Company Profile). You can still keep a roster here.</div></div></div>') +
        (!['members', 'deploy', 'skills', 'papers'].includes(tab) ? '' : '<div class="istats">' + stat('Members', every.length, '', 'members:') + stat('Available', count('available'), 'ok', 'members:available') + stat('Deployed', count('deployed'), '', 'deploy:') + stat('On leave', count('leave'), 'warn', 'members:leave') + stat('Papers due', flagged, flagged ? 'bad' : '', 'papers:') + '</div>') +
        '<div class="btnrow" style="margin-bottom:12px">' + TABS.filter(t => MAIN_TABS.includes(t[0]) || t[0] === tab).map(t => '<button class="btn sm ' + (t[0] === tab ? 'blue' : 'outline') + '" data-tab="' + t[0] + '">' + t[1] + '</button>').join('') +
        '<button class="btn sm outline" id="mpTabs" title="Attendance, Days Worked, Deployment, Skills, Papers, Reports">More &#9662;</button></div>' +
        (tab === 'members' ? '<div class="hint" style="margin:-4px 0 10px">Three steps a month: keep your people here with their client and rates, bill every client under <b>Month Run</b>, and send the client its <b>Wage Sheet</b>.</div>' : '') + body);
      App.wireBack(root);
      const again = () => App.go('manpower', Object.assign({}, p, { tab }));
      $$('[data-tab]', root).forEach(b => b.onclick = () => App.go('manpower', { tab: b.dataset.tab }));
      { const rest = TABS.filter(t => !MAIN_TABS.includes(t[0])); $('#mpTabs').onclick = () => UI.menu('More of Manpower', rest.map(t => t[1]), (i) => App.go('manpower', { tab: rest[i][0] }), rest.findIndex(t => t[0] === tab)); }
      { const more = $$('.page-h .hidden button', root); $('#mpMore').onclick = () => UI.menu('More', more.map(b => b.textContent), (i) => more[i].click()); }
      $$('[data-stat]', root).forEach(b => b.onclick = () => { const [t, show] = b.dataset.stat.split(':'); App.go('manpower', show ? { tab: t, show } : { tab: t }); });
      if (w) {
        $('#mpAdd').onclick = () => this.edit(null, again);
        $('#mpCsv').onclick = () => UI.pickSheet(rows => this.importRows(rows, again));
        $('#mpTpl').onclick = () => { UI.download('BlitzBook_Manpower_Template.csv', UI.csv([COLUMNS].concat(SAMPLE)) + '\n', 'text/csv'); UI.toast('Template downloaded'); };
        $('#mpEmp').onclick = () => this.fromEmployees(again);
      }
      // Generate Invoice: the month of the tab when it has one; from the attendance on the Attendance tab, else the workings
      if ($('#mpInv')) $('#mpInv').onclick = () => this.invoiceDialog({ month: tab === 'att' || tab === 'work' ? p.month : '', source: tab === 'att' ? 'att' : 'work' });
      $$('[data-binv]', root).forEach(b => b.onclick = () => this.invoiceDialog({ client: b.dataset.binv }));
      $('#mpXls').onclick = () => this.exportXls(every);
      $('#mpReg').onclick = () => this.register(every);
      const find = (id) => full(Store.find('manpower', id) || {});
      $$('[data-m]', root).forEach(b => b.onclick = (ev) => { ev.preventDefault(); this.edit(find(b.dataset.m), again); });
      $$('[data-deploy]', root).forEach(b => b.onclick = () => this.deploy(find(b.dataset.deploy), again));
      $$('[data-release]', root).forEach(b => b.onclick = () => this.release(find(b.dataset.release), again));
      $$('[data-del]', root).forEach(b => b.onclick = () => { const m = find(b.dataset.del); UI.confirm('Delete Member', 'Delete ' + m.name + ' from the roster? Invoices that billed them stay as they are. To keep the record and only stop offering them, set the status to Inactive instead.', () => { Store.delete('manpower', m.id); UI.toast('Member deleted'); again(); }, 'Delete'); });
      $$('[data-skill]', root).forEach(b => b.onclick = (ev) => { ev.preventDefault(); App.go('manpower', { tab: 'members', skill: b.dataset.skill }); });
      $$('[data-cat]', root).forEach(b => b.onclick = (ev) => { ev.preventDefault(); App.go('manpower', { tab: 'members', cat: b.dataset.cat }); });
      $$('[data-show]', root).forEach(b => b.onclick = () => App.go('manpower', Object.assign({}, p, { tab: 'members', show: b.dataset.show })));
      if (tab === 'reports' && this.wireReports) this.wireReports(root, p);
      if (tab === 'work' && this.wireWork) this.wireWork(root, p);
      if (tab === 'wage') this.wireWage(root, p);
      if (tab === 'run') this.wireRun(root, p);
      if (tab === 'att' && this.wireAtt) this.wireAtt(root, p);
      const q = $('#mpFind', root);
      if (q) {
        const run = () => { const t = q.value.trim().toLowerCase(); let n = 0; $$('#mpList tbody tr', root).forEach(tr => { const on = !t || (tr.dataset.f || '').includes(t); tr.style.display = on ? '' : 'none'; if (on) n++; }); if ($('#mpShown', root)) $('#mpShown', root).textContent = n + ' shown'; };
        q.addEventListener('input', run); run();
        $('#mpCat', root).onchange = (e) => App.go('manpower', Object.assign({}, p, { tab: 'members', cat: e.target.value }));
        $('#mpSkill', root).onchange = (e) => App.go('manpower', Object.assign({}, p, { tab: 'members', skill: e.target.value }));
      }
    },
    rateCell(m, k) { return num(m[k]) > 0 ? '<b>' + money(num(m[k])) + '</b><div class="small muted">per ' + unitName(m.unit) + '</div>' : '-'; },
    statusCell(m) { const st = statusOf(m), d = m.deploy; return '<span class="pill ' + STATUS_PILL[st] + '">' + statusName(st) + '</span>' + (st === 'deployed' && (d.client || d.site) ? '<div class="small muted">' + esc([d.client, d.site].filter(Boolean).join(' · ')) + '</div>' : ''); },
    papersCell(m) { const ps = this.papers(m), bad = ps.filter(x => x.state === 'expired').length, soon = ps.filter(x => x.state === 'soon').length, miss = ps.filter(x => x.state === 'missing').length; return !ps.length ? '<span class="pill ok">In order</span>' : (bad ? '<span class="pill bad">' + bad + ' expired</span> ' : '') + (soon ? '<span class="pill warn">' + soon + ' due</span> ' : '') + (miss ? '<span class="pill">' + miss + ' missing</span>' : ''); },
    actions(m, w) { if (!w) return ''; const st = statusOf(m); return (st === 'deployed' ? '<button class="btn sm outline" data-release="' + esc(m.id) + '" title="The deployment ends: it goes to the history and the member is available again">Release</button>' : st === 'inactive' ? '' : '<button class="btn sm blue" data-deploy="' + esc(m.id) + '" title="Send to a client\'s site">Deploy</button>'); },

    membersTab(p, every, w) {
      const show = STATUS.some(s => s[0] === p.show) ? p.show : '', cat = CATS.includes(p.cat) ? p.cat : '', skill = String(p.skill || '');
      const rows = every.filter(m => (!show || statusOf(m) === show) && (!cat || m.category === cat) && (!skill || skillsOf(m).concat([m.trade]).some(s => lower(s) === lower(skill))));
      const chip = (k, label, n) => '<button class="btn sm ' + (show === k ? '' : 'outline') + '" data-show="' + k + '">' + label + ' (' + n + ')</button>';
      // A column nobody of the roster has anything in is left out (category, skills, experience, engagement)
      const col = { cat: every.some(m => m.category), sk: every.some(m => skillsOf(m).length), exp: every.some(m => num(m.experience) > 0), eng: every.some(m => m.engagement) };
      return '<div class="btnrow">' + chip('', 'All', every.length) + STATUS.map(s => chip(s[0], s[1], every.filter(m => statusOf(m) === s[0]).length)).join('') + '</div>' +
        '<div class="qbar"><input id="mpFind" placeholder="Search name, code, trade, skill, phone, client or site">' + UI.select('mpCat', CATS, cat, { blank: 'Every category', attrs: ' style="max-width:190px"' }) + UI.select('mpSkill', this.allSkills(), skill, { blank: 'Every skill', attrs: ' style="max-width:210px"' }) + '<span class="hint" id="mpShown" style="white-space:nowrap"></span></div>' +
        '<div id="mpList">' + Ledger.listTable(['Code', 'Name', 'Status', 'Trade'].concat(col.cat ? ['Category'] : [], col.sk ? ['Skills'] : [], col.exp ? ['Experience'] : [], ['Phone'], col.eng ? ['Engagement'] : [], ['#Pay rate', '#Bill rate', 'Papers', '']), rows.map(m => {
          const sk = skillsOf(m), d = m.deploy;
          return '<tr data-f="' + esc([m.code, m.name, m.trade, m.category, sk.join(' '), m.phone, d.client, d.site, m.languages, m.education].join(' ').toLowerCase()) + '"' + (statusOf(m) === 'inactive' ? ' class="muted"' : '') + '>' +
            td('Code', '<b><a class="nolink" href="#" data-m="' + esc(m.id) + '" title="Open ' + esc(m.name) + '">' + esc(m.code || 'Open') + '</a></b>') + td('Name', '<b>' + esc(m.name) + '</b>' + (m.gender ? '<div class="small muted">' + esc(m.gender) + '</div>' : '')) + td('Status', this.statusCell(m)) + td('Trade', esc(m.trade || '-')) + (col.cat ? td('Category', esc(m.category || '-')) : '') +
            (!col.sk ? '' : td('Skills', sk.length ? sk.slice(0, 4).map(s => '<span class="pill">' + esc(s) + '</span>').join(' ') + (sk.length > 4 ? ' <span class="small muted">+' + (sk.length - 4) + '</span>' : '') : '-')) + (col.exp ? td('Experience', num(m.experience) > 0 ? U.fmtQty(num(m.experience)) + ' yr' : '-') : '') + td('Phone', esc(m.phone || '-')) + (col.eng ? td('Engagement', esc(m.engagement || '-')) : '') +
            td('Pay rate', this.rateCell(m, 'payRate'), 'num') + td('Bill rate', this.rateCell(m, 'billRate'), 'num') + td('Papers', this.papersCell(m)) +
            '<td class="actions">' + this.actions(m, w) + (w ? '<button class="btn sm outline" data-m="' + esc(m.id) + '">Edit</button><button class="btn sm red outline" data-del="' + esc(m.id) + '">Delete</button>' : '<button class="btn sm outline" data-m="' + esc(m.id) + '">View</button>') + '</td></tr>'; }),
          every.length ? 'Nobody matches these filters.' : 'No members yet. Add the people you send out: their skills, rates and papers are then at hand, and the invoice\'s staff sheet picks them from here.').replace('<div class="tablewrap">', '<div class="tablewrap pin">') + '</div>';
    },

    // Who is where: a card per client and site, then the bench
    deployTab(every, w) {
      const out = every.filter(m => statusOf(m) === 'deployed'), groups = new Map();
      out.forEach(m => { const k = lower(m.deploy.client) + '|' + lower(m.deploy.site); if (!groups.has(k)) groups.set(k, { client: m.deploy.client, site: m.deploy.site, ms: [] }); groups.get(k).ms.push(m); });
      const bench = every.filter(m => statusOf(m) === 'available'), away = every.filter(m => statusOf(m) === 'leave');
      // What a day of the people on a site bills, where the rates are per day
      const perDay = (ms) => ms.reduce((t, m) => t + (m.unit === 'DAY' ? num(m.billRate) : 0), 0);
      const table = (ms, cols) => Ledger.listTable(cols, ms.map(m => '<tr>' + td('Code', '<b><a class="nolink" href="#" data-m="' + esc(m.id) + '">' + esc(m.code || 'Open') + '</a></b>') + td('Name', '<b>' + esc(m.name) + '</b>') + td('Trade', esc(m.trade || '-')) + td('Category', esc(m.category || '-')) +
        (cols.includes('Since') ? td('Since', esc(m.deploy.from || '-')) + td('Till', esc(m.deploy.till || '-') + (daysTo(m.deploy.till) != null && daysTo(m.deploy.till) <= SOON_DAYS ? ' <span class="pill ' + (daysTo(m.deploy.till) < 0 ? 'bad">over' : 'warn">' + daysTo(m.deploy.till) + ' d') + '</span>' : '')) + td('Shift', esc(m.deploy.shift || '-')) : td('Skills', esc(skillsOf(m).join(', ') || '-')) + td('Phone', esc(m.phone || '-'))) +
        td('Bill rate', this.rateCell(m, 'billRate'), 'num') + '<td class="actions">' + this.actions(m, w) + '</td></tr>'), '');
      const cards = Array.from(groups.values()).sort((a, b) => b.ms.length - a.ms.length).map(g => { const trades = new Map(); g.ms.forEach(m => trades.set(m.trade || 'Other', (trades.get(m.trade || 'Other') || 0) + 1)); const day = perDay(g.ms);
        return '<div class="card"><div class="hd">' + esc(g.client || '(no client named)') + (g.site ? ' <span class="small muted">· ' + esc(g.site) + '</span>' : '') + ' <span class="inline"><span class="pill">' + g.ms.length + ' deployed</span>' + (g.client && Companies.mayWrite('invoices') ? '<button class="btn sm blue" data-binv="' + esc(g.client) + '" title="The invoice of ' + esc(g.client) + ' for a month">Generate Invoice</button>' : '') + '</span></div><div class="bd" style="padding:8px">' +
          '<div class="hint" style="margin:2px 6px 8px">' + esc(Array.from(trades.entries()).map(([t, n]) => n + ' ' + t).join(', ')) + (day > 0 ? ' · bills about ' + money(day) + ' a day' : '') + '</div>' + table(g.ms, ['Code', 'Name', 'Trade', 'Category', 'Since', 'Till', 'Shift', '#Bill rate', '']) + '</div></div>'; }).join('');
      return (cards || '<div class="card white"><div class="bd"><div class="empty">Nobody is deployed. Deploy a member from the list (Deploy), or set the status to Deployed on the member.</div></div></div>') +
        '<div class="card"><div class="hd">Bench: available now <span class="inline"><span class="pill ok">' + bench.length + '</span></span></div><div class="bd" style="padding:8px">' + (bench.length ? table(bench, ['Code', 'Name', 'Trade', 'Category', 'Skills', 'Phone', '#Bill rate', '']) : '<div class="empty">Everybody is out on a site or away.</div>') + '</div></div>' +
        (away.length ? '<div class="card"><div class="hd">On leave <span class="inline"><span class="pill warn">' + away.length + '</span></span></div><div class="bd" style="padding:8px">' + table(away, ['Code', 'Name', 'Trade', 'Category', 'Skills', 'Phone', '#Bill rate', '']) + '</div></div>' : '');
    },

    // How many people of each skill and of each category, and how many of them are free
    skillsTab(every) {
      const act = every.filter(m => statusOf(m) !== 'inactive'), tally = (keyOf) => { const m = new Map(); act.forEach(x => keyOf(x).forEach(s => { const k = lower(s); if (!k) return; const r = m.get(k) || { name: s, total: 0, available: 0, deployed: 0, leave: 0 }; r.total++; r[statusOf(x)]++; m.set(k, r); })); return Array.from(m.values()).sort((a, b) => b.total - a.total || a.name.localeCompare(b.name)); };
      const rows = (rs, attr) => rs.map(r => '<tr>' + td('Skill', '<b><a class="nolink" href="#" ' + attr + '="' + esc(r.name) + '">' + esc(r.name) + '</a></b>') + td('People', String(r.total), 'num') + td('Available', r.available ? '<span class="pill ok">' + r.available + '</span>' : '0', 'num') + td('Deployed', String(r.deployed), 'num') + td('On leave', String(r.leave), 'num') + '</tr>');
      const cats = tally(m => [m.category || 'Not set']).sort((a, b) => (CATS.indexOf(a.name) + 1 || 9) - (CATS.indexOf(b.name) + 1 || 9));
      return '<div class="grid2"><div class="card"><div class="hd">By skill and trade</div><div class="bd" style="padding:8px">' + Ledger.listTable(['Skill', '#People', '#Available', '#Deployed', '#On leave'], rows(tally(m => Array.from(new Map(skillsOf(m).concat(m.trade ? [m.trade] : []).map(s => [lower(s), s])).values())), 'data-skill'), 'No skills on record yet. Add them on the members.') + '</div></div>' +
        '<div class="card"><div class="hd">By skill category</div><div class="bd" style="padding:8px">' + Ledger.listTable(['Category', '#People', '#Available', '#Deployed', '#On leave'], rows(cats, 'data-cat'), 'No members yet.') +
        '<div class="hint" style="margin:8px 6px 0">The categories are those of the minimum wages notifications: the rate a member may not be paid below follows the category, the kind of work and the place. Tap a skill or a category for the people.</div></div></div></div>';
    },

    // Papers that are missing, have run out or run out within 60 days
    papersTab(every) {
      const order = { expired: 0, soon: 1, missing: 2 }, lines = [];
      every.forEach(m => this.papers(m).forEach(x => lines.push({ m, x })));
      lines.sort((a, b) => order[a.x.state] - order[b.x.state] || (U.dateMs(a.x.when) || 0) - (U.dateMs(b.x.when) || 0) || String(a.m.name).localeCompare(String(b.m.name)));
      const pill = (x) => x.state === 'expired' ? '<span class="pill bad">Expired' + (daysTo(x.when) != null ? ' ' + (-daysTo(x.when)) + ' d ago' : '') + '</span>' : x.state === 'soon' ? '<span class="pill warn">In ' + daysTo(x.when) + ' d</span>' : '<span class="pill">Missing</span>';
      return '<div class="card white"><div class="bd"><div class="hint" style="margin:0">What has run out, what runs out in the next ' + SOON_DAYS + ' days (police verification, medical fitness, licences and certificates, the engagement, a deployment) and what is not on record. Inactive members are left out.</div></div></div>' +
        Ledger.listTable(['Code', 'Name', 'Status', 'Paper', 'Valid till', 'State'], lines.map(({ m, x }) => '<tr>' + td('Code', '<b><a class="nolink" href="#" data-m="' + esc(m.id) + '">' + esc(m.code || 'Open') + '</a></b>') + td('Name', '<b>' + esc(m.name) + '</b>') + td('Status', this.statusCell(m)) + td('Paper', esc(x.what)) + td('Valid till', esc(x.when || '-')) + td('State', pill(x)) + '</tr>'), every.length ? 'Every paper is in order.' : 'No members yet.');
    },

    // ------------------------------------------------------------ a member
    certRow(c) { return '<tr><td><input data-c="name" list="mpCertDl" placeholder="Driving licence, PSARA training, ITI ..." value="' + esc(c.name || '') + '"></td><td><input data-c="no" placeholder="Number" value="' + esc(c.no || '') + '"></td><td><input type="date" data-c="till" value="' + esc(U.toIso(c.till || '')) + '"></td><td class="del"><button class="delbtn" type="button" title="Remove" data-crm>' + icon('trash') + '</button></td></tr>'; },
    edit(m, done) {
      const fresh = !m || !m.id, w = mayW();
      m = full(m || {}); if (fresh && !m.code) m.code = this.nextCode();
      const n = (id, v, hint) => UI.input(id, v, { type: 'number', attrs: ' min="0" step="any"' + (hint || '') });
      const hist = m.history.length ? '<div class="field span"><label>Earlier deployments</label><div class="tablewrap"><table class="list" style="min-width:0"><thead><tr><th>Client</th><th>Site</th><th>From</th><th>To</th></tr></thead><tbody>' + m.history.slice().reverse().map(h => '<tr><td>' + esc(h.client || '-') + '</td><td>' + esc(h.site || '-') + '</td><td>' + esc(h.from || '-') + '</td><td>' + esc(h.to || '-') + '</td></tr>').join('') + '</tbody></table></div></div>' : '';
      const bg = UI.modal({ title: fresh ? 'New Member' : (w ? 'Edit Member' : 'Member'), wide: true, body: '<div class="grid2">' +
        UI.field('Member code', UI.input('mCode', m.code)) + UI.field('Full name', UI.input('mName', m.name), { req: true }) +
        UI.field('Gender', UI.select('mGender', ['Male', 'Female', 'Other'], m.gender, { blank: '— not set —' })) + UI.field('Date of birth', UI.dateInput('mDob', m.dob)) +
        UI.field('Father\'s / spouse\'s name', UI.input('mFather', m.father)) + UI.field('Mobile', UI.input('mPhone', m.phone, { type: 'tel', attrs: ' maxlength="10"' })) +
        UI.field('Address', '<textarea id="mAddr">' + esc(m.address) + '</textarea>', { span: true }) + UI.field('Emergency contact', UI.input('mEmerg', m.emergency, { placeholder: 'Name and number' }), { span: true }) +
        '<div class="field span"><label>Skill set</label></div>' +
        UI.field('Trade / designation', UI.input('mTrade', m.trade, { list: 'mpTradeDl', placeholder: 'Security Guard, Electrician ...' }) + UI.datalist('mpTradeDl', Array.from(new Set(TRADES.concat(this.allSkills())))), { hint: 'Printed as the designation on the invoice\'s staff sheet' }) +
        UI.field('Skill category', UI.select('mCat', CATS, m.category, { blank: '— not set —' }), { hint: 'As in the minimum wages notifications' }) +
        UI.field('Skills', UI.input('mSkills', m.skills.join(', '), { placeholder: 'CCTV monitoring, Fire safety, Forklift ...' }), { span: true, hint: 'Separated by commas: each becomes a tag the roster is searched and counted by' }) +
        UI.field('Experience (years)', n('mExp', m.experience)) + UI.field('Education', UI.input('mEdu', m.education, { placeholder: '10th, ITI Electrician, Diploma ...' })) +
        UI.field('Languages', UI.input('mLang', m.languages, { placeholder: 'Telugu, Hindi, English' }), { span: true }) +
        '<div class="field span"><label>Certificates and licences</label><div class="tablewrap"><table class="items" style="min-width:0"><thead><tr><th>Certificate / licence</th><th class="hsn">Number</th><th class="rate">Valid till</th><th class="del"></th></tr></thead><tbody id="mCerts">' + m.certs.map(c => this.certRow(c)).join('') + '</tbody></table></div>' +
        UI.datalist('mpCertDl', ['Driving licence (LMV)', 'Driving licence (HMV)', 'PSARA guard training', 'Arms licence', 'Electrician licence (wireman)', 'ITI certificate', 'Fire safety training', 'First aid', 'Forklift operator certificate', 'Food handler (FoSTaC)', 'Height work pass']) + '<div class="btnrow" style="margin:6px 0 0"><button class="btn sm" id="mCertAdd" type="button">+ Add certificate</button></div></div>' +
        '<div class="field span"><label>Engagement and deployment</label></div>' +
        UI.field('Engagement', UI.select('mEng', ENGAGE, m.engagement)) + UI.field('Joined on', UI.dateInput('mDoj', m.doj)) +
        UI.field('Engagement ends', UI.dateInput('mEnds', m.endsOn), { hint: 'Blank when open-ended' }) + UI.field('Status', UI.select('mStatus', STATUS, statusOf(m))) +
        '<div class="field span" id="mDepBox"><div class="grid2" style="margin:0">' + UI.field('Deployed at (client)', UI.input('mClient', m.deploy.client, { list: 'mpClientDl', placeholder: 'The customer' }) + UI.datalist('mpClientDl', customers())) + UI.field('Work site / location', UI.input('mSite', m.deploy.site)) +
        UI.field('Deployed from', UI.dateInput('mFrom', m.deploy.from)) + UI.field('Deployed till', UI.dateInput('mTill', m.deploy.till), { hint: 'Blank when open-ended' }) + UI.field('Shift', UI.input('mShift', m.deploy.shift, { list: 'mpShiftDl', placeholder: 'Day, Night, General, 8 hrs ...' }) + UI.datalist('mpShiftDl', ['General', 'Day', 'Night', 'Rotational', '8 hours', '12 hours'])) + '</div></div>' + hist +
        '<div class="field span"><label>Rates</label></div>' +
        UI.field('Pay rate ₹', n('mPay', m.payRate), { hint: 'What the member is paid' }) + UI.field('Bill rate ₹', n('mBill', m.billRate), { hint: 'What the client is charged: the rate the invoice\'s staff sheet starts with' }) +
        UI.field('Per', UI.select('mUnit', UNITS, m.unit)) + UI.field('Overtime rate ₹ / hour', n('mOt', m.otRate), { hint: 'Billed per overtime hour' }) +
        '<div class="field span"><div class="hint" id="mMargin" style="margin:0"></div></div>' +
        '<div class="field span"><label>Papers</label></div>' +
        UI.field('Aadhaar', UI.input('mAadhaar', m.aadhaar, { attrs: ' maxlength="12" inputmode="numeric"' })) + UI.field('PAN', UI.input('mPan', m.pan, { attrs: ' maxlength="10" style="text-transform:uppercase"' })) +
        UI.field('UAN (PF)', UI.input('mUan', m.uan, { attrs: ' maxlength="12" inputmode="numeric"' })) + UI.field('ESI number', UI.input('mEsi', m.esiNo)) +
        UI.field('Police verification', UI.select('mPv', PV, PV.includes(m.pv) ? m.pv : PV[0])) + UI.field('Police verification valid till', UI.dateInput('mPvTill', m.pvTill)) +
        UI.field('Medical fitness valid till', UI.dateInput('mMed', m.medicalTill)) + UI.field('Bank', UI.input('mBank', m.bankName)) +
        UI.field('Account number', UI.input('mAcc', m.bankAccount)) + UI.field('IFSC', UI.input('mIfsc', m.bankIfsc, { attrs: ' maxlength="11" style="text-transform:uppercase"' })) +
        UI.field('Notes', '<textarea id="mNotes" placeholder="Height, uniform size, preferred area, remarks from a client ...">' + esc(m.notes) + '</textarea>', { span: true }) + '</div>',
        buttons: !w ? [{ label: 'Close', cls: 'outline' }] : [{ label: 'Cancel', cls: 'outline' }, { label: 'Save', cls: 'green', onClick: (bg) => {
          $$('.err', bg).forEach(el => el.classList.remove('err'));
          const g = (id) => String(UI.val(id, bg)).trim(), was = Object.assign({}, m.deploy), wasStatus = statusOf(m);
          const o = Object.assign(m, { code: g('mCode'), name: g('mName'), gender: g('mGender'), dob: UI.dateVal('mDob', bg), father: g('mFather'), phone: g('mPhone').replace(/\D/g, '').replace(/^91(?=\d{10}$)/, ''), address: g('mAddr'), emergency: g('mEmerg'),
            trade: g('mTrade'), category: g('mCat'), skills: skillsOf({ skills: g('mSkills') }).filter((s, i, a) => a.findIndex(x => lower(x) === lower(s)) === i), experience: g('mExp') === '' ? '' : num(g('mExp')), education: g('mEdu'), languages: g('mLang'),
            engagement: g('mEng'), doj: UI.dateVal('mDoj', bg), endsOn: UI.dateVal('mEnds', bg), status: g('mStatus'), payRate: g('mPay') === '' ? '' : num(g('mPay')), billRate: g('mBill') === '' ? '' : num(g('mBill')), unit: g('mUnit'), otRate: g('mOt') === '' ? '' : num(g('mOt')),
            aadhaar: g('mAadhaar').replace(/\s/g, ''), pan: g('mPan').toUpperCase(), uan: g('mUan'), esiNo: g('mEsi'), pv: g('mPv'), pvTill: UI.dateVal('mPvTill', bg), medicalTill: UI.dateVal('mMed', bg), bankName: g('mBank'), bankAccount: g('mAcc'), bankIfsc: g('mIfsc').toUpperCase(), notes: g('mNotes') });
          o.certs = $$('#mCerts tr', bg).map(tr => { const f = (k) => String(($('[data-c=' + k + ']', tr) || {}).value || '').trim(); return { name: f('name'), no: f('no'), till: U.fromIso(f('till')) }; }).filter(c => c.name);
          const dep = { client: g('mClient'), site: g('mSite'), from: UI.dateVal('mFrom', bg), till: UI.dateVal('mTill', bg), shift: g('mShift') };
          if (!o.name) { UI.mark('mName', true, bg); UI.toast('Enter the name'); return false; }
          if (o.phone && !/^[6-9][0-9]{9}$/.test(o.phone)) { UI.mark('mPhone', true, bg); UI.toast('Enter a valid 10-digit mobile number'); return false; }
          if (o.pan && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(o.pan)) { UI.mark('mPan', true, bg); UI.toast('PAN is 10 characters, e.g. ABCDE1234F'); return false; }
          if (o.aadhaar && !/^\d{12}$/.test(o.aadhaar)) { UI.mark('mAadhaar', true, bg); UI.toast('Aadhaar is 12 digits'); return false; }
          const twin = list().find(x => x.id !== o.id && ((o.code && lower(x.code) === lower(o.code)) || lower(x.name) === lower(o.name)));
          if (twin) { UI.mark(lower(twin.code) === lower(o.code) && o.code ? 'mCode' : 'mName', true, bg); UI.toast((lower(twin.code) === lower(o.code) && o.code ? 'The code ' + o.code : o.name) + ' is already on the roster' + (lower(twin.name) === lower(o.name) ? ': add an initial or the father\'s name to tell two people of one name apart' : ''), 5000); return false; }
          if (o.status === 'deployed') {
            if (!dep.client && !dep.site) { UI.mark('mClient', true, bg); UI.toast('Say where ' + o.name + ' is deployed: the client or the site'); return false; }
            if (dep.from && dep.till && U.dateMs(dep.till) < U.dateMs(dep.from)) { UI.mark('mTill', true, bg); UI.toast('The deployment ends before it begins'); return false; }
            if (!dep.from) dep.from = U.today();
            // Moved to another client or site: the one before goes to the history
            if (wasStatus === 'deployed' && (was.client || was.site) && (lower(was.client) !== lower(dep.client) || lower(was.site) !== lower(dep.site))) o.history.push({ client: was.client, site: was.site, from: was.from, to: dep.from || U.today(), shift: was.shift });
            o.deploy = dep;
          } else {
            if (wasStatus === 'deployed' && (was.client || was.site)) o.history.push({ client: was.client, site: was.site, from: was.from, to: U.today(), shift: was.shift });
            o.deploy = blank().deploy;
          }
          if ((o.id ? Store.update('manpower', o) : Store.add('manpower', o)) === false) return false;
          UI.toast('Member saved'); if (done) done();
        } }] });
      if (!w) { $$('input, select, textarea, button.btn.sm, .delbtn', $('.mb', bg) || bg).forEach(el => { el.disabled = true; }); return; }
      const dep = () => { $('#mDepBox', bg).style.display = $('#mStatus', bg).value === 'deployed' ? '' : 'none'; };
      $('#mStatus', bg).addEventListener('change', dep); dep();
      const margin = () => { const pay = num($('#mPay', bg).value), bill = num($('#mBill', bg).value); $('#mMargin', bg).textContent = pay > 0 && bill > 0 ? 'Margin: ' + money(U.round2(bill - pay)) + ' per ' + unitName($('#mUnit', bg).value) + ' (' + U.round2((bill - pay) / bill * 100) + '% of the bill rate), before the employer PF / ESI the agency bears.' + (bill < pay ? ' The bill rate is below the pay rate.' : '') : 'The bill rate less the pay rate is the margin on this member.'; };
      ['mPay', 'mBill'].forEach(id => $('#' + id, bg).addEventListener('input', margin)); $('#mUnit', bg).addEventListener('change', margin); margin();
      const wire = () => $$('#mCerts [data-crm]', bg).forEach(b => b.onclick = () => b.closest('tr').remove());
      wire();
      $('#mCertAdd', bg).onclick = () => { $('#mCerts', bg).insertAdjacentHTML('beforeend', this.certRow({})); wire(); const last = $$('#mCerts tr', bg).pop(); if (last) $('[data-c=name]', last).focus(); };
    },

    // Deploy: the client, the site and the dates in one small dialog
    deploy(m, done) {
      UI.modal({ title: 'Deploy ' + m.name, body: '<div class="grid2">' + UI.field('Client', UI.input('dClient', '', { list: 'mpClientDl2', placeholder: 'The customer' }) + UI.datalist('mpClientDl2', customers()), { req: true }) + UI.field('Work site / location', UI.input('dSite', '')) +
        UI.field('From', UI.dateInput('dFrom', U.today())) + UI.field('Till', UI.dateInput('dTill', ''), { hint: 'Blank when open-ended' }) + UI.field('Shift', UI.input('dShift', '', { placeholder: 'Day, Night, General ...' })) + UI.field('Bill rate ₹ per ' + unitName(m.unit), UI.input('dBill', m.billRate, { type: 'number', attrs: ' min="0" step="any"' }), { hint: 'For this client; the pay rate stays ' + (num(m.payRate) > 0 ? money(num(m.payRate)) : 'as it is') }) + '</div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Deploy', cls: 'blue', onClick: (bg) => {
          const g = (id) => String(UI.val(id, bg)).trim(), dep = { client: g('dClient'), site: g('dSite'), from: UI.dateVal('dFrom', bg) || U.today(), till: UI.dateVal('dTill', bg), shift: g('dShift') };
          if (!dep.client && !dep.site) { UI.mark('dClient', true, bg); UI.toast('Enter the client or the site'); return false; }
          if (dep.till && U.dateMs(dep.till) < U.dateMs(dep.from)) { UI.mark('dTill', true, bg); UI.toast('The deployment ends before it begins'); return false; }
          m.deploy = dep; m.status = 'deployed'; if (g('dBill') !== '') m.billRate = num(g('dBill'));
          if (Store.update('manpower', m) === false) return false;
          UI.toast(m.name + ' is deployed at ' + (dep.client || dep.site)); if (done) done();
        } }] });
    },
    release(m, done) {
      const d = m.deploy, where = [d.client, d.site].filter(Boolean).join(' · ') || 'the site';
      UI.modal({ title: 'Release ' + m.name, body: '<p>The deployment at <b>' + esc(where) + '</b>' + (d.from ? ' since ' + esc(d.from) : '') + ' ends. It is kept in the member\'s history and ' + esc(m.name) + ' is available again.</p><div class="grid2">' + UI.field('Last day at the site', UI.dateInput('rTo', U.today())) + '</div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Release', cls: 'green', onClick: (bg) => {
          const to = UI.dateVal('rTo', bg) || U.today();
          if (d.from && U.dateMs(to) < U.dateMs(d.from)) { UI.mark('rTo', true, bg); UI.toast('The last day is before the deployment began (' + d.from + ')'); return false; }
          m.history.push({ client: d.client, site: d.site, from: d.from, to, shift: d.shift }); m.deploy = blank().deploy; m.status = 'available';
          if (Store.update('manpower', m) === false) return false;
          UI.toast(m.name + ' is available again'); if (done) done();
        } }] });
    },

    // ------------------------------------------------------------ in and out
    // The employees under HR, copied onto the roster (the ones not on it by code or name)
    fromEmployees(done) {
      const all = global.HR && HR.employees ? HR.employees() : Store.list('employees').filter(e => e.active !== false), have = list();
      const emps = all.filter(e => String(e.name || '').trim() && !have.some(m => (e.code && lower(m.code) === lower(e.code)) || lower(m.name) === lower(e.name)));
      if (!emps.length) { UI.alert('From Employees', all.length ? 'Every employee under HR is already on the roster.' : 'There are no employees under HR > Employees. Add members here directly: a member does not have to be on the payroll.'); return; }
      const bg = UI.modal({ title: 'Add members from Employees', focus: false,
        body: '<div class="hint">Copies the name, code, designation, mobile, joining date, Aadhaar, PAN, UAN, ESI number and bank account. Skills, rates and deployment are then filled in here; the salary is not copied.</div><div class="qbar"><input id="feFind" placeholder="Search name, code, designation or department"><label class="check" style="white-space:nowrap"><input type="checkbox" id="feAll"> All</label></div>' +
          '<div id="feList" style="max-height:48vh;overflow:auto">' + emps.map(e => '<label class="check" data-f="' + esc([e.name, e.code, e.designation, e.department].join(' ').toLowerCase()) + '" style="border-bottom:1px dashed var(--border)"><input type="checkbox" value="' + esc(e.id) + '"> <span><b>' + esc(e.name) + '</b><span class="muted"> ' + esc([e.code, e.designation, e.department].filter(Boolean).join(' · ')) + '</span></span></label>').join('') + '</div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Add to roster', cls: 'green', onClick: (bg) => {
          const ids = new Set($$('#feList input:checked', bg).map(x => x.value));
          if (!ids.size) { UI.toast('Tick the employees to add'); return false; }
          const l = list();
          emps.filter(e => ids.has(String(e.id))).forEach(e => l.push(Object.assign(blank(), { id: U.uid(), createdAt: Date.now(), code: e.code || '', name: String(e.name).trim(), trade: e.designation || '', phone: e.phone || '', address: e.address || '', doj: e.doj || U.today(), aadhaar: e.aadhaar || '', pan: e.pan || '', uan: e.uan || '', esiNo: e.esiNo || '', bankName: e.bankName || '', bankAccount: e.bankAccount || '', bankIfsc: e.bankIfsc || '', empId: e.id })));
          if (Store.saveList('manpower', l) === false) return false;
          UI.toast(ids.size + ' member' + (ids.size === 1 ? '' : 's') + ' added. Fill in their skills and rates.', 4000, 'ok'); if (done) done();
        } }] });
      $('#feFind', bg).addEventListener('input', e => { const q = e.target.value.trim().toLowerCase(); $$('#feList label', bg).forEach(l => { l.style.display = !q || l.dataset.f.includes(q) ? '' : 'none'; }); });
      $('#feAll', bg).addEventListener('change', e => $$('#feList label', bg).filter(l => l.style.display !== 'none').forEach(l => { $('input', l).checked = e.target.checked; }));
    },
    importRows(rows, done) {
      const head = rows.length ? rows[0].map(c => String(c == null ? '' : c).trim().toLowerCase().replace(/[^a-z]/g, '')) : [];
      const at = {}; Object.keys(HEADS).forEach(k => { at[k] = head.findIndex(h => HEADS[k].includes(h)); });
      if (at.name < 0) { UI.alert('Upload Manpower', 'The first row has to carry the column headings, with at least Name. Download the template for the columns.'); return; }
      const cell = (r, k) => at[k] >= 0 && r[at[k]] != null ? String(r[at[k]]).trim() : '';
      const recs = [], bad = [];
      rows.slice(1).forEach((r, i) => {
        const name = cell(r, 'name'); if (!name) return;
        const f = { name }, dep = {}, given = (k, v) => { if (v !== '') f[k] = v; }, line = 'Row ' + (i + 2) + ' (' + name + ')';
        ['code', 'gender', 'father', 'trade', 'education', 'languages', 'address', 'emergency', 'notes', 'uan', 'esiNo', 'bankName', 'bankAccount'].forEach(k => given(k, cell(r, k)));
        given('phone', cell(r, 'phone').replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '')); given('pan', cell(r, 'pan').toUpperCase()); given('aadhaar', cell(r, 'aadhaar').replace(/\s/g, '')); given('bankIfsc', cell(r, 'bankIfsc').toUpperCase());
        ['dob', 'doj', 'pvTill', 'medicalTill', 'endsOn'].forEach(k => given(k, U.sheetDate(cell(r, k))));
        const cat = cell(r, 'category'); if (cat) { const c = CATS.find(x => lower(x).replace(/[^a-z]/g, '') === lower(cat).replace(/[^a-z]/g, '')); if (!c) { bad.push(line + ': the category is one of ' + CATS.join(', ')); return; } f.category = c; }
        const eng = cell(r, 'engagement'); if (eng) f.engagement = ENGAGE.find(x => lower(x) === lower(eng)) || eng;
        const sk = cell(r, 'skills'); if (sk) f.skills = skillsOf({ skills: sk });
        ['experience', 'payRate', 'billRate', 'otRate'].forEach(k => { const v = cell(r, k); if (v !== '') f[k] = num(v); });
        if (cell(r, 'unit')) f.unit = unitOf(cell(r, 'unit'));
        const pv = cell(r, 'pv'); if (pv) f.pv = /^(verified|done|yes|y)$/i.test(pv) ? 'Verified' : /^appl/i.test(pv) ? 'Applied' : 'Not done';
        ['client', 'site', 'shift'].forEach(k => { if (cell(r, k)) dep[k] = cell(r, k); }); ['from', 'till'].forEach(k => { if (cell(r, k)) dep[k] = U.sheetDate(cell(r, k)); });
        const st = cell(r, 'status'); if (st) { const s = STATUS.find(x => lower(x[1]) === lower(st) || x[0] === lower(st)); if (!s) { bad.push(line + ': the status is one of ' + STATUS.map(x => x[1]).join(', ')); return; } f.status = s[0]; } else if (dep.client || dep.site) f.status = 'deployed';
        if (Object.keys(dep).length) f.dep = dep;
        if (f.status === 'deployed' && !dep.client && !dep.site) { bad.push(line + ': a deployed member needs the client or the site'); return; }
        if (f.phone && !/^[6-9][0-9]{9}$/.test(f.phone)) { bad.push(line + ': the mobile number is not 10 digits'); return; }
        if (f.pan && !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(f.pan)) { bad.push(line + ': PAN is 10 characters, e.g. ABCDE1234F'); return; }
        recs.push(f);
      });
      if (!recs.length && !bad.length) { UI.alert('Upload Manpower', 'No members found in the file. The columns are ' + COLUMNS.join(', ') + ' (download the template).'); return; }
      const l = list(), match = (f) => (f.code && l.find(m => lower(m.code) === lower(f.code))) || l.find(m => lower(m.name) === lower(f.name)) || null;
      const known = recs.filter(f => match(f)).length;
      UI.modal({ title: 'Upload Manpower', focus: false, body: '<p>' + recs.length + ' member' + (recs.length === 1 ? '' : 's') + ' in the file: <b>' + (recs.length - known) + '</b> new, <b>' + known + '</b> already on the roster (by code or name).' + (bad.length ? ' <b>' + bad.length + '</b> row' + (bad.length === 1 ? '' : 's') + ' cannot be read and will be skipped.' : '') + '</p>' + UI.modeField('Members') +
          '<div class="hint">Upsert changes only the cells that are filled in; a blank cell leaves the value as it is.</div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Upload', cls: 'green', onClick: (bg) => {
          const mode = UI.modeOf(bg), r = { inserted: 0, updated: 0, unchanged: 0, skipped: bad.length, lines: bad.slice() };
          let max = 0; l.forEach(x => { const m = /(\d+)$/.exec(x.code || ''); if (m) max = Math.max(max, +m[1]); });
          recs.forEach(f => {
            const dep = f.dep; delete f.dep;
            const ex = match(f);
            if (!ex) { const o = Object.assign(blank(), f, { id: U.uid(), createdAt: Date.now() }); if (dep && o.status === 'deployed') o.deploy = Object.assign(o.deploy, dep, { from: dep.from || U.today() }); if (!o.code) o.code = 'MP' + String(++max).padStart(3, '0'); l.push(o); r.inserted++; return; }
            if (mode === 'insert') { r.skipped++; r.lines.push(f.name + ': already on the roster, left as it is'); return; }
            if (lower(ex.name) === lower(f.name)) f.name = ex.name; // the name as it is written on the roster
            const before = JSON.stringify(full(ex)), o = Object.assign(full(ex), f);
            if (o.status === 'deployed') o.deploy = Object.assign(o.deploy, dep || {}, { from: (dep && dep.from) || o.deploy.from || U.today() }); else if (f.status) o.deploy = blank().deploy;
            if (JSON.stringify(o) === before) { r.unchanged++; return; }
            Object.assign(ex, o, { updatedAt: Date.now() }); r.updated++;
          });
          if (Store.saveList('manpower', l) === false) return false;
          UI.importResult('Manpower uploaded', r, done);
        } }] });
    },
    exportXls(every) {
      UI.xls('Manpower', COLUMNS, every.map(m => [m.code, m.name, m.gender, m.dob, m.father, m.phone, m.trade, m.category, skillsOf(m).join(', '), m.experience, m.education, m.languages, m.engagement, m.doj, statusName(statusOf(m)), m.deploy.client, m.deploy.site, m.deploy.from, m.deploy.till, m.deploy.shift, m.payRate, m.billRate, (UNITS.find(u => u[0] === m.unit) || UNITS[0])[1], m.otRate,
        m.aadhaar, m.pan, m.uan, m.esiNo, m.bankName, m.bankAccount, m.bankIfsc, m.pv, m.pvTill, m.medicalTill, m.endsOn, m.address, m.emergency, m.notes]));
    },
    // The register of workmen in the columns of Form XIII (Contract Labour Central Rules, rule 75), one line a member
    registerRows(every) { return every.map((m, i) => { const last = m.history[m.history.length - 1], gone = statusOf(m) === 'inactive'; return [i + 1, m.name, [num(U.dateMs(m.dob)) ? Math.floor((todayMs() - U.dateMs(m.dob)) / (365.25 * 86400000)) + ' yrs' : '', m.gender].filter(Boolean).join(' / '), m.father, m.trade, m.address, m.deploy.client || m.deploy.site ? [m.deploy.client, m.deploy.site].filter(Boolean).join(', ') : '', m.doj, gone ? (last && last.to) || m.endsOn || '' : '', gone ? m.notes : '']; }); },
    register(every) {
      if (!every.length) { UI.toast('No members on the roster yet'); return; }
      UI.pdf('Register of Workmen', 'Employed by the contractor · in the columns of Form XIII · ' + every.length + ' member' + (every.length === 1 ? '' : 's') + ' as on ' + U.today(), ['Sl', 'Name and surname', 'Age / sex', 'Father\'s / husband\'s name', 'Nature of employment / designation', 'Permanent home address', 'Deployed at (principal employer, site)', 'Date of commencement', 'Date of termination', 'Reasons / remarks'], this.registerRows(every), { widths: ['4%', '14%', '7%', '12%', '12%', '17%', '14%', '7%', '7%', '6%'] });
    }
  };

  App.routes.manpower = (p) => { p = p || {}; if (!p.tab) p.tab = 'members'; Manpower.screen(p); App.markNav('manpower', { tab: p.tab }); };
  global.Manpower = Manpower;
})(window);
