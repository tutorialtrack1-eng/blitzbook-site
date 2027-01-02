/* BlitzBook web portal - Training: income tax of those who are not individuals, and the statutory forms.

   ITR-5  a firm or an LLP: the Profit and Loss Account (it can be filled from the books kept here, as in ITR-3) with
          the interest and the remuneration of the partners (section 40(b)), a speculative business kept apart, the
          balance sheet, house property and other sources, capital gains, the losses brought forward, tax at 30% and
          the gains at their own rates, surcharge of 12% above ₹1 crore, and the alternate minimum tax of section 115JC
          (18.5%) where a deduction of heading C of Chapter VI-A (here 80JJAA) is claimed.
   ITR-6  a company: the same sections; tax at 25% (turnover of 2023-24 up to ₹400 crore) or 30%, or at 22% under
          section 115BAA and 15% under section 115BAB (Form 10-IC, Form 10-ID); surcharge of 7% above ₹1 crore and 12%
          above ₹10 crore, 10% under the two sections; and the minimum alternate tax of section 115JB (15% of the book
          profit, not under the two sections) with its credit.
   ITR-7  a charitable or religious trust registered u/s 12AB: the income before sections 11 and 12, the 15% set apart,
          what is applied, deemed applied (Form 9A) and accumulated (Form 10), anonymous donations at 30% (section
          115BBC), the rest at the slab rates of an association of persons, and the audit report (Form 10B / 10BB).
   Each can be filed as an updated return (section 139(8A), ITR-U): trainitax.js, updRate.
   The returns are those of the Income-tax Act, 1961 for assessment year 2026-27, its last.

   Income Tax Forms (Training.ITForms, on the first screen of Income Tax): Form 10-IEA (the old regime with business
   income), Form 10E (relief u/s 89 for arrears of salary), Form 67 (credit for tax paid abroad), Form 10BA (rent paid,
   section 80GG), Form 15G and Form 15H (no deduction of tax at source), Form 10-IC and Form 10-ID (a company's option
   for section 115BAA or 115BAB); and, numbered anew from 1 April 2026 by the Income-tax Rules, 2026, Form 93 and Form 94
   (49A: the application for a PAN, which allots a dummy one), Form 26 (3CA / 3CB / 3CD: the tax audit report), Form 39
   (10E), Form 31 (10BA) and Form 44 (67), named with the old number in brackets. The last four are for tax year
   2026-27, under the Income-tax Act, 2025; Form 10E, 10BA and 67 stay for assessment year 2026-27. Each is checked against its rule, worked out where it has a figure, and given an
   acknowledgement number. Kept in training.it.forms (appformat.js: trn:itf:<id>).
   Added on 30 Dec 2026, for assessment year 2026-27: Form 29B, 29C, 10DA and 3CEB (reports of an accountant), Form 10,
   9A, 10B, 10BB and 10BD (trusts), Form 10F (a non-resident), Form 35 and Form 36 (appeals) and Form 68 (immunity).

   What it shares with trainitax.js comes from Training.itx; that file asks this one through Training.ITaxOrg. */
