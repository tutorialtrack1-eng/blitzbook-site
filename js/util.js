/* BlitzBook web portal - shared helpers (formatting, validation, numbering). Mirrors MainActivity.java. */
(function (global) {
  'use strict';

  const STATES = [
    'Andhra Pradesh (37)', 'Telangana (36)', 'Delhi (07)', 'Tamil Nadu (33)', 'Karnataka (29)', 'Maharashtra (27)',
    'Gujarat (24)', 'Uttar Pradesh (09)', 'West Bengal (19)', 'Rajasthan (08)', 'Kerala (32)', 'Bihar (10)',
    'Madhya Pradesh (23)', 'Haryana (06)', 'Punjab (03)', 'Odisha (21)', 'Assam (18)', 'Chhattisgarh (22)',
    'Jharkhand (20)', 'Uttarakhand (05)', 'Himachal Pradesh (02)', 'Goa (30)', 'Arunachal Pradesh (12)',
    'Manipur (14)', 'Meghalaya (17)', 'Mizoram (15)', 'Nagaland (13)', 'Sikkim (11)', 'Tripura (16)',
    'Jammu and Kashmir (01)', 'Ladakh (38)', 'Chandigarh (04)', 'Puducherry (34)',
    'Andaman and Nicobar Islands (35)', 'Dadra and Nagar Haveli and Daman and Diu (26)', 'Lakshadweep (31)'
  ];
  /* ---- the country a company keeps its books in (Company Profile, "Country"; company.country, 'IN' until chosen).
     It decides what the tax is called and how it is worked out, the tax number of a business, the currency of the
     books, the states, the tax rates offered and the bank code. The books keep one shape everywhere: a country with
     a single tax (VAT in the UAE, sales tax in the US, GST in Australia) carries it where India carries IGST, and
     its CGST and SGST stay nil. India is left exactly as it was. */
  const st = (names) => names.split('|');
  const REGIONS = {
    IN: { code: 'IN', name: 'India', currency: 'INR', symbol: '₹', coin: 'rupees', sub: 'Paise', tax: 'GST', taxId: 'GSTIN', taxIdHint: '15 characters, e.g. 37ABCDE1234F1ZZ', itemCode: 'HSN / SAC', split: true,
      rates: ['0', '5', '18', '40', '3', '0.25'], defRate: '18', fyMonth: 4, bankCode: 'IFSC Code', stateWord: 'State', returns: 'GST Returns', law: 'India', adviser: 'chartered accountant', dial: '91' },
    AE: { code: 'AE', name: 'United Arab Emirates', currency: 'AED', symbol: 'AED', coin: 'dirhams', sub: 'Fils', tax: 'VAT', taxId: 'TRN', taxIdHint: '15 digits, e.g. 100123456700003', itemCode: 'HS Code', split: false,
      rates: ['5', '0'], defRate: '5', fyMonth: 1, bankCode: 'IBAN', stateWord: 'Emirate', returns: 'VAT Returns', law: 'the United Arab Emirates', adviser: 'tax agent or accountant', dial: '971',
      states: st('Abu Dhabi (AZ)|Dubai (DU)|Sharjah (SH)|Ajman (AJ)|Umm Al Quwain (UQ)|Ras Al Khaimah (RK)|Fujairah (FU)') },
    US: { code: 'US', name: 'United States', currency: 'USD', symbol: '$', coin: 'dollars', sub: 'Cents', tax: 'Sales Tax', taxId: 'Tax ID', taxIdHint: 'EIN or state sales tax permit number', itemCode: 'SKU / Code', split: false,
      rates: ['0', '4', '5', '6', '6.25', '7', '7.25', '8', '8.25', '8.875', '9', '10'], defRate: '0', fyMonth: 1, bankCode: 'Routing Number', stateWord: 'State', returns: 'Sales Tax Returns', law: 'the United States and the state the business is in', adviser: 'CPA or tax adviser', dial: '1',
      states: st('Alabama (AL)|Alaska (AK)|Arizona (AZ)|Arkansas (AR)|California (CA)|Colorado (CO)|Connecticut (CT)|Delaware (DE)|District of Columbia (DC)|Florida (FL)|Georgia (GA)|Hawaii (HI)|Idaho (ID)|Illinois (IL)|Indiana (IN)|Iowa (IA)|Kansas (KS)|Kentucky (KY)|Louisiana (LA)|Maine (ME)|Maryland (MD)|Massachusetts (MA)|Michigan (MI)|Minnesota (MN)|Mississippi (MS)|Missouri (MO)|Montana (MT)|Nebraska (NE)|Nevada (NV)|New Hampshire (NH)|New Jersey (NJ)|New Mexico (NM)|New York (NY)|North Carolina (NC)|North Dakota (ND)|Ohio (OH)|Oklahoma (OK)|Oregon (OR)|Pennsylvania (PA)|Rhode Island (RI)|South Carolina (SC)|South Dakota (SD)|Tennessee (TN)|Texas (TX)|Utah (UT)|Vermont (VT)|Virginia (VA)|Washington (WA)|West Virginia (WV)|Wisconsin (WI)|Wyoming (WY)') },
    AU: { code: 'AU', name: 'Australia', currency: 'AUD', symbol: '$', coin: 'dollars', sub: 'Cents', tax: 'GST', taxId: 'ABN', taxIdHint: '11 digits, e.g. 51 824 753 556', itemCode: 'Item Code', split: false,
      rates: ['10', '0'], defRate: '10', fyMonth: 7, bankCode: 'BSB', stateWord: 'State', returns: 'BAS / GST Returns', law: 'Australia', adviser: 'registered tax or BAS agent', dial: '61',
      states: st('New South Wales (NSW)|Victoria (VIC)|Queensland (QLD)|Western Australia (WA)|South Australia (SA)|Tasmania (TAS)|Australian Capital Territory (ACT)|Northern Territory (NT)') }
  };
  const COUNTRIES = Object.keys(REGIONS).map(k => [k, REGIONS[k].name]);
  // The country of the open company. Asked for with every amount drawn, so the answer is kept for a moment.
  let regionAt = null;
  function region() {
    const S = global.Store, uid = S && S.uid != null ? S.uid : null;
    if (uid == null) return REGIONS.IN;
    const now = Date.now();
    if (regionAt && regionAt.uid === uid && now - regionAt.at < 1500) return regionAt.r;
    let r = REGIONS.IN; try { r = REGIONS[String(S.company().country || 'IN').toUpperCase()] || REGIONS.IN; } catch (e) { /* no books open */ }
    regionAt = { uid, r, at: now };
    return r;
  }
  function regionReset() { regionAt = null; }
  const isIndia = () => region().code === 'IN';
  /* Where to write when BlitzBook itself does not work: the server cannot be reached, a screen breaks, something
     could not be loaded. withHelp adds the address to such a message (once), and leaves every other message alone;
     UI.toast and UI.alert pass what they show through it, so a message written later gets it as well. */
  const SUPPORT = 'info@blitzbook.co.in';
  const HELP_RE = /cannot reach|could not reach (?!ifsc)|can't reach|no connection|not signed in to the server|could not be (loaded|checked|read|copied|sent|removed|changed)|could not (sync|fetch|open the page|start)|check the (internet )?connection|connect to the internet|went wrong|not reachable|unreachable|is not answering/i;
  function withHelp(msg) { const t = String(msg == null ? '' : msg); return !t || t.includes(SUPPORT) || !HELP_RE.test(t) ? t : t.replace(/\s+$/, '') + (/[.!?:]$/.test(t.trim()) ? '' : '.') + ' If the problem continues, write to ' + SUPPORT + '.'; }
  // The tax rates offered: the country's own, or the ones the company typed for itself (Company Profile)
  function taxRates() {
    const r = region(); if (r.code === 'IN') return r.rates;
    let own = []; try { own = String(global.Store.company().taxRates || '').split(/[,\s;]+/).map(x => x.replace(/%$/, '')).filter(x => x !== '' && isFinite(+x) && +x >= 0 && +x <= 100).map(x => String(+x)); } catch (e) { own = []; }
    return own.length ? Array.from(new Set(own)) : r.rates;
  }
  function defaultRate() { const l = taxRates(), d = region().defRate; return l.includes(d) ? d : l[0]; }
  const GSTIN_FORM = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/, DUMMY_GSTIN_SAY = 'Use a dummy GSTIN only, one with a dummy PAN in it such as AAACA1234A: a real GSTIN is not entered in the training. Press Fill a dummy GSTIN';
  const isDummyGstin = (g) => /^[0-9]{2}AAA[PCFHTAG][A-Z][0-9]{4}A[0-9A-Z]Z[0-9A-Z]$/.test(String(g || '').trim().toUpperCase());
  // A tax number that is already in the books, for what reads them (returns, reports): the form alone for a student
  const knownTaxId = (value) => region().code === 'IN' && global.App && App.student && App.student() ? GSTIN_FORM.test(String(value || '').trim().toUpperCase()) || !String(value || '').trim() : isValidTaxId(value);
  // The tax number of a business in the open company's country: GSTIN, TRN (15 digits), ABN (11 digits, checked) or a US tax ID. Blank is accepted.
  function isValidTaxId(value) {
    const r = region();
    // A student login keeps dummy books: a GSTIN in the right form is enough there, its check character is not tested;
    // the PAN in it has to be a dummy one (training.js), so that nobody's real number is used
    if (r.code === 'IN' && global.App && App.student && App.student()) { const t = String(value || '').trim().toUpperCase(); if (!t) return true; if (!GSTIN_FORM.test(t)) return false; if (isDummyGstin(t) || t === String(global.Store.company().gstin || '')) return true; U.notDummyAt = Date.now(); return false; }
    if (r.code === 'IN') return isValidGstin(value);
    const g = String(value || '').trim().toUpperCase(); if (!g) return true;
    if (r.code === 'AE') return /^\d{15}$/.test(g);
    if (r.code === 'AU') { const d = g.replace(/\s+/g, ''); if (!/^\d{11}$/.test(d)) return false; const w = [10, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19]; return d.split('').reduce((t, c, i) => t + (+c - (i === 0 ? 1 : 0)) * w[i], 0) % 89 === 0; }
    return /^[A-Z0-9][A-Z0-9 -]{3,19}$/.test(g);
  }
  /* ---- the mobile number of an account (login, registration, members). An Indian number is kept as its ten digits,
     as it always was; a number of any other country is kept with its country code, "+971501234567". */
  const ACCOUNT_PHONE = /^[6-9][0-9]{9}$|^\+[1-9][0-9]{6,14}$/;
  const isAccountPhone = (p) => ACCOUNT_PHONE.test(String(p || ''));
  // The countries offered when registering: [code, name, dialling code]; '' = any other country, typed with its code
  const DIAL = Object.keys(REGIONS).map(k => [k, REGIONS[k].name, REGIONS[k].dial]).concat([['', 'Another country', '']]);
  // What is typed in the mobile box of a country, as the number kept for the account ('' when it cannot be one)
  function accountPhone(country, typed) {
    let t = String(typed || '').trim().replace(/[\s().-]/g, '').replace(/^00/, '+');
    const r = REGIONS[country];
    if (country === 'IN') { t = t.replace(/^\+91/, '').replace(/^0/, ''); return /^[6-9][0-9]{9}$/.test(t) ? t : ''; }
    if (r) { if (t.startsWith('+' + r.dial)) t = t.slice(r.dial.length + 1); if (t.startsWith('+')) return ''; t = '+' + r.dial + t.replace(/^0/, ''); }
    return /^\+[1-9][0-9]{6,14}$/.test(t) && !/^\+91/.test(t) ? t : /^\+91[6-9][0-9]{9}$/.test(t) ? t.slice(3) : '';
  }
  // What someone types to say who they are (login, reset, adding a member): an email in small letters, or a mobile number without its spaces
  function identity(typed) {
    const t = String(typed || '').trim().toLowerCase(); if (!t || t.includes('@')) return t;
    const p = t.replace(/[\s().-]/g, '').replace(/^00/, '+');
    return /^\+91[6-9][0-9]{9}$/.test(p) ? p.slice(3) : /^\+?[0-9]+$/.test(p) ? p : t;
  }
  // { country, national } of a kept number, for the registration form; and the number as it is shown
  function splitPhone(p) { p = String(p || ''); if (!p.startsWith('+')) return { country: 'IN', national: p }; const k = Object.keys(REGIONS).find(c => c !== 'IN' && p.startsWith('+' + REGIONS[c].dial)); return k ? { country: k, national: p.slice(REGIONS[k].dial.length + 1) } : { country: '', national: p }; }
  const showPhone = (p) => String(p || '').startsWith('+') ? String(p) : '+91 ' + p;
  const taxIdError = (who) => 'Enter a valid ' + (who ? who + ' ' : '') + region().taxId + ' (' + region().taxIdHint + ')';

  const UQC_CODES = ['UNT', 'NOS', 'KGS', 'BAG', 'BDL', 'BOX', 'BTL', 'BUN', 'CAN', 'CBM', 'CCM', 'CMS', 'CTN', 'DOZ', 'DRM', 'GMS', 'GRS', 'LTR', 'MTR', 'MLT', 'PAC', 'PCS', 'PRS', 'QTL', 'ROL', 'SET', 'SQF', 'SQM', 'SQY', 'TON', 'TUB', 'YDS', 'OTH'];
  const PAYMENT_MODES = ['Cash', 'Online', 'Cheque', 'Credit'];
  const GST_REG_TYPES = ['Regular', 'Composition', 'Unregistered'];
  const LINE_OF_ACTIVITIES = ['Food and Beverages', 'Hotel and Accommodation', 'Rental Services', 'Retailer', 'Services', 'Marketing Agency', 'IT Sector', 'Manufacturing', 'Wholesale', 'Textile', 'Transporter', 'Construction', 'Real Estate', 'Medical', 'General'];
  // What a Food and Beverages business does: only a restaurant bills by table and steward on a thermal receipt
  const FNB_ACTIVITY = 'Food and Beverages', FNB_TYPES = ['Restaurant', 'Trading', 'Wholesale and Distribution'];
  // A company whose line of activity makes it a restaurant, cafe or canteen (a Food and Beverages trader or distributor is not)
  function isRestaurantCo(c) { const a = String((c && c.activity) || '').toLowerCase(), t = String((c && c.activitySub) || '').toLowerCase(); if (/accommodation/.test(a)) return false; if (/restaurant|hotel|cafe|canteen/.test(a)) return true; return /food|beverage/.test(a) && (!t || t === 'restaurant'); }
  // What a Services company does (Company Profile, serviceType): a manpower and staffing agency bills staff-wise,
  // a line per person deployed (name, employee ID, designation, days or hours worked, rate, amount, advances)
  const EDUCATION_SERVICE = 'Education and Training Services';   // of the training companies alone (Companies.trains)
  const SERVICE_ACTIVITY = 'Services', STAFFING_SERVICE = 'Manpower and Staffing Services', SERVICE_TYPES = ['General Services', 'Professional and Consulting Services', 'IT and Software Services', 'Design and Marketing Services', 'Repair and Maintenance Services', 'Facility Management Services', 'Education and Training Services', STAFFING_SERVICE];
  // A hotel, resort, guest house, homestay, lodge, hostel or service apartment: rooms let by the night (hotel.js).
  // Its own restaurant is a second line of business (Company > Businesses & Tabs), not this one.
  const HOTEL_ACTIVITY = 'Hotel and Accommodation';
  function isHotelCo(c) { return String((c && c.activity) || '') === HOTEL_ACTIVITY; }
  // Property let by the month: buildings, rooms or flats, beds (a PG or a hostel) and the furniture in them (rental.js)
  const RENTAL_ACTIVITY = 'Rental Services';
  function isRentalCo(c) { return String((c && c.activity) || '') === RENTAL_ACTIVITY; }
  // An accountant, a tax professional or a consultant (Services > Professional and Consulting Services): the Professionals
  // group (the project report for a bank loan, professional.js) is theirs
  const PROFESSIONAL_SERVICE = 'Professional and Consulting Services';
  function isProfessionalCo(c) { return String((c && c.activity) || '') === SERVICE_ACTIVITY && /professional/i.test(String((c && c.serviceType) || '')); }
  // The lines of activity that keep no stock of goods: services, staffing, a professional practice, transport, letting,
  // accommodation, real estate. Every other line (a line of an older version too) keeps goods and has the Inventory
  // group; these are asked whether they keep stock too (Company Profile)
  // A marketing agency and an IT company are services businesses with lines of their own: the Projects group with
  // the engagements of their trade (projects.js, TEMPLATES) and their own quick items on the invoice (invoice.js)
  const MARKETING_ACTIVITY = 'Marketing Agency', IT_ACTIVITY = 'IT Sector', SERVICE_LINES = [SERVICE_ACTIVITY, MARKETING_ACTIVITY, IT_ACTIVITY];
  // The roles of the software development life cycle: what an employee of an IT company is (HR > Employees, the
  // designation) and what a member of a project's team does on it (projects.js, the team of an engagement)
  const SDLC_ROLES = ['Project Manager', 'Product Owner', 'Business Analyst', 'Solution Architect', 'Tech Lead', 'UI / UX Designer', 'Frontend Developer', 'Backend Developer', 'Full Stack Developer', 'Mobile Developer',
    'QA / Test Engineer', 'DevOps Engineer', 'Database Administrator', 'Security Engineer', 'Scrum Master', 'Technical Writer', 'Support Engineer', 'Release Manager'];
  const NO_GOODS_LINES = [SERVICE_ACTIVITY, MARKETING_ACTIVITY, IT_ACTIVITY, STAFFING_SERVICE, PROFESSIONAL_SERVICE, 'Transporter', 'Hotel and Accommodation', 'Rental Services', 'Real Estate'];
  function keepsGoods(lines) { return (lines || []).some(l => !NO_GOODS_LINES.includes(l)); }
  function isStaffingCo(c) { return String((c && c.activity) || '') === SERVICE_ACTIVITY && /manpower|staffing/i.test(String((c && c.serviceType) || '')); }
  /* A small writer of Excel workbooks (.xlsx), for sheets that must open in Excel as a workbook with its formulas (the
     wage sheet of a manpower invoice): xlsx(sheets) gives the bytes of the file. A sheet is { name, cols: [widths in
     characters], merges: ['F1:Q1'], rows: [[cell, ...]] }; a cell is a number, a text, null, or { v: value, f: 'formula
     without the = sign', b: bold, n: 2 decimals, c: centred, fill: shaded }. The parts are stored in the zip without compression. */
  function xlsx(sheets) {
    const x = (t) => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
    const colName = (i) => { let s = ''; for (i++; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s; };
    // styles: bit 0 bold, bit 1 two decimals, bit 2 centred and wrapped, bit 3 shaded
    const styleOf = (c) => (c.b ? 1 : 0) | (c.n ? 2 : 0) | (c.c ? 4 : 0) | (c.fill ? 8 : 0);
    const xfs = Array.from({ length: 16 }, (_, k) => '<xf numFmtId="' + (k & 2 ? 4 : 0) + '" fontId="' + (k & 1 ? 1 : 0) + '" fillId="' + (k & 8 ? 2 : 0) + '" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyNumberFormat="1"' + (k & 4 ? ' applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>' : '/>')).join('');
    const styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="10"/><name val="Calibri"/></font><font><b/><sz val="10"/><name val="Calibri"/></font></fonts>' +
      '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFDDEBF7"/><bgColor indexed="64"/></patternFill></fill></fills>' +
      '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color auto="1"/></left><right style="thin"><color auto="1"/></right><top style="thin"><color auto="1"/></top><bottom style="thin"><color auto="1"/></bottom><diagonal/></border></borders>' +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="17"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' + xfs + '</cellXfs></styleSheet>';
    const sheetXml = (sh) => '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      (sh.cols && sh.cols.length ? '<cols>' + sh.cols.map((w, i) => '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>').join('') + '</cols>' : '') + '<sheetData>' +
      sh.rows.map((r, ri) => '<row r="' + (ri + 1) + '">' + r.map((c, ci) => {
        if (c == null || c === '') return '';
        const o = typeof c === 'object' ? c : { v: c }, ref = colName(ci) + (ri + 1), st = ' s="' + (styleOf(o) + 1) + '"';
        if (o.f) return '<c r="' + ref + '"' + st + '><f>' + x(o.f) + '</f>' + (typeof o.v === 'number' && isFinite(o.v) ? '<v>' + o.v + '</v>' : '') + '</c>';
        if (typeof o.v === 'number' && isFinite(o.v)) return '<c r="' + ref + '"' + st + '><v>' + o.v + '</v></c>';
        return o.v == null || o.v === '' ? '<c r="' + ref + '"' + st + '/>' : '<c r="' + ref + '"' + st + ' t="inlineStr"><is><t xml:space="preserve">' + x(o.v) + '</t></is></c>';
      }).join('') + '</row>').join('') + '</sheetData>' +
      (sh.merges && sh.merges.length ? '<mergeCells count="' + sh.merges.length + '">' + sh.merges.map(m => '<mergeCell ref="' + m + '"/>').join('') + '</mergeCells>' : '') + '</worksheet>';
    const names = []; sheets.forEach((sh, i) => { let n = String(sh.name || 'Sheet' + (i + 1)).replace(/[\\\/\?\*\[\]:]/g, ' ').trim().slice(0, 31) || 'Sheet' + (i + 1); while (names.includes(n.toLowerCase())) n = n.slice(0, 28) + ' ' + (i + 1); names.push(n.toLowerCase()); sh._n = n; });
    const files = [
      ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' + sheets.map((s, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('') + '</Types>'],
      ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
      ['xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' + sheets.map((s, i) => '<sheet name="' + x(s._n) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join('') + '</sheets><calcPr fullCalcOnLoad="1"/></workbook>'],
      ['xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + sheets.map((s, i) => '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join('') + '<Relationship Id="rId' + (sheets.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
      ['xl/styles.xml', styles]
    ].concat(sheets.map((s, i) => ['xl/worksheets/sheet' + (i + 1) + '.xml', sheetXml(s)]));
    // the zip, every part stored as it is
    const enc = new TextEncoder(), table = xlsx.crc || (xlsx.crc = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })());
    const crc = (b) => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = table[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
    const parts = [], central = []; let off = 0;
    const u16 = (v) => [v & 255, (v >>> 8) & 255], u32 = (v) => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
    files.forEach(([name, text]) => {
      const nb = enc.encode(name), data = enc.encode(text), c = crc(data);
      const head = [0x50, 0x4B, 3, 4].concat(u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(c), u32(data.length), u32(data.length), u16(nb.length), u16(0));
      central.push([0x50, 0x4B, 1, 2].concat(u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(c), u32(data.length), u32(data.length), u16(nb.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(off)), nb);
      parts.push(new Uint8Array(head), nb, data); off += head.length + nb.length + data.length;
    });
    let csize = 0; const cparts = central.map(p => { const u = p instanceof Uint8Array ? p : new Uint8Array(p); csize += u.length; return u; });
    const end = new Uint8Array([0x50, 0x4B, 5, 6].concat(u16(0), u16(0), u16(files.length), u16(files.length), u32(csize), u32(off), u16(0)));
    const all = parts.concat(cparts, [end]), out = new Uint8Array(all.reduce((t, p) => t + p.length, 0)); let at = 0;
    all.forEach(p => { out.set(p, at); at += p.length; });
    return out;
  }
  /* The wage sheet of a manpower invoice billed on salary (invoice.js, staff.basis 'salary'; manpower.js, wageSheet):
     the monthly salary of a person split into its heads, the employer's and the employee's PF and ESI on the basic,
     professional tax by the slab, and the same again for the days present out of the days of the month. What the
     client is billed for the person is the pro-rata CTC: the pro-rata earnings and the employer's PF and ESI. */
  const WAGE = { basic: 50, hra: 30, conv: 10, spl: 10, pfEr: 13, esiEr: 3.25, pfEe: 12, esiEe: 0.75, pt: [[15000, 150], [20000, 200]] };
  /* The salary structure a company bills on (Settings record, `wage`; an invoice keeps the one it was made with as
     staff.wage): the heads as percentages of the monthly salary, the employer's and the employee's PF and ESI as
     percentages of the basic, and the slabs of professional tax as [earnings above, tax a month], lowest first.
     wageNorm gives a whole, valid structure out of whatever was kept: a figure missing or out of range is the usual one. */
  function wageNorm(w) {
    w = w && typeof w === 'object' ? w : {};
    const pct = (k) => { const v = w[k]; return v === '' || v == null || !isFinite(+v) || +v < 0 || +v > 100 ? WAGE[k] : +v; };
    const o = { basic: pct('basic'), hra: pct('hra'), conv: pct('conv'), spl: pct('spl'), pfEr: pct('pfEr'), esiEr: pct('esiEr'), pfEe: pct('pfEe'), esiEe: pct('esiEe') };
    const src = Array.isArray(w.pt) ? w.pt : WAGE.pt;
    o.pt = src.map(x => [num(x && x[0]), num(x && x[1])]).filter(x => x[0] >= 0 && x[1] > 0).sort((x, y) => x[0] - y[0]);
    return o;
  }
  // Professional tax of a month: the tax of the highest slab the earnings are above (the usual slabs unless given)
  function wagePt(earn, slabs) { let t = 0; (Array.isArray(slabs) ? slabs : WAGE.pt).forEach(x => { if (earn > num(x[0])) t = num(x[1]); }); return t; }
  // The same as an Excel formula on a cell: IF(x>20000,200,IF(x>15000,150,0))
  function wagePtFormula(cell, slabs) { return (Array.isArray(slabs) ? slabs : WAGE.pt).slice().sort((x, y) => num(x[0]) - num(y[0])).reduce((f, x) => 'IF(' + cell + '>' + num(x[0]) + ',' + num(x[1]) + ',' + f + ')', '0'); }
  function wageRow(gross, mdays, present, w) {
    w = wageNorm(w);
    const g = num(gross), d = num(mdays) > 0 ? num(mdays) : 30, f = num(present) / d;
    const side = (earn) => { const basic = earn * w.basic / 100, o = { basic, hra: earn * w.hra / 100, conv: earn * w.conv / 100, spl: earn * w.spl / 100, earn, pfEr: basic * w.pfEr / 100, esiEr: basic * w.esiEr / 100, pfEe: basic * w.pfEe / 100, esiEe: basic * w.esiEe / 100, pt: wagePt(earn, w.pt) };
      o.ctc = o.earn + o.pfEr + o.esiEr; o.net = o.earn - o.pfEe - o.esiEe - o.pt; return o; };
    return { mdays: d, present: num(present), full: side(g), pro: side(g * f) };
  }
  // The advances on the staff sheet of a manpower invoice: taken off the invoice total after GST (what is left is payable)
  function staffAdvance(inv) { return inv && inv.staff && inv.kind !== 'challan' ? round2((inv.items || []).reduce((t, it) => t + (it.staff ? Math.max(0, num(it.staff.advance)) : 0), 0)) : 0; }
  const STAFF_UNITS = { DAY: 'days', HRS: 'hrs', MON: 'months' };
  function staffUnit(uqc) { return STAFF_UNITS[String(uqc || '').toUpperCase()] || String(uqc || ''); }
  function activityText(c) { const a = c && c.activity && !String(c.activity).startsWith('Select') ? c.activity : 'General'; return a === FNB_ACTIVITY && c.activitySub ? a + ' · ' + c.activitySub : isStaffingCo(c) || isProfessionalCo(c) ? a + ' · ' + c.serviceType : a; }
  const DEFAULT_INVOICE_FORMAT = '####';
  // Item names with a well-known HSN code: typing one fills the HSN column, as in the app
  const HSN_MAP = { 'Sofa': '9401', 'Chair': '9401', 'Bed': '9403', 'Dining Table': '9403', 'Cupboard': '9403', 'Wardrobe': '9403', 'Office Chair': '9401', 'Wooden Table': '9403',
    'Mattress': '9404', 'Cushion': '9404', 'Cabinet': '9403', 'Center Table': '9403', 'Recliner': '9401', 'Stool': '9401', 'Dressing Table': '9403' };
  // Bank name from the first four letters of an IFSC code, used when the online lookup cannot be reached
  const BANK_IFSC = { UTIB: 'Axis Bank Ltd.', SBIN: 'State Bank of India', HDFC: 'HDFC Bank Ltd.', ICIC: 'ICICI Bank Ltd.', PUNB: 'Punjab National Bank', BARB: 'Bank of Baroda', CNRB: 'Canara Bank',
    UBIN: 'Union Bank of India', KKBK: 'Kotak Mahindra Bank Ltd.', INDB: 'IndusInd Bank Ltd.', YESB: 'Yes Bank Ltd.', IDFB: 'IDFC FIRST Bank Ltd.', MAHB: 'Bank of Maharashtra', IOBA: 'Indian Overseas Bank',
    CBIN: 'Central Bank of India', BKID: 'Bank of India', PSIB: 'Punjab & Sind Bank', UCOB: 'UCO Bank', IDIB: 'Indian Bank', DBSS: 'DBS Bank India Ltd.', HSBC: 'HSBC Bank', SCBL: 'Standard Chartered Bank',
    CITI: 'Citibank N.A.', FDRL: 'Federal Bank Ltd.', KARB: 'Karnataka Bank Ltd.', KVBL: 'Karur Vysya Bank', TMBL: 'Tamilnad Mercantile Bank Ltd.', SIBL: 'The South Indian Bank Ltd.', CSBK: 'CSB Bank Ltd.',
    RBLN: 'RBL Bank Ltd.', AUBL: 'AU Small Finance Bank Ltd.', ESFB: 'Equitas Small Finance Bank Ltd.', UJVN: 'Ujjivan Small Finance Bank Ltd.', JAKA: 'Jammu & Kashmir Bank Ltd.', BAND: 'Bandhan Bank Ltd.',
    PYTM: 'Paytm Payments Bank', IPPB: 'India Post Payments Bank' };

  function num(v) {
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    const n = parseFloat(String(v == null ? '' : v).replace(/[₹$,\s]|AED/g, ''));
    return isFinite(n) ? n : 0;
  }
  function round2(v) { return Math.round((num(v) + Number.EPSILON) * 100) / 100; }

  // 1234567.5 -> "12,34,567.50" (Indian grouping)
  function indianNumber(value) {
    value = num(value);
    // Outside India: commas at the thousands
    if (!isIndia()) return (value < 0 ? '-' : '') + Math.abs(value).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const neg = value < 0; value = Math.abs(value);
    const parts = value.toFixed(2).split('.');
    let whole = parts[0];
    if (whole.length > 3) {
      const last3 = whole.slice(-3);
      let rest = whole.slice(0, -3);
      rest = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
      whole = rest + ',' + last3;
    }
    return (neg ? '-' : '') + whole + '.' + parts[1];
  }
  // Rupees, always (what is printed, the GST returns, anything statutory)
  // (the currency of the open company's country: ₹ in India, AED, $ ...)
  function inr(v) { return region().symbol + ' ' + indianNumber(v); }
  /* The other currencies a company may deal in (currency.js keeps their exchange rates). U.fx is the currency the login
     looks at the books in, { code, rate (rupees for one unit), mode: 'both' | 'only' }, or null for rupees only. */
  const CURRENCIES = [['INR', '₹', 'Indian rupee'], ['USD', '$', 'US dollar'], ['EUR', '€', 'Euro'], ['GBP', '£', 'Pound sterling'], ['AED', 'AED', 'UAE dirham'], ['SAR', 'SAR', 'Saudi riyal'], ['QAR', 'QAR', 'Qatari riyal'], ['KWD', 'KWD', 'Kuwaiti dinar'], ['OMR', 'OMR', 'Omani rial'], ['BHD', 'BHD', 'Bahraini dinar'],
    ['SGD', 'S$', 'Singapore dollar'], ['AUD', 'A$', 'Australian dollar'], ['CAD', 'C$', 'Canadian dollar'], ['NZD', 'NZ$', 'New Zealand dollar'], ['JPY', '¥', 'Japanese yen'], ['CNY', 'CN¥', 'Chinese yuan'], ['HKD', 'HK$', 'Hong Kong dollar'], ['CHF', 'CHF', 'Swiss franc'], ['MYR', 'RM', 'Malaysian ringgit'], ['THB', '฿', 'Thai baht'],
    ['ZAR', 'R', 'South African rand'], ['LKR', 'LKR', 'Sri Lankan rupee'], ['NPR', 'NPR', 'Nepalese rupee'], ['BDT', '৳', 'Bangladeshi taka']].map(c => ({ code: c[0], symbol: c[1], name: c[2] }));
  // An amount in a currency: the symbol and the number with commas at the thousands ($ 1,201.92)
  function fxMoney(v, code, places) { const c = CURRENCIES.find(x => x.code === code), n = Number(v) || 0, p = places == null ? (code === 'JPY' ? 0 : 2) : places; return (c && !(code === 'INR' && !isIndia()) ? c.symbol : code) + ' ' + (n < 0 ? '-' : '') + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: p, maximumFractionDigits: p }); }
  // Every amount of the portal's screens: rupees, with the value in the currency the login chose beside them or instead
  function money(v) { const f = U.fx, r = inr(v); if (!f || !(f.rate > 0)) return r; const c = fxMoney((Number(v) || 0) / f.rate, f.code); return f.mode === 'only' ? c : r + ' (≈ ' + c + ')'; }
  function fmtQty(q) {
    q = num(q);
    if (q === Math.round(q)) return String(q);
    return q.toFixed(3).replace(/0+$/, '');
  }
  function pct(r) { r = num(r); return (r === Math.round(r) ? String(r) : r.toFixed(3).replace(/0+$/, '')) + '%'; }

  const TEENS = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  function twoDigits(n) { n = Math.floor(n); if (n < 20) return TEENS[n]; return TENS[Math.floor(n / 10)] + (n % 10 > 0 ? ' ' + TEENS[n % 10] : ''); }
  // 1234567 -> "One Million Two Hundred And Thirty Four Thousand Five Hundred And Sixty Seven"
  function intlWords(n) {
    n = Math.floor(n); if (n === 0) return 'Zero';
    const three = (x) => (x >= 100 ? TEENS[Math.floor(x / 100)] + ' Hundred' + (x % 100 ? ' And ' : '') : '') + (x % 100 ? twoDigits(x % 100) : '');
    const out = []; [[1e12, 'Trillion'], [1e9, 'Billion'], [1e6, 'Million'], [1e3, 'Thousand']].forEach(u => { if (n >= u[0]) { out.push(three(Math.floor(n / u[0])) + ' ' + u[1]); n %= u[0]; } });
    if (n > 0) out.push(three(n));
    return out.join(' ');
  }
  function toIndianWords(val) {
    val = Math.floor(Math.abs(num(val)));
    if (!isIndia()) return region().currency + ' ' + intlWords(val) + ' only.';
    if (val === 0) return 'INR Zero only.';
    let s = 'INR ', n = val;
    if (n >= 10000000) { s += twoDigits(n / 10000000) + ' Crore '; n %= 10000000; }
    if (n >= 100000) { s += twoDigits(n / 100000) + ' Lakh '; n %= 100000; }
    if (n >= 1000) { s += twoDigits(n / 1000) + ' Thousand '; n %= 1000; }
    if (n >= 100) { s += TEENS[Math.floor(n / 100)] + ' Hundred '; n %= 100; }
    if (n > 0) { if (s !== 'INR ') s += 'And '; s += twoDigits(n) + ' '; }
    return s + 'only.';
  }
  function rupeesPaiseWords(v) {
    v = num(v);
    let r = Math.floor(v + 1e-9), ps = Math.round((v - r) * 100);
    if (ps >= 100) { r++; ps -= 100; }
    let w = toIndianWords(r);
    if (ps > 0) w = w.replace(' only.', '') + ' and ' + twoDigits(ps) + ' ' + region().sub + ' only.';
    return w;
  }

  // GSTIN: state 01-38, PAN, entity number, Z, mod-36 check character. Blank is accepted.
  function isValidGstin(value) {
    const g = String(value || '').trim().toUpperCase();
    if (!g) return true;
    if (!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(g)) return false;
    const state = parseInt(g.slice(0, 2), 10);
    if (state < 1 || state > 38) return false;
    const chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    let sum = 0;
    for (let i = 0; i < 14; i++) {
      const v = chars.indexOf(g[i]) * (i % 2 === 0 ? 1 : 2);
      sum += Math.floor(v / 36) + v % 36;
    }
    return chars[(36 - sum % 36) % 36] === g[14];
  }
  // A phone number of the open company's country: 10 digits in India, 7 to 15 digits (a + in front allowed) elsewhere. Blank is accepted.
  /* The PIN code (India) of an address, kept as a field of its own on the company, a contact and the buyer and the
     consignee of an invoice: the e-way bill and the e-invoice are refused without it (edocs.js).
       isValidPin   blank, or 6 digits that do not begin with 0
       pinOf        the PIN code written in an address: its last 6-digit number
       withPin      the address with the PIN code in it, so that it prints wherever the address does: nothing changes
                    when it is there already; the PIN code it had (was, else the one found in it) is replaced; else
                    it is added at the end
       partyWithPin the same for the name and address of a buyer (the name is the first line and is left alone) */
  function isValidPin(v) { const s = String(v || '').trim(); return !s || /^[1-9][0-9]{5}$/.test(s); }
  function pinOf(text) { const m = String(text || '').match(/\b[1-9]\d{5}\b/g); return m ? m[m.length - 1] : ''; }
  function withPin(address, pin, was) {
    const a = String(address || ''), p = String(pin || '').trim();
    if (!/^[1-9]\d{5}$/.test(p) || new RegExp('\\b' + p + '\\b').test(a)) return a;
    const old = /^[1-9]\d{5}$/.test(String(was || '').trim()) ? String(was).trim() : pinOf(a);
    if (old) { const re = new RegExp('\\b' + old + '\\b', 'g'); let at = -1, m; while ((m = re.exec(a))) at = m.index; if (at >= 0) return a.slice(0, at) + p + a.slice(at + 6); }
    const t = a.replace(/[\s,-]+$/, '');
    return t ? t + ' - ' + p : p;
  }
  function partyWithPin(text, pin, was) {
    const t = String(text || ''), at = t.indexOf('\n'), name = at < 0 ? t : t.slice(0, at), rest = at < 0 ? '' : t.slice(at + 1);
    if (!name.trim() || !/^[1-9]\d{5}$/.test(String(pin || '').trim())) return t;
    return name + '\n' + withPin(rest, pin, was);
  }
  function isValidPhone(v) { const s = String(v || '').trim(); return !s || (isIndia() ? /^[6-9][0-9]{9}$/.test(s) : /^\+?[0-9][0-9 -]{5,16}[0-9]$/.test(s)); }
  // A web address as typed (wellexsamotors.com, https://...) made whole: 'https://host/...', or '' when it is none
  function webUrl(v) { const s = String(v || '').trim(); if (!s || /\s/.test(s)) return ''; try { const u = new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s); return /^https?:$/.test(u.protocol) && /^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(u.hostname) ? u.href : ''; } catch (e) { return ''; } }
  function isValidEmail(v) { const s = String(v || '').trim(); return !s || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s); }

  // The states of the open company's country, each "Name (code)": the GST state codes in India, the usual short codes elsewhere
  function states() { return region().states || STATES; }
  function stateCode(stateLabel) { const m = /\(([A-Z0-9]{2,3})\)\s*$/.exec(stateLabel || ''); return m ? m[1] : ''; }
  function stateByCode(code) { return states().find(s => stateCode(s) === code) || ''; }
  function stateName(stateLabel) { return String(stateLabel || '').replace(/\s*\([A-Z0-9]{2,3}\)\s*$/, ''); }
  function formatState(s) { return String(s || '').replace(' (', ' - ').replace(')', ''); }
  // "Andhra Pradesh", "andhra pradesh (37)" or "37" to the list entry; falls back to the GSTIN's state code
  function matchState(state, gstin) {
    const t = String(state || '').trim().toLowerCase();
    if (t) { const hit = states().find(x => x.toLowerCase() === t || stateName(x).toLowerCase() === t || stateCode(x).toLowerCase() === t.padStart(2, '0')); if (hit) return hit; }
    const g = String(gstin || '').trim();
    return isIndia() && /^\d{2}/.test(g) ? stateByCode(g.slice(0, 2)) : '';
  }
  function hsnFor(name) {
    const t = String(name || '').trim(); if (!t) return '';
    if (HSN_MAP[t]) return HSN_MAP[t];
    const l = t.toLowerCase(), k = Object.keys(HSN_MAP).find(x => l === x.toLowerCase() || l.includes(x.toLowerCase()));
    return k ? HSN_MAP[k] : '';
  }
  function stateNameCode(s) { const c = stateCode(s); return c ? stateName(s) + ', Code : ' + c : (s || ''); }

  function today() { const d = new Date(); return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear(); }
  function pad(n) { return String(n).padStart(2, '0'); }
  function toIso(ddmmyyyy) { const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(ddmmyyyy || ''); return m ? m[3] + '-' + m[2] + '-' + m[1] : ''; }
  // Midnight of a dd/MM/yyyy date in milliseconds, 0 when it cannot be read
  function dateMs(ddmmyyyy) { const m = /^\s*(\d{1,2})\/(\d{1,2})\/(\d{4})\s*$/.exec(ddmmyyyy || ''); return m ? new Date(+m[3], +m[2] - 1, +m[1]).getTime() : 0; }
  function fromIso(iso) { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); return m ? m[3] + '/' + m[2] + '/' + m[1] : ''; }
  /* ---- the financial year of a company (Company Profile, asked for when a company is made): the month it starts
     in (fyMonth, 1-12: 4 = April to March, the usual one; 1 = January to December; any other month works too) and
     the year the books begin from (fyStart, the calendar year that first financial year starts in). */
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function fyMonthOf(m) { m = parseInt(m, 10); return m >= 1 && m <= 12 ? m : 4; }
  // The month the open company's financial year starts in (4 until the profile says otherwise)
  function fyMonth() { return fyMonthOf(global.Store && global.Store.uid != null ? global.Store.company().fyMonth : 4); }
  // The month a financial year usually starts in, in a country: April in India, January in the UAE and the US, July in Australia
  function fyMonthFor(country) { return (REGIONS[country] || REGIONS.IN).fyMonth; }
  // "2026-27" for a year that runs over two calendar years, "2026" for January to December
  function fyLabel(y, m) { m = m === undefined ? fyMonth() : fyMonthOf(m); return m === 1 ? String(y) : y + '-' + pad((y + 1) % 100); }
  // The calendar year the financial year around a date starts in
  function fyFirstYear(d, m) { d = d || new Date(); m = m === undefined ? fyMonth() : fyMonthOf(m); return d.getMonth() < m - 1 ? d.getFullYear() - 1 : d.getFullYear(); }
  function currentFinancialYear(d) { return fyLabel(fyFirstYear(d)); }
  // First and last day of the financial year that starts in year y
  function fyStartDate(y, m) { m = m === undefined ? fyMonth() : fyMonthOf(m); return new Date(y, m - 1, 1); }
  function fyEndDate(y, m) { m = m === undefined ? fyMonth() : fyMonthOf(m); return new Date(y + 1, m - 1, 0); }
  function dmy(d) { return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear(); }
  // "1 Apr 2026 to 31 Mar 2027"
  function fyRangeText(y, m) { const a = fyStartDate(y, m), b = fyEndDate(y, m), t = (d) => d.getDate() + ' ' + MONTHS[d.getMonth()].slice(0, 3) + ' ' + d.getFullYear(); return t(a) + ' to ' + t(b); }
  const validFyYear = (y) => { y = parseInt(y, 10); return y >= 1990 && y <= 2100 ? y : 0; };
  // First year of the open company's books as a number, 0 when the profile does not say
  function booksStartYear() { return validFyYear(global.Store ? global.Store.company().fyStart : ''); }
  /* The day the books of a company begin (Company Profile, "Books Start From"; booksFrom, dd/mm/yyyy): the first day
     of that financial year until another day is given. null while the profile says neither. Entries dated before it
     are refused; whatever is dated before the financial year a report is about is that year's opening balance. */
  function booksStartOf(c) { const ms = dateMs(c && c.booksFrom), y = validFyYear(c && c.fyStart); return ms ? new Date(ms) : y ? fyStartDate(y, fyMonthOf(c.fyMonth)) : null; }
  // Books that already hold earlier entries (migrated from Tally, SAP or other software, or restored from a backup) begin with the earliest of them
  function booksStart() {
    if (!global.Store) return null;
    const s = booksStartOf(global.Store.company()); if (!s) return null;
    const first = global.Store.earliestEntry ? global.Store.earliestEntry() : null;
    return first && first.ms < s.getTime() ? new Date(first.ms) : s;
  }
  /* The last day of the books of a company that was split by financial year (split.js; booksTo, dd/mm/yyyy): the
     company that keeps the earlier years ends the day before the company that carries on begins. null for every
     other company. */
  function booksEndOf(c) { const ms = dateMs(c && c.booksTo); return ms ? new Date(ms) : null; }
  function booksEnd() { return global.Store ? booksEndOf(global.Store.company()) : null; }
  // Why an entry may not carry this dd/mm/yyyy date ('' when it may); start = the day the books begin (the open company's unless given)
  /* The period lock (Settings > Period Lock; the 'settings' record of the books, lockUpto, so every device and the app
     hold to it): once a period is closed or its return filed, nothing dated on or before that day is added, changed
     or deleted until the owner or an admin moves the lock. */
  function lockDay() { try { const d = global.Store.get('settings', null), ms = dateMs(d && d.lockUpto); return ms ? new Date(ms) : null; } catch (e) { return null; } }
  function lockError(date) { const l = lockDay(), ms = dateMs(date); return l && ms && ms <= l.getTime() ? 'The books are locked up to ' + dmy(l) + ' (the period is closed or its return is filed): an entry dated on or before it cannot be added, changed or deleted. The owner or an admin moves the lock under Settings > Period Lock.' : ''; }
  // Says so and answers true when a date is under the lock (the delete buttons ask this first)
  function lockStop(date) { const e = lockError(date); if (e && global.UI) global.UI.toast(e, 8000); return !!e; }
  function booksDateError(date, start) {
    const from = start === undefined ? booksStart() : start, ms = dateMs(date), end = booksEnd();
    if (!ms) return '';
    const lk = lockError(date); if (lk) return lk;
    if (end && ms > end.getTime()) return 'The books of this company end on ' + dmy(end) + ': they were split by financial year. Enter it in the company that carries on from ' + dmy(new Date(end.getTime() + 86400000)) + '.';
    if (!from) return '';
    return ms < from.getTime() ? 'The books of this company begin on ' + dmy(from) + '. Enter a date on or after it, or set an earlier Books Start From date in Company Profile.' : '';
  }
  // The first day of the financial year a day (ms) falls in, never before the day the books begin: the day whose opening balances that year carries
  function fyOpeningMs(ms) { const d = new Date(ms), a = fyStartDate(fyFirstYear(d)).getTime(), b = booksStart(); return b && b.getTime() > a && b.getTime() <= ms ? b.getTime() : a; }
  // "INV/{FY}/####" + 12 -> "INV/2026-27/0012"
  function formatInvoiceNo(format, n) {
    const f = (format || DEFAULT_INVOICE_FORMAT).replace('{FY}', currentFinancialYear());
    const m = /#+/.exec(f);
    if (!m) return f + n;
    return f.slice(0, m.index) + String(n).padStart(m[0].length, '0') + f.slice(m.index + m[0].length);
  }
  function parseInvoiceCounter(format, s) {
    const f = (format || DEFAULT_INVOICE_FORMAT).replace('{FY}', currentFinancialYear());
    const m = /#+/.exec(f);
    if (!m) { const t = /(\d+)\s*$/.exec(s || ''); return t ? parseInt(t[1], 10) : 0; }
    const pre = f.slice(0, m.index), post = f.slice(m.index + m[0].length);
    if (!s || !s.startsWith(pre) || !s.endsWith(post)) return 0;
    const mid = s.slice(pre.length, s.length - post.length);
    return /^\d+$/.test(mid) ? parseInt(mid, 10) : 0;
  }

  // SHA-256 of a string as lower-case hex. Browsers only offer crypto.subtle on https (or localhost); on a plain
  // http site this pure-JavaScript version is used instead, so passwords hash the same everywhere.
  const K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  function sha256Sync(str) {
    const bytes = new TextEncoder().encode(str), len = bytes.length, words = new Uint32Array(((len + 9 + 63) >> 6) << 4);
    for (let i = 0; i < len; i++) words[i >> 2] |= bytes[i] << (24 - (i % 4) * 8);
    words[len >> 2] |= 0x80 << (24 - (len % 4) * 8);
    words[words.length - 1] = len * 8;
    const h = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19], w = new Uint32Array(64);
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));
    for (let b = 0; b < words.length; b += 16) {
      for (let i = 0; i < 16; i++) w[i] = words[b + i];
      for (let i = 16; i < 64; i++) { const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3), s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10); w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0; }
      let [a, b2, c, d, e, f, g, hh] = h;
      for (let i = 0; i < 64; i++) {
        const t1 = (hh + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0, t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b2) ^ (a & c) ^ (b2 & c))) | 0;
        hh = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b2; b2 = a; a = (t1 + t2) | 0;
      }
      h[0] = (h[0] + a) | 0; h[1] = (h[1] + b2) | 0; h[2] = (h[2] + c) | 0; h[3] = (h[3] + d) | 0; h[4] = (h[4] + e) | 0; h[5] = (h[5] + f) | 0; h[6] = (h[6] + g) | 0; h[7] = (h[7] + hh) | 0;
    }
    return h.map(x => (x >>> 0).toString(16).padStart(8, '0')).join('');
  }
  async function sha256Hex(str) {
    if (typeof crypto !== 'undefined' && crypto.subtle && crypto.subtle.digest) {
      try { const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str)); return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join(''); } catch (e) { /* not a secure context */ }
    }
    return sha256Sync(str);
  }
  function titleCase(s) {
    return String(s || '').trim().toLowerCase().replace(/(^|\s|[-/(])([a-z])/g, (m, a, b) => a + b.toUpperCase());
  }
  // The app's rule for names typed by the user: single spaces, first letter of every word in capitals
  function nameCase(s) {
    // (the first letter of a word is made a capital; the rest stays as typed: NMC, EV, 700W, Ah are not lowered)
    return String(s || '').trim().split(/\s+/).filter(Boolean).map(w => w[0].toUpperCase() + w.slice(1)).join(' ');
  }
  // 20260930_142501, for export file names
  function stamp() { const d = new Date(); return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '_' + pad(d.getHours()) + pad(d.getMinutes()) + pad(d.getSeconds()); }

  // 20/12/2026 14:25, the day and the time of a stamp (createdAt, updatedAt); '' when there is none
  function dateTime(ms) { const d = new Date(+ms || NaN); return isNaN(d) ? '' : pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  /* Who last changed a record and when, in words: "Last edited by Ravi on 20/12/2026 14:25"; a record that was never
     changed says who made it ("Created by ..."). short = "Ravi · 20/12/2026 14:25" for a column of a list. '' for a
     record without stamps (one that came from the phone app, or from before 4.1). */
  function editedText(r, short) {
    if (!r) return '';
    const at = +r.updatedAt || +r.createdAt || 0, by = String((r.updatedAt ? r.updatedBy : r.createdBy) || '').trim(); if (!at) return '';
    if (short) return (by ? by + ' · ' : '') + dateTime(at);
    return (r.updatedAt ? 'Last edited' : 'Created') + (by ? ' by ' + by : '') + ' on ' + dateTime(at);
  }

  // Rows of the first sheet of an Excel .xlsx file (a zip of XML parts), read without a library
  async function xlsxRows(buffer) {
    const bytes = new Uint8Array(buffer), view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let eocd = -1;
    for (let i = bytes.length - 22; i >= 0 && i > bytes.length - 70000; i--) if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error('Not an Excel .xlsx file');
    const count = view.getUint16(eocd + 10, true); let at = view.getUint32(eocd + 16, true);
    const files = {};
    for (let n = 0; n < count && view.getUint32(at, true) === 0x02014b50; n++) {
      const method = view.getUint16(at + 10, true), size = view.getUint32(at + 20, true), nameLen = view.getUint16(at + 28, true), extra = view.getUint16(at + 30, true), comment = view.getUint16(at + 32, true), local = view.getUint32(at + 42, true);
      files[new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLen))] = { method, size, local };
      at += 46 + nameLen + extra + comment;
    }
    const text = async (name) => {
      const e = files[name]; if (!e) return null;
      const start = e.local + 30 + view.getUint16(e.local + 26, true) + view.getUint16(e.local + 28, true), data = bytes.subarray(start, start + e.size);
      if (e.method === 0) return new TextDecoder().decode(data);
      if (e.method !== 8 || typeof DecompressionStream === 'undefined') throw new Error('This browser cannot read Excel files. Save the sheet as CSV and upload that.');
      return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
    };
    const sheet = await text('xl/worksheets/sheet1.xml');
    if (sheet == null) throw new Error('No worksheet found in the Excel file');
    const un = (t) => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (m, d) => String.fromCharCode(+d)).replace(/&amp;/g, '&');
    const texts = (xml) => { let out = ''; xml.replace(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g, (m, t) => { out += un(t); return m; }); return out; };
    const shared = [];
    ((await text('xl/sharedStrings.xml')) || '').replace(/<si>([\s\S]*?)<\/si>/g, (m, inner) => { shared.push(texts(inner)); return m; });
    const rows = [];
    sheet.replace(/<row[^>]*>([\s\S]*?)<\/row>/g, (m, inner) => {
      const row = []; let col = 0;
      inner.replace(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g, (m2, attrs, body) => {
        const ref = /\br="([A-Z]+)\d+"/.exec(attrs), type = (/\bt="([^"]+)"/.exec(attrs) || [])[1];
        if (ref) col = ref[1].split('').reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1;
        const v = /<v>([\s\S]*?)<\/v>/.exec(body || '');
        let val = type === 'inlineStr' ? texts(body || '') : v ? un(v[1]) : '';
        if (type === 's') val = shared[parseInt(val, 10)] || '';
        else if (!type || type === 'n') val = val.replace(/\.0+$/, ''); // phone numbers stored as numbers
        row[col++] = val.trim();
        return m2;
      });
      for (let i = 0; i < row.length; i++) if (row[i] === undefined) row[i] = '';
      if (row.some(x => x !== '')) rows.push(row);
      return m;
    });
    return rows;
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function nl2br(s) { return esc(s).replace(/\n/g, '<br>'); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }

  // dd/mm/yyyy from what an uploaded sheet may hold: an Excel serial, an ISO date, or d/m/y with any separator
  function sheetDate(v) {
    v = String(v == null ? '' : v).trim(); if (!v) return '';
    if (/^\d{5}$/.test(v)) { const d = new Date(Date.UTC(1899, 11, 30) + (+v) * 86400000); return pad(d.getUTCDate()) + '/' + pad(d.getUTCMonth() + 1) + '/' + d.getUTCFullYear(); }
    let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(v); if (m) return pad(+m[3]) + '/' + pad(+m[2]) + '/' + m[1];
    m = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})$/.exec(v); if (m) return pad(+m[1]) + '/' + pad(+m[2]) + '/' + (m[3].length === 2 ? '20' + m[3] : m[3]);
    return v;
  }
  // A document number as a link that opens the entry (#open?no=..., see App.routes.open); blank stays blank
  // A number whose entry is not in the books (deleted since, or never there) is plain text: nothing to open
  function noLink(no) { const s = String(no == null ? '' : no).trim(); return !s ? '' : noExists(s) ? '<a class="nolink" href="#open?no=' + encodeURIComponent(s) + '" title="Open ' + esc(s) + '">' + esc(s) + '</a>' : '<span class="nogone" title="No entry numbered ' + esc(s) + ' in these books">' + esc(s) + '</span>'; }
  /* Whether an entry carries this number: the numbers App.routes.open (invoice.js) can open, gathered once and
     again only after the books change (Store.rev). */
  let noIndex = null;
  function noExists(no) {
    const S = global.Store, key = String(no == null ? '' : no).trim().toLowerCase(); if (!key) return false;
    if (!S || !S.rev) return true;
    const tag = S.uid + '|' + S.rev();
    if (!noIndex || noIndex.tag !== tag) {
      const set = new Set(), add = (col, f) => S.list(col).forEach(x => { const v = String((x && x[f]) || '').trim().toLowerCase(); if (v) set.add(v); });
      ['invoices', 'challans', 'purchases', 'notes', 'journal', 'expenses', 'contacts'].forEach(c => add(c, 'no'));
      if (global.HR) add('employees', 'code');
      if (global.Manpower && (!global.Companies || Companies.mayOpen('manpower'))) add('manpower', 'code');
      if (global.Inv) add('inventory', 'no');
      if (global.Procure) add('procure', 'no');
      noIndex = { tag, set };
    }
    return noIndex.set.has(key);
  }
  /* The company's bank accounts. The first is the one of the profile's own fields: the main account, 'Bank' in the
     books. The others are kept in company.banks, each with the name of its account in the books (ledger). An
     invoice names the account printed on it by its account number (inv.bankAc, blank = the main one). */
  function bankAccounts(c) {
    c = c || {};
    const t = (v) => String(v == null ? '' : v).trim(), tail = (no) => { const d = t(no).replace(/\s+/g, ''); return d.length > 4 ? '…' + d.slice(-4) : d; };
    const label = (b) => [b.bankName, b.accountNo ? 'A/c ' + tail(b.accountNo) : ''].filter(Boolean).join(' ');
    const first = { primary: true, ledger: 'Bank', accountNo: t(c.bankAccountNo), holder: t(c.bankHolder), ifsc: t(c.bankIfsc), bankName: t(c.bankName), branch: t(c.bankBranch) };
    const more = (Array.isArray(c.banks) ? c.banks : []).filter(b => b && (t(b.accountNo) || t(b.bankName))).map(b => ({ primary: false, ledger: t(b.ledger), accountNo: t(b.accountNo), holder: t(b.holder), ifsc: t(b.ifsc), bankName: t(b.bankName), branch: t(b.branch) })).filter(b => b.ledger);
    return [first].concat(more).map(b => Object.assign(b, { label: label(b) || b.ledger }));
  }
  // The account an invoice prints: the one it names, else the main one
  function bankFor(c, inv) { const l = bankAccounts(c), no = String((inv && inv.bankAc) || '').trim(); return (no && l.find(b => !b.primary && b.accountNo === no)) || l[0]; }
  // The name a further bank account gets in the books until one is typed: "HDFC Bank Ltd. A/c 4321"
  function bankLedgerName(b) { const no = String(b.accountNo || '').replace(/\s+/g, ''); return (String(b.bankName || '').trim() || 'Bank') + ' A/c ' + (no.length > 4 ? no.slice(-4) : no); }
  global.U = {
    bankAccounts, bankFor, bankLedgerName,
    noLink, noExists, UQC_CODES, PAYMENT_MODES, LINE_OF_ACTIVITIES, FNB_ACTIVITY, FNB_TYPES, isRestaurantCo, SERVICE_ACTIVITY, STAFFING_SERVICE, EDUCATION_SERVICE, SERVICE_TYPES, isStaffingCo, WAGE, wageNorm, wagePt, wagePtFormula, wageRow, xlsx, PROFESSIONAL_SERVICE, isProfessionalCo, NO_GOODS_LINES, keepsGoods, MARKETING_ACTIVITY, IT_ACTIVITY, SERVICE_LINES, SDLC_ROLES, HOTEL_ACTIVITY, isHotelCo, RENTAL_ACTIVITY, isRentalCo, staffAdvance, staffUnit, activityText, DEFAULT_INVOICE_FORMAT, HSN_MAP, BANK_IFSC,
    matchState, hsnFor, nameCase, stamp, dateTime, editedText, xlsxRows, sha256Hex,
    SUPPORT, withHelp, num, round2, indianNumber, money, inr, fxMoney, CURRENCIES, fx: null, fmtQty, pct, toIndianWords, rupeesPaiseWords, twoDigits,
    isAccountPhone, DIAL, accountPhone, identity, splitPhone, showPhone,
    REGIONS, COUNTRIES, region, regionReset, isIndia, taxRates, defaultRate, isValidTaxId, taxIdError, fyMonthFor, intlWords,
    // Every screen checks a tax number through isValidGstin: it answers for the open company's country
    knownTaxId, isDummyGstin, DUMMY_GSTIN_SAY, isValidGstin: isValidTaxId, isValidIndianGstin: isValidGstin, isValidPhone, isValidPin, pinOf, withPin, partyWithPin, isValidEmail, webUrl, stateCode, stateByCode, stateName, formatState, stateNameCode,
    today, pad, toIso, fromIso, dateMs, sheetDate, currentFinancialYear, fyLabel, fyFirstYear, fyMonth, fyMonthOf, fyStartDate, fyEndDate, fyRangeText, validFyYear, dmy, MONTHS, lockDay, lockError, lockStop, booksStartYear, booksStart, booksStartOf, booksEnd, booksEndOf, fyOpeningMs, booksDateError, formatInvoiceNo, parseInvoiceCounter, titleCase, esc, nl2br, uid
  };
  // What follows the country of the open company is read afresh every time it is asked for
  Object.defineProperties(global.U, {
    STATES: { enumerable: true, get: states },
    GST_RATES: { enumerable: true, get: taxRates },
    // Whether the company charges the tax: 'Regular' = registered, 'Unregistered' = not; Composition is an Indian scheme
    GST_REG_TYPES: { enumerable: true, get() { const r = region(); return r.code === 'IN' ? GST_REG_TYPES : [['Regular', 'Registered for ' + r.tax], ['Unregistered', 'Not registered for ' + r.tax]]; } }
  });
})(window);
