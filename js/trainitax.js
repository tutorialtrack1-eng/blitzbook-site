/* BlitzBook web portal - Training: income tax. What an individual does on the e-filing portal, as a classroom's
   practice: registering with a PAN, filing ITR-1 (Sahaj), ITR-2, ITR-3 or ITR-4 (Sugam), and e-Pay Tax (the challan
   for self-assessment, advance and regular assessment tax). Nothing is filed and no money moves. See training.js.

   One computation serves the four forms (compute): a form only decides which sections are asked for.
     ITR-1  salary, house property, other sources; total income up to ₹50 lakh
     ITR-2  the same without the limit, with capital gains and losses brought forward; no business income
     ITR-3  business or profession with a profit & loss account and a balance sheet, and all of ITR-2
     ITR-4  presumptive business income (sections 44AD, 44ADA, 44AE); total income up to ₹50 lakh
   The returns are those of the Income-tax Act, 1961 (assessment year 2026-27 is its last). The Income-tax Act, 2025
   applies from tax year 2026-27: its advance tax is paid here already, its returns fall due in 2027.
   The business sections (the Profit and Loss Account of ITR-3, section 44AD of ITR-4) can be filled from the books
   kept here: fromBooks.
   A speculative business (ITR-3 and the forms of trainitax2.js) is kept apart from the business: specOf.
   An updated return (section 139(8A), ITR-U) is any of the forms filed under that section: updRate, compute (addl).
   ITR-5 (a firm, an LLP), ITR-6 (a company) and ITR-7 (a charitable trust), and the statutory forms (10-IEA, 10E, 67,
   10BA, 15G / 15H, 10-IC, 10-ID), are in trainitax2.js, which takes what it shares from Training.itx. */
