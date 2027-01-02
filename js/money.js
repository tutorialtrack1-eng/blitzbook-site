/* BlitzBook web portal - Receipts and Payments. Money received (from a customer against an invoice, or any other
   income) and money paid (to a supplier against a purchase, or any other outgoing) are kept as journal vouchers
   with a few extra details: a receipt is Dr Cash / Bank, Cr party; a payment is Dr party, Cr Cash / Bank. So the
   balance sheet, the party balances, the journal screen and the Android app all see them. A bank statement
   (CSV or Excel) can be uploaded and its lines turned into receipts and payments in one go. */
(function (global) {
  'use strict';
  const { esc, num, money } = U;
  const { listTable, td } = Ledger;
  const MODES = ['Cash', 'Bank Transfer', 'UPI', 'Cheque', 'Card'];
  const KIND = {
    receipt: { label: 'Receipt', prefix: 'RCT', party: 'Received from', cash: 'Received in', against: 'Against invoice', bills: 'invoices', bill: 'Invoice', done: 'received', pill: 'ok' },
    payment: { label: 'Payment', prefix: 'PMT', party: 'Paid to', cash: 'Paid from', against: 'Against purchase / bill', bills: 'purchase bills', bill: 'Bill', done: 'paid', pill: 'warn' }
  };
  const vouchers = () => Store.list('journal').filter(j => j.vtype === 'receipt' || j.vtype === 'payment');
  function nextNo(kind) {
    const p = KIND[kind].prefix; let max = 0;
    Store.all('journal').forEach(j => { const m = new RegExp('^' + p + '-(\\d+)$').exec(j.no || ''); if (m) max = Math.max(max, +m[1]); });
    return p + '-' + String(max + 1).padStart(4, '0');
  }
  // Cash goes to the cash book; everything else to the bank book: the main account ('Bank'), or the one named
  const cashAccount = (mode, bank) => mode === 'Cash' ? 'Cash' : (String(bank || '').trim() || 'Bank');
  // What a voucher settles on the party's account: the money that moved and the TDS held back from it
  const amountOf = (v) => v.lines.filter(l => l.side === 'Dr').reduce((s, l) => s + num(l.amount), 0);
  const lower = (s) => String(s || '').trim().toLowerCase();
  /* TDS (India). A customer who deducts tax at source pays an invoice short by the TDS: the receipt is
     Dr Cash / Bank (what came in), Dr TDS Receivable (what was held back), Cr party (both), so the invoice is cleared
     in full and the tax waits as an asset until it is set off against income tax (Form 26AS). A payment the company
     itself deducts TDS from is Dr party (both), Cr Cash / Bank (what went out), Cr TDS Payable (what is owed to the
     government until it is deposited). The voucher keeps the working as tds: { section, rate, base, amount }. */
  const TDS_RECV = 'TDS Receivable', TDS_PAY = 'TDS Payable';
  const tdsOf = (v) => !v || (v.vtype !== 'receipt' && v.vtype !== 'payment') ? 0 : U.round2((v.lines || []).filter(l => v.vtype === 'receipt' ? l.side === 'Dr' && lower(l.account) === lower(TDS_RECV) : l.side !== 'Dr' && lower(l.account) === lower(TDS_PAY)).reduce((s, l) => s + num(l.amount), 0));
  // The money that moved through cash or the bank: what the voucher settles less the TDS
  const cashOf = (v) => U.round2(amountOf(v) - tdsOf(v));
  // The journal lines behind a voucher. amount = the money that moved; tds = what was held back on top of it
  function lines(kind, party, mode, amount, bank, tds) {
    const c = cashAccount(mode, bank), t = U.round2(num(tds));
    if (!(t > 0)) return kind === 'receipt' ? [{ account: c, side: 'Dr', amount }, { account: party, side: 'Cr', amount }] : [{ account: party, side: 'Dr', amount }, { account: c, side: 'Cr', amount }];
    const all = U.round2(num(amount) + t);
    return kind === 'receipt' ? [{ account: c, side: 'Dr', amount }, { account: TDS_RECV, side: 'Dr', amount: t }, { account: party, side: 'Cr', amount: all }] : [{ account: party, side: 'Dr', amount: all }, { account: c, side: 'Cr', amount }, { account: TDS_PAY, side: 'Cr', amount: t }];
  }
  /* The TDS on money that moved. cash = what was received or paid, rate = the TDS rate in percent, bills = the
     party's open bills, oldest first: { no, due, ratio }, ratio being the part of what is due that the tax is worked
     out on (the taxable value over the bill total: TDS is not deducted on the GST shown on a bill; 0 for a bill TDS
     was already deducted on). Each bill is cleared by its due less its TDS; a last part payment is grossed up the
     same way. With no bill at all the money is taken as the amount after TDS (rent or fees paid without a bill);
     what is left over after the bills stays on account without TDS.
     Returns { alloc: [{ no, amount }], base, tds, settled (cash + tds), rest (on account) }. */
  function tdsCalc(cash, rate, bills) {
    const r = Math.max(0, Math.min(99, num(rate))) / 100; let left = U.round2(num(cash)), base = 0, tds = 0; const alloc = [];
    (bills || []).forEach(b => {
      const due = U.round2(num(b.due)); if (left <= 0.005 || due <= 0.005) return;
      const k = Math.max(0, Math.min(1, num(b.ratio))), t = U.round2(due * k * r), need = U.round2(due - t);
      if (left >= need - 0.005) { alloc.push({ no: b.no, amount: due }); base += due * k; tds += t; left = U.round2(left - need); }
      else { const g = Math.min(due, U.round2(left / (1 - k * r))); alloc.push({ no: b.no, amount: g }); base += g * k; tds += U.round2(g - left); left = 0; }
    });
    let rest = Math.max(0, left);
    if (!(bills || []).length && left > 0.005) { const g = U.round2(left / (1 - r)); base += g; tds += U.round2(g - left); rest = g; }
    return { alloc, base: U.round2(base), tds: U.round2(tds), settled: U.round2(num(cash) + tds), rest: U.round2(rest) };
  }
  // "393(1) Sl. 6(i) Contractors @ 2%" (194C before 1 April 2026, Ledger.tdsSection): the section and rate a voucher's TDS was worked out at
  const tdsLabel = (v) => { const t = (v && v.tds) || {}; return (Ledger.tdsSection(t.section, v && v.date) || 'TDS') + (num(t.rate) ? ' @ ' + U.fmtQty(num(t.rate)) + '%' : ''); };
  /* The part of an open bill TDS is worked out on (r = a row of Biz.outstanding or Books.payables): its taxable
     value over its total, because TDS is not deducted on GST shown separately on the bill. A purchase bill TDS was
     already deducted on (Purchases) carries none at payment; a bill brought forward by an opening voucher has no
     split, so the whole of it counts. */
  function tdsRatio(kind, r) {
    if (!r || r.opening) return 1;
    const part = (taxable, total) => total > 0 ? Math.round(Math.max(0, Math.min(1, taxable / total)) * 1e10) / 1e10 : 1;
    if (kind === 'receipt') { const i = Store.list('invoices').find(x => x.kind === 'invoice' && x.no === r.no); return i ? part(num(i.totals.taxable), num(i.totals.rounded) || num(i.totals.grand)) : 1; }
    const p = Store.list('purchases').find(x => x.kind === 'PUR' && x.no === r.no); if (!p) return 1;
    return num(p.tds) > 0 ? 0 : part(num(p.taxable), num(p.total));
  }
  // The company's bank accounts as they stand in the books, and the one a voucher went through ('' = cash, or none of them)
  const bankList = () => U.bankAccounts(Store.company());
  const bankOf = (v) => { const l = bankList(), a = ((v && v.lines) || []).map(x => lower(x.account)); const hit = l.find(b => a.includes(lower(b.ledger))); return hit ? hit.ledger : ''; };
  // A statement line already recorded is recognised by its date, amount and narration
  const stmtKey = (date, signedAmount, desc) => date + '|' + U.round2(signedAmount) + '|' + String(desc || '').replace(/\s+/g, ' ').trim().slice(0, 48);
  const NEW = '\u0001new';
  // Party / account choices: customers, suppliers, then every other account except the cash and bank books
  function accountOptions(kind, selected) {
    const acc = Books.accounts().filter(a => a.nature !== Books.N.CASH && !(a.nature === Books.N.BANK && a.name.toLowerCase() === 'bank'));
    const groups = [['Customers', acc.filter(a => a.nature === Books.N.CUSTOMER)], ['Suppliers', acc.filter(a => a.nature === Books.N.SUPPLIER)], ['Accounts', acc.filter(a => a.nature !== Books.N.CUSTOMER && a.nature !== Books.N.SUPPLIER)]];
    if (kind === 'payment') groups.unshift(groups.splice(1, 1)[0]);
    const known = acc.some(a => lower(a.name) === lower(selected));
    return '<option value="">— choose —</option><option value="' + NEW + '">+ New party / account…</option>' + (selected && !known ? '<option selected>' + esc(selected) + '</option>' : '') +
      groups.map(g => g[1].length ? '<optgroup label="' + g[0] + '">' + g[1].map(a => '<option value="' + esc(a.name) + '"' + (lower(a.name) === lower(selected) ? ' selected' : '') + '>' + esc(a.name) + (g[0] === 'Accounts' ? '   (' + esc(a.nature) + ')' : '') + '</option>').join('') + '</optgroup>' : '').join('');
  }

  const Money = {
    open(p) {
      p = p || {};
      const kind = p.kind === 'receipt' || p.kind === 'payment' ? p.kind : '';
      const all = vouchers().sort((a, b) => U.dateMs(b.date) - U.dateMs(a.date) || num(b.createdAt) - num(a.createdAt));
      const list = kind ? all.filter(v => v.vtype === kind) : all;
      const sum = (k) => all.filter(v => v.vtype === k).reduce((s, v) => s + cashOf(v), 0);
      const anyTds = list.some(v => tdsOf(v) > 0);
      const chip = (k, label) => '<button class="btn sm ' + (kind === k ? '' : 'outline') + '" data-kind="' + k + '">' + label + '</button>';
      const root = App.view(App.header('Receipts & Payments', '<div class="btnrow" style="margin:0"><button class="btn sm green" id="mRct">+ Receipt</button><button class="btn sm red" id="mPmt">+ Payment</button><button class="btn sm blue" id="mBank">Upload Bank Statement</button>' + (Companies.mayOpen('bankstmt') ? '<button class="btn sm outline" id="mStmt" title="The statement line by line: receipts, payments, contra entries and expenses posted from it">Bank Statement</button>' : '') + '<button class="btn sm outline" id="mTpl">Template</button>' + (Companies.mayOpen('tds') && (U.isIndia() || anyTds) ? '<button class="btn sm outline" id="mTds" title="TDS deducted by customers and TDS deducted on payments, section by section, and what is still to be deposited">TDS Register</button>' : '') + '<button class="btn sm outline" id="mOut">Outstanding</button><button class="btn sm outline" id="mLedger">Party Ledger</button></div>') +
        '<div class="btnrow">' + chip('', 'All') + chip('receipt', 'Receipts') + chip('payment', 'Payments') + '<span class="hint bold" style="margin-left:auto">Received ' + money(sum('receipt')) + '   |   Paid ' + money(sum('payment')) + '</span></div>' +
        
        listTable(['Date', 'No', 'Type', 'Party / Account', 'Narration', 'Against', 'Mode', 'Ref'].concat(anyTds ? ['#TDS'] : []).concat(['#Amount', '']), list.map(v => { const K = KIND[v.vtype]; return '<tr>' + td('Date', esc(v.date)) + td('No', '<b>' + (U.noLink(v.no) || '-') + '</b>') + td('Type', '<span class="pill ' + K.pill + '">' + K.label + '</span>') +
          td('Party', '<b>' + esc(v.party) + '</b>') + td('Narration', esc(v.narration || '-')) + td('Against', Array.isArray(v.alloc) && v.alloc.length ? v.alloc.map(a => U.noLink(a.no) + ' <span class="small muted">' + money(a.amount) + '</span>').join('<br>') : U.noLink(v.ref) || '-') + td('Mode', esc(v.mode || '-') + (bankOf(v) && bankOf(v) !== 'Bank' ? '<div class="small muted">' + esc(bankOf(v)) + '</div>' : '')) + td('Ref', esc(v.bankRef || '-')) + (anyTds ? td('TDS', tdsOf(v) > 0 ? money(tdsOf(v)) + '<div class="small muted">' + esc(tdsLabel(v)) + '</div>' : '-', 'num') : '') + td('Amount', '<b>' + money(cashOf(v)) + '</b>' + (tdsOf(v) > 0 ? '<div class="small muted">settles ' + money(amountOf(v)) + '</div>' : ''), 'num') +
          '<td class="actions"><button class="btn sm" data-p="' + esc(v.id) + '" title="Print or save the voucher as a PDF">' + (v.vtype === 'receipt' ? 'Receipt PDF' : 'Voucher PDF') + '</button>' + (v.vtype === 'receipt' ? '<button class="btn sm outline" data-mail="' + esc(v.id) + '" title="Email this receipt to the customer">Email</button>' : '') + (v.no ? '' : '<button class="btn sm outline" data-e="' + esc(v.id) + '">Edit</button>') + '<button class="btn sm red" data-d="' + esc(v.id) + '">Delete</button></td></tr>'; }),
          kind ? 'No ' + KIND[kind].label.toLowerCase() + 's yet.' : 'No receipts or payments yet. Add one, or upload your bank statement to record many at once.'));
      App.wireBack(root);
      const back = () => Money.open({ kind });
      $('#mRct').onclick = () => Money.edit('receipt', null, back); $('#mPmt').onclick = () => Money.edit('payment', null, back);
      $('#mBank').onclick = () => Money.upload(back);
      $('#mOut').onclick = () => App.go('aging');
      if ($('#mStmt')) $('#mStmt').onclick = () => App.go('bankstmt');
      $('#mLedger').onclick = () => App.go('ledger');
      if ($('#mTds')) $('#mTds').onclick = () => App.go('tds');
      $('#mTpl').onclick = () => { UI.download('BlitzBook_Bank_Statement_Template.csv', 'Date,Description,Debit,Credit,Reference\n01/10/2026,UPI/The Kitchen Shop/payment for invoice 0001,,15000,UTR2026100112345\n02/10/2026,NEFT Orbit Appliances PUR-0001,20880,,NEFT987654\n03/10/2026,Bank charges,118,,\n', 'text/csv'); UI.toast('Template downloaded. Most bank statement exports (CSV / Excel) also upload as they are.', 4000); };
      $$('[data-kind]', root).forEach(b => b.onclick = () => Money.open({ kind: b.dataset.kind }));
      $$('[data-p]', root).forEach(b => b.onclick = () => Print.show(Print.voucher(Store.find('journal', b.dataset.p), Store.company())));
      $$('[data-mail]', root).forEach(b => b.onclick = () => { const v = Store.find('journal', b.dataset.mail); Mail.dialog(Mail.receipt(v, Store.company()), { title: 'Email receipt ' + (v.no || '') }); });
      $$('[data-e]', root).forEach(b => b.onclick = () => { const v = Store.find('journal', b.dataset.e); Money.edit(v.vtype, v, back); });
      $$('[data-d]', root).forEach(b => b.onclick = () => { const v = Store.find('journal', b.dataset.d); if (U.lockStop(v.date)) return; UI.confirm('Delete ' + KIND[v.vtype].label, 'Delete ' + KIND[v.vtype].label.toLowerCase() + ' ' + (v.no || '') + ' of ' + money(cashOf(v)) + (tdsOf(v) > 0 ? ' and TDS ' + money(tdsOf(v)) : '') + ' (' + v.party + ')?', () => { Store.delete('journal', v.id); UI.toast(KIND[v.vtype].label + ' deleted'); back(); }, 'Delete'); });
    },

    // One receipt or payment. v may be a saved voucher, or {party, ref, amount} to start a new one filled in
    // (a receipt for what is due on an invoice, from the Outstanding & Ageing screen).
    edit(kind, v, onDone) {
      const K = KIND[kind], fresh = !v || !v.id, p0 = v || {};
      v = Object.assign({ vtype: kind, no: nextNo(kind), date: U.today(), party: '', mode: 'Bank Transfer', ref: '', bankRef: '', narration: '', lines: [] }, v ? JSON.parse(JSON.stringify(v)) : {});
      const amount = v.lines.length ? cashOf(v).toFixed(2) : num(v.amount) > 0 ? num(v.amount).toFixed(2) : '';
      // The TDS the voucher was saved with (its working: section, rate, the amount it was worked out on)
      const tds0 = v.lines.length && tdsOf(v) > 0 ? Object.assign({ section: '', rate: 0, base: 0 }, v.tds, { amount: tdsOf(v) }) : null;
      const SECTIONS = Ledger.TDS_SECTIONS;
      delete v.amount; delete v.bank;
      // What this voucher already knocks off (an older one names one invoice or bill): added back to the dues shown
      const own = new Map(); (Array.isArray(v.alloc) && v.alloc.length ? v.alloc : (v.ref && v.lines.length ? [{ no: v.ref, amount: amountOf(v) }] : [])).forEach(a => own.set(lower(a.no), U.round2((own.get(lower(a.no)) || 0) + num(a.amount))));
      const preset = !v.id && v.ref ? v.ref : '';
      const bg = UI.modal({ title: (fresh ? 'New ' : 'Edit ') + K.label, body: '<div class="grid2">' +
        UI.field(K.label + ' No', UI.input('vNo', v.no)) + UI.field('Date', UI.dateInput('vDate', v.date), { req: true }) +
        '<div class="field span"><label>' + K.party + ' <b>*</b></label><select id="vParty">' + accountOptions(kind, v.party) + '</select><div class="hint" id="vBal"></div></div>' +
        UI.field('Amount ' + K.done + ' ₹', UI.input('vAmt', amount, { type: 'number', placeholder: '0.00', attrs: ' step="any" min="0"' }), { req: true }) + UI.field(K.cash, UI.select('vMode', MODES, MODES.includes(v.mode) ? v.mode : 'Bank Transfer'), { hint: 'Cash goes to the cash book, everything else to the bank book' }) +
        (bankList().length > 1 ? '<div class="field span" id="vBankBox"><label>Bank Account</label>' + UI.select('vBank', bankList().map(b => [b.ledger, b.primary ? b.label + ' (main)' : b.label]), bankOf(v) || p0.bank || 'Bank') + '<div class="hint">The account the money ' + (kind === 'receipt' ? 'came into' : 'went out of') + '</div></div>' : '') +
        '<div class="field span" id="vTdsBox" style="display:none">' + UI.check('vTds', kind === 'receipt' ? 'The customer deducted TDS from this payment' : 'TDS is deducted from this payment', !!tds0) +
          '<div id="vTdsIn" class="grid2 keep2" style="margin-top:8px' + (tds0 ? '' : ';display:none') + '">' + UI.field('TDS Section', UI.select('vTdsSec', Ledger.tdsOptions(v.date, tds0 && tds0.section), (tds0 && tds0.section) || SECTIONS[0])) +
          UI.field('TDS Rate %', UI.input('vTdsRate', tds0 && num(tds0.rate) ? num(tds0.rate) : '', { type: 'number', placeholder: 'e.g. 1, 2, 10', attrs: ' step="any" min="0" max="30"' })) +
          UI.field('TDS worked out on ₹', UI.input('vTdsBase', tds0 && num(tds0.base) ? num(tds0.base).toFixed(2) : '', { type: 'number', placeholder: 'value before GST', attrs: ' step="any" min="0"' })) +
          UI.field('TDS ₹', UI.input('vTdsAmt', tds0 ? num(tds0.amount).toFixed(2) : '', { type: 'number', placeholder: '0.00', attrs: ' step="any" min="0"' })) +
          '<div class="hint" id="vTdsHint" style="grid-column:1/-1"></div><div style="grid-column:1/-1"><button type="button" class="btn sm outline" id="vTdsCalc" title="Work the TDS out again from the amount, the rate and the bills">Calculate TDS</button></div></div></div>' +
        '<div class="field span"><label>Knock off against ' + K.bills + '</label><div id="vAlloc"></div><div class="hint" id="vAllocHint"></div></div>' +
        UI.field('Bank / UPI / Cheque ref', UI.input('vBankRef', v.bankRef, { placeholder: 'UTR, cheque no (optional)' })) +
        UI.field('Narration', UI.input('vNarr', v.narration, { placeholder: 'optional' }), { span: true }) + '</div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Save', cls: 'green', onClick: (bg) => {
          const g = (id) => UI.val(id, bg);
          const party = g('vParty').trim(), amt = U.round2(num(g('vAmt')));
          if (!UI.dateVal('vDate', bg)) { UI.toast('Date is required'); return false; } { const fyErr = U.booksDateError(UI.dateVal('vDate', bg)); if (fyErr) { UI.toast(fyErr, 6000); return false; } }
          if (!party || party === NEW) { UI.mark('vParty', true, bg); UI.toast('Choose who the money ' + (kind === 'receipt' ? 'came from' : 'went to')); return false; }
          if (amt <= 0) { UI.mark('vAmt', true, bg); UI.toast('Enter the amount'); return false; }
          const tds = tdsOn() ? U.round2(num(g('vTdsAmt'))) : 0, settled = U.round2(amt + tds);
          // A box ticked by itself (the party is marked for TDS) with nothing to deduct, as on a bill that carried its TDS already, is no TDS; one ticked by hand asks for its figure
          if (tdsOn() && !(tds > 0) && tdsAsked) { UI.mark('vTdsAmt', true, bg); UI.toast('Enter the TDS rate or the TDS amount, or untick TDS'); return false; }
          if (tds > 0 && num(g('vTdsRate')) > 30) { UI.mark('vTdsRate', true, bg); UI.toast('The TDS rate cannot be more than 30%'); return false; }
          let ref = '', alloc = [];
          {
            // The invoices or bills ticked off, oldest first as listed; none means the money stays on account of the party
            alloc = allocRows(bg).map(r => ({ no: r.no, amount: U.round2(num(r.input.value)) })).filter(a => a.amount > 0);
            const over = alloc.find(a => a.amount > allocRows(bg).find(r => r.no === a.no).due + 0.005);
            if (over) { UI.toast(K.bill + ' ' + over.no + ' has only ' + money(allocRows(bg).find(r => r.no === over.no).due) + ' due'); return false; }
            const sum = U.round2(alloc.reduce((s, a) => s + a.amount, 0));
            if (sum > settled + 0.005) { UI.toast('The knock-off (' + money(sum) + ') is more than the amount ' + K.done + (tds > 0 ? ' and the TDS (' + money(settled) + ')' : '')); return false; }
            // A voucher against a bill that is not listed (settled since, or typed in an older version) keeps naming it
            ref = alloc.length || allocRows(bg).length ? alloc.map(a => a.no).join(', ') : (v.ref || '');
          }
          Object.assign(v, { no: g('vNo').trim(), date: UI.dateVal('vDate', bg), party, mode: g('vMode'), ref, bankRef: g('vBankRef').trim(), narration: g('vNarr').trim(), lines: lines(kind, party, g('vMode'), amt, g('vBank'), tds) });
          if (alloc.length) v.alloc = alloc; else delete v.alloc;
          if (tds > 0) v.tds = { section: g('vTdsSec'), rate: num(g('vTdsRate')), base: U.round2(num(g('vTdsBase'))), amount: tds }; else delete v.tds;
          if (v.id) Store.update('journal', v); else Store.add('journal', v);
          UI.toast(K.label + ' ' + v.no + ' saved'); if (onDone) onDone(v);
          // Money received is acknowledged on the spot: the receipt voucher opens to print or save as a PDF
          if (kind === 'receipt') {
            const c = Store.company();
            Print.show(Print.voucher(v, c));
            const rest = U.round2(settled - (v.alloc || []).reduce((s, a) => s + a.amount, 0));
            UI.modal({ title: 'Receipt ' + v.no + ' Saved', body: '<p>The receipt is open in the print dialog: choose "Save as PDF" to download it, or a printer.</p>' + (tds > 0 ? '<p>Received ' + money(amt) + ' and TDS ' + money(tds) + ' deducted by the customer (' + esc(tdsLabel(v)) + '): ' + money(settled) + ' settled. The TDS is carried as TDS Receivable.</p>' : '') + (v.alloc ? '<p>Knocked off against ' + v.alloc.map(a => esc(a.no) + ' ' + money(a.amount)).join(', ') + (rest > 0.005 ? '; ' + money(rest) + ' kept on account of ' + esc(party) : '') + '.</p>' : '<p>' + money(settled) + ' kept on account of ' + esc(party) + '.</p>'),
              buttons: [{ label: 'Close', cls: 'outline' }, { label: 'Print again', cls: 'green', onClick: () => { Print.show(Print.voucher(v, c)); return false; } }] });
          }
        } }] });
      const sel = $('#vParty', bg);
      // The bank account is asked only when the money did not move in cash
      if ($('#vBankBox', bg)) { const showBank = () => { $('#vBankBox', bg).style.display = UI.val('vMode', bg) === 'Cash' ? 'none' : ''; }; $('#vMode', bg).addEventListener('change', showBank); showBank(); }
      /* Knock-off (payment advice): the customer's open credit invoices, oldest first, each with the amount of this
         receipt set against it. Auto fills them in order until the amount runs out, so 8,000 received against
         invoices of 2,999, 3,999 and 2,599 clears the first two and puts 1,002 on the third; anything not knocked
         off stays on account of the customer. The amounts can be changed by hand. */
      const allocRows = (root) => $$('#vAlloc [data-no]', root).map(el => ({ no: el.dataset.no, due: num(el.dataset.due), ratio: num(el.dataset.ratio), input: $('input', el) }));
      /* TDS: ticked by itself for a party whose contact says TDS applies (with its section and rate). While the
         figures are not typed over, the TDS follows the amount, the rate and the bills knocked off (tdsCalc); a
         base or a TDS typed by hand stays until Calculate TDS is pressed. */
      const tdsOn = () => $('#vTdsBox', bg).style.display !== 'none' && $('#vTds', bg).checked;
      const tdsNow = () => tdsOn() ? U.round2(num(UI.val('vTdsAmt', bg))) : 0;
      const contactOf = (name) => Store.list('contacts').find(c => lower(c.name) === lower(name)) || null;
      let tdsByHand = !!tds0, allocByHand = !!v.id, tdsAsked = !!tds0;
      /* A voucher started with what is due on a bill (Receive Payment on an invoice, Outstanding, Supplier
         outstanding): that amount is what the voucher settles, not the money that moves. With TDS the money is the due
         less the TDS and the TDS is the rest, so an invoice of 39,350 with TDS of 3,530 is 35,820 received and 3,530
         TDS, 39,350 settled. gross is that due, until the amount is typed over: a typed amount is the money itself. */
      let gross = fresh && num(p0.amount) > 0 ? U.round2(num(p0.amount)) : 0;
      const setTds = (base, tds) => { $('#vTdsBase', bg).value = base > 0.005 ? base.toFixed(2) : ''; $('#vTdsAmt', bg).value = tds > 0.005 ? tds.toFixed(2) : ''; };
      const tdsHint = () => {
        const h = $('#vTdsHint', bg); if (!h) return;
        const amt = U.round2(num(UI.val('vAmt', bg))), t = tdsNow();
        h.textContent = !tdsOn() ? '' : t > 0 ? money(amt) + ' ' + K.done + ' + TDS ' + money(t) + ' = ' + money(U.round2(amt + t)) + ' settled on the account of the party. ' + (kind === 'receipt' ? 'The TDS is carried as TDS Receivable until it is set off against income tax (Form 26AS).' : 'The TDS is carried as TDS Payable until it is deposited.')
          : kind === 'payment' && allocRows(bg).some(r => r.ratio === 0 && num(r.input.value) > 0) ? 'TDS was already deducted on the bill (Purchases), so nothing more is deducted from this payment.'
          : (gross > 0 ? 'Enter the rate: the TDS is worked out on the value of the bills before GST and taken off the amount ' + K.done + '.' : 'Type the amount ' + K.done + ' (after TDS) and the rate: the TDS is worked out on the value of the bills before GST.');
      };
      // TDS from the amounts knocked off as they stand (typed by hand, or a voucher being edited)
      const tdsFromAlloc = () => {
        const rate = num(UI.val('vTdsRate', bg)), rows = allocRows(bg), base = U.round2(rows.reduce((s, r) => s + num(r.input.value) * r.ratio, 0));
        if (rows.some(r => num(r.input.value) > 0)) setTds(base, U.round2(base * rate / 100)); else { const c = tdsCalc(num(UI.val('vAmt', bg)), rate, []); setTds(c.base, c.tds); }
      };
      const allocHint = () => {
        tdsHint();
        const amt = U.round2(num(UI.val('vAmt', bg)) + tdsNow()), rows = allocRows(bg), sum = U.round2(rows.reduce((s, r) => s + num(r.input.value), 0)), rest = U.round2(amt - sum);
        const h = $('#vAllocHint', bg);
        if (!rows.length) { h.textContent = 'No credit ' + K.bill.toLowerCase() + ' of this party is open; the money is kept on account.'; h.className = 'hint'; return; }
        h.textContent = 'Knocked off ' + money(sum) + ' of ' + money(amt) + (tdsNow() > 0 ? ' (with the TDS)' : '') + (rest > 0.005 ? '; ' + money(rest) + ' on account of the party' : rest < -0.005 ? '; ' + money(-rest) + ' more than the amount ' + K.done : '') + '.';
        h.className = 'hint ' + (rest < -0.005 ? 'red' : rest > 0.005 ? '' : 'green');
      };
      // A receipt started for one invoice (from Outstanding) is set against that invoice alone
      const autoAlloc = () => {
        allocByHand = false;
        const rows = allocRows(bg), scope = preset && !v.id && rows.some(r => r.no === preset) ? rows.filter(r => r.no === preset) : rows;
        rows.forEach(r => { r.input.value = ''; });
        if (gross > 0) {
          if (tdsOn() && !tdsByHand) {
            // The due is set against the bills first; the TDS is on their value before GST, and the money is what is left
            const rate = Math.max(0, Math.min(99, num(UI.val('vTdsRate', bg)))) / 100; let left = gross, base = 0, tds = 0;
            scope.forEach(r => { const a = Math.min(r.due, Math.max(0, left)); if (a > 0.005) { r.input.value = a.toFixed(2); base += a * r.ratio; tds += U.round2(a * r.ratio * rate); left = U.round2(left - a); } });
            if (!scope.length) { base = gross; tds = U.round2(gross * rate); }
            setTds(U.round2(base), U.round2(tds)); $('#vAmt', bg).value = U.round2(gross - tds).toFixed(2);
            allocHint(); return;
          }
          $('#vAmt', bg).value = U.round2(gross - tdsNow()).toFixed(2);
        }
        if (tdsOn() && !tdsByHand) {
          const c = tdsCalc(num(UI.val('vAmt', bg)), num(UI.val('vTdsRate', bg)), scope);
          c.alloc.forEach(a => { scope.find(r => r.no === a.no).input.value = a.amount.toFixed(2); });
          setTds(c.base, c.tds);
        } else {
          let left = U.round2(num(UI.val('vAmt', bg)) + tdsNow());
          scope.forEach(r => { const a = Math.min(r.due, Math.max(0, left)); r.input.value = a > 0.005 ? a.toFixed(2) : ''; left = U.round2(left - a); });
        }
        allocHint();
      };
      // The amount, the rate or the tick changed: a new voucher is set against the bills again, one being edited keeps its knock-off
      const recalc = () => { if (!allocByHand) autoAlloc(); else { if (tdsOn() && !tdsByHand) tdsFromAlloc(); allocHint(); } };
      const drawAlloc = () => {
        const party = sel.value, box = $('#vAlloc', bg);
        if (!party || party === NEW) { box.innerHTML = ''; allocHint(); return; }
        // Open invoices with what this receipt itself knocks off added back (when editing), oldest first
        const bills = (kind === 'receipt' ? Biz.outstanding() : Books.payables()).all.filter(r => lower(r.party) === lower(party)).map(r => ({ no: r.no, date: r.date, days: r.days, due: U.round2(r.balance + (own.get(lower(r.no)) || 0)), ratio: tdsRatio(kind, r) })).filter(b => b.due > 0.005)
          .sort((a, b) => U.dateMs(a.date) - U.dateMs(b.date) || String(a.no).localeCompare(String(b.no), undefined, { numeric: true }));
        box.innerHTML = bills.length ? '<table class="list alloc"><thead><tr><th>' + K.bill + '</th><th>Date</th><th class="num">Due</th><th class="num">Knock off ₹</th></tr></thead><tbody>' +
          bills.map(b => '<tr data-no="' + esc(b.no) + '" data-due="' + b.due + '" data-ratio="' + b.ratio + '"><td><b>' + esc(b.no) + '</b></td><td>' + esc(b.date) + ' <span class="small muted">' + b.days + ' d</span></td><td class="num">' + money(b.due) + '</td><td class="num"><input type="number" step="any" min="0" value="' + (own.has(lower(b.no)) ? own.get(lower(b.no)).toFixed(2) : '') + '" style="width:120px;min-height:34px;text-align:right"></td></tr>').join('') +
          '</tbody></table><div class="btnrow" style="margin-top:6px"><button type="button" class="btn sm outline" id="vAuto">Auto: oldest first</button><button type="button" class="btn sm outline" id="vNone">Clear</button></div>' : '';
        if (bills.length) {
          $('#vAuto', bg).onclick = autoAlloc; $('#vNone', bg).onclick = () => { allocByHand = true; allocRows(bg).forEach(r => { r.input.value = ''; }); if (tdsOn() && !tdsByHand) tdsFromAlloc(); allocHint(); };
          allocRows(bg).forEach(r => r.input.addEventListener('input', () => { allocByHand = true; if (tdsOn() && !tdsByHand) tdsFromAlloc(); allocHint(); }));
        }
        // A fresh voucher starts with Auto (a receipt for one invoice, from Outstanding, against that invoice)
        if (!v.id && num(UI.val('vAmt', bg)) > 0) autoAlloc(); else allocHint();
      };
      // Outstanding balance of the chosen party, and (for a payment) its open bills as suggestions for "against"
      const refresh = (changed) => {
        const party = sel.value;
        const bal = party && party !== NEW ? Books.partyBalance(party) : 0;
        $('#vBal', bg).textContent = !party || party === NEW ? '' : Math.abs(bal) < 0.005 ? 'No outstanding balance' : bal > 0 ? 'Outstanding: ' + money(bal) + ' owed to you' : 'Outstanding: ' + money(-bal) + ' owed by you';
        // TDS is offered in India where the company uses it (Features), for a party marked for TDS, and on a voucher that carries it; never on the TDS accounts themselves
        const c = contactOf(party), own2 = [TDS_RECV, TDS_PAY].some(a => lower(a) === lower(party));
        $('#vTdsBox', bg).style.display = !!tds0 || (!own2 && party && party !== NEW && ((c && c.tds) || (U.isIndia() && Features.on('fldTds')))) ? '' : 'none';
        if (changed && !tds0) {
          // Another party: its own section and rate, ticked when its contact says TDS applies
          tdsByHand = false; tdsAsked = false; $('#vTds', bg).checked = !!(c && c.tds) && !v.id;
          if (c && c.tds) { if (c.tdsSection && SECTIONS.includes(c.tdsSection)) $('#vTdsSec', bg).value = c.tdsSection; $('#vTdsRate', bg).value = num(c.tdsRate) || ''; }
          setTds(0, 0); $('#vTdsIn', bg).style.display = $('#vTds', bg).checked ? '' : 'none';
        }
        drawAlloc();
      };
      sel.addEventListener('change', () => {
        if (sel.value !== NEW) { refresh(true); return; }
        sel.value = v.party;
        Ledger.Journal.newAccount((name) => { sel.innerHTML = accountOptions(kind, name); refresh(true); });
      });
      $('#vAmt', bg).addEventListener('input', () => { gross = 0; recalc(); });
      $('#vTds', bg).addEventListener('change', () => { tdsAsked = $('#vTds', bg).checked; $('#vTdsIn', bg).style.display = $('#vTds', bg).checked ? '' : 'none'; tdsByHand = false; if (!$('#vTds', bg).checked) setTds(0, 0); recalc(); });
      $('#vTdsRate', bg).addEventListener('input', () => { if (tdsByHand && num(UI.val('vTdsBase', bg)) > 0) { $('#vTdsAmt', bg).value = U.round2(num(UI.val('vTdsBase', bg)) * num(UI.val('vTdsRate', bg)) / 100).toFixed(2); allocHint(); } else { tdsByHand = false; recalc(); } });
      // A base typed by hand gives its TDS at the rate; a TDS typed by hand stands as it is
      $('#vTdsBase', bg).addEventListener('input', () => { tdsByHand = true; $('#vTdsAmt', bg).value = U.round2(num(UI.val('vTdsBase', bg)) * num(UI.val('vTdsRate', bg)) / 100).toFixed(2); if (!allocByHand) autoAlloc(); else allocHint(); });
      $('#vTdsAmt', bg).addEventListener('input', () => { tdsByHand = true; if (!allocByHand) autoAlloc(); else allocHint(); });
      $('#vTdsCalc', bg).onclick = () => { tdsByHand = false; if (!allocByHand) autoAlloc(); else { tdsFromAlloc(); allocHint(); } };
      refresh(!v.id);
    },

    // ------------------------------------------------------------ bank statement upload
    // Reads the rows of a bank statement export. The header row is found by its column names (date, narration /
    // description, withdrawal / debit, deposit / credit, or one amount column with a Dr / Cr marker); without a
    // header the template order Date, Description, Debit, Credit, Reference applies.
    parseStatement(rows) {
      const norm = (c) => String(c == null ? '' : c).trim().toLowerCase();
      const find = (h, re, not) => h.findIndex(c => re.test(c) && !(not && not.test(c)));
      let at = null, start = 0;
      for (let i = 0; i < Math.min(rows.length, 40) && !at; i++) {
        const h = rows[i].map(norm);
        const date = find(h, /\b(txn|transaction|tran|posting|value)?\s*date\b/), dateAny = date >= 0 ? date : find(h, /date/);
        const desc = find(h, /narration|description|particulars|remarks|details|transaction\s*(remarks|description|details)?$/, /date|amount|type|no\b|id\b/);
        const debit = find(h, /withdraw|debit|^dr\.?$|\bdr\b|paid\s*out|money\s*out/, /balance/), credit = find(h, /deposit|credit|^cr\.?$|\bcr\b|paid\s*in|money\s*in/, /balance|card/);
        const amount = find(h, /^amount|transaction\s*amount|\bamt\b|^amount\s*\(/, /balance/), type = find(h, /dr\s*\/\s*cr|cr\s*\/\s*dr|^type$|txn\s*type|transaction\s*type/);
        if (dateAny >= 0 && desc >= 0 && ((debit >= 0 && credit >= 0) || amount >= 0)) {
          at = { date: dateAny, desc, debit, credit, amount, type, ref: find(h, /ref|cheque|chq|utr|instrument/, /date/) };
          start = i + 1;
        }
      }
      if (!at) { at = { date: 0, desc: 1, debit: 2, credit: 3, amount: -1, type: -1, ref: 4 }; start = rows.length && /date/i.test(String(rows[0][0])) ? 1 : 0; }
      const cell = (r, i) => i >= 0 && r[i] != null ? String(r[i]).trim() : '';
      const out = [];
      for (let i = start; i < rows.length; i++) {
        const r = rows[i], date = Money.parseDate(cell(r, at.date));
        if (!date) continue;
        let inAmt = 0, outAmt = 0;
        if (at.debit >= 0 && at.credit >= 0) { outAmt = Money.parseAmount(cell(r, at.debit)); inAmt = Money.parseAmount(cell(r, at.credit)); }
        else {
          const raw = cell(r, at.amount), a = Money.parseAmount(raw), t = (cell(r, at.type) + ' ' + raw).toLowerCase();
          if (/\bdr\b|debit|withdraw/.test(t) || /^-|^\(/.test(raw)) outAmt = Math.abs(a); else inAmt = Math.abs(a);
        }
        if (!inAmt && !outAmt) continue;
        const desc = cell(r, at.desc).replace(/\s+/g, ' ');
        out.push({ date, desc, inAmt, outAmt, ref: cell(r, at.ref), against: '', key: stmtKey(date, inAmt || -outAmt, desc) });
      }
      return out;
    },
    // dd/mm/yyyy, dd-mm-yy, dd.mm.yyyy, dd-MMM-yy, dd MMM yyyy, yyyy-mm-dd, Excel serial numbers
    parseDate(s) {
      s = String(s || '').trim(); if (!s) return '';
      const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
      const y4 = (y) => y.length === 2 ? (+y > 70 ? '19' : '20') + y : y;
      const ok = (d, m, y) => { d = +d; m = +m; y = +y; if (!(d >= 1 && d <= 31 && m >= 1 && m <= 12 && y >= 1990 && y <= 2100)) return ''; return U.pad(d) + '/' + U.pad(m) + '/' + y; };
      let m;
      if ((m = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2}|\d{4})(?:\s.*)?$/.exec(s))) return ok(m[1], m[2], y4(m[3]));
      if ((m = /^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})(?:[T\s].*)?$/.exec(s))) return ok(m[3], m[2], m[1]);
      if ((m = /^(\d{1,2})[\s\-\/]([a-z]{3})[a-z]*[\s\-\/,]+(\d{2}|\d{4})(?:\s.*)?$/i.exec(s))) { const mo = MON.indexOf(m[2].toLowerCase()) + 1; return mo ? ok(m[1], mo, y4(m[3])) : ''; }
      if ((m = /^([a-z]{3})[a-z]*\s+(\d{1,2}),?\s+(\d{4})$/i.exec(s))) { const mo = MON.indexOf(m[1].toLowerCase()) + 1; return mo ? ok(m[2], mo, m[3]) : ''; }
      if (/^\d{5}(\.\d+)?$/.test(s)) { const d = new Date(Math.round((+s - 25569) * 86400000)); return ok(d.getUTCDate(), d.getUTCMonth() + 1, d.getUTCFullYear()); }
      return '';
    },
    parseAmount(s) { const t = String(s || '').replace(/[₹,\s]|inr|rs\.?/gi, '').replace(/\b(cr|dr)\b\.?/gi, '').replace(/^\((.*)\)$/, '-$1'); const n = parseFloat(t); return isFinite(n) ? Math.abs(n) : 0; },

    // Lets the user go through the statement lines, pick the party or account for each and record them
    upload(onDone) {
      UI.pickSheet((rows) => {
        const txns = Money.parseStatement(rows);
        if (!txns.length) { UI.alert('Bank Statement', 'No transactions found. The file needs a date, a description and withdrawal / deposit (or amount) columns, as in most bank exports and in the template.'); return; }
        const existing = new Set(vouchers().map(v => v.narration ? stmtKey(v.date, v.vtype === 'receipt' ? cashOf(v) : -cashOf(v), v.narration) : ''));
        // Parties learnt from earlier lines: the same narration (less numbers) means the same party
        const key = (d) => lower(d).replace(/[\d\W]+/g, ' ').trim();
        const learnt = new Map(); vouchers().forEach(v => { if (v.narration && v.party) learnt.set(key(v.narration), v.party); });
        const names = Books.accounts().filter(a => a.nature === Books.N.CUSTOMER || a.nature === Books.N.SUPPLIER).map(a => a.name).sort((a, b) => b.length - a.length);
        // A line recorded earlier: with Upsert the voucher is brought up to date (party, against), with Insert only it is skipped
        const was = new Map(); vouchers().forEach(v => { if (v.narration) was.set(stmtKey(v.date, v.vtype === 'receipt' ? cashOf(v) : -cashOf(v), v.narration), v); });
        let mode = Store.get('upload_mode', 'upsert');
        txns.forEach(t => {
          t.dup = existing.has(t.key); t.old = was.get(t.key) || null;
          t.party = (t.old && t.old.party) || learnt.get(key(t.desc)) || names.find(n => n.length >= 3 && lower(t.desc).includes(lower(n))) || '';
          if (t.old && t.old.ref && !t.against) t.against = t.old.ref;
          t.on = !t.dup || mode === 'upsert';
          t.kind = t.inAmt ? 'receipt' : 'payment';
        });
        const dups = txns.filter(t => t.dup).length;
        const dupNote = () => dups ? dups + ' line' + (dups > 1 ? 's were' : ' was') + ' recorded earlier and ' + (mode === 'upsert' ? 'will be updated' : (dups > 1 ? 'are' : 'is') + ' unticked') + '. ' : '';
        const rowHtml = (t, i) => '<tr data-i="' + i + '"' + (t.dup && !t.on ? ' style="opacity:.55"' : '') + '><td class="inc"><input type="checkbox" data-k="on"' + (t.on ? ' checked' : '') + '></td><td class="hsn"><input value="' + esc(t.date) + '" disabled></td>' +
          '<td class="desc"><input value="' + esc(t.desc) + '" disabled title="' + esc(t.desc) + '">' + (t.dup ? '<div class="subline">' + (mode === 'upsert' ? 'Recorded earlier: will be updated' : 'Already recorded') + '</div>' : '') + '</td><td class="rate"><input class="num" value="' + (t.inAmt ? U.indianNumber(t.inAmt) : '') + '" disabled></td><td class="rate"><input class="num" value="' + (t.outAmt ? U.indianNumber(t.outAmt) : '') + '" disabled></td>' +
          '<td class="desc"><select data-k="party">' + accountOptions(t.kind, t.party) + '</select></td><td class="hsn"><input data-k="against" value="' + esc(t.against) + '" placeholder="Invoice / bill no"></td></tr>';
        const bg = UI.modal({ title: 'Bank Statement: ' + txns.length + ' transactions', wide: true, focus: false,
          body: '<div class="hint" id="bkNote">' + dupNote() + '</div>' +
            (dups ? UI.modeField('Statement lines') : '') +
            '<div class="btnrow"><label class="check"><input type="checkbox" id="bkAll"' + (txns.every(t => t.on) ? ' checked' : '') + '> Select all</label><span class="hint bold" id="bkSum" style="margin-left:auto"></span></div>' +
            '<div class="tablewrap"><table class="items bank"><thead><tr><th class="inc"></th><th class="hsn">Date</th><th>Description</th><th class="rate">In</th><th class="rate">Out</th><th>Party / Account</th><th class="hsn">Against</th></tr></thead><tbody id="bkRows">' + txns.map(rowHtml).join('') + '</tbody></table></div>',
          buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Record', cls: 'green', onClick: () => {
            if (dups) mode = UI.modeOf(bg);
            const todo = txns.filter(t => t.on && t.party && t.party !== NEW);
            if (!todo.length) { UI.toast('Tick the lines and choose a party or account for each'); return false; }
            const r = { inserted: 0, updated: 0, unchanged: 0, skipped: 0, lines: [] };
            todo.forEach(t => {
              const amt = U.round2(t.inAmt || t.outAmt);
              if (t.old) {
                if (mode !== 'upsert') { r.skipped++; r.lines.push(t.date + ' ' + t.desc.slice(0, 40) + ': recorded earlier, left as it is'); return; }
                if (t.old.party === t.party && (t.old.ref || '') === (t.against || '')) { r.unchanged++; return; }
                Object.assign(t.old, { party: t.party, ref: t.against, lines: lines(t.old.vtype, t.party, t.old.mode || 'Bank Transfer', amt) }); Store.update('journal', t.old); r.updated++; return;
              }
              const v = { id: U.uid(), createdAt: Date.now(), vtype: t.kind, no: nextNo(t.kind), date: t.date, party: t.party, mode: 'Bank Transfer', ref: t.against, bankRef: t.ref || '', narration: t.desc, lines: lines(t.kind, t.party, 'Bank Transfer', amt) };
              // nextNo reads the store, so the number series is kept in step as the batch grows
              Store.add('journal', v); r.inserted++;
            });
            const noParty = txns.filter(t => t.on).length - todo.length;
            if (noParty) { r.skipped += noParty; r.lines.push(noParty + ' ticked line' + (noParty === 1 ? '' : 's') + ' without a party or account'); }
            UI.importResult('Bank statement recorded', r, () => { if (onDone) onDone(); });
          } }] });
        const sum = () => { const on = txns.filter(t => t.on); $('#bkSum', bg).textContent = on.length + ' selected: in ' + money(on.reduce((s, t) => s + t.inAmt, 0)) + ', out ' + money(on.reduce((s, t) => s + t.outAmt, 0)); };
        // Upsert ticks the lines recorded earlier (they will be updated); insert only unticks them
        $$('input[name=impMode]', bg).forEach(rd => rd.addEventListener('change', () => {
          mode = UI.modeOf(bg);
          txns.forEach((t, i) => { if (!t.dup) return; t.on = mode === 'upsert'; const tr = $('#bkRows tr[data-i="' + i + '"]', bg); $('[data-k=on]', tr).checked = t.on; tr.style.opacity = t.on ? '' : '.55'; $('.subline', tr).textContent = mode === 'upsert' ? 'Recorded earlier: will be updated' : 'Already recorded'; });
          $('#bkNote', bg).textContent = dupNote();
          $('#bkAll', bg).checked = txns.every(t => t.on); sum();
        }));
        const wire = () => $$('#bkRows tr', bg).forEach(tr => {
          const t = txns[+tr.dataset.i];
          $('[data-k=on]', tr).addEventListener('change', e => { t.on = e.target.checked; sum(); });
          $('[data-k=against]', tr).addEventListener('input', e => t.against = e.target.value.trim());
          const sel = $('[data-k=party]', tr);
          sel.addEventListener('change', () => {
            if (sel.value !== NEW) { t.party = sel.value; if (t.party) { t.on = true; $('[data-k=on]', tr).checked = true; sum(); } return; }
            sel.value = t.party;
            Ledger.Journal.newAccount((name) => { t.party = name; $$('#bkRows [data-k=party]', bg).forEach(s => { const cur = s.value; s.innerHTML = accountOptions(txns[+s.closest('tr').dataset.i].kind, s === sel ? name : cur); }); });
          });
        });
        $('#bkAll', bg).addEventListener('change', e => { txns.forEach(t => t.on = e.target.checked); $$('#bkRows [data-k=on]', bg).forEach(b => b.checked = e.target.checked); sum(); });
        wire(); sum();
      });
    },
    /* ------------------------------------------------------------ TDS register (Records > TDS Register)
       Every deduction of a period, from where it was made: TDS the company deducted (on a purchase bill, on a
       payment, on salaries through the payroll journal) against what it deposited, and TDS customers deducted from
       what they paid. The balances are those of the books: TDS Payable and TDS Receivable as at the end of the period. */
    tdsRows(r) {
      const inR = (d) => Books.inRange(d, r.a, r.b), contacts = Store.list('contacts'), contact = (n) => contacts.find(c => lower(c.name) === lower(n)) || {};
      const pan = (c) => /^\d{2}[A-Z]{5}\d{4}[A-Z]/i.test(String(c.gstin || '')) ? String(c.gstin).slice(2, 12).toUpperCase() : '';
      const ours = [], theirs = [], deposits = [];
      Store.list('purchases').forEach(p => { if (p.kind !== 'PUR' || !(num(p.tds) > 0) || !inR(p.date)) return; const c = contact(p.supplier); ours.push({ date: p.date, no: p.no || '', type: 'Purchase bill', party: p.supplier || '', pan: pan(c), section: Ledger.tdsSection(c.tdsSection, p.date), rate: num(p.tdsRate), base: num(p.taxable), tds: num(p.tds) }); });
      Store.list('journal').forEach(j => {
        if (!inR(j.date) || Books.isOpening(j)) return;
        const t = tdsOf(j), m = j.tds || {};
        if (t > 0) { const c = contact(j.party); (j.vtype === 'receipt' ? theirs : ours).push({ date: j.date, no: j.no || '', type: j.vtype === 'receipt' ? 'Receipt' : 'Payment', party: j.party || '', pan: pan(c), section: Ledger.tdsSection(m.section || c.tdsSection, j.date), rate: num(m.rate), base: num(m.base), tds: t }); return; }
        const salary = /payroll|salar|settlement/i.test(j.narration || '');
        (j.lines || []).forEach(l => {
          const a = lower(l.account), amt = U.round2(num(l.amount)); if (!amt) return;
          if (a === lower(TDS_PAY)) { if (l.side === 'Dr') deposits.push({ date: j.date, no: j.no || '', type: j.vtype === 'payment' ? 'Payment' : 'Journal', party: j.narration || 'TDS deposited', mode: j.mode || '', ref: j.bankRef || '', tds: amt }); else ours.push({ date: j.date, no: j.no || '', type: 'Journal', party: salary ? 'Employees' : (j.narration || ''), pan: '', section: salary ? '192 Salaries' : '', rate: 0, base: 0, tds: amt }); }
          else if (a === lower(TDS_RECV)) theirs.push({ date: j.date, no: j.no || '', type: l.side === 'Dr' ? 'Journal' : (j.vtype === 'receipt' ? 'Refund received' : 'Set off / adjusted'), party: j.narration || '', pan: '', section: '', rate: 0, base: 0, tds: l.side === 'Dr' ? amt : -amt });
        });
      });
      const byDate = (a, b) => U.dateMs(a.date) - U.dateMs(b.date) || String(a.no).localeCompare(String(b.no), undefined, { numeric: true });
      const bs = Books.balanceSheet(r.b), recv = bs.assets.filter(x => lower(x[0]) === lower(TDS_RECV)).reduce((s, x) => s + x[1], 0);
      return { ours: ours.sort(byDate), theirs: theirs.sort(byDate), deposits: deposits.sort(byDate), payable: U.round2(bs.tdsPayable), receivable: U.round2(recv) };
    },
    tdsRegister(p) {
      p = p || {};
      const r = p.range || Reports.periodRange(3), d = Money.tdsRows(r), sumOf = (l) => U.round2(l.reduce((s, x) => s + x.tds, 0));
      const tab = ['ours', 'theirs', 'deposits'].includes(p.tab) ? p.tab : (d.ours.length || !d.theirs.length ? 'ours' : 'theirs'), rows = d[tab];
      const kv = (k, v) => '<div>' + k + '</div><div class="v">' + v + '</div>';
      const chip = (k, label, n) => '<button class="btn sm ' + (tab === k ? '' : 'outline') + '" data-tab="' + k + '">' + label + ' (' + n + ')</button>';
      const dep = tab === 'deposits', headers = dep ? ['Date', 'No', 'Type', 'Particulars', 'Mode', 'Ref', '#Deposited'] : ['Date', 'No', 'Type', tab === 'ours' ? 'Deducted from' : 'Deducted by', 'PAN', 'Section', '#Rate %', '#Worked out on', '#TDS'];
      // Section by section, as the quarterly statement (26Q, 24Q) and Form 26AS group them
      const bySec = new Map(); if (!dep) rows.forEach(x => { const k = x.section || 'Section not given', o = bySec.get(k) || { n: 0, base: 0, tds: 0 }; o.n++; o.base += x.base; o.tds += x.tds; bySec.set(k, o); });
      const may = Companies.mayOpen('money') && Companies.mayWrite('journal');
      const root = App.view(App.header('TDS Register', '<div class="btnrow" style="margin:0"><button class="btn sm outline" id="tdPeriod">Period</button>' + (may && d.payable > 0.005 ? '<button class="btn sm red" id="tdPay" title="A payment voucher for the TDS deposited with the government (challan)">Deposit TDS</button>' : '') + (rows.length ? '<button class="btn sm green" id="tdXls">Export Excel</button>' : '') + '<button class="btn sm outline" id="tdMoney">Receipts &amp; Payments</button></div>') +
        '<div class="card white"><div class="bd"><div class="kv">' + kv('Period', esc(r.from + ' to ' + r.to)) + kv('TDS deducted by us', money(sumOf(d.ours))) + kv('Deposited', money(sumOf(d.deposits))) + kv('TDS payable as at ' + esc(r.to), '<b>' + money(d.payable) + '</b>') +
          kv('TDS deducted by customers', money(sumOf(d.theirs))) + kv('TDS receivable as at ' + esc(r.to), '<b>' + money(d.receivable) + '</b>') + '</div>' +
          '<div class="hint" style="margin-top:8px">TDS deducted in a month is deposited by the 7th of the next month (by 30 April for March). TDS customers deducted is claimed against income tax once it shows in Form 26AS. A receipt or a payment carries its TDS when the TDS box is ticked on it (Receipts &amp; Payments); a purchase bill carries the TDS of its supplier.</div></div></div>' +
        '<div class="btnrow">' + chip('ours', 'Deducted by us', d.ours.length) + chip('theirs', 'Deducted by customers', d.theirs.length) + chip('deposits', 'Deposits', d.deposits.length) + '</div>' +
        (bySec.size ? '<div class="tablewrap" style="margin-bottom:12px"><table class="list" id="tdSec"><thead><tr><th>Section</th><th class="num">Entries</th><th class="num">Worked out on</th><th class="num">TDS</th></tr></thead><tbody>' + Array.from(bySec.entries()).sort((a, b) => a[0].localeCompare(b[0])).map(e => '<tr><td class="left"><b>' + esc(e[0]) + '</b></td><td class="num">' + e[1].n + '</td><td class="num">' + (e[1].base ? money(e[1].base) : '-') + '</td><td class="num"><b>' + money(e[1].tds) + '</b></td></tr>').join('') + '</tbody></table></div>' : '') +
        listTable(headers, rows.map(x => '<tr>' + td('Date', esc(x.date)) + td('No', '<b>' + (U.noLink(x.no) || '-') + '</b>') + td('Type', esc(x.type)) + td(dep ? 'Particulars' : 'Party', '<b>' + esc(x.party || '-') + '</b>') +
          (dep ? td('Mode', esc(x.mode || '-')) + td('Ref', esc(x.ref || '-')) : td('PAN', esc(x.pan || '-')) + td('Section', esc(x.section || '-')) + td('Rate', x.rate ? esc(U.fmtQty(x.rate)) + '%' : '-', 'num') + td('Worked out on', x.base ? money(x.base) : '-', 'num')) + td(dep ? 'Deposited' : 'TDS', '<b>' + money(x.tds) + '</b>', 'num') + '</tr>')
          .concat(rows.length ? ['<tr class="total"><td class="left" colspan="' + (headers.length - 1) + '" data-l="">Total</td><td class="num" data-l="' + (dep ? 'Deposited' : 'TDS') + '">' + money(sumOf(rows)) + '</td></tr>'] : []),
          tab === 'ours' ? 'No TDS deducted in this period. Tick TDS on a payment, or mark the supplier for TDS so that its bills carry it.' : tab === 'theirs' ? 'No TDS deducted by customers in this period. Tick TDS on the receipt when a customer pays less the tax.' : 'No TDS deposited in this period.'));
      App.wireBack(root);
      const go = (extra) => App.go('tds', Object.assign({ range: p.range, tab }, extra));
      $('#tdPeriod').onclick = () => Reports.pickPeriod('TDS Register', r, (rg) => go({ range: rg }));
      $('#tdMoney').onclick = () => App.go('money');
      $$('[data-tab]', root).forEach(b => b.onclick = () => go({ tab: b.dataset.tab }));
      if ($('#tdPay')) $('#tdPay').onclick = () => Money.edit('payment', { party: TDS_PAY, amount: d.payable, narration: 'TDS deposited' }, () => go({}));
      if ($('#tdXls')) $('#tdXls').onclick = () => UI.xls('TDS_' + (dep ? 'Deposits' : tab === 'ours' ? 'Deducted' : 'Deducted_by_customers') + '_' + r.from.replace(/\//g, '-') + '_to_' + r.to.replace(/\//g, '-'), headers.map(h => h.replace('#', '')),
        rows.map(x => dep ? [x.date, x.no, x.type, x.party, x.mode, x.ref, x.tds] : [x.date, x.no, x.type, x.party, x.pan, x.section, x.rate || '', x.base || '', x.tds]).concat([dep ? ['', '', '', 'Total', '', '', sumOf(rows)] : ['', '', '', 'Total', '', '', '', U.round2(rows.reduce((s, x) => s + x.base, 0)), sumOf(rows)]]));
    },
    KIND, amountOf, cashOf, tdsOf, tdsCalc, tdsLabel, tdsRatio, TDS_RECV, TDS_PAY, vouchers, nextNo, lines, stmtKey, bankOf
  };
  App.routes.money = (p) => Money.open(p);
  App.routes.tds = (p) => Money.tdsRegister(p);
  global.Money = Money;
})(window);
