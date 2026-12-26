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
   for section 115BAA or 115BAB). Each is checked against its rule, worked out where it has a figure, and given an
   acknowledgement number. Kept in training.it.forms (appformat.js: trn:itf:<id>).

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
  const FLIST = ['10-IEA', '10E', '67', '10BA', '15G', '15H', '10-IC', '10-ID'];
  // (as File Income Tax Forms of the e-filing portal sets them out, by whose forms they are)
  const FGROUPS = [['Persons with Business / Professional Income', ['10-IEA', '10-IC', '10-ID']], ['Persons without Business / Professional Income', ['10E', '10BA', '15G', '15H']], ['Persons not dependent on any Source of Income (Source of Income not relevant)', ['67']]];
  const Forms = {
    FDEF,
    html(d) {
      const users = d.it.users, who = (id) => users.find(u => u.id === id) || {}, list = (d.it.forms || []).slice().sort((a, b) => num(b.filedAt) - num(a.filedAt));
      return '<div class="trn-h" style="margin-top:14px">Income Tax Forms</div>' + card('', '<p style="margin:0 0 8px">The statutory forms that go with a return: each is checked against its rule, worked out where it comes to a figure, and given an acknowledgement number.</p>' +
        table(['Form', 'What it is for', 'Who files it'], FLIST.map(k => '<tr><td><b>Form ' + k + '</b></td><td class="left">' + esc(FDEF[k].t) + '</td><td>' + esc(FDEF[k].who.join(', ')) + '</td></tr>'), 'ifForms') + '<div class="btnrow"><button class="btn green" id="ifNew">File a form</button></div>') +
        table(['Form', 'PAN', 'Filed on', 'Acknowledgement No.', ''], list.map(f => '<tr><td><b>Form ' + esc(f.form) + '</b></td><td>' + esc(who(f.uid).pan || '') + '</td><td>' + esc(f.d.on || fmtD(new Date(f.filedAt))) + '</td><td>' + esc(f.ack) + '</td><td class="actions"><button class="btn sm outline" data-ifview="' + f.id + '">View</button><button class="btn sm red" data-ifdel="' + f.id + '">Delete</button></td></tr>'), 'ifList', 'No form filed yet. Press File a form.');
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
        const root = frame('Training: Income Tax', 'itax', bar('vforms') + card('View Filed Forms', '<div class="grid2" style="margin-bottom:8px">' + UI.field('PAN', UI.select('vfU', users.map(u => [u.id, u.pan + '  ' + fullName(u)]), '', { blank: 'All' })) + UI.field('Form', UI.select('vfF', FLIST.map(k => [k, 'Form ' + k]), '', { blank: 'All' })) + '</div><div id="vfOut"></div>'), ['e-File', 'Income Tax Forms', 'View Filed Forms']);
        const draw = () => { const u = UI.val('vfU', root), k = UI.val('vfF', root), l = all.filter(f => (!u || f.uid === u) && (!k || f.form === k));
          $('#vfOut', root).innerHTML = table(['Form', 'PAN', 'Assessment Year', 'Filed on', 'Acknowledgement No.', 'Status', ''], l.map(f => '<tr><td><b>Form ' + esc(f.form) + '</b></td><td>' + esc(who(f.uid).pan || '') + '<div class="small muted">' + esc(fullName(who(f.uid))) + '</div></td><td>' + esc(f.ay || '') + '</td><td>' + esc(f.d.on || fmtD(new Date(f.filedAt))) + '</td><td>' + esc(f.ack) + '</td><td><span class="pill ok">Submitted and e-Verified</span></td><td class="actions"><button class="btn sm outline" data-ifview="' + f.id + '">View</button><button class="btn sm red" data-ifdel="' + f.id + '">Delete</button></td></tr>'), 'ifList', 'No form is filed' + (u || k ? ' for this choice' : ' yet') + '. File one under File Income Tax Forms.');
          $$('[data-ifview]', root).forEach(b => b.onclick = () => Forms.view(b.dataset.ifview)); $$('[data-ifdel]', root).forEach(b => b.onclick = () => UI.confirm('Delete form', 'Delete this practice form?', () => { const x = load(); x.it.forms = (x.it.forms || []).filter(f => f.id !== b.dataset.ifdel); save(x); go({ tab: 'itax', v: 'vforms' }); }, 'Delete')); };
        Training.itx.wireBar(root); $('#vfU', root).onchange = draw; $('#vfF', root).onchange = draw; draw(); return;
      }
      const root = frame('Training: Income Tax', 'itax', bar('forms') + card('File Income Tax Forms', (users.length ? '<div class="grid2" style="margin-bottom:8px">' + UI.field('PAN', UI.select('ffU', users.map(u => [u.id, u.pan + '  ' + fullName(u) + ' (' + statusOf(u) + ')']), users[0].id), { req: true, hint: 'A form that is not for a taxpayer of this status cannot be filed under this PAN' }) + UI.field('Search a form', UI.input('ffQ', '', { placeholder: 'A form number, a section or a word: 10E, 80GG, regime ...' })) + '</div>' : '<p>A form is filed under a PAN. <button type="button" class="link" id="ffReg">Register a taxpayer</button> first.</p>') + '<div id="ffOut"></div>' +
        '<div class="trn-sub" style="margin:14px 0 6px">Forms as per Other Acts</div><div class="trn-tiles"><div class="trn-tile"><div class="th">FAST-DS 2026<br><b>Foreign Assets of Small Taxpayers Disclosure Scheme</b></div><div class="tb">The declaration in Form 1, the order in Form 2, the payment and the certificate.</div><div class="tf"><button class="btn sm green" id="ffFds">File Now</button></div></div></div>'), ['e-File', 'Income Tax Forms', 'File Income Tax Forms']);
      const draw = () => { const u = users.find(x => x.id === UI.val('ffU', root)), q = String(UI.val('ffQ', root) || '').trim().toLowerCase(), mine = u ? Forms.formsFor(u) : [];
        const groups = FGROUPS.map(g => [g[0], g[1].filter(k => !q || ('form ' + k + ' ' + FDEF[k].t).toLowerCase().includes(q))]).filter(g => g[1].length);
        $('#ffOut', root).innerHTML = groups.length ? groups.map(g => '<div class="trn-sub" style="margin:12px 0 6px">' + esc(g[0]) + '</div><div class="trn-tiles wide">' + g[1].map(k => '<div class="trn-tile" data-form="' + k + '"><div class="th">Form ' + k + '</div><div class="tb">' + esc(FDEF[k].t) + '.<div class="small muted" style="margin-top:4px">For: ' + esc(FDEF[k].who.join(', ')) + '</div></div><div class="tf"><button class="btn sm green" data-fnow="' + k + '"' + (mine.includes(k) ? '' : ' disabled title="Not for a taxpayer of this status"') + '>File Now</button></div></div>').join('') + '</div>').join('') : '<div class="empty">No form of the practice matches "' + esc(q) + '".</div>';
        $$('[data-fnow]', root).forEach(b => b.onclick = () => Forms.fill(u, b.dataset.fnow, { tab: 'itax', v: 'vforms' })); Training.itx.annotate($('#ffOut', root)); };
      Training.itx.wireBar(root); $('#ffFds', root).onclick = () => go({ tab: 'fastds' }); if ($('#ffReg', root)) $('#ffReg', root).onclick = () => Training.ITax.register();
      if ($('#ffU', root)) { $('#ffU', root).onchange = draw; $('#ffQ', root).oninput = draw; } draw();
    },
    // The forms a taxpayer of this status files
    formsFor: (u) => FLIST.filter(k => FDEF[k].who.includes(statusOf(u))),
    start() {
      const users = load().it.users; if (!users.length) { UI.alert('Income Tax Forms', 'A form is filed under a PAN. Register a taxpayer first.'); return; }
      const opts = (u) => Forms.formsFor(u).map(k => [k, 'Form ' + k]);
      const bg = UI.modal({ title: 'File Income Tax Forms', body: UI.field('PAN', UI.select('ifU', users.map(u => [u.id, u.pan + '  ' + fullName(u) + ' (' + statusOf(u) + ')']), users[0].id), { req: true }) + UI.field('Form', UI.select('ifF', opts(users[0]), (opts(users[0])[0] || [''])[0]), { req: true }) + '<div class="hint" id="ifWhat"></div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Continue', cls: 'green', onClick: (bg) => { const u = users.find(x => x.id === UI.val('ifU', bg)), k = UI.val('ifF', bg); if (!u || !FDEF[k]) { UI.toast('Choose the form'); return false; } bg.remove(); Forms.fill(u, k); return false; } }] });
      const say = () => { const k = UI.val('ifF', bg); $('#ifWhat', bg).textContent = FDEF[k] ? FDEF[k].t : 'No form of the practice is for a taxpayer of this status.'; };
      $('#ifU', bg).onchange = () => { const u = users.find(x => x.id === UI.val('ifU', bg)); $('#ifF', bg).innerHTML = opts(u).map(o => '<option value="' + o[0] + '">' + esc(o[1]) + '</option>').join(''); say(); };
      $('#ifF', bg).onchange = say; say();
    },
    // What is wrong with a form as filled: [field, words], or null
    bad(k, o, u, d) { for (const key of Object.keys(o)) if (typeof o[key] === 'number' && o[key] < 0) return [key, 'An amount cannot be negative']; return FDEF[k].check(o, u, d || load()); },
    // (then: where the screen goes once the form is submitted; the first screen of Income Tax when it is not said)
    fill(u, k, then) {
      const F = FDEF[k], sp = F.specs(u);
      const bg = UI.modal({ title: 'Form ' + k, wide: true, body: '<div class="hint" style="margin-bottom:8px">' + esc(F.t) + '.</div>' + kvs([['PAN', '<b>' + esc(u.pan) + '</b>'], ['Name', esc(fullName(u))]]) + fieldsHtml(sp, {}, 'if_') + '<div id="ifOut" style="margin-top:10px"></div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Preview', cls: 'blue', onClick: (bg) => { read(bg, true); return false; } }, { label: 'Submit', cls: 'green', onClick: (bg) => {
          const o = read(bg, true); if (!o) return false;
          otp('e-Verify Form ' + k, 'Enter the OTP sent to the mobile number registered with Aadhaar.', () => { const x = load(), f = { id: uid(), uid: u.id, form: k, ay: '2026-27', d: o, ack: digits(15), filedAt: Date.now(), createdAt: Date.now() }; if (F.calc) f.calc = F.calc(o, u); x.it.forms = (x.it.forms || []).concat([f]); save(x); bg.remove();
            UI.modal({ title: 'Form ' + k + ' submitted', body: '<p>Form ' + k + ' of ' + esc(u.pan) + ' is submitted and e-Verified. The Acknowledgement Number is</p><p class="trn-num" id="ifAck">' + esc(f.ack) + '</p>', buttons: [{ label: 'OK', cls: 'green', onClick: () => go(then || { tab: 'itax' }) }] }); });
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
      UI.modal({ title: 'Form ' + f.form, wide: true, body: '<div class="trn-ban" style="margin-bottom:8px">TRAINING COPY. Made in BlitzBook for classroom practice; not a form filed with the Income Tax Department.</div>' + kvs([['PAN', '<b>' + esc(u.pan || '') + '</b>'], ['Name', esc(fullName(u))], ['Acknowledgement Number', '<b>' + esc(f.ack) + '</b>'], ['Submitted on', esc(fmtD(new Date(f.filedAt)))]]) +
        '<div class="trn-sub" style="margin:10px 0 6px">As filed</div>' + kvs(F.specs(u).filter(s => s.ty !== 'head' && f.d[s.k] !== '' && f.d[s.k] != null && f.d[s.k] !== false).map(s => [s.t, esc(s.ty === 'chk' ? 'Yes' : s.ty === 'num' ? U.indianNumber(f.d[s.k]) : String(f.d[s.k]))])) +
        '<div class="trn-sub" style="margin:10px 0 6px">What it comes to</div>' + kvs(F.out(f.d, u)), buttons: [{ label: 'Close', cls: 'outline' }] });
    }
  };
  Training.ITForms = Forms;
})(window);