(function (global) {
  'use strict';
  const { r2, digits, uid, fmtD, load, save, fieldsHtml, fieldsRead, fieldsBad, otp, frame, go, card, kvs, kv3, table, withStates, dummyPan, ageAt } = Training.kit;
  const { esc, num } = U, money = U.money, DAY = 86400000;

  /* The rates of an assessment year, for an individual. new = section 115BAC (the regime that applies unless one
     opts out), old = the regime with the deductions. slabs: [upper limit, rate %]; rebate: [income up to, the most].
     due: the due date of the return, form by form (audit: accounts to be audited). cg: the rates of capital gains,
     given for a year in which one rate holds throughout (they changed on 23 July 2024, within 2024-25): ITR-2, ITR-3
     and ITR-4 are practised for the years that have them. */
  const AY = {
    '2026-27': { fyEnd: '31/03/2026', due: { 'ITR-1': '31/07/2026', 'ITR-2': '31/07/2026', 'ITR-3': '31/08/2026', 'ITR-4': '31/08/2026', 'ITR-5': '31/08/2026', 'ITR-6': '31/10/2026', 'ITR-7': '31/08/2026', audit: '31/10/2026' }, cg: { st111a: 20, lt: 12.5, free112a: 125000 }, houses: 2,
      new: { std: 75000, slabs: [[400000, 0], [800000, 5], [1200000, 10], [1600000, 15], [2000000, 20], [2400000, 25], [Infinity, 30]], rebate: [1200000, 60000] }, old: { std: 50000, rebate: [500000, 12500] } },
    '2025-26': { fyEnd: '31/03/2025', due: { 'ITR-1': '16/09/2025' }, houses: 1, new: { std: 75000, slabs: [[300000, 0], [700000, 5], [1000000, 10], [1200000, 15], [1500000, 20], [Infinity, 30]], rebate: [700000, 25000] }, old: { std: 50000, rebate: [500000, 12500] } } };
  const oldSlabs = (age) => age >= 80 ? [[500000, 0], [1000000, 20], [Infinity, 30]] : [[age >= 60 ? 300000 : 250000, 0], [500000, 5], [1000000, 20], [Infinity, 30]];
  const slabTax = (ti, slabs) => { let tax = 0, low = 0; slabs.forEach(([upto, rate]) => { if (ti > low) tax += (Math.min(ti, upto) - low) * rate / 100; low = upto; }); return tax; };
  const pos = (v) => Math.max(0, num(v));
  /* The sections of the Income-tax Act, 2025 (in force from 1 April 2026, tax year 2026-27) beside those of the 1961 Act
     the returns of assessment year 2026-27 are still filed under: [1961, 2025, what it is]. Taken from the comparison of
     the two Acts; a section that is not here is shown with its 1961 number alone. newSec(text) writes the new number
     after each of them in a text; annotate(root) does so on a screen (what is typed into a field is left alone). */
  const SEC = [['139(1)', '263(1)', 'Return of income, by the due date'], ['139(4)', '263(4)', 'Belated return'], ['139(5)', '263(5)', 'Revised return'], ['139(8A)', '263(6)', 'Updated return'], ['140A', '266', 'Self-assessment tax'], ['140B(3)', '267', 'Additional income-tax on an updated return'], ['140B', '267', 'Tax on an updated return'],
    ['115BAC', '202', 'New tax regime of an individual'], ['87A', '156', 'Rebate of a resident individual'], ['234A', '423', 'Interest for a late return'], ['234B', '424', 'Interest for short advance tax'], ['234C', '425', 'Interest on the instalments of advance tax'], ['234F', '428', 'Fee for a late return'], ['288A', '516', 'Rounding off of the total income'],
    ['80CCD(1B)', '124', 'Own contribution to the National Pension System'], ['80CCD(2)', '124', 'Employer\'s contribution to the National Pension System'], ['80C', '123', 'Life insurance, provident fund and the like'], ['80D', '126', 'Health insurance'], ['80E', '129', 'Interest on a loan for higher education'], ['80GG', '134', 'Rent paid'], ['80G', '133', 'Donations'],
    ['80TTA', '153', 'Interest on savings'], ['80TTB', '153', 'Interest on deposits, senior citizens'], ['80JJAA', '146', 'Additional employee cost'], ['80M', '148', 'Dividends received from other companies'],
    ['44ADA', '58', 'Presumptive income of a profession'], ['44AD', '58', 'Presumptive income of a business'], ['44AE', '58', 'Presumptive income of goods carriages'], ['44AB', '63', 'Audit of accounts'], ['43B', '37', 'Deductions on actual payment'], ['40(b)', '35', 'Interest and remuneration to partners'], ['32', '33', 'Depreciation'],
    ['111A', '196', 'Short-term gains on listed shares'], ['112A', '198', 'Long-term gains on listed shares'], ['112', '197', 'Long-term gains on other assets'], ['54EC', '85', 'Gains invested in bonds'], ['54F', '86', 'Gains invested in a house'], ['54', '82', 'Gains on a house invested in a house'],
    ['70', '108', 'Set-off of a loss within a head'], ['71', '109', 'Set-off of a loss against another head'], ['72', '112', 'Business loss carried forward'], ['73', '113', 'Speculation loss'], ['74', '111', 'Capital loss carried forward'],
    ['115JB', '206(1)', 'Minimum alternate tax of a company'], ['115JC', '206(2)', 'Alternate minimum tax'], ['115BAA', '200', 'Company at 22%'], ['115BAB', '201', 'New manufacturing company at 15%'], ['12AB', '332', 'Registration of a trust']];
  const SEC_RE = (() => { const q = (t) => t.replace(/[()]/g, '\\$&'), l = SEC.map(s => s[0]).sort((a, b) => b.length - a.length);
    // (a bare number is a section only after the words that say so; one with a letter or brackets wherever it stands)
    return new RegExp('(?<![\\w(])(?:(' + l.filter(t => /\D/.test(t)).map(q).join('|') + ')|(?<=\\b(?:[Ss]ections?|u\\/s) )(' + l.filter(t => !/\D/.test(t)).join('|') + '))(?![\\w(]| \\(new)', 'g'); })();
  const SEC_NEW = SEC.reduce((m, s) => { m[s[0]] = s[1]; return m; }, {});
  const newSec = (text) => String(text).replace(SEC_RE, (m) => m + ' (new: ' + SEC_NEW[m] + ')');
  function annotate(root) {
    if (!root || !root.ownerDocument) return;
    const w = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => n.parentElement && !n.parentElement.closest('[data-nosec], script, style, textarea, .toast') && /\d/.test(n.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT }), l = [];
    while (w.nextNode()) l.push(w.currentNode);
    l.forEach(n => { const t = newSec(n.nodeValue); if (t !== n.nodeValue) n.nodeValue = t; });
  }
  // (the dialogs of the income tax screens come up later: they are written over as they come)
  const itaxOpen = () => { const c = global.App && App.current; return !!c && c.route === 'training' && (c.params || {}).tab === 'itax'; };
  let watching = false;
  function watchDialogs() { const box = document.getElementById('dialogs'); if (watching || !box || !global.MutationObserver) return; watching = true; new MutationObserver((ms) => { if (!itaxOpen()) return; ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) annotate(n); })); }).observe(box, { childList: true, subtree: true }); }
  // The months from one day to another, a part of a month counted as a month (sections 234A, 234B)
  const months = (a, b) => b < a ? 0 : (new Date(b).getFullYear() - new Date(a).getFullYear()) * 12 + new Date(b).getMonth() - new Date(a).getMonth() + 1;
  const dueDate = (ay, form, audit) => { const d = (AY[ay] || AY['2026-27']).due; return (audit && d.audit) || d[form] || d['ITR-1']; };

  // ------------------------------------------------------------ business and capital gains
  /* Presumptive income (ITR-4). 44AD: 6% of the turnover received through the bank, 8% of the rest; 44ADA: half of the
     receipts of a profession; 44AE: goods carriages, ₹1,000 a tonne a month for a heavy one, ₹7,500 a month for any
     other. A higher income can be declared, not a lower one (that needs books, an audit and ITR-3). */
  function presumptive(b) {
    b = b || {};
    const min6 = r2(pos(b.ad_dig) * 0.06), min8 = r2(pos(b.ad_cash) * 0.08), ad = r2(Math.max(min6, pos(b.ad_inc6)) + Math.max(min8, pos(b.ad_inc8)));
    const prof = pos(b.da_dig) + pos(b.da_cash), min50 = r2(prof * 0.5), da = Math.max(min50, pos(b.da_inc)), ae = r2(pos(b.ae_ton) * 1000 + pos(b.ae_oth) * 7500);
    return { min6, min8, ad, adTurn: pos(b.ad_dig) + pos(b.ad_cash), prof, min50, da, ae, total: r2(ad + da + ae) };
  }
  // The business income of ITR-3: the profit of the books, then what the Act adds back and allows
  function profit(p) {
    p = p || {};
    const gp = r2(pos(p.p_sales) + pos(p.p_othop) + pos(p.p_close) - pos(p.p_open) - pos(p.p_purch) - pos(p.p_direct));
    const np = r2(gp + pos(p.p_othinc) - pos(p.p_sal) - pos(p.p_rent) - pos(p.p_int) - pos(p.p_exp) - pos(p.p_depbk));
    return { gp, np, income: r2(np + pos(p.p_depbk) + pos(p.p_dis) - pos(p.p_depit)) };
  }
  const CG = [['st111a', 'a', 'Short-term: listed shares and equity funds, STT paid (section 111A)'], ['stOth', 'b', 'Short-term: any other asset'], ['lt112a', 'c', 'Long-term: listed shares and equity funds, STT paid (section 112A)'], ['lt112', 'd', 'Long-term: any other asset (section 112)']];
  const gainOf = (c, l) => r2(num(c['c' + l + '_sale']) - num(c['c' + l + '_cost']) - num(c['c' + l + '_exp']) - (l === 'd' ? num(c.cd_ex) : 0));
  /* A speculative business (section 43(5): shares bought and sold within the day) stands apart from the business: its
     loss goes against its own profit alone, in the year and in the four years it is carried forward (section 73). */
  const specOf = (p) => r2(pos((p || {}).p_specp) - pos((p || {}).p_specl));
  /* An updated return (section 139(8A), filed with ITR-U): once the time for a belated return is over (31 December of
     the assessment year: updOpens), up to 48 months after the assessment year ends. Section 140B(3) adds to the tax and
     interest it brings 25% in the 12 months after the assessment year, 50% in the next 12, then 60% and 70%; 0: too late. */
  const updRate = (ay, at) => { const y = +String(ay).slice(0, 4) + 1; for (let i = 1; i <= 4; i++) if (at < new Date(y + i, 3, 1).getTime()) return [25, 50, 60, 70][i - 1]; return 0; };
  const updOpens = (ay) => new Date(+String(ay).slice(0, 4) + 1, 0, 1).getTime();
  // A loss taken off the incomes named, in that order; what is left of it is returned
  const setOff = (loss, pool, keys) => { for (const k of keys) { const x = Math.min(loss, Math.max(0, pool[k] || 0)); if (x > 0) { pool[k] = r2(pool[k] - x); loss = r2(loss - x); } } return loss; };
  const GAINS = ['stOth', 'st111a', 'lt112', 'lt112a'], LONG = ['lt112', 'lt112a'], SPECIAL = ['st111a', 'lt112', 'lt112a'];

  /* The tax on gains at special rates. What the slab income leaves unused of the basic exemption is taken off them
     first (a resident), and the first ₹1,25,000 of the gains of section 112A are free. */
  function specialTax(P, basic, normal, sp) {
    const C = P.cg || { st111a: 0, lt: 0, free112a: 0 }, t = { st111a: num(sp.st111a), lt112: num(sp.lt112), lt112a: pos(num(sp.lt112a) - C.free112a) };
    setOff(Math.max(0, basic - normal), t, SPECIAL);
    return { st111a: r2(t.st111a * C.st111a / 100), lt112: r2(t.lt112 * C.lt / 100), lt112a: r2(t.lt112a * C.lt / 100) };
  }
  /* The surcharge on the tax: 10% above ₹50 lakh of total income, 15% above ₹1 crore; 25% above ₹2 crore and, in the
     old regime, 37% above ₹5 crore of income other than the gains taxed at special rates, on which it is never more
     than 15%. Marginal relief: the tax and surcharge grow by no more than the income above the limit crossed. */
  function surcharge(P, old, slabs, normal, sp) {
    const ti = normal + SPECIAL.reduce((s, k) => s + num(sp[k]), 0), basic = slabs[0][0];
    const part = (n, s, rate) => { const g = specialTax(P, basic, n, s); return slabTax(n, slabs) * (1 + rate / 100) + (g.st111a + g.lt112 + g.lt112a) * (1 + Math.min(15, rate) / 100); };
    const steps = [[50000000, old ? 37 : 25, normal], [20000000, 25, normal], [10000000, 15, ti], [5000000, 10, ti]], at = steps.findIndex(s => s[2] > s[0]);
    if (at < 0) return 0;
    const [limit, rate, base] = steps[at], over = base - limit, n0 = Math.max(0, normal - over), cut = Object.assign({}, sp);
    setOff(over - (normal - n0), cut, SPECIAL);                  // the same income cut down to the limit, at the rate below it
    const most = part(n0, cut, at + 1 < steps.length ? steps[at + 1][1] : 0) + over;
    return r2(Math.max(0, Math.min(part(normal, sp, rate), most) - part(normal, sp, 0)));
  }

  /* The computation of a return. Income head by head; the losses of the year, then those brought forward, set off as
     sections 70 to 74 allow; the deductions of Chapter VI-A (the old regime; the new one keeps the employer's NPS
     contribution alone), which never reduce gains taxed at special rates; tax by the slabs and at the special rates,
     the rebate of section 87A (with marginal relief in the new regime, and in it not against special-rate tax), the
     surcharge, cess of 4%; less the taxes paid. ctx = { form, at }: with it the interest of sections 234A and 234B and
     the late fee of section 234F are added for a return filed on that day. */
  function compute(ay, regime, x, dob, ctx) {
    x = x || {};
    const P = AY[ay] || AY['2026-27'], R = P[regime === 'old' ? 'old' : 'new'], old = regime === 'old', age = ageAt(dob, P.fyEnd), n = (o, k) => pos((o || {})[k]);
    const gross = n(x.sal, 'gross'), exempt = old ? Math.min(gross, n(x.sal, 'exempt')) : 0, std = Math.min(R.std, Math.max(0, gross - exempt)), pt = old ? Math.min(n(x.sal, 'pt'), Math.max(0, gross - exempt - std)) : 0, salary = Math.max(0, gross - exempt - std - pt);
    // House property: a self-occupied house has its interest alone (old regime, ₹2,00,000 for both houses together)
    let selfInt = 0, letOut = 0;
    [x.hp, x.hp2].forEach(h => { if (!h) return; if (h.type === 'Self Occupied') selfInt += n(h, 'interest'); else if (h.type === 'Let Out') letOut = r2(letOut + Math.max(0, n(h, 'rent') - n(h, 'unreal') - n(h, 'mtax')) * 0.7 - n(h, 'interest')); });
    const hpAll = r2(letOut - (old ? Math.min(selfInt, 200000) : 0)), hp = hpAll < 0 ? (old ? Math.max(hpAll, -200000) : 0) : hpAll, cf = { hp: r2(hp - hpAll), bus: 0, spec: 0, st: 0, lt: 0 };
    const sav = n(x.os, 'sav'), dep = n(x.os, 'dep'), os = sav + dep + n(x.os, 'other');
    // (speculation: the loss brought forward goes against its profit first; what is left of the profit joins the business)
    const specNet = specOf(x.pl), specUsed = Math.min(n(x.loss, 'l_spec'), Math.max(0, specNet)), specInc = r2(Math.max(0, specNet) - specUsed);
    const pres = presumptive(x.bp), books = profit(x.pl), business = r2(pres.total + books.income), bizAll = r2(business + specInc), gains = {}, pool = { sal: salary, os, hp: Math.max(0, hp), bus: Math.max(0, bizAll) };
    cf.spec = r2(Math.max(0, -specNet) + n(x.loss, 'l_spec') - specUsed);
    // (an updated return with no return before it is late as a belated one is)
    const sec = String((x.pi || {}).section || ''), upd = !!ctx && /^139\(8A\)/.test(sec), late = !!ctx && (/^139\(4\)/.test(sec) || (upd && !(x.pi || {}).uPrev));
    let st = 0, lt = 0;
    CG.forEach(([k, l]) => { const g = x.cg ? gainOf(x.cg, l) : 0; gains[k] = g; pool[k] = Math.max(0, g); if (g < 0) { if (k[0] === 's') st = r2(st - g); else lt = r2(lt - g); } });
    cf.st = setOff(st, pool, GAINS); cf.lt = setOff(lt, pool, LONG);                              // a long-term loss goes against long-term gains alone
    cf.hp = r2(cf.hp + setOff(Math.max(0, -hp), pool, ['sal', 'os', 'bus'].concat(GAINS)));
    cf.bus = setOff(Math.max(0, -bizAll), pool, ['hp', 'os'].concat(GAINS));                       // a business loss never goes against salary
    const lossYear = r2(cf.hp + cf.bus + cf.st + cf.lt + Math.max(0, -specNet));                  // the loss of the year itself that is left
    if (late) { cf.bus = 0; cf.st = 0; cf.lt = 0; cf.spec = r2(n(x.loss, 'l_spec') - specUsed); }                                                // section 80: these losses are carried forward from a return filed in time
    const used = {}, take = (k, keys) => { const b = n(x.loss, 'l_' + k), left = setOff(b, pool, keys); used[k] = r2(b - left); cf[k] = r2(cf[k] + left); };
    take('hp', ['hp']); take('bus', ['bus']); take('st', GAINS); take('lt', LONG); used.spec = specUsed;
    const gti = r2(pool.sal + pool.hp + pool.bus + pool.os + GAINS.reduce((s, k) => s + pool[k], 0)), special = r2(SPECIAL.reduce((s, k) => s + pool[k], 0));
    const D = {}, d = x.ded || {};
    if (old) { D['80C'] = Math.min(150000, n(d, 'c80')); D['80CCD(1B)'] = Math.min(50000, n(d, 'ccd1b')); D['80D'] = Math.min(age >= 60 ? 50000 : 25000, n(d, 'd80')) + Math.min(d.parSenior ? 50000 : 25000, n(d, 'd80p')); D[age >= 60 ? '80TTB' : '80TTA'] = age >= 60 ? Math.min(50000, sav + dep) : Math.min(10000, sav); D['80G'] = n(d, 'g80'); D['80E'] = n(d, 'e80'); }
    D['80CCD(2)'] = n(d, 'ccd2');
    const ded = Math.min(Math.max(0, r2(gti - special)), r2(Object.keys(D).reduce((s, k) => s + D[k], 0))), ti = Math.round(Math.max(0, gti - ded) / 10) * 10;
    const slabs = old ? oldSlabs(age) : R.slabs, normal = Math.max(0, ti - special), basic = slabs[0][0], sp = specialTax(P, basic, normal, pool);
    const taxSlab = r2(slabTax(normal, slabs)), tax = r2(taxSlab + sp.st111a + sp.lt112 + sp.lt112a);
    let rebate = 0;
    if (ti <= R.rebate[0]) rebate = Math.min(old ? taxSlab + sp.st111a + sp.lt112 : taxSlab, R.rebate[1]);
    else if (!old) { const relief = taxSlab - (ti - R.rebate[0]); if (relief > 0) rebate = relief; }   // marginal relief: the tax is not more than the income above the limit
    const after = r2(tax - rebate), sc = surcharge(P, old, slabs, normal, pool), cess = r2((after + sc) * 0.04), r89 = Math.min(n(x.paid, 'r89'), r2(after + sc + cess)), total = Math.round(after + sc + cess - r89);
    // (u140: the tax paid with the updated return itself, section 140B; the additional tax is not measured on it)
    const tds = r2(n(x.paid, 'tdsSal') + n(x.paid, 'tdsOth')), adv = n(x.paid, 'adv'), u140 = upd ? n(x.paid, 'u140') : 0, paid = r2(tds + adv + n(x.paid, 'sat') + u140);
    let i234a = 0, i234b = 0, fee = 0, updPct = 0, addl = 0;
    if (ctx) {
      const due = U.dateMs(dueDate(ay, ctx.form, (x.pl || {}).p_audit)), at = ctx.at || Date.now(), owed = Math.max(0, total - tds);
      if (late) { i234a = Math.floor(Math.max(0, owed - adv) / 100) * months(due + DAY, at); fee = gti > basic ? (ti > 500000 ? 5000 : 1000) : 0; }
      if (owed >= 10000 && adv < owed * 0.9 && !(age >= 60 && !business)) i234b = Math.floor((owed - adv) / 100) * months(U.dateMs(P.fyEnd) + DAY, late ? at : Math.min(at, due));
      if (upd) { updPct = updRate(ay, at); addl = Math.round(Math.max(0, total + i234a + i234b - (paid - u140)) * updPct / 100); }
    }
    const net = Math.round((total + i234a + i234b + fee + addl - paid) / 10) * 10;
    return { regime: old ? 'old' : 'new', age, gross, exempt, std, pt, salary, hp, os, business, spec: specNet, pres, books, gains, net: pool, cf, used, gti, special, D, ded, ti, taxSlab, tax111a: sp.st111a, tax112: sp.lt112, tax112a: sp.lt112a, tax, rebate: r2(rebate), sc, cess, r89, total, tds, paid, late, upd, updPct, addl, updLoss: upd && lossYear > 0, i234a, i234b, fee, payable: Math.max(0, net), refund: Math.max(0, -net) };
  }

  // ------------------------------------------------------------ the forms and their sections
  const STEPS = { pi: 'Personal Information', gen: 'Part A: General', bp: 'Business Income (Presumptive)', pl: 'Profit and Loss Account', bs: 'Balance Sheet', gti: 'Gross Total Income', cg: 'Capital Gains', loss: 'Losses Brought Forward', ded: 'Total Deductions', mat: 'Minimum Alternate Tax', tr: 'Income and its Application', paid: 'Tax Paid', tax: 'Total Tax Liability' };
  // (who: the status of the taxpayer a form is for; none: an individual)
  const FORMS = {
    'ITR-1': { name: 'ITR-1 (SAHAJ)', t: 'ITR-1 (Sahaj): salary, house property, other sources; total income up to ₹50 lakh', steps: ['pi', 'gti', 'ded', 'paid', 'tax'] },
    'ITR-2': { name: 'ITR-2', t: 'ITR-2: capital gains, or more than ITR-1 allows; no business income', steps: ['pi', 'gen', 'gti', 'cg', 'loss', 'ded', 'paid', 'tax'] },
    'ITR-3': { name: 'ITR-3', t: 'ITR-3: business or profession with books of account', steps: ['pi', 'gen', 'pl', 'bs', 'gti', 'cg', 'loss', 'ded', 'paid', 'tax'] },
    'ITR-4': { name: 'ITR-4 (SUGAM)', t: 'ITR-4 (Sugam): presumptive business or profession; total income up to ₹50 lakh', steps: ['pi', 'bp', 'gti', 'ded', 'paid', 'tax'] },
    'ITR-5': { name: 'ITR-5', t: 'ITR-5: a firm or an LLP', who: ['Firm', 'LLP'], steps: ['pi', 'pl', 'bs', 'gti', 'cg', 'loss', 'ded', 'paid', 'tax'] },
    'ITR-6': { name: 'ITR-6', t: 'ITR-6: a company (other than one claiming exemption u/s 11)', who: ['Company'], steps: ['pi', 'pl', 'bs', 'gti', 'cg', 'loss', 'ded', 'mat', 'paid', 'tax'] },
    'ITR-7': { name: 'ITR-7', t: 'ITR-7: a charitable or religious trust or institution (section 139(4A))', who: ['Trust'], steps: ['pi', 'tr', 'paid', 'tax'] } };
  const STATUSES = ['Individual', 'Firm', 'LLP', 'Company', 'Trust'], PAN4 = { Individual: 'P', Firm: 'F', LLP: 'F', Company: 'C', Trust: 'TA' };
  const statusOf = (u) => STATUSES.includes((u || {}).status) ? u.status : 'Individual', isOrg = (form) => !!(FORMS[form] && FORMS[form].who), Org = () => Training.ITaxOrg;
  const formOf = (r) => FORMS[r.form] ? r.form : 'ITR-1';                              // (a return of before 15 Dec 2026 names no form: it is ITR-1)
  const formsFor = (ay, status) => Object.keys(FORMS).filter(f => (FORMS[f].who || ['Individual']).includes(status || 'Individual') && (f === 'ITR-1' || AY[ay].cg));
  const stepsOf = (r) => FORMS[formOf(r)].steps.map(k => [k, k === 'gti' && formOf(r) !== 'ITR-1' ? (isOrg(formOf(r)) ? 'House Property and Other Sources' : 'Salary, House Property, Other Sources') : STEPS[k]]);
  const fullName = (u) => [u.fname, u.mname, u.lname].filter(Boolean).join(' ');
  const IT_USER = [{ k: 'pan', t: 'PAN', req: true, pat: 'pan', up: true, ph: 'AAAPA9999A' }, { k: 'lname', t: 'Last Name / Surname', req: true }, { k: 'fname', t: 'First Name' }, { k: 'mname', t: 'Middle Name' }, { k: 'dob', t: 'Date of Birth', ty: 'date', req: true }, { k: 'gender', t: 'Gender', ty: 'sel', o: ['Male', 'Female', 'Transgender'], req: true },
    { k: 'resident', t: 'Residential Status', ty: 'sel', o: ['Resident', 'Non-Resident'], def: 'Resident', req: true }, { k: 'mobile', t: 'Primary Mobile Number', req: true, pat: 'mobile' }, { k: 'email', t: 'Primary Email ID', req: true, pat: 'email' },
    { ty: 'head', t: 'Address' }, { k: 'flat', t: 'Flat / Door / Building', req: true }, { k: 'road', t: 'Road / Street / Block / Sector' }, { k: 'city', t: 'Town / City / District', req: true }, { k: 'state', t: 'State', ty: 'sel', o: [], req: true }, { k: 'pin', t: 'PIN Code', req: true, pat: 'pin' }];
  const IT_ORG = [{ k: 'pan', t: 'PAN', req: true, pat: 'pan', up: true, ph: 'AAAFA9999A' }, { k: 'lname', t: 'Name of the firm, the company or the trust', req: true, span: true }, { k: 'dob', t: 'Date of formation / incorporation', ty: 'date', req: true }, { k: 'mobile', t: 'Primary Mobile Number', req: true, pat: 'mobile' }, { k: 'email', t: 'Primary Email ID', req: true, pat: 'email' },
    { ty: 'head', t: 'Address of the registered office' }, { k: 'flat', t: 'Flat / Door / Building', req: true }, { k: 'road', t: 'Road / Street / Block / Sector' }, { k: 'city', t: 'Town / City / District', req: true }, { k: 'state', t: 'State', ty: 'sel', o: [], req: true }, { k: 'pin', t: 'PIN Code', req: true, pat: 'pin' }];
  const SECTIONS = ['139(1) - On or before due date', '139(4) - Belated', '139(5) - Revised', '139(8A) - Updated return (ITR-U)'];
  const UREASONS = ['Return previously not filed', 'Income not reported correctly', 'Wrong heads of income chosen', 'Reduction of carried forward loss', 'Reduction of unabsorbed depreciation', 'Reduction of tax credit u/s 115JB / 115JC', 'Wrong rate of tax', 'Others'];
  // What Personal Information asks of an updated return
  const updSpecs = (ay) => [{ ty: 'head', t: 'Updated return (section 139(8A), filed with ITR-U): fill for that filing section alone' }, { k: 'uPrev', t: 'A return was filed earlier for this year (original, belated or revised)', ty: 'chk' }, { k: 'uAck', t: 'Acknowledgement number of that return' },
    { k: 'uReason', t: 'Reason for updating the income', ty: 'sel', o: UREASONS, span: true, hint: 'An updated return for ' + ay + ' is filed from ' + fmtD(new Date(updOpens(ay))) + ', when the time for a belated return is over, up to 48 months after the assessment year ends. It brings more tax: it cannot be a return of a loss, lower the tax or raise a refund. Section 140B(3) adds 25%, 50%, 60% or 70% of the tax and interest it brings, by the year it is filed in.' }];
  const N = (k, t, o) => Object.assign({ k, t, ty: 'num' }, o), H = (t) => ({ ty: 'head', t });
  // (ITR-5, ITR-6 and ITR-7 have sections of their own: trainitax2.js; what it does not give is as here)
  const itSpecs = (step, u, ret) => (isOrg(formOf(ret)) && Org() && Org().specs(step, u, ret)) || baseSpecs(step, u, ret);
  function baseSpecs(step, u, ret) {
    const form = formOf(ret), Y = AY[ret.ay];
    if (step === 'pi') {
      const due = dueDate(ret.ay, form, ((ret.d || {}).pl || {}).p_audit), past = Date.now() >= U.dateMs(due) + DAY, biz = form === 'ITR-3' || form === 'ITR-4';
      return [{ k: 'name', t: 'Name', ty: 'ro', def: fullName(u) }, { k: 'pan', t: 'PAN', ty: 'ro', def: u.pan }, { k: 'dob', t: 'Date of Birth', ty: 'ro', def: u.dob }, { k: 'aadhaar', t: 'Aadhaar Number', pat: 'aadhaar' },
        { k: 'employment', t: 'Nature of Employment', ty: 'sel', o: ['Central Government', 'State Government', 'Public Sector Undertaking', 'Pensioners', 'Others', 'Not Applicable (e.g. Family Pension)'], def: 'Others', req: true },
        { k: 'section', t: 'Filing Section', ty: 'sel', o: SECTIONS, def: past ? SECTIONS[1] : SECTIONS[0], req: true, hint: 'The due date of ' + form + ' for ' + ret.ay + ' is ' + due + (form === 'ITR-3' ? ' (' + Y.due.audit + ' when the accounts are audited)' : '') + (past ? ': it is over, so a return filed today is belated. Choose 139(1) to practise it as filed in time.' : '.') },
        { k: 'origAck', t: 'Revised return: acknowledgement number of the original return', span: true },
        { k: 'optOut', t: 'Do you wish to opt out of the new tax regime u/s 115BAC? (Tick for the old tax regime)', ty: 'chk', span: true }]
        .concat(biz ? [{ k: 'iea', t: 'Old regime: acknowledgement number of Form 10-IEA', span: true, hint: 'A person with business or professional income opts out in Form 10-IEA, on or before the due date of the return. In the practice type any 15 digits.' }] : [])
        .concat(updSpecs(ret.ay), [H('Bank Details (for the refund)'), { k: 'ifsc', t: 'IFSC Code', req: true, pat: 'ifsc', up: true }, { k: 'bank', t: 'Name of the Bank', req: true }, { k: 'acc', t: 'Account Number', req: true }]);
    }
    if (step === 'gen') return [H('Particulars asked for in ' + form), { k: 'dir', t: 'Were you a Director in a company at any time during the previous year?', ty: 'chk', span: true }, { k: 'dirCo', t: 'Name of the company' }, { k: 'dirDin', t: 'Director Identification Number (DIN)' },
      { k: 'unl', t: 'Have you held unlisted equity shares at any time during the previous year?', ty: 'chk', span: true }, { k: 'unlCo', t: 'Name of the unlisted company' }, N('unlCost', 'Cost of the shares held on 31 March'),
      { k: 'fa', t: 'Do you hold any asset outside India, or have signing authority in an account outside India? (Schedule FA)', ty: 'chk', span: true }, { k: 'faWhat', t: 'Country and particulars of the asset', span: true }];
    if (step === 'bp') return [{ k: 'b_name', t: 'Name of the Business', req: true, up: true }, { k: 'b_code', t: 'Business Code and Nature of Business', req: true }, { k: 'b_gstin', t: 'GSTIN (if registered)', pat: 'gstin', up: true }, N('b_gturn', 'Annual value of outward supplies as per the GST returns'),
      H('Section 44AD: business'), N('ad_dig', 'Turnover received through a bank or electronic mode'), N('ad_cash', 'Turnover received in any other mode (cash)'), N('ad_inc6', 'Income on the first (6% or more)', { hint: 'Leave blank for 6%' }), N('ad_inc8', 'Income on the second (8% or more)', { hint: 'Leave blank for 8%' }),
      H('Section 44ADA: profession'), N('da_dig', 'Receipts through a bank or electronic mode'), N('da_cash', 'Receipts in any other mode (cash)'), N('da_inc', 'Income (50% or more)', { hint: 'Leave blank for 50%' }),
      H('Section 44AE: goods carriages (up to 10 owned)'), N('ae_n', 'Number of goods carriages owned'), N('ae_ton', 'Heavy ones (above 12 tonnes): tonnes x months, added up', { hint: '₹1,000 for each tonne for each month' }), N('ae_oth', 'Others: vehicles x months, added up', { hint: '₹7,500 for each vehicle for each month' }),
      H('Financial particulars of the business on 31 March (0 where there is none)'), N('f_cred', 'Sundry Creditors', { req: true }), N('f_stock', 'Inventories', { req: true }), N('f_debt', 'Sundry Debtors', { req: true }), N('f_cash', 'Cash-in-hand', { req: true }), N('f_bank', 'Balance with Banks', { req: true }), N('f_inv', 'Investments', { req: true })];
    if (step === 'pl') return [{ k: 'p_name', t: 'Trade Name of the Business / Profession', req: true, up: true }, { k: 'p_code', t: 'Business Code and Nature of Business', req: true },
      H('Trading Account'), N('p_sales', 'Sales / Gross receipts (net of returns and GST)', { req: true }), N('p_othop', 'Other operating income'), N('p_open', 'Opening Stock'), N('p_close', 'Closing Stock'), N('p_purch', 'Purchases (net of returns and GST)'), N('p_direct', 'Direct expenses (freight, wages, power)'),
      H('Profit and Loss Account'), N('p_othinc', 'Other income of the business'), N('p_sal', 'Salaries and staff welfare'), N('p_rent', 'Rent, repairs and insurance'), N('p_int', 'Interest'), N('p_exp', 'Other expenses'), N('p_depbk', 'Depreciation as per the books'),
      H('Computation of business income (Schedule BP)'), N('p_dis', 'Expenses disallowed (sections 37, 40, 40A, 43B)', { hint: 'Such as cash payments above ₹10,000, and dues to micro and small enterprises not paid in time' }), N('p_depit', 'Depreciation allowable under section 32 (Schedule DPM)'),
      H('Speculative business (section 43(5): shares bought and sold within the day), kept apart from the business above'), N('p_spect', 'Turnover of the speculative business (the differences, added up)'), N('p_specp', 'Profit of the speculative business'), N('p_specl', 'Loss of the speculative business', { hint: 'It goes against speculation profit alone, and is carried forward for 4 years' }),
      { k: 'p_audit', t: 'The accounts are audited under section 44AB', ty: 'chk' }, { k: 'p_cash5', t: 'Cash receipts and cash payments are each within 5% of the total', ty: 'chk', hint: 'An audit is then needed above ₹10 crore of turnover, not ₹1 crore' }];
    if (step === 'bs') return [H('Sources of Funds'), N('s_cap', 'Proprietor\'s Capital'), N('s_res', 'Reserves and Surplus'), N('s_sec', 'Secured Loans'), N('s_uns', 'Unsecured Loans'), N('s_cred', 'Sundry Creditors'), N('s_prov', 'Other Liabilities and Provisions'),
      H('Application of Funds'), N('a_fix', 'Fixed Assets (net block)'), N('a_inv', 'Investments'), N('a_stock', 'Inventories'), N('a_debt', 'Sundry Debtors'), N('a_cash', 'Cash and Bank Balances'), N('a_loan', 'Loans, Advances and Other Assets')];
    if (step === 'cg') return CG.reduce((l, [, c, t]) => l.concat([H(t), N('c' + c + '_sale', 'Full value of consideration'), N('c' + c + '_cost', 'Cost of acquisition and improvement', c === 'c' ? { hint: 'Bought before 1 February 2018: the market value of 31 January 2018 may take the place of the cost, within the sale value' } : {}), N('c' + c + '_exp', 'Expenses on the transfer')], c === 'd' ? [N('cd_ex', 'Exemption u/s 54, 54EC, 54F ...')] : []), []);
    if (step === 'loss') return [H('Schedule CFL: losses of earlier years'), N('l_hp', 'House property loss (8 years)')].concat(form === 'ITR-3' ? [N('l_bus', 'Business loss, other than speculation (8 years)'), N('l_spec', 'Loss of a speculative business (4 years)')] : [], [N('l_st', 'Short-term capital loss (8 years)'), N('l_lt', 'Long-term capital loss (8 years)')]);
    if (step === 'gti') {
      const house = (p, t) => [H(t), { k: p + 'type', t: 'Type of House Property', ty: 'sel', o: ['Self Occupied', 'Let Out'] }, N(p + 'rent', 'Gross rent received / receivable (let out)'), N(p + 'unreal', 'Rent which cannot be realised (let out)'), N(p + 'mtax', 'Tax paid to local authorities (let out)'), N(p + 'interest', 'Interest payable on borrowed capital')];
      return [H('Income from Salary / Pension'), N('s_gross', 'Gross Salary (salary u/s 17(1), perquisites, profits in lieu of salary)'), N('s_exempt', 'Allowances exempt u/s 10 (HRA, LTA ...; old regime)'), N('s_pt', 'Professional tax u/s 16(iii) (old regime)')]
        .concat(house('h_', 'Income from House Property'), Y.houses > 1 ? house('g_', 'Second House Property') : [], [H('Income from Other Sources'), N('o_sav', 'Interest from savings account'), N('o_dep', 'Interest from deposits (bank / post office)'), N('o_other', 'Any other income')],
          (form === 'ITR-1' || form === 'ITR-4') && Y.cg ? [H('For reporting'), N('o_lt', 'Long-term capital gains u/s 112A, not chargeable to tax (up to ₹1,25,000)', { span: true })] : []);
    }
    if (step === 'ded') return [H('Deductions under Chapter VI-A (the old tax regime; the new regime allows 80CCD(2) alone)'), N('c80', '80C - Life insurance, provident fund, ELSS, tuition fees ... (up to ₹1,50,000)'), N('ccd1b', '80CCD(1B) - Own contribution to NPS (up to ₹50,000)'),
      N('d80', '80D - Health insurance: self and family'), N('d80p', '80D - Health insurance: parents'), { k: 'parSenior', t: 'The parents are senior citizens (limit ₹50,000 in place of ₹25,000)', ty: 'chk' }, N('g80', '80G - Donations (the eligible amount)'), N('e80', '80E - Interest on loan for higher education'), N('ccd2', '80CCD(2) - Employer\'s contribution to NPS (both regimes)')];
    return [N('tdsSal', 'TDS on salary (Form 16)'), N('tdsOth', 'TDS and TCS on other income (Form 16A / 26AS)'), N('adv', 'Advance tax paid'), N('sat', 'Self-assessment tax paid'), N('r89', 'Relief u/s 89 for arrears of salary (Form 10E filed)', { hint: 'Worked out in Form 10E (Income Tax Forms, on the first screen), which is filed before the return' })];
  }
  // The flat fields of a step to and from the return's own shape
  const HK = ['type', 'rent', 'unreal', 'mtax', 'interest'], hOut = (o, p) => HK.reduce((h, k) => { h[k] = o[p + k]; return h; }, {}), hIn = (h, p) => HK.reduce((o, k) => { o[p + k] = (h || {})[k]; return o; }, {});
  const itPack = (step, o, x) => { if (step === 'gti') { x.sal = { gross: o.s_gross, exempt: o.s_exempt, pt: o.s_pt }; x.hp = hOut(o, 'h_'); x.hp2 = hOut(o, 'g_'); x.os = { sav: o.o_sav, dep: o.o_dep, other: o.o_other, lt: o.o_lt }; } else x[step] = o; };
  const itFlat = (step, x) => step === 'gti' ? Object.assign({ s_gross: (x.sal || {}).gross, s_exempt: (x.sal || {}).exempt, s_pt: (x.sal || {}).pt, o_sav: (x.os || {}).sav, o_dep: (x.os || {}).dep, o_other: (x.os || {}).other, o_lt: (x.os || {}).lt }, hIn(x.hp, 'h_'), hIn(x.hp2, 'g_')) : Object.assign({}, x[step]);
  const regimeOf = (ret) => (ret.d.pi || {}).optOut ? 'old' : 'new';
  const calc = (ret, u, at) => { const cx = { form: formOf(ret), at: at || Date.now() }; return isOrg(cx.form) && Org() ? Org().compute(ret.ay, ret.d, u, cx) : compute(ret.ay, regimeOf(ret), ret.d, u.dob, cx); };
  // The regime of a return, in a word and in full
  const regimeShort = (ret) => isOrg(formOf(ret)) ? (Org() ? Org().regime(ret, true) : '-') : regimeOf(ret) === 'old' ? 'Old' : 'New';
  const regimeLong = (ret) => isOrg(formOf(ret)) ? (Org() ? Org().regime(ret) : '-') : regimeOf(ret) === 'old' ? 'Old tax regime (opted out of section 115BAC)' : 'New tax regime (section 115BAC)';

  // What a section must satisfy beyond its mandatory fields: [field, words] of the first thing wrong, or null
  function itError(step, o, x, form) {
    const n = (k) => num(o[k]); form = form || 'ITR-1'; x = x || {};
    for (const k of Object.keys(o)) if (typeof o[k] === 'number' && o[k] < 0) return [k, 'An amount cannot be negative'];
    // (a section of ITR-5, ITR-6 or ITR-7: what is wrong with it, null when it is in order and nothing below applies)
    if (isOrg(form) && Org()) { const e = Org().error(step, o, x, form); if (e !== undefined) return e; }
    if (step === 'pi') {
      if (/^139\(8A\)/.test(o.section)) {
        if (!o.uReason) return ['uReason', 'An updated return gives the reason for updating the income'];
        if (o.uPrev && !/^[0-9]{15}$/.test(o.uAck || '')) return ['uAck', 'Give the 15-digit acknowledgement number of the return filed earlier'];
        if (o.optOut && !o.uPrev) return ['optOut', 'With no return filed earlier, an updated return is under the new regime: the old one is opted for by the due date of the return'];
      }
      if (!/^[0-9]{9,18}$/.test(String(o.acc || ''))) return ['acc', 'A bank account number is 9 to 18 digits'];
      if (/^139\(5\)/.test(o.section) && !/^[0-9]{15}$/.test(o.origAck || '')) return ['origAck', 'A revised return names the original one: give its 15-digit acknowledgement number'];
      if (o.optOut && /^139\(4\)/.test(o.section)) return ['optOut', 'The old regime is opted for by the due date of the return: a belated return is filed under the new regime'];
      if (o.optOut && (form === 'ITR-3' || form === 'ITR-4') && !/^[0-9]{15}$/.test(o.iea || '')) return ['iea', 'With business income the old regime needs Form 10-IEA: give its 15-digit acknowledgement number'];
    }
    if (step === 'gen') {
      if (o.dir && !o.dirCo) return ['dirCo', 'Give the name of the company you are a director of'];
      if (o.dir && !/^[0-9]{8}$/.test(o.dirDin || '')) return ['dirDin', 'A Director Identification Number is 8 digits'];
      if (o.unl && !o.unlCo) return ['unlCo', 'Give the name of the unlisted company'];
      if (o.fa && !o.faWhat) return ['faWhat', 'Give the country and the particulars of the foreign asset'];
    }
    if (step === 'bp') {
      const p = presumptive(o);
      if (!(p.adTurn > 0) && !(p.prof > 0) && !(p.ae > 0)) return ['ad_dig', 'Give the turnover or the receipts of at least one of sections 44AD, 44ADA and 44AE'];
      if (p.adTurn > (n('ad_cash') <= p.adTurn * 0.05 ? 30000000 : 20000000)) return ['ad_dig', 'Section 44AD is for a turnover up to ₹2 crore (₹3 crore when the cash is within 5% of it). File ITR-3'];
      if (p.prof > (n('da_cash') <= p.prof * 0.05 ? 7500000 : 5000000)) return ['da_dig', 'Section 44ADA is for receipts up to ₹50 lakh (₹75 lakh when the cash is within 5% of them). File ITR-3'];
      for (const [k, min, of, what] of [['ad_inc6', p.min6, n('ad_dig'), '6% of the turnover through the bank'], ['ad_inc8', p.min8, n('ad_cash'), '8% of the turnover in cash'], ['da_inc', p.min50, p.prof, '50% of the receipts']]) {
        if (o[k] === '' || o[k] == null) continue;
        if (n(k) < min) return [k, 'The income is at least ' + what + ', ' + money(min) + '. A lower income needs books of account and an audit, and ITR-3'];
        if (n(k) > of) return [k, 'The income cannot be more than the turnover'];
      }
      if (p.ae > 0 && !(n('ae_n') >= 1)) return ['ae_n', 'Give the number of goods carriages owned'];
      if (n('ae_n') > 10) return ['ae_n', 'Section 44AE is for a person who owns not more than 10 goods carriages at any time in the year'];
      if (n('ae_oth') > n('ae_n') * 12) return ['ae_oth', 'A vehicle has at most 12 months in the year'];
    }
    if (step === 'pl' && n('p_specp') > 0 && n('p_specl') > 0) return ['p_specl', 'Give the profit or the loss of the speculative business, not both'];
    if (step === 'pl' && !o.p_audit && n('p_sales') > (o.p_cash5 ? 100000000 : 10000000)) return ['p_audit', 'The turnover is above ' + (o.p_cash5 ? '₹10 crore' : '₹1 crore') + ': the accounts are audited under section 44AB' + (o.p_cash5 ? '' : ' (above ₹10 crore when cash is within 5%)')];
    if (step === 'bs') {
      const sum = (l) => r2(l.reduce((t, k) => t + n(k), 0)), s = sum(['s_cap', 's_res', 's_sec', 's_uns', 's_cred', 's_prov']), a = sum(['a_fix', 'a_inv', 'a_stock', 'a_debt', 'a_cash', 'a_loan']), close = num((x.pl || {}).p_close);
      if (!(s > 0)) return ['s_cap', 'Give the balance sheet on 31 March'];
      if (Math.abs(s - a) > 1) return ['a_loan', 'The balance sheet does not tally: sources ' + money(s) + ', application ' + money(a) + ', a difference of ' + money(Math.abs(s - a))];
      if (Math.abs(close - n('a_stock')) > 1) return ['a_stock', 'The closing stock of the Trading Account is ' + money(close) + ': the inventories of the balance sheet are the same'];
    }
    if (step === 'cg') {
      for (const [, c] of CG) if ((n('c' + c + '_cost') > 0 || n('c' + c + '_exp') > 0) && !(n('c' + c + '_sale') > 0)) return ['c' + c + '_sale', 'Give the full value of consideration of the asset sold'];
      if (n('cd_ex') > Math.max(0, n('cd_sale') - n('cd_cost') - n('cd_exp'))) return ['cd_ex', 'The exemption cannot be more than the gain'];
    }
    if (step === 'gti') {
      if (n('s_exempt') > n('s_gross')) return ['s_exempt', 'The allowances exempt u/s 10 cannot be more than the gross salary'];
      if (n('s_pt') > 2500) return ['s_pt', 'Professional tax is at most ₹2,500 in a year'];
      if (n('s_pt') > 0 && !(n('s_gross') > 0)) return ['s_gross', 'Give the gross salary the professional tax was paid on'];
      for (const p of ['h_', 'g_']) {
        if (o[p + 'type'] === 'Let Out') { if (!(n(p + 'rent') > 0)) return [p + 'rent', 'Give the rent received for the let-out house']; if (n(p + 'mtax') + n(p + 'unreal') > n(p + 'rent')) return [p + 'mtax', 'The unrealised rent and the tax paid to local authorities cannot be more than the rent']; }
        else if (n(p + 'rent') > 0 || n(p + 'mtax') > 0 || n(p + 'unreal') > 0) return [p + 'type', 'Rent and municipal tax belong to a let-out house: choose Let Out, or clear them'];
        if (!o[p + 'type'] && n(p + 'interest') > 0) return [p + 'type', 'Choose the type of house property the interest is paid for'];
      }
      if (n('o_lt') > 125000) return ['o_lt', 'Long-term gains u/s 112A above ₹1,25,000 are taxed: file ' + (form === 'ITR-4' ? 'ITR-3' : 'ITR-2')];
      if (form === 'ITR-1' && !(n('s_gross') > 0) && !o.h_type && !(n('o_sav') + n('o_dep') + n('o_other') > 0)) return ['s_gross', 'Give the income of at least one head: salary, house property or other sources'];
    }
    if (step === 'ded' && o.parSenior && !(n('d80p') > 0)) return ['d80p', 'Give the health insurance premium of the parents, or untick that they are senior citizens'];
    if (step === 'paid') {
      const gross = num((x.sal || {}).gross), os = x.os || {}, rent = (h) => pos((h || {}).rent), biz = presumptive(x.bp);
      if (n('r89') > 0 && !(gross > 0)) return ['r89', 'Relief u/s 89 is for arrears of salary: fill the salary first'];
      if (n('tdsSal') > gross) return ['tdsSal', 'TDS on salary (' + money(n('tdsSal')) + ') cannot be more than the gross salary (' + money(gross) + '): fill Gross Total Income first'];
      if (n('tdsOth') > num(os.sav) + num(os.dep) + num(os.other) + rent(x.hp) + rent(x.hp2) + biz.adTurn + biz.prof + biz.ae + pos((x.pl || {}).p_sales) + CG.reduce((s, c) => s + pos((x.cg || {})['c' + c[1] + '_sale']), 0)) return ['tdsOth', 'TDS on other income cannot be more than that income'];
    }
    return null;
  }
  // Whether the form chosen is the right one for what is entered; '' when it is
  function formError(form, c) {
    const simple = form === 'ITR-1' || form === 'ITR-4', other = form === 'ITR-1' ? 'ITR-2' : 'ITR-3';
    if (c.upd) {
      if (!c.updPct) return 'An updated return is filed within 48 months of the end of the assessment year: for this year that time is over.';
      if (c.updLoss) return 'An updated return cannot be a return of a loss: this one leaves a loss of the year to be carried forward.';
      if (c.refund > 0 || !(c.addl > 0 || c.payable > 0)) return 'An updated return brings more tax: it cannot lower the tax, nor claim or raise a refund. This return has no further tax to pay.';
    }
    if (isOrg(form)) return Org() ? Org().formError(form, c) : '';
    if (simple && c.ti > 5000000) return form + ' is for a total income up to ₹50 lakh; this return comes to ' + money(c.ti) + '. File ' + other + '.';
    if (simple && c.regime === 'old' && c.cf.hp > 0) return 'A house property loss of ' + money(c.cf.hp) + ' is left to be carried forward, and ' + form + ' is not for such a return. File ' + other + '.';
    return '';
  }

  // ------------------------------------------------------------ the challan
  /* e-Pay Tax. pay() asks the mode and the day, gives the Challan Reference Number (CRN) and, when it is paid, the
     bank's numbers (BSR code, challan serial number). A class that practises a past period may date the payment back.
     The TDS challan (traintds.js) goes through it too. */
  const MODES = ['Net Banking', 'Debit Card', 'Pay at Bank Counter', 'RTGS / NEFT', 'Payment Gateway'];
  const EPay = {
    pay(o) {
      UI.modal({ title: o.title, wide: true, body: kv3(o.rows) + table(['Tax break up', '#Amount (₹)'], o.amounts.filter(a => a[1]).map(a => '<tr><td class="left">' + esc(a[0]) + '</td><td class="num">' + money(a[1]) + '</td></tr>').concat(['<tr class="total"><td class="left">Total</td><td class="num" id="epTotal">' + money(o.total) + '</td></tr>'])) +
        '<div class="grid2" style="margin-top:10px">' + UI.field('Payment Mode', UI.select('epMode', MODES, MODES[0]), { req: true }) + UI.field('Date of Payment', UI.dateInput('epDate', U.today()), { req: true, hint: 'Today, on the real portal. In the practice an earlier day can be given, to practise a payment made in time.' }) + '</div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Continue', cls: 'green', onClick: (bg) => {
          const mode = UI.val('epMode', bg), date = UI.dateVal('epDate', bg), ms = U.dateMs(date);
          if (!ms || ms > Date.now()) { UI.mark('epDate', true, bg); UI.toast('Give the date of payment: today or an earlier day'); return false; }
          const e = o.check ? o.check(ms) : ''; if (e) { UI.mark('epDate', true, bg); UI.toast(e, 8000); return false; }
          const dt = new Date(ms), crn = String(dt.getFullYear()).slice(2) + U.pad(dt.getMonth() + 1) + digits(10);
          bg.remove();
          UI.modal({ title: 'Preview and Make Payment', body: '<p>The Challan Reference Number (CRN) is</p><p class="trn-num" id="epCrn">' + crn + '</p>' + kv3([['Amount', money(o.total)], ['Mode', mode]]) + '<p class="hint">On the real portal the bank\'s page opens now. Here, press Pay Now: no money moves.</p>',
            buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Pay Now', cls: 'green', onClick: () => { o.done({ id: uid(), createdAt: Date.now(), crn, bsr: digits(7), serial: digits(5), mode, paidOn: date, total: o.total }); } }] });
          return false;
        } }] });
    },
    html(c, rows, amounts) {
      const row = (r) => '<tr><td style="border:1px solid #999;padding:5px 8px;width:55%">' + esc(r[0]) + '</td><td style="border:1px solid #999;padding:5px 8px;text-align:right">' + esc(r[1]) + '</td></tr>', tab = (l) => '<table style="width:100%;border-collapse:collapse;margin-top:10px">' + l.map(row).join('') + '</table>';
      return Print.page('Challan_' + c.crn, Print.PAPERS.A4.css, '14mm 12mm', '<div style="font-family:Arial,sans-serif;font-size:10.5pt;color:#111"><div style="text-align:center;border:2px solid #b00;color:#b00;padding:6px;font-weight:bold;margin-bottom:12px">TRAINING COPY: FOR TRAINING AND EDUCATIONAL PURPOSE ONLY. Made in BlitzBook for classroom practice; not an official document: nothing was filed or paid, and every number on it is a dummy number.</div><div style="text-align:center"><b>CHALLAN RECEIPT</b></div>' +
        tab(rows.concat([['Challan Reference Number (CRN)', c.crn], ['BSR Code', c.bsr], ['Challan No.', c.serial], ['Mode of Payment', c.mode], ['Date of Deposit', c.paidOn]])) + tab(amounts.concat([['Total', U.indianNumber(c.total)]])) + (U.rupeesPaiseWords ? '<p>Total Amount (In Words): ' + esc(U.rupeesPaiseWords(c.total)) + '</p>' : '') + '</div>');
    }
  };
  const MINOR = { 100: 'Advance Tax (100)', 300: 'Self-Assessment Tax (300)', 400: 'Demand Payment as Regular Assessment Tax (400)' };
  const AMT = [['tax', 'Tax'], ['sc', 'Surcharge'], ['cess', 'Cess'], ['intr', 'Interest'], ['pen', 'Penalty'], ['oth', 'Others (late fee)']];
  // The years a tax is paid for: assessment years under the 1961 Act, tax years under the 2025 Act (from 2026-27)
  const fyNow = () => { const d = new Date(); return d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1; };
  const tyName = (y) => y + '-' + String(y + 1).slice(2);
  const payYears = () => { const out = []; for (let y = Math.max(2026, fyNow()); y >= 2026; y--) out.push(['2025|' + tyName(y), 'Income-tax Act, 2025: Tax Year ' + tyName(y)]); return out.concat(Object.keys(AY).map(a => ['1961|' + a, 'Income-tax Act, 1961: Assessment Year ' + a])); };
  // What stands against a tax of this minor head being paid for the year on that day, '' when nothing
  function payError(yr, minor, ms) {
    const [act, y] = yr.split('|'), start = +y.slice(0, 4) - (act === '1961' ? 1 : 0), open = new Date(start, 3, 1).getTime(), close = new Date(start + 1, 3, 1).getTime();
    if (minor === '100' && ms >= close) return 'Advance tax is paid within the year of the income: for this year it could be paid till 31/03/' + (start + 1) + '. Choose Self-Assessment Tax (300).';
    if (minor === '100' && ms < open) return 'This year began on 01/04/' + start + ': advance tax for it cannot be paid on an earlier day.';
    if (minor !== '100' && ms < close) return (minor === '300' ? 'Self-assessment tax' : 'Tax on regular assessment') + ' for this year is paid after the year is over, from 01/04/' + (start + 1) + '. Before that, Advance Tax (100) is paid.';
    return '';
  }
  const chRows = (c, u) => [['ITNS No.', c.act === '2025' ? '280N' : '280'], ['PAN', u.pan || ''], ['Name', fullName(u)], [c.act === '2025' ? 'Tax Year' : 'Assessment Year', c.yr], ['Major Head', statusOf(u) === 'Company' ? 'Corporation Tax (0020)' : 'Income Tax (Other than Companies) (0021)'], ['Minor Head', MINOR[c.minor]]];
  const amounts = (amt) => AMT.map(a => [a[1], num(amt[a[0]])]);
  // The self-assessment or advance tax paid by challan for an assessment year
  const paidBy = (d, u, ay, minor) => r2(d.it.challans.filter(c => c.uid === u.id && c.act === '1961' && c.yr === ay && c.minor === minor).reduce((s, c) => s + c.total, 0));

  // ------------------------------------------------------------ fill from my books
  /* A training extra: the business figures of a return taken from the books kept here (the Profit & Loss of the
     financial year, Books.profitLoss, and the stock on its first and last day). ITR-3 takes them into the Trading and
     Profit and Loss Account, ITR-4 into the turnover of section 44AD: invoices marked Cash are the turnover in cash,
     the rest is taken as received through a bank. Nothing is stored until the section is confirmed. The year is the
     one of the return; a class that keeps its books in another year may take that one, and is told so. */
  const fyName = (y) => y + '-' + String(y + 1).slice(2), fyOfAy = (ay) => +AY[ay].fyEnd.slice(6) - 1;
  function booksOf(fy) {
    const a = new Date(fy, 3, 1).getTime(), b = new Date(fy + 1, 3, 1).getTime() - 1, pl = Books.profitLoss(a, b), R = (v) => Math.round(num(v)), o = { fy, sal: 0, rent: 0, int: 0, dep: 0, exp: 0 };
    const stockAt = (ms) => { try { return R(Books.stock(ms).reduce((s, l) => s + num(l.value), 0)); } catch (e) { return 0; } };
    o.sales = R(pl.sales - pl.salesReturns); o.purch = R(pl.purchasesValue - pl.purchaseReturns); o.othinc = R(pl.otherIncome); o.open = stockAt(a - 1); o.close = stockAt(b);
    pl.expensesByCategory.forEach((v, k) => { o[/depreciation/i.test(k) ? 'dep' : /interest/i.test(k) ? 'int' : /salar|wage|staff|bonus/i.test(k) ? 'sal' : /rent|repair|insurance|maintenance/i.test(k) ? 'rent' : 'exp'] += num(v); });
    ['sal', 'rent', 'int', 'dep', 'exp'].forEach(k => { o[k] = R(o[k]); });
    const cash = R(Store.list('invoices').filter(i => i.kind === 'invoice' && i.payment === 'Cash' && Books.inRange(i.date, a, b)).reduce((s, i) => s + num((i.totals || {}).taxable), 0));
    o.cash = Math.max(0, Math.min(cash, o.sales)); o.dig = Math.max(0, o.sales - o.cash); o.docs = pl.invoices + pl.purchases + pl.creditNotes + pl.debitNotes + pl.expensesByCategory.size;
    return o;
  }
  // The financial years the books have something in
  function bookYears() { const ys = new Set(); ['invoices', 'purchases', 'notes', 'expenses'].forEach(k => Store.list(k).forEach(r => { const ms = U.dateMs(r.date); if (ms) { const d = new Date(ms); ys.add(d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1); } })); return Array.from(ys).sort((a, b) => b - a); }
  // What a section takes from the books: [field, label, value]
  const booksFields = (step, o) => step === 'pl' ? [['p_sales', 'Sales (net of returns and GST)', o.sales], ['p_open', 'Opening Stock', o.open], ['p_close', 'Closing Stock', o.close], ['p_purch', 'Purchases (net of returns and GST)', o.purch], ['p_othinc', 'Other income of the business', o.othinc], ['p_sal', 'Salaries and staff welfare', o.sal], ['p_rent', 'Rent, repairs and insurance', o.rent], ['p_int', 'Interest', o.int], ['p_exp', 'Other expenses', o.exp], ['p_depbk', 'Depreciation as per the books', o.dep]]
    : [['b_gturn', 'Outward supplies of the year', o.sales], ['ad_dig', 'Turnover received through a bank or electronic mode', o.dig], ['ad_cash', 'Turnover received in cash (invoices marked Cash)', o.cash]];
  function fromBooks(step, ret, root) {
    const own = fyOfAy(ret.ay), co = Store.company(), name = co.name || 'this company', ys = [own].concat(bookYears().filter(y => y !== own));
    const bg = UI.modal({ title: 'Fill from my books', wide: true, body: UI.field('Financial year of the books', UI.select('ibY', ys.map(y => [y, fyName(y) + (y === own ? ' (the year of this return, assessment year ' + ret.ay + ')' : ' (not the year of this return)')]), own)) + '<div id="ibOut" style="margin-top:8px"></div>',
      buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Fill', cls: 'green', onClick: (bg) => {
        const o = booksOf(+UI.val('ibY', bg)); if (!o.docs) { UI.toast('The books have nothing dated in ' + fyName(o.fy)); return false; }
        const set = (k, v, keep) => { const el = $('#it_' + k, root); if (el && !(keep && el.value)) el.value = v; };
        booksFields(step, o).forEach(f => set(f[0], f[2] || (f[0] === 'p_sales' ? 0 : '')));
        if (step === 'pl') set('p_name', String(co.name || '').toUpperCase(), true); else { set('b_name', String(co.name || '').toUpperCase(), true); set('b_gstin', co.gstin || '', true); }
        UI.toast('Filled from the books of ' + fyName(o.fy) + '. Check the figures and press Confirm.', 6000, 'ok');
      } }] });
    const draw = () => { const o = booksOf(+UI.val('ibY', bg)); $('#ibOut', bg).innerHTML = (o.docs ? kvs(booksFields(step, o).map(f => [f[1], money(f[2])])) : '<div class="empty">The books of ' + esc(name) + ' have no sales, purchases or expenses dated in ' + fyName(o.fy) + ' (1 April ' + o.fy + ' to 31 March ' + (o.fy + 1) + '). Make practice invoices and purchases dated in that year, or choose the year the books are kept in.</div>') +
      (o.fy !== own ? '<div class="hint red" id="ibNote" style="margin-top:8px">This return is for assessment year ' + esc(ret.ay) + ', the income of ' + fyName(own) + '. Figures of ' + fyName(o.fy) + ' are for practice only: the return of that year is filed after it is over.</div>' : '') +
      '<div class="hint" style="margin-top:8px">The figures of the books of ' + esc(name) + ' go into the form in place of what is typed there. Nothing is saved until you press Confirm.</div>'; };
    $('#ibY', bg).onchange = draw; draw();
  }

  const ITax = {
    open(p) { if (p.r) ITax.ret(p); else if (p.v === 'pay') ITax.epay(p); else if (p.v === 'returns') ITax.returnsView(); else if (p.v === 'file') ITax.fileView(); else if ((p.v === 'forms' || p.v === 'vforms') && Training.ITForms) Training.ITForms.page(p.v === 'vforms'); else ITax.home(); annotate($('#view')); watchDialogs(); },
    /* The menu of the e-filing portal, as the screens of the practice have it: e-File > Income Tax Returns (File Income Tax
       Return, View Filed Returns), e-File > Income Tax Forms (File Income Tax Forms, View Filed Forms), e-Pay Tax. The top
       menu has the same under Training > Income Tax (app.js, NAV); bar(cur) is the row of them on a screen. */
    MENU: [['', 'Dashboard'], ['file', 'File Income Tax Return'], ['returns', 'View Filed Returns'], ['forms', 'File Income Tax Forms'], ['vforms', 'View Filed Forms'], ['pay', 'e-Pay Tax']],
    bar(cur) { return '<div class="btnrow" id="itMenu" style="margin:0 0 10px">' + ITax.MENU.map(m => '<button class="btn sm ' + (m[0] === (cur || '') ? 'blue' : 'outline') + '" data-itv="' + m[0] + '">' + m[1] + '</button>').join('') + '</div>'; },
    wireBar(root) { $$('[data-itv]', root).forEach(b => b.onclick = () => go(b.dataset.itv ? { tab: 'itax', v: b.dataset.itv } : { tab: 'itax' })); },
    // The returns of the practice, the latest first: a row each
    retRows(d, list) { const users = d.it.users; return list.map(r => { const u = users.find(x => x.id === r.uid) || {}; return '<tr><td><b>' + esc(u.pan || '') + '</b><div class="small muted">' + esc(fullName(u)) + '</div></td><td>' + esc(r.ay) + '</td><td>' + formOf(r) + (/^139\(8A\)/.test((r.d.pi || {}).section || '') ? ' + ITR-U' : '') + '</td><td>' + esc(((r.d.pi || {}).section || '-').split(' - ')[0]) + '</td><td><span class="pill ' + (r.status === 'Filed' ? 'ok' : 'warn') + '">' + esc(r.status === 'Filed' ? 'Filed and e-Verified' : 'Draft') + '</span></td><td>' + esc(r.ack || '-') + '</td><td>' + esc(r.filedAt ? fmtD(new Date(r.filedAt)) : '-') + '</td><td class="actions"><button class="btn sm" data-ret="' + r.id + '">' + (r.status === 'Filed' ? 'View' : 'Resume Filing') + '</button>' + (r.status === 'Filed' ? '<button class="btn sm outline" data-ack="' + r.id + '" title="ITR-V: the return verification form, with the acknowledgement of the return">ITR-V / Acknowledgement</button>' : '') + '</td></tr>'; }); },
    // e-File > Income Tax Returns > View Filed Returns: the returns filed, and those still in draft, by year and by PAN
    returnsView() {
      const d = load(), all = d.it.rets.slice().sort((a, b) => num(b.filedAt || b.createdAt) - num(a.filedAt || a.createdAt)), users = d.it.users, heads = ['PAN', 'Assessment Year', 'ITR', 'Filed u/s', 'Status', 'Acknowledgement No.', 'Filed on', ''];
      const root = frame('Training: Income Tax', 'itax', ITax.bar('returns') + card('View Filed Returns', '<div class="grid2" style="margin-bottom:8px">' + UI.field('PAN', UI.select('vrU', users.map(u => [u.id, u.pan + '  ' + fullName(u)]), '', { blank: 'All' })) + UI.field('Assessment Year', UI.select('vrY', Object.keys(AY), '', { blank: 'All' })) + '</div><div id="vrOut"></div>' +
        '<div class="hint" style="margin-top:8px">A return that is filed is changed by a revised return (139(5)) or, when that time is over, an updated one (139(8A)): start it from File Income Tax Return.</div>'), ['e-File', 'Income Tax Returns', 'View Filed Returns']);
      const draw = () => { const u = UI.val('vrU', root), y = UI.val('vrY', root), l = all.filter(r => (!u || r.uid === u) && (!y || r.ay === y)), filed = l.filter(r => r.status === 'Filed'), draft = l.filter(r => r.status !== 'Filed');
        $('#vrOut', root).innerHTML = '<div class="trn-sub" style="margin-bottom:6px">Filed returns</div>' + table(heads, ITax.retRows(d, filed), 'vrFiled', 'No return is filed' + (u || y ? ' for this choice' : ' yet') + '.') + (draft.length ? '<div class="trn-sub" style="margin:12px 0 6px">Returns in draft</div>' + table(heads, ITax.retRows(d, draft), 'vrDraft') : '');
        $$('[data-ret]', root).forEach(b => b.onclick = () => go({ tab: 'itax', r: b.dataset.ret })); $$('[data-ack]', root).forEach(b => b.onclick = () => Print.show(ITax.ackHtml(b.dataset.ack))); annotate($('#vrOut', root)); };
      ITax.wireBar(root); $('#vrU', root).onchange = draw; $('#vrY', root).onchange = draw; draw();
    },
    // e-File > Income Tax Returns > File Income Tax Return: whose return, then the year, the mode and the form
    fileView() {
      const d = load(), users = d.it.users;
      const root = frame('Training: Income Tax', 'itax', ITax.bar('file') + card('File Income Tax Return', users.length ? '<p style="margin:0 0 8px">Choose the taxpayer whose return is filed. The assessment year, the mode of filing and the ITR form are asked next; a return left in draft is taken up again.</p>' +
        table(['PAN (User ID)', 'Name', 'Status', 'ITR forms', ''], users.map(u => '<tr><td><b>' + esc(u.pan) + '</b></td><td class="left">' + esc(fullName(u)) + '</td><td>' + esc(statusOf(u)) + '</td><td>' + esc(formsFor('2026-27', statusOf(u)).join(', ')) + '</td><td class="actions"><button class="btn sm green" data-file="' + u.id + '">File Income Tax Return</button></td></tr>'), 'ifvUsers') +
        '<div class="btnrow"><button class="btn outline" id="ifvWhich">Which ITR form do I file?</button><button class="btn outline" id="ifvReg">Register another taxpayer</button></div>' : '<p>A return is filed under a PAN. Register a taxpayer first.</p><div class="btnrow"><button class="btn green" id="ifvReg">Register</button></div>'), ['e-File', 'Income Tax Returns', 'File Income Tax Return']);
      ITax.wireBar(root); $$('[data-file]', root).forEach(b => b.onclick = () => ITax.start(b.dataset.file)); if ($('#ifvWhich', root)) $('#ifvWhich', root).onclick = () => ITax.which(); $('#ifvReg', root).onclick = () => ITax.register();
    },
    // The sections of the two Acts, side by side
    sections() { UI.modal({ title: 'Section numbers: the 1961 Act and the 2025 Act', wide: true, body: '<div data-nosec="1"><p style="margin:0 0 8px">The Income-tax Act, 2025 is in force from 1 April 2026 (tax year 2026-27) and numbers its sections afresh. The returns of assessment year 2026-27 are still under the Income-tax Act, 1961, so the screens name its sections, and give the section of the new Act after each as <b>(new: ...)</b>.</p>' +
      '<div style="max-height:56vh;overflow:auto">' + table(['What it is', 'Income-tax Act, 1961', 'Income-tax Act, 2025'], SEC.filter(s => s[0] !== '140B(3)').map(s => '<tr><td class="left">' + esc(s[2]) + '</td><td><b>' + esc(s[0]) + '</b></td><td><b>' + esc(s[1]) + '</b></td></tr>'), 'itSecs') + '</div><div class="hint" style="margin-top:8px">A section that is not in this list is shown with its 1961 number alone.</div></div>', buttons: [{ label: 'Close', cls: 'outline' }] }); },
    home() {
      const d = load(), users = d.it.users, rets = d.it.rets;
      const root = frame('Training: Income Tax', 'itax', ITax.bar('') + card('e-Filing practice', '<p>Practise what a taxpayer does on the income tax e-filing portal: <b>register</b> with a PAN (an individual, a firm, an LLP, a company or a trust), <b>file ITR-1 to ITR-7</b>, an <b>updated return</b> (ITR-U, section 139(8A)) and the <b>statutory forms</b> (10-IEA, 10E, 67, 10BA, 15G / 15H, 10-IC, 10-ID), and <b>pay the tax</b> by challan. An individual\'s tax is worked out under the new and the old regime.</p>' +
        table(['Form', 'Who files it'], Object.keys(FORMS).map(f => '<tr><td><b>' + f + '</b></td><td class="left">' + esc(FORMS[f].t.split(': ')[1]) + '</td></tr>')) + '<div class="btnrow"><button class="btn green" id="itReg">Register</button><button class="btn blue" id="itPay">e-Pay Tax</button><button class="btn outline" id="itWhich">Which ITR form do I file?</button><button class="btn outline" id="itSecsBtn" title="The sections of the Income-tax Act, 2025 beside those of the 1961 Act">Old and new section numbers</button></div>') +
        '<div class="trn-h" style="margin-top:14px">Registered users</div>' + table(['PAN (User ID)', 'Name', 'Status', 'Date of Birth / Formation', 'Mobile', ''], users.map(u => '<tr><td><b>' + esc(u.pan) + '</b></td><td class="left">' + esc(fullName(u)) + '</td><td>' + esc(statusOf(u)) + '</td><td>' + esc(u.dob) + '</td><td>' + esc(u.mobile) + '</td><td class="actions"><button class="btn sm green" data-file="' + u.id + '">File Income Tax Return</button><button class="btn sm blue" data-pay="' + u.id + '">Pay Tax</button><button class="btn sm red" data-delu="' + u.id + '">Delete</button></td></tr>'), 'itUsers', 'Nobody is registered yet. Press Register.') +
        '<div class="trn-h" style="margin-top:14px">Income Tax Returns</div>' + table(['PAN', 'Assessment Year', 'ITR', 'Regime', 'Status', 'Acknowledgement No.', ''], rets.map(r => { const u = users.find(x => x.id === r.uid) || {}; return '<tr><td><b>' + esc(u.pan || '') + '</b></td><td>' + esc(r.ay) + '</td><td>' + formOf(r) + (/^139\(8A\)/.test((r.d.pi || {}).section || '') ? ' + ITR-U' : '') + '</td><td>' + esc(regimeShort(r)) + '</td><td><span class="pill ' + (r.status === 'Filed' ? 'ok' : 'warn') + '">' + esc(r.status === 'Filed' ? 'Filed and e-Verified' : 'Draft') + '</span></td><td>' + esc(r.ack || '-') + '</td><td class="actions"><button class="btn sm" data-ret="' + r.id + '">' + (r.status === 'Filed' ? 'View' : 'Resume Filing') + '</button>' + (r.status === 'Filed' ? '<button class="btn sm outline" data-ack="' + r.id + '" title="ITR-V: the return verification form, with the acknowledgement of the return">ITR-V / Acknowledgement</button>' : '') + '<button class="btn sm red" data-delr="' + r.id + '">Delete</button></td></tr>'; }), 'itRets', 'No return yet.') + (Training.ITForms ? Training.ITForms.html(d) : ''), ['e-File', 'Income Tax Returns']);
      if (Training.ITForms) Training.ITForms.wire(root);
      ITax.wireBar(root);
      $('#itReg').onclick = () => ITax.register(); $('#itPay').onclick = () => go({ tab: 'itax', v: 'pay' }); $('#itWhich').onclick = () => ITax.which(); $('#itSecsBtn').onclick = () => ITax.sections();
      const on = (a, fn) => $$('[data-' + a + ']', root).forEach(b => b.onclick = () => fn(b.dataset[a]));
      on('file', id => ITax.start(id)); on('pay', id => go({ tab: 'itax', v: 'pay', u: id })); on('ret', id => go({ tab: 'itax', r: id })); on('ack', id => Print.show(ITax.ackHtml(id)));
      on('delu', id => UI.confirm('Delete user', 'Delete this practice user, their returns and their challans?', () => { const x = load(); x.it.users = x.it.users.filter(u => u.id !== id); x.it.rets = x.it.rets.filter(r => r.uid !== id); x.it.challans = x.it.challans.filter(c => c.uid !== id); save(x); go({ tab: 'itax' }); }, 'Delete'));
      on('delr', id => UI.confirm('Delete return', 'Delete this practice return?', () => { const x = load(); x.it.rets = x.it.rets.filter(r => r.id !== id); save(x); go({ tab: 'itax' }); }, 'Delete'));
    },
    // The questions that decide the form
    which() {
      const Q = [['books', 'Income from a business or profession, with books of account (or a partner in a firm)'], ['pres', 'Income from a business or profession under the presumptive scheme (44AD, 44ADA, 44AE)'], ['cg', 'Capital gains, other than long-term gains on listed shares up to ₹1,25,000'], ['big', 'Total income above ₹50 lakh'], ['house', 'More than two house properties'], ['dir', 'Director of a company, or holding unlisted equity shares'], ['fa', 'Assets or income outside India'], ['loss', 'Losses brought forward, or a loss to carry forward']];
      const bg = UI.modal({ title: 'Which ITR form do I file?', body: '<p>A firm or an LLP files <b>ITR-5</b>, a company <b>ITR-6</b>, a charitable or religious trust <b>ITR-7</b>. For an individual who is a resident, assessment year 2026-27, tick what applies:</p>' + Q.map(q => '<div class="field">' + UI.check('wh_' + q[0], q[1], false) + '</div>').join('') + '<p class="trn-num" id="whForm"></p><div class="hint" id="whSay"></div>', buttons: [{ label: 'Close', cls: 'outline' }] });
      const show = () => { const v = {}; Q.forEach(q => { v[q[0]] = UI.val('wh_' + q[0], bg); }); const more = v.cg || v.big || v.house || v.dir || v.fa || v.loss, f = v.books || (v.pres && more) ? 'ITR-3' : v.pres ? 'ITR-4' : more ? 'ITR-2' : 'ITR-1'; $('#whForm', bg).textContent = f; $('#whSay', bg).textContent = FORMS[f].t; };
      $$('input', bg).forEach(i => i.addEventListener('change', show)); show();
    },
    register(status) {
      status = STATUSES.includes(status) ? status : 'Individual';
      const org = status !== 'Individual', specs = withStates(org ? IT_ORG : IT_USER);
      const bg = UI.modal({ title: 'Register: Taxpayer (' + status + ')', wide: true, body: UI.field('Register as', UI.select('iuStatus', STATUSES, status), { hint: 'An individual files ITR-1 to ITR-4, a firm or an LLP ITR-5, a company ITR-6, a charitable or religious trust ITR-7' }) + '<div class="hint" style="margin-bottom:8px">The PAN is the user ID on the e-filing portal. <button type="button" class="link" id="itPan">Generate a dummy PAN</button></div>' + fieldsHtml(specs, {}, 'iu_'),
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Continue', cls: 'green', onClick: (bg) => {
          const u = fieldsRead(specs, bg, 'iu_'); if (fieldsBad(specs, u, bg, 'iu_')) return false;
          u.status = status;
          if (!PAN4[status].includes(u.pan[3])) { UI.mark('iu_pan', true, bg); UI.toast((org ? 'A ' + status.toLowerCase() : 'An individual') + ' has a PAN whose fourth letter is ' + PAN4[status].split('').join(' or ')); return false; }
          if (U.dateMs(u.dob) > Date.now()) { UI.mark('iu_dob', true, bg); UI.toast('The date cannot be in the future'); return false; }
          if (!org && u.resident !== 'Resident') { UI.mark('iu_resident', true, bg); UI.toast('The practice registers residents: the tax of a non-resident has rules of its own'); return false; }
          if (load().it.users.some(x => x.pan === u.pan)) { UI.mark('iu_pan', true, bg); UI.toast('This PAN is already registered in the practice'); return false; }
          otp('Verify your contact details', 'Enter the OTP sent to ' + u.mobile + ' and ' + u.email + '.', () => { const x = load(); u.id = uid(); u.createdAt = Date.now(); x.it.users.push(u); save(x); UI.toast('Registered. The user ID is the PAN ' + u.pan, 4000, 'ok'); go({ tab: 'itax' }); });
        } }] });
      $('#itPan', bg).onclick = () => { $('#iu_pan', bg).value = dummyPan(PAN4[status][0]); };
      $('#iuStatus', bg).onchange = () => { const s = UI.val('iuStatus', bg); bg.remove(); ITax.register(s); };
    },
    start(uidv) {
      const st = statusOf(load().it.users.find(u => u.id === uidv)), opts = (ay) => formsFor(ay, st).map(f => [f, FORMS[f].t]), first = (opts('2026-27')[0] || [''])[0];
      const bg = UI.modal({ title: 'File Income Tax Return', body: UI.field('Assessment Year', UI.select('isAy', Object.keys(AY).map(a => [a, a + (a === '2026-27' ? ' (Current A.Y.)' : '')]), '2026-27'), { req: true }) + UI.field('Mode of Filing', UI.select('isMode', ['Online'], 'Online')) + UI.field('Status', UI.select('isStatus', [st], st)) + UI.field('ITR Form', UI.select('isForm', opts('2026-27'), first), { req: true }) +
          '<div class="hint"><button type="button" class="link" id="isWhich">Which ITR form do I file?</button> <span id="isNote"></span></div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Let\'s Get Started', cls: 'green', onClick: (bg) => { const x = load(), ay = UI.val('isAy', bg), form = UI.val('isForm', bg); if (!FORMS[form]) { UI.toast('Choose the year the form is practised for'); return false; } let r = x.it.rets.find(y => y.uid === uidv && y.ay === ay && formOf(y) === form && y.status !== 'Filed'); if (!r) { r = { id: uid(), uid: uidv, ay, form, d: {}, done: {}, status: 'Draft', createdAt: Date.now() }; x.it.rets.push(r); save(x); } go({ tab: 'itax', r: r.id }); } }] });
      $('#isWhich', bg).onclick = () => ITax.which();
      $('#isAy', bg).onchange = () => { const l = opts(UI.val('isAy', bg)); $('#isForm', bg).innerHTML = l.map(o => '<option value="' + o[0] + '">' + esc(o[1]) + '</option>').join(''); $('#isNote', bg).textContent = l.length > 1 ? '' : l.length ? (st === 'Individual' ? 'Only ITR-1 is practised for this year: the rates of capital gains changed in the middle of it.' : '') : 'This form is practised for 2026-27 alone: the rates of capital gains changed in the middle of the year before.'; };
    },
    ret(p) {
      const d = load(), ret = d.it.rets.find(r => r.id === p.r), u = ret && d.it.users.find(x => x.id === ret.uid); if (!ret || !u) return ITax.home();
      const form = formOf(ret), list = stepsOf(ret), filed = ret.status === 'Filed', step = list.some(s => s[0] === p.step) ? p.step : '', c = calc(ret, u, ret.filedAt);
      const info = card('', kvs([['PAN', '<b>' + esc(u.pan) + '</b>'], ['Name', esc(fullName(u))], ['Assessment Year', esc(ret.ay)], ['ITR Form', form], ['Taxpayer', esc(statusOf(u))], ['Tax Regime', esc(regimeLong(ret))], ['Filed under', esc((ret.d.pi || {}).section || 'Not chosen yet')], ['Section numbers', 'Those of the Income-tax Act, 1961; <b>(new: ...)</b> after one is its section in the Income-tax Act, 2025'], ['Status', '<span class="pill ' + (filed ? 'ok' : 'warn') + '">' + (filed ? 'Filed and e-Verified' : 'Draft') + '</span>' + (ret.ack ? '   Acknowledgement ' + esc(ret.ack) : '')]]));
      if (!step) {
        const figure = { bp: () => c.pres.total, pl: () => c.books.income, gti: () => form === 'ITR-1' ? c.gti : r2(c.salary + c.hp + c.os), cg: () => r2(CG.reduce((s, g) => s + c.gains[g[0]], 0)), loss: () => r2(Object.keys(c.used).reduce((s, k) => s + c.used[k], 0)), ded: () => c.ded, mat: () => num(c.alt), tr: () => num(c.trInc), paid: () => c.paid, tax: () => c.total };
        const root = frame('Training: Income Tax', 'itax', info + '<div class="trn-h" style="margin-top:14px">Return Summary</div><div class="trn-tiles">' + list.map((s, i) => '<button class="trn-tile sec" data-step="' + s[0] + '"><div class="th">' + (i + 1) + '. ' + esc(s[1]) + '</div><div class="tb">' + (figure[s[0]] ? money(figure[s[0]]()) : '') + (ret.done[s[0]] ? '<br><span class="pill ok">Confirmed</span>' : '<br><span class="pill warn">Pending</span>') + '</div></button>').join('') + '</div>' +
          '<div class="btnrow"><button class="btn outline" id="irBack">Back</button><span style="margin-left:auto"></span>' + (filed ? '<button class="btn green" id="irAck" title="ITR-V: the return verification form, with the acknowledgement of the return">ITR-V / Acknowledgement</button>' : '<button class="btn green" id="irGo">Proceed to Verification</button>') + '</div>', ['e-File', 'Income Tax Returns', 'File Income Tax Return']);
        $('#irBack').onclick = () => go({ tab: 'itax' });
        $$('[data-step]', root).forEach(b => b.onclick = () => go({ tab: 'itax', r: ret.id, step: b.dataset.step }));
        if ($('#irAck')) $('#irAck').onclick = () => Print.show(ITax.ackHtml(ret.id));
        if ($('#irGo')) $('#irGo').onclick = () => ITax.verify(ret.id);
        return;
      }
      const at = list.findIndex(s => s[0] === step), next = () => go({ tab: 'itax', r: ret.id, step: at < list.length - 1 ? list[at + 1][0] : '' });
      if (step === 'tax') return ITax.liability(ret, u, info, at, filed);
      const specs = itSpecs(step, u, ret), cur = itFlat(step, ret.d), sat = paidBy(d, u, ret.ay, '300'), adv = paidBy(d, u, ret.ay, '100');
      const root = frame('Training: Income Tax', 'itax', info + card((at + 1) + '. ' + esc(list[at][1]), (step === 'gti' && form !== 'ITR-1' ? '<div class="hint" style="margin-bottom:8px">Leave blank the heads you have no income under.' + (AY[ret.ay].houses > 1 ? ' The practice has room for two houses.' : '') + '</div>' : '') + fieldsHtml(specs, cur, 'it_') +
        (step === 'paid' ? '<div class="hint" id="itChal">Paid through e-Pay Tax for ' + esc(ret.ay) + ': advance tax <b>' + money(adv) + '</b>, self-assessment tax <b>' + money(sat) + '</b>.' + (sat + adv && !filed ? ' <button type="button" class="link" id="itUseChal">Use these challans</button>' : '') + '</div>' : '') +
        '<div class="btnrow"><button class="btn outline" id="isBack">Back</button><span style="margin-left:auto"></span>' + (filed ? '' : (step === 'pl' || step === 'bp' ? '<button class="btn outline" id="itBooks" title="Training extra: the sales, purchases and expenses of the year in the books kept here">Fill from my books</button>' : '') + '<button class="btn green" id="isOk">Confirm</button>') + '</div>'), ['e-File', 'File Income Tax Return', list[at][1]]);
      if (filed) $$('.card input, .card select', root).forEach(el => { el.disabled = true; });
      $('#isBack').onclick = () => go({ tab: 'itax', r: ret.id });
      if ($('#itBooks')) $('#itBooks').onclick = () => fromBooks(step, ret, root);
      if ($('#itUseChal')) $('#itUseChal').onclick = () => { if (sat) $('#it_sat').value = sat; if (adv) $('#it_adv').value = adv; };
      if ($('#isOk')) $('#isOk').onclick = () => {
        const o = fieldsRead(specs, root, 'it_', cur); if (fieldsBad(specs, o, root, 'it_')) return;
        const bad = itError(step, o, ret.d, form); if (bad) { UI.mark('it_' + bad[0], true, root); UI.toast(bad[1], 8000); return; }
        const x = load(), y = x.it.rets.find(r => r.id === ret.id); itPack(step, o, y.d); y.done[step] = true; y.done.tax = false; if (step === 'pl') y.done.bs = false; save(x); UI.toast('Confirmed'); next();
      };
    },
    liability(ret, u, info, at, filed) {
      if (isOrg(formOf(ret)) && Org()) return Org().liability(ret, u, info, at, filed);
      const form = formOf(ret), cx = { form, at: ret.filedAt || Date.now() }, cn = compute(ret.ay, 'new', ret.d, u.dob, cx), co = compute(ret.ay, 'old', ret.d, u.dob, cx), chosen = regimeOf(ret) === 'old' ? co : cn;
      const row = (t, f, b) => '<tr' + (b ? ' class="total"' : '') + '><td class="left">' + t + '</td><td class="num">' + f(cn) + '</td><td class="num">' + f(co) + '</td></tr>', m = (k) => (x) => money(x[k]), opt = (k, t) => num(cn[k]) || num(co[k]) ? [row(t, m(k))] : [];
      const gains = (x) => r2(GAINS.reduce((s, k) => s + x.net[k], 0)), head = (k) => (x) => money(x.net[k]), biz = form === 'ITR-3' || form === 'ITR-4';
      const rows = [row('Gross salary', m('gross')), row('Less: allowances exempt u/s 10', m('exempt')), row('Less: standard deduction u/s 16(ia)', m('std')), row('Less: professional tax u/s 16(iii)', m('pt')), row('Income chargeable under the head Salaries', m('salary'), 1), row('Income from house property', m('hp'))]
        .concat(opt('business', 'Profits and gains of business or profession'), opt('spec', 'Speculative business: profit, or loss (kept apart)'), CG.filter(g => cn.gains[g[0]]).map(g => row(esc(g[2]), (x) => money(x.gains[g[0]]))), [row('Income from other sources', m('os'))],
          form === 'ITR-2' || form === 'ITR-3' ? [row('After set-off of losses: salary', head('sal')), row('After set-off of losses: house property', head('hp'))].concat(biz ? [row('After set-off of losses: business or profession', head('bus'))] : [], [row('After set-off of losses: capital gains', (x) => money(gains(x))), row('After set-off of losses: other sources', head('os'))]) : [],
          [row('Gross Total Income', m('gti'), 1), row('Less: deductions under Chapter VI-A', m('ded')), row('Total Income (rounded off u/s 288A)', m('ti'), 1)],
          cn.special || co.special ? [row('Tax at the slab rates', m('taxSlab'))].concat(opt('tax111a', 'Tax on short-term gains u/s 111A @ 20%'), opt('tax112', 'Tax on long-term gains u/s 112 @ 12.5%'), opt('tax112a', 'Tax on long-term gains u/s 112A @ 12.5% above ₹1,25,000')) : [],
          [row('Tax on total income', m('tax')), row('Less: rebate u/s 87A (with marginal relief)', m('rebate'))], opt('sc', 'Surcharge (after marginal relief)'), [row('Health and education cess @ 4%', m('cess'))], opt('r89', 'Less: relief u/s 89 (arrears of salary)'), [row('Total tax and cess', m('total'), 1)],
          opt('i234a', 'Interest u/s 234A (late return)'), opt('i234b', 'Interest u/s 234B (short advance tax)'), opt('fee', 'Late fee u/s 234F'), opt('addl', 'Additional income-tax u/s 140B(3) on the updated return @ ' + chosen.updPct + '%'),
          [row('Less: taxes paid (TDS, advance tax, self-assessment tax)', m('paid')), row('Tax payable', m('payable'), 1), row('Refund', m('refund'), 1)]);
      frame('Training: Income Tax', 'itax', info + card((at + 1) + '. Total Tax Liability', '<div class="hint" style="margin-bottom:8px">The return is filed under the <b>' + (regimeOf(ret) === 'old' ? 'old' : 'new') + '</b> tax regime (Personal Information decides). Both are worked out, to compare.</div>' +
        table(['Particulars', '#New tax regime (₹)', '#Old tax regime (₹)'], rows, 'itCalc') +
        '<div class="hint" style="margin-top:8px">' + (cn.total === co.total ? 'Both regimes come to the same tax.' : 'The ' + (cn.total < co.total ? 'new' : 'old') + ' regime is lower by ' + money(Math.abs(cn.total - co.total)) + '.') + ' Age on ' + esc(AY[ret.ay].fyEnd) + ': ' + cn.age + '.' +
          (form === 'ITR-2' || form === 'ITR-3' ? ' <span id="itCf">Loss carried forward: house property ' + money(chosen.cf.hp) + (biz ? ', business ' + money(chosen.cf.bus) + ', speculation ' + money(chosen.cf.spec) : '') + ', short-term capital ' + money(chosen.cf.st) + ', long-term capital ' + money(chosen.cf.lt) + '.</span>' + (chosen.late ? ' In a belated return the business and capital losses of the year are not carried forward.' : '') : '') + ' The interest of section 234C (the instalments of advance tax) is not worked out in the practice.</div>' +
        '<div class="btnrow"><button class="btn outline" id="isBack">Back</button><span style="margin-left:auto"></span>' + (filed ? '' : '<button class="btn green" id="isOk">Confirm</button>') + '</div>'), ['e-File', 'File Income Tax Return', 'Total Tax Liability']);
      $('#isBack').onclick = () => go({ tab: 'itax', r: ret.id });
      if ($('#isOk')) $('#isOk').onclick = () => { const x = load(), y = x.it.rets.find(r => r.id === ret.id); y.done.tax = true; save(x); go({ tab: 'itax', r: ret.id }); };
    },
    // Verification. Tax that is payable is paid first, by a self-assessment challan (Pay Now), as on the portal.
    verify(id) {
      const d = load(), ret = d.it.rets.find(r => r.id === id), u = d.it.users.find(x => x.id === ret.uid), form = formOf(ret), c = calc(ret, u), sec = (ret.d.pi || {}).section || '';
      const miss = stepsOf(ret).filter(s => !ret.done[s[0]]); if (miss.length) { UI.alert('Return is not complete', 'Confirm these sections first: ' + miss.map(s => s[1]).join(', ') + '.'); return; }
      const upd = /^139\(8A\)/.test(sec), pi = ret.d.pi || {};
      if (upd && Date.now() < updOpens(ret.ay)) { UI.alert('Not yet the time for an updated return', 'An updated return for ' + ret.ay + ' is filed from ' + fmtD(new Date(updOpens(ret.ay))) + ', when the time for a belated return is over. Till then file a belated return (139(4)) or a revised one (139(5)).'); return; }
      const fe = formError(form, c); if (fe) { UI.alert(upd ? 'Not an updated return' : form + ' does not apply', fe); return; }
      const before = d.it.rets.find(r => r.uid === u.id && r.ay === ret.ay && r.status === 'Filed');
      if (upd && before && !pi.uPrev) { UI.alert('A return is already filed', 'The return of ' + u.pan + ' for ' + ret.ay + ' is filed (acknowledgement ' + before.ack + '). In Personal Information tick that a return was filed earlier, and give that number.'); return; }
      if (before && !upd && !/^139\(5\)/.test(sec)) { UI.alert('A return is already filed', 'The return of ' + u.pan + ' for ' + ret.ay + ' is filed (acknowledgement ' + before.ack + '). A change is made in a revised return: choose 139(5) in Personal Information and give that number.'); return; }
      if (/^139\(5\)/.test(sec) && !d.it.rets.some(r => r.uid === u.id && r.ay === ret.ay && r.status === 'Filed' && r.ack === ret.d.pi.origAck)) { UI.alert('Original return not found', 'No return of ' + u.pan + ' for ' + ret.ay + ' is filed under the acknowledgement number ' + ret.d.pi.origAck + '.'); return; }
      if (c.payable > 0) {
        const extra = c.i234a + c.i234b + c.fee + num(c.addl);
        UI.modal({ title: 'Tax payable', body: '<p>Tax payable: <b id="ivDue">' + money(c.payable) + '</b>' + (extra ? ' (with interest of ' + money(c.i234a + c.i234b) + ' and a late fee of ' + money(c.fee) + (c.addl ? ', and additional income-tax of ' + money(c.addl) + ' on the updated return' : '') + ')' : '') + '. It is paid before the return is submitted' + (upd ? ' (section 140B)' : '') + '.</p>', buttons: [{ label: 'Pay Later', cls: 'outline' }, { label: 'Pay Now', cls: 'green', onClick: () => ITax.payNow(ret, u, c) }] });
        return;
      }
      const caps = isOrg(form) && Org() ? Org().capacities(form) : ['Self'], signer = (isOrg(form) && pi.signName) || [u.fname, u.lname].filter(Boolean).join(' ');
      UI.modal({ title: 'Declaration and Verification', body: '<p>I, ' + esc(signer) + ', solemnly declare that to the best of my knowledge and belief, the information given in the return is correct and complete and is in accordance with the provisions of the Income-tax Act, 1961.</p>' + UI.field('Capacity', UI.select('ivCap', caps, caps[0])) + UI.field('Place', UI.input('ivPlace', u.city || ''), { req: true }) + '<div class="field">' + UI.check('ivOk', 'I agree to the declaration', false) + '</div>' + (c.refund > 0 ? '<div class="hint">Refund due ' + money(c.refund) + ', credited to the bank account given once the return is processed.</div>' : ''),
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'e-Verify Now', cls: 'green', onClick: (bg) => {
          const place = String(UI.val('ivPlace', bg)).trim(); if (!UI.val('ivOk', bg) || !place) { UI.toast('Give the place and tick the declaration'); return false; }
          const cap = UI.val('ivCap', bg), dsc = form === 'ITR-6' || (isOrg(form) && Org() && Org().audited(ret.d));
          otp(dsc ? 'Verify with the Digital Signature Certificate (DSC)' : 'e-Verify with OTP on mobile number registered with Aadhaar', dsc ? 'A company, and an account that is audited, signs the return with a DSC. In the practice enter the code shown.' : 'Enter the Aadhaar OTP.', () => { const x = load(), y = x.it.rets.find(r => r.id === id); y.status = 'Filed'; y.ack = digits(15); y.filedAt = Date.now(); y.place = place; y.signer = signer; y.cap = cap; y.calc = calc(y, u, y.filedAt); save(x);
            UI.modal({ title: 'Return filed and e-Verified', body: '<p>Your return ' + form + (upd ? ' with ITR-U (an updated return)' : '') + ' for the assessment year ' + esc(y.ay) + ' is submitted and e-Verified. The Acknowledgement Number is</p><p class="trn-num" id="trAck">' + esc(y.ack) + '</p>', buttons: [{ label: 'OK', cls: 'green', onClick: () => go({ tab: 'itax' }) }] }); });
        } }] });
    },
    payNow(ret, u, c) {
      const upd = !!c.upd, intr = Math.min(c.payable, c.i234a + c.i234b), oth = Math.min(c.payable - intr, c.fee), amt = { tax: r2(c.payable - intr - oth), sc: 0, cess: 0, intr, pen: 0, oth }, ch = { uid: u.id, act: '1961', yr: ret.ay, minor: '300', amt };
      EPay.pay({ title: 'e-Pay Tax: Self-Assessment Tax', rows: chRows(ch, u), amounts: amounts(amt), total: c.payable, check: (ms) => payError('1961|' + ret.ay, '300', ms),
        done: (paid) => { const x = load(), y = x.it.rets.find(r => r.id === ret.id); x.it.challans.push(Object.assign(paid, ch)); y.d.paid = Object.assign({}, y.d.paid, upd ? { u140: r2(num((y.d.paid || {}).u140) + c.payable) } : { sat: r2(num((y.d.paid || {}).sat) + c.payable) }); save(x); UI.toast('Challan ' + paid.serial + ' is paid and added to Tax Paid. Proceed to Verification.', 5000, 'ok'); go({ tab: 'itax', r: ret.id }); } });
    },
    // e-Pay Tax with a PAN: a new payment, and the payment history
    epay(p) {
      const d = load(), users = d.it.users, crumbs = ['e-File', 'e-Pay Tax'];
      if (!users.length) { frame('Training: e-Pay Tax', 'itax', card('e-Pay Tax', '<p>Tax is paid under a PAN. Register a taxpayer first.</p><div class="btnrow"><button class="btn green" id="epReg">Register</button></div>'), crumbs); $('#epReg').onclick = () => go({ tab: 'itax' }); return; }
      const cur = users.some(u => u.id === p.u) ? p.u : users[0].id, yrs = payYears(), rows = d.it.challans.slice().sort((a, b) => num(b.createdAt) - num(a.createdAt)), who = (id) => users.find(u => u.id === id) || {};
      const root = frame('Training: e-Pay Tax', 'itax', ITax.bar('pay') + card('New Payment', '<div class="grid2">' + UI.field('PAN', UI.select('epU', users.map(u => [u.id, u.pan + '  ' + fullName(u)]), cur), { req: true }) + UI.field('Act and Year', UI.select('epY', yrs, yrs[0][0]), { req: true, hint: 'Income of 2025-26 and before: the 1961 Act, by assessment year. Income of 2026-27 onwards: the 2025 Act, by tax year.' }) +
        UI.field('Type of Payment (Minor Head)', UI.select('epM', Object.keys(MINOR).map(k => [k, MINOR[k]]), '100'), { req: true }) + '</div><div class="trn-sub" style="margin:10px 0 6px">Tax break up details</div><div class="grid2">' + AMT.map(a => UI.field(a[1], UI.input('ep_' + a[0], '', { type: 'number', attrs: ' min="0" step="1"' }))).join('') + '</div><div class="hint">Advance tax is due when the tax of the year, less TDS, is ₹10,000 or more: 15% by 15 June, 45% by 15 September, 75% by 15 December and 100% by 15 March (all of it by 15 March for presumptive business and professional income).</div>' +
        '<div class="btnrow"><button class="btn outline" id="epBack">Back</button><span style="margin-left:auto"></span><button class="btn green" id="epGo">Continue</button></div>') +
        '<div class="trn-h" style="margin-top:14px">Payment History</div>' + table(['CRN', 'PAN', 'Year', 'Type of Payment', 'Date', 'BSR Code', 'Challan No.', '#Amount (₹)', ''], rows.map(c => '<tr><td><b>' + esc(c.crn) + '</b></td><td>' + esc(who(c.uid).pan || '') + '</td><td>' + (c.act === '2025' ? 'TY ' : 'AY ') + esc(c.yr) + '</td><td class="left">' + esc(MINOR[c.minor]) + '</td><td>' + esc(c.paidOn) + '</td><td>' + esc(c.bsr) + '</td><td>' + esc(c.serial) + '</td><td class="num">' + money(c.total) + '</td><td class="actions"><button class="btn sm outline" data-rc="' + c.id + '">Challan Receipt</button></td></tr>'), 'epHist', 'No payment yet.'), crumbs);
      $('#epBack').onclick = () => go({ tab: 'itax' }); ITax.wireBar(root);
      $$('[data-rc]', root).forEach(b => b.onclick = () => Print.show(ITax.receiptHtml(b.dataset.rc)));
      $('#epGo').onclick = () => {
        const yr = UI.val('epY'), minor = UI.val('epM'), amt = {}; let total = 0;
        for (const a of AMT) { const v = num(UI.val('ep_' + a[0])); if (v < 0 || v !== Math.floor(v)) { UI.mark('ep_' + a[0], true, root); UI.toast('A challan is in whole rupees, and no amount is negative'); return; } amt[a[0]] = v; total += v; }
        if (!(total > 0)) { UI.mark('ep_tax', true, root); UI.toast('Enter the amount to pay'); return; }
        // (a payment may be dated back: whether the year fits the day is asked with the day, and only what no day would allow is refused here)
        if (yr.slice(0, 4) === '2025' && minor !== '100') { const e = payError(yr, minor, Date.now()); if (e) { UI.mark('epM', true, root); UI.alert('e-Pay Tax', e); return; } }
        const u = who(UI.val('epU')), ch = { uid: u.id, act: yr.split('|')[0], yr: yr.split('|')[1], minor, amt };
        EPay.pay({ title: 'e-Pay Tax', rows: chRows(ch, u), amounts: amounts(amt), total, check: (ms) => payError(yr, minor, ms), done: (paid) => { const x = load(); x.it.challans.push(Object.assign(paid, ch)); save(x); UI.toast('Paid: challan ' + paid.serial, 4000, 'ok'); go({ tab: 'itax', v: 'pay', u: u.id }); } });
      };
    },
    receiptHtml(id) { const d = load(), c = d.it.challans.find(x => x.id === id), u = d.it.users.find(x => x.id === c.uid) || {}; return EPay.html(c, chRows(c, u), amounts(c.amt).map(a => [a[0], U.indianNumber(a[1])])); },
    ackHtml(id) {
      const d = load(), r = d.it.rets.find(x => x.id === id), u = d.it.users.find(x => x.id === r.uid), c = r.calc || calc(r, u, r.filedAt), form = formOf(r), extra = num(c.i234a) + num(c.i234b) + num(c.fee) + num(c.addl), row = (k, v) => '<tr><td style="border:1px solid #999;padding:5px 8px;width:60%">' + esc(k) + '</td><td style="border:1px solid #999;padding:5px 8px;text-align:right">' + esc(v) + '</td></tr>';
      const body = '<div style="font-family:Arial,sans-serif;font-size:10.5pt;color:#111"><div style="text-align:center;border:2px solid #b00;color:#b00;padding:6px;font-weight:bold;margin-bottom:12px">TRAINING COPY: FOR TRAINING AND EDUCATIONAL PURPOSE ONLY. Made in BlitzBook for classroom practice; not an official document: nothing was filed or paid, and every number on it is a dummy number.</div>' +
        '<div style="text-align:center"><b>ITR-V: INDIAN INCOME TAX RETURN VERIFICATION FORM</b><br><b>INDIAN INCOME TAX RETURN ACKNOWLEDGEMENT</b><br>[Where the data of the Return of Income in Form ' + FORMS[form].name + ' is filed and verified]<br>Assessment Year ' + esc(r.ay) + '</div>' +
        '<table style="width:100%;border-collapse:collapse;margin-top:10px">' + row('PAN', u.pan) + row('Name', fullName(u)) + row('Address', [u.flat, u.road, u.city, U.stateName(u.state), u.pin].filter(Boolean).join(', ')) + row('Status', statusOf(u)) + row('Form Number', form + (c.upd ? ' with ITR-U' : '')) + row('Filed u/s', (r.d.pi || {}).section || '139(1)') + row('e-Filing Acknowledgement Number', r.ack) + row('Date of filing', fmtD(new Date(r.filedAt))) +
        row('Tax regime', isOrg(form) ? regimeLong(r) : regimeOf(r) === 'old' ? 'Old' : 'New (section 115BAC)') + (c.cf && !['ITR-1', 'ITR-4', 'ITR-7'].includes(form) ? row('Loss carried forward', U.indianNumber(r2(c.cf.hp + c.cf.bus + num(c.cf.spec) + c.cf.st + c.cf.lt + num(c.cf.dep)))) : '') + row('Total Income', U.indianNumber(c.ti)) + row('Net tax payable (tax and cess)', U.indianNumber(c.total)) + row(c.addl ? 'Interest, Fee and Additional income-tax (section 140B(3)) Payable' : 'Interest and Fee Payable', U.indianNumber(extra)) + row('Total tax, interest and Fee payable', U.indianNumber(c.total + extra)) + row('Taxes Paid', U.indianNumber(c.paid)) + row('(+) Tax Payable / (-) Refundable', c.refund > 0 ? '(-) ' + U.indianNumber(c.refund) : '(+) ' + U.indianNumber(c.payable)) + '</table>' +
        '<p style="margin-top:12px">This return has been verified by ' + esc(r.signer || [u.fname, u.lname].filter(Boolean).join(' ')) + ' in the capacity of ' + esc(r.cap || 'Self') + ' from ' + esc(r.place || '') + ' using an electronic verification code (practice). A return that is not verified electronically is verified by sending the signed ITR-V to the Centralised Processing Centre, Bengaluru, within 30 days of filing; until it is verified the return is not taken as filed.</p></div>';
      return Print.page('ITR-V_' + u.pan + '_' + r.ay, Print.PAPERS.A4.css, '14mm 12mm', body);
    }
  };
  // What trainitax2.js shares with this file
  Training.itx = { SEC, newSec, annotate, bar: (cur) => ITax.bar(cur), wireBar: (root) => ITax.wireBar(root), AY, FORMS, STEPS, SECTIONS, STATUSES, slabTax, oldSlabs, months, dueDate, setOff, CG, gainOf, GAINS, LONG, SPECIAL, profit, specOf, updRate, updOpens, updSpecs, N, H, baseSpecs, fullName, statusOf, isOrg };
  Object.assign(Training, { itBooksOf: booksOf, ITax, EPay, compute, presumptive, profit, itError, formError, payError, fyNow, tyName });
})(window);
