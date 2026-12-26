/* BlitzBook web portal - Training: the credit on goods held in stock - Form GST ITC-01, which claims it, and Form GST
   ITC-03, which pays it back. Practice only, like the rest of the group (training.js).

   ITC-01

   Who claims it (section 18(1)), and the day whose stock counts (the day before):
     (a) a person who applied for registration within 30 days of becoming liable - the day the liability arose
     (b) a person registered voluntarily                                         - the day of the grant
     (c) a person who left the composition scheme (Form GST CMP-04)              - the day of the withdrawal
   Under (c) capital goods count too, their credit less 5% for each quarter or part of one since the invoice (rule 40).
   Filed within 30 days of that day; no credit on an invoice more than a year old (section 18(2)); above ₹2,00,000 a
   chartered or cost accountant certifies it.

   Kept on the registration: draft01 = { items, ca } until it is filed as itc01 = { kind, date, items, ca, credit, at, arn }.
   The credit is in the electronic credit ledger from then on (openingLedgers, training.js).

   ITC-03   on joining the composition scheme (section 18(4), rule 44; Form GST CMP-02 in traincomp.js), within 60 days of
            the beginning of the year: the credit on inputs, and on capital goods for the months left of a life of 60.
            The form shows the value of capital goods less 5% for each quarter or part of one. Goods without an
            invoice are at the market price, certified by an accountant (rule 44(5)). It is debited to the credit
            ledger as it stood when the scheme was joined, the rest to the cash ledger; what is left of the credit
            lapses. Kept as draft03 and itc03 = { items, ca, due, pay, at, arn }. */