(function (global) {
  'use strict';
  const { r2, digits, uid, fmtD, load, save, fieldsHtml, fieldsRead, fieldsBad, otp, frame, go, card, kvs, table, ageAt } = Training.kit;
  const { esc, num } = U, money = U.money, DAY = 86400000;
  const { AY, FORMS, SECTIONS, slabTax, oldSlabs, months, dueDate, setOff, CG, gainOf, GAINS, LONG, SPECIAL, profit, specOf, updRate, updSpecs, N, H, baseSpecs, fullName, statusOf } = Training.itx;
  const pos = (v) => Math.max(0, num(v)), sum = (o) => r2(Object.keys(o).reduce((s, k) => s + num(o[k]), 0)), round10 = (v) => Math.round(Math.max(0, v) / 10) * 10;
  const ORG = ['ITR-5', 'ITR-6', 'ITR-7'], ACK = /^[0-9]{15}$/;
  const CO_REGIMES = ['Normal rates', 'Section 115BAA (22%)', 'Section 115BAB (15%: a new manufacturing company)'];
  const CIN = /^[LU][0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}$/;
  // The accounts are audited: ticked in the Profit and Loss Account or by the trust; a company's always are
  const audited = (d, form) => form === 'ITR-6' || !!(((d || {}).pl || {}).p_audit || ((d || {}).tr || {}).t_audit);

  // ------------------------------------------------------------ the sections
  function specs(step, u, ret) {
    const form = ret.form, firm = form === 'ITR-5', co = form === 'ITR-6';
    if (step === 'pi') {
      const due = dueDate(ret.ay, form, audited(ret.d, form)), past = Date.now() >= U.dateMs(due) + DAY, who = firm ? 'partner' : co ? 'director' : 'trustee';
      const sign = [{ k: 'signName', t: 'Name of the ' + who + ' who verifies the return', req: true }, { k: 'signPan', t: 'PAN of that ' + who, pat: 'pan', up: true, dpan: true }];
      const own = firm ? [N('partners', 'Number of partners on 31 March', { req: true })]
        : co ? [{ k: 'cin', t: 'Corporate Identity Number (CIN)', req: true, up: true, ph: 'U51909TG2020PTC123456' }, { k: 'coRegime', t: 'Rate of tax', ty: 'sel', o: CO_REGIMES, def: CO_REGIMES[0], req: true },
          { k: 't400', t: 'The turnover of the previous year 2023-24 was not above ₹400 crore (normal rates: 25%, in place of 30%)', ty: 'chk', def: true, span: true },
          { k: 'icAck', t: 'Section 115BAA or 115BAB: acknowledgement number of Form 10-IC or Form 10-ID', span: true, hint: 'The option is exercised in Form 10-IC (115BAA) or Form 10-ID (115BAB) on or before the due date of the return: Income Tax Forms, on the first screen. In the practice any 15 digits are taken.' }]
        : [{ k: 'regd', t: 'The trust is registered u/s 12AB', ty: 'chk', def: true }, { k: 'urn', t: 'Unique Registration Number (URN) of the registration u/s 12AB' }, { k: 'obj', t: 'Objects of the trust', ty: 'sel', o: ['Charitable', 'Religious', 'Charitable and religious'], def: 'Charitable', req: true }];
      return [{ k: 'name', t: 'Name', ty: 'ro', def: fullName(u) }, { k: 'pan', t: 'PAN', ty: 'ro', def: u.pan }, { k: 'dob', t: 'Date of formation / incorporation', ty: 'ro', def: u.dob }, { k: 'status', t: 'Status', ty: 'ro', def: statusOf(u) }]
        .concat(own, sign, [{ k: 'section', t: 'Filing Section', ty: 'sel', o: SECTIONS, def: past ? SECTIONS[1] : SECTIONS[0], req: true, hint: 'The due date of ' + form + ' for ' + ret.ay + ' is ' + due + (co ? '' : ' (' + AY[ret.ay].due.audit + ' when the accounts are audited)') + (past ? ': it is over, so a return filed today is belated. Choose 139(1) to practise it as filed in time.' : '.') },
          { k: 'origAck', t: 'Revised return: acknowledgement number of the original return', span: true }], updSpecs(ret.ay), [H('Bank Details (for the refund)'), { k: 'ifsc', t: 'IFSC Code', req: true, pat: 'ifsc', up: true }, { k: 'bank', t: 'Name of the Bank', req: true }, { k: 'acc', t: 'Account Number', req: true }]);
    }
    if (step === 'pl') {
      const l = baseSpecs('pl', u, ret), at = l.findIndex(f => f.ty === 'head' && /^Computation of business income/.test(f.t));
      if (firm) l.splice(at, 0, H('Partners (section 40(b)): what the Profit and Loss Account has paid them'), N('p_pint', 'Interest on capital paid to the partners'), N('p_pintOk', 'Of it, allowable: at not more than 12% a year, as the deed authorises'),
        N('p_prem', 'Remuneration paid to the working partners', { hint: 'Allowed up to: on the first ₹6,00,000 of the book profit, or in a loss, ₹3,00,000 or 90% of the book profit, whichever is more; on the rest of the book profit 60%. What is above it is added back.' }));
      return l;
    }
    if (step === 'bs') return baseSpecs('bs', u, ret).map(f => f.k === 's_cap' ? Object.assign({}, f, { t: firm ? 'Partners\' Capital' : 'Share Capital' }) : f);
    if (step === 'gti') {
      const house = (p, t) => [H(t), { k: p + 'type', t: 'Type of House Property', ty: 'sel', o: ['Let Out'] }, N(p + 'rent', 'Gross rent received / receivable'), N(p + 'unreal', 'Rent which cannot be realised'), N(p + 'mtax', 'Tax paid to local authorities'), N(p + 'interest', 'Interest payable on borrowed capital')];
      return house('h_', 'Income from House Property').concat(house('g_', 'Second House Property'), [H('Income from Other Sources'), N('o_sav', 'Interest from savings account'), N('o_dep', 'Interest from deposits'), N('o_other', 'Any other income (dividends, interest on a refund ...)')]);
    }
    if (step === 'loss') return [H('Schedule CFL: losses of earlier years'), N('l_hp', 'House property loss (8 years)'), N('l_bus', 'Business loss, other than speculation (8 years)'), N('l_spec', 'Loss of a speculative business (4 years)'), N('l_dep', 'Unabsorbed depreciation (no limit of time)'), N('l_st', 'Short-term capital loss (8 years)'), N('l_lt', 'Long-term capital loss (8 years)')];
    if (step === 'ded') return [H('Deductions under Chapter VI-A'), N('g80', '80G - Donations (the eligible amount)' + (co ? '; not under section 115BAA or 115BAB' : '')), N('jjaa', '80JJAA - 30% of the additional employee cost', firm ? { hint: 'With this deduction the alternate minimum tax of section 115JC is worked out: 18.5% of the total income before it' } : {})]
      .concat(co ? [N('m80', '80M - Dividends received from other companies and distributed on')] : []);
    if (step === 'mat') return [H('Section 115JB: minimum alternate tax (not for a company under section 115BAA or 115BAB)'), N('mat_bp', 'Book profit u/s 115JB (Form 29B)', { req: true, hint: 'The net profit of the Profit and Loss Account, adjusted as Explanation 1 to section 115JB says. 0 where there is none.' }), N('mat_cr', 'MAT credit brought forward (section 115JAA: 15 years)'), { k: 'mat_29b', t: 'Acknowledgement number of Form 29B, the report of the accountant' }];
    if (step === 'tr') return [H('Income, before sections 11 and 12'), N('t_vol', 'Voluntary contributions, other than to the corpus', { req: true }), N('t_corpus', 'Voluntary contributions to the corpus (section 11(1)(d): not income)'), N('t_anon', 'Anonymous donations (section 115BBC)', { hint: 'Above ₹1,00,000, or 5% of all the donations if that is more, they are taxed at 30%' }), N('t_prop', 'Income from property held under trust (rent, interest, dividends, the receipts of the activities)'),
      H('Application of the income'), N('t_rev', 'Applied to the objects in India: revenue expenditure'), N('t_cap', 'Applied to the objects in India: capital expenditure'), N('t_deem', 'Deemed to be applied (Explanation 1 to section 11(1): Form 9A)'), N('t_acc', 'Accumulated or set apart for a stated purpose, for up to 5 years (section 11(2): Form 10)'), { k: 't_f10', t: 'Acknowledgement number of Form 9A / Form 10', hint: 'Filed at least two months before the due date of the return' },
      H('Audit (section 12A(1)(b))'), { k: 't_audit', t: 'The accounts are audited: the income before sections 11 and 12 is above ₹2,50,000', ty: 'chk' }, { k: 't_aud', t: 'Acknowledgement number of the audit report', hint: 'Form 10B when the income is above ₹5 crore, or there is foreign contribution, or income is applied outside India; Form 10BB otherwise' }];
    if (step === 'paid') return baseSpecs('paid', u, ret).filter(f => f.k !== 'tdsSal' && f.k !== 'r89').map(f => f.k === 'tdsOth' ? Object.assign({}, f, { t: 'TDS and TCS (Form 16A / 26AS)' }) : f);
    return null;
  }

  // What is wrong with a section: [field, words]; null: in order, and nothing more to check; undefined: the common checks follow
  function error(step, o, x, form) {
    const n = (k) => num(o[k]), pi = (x || {}).pi || {};
    if (step === 'pi') {
      if (form === 'ITR-5' && !(n('partners') >= 2)) return ['partners', 'A firm or an LLP has at least two partners'];
      if (form === 'ITR-6') {
        if (!CIN.test(o.cin || '')) return ['cin', 'A CIN is 21 characters, such as U51909TG2020PTC123456'];
        const reg = CO_REGIMES.indexOf(o.coRegime);
        if (reg > 0 && !ACK.test(o.icAck || '')) return ['icAck', 'Section ' + (reg === 1 ? '115BAA is opted for in Form 10-IC' : '115BAB is opted for in Form 10-ID') + ': give its 15-digit acknowledgement number'];
        if (reg === 2 && !(U.dateMs(o.dob) >= new Date(2019, 9, 1).getTime())) return ['coRegime', 'Section 115BAB is for a company set up and registered on or after 1 October 2019; this one dates from ' + o.dob];
      }
      if (form === 'ITR-7' && o.regd && !String(o.urn || '').trim()) return ['urn', 'Give the Unique Registration Number of the registration u/s 12AB'];
      return undefined;
    }
    if (step === 'pl' && form === 'ITR-5' && n('p_pintOk') > n('p_pint')) return ['p_pintOk', 'The interest allowable cannot be more than the interest paid to the partners'];
    if (step === 'ded' && form === 'ITR-6' && CO_REGIMES.indexOf(pi.coRegime) > 0 && n('g80') > 0) return ['g80', 'Under section 115BAA or 115BAB the deductions of Chapter VI-A are given up, but for 80JJAA and 80M: clear 80G'];
    if (step === 'tr') {
      const income = n('t_vol') + n('t_prop') + n('t_anon');
      if (!(income + n('t_corpus') > 0)) return ['t_vol', 'Give the income of the trust'];
      if (income > 250000 && !o.t_audit) return ['t_audit', 'The income before sections 11 and 12 is above ₹2,50,000: the accounts are audited, and the report is filed in Form 10B or Form 10BB'];
      if (o.t_audit && !ACK.test(o.t_aud || '')) return ['t_aud', 'Give the 15-digit acknowledgement number of the audit report (' + (income > 50000000 ? 'Form 10B: the income is above ₹5 crore' : 'Form 10BB, or Form 10B with foreign contribution') + ')'];
      if ((n('t_deem') > 0 || n('t_acc') > 0) && !ACK.test(o.t_f10 || '')) return ['t_f10', 'What is deemed applied needs Form 9A, and what is accumulated Form 10: give the 15-digit acknowledgement number'];
      return null;
    }
    if (step === 'paid' && form === 'ITR-7') { const t = (x || {}).tr || {}; return n('tdsOth') > num(t.t_vol) + num(t.t_prop) + num(t.t_anon) + num(t.t_corpus) ? ['tdsOth', 'The tax deducted cannot be more than the income: fill Income and its Application first'] : null; }
    return undefined;
  }

  // ------------------------------------------------------------ the computation
  /* The surcharge on a tax, with marginal relief: steps = [[the income above which, rate %]], the highest first. The
     tax and the surcharge together are not more than the tax (and the surcharge of the step below) on an income of the
     limit, and the income above the limit. taxOf(normal income, the gains at special rates). */
  function surchargeOf(taxOf, normal, sp, steps) {
    const ti = normal + SPECIAL.reduce((s, k) => s + num(sp[k]), 0), at = steps.findIndex(s => ti > s[0]); if (at < 0) return 0;
    const [limit, rate] = steps[at], lower = at + 1 < steps.length ? steps[at + 1][1] : 0, over = ti - limit, n0 = Math.max(0, normal - over), cut = Object.assign({}, sp);
    setOff(over - (normal - n0), cut, SPECIAL);
    const base = taxOf(normal, sp), most = taxOf(n0, cut) * (1 + lower / 100) + over;
    return r2(Math.max(0, Math.min(base * (1 + rate / 100), most) - base));
  }
  // Interest, the late fee and the additional tax of an updated return, as for an individual (trainitax.js, compute)
  function finish(ay, form, x, ctx, o) {
    const P = AY[ay] || AY['2026-27'], n = (k) => pos((x.paid || {})[k]), tds = n('tdsOth'), adv = n('adv'), u140 = o.upd ? n('u140') : 0, paid = r2(tds + adv + n('sat') + u140);
    let i234a = 0, i234b = 0, fee = 0, updPct = 0, addl = 0;
    if (ctx) {
      const due = U.dateMs(dueDate(ay, form, audited(x, form))), at = ctx.at || Date.now(), owed = Math.max(0, o.total - tds);
      if (o.late) { i234a = Math.floor(Math.max(0, owed - adv) / 100) * months(due + DAY, at); fee = o.ti > 500000 ? 5000 : 1000; }
      if (owed >= 10000 && adv < owed * 0.9) i234b = Math.floor((owed - adv) / 100) * months(U.dateMs(P.fyEnd) + DAY, o.late ? at : Math.min(at, due));
      if (o.upd) { updPct = updRate(ay, at); addl = Math.round(Math.max(0, o.total + i234a + i234b - (paid - u140)) * updPct / 100); }
    }
    const net = Math.round((o.total + i234a + i234b + fee + addl - paid) / 10) * 10;
    return { tds, paid, i234a, i234b, fee, updPct, addl, payable: Math.max(0, net), refund: Math.max(0, -net) };
  }
  const filing = (x, ctx) => { const sec = String((x.pi || {}).section || ''), upd = !!ctx && /^139\(8A\)/.test(sec); return { upd, late: !!ctx && (/^139\(4\)/.test(sec) || (upd && !(x.pi || {}).uPrev)) }; };

  function compute(ay, x, u, ctx) {
    x = x || {}; ctx = ctx || {};
    const form = ORG.includes(ctx.form) ? ctx.form : 'ITR-5';
    if (form === 'ITR-7') return trust(ay, x, ctx);
    const P = AY[ay] || AY['2026-27'], C = P.cg || { st111a: 0, lt: 0, free112a: 0 }, n = (o, k) => pos((o || {})[k]), pi = x.pi || {}, pl = x.pl || {}, firm = form === 'ITR-5', co = form === 'ITR-6';
    let hp = 0; [x.hp, x.hp2].forEach(h => { if (h && h.type === 'Let Out') hp = r2(hp + Math.max(0, n(h, 'rent') - n(h, 'unreal') - n(h, 'mtax')) * 0.7 - n(h, 'interest')); });
    const os = n(x.os, 'sav') + n(x.os, 'dep') + n(x.os, 'other');
    /* The business: the profit of the books as the Act computes it; of what the firm paid its partners the interest
       within 12% is allowed, and the remuneration up to the limit that the book profit (the income before it) gives. */
    const base = profit(pl), pint = firm ? n(pl, 'p_pint') : 0, pintOk = Math.min(pint, n(pl, 'p_pintOk')), prem = firm ? n(pl, 'p_prem') : 0;
    const bookProfit = r2(base.income - pintOk), remLimit = !firm ? 0 : bookProfit <= 0 ? 300000 : r2(Math.max(300000, Math.min(bookProfit, 600000) * 0.9) + Math.max(0, bookProfit - 600000) * 0.6), remOk = Math.min(prem, remLimit);
    const business = r2(bookProfit - remOk), np = r2(base.np - pint - prem);
    const specNet = specOf(pl), specUsed = Math.min(n(x.loss, 'l_spec'), Math.max(0, specNet)), specInc = r2(Math.max(0, specNet) - specUsed), bizAll = r2(business + specInc);
    const pool = { sal: 0, os, hp: Math.max(0, hp), bus: Math.max(0, bizAll) }, gains = {}, cf = { hp: 0, bus: 0, spec: r2(Math.max(0, -specNet) + n(x.loss, 'l_spec') - specUsed), dep: 0, st: 0, lt: 0 };
    let st = 0, lt = 0;
    CG.forEach(([k, l]) => { const g = x.cg ? gainOf(x.cg, l) : 0; gains[k] = g; pool[k] = Math.max(0, g); if (g < 0) { if (k[0] === 's') st = r2(st - g); else lt = r2(lt - g); } });
    cf.st = setOff(st, pool, GAINS); cf.lt = setOff(lt, pool, LONG);
    // (a house property loss goes against the other heads up to ₹2,00,000: section 71(3A))
    const hpLoss = Math.max(0, -hp), hpNow = Math.min(hpLoss, 200000); cf.hp = r2(hpLoss - hpNow + setOff(hpNow, pool, ['os', 'bus'].concat(GAINS)));
    cf.bus = setOff(Math.max(0, -bizAll), pool, ['hp', 'os'].concat(GAINS));
    const lossYear = r2(cf.hp + cf.bus + cf.st + cf.lt + Math.max(0, -specNet)), F = filing(x, ctx);
    if (F.late) { cf.bus = 0; cf.st = 0; cf.lt = 0; cf.spec = r2(n(x.loss, 'l_spec') - specUsed); }
    const used = { spec: specUsed }, take = (k, keys) => { const b = n(x.loss, 'l_' + k), left = setOff(b, pool, keys); used[k] = r2(b - left); cf[k] = r2(cf[k] + left); };
    take('hp', ['hp']); take('bus', ['bus']); take('st', GAINS); take('lt', LONG); take('dep', ['bus', 'hp', 'os'].concat(GAINS));
    const gti = r2(pool.hp + pool.bus + pool.os + GAINS.reduce((s, k) => s + pool[k], 0)), special = r2(SPECIAL.reduce((s, k) => s + pool[k], 0));
    const reg = co ? Math.max(0, CO_REGIMES.indexOf(pi.coRegime)) : 0, conc = reg > 0, D = {}, d = x.ded || {};
    if (!conc) D['80G'] = n(d, 'g80'); D['80JJAA'] = n(d, 'jjaa'); if (co) D['80M'] = n(d, 'm80');
    const ded = Math.min(Math.max(0, r2(gti - special)), sum(D)), ti = round10(gti - ded), normal = Math.max(0, ti - special);
    const rate = firm ? 30 : reg === 1 ? 22 : reg === 2 ? 15 : pi.t400 === false ? 30 : 25;
    const taxOf = (nrm, sp) => r2(nrm * rate / 100 + num(sp.st111a) * C.st111a / 100 + num(sp.lt112) * C.lt / 100 + pos(num(sp.lt112a) - C.free112a) * C.lt / 100);
    const taxN = r2(normal * rate / 100), tax111a = r2(pool.st111a * C.st111a / 100), tax112 = r2(pool.lt112 * C.lt / 100), tax112a = r2(pos(pool.lt112a - C.free112a) * C.lt / 100), tax = r2(taxN + tax111a + tax112 + tax112a);
    const scFull = conc ? r2(tax * 0.10) : surchargeOf(taxOf, normal, pool, co ? [[100000000, 12], [10000000, 7]] : [[10000000, 12]]);
    /* The other tax: 15% of the book profit of a company (115JB), 18.5% of the total income of a firm before the
       deductions of heading C (115JC). The higher of it and the tax is paid; what it is higher by is a credit for later
       years, and a company sets the credit of earlier years off against tax above it. */
    let alt = 0, altName = '', altBase = 0, credit = 0, crUsed = 0, payTax = tax, sc = scFull;
    if (co && !conc) { altBase = n(x.mat, 'mat_bp'); alt = r2(altBase * 0.15); altName = 'MAT'; }
    else if (firm && D['80JJAA'] > 0) { altBase = r2(ti + Math.min(D['80JJAA'], ded)); alt = r2(altBase * 0.185); altName = 'AMT'; }
    if (alt > tax) { credit = r2(alt - tax); payTax = alt; sc = r2(alt * (co ? (altBase > 100000000 ? 12 : altBase > 10000000 ? 7 : 0) : altBase > 10000000 ? 12 : 0) / 100); }
    else if (co && !conc) { crUsed = Math.min(n(x.mat, 'mat_cr'), r2(tax - alt)); payTax = r2(tax - crUsed); sc = tax > 0 ? r2(scFull * payTax / tax) : 0; }
    const cess = r2((payTax + sc) * 0.04), total = Math.round(payTax + sc + cess), fin = finish(ay, form, x, ctx.form ? ctx : null, { total, ti, late: F.late, upd: F.upd });
    return Object.assign({ org: true, form, gross: 0, salary: 0, hp, os, business, np, bookProfit, pint, pintOk, prem, remLimit, remOk, spec: specNet, pres: { total: 0 }, books: { gp: base.gp, np, income: business }, gains, net: pool, cf, used, gti, special, D, ded, ti, rate, reg,
      taxN, tax111a, tax112, tax112a, tax, alt, altName, altBase, credit, crUsed, payTax, sc, cess, total, late: F.late, upd: F.upd, updLoss: F.upd && lossYear > 0 }, fin);
  }
  /* A trust (sections 11 to 13). Of the income, 15% may be set apart without more; the rest is applied to the objects in
     India, or deemed applied (Form 9A), or accumulated for a stated purpose (Form 10): what is left is taxed at the slab
     rates of an association of persons. Contributions to the corpus are not income. Anonymous donations above ₹1,00,000,
     or 5% of all the donations if more, are taxed at 30% and are no part of that income. A trust that is not registered
     u/s 12AB has none of it: all it received is taxed. */
  function trust(ay, x, ctx) {
    const n = (k) => pos((x.tr || {})[k]), regd = (x.pi || {}).regd !== false, vol = n('t_vol'), corpus = n('t_corpus'), anon = n('t_anon'), prop = n('t_prop');
    const anonFree = Math.min(anon, Math.max(100000, r2((vol + corpus + anon) * 0.05))), anonTax = r2(anon - anonFree), income = r2(vol + prop + anonFree);
    const apart = regd ? r2(income * 0.15) : 0, applied = regd ? r2(n('t_rev') + n('t_cap')) : 0, deem = regd ? n('t_deem') : 0, acc = regd ? n('t_acc') : 0;
    const taxable = r2(Math.max(0, income - apart - applied - deem - acc) + (regd ? 0 : corpus)), short = regd ? Math.max(0, r2(income * 0.85 - applied - deem - acc)) : 0;
    const normal = round10(taxable), ti = round10(taxable + anonTax), slabs = oldSlabs(0), taxSlab = r2(slabTax(normal, slabs)), taxAnon = r2(anonTax * 0.30), tax = r2(taxSlab + taxAnon);
    const none = { st111a: 0, lt112: 0, lt112a: 0 }, sc = surchargeOf((nrm) => slabTax(Math.max(0, nrm - anonTax), slabs) + taxAnon, ti, none, [[50000000, 37], [20000000, 25], [10000000, 15], [5000000, 10]]);
    const cess = r2((tax + sc) * 0.04), total = Math.round(tax + sc + cess), F = filing(x, ctx), fin = finish(ay, 'ITR-7', x, ctx.form ? ctx : null, { total, ti, late: F.late, upd: F.upd }), gains = {};
    CG.forEach(g => { gains[g[0]] = 0; });
    return Object.assign({ org: true, form: 'ITR-7', regd, vol, corpus, anon, prop, anonFree, anonTax, trInc: income, apart, applied, deem, acc, taxable, short, gross: 0, salary: 0, hp: 0, os: 0, business: 0, spec: 0, pres: { total: 0 }, books: { income: 0 }, gains,
      net: { sal: 0, hp: 0, bus: 0, os: 0, stOth: 0, st111a: 0, lt112: 0, lt112a: 0 }, cf: { hp: 0, bus: 0, spec: 0, dep: 0, st: 0, lt: 0 }, used: {}, gti: r2(vol + prop + anon), special: 0, D: {}, ded: 0, ti, taxSlab, taxAnon, tax, payTax: tax, sc, cess, total, late: F.late, upd: F.upd, updLoss: false }, fin);
  }

  // ------------------------------------------------------------ the liability
  function liability(ret, u, info, at, filed) {
    const form = ret.form, c = compute(ret.ay, ret.d, u, { form, at: ret.filedAt || Date.now() }), firm = form === 'ITR-5', co = form === 'ITR-6', rows = [];
    const row = (t, v, b) => rows.push('<tr' + (b ? ' class="total"' : '') + '><td class="left">' + t + '</td><td class="num">' + money(v) + '</td></tr>'), opt = (t, v) => { if (num(v)) row(t, v); };
    if (form === 'ITR-7') {
      row('Voluntary contributions, other than to the corpus', c.vol); opt('Contributions to the corpus (section 11(1)(d): not income)', c.corpus); row('Income from property held under trust', c.prop);
      opt('Anonymous donations: within the limit, taken as contributions', c.anonFree); row('Income of the trust (sections 11 and 12)', c.trInc, 1);
      if (c.regd) { row('Less: 15% set apart (section 11(1)(a))', c.apart); row('Less: applied to the objects in India', c.applied); opt('Less: deemed to be applied (Form 9A)', c.deem); opt('Less: accumulated for a stated purpose (Form 10)', c.acc); }
      else row('Not registered u/s 12AB: nothing is exempt, and the corpus contributions are taxed too', c.corpus);
      row('Taxable income of the trust', c.taxable, 1); opt('Anonymous donations taxed at 30% (section 115BBC)', c.anonTax); row('Total Income (rounded off u/s 288A)', c.ti, 1);
      row('Tax at the slab rates of an association of persons', c.taxSlab); opt('Tax on anonymous donations @ 30%', c.taxAnon);
    } else {
      row('Income from house property', c.hp);
      row('Net profit as per the Profit and Loss Account', c.np);
      if (firm) { opt('Interest to partners: disallowed u/s 40(b) (above 12%, or not in the deed)', r2(c.pint - c.pintOk)); if (c.prem) { row('Book profit, before the remuneration of the partners', c.bookProfit); row('Remuneration to partners: the most section 40(b) allows', c.remLimit); row('Remuneration to partners: paid ' + money(c.prem) + ', of which disallowed', r2(c.prem - c.remOk)); } }
      row('Profits and gains of business or profession', c.business, 1); opt('Speculative business: profit, or loss (kept apart)', c.spec);
      CG.filter(g => c.gains[g[0]]).forEach(g => row(esc(g[2]), c.gains[g[0]])); row('Income from other sources', c.os);
      row('After set-off of losses: house property', c.net.hp); row('After set-off of losses: business or profession', c.net.bus); row('After set-off of losses: capital gains', r2(GAINS.reduce((s, k) => s + c.net[k], 0))); row('After set-off of losses: other sources', c.net.os);
      row('Gross Total Income', c.gti, 1); row('Less: deductions under Chapter VI-A', c.ded); row('Total Income (rounded off u/s 288A)', c.ti, 1);
      row('Tax @ ' + c.rate + '% on the income other than the gains below', c.taxN); opt('Tax on short-term gains u/s 111A @ 20%', c.tax111a); opt('Tax on long-term gains u/s 112 @ 12.5%', c.tax112); opt('Tax on long-term gains u/s 112A @ 12.5% above ₹1,25,000', c.tax112a);
      row('Tax on total income', c.tax);
      if (c.altName === 'MAT') { row('Book profit u/s 115JB', c.altBase); row('Minimum alternate tax @ 15% of the book profit', c.alt); }
      if (c.altName === 'AMT') { row('Adjusted total income u/s 115JC (before the deduction u/s 80JJAA)', c.altBase); row('Alternate minimum tax @ 18.5%', c.alt); }
      if (c.altName) { opt('Less: ' + c.altName + ' credit of earlier years set off', c.crUsed); row('Tax payable: the higher of the two', c.payTax, 1); }
    }
    opt('Surcharge (after marginal relief)', c.sc); row('Health and education cess @ 4%', c.cess); row('Total tax and cess', c.total, 1);
    opt('Interest u/s 234A (late return)', c.i234a); opt('Interest u/s 234B (short advance tax)', c.i234b); opt('Late fee u/s 234F', c.fee); opt('Additional income-tax u/s 140B(3) on the updated return @ ' + c.updPct + '%', c.addl);
    row('Less: taxes paid (TDS, advance tax, self-assessment tax)', c.paid); row('Tax payable', c.payable, 1); row('Refund', c.refund, 1);
    const note = form === 'ITR-7' ? (c.regd ? 'A trust applies 85% of its income to its objects in the year: ' + money(r2(c.trInc * 0.85)) + ' here. ' + (c.short > 0 ? '<b id="itShort">' + money(c.short) + ' is short of it</b>, and is taxed.' : 'It has done so, with what is deemed applied and accumulated: nothing of it is taxed.') : 'The exemption of sections 11 and 12 needs the registration u/s 12AB.')
      : '<span id="itCf">Loss carried forward: house property ' + money(c.cf.hp) + ', business ' + money(c.cf.bus) + ', speculation ' + money(c.cf.spec) + ', unabsorbed depreciation ' + money(c.cf.dep) + ', short-term capital ' + money(c.cf.st) + ', long-term capital ' + money(c.cf.lt) + '.</span>' + (c.late ? ' In a late return the business, speculation and capital losses of the year are not carried forward.' : '') +
        (c.credit > 0 ? ' <span id="itCredit">' + c.altName + ' credit of ' + money(c.credit) + ' is carried forward' + (co ? ' (section 115JAA, 15 years)' : ' (section 115JD, 15 years)') + '.</span>' : '') + (firm ? ' A firm has no slab and no rebate: the whole of its income is taxed at 30%.' : co && c.reg ? ' Under section ' + (c.reg === 1 ? '115BAA' : '115BAB') + ' the surcharge is 10% whatever the income, and the minimum alternate tax does not apply.' : '');
    frame('Training: Income Tax', 'itax', info + card((at + 1) + '. Total Tax Liability', '<div class="hint" style="margin-bottom:8px">' + esc(regime(ret)) + '.</div>' + table(['Particulars', '#Amount (₹)'], rows, 'itCalc') +
      '<div class="hint" style="margin-top:8px">' + note + ' The interest of section 234C (the instalments of advance tax) is not worked out in the practice.</div>' +
      '<div class="btnrow"><button class="btn outline" id="isBack">Back</button><span style="margin-left:auto"></span>' + (filed ? '' : '<button class="btn green" id="isOk">Confirm</button>') + '</div>'), ['e-File', 'File Income Tax Return', 'Total Tax Liability']);
    $('#isBack').onclick = () => go({ tab: 'itax', r: ret.id });
    if ($('#isOk')) $('#isOk').onclick = () => { const x = load(), y = x.it.rets.find(r => r.id === ret.id); y.done.tax = true; save(x); go({ tab: 'itax', r: ret.id }); };
  }
  // The rate a return is taxed at, in a word (short) or in full
  function regime(ret, short) {
    const pi = (ret.d || {}).pi || {}, reg = Math.max(0, CO_REGIMES.indexOf(pi.coRegime));
    if (ret.form === 'ITR-5') return short ? '30%' : 'A firm or an LLP: tax at 30%, the gains at their own rates';
    if (ret.form === 'ITR-6') return short ? (reg === 1 ? '115BAA' : reg === 2 ? '115BAB' : pi.t400 === false ? '30%' : '25%') : reg ? 'A company under s' + CO_REGIMES[reg].slice(1) : 'A company at the normal rates: ' + (pi.t400 === false ? '30%' : '25% (turnover of 2023-24 up to ₹400 crore)') + ', or the minimum alternate tax if that is more';
    return pi.regd === false ? (short ? 'Not registered' : 'A trust that is not registered u/s 12AB: no exemption') : short ? 'Sections 11, 12' : 'A trust registered u/s 12AB: sections 11 and 12';
  }
  const capacities = (form) => form === 'ITR-5' ? ['Partner', 'Designated Partner'] : form === 'ITR-6' ? ['Managing Director', 'Director'] : ['Trustee', 'Principal Officer'];
  Training.ITaxOrg = { is: (form) => ORG.includes(form), specs, error, compute, liability, regime, capacities, formError: () => '', audited: (d) => audited(d, ''), surchargeOf, CO_REGIMES };

  // ============================================================ the statutory forms
  const TAX = (ay, ti, old, dob) => Training.compute(ay, old ? 'old' : 'new', { os: { other: pos(ti) } }, dob).total;     // the tax, surcharge and cess on a total income
  const today = () => U.today(), onDay = { k: 'on', t: 'Date of filing', ty: 'date', req: true, hint: 'Today, on the real portal. In the practice an earlier day can be given, to practise a form filed in time.' };
  const dayBad = (o) => { const ms = U.dateMs(o.on); return !ms || ms > Date.now() ? ['on', 'Give the date of filing: today or an earlier day'] : null; };
  const yearRo = { k: 'ay', t: 'Assessment Year', ty: 'ro', def: '2026-27' };
  /* A form: t = what it is for, who = the status it is for, specs(u), check(o, u, d) -> [field, words] or null,
     out(o, u) -> [[label, value]] of what it comes to (shown before it is submitted, and kept with it). */
  const FDEF = {
    '10-IEA': { t: 'The old tax regime with income from business or profession: opting out of section 115BAC, or withdrawing that option', who: ['Individual'],
      specs: () => [yearRo, { k: 'biz', t: 'I have income from business or profession in this year', ty: 'chk', span: true }, { k: 'opt', t: 'Option', ty: 'sel', o: ['Opt out of the new tax regime', 'Withdraw the option (back to the new tax regime)'], req: true, span: true, hint: 'A person with business income who withdraws the option cannot opt out again' },
        { k: 'prev', t: 'Withdrawal: acknowledgement number of the Form 10-IEA that opted out' }, { k: 'itr', t: 'Return to be filed', ty: 'sel', o: ['ITR-3', 'ITR-4'], req: true }, { k: 'audit', t: 'The accounts are audited (the return is due on 31/10/2026)', ty: 'chk' }, Object.assign({ def: today() }, onDay)],
      check(o, u, d) {
        if (!o.biz) return ['biz', 'Form 10-IEA is for a person with income from business or profession. Without such income the old regime is chosen in the return itself, year by year.'];
        if (/^Withdraw/.test(o.opt) && !ACK.test(o.prev || '')) return ['prev', 'Give the 15-digit acknowledgement number of the Form 10-IEA by which the old regime was opted for'];
        const due = dueDate('2026-27', o.itr, o.audit);
        if (U.dateMs(o.on) > U.dateMs(due) + DAY - 1) return ['on', 'Form 10-IEA is filed on or before the due date of the return u/s 139(1), ' + due + ' here: after it the new regime applies for the year'];
        if ((d.it.forms || []).some(f => f.uid === u.id && f.form === '10-IEA' && f.d.opt === o.opt)) return ['opt', 'This option is already exercised for ' + u.pan + ': it holds for the later years too'];
        return dayBad(o);
      },
      out: (o) => [['Option', o.opt], ['Holds for', 'Assessment year 2026-27 and the years after it, till it is withdrawn'], ['Due date of the form', dueDate('2026-27', o.itr, o.audit)], ['In the return', /^Opt out/.test(o.opt) ? 'Tick the old tax regime in Personal Information of ' + o.itr + ' and give this acknowledgement number' : 'The return is filed under the new tax regime']] },
    '10E': { t: 'Relief u/s 89 when salary is received in arrears: the tax the arrears add this year, less what they would have added in the year they belong to', who: ['Individual'],
      specs: () => [yearRo, N('arr', 'Arrears of salary received in 2025-26 that belong to 2024-25', { req: true }), N('ti26', 'Total income of 2025-26, without the arrears', { req: true }), { k: 'old26', t: 'Old tax regime in 2025-26', ty: 'chk' }, N('ti25', 'Total income of 2024-25 as assessed, without the arrears', { req: true }), { k: 'old25', t: 'Old tax regime in 2024-25', ty: 'chk' }],
      check: (o) => !(num(o.arr) > 0) ? ['arr', 'Give the arrears of salary received'] : null,
      calc(o, u) { const a = TAX('2026-27', num(o.ti26) + num(o.arr), o.old26, u.dob), b = TAX('2026-27', o.ti26, o.old26, u.dob), c = TAX('2025-26', num(o.ti25) + num(o.arr), o.old25, u.dob), e = TAX('2025-26', o.ti25, o.old25, u.dob); return { a, b, c, e, now: r2(a - b), then: r2(c - e), relief: Math.max(0, r2(a - b - (c - e))) }; },
      out(o, u) { const r = this.calc(o, u); return [['Tax on the income of 2025-26 with the arrears', money(r.a)], ['Tax on it without the arrears', money(r.b)], ['Tax the arrears add in 2025-26', money(r.now)], ['Tax on the income of 2024-25 with the arrears', money(r.c)], ['Tax on it without the arrears', money(r.e)], ['Tax the arrears would have added in 2024-25', money(r.then)], ['Relief u/s 89', '<b>' + money(r.relief) + '</b>'], ['In the return', 'Enter the relief under Tax Paid; the form is filed before the return']]; } },
    '67': { t: 'Credit for tax paid in another country on income that is taxed in India too (rule 128): filed by the end of the assessment year', who: ['Individual', 'Firm', 'LLP', 'Company'],
      specs: () => [yearRo, { k: 'country', t: 'Country or territory', req: true }, { k: 'nature', t: 'Nature of the income', ty: 'sel', o: ['Salary', 'Business or profession', 'Interest', 'Dividend', 'Capital gains', 'Royalty or fees for technical services', 'Other'], req: true }, N('inc', 'Income from that country, in rupees', { req: true }), N('ftax', 'Tax paid there, in rupees', { req: true }),
        N('dtaa', 'Rate of tax the agreement (DTAA) allows that country on this income, % (blank where there is no agreement)'), N('tiAll', 'Total income of the year in India, with this income', { req: true }), N('taxAll', 'Tax on that total income in India (tax, surcharge and cess)', { req: true }), Object.assign({ def: today() }, onDay)],
      check(o) {
        if (!(num(o.inc) > 0)) return ['inc', 'Give the income from that country'];
        if (num(o.inc) > num(o.tiAll)) return ['tiAll', 'The total income in India has this income in it: it cannot be less'];
        if (num(o.taxAll) > num(o.tiAll)) return ['taxAll', 'The tax cannot be more than the income'];
        if (num(o.dtaa) > 100) return ['dtaa', 'A rate is not above 100%'];
        if (U.dateMs(o.on) >= new Date(2027, 3, 1).getTime()) return ['on', 'Form 67 is filed on or before the end of the assessment year, 31/03/2027'];
        return dayBad(o);
      },
      calc(o) { const india = num(o.tiAll) > 0 ? r2(num(o.inc) * num(o.taxAll) / num(o.tiAll)) : 0, treaty = String(o.dtaa) === '' || o.dtaa == null ? num(o.ftax) : r2(num(o.inc) * num(o.dtaa) / 100); return { india, treaty, credit: Math.min(num(o.ftax), treaty, india) }; },
      out(o) { const r = this.calc(o); return [['Tax paid in ' + esc(o.country), money(o.ftax)], ['The most the agreement lets that country tax', money(r.treaty)], ['Indian tax on this income (at the average rate of the year)', money(r.india)], ['Foreign tax credit: the lowest of the three', '<b>' + money(r.credit) + '</b>']]; } },
    '10BA': { t: 'Declaration for the deduction of rent paid (section 80GG) by a person who gets no house rent allowance; old tax regime', who: ['Individual'],
      specs: () => [yearRo, { k: 'land', t: 'Name of the landlord', req: true }, { k: 'addr', t: 'Address of the house taken on rent', req: true, span: true }, N('rent', 'Rent paid in the year', { req: true }), N('mon', 'Months of the year the rent was paid for', { req: true }), N('ati', 'Total income before this deduction, after the others', { req: true }),
        { k: 'no', t: 'I get no house rent allowance, and neither I, my spouse nor my minor child owns a house where I live or work', ty: 'chk', span: true }],
      check: (o) => !o.no ? ['no', 'Section 80GG is for a person who gets no house rent allowance and owns no house at the place: tick the declaration, or the deduction is not due'] : !(num(o.mon) >= 1 && num(o.mon) <= 12 && num(o.mon) === Math.floor(num(o.mon))) ? ['mon', 'A year has 1 to 12 months'] : !(num(o.rent) > 0) ? ['rent', 'Give the rent paid'] : null,
      calc(o) { const a = 5000 * num(o.mon), b = r2(num(o.ati) * 0.25), c = r2(num(o.rent) - num(o.ati) * 0.10); return { a, b, c, ded: Math.max(0, Math.min(a, b, c)) }; },
      out(o) { const r = this.calc(o); return [['₹5,000 a month', money(r.a)], ['25% of the total income', money(r.b)], ['Rent paid above 10% of the total income', money(r.c)], ['Deduction u/s 80GG: the least of the three', '<b>' + money(r.ded) + '</b>']]; } },
    '15G': { t: 'Declaration by a person below 60 that no tax is due on the income of the year, so that none is deducted at source (one Form 121 under the Income-tax Rules, 2026, from tax year 2026-27)', who: ['Individual'], senior: false },
    '15H': { t: 'The same declaration by a resident of 60 years or more (also Form 121 from tax year 2026-27)', who: ['Individual'], senior: true },
    '10-IC': { t: 'A domestic company opts for tax at 22% under section 115BAA: on or before the due date of the return; it holds for the later years and cannot be withdrawn', who: ['Company'],
      specs: () => [yearRo, { k: 'cond', t: 'The income is computed without the deductions and the losses the section bars (10AA, 32(1)(iia), 33AB, 35AD, Chapter VI-A but for 80JJAA and 80M ...)', ty: 'chk', span: true }, Object.assign({ def: today() }, onDay)],
      check(o, u, d) { return !o.cond ? ['cond', 'The option is for a company that gives up those deductions: tick the condition'] : U.dateMs(o.on) > U.dateMs('31/10/2026') + DAY - 1 ? ['on', 'Form 10-IC is filed on or before the due date of the return, 31/10/2026'] : (d.it.forms || []).some(f => f.uid === u.id && f.form === '10-IC') ? ['on', 'The option is already exercised for ' + u.pan + ': it holds for the later years'] : dayBad(o); },
      out: () => [['Rate of tax', '22%, surcharge 10%, cess 4%: 25.168% in all'], ['Minimum alternate tax', 'Does not apply'], ['In the return', 'Choose Section 115BAA in Personal Information of ITR-6 and give this acknowledgement number']] },
    '10-ID': { t: 'A new manufacturing company opts for tax at 15% under section 115BAB: on or before the due date of its first return', who: ['Company'],
      specs: (u) => [yearRo, { k: 'inc', t: 'Date of incorporation', ty: 'ro', def: u.dob }, { k: 'mfg', t: 'Date the manufacture began', ty: 'date', req: true }, { k: 'cond', t: 'The company only manufactures or produces, with new plant, and is not formed by splitting up a business', ty: 'chk', span: true }, Object.assign({ def: today() }, onDay)],
      check(o, u) { return !(U.dateMs(u.dob) >= new Date(2019, 9, 1).getTime()) ? ['inc', 'Section 115BAB is for a company set up and registered on or after 1 October 2019'] : !(U.dateMs(o.mfg) <= new Date(2024, 2, 31, 23, 59, 59).getTime()) ? ['mfg', 'The manufacture has to have begun on or before 31 March 2024'] : U.dateMs(o.mfg) < U.dateMs(u.dob) ? ['mfg', 'The manufacture cannot begin before the company is incorporated'] : !o.cond ? ['cond', 'Tick the condition of the section'] : U.dateMs(o.on) > U.dateMs('31/10/2026') + DAY - 1 ? ['on', 'Form 10-ID is filed on or before the due date of the return, 31/10/2026'] : dayBad(o); },
      out: () => [['Rate of tax', '15%, surcharge 10%, cess 4%: 17.16% in all'], ['Minimum alternate tax', 'Does not apply'], ['In the return', 'Choose Section 115BAB in Personal Information of ITR-6 and give this acknowledgement number']] } };
  /* The forms of the Income-tax Rules, 2026, numbered anew (the old number in brackets): Form 93 and Form 94 (49A, the
     application for a PAN), Form 26 (3CA / 3CB / 3CD, the tax audit report), Form 39 (10E), Form 31 (10BA) and Form 44
     (67). The new numbers are those of the Income-tax Act, 2025: they are for TAX YEAR 2026-27 (1 April 2026 to 31
     March 2027) and after. The income of 2025-26 (assessment year 2026-27) keeps the forms of the 1961 Act, which is
     why Form 10E, 10BA and 67 stay above as they are and the new three stand beside them. A PAN is applied for in
     the new form from 1 April 2026, whatever the year. */
  const tyRo = { k: 'ay', t: 'Tax Year', ty: 'ro', def: '2026-27 (1 April 2026 to 31 March 2027)' };
  const STATES_IN = U.STATES || [], contact = [{ k: 'addr', t: 'Address', req: true, span: true }, { k: 'state', t: 'State / UT', ty: 'sel', o: STATES_IN, req: true }, { k: 'pin', t: 'PIN Code', req: true, pat: 'pin' }, { k: 'mobile', t: 'Mobile Number', req: true, pat: 'mobile' }, { k: 'email', t: 'Email Address', req: true, pat: 'email' }];
  // The dummy PAN an application is allotted: AAA, the letter of the holder, the first letter of the name, four digits
  // that follow from what was applied with (the same application gives the same PAN), and A
  const panNo = (seed) => { let h = 7; for (const c of String(seed)) h = (h * 31 + c.charCodeAt(0)) % 9000; return String(1000 + h); };
  const panOf = (letter, name, seed) => 'AAA' + letter + String(name || '').trim().charAt(0).toUpperCase() + panNo(seed) + 'A';
  const startsBad = (k, v) => /^[A-Za-z]/.test(String(v || '').trim()) ? null : [k, 'The name begins with a letter: the fifth letter of the PAN is taken from it'];
  const ORG_PAN = { 'Company': ['C', 'Certificate of incorporation', 'Director'], 'Firm': ['F', 'Partnership deed', 'Managing partner'], 'Limited Liability Partnership': ['F', 'Certificate of registration of the LLP', 'Designated partner'], 'Hindu Undivided Family': ['H', 'Affidavit by the karta', 'Karta'], 'Trust': ['T', 'Trust deed', 'Trustee'] };
  const AUDIT_DUE = '30/09/2027', AUDIT_MONTH = '30/10/2027', UDIN = /^[0-9]{8}[A-Z0-9]{10}$/;
  Object.assign(FDEF, {
    '93': { t: 'Application for allotment of a Permanent Account Number (PAN) by an individual who is a citizen of India (the former Form 49A)', who: ['Individual'], noPan: true,
      specs: () => [{ k: 'title', t: 'Title', ty: 'sel', o: ['Shri', 'Smt', 'Kumari'], req: true }, { k: 'lname', t: 'Last name / surname', req: true, hint: 'The fifth letter of the PAN is its first letter' }, { k: 'fname', t: 'First name', req: true }, { k: 'mname', t: 'Middle name' },
        { k: 'card', t: 'Name to be printed on the PAN card', req: true, span: true }, { k: 'father', t: 'Father\'s name', req: true, span: true, hint: 'Asked of every applicant, married women included' }, { k: 'dob', t: 'Date of birth', ty: 'date', req: true }, { k: 'gender', t: 'Gender', ty: 'sel', o: ['Male', 'Female', 'Transgender'], req: true },
        { k: 'aadhaar', t: 'Aadhaar Number', req: true, pat: 'aadhaar', hint: 'Twelve digits made up for the practice: no real Aadhaar number is entered here' }].concat(contact, [
        { k: 'src', t: 'Source of income', ty: 'sel', o: ['Salary', 'Business or profession', 'House property', 'Capital gains', 'Other sources', 'No income'], req: true },
        { k: 'poi', t: 'Proof of identity', ty: 'sel', o: ['Aadhaar card', 'Voter identity card', 'Passport', 'Driving licence'], req: true }, { k: 'poa', t: 'Proof of address', ty: 'sel', o: ['Aadhaar card', 'Voter identity card', 'Passport', 'Driving licence', 'Electricity bill', 'Bank statement'], req: true },
        { k: 'pob', t: 'Proof of date of birth', ty: 'sel', o: ['Aadhaar card', 'Birth certificate', 'Matriculation certificate', 'Passport'], req: true }, { k: 'rep', t: 'A minor: name of the parent or guardian who applies (the representative assessee)', span: true }, Object.assign({ def: today() }, onDay)]),
      check(o) {
        const e = startsBad('lname', o.lname); if (e) return e;
        if (!(U.dateMs(o.dob) <= Date.now())) return ['dob', 'The date of birth cannot be in the future'];
        if (U.dateMs(o.on) < U.dateMs(o.dob)) return ['on', 'The application cannot be made before the date of birth'];
        if (ageAt(o.dob, o.on) < 18 && !String(o.rep || '').trim()) return ['rep', 'The applicant is a minor: the parent or guardian applies as the representative assessee, and is named here'];
        return dayBad(o);
      },
      calc: (o) => ({ pan: panOf('P', o.lname, [o.lname, o.fname, o.dob, o.aadhaar].join('|')) }),
      out(o) { const r = this.calc(o); return [['PAN allotted (a dummy PAN of the practice)', '<b>' + esc(r.pan) + '</b>'], ['Fourth letter', 'P: a person, that is an individual'], ['Fifth letter', esc(r.pan[4]) + ': the first letter of the surname'], ['On the real portal', 'The application goes through Protean (NSDL) or UTIITSL with the proofs and the fee; with Aadhaar e-KYC an e-PAN comes by email'], ['Next', 'Register this PAN under Dashboard > Register, as the user ID of the e-filing portal']]; } },
    '94': { t: 'Application for allotment of a Permanent Account Number (PAN) by a company, a firm, an LLP, a Hindu undivided family or a trust formed or registered in India (the former Form 49A)', who: ['Company', 'Firm', 'LLP', 'HUF', 'Trust'], noPan: true,
      specs: () => [{ k: 'kind', t: 'Status of the applicant', ty: 'sel', o: Object.keys(ORG_PAN), req: true, hint: 'It gives the fourth letter of the PAN: C a company, F a firm or an LLP, H a Hindu undivided family, T a trust' }, { k: 'name', t: 'Name of the applicant, in full', req: true, span: true, hint: 'The fifth letter of the PAN is its first letter' },
        { k: 'dob', t: 'Date of incorporation / formation / the deed', ty: 'date', req: true }, { k: 'regno', t: 'Registration number (CIN of a company, LLPIN of an LLP, the number of the registered deed)', up: true, hint: 'A company: 21 characters, such as U51909TG2020PTC123456' }].concat(contact, [
        { k: 'src', t: 'Source of income', ty: 'sel', o: ['Business or profession', 'House property', 'Capital gains', 'Other sources', 'No income'], req: true }, { k: 'proof', t: 'Proof submitted', ty: 'sel', o: Object.keys(ORG_PAN).map(k => ORG_PAN[k][1]), req: true },
        { k: 'sign', t: 'Name of the person who signs (director, partner, karta or trustee)', req: true }, { k: 'span', t: 'PAN of that person', req: true, pat: 'pan', up: true, dpan: true }, Object.assign({ def: today() }, onDay)]),
      check(o) {
        const K = ORG_PAN[o.kind], e = startsBad('name', o.name); if (!K) return ['kind', 'Choose the status of the applicant']; if (e) return e;
        if (!(U.dateMs(o.dob) <= Date.now())) return ['dob', 'The date cannot be in the future'];
        if (o.kind === 'Company' && !CIN.test(o.regno || '')) return ['regno', 'A company applies with its Corporate Identity Number: 21 characters, such as U51909TG2020PTC123456'];
        if (o.kind === 'Limited Liability Partnership' && !String(o.regno || '').trim()) return ['regno', 'An LLP applies with its LLPIN, the number on the certificate of the Registrar'];
        if (o.proof !== K[1]) return ['proof', 'The proof of a ' + o.kind.toLowerCase() + ' is the ' + K[1].charAt(0).toLowerCase() + K[1].slice(1)];
        if ((o.span || '')[3] !== 'P') return ['span', 'The person who signs is an individual: the fourth letter of that PAN is P'];
        if (U.dateMs(o.on) < U.dateMs(o.dob)) return ['on', 'The application cannot be made before the applicant is formed'];
        return dayBad(o);
      },
      calc: (o) => ({ pan: panOf((ORG_PAN[o.kind] || ['C'])[0], o.name, [o.kind, o.name, o.dob, o.regno].join('|')) }),
      out(o) { const r = this.calc(o), K = ORG_PAN[o.kind] || ORG_PAN.Company; return [['PAN allotted (a dummy PAN of the practice)', '<b>' + esc(r.pan) + '</b>'], ['Fourth letter', esc(K[0]) + ': ' + esc(o.kind)], ['Fifth letter', esc(r.pan[4]) + ': the first letter of the name'], ['Signed by', esc(o.sign) + ', ' + K[2].toLowerCase()],
        ['Next', o.kind === 'Hindu Undivided Family' ? 'A Hindu undivided family files ITR-2 or ITR-3 with this PAN: the practice registers individuals, firms, LLPs, companies and trusts' : 'Register this PAN under Dashboard > Register, as a ' + (o.kind === 'Limited Liability Partnership' ? 'LLP' : o.kind.toLowerCase())]]; } },
    '26': { t: 'Tax audit report of a person in business or profession whose accounts are to be audited, for tax year 2026-27 (section 63 of the Income-tax Act, 2025, the former section 44AB): one report of the chartered accountant with the statement of particulars, in place of Form 3CA, Form 3CB and Form 3CD', who: ['Individual', 'Firm', 'LLP', 'Company'], ty: true,
      specs: () => [tyRo, { k: 'kind', t: 'Nature of the work', ty: 'sel', o: ['Business', 'Profession'], req: true }, N('turn', 'Sales, turnover or gross receipts of the tax year', { req: true }), N('cashIn', 'Of all the receipts, received in cash, %', { hint: 'Up to 5% in cash, of the receipts and of the payments, takes the limit of a business from ₹1 crore to ₹10 crore' }), N('cashOut', 'Of all the payments, made in cash, %'),
        { k: 'low', t: 'The income is declared below the presumptive rate (section 58, the former 44AD / 44ADA) and the total income is above the amount not charged to tax', ty: 'chk', span: true }, { k: 'other', t: 'The accounts are audited under another law too, such as the Companies Act (what Form 3CA was for; without it, Form 3CB)', ty: 'chk', span: true },
        N('profit', 'Net profit as per the Profit and Loss Account'), N('dis', 'Amounts the report states as not allowable (payments in cash above ₹10,000, dues not paid in time, tax not deducted ...)'),
        H('The chartered accountant'), { k: 'ca', t: 'Name of the chartered accountant', req: true }, { k: 'mem', t: 'Membership Number', req: true, hint: 'Six digits' }, { k: 'frn', t: 'Firm Registration Number', up: true }, { k: 'udin', t: 'UDIN of the report', req: true, up: true, span: true, hint: '18 characters: the two digits of the year, the six of the membership number, and ten more. Such as 27123456ABCDEF1234' },
        { k: 'signed', t: 'Date of the audit report', ty: 'date', req: true }, { k: 'on', t: 'Date the report is furnished', ty: 'date', req: true, hint: 'The tax year ends on 31/03/2027, so the report is furnished after it: in the practice a day after 31/03/2027 is given. It is due by ' + AUDIT_DUE + '.' }],
      limit: (o) => o.kind === 'Profession' ? 5000000 : num(o.cashIn) <= 5 && num(o.cashOut) <= 5 ? 100000000 : 10000000,
      check(o, u) {
        if (!(num(o.turn) > 0)) return ['turn', 'Give the sales, turnover or gross receipts'];
        if (num(o.cashIn) > 100) return ['cashIn', 'A share is not above 100%']; if (num(o.cashOut) > 100) return ['cashOut', 'A share is not above 100%'];
        const lim = this.limit(o);
        if (num(o.turn) <= lim && !o.low) return ['turn', 'An audit is not due: ' + (o.kind === 'Profession' ? 'the gross receipts of a profession are within ₹50 lakh' : 'the turnover is within ' + (lim > 10000000 ? '₹10 crore, with cash up to 5%' : '₹1 crore')) + ', and the income is not declared below the presumptive rate'];
        if (statusOf(u) === 'Company' && !o.other) return ['other', 'The accounts of a company are audited under the Companies Act: tick it'];
        if (!/^[0-9]{6}$/.test(o.mem || '')) return ['mem', 'A membership number of the Institute has six digits'];
        if (!UDIN.test(o.udin || '') || o.udin.slice(2, 8) !== o.mem) return ['udin', 'A UDIN has 18 characters: two digits of the year, the membership number ' + o.mem + ', and ten more'];
        if (!U.dateMs(o.signed) || U.dateMs(o.signed) < U.dateMs('01/04/2027')) return ['signed', 'The accounts of tax year 2026-27 close on 31/03/2027: the report is signed after it'];
        if (!(U.dateMs(o.signed) <= U.dateMs(o.on))) return ['on', 'The report is furnished on the day it is signed, or after it'];
        return null;
      },
      // (the fee of section 428(c), which took the place of the penalty of section 271B that went by the turnover)
      calc(o) { const ms = U.dateMs(o.on), late = ms > U.dateMs(AUDIT_DUE) + DAY - 1; return { limit: this.limit(o), late, fee: !late ? 0 : ms > U.dateMs(AUDIT_MONTH) + DAY - 1 ? 150000 : 75000 }; },
      out(o) { const r = this.calc(o); return [['The report', 'One Form 26, ' + (o.other ? 'for accounts audited under another law (what Form 3CA was for)' : 'for accounts not audited under another law (what Form 3CB was for)') + ', with the statement of particulars (the former Form 3CD)'],
        ['Why the audit is due', num(o.turn) > r.limit ? (o.kind === 'Profession' ? 'Gross receipts' : 'Turnover') + ' of ' + money(o.turn) + ' above the limit of ' + money(r.limit) : 'Income declared below the presumptive rate, with a total income above the amount not charged to tax'],
        ['Furnished by', 'The specified date, ' + AUDIT_DUE + ': one month before the due date of the return'], ['Furnished on ' + esc(o.on), r.late ? '<b>Late</b>: a fee of ' + money(r.fee) + ' (section 428: ₹75,000 for a delay of up to a month, ₹1,50,000 after it; it does not go by the turnover)' : '<b>In time</b>'],
        ['The return', 'Due on 31/10/2027: say in it that the accounts are audited, with the date of this report'], ['On the real portal', 'The chartered accountant uploads the report with the UDIN; the taxpayer accepts it under Worklist']]; } },
    /* Form 39, Form 31 and Form 44 are Form 10E, Form 10BA and Form 67 for tax year 2026-27, under the sections of the
       Income-tax Act, 2025. The slabs of tax year 2026-27 are those of 2025-26 (TAX '2026-27', as Form 15G above). */
    '39': { t: 'Relief when salary is received in arrears, for tax year 2026-27 (section 157(1) of the Income-tax Act, 2025, the former section 89): the tax the arrears add this year, less what they would have added in the year they belong to', who: ['Individual'], ty: true,
      specs: () => [tyRo, N('arr', 'Arrears of salary received in tax year 2026-27 that belong to 2025-26', { req: true }), N('ti27', 'Total income of tax year 2026-27, without the arrears', { req: true }), { k: 'old27', t: 'Old tax regime in tax year 2026-27', ty: 'chk' }, N('ti26', 'Total income of 2025-26 as assessed, without the arrears', { req: true }), { k: 'old26', t: 'Old tax regime in 2025-26', ty: 'chk' }],
      check: (o) => !(num(o.arr) > 0) ? ['arr', 'Give the arrears of salary received'] : null,
      calc(o, u) { const a = TAX('2026-27', num(o.ti27) + num(o.arr), o.old27, u.dob), b = TAX('2026-27', o.ti27, o.old27, u.dob), c = TAX('2026-27', num(o.ti26) + num(o.arr), o.old26, u.dob), e = TAX('2026-27', o.ti26, o.old26, u.dob); return { a, b, c, e, now: r2(a - b), then: r2(c - e), relief: Math.max(0, r2(a - b - (c - e))) }; },
      out(o, u) { const r = this.calc(o, u); return [['Tax on the income of tax year 2026-27 with the arrears', money(r.a)], ['Tax on it without the arrears', money(r.b)], ['Tax the arrears add in tax year 2026-27', money(r.now)], ['Tax on the income of 2025-26 with the arrears', money(r.c)], ['Tax on it without the arrears', money(r.e)], ['Tax the arrears would have added in 2025-26', money(r.then)], ['Relief u/s 157(1)', '<b>' + money(r.relief) + '</b>'], ['In the return', 'Claim the relief in the return of tax year 2026-27; the form is furnished before the return']]; } },
    '31': Object.assign({}, FDEF['10BA'], { t: 'Declaration for the deduction of rent paid, for tax year 2026-27 (section 134 of the Income-tax Act, 2025, the former section 80GG), by a person who gets no house rent allowance; old tax regime', ty: true,
      specs: () => [tyRo].concat(FDEF['10BA'].specs().slice(1).map(f => f.k === 'rent' ? Object.assign({}, f, { t: 'Rent paid in the tax year' }) : f.k === 'mon' ? Object.assign({}, f, { t: 'Months of the tax year the rent was paid for' }) : f)),
      check: (o) => { const e = FDEF['10BA'].check(o); return e ? [e[0], e[1].replace('Section 80GG', 'Section 134')] : null; },
      out(o) { const r = this.calc(o); return [['₹5,000 a month', money(r.a)], ['25% of the total income', money(r.b)], ['Rent paid above 10% of the total income', money(r.c)], ['Deduction u/s 134: the least of the three', '<b>' + money(r.ded) + '</b>']]; } }),
    '44': Object.assign({}, FDEF['67'], { t: 'Statement of income from another country and of the credit for the tax paid there, for tax year 2026-27 (the former Form 67): furnished before the return of the year is filed', ty: true,
      specs: () => [tyRo].concat(FDEF['67'].specs().slice(1).filter(f => f.k !== 'on').map(f => f.k === 'tiAll' ? Object.assign({}, f, { t: 'Total income of the tax year in India, with this income' }) : f)),
      check(o) {
        if (!(num(o.inc) > 0)) return ['inc', 'Give the income from that country'];
        if (num(o.inc) > num(o.tiAll)) return ['tiAll', 'The total income in India has this income in it: it cannot be less'];
        if (num(o.taxAll) > num(o.tiAll)) return ['taxAll', 'The tax cannot be more than the income'];
        return num(o.dtaa) > 100 ? ['dtaa', 'A rate is not above 100%'] : null;
      } }) });
  /* Added on 30 Dec 2026, for assessment year 2026-27 (the income of 2025-26, Income-tax Act, 1961): the reports of an
     accountant (Form 29B, 29C, 10DA, 3CEB), the forms of a charitable or religious trust (Form 10, 9A, 10B, 10BB, 10BD),
     Form 10F of a non-resident, the appeals (Form 35, Form 36) and the immunity from penalty (Form 68). */
  const ms = (v) => U.dateMs(v) || 0, lateBy = (o, k, last, what) => ms(o[k]) > ms(last) + DAY - 1 ? [k, what + ', ' + last] : null, crore = 10000000;
  const CA = [{ k: 'mno', t: 'Membership No. of the accountant', req: true, hint: '6 digits' }, { k: 'udin', t: 'UDIN of the report', req: true, up: true, hint: '18 characters: 8 digits and 10 letters or digits' }, { k: 'rdate', t: 'Date of the report', ty: 'date', req: true, hint: 'In the practice an earlier day can be given, to practise a report furnished in time' }];
  const caBad = (o, last, what) => !/^[0-9]{6}$/.test(o.mno) ? ['mno', 'A membership number is 6 digits'] : !UDIN.test(o.udin) ? ['udin', 'A UDIN is 18 characters: the 8 digits of the membership number and the year, then 10 letters or digits'] : ms(o.rdate) > Date.now() ? ['rdate', 'The date of the report is today or an earlier day'] : lateBy(o, 'rdate', last, what);
  const trustRule = (o) => num(o.inc) > 5 * crore || o.fc || o.abroad ? '10B' : '10BB';
  const trustAudit = (k) => ({ t: 'Audit report of a charitable or religious trust or institution (section 12A(1)(b), rule 17B): Form 10B where the total income is above ₹5 crore, or foreign contribution was received, or income was applied outside India; Form 10BB otherwise', who: ['Trust'],
    specs: () => [yearRo, N('inc', 'Total income of the trust before sections 11 and 12', { req: true }), { k: 'fc', t: 'Foreign contribution was received in the year', ty: 'chk' }, { k: 'abroad', t: 'A part of the income was applied outside India', ty: 'chk' }].concat(CA),
    check: (o) => (trustRule(o) !== k ? ['inc', 'On these particulars the report is made in Form ' + trustRule(o) + ', not Form ' + k + ': Form 10B is for income above ₹5 crore, foreign contribution, or income applied outside India'] : null) || caBad(o, '30/09/2026', 'The audit report is furnished one month before the due date of the return'),
    out: () => [['Form', 'Form ' + k], ['Due date of the report', '30/09/2026'], ['In the return', 'ITR-7 names this report with its date and UDIN: without it the exemption of sections 11 and 12 is lost']] });
  const feeDay = (o, last, per) => Math.max(0, Math.floor((ms(o.on) - ms(last)) / DAY)) * per;
  Object.assign(FDEF, {
    '29B': { t: 'Report of an accountant on the book profit of a company and its minimum alternate tax (section 115JB): furnished one month before the due date of the return', who: ['Company'],
      specs: () => [yearRo, N('bp', 'Book profit u/s 115JB', { req: true }), N('normal', 'Tax on the total income under the normal provisions, before surcharge and cess', { req: true }), N('credit', 'MAT credit brought forward')].concat(CA),
      check: (o, u, d) => ((d.it.forms || []).some(f => f.uid === u.id && (f.form === '10-IC' || f.form === '10-ID')) ? ['bp', u.pan + ' has opted for section 115BAA or 115BAB (Form 10-IC, Form 10-ID): the minimum alternate tax does not apply to it'] : null) || caBad(o, '30/09/2026', 'Form 29B is furnished one month before the due date of the return'),
      calc(o) { const mat = r2(num(o.bp) * 0.15), normal = num(o.normal), more = Math.max(0, r2(mat - normal)), used = normal > mat ? Math.min(num(o.credit), r2(normal - mat)) : 0; return { mat, pay: r2(Math.max(mat, normal) - used), more, used }; },
      out(o) { const r = this.calc(o); return [['Minimum alternate tax: 15% of the book profit', money(r.mat)], ['Tax under the normal provisions', money(o.normal)], ['Tax payable, before surcharge and cess', '<b>' + money(r.pay) + '</b>'], [r.more > 0 ? 'MAT credit of this year, carried forward 15 years' : 'MAT credit of earlier years set off', money(r.more > 0 ? r.more : r.used)]]; } },
    '29C': { t: 'Report of an accountant on the adjusted total income and the alternate minimum tax of a person other than a company (section 115JC): furnished one month before the due date of the return', who: ['Individual', 'Firm', 'LLP'],
      specs: () => [yearRo, N('ati', 'Adjusted total income u/s 115JC', { req: true }), N('normal', 'Tax on the total income under the normal provisions, before surcharge and cess', { req: true }), N('credit', 'AMT credit brought forward')].concat(CA),
      check: (o, u) => (statusOf(u) === 'Individual' && num(o.ati) <= 2000000 ? ['ati', 'The alternate minimum tax does not apply to an individual whose adjusted total income is ₹20 lakh or less (section 115JEE)'] : null) || caBad(o, '30/09/2026', 'Form 29C is furnished one month before the due date of the return'),
      calc(o) { const amt = r2(num(o.ati) * 0.185), normal = num(o.normal), more = Math.max(0, r2(amt - normal)), used = normal > amt ? Math.min(num(o.credit), r2(normal - amt)) : 0; return { amt, pay: r2(Math.max(amt, normal) - used), more, used }; },
      out(o) { const r = this.calc(o); return [['Alternate minimum tax: 18.5% of the adjusted total income', money(r.amt)], ['Tax under the normal provisions', money(o.normal)], ['Tax payable, before surcharge and cess', '<b>' + money(r.pay) + '</b>'], [r.more > 0 ? 'AMT credit of this year, carried forward 15 years' : 'AMT credit of earlier years set off', money(r.more > 0 ? r.more : r.used)]]; } },
    '10DA': { t: 'Report of an accountant for the deduction for the employment of new employees (section 80JJAA): 30% of the additional employee cost, for three assessment years', who: ['Individual', 'Firm', 'LLP', 'Company'],
      specs: () => [yearRo, N('staff', 'Additional employees of the year', { req: true }), N('cost', 'Additional employee cost of the year', { req: true }), { k: 'cap', t: 'Each of them is paid ₹25,000 a month or less', ty: 'chk', span: true }, { k: 'days', t: 'Each was employed for 240 days or more in the year (150 in apparel, footwear or leather)', ty: 'chk', span: true }, { k: 'audit', t: 'The accounts are audited u/s 44AB', ty: 'chk', span: true }].concat(CA),
      check: (o) => (!(num(o.staff) >= 1) ? ['staff', 'Give the additional employees of the year'] : !(num(o.cost) > 0) ? ['cost', 'Give the additional employee cost'] : !o.cap ? ['cap', 'An employee paid more than ₹25,000 a month is not an additional employee for this deduction'] : !o.days ? ['days', 'One employed for fewer days is counted in the next year, when the days are made up'] : !o.audit ? ['audit', 'Section 80JJAA is for an assessee whose accounts are audited u/s 44AB'] : null) || caBad(o, '30/09/2026', 'Form 10DA is furnished one month before the due date of the return'),
      calc: (o) => ({ ded: r2(num(o.cost) * 0.3) }),
      out(o) { const r = this.calc(o); return [['Deduction u/s 80JJAA: 30% of the additional employee cost', '<b>' + money(r.ded) + '</b>'], ['Allowed for', 'Assessment years 2026-27, 2027-28 and 2028-29'], ['In the return', 'Claim it under Chapter VI-A, heading C: the alternate minimum tax then applies to a firm or an LLP']]; } },
    '3CEB': { t: 'Report of an accountant on international transactions and specified domestic transactions with associated enterprises (section 92E): by 31/10/2026, a month before the return of such a person is due', who: ['Firm', 'LLP', 'Company'],
      specs: () => [yearRo, { k: 'ae', t: 'Name of the associated enterprise', req: true }, { k: 'country', t: 'Country of the associated enterprise', req: true }, N('intl', 'International transactions of the year'), N('sdt', 'Specified domestic transactions of the year'), { k: 'method', t: 'Method by which the arm\'s length price is found', ty: 'sel', o: ['Comparable uncontrolled price', 'Resale price', 'Cost plus', 'Profit split', 'Transactional net margin', 'Other method'], req: true }].concat(CA),
      check: (o) => (!(num(o.intl) + num(o.sdt) > 0) ? ['intl', 'Give the value of the transactions the report is on'] : !(num(o.intl) > 0) && num(o.sdt) <= 20 * crore ? ['sdt', 'Specified domestic transactions are reported where they are above ₹20 crore in the year'] : null) || caBad(o, '31/10/2026', 'Form 3CEB is furnished on or before'),
      out: (o) => [['Transactions reported', money(num(o.intl) + num(o.sdt))], ['Due date of the return', '30/11/2026'], ['Documents of rule 10D', num(o.intl) > crore ? 'Kept: the international transactions are above ₹1 crore' : 'Not prescribed for international transactions of ₹1 crore or less']] },
    '10': { t: 'Statement of a charitable or religious trust that accumulates or sets apart income for a purpose, for not more than five years (section 11(2)): at least two months before the due date of the return', who: ['Trust'],
      specs: () => [yearRo, N('acc', 'Amount accumulated or set apart', { req: true }), { k: 'purpose', t: 'Purpose of the accumulation', req: true, span: true }, N('yrs', 'Period of the accumulation, in years', { req: true }), { k: 'inv', t: 'The amount is invested or deposited in the modes of section 11(5)', ty: 'chk', span: true }, Object.assign({ def: today() }, onDay)],
      check: (o) => !(num(o.acc) > 0) ? ['acc', 'Give the amount accumulated'] : !(num(o.yrs) >= 1 && num(o.yrs) <= 5 && num(o.yrs) === Math.floor(num(o.yrs))) ? ['yrs', 'Income is accumulated for five years at most'] : String(o.purpose).length < 10 ? ['purpose', 'Name the purpose: a general one, such as the objects of the trust, is not enough'] : !o.inv ? ['inv', 'What is accumulated is kept in the modes of section 11(5): otherwise it is income of the year'] : lateBy(o, 'on', '31/08/2026', 'Form 10 is furnished at least two months before the due date of the return') || dayBad(o),
      out: (o) => [['Accumulated', money(o.acc)], ['To be applied by', 'The end of 2025-26 + ' + o.yrs + ' year' + (num(o.yrs) === 1 ? '' : 's') + ': what is not applied by then is income of the year after'], ['In the return', 'Shown in ITR-7 as accumulated u/s 11(2)']] },
    '9A': { t: 'Option of a charitable or religious trust to have income treated as applied in the year, though it is applied later (Explanation 1 to section 11(1)): at least two months before the due date of the return', who: ['Trust'],
      specs: () => [yearRo, N('amt', 'Income to be deemed applied', { req: true }), { k: 'why', t: 'It was not applied in the year because', ty: 'sel', o: ['The income was not received during the year', 'Any other reason'], req: true, span: true }, Object.assign({ def: today() }, onDay)],
      check: (o) => !(num(o.amt) > 0) ? ['amt', 'Give the income to be deemed applied'] : lateBy(o, 'on', '31/08/2026', 'Form 9A is furnished at least two months before the due date of the return') || dayBad(o),
      out: (o) => [['Deemed applied in 2025-26', money(o.amt)], ['To be applied', /not received/.test(o.why) ? 'In the year it is received, or the year after' : 'In 2026-27'], ['In the return', 'Shown in ITR-7 as deemed application; not applied in time, it is income then']] },
    '10B': trustAudit('10B'), '10BB': trustAudit('10BB'),
    '10BD': { t: 'Statement of the donations a trust or institution approved u/s 80G received in the year, donor by donor: by 31 May after the year; the donor gets the certificate in Form 10BE', who: ['Trust'],
      specs: () => [{ k: 'ay', t: 'Financial Year', ty: 'ro', def: '2025-26' }, { k: 'donor', t: 'Name of the donor', req: true }, { k: 'did', t: 'PAN or Aadhaar of the donor', req: true, up: true }, { k: 'kind', t: 'Donation', ty: 'sel', o: ['Corpus', 'Specific grant', 'Others'], req: true }, { k: 'mode', t: 'Received in', ty: 'sel', o: ['Cash', 'Kind', 'Cheque or draft', 'Electronic mode'], req: true }, N('amt', 'Amount of the donation', { req: true }), Object.assign({ def: today() }, onDay)],
      check: (o) => !/^([A-Z]{5}[0-9]{4}[A-Z]|[0-9]{12})$/.test(o.did) ? ['did', 'Give the PAN (10 characters) or the Aadhaar number (12 digits) of the donor'] : !(num(o.amt) > 0) ? ['amt', 'Give the amount of the donation'] : dayBad(o),
      calc: (o) => ({ fee: feeDay(o, '31/05/2026', 200) }),
      out(o) { const r = this.calc(o); return [['Certificate to the donor', 'Form 10BE, by 31 May'], ['Deduction u/s 80G for the donor', o.mode === 'Kind' ? 'None: a donation in kind is not deducted' : o.mode === 'Cash' && num(o.amt) > 2000 ? 'None: a donation in cash above ₹2,000 is not deducted' : 'Allowed on that certificate'], ['Fee for delay (section 234G), ₹200 a day', money(r.fee)]]; } },
    '10F': { t: 'Information given by a non-resident who claims the relief of a tax treaty, where the tax residency certificate does not carry it (section 90(5), rule 21AB); from tax year 2026-27 it is Form 41', who: ['Individual', 'Firm', 'LLP', 'Company', 'Trust'],
      specs: () => [yearRo, { k: 'country', t: 'Country or territory of residence', req: true }, { k: 'tin', t: 'Tax identification number there', req: true, up: true }, { k: 'from', t: 'Resident there from', ty: 'date', req: true }, { k: 'to', t: 'To', ty: 'date', req: true }, { k: 'addr', t: 'Address in that country', req: true, span: true }, { k: 'trc', t: 'The tax residency certificate of that country is held', ty: 'chk', span: true }, Object.assign({ def: today() }, onDay)],
      check: (o) => ms(o.to) < ms(o.from) ? ['to', 'The period does not end before it begins'] : !o.trc ? ['trc', 'The relief of a treaty is claimed only with the tax residency certificate (section 90(4)): Form 10F adds what it does not say'] : dayBad(o),
      out: (o) => [['Resident of', esc(o.country) + ', ' + esc(o.from) + ' to ' + esc(o.to)], ['Outcome', 'The payer in India deducts tax at the rate of the treaty, where that is lower'], ['Kept', 'With the tax residency certificate, for the payer and the department']] },
    '35': { t: 'Appeal to the Joint Commissioner (Appeals) or the Commissioner (Appeals) against an order of the Assessing Officer (section 246A): within 30 days of the notice of demand or the order', who: ['Individual', 'Firm', 'LLP', 'Company', 'Trust'],
      specs: () => [yearRo, { k: 'oref', t: 'Order appealed against: its number (DIN)', req: true, up: true }, { k: 'sec', t: 'Section of the order', ty: 'sel', o: ['143(1)', '143(3)', '144', '147', '154', '270A (penalty)', 'Other'], req: true }, { k: 'served', t: 'Date the order or the notice of demand was served', ty: 'date', req: true }, N('assessed', 'Total income assessed'), N('demand', 'Tax demanded'), { k: 'grounds', t: 'Grounds of appeal', ty: 'area', req: true, span: true }, { k: 'paid', t: 'The tax on the income returned is paid', ty: 'chk', span: true }, { k: 'late', t: 'The appeal is late: condonation of the delay is prayed for', ty: 'chk', span: true }, Object.assign({ def: today() }, onDay)],
      check: (o) => dayBad(o) || (ms(o.on) < ms(o.served) ? ['served', 'An order is appealed against after it is served'] : ms(o.on) > ms(o.served) + 30 * DAY && !o.late ? ['late', 'The appeal is filed within 30 days of the service (section 249(2)): this one is ' + Math.floor((ms(o.on) - ms(o.served)) / DAY) + ' days after. Tick the prayer for condonation and show sufficient cause in the grounds'] : !o.paid ? ['paid', 'No appeal is admitted unless the tax on the income returned is paid (section 249(4))'] : String(o.grounds).length < 20 ? ['grounds', 'Give the grounds on which the order is wrong'] : null),
      calc: (o) => ({ fee: !(num(o.assessed) > 0) ? 250 : num(o.assessed) <= 100000 ? 250 : num(o.assessed) <= 200000 ? 500 : 1000 }),
      out(o) { const r = this.calc(o); return [['Fee of the appeal (section 249(1))', '<b>' + money(r.fee) + '</b>' + (num(o.assessed) > 0 ? ' on an assessed income of ' + money(o.assessed) : ': a matter other than the assessed income')], ['Last day without condonation', fmtD(new Date(ms(o.served) + 30 * DAY))], ['Next', 'The appeal is heard and decided by an order u/s 250; an appeal against that lies to the Tribunal in Form 36']]; } },
    '36': { t: 'Appeal to the Income Tax Appellate Tribunal against an order of the Commissioner (Appeals) (section 253): within 60 days of the day the order is communicated', who: ['Individual', 'Firm', 'LLP', 'Company', 'Trust'],
      specs: () => [yearRo, { k: 'oref', t: 'Order of the Commissioner (Appeals): its number (DIN)', req: true, up: true }, { k: 'served', t: 'Date the order was communicated', ty: 'date', req: true }, N('assessed', 'Total income as computed by the Assessing Officer'), { k: 'grounds', t: 'Grounds of appeal', ty: 'area', req: true, span: true }, { k: 'late', t: 'The appeal is late: condonation of the delay is prayed for', ty: 'chk', span: true }, Object.assign({ def: today() }, onDay)],
      check: (o) => dayBad(o) || (ms(o.on) < ms(o.served) ? ['served', 'An order is appealed against after it is communicated'] : ms(o.on) > ms(o.served) + 60 * DAY && !o.late ? ['late', 'The appeal is filed within 60 days of the communication (section 253(3)): this one is ' + Math.floor((ms(o.on) - ms(o.served)) / DAY) + ' days after. Tick the prayer for condonation'] : String(o.grounds).length < 20 ? ['grounds', 'Give the grounds on which the order is wrong'] : null),
      calc: (o) => ({ fee: !(num(o.assessed) > 0) ? 500 : num(o.assessed) <= 100000 ? 500 : num(o.assessed) <= 200000 ? 1500 : Math.min(10000, Math.round(num(o.assessed) * 0.01)) }),
      out(o) { const r = this.calc(o); return [['Fee of the appeal (section 253(6))', '<b>' + money(r.fee) + '</b>' + (num(o.assessed) > 200000 ? ': 1% of the assessed income, not more than ₹10,000' : '')], ['Last day without condonation', fmtD(new Date(ms(o.served) + 60 * DAY))], ['Next', 'The Tribunal is the last authority on the facts; on a substantial question of law an appeal lies to the High Court']]; } },
    '68': { t: 'Application for immunity from the penalty for under-reporting of income and from prosecution (section 270AA): within one month from the end of the month in which the assessment order is received', who: ['Individual', 'Firm', 'LLP', 'Company', 'Trust'],
      specs: () => [yearRo, { k: 'oref', t: 'Assessment order: its number (DIN)', req: true, up: true }, { k: 'served', t: 'Date the order was received', ty: 'date', req: true }, { k: 'paid', t: 'The tax and the interest of the order are paid within the time of the notice of demand', ty: 'chk', span: true }, { k: 'noapp', t: 'No appeal is filed against the order', ty: 'chk', span: true }, { k: 'under', t: 'The penalty is for under-reporting, not for misreporting of income', ty: 'chk', span: true }, Object.assign({ def: today() }, onDay)],
      last: (o) => { const s = new Date(ms(o.served)); return new Date(s.getFullYear(), s.getMonth() + 2, 0).getTime(); },
      check(o) { return dayBad(o) || (ms(o.on) < ms(o.served) ? ['served', 'The application follows the order'] : ms(o.on) > this.last(o) + DAY - 1 ? ['on', 'The application is made within one month from the end of the month in which the order is received: by ' + fmtD(new Date(this.last(o)))] : !o.paid ? ['paid', 'Immunity is given only where the tax and the interest of the order are paid in time'] : !o.noapp ? ['noapp', 'Immunity is given only where no appeal is filed against the order'] : !o.under ? ['under', 'There is no immunity where the penalty is for misreporting of income (section 270A(9))'] : null); },
      out(o) { return [['Last day of the application', fmtD(new Date(this.last(o)))], ['Decided', 'By the Assessing Officer, within one month from the end of the month of the application; the order is final'], ['If it is rejected', 'The time to appeal against the assessment order runs again, less the days this application took']]; } }
  });
  // The name a form goes by: its new number, with the old one in brackets
  const FNAME = { '93': 'Form 93 (49A)', '94': 'Form 94 (49A)', '26': 'Form 26 (3CA / 3CB / 3CD)', '39': 'Form 39 (10E)', '31': 'Form 31 (10BA)', '44': 'Form 44 (67)' }, fname = (k) => FNAME[k] || 'Form ' + k;
  // (the three of the 1961 Act say which year they are for, and which form follows them)
  [['10E', '39'], ['10BA', '31'], ['67', '44']].forEach(([a, b]) => { FDEF[a].t += '. For assessment year 2026-27, the income of 2025-26: from tax year 2026-27 it is Form ' + b; });
  // The year a filed form is for, as it is listed
  const yearOf = (f) => (FDEF[f.form] || {}).ty ? 'Tax Year 2026-27' : f.ay ? 'AY ' + f.ay : '';
  // Whom a form with no PAN yet is filled for (noPan: the applications for one)
  const NOBODY = { id: '', pan: '' };

  // Form 15G and Form 15H are one declaration, for two ages
  ['15G', '15H'].forEach(k => { const F = FDEF[k], age = (u) => ageAt(u.dob, '31/03/2027');
    F.specs = () => [{ k: 'ty', t: 'Year of the income', ty: 'ro', def: 'Tax Year 2026-27 (1 April 2026 to 31 March 2027)' }, { k: 'payer', t: 'Name of the bank or other payer', req: true }, { k: 'nature', t: 'Nature of the income', ty: 'sel', o: ['Interest on deposits', 'Dividend', 'Rent', 'Withdrawal from the provident fund', 'Other'], req: true },
      N('amt', 'Income for which this declaration is made', { req: true }), N('other', 'Income declared in other such forms of the year'), N('est', 'Estimated total income of the year, with all of it', { req: true })];
    F.check = (o, u) => {
      const a = age(u);
      if (F.senior ? a < 60 : a >= 60) return ['payer', F.senior ? 'Form 15H is for a resident of 60 years or more: ' + u.pan + ' is ' + a + '. File Form 15G.' : 'At ' + a + ' years the declaration is made in Form 15H'];
      if (!(num(o.amt) > 0)) return ['amt', 'Give the income the declaration is for'];
      if (num(o.est) < num(o.amt) + num(o.other)) return ['est', 'The estimated total income has the declared income in it: it cannot be less'];
      const tax = TAX('2026-27', o.est, false, u.dob);
      if (tax > 0) return ['est', 'The tax on a total income of ' + money(o.est) + ' is ' + money(tax) + ': the declaration is for a person whose tax for the year is nil'];
      if (!F.senior && num(o.amt) + num(o.other) > 400000) return ['amt', 'Form 15G is not for income above the amount that is not charged to tax, ₹4,00,000: tax is deducted, and claimed back in the return'];
      return null;
    };
    F.out = (o) => [['Tax on the estimated total income', money(0) + ' (within the rebate of the new tax regime)'], ['Outcome', esc(o.payer) + ' deducts no tax at source on this income'], ['Kept by', 'The payer, who reports it to the department quarter by quarter']]; });

  // (the order they are listed in: an object would put Form 67 first)
  const FLIST = ['93', '94', '10-IEA', '26', '10E', '39', '67', '44', '10BA', '31', '15G', '15H', '10-IC', '10-ID', '29B', '29C', '10DA', '3CEB', '10', '9A', '10B', '10BB', '10BD', '10F', '35', '36', '68'];
  // (as File Income Tax Forms of the e-filing portal sets them out, by whose forms they are)
  const FGROUPS = [['Permanent Account Number (PAN)', ['93', '94']], ['Persons with Business / Professional Income', ['10-IEA', '26', '10-IC', '10-ID']], ['Persons without Business / Professional Income', ['10E', '39', '10BA', '31', '15G', '15H']], ['Persons not dependent on any Source of Income (Source of Income not relevant)', ['67', '44']], ['Reports of an Accountant', ['29B', '29C', '10DA', '3CEB']], ['Charitable and Religious Trusts', ['10', '9A', '10B', '10BB', '10BD']], ['Non-residents, Appeals and Penalties', ['10F', '35', '36', '68']]];
  const panFor = (f, who) => who(f.uid).pan || (f.calc || {}).pan || '';
  // The name on an application for a PAN
  const nameIn = (f) => f.d.name || [f.d.fname, f.d.mname, f.d.lname].filter(Boolean).join(' ');
  const Forms = {
    FDEF, fname,
    html(d) {
      const users = d.it.users, who = (id) => users.find(u => u.id === id) || {}, list = (d.it.forms || []).slice().sort((a, b) => num(b.filedAt) - num(a.filedAt));
      return '<div class="trn-h" style="margin-top:14px">Income Tax Forms</div>' + card('', '<p style="margin:0 0 8px">The statutory forms that go with a return: each is checked against its rule, worked out where it comes to a figure, and given an acknowledgement number.</p>' +
        table(['Form', 'What it is for', 'Who files it'], FLIST.map(k => '<tr><td><b>' + esc(fname(k)) + '</b></td><td class="left">' + esc(FDEF[k].t) + '</td><td>' + esc(FDEF[k].who.join(', ')) + '</td></tr>'), 'ifForms') + '<div class="btnrow"><button class="btn green" id="ifNew">File a form</button></div>') +
        table(['Form', 'PAN', 'Filed on', 'Acknowledgement No.', ''], list.map(f => '<tr><td><b>' + esc(fname(f.form)) + '</b></td><td>' + esc(panFor(f, who)) + '</td><td>' + esc(f.d.on || fmtD(new Date(f.filedAt))) + '</td><td>' + esc(f.ack) + '</td><td class="actions"><button class="btn sm outline" data-ifview="' + f.id + '">View</button><button class="btn sm red" data-ifdel="' + f.id + '">Delete</button></td></tr>'), 'ifList', 'No form filed yet. Press File a form.');
    },
    wire(root) {
      if ($('#ifNew', root)) $('#ifNew', root).onclick = () => Forms.start();
      $$('[data-ifview]', root).forEach(b => b.onclick = () => Forms.view(b.dataset.ifview));
      $$('[data-ifdel]', root).forEach(b => b.onclick = () => UI.confirm('Delete form', 'Delete this practice form?', () => { const x = load(); x.it.forms = (x.it.forms || []).filter(f => f.id !== b.dataset.ifdel); save(x); go({ tab: 'itax' }); }, 'Delete'));
    },
    /* e-File > Income Tax Forms: File Income Tax Forms (the forms by whose they are, a search, File Now on each) and View
       Filed Forms (what was submitted, by PAN and by form), as the e-filing portal has them. */
    page(view) {
      const d = load(), users = d.it.users, bar = Training.itx.bar, all = (d.it.forms || []).slice().sort((a, b) => num(b.filedAt) - num(a.filedAt)), who = (id) => users.find(u => u.id === id) || {};
      if (view) {
        const root = frame('Training: Income Tax', 'itax', bar('vforms') + card('View Filed Forms', '<div class="grid2" style="margin-bottom:8px">' + UI.field('PAN', UI.select('vfU', users.map(u => [u.id, u.pan + '  ' + fullName(u)]), '', { blank: 'All' })) + UI.field('Form', UI.select('vfF', FLIST.map(k => [k, fname(k)]), '', { blank: 'All' })) + '</div><div id="vfOut"></div>'), ['e-File', 'Income Tax Forms', 'View Filed Forms']);
        const draw = () => { const u = UI.val('vfU', root), k = UI.val('vfF', root), l = all.filter(f => (!u || f.uid === u) && (!k || f.form === k));
          $('#vfOut', root).innerHTML = table(['Form', 'PAN', 'Year', 'Filed on', 'Acknowledgement No.', 'Status', ''], l.map(f => '<tr><td><b>' + esc(fname(f.form)) + '</b></td><td>' + esc(panFor(f, who)) + '<div class="small muted">' + esc(f.uid ? fullName(who(f.uid)) : nameIn(f)) + '</div></td><td>' + esc(yearOf(f)) + '</td><td>' + esc(f.d.on || fmtD(new Date(f.filedAt))) + '</td><td>' + esc(f.ack) + '</td><td><span class="pill ok">Submitted and e-Verified</span></td><td class="actions"><button class="btn sm outline" data-ifview="' + f.id + '">View</button><button class="btn sm red" data-ifdel="' + f.id + '">Delete</button></td></tr>'), 'ifList', 'No form is filed' + (u || k ? ' for this choice' : ' yet') + '. File one under File Income Tax Forms.');
          $$('[data-ifview]', root).forEach(b => b.onclick = () => Forms.view(b.dataset.ifview)); $$('[data-ifdel]', root).forEach(b => b.onclick = () => UI.confirm('Delete form', 'Delete this practice form?', () => { const x = load(); x.it.forms = (x.it.forms || []).filter(f => f.id !== b.dataset.ifdel); save(x); go({ tab: 'itax', v: 'vforms' }); }, 'Delete')); };
        Training.itx.wireBar(root); $('#vfU', root).onchange = draw; $('#vfF', root).onchange = draw; draw(); return;
      }
      const root = frame('Training: Income Tax', 'itax', bar('forms') + card('File Income Tax Forms', (users.length ? '<div class="grid2" style="margin-bottom:8px">' + UI.field('PAN', UI.select('ffU', users.map(u => [u.id, u.pan + '  ' + fullName(u) + ' (' + statusOf(u) + ')']), users[0].id), { req: true, hint: 'A form that is not for a taxpayer of this status cannot be filed under this PAN' }) + UI.field('Search a form', UI.input('ffQ', '', { placeholder: 'A form number, a section or a word: 10E, 80GG, regime ...' })) + '</div>' : '<p>A form is filed under a PAN: <button type="button" class="link" id="ffReg">register a taxpayer</button> first. One who has no PAN yet applies for it in Form 93 or Form 94, below.</p>') + '<div id="ffOut"></div>' +
        '<div class="trn-sub" style="margin:14px 0 6px">Forms as per Other Acts</div><div class="trn-tiles"><div class="trn-tile"><div class="th">FAST-DS 2026<br><b>Foreign Assets of Small Taxpayers Disclosure Scheme</b></div><div class="tb">The declaration in Form 1, the order in Form 2, the payment and the certificate.</div><div class="tf"><button class="btn sm green" id="ffFds">File Now</button></div></div></div>'), ['e-File', 'Income Tax Forms', 'File Income Tax Forms']);
      const draw = () => { const u = users.find(x => x.id === UI.val('ffU', root)), q = String(UI.val('ffQ', root) || '').trim().toLowerCase(), mine = u ? Forms.formsFor(u) : [];
        const groups = FGROUPS.map(g => [g[0], g[1].filter(k => !q || ('form ' + k + ' ' + fname(k) + ' ' + FDEF[k].t).toLowerCase().includes(q))]).filter(g => g[1].length);
        $('#ffOut', root).innerHTML = groups.length ? groups.map(g => '<div class="trn-sub" style="margin:12px 0 6px">' + esc(g[0]) + '</div><div class="trn-tiles wide">' + g[1].map(k => '<div class="trn-tile" data-form="' + k + '"><div class="th">' + esc(fname(k)) + '</div><div class="tb">' + esc(FDEF[k].t) + '.<div class="small muted" style="margin-top:4px">For: ' + esc(FDEF[k].who.join(', ')) + '</div></div><div class="tf"><button class="btn sm green" data-fnow="' + k + '"' + (FDEF[k].noPan || mine.includes(k) ? '' : ' disabled title="Not for a taxpayer of this status"') + '>File Now</button></div></div>').join('') + '</div>').join('') : '<div class="empty">No form of the practice matches "' + esc(q) + '".</div>';
        $$('[data-fnow]', root).forEach(b => b.onclick = () => Forms.fill(FDEF[b.dataset.fnow].noPan ? NOBODY : u, b.dataset.fnow, { tab: 'itax', v: 'vforms' })); Training.itx.annotate($('#ffOut', root)); };
      Training.itx.wireBar(root); $('#ffFds', root).onclick = () => go({ tab: 'fastds' }); if ($('#ffReg', root)) $('#ffReg', root).onclick = () => Training.ITax.register();
      if ($('#ffU', root)) { $('#ffU', root).onchange = draw; $('#ffQ', root).oninput = draw; } draw();
    },
    // The forms a taxpayer of this status files
    // (not the applications for a PAN: those are for one who has none)
    formsFor: (u) => FLIST.filter(k => !FDEF[k].noPan && FDEF[k].who.includes(statusOf(u))),
    start() {
      // (nobody registered yet: the page of the forms, where a PAN is applied for)
      const users = load().it.users; if (!users.length) { go({ tab: 'itax', v: 'forms' }); return; }
      const opts = (u) => Forms.formsFor(u).concat(FLIST.filter(k => FDEF[k].noPan)).map(k => [k, fname(k)]);
      const bg = UI.modal({ title: 'File Income Tax Forms', body: UI.field('PAN', UI.select('ifU', users.map(u => [u.id, u.pan + '  ' + fullName(u) + ' (' + statusOf(u) + ')']), users[0].id), { req: true }) + UI.field('Form', UI.select('ifF', opts(users[0]), (opts(users[0])[0] || [''])[0]), { req: true }) + '<div class="hint" id="ifWhat"></div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Continue', cls: 'green', onClick: (bg) => { const u = users.find(x => x.id === UI.val('ifU', bg)), k = UI.val('ifF', bg); if (!u || !FDEF[k]) { UI.toast('Choose the form'); return false; } bg.remove(); Forms.fill(FDEF[k].noPan ? NOBODY : u, k); return false; } }] });
      const say = () => { const k = UI.val('ifF', bg); $('#ifWhat', bg).textContent = FDEF[k] ? FDEF[k].t : 'No form of the practice is for a taxpayer of this status.'; };
      $('#ifU', bg).onchange = () => { const u = users.find(x => x.id === UI.val('ifU', bg)); $('#ifF', bg).innerHTML = opts(u).map(o => '<option value="' + o[0] + '">' + esc(o[1]) + '</option>').join(''); say(); };
      $('#ifF', bg).onchange = say; say();
    },
    // What is wrong with a form as filled: [field, words], or null
    bad(k, o, u, d) { for (const key of Object.keys(o)) if (typeof o[key] === 'number' && o[key] < 0) return [key, 'An amount cannot be negative']; return FDEF[k].check(o, u, d || load()); },
    // (then: where the screen goes once the form is submitted; the first screen of Income Tax when it is not said)
    fill(u, k, then) {
      const F = FDEF[k], sp = F.specs(u);
      const bg = UI.modal({ title: fname(k), wide: true, body: '<div class="hint" style="margin-bottom:8px">' + esc(F.t) + '.</div>' + kvs(F.noPan ? [['PAN', 'To be allotted on this application']] : [['PAN', '<b>' + esc(u.pan) + '</b>'], ['Name', esc(fullName(u))]]) + fieldsHtml(sp, {}, 'if_') + '<div id="ifOut" style="margin-top:10px"></div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Preview', cls: 'blue', onClick: (bg) => { read(bg, true); return false; } }, { label: 'Submit', cls: 'green', onClick: (bg) => {
          const o = read(bg, true); if (!o) return false;
          otp('e-Verify ' + fname(k), 'Enter the OTP sent to the mobile number registered with Aadhaar.', () => { const x = load(), f = { id: uid(), uid: u.id, form: k, ay: '2026-27', d: o, ack: digits(15), filedAt: Date.now(), createdAt: Date.now() }; if (F.calc) f.calc = F.calc(o, u); x.it.forms = (x.it.forms || []).concat([f]); save(x); bg.remove();
            UI.modal({ title: fname(k) + ' submitted', body: '<p>' + esc(fname(k)) + (F.noPan ? '' : ' of ' + esc(u.pan)) + ' is submitted and e-Verified. The Acknowledgement Number is</p><p class="trn-num" id="ifAck">' + esc(f.ack) + '</p>' + (F.noPan && f.calc ? '<p>The PAN allotted, a dummy PAN of the practice, is</p><p class="trn-num" id="ifPan">' + esc(f.calc.pan) + '</p>' : ''), buttons: [{ label: 'OK', cls: 'green', onClick: () => go(then || { tab: 'itax' }) }] }); });
          return false;
        } }] });
      // Reads the form; with show, says what is wrong or shows what the form comes to. The form as read, or null
      const read = (bg, show) => {
        const o = fieldsRead(sp, bg, 'if_'); if (fieldsBad(sp, o, bg, 'if_')) return null;
        const e = Forms.bad(k, o, u); if (e) { UI.mark('if_' + e[0], true, bg); UI.toast(e[1], 9000); $('#ifOut', bg).innerHTML = ''; return null; }
        if (show) $('#ifOut', bg).innerHTML = '<div class="trn-sub" style="margin-bottom:6px">What the form comes to</div>' + kvs(F.out(o, u));
        return o;
      };
    },
    view(id) {
      const d = load(), f = (d.it.forms || []).find(x => x.id === id); if (!f) return; const u = d.it.users.find(x => x.id === f.uid) || {}, F = FDEF[f.form];
      UI.modal({ title: fname(f.form), wide: true, body: '<div style="position:relative;overflow:hidden">' + Training.WM_IN + '<div class="trn-ban" style="margin-bottom:8px">' + Training.COPY + '</div></div>' + kvs([['PAN', '<b>' + esc(u.pan || (f.calc || {}).pan || '') + '</b>'], ['Name', esc(f.uid ? fullName(u) : nameIn(f))], ['Acknowledgement Number', '<b>' + esc(f.ack) + '</b>'], ['Submitted on', esc(fmtD(new Date(f.filedAt)))]]) +
        '<div class="trn-sub" style="margin:10px 0 6px">As filed</div>' + kvs(F.specs(u).filter(s => s.ty !== 'head' && f.d[s.k] !== '' && f.d[s.k] != null && f.d[s.k] !== false).map(s => [s.t, esc(s.ty === 'chk' ? 'Yes' : s.ty === 'num' ? U.indianNumber(f.d[s.k]) : String(f.d[s.k]))])) +
        '<div class="trn-sub" style="margin:10px 0 6px">What it comes to</div>' + kvs(F.out(f.d, u)), buttons: [{ label: 'Close', cls: 'outline' }] });
    }
  };
  Training.ITForms = Forms;
})(window);
