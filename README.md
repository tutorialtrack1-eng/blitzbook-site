# BlitzBook Web Portal

Browser version of the BlitzBook AI Powered Books Android app (`VanyaGSTInvoice`). Same screens, same
calculations, same print layouts, responsive from phone to desktop. No build step: plain HTML, CSS and
JavaScript. With the sync server running (`server/`), the app and the portal show the same books; without
it the data lives in the browser's local storage.

## A student is told the validity that is left (`App.sayValidity`, 30 Dec 2026)

Once at each login a student sees, at the bottom right of the screen, how long the login still works: *Validity left:
10 days* and *Your login works till 09/01/2027* (hours, then minutes, when it is short; *Demo: 12 minutes left* for the
free minutes of a demo code). It stays twenty seconds (`App.VALID_MS`) or until it is tapped. The time is the
`valid_until` of `student_cover`, which `App.studentCover` has just kept; a login whose time is over, or is not known,
is told nothing here (the subscription dialog speaks then), and nobody but a student sees it. Said once for a login
(`sessionStorage`, `blitzbook.validsaid`). Test: `node tools/studentvalid.js`.

## Training: thirteen more income tax forms (`js/trainitax2.js`, 30 Dec 2026)

Under e-File > Income Tax Forms, for assessment year 2026-27 (Income-tax Act, 1961), each checked against its rule
and worked out where it comes to a figure: Form 29B (MAT, 15% of the book profit; not under 115BAA / 115BAB), Form 29C
(AMT, 18.5%), Form 10DA (80JJAA, 30%), Form 3CEB (transfer pricing; domestic transactions above 20 crore), Form 10 and
Form 9A of a trust (two months before the due date), Form 10B / 10BB (which of the two), Form 10BD (donations; 200 a
day after 31 May), Form 10F (a non-resident, with the tax residency certificate), Form 35 and Form 36 (appeals: the
days and the fee) and Form 68 (immunity from penalty). Three new groups on File Income Tax Forms. Test:
`node tools/itaxorg.js`.

## Training: the forms of the syllabus that were missing (2 Jan 2027)

The list of forms and returns of the batch of 1 January 2027 (income tax, TDS / TCS, GST, PF, ESI, MCA) was held
against the Training screens. What was not there is added, each filled and refused like the forms beside it:

- **MCA - Companies** (`js/trainmca.js`): DIR-3 KYC (once in three years a DIN), DPT-3 (by 30 June, with the
  auditor's certificate), MSME-1 (a half-year, no fee), PAS-3 (15 days for a preferential allotment, 30 otherwise;
  within the authorised capital), SH-7 (raises the authorised capital), CHG-1 and CHG-4 (the charges of the company
  are kept with a Charge ID; not after 120 days), BEN-2 (10% or more), STK-2 (₹10,000; the company files nothing
  after it).
- **MCA - LLP**, a group of its own: FiLLiP (a practice LLP with an LLPIN, a PAN and a TAN; the fee by the
  contribution), Form 3 (the LLP agreement), Form 4 (the partners; two designated partners stay), Form 8 (account
  and solvency, by 30 October; audit above ₹40 lakh of turnover or ₹25 lakh of contribution), Form 11 (annual
  return, by 30 May), Form 24 (strike-off). An LLP is kept with the companies (`llp: true`); its late fee is a
  multiple of the fee. Test: `node tools/mcamore.js`.
- **TDS** (`js/traintdsf.js`): Form 139, the deductor's claim of refund (the former 26B), out of what is left of a
  challan. Test: `node tools/tdsf.js`.
- **Income tax**: the acknowledgement of a filed return is named ITR-V, the return verification form
  (`js/trainitax.js`, `ackHtml`).
- **ESI** (`js/trainpff.js`): the forms carry the numbers of the ESI (General) Regulations, 2026 as the syllabus
  gives them (Form 1, 1B, 1C, 2, 4, 8B, 10, 12, 13, 17), not checked against the gazette; the codes they are kept
  under did not change, so what was submitted before still opens. New: Form 1C (nomination), Form 4 (register of
  employees), Form 8B (monthly abstention return, nil included); Form 2 is the New ESI Contribution. Form 3, 5, 37,
  9 and 22 are not in that list and keep their numbers. Test: `node tools/trainingpf.js`.

Everything else of the list was there already (ITR-1 to ITR-7 and ITR-U, the income tax forms, the TDS statements
and certificates, the GST returns and forms, GSTR-10 on a cancelled registration, the PF forms, SPICe+ to DIR-12).

## The practice site: practice.blitzbook.co.in (`Brand.PRACTICE`, 2 Jan 2027)

