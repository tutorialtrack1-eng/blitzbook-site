/* BlitzBook web portal - Training (the Training group of the menu): a classroom's practice ground for what a taxpayer
   does on the government's portals. Nothing here is sent anywhere, nothing is filed, and no number made here is a
   real one: every screen says so, and the papers it prints are marked as training copies.

   GST Registration   Form GST REG-01 as the GST portal asks for it: Part A (who applies, state, legal name, PAN, email,
                      mobile; the two OTPs) gives a Temporary Reference Number; Part B is its eleven tabs (Business Details,
                      Promoter / Partners, Authorized Signatory, Authorized Representative, Principal Place of Business,
                      Additional Places of Business, Goods and Services, Bank Accounts, State Specific Information, Aadhaar
                      Authentication, Verification) and gives an ARN (the form as revised from 1 November 2026); Approve (the proper officer's step) issues a
                      dummy GSTIN, built like a real one (state code, PAN, entity number, Z, check character) so that
                      the rest of BlitzBook takes it, and the registration certificate (Form GST REG-06).
                      An approved one is amended in Form GST REG-14 (rule 19 as it stands from 1 November 2026) and
                      cancelled in Form GST REG-16 (rule 20 as it stands from 1 December 2026).
   GST Returns        the Returns Dashboard (financial year, quarter, period), then GSTR-1 with the tables of the portal
                      (4A 4B 6B 6C B2B, 5 B2C Large, 6A Exports, 7 B2C Others, 8 Nil rated, 9B credit / debit notes,
                      11A 11B advances, 12 HSN, 13 documents, 14 and 15 e-commerce), Generate Summary and File Statement;
                      and GSTR-3B with its tables (3.1, 3.1.1, 3.2, 4, 5, 5.1, 6.1), the set-off of input tax credit in
                      the order of the law, a practice challan for the cash and Filing. Both can be filled from the
                      books kept here (the invoices and purchases of the period), and GSTR-3B from the GSTR-1 practised.
   GSTR-2A / 2B       traingst2.js.
   GSTR-1A, IMS,      traingstx.js: the correction of a filed GSTR-1, the Invoice Management System, and the returns of a
   GSTR-5 to GSTR-8   non-resident taxable person, an Input Service Distributor, a tax deductor and a tax collector.
   GST Ledgers        trainledger.js: the Electronic Cash Ledger (the challans and what the returns took) and the
                      Electronic Credit Ledger of a GSTIN.
   CMP-08 / GSTR-4    traincomp.js: the returns of a registration under the composition scheme, CMP-02 to join it and CMP-04 to leave it.
   ITC-01, ITC-03     trainitc.js: the credit on stock, claimed on leaving the scheme (or when newly registered) and
                      paid back on joining it.
   Income Tax         trainitax.js: ITR-1 to ITR-4 and e-Pay Tax; trainitax2.js: ITR-5, ITR-6, ITR-7 and the
                      statutory forms (10-IEA, 10E, 67, 10BA, 15G / 15H, 10-IC, 10-ID); any return as an updated one.
   TDS / TCS          traintds.js: TAN, the TDS challan and the quarterly statements.
   FAST-DS 2026       trainfastds.js: the Foreign Assets of Small Taxpayers Disclosure Scheme, 2026 - Form 1, the
                      order in Form 2, Challan ITNS 289, Form 3 and the certificate in Form 4
   Form 26AS / 168    train26as.js: the annual statement of a PAN, Form 168 from tax year 2026-27 and Form 26AS
                      (Parts I to X) before it, drawn from what the student entered above.
   My portfolio       trainfolio.js: where the practice of a student stands, on the dashboard and on Training Home;
                      and the Student Dashboard of the trainer, the same for every student of the class.
   GST Forms          traingstf.js: REG-18 and REG-21 (the notice of cancellation and its revocation), DRC-03, RFD-01 and
                      RFD-11 (payment, refund, the Letter of Undertaking), ASMT-11 and APL-01 (scrutiny and appeal), EWB-01.
   MCA - Companies    trainmca.js: SPICe+ (incorporation, with a dummy CIN), INC-20A, INC-22, ADT-1, AOC-4, MGT-7 / MGT-7A,
                      MGT-14 and DIR-12, with the time each is filed in and the fee of a late filing.
   PF / ESI           trainpf.js: the establishment, the employees, the PF return (ECR) and the ESI contribution of a
                      month with their challans, by the wage ceiling of 17 September 2026.

   What a student enters is kept under 'training' in this browser, with the books that are open, and goes to the
   server with them (appformat.js: trn:reg:<id>, trn:ret:<GSTIN.period.form> ...), so it is there on any device the
   account logs in on.
   A login made as Student on the login page (app.js, App.student) is shown the accounts and this group only. */
(function (global) {
  'use strict';
  const { esc, num } = U, money = U.money;
  const r2 = (v) => Math.round((num(v) + Number.EPSILON) * 100) / 100;
  const digits = (n) => { let s = ''; for (let i = 0; i < n; i++) s += Math.floor(Math.random() * 10); return s; };
  const pick = (s) => s[Math.floor(Math.random() * s.length)];
  const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const sc = (label) => U.stateCode(label);
  const stateOf = (code) => U.STATES.find(s => sc(s) === code) || '';
  const uid = () => U.uid();
  const fmtD = (d) => U.pad(d.getDate()) + '/' + U.pad(d.getMonth() + 1) + '/' + d.getFullYear();
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const NOTICE = 'TRAINING ONLY. This is not an official portal: it is a practice screen of BlitzBook for training purposes only, not a government portal. Nothing is filed or sent anywhere, and the numbers it gives (TRN, ARN, GSTIN, acknowledgement) are dummy numbers. Anyone who misuses it is personally liable.';

  function load() { const d = JSON.parse(JSON.stringify(Store.get('training', null) || {})); d.gst = d.gst || {}; d.gst.regs = d.gst.regs || []; d.gst.msr = d.gst.msr || []; d.gst.rets = d.gst.rets || {}; d.it = d.it || {}; d.it.users = d.it.users || []; d.it.rets = d.it.rets || []; d.it.challans = d.it.challans || []; d.it.fds = d.it.fds || []; d.it.forms = d.it.forms || []; d.tds = d.tds || {}; ['tans', 'challans', 'rets', 'forms'].forEach(k => { d.tds[k] = d.tds[k] || []; }); d.pf = d.pf || {}; ['ests', 'members', 'ecrs', 'esis', 'forms'].forEach(k => { d.pf[k] = d.pf[k] || []; }); return d; }
  // (quiet: the practice is not held back by a role's rights over the books; the sync is told all the same, and
  //  sends it record by record where the server takes it: AppFormat.trainingRows)
  function save(d) { Store.set('training', d, true); if (Store.onChange && !Store.quiet) Store.onChange('training'); }

  // ------------------------------------------------------------ dummy numbers
  // A GSTIN in the form of a real one: state code, PAN, entity number, Z and the check character
  function gstinFor(code, pan, n) { const b = code + pan + (n || 1) + 'Z'; return b + ('0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').find(c => U.isValidIndianGstin(b + c)) || '0'); }
  const newTrn = (code) => code + String(new Date().getFullYear()).slice(2) + digits(8) + 'TRN';
  const newArn = (code) => { const n = new Date(); return 'AA' + code + U.pad(n.getMonth() + 1) + String(n.getFullYear()).slice(2) + digits(6) + pick('ABCDEFGHJKLMNPQRSTUVWXYZ'); };
  /* A dummy PAN, in a series: AAAPA1234A, AAAPA1235A ... for a person, AAACA1234A ... for a company, and so for the
     other holders. The fourth letter of a PAN says who holds it; the series of each holder is counted in this
     browser. PAN_KIND: the holder a constitution of business has to have (Business Details checks the PAN against it). */
  const PAN_HOLDERS = [['P', 'Individual / Proprietor'], ['C', 'Company'], ['F', 'Firm / LLP'], ['H', 'Hindu Undivided Family'], ['T', 'Trust'], ['A', 'Association of Persons'], ['G', 'Government']];
  const PAN_KIND = { 'Proprietorship': 'P', 'Partnership': 'F', 'Limited Liability Partnership': 'F', 'Private Limited Company': 'C', 'Public Limited Company': 'C', 'One Person Company': 'C', 'Foreign Company': 'C', 'Foreign Limited Liability Partnership': 'F', 'Public Sector Undertaking': 'C', 'Hindu Undivided Family': 'H', 'Society / Club / Trust / AOP': 'TA', 'Government Department': 'G' };
  function dummyPan(kind) {
    kind = PAN_HOLDERS.some(h => h[0] === kind) ? kind : 'P';
    const d = load(); d.pan = d.pan || {}; const n = Math.max(0, Math.floor(num(d.pan[kind]))); d.pan[kind] = n + 1; save(d);
    const no = 1234 + n;
    return 'AAA' + kind + LETTERS[Math.floor(no / 10000) % 26] + String(no % 10000).padStart(4, '0') + 'A';
  }
  /* A student practises with dummy PANs alone, those of the series above, never with a real person's: what is wrong with a
     PAN typed by this login, '' when nothing. */
  /* The GST registration is the exception (25 Dec 2026): its application, amendment and cancellation take an original PAN
     and original GSTINs as well, so that a student may practise with the particulars of a real business. A student login
     takes nothing out of the portal (no download, no print, no PDF: UI.download, Print.show, app.css), so no paper of it
     leaves the screen. REG_PRE: the forms of the registration, by the prefix of their fields. */
  const REG_PRE = /^(ra|rb|am|cn|ms|mc|bk|ea)_$/;
  const DUMMY_PAN = /^AAA[PCFHTAG][A-Z][0-9]{4}A$/;
  const panError = (v) => isStudent() && v && !DUMMY_PAN.test(String(v)) ? 'Use a dummy PAN only, such as AAAPA1234A: a real PAN is not entered in the training. Press Fill a dummy PAN' : '';
  // The same for a GSTIN, which has a PAN in it: '' when it may be entered
  const gstinError = (v) => isStudent() && v && !U.isDummyGstin(v) && !approved(load()).some(r => r.gstin === String(v)) ? U.DUMMY_GSTIN_SAY : '';
  /* Beside every GSTIN a student types, in the Training screens and in the accounts, a link fills a dummy one: of the State
     of the books (the first one made here, the next with each press). It appears when the field is entered. */
  const GSTIN_ID = /(Gstin|_ctin|_stin|_etin|_gstin)$/;
  const dummyGstin = () => { const own = String(Store.company().gstin || '').slice(0, 2); return gstinFor(/^[0-9]{2}$/.test(own) ? own : '36', dummyPan('C'), 1); };
  document.addEventListener('focusin', (e) => { const el = e.target; if (!el || el.tagName !== 'INPUT' || el.disabled || !GSTIN_ID.test(el.id || '') || /homeGstin$/.test(el.id) || !isStudent() || !U.isIndia() || (el.nextElementSibling && el.nextElementSibling.dataset.dgst)) return; el.insertAdjacentHTML('afterend', '<button type="button" class="link small" data-dgst="' + esc(el.id) + '">Fill a dummy GSTIN</button>'); });
  document.addEventListener('click', (e) => { const b = e.target && e.target.closest && e.target.closest('[data-dgst]'); if (!b) return; e.preventDefault(); const el = b.previousElementSibling; if (el && !el.disabled) { el.value = dummyGstin(); ['input', 'change'].forEach(ev => el.dispatchEvent(new Event(ev, { bubbles: true }))); } });
  document.addEventListener('click', (e) => { const b = e.target && e.target.closest && e.target.closest('[data-dpan]'); if (!b) return; e.preventDefault(); const el = document.getElementById(b.dataset.dpan); if (el && !el.disabled) { el.value = dummyPan('P'); ['input', 'change'].forEach(ev => el.dispatchEvent(new Event(ev, { bubbles: true }))); } });
  const PAT = { pan: [/^[A-Z]{5}[0-9]{4}[A-Z]$/, 'a PAN is 5 letters, 4 digits and a letter'], mobile: [/^[6-9][0-9]{9}$/, 'a mobile number is 10 digits'], email: [/^[^@\s]+@[^@\s]+\.[^@\s]+$/, 'this is not an email address'], pin: [/^[1-9][0-9]{5}$/, 'a PIN code is 6 digits'], aadhaar: [/^[0-9]{12}$/, 'an Aadhaar number is 12 digits'], gstin: [/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/, 'a GSTIN is 15 characters'], ifsc: [/^[A-Z]{4}0[A-Z0-9]{6}$/, 'an IFSC is 11 characters'] };

  // ------------------------------------------------------------ forms from a list of fields
  /* A field: { k, t (label), ty: text | date | sel | chk | ro | num | area | head | file, o (options), req, pat, span, ph, up }.
     html draws them, read takes them back, bad marks the first one that is missing or malformed.
     file: a paper chosen from the device, as the portal's Document Upload takes it (acc: the extensions it takes, max: its
     size in KB). The file itself stays on the device: what is kept, and goes to the trainer, is its name. */
  const FILE_ACC = '.pdf,.jpg,.jpeg';
  document.addEventListener('change', (e) => { const el = e.target; if (!el || el.type !== 'file' || !el.dataset.tfile) return; const f = el.files && el.files[0]; if (!f) return;
    const exts = String(el.accept || FILE_ACC).split(',').map(x => x.trim().toLowerCase()), max = num(el.dataset.tfile) || 1024, say = exts.includes('.pdf') ? 'PDF or JPEG' : 'JPEG';
    if (!exts.some(x => f.name.toLowerCase().endsWith(x))) { el.value = ''; UI.toast('Choose a ' + say + ' file: the portal takes no other kind here', 6000); return; }
    if (f.size > max * 1024) { el.value = ''; UI.toast('This file is ' + Math.ceil(f.size / 1024) + ' KB: the portal takes up to ' + (max >= 1024 ? (max / 1024) + ' MB' : max + ' KB') + ' here. Compress it or scan it smaller', 7000); return; }
    delete el.dataset.clear; const now = el.nextElementSibling; if (now && now.dataset.tfnow != null) { now.style.display = ''; now.querySelector('b').textContent = f.name; } });
  document.addEventListener('click', (e) => { const b = e.target && e.target.closest && e.target.closest('[data-tfdel]'); if (!b) return; e.preventDefault(); const now = b.parentNode, el = now.previousElementSibling; if (!el || el.disabled) return; el.value = ''; el.dataset.clear = '1'; now.style.display = 'none'; });
  /* A district is chosen from the list of its State (dist: the key of the State field of the same form), as on the
     portal; the list follows the State when that is changed. */
  const distState = (specs, d, f) => { const s = specs.find(x => x.k === f.dist) || {}; return d[f.dist] == null || d[f.dist] === '' ? (s.def || '') : d[f.dist]; };
  const distFill = (sel, state) => { const cur = sel.value, l = Districts.of(state); sel.innerHTML = '<option value="">' + (state ? 'Select' : 'Select the State first') + '</option>' + l.map(x => '<option' + (x === cur ? ' selected' : '') + '>' + esc(x) + '</option>').join(''); };
  document.addEventListener('change', (e) => { const t = e.target; if (t && t.id) $$('select[data-dstate="' + t.id + '"]').forEach(sel => distFill(sel, t.value)); });
  function fieldsHtml(specs, d, pre) {
    return '<div class="grid2">' + specs.map(f => {
      const id = pre + f.k, v = d[f.k];
      if (f.ty === 'head') return '<div class="field span"><div class="trn-sub">' + esc(f.t) + '</div></div>';
      if (f.ty === 'chk') return '<div class="field' + (f.span ? ' span' : '') + '">' + UI.check(id, f.t, v == null ? !!f.def : !!v) + (f.hint ? '<div class="hint">' + esc(f.hint) + '</div>' : '') + '</div>';
      if (f.ty === 'file') return UI.field(f.t, '<input type="file" id="' + id + '" data-tfile="' + (f.max || 1024) + '" accept="' + (f.acc || FILE_ACC) + '"><div class="small" data-tfnow=""' + (v ? '' : ' style="display:none"') + '>Attached: <b>' + esc(v || '') + '</b> <button type="button" class="link small" data-tfdel="">Remove</button></div>', { req: f.req, span: f.span, hint: f.hint });
      const st = f.dist ? distState(specs, d, f) : '';
      const inner = f.dist ? UI.select(id, Districts.options(st, v == null ? f.def : v), Districts.match(st, v == null ? (f.def || '') : v), { blank: st ? 'Select' : 'Select the State first', attrs: ' data-dstate="' + pre + f.dist + '"' }) : f.ty === 'sel' ? UI.select(id, f.o, v == null ? (f.def || '') : v, { blank: 'Select' }) : f.ty === 'date' ? UI.dateInput(id, v || '') : f.ty === 'area' ? '<textarea id="' + id + '">' + esc(v || '') + '</textarea>'
        : UI.input(id, v == null ? (f.def || '') : v, { type: f.ty === 'num' ? 'number' : 'text', placeholder: f.ph || '', disabled: f.ty === 'ro', attrs: (f.ty === 'num' ? ' step="any" min="0"' : '') + (f.up ? ' style="text-transform:uppercase"' : '') });
      return UI.field(f.t, inner + (f.k === 'ppan' || f.dpan ? '<div class="hint"><button type="button" class="link" data-dpan="' + id + '">Fill a dummy PAN</button></div>' : ''), { req: f.req, span: f.span, hint: f.hint });
    }).join('') + '</div>';
  }
  function fieldsRead(specs, root, pre, old) {
    const o = Object.assign({}, old);
    specs.forEach(f => { if (f.ty === 'head') return; const id = pre + f.k;
      if (f.ty === 'file') { const el = $('#' + id, root), fl = el && el.files && el.files[0]; o[f.k] = fl ? fl.name : el && el.dataset.clear ? '' : String(o[f.k] || ''); return; }
      if (f.ty === 'ro') { if (o[f.k] == null) o[f.k] = f.def || ''; return; } o[f.k] = f.ty === 'chk' ? !!UI.val(id, root) : f.ty === 'date' ? UI.dateVal(id, root) : f.ty === 'num' ? (String(UI.val(id, root)).trim() === '' ? '' : num(UI.val(id, root))) : (f.up ? String(UI.val(id, root)).trim().toUpperCase() : String(UI.val(id, root)).trim()); });
    return o;
  }
  function fieldsBad(specs, o, root, pre) {
    $$('.err', root || document).forEach(el => el.classList.remove('err'));
    for (const f of specs) {
      if (f.ty === 'head' || f.ty === 'ro' || f.ty === 'chk') continue;
      const v = o[f.k], empty = v === '' || v == null;
      if (f.req && empty) { UI.mark(pre + f.k, true, root); UI.toast(f.t + ' is required'); return true; }
      if (!empty && f.pat && !PAT[f.pat][0].test(String(v))) { UI.mark(pre + f.k, true, root); UI.toast(f.t + ': ' + PAT[f.pat][1]); return true; }
      if (REG_PRE.test(pre || '')) continue;
      if (!empty && f.pat === 'gstin' && gstinError(v)) { UI.mark(pre + f.k, true, root); UI.toast(gstinError(v), 8000); return true; }
      if (!empty && f.pat === 'pan' && panError(v)) { UI.mark(pre + f.k, true, root); UI.toast(panError(v), 7000); return true; }
    }
    return false;
  }
  /* The OTP of the portals. In the practice it is shown on the screen it is asked on. */
  function otp(title, what, onOk) {
    const code = digits(6);
    UI.modal({ title, body: '<p>' + esc(what) + '</p>' + UI.field('Enter OTP', UI.input('trOtp', '', { attrs: ' maxlength="6" inputmode="numeric" autocomplete="off"' }), { req: true }) + '<div class="hint trn-otp">Practice OTP (on the real portal it comes by SMS and email): <b id="trOtpShown">' + code + '</b></div>',
      buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Verify', cls: 'green', onClick: (bg) => { if (String(UI.val('trOtp', bg)).trim() !== code) { UI.mark('trOtp', true, bg); UI.toast('The OTP does not match'); return false; } onOk(); } }] });
  }

  // ------------------------------------------------------------ the frame of every training screen
  // My portfolio of a student on Training Home (trainfolio.js) is turned off since 27 Dec 2026: the student's Dashboard
  // has it. Nothing was deleted: true brings it back here.
  const HOME_FOLIO = false;
  const TABS = [['home', 'Training Home'], ['gstreg', 'GST Registration'], ['gstf', 'GST Forms'], ['gstret', 'GST Returns'], ['gst2', 'GSTR-2A / 2B'], ['gstled', 'GST Ledgers'], ['itax', 'Income Tax'], ['tds', 'TDS / TCS'], ['26as', 'Form 168 / 26AS'], ['fastds', 'FAST-DS 2026'], ['pfesi', 'PF / ESI'], ['mca', 'MCA - Companies'], ['students', 'Student Logins'], ['board', 'Student Dashboard'], ['companies', 'My Companies']];
  const isStudent = () => !!(App.student && App.student());
  function frame(title, tab, inner, crumbs) {
    const root = App.view(App.header(title) + '<div class="trn-ban">' + esc(NOTICE) + '</div>' +
      '<div class="btnrow">' + TABS.filter(t => t[0] === 'board' ? !isStudent() && (!Training.Board || Training.Board.me().whole) : t[0] === 'students' ? !isStudent() : t[0] !== 'companies' || isStudent()).map(t => '<button class="btn sm ' + (t[0] === tab ? '' : 'outline') + '" data-ttab="' + t[0] + '">' + t[1] + '</button>').join('') + '</div>' +
      (crumbs ? '<div class="trn-crumb">' + crumbs.map(c => esc(c)).join(' &rsaquo; ') + '</div>' : '') + inner);
    App.wireBack(root);
    $$('[data-ttab]', root).forEach(b => b.onclick = () => App.go('training', { tab: b.dataset.ttab }));
    return root;
  }
  const go = (p) => App.go('training', p);
  const card = (title, inner) => '<div class="card white"><div class="bd">' + (title ? '<div class="trn-h">' + title + '</div>' : '') + inner + '</div></div>';
  const kv3 = (rows) => kvs(rows.map(r => [r[0], esc(r[1])]));
  const kvs = (rows) => '<div class="kv">' + rows.map(r => '<div>' + esc(r[0]) + '</div><div class="v">' + r[1] + '</div>').join('') + '</div>';
  const table = (heads, rows, id, empty) => '<div class="tablewrap">' + (rows.length ? '<table class="list"' + (id ? ' id="' + id + '"' : '') + '><thead><tr>' + heads.map(h => '<th class="' + (h[0] === '#' ? 'num' : '') + '">' + esc(h.replace(/^#/, '')) + '</th>').join('') + '</tr></thead><tbody>' + rows.join('') + '</tbody></table>' : '<div class="empty">' + esc(empty || 'Nothing here yet.') + '</div>') + '</div>';

  // ============================================================ GST registration
  const IAM = ['Taxpayer', 'Tax Deductor', 'Tax Collector (e-Commerce)', 'GST Practitioner', 'Non Resident Taxable Person', 'United Nation Body', 'Consulate or Embassy of Foreign Country', 'Other Notified Person', 'Non-Resident Online Services Provider'];
  const CONSTITUTION = ['Proprietorship', 'Partnership', 'Limited Liability Partnership', 'Private Limited Company', 'Public Limited Company', 'One Person Company', 'Foreign Company', 'Foreign Limited Liability Partnership', 'Public Sector Undertaking', 'Hindu Undivided Family', 'Society / Club / Trust / AOP', 'Government Department', 'Local Authority', 'Statutory Body', 'Others'];
  /* The revised Form GST REG-01 (from 1 November 2026): the paper that proves each constitution, and the number the
     system validates before it gives an ARN: [its name, the form of it, in words]. No paper for a proprietor and an HUF. */
  const CERT_INC = 'Certificate of Incorporation', REG_CERT = 'Registration Certificate', OTHER_PROOF = 'Any other proof substantiating constitution';
  const CONST_DOC = { 'Partnership': ['Partnership Deed', OTHER_PROOF], 'Limited Liability Partnership': [CERT_INC], 'Private Limited Company': [CERT_INC], 'Public Limited Company': [CERT_INC], 'One Person Company': [CERT_INC], 'Foreign Company': [CERT_INC, REG_CERT], 'Foreign Limited Liability Partnership': [CERT_INC, REG_CERT],
    'Public Sector Undertaking': [CERT_INC, OTHER_PROOF], 'Society / Club / Trust / AOP': ['Trust Deed', REG_CERT, OTHER_PROOF], 'Government Department': [OTHER_PROOF], 'Local Authority': [OTHER_PROOF], 'Statutory Body': [OTHER_PROOF], 'Others': [REG_CERT, OTHER_PROOF] };
  const CONST_DOCS = Array.from(new Set([].concat(...Object.values(CONST_DOC))));
  const CIN = ['CIN', /^[LU][0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}$/, '21 characters, such as U51909TG2020PTC123456'];
  const CONST_NO = { 'Private Limited Company': CIN, 'Public Limited Company': CIN, 'One Person Company': ['CIN', /^U[0-9]{5}[A-Z]{2}[0-9]{4}OPC[0-9]{6}$/, '21 characters with OPC in it, such as U51909TG2020OPC123456'],
    'Limited Liability Partnership': ['LLPIN', /^[A-Z]{3}-?[0-9]{4}$/, 'three letters and four digits, such as AAB-1234'], 'Foreign Company': ['FCRN', /^F[0-9]{5}$/, 'F and five digits, such as F01234'], 'Foreign Limited Liability Partnership': ['FLLPIN', /^[A-Z0-9-]{4,12}$/, '4 to 12 letters and digits'] };
  // Whose promoters have a Director Identification Number: the directors of a company, the designated partners of an LLP
  const NEED_DIN = ['Private Limited Company', 'Public Limited Company', 'One Person Company', 'Limited Liability Partnership'];
  const REASONS = ['Crossing the Threshold', 'Inter-State supply', 'Liability to pay as recipient of goods or services', 'Transfer / Succession of business', 'Death of the Proprietor', 'De-merger', 'Change in constitution of business', 'Merger / Amalgamation', 'E-Commerce Operator', 'Selling through e-Commerce portal', 'Voluntary Basis', 'Input Service Distributor only', 'Supplies on behalf of other taxable Person', 'SEZ Unit', 'SEZ Developer', 'Others'];
  /* The premises, as the revised form and circular 257/03/2026-GST class them: the paper of each class (main), and the
     paper of the person whose premises they are (more: the owner, the lessor, the ancestor, the provider). */
  const OWN_PROOFS = ['Property Tax Receipt', 'Municipal Khata Copy', 'Property Identification Copy', 'Electricity Bill', 'Water Bill'], CO_LEASE = 'Registered rent / lease agreement of the co-working provider';
  const PREMISES = {
    'Own': { main: OWN_PROOFS },
    'In the name of a deceased ancestor': { main: ['Affidavit and death certificate'], more: OWN_PROOFS, whose: 'in the name of the ancestor' },
    'Rented / Leased: registered agreement': { main: ['Registered rent / lease agreement'] },
    'Rented / Leased: agreement not registered': { main: ['Rent / lease agreement on stamp paper, notarised'], more: OWN_PROOFS, whose: 'in the name of the lessor' },
    'Rented / Leased: no agreement': { main: ['Undertaking (no rent agreement)'], more: ['Electricity Bill', 'Water Bill'], whose: 'in the name of the applicant' },
    'Consent': { main: ['Consent letter'], more: OWN_PROOFS, whose: 'in the name of the person who consents' },
    'Co-working space': { main: ['Co-working membership agreement'], more: OWN_PROOFS.concat([CO_LEASE]), whose: 'of the co-working provider' },
    'SEZ premises': { main: ['SEZ Letter of Approval / Permission'] } };
  const POSSESSION = Object.keys(PREMISES), PROOFS = Array.from(new Set([].concat(...POSSESSION.map(k => PREMISES[k].main)))), PROOFS2 = OWN_PROOFS.concat([CO_LEASE]);
  // What is wrong with the papers given for premises (the names of the three fields), or null
  function premisesError(o, pos, main, more, holder) {
    const c = PREMISES[o[pos]]; if (!c) return [pos, 'Choose the nature of possession again: its classes changed with the form of 1 November 2026'];
    if (!c.main.includes(o[main])) return [main, 'Premises held as "' + o[pos] + '" are proved by: ' + c.main.join(', ') + (o[pos] === 'Own' ? '. A property of a parent, spouse, partner or director is not Own: choose Consent or Rented / Leased' : '')];
    if (c.more && !c.more.includes(o[more])) return [more, 'With "' + o[main] + '" goes one paper ' + c.whose + ': ' + c.more.join(', ')];
    if (!c.more && o[more]) return [more, 'No supporting paper goes with "' + o[pos] + '": clear it'];
    if (o[pos] === 'In the name of a deceased ancestor' && holder && !['Proprietorship', 'Hindu Undivided Family'].includes(holder)) return [pos, 'Premises in the name of a deceased ancestor are for a proprietor or an HUF'];
    return null;
  }
  // States where the electricity consumer number of the principal place of business is asked for
  const EB_STATES = ['27', '08', '21', '37', '18', '23'];
  /* Registration under rule 14A (since 1 November 2025: a small supplier, granted electronically in three working
     days) and rule 14B (since 1 November 2026: a seller through an e-commerce operator, from the operator's warehouse
     in another State). The limit of both: output tax on supplies to registered persons of ₹2,50,000 a month. */
  const R14_LIMIT = 250000;
  const BANK_TYPES = ['Current Account', 'Savings Account', 'Cash Credit Account', 'Overdraft Account', 'Others'];
  const BANK = [{ k: 'acno', t: 'Account Number', req: true }, { k: 'actype', t: 'Type of Account', ty: 'sel', o: BANK_TYPES, req: true }, { k: 'ifsc', t: 'IFSC', req: true, pat: 'ifsc', up: true, ph: 'SBIN0001234' }, { k: 'bank', t: 'Bank Name', req: true }, { k: 'branch', t: 'Branch Address', req: true, span: true },
    { k: 'proofFile', t: 'Document Upload', ty: 'file', hint: 'The first page of the pass book, a bank statement or a cancelled cheque: PDF or JPEG, up to 1 MB. In the practice the file stays on your device: its name alone is kept with the application.', span: true }];
  const NATURE = ['Bonded Warehouse', 'EOU / STP / EHTP', 'Export', 'Factory / Manufacturing', 'Import', 'Supplier of Services', 'Leasing Business', 'Office / Sale Office', 'Recipient of Goods or Services', 'Retail Business', 'Warehouse / Depot', 'Wholesale Business', 'Works Contract', 'Others (Please Specify)',
    // (kept by their place in this list, nb0 ...: what the form of 1 November 2026 added comes at the end)
    'Co-working Space', 'Health and Fitness Club', 'Renting / Leasing of Immovable Property', 'Renting / Hiring of Motor Vehicles, Vessels or Aircraft'];
  const PART_A = [
    { k: 'iam', t: 'I am a', ty: 'sel', o: IAM, def: 'Taxpayer', req: true }, { k: 'state', t: 'State / UT', ty: 'sel', o: [], req: true }, { k: 'district', t: 'District', ty: 'sel', o: [], dist: 'state', req: true },
    { k: 'legal', t: 'Legal Name of the Business (As mentioned in PAN)', req: true, up: true }, { k: 'pan', t: 'Permanent Account Number (PAN)', req: true, pat: 'pan', up: true, ph: 'AAAAA9999A' },
    { k: 'email', t: 'Email Address', req: true, pat: 'email', hint: 'OTP will be sent to this Email Address' }, { k: 'mobile', t: 'Mobile Number', req: true, pat: 'mobile', hint: 'Separate OTP will be sent to this mobile number' }];
  const PERSON = [
    { ty: 'head', t: 'Personal Information' }, { k: 'fname', t: 'First Name', req: true }, { k: 'mname', t: 'Middle Name' }, { k: 'lname', t: 'Last Name' }, { k: 'father', t: 'Name of Father', req: true },
    { k: 'dob', t: 'Date of Birth', ty: 'date', req: true }, { k: 'mobile', t: 'Mobile Number', req: true, pat: 'mobile' }, { k: 'email', t: 'Email Address', req: true, pat: 'email' }, { k: 'gender', t: 'Gender', ty: 'sel', o: ['Male', 'Female', 'Others'], req: true },
    { ty: 'head', t: 'Identity Information' }, { k: 'designation', t: 'Designation / Status', req: true }, { k: 'din', t: 'Director Identification Number', hint: 'Directors of a company and designated partners of an LLP' }, { k: 'citizen', t: 'Are you a citizen of India?', ty: 'chk', def: true },
    { k: 'ppan', t: 'Permanent Account Number (PAN)', req: true, pat: 'pan', up: true }, { k: 'passport', t: 'Passport Number (In case of Foreigner)' }, { k: 'aadhaar', t: 'Aadhaar Number', pat: 'aadhaar' },
    { ty: 'head', t: 'Residential Address' }, { k: 'bno', t: 'Building No. / Flat No.', req: true }, { k: 'floor', t: 'Floor No.' }, { k: 'premises', t: 'Name of the Premises / Building' }, { k: 'road', t: 'Road / Street', req: true },
    { k: 'city', t: 'City / Town / Village', req: true }, { k: 'rdistrict', t: 'District', ty: 'sel', o: [], dist: 'rstate', req: true }, { k: 'rstate', t: 'State', ty: 'sel', o: [], req: true }, { k: 'pin', t: 'PIN Code', req: true, pat: 'pin' },
    { ty: 'head', t: 'Document Upload' }, { k: 'photo', t: 'Photograph (of the person whose information is given above)', ty: 'file', acc: '.jpg,.jpeg', max: 100, span: true, hint: 'JPEG, up to 100 KB. The file stays on your device: its name alone is kept with the application.' }];
  // The eleven tabs of Part B: [key, name on the portal, the tab has to be filled in before the application is submitted]
  const PARTS = [['biz', 'Business Details', true], ['promoter', 'Promoter / Partners', true], ['signatory', 'Authorized Signatory', true], ['rep', 'Authorized Representative', false], ['ppb', 'Principal Place of Business', true],
    ['apb', 'Additional Places of Business', false], ['gs', 'Goods and Services', true], ['bank', 'Bank Accounts', false], ['state', 'State Specific Information', false], ['aadhaar', 'Aadhaar Authentication', false], ['verify', 'Verification', true]];
  const withStates = (specs) => specs.map(f => f.o && !f.o.length && f.ty === 'sel' && !f.dist ? Object.assign({}, f, { o: U.STATES }) : f);
  function partSpecs(key, reg) {
    const a = reg.a, b = reg.b || {};
    // (an application submitted on the form before November 2026 still shows what was chosen on it)
    const kept = (k, list) => { const v = (b.ppb || {})[k]; return v && reg.status && reg.status !== 'draft' && !list.includes(v) ? list.concat([v]) : list; };
    if (key === 'biz') return [{ ty: 'head', t: 'Details of your Business' }, { k: 'legal', t: 'Legal Name of the Business', ty: 'ro', def: a.legal }, { k: 'pan', t: 'Permanent Account Number (PAN)', ty: 'ro', def: a.pan }, { k: 'trade', t: 'Trade Name', up: true },
      { k: 'constitution', t: 'Constitution of Business (Select Appropriate)', ty: 'sel', o: CONSTITUTION, req: true },
      { k: 'constNo', t: 'CIN / LLPIN / FCRN / FLLPIN', up: true, ph: 'U51909TG2020PTC123456', hint: 'A company gives its CIN, an LLP its LLPIN, a foreign company its FCRN, a foreign LLP its FLLPIN. The system validates it before an ARN is given.' },
      { k: 'constProof', t: 'Proof of Constitution of Business', ty: 'sel', o: CONST_DOCS, hint: 'Not asked of a proprietor or an HUF' }, { k: 'constFile', t: 'Document Upload: proof of constitution', ty: 'file', hint: 'PDF or JPEG, up to 1 MB. The file stays on your device: its name alone is kept.' }, { k: 'state', t: 'Name of the State', ty: 'ro', def: a.state }, { k: 'district', t: 'District', ty: 'sel', o: [], dist: 'state', req: true, def: a.district },
      { k: 'casual', t: 'Are you applying for registration as a casual taxable person?', ty: 'chk' }, { k: 'composition', t: 'Option For Composition', ty: 'chk' },
      { k: 'compCat', t: 'Composition: category of registered person', ty: 'sel', o: Training.Comp.CATS.map(c => [c[0], c[1] + ', ' + c[2] + '%']), span: true, hint: 'A category of section 10(1), or section 10(2A): not both' },
      { k: 'r14a', t: 'Option for registration under Rule 14A', ty: 'chk', span: true, hint: 'For a supplier whose output tax on supplies to registered persons will not be more than ₹2,50,000 a month (Central, State / UT and Integrated Tax and Cess together). Aadhaar authentication is compulsory, the registration is granted electronically within 3 working days, and a PAN has one such registration in a State.' },
      { k: 'r14b', t: 'Registration under Rule 14B (supplies through an e-commerce operator from its warehouse in this State)', ty: 'chk', span: true, hint: 'From 1 November 2026: for a person registered in the home State who sells through an e-commerce operator from the operator\'s warehouse in another State, with output tax on supplies to registered persons within ₹2,50,000 a month. The warehouse is the principal place of business and the operator consents online.' },
      { k: 'homeGstin', t: 'Rule 14B: GSTIN of your registration in the home State', pat: 'gstin', up: true }, { k: 'ecoGstin', t: 'Rule 14B: GSTIN of the e-commerce operator', pat: 'gstin', up: true },
      { k: 'reason', t: 'Reason to obtain registration', ty: 'sel', o: REASONS, req: true }, { k: 'sezId', t: 'SEZ Entity ID', up: true, hint: 'For a SEZ Unit or a SEZ Developer' }, { k: 'commencement', t: 'Date of commencement of Business', ty: 'date', req: true }, { k: 'liability', t: 'Date on which liability to register arises', ty: 'date' },
      { ty: 'head', t: 'E-commerce Operator liable to pay tax under section 9(5)' }, { k: 'eco95', t: 'Are you an e-commerce operator liable to pay tax under section 9(5)?', ty: 'chk', span: true, hint: 'An operator that itself pays the tax on the notified services supplied through it, such as passenger transport or restaurant service' },
      { k: 'eco95Here', t: 'Section 9(5): physical presence in this State / UT', ty: 'sel', o: ['Yes', 'No'] }, { k: 'eco95Rep', t: 'Section 9(5): name of the authorised representative', hint: 'Where there is no physical presence' }, { k: 'eco95Pan', t: 'Section 9(5): PAN of the representative', pat: 'pan', up: true, dpan: true },
      { ty: 'head', t: 'Indicate Existing Registrations' }, { k: 'exType', t: 'Type of Registration', ty: 'sel', o: ['GSTIN', 'Professional Tax Registration Number', 'Professional Tax Enrolment Registration Number', 'Temporary ID', 'Registration Number under Value Added Tax (TIN)', 'Central Sales Tax Registration Number', 'Central Excise Registration Number', 'Service Tax Registration Number', 'Importer / Exporter Code Number', 'Corporate Identity Number / Foreign Company Registration Number', 'Shops and Establishment Registration Number', 'Others (Please specify)'] }, { k: 'exNo', t: 'Registration No.' }, { k: 'exDate', t: 'Date of Registration', ty: 'date' }];
    if (key === 'promoter') return withStates(PERSON).concat([{ ty: 'head', t: 'Other Information' }, { k: 'alsoSig', t: 'Also Authorized Signatory', ty: 'chk', span: true }]);
    if (key === 'signatory') return [{ k: 'primary', t: 'Primary Authorized Signatory', ty: 'chk', def: true, span: true }].concat(withStates(PERSON));
    if (key === 'rep') return [{ k: 'has', t: 'Do you have any Authorized Representative?', ty: 'chk', span: true }, { k: 'rtype', t: 'Type of Authorised Representative', ty: 'sel', o: ['GST Practitioner', 'Other'] }, { k: 'enrol', t: 'Enrolment ID' }, { k: 'rname', t: 'Name of Person' }, { k: 'rmobile', t: 'Mobile Number', pat: 'mobile' }, { k: 'remail', t: 'Email Address', pat: 'email' }];
    if (key === 'ppb') return [{ ty: 'head', t: 'Address' }, { k: 'pin', t: 'PIN Code', req: true, pat: 'pin' }, { k: 'state', t: 'State', ty: 'ro', def: a.state }, { k: 'pdistrict', t: 'District', ty: 'sel', o: [], dist: 'state', req: true, def: a.district }, { k: 'city', t: 'City / Town / Village', req: true }, { k: 'locality', t: 'Locality / Sub Locality' },
      { k: 'road', t: 'Road / Street', req: true }, { k: 'premises', t: 'Name of the Premises / Building' }, { k: 'bno', t: 'Building No. / Flat No.', req: true }, { k: 'floor', t: 'Floor No.' }, { k: 'landmark', t: 'Nearby Landmark' },
      { ty: 'head', t: 'Jurisdiction' }, { k: 'sjur', t: 'State Jurisdiction: Ward / Circle / Sector', req: true }, { k: 'commissionerate', t: 'Center Jurisdiction: Commissionerate', req: true }, { k: 'division', t: 'Division', req: true }, { k: 'range', t: 'Range', req: true },
      { ty: 'head', t: 'Contact Information' }, { k: 'oemail', t: 'Office Email Address', req: true, pat: 'email' }, { k: 'otel', t: 'Office Telephone Number (with STD Code)' }, { k: 'omobile', t: 'Mobile Number', req: true, pat: 'mobile' }, { k: 'fax', t: 'Office FAX Number (with STD Code)' },
      { ty: 'head', t: 'Nature of possession of premises' }, { k: 'possession', t: 'Please Select', ty: 'sel', o: kept('possession', POSSESSION), req: true }, { k: 'proof', t: 'Proof of Principal Place of Business', ty: 'sel', o: kept('proof', PROOFS), req: true },
      { k: 'proof2', t: 'Supporting paper of the owner / lessor / provider', ty: 'sel', o: PROOFS2, hint: 'Goes with premises of an ancestor, an agreement that is not registered, no agreement, a consent letter and a co-working space' }, { k: 'coGstin', t: 'GSTIN of the co-working provider (if applicable)', pat: 'gstin', up: true },
      { k: 'proofFile', t: 'Document Upload: proof of the principal place of business', ty: 'file', hint: 'Choose the paper from your device: PDF or JPEG, up to 1 MB, as on the portal. In the practice the file stays on your device: its name alone is kept with the application. Own: any one of the latest property tax receipt, the Municipal Khata copy, the property identification copy, the latest electricity or water bill. Ancestor: an affidavit, the death certificate and one such paper of the ancestor. Rented: the registered agreement; one that is not registered, with a paper of the lessor; with none, an undertaking and a bill in your own name. Consent: the letter and a paper of the owner. Co-working: the membership agreement naming the space and a paper of the provider. SEZ: the letter of approval. A certificate such as Udyam is not a proof of the premises.', span: true },
      { k: 'ebBoard', t: 'Electricity Board' }, { k: 'ebNo', t: 'Electricity Consumer Number (CA No.)', hint: 'Asked for the principal place of business in Maharashtra, Rajasthan, Odisha, Andhra Pradesh, Assam and Madhya Pradesh' },
      { ty: 'head', t: 'Nature of Business Activity being carried out at above mentioned premises' }].concat(NATURE.map((n, i) => ({ k: 'nb' + i, t: n, ty: 'chk' }))).concat([{ k: 'factoryNo', t: 'Factory Registration No.', hint: 'With Factory / Manufacturing, where the factory is registered' }, { k: 'aeoNo', t: 'Authorised Economic Operator (AEO) Certificate No.', hint: 'If the business holds one' }, { ty: 'head', t: 'Additional Place of Business' }, { k: 'hasApb', t: 'Have Additional Place of Business', ty: 'chk', span: true }]);
    if (key === 'apb') return [{ k: 'num', t: 'Number of additional places', ty: 'num' }, { k: 'apos', t: 'Nature of possession of these premises', ty: 'sel', o: POSSESSION }, { k: 'aproof', t: 'Proof of the Additional Place of Business', ty: 'sel', o: PROOFS }, { k: 'aproof2', t: 'Supporting paper of the owner / lessor / provider', ty: 'sel', o: PROOFS2 }, { k: 'addr', t: 'Address of each additional place of business (one a line)', ty: 'area', span: true, hint: b.ppb && b.ppb.hasApb ? '' : 'Tick "Have Additional Place of Business" on the Principal Place of Business tab to give additional places. Otherwise leave this tab as it is.' }];
    if (key === 'gs') return [{ ty: 'head', t: 'Goods: Details of Goods / Commodities supplied by the business (top 5)' }].concat([1, 2, 3, 4, 5].reduce((l, i) => l.concat([{ k: 'h' + i, t: 'HSN Code ' + i, ph: 'e.g. 8516' }, { k: 'hd' + i, t: 'Description of Goods ' + i }]), []))
      .concat([{ ty: 'head', t: 'Services: Details of Services offered by the business (top 5)' }]).concat([1, 2, 3, 4, 5].reduce((l, i) => l.concat([{ k: 's' + i, t: 'Service Classification Code ' + i, ph: 'e.g. 998519' }, { k: 'sd' + i, t: 'Description of Services ' + i }]), []));
    if (key === 'bank') return [{ ty: 'head', t: 'Details of Bank Accounts, where available' }].concat(BANK.map(f => Object.assign({}, f, { req: false }, f.k === 'acno' ? { hint: 'No account yet? Leave the tab blank: it is then furnished within 30 days of the registration certificate (Form GST REG-06) and before the first GSTR-1. The portal takes up to 10 accounts; the practice keeps one.' } : {})));
    if (key === 'state') return [{ k: 'ec', t: 'Professional Tax Employee Code (EC) No.' }, { k: 'rc', t: 'Professional Tax Registration Certificate (RC) No.' }, { k: 'excise', t: 'State Excise License No.' }, { k: 'exciseName', t: 'Name of the person in whose name Excise License is held' }];
    if (key === 'aadhaar') return [{ k: 'opt', t: 'Would you like to opt for Aadhaar authentication of details of Promoter / Partner, Primary Authorized Signatory added by you?', ty: 'chk', def: true, span: true, hint: 'With Aadhaar authentication an application is decided within 7 working days (3 working days under rule 9A for a low-risk applicant, and under rule 14A). Where the portal asks for biometric authentication, the photograph and the original documents are taken at a GST Suvidha Kendra, within 15 days of the TRN. Without Aadhaar authentication the premises are verified physically and the application takes up to 30 days. Rule 14A and rule 14B need Aadhaar authentication.' }];
    const sg = b.signatory || {}, name = [sg.fname, sg.mname, sg.lname].filter(Boolean).join(' ');
    return [{ k: 'declare', t: 'I hereby solemnly affirm and declare that the information given herein above is true and correct to the best of my knowledge and belief and nothing has been concealed therefrom.', ty: 'chk', span: true },
      { k: 'signName', t: 'Name of Authorized Signatory', ty: 'ro', def: name }, { k: 'place', t: 'Place', req: true }, { k: 'desig', t: 'Designation / Status', ty: 'ro', def: sg.designation || '' }];
  }
  const STATUS = { draft: ['Draft', 'warn'], submitted: ['Pending for Processing', ''], approved: ['Approved', 'ok'] };
  const regOf = (d, id) => d.gst.regs.find(r => r.id === id);
  /* The time a registration was under the composition scheme: { from, to } in ms, null when it never was. It is there from
     the registration, or from the day of Form GST CMP-02 (r.cmp02), until the day of Form GST CMP-04 (r.cmp04); see
     traincomp.js. A month with a day outside it has GSTR-1 and GSTR-3B, one with a day in it belongs to a CMP-08. */
  const spell = (r) => bizOf(r).composition || r.cmp04 ? { from: r.cmp02 ? U.dateMs(r.cmp02.date) : -Infinity, to: r.cmp04 ? U.dateMs(r.cmp04.date) : Infinity } : null;
  const inMonth = (r, fp, comp) => { const w = spell(r), a = new Date(+fp.slice(2), +fp.slice(0, 2) - 1, 1).getTime(), b = new Date(+fp.slice(2), +fp.slice(0, 2), 1).getTime() - 1; return comp ? !!w && a < w.to && b >= w.from : !w || a < w.from || b >= w.to; };
  // Form GST REG-16: r.cancel = { arn, at, date (from which), data, state: 'pending' (suspended) | 'done', okAt, form }
  const isCancelled = (r) => !!(r && r.cancel && r.cancel.state === 'done');
  const cancelOrd = (r) => { const dt = new Date(U.dateMs(r.cancel.date)); return dt.getFullYear() * 100 + dt.getMonth() + 1; };
  const bizOf = (r) => (r && r.b && r.b.biz) || {};
  // How long the real portal takes over an application, by the way it was made (rules 9, 9A, 14A and 14B)
  const grantText = (r) => { const bz = bizOf(r), aad = !!(((r.b || {}).aadhaar || {}).opt);
    return bz.r14a ? 'under rule 14A the registration is granted electronically within 3 working days of the Aadhaar authentication, without an officer'
      : bz.r14b ? 'under rule 14B the e-commerce operator consents online within 7 working days and the officer of the home State verifies the application; it is deemed approved if nothing is done in 30 days'
      : aad ? 'the application is decided within 7 working days (within 3 working days, by the system, under rule 9A where the applicant is found low-risk); if the officer raises no query (Form GST REG-03) in that time it is deemed approved'
      : 'without Aadhaar authentication the premises are verified physically and the application is decided within 30 days'; };
  // The bank account given in the application is that of the registration once it is granted
  const takeBank = (r) => { const k = (r.b || {}).bank; if (!r.bank && k && k.acno) r.bank = Object.assign({}, k, { at: num(r.approvedAt) }); };
  // Rule 10A: one that was not given in the application is furnished within 30 days of the grant, or before the first GSTR-1 / IFF, whichever is earlier
  const bankDue = (r) => fmtD(new Date(num(r.approvedAt || Date.now()) + 30 * 86400000));
  const HSNS_INFO = '<p><b>Health Security se National Security (HSNS) Cess</b> is a separate cess of the Centre, in force from 1 February 2026, on the <b>manufacture of pan masala</b>. It is charged on the machines (the installed capacity) of a factory, not on its sales, and comes over and above GST. It is not part of a GST registration and is not practised here.</p>' +
    '<ol><li><b>Enrolment</b> on the GST portal under the <b>HSNS Cess</b> tab as a new user, with the name, the PAN, the email address and the mobile number: an Enrolment Reference Number (ERN) is given.</li><li><b>Registration</b> in <b>Form HSNS REG-01</b> with that ERN. The cess can be paid on the temporary registration number, once the application is submitted.</li>' +
    '<li><b>Declaration</b> of the machines in <b>Form HSNS DEC-01</b>, within 7 days of the grant of registration.</li><li><b>Payment</b> every month, at the beginning of the month and not later than its 7th day, and the returns prescribed.</li></ol>' +
    '<p class="hint">Every person who manufactures pan masala registers. Tobacco products are under central excise instead. Read the HSNS Cess Act, 2025 and its rules (notifications of 31 December 2025 and 1 January 2026) before applying.</p>';
  const addrOf = (p) => [p.bno, p.floor, p.premises, p.road, p.locality, p.city, p.pdistrict, U.stateName(p.state || ''), p.pin].filter(Boolean).join(', ');

  /* What a tab of Part B must satisfy beyond its mandatory fields, as the portal checks an application:
     [field, words] of the first thing that is wrong, or null. */
  const HSN_RE = /^[0-9]{4}([0-9]{2}){0,2}$/, SAC_RE = /^99[0-9]{2,4}$/;
  function regError(key, o, reg) {
    const ms = (v) => U.dateMs(v) || 0, today = Date.now() + 86400000;
    if (key === 'biz') {
      const want = PAN_KIND[o.constitution], got = String(reg.a.pan || '')[3];
      if (want && !want.includes(got)) return ['constitution', 'The PAN ' + reg.a.pan + ' is that of ' + ((PAN_HOLDERS.find(h => h[0] === got) || [0, 'another kind of holder'])[1]).toLowerCase() + ' (its fourth letter is ' + got + '): a ' + o.constitution + ' has ' + want.split('').join(' or ') + ' there'];
      const cno = CONST_NO[o.constitution], cdoc = CONST_DOC[o.constitution], sez = /^SEZ/.test(o.reason || '');
      if (cno && !cno[1].test(o.constNo || '')) return ['constNo', 'A ' + o.constitution + ' gives its ' + cno[0] + ': ' + cno[2]];
      if (o.constNo && ['Proprietorship', 'Partnership', 'Hindu Undivided Family'].includes(o.constitution)) return ['constNo', 'A ' + o.constitution + ' has no CIN, LLPIN, FCRN or FLLPIN: clear it'];
      if (cdoc && !cdoc.includes(o.constProof)) return ['constProof', 'The constitution ' + o.constitution + ' is proved by: ' + cdoc.join(', ')];
      if (!cdoc && o.constProof) return ['constProof', 'No proof of constitution is asked of a ' + o.constitution + ': clear it'];
      // (the common details of a Multistate Registration have no State: what is the State's own is asked in its application)
      if (reg.a.state) {
        if (sez && !o.sezId) return ['sezId', 'A ' + o.reason + ' gives its SEZ Entity ID'];
        if (!sez && o.sezId) return ['sezId', 'The SEZ Entity ID is for a SEZ Unit or a SEZ Developer: choose that reason, or clear it'];
        if (o.eco95 && !o.eco95Here) return ['eco95Here', 'Section 9(5): say whether you have a physical presence in ' + U.stateName(reg.a.state)];
        if (o.eco95 && o.eco95Here === 'No' && !o.eco95Rep) return ['eco95Rep', 'Section 9(5): without a physical presence in the State, give the authorised representative'];
        if (o.eco95 && o.eco95Here === 'No' && !o.eco95Pan) return ['eco95Pan', 'Section 9(5): give the PAN of the representative'];
        if (!o.eco95 && (o.eco95Here || o.eco95Rep || o.eco95Pan)) return ['eco95', 'The details of section 9(5) are given by an e-commerce operator liable under it: tick it, or clear them'];
      }
      if (ms(o.commencement) > today) return ['commencement', 'The date of commencement cannot be in the future'];
      if (o.liability && ms(o.liability) > today) return ['liability', 'The date on which liability to register arises cannot be in the future'];
      if (o.liability && ms(o.liability) < ms(o.commencement)) return ['liability', 'The liability to register cannot arise before the business commenced'];
      if ((o.exNo || o.exDate) && !o.exType) return ['exType', 'Choose the type of the existing registration'];
      if (o.exType && !o.exNo) return ['exNo', 'Give the number of the existing registration'];
      if (o.exDate && ms(o.exDate) > today) return ['exDate', 'The date of the existing registration cannot be in the future'];
      // The other applications on the same PAN (submitted or approved): what the law holds across the registrations of a person
      const code = sc(reg.a.state || ''), same = load().gst.regs.filter(x => x.id !== reg.id && x.status !== 'draft' && !isCancelled(x) && x.a && x.a.pan === reg.a.pan), inState = same.filter(x => sc(x.a.state || '') === code), bz = (x) => (x.b && x.b.biz) || {};
      if (o.r14a && o.r14b) return ['r14b', 'Choose rule 14A or rule 14B, not both: a person registered under rule 14A first withdraws from it (Form GST REG-32) to register under rule 14B'];
      if (o.r14a && inState.some(x => bz(x).r14a)) return ['r14a', 'The PAN ' + reg.a.pan + ' already has a registration under rule 14A in ' + U.stateName(reg.a.state) + ': a PAN has one such registration in a State or Union Territory'];
      if (o.r14b) {
        if (!o.homeGstin) return ['homeGstin', 'Rule 14B: give the GSTIN of your registration in the home State'];
        if (o.homeGstin.slice(2, 12) !== reg.a.pan) return ['homeGstin', 'The GSTIN of the home State is on your own PAN (' + reg.a.pan + '): its 3rd to 12th characters are the PAN'];
        if (o.homeGstin.slice(0, 2) === code) return ['homeGstin', 'Rule 14B is for a warehouse in a State other than the home State: this GSTIN is of ' + U.stateName(reg.a.state) + ' itself'];
        if (!o.ecoGstin) return ['ecoGstin', 'Rule 14B: give the GSTIN of the e-commerce operator whose warehouse it is'];
        if (o.ecoGstin.slice(2, 12) === reg.a.pan) return ['ecoGstin', 'The e-commerce operator is another person: this GSTIN is on your own PAN'];
        if (inState.some(x => bz(x).r14b)) return ['r14b', 'The PAN ' + reg.a.pan + ' already has a registration under rule 14B in ' + U.stateName(reg.a.state) + ': a PAN has one such registration in a State'];
      } else if (o.homeGstin || o.ecoGstin) return ['r14b', 'The GSTIN of the home State and of the e-commerce operator are given for a registration under rule 14B: tick it, or clear them'];
      const mixed = same.find(x => !!bz(x).composition !== !!o.composition);
      if (mixed) return ['composition', 'The PAN ' + reg.a.pan + ' has another registration (' + (mixed.gstin || mixed.arn || mixed.trn) + ') ' + (bz(mixed).composition ? 'under' : 'outside') + ' the composition scheme: the scheme is opted for all the registrations of a PAN or for none (section 10(2))'];
      if (o.composition && !o.compCat) return ['compCat', 'Choose the category of the composition levy: the rate of tax follows it'];
      if (!o.composition && o.compCat) return ['compCat', 'The category goes with the option for composition: tick it, or clear the category'];
    }
    if (key === 'promoter' || key === 'signatory') {
      if (ms(o.dob) > today) return ['dob', 'The date of birth cannot be in the future'];
      if (ageAt(o.dob, U.today()) < 18) return ['dob', 'A promoter or an authorized signatory is 18 years or older'];
      if (String(o.ppan || '')[3] !== 'P') return ['ppan', 'This is the PAN of a person: its fourth letter is P'];
      if (!o.citizen && !o.passport) return ['passport', 'Give the passport number of a person who is not a citizen of India'];
      if (o.din && !/^[0-9]{8}$/.test(o.din)) return ['din', 'A Director Identification Number is 8 digits'];
      const cons = bizOf(reg).constitution; if (key === 'promoter' && NEED_DIN.includes(cons) && !o.din) return ['din', 'Give the Director Identification Number: ' + (/Liability/.test(cons) ? 'the designated partners of an LLP have one' : 'the directors of a company have one')];
    }
    if (key === 'rep' && o.has) { if (!o.rtype) return ['rtype', 'Choose the type of authorised representative']; if (!o.rname) return ['rname', 'Give the name of the authorised representative']; if (!o.rmobile) return ['rmobile', 'Give the mobile number of the authorised representative']; if (o.rtype === 'GST Practitioner' && !o.enrol) return ['enrol', 'Give the enrolment ID of the GST practitioner']; }
    if (key === 'ppb') { if (!NATURE.some((n, i) => o['nb' + i])) return ['nb0', 'Tick at least one Nature of Business Activity']; if (o.otel && !/^[0-9]{8,12}$/.test(String(o.otel).replace(/[\s-]/g, ''))) return ['otel', 'The office telephone number is its digits with the STD code'];
      const pr = premisesError(o, 'possession', 'proof', 'proof2', bizOf(reg).constitution); if (pr) return pr;
      if (o.coGstin && o.possession !== 'Co-working space') return ['coGstin', 'The GSTIN of the provider goes with a co-working space'];
      if (EB_STATES.includes(sc(reg.a.state || '')) && !o.ebNo) return ['ebNo', 'In ' + U.stateName(reg.a.state) + ' the electricity consumer number of the principal place of business is asked for'];
      if (o.ebNo && !/^[A-Za-z0-9\/-]{4,20}$/.test(o.ebNo)) return ['ebNo', 'An electricity consumer number is 4 to 20 letters and digits'];
      if (o.ebNo && !o.ebBoard) return ['ebBoard', 'Give the electricity board (the distribution company) of this consumer number']; }
    if (key === 'apb') {
      const want = !!((reg.b.ppb || {}).hasApb), lines = String(o.addr || '').split('\n').map(x => x.trim()).filter(Boolean);
      if (want && !(num(o.num) >= 1)) return ['num', 'Give the number of additional places of business (ticked on the Principal Place of Business tab)'];
      if (!want && (num(o.num) > 0 || lines.length)) return ['num', 'Tick "Have Additional Place of Business" on the Principal Place of Business tab first'];
      if (num(o.num) !== lines.length) return ['addr', 'Give one address a line: ' + num(o.num) + ' place' + (num(o.num) === 1 ? '' : 's') + ', ' + lines.length + ' address' + (lines.length === 1 ? '' : 'es')];
      if (want) { if (!o.apos) return ['apos', 'Choose the nature of possession of the additional places']; const pr = premisesError(o, 'apos', 'aproof', 'aproof2', bizOf(reg).constitution); if (pr) return pr; }
    }
    if (key === 'bank' && BANK.some(f => o[f.k])) {
      const no = BANK.find(f => f.req && !o[f.k]); if (no) return [no.k, no.t + ' is required for the bank account (or clear the whole tab)'];
      if (!/^[0-9]{9,18}$/.test(o.acno)) return ['acno', 'A bank account number is 9 to 18 digits'];
    }
    if (key === 'gs') {
      if (![1, 2, 3, 4, 5].some(i => o['h' + i] || o['s' + i])) return ['h1', 'Give at least one HSN code of goods or one service code'];
      const seen = new Set();
      for (const i of [1, 2, 3, 4, 5]) {
        const h = String(o['h' + i] || ''), s = String(o['s' + i] || '');
        if (h && (!HSN_RE.test(h) || /^99/.test(h))) return ['h' + i, 'An HSN code of goods is 4, 6 or 8 digits (codes beginning with 99 are services)'];
        if (s && !SAC_RE.test(s)) return ['s' + i, 'A service code is 4 to 6 digits beginning with 99'];
        if (h && !o['hd' + i]) return ['hd' + i, 'Give the description of the goods of HSN ' + h];
        if (s && !o['sd' + i]) return ['sd' + i, 'Give the description of the service ' + s];
        if (!h && o['hd' + i]) return ['h' + i, 'Give the HSN code of ' + o['hd' + i]];
        if (!s && o['sd' + i]) return ['s' + i, 'Give the service code of ' + o['sd' + i]];
        for (const c of [h, s]) { if (!c) continue; if (seen.has(c)) return [(c === h ? 'h' : 's') + i, 'The code ' + c + ' is entered twice']; seen.add(c); }
      }
    }
    return null;
  }
  // The applications sent to, and decided by, the member who made a student's login (server/supabase/students.sql)
  const Apps = {
    on() { return Students.available(); },
    said(r) { if (r && r.error) throw new Error(String(r.error)); return r; },
    // (edited_at: when the member corrected the application; a server that does not have the column yet is asked without it)
    mine() { const ask = (cols) => Sub.withToken((token) => Supabase.http('GET', '/rest/v1/training_apps?select=' + cols + '&order=updated_at.desc', undefined, token)), cols = 'student_id,id,student,data,status,gstin,remark,updated_at';
      return ask(cols + ',edited_at').catch(e => { if (e && e.status === 400) return ask(cols); throw e; }); },
    edit(row, data) { return Companies.rpc('training_edit', { student_in: row.student_id, app_in: row.id, app: { a: data.a, b: data.b, trn: data.trn, arn: data.arn, submittedAt: data.submittedAt } }).then(Apps.said); },
    // Sending and deciding go through the server's student function, which mails the trainer of an application that
    // waits and the student of an approval or a rejection (gst_submit, gst_decide: { ok, mailed }). A server whose function does not
    // know them yet, or cannot be reached, is asked as before, without the mail.
    viaFn(body, plain) { return Students.call(body).catch(e => { if (e && e.status !== 401 && /Unknown action|not set up on the server|Could not reach|Failed to fetch|NetworkError|Load failed/i.test(e.message || '')) return plain(); throw e; }); },
    submit(reg) { const app = { a: reg.a, b: reg.b, trn: reg.trn, arn: reg.arn, submittedAt: reg.submittedAt }; return Apps.viaFn({ action: 'gst_submit', id: reg.id, app }, () => Companies.rpc('training_submit', { app_in: reg.id, app }).then(Apps.said)); },
    decide(row, approve, gstin, remark) { return Apps.viaFn({ action: 'gst_decide', student: row.student_id, id: row.id, approve: !!approve, gstin: gstin || '', remark: remark || '' }, () => Companies.rpc('training_decide', { student_in: row.student_id, app_in: row.id, approve: !!approve, gstin_in: gstin || '', remark_in: remark || '' }).then(Apps.said)).then(r => { try { if (global.Bell) Bell.pull(); } catch (e) { /* the bell asks again by itself */ } return r; }); }
  };

  // What the member decided on a student's applications, put into the copy here; true when something changed
  function merge(rows) {
    const x = load(); let changed = false;
    rows.forEach(row => { const r = regOf(x, row.id); if (!r) return;
      // What the member corrected in the application comes into the student's copy
      if (row.edited_at && r.editedAt !== row.edited_at && row.data && row.data.a) { r.a = row.data.a; r.b = row.data.b || r.b; r.editedAt = row.edited_at; changed = true; }
      if (row.status === 'approved' && r.status !== 'approved') { r.status = 'approved'; r.gstin = row.gstin; r.approvedAt = Date.parse(row.updated_at) || Date.now(); r.sent = true; delete r.remark; takeBank(r); changed = true; }
      else if (row.status === 'rejected' && r.status === 'submitted' && r.sent) { r.status = 'draft'; r.remark = row.remark || 'Rejected'; r.sent = false; r.done.verify = false; delete r.arn; changed = true; }
      else if (row.status === 'submitted' && r.status === 'submitted' && !r.sent) { r.sent = true; changed = true; } });
    if (changed) save(x);
    return adopt() || changed;
  }
  /* A student types no GSTIN: the company that is open takes the one of the practice registration made in it. mineNow: the approved registration the
     books stand under; setMine puts one into the company profile (name, GSTIN, address, contacts, bank account);
     adopt does so by itself with the latest approved one while the books stand under none. */
  const mineNow = () => { const g = String(Store.company().gstin || ''); return isStudent() && g ? approved(load()).find(r => r.gstin === g) || null : null; };
  function setMine(r) {
    // (in the first company, and in a company the student made: Training > My Companies, traincos.js)
    if (!isStudent() || !r || !r.gstin || (Store.cid && Companies.role() !== 'owner')) return false;
    const c = Store.company(), bz = bizOf(r), bk = r.bank || {};
    const o = Object.assign({}, c, { country: 'IN', name: bz.trade || r.a.legal, gstin: r.gstin, gstType: bz.composition ? 'Composition' : 'Regular', state: r.a.state, address: addrOf((r.b || {}).ppb || {}).toUpperCase() || String((r.a.district || '') + ', ' + U.stateName(r.a.state)).toUpperCase(), phone: r.a.mobile || c.phone, email: r.a.email || c.email },
      bk.acno ? { bankAccountNo: bk.acno, bankIfsc: bk.ifsc || '', bankName: bk.bank || '', bankBranch: bk.branch || '', bankHolder: r.a.legal } : {});
    if (Store.saveCompany(o) === false) return false;
    App.refreshBar(); UI.toast('Your company is now ' + o.name + ', GSTIN ' + r.gstin, 5000, 'ok'); return true;
  }
  function adopt() { if (!isStudent() || mineNow()) return false; const l = approved(load()).filter(r => !isCancelled(r)).sort((a, b) => num(b.approvedAt) - num(a.approvedAt)); return l.length ? setMine(l[0]) : false; }
  // At the login of a student, and when the bell hears of an approval: what was decided is fetched and the company follows it
  function syncMine() {
    if (!isStudent()) return Promise.resolve(false);
    const draw = (ch) => { if (ch && App.current && App.current.route === 'dashboard') App.refresh(); return ch; };
    const now = adopt(); if (!Apps.on()) return Promise.resolve(draw(now));
    return Apps.mine().then(rows => draw(merge(Array.isArray(rows) ? rows : []) || now), () => draw(now));
  }

  // ------------------------------------------------------------ amendment of a registration (Form GST REG-14)
  const AMEND = [['names', 'Legal Name / Trade Name'], ['ppb', 'Principal Place of Business'], ['apb', 'Additional Places of Business'], ['promoter', 'Promoter / Partners'], ['signatory', 'Authorized Signatory'], ['rep', 'Authorized Representative'], ['gs', 'Goods and Services'], ['state', 'State Specific Information']];
  const pendingAmend = (r) => (r.amends || []).find(a => !a.okAt) || null;
  // Puts an amendment into the registration; the legal name and the promoters into every registration of the PAN. How many it changed
  function applyAmend(d, r, a) {
    const o = a.data, all = approved(d).filter(x => x.a.pan === r.a.pan && !isCancelled(x)), copy = () => JSON.parse(JSON.stringify(o)); let n = 1;
    if (a.part === 'names') { r.b.biz.trade = o.trade; if (o.legal !== r.a.legal) { n = all.length; all.forEach(x => { x.a.legal = o.legal; if (x.b.biz) x.b.biz.legal = o.legal; }); } }
    else if (a.part === 'promoter') { n = all.length; all.forEach(x => { x.b.promoter = copy(); }); }
    else { r.b[a.part] = copy(); if (a.part === 'apb') r.b.ppb.hasApb = true; }
    a.okAt = Date.now(); delete a.data; return n;
  }
  // The company of a student's practice books follows the registration it stands under
  const follow = (r) => { const m = mineNow(); if (m && m.a.pan === r.a.pan) setMine(m); };
  // ------------------------------------------------------------ cancellation of a registration (Form GST REG-16)
  /* Rule 20 as it stands from 1 December 2026 (notifications 05/2026 and 08/2026-Central Tax): the application is made
     within 30 days of the event (no limit on the death of a proprietor), the registration is suspended meanwhile, and
     the system cancels it by itself (Form GST REG-38) when the returns are filed and the dues paid; otherwise it goes to
     the officer (a notice in REG-03, the reply in REG-04, the order in REG-19). Section 29(5): on what is in stock the
     higher of the credit taken and the output tax is paid. Section 45: the final return, GSTR-10, within three months. */
  const DEATH = 'Death of the sole proprietor', TRANSFER = 'Transfer of business: sale, amalgamation, merger, de-merger or lease';
  const CAN_WHY = ['Discontinuance or closure of business', 'Ceased to be liable to pay tax', TRANSFER, 'Change in constitution of business leading to a change in PAN', DEATH];
  const STOCK = [['inp', 'Inputs held in stock'], ['semi', 'Inputs contained in semi-finished goods held in stock'], ['fin', 'Inputs contained in finished goods held in stock'], ['cap', 'Capital goods / plant and machinery']];
  const stockDue = (o) => r2(STOCK.reduce((s, x) => s + Math.max(num(o[x[0] + '_itc']), num(o[x[0] + '_out'])), 0));
  const finalBy = (r) => { const dt = new Date(Math.max(U.dateMs(r.cancel.date), num(r.cancel.okAt))); return fmtD(new Date(dt.getFullYear(), dt.getMonth() + 3, dt.getDate())); };
  // The returns of the periods that ended on or before the day of cancellation and are not filed: ['GSTR-1 of May 2026' ...]
  function unfiled(d, r, date) {
    const dt = new Date(U.dateMs(date) + 86400000), out = spell(r) ? Training.Comp.unfiled(d, r, date) : [];                 // a period that ends on that very day counts
    periodsBefore(r, fpOf(dt.getMonth(), dt.getFullYear())).forEach(f => ['1', '3B'].forEach(w => { if ((d.gst.rets[retKey(r.gstin, f, w)] || {}).status !== 'Filed' && !barred(f, w)) out.push((w === '1' ? 'GSTR-1' : 'GSTR-3B') + ' of ' + fpLabel(f)); }));
    return out;
  }
  const someOf = (l) => l.slice(0, 6).join(', ') + (l.length > 6 ? ' and ' + (l.length - 6) + ' more' : '');
  // What is wrong with an application: [field, words], or null
  function cancelError(o, r) {
    const ms = U.dateMs(o.date), ev = U.dateMs(o.event), from = U.dateMs(bizOf(r).liability || bizOf(r).commencement) || 0, due = stockDue(o), death = o.reason === DEATH;
    if (!CAN_WHY.includes(o.reason)) return ['reason', 'Choose the reason for cancellation'];
    if (death && bizOf(r).constitution !== 'Proprietorship') return ['reason', 'This reason is for a proprietorship: ' + r.a.legal + ' is a ' + bizOf(r).constitution];
    if (!ev || ev > Date.now()) return ['event', 'Give the date of the event, not one in the future'];
    if (!ms || ms > Date.now()) return ['date', 'Give the date from which the registration is to be cancelled, not one in the future'];
    if (ms < ev) return ['date', 'The registration cannot be cancelled from a day before the event'];
    if (ms < from) return ['date', 'The registration took effect on ' + fmtD(new Date(from)) + ': it cannot be cancelled from an earlier day'];
    if (o.reason === TRANSFER && !o.toGstin) return ['toGstin', 'Give the GSTIN of the person the business is transferred to'];
    if (o.reason !== TRANSFER && o.toGstin) return ['toGstin', 'The GSTIN of a transferee goes with a transfer of business: clear it'];
    if (o.toGstin && o.toGstin === r.gstin) return ['toGstin', 'The transferee is another registration, not this one'];
    if (death && !o.heir) return ['heir', 'Give the name of the legal heir who applies'];
    if (!death && o.heir) return ['heir', 'A legal heir applies on the death of the proprietor alone: clear it'];
    for (const x of STOCK) for (const k of ['val', 'itc', 'out']) { if (num(o[x[0] + '_' + k]) < 0) return [x[0] + '_' + k, 'An amount cannot be negative']; }
    const any = STOCK.find(x => ['val', 'itc', 'out'].some(k => num(o[x[0] + '_' + k]) > 0)), bare = STOCK.find(x => !(num(o[x[0] + '_val']) > 0) && (num(o[x[0] + '_itc']) > 0 || num(o[x[0] + '_out']) > 0));
    if (o.nil && any) return ['nil', 'NIL is ticked and the table of stock has figures: clear one of them'];
    if (!o.nil && !any) return ['nil', 'Give what is held in stock, or tick that there is nothing (NIL)'];
    if (bare) return [bare[0] + '_val', 'Give the value of: ' + bare[1]];
    if (num(o.payCash) < 0 || num(o.payCredit) < 0) return ['payCash', 'An amount cannot be negative'];
    if (Math.abs(num(o.payCash) + num(o.payCredit) - due) > 0.5) return ['payCash', 'The amount payable is ' + money(due) + ': what is paid from the cash and the credit ledger comes to ' + money(r2(num(o.payCash) + num(o.payCredit)))];
    return null;
  }
  // ------------------------------------------------------------ the final return (Form GSTR-10)
  /* Section 45 and rule 81: filed by a regular taxpayer whose registration is cancelled, within three months of the
     cancellation or of its order, whichever is later. Table 8 is the stock held, document by document (8A, 8B, 8C with
     the supplier's invoice, 8D without one, on the certificate of a chartered or cost accountant); table 9 what is
     payable on it, less what was paid with Form GST REG-16; table 10 interest and late fee (section 47(1): ₹200 a day,
     not above ₹10,000, Central and State tax together). r.draft10 = { nil, items, ca } until it is filed as r.final. */
  const T8 = [['8A', 'Inputs held in stock, where invoices are available'], ['8B', 'Inputs contained in semi-finished or finished goods held in stock, where invoices are available'], ['8C', 'Capital goods / plant and machinery held in stock'], ['8D', 'Inputs held in stock, or contained in semi-finished or finished goods, where invoices are not available']];
  const TAX4 = [['iamt', 'Integrated Tax'], ['camt', 'Central Tax'], ['samt', 'State / UT Tax'], ['csamt', 'Cess']], itemTax = (i) => r2(TAX4.reduce((s, t) => s + num(i[t[0]]), 0));
  const dayOf = (ms) => { const t = new Date(ms); return new Date(t.getFullYear(), t.getMonth(), t.getDate()).getTime(); };
  const finalFee = (r, at) => Math.min(10000, Math.max(0, Math.round((dayOf(at) - U.dateMs(finalBy(r))) / 86400000)) * 200);
  function finalSum(r, f, at) {
    const items = f.nil ? [] : f.items || [], by = {}; TAX4.forEach(t => { by[t[0]] = r2(items.reduce((s, i) => s + num(i[t[0]]), 0)); });
    const due = r2(items.reduce((s, i) => s + itemTax(i), 0)), before = stockDue(r.cancel.data || {}), bal = r2(Math.max(0, due - before)), fee = finalFee(r, at);
    return { by, due, before, bal, fee };
  }
  // What is wrong with a line of table 8: [field, words], or null
  function itemError(o, r) {
    const bare = o.tb === '8D', date = U.dateMs(o.date);
    if (!T8.some(t => t[0] === o.tb)) return ['tb', 'Choose the table'];
    if (!bare && (!o.gstin || !o.inv || !o.date)) return [!o.gstin ? 'gstin' : !o.inv ? 'inv' : 'date', 'Table ' + o.tb + ' gives the GSTIN of the supplier and the number and date of the invoice (stock without an invoice goes to table 8D)'];
    if (bare && (o.gstin || o.inv || o.date)) return [o.gstin ? 'gstin' : o.inv ? 'inv' : 'date', 'Table 8D is for stock without an invoice: clear the supplier and the invoice'];
    if (o.gstin && o.gstin === r.gstin) return ['gstin', 'The supplier is another registration, not this one'];
    if (date && date > U.dateMs(r.cancel.date)) return ['date', 'The invoice is of a day after the cancellation (' + r.cancel.date + ')'];
    if (!(num(o.qty) > 0)) return ['qty', 'Give the quantity']; if (!(num(o.val) > 0)) return ['val', 'Give the value'];
    if (TAX4.some(t => num(o[t[0]]) < 0)) return ['iamt', 'An amount cannot be negative'];
    if (num(o.iamt) > 0 && (num(o.camt) > 0 || num(o.samt) > 0)) return ['iamt', 'An invoice has integrated tax, or central and State tax, not both'];
    if (Math.abs(num(o.camt) - num(o.samt)) > 0.01) return ['samt', 'Central tax and State tax are equal'];
    if (itemTax(o) > num(o.val)) return ['iamt', 'The tax is more than the value'];
    return null;
  }
  // What keeps the return from being filed: [field, words], or null. pay = { intr, cash, credit }
  function finalError(d, r, f, pay, at) {
    const S = finalSum(r, f, at), items = f.items || [], n = new Date(at), next = fpOf(n.getMonth(), n.getFullYear()), ca = f.ca || {};
    const want = periodsBefore(r, next).reduce((l, p) => l.concat(['1', '3B'].filter(w => (d.gst.rets[retKey(r.gstin, p, w)] || {}).status !== 'Filed' && !barred(p, w)).map(w => (w === '1' ? 'GSTR-1' : 'GSTR-3B') + ' of ' + fpLabel(p))), []);
    if (want.length) return ['', 'These returns are filed first: ' + someOf(want)];
    if (f.nil && items.length) return ['nil', 'NIL is ticked and table 8 has lines: delete them, or untick it'];
    if (!f.nil && !items.length) return ['nil', 'Give the stock held in table 8, or tick that there was none (NIL)'];
    if (f.nil && S.before > 0) return ['nil', 'The application in Form GST REG-16 gave stock with ' + money(S.before) + ' payable: give it in table 8'];
    if (!f.nil && items.some(i => i.tb === '8D') && !(ca.name && ca.no)) return ['caName', 'Stock without invoices (table 8D) is certified by a chartered or cost accountant: give the name and the membership number'];
    if (['intr', 'cash', 'credit'].some(k => num(pay[k]) < 0)) return ['cash', 'An amount cannot be negative'];
    if (num(pay.credit) > S.bal) return ['credit', 'The credit ledger pays tax alone, ' + money(S.bal) + ' here: interest and late fee are paid in cash'];
    const all = r2(S.bal + S.fee + num(pay.intr)), paid = r2(num(pay.cash) + num(pay.credit)); if (Math.abs(all - paid) > 0.5) return ['cash', 'The balance, the interest and the late fee come to ' + money(all) + '; what is paid comes to ' + money(paid)];
    return null;
  }
  const itemF = () => [{ k: 'tb', t: 'Table', ty: 'sel', o: T8.map(t => [t[0], t[0] + ': ' + t[1]]), req: true, span: true }, { k: 'gstin', t: 'GSTIN of the supplier', pat: 'gstin', up: true }, { k: 'inv', t: 'Invoice / Bill of Entry No.', up: true }, { k: 'date', t: 'Invoice / Bill of Entry Date', ty: 'date' }, { k: 'desc', t: 'Description of the goods', req: true },
    { k: 'uqc', t: 'Unit Quantity Code (UQC)', ty: 'sel', o: UQCS, req: true }, { k: 'qty', t: 'Quantity', ty: 'num', req: true }, { k: 'val', t: 'Value (as adjusted by debit / credit notes)', ty: 'num', req: true, span: true }, { ty: 'head', t: 'Input tax credit or tax payable, whichever is higher' }].concat(TAX4.map(t => ({ k: t[0], t: t[1], ty: 'num' })));
  const Reg = {
    finalForm(id) {
      const d = load(), r = regOf(d, id); if (!r || !isCancelled(r) || bizOf(r).composition) return Reg.list();
      const filed = r.final, f = filed || Object.assign({ nil: false, items: [], ca: {} }, r.draft10), at = filed ? filed.at : Date.now(), S = finalSum(r, f, at), pay = filed ? filed.pay : {};
      const put = (fn) => { const x = load(), y = regOf(x, id); y.draft10 = Object.assign({ nil: false, items: [], ca: {} }, y.draft10); fn(y.draft10); save(x); };
      const row = (i) => '<tr><td>' + esc(i.gstin || '-') + '</td><td>' + esc(i.inv || '-') + (i.date ? '<div class="small muted">' + esc(i.date) + '</div>' : '') + '</td><td class="left">' + esc(i.desc) + '</td><td>' + esc(i.qty + ' ' + String(i.uqc).split('-')[0]) + '</td><td class="num">' + money(num(i.val)) + '</td>' + TAX4.map(t => '<td class="num">' + money(num(i[t[0]])) + '</td>').join('') + (filed ? '' : '<td class="actions"><button class="btn sm outline" data-fe="' + i.id + '">Edit</button><button class="btn sm red" data-fd="' + i.id + '">Delete</button></td>') + '</tr>';
      const num2 = (k, t, v) => UI.field(t, UI.input('fr_' + k, v == null ? '' : v, { type: 'number', disabled: !!filed, attrs: ' min="0" step="any"' }));
      const root = frame('Training: Final Return (GSTR-10)', 'gstreg',
        card('Final Return: Form GSTR-10', kvs([['1. GSTIN', '<b>' + esc(r.gstin) + '</b>'], ['2. Legal Name', esc(r.a.legal)], ['3. Trade Name', esc(bizOf(r).trade || '-')], ['4. Address for future correspondence', esc((r.cancel.data || {}).mail || '-')], ['5. Effective Date of Cancellation', esc(r.cancel.date)], ['6. Reference No. of the Cancellation Order', esc(r.cancel.arn) + ' (Form GST ' + esc(r.cancel.form) + ')'], ['7. Date of the Cancellation Order', esc(fmtD(new Date(r.cancel.okAt)))], ['Due Date', esc(finalBy(r))], ['Status', filed ? '<span class="pill ok">Filed</span> ARN ' + esc(filed.arn) + ' on ' + esc(fmtD(new Date(filed.at))) : '<span class="pill warn">Not Filed</span>']])) +
        card('8. Details of inputs, semi-finished goods, finished goods and capital goods held in stock', UI.check('fr_nil', 'NIL: no goods were held in stock on the day before the cancellation', !!f.nil) +
          (filed ? '' : '<div class="btnrow"><button class="btn sm green" id="frAdd">Add Goods</button></div>') +
          T8.map(t => '<div class="trn-sub" style="margin:10px 0 6px">' + t[0] + '. ' + esc(t[1]) + '</div>' + table(['GSTIN of Supplier', 'Invoice', 'Description', 'Quantity', '#Value (₹)'].concat(TAX4.map(x => '#' + x[1] + ' (₹)'), filed ? [] : ['']), (f.items || []).filter(i => i.tb === t[0]).map(row), 'fr' + t[0], 'No goods in this table.')).join('') +
          '<div class="grid2" style="margin-top:10px">' + UI.field('Table 8D: name of the chartered or cost accountant', UI.input('fr_caName', (f.ca || {}).name || '', { disabled: !!filed })) + UI.field('Membership No.', UI.input('fr_caNo', (f.ca || {}).no || '', { disabled: !!filed })) + '</div>') +
        card('9. Amount of tax payable and paid', table(TAX4.map(t => '#' + t[1] + ' (₹)').concat(['#Total payable (₹)', '#Paid with Form GST REG-16 (₹)', '#Balance payable (₹)']), ['<tr>' + TAX4.map(t => '<td class="num">' + money(S.by[t[0]]) + '</td>').join('') + '<td class="num">' + money(S.due) + '</td><td class="num">' + money(S.before) + '</td><td class="num" id="frBal"><b>' + money(S.bal) + '</b></td></tr>'], 'frTax') +
          '<div class="trn-h" style="margin:14px 0 6px">10. Interest and late fee</div><div class="grid2">' + num2('intr', 'Interest', pay.intr) + UI.field('Late fee', UI.input('fr_fee', S.fee, { disabled: true }), { hint: '₹200 a day after the due date (Central and State tax together), not above ₹10,000' }) + num2('credit', 'Paid from the Electronic Credit Ledger (tax alone)', pay.credit) + num2('cash', 'Paid from the Electronic Cash Ledger', pay.cash) + '</div><div class="hint">In the practice the payment is noted here and not drawn from the ledgers of the returns.</div>') +
        card('11. Verification', (filed ? '' : UI.check('fr_ok', 'I hereby solemnly affirm and declare that the information given herein above is true and correct to the best of my knowledge and belief and nothing has been concealed therefrom.', false)) +
          '<div class="btnrow"><button class="btn outline" id="frBack">Back</button><span style="margin-left:auto"></span>' + (filed ? '<button class="btn" id="frPrint">Print</button>' : '<button class="btn green" id="frGo">File GSTR-10 with EVC</button>') + '</div>'), ['Home', 'Services', 'Returns', 'Final Return']);
      $('#frBack').onclick = () => go({ tab: 'gstreg' });
      if (filed) { $('#fr_nil').disabled = true; $('#frPrint').onclick = () => Print.show(Reg.finalHtml(r)); return; }
      // (what is typed below table 8 is kept when a line is added)
      const keep = () => put(x => { x.nil = !!UI.val('fr_nil', root); x.ca = { name: String(UI.val('fr_caName', root)).trim(), no: String(UI.val('fr_caNo', root)).trim() }; }), again = () => go({ tab: 'gstreg', id, step: 'final' });
      const specs = itemF(), item = (old) => UI.modal({ title: old ? 'Edit goods' : 'Add goods', wide: true, body: fieldsHtml(specs, old || {}, 'fi_'), buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Save', cls: 'green', onClick: (bg) => {
        const o = fieldsRead(specs, bg, 'fi_', old || {}); if (fieldsBad(specs, o, bg, 'fi_')) return false;
        const bad = itemError(o, r); if (bad) { UI.mark('fi_' + bad[0], true, bg); UI.toast(bad[1], 7000); return false; }
        o.id = o.id || uid(); keep(); put(x => { const k = x.items.findIndex(i => i.id === o.id); if (k < 0) x.items.push(o); else x.items[k] = o; x.nil = false; }); again();
      } }] });
      $('#frAdd').onclick = () => item(null);
      $$('[data-fe]', root).forEach(b => b.onclick = () => item(f.items.find(i => i.id === b.dataset.fe)));
      $$('[data-fd]', root).forEach(b => b.onclick = () => { keep(); put(x => { x.items = x.items.filter(i => i.id !== b.dataset.fd); }); again(); });
      $('#frGo').onclick = () => {
        $$('.err', root).forEach(el => el.classList.remove('err')); keep();
        const x = load(), y = regOf(x, id), p = {}; ['intr', 'credit', 'cash'].forEach(k => { p[k] = num(UI.val('fr_' + k, root)); });
        const bad = finalError(x, y, y.draft10, p, Date.now()); if (bad) { if (!bad[0]) { UI.alert('Final Return', bad[1] + '.'); return; } UI.mark('fr_' + bad[0], true, root); UI.toast(bad[1], 7000); return; }
        if (!UI.val('fr_ok', root)) { UI.toast('Tick the declaration to file the return'); return; }
        otp('File GSTR-10 with EVC', 'Enter the OTP sent to the mobile number and email of the authorized signatory. A filed GSTR-10 cannot be revised.', () => {
          const z = load(), w = regOf(z, id), g = w.draft10; w.final = { nil: !!g.nil, items: g.items, ca: g.ca, pay: p, at: Date.now(), arn: newArn(sc(w.a.state)) }; delete w.draft10; save(z); again();
          UI.modal({ title: 'GSTR-10 is filed', body: '<p>The final return of <b>' + esc(w.gstin) + '</b> is filed. The Application Reference Number is</p><p class="trn-num" id="frArn">' + esc(w.final.arn) + '</p><p>Nothing more is to be filed under this GSTIN.</p>', buttons: [{ label: 'OK', cls: 'green' }] });
        });
      };
    },
    finalHtml(r) {
      const f = r.final, S = finalSum(r, f, f.at), n = (v) => U.indianNumber(num(v)), td = (v, b) => '<td style="border:1px solid #999;padding:4px 6px;font-size:8.5pt' + (b ? ';font-weight:bold;background:#f0f0f0' : '') + '">' + esc(v) + '</td>', tr = (l, b) => '<tr>' + l.map(v => td(v, b)).join('') + '</tr>', tab = (l) => '<table style="width:100%;border-collapse:collapse;margin:4px 0 10px">' + l.join('') + '</table>';
      return Print.page('GSTR-10_' + r.gstin, Print.PAPERS.A4.css, '12mm 10mm', '<div style="font-family:Arial,sans-serif;font-size:10pt;color:#111"><div style="text-align:center;border:2px solid #b00;color:#b00;padding:6px;font-weight:bold;margin-bottom:12px">TRAINING COPY: FOR TRAINING AND EDUCATIONAL PURPOSE ONLY. Made in BlitzBook for classroom practice; not an official document: nothing was filed or paid, and every number on it is a dummy number.</div><div style="text-align:center"><b>Form GSTR-10</b><br>[See rule 81]<br><b>Final Return</b></div><br>' +
        tab([['1. GSTIN', r.gstin], ['2. Legal Name', r.a.legal], ['3. Trade Name', bizOf(r).trade || '-'], ['4. Address for future correspondence', (r.cancel.data || {}).mail || '-'], ['5. Effective Date of Cancellation', r.cancel.date], ['6. Reference No. of the Cancellation Order', r.cancel.arn], ['7. Date of the Cancellation Order', fmtD(new Date(r.cancel.okAt))], ['ARN and date of filing', f.arn + ', ' + fmtD(new Date(f.at))]].map(x => tr(x))) +
        '<b>8. Goods held in stock</b>' + (f.items.length ? tab([tr(['Table', 'GSTIN', 'Invoice', 'Description', 'Quantity', 'Value'].concat(TAX4.map(t => t[1])), true)].concat(f.items.slice().sort((a, b) => a.tb < b.tb ? -1 : 1).map(i => tr([i.tb, i.gstin || '-', i.inv ? i.inv + ', ' + i.date : '-', i.desc, i.qty + ' ' + String(i.uqc).split('-')[0], n(i.val)].concat(TAX4.map(t => n(i[t[0]]))))))) : '<p>NIL</p>') +
        '<b>9. Tax payable and paid</b>' + tab([tr(['Total payable', 'Paid with Form GST REG-16', 'Balance payable'], true), tr([n(S.due), n(S.before), n(S.bal)])]) + '<b>10. Interest and late fee</b>' + tab([tr(['Interest', 'Late fee', 'Paid from the credit ledger', 'Paid from the cash ledger'], true), tr([n(f.pay.intr), n(S.fee), n(f.pay.credit), n(f.pay.cash)])]) + '</div>');
    },
    // The application, on one page
    cancelForm(id) {
      const d = load(), r = regOf(d, id); if (!r || r.status !== 'approved' || r.cancel) return Reg.list();
      if (pendingAmend(r)) { Reg.list(); UI.alert('Cancellation of Registration', 'The amendment ' + pendingAmend(r).arn + ' is with the officer. It is decided before the registration is cancelled.'); return; }
      const head = [{ ty: 'head', t: 'Basic Details' }, { k: 'mail', t: 'Address for future correspondence', ty: 'area', req: true, span: true, def: '' }, { k: 'email', t: 'Email Address', req: true, pat: 'email' }, { k: 'mobile', t: 'Mobile Number', req: true, pat: 'mobile' },
        { ty: 'head', t: 'Cancellation Details' }, { k: 'reason', t: 'Reason for Cancellation', ty: 'sel', o: CAN_WHY, req: true, span: true }, { k: 'event', t: 'Date of the event', ty: 'date', req: true, hint: 'The application is made within 30 days of it, except on the death of a proprietor' }, { k: 'date', t: 'Date from which registration is to be cancelled', ty: 'date', req: true },
        { k: 'toGstin', t: 'Transfer of business: GSTIN of the transferee', pat: 'gstin', up: true }, { k: 'heir', t: 'Death of the proprietor: name of the legal heir' }];
      const foot = [{ k: 'payCredit', t: 'Paid from the Electronic Credit Ledger', ty: 'num' }, { k: 'payCash', t: 'Paid from the Electronic Cash Ledger', ty: 'num' }, { ty: 'head', t: 'Verification' }, { k: 'ok', t: 'I hereby solemnly affirm and declare that the information given herein above is true and correct to the best of my knowledge and belief and nothing has been concealed therefrom.', ty: 'chk', span: true }, { k: 'place', t: 'Place', req: true }];
      const nilF = [{ k: 'nil', t: 'NIL: nothing is held in stock and nothing is payable', ty: 'chk', span: true }], specs = head.concat(nilF, foot), cell = (k) => '<td class="num"><input type="number" min="0" step="any" id="cn_' + k + '" style="width:130px;text-align:right"></td>';
      const root = frame('Training: Cancellation of Registration', 'gstreg',
        card('Application for Cancellation of Registration (Form GST REG-16)', kvs([['GSTIN', '<b>' + esc(r.gstin) + '</b>'], ['Legal Name', esc(r.a.legal)], ['Trade Name', esc(bizOf(r).trade || '-')], ['Principal Place of Business', esc(addrOf(r.b.ppb || {}) || '-')]]) +
          '<p class="hint" style="margin-top:8px">The returns of every period up to the day of cancellation are filed first. The system then cancels the registration by itself (Form GST REG-38); where a return or a payment is wanting, the application goes to the proper officer, and the registration is suspended meanwhile.</p>' +
          fieldsHtml(head, { mail: addrOf(r.b.ppb || {}), email: r.a.email, mobile: r.a.mobile }, 'cn_') +
          '<div class="trn-sub" style="margin:12px 0 6px">Stock held on the day before cancellation, and the tax payable on it</div>' + fieldsHtml(nilF, {}, 'cn_') +
          table(['Description', '#Value of Stock (₹)', '#Input Tax Credit on it (₹)', '#Output Tax payable on it (₹)', '#Payable: the higher (₹)'], STOCK.map(x => '<tr><td class="left">' + esc(x[1]) + '</td>' + ['val', 'itc', 'out'].map(k => cell(x[0] + '_' + k)).join('') + '<td class="num" data-due="' + x[0] + '">' + money(0) + '</td></tr>').concat(['<tr class="total"><td colspan="4" class="left">Total payable</td><td class="num" id="cnDue">' + money(0) + '</td></tr>']), 'cnStock') +
          '<div class="hint">Section 29(5): the credit taken on the stock, or the output tax on it, whichever is higher. For capital goods the credit is taken after the reduction for the time they were used. Where an invoice is not there, the market price of such goods is taken. In the practice the payment is noted here and not drawn from the ledgers of the returns.</div>' +
          fieldsHtml(foot, {}, 'cn_') + '<div class="btnrow"><button class="btn outline" id="cnBack">Back</button><span style="margin-left:auto"></span><button class="btn green" id="cnGo">Submit with EVC</button></div>'), ['Home', 'Services', 'Registration', 'Application for Cancellation of Registration']);
      const stock = () => { const o = {}; STOCK.forEach(x => ['val', 'itc', 'out'].forEach(k => { o[x[0] + '_' + k] = num(UI.val('cn_' + x[0] + '_' + k, root)); })); return o; };
      const sums = () => { const o = stock(); STOCK.forEach(x => { $('[data-due=' + x[0] + ']', root).textContent = money(Math.max(o[x[0] + '_itc'], o[x[0] + '_out'])); }); $('#cnDue').textContent = money(stockDue(o)); };
      $$('#cnStock input', root).forEach(i => { i.oninput = sums; });
      $('#cnBack').onclick = () => go({ tab: 'gstreg' });
      $('#cnGo').onclick = () => {
        const o = Object.assign(fieldsRead(specs, root, 'cn_'), stock()); if (fieldsBad(specs, o, root, 'cn_')) return;
        const bad = cancelError(o, r); if (bad) { UI.mark('cn_' + bad[0], true, root); UI.toast(bad[1], 7000); return; }
        if (!o.ok) { UI.toast('Tick the declaration to submit the application'); return; }
        const want = unfiled(load(), r, o.date), who = o.reason === DEATH ? o.heir + ', the legal heir' : 'the Primary Authorized Signatory';
        const send = () => otp('Submit with EVC', 'Enter the OTP sent to the mobile number and email of ' + who + '.', () => Reg.cancelled(id, o));
        if (!want.length) { send(); return; }
        UI.modal({ title: 'Returns are not filed', body: '<p>These returns, due up to ' + esc(o.date) + ', are not filed: <b>' + esc(someOf(want)) + '</b>.</p><p>With them filed the system cancels the registration at once. Submitted without them, the application goes to the proper officer, who asks for them in Form GST REG-03, and the registration is suspended.</p>',
          buttons: [{ label: 'File Returns', cls: 'green', onClick: () => go({ tab: 'gstret', g: r.gstin }) }, { label: 'Submit to the officer', cls: 'outline', onClick: send }] });
      };
    },
    // Submitted: the system cancels it, or it waits for the officer
    cancelled(id, o) {
      const x = load(), r = regOf(x, id), auto = !unfiled(x, r, o.date).length, late = o.reason !== DEATH && Date.now() - U.dateMs(o.event) > 31 * 86400000;
      r.cancel = { arn: newArn(sc(r.a.state)), at: Date.now(), date: o.date, data: o, state: auto ? 'done' : 'pending' }; if (auto) { r.cancel.okAt = Date.now(); r.cancel.form = 'REG-38'; } save(x);
      UI.modal({ title: auto ? 'Registration cancelled' : 'Application submitted', body: '<p>The Application Reference Number is</p><p class="trn-num" id="cnArn">' + esc(r.cancel.arn) + '</p>' + (auto ? Reg.cancelText(r) : '<p>The registration <b>' + esc(r.gstin) + '</b> is <b>suspended</b>: no tax invoice is issued and no tax is charged under it. The application is with the proper officer, who decides it within 15 days. File the returns that are wanting, then press <b>Decide cancellation</b> to play the officer.</p>') + (late ? '<p class="red">The application was made later than 30 days after the event.</p>' : ''),
        buttons: [{ label: 'OK', cls: 'green', onClick: () => go({ tab: 'gstreg' }) }] });
    },
    cancelText: (r) => '<p>The registration <b>' + esc(r.gstin) + '</b> is cancelled with effect from <b>' + esc(r.cancel.date) + '</b>, in Form GST ' + r.cancel.form + '. The return of the ' + (bizOf(r).composition ? 'quarter' : 'month') + ' of cancellation is still filed by its due date.</p>' + (bizOf(r).composition ? '' : '<p>The <b>final return, GSTR-10</b>, is filed within three months of the cancellation or of its order, whichever is later: by ' + esc(finalBy(r)) + ': press <b>Final Return (GSTR-10)</b> on the registration.</p>'),
    // The officer's step: the order, or a notice for the returns that are wanting
    cancelDecide(id) {
      const d = load(), r = regOf(d, id); if (!r || !r.cancel || isCancelled(r)) return;
      const want = unfiled(d, r, r.cancel.date);
      if (want.length) { UI.modal({ title: 'Notice in Form GST REG-03', body: '<p>The proper officer finds that these returns are not filed: <b>' + esc(someOf(want)) + '</b>.</p><p>The notice is answered in Form GST REG-04 within 15 days, with the returns filed. Without a reply the application is deemed rejected (Form GST REG-05A).</p>', buttons: [{ label: 'Close', cls: 'outline' }, { label: 'File Returns', cls: 'green', onClick: () => go({ tab: 'gstret', g: r.gstin }) }] }); return; }
      UI.confirm('Order of cancellation (Form GST REG-19)', 'Play the proper officer and cancel ' + r.gstin + ' with effect from ' + r.cancel.date + '? Every return due is filed.', () => {
        const x = load(), y = regOf(x, id); y.cancel.state = 'done'; y.cancel.okAt = Date.now(); y.cancel.form = 'REG-19'; save(x); go({ tab: 'gstreg' });
        UI.modal({ title: 'Registration cancelled', body: Reg.cancelText(y), buttons: [{ label: 'OK', cls: 'green' }] });
      }, 'Cancel Registration');
    },
    cancelWithdraw(id) { UI.confirm('Withdraw application', 'Withdraw the application for cancellation? The registration is active again.', () => { const x = load(), r = regOf(x, id); if (r.cancel && !isCancelled(r)) { delete r.cancel; save(x); } go({ tab: 'gstreg' }); }, 'Withdraw'); },
    list() {
      const d = load(), regs = d.gst.regs.slice().sort((a, b) => num(b.createdAt) - num(a.createdAt)), stu = isStudent(), by = (App.user && App.user.by) || 'the member who made your login';
      const root = frame('Training: GST Registration', 'gstreg', card('Services &rsaquo; Registration &rsaquo; New Registration',
        '<p>Apply for a GST registration the way it is done on the GST portal: <b>Part A</b> gives a Temporary Reference Number (TRN), <b>Part B</b> is the application itself (Form GST REG-01) and gives an ARN, and when the application is approved a <b>dummy GSTIN</b> is issued with its certificate.' + (stu ? ' An application is approved by <b>' + esc(by) + '</b>, who made your login.' : '') + '</p>' +
        '<p class="hint"><b>The form is the one in force from 1 November 2026</b> (Notification 05/2026-Central Tax, circular 257/03/2026-GST and the GSTN advisory of that day): One Person Company as a constitution, the proof of the constitution, the CIN or LLPIN validated, the SEZ Entity ID, a section for operators under section 9(5), new classes of premises with their papers, more business activities, and the bank account where there is one. An approved registration is amended in Form GST REG-14 and cancelled in Form GST REG-16.</p>' +
        '<p class="hint">A person may hold more than one registration on a PAN: one for each State, and separate ones for places of business within a State (an SEZ unit always has its own). The composition scheme is taken for all of them or for none; rule 14A and rule 14B give one registration each for a PAN in a State. The legal name, and the partners, directors, Karta or trustees, when amended (Form GST REG-14; rule 19 as it stands from 1 November 2026), change for every registration of the PAN.</p>' +
        '<div class="btnrow"><button class="btn green" id="trNew">New Registration</button><button class="btn blue" id="trMsr" title="One application for registrations in several States / UTs on the same PAN: a Master TRN, the common details once, then an application for each State">Multistate Registration</button><button class="btn outline" id="trHsns" title="The cess on the manufacture of pan masala, registered for on the GST portal since February 2026">HSNS Cess registration</button></div>') +
        (stu ? '' : '<div id="trApps"></div>') +
        (d.gst.msr.length ? '<div class="trn-h" style="margin-top:14px">Multistate Registration</div>' + table(['Master TRN', 'Legal Name', 'States / UTs', 'Status', ''], d.gst.msr.slice().sort((a, b) => num(b.createdAt) - num(a.createdAt)).map(m => '<tr><td><b>' + esc(m.mtrn) + '</b></td><td class="left"><b>' + esc(m.a.legal) + '</b><div class="small muted">' + esc(m.a.pan) + '</div></td><td class="left">' + esc(m.states.map(x => U.stateName(x.state)).join(', ')) + '</td><td>' +
          (m.status === 'draft' ? '<span class="pill warn">Common Registration Information pending</span><div class="small muted">to be submitted by ' + esc(fmtD(new Date(num(m.createdAt) + 15 * 86400000))) + '</div>' : '<span class="pill ok">TRNs generated</span><div class="small muted">' + m.states.length + ' application' + (m.states.length === 1 ? '' : 's') + ' under My Saved Applications</div>') + '</td>' +
          '<td class="actions"><button class="btn sm' + (m.status === 'draft' ? '' : ' outline') + '" data-msr="' + m.id + '">' + (m.status === 'draft' ? 'Continue' : 'View') + '</button><button class="btn sm red" data-msrdel="' + m.id + '">Delete</button></td></tr>'), 'trMsrs') : '') +
        '<div class="trn-h" style="margin-top:14px">My Saved Applications</div>' +
        table(['Legal Name', 'State', 'TRN', 'ARN', 'Status', 'GSTIN', ''], regs.map(r => '<tr><td class="left"><b>' + esc(r.a.legal) + '</b><div class="small muted">' + esc(r.a.pan) + '</div></td><td>' + esc(U.stateName(r.a.state)) + '</td><td>' + esc(r.trn) + (r.mtrn ? '<div class="small muted">Master TRN ' + esc(r.mtrn) + '</div>' : '') + '</td><td>' + esc(r.arn || '-') + '</td><td><span class="pill ' + (r.cancel ? (isCancelled(r) ? 'bad">Cancelled' : 'warn">Suspended') : r.scn && r.status === 'approved' ? 'warn">Suspended' : STATUS[r.status][1] + '">' + STATUS[r.status][0]) + '</span>' +
          // (a show cause notice for cancellation suspends the registration from its date: traingstf.js)
          (r.scn && !r.cancel ? '<div class="small red">Show cause notice ' + esc(r.scn.ref) + ' (Form GST REG-17) of ' + esc(r.scn.date) + (r.scn.reply ? ': replied, with the proper officer' : ': reply in Form GST REG-18') + '</div>' : '') +
          (r.cancel ? '<div class="small ' + (isCancelled(r) ? 'muted">With effect from ' + esc(r.cancel.date) + ' (Form GST ' + r.cancel.form + ')' + (bizOf(r).composition ? '' : (r.final ? '; GSTR-10 filed on ' + esc(fmtD(new Date(r.final.at))) : '; final return GSTR-10 due by ' + esc(finalBy(r)))) : 'red">Cancellation applied for, ARN ' + esc(r.cancel.arn)) + '</div>' : '') +
          (r.status === 'submitted' && stu ? '<div class="small muted">' + (r.sent ? 'with ' + esc(by) + ' for approval' : 'not sent yet') + '</div>' : '') + (r.status === 'draft' && r.remark ? '<div class="small red">Rejected: ' + esc(r.remark) + '</div>' : '') + (r.editedAt && stu ? '<div class="small muted">Corrected by ' + esc(by) + '</div>' : '') +
          (bizOf(r).composition ? '<div class="small muted">Composition' + (r.cmp02 ? ' from ' + esc(r.cmp02.date) + ' (CMP-02)' : '') + '</div>' + (r.cmp02 && !r.itc03 ? '<div class="small red">ITC-03 due by ' + esc(Training.Itc03.dueOf(r)) + '</div>' : '') : r.cmp04 ? '<div class="small muted">Left the composition scheme from ' + esc(r.cmp04.date) + ' (CMP-04)</div>' : '') +
          (bizOf(r).r14a ? '<div class="small muted">Rule 14A</div>' : bizOf(r).r14b ? '<div class="small muted">Rule 14B</div>' : r.w14 ? '<div class="small muted">Withdrew from rule 14A on ' + esc(fmtD(new Date(r.w14))) + '</div>' : '') +
          (r.status === 'approved' ? (r.bank ? '<div class="small muted">Bank a/c ' + esc(String(r.bank.acno).slice(-4).padStart(String(r.bank.acno).length, 'X')) + '</div>' : r.cancel ? '' : '<div class="small red">Bank account to be furnished by ' + esc(bankDue(r)) + '</div>') : '') + (pendingAmend(r) ? '<div class="small red">Amendment ' + esc(pendingAmend(r).arn) + ' with the officer</div>' : (r.amends || []).length ? '<div class="small muted">Amended on ' + esc(fmtD(new Date(r.amends[r.amends.length - 1].okAt))) + '</div>' : '') + '</td><td><b>' + esc(r.gstin || '-') + '</b>' + (stu && r.gstin && r.gstin === String(Store.company().gstin || '') ? '<div class="small muted">Your company</div>' : '') + '</td>' +
          '<td class="actions">' + (stu && r.status === 'approved' && !isCancelled(r) && r.gstin !== String(Store.company().gstin || '') ? '<button class="btn sm green" data-mine="' + r.id + '" title="Keep your practice books under this registration">Use as my company</button>' : '') + (r.status === 'draft' ? '<button class="btn sm" data-edit="' + r.id + '">' + (r.remark ? 'Correct and submit again' : 'Continue') + '</button>' : '') +
          (r.status === 'submitted' && !stu ? '<button class="btn sm green" data-approve="' + r.id + '" title="The proper officer\'s step (the system\'s under rules 9A and 14A): on the real portal ' + esc(grantText(r)) + '">Approve</button>' : '') +
          (r.status === 'submitted' && stu && !r.sent ? '<button class="btn sm green" data-send="' + r.id + '" title="Send the application to the member who approves it">Send for approval</button>' : '') +
          (r.status === 'approved' && r.cancel ? (isCancelled(r) ? (bizOf(r).composition ? '' : '<button class="btn sm ' + (r.final ? 'outline' : 'green') + '" data-final="' + r.id + '" title="Section 45: within three months of the cancellation or of its order, whichever is later">' + (r.final ? 'View GSTR-10' : 'Final Return (GSTR-10)') + '</button>') : '<button class="btn sm green" data-canok="' + r.id + '" title="The proper officer\'s step: the order in Form GST REG-19, or a notice in Form GST REG-03">Decide cancellation</button><button class="btn sm outline" data-canno="' + r.id + '">Withdraw application</button>') + '<button class="btn sm" data-cert="' + r.id + '">Certificate</button><button class="btn sm outline" data-ret="' + r.id + '">File Returns</button>' : '') +
          (r.status === 'approved' && !r.cancel ? '<button class="btn sm' + (r.bank ? ' outline' : ' blue') + '" data-bank="' + r.id + '" title="Rule 10A: the bank account is furnished within 30 days of the grant of registration or before the first GSTR-1, whichever is earlier">' + (r.bank ? 'Bank Account' : 'Add Bank Account') + '</button>' + (bizOf(r).r14a ? '<button class="btn sm outline" data-w14="' + r.id + '" title="Form GST REG-32: leave rule 14A to supply more to registered persons">Withdraw Rule 14A</button>' : '') + '<button class="btn sm outline" data-amend="' + r.id + '" title="Form GST REG-14: a change is applied for within 15 days of it">Amend</button>' + (pendingAmend(r) ? '<button class="btn sm green" data-amok="' + r.id + '" title="The proper officer\'s step, Form GST REG-15; deemed approved if nothing is done in 15 days">Approve amendment</button>' : '') + (bizOf(r).composition ? '<button class="btn sm outline" data-cmp04="' + r.id + '" title="Form GST CMP-04: withdrawal from the composition levy">Leave Composition</button>' + (r.cmp02 ? '<button class="btn sm ' + (r.itc03 ? 'outline' : 'blue') + '" data-itc03="' + r.id + '" title="Form GST ITC-03: the credit on stock paid back on joining the composition scheme">' + (r.itc03 ? 'View ITC-03' : 'Pay Back Credit (ITC-03)') + '</button>' : '') : (r.cmp04 || r.cmp02 ? '' : '<button class="btn sm outline" data-cmp02="' + r.id + '" title="Form GST CMP-02: option to pay tax under the composition levy">Join Composition</button>') + '<button class="btn sm ' + (r.cmp04 && !r.itc01 ? 'blue' : 'outline') + '" data-itc01="' + r.id + '" title="Form GST ITC-01: the input tax credit on goods held in stock">' + (r.itc01 ? 'View ITC-01' : 'Credit on Stock (ITC-01)') + '</button>') + '<button class="btn sm outline" data-cancel="' + r.id + '" title="Form GST REG-16: application for cancellation of the registration">Cancel Registration</button><button class="btn sm" data-cert="' + r.id + '">Certificate</button><button class="btn sm outline" data-ret="' + r.id + '">File Returns</button>' : '') +
          (r.status !== 'draft' ? '<button class="btn sm outline" data-view="' + r.id + '">View</button>' : '') + '<button class="btn sm red" data-del="' + r.id + '">Delete</button></td></tr>'), 'trRegs', 'No application yet. Press New Registration.'));
      $('#trNew').onclick = () => go({ tab: 'gstreg', step: 'a' });
      $('#trMsr').onclick = () => go({ tab: 'gstreg', step: 'msr' });
      $$('[data-msr]', root).forEach(b => b.onclick = () => go({ tab: 'gstreg', m: b.dataset.msr }));
      $$('[data-msrdel]', root).forEach(b => b.onclick = () => UI.confirm('Delete Multistate Registration', 'Delete this Master TRN and its Common Registration Information? The applications of the States already generated stay under My Saved Applications.', () => { const x = load(); x.gst.msr = x.gst.msr.filter(y => y.id !== b.dataset.msrdel); save(x); go({ tab: 'gstreg' }); }, 'Delete'));
      const on = (attr, fn) => $$('[data-' + attr + ']', root).forEach(b => b.onclick = () => fn(b.dataset[attr]));
      const here = () => root.isConnected && App.current && App.current.route === 'training' && App.current.params.tab === 'gstreg' && !App.current.params.id && !App.current.params.step;
      on('edit', id => go({ tab: 'gstreg', id })); on('view', id => go({ tab: 'gstreg', id })); on('cert', id => Reg.certificate(id)); on('ret', id => go({ tab: 'gstret', g: regOf(load(), id).gstin }));
      on('approve', id => Reg.approve(id)); on('mine', id => { setMine(regOf(load(), id)); go({ tab: 'gstreg' }); }); on('bank', id => Reg.bank(id)); on('w14', id => Reg.withdraw14(id)); on('amend', id => Reg.amend(id)); on('amok', id => Reg.amendOk(id)); on('cancel', id => go({ tab: 'gstreg', id, step: 'cancel' })); on('canok', id => Reg.cancelDecide(id)); on('canno', id => Reg.cancelWithdraw(id)); on('cmp02', id => go({ tab: 'gstreg', id, step: 'cmp02' })); on('itc03', id => go({ tab: 'gstreg', id, step: 'itc03' })); on('itc01', id => go({ tab: 'gstreg', id, step: 'itc01' })); on('cmp04', id => go({ tab: 'gstreg', id, step: 'cmp04' })); on('final', id => go({ tab: 'gstreg', id, step: 'final' }));
      $('#trHsns').onclick = () => UI.modal({ title: 'HSNS Cess registration (pan masala manufacturers)', wide: true, body: HSNS_INFO, buttons: [{ label: 'Close', cls: 'outline' }] });
      on('send', id => Reg.send(id).then(() => { if (here()) go({ tab: 'gstreg' }); }));
      on('del', id => UI.confirm('Delete application', 'Delete this practice application' + (regOf(d, id).gstin ? ' and the returns practised under its GSTIN' : '') + '?', () => { const x = load(), r = regOf(x, id); x.gst.regs = x.gst.regs.filter(y => y.id !== id); if (r && r.gstin) Object.keys(x.gst.rets).forEach(k => { if (k.indexOf(r.gstin + '.') === 0) delete x.gst.rets[k]; }); save(x); go({ tab: 'gstreg' }); }, 'Delete'));
      if (!Apps.on()) { if (stu && regs.some(r => r.status === 'submitted')) UI.toast(U.withHelp('This browser is not signed in to the server: the applications cannot be sent for approval, nor their outcome read.'), 6000); return; }
      // A student: what the member decided comes back into the applications here. A member: the applications of their students.
      Apps.mine().then(rows => {
        if (!here()) return;
        rows = Array.isArray(rows) ? rows : [];
        if (stu) {
          if (merge(rows)) go({ tab: 'gstreg' });
          return;
        }
        const open = rows.filter(r => r.status === 'submitted');
        $('#trApps').innerHTML = '<div class="trn-h" style="margin-top:14px">Applications of my students' + (open.length ? ' <span class="pill warn">' + open.length + ' waiting</span>' : '') + '</div>' +
          table(['Student', 'Legal Name', 'State', 'PAN', 'ARN', 'Status', 'GSTIN', ''], rows.map((row, i) => { const a = (row.data && row.data.a) || {}, st = row.status === 'approved' ? ['Approved', 'ok'] : row.status === 'rejected' ? ['Rejected', 'bad'] : ['Pending for Processing', 'warn'];
            return '<tr><td class="left"><b>' + esc(row.student) + '</b></td><td class="left">' + esc(a.legal || '') + '</td><td>' + esc(U.stateName(a.state || '')) + '</td><td>' + esc(a.pan || '') + '</td><td>' + esc((row.data && row.data.arn) || '-') + '</td><td><span class="pill ' + st[1] + '">' + st[0] + '</span>' + (row.status === 'rejected' && row.remark ? '<div class="small muted">' + esc(row.remark) + '</div>' : '') + '</td><td><b>' + esc(row.gstin || '-') + '</b></td>' +
              '<td class="actions"><button class="btn sm outline" data-av="' + i + '">View</button>' + (row.status === 'submitted' ? '<button class="btn sm" data-ae="' + i + '" title="Correct what the student entered wrongly">Edit</button><button class="btn sm green" data-ay="' + i + '">Approve</button><button class="btn sm red" data-an="' + i + '">Reject</button>' : '') + '</td></tr>'; }), 'trAppList', 'No application from a student yet. A student\'s application appears here when it is submitted.');
        const again = () => { if (here()) go({ tab: 'gstreg' }); };
        $$('[data-av]', root).forEach(b => b.onclick = () => Reg.viewApp(rows[+b.dataset.av]));
        $$('[data-ae]', root).forEach(b => b.onclick = () => Reg.editApp(rows[+b.dataset.ae], again));
        $$('[data-ay]', root).forEach(b => b.onclick = () => Reg.decide(rows[+b.dataset.ay], true, rows, again));
        $$('[data-an]', root).forEach(b => b.onclick = () => Reg.decide(rows[+b.dataset.an], false, rows, again));
      }, e => { if (here() && !stu) $('#trApps').innerHTML = '<div class="trn-h" style="margin-top:14px">Applications of my students</div><div class="empty">' + esc(U.withHelp(/404|not find|does not exist/i.test(e.message || '') || e.status === 404 ? 'Approval by the member is not set up on the server yet (run server/supabase/students.sql).' : 'The applications could not be loaded: ' + (e.message || 'no connection') + '.')) + '</div>'; });
    },
    // A student's submitted application goes to the member who made the login, who alone approves it
    send(id) {
      const r = regOf(load(), id); if (!r || r.status !== 'submitted') return Promise.resolve(false);
      return Apps.submit(r).then((res) => { const x = load(), y = regOf(x, id); if (y) { y.sent = true; save(x); } UI.toast('Sent to ' + ((App.user && App.user.by) || 'the member') + ' for approval' + (res && res.mailed === true ? ', who is told by email' : ''), 4000, 'ok'); return true; },
        e => { UI.toast(U.withHelp('The application could not be sent for approval: ' + (e.message || 'no connection') + '. Press Send for approval on it later.'), 8000); return false; });
    },
    // The application of a student, as the member reads it before deciding
    viewApp(row) {
      const reg = Object.assign({ a: {}, b: {}, done: {} }, row.data), val = (f, v) => f.ty === 'chk' ? (v ? 'Yes' : 'No') : String(v == null ? '' : v);
      const part = (title, specs, o) => { const rows = specs.filter(f => f.ty !== 'head' && (f.ty === 'chk' ? o[f.k] : String(o[f.k] == null ? (f.ty === 'ro' ? f.def || '' : '') : o[f.k]).trim() !== '')).map(f => [f.t, esc(val(f, o[f.k] == null ? f.def : o[f.k]))]); return rows.length ? '<div class="trn-sub" style="margin:10px 0 6px">' + esc(title) + '</div>' + kvs(rows) : ''; };
      UI.modal({ title: 'Application of ' + row.student, wide: true, body: kvs([['ARN', esc(reg.arn || '-')], ['TRN', esc(reg.trn || '-')], ['Status', esc(row.status)]].concat(row.gstin ? [['GSTIN', '<b>' + esc(row.gstin) + '</b>']] : [])) +
        part('Part A', withStates(PART_A), reg.a) + PARTS.map(p => part(p[1], partSpecs(p[0], reg), reg.b[p[0]] || {})).join(''), buttons: [{ label: 'Close', cls: 'outline' }] });
    },
    // The member corrects what a student entered wrongly, tab by tab, while the application waits
    editApp(row, done) {
      const work = JSON.parse(JSON.stringify(Object.assign({ a: {}, b: {} }, row.data))), parts = [['a', 'Part A']].concat(PARTS.map(p => [p[0], p[1]]));
      let cur = 'a';
      const reg = () => ({ a: work.a, b: work.b, done: {} }), specsOf = (k) => k === 'a' ? withStates(PART_A) : partSpecs(k, reg());
      const bg = UI.modal({ title: 'Edit the application of ' + row.student, wide: true,
        body: '<div class="hint" style="margin-bottom:8px">Correct what the student entered wrongly, tab by tab; each tab passes its checks. The student sees the corrected application, marked as corrected.</div>' + UI.field('Tab', UI.select('eaPart', parts, cur)) + '<div id="eaBody"></div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Save changes', cls: 'green', onClick: (bg) => {
          if (!keep()) return false;
          const btn = $('.mf .btn.green', bg); btn.disabled = true;
          Apps.edit(row, work).then(() => { bg.remove(); UI.toast('The application of ' + row.student + ' is corrected', 4000, 'ok'); done(); }, e => { btn.disabled = false; UI.toast(U.withHelp(/404|not find|does not exist/i.test(e.message || '') || e.status === 404 ? 'Editing by the member is not set up on the server yet (run server/supabase/students.sql).' : (e.message || 'no connection')), 8000); });
          return false;
        } }] });
      const shown = () => { const o = Object.assign({}, cur === 'a' ? work.a : work.b[cur]); if (cur === 'verify') { delete o.signName; delete o.desig; } return o; };
      const draw = () => { $('#eaBody', bg).innerHTML = fieldsHtml(specsOf(cur), shown(), 'ea_'); };
      // What is on the screen goes into the working copy when it passes the checks of its tab
      const keep = () => {
        const specs = specsOf(cur), o = fieldsRead(specs, bg, 'ea_', shown());
        if (fieldsBad(specs, o, bg, 'ea_')) return false;
        if (cur === 'a') {
          if (!PAN_HOLDERS.some(h => h[0] === o.pan[3])) { UI.mark('ea_pan', true, bg); UI.toast('The fourth letter of a PAN says who holds it: P, C, F, H, T, A or G'); return false; }
          work.a = o;
          // (the tabs that show the legal name, the PAN and the State of Part A take them afresh)
          if (work.b.biz) { delete work.b.biz.legal; delete work.b.biz.pan; delete work.b.biz.state; } if (work.b.ppb) delete work.b.ppb.state;
        } else { const bad = regError(cur, o, reg()); if (bad) { UI.mark('ea_' + bad[0], true, bg); UI.toast(bad[1], 7000); return false; } work.b[cur] = o; }
        return true;
      };
      $('#eaPart', bg).onchange = () => { const to = UI.val('eaPart', bg); if (!keep()) { $('#eaPart', bg).value = cur; return; } cur = to; draw(); };
      draw();
    },
    // The member approves (the GSTIN is issued) or rejects (with the reason the student is shown)
    decide(row, approve, rows, done) {
      const a = (row.data && row.data.a) || {}, code = sc(a.state || ''), fail = (e) => UI.toast(U.withHelp(e.message || 'no connection'), 7000);
      if (approve) {
        if (!code || !PAT.pan[0].test(a.pan || '')) { UI.toast('This application has no state or PAN: reject it'); return; }
        const n = rows.filter(x => x.gstin && x.gstin.slice(0, 12) === code + a.pan).length + 1, gstin = gstinFor(code, a.pan, Math.min(9, n));
        UI.confirm('Approve application', 'Approve the application of ' + row.student + ' (' + (a.legal || '') + ')? The dummy GSTIN ' + gstin + ' is issued to it.', () => Apps.decide(row, true, gstin, '').then((res) => { UI.toast('Approved: ' + gstin + (res && res.mailed === true ? '. The student is told by email' : ''), 4000, 'ok'); done(); }, fail), 'Approve');
      } else UI.prompt('Reject application', 'Reason (the student sees it and can correct the application and submit it again)', '', (v) => { const t = String(v || '').trim(); if (!t) { UI.toast('Give the reason'); return false; } Apps.decide(row, false, '', t).then((res) => { UI.toast('Rejected' + (res && res.mailed === true ? '. The student is told by email' : '')); done(); }, fail); }, { okLabel: 'Reject' });
    },
    // Part A: who applies; then the two OTPs; then the TRN
    partA() {
      const specs = withStates(PART_A), co = Store.company();
      const root = frame('Training: GST Registration', 'gstreg', card('New Registration',
        '<div class="trn-steps"><span class="on">1 User Credentials</span><span>2 OTP Verification</span></div><div class="hint" style="margin-bottom:10px"><b>*</b> indicates mandatory fields</div>' +
        fieldsHtml(specs, { state: sc(co.state || '') ? co.state : '' }, 'ra_') +
        '<div class="btnrow"><select id="raPanKind" title="Whose PAN: the fourth letter of a PAN says who holds it" style="width:auto;min-height:36px">' + PAN_HOLDERS.map(h => '<option value="' + h[0] + '">' + h[1] + '</option>').join('') + '</select><button class="btn outline sm" id="raPan" title="A dummy PAN in a series (AAAPA1234A, AAAPA1235A ... for a person, AAACA1234A ... for a company), for a business that has none to practise with">Generate a dummy PAN</button><span class="small muted">or type the original PAN of the business</span><span style="margin-left:auto"></span><button class="btn outline" id="raBack">Back</button><button class="btn green" id="raGo">Proceed</button></div>'), ['Home', 'Services', 'Registration', 'New Registration']);
      $('#raBack').onclick = () => go({ tab: 'gstreg' });
      $('#raPan').onclick = () => { $('#ra_pan').value = dummyPan(UI.val('raPanKind')); };
      $('#raGo').onclick = () => {
        const a = fieldsRead(specs, root, 'ra_'); if (fieldsBad(specs, a, root, 'ra_')) return;
        if (a.legal.replace(/[^A-Z0-9]/g, '').length < 3) { UI.mark('ra_legal', true, root); UI.toast('Give the legal name of the business as on the PAN'); return; }
        if (!PAN_HOLDERS.some(h => h[0] === a.pan[3])) { UI.mark('ra_pan', true, root); UI.toast('The fourth letter of a PAN says who holds it: P, C, F, H, T, A or G'); return; }
        if (a.iam !== 'Taxpayer') { UI.mark('ra_iam', true, root); UI.toast('The practice covers a Taxpayer: choose it under I am a'); return; }
        otp('OTP Verification', 'Mobile OTP and Email OTP: enter the OTP sent to ' + a.mobile + ' and ' + a.email + '. In the practice one OTP stands for both.', () => {
          const d = load(), r = { id: uid(), createdAt: Date.now(), a, trn: newTrn(sc(a.state)), status: 'draft', b: {}, done: {} };
          // (a company made for composition billing, traincos.js: Business Details opens with Option For Composition ticked)
          if (d.gst.wantComp) { r.b.biz = { composition: true }; delete d.gst.wantComp; }
          d.gst.regs.push(r); save(d);
          UI.modal({ title: 'Part A is submitted', body: '<p>You have successfully submitted Part A of the registration process. Your <b>Temporary Reference Number (TRN)</b> is</p><p class="trn-num" id="trTrn">' + esc(r.trn) + '</p><p>Using this TRN the application is opened from <b>My Saved Applications</b>. Part B of the application form needs to be completed within 15 days, i.e. by ' + esc(fmtD(new Date(Date.now() + 15 * 86400000))) + '.</p>',
            buttons: [{ label: 'Proceed', cls: 'green', onClick: () => go({ tab: 'gstreg', id: r.id }) }] });
        });
      };
    },
    // Part B: one tab at a time, each saved by itself
    partB(id, key) {
      const d = load(), reg = regOf(d, id); if (!reg) return Reg.list();
      const ro = reg.status !== 'draft';
      key = PARTS.some(p => p[0] === key) ? key : (PARTS.find(p => p[2] && !reg.done[p[0]]) || PARTS[0])[0];
      const at = PARTS.findIndex(p => p[0] === key), specs = partSpecs(key, reg);
      let cur = Object.assign({}, reg.b[key]);
      // The promoter who is also the authorized signatory is carried over the first time
      if (key === 'signatory' && !reg.b.signatory && reg.b.promoter && reg.b.promoter.alsoSig) cur = Object.assign({}, reg.b.promoter, { primary: true });
      if (key === 'verify') { delete cur.signName; delete cur.desig; }
      // The PAN given in Part A comes with the application: a person's PAN (a proprietor's) is the promoter's own
      if (key === 'promoter' && !reg.b.promoter && String(reg.a.pan || '')[3] === 'P') cur.ppan = reg.a.pan;
      // An applicant who holds an active GSTIN on the same PAN may have its details filled in (asked once, before any tab is saved)
      const autoSrc = !ro && !reg.mtrn && !reg.autoAsked && !Object.keys(reg.done).some(k => reg.done[k]) ? d.gst.regs.find(x => x.id !== id && x.status === 'approved' && !isCancelled(x) && x.gstin && x.a.pan === reg.a.pan) : null;
      const need = PARTS.filter(p => p[2]), pct = Math.round(need.filter(p => reg.done[p[0]]).length * 100 / need.length);
      const root = frame('Training: GST Registration', 'gstreg',
        card('', kvs([['Application Type', 'New Registration'], ['Temporary Reference Number', '<b>' + esc(reg.trn) + '</b>']].concat(reg.mtrn ? [['Master TRN', esc(reg.mtrn) + ' <span class="small muted">(Multistate Registration: the first tabs come from the Common Registration Information and can be edited for this State)</span>']] : []).concat([['State / UT', esc(U.stateName(reg.a.state))], ['Legal Name', esc(reg.a.legal)], ['Status', '<span class="pill ' + STATUS[reg.status][1] + '">' + STATUS[reg.status][0] + '</span>' + (reg.arn ? '   ARN ' + esc(reg.arn) : '')], ['Profile', pct + '% of the mandatory tabs']]).concat(reg.remark ? [['Rejected', '<span class="red">' + esc(reg.remark) + '</span>']] : []))) +
        (autoSrc ? '<div class="card white" id="rbAutoCard"><div class="bd"><b>Do you want to auto-populate the details from your existing registration ' + esc(autoSrc.gstin) + ' (' + esc(U.stateName(autoSrc.a.state)) + ') under the same PAN?</b><div class="hint" style="margin:6px 0">The Primary Authorized Signatory of that GSTIN consents with an OTP. Business Details, Promoter / Partners, Authorized Signatory, Authorized Representative and Goods and Services are then filled from it; nothing is locked, so check each tab for this registration and Save &amp; Continue.</div><div class="btnrow"><button class="btn blue" id="rbAuto">Yes – Auto-Populate Details</button><button class="btn outline" id="rbAutoNo">No</button></div></div></div>' : '') +
        '<div class="trn-tabs" id="rbTabs">' + PARTS.map(p => '<button class="' + (p[0] === key ? 'on ' : '') + (reg.done[p[0]] ? 'done' : '') + '" data-part="' + p[0] + '">' + esc(p[1]) + (p[2] ? '' : '<i> (optional)</i>') + '</button>').join('') + '</div>' +
        card(esc(PARTS[at][1]), '<div class="hint" style="margin-bottom:10px"><b>*</b> indicates mandatory fields</div>' + fieldsHtml(specs, cur, 'rb_') +
          '<div class="btnrow"><button class="btn outline" id="rbBack">Back</button><span style="margin-left:auto"></span>' + (ro ? '' : key === 'verify'
            ? '<button class="btn outline" data-sub="DSC">Submit with DSC</button><button class="btn outline" data-sub="E-Signature">Submit with E-Signature</button><button class="btn green" data-sub="EVC">Submit with EVC</button>'
            : '<button class="btn green" id="rbSave">Save &amp; Continue</button>') + '</div>'), ['Home', 'Services', 'Registration', 'Application for New Registration']);
      if (ro) $$('.card input, .card select, .card textarea', root).forEach(el => { el.disabled = true; });
      if (autoSrc) {
        const asked = (fn) => { const x = load(), y = regOf(x, id); y.autoAsked = true; if (fn) fn(y); save(x); go({ tab: 'gstreg', id }); };
        $('#rbAutoNo').onclick = () => asked();
        $('#rbAuto').onclick = () => otp('Consent of the Primary Authorized Signatory', 'Enter the OTP sent to the mobile number and email of the Primary Authorized Signatory of ' + autoSrc.gstin + '.', () => { asked(y => copyCommon(autoSrc.b, y, y.a.state, y.a.district)); UI.toast('The details of ' + autoSrc.gstin + ' are filled in: check each tab', 5000, 'ok'); });
      }
      $$('[data-part]', root).forEach(b => b.onclick = () => go({ tab: 'gstreg', id, part: b.dataset.part }));
      $('#rbBack').onclick = () => at > 0 ? go({ tab: 'gstreg', id, part: PARTS[at - 1][0] }) : go({ tab: 'gstreg' });
      const keep = () => {
        const o = fieldsRead(specs, root, 'rb_', cur); if (fieldsBad(specs, o, root, 'rb_')) return null;
        const bad = regError(key, o, reg); if (bad) { UI.mark('rb_' + bad[0], true, root); UI.toast(bad[1], 7000); return null; }
        const x = load(), r = regOf(x, id); r.b[key] = o; r.done[key] = true; save(x); return r;
      };
      if ($('#rbSave')) $('#rbSave').onclick = () => { if (keep()) go({ tab: 'gstreg', id, part: PARTS[Math.min(PARTS.length - 1, at + 1)][0] }); };
      $$('[data-sub]', root).forEach(b => b.onclick = () => {
        if (!UI.val('rb_declare')) { UI.toast('Tick the declaration to submit the application'); return; }
        const r = keep(); if (!r) return;
        const miss = PARTS.filter(p => p[2] && !r.done[p[0]]); if (miss.length) { UI.alert('Application is not complete', 'Fill in and save these tabs first: ' + miss.map(p => p[1]).join(', ') + '.'); return; }
        if ((bizOf(r).r14a || bizOf(r).r14b) && !((r.b.aadhaar || {}).opt)) { UI.alert('Aadhaar authentication', 'A registration under rule ' + (bizOf(r).r14a ? '14A' : '14B') + ' needs Aadhaar authentication of the promoter and the primary authorized signatory. Open the Aadhaar Authentication tab, opt for it and press Save & Continue.'); return; }
        // (every tab again: one saved on the form before November 2026 may lack what the form now asks)
        for (const p of PARTS) { if (p[0] === 'verify' || !(r.b[p[0]] || p[2])) continue; const bad = regError(p[0], r.b[p[0]] || {}, r); if (bad) { UI.alert(p[1], bad[1] + '. Open the tab ' + p[1] + ', correct it and press Save & Continue.'); return; } }
        const how = b.dataset.sub;
        if (how === 'DSC') { UI.alert('Submit with DSC', 'A Digital Signature Certificate is a token plugged into the computer; companies and LLPs must sign with it on the real portal. The practice has none: submit with EVC, which asks for an OTP.'); return; }
        otp('Submit with ' + how, 'Enter the OTP sent to the mobile number and email of the authorized signatory.', () => {
          const x = load(), y = regOf(x, id); y.status = 'submitted'; y.arn = newArn(sc(y.a.state)); y.submittedAt = Date.now(); y.signedWith = how; y.sent = false; delete y.remark; save(x);
          const stu = isStudent(), by = (App.user && App.user.by) || 'the member who made your login';
          if (stu && Apps.on()) Reg.send(id);
          UI.modal({ title: 'Application submitted', body: '<p>Thank you for submission. Your application is submitted and its <b>Acknowledgement Reference Number (ARN)</b> is</p><p class="trn-num" id="trArn">' + esc(y.arn) + '</p><p>On the real portal the ARN reaches the registered email and mobile within 15 minutes; ' + esc(grantText(y)) + '. ' + ((y.b.bank || {}).acno ? '' : 'No bank account is given in the application: it is furnished within 30 days of the registration certificate (rule 10A). ') + (stu ? 'In the practice it is approved by <b>' + esc(by) + '</b>: the GSTIN shows under My Saved Applications once they have approved it.' : 'In the practice, press <b>Approve</b> on the application to play the officer; the applications of your students wait for you above your own.') + '</p>',
            buttons: [{ label: 'OK', cls: 'green', onClick: () => go({ tab: 'gstreg' }) }] });
        });
      });
    },
    // A member's own application: the member is the one who approves
    approve(id) {
      if (isStudent()) { UI.toast('An application is approved by the member who made your login'); return; }
      const d = load(), r = regOf(d, id); if (!r || r.status !== 'submitted') return;
      const code = sc(r.a.state), n = d.gst.regs.filter(x => x.gstin && x.gstin.slice(0, 12) === code + r.a.pan).length + 1;
      r.gstin = gstinFor(code, r.a.pan, Math.min(9, n)); r.status = 'approved'; r.approvedAt = Date.now(); takeBank(r); save(d);
      UI.modal({ title: 'Registration approved', body: '<p>The application ' + esc(r.arn) + ' is approved. The <b>GSTIN</b> of ' + esc(r.a.legal) + ' is</p><p class="trn-num" id="trGstin">' + esc(r.gstin) + '</p><p>It is a dummy number for the classroom, made the way a real one is: the state code (' + esc(code) + '), the PAN, the entity number, Z and a check character. The returns of this GSTIN can now be practised.</p>' + (r.bank ? '<p>The bank account given in the application is on the registration.</p>' : '<p><b>Next: the bank account.</b> Rule 10A: it is furnished within 30 days of the grant (by ' + esc(bankDue(r)) + ') or before the first GSTR-1 / IFF, whichever is earlier; GSTR-1 cannot be filed without it. Press <b>Add Bank Account</b> on the application.</p>') + (bizOf(r).r14a ? '<p>This registration is under <b>rule 14A</b>: the output tax on supplies to registered persons stays within ' + money(R14_LIMIT) + ' a month. To supply more, withdraw from the rule first (Form GST REG-32).</p>' : ''),
        buttons: [{ label: 'Close', cls: 'outline', onClick: () => go({ tab: 'gstreg' }) }, { label: 'Registration Certificate', cls: 'green', onClick: () => { go({ tab: 'gstreg' }); Reg.certificate(id); } }] });
    },
    /* Rule 10A: the bank account of the registration, furnished after the grant (a non-core amendment on the portal:
       Services > Registration > Amendment of Registration Non-Core Fields > Bank Accounts). */
    bank(id) {
      const r0 = regOf(load(), id); if (!r0 || r0.status !== 'approved') return;
      UI.modal({ title: (r0.bank ? 'Bank Account of ' : 'Add Bank Account: ') + r0.gstin, wide: true, body: '<div class="hint" style="margin-bottom:8px">Rule 10A: an account in the name of the business (or of the proprietor), on its PAN, furnished within 30 days of the grant of registration (by ' + esc(bankDue(r0)) + ') or before the first GSTR-1 / IFF, whichever is earlier. A registration without it cannot file GSTR-1 and is liable to be suspended and cancelled. Up to ten accounts can be given on the portal; the practice keeps one.</div>' + fieldsHtml(BANK, r0.bank || {}, 'bk_'),
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Save', cls: 'green', onClick: (bg) => {
          const o = fieldsRead(BANK, bg, 'bk_', r0.bank || {}); if (fieldsBad(BANK, o, bg, 'bk_')) return false;
          if (!/^[0-9]{9,18}$/.test(o.acno)) { UI.mark('bk_acno', true, bg); UI.toast('A bank account number is 9 to 18 digits'); return false; }
          const x = load(), y = regOf(x, id); o.at = Date.now(); y.bank = o; save(x); UI.toast('The bank account is furnished', 3500, 'ok'); go({ tab: 'gstreg' });
        } }] });
    },
    /* Form GST REG-14 (rule 19 as substituted from 1 November 2026): a change is applied for within 15 days of it. The
       Primary Authorized Signatory and one promoter verify it with an OTP within 3 days, or no ARN is given. Every
       change then stands at once; that of the principal place of business goes to the proper officer (Form GST REG-15),
       except for a registration under rule 14A, whose own stands at once too since 1 December 2026. */
    amend(id) {
      const r0 = regOf(load(), id); if (!r0 || r0.status !== 'approved' || r0.cancel) return;
      if (pendingAmend(r0)) { UI.alert('Amendment of Registration', 'The amendment ' + pendingAmend(r0).arn + ' of the principal place of business is with the officer. It is decided before another one is filed.'); return; }
      let cur = 'names';
      const work = () => ({ id: r0.id, status: 'draft', a: r0.a, b: Object.assign({}, r0.b, cur === 'apb' ? { ppb: Object.assign({}, r0.b.ppb, { hasApb: true }) } : {}), done: {} });
      const specsOf = () => cur === 'names' ? [{ k: 'legal', t: 'Legal Name of the Business', req: true, up: true }, { k: 'trade', t: 'Trade Name', up: true }] : partSpecs(cur, work());
      const was = () => cur === 'names' ? { legal: r0.a.legal, trade: bizOf(r0).trade } : Object.assign({}, r0.b[cur]);
      const bg = UI.modal({ title: 'Amendment of Registration (Form GST REG-14): ' + r0.gstin, wide: true,
        body: '<div class="hint" style="margin-bottom:8px">A change is applied for within <b>15 days</b> of it, with its papers. Every change but that of the principal place of business stands once it is submitted and verified. The PAN cannot be amended: a change of constitution that changes the PAN needs a new registration. The bank account has its own button.</div>' +
          '<div class="grid2">' + UI.field('What is amended', UI.select('amPart', AMEND, cur), { req: true }) + UI.field('Date of the change', UI.dateInput('amDate', U.today()), { req: true }) + UI.field('Reason', UI.input('amWhy', ''), { req: true, span: true }) + '</div><div id="amBody"></div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Submit', cls: 'green', onClick: (bg) => {
          const specs = specsOf(), old = was(), o = fieldsRead(specs, bg, 'am_', old), date = UI.dateVal('amDate', bg), why = String(UI.val('amWhy', bg)).trim(), ms = U.dateMs(date);
          if (!ms || ms > Date.now()) { UI.mark('amDate', true, bg); UI.toast('Give the date of the change, not one in the future'); return false; }
          if (ms < num(r0.approvedAt) - 86400000) { UI.mark('amDate', true, bg); UI.toast('The change cannot be before the registration was granted (' + fmtD(new Date(r0.approvedAt)) + ')'); return false; }
          if (!why) { UI.mark('amWhy', true, bg); UI.toast('Give the reason of the amendment'); return false; }
          if (fieldsBad(specs, o, bg, 'am_')) return false;
          const bad = cur === 'names' ? null : regError(cur, o, work()); if (bad) { UI.mark('am_' + bad[0], true, bg); UI.toast(bad[1], 7000); return false; }
          if (specs.every(f => f.ty === 'head' || f.ty === 'ro' || String(old[f.k] || '') === String(o[f.k] || ''))) { UI.toast('Nothing is changed'); return false; }
          const part = cur, nm = (x) => [(x || {}).fname, (x || {}).lname].filter(Boolean).join(' ');
          otp('Primary Authorized Signatory', 'Enter the OTP sent to the mobile number and email of ' + nm(r0.b.signatory) + '. On the real portal both persons verify within 3 days of the filing: after that no ARN is given and the form is filed again.', () =>
            otp('Promoter / Partner / Director', 'Enter the OTP sent to the mobile number and email of ' + nm(r0.b.promoter) + '.', () => Reg.amended(id, part, o, date, why)));
        } }] });
      const draw = () => { $('#amBody', bg).innerHTML = fieldsHtml(specsOf(), was(), 'am_'); };
      $('#amPart', bg).onchange = () => { cur = UI.val('amPart', bg); draw(); }; draw();
    },
    // Both have verified it: the ARN; and the change stands, or waits for the officer
    amended(id, part, o, date, why) {
      const x = load(), r = regOf(x, id), wait = part === 'ppb' && !bizOf(r).r14a, a = { arn: newArn(sc(r.a.state)), part, date, why, at: Date.now(), data: o };
      r.amends = (r.amends || []).concat([a]); const n = wait ? 1 : applyAmend(x, r, a); save(x); if (!wait) follow(r);
      const late = Date.now() - U.dateMs(date) > 16 * 86400000;
      UI.modal({ title: wait ? 'Amendment submitted' : 'Registration amended', body: '<p>The Application Reference Number is</p><p class="trn-num" id="amArn">' + esc(a.arn) + '</p>' +
        (wait ? '<p>A change of the <b>principal place of business</b> is examined by the proper officer within 15 days: approved in Form GST REG-15, or queried in Form GST REG-03 and answered in Form GST REG-04 within 7 working days. It is deemed approved if the officer does nothing in that time. In the practice press <b>Approve amendment</b> to play the officer.</p>'
          : '<p>The change stands from now, without an officer, and the registration certificate carries it.' + (n > 1 ? ' It is made in all the <b>' + n + '</b> registrations of the PAN ' + esc(r.a.pan) + ' (rule 19).' : '') + '</p>') + (late ? '<p class="red">The change was applied for later than 15 days after it.</p>' : ''),
        buttons: [{ label: 'OK', cls: 'green', onClick: () => go({ tab: 'gstreg' }) }] });
    },
    amendOk(id) {
      const a0 = pendingAmend(regOf(load(), id) || {}); if (!a0) return;
      UI.confirm('Approve amendment (Form GST REG-15)', 'Play the proper officer and approve the new principal place of business: ' + addrOf(a0.data) + '?', () => { const x = load(), r = regOf(x, id); applyAmend(x, r, pendingAmend(r)); save(x); follow(r); UI.toast('The amendment is approved', 3500, 'ok'); go({ tab: 'gstreg' }); }, 'Approve');
    },
    /* Rule 14A: leaving it (Form GST REG-32, the order in Form GST REG-33). The returns due are filed, at least one
       since the registration; then the supplier is a regular one with no limit on the tax of supplies to registered persons. */
    withdraw14(id) {
      const d = load(), r = regOf(d, id); if (!r || r.status !== 'approved' || !bizOf(r).r14a) return;
      const now = new Date(), last = fpOf(new Date(now.getFullYear(), now.getMonth() - 1, 1).getMonth(), new Date(now.getFullYear(), now.getMonth() - 1, 1).getFullYear());
      const filed = (f, w) => (d.gst.rets[retKey(r.gstin, f, w)] || {}).status === 'Filed', any = Object.keys(d.gst.rets).some(k => k.indexOf(r.gstin + '.') === 0 && /\.3B$/.test(k) && d.gst.rets[k].status === 'Filed');
      const due = periodsBefore(r, last).find(f => !filed(f, '1') || !filed(f, '3B'));
      if (!any) { UI.alert('Withdraw from rule 14A', 'An application to withdraw (Form GST REG-32) is taken after the returns of at least one tax period since the registration are filed. File GSTR-1 and GSTR-3B of a month first.'); return; }
      if (due) { UI.alert('Withdraw from rule 14A', 'The returns of ' + fpLabel(due) + ' are not filed. Every return due up to the day of the application is filed before Form GST REG-32 is taken.'); return; }
      UI.confirm('Withdraw from rule 14A (Form GST REG-32)', 'Apply to withdraw ' + r.gstin + ' from rule 14A? On the real portal the application is authenticated with Aadhaar and decided as an application for registration is; the order comes in Form GST REG-33.', () => otp('Aadhaar authentication', 'Enter the OTP sent to the mobile number registered with the Aadhaar of the primary authorized signatory.', () => {
        const x = load(), y = regOf(x, id); y.b.biz.r14a = false; y.w14 = Date.now(); save(x);
        UI.modal({ title: 'Withdrawal allowed', body: '<p>The withdrawal of <b>' + esc(y.gstin) + '</b> from rule 14A is allowed (Form GST REG-33 on the real portal). It is now a regular registration: output tax on supplies to registered persons above ' + money(R14_LIMIT) + ' a month can be reported from the first day of the month that follows the order.</p>', buttons: [{ label: 'OK', cls: 'green', onClick: () => go({ tab: 'gstreg' }) }] });
      }), 'Apply');
    },
    // Form GST REG-06, marked as what it is
    certificateHtml(r) {
      const b = r.b, biz = b.biz || {}, row = (k, v) => '<tr><td style="width:38%;padding:6px 8px;border:1px solid #999"><b>' + esc(k) + '</b></td><td style="padding:6px 8px;border:1px solid #999">' + esc(v || '-') + '</td></tr>';
      const body = '<div style="font-family:Arial,sans-serif;font-size:11pt;color:#111;position:relative"><div style="position:absolute;top:36%;left:0;right:0;text-align:center;font-size:44pt;font-weight:bold;color:rgba(200,0,0,.13);transform:rotate(-28deg)">TRAINING COPY</div>' +
        '<div style="text-align:center;border:2px solid #b00;color:#b00;padding:6px;font-weight:bold;margin-bottom:12px">TRAINING COPY, NOT A VALID REGISTRATION: FOR TRAINING AND EDUCATIONAL PURPOSE ONLY. Made in BlitzBook for classroom practice; the GSTIN below is a dummy number.</div>' +
        '<div style="text-align:center"><b>Form GST REG-06</b><br>[See Rule 10(1)]<br><b style="font-size:13pt">Registration Certificate</b></div>' +
        '<table style="width:100%;border-collapse:collapse;margin-top:12px">' + row('Registration Number (GSTIN)', r.gstin) + row('1. Legal Name', r.a.legal) + row('2. Trade Name, if any', biz.trade) + row('3. Constitution of Business', biz.constitution) + row('4. Address of Principal Place of Business', addrOf(b.ppb || {})) +
        row('5. Date of Liability', biz.liability || biz.commencement) + row('6. Period of Validity', 'From ' + fmtD(new Date(r.approvedAt)) + '   To: Not Applicable') + row('7. Type of Registration', biz.composition ? 'Composition' : biz.casual ? 'Casual Taxable Person' : 'Regular') + row('8. Particulars of Approving Authority', 'Practice officer (classroom)') +
        row('9. Date of issue of Certificate', fmtD(new Date(r.approvedAt))) + row('Application Reference Number (ARN)', r.arn) + (isCancelled(r) ? row('CANCELLED with effect from', r.cancel.date + ' (Form GST ' + r.cancel.form + ')') : '') + ((r.amends || []).some(a => a.okAt) ? row('Amended on', r.amends.filter(a => a.okAt).map(a => fmtD(new Date(a.okAt)) + ' (' + (AMEND.find(p => p[0] === a.part) || [0, a.part])[1] + ')').join(', ')) : '') + '</table>' +
        '<p style="margin-top:14px;font-size:10pt">Note: on a real certificate the registration has been granted under section 25 of the Central Goods and Services Tax Act, 2017 and it is signed digitally by the proper officer.</p></div>';
      return Print.page('GST_REG-06_' + r.gstin, Print.PAPERS.A4.css, '14mm 12mm', body);
    },
    certificate(id) { const r = regOf(load(), id); if (r && r.gstin) Print.show(Reg.certificateHtml(r)); }
  };

  /* Multistate Registration: the facility of the GST portal since 1 October 2026 (its own tab on the home page), for
     a Normal Taxpayer who wants registrations in several States / UTs on one PAN. The States / UTs are ticked in a
     multi-select list; a Master TRN is given; the Common Registration Information (CRI: Business Details, Promoter /
     Partners, Authorized Signatory, Authorized Representative, Goods and Services) is furnished once against it,
     within 15 days; on its submission a TRN is generated for each State / UT with the CRI filled in (and still
     editable); the Principal and Additional Places of Business, the State Specific Information, the Aadhaar
     authentication and the submission are done State by State, each with its own ARN. One registration for a State /
     UT under a Master TRN. Kept under gst.msr: { id, mtrn, a, states: [{ state, district }], b, done, status }. */
  const CRI = [['biz', 'Business Details', true], ['promoter', 'Promoter / Partners', true], ['signatory', 'Authorized Signatory', true], ['rep', 'Authorized Representative', false], ['gs', 'Goods and Services', true]];
  const CRI_NOT = ['state', 'district', 'casual', 'composition', 'compCat', 'r14a', 'r14b', 'homeGstin', 'ecoGstin', 'sezId', 'eco95', 'eco95Here', 'eco95Rep', 'eco95Pan'];
  const newMtrn = () => 'M' + String(new Date().getFullYear()).slice(2) + digits(9) + 'TRN';
  const msrOf = (d, id) => d.gst.msr.find(m => m.id === id);
  const criReg = (m) => ({ id: m.id, a: Object.assign({}, m.a, { state: '', district: '' }), b: m.b, done: m.done, status: m.status });
  const criSpecs = (key, m) => key === 'biz' ? partSpecs(key, criReg(m)).filter(f => !CRI_NOT.includes(f.k) && !/section 9\(5\)/.test(f.t)) : partSpecs(key, criReg(m));
  // The common tabs of one application (or of the CRI) into the application of a State: its own State and district, none of the options of another
  function copyCommon(from, reg, state, district) {
    CRI.forEach(p => { if (!from[p[0]]) return; const o = JSON.parse(JSON.stringify(from[p[0]])); if (p[0] === 'biz') { ['r14a', 'r14b', 'homeGstin', 'ecoGstin', 'casual', 'exType', 'exNo', 'exDate', 'sezId', 'eco95', 'eco95Here', 'eco95Rep', 'eco95Pan'].forEach(k => delete o[k]); o.state = state; o.district = district; o.legal = reg.a.legal; o.pan = reg.a.pan; } reg.b[p[0]] = o; reg.done[p[0]] = true; });
  }
  const Msr = {
    // The States / UTs in a multi-select list, the applicant, the OTP, the Master TRN
    start() {
      const specs = [{ k: 'iam', t: 'I am a', ty: 'ro', def: 'Taxpayer (Normal Taxpayer)' }].concat(PART_A.filter(f => ['legal', 'pan', 'email', 'mobile'].includes(f.k)));
      const root = frame('Training: Multistate Registration', 'gstreg', card('Multistate Registration',
        '<div class="trn-steps"><span class="on">1 States / UTs</span><span>2 OTP Verification</span><span>3 Master TRN</span><span>4 Common Registration Information</span><span>5 Application of each State / UT</span></div>' +
        '<p>Apply for registration in more than one State / UT on the same PAN in one go. The common details are given once against a <b>Master TRN</b>; a TRN is then generated for each State / UT selected, where its places of business, its State specific information and the Aadhaar authentication are completed and it is submitted for its own ARN. The facility is for a Normal Taxpayer; one registration for a State / UT under a Master TRN.</p>' +
        '<div class="hint" style="margin-bottom:10px"><b>*</b> indicates mandatory fields</div>' + fieldsHtml(specs, {}, 'ms_') +
        '<div class="grid2" style="margin-top:12px"><div class="field span"><label>Select States / UTs <b>*</b></label><div class="trn-ms" id="msBox"><button type="button" class="trn-ms-btn" id="msBtn" aria-haspopup="listbox" aria-expanded="false">Select</button><div class="trn-ms-list" id="msList" role="listbox" aria-multiselectable="true" hidden><label class="check trn-ms-all"><input type="checkbox" id="msAll"> <strong>Select All</strong></label>' +
          U.STATES.map(s => '<label class="check"><input type="checkbox" data-ms="' + esc(s) + '"> ' + esc(U.stateName(s)) + '</label>').join('') + '<div class="trn-ms-done"><button type="button" class="btn sm green" id="msDone">Done</button></div></div></div><div class="hint">Tick every State / UT in which a registration is sought. A second registration in a State where the PAN already has one is applied for under New Registration.</div></div></div>' +
        '<div id="msDist"></div>' +
        '<div class="btnrow"><select id="msPanKind" title="Whose PAN: the fourth letter of a PAN says who holds it" style="width:auto;min-height:36px">' + PAN_HOLDERS.map(h => '<option value="' + h[0] + '">' + h[1] + '</option>').join('') + '</select><button class="btn outline sm" id="msPan">Generate a dummy PAN</button><span style="margin-left:auto"></span><button class="btn outline" id="msBack">Back</button><button class="btn green" id="msGo">Proceed</button></div>'), ['Home', 'Services', 'Registration', 'Multistate Registration']);
      const boxes = () => $$('[data-ms]', root), picked = () => boxes().filter(b => b.checked).map(b => b.dataset.ms), dist = {};
      const draw = () => {
        $$('[data-dist]', root).forEach(i => { dist[i.dataset.dist] = i.value; });
        const p = picked(); $('#msBtn').textContent = p.length ? p.length + ' selected: ' + p.map(s => U.stateName(s)).join(', ') : 'Select'; $('#msAll').checked = p.length === boxes().length;
        $('#msDist').innerHTML = p.length ? '<div class="trn-sub" style="margin:10px 0 6px">States / UTs selected</div>' + table(['State / UT', 'District *'], p.map(s => '<tr><td class="left"><b>' + esc(U.stateName(s)) + '</b> (' + esc(sc(s)) + ')</td><td><select data-dist="' + esc(s) + '" style="width:100%"><option value="">District of the principal place of business</option>' + Districts.options(s, dist[s]).map(x => '<option' + (x === dist[s] ? ' selected' : '') + '>' + esc(x) + '</option>').join('') + '</select></td></tr>'), 'msStates') : '';
      };
      const shut = (open) => { if (!$('#msList')) return; $('#msList').hidden = !open; $('#msBtn').setAttribute('aria-expanded', open ? 'true' : 'false'); };
      $('#msBtn').onclick = () => shut($('#msList').hidden); $('#msDone').onclick = () => { shut(false); $('#msBtn').focus(); };
      $('#msBox').addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#msList').hidden) { e.stopPropagation(); shut(false); $('#msBtn').focus(); } });
      $('#msBox').closest('.card').addEventListener('click', (e) => { if (!e.target.closest('#msBox')) shut(false); });
      boxes().forEach(b => b.onchange = draw); $('#msAll').onchange = () => { boxes().forEach(b => { b.checked = $('#msAll').checked; }); draw(); };
      $('#msBack').onclick = () => go({ tab: 'gstreg' });
      $('#msPan').onclick = () => { $('#ms_pan').value = dummyPan(UI.val('msPanKind')); };
      $('#msGo').onclick = () => {
        const a = fieldsRead(specs, root, 'ms_'); if (fieldsBad(specs, a, root, 'ms_')) return;
        if (a.legal.replace(/[^A-Z0-9]/g, '').length < 3) { UI.mark('ms_legal', true, root); UI.toast('Give the legal name of the business as on the PAN'); return; }
        if (!PAN_HOLDERS.some(h => h[0] === a.pan[3])) { UI.mark('ms_pan', true, root); UI.toast('The fourth letter of a PAN says who holds it: P, C, F, H, T, A or G'); return; }
        draw(); const states = picked().map(s => ({ state: s, district: String(dist[s] || '').trim() }));
        if (!states.length) { setTimeout(() => shut(true), 0); UI.toast('Select the States / UTs: tick each one in the list'); return; }
        const no = states.find(x => !x.district); if (no) { const i = $$('[data-dist]', root).find(x => x.dataset.dist === no.state); if (i) { i.classList.add('err'); i.focus(); } UI.toast('Give the district for ' + U.stateName(no.state)); return; }
        a.iam = 'Taxpayer';
        otp('OTP Verification', 'Mobile OTP and Email OTP: enter the OTP sent to ' + a.mobile + ' and ' + a.email + '. In the practice one OTP stands for both.', () => {
          const d = load(), m = { id: uid(), createdAt: Date.now(), mtrn: newMtrn(), a, states, b: {}, done: {}, status: 'draft' };
          d.gst.msr.push(m); save(d);
          UI.modal({ title: 'Master TRN generated', body: '<p>Your <b>Master Temporary Reference Number (Master TRN)</b> for ' + states.length + ' State' + (states.length === 1 ? ' / UT' : 's / UTs') + ' (' + esc(states.map(x => U.stateName(x.state)).join(', ')) + ') is</p><p class="trn-num" id="trMtrn">' + esc(m.mtrn) + '</p><p>Furnish the <b>Common Registration Information</b> against it and submit it within 15 days, i.e. by ' + esc(fmtD(new Date(Date.now() + 15 * 86400000))) + '. A TRN is then generated for each State / UT. A Master TRN is not a registration.</p>',
            buttons: [{ label: 'Proceed', cls: 'green', onClick: () => go({ tab: 'gstreg', m: m.id }) }] });
        });
      };
    },
    // The Common Registration Information, tab by tab; its submission generates the TRN of each State / UT
    cri(id, key) {
      const d = load(), m = msrOf(d, id); if (!m) return Reg.list();
      const ro = m.status !== 'draft';
      key = CRI.some(p => p[0] === key) ? key : (CRI.find(p => p[2] && !m.done[p[0]]) || CRI[0])[0];
      const at = CRI.findIndex(p => p[0] === key), specs = criSpecs(key, m), names = m.states.map(x => U.stateName(x.state)).join(', ');
      let cur = Object.assign({}, m.b[key]);
      if (key === 'signatory' && !m.b.signatory && m.b.promoter && m.b.promoter.alsoSig) cur = Object.assign({}, m.b.promoter, { primary: true });
      if (key === 'promoter' && !m.b.promoter && String(m.a.pan || '')[3] === 'P') cur.ppan = m.a.pan;
      const made = ro ? d.gst.regs.filter(r => r.mtrn === m.mtrn) : [];
      const root = frame('Training: Multistate Registration', 'gstreg',
        card('', kvs([['Application Type', 'Multistate Registration'], ['Master TRN', '<b>' + esc(m.mtrn) + '</b>'], ['Legal Name', esc(m.a.legal)], ['States / UTs selected', esc(names)], ['Status', ro ? '<span class="pill ok">Common Registration Information submitted</span>' : '<span class="pill warn">Draft</span>   to be submitted by ' + esc(fmtD(new Date(num(m.createdAt) + 15 * 86400000)))]])) +
        (made.length ? card('TRNs generated', table(['State / UT', 'TRN', 'Status', ''], made.map(r => '<tr><td class="left"><b>' + esc(U.stateName(r.a.state)) + '</b></td><td>' + esc(r.trn) + '</td><td><span class="pill ' + STATUS[r.status][1] + '">' + STATUS[r.status][0] + '</span>' + (r.gstin ? ' <b>' + esc(r.gstin) + '</b>' : '') + '</td><td class="actions"><button class="btn sm" data-open="' + r.id + '">' + (r.status === 'draft' ? 'Continue' : 'View') + '</button></td></tr>'), 'msTrns')) : '') +
        '<div class="trn-tabs" id="msTabs">' + CRI.map(p => '<button class="' + (p[0] === key ? 'on ' : '') + (m.done[p[0]] ? 'done' : '') + '" data-part="' + p[0] + '">' + esc(p[1]) + (p[2] ? '' : '<i> (optional)</i>') + '</button>').join('') + '</div>' +
        card('Common Registration Information: ' + esc(CRI[at][1]), '<div class="hint" style="margin-bottom:10px"><b>*</b> indicates mandatory fields. What is entered here is filled into the application of every State / UT selected, where it can still be edited. The places of business, the State specific information and the Aadhaar authentication are given State by State afterwards.</div>' + fieldsHtml(specs, cur, 'mc_') +
          '<div class="btnrow"><button class="btn outline" id="mcBack">Back</button><span style="margin-left:auto"></span>' + (ro ? '' : '<button class="btn outline" id="mcSave">Save &amp; Continue</button><button class="btn green" id="mcSubmit" title="Submit the Common Registration Information: a TRN is generated for each State / UT">Submit</button>') + '</div>'), ['Home', 'Services', 'Registration', 'Multistate Registration']);
      if (ro) $$('.card input, .card select, .card textarea', root).forEach(el => { el.disabled = true; });
      $$('[data-part]', root).forEach(b => b.onclick = () => go({ tab: 'gstreg', m: id, part: b.dataset.part }));
      $$('[data-open]', root).forEach(b => b.onclick = () => go({ tab: 'gstreg', id: b.dataset.open }));
      $('#mcBack').onclick = () => at > 0 ? go({ tab: 'gstreg', m: id, part: CRI[at - 1][0] }) : go({ tab: 'gstreg' });
      if (ro) return;
      const keep = () => {
        const o = fieldsRead(specs, root, 'mc_', cur); if (fieldsBad(specs, o, root, 'mc_')) return null;
        const bad = regError(key, o, criReg(m)); if (bad) { UI.mark('mc_' + bad[0], true, root); UI.toast(bad[1], 7000); return null; }
        const x = load(), y = msrOf(x, id); y.b[key] = o; y.done[key] = true; save(x); return y;
      };
      $('#mcSave').onclick = () => { if (keep()) go({ tab: 'gstreg', m: id, part: CRI[Math.min(CRI.length - 1, at + 1)][0] }); };
      $('#mcSubmit').onclick = () => {
        const y = keep(); if (!y) return;
        const miss = CRI.filter(p => p[2] && !y.done[p[0]]); if (miss.length) { UI.alert('Common Registration Information is not complete', 'Fill in and save these tabs first: ' + miss.map(p => p[1]).join(', ') + '.'); return; }
        UI.modal({ title: 'Submit Common Registration Information', body: '<p>Submit the common details of ' + esc(y.a.legal) + '? A TRN is generated for each of ' + esc(names) + ', with these details filled in.</p>', buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Submit', cls: 'green', onClick: () => {
          const x = load(), z = msrOf(x, id), rows = [];
          z.states.forEach(s => { const r = { id: uid(), createdAt: Date.now(), mtrn: z.mtrn, a: { iam: 'Taxpayer', state: s.state, district: s.district, legal: z.a.legal, pan: z.a.pan, email: z.a.email, mobile: z.a.mobile }, trn: newTrn(sc(s.state)), status: 'draft', b: {}, done: {} }; copyCommon(z.b, r, s.state, s.district); x.gst.regs.push(r); rows.push(r); });
          z.status = 'submitted'; z.submittedAt = Date.now(); save(x);
          UI.modal({ title: 'TRNs generated', wide: true, body: '<p>The Common Registration Information is submitted against the Master TRN <b>' + esc(z.mtrn) + '</b>. A Temporary Reference Number is generated for each State / UT:</p>' + table(['State / UT', 'TRN'], rows.map(r => '<tr><td class="left"><b>' + esc(U.stateName(r.a.state)) + '</b></td><td><b>' + esc(r.trn) + '</b></td></tr>'), 'msNew') +
            '<p>Open each one under <b>My Saved Applications</b>: the common tabs are filled in (and can be edited). Complete its <b>Principal Place of Business</b>, <b>Additional Places of Business</b>, <b>State Specific Information</b> and <b>Aadhaar Authentication</b>, and submit it on <b>Verification</b>. Each State / UT is submitted by itself, gets its own ARN and is decided by its own officer.</p>',
            buttons: [{ label: 'OK', cls: 'green', onClick: () => go({ tab: 'gstreg' }) }] });
        } }] });
      };
    }
  };

  // ============================================================ GST returns
  const fpOf = (m, y) => U.pad(m + 1) + y;                                        // 'MMYYYY'
  const fpLabel = (fp) => MONTHS[+fp.slice(0, 2) - 1] + ' ' + fp.slice(2);
  const fpOrd = (fp) => +fp.slice(2) * 100 + +fp.slice(0, 2);
  const fyOfFp = (fp) => { const m = +fp.slice(0, 2), y = +fp.slice(2), a = m >= 4 ? y : y - 1; return a + '-' + String(a + 1).slice(2); };
  const dueOf = (fp, day) => { const m = +fp.slice(0, 2), y = +fp.slice(2), d = new Date(y, m, day); return fmtD(d); };
  const retKey = (g, fp, which) => g + '.' + fp + '.' + which;
  const approved = (d) => d.gst.regs.filter(r => r.status === 'approved');
  const regByGstin = (d, g) => d.gst.regs.find(r => r.gstin === g);
  // The rates of GST in force: 12% and 28% ended on 22 September 2025, when 5%, 18% and 40% became the rates of most supplies
  const RATES = [0, 0.1, 0.25, 1.5, 3, 5, 18, 40];
  const TAXK = ['iamt', 'camt', 'samt', 'csamt'], TAXL = { iamt: 'Integrated Tax', camt: 'Central Tax', samt: 'State / UT Tax', csamt: 'Cess' };
  const zero4 = () => ({ txval: 0, iamt: 0, camt: 0, samt: 0, csamt: 0 });
  const add4 = (o, x, sign) => { ['txval'].concat(TAXK).forEach(k => { o[k] = r2(o[k] + (sign || 1) * num(x[k])); }); return o; };
  const UQCS = ['NOS-NUMBERS', 'PCS-PIECES', 'KGS-KILOGRAMS', 'LTR-LITRES', 'MTR-METERS', 'BOX-BOX', 'BAG-BAGS', 'DOZ-DOZENS', 'SET-SETS', 'UNT-UNITS', 'OTH-OTHERS', 'NA'];
  const INV_TYP = [['R', 'Regular B2B'], ['SEWP', 'SEZ supplies with payment'], ['SEWOP', 'SEZ supplies without payment'], ['DE', 'Deemed Exp'], ['CBW', 'Intra-State supplies attracting IGST']];
  const DOCS = ['Invoices for outward supply', 'Invoices for inward supply from unregistered person', 'Revised Invoice', 'Debit Note', 'Credit Note', 'Receipt voucher', 'Payment Voucher', 'Refund voucher', 'Delivery Challan for job work', 'Delivery Challan for supply on approval', 'Delivery Challan in case of liquid gas', 'Delivery Challan in cases other than by way of supply (excluding at S no. 9 to 11)'];
  const NIL_ROWS = [['INTRB2B', 'Inter-State supplies to registered persons'], ['INTRAB2B', 'Intra-State supplies to registered persons'], ['INTRB2C', 'Inter-State supplies to unregistered persons'], ['INTRAB2C', 'Intra-State supplies to unregistered persons']];
  const NIL_COLS = [['nil', 'Nil Rated Supplies'], ['expt', 'Exempted (Other than Nil rated / non-GST supply)'], ['ngsup', 'Non-GST Supplies']];
  const fPos = { k: 'pos', t: 'POS (Place of Supply)', ty: 'sel', o: [], req: true }, fVal = (t) => ({ k: 'val', t, ty: 'num', req: true });
  /* The tables of GSTR-1 as the portal names them. items: the rate-wise lines of a document ('igst' = always
     inter-State); flat: the record carries its own taxable value and tax. cols: the list of the table. */
  const G1 = [
    { id: 'b2b', t: '4A, 4B, 6B, 6C - B2B, SEZ, DE Invoices', doc: 'Invoice', items: true, fields: [{ k: 'ctin', t: 'Receiver GSTIN / UIN', req: true, pat: 'gstin', up: true }, { k: 'name', t: 'Receiver Name' }, { k: 'inum', t: 'Invoice No.', req: true }, { k: 'idt', t: 'Invoice Date', ty: 'date', req: true }, fVal('Total Invoice Value'), fPos, { k: 'inv_typ', t: 'Invoice Type', ty: 'sel', o: INV_TYP, def: 'R', req: true }, { k: 'rchrg', t: 'Supply attract Reverse Charge', ty: 'chk' }],
      cols: [['Receiver GSTIN', 'ctin'], ['Receiver Name', 'name'], ['Invoice No.', 'inum'], ['Invoice Date', 'idt'], ['#Invoice Value', 'val']] },
    { id: 'b2cl', t: '5 - B2C (Large) Invoices', doc: 'Invoice', items: 'igst', fields: [fPos, { k: 'inum', t: 'Invoice No.', req: true }, { k: 'idt', t: 'Invoice Date', ty: 'date', req: true }, fVal('Total Invoice Value')], cols: [['POS', 'pos'], ['Invoice No.', 'inum'], ['Invoice Date', 'idt'], ['#Invoice Value', 'val']],
      note: 'Inter-State invoices to unregistered persons where the invoice value is more than ₹1,00,000.' },
    { id: 'exp', t: '6A - Exports Invoices', doc: 'Invoice', items: 'igst', fields: [{ k: 'exp_typ', t: 'GST Payment', ty: 'sel', o: [['WPAY', 'With Payment of Tax'], ['WOPAY', 'Without Payment of Tax']], def: 'WPAY', req: true }, { k: 'inum', t: 'Invoice No.', req: true }, { k: 'idt', t: 'Invoice Date', ty: 'date', req: true }, fVal('Total Invoice Value'), { k: 'sbpcode', t: 'Port Code' }, { k: 'sbnum', t: 'Shipping Bill No. / Bill of Export No.' }, { k: 'sbdt', t: 'Shipping Bill Date / Bill of Export Date', ty: 'date' }],
      cols: [['GST Payment', 'exp_typ'], ['Invoice No.', 'inum'], ['Invoice Date', 'idt'], ['#Invoice Value', 'val'], ['Port Code', 'sbpcode']] },
    { id: 'b2cs', t: '7 - B2C (Others)', doc: 'Net Value', flat: true, fields: [fPos, { k: 'typ', t: 'Type', ty: 'sel', o: [['OE', 'Other than E-commerce'], ['E', 'E-commerce']], def: 'OE' }, { k: 'rt', t: 'Rate (%)', ty: 'sel', o: RATES.map(String), req: true }, { k: 'txval', t: 'Taxable Value', ty: 'num', req: true }], cols: [['POS', 'pos'], ['#Rate (%)', 'rt']],
      note: 'Supplies to unregistered persons other than those in table 5: one line for a place of supply and a rate.' },
    { id: 'nil', t: '8A, 8B, 8C, 8D - Nil Rated Supplies', doc: 'Nil / Exempt / Non-GST', grid: true },
    { id: 'cdnr', t: '9B - Credit / Debit Notes (Registered)', doc: 'Note', items: true, fields: [{ k: 'ctin', t: 'Receiver GSTIN / UIN', req: true, pat: 'gstin', up: true }, { k: 'name', t: 'Receiver Name' }, { k: 'nt_num', t: 'Debit / Credit Note No.', req: true }, { k: 'nt_dt', t: 'Debit / Credit Note Date', ty: 'date', req: true }, { k: 'ntty', t: 'Note Type', ty: 'sel', o: [['C', 'Credit Note'], ['D', 'Debit Note']], def: 'C', req: true }, fVal('Note Value'), fPos, { k: 'inv_typ', t: 'Note Supply Type', ty: 'sel', o: INV_TYP, def: 'R', req: true }, { k: 'rchrg', t: 'Supply attract Reverse Charge', ty: 'chk' }],
      cols: [['Receiver GSTIN', 'ctin'], ['Note Type', 'ntty'], ['Note No.', 'nt_num'], ['Note Date', 'nt_dt'], ['#Note Value', 'val']] },
    { id: 'cdnur', t: '9B - Credit / Debit Notes (Unregistered)', doc: 'Note', items: 'igst', fields: [{ k: 'typ', t: 'Type', ty: 'sel', o: [['B2CL', 'B2CL'], ['EXPWP', 'Exports with payment'], ['EXPWOP', 'Exports without payment']], def: 'B2CL', req: true }, { k: 'nt_num', t: 'Debit / Credit Note No.', req: true }, { k: 'nt_dt', t: 'Debit / Credit Note Date', ty: 'date', req: true }, { k: 'ntty', t: 'Note Type', ty: 'sel', o: [['C', 'Credit Note'], ['D', 'Debit Note']], def: 'C', req: true }, fVal('Note Value'), fPos],
      cols: [['Type', 'typ'], ['Note Type', 'ntty'], ['Note No.', 'nt_num'], ['Note Date', 'nt_dt'], ['#Note Value', 'val']] },
    { id: 'at', t: '11A(1), 11A(2) - Tax Liability (Advances Received)', doc: 'Advance', items: true, adv: 'Gross Advance Received', fields: [fPos], cols: [['POS', 'pos']] },
    { id: 'atadj', t: '11B(1), 11B(2) - Adjustment of Advances', doc: 'Advance adjusted', items: true, adv: 'Gross Advance Adjusted', fields: [fPos], cols: [['POS', 'pos']] },
    { id: 'hsn', t: '12 - HSN-wise summary of outward supplies', doc: 'HSN', flat: true, own: true, fields: [{ k: 'tab', t: 'Table', ty: 'sel', o: [['B2B', 'B2B Supplies'], ['B2C', 'B2C Supplies']], def: 'B2B', req: true }, { k: 'hsn_sc', t: 'HSN', req: true }, { k: 'desc', t: 'Description' }, { k: 'uqc', t: 'UQC', ty: 'sel', o: UQCS, def: 'NOS-NUMBERS', req: true }, { k: 'qty', t: 'Total Quantity', ty: 'num' }, { k: 'rt', t: 'Rate (%)', ty: 'sel', o: RATES.map(String), req: true }, { k: 'txval', t: 'Total Taxable Value', ty: 'num', req: true }, { k: 'iamt', t: 'Integrated Tax', ty: 'num' }, { k: 'camt', t: 'Central Tax', ty: 'num' }, { k: 'samt', t: 'State / UT Tax', ty: 'num' }, { k: 'csamt', t: 'Cess', ty: 'num' }],
      cols: [['Table', 'tab'], ['HSN', 'hsn_sc'], ['Description', 'desc'], ['UQC', 'uqc'], ['#Qty', 'qty'], ['#Rate (%)', 'rt']] },
    { id: 'docs', t: '13 - Documents Issued', doc: 'Documents', plain: true, fields: [{ k: 'nature', t: 'Nature of Document', ty: 'sel', o: DOCS, req: true, span: true }, { k: 'from', t: 'Sr. No. From', req: true }, { k: 'to', t: 'Sr. No. To', req: true }, { k: 'totnum', t: 'Total Number', ty: 'num', req: true }, { k: 'cancel', t: 'Cancelled', ty: 'num' }],
      cols: [['Nature of Document', 'nature'], ['From', 'from'], ['To', 'to'], ['#Total', 'totnum'], ['#Cancelled', 'cancel'], ['#Net Issued', r => num(r.totnum) - num(r.cancel)]] },
    { id: 'eco', t: '14 - Supplies made through ECO', doc: 'ECO', flat: true, own: true, fields: [{ k: 'nat', t: 'Nature of Supply', ty: 'sel', o: [['TCS', 'Liable to collect tax u/s 52 (TCS)'], ['PAY', 'Liable to pay tax u/s 9(5)']], def: 'TCS', req: true }, { k: 'etin', t: 'GSTIN of e-commerce operator', req: true, pat: 'gstin', up: true }, { k: 'name', t: 'Trade / Legal Name' }, { k: 'txval', t: 'Net value of supplies', ty: 'num', req: true }, { k: 'iamt', t: 'Integrated Tax', ty: 'num' }, { k: 'camt', t: 'Central Tax', ty: 'num' }, { k: 'samt', t: 'State / UT Tax', ty: 'num' }, { k: 'csamt', t: 'Cess', ty: 'num' }], cols: [['Nature', 'nat'], ['GSTIN of ECO', 'etin'], ['Name', 'name']], info: true },
    { id: 'ecom', t: '15 - Supplies U/s 9(5)', doc: 'Document', items: true, fields: [{ k: 'typ', t: 'Type', ty: 'sel', o: [['R2R', 'Registered supplier to registered recipient'], ['R2U', 'Registered supplier to unregistered recipient'], ['U2R', 'Unregistered supplier to registered recipient'], ['U2U', 'Unregistered supplier to unregistered recipient']], def: 'R2R', req: true }, { k: 'stin', t: 'Supplier GSTIN', pat: 'gstin', up: true }, { k: 'ctin', t: 'Recipient GSTIN', pat: 'gstin', up: true }, { k: 'inum', t: 'Document No.' }, { k: 'idt', t: 'Document Date', ty: 'date' }, fVal('Document Value'), fPos],
      cols: [['Type', 'typ'], ['Supplier GSTIN', 'stin'], ['Recipient GSTIN', 'ctin'], ['Document No.', 'inum'], ['#Value', 'val']], info: true }];
  const secOf = (id) => G1.find(s => s.id === id);
  // The State of the registration: the first two digits of its GSTIN (the State of Part A while there is none yet)
  const homeOf = (reg) => { const g = String((reg && reg.gstin) || '').slice(0, 2); return /^[0-9]{2}$/.test(g) && stateOf(g) ? g : sc((reg && reg.a && reg.a.state) || ''); };
  const optLabel = (f, v) => { if (!f || f.ty !== 'sel') return v == null ? '' : v; if (f.k === 'pos') return U.stateName(stateOf(String(v))) ? String(v) + '-' + U.stateName(stateOf(String(v))) : v; const o = (f.o || []).find(x => Array.isArray(x) && String(x[0]) === String(v)); return o ? o[1] : v; };
  // Whether a document is taxed as an inter-State supply (IGST) or not (CGST and SGST)
  function isInter(sec, rec, reg) { if (sec.items === 'igst') return true; if (['SEWP', 'SEWOP', 'CBW'].includes(rec.inv_typ)) return true; return !!rec.pos && String(rec.pos) !== homeOf(reg); }
  const noTax = (rec) => rec.inv_typ === 'SEWOP' || rec.exp_typ === 'WOPAY' || rec.typ === 'EXPWOP';
  // What a record adds up to: its taxable value and the tax of each head
  function recTotal(sec, rec) { const t = zero4(); if (sec.plain) return t; if (sec.flat) return add4(t, rec); (rec.itms || []).forEach(i => add4(t, i)); return t; }
  function secTotal(sec, ret) {
    const t = Object.assign(zero4(), { n: 0, val: 0 });
    if (sec.grid) { const g = (ret.secs.nil || {}); NIL_ROWS.forEach(r => NIL_COLS.forEach(c => { t.txval = r2(t.txval + num((g[r[0]] || {})[c[0]])); })); t.n = t.txval ? 1 : 0; return t; }
    (ret.secs[sec.id] || []).forEach(rec => { const sign = rec.ntty === 'C' ? -1 : 1; add4(t, recTotal(sec, rec), sign); t.val = r2(t.val + sign * num(rec.val)); t.n++; });
    return t;
  }
  const blankRet1 = () => ({ secs: {}, status: 'Not Filed' });
  function ret1(d, g, fp) { const r = d.gst.rets[retKey(g, fp, '1')] || blankRet1(); r.secs = r.secs || {}; return r; }

  // ---------------------------------------------------------- what the portal checks
  /* A return is filed for a month that is over, and not for one before the registration took effect (the date of
     liability, else of commencement, of Business Details). '' when the period can be filed. */
  function periodError(reg, fp) {
    const n = new Date(), cur = n.getFullYear() * 100 + n.getMonth() + 1;
    if (fpOrd(fp) >= cur) return 'A return for ' + fpLabel(fp) + ' can be filed only after the month is over.';
    if (reg.scn && !reg.cancel) { const t = new Date(U.dateMs(reg.scn.date)); if (fpOrd(fp) >= t.getFullYear() * 100 + t.getMonth() + 1) return 'The registration ' + reg.gstin + ' is suspended from ' + reg.scn.date + ', the date of the show cause notice ' + reg.scn.ref + ' (Form GST REG-17, rule 21A): no return is furnished for ' + fpLabel(fp) + ' while it is. Reply in Form GST REG-18.'; }
    if (isCancelled(reg) && fpOrd(fp) > cancelOrd(reg)) return 'The registration ' + reg.gstin + ' is cancelled with effect from ' + reg.cancel.date + ': no return is due for ' + fpLabel(fp) + '.';
    const biz = (reg.b && reg.b.biz) || {}, from = biz.liability || biz.commencement, ms = U.dateMs(from);
    if (!inMonth(reg, fp)) return 'In ' + fpLabel(fp) + ' this GSTIN was under the composition scheme' + (reg.cmp02 ? ', from ' + reg.cmp02.date + ' (Form GST CMP-02)' : '') + (reg.cmp04 ? ', until ' + reg.cmp04.date + ' (Form GST CMP-04)' : '') + ': it files CMP-08, under Composition returns.';
    if (ms) { const dt = new Date(ms); if (fpOrd(fp) < dt.getFullYear() * 100 + dt.getMonth() + 1) return 'This GSTIN is registered with effect from ' + from + ' (Business Details of the application): no return is due for ' + fpLabel(fp) + '.'; }
    return '';
  }
  const near = (a, b) => Math.abs(num(a) - num(b)) <= 1;                       // the portal lets a rupee of rounding pass
  /* A return cannot be filed after three years from its due date (sections 37, 39 as amended; held by the portal
     since the July 2025 period). true when the return of fp (GSTR-1 due on the 11th, GSTR-3B on the 20th) is barred. */
  const barred = (fp, which) => { const due = new Date(+fp.slice(2), +fp.slice(0, 2), which === '1' ? 11 : 20); return Date.now() > new Date(due.getFullYear() + 3, due.getMonth(), due.getDate() + 1).getTime(); };
  /* GSTR-1 as it is about to be filed. stop: what the portal does not let pass (table 13 is mandatory since the May
     2025 period; the limit of rule 14A). warn: what it only warns of (table 12 against the tables of supplies, B2B
     and B2C apart). */
  function g1Check(ret, reg) {
    const secs = ret.secs || {}, tot = (id) => secTotal(secOf(id), { secs }), n = (id) => (secs[id] || []).length, warn = [];
    const nilAny = NIL_ROWS.some(r => NIL_COLS.some(c => num(((secs.nil || {})[r[0]] || {})[c[0]]) > 0));
    const supplies = ['b2b', 'b2cl', 'exp', 'b2cs', 'cdnr', 'cdnur', 'at', 'atadj'].some(n) || nilAny;
    let stop = '';
    if (supplies && !n('docs')) stop = 'Table 13 (Documents issued) is empty. Since the May 2025 period it is mandatory: a GSTR-1 with supplies is not filed without the series of documents issued in the period (the first and the last number, the total and those cancelled).';
    const b2bTax = TAXK.reduce((s, k) => s + tot('b2b')[k] + tot('cdnr')[k], 0);
    if (!stop && bizOf(reg).r14a && b2bTax > R14_LIMIT) stop = 'This registration is under rule 14A: the output tax on supplies to registered persons is ' + money(r2(b2bTax)) + ' in this period, above the limit of ' + money(R14_LIMIT) + ' a month. Withdraw from rule 14A first (Form GST REG-32, on the application under GST Registration).';
    const hs = (tab) => r2((secs.hsn || []).filter(h => h.tab === tab).reduce((s, h) => s + num(h.txval), 0));
    const b2b = r2(tot('b2b').txval + tot('cdnr').txval), b2c = r2(tot('b2cl').txval + tot('exp').txval + tot('b2cs').txval + tot('cdnur').txval);
    if (supplies && !n('hsn') && (b2b || b2c)) warn.push('Table 12 (HSN-wise summary) is empty. Since the May 2025 period the HSN code is chosen from a drop-down (4 digits up to ₹5 crore of turnover, 6 above), in a B2B tab and a B2C tab.');
    else { if (!near(hs('B2B'), b2b)) warn.push('Table 12, B2B tab: the taxable value (' + money(hs('B2B')) + ') does not match the B2B supplies of tables 4, 6B, 6C and 9B registered (' + money(b2b) + ').');
      if (!near(hs('B2C'), b2c)) warn.push('Table 12, B2C tab: the taxable value (' + money(hs('B2C')) + ') does not match the B2C supplies of tables 5, 6A, 7 and 9B unregistered (' + money(b2c) + ').'); }
    return { stop, warn };
  }
  const DOC_RE = /^[A-Za-z0-9\/-]{1,16}$/;
  const posName = (c) => String(c) + '-' + U.stateName(stateOf(String(c)));
  const lastDay = (fp) => new Date(+fp.slice(2), +fp.slice(0, 2), 0).getTime();
  // The tax a taxable value carries at a rate: Integrated Tax between States, Central and State / UT Tax in halves within one
  const expect = (txval, rt, inter, none) => { const t = none ? 0 : r2(num(txval) * num(rt) / 100); return { iamt: inter ? t : 0, camt: inter ? 0 : r2(t / 2), samt: inter ? 0 : r2(t / 2) }; };
  // Table 7: the tax follows the place of supply and the rate
  const flatTaxOf = (sec, o, reg) => { const inter = isInter(sec, o, reg), e = expect(o.txval, o.rt, inter, false); return { sply_ty: inter ? 'INTER' : 'INTRA', iamt: e.iamt, camt: e.camt, samt: e.samt, csamt: num(o.csamt) }; };
  // What makes two records of a table the same record: the portal takes each once
  const DOC_GROUP = { b2b: ['b2b', 'b2cl', 'exp'], b2cl: ['b2b', 'b2cl', 'exp'], exp: ['b2b', 'b2cl', 'exp'], cdnr: ['cdnr', 'cdnur'], cdnur: ['cdnr', 'cdnur'] };
  const recKey = (sec, r) => DOC_GROUP[sec.id] ? (sec.doc === 'Note' ? 'nt:' + String(r.nt_num || '').toLowerCase() : 'inv:' + String(r.inum || '').toLowerCase())
    : sec.id === 'b2cs' ? [r.pos, num(r.rt), r.typ || 'OE'].join('|') : sec.id === 'at' || sec.id === 'atadj' ? String(r.pos) : sec.id === 'hsn' ? [r.tab, r.hsn_sc, num(r.rt), r.uqc].join('|')
    : sec.id === 'docs' ? [r.nature, String(r.from || '').toLowerCase()].join('|') : sec.id === 'eco' ? [r.nat, r.etin].join('|') : sec.id === 'ecom' ? 'doc:' + String(r.inum || r.id).toLowerCase() : String(r.id);
  const recName = (sec, r) => r.inum || r.nt_num || (sec.id === 'b2cs' ? posName(r.pos) + ' at ' + r.rt + '%' : sec.id === 'hsn' ? 'HSN ' + r.hsn_sc + ' at ' + r.rt + '%' : sec.id === 'docs' ? r.nature : r.pos ? posName(r.pos) : r.etin || '');
  /* What is wrong with a record of a GSTR-1 table, in words; '' when nothing is. secs = the tables of the return as
     they stand (the record itself, by its id, is left out of the comparison); d = everything practised, for the
     document numbers of the other periods of the year. */
  function recError(sec, o, reg, fp, secs, d) {
    const home = homeOf(reg), has = (k) => sec.fields.some(f => f.k === k), end = lastDay(fp);
    for (const f of sec.fields) {
      const v = o[f.k], empty = v === '' || v == null;
      if (f.req && empty) return f.t + ' is required';
      if (!empty && f.pat && !PAT[f.pat][0].test(String(v))) return f.t + ': ' + PAT[f.pat][1];
      if (!empty && f.ty === 'num' && !(num(v) >= 0)) return f.t + ' cannot be negative';
      if (!empty && f.ty === 'sel' && f.k !== 'pos' && !(f.o || []).some(x => String(Array.isArray(x) ? x[0] : x) === String(v))) return f.t + ': ' + v + ' is not one of the choices';
    }
    if (has('pos') && !stateOf(String(o.pos))) return 'The place of supply ' + o.pos + ' is not the code of a State or Union Territory';
    for (const k of ['ctin', 'etin', 'stin']) if (has(k) && o[k]) {
      // (its form is checked with the field, PAT.gstin: 15 characters as a GSTIN is built. The check character is not tested: a class works with dummy numbers)
      if (o[k] === reg.gstin && k !== 'stin') return 'The GSTIN of the receiver cannot be your own GSTIN';
    }
    for (const k of ['inum', 'nt_num']) if (has(k) && o[k] && !DOC_RE.test(o[k])) return 'A document number is up to 16 characters: letters, digits, / and -';
    for (const k of ['ctin', 'stin', 'etin']) if (o[k] && gstinError(o[k])) return 'The GSTIN ' + o[k] + ' is not a dummy one. ' + gstinError(o[k]);
    for (const k of ['idt', 'nt_dt']) if (has(k) && o[k]) {
      const ms = U.dateMs(o[k]);
      if (!ms) return 'The date ' + o[k] + ' is not a date';
      if (ms > end) return 'The date ' + o[k] + ' is after the tax period ' + fpLabel(fp) + ': a document is reported in the period it is dated in, or a later one';
      if (ms < U.dateMs('01/07/2017')) return 'The date cannot be before 1 July 2017, when GST began';
    }
    if (sec.items) {
      const it = o.itms || [], inter = isInter(sec, o, reg), none = noTax(o), seen = new Set();
      if (!it.length) return 'Enter the ' + (sec.adv ? 'advance' : 'taxable value') + ' against at least one rate';
      for (const i of it) {
        if (!RATES.includes(num(i.rt))) return i.rt + '% is not a rate of GST in force (' + RATES.join(', ') + ')';
        if (seen.has(num(i.rt))) return 'The rate ' + i.rt + '% is entered twice: a document has one line for a rate';
        seen.add(num(i.rt));
        if (!(num(i.txval) > 0)) return 'The taxable value at ' + i.rt + '% must be more than zero';
        const e = expect(i.txval, i.rt, inter, none);
        for (const k of ['iamt', 'camt', 'samt']) if (!near(i[k], e[k])) return TAXL[k] + ' at ' + i.rt + '% on ' + money(i.txval) + ' is ' + money(e[k]) + ', not ' + money(i[k]) + (none ? ': a supply without payment of tax carries none' : inter ? ': an inter-State supply carries Integrated Tax only' : ': a supply within the State carries Central Tax and State / UT Tax in equal halves');
        if (num(i.csamt) < 0) return 'Cess cannot be negative';
      }
      if (has('val')) { const t = recTotal(sec, o), sum = r2(t.txval + t.iamt + t.camt + t.samt + t.csamt); if (!near(o.val, sum)) return (sec.doc === 'Note' ? 'The note value' : 'The invoice value') + ' (' + money(o.val) + ') must be the taxable value and the tax together: ' + money(t.txval) + ' + ' + money(r2(sum - t.txval)) + ' = ' + money(sum); }
    }
    if (sec.id === 'b2cl') {
      if (String(o.pos) === home) return 'Table 5 is for inter-State supplies: the place of supply cannot be your own State (' + posName(home) + '). A sale to a consumer in the State goes in table 7';
      if (!(num(o.val) > 100000)) return 'Table 5 is for invoices above ₹1,00,000. This one (' + money(o.val) + ') goes in table 7 - B2C (Others)';
    }
    if (sec.id === 'cdnur' && o.typ === 'B2CL' && String(o.pos) === home) return 'A note against a B2C (Large) invoice is inter-State: the place of supply cannot be your own State';
    if (sec.id === 'exp') {
      if (o.sbpcode && !/^[A-Za-z0-9]{6}$/.test(o.sbpcode)) return 'A port code is 6 letters and digits';
      if (o.sbnum && !/^[0-9]{3,7}$/.test(o.sbnum)) return 'A shipping bill number is 3 to 7 digits';
      if (o.sbdt && o.idt && U.dateMs(o.sbdt) < U.dateMs(o.idt)) return 'The shipping bill cannot be dated before the invoice';
      if ((o.sbnum || o.sbdt) && !(o.sbnum && o.sbdt)) return 'Give the shipping bill number and its date together';
    }
    if (sec.id === 'b2cs') {
      if (!RATES.includes(num(o.rt))) return o.rt + '% is not a rate of GST in force (' + RATES.join(', ') + ')';
      if (!(num(o.txval) > 0)) return 'The taxable value must be more than zero';
    }
    if (sec.id === 'hsn') {
      const svc = /^99/.test(String(o.hsn_sc));
      if (!(svc ? SAC_RE : HSN_RE).test(String(o.hsn_sc))) return 'An HSN code is 4, 6 or 8 digits; a service code is 4 to 6 digits beginning with 99';
      if (!RATES.includes(num(o.rt))) return o.rt + '% is not a rate of GST in force (' + RATES.join(', ') + ')';
      if (!(num(o.txval) > 0)) return 'The total taxable value must be more than zero';
      if (svc ? (o.uqc !== 'NA' || num(o.qty) > 0) : (o.uqc === 'NA' || !(num(o.qty) > 0))) return svc ? 'A service has no quantity: choose the UQC NA and leave the quantity empty' : 'Goods need a unit (UQC) and a quantity';
      if (!near(num(o.camt), num(o.samt))) return 'Central Tax and State / UT Tax must be equal';
      if (!near(num(o.iamt) + num(o.camt) + num(o.samt), num(o.txval) * num(o.rt) / 100)) return 'The tax at ' + o.rt + '% on ' + money(o.txval) + ' is ' + money(r2(num(o.txval) * num(o.rt) / 100)) + ', not ' + money(r2(num(o.iamt) + num(o.camt) + num(o.samt)));
    }
    if (sec.id === 'docs') {
      if (!DOC_RE.test(String(o.from)) || !DOC_RE.test(String(o.to))) return 'A serial number is up to 16 characters: letters, digits, / and -';
      if (!(num(o.totnum) >= 1) || num(o.totnum) !== Math.floor(num(o.totnum))) return 'The total number of documents is a whole number, 1 or more';
      if (num(o.cancel) !== Math.floor(num(o.cancel)) || num(o.cancel) > num(o.totnum)) return 'The cancelled documents cannot be more than the total number';
    }
    if (sec.id === 'eco') {
      if (num(o.iamt) > 0 && (num(o.camt) > 0 || num(o.samt) > 0)) return 'Give Integrated Tax, or Central and State / UT Tax, not both';
      if (!near(num(o.camt), num(o.samt))) return 'Central Tax and State / UT Tax must be equal';
      if (num(o.iamt) + num(o.camt) + num(o.samt) > num(o.txval)) return 'The tax cannot be more than the value of the supplies';
    }
    if (sec.id === 'ecom') { if (/^R/.test(o.typ) && !o.stin) return 'Give the GSTIN of the registered supplier'; if (/R$/.test(o.typ) && !o.ctin) return 'Give the GSTIN of the registered recipient'; if (!o.inum || !o.idt) return 'Give the document number and its date'; }
    // Each document, and each line of a summary table, once
    const key = recKey(sec, o), group = DOC_GROUP[sec.id] || [sec.id];
    for (const sid of group) {
      if ((secs[sid] || []).some(x => x.id !== o.id && recKey(secOf(sid), x) === key)) {
        if (DOC_GROUP[sec.id]) return (sec.doc === 'Note' ? 'Note ' + o.nt_num : 'Invoice ' + o.inum) + ' is already entered in table ' + secOf(sid).t.split(' - ')[0] + ': a document number is reported once';
        if (sec.id === 'b2cs') return 'A line for ' + posName(o.pos) + ' at ' + o.rt + '% is already there. Table 7 takes one line for a place of supply and a rate: edit that line and add this value to it';
        if (sec.id === 'at' || sec.id === 'atadj') return 'Advances for ' + posName(o.pos) + ' are already entered: edit that record';
        if (sec.id === 'hsn') return 'HSN ' + o.hsn_sc + ' at ' + o.rt + '% in ' + o.uqc + ' is already in the ' + o.tab + ' table: edit that line';
        if (sec.id === 'docs') return 'The series beginning ' + o.from + ' of "' + o.nature + '" is already entered';
        return 'This record is already entered';
      }
    }
    if (DOC_GROUP[sec.id] && d) for (const k of Object.keys(d.gst.rets)) {
      const m = /^(.+)\.(\d{6})\.1$/.exec(k); if (!m || m[1] !== reg.gstin || m[2] === fp || fyOfFp(m[2]) !== fyOfFp(fp)) continue;
      for (const sid of group) if (((d.gst.rets[k].secs || {})[sid] || []).some(x => recKey(secOf(sid), x) === key)) return (sec.doc === 'Note' ? 'Note ' + o.nt_num : 'Invoice ' + o.inum) + ' was reported in ' + fpLabel(m[2]) + ': a document number is used once in a financial year';
    }
    return '';
  }
  /* Records that come in a lot (an uploaded file, the books): each passes the same checks as one typed on the screen.
     A document already in the return is replaced by the one that comes; what fails is left out with its reason.
     Returns { secs (the tables afterwards), ok, errors: [{ table, doc, msg }] }. fresh: start from an empty return. */
  function takeRecords(reg, fp, incoming, fresh) {
    const d = load(), secs = fresh ? {} : JSON.parse(JSON.stringify(ret1(d, reg.gstin, fp).secs)), errors = [], came = new Set(); let ok = 0;
    G1.forEach(sec => {
      if (sec.grid) { if (incoming.nil) { const bad = NIL_ROWS.some(r => NIL_COLS.some(c => num((incoming.nil[r[0]] || {})[c[0]]) < 0)); if (bad) errors.push({ table: sec.t, doc: '', msg: 'An amount cannot be negative' }); else { secs.nil = incoming.nil; ok++; } } return; }
      (incoming[sec.id] || []).forEach(raw => {
        const rec = Object.assign({}, raw, { id: uid() }); if (sec.flat && !sec.own) Object.assign(rec, flatTaxOf(sec, rec, reg));
        // The same document from before this lot gives way to the one that comes, but only when that one passes
        const key = recKey(sec, rec), group = DOC_GROUP[sec.id] || [sec.id], was = {};
        group.forEach(sid => { was[sid] = secs[sid] || []; secs[sid] = was[sid].filter(x => came.has(x.id) || recKey(secOf(sid), x) !== key); });
        const err = recError(sec, rec, reg, fp, secs, d);
        if (err) { group.forEach(sid => { secs[sid] = was[sid]; }); errors.push({ table: sec.t.split(' - ')[0], doc: recName(sec, rec), msg: err }); } else { (secs[sec.id] = secs[sec.id] || []).push(rec); came.add(rec.id); ok++; }
      });
    });
    Object.keys(secs).forEach(k => { if (Array.isArray(secs[k]) && !secs[k].length) delete secs[k]; });
    return { secs, ok, errors };
  }

  // ---------------------------------------------------------- GSTR-1 as the portal's JSON, and as a sheet
  const dash = (dmy) => String(dmy || '').replace(/\//g, '-'), slash = (s) => { const t = String(s || '').trim(); return /^\d{2}-\d{2}-\d{4}$/.test(t) ? t.replace(/-/g, '/') : (global.Money && Money.parseDate ? Money.parseDate(t) : t); };
  const uqcCode = (u) => String(u || '').split('-')[0], uqcFull = (c) => UQCS.find(u => u.split('-')[0] === String(c || '').toUpperCase()) || (String(c || '').toUpperCase() === 'NA' ? 'NA' : 'OTH-OTHERS');
  const itmDet = (i, inter) => Object.assign({ txval: i.txval, rt: i.rt }, inter ? { iamt: num(i.iamt) } : { camt: num(i.camt), samt: num(i.samt) }, { csamt: num(i.csamt) });
  function toJson1(ret, reg, fp) {
    const s = ret.secs || {}, j = { gstin: reg.gstin, fp, version: 'GST3.2.3', hash: 'hash' }, by = (list, k) => { const m = new Map(); list.forEach(x => { if (!m.has(x[k])) m.set(x[k], []); m.get(x[k]).push(x); }); return Array.from(m.entries()); };
    const itms = (sec, r) => (r.itms || []).map((i, n) => ({ num: (n + 1) * 100 + 1, itm_det: itmDet(i, isInter(sec, r, reg)) }));
    if ((s.b2b || []).length) j.b2b = by(s.b2b, 'ctin').map(([ctin, l]) => ({ ctin, inv: l.map(r => ({ inum: r.inum, idt: dash(r.idt), val: num(r.val), pos: String(r.pos), rchrg: r.rchrg ? 'Y' : 'N', inv_typ: r.inv_typ || 'R', itms: itms(secOf('b2b'), r) })) }));
    if ((s.b2cl || []).length) j.b2cl = by(s.b2cl, 'pos').map(([pos, l]) => ({ pos: String(pos), inv: l.map(r => ({ inum: r.inum, idt: dash(r.idt), val: num(r.val), itms: itms(secOf('b2cl'), r) })) }));
    if ((s.exp || []).length) j.exp = by(s.exp, 'exp_typ').map(([exp_typ, l]) => ({ exp_typ, inv: l.map(r => Object.assign({ inum: r.inum, idt: dash(r.idt), val: num(r.val) }, r.sbpcode ? { sbpcode: r.sbpcode } : {}, r.sbnum ? { sbnum: r.sbnum, sbdt: dash(r.sbdt) } : {}, { itms: (r.itms || []).map(i => ({ txval: i.txval, rt: i.rt, iamt: num(i.iamt), csamt: num(i.csamt) })) })) }));
    if ((s.b2cs || []).length) j.b2cs = s.b2cs.map(r => Object.assign({ sply_ty: r.sply_ty, rt: num(r.rt), typ: r.typ || 'OE', pos: String(r.pos), txval: num(r.txval) }, r.sply_ty === 'INTER' ? { iamt: num(r.iamt) } : { camt: num(r.camt), samt: num(r.samt) }, { csamt: num(r.csamt) }));
    if ((s.cdnr || []).length) j.cdnr = by(s.cdnr, 'ctin').map(([ctin, l]) => ({ ctin, nt: l.map(r => ({ ntty: r.ntty, nt_num: r.nt_num, nt_dt: dash(r.nt_dt), val: num(r.val), pos: String(r.pos), rchrg: r.rchrg ? 'Y' : 'N', inv_typ: r.inv_typ || 'R', itms: itms(secOf('cdnr'), r) })) }));
    if ((s.cdnur || []).length) j.cdnur = s.cdnur.map(r => ({ typ: r.typ, ntty: r.ntty, nt_num: r.nt_num, nt_dt: dash(r.nt_dt), val: num(r.val), pos: String(r.pos), itms: itms(secOf('cdnur'), r) }));
    [['at', 'at'], ['atadj', 'txpd']].forEach(([id, name]) => { if ((s[id] || []).length) j[name] = s[id].map(r => { const inter = isInter(secOf(id), r, reg); return { pos: String(r.pos), sply_ty: inter ? 'INTER' : 'INTRA', itms: (r.itms || []).map(i => Object.assign({ rt: i.rt, ad_amt: i.txval }, inter ? { iamt: num(i.iamt) } : { camt: num(i.camt), samt: num(i.samt) }, { csamt: num(i.csamt) })) }; }); });
    if (s.nil && NIL_ROWS.some(r => NIL_COLS.some(c => num((s.nil[r[0]] || {})[c[0]])))) j.nil = { inv: NIL_ROWS.map(r => { const x = s.nil[r[0]] || {}; return { sply_ty: r[0], nil_amt: num(x.nil), expt_amt: num(x.expt), ngsup_amt: num(x.ngsup) }; }) };
    if ((s.hsn || []).length) { j.hsn = {}; [['B2B', 'hsn_b2b'], ['B2C', 'hsn_b2c']].forEach(([tab, name]) => { const l = s.hsn.filter(h => h.tab === tab); if (l.length) j.hsn[name] = l.map((h, n) => ({ num: n + 1, hsn_sc: h.hsn_sc, desc: h.desc || '', uqc: uqcCode(h.uqc), qty: num(h.qty), rt: num(h.rt), txval: num(h.txval), iamt: num(h.iamt), camt: num(h.camt), samt: num(h.samt), csamt: num(h.csamt) })); }); }
    if ((s.docs || []).length) j.doc_issue = { doc_det: by(s.docs, 'nature').map(([nature, l]) => ({ doc_num: DOCS.indexOf(nature) + 1, doc_typ: nature, docs: l.map((x, n) => ({ num: n + 1, from: x.from, to: x.to, totnum: num(x.totnum), cancel: num(x.cancel), net_issue: num(x.totnum) - num(x.cancel) })) })) };
    return j;
  }
  // The tables out of a GSTR-1 JSON (the portal's own layout: the Returns Offline Tool, and BlitzBook's GST Returns screen, write it)
  function fromJson1(j, names) {
    const secs = {}, put = (id, rec) => { (secs[id] = secs[id] || []).push(rec); }, name = (g) => (names && names.get(g)) || '';
    const itms = (l) => (l || []).map(i => i.itm_det || i).map(x => ({ rt: num(x.rt), txval: num(x.txval !== undefined ? x.txval : x.ad_amt), iamt: num(x.iamt), camt: num(x.camt), samt: num(x.samt), csamt: num(x.csamt) }));
    (j.b2b || []).forEach(b => (b.inv || []).forEach(i => put('b2b', { ctin: String(b.ctin || '').toUpperCase(), name: name(b.ctin), inum: String(i.inum || ''), idt: slash(i.idt), val: num(i.val), pos: String(i.pos || ''), inv_typ: i.inv_typ || 'R', rchrg: i.rchrg === 'Y', itms: itms(i.itms) })));
    (j.b2cl || []).forEach(b => (b.inv || []).forEach(i => put('b2cl', { pos: String(b.pos || ''), inum: String(i.inum || ''), idt: slash(i.idt), val: num(i.val), itms: itms(i.itms) })));
    (j.exp || []).forEach(e => (e.inv || []).forEach(i => put('exp', { exp_typ: e.exp_typ || 'WPAY', inum: String(i.inum || ''), idt: slash(i.idt), val: num(i.val), sbpcode: i.sbpcode || '', sbnum: String(i.sbnum || ''), sbdt: i.sbdt ? slash(i.sbdt) : '', itms: itms(i.itms) })));
    (j.b2cs || []).forEach(b => put('b2cs', { pos: String(b.pos || ''), typ: b.typ || 'OE', rt: String(num(b.rt)), txval: num(b.txval), csamt: num(b.csamt) }));
    (j.cdnr || []).forEach(c => (c.nt || []).forEach(n => put('cdnr', { ctin: String(c.ctin || '').toUpperCase(), name: name(c.ctin), nt_num: String(n.nt_num || ''), nt_dt: slash(n.nt_dt), ntty: n.ntty || 'C', val: num(n.val), pos: String(n.pos || ''), inv_typ: n.inv_typ || 'R', rchrg: n.rchrg === 'Y', itms: itms(n.itms) })));
    (j.cdnur || []).forEach(n => put('cdnur', { typ: n.typ || 'B2CL', nt_num: String(n.nt_num || ''), nt_dt: slash(n.nt_dt), ntty: n.ntty || 'C', val: num(n.val), pos: String(n.pos || ''), itms: itms(n.itms) }));
    [['at', 'at'], ['txpd', 'atadj']].forEach(([name2, id]) => (j[name2] || []).forEach(a => put(id, { pos: String(a.pos || ''), itms: itms(a.itms) })));
    const hs = j.hsn || {}; [['B2B', hs.hsn_b2b], ['B2C', hs.hsn_b2c], ['B2B', hs.data]].forEach(([tab, l]) => (l || []).forEach(h => put('hsn', { tab, hsn_sc: String(h.hsn_sc || ''), desc: h.desc || '', uqc: uqcFull(h.uqc), qty: num(h.qty) || '', rt: String(num(h.rt)), txval: num(h.txval), iamt: num(h.iamt), camt: num(h.camt), samt: num(h.samt), csamt: num(h.csamt) })));
    ((j.doc_issue || {}).doc_det || []).forEach(x => (x.docs || []).forEach(k => put('docs', { nature: DOCS[num(x.doc_num) - 1] || String(x.doc_typ || ''), from: String(k.from || ''), to: String(k.to || ''), totnum: num(k.totnum), cancel: num(k.cancel) })));
    if (j.nil && Array.isArray(j.nil.inv)) { secs.nil = {}; j.nil.inv.forEach(n => { secs.nil[n.sply_ty] = { nil: num(n.nil_amt), expt: num(n.expt_amt), ngsup: num(n.ngsup_amt) }; }); }
    return secs;
  }
  /* The sheet of the practice (a template to fill in Excel, saved as .xlsx or .csv): one line for a rate of a document,
     the table it belongs to in the first column. The tax is not typed: it follows the rate and the place of supply,
     as in the Returns Offline Tool. */
  const SHEET = ['Table', 'GSTIN/UIN of Recipient', 'Receiver Name', 'Document Number', 'Document Date', 'Document Value', 'Place Of Supply', 'Reverse Charge', 'Document Type', 'Rate', 'Taxable Value', 'Cess Amount', 'HSN', 'Description', 'UQC', 'Total Quantity', 'Nature of Document', 'Sr. No. From', 'Sr. No. To', 'Total Number', 'Cancelled'];
  const SHEET_HELP = 'Table: b2b, b2cl, b2cs, exp, cdnr, cdnur, at, atadj, hsn or docs. Document Type: b2b R / SEWP / SEWOP / DE / CBW; cdnr and cdnur C (credit) or D (debit); exp WPAY or WOPAY; b2cs OE or E; hsn B2B or B2C. Place Of Supply: the State code (36) or code-name (36-Telangana). Dates dd/mm/yyyy.';
  function toSheet(secs, reg) {
    const rows = [SHEET], line = (o) => rows.push(SHEET.map(h => o[h] == null ? '' : o[h]));
    const doc = (t, r, type, no, dt) => (r.itms || []).forEach(i => line({ Table: t, 'GSTIN/UIN of Recipient': r.ctin || '', 'Receiver Name': r.name || '', 'Document Number': no || '', 'Document Date': dt || '', 'Document Value': r.val == null ? '' : r.val, 'Place Of Supply': r.pos ? posName(r.pos) : '', 'Reverse Charge': r.rchrg ? 'Y' : (r.ctin ? 'N' : ''), 'Document Type': type || '', Rate: i.rt, 'Taxable Value': i.txval, 'Cess Amount': num(i.csamt) || '' }));
    (secs.b2b || []).forEach(r => doc('b2b', r, r.inv_typ || 'R', r.inum, r.idt)); (secs.b2cl || []).forEach(r => doc('b2cl', r, '', r.inum, r.idt)); (secs.exp || []).forEach(r => doc('exp', r, r.exp_typ, r.inum, r.idt));
    (secs.b2cs || []).forEach(r => line({ Table: 'b2cs', 'Place Of Supply': posName(r.pos), 'Document Type': r.typ || 'OE', Rate: r.rt, 'Taxable Value': r.txval, 'Cess Amount': num(r.csamt) || '' }));
    (secs.cdnr || []).forEach(r => doc('cdnr', r, r.ntty, r.nt_num, r.nt_dt)); (secs.cdnur || []).forEach(r => doc('cdnur', r, r.ntty, r.nt_num, r.nt_dt));
    (secs.at || []).forEach(r => doc('at', r, '', '', '')); (secs.atadj || []).forEach(r => doc('atadj', r, '', '', ''));
    (secs.hsn || []).forEach(h => line({ Table: 'hsn', 'Document Type': h.tab, Rate: h.rt, 'Taxable Value': h.txval, 'Cess Amount': num(h.csamt) || '', HSN: h.hsn_sc, Description: h.desc || '', UQC: uqcCode(h.uqc), 'Total Quantity': h.qty || '', 'Place Of Supply': num(h.iamt) > 0 ? 'Inter-State' : 'Intra-State' }));
    (secs.docs || []).forEach(x => line({ Table: 'docs', 'Nature of Document': x.nature, 'Sr. No. From': x.from, 'Sr. No. To': x.to, 'Total Number': x.totnum, Cancelled: x.cancel || 0 }));
    return rows;
  }
  function fromSheet(rows, reg) {
    const norm = (c) => String(c == null ? '' : c).trim().toLowerCase().replace(/[^a-z]/g, ''), at = rows.findIndex(r => r.some(c => norm(c) === 'table'));
    if (at < 0) throw new Error('The sheet has no heading row with a "Table" column. Download the template and fill it in.');
    const col = {}; rows[at].forEach((h, i) => { const k = SHEET.find(x => norm(x) === norm(h)); if (k) col[k] = i; });
    const secs = {}, docs = new Map(), cell = (r, k) => col[k] === undefined || r[col[k]] == null ? '' : String(r[col[k]]).trim(), pos = (v) => (/^(\d{1,2})/.exec(v) || [0, ''])[1].padStart(2, '0').replace(/^00$/, '');
    rows.slice(at + 1).forEach(r => {
      const t = cell(r, 'Table').toLowerCase(); if (!t) return;
      const type = cell(r, 'Document Type').toUpperCase(), rt = num(cell(r, 'Rate')), tx = num(cell(r, 'Taxable Value')), cs = num(cell(r, 'Cess Amount'));
      if (t === 'b2cs') { (secs.b2cs = secs.b2cs || []).push({ pos: pos(cell(r, 'Place Of Supply')), typ: type || 'OE', rt: String(rt), txval: tx, csamt: cs }); return; }
      if (t === 'hsn') { const inter = /inter/i.test(cell(r, 'Place Of Supply')), tax = r2(tx * rt / 100), u = cell(r, 'UQC'); (secs.hsn = secs.hsn || []).push({ tab: type === 'B2C' ? 'B2C' : 'B2B', hsn_sc: cell(r, 'HSN'), desc: cell(r, 'Description'), uqc: uqcFull(u), qty: num(cell(r, 'Total Quantity')) || '', rt: String(rt), txval: tx, iamt: inter ? tax : 0, camt: inter ? 0 : r2(tax / 2), samt: inter ? 0 : r2(tax / 2), csamt: cs }); return; }
      if (t === 'docs') { (secs.docs = secs.docs || []).push({ nature: DOCS.find(x => norm(x) === norm(cell(r, 'Nature of Document'))) || cell(r, 'Nature of Document'), from: cell(r, 'Sr. No. From'), to: cell(r, 'Sr. No. To'), totnum: num(cell(r, 'Total Number')), cancel: num(cell(r, 'Cancelled')) }); return; }
      if (!G1.some(s => s.id === t && s.items)) { (secs._bad = secs._bad || []).push('"' + cell(r, 'Table') + '" is not a table of the sheet'); return; }
      const no = cell(r, 'Document Number'), p = pos(cell(r, 'Place Of Supply')), key = t + '|' + (no || p).toLowerCase();
      let rec = docs.get(key);
      if (!rec) { rec = { pos: p, itms: [] }; const dt = slash(cell(r, 'Document Date')), val = cell(r, 'Document Value');
        if (t === 'b2b' || t === 'cdnr') Object.assign(rec, { ctin: cell(r, 'GSTIN/UIN of Recipient').toUpperCase(), name: cell(r, 'Receiver Name'), rchrg: /^y/i.test(cell(r, 'Reverse Charge')) });
        if (t === 'b2b') Object.assign(rec, { inum: no, idt: dt, val: num(val), inv_typ: INV_TYP.some(x => x[0] === type) ? type : 'R' });
        if (t === 'b2cl') Object.assign(rec, { inum: no, idt: dt, val: num(val) });
        if (t === 'exp') Object.assign(rec, { inum: no, idt: dt, val: num(val), exp_typ: type === 'WOPAY' ? 'WOPAY' : 'WPAY' });
        if (t === 'cdnr') Object.assign(rec, { nt_num: no, nt_dt: dt, val: num(val), ntty: type === 'D' ? 'D' : 'C', inv_typ: 'R' });
        if (t === 'cdnur') Object.assign(rec, { nt_num: no, nt_dt: dt, val: num(val), ntty: type === 'D' ? 'D' : 'C', typ: 'B2CL' });
        docs.set(key, rec); (secs[t] = secs[t] || []).push(rec); }
      const sec = secOf(t), e = expect(tx, rt, isInter(sec, rec, reg), noTax(rec));
      rec.itms.push({ rt, txval: tx, iamt: e.iamt, camt: e.camt, samt: e.samt, csamt: cs });
    });
    return secs;
  }
  // A small return that passes every check, for the period: to see what a file to upload looks like
  function sample1(reg, fp) {
    const home = homeOf(reg), away = home === '29' ? '27' : '29', dt = (dd) => U.pad(dd) + '/' + fp.slice(0, 2) + '/' + fp.slice(2);
    return { b2b: [{ ctin: gstinFor(home, 'AAACS1111A', 1), name: 'Sample Stores Private Limited', inum: 'S-101', idt: dt(5), val: 11800, pos: home, inv_typ: 'R', rchrg: false, itms: [{ rt: 18, txval: 10000, iamt: 0, camt: 900, samt: 900, csamt: 0 }] },
      { ctin: gstinFor(away, 'AAACK2222A', 1), name: 'Sample Kirana Private Limited', inum: 'S-102', idt: dt(9), val: 5250, pos: away, inv_typ: 'R', rchrg: false, itms: [{ rt: 5, txval: 5000, iamt: 250, camt: 0, samt: 0, csamt: 0 }] }],
      b2cs: [{ pos: home, typ: 'OE', rt: '18', txval: 2000, csamt: 0 }],
      hsn: [{ tab: 'B2B', hsn_sc: '8509', desc: 'Mixers', uqc: 'NOS-NUMBERS', qty: 4, rt: '18', txval: 10000, iamt: 0, camt: 900, samt: 900, csamt: 0 }, { tab: 'B2B', hsn_sc: '1006', desc: 'Rice', uqc: 'KGS-KILOGRAMS', qty: 100, rt: '5', txval: 5000, iamt: 250, camt: 0, samt: 0, csamt: 0 }, { tab: 'B2C', hsn_sc: '8509', desc: 'Mixers', uqc: 'NOS-NUMBERS', qty: 1, rt: '18', txval: 2000, iamt: 0, camt: 180, samt: 180, csamt: 0 }],
      docs: [{ nature: DOCS[0], from: 'S-101', to: 'S-103', totnum: 3, cancel: 0 }] };
  }

  const orderNote = (d, reg, fp, which) => { const e = orderError(d, reg, fp, which); return e ? '<div class="trn-ban" id="trOrder">' + esc(e) + '</div>' : ''; };
  const Ret = {
    dashboard(p) {
      p = p || {};
      const d = load(), regs = approved(d);
      if (!regs.length) { frame('Training: GST Returns', 'gstret', card('Returns Dashboard', '<p>Returns are filed under a GSTIN. Apply for a practice registration first; once it is approved its dummy GSTIN appears here.</p><div class="btnrow"><button class="btn green" id="trToReg">GST Registration</button></div>')); $('#trToReg').onclick = () => go({ tab: 'gstreg' }); return; }
      const g = regs.some(r => r.gstin === p.g) ? p.g : regs[0].gstin, reg = regByGstin(d, g), now = new Date();
      // The composition returns; for one that joined the scheme later, the regular ones of the time before when they are asked for
      if (bizOf(reg).composition ? !(reg.cmp02 && (p.reg || (/^\d{6}$/.test(p.fp || '') && !periodError(reg, p.fp)))) : reg.cmp04 && p.comp) return Training.Comp.home(reg, regs, p);
      // Nothing is chosen to begin with: the year, the quarter and the month are the student's to select
      const fp = /^\d{6}$/.test(p.fp || '') && !periodError(reg, p.fp) ? p.fp : '', m = fp ? +fp.slice(0, 2) - 1 : -1, y = fp ? +fp.slice(2) : 0;
      // The financial year and the quarter stand chosen as on the portal (those of the month just gone by); the month is selected
      const lm = new Date(now.getFullYear(), now.getMonth() - 1, 1), dm = fp ? m : lm.getMonth(), dy = fp ? y : lm.getFullYear();
      const fyStart = dm >= 3 ? dy : dy - 1, q = dm >= 3 ? Math.floor((dm - 3) / 3) : 3;
      const fys = [0, 1, 2, 3].map(i => now.getFullYear() + (now.getMonth() >= 3 ? 0 : -1) - i), qMonths = (fy, qq) => [0, 1, 2].map(i => { const mm = (3 + qq * 3 + i) % 12; return [fpOf(mm, mm >= 3 ? fy : fy + 1), MONTHS[mm]]; });
      const r1 = fp ? ret1(d, g, fp) : {}, r3 = fp ? (d.gst.rets[retKey(g, fp, '3B')] || { status: 'Not Filed' }) : {};
      const tile = (name, form, r, due, which) => '<div class="trn-tile"><div class="th">' + esc(name) + '<br><b>' + form + '</b></div><div class="tb">' + (which ? 'Status - <b>' + esc(r.status || 'Not Filed') + '</b>' + (r.arn ? '<br>ARN ' + esc(r.arn) : '') + '<br>Due Date - ' + esc(due) : (form === 'GSTR2B' ? 'The statement of input tax credit for the month, drafted once on the 14th of the next month from what the suppliers filed.' : 'The documents the suppliers reported for the month, as they file: it changes from day to day.')) + '</div><div class="tf">' +
        (which ? '<button class="btn sm ' + (r.status === 'Filed' ? 'outline' : 'green') + '" data-open="' + which + '">' + (r.status === 'Filed' ? 'View' : 'Prepare Online') + '</button>' + (r.status === 'Filed' ? '' : ' <button class="btn sm outline" data-off="' + which + '">Prepare Offline</button>') : '<button class="btn sm outline" data-two="' + form.slice(4) + '">View</button>') + '</div></div>';
      const root = frame('Training: GST Returns', 'gstret', card('File Returns',
        '<div class="hint" style="margin-bottom:10px"><b>*</b> indicates mandatory fields</div><div class="grid2">' + UI.field('GSTIN', UI.select('rdG', regs.map(r => [r.gstin, r.gstin + '  ' + r.a.legal]), g), { req: true }) + UI.field('Financial Year', UI.select('rdFy', fys.map(f => [f, f + '-' + String(f + 1).slice(2)]), fyStart, { blank: 'Select' }), { req: true }) +
          UI.field('Quarter', UI.select('rdQ', [[0, 'Quarter 1 (Apr - Jun)'], [1, 'Quarter 2 (Jul - Sep)'], [2, 'Quarter 3 (Oct - Dec)'], [3, 'Quarter 4 (Jan - Mar)']], q, { blank: 'Select' }), { req: true }) + UI.field('Period', UI.select('rdM', qMonths(fyStart, q), fp, { blank: 'Select' }), { req: true }) + '</div>' +
        '<div class="btnrow">' + (spell(reg) ? '<button class="btn outline" id="rdComp" title="CMP-08 and GSTR-4 of the time under the composition scheme">Composition returns (CMP-08, GSTR-4)</button>' : '') + '<button class="btn outline" id="rdAnn" title="Services > Returns > Annual Return: GSTR-9 and GSTR-9C of a financial year">Annual Return (GSTR-9, GSTR-9C)</button><button class="btn outline" id="rdLed" title="Services > Ledgers: the Electronic Cash Ledger and the Electronic Credit Ledger of this GSTIN">Cash and Credit Ledgers</button><span style="margin-left:auto"></span><button class="btn green" id="rdGo">Search</button></div>') +
        (fp ? '<div class="trn-h" style="margin-top:14px">' + esc(reg.a.legal) + ' · ' + esc(g) + ' · ' + esc(fpLabel(fp)) + '</div>' +
          '<div class="trn-tiles">' + tile('Details of outward supplies of goods or services', 'GSTR1', r1, dueOf(fp, 11), '1') + tile('Auto Drafted ITC Statement', 'GSTR2B', {}, '', '') + tile('Auto Drafted details (for view)', 'GSTR2A', {}, '', '') + tile('Monthly Return', 'GSTR3B', r3, dueOf(fp, 20), '3B') + '</div>'
          : '<div class="hint" id="rdHint" style="margin-top:12px">Select the Period (the month) and press Search: the returns of that month are shown. The Financial Year and the Quarter can be changed.</div>'), ['Dashboard', 'Returns']);
      const months = () => { const fy = UI.val('rdFy'), qq = UI.val('rdQ'), opts = fy !== '' && qq !== '' ? qMonths(+fy, +qq) : []; $('#rdM').innerHTML = '<option value="">Select</option>' + opts.map(o => '<option value="' + o[0] + '">' + o[1] + '</option>').join(''); };
      $('#rdFy').onchange = $('#rdQ').onchange = months;
      $('#rdGo').onclick = () => {
        $$('.err', root).forEach(el => el.classList.remove('err'));
        if (UI.val('rdFy') === '') { UI.mark('rdFy', true, root); UI.alert('File Returns', 'Select the Financial Year.'); return; }
        if (UI.val('rdQ') === '') { UI.mark('rdQ', true, root); UI.alert('File Returns', 'Select the Quarter.'); return; }
        if (UI.val('rdM') === '') { UI.mark('rdM', true, root); UI.alert('File Returns', 'Select the Period. A return cannot be filed by leaving the month blank.'); return; }
        const err = periodError(regByGstin(load(), UI.val('rdG')), UI.val('rdM'));
        if (err) { UI.mark('rdM', true, root); UI.alert('File Returns', err); return; }
        go({ tab: 'gstret', g: UI.val('rdG'), fp: UI.val('rdM') });
      };
      $('#rdG').onchange = () => go({ tab: 'gstret', g: UI.val('rdG') });
      if ($('#rdComp')) $('#rdComp').onclick = () => go({ tab: 'gstret', g, comp: 1 });
      $('#rdAnn').onclick = () => go({ tab: 'gstann', g: UI.val('rdG') });
      $('#rdLed').onclick = () => go({ tab: 'gstled', g: UI.val('rdG') });
      $$('[data-open]', root).forEach(b => b.onclick = () => go({ tab: b.dataset.open === '1' ? 'gstr1' : 'gstr3b', g, fp }));
      $$('[data-off]', root).forEach(b => b.onclick = () => go(b.dataset.off === '1' ? { tab: 'gstr1', g, fp, view: 'offline' } : { tab: 'gstr3b', g, fp, sec: 'offline' }));
      $$('[data-two]', root).forEach(b => b.onclick = () => go({ tab: 'gst2', g, fp, v: b.dataset.two }));
    },

    // ---------------------------------------------------------- GSTR-1
    head(which, reg, fp, r) { return card('', kvs([['GSTIN', '<b>' + esc(reg.gstin) + '</b>'], ['Legal Name', esc(reg.a.legal)], ['Trade Name', esc((reg.b.biz || {}).trade || '-')], ['FY', esc(fyOfFp(fp))], ['Tax Period', esc(MONTHS[+fp.slice(0, 2) - 1])], ['Status', '<span class="pill ' + (r.status === 'Filed' ? 'ok' : 'warn') + '">' + esc(r.status || 'Not Filed') + '</span>' + (r.arn ? '   ARN ' + esc(r.arn) + ' on ' + esc(fmtD(new Date(r.filedAt))) : '')], ['Due Date', esc(dueOf(fp, which === '1' ? 11 : 20))]])); },
    gstr1(p) {
      const d = load(), reg = regByGstin(d, p.g); if (!reg || !/^\d{6}$/.test(p.fp || '')) return Ret.dashboard({});
      { const pe = periodError(reg, p.fp); if (pe) { UI.alert('File Returns', pe); return Ret.dashboard({ g: p.g }); } }
      const r = ret1(d, p.g, p.fp), filed = r.status === 'Filed';
      if (p.sec && secOf(p.sec)) return Ret.section(reg, p.fp, secOf(p.sec));
      if (p.view === 'summary') return Ret.summary1(reg, p.fp);
      if (p.view === 'offline') return Off.g1(reg, p.fp);
      const root = frame('Training: GSTR-1', 'gstret', Ret.head('1', reg, p.fp, r) + (filed ? '' : orderNote(d, reg, p.fp, '1')) +
        '<div class="trn-h" style="margin-top:14px">GSTR-1 - Details of outward supplies of goods or services</div><div class="hint">ADD RECORD DETAILS: open a table to add its records. Then Generate Summary, and Proceed to File.</div>' +
        '<div class="trn-tiles">' + G1.map(s => { const t = secTotal(s, r); return '<button class="trn-tile sec" data-sec="' + s.id + '"><div class="th">' + esc(s.t) + '</div><div class="tb"><b>' + t.n + '</b> record' + (t.n === 1 ? '' : 's') + (t.n ? '<br>Taxable ' + money(t.txval) : '') + '</div></button>'; }).join('') + '</div>' +
        '<div class="btnrow"><button class="btn outline" id="g1Back">Back</button><span style="margin-left:auto"></span>' + '<button class="btn outline" id="g1Off" title="Upload a file with the records, or download the return as a file">Prepare Offline</button>' + (filed ? '' : '<button class="btn outline" id="g1Books" title="Training extra: the invoices and credit notes of this period in the books kept here, put in their tables">Fill from my books</button><button class="btn outline" id="g1Reset">Reset</button><button class="btn blue" id="g1Gen">Generate Summary</button>') + '<button class="btn green" id="g1Sum">' + (filed ? 'View Summary' : 'Proceed to File / Summary') + '</button></div>', ['Dashboard', 'Returns', 'GSTR-1 / IFF']);
      $('#g1Back').onclick = () => go({ tab: 'gstret', g: p.g, fp: p.fp });
      $('#g1Off').onclick = () => go({ tab: 'gstr1', g: p.g, fp: p.fp, view: 'offline' });
      $$('[data-sec]', root).forEach(b => b.onclick = () => go({ tab: 'gstr1', g: p.g, fp: p.fp, sec: b.dataset.sec }));
      $('#g1Sum').onclick = () => { const oe = filed ? '' : orderError(load(), reg, p.fp, '1'); if (oe) { UI.alert('GSTR-1 cannot be filed yet', oe); return; } const x = ret1(load(), p.g, p.fp); if (!filed && !(x.summaryAt >= (x.changedAt || 0))) { UI.toast('Press Generate Summary first: the summary is drawn up from the records'); return; } go({ tab: 'gstr1', g: p.g, fp: p.fp, view: 'summary' }); };
      if (filed) return;
      $('#g1Gen').onclick = () => { const x = load(), y = ret1(x, p.g, p.fp); y.summaryAt = Date.now(); x.gst.rets[retKey(p.g, p.fp, '1')] = y; save(x); UI.toast('Summary generated. Proceed to File / Summary.', 3500, 'ok'); };
      $('#g1Reset').onclick = () => UI.confirm('Reset GSTR-1', 'Delete every record entered in GSTR-1 for ' + fpLabel(p.fp) + '?', () => { const x = load(); delete x.gst.rets[retKey(p.g, p.fp, '1')]; save(x); go({ tab: 'gstr1', g: p.g, fp: p.fp }); }, 'Reset');
      $('#g1Books').onclick = () => Ret.fromBooks1(reg, p.fp);
    },
    put1(g, fp, fn) { const x = load(), y = ret1(x, g, fp); fn(y); y.changedAt = Date.now(); x.gst.rets[retKey(g, fp, '1')] = y; save(x); return y; },
    section(reg, fp, sec) {
      const g = reg.gstin, r = ret1(load(), g, fp), filed = r.status === 'Filed', back = () => go({ tab: 'gstr1', g, fp }), again = () => go({ tab: 'gstr1', g, fp, sec: sec.id });
      if (sec.grid) {
        const cur = r.secs.nil || {};
        const root = frame('Training: GSTR-1', 'gstret', card(esc(sec.t), '<div class="tablewrap"><table class="list" id="g1Nil"><thead><tr><th>Description</th>' + NIL_COLS.map(c => '<th class="num">' + esc(c[1]) + ' (₹)</th>').join('') + '</tr></thead><tbody>' +
          NIL_ROWS.map(row => '<tr><td class="left">' + esc(row[1]) + '</td>' + NIL_COLS.map(c => '<td class="num"><input type="number" step="any" min="0" data-nil="' + row[0] + '.' + c[0] + '" value="' + (num((cur[row[0]] || {})[c[0]]) || '') + '"' + (filed ? ' disabled' : '') + ' style="width:140px;text-align:right"></td>').join('') + '</tr>').join('') + '</tbody></table></div>' +
          '<div class="btnrow"><button class="btn outline" id="gsBack">Back</button><span style="margin-left:auto"></span>' + (filed ? '' : '<button class="btn green" id="gsSave">Save</button>') + '</div>'), ['Dashboard', 'Returns', 'GSTR-1', sec.t]);
        $('#gsBack').onclick = back;
        if ($('#gsSave')) $('#gsSave').onclick = () => { if ($$('[data-nil]', root).some(i => num(i.value) < 0)) { UI.toast('An amount cannot be negative'); return; } const o = {}; $$('[data-nil]', root).forEach(i => { const [a, b] = i.dataset.nil.split('.'); (o[a] = o[a] || {})[b] = r2(i.value); }); Ret.put1(g, fp, y => { y.secs.nil = o; }); UI.toast('Saved'); back(); };
        return;
      }
      const list = r.secs[sec.id] || [], F = (k) => sec.fields.find(f => f.k === k);
      const heads = sec.cols.map(c => c[0]).concat(sec.plain ? [] : ['#Taxable Value', '#Integrated Tax', '#Central Tax', '#State / UT Tax', '#Cess']).concat(['']);
      const root = frame('Training: GSTR-1', 'gstret', card(esc(sec.t), (sec.note ? '<div class="hint" style="margin-bottom:8px">' + esc(sec.note) + '</div>' : '') +
        '<div class="btnrow"><button class="btn outline" id="gsBack">Back</button><span style="margin-left:auto"></span>' + (filed ? '' : '<button class="btn green" id="gsAdd">Add Record</button>') + '</div>' +
        table(heads, list.map(rec => { const t = recTotal(sec, rec); return '<tr>' + sec.cols.map(c => { const v = typeof c[1] === 'function' ? c[1](rec) : optLabel(F(c[1]), rec[c[1]]), isNum = c[0][0] === '#'; return '<td class="' + (isNum ? 'num' : 'left') + '">' + (isNum && c[1] !== 'rt' && c[1] !== 'qty' && typeof c[1] !== 'function' ? money(v) : esc(v == null || v === '' ? '-' : v)) + '</td>'; }).join('') +
          (sec.plain ? '' : '<td class="num">' + money(t.txval) + '</td>' + TAXK.map(k => '<td class="num">' + money(t[k]) + '</td>').join('')) + '<td class="actions">' + (filed ? '' : '<button class="btn sm outline" data-e="' + rec.id + '">Edit</button><button class="btn sm red" data-x="' + rec.id + '">Delete</button>') + '</td></tr>'; }), 'g1List', 'No record in this table. Press Add Record.')), ['Dashboard', 'Returns', 'GSTR-1', sec.t]);
      $('#gsBack').onclick = back;
      if ($('#gsAdd')) $('#gsAdd').onclick = () => Ret.record(reg, fp, sec, null, again);
      $$('[data-e]', root).forEach(b => b.onclick = () => Ret.record(reg, fp, sec, list.find(x => x.id === b.dataset.e), again));
      $$('[data-x]', root).forEach(b => b.onclick = () => UI.confirm('Delete record', 'Delete this record?', () => { Ret.put1(g, fp, y => { y.secs[sec.id] = (y.secs[sec.id] || []).filter(x => x.id !== b.dataset.x); }); again(); }, 'Delete'));
    },
    // One record of a table: its fields, and for a document the taxable value and tax rate by rate
    record(reg, fp, sec, rec, done) {
      const specs = sec.fields.map(f => f.k === 'pos' ? Object.assign({}, f, { o: U.STATES.map(s => [sc(s), sc(s) + '-' + U.stateName(s)]) }) : f), cur = Object.assign({}, rec);
      if (!rec && specs.some(f => f.k === 'pos')) cur.pos = sec.items === 'igst' ? '' : homeOf(reg);
      const have = new Map((cur.itms || []).map(i => [String(i.rt), i]));
      const itemRows = sec.items ? '<div class="trn-sub" style="margin:12px 0 6px">Item details</div><div class="hint" id="rcKind"></div><div class="tablewrap"><table class="list" id="rcItems"><thead><tr><th class="num">Rate (%)</th><th class="num">' + esc(sec.adv || 'Taxable Value') + ' (₹)</th><th class="num">Integrated Tax (₹)</th><th class="num">Central Tax (₹)</th><th class="num">State / UT Tax (₹)</th><th class="num">Cess (₹)</th></tr></thead><tbody>' +
        RATES.map(rt => { const i = have.get(String(rt)) || {}; const inp = (k) => '<td class="num"><input type="number" step="any" min="0" data-rt="' + rt + '" data-k="' + k + '" value="' + (num(i[k]) || '') + '" style="width:118px;text-align:right"></td>'; return '<tr><td class="num"><b>' + rt + '%</b></td>' + inp('txval') + inp('iamt') + inp('camt') + inp('samt') + inp('csamt') + '</tr>'; }).join('') + '</tbody></table></div>' : '';
      const bg = UI.modal({ title: (rec ? 'Edit' : 'Add') + ' Record: ' + sec.t, wide: true, body: '<div class="hint" style="margin-bottom:8px"><b>*</b> indicates mandatory fields</div>' + fieldsHtml(specs, cur, 'rc_') + (sec.flat && !sec.own ? '<div class="hint" id="rcFlat"></div>' : '') + itemRows,
        buttons: [{ label: 'Back', cls: 'outline' }, { label: 'Save', cls: 'green', onClick: (bg) => {
          const o = fieldsRead(specs, bg, 'rc_', cur); if (fieldsBad(specs, o, bg, 'rc_')) return false;
          o.id = cur.id || uid();
          if (sec.items) o.itms = RATES.map(rt => { const g = (k) => r2(($('[data-rt="' + rt + '"][data-k="' + k + '"]', bg) || {}).value); return { rt, txval: g('txval'), iamt: g('iamt'), camt: g('camt'), samt: g('samt'), csamt: g('csamt') }; }).filter(i => i.txval || i.iamt || i.camt || i.samt || i.csamt);
          else if (sec.flat && !sec.own) Object.assign(o, flatTaxOf(sec, o, reg));
          const x = load(), err = recError(sec, o, reg, fp, ret1(x, reg.gstin, fp).secs, x);
          if (err) { UI.toast(err, 10000); return false; }
          Ret.put1(reg.gstin, fp, y => { const l = y.secs[sec.id] = y.secs[sec.id] || [], at = l.findIndex(z => z.id === o.id); if (at >= 0) l[at] = o; else l.push(o); });
          UI.toast('Record saved'); done();
        } }] });
      const now = () => fieldsRead(specs, bg, 'rc_', cur);
      // Table 7: the tax follows the place of supply and the rate
      const flatTax = (o) => flatTaxOf(sec, o, reg);
      if (sec.flat && !sec.own) { const say = () => { const o = now(), t = flatTax(o); $('#rcFlat', bg).textContent = (t.sply_ty === 'INTER' ? 'Inter-State: Integrated Tax ' + money(t.iamt) : 'Intra-State: Central Tax ' + money(t.camt) + ', State / UT Tax ' + money(t.samt)); }; $$('input, select', bg).forEach(el => el.addEventListener('input', say)); say(); }
      if (sec.items) {
        const cell = (rt, k) => $('[data-rt="' + rt + '"][data-k="' + k + '"]', bg);
        // IGST for an inter-State supply, CGST and SGST otherwise; no tax on a supply made without payment of tax
        const lay = (recalc) => { const o = now(), inter = isInter(sec, o, reg), none = noTax(o);
          const home = homeOf(reg);
          $('#rcKind', bg).textContent = 'Supply Type: ' + (inter ? 'Inter-State (Integrated Tax)' : 'Intra-State (Central Tax and State / UT Tax)') + (none ? ', without payment of tax' : '') + '. ' +
            (sec.items === 'igst' ? 'This table takes inter-State supplies and exports only; a supply within the State goes in ' + (sec.id === 'cdnur' ? 'table 7 (netted there)' : 'table 4 (registered) or table 7 (consumers)') + '.'
              : ['SEWP', 'SEWOP', 'CBW'].includes(o.inv_typ) ? 'A supply of this type carries Integrated Tax whatever the place of supply.'
              : o.pos ? 'Place of supply ' + posName(o.pos) + (String(o.pos) === home ? ' is your own State.' : '; your State is ' + posName(home) + '.') : 'Choose the place of supply: your own State (' + posName(home) + ') makes it Intra-State.');
          RATES.forEach(rt => { cell(rt, 'iamt').disabled = !inter || none; cell(rt, 'camt').disabled = cell(rt, 'samt').disabled = inter || none; if (recalc) fill(rt, inter, none); }); };
        const fill = (rt, inter, none) => { const tx = num(cell(rt, 'txval').value), t = none ? 0 : r2(tx * rt / 100), set = (k, v) => { cell(rt, k).value = tx > 0 && v ? v.toFixed(2) : ''; }; set('iamt', inter ? t : 0); set('camt', inter ? 0 : r2(t / 2)); set('samt', inter ? 0 : r2(t / 2)); };
        RATES.forEach(rt => cell(rt, 'txval').addEventListener('input', () => { const o = now(); fill(rt, isInter(sec, o, reg), noTax(o)); }));
        $$('select', bg).forEach(s => s.addEventListener('change', () => lay(true)));
        // As on the portal the place of supply follows the State of the receiver's GSTIN, until it is chosen by hand
        const posEl = $('#rc_pos', bg), ct = $('#rc_ctin', bg); let posByHand = !!rec;
        if (posEl) posEl.addEventListener('change', () => { posByHand = true; });
        if (posEl && ct && sec.items !== 'igst') ct.addEventListener('input', () => { const v = ct.value.trim().toUpperCase(); if (!posByHand && PAT.gstin[0].test(v) && stateOf(v.slice(0, 2)) && posEl.value !== v.slice(0, 2)) { posEl.value = v.slice(0, 2); lay(true); } });
        lay(false);
      }
    },
    // The invoices, credit notes and documents of the period in the books kept here, as records of the tables
    fromBooks1(reg, fp) {
      const per = GST.period(+fp.slice(0, 2) - 1, +fp.slice(2)), names = new Map(Store.list('contacts').map(c => [String(c.gstin || '').toUpperCase(), c.name]));
      const out = takeRecords(reg, fp, fromJson1(GST.json.gstr1(GST.books(per), reg.gstin), names), true), co = Store.company().name || 'this company';
      // The books tax a sale by the State of the Company Profile: they are this GSTIN's books when the profile carries it
      const mine = String(Store.company().gstin || '').toUpperCase(), other = mine !== reg.gstin ? '<p class="red">The Company Profile of ' + esc(co) + ' has ' + (mine ? 'the GSTIN ' + esc(mine) : 'no GSTIN') + ', and this return is of ' + esc(reg.gstin) + '. Type ' + esc(reg.gstin) + ' and its State in <b>Company &gt; Company Profile</b>, so that the invoices of the books are taxed as supplies of this GSTIN; then fill again.</p>' : '';
      if (!out.ok && !out.errors.length) { UI.alert('Fill from my books', 'The books of ' + co + ' have no invoice, credit note or debit note dated in ' + fpLabel(fp) + '. Make practice invoices under Sales first, or add the records by hand.'); return; }
      UI.modal({ title: 'Fill from my books', wide: out.errors.length > 0, body: '<p><b>' + out.ok + '</b> record' + (out.ok === 1 ? '' : 's') + ' of ' + esc(fpLabel(fp)) + ' in the books of ' + esc(co) + ' pass the checks of GSTR-1 and take the place of what is entered for the period.</p>' + other +
        (out.errors.length ? '<p class="red">' + out.errors.length + ' do not pass and are left out:</p>' + table(['Table', 'Record', 'What is wrong'], out.errors.map(e => '<tr><td>' + esc(e.table) + '</td><td>' + esc(e.doc) + '</td><td class="left">' + esc(e.msg) + '</td></tr>'), 'g1BookErrs') : ''),
        buttons: [{ label: 'Cancel', cls: 'outline' }].concat(out.ok ? [{ label: 'Fill', cls: 'green', onClick: () => { Ret.put1(reg.gstin, fp, y => { y.secs = out.secs; }); go({ tab: 'gstr1', g: reg.gstin, fp }); } }] : []) });
    },
    // What GSTR-1 comes to: the liability of the period
    // (the documents under reverse charge are left out: their tax is paid by the recipient)
    liability1(ret) { const t = zero4(); G1.forEach(s => { if (s.plain || s.grid || s.id === 'hsn' || s.info) return; add4(t, secTotal(s, ret), s.id === 'atadj' ? -1 : 1); const l = ret.secs[s.id]; if (Array.isArray(l)) l.forEach(rec => { if (rec.rchrg) add4(t, recTotal(s, rec), rec.ntty === 'C' ? 1 : -1); }); }); return t; },
    summary1(reg, fp) {
      const g = reg.gstin, r = ret1(load(), g, fp), filed = r.status === 'Filed', lia = Ret.liability1(r);
      const root = frame('Training: GSTR-1', 'gstret', Ret.head('1', reg, fp, r) + card('Consolidated Summary',
        table(['Description', '#No. of records', 'Document Type', '#Value (₹)', '#Taxable Value (₹)', '#Integrated Tax (₹)', '#Central Tax (₹)', '#State / UT Tax (₹)', '#Cess (₹)'], G1.map(s => { const t = secTotal(s, r); return '<tr><td class="left"><b>' + esc(s.t) + '</b></td><td class="num">' + t.n + '</td><td>' + esc(s.doc) + '</td><td class="num">' + money(t.val) + '</td><td class="num">' + money(t.txval) + '</td>' + TAXK.map(k => '<td class="num">' + money(t[k]) + '</td>').join('') + '</tr>'; })
          .concat(['<tr class="total"><td class="left" colspan="4">Total Liability (Outward supplies other than Reverse charge)</td><td class="num">' + money(lia.txval) + '</td>' + TAXK.map(k => '<td class="num">' + money(lia[k]) + '</td>').join('') + '</tr>']), 'g1Sum') +
        (filed ? '' : (() => { const c = g1Check(r, reg); return (c.stop ? '<div class="trn-ban" id="g1Stop">' + esc(c.stop) + '</div>' : '') + (c.warn.length ? '<div class="hint" id="g1Warn" style="margin-top:8px"><b>Warning (the return can still be filed):</b><br>' + c.warn.map(esc).join('<br>') + '</div>' : ''); })()) +
        '<div class="hint" style="margin-top:8px">A mistake found after filing is corrected in <b>GSTR-1A</b> of the same period, before its GSTR-3B is filed; the liability of GSTR-3B (tables 3.1 and 3.2) follows GSTR-1 and GSTR-1A.</div>' +
        '<div class="btnrow"><button class="btn outline" id="smBack">Back</button><span style="margin-left:auto"></span>' + (filed ? '' : '<button class="btn green" id="smFile">File Statement</button>') + '</div>'), ['Dashboard', 'Returns', 'GSTR-1', 'Summary']);
      $('#smBack').onclick = () => go({ tab: 'gstr1', g, fp });
      if ($('#smFile')) $('#smFile').onclick = () => Ret.file(reg, fp, '1', 'GSTR-1');
    },
    // The declaration, the authorised signatory, the OTP and the ARN: the same for both returns
    file(reg, fp, which, name) {
      { const x = load(), pe = periodError(reg, fp); if (pe) { UI.alert('File ' + name, pe); return; }
        const oe = orderError(x, reg, fp, which); if (oe) { UI.alert(name + ' cannot be filed yet', oe); return; }
        if (which === '1') { const c = g1Check(ret1(x, reg.gstin, fp), reg); if (c.stop) { UI.alert('GSTR-1 cannot be filed yet', c.stop); return; } } }
      const sg = reg.b.signatory || {}, who = [sg.fname, sg.mname, sg.lname].filter(Boolean).join(' ') || reg.a.legal;
      UI.modal({ title: 'File ' + name + ' for ' + fpLabel(fp), body: '<div class="field">' + UI.check('flDecl', 'I / We hereby solemnly affirm and declare that the information given herein above is true and correct to the best of my / our knowledge and belief and nothing has been concealed there from.', false) + '</div>' +
        UI.field('Authorised Signatory', UI.select('flSig', [who + ' [' + (sg.ppan || reg.a.pan) + ']'], who + ' [' + (sg.ppan || reg.a.pan) + ']'), { req: true }) + '<div class="hint">Once filed, a return cannot be changed. On the real portal companies and LLPs file with a DSC; others may file with EVC (an OTP).</div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'File with DSC', cls: 'outline', onClick: () => { UI.toast('The practice has no DSC: file with EVC'); return false; } }, { label: 'File with EVC', cls: 'green', onClick: (bg) => {
          if (!UI.val('flDecl', bg)) { UI.toast('Tick the declaration to file'); return false; }
          otp('File with EVC', 'Enter the OTP sent to the mobile number and email of the authorised signatory.', () => {
            const x = load(), k = retKey(reg.gstin, fp, which), y = x.gst.rets[k] || {}; y.status = 'Filed'; y.arn = newArn(homeOf(reg)); y.filedAt = Date.now(); x.gst.rets[k] = y; save(x);
            UI.modal({ title: name + ' filed', body: '<p>' + name + ' of GSTIN ' + esc(reg.gstin) + ' for the period ' + esc(fpLabel(fp)) + ' has been successfully filed. The Acknowledgment Reference Number is</p><p class="trn-num" id="trRetArn">' + esc(y.arn) + '</p><p>The status of the return is now <b>Filed</b>.</p>', buttons: [{ label: 'OK', cls: 'green', onClick: () => go({ tab: 'gstret', g: reg.gstin, fp }) }] });
          });
        } }] });
    }
  };

  // ---------------------------------------------------------- GSTR-3B
  const C5 = [['txval', 'Total Taxable value'], ['iamt', 'Integrated Tax'], ['camt', 'Central Tax'], ['samt', 'State / UT Tax'], ['csamt', 'Cess']], C4 = C5.slice(1);
  /* The tables of GSTR-3B: rows [key, label, the columns that are open ('' = all)] over the columns of the table */
  const G3 = [
    { id: 't31', t: '3.1 Tax on outward and reverse charge inward supplies', cols: C5, rows: [['a', '(a) Outward taxable supplies (other than zero rated, nil rated and exempted)', ''], ['b', '(b) Outward taxable supplies (zero rated)', 'txval,iamt,csamt'], ['c', '(c) Other outward supplies (Nil rated, exempted)', 'txval'], ['d', '(d) Inward supplies (liable to reverse charge)', ''], ['e', '(e) Non-GST outward supplies', 'txval']] },
    { id: 't311', t: '3.1.1 Supplies notified under section 9(5) of the CGST Act, 2017', cols: C5, rows: [['i', '(i) Taxable supplies on which electronic commerce operator pays tax u/s 9(5)', ''], ['ii', '(ii) Taxable supplies made by registered person through electronic commerce operator, on which electronic commerce operator is required to pay tax u/s 9(5)', 'txval']] },
    { id: 't32', t: '3.2 Inter-state supplies', pos: [['unreg', 'Supplies made to Unregistered Persons'], ['comp', 'Supplies made to Composition Taxable Persons'], ['uin', 'Supplies made to UIN holders']] },
    { id: 't4', t: '4. Eligible ITC', cols: C4, rows: [['h1', '(A) ITC Available (whether in full or part)', '-'], ['a1', '(1) Import of goods', 'iamt,csamt'], ['a2', '(2) Import of services', 'iamt,csamt'], ['a3', '(3) Inward supplies liable to reverse charge (other than 1 & 2 above)', ''], ['a4', '(4) Inward supplies from ISD', ''], ['a5', '(5) All other ITC', ''],
      ['h2', '(B) ITC Reversed', '-'], ['b1', '(1) As per rules 38, 42 & 43 of CGST Rules and section 17(5)', ''], ['b2', '(2) Others', ''], ['c', '(C) Net ITC available (A) - (B)', '='], ['h3', '(D) Other Details', '-'], ['d1', '(1) ITC reclaimed which was reversed under Table 4(B)(2) in earlier tax period', ''], ['d2', '(2) Ineligible ITC under section 16(4) & ITC restricted due to PoS rules', '']] },
    { id: 't5', t: '5. Exempt, nil and Non GST inward supplies', cols: [['inter', 'Inter-State supplies'], ['intra', 'Intra-State supplies']], rows: [['comp', 'From a supplier under composition scheme, Exempt and Nil rated supply', ''], ['nongst', 'Non GST supply', '']] },
    { id: 't51', t: '5.1 Interest and Late fee', cols: C4, rows: [['intr', 'Interest', ''], ['fee', 'Late fee', 'camt,samt']] }];
  const blank3 = () => ({ status: 'Not Filed', t31: {}, t311: {}, t32: { unreg: [], comp: [], uin: [] }, t4: {}, t5: {}, t51: {} });
  /* What the portal draws from the GSTR-1 of the period: 3.1(a) taxable supplies, (b) zero rated, (c) nil rated and
     exempt, (e) non-GST, and 3.2 the inter-State supplies to unregistered persons by place of supply. A supply
     that attracts reverse charge (table 4B, and its notes) is no tax of the supplier: the recipient pays it, so
     its value goes with 3.1(c) and its tax nowhere. */
  function sys3(d, reg, fp) {
    const r1 = ret1(d, reg.gstin, fp), a = zero4(), b = zero4(), un = new Map(), home = homeOf(reg); let nil = 0, ng = 0, rcv = 0;
    G1.forEach(s => { if (s.plain || s.grid || s.flat && s.own || s.info) return; (r1.secs[s.id] || []).forEach(rec => { const t = recTotal(s, rec), sign = (rec.ntty === 'C' ? -1 : 1) * (s.id === 'atadj' ? -1 : 1), zr = s.id === 'exp' || /^SEW/.test(rec.inv_typ || '') || /^EXP/.test(rec.typ || '');
      if (rec.rchrg && !zr) { rcv = r2(rcv + sign * t.txval); return; }
      add4(zr ? b : a, t, sign); if (!zr && ['b2cl', 'b2cs', 'cdnur'].includes(s.id) && rec.pos && String(rec.pos) !== home) { const o = un.get(rec.pos) || { pos: rec.pos, txval: 0, iamt: 0 }; o.txval = r2(o.txval + sign * t.txval); o.iamt = r2(o.iamt + sign * t.iamt); un.set(rec.pos, o); } }); });
    NIL_ROWS.forEach(row => { const x = (r1.secs.nil || {})[row[0]] || {}; nil += num(x.nil) + num(x.expt); ng += num(x.ngsup); });
    nil = r2(nil + Math.max(0, rcv));
    // (and from GSTR-1A of the period, once it is filed: what it adds, amends and takes away: traingstx.js)
    { const r1a = d.gst.rets[retKey(reg.gstin, fp, '1A')]; if (r1a && r1a.status === 'Filed' && Training.GstX && Training.GstX.into3B) Training.GstX.into3B(r1a, home, a, un); }
    return { a, b, nil, ng, unreg: Array.from(un.values()).filter(o => o.txval > 0) };
  }
  // Table 3.2 is auto-populated from GSTR-1 (and GSTR-1A, IFF) and cannot be edited from the November 2025 period on
  const lock32 = (fp) => fpOrd(fp) >= 202511;
  function ret3(d, g, fp) {
    const r = Object.assign(blank3(), d.gst.rets[retKey(g, fp, '3B')]); r.t32 = Object.assign({ unreg: [], comp: [], uin: [] }, r.t32);
    if (lock32(fp) && r.status !== 'Filed') { const reg = regByGstin(d, g); if (reg) r.t32 = { unreg: sys3(d, reg, fp).unreg, comp: [], uin: [] }; }
    return r;
  }
  const cellOf = (r, t, row, col) => num(((r[t] || {})[row] || {})[col]);
  const netItc = (r) => { const o = {}; TAXK.forEach(k => { o[k] = r2(['a1', 'a2', 'a3', 'a4', 'a5'].reduce((s, x) => s + cellOf(r, 't4', x, k), 0) - cellOf(r, 't4', 'b1', k) - cellOf(r, 't4', 'b2', k)); }); return o; };
  // The ledgers carried in from the GSTR-3B filed for the last period before this one: the credit left over, and the cash
  const MINOR = ['tax', 'intr', 'fee'], MINOR_L = { tax: 'Tax', intr: 'Interest', fee: 'Late fee' };
  const cashZero = () => { const o = {}; TAXK.forEach(k => { o[k] = { tax: 0, intr: 0, fee: 0 }; }); return o; };
  const cashAdd = (a, b, sign) => { TAXK.forEach(k => MINOR.forEach(m => { a[k][m] = r2(num(a[k][m]) + (sign || 1) * num(((b || {})[k] || {})[m])); })); return a; };
  const cashSum = (a) => r2(TAXK.reduce((s, k) => s + MINOR.reduce((t, m) => t + num((a[k] || {})[m]), 0), 0));
  // (all: with the credit left when the composition scheme was joined, which lapses: section 18(4))
  function openingLedgers(d, g, fp, all) {
    let best = null;
    Object.keys(d.gst.rets).forEach(k => { const m = /^(.+)\.(\d{6})\.3B$/.exec(k); if (!m || m[1] !== g) return; const r = d.gst.rets[k]; if (r.status === 'Filed' && r.pay && fpOrd(m[2]) < fpOrd(fp) && (!best || fpOrd(m[2]) > best[0])) best = [fpOrd(m[2]), r.pay, r.filedAt]; });
    const credit = Object.assign({ iamt: 0, camt: 0, samt: 0, csamt: 0 }, best && best[1].closing), own = regByGstin(d, g) || {}, claim = own.itc01;
    if (!all && own.cmp02 && best) { const t = new Date(U.dateMs(own.cmp02.date)), ord = t.getFullYear() * 100 + t.getMonth() + 1; if (best[0] < ord && fpOrd(fp) >= ord) TAXK.forEach(k => { credit[k] = 0; }); }
    // The credit of Form GST ITC-01 (trainitc.js), until a GSTR-3B filed after it has carried it on
    if (claim) { const t = new Date(U.dateMs(claim.date)); if (fpOrd(fp) >= t.getFullYear() * 100 + t.getMonth() + 1 && (!best || num(best[2]) < num(claim.at))) TAXK.forEach(k => { credit[k] = r2(num(credit[k]) + num(claim.credit[k])); }); }
    const cash = cashAdd(cashZero(), best && best[1].cashClosing);
    /* What the other forms put into the ledgers or took out of them since that return was offset (a refund of the cash balance,
       tax paid from the credit by Form GST DRC-03, tax deducted or collected at source by another GSTIN: traingstf.js). */
    const since = best ? num(best[1].paidAt) || num(best[2]) : 0;
    (Training.ledgerMoves ? Training.ledgerMoves(d, g) : []).forEach(m => { if (!m.chain || m.at <= since) return; if (m.cash) cashAdd(cash, m.cash, m.cr ? 1 : -1); if (m.credit) TAXK.forEach(k => { credit[k] = r2(num(credit[k]) + (m.cr ? 1 : -1) * num(m.credit[k])); }); });
    return { credit, cash };
  }
  const openingCredit = (d, g, fp) => openingLedgers(d, g, fp).credit;
  // What is in the electronic cash ledger for a return: what was carried in and the challans paid for it
  const cashLedger = (r, opening) => (r.challans || []).reduce((a, c) => cashAdd(a, c.amt), cashAdd(cashZero(), opening));
  /* Interest and late fee, worked out by the system as the portal does. A GSTR-3B is due on the 20th of the next
     month. Filed after that: late fee of ₹25 a day of Central Tax and ₹25 of State / UT Tax (₹10 and ₹10 for a nil
     return), at most ₹5,000 each (₹250 each for a nil return); and interest at 18% a year on the tax paid in cash,
     for the days of delay. From the January 2026 period the cash that lay in the electronic cash ledger from the due
     date to the day of payment (its minimum balance: held) bears no interest (proviso to rule 88B(1)); the figure
     of table 5.1 is the least payable and cannot be lowered. at = the day of filing (today while not filed). */
  function lateOf(r, fp, cashTax, at, held) {
    const due = new Date(+fp.slice(2), +fp.slice(0, 2), 20).getTime(), day = new Date(at || Date.now()).setHours(0, 0, 0, 0), days = Math.max(0, Math.round((day - due) / 86400000));
    const intr = { iamt: 0, camt: 0, samt: 0, csamt: 0 }, fee = { iamt: 0, camt: 0, samt: 0, csamt: 0 };
    const nil = !['a', 'b', 'c', 'd', 'e'].some(x => cellOf(r, 't31', x, 'txval') > 0) && !TAXK.some(k => num(cashTax[k]) > 0);
    if (days > 0) { const f = Math.min(nil ? 250 : 5000, (nil ? 10 : 25) * days); fee.camt = f; fee.samt = f; TAXK.forEach(k => { intr[k] = Math.round(Math.max(0, num(cashTax[k]) - num((held || {})[k])) * 0.18 * days / 365); }); }
    return { days, due, nil, intr, fee };
  }
  // Which credit may pay which tax: Integrated Tax credit any of the three; Central and State / UT Tax credit their own and Integrated Tax; Cess credit Cess
  const mayUse = (head, credit) => head === 'csamt' || credit === 'csamt' ? head === credit : !((head === 'camt' && credit === 'samt') || (head === 'samt' && credit === 'camt'));
  /* What is wrong with a utilisation of credit the filer typed (u[tax head][credit head]), '' when it is allowed:
     section 49 and rule 88A. */
  function utilError(u, liab, avail) {
    const v = (k, c) => num(((u || {})[k] || {})[c]), usedOf = (c) => r2(TAXK.reduce((s, k) => s + v(k, c), 0)), paidOf = (k) => r2(TAXK.reduce((s, c) => s + v(k, c), 0));
    for (const k of TAXK) for (const c of TAXK) { if (v(k, c) < 0) return 'An amount cannot be negative'; if (v(k, c) > 0 && !mayUse(k, c)) return TAXL[c] + ' credit cannot be used to pay ' + TAXL[k]; }
    for (const k of TAXK) if (paidOf(k) > num(liab[k]) + 0.005) return 'The credit set against ' + TAXL[k] + ' (' + money(paidOf(k)) + ') is more than the tax payable (' + money(liab[k]) + ')';
    for (const c of TAXK) if (usedOf(c) > num(avail[c]) + 0.005) return TAXL[c] + ' credit used (' + money(usedOf(c)) + ') is more than what the credit ledger has (' + money(avail[c]) + ')';
    const igstLeft = r2(num(avail.iamt) - usedOf('iamt'));
    if (igstLeft > 0.005 && usedOf('camt') + usedOf('samt') > 0.005) return 'Integrated Tax credit (' + money(igstLeft) + ' is left) has to be used up before Central Tax or State / UT Tax credit is used';
    for (const c of ['camt', 'samt']) if (v('iamt', c) > 0.005 && r2(num(liab[c]) - paidOf(c)) > 0.005) return TAXL[c] + ' credit pays ' + TAXL[c] + ' first; only what is left of it goes against Integrated Tax';
    return '';
  }
  /* Table 6.1. The tax payable of each head is set off by the input tax credit in the order of section 49 and rule
     88A: Integrated Tax credit first, against Integrated Tax, then Central Tax, then State / UT Tax; Central Tax
     credit against Central Tax, then Integrated Tax; State / UT Tax credit against State / UT Tax, then Integrated
     Tax; Cess credit against Cess only. That is the system's suggestion (sys); a utilisation the filer typed (r.util)
     takes its place when it is allowed. Tax under reverse charge is paid in cash, as are interest and the late fee.
     ctx = { fp, at }: with it the interest and the late fee are worked out by the system (lateOf); without it they
     are what table 5.1 holds. need = what the cash ledger has to pay, head by head: tax, interest, late fee. */
  function payment(r, opening, ctx) {
    const liab = {}, rc = {}, itc = netItc(r), avail = {}, sys = {}, cash = {};
    TAXK.forEach(k => { liab[k] = r2(cellOf(r, 't31', 'a', k) + cellOf(r, 't31', 'b', k) + cellOf(r, 't311', 'i', k)); rc[k] = cellOf(r, 't31', 'd', k); avail[k] = r2(Math.max(0, num((opening || {})[k]) + itc[k])); sys[k] = { iamt: 0, camt: 0, samt: 0, csamt: 0 }; });
    const left = Object.assign({}, liab), bal = Object.assign({}, avail);
    const use = (credit, head) => { const a = r2(Math.min(bal[credit], left[head])); if (a > 0) { sys[head][credit] = r2(sys[head][credit] + a); bal[credit] = r2(bal[credit] - a); left[head] = r2(left[head] - a); } };
    use('iamt', 'iamt'); use('iamt', 'camt'); use('iamt', 'samt'); use('camt', 'camt'); use('camt', 'iamt'); use('samt', 'samt'); use('samt', 'iamt'); use('csamt', 'csamt');
    const manual = !!r.util && !utilError(r.util, liab, avail), used = {};
    TAXK.forEach(k => { used[k] = {}; TAXK.forEach(c => { used[k][c] = manual ? r2(num((r.util[k] || {})[c])) : sys[k][c]; }); });
    const closing = {};
    TAXK.forEach(k => { cash[k] = r2(liab[k] - TAXK.reduce((s, c) => s + used[k][c], 0)); closing[k] = r2(avail[k] - TAXK.reduce((s, h) => s + used[h][k], 0)); });
    const cashTax = {}; TAXK.forEach(k => { cashTax[k] = r2(cash[k] + rc[k]); });
    // The cash already in the ledger on the due date: what was carried in and the challans paid by then
    const held = {}; if (ctx) { const end = new Date(+ctx.fp.slice(2), +ctx.fp.slice(0, 2), 21).getTime(); TAXK.forEach(k => { held[k] = fpOrd(ctx.fp) >= 202601 ? r2(num(((ctx.cash || {})[k] || {}).tax) + (r.challans || []).filter(c => c.at < end).reduce((s, c) => s + num(((c.amt || {})[k] || {}).tax), 0)) : 0; }); }
    const late = ctx ? lateOf(r, ctx.fp, cashTax, ctx.at, held) : null, intr = {}, fee = {}, need = cashZero();
    TAXK.forEach(k => { intr[k] = late ? late.intr[k] : cellOf(r, 't51', 'intr', k); fee[k] = late ? late.fee[k] : cellOf(r, 't51', 'fee', k); need[k] = { tax: cashTax[k], intr: intr[k], fee: fee[k] }; });
    return { liab, rc, itc, avail, used, sys, manual, cash, intr, fee, closing, need, held, total: cashSum(need), days: late ? late.days : 0, due: late ? late.due : 0, nil: late ? late.nil : false };
  }
  /* A return is filed in its turn, as the portal holds it: GSTR-1 and GSTR-3B of every earlier month since the
     registration took effect are filed first, and GSTR-3B of a month after its GSTR-1. '' when this one may be filed. */
  // (comp: the periods under the composition scheme, in place of those outside it)
  function periodsBefore(reg, fp, comp) {
    const ms = U.dateMs(bizOf(reg).liability || bizOf(reg).commencement), out = []; if (!ms) return out;
    for (let d = new Date(new Date(ms).getFullYear(), new Date(ms).getMonth(), 1); fpOrd(fpOf(d.getMonth(), d.getFullYear())) < fpOrd(fp) && out.length < 240; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) out.push(fpOf(d.getMonth(), d.getFullYear()));
    return out.filter(f => inMonth(reg, f, comp) && (!isCancelled(reg) || fpOrd(f) <= cancelOrd(reg)));
  }
  function orderError(d, reg, fp, which) {
    const filed = (f, w) => (d.gst.rets[retKey(reg.gstin, f, w)] || {}).status === 'Filed', name = which === '1' ? 'GSTR-1' : 'GSTR-3B';
    if (barred(fp, which)) return name + ' of ' + fpLabel(fp) + ' was due more than three years ago: a return cannot be filed after three years from its due date. On the real portal the only way is an Application for Unbarring Returns (Services > Returns), which the officer decides.';
    for (const f of periodsBefore(reg, fp)) for (const w of ['1', '3B']) if (!filed(f, w) && !barred(f, w)) return (w === '1' ? 'GSTR-1' : 'GSTR-3B') + ' of ' + fpLabel(f) + ' is not filed. Returns are filed in the order of their periods: ' + name + ' of ' + fpLabel(fp) + ' can be filed after GSTR-1 and GSTR-3B of every earlier month since the registration are filed (a month with no business is filed as a nil return).';
    if (which === '1' && !reg.bank) return 'The bank account of this registration is not furnished. Rule 10A: it is given within 30 days of the grant of registration or before the first GSTR-1 / IFF, whichever is earlier, and GSTR-1 cannot be filed without it. Open GST Registration and press Add Bank Account on the application.';
    if (which === '3B' && !filed(fp, '1')) return 'GSTR-1 of ' + fpLabel(fp) + ' is not filed. GSTR-3B of a month can be filed after its GSTR-1: the outward supplies are reported first.';
    return '';
  }
  const Ret3 = {
    put(g, fp, fn) { const x = load(), y = ret3(x, g, fp); fn(y); delete y.pay; y.paid = false; x.gst.rets[retKey(g, fp, '3B')] = y; save(x); return y; },
    open(p) {
      const d = load(), reg = regByGstin(d, p.g); if (!reg || !/^\d{6}$/.test(p.fp || '')) return Ret.dashboard({});
      { const pe = periodError(reg, p.fp); if (pe) { UI.alert('File Returns', pe); return Ret.dashboard({ g: p.g }); } }
      const g = p.g, fp = p.fp, r = ret3(d, g, fp), filed = r.status === 'Filed';
      if (p.sec === 'pay') return Ret3.pay(reg, fp);
      if (p.sec === 'offline') return Off.g3(reg, fp);
      const sec = G3.find(s => s.id === p.sec); if (sec) return Ret3.table(reg, fp, sec);
      const pm = filed && r.pay ? r.pay : payment(r, openingCredit(d, g, fp), { fp, cash: openingLedgers(d, g, fp).cash });
      const sumRow = (t, rows, cols) => cols.map(c => '<div>' + esc(c[1]) + '<br><b>' + money(rows.reduce((s, x) => s + cellOf(r, t, x, c[0]), 0)) + '</b></div>').join('');
      const tiles = [['t31', sumRow('t31', ['a', 'b', 'd'], C4)], ['t311', sumRow('t311', ['i'], C4)], ['t32', [['unreg', 'Unregistered'], ['comp', 'Composition'], ['uin', 'UIN holders']].map(x => '<div>' + x[1] + '<br><b>' + money(r.t32[x[0]].reduce((s, y) => s + num(y.iamt), 0)) + '</b></div>').join('')],
        ['t4', (() => { const n = netItc(r); return C4.map(c => '<div>' + esc(c[1]) + '<br><b>' + money(n[c[0]]) + '</b></div>').join(''); })()], ['t5', sumRow('t5', ['comp', 'nongst'], G3[4].cols)], ['t51', C4.map(c => '<div>' + esc(c[1]) + '<br><b>' + money(num(pm.intr[c[0]]) + num(pm.fee[c[0]])) + '</b></div>').join('')]];
      const root = frame('Training: GSTR-3B', 'gstret', Ret.head('3B', reg, fp, r) + (filed ? '' : orderNote(d, reg, fp, '3B')) + '<div class="trn-h" style="margin-top:14px">GSTR-3B - Monthly Return</div>' +
        '<div class="trn-tiles wide">' + tiles.map(t => '<button class="trn-tile sec" data-sec="' + t[0] + '"><div class="th">' + esc(G3.find(s => s.id === t[0]).t) + '</div><div class="tb row">' + t[1] + '</div></button>').join('') +
          '<button class="trn-tile sec" data-sec="pay"><div class="th">6.1 Payment of tax</div><div class="tb row"><div>Tax payable<br><b>' + money(TAXK.reduce((s, k) => s + pm.liab[k] + pm.rc[k], 0)) + '</b></div><div>Paid through ITC<br><b>' + money(TAXK.reduce((s, k) => s + pm.liab[k] - pm.cash[k], 0)) + '</b></div><div>To be paid in cash<br><b>' + money(pm.total) + '</b></div></div></button></div>' +
        '<div class="btnrow"><button class="btn outline" id="g3Back">Back</button><span style="margin-left:auto"></span>' + '<button class="btn outline" id="g3Off" title="Upload the JSON of the return, or download the return as a file">Prepare Offline</button>' + (filed ? '' : '<button class="btn outline" id="g3Sys" title="As the portal does: tables 3.1 and 3.2 from the GSTR-1 of the period">System generated GSTR-3B</button><button class="btn outline" id="g3Itc" title="Table 4 and 3.1(d) from the GSTR-2B of the period">ITC from GSTR-2B</button><button class="btn outline" id="g3Books" title="Training extra: the sales, purchases and expenses of this period in the books kept here">Fill from my books</button><button class="btn outline" id="g3Reset">Reset</button>') +
          '<button class="btn outline" id="g3Prev">Preview Draft GSTR-3B</button><button class="btn green" id="g3Pay">' + (filed ? 'View Payment of Tax' : 'Proceed to Payment') + '</button></div>', ['Dashboard', 'Returns', 'GSTR-3B']);
      $('#g3Back').onclick = () => go({ tab: 'gstret', g, fp });
      $$('[data-sec]', root).forEach(b => b.onclick = () => go({ tab: 'gstr3b', g, fp, sec: b.dataset.sec }));
      $('#g3Pay').onclick = () => { const oe = filed ? '' : orderError(load(), reg, fp, '3B'); if (oe) { UI.alert('GSTR-3B cannot be filed yet', oe); return; } go({ tab: 'gstr3b', g, fp, sec: 'pay' }); };
      $('#g3Off').onclick = () => go({ tab: 'gstr3b', g, fp, sec: 'offline' });
      $('#g3Prev').onclick = () => Print.show(Ret3.preview(reg, fp));
      if (filed) return;
      $('#g3Reset').onclick = () => UI.confirm('Reset GSTR-3B', 'Clear every table of GSTR-3B for ' + fpLabel(fp) + '?', () => { const x = load(); delete x.gst.rets[retKey(g, fp, '3B')]; save(x); go({ tab: 'gstr3b', g, fp }); }, 'Reset');
      $('#g3Sys').onclick = () => {
        const { a, b, nil, ng, unreg } = sys3(load(), reg, fp);
        if (!a.txval && !b.txval && !nil && !ng) { UI.alert('System generated GSTR-3B', 'GSTR-1 of ' + fpLabel(fp) + ' has no records to draw from. Enter GSTR-1 first (it is filed before GSTR-3B), or fill the tables by hand.'); return; }
        Ret3.put(g, fp, y => { y.t31 = Object.assign({}, y.t31, { a: { txval: Math.max(0, a.txval), iamt: Math.max(0, a.iamt), camt: Math.max(0, a.camt), samt: Math.max(0, a.samt), csamt: Math.max(0, a.csamt) }, b: { txval: b.txval, iamt: b.iamt, csamt: b.csamt }, c: { txval: r2(nil) }, e: { txval: r2(ng) } }); y.t32.unreg = unreg; });
        UI.toast('Tables 3.1 and 3.2 are filled from GSTR-1', 3500, 'ok'); go({ tab: 'gstr3b', g, fp });
      };
      $('#g3Itc').onclick = () => go({ tab: 'gst2', g, fp, v: '2B' });
      $('#g3Books').onclick = () => {
        // (the inward side follows the documents of the books less those removed in the credit ledger: trainledger.js)
        const per = GST.period(+fp.slice(0, 2) - 1, +fp.slice(2)), own = !GST.uploaded(per) && Training.Ledger ? Training.Ledger.claim(load(), g, fp) : null, j = GST.json.gstr3b(GST.books(per), g), sd = j.sup_details, four = (o) => ({ iamt: num(o.iamt), camt: num(o.camt), samt: num(o.samt), csamt: num(o.csamt) }), itc = (ty) => four(j.itc_elg.itc_avl.find(x => x.ty === ty) || {});
        if (!num(sd.osup_det.txval) && !num(sd.isup_rev.txval) && !num(sd.osup_nil_exmp.txval) && !TAXK.some(k => num(j.itc_elg.itc_net[k]))) { UI.alert('Fill from my books', 'The books of ' + (Store.company().name || 'this company') + ' have no sales, purchases or expenses dated in ' + fpLabel(fp) + '.'); return; }
        UI.confirm('Fill from my books', 'Put the sales, the purchases and the expenses of ' + fpLabel(fp) + ' in the books of ' + (Store.company().name || 'this company') + ' into tables 3.1, 3.2 and 4? They take the place of what is entered.', () => {
          Ret3.put(g, fp, y => { y.t31 = { a: Object.assign({ txval: num(sd.osup_det.txval) }, four(sd.osup_det)), b: { txval: num(sd.osup_zero.txval), iamt: num(sd.osup_zero.iamt), csamt: 0 }, c: { txval: num(sd.osup_nil_exmp.txval) }, d: Object.assign({ txval: num(sd.isup_rev.txval) }, four(sd.isup_rev)), e: { txval: num(sd.osup_nongst.txval) } };
            y.t32 = { unreg: j.inter_sup.unreg_details.map(u => ({ pos: u.pos, txval: num(u.txval), iamt: num(u.iamt) })), comp: [], uin: [] }; y.t4 = { a1: itc('IMPG'), a2: itc('IMPS'), a3: itc('ISRC'), a4: itc('ISD'), a5: itc('OTH') }; delete y.inw;
            if (own) { Object.assign(y.t4, own.t4); y.t31.d = own.d31; y.inw = { at: Date.now(), docs: own.docs }; } });
          go({ tab: 'gstr3b', g, fp });
        }, 'Fill');
      };
    },
    // 5.1: the interest and the late fee are worked out by the system from the due date and the tax paid in cash
    late(reg, fp) {
      const g = reg.gstin, d = load(), r = ret3(d, g, fp), filed = r.status === 'Filed', pm = filed && r.pay ? r.pay : payment(r, openingCredit(d, g, fp), { fp, cash: openingLedgers(d, g, fp).cash }), due = fmtD(new Date(+fp.slice(2), +fp.slice(0, 2), 20));
      frame('Training: GSTR-3B', 'gstret', card('5.1 Interest and Late fee', '<p>System computed, as on the portal: nothing is typed here.</p>' + kvs([['Due date of GSTR-3B for ' + esc(fpLabel(fp)), esc(due)], [filed ? 'Filed on' : 'If filed today', esc(fmtD(new Date(filed ? r.filedAt : Date.now())))], ['Days late', '<b>' + (pm.days || 0) + '</b>']]) +
        table(['Description', '#Integrated Tax (₹)', '#Central Tax (₹)', '#State / UT Tax (₹)', '#Cess (₹)'], [['Interest', pm.intr], ['Late fee', pm.fee]].map(x => '<tr><td class="left"><b>' + x[0] + '</b></td>' + TAXK.map(k => '<td class="num">' + money(x[1][k]) + '</td>').join('') + '</tr>'), 'g3Late') +
        '<div class="hint" style="margin-top:8px">Late fee: ₹25 of Central Tax and ₹25 of State / UT Tax for each day after the due date, at most ₹5,000 each; ₹10 and ₹10 a day, at most ₹250 each, for a nil return. Interest: 18% a year on the tax paid in cash (after the credit is used), for the days of delay. From the January 2026 period the cash that was lying in the electronic cash ledger from the due date till the payment is left out of it (the minimum balance; proviso to rule 88B(1)), and the interest the system puts in table 5.1 is the least payable: it can be raised, not lowered. Both are paid in cash with the return.</div>' +
        '<div class="btnrow"><button class="btn outline" id="t3Back">Back</button></div>'), ['Dashboard', 'Returns', 'GSTR-3B', '5.1 Interest and Late fee']);
      $('#t3Back').onclick = () => go({ tab: 'gstr3b', g, fp });
    },
    table(reg, fp, sec) {
      if (sec.id === 't51') return Ret3.late(reg, fp);
      const g = reg.gstin, r = ret3(load(), g, fp), filed = r.status === 'Filed', back = () => go({ tab: 'gstr3b', g, fp });
      const ro = filed || (!!sec.pos && lock32(fp));
      let inner;
      if (sec.pos) {
        const posSel = (v) => '<select data-k="pos">' + '<option value="">Select</option>' + U.STATES.map(s => '<option value="' + sc(s) + '"' + (sc(s) === String(v) ? ' selected' : '') + '>' + sc(s) + '-' + esc(U.stateName(s)) + '</option>').join('') + '</select>';
        const rowHtml = (x) => '<tr><td>' + posSel(x.pos) + '</td><td class="num"><input type="number" step="any" min="0" data-k="txval" value="' + (num(x.txval) || '') + '" style="width:150px;text-align:right"></td><td class="num"><input type="number" step="any" min="0" data-k="iamt" value="' + (num(x.iamt) || '') + '" style="width:150px;text-align:right"></td><td class="actions"><button class="btn sm red" data-rm>Remove</button></td></tr>';
        inner = sec.pos.map(grp => '<div class="trn-sub" style="margin:10px 0 6px">' + esc(grp[1]) + '</div><div class="tablewrap"><table class="list" data-grp="' + grp[0] + '"><thead><tr><th>Place of Supply (State / UT)</th><th class="num">Total Taxable value (₹)</th><th class="num">Amount of Integrated Tax (₹)</th><th></th></tr></thead><tbody>' + r.t32[grp[0]].map(rowHtml).join('') + '</tbody></table></div>' + (ro ? '' : '<div class="btnrow"><button class="btn sm outline" data-add="' + grp[0] + '">Add</button></div>')).join('') +
          (lock32(fp) ? '<div class="hint" id="t32Lock" style="margin-top:8px">From the November 2025 period table 3.2 is <b>auto-populated and cannot be edited</b>: it is what GSTR-1 (and GSTR-1A, IFF) of the period reports as inter-State supplies to unregistered persons, composition dealers and UIN holders. A wrong figure is corrected in GSTR-1A before GSTR-3B is filed, or in the GSTR-1 of a later period. In the practice it follows tables 5, 7 and 9B of the GSTR-1 entered for the period.</div>' : '');
        var wirePos = (root) => { const rm = () => $$('[data-rm]', root).forEach(b => b.onclick = () => b.closest('tr').remove()); rm(); $$('[data-add]', root).forEach(b => b.onclick = () => { $('table[data-grp="' + b.dataset.add + '"] tbody', root).insertAdjacentHTML('beforeend', rowHtml({})); rm(); }); };
      } else {
        inner = '<div class="tablewrap"><table class="list" id="g3Tab"><thead><tr><th>' + (sec.id === 't4' ? 'Details' : sec.id === 't5' ? 'Nature of supplies' : sec.id === 't51' ? 'Description' : 'Nature of Supplies') + '</th>' + sec.cols.map(c => '<th class="num">' + esc(c[1]) + ' (₹)</th>').join('') + '</tr></thead><tbody>' +
          sec.rows.map(row => row[2] === '-' ? '<tr><td class="left" colspan="' + (sec.cols.length + 1) + '"><b>' + esc(row[1]) + '</b></td></tr>' : '<tr><td class="left">' + (row[2] === '=' ? '<b>' + esc(row[1]) + '</b>' : esc(row[1])) + '</td>' + sec.cols.map(c => { const open = row[2] === '' || row[2].split(',').includes(c[0]);
            return '<td class="num">' + (row[2] === '=' ? '<b data-net="' + c[0] + '"></b>' : '<input type="number" step="any" min="0" data-cell="' + row[0] + '.' + c[0] + '" value="' + (cellOf(r, sec.id, row[0], c[0]) || '') + '"' + (open && !filed ? '' : ' disabled') + ' style="width:130px;text-align:right">') + '</td>'; }).join('') + '</tr>').join('') + '</tbody></table></div>';
      }
      const root = frame('Training: GSTR-3B', 'gstret', card(esc(sec.t), inner + '<div class="btnrow"><button class="btn outline" id="t3Back">Cancel</button><span style="margin-left:auto"></span>' + (ro ? '' : '<button class="btn green" id="t3Save">Confirm</button>') + '</div>'), ['Dashboard', 'Returns', 'GSTR-3B', sec.t]);
      $('#t3Back').onclick = back;
      if (sec.pos) { wirePos(root); if (ro) $$('input, select, [data-rm]', root).forEach(el => { if (el.closest('table')) el.disabled = true; }); }
      const read = () => { const o = {}; $$('[data-cell]', root).forEach(i => { const [a, b] = i.dataset.cell.split('.'); (o[a] = o[a] || {})[b] = r2(i.value); }); return o; };
      if (sec.id === 't4') { const net = () => { const n = netItc({ t4: read() }); $$('[data-net]', root).forEach(b => { b.textContent = money(n[b.dataset.net]); }); }; $$('[data-cell]', root).forEach(i => i.addEventListener('input', net)); net(); }
      if ($('#t3Save')) $('#t3Save').onclick = () => {
        if (sec.pos) {
          const out = {}; let bad = false;
          sec.pos.forEach(grp => { out[grp[0]] = $$('table[data-grp="' + grp[0] + '"] tbody tr', root).map(tr => ({ pos: $('[data-k=pos]', tr).value, txval: r2($('[data-k=txval]', tr).value), iamt: r2($('[data-k=iamt]', tr).value) })).filter(x => x.pos || x.txval || x.iamt); if (out[grp[0]].some(x => !x.pos)) bad = true; });
          if (bad) { UI.toast('Choose the place of supply of every line'); return; }
          const err = t3Error('t32', out, r, reg); if (err) { UI.toast(err, 10000); return; }
          Ret3.put(g, fp, y => { y.t32 = out; });
        } else { const v = read(), err = t3Error(sec.id, v, r, reg); if (err) { UI.toast(err, 10000); return; } Ret3.put(g, fp, y => { y[sec.id] = v; }); }
        UI.toast('Saved'); back();
      };
    },
    /* Table 6.1 and what goes with it on the portal: the ledgers, the interest and late fee the system works out, the
       utilisation of credit (the system's, or typed over), the challan for what is to be paid in cash, the offset of
       the liability, and then the filing. */
    pay(reg, fp) {
      const g = reg.gstin, d = load(), r = ret3(d, g, fp), filed = r.status === 'Filed', open = openingLedgers(d, g, fp);
      const pm = filed && r.pay ? r.pay : payment(r, open.credit, { fp, cash: open.cash }), ledger = cashLedger(r, open.cash);
      const short = cashZero(); TAXK.forEach(k => MINOR.forEach(m => { short[k][m] = r2(Math.max(0, num(pm.need[k][m]) - num(ledger[k][m]))); }));
      const shortSum = cashSum(short), done = !!r.paid || filed;
      const cell = (k, c) => !mayUse(k, c) ? '<td class="num">-</td>' : '<td class="num">' + (done ? money(pm.used[k][c]) : '<input type="number" step="any" min="0" data-u="' + k + '.' + c + '" value="' + (pm.used[k][c] || '') + '" style="width:110px;text-align:right">') + '</td>';
      const line = (k) => '<tr><td class="left"><b>' + TAXL[k] + '</b></td><td class="num">' + money(pm.liab[k]) + '</td>' + TAXK.map(c => cell(k, c)).join('') + '<td class="num"><b data-cash="' + k + '">' + money(pm.cash[k]) + '</b></td><td class="num">' + money(pm.intr[k]) + '</td><td class="num">' + money(pm.fee[k]) + '</td></tr>';
      const dueTxt = fmtD(new Date(+fp.slice(2), +fp.slice(0, 2), 20));
      /* Tax Liability Breakup, As Applicable: the tax of documents dated in earlier periods and reported in the GSTR-1
         of this one, period by period (auto-populated by the portal from the January 2026 period, for the interest). */
      const first = new Date(+fp.slice(2), +fp.slice(0, 2) - 1, 1).getTime(), old = new Map();
      ['b2b', 'b2cl', 'exp', 'cdnr', 'cdnur'].forEach(id => (ret1(d, g, fp).secs[id] || []).forEach(rec => { const ms = U.dateMs(rec.idt || rec.nt_dt); if (!ms || ms >= first) return; const dt = new Date(ms), k = fpOf(dt.getMonth(), dt.getFullYear()), o = old.get(k) || zero4(); add4(o, recTotal(secOf(id), rec), rec.ntty === 'C' ? -1 : 1); old.set(k, o); }));
      const breakup = old.size ? '<div class="trn-sub" style="margin-top:12px">Tax Liability Breakup, As Applicable</div>' + table(['Period', '#Integrated Tax (₹)', '#Central Tax (₹)', '#State / UT Tax (₹)', '#Cess (₹)'], Array.from(old.keys()).sort((x, y) => fpOrd(x) - fpOrd(y)).map(k => '<tr><td class="left">' + esc(fpLabel(k)) + '</td>' + TAXK.map(h => '<td class="num">' + money(old.get(k)[h]) + '</td>').join('') + '</tr>'), 'p3Breakup') +
        '<div class="hint">Documents of earlier periods reported in the GSTR-1 of ' + esc(fpLabel(fp)) + '. From the January 2026 period the portal fills this breakup from the dates of the documents and works out interest on each period\'s tax from that period\'s due date; the figures can be raised, not lowered. The practice shows the breakup and does not add its interest to table 5.1.</div>' : '';
      const root = frame('Training: GSTR-3B', 'gstret', Ret.head('3B', reg, fp, r) + card('6.1 Payment of tax',
        '<div class="trn-sub">Electronic credit ledger</div>' + table(['', '#Integrated Tax (₹)', '#Central Tax (₹)', '#State / UT Tax (₹)', '#Cess (₹)', '#Total (₹)'], [
          '<tr><td class="left">Brought forward</td>' + TAXK.map(k => '<td class="num">' + money(open.credit[k]) + '</td>').join('') + '<td class="num">' + money(TAXK.reduce((s, k) => s + num(open.credit[k]), 0)) + '</td></tr>',
          '<tr><td class="left">Net ITC of this period (table 4C)</td>' + TAXK.map(k => '<td class="num">' + money(pm.itc[k]) + '</td>').join('') + '<td class="num">' + money(TAXK.reduce((s, k) => s + pm.itc[k], 0)) + '</td></tr>',
          '<tr class="total"><td class="left">Available</td>' + TAXK.map(k => '<td class="num">' + money(pm.avail[k]) + '</td>').join('') + '<td class="num">' + money(TAXK.reduce((s, k) => s + pm.avail[k], 0)) + '</td></tr>']) +
        '<div class="trn-sub" style="margin-top:12px">Electronic cash ledger</div>' + table(['', '#Integrated Tax (₹)', '#Central Tax (₹)', '#State / UT Tax (₹)', '#Cess (₹)', '#Total (₹)'], MINOR.map(m => '<tr><td class="left">' + MINOR_L[m] + '</td>' + TAXK.map(k => '<td class="num">' + money(ledger[k][m]) + '</td>').join('') + '<td class="num">' + money(TAXK.reduce((s, k) => s + ledger[k][m], 0)) + '</td></tr>')
          .concat(['<tr class="total"><td class="left">Balance</td><td class="num" colspan="4"></td><td class="num" id="p3Cash">' + money(cashSum(ledger)) + '</td></tr>'])) +
        '<div class="hint" id="p3Late" style="margin:8px 0">' + (pm.days > 0 ? 'System computed: the return was due on ' + esc(dueTxt) + ' and is ' + pm.days + ' day' + (pm.days === 1 ? '' : 's') + ' late. Late fee ' + (pm.nil ? '₹10 + ₹10 a day (a nil return), at most ₹250 each' : '₹25 of Central Tax + ₹25 of State / UT Tax a day, at most ₹5,000 each') + '; interest at 18% a year on the tax paid in cash for ' + pm.days + ' day' + (pm.days === 1 ? '' : 's') + (TAXK.some(k => num((pm.held || {})[k]) > 0) ? ', less the cash that was in the ledger since the due date (' + money(TAXK.reduce((t, k) => t + num(pm.held[k]), 0)) + ')' : '') + '.' : 'The return is within its due date (' + esc(dueTxt) + '): no interest and no late fee.') + '</div>' +
        '<div class="trn-sub" style="margin-top:12px">Other than reverse charge</div>' + '<div class="tablewrap"><table class="list" id="p3Tab"><thead><tr><th rowspan="2">Description</th><th class="num" rowspan="2">Tax payable (₹)</th><th colspan="4" style="text-align:center">Paid through ITC</th><th class="num" rowspan="2">Tax paid in cash (₹)</th><th class="num" rowspan="2">Interest paid in cash (₹)</th><th class="num" rowspan="2">Late fee paid in cash (₹)</th></tr><tr><th class="num">Integrated Tax (₹)</th><th class="num">Central Tax (₹)</th><th class="num">State / UT Tax (₹)</th><th class="num">Cess (₹)</th></tr></thead><tbody>' + TAXK.map(line).join('') + '</tbody></table></div>' +
        (done ? '' : '<div class="hint">The credit under <b>Paid through ITC</b> is the system\'s suggestion; type over it to use the credit another way that the law allows' + (pm.manual ? ' (typed over now)' : '') + '. Integrated Tax credit is used up first; after it, Central Tax and State / UT Tax credit may go against Integrated Tax in any order (each pays its own tax first).</div>') + breakup +
        '<div class="trn-sub" style="margin-top:12px">Reverse charge (paid in cash)</div>' + table(['Description', '#Tax payable (₹)', '#Tax paid in cash (₹)'], TAXK.map(k => '<tr><td class="left"><b>' + TAXL[k] + '</b></td><td class="num">' + money(pm.rc[k]) + '</td><td class="num">' + money(pm.rc[k]) + '</td></tr>')) +
        ((r.challans || []).length ? '<div class="trn-sub" style="margin-top:12px">Challan history</div>' + table(['CPIN', 'Date', 'Mode', '#Amount (₹)', 'Status'], r.challans.map(c => '<tr><td><b>' + esc(c.cpin) + '</b></td><td>' + esc(fmtD(new Date(c.at))) + '</td><td>' + esc(c.mode) + '</td><td class="num">' + money(cashSum(c.amt)) + '</td><td><span class="pill ok">Paid</span></td></tr>'), 'p3Challans') : '') +
        '<div class="hint" id="p3Say" style="margin-top:8px">' + (filed ? 'Filed. Credit carried to the next period: ' + TAXK.map(k => TAXL[k] + ' ' + money(pm.closing[k])).join(', ') + '.'
          : done ? 'The liability is offset: ' + money(TAXK.reduce((s, k) => s + pm.liab[k] - pm.cash[k], 0)) + ' through credit and ' + money(pm.total) + ' in cash. Proceed to File.'
          : 'To be paid in cash: <b>' + money(pm.total) + '</b> (tax ' + money(TAXK.reduce((s, k) => s + pm.need[k].tax, 0)) + ', interest ' + money(TAXK.reduce((s, k) => s + pm.need[k].intr, 0)) + ', late fee ' + money(TAXK.reduce((s, k) => s + pm.need[k].fee, 0)) + ').' + (shortSum > 0 ? ' The cash ledger is short by <b>' + money(shortSum) + '</b>: create a challan for it.' : ' The ledgers cover it: offset the liability, then file.')) + '</div>' +
        '<div class="btnrow"><button class="btn outline" id="p3Back">Back</button><button class="btn outline" id="p3Led" title="Services > Ledgers: every challan and every debit of this GSTIN">Cash and Credit Ledgers</button><span style="margin-left:auto"></span>' + (filed ? '' : (done ? '' : (pm.manual ? '<button class="btn outline" id="p3Sys" title="Back to the utilisation the system suggests">System suggestion</button>' : '') + '<button class="btn blue" id="p3Challan">Create Challan</button><button class="btn outline" id="p3Post" title="Make Payment / Post Credit to Ledger: the credit and the cash are debited and the liability of the return is set off">Offset Liability</button>') + '<button class="btn green" id="p3File"' + (r.paid ? '' : ' disabled') + '>Proceed to File</button>') + '</div>'), ['Dashboard', 'Returns', 'GSTR-3B', 'Payment of tax']);
      $('#p3Back').onclick = () => go({ tab: 'gstr3b', g, fp }); $('#p3Led').onclick = () => go({ tab: 'gstled', g });
      const again = () => go({ tab: 'gstr3b', g, fp, sec: 'pay' });
      const keep = (fn) => { const x = load(), y = ret3(x, g, fp); fn(y); x.gst.rets[retKey(g, fp, '3B')] = y; save(x); };
      if ($('#p3File')) $('#p3File').onclick = () => Ret.file(reg, fp, '3B', 'GSTR-3B');
      if (done) return;
      // The utilisation as it is typed: the cash follows it; kept when it is allowed
      const typed = () => { const u = {}; TAXK.forEach(k => { u[k] = { iamt: 0, camt: 0, samt: 0, csamt: 0 }; }); $$('[data-u]', root).forEach(i => { const [k, c] = i.dataset.u.split('.'); u[k][c] = r2(i.value); }); return u; };
      const changed = (u) => TAXK.some(k => TAXK.some(c => Math.abs(u[k][c] - pm.sys[k][c]) > 0.005));
      $$('[data-u]', root).forEach(i => i.addEventListener('input', () => { const u = typed(); TAXK.forEach(k => { $('[data-cash="' + k + '"]', root).textContent = money(r2(pm.liab[k] - TAXK.reduce((s, c) => s + u[k][c], 0))); }); }));
      // Before a challan or the offset: what is typed has to be a utilisation the law allows
      const settle = () => { const u = typed(), err = utilError(u, pm.liab, pm.avail); if (err) { UI.toast(err, 10000); return false; } keep(y => { if (changed(u)) y.util = u; else delete y.util; }); return true; };
      if ($('#p3Sys')) $('#p3Sys').onclick = () => { keep(y => { delete y.util; }); again(); };
      $('#p3Challan').onclick = () => { if (!settle()) return; const x = load(), y = ret3(x, g, fp), p2 = payment(y, open.credit, { fp, cash: open.cash }), led = cashLedger(y, open.cash), sh = cashZero(); TAXK.forEach(k => MINOR.forEach(m => { sh[k][m] = r2(Math.max(0, num(p2.need[k][m]) - num(led[k][m]))); })); Ret3.challan(reg, fp, sh, again); };
      $('#p3Post').onclick = () => {
        if (!settle()) return;
        const x = load(), y = ret3(x, g, fp), p2 = payment(y, open.credit, { fp, cash: open.cash }), led = cashLedger(y, open.cash);
        const lack = TAXK.reduce((s, k) => s + MINOR.reduce((t, m) => t + Math.max(0, num(p2.need[k][m]) - num(led[k][m])), 0), 0);
        if (lack > 0.005) { UI.alert('Offset Liability', 'The electronic cash ledger is short by ' + money(r2(lack)) + ' for this return (tax, interest and late fee are each paid from their own head). Press Create Challan, pay it, and offset again.'); again(); return; }
        keep(z => { z.paid = true; z.pay = Object.assign({}, p2, { cashClosing: cashAdd(cashLedger(z, open.cash), p2.need, -1), paidAt: Date.now() }); });
        UI.toast('The liability is offset. Proceed to File.', 4000, 'ok'); again();
      };
    },
    /* Create Challan (Form GST PMT-06): the amounts head by head (tax, interest, fee), the mode of payment, the challan
       with its CPIN, and the payment, which puts the money in the electronic cash ledger. No money moves in the practice. */
    challan(reg, fp, short, done) {
      const HEADS = [['camt', 'CGST (0005)'], ['iamt', 'IGST (0008)'], ['csamt', 'CESS (0009)'], ['samt', 'SGST (0006)']], MODES = ['E-Payment (Net Banking / UPI / Cards)', 'Over the Counter', 'NEFT / RTGS'];
      const inp = (k, m) => '<td class="num"><input type="number" step="1" min="0" data-ch="' + k + '.' + m + '" value="' + (Math.ceil(num(short[k][m])) || '') + '" style="width:104px;text-align:right"></td>', dash = '<td class="num muted">0</td>';
      const bg = UI.modal({ title: 'Create Challan (Form GST PMT-06)', wide: true,
        body: kv3([['GSTIN', reg.gstin], ['Name', reg.a.legal], ['Reason for Challan', 'Monthly payment for the return of ' + fpLabel(fp)]]) +
          '<div class="trn-sub" style="margin:10px 0 6px">Details of Deposit (all amounts in ₹)</div><div class="tablewrap"><table class="list" id="chTab"><thead><tr><th></th><th class="num">Tax</th><th class="num">Interest</th><th class="num">Penalty</th><th class="num">Fees</th><th class="num">Other</th><th class="num">Total</th></tr></thead><tbody>' +
          HEADS.map(h => '<tr><td class="left"><b>' + h[1] + '</b></td>' + inp(h[0], 'tax') + inp(h[0], 'intr') + dash + inp(h[0], 'fee') + dash + '<td class="num"><b data-chrow="' + h[0] + '">0</b></td></tr>').join('') +
          '<tr class="total"><td class="left" colspan="6">Total Challan Amount</td><td class="num" id="chTotal">0</td></tr></tbody></table></div><div class="hint" id="chWords"></div>' +
          UI.field('Payment Modes', UI.select('chMode', MODES, MODES[0]), { req: true }) + '<div class="hint">The amounts are what the cash ledger is short of for this return, rounded up to the rupee; more can be deposited. Over the Counter takes up to ₹10,000 for a tax period. A challan is valid for 15 days. In the practice no money moves.</div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Generate Challan', cls: 'green', onClick: (bg) => {
          const amt = read(), total = cashSum(amt), mode = UI.val('chMode', bg);
          if ($$('[data-ch]', bg).some(i => num(i.value) < 0 || num(i.value) !== Math.floor(num(i.value)))) { UI.toast('A challan is in whole rupees, and no amount is negative'); return false; }
          if (!(total > 0)) { UI.toast('Enter the amount to deposit'); return false; }
          if (mode === 'Over the Counter' && total > 10000) { UI.toast('Over the Counter takes up to ₹10,000 for a tax period: choose E-Payment or NEFT / RTGS'); return false; }
          const cpin = String(new Date().getFullYear()).slice(2) + U.pad(new Date().getMonth() + 1) + reg.gstin.slice(0, 2) + digits(8), at = Date.now();
          bg.remove();
          UI.modal({ title: 'Challan generated', body: '<p>The challan is generated. Its <b>Common Portal Identification Number (CPIN)</b> is</p><p class="trn-num" id="chCpin">' + cpin + '</p>' + kv3([['Challan Generated on', fmtD(new Date(at))], ['Expiry Date', fmtD(new Date(at + 15 * 86400000))], ['Mode of Payment', mode], ['Total Challan Amount', money(total)]]) +
            '<p class="hint">On the real portal the payment is now made with the bank (net banking, UPI, a card; at the counter of a bank; or by NEFT / RTGS with the mandate form), and the bank\'s reference (CIN) comes back. Here, press Make Payment.</p>',
            buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Make Payment', cls: 'green', onClick: () => {
              const x = load(), y = ret3(x, reg.gstin, fp); y.challans = (y.challans || []).concat([{ cpin, cin: 'PRAC' + cpin + String(new Date().getFullYear()).slice(2) + digits(4), at, mode, amt }]); x.gst.rets[retKey(reg.gstin, fp, '3B')] = y; save(x);
              UI.toast('Challan ' + cpin + ' paid: ' + money(total) + ' is in the Electronic Cash Ledger (GST Ledgers)', 5000, 'ok'); done();
            } }] });
          return false;
        } }] });
      const read = () => { const a = cashZero(); $$('[data-ch]', bg).forEach(i => { const [k, m] = i.dataset.ch.split('.'); a[k][m] = r2(i.value); }); return a; };
      const sum = () => { const a = read(); HEADS.forEach(h => { $('[data-chrow="' + h[0] + '"]', bg).textContent = U.indianNumber(MINOR.reduce((s, m) => s + a[h[0]][m], 0)); }); const t = cashSum(a); $('#chTotal', bg).textContent = U.indianNumber(t); $('#chWords', bg).textContent = t > 0 && U.rupeesPaiseWords ? 'Total Challan Amount (In Words): ' + U.rupeesPaiseWords(t) : ''; };
      $$('[data-ch]', bg).forEach(i => i.addEventListener('input', sum)); sum();
    },
    preview(reg, fp) {
      const r = ret3(load(), reg.gstin, fp), td = (v, c) => '<td style="border:1px solid #999;padding:4px 6px' + (c ? ';text-align:right' : '') + '">' + v + '</td>';
      const tab = (sec) => '<div style="margin:10px 0 4px"><b>' + esc(sec.t) + '</b></div><table style="width:100%;border-collapse:collapse;font-size:9pt"><tr>' + td('') + sec.cols.map(c => td('<b>' + esc(c[1]) + '</b>', 1)).join('') + '</tr>' + sec.rows.map(row => row[2] === '-' ? '<tr>' + td('<b>' + esc(row[1]) + '</b>') + sec.cols.map(() => td('')).join('') + '</tr>' : '<tr>' + td(esc(row[1])) + sec.cols.map(c => td(U.indianNumber(row[2] === '=' ? netItc(r)[c[0]] : cellOf(r, sec.id, row[0], c[0])), 1)).join('') + '</tr>').join('') + '</table>';
      const body = '<div style="font-family:Arial,sans-serif;font-size:10pt;color:#111"><div style="text-align:center;border:2px solid #b00;color:#b00;padding:5px;font-weight:bold;margin-bottom:10px">TRAINING COPY: FOR TRAINING AND EDUCATIONAL PURPOSE ONLY. Made in BlitzBook for classroom practice; not an official document: nothing was filed or paid, and every number on it is a dummy number.</div><div style="text-align:center"><b>FORM GSTR-3B</b><br>[See rule 61(5)]</div>' +
        '<p>Year ' + esc(fyOfFp(fp)) + '   Period ' + esc(MONTHS[+fp.slice(0, 2) - 1]) + '<br>1. GSTIN ' + esc(reg.gstin) + '<br>2(a). Legal name of the registered person ' + esc(reg.a.legal) + '<br>Status: ' + esc(r.status) + (r.arn ? '   ARN ' + esc(r.arn) : '') + '</p>' + G3.filter(s => s.rows).map(tab).join('') + '</div>';
      return Print.page('GSTR-3B_' + reg.gstin + '_' + fp, Print.PAPERS.A4.css, '12mm 10mm', body);
    }
  };

  // ---------------------------------------------------------- Annual return: GSTR-9 and GSTR-9C
  /* Services > Returns > Annual Return on the GST portal: the financial year, then a tile for GSTR-9 (the annual
     return) and one for GSTR-9C (the reconciliation statement, self-certified since 2020-21). The tables are those of
     annual.js (Annual.FORMS, as the forms stand since the return of 2024-25). GSTR-9 is filled from what was practised:
     the GSTR-1 and GSTR-3B filed for the months of the year (annBase); everything can be typed over, table by table.
     Compute Liabilities works out the late fee; then the return is filed with its ARN. GSTR-9C opens once GSTR-9 of
     the year is filed and takes its figures from it. Kept with the returns: '<GSTIN>.A<year>.9' and '.9C'
     = { ovr: {cell: figure typed}, nil, reasons, docs, computedAt, changedAt, fee, status, arn, filedAt }. */
  const annKey = (g, fy, which) => g + '.A' + fy + '.' + which;
  const fyText = (fy) => fy + '-' + String(fy + 1).slice(2);
  const fyMonths = (fy) => [3, 4, 5, 6, 7, 8, 9, 10, 11, 0, 1, 2].map(m => fpOf(m, m >= 3 ? fy : fy + 1));
  const annDue = (fy) => new Date(fy + 1, 11, 31);
  const annRec = (d, g, fy, which) => Object.assign({ ovr: {}, status: 'Not Filed' }, d.gst.rets[annKey(g, fy, which)]);
  const RATE9 = { 5: 'C9A', 12: 'C9C', 18: 'C9E', 28: 'C9G', 3: 'C9I', 0.25: 'C9J', 0.1: 'C9K' };
  /* What the returns filed for the year come to, on the rows of GSTR-9 (and the rate-wise rows of GSTR-9C):
     { base: {cell: figure}, hsn: [the HSN summary of table 17], n1, n3: the GSTR-1 and GSTR-3B that are filed }. */
  function annBase(d, reg, fy) {
    const g = reg.gstin, base = {}, hsn = new Map(); let n1 = 0, n3 = 0;
    const put = (k, v) => { base[k] = r2(num(base[k]) + num(v)); }, add = (id, o, sign) => ['txval'].concat(TAXK).forEach(k => put(id + '.' + k, (sign || 1) * num(o[k])));
    const rate = (items, sign) => items.forEach(i => add(RATE9[num(i.rt)] || 'C9K1', i, sign));
    fyMonths(fy).forEach(fp => {
      const r1 = d.gst.rets[retKey(g, fp, '1')], r3 = d.gst.rets[retKey(g, fp, '3B')];
      if (r1 && r1.status === 'Filed') { n1++; const s = r1.secs || {}, tot = (id, rec) => recTotal(secOf(id), rec);
        (s.b2b || []).forEach(rec => { const id = rec.inv_typ === 'SEWP' ? '4D' : rec.inv_typ === 'SEWOP' ? '5B' : rec.inv_typ === 'DE' ? '4E' : rec.rchrg ? '5C' : '4B'; add(id, tot('b2b', rec)); if (id[0] === '4') rate(rec.itms || [], 1); });
        (s.b2cl || []).forEach(rec => { add('4A', tot('b2cl', rec)); rate(rec.itms || [], 1); });
        (s.b2cs || []).forEach(rec => { add('4A', rec); rate([rec], 1); });
        (s.exp || []).forEach(rec => { const w = rec.exp_typ === 'WOPAY'; add(w ? '5A' : '4C', tot('exp', rec)); if (!w) rate(rec.itms || [], 1); });
        (s.cdnr || []).forEach(rec => { add(rec.ntty === 'C' ? '4I' : '4J', tot('cdnr', rec)); rate(rec.itms || [], rec.ntty === 'C' ? -1 : 1); });
        // notes to unregistered buyers are taken off (or added to) the supplies themselves
        (s.cdnur || []).forEach(rec => { const sign = rec.ntty === 'C' ? -1 : 1, id = rec.typ === 'EXPWOP' ? '5A' : rec.typ === 'EXPWP' ? '4C' : '4A'; add(id, tot('cdnur', rec), sign); if (id[0] === '4') rate(rec.itms || [], sign); });
        (s.at || []).forEach(rec => add('4F', tot('at', rec))); (s.atadj || []).forEach(rec => add('4F', tot('atadj', rec), -1));
        NIL_ROWS.forEach(row => { const x = (s.nil || {})[row[0]] || {}; put('5E.txval', x.nil); put('5D.txval', x.expt); put('5F.txval', x.ngsup); });
        (s.hsn || []).forEach(h => { const k = [h.hsn_sc, h.uqc, num(h.rt)].join('|'), o = hsn.get(k) || { hsn: h.hsn_sc, desc: h.desc || '', uqc: h.uqc, rt: num(h.rt), qty: 0, txval: 0, iamt: 0, camt: 0, samt: 0, csamt: 0 }; ['qty', 'txval'].concat(TAXK).forEach(c => { o[c] = r2(o[c] + num(h[c])); }); hsn.set(k, o); });
      }
      if (r3 && r3.status === 'Filed') { n3++; const c = (t, row) => (r3[t] || {})[row] || {}, itc = (row) => c('t4', row);
        add('4G', c('t31', 'd'));
        TAXK.forEach(k => { put('6A.' + k, ['a1', 'a2', 'a3', 'a4', 'a5'].reduce((t, x) => t + num(itc(x)[k]), 0)); put('6E1.' + k, itc('a1')[k]); put('6F.' + k, itc('a2')[k]); put('6D.' + k, itc('a3')[k]); put('6G.' + k, itc('a4')[k]); put('6B1.' + k, itc('a5')[k]); put('7H.' + k, num(itc('b1')[k]) + num(itc('b2')[k])); });
        // table 9: what each tax was paid with, in cash and through the credit of each head
        const p = r3.pay; if (p) { const H = { iamt: '9I', camt: '9C', samt: '9S', csamt: '9X' }, C = { iamt: 'pi', camt: 'pc', samt: 'ps', csamt: 'px' };
          TAXK.forEach(k => { put(H[k] + '.cash', num(p.cash[k]) + num(p.rc[k])); TAXK.forEach(cr => put(H[k] + '.' + C[cr], ((p.used || {})[k] || {})[cr])); put('9N.pay', p.intr[k]); put('9N.cash', p.intr[k]); put('9L.pay', p.fee[k]); put('9L.cash', p.fee[k]); }); }
      }
    });
    return { base, hsn: Array.from(hsn.values()), n1, n3 };
  }
  /* The late fee of GSTR-9 (section 47(2) as notified from 2022-23): for each day after 31 December that follows the
     year, Rs 25 of Central and Rs 25 of State tax up to Rs 5 crore of turnover (at most 0.02% of the turnover each),
     Rs 50 + 50 up to Rs 20 crore (the same limit), Rs 100 + 100 above (at most 0.25% each). */
  function annFee(fy, turnover, at) {
    const days = Math.max(0, Math.round((new Date(at || Date.now()).setHours(0, 0, 0, 0) - annDue(fy).getTime()) / 86400000)), t = Math.max(0, num(turnover));
    const day = t <= 5e7 ? 25 : t <= 2e8 ? 50 : 100, cap = r2(t * (t <= 2e8 ? 0.0002 : 0.0025));
    return { days, fee: Math.min(day * days, Math.floor(cap)) };
  }
  // The months of the year that are over (and since the registration) whose GSTR-1 or GSTR-3B is not filed
  function annMissing(d, reg, fy) {
    const n = new Date(), cur = fpOf(n.getMonth(), n.getFullYear()), due = new Set(periodsBefore(reg, cur)), filed = (f, w) => (d.gst.rets[retKey(reg.gstin, f, w)] || {}).status === 'Filed';
    return fyMonths(fy).filter(f => due.has(f)).reduce((l, f) => l.concat(['1', '3B'].filter(w => !filed(f, w)).map(w => (w === '1' ? 'GSTR-1' : 'GSTR-3B') + ' of ' + fpLabel(f))), []);
  }
  const Ann = {
    cells(d, reg, fy) { const B = annBase(d, reg, fy), r9 = annRec(d, reg.gstin, fy, '9'), r9c = annRec(d, reg.gstin, fy, '9C'), base = Object.assign({}, B.base);
      if (r9.fee) { base['19C.pay'] = r9.fee; base['19S.pay'] = r9.fee; base['19C.paid'] = r9.fee; base['19S.paid'] = r9.fee; }
      // (the rows of table 9 are worked out by the form itself, so what the GSTR-3Bs paid goes in as figures given, not typed)
      const paid = {}; Object.keys(base).forEach(k => { if (/^9[ICSX]\.(cash|pc|ps|pi|px)$/.test(k)) paid[k] = base[k]; });
      const mine = r9.nil ? {} : Object.assign({}, r9.ovr, r9c.ovr), cells = Annual.compute(base, Object.assign({}, paid, mine));
      Object.keys(paid).forEach(k => { if (cells[k] && !cells[k].lock) { cells[k].def = paid[k]; if (!Object.prototype.hasOwnProperty.call(mine, k)) cells[k].typed = false; } });
      return { B, r9, r9c, cells }; },
    tableHtml(t, cells, ro) { const c = ro ? Object.keys(cells).reduce((o, k) => { o[k] = { value: cells[k].value, lock: true }; return o; }, {}) : cells; return '<div class="a9"><div class="tablewrap">' + Annual.tableHtml.call(Annual, t, c) + '</div></div>'; },
    put(g, fy, which, fn) { const x = load(), y = annRec(x, g, fy, which); fn(y); y.changedAt = Date.now(); x.gst.rets[annKey(g, fy, which)] = y; save(x); return y; },
    home(p) {
      p = p || {};
      const d = load(), regs = approved(d);
      if (!regs.length) { frame('Training: Annual Return', 'gstret', card('Annual Return', '<p>An annual return is filed under a GSTIN. Apply for a practice registration first; once it is approved its dummy GSTIN appears here.</p><div class="btnrow"><button class="btn green" id="trToReg">GST Registration</button></div>')); $('#trToReg').onclick = () => go({ tab: 'gstreg' }); return; }
      const g = regs.some(r => r.gstin === p.g) ? p.g : regs[0].gstin, reg = regByGstin(d, g), now = new Date(), cur = now.getFullYear() + (now.getMonth() >= 3 ? 0 : -1), fys = [0, 1, 2, 3].map(i => cur - i), fy = fys.includes(+p.fy) ? +p.fy : 0;
      if (fy && p.form === '9') return Ann.g9(reg, fy, p);
      if (fy && p.form === '9C') return Ann.g9c(reg, fy, p);
      const r9 = fy ? annRec(d, g, fy, '9') : {}, r9c = fy ? annRec(d, g, fy, '9C') : {};
      const tile = (name, form, r, which, extra) => '<div class="trn-tile"><div class="th">' + esc(name) + '<br><b>' + form + '</b></div><div class="tb">Status - <b>' + esc(r.status || 'Not Filed') + '</b>' + (r.arn ? '<br>ARN ' + esc(r.arn) : '') + '<br>Due Date - ' + esc(fmtD(annDue(fy))) + (extra ? '<br><span class="small muted">' + extra + '</span>' : '') + '</div><div class="tf"><button class="btn sm ' + (r.status === 'Filed' ? 'outline' : 'green') + '" data-form="' + which + '">' + (r.status === 'Filed' ? 'View' : which === '9' ? 'Prepare Online' : 'Prepare') + '</button></div></div>';
      const root = frame('Training: Annual Return', 'gstret', card('File Annual Returns',
        '<div class="hint" style="margin-bottom:10px"><b>*</b> indicates mandatory fields</div><div class="grid2">' + UI.field('GSTIN', UI.select('anG', regs.map(r => [r.gstin, r.gstin + '  ' + r.a.legal]), g), { req: true }) + UI.field('Financial Year', UI.select('anFy', fys.map(f => [f, fyText(f)]), fy || '', { blank: 'Select' }), { req: true }) + '</div>' +
        '<div class="btnrow"><button class="btn outline" id="anBack">Back to Returns Dashboard</button><span style="margin-left:auto"></span><button class="btn green" id="anGo">Search</button></div>') +
        (fy ? '<div class="trn-h" style="margin-top:14px">' + esc(reg.a.legal) + ' · ' + esc(g) + ' · Financial Year ' + esc(fyText(fy)) + '</div><div class="trn-tiles">' + tile('Annual Return', 'GSTR-9', r9, '9', 'Optional up to ₹2 crore of turnover in the year') + tile('Reconciliation Statement', 'GSTR-9C', r9c, '9C', 'For turnover above ₹5 crore; after GSTR-9 is filed') + '</div>'
          : '<div class="hint" id="anHint" style="margin-top:12px">Select the Financial Year and press Search: GSTR-9 (the annual return) and GSTR-9C (the reconciliation statement) of that year are shown.</div>'), ['Dashboard', 'Returns', 'Annual Return']);
      $('#anBack').onclick = () => go({ tab: 'gstret', g });
      $('#anG').onchange = () => go({ tab: 'gstann', g: UI.val('anG') });
      $('#anGo').onclick = () => { if (UI.val('anFy') === '') { UI.mark('anFy', true, root); UI.alert('File Annual Returns', 'Select the Financial Year.'); return; } go({ tab: 'gstann', g: UI.val('anG'), fy: UI.val('anFy') }); };
      $$('[data-form]', root).forEach(b => b.onclick = () => go({ tab: 'gstann', g, fy, form: b.dataset.form }));
    },
    head(reg, fy, r) { return card('', kvs([['GSTIN', '<b>' + esc(reg.gstin) + '</b>'], ['Legal Name', esc(reg.a.legal)], ['Trade Name', esc((reg.b.biz || {}).trade || '-')], ['Financial Year', esc(fyText(fy))], ['Status', '<span class="pill ' + (r.status === 'Filed' ? 'ok' : 'warn') + '">' + esc(r.status || 'Not Filed') + '</span>' + (r.arn ? '   ARN ' + esc(r.arn) + ' on ' + esc(fmtD(new Date(r.filedAt))) : '')], ['Due Date', esc(fmtD(annDue(fy)))]])); },
    // What stands in the way on the real portal for this year, said at the top; the practice goes on
    notes(d, reg, fy, form) {
      const out = [], over = Date.now() > new Date(fy + 1, 2, 31, 23, 59).getTime(), miss = annMissing(d, reg, fy);
      if (!over) out.push('The financial year ' + fyText(fy) + ' ends on 31 March ' + (fy + 1) + ': on the real portal its ' + form + ' opens only after that, and is due by ' + fmtD(annDue(fy)) + '. The practice lets you prepare it now, from the months filed so far.');
      if (miss.length) out.push('Not filed yet: ' + miss.slice(0, 4).join(', ') + (miss.length > 4 ? ' and ' + (miss.length - 4) + ' more' : '') + '. Every GSTR-1 and GSTR-3B of the year is filed before the annual return.');
      return { html: out.length ? '<div class="trn-ban" id="anNote">' + out.map(esc).join('<br>') + '</div>' : '', miss };
    },
    g9(reg, fy, p) {
      const d = load(), g = reg.gstin, X = Ann.cells(d, reg, fy), r = X.r9, cells = X.cells, filed = r.status === 'Filed', T9 = Annual.FORMS.gstr9.tables, any = X.B.n1 + X.B.n3 > 0;
      const back = () => go({ tab: 'gstann', g, fy });
      // The first question of the portal: a nil return, or not
      if (!filed && r.nil === undefined) {
        const root = frame('Training: GSTR-9', 'gstret', Ann.head(reg, fy, r) + card('GSTR-9 - Annual Return', '<p><b>Do you want to file Nil return?</b> <b>*</b></p><div class="btnrow" style="justify-content:flex-start"><label class="check"><input type="radio" name="anNil" value="Y"> Yes</label><label class="check"><input type="radio" name="anNil" value="N" checked> No</label></div>' +
          '<div class="hint" style="margin-top:8px">A nil GSTR-9 is for a year with <b>no</b> outward supply, no receipt of goods or services, no other liability to report, no credit claimed, no refund claimed, no demand order received and no late fee to pay.</div><div class="btnrow"><button class="btn outline" id="anBk">Back</button><span style="margin-left:auto"></span><button class="btn green" id="anNext">Next</button></div>'), ['Dashboard', 'Returns', 'Annual Return', 'GSTR-9']);
        $('#anBk').onclick = back;
        $('#anNext').onclick = () => { const nil = $('input[name=anNil]:checked', root).value === 'Y'; if (nil && any) { UI.alert('Nil GSTR-9', 'A nil annual return cannot be filed for ' + fyText(fy) + ': ' + X.B.n1 + ' GSTR-1 and ' + X.B.n3 + ' GSTR-3B are filed for the year under this GSTIN. Choose No.'); return; } Ann.put(g, fy, '9', y => { y.nil = nil; }); go({ tab: 'gstann', g, fy, form: '9' }); };
        return;
      }
      const at = T9.findIndex(t => t.no === p.t);
      if (p.t === '17') return Ann.hsn(reg, fy, X);
      if (at >= 0) return Ann.table(reg, fy, '9', T9[at], X);
      const N = Ann.notes(d, reg, fy, 'GSTR-9'), tx = (id) => money(cells[id + '.txval'].value), sumTax = (id) => money(TAXK.reduce((s, k) => s + cells[id + '.' + k].value, 0));
      const brief = { '4': 'Taxable ' + tx('4N') + '<br>Tax ' + sumTax('4N'), '5': 'Not taxable ' + tx('5M') + '<br>Total turnover ' + tx('5N'), '6': 'ITC availed ' + sumTax('6O'), '7': 'Reversed ' + sumTax('7I') + '<br>Net ITC ' + sumTax('7J'), '8': 'ITC as per GSTR-2B ' + sumTax('8A'), '9': 'Payable ' + money(['9I', '9C', '9S', '9X'].reduce((s, id) => s + cells[id + '.pay'].value, 0)) + '<br>Paid in cash ' + money(['9I', '9C', '9S', '9X'].reduce((s, id) => s + cells[id + '.cash'].value, 0)), '19': 'Late fee ' + money(cells['19C.pay'].value + cells['19S.pay'].value) };
      const tiles = T9.filter(t => t.no !== '19').map(t => [t.no, t.no + '. ' + t.title, brief[t.no] || '']).concat([['17', '17. HSN wise summary of outward supplies', X.B.hsn.length + ' line' + (X.B.hsn.length === 1 ? '' : 's') + ' from GSTR-1'], ['19', '19. Late fee payable and paid', brief['19']]]);
      const root = frame('Training: GSTR-9', 'gstret', Ann.head(reg, fy, r) + (filed ? '' : N.html) +
        '<div class="trn-h" style="margin-top:14px">GSTR-9 - Annual Return' + (r.nil ? ' (Nil)' : '') + '</div><div class="hint">' + (r.nil ? 'A nil return: every table is zero. Compute Liabilities, then Proceed to File.' : 'The tables are filled from the GSTR-1 and GSTR-3B filed for the year (' + X.B.n1 + ' and ' + X.B.n3 + '), as the portal fills them (its system computed GSTR-9). Open a table to check it and to type what the returns do not hold; a figure typed over is marked, and emptied it goes back. Then Compute Liabilities, and Proceed to File.') + '</div>' +
        '<div class="trn-tiles wide">' + tiles.map(t => '<button class="trn-tile sec" data-t="' + t[0] + '"><div class="th">' + esc(t[1]) + '</div><div class="tb">' + t[2] + '</div></button>').join('') + '</div>' +
        '<div class="hint">Optional for a year in which the turnover is up to ₹2 crore. Table 8A is the credit of GSTR-2B and is typed in the practice (no suppliers file here). Table 18 (HSN of inward supplies) is optional and is not practised. Additional liability found while preparing the return is paid through Form GST DRC-03, in cash.</div>' +
        '<div class="btnrow"><button class="btn outline" id="anBk">Back</button><span style="margin-left:auto"></span>' + (filed ? '' : '<button class="btn outline" id="anReset">Reset</button><button class="btn blue" id="anCompute">Compute Liabilities</button>') + '<button class="btn outline" id="anPrev">Preview Draft GSTR-9</button>' + (filed ? '' : '<button class="btn green" id="anFile">Proceed to File</button>') + '</div>', ['Dashboard', 'Returns', 'Annual Return', 'GSTR-9']);
      $('#anBk').onclick = back; $('#anPrev').onclick = () => Print.show(Ann.preview(reg, fy, '9'));
      $$('[data-t]', root).forEach(b => b.onclick = () => go({ tab: 'gstann', g, fy, form: '9', t: b.dataset.t }));
      if (filed) return;
      $('#anReset').onclick = () => UI.confirm('Reset GSTR-9', 'Clear everything typed in GSTR-9 of ' + fyText(fy) + '? The figures of the returns filed come back.', () => { const x = load(); delete x.gst.rets[annKey(g, fy, '9')]; save(x); go({ tab: 'gstann', g, fy, form: '9' }); }, 'Reset');
      $('#anCompute').onclick = () => { const f = annFee(fy, cells['5N.txval'].value); const x = load(), y = annRec(x, g, fy, '9'); y.fee = f.fee; y.feeDays = f.days; y.computedAt = Date.now(); x.gst.rets[annKey(g, fy, '9')] = y; save(x);
        UI.modal({ title: 'Compute Liabilities', body: '<p id="anFeeSay">' + (f.days > 0 ? 'GSTR-9 of ' + esc(fyText(fy)) + ' was due on ' + esc(fmtD(annDue(fy))) + ' and is <b>' + f.days + ' day' + (f.days === 1 ? '' : 's') + '</b> late. Late fee: <b>' + money(f.fee) + '</b> of Central Tax and <b>' + money(f.fee) + '</b> of State / UT Tax (table 19), paid from the electronic cash ledger on filing.' : 'GSTR-9 of ' + esc(fyText(fy)) + ' is within its due date (' + esc(fmtD(annDue(fy))) + '): <b>no late fee</b>.') + '</p><p class="hint">Late fee: ₹25 + ₹25 a day up to ₹5 crore of turnover and ₹50 + ₹50 up to ₹20 crore (at most 0.02% of the turnover each); ₹100 + ₹100 above (at most 0.25% each).</p>', buttons: [{ label: 'OK', cls: 'green', onClick: () => go({ tab: 'gstann', g, fy, form: '9' }) }] }); };
      $('#anFile').onclick = () => {
        const x = load(), y = annRec(x, g, fy, '9'), miss = annMissing(x, reg, fy);
        if (miss.length) { UI.alert('GSTR-9 cannot be filed yet', 'Not filed: ' + miss.join(', ') + '. Every GSTR-1 and GSTR-3B of the financial year is filed before its annual return.'); return; }
        if (!(y.computedAt >= (y.changedAt || 0))) { UI.toast('Press Compute Liabilities first: the late fee is worked out on the return as it stands'); return; }
        Ann.file(reg, fy, '9', 'GSTR-9');
      };
    },
    // One table of a form: the figures of the returns, typed over where needed
    table(reg, fy, which, t, X) {
      const g = reg.gstin, r = which === '9' ? X.r9 : X.r9c, ro = r.status === 'Filed' || (which === '9' && !!X.r9.nil), cells = X.cells, back = () => go({ tab: 'gstann', g, fy, form: which });
      const reason = t.reason ? UI.field(t.reason[0] + '. ' + t.reason[1], '<textarea id="anReason"' + (ro ? ' disabled' : '') + '>' + esc(((r.reasons || {})[t.reason[0]]) || '') + '</textarea>', { span: true }) : '';
      const root = frame('Training: GSTR-' + which, 'gstret', card(esc(t.no + '. ' + t.title), Ann.tableHtml(t, cells, ro) + reason +
        '<div class="hint" style="margin-top:8px">' + (which === '9' ? 'Filled from the returns filed for the year. Type over a figure to change it (it is then marked); empty the box to go back to the figure of the returns. The totals follow when the table is saved.' : 'The figures of GSTR-9 come by themselves; the turnover and the credit of the audited financial statements are typed. A difference that is left is explained in the reasons.') + '</div>' +
        '<div class="btnrow"><button class="btn outline" id="anBk">Back</button><span style="margin-left:auto"></span>' + (ro ? '' : '<button class="btn green" id="anSave">Save</button>') + '</div>'), ['Dashboard', 'Returns', 'Annual Return', 'GSTR-' + which, 'Table ' + t.no]);
      $('#anBk').onclick = back;
      if (ro) return;
      $('#anSave').onclick = () => {
        const bad = $$('[data-c]', root).find(i => i.value !== '' && !isFinite(Number(i.value))); if (bad) { bad.classList.add('err'); UI.toast('Type an amount'); return; }
        Ann.put(g, fy, which, y => { y.ovr = y.ovr || {}; $$('[data-c]', root).forEach(i => { const k = i.dataset.c, x = cells[k]; if (i.value === '') { if (!(x.typed && x.value === 0)) delete y.ovr[k]; } else if (r2(i.value) === x.def) delete y.ovr[k]; else y.ovr[k] = r2(i.value); });
          if (t.reason) { y.reasons = y.reasons || {}; y.reasons[t.reason[0]] = String($('#anReason').value || '').trim(); } });
        UI.toast('Saved'); back();
      };
    },
    hsn(reg, fy, X) {
      const g = reg.gstin, rows = X.B.hsn.slice().sort((a, b) => String(a.hsn).localeCompare(String(b.hsn)) || a.rt - b.rt);
      frame('Training: GSTR-9', 'gstret', card('17. HSN wise summary of outward supplies', table(['HSN', 'Description', 'UQC', '#Total Quantity', '#Rate (%)', '#Taxable Value (₹)', '#Integrated Tax (₹)', '#Central Tax (₹)', '#State / UT Tax (₹)', '#Cess (₹)'], rows.map(h => '<tr><td>' + esc(h.hsn) + '</td><td class="left">' + esc(h.desc) + '</td><td>' + esc(h.uqc) + '</td><td class="num">' + (h.qty || '') + '</td><td class="num">' + h.rt + '</td><td class="num">' + money(h.txval) + '</td>' + TAXK.map(k => '<td class="num">' + money(h[k]) + '</td>').join('') + '</tr>'), 'anHsn', 'No HSN line in the GSTR-1 filed for the year.') +
        '<div class="hint" style="margin-top:8px">Drawn from table 12 of the GSTR-1 filed for the year, as the portal offers it (Download table 12 of GSTR-1). HSN at 6 digits above ₹5 crore of turnover, at 4 digits for B2B supplies up to ₹5 crore.</div><div class="btnrow"><button class="btn outline" id="anBk">Back</button></div>'), ['Dashboard', 'Returns', 'Annual Return', 'GSTR-9', 'Table 17']);
      $('#anBk').onclick = () => go({ tab: 'gstann', g, fy, form: '9' });
    },
    g9c(reg, fy, p) {
      const d = load(), g = reg.gstin, X = Ann.cells(d, reg, fy), r = X.r9c, cells = X.cells, filed = r.status === 'Filed', T9C = Annual.FORMS.gstr9c.tables, back = () => go({ tab: 'gstann', g, fy });
      if (X.r9.status !== 'Filed') { frame('Training: GSTR-9C', 'gstret', Ann.head(reg, fy, r) + card('GSTR-9C - Reconciliation Statement', '<p id="an9cWait"><b>GSTR-9 of ' + esc(fyText(fy)) + ' is not filed.</b> The reconciliation statement reconciles the annual return with the audited financial statements, so it is taken only after GSTR-9 of the year is filed.</p><div class="btnrow"><button class="btn outline" id="anBk">Back</button><span style="margin-left:auto"></span><button class="btn green" id="anTo9">Open GSTR-9</button></div>'), ['Dashboard', 'Returns', 'Annual Return', 'GSTR-9C']); $('#anBk').onclick = back; $('#anTo9').onclick = () => go({ tab: 'gstann', g, fy, form: '9' }); return; }
      const at = T9C.findIndex(t => t.no === p.t);
      if (at >= 0) return Ann.table(reg, fy, '9C', T9C[at], X);
      const a = (id) => money(cells[id + '.amt'].value), docs = r.docs || {};
      const brief = { '5': 'Turnover of the statements ' + a('C5A') + '<br>Un-reconciled ' + a('C5R'), '7': 'Un-reconciled taxable turnover ' + a('C7G'), '9': 'Un-reconciled payment ' + money(TAXK.reduce((s, k) => s + cells['C9R.' + k].value, 0)), '12': 'Un-reconciled ITC ' + a('C12F'), '14': 'Un-reconciled ITC ' + money(cells['C14T.elig'].value) };
      const root = frame('Training: GSTR-9C', 'gstret', Ann.head(reg, fy, r) +
        '<div class="trn-h" style="margin-top:14px">GSTR-9C - Reconciliation Statement</div><div class="hint">For a registered person whose aggregate turnover in the year is above <b>₹5 crore</b>. Since 2020-21 it is <b>self-certified</b> by the taxpayer (no certificate of a chartered or cost accountant). On the real portal it is prepared in the GSTR-9C offline tool, its JSON is uploaded with the Balance Sheet and the Profit and Loss account, and it is filed with a DSC or EVC; here the tables are filled on the screen. The figures of GSTR-9 as filed come by themselves.</div>' +
        '<div class="trn-tiles wide">' + T9C.map(t => '<button class="trn-tile sec" data-t="' + esc(t.no) + '"><div class="th">' + esc((/^\d/.test(t.no) ? t.no + '. ' : t.no + ': ') + t.title) + '</div><div class="tb">' + (brief[t.no] || '') + (t.reason ? '<br><span class="small muted">with table ' + t.reason[0] + ': the reasons</span>' : '') + '</div></button>').join('') + '</div>' +
        card('Documents and verification', '<div class="grid2">' + UI.field('Balance Sheet: name of the file', UI.input('anBs', docs.bs || '', { placeholder: 'balance-sheet.pdf', disabled: filed }), { req: true }) + UI.field('Profit and Loss Account / Income and Expenditure Account: name of the file', UI.input('anPl', docs.pl || '', { placeholder: 'profit-and-loss.pdf', disabled: filed }), { req: true }) + UI.field('Cash Flow Statement (if available): name of the file', UI.input('anCf', docs.cf || '', { disabled: filed })) + UI.field('Place', UI.input('anPlace', docs.place || '', { disabled: filed }), { req: true }) + '</div><div class="hint">In the practice nothing is uploaded: type the name of the paper you would attach (PDF or JPEG on the portal).</div>') +
        '<div class="btnrow"><button class="btn outline" id="anBk">Back</button><span style="margin-left:auto"></span>' + (filed ? '' : '<button class="btn outline" id="anReset">Reset</button>') + '<button class="btn outline" id="anPrev">Preview Draft GSTR-9C</button>' + (filed ? '' : '<button class="btn green" id="anFile">Proceed to File</button>') + '</div>', ['Dashboard', 'Returns', 'Annual Return', 'GSTR-9C']);
      $('#anBk').onclick = back; $('#anPrev').onclick = () => Print.show(Ann.preview(reg, fy, '9C'));
      $$('[data-t]', root).forEach(b => b.onclick = () => go({ tab: 'gstann', g, fy, form: '9C', t: b.dataset.t }));
      if (filed) return;
      $('#anReset').onclick = () => UI.confirm('Reset GSTR-9C', 'Clear everything typed in GSTR-9C of ' + fyText(fy) + '?', () => { const x = load(); delete x.gst.rets[annKey(g, fy, '9C')]; save(x); go({ tab: 'gstann', g, fy, form: '9C' }); }, 'Reset');
      $('#anFile').onclick = () => {
        const o = { bs: UI.val('anBs').trim(), pl: UI.val('anPl').trim(), cf: UI.val('anCf').trim(), place: UI.val('anPlace').trim() };
        for (const k of ['bs', 'pl', 'place']) if (!o[k]) { UI.mark({ bs: 'anBs', pl: 'anPl', place: 'anPlace' }[k], true, root); UI.toast(k === 'place' ? 'Give the place of the verification' : 'Give the name of the ' + (k === 'bs' ? 'Balance Sheet' : 'Profit and Loss Account') + ' you would upload'); return; }
        Ann.put(g, fy, '9C', y => { y.docs = o; });
        const x = load(), c = Ann.cells(x, reg, fy), y = c.r9c, v = (k) => c.cells[k].value;
        if (!(v('C5A.amt') > 0)) { UI.alert('GSTR-9C cannot be filed yet', 'Table 5A is empty: type the turnover as per the audited financial statements in table 5 (Reconciliation of gross turnover).'); return; }
        const open = [['6', Math.abs(v('C5R.amt')) > 1, 'gross turnover (table 5R)'], ['8', Math.abs(v('C7G.amt')) > 1, 'taxable turnover (table 7G)'], ['10', TAXK.some(k => Math.abs(v('C9R.' + k)) > 1), 'payment of tax (table 9R)'], ['13', Math.abs(v('C12F.amt')) > 1, 'input tax credit (table 12F)']].find(q => q[1] && !((y.reasons || {})[q[0]]));
        if (open) { UI.alert('GSTR-9C cannot be filed yet', 'There is an un-reconciled difference in ' + open[2] + ' and no reason is given for it. Open that table and write the reason in table ' + open[0] + '.'); return; }
        Ann.file(reg, fy, '9C', 'GSTR-9C');
      };
    },
    // The declaration, the signatory, the OTP and the ARN
    file(reg, fy, which, name) {
      const g = reg.gstin, sg = reg.b.signatory || {}, who = [sg.fname, sg.mname, sg.lname].filter(Boolean).join(' ') || reg.a.legal;
      UI.modal({ title: 'File ' + name + ' for ' + fyText(fy), body: '<div class="field">' + UI.check('flDecl', which === '9' ? 'I hereby solemnly affirm and declare that the information given herein above is true and correct to the best of my knowledge and belief and nothing has been concealed there from and in case of any reduction in output tax liability the benefit thereof has been / will be passed on to the recipient of supply.' : 'I hereby solemnly affirm and declare that the information given herein above is true and correct and nothing has been concealed therefrom. I am uploading this self-certified reconciliation statement in FORM GSTR-9C, with the financial statements of the year.', false) + '</div>' +
        UI.field('Authorised Signatory', UI.select('flSig', [who + ' [' + (sg.ppan || reg.a.pan) + ']'], who + ' [' + (sg.ppan || reg.a.pan) + ']'), { req: true }) + '<div class="hint">' + (which === '9' ? 'An annual return cannot be revised once it is filed. ' : '') + 'On the real portal companies and LLPs file with a DSC; others may file with EVC (an OTP).</div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'File with DSC', cls: 'outline', onClick: () => { UI.toast('The practice has no DSC: file with EVC'); return false; } }, { label: 'File with EVC', cls: 'green', onClick: (bg) => {
          if (!UI.val('flDecl', bg)) { UI.toast('Tick the declaration to file'); return false; }
          otp('File with EVC', 'Enter the OTP sent to the mobile number and email of the authorised signatory.', () => {
            const x = load(), y = annRec(x, g, fy, which); y.status = 'Filed'; y.arn = newArn(homeOf(reg)); y.filedAt = Date.now(); x.gst.rets[annKey(g, fy, which)] = y; save(x);
            UI.modal({ title: name + ' filed', body: '<p>' + name + ' of GSTIN ' + esc(g) + ' for the financial year ' + esc(fyText(fy)) + ' has been successfully filed. The Acknowledgment Reference Number is</p><p class="trn-num" id="trRetArn">' + esc(y.arn) + '</p><p>The status of the return is now <b>Filed</b>.' + (which === '9' && y.fee ? ' Late fee of ' + money(y.fee * 2) + ' is debited from the electronic cash ledger.' : '') + '</p>', buttons: [{ label: 'OK', cls: 'green', onClick: () => go({ tab: 'gstann', g, fy }) }] });
          });
        } }] });
    },
    preview(reg, fy, which) {
      const X = Ann.cells(load(), reg, fy), F = Annual.FORMS[which === '9' ? 'gstr9' : 'gstr9c'], r = which === '9' ? X.r9 : X.r9c;
      const body = '<div style="font-family:Arial,sans-serif;font-size:9pt;color:#111"><div style="text-align:center;border:2px solid #b00;color:#b00;padding:5px;font-weight:bold;margin-bottom:10px">TRAINING COPY: FOR TRAINING AND EDUCATIONAL PURPOSE ONLY. Made in BlitzBook for classroom practice; not an official document: nothing was filed or paid, and every number on it is a dummy number.</div><div style="text-align:center"><b>FORM ' + F.name + '</b><br>' + esc(F.long) + '</div>' +
        '<p>Financial Year ' + esc(fyText(fy)) + '<br>GSTIN ' + esc(reg.gstin) + '<br>Legal name ' + esc(reg.a.legal) + '<br>Status: ' + esc(r.status) + (r.arn ? '   ARN ' + esc(r.arn) : '') + '</p>' +
        F.tables.map(t => '<div style="margin:10px 0 4px"><b>' + esc(t.no + '. ' + t.title) + '</b></div>' + Ann.tableHtml(t, X.cells, true) + (t.reason && (r.reasons || {})[t.reason[0]] ? '<p><b>' + esc(t.reason[0] + '. ' + t.reason[1]) + ':</b> ' + esc(r.reasons[t.reason[0]]) + '</p>' : '')).join('') + '</div>';
      return Print.page(F.name + '_' + reg.gstin + '_FY' + fyText(fy), Print.PAPERS.A4.css + ' table{width:100%;border-collapse:collapse} th,td{border:1px solid #999;padding:3px 5px;font-size:8pt} td.num,th.num{text-align:right}', '10mm 8mm', body);
    }
  };

  // ---------------------------------------------------------- GSTR-3B: its checks, and the return as the portal's JSON
  /* What is wrong with a table of GSTR-3B as it is about to be saved, '' when nothing: Central Tax and State / UT
     Tax are equal, tax needs a taxable value and is not more than it, 3.2 is inter-State and within 3.1. */
  function t3Error(id, v, r, reg) {
    const home = homeOf(reg), n = (o, k) => num((o || {})[k]);
    if (id === 't31' || id === 't311') {
      const sec = G3.find(s => s.id === id);
      for (const row of sec.rows) {
        const o = v[row[0]] || {}, name = row[1].split(')')[0] + ')', tax = n(o, 'iamt') + n(o, 'camt') + n(o, 'samt');
        if (['txval'].concat(TAXK).some(k => n(o, k) < 0)) return name + ': an amount cannot be negative';
        if (!near(n(o, 'camt'), n(o, 'samt'))) return name + ': Central Tax and State / UT Tax must be equal';
        if (tax > 0 && !(n(o, 'txval') > 0)) return name + ': tax is entered without a taxable value';
        if (tax + n(o, 'csamt') > n(o, 'txval')) return name + ': the tax cannot be more than the taxable value';
      }
    }
    if (id === 't32') {
      let total = 0;
      for (const grp of G3.find(s => s.id === 't32').pos) {
        const seen = new Set();
        for (const x of v[grp[0]] || []) {
          if (!x.pos || !stateOf(String(x.pos))) return grp[1] + ': choose the place of supply of every line';
          if (String(x.pos) === home) return grp[1] + ': table 3.2 is for inter-State supplies, the place of supply cannot be your own State (' + posName(home) + ')';
          if (seen.has(String(x.pos))) return grp[1] + ': ' + posName(x.pos) + ' is entered twice. One line for a place of supply';
          seen.add(String(x.pos));
          if (!(num(x.txval) > 0)) return grp[1] + ': the taxable value of ' + posName(x.pos) + ' must be more than zero';
          if (num(x.iamt) > num(x.txval)) return grp[1] + ': the Integrated Tax of ' + posName(x.pos) + ' cannot be more than its taxable value';
          total = r2(total + num(x.txval));
        }
      }
      if (total > cellOf(r, 't31', 'a', 'txval') + 1) return 'The inter-State supplies of table 3.2 (' + money(total) + ') are part of 3.1(a) and cannot be more than its taxable value (' + money(cellOf(r, 't31', 'a', 'txval')) + '). Fill table 3.1 first';
    }
    if (id === 't4' || id === 't5' || id === 't51') { for (const k of Object.keys(v)) for (const c of Object.keys(v[k] || {})) if (num(v[k][c]) < 0) return 'An amount cannot be negative'; }
    if (id === 't4') { const net = netItc({ t4: v }); if (TAXK.some(k => net[k] < 0)) return 'The ITC reversed (B) cannot be more than the ITC available (A): Net ITC (C) would be negative'; }
    if (id === 't51' && !near(n(v.fee, 'camt'), n(v.fee, 'samt'))) return 'Late fee: Central Tax and State / UT Tax must be equal';
    return '';
  }
  const four = (o) => ({ iamt: num((o || {}).iamt), camt: num((o || {}).camt), samt: num((o || {}).samt), csamt: num((o || {}).csamt) });
  function toJson3(r, reg, fp) {
    const c = (t, row) => (r[t] || {})[row] || {}, tx = (t, row) => num(c(t, row).txval);
    return { gstin: reg.gstin, ret_period: fp,
      sup_details: { osup_det: Object.assign({ txval: tx('t31', 'a') }, four(c('t31', 'a'))), osup_zero: { txval: tx('t31', 'b'), iamt: num(c('t31', 'b').iamt), csamt: num(c('t31', 'b').csamt) }, osup_nil_exmp: { txval: tx('t31', 'c') }, isup_rev: Object.assign({ txval: tx('t31', 'd') }, four(c('t31', 'd'))), osup_nongst: { txval: tx('t31', 'e') } },
      eco_dtls: { eco_sup: Object.assign({ txval: tx('t311', 'i') }, four(c('t311', 'i'))), eco_reg_sup: { txval: tx('t311', 'ii') } },
      inter_sup: { unreg_details: r.t32.unreg.map(u => ({ pos: String(u.pos), txval: num(u.txval), iamt: num(u.iamt) })), comp_details: r.t32.comp.map(u => ({ pos: String(u.pos), txval: num(u.txval), iamt: num(u.iamt) })), uin_details: r.t32.uin.map(u => ({ pos: String(u.pos), txval: num(u.txval), iamt: num(u.iamt) })) },
      itc_elg: { itc_avl: [['IMPG', 'a1'], ['IMPS', 'a2'], ['ISRC', 'a3'], ['ISD', 'a4'], ['OTH', 'a5']].map(x => Object.assign({ ty: x[0] }, four(c('t4', x[1])))), itc_rev: [['RUL', 'b1'], ['OTH', 'b2']].map(x => Object.assign({ ty: x[0] }, four(c('t4', x[1])))), itc_net: netItc(r), itc_inelg: [['RUL', 'd1'], ['OTH', 'd2']].map(x => Object.assign({ ty: x[0] }, four(c('t4', x[1])))) },
      inward_sup: { isup_details: [{ ty: 'GST', inter: num(c('t5', 'comp').inter), intra: num(c('t5', 'comp').intra) }, { ty: 'NONGST', inter: num(c('t5', 'nongst').inter), intra: num(c('t5', 'nongst').intra) }] },
      intr_ltfee: { intr_details: four(c('t51', 'intr')), ltfee_details: four(c('t51', 'fee')) } };
  }
  function fromJson3(j) {
    const sd = j.sup_details || {}, eco = j.eco_dtls || {}, is = j.inter_sup || {}, itc = j.itc_elg || {}, il = j.intr_ltfee || {}, t5 = ((j.inward_sup || {}).isup_details) || [];
    const t = (o) => Object.assign({ txval: num((o || {}).txval) }, four(o)), ty = (l, k) => four((l || []).find(x => x.ty === k)), pos = (l) => (l || []).map(u => ({ pos: String(u.pos || ''), txval: num(u.txval), iamt: num(u.iamt) })), in5 = (k) => { const x = t5.find(y => y.ty === k) || {}; return { inter: num(x.inter), intra: num(x.intra) }; };
    return { t31: { a: t(sd.osup_det), b: { txval: num((sd.osup_zero || {}).txval), iamt: num((sd.osup_zero || {}).iamt), csamt: num((sd.osup_zero || {}).csamt) }, c: { txval: num((sd.osup_nil_exmp || {}).txval) }, d: t(sd.isup_rev), e: { txval: num((sd.osup_nongst || {}).txval) } },
      t311: { i: t(eco.eco_sup), ii: { txval: num((eco.eco_reg_sup || {}).txval) } }, t32: { unreg: pos(is.unreg_details), comp: pos(is.comp_details), uin: pos(is.uin_details) },
      t4: { a1: ty(itc.itc_avl, 'IMPG'), a2: ty(itc.itc_avl, 'IMPS'), a3: ty(itc.itc_avl, 'ISRC'), a4: ty(itc.itc_avl, 'ISD'), a5: ty(itc.itc_avl, 'OTH'), b1: ty(itc.itc_rev, 'RUL'), b2: ty(itc.itc_rev, 'OTH'), d1: ty(itc.itc_inelg, 'RUL'), d2: ty(itc.itc_inelg, 'OTH') },
      t5: { comp: in5('GST'), nongst: in5('NONGST') }, t51: { intr: four(il.intr_details), fee: four(il.ltfee_details) } };
  }
  // Every table of a GSTR-3B at once (an uploaded file, the books): the first thing wrong, '' when it may be saved
  function t3AllError(v, reg) { for (const id of ['t31', 't311', 't32', 't4', 't5', 't51']) { const e = t3Error(id, v[id] || {}, v, reg); if (e) return G3.find(s => s.id === id).t.split(' ')[0] + ' ' + e; } return ''; }

  // ---------------------------------------------------------- Prepare Offline
  /* As on the portal: a return can be prepared in a file and uploaded, and what is in the return downloaded. The
     file is the portal's JSON (the Returns Offline Tool writes it, and so does Company > GST Returns here), or for
     GSTR-1 the sheet of the practice. What is uploaded passes the checks of the screens; what fails is left out and
     listed in an error report, the upload then reads "Processed with Error". */
  const fileOf = (id) => new Promise((ok, no) => { const f = ($('#' + id) || {}).files && $('#' + id).files[0]; if (!f) return no(new Error('Choose the file to upload')); f.arrayBuffer().then(buf => ok({ name: f.name, buf, bytes: new Uint8Array(buf) }), no); });
  const jsonFile = (name, obj) => UI.download(name, JSON.stringify(obj, null, 2), 'application/json');
  const history = (r) => table(['Date and time', 'File', 'Status', '#Records taken', '#Errors', ''], (r.uploads || []).map((u, i) => '<tr><td>' + esc(fmtD(new Date(u.at)) + ' ' + new Date(u.at).toTimeString().slice(0, 5)) + '</td><td class="left">' + esc(u.name) + '</td><td><span class="pill ' + (u.errors.length ? (u.ok ? 'warn' : 'bad') : 'ok') + '">' + (u.errors.length ? (u.ok ? 'Processed with Error' : 'Error') : 'Processed') + '</span></td><td class="num">' + u.ok + '</td><td class="num">' + u.errors.length + '</td><td class="actions">' + (u.errors.length ? '<button class="btn sm outline" data-err="' + i + '">Error report</button>' : '') + '</td></tr>'), 'ofHist', 'Nothing uploaded yet.');
  const errorReport = (u) => UI.modal({ title: 'Error report: ' + u.name, wide: true, body: '<p>' + u.errors.length + ' record' + (u.errors.length === 1 ? ' was' : 's were') + ' not taken. Correct the file and upload it again, or add the records on the screen.</p>' + table(['Table', 'Record', 'What is wrong'], u.errors.map(e => '<tr><td>' + esc(e.table) + '</td><td>' + esc(e.doc) + '</td><td class="left">' + esc(e.msg) + '</td></tr>'), 'ofErrs'),
    buttons: [{ label: 'Download (CSV)', cls: 'outline', onClick: () => { UI.download('Error_report_' + u.name.replace(/\.[^.]*$/, '') + '.csv', UI.csv([['Table', 'Record', 'What is wrong']].concat(u.errors.map(e => [e.table, e.doc, e.msg]))), 'text/csv'); return false; } }, { label: 'Close', cls: 'green' }] });
  const Off = {
    g1(reg, fp) {
      const g = reg.gstin, r = ret1(load(), g, fp), filed = r.status === 'Filed', tag = g + '_' + fp;
      const root = frame('Training: GSTR-1', 'gstret', Ret.head('1', reg, fp, r) + card('Prepare Offline: Upload',
        (filed ? '<div class="hint">GSTR-1 of this period is filed: nothing more can be uploaded.</div>' : '<p>Upload a file with the records of ' + esc(fpLabel(fp)) + ': the <b>JSON</b> of GSTR-1 (as the Returns Offline Tool makes it, and as <b>Company &gt; GST Returns &gt; GSTR-1 JSON</b> of BlitzBook writes it from your books), or the <b>sheet</b> of the template below (.xlsx or .csv).</p>' +
          '<div class="btnrow"><input type="file" id="ofFile" accept=".json,.csv,.xlsx,application/json,text/csv"><button class="btn green" id="ofUp">Upload</button></div><div class="hint">Every record passes the same checks as on the screen. A document that is already in the return is replaced by the one in the file. What does not pass is left out and listed in the error report.</div>') +
        '<div class="trn-sub" style="margin:12px 0 6px">Upload History</div>' + history(r)) +
        card('Prepare Offline: Download', '<p>Take the return out as a file, or take a file to fill in.</p><div class="btnrow"><button class="btn blue" id="ofJson" title="What is entered in GSTR-1 for this period, in the JSON layout of the GST portal">Download the return (JSON)</button><button class="btn outline" id="ofSheet" title="What is entered, as the sheet of the template">Download the return (sheet)</button><button class="btn outline" id="ofTpl" title="An empty sheet with the headings, to fill in Excel">Template</button><button class="btn outline" id="ofSampleS" title="The template filled with a few valid records for this GSTIN and period">Sample sheet</button><button class="btn outline" id="ofSampleJ" title="A small valid JSON for this GSTIN and period">Sample JSON</button></div>' +
          '<div class="hint">' + esc(SHEET_HELP) + ' The tax is not typed in the sheet: it follows the rate and the place of supply.</div>') +
        '<div class="btnrow"><button class="btn outline" id="ofBack">Back</button></div>', ['Dashboard', 'Returns', 'GSTR-1', 'Prepare Offline']);
      $('#ofBack').onclick = () => go({ tab: 'gstr1', g, fp });
      const csv = (name, rows) => UI.download(name, UI.csv(rows), 'text/csv'), sample = () => takeRecords(reg, fp, sample1(reg, fp), true).secs;
      $('#ofJson').onclick = () => jsonFile('GSTR1_' + tag + '.json', toJson1(r, reg, fp));
      $('#ofSheet').onclick = () => csv('GSTR1_' + tag + '.csv', toSheet(r.secs, reg));
      $('#ofTpl').onclick = () => csv('GSTR1_Template.csv', [SHEET]);
      $('#ofSampleS').onclick = () => csv('GSTR1_Sample_' + tag + '.csv', toSheet(sample(), reg));
      $('#ofSampleJ').onclick = () => jsonFile('GSTR1_Sample_' + tag + '.json', toJson1({ secs: sample() }, reg, fp));
      $$('[data-err]', root).forEach(b => b.onclick = () => errorReport(r.uploads[+b.dataset.err]));
      if ($('#ofUp')) $('#ofUp').onclick = () => fileOf('ofFile').then(async (f) => {
        let secs;
        const text = () => new TextDecoder().decode(f.bytes);
        if (/\.json$/i.test(f.name) || f.bytes[0] === 0x7B) {
          let j; try { j = JSON.parse(text()); } catch (e) { throw new Error('The file is not JSON: ' + e.message); }
          if (!j || typeof j !== 'object' || Array.isArray(j)) throw new Error('The file is not a GSTR-1 JSON');
          if (String(j.gstin || '') !== g) throw new Error('The file is of GSTIN ' + (j.gstin || '(none)') + ', not of ' + g + '. A return takes the file of its own GSTIN');
          if (String(j.fp || '') !== fp) throw new Error('The file is of the period ' + (/^\d{6}$/.test(j.fp || '') ? fpLabel(j.fp) : (j.fp || '(none)')) + ', not of ' + fpLabel(fp));
          secs = fromJson1(j);
        } else {
          if (f.bytes[0] === 0xD0 && f.bytes[1] === 0xCF) throw new Error('Old Excel (.xls) is not supported: save the file as .xlsx or .csv');
          secs = fromSheet(f.bytes[0] === 0x50 && f.bytes[1] === 0x4B ? await U.xlsxRows(f.buf) : UI.parseCsv(text()), reg);
        }
        const bad = secs._bad || []; delete secs._bad;
        const out = takeRecords(reg, fp, secs, false); bad.forEach(m => out.errors.push({ table: '', doc: '', msg: m }));
        if (!out.ok && !out.errors.length) throw new Error('The file has no records');
        Ret.put1(g, fp, y => { y.secs = out.secs; y.uploads = [{ at: Date.now(), name: f.name, ok: out.ok, errors: out.errors }].concat(y.uploads || []).slice(0, 5); });
        UI.toast(out.errors.length ? 'Processed with Error: ' + out.ok + ' taken, ' + out.errors.length + ' not. See the error report.' : 'Processed: ' + out.ok + ' record' + (out.ok === 1 ? '' : 's') + ' taken into GSTR-1', 6000, out.errors.length ? '' : 'ok');
        go({ tab: 'gstr1', g, fp, view: 'offline' });
      }).catch(e => UI.alert('Upload', e.message));
    },
    g3(reg, fp) {
      const g = reg.gstin, d = load(), r = ret3(d, g, fp), filed = r.status === 'Filed', tag = g + '_' + fp, home = homeOf(reg), away = home === '29' ? '27' : '29';
      const root = frame('Training: GSTR-3B', 'gstret', Ret.head('3B', reg, fp, r) + card('Prepare Offline: Upload',
        (filed ? '<div class="hint">GSTR-3B of this period is filed: nothing more can be uploaded.</div>' : '<p>Upload the <b>JSON</b> of GSTR-3B for ' + esc(fpLabel(fp)) + ' (as the GSTR-3B offline utility makes it, and as <b>Company &gt; GST Returns &gt; GSTR-3B JSON</b> of BlitzBook writes it from your books). It fills tables 3.1 to 5.1; the payment of tax is made on the screen afterwards.</p>' +
          '<div class="btnrow"><input type="file" id="ofFile" accept=".json,application/json"><button class="btn green" id="ofUp">Upload</button></div><div class="hint">The file is taken whole or not at all: its tables pass the same checks as on the screen.</div>') +
        '<div class="trn-sub" style="margin:12px 0 6px">Upload History</div>' + history(r)) +
        card('Prepare Offline: Download', '<div class="btnrow"><button class="btn blue" id="ofJson">Download the return (JSON)</button><button class="btn outline" id="ofSampleJ" title="A small valid JSON for this GSTIN and period">Sample JSON</button></div>') +
        '<div class="btnrow"><button class="btn outline" id="ofBack">Back</button></div>', ['Dashboard', 'Returns', 'GSTR-3B', 'Prepare Offline']);
      $('#ofBack').onclick = () => go({ tab: 'gstr3b', g, fp });
      $('#ofJson').onclick = () => jsonFile('GSTR3B_' + tag + '.json', toJson3(r, reg, fp));
      $('#ofSampleJ').onclick = () => jsonFile('GSTR3B_Sample_' + tag + '.json', toJson3(Object.assign(blank3(), { t31: { a: { txval: 17000, iamt: 250, camt: 1080, samt: 1080, csamt: 0 }, c: { txval: 500 } }, t32: { unreg: [{ pos: away, txval: 1000, iamt: 50 }], comp: [], uin: [] }, t4: { a5: { iamt: 0, camt: 600, samt: 600, csamt: 0 } } }), reg, fp));
      $$('[data-err]', root).forEach(b => b.onclick = () => errorReport(r.uploads[+b.dataset.err]));
      if ($('#ofUp')) $('#ofUp').onclick = () => fileOf('ofFile').then((f) => {
        let j; try { j = JSON.parse(new TextDecoder().decode(f.bytes)); } catch (e) { throw new Error('The file is not JSON: ' + e.message); }
        if (!j || typeof j !== 'object' || !j.sup_details) throw new Error('The file is not a GSTR-3B JSON (it has no sup_details)');
        if (String(j.gstin || '') !== g) throw new Error('The file is of GSTIN ' + (j.gstin || '(none)') + ', not of ' + g);
        if (String(j.ret_period || '') !== fp) throw new Error('The file is of the period ' + (/^\d{6}$/.test(j.ret_period || '') ? fpLabel(j.ret_period) : (j.ret_period || '(none)')) + ', not of ' + fpLabel(fp));
        const v = fromJson3(j), err = t3AllError(v, reg);
        Ret3.put(g, fp, y => { if (!err) Object.assign(y, v); y.uploads = [{ at: Date.now(), name: f.name, ok: err ? 0 : 1, errors: err ? [{ table: 'GSTR-3B', doc: '', msg: err }] : [] }].concat(y.uploads || []).slice(0, 5); if (err) { /* nothing of the file is taken */ } });
        UI.toast(err ? 'Error: the file was not taken. See the error report.' : 'Processed: tables 3.1 to 5.1 are filled from the file', 6000, err ? '' : 'ok');
        go({ tab: 'gstr3b', g, fp, sec: 'offline' });
      }).catch(e => UI.alert('Upload', e.message));
    }
  };

  // Income tax (ITR-1 to ITR-4, e-Pay Tax) is in trainitax.js, TDS in traintds.js, GSTR-2A / 2B in traingst2.js
  function ageAt(dob, on) { const a = U.dateMs(dob), b = U.dateMs(on); if (!a || !b) return 30; const x = new Date(a), y = new Date(b); return y.getFullYear() - x.getFullYear() - (y.getMonth() < x.getMonth() || (y.getMonth() === x.getMonth() && y.getDate() < x.getDate()) ? 1 : 0); }

  // ============================================================ student logins (the member's screen)
  /* A member makes the logins of the students: a login ID and a password, which the member hands over. Nothing
     is mailed. Or the students register themselves with a referral code made here (Auth.joinTrainer, app.js). The server's student function (server/supabase/functions/student)
     adds the login; each student gets empty practice books of their own, runs on this member's plan, and is shown the
     accounts and Training only. One at a time, or a class at once (a prefix and a count, with a password each). */
  const LOGIN_RE = /^[a-z0-9][a-z0-9._-]{2,29}$/;
  const pwOk = (p) => p.length >= 6 && /[A-Za-z]/.test(p) && /\d/.test(p) && /[^A-Za-z0-9]/.test(p);
  const newPw = () => pick('ABCDEFGHJKLMNPQRSTUVWXYZ') + pick('abcdefghjkmnpqrstuvwxyz') + pick('abcdefghjkmnpqrstuvwxyz') + pick('@#$%&*') + digits(4);
  const pwHash = (p) => U.sha256Hex('bb|' + p);
  const Students = {
    available() { try { return !!(Sync.isSupabase && Sync.isSupabase()) && !!Companies.available(); } catch (e) { return false; } },
    // One request to the server's student function: the answer, or an Error with the server's words
    call(body) {
      return Sub.withToken(async (token) => {
        const res = await fetch(Sync.apiBase() + '/functions/v1/student', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: Sync.supabaseKey(), Authorization: 'Bearer ' + token }, body: JSON.stringify(body) });
        const text = await res.text(); let j = null; try { j = text ? JSON.parse(text) : null; } catch (e) { /* not JSON */ }
        if (res.status === 401) { const e = new Error((j && j.error) || 'Signed out'); e.status = 401; throw e; }
        if (res.status === 404 || (!j && res.status >= 400)) throw new Error('Student logins are not set up on the server yet');
        if (!j) throw new Error('Could not reach the server (' + res.status + ')');
        if (j.error) throw new Error(String(j.error));
        return j;
      });
    },
    open() {
      const root = frame('Training: Student Logins', 'students', card('Student Logins',
        '<p>Make the logins of your students here: a <b>login ID</b> and a <b>password</b> that you give them. A student logs in on the same login page with them and sees the accounts (Sales, Purchases, Records) and Training only.</p><p>Or let the students <b>register themselves</b>: create a <b>referral code</b> and give it to the class. A student types it on Create Account, with an email and a password of their own, and becomes your student once you have <b>approved</b> the registration.</p>' +
        '<p><span class="pill">Device limit</span> A student can be logged in on <b>one device at a time</b> and may use at most <b>2 devices</b>. If a student switches devices while still logged in on another, the other is logged out and the switch is counted. At 2 switches the login is <b>locked</b> and you or a master admin must unlock it. Each device is identified by a unique ID assigned by the browser.</p>' +
        '<p id="stSite"></p><div class="btnrow"><button class="btn green" id="stNew">New student login</button><button class="btn blue" id="stMany" title="A class at once: a prefix and how many, with a password each">Several at once</button><button class="btn" id="stRef" title="Students register with it on the login page, with their own email and password">Create referral code</button><button class="btn outline" id="stBoard" title="Where the practice of every student stands: registered, the GST registration, the returns filed">Student Dashboard</button></div>') +
        '<div id="stWait"></div><div id="stPay"></div><div id="stLic"></div><div class="trn-h" style="margin-top:14px">Referral codes</div><div id="stRefs"><div class="hint">Loading the referral codes…</div></div>' +
        '<div id="stLocks"></div><div class="trn-h" style="margin-top:14px" id="stListH">Student logins you made</div><div id="stList"><div class="hint">Loading the student logins…</div></div>');
      const again = () => go({ tab: 'students' }), here = () => App.current && App.current.route === 'training' && App.current.params.tab === 'students' && root.isConnected;
      const off = !Students.available();
      $('#stBoard').onclick = () => go({ tab: 'board' }); if (Training.Board && !Training.Board.me().whole) $('#stBoard').style.display = 'none';
      if (off) { $('#stList').innerHTML = '<div class="empty">' + esc(U.withHelp('Student logins are kept in your BlitzBook account on the server. This browser is not signed in to the server right now.')) + '</div>'; $('#stRefs').innerHTML = '<div class="empty">A referral code is made on the server too.</div>'; $('#stNew').disabled = $('#stMany').disabled = $('#stRef').disabled = true; return; }
      $('#stNew').onclick = () => Students.one(again); $('#stMany').onclick = () => Students.many(again); $('#stRef').onclick = () => Students.referral(again);
      const site = () => { if (here() && Students.slug()) $('#stSite').innerHTML = 'Your students log in at <b id="stSiteUrl" style="user-select:all">' + esc(Students.site()) + '</b>'; }; site(); Students.loadSite().then(site);
      Students.referrals(root, here, again); Students.payments(root, here, again); Students.locks(root, here, again); Students.waiting(root, here, again);
      if ((App.current.params || {}).link) Students.paid(App.current.params.link, again);
      Promise.all([Students.call({ action: 'list' }), Companies.rpc('student_licences').catch(() => null), Companies.rpc('student_device_list').catch(() => null), Companies.rpc('student_waiting').catch(() => null), Companies.rpc('student_declined').catch(() => null)]).then(([r, lic, dev, wait, declined]) => {
        if (!here()) return;
        const list = r.students || [], until = (s) => num(lic && lic.until && lic.until[s.id]), on = (s) => until(s) > Date.now(), waits = new Set((Array.isArray(wait) ? wait : []).map(w => w.id)), no = declined && typeof declined === 'object' ? declined : {};
        if (lic) Students.licBox(root, list, lic, again);
        // The owner of the training company sees the students of every trainer of it, a Super Admin those of the admins
        // (server/supabase/student_hierarchy.sql): whose each one is, is said in a column of its own
        const others = list.filter(s => s.mine === false), team = others.length > 0;
        if (team && $('#stListH')) $('#stListH').innerHTML = 'Student logins <span class="small muted" style="font-weight:400">yours and those of the trainers below you: ' + (list.length - others.length) + ' yours, ' + others.length + ' of ' + new Set(others.map(s => s.by || '-')).size + ' other trainer(s)</span>';
        $('#stList').innerHTML = table((lic ? ['Select'] : []).concat(['Login ID', 'Name'], team ? ['Trainer'] : [], ['Made on'], dev ? ['Login from'] : [], lic ? ['Licence'] : [], ['']), list.map(s => '<tr>' + (lic ? '<td style="text-align:center"><input type="checkbox" class="stPick" value="' + esc(s.id) + '" title="Select ' + esc(s.name) + '"></td>' : '') + '<td><b>' + esc(s.login) + '</b>' + (s.ref ? '<div class="small muted">Registered with the code ' + esc(s.ref) + '</div>' : '') + (waits.has(s.id) ? '<span class="pill warn">Waiting for approval</span>' : '') + (no[s.id] ? '<span class="pill bad" title="The student may try the practice as a demo, once, and ask for the approval once more">Declined' + (no[s.id] > 1 ? ' ' + no[s.id] + ' times' : '') + '</span>' : '') + '</td><td class="left"><a href="#" data-log="' + esc(s.id) + '" title="The log of this student: logins, approvals, the practice GST registration and what was saved in the practice books">' + esc(s.name || s.login) + '</a></td>' + (team ? '<td class="left">' + (s.mine === false ? esc(s.by || 'Another trainer') : '<b>You</b>') + '</td>' : '') + '<td>' + esc(s.created_at ? fmtD(new Date(s.created_at)) : '-') + '</td>' + (dev ? '<td class="left">' + Students.from(dev[s.id]) + '</td>' : '') + (lic ? '<td>' + (on(s) ? '<span class="pill ok">Till ' + esc(fmtD(new Date(until(s)))) + '</span><div class="small muted">' + Math.ceil((until(s) - Date.now()) / 86400000) + ' days left</div>' : '<span class="pill bad">' + (until(s) > 0 ? 'Ended ' + esc(fmtD(new Date(until(s)))) : 'No licence') + '</span>') + '</td>' : '') + '<td class="actions"><button class="btn sm outline" data-log="' + esc(s.id) + '" title="What this student did: logins, approvals, the practice GST registration, what was saved">Logs</button>' + (no[s.id] ? '<button class="btn sm green" data-okd="' + esc(s.id) + '" title="Let this student in after all">Approve</button>' : '') + (lic ? '<button class="btn sm green" data-lic="' + esc(s.id) + '">' + (until(s) > 0 ? 'Renew 30 days' : 'Add licence') + '</button>' : '') + (s.login.includes('@') ? '' : '<button class="btn sm outline" data-pw="' + esc(s.id) + '">Change password</button>') + '<button class="btn sm red" data-rm="' + esc(s.id) + '">Remove</button></td></tr>'), 'stTable', 'No student login yet. Press New student login.') +
          (list.length ? '<div class="hint" style="margin-top:6px">' + list.length + ' student login' + (list.length === 1 ? '' : 's') + '. A password is shown once, when it is made or changed: it cannot be read back afterwards.</div>' : '');
        const of = (id) => list.find(s => s.id === id);
        $$('[data-log]', root).forEach(b => b.onclick = (e) => { e.preventDefault(); Students.log(of(b.dataset.log)); });
        $$('[data-lic]', root).forEach(b => b.onclick = () => Students.give([of(b.dataset.lic)], lic, again));
        $$('[data-okd]', root).forEach(b => b.onclick = () => { b.disabled = true; Students.approve([b.dataset.okd]).then(ok => { b.disabled = false; if (ok && here()) again(); }); });
        $$('[data-pw]', root).forEach(b => b.onclick = () => Students.password(of(b.dataset.pw)));
        $$('[data-rm]', root).forEach(b => b.onclick = () => { const s = of(b.dataset.rm); UI.confirm('Remove student login', s.login.includes('@') ? 'Remove ' + s.name + ' (' + s.login + ') from ' + (s.mine === false ? 'the students of ' + (s.by || 'this trainer') : 'your students') + '? The account is the student\'s own: it and its books stay, but it is closed until the student joins a trainer again with a referral code.' : 'Remove the login ' + s.login + ' (' + s.name + ')? The student can no longer log in, and the practice books of this login are deleted with it.', () => Students.call({ action: 'remove', id: s.id }).then(() => { UI.toast('Student login ' + s.login + ' removed'); again(); }, e => UI.toast(e.message, 6000)), 'Remove'); });
      }, e => { if (here()) $('#stList').innerHTML = '<div class="empty">' + esc(U.withHelp('The student logins could not be loaded: ' + (e.message || 'no connection') + '.')) + '</div>'; });
    },
    /* Login from: every device the student has logged in on, the latest first (server/supabase/student_devices.sql): what it
       is, its ID and the last login. The ID is the one BlitzBook gave the browser or the phone; a MAC address is told to
       no browser and no app. */
    deviceName(d) {
      const a = String(d.agent || ''), phone = /Android [\d.]+; (?:[a-z]{2}[-_][a-zA-Z]{2}; )?([^;)]+?)(?: Build\/[^;)]*)?[;)]/.exec(a), model = phone && phone[1].length > 1 && !/^wv$/.test(phone[1]) ? phone[1] : '';
      const os = /Android/.test(a) ? 'Android' + (model ? ' ' + model : '') : /iPhone/.test(a) ? 'iPhone' : /iPad/.test(a) ? 'iPad' : /Windows/.test(a) ? 'Windows' : /Mac OS/.test(a) ? 'Mac' : /CrOS/.test(a) ? 'Chromebook' : /Linux/.test(a) ? 'Linux' : '';
      const by = d.kind !== 'web' ? 'BlitzBook app' : /Edg/.test(a) ? 'Edge' : /OPR\//.test(a) ? 'Opera' : /SamsungBrowser/.test(a) ? 'Samsung Internet' : /Firefox|FxiOS/.test(a) ? 'Firefox' : /Chrome|CriOS/.test(a) ? 'Chrome' : /Safari/.test(a) ? 'Safari' : 'Browser';
      return by + (os ? ' on ' + os : '');
    },
    from(list) {
      const l = list || [], at = (v) => { const d = new Date(v); return fmtD(d) + ' ' + U.pad(d.getHours()) + ':' + U.pad(d.getMinutes()); };
      return l.length ? l.slice(0, 3).map(d => '<div style="margin-bottom:4px"><b>' + esc(Students.deviceName(d)) + '</b><div class="small muted" style="overflow-wrap:anywhere">Device ID ' + esc(d.device) + '</div><div class="small muted">Last login ' + esc(at(d.last)) + '</div></div>').join('') + (l.length > 3 ? '<div class="small muted">and ' + (l.length - 3) + ' more device' + (l.length === 4 ? '' : 's') + '</div>' : '') : '<span class="muted">No login recorded</span>';
    },
    /* Student licences (server/supabase/student_licences.sql): each gives one student login 30 days from the day it is
       added; none runs longer ahead than that. The owner or an admin of the training company buys them, any number at
       once (Cashfree), and adds them to one student or to all that are selected. */
    PRICE: 250, DAYS: 30, LOT: 50, MOST: 300, DEMO: 30,
    // Licences are bought in lots of 50: what is needed, rounded up to the next lot
    lots: (n) => Math.min(300, Math.max(50, Math.ceil(Math.max(1, n) / 50) * 50)),
    plural: (n) => n + ' student' + (n === 1 ? '' : 's'),
    licBox(root, list, lic, again) {
      const off = list.filter(s => num(lic.until[s.id]) <= Date.now()), picked = () => $$('.stPick', root).filter(x => x.checked).map(x => list.find(s => s.id === x.value));
      $('#stLic').innerHTML = card('Student licences', '<p><b id="stFree">' + num(lic.free) + '</b> licence' + (num(lic.free) === 1 ? '' : 's') + ' ready to add. ' + (off.length ? '<b>' + Students.plural(off.length) + '</b> without a running licence cannot use the books.' : list.length ? 'Every student has a running licence.' : '') + ' Licences are bought in multiples of ' + Students.LOT + '.</p>' +
        '<div class="btnrow"><button class="btn green" id="stBuy">Buy licences</button><button class="btn blue" id="stGive"' + (list.length ? '' : ' disabled') + '>Add licence to selected</button><button class="btn outline" id="stPickOff"' + (off.length ? '' : ' disabled') + '>Select all without licence</button><button class="btn outline" id="stPickAll"' + (list.length ? '' : ' disabled') + '>Select all</button><span class="hint" id="stCount"></span></div>');
      const say = () => { const n = picked().length; $('#stCount').textContent = n ? Students.plural(n) + ' selected' : ''; }, pick = (fn) => { $$('.stPick', root).forEach(x => { x.checked = fn(x.value); }); say(); };
      setTimeout(() => $$('.stPick', root).forEach(x => { x.onchange = say; }), 0);
      $('#stBuy').onclick = () => Students.buy(Math.max(1, off.length - num(lic.free)), [], again);
      $('#stGive').onclick = () => { const l = picked(); if (!l.length) { UI.toast('Select the students first'); return; } Students.give(l, lic, again); };
      $('#stPickOff').onclick = () => pick(id => off.some(s => s.id === id)); $('#stPickAll').onclick = () => { const all = $$('.stPick', root).every(x => x.checked); pick(() => !all); };
    },
    // A licence to each of these students: from those at hand, or bought first when there are too few
    give(l, lic, again) {
      const short = l.length - num(lic.free), running = l.filter(s => num(lic.until[s.id]) > Date.now()).length;
      if (short > Students.MOST) { UI.alert('Too many at once', 'You chose ' + Students.plural(l.length) + ' and have ' + num(lic.free) + ' licence(s): ' + short + ' more are needed, and at most ' + Students.MOST + ' are bought at a time. Buy licences first, or choose fewer students.'); return; }
      if (short > 0) { Students.buy(short, l.map(s => s.id), again, num(lic.free)); return; }
      UI.confirm('Add student licence', 'Add one licence to ' + (l.length === 1 ? l[0].name + ' (' + l[0].login + ')' : Students.plural(l.length)) + '? The login then works for ' + Students.DAYS + ' days from today.' + (running ? ' ' + (l.length === 1 ? 'The days left' : 'The days left of the ' + running + ' that still run') + ' are not added to it: a login never runs longer than ' + Students.DAYS + ' days ahead.' : '') + '\n\n' + (num(lic.free) - l.length) + ' licence(s) stay.', () => Students.assign(l.map(s => s.id)).then(ok => { if (ok) again(); }), 'Add licence');
    },
    async assign(ids) {
      try { const r = Companies.checked(await Companies.rpc('student_assign', { students_in: ids }), 'Student licence'); UI.toast('Licence added to ' + Students.plural(r.n) + ', till ' + fmtD(new Date(r.until)), 5000, 'ok'); return true; }
      catch (e) { UI.toast(e.status === 404 ? 'Student licences are not set up on the server yet' : e.message || 'No connection', 7000); return false; }
    },
    // ids: the students the licences are for; they get them by themselves once the payment is in
    buy(n, ids, again, have) {
      if (global.Native && Native.noSales) { UI.toast('Licences cannot be bought in this app.', 5000); return; }
      const bg = UI.modal({ title: 'Buy student licences', body: (ids.length ? '<p>You chose <b>' + Students.plural(ids.length) + '</b>' + (have ? ' and have ' + have + ' licence' + (have === 1 ? '' : 's') : '') + ': <b>' + n + '</b> more ' + (n === 1 ? 'is' : 'are') + ' needed. Licences are bought in multiples of ' + Students.LOT + ': the chosen students get theirs as soon as the payment is approved, and the rest stay ready to add.</p>' : '') + UI.field('Number of licences (1 student, 30 days each)', UI.select('slN', [50, 100, 150, 200, 250, 300].filter(x => x >= Students.lots(n)).map(x => [String(x), x + ' licences']), String(Students.lots(n))), { req: true, hint: 'In multiples of ' + Students.LOT + ', up to ' + Students.MOST + ' at a time' }) + '<p class="trn-num" id="slTotal"></p><div class="hint">Paid by UPI in the next step, and added once BlitzBook has approved the payment. Licences are not refunded; those not yet added do not expire.</div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Pay', cls: 'green', onClick: (bg) => {
          const c = num(UI.val('slN', bg)), least = Students.lots(n); if (!(c >= least && c <= Students.MOST && c % Students.LOT === 0)) { UI.mark('slN', true, bg); UI.toast('Licences are bought in multiples of ' + Students.LOT + ': ' + least + ' to ' + Students.MOST + ' at a time'); return false; }
          Students.pay({ kind: 'licences', qty: c, give: ids }, again);
        } }] });
      const total = () => { const c = Math.max(0, Math.floor(num(UI.val('slN', bg)))); $('#slTotal', bg).textContent = c + ' × ₹' + Students.PRICE + ' = ₹ ' + U.indianNumber(c * Students.PRICE); }; $('#slN', bg).addEventListener('change', total); total();
    },
    leave(url) { location.href = url; },
    // Back from the payment page: asks whether it is paid, and adds the licences to the students they were bought for
    async paid(link, again) {
      const was = Store.peek(App.user.id, 'student_buy', null), bg = UI.modal({ title: 'Checking payment', body: '<p>Confirming your payment with Cashfree…</p>', buttons: [], cancelable: false }); let r;
      try { r = await Sub.callPayments('status', { link_id: link }); } catch (e) { r = { paid: false, error: e.message }; }
      bg.remove();
      if (!r.paid) { UI.modal({ title: 'Payment not completed', body: '<p>Cashfree has not reported this payment as paid yet' + (r.error ? ' (' + esc(r.error) + ')' : '') + '. If you did pay, it is usually confirmed within a minute.</p>', buttons: [{ label: 'Close', cls: 'outline', onClick: again }, { label: 'Check again', cls: 'green', onClick: () => { Students.paid(link, again); } }] }); return; }
      const ids = was && was.link === link ? was.ids || [] : []; Store.poke(App.user.id, 'student_buy', null);
      const done = ids.length ? await Students.assign(ids) : false;
      UI.alert('Payment received', 'Thank you! ' + (done ? 'The licences are added to the ' + Students.plural(ids.length) + ' you chose.' : 'The licences are ready: select the students and press Add licence to selected.')); again();
    },
    /* Who registered with a referral code waits here until the trainer approves (server/supabase/referrals.sql): the login
       opens nothing before. The server's student function approves ("approve") and tells each student by mail at their
       own email; a server that does not know that yet approves without the mail. One who is declined (student_decline)
       stays in the list, marked Declined, and frees the place of the code: the student is told at the next login, may
       try the practice as a demo for 30 minutes, and may ask once more (then waits here again, marked so). */
    // Another course a student asked for (server/supabase/referrals.sql, student_courses): approved, and the student told by mail
    async approveCourse(s) {
      try {
        const r = await Students.call({ action: 'course_approve', id: s.id, code: s.code });
        if (r.mail_error && r.mailed < (r.mailing || 0)) UI.toast((s.name || s.login) + ' approved for ' + (s.label || s.code) + '. The email to the student could not be sent: ' + r.mail_error, 9000);
        else UI.toast((s.name || s.login) + ' approved for ' + (s.label || s.code) + (r.mailing ? ' and told by email' : ''), 4000, 'ok');
        return true;
      } catch (e) { UI.toast(e.message || 'No connection', 6000); return false; }
    },
    async approve(ids) {
      try {
        let r;
        try { r = await Students.call({ action: 'approve', ids }); }
        catch (e) { if (!/^Unknown action$/.test(e.message || '')) throw e; r = await Companies.rpc('student_approve', { students_in: ids }); if (r && r.error) throw new Error(r.error); r = { ok: true, n: ids.length }; }
        const n = r.n || ids.length, m = r.mailing || 0;
        if (r.mail_error && r.mailed < m) UI.toast(Students.plural(n) + ' approved. ' + (m - r.mailed === 1 && m === 1 ? 'The email to the student' : (m - r.mailed) + ' of the ' + m + ' emails') + ' could not be sent: ' + r.mail_error, 9000);
        else UI.toast(Students.plural(n) + ' approved' + (m ? (r.mailed === null ? ': the emails are on their way' : ' and told by email') : ''), 4000, 'ok');
        return true;
      } catch (e) { UI.toast(e.message || 'No connection', 6000); return false; }
    },
    waiting(root, here, again) {
      Companies.rpc('student_waiting').then(l => {
        if (!here() || !Array.isArray(l) || !l.length) return;
        // (a student who asks for another course is in the list beside who registers: told apart by the code)
        const team = l.some(s => s.mine === false), key = (s) => s.course ? s.id + '|' + s.code : s.id, of = (k) => l.find(s => key(s) === k);
        $('#stWait').innerHTML = '<div class="trn-h" style="margin-top:14px">Waiting for your approval <span class="pill warn">' + l.length + '</span></div><div class="hint" style="margin-bottom:6px">These students registered with ' + (team ? 'a referral code of yours or of a trainer below you' : 'your referral code') + '. They cannot log in until ' + (team ? 'they are approved' : 'you approve them') + '.</div>' +
          table(['Name', 'Login', 'Mobile', 'Class'].concat(team ? ['Trainer'] : [], ['Registered on', '']), l.map(s => '<tr><td class="left"><b>' + esc(s.name || '-') + '</b>' + (s.course ? '<div><span class="pill ok" title="A student who is in already, and asks to join this course too">Another course</span></div>' : '') + (s.again ? '<div><span class="pill warn" title="You declined this ' + (s.course ? 'request' : 'student') + ' before">Asks again</span></div>' : '') + '</td><td>' + esc(s.login) + '</td><td>' + esc(s.phone || '-') + '</td><td class="left">' + esc(s.label || s.code) + '</td>' + (team ? '<td class="left">' + (s.mine === false ? esc(s.by || 'Another trainer') : '<b>You</b>') + '</td>' : '') + '<td>' + esc(new Date(s.at).toLocaleString('en-IN')) + '</td><td class="actions"><button class="btn sm green" data-ok="' + esc(key(s)) + '">Approve</button><button class="btn sm red" data-no="' + esc(key(s)) + '">Decline</button></td></tr>'), 'stWaitTable') +
          (l.length > 1 ? '<div class="btnrow" style="margin-top:6px"><button class="btn green" id="stOkAll">Approve all ' + l.length + '</button></div>' : '');
        const bell = () => { if (global.Bell) Bell.pull(); if (here()) again(); };
        const ok = async (keys) => { const rows = keys.map(of), first = rows.filter(s => !s.course).map(s => s.id); let done = first.length ? await Students.approve(first) : false; for (const s of rows.filter(s => s.course)) done = await Students.approveCourse(s) || done; if (done) bell(); };
        // (a server that does not know the decline yet removes the login, as before)
        const decline = (s) => s.course ? Companies.rpc('student_course_decide', { student_in: s.id, code_in: s.code, approve: false }).then(x => { if (x && x.error) throw new Error(x.error); }) : Companies.rpc('student_decline', { student_in: s.id }).then(x => { if (x && x.error) throw new Error(x.error); }, e => { if (e.status !== 404) throw e; return Students.call({ action: 'remove', id: s.id }); });
        $$('[data-ok]', root).forEach(b => b.onclick = () => { b.disabled = true; ok([b.dataset.ok]).then(() => { b.disabled = false; }); });
        if ($('#stOkAll')) $('#stOkAll').onclick = () => UI.confirm('Approve all', 'Approve all ' + l.length + ' students who are waiting? They can log in at once.', () => ok(l.map(key)), 'Approve');
        $$('[data-no]', root).forEach(b => b.onclick = () => { const s = of(b.dataset.no); UI.confirm(s.course ? 'Decline course request' : 'Decline student', s.course ? 'Decline the request of ' + (s.name || s.login) + ' (' + s.login + ') to join ' + (s.label || s.code) + '? The student stays in the present course' + (s.again ? '. This is the second time: the student cannot ask for this course again.' : ', and may ask for this one once more.') : 'Decline ' + (s.name || s.login) + ' (' + s.login + ')? The student is told at the next login, and may try the practice as a DEMO user for ' + Students.DEMO + ' minutes' + (s.again ? '. This is the second time: the student cannot ask again.' : ' and ask for your approval once more.') + ' The place of the referral code is free again.', () => decline(s).then(() => { UI.toast((s.name || s.login) + ' declined'); bell(); }, e => UI.toast(e.message, 6000)), 'Decline'); });
      }, () => { /* a server without the approval */ });
    },
    /* The log of a student (server/supabase/student_logs.sql, student_log): what the login did and what was done to
       it, the latest first - the registration and the approval, every login with its device, a lock, the licence, the
       practice GST registration, and each record saved in the practice books. Opened from the name of the student or
       the Logs button; a box narrows it down, More brings the earlier ones, and Excel takes what is shown. */
    LOG_WHAT: { registered: 'Registered', approved: 'Approved', declined: 'Declined', asked_again: 'Asked for approval again', demo: 'Demo started', licence: 'Licence', locked: 'Login locked', unlocked: 'Login unlocked',
      released: 'Removed from the trainer', joined: 'Joined a trainer', login: 'Logged in', logout: 'Logged out', gst_submitted: 'GST registration: sent for approval', gst_edited: 'GST registration: corrected by the trainer',
      gst_approved: 'GST registration: approved', gst_rejected: 'GST registration: rejected', course_asked: 'Asked to join a course', course_approved: 'Course approved', course_declined: 'Course declined', saved: 'Saved', deleted: 'Deleted' },
    LOG_PILL: { approved: 'ok', gst_approved: 'ok', course_approved: 'ok', unlocked: 'ok', licence: 'ok', declined: 'bad', gst_rejected: 'bad', course_declined: 'bad', locked: 'bad', deleted: 'bad', released: 'bad', login: '', logout: '' },
    // The kind of record behind a key of the books ("inv:0007", "trn:ret:36AAAPA1234A1Z5.122026.3B")
    LOG_KEYS: [['trn:reg:', 'GST registration application'], ['trn:msr:', 'Multistate registration'], ['trn:ret:', 'GST return'], ['trn:itu:', 'Income tax user'], ['trn:itr:', 'Income tax return'], ['trn:itc:', 'Income tax challan'], ['trn:fds:', 'FAST-DS declaration'],
      ['trn:tan:', 'TAN'], ['trn:tdc:', 'TDS challan'], ['trn:tdr:', 'TDS statement'], ['trn:tdf:', 'TDS form'], ['trn:gsf:', 'GST form'], ['trn:mco:', 'MCA company'], ['trn:mcf:', 'MCA form'], ['trn:pfe:', 'PF / ESI establishment'], ['trn:pfm:', 'PF / ESI employee'], ['trn:pfr:', 'PF return'], ['trn:esr:', 'ESI contribution'], ['trn:pff:', 'PF form'], ['trn:', 'Training record'],
      ['inv:', 'Invoice'], ['dc:', 'Delivery challan'], ['pur:', 'Purchase'], ['note:', 'Credit / debit note'], ['jrn:', 'Voucher'], ['exp:', 'Expense'], ['contact:', 'Contact'], ['item:', 'Item'], ['acct:', 'Account'], ['bnk:', 'Bank entry'], ['company', 'Company profile']],
    logKind(k) { const m = Students.LOG_KEYS.find(x => String(k || '').indexOf(x[0]) === 0); return m ? m[1] : 'Record'; },
    // One event in words: [what happened, the details]
    logLine(e) {
      const d = e.detail || {}, day = (v) => { const t = Date.parse(v); return t ? fmtD(new Date(t)) : ''; }, w = e.what, label = Students.LOG_WHAT[w] || w;
      if (w === 'saved' || w === 'deleted') { const k = String(e.k || ''), id = k.indexOf('trn:ret:') === 0 ? k.slice(8).replace(/\./g, ' · ') : ''; return [label + ': ' + Students.logKind(k), [d.no, d.name, id, d.date, d.status ? 'Status ' + d.status : '', d.new ? 'new' : ''].filter(Boolean).join(' · ')]; }
      if (w === 'login' || w === 'logout') return [label, [d.kind === 'app' ? 'Android app' : 'Browser', d.agent ? Students.agentName(d.agent) : '', d.device ? 'device ' + d.device + '…' : '', d.first ? 'first login from this device' : '', d.logins ? d.logins + ' logins from this device so far' : ''].filter(Boolean).join(' · ')];
      if (w === 'registered') return [label, [d.made_by_trainer ? 'login made by the trainer' : 'registered with the referral code ' + (d.code || ''), d.trainer ? 'trainer ' + d.trainer : ''].filter(Boolean).join(' · ')];
      if (w === 'licence' || w === 'demo') return [label, d.till ? 'till ' + day(d.till) : ''];
      if (w === 'locked') return [label, 'switched devices while still logged in' + (d.switches ? ' (' + d.switches + ' times)' : '')];
      if (/^gst_/.test(w)) return [label, [d.legal, d.pan ? 'PAN ' + d.pan : '', d.arn ? 'ARN ' + d.arn : '', d.gstin ? 'GSTIN ' + d.gstin : '', d.reason ? 'Reason: ' + d.reason : '', d.again ? 'sent again' : ''].filter(Boolean).join(' · ')];
      if (/^course_/.test(w)) return [label, [d.course, d.code ? 'code ' + d.code : '', d.again ? 'asked again' : ''].filter(Boolean).join(' · ')];
      return [label, [d.trainer ? 'trainer ' + d.trainer : '', d.code ? 'code ' + d.code : '', d.times ? d.times + ' time(s)' : ''].filter(Boolean).join(' · ')];
    },
    // "Chrome on Windows" out of what a browser says it is
    agentName(a) { a = String(a || ''); const b = /Edg\//.test(a) ? 'Edge' : /OPR\//.test(a) ? 'Opera' : /Chrome\//.test(a) ? 'Chrome' : /Firefox\//.test(a) ? 'Firefox' : /Safari\//.test(a) ? 'Safari' : /okhttp|Dalvik/i.test(a) ? 'BlitzBook app' : '', o = /Android/.test(a) ? 'Android' : /iPhone|iPad/.test(a) ? 'iPhone / iPad' : /Windows/.test(a) ? 'Windows' : /Mac OS/.test(a) ? 'Mac' : /Linux/.test(a) ? 'Linux' : ''; return [b, o].filter(Boolean).join(' on '); },
    log(s) {
      if (!s) return;
      const all = []; let more = false, busy = false, total = 0;
      const bg = UI.modal({ title: 'Log of ' + (s.name || s.login), wide: true, body: '<div class="small muted" style="margin-bottom:8px">' + esc(s.login) + '</div>' +
        '<div class="btnrow" style="margin-bottom:8px"><input id="slFind" class="inp" style="max-width:320px" placeholder="Find in the log (login, GST, invoice, a date…)" autocomplete="off"><button class="btn sm outline" id="slXls">Excel</button><span class="small muted" id="slCount"></span></div>' +
        '<div id="slList" style="max-height:60vh;overflow:auto"><div class="hint">Loading the log…</div></div><div class="btnrow" style="margin-top:8px"><button class="btn sm" id="slMore" style="display:none">Earlier events</button></div>', buttons: [{ label: 'Close', cls: 'outline' }] });
      const when = (v) => { const t = new Date(v); return isNaN(t) ? '' : fmtD(t) + ' ' + U.pad(t.getHours()) + ':' + U.pad(t.getMinutes()) + ':' + U.pad(t.getSeconds()); };
      const rows = () => { const q = String(($('#slFind', bg) || {}).value || '').trim().toLowerCase(); return all.map(e => { const l = Students.logLine(e); return { e, at: when(e.at), what: l[0], detail: l[1] }; }).filter(r => !q || (r.at + ' ' + r.what + ' ' + r.detail + ' ' + (r.e.k || '')).toLowerCase().includes(q)); };
      const draw = () => { if (!bg.isConnected) return; const l = rows();
        $('#slList', bg).innerHTML = table(['Date and time', 'Event', 'Details'], l.map(r => '<tr><td style="white-space:nowrap">' + esc(r.at) + '</td><td class="left"><span class="pill ' + (Students.LOG_PILL[r.e.what] === undefined ? 'warn' : Students.LOG_PILL[r.e.what]) + '">' + esc(r.what) + '</span></td><td class="left">' + esc(r.detail) + '</td></tr>'), 'slTable', all.length ? 'Nothing in the log matches.' : 'Nothing is in the log of this student yet.');
        $('#slCount', bg).textContent = l.length + (l.length === all.length ? '' : ' of ' + all.length) + ' shown' + (total > all.length ? ' · ' + total + ' in all' : ''); $('#slMore', bg).style.display = more ? '' : 'none'; };
      const load = () => { if (busy) return; busy = true;
        Companies.rpc('student_log', Object.assign({ student_in: s.id, most: 300 }, all.length ? { before_in: all[all.length - 1].at } : {})).then(r => { busy = false; if (!bg.isConnected) return; if (!r || r.error) throw new Error((r && r.error) || 'no answer');
          const seen = new Set(all.map(e => e.id)); (r.events || []).forEach(e => { if (!seen.has(e.id)) all.push(e); }); more = r.more === true; total = num(r.total); draw(); },
        ).catch(e => { busy = false; if (bg.isConnected && !all.length) $('#slList', bg).innerHTML = '<div class="empty">' + esc(U.withHelp(e.status === 404 || /not find|does not exist/i.test(e.message || '') ? 'The logs of students are not set up on the server yet (run server/supabase/student_logs.sql).' : 'The log could not be loaded: ' + (e.message || 'no connection') + '.')) + '</div>'; else if (bg.isConnected) UI.toast(U.withHelp('The earlier events could not be loaded: ' + (e.message || 'no connection')), 6000); }); };
      $('#slFind', bg).oninput = draw; $('#slMore', bg).onclick = load;
      $('#slXls', bg).onclick = () => { const l = rows(); if (!l.length) { UI.toast('Nothing to export'); return; } const cell = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
        const csv = '\ufeff' + [['Date and time', 'Event', 'Details', 'Record'].map(cell).join(',')].concat(l.map(r => [r.at, r.what, r.detail, r.e.k || ''].map(cell).join(','))).join('\r\n');
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = 'log-' + String(s.login).replace(/[^a-z0-9._-]+/gi, '_') + '.csv'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); };
      load();
    },
    /* Student logins that are locked (used on another device 2 times while logged in on one, server/supabase/devices.sql):
       the trainer sees and unlocks their own, a master admin everybody's. */
    locks(root, here, again) {
      Companies.rpc('student_locks').then(r => {
        if (!here() || !r || !(r.locked || []).length) return;
        $('#stLocks').innerHTML = '<div class="trn-h" style="margin-top:14px">Locked student logins <span class="pill bad">' + r.locked.length + '</span></div><div class="hint" style="margin-bottom:6px">Switched devices while still logged in on one (max 2 devices allowed). The student cannot open the books until the login is unlocked.</div>' +
          table(['Login ID', 'Name', 'Device ID', 'Trainer', 'Locked on', ''], r.locked.map(s => '<tr><td><b>' + esc(s.login) + '</b></td><td class="left">' + esc(s.name) + '</td><td style="font-size:11px;word-break:break-all;max-width:120px" title="' + esc(s.device || '-') + '">' + esc(s.device ? s.device.slice(0, 12) + '…' : '-') + '</td><td class="left">' + esc(s.mine ? 'You' : s.by || '-') + '</td><td>' + esc(new Date(s.locked_at).toLocaleString('en-IN')) + '</td><td class="actions"><button class="btn sm green" data-ul="' + esc(s.id) + '">Unlock</button></td></tr>'), 'stLockTable');
        $$('[data-ul]', root).forEach(b => b.onclick = () => { const s = r.locked.find(x => x.id === b.dataset.ul); UI.confirm('Unlock student login', 'Unlock the login of ' + (s.name || s.login) + '? The count of device changes starts again from nothing.', () => Apps.viaFn({ action: 'unlock', id: s.id }, () => Companies.rpc('student_unlock', { student_in: s.id })).then(x => { if (x && x.error) throw new Error(x.error); UI.toast('The login of ' + (s.name || s.login) + ' is unlocked' + (x && x.mailed === true ? '. The student is told by email' : ''), 3500, 'ok'); if (global.Bell) Bell.pull(); if (here()) again(); }).catch(e => UI.toast(e.message || 'No connection', 6000)), 'Unlock'); });
      }, () => { /* a server without devices.sql: nothing is ever locked */ });
    },
    // Referral codes: made here, typed by a student on Create Account (or brought by the link #ref=CODE)
    // Where the students log in: the web address of the training company (Company Profile > Web Address), or the site's own
    slug: () => String((App.user && Store.peek(App.user.id, 'training_slug', '')) || ''),
    /* Where the students log in: the name of its own of the training company, https://practice.blitzbook.co.in/, once
       that name is set up (Brand.named: asked of the name itself by loadSite, kept a day); blitzbook.co.in/<slug> until then. */
    named: (s) => !!(s && global.Brand && Brand.hosted() && (Brand.atName(s) || Brand.namedNow(s) === true)),
    site: () => { const s = Students.slug(); return !s ? 'https://blitzbook.co.in' : Students.named(s) ? 'https://' + Brand.address(s, true) + '/' : 'https://blitzbook.co.in/' + s; },
    loadSite() {
      const u = App.user, l = u ? Store.peek(u.id, 'training_cos', []) : [], cid = Array.isArray(l) ? (l.includes(Store.cid) ? Store.cid : l[0]) : '';
      if (!cid || !Students.available()) return Promise.resolve('');
      const named = (s) => s && global.Brand && Brand.hosted() ? Promise.resolve(Brand.named(s)).then(() => s, () => s) : s;
      return Companies.rpc('company_slug', { cid }).then(s => { if (App.user === u && typeof s === 'string') Store.poke(u.id, 'training_slug', s); return named(Students.slug()); }, () => named(Students.slug()));
    },
    refLink: (code) => (Students.slug() ? Students.site() : /^https?:/.test(location.protocol) ? location.origin + location.pathname.replace(/[^/]*$/, '') : 'https://blitzbook.co.in/') + '#ref=' + code,
    refState: (r) => r.pay_state === 'due' ? ['Payment due', 'warn'] : r.pay_state === 'asked' ? ['Waiting for approval', 'warn'] : r.pay_state === 'declined' ? ['Payment declined', 'bad'] : !r.active ? ['Closed', 'bad'] : r.expires_at && Date.parse(r.expires_at) < Date.now() ? ['Expired', 'bad'] : num(r.used) >= num(r.max_uses) ? ['Full', 'warn'] : ['Open', 'ok'],
    // Open till: the day, and the time too of a code made for minutes (open for less than two days)
    refTill: (x) => { const d = new Date(x.expires_at); return fmtD(d) + (d - new Date(x.created_at) < 2 * 86400000 ? ' ' + U.pad(d.getHours()) + ':' + U.pad(d.getMinutes()) : ''); },
    refSaid: (e) => /Unknown action/.test(e.message || '') ? 'Referral codes are not set up on the server yet.' : e.message || 'no connection',
    referrals(root, here, again) {
      Students.call({ action: 'referrals' }).then(r => {
        if (!here()) return;
        const list = r.referrals || [];
        $('#stRefs').innerHTML = table(['Code', 'Class', '#Registered', 'Open till', 'Status', ''], list.map(x => { const st = Students.refState(x); return '<tr><td><b>' + esc(x.code) + '</b></td><td class="left">' + esc(x.label) + (x.valid_minutes ? '<div class="small muted">Logins work free for ' + num(x.valid_minutes) + ' minutes from the registration, without approval</div>' : '') + (x.valid_until ? '<div class="small muted">Logins work till ' + esc(fmtD(new Date(x.valid_until))) + ', no licence needed</div>' : x.pay_state && x.pay_state !== 'paid' ? '<div class="small muted">Logins work for ' + num(x.days || Students.DAYS) + ' days from the approval of its payment (₹ ' + Students.rs(num(x.max_uses) * Students.PRICE) + ')</div>' : '') + '</td><td class="num">' + num(x.used) + ' of ' + num(x.max_uses) + '</td><td>' + esc(x.expires_at ? Students.refTill(x) : '-') + '</td><td><span class="pill ' + st[1] + '">' + st[0] + '</span></td><td class="actions">' + (st[0] === 'Open' ? '<button class="btn sm" data-rs="' + esc(x.code) + '">Share</button>' : '') + (x.pay_state === 'due' || x.pay_state === 'declined' ? '<button class="btn sm green" data-rp="' + esc(x.code) + '">Pay</button>' : '') + (x.pay_state && x.pay_state !== 'paid' ? (x.pay_state === 'asked' || num(x.used) ? '' : '<button class="btn sm red outline" data-rx="' + esc(x.code) + '">Remove</button>') : '<button class="btn sm outline" data-rt="' + esc(x.code) + '">' + (x.active ? 'Close' : 'Open again') + '</button>') + '</td></tr>'; }), 'stRefTable', 'No referral code yet. Press Create referral code.');
        $$('[data-rs]', root).forEach(b => b.onclick = () => Students.share(list.find(x => x.code === b.dataset.rs)));
        $$('[data-rp]', root).forEach(b => b.onclick = () => { const x = list.find(y => y.code === b.dataset.rp); Students.pay({ kind: 'referral', code: x.code, label: x.label, qty: num(x.max_uses), days: num(x.days || Students.DAYS) }, again); });
        $$('[data-rx]', root).forEach(b => b.onclick = () => UI.confirm('Remove referral code', 'Remove the referral code ' + b.dataset.rx + '? Nobody has registered with it and it is not paid for.', () => Companies.rpc('student_referral_remove', { code_in: b.dataset.rx }).then(r => { Companies.checked(r, 'Referral code'); UI.toast('Referral code ' + b.dataset.rx + ' removed', 3000, 'ok'); if (here()) again(); }).catch(e => UI.toast(Students.paySaid(e), 6000)), 'Remove'));
        $$('[data-rt]', root).forEach(b => b.onclick = () => { const x = list.find(y => y.code === b.dataset.rt); b.disabled = true; Students.call({ action: 'referral_set', code: x.code, active: !x.active }).then(() => { if (here()) again(); }, e => { b.disabled = false; UI.toast(Students.refSaid(e), 6000); }); });
      }, e => { if (here()) $('#stRefs').innerHTML = '<div class="empty">' + esc(U.withHelp(Students.refSaid(e))) + '</div>'; });
    },
    share(x, done) {
      const link = Students.refLink(x.code), text = 'Register on BlitzBook as my student' + (x.label ? ' (' + x.label + ')' : '') + ': open ' + link + ' or type the referral code ' + x.code + ' on Create Account.';
      UI.modal({ title: 'Referral code' + (x.label ? ': ' + x.label : ''), body: '<p class="trn-num" id="stCode">' + esc(x.code) + '</p><p>Give the code to your students, or send them this link, which opens Create Account with the code filled in:</p><p style="overflow-wrap:anywhere;user-select:all"><b id="stLink">' + esc(link) + '</b></p><div class="hint">Each student registers with their own mobile number, email and password, and an OTP sent to the email. They see your name; you see their name and their email, and approve them under Student Logins before they can log in.</div>',
        buttons: [{ label: 'Copy message', cls: 'outline', onClick: () => { const no = () => UI.toast('Copying is not allowed here: select the link and copy it'); try { navigator.clipboard.writeText(text).then(() => UI.toast('Copied', 2500, 'ok'), no); } catch (e) { no(); } return false; } }, { label: 'Done', cls: 'green', onClick: done }] });
    },
    /* A referral code is made with the number of students and the days their logins work (90 at most), and is paid
       for: ₹ PRICE a student, by UPI, approved by the Master Admin (server/supabase/student_upi.sql). It is open from
       the approval. */
    VALID_MOST: 90, rs: (n) => Math.round(num(n)).toLocaleString('en-IN'),
    referral(done) {
      const bg = UI.modal({ title: 'Create referral code', body: UI.field('Class or batch', UI.input('srName', '', { placeholder: 'e.g. B.Com 2nd year, Section A' }), { req: true }) + '<div class="grid2 keep2">' + UI.field('How many students', UI.input('srMax', '50', { type: 'number', attrs: ' min="1" max="300" step="1"' }), { req: true }) + UI.field('Validity (days)', UI.input('srDays', '30', { type: 'number', attrs: ' min="1" max="' + Students.VALID_MOST + '" step="1"' }), { req: true, hint: Students.VALID_MOST + ' days at most' }) + '</div><p class="trn-num" id="srTotal"></p><div class="hint">The code is open, and the logins of the students who register with it work, for the validity, counted from the day its payment is approved. It is paid for by UPI in the next step: ₹' + Students.PRICE + ' a student.</div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Create and pay', cls: 'green', onClick: (bg) => {
          const label = String(UI.val('srName', bg)).trim(), whole = (id, most) => { const v = num(UI.val(id, bg)); return v >= 1 && v <= most && v === Math.floor(v) ? v : 0; }, max = whole('srMax', 300), days = whole('srDays', Students.VALID_MOST);
          if (!label) { UI.mark('srName', true, bg); UI.toast('Give the name of the class or the batch'); return false; }
          if (!max) { UI.mark('srMax', true, bg); UI.toast('Between 1 and 300 students can register with a code'); return false; }
          if (!days) { UI.mark('srDays', true, bg); UI.toast('The validity is 1 to ' + Students.VALID_MOST + ' days'); return false; }
          const btn = $('.mf .btn.green', bg); btn.disabled = true;
          Companies.rpc('student_referral_new', { label_in: label, max_in: max, days_in: days }).then(r => { Companies.checked(r, 'Referral code'); bg.remove(); if (done) done(); Students.pay({ kind: 'referral', code: r.code, label, qty: max, days }, done); }).catch(e => { btn.disabled = false; UI.toast(Students.paySaid(e), 6000); });
          return false;
        } }] });
      const total = () => { const c = Math.max(0, Math.floor(num(UI.val('srMax', bg)))); $('#srTotal', bg).textContent = c + ' × ₹' + Students.PRICE + ' = ₹ ' + Students.rs(c * Students.PRICE); }; $('#srMax', bg).addEventListener('input', total); total();
    },
    /* Paying BlitzBook by UPI: the QR (or, on a phone, the UPI app), the amount, and the reference number the UPI app
       gives for the payment. "Ask for approval" sends it to the Master Admin, who approves once the money is in:
       a referral code then opens, licences are added. x: { kind: 'referral', code, label, qty, days } or
       { kind: 'licences', qty, give: [student ids] } */
    UPI: 'blitztaxing@naviaxis', UPI_QR: 'icons/upi-blitztaxing.jpg',
    paySaid: (e) => e && e.status === 404 ? 'Paying by UPI is not set up on the server yet.' : (e && e.message) || 'No connection',
    pay(x, done) {
      const amount = x.qty * Students.PRICE, what = x.kind === 'referral' ? 'Referral code ' + x.code + (x.label ? ' (' + x.label + ')' : '') + ': ' + Students.plural(x.qty) + ', ' + x.days + ' days' : x.qty + ' student licences',
        link = 'upi://pay?pa=' + encodeURIComponent(Students.UPI) + '&pn=' + encodeURIComponent('BlitzBook') + '&am=' + amount + '&cu=INR&tn=' + encodeURIComponent(x.kind === 'referral' ? 'BlitzBook ' + x.code : 'BlitzBook ' + x.qty + ' licences');
      UI.modal({ title: 'Pay by UPI', body: '<p>' + esc(what) + '</p><p class="trn-num" id="spAmt">₹ ' + Students.rs(amount) + '</p>' +
          '<div style="text-align:center"><img id="spQr" src="' + esc(Students.UPI_QR) + '" alt="UPI QR code of ' + esc(Students.UPI) + '" style="max-width:240px;width:100%;border:1px solid var(--border);border-radius:12px"><p style="margin:6px 0">UPI ID: <b style="user-select:all" id="spUpi">' + esc(Students.UPI) + '</b></p>' + (/Android|iPhone|iPad/i.test(navigator.userAgent) ? '<p><a class="btn sm blue" href="' + esc(link) + '">Open my UPI app</a></p>' : '') + '</div>' +
          '<div class="hint" style="margin-bottom:8px"><b>1.</b> Scan the QR with any UPI app (or pay to the UPI ID) and pay exactly <b>₹ ' + Students.rs(amount) + '</b>. <b>2.</b> Type the UPI reference (UTR) number your app shows for the payment. <b>3.</b> Ask for approval: ' + (x.kind === 'referral' ? 'the code opens for your students' : 'the licences are added') + ' once BlitzBook has approved the payment.</div>' +
          UI.field('UPI reference (UTR) number of your payment', UI.input('spUtr', '', { placeholder: '12 digits, e.g. 412345678901', attrs: ' maxlength="40" inputmode="numeric" autocomplete="off"' }), { req: true }),
        buttons: [{ label: 'Pay later', cls: 'outline', onClick: () => { if (x.kind === 'referral') UI.toast('The code ' + x.code + ' waits for its payment: press Pay beside it under Referral codes', 6000); } }, { label: 'I have paid: ask for approval', cls: 'green', onClick: (bg) => {
          const utr = String(UI.val('spUtr', bg)).replace(/\s/g, '').toUpperCase();
          if (!/^[A-Z0-9]{6,40}$/.test(utr)) { UI.mark('spUtr', true, bg); UI.toast('Type the UPI reference (UTR) number of your payment: the 12 digits your UPI app shows for it', 6000); return false; }
          const btn = $('.mf .btn.green', bg); btn.disabled = true;
          Companies.rpc('student_pay_ask', { kind_in: x.kind, code_in: x.code || '', qty_in: x.qty, utr_in: utr, give_in: x.give || [] }).then(r => { Companies.checked(r, 'Payment'); bg.remove();
            UI.alert('Sent for approval', 'Your payment of ₹ ' + Students.rs(amount) + ' (UPI reference ' + utr + ') is sent to BlitzBook for approval.\n\n' + (x.kind === 'referral' ? 'The referral code ' + x.code + ' opens as soon as it is approved: its ' + Students.plural(x.qty) + ' can then register, and their logins work for ' + x.days + ' days.' : 'The ' + x.qty + ' licences are added as soon as it is approved' + ((x.give || []).length ? ', ' + (x.give.length === 1 ? 'one' : x.give.length) + ' of them to the student' + (x.give.length === 1 ? '' : 's') + ' you chose' : '') + '.'), done); }).catch(e => { btn.disabled = false; UI.toast(Students.paySaid(e), 7000); });
          return false;
        } }] });
    },
    /* The payments: to the trainer, their own with what became of each; to a Master Admin, those of everybody that wait,
       with Approve and Decline (student_pay_list, student_pay_decide) */
    payments(root, here, again) {
      Companies.rpc('student_pay_list').then(r => {
        if (!here() || !r || typeof r !== 'object') return;
        const PILL = { asked: ['Waiting for approval', 'warn'], approved: ['Approved', 'ok'], declined: ['Declined', 'bad'] }, what = (p) => p.kind === 'referral' ? 'Referral code <b>' + esc(p.code) + '</b>' + (p.label ? ' · ' + esc(p.label) : '') + ' · ' + Students.plural(num(p.qty)) + (p.days ? ' · ' + num(p.days) + ' days' : '') : '<b>' + num(p.qty) + '</b> student licences' + (num(p.students) ? ' · ' + num(p.students) + ' to be added at once' : '');
        const wait = Array.isArray(r.waiting) ? r.waiting : [], mine = Array.isArray(r.mine) ? r.mine : [];
        $('#stPay').innerHTML = (r.master && wait.length ? '<div class="trn-h" style="margin-top:14px">Payments waiting for your approval <span class="pill warn">' + wait.length + '</span></div><div class="hint" style="margin-bottom:6px">Paid by UPI to ' + esc(Students.UPI) + '. Check that the amount came with this reference number, then approve: the referral code opens, or the licences are added.</div>' +
            table(['Asked on', 'By', 'For', '#Amount', 'UPI reference', ''], wait.map(p => '<tr><td>' + esc(fmtD(new Date(p.at))) + '</td><td class="left">' + esc(p.by || '-') + (p.phone ? '<div class="small muted">' + esc(p.phone) + '</div>' : '') + '</td><td class="left">' + what(p) + '</td><td class="num">₹ ' + Students.rs(num(p.amount)) + '</td><td><b style="user-select:all">' + esc(p.utr) + '</b></td><td class="actions"><button class="btn sm green" data-pok="' + esc(p.id) + '">Approve</button><button class="btn sm red outline" data-pno="' + esc(p.id) + '">Decline</button></td></tr>'), 'stPayWait', '') : '') +
          (mine.length ? '<div class="trn-h" style="margin-top:14px">Your payments</div>' + table(['Asked on', 'For', '#Amount', 'UPI reference', 'Status'], mine.slice(0, 10).map(p => { const st = PILL[p.status] || PILL.asked; return '<tr><td>' + esc(fmtD(new Date(p.at))) + '</td><td class="left">' + what(p) + '</td><td class="num">₹ ' + Students.rs(num(p.amount)) + '</td><td>' + esc(p.utr) + '</td><td><span class="pill ' + st[1] + '">' + st[0] + '</span>' + (p.note ? '<div class="small muted">' + esc(p.note) + '</div>' : '') + '</td></tr>'; }), 'stPayMine', '') : '');
        const decide = (id, ok, note) => Companies.rpc('student_pay_decide', { id_in: id, approve_in: ok, note_in: note || '' }).then(d => { Companies.checked(d, 'Payment'); UI.toast(!ok ? 'Payment declined' : d.kind === 'referral' ? 'Approved: the referral code ' + d.code + ' is open for its ' + Students.plural(num(d.qty)) : 'Approved: ' + num(d.qty) + ' licences credited' + (num(d.added) ? ', ' + num(d.added) + ' added to students' : ''), 6000, 'ok'); if (global.Bell && Bell.pull) Bell.pull(); if (here()) again(); }).catch(e => UI.toast(Students.paySaid(e), 7000));
        $$('[data-pok]', root).forEach(b => b.onclick = () => { const p = wait.find(y => y.id === b.dataset.pok); UI.confirm('Approve payment', 'Approve ₹ ' + Students.rs(num(p.amount)) + ' from ' + (p.by || p.phone || 'the trainer') + ' (UPI reference ' + p.utr + ')?\n\n' + (p.kind === 'referral' ? 'The referral code ' + p.code + ' opens for ' + Students.plural(num(p.qty)) + ', for ' + num(p.days || Students.DAYS) + ' days from now.' : num(p.qty) + ' licences are credited' + (num(p.students) ? ', and added to the ' + num(p.students) + ' chosen student(s)' : '') + '.'), () => decide(p.id, true), 'Approve'); });
        $$('[data-pno]', root).forEach(b => b.onclick = () => { const p = wait.find(y => y.id === b.dataset.pno); UI.prompt('Decline payment', 'Why (the trainer is shown this)', 'The payment was not received', (v) => decide(p.id, false, String(v || '').trim())); });
      }, () => { /* a server without student_upi.sql: nothing to show */ });
    },
    // What to hand to the students: shown once, with a sheet to print or keep
    made(rows, done) {
      UI.modal({ title: rows.length === 1 ? 'Student login made' : rows.length + ' student logins made', wide: rows.length > 1, body: '<p>Give ' + (rows.length === 1 ? 'this login ID and password to the student' : 'each student their login ID and password') + '. They log in at <b id="stAt">' + esc(Students.site()) + '</b>. The password' + (rows.length === 1 ? ' is' : 's are') + ' shown only now.</p>' +
        table(['Name', 'Login ID', 'Password'], rows.map(r => '<tr><td class="left">' + esc(r.name) + '</td><td><b class="st-login">' + esc(r.login) + '</b></td><td><b class="st-pw">' + esc(r.pw) + '</b></td></tr>'), 'stMade'),
        buttons: [{ label: 'Export Excel', cls: 'outline', onClick: () => { UI.xls('Student_Logins', ['Name', 'Login ID', 'Password', 'Log in at'], rows.map(r => [r.name, r.login, r.pw, Students.site()])); return false; } }, { label: 'Done', cls: 'green', onClick: done }] });
    },
    one(done) {
      const bg = UI.modal({ title: 'New student login', body: UI.field('Name of the student', UI.input('stName', ''), { req: true }) + UI.field('Login ID', UI.input('stLogin', '', { placeholder: 'e.g. ravi01', attrs: ' autocomplete="off" style="text-transform:lowercase"' }), { req: true, hint: '3 to 30 characters: small letters, digits, dot, dash or underscore. The student types this on the login page.' }) +
        UI.field('Password', UI.input('stPw', newPw(), { attrs: ' autocomplete="off"' }), { req: true, hint: '6 or more characters with a letter, a number and a special character. You give it to the student.' }),
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Create', cls: 'green', onClick: (bg) => {
          const name = String(UI.val('stName', bg)).trim(), login = String(UI.val('stLogin', bg)).trim().toLowerCase(), pw = String(UI.val('stPw', bg));
          if (!name) { UI.mark('stName', true, bg); UI.toast('Give the name of the student'); return false; }
          if (!LOGIN_RE.test(login)) { UI.mark('stLogin', true, bg); UI.toast('A login ID is 3 to 30 characters: small letters, digits, dot, dash or underscore'); return false; }
          if (!pwOk(pw)) { UI.mark('stPw', true, bg); UI.toast('The password needs 6 or more characters with a letter, a number and a special character'); return false; }
          Promise.resolve(pwHash(pw)).then(h => Students.call({ action: 'create', login, name, pw: h })).then(() => { bg.remove(); Students.made([{ name, login, pw }], done); }, e => UI.toast(e.message, 6000));
          return false;
        } }] });
      // The login ID follows the name until it is typed over
      let typed = false; $('#stLogin', bg).addEventListener('input', () => { typed = true; });
      $('#stName', bg).addEventListener('input', () => { if (!typed) $('#stLogin', bg).value = String(UI.val('stName', bg)).toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 24); });
    },
    many(done) {
      UI.modal({ title: 'Several student logins at once', body: UI.field('Prefix of the login IDs', UI.input('smPre', '', { placeholder: 'e.g. bcom2a', attrs: ' autocomplete="off" style="text-transform:lowercase"' }), { req: true, hint: 'The logins are the prefix and a number: bcom2a01, bcom2a02 ...' }) + '<div class="grid2 keep2">' + UI.field('How many', UI.input('smN', '30', { type: 'number', attrs: ' min="1" max="60" step="1"' }), { req: true }) + UI.field('Starting at number', UI.input('smFrom', '1', { type: 'number', attrs: ' min="1" step="1"' })) + '</div>' +
        '<div class="hint">Each login gets a password of its own. The names are Student 1, Student 2 ...; the list with the passwords is shown at the end and can be exported.</div><div class="hint bold" id="smSay"></div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Create', cls: 'green', onClick: (bg) => {
          const pre = String(UI.val('smPre', bg)).trim().toLowerCase(), n = Math.floor(num(UI.val('smN', bg))), from = Math.max(1, Math.floor(num(UI.val('smFrom', bg))) || 1);
          if (!/^[a-z0-9][a-z0-9._-]{1,23}$/.test(pre)) { UI.mark('smPre', true, bg); UI.toast('A prefix is 2 to 24 small letters, digits, dot, dash or underscore'); return false; }
          if (!(n >= 1 && n <= 60)) { UI.mark('smN', true, bg); UI.toast('Between 1 and 60 at a time'); return false; }
          const btn = $('.mf .btn.green', bg); btn.disabled = true;
          const rows = [], failed = [];
          (async () => {
            for (let i = 0; i < n; i++) {
              const no = from + i, login = pre + String(no).padStart(2, '0'), name = 'Student ' + no, pw = newPw();
              $('#smSay', bg).textContent = 'Making ' + login + ' (' + (i + 1) + ' of ' + n + ') …';
              try { await Students.call({ action: 'create', login, name, pw: await pwHash(pw) }); rows.push({ name, login, pw }); } catch (e) { failed.push(login + ': ' + e.message); if (e.status === 401 || /not set up|limit|most an account/i.test(e.message)) break; }
            }
            bg.remove();
            if (failed.length) UI.toast(failed.length + ' not made. ' + failed[0], 8000);
            if (rows.length) Students.made(rows, done); else done();
          })();
          return false;
        } }] });
    },
    password(s) {
      UI.modal({ title: 'Change password: ' + s.login, body: UI.field('New password', UI.input('spPw', newPw(), { attrs: ' autocomplete="off"' }), { req: true, hint: '6 or more characters with a letter, a number and a special character. Give it to ' + s.name + '.' }),
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Change', cls: 'green', onClick: (bg) => {
          const pw = String(UI.val('spPw', bg)); if (!pwOk(pw)) { UI.mark('spPw', true, bg); UI.toast('The password needs 6 or more characters with a letter, a number and a special character'); return false; }
          Promise.resolve(pwHash(pw)).then(h => Students.call({ action: 'password', id: s.id, pw: h })).then(() => { bg.remove(); Students.made([{ name: s.name, login: s.login, pw }], () => {}); }, e => UI.toast(e.message, 6000));
          return false;
        } }] });
    }
  };

  // ============================================================ the route
  const Training = {
    open(p) {
      p = p || {};
      if (!U.isIndia()) { frame('Training', 'home', card('Training', '<p>The training screens practise India\'s GST, income tax, TDS, PF and ESI. They are offered to a company whose country is India (Company Profile).</p>')); return; }
      // A composition taxpayer has returns of its own (traincomp.js), whatever link or bookmark is followed
      if (['gstr1', 'gstr3b', 'gstann'].includes(p.tab) && p.g) { const r = regByGstin(load(), p.g); if (bizOf(r).composition && !(r.cmp02 && (p.tab === 'gstann' || !/^\d{6}$/.test(p.fp || '') || !periodError(r, p.fp)))) return Ret.dashboard({ g: p.g }); }
      // (an entry of the menu for a form that is a button of the list of registrations says where it is: traingstf.js)
      if (p.tab === 'gstreg' && p.form && Training.GstF && Training.GstF.HINTS[p.form] && !p.id && !p.step) setTimeout(() => UI.toast(Training.GstF.HINTS[p.form], 8000), 60);
      switch (p.tab) {
        case 'gstreg': return p.step === 'a' ? Reg.partA() : p.step === 'msr' ? Msr.start() : p.step === 'cancel' && p.id ? Reg.cancelForm(p.id) : p.step === 'final' && p.id ? Reg.finalForm(p.id) : p.step === 'cmp04' && p.id ? Training.Comp.cmp04(p.id) : p.step === 'itc01' && p.id ? Training.Itc01.open(p.id) : p.step === 'itc03' && p.id ? Training.Itc03.open(p.id) : p.step === 'cmp02' && p.id ? Training.Comp.cmp02(p.id) : p.m ? Msr.cri(p.m, p.part) : p.id ? Reg.partB(p.id, p.part) : Reg.list();
        case 'gstret': return Ret.dashboard(p);
        case 'gstr1': return Ret.gstr1(p);
        case 'gstr3b': return Ret3.open(p);
        case 'gstann': return Ann.home(p);
        case 'gst2': return Training.Gst2.open(p);
        case 'gstx': return Training.GstX.open(p);
        case 'gstf': return Training.GstF.open(p);
        case 'mca': return Training.Mca.open(p);
        case 'gstled': return Training.Ledger.open(p);
        case 'itax': return Training.ITax.open(p);
        case 'tds': return Training.Tds.open(p);
        case '26as': return Training.F26AS.open(p);
        case 'fastds': return Training.FastDs.open(p);
        case 'pfesi': return Training.Pf.open(p);
        case 'students': return isStudent() ? Training.home() : Students.open();
        case 'board': return isStudent() || !Training.Board ? Training.home() : Training.Board.open();
        case 'mydash': return isStudent() || !Training.Board ? Training.home() : Training.Board.mine();
        case 'validity': return isStudent() || !Training.Validity ? Training.home() : Training.Validity.open();
        case 'companies': return isStudent() && Training.Cos ? Training.Cos.open() : Training.home();
        default: return Training.home();
      }
    },
    home() {
      const d = load(), regs = d.gst.regs, filed = Object.keys(d.gst.rets).filter(k => d.gst.rets[k].status === 'Filed').length;
      const root = frame('Training', 'home',
        (App.student && App.student() ? '<div class="hint" style="margin-bottom:10px">This is a <b>student login</b>' + (App.user.by ? ', made by ' + esc(App.user.by) : '') + ': the menu shows the accounts (Sales, Purchases, Records) and this Training group. The books here are your own practice books. To practise billing <b>without GST</b>, <b>with GST</b> and under the <b>composition scheme</b>, keep a company for each: <a href="#" id="trCosLink">My Companies</a>.</div>' + (HOME_FOLIO && Training.Folio ? '<div class="trn-h">My portfolio</div>' + Training.Folio.html() : '') + '<div id="trCourses"></div>' : '') +
        // Inside the Android app the home screen is the app's own, so the dashboard of a trainer (My students, or My dashboard
        // of an admin the company names: trainfolio.js) is shown here, where the app's Training tile opens
        (!isStudent() && global.Native && Native.android && Training.Board ? Training.Board.homeHtml() : '') +
        '<div class="trn-tiles wide">' +
          '<div class="trn-tile"><div class="th">GST<br><b>Registration</b></div><div class="tb">Apply in Form GST REG-01: Part A (TRN), Part B with its eleven tabs (ARN) in the form of 1 November 2026, approval, a dummy GSTIN, the registration certificate, amendment in Form GST REG-14, cancellation in Form GST REG-16 and the final return GSTR-10.<br><b>' + regs.length + '</b> application' + (regs.length === 1 ? '' : 's') + ', <b>' + regs.filter(r => r.gstin).length + '</b> GSTIN' + (regs.filter(r => r.gstin).length === 1 ? '' : 's') + '</div><div class="tf"><button class="btn sm green" data-to="gstreg">GST Registration</button></div></div>' +
          '<div class="trn-tile"><div class="th">GST<br><b>Returns: GSTR-1 and GSTR-3B</b></div><div class="tb">The Returns Dashboard, the tables of GSTR-1 (B2B, B2C, exports, notes, HSN, documents) and of GSTR-3B (3.1 to 6.1), the set-off of input tax credit, the challan and filing; CMP-08 and GSTR-4 for a composition taxpayer, CMP-02 and CMP-04 to join and leave the scheme, with ITC-03 and ITC-01 for the credit on stock.<br><b>' + filed + '</b> return' + (filed === 1 ? '' : 's') + ' filed</div><div class="tf"><button class="btn sm green" data-to="gstret">GST Returns</button></div></div>' +
'<div class="trn-tile"><div class="th">GST<br><b>GSTR-2A and GSTR-2B</b></div><div class="tb">What the suppliers reported: GSTR-2A as they file, GSTR-2B as drafted on the 14th, the credit that is available and the credit that is not, and table 4 of GSTR-3B filled from it.</div><div class="tf"><button class="btn sm green" data-to="gst2">GSTR-2A / 2B</button></div></div>' +
          '<div class="trn-tile"><div class="th">Income Tax<br><b>ITR-1 to ITR-4, e-Pay Tax</b></div><div class="tb">Register on the e-filing portal with a PAN, choose the form, file ITR-1, ITR-2, ITR-3 or ITR-4 section by section under the new or the old regime, pay the tax by challan, e-Verify and get the acknowledgement.<br><b>' + d.it.rets.filter(r => r.status === 'Filed').length + '</b> return' + (d.it.rets.filter(r => r.status === 'Filed').length === 1 ? '' : 's') + ' filed, <b>' + d.it.challans.length + '</b> challan' + (d.it.challans.length === 1 ? '' : 's') + '</div><div class="tf"><button class="btn sm green" data-to="itax">Income Tax</button></div></div>' +
          '<div class="trn-tile"><div class="th">TDS / TCS<br><b>TAN, challan and quarterly returns</b></div><div class="tb">Apply for a TAN (Form 135 or 134), deposit the tax by challan ITNS 281N, prepare Form 138, 140, 144 or 143 for the quarter, validate it, file it and issue the certificates.<br><b>' + d.tds.tans.filter(t => t.tan).length + '</b> TAN, <b>' + d.tds.rets.filter(r => r.status === 'Filed').length + '</b> filed</div><div class="tf"><button class="btn sm green" data-to="tds">TDS / TCS</button></div></div>' +
          '<div class="trn-tile"><div class="th">Income Tax<br><b>Form 168 and Form 26AS</b></div><div class="tb">The annual statement of a PAN, drawn from what was filed here: Form 168 from tax year 2026-27 (TDS and TCS, financial transactions, taxes paid, demand and refund, proceedings), and Form 26AS with its Parts I to X for the years before.</div><div class="tf"><button class="btn sm green" data-to="26as">Form 168 / 26AS</button></div></div>' +
          '<div class="trn-tile"><div class="th">Income Tax<br><b>FAST-DS 2026: Foreign Assets Disclosure</b></div><div class="tb">The Foreign Assets of Small Taxpayers Disclosure Scheme, 2026: the declaration in Form 1 with its types and annexures, the amount payable (60% of an undisclosed asset or income, or the fee of 1,00,000), the order in Form 2, the payment by Challan ITNS 289, Form 3 and the certificate in Form 4.<br><b>' + d.it.fds.filter(f => f.ack).length + '</b> declaration' + (d.it.fds.filter(f => f.ack).length === 1 ? '' : 's') + ' submitted.</div><div class="tf"><button class="btn sm green" data-to="fastds">FAST-DS 2026</button></div></div>' +
          '<div class="trn-tile"><div class="th">Payroll<br><b>PF and ESI</b></div><div class="tb">Register the establishment, add the employees with their pay, file the PF return (ECR) and the ESI contribution of a wage month and pay the challans: the wages of the Code on Social Security and the PF wage ceiling of 25,000 from 17 September 2026.<br><b>' + d.pf.ests.length + '</b> establishment' + (d.pf.ests.length === 1 ? '' : 's') + ', <b>' + d.pf.ecrs.concat(d.pf.esis).filter(r => r.status === 'Paid').length + '</b> paid</div><div class="tf"><button class="btn sm green" data-to="pfesi">PF / ESI</button></div></div></div>' +
        card('How a class uses it', '<ol style="margin:0 0 0 18px;padding:0;line-height:1.7"><li><b>GST Registration</b>: New Registration, Part A, the OTP, the TRN; Part B tab by tab; submit with EVC; Approve; the GSTIN and its certificate.</li><li>Make practice invoices and purchases under Sales and Purchases, dated in the month whose returns will be filed.</li><li><b>GST Returns</b>: choose the period; in GSTR-1 add the records (or Fill from my books), Generate Summary, File Statement.</li><li>In GSTR-3B press System generated GSTR-3B, take the input tax credit of table 4 from GSTR-2B, Proceed to Payment, Create Challan, Make Payment, File.</li><li><b>Income Tax</b>: Register, File Income Tax Return, choose the form, confirm its sections, Pay Now if tax is due, e-Verify.</li><li><b>TDS / TCS</b>: apply for a TAN, pay the tax deducted by challan, add the deductees of the quarter, validate and file.</li><li><b>Form 26AS</b>: view the tax credit statement of any PAN. TDS and TCS from filed statements, tax paid by challan, refunds from filed returns, SFT entries and GST turnover all appear automatically.</li><li><b>PF / ESI</b>: register the establishment, add the employees, make the PF return (ECR) and the ESI contribution of a month, approve and pay the challan.</li></ol><div class="hint" style="margin-top:8px">What is entered here stays in this browser, with the books that are open. It is never sent to the GST portal or the Income Tax Department.</div>'));
      $$('[data-to]', root).forEach(b => b.onclick = () => go({ tab: b.dataset.to }));
      if (isStudent()) Training.courses(root);
      if (Training.Folio) Training.Folio.wire(root);
      if (Training.Board && $('#bdHome', root)) Training.Board.home(root);
      if ($('#trCosLink', root)) $('#trCosLink', root).onclick = (e) => { e.preventDefault(); go({ tab: 'companies' }); };
    },
    /* My courses, on a student's Training page (server/supabase/referrals.sql, student_courses): the course the login
       registered with and every other one asked for since, each with where it stands. A student who is in joins another
       course of the institute with its referral code: the request goes to the trainer (the bell and a mail), who approves
       or declines; the login stays open meanwhile. One that was declined is asked once more. */
    courses(root) {
      const box = $('#trCourses', root), here = () => box.isConnected;
      if (!box || !Students.available()) return;
      const send = (code) => Sub.withToken(async (token) => {
        const res = await fetch(Sync.apiBase() + '/functions/v1/student', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: Sync.supabaseKey(), Authorization: 'Bearer ' + token }, body: JSON.stringify({ action: 'course', code }) });
        const j = await res.json().catch(() => null);
        if (!j || !j.ok) throw new Error(j && j.error && !/^Unknown action$/.test(j.error) ? j.error : 'The request could not be sent (' + res.status + '). Try again in a while.');
        return j;
      }).then(j => { UI.alert('Request sent', (j.by || 'Your trainer') + ' has been notified of your request' + (j.label ? ' to join ' + j.label : '') + '. An email will tell you when it is approved. Your login stays open meanwhile.'); if (here()) draw(); }, e => UI.toast(e.message || 'No connection', 7000));
      const draw = () => Companies.rpc('student_courses_mine').then(l => {
        if (!here() || !Array.isArray(l)) return;
        const PILL = { approved: ['ok', 'Approved'], waiting: ['warn', 'Waiting for approval'], declined: ['bad', 'Declined'] };
        box.innerHTML = card('My courses', (l.length ? table(['Course', 'Referral code', 'Asked on', ''], l.map(c => { const p = PILL[c.status] || PILL.waiting; return '<tr><td class="left"><b>' + esc(c.label || c.code) + '</b></td><td>' + esc(c.code) + '</td><td>' + esc(c.at ? fmtD(new Date(c.at)) : '-') + '</td><td><span class="pill ' + p[0] + '">' + p[1] + '</span>' + (c.can_ask ? ' <button class="btn sm outline" data-cask="' + esc(c.code) + '">Ask again</button>' : '') + '</td></tr>'; }), 'trCourseTable') : '') +
          '<div class="btnrow" style="margin-top:8px"><button class="btn green" id="trCourseAdd">Join another course</button>' + (App.coursesUrl() ? '<button class="btn outline" id="trCourseCode" title="You have joined a course and were given its referral code">I have a referral code</button><span class="hint">Join another course opens the courses of ' + esc(App.user.by || 'your trainer') + '. With the referral code of a course, send the request here: ' + esc(App.user.by || 'your trainer') + ' approves it.</span>' : '<span class="hint">Enter the referral code of the course: ' + esc(App.user.by || 'your trainer') + ' approves the request.</span>') + '</div>');
        // (an institute that has a page of its courses: the button goes there, and the code of a course is typed under the other one)
        const askCode = () => UI.prompt('Join another course', 'Referral code of the course', '', (v) => { const code = String(v).trim().toUpperCase(); if (!/^[A-Z0-9]{4,20}$/.test(code)) { UI.toast('A referral code is 4 to 20 letters and digits'); return false; } send(code); }, { okLabel: 'Send request' });
        $('#trCourseAdd', box).onclick = () => { const url = App.coursesUrl(); if (!url) { askCode(); return; } window.open(url, '_blank', 'noopener'); };
        if ($('#trCourseCode', box)) $('#trCourseCode', box).onclick = askCode;
        $$('[data-cask]', box).forEach(b => b.onclick = () => { b.disabled = true; send(b.dataset.cask).then(() => { b.disabled = false; }); });
      }, () => { /* a server without the courses: nothing is shown */ });
      draw();
    },
    mineNow, syncMine, natureOf: (ppb) => NATURE.filter((n, i) => ppb['nb' + i]).join(', '), DUMMY_PAN, gstinError, dummyGstin,
    // For the checks (tools/training.js)
    payment, gstinFor, dummyPan, load, save, G1, G3, RATES, Reg, Msr, Ret, Ret3, Ann, annBase, annFee, annMissing, Students, Apps, Off, NOTICE,
    periodError, orderError, lateOf, utilError, barred, g1Check, sys3, lock32, openingLedgers, homeOf, recError, regError, cancelError, unfiled, finalError, finalSum, finalFee, takeRecords, toJson1, fromJson1, toSheet, fromSheet, sample1, t3Error, toJson3, fromJson3,
    // What the other files of the group draw and check with (trainitax.js, traintds.js, traingst2.js)
    kit: { newTrn, panError, r2, digits, pick, sc, stateOf, uid, fmtD, MONTHS, PAT, PAN_HOLDERS, BANK_TYPES, load, save, fieldsHtml, fieldsRead, fieldsBad, otp, frame, go, card, kvs, kv3, table, withStates, dummyPan, gstinFor, ageAt, isStudent, bizOf, periodsBefore, newArn, fyText, isCancelled, regOf, addrOf, pendingAmend, follow, UQCS, openingLedgers, spell,
      TAXK, TAXL, RATES, zero4, add4, recTotal, secOf, homeOf, regByGstin, approved, fpOf, fpLabel, fpOrd, fyOfFp, dueOf, retKey, periodError, posName, ret1, ret3, Ret, Ret3 }
  };
  // A company made for composition billing (traincos.js): the next application made in it opts for the composition levy
  /* The watermark of a paper of the practice that is read on the screen (a certificate in a card or a dialog). A paper that is
     printed has the same words across every page from Print.show (print.js, sample). No paper names an authority as its maker. */
  Training.WM = '<div class="trn-wmk" style="position:fixed;top:50%;left:50%;transform:translate(-50%,-50%) rotate(-32deg);font:bold 34pt Arial,sans-serif;color:rgba(176,0,0,.13);white-space:nowrap;text-align:center;line-height:1.25;pointer-events:none;z-index:0">FOR TRAINING AND<br>EDUCATIONAL PURPOSE ONLY</div>';
  // (the same inside a card or a dialog of the screen: it stays within what holds it)
  Training.WM_IN = Training.WM.replace('position:fixed', 'position:absolute');
  Training.COPY = 'TRAINING COPY: FOR TRAINING AND EDUCATIONAL PURPOSE ONLY. Made in BlitzBook for classroom practice; not an official document: nothing was filed or paid, and every number on it is a dummy number.';
  Training.wantComp = (on) => { const d = load(); if (on) d.gst.wantComp = true; else delete d.gst.wantComp; save(d); };
  App.routes.training = (p) => Training.open(p);
  global.Training = Training;
})(window);