(function (global) {
  'use strict';
  const { r2, uid, fmtD, load, save, fieldsHtml, fieldsRead, fieldsBad, otp, frame, go, card, kvs, table, TAXK, TAXL, UQCS, homeOf, bizOf, newArn, regOf, fpOf, fpLabel, isCancelled, retKey, periodsBefore, openingLedgers } = Training.kit;
  const { esc, num } = U, money = U.money, DAY = 86400000, MOST = 200000;
  const KIND = { a: 'Section 18(1)(a): registration applied for within 30 days of becoming liable', b: 'Section 18(1)(b): voluntary registration', c: 'Section 18(1)(c): withdrawal from the composition scheme' };
  const T7 = [['INP', 'Inputs held in stock'], ['SEMI', 'Inputs contained in semi-finished or finished goods held in stock'], ['CAP', 'Capital goods in stock']];
  const addMonths = (ms, n) => { const t = new Date(ms); return new Date(t.getFullYear(), t.getMonth() + n, t.getDate()).getTime(); };

  // The claim a registration may make: { kind, date (ms) }, or { no: why it may not }
  function claimOf(r) {
    const bz = bizOf(r), from = U.dateMs(bz.liability) || 0, sent = num(r.submittedAt || r.approvedAt);
    if (bz.composition) return { no: 'This registration is under the composition scheme, which takes no input tax credit. The claim is made after leaving it in Form GST CMP-04.' };
    if (r.cmp04) return { kind: 'c', date: U.dateMs(r.cmp04.date) };
    if (bz.reason === 'Voluntary Basis') { const t = new Date(num(r.approvedAt)); return { kind: 'b', date: new Date(t.getFullYear(), t.getMonth(), t.getDate()).getTime() }; }
    if (!from) return { no: 'Business Details gives no date on which liability to register arises: the credit of section 18(1)(a) is on the stock of the day before it.' };
    if (sent > from + 31 * DAY) return { no: 'The registration was applied for on ' + fmtD(new Date(sent)) + ', more than 30 days after the liability arose (' + fmtD(new Date(from)) + '): section 18(1)(a) gives the credit only to a person who applied within 30 days.' };
    return { kind: 'a', date: from };
  }
  // The quarters, a part of one counted whole, from an invoice to the day of the claim; and the credit of a line
  const quartersOf = (inv, date) => { let q = 0; while (addMonths(inv, 3 * q) < date && q < 60) q++; return q; };
  const cutOf = (i, date) => i.tb === 'CAP' ? Math.min(100, 5 * quartersOf(U.dateMs(i.date), date)) : 0;
  const creditOf = (i, date) => { const k = 1 - cutOf(i, date) / 100, o = {}; TAXK.forEach(t => { o[t] = r2(num(i[t]) * k); }); return o; };
  const sumOf = (items, date) => { const o = {}; TAXK.forEach(t => { o[t] = r2((items || []).reduce((s, i) => s + creditOf(i, date)[t], 0)); }); return o; };
  const total = (o) => r2(TAXK.reduce((s, t) => s + num(o[t]), 0));

  // What is wrong with a line: [field, words], or null
  function lineError(o, r, c, at) {
    const d = U.dateMs(o.date);
    if (o.tb === 'CAP' && c.kind !== 'c') return ['tb', 'Capital goods count only on leaving the composition scheme (section 18(1)(c))'];
    if (o.gstin === r.gstin) return ['gstin', 'The supplier is another registration, not this one'];
    if (d >= c.date) return ['date', 'The stock is that of ' + fmtD(new Date(c.date - DAY)) + ': the invoice cannot be of a later day'];
    if (addMonths(d, 12) < at) return ['date', 'No credit is taken after one year from the date of the invoice (section 18(2))'];
    if (!(num(o.qty) > 0)) return ['qty', 'Give the quantity']; if (!(num(o.val) > 0)) return ['val', 'Give the value'];
    if (TAXK.some(t => num(o[t]) < 0)) return ['iamt', 'An amount cannot be negative'];
    if (num(o.iamt) > 0 && num(o.camt) + num(o.samt) > 0) return ['iamt', 'An invoice has integrated tax, or central and State tax, not both'];
    if (Math.abs(num(o.camt) - num(o.samt)) > 0.01) return ['samt', 'Central tax and State tax are equal'];
    const t = total(o); if (!(t > 0)) return ['iamt', 'Give the tax charged on the invoice']; if (t > num(o.val)) return ['iamt', 'The tax is more than the value'];
    return null;
  }
  function claimError(r, f, at) {
    const c = claimOf(r); if (c.no) return ['', c.no]; if (isCancelled(r)) return ['', 'The registration is cancelled'];
    if (!(f.items || []).length) return ['', 'Add the goods held in stock'];
    for (const i of f.items) { const e = lineError(i, r, c, at); if (e) return ['', i.desc + ' (' + i.inv + '): ' + e[1]]; }
    const ca = f.ca || {}; if (total(sumOf(f.items, c.date)) > MOST) for (const [k, w] of [['name', 'the name of the certifying accountant'], ['firm', 'the name of the firm'], ['no', 'the membership number'], ['date', 'the date of the certificate']]) if (!ca[k]) return [k, 'A claim above ' + money(MOST) + ' is certified: give ' + w];
    if (ca.date && U.dateMs(ca.date) > at) return ['date', 'The certificate cannot be of a day to come'];
    return null;
  }

  const LINE = (kind) => [{ k: 'tb', t: 'Goods', ty: 'sel', o: T7.filter(t => t[0] !== 'CAP' || kind === 'c'), req: true, span: true }, { k: 'gstin', t: 'GSTIN of the supplier', req: true, pat: 'gstin', up: true }, { k: 'inv', t: 'Invoice / Bill of Entry No.', req: true, up: true }, { k: 'date', t: 'Invoice / Bill of Entry Date', ty: 'date', req: true }, { k: 'desc', t: 'Description of the goods', req: true },
    { k: 'uqc', t: 'Unit Quantity Code (UQC)', ty: 'sel', o: UQCS, req: true }, { k: 'qty', t: 'Quantity', ty: 'num', req: true }, { k: 'val', t: 'Value (as adjusted by debit / credit notes)', ty: 'num', req: true, span: true }, { ty: 'head', t: 'Tax charged on the invoice' }].concat(TAXK.map(k => ({ k, t: TAXL[k], ty: 'num' })));
  const CA = [{ k: 'firm', t: 'Name of the firm issuing the certificate' }, { k: 'name', t: 'Name of the certifying Chartered Accountant / Cost Accountant' }, { k: 'no', t: 'Membership number' }, { k: 'date', t: 'Date of issue of the certificate', ty: 'date' }];

  const Itc01 = {
    claimOf, lineError, claimError, sumOf, cutOf,
    open(id) {
      const d = load(), r = regOf(d, id); if (!r || r.status !== 'approved') return Training.Reg.list();
      const filed = r.itc01, f = filed || Object.assign({ items: [], ca: {} }, r.draft01), c = filed ? { kind: filed.kind, date: U.dateMs(filed.date) } : claimOf(r), crumbs = ['Home', 'Services', 'Returns', 'ITC Forms', 'GST ITC-01'], who = [['GSTIN', '<b>' + esc(r.gstin) + '</b>'], ['Legal Name', esc(r.a.legal)], ['Trade Name', esc(bizOf(r).trade || '-')]];
      if (c.no) { frame('Training: ITC-01', 'gstreg', card('Declaration for claim of input tax credit under section 18(1) (Form GST ITC-01)', kvs(who) + '<div class="trn-ban" id="icNo" style="margin-top:10px">' + esc(c.no) + '</div><div class="btnrow"><button class="btn outline" id="icBack">Back</button></div>'), crumbs); $('#icBack').onclick = () => go({ tab: 'gstreg' }); return; }
      const sum = sumOf(f.items, c.date), put = (fn) => { const x = load(), y = regOf(x, id); y.draft01 = Object.assign({ items: [], ca: {} }, y.draft01); fn(y.draft01); save(x); }, again = () => go({ tab: 'gstreg', id, step: 'itc01' }), last = new Date(c.date + 30 * DAY);
      const T = T7.filter(t => t[0] !== 'CAP' || c.kind === 'c'), rows = (tb) => f.items.filter(i => i.tb === tb).map(i => { const k = creditOf(i, c.date), cut = cutOf(i, c.date);
        return '<tr><td>' + esc(i.gstin) + '</td><td>' + esc(i.inv) + '<div class="small muted">' + esc(i.date) + '</div></td><td class="left">' + esc(i.desc) + (cut ? '<div class="small muted">Tax ' + money(total(i)) + ' less ' + cut + '%</div>' : '') + '</td><td>' + esc(i.qty + ' ' + String(i.uqc).split('-')[0]) + '</td><td class="num">' + money(num(i.val)) + '</td>' + TAXK.map(t => '<td class="num">' + money(k[t]) + '</td>').join('') + (filed ? '' : '<td class="actions"><button class="btn sm outline" data-ie="' + i.id + '">Edit</button><button class="btn sm red" data-id="' + i.id + '">Delete</button></td>') + '</tr>'; });
      const tables = (edit) => T.map((t, n) => '<div class="trn-sub" style="margin:10px 0 6px">' + (n + 1) + '. ' + esc(t[1]) + (t[0] === 'CAP' ? ' (credit less 5% for each quarter or part of one since the invoice)' : '') + '</div>' + table(['GSTIN of supplier', 'Invoice', 'Description', 'Quantity', '#Value (₹)'].concat(TAXK.map(k => '#' + TAXL[k] + ' (₹)'), edit ? [''] : []), rows(t[0]), 'ic' + t[0], 'No goods here.')).join('') +
        '<div class="trn-sub" style="margin:10px 0 6px">Credit claimed</div>' + table(TAXK.map(k => '#' + TAXL[k] + ' (₹)').concat(['#Total (₹)']), ['<tr>' + TAXK.map(k => '<td class="num">' + money(sum[k]) + '</td>').join('') + '<td class="num" id="icSum"><b>' + money(total(sum)) + '</b></td></tr>'], 'icTot');
      const info = who.concat([['Claim under', esc(KIND[c.kind])], [{ a: 'Date from which the liability to pay tax arose', b: 'Date of grant of registration', c: 'Date of withdrawal from the composition scheme' }[c.kind], esc(fmtD(new Date(c.date)))], ['Stock held on', esc(fmtD(new Date(c.date - DAY)))], ['To be filed by', esc(fmtD(last))], ['Status', filed ? '<span class="pill ok">Filed</span>   ARN ' + esc(filed.arn) + ' on ' + esc(fmtD(new Date(filed.at))) : '<span class="pill warn">Not Filed</span>']]);
      const root = frame('Training: ITC-01', 'gstreg', card('Declaration for claim of input tax credit under section 18(1) (Form GST ITC-01)', kvs(info)) +
        card('7. Details of the goods held in stock', (filed ? '' : '<div class="btnrow"><button class="btn sm green" id="icAdd">Add Goods</button></div><div class="hint">Each line is an invoice that came with tax. No credit is taken on an invoice more than a year old.</div>') + tables(!filed)) +
        card('8. Particulars of the certifying accountant', '<div class="hint" style="margin-bottom:6px">Asked for when the claim is above ' + money(MOST) + '.</div>' + fieldsHtml(CA, f.ca || {}, 'ic_')) +
        card('9. Verification', (filed ? '' : UI.check('icOk', 'I hereby solemnly affirm and declare that the information given herein above is true and correct to the best of my knowledge and belief and nothing has been concealed therefrom.', false)) + '<div class="btnrow"><button class="btn outline" id="icBack">Back</button><span style="margin-left:auto"></span><button class="btn outline" id="icPrint">Preview</button>' + (filed ? '' : '<button class="btn green" id="icGo">File ITC-01 with EVC</button>') + '</div>'), crumbs);
      $('#icBack').onclick = () => go({ tab: 'gstreg' });
      $('#icPrint').onclick = () => Print.show(Training.Comp.paper('GST ITC-01', 'Declaration for claim of input tax credit under sub-section (1) of section 18', r, KIND[c.kind] + '. Stock held on ' + fmtD(new Date(c.date - DAY)), filed ? { status: 'Filed', arn: filed.arn } : { status: 'Not Filed' }, tables(false)));
      if (filed) { CA.forEach(k => { $('#ic_' + k.k).disabled = true; }); return; }
      const keep = () => put(x => { x.ca = fieldsRead(CA, root, 'ic_', {}); });
      const line = (old) => { const specs = LINE(c.kind); UI.modal({ title: old ? 'Edit goods' : 'Add goods', wide: true, body: fieldsHtml(specs, old || {}, 'il_'), buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Save', cls: 'green', onClick: (bg) => {
        const o = fieldsRead(specs, bg, 'il_', old || {}); if (fieldsBad(specs, o, bg, 'il_')) return false; const bad = lineError(o, r, c, Date.now()); if (bad) { UI.mark('il_' + bad[0], true, bg); UI.toast(bad[1], 7000); return false; }
        o.id = o.id || uid(); keep(); put(x => { const k = x.items.findIndex(i => i.id === o.id); if (k < 0) x.items.push(o); else x.items[k] = o; }); again();
      } }] }); };
      $('#icAdd').onclick = () => line(null); $$('[data-ie]', root).forEach(b => b.onclick = () => line(f.items.find(i => i.id === b.dataset.ie))); $$('[data-id]', root).forEach(b => b.onclick = () => { keep(); put(x => { x.items = x.items.filter(i => i.id !== b.dataset.id); }); again(); });
      $('#icGo').onclick = () => {
        $$('.err', root).forEach(el => el.classList.remove('err')); keep(); const y = regOf(load(), id), bad = claimError(y, y.draft01, Date.now());
        if (bad) { if (bad[0]) { UI.mark('ic_' + bad[0], true, root); UI.toast(bad[1], 7000); } else UI.alert('ITC-01', bad[1] + '.'); return; }
        if (!UI.val('icOk', root)) { UI.toast('Tick the declaration to file'); return; }
        otp('File ITC-01 with EVC', 'Enter the OTP sent to the mobile number and email of the authorised signatory.', () => {
          const x = load(), z = regOf(x, id), k = claimOf(z), cr = sumOf(z.draft01.items, k.date), late = Date.now() > last.getTime() + DAY, t = new Date(k.date);
          z.itc01 = { kind: k.kind, date: fmtD(t), items: z.draft01.items, ca: z.draft01.ca, credit: cr, at: Date.now(), arn: newArn(homeOf(z)) }; delete z.draft01; save(x); again();
          UI.modal({ title: 'ITC-01 is filed', body: '<p>The Application Reference Number is</p><p class="trn-num" id="icArn">' + esc(z.itc01.arn) + '</p><p><b>' + esc(money(total(cr))) + '</b> is credited to the electronic credit ledger. It is there for the next GSTR-3B that is filed, from that of ' + esc(fpLabel(fpOf(t.getMonth(), t.getFullYear()))) + '.</p><p class="hint">It is not shown again in table 4 of GSTR-3B.</p>' + (late ? '<p class="red">It was due by ' + esc(fmtD(last)) + ', 30 days after the day of the claim. The real portal takes it later only when the time is extended by a notification.</p>' : ''), buttons: [{ label: 'OK', cls: 'green' }] });
        });
      };
    }
  };

  // ============================================================ Form GST ITC-03
  const T5 = [['5a', 'Inputs held in stock (where invoice is available)'], ['5b', 'Inputs contained in semi-finished and finished goods held in stock (where invoice is available)'], ['5c', 'Capital goods held in stock (where invoice is available)'], ['5d', 'Inputs held in stock, and as contained in semi-finished / finished goods held in stock (where invoice is not available)'], ['5e', 'Capital goods held in stock (where invoice is not available)']];
  const bare = (tb) => tb === '5d' || tb === '5e', isCap = (tb) => tb === '5c' || tb === '5e', dateOf = (r) => U.dateMs(r.cmp02.date), dueOf = (r) => fmtD(new Date(dateOf(r) + 59 * DAY));
  // The whole months left of the 60 of a capital good: a part of a month used counts as used
  const monthsLeft = (inv, date) => { let m = 0; while (m < 60 && addMonths(inv, m) < date) m++; return 60 - m; };
  const back = (i, date) => { const k = isCap(i.tb) ? monthsLeft(U.dateMs(i.date), date) / 60 : 1, o = {}; TAXK.forEach(t => { o[t] = r2(num(i[t]) * k); }); return o; };
  const valueOf = (i, date) => isCap(i.tb) ? r2(num(i.val) * Math.max(0, 100 - 5 * quartersOf(U.dateMs(i.date), date)) / 100) : num(i.val);
  const dueSum = (items, date) => { const o = {}; TAXK.forEach(t => { o[t] = r2((items || []).reduce((s, i) => s + back(i, date)[t], 0)); }); return o; };
  /* Table 6: each tax from the credit of its own head, then as the form allows - Central and State tax from integrated tax,
     integrated tax from Central and then State tax, cess from cess alone - and the rest in cash. rows: [tax, ledger, head, amount] */
  function payOf(due, ledger) {
    const left = {}, rows = [], cash = {}; TAXK.forEach(k => { left[k] = Math.max(0, num(ledger[k])); cash[k] = num(due[k]); });
    const use = (tax, head) => { const x = r2(Math.min(cash[tax], left[head])); if (x > 0) { rows.push([tax, 'Credit Ledger', head, x]); cash[tax] = r2(cash[tax] - x); left[head] = r2(left[head] - x); } };
    TAXK.forEach(k => use(k, k)); use('iamt', 'camt'); use('iamt', 'samt'); use('camt', 'iamt'); use('samt', 'iamt');
    TAXK.forEach(k => { if (cash[k] > 0) rows.push([k, 'Cash Ledger', k, cash[k]]); });
    return { rows, cash: total(cash), credit: r2(total(due) - total(cash)), lapse: left };
  }
  function line3Error(o, r) {
    const d = U.dateMs(o.date), date = dateOf(r);
    if (!bare(o.tb) && (!o.gstin || !o.inv || !o.date)) return [!o.gstin ? 'gstin' : !o.inv ? 'inv' : 'date', 'Table ' + o.tb + ' gives the GSTIN of the supplier and the number and date of the invoice (goods without one go to 5d or 5e)'];
    if (bare(o.tb) && o.inv) return ['inv', 'Table ' + o.tb + ' is for goods without an invoice: clear its number']; if (o.tb === '5d' && o.date) return ['date', 'No date is given in table 5d: clear it'];
    if (o.tb === '5e' && !o.date) return ['date', 'Give the day the goods were bought, as near as it is known: the months of use follow from it'];
    if (o.gstin && o.gstin === r.gstin) return ['gstin', 'The supplier is another registration, not this one'];
    if (d && d >= date) return ['date', 'The stock is that of ' + fmtD(new Date(date - DAY)) + ': the goods cannot be of a later day'];
    if (!(num(o.qty) > 0)) return ['qty', 'Give the quantity']; if (!(num(o.val) > 0)) return ['val', 'Give the value'];
    if (TAXK.some(t => num(o[t]) < 0)) return ['iamt', 'An amount cannot be negative']; if (num(o.iamt) > 0 && num(o.camt) + num(o.samt) > 0) return ['iamt', 'A purchase has integrated tax, or central and State tax, not both'];
    if (Math.abs(num(o.camt) - num(o.samt)) > 0.01) return ['samt', 'Central tax and State tax are equal']; const t = total(o); if (!(t > 0)) return ['iamt', 'Give the credit taken on these goods']; if (t > num(o.val)) return ['iamt', 'The credit is more than the value'];
    return null;
  }
  function pay3Error(d, r, f, at) {
    const date = new Date(dateOf(r)), want = periodsBefore(r, fpOf(date.getMonth(), date.getFullYear())).filter(p => (d.gst.rets[retKey(r.gstin, p, '3B')] || {}).status !== 'Filed' && new Date(+p.slice(2) + 3, +p.slice(0, 2), 20).getTime() > at);
    if (want.length) return ['', 'GSTR-3B of ' + want.slice(0, 4).map(fpLabel).join(', ') + (want.length > 4 ? ' and ' + (want.length - 4) + ' more' : '') + ' is not filed: the credit ledger this is paid from follows from the returns up to ' + fmtD(new Date(date - DAY))];
    if (!f.nil && !(f.items || []).length) return ['', 'Add the goods held in stock, or tick that there were none (NIL)']; if (f.nil && (f.items || []).length) return ['', 'NIL is ticked and table 5 has goods: delete them, or untick it'];
    for (const i of f.items || []) { const e = line3Error(i, r); if (e) return ['', i.desc + ': ' + e[1]]; }
    const ca = f.ca || {}; if ((f.items || []).some(i => bare(i.tb))) for (const [k, w] of [['firm', 'the name of the firm'], ['name', 'the name of the certifying accountant'], ['no', 'the membership number'], ['date', 'the date of the certificate']]) if (!ca[k]) return [k, 'Goods without an invoice are certified (rule 44(5)): give ' + w];
    if (ca.date && U.dateMs(ca.date) > at) return ['date', 'The certificate cannot be of a day to come'];
    return null;
  }
  const LINE3 = () => [{ k: 'tb', t: 'Table', ty: 'sel', o: T5.map(t => [t[0], t[0] + ': ' + t[1]]), req: true, span: true }, { k: 'gstin', t: 'GSTIN of the supplier', pat: 'gstin', up: true }, { k: 'inv', t: 'Invoice / Bill of Entry No.', up: true }, { k: 'date', t: 'Invoice / Bill of Entry Date (5e: day of purchase)', ty: 'date' }, { k: 'desc', t: 'Description of the goods', req: true },
    { k: 'uqc', t: 'Unit Quantity Code (UQC)', ty: 'sel', o: UQCS, req: true }, { k: 'qty', t: 'Quantity', ty: 'num', req: true }, { k: 'val', t: 'Value (as adjusted by debit / credit notes; market price without an invoice)', ty: 'num', req: true, span: true }, { ty: 'head', t: 'Input tax credit taken on it, in full' }].concat(TAXK.map(k => ({ k, t: TAXL[k], ty: 'num' })));
  const Itc03 = {
    dueOf, monthsLeft, payOf, dueSum, line3Error, pay3Error,
    open(id) {
      const d = load(), r = regOf(d, id); if (!r || r.status !== 'approved' || !r.cmp02) return Training.Reg.list();
      const filed = r.itc03, f = filed || Object.assign({ nil: false, items: [], ca: {} }, r.draft03), date = dateOf(r), t = new Date(date), due = filed ? filed.due : dueSum(f.items, date), ledger = filed ? filed.ledger : openingLedgers(d, r.gstin, fpOf(t.getMonth(), t.getFullYear()), true).credit, pay = filed ? filed.pay : payOf(due, ledger);
      const put = (fn) => { const x = load(), y = regOf(x, id); y.draft03 = Object.assign({ nil: false, items: [], ca: {} }, y.draft03); fn(y.draft03); save(x); }, again = () => go({ tab: 'gstreg', id, step: 'itc03' });
      const rows = (tb, edit) => f.items.filter(i => i.tb === tb).map(i => { const k = back(i, date); return '<tr><td>' + esc(i.gstin || '-') + '</td><td>' + esc(i.inv || '-') + (i.date ? '<div class="small muted">' + esc(i.date) + '</div>' : '') + '</td><td class="left">' + esc(i.desc) + (isCap(tb) ? '<div class="small muted">Credit ' + money(total(i)) + ' x ' + monthsLeft(U.dateMs(i.date), date) + ' / 60 months</div>' : '') + '</td><td>' + esc(i.qty + ' ' + String(i.uqc).split('-')[0]) + '</td><td class="num">' + money(valueOf(i, date)) + '</td>' + TAXK.map(x => '<td class="num">' + money(k[x]) + '</td>').join('') + (edit ? '<td class="actions"><button class="btn sm outline" data-te="' + i.id + '">Edit</button><button class="btn sm red" data-td="' + i.id + '">Delete</button></td>' : '') + '</tr>'; });
      const t5 = (edit) => T5.map(x => '<div class="trn-sub" style="margin:10px 0 6px">' + x[0].replace(/(\d)(.)/, '$1 ($2)') + ' ' + esc(x[1]) + '</div>' + table(['GSTIN of supplier', 'Invoice', 'Description', 'Quantity', '#Value (₹)'].concat(TAXK.map(k => '#' + TAXL[k] + ' (₹)'), edit ? [''] : []), rows(x[0], edit), 'it' + x[0], 'No goods here.')).join('');
      const t6 = () => table(['Description', '#Tax payable (₹)', 'Paid through', 'Credit of', '#Amount paid (₹)'], pay.rows.map(x => '<tr><td class="left">' + TAXL[x[0]] + '</td><td class="num">' + money(due[x[0]]) + '</td><td>' + x[1] + '</td><td>' + (x[1] === 'Cash Ledger' ? '-' : TAXL[x[2]]) + '</td><td class="num">' + money(x[3]) + '</td></tr>').concat(pay.rows.length ? ['<tr class="total"><td class="left">Total</td><td class="num" id="itDue">' + money(total(due)) + '</td><td></td><td></td><td class="num">' + money(r2(pay.credit + pay.cash)) + '</td></tr>'] : []), 'it6', 'Nothing is payable.') + '<div class="hint" id="itLapse">In the credit ledger on ' + esc(fmtD(new Date(date - DAY))) + ': ' + money(total(ledger)) + '. ' + (total(pay.lapse) > 0 ? '<b>' + money(total(pay.lapse)) + ' is left after this payment, and it lapses</b> (section 18(4)).' : 'Nothing of it is left after this payment.') + '</div>';
      const root = frame('Training: ITC-03', 'gstreg', card('Declaration for intimation of ITC reversal / payment of tax on goods held in stock under section 18(4) (Form GST ITC-03)', kvs([['1. GSTIN', '<b>' + esc(r.gstin) + '</b>'], ['2. Legal name', esc(r.a.legal)], ['3. Trade name, if any', esc(bizOf(r).trade || '-')], ['4(a). Application to opt for the composition scheme', 'ARN ' + esc(r.cmp02.arn) + ', filed on ' + esc(fmtD(new Date(r.cmp02.at)))], ['Composition scheme from', esc(r.cmp02.date)], ['Stock held on', esc(fmtD(new Date(date - DAY)))], ['To be filed by', esc(dueOf(r))], ['Status', filed ? '<span class="pill ok">Filed</span>   ARN ' + esc(filed.arn) + ' on ' + esc(fmtD(new Date(filed.at))) : '<span class="pill warn">Not Filed</span>']])) +
        card('5. Details of stock on which input tax credit is to be paid', UI.check('itNil', 'NIL: nothing was held in stock on which credit was taken', !!f.nil) + (filed ? '' : '<div class="btnrow"><button class="btn sm green" id="itAdd">Add Goods</button></div>') + t5(!filed) + '<div class="hint">If the invoice of an input cannot be told, first in first out is followed. Capital goods: the credit is paid for the months left of a life of 60, and the value is shown less 5% for each quarter or part of one since the invoice.</div>') +
        card('6. Amount of ITC payable and paid', t6()) +
        card('Certificate of the accountant', '<div class="hint" style="margin-bottom:6px">For goods without an invoice (5d, 5e).</div>' + fieldsHtml(CA, f.ca || {}, 'it_')) +
        card('7. Verification', (filed ? '' : UI.check('itOk', 'I hereby solemnly affirm and declare that the information given hereinabove is true and correct to the best of my knowledge and belief and nothing has been concealed therefrom.', false)) + '<div class="btnrow"><button class="btn outline" id="itBack">Back</button><span style="margin-left:auto"></span><button class="btn outline" id="itPrint">Preview</button>' + (filed ? '' : '<button class="btn green" id="itGo">Pay and file with EVC</button>') + '</div>'), ['Home', 'Services', 'Returns', 'ITC Forms', 'GST ITC-03']);
      $('#itBack').onclick = () => go({ tab: 'gstreg' });
      $('#itPrint').onclick = () => Print.show(Training.Comp.paper('GST ITC-03', 'Declaration for intimation of ITC reversal / payment of tax under sub-section (4) of section 18', r, 'Composition scheme from ' + r.cmp02.date + ', ARN ' + r.cmp02.arn, filed ? { status: 'Filed', arn: filed.arn } : { status: 'Not Filed' }, '<p><b>5. Details of stock</b></p>' + t5(false) + '<p><b>6. Amount of ITC payable and paid</b></p>' + t6()));
      if (filed) { $('#itNil').disabled = true; CA.forEach(k => { $('#it_' + k.k).disabled = true; }); return; }
      const keep = () => put(x => { x.nil = !!UI.val('itNil', root); x.ca = fieldsRead(CA, root, 'it_', {}); });
      const line = (old) => { const specs = LINE3(); UI.modal({ title: old ? 'Edit goods' : 'Add goods', wide: true, body: fieldsHtml(specs, old || {}, 'iq_'), buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Save', cls: 'green', onClick: (bg) => {
        const o = fieldsRead(specs, bg, 'iq_', old || {}); if (fieldsBad(specs, o, bg, 'iq_')) return false; const bad = line3Error(o, r); if (bad) { UI.mark('iq_' + bad[0], true, bg); UI.toast(bad[1], 7000); return false; }
        o.id = o.id || uid(); keep(); put(x => { const k = x.items.findIndex(i => i.id === o.id); if (k < 0) x.items.push(o); else x.items[k] = o; x.nil = false; }); again();
      } }] }); };
      $('#itAdd').onclick = () => line(null); $$('[data-te]', root).forEach(b => b.onclick = () => line(f.items.find(i => i.id === b.dataset.te))); $$('[data-td]', root).forEach(b => b.onclick = () => { keep(); put(x => { x.items = x.items.filter(i => i.id !== b.dataset.td); }); again(); });
      $('#itGo').onclick = () => {
        $$('.err', root).forEach(el => el.classList.remove('err')); keep(); const x0 = load(), y = regOf(x0, id), bad = pay3Error(x0, y, y.draft03, Date.now());
        if (bad) { if (bad[0]) { UI.mark('it_' + bad[0], true, root); UI.toast(bad[1], 7000); } else UI.alert('ITC-03', bad[1] + '.'); return; }
        if (!UI.val('itOk', root)) { UI.toast('Tick the declaration to file'); return; }
        otp('Pay and file with EVC', 'Enter the OTP sent to the mobile number and email of the authorised signatory. ' + money(pay.credit) + ' is debited to the credit ledger' + (pay.cash > 0 ? ' and ' + money(pay.cash) + ' to the cash ledger' : '') + '.', () => {
          const x = load(), z = regOf(x, id); z.itc03 = { nil: !!z.draft03.nil, items: z.draft03.items, ca: z.draft03.ca, due, ledger, pay, at: Date.now(), arn: newArn(homeOf(z)) }; delete z.draft03; save(x); again(); const late = Date.now() > date + 60 * DAY;
          UI.modal({ title: 'ITC-03 is filed', body: '<p>The Application Reference Number is</p><p class="trn-num" id="itArn">' + esc(z.itc03.arn) + '</p><p><b>' + esc(money(total(due))) + '</b> is paid back: ' + esc(money(pay.credit)) + ' from the electronic credit ledger and ' + esc(money(pay.cash)) + ' in cash.' + (total(pay.lapse) > 0 ? ' The credit left, ' + esc(money(total(pay.lapse))) + ', lapses.' : '') + '</p><p class="hint">In the practice the cash is noted here: no challan is made for it.</p>' + (late ? '<p class="red">It was due by ' + esc(dueOf(z)) + ', within 60 days of the beginning of the year.</p>' : ''), buttons: [{ label: 'OK', cls: 'green' }] });
        });
      };
    }
  };
  Object.assign(Training, { Itc01, Itc03 });
})(window);