For anybody who practises by themselves, apart from the institutes (Srinidhi Educare has its own address,
`srinidhieducare.blitzbook.co.in`, for its own students). The login page says what it costs; Register asks for no
referral code (the site's code is put in, out of sight); the login works free for 10 minutes, and then a dialog asks
for the payment, ₹499 for 90 days, through Cashfree (`App.practiceDialog`, `practicePay`; plan `practice`). Back from
the checkout the practice opens by itself (`practiceBack`; *I have paid* asks again by hand). A login that was paid
for before is told its days are over and offered 90 more. The server side is `server/supabase/practice.sql`. The free
minutes shown at the bottom right are those that are left, and none once they are over. Test:
`node tools/practicesite.js`.

## The dashboards of a trainer: calm, and what just changed glows (`.bd-calm`, 2 Jan 2027)

My students, My dashboard and the Student Dashboard (`js/trainfolio.js`) have one look: cards on a soft shadow with no
border, figures in a thin weight (the font is loaded in 200 and 300 for it), diagrams in greys; the status pills of the list of students keep
their colours. One colour besides, an orange, and only on what has just changed: the figures of the home dashboard are kept with the account as
the login last saw them (`Board.fresh`), a card whose figure is another now glows, and while the dashboard is open it
looks again every minute (`Board.watch`). Nothing glows at the first look. Every admin of a company that trains has
My dashboard on the home screen now (`Board.me`), not only the one the company names. **Admin Validity** is in the
Training menu of the owner (`Training.Validity`, tab `validity`): the admins, the last day of each, +30 days, +1 year,
No end; the same date as *Valid till* under Companies > Members. Test: `node tools/calmdash.js`.

## A training company with a name of its own (`Brand.named`, `Brand.toName`, 30 Dec 2026)

A company that trains has the address `blitzbook.co.in/<slug>`. When its name, `<slug>.blitzbook.co.in`, is set up as
well (`node tools/subsite.js <name>` and the CNAME record at GoDaddy), its **trainers** (the admins of the training company) and its **students** work
at the name. A login of theirs typed at `blitzbook.co.in`, at `blitzbook.co.in/<slug>` or at another name, or still on
there, is taken to the name logged in, by the same two-minute cookie as a company with a name of its own (`Brand.send`,
which now says whether the login is a student's). Whether a name is set up is asked of the name itself (its page
answers; a name without a site does not) and kept a day in the browser (`blitzbook.named`), so nothing is set on the
server and `companies.subsite` stays as it is: the owner of the training company and its other members are not sent
there. While a name is not set up everything is as before. The name need not be the slug (`Brand.NAMES`): Training
Practice is `blitzbook.co.in/trainingpractice` and works at `practice.blitzbook.co.in` since 2 Jan 2027. Not in the Android app. Tests: `node tools/trainname.js`;
`tools/studentsite.js` is the check of `blitzbook.co.in/<slug>` with no name set up.

## Training: the forms give their effect to one another (30 Dec 2026)

No form of the practice stands by itself where the portal links it to another:

- **REG-17 / REG-18 / REG-19 / REG-21 / REG-22** act on the practice registration (`traingstf.js`). The notice is issued
  by whoever plays the proper officer and is kept on it (`reg.scn`); REG-18 opens only while it is there and carries it;
  returns furnished and dues paid drop it (REG-20), otherwise the officer decides on the filed reply: he drops it, or
  cancels the registration (`reg.cancel`, `suo: true`, Form GST REG-19), and the GSTIN is cancelled for the returns and
  the list of registrations as after REG-16. REG-21 opens only for such a cancellation (not one on the taxpayer's own
  application) and waits for the officer (`reg.revoke`), whose REG-22 makes the GSTIN active again.
- **The Electronic Cash Ledger and Credit Ledger** (`trainledger.js`) show what the other forms pay, from
  `Training.ledgerMoves` (`traingstf.js`): DRC-03 and the pre-deposit of APL-01 with a challan of their own (a deposit
  and a debit, with interest and penalty; the ledger has a Penalty line now), the tax of GSTR-5, GSTR-7 and GSTR-8 the
  same way, tax paid from the credit by DRC-03 (refused when the credit ledger has less), a refund of the cash balance
  in RFD-01 (refused above the balance), and the **tax deducted or collected at source** by another GSTIN of the
  practice in its GSTR-7 or GSTR-8, which is cash of the deductee or supplier. The moves that change a balance are
  carried into the next GSTR-3B (`openingLedgers` in `training.js`).
- **GSTR-1A** once filed is drawn into table 3.1(a) and 3.2 of GSTR-3B with GSTR-1 (`sys3`, `GstX.into3B`).
- **GSTR-6**: the ISD invoices of a filed GSTR-6 are in the GSTR-2A and GSTR-2B of a recipient of the practice (Inward
  Supplies from ISD, table 4(A)(4)); credit distributed as ineligible is in the part that is not available.
- **RFD-01** for a supply without payment of tax needs the **RFD-11** of that financial year under the GSTIN;
  **ASMT-11** needs the DRC-03 that paid what it admits.
- **SPICe+**: its filed form puts the CIN and the date of incorporation into the Company Profile of the books that
  are open, and leads to the income tax registration of its PAN and to Form GST REG-01.

- **ASMT-10 / ASMT-11**: the notice comes of the scrutiny of the returns that are filed (`GstF.discrepancies`): a GSTR-3B
  that declares less tax in 3.1(a) than its GSTR-1 (with GSTR-1A), or takes more credit in table 4 than its GSTR-2B
  allows, each once (`reg.asmt`). Returns that tally give no notice. A reply that does not accept everything waits for
  the officer: he accepts it (ASMT-12) or demands the tax not admitted by an order (DRC-07, with interest and penalty).
- **APL-01** opens only for an order of the practice (`reg.orders`): that demand, a cancellation by the officer (REG-19)
  or a revocation he rejected. It carries the order; an order under appeal is not appealed twice; the Appellate
  Authority allows or dismisses it (APL-04), and an appeal allowed against a cancellation restores the GSTIN.
- **A show cause notice suspends the registration** from its date (rule 21A): the list shows it Suspended, no return
  is furnished for the months of the suspension, and no e-way bill is made (nor by a cancelled registration).
- **EWB-01** takes an invoice of the books that are open (`GstF.fromInvoice`, read as `EDocs.ewaybill` reads it): Part A
  is filled from it, and the invoice keeps the e-way bill number as a practice one (`EDocs.record`).
- **SPICe+** registers the company in the rest of the practice when it is approved: its PAN as a Company on the income
  tax e-filing practice (`it.users`), its TAN under TDS / TCS (`tds.tans`, allotted), and with the GSTIN of
  AGILE-PRO-S ticked the application for GST registration, Part A done with its TRN (`gst.regs`, a draft to continue).
  The form asks the district and the mobile number for that.

## Training: the GST forms by category, and the registrations of a new practice company (`js/traingstf.js`, 30 Dec 2026)

*Training > GST* is five menus, each form named as the GST portal names it (`js/app.js`, `sub2`): **Registration**
(REG-01, REG-14, REG-16, REG-18, REG-21, CMP-02), **Returns** (GSTR-1 / IFF to GSTR-9), **Payments and Refunds** (PMT-06,
DRC-03, RFD-01, RFD-11, the ledgers), **Assessment and Appeals** (ASMT-11, APL-01) and **E-way Bill** (EWB-01); *All GST
Forms* (route `training`, `tab: 'gstf'`) lists them under the same headings with what was filed. REG-01, REG-14, REG-16
and CMP-02 are buttons of the list of registrations: their entries open it and say which button (`GstF.HINTS`).
Added later on 30 Dec 2026, the same way: PMT-09 (a transfer between the heads of the cash ledger, shown in GST Ledgers), DRC-03A (a DRC-03 of the practice set against a demand), DRC-20 (instalments: not for a self-assessed liability, 25,000 or less, or more than 24), RFD-01W (withdraws a refund application of the practice; a cash ledger claim is credited back), ITC-02 (the credit that goes with a business: debits the credit ledger), ITC-04 (job work: one year for inputs, three for capital goods), DRC-06 (reply to a show cause notice in 30 days; what is admitted is paid by a DRC-03), ASMT-01 (provisional assessment, against a bond) and ARA-01 (advance ruling, fee 10,000). Check: `tools/gstf.js`.

New in `traingstf.js`, each filed under an approved practice GSTIN with an OTP and a dummy ARN:

- **REG-18**: the reply to a notice of cancellation (REG-17) within seven working days; returns furnished and dues paid
  drop the proceedings (REG-20). **REG-21**: revocation within 90 days of the order (180 more by the Commissioner), not
  for a cancellation on one's own application, the returns furnished first.
- **DRC-03**: the cause, the section and the amounts; no penalty under section 73 before a notice or within 30 days of
  one, 15% and 25% under section 74; interest with the tax. **RFD-01**: the category, two years from the relevant date,
  nothing below ₹1,000 a head, the accountant's certificate from ₹2 lakh. **RFD-11**: one Letter of Undertaking a year.
- **ASMT-11**: the reply to ASMT-10 within 30 days; what is admitted is paid by a DRC-03 of the practice, whose ARN it
  asks. **APL-01**: three months and one of condonation; the pre-deposit (what is admitted, and 10% of the disputed tax).
- **EWB-01**: Part A and Part B, a 12-digit number, a day of validity for every 200 km, no bill for a document older
  than 180 days.

(What they do to the registration and the ledgers: the section above.) Kept as `gst.forms` of the training record; syncs as `trn:gsf:<id>`.
Test: `node tools/gstf.js`.

**A practice company that is made** (`js/traincos.js`, `registerOptions`): once it is open the student is offered its
registrations, GST (Form GST REG-01), MCA (SPICe+) and Income Tax (the e-filing practice), any of them or later.

## Training papers: for training and educational purpose only, and no authority named (30 Dec 2026)

No certificate or other paper of the Training screens names the Government of India, a Ministry, a department or
another authority as its maker or in its banner. The red banner of every printed paper reads *TRAINING COPY: FOR TRAINING
AND EDUCATIONAL PURPOSE ONLY. Made in BlitzBook for classroom practice; not an official document: nothing was filed or
paid, and every number on it is a dummy number.* (Form GST REG-06 keeps *NOT A VALID REGISTRATION*). The watermark
`Print.show` puts across every page of a training paper (`js/print.js`, `sample`) now reads **FOR TRAINING AND
EDUCATIONAL PURPOSE ONLY**; the line at the foot still begins *TRAINING SAMPLE ONLY*. A certificate read on the screen
has the same watermark inside its card or dialog (`Training.WM_IN`, `Training.COPY` in `js/training.js`): the practice
certificate of incorporation (`trainmca.js`, reworded: it certifies nothing and is nobody's but the classroom's), the
certificates in Form GSTR-7A (`traingstx.js`) and a filed income tax form (`trainitax2.js`). The first line of an Excel
file taken from Training says so too. What a screen teaches about the law still names who does what (the proper
officer, the Registrar): that is the lesson, not a paper. Checked in `tools/mca.js` and `tools/gstx.js`.

## Training: MCA - Companies (`js/trainmca.js`), and the CIN details and other addresses of a company (30 Dec 2026)

*Training > MCA - Companies* is a menu with one entry a form, route `training` with `tab: 'mca'` and `f`: **SPICe+ (INC-32)**
(incorporation with INC-33, INC-34, INC-9 and AGILE-PRO-S: it gives an SRN, a dummy CIN, PAN and TAN and the certificate),
**INC-20A**, **INC-22**, **ADT-1**, **AOC-4**, **MGT-7 / MGT-7A**, **MGT-14** and **DIR-12**. The other forms are filed for a
company incorporated there. Each knows the time it is filed in (180, 30, 15, 30, 60, 30 and 30 days) and the fee by the
authorised capital, with the additional fee of a late filing (a multiple of the fee; ₹100 a day for AOC-4 and the annual
return). What the forms check: the ending of the name, the least directors and members, the subscription of INC-20A,
the special resolution (MGT-14) before a move outside the local limits, the auditor before AOC-4, a balance sheet that
balances, the meeting within six months of the year (nine for the first), MGT-7A for a One Person Company and a small
company, 21 clear days of notice. Kept under `mca` of the training record (`cos`, `forms`); syncs as `trn:mco:` and
`trn:mcf:<id>` (`appformat.js`). Test: `node tools/mca.js`.

**Company Profile** (`js/app.js`, `Company.edit`): in India it has the **CIN / LLPIN** and the **Date of Incorporation**
(`cin`, `incDate`; a CIN of 21 characters or an LLPIN is taken, anything else refused), and **Other Addresses** with the
type of each (Billing, Shipping, Registered office, Branch, Warehouse / Godown, Factory, Site, Other), its State, PIN
code, GSTIN and phone: `addresses`, the same row as the further addresses of a party (`ledger.js`). They travel in the
company row as `cin`, `inc_date` and `addresses` (JSON text); an app that does not send them leaves them. They are the
owner's and a Super Admin's to change: `company_admin.sql` does not list them, so an admin reads them. An invoice still
prints the main address: choosing one of these addresses on an invoice is not there yet.

## Training: every GST form by its name, and the other returns (`js/traingstx.js`, 30 Dec 2026)

*Training > GST > GST Returns* is a menu of its own with one entry a form, named as the GST portal names it: GSTR-1 / IFF,
GSTR-1A, IMS and GSTR-2B, GSTR-3B, PMT-06, CMP-08, GSTR-4, GSTR-5, GSTR-6, GSTR-7 and GSTR-8 (`js/app.js`, the entries with
`sub2: 'GST Returns'`). GSTR-1 / IFF and GSTR-3B open the Returns Dashboard, CMP-08 and GSTR-4 the composition returns,
PMT-06 the Electronic Cash Ledger, where a challan is made. The rest are new practice screens, route `training` with
`tab: 'gstx'` and `f`:

- **GSTR-1A** (`f: '1A'`): opens once GSTR-1 of the period is filed and until its GSTR-3B is; B2B invoices added or amended
  (an amendment needs the invoice as GSTR-1 reported it), B2C others, credit / debit notes; the summary is the net change
  in the liability, which is drawn into GSTR-3B once it is filed.
- **IMS** (`f: 'IMS'`): the invoices and notes of GSTR-2A with Accept, Reject and Pending. A rejected or pending document
  is left out of GSTR-2B (`Training.imsOut`, asked by `make2B` in `traingst2.js`); a credit note cannot be kept pending;
  nothing changes once GSTR-3B of the period is filed.
- **GSTR-5**: imports (the only credit), outward supplies, the credit set off in the order of section 49(5), the rest in cash.
- **GSTR-6**: the credit received and its distribution by ISD invoices, to registrations of the same PAN, as Integrated Tax
  to another State; the return is refused until the credit of the month is distributed.
- **GSTR-7**: tax deducted at 2%, and the certificates in Form GSTR-7A once it is filed.
- **GSTR-8**: tax collected at 0.5% of the net value of a registered supplier; unregistered suppliers for the record.

Any approved practice GSTIN may fill them (each screen says who files the form on the real portal). They are kept with
the returns as `<GSTIN>.<period>.1A`, `.IMS`, `.5`, `.6`, `.7`, `.8`, so they sync like the others. The cash a GSTR-5, 7 or 8
pays is a challan of its own, shown on the return and in the Electronic Cash Ledger.
Test: `node tools/gstx.js`.

## Run it

- `node server/server.js` and open <http://localhost:8080/> — the portal and the sync server together, or
- double-click `index.html`, or serve the folder with any static server / web host. The portal then works
  on its own, or syncs with the Supabase project built into `js/sync.js`.

Register with a mobile number, an email and a password (the email is where the OTP goes, so it is required). The OTP comes by email from Supabase Auth (see
`server/supabase/README.md`) or by SMS and email from the sync server (`server/README.md`, *OTP delivery*);
with neither, the OTP is shown on screen (test mode). Forgot / Reset Password works the same way: the OTP goes to the mobile
number and email of the account, so a password can be reset from any device. A 1-day trial starts on
first login, after which an activation code is needed. With sync on, the account made in the app logs in
here and vice versa, and the trial and activation are shared.
A login lasts 24 hours in the portal and in the app; after that the login page comes back (the books stay).

## What is inside

| File | Purpose |
|---|---|
| `index.html` | Entry page, loads the scripts below |
| `css/app.css` | Responsive styles: horizontal top navigation, gradient theme, tables that turn into cards on phones |
| `js/util.js` | Indian number format, amount in words, GSTIN / phone / email validation, invoice numbering, state list, UQC codes, HSN and bank lookups, Excel (.xlsx) reader |
| `js/store.js` | The books per user (parties, items, invoices, purchases, expenses, journal, notes, accounts) in IndexedDB, mirrored in memory so reads and writes stay synchronous; `Store.init()` loads them before the portal starts and moves what older versions kept in localStorage (5 to 10 MB cap) across once; falls back to localStorage where IndexedDB is missing |
| `js/appformat.js` | The app's table layout: converts every record to and from the app's rows, for sync and for backup files |
| `js/supabase.js` | Supabase as the backend: Supabase Auth for accounts and OTPs, the `books` table for the records; answers the same requests as the sync server |
| `js/sync.js` | Keeps this browser and the app on the same books through Supabase or the sync server |
| `js/subscription.js` | Trial, plans, UPI link, activation server and codes (same SHA-256 scheme as the app, so `tools/LicenceKeyGen.java` codes work) |
| `js/print.js` | Printable documents: Standard (BlitzBook) and Classic boxed (Tally style) invoices, delivery challan, envelopes, purchase record / quotation, credit and debit notes, receipt / payment vouchers. Pages carry their own margins so the browser adds no header or footer to the PDF; long item lists repeat the table heading on every page |
| `js/printlayout.js` | Settings > Print Layout: the Standard invoice layout as a list of sections that are dragged into another order, each with a gap above and a padding on the left and the right; sections taken out or added (a text, a blank space, a line of one's own); "Build from scratch" (down to what is always printed: the seller details with the number and date, the item table, the totals and the notes the law asks for; a saved layout without them gets them back when it prints, and a section added goes to its usual place, `Print.sectionPlace`, not to the end); the lines of the tables, the boxes, row and box heights, CSS of one's own; a live preview. Kept as `printStyle` of the company's `settings` record (synced), read by `Print.html` |
| `js/app.js` | Shell, login / register / reset (with the sync server when there is one), dashboard, top navigation, company profile, backup, subscription, sync dialogs |
| `js/invoice.js` | New Invoice editor, quick item picker, Save and Print / PDF, Print Settings (layout previews, paper, envelopes), the company's own fields (customfields.js), the e-invoice / e-way bill bar (edocs.js), Sales list, Credit / Debit notes |
| `js/ledger.js` | Books (Profit & Loss, Balance Sheet with party-wise receivables / payables, stock figures; a port of Ledger.java), Customers / Suppliers, Item master, Purchases & Quotations, Expenses, Journal, Stock in hand |
| `js/money.js` | Receipts & Payments (kept as journal vouchers), receipt / payment voucher printout, bank statement upload. **TDS** (India): a receipt a customer deducted TDS from is Dr Cash / Bank, Dr TDS Receivable, Cr the customer, so the invoice is cleared by what came in plus the tax; a payment TDS is deducted from is Dr the supplier, Cr Cash / Bank, Cr TDS Payable. The box is ticked by itself for a contact marked *TDS applicable* (its section and rate); the TDS is worked out on the value of the bills before GST (`Money.tdsCalc`: a bill is cleared by its due less its TDS, a part payment is grossed up, a purchase bill that carried its TDS has none at payment, money with no bill is taken as the amount after TDS) and can be typed over. The working is kept on the voucher as `tds: {section, rate, base, amount}` and travels in the sync row. **TDS Register** (Records, route `tds`): deducted by us (bills, payments, the payroll journal), deducted by customers, deposits, section by section, the balances of TDS Payable and TDS Receivable, *Deposit TDS*, Excel |
| `js/training.js` | Training (the Training group, India): a classroom's practice of the government portals; nothing is filed or sent, every screen carries a red "training only" band and every paper it prints is marked a training copy. **GST Registration**: Form GST REG-01 as the portal asks for it: Part A (state, legal name, PAN or a generated dummy PAN, email, mobile, the OTP shown on screen) gives a TRN; Part B is the ten tabs (Business Details ... Verification) and gives an ARN; *Approve* plays the proper officer and issues a **dummy GSTIN** built like a real one (state code, PAN, entity number, Z, a valid check character) with the certificate (REG-06); *Use in Company Profile* puts it on the practice company. **GST Returns**: the Returns Dashboard (year, quarter, period); GSTR-1 with the portal's tables (4A 4B 6B 6C, 5, 6A, 7, 8, 9B, 11A, 11B, 12, 13, 14, 15), Add Record with the tax rate by rate, *Fill from my books*, Generate Summary, File Statement with EVC; GSTR-3B with tables 3.1, 3.1.1, 3.2, 4, 5, 5.1 and 6.1, *System generated GSTR-3B* from the practised GSTR-1, the set-off of input tax credit in the order of the law (`Training.payment`), a practice challan and filing; the credit left over is carried to the next period. **Income Tax**: registering with a PAN and ITR-1 (Sahaj) in its five sections, the tax under the new and the old regime for assessment years 2026-27 and 2025-26 (`Training.compute`), e-verification and the acknowledgement. Kept as `training` in the browser with the open books, and synced with them record by record (`trn:` keys, `AppFormat.trainingRows`). **Student logins**: there is one login page; a member makes the logins of the students under *Training > Student Logins* (`Training.Students`: one, or a class at once with a prefix and a count; change password; remove), through the server's `student` function (`server/supabase/functions/student`, `students.sql`): a login ID and a password the member hands over, no OTP and no email. The server marks the account student (`Supabase.publicUser`, `App.student`); it is shown the Sales, Purchases and Records groups and Training only (menu, tiles, the screens that open: `App.studentMay`, asked by `Companies.mayOpen`), has practice books of its own and runs on the plan of the member who made it (`App.studentCover`, the server's `student_cover`); when that plan has ended it is told to ask the member. **Since 14 Dec 2026**: a student's GST application is approved by the member who made the login, and by nobody else (`Training.Apps`, the server's `training_apps`, `training_submit`, `training_decide`: the member's list *Applications of my students* with View, Approve and Reject with a reason; a member's own application keeps its Approve); dummy PANs come in a series by holder (`dummyPan`: AAAPA1234A, AAAPA1235A ... AAACA1234A ...); *Use in Company Profile* is gone (the GSTIN is typed in the Company Profile); the rates are those in force (`RATES`: 0, 0.1, 0.25, 1.5, 3, 5, 18, 40); the Returns Dashboard starts with nothing chosen and refuses a blank year, quarter or month, a month not yet over and one before the registration (`periodError`); every record of GSTR-1 is checked (`recError`: tax at the rate, value = taxable value + tax, each document and each line of a summary table once, a valid GSTIN that is not one's own, dates, the rules of tables 5, 6A, 12 and 13), every tab of the application (`regError`), every table of GSTR-3B (`t3Error`) and every section of ITR-1 (`itError`); GSTR-3B waits for GSTR-1 and periods are filed in order; **Prepare Offline** (`Training.Off`): GSTR-1 as the portal's JSON or the sheet of the practice, uploaded through the same checks with an upload history and an error report, and downloaded (the return, a template, samples); GSTR-3B as its JSON. **Since 14 Dec 2026 (3.34)**: the State of a registration is the first two digits of its GSTIN (`homeOf`), the place of supply of a record follows the receiver's GSTIN until it is chosen by hand, and the Supply Type line says why it is Intra-State or Inter-State; returns are filed strictly in the order of their periods (`orderError`: GSTR-1 and GSTR-3B of every earlier month since the registration, and GSTR-3B after its GSTR-1), said at the top of the return and in an alert; table 5.1 is worked out by the system (`lateOf`: late fee by the day with its cap, interest at 18% a year on the tax paid in cash); table 6.1 has the credit and cash ledgers, a utilisation of credit that can be typed over within section 49 and rule 88A (`utilError`), Create Challan as Form GST PMT-06 (heads against tax, interest and fees, the payment mode, the CPIN, the payment into the cash ledger, the challan history) and Offset Liability; the cash left over is carried to the next period with the credit |
| `js/traingst2.js` | Training, GSTR-2A and GSTR-2B (since 15 Dec 2026). The suppliers' documents are the GSTR-1 filed in the practice under another GSTIN to this one, and those entered or put in as samples (kept as `<GSTIN>.<period>.2B` with the returns). 2A lists them by the period they were reported for; 2B takes those filed from the 12th to the 11th, is there from the 14th, sets apart the credit that is not available (place of supply, section 16(4)) and fills table 4 and 3.1(d) of GSTR-3B (`Training.to3B`) |
| `js/trainitax.js` | Training, income tax (moved out of `training.js` on 15 Dec 2026): registration, ITR-1 to ITR-4 (`FORMS`: the sections of each), one computation for all (`Training.compute`: five heads, set-off and carry forward of losses, sections 111A / 112 / 112A, rebate, surcharge with marginal relief, interest 234A / 234B and fee 234F), the checks (`itError`, `formError`), e-Pay Tax (`EPay`, challans 280 / 280N, kept as `it.challans`). A return with tax payable is paid by challan before it is verified. ITR-2 to ITR-4 for assessment year 2026-27 only. Not worked out: section 234C, agricultural income, non-residents **Fill from my books** on the Profit and Loss Account of ITR-3 and on section 44AD of ITR-4 takes the sales, purchases, stock and expenses of the financial year from the books kept here (another year of the books can be chosen, for practice). |
| `js/traintds.js` | Training, TDS / TCS under the Income-tax Act, 2025: the TAN application (Form 135 / 134), the challan ITNS 281N by payment code, the quarterly statements (Forms 138, 140, 144, 143) with their validation, late fee and interest, the certificates (Forms 130, 131, 133). The codes and rates (`FORMS`) were read from published charts, not from the department's own page, which refused the request: check them when they change |
| `js/traintdsf.js` | Training, TDS / TCS: every form by its name (TDS Forms), and the ones the screen did not have, filled with declaration, OTP, a dummy acknowledgment number and a training copy: Form 122 (12B), 123 (12BA, under a TAN), 124 (12BB), 128 (13), 141 (26QB / 26QC / 26QD / 26QE: the tax, the due date and the late fee worked out; certificate Form 132), 145 (15CA) and 146 (15CB; Form 145 above ₹5 lakh quotes it). Numbers read from published old-to-new lists on 30 Dec 2026, not the department's table; the fields are for practice. Kept under `tds.forms` (`trn:tdf:`). Check: `tools/tdsf.js` |
| `js/trainpff.js` | Training, PF / ESI: the other forms and returns of the EPF Scheme, 2026, filled for an establishment under the EPF (Form V, VI, VIII, IX, X, XI, XII) or for a member with a UAN (Form 19, 31, 10C, 10D, 13, 20): declaration, OTP, a dummy acknowledgment number and a training copy. Form XI is made for a contractor on Form X, and Form XII puts the Forms XI of a month together. The forms of the ESI the same way, for an establishment under the ESI or an insured person (Form 1, 2, 3, 5, 12, 37, 9, 14, 15, 19, 22; Form 01 is the registration): Form 5 is made up from the contributions paid of a contribution period, the disablement and dependants' claims need the accident report. The fields are for practice, not the official layout; kept under `pf.forms` of the training record (`trn:pff:`). Check: `tools/trainingpf.js` |
| `js/trainpf.js` | Training, PF / ESI: the registration of an establishment (dummy PF code and ESI employer code), the employees with their pay, the PF return (ECR) of a wage month with its TRRN and challan by account, the ESI contribution with its challan, a salary worked out step by step, the PF forms and returns of the EPF Scheme, 2026 listed by their names (Form V to XII, 19, 31, 10C, 10D, 13, 20; Form VII is the ECR). Wages of the Code on Social Security; PF wage ceiling 15,000 up to 16 September 2026 and 25,000 from 17 September 2026 (September in two parts); kept under `pf` of the training record. Check: `tools/trainingpf.js` |
| `js/districts.js` | The districts of India by State (GST State code): the GST registration practice lists the districts of the State chosen. A new or renamed district is added here |
| Place of supply (`js/invoice.js`, `posIssues`) | The buyer's State is the place of supply of an invoice. As it is typed, and before it is saved, the invoice says what the law holds against it: a State other than that of the GSTIN, goods delivered to the buyer in another State (IGST Act s. 10(1)(a), 10(1)(b)), a service to an unregistered buyer with no address on record (s. 12(2)(b)), services tied to a place (s. 12(3) to 12(6)), rule 46 from 50,000, and a composition taxpayer billing another State (refused). For every login. Check: `tools/pos.js` |
| Bill to, ship to and the time of supply (`js/invoice.js`, `billShip`, `tosInfo`) | Goods billed to one person and sent to another on its direction are supplied in the buyer's own State (IGST Act s. 10(1)(b)): the invoice says so under the buyer, and questions a buyer's State that is the State of the delivery and not that of the GSTIN. Under the date the invoice says its time of supply and the return its tax is paid in: goods, the date of the invoice (CGST Act s. 12(2)), or the day they left on the delivery challan the invoice names when that is earlier (s. 31(1)); services, s. 13(2); under reverse charge, the recipient's. A member and a student login alike. Checks: `node tools/pos.js`, `node tools/imports.js`. |
| Imports (`js/ledger.js`, `purchaseTotals`, `purchaseSay`) | A purchase of a GST-registered company in India is from a supplier in India, an import of goods or an import of services (Supply From; `p.imp` G / S). Goods: the bill of entry number and date, the port code, the basic customs duty and the social welfare surcharge (blank = 10% of the duty); integrated tax on the assessable value with both on it (Customs Tariff Act s. 3(7)), paid at the customs, never under reverse charge; its credit in table 4(A)(1) of GSTR-3B. `p.taxable` is the value the tax is on and the cost of the goods, `p.assessable` the goods alone; the total is what the import cost, the duty and the tax paid at the customs with it. Services: integrated tax under reverse charge (IGST Act s. 5(3)), table 3.1(d), and the credit in 4(A)(2). A purchase under reverse charge says its time of supply (CGST Act s. 12(3), 13(3)) and tells a supplier's bill whose 31st / 61st day fell in an earlier month. The sync carries the import in the `cf` text of the purchase (`im`); the Electronic Credit Ledger of the Training group posts it to 4(A)(1) and 4(A)(2). Check: `node tools/imports.js`. |
| Fields printed on the invoice (`js/print.js`, `FIELDS`; `js/printlayout.js`) | Settings > Print Layout has a card of the fields of an invoice, each ticked to be printed: the seller's logo, address, phone and email; the payment mode, the due date, the "Reverse Charge: No" line; Ship To when it is the buyer itself, the phone and the email of the parties; each line of Other Details; the serial number, HSN / SAC, GST rate, quantity and rate columns and the second line under an item. What is unticked is kept with the layout (`hide`, a list of the keys) and left out of the Standard and the Classic print; Classic keeps its serial number, quantity and rate columns, the thermal receipt is not changed. Ship To of another party and the Reverse Charge line of an invoice under reverse charge are always printed. A student login is not offered the card (`PrintLayout.fieldsOn`). Check: `node tools/printfields.js`. |
| `js/helpdesk.js` | Tickets, twice over. **Help & Support** (route `support`, in the bar for every login, a student included): a ticket about BlitzBook itself with its conversation. A student's goes to the member who made the login (the teacher), who answers it or passes it on to BlitzBook support; anybody else's goes to support at once. *My Tickets*, *Tickets of my Students* for a teacher and the *Support Desk* for a support agent, each with counts by status, a search and the ticket with its thread; reply, mark resolved, open again, close, set the priority, pass on. Kept on the server (`server/supabase/helpdesk.sql`: `support_tickets`, `support_messages`, the agents in `support_agents`), read under its rules and written through `ticket_open`, `ticket_reply`, `ticket_set`. **Helpdesk** (route `helpdesk`, the Helpdesk group): a company's own desk for its customers, as a CRM keeps one: a ticket (customer, contact, subject, description, category, priority, channel, who it is assigned to, due date, the invoice it is about, status) with a timeline of notes, calls and replies; *Tickets* (counts, filters, search, Excel), *Board* (a column a status, a ticket moved from one to the next) and *Reports* (by status, priority, person, category, channel, customer; the average time to resolve; overdue). A record of the books (`tickets`, `tkt:` on the server, portal to portal); the owner, an admin and an accountant change it, the other roles of the books read it; a role with its rights ticked has it with the right *Helpdesk tickets*. **Since 14 Dec 2026 (3.36)**: every ticket has a department. The company's Helpdesk keeps its own list (`Helpdesk.depts()`, `settings.helpdesk.departments`: name and the email addresses of its people; Departments on the Tickets screen, for the owner and an admin), the department follows the category (`KIND_DEPT`) until chosen by hand, and `Helpdesk.notify` mails the people named (through `Mail.send`, one message an address) and writes on the timeline who was told and who was not: on a new ticket, on a move to another department, from Notify on the ticket, and from a ticked timeline entry; the customer only when ticked. A Help & Support ticket has a department of BlitzBook support (`SDEPTS`, `CAT_DEPT`) and Also notify; `U.SUPPORT` is mailed when the ticket is with support. `Support.watch` reads the list every 8 seconds while the screen is open and redraws on a change (`sigOf`), keeping the message being typed and never under a dialog |
| `js/bank.js` | Bank Statement: the statement's lines, each placed (customer, supplier, contra, expense ...) and posted as a receipt, payment, contra or expense |
| `js/reports.js` | Sales report, Profit & Loss, Balance sheet, period picker, Excel export |
| `js/gst.js` | GST returns: fetches a return period from the books and writes the GSTR-1 and GSTR-3B JSON files for the GST portal's offline tool (yearly plan or longer). "File on GST portal" writes the file, opens the portal's login in a new tab and walks through upload, a review table the portal's summary must match, Submit and File (the portal has no free login / filing API and its captcha stops automation, so the login stays the user's; BlitzBook never sees it); the ticks and "filed on" are kept per period |
| `js/migrate.js` | Migrate to BlitzBook (Company > Migrate, a dashboard tile): a Tally XML export (ledgers under Sundry Debtors / Creditors with opening balances, stock items with HSN / GST / opening stock, Sales and Purchase vouchers) or a CSV / Excel sheet from SAP, Zoho Books, Vyapar, Busy, Marg, QuickBooks or any software, with the header row matched to BlitzBook's fields (SAP field names included) and a mapping step to correct it, a preview with warnings, then a bulk import; templates per record type; opening balances become one journal entry, opening stock one stock document; document numbers already in the books are never overwritten |
| `js/hr.js` | HR & payroll: employees (monthly or hourly), attendance, weekly timesheets with manager approval, reimbursements, monthly payroll with PF / ESI / professional tax / TDS, payslips, offer letters, statutory summaries, PF ECR sheet, bank advice, posting of a finalised month into the books; HR Settings |
| `js/companies.js` | Companies: several companies under one login (each in its own storage namespace with its own sync), company groups, members with roles (owner, admin, accountant, sales, viewer) and what each role may open and change, the company switcher, and Group Statements (consolidated Profit & Loss / Balance Sheet with inter-company eliminations). Roles in rank order: Owner › Admin › Manager › HR › Accountant › Sales › Employee › Viewer. Every employee gets a login of their own: **Give login** on the employee list adds their mobile or email to the company as **Employee** and shows the invitation link to copy or send on WhatsApp (the invite email carries it too): `#join?e=..&p=..&n=..&c=..&r=..` opens the portal on Register with the name, mobile and email filled in and the company named, or on Login when the identity already has an account, and switches to that company after signing in; an Employee login sees its own dashboard (Web Clock, My Timesheet, My Claims), clocks itself in and out, fills its timesheet and raises claims, sees only itself and the people who report to it, and approves their timesheets and claims — never its own, which go to the reporting manager (or a Manager, an Admin or the Owner). A steward or a cashier who also bills customers gets the Sales role instead; the chip shows the designation either way |
| `js/inventory.js` | Inventory management: stock as the sum of its movements (purchases and uploads in, invoices out, recipes / bills of materials using their ingredients when the dish is sold, adjustments, counts, transfers); locations; reorder level and shelf life per item; last-rate, weighted-average and FIFO valuation (Books.stock asks it, so the balance sheet follows); stock summary, valuation, ageing, fast and slow movers and expiry reports; the ivt: documents sync between portal devices |
| `js/production.js` | Inventory > **Spares** and **Production & QC** for a manufacturer that sells by number (an electric vehicle and its chassis number): a production run takes the spares out of stock and makes the units, one a chassis number (typed, pasted, numbered from the first, or read from the batch sheet .xlsx / .csv); Send to QC makes a record a unit in the company's own object **QC** (QC Check: Pending / Passed / Failed, Remarks; made the first time, or by hand under Settings > Custom Fields); the passed units move to the finished goods; an invoice line of the product picks its chassis numbers from them (Ch. No), and they go out as the invoice's annexure, printed after it and as an Excel file. A run is a `PRD` record of the inventory list and posts ordinary adjustments and a transfer QC > Main (`prdNo`), so the phone app shows the same stock; which chassis are sold is read from the invoices (`items[].serials`, the row's `serials` column). **Columns of the company's own** (Colour, Controller No ...): any other column of an uploaded batch sheet, or the names typed under *Additional columns, after Date* with the values following each unit's Date, are kept on the unit (`x: { name: value }`) and follow the Date on the annexure, in its Excel file, in the sheet of the run and in Finished goods (Excel). **Roles of a factory** (the card under Production & QC; `Companies.FACTORY_ROLES`, `addFactoryRoles`): *Make these roles* makes General Manager (under Admin), Finance, Production / Maintenance and Warehouse (under it), each on the Accountant base with the rights of its job, and hangs the built-in HR under the General Manager and Employee under HR, so the line reads Owner > Super Admin > Admin > General Manager > Finance, HR, Production / Maintenance, Warehouse > Employee. |
| `js/manpower.js` | Manpower: the roster of a manpower and staffing agency (shown to a *Services* company of the type *Manpower and Staffing Services*): members with their trade, skill category, skills, certificates, engagement, pay and bill rates and papers; deploy and release with the history; the Month Run tab (the month-end of every client at once: attendance, days worked, invoices); the Deployment, Skills and Papers tabs; upload, export and the register of workmen; the `mpw:` records sync between portal devices |
| `js/projects.js` | Projects: the workings of a contractor (work orders, BOQ, RA bills with retention, advance recovery and TDS, costs), a real-estate developer (units, bookings, payment plans, demands, receipts) and a services business (milestones, retainers, time, bills), each made into an invoice with its annexure; reports; the `prj:` records |
| `js/procure.js` | Procurement: requisitions (REQ-), purchase orders (PO-, printed, Draft > Sent > Partly received > Received > Closed / Cancelled), goods receipts (GRN-) that turn into the purchase bill, Low Stock from the reorder levels and Compare Quotes over the quotations; the prc: documents sync between portal devices |
| `js/mail.js` | Send mail: the Email buttons compose an invoice, a receipt, a payment reminder, a purchase order or a requisition (text, and an HTML table for the server); Send goes through the server (the Supabase mail function or the sync server's /api/mail), else the mail app opens with the message ready |
| `js/aside.js` | The Recent panel on the right of every screen: the records touched last that the screen is about (recent products, invoices and customers on the invoice editor; purchases, items bought and suppliers on Purchases; stock entries and stock in hand on Stock, and so on), each a link that opens the record; hide / show, and a per-screen choice of sections and count |
| `js/objects.js` | Custom Objects (Records > Custom Objects): the records of the lists a company makes for itself, with what links to each |
| `js/builder.js` | Report Builder (Records > Report Builder): a report on any field, with links followed, filters, grouping, Excel / CSV / PDF, saved with the books |
| `js/customfields.js` | Custom Fields (Settings > Custom Fields): fields of one's own on a sales invoice, a purchase, a customer, a supplier, an item and the company's own objects: text, number, date, drop-down, tick box, **lookup** (a link to another record, read through with a dot: `{Vehicle.Driver}`), and **formula** fields worked out from other fields (`{Grand Total} + {Freight}`, `IF({Total} > 50000, "High", "Normal")`, `ADDDAYS({Date}, 45)`), each time one of them changes; any other field can have an **auto-fill** rule that fills it from other fields until somebody types over it. The formulas run on a small parser of their own (no `eval`): `+ - * / % ^`, `&`, comparisons, `AND OR NOT` and functions (IF, IFS, ROUND, MIN, MAX, SUM, PERCENT, CONCAT, LEFT, UPPER, CONTAINS, TODAY, DAYS, ADDDAYS ...). Fields can be required, printed on the document and shown as a column of the list. The definitions are `settings.customFields` (synced); the values are `cf` on the record (`extra` on a contact, the columns the contact lists already show) and travel with it when it syncs |
| `js/edocs.js` | e-Invoice (IRN) and e-Way Bill for India (Settings > E-Invoice & E-Way Bill): an invoice above the limit (₹50,000 unless changed; "every B2B invoice" for a turnover above ₹5 crore) needs an e-invoice when the buyer has a GSTIN and an e-way bill when goods move. No API and no GSP: BlitzBook writes the JSON the portals take in bulk (the IRP's schema 1.1 for einvoice1.gst.gov.in, the `{version, billLists}` file for ewaybillgst.gov.in), for one invoice or all that are waiting, says beforehand what the portal would refuse (PIN codes, HSN, vehicle number), and takes back the IRN, acknowledgement, signed QR code and e-way bill number, typed in or from the portal's result file (JSON, Excel, CSV). They print at the head of the invoice, the signed QR as a QR image. Saving or printing an invoice above the limit opens the dialog; Sales shows how many are waiting. **PIN Code** is a field of its own (India) in the Company Profile (`pin`), on a contact (`pin`) and for the buyer and the consignee of an invoice (`buyer.pin`, `consignee.pin`), and the dialog has the PIN codes too (dispatch, buyer, ship to): the field is what the two documents take, the PIN code written in an address only when the field is blank. A PIN code typed in the field is written into the address (`U.withPin`: added at the end, or in place of the one before), so that it prints wherever the address does; one typed in the address of a buyer shows in the field. In the sync the company and a contact carry `pin_code`, an invoice `pins` inside `edocs`; a row of the phone app, which has no such column, leaves them. An admin may change the company's (`company_admin.sql`). Check: `node tools/pincode.js` |
| `js/recon.js` | Tax Reconciliation (Company > Tax Reconciliation), in the words and under the rules of the company's country. **Purchases**: the bills of the books against GSTR-2B / GSTR-2A JSON (India) or a sheet of the suppliers' tax invoices (UAE, Australia, US): Matched, Mismatch, Probable, Only in the books, Only in the file, with Accept, Add to books, Excel and PDF. **Sales**: the invoices against GSTR-1 as filed, or a sheet of the sales reported. **Return**: the books laid out as GSTR-3B, VAT 201, the BAS labels or sales tax by state, beside the figures filed. **Checks**: tax numbers that do not validate (GSTIN check character, 15-digit TRN, ABN check digits), tax claimed without the supplier's tax number, a bill entered twice, bills unpaid beyond 180 days (rule 37; the UAE's 6 months), the 30 November limit of section 16(4), e-invoices and e-way bills not made, tax invoices above AED 10,000 without a TRN, purchases above A$82.50 without an ABN, no-ABN withholding, economic nexus by US state, untaxed sales without a certificate. Tolerance and matching rules under Settings > Reconciliation |

## Screens

Everything the app has:

- Dashboard with greeting, company chips, subscription status, monthly stats, recent products and the
  tiles Invoice, Sales, Items, Customer, Supplier, Purchase, Expense, Journal, Reports. The groups and tiles of one
  kind of business (Hotel, Restaurant, Rental, Projects, Manpower, Professionals) and Inventory are shown only to a
  company in that business (Businesses & Tabs). The top bar is
  Dashboard and the groups that drop down on hover (or a tap on a phone): Sales (New Invoice, Sales,
  Delivery Challans, Credit / Debit Notes, Customers, Sales Report, Outstanding & Ageing), Purchases
  (Purchases & Quotations, Suppliers, Expenses), Inventory (Overview, Items, Stock in Hand, Stock Ledger, Stores, Adjustments & Wastage, Stock Count,
  Transfers, Recipes / BoM, Movements, Reports), Records (Receipts & Payments,
  Journal, Party Ledger, Profit & Loss, Balance Sheet, Group Statements), HR (Employees, Attendance, Timesheets,
  Reimbursements, Payroll, HR Settings) and Company (Company Profile,
  Companies, GST Returns, Export / Import, AI Access, Subscription); the company chip, dark mode and Logout
  sit on the right. An invoice pack and a role in another company trim the groups to what they may open.
- Recent panel: a column on the right of every screen (`js/aside.js`) with what was touched last in the books the
  screen is about. On the invoice editor it is the recent products (a tap puts one on the open invoice, or adds
  one more of it; from any other screen a tap starts a new invoice with it), the last invoices, the customers
  billed last and the challans; Purchases gets the last bills, the items bought and the suppliers; Stock the
  stock entries, stock in hand and the items; Receipts & Payments, Journal, Expenses, Contacts, the reports and
  HR each get their own set. Every entry is a link that opens the record. The x hides the panel and the floating
  Recent button brings it back (this browser remembers the choice, like dark mode); the grid button chooses, per
  screen, which sections show and how many entries (5 / 8 / 12 / 20), kept with the account's books on this device.
  Under 1100px wide the panel is a drawer opened from the Recent button. Nothing of it prints.
- Every customer and supplier carries a number, CUST-0001 / SUPP-0001, given when it is made (and on the first visit to
  the list for the ones from before); it syncs with the contact (contact_no). The number is the link that opens the
  contact from every list, so the lists have no Edit button: the number (or the employee code) opens the entry, for
  purchases, expenses, journal entries, receipts and payments, notes, employees and procurement alike. Every list shows
  one fact per column (phone, email, department, narration ... each in its own column, nothing stacked under another
  value), and the Customer / Supplier lists have **Columns**: tick the standard columns to show and add own columns
  (Area, Credit days, Contact person ...), each a field on every contact of that kind, kept with the contact (extra).
- Thermal receipt: a third print layout for restaurant / POS roll printers (80 mm or 58 mm): the shop, the bill
  number, table, PAX and date, the items with quantity x rate, net total, GST, the gross amount, the amount in words,
  the steward and a thank-you line, in a monospaced face. A restaurant (Food and Beverages, type Restaurant) prints on it until Print
  Settings chooses another layout; the paper size offers the rolls. The app has the same third layout under Layout & Paper, with the same default for a restaurant. PAX (covers) joins the Table & Service card.
- Employees carry the assets they hold (laptop, phone, uniform, keys: name, tag / serial, issued on, returned on,
  notes) under Assets held on the employee; the list shows what is still held and the Assets button lists every
  asset of every employee, with Excel export.
- Inventory (its own group, the dashboard tile too): an overview with the stock value, items in stock, low and out of
  stock, lots expiring in 7 days and the month's wastage; Adjustments (ADJ-) in or out with a reason (wastage, damage,
  expired, theft, own use, sample, surplus, correction); Stock Count (CNT-) against the books, the differences posted
  as an adjustment; locations (Main, Kitchen, Bar, a second godown) and Transfers (TRF-) between them; Recipes for a
  restaurant and Bills of Materials for everyone else, each sale taking the ingredients out of stock, with the cost
  per portion and the food cost %; a movement ledger per item and location with the running balance; Reports (stock
  summary over a period, valuation by the three methods, ageing and dead stock, fast and slow movers with ABC class
  and days of cover, expiry by lot); Settings for the valuation method, the reorder level and the shelf life. The
  features follow what Zoho Inventory, Odoo Inventory, TallyPrime and Petpooja offer.
- Procurement (Purchases group): requisitions of what is needed, by when and who asked (Low Stock fills one from the
  reorder level typed per item, and an item at or under its level is flagged with what is on order); purchase orders
  to a supplier with the expected delivery, rates, terms and a PURCHASE ORDER printout, made by hand, from a
  requisition or from Compare Quotes (the quotations recorded under Purchases, item by item, the cheapest marked and
  one draft order per supplier at the lowest rates); goods receipts against an order, line by line and in parts, the
  order going Draft > Sent > Partly received > Received > Closed / Cancelled; Make bill opens the purchase editor with
  the received items as stock, naming the order and the receipt. Nothing touches the books until the bill is saved.
- Email buttons: an invoice (its screen and the Sales list) to the buyer, a receipt to the customer, a payment
  reminder from Outstanding & Ageing (one customer, or Email all reminders to every customer with an email address),
  a purchase order to the supplier and a requisition to the company mailbox. The dialog shows the address (from the
  document or the contact), the subject and the message, all editable; Send asks the server to send it (the Supabase
  `mail` edge function, or the sync server's /api/mail, through the SMTP account that sends the OTPs), and when no
  server can send, the mail app opens with the message ready, which Open in mail app does straight away. The message
  carries the document as text; the PDF is printed from the portal.
- Invoice editor: number with step buttons and owner-defined format, date, payment mode, RCM for service
  businesses, buyer and consignee blocks with contact pick-list, other details (transporter, delivery note,
  buyer order no and date, reference, info), item rows with HSN (filled from the item master or the
  well-known HSN names), GST %, inclusive-of-tax toggle, quantity, UQC, rate, product sub-details, totals
  with CGST/SGST or IGST by state, rounding and amount in words.
- Save Draft keeps a half-done invoice or challan under its number in this browser without touching the books;
  Drafts (top of the editor) lists them to continue or delete, and saving the real document drops its draft.
  A saved invoice or challan opens locked (every field disabled, a bar saying so) so it is not changed by
  accident; Edit asks once and then unlocks it. Print, Duplicate, Challan, Receipt, Delete and Save Draft
  work on a locked invoice as they are.
- The invoice's extra fields follow the line of activity. A restaurant (Food and Beverages) gets a Table & Service
  card: the table number, the steward (picked from the employees; a new invoice names the employee the login
  belongs to) and other info, and none of the dispatch fields; both print on the Standard and Classic layouts and
  sync as table_no / steward (an app that does not know the columns leaves them as they are). A service business
  gets the reference, order / PO number and date and other info only. Retail, wholesale, manufacturing and general
  keep the dispatch details (destination, vehicle, transporter, delivery note ...), a transporter its consignment.
  The Classic printout's detail box follows the same choice.
- **Manpower and staffing invoices** (portal only): a *Services* company whose type is *Manpower and Staffing Services*
  (Company Profile) bills staff-wise. A new invoice opens on the **Staff Deployed** sheet instead of the item rows: the
  billing period (the month just ended up to the 10th, else the month running), the work site, the SAC (998519 unless
  changed; the other staffing, security and housekeeping codes are offered) and the GST rate of every line; then a
  person a row: **Name, Employee ID, Designation, Per (days / hours / months), Worked, Rate, OT hours, OT rate, Amount
  and Advance**. Amount = worked x rate + OT hours x OT rate. A name of an employee under HR fills in the code and the
  designation (never the salary as the rate); a name billed before also brings its unit and rates; **+ From
  Employees** ticks several employees onto the sheet at once. Under the rows: *Employer PF %* and *Employer ESI %* of
  the wages and a *Service Charge %* on the wages or on wages + PF & ESI; each becomes a line of the invoice worked out
  by itself. GST is charged on the full value (Section 15: wages, statutory contributions and the commission); the
  **advances** come off the invoice total after GST as *Less: Advances* and *Net Payable*, in the totals and on the
  printouts. The books keep the invoice at its full total: the advance is recorded as a receipt against the invoice,
  like any money received. The Standard and Classic printouts carry Name, Emp ID, Designation, Worked and Rate as
  columns, the overtime and the advance under the name, the period and the site in the details box. *Duplicate*
  copies the people, rates and charges for the next month with the advances cleared; a new sheet takes the SAC and
  the charges of the last one. The tick *Staff-wise billing* takes one invoice back to plain lines (a placement fee,
  say). How it is kept: every person is an invoice line (desc the name, qty the days or hours, uqc DAY / HRS / MON)
  with staff: { empId, designation, ot, otRate, advance }, the PF / ESI / service charge lines carry auto, and the
  sheet is staff on the invoice; they sync between portal devices as the staff column of the invoice row (JSON). The
  app shows such an invoice as plain lines and leaves the sheet as it is. The model follows the usual Indian
  manpower supply bill (wages statement, employer PF 13% and ESI 3.25%, service charge, GST 18%) and what Zoho Books,
  TallyPrime and the staffing billing of Keka / greytHR offer. Test: PLAYWRIGHT_CORE=... node tools/staffing.js.
- **A manpower invoice prints a line a designation, and the people go on the wage sheet** (4 Dec 2026). The printed
  invoice (Standard and Classic, `staffGroups` in `js/print.js`) no longer lists the people: its lines are *Details*
  (the designation), *HSN/SAC*, *Billing Rate* (when everybody of the designation is billed at one rate), *Quantity*
  (the number of people), *Duty Performed* (their days or hours together) and *Amount*, then the employer PF / ESI
  when billed apart and the service charge as **Management Fee** with its percentage. The invoice screen shows the
  same lines above the sheet (*Invoice lines, as printed*), and so does Manpower > Generate Invoice before the invoice
  is made. **Bill By** on the sheet (`staff.basis`): *Bill rate x days or hours worked* as before, or **Salary: cost to
  company**. On salary a person's row is *Month Days*, *Days Present* and *Monthly Salary* (`it.staff.gross`,
  `it.staff.mdays`; Generate Invoice takes the pay rate of the roster as the month's salary), and the amount is the
  pro-rata CTC of `U.wageRow`: the salary for the days present out of the month days (basic 50%, HRA 30%, conveyance
  10%, special 10%: `U.WAGE`) with the employer's PF 13% and ESI 3.25% of the basic, so those are not lines of their
  own; *Management Fee %* is on that cost. **Wage Sheet (Excel)** downloads `<client> Wage Sheet <Mon YYYY>.xlsx`
  (`Manpower.wageBook`, written by `U.xlsx`, a small workbook writer): a sheet with the invoice, then a sheet a
  designation with a person a row in the columns an agency sends its client (full salary by its heads, PF and ESI of
  employer and employee, PT 150 above 15,000 and 200 above 20,000, net pay; the same pro-rata; service charges, GST,
  total invoice), as formulas. **Wage Sheet (PDF)** and *Print Annexure* print it in fewer columns; an invoice billed
  at a rate keeps its Workings. **The salary structure is the company's own** (4 Dec 2026): *Salary
  Structure* on such an invoice, and in Generate Invoice, opens `Manpower.wageDialog`: the heads as percentages of the
  salary (they have to come to 100), the employer's and the employee's PF and ESI as percentages of the basic, and
  the slabs of professional tax (earnings above, tax a month). Kept as `wage` of the company's `settings` record
  (synced; the owner or an admin changes it; nothing is kept while it is the usual figures of `U.WAGE`). An invoice
  keeps the structure it was made with (`staff.wage`, set by `staffSync`), so a later change does not move the
  amounts of a saved invoice; its wage sheet writes those percentages and slabs into its formulas
  (`U.wagePtFormula`). `U.wageNorm` makes a whole, valid structure of whatever is kept. From 3.16
  the app prints such an invoice the same way: it keeps the staff sheet that comes with the invoice (`invoices.staff`,
  asked for once more by an app that learns the column: `stf` in `Sync`), `staffPrintLines` in `MainActivity.java`
  groups the lines for the Standard and Classic PDFs, and a rate is opened with up to six decimals so that the amount
  of a line does not change (the portal rounds the salary rate to six). Making the invoice, the wage sheet and Generate
  Invoice stay in the portal (the Manpower tile). Test: `PLAYWRIGHT_CORE=... node tools/wagesheet.js` (the figures of a
  real wage sheet: 11 people, 316 days, 2,95,040 and 22 people, 468 days, 3,83,765).
- **Wage Sheet tab** (Manpower > Wage Sheet, 5 Dec 2026): the wage sheet of a client for a month on the screen, in
  the columns of the Excel sheet an agency keeps. Above it: *Client*, *Month*, *Month days* (the days a full salary
  is for), *Service charge %* and *GST %*. A person a row (the members deployed at the client in the month): only
  **Days Present** and the monthly salary (**Total Earnings**, starting as the pay rate of the roster) are typed;
  beside them, worked out as they are typed (`U.wageRow`, the company's *Salary structure*): **Full Salary** (basic,
  HRA, conveyance, special, PF and ESI of the employer, gross CTC, PF and ESI of the employee, PT, net pay),
  **Pro-Rata Salary** (the same for the days present) and **Billing** (service charges, pro-rata CTC + service
  charges, GST, total invoice), with the totals under the columns. *All present* fills the month days where nothing
  is typed. **Save** keeps the days and the salary as the month of each member (`work[ym]`: `qty` in days, `gross`,
  `md`, the client), which Days Worked, the reports and Generate Invoice read (a salary typed here is the one
  billed). **Download Excel** writes `<client> Wage Sheet <Mon YYYY>.xlsx` from what is on the screen: a sheet a
  team in the same columns, as formulas (`Manpower.wageBook(inv, true)`, without the invoice sheet).
  **+ Add person** gives a row to type somebody new into (employee ID, name, designation, days, salary): Save puts
  the person on the roster, deployed at the client from the first of the month, with the salary as the pay rate and
  the next number of the roster's own numbering when no ID is typed; a name or an ID the roster has is that member.
  The client list is the clients of the roster and the customers of the books, so a new client starts with an empty row.
  **Month days a row**: every row has its own *Month Days* (kept as `md` of the month); the figure above the sheet
  is what a row starts with and moves the rows that have not been given their own; Generate Invoice bills a person
  on the month days of the row (`staff.mdays` of the line). **Team**: a column to type the team of a person (it
  starts as, and is saved as, the site the member is deployed at); the Excel file has a sheet for each team, named
  `<team> <Mon YYYY>` (`wageGroups(inv, true)`; the designation where no team is typed).
  **Create Invoice** saves and opens Generate Invoice for the client and the month, billed on salary. The service
  charge and GST typed last are remembered in the browser. Test: `PLAYWRIGHT_CORE=... node tools/wagetab.js`.
- **Month Run tab** (Manpower > Month Run, in the navigation after Members; 5 Dec 2026): the month-end of the agency in one place, instead of a
  client at a time over three screens. Above: *Month* (the month just ended up to the 10th, else the month running),
  *Bill by* and *Management fee %* (as the last staff invoice). A line a client that had people in the month
  (`Manpower.runState`): the people, how many have their attendance marked and their days entered, where the days
  will come from (Days Worked, else the attendance), the value before GST and the invoice total, and the stage:
  *Attendance not marked*, *n without a bill rate* (or pay rate, on salary), *Ready to bill*, or *Billed* with the
  invoice number, which opens it. **1 · Mark attendance** (`runMark`, after a confirmation) marks everybody present
  on the days they were on a site in the month, by the deployment dates and not after today, and the Sundays weekly
  off, where nothing is marked; the absentees are then changed under Attendance. **2 · Fill days worked**
  (`runFill`) enters the month of everyone with nothing entered from the attendance (hours at 8 a day, a rate per
  month by the paid days), with the rates, the client and the site of the month, as Days Worked keeps them.
  **3 · Create invoices** (`runInvoices`) fills the days first, then shows what every client not billed yet will be
  billed (people, value, GST, total, and why a client is held back) and saves all the invoices in one go
  (`Invoice.manpower` builds one, `Invoice.auto` saves it: the next numbers, the period lock and the invoice pack
  as Save has them). A client billed for the month (`Manpower.billed`: a staff invoice of that buyer whose
  `staff.mp.month`, or the month of its period, is the month) is never billed again here, and **Generate Invoice
  says *Already billed*** with the invoice number when such a client and month are chosen. *Wage Sheet* and
  *Invoice* on a line open the sheet or Generate Invoice of that client. **Needs attention** under the list:
  deployments past their last day and still shown as deployed (*Release them* ends each on its last day: to the
  history, the member available again), people on a site with neither a pay rate nor a bill rate, and papers that
  have run out. **Fixed with it**: a save under Days Worked dropped the monthly salary and the month days typed on
  the Wage Sheet (`gross`, `md` of `work[ym]`), so the invoice went back to the pay rate of the roster; they now
  stay with the month. Test: `PLAYWRIGHT_CORE=... node tools/monthrun.js`.
- **Manpower tab** (portal only): a manpower and staffing agency keeps people rather than stock, so a *Services*
  company of the type *Manpower and Staffing Services* gets a **Manpower** group in the navigation, before Inventory
  (which stays), and a Manpower tile on the dashboard. It is a roster kept for reference: nothing in it runs attendance
  or payroll (that is HR), and a member does not have to be an employee. **Members**: code (MP001 ...), name, gender,
  date of birth, father's / spouse's name, mobile, address, emergency contact; the **skill set**: trade / designation,
  skill category (Unskilled, Semi-skilled, Skilled, Highly skilled), skills as tags, experience, education, languages,
  certificates and licences with number and validity; engagement (on our rolls, contract, daily wage, through a
  sub-contractor, freelance), joined on, engagement ends; status (Available, Deployed, On leave, Inactive); **pay rate**
  and **bill rate** per day / hour / month with the margin between them, overtime rate; Aadhaar, PAN, UAN, ESI number,
  bank account, police verification and medical fitness with their validity; notes. Search over name, code, trade,
  skill, phone, client and site, chips by status, filters by category and skill. *Deploy* sends a member to a client
  (a customer) and site with dates, shift and the bill rate for that client; *Release* ends it and keeps it in the
  member's history; changing the client on the member does the same. **Deployment**: a card per client and site with
  the headcount by trade and what a day bills, then the bench (available now) and who is on leave. **Skills**: the
  people of every skill and of every category, and how many are free; a skill opens its people. **Papers**: what has
  expired, what runs out within 60 days (police verification, medical fitness, licences, the engagement, a
  deployment) and what is missing (Aadhaar, bank account, police verification). *Upload CSV / Excel* (template,
  upsert or insert only), *Export Excel*, *From Employees* (copies the employees under HR, never the salary) and
  *Register* (the roster printed in the columns of Form XIII, the register of workmen employed by a contractor).
  The invoice's staff sheet reads the roster: a member's name fills in the code, the trade, the unit, the bill rate
  and the overtime rate; **+ From Manpower** lists the members (and the employees not on the roster), with the ones
  deployed at the buyer of the invoice first and ticked. How it is kept: the manpower collection, mpw:<id> on the
  server, in backups as the manpower table; the app leaves it alone. The owner, an admin and an accountant change it,
  a viewer reads it; the HR roles, sales and employee logins do not open it (the server gives the HR roles the HR
  records only, so nothing changes in companies.sql). Benchmarks the fields follow: the temp profile of Zoho Workerly
  (base pay rate, job rate, availability, the job a temp is on), the candidate record of staffing systems such as
  Bullhorn (skills, certifications, status), the education / occupation / skill type of e-Shram, and Form XIII of the
  Contract Labour Central Rules (name, sex, father's name, designation, address, commencement and termination).
  Test: PLAYWRIGHT_CORE=... node tools/manpower.js.
- Quick items: starter items for the line of activity plus the item master, with search, category chips
  (rename / remove), list or grid view, quantity steppers, per-invoice price and GST, add / customise /
  remove items. *Construction* starts with building materials, finishing, plumbing & electrical and the works
  contract and labour (SAC 9954); *Medical* with medicines, surgical items and consumables, devices and the exempt
  health services (SAC 9993). The starter prices and GST rates are only a start: Customise Item sets the real ones.
- Stock and sales: a sale takes a stock item out of stock (the sale of a dish with a recipe takes its ingredients).
  A stock item is one with stock coming in under the same name, whatever the capitals and the spaces. In a business
  that sells goods (not a restaurant, a service or a transport business), goods sold are stock even when nothing of
  them was taken in: an item of the item master, or an invoice line with an HSN code, that is not a service (SAC
  99...). Its stock then shows below nil, which says the purchase or the opening stock is still to be entered. The
  app works it out the same way (Inventory.java).
- Updates: the service worker asks the server for every page and script afresh (the browser's ten-minute copy used to
  hide an update), looks for a new version whenever the tab comes back into view, and a bar offers *Reload* once one
  has taken over.
- A restaurant's Menu: a new invoice of a restaurant opens on the menu before the invoice, laid out like a food
  ordering app: the categories down the side (a row of chips on a phone) with the number picked from each, the
  dishes of each category under its heading. Tapping a dish (or ADD) puts it on the invoice at once, ADD turns into
  − n +, and the bar at the foot counts what is on the invoice; Go to Invoice closes it. Search, + Add Dish, the
  price of a dish (for this invoice, or Customise Item) and renaming a category are there too. The invoice's own
  button is Menu instead of Quick Food Items, and Save moves on to the next invoice with the menu open again. Not
  on a saved invoice, a draft, a copy, a challan, or for a Food and Beverages trader or distributor.
- Printing: Save keeps the invoice and moves on to the next invoice number, Print / PDF prints straight away with the layout picked from previews under Print Settings (A4 unless changed); delivery challan for any invoice (also from the Challan button in Sales), envelopes
  (DL, C5, #10), purchase record / quotation, credit and debit notes; paper sizes A4 / A5 / Letter / Legal;
  above the limit under Settings > E-Invoice & E-Way Bill (₹50,000) the e-invoice and the e-way bill are asked for first (`js/edocs.js`). The browser's
  print dialog saves the PDF. Every printout ends with "Powered by BlitzBook", a link to <https://blitzbook.co.in>
  that the PDF keeps (the app's PDFs print the address beside it). While the print dialog is up the
  page title is the document number and date ("Invoice 0001 - 03/10/2026"), so a browser header line or the
  PDF's title shows that and not the portal's own title. On the Classic layout the last page fills the room
  above the totals with the item columns, so the totals, bank details and signature sit at the foot of the
  frame instead of a blank box following them.
- Terms & conditions and payment due date: the company profile holds the terms (one per line) and a credit
  period in days. Each invoice has *Include terms & conditions on the PDF* (on by default when terms exist)
  and a *Payment Due Date*; a Credit invoice gets the date filled in from the credit period until one is
  typed. Both layouts print the due date beside the payment mode and the numbered terms at the foot. The
  terms are kept with the invoice as saved (`due_date`, `terms` in the sync row; the app leaves them as they are).
- Duplicate (Sales list, and on an open invoice): a new invoice with the same buyer, consignee, goods, payment mode
  and terms under the next number and today's date, ready to check and Save; what belonged to the original
  consignment (delivery note, order, e-way bill / reference, vehicle, LR) is left blank and the due date follows the
  new date. The original invoice is not touched.
- Delivery challans (Sales > Delivery Challans): goods sent out before or without an invoice, numbered
  DC-0001 onwards in the same editor (no rate needed), printed as a challan, turned into a Credit invoice with
  Make Invoice (the invoice carries the challan number under Delivery Note and the challan shows which
  invoice it became; deleting that invoice reopens the challan). They sync with the app as `dc:<no>`.
- Upload PO (Sales): a CSV / Excel file of customer purchase orders in the BlitzBook template (one row per
  item, PO Number on each row; a blank PO Number continues the row above; Rate is the price before GST,
  blank takes the item master price). A preview shows what each PO will do, then every PO becomes one Credit
  invoice: a PO number already on an invoice updates that invoice, the rest are inserted; customers and items
  are upserted into the masters. Dates may be dd/mm/yyyy, ISO or Excel serials.
- Every upload (contacts, stock, purchase orders, bank statement) offers the same choice for rows already in
  the books, **Upsert** (new rows are added, the ones already here are brought up to date) or **Insert only**
  (new rows only, the rest are left as they are; remembered as `upload_mode`), and ends with a result dialog
  counting what was *inserted*, *updated*, *unchanged* (identical already) and *skipped*, with the reasons.
  Contacts match by name, stock items by name among the lines uploaded earlier (upsert sets the file's
  quantity and rate; purchase-bill stock is never touched), purchase orders by PO number, statement lines by
  date, amount and narration (upsert updates the party and the bill the voucher is against).
- Credit notes must name their invoice and cannot exceed what is left of its value; an invoice with credit
  notes against it cannot be deleted until they are.
- Customers / suppliers with TDS settings, CSV or Excel upload in the app's template, bulk delete.
- Item master with codes, categories, bulk category / GST / delete; items invoiced or bought as stock join
  it automatically; removed starter items stay hidden.
- Purchases and quotations (convert to purchase), reverse charge, GST-inclusive rates, TDS from the
  supplier's record, stock flag per item; stock in hand with CSV / Excel upload of opening stock, delete
  one stock item or many at once (optionally from the item master too).
- Expenses with GST (bill value or taxable value), vendor GSTIN, reverse charge.
- Receipts & Payments: money received from a customer (against an invoice, with the outstanding balance
  shown) or any other income, money paid to a supplier (against a purchase) or any other outgoing; cash or
  bank with UPI / cheque reference; printable receipt voucher. Upload a bank statement (CSV or Excel export
  of any bank, or the template) and every line becomes a receipt or payment: parties are matched from the
  narration (and remembered for next time), lines already recorded are spotted on a re-upload. A payment is
  knocked off against the supplier's open bills the way a receipt is against invoices (several bills, the rest on
  account).
- Bank Statement (Reports, Records; `js/bank.js`, route `bankstmt`): the statement uploaded once and kept line by
  line (collection `bank`, synced as `bnk:`). On the right of each line a dropdown says what it is: Customer,
  Supplier, Contra (cash put in or drawn, another account of one's own), Expense, Bank Charges, Other Income /
  Interest, Capital / Loan / Drawings, Other Account; a deposit and a withdrawal offer the ones that fit. For a
  customer or supplier the party is chosen next and their pending invoices or bills show under the line,
  highlighted: the ones ticked are knocked off (a number found in the narration is ticked by itself), the rest stays
  on account. Post writes the entry through the bank book and puts its number on the line: a receipt (RCT-), a
  payment (PMT-), a contra (CTR-, a journal entry between Bank and Cash or another account) or an expense (EXP-).
  Post all ready does every line that is placed. Edit opens that entry in its own editor and comes back; Undo
  deletes it and the line is pending again. Pending / Posted filters, a period, Excel and PDF. Expenses and plain
  journal entries now carry their number to the app and back (`doc_no`). The owner, an admin and the accountant
  open it.
- Journal vouchers with any number of debit and credit lines, auto-balancing, account picker with
  natures, create party / account in place. Receipts and payments appear here too.
- Sales report, Profit & Loss and Balance Sheet with the same lines and figures as the app, Excel export.
  Receivables and payables are party-wise: credit sales, credit purchases, notes on account and receipts /
  payments net off per customer or supplier, and each outstanding party is listed.

## Company profile

- **Company Master Profile** is changed by the owner or an admin only. Every other role opens it with all the fields
  closed, a note saying so and no Save button; a save from such a role is refused as before, and by the server too.
- **Line of activity**: Food and Beverages, Retailer, Services, Manufacturing, Wholesale, Transporter, Construction,
  Medical or General; it decides the invoice's extra fields and the starter quick items. A *Services* company also says
  what it does (`U.SERVICE_TYPES`: General, Professional and Consulting, IT and Software, Design and Marketing, Repair
  and Maintenance, Facility Management, Education and Training, *Manpower and Staffing Services*; serviceType, synced
  as service_type; the app has the same choice from 3.15, an older app leaves the field alone). Manpower and Staffing
  bills on the staff sheet (see Manpower and staffing invoices) and has the Manpower tab; Professional and Consulting
  has the Professionals tab. The line also decides which tabs the company is shown, and a company whose businesses
  keep no goods is asked *This business also keeps a stock of goods* for the Inventory tab (see Businesses & Tabs). A *Food and Beverages* company also chooses what it does: *Restaurant*, *Trading* or
  *Wholesale and Distribution* (`activitySub`, synced as `activity_sub`). Only a restaurant gets the Table & Service
  card, the recipes wording and the thermal receipt as its starting layout; a trader or distributor bills with the
  dispatch details like any goods business. A company saved before the choice existed counts as a restaurant.
- **Financial year**: asked for as *Financial Year Starts From* (the month, and the year typed in, not picked from a
  list) with *Financial Year Ends On* filled in beside it. April to March is the usual one; January to December or
  any other month works (`fyStart` the year, `fyMonth` the month; synced as `fy_start` / `fy_month`). `{FY}` in the
  invoice number reads 2026-27 or, for January to December, 2026, and "This financial year" in the reports follows
  it. GST returns stay on April to March.
- **Books Start From**: the day the books begin (`booksFrom`, dd/mm/yyyy, synced as `books_from`; empty = the first
  day of the financial year typed above, which the field follows until a day of its own is given). Entries dated
  before it are refused. An earlier day (1 April of last year, say) lets last year's bills, receipts and payments
  in; a day after the financial year ends is refused. Books that already hold earlier entries (migrated from Tally,
  SAP or other software, or restored from a backup) begin with the earliest of them: the profile saves and moves the
  date there by itself, and such entries can still be edited.
- **Opening balances of a financial year**: whatever is dated before a financial year is that year's opening
  balance. The **Balance Sheet** has two columns, *Opening* (the first day of the financial year the date falls in,
  or the day the books begin when that is later) and *As at*; `Books.balanceSheet(day, true)` is the position a day
  begins with. The **Party Ledger** opens on this financial year with *Opening balance brought forward* (All dates
  lists every entry); a party with nothing in the period still shows what was brought forward. **Journal > Opening
  Balances** (also on the Balance Sheet) is one voucher dated the day the books begin for what they begin with: debit
  cash, bank, the customers who owe, assets; credit the suppliers owed and loans; Capital takes the difference and
  lines without an amount are dropped. A voucher whose narration starts with "Opening balance" dated on that day
  counts as opening (the one a migration writes too), and stock uploaded on that day is the opening stock. The app
  has all of it under the same names. Test: `PLAYWRIGHT_CORE=... node tools/opening.js`.
- **Company logo**: *Attach Logo* in the profile. The logo takes the place of the BlitzBook mark in the top bar and
  prints at the head of invoices, challans, notes, vouchers, purchase orders and reports (`logo`, a data: URL, synced
  with the profile so the app prints it too).
- The top bar names the login in use beside the company chip (hover for the mobile number or email).

## Split Company by Financial Year (`js/split.js`)

Company > **Split by Financial Year** (and Company Profile, which offers it when a later financial year is chosen while
the books hold entries of earlier years; the app opens this screen from its Company Profile and its menu). The owner
breaks the books at the first day of a financial year, the way a year is closed and the next one opened:

- **The open company carries on** from that day with its members, roles, subscription, links and settings, and keeps
  every entry dated on or after it. It begins with **one opening voucher** ("Opening balances as at 01/04/2026, brought
  forward from ...") holding the closing balance of every real account: cash, bank and every further bank account, each
  customer and supplier, fixed and other assets, loans and other liabilities, Input / Output GST, reverse-charge GST
  payable, TDS payable and capital accounts of their own (a partner's capital). Income, expense and purchase accounts
  are closed: the profit or loss of the earlier years and the drawings go into **Capital**, the balancing figure, so the
  new year opens with exactly the owner's capital the earlier years closed with. Amounts owed with no party (a credit
  sale to a walk-in buyer, an expense on credit) are carried as *Sundry Debtors* / *Outstanding Expenses*; a party that
  was only a name on bills becomes a contact.
- **The unpaid bills** are carried one by one on that voucher (`bills`: no, date, party, amount, side; synced to the
  app as the `bills` column of the voucher), each under its number with the year it is of, `INV-0007 (2025-26)`, so it
  never meets a number of the new year (formats without {FY} start again from 1, which the GST rules allow). Outstanding
  & Ageing, Supplier Outstanding, the receipt / payment knock-off, the dashboard and the app list them as open bills,
  aged from their own date. Receipts, payments and notes of the new year already entered against an old bill are
  re-pointed to its carried name (unless a bill of the new year has that number).
- **The closing stock becomes opening stock**: an STK document dated that day, valued so it is worth exactly what the
  year closed with (FIFO lot by lot, the weighted average or last rate otherwise), and a transfer to every location other
  than Main that held stock. Items below zero start at zero (the screen says how many).
- **A new company** ("Vanya Living (2024-25 to 2025-26)", in the same group) takes every entry dated before the day,
  with the parties, items, accounts, settings, recipes and inventory settings; its books end the day before
  (`booksTo` / `books_to`): later dates are refused there (`U.booksDateError`, the app's `booksDateError`), earlier ones
  can still be corrected. It is made by `split_company` (server/supabase/split.sql) and needs **no Additional company
  licence**. HR & payroll, procurement, hotel, rentals, manpower and the roles stay with the company that carries on.

Order of work: sync (the app first sends what the phone holds), the new company is made and filled on the server, and
only then are the earlier entries taken out of the open company and the opening entries put in, so a dropped
connection leaves the books as they were. The screen shows the opening voucher, the stock, the bills, the profit closed
into capital and whether the opening capital ties with the closing Balance Sheet, with *Download a backup first*.
Test: `node server/supabase/split-test.js` (the 1 April Balance Sheet equals the 31 March one; today's Balance Sheet,
profit, stock and outstanding are what they were before the split; the new company holds the earlier years whole).

## Companies, groups and members

- **Companies** (top bar) lists every company the account owns or has been given a role in, grouped. *New
  company* makes another company owned by the account (its profile is then filled in under Company Profile);
  *Group / name* puts a company in a group; *Members* adds people by mobile number or email with a role and
  changes or removes them. Someone with a BlitzBook account gets the role at once and an email saying so; someone
  without one is **invited**: the server keeps the mobile number or email with the role, an email tells them who
  added them to which company in what role and asks them to register at blitzbook.co.in (or in the app) with that
  email, and the company is theirs to open the moment they do (the invitation is listed under Members until then
  and can be withdrawn; `server/supabase/functions/invite` sends the mail); *Delete* (owner) removes a company with all its books; *Leave*
  drops a company one was invited to. **A member who is removed** (Members > Remove, by the owner or an admin) loses
  the company at once: the server gives the login nothing of it, the company leaves its list, and the portal and the
  app wipe the books they had kept of it (a login working in it is taken back to its own books with a note). When
  that was the member's last company and the account keeps no books of its own (no invoices, purchases, parties or
  employees, no paid plan, licences, companies or members of its own), the login is **deactivated**: the portal and
  the app refuse it with "Login deactivated", offline too once the device knows, and the server gives it no books at
  all. It works again the moment a company adds the person as a member. Somebody who keeps books of their own only
  loses the company; leaving by oneself never deactivates. Needs `server/supabase/companies.sql` run again (until then
  nothing is deactivated). The company chip in the top bar (and *Switch company* on the dashboard)
  switches between companies; the chip shows the role in another owner's company. Someone invited into a company who
  keeps no books of their own (their first company was never set up) is not offered *Switch company* or that empty
  company: the chip opens the company profile for them instead.
- Roles: **Owner** everything, members, subscription, deleting the company; **Admin** everything in the books,
  the profile and the members; **Accountant** sales, purchases, stock and the accounts (every record of the books and
  the reports), not HR & payroll, the profile or members;
  **Sales** sales invoices, delivery challans, credit / debit notes and receipts for the customers assigned to them, and items; **Manager** the HR
  screens, and approves timesheets and reimbursements; **HR** the HR screens only (employees, attendance,
  timesheets, reimbursements, payroll, HR settings), approving only as somebody's reporting manager, and nothing
  of the books (the server shows an HR or manager login only those records, and refuses a decision on a timesheet
  or claim by anyone not entitled to it, one's own included);
  **Viewer** looks at everything, changes nothing. Screens and tiles a role cannot use are not offered; a save a role may not make
  is refused with a note, and the server refuses it as well.
- **A sales person and their customers.** A login with the Sales role (or a custom role that works like it) sees only
  the customers **assigned** to it and the ones it adds itself, with the invoices, delivery challans, credit / debit
  notes and receipts of those customers: the customer list, the sales list, the reports, the outstanding, the party
  ledger, the search and the Recent panel all show that part alone, and nothing of purchases and expenses. The
  owner, an admin or an accountant assigns a customer on the customer itself (*Assigned to (sales person)*, the
  members of the company) or several at once from the customer list (Select, *Assign to sales person*);
  `assignedTo` on the contact, the sales person's mobile number or email, synced as `assigned_to`. Document numbers
  still run over everybody's documents, and a number taken by a document the login does not see is refused. *Roles &
  hierarchy > Sales* has the tick *Sales people see only the customers assigned to them* (on unless unticked:
  `salesAll` on the roles record). It is done in `Store` (`scope`, `whole`): a list read gives the visible part, a
  save puts the hidden records back, sync and backups work on the whole lists. In the app such a login works in the
  portal's sales screens, opened inside the app. The server still lets a Sales member read the company's books: the
  limit is the portal's and the app's, like the rights of a role. Test: `PLAYWRIGHT_CORE=... node tools/access.js`.
- Custom roles and the hierarchy (**Roles & hierarchy** on the Companies screen and in the Members dialog, for the
  company that is open): the owner or an admin makes a role with a name of its own (Store Manager, Cashier,
  Steward) that *works like* one of the built-in roles, *reports to* another role and *sees* the modules ticked
  (Sales, Purchases, Inventory, Accounts & reports, HR & payroll, GST & data; only the ones the base role reaches
  are offered). The dialog shows every role in its reporting line; a built-in role can be given another role to
  report to. Members and invitations are given a custom role from the same list as the built-in ones. The roles are
  one record of the company's books (`roles`: the roles, who has which by account, mobile or email, and the
  reporting lines of the built-in roles), synced like the rest and read by the app too. **Edit** on a built-in role
  (Admin, Accountant, Sales, Manager, HR, Viewer) shows the same tick-boxes under *What this role can access*:
  whatever is unticked is hidden from every member with that role (`builtin: { role: { rights, modules } }` in the
  roles record; all ticked = no narrowing). Owner always has everything, and Employee has only its own clock,
  timesheet and claims, so neither has boxes.
- **Tab Access** (Company > Tab Access, and the button on the Companies screen; the owner and the admins): a grid of
  every tab of the menu against every role (the custom ones too). A tick shows the tab to the members with that role,
  an unticked tab leaves their menu and their dashboard, in the portal and in the app, and the screen is refused; a
  dash is a tab the role does not reach at all (its base role and its rights decide that, and the server). The owner
  always sees everything, and Dashboard, Company Profile, Companies, Licences and Subscription are never taken away.
  Kept as `hide: { role id: [tab ids] }` on the roles record; a tab id is the screen, with its first parameter where
  several entries share one (`notes:DN`, `contacts:Supplier`, `inventory:count`). `Companies.tabOff / routeOff /
  tileOff`; in the app `myHiddenTabs` and `tileTabs` (MainActivity). Test: `node tools/tabaccess.js`.
- **Features & Buttons** (Settings > Features & Buttons, `js/features.js`, 5 Dec 2026): what a company is offered is
  no longer written into each screen. Every tab of the menu and every optional button is a feature with a key; it has
  a **standard** worked out from the businesses of the company and from what its books hold, and the owner or an admin
  switches any of them off, or on, against it. Nothing has to be set up: a services company or a restaurant starts
  without Delivery Challans (the tab, the button on Sales, the action of an invoice in the list and the button on the
  invoice), a business that buys no goods without Procurement, a restaurant without Upload PO; a trader starts with
  all of them. A standard never hides what is in use (a company that has made a challan keeps them). The buttons
  Receipt, Email and Duplicate of an invoice can be switched off too, and a tab that is off takes its buttons along
  (Credit Notes, Outstanding, Report on Sales). Only a choice against the standard is kept (`features: { key: bool }`
  of the `settings` record, synced; a key is a feature id or `tab:<tab id>`), so *Use standard* clears it. A tab that
  is off leaves the menu, the dashboard, the Recent panel and Tab Access of everybody, the owner included, and its
  screen is refused (`Business.hiddenIds` adds `Features.hiddenTabs`); a save writes them to `hideTabs` of the `biz`
  record, which the app follows for its tiles. From 3.17 the app works the standard out itself (`featureOn` in
  `MainActivity.java`), hides its own Challan, Upload PO, Credit Note, Receipt and Duplicate buttons the same way and has
  **Features & Buttons** in its menu for the ones it shows. **Fields of the invoice** (5 Dec 2026) are features too: *Shipping / consignee details* (`fldShip`: on for a
  business that sends goods out), *Payment due date* (`fldDue`), *Terms & conditions* (`fldTerms`) and *Invoice currency*
  (`fldCurrency`: on once the company has added a currency). One that is off is hidden on the invoice, and a new invoice
  does not carry it (no due date worked out, no terms printed); an invoice that already holds a value in it keeps
  showing it, and a transporter's consignment note keeps its consignee. The fields of Other Details stay under
  Invoice Fields. The app's invoice has only the shipping details of these, and follows `fldShip` from 3.18.
  A new optional button or field asks `Features.on('<id>')` and is added to
  `FEATURES`. Test: `PLAYWRIGHT_CORE=... node tools/features.js`.
- **Printouts put right** (5 Dec 2026, `js/print.js`). *Standard*: every line of the buyer's address is printed (it
  stopped after two); the totals stand on the right and end *Total*, *Round Off* (what rounding took or gave) and
  *Grand Total* (the amount to pay), one line when nothing was rounded, where the payable amount used to be labelled
  "Rounding". *Standard and Classic*: an item is printed as it was typed (`itemName`: "Air Fryer 4.5L", not "4.5l";
  only a word typed all in small letters gets its capital); a bank row with nothing in it is left out, and the box
  too when no account is kept; a delivery challan has *Received in good condition* (received by, date, signature and
  seal) where the bank details were. *Classic*: the heading and the declaration say goods, services or goods /
  services by what the invoice holds (`supplyKind`: every line a SAC code 99... is services), an invoice of services
  has no *Terms of Delivery*, and the quantity is totalled only when every line is in one unit. The app's PDFs are as
  they were.
- **Manpower made simpler** (5 Dec 2026). The heading has *Generate Invoice*, *+ Add Member* and **More** (upload,
  template, From Employees, Export Excel, Register); the tabs are *Members*, *Month Run*, *Wage Sheet* and **More**
  (Attendance, Days Worked, Deployment, Skills, Papers, Reports; the one that is open shows beside them); the counters
  stand on the roster tabs only; the members list leaves out a column nobody has anything in (category, skills,
  experience, engagement).
- **More screens follow the business** (5 Dec 2026): Purchases shows *Procurement*, *Stock* and *Debit Notes* only
  when those are on; the Reports tile does not list a screen that is off; an invoice line without a code asks for an
  e-way bill only in a company that sends goods out (`Features.sendsGoods`); a company that keeps no stock is not
  warned about stock running short and its new purchase lines are not ticked *Stock* (`Features.stockOn`).
- **The other printouts, and the rest of the screens** (5 Dec 2026). *Purchase order, purchase record, quotation,
  credit / debit note*: the amount in words says the figure, paise and all (7,200.95 was "Seven Thousand Two Hundred And
  One"); rate and amount stand to the right; a purchase record no longer prints "(stock)" after an item. *Receipt /
  payment voucher*: the whole address of the party, and no "Against Invoice: -" when it is against none. *Standard
  invoice*: no "Phone: | Email:" of a company that has neither, and an invoice of services with no consignee of its
  own has no *Ship To* (the buyer was printed twice). *Workings* of a manpower invoice: without overtime the overtime
  columns, and Wages beside Amount, are left out. **Screens**: a company without the Inventory group has **Items &
  Services** under Sales (route `catalog`, the Items screen, which then says so and has no Stock in Hand button);
  Profit & Loss says *Direct costs* and the Balance Sheet has no *Stock in hand* line for a company that keeps no
  stock; a credit note has no "goes back into stock" tick there; *TDS applicable* on a customer or supplier is a
  field of Features & Buttons (`fldTds`: off as standard for a restaurant or a retail shop, and outside India; a
  contact that has TDS keeps showing it).
- **A manpower invoice in the company's own words, and its annexure** (5 Dec 2026). *Particulars on the invoice* on
  the staff sheet (`staff.particulars`, suggestions such as Professional Charges or Manpower Supply Charges; a new
  sheet takes the one of the last staff invoice): the printed line says that, with the designation, which is only the
  work of the people, in small under it; left empty the line is the designation as before (`staffGroups`). **Print /
  PDF of an invoice made from workings prints its annexure after it, from the next page**, in one PDF (*Invoice only*
  and *Annexure only* are in the dialog). **No column is cut off**: a table wider than its page is made smaller until
  it fits (`fit` in `PAGINATE`; the flow is as wide as the sheet so that it is seen), and a report of more than ten
  columns printed by itself (the wage sheet) is laid on its side. **Manpower > Attendance**: a day still to come takes
  leave, a holiday or a weekly off, never present, absent or half day (a tap, the heading of a day and *Deployed
  present* all say so); **Apply Leave** marks a member's leave from a day to a day, the days to come and over the end
  of a month too (`leaveDialog` in `js/modreports.js`). HR > Attendance had the rule already.
- **A manpower invoice is one line of Professional Charges; its annexure carries the detail; PDF only** (7 Dec 2026).
  With *Particulars on the invoice* typed, the invoice prints **one line in those words for everybody** (the people
  under Quantity, their days under Duty Performed, the amount), then the management fee: no designations
  (`staffGroups` in `js/print.js`). The particulars start as **Professional Charges** (`Invoice.staffParticulars`:
  as on the last staff invoice once there is one that has them, so Month Run bills the same way) and are changed in
  **Manpower > Generate Invoice** (*Particulars on the invoice*; the dialog shows the invoice as it will print and,
  under it, its annexure by designation) or on the invoice's staff sheet; emptied, the invoice has a line for each
  designation as before. The **annexure** (Workings, or the Wage Sheet PDF of an invoice billed on salary) lists the
  people designation by designation with the total of each, and its value before GST is that of the invoice
  (`printWorkings`). **The wage sheet is no longer given as an Excel file**: *Wage Sheet (Excel)* on the invoice
  and *Download Excel* on the Wage Sheet tab are gone (`wageBook`, `wageFile`, `wageSheet` removed); the tab
  has **Wage Sheet PDF** (`printWageSheet(inv, true)`, a total for each team). What is said above about the Excel
  workbook no longer holds. **Month Run** has the same box, *Particulars on the invoice* (`mrPart`): what every
  invoice made by *3 · Create invoices* says, and what the dialog of a client's own Invoice button starts with.
  Checks: `tools/monthrun.js`, `tools/mpinvoice.js`, `tools/wagesheet.js`, `tools/wagetab.js`,
  `tools/staffing.js`.
- **Marketing Agency and IT Sector: lines of activity of their own** (7 Dec 2026, web portal; the app lists the two
  lines and counts them as Projects businesses from 3.19). `U.MARKETING_ACTIVITY`, `U.IT_ACTIVITY`, with Services
  `U.SERVICE_LINES`: no goods (`NO_GOODS_LINES`), a services invoice, the **Projects** group with engagements
  (`Projects.kindsOn`), and their own quick items (`SAMPLES.marketing`, `SAMPLES.it`: *Quick Marketing Services*,
  *Quick IT Services*). **A new engagement starts from a template** (`TEMPLATES` in `js/projects.js`, *Start
  from*; the company's own first): marketing retainer, campaign, branding or website, media buying (spend as costs,
  billed on with a mark-up); fixed bid, time and material, AMC / support, staff augmentation. A milestone is its
  share of the contract value typed. Benchmarked on Productive, Scoro, Teamwork, Function Point and Workamajig
  (agencies) and ConnectWise PSA, Autotask, HaloPSA, Kantata, Zoho Projects and Harvest (IT). Check:
  `tools/projects.js`.
- **Textile; a General business adds from the other lines** (7 Dec 2026). **Textile** is a line of activity
  (`U.LINE_OF_ACTIVITIES`): a goods business with Inventory and dispatch, *Quick Fabrics & Garments*
  (`SAMPLES.textile`: fabrics, sarees, garments, home textiles, yarn and job work, at 5%). **Add items of another
  line of business** in the Quick dialog of any company (`TRADES`, `tradesOn`, `sampleSet` in `js/invoice.js`)
  adds the starter items of a trade to the company's quick items, kept for the company on the device
  (`blitzbook.trades.<books>`); chosen again, the trade is taken off. **Company Profile**: for *General* the box of
  other lines reads *What your business does: add from the other lines* with a note of what that brings and where
  the single buttons and fields are switched (Features & Buttons); every line says in its tip what it adds
  (`Business.LINE_HINT`). Check: `tools/projects.js`.
- **AI access to every module, and a key for each user** (7 Dec 2026). The MCP server
  (`server/supabase/functions/mcp`, 1.1.0) has 32 tools: besides the books, **payables**, **profit_summary**,
  **stock_in_hand**, the records of every module as the portal keeps them (`list_projects`, `list_manpower`,
  `list_hotel`, `list_rentals`, `list_restaurant_orders`, `list_inventory`, `list_procurement`,
  `list_employees`, `list_attendance`, `list_payroll`, `list_bank`) and three more that save:
  `create_purchase`, `create_expense`, `create_voucher` (a receipt or a payment), written as the portal writes
  them. **AI Access** (`AiAccess` in `js/app.js`): *For user* picks a member of the company that is open; the
  ticks (`AI_TOOLS`, by group: Company, Sales, Parties & items, Purchases & accounts, Stock, Your line of business,
  HR & payroll) are what that user's assistant may see and do; the list has a *User* column and shows the keys of the
  company that is open. A key opens the books of that company (`api_keys.company_id`; a further company only for
  its owner) and carries the user it was made for (`api_keys.member`). In somebody else's company only its owner
  makes keys. Needs `server/supabase/mcp.sql` of 7 Dec 2026 run and the `mcp` function deployed; before that the
  screen works as it did (`noUsers`). Checks: `tools/aiaccess.js` (the ticks are compared with the tools in the
  server's source) and `node server/supabase/mcp-test.js`.
- **AI Access in the top bar; users and roles through an assistant** (7 Dec 2026). **AI Access** is an entry of the
  bar as well as of the gear (`NAV`), for the own books and for a further company of the owner (`ACCOUNT_NAV`).
  The MCP server (1.2.0) has **list_members**, **set_member_role** and **remove_member** (group *Users & roles* of
  `AI_TOOLS`, flag `o`; the server's `optIn`): a key gets them only when they are ticked for it by name, never as
  part of "everything", and *All* in the dialog leaves them out. They run the members' own database functions as the
  owner of the key (`mcp_members` in `server/supabase/mcp.sql`, service role only), so the plan or licences
  members need, the 50 members and the owner being untouchable hold as in the portal. An invitation made this way
  sends no email. Needs `mcp.sql` run again and the function deployed. Checks: `tools/aiaccess.js`,
  `node server/supabase/mcp-test.js`.
- **IT Sector: the members of a project are its SDLC members** (7 Dec 2026). `U.SDLC_ROLES` (project manager,
  product owner, business analyst, solution architect, tech lead, designers, developers, QA, DevOps, DBA, security,
  scrum master, technical writer, support, release manager). **HR > Employees** offers them as designations in a
  company that has IT Sector among its lines. **Projects**: an engagement of such a company has the card *Project
  team: SDLC members* (`p.team`: `{ id, name, code, empId, role, from, alloc, rate }`; `editMember` in
  `js/projects.js`): a member is picked from the employees of HR (the designation comes as the role when one is not
  typed) or typed, with the role on this project, the allocation % and the rate an hour; nobody is on a team twice.
  *+ Time* offers the team and takes the rate of the member chosen; the card adds up the hours each has logged and
  counts the team by role. Check: `tools/projects.js`.
- **No page of a printed invoice is left nearly blank** (8 Dec 2026). An invoice of 35 items over 21 HSN codes in
  the Classic layout printed its second page with five items and nothing else: the totals, the amount in words, the
  tax summary, the bank details and the signature were moved to a third page as one block when they did not fit.
  `PAGINATE` (`js/print.js`) now fills the page that has room: the totals stay together, the closing blocks follow
  one by one, and a table of several rows (the HSN / tax summary) is cut where the page ends and carries on under
  its own heading (`splitTable`); a block that does not fit whole goes to a fresh page. Every fit is tried with
  the "Continued on next page..." line in place; a page without an item row or a total has no item headings. Also
  put right on the way: the note under the frame of the Classic layout ("This is a Computer Generated Invoice") was
  lost when the closing block went to another page, and a page filled to its last line by the items could cut that
  line off. The Standard layout and an invoice that fits one page print as before. Check: `tools/printpages.js`.
- **Save asks what follows; a long thermal receipt is one strip** (8 Dec 2026, later). *Save* on an invoice or a
  challan (`Invoice.saveOnly`, `js/invoice.js`) keeps it, leaves it on screen locked and asks with two ticks:
  *Next invoice* and *Print / PDF* (either, both or neither, then *Continue*; *Stay Here* does neither). The ticks
  are remembered on the device (`blitzbook.aftersave`); they start as Next invoice alone, which is what Save did
  before. The app asks the same after its Save (`afterSaveChoice`, `MainActivity.java`). An invoice was made and
  printed for every line of activity (each type of Services and of Food and Beverages too) and the pages checked:
  the A4 layouts had no break; the thermal receipt of a restaurant bill of 15 dishes was longer than its 297 mm
  page and was cut in two, the thank-you line alone on a second page. The receipt now makes its page as long as
  itself (`ROLL_PAGE`, `js/print.js`). Check: `tools/smoke.js` (the ticks), `tools/printpages.js` (the receipt).
- **No SAC and no GST on the employer PF and ESI of a staff invoice** (8 Dec 2026, later still). The two lines a
  staff sheet adds for the employer's PF and ESI (`staffSync`, `js/invoice.js`) carried the sheet's SAC and GST
  rate, so GST was charged on them. They are billed as they are paid: the lines now have no code and 0% GST, the
  invoice prints them with the SAC and GST rate columns empty (`staffGroups`, `js/print.js`; the app's PDF the
  same), and GST is charged on the wages and the service charge only. The service charge can still be worked on
  wages + PF + ESI. An invoice saved before keeps its figures until it is edited and saved again. The e-invoice
  needs a code on every line, so there the two lines go under the sheet's SAC at 0% (`hsnOf`, `js/edocs.js`).
  Billed on salary, PF and ESI are inside each person's cost to company and are not lines: that is unchanged.
  Check: `tools/staffing.js`.
- **No rule between the items; Classic boxed is the layout a print starts with** (8 Dec 2026, the last of the day).
  The particulars of an invoice had a rule under every item. In both sheet layouts the columns now run down
  unbroken and one rule closes the table, on every page it is cut over (`CSS` in `js/print.js`; the purchase
  record, quotation and purchase order the same; a report's table keeps its rows ruled; the thermal receipt never
  had any). *Only the lines between rows* under Settings > Print Layout still draws them. The app's PDF follows
  (`drawPdfPage`, the Classic page and the challan, `MainActivity.java`). An invoice prints in **Classic boxed**
  until a layout is chosen under Print Settings (`Invoice.layoutOf`; the app: `savedPdfLayout`); a restaurant
  stays on the thermal receipt, and a company with a layout of its own under Print Layout stays on Standard, which
  is what that arranges. Check: `tools/printpages.js`.
- **Vivid is the design a login starts with** (11 Dec 2026): `data-design="vivid"` unless `blitzbook.design` says
  `fresh` or `classic` (`index.html` before the first paint, `Design.ok` / `Design.current` in `js/app.js`). A browser
  in which a design was chosen keeps it; one that never chose (it had Fresh by default) now opens in Vivid.
- **Three designs: Fresh, Classic, Vivid** (7 Dec 2026, later the same day). `Design.LIST` has three and
  **Settings > Design** offers them side by side. **Fresh** is what a login now starts with (`data-design="fresh"`
  unless `blitzbook.design` says `classic` or `vivid`): calm and light, a deep teal bar, one teal for what is
  pressed, soft round corners and shadows, white card headings, no gradients or glow. Its block at the end of
  `css/app.css` is the rules of Classic with its own colours and corners and a few of its own; a rule added for one
  of the two usually wants its twin for the other. Check: `tools/design.js`.
- **The design of the portal: Classic or Vivid** (7 Dec 2026). `Design` in `js/app.js` sets `data-design` on the
  root (`classic` unless `blitzbook.design` in the browser says `vivid`; `index.html` sets it before the first
  paint). **Classic** is what a login now starts with: one flat blue, a slate bar, grey lines, square corners, the
  system's font, no gradients, glow or animated background. It is the block at the end of `css/app.css`
  (`:root[data-design="classic"]`), written mostly through the variables so that the dark mode works under it with
  greys of its own. **Vivid** is the look the portal had. **Settings > Design** (the general tab,
  `Design.pickHtml`) shows both with their colours and switches at once; the choice is kept on the device like the
  dark mode. A new component that paints a gradient or a round shape of its own needs a classic rule beside it.
  Also: in the restaurant Menu a category chosen whose dishes cannot reach the top (the list ends first) stays the
  one marked. Check: `tools/design.js`.
- **Every member is an employee** (other than an investor): whoever is added or invited under Companies > Members
  (Employee is the role offered first; a name can be typed for someone who has no account yet) is put on HR >
  Employees by themselves, found by mobile number or email, with the role of their login (`HR.addMembers`; the pay is
  filled in on the record afterwards). Members added earlier, or in the app, join when the Members dialog, the
  Employees screen or the Leave screen is next opened by someone who may change employees (`HR.syncMembers`). The
  role **Investor (Viewer)** in the Members dialog makes a custom role called Investor that works like Viewer: its
  members are not employees.
- **Read only or Read / Write**: beside each tick of *What this role can access* is a choice, *Read / Write* (the
  screen opens and saves) or *Read only* (it opens, nothing in it is saved); a report has none, and a Viewer only
  reads anyway. Kept as `ro: [rights]` on the role (custom or built-in); `Companies.mayWrite` refuses the save with
  the usual note, in the portal and the app (`allowsWrite`). Apps before 2.4 treat every ticked item as read / write. The server holds a member to
  the base role, so a custom role can only narrow what its base may do; the modules trim the menu, the tiles and
  the saves in the portal and the app.
- Each company has its own storage namespace in the browser and its own sync; the account's own first company
  is the one it always had. Making companies, grouping them and adding members come with the yearly plan and
  longer, and with the 30-day trial (the subscription of the company that is open; an invoice pack has none of
  it); the group statements need the paid yearly plan, the one thing the trial does not have; a company one was
  given a role in can always be opened. Everyone working in a company runs on its owner's subscription (shown under
  Subscription); AI Access belongs to the account and is offered in its own company only.
- **Group Statements** (top bar, Reports): choose a group or all companies, Profit & Loss for a period or
  Balance Sheet as at a date. The latest books of every company are fetched first; the table has a column per
  company, an Eliminations column when the companies dealt with each other (sales, purchases, credit / debit
  notes and balances between them, parties matched to companies by name) and the group total, with group
  ratios, Excel and PDF. Each company's GST stays its own.

## Licences (a seat per user)

Members used to hang on the plan of the company's owner: when the owner's 30-day trial or plan ended, every invited
login was locked. A **licence** is a seat of the member's own (`js/licences.js`, **Company > Licences**; in the app,
**Licences** in the side menu opens the same screen). The owner buys seats of a kind for a month or a year and the
owner or an admin assigns them, on the Licences screen, in the Members dialog (a Licence column, and a licence picked
with the invitation), or by **Give login** on the employee list, which takes a Self Service seat when one is free.
Someone invited takes the seat along on registering.

| Licence | For | Opens | Per user / month | Per user / year |
|---|---|---|---|---|
| **Self Service** | every employee | Web Clock in and out, own timesheet and claims, own payslips | Rs 49 | Rs 499 |
| **HR** | HR and payroll staff, managers | employees, attendance, timesheets, reimbursements, payroll, HR settings | Rs 999 | Rs 9,999 |
| **Accounts** | accountants, billing and sales staff | invoices, purchases, inventory, receipts and payments, journal, reports, GST | Rs 1,099 | Rs 10,999 |
| **Accounts + HR** | admins, people who do both | everything | Rs 1,999 | Rs 19,999 |
| **Professional** | accountants and tax professionals | everything, and the Professionals tab printed and exported | Rs 2,599 | Rs 24,999 |
| **Additional company** | one for each company after the first | the books of one more company under the same login | Rs 1,999 | Rs 19,999 |
| **Additional line of activity** | one for each line of activity of a company after its first two | one more business in the same company (Settings > Businesses & Tabs) | Rs 499 | Rs 4,999 |

**Lines of activity.** A company has two with it: the main one (Company Profile) and one more ticked under
Businesses & Tabs. Each further one needs an Additional line of activity licence (`line`), which like Additional
company is not assigned to anybody: the server counts the lines after the first two in all the owner's companies
(`lines_used` in `companies.sql`, from the `biz` record of each company's books) against the licences running.
Saving Businesses & Tabs with a line more than before asks `licence_summary` and refuses while no licence is free,
saying how many to buy (`Lic.lineSeats`, `business.js`); taking a line off asks nothing. Lines ticked before the
licence existed stay as they are and show as in use on the Licences screen. A server that does not know the kind
yet (companies.sql not run again) asks for nothing. The check is the portal's: the server counts and reports, it
does not refuse the write of the `biz` record.

The pricing follows the per-user editions of Salesforce (a price per user per month, lower when the year is paid at
once, a nominal seat for people who only use self-service), scaled to BlitzBook's own plans: an Accounts seat costs
what the monthly / yearly plan does. The prices are at the top of `js/licences.js` and in `LICENCES` of the cashfree
function (what is charged); change both together.

- A member with a licence that is running works in the company whatever the owner's plan or trial does (`Sub.lic`:
  `Sub.isActive`, `isFull`, `isYearlyPaid` and `statusText` answer from the licence). What opens is the role *and* the
  licence: a Self Service seat gives the employee's own screens whatever the role, an HR seat the HR screens, an
  Accounts seat everything but the HR screens; the Web Clock and My Payslips come with every kind
  (`Companies.licensed`).
- **Every member needs a licence.** A member without one that is running is locked out of the company (the dialog
  says to ask the owner or an admin for one), whatever plan or trial the owner is on (`Lic.missing`, `Sub.noLic`).
  The owner works on their own plan (Subscription); an owner with seats running can add members even without the
  yearly plan. The rule starts once the server knows licences (the company list carries `lic`): before
  `companies.sql` has been run again, members keep working on the owner's plan as they did.
- **Many users, several kinds at once.** On the Licences screen the owner types the seats to buy beside each kind
  (12 Self Service, 2 HR, 3 Accounts ...) and pays for all of them in one order (`{ plan: 'lic', items: [{ kind,
  seats }], period }`; the function writes one `licences` row a kind). **Assign by role** then gives every member and
  invitation without a licence the kind their role works with (employee: Self Service; HR, manager: HR; accountant,
  sales, viewer: Accounts; admin: Accounts + HR) while seats are free, and says which seats are still missing. Any
  single licence can still be changed from the list.
- Seats are counted over all the companies of the owner. When seats lapse, the seats assigned first stay covered.
- The kind and its date come with the company list (`my_companies`: `lic`, `lic_until`, `lic_seats`), so they are
  known offline. Server: `licences`, `licence_seats`, `licence_summary`, `assign_licence` in
  `server/supabase/companies.sql`; a paid order writes the `licences` row (`functions/cashfree`). To give seats away,
  insert a row into `public.licences` (owner_id, kind, seats, valid_until) in the SQL Editor.
- **My Payslips** (HR menu, the employee dashboard, an HR tile in the app): the login's own payslips of the
  finalised months, for the employee record that carries its mobile number or email. A member cannot read the payroll
  records (they hold everybody's pay), so the rows come from `my_payslips(cid)`.
- Test: `PLAYWRIGHT_CORE=... node tools/licences.js`.

## More companies under one login (accountants and tax professionals)

An accountant or a tax professional keeps the books of several clients under one login: **Companies > New company**.
Every company after the account's first needs an **Additional company** licence (bought on the Licences screen like
the seats, any number at once; not assigned to anybody, the server counts the companies against the seats).
`create_company` refuses a new company while no such licence is free and the portal then opens Licences. Companies
made before the charge began (`company_charge_from` in `companies.sql`) stay free. When the licences lapse the oldest
companies stay covered; a company that is not is locked for its owner with a note to buy one (`co_ok` false in
`my_companies`, `Lic.companyUnpaid`), and opens again the moment it is paid for.

## Professionals (project report for a bank loan)

The **Professionals** group of the top bar (`js/professional.js`; **Professionals** in the app's menu opens the same
screen) makes the project report an accountant or a tax professional prepares for a bank loan, in the layout banks
are used to. The report of a small manufacturing unit served as the model, and `tools/professional.js` reproduces its
figures (cost of project 34.43 lacs, depreciation 0.65 / 0.56 / 0.49, turnover 84 / 96 / 102 lacs ...).

- **Project details** is the one page of inputs: the *Introduction* (name of the unit, constitution, address,
  correspondence address, proprietor / partners / directors, type of industry, classification, category, whether the
  item is reserved for SSI); the narrative (*brief history and promoters' background, land, investments, viability*,
  and the *manufacturing process* a step a line); the *cost of the project* asset by asset with what is existing
  (already owned) and what is proposed, the depreciation rate of each, other costs and the working capital
  requirement; the *means of financing* (capital existing and to be brought in, subsidy, unsecured loans, the term
  loan with its interest, period and moratorium, the cash credit limit); and the assumptions (Ist-year sales, the
  capacity utilization year by year or a growth rate, raw material, electricity, wages, selling and administration,
  repairs, other charges, the days of stock, debtors and creditors, income tax, drawings). Amounts are typed in
  rupees; the report prints them **in lacs** to two places (or in rupees). *Fill from the books* takes this
  financial year's sales and expenses from the books of the company.
- The annexures, each a tab and each headed with the unit and its address, the years as **Ist, IInd, IIIrd ...** (3 to
  10 of them): **Cost of project** and **Means of finance** (existing, proposed, total); **Calculation of interest
  and repayment schedule**, twice: the *summary, year-wise* (the year with its financial year, number of
  instalments, opening balance, repayment, interest, total outgo, closing balance, and a total) and the *schedule in
  detail*, month by month in rupees (the month, the instalment number or "Moratorium", opening balance, principal,
  interest, total payment, closing balance, a total for every year and for the loan). The interest of a month is on
  its opening balance, the moratorium pays interest only, and the summary and every statement take the totals of the
  months, so the two always agree; **Calculation of depreciation** (the years down the page, an asset a column: cost, depreciation,
  WDV); **Projected profitability statement** (capacity utilization, A. Income, B. Expenditure, C. Net profit before
  tax, D. Income tax, E. Profit after tax); **Calculation of working capital requirement**; **Balance sheet at the
  end of the year** (capital fund with opening balance, net profit and drawings; secured loans from bank; unsecured
  loans; current liabilities; fixed and current assets); **Funds flow statement** (ending on the increase in cash and
  bank balances); **Calculation of debt service coverage ratio** with the **average DSCR**; **Calculation of break
  even point** in the 3rd year of operation (variable and fixed parts, contribution); and **Ratios** (current ratio,
  net working capital, debt-equity, TOL / TNW, margins, interest cover). The balance sheet balances by the funds
  flow; a shortfall of cash or a gap between cost and means is flagged.
- **Worked as the model works it.** The *term loan* is repaid in equal amounts a year over its period (2 lacs over 5
  years: 0.40 a year), the Ist year in the instalments left after the moratorium (6 with 6 months of it) and 12 a year
  after, the interest of a year on the average of its opening and closing balance (0.23, 0.18, 0.13, 0.08, 0.03).
  *Stock*: raw material on the days of its consumption; **stock in process**, **finished stock**, **sundry debtors**,
  **sundry creditors**, **advances & securities** and **drawings** can be typed as amounts year by year (rupees,
  commas between, the last holds), as the model gives them; without them they are worked out from the days and the
  growth. With the model's inputs the report gives its figures: working capital requirement 10.37 / 11.42 / 11.69,
  profit before tax 4.22, tax 1.30, profit after tax 2.92, cash 0.75, DSCR 2.50 in the Ist year (the model has 4.24
  and 2.51: it charges the six months of moratorium half a year of interest less than the monthly schedule does).
- **The layout is chosen on Project details** (*The project report prints in*: Annexures, or Bank loan format;
  `layout` on the record) and **Project report PDF** follows the choice. The choice is kept the moment it is made (it
  used to wait for *Save and work out*, so the other layout never printed), and every statement has a *switch to ...*
  link beside the layout's name. The texts and lists of the bank loan format show on Project details when it is chosen.
- **Set in Calibri**, on the screen and in print: the statements as ruled tables under a dark heading row with the
  financial year under every year, heading rows tinted, totals bold; the cover in a double frame; every annexure
  numbered (Annexure - I ...) under the name and address of the unit; the unit and *Page x of y* at the foot.
- **The PDF can be printed, not copied.** *PDF* of a statement and *Project report PDF* lay the report out in A4 pages
  here (long tables carried over with their heading row), draw every page as a picture and hand the pictures to the
  print dialog: a PDF saved from it has no text to select or copy. A browser that will not give the picture back
  (Safari) prints the report as text, with a note. Excel export is unchanged. Calibri is taken from the device: where
  it is not installed (most phones) Carlito, Segoe UI or Arial take its place.
- **The second layout, the bank loan format**, after the usual outline of a project report for a bank loan: 1.
  Executive summary with *Project cost & source of finance* ((A) capital investment, (B) working capital, total,
  equity, bank loan); 2. Project description with *Product basic details* (raw material, market rate, finished goods,
  percentage, market rate); 3. Project plan with the **Cash flow statement** (a column for the construction period,
  then the years: source funds, disposition of funds, net surplus, closing balance; also a tab); 4. Market analysis; 5.
  Management team with the *Man power requirements* (designation, number, rate, salary, total a month and a year);
  6. Technical feasibility with *Plant & machinery*; 7. Financial projections: the profitability statement, the
  **projected balance sheet** in the order of the Schedule (equity and liabilities; non-current assets with gross
  block, depreciation and net block; current assets) and the DSCR; 8. Collateral & security; 9. Conclusion. Its texts
  and lists are typed under *For the bank loan format* on Project details; what is left blank is taken from the texts
  of the first layout.
- **Project report PDF** prints the whole document in that order: the cover (*PROJECT REPORT OF M/S ...*), 1.
  Introduction (A to I), the numbered narrative sections, the manufacturing process as a flow chart, the cost of the
  project and means of financing, turnover and purchase cost of goods sold year by year, then every annexure on a
  page of its own. Each tab also has Excel and PDF of its own. The report is one record of the books (`pro`), synced
  like the HR settings.
- **Licence**: printing, exporting and copying need the **Professional** licence: the owner with a Professional seat
  running (`lic_pro` in `my_companies`), a member assigned one. Without it (the trial included) the owner gets a
  **preview**: everything is worked out and shown, but the buttons are closed, nothing can be selected or copied, the
  right-click menu is off and the browser's own print leaves the report out. A member on another licence does not get
  the tab.
- Test: `PLAYWRIGHT_CORE=... node tools/professional.js`.

### GSTR-9 and GSTR-9C (annual return and reconciliation statement)

Two more entries of the **Professionals** group, **GSTR-9 Annual Return** and **GSTR-9C Reconciliation**
(`js/annual.js`; route `pro`, tabs `gstr9` and `gstr9c`, so they follow the roles, the Tab Access and the Professional
licence of the project report). A regular GST registration in India is needed.

- **The year**: April to March, whatever month the company's own books start in. The screen opens on the year gone by
  (its return is due by 31 December) and offers the last seven.
- **From the books** (`Annual.books(y)`: `GST.collect` over the year, and the turnover of Profit & Loss). The
  documents become lines (`storeLines`: an invoice rate by rate, a note, a purchase, an expense) and `fromLines` lays
  them on the rows of the forms, keeping for every row the lines behind it (`B.work`, `B.sums`):
  - 4A B2C supplies net of their credit notes, 4B B2B, 4G inward supplies under reverse charge, 4I credit notes to
    registered buyers; 5C outward supplies under reverse charge, 5E nil rated; the totals 4H, 4N, 5N.
  - 6A the credit as GSTR-3B has it, 6B inputs (purchases less debit notes) and input services (expenses), 6C / 6D
    reverse charge by whether the supplier has a GSTIN; 7J, 8B, 8D follow.
  - 9 the tax payable (that of 4N); 17 and 18 the HSN summaries of the invoices and of the purchase lines.
  - 9C: 5A turnover of the books (sales less sales returns) against 5N + 10 - 11 of the return; 7 taxable turnover; 9 the
    liability rate by rate (outward net of credit notes, `byRate` of `GST.collect`, and inward reverse charge) against
    the tax of tables 9 and 14; 12 and 14 the credit of the books, head of expense by head, against 7J.
- **Typed**: what only the GST portal knows (8A the credit of GSTR-2B, the tax paid in cash and through credit, the
  amendments of the next year, demands, refunds, late fee), the adjustments of 9C and the reasons for a difference.
  Any figure of the books can be typed over: the box is marked and kept at once (`gst9[year]` of the `pro` record:
  `{ o: { '6A.camt': 4000 }, r: { '6': 'reason' }, audit }`), every total and both reconciliations follow, and a box
  emptied goes back to the books. **Back to the books** drops what was typed for the year.
- **Books kept elsewhere: Upload books** (11 Dec 2026). A year can be worked out from a sheet (.xlsx or .csv)
  instead of the books of BlitzBook: one line for every GST rate of every document, with the columns of the template
  the dialog hands out (Type, Document no, Date, Party, GSTIN, Place of supply, Supply type, HSN / SAC, Description,
  UQC, Quantity, GST rate %, Taxable value, the four taxes, Reverse charge, Expense head; only Type, Date and Taxable
  value are needed, the headings are matched by their words). `Annual.readSheet` makes the same lines of it, so the
  same `fromLines` fills both forms; it also knows what BlitzBook's own books do not hold: exports and SEZ with and
  without tax (4C, 4D, 5A, 5B), deemed exports, exempt and non-GST supplies, debit notes issued (4J), capital goods
  (6B2, 14O of 9C), imports (6E, 6F), cess. Tax columns left empty are worked out from the rate. What was read is
  shown register by register before it is used; rows of another year and rows not understood are left out and
  listed. The lines are kept in this browser only (`gst9books`, by year, not synced: they can be thousands), are
  never added to the books, and are used by both forms until **Go back to the books of BlitzBook** removes them.
  Figures typed over them are kept as before.
- **Clients: fresh books** (11 Dec 2026). A practice prepares the returns of others, whose books are not those of
  the company that is open. The first box of the screen says whose return it is: this company, a client, or
  **+ New client** (legal name, GSTIN, trade name). A client
  starts with nothing: every box is empty until its books of the year are uploaded (the same sheet as above), and
  nothing of the open company is read for it; the tax left to the rate goes by the state of the client's GSTIN.
  **Nothing of a client is synced**: the list of clients and the figures typed for them are kept in this browser
  (`gst9local`: `{ gst9clients, gst9 }`), as their uploaded lines are (`gst9books`); on another device a client is
  added and its books uploaded again. (For a few hours they were in the `pro` record: `Annual.local` moves what
  it finds there.) Figures typed and lines uploaded are kept under `<client id>:<year>` (`Annual.key`), the exports carry the
  client's GSTIN and name, **Edit client** renames or deletes it (with all that was kept for it). A company that
  is not itself a regular GST dealer can still prepare the returns of its clients. Route: `pro`, `cl=<client id>`.
- **Training follows the rules of 2025-26** (14 Dec 2026, `js/training.js`). *Registration*: Business Details has the
  option for **rule 14A** (output tax on supplies to registered persons within Rs 2,50,000 a month, `R14_LIMIT`; needs
  Aadhaar authentication; one for a PAN in a State; `Reg.withdraw14` is Form GST REG-32) and **rule 14B** (from 1 Nov
  2026: a seller through an e-commerce operator from its warehouse in another State; the home State GSTIN on the same
  PAN and the operator's GSTIN); composition is for all the registrations of a PAN or for none; the proof of the
  premises goes with the nature of possession (`PROOF_FOR`) and six States ask for the electricity consumer number
  (`EB_STATES`); the time an application takes is told by the way it was made (`grantText`: rules 9, 9A, 14A, 14B,
  deemed approval); the **bank account** comes after the grant (rule 10A, `Reg.bank`, kept as `reg.bank`) and GSTR-1
  is not filed without it (`orderError`); *HSNS Cess registration* is explained (`HSNS_INFO`), not practised.
  *GSTR-1*: `g1Check` stops the filing when table 13 is empty and there are supplies, and above the limit of rule 14A,
  and warns when table 12 (B2B / B2C) differs from the tables of supplies. *Both returns*: no filing after three years
  from the due date (`barred`); a barred month does not hold up the later ones. *GSTR-3B*: table 3.2 is drawn from
  GSTR-1 and cannot be edited from the November 2025 period (`lock32`, `sys3`, read in `ret3`); interest from the
  January 2026 period leaves out the cash held in the cash ledger since the due date (`payment`: `held`; proviso to
  rule 88B(1)); table 6.1 shows the *Tax Liability Breakup* of documents dated in earlier periods (shown, its interest
  not added). The filing guide of `js/gst.js` says the same of the real portal. The sources are GSTN advisories and
  the registration guidelines of October 2026 (notification 05/2026-Central Tax, circular 257/03/2026-GST) as
  reported by tax sites: check a rule against the notification before teaching it as law.
- **The bell tells of students' applications and of tickets** (15 Dec 2026, `js/bell.js`, with `HR.notices` /
  `HR.bell` of `js/hr.js`). The bell knew only of leave and claims, stock below nil and the leave policy; a teacher was
  not told of an application a student submitted, nor anybody of a ticket. `Bell` adds: for a member the students'
  applications that wait (`training_apps`, status submitted); for a student the application approved (with the GSTIN)
  or rejected (with the reason); the answer to one's own Help & Support ticket, a student's ticket that waits for the
  teacher, the tickets that wait at the Support Desk for an agent (`support_tickets`, read under the server's own
  rules); and from the books the company's helpdesk tickets assigned to this login and the count of the overdue ones
  (`Bell.desk`). The server is asked after the login, every 2 minutes while the page is looked at, when it is looked at
  again, and at once after an approval or a reply (`Bell.pull`); two small reads, no change on the server. A notice of
  something decided or answered (`once`) leaves the bell when the bell is opened (`notice_seen`); what waits stays
  until it is dealt with. Inside the Android app `App.refreshBar` hands the notices to the app (`Native.notices`,
  `BlitzNative.notices`): the app's own bell and the phone's notifications (3.37). Check: `node tools/bell.js`.
- **Training: the annual return, GSTR-9 and GSTR-9C** (15 Dec 2026, `js/training.js`, `Ann`; route `training`,
  `tab=gstann`, `g`, `fy`, `form=9|9C`, `t=<table>`). *GST Returns > Annual Return (GSTR-9, GSTR-9C)* (and a line of
  the Training menu) asks for the GSTIN and the financial year, as Services > Returns > Annual Return does, and shows
  a tile for each form with its due date (31 December after the year). **GSTR-9**: the question *Do you want to file
  Nil return?* (refused when returns are filed for the year), then a tile for each table of the form
  (`Annual.FORMS`, the tables of `js/annual.js`, exposed for this) with 17 (HSN) and 19 (late fee). The tables are
  filled from the GSTR-1 and GSTR-3B **filed** for the months of the year (`annBase`: 4A to 4J and 5A to 5F from the
  tables of GSTR-1, 4G and 6A to 6G and 7H from GSTR-3B, table 9 from what each GSTR-3B paid in cash and through the
  credit of each head, the rate-wise rows of 9C, the HSN lines); a figure is typed over table by table (`ovr`, marked;
  emptied it goes back). **Compute Liabilities** works out the late fee (`annFee`: Rs 25 + 25 a day up to Rs 5 crore
  of turnover, 50 + 50 up to Rs 20 crore, at most 0.02% of the turnover each; 100 + 100 above, at most 0.25%) into
  table 19; **Proceed to File** wants every GSTR-1 and GSTR-3B of the months that are over filed (`annMissing`), then
  the declaration, the OTP and the ARN. A year that has not ended can be practised, with a notice that the real portal
  opens it after 31 March. **GSTR-9C** opens once GSTR-9 of the year is filed: its tables (5, 7, 9, 11, 12, 14, 16,
  Part V) take the figures of GSTR-9, the turnover and the credit of the financial statements are typed, each
  un-reconciled difference wants its reason (tables 6, 8, 10, 13), the Balance Sheet and the Profit and Loss Account
  are named, and it is filed as a self-certified statement. Both print as a training copy (`Ann.preview`). Kept with
  the returns as `<GSTIN>.A<year>.9` and `.9C`, so they sync (`trn:ret:`). Not practised: table 18, the offline tool's
  JSON of GSTR-9C, payment through DRC-03.
- **The Training practice is synced** (14 Dec 2026). It was kept in the browser only (`Store` key `training`), so a
  registration practised in one browser was not there in another, nor after the browser's data was cleared. It now
  travels with the books, record by record (`AppFormat.trainingRows` / `trainingApply` in `js/appformat.js`):
  `trn:reg:<id>` an application (with its GSTIN and bank account), `trn:msr:<id>` a Multistate Registration,
  `trn:ret:<GSTIN.period.form>` a return, `trn:itu:<id>` / `trn:itr:<id>` income tax users and returns, `trn:pan` the
  counters of the dummy PANs (merged upwards). `Training.save` tells the sync (`Store.onChange`). No change on the
  server: the records are ordinary rows of `books`, which an account's own books always take; in another company's
  books they go for the roles that write its accounts (owner, admin, accountant: `trainingMay`, as
  `books_may_write` has it) and stay in the browser for the others. The app ignores the prefix. Check:
  `node tools/synctraining.js` (two browsers on the local sync server).
- **Training: Multistate Registration** (14 Dec 2026, `js/training.js`, `Msr`). The GST portal's facility of 1 October
  2026 for registrations in several States / UTs on one PAN: *GST Registration > Multistate Registration*
  (`step=msr`, `Msr.start`) takes the legal name, PAN, email and mobile and the States / UTs ticked in a multi-select
  list of checkboxes (with Select All and Done), each with its district; the OTP gives a **Master TRN** (`newMtrn`,
  kept under `gst.msr`). The **Common Registration Information** (`CRI`: Business Details, Promoter / Partners,
  Authorized Signatory, Authorized Representative, Goods and Services; `Msr.cri`, route `m=<id>`) is furnished once,
  within 15 days; its **Submit** generates a TRN for each State (`copyCommon` fills the common tabs, which stay
  editable; the application carries `mtrn`). Each State's application is then finished and submitted by itself in
  Part B (places of business, State specific information, Aadhaar authentication, Verification) for its own ARN.
  Part B of an ordinary application on the PAN of an approved GSTIN offers **Yes - Auto-Populate Details** (once,
  before any tab is saved; an OTP for the consent of that GSTIN's signatory). The official advisory and the portal
  itself could not be read (bot check): the flow follows the advisory as tax sites report it, and the labels of the
  screens are ours where they do not give them.
- **GSTR-1 and GSTR-3B from uploaded books** (11 Dec 2026). The GST Returns screen (`js/gst.js`) has the same
  **Upload books**, for a return period (month or quarter): the same sheet and reader (`Annual.upload`,
  `Annual.readLines`, the template dated in the period), kept in this browser by period (`gstbooks`, key
  `M112026` / `Q...`, `<client id>:` before it for a client). `collectLines` makes of the lines what `collect`
  makes of the books, so the two JSON files, the summary and the filing guide work as they are; the lines of one
  document number go together, a place of supply is the state named, else that of the GSTIN, else our own. It also
  writes what BlitzBook's own books do not hold: exports (`exp`, WPAY / WOPAY, without shipping bills: the screen
  says to add them in the offline tool), SEZ and deemed exports in B2B (`inv_typ` SEWP / SEWOP / DE), exempt and
  non-GST supplies in table 8, debit notes issued (9B, `ntty` D), and in 3B the zero-rated and non-GST supplies and
  the credit on imports. A note to an unregistered buyer of another state is netted into B2CS and the screen says
  that one against a B2CL invoice belongs under CDNUR. The first box says whose return it is, as in GSTR-9: a
  client files from uploaded books alone, under its own GSTIN. Check: `tools/gstupload.js`.
- **Workings**: a sheet of their own in the Excel file. Under every row the books fill, the documents that make it up (no.,
  date, party, GSTIN, rate, value and taxes; a line that comes off carries a minus) and their total, which is the
  figure of the books; a figure typed over it follows as "In the form". 6A and 12A of 9C are made up row by row of
  table 6, 5A of 9C from Profit & Loss (or the sale lines of an upload). `Annual.workings`.
- **The Excel file** is a real .xlsx of two sheets, the form and **Workings**, written without a library
  (`Annual.xlsxFile`: the parts of the workbook stored in a zip; `Annual.exportXls`). Amounts are numbers in it, so
  the sheets can be added up; titles, headings and totals are bold. Inside the iPhone app, which takes text only,
  it is the one-sheet .xls as before with the workings under the form.
- **Out**: Export Excel (the form, and the Workings sheet) and JSON (`Annual.json`: the taxpayer, then `tables` by
  number, a row by its letter, the amounts as `txval`, `camt`, `samt`, `iamt`, `csamt`; `typed: true` on a row typed
  over the books), with a Professional licence; a preview without one. There is no PDF. The JSON is BlitzBook's own
  layout, not the file of the GST portal's offline tool (which starts from a file the portal hands out), and nothing
  is filed: the figures are entered on the GST portal or in its offline tool by the taxpayer.
- The rows are those of the forms as revised for 2024-25 (6A1, 6A2, 7A1, 7A2, 8H1, 8B from 6B alone). A rate the
  form of 9C does not name (40%, say) is under "Other rates", and the screen says so.
- Test: `PLAYWRIGHT_CORE=... node tools/annual.js`.

## Receipts knocked off against invoices

A receipt names the invoices it settles. The receipt form lists the customer's open credit invoices oldest
first with what is due on each; *Auto: oldest first* spreads the amount received over them in that order
(8,000 against 2,999 + 3,999 + 2,599 clears the first two and puts 1,002 on the third), and any line can be
typed by hand. What is not knocked off stays on account of the customer and shows under Outstanding & Ageing.
The receipt voucher lists the invoices with the amounts set against them and the balance still due. Credit
notes adjusted on account reduce the invoice they are against, so Outstanding, the dashboard and the party
ledger all show what is really due.

## HR & payroll

The HR screens come with the Full access plans (and the trial): on any other plan they show a *Full access
subscription required* lock with the plans. Members of a company run on the owner's plan.

- **Offer letter points**: HR Settings holds the points printed under *Terms of employment* on every offer letter, one
  a line, to change, add to or remove (`offerPoints`; *Put the standard points back* restores the five standard ones).
  Words in braces are filled in for the employee: `{name}` `{first_name}` `{designation}` `{department}` `{joining}`
  `{manager}` `{probation}` `{probation_notice}` `{notice}` `{hours}` `{leave}` `{gross}` `{ctc}` `{pay_basis}`
  `{company}`. The Offer letter dialog of an employee starts from those points and lets them be changed for that
  employee alone; the changed points and what was typed for the letter (probation, notice, hours, reporting to, other
  terms) are kept on the employee record (`offerPoints`, `offer`), so the letter prints the same the next time.
- **Role on the employee** (HR > Employees, on creating and on editing): *Role (what their login may do)*, Employee
  unless chosen, any built-in role or a custom role of the company (`role` on the employee record: `sales`, `hr`,
  `c:<custom role id>` ...), shown as a column of the list. **Give login** adds the employee to the company with that
  role (and its custom role), with the licence the role works with when a seat is free; changing the role of an
  employee whose mobile number or email already has a login changes the role of that login (`HR.applyRole`:
  `set_member`). The owner and admins choose it; everyone else sees it.
- **Employees**: code, designation, department, dates, reporting manager, PAN / Aadhaar / UAN / ESI number, bank
  account, the pay type (a monthly salary from the attendance, or a rate per hour from the weekly timesheets), the
  salary structure (basic, DA, HRA, conveyance, special), whether PF, ESI and PT apply, the monthly TDS and the
  paid leave a year. HRA is filled from basic (40% of basic, 50% with the metro tick, or the % in HR Settings)
  until typed. Under the Code on Wages basic + DA must be at least 50% of the pay: a structure below that gets a
  note, and payroll counts the shortfall as wages for PF. *Offer letter* prints a letter per employee (date,
  place, probation, notice period, working hours, reporting manager, extra terms) with the pay and CTC breakup.
- **Who approves**: a timesheet or a claim is approved by the employee's reporting manager (the employee record
  names one; the managers above in that line count too), by an admin, a manager or the owner; never by the
  employee themselves (the login whose mobile or email is on the employee record), the owner excepted. The server
  applies the same rule (`hr_relation` in companies.sql), so an HR login that is somebody's reporting manager can
  approve for their reports and nobody can approve their own.
- **Timesheets**: a week per screen (Monday to Sunday), hours worked a day per employee, total and overtime; the
  approver ticks *Approved*, which locks the hours (HR enters, the reporting manager approves). An
  hourly employee is paid from the timesheets: hours above the weekly limit (40) at 1.5x, holidays of the list on
  working days paid at the hours of a day; payroll flags the weeks of the month still to be approved. *Copy last
  week* fills the sheet from the previous week.
- **Reimbursements**: claims per employee (date, category, amount, description, bill number) as pending /
  approved / rejected / paid; the approver (above) approves or rejects, and the server holds everyone else to
  entering and editing pending claims. Approved claims are paid with the next payroll (on the payslip under
  Reimbursements, in the books as Staff Reimbursements); each payroll row lists the claims it pays, so a claim
  shows as paid once that month is finalised and is free again if the month is reopened.
- **Currencies and exchange rates** (`js/currency.js`; Company > Currencies & Rates, and the currency button at the top
  right). The books stay in rupees. The company keeps a table of the currencies it deals in, each with the rupees one
  unit is worth (typed, or *Get today's rates* from open.er-api.com; the `fx` record of the books, synced), and a
  converter. **Show amounts in**: a login picks a currency and every amount of the portal's screens carries its value
  in it beside the rupees, or instead of them (`U.money` reads `U.fx`; `U.inr` is rupees always: prints, the GST
  returns and emails use it). **An invoice in a currency**: *Invoice currency* and *Exchange rate* on the invoice
  (`inv.fx = { code, rate }`, the `fx` column of the synced row); it is entered and booked in rupees, shows its total
  in the currency and prints it with the rate under the amount in words. Test: `node tools/currency.js`.
- **HR Policy** (HR > HR Policy; *Leave Policy* under Manpower for a staffing agency; everyone reads it): the leave
  policy of the company in two groups, **Employees** and **Manpower (staff deployed at client sites)**, each with its
  kinds of leave (casual, sick, earned, and any other the company adds), the days of a year, the rule in words and the
  general rules (`LEAVE_POLICY` in hr.js is the standard; what the company changes is `leavePolicy` on the HR
  settings). The owner, an admin, a manager or HR change it, print it and *Send to the staff* (copy, WhatsApp or
  email to an employee). An employee is in the Manpower group when their record says so or they are on the Manpower
  roster (`HR.policyGroup`); a new employee gets the policy from the day they are added.
- **Leave is earned month by month** (`HR.leaveBalance`, `leaveMonths`): a twelfth of the year's days of each kind a
  month from April, never beyond the month that is running; someone who joins in the year earns from the date of
  joining, the month of joining in proportion to its days. The balance is by kind of leave (`types`: quota, accrued,
  used, left) and in total; a leave beyond the balance is flagged on the request. The employee record's *Leave policy*
  box replaces *Paid leave per year*; the settlement on leaving encashes what was earned and not taken.
- **The bell** (top right; `HR.notices`, `HR.bell`): the leave requests and reimbursement claims waiting for this
  login's approval; one's own request once it was approved or rejected (until the bell is opened); and, for an
  employee login, the leave policy until *I have read the leave policy* is pressed. A toast tells of a new one while
  the portal is open. The Android and iOS downloads beside it are icons only.
- **No leave below nothing** (`HR.leaveRoom`, `HR.fitLeave`): a request of paid leave may take what is left of its
  kind (earned so far, less taken or approved, less the other requests of that kind still waiting). A request for
  more is cut when it is saved: the working days the balance covers stay as asked and the days after them go in as a
  loss-of-pay request of their own (`lopFor` names the kind that was asked); with nothing left, or for a half day,
  the whole request is loss of pay. The balance is looked at again at the approval. A balance (`left`) is never
  below zero; what was marked L by hand beyond what was earned shows as `over`.
- **Super Admin** (`Companies.isSuper`, `adminRole`): a role every company has between the owner and the admins: the
  custom role with the fixed id `superadmin` on the admin base (so the server treats it as an admin), reporting to the
  owner, with Admin reporting to it. Only the owner or a Super Admin makes someone an Admin or a Super Admin, changes
  or removes one, and changes what those two roles see (Roles & hierarchy, the Admin and Super Admin columns of Tab
  Access). A plain admin keeps everything else. The app's Members dialog follows the same rule.
- **Businesses & Tabs** (`js/business.js`, Company > Businesses & Tabs, record `biz`): a company ticks every business it
  runs besides its main line of activity (a hotel with a restaurant, a shop that also repairs ...) and which menu
  groups it is shown. Each group has a suggestion from the businesses (Hotel for accommodation, Manpower for a staffing
  agency, the rest always); only a choice against it is kept, so *Use
  suggested* puts a group back on the businesses. A group that is off leaves the menu, the dashboard tiles and the
  screens of everybody in the company, the owner included; Tab Access then narrows by role among the groups that are
  on. `hideTabs` (the menu entries of those groups) is written for the app, which hides the same tiles.
  **From 3.15 the tabs are those of the company's businesses and no others.** Hotel, Rental, Restaurant, Projects,
  Manpower and Professionals show only when that business is the main line of activity or ticked as a further one
  (`Business.STRICT`): they can be turned off, never on by hand, and such a choice made earlier is ignored and dropped
  at the next save (it was what showed a General company every tab). *Manpower* is Services > Manpower and Staffing
  Services; *Professionals* is Services > Professional and Consulting Services (`U.PROFESSIONAL_SERVICE`, also a
  further business), and a login with the Professional licence keeps it in whichever company it works in. *Inventory*
  is for a business that keeps goods: Services, staffing, a professional practice, Transporter, Hotel, Rental and Real
  Estate (`U.NO_GOODS_LINES`) are asked in the Company Profile, *This business also keeps a stock of goods*, and the
  answer is the choice `tabs.Inventory = true`. Sales, Purchases, Records and HR are everybody's. The app has the same
  rules (`MainActivity.groupOn`, `inventoryOn`, `myHiddenTabs` works the business tabs out itself), the type of a
  Services business in its Company Profile (`company_master.service_type`; an app that learns the column asks the
  server for the profile once more, `co` in `Sync`) and a Manpower tile. Test: `node tools/lines.js`.
- **Whoever is logged in to the app is not asked to log in again in the portal it shows** (3.15). Inside the app
  (`Native.android`) the portal keeps its login form out of sight while the app fills and sends it (`Auth.login`,
  *Opening your books*; shown after 20 s or a refused login), does not end a session after 24 hours (the app has its
  own), and drops a lost login without the *Sign in again* box; the app's script (`PortalActivity.signInScript`) keeps
  watching after the screen has opened and signs the page in again. Test: `node tools/appshell.js`. Owner and
  admins only; the server keeps `biz` from an accountant.
- **Hotel** (`js/hotel.js`, line of activity *Hotel and Accommodation* or that business ticked): Front Desk (arrivals,
  in house, departures, rooms free tonight, to clean, occupancy), Room Chart (a fortnight of rooms; a free night books
  that room), Reservations (guest with identity document and, for a foreign national, passport and visa; dates, room
  type and room with clash check, adults, children, extra beds, meal plan EP / CP / MAP / AP, rate, source, status;
  the folio of room nights, charges and payments), Rooms & Housekeeping (types with rack rate, rooms by range,
  clean / dirty / inspected / out of order), Guest Register (the police register; foreign nationals with the Form C
  details), Occupancy Reports (occupancy, ADR, RevPAR, average stay, by source, by room type, night by night) and
  Settings. Benchmarked on the front office of eZee Absolute, Hotelogix, Cloudbeds, IDS Next, Djubo and OPERA.
  GST: a room up to ₹7,500 a night 5%, above 18% (Notification 15/2025-CT(Rate), from 22/09/2025), SAC 996311, both
  in Settings. Check-out opens the tax invoice in Sales (`invoice?fromStay=`): CGST + SGST always, the place of supply
  of accommodation being the property (IGST Act s.12(3)); the saved invoice is named on the stay. Records `hotel`
  (settings, types, rooms: owner, admin, accountant), `stays` (`stay:`) and `hk` (`hk:`), which the Sales role (the
  front desk) also writes. A hotel is not billed like a restaurant. App 2.27: the Front Desk tile opens these screens.
- **Who applies leave for whom**: everyone applies their own; the owner, an admin, a manager and HR apply for any
  employee (*+ Apply leave*, *Apply for*), a reporting manager for the people under them; nobody else applies, edits
  or withdraws another person's leave (`HR.mayApplyFor`). A leave applied for somebody shows *Applied by*.
  **Every member applies their own leave**, whatever the role or the licence (accountant, sales and viewer too: HR >
  Leave opens as *My Leave*; `Companies.leaveOnly`, and `books_may_write` in companies.sql lets such a role write a
  leave request of its own). It is approved by whoever is above the employee: the reporting manager and the managers
  above (whatever their role), a manager, an admin or the owner, never by the employee (`HR.canApproveLeave`).
- **Leave requests** (HR > Leave; My Leave for an employee login): an employee asks for leave from a day to a
  day (casual, sick, earned, or loss of pay) and sees the paid leave left in the year; the approver (above)
  approves or rejects, the employee can withdraw a pending request, the approver can cancel an approved one. An
  approved request marks its working days on the attendance by itself, L (A for loss of pay), on days gone by and
  days to come alike. A request can be for half a day (first or second half, one day): it marks HL, half a day
  of paid leave with the other half worked, and takes half a day off the balance; half a day of loss of pay marks
  HD. Holidays and weekly offs inside a request are not counted, a mark made by hand on the grid still
  wins, and the days come off the leave balance. On a day still to come the grid takes leave only: present, absent
  and half day wait for the day itself. A request is kept with the claims (an `rb:` record with `kind: "leave"`),
  so the server's rule for claims (`books_may_write` in companies.sql) holds it with nothing to run again.
- **Numbers are links**: every document number in a list or report (sales list, challans, notes, purchases,
  expenses, journal, receipts and payments with the invoices they are against, the sales report, outstanding and
  supplier outstanding, the party ledger, the GST returns tables) is a link to `#open?no=<number>`, which opens the
  entry itself: an invoice or challan on its screen, anything else in its editor over its list.
- **Web Clock**: clock in and clock out from the browser. An employee whose login (mobile number or email) is on
  their employee record clocks themselves in and out; the HR roles and the accountant clock anyone. One record per
  employee and day holds the punches; the hours show in the attendance grid's tooltips and in a monthly table, and
  an hourly employee's day goes on the week's timesheet at clock-out (while it is not approved). Every clock-in is
  measured against the employee's **shift** (start and end on the employee record, else the company shift of HR
  Settings; a shift ending before it starts runs over midnight): the Today table shows the shift, the first
  clock-in with *Late by* (the delay after the shift start), the last clock-out with *Early by* (how long before
  the shift end), the hours and the status, with a Late / Left early pill once past the grace minutes. The month
  table adds the late days and the late minutes in all, the days left early and the early minutes in all, and a
  Day by day table lists each working day of one employee (a day without a clock-in says so). Export Excel lists
  every punch of the month with the shift, Late by and Early by. A punch never clocked out stops counting by itself
  at the shift end of that day (or hours-per-day after a clock-in that came after the shift end): the day is flagged
  **⚠ Not clocked out** on the Web Clock (the Today table, the month table's count, the Day by day row) and on the
  attendance grid, and one of the HR roles sets the clock-out from the Day by day row (Set, offered at the stop
  moment); a clock-out pressed after the stop moment closes the punch at the stop moment. An employee's own card
  shows the hours stopped once the moment is past.
- **Attendance**: a grid of the month, one cell per day: P present, A absent (loss of pay), L paid leave, HD half
  day, W weekly off, H holiday (weekly offs and holidays from HR Settings). With *From Web Clock: On* (the default;
  also under HR Settings) the days of an employee who clocks in that month are marked from the Web Clock: a past
  working day with a clock-in is present (a half day under half the hours of a day), one without a clock-in absent;
  today and the days to come stay present, an employee who never clocks in stays present, and a tap on a cell still
  overrides any day. Each cell shows the clocked hours and ⚠ for a day not clocked out. Hours = hours per day worked
  plus the overtime hours typed for the month. Attendance locks once the month's payroll is finalised.
- **Payroll**: computed from the structure and the attendance: earned per paid day; overtime at gross / (26 x
  hours per day) x the multiplier (twice the wages under the labour codes); an hourly employee's hours at the rate
  with the weekly overtime at 1.5x; approved reimbursements; PF 12% of wages (basic + DA, at least half the pay)
  up to the 15,000 ceiling with the employer's 12% split
  8.33% EPS / 3.67% EPF plus EDLI and administration charges; ESI 0.75% / 3.25% when the gross is within 21,000;
  professional tax by the state's monthly slabs (or custom slabs); TDS worked out by itself
  (`HR.tdsOf`: the new tax regime on the pay of the months worked in the financial year, spread over them) unless an
  amount is typed on the employee; the PF and ESI ticks on the employee follow the salary as it is typed
  (`HR.applies`); advances and other
  deductions typed per line. Payslips (one or all), the payroll register, the statutory summary with the PF ECR
  sheet, and a bank advice CSV. A payslip shows the employee's details on top, the earnings on the left and the
  deductions on the right, the net pay and its amount in words at the foot (no row count). *Finalise* locks the
  month and posts one journal voucher: Salaries & Wages, Staff Reimbursements and Employer PF & ESI as expenses, PF / ESI / Professional Tax / TDS Payable and Salary Payable as liabilities,
  Staff Advances for advances recovered; the salaries are then paid with a Payment voucher against Salary
  Payable. *Reopen* removes the voucher until the month is finalised again.
- **HR Settings**: the rates and ceilings, the PT state or custom slabs, the wages floor (50%) and the HRA % of
  basic with the metro tick, the company shift (start, end and the grace minutes), hours per day, the overtime multipliers (monthly and hourly), the weekly hours before
  overtime, weekly offs, paid leave, whether hourly employees are paid for holidays, and the holiday list. Figures are 2026 defaults and can be changed.
- Tests: `node tools/hr-calc.js` (the arithmetic and the posting) and
  `PLAYWRIGHT_CORE=... node tools/hr.js` (the screens and the receipt knock-off in Chromium).

## Sync with the app

The Supabase project URL and anon key are built into `js/sync.js` (`DEFAULT_SERVER_URL`, `SUPABASE_ANON_KEY`),
the same ones as in the app; a BlitzBook sync server address works there too. There is no sync screen or status
for users: it runs on its own. Log in with the account you use in the app
(or register here and log in there). Every entry, edit and
deletion on one side appears on the other within a few seconds while both are online; offline work is
sent when the connection returns. The status chip in the top bar shows Synced / Syncing / Offline /
This device only; clicking it opens the Sync dialog with the server address. See `server/README.md`.

## Data and backups

**Export / Import** writes and reads the same backup file as the app (Export / Import there), so a backup
taken here restores in the app and vice versa. Without sync the data is stored only in the browser you use,
so export regularly.

## Dashboard, ledger and search

- Every heading of the dashboard ("Recent products", "What would you like to do?", "At a glance") has Arrange (drag
  into an order of one's own), Sort (Standard, A to Z, Most used first; the products: Latest, A to Z, Most sold) and
  Reset order. In Arrange mode every tile, card and product has a red × that takes it off the dashboard; "Removed (n)"
  beside the heading brings one or all of them back. The top menu keeps its standard order. The orders and removals are
  kept for the login on the device (`tile_order`, `recent_order`, `glance_order`, `tile_hidden`, `recent_hidden`,
  `glance_hidden`; what was opened how often in `use_count`).
- The column headings of a list (Sales, Receipts & Payments, Purchases, the reports ...) sort it: a click sorts by
  that column, the next click the other way; dates sort as dates, amounts as amounts, numbers like INV-9 before
  INV-10. Statements, the bank statement and attendance grids are left in their own order.
- Every screen has its own address (`#sales`, `#invoice?id=...`, `#contacts?type=Supplier`,
  `#salesReport?from=01/10/2026&to=31/10/2026`): the back button walks back, a reload or a bookmark reopens
  the screen. Dialogs (Company Profile, Subscription) leave the address alone.

- The dashboard tiles (New Invoice, Purchases, Sales, Stock, Expense, Receipts, Payments, Journal, Customer,
  Supplier, Reports) can be dragged into any order: with a mouse straight away, on a touch screen after
  *Arrange* beside the heading. The order is kept per account in this browser (`tile_order`); *Reset order*
  brings the standard order back.
- **Party Ledger** (Reports menu, *Ledger* on a contact, *Supplier Ledger* under Purchases, *Party Ledger*
  under Receipts & Payments): every bill, note, receipt and payment with one supplier or customer in date
  order with a running balance, for a period or all dates, with Excel export, to reconcile with the party's
  own statement (`Books.partyLedger`).
- **Sales** has a search box: invoice number, date, party, phone, email, GSTIN, item name or amount; every
  word typed has to match.
- Every **Export Excel** has a **PDF** beside it (sales report, outstanding & ageing, party ledger, profit &
  loss, balance sheet): the same table laid out on pages by the print module and sent to the print dialog.
- Quick item and item master prices are the price the customer pays, GST included ("Unit Price (inclusive of
  tax)"); on the invoice the rate before GST is worked back out of it, so qty x rate x (1 + GST) lands on
  the price again. The same in the app.
- **Dark mode**: the moon / sun button in the top bar (and on the login page) switches the portal between
  light and dark; the choice is kept in the browser (`blitzbook.theme`) and, until one is made, the system
  setting decides. `index.html` applies it before the first paint. Printouts stay black on white.

## GST returns (GSTR-1 and GSTR-3B JSON)

**GST** in the top bar is shown to every account. It opens for accounts on a **yearly plan or longer** and during
the 30-day trial (`Sub.isYearly`: a plan of 365 days or more applied here, by code, by payment or by a sync that
stretched the validity by a year, is remembered as `yearly_until`; an account activated elsewhere still counts while
more than 300 days of validity remain; `Sub.isYearlyPaid` is the same without the trial, for the group statements);
everyone else gets a *Yearly subscription required* dialog with the plans.
A regular GST registration is needed (composition dealers file CMP-08 / GSTR-4).

Pick the return period (a month, or a quarter for quarterly filers; the month gone by is offered first). The
screen fetches the sales invoices, credit notes, purchases and expenses dated in it and shows the GSTR-1 and
GSTR-3B figures, the documents with the GSTR-1 table each lands in, and anything to check (an invalid buyer
GSTIN, missing HSN codes, an HSN / SAC code that cannot be in the GST list (the portal refuses that line of the
HSN summary: *The HSN code entered is not valid*), B2C credit notes exceeding the sales). **GSTR-1 JSON** and **GSTR-3B JSON** download
`GSTR1_<GSTIN>_<MMYYYY>.json` and `GSTR3B_<GSTIN>_<MMYYYY>.json` in the layout of the GST portal's Returns
Offline Tool (open the file there, check and upload):

- GSTR-1, in the layout of the portal's own `returns_<date>_R1_<GSTIN>_offline_others_0.json` file: `gstin`,
  `fp`, `filing_typ` (M or Q), `gt` and `cur_gt` (turnover of the previous and the current financial year from
  the books), the supply tables, `doc_issue` with all twelve document types and `fil_dt`; then
  `b2b` (registered buyers, invoice by invoice, rate-wise lines, reverse charge flagged), `b2cl`
  (inter-state invoices above ₹1,00,000 to unregistered buyers), `b2cs` (every other sale summed by state and
  rate, net of the credit notes against such sales), `cdnr` (credit notes to registered buyers), `cdnur`
  (credit notes against B2CL invoices), `nil` (0% lines by supply type), `hsn` (table 12 by HSN, rate and
  unit) and `doc_issue` (invoices, credit notes and delivery challans issued). Nil-rated lines are left out of
  tables 4, 5 and 7, as the rules say.
  An invoice made while the company was set to another country keeps a state of that country (*Abu Dhabi (AZ)*)
  and no GST. The portal takes only the two digits of an Indian state as a place of supply and refuses the whole
  file (*File could not be uploaded! Download the latest version of Offline tool...*) for anything else, so such an
  invoice is reported as a sale in the company's own state at the GST rates of its lines and listed under *Check
  before filing*: open it (the State field shows the state it was kept with), choose the buyer's state and save.
- GSTR-3B: 3.1(a) outward taxable supplies net of credit notes (reverse-charge sales excluded, the buyer pays
  that tax), 3.1(c) nil-rated, 3.1(d) inward supplies under reverse charge (purchases and expenses marked
  RCM), 3.2 inter-state supplies to unregistered persons by state, 4(A)(3) ITC on reverse charge and 4(A)(5)
  all other ITC net of debit notes. Imports, ISD credit, reversals, interest and late fee are written as zero.

The figures come from what is in the books; always check the files in the offline tool before filing.

## Installing the portal as an app

`manifest.webmanifest`, `icons/` and the service worker `sw.js` make the portal installable: Chrome (Android and
desktop) offers *Install app*, and on iPhone / iPad Safari's *Share → Add to Home Screen* adds it to the home
screen, where it opens full screen with the same login and books. Once opened it works offline too (the books
are in the browser's storage; sync catches up when online). The **Android App** and **iOS App** buttons in the top bar
offer the APK and these iPhone / iPad steps. The native iPhone / iPad app (a shell around this portal) is in
`../ios/`; `js/native.js` is the bridge it uses for printing and downloads.

## Activation codes

The plans are a monthly plan (30 days, Rs 299), a yearly plan (365, Rs 2499), invoice packs of 15 invoices (valid
3 months, Rs 99) and 40 invoices (valid 6 months, Rs 199), and the **Full access** plans, which cover the accounts
and HR & payroll together: monthly Rs 599, yearly Rs 4999. The 2 years and 5 years plans and Full access 2 years
are no longer sold (20 Nov 2026); a code issued for 730 or 1825 days before that is still taken (priced against GST billing apps at about Rs 3000-3500 a year and payroll tools at Rs 50-100
per employee a month). A time plan opens every accounting feature; HR & payroll need a Full access plan
(`Sub.isFull`, from `full_until`, which such a plan sets and which syncs with the sub record; the 30-day trial has
it too so it can be tried). Full access is bought through Cashfree (a grant with `full` true) or entered as a
Full access code (`redeem_code_v2` answers `full` true, `server/supabase/activation.sql`); the other activation
codes cover the plain plans.
On an invoice pack every saved invoice, credit note or debit note uses one invoice, invoices not used by the pack's
date lapse, the portal then shows only invoicing (New Invoice,
Sales, Credit Notes, Debit Notes, Customer, Supplier, Sales Report); a saved invoice or note can be changed and saved
again (Edit, then Save: no further invoice of the pack is used) but not deleted
(`Sub.isLite`). Codes handed to customers are issued in Supabase and work once on any account:
`server/supabase/activation.sql` loads ten of each (listed in `server/supabase/activation-codes.txt`). A code tied to one login can also be
made offline, exactly as for the Android app:

```
java tools/LicenceKeyGen.java <mobile-or-email> <days>
```

Days can be 30, 365, 730 or 1825. The identity must be what the user registered with.

## Countries and taxes (`js/util.js` REGIONS, `js/region.js`)

Company Profile starts with **Country**: India, United Arab Emirates, United States or Australia (`company.country`,
blank = India). It decides:

| | India | UAE | United States | Australia |
|---|---|---|---|---|
| Tax | GST (CGST + SGST, or IGST) | VAT | Sales Tax | GST |
| Tax number | GSTIN | TRN (15 digits) | Tax ID (EIN / permit) | ABN (11 digits, checked) |
| Currency of the books | INR ₹ | AED | USD $ | AUD $ |
| Usual rates | 0, 5, 18, 40, 3, 0.25 | 5, 0 | typed by the company | 10, 0 |
| Financial year starts | April | January | January | July |
| Return screen | GSTR-1 / GSTR-3B JSON | VAT 201 boxes | sales tax by state | BAS labels |

- The books keep one shape. A country with a single tax carries it in the field India uses for IGST; CGST and SGST
  stay nil. `Biz.isInter` / `isIntra` answer for the country, so every screen that works out tax follows.
- `U.inr`, `U.indianNumber`, `U.toIndianWords`, `U.STATES`, `U.GST_RATES`, `U.isValidGstin` and `U.isValidPhone` keep
  their names and answer for the open company's country. An Indian company gets exactly what it got before.
- The words on the screens (GST, GSTIN, HSN, IFSC, ₹) are put into the country's words as they are drawn, and on what
  is printed (`Region.text`, `Region.html`). Only what is shown changes. Mark an element `data-asis` to leave it alone.
- Outside India the profile also asks for the company's state / emirate and the tax rates it offers.
- Registering from another country: the form asks for the country of the mobile number (India, UAE, US, Australia, or
  "Another country" typed with + and its code). An Indian number is kept as its ten digits, as before; any other is
  kept with its country code (`+971501234567`; `U.accountPhone`, `U.identity`). The OTP goes to the email, the login
  takes the email or the number with its code, and the new account's books start in the country it registered from.
  The same rule is in `js/supabase.js`, `server/server.js`, `server/notify.js` (Twilio, MSG91 and the http provider
  send abroad; Fast2SMS and Textlocal are India only) and `invite_member` in `server/supabase/companies.sql`, which
  has to be run again in the Supabase SQL editor for members to be invited by a number of another country.
- The Android app follows the same table (`Region.java`, a copy of REGIONS) and the same three fields of the company
  record (`country`, `home_state`, `tax_rates`, synced like the rest of the profile): its Company Profile has the
  Country, its invoices, statements and PDFs are worked out and worded for it, and registering with a number of
  another country (`Phone.java`) starts the books there. Its words are changed as they are drawn (`Region.watch` on
  the activity and on every dialog made with `Region.Builder`, `Region.toast`, `Region.tr` in the PDF text helpers).
- Payroll outside India (`js/hr.js` SCHEMES, `HR.scheme()`): the pay is worked out the same way; what comes off it
  and what the employer adds are the country's, in the places a payroll row keeps for PF, ESI and TDS. UAE: Pension
  (GPSSA) 11% + 15% for the employees it is ticked for, no tax, and the end-of-service gratuity in the exit procedure.
  United States: Social Security 6.2% + 6.2% up to the year's wage base, Medicare 1.45% + 1.45%. Australia:
  superannuation 12% paid by the employer. Income tax withheld (US, Australia): on the
  employee, either an estimate from the standard brackets (`TAX_EST` in `js/hr.js`: US federal 2026 by filing
  status, no state tax; Australian resident rates 2026-27 with the Medicare levy, no offsets) worked out on the pay
  of each month as a twelfth of the year's, or an amount of a month or a percentage of the pay typed from the
  employee's own declaration. The brackets are in the code and are changed there each year. The rates and ceilings are under HR Settings
  (`settings.intl[country]`); the voucher uses accounts named after the contributions. Not worked out: US unemployment
  taxes and the additional Medicare tax, the Australian quarterly contribution base, leave loading, and the employee
  upload template and the offer-letter points, which stay as written for India.
- Hotel outside India (`js/hotel.js`, `Hotel.intl()`): no slab by the price of the room. Hotel Settings keeps one rate
  of the country's tax on a room and the levies of the property on every room night ("Municipality fee: 7%",
  "Tourism Dirham: 15 a night (no tax)", "Occupancy tax: 14% (no tax)"), which are lines of the folio and of the
  invoice. No levy is filled in by default: they differ by city. A levy is booked as a line of the sale, not as a
  tax payable of its own. The guest register's Form C note is India's and is left out.
- Reverse charge outside India: on a sale, the tick is there for any registered company in the UAE and Australia
  (not in the US), and the invoice says the recipient accounts for the tax; on a purchase or an expense it works as
  in India (the tax is ours to pay and is input tax), worded as use tax in the US. The return summaries count it:
  boxes 3 and 10 of VAT 201, 1A and 1B of the BAS, use tax added to what a US company remits.
- **Checked against the law of each country on 29 Nov 2026**, and mended:
  - United States: the Social Security wage base follows the year of the payroll (`US_WAGE_BASE` in `js/hr.js`:
    184,500 for 2026, 192,300 for 2027) unless a ceiling is typed in HR Settings; the federal brackets are kept by
    year (`TAX_TABLES`: 2026 from Rev. Proc. 2025-32, 2027 from Rev. Proc. 2026-35) and a payroll takes its own
    year's; a seller's bill is an INVOICE, not a TAX INVOICE (`Print.docTitle`, the invoice screen, the app's PDFs).
  - UAE: the pension (GPSSA) is worked out on at most 70,000 a month (Federal Decree-Law 57 of 2023; 50,000 and the
    older rates for those registered before 31 October 2023 are typed in HR Settings); a day of the end-of-service
    gratuity is the basic pay of a month over 30 (it was x 12 / 365).
  - Australia: the resident rates by income year (16% on the first band in 2025-26, 15% in 2026-27, 14% from 2027-28);
    the Medicare levy's upper threshold 35,013; the note on super speaks of Payday Super (from 1 July 2026).
  - Rental (`js/rental.js` intl, rateFor, taxed): rent of a residence carries no tax unless a rate is typed (exempt
    from VAT in the UAE, input taxed in Australia, not under sales tax in the US); commercial property keeps the
    country's rate; a company the profile does not mark as registered charges no tax on rent. Months already raised
    keep the rate they were raised at.
  - Each year: add the year to `TAX_TABLES` and `US_WAGE_BASE` when the IRS, the SSA and the ATO publish. A year
    not in the tables is worked out on the nearest one. Check: `tools/region.js`.
- Not adapted: Tally / SAP migration.
  US sales tax paid on purchases is recorded like input tax in the books; the return screen shows it as a cost.
- To add a country: one entry in `REGIONS`, and its lines in `lines()` of `js/region.js`.

## Lookup fields, Custom Objects and the Report Builder (`js/customfields.js`, `js/objects.js`, `js/builder.js`)

Nothing here is fixed to the fields BlitzBook came with: a company adds fields, links records to each other, keeps
lists of its own and reports on any of it.

- **Lookup field** (Settings > Custom Fields > Add field > *Lookup*): links the record to one record of another kind,
  chosen under *Links to*: Customer, Supplier, Item, Sales Invoice, Purchase, Employee, or an object of the company's
  own. On the form it is a box that searches the records it can link to; a name that matches no record is refused on
  Save. The field holds the linked record's name (a document's number), so it prints, lists and syncs like any text
  field; `CustomFields.find` resolves it (by name, without regard to case).
- **Reading through a link**: `{Link.Field}` in a formula, an auto-fill rule and a report: `{Vehicle.Capacity}`,
  `{Account Manager.Phone}`. A link can be followed again (`{Vehicle.Owner.Phone}`, four links at most). Links that
  need no field: `{Customer.…}` on a sales invoice and a challan, `{Supplier.…}` on a purchase, `{Party.…}` on a
  note and a voucher, `{Invoice.…}` and `{Item.…}` on an invoice item, `{Purchase.…}` and `{Item.…}` on a
  purchase item (`RELS` in `customfields.js`). The columns added by hand to the Customer / Supplier lists count as
  fields of the contact (`{Customer.Credit Days}`). `{@path}` reads a record as it is stored (`{@other.orderNo}`).
- **Custom Objects** (Records > Custom Objects): "+ New object" (there, or under Settings > Custom Fields) makes a
  list of one's own with a name for one record and for the list (Vehicle / Vehicles). It gets a tab under Custom
  Fields for its fields, and its records are added, edited, searched and exported on the Custom Objects screen. A
  record's dialog lists what links to it (*Linked from*); renaming a record carries the links with it; deleting an
  object removes its fields, its records and the lookup fields that linked to it. The definitions are
  `settings.customObjects` (`[{id, name, plural}]`); a record is `{id, obj, name, cf}` in the `cobj` list, synced
  under `cob:<id>` (`appformat.js`, KINDS) and part of the backup. The owner, an admin and an accountant write
  them; a viewer reads; the objects themselves are the owner's and the admins' (they are settings).
- **Report Builder** (Records > Report Builder, the Reports tile, `#builder`):
  1. *What to report on*: sales invoices, sales invoice items, delivery challans, purchases & quotations, purchase
     items, credit & debit notes, expenses, receipts / payments / journal, customers, suppliers, items, employees,
     or one of the company's objects (only what the login's role opens); a name; a period on any date field.
  2. *Columns*: "+ Add fields" lists every field with a search box: the record's own, each link's (two links
     deep), and "every field as it is stored". "+ Formula column" adds a column worked out per line
     (`{Grand Total} - {Taxable Value}`). Columns are moved, renamed and removed on their chips.
  3. *Filters*: field, comparison (is, is not, contains, starts with, more / less than, blank ...), value; every
     filter must hold, or any one.
  4. *Group and sort*: by one field or two; dates by day, month, quarter or year; numbers added up, averaged, lowest
     or highest; as a summary (group, count, numbers) or with the lines under each group and a subtotal.
  Excel, CSV and PDF carry what is on the screen (the screen shows the first 500 lines). **Save** keeps the report
  with the books for everyone in the company (a `cobj` record with `obj: '@report'`); **Open…** lists the saved
  reports and eight starters (Sales by customer, by state, month by month, Item-wise sales ...).
  `ReportBuilder.run(def)` works a report out without the screen.
- Roles: the right *Report Builder* and the right *Custom objects* (Accounts module) for a custom role; the
  accountant and the viewer have both, the sales role neither.
- Inside the Android app both screens are in the side menu (and Reports lists the Report Builder), shown from the
  copy of the portal the app carries. From 3.29 the app's own invoice screen shows the custom fields of a sales
  invoice, lookups and formulas included (`CustomFields.java`; the root README, *3.29*).
- Check: `PLAYWRIGHT_CORE=/path/to/playwright-core node tools/builder.js`.

## Day Transactions (`js/reports.js`)

Records > **Day Transactions** (`#daybook`, also first in the Reports tile's list) is the day book: every entry dated
**From - To** (today when the address carries no dates; `#daybook?from=..&to=..` otherwise), in date order: invoices,
delivery challans, purchases, quotations and stock entries, credit and debit notes, receipts, payments, journal
entries and expenses. Each kind is listed only for a login that may open the list it lives on (`Companies.mayOpen`),
so the screen itself is open to the owner, an admin, an accountant, a Sales member and a viewer. Above the list: the
count and total of each kind (a challan, a quotation and a stock entry are listed, not added up); the chips keep to
one kind and total it. Today, Yesterday and Period (the reports' period picker) beside the two dates; a From after
the To, or a To before the From, makes it that one day. Excel and PDF carry the list. The Android app has the same
list (`MainActivity.showDayBook`). Not offered on an invoice pack.

**Inside the Android app** (`Native.android`) the portal leaves out what the app no longer offers: Tab Access,
Currencies & Rates, Settings (and the gear), Split by Financial Year and Migrate (`APP_OFF` in `js/app.js`: the menu,
the dashboard tile, and `App.go`). In a browser nothing changes.

## Settings (`js/settings.js`)

The gear at the top right of the bar opens Settings. What sets the portal up, as against the work done in it, is
there as sections, with a strip under the heading to move between them: **Invoice Fields**, **Shortcuts**, **Users &
Roles** (the members of the company, Roles & hierarchy), **Tab Access**, **Businesses & Tabs**, **Rental** (for a
rental business) and **AI Access**; the first page shows them as cards with the way to the Company Profile,
Companies, Currencies, Licences, Subscription, Export / Import and dark mode. Tab Access, Businesses & Tabs and AI
Access keep their screens and addresses (`#tabaccess`, `#business`, `#ai`) and left the Company menu; My Shortcuts
left the Company Profile. In the menu list (`NAV` in `js/app.js`) Settings is a group with `bar: false`: not drawn in
the bar, but known to shortcuts and Tab Access. A login sees the sections it can use.

**Invoice Fields**: Destination, Vehicle Type, Vehicle Number, Transporter, Delivery Note, Buyer Order No and Date,
Reference No and Other Info of an invoice's Other Details can each be left out, by the owner or an admin. The choice
is the `settings` record of the company's books (`{ invFields: [key] }`, the app's keys; absent = the standard set:
everything, or without the five dispatch fields for a business that sends no goods). It syncs, so every user gets the
same invoice in the portal and in the app (which kept this per phone until 2.38). A field that holds a value is
always shown; "Add / remove fields" on the invoice opens the same choice without leaving the invoice.

## Row actions, links and new tabs, the journal list

The actions of a row are one drop-down: a list puts its actions in the last cell as icon buttons (`UI.ibtn`), and
`RowMenu` (`js/app.js`) shows an **Actions** button there instead, with the buttons as the entries of its menu, each
with its icon and name (choosing one presses the button, so a list's own wiring is unchanged). A row that carries the
number of its entry as a link also gets Open. **Opening in a new tab is the browser's own**: a number in a list, an
entry of the menu, a dashboard tile and the mark at the top left are real links (`<a href="#sales">`, `link` and
`tileHref` in `js/app.js`), so a right click shows the browser's menu (Open link in new tab / new window, Copy link
address) and Ctrl / Cmd + click or the middle button open a tab; a plain click opens the screen in place. The portal
draws no menu of its own on a link. An entry that opens a dialog or a chooser (Company Profile, Subscription, the
Reports and HR & Payroll tiles) has no address and stays a button. The new tab is logged in and on the same company.
The browser checks
press a row's button through a small helper at their head, since the buttons are no longer in sight.

`UI.ibtn(icon, name, attrs, cls)` (`js/app.js`) is a button that is an icon alone; its name shows on hover and on
keyboard focus (`Tip`: anything with `data-tip`), drawn on the page so a scrolling table does not cut it off. The
rows of the Sales list (Print, Email, Duplicate, Delivery Challan, Receipt, Credit Note, Delete), of the journal and
of the API keys use it. Journal Entries shows each account on a line with its amount in a column at the right, the
number on one line with the kind of voucher under it, and the narration cut at two lines (whole on hover).

## Projects: construction, real estate and services (`js/projects.js`)

The Projects group (and tile) is shown when one of the company's businesses is **Construction**, **Real Estate** (a
line of activity since 3.3) or **Services** (`Business.suggested('Projects')`; Businesses & Tabs turns it on or off).
A project is of one kind; a company with several of the lines chooses the kind when it makes one. Everything ends in an
ordinary invoice of the books with its annexure.

| | Construction | Real estate | Services |
|---|---|---|---|
| The project | the work order: client, site, PO, contract value, tax rate and SAC | the development: site, RERA number, tax rate, the payment plan | the engagement: client, scope, tax rate and SAC |
| Its items | the BOQ: code, description, unit, quantity, rate | the units: number, type, floor, area, rate, price, status | milestones (LS), a retainer (MON), work by the hour (HRS) |
| What is billed | an RA bill: the quantity of each item done in the period, never more than is left, and extra items | a demand: a stage of the buyer's schedule (a % of the agreed price) | a bill: milestones in full or in part, months of a retainer, the time not billed yet |
| Off what is payable | retention %, recovery of the mobilisation advance, the client's TDS | - | TDS |
| Annexure | the abstract of the bill: contract, before, this bill, to date, balance, the deductions, net payable | the statement of account of the unit: schedule, demanded, receipts, due | the workings of the bill |
| Also | costs by head and the margin | bookings, receipts from buyers, mark as sold, cancel a booking | time worked, by whom and at what rate |

- **Arithmetic** (`billCalc`, `unitCalc`, `calc`): value = quantities x rates + time + extras; tax on the value;
  payable = value + tax - retention - advance recovered - TDS (TDS on the value before tax). Retention and the
  recovery are proposed from the project's percentages and can be typed; the recovery never passes what is left of
  the advance. Neither changes the taxable value: the invoice is for the whole work, the annexure shows the net.
- **Invoice** (`invoiceFor`, the route `invoice?fromProject=<id>&bill=<id>` or `&unit=<id>&stage=<id>`): the client or
  the buyer is the buyer, an item (a time entry, an extra) a line. Work on property and the sale of a unit take the
  tax of the seller's own state (the place of supply is where the property is, IGST Act s.12(3)); other services
  follow the client's state. Saving the invoice writes its number on the bill or the stage (`invoiced`), which is how
  an invoice that came by sync finds its annexure (`annexSource`).
- **Reports** (PDF and Excel): project register, work done and work left, retention and advances, time not billed,
  stock of units, sales register, demands due and to come, project costs. The Overview lists what needs doing: bills
  not invoiced, time not billed, stages fallen due, buyers who owe.
- **Data**: one collection, `projects` (`prj:<id>` in sync, portal only like the tenancies; in the backup file). The
  owner, an admin and an accountant write it, a viewer reads it; the Sales role does not see it (the server's rule for
  that role has no `prj:`). A unit's receipts and a project's costs are the module's own account, like the rent
  collections of Rental: the receipt and the purchase themselves are entered in the books as usual.
- Services also has more types in the Company Profile (professional, IT, design, repair, facility, training) and a
  longer list of starter items; Real Estate has starter items of its own (`SAMPLES` in `js/invoice.js`).
- The Android app (3.3) has Real Estate among the lines and a **Projects** tile that opens these screens.
- **3.4**: variation / escalation / extra-work / omission orders (`vos`: proposed, approved or rejected; an approved
  one adds to `calc().value` and, when it adds, puts an item with `vo` into the items); subcontractor bills (`subs`,
  `subCalc`: value + tax - retention held - TDS; counted in the costs; entered under Purchases as a credit bill when
  ticked); `postReceipt` writes a buyer's receipt as a receipt voucher (`Money.lines`) with `alloc` against the
  invoices of the stages, oldest first, by what earlier receipts left open; a cost ticked for the books becomes an
  expense (`expenseHead` maps the head). The entry's id and number are kept on the receipt, the cost and the bill,
  and removing one deletes its entry (not under the period lock). Two more reports: subcontractor register, orders.
  The Sales role reads Projects, and writes them once `server/supabase/extras.sql` has been run (`Companies.cap`).
- **Anything done on a project can be billed** (after 3.4, portal): the card Manpower and time is on every project
  that bills a client (by the hour or by the day: masons, an engineer, a machine with its operator); a bill takes
  the quantities of the items, the manpower and time not billed yet, and the **costs** not billed yet (the costs and
  the subcontractor bills, at cost or with a mark-up %, `markup` of the bill), besides extra items. Each is a line of
  the invoice ("Manpower - ...", "Reimbursable cost: ...", "Subcontracted work: ..."); a cost shows the bill it went on.
- **Documents in words** (`Print.table` takes `opts.intro`, `opts.outro` and `opts.sign`: paragraphs before and after
  the table, `**a heading**` in bold, and who signs): the **Work order** (an Engagement letter for services: parties,
  scope, value in figures and words, period, billing, retention, advance, TDS, variations, the items as its schedule,
  two signatures), the **Status report** of a project, the abstract of a bill (a covering paragraph, the deductions and
  the amount payable in words, the progress, a certificate, three signatures) and the statement of a unit. The rent and
  stay annexures open and close with a sentence too.
- Check: `tools/projects.js`.

## Rental (`js/rental.js`)

The line of activity **Rental Services** (main, or ticked as a further business) brings the Rental group: Overview,
Buildings & Rooms, Tenants, Rent & Collections, Furniture & Assets, Rental Reports, Rental Settings. What the
business calls and keeps of its buildings, rooms, beds, furniture and tenants is its own to set (the words, the
lists, fields of its own, the rent rules), under Rental Settings or Settings > Rental. Kept in the books as the
record `rental` and the collection `tenancies` (`tnc:`); the owner, an admin and an accountant change them, a viewer
reads. `tools/rental.js` checks it in a browser.

**Banquets** (`js/banquet.js`, the tab Rental > Banquets): halls let by the day or the session rather than by the
month. The halls with their capacity and what a session and a full day cost; the bookings (BQT-0001 ...): the host,
the hall, the date and the session (morning, afternoon, evening, full day), the kind of event, the guests, the hall
rent, the plates and the rate a plate, other charges (decoration, sound and lights ...), enquiry > confirmed >
completed or cancelled. A hall cannot be booked twice for the same session of a day. *Collect* takes an advance with
a receipt (BQT-R0001), the printer prints the function sheet, and **Make invoice** saves the invoice of the booking
by itself (`Invoice.make`): the hall, the plates and each charge a line, the host the buyer; the
booking names its invoice, and deleting that invoice frees it again. GST: the hall 18% (SAC 997212), the food 5%
(SAC 996334), both changed under *GST on banquets* and on the booking; none without a GSTIN in the Company Profile.
Kept as `halls` and `banquet` of the `rental` record and the collection `banquets` (`bqt:`).

## Restaurant: order, kitchen (KOT), billing (`js/restaurant.js`)

A restaurant (Food and Beverages of the type Restaurant, or Food and Beverages ticked as a further business: a
hotel's own restaurant) gets the **Restaurant** group and three dashboard tiles. An order passes through three
screens, one for each person who handles it:

- **Take Order** (`rorder`), the steward's and the captain's: the floor with every table (green free, amber an order
  running, blue something ready to serve, red the bill asked for), and the pad of a table: the menu on the left
  (search, categories, + Add Dish), the ticket on the right. *Send to kitchen (KOT)* makes a kitchen order ticket of
  the dishes tapped since the last one (a table sends as many KOTs as it has rounds; nothing is in the books before
  the first). A note per dish, Serve, Serve all that is ready, Ask for the bill, Print KOT, Change table; cancelling a
  dish that went to the kitchen, or the order, needs the right for it. + Takeaway and + Delivery have no table.
- **Kitchen (KOT)** (`kitchen`), the chef's: every KOT not served yet in three columns, New, Preparing, Ready to
  serve, oldest first, with the minutes it has waited (amber and red after the minutes of the settings) and the
  dishes still to cook added up. A tap on a dish moves it on, the buttons the whole ticket; a cancelled dish stays on
  its ticket struck out. The board redraws by itself (sync brings the orders every 10 seconds).
- **Billing** (`rbilling`), the cashier's: the open orders, the ones whose bill was asked for first, and *Bill*: the
  dishes added up, a discount %, the customer if there is one, paid by Cash / UPI / Card / Credit. **Settle saves the
  tax invoice by itself** (`Invoice.auto`) under the next invoice number with the table, the covers, the steward and
  the order number on it, prints the thermal receipt and frees the table: every order ends as an invoice in Sales.
  Deleting that invoice opens the order again. Billed today, with a reprint, closes the screen.
- **Tables & Settings** (`rsetup`): the tables (one, or several at once) with section and seats, the order prefix,
  printing the KOT slip when it is sent, the minutes after which a ticket is late, and **Make these roles**:
  Supervisor, Captain, Steward, Chef and Cashier, each a role that works like Sales with only its screens ticked
  (`Companies.RESTAURANT_ROLES`; rights `rorder`, `kitchen`, `rbilling`, `rvoid`). A chef opens the kitchen board and
  nothing else; a steward takes orders; a cashier bills.

Kept as the record `restaurant` (settings and tables; the owner, an admin, an accountant) and the collection
`orders` (`ord:`). The roles that work like Sales save orders once `server/supabase/extras.sql` has been run again on
the Supabase project (it adds three policies for `ord:` and `sales_orders` to `server_caps()`); until then they read.
`tools/restaurant.js` checks the restaurant, the banquets and the lines of the lists in a browser.

**In the Android app** (3.7): the dashboard has the tiles Take Order, Kitchen (KOT), Restaurant Billing and Banquets
(`MainActivity`, `fullTiles` and `menuForRole`). Each opens the portal's own screen inside the app (`PortalActivity`,
the routes `rorder`, `kitchen`, `rbilling` and `banquets`, the last an address of the Banquets tab), so the app and
the web show the same thing. The restaurant tiles show for a restaurant (the main line, or Food and Beverages as a
further business) to the roles that hold the right of the screen: a chef gets Kitchen only, a steward Take Order, a
cashier Billing; Banquets shows with Rentals. The app's role editor knows the rights `rorder`, `kitchen`, `rbilling`
and `rvoid`. From 3.8 a tile follows the group the way the portal's menu does (`MainActivity.groupOn`): the owner's choice
under Businesses & Tabs (`biz.tabs`) when one was made, else what the businesses suggest; up to 3.7 a group switched
on by hand had its menu on the web and no tile in the app. From 3.15 a group of one kind of business cannot be switched on by
hand at all, in the portal or the app (see Businesses & Tabs).

**An order saved on two devices at once** (`Restaurant.merge`, `MERGED` in `js/sync.js`): sync keeps the later save of
a record whole, which for an order meant a steward adding a round could wipe out the chef's "ready" made in the same
ten seconds. An order is now merged instead: the dishes and the KOTs of both saves, each dish as far along as either
says and cancelled if either cancelled it; billed or cancelled wins over open (a reopening by deleting the invoice is
counted, so it wins over a stale billed copy); the table, steward and covers are the later save's. Sync merges an
order whenever one arrives, sends the result up when it holds more than the server's copy, and looks at the server
first before sending an order. Every other record is still taken whole. `tools/ordermerge.js` checks it with two
browsers against the real sync server (it fails on the code before the change).

**A round sent as the order is billed** (`Restaurant.unbilled`, `settle(..., extra)`): the bill is made with the dishes
the cashier's device has (`billedIds` on the order). A round the steward sent at that moment joins the order when the
two saves are merged, and used to be served and never paid for. It is now flagged **Not on the bill** on Billing (a
section of its own and a tile), on the kitchen ticket and on the order, and **Bill these** saves a second invoice for
those dishes (`moreInvoices` on the order; the order's total is both). Deleting the second invoice flags them again;
deleting the first reopens the order, and billing it again leaves out the dishes the second invoice holds.

**The roles as logins** (`tools/staffroles.js`): the five roles each as the login of a member, on the portal alone with
made-up data: what a steward, a chef, a captain, a cashier and a supervisor are shown (menu, tiles, screens) and can
do, through one order passed from hand to hand. Day Transactions goes with the Sales Report or the Journal right
(`daybook` among their routes), so a role narrowed to neither, such as a steward or a chef, is not shown the day's
sales and payments. The dashboard's figures of the month (At a glance) are for the roles that open the Sales Report,
and the recent products for the ones that make invoices; the app does the same from 3.9 (`mayReport`).

**A screen asked for before the books are here** (`App.refuse`, `App.wanted`, `js/app.js`): on a browser, or in the
Android app's web view, that has never held the books, the first sync is still bringing them when an address or a
tile of the app asks for a screen (`#rorder`, `#hotel`, `#rental` ...). What the company does is not known yet, so the
screen used to be refused and the dashboard shown. Now, while the first round of sync runs, the screen is kept and
opened as soon as the records have arrived, if the dashboard is still what is shown; after that a refusal is said
aloud as before.

**Invoices saved by themselves** (`Invoice.make`, `js/invoice.js`): a hotel check-out (and Make invoice on a stay
that checked out), Make invoice on a month of rent and Make invoice on a banquet booking build the invoice the way
the editor would open it, save it at once under the next number and show it as the saved invoice it is (locked, with
Print). The routes `invoice?fromStay=`, `fromRent=` and `fromBanquet=` still open it unsaved in the editor.

**Lines of the lists**: every cell of every list (`table.list`: Sales, Purchases, customers, stock, reports ...) is
boxed, in the colour `--grid` of `css/app.css`, with 16px above and below and 20px on either side between the lines
and what is written in the cell (wider than a phone; a phone keeps its cards).

## Shortcuts (`js/shortcuts.js`)

Settings > Shortcuts. Each shortcut opens a screen of the menu
by keys of the user's choice (Ctrl or Alt with a key, or a function key), by a button under "My Shortcuts" in
Settings (not on the dashboard), or both. Kept with the login on the device, not synced. Shortcuts do not run while a dialog is open or for a screen the login's
menu does not have.

## AI Access connectors (`js/app.js`, CONNECTORS)

AI Access has a tab per assistant (ChatGPT, Claude, Gemini, Copilot, Cursor and other editors, any other tool) with
the steps and the text to copy; after a key is made the same guide is shown with the key filled in. All of them use
the one MCP server and the same keys. To add an assistant: one entry in `CONNECTORS`.

A key is made for a user of the company (*For user*), opens the books of the company that is open, is read only or
read & write, and can be narrowed to the tools ticked for it (`AI_TOOLS`, the names of the MCP
server's tools, by group) when it is made or later with Customize (the gear on its row): the assistant is shown
only those tools and the server refuses the rest. Needs `server/supabase/mcp.sql` of 20 Nov 2026 run and the `mcp`
function deployed; until then keys work as before and narrowing says what is missing.

## Goods returned on a credit or debit note (`js/invoice.js`, Notes)

A note against an invoice (or, for a debit note, a purchase) lists that document's lines with a "Qty returned now"
field: part of the goods comes back because it was short, damaged or rejected. With a quantity typed the taxable value
is no longer typed: it is quantity x the rate billed, each line at its own GST rate (the note's rate is that rate, or
the average when the lines differ). A quantity cannot exceed what was billed less what earlier notes took back. A note
for a price difference leaves the quantities blank and is entered by its value, as before.

The note keeps `items` ([{desc, hsn, uqc, qty, rate, gst, taxable}]) and `restock`; they sync as the `lines` column of
the note's row (JSON text, `js/appformat.js`), which the app from 3.0 reads and writes too. The print lists the items.
Stock (`js/inventory.js`): a credit note's items come back as "Sale return", a debit note's leave as "Purchase return";
untick "go back into stock" for damaged goods that are written off.

A note's "Against" list follows its party: once the customer (supplier) is named, only that party's invoices
(purchases) are offered, a name with none is offered none and told so, and changing the party takes away a document
of somebody else. With no party named yet every document is offered, and the one chosen names its party. Since 3.2
the same is checked when the note is saved (`sameParty`): an invoice billed to somebody else, or a purchase from
somebody else, is refused with the name of the party it belongs to, whatever was typed into the box.

## Leave that is over, and annexures to invoices made from workings (3.2)

**Leave** (`js/hr.js` screenLeave): an approved leave whose last day is before today cannot be cancelled ("Leave is
over"); one under way has *Cancel from today*, which ends it yesterday and keeps the days taken (`toWas`, `cutBy`,
`cutAt` on the request); one still to come is cancelled whole.

**Annexure** (`js/invoice.js` annexOf; the button beside Save): a staff invoice prints Manpower's Workings; the
invoice of a month of rent prints `Rental.printAnnexure` (how the rent comes from the days let, each charge with its
meter reading, the late fee, the tax, what was received in the month and the balance, the deposit held); the invoice
of a stay prints `Hotel.printAnnexure` (a line a night, the charges by date, the payments, the balance or refund).
`Rental.annexSource` / `Hotel.annexSource` find the tenancy and month or the stay from the invoice (`rentalTenancy`
/ `hotelStay`, or the invoice number the month / stay keeps, which is what an invoice that came by sync has).
The dialog after Print / PDF offers **Print Annexure** for such an invoice (`Invoice.annexure`).

**Leave and the payroll**: an approved leave in a month whose payroll is finalised has no Cancel ("Payroll
finalised"): the pay of the month rests on it, so the payroll is reopened first.

**Make invoices** (Rental > Rent & collections, `Invoice.rentInvoices(ids, ym)`): every tenancy whose month is raised,
comes to something and is not invoiced gets its invoice in one go, the same one Make invoice on its line opens
(`Rental.invoiceFor`), dated today under the next numbers; it stops at the first that cannot be saved (an invoice pack
used up) and says which numbers were made.

## Manpower > Generate Invoice (`js/manpower.js` billLines, invoiceDialog; `js/invoice.js` manpowerInvoice)

The Manpower header (and each client's card under Deployment) has **Generate Invoice**: the client, the month, and
where the days come from. **Workings** takes the Days Worked sheet of the month (days, overtime hours and the bill
rate the month was saved at) of the members whose sheet names the client; **Attendance** takes the days marked for the
members who were at the client in the month, at the bill rate on the roster (a half day counts half; a rate per hour
takes 8 hours a day, a rate per month the paid days of the month). The dialog shows who will be billed and for how
much, and names the members at the client with nothing to bill. Create Invoice opens a new staff invoice (the route
`invoice?fromManpower=1&client=..&month=YYYY-MM&source=work|att`): the client is the buyer (the contact of that name),
the month the billing period, a person a line. Nothing is saved until the invoice is.

On a staff invoice the card "Staff Deployed" has two buttons that print the sheets to send with it, for a saved
invoice too: **Workings** (each person's days, rate, wages, overtime and amount, then the PF / ESI / service charge
lines and the value before GST) and **Attendance** (the month of the billing period day by day for the people on the
invoice, with the counts). Check: `tools/mpinvoice.js`.

## The login page (`js/authbg.js`)

`Auth.frame` puts a canvas behind the brand text and the form and `AuthBg.start` draws on it: a network of points, a
row of candlesticks with a price line, and currency and tax signs rising. The pointer lights it up, pulls the points
towards it, reads the candle under it and a click sends out a ring. The canvas takes no pointer events; with "reduce
motion" on, one still frame is drawn.

## A company's own address: `<slug>.blitzbook.co.in` (`js/app.js` Brand, `server/supabase/subdomain.sql`)

The owner or an admin picks a short name under Company Profile > Web Address ("Save address": kept on the server in
`companies.slug`, unique, a list of names kept back for BlitzBook itself). The portal opened at that address asks
`company_brand(slug)` before anyone signs in and shows the company's name and logo on the login and register pages in
place of the BlitzBook mark; what it found is kept in the browser so the next visit is drawn with it at once. After
the login, the company of the address is opened when the login has a role in it (once for a visit), else a note says
the login is not a member. `?co=<slug>` on any address does the same as the subdomain: it is how an address is tried
before the DNS serves it (`https://blitzbook.co.in/?co=vanya`).

**The address of a company that trains students** (`companies.training`; `company_brand` says so) is the login page of
its students and of nobody else: `Brand.admit` refuses any other login there, registering there needs a referral code,
and the page speaks of Training only. The other way round a student login whose training company has an address works
at that address alone: a typed login elsewhere is refused with the address, and one that is on already is taken there
(`App.resume`, `App.studentCover`). An admin of the training
company (a trainer) works at that address too, with the trainer's screens, and is taken there from `blitzbook.co.in`
(`Brand.trainerSite`); its owner and other members log in at `blitzbook.co.in`. The server is not told the
address of a page, so this is kept by the portal. Test: `tools/studentsite.js`.

**The address given out today is `https://blitzbook.co.in/<slug>`** (`Brand.address`). The site has no such file, so
GitHub Pages serves `404.html`, whose script hands a single word that can be a slug over to the portal as
`/?co=<slug>`; any other missing path gets a plain "Page not found". It needs nothing of the hosting, and it is the
same site to the browser, so the login session and the books already there are used. The names of the site's own
folders and files (`Brand.PATHS`, `slug_reserved` in the SQL) cannot be slugs.

**`<slug>.blitzbook.co.in`, a name a company** (`tools/subsite.js`, `tools/subsite/`). GitHub Pages answers one name a
repository and the domain has no wildcard record, so a name is set up company by company, with GitHub Pages and the
DNS at GoDaddy alone: `node tools/subsite.js <slug>` makes the public repository `genz-site-<slug>`, pushes one
small page and a CNAME file to it and turns Pages on; one CNAME record `<slug> -> tutorialtrack1-eng.github.io` is
then added at GoDaddy (`--check` says whether it opens, `--remove` how to take it away: the record first). The page
fetches `index.html` from `blitzbook.co.in` and writes it with the addresses of its scripts, style sheet and icons
pointing there, so the portal runs under the name and is always the current one: a name is never published again.
Every name is an origin of its own to the browser, so each keeps its own login session and its own copy of the
books, filled by the sync. Test: `node tools/subsite-check.js`.

**A company that moved to a server of its own** (`Brand.MOVED`, `Brand.moved`, `Brand.goMoved` in `js/app.js`; since 30 Dec 2026:
Wellexsa, whose portal at `wellexsa.blitzbook.co.in` is published from its own repository and keeps its logins and books on
its own Supabase project). This server no longer knows those logins. One typed at `blitzbook.co.in` is therefore asked for
at the company's server: first whether it has the login (`identity_login`, so a password goes only to the server the login
is on), then the password; when it is right the page goes to the company's name with the login on (`Brand.send`, the same
two-minute cookie), and when it is wrong it says so. A login neither server knows is refused as before. Not in the
Android app. A company is added to `MOVED` with its name, the address of its project and its publishable key.
Test: `node tools/moved.js`.

**The people of a company with a name of its own log in at the name alone** (`companies.subsite`, `login_site` in
`subdomain.sql`; `Brand.loginSite`, `Brand.elsewhere`). BlitzBook turns it on for a company once its name opens:
`update public.companies set subsite = true where slug = '<slug>';` in the SQL Editor (a company that changes or gives
up its address loses it). From then on a login that has a role in the company (its own company first, never a student)
typed at `blitzbook.co.in` or at another name is refused with the name and a button that opens it, and one that is on
already is taken there (`App.resume`, and `App.login` for a name set up since). Asked on `blitzbook.co.in` and its
names only, never in the Android app; a server without `login_site` sends nobody.
`server/supabase/subdomain.sql` has to be run in the Supabase SQL Editor (again after a change to it).

## Tests

- `node -r ./tools/scrub.js tools/<test>.js` — the same test with its screenshots taken **without identities**: for
  the moment of each picture the names of the company, its customers and suppliers and every GSTIN, PAN and TRN are
  replaced (Your Company, Customer 1, XXXXXXXXXXXXXXX) and put back right after. The pictures of the user guide are
  taken this way. The sample data of the tests is made up as well (Deccan Home Appliances, The Kitchen Shop, GSTINs
  on PANs such as AAACD1111A): never put a real business's name, GSTIN, address or bank account into a test.
- `PLAYWRIGHT_CORE=/path/to/playwright-core node tools/syncprojects.js` — a project travels by sync: it runs the real
  sync server on a spare port, makes a project in one browser and reads it, whole, in a second browser that never saw
  the books; and every kind of record listed for sync has its converters. (In 3.3 and 3.4 Projects had none: the
  snapshot threw and nothing at all synced from a browser that held a project.)
- `PLAYWRIGHT_CORE=/path/to/playwright-core node tools/lock.js` — the period lock (set, refused dates, an invoice of a
  locked period neither saved again nor deleted, removed), a contact's new name on its documents, an invoice and its
  annexure laid out as one print, the `src` of an invoice's row, changing an approved leave, `HR.yearGap`, `Companies.cap`.
- `PLAYWRIGHT_CORE=/path/to/playwright-core node tools/projects.js` — Projects: a construction project's BOQ and RA bills
  (retention, advance recovery, TDS), a development's units, booking, demand and receipt, a services bill with a part
  milestone and time; the invoice of each and its annexure; the reports.
- `PLAYWRIGHT_CORE=/path/to/playwright-core node tools/partynotes.js` — a note only against a document of its own party
  (credit and debit), a leave that is over or under way, and the annexures of a rent invoice and a stay's invoice.
- `PLAYWRIGHT_CORE=/path/to/playwright-core node tools/subdomain.js` — a company's own address: the slug of an address, the login page with the company's name and logo.
- `PLAYWRIGHT_CORE=/path/to/playwright-core node tools/returns.js` — the quantities on a credit and a debit note (value, print, sync, stock) and the login page.
- `PLAYWRIGHT_CORE=/path/to/playwright-core node tools/taxtools.js` — Custom Fields (the formula language, the fields on an invoice, a purchase, a
  contact and an item), the e-invoice and e-way bill JSON and their dialogs, and Tax Reconciliation for India, the UAE, Australia and the US.
- `PLAYWRIGHT_CORE=/path/to/playwright-core node tools/region.js` — the country of the books (India unchanged, then
  UAE, Australia, US: profile, invoice, print, return summary), shortcuts, the connectors and the 2026-11 terms.
- `node server/test.js` — sync protocol and data layout, no browser needed.
- `node server/supabase/test.js` — the Supabase backend against a stand-in for the Supabase API.
- `node server/supabase/split-test.js` — Split by Financial Year (`js/split.js`) against the stand-in: opening balances, bills, stock, both companies.
- `node server/supabase/mcp-test.js` — the MCP server (AI Access) against a stand-in for the database; what it saves is
  read back through `js/appformat.js`.
- `node tools/deploy-site.js` (in webportal/) publishes the portal: this repository is private and GitHub Pages is not
  available for it on the free plan, so the built portal (webportal/ without tools/ and node_modules/) is force-pushed as one
  commit to the public repository tutorialtrack1-eng/genz-site, which Pages serves at https://blitzbook.co.in. The
  workflow .github/workflows/pages.yml does the same on every push to master once the secret SITE_DEPLOY_TOKEN is set
  (a fine-grained token with Contents read/write on genz-site); until then run the script after pushing. The
  secret is set. From 29 Nov to 4 Dec 2026 every run failed all the same, because the workflow file was invalid YAML
  (a line break inside a `printf`); since it was mended a push publishes by itself. To check: the cache version in
  `https://blitzbook.co.in/sw.js` a couple of minutes after the push.
- `PLAYWRIGHT_CORE=/path/to/playwright-core node tools/po-challan.js` — purchase-order upload (upsert and
  insert only, result counts), delivery challans, their printing, sync records and backup, terms & conditions
  and the due date on the PDF, the GST lock and the GSTR-1 / GSTR-3B JSON, dark mode, in a portal opened as a file.
- `PLAYWRIGHT_CORE=/path/to/playwright-core node tools/arrange.js` — the orders a login gives its dashboard and menus: Arrange / Sort /
  Reset order beside each dashboard heading, and Arrange this menu under each heading of the top menu.
- `PLAYWRIGHT_CORE=/path/to/playwright-core node tools/training.js` — the Training group and the Student login: Member / Student on the login page and what a student is shown; a GST registration from Part A to the dummy GSTIN and the certificate; GSTR-1 by hand and from the books, the summary and filing; GSTR-3B from GSTR-1, the set-off, the challan and filing; income tax under both regimes and the acknowledgement; the screens at a phone's width
- `PLAYWRIGHT_CORE=/path/to/playwright-core node tools/studentrules.js` — what a student login may enter and take out (dummy PANs alone, `panError`; no download, a paper shown on the screen with the mark *Training sample only*, `Print.sample`; the company of the practice GST registration, `Training.syncMine`), the mark on what a trainer takes out of the Training screens, and the fields of the Company Profile an admin may change (`server/supabase/company_admin.sql` holds them on the server)
- `PLAYWRIGHT_CORE=/path/to/playwright-core node tools/studentlicences.js` — student licences (`server/supabase/student_licences.sql`): bought, added to one student or to many, the payment that adds them by itself; Training and the type Education in the training company alone (`Companies.trains`)
- `PLAYWRIGHT_CORE=/path/to/playwright-core node tools/stocknumbers.js [batch sheet .xlsx]` — Inventory > Stock by Number: the sheet read, 100 units received into the stock (added, or the numbers alone after a purchase bill), the invoice taking them and the stock reduced, the annexure printed and as an Excel file in the layout of the sheet, the closing stock, deleting.
- `PLAYWRIGHT_CORE=/path/to/playwright-core node tools/roledash.js` — the dashboard of a role (`js/roledash.js`): the desks each role gets, the figures of every desk worked by hand, the diagrams with their legend and table; pictures of every desk in `tools/shots/roledash-*.png`
- `PLAYWRIGHT_CORE=/path/to/playwright-core node tools/bizdash.js` — the business overview of a company's home screen (`js/bizdash.js`): its figures worked by hand, the period, the diagrams and their tables, who has it, a phone, and the entrance (`DashFx`).
- `PLAYWRIGHT_CORE=/path/to/playwright-core node tools/itaxorg.js` — income tax of 26 Dec 2026 (`js/trainitax2.js`): ITR-5, ITR-6 and ITR-7 worked by hand, speculation, the updated return and its additional tax, relief u/s 89, the eight statutory forms, and the screens (a firm registers and files, a form is filed).
- `PLAYWRIGHT_CORE=/path/to/playwright-core node tools/trainerboard.js` — the Student Dashboard of a trainer (`Training.Board`): the figures of the class, the diagrams with their tables and tips, the filters, a row a student as the server counted it, Logs, the home dashboard, an admin and the Master Admin, a server without the counts, a phone, and none for a student.
- `PLAYWRIGHT_CORE=/path/to/playwright-core node tools/studentfolio.js` — the portfolio of a student (`js/trainfolio.js`): on the dashboard and on Training Home, the steps and the cards following an application in draft, submitted and approved and the returns filed, a card and a step opening their screen, a phone, and none for a login that is not a student's.
- `PLAYWRIGHT_CORE=/path/to/playwright-core node tools/studentcomp.js` — a student's company under the composition scheme: made under My Companies, the application opting for composition by itself, the papers chosen from the device (kind and size checked), and after approval the BILL OF SUPPLY without tax
- `PLAYWRIGHT_CORE=/path/to/playwright-core node tools/studentcompanies.js` — the practice companies of a student (`js/traincos.js`): one without GST and one with GST made, opened, told apart and deleted under Training > My Companies, the limit, the company chip, and that a member has none of it; the server stood in for
- `PLAYWRIGHT_CORE=/path/to/playwright-core node tools/onedevice.js` — one device at a time (`OneDevice` in `js/app.js`, `server/supabase/devices.sql`): a login on one device logs the others out, within 30 seconds while in use (up to 5 minutes while idle, at once when touched); the warning, the lock and the unlocking of a student login
- `PLAYWRIGHT_CORE=/path/to/playwright-core node tools/trainingtax.js` — registering with a trainer's referral code (the server stood in for) and the trainer's screen; GSTR-2A / 2B and table 4 of GSTR-3B; the computation and filing of ITR-2, ITR-3 and ITR-4; e-Pay Tax; TAN, the TDS challan, the statement, its checks and certificates; a phone's width
- `SUPABASE_TOKEN=sbp_... PLAYWRIGHT_CORE=/path/to/playwright-core node tools/student-live.js` — a student login on the real server through the portal's own pages: a throwaway member logs in, makes a student login, logs out; the student logs in with the login ID and is shown the accounts and Training only; both accounts are deleted at the end
- `PLAYWRIGHT_CORE=/path/to/playwright-core node tools/helpdesk.js` — the tickets: the company's Helpdesk (a ticket and its checks, the timeline, the statuses, the list and its filters, the board, the reports, a viewer, the sync record) and Help & Support with the server stood in for (a normal user's ticket to BlitzBook support, a student's to the teacher and passed on, the Support Desk of an agent, replies, resolving, opening again, closing, who may do what), and the screens at a phone's width
- `PLAYWRIGHT_CORE=/path/to/playwright-core node tools/tds.js` — TDS on receipts and payments and the TDS Register: the calculation, the dialog (ticked from the contact, typed over, worked out again), the journal lines, the printed receipt, the register and the deposit, the sync row
- `PLAYWRIGHT_CORE=/path/to/playwright-core node tools/mpflow.js` — a manpower and staffing agency end to end as its users see it: the owner (members added on the screen, Month Run, the invoice, the client's payment less TDS), an accountant, an HR login, an employee, a viewer, the same screens at a phone's width, and the messages that say where to write (info@blitzbook.co.in) when the server cannot be reached, a screen breaks or the portal cannot start
- `PLAYWRIGHT_CORE=/path/to/playwright-core node tools/bank.js` — Reports > Bank Statement: the upload, the type and party
  of a line, the pending invoices ticked, the receipt, payment, contra and expense posted with their numbers, Edit and Undo.
- `PLAYWRIGHT_CORE=/path/to/playwright-core node tools/daybook.js` — Day Transactions (every kind of entry of a day, From - To, the
  chips, the export), the menu, tiles and mark as real links (no menu of the portal's on a right click, Ctrl + click and
  the middle button open a tab), the top bar on a phone, and what the Android app leaves out of the portal it shows.
- `PLAYWRIGHT_CORE=/path/to/playwright-core node tools/tabaccess.js` — Tab Access (the grid, a member losing the tabs unticked for
  their role, a custom role's own column), members becoming employees, and who applies leave for whom.
- `PLAYWRIGHT_CORE=/path/to/playwright-core node tools/roles.js` — the Employee role: Give login on the employee list, the employee's own
  dashboard and screens limited to themselves and their reports, approvals up the reporting line and never of one's own
  (the server side of the same rules: `node server/supabase/companies-test.js`).
- `PLAYWRIGHT_CORE=/path/to/playwright-core node tools/mail.js` — the Email buttons: invoice, reminder (one and all), receipt,
  order and requisition messages, the mail-app fallback as a file and against the sync server without SMTP (/api/mail).
- `PLAYWRIGHT_CORE=/path/to/playwright-core node tools/inventory.js` — the Inventory group and tile, the three
  valuations on a worked example, adjustments, recipes, stock count, locations and transfers, reorder level, expiry,
  movements, the reports, open by number and the sync key.
- `PLAYWRIGHT_CORE=/path/to/playwright-core node tools/procure.js` — contact numbers as links and no Edit buttons, own
  columns, one fact per column on every list, the thermal receipt and the restaurant's default to it, employee assets,
  and procurement end to end (requisition, order, receipts, bill, low stock, compare quotes, sync key).
- `PLAYWRIGHT_CORE=/path/to/playwright-core node tools/restaurant-clock.js` — email required at registration; the Web
  Clock's stop moment, the not-clocked-out flag and the clock-out set by HR; attendance marked from the Web Clock; a
  restaurant's table and steward on the invoice, its printouts and its sync row; the Web Clock tile and the designation chip.
- `PLAYWRIGHT_CORE=/path/to/playwright-core node tools/menu.js` — the Construction and Medical lines of activity with
  their starter items, and a restaurant's Menu: opening before a new invoice, category > dish, a tap putting the dish on
  the invoice, ADD and the stepper, the jump to a category, search, a dish of one's own, a phone's width.
- `PLAYWRIGHT_CORE=/path/to/playwright-core node tools/aside.js` — the Recent panel: the sections each screen gets and
  their order, a tap on an invoice, purchase, customer or product row, hide and show, the drawer under 1100px, the
  per-screen choice of sections, and every screen drawing with the panel beside it.
- `PLAYWRIGHT_CORE=/path/to/playwright-core node tools/smoke.js` — drives the portal in Chromium through
  every screen, then a second browser signs in to the same account and both must stay in step.
- `node server/supabase/companies-test.js` — companies, groups, roles and the group statements against a stand-in
  for Supabase that applies the rules of `companies.sql` (`server/supabase/standin.js`).
- `PLAYWRIGHT_CORE=/path/to/playwright-core node tools/companies.js` — the Companies, switcher, members and Group
  Statements screens in Chromium, an owner and a member with changing roles, against the same stand-in.

## The location of a clock-in (`HR.punchHere`, `HR.where`, `js/hr.js`)

Clock in and Clock out on the Web Clock ask the browser where the device is and write it on the punch: `inLoc` /
`outLoc` { lat, lng, acc (metres) }, or `inLocErr` / `outLocErr` with the reason there is none. The punch is made at
once and the location follows a moment later; with *only with the location* ticked under HR Settings
(`clockLocMust`) the punch waits for it and is refused without one. Today and Day by day show it as a link to the
map, the Excel as two columns. The browser asks the person once to allow Location for the site; the phone app's
own screen does not pass the location on yet. Test: `node tools/clockgeo.js`.

## Who edited a record last (`Store.add`, `Store.update`, `U.editedText`)

Every record made or changed in the portal says by whom and when: `createdBy` with `createdAt`, `updatedBy` with
`updatedAt` (the name of the login, else its mobile number or email). `U.editedText(record)` puts it in words ("Last
edited by Ravi on 20/12/2026 14:25"). It shows on a saved invoice (above its buttons), in the lists and dialogs of
Records > Custom Objects (and their Excel), and on the adjustments, transfers and production runs of Inventory.
Records kept whole (inventory, custom objects ...) carry the stamps as they are; an invoice carries them in the
`edit` column of its row, sent only once it has them, so the invoices of before are not sent again. The phone app
does not write them: a record changed there keeps the stamps it had.

- `PLAYWRIGHT_CORE=/path/to/playwright-core node tools/production.js [batch sheet .xlsx]` — spares, a run of 100 by
  chassis number, the QC object and its records, the move to the finished goods, an invoice by chassis number, its
  annexure (print and Excel), the stock after it, the edit stamps.

## Customising

- Company colours: edit the `:root` variables at the top of `css/app.css`.
- Font: `index.html` loads Plus Jakarta Sans from Google Fonts. Offline, or if you remove that link, the
  portal uses the system font.
- Plans, prices, UPI ID, vendor phone and activation server: top of `js/subscription.js`.
- Supabase project URL and anon key, or the sync server address: top of `js/sync.js`.
- Invoice number format: Company Profile, for example `INV/{FY}/####`.

## HR: pay up to today, the 2026 PF / ESI rules, offboarding and letters (`js/hr.js`)

- **Pay period.** `HR.span(emp, month)` gives the days an employee is paid for in a month: from the 1st or the day of
  joining, to the last day or the last working day, and never past today. A month that is not over is therefore paid
  up to today (`run.upto`), the payroll screen says so, and a draft moves on by itself each day until it is finalised.
- **PF.** Ceiling 25,000 from 17 September 2026 (S.O. 5109(E)); `HR.pfCeilingFor(month)` keeps 15,000 for the months
  before and 19,667 for September 2026. Settings saved with the old 15,000 follow the new ceiling until HR Settings is
  saved again. Administration charges are at least 500 a month for the establishment.
- **Wages** (Code on Social Security): basic + DA + special allowance, and at least half of the pay; used for PF and
  for ESI. HR Settings can put ESI back on the gross with overtime.
- **ESI.** 0.75% + 3.25% on wages up to 21,000 (25,000 for a person with a disability, a tick on the employee);
  covered to the end of the contribution period once covered; no employee share on a daily wage up to 176.
- **Offboarding.** Employees are never deleted. Offboard on the list keeps the exit on the employee (`e.exit`): kind,
  reason, notice date, last working day, clearance, settlement figures. Save keeps them on notice (paid up to the
  last working day, off the payroll the day after, by `HR.sweepExits`); Complete & deactivate closes it and can take
  their login out of the company. Reactivate clears the date of leaving and files the exit under `e.exits`.
- **Letters.** Relieving letter, experience letter and termination letter from the employee's row, from standard
  words that can be changed per employee (`e.letters`); the full and final settlement prints from the exit dialog.
- **Settlement in the books.** Saving or completing an exit whose last working day has come posts one journal voucher
  dated that day (`HR.postSettlement`, `e.exit.voucherId`): leave encashment, gratuity, notice pay and bonus as
  expenses, the notice pay recovered as income, other recoveries against Staff Advances, the balance to Salary
  Payable (paid with a Payment voucher). The salary of the last month is not in it: the payroll of that month posts
  it. Saving again updates the same voucher; the tick on the dialog turns the posting off and takes the voucher out. When nobody
  has saved the exit by then, the settlement is posted by itself the day after the last working day (`HR.sweepExits`,
  once, by the first login that may write the journal), with the figures on the exit or, left blank, the paid leave
  not used and the gratuity the law gives.
- **Wide tables.** `UI.rails` puts a scroll bar drawn by the page under every table that is wider than its frame; it
  stays at the foot of the window. `.tablewrap.pin` keeps the first column and the actions in view.
- Checks: `node tools/hr-calc.js` (arithmetic), `node tools/hr.js` (the screens, with Playwright).
- **Stock that would go below nil** (`Invoice.stockGate`, `Inv.shortfall`, `js/inventory.js`). Before an invoice is
  saved (Save, Print / PDF) the stock is worked out twice, without the invoice and with it as it stands on screen;
  the items it takes below nil, or further below, are listed in an alert (item, in hand now, after this invoice).
  Inventory > Settings > "An invoice that sells more than is in stock": ask first (Save anyway / Cancel), do not
  save, or save without asking (`negative: ask | block | allow` in the SET record, which the app reads too). An item
  the invoice names for the first time counts as it will once saved (it joins the item master). The bell
  (`HR.notices`, kind `stock`) lists every item below nil until a purchase, opening stock or an adjustment brings it
  back; a notice opens the item's movements. A challan, and a saved invoice printed as it is, move no stock.
- **More than one bank account** (`U.bankAccounts`, `U.bankFor`). The profile's own fields are the main account,
  `Bank` in the books. Company Profile > Other Bank Accounts adds further ones (`company.banks`: ledger, accountNo,
  holder, ifsc, bankName, branch; `bank_accounts` in the app's row), each an account of the nature Bank named
  "<bank> A/c <last four digits>" unless a name is typed; the name stays once saved. With more than one account the
  invoice has "Bank Account on the Invoice" (`inv.bankAc`, `bank_ac`), printed under Bank Details in both layouts;
  a receipt or payment not in cash has "Bank Account" (the voucher's cash line is that account); Bank Statement has
  the account at the top and keeps `acct` on each line: lines are uploaded to, shown for and posted through that
  account. An expense or bank charge of a further account is posted as a journal voucher (Dr the expense account,
  Cr the bank account), since an expense record goes through the main account; money moved between two accounts of
  one's own is a Contra with the other account, posted on one of the two statements. The balance sheet shows each
  further account by its name under the assets. An invoice paid online, a purchase and an expense record still go
  through the main account whichever account is printed.
- **Column widths** (`TableCols`, `js/app.js`). Every `table.list` with one row of headings gets a grip
  (`.colgrip`) at the right edge of each heading. Dragging it fixes the table's layout at the widths on screen and
  moves that column only (least 40 px); the table scrolls sideways when the widths add up to more than its frame. A
  double click gives the automatic widths back. Kept in `localStorage` (`blitzbook.colw`) by the screen, its tab and
  the headings; a list shown as cards on a phone has no columns and is left alone.
- **The bank's norms** (`Pro.ratioCheck`, `Pro.suggestions`, `Pro.fixAll`, `js/professional.js`). Under Project
  details, the DSCR and the Ratios: DSCR, current ratio, debt-equity and TOL / TNW of every year against the norms
  kept with the report (`normDscr` 1.2, `normTol` 5, `normDe` 2, `normCrMin` 1.5, `normCrMax` 2.5), the years outside
  in red. For a ratio outside, each figure that can bring it within alone is worked out by running the projections
  again with that figure moved (the least change that does it, by bisection): capital in place of term loan or of
  the working capital limit, capital as further margin for working capital, a longer repayment, smaller drawings, a
  better margin, higher sales; each shows the figures before and after, the four ratios as they would then stand,
  and Apply. "Work out the changes for every norm" combines moderate changes within limits (half of each loan, 15%
  of the funds as margin, repayment over seven years, drawings halved, five points of margin, 15% of sales) and says
  so when even those do not meet every norm. The means of finance stay equal to the cost of the project throughout.
- Check: `node tools/alerts.js` (the stock alert, the column widths, the bank accounts and the norms, with
  Playwright). The other checks answer the stock alert with "Save anyway".
- **Every browser of one machine is one device** (24 Dec 2026, `OneDevice.machine`, `js/app.js`;
  `server/supabase/same_device.sql`). The id a login is known by was made up in each browser, so Chrome and Edge on
  one computer were two devices: the second login logged the first out, and locked a student. It is now worked out
  from what every browser of a machine says alike (the operating system, the processors, touch, the colour depth, the
  time zone): they share one place on the server and stay logged in together. No browser is told which machine it is
  on, so two machines alike in all of that count as one: it errs on the side of not locking. An id of the old kind is
  exchanged on the server (`device_rename`) at the next look, so nobody is logged out by the change. Check:
  `node tools/onedevice.js`.
- **A student names the first company too** (24 Dec 2026, `App.coName`, `Company.edit`). The Company Profile of a
  student opens before any practice GST registration: the name and the address are the student's, the GSTIN stays
  closed until a registration is approved, and the company bills without GST meanwhile.
- **A purchase bill as the supplier wrote it** (25 Dec 2026; found by entering two bills of an EV maker). `Purchases.edit`
  takes the **round off** of the bill (`roundOff`, under ₹ 10; *Round the total to the rupee* fills it), so the total and
  what the supplier is owed are those of the bill; the books carry it as the expense *Round Off*. A line takes its
  **serial / batch numbers** (`serial`): printed on the purchase and shown in the stock movements. Both travel in the
  `cf` text of the purchase row (`ro`, `sn`; `js/appformat.js`). `U.nameCase` makes the first letter of a word a capital
  and leaves the rest as typed (NMC, EV, 700W are not lowered). **Profit & Loss** takes the stock into the cost of goods
  (`Books.profitLoss`: `openingStock`, `stockIn`, `closingStock`, `costOfGoods`), so its profit is the one the Balance
  Sheet carries; the Group Statements show the same lines. The **Finance** role of a factory (`FACTORY_ROLES`) has
  Procurement, Items and Stock & inventory with its purchases (a company that made the roles before ticks them under
  Members > Roles). **No company profile is asked** of a login at a company's own address, or of one taken into another
  company's books (`Company.dropFirst`). Check: `node tools/purchasebill.js`.
- **GST Ledgers: the Electronic Cash Ledger and the Electronic Credit Ledger** (25 Dec 2026, `js/trainledger.js`,
  `Training.Ledger`; route `training`, tab `gstled`; also under the GST group of the Training menu, on the Returns
  Dashboard and on 6.1 Payment of tax). As under Services > Ledgers of the GST portal, for a GSTIN of the practice. The
  cash ledger lists every challan paid (CPIN, the bank's reference, date, mode, tax period, the amounts head by head)
  as a credit and what the offset of a GSTR-3B took as a debit, with the balance after each and the balance by head
  (tax, interest, late fee); a challan opens head by head, and Create Challan makes one for a GSTR-3B not yet offset.
  The credit ledger lists the credit of each GSTR-3B (table 4C), the credit on stock of ITC-01, what a return used
  and what went on joining the composition scheme. Nothing new is stored: both are read from the returns (`r.challans`,
  `r.pay`) and the registration; a challan now also keeps a practice CIN. Check: `node tools/training.js`.
- **The purchases of the books in the Electronic Credit Ledger; reverse charge checked** (25 Dec 2026,
  `js/trainledger.js`, `Training.Ledger.inward / claimOf / claim / post`). An option of the credit ledger, *Show the
  purchases of my books in this ledger*, kept by GSTIN (`gst.inw[GSTIN] = { on, skip: { period: { document: reason } } }`).
  It lists the purchase bills, the expenses with GST and the debit notes of a month in the books, with the credit of
  each. A document is removed with its reason and put back: blocked by section 17(5) or under rules 42 and 43 (still
  in table 4(A), reversed in 4(B)(1)), or not yet in GSTR-2B (left out of the return). *Post to GSTR-3B* fills 4(A)(3),
  4(A)(5), 4(B)(1), 4(B)(2) and 3.1(d), and keeps the documents with the return (`inw`); once the return is offset the
  ledger shows them under its credit line, and the month is closed to changes. *Fill from my books* in GSTR-3B takes
  the same documents and removals. Reverse charge: the tax of an inward document stays in 3.1(d), payable in cash,
  whether its credit is taken or removed. Three corrections: an outward supply under reverse charge (table 4B of
  GSTR-1 and its notes) is no longer tax of the supplier in the system generated GSTR-3B (out of 3.1(a), its value
  in 3.1(c)) nor in the liability of the GSTR-1 summary; a credit note on a reverse charge supply in GSTR-2B comes
  off 3.1(d) and 4(A)(3), not off 4(A)(5). Check: `node tools/training.js`.
- **The Company Profile is changed by the owner, a Super Admin and an Admin alone** (26 Dec 2026, `Companies.mayWrite`).
  Every other role opens the Company Profile and reads it, with a line that says so and no Save: Accountant, Sales,
  Viewer, HR, Manager, Employee, and now also a role of the company's own whichever role it works like (one that
  worked like Admin could save it before). The same goes for *Group / name* of the company that is open. An Admin
  still changes the fields listed for an admin, a Super Admin and the owner all of them. Check:
  `node tools/companyedit.js`.
- **Income Tax Forms of the Income-tax Rules, 2026, for the practice** (29 Dec 2026, `js/trainitax2.js`, `FDEF`,
  `FNAME`). Training > Income Tax > File Income Tax Forms has the forms numbered anew from 1 April 2026, named with
  the old number in brackets: **Form 93 (49A)** and **Form 94 (49A)**, the application for a PAN by an individual and
  by a company, a firm, an LLP, a Hindu undivided family or a trust: filled without a PAN (`noPan`), each allots a
  dummy PAN whose fourth letter is that of the holder and whose fifth is the first letter of the name, to register
  with; **Form 26 (3CA / 3CB / 3CD)**, the tax audit report: whether the audit is due (turnover above ₹1 crore, ₹10
  crore with cash up to 5%, ₹50 lakh of a profession, or income below the presumptive rate), the UDIN, and the
  fee when it is furnished late; and **Form 39 (10E)**, **Form 31 (10BA)** and **Form 44 (67)**.
  The new numbers are those of the Income-tax Act, 2025 and belong to **tax year 2026-27** and after; the income of
  2025-26 (assessment year 2026-27) keeps the forms of the 1961 Act. So Form 26, 39, 31 and 44 are forms of their
  own for tax year 2026-27 (`ty` in `FDEF`), with the sections of the new Act: the audit of section 63, due by
  30/09/2027, late at the fee of section 428 (₹75,000 within a month, ₹1,50,000 after it, not by the turnover; the
  report is dated after 31/03/2027, which the practice lets be a day to come); the relief of section 157(1); the
  rent of section 134; the foreign tax credit, with no date asked. Form 10E, 10BA and 67 stay beside them under
  their own names for assessment year 2026-27, and say which form follows them. The slabs of tax year 2026-27 are
  taken as those of 2025-26. The mapping was checked against published guides to the Rules, not the notification
  itself. Check: `node tools/itaxorg.js`.
- **The address of a company is for its people alone** (29 Dec 2026, `Brand.admit`, `Brand.outside`, `Brand.open` in
  `js/app.js`). At the address of a company (`blitzbook.co.in/<slug>` or `<slug>.blitzbook.co.in`, Wellexsa's
  included) a login with no role in that company was let in and left in books of its own, with a notice. It is now
  refused there (*For the people of this company only*) and given `blitzbook.co.in`; one that is on already is logged
  out at a name of its own, and at `blitzbook.co.in/<slug>` goes on at `blitzbook.co.in`. Who has a role is asked of
  the server (`company_brand`, whose id is there for a member alone); when it cannot be asked the login is let in.
  An address no company has, and the address of a company that trains (students and trainers), are as they were.
  Check: `node tools/studentsite.js`.
- **A trainer login works at the address of its students alone** (29 Dec 2026, `Brand.admit`, `App.resume`,
  `App.login` in `js/app.js`). A trainer (an admin of a company that trains, `Brand.trainerSite`: Anjali of Training
  Practice) could log in at the address of any other company, such as `wellexsa.blitzbook.co.in`, and was
  left there in books of its own. Typed at another company's address the login is now refused and given its address
  (*This is a trainer login. It works only at ...*); one that is on already is taken to its address, and at a name of
  its own (`<slug>.blitzbook.co.in`) is logged out there. At `blitzbook.co.in` it is let in and taken to its address,
  as before. The owner of the training company and every other login are as they were. The server sees no address
  of a page, so this is the portal's rule. Check: `node tools/studentsite.js`.
- **A student is shown no My portfolio** (29 Dec 2026). The Dashboard of a student login no longer opens with *My
  portfolio* (`Training.Folio.onDash` in `js/trainfolio.js`, false; true brings it back); Training Home has had none
  since 27 Dec 2026. The rest of the student's Dashboard is as it was, and the Student Dashboard of the trainer is
  unchanged. Nothing was deleted. Check: `node tools/studentfolio.js`.
- **A student login has the Dashboard, in the menu too; Training Home has no My portfolio** (27 Dec 2026). The
  Dashboard of a student was off for a day (26 Dec 2026, `STUDENT_DASH` in `js/app.js`: false takes a student to
  Training Home wherever the portal goes to the dashboard) and is on again, now with a Dashboard entry in the student's
  menu. My portfolio is shown on that dashboard alone: on Training Home it is turned off (`HOME_FOLIO` in
  `js/training.js`, false; true brings it back). Nothing was deleted. Check: `node tools/studentfolio.js`.
- **An admin is shown the owner, except in the company that trains** (26 Dec 2026, `Companies.hidesOwner`). Since 16
  Dec 2026 a plain admin was not shown the owner among the members of any company (Company > Members, Settings >
  Users). That is now so in the company that trains alone, where a trainer is not to see the account the institute
  is under; in every other company the owner is listed for an admin as for anybody. What an admin may do is
  unchanged. Check: `node tools/ownershown.js`.
- **Stock by Number: what a trader sells by chassis number** (26 Dec 2026, `js/production.js`, `Inv.numbersTab`,
  `receiveUnits`, `sheetUnits`; route `inventory`, tab `numbers`). A manufacturer's units came from a production run;
  a trader buys them. *Inventory > Stock by Number > + Receive units* takes the batch sheet (its title, then S.No,
  Chassis No, Model, Battery No, Motor No, Date and any columns of the company's own), pasted or uploaded as
  .xlsx / .csv, and the units are in the stock at once: a PRD record with `direct: true`, numbered STK-0001, its
  units finished goods, so the invoice's Ch. No button, the check that a unit is sold once, the annexure and its
  Excel file are the ones a production run has. The dialog says what the books hold of the item and offers the
  choice that fits: *the stock has these units already* (a purchase bill brought them: the numbers alone are
  recorded, asked first when the books hold fewer) or *add them to the stock now* (an adjustment into the Main store
  at their cost). The tab has the closing stock by item (by number, in the books, invoiced, and whether the two
  agree), the batches received with their units and where each one is, and *Closing stock (Excel)*. An invoice takes
  its units out of the stock by number and its quantity out of the stock of the item; deleting it brings them back.
  **The Excel file of an annexure** is now laid out as the sheet is: the title across the columns, a line left empty,
  the headings, the units; the invoice it belongs to is the last line. Production & QC lists what is made alone.
  Check: `node tools/stocknumbers.js [batch sheet .xlsx]`, `node tools/production.js`.
- **Business overview for a company; the entrance of a dashboard** (26 Dec 2026, `js/bizdash.js`, `BizDash`,
  `DashFx`). The home screen of the owner and the admins of the company it is turned on for (`WHO`, by a word of its
  name: Wellexsa) opens with *Business overview* in place of At a glance, from the books that are open: the sales of
  a period (this month, last month, this quarter, this financial year, the last 12 months; kept as `wx_period`) and
  how they stand against as many days of the period before, the invoices and their average, the outstanding from
  customers and to suppliers as on today with what is older than 30 days, the sales of twelve months as a column of
  dots a month, the receivables by age, the customers and the products that sold most, and *Needs you* (the invoices
  longest unpaid, the bills overdue, each with a button to its screen). Every diagram has its table and says its
  figure on hover and on keyboard focus; the colours are its own, for the light and the dark theme. `DashFx.play`
  is the entrance: the parts come up one after another and settle, bars and columns grow, figures count up; once,
  when the screen is first drawn, never on a filter or a change of period, and not for a reader who asked for less
  motion. *My dashboard* of a named trainer (`Board.enter`) plays it too.
  **More of them** (same day): a part further down the page waits and comes up when it is scrolled to (by itself after
  9 seconds, so that nothing stays unseen); `DashFx.more` is what a dashboard does under the mouse: a card leans
  towards the pointer with a light that follows it (`tilt`; `lean` without the light), a glow moves under the cards
  of the business overview (`spot`), the count that waits longest beats three times (`pulse`), a sheen passes once
  over what is to be pressed (`sheen`); another period of the business overview comes in softly and counts up
  again; `DashFx.ring` fills the ring of a student's portfolio. The entrance is now also that of the Student
  Dashboard, of My students and of My portfolio. The leaning is the mouse's alone, never a finger's; none of it with
  less motion asked for. Check: `node tools/bizdash.js`, `node tools/trainerboard.js`, `node tools/studentfolio.js`.
- **The dashboard of a role** (29 Dec 2026, `js/roledash.js`, `RoleDash`). In a company the business overview is
  turned on for (`BizDash.WHO`), the home screen opens with the *desk* of whoever is logged in, from what that login
  may open (`Companies.mayOpen`): *Business* (the business overview, now also for a role of the books that reads the
  Sales Report: a General Manager, Finance), *Production* (the units by stage in one bar, the QC pass rate, the
  products, the latest runs, the spares that run low), *Stock* (the value in hand, the quantity in and out of the
  last fourteen days, the share of items above their reorder level, what to reorder, the largest holdings, the
  latest movements), *People* (the headcount by department, who clocked in today, the leave and the claims that
  wait, who is away in the next seven days) and *My day* of an employee (the hours clocked today, the days of the
  month, the leave left, the own requests). The desk of the role comes first (Production / Maintenance: Production;
  Warehouse: Stock; HR: People; an employee: My day alone); a login with several chooses above the desk (`rd_desk`,
  kept for the login on this device). A button to a screen the role does not reach is not drawn. Each desk has a hue
  of its own (a light of two colours behind the cards, a badge on what is pressed, a ring that fills); figures stay
  in the ink of the text, and the colours that tell things apart (the stages, in and out) were run through the
  colour-blind check on both surfaces and come with a legend and a table. The entrance and what moves under the
  mouse are `DashFx`. Check: `node tools/roledash.js`, `node tools/bizdash.js`.
- **Income tax: ITR-5, ITR-6, ITR-7, the updated return, speculation, and the statutory forms** (26 Dec 2026,
  `js/trainitax.js`, `js/trainitax2.js`; `Training.ITaxOrg`, `Training.ITForms`, `Training.itx`).
  *Register* takes a firm, an LLP, a company or a trust beside an individual (the fourth letter of the PAN: F, C, T),
  and each is offered its form. **ITR-5** (a firm, an LLP): the Profit and Loss Account, filled from the books as in
  ITR-3, with the interest (12%) and the remuneration of the partners within the limit of section 40(b) (₹3,00,000 or
  90% on the first ₹6,00,000 of the book profit, 60% on the rest), tax at 30%, surcharge of 12% above ₹1 crore with
  marginal relief, and the alternate minimum tax of 18.5% where 80JJAA is claimed. **ITR-6** (a company): 25%
  (turnover of 2023-24 up to ₹400 crore) or 30%, 22% under section 115BAA and 15% under 115BAB with their 10%
  surcharge, surcharge of 7% and 12% otherwise, the minimum alternate tax of 15% of the book profit and its credit.
  **ITR-7** (a trust registered u/s 12AB): the 15% set apart, what is applied, deemed applied and accumulated,
  anonymous donations at 30% above ₹1,00,000 or 5%, the rest at the slab rates, the audit above ₹2,50,000. Capital
  gains at their own rates and the losses brought forward (with unabsorbed depreciation) are in ITR-5 and ITR-6.
  **A speculative business** (ITR-3, ITR-5, ITR-6) is entered apart in the Profit and Loss Account: its loss goes
  against its own profit alone and is carried forward 4 years (`specOf`, `l_spec`). **An updated return** is any form
  filed under 139(8A) (Personal Information): from 1 January of the assessment year, within 48 months of its end;
  refused when it is a return of a loss or brings no more tax; section 140B(3) adds 25%, 50%, 60% or 70% of the tax
  and interest by the year (`updRate`, `addl`; the tax paid with it, `u140`, does not lower it). **Relief u/s 89** is
  entered under Tax Paid. **Income Tax Forms** on the first screen: Form 10-IEA, 10E (the relief worked out from the
  two years), 67 (the lowest of the tax paid abroad, what the agreement allows and the Indian tax), 10BA (80GG), 15G
  and 15H (nil tax; ₹4,00,000 for 15G), 10-IC and 10-ID: each checked against its rule, previewed, submitted with an
  acknowledgement number and kept in `training.it.forms` (synced as `trn:itf:<id>`). The due dates taken for
  2026-27: ITR-5 and ITR-7 31 August (31 October with an audit), ITR-6 31 October. Not in the practice: an AOP or
  BOI, a co-operative society, section 234C, a company's or a trust's capital gains u/s 11(1A), transfer pricing.
  **The sections of the Income-tax Act, 2025** (same day, `SEC`, `newSec`, `annotate`): the returns of 2026-27 are
  under the 1961 Act, so the screens name its sections, and after each the section of the 2025 Act is written as
  *(new: 156)*, on every income tax screen and its dialogs (what is typed into a field is left alone); *Old and new
  section numbers* on the first screen lists the pairs. A bare number is taken for a section only after "section" or
  "u/s". The pairs are those of the comparison of the two Acts as mapping tables give it; one that could not be
  confirmed (16, 24, 89, 115BBC, 11 ...) is left with its 1961 number.
  **The menu of the e-filing portal** (same day): *Training > Income Tax* in the top menu is set out as e-File is on
  the portal, with menus inside it that open on hover (`sub2` in `NAV`, `menuHtml`; a menu no longer shuts the one it
  is in): Dashboard; *Income Tax Returns* > File Income Tax Return, View Filed Returns, Form 168 / Form 26AS; *Income
  Tax Forms* > File Income Tax Forms, View Filed Forms, FAST-DS 2026 (Forms as per Other Acts); e-Pay Tax; TDS / TCS.
  Each is a screen of its own (route `training`, tab `itax`, `v`: `file`, `returns`, `forms`, `vforms`, `pay`) with
  the same entries in a row above it (`ITax.bar`): File Income Tax Return lists the taxpayers with their forms; View
  Filed Returns has the filed returns and the drafts, by PAN and by year; File Income Tax Forms sets the forms out by
  whose they are (with, without and whatever the source of income), with a search and File Now on each, off for a form
  that is not for the status of the PAN chosen; View Filed Forms lists what was submitted, by PAN and by form.
  Check: `node tools/itaxorg.js` (every figure worked by hand), `node tools/trainingtax.js`.
- **Student Dashboard: the practice of every student, for the trainer** (25 Dec 2026, `js/trainfolio.js`,
  `Training.Board`; route `training`, tab `board`; `server/supabase/student_portfolio.sql`). *Training > Student
  Dashboard* (also a button of Student Logins; not for a student login) shows the class: the students and how many wait
  or have a running licence, the GST applications waiting to be decided (a tap opens GST Registration), the students
  with a GSTIN, the returns filed and the average progress; *The class, step by step* with how many took each of the
  ten steps of My portfolio; and a row a student, the furthest first, with the progress and the next step, the GST
  registration (waiting, draft, ARN, GSTIN), the invoices and purchases, the GST returns by form, income tax, TDS and
  PF, the last activity and login, Find and Logs. The trainer cannot read the books of a student, so the server
  counts them (`student_portfolios()`, for the students `student_trainer_ids` gives) and only the counts are handed
  out. A server without that function shows the registration alone, from `training_apps`, and says so.
  **Admins, the Master Admin and the home dashboard** (same day): the owner and every admin of the company that
  trains see the whole class on it, the students of each other's trainers too (`student_board_trainers`), with a
  Trainer column; the Master Admin sees every student of every institute, with the institute named. Managing is
  unchanged: a row the login does not manage (`can`) has no Logs and its application does not count as waiting. The
  home dashboard of the owner and the admins opens with *My students*, the figures of the class and a link to the
  Student Dashboard (`Board.homeHtml`, `Board.home`; asked of the server once a minute at most).
  **Diagrams and filters** (same day; the Student Dashboard alone, a student has neither): under the figures, a
  diagram each for the GST registration of the class (one bar split by stage), the class step by step, the students by
  band of progress, what the class filed (the most first) and, where there is more than one trainer, the students by
  trainer (`Board.charts`). Each has its table under *Table*, and a mark says its name and number on hover and on
  keyboard focus (`Tip`). One hue for an amount; the stages of the registration have a fixed colour each, kept
  whatever the filters leave, in an order checked for colour-blind readers on the light and the dark card. One row
  of filters above everything narrows the figures, the diagrams and the list together (`Board.filters`): Find,
  Trainer and Institute where there are several, GST registration, Progress, Licence, Last activity, and Clear
  filters. The list is shown a page at a time (`Board.pager`): 10 students a page, or 25, 50 or all; Previous, Next
  and the page numbers; a filter starts at the first page again, and the figures and the diagrams count every
  student the filters leave, not the page.
  **A dashboard of her own for an admin the company names** (same day; `student_board_admins`, `student_board_me`,
  `Board.me`, `Board.lead`). A company that trains may name the admins who have the Student Dashboard of the whole
  company: then they, the owner and the Master Admin have it, and every other admin has neither the tab nor its menu
  entry (the home screen keeps *My students*, of their own students). The home screen of an admin so named opens with
  *My dashboard* in place of My students: *Waiting for you* (registrations and course requests to approve, GST
  applications to decide, locked logins, students without a running licence, each with
  a button to its screen), then her own students alone under the filters: the figures, the diagrams, *My referral
  codes and courses* (registered, approved, waiting, with a GSTIN, average progress a code) and the list. Training
  Practice names its trainer login (the SQL file does it). A server without `student_board_me` leaves
  every trainer as before.
  **In the Android app** (26 Dec 2026): the home screen there is the app's own, so *Training Home*, which the app's
  Training tile opens, begins with the same section (My students, or My dashboard) when the portal runs inside the
  app (`Native.android`); Student Dashboard is a tab of it. The app carries its own copy of the portal
  (`assets/portal`), so this reaches a phone with the build that has it: 4.12 (141), which also has a *Student
  Dashboard* tile on the app's home screen and in its side menu for the owner and the admins of the company that
  trains. The tile opens `training`, tab `mydash` (`Board.mine`): My dashboard of an admin the company names, the
  Student Dashboard of anybody else who has it, else My students. (A student login does not sign in to the app.)
  Check: `node tools/trainerboard.js`.
- **My portfolio: the dashboard of a student** (25 Dec 2026, `js/trainfolio.js`, `Training.Folio`). The dashboard of a
  student login and *Training Home* open with *My portfolio*: that the login is registered (the trainer, since when,
  the courses and where each request stands), a ring with the steps of the practice done out of ten (registered, TRN,
  ARN, GSTIN, first invoice, GSTR-1 or CMP-08, GSTR-3B or GSTR-4, income tax return, TDS / TCS statement, PF or ESI
  challan) and a button for the next one, and a card each for the GST registration (status, TRN, ARN, the GSTIN), the
  GST returns filed by form, the books, income tax, TDS / TCS and PF / ESI; with more than one application they are
  listed with the returns filed under each GSTIN. Nothing is kept for it: `Folio.figures` counts what the student
  entered in the company that is open, so each company of *My Companies* has a portfolio of its own. A step and a card
  open their screen. Check: `node tools/studentfolio.js`.
- **GSTR-3B: sales under reverse charge in 3.1(c)** (25 Dec 2026, `js/gst.js`, `other3`). The value of the invoices
  billed under reverse charge (table 4B of GSTR-1) is added to 3.1(c) with the nil-rated and exempt supplies, in the
  JSON file (`osup_nil_exmp`), the summary and the review; their tax was already out of 3.1(a). Table 8 of GSTR-1 is
  unchanged. Check: `node tools/gstupload.js`.
- **A student's company under the composition scheme; the papers of a registration are uploaded** (25 Dec 2026,
  `js/traincos.js`, `js/training.js`). *Training > My Companies* makes a third kind of company, *Composition*: the
  application made in it opens with Option For Composition ticked (`Training.wantComp`, taken at Part A), and once the
  trainer approves it the company profile is a Composition one, so its document is a BILL OF SUPPLY without tax, sold
  within its own State. My Companies and the dashboard name such a company Composition (`student_companies` answers
  `gst_type`; a server without it is read from the profile kept in the browser). In Form GST REG-01 the proof of
  constitution, of the principal place of business and of the bank account, and the photograph of a promoter or
  signatory, are chosen from the device (field type `file`): PDF or JPEG up to 1 MB, the photograph JPEG up to 100 KB,
  as on the portal. The file stays on the device: its name is kept with the application and shown to the trainer.
  **Original numbers** (same day): the forms of the GST registration (application, Multistate, amendment, cancellation,
  bank account) take an original PAN and original GSTINs from a student as well as dummy ones (`REG_PRE`,
  `fieldsBad`); every other screen still asks for dummy numbers. Nothing leaves a student login: downloads are refused,
  a paper is shown on the screen alone, and the browser's own print or Save as PDF of a screen or of that paper comes
  out empty (`css/app.css`, `Print.show`).
  Check: `node tools/studentcomp.js`.
- **A student keeps several practice companies** (24 Dec 2026, `js/traincos.js`, `Training.Cos`; route `training`, tab
  `companies`; `server/supabase/student_companies.sql`). A student practises the invoice of a business without GST and
  the tax invoice of a registered one, so a student login makes companies of its own under *Training > My Companies*,
  each with its own books and its own Training practice: *Without GST* has the name it is given and no GSTIN (its
  invoices carry no tax); *With GST* takes the name and the GSTIN of the practice GST registration made while it is
  open and approved by the trainer (`setMine` now works in a company the student owns; a GSTIN is still never typed).
  Open, Register for GST and Delete are on that screen and nowhere else: the Companies screen stays a member's, and
  the company chip of the bar comes here (`Companies.switcher`). The server asks a student for no Additional company
  licence and allows 3 companies a login, the first one counted (`create_company`, `company_paid`, `student_companies`). Check:
  `node tools/studentcompanies.js`.
- **The owner sees the students of every trainer** (20 Dec 2026, `Students.open`, `js/training.js`;
  `server/supabase/student_hierarchy.sql`). Student Logins lists the logins of the trainers below the login in the
  training company as well as its own (the owner over everybody, a Super Admin over the admins), with a column
  *Trainer* once there is one of another trainer; approving, adding a licence, unlocking, changing a password and
  removing work on them as on one's own. Student licences are bought in lots of 50 (`Students.lots`): 50 to 300.
  Check: `node tools/studentlicences.js`.
- **A wider logo.** The company's logo in the top bar may be up to 300 px wide (210 on a tablet, 150 on a phone), and
  up to 360 px on the login page of a company's own address (`img.cologo`, `css/app.css`).
- **Practice e-invoice and e-way bill for a student** (`EDocs.practiceMake`, `js/edocs.js`). The invoice of a student
  login has two ticks under its head, *Generate IRN (e-invoice)* and *Generate E-Way Bill*. Ticked, they are made by
  themselves when the invoice is saved (at once on a saved invoice): the IRN as the IRP works it out (SHA-256 of
  supplier GSTIN + financial year + INV + number) with an acknowledgement number and date and a QR code of the IRP's
  form without a signature; the e-way bill with a 12-digit number and a validity of one day for every 200 km (20 km
  for over-dimensional cargo), shown as Form GST EWB-01 (*View E-Way Bill*). What the portal would refuse (no buyer
  GSTIN, no PIN code, an HSN under 4 digits, road transport without a vehicle) is said instead. Both are marked
  `practice`, print with the words "Practice document made in BlitzBook Training", and cancel within 24 hours as on
  the portals. Nothing is sent anywhere; a login that is no student keeps the JSON files and the upload of the
  portal's result. Check: `node tools/practicedocs.js`.
- **Biometric attendance** (`HR.bioImport`, `js/hr.js`). Web Clock > *Import biometric* takes the attendance log of a
  machine (attlog `.dat` / `.txt`: user ID, date and time, one punch a line) or a CSV / Excel report with the
  employee code or ID and the date and time (one column, two, or In time and Out time). The ID is matched to the
  employee Code (leading zeros and punctuation aside; the digits of the Code when one employee alone has them); one
  that matches nobody is tied in the preview and remembered (`bioMap` of the HR settings). Of a day the first punch
  is the clock-in and the last the clock-out, written to the `clock` collection marked `bio`; a day clocked on the
  Web Clock itself stays unless *Replace* is ticked, and the same file again changes nothing. It is a file import:
  the portal has no way to the machine's network. Check: `node tools/biometric.js`.
- **Logo size, with a preview** (20 Dec 2026, `App.logoSize`, `Company.edit`). Company Profile > Company Logo has
  *Logo size in the top bar*: Normal, Large, Extra large, Wide or Very wide (the last two a plate 440 and 640 px wide
  across the bar with the logo in the middle of it) (`logoSize` of the company record, `logo_size` on the
  server), with a preview of the bar that follows the choice at once. The bar grows with a larger logo; on a tablet and
  a phone the logo takes what the buttons leave. A student has the size of the training company, and the login page of
  a company's address has it too (`student_cover`, `company_brand`: `logo_size`). An admin may set it
  (`company_admin.sql`).
- **`<name>.blitzbook.co.in`** (`Brand.address`, `Brand.opens`). Company Profile > Web Address has *Form of the
  address*: `blitzbook.co.in/<name>` or `<name>.blitzbook.co.in` (`webSub` of the company record), for every company
  but one that trains, whose students keep `blitzbook.co.in/<name>`. The portal asks whether the name opens and says so
  when it does not: the name is set up for the company with `tools/subsite.js` (above), which a wildcard on
  GitHub Pages, where the site is, cannot do. Check: `node tools/logosize.js`.

