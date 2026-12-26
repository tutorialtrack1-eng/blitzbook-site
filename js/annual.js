/* BlitzBook web portal - Professionals: the GST annual return (FORM GSTR-9) and its reconciliation statement
   (FORM GSTR-9C), worked out from the books of a financial year (April to March) in the order of the forms as they
   stand since the return of 2024-25:
     GSTR-9   4  outward supplies on which tax is payable        5  outward supplies on which it is not
              6  input tax credit availed                         7  credit reversed and ineligible
              8  other credit information (GSTR-2B, imports)      9  tax paid, in cash and through credit
              10 - 14  what was declared in the returns of the next year      15, 16  demands, refunds, other supplies
              17, 18  HSN summary of outward and of inward supplies           19  late fee
     GSTR-9C  5 - 6   gross turnover of the financial statements against the annual return
              7 - 8   taxable turnover            9 - 11  tax payable rate by rate against the tax paid
              12 - 16 input tax credit of the books against the annual return, expense by expense
              and the additional liability that is left
   What the books hold is filled in (GST.collect of the year, gst.js; the turnover of Profit & Loss): B2B and B2C
   supplies, credit notes, reverse charge both ways, nil-rated supplies, the credit on purchases and expenses, the
   liability rate by rate, the HSN summaries. What only the GST portal knows is typed: the credit of GSTR-2B (8A),
   the tax paid in cash and through credit (9), amendments, demands, refunds, late fee. Any figure can be typed over
   (the box is marked; emptied, it goes back to the books), and every total and both reconciliations follow at once.
   The figures typed are kept, year by year, with the Professionals record of the company ('pro', gst9), so they sync
   as the project report does. Two tabs of the Professionals group (route 'pro', tabs gstr9 and gstr9c), under the
   same Professional licence (Pro.access): without it a preview, nothing exported or copied. The forms leave as an
   Excel file or a JSON file (BlitzBook's own layout); there is no PDF.
   Books kept elsewhere: a year can be worked out from a sheet uploaded instead (Upload books: one line for every rate
   of every sale, note, purchase and expense; Annual.readSheet). Both kinds of books become the same lines
   (storeLines, readSheet) and one place (fromLines) lays them on the rows of the forms, so the Excel file can end
   with the workings: under every figure of the books, the documents that make it up. The uploaded lines stay in
   this browser ('gst9books', by year); the figures typed over them sync as before.
   A practice prepares the returns of others: a client (Annual.clients) is a legal name and a GSTIN with books of
   its own, which are only ever uploaded. Nothing of the company that is open is read for a client; its figures and
   lines are kept under the client and the year ('<client id>:<year>'). Nothing of a client is synced: the list of
   clients and the figures typed for them stay in this browser ('gst9local'), as their uploaded books do.
   The Excel file is a real .xlsx with two sheets, the form and its workings (Annual.xlsxFile).
   Nothing is filed from here: the figures are entered on the GST portal (or in its offline tool) by the taxpayer. */
(function (global) {
  'use strict';
  const { esc, num } = U;
  const r2 = (v) => Math.round((num(v) + Number.EPSILON) * 100) / 100;
  const f2 = (v) => U.indianNumber(r2(v));
  const TAX = [['camt', 'Central tax'], ['samt', 'State / UT tax'], ['iamt', 'Integrated tax'], ['csamt', 'Cess']];
  const TK = TAX.map(c => c[0]);
  const VT = [['txval', 'Taxable value']].concat(TAX);
  const AMT = [['amt', 'Amount']];
  // "+4A +4B -4I": the rows added and taken off, column by column
  const sum = (spec) => { const parts = spec.trim().split(/\s+/).map(p => [p[0] === '-' ? -1 : 1, p.slice(1)]); return (v, c) => parts.reduce((t, p) => t + p[0] * v(p[1], c), 0); };
  const taxOf = (v, id) => TK.reduce((t, c) => t + v(id, c), 0);
  /* A row: R typed (the books fill it where they hold the figure), D typed over a figure worked out from other
     rows, T a total (not typed), H a heading. only = the columns the row has. */
  const R = (id, l, only) => ({ id, l, only });
  const D = (id, l, f, only) => ({ id, l, f, only });
  const T = (id, l, f, only) => ({ id, l, f, lock: true, only });
  const H = (l) => ({ l, head: true });

  // The rates the reconciliation of 9C names, and the row of each (others go to "Other rates")
  const RATE_ROW = { 5: 'C9A', 12: 'C9C', 18: 'C9E', 28: 'C9G', 3: 'C9I', 0.25: 'C9J', 0.1: 'C9K' }, RC_ROW = { 5: 'C9B', 12: 'C9D', 18: 'C9F', 28: 'C9H' };
  const KNOWN_RATES = [0.1, 0.25, 1.5, 3, 5, 6, 7.5, 12, 18, 28, 40];
  // Table 14 of 9C: the heads of expense, and the words of an expense category that land on each
  const EXP_ROWS = [['C14B', 'Freight / carriage', /freight|carriage|transport|courier|cartage|logistic/i], ['C14C', 'Power and fuel', /electric|power|fuel|diesel|petrol|gas/i], ['C14E', 'Rent and insurance', /rent|insur|lease/i],
    ['C14H', "Employees' cost (salaries, wages, bonus etc.)", /salar|wage|bonus|staff|employee/i], ['C14I', 'Conveyance charges', /convey|travel|taxi|cab/i], ['C14J', 'Bank charges', /bank/i], ['C14K', 'Entertainment charges', /entertain|hospitalit/i],
    ['C14L', 'Stationery expenses (including postage etc.)', /station|post|print/i], ['C14M', 'Repair and maintenance', /repair|maint/i]];

  /* A line of the books of a year, whichever books they are: t the register (REG), no, date, party, gstin, st the
     kind of supply where it is not the ordinary one (OUT_ROW, IN_ROW), hsn, desc, uqc, qty, rt the rate, the amounts
     (AK), rc reverse charge, head the head of an expense. */
  const REG = { S: 'Sale', SR: 'Credit note', SD: 'Debit note (sales)', P: 'Purchase', PR: 'Debit note (purchase return)', E: 'Expense' };
  const AK = ['txval', 'camt', 'samt', 'iamt', 'csamt'], TAXC = AK.slice(1);
  const OUT_ROW = { EXPT: '4C', SEZT: '4D', DE: '4E', EXPWOP: '5A', SEZWOP: '5B', EXEMPT: '5D', NIL: '5E', NONGST: '5F' };
  const IN_ROW = { CG: '6B2', SVC: '6B3', IMPG: '6E1', IMPCG: '6E2', IMPS: '6F' };
  const ST_NAME = { EXPT: 'Export with tax', SEZT: 'SEZ with tax', DE: 'Deemed export', EXPWOP: 'Export without tax', SEZWOP: 'SEZ without tax', EXEMPT: 'Exempt', NIL: 'Nil rated', NONGST: 'Non-GST', CG: 'Capital goods', SVC: 'Input services', IMPG: 'Import of goods', IMPCG: 'Import of capital goods', IMPS: 'Import of services' };
  const fullLine = (L) => Object.assign({ t: 'S', no: '', date: '', party: '', gstin: '', st: '', hsn: '', desc: '', uqc: '', qty: 0, rt: 0, txval: 0, camt: 0, samt: 0, iamt: 0, csamt: 0, rc: false, head: '', pos: '' }, L);
  const taxOfLine = (L) => TAXC.reduce((t, k) => t + num(L[k]), 0);
  const gstinOk = (g) => { g = String(g || '').trim().toUpperCase(); return g.length === 15 && U.knownTaxId(g); };
  const snapRate = (rt) => KNOWN_RATES.find(k => Math.abs(k - rt) <= 0.06) || r2(rt);
  // The sheet of an upload: [key, heading of the template, what a heading of the file may read (lower case, letters and digits only)]
  const UP_COLS = [['type', 'Type', /^(type|register|voucher type|document type|doc type|vch type)$/], ['no', 'Document no', /^(document no|document number|doc no|no|number|invoice no|invoice number|voucher no|bill no|inv no|note no)$/], ['date', 'Date', /date/],
    ['party', 'Party', /^(party|party name|customer|customer name|supplier|supplier name|name|vendor|buyer)$/], ['gstin', 'GSTIN', /gstin/], ['pos', 'Place of supply', /place of supply|^pos$|^state$/], ['st', 'Supply type', /supply type|nature|^kind$/],
    ['hsn', 'HSN / SAC', /\bhsn\b|\bsac\b/], ['desc', 'Description', /desc|item|particular/], ['uqc', 'UQC', /uqc|unit/], ['qty', 'Quantity', /^(qty|quantity)$/], ['rt', 'GST rate %', /rate/], ['txval', 'Taxable value', /taxable|^value$|^amount$/],
    ['camt', 'Central tax', /central|cgst/], ['samt', 'State / UT tax', /state.*tax|sgst|utgst/], ['iamt', 'Integrated tax', /integrated|igst/], ['csamt', 'Cess', /cess/], ['rc', 'Reverse charge', /reverse|rcm/], ['head', 'Expense head', /head|category|ledger/]];
  // The columns of a working in the Excel file
  const WHEADS = ['Document', 'No.', 'Date', 'Party', 'GSTIN', 'HSN / SAC', 'Rate %', 'Taxable value', 'Central tax', 'State / UT tax', 'Integrated tax', 'Cess', 'Total tax'];
  const WLABEL = { '6B1': 'Inward supplies other than imports and reverse charge: inputs', '6B2': 'Inward supplies other than imports and reverse charge: capital goods', '6B3': 'Inward supplies other than imports and reverse charge: input services', '6E1': 'Import of goods: inputs', '6E2': 'Import of goods: capital goods' };

  const T9 = [
    { no: '4', title: 'Details of advances, inward and outward supplies made during the financial year on which tax is payable', cols: VT, rows: [
      R('4A', 'Supplies made to un-registered persons (B2C)'), R('4B', 'Supplies made to registered persons (B2B)'), R('4C', 'Zero rated supply (export) on payment of tax (except supplies to SEZs)'), R('4D', 'Supply to SEZs on payment of tax'), R('4E', 'Deemed exports'),
      R('4F', 'Advances on which tax has been paid but invoice has not been issued (not covered under (A) to (E) above)'), R('4G', 'Inward supplies on which tax is to be paid on reverse charge basis'), R('4G1', 'Supplies on which e-commerce operator is required to pay tax as per section 9(5)'),
      T('4H', 'Sub-total (A to G1 above)', sum('+4A +4B +4C +4D +4E +4F +4G +4G1')),
      R('4I', 'Credit notes issued in respect of transactions specified in (B) to (E) above (-)'), R('4J', 'Debit notes issued in respect of transactions specified in (B) to (E) above (+)'), R('4K', 'Supplies / tax declared through amendments (+)'), R('4L', 'Supplies / tax reduced through amendments (-)'),
      T('4M', 'Sub-total (I to L above)', sum('-4I +4J +4K -4L')), T('4N', 'Supplies and advances on which tax is to be paid (H + M above)', sum('+4H +4M'))] },
    { no: '5', title: 'Details of outward supplies made during the financial year on which tax is not payable', cols: [['txval', 'Value']], rows: [
      R('5A', 'Zero rated supply (export) without payment of tax'), R('5B', 'Supply to SEZs without payment of tax'), R('5C', 'Supplies on which tax is to be paid by the recipient on reverse charge basis'), R('5D', 'Exempted'), R('5E', 'Nil rated'), R('5F', 'Non-GST supply (includes \'no supply\')'),
      T('5G', 'Sub-total (A to F above)', sum('+5A +5B +5C +5D +5E +5F')),
      R('5H', 'Credit notes issued in respect of transactions specified in A to F above (-)'), R('5I', 'Debit notes issued in respect of transactions specified in A to F above (+)'), R('5J', 'Supplies declared through amendments (+)'), R('5K', 'Supplies reduced through amendments (-)'),
      T('5L', 'Sub-total (H to K above)', sum('-5H +5I +5J -5K')), T('5M', 'Turnover on which tax is not to be paid (G + L above)', sum('+5G +5L')),
      T('5N', 'Total turnover (including advances) (4N + 5M - 4G - 4G1 above)', (v) => v('4N', 'txval') + v('5M', 'txval') - v('4G', 'txval') - v('4G1', 'txval'))] },
    { no: '6', title: 'Details of ITC availed during the financial year', cols: TAX, rows: [
      R('6A', 'Total amount of input tax credit availed through FORM GSTR-3B (sum total of table 4A of FORM GSTR-3B)'), R('6A1', 'ITC of the preceding financial year availed in this financial year (included in A above, other than credit reclaimed under rules 37 and 37A)'), T('6A2', 'Net ITC of the financial year (A - A1)', sum('+6A -6A1')),
      H('B. Inward supplies (other than imports and inward supplies liable to reverse charge, but includes services received from SEZs)'), R('6B1', 'Inputs'), R('6B2', 'Capital goods'), R('6B3', 'Input services'),
      R('6C', 'Inward supplies received from unregistered persons liable to reverse charge (other than B above) on which tax is paid and ITC availed'), R('6D', 'Inward supplies received from registered persons liable to reverse charge (other than B above) on which tax is paid and ITC availed'),
      H('E. Import of goods (including supplies from SEZs)'), R('6E1', 'Inputs', ['iamt', 'csamt']), R('6E2', 'Capital goods', ['iamt', 'csamt']), R('6F', 'Import of services (excluding inward supplies from SEZs)', ['iamt', 'csamt']),
      R('6G', 'Input tax credit received from ISD'), R('6H', 'Amount of ITC reclaimed (other than B above) under the provisions of the Act'),
      T('6I', 'Sub-total (B to H above)', sum('+6B1 +6B2 +6B3 +6C +6D +6E1 +6E2 +6F +6G +6H')), T('6J', 'Difference (I - A2 above)', sum('+6I -6A2')),
      R('6K', 'Transition credit through TRAN-1 (including revisions if any)', ['camt', 'samt']), R('6L', 'Transition credit through TRAN-2', ['camt', 'samt']), R('6M', 'Any other ITC availed but not specified above'),
      T('6N', 'Sub-total (K to M above)', sum('+6K +6L +6M')), T('6O', 'Total ITC availed (I + N above)', sum('+6I +6N'))] },
    { no: '7', title: 'Details of ITC reversed and ineligible ITC for the financial year', cols: TAX, rows: [
      R('7A', 'As per rule 37'), R('7A1', 'As per rule 37A'), R('7A2', 'As per rule 38'), R('7B', 'As per rule 39'), R('7C', 'As per rule 42'), R('7D', 'As per rule 43'), R('7E', 'As per section 17(5)'), R('7F', 'Reversal of TRAN-1 credit', ['camt', 'samt']), R('7G', 'Reversal of TRAN-2 credit', ['camt', 'samt']), R('7H', 'Other reversals (pl. specify)'),
      T('7I', 'Total ITC reversed (A to H above)', sum('+7A +7A1 +7A2 +7B +7C +7D +7E +7F +7G +7H')), T('7J', 'Net ITC available for utilization (6O - 7I)', sum('+6O -7I'))] },
    { no: '8', title: 'Other ITC related information', cols: TAX, rows: [
      R('8A', 'ITC as per GSTR-2B (table 3 thereof)'), T('8B', 'ITC as per 6(B) above', sum('+6B1 +6B2 +6B3')), R('8C', 'ITC on inward supplies (other than imports and inward supplies liable to reverse charge but includes services received from SEZs) received during the financial year but availed in the next financial year up to the specified period'),
      T('8D', 'Difference [A - (B + C)]', sum('+8A -8B -8C')), R('8E', 'ITC available but not availed'), R('8F', 'ITC available but ineligible'),
      R('8G', 'IGST paid on import of goods (including supplies from SEZ)', ['iamt', 'csamt']), T('8H', 'IGST credit availed on import of goods (as per 6(E) above)', sum('+6E1 +6E2'), ['iamt', 'csamt']), R('8H1', 'IGST credit availed on import of goods in the next financial year', ['iamt', 'csamt']),
      T('8I', 'Difference (G - (H + H1))', sum('+8G -8H -8H1'), ['iamt', 'csamt']), T('8J', 'ITC available but not availed on import of goods (equal to I)', sum('+8I'), ['iamt', 'csamt']),
      T('8K', 'Total ITC to be lapsed in current financial year (E + F + J)', sum('+8E +8F +8J'))] },
    { no: '9', title: 'Details of tax paid as declared in returns filed during the financial year', sr: false, cols: [['pay', 'Tax payable'], ['cash', 'Paid through cash'], ['pc', 'Paid through ITC: central tax'], ['ps', 'State / UT tax'], ['pi', 'Integrated tax'], ['px', 'Cess'], ['bal', 'Payable less paid', (v, id) => v(id, 'pay') - v(id, 'cash') - v(id, 'pc') - v(id, 'ps') - v(id, 'pi') - v(id, 'px')]], rows: [
      D('9I', 'Integrated tax', (v, c) => c === 'pay' ? v('4N', 'iamt') : 0, ['pay', 'cash', 'pc', 'ps', 'pi', 'bal']), D('9C', 'Central tax', (v, c) => c === 'pay' ? v('4N', 'camt') : 0, ['pay', 'cash', 'pc', 'pi', 'bal']), D('9S', 'State / UT tax', (v, c) => c === 'pay' ? v('4N', 'samt') : 0, ['pay', 'cash', 'ps', 'pi', 'bal']),
      D('9X', 'Cess', (v, c) => c === 'pay' ? v('4N', 'csamt') : 0, ['pay', 'cash', 'px', 'bal']), R('9N', 'Interest', ['pay', 'cash', 'bal']), R('9L', 'Late fee', ['pay', 'cash', 'bal']), R('9P', 'Penalty', ['pay', 'cash', 'bal']), R('9O', 'Other', ['pay', 'cash', 'bal'])] },
    { no: '10 - 13', title: 'Particulars of the transactions for the financial year declared in returns of the next financial year till the specified period', cols: VT, rows: [
      R('10', 'Supplies / tax declared through amendments (+) (net of debit notes)'), R('11', 'Supplies / tax reduced through amendments (-) (net of credit notes)'), R('12', 'Reversal of ITC availed during previous financial year', TK), R('13', 'ITC availed for the previous financial year', TK),
      T('10T', 'Total turnover (5N + 10 - 11)', (v) => v('5N', 'txval') + v('10', 'txval') - v('11', 'txval'), ['txval'])] },
    { no: '14', title: 'Differential tax paid on account of declaration in 10 and 11 above', sr: false, cols: [['pay', 'Payable'], ['paid', 'Paid']], rows: [R('14I', 'Integrated tax'), R('14C', 'Central tax'), R('14S', 'State / UT tax'), R('14X', 'Cess'), R('14N', 'Interest')] },
    { no: '15', title: 'Particulars of demands and refunds', cols: TAX.concat([['intr', 'Interest'], ['pen', 'Penalty'], ['fee', 'Late fee / others']]), rows: [
      R('15A', 'Total refund claimed', TK), R('15B', 'Total refund sanctioned', TK), R('15C', 'Total refund rejected', TK), R('15D', 'Total refund pending', TK), R('15E', 'Total demand of taxes'), R('15F', 'Total taxes paid in respect of E above'), R('15G', 'Total demands pending out of E above')] },
    { no: '16', title: 'Information on supplies received from composition taxpayers, deemed supply under section 143 and goods sent on approval basis', cols: VT, rows: [
      R('16A', 'Supplies received from composition taxpayers', ['txval']), R('16B', 'Deemed supply under section 143'), R('16C', 'Goods sent on approval basis but not returned')] },
    { no: '19', title: 'Late fee payable and paid', sr: false, cols: [['pay', 'Payable'], ['paid', 'Paid']], rows: [R('19C', 'Central tax'), R('19S', 'State tax')] }
  ];
  const rateRows = (p, from) => [[5, '5%'], [12, '12%'], [18, '18%'], [28, '28%'], [3, '3%'], [0.25, '0.25%'], [0.1, '0.10%']].map((r, i) => R(p + String.fromCharCode(from + i), r[1]));
  const T9C = [
    { no: '5', title: 'Reconciliation of gross turnover', cols: AMT, rows: [
      R('C5A', 'Turnover (including exports) as per audited financial statements for the State / UT (for multi-GSTIN units under the same PAN the turnover shall be derived from the audited annual financial statement)'),
      R('C5B', 'Unbilled revenue at the beginning of the financial year (+)'), R('C5C', 'Unadjusted advances at the end of the financial year (+)'), R('C5D', 'Deemed supply under Schedule I (+)'), R('C5E', 'Credit notes issued after the end of the financial year but reflected in the annual return (+)'),
      R('C5F', 'Trade discounts accounted for in the audited annual financial statement but are not permissible under GST (+)'), R('C5G', 'Turnover from April 2017 to June 2017 (-)'), R('C5H', 'Unbilled revenue at the end of the financial year (-)'), R('C5I', 'Unadjusted advances at the beginning of the financial year (-)'),
      R('C5J', 'Credit notes accounted for in the audited annual financial statement but are not permissible under GST (+)'), R('C5K', 'Adjustments on account of supply of goods by SEZ units to DTA units (-)'), R('C5L', 'Turnover for the period under composition scheme (-)'),
      R('C5M', 'Adjustments in turnover under section 15 and rules thereunder (+ / -)'), R('C5N', 'Adjustments in turnover due to foreign exchange fluctuations (+ / -)'), R('C5O', 'Adjustments in turnover due to reasons not listed above (+ / -)'),
      T('C5P', 'Annual turnover after adjustments as above', sum('+C5A +C5B +C5C +C5D +C5E +C5F -C5G -C5H -C5I +C5J -C5K -C5L +C5M +C5N +C5O')),
      D('C5Q', 'Turnover as declared in annual return (GSTR-9: 5N + 10 - 11)', (v) => v('10T', 'txval')), T('C5R', 'Un-reconciled turnover (Q - P)', sum('+C5Q -C5P'))], reason: ['6', 'Reasons for un-reconciled difference in annual gross turnover'] },
    { no: '7', title: 'Reconciliation of taxable turnover', cols: AMT, rows: [
      T('C7A', 'Annual turnover after adjustments (from 5P above)', sum('+C5P')), D('C7B', 'Value of exempted, nil rated, non-GST supplies, no-supply turnover', (v) => v('5D', 'txval') + v('5E', 'txval') + v('5F', 'txval')), D('C7C', 'Zero rated supplies without payment of tax', (v) => v('5A', 'txval') + v('5B', 'txval')),
      D('C7D', 'Supplies on which tax is to be paid by the recipient on reverse charge basis', (v) => v('5C', 'txval')), T('C7E', 'Taxable turnover as per adjustments above (A - B - C - D)', sum('+C7A -C7B -C7C -C7D')),
      D('C7F', 'Taxable turnover as per liability declared in annual return (GSTR-9: 4N - 4G - 4G1 + 10 - 11)', (v) => v('4N', 'txval') - v('4G', 'txval') - v('4G1', 'txval') + v('10', 'txval') - v('11', 'txval')), T('C7G', 'Un-reconciled taxable turnover (F - E)', sum('+C7F -C7E'))], reason: ['8', 'Reasons for un-reconciled difference in taxable turnover'] },
    { no: '9', title: 'Reconciliation of rate wise liability and amount payable thereon', cols: VT, rows: [
      R('C9A', '5%'), R('C9B', '5% (RC)'), R('C9C', '12%'), R('C9D', '12% (RC)'), R('C9E', '18%'), R('C9F', '18% (RC)'), R('C9G', '28%'), R('C9H', '28% (RC)'), R('C9I', '3%'), R('C9J', '0.25%'), R('C9K', '0.10%'), R('C9K1', 'Other rates'),
      R('C9L', 'Interest', TK), R('C9M', 'Late fee', TK), R('C9N', 'Penalty', TK), R('C9O', 'Others', TK),
      T('C9P', 'Total amount to be paid as per tables above', sum('+C9A +C9B +C9C +C9D +C9E +C9F +C9G +C9H +C9I +C9J +C9K +C9K1 +C9L +C9M +C9N +C9O'), TK),
      D('C9Q', 'Total amount paid as declared in annual return (GSTR-9: tables 9 and 14, payable)', (v, c) => { const h = { camt: 'C', samt: 'S', iamt: 'I', csamt: 'X' }[c]; return v('9' + h, 'pay') + v('14' + h, 'pay'); }, TK), T('C9R', 'Un-reconciled payment of amount (Q - P)', sum('+C9Q -C9P'), TK)], reason: ['10', 'Reasons for un-reconciled payment of amount'] },
    { no: '11', title: 'Additional amount payable but not paid (due to reasons specified in tables 6, 8 and 10 above)', cols: VT, rows: rateRows('C11', 65).concat([R('C11H', 'Interest', TK), R('C11I', 'Late fee', TK), R('C11J', 'Penalty', TK), R('C11K', 'Others (please specify)', TK)]) },
    { no: '12', title: 'Reconciliation of net input tax credit (ITC)', cols: AMT, rows: [
      R('C12A', 'ITC availed as per audited annual financial statement for the State / UT (for multi-GSTIN units under the same PAN this should be derived from books of account)'), R('C12B', 'ITC booked in earlier financial years claimed in current financial year (+)'), R('C12C', 'ITC booked in current financial year to be claimed in subsequent financial years (-)'),
      T('C12D', 'ITC availed as per audited financial statements or books of account', sum('+C12A +C12B -C12C')), D('C12E', 'ITC claimed in annual return (GSTR-9: 7J)', (v) => taxOf(v, '7J')), T('C12F', 'Un-reconciled ITC (E - D)', sum('+C12E -C12D'))], reason: ['13', 'Reasons for un-reconciled difference in ITC'] },
    { no: '14', title: 'Reconciliation of ITC declared in annual return (GSTR-9) with ITC availed on expenses as per audited annual financial statement or books of account', cols: [['val', 'Value'], ['itc', 'Amount of total ITC'], ['elig', 'Amount of eligible ITC availed']],
      rows: [['C14A', 'Purchases'], EXP_ROWS[0], EXP_ROWS[1], ['C14D', 'Imported goods (including received from SEZs)'], EXP_ROWS[2], ['C14F', 'Goods lost, stolen, destroyed, written off or disposed of by way of gift or free samples'], ['C14G', 'Royalties']].concat(EXP_ROWS.slice(3), [['C14N', 'Other miscellaneous expenses'], ['C14O', 'Capital goods'], ['C14P', 'Any other expense 1'], ['C14Q', 'Any other expense 2']])
        // The whole credit of a head is taken as eligible until a smaller figure is typed
        .map(r => D(r[0], r[1], (v, c, base) => c === 'elig' ? v(r[0], 'itc') : num(base[r[0] + '.' + c])))
        .concat([T('C14R', 'Total amount of eligible ITC availed', (v) => 'ABCDEFGHIJKLMNOPQ'.split('').reduce((t, x) => t + v('C14' + x, 'elig'), 0), ['elig']), D('C14S', 'ITC claimed in annual return (GSTR-9: 7J)', (v) => taxOf(v, '7J'), ['elig']), T('C14T', 'Un-reconciled ITC (S - R)', sum('+C14S -C14R'), ['elig'])]), reason: ['15', 'Reasons for un-reconciled difference in ITC'] },
    { no: '16', title: 'Tax payable on un-reconciled difference in ITC (due to reasons specified in 13 and 15 above)', sr: false, cols: [['amt', 'Amount payable']], rows: [R('C16C', 'Central tax'), R('C16S', 'State / UT tax'), R('C16I', 'Integrated tax'), R('C16X', 'Cess'), R('C16N', 'Interest'), R('C16P', 'Penalty')] },
    { no: 'Part V', title: 'Additional liability due to non-reconciliation', sr: false, cols: [['txval', 'Value']].concat(TAX), rows: rateRows('CV', 65).concat([R('CVH', 'Input tax credit', TK), R('CVI', 'Interest', TK), R('CVJ', 'Late fee', TK), R('CVK', 'Penalty', TK),
      R('CVL', 'Any other amount paid for supplies not included in annual return'), R('CVM', 'Erroneous refund to be paid back', TK), R('CVN', 'Outstanding demands to be settled', TK), R('CVO', 'Other (pl. specify)', TK)]) }
  ];
  const FORMS = { gstr9: { name: 'GSTR-9', long: 'Annual return (FORM GSTR-9)', tables: T9 }, gstr9c: { name: 'GSTR-9C', long: 'Reconciliation statement (FORM GSTR-9C)', tables: T9C } };
  // "4A" of the annual return, "5A" of the statement (kept as C5A)
  const srOf = (id) => /^[0-9]+$/.test(id) ? id : id === '10T' ? '' : id.replace(/^C(?=\d|V)/, '').replace(/^(\d+|V)/, '');
  const colsOf = (t, row) => t.cols.filter(c => !row.only || row.only.includes(c[0]));

  const Annual = {
    TABS: ['gstr9', 'gstr9c'], FORMS, LIMIT_9: 20000000, LIMIT_9C: 50000000,
    // The GST year: April to March, whatever month the company's own books start in
    range(y) { return { from: new Date(y, 3, 1).getTime(), to: new Date(y + 1, 2, 31).getTime(), label: y + '-' + U.pad((y + 1) % 100) }; },
    years() { const cur = U.fyFirstYear(new Date(), 4), out = []; for (let i = 0; i < 7; i++) out.push(cur - i); return out; },
    // The year gone by (its return is due by the 31st of December), unless the books only begin in the present one
    defaultYear() {
      const cur = U.fyFirstYear(new Date(), 4), has = (y) => { const r = this.range(y); return Store.list('invoices').some(i => Books.inRange(i.date, r.from, r.to)) || Store.list('purchases').some(i => Books.inRange(i.date, r.from, r.to)); };
      return !has(cur - 1) && has(cur) ? cur : cur - 1;
    },

    // ------------------------------------------------------------ the books of the year
    // The books uploaded for a year, if any: {name, at, lines}
    uploaded(y, cl) { const all = Store.get('gst9books', null), u = all && typeof all === 'object' ? all[this.key(y, cl)] : null; return u && Array.isArray(u.lines) && u.lines.length ? u : null; },
    setUploaded(y, u, cl) { const all = Object.assign({}, Store.get('gst9books', null)), k = this.key(y, cl); if (u) all[k] = u; else delete all[k]; return Store.set('gst9books', all, true); },

    // ------------------------------------------------------------ whose return: the company that is open, or a client
    // The clients of the practice: [{id, name, trade, gstin}]
    /* What is kept for the clients, in this browser only: {gst9clients, gst9 (the figures typed, by client and
       year)}. For a few hours of 11 Dec 2026 it was kept with the Professionals record, which syncs: what is found
       there is brought here and taken out of the record. */
    local() {
      const l = Object.assign({ gst9clients: [], gst9: {} }, Store.get('gst9local', null)), p = Store.get('pro', null);
      if (p && typeof p === 'object' && Array.isArray(p.gst9clients) && Companies.mayWrite('pro')) {
        const rest = Object.assign({}, p), gst9 = Object.assign({}, p.gst9), mine = Object.assign({}, l.gst9); delete rest.gst9clients;
        Object.keys(gst9).filter(k => String(k).indexOf(':') > 0).forEach(k => { if (!mine[k]) mine[k] = gst9[k]; delete gst9[k]; });
        const out = { gst9clients: l.gst9clients.concat(p.gst9clients.filter(c => c && c.id && !l.gst9clients.some(x => x.id === c.id))), gst9: mine };
        Store.set('gst9local', out, true); Store.set('pro', Object.assign(rest, { gst9 }));
        return out;
      }
      return l;
    },
    clients() { return this.local().gst9clients; },
    client(id) { return id ? this.clients().find(c => c.id === id) || null : null; },
    key(y, cl) { return cl && cl.id ? cl.id + ':' + y : y; },
    saveClient(c) {
      const l = this.local(), list = l.gst9clients.slice(), at = list.findIndex(x => x.id === c.id);
      if (at >= 0) list[at] = c; else list.push(c);
      return Store.set('gst9local', Object.assign({}, l, { gst9clients: list.sort((a, b) => a.name.localeCompare(b.name)) }), true);
    },
    // A client goes with everything kept for it: the figures typed, year by year, and the books uploaded in this browser
    dropClient(id) {
      const l = this.local(), gst9 = Object.assign({}, l.gst9), mine = (k) => String(k).indexOf(id + ':') === 0;
      Object.keys(gst9).filter(mine).forEach(k => delete gst9[k]);
      if (Store.set('gst9local', { gst9, gst9clients: l.gst9clients.filter(c => c.id !== id) }, true) === false) return false;
      ['gst9books', 'gstbooks'].forEach(key => { const up = Object.assign({}, Store.get(key, null)); Object.keys(up).filter(mine).forEach(k => delete up[k]); Store.set(key, up, true); }); // the year's books, and those of the return periods (gst.js)
      return true;
    },
    clientDialog(cl, done) {
      const c = cl || { id: '', name: '', trade: '', gstin: '' };
      UI.modal({ title: cl ? 'Client: ' + cl.name : 'New client', body: '<p class="hint" style="margin-top:0">The taxpayer whose annual return you prepare. Its books are uploaded year by year as a sheet; nothing of the company that is open here is read for it. A client, its books and the figures typed for it stay in this browser: they are not synced to other devices.</p><div class="grid2">' +
        UI.field('Legal name', UI.input('a9cName', c.name, { placeholder: 'As on the GST registration' }), { req: true }) + UI.field('GSTIN', UI.input('a9cGstin', c.gstin, { placeholder: 'e.g. 36AAACD1111A1ZQ', attrs: ' maxlength="15" style="text-transform:uppercase"' }), { req: true }) +
        UI.field('Trade name (if any)', UI.input('a9cTrade', c.trade)) + '</div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }].concat(cl ? [{ label: 'Delete client', cls: 'red', onClick: (bg, close) => { UI.confirm('Delete client', 'Delete ' + cl.name + ' with the figures typed for it and the books uploaded for it, for every year?', () => { if (this.dropClient(cl.id) === false) return; close(); UI.toast(cl.name + ' deleted'); done(null); }, 'Delete'); return false; } }] : [],
          [{ label: cl ? 'Save' : 'Add client', cls: 'green', onClick: (bg) => {
            const name = String(UI.val('a9cName', bg)).trim(), gstin = String(UI.val('a9cGstin', bg)).trim().toUpperCase(), trade = String(UI.val('a9cTrade', bg)).trim();
            if (!name) { UI.mark('a9cName', true, bg); UI.toast('Enter the legal name of the client'); return false; }
            if (gstin.length !== 15 || !U.isValidIndianGstin(gstin)) { UI.mark('a9cGstin', true, bg); UI.toast('Enter a valid GSTIN (15 characters, e.g. 36AAACD1111A1ZQ)'); return false; }
            const twin = this.clients().find(x => x.gstin === gstin && x.id !== c.id); if (twin) { UI.mark('a9cGstin', true, bg); UI.toast(twin.name + ' already has this GSTIN'); return false; }
            const out = { id: c.id || 'c' + U.uid(), name, trade, gstin };
            if (this.saveClient(out) === false) return false;
            UI.toast(cl ? 'Client saved' : name + ' added: upload its books of the year', 4000, 'ok'); done(out);
          } }]) });
    },

    /* The year: from the uploaded books when there are any, otherwise from the books of BlitzBook. who: nothing for
       the company that is open, true for its own books whatever was uploaded, a client for that client (whose books
       are those uploaded, and nothing until then). */
    books(y, who) {
      const cl = who && who.id ? who : null, r = this.range(y), up = who === true ? null : this.uploaded(y, cl);
      if (cl && !up) return Object.assign(this.fromLines(y, r, [], { hsn17: [], hsn18: [], warn: [], turn: [], count: { invs: 0, cns: 0, sdns: 0, purchases: 0, expenses: 0, dns: 0 } }), { cl });
      if (up) {
        const lines = up.lines.map(fullLine), docs = (t) => { const seen = new Set(); let n = 0; lines.forEach(L => { if (L.t !== t) return; if (!L.no) { n++; return; } const k = L.no + '|' + L.gstin; if (!seen.has(k)) { seen.add(k); n++; } }); return n; };
        const add = (o, x) => { ['txval', 'camt', 'samt', 'iamt'].forEach(k => { o[k] = r2(o[k] + num(x[k])); }); return o; };
        const hsn = (pick) => { const m = new Map(); lines.filter(pick).forEach(L => { const sac = /^99/.test(L.hsn), uqc = sac ? 'NA' : String(L.uqc || 'NOS').toUpperCase(), k = L.hsn + '|' + L.rt + '|' + uqc, o = m.get(k) || { hsn_sc: L.hsn, desc: String(L.desc || '').slice(0, 30), uqc, rt: L.rt, qty: 0, txval: 0, camt: 0, samt: 0, iamt: 0 }; if (!sac) o.qty = r2(o.qty + num(L.qty)); add(o, L); m.set(k, o); }); return Array.from(m.values()).sort((a, b) => a.hsn_sc.localeCompare(b.hsn_sc) || a.rt - b.rt); };
        const sale = (t) => r2(lines.reduce((s, L) => s + (L.t === t ? L.txval : 0), 0)), turn = [['Sales: the taxable value of the sale lines', { txval: sale('S') }], ['Add: debit notes issued', { txval: sale('SD') }], ['Less: credit notes issued', { txval: -sale('SR') }]].filter((x, i) => !i || x[1].txval);
        return Object.assign(this.fromLines(y, r, lines, { up, hsn17: hsn(L => L.t === 'S'), hsn18: hsn(L => L.t === 'P' || (L.t === 'E' && L.hsn)), warn: [], turn, count: { invs: docs('S'), cns: docs('SR'), sdns: docs('SD'), purchases: docs('P'), expenses: docs('E'), dns: docs('PR') } }), { cl });
      }
      const d = GST.collect({ fp: '03' + (y + 1), from: r.from, to: r.to, label: 'FY ' + r.label, q: false });
      const add = (o, x, sign) => { ['txval', 'camt', 'samt', 'iamt'].forEach(k => { o[k] = r2(o[k] + (sign || 1) * num(x[k])); }); return o; };
      // 17: outward supplies by HSN, rate and unit (as GSTR-1 has them, before credit notes); 18: the lines of the purchases
      const hsnKey = (h) => h.hsn_sc + '|' + h.rt + '|' + h.uqc, out17 = new Map();
      d.hsn.b2b.concat(d.hsn.b2c).forEach(h => { const k = hsnKey(h), o = out17.get(k) || { hsn_sc: h.hsn_sc, desc: h.desc, uqc: h.uqc, rt: h.rt, qty: 0, txval: 0, camt: 0, samt: 0, iamt: 0 }; o.qty = r2(o.qty + num(h.qty)); add(o, h); out17.set(k, o); });
      const in18 = new Map();
      d.purchases.forEach(x => {
        const items = (x.items || []).map(it => ({ it, v: num(it.qty) * num(it.rate) })), gross = items.reduce((t, i) => t + i.v, 0), s = Books.gstSplit(x), g = s[0] + s[1] + s[2];
        if (gross <= 0) return; const scale = num(x.taxable) / gross;
        items.forEach(({ it, v }) => {
          const hsn_sc = String(it.hsn || '').trim(), rt = num(it.gst), sac = /^99/.test(hsn_sc), uqc = sac ? 'NA' : String(it.uqc || 'NOS').toUpperCase(), k = hsn_sc + '|' + rt + '|' + uqc, txval = v * scale, t = x.rcm ? 0 : txval * rt / 100;
          const o = in18.get(k) || { hsn_sc, desc: String(it.name || '').trim().slice(0, 30), uqc, rt, qty: 0, txval: 0, camt: 0, samt: 0, iamt: 0 };
          if (!sac) o.qty = r2(o.qty + num(it.qty)); add(o, { txval, camt: g ? t * s[0] / g : 0, samt: g ? t * s[1] / g : 0, iamt: g ? t * s[2] / g : 0 }); in18.set(k, o);
        });
      });
      const byHsn = (m) => Array.from(m.values()).sort((a, b) => a.hsn_sc.localeCompare(b.hsn_sc) || a.rt - b.rt);
      // 5A of 9C: the turnover of Profit & Loss (sales less sales returns)
      const pl = Books.profitLoss(r.from, r.to), turn = [['Sales as per Profit & Loss', { txval: r2(pl.sales) }]].concat(pl.salesReturns ? [['Less: sales returns', { txval: -r2(pl.salesReturns) }]] : []);
      return this.fromLines(y, r, this.storeLines(d), { hsn17: byHsn(out17), hsn18: byHsn(in18), warn: d.warn.filter(w => !/come to less than the credit notes/.test(w)), turn,
        count: { invs: d.invs.length, cns: d.cns.length, sdns: 0, purchases: d.purchases.length, expenses: d.expenses.length, dns: d.dns.length } });
    },
    /* The documents of BlitzBook's own books (GST.collect of the year) as lines: an invoice rate by rate with the tax
       GSTR-1 works out for it, a note as it was saved, a purchase and an expense with the split of the books. */
    storeLines(d) {
      const seller = Biz.sellerStateCode(), out = [], line = (t, x, more) => out.push(fullLine(Object.assign({ t, no: String(x.no || ''), date: x.date || '' }, more)));
      const rated = (a) => Object.assign(a, { rt: a.txval > 0 ? snapRate((a.camt + a.samt + a.iamt) / a.txval * 100) : 0 });
      d.invs.forEach((inv, n) => {
        const row = d.rows[n] || {}, intra = row.pos === seller, by = new Map();
        inv.items.forEach(it => { const tx = r2(it.taxable), rt = num(it.gst); if (tx > 0) by.set(rt, r2((by.get(rt) || 0) + tx)); });
        Array.from(by.keys()).sort((a, b) => a - b).forEach(rt => { const tx = by.get(rt); line('S', inv, { party: row.party || '', gstin: row.gstin || '', rc: !!inv.rcm, rt, txval: tx, camt: intra ? r2(tx * rt / 200) : 0, samt: intra ? r2(tx * rt / 200) : 0, iamt: intra ? 0 : r2(tx * rt / 100) }); });
      });
      d.cns.forEach((n, j) => { const row = d.rows[d.invs.length + j] || {}, inter = num(n.igst) > 0; line('SR', n, { party: n.party || '', gstin: row.gstin || '', rt: num(n.rate), txval: r2(n.taxable), camt: inter ? 0 : r2(n.cgst), samt: inter ? 0 : r2(n.sgst), iamt: inter ? r2(n.igst) : 0 }); });
      d.purchases.forEach(x => { const s = Books.gstSplit(x); line('P', x, rated({ party: x.supplier || '', gstin: String(x.supplierGstin || '').toUpperCase(), st: x.imp === 'G' ? 'IMPG' : x.imp === 'S' ? 'IMPS' : '', rc: !!x.rcm && !x.imp, txval: r2(x.taxable), camt: r2(s[0]), samt: r2(s[1]), iamt: r2(s[2]) })); });
      d.expenses.forEach(x => { const e = Books.expenseAmounts(x); line('E', x, rated({ party: x.vendor || x.description || '', gstin: String(x.vendorGstin || '').toUpperCase(), rc: !!x.rcm, head: String(x.category || ''), txval: r2(e.taxable), camt: r2(e.cgst), samt: r2(e.sgst), iamt: r2(e.igst) })); });
      d.dns.forEach(n => line('PR', n, { party: n.party || '', gstin: String(n.partyGstin || '').toUpperCase(), rt: num(n.rate), txval: r2(n.taxable), camt: r2(n.cgst), samt: r2(n.sgst), iamt: r2(n.igst) }));
      return out;
    },
    /* The lines on the rows of the two forms. base holds the figure of every box the books fill; work, row by row,
       the lines behind it ([line, sign]); sums the make-up of the figures that are totals of other rows (6A, and 5A
       and 12A of 9C).
         4  a sale by its buyer (registered 4B, the rest 4A net of their notes), exports, SEZ and deemed exports on
            their own rows; notes to registered buyers 4I / 4J; inward supplies under reverse charge 4G
         5  supplies without tax: reverse charge outward 5C, zero-rated 5A / 5B, exempt, nil, non-GST; their notes 5H / 5I
         6  the credit: inputs, capital goods, services, reverse charge by whether the supplier is registered, imports
         9C 9 the taxed supplies rate by rate, 14 the credit expense by expense */
    fromLines(y, r, lines, x) {
      const acc = {}, work = {}, otherRates = new Set();
      const to = (L, id, sign, keys) => { (keys || AK).forEach(k => { const v = num(L[k]); if (v) acc[id + '.' + k] = r2((acc[id + '.' + k] || 0) + sign * v); }); (work[id] || (work[id] = [])).push([L, sign]); };
      lines.forEach(L => {
        const reg = gstinOk(L.gstin), taxed = L.rt > 0 || Math.abs(taxOfLine(L)) > 0.004;
        if (L.t === 'S' || L.t === 'SR' || L.t === 'SD') {
          const row = OUT_ROW[L.st] || (!taxed ? '5E' : L.rc ? '5C' : reg ? '4B' : '4A'), four = row[0] === '4', sgn = L.t === 'SR' ? -1 : 1;
          if (L.t === 'S') to(L, row, 1, four ? null : ['txval']);
          else if (row === '4A') to(L, '4A', sgn);
          else if (four) to(L, L.t === 'SR' ? '4I' : '4J', 1);
          else to(L, L.t === 'SR' ? '5H' : '5I', 1, ['txval']);
          if (four) { const id = RATE_ROW[L.rt] || 'C9K1'; if (id === 'C9K1') otherRates.add(L.rt); to(L, id, sgn); }
          return;
        }
        const sgn = L.t === 'PR' ? -1 : 1, imp = /^IMP/.test(L.st), rc = L.rc || L.st === 'IMPS';
        if (rc) { to(L, '4G', sgn); if (L.txval > 0) { const id = RC_ROW[L.rt] || 'C9K1'; if (id === 'C9K1') otherRates.add(L.rt + ' (RC)'); to(L, id, sgn); } }
        to(L, imp ? IN_ROW[L.st] : L.rc ? (reg ? '6D' : '6C') : IN_ROW[L.st] || (L.t === 'E' ? '6B3' : '6B1'), sgn, TAXC);
        TAXC.forEach(k => { const v = num(L[k]); if (v) acc['6A.' + k] = r2((acc['6A.' + k] || 0) + sgn * v); });
        const hit = L.t === 'E' ? EXP_ROWS.find(e => e[2].test(L.head)) : null, head = L.st === 'CG' || L.st === 'IMPCG' ? 'C14O' : L.st === 'IMPG' ? 'C14D' : L.t === 'E' ? (hit ? hit[0] : 'C14N') : 'C14A';
        acc[head + '.val'] = r2((acc[head + '.val'] || 0) + sgn * L.txval); acc[head + '.itc'] = r2((acc[head + '.itc'] || 0) + sgn * taxOfLine(L)); (work[head] || (work[head] = [])).push([L, sgn]);
      });
      const base = {}; Object.keys(acc).forEach(k => { if (Math.abs(acc[k]) > 0.004) base[k] = acc[k]; });
      // 9C: the turnover and the credit of the books
      const turnover = r2((x.turn || []).reduce((t, a) => t + num(a[1].txval), 0)); if (turnover) base['C5A.amt'] = turnover;
      const credit = ['6B1', '6B2', '6B3', '6C', '6D', '6E1', '6E2', '6F'].filter(id => work[id]).map(id => { const a = {}; TAXC.forEach(k => { a[k] = acc[id + '.' + k] || 0; }); return [id + ': ' + (WLABEL[id] || T9[2].rows.find(w => w.id === id).l), a]; });
      const itcAll = r2(TAXC.reduce((t, k) => t + (acc['6A.' + k] || 0), 0)); if (itcAll) base['C12A.amt'] = itcAll;
      const sums = { '6A': credit, C5A: turnover ? x.turn : [], C12A: credit };
      const warn = (x.warn || []).slice();
      if ((acc['4A.txval'] || 0) < -0.005) warn.push('The credit notes to unregistered buyers of the year exceed the sales to them (4A is negative): check the credit notes');
      if (otherRates.size) warn.push('Supplies at ' + Array.from(otherRates).map(o => /RC/.test(String(o)) ? o : o + '%').join(', ') + ' are under "Other rates" of table 9 of GSTR-9C: the form names 5%, 12%, 18%, 28%, 3%, 0.25% and 0.10%');
      return { y, r, base, turnover, hsn17: x.hsn17, hsn18: x.hsn18, warn, count: x.count, work, sums, up: x.up || null, cl: null, lines };
    },

    // ------------------------------------------------------------ books kept elsewhere: a sheet uploaded
    // The template of the sheet, with sample rows dated in the year y (or by at(day, month), for a return period)
    template(y, at) {
      const d = at || ((dd, mm) => U.pad(dd) + '/' + U.pad(mm) + '/' + (mm < 4 ? y + 1 : y));
      return [UP_COLS.map(c => c[1]),
        ['Sale', 'INV-001', d(15, 6), 'Deccan Traders', '36AAACD1111A1ZQ', 'Telangana', '', '4823', 'Paper cups', 'NOS', '1000', '18', '100000', '', '', '18000', '', '', ''],
        ['Sale', 'INV-002', d(20, 9), 'Cash sale', '', '', '', '4823', 'Paper cups', 'NOS', '500', '5', '50000', '1250', '1250', '', '', '', ''],
        ['Sale', 'INV-003', d(2, 11), 'Overseas Buyer', '', '', 'Export without tax', '4823', 'Paper cups', 'NOS', '200', '0', '40000', '', '', '', '', '', ''],
        ['Credit note', 'CN-001', d(10, 7), 'Deccan Traders', '36AAACD1111A1ZQ', 'Telangana', '', '4823', 'Paper cups', 'NOS', '100', '18', '10000', '', '', '1800', '', '', ''],
        ['Purchase', 'PUR-001', d(2, 5), 'Paper Mills', '37ABCDE1234F1ZZ', '', '', '4802', 'Paper board', 'KGS', '100', '18', '40000', '3600', '3600', '', '', '', ''],
        ['Purchase', 'PUR-002', d(8, 5), 'Machine Works', '37ABCDE1234F1ZZ', '', 'Capital goods', '8441', 'Cup forming machine', 'NOS', '1', '18', '200000', '18000', '18000', '', '', '', ''],
        ['Debit note', 'DN-001', d(12, 5), 'Paper Mills', '37ABCDE1234F1ZZ', '', '', '4802', 'Paper board', 'KGS', '10', '18', '4000', '360', '360', '', '', '', ''],
        ['Expense', 'EXP-001', d(1, 8), 'Landlord', '37ABCDE1234F1ZZ', '', '', '9972', 'Rent of the shed', '', '', '18', '10000', '900', '900', '', '', '', 'Rent'],
        ['Expense', 'EXP-002', d(3, 8), 'Lorry owner', '', '', '', '9965', 'Freight inward', '', '', '5', '2000', '50', '50', '', '', 'Y', 'Freight']];
    },
    /* The rows of an uploaded sheet as lines of the year y: {lines, skipped (what was left out and why), outside (the
       rows of another year), error}. A heading is matched by its words, the columns may stand in any order; Type,
       Date and Taxable value must be there. Tax columns left empty on a line are worked out from its rate (central
       and state tax when the place of supply, or else the GSTIN, is the state of the company; integrated tax otherwise). */
    readSheet(rows, y, cl) { return this.readLines(rows, this.range(y), cl ? cl.gstin.slice(0, 2) : Biz.sellerStateCode()); },
    // The same for any stretch of time r = {from, to} (a return period, gst.js); seller is the state code of the taxpayer
    readLines(rows, r, seller) {
      const norm = (h) => String(h || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
      let at = -1, map = null;
      for (let i = 0; i < Math.min(rows.length, 15) && at < 0; i++) {
        const m = {}; rows[i].forEach((h, c) => { const n = norm(h); if (!n) return; const hit = UP_COLS.find(u => m[u[0]] === undefined && u[2].test(n)); if (hit) m[hit[0]] = c; });
        if (m.type !== undefined && m.date !== undefined && m.txval !== undefined) { at = i; map = m; }
      }
      if (at < 0) return { error: 'The sheet has no row of headings with Type, Date and Taxable value. Download the template to see the columns.', lines: [], skipped: [], outside: 0 };
      const lines = [], skipped = []; let outside = 0;
      const amt = (v) => { const s = String(v == null ? '' : v).trim(), neg = /^\(.*\)$/.test(s) || /(cr|-)$/i.test(s); const n = num(s.replace(/[()%]|cr$|dr$/gi, '')); return neg ? -Math.abs(n) : n; };
      rows.slice(at + 1).forEach((row, i) => {
        const cell = (k) => map[k] === undefined ? '' : String(row[map[k]] == null ? '' : row[map[k]]).trim(), n = at + 2 + i, ty = norm(cell('type'));
        if (!ty && !cell('date') && !cell('txval')) return;
        const t = /debit/.test(ty) && /sale|issued|customer|buyer/.test(ty) ? 'SD' : /credit/.test(ty) && /received|supplier|purchase/.test(ty) ? 'PR' : /debit|purchase return|return outward|^dn$/.test(ty) ? 'PR' : /credit|sales? return|return inward|^cn$/.test(ty) ? 'SR' : /purch|^pur$|inward/.test(ty) ? 'P' : /expen|^exp$/.test(ty) ? 'E' : /sale|invoice|outward|^inv$/.test(ty) ? 'S' : '';
        if (!t) { skipped.push('Row ' + n + ': type "' + cell('type') + '" is not Sale, Credit note, Debit note, Purchase or Expense'); return; }
        const date = U.sheetDate(cell('date')), ms = U.dateMs(date);
        if (!ms) { skipped.push('Row ' + n + ': the date "' + cell('date') + '" is not read (use dd/mm/yyyy)'); return; }
        if (ms < r.from || ms > r.to) { outside++; return; }
        const out = t === 'S' || t === 'SR' || t === 'SD', sv = norm(cell('st')), wop = /without|wop|lut|bond/.test(sv);
        const st = out ? (/sez/.test(sv) ? (wop ? 'SEZWOP' : 'SEZT') : /deemed/.test(sv) ? 'DE' : /export|zero/.test(sv) ? (wop ? 'EXPWOP' : 'EXPT') : /exempt/.test(sv) ? 'EXEMPT' : /nil/.test(sv) ? 'NIL' : /non gst|nongst|no supply/.test(sv) ? 'NONGST' : '')
          : /import/.test(sv) ? (/service/.test(sv) ? 'IMPS' : /capital/.test(sv) ? 'IMPCG' : 'IMPG') : /sez/.test(sv) ? 'IMPG' : /capital/.test(sv) ? 'CG' : /service/.test(sv) ? 'SVC' : '';
        const flip = t !== 'S' && t !== 'P' && t !== 'E', val = (k) => { const v = r2(amt(cell(k))); return flip ? Math.abs(v) : v; };
        const L = { t, date, txval: val('txval'), camt: val('camt'), samt: val('samt'), iamt: val('iamt'), csamt: val('csamt'), rt: Math.abs(amt(cell('rt'))) };
        const gstin = cell('gstin').toUpperCase(), rc = /^(y|yes|true|1|rcm|reverse charge)$/i.test(cell('rc')), notax = out && (rc || ['EXPWOP', 'SEZWOP', 'EXEMPT', 'NIL', 'NONGST'].includes(st));
        if (!L.txval && !taxOfLine(L)) { skipped.push('Row ' + n + ': no taxable value'); return; }
        // The place of supply of an outward line: the state named, else that of the GSTIN, else our own
        const code = U.stateCode(U.matchState(cell('pos'), gstinOk(gstin) ? gstin : '')) || seller;
        if (!cell('camt') && !cell('samt') && !cell('iamt') && L.rt > 0 && !notax) {
          const inter = code !== seller || ['EXPT', 'SEZT', 'IMPG', 'IMPCG', 'IMPS'].includes(st);
          if (inter) L.iamt = r2(L.txval * L.rt / 100); else L.camt = L.samt = r2(L.txval * L.rt / 200);
        } else if (!cell('rt') && L.txval > 0) L.rt = snapRate(taxOfLine(L) / L.txval * 100);
        const more = { no: cell('no'), party: cell('party'), gstin, st, hsn: cell('hsn'), desc: cell('desc'), uqc: cell('uqc').toUpperCase(), qty: r2(amt(cell('qty'))), rc, head: cell('head') || (t === 'E' ? cell('desc') : ''), pos: out && /^\d{2}$/.test(code) ? code : '' };
        // Kept small: what is empty is left out and comes back with fullLine
        Object.keys(more).forEach(k => { if (more[k]) L[k] = more[k]; }); ['camt', 'samt', 'iamt', 'csamt', 'rt'].forEach(k => { if (!L[k]) delete L[k]; });
        lines.push(L);
      });
      return { lines, skipped, outside };
    },
    // What the books of the year are, in words
    countText(B) {
      const n = (c, one) => c + ' ' + one + (c === 1 ? '' : 's'), c = B.count;
      return [n(c.invs, B.up ? 'sale' : 'invoice'), n(c.cns, 'credit note')].concat(c.sdns ? [n(c.sdns, 'debit note') + ' issued'] : [], [n(c.purchases, 'purchase'), n(c.expenses, 'expense'), n(c.dns, 'debit note') + (B.up ? ' to suppliers' : '')]).join(', ');
    },
    sourceText(B) { return B.cl && !B.up ? 'No books uploaded' : B.up ? 'Uploaded books: ' + (B.up.name || 'a sheet') + ' (' + B.up.lines.length + ' line' + (B.up.lines.length === 1 ? '' : 's') + ', uploaded on ' + (B.up.at || '') + ')' : 'The books of BlitzBook'; },
    // Upload books for the annual return of a year (of the company, or of a client)
    uploadDialog(y, done, cl) {
      const r = this.range(y);
      this.upload({ label: 'FY ' + r.label, forms: 'GSTR-9 and GSTR-9C', r, rangeText: U.fyRangeText(y, 4), cl, seller: cl ? cl.gstin.slice(0, 2) : Biz.sellerStateCode(), up: this.uploaded(y, cl), file: 'BlitzBook_GSTR9_books_template.csv',
        template: () => this.template(y), keep: (u) => this.setUploaded(y, u, cl), done });
    },
    /* Upload books, for whoever needs the books of a stretch of time (a year here, a return period in gst.js): what
       the sheet is to hold, the template, the file; the books uploaded before can be dropped. o = {label ('FY
       2025-26'), forms ('GSTR-9 and GSTR-9C'), r {from, to}, rangeText, cl (the client, if any), seller (its state
       code), up (the books in use now), file (the name of the template), template() its rows, keep(u) which keeps
       the uploaded books or, with nothing, drops them (false when it could not), done()}. */
    upload(o) {
      const up = o.up, cl = o.cl;
      const body = '<p>Books kept elsewhere (Tally, Busy, Excel ...)? Upload them as one sheet (.xlsx or .csv) and ' + esc(o.forms) + ' of <b>' + esc(o.label) + '</b> are worked out from it' + (cl ? ' for <b>' + esc(cl.name) + '</b> (' + esc(cl.gstin) + ')' : ' instead of the books of BlitzBook') + '. One line for every GST rate of every document:</p>' +
        '<div class="tablewrap"><table class="list"><thead><tr><th>Column</th><th>What it holds</th></tr></thead><tbody>' + [
          ['Type *', 'Sale, Credit note (a sales return), Debit note issued (to a customer), Purchase, Debit note (a purchase return) or Expense'],
          ['Document no, Date *, Party, GSTIN', 'The date as dd/mm/yyyy; rows dated outside ' + o.label + ' are left out. A sale to a valid GSTIN is B2B, any other is B2C'],
          ['Supply type', 'Empty for an ordinary supply. Sales: Export with tax, Export without tax, SEZ with tax, SEZ without tax, Deemed export, Exempt, Nil rated, Non-GST. Purchases: Capital goods, Input services, Import of goods, Import of capital goods, Import of services'],
          ['HSN / SAC, Description, UQC, Quantity', 'For the HSN summary'],
          ['GST rate %, Taxable value *', 'A sale at 0% with no supply type is nil rated'],
          ['Central tax, State / UT tax, Integrated tax, Cess', 'Left empty on a line, the tax is worked out from the rate: central and state tax when the place of supply (or else the GSTIN) is your own state, integrated tax otherwise'],
          ['Place of supply', 'The state or its code, for a sale to an unregistered buyer of another state; and wherever the tax columns are empty'],
          ['Reverse charge', 'Y on a purchase or expense on which you pay the tax, or on a sale on which the buyer pays it'],
          ['Expense head', 'Freight, Rent, Repairs, Bank charges ...: places an expense in table 14 of GSTR-9C']].map(x => '<tr><td class="left"><b>' + esc(x[0]) + '</b></td><td class="left" style="white-space:normal">' + esc(x[1]) + '</td></tr>').join('') + '</tbody></table></div>' +
        '<p class="hint" style="margin-top:10px">' + (up ? '<b>In use for ' + esc(o.label) + ':</b> ' + esc(up.name || 'a sheet') + ', ' + up.lines.length + ' lines, uploaded on ' + esc(up.at || '') + '. Another file replaces it. ' : '') + 'The uploaded books stay in this browser and nothing of them is added to the books of BlitzBook.</p>';
      UI.modal({ title: 'Upload books: ' + o.label, wide: true, focus: false, body, buttons: [{ label: 'Close', cls: 'outline' },
        { label: 'Template (CSV)', cls: 'outline', onClick: () => { UI.download(o.file, UI.csv(o.template()), 'text/csv'); UI.toast('Template downloaded: fill it in Excel and save it as .xlsx or .csv'); return false; } }]
        .concat(up ? [{ label: 'Remove the uploaded books', cls: 'red', onClick: () => { if (o.keep(null) === false) return false; UI.toast(cl ? 'The books uploaded for ' + o.label + ' are removed' : o.label + ' is worked out from the books of BlitzBook again'); o.done(); } }] : [],
          [{ label: 'Choose file', onClick: () => { this.uploadPick(o); } }]) });
    },
    uploadPick(o) {
      const i = document.createElement('input'); i.type = 'file'; i.accept = '.csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      i.onchange = async () => {
        const f = i.files[0]; if (!f) return;
        try {
          const buf = await f.arrayBuffer(), b = new Uint8Array(buf);
          if (b[0] === 0xD0 && b[1] === 0xCF) { UI.alert('Upload books', 'Old Excel (.xls) format is not supported. Save the file as .xlsx or .csv and try again.'); return; }
          this.uploadUse(o, b[0] === 0x50 && b[1] === 0x4B ? await U.xlsxRows(buf) : UI.parseCsv(new TextDecoder().decode(b)), f.name);
        } catch (e) { UI.alert('Upload failed', e.message); }
      };
      i.click();
    },
    // What was read from the file, to be agreed to before it takes the place of the books
    uploadUse(o, rows, name) {
      const got = this.readLines(rows, o.r, o.seller), cl = o.cl;
      if (got.error) return UI.alert('Upload books', got.error);
      const left = (got.outside ? ['<li>' + got.outside + ' row' + (got.outside === 1 ? '' : 's') + ' dated outside ' + esc(o.rangeText) + ': left out</li>'] : []).concat(got.skipped.slice(0, 12).map(x => '<li>' + esc(x) + '</li>'), got.skipped.length > 12 ? ['<li>and ' + (got.skipped.length - 12) + ' more rows left out</li>'] : []);
      if (!got.lines.length) return UI.modal({ title: 'Upload books: ' + o.label, body: '<p>No line of ' + esc(o.label) + ' was read from ' + esc(name) + '.</p>' + (left.length ? '<ul class="hint" style="margin:0 0 6px 18px;padding:0">' + left.join('') + '</ul>' : ''), buttons: [{ label: 'OK' }] });
      const by = (t) => got.lines.filter(L => L.t === t), tot = (t, k) => f2(by(t).reduce((s, L) => s + (k ? num(L[k]) : taxOfLine(L)), 0));
      UI.modal({ title: 'Upload books: ' + o.label, wide: true, body: '<p><b>' + esc(name) + '</b>: ' + got.lines.length + ' line' + (got.lines.length === 1 ? '' : 's') + ' of ' + esc(o.label) + '.</p>' +
        '<div class="tablewrap"><table class="list" id="a9UpSum"><thead><tr><th>Register</th><th class="num">Lines</th><th class="num">Taxable value</th><th class="num">Tax</th></tr></thead><tbody>' + Object.keys(REG).filter(t => by(t).length).map(t => '<tr><td class="left">' + esc(REG[t]) + '</td><td class="num">' + by(t).length + '</td><td class="num">' + tot(t, 'txval') + '</td><td class="num">' + tot(t) + '</td></tr>').join('') + '</tbody></table></div>' +
        (left.length ? '<ul class="hint" style="margin:10px 0 6px 18px;padding:0">' + left.join('') + '</ul>' : '') + '<p class="hint" style="margin-top:10px">' + esc(o.forms) + ' of ' + esc(o.label) + ' will be worked out from these lines' + (cl ? ' for ' + esc(cl.name) : '') + (o.up ? ', in place of the file uploaded before' : cl ? '' : ', not from the books of BlitzBook') + '.</p>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Use these books', cls: 'green', onClick: () => { if (o.keep({ name: String(name || '').slice(0, 80), at: U.today(), lines: got.lines }) === false) { UI.toast('The file could not be kept in this browser: its storage is full'); return false; } UI.toast(o.label + ' is worked out from ' + name, 4000, 'ok'); o.done(); } }] });
    },

    // ------------------------------------------------------------ what was typed
    // The figures typed for a year: with the Professionals record for the company, in this browser for a client
    saved(y, cl) { y = this.key(y, cl); const p = cl ? this.local() : Store.get('pro', null), all = p && typeof p === 'object' && p.gst9 && typeof p.gst9 === 'object' ? p.gst9 : {}, s = all[y] && typeof all[y] === 'object' ? all[y] : {}; return { o: Object.assign({}, s.o), r: Object.assign({}, s.r), audit: s.audit === 'Yes' ? 'Yes' : 'No' }; },
    save(y, rec, cl) {
      y = this.key(y, cl); const p = cl ? this.local() : Store.get('pro', null), doc = p && typeof p === 'object' ? p : Pro.blank(), all = Object.assign({}, doc.gst9);
      const o = {}; Object.keys(rec.o || {}).forEach(k => { if (rec.o[k] !== '' && rec.o[k] != null && isFinite(rec.o[k])) o[k] = r2(rec.o[k]); });
      const r = {}; Object.keys(rec.r || {}).forEach(k => { if (String(rec.r[k] || '').trim()) r[k] = String(rec.r[k]).trim(); });
      if (!Object.keys(o).length && !Object.keys(r).length && rec.audit !== 'Yes') delete all[y]; else all[y] = { o, r, audit: rec.audit === 'Yes' ? 'Yes' : 'No' };
      return cl ? Store.set('gst9local', Object.assign({}, doc, { gst9: all }), true) : Store.set('pro', Object.assign({}, doc, { gst9: all }));
    },

    // ------------------------------------------------------------ the arithmetic
    /* Every cell of both forms, in the order of the tables (a total reads only what stands above it, the statement
       reads the return): {value, def (what stands there when nothing is typed), typed, lock}. */
    compute(base, ovr) {
      const cells = {}, v = (id, c) => { const x = cells[id + '.' + c]; return x ? x.value : 0; };
      T9.concat(T9C).forEach(t => t.rows.forEach(row => {
        if (row.head) return;
        colsOf(t, row).forEach(col => {
          const k = row.id + '.' + col[0];
          if (col[2]) { cells[k] = { value: r2(col[2](v, row.id)), lock: true }; return; }
          const def = r2(row.f ? row.f(v, col[0], base) : num(base[k]));
          if (row.lock) { cells[k] = { value: def, lock: true }; return; }
          const typed = Object.prototype.hasOwnProperty.call(ovr, k) && isFinite(ovr[k]);
          cells[k] = { value: typed ? r2(ovr[k]) : def, def, typed };
        });
      }));
      return cells;
    },
    // What the figures say about the return: who has to file what, and where the two forms do not agree
    notes(B, cells) {
      const val = (k) => cells[k] ? cells[k].value : 0, out = [], turnover = val('5N.txval');
      out.push(turnover > this.LIMIT_9C ? 'Turnover of the year ' + f2(turnover) + ': above Rs 5 crore, so GSTR-9 and the self-certified GSTR-9C are both to be filed (the limits go by the aggregate turnover of the PAN, all GSTINs together).'
        : turnover > this.LIMIT_9 ? 'Turnover of the year ' + f2(turnover) + ': above Rs 2 crore, so GSTR-9 is to be filed; GSTR-9C only above Rs 5 crore (the limits go by the aggregate turnover of the PAN, all GSTINs together).'
        : 'Turnover of the year ' + f2(turnover) + ': up to Rs 2 crore GSTR-9 is optional, and GSTR-9C is not needed (the limits go by the aggregate turnover of the PAN, all GSTINs together).');
      return out;
    },
    // The differences the statement is made for: [label, amount]
    gaps(cells) {
      const val = (k) => cells[k] ? cells[k].value : 0, tax = (id) => TK.reduce((t, c) => t + val(id + '.' + c), 0);
      return [['Gross turnover (5R)', val('C5R.amt')], ['Taxable turnover (7G)', val('C7G.amt')], ['Tax paid (9R)', tax('C9R')], ['Input tax credit (12F)', val('C12F.amt')], ['Credit on expenses (14T)', val('C14T.elig')]];
    },

    // ------------------------------------------------------------ the forms as tables
    heads(t) { return (t.sr === false ? [] : ['Sr.']).concat(['Particulars'], t.cols.map(c => c[1])); },
    // The rows of a table as text: [[sr, label, v1, v2 ...], kind] ('' typed, 'total', 'grp')
    flat(t, cells) {
      return t.rows.map(row => {
        const lead = t.sr === false ? [row.l] : [row.head ? '' : srOf(row.id), row.l];
        if (row.head) return { c: lead.concat(t.cols.map(() => '')), kind: 'grp' };
        const mine = colsOf(t, row).map(c => c[0]);
        return { c: lead.concat(t.cols.map(c => mine.includes(c[0]) ? f2(cells[row.id + '.' + c[0]].value) : '')), kind: row.lock ? 'total' : '' };
      });
    },
    hsnHeads: ['HSN / SAC', 'Description', 'UQC', 'Total quantity', 'Rate %', 'Taxable value', 'Central tax', 'State / UT tax', 'Integrated tax'],
    hsnRows(list) { return list.map(h => [h.hsn_sc || '(none)', h.desc, h.uqc, h.uqc === 'NA' ? '' : f2(h.qty), String(h.rt), f2(h.txval), f2(h.camt), f2(h.samt), f2(h.iamt)]); },
    basics(B, rec, co) { return [['Financial year', B.r.label], ['GSTIN', String(co.gstin || '').toUpperCase()], ['Legal name', co.name || ''], ['Trade name (if any)', co.tradeName || co.name || ''], ['Books', this.sourceText(B)]]; },
    /* The workings of one form, for the Excel file: under every row the books fill, the lines that make it up (a line
       that comes off carries a minus) and their total, which is the figure of the books; where the form holds a
       figure typed over it, that figure follows. [{title, heads, rows: [{c, kind}]}] */
    workings(tab, B, cells) {
      const out = [], amts = (a, s) => AK.map(k => f2(s * num(a[k]))).concat([f2(s * taxOfLine(a))]), AT = { txval: 7, val: 7, camt: 8, samt: 9, iamt: 10, csamt: 11, itc: 12 };
      FORMS[tab].tables.forEach(t => t.rows.forEach(row => {
        if (row.head) return;
        const w = B.work[row.id] || [], sm = B.sums[row.id] || [];
        if (!w.length && !sm.length) return;
        const rows = [], tot = { txval: 0, camt: 0, samt: 0, iamt: 0, csamt: 0 };
        sm.forEach(x => { AK.forEach(k => { tot[k] = r2(tot[k] + num(x[1][k])); }); rows.push({ c: [x[0], '', '', '', '', '', ''].concat(amts(x[1], 1)), kind: '' }); });
        w.forEach(x => { const L = x[0], s = x[1]; AK.forEach(k => { tot[k] = r2(tot[k] + s * num(L[k])); }); rows.push({ c: [REG[L.t] + (L.st ? ' (' + ST_NAME[L.st] + ')' : '') + (L.rc ? ' (reverse charge)' : ''), L.no, L.date, L.party, L.gstin, L.hsn, String(L.rt)].concat(amts(L, s)), kind: '' }); });
        rows.push({ c: ['Total of the books', '', '', '', '', '', ''].concat(amts(tot, 1)), kind: 'total' });
        const mine = colsOf(t, row).filter(c => !c[2]), typed = !row.lock && mine.some(c => cells[row.id + '.' + c[0]].typed);
        if (typed) { const c = ['In the form (typed over the books)', '', '', '', '', '', '', '', '', '', '', '', '']; mine.forEach(col => { const at = col[0] === 'amt' ? (row.id === 'C12A' ? 12 : 7) : AT[col[0]]; if (at) c[at] = f2(cells[row.id + '.' + col[0]].value); }); rows.push({ c, kind: 'total' }); }
        out.push({ title: 'Working of ' + t.no + srOf(row.id) + ': ' + (WLABEL[row.id] || row.l), heads: WHEADS, rows });
      }));
      return out;
    },
    // Everything of one form, for the Excel file: [{title, heads, rows: [{c, kind}], text}]
    blocks(tab, B, cells, rec) {
      const F = FORMS[tab], out = [];
      F.tables.forEach(t => {
        out.push({ title: t.no + '. ' + t.title, heads: this.heads(t), rows: this.flat(t, cells) });
        if (t.reason) out.push({ title: t.reason[0] + '. ' + t.reason[1], text: String(rec.r[t.reason[0]] || '').trim() || 'None' });
        if (tab === 'gstr9' && t.no === '16') { out.push({ title: '17. HSN wise summary of outward supplies', heads: this.hsnHeads, rows: this.hsnRows(B.hsn17).map(c => ({ c, kind: '' })) }); out.push({ title: '18. HSN wise summary of inward supplies', heads: this.hsnHeads, rows: this.hsnRows(B.hsn18).map(c => ({ c, kind: '' })) }); }
      });
      return out;
    },
    /* The Excel file as rows: the form (heads, rows) and its workings (work), each row as wide as its sheet. A row
       that is a title, a heading or a total carries b (bold in the file). */
    xlsRows(tab, B, cells, rec, co) {
      const lay = (blocks, first) => {
        const w = Math.max.apply(null, blocks.map(b => b.heads ? b.heads.length : 2)), pad = (r, b) => { const o = r.concat(Array(Math.max(0, w - r.length)).fill('')); if (b) o.b = true; return o; }, rows = first.map(r => pad(r));
        blocks.forEach(b => { if (rows.length) rows.push(pad([])); rows.push(pad([b.title], true)); if (b.text != null) rows.push(pad([b.text])); else { rows.push(pad(b.heads, true)); b.rows.forEach(r => rows.push(pad(r.c, r.kind === 'total' || r.kind === 'grp'))); if (!b.rows.length) rows.push(pad(['Nothing in the books of the year'])); } });
        return { rows, pad };
      };
      const form = lay(this.blocks(tab, B, cells, rec), this.basics(B, rec, co).concat(tab === 'gstr9c' ? [['Are you liable to audit under any Act?', rec.audit]] : []));
      const wk = this.workings(tab, B, cells), work = lay([{ title: 'WORKINGS: the documents behind the figures of the books (' + this.sourceText(B) + ')', text: wk.length ? 'Every row of ' + FORMS[tab].name + ' that the books fill, with the lines that make it up. A line that comes off the row carries a minus. Boxes that are typed from the GST portal have no working.' : 'No figure of this form comes from the books.' }].concat(wk), []);
      return { heads: form.pad(['FORM ' + FORMS[tab].name + ' - ' + FORMS[tab].long.replace(/ \(.*/, '')], true), rows: form.rows, work: work.rows };
    },
    /* An Excel .xlsx file of several sheets ([{name, rows, widths}]) as bytes, written without a library: the parts
       of the workbook stored in a zip. An amount ("1,00,000.00") goes in as a number, so the sheet can be added up. */
    xlsxFile(sheets) {
      const x = (t) => String(t == null ? '' : t).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      const col = (n) => { let c = ''; for (n++; n > 0; n = Math.floor((n - 1) / 26)) c = String.fromCharCode(65 + (n - 1) % 26) + c; return c; };
      const sheet = (sh) => '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
        (sh.widths ? '<cols>' + sh.widths.map((w, i) => '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>').join('') + '</cols>' : '') + '<sheetData>' +
        sh.rows.map((row, r) => '<row r="' + (r + 1) + '">' + row.map((v, c) => { const t = String(v == null ? '' : v); if (t === '') return ''; const ref = col(c) + (r + 1);
          return /^-?\d[\d,]*\.\d{2}$/.test(t) ? '<c r="' + ref + '" s="' + (row.b ? 3 : 1) + '"><v>' + t.replace(/,/g, '') + '</v></c>' : '<c r="' + ref + '" t="inlineStr"' + (row.b ? ' s="2"' : '') + '><is><t xml:space="preserve">' + x(t) + '</t></is></c>'; }).join('') + '</row>').join('') + '</sheetData></worksheet>';
      const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', ct = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
      const files = [['[Content_Types].xml', head + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="' + ct + 'sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="' + ct + 'styles+xml"/>' + sheets.map((sh, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="' + ct + 'worksheet+xml"/>').join('') + '</Types>'],
        ['_rels/.rels', head + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="' + rel + '/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
        ['xl/workbook.xml', head + '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="' + rel + '"><sheets>' + sheets.map((sh, i) => '<sheet name="' + x(String(sh.name).replace(/[\\/?*:[\]]/g, ' ').slice(0, 31)) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join('') + '</sheets></workbook>'],
        ['xl/_rels/workbook.xml.rels', head + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + sheets.map((sh, i) => '<Relationship Id="rId' + (i + 1) + '" Type="' + rel + '/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join('') + '<Relationship Id="rId' + (sheets.length + 1) + '" Type="' + rel + '/styles" Target="styles.xml"/></Relationships>'],
        // 0 text, 1 an amount, 2 bold, 3 a bold amount
        ['xl/styles.xml', head + '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
          '<cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="164" fontId="1" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>']]
        .concat(sheets.map((sh, i) => ['xl/worksheets/sheet' + (i + 1) + '.xml', sheet(sh)]));
      // The zip: every part stored as it is (no compression), then the directory
      const enc = new TextEncoder(), crcT = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; }
      const crc = (b) => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = crcT[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
      const parts = files.map(fl => { const name = enc.encode(fl[0]), data = enc.encode(fl[1]); return { name, data, crc: crc(data) }; });
      const size = parts.reduce((t, p) => t + 30 + p.name.length + p.data.length + 46 + p.name.length, 22), out = new Uint8Array(size), dv = new DataView(out.buffer);
      let at = 0; const u16 = (v) => { dv.setUint16(at, v, true); at += 2; }, u32 = (v) => { dv.setUint32(at, v, true); at += 4; }, put = (b) => { out.set(b, at); at += b.length; };
      parts.forEach(p => { p.at = at; u32(0x04034b50); u16(20); u16(0x0800); u16(0); u16(0); u16(0x21); u32(p.crc); u32(p.data.length); u32(p.data.length); u16(p.name.length); u16(0); put(p.name); put(p.data); });
      const dir = at;
      parts.forEach(p => { u32(0x02014b50); u16(20); u16(20); u16(0x0800); u16(0); u16(0); u16(0x21); u32(p.crc); u32(p.data.length); u32(p.data.length); u16(p.name.length); u16(0); u16(0); u16(0); u16(0); u32(0); u32(p.at); put(p.name); });
      const end = at; u32(0x06054b50); u16(0); u16(0); u16(parts.length); u16(parts.length); u32(end - dir); u32(dir); u16(0);
      return out;
    },
    // Export Excel: the form on the first sheet, its workings on the second (inside the iPhone app, one .xls sheet with both)
    exportXls(tab, B, cells, rec, co) {
      const F = FORMS[tab], x = this.xlsRows(tab, B, cells, rec, co), tag = F.name.replace('-', '') + '_' + String(co.gstin || '').toUpperCase() + '_FY' + B.r.label.replace('-', '_');
      if (global.Native && Native.ios) { const w = Math.max(x.heads.length, x.work[0].length), pad = (r) => r.concat(Array(w - r.length).fill('')); return UI.xls(tag, pad(x.heads), x.rows.concat([[]], x.work).map(pad)); }
      const wide = (n, first) => first.concat(Array(Math.max(0, n - first.length)).fill(16));
      UI.download('BlitzBook_' + tag + '_' + U.stamp() + '.xlsx', this.xlsxFile([{ name: F.name, rows: [x.heads].concat(x.rows), widths: wide(x.heads.length, [10, 70]) }, { name: 'Workings', rows: x.work, widths: wide(x.work[0].length, [34, 14, 12, 30, 18, 11, 8]) }]), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      UI.toast('Excel file downloaded: ' + F.name + ' and its Workings sheet', 4000, 'ok');
    },
    /* The same form as a JSON file, for another program to read: the taxpayer, then every table by its number, a row
       by its letter, the amounts by the names the GST files use (txval, camt, samt, iamt, csamt). It is BlitzBook's
       own layout, not the file of the GST portal's offline tool (that one starts from a file the portal itself
       hands out for the GSTIN and the year). */
    json(tab, B, cells, rec, co) {
      const F = FORMS[tab], out = { form: F.name, gstin: String(co.gstin || '').toUpperCase(), fy: B.r.label, fp: '03' + (B.y + 1), legal_name: co.name || '', trade_name: co.tradeName || co.name || '', source: 'BlitzBook', generated: U.today(), amounts_in: 'INR' };
      if (tab === 'gstr9c') out.liable_to_audit = rec.audit;
      out.tables = {};
      F.tables.forEach(t => {
        const rows = {};
        t.rows.forEach(row => { if (row.head) return; const o = { label: row.l }; colsOf(t, row).forEach(c => { o[c[0]] = cells[row.id + '.' + c[0]].value; }); if (!row.lock && colsOf(t, row).some(c => cells[row.id + '.' + c[0]].typed)) o.typed = true; rows[t.sr === false ? row.id.replace(/^C/, '') : (srOf(row.id) || row.id)] = o; });
        out.tables[t.no] = { title: t.title, rows };
        if (t.reason) out.tables[t.reason[0]] = { title: t.reason[1], reasons: String(rec.r[t.reason[0]] || '').split('\n').map(x => x.trim()).filter(Boolean) };
      });
      if (tab === 'gstr9') { const hsn = (list) => list.map(h => ({ hsn_sc: h.hsn_sc, desc: h.desc, uqc: h.uqc, qty: h.uqc === 'NA' ? 0 : h.qty, rt: h.rt, txval: h.txval, camt: h.camt, samt: h.samt, iamt: h.iamt, csamt: 0 })); out.tables['17'] = { title: 'HSN wise summary of outward supplies', items: hsn(B.hsn17) }; out.tables['18'] = { title: 'HSN wise summary of inward supplies', items: hsn(B.hsn18) }; }
      return out;
    },

    // ------------------------------------------------------------ the screen
    tableHtml(t, cells) {
      const cell = (row, col) => {
        const k = row.id + '.' + col[0], x = cells[k];
        if (x.lock) return '<td class="num" data-v="' + k + '"><b>' + f2(x.value) + '</b></td>';
        return '<td class="num"><input data-c="' + k + '" type="number" step="any" inputmode="decimal" class="' + (x.typed ? 'ovr' : '') + '" value="' + (x.value ? x.value : '') + '" placeholder="0" title="' + esc(col[1]) + '" aria-label="' + esc(srOf(row.id) + ' ' + col[1]) + '"></td>';
      };
      const n = t.cols.length + (t.sr === false ? 1 : 2);
      return '<table class="list stmt prt a9t' + (t.sr === false ? ' nosr' : '') + '"><thead><tr>' + this.heads(t).map((h, i) => '<th' + (i >= (t.sr === false ? 1 : 2) ? ' class="num"' : '') + '>' + esc(h) + '</th>').join('') + '</tr></thead><tbody>' +
        t.rows.map(row => {
          if (row.head) return '<tr class="grp"><td class="left" colspan="' + n + '"><b>' + esc(row.l) + '</b></td></tr>';
          const mine = colsOf(t, row).map(c => c[0]);
          return '<tr' + (row.lock ? ' class="total"' : '') + '>' + (t.sr === false ? '' : '<td class="left">' + esc(srOf(row.id)) + '</td>') + '<td class="left">' + esc(row.l) + '</td>' + t.cols.map(c => mine.includes(c[0]) ? cell(row, c) : '<td class="num muted"></td>').join('') + '</tr>';
        }).join('') + '</tbody></table>';
    },
    hsnHtml(list, none) {
      return list.length ? '<table class="list stmt prt"><thead><tr>' + this.hsnHeads.map((h, i) => '<th' + (i >= 3 ? ' class="num"' : '') + '>' + esc(h) + '</th>').join('') + '</tr></thead><tbody>' + this.hsnRows(list).map(r => '<tr>' + r.map((x, i) => '<td class="' + (i >= 3 ? 'num' : 'left') + '">' + esc(x) + '</td>').join('') + '</tr>').join('') + '</tbody></table>' : '<div class="empty">' + esc(none) + '</div>';
    },
    screen(p) {
      const tab = p.tab === 'gstr9c' ? 'gstr9c' : 'gstr9', F = FORMS[tab], access = Pro.access(), full = access === 'full', own = Store.company(), cl = this.client(p.cl), co = cl ? { gstin: cl.gstin, name: cl.name, tradeName: cl.trade || cl.name } : own, clId = cl ? cl.id : undefined;
      const head = (extra) => App.header('Professionals: ' + F.name, extra || '');
      // What the role may do here (Companies, the rights of Professionals): the tabs it sees, and whether this one is saved
      const sees = (t) => Companies.proSees(t), write = Companies.proWrites(tab), report = ['project', 'profit'].find(sees);
      const strip = '<div class="btnrow" id="a9Tabs" style="margin:0 0 10px;flex-wrap:wrap">' + (sees('gstr9') ? '<button class="btn sm ' + (tab === 'gstr9' ? '' : 'outline') + '" data-tab="gstr9">GSTR-9 Annual return</button>' : '') + (sees('gstr9c') ? '<button class="btn sm ' + (tab === 'gstr9c' ? '' : 'outline') + '" data-tab="gstr9c">GSTR-9C Reconciliation</button>' : '') + (report ? '<button class="btn sm outline" data-tab="project">Project report</button>' : '') + '</div>' + (write ? '' : '<div class="card white" id="a9ReadOnly"><div class="bd"><div class="hint" style="margin:0"><b>Read only.</b> Your role here (' + esc(Companies.roleLabel()) + ') opens this tab; nothing in it is changed or saved.</div></div></div>');
      const wireStrip = (root) => $$('#a9Tabs [data-tab]', root).forEach(b => b.onclick = () => App.go('pro', b.dataset.tab === 'project' ? { tab: report } : { tab: b.dataset.tab, fy: p.fy, cl: clId }));
      // Whose return: the company that is open, or a client of the practice with books of its own
      const who = '<select id="a9Who" style="min-height:36px;width:auto;max-width:280px" title="Whose return: this company, or a client whose books you upload">' + [['', (own.name || 'This company') + ' (this company)']].concat(this.clients().map(c => [c.id, 'Client: ' + c.name + ' - ' + c.gstin]), write ? [['+', '+ New client ...']] : []).map(o => '<option value="' + esc(o[0]) + '"' + (o[0] === (clId || '') ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>';
      const wireWho = () => { $('#a9Who').onchange = (e) => { const v = e.target.value; if (v !== '+') return App.go('pro', { tab, fy: p.fy, cl: v || undefined }); e.target.value = clId || ''; this.clientDialog(null, (c) => App.go('pro', { tab, fy: p.fy, cl: c ? c.id : undefined })); }; };
      if (access === 'none') { const root = App.view(head() + '<div class="card white"><div class="bd gstlock"><div class="big">' + icon('lock') + '</div><div><h3>Professional licence required</h3><p class="muted">The GST annual return (GSTR-9) and its reconciliation statement (GSTR-9C) come with the Professional licence. Ask the owner or an admin to assign you one under Company &gt; Licences.</p></div></div></div>'); App.wireBack(root); return; }
      const gstin = String(co.gstin || '').trim().toUpperCase(), okGstin = gstin.length === 15 && U.knownTaxId(gstin);
      if (!cl && (!U.isIndia() || co.gstType !== 'Regular' || !okGstin)) {
        const root = App.view(head('<div class="btnrow" style="margin:0">' + who + '</div>') + strip + '<div class="card white"><div class="bd"><p>GSTR-9 and GSTR-9C are the annual return and the reconciliation statement of a <b>regular</b> GST registration in India. ' + (!U.isIndia() ? 'This company is not set to India.' : co.gstType === 'Composition' ? 'This company is a composition dealer, which files GSTR-4 for the year instead.' : !okGstin ? 'Enter a valid GSTIN under Company Profile first.' : 'This company is not registered under GST.') + '</p><p class="muted" id="a9ForClient" style="margin-bottom:0">Preparing the return of a client? Choose the client above, or <b>+ New client</b>, and upload its books: nothing of this company is needed for that.</p></div></div>');
        App.wireBack(root); wireStrip(root); wireWho(); return;
      }
      const years = this.years(), y = years.includes(parseInt(p.fy, 10)) ? parseInt(p.fy, 10) : cl ? years[1] : this.defaultYear(), B = this.books(y, cl), rec = this.saved(y, cl);
      let cells = this.compute(B.base, rec.o);
      const picker = UI.select('a9Fy', years.map(x => [x, 'FY ' + this.range(x).label]), y, { attrs: ' style="min-height:36px;width:auto"' });
      const n = (c, one) => c + ' ' + one + (c === 1 ? '' : 's'), again = () => App.go('pro', { tab, fy: y, cl: clId });
      const gapsHtml = () => this.gaps(cells).map(g => '<span class="pill ' + (Math.abs(g[1]) < 0.5 ? 'ok' : 'warn') + '" style="margin:0 6px 6px 0">' + esc(g[0]) + ': ' + (Math.abs(g[1]) < 0.5 ? 'agrees' : f2(g[1])) + '</span>').join('');
      const body = F.tables.map(t => '<div class="section-title" style="margin-top:16px">' + esc(t.no + '. ' + t.title) + '</div><div class="tablewrap gs">' + this.tableHtml(t, cells) + '</div>' +
        (t.reason ? '<div class="field span" style="margin-top:8px"><label>' + esc(t.reason[0] + '. ' + t.reason[1]) + ' (a reason a line)</label><textarea data-r="' + t.reason[0] + '" placeholder="e.g. Reason 1: ...">' + esc(rec.r[t.reason[0]] || '') + '</textarea></div>' : '') +
        (tab === 'gstr9' && t.no === '16' ? '<div class="section-title" style="margin-top:16px">17. HSN wise summary of outward supplies <span class="small muted">' + (B.up ? 'from the sale lines of the uploaded books (before credit notes)' : 'from the invoices of the year, as GSTR-1 has them (before credit notes)') + '</span></div><div class="tablewrap gs" id="a9Hsn17">' + this.hsnHtml(B.hsn17, B.up ? 'No sales in the uploaded books.' : 'No invoices in the books of the year.') + '</div>' +
          '<div class="section-title" style="margin-top:16px">18. HSN wise summary of inward supplies <span class="small muted">' + (B.up ? 'from the purchase lines of the uploaded books, and the expenses that carry an HSN / SAC' : 'from the lines of the purchases of the year (expenses carry no HSN)') + '</span></div><div class="tablewrap gs" id="a9Hsn18">' + this.hsnHtml(B.hsn18, 'No purchases in the books of the year.') + '</div>' : '')).join('');
      const root = App.view(head('<div class="btnrow" style="margin:0;flex-wrap:wrap;justify-content:flex-end">' + who + (cl ? '<button class="btn sm outline" id="a9Cl" title="The name and GSTIN of the client; delete the client">Edit client</button>' : '') + picker + '<button class="btn sm outline" id="a9Up" title="' + (cl ? 'The books of the client for this year, as a sheet (.xlsx or .csv)' : 'Books kept elsewhere: work the year out from a sheet (.xlsx or .csv) instead of the books of BlitzBook') + '">Upload books</button><button class="btn sm outline" id="a9Reset" title="Drops every figure typed for this year, in both forms: the books alone again">Back to the books</button><button class="btn sm green" id="a9Xls"' + (full ? '' : ' disabled') + ' title="Two sheets: the form, and Workings with the documents behind every figure of the books">Export Excel</button><button class="btn sm blue" id="a9Json"' + (full ? '' : ' disabled') + ' title="The form as a data file, in BlitzBook\'s own layout (not the file of the GST portal\'s offline tool)">JSON</button></div>') + strip +
        (full ? '' : '<div class="card white" id="a9Preview"><div class="bd"><div class="hint" style="margin:0"><b>Preview.</b> Everything is worked out and shown, but the forms are not exported or copied without a Professional licence (Rs ' + Lic.kind('pro').month + ' a user a month, Rs ' + U.indianNumber(Lic.kind('pro').year).replace(/\.00$/, '') + ' a year). <button class="link" id="a9Buy">Buy it under Company &gt; Licences</button>.</div></div></div>') +
        '<div class="hint" style="margin-bottom:10px"><b>' + esc(F.long) + '</b> for <b>FY ' + esc(B.r.label) + '</b> (' + esc(U.fyRangeText(y, 4)) + '), ' + (cl ? 'client <b>' + esc(cl.name) + '</b>, ' : '') + 'GSTIN ' + esc(gstin) + ', from ' + (B.up ? 'the <b>uploaded books</b>' : cl ? 'the books to be uploaded' : 'the books') + ': ' + esc(this.countText(B)) + '. ' +
          (tab === 'gstr9' ? 'The boxes hold what the books give; what only the GST portal knows (the credit of GSTR-2B in 8A, the tax paid in cash and through credit in 9, amendments, demands, refunds, late fee) is typed.' : 'The turnover and the credit of the books are set against the annual return of the other tab: type the figures of the audited statements, and those of the returns as they were filed where they differ, and the difference shows with room for its reasons.') +
          ' A figure typed over is marked and kept at once; emptied, the box goes back to the books. Nothing is filed from here: the figures are entered on the GST portal by the taxpayer.</div>' +
        (B.up ? '<div class="card white" id="a9Src"><div class="bd"><div class="hint" style="margin:0"><b>Uploaded books in use.</b> ' + esc(this.sourceText(B).replace(/^Uploaded books: /, '')) + '. ' + (cl ? 'Both forms of ' + esc(cl.name) + ' are worked out from it.' : 'The books of BlitzBook are not read for this year, in either form.') + ' <button class="link" id="a9Own">' + (cl ? 'Remove the uploaded books' : 'Go back to the books of BlitzBook') + '</button></div></div></div>'
          : cl ? '<div class="card white" id="a9NoBooks"><div class="bd"><p style="margin-top:0"><b>No books yet for ' + esc(cl.name) + ', FY ' + esc(B.r.label) + '.</b> Upload the books of the year as one sheet (sales, credit and debit notes, purchases, expenses) and GSTR-9 and GSTR-9C are worked out from them. Nothing of ' + esc(own.name || 'the company that is open') + ' is read for a client.</p><button class="btn green" id="a9Up2">Upload books</button></div></div>' : '') +
        '<div class="card white"><div class="bd"><div id="a9Notes">' + this.notes(B, cells).map(x => '<div>' + esc(x) + '</div>').join('') + '</div><div id="a9Gaps" style="margin-top:8px">' + gapsHtml() + '</div>' +
          (tab === 'gstr9c' ? '<div class="grid2" style="margin-top:8px">' + UI.field('Are you liable to audit under any Act?', UI.select('a9Audit', ['No', 'Yes'], rec.audit)) + '</div>' : '') + '</div></div>' +
        (B.warn.length ? '<div class="card white"><div class="hd">Check in the books</div><div class="bd"><ul style="margin:0 0 0 18px;padding:0;line-height:1.7">' + B.warn.map(w => '<li>' + esc(w) + '</li>').join('') + '</ul></div></div>' : '') +
        '<div id="a9Body" class="a9' + (full ? '' : ' nocopy') + '">' + body + '</div>');
      App.wireBack(root); wireStrip(root);
      $('#a9Fy').onchange = (e) => App.go('pro', { tab, fy: e.target.value, cl: clId }); wireWho();
      if ($('#a9Cl')) $('#a9Cl').onclick = () => this.clientDialog(cl, (c) => App.go('pro', { tab, fy: y, cl: c ? c.id : undefined }));
      if ($('#a9Up2')) $('#a9Up2').onclick = () => this.uploadDialog(y, again, cl);
      if ($('#a9Buy')) $('#a9Buy').onclick = () => App.go('licences');
      $('#a9Up').onclick = () => this.uploadDialog(y, again, cl);
      if ($('#a9Own')) $('#a9Own').onclick = () => UI.confirm(cl ? 'Uploaded books' : 'Books of BlitzBook', 'Remove the books uploaded for FY ' + B.r.label + ' (' + (B.up.name || 'a sheet') + ')' + (cl ? ' of ' + cl.name + '?' : ' and work the year out from the books of BlitzBook again?') + ' The figures typed stay.', () => { if (this.setUploaded(y, null, cl) === false) return; again(); }, 'Remove them');
      const box = $('#a9Body');
      // (Back to the books drops the figures of both forms: it needs the right to change both)
      if (!write) $$('#a9Body input, #a9Body textarea, #a9Audit, #a9Up, #a9Up2, #a9Own, #a9Cl', root).forEach(x => { x.disabled = true; });
      $('#a9Reset').disabled = !(Companies.proWrites('gstr9') && Companies.proWrites('gstr9c'));
      // A figure typed: the totals, the other form's figures and the differences follow; kept when the box is left
      const paint = (skip) => {
        cells = this.compute(B.base, rec.o);
        $$('[data-v]', box).forEach(td => { td.innerHTML = '<b>' + f2(cells[td.dataset.v].value) + '</b>'; });
        $$('input[data-c]', box).forEach(inp => { const x = cells[inp.dataset.c]; inp.classList.toggle('ovr', !!x.typed); if (inp !== skip && !x.typed) inp.value = x.value ? x.value : ''; });
        $('#a9Notes').innerHTML = this.notes(B, cells).map(x => '<div>' + esc(x) + '</div>').join(''); $('#a9Gaps').innerHTML = gapsHtml();
      };
      const keep = () => this.save(y, rec, cl);
      $$('input[data-c]', box).forEach(inp => {
        inp.addEventListener('input', () => { const k = inp.dataset.c, s = String(inp.value).trim(); if (s === '' || !isFinite(Number(s))) delete rec.o[k]; else rec.o[k] = Number(s); paint(inp); });
        inp.addEventListener('change', () => { paint(null); keep(); });
      });
      $$('textarea[data-r]', box).forEach(ta => ta.addEventListener('change', () => { rec.r[ta.dataset.r] = String(ta.value).replace(/\r/g, '').split('\n').map(x => x.trim()).filter(Boolean).join('\n'); keep(); }));
      if ($('#a9Audit')) $('#a9Audit').onchange = (e) => { rec.audit = e.target.value === 'Yes' ? 'Yes' : 'No'; keep(); };
      $('#a9Reset').onclick = () => {
        if (!Object.keys(rec.o).length) return UI.toast('Nothing is typed over for FY ' + B.r.label + ': the figures are those of the books');
        UI.confirm('Back to the books', 'Drop the ' + n(Object.keys(rec.o).length, 'figure') + ' typed for FY ' + B.r.label + ' (GSTR-9 and GSTR-9C together)? The reasons written are kept.', () => { rec.o = {}; if (keep() === false) return; UI.toast('FY ' + B.r.label + ' is worked out from the books alone again'); again(); }, 'Drop them');
      };
      // Preview: nothing leaves the screen (the boxes are still typed in)
      if (!full) { ['copy', 'cut', 'contextmenu', 'selectstart', 'dragstart'].forEach(ev => box.addEventListener(ev, (e) => { if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return; e.preventDefault(); if (ev === 'copy' || ev === 'cut') UI.toast('Copying needs a Professional licence'); })); return; }
      $('#a9Xls').onclick = () => this.exportXls(tab, B, cells, rec, co);
      $('#a9Json').onclick = () => { UI.download(F.name.replace('-', '') + '_' + gstin + '_FY' + B.r.label + '.json', JSON.stringify(this.json(tab, B, cells, rec, co), null, 2), 'application/json'); UI.toast(F.name + ' JSON for FY ' + B.r.label + ' downloaded', 4000, 'ok'); };
    }
  };
  Annual.fullLine = fullLine; Annual.FORMS = FORMS;   // (the tables of the two forms: the Training group practises them, training.js)
  global.Annual = Annual;
})(window);
