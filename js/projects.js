/* BlitzBook web portal - Projects: the workings of a construction business, a real-estate developer and a services
   business, each ending in the invoice (with its annexure) that the workings exist for. Shown when one of the
   company's businesses is Construction, Real Estate or Services (Company Profile, Businesses & Tabs).

   Construction (a contractor: civil, interiors, electrical, roads ...)
     Project            the work order: client, site, contract value, GST rate and SAC, retention %, the mobilisation
                        advance and how it is recovered, the TDS the client deducts
     BOQ                the bill of quantities: item, unit, quantity, rate; what is done and what is left of each
     RA bills           running account bills: the quantity of each item done in the period (never more than is left),
                        extra items, then retention, advance recovery and TDS taken off what is payable
     Invoice            Make invoice turns an RA bill into the tax invoice (a line an item); its annexure is the
                        abstract of the bill: previous, this bill and up to date, with the deductions and the net
     Variations         variation, escalation and extra-work orders (VO-1 ...): proposed, then approved; an approved
                        order revises the contract value and becomes an item that RA bills can take
     Subcontractors     their bills against the project: value, tax, retention held from them, TDS, net payable;
                        a bill can be entered in Purchases in the same step
     Costs              material, labour, subcontract, equipment and overheads of the project, and so its margin;
                        a cost can be entered in the books as an expense in the same step

   Real estate (a developer or a promoter selling flats, villas, plots, shops)
     Project            the development: the units with their type, floor, area and price, and the payment plan
                        (the stages a buyer pays at: on booking 10%, on agreement 10%, on each slab ...)
     Bookings           a unit is booked for a buyer at an agreed price; the plan becomes the buyer's schedule
     Demands            a stage that has fallen due is demanded: Make invoice bills that part of the price to the
                        buyer; a receipt is kept against the unit and written into the books as a receipt voucher
                        knocked off against the unit's invoices; the statement of account is the annexure
     Reports            the stock of units, the sales register, what is demanded, received and due on each unit

   Services (consulting, IT, design, repair, facility management ...; a Marketing Agency and the IT Sector are lines
   of their own with the same workings and the engagements of their trade to start from: TEMPLATES)
     Engagement         the client and the scope: fixed-fee milestones, a monthly retainer, or work by the hour
     Time               hours worked, by whom and at what rate; the hours not billed yet go on the next bill
     Bills              a bill takes the milestones reached (in full or in part), the months of a retainer and the
                        unbilled time; Make invoice turns it into the tax invoice, its annexure is the workings

   IT Sector: an engagement has its team, the SDLC members (project manager, business analyst, architect, developers,
   testers, DevOps ...: U.SDLC_ROLES): each an employee of HR (or a name typed) with the role on this project, the
   share of their time, the rate an hour and the day they joined it. + Time offers the members and takes the rate of
   the one chosen; the team card adds up the hours each has logged. HR > Employees offers the same roles as designations.

   One collection, 'projects' (prj:<id> in sync, portal only like the tenancies): a project with its items, bills,
   costs, time and units inside it. The invoice is an ordinary invoice of the books; it carries the project and the
   bill (or the unit and the stage), and the bill or the stage carries the invoice number, which is what an invoice
   that came by sync is found by. */
(function (global) {
  'use strict';
  const { esc, num, money } = U;
  const r2 = (v) => U.round2(v), ms = (d) => U.dateMs(d), sum = (a, f) => (a || []).reduce((t, x) => t + num(f(x)), 0);
  const uid = () => 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const n2 = (v) => U.indianNumber(v), q = (v) => U.fmtQty(r2(num(v) * 1000 / 1000));
  const copy = (v) => JSON.parse(JSON.stringify(v));
  const India = () => U.isIndia();

  const KINDS = {
    construction: { t: 'Construction', line: 'Construction', one: 'Project', item: 'BOQ item', items: 'Bill of quantities (BOQ)', bill: 'RA bill', pre: 'RA', sac: '9954', gst: '18', units: ['SQFT', 'SQM', 'CUM', 'RMT', 'MT', 'KG', 'NOS', 'LS', 'DAY', 'HRS'] },
    realestate: { t: 'Real estate', line: 'Real Estate', one: 'Development', item: 'Unit', items: 'Units', bill: 'Demand', pre: 'DMD', sac: '9954', gst: '5', units: ['SQFT', 'SQM', 'SQYD', 'NOS'] },
    service: { t: 'Services', line: 'Services', one: 'Engagement', item: 'Scope line', items: 'Scope: milestones, retainer, rates', bill: 'Bill', pre: 'BILL', sac: '9983', gst: '18', units: ['LS', 'MON', 'HRS', 'DAY', 'NOS'] }
  };
  /* What an engagement of a marketing agency or an IT company starts from. They follow how the tools those trades
     run on shape the work: Productive, Scoro, Teamwork, Function Point and Workamajig for an agency (a client
     retainer by the month, a campaign by its stages, media bought for the client and billed on with a mark-up);
     ConnectWise PSA, Autotask, HaloPSA, Kantata, Zoho Projects and Harvest for IT (a fixed bid by milestone, time
     and material at a rate a role, an AMC or support contract by the month or the year, people by the month).
     line: the line of activity it is offered first to; pct: a milestone as a share of the contract value typed. */
  const M = U.MARKETING_ACTIVITY, IT = U.IT_ACTIVITY;
  const TEMPLATES = [
    { id: 'mk-retainer', line: M, t: 'Marketing retainer: a fee a month', sac: '998361', eg: 'Social media and SEO retainer', lines: [['R1', 'Social media management', 'MON', 12], ['R2', 'SEO', 'MON', 12], ['R3', 'Performance marketing: management fee', 'MON', 12], ['R4', 'Monthly performance report and review', 'MON', 12]] },
    { id: 'mk-campaign', line: M, t: 'Campaign: by its stages', sac: '998361', eg: 'Festive season campaign', lines: [['M1', 'Brief, strategy and media plan approved', 'LS', 1, 25], ['M2', 'Creatives and content approved', 'LS', 1, 30], ['M3', 'Campaign live', 'LS', 1, 30], ['M4', 'Wrap-up report', 'LS', 1, 15]] },
    { id: 'mk-brand', line: M, t: 'Branding or website: by its stages', sac: '998391', eg: 'Brand identity and website', lines: [['M1', 'Discovery and concept', 'LS', 1, 30], ['M2', 'Design approved', 'LS', 1, 40], ['M3', 'Final files handed over / site live', 'LS', 1, 30]] },
    { id: 'mk-media', line: M, t: 'Media buying: spend at actuals and a commission', sac: '998362', eg: 'Google and Meta ads', note: 'Enter each month\'s ad spend under Costs; the next bill takes the costs not billed yet, with your mark-up %.', lines: [['F1', 'Campaign management fee', 'MON', 12]] },
    { id: 'it-fixed', line: IT, t: 'Fixed bid: by milestone', sac: '998314', eg: 'ERP rollout', lines: [['M1', 'Requirements signed off', 'LS', 1, 20], ['M2', 'Design approved', 'LS', 1, 15], ['M3', 'Development complete', 'LS', 1, 30], ['M4', 'UAT signed off', 'LS', 1, 20], ['M5', 'Go-live and handover', 'LS', 1, 15]] },
    { id: 'it-tm', line: IT, t: 'Time and material: hours at a rate a role', sac: '998314', eg: 'Mobile app, time and material', note: 'Record the hours with + Time; the next bill takes the time not billed yet.', lines: [['T1', 'Project manager', 'HRS', 0], ['T2', 'Senior developer', 'HRS', 0], ['T3', 'Developer', 'HRS', 0], ['T4', 'Tester', 'HRS', 0]] },
    { id: 'it-amc', line: IT, t: 'AMC / support contract: by the month', sac: '998316', eg: 'Annual maintenance contract', lines: [['S1', 'Support and maintenance', 'MON', 12]] },
    { id: 'it-staff', line: IT, t: 'Staff augmentation: people by the month', sac: '998313', eg: 'Two developers on site', lines: [['P1', 'Developer', 'MON', 12], ['P2', 'Developer', 'MON', 12]] }
  ];
  const STATUS = [['open', 'In progress'], ['hold', 'On hold'], ['done', 'Completed']];
  const COST_HEADS = ['Material', 'Labour', 'Subcontract', 'Equipment and hire', 'Site expenses', 'Professional fees', 'Approvals and fees', 'Marketing and brokerage', 'Overheads', 'Other'];
  const UNIT_STATUS = { available: 'Available', hold: 'On hold', booked: 'Booked', sold: 'Sold (registered)' };
  const PLAN = 'On booking: 10\nOn agreement: 10\nOn completion of foundation: 15\nOn completion of structure: 25\nOn completion of brickwork and plaster: 15\nOn completion of flooring and finishes: 15\nOn possession: 10';
  const TABS = [['overview', 'Overview'], ['list', 'Projects'], ['billing', 'Bills & Demands'], ['units', 'Units & Bookings'], ['reports', 'Reports']];
  const pill = (t, cls) => '<span class="pill ' + (cls || '') + '">' + esc(t) + '</span>';
  const stat = (k, v, cls) => '<div class="istat ' + (cls || '') + '"><div class="v">' + v + '</div><div class="k">' + esc(k) + '</div></div>';
  const parsePlan = (text) => String(text || '').split('\n').map(x => x.trim()).filter(Boolean).map(x => { const m = /^(.+?)[:\-]\s*([0-9]+(?:\.[0-9]+)?)\s*%?$/.exec(x); return m ? { name: m[1].trim(), pct: num(m[2]) } : null; }).filter(Boolean);

  const Projects = {
    KINDS, TEMPLATES,
    // The engagements to start from: those of the company's own lines first, then the rest
    templates() { const mine = (t) => !!global.Business && Business.has(t.line); return TEMPLATES.filter(mine).concat(TEMPLATES.filter(t => !mine(t))); },
    may() { return Companies.mayWrite('projects'); },
    // The kinds this company works in: by its businesses; all three when none of them is ticked but the group is shown
    kindsOn() { const on = Object.keys(KINDS).filter(k => !global.Business || (k === 'service' ? U.SERVICE_LINES.some(l => Business.has(l)) : Business.has(KINDS[k].line))); return on.length ? on : Object.keys(KINDS); },
    full(p) {
      const k = KINDS[p && p.kind] ? p.kind : this.kindsOn()[0], K = KINDS[k];
      return Object.assign({ no: '', kind: k, name: '', status: 'open', site: '', start: U.today(), end: '', value: 0, gst: India() ? K.gst : U.defaultRate(), sac: India() ? K.sac : '', retention: 0, advance: 0, advRecover: 0, tds: 0, po: '', poDate: '', notes: '', plan: k === 'realestate' ? PLAN : '', rera: '' }, p,
        { kind: k, client: Object.assign({ name: '', phone: '', email: '', address: '', state: '', gstin: '' }, p && p.client), items: (p && p.items) || [], bills: (p && p.bills) || [], costs: (p && p.costs) || [], time: (p && p.time) || [], team: (p && p.team) || [], vos: (p && p.vos) || [], subs: (p && p.subs) || [], units: ((p && p.units) || []).map(u => this.fullUnit(u)) });
    },
    fullUnit(u) { return Object.assign({ id: '', no: '', type: '', floor: '', area: 0, rate: 0, price: 0, status: 'available', bookedOn: '', agreed: 0, agreement: '', stages: [], receipts: [] }, u, { buyer: Object.assign({ name: '', phone: '', email: '', address: '', state: '', gstin: '', pan: '' }, u && u.buyer) }); },
    all() { return Store.list('projects').map(p => this.full(p)); },
    find(id) { const p = Store.find('projects', id); return p ? this.full(p) : null; },
    save(p) { p.updatedAt = Date.now(); return p.id ? Store.update('projects', p) : Store.add('projects', p); },
    nextNo() { let max = 0; Store.all('projects').forEach(p => { const m = /^PRJ-(\d+)$/.exec(p.no || ''); if (m) max = Math.max(max, +m[1]); }); return 'PRJ-' + String(max + 1).padStart(4, '0'); },
    nextBillNo(p) { const pre = KINDS[p.kind].pre; let max = 0; p.bills.forEach(b => { const m = new RegExp('^' + pre + '-(\\d+)$').exec(b.no || ''); if (m) max = Math.max(max, +m[1]); }); return pre + '-' + (max + 1); },
    item(p, id) { return p.items.find(i => i.id === id) || null; },

    // ------------------------------------------------------------ the arithmetic
    // What is done of each item (its quantity on every bill, or on the bills before one), and what is left
    doneQty(p, itemId, before) { let t = 0; for (const b of p.bills) { if (before && b.id === before) break; t += sum((b.lines || []).filter(l => l.itemId === itemId), l => l.qty); } return r2(t * 1000) / 1000; },
    // A bill: the work of its lines, the time it takes in, its extra items; then the tax, and what comes off what is payable
    billCalc(p, b) {
      const lines = (b.lines || []).map(l => { const it = this.item(p, l.itemId); return it && num(l.qty) ? { it, qty: num(l.qty), amount: r2(num(l.qty) * num(it.rate)) } : null; }).filter(Boolean);
      const time = p.time.filter(t => t.billId === b.id), extras = (b.extras || []).filter(x => String(x.desc || '').trim() && num(x.amount));
      // Costs of the project billed on to the client (reimbursable, or cost plus a mark-up): the costs and the subcontractor bills this bill took
      const mk = 1 + num(b.markup) / 100, costs = p.costs.filter(c => c.billId === b.id).map(c => ({ c, desc: c.head + (c.party ? ' - ' + c.party : '') + (c.note ? ': ' + c.note : ''), amount: r2(num(c.amount) * mk) }))
        .concat(p.subs.filter(x => x.billId === b.id).map(x => ({ c: x, sub: true, desc: 'Subcontracted work' + (x.desc ? ': ' + x.desc : '') + ' (' + x.party + ')', amount: r2(num(x.amount) * mk) })));
      const value = r2(sum(lines, l => l.amount) + sum(time, t => num(t.hours) * num(t.rate)) + sum(costs, x => x.amount) + sum(extras, x => x.amount));
      const tax = r2(value * num(p.gst) / 100), tds = r2(value * num(p.tds) / 100), retention = r2(b.retention), advRec = r2(b.advRec);
      return { lines, time, extras, costs, value, tax, total: r2(value + tax), retention, advRec, tds, payable: r2(value + tax - retention - advRec - tds) };
    },
    // A subcontractor's bill: its value, the tax on it, what is held back from them and deducted, what is payable to them
    subCalc(b) { const amount = r2(b.amount), tax = r2(amount * num(b.gst) / 100), retention = r2(b.retention), tds = r2(b.tds); return { amount, tax, total: r2(amount + tax), retention, tds, payable: r2(amount + tax - retention - tds) }; },
    // A unit: the agreed price, what its stages have demanded, what was received
    unitCalc(p, u) {
      const price = r2(num(u.agreed) || num(u.price)), tax = (v) => r2(v * num(p.gst) / 100);
      const stages = (u.stages || []).map(s => { const amount = r2(price * num(s.pct) / 100); return Object.assign({}, s, { amount, tax: tax(amount), total: r2(amount + tax(amount)), demanded: !!s.invoiceNo, overdue: !s.invoiceNo && !!ms(s.due) && ms(s.due) < ms(U.today()) }); });
      const demanded = r2(sum(stages.filter(s => s.demanded), s => s.total)), received = r2(sum(u.receipts, x => x.amount));
      return { price, stages, demanded, received, due: r2(Math.max(0, demanded - received)), advance: r2(Math.max(0, received - demanded)), toDemand: r2(sum(stages.filter(s => !s.demanded), s => s.total)), total: r2(price + tax(price)) };
    },
    calc(p) {
      const bills = p.bills.map(b => Object.assign({ b }, this.billCalc(p, b)));
      const subs = p.subs.map(b => Object.assign({ b }, this.subCalc(b))), subCost = r2(sum(subs, x => x.amount));
      const billed = r2(sum(bills, x => x.value)), costs = r2(sum(p.costs, c => c.amount) + subCost);
      // The contract value: the one typed (or the items that are not variations), revised by the orders approved
      const boq = r2(sum(p.items, i => num(i.qty) * num(i.rate))), base = r2(num(p.value) || sum(p.items.filter(i => !i.vo), i => num(i.qty) * num(i.rate))), voSum = r2(sum(p.vos.filter(v => v.status === 'approved'), v => v.amount)), value = r2(base + voSum);
      const o = { bills, billed, costs, boq, value, base, voSum, subs, subCost, subRetention: r2(sum(subs, x => x.retention)), subPayable: r2(sum(subs, x => x.payable)), toBill: r2(Math.max(0, value - billed)), pct: value > 0 ? Math.min(100, Math.round(billed / value * 100)) : 0, retention: r2(sum(bills, x => x.retention)), advRec: r2(sum(bills, x => x.advRec)), tds: r2(sum(bills, x => x.tds)),
        invoiced: r2(sum(bills.filter(x => x.b.invoiceNo), x => x.value)), unbilledTime: r2(sum(p.time.filter(t => !t.billId), t => num(t.hours) * num(t.rate))), unbilledHours: r2(sum(p.time.filter(t => !t.billId), t => t.hours)), unbilledCosts: r2(sum(p.costs.filter(x => !x.billId), x => x.amount) + sum(p.subs.filter(x => !x.billId), x => x.amount)) };
      o.advLeft = r2(Math.max(0, num(p.advance) - o.advRec)); o.margin = r2(billed - costs);
      if (p.kind === 'realestate') {
        const us = p.units.map(u => Object.assign({ u }, this.unitCalc(p, u))), sold = us.filter(x => ['booked', 'sold'].includes(x.u.status));
        Object.assign(o, { units: us, sold: sold.length, free: us.filter(x => x.u.status === 'available').length, saleValue: r2(sum(sold, x => x.price)), stock: r2(sum(us.filter(x => !['booked', 'sold'].includes(x.u.status)), x => x.price)), demanded: r2(sum(sold, x => x.demanded)), received: r2(sum(sold, x => x.received)), due: r2(sum(sold, x => x.due)), toDemand: r2(sum(sold, x => x.toDemand)) });
        o.billed = r2(sum(sold, x => sum(x.stages.filter(s => s.demanded), s => s.amount))); o.value = r2(sum(us, x => x.price)); o.margin = r2(o.billed - costs); o.pct = o.value > 0 ? Math.round(o.saleValue / o.value * 100) : 0;
      }
      return o;
    },

    // ------------------------------------------------------------ the screen
    screen(p) {
      if (p.id) { const prj = this.find(p.id); if (prj) return this.detail(prj, p); }
      const kinds = this.kindsOn(), all = this.all().filter(x => kinds.includes(x.kind)), re = kinds.includes('realestate');
      const tabs = TABS.filter(t => t[0] !== 'units' || re), tab = tabs.some(t => t[0] === p.tab) ? p.tab : 'overview';
      const body = { overview: () => this.overviewTab(all, kinds), list: () => this.listTab(p, all), billing: () => this.billingTab(all), units: () => this.unitsTab(p, all), reports: () => this.reportsTab(all, kinds) }[tab]();
      const root = App.view(App.header('Projects', '<div class="btnrow" style="margin:0">' + (this.may() ? '<button class="btn sm green" id="pjNew">+ New ' + (kinds.length === 1 ? esc(KINDS[kinds[0]].one.toLowerCase()) : 'project') + '</button>' : '') + '</div>') +
        '<div class="btnrow" style="margin-bottom:12px">' + tabs.map(t => '<button class="btn sm ' + (t[0] === tab ? 'blue' : 'outline') + '" data-tab="' + t[0] + '">' + esc(t[1]) + '</button>').join('') + '</div>' + body.html);
      App.wireBack(root);
      const again = () => App.go('projects', { tab });
      $$('[data-tab]', root).forEach(b => { b.onclick = () => App.go('projects', { tab: b.dataset.tab }); });
      $$('[data-prj]', root).forEach(b => { b.onclick = (e) => { e.preventDefault(); App.go('projects', { id: b.dataset.prj }); }; });
      if ($('#pjNew')) $('#pjNew').onclick = () => this.editProject(null, (s) => App.go('projects', { id: s.id }));
      if (body.wire) body.wire(root, again);
    },
    overviewTab(all, kinds) {
      const cs = all.map(p => ({ p, c: this.calc(p) })), live = cs.filter(x => x.p.status !== 'done');
      const work = cs.filter(x => x.p.kind !== 'realestate'), re = cs.filter(x => x.p.kind === 'realestate');
      const html = (all.length ? '' : '<div class="card white"><div class="bd"><div class="hint" style="margin:0">' + esc(kinds.map(k => ({ construction: 'A construction project keeps the work order, the bill of quantities and the running bills (RA bills) with retention and advance recovery.', realestate: 'A real-estate development keeps its units, the bookings, the payment plan of each buyer and the demands raised on it.', service: 'A services engagement keeps the scope (milestones, a retainer or hourly work), the time worked and the bills.' }[k])).join(' ')) + ' Every bill and demand becomes an invoice with its annexure. Start with <b>+ New</b>.</div></div></div>') +
        '<div class="istats">' + stat('Projects in progress', live.length) + (work.length ? stat('Contract value', money(sum(work, x => x.c.value))) + stat('Billed so far', money(sum(work, x => x.c.billed)), 'ok') + stat('Still to bill', money(sum(work, x => x.c.toBill))) + stat('Retention held by clients', money(sum(work, x => x.c.retention)), sum(work, x => x.c.retention) > 0 ? 'warn' : '') + (sum(work, x => x.c.unbilledTime) > 0 ? stat('Unbilled time', money(sum(work, x => x.c.unbilledTime)), 'warn') : '') : '') +
        (re.length ? stat('Units sold / all', sum(re, x => x.c.sold) + ' / ' + sum(re, x => x.p.units.length)) + stat('Sale value booked', money(sum(re, x => x.c.saleValue)), 'ok') + stat('Received from buyers', money(sum(re, x => x.c.received)), 'ok') + stat('Due from buyers', money(sum(re, x => x.c.due)), sum(re, x => x.c.due) > 0 ? 'bad' : '') + stat('Unsold stock', money(sum(re, x => x.c.stock))) : '') +
        stat('Costs booked', money(sum(cs, x => x.c.costs))) + '</div>' +
        (live.length ? '<div class="section-title">In progress</div>' + this.table(live) : '') +
        this.alerts(cs);
      return { html };
    },
    // What needs doing: bills not invoiced, time not billed, stages overdue, buyers who owe
    alerts(cs) {
      const out = [];
      cs.forEach(({ p, c }) => {
        c.bills.filter(x => !x.b.invoiceNo && x.value > 0).forEach(x => out.push([p, KINDS[p.kind].bill + ' ' + x.b.no + ' of ' + x.b.date + ' is not invoiced', money(x.value)]));
        if (c.unbilledTime > 0) out.push([p, q(c.unbilledHours) + ' hours of work are not billed yet', money(c.unbilledTime)]);
        (c.units || []).forEach(x => { x.stages.filter(s => s.overdue && ['booked', 'sold'].includes(x.u.status)).forEach(s => out.push([p, 'Unit ' + x.u.no + ' (' + x.u.buyer.name + '): "' + s.name + '" fell due on ' + s.due + ' and is not demanded', money(s.total)])); if (x.due > 0.5) out.push([p, 'Unit ' + x.u.no + ' (' + x.u.buyer.name + ') owes on what was demanded', money(x.due)]); });
      });
      return out.length ? '<div class="section-title">To do</div><div class="tablewrap"><table class="list cards" id="pjTodo"><thead><tr><th>Project</th><th>What</th><th class="num">Amount</th></tr></thead><tbody>' + out.slice(0, 40).map(o => '<tr><td data-l="Project"><a href="#" data-prj="' + esc(o[0].id) + '">' + esc(o[0].no) + '</a> ' + esc(o[0].name) + '</td><td class="left" data-l="What">' + esc(o[1]) + '</td><td class="num" data-l="Amount">' + o[2] + '</td></tr>').join('') + '</tbody></table></div>' : '';
    },
    table(cs) {
      return '<div class="tablewrap"><table class="list cards" id="pjList"><thead><tr><th>No</th><th>Project</th><th>Kind</th><th>Client</th><th class="num">Value</th><th class="num">Billed</th><th class="num">To bill</th><th class="num">Costs</th><th class="num">Margin</th><th>Status</th></tr></thead><tbody>' +
        cs.map(({ p, c }) => '<tr data-f="' + esc([p.no, p.name, p.client.name, p.site].join(' ').toLowerCase()) + '"><td data-l="No"><a href="#" data-prj="' + esc(p.id) + '"><b>' + esc(p.no) + '</b></a></td><td data-l="Project"><b>' + esc(p.name) + '</b>' + (p.site ? '<div class="small muted">' + esc(p.site) + '</div>' : '') + '</td><td data-l="Kind">' + esc(KINDS[p.kind].t) + '</td><td data-l="Client">' + esc(p.kind === 'realestate' ? c.sold + ' of ' + p.units.length + ' units sold' : p.client.name || '-') + '</td>' +
          '<td class="num" data-l="Value">' + money(c.value) + '</td><td class="num" data-l="Billed">' + money(c.billed) + '<div class="small muted">' + c.pct + '%' + (p.kind === 'realestate' ? ' sold' : '') + '</div></td><td class="num" data-l="To bill">' + money(p.kind === 'realestate' ? c.toDemand : c.toBill) + '</td><td class="num" data-l="Costs">' + money(c.costs) + '</td><td class="num" data-l="Margin">' + money(c.margin) + '</td><td data-l="Status">' + pill((STATUS.find(s => s[0] === p.status) || STATUS[0])[1], p.status === 'done' ? 'ok' : p.status === 'hold' ? 'warn' : '') + '</td></tr>').join('') + '</tbody></table></div>';
    },
    listTab(p, all) {
      const cs = all.map(x => ({ p: x, c: this.calc(x) }));
      const html = '<div class="btnrow"><input id="pjFind" placeholder="Search by number, name, client or site" style="flex:1;min-width:160px;min-height:34px"><button class="btn sm outline" id="pjXls">Excel</button></div>' + (cs.length ? this.table(cs) : '<div class="empty">No projects yet.</div>');
      return { html, wire: (root) => {
        const f = $('#pjFind', root); f.addEventListener('input', () => { const t = f.value.trim().toLowerCase(); $$('#pjList tbody tr', root).forEach(tr => { tr.style.display = !t || tr.dataset.f.includes(t) ? '' : 'none'; }); });
        $('#pjXls', root).onclick = () => this.registerReport(all, true);
      } };
    },
    billingTab(all) {
      const rows = [];
      all.forEach(p => { if (p.kind === 'realestate') p.units.forEach(u => this.unitCalc(p, u).stages.filter(s => s.demanded).forEach(s => rows.push({ p, date: s.demandedOn || '', no: 'Unit ' + u.no + ': ' + s.name, party: u.buyer.name, value: s.amount, tax: s.tax, payable: s.total, inv: s.invoiceNo })));
        else p.bills.forEach(b => { const c = this.billCalc(p, b); rows.push({ p, date: b.date, no: b.no, party: p.client.name, value: c.value, tax: c.tax, payable: c.payable, inv: b.invoiceNo || '' }); }); });
      rows.sort((a, b) => ms(b.date) - ms(a.date));
      const html = rows.length ? '<div class="tablewrap"><table class="list cards" id="pjBills"><thead><tr><th>Date</th><th>Project</th><th>Bill / demand</th><th>Client / buyer</th><th class="num">Value</th><th class="num">Tax</th><th class="num">Net payable</th><th>Invoice</th></tr></thead><tbody>' +
        rows.map(r => '<tr><td data-l="Date">' + esc(r.date) + '</td><td data-l="Project"><a href="#" data-prj="' + esc(r.p.id) + '">' + esc(r.p.no) + '</a> ' + esc(r.p.name) + '</td><td data-l="Bill">' + esc(r.no) + '</td><td data-l="Client">' + esc(r.party || '-') + '</td><td class="num" data-l="Value">' + money(r.value) + '</td><td class="num" data-l="Tax">' + money(r.tax) + '</td><td class="num" data-l="Net payable">' + money(r.payable) + '</td><td data-l="Invoice">' + (r.inv ? U.noLink(r.inv) : pill('Not invoiced', 'warn')) + '</td></tr>').join('') + '</tbody></table></div>'
        : '<div class="empty">No bills or demands yet: they are raised inside a project.</div>';
      return { html };
    },
    unitsTab(p, all) {
      const rows = []; all.filter(x => x.kind === 'realestate').forEach(x => x.units.forEach(u => rows.push({ p: x, u, c: this.unitCalc(x, u) })));
      const html = rows.length ? '<div class="btnrow"><input id="puFind" placeholder="Search by unit, type, buyer or project" style="flex:1;min-width:160px;min-height:34px"></div><div class="tablewrap"><table class="list cards" id="puList"><thead><tr><th>Project</th><th>Unit</th><th>Type</th><th class="num">Area</th><th class="num">Price</th><th>Status</th><th>Buyer</th><th class="num">Demanded</th><th class="num">Received</th><th class="num">Due</th></tr></thead><tbody>' +
        rows.map(r => '<tr data-f="' + esc([r.p.name, r.u.no, r.u.type, r.u.buyer.name, r.u.buyer.phone].join(' ').toLowerCase()) + '"><td data-l="Project"><a href="#" data-prj="' + esc(r.p.id) + '">' + esc(r.p.no) + '</a> ' + esc(r.p.name) + '</td><td data-l="Unit"><b>' + esc(r.u.no) + '</b>' + (r.u.floor ? '<div class="small muted">Floor ' + esc(r.u.floor) + '</div>' : '') + '</td><td data-l="Type">' + esc(r.u.type || '-') + '</td><td class="num" data-l="Area">' + (num(r.u.area) ? q(r.u.area) : '-') + '</td><td class="num" data-l="Price">' + money(r.c.price) + '</td><td data-l="Status">' + pill(UNIT_STATUS[r.u.status] || r.u.status, r.u.status === 'available' ? '' : r.u.status === 'hold' ? 'warn' : 'ok') + '</td><td data-l="Buyer">' + esc(r.u.buyer.name || '-') + '</td><td class="num" data-l="Demanded">' + money(r.c.demanded) + '</td><td class="num" data-l="Received">' + money(r.c.received) + '</td><td class="num" data-l="Due">' + (r.c.due > 0.5 ? '<b class="red">' + money(r.c.due) + '</b>' : money(0)) + '</td></tr>').join('') + '</tbody></table></div>'
        : '<div class="empty">No units yet: add them inside a real-estate project.</div>';
      return { html, wire: (root) => { const f = $('#puFind', root); if (f) f.addEventListener('input', () => { const t = f.value.trim().toLowerCase(); $$('#puList tbody tr', root).forEach(tr => { tr.style.display = !t || tr.dataset.f.includes(t) ? '' : 'none'; }); }); } };
    },
    reportsTab(all, kinds) {
      const work = kinds.some(k => k !== 'realestate'), re = kinds.includes('realestate');
      const card = (id, t, d) => '<div class="card white" style="margin-bottom:10px"><div class="bd" style="display:flex;gap:12px;align-items:center;flex-wrap:wrap"><div style="flex:1;min-width:220px"><b>' + esc(t) + '</b><div class="small muted">' + esc(d) + '</div></div><button class="btn sm blue" data-rep="' + id + '" data-how="pdf">PDF</button><button class="btn sm green" data-rep="' + id + '" data-how="xls">Excel</button></div></div>';
      const html = card('register', 'Project register', 'Every project: value, billed, still to bill, costs and margin') +
        (work ? card('wip', 'Work done and work left', 'Item by item: the quantity of the contract, what is billed and what is left, with their values') + card('retention', 'Retention and advances', 'Bill by bill: retention held back, mobilisation advance recovered, TDS deducted, and what is still with the client') + card('time', 'Time not billed', 'The hours worked on services engagements that no bill has taken yet') : '') +
        (re ? card('stock', 'Stock of units', 'Every unit with its type, area, price and status') + card('sales', 'Sales register', 'The units booked and sold: buyer, date, agreed price, demanded, received, due') + card('dues', 'Demands due and to come', 'Stage by stage for every booked unit: what is demanded, what has fallen due, what is still to come') : '') +
        card('subs', 'Subcontractor register', 'Every subcontractor bill: value, tax, retention held, TDS, net payable') + card('vos', 'Variation and escalation orders', 'Every order with its amount and whether it is approved') + card('costs', 'Project costs', 'Every cost booked against a project, by head');
      return { html, wire: (root) => { $$('[data-rep]', root).forEach(b => { b.onclick = () => this.report(b.dataset.rep, all, b.dataset.how === 'xls'); }); } };
    },
    out(title, sub, heads, rows, right, xls, total) { if (!rows.length) { UI.toast('Nothing to show in this report yet'); return; } if (xls) UI.xls(title.replace(/\s+/g, '_'), heads, total ? rows.concat([total]) : rows); else UI.pdf(title, sub, heads, rows, { right, total }); },
    registerReport(all, xls) {
      const cs = all.map(p => ({ p, c: this.calc(p) }));
      this.out('Project Register', U.today(), ['No', 'Project', 'Kind', 'Client', 'Start', 'Value', 'Billed', 'To bill', 'Costs', 'Margin', 'Status'], cs.map(({ p, c }) => [p.no, p.name, KINDS[p.kind].t, p.kind === 'realestate' ? c.sold + '/' + p.units.length + ' units' : p.client.name, p.start, n2(c.value), n2(c.billed), n2(p.kind === 'realestate' ? c.toDemand : c.toBill), n2(c.costs), n2(c.margin), (STATUS.find(s => s[0] === p.status) || STATUS[0])[1]]), [5, 6, 7, 8, 9], xls,
        ['', 'Total', '', '', '', n2(sum(cs, x => x.c.value)), n2(sum(cs, x => x.c.billed)), n2(sum(cs, x => x.p.kind === 'realestate' ? x.c.toDemand : x.c.toBill)), n2(sum(cs, x => x.c.costs)), n2(sum(cs, x => x.c.margin)), '']);
    },
    report(id, all, xls) {
      const work = all.filter(p => p.kind !== 'realestate'), re = all.filter(p => p.kind === 'realestate'), rows = [];
      if (id === 'register') return this.registerReport(all, xls);
      if (id === 'wip') { work.forEach(p => p.items.forEach(i => { const d = this.doneQty(p, i.id); rows.push([p.no, p.name, i.code || '', i.desc, i.unit, q(i.qty), n2(i.rate), n2(num(i.qty) * num(i.rate)), q(d), n2(d * num(i.rate)), q(Math.max(0, num(i.qty) - d)), n2(Math.max(0, num(i.qty) - d) * num(i.rate))]); })); return this.out('Work Done and Work Left', U.today(), ['Project', 'Name', 'Code', 'Item', 'Unit', 'Contract qty', 'Rate', 'Contract value', 'Billed qty', 'Billed value', 'Balance qty', 'Balance value'], rows, [5, 6, 7, 8, 9, 10, 11], xls); }
      if (id === 'retention') { work.forEach(p => { const c = this.calc(p); c.bills.forEach(x => rows.push([p.no, p.name, x.b.no, x.b.date, n2(x.value), n2(x.retention), n2(x.advRec), n2(x.tds), n2(x.payable), x.b.invoiceNo || ''])); if (c.bills.length) rows.push([p.no, 'Held by the client: retention ' + n2(c.retention) + ', advance still to recover ' + n2(c.advLeft), '', '', '', '', '', '', '', '']); }); return this.out('Retention and Advances', U.today(), ['Project', 'Name', 'Bill', 'Date', 'Value', 'Retention', 'Advance recovered', 'TDS', 'Net payable', 'Invoice'], rows, [4, 5, 6, 7, 8], xls); }
      if (id === 'time') { work.forEach(p => p.time.filter(t => !t.billId).forEach(t => rows.push([p.no, p.name, p.client.name, t.date, t.who || '', t.desc || '', q(t.hours), n2(t.rate), n2(num(t.hours) * num(t.rate))]))); return this.out('Time Not Billed', U.today(), ['Project', 'Name', 'Client', 'Date', 'Who', 'Work', 'Hours', 'Rate', 'Amount'], rows, [6, 7, 8], xls); }
      if (id === 'stock') { re.forEach(p => p.units.forEach(u => rows.push([p.no, p.name, u.no, u.type, u.floor, q(u.area), n2(u.rate), n2(num(u.agreed) || num(u.price)), UNIT_STATUS[u.status] || u.status, u.buyer.name]))); return this.out('Stock of Units', U.today(), ['Project', 'Name', 'Unit', 'Type', 'Floor', 'Area', 'Rate', 'Price', 'Status', 'Buyer'], rows, [5, 6, 7], xls); }
      if (id === 'sales') { re.forEach(p => p.units.filter(u => ['booked', 'sold'].includes(u.status)).forEach(u => { const c = this.unitCalc(p, u); rows.push([p.no, p.name, u.no, u.type, u.buyer.name, u.buyer.phone, u.bookedOn, n2(c.price), n2(c.demanded), n2(c.received), n2(c.due), n2(c.toDemand)]); })); return this.out('Sales Register', U.today(), ['Project', 'Name', 'Unit', 'Type', 'Buyer', 'Phone', 'Booked on', 'Agreed price', 'Demanded', 'Received', 'Due', 'Still to demand'], rows, [7, 8, 9, 10, 11], xls); }
      if (id === 'dues') { re.forEach(p => p.units.filter(u => ['booked', 'sold'].includes(u.status)).forEach(u => this.unitCalc(p, u).stages.forEach(s => rows.push([p.no, u.no, u.buyer.name, s.name, s.pct + '%', s.due || '', n2(s.amount), n2(s.tax), n2(s.total), s.demanded ? 'Demanded' + (s.invoiceNo ? ' (' + s.invoiceNo + ')' : '') : s.overdue ? 'Fallen due' : 'To come'])))); return this.out('Demands Due and To Come', U.today(), ['Project', 'Unit', 'Buyer', 'Stage', '% of price', 'Due on', 'Amount', 'Tax', 'Total', 'State'], rows, [6, 7, 8], xls); }
      if (id === 'subs') { all.forEach(p => p.subs.forEach(b => { const c = this.subCalc(b); rows.push([p.no, p.name, b.date, b.party, b.billNo || '', b.desc || '', n2(c.amount), n2(c.tax), n2(c.retention), n2(c.tds), n2(c.payable), b.purchaseNo || '']); })); return this.out('Subcontractor Register', U.today(), ['Project', 'Name', 'Date', 'Subcontractor', 'Bill', 'Work', 'Value', 'Tax', 'Retention held', 'TDS', 'Net payable', 'Purchase'], rows, [6, 7, 8, 9, 10], xls); }
      if (id === 'vos') { all.forEach(p => p.vos.forEach(v => rows.push([p.no, p.name, v.no, v.date, v.kind, v.desc, v.ref || '', n2(v.amount), v.status[0].toUpperCase() + v.status.slice(1), v.decidedBy || '']))); return this.out('Variation and Escalation Orders', U.today(), ['Project', 'Name', 'Order', 'Date', 'Kind', 'What changes', 'Reference', 'Amount', 'State', 'Decided by'], rows, [7], xls); }
      if (id === 'costs') { all.forEach(p => p.costs.forEach(c => rows.push([p.no, p.name, c.date, c.head, c.party || '', c.note || '', n2(c.amount)]))); return this.out('Project Costs', U.today(), ['Project', 'Name', 'Date', 'Head', 'Paid to', 'Note', 'Amount'], rows, [6], xls, ['', 'Total', '', '', '', '', n2(sum(all, p => sum(p.costs, c => c.amount)))]); }
    },

    // ------------------------------------------------------------ a project
    detail(p, params) {
      const K = KINDS[p.kind], c = this.calc(p), w = this.may(), re = p.kind === 'realestate', svc = p.kind === 'service', inv = Companies.mayWrite('invoices');
      const act = (attr, id, ic, tip, cls) => UI.ibtn(ic, tip, 'data-' + attr + '="' + esc(id) + '"', cls || '');
      const head = '<div class="card white"><div class="bd"><div class="grid3">' +
        [['Kind', K.t], [re ? 'Site' : 'Client', re ? p.site || '-' : (p.client.name || '-') + (p.client.gstin ? ' · ' + p.client.gstin : '')], [re ? (India() ? 'RERA number' : 'Registration') : 'Site / place of work', re ? p.rera || '-' : p.site || '-'], ['Start', p.start + (p.end ? ' to ' + p.end : '')], [re ? 'Payment plan' : 'Work order / PO', re ? parsePlan(p.plan).length + ' stages' : (p.po || '-') + (p.poDate ? ' of ' + p.poDate : '')], ['Tax', num(p.gst) + '%' + (p.sac ? ' · ' + (India() ? 'SAC ' : '') + p.sac : '')]]
          .concat(re ? [] : [['Retention', num(p.retention) ? num(p.retention) + '% of each bill' : 'None'], ['Mobilisation advance', num(p.advance) ? money(p.advance) + ', recovered at ' + num(p.advRecover) + '% of each bill' : 'None'], ['TDS by the client', num(p.tds) ? num(p.tds) + '%' : 'None']])
          .map(x => '<div class="kv"><span class="small muted">' + esc(x[0]) + '</span><br><b>' + esc(x[1]) + '</b></div>').join('') + '</div>' + (p.notes ? '<div class="hint" style="margin:10px 0 0">' + esc(p.notes) + '</div>' : '') + '</div></div>';
      const stats = '<div class="istats">' + (re ? stat('Units', p.units.length) + stat('Sold', c.sold, 'ok') + stat('Available', c.free) + stat('Sale value booked', money(c.saleValue), 'ok') + stat('Demanded', money(c.demanded)) + stat('Received', money(c.received), 'ok') + stat('Due from buyers', money(c.due), c.due > 0.5 ? 'bad' : '')
        : stat(c.voSum ? 'Contract value (revised)' : 'Contract value', money(c.value) + (c.voSum ? '<div class="small muted">' + money(c.base) + (c.voSum < 0 ? ' - ' : ' + ') + money(Math.abs(c.voSum)) + '</div>' : '')) + stat('Billed', money(c.billed) + ' (' + c.pct + '%)', 'ok') + stat('Still to bill', money(c.toBill)) + (c.retention ? stat('Retention held', money(c.retention), 'warn') : '') + (num(p.advance) ? stat('Advance to recover', money(c.advLeft)) : '') + (svc && c.unbilledTime ? stat('Unbilled time', money(c.unbilledTime), 'warn') : '')) + stat('Costs', money(c.costs)) + stat('Margin', money(c.margin), c.margin < 0 ? 'bad' : '') + '</div>';
      // -- the items: BOQ, or the scope of an engagement
      const items = re ? '' : '<div class="card white"><div class="hd">' + esc(K.items) + '<span class="inline">' + (w ? '<button class="btn sm green" id="pjItem">+ ' + esc(K.item) + '</button>' : '') + '</span></div><div class="bd">' +
        (p.items.length ? '<div class="tablewrap"><table class="list cards" id="pjItems"><thead><tr><th>Code</th><th>' + esc(svc ? 'Milestone / work' : 'Description') + '</th><th>Unit</th><th class="num">Qty</th><th class="num">Rate</th><th class="num">Value</th><th class="num">Billed</th><th class="num">Left</th><th></th></tr></thead><tbody>' +
          p.items.map(i => { const d = this.doneQty(p, i.id), left = Math.max(0, r2((num(i.qty) - d) * 1000) / 1000); return '<tr><td data-l="Code">' + esc(i.code || '') + '</td><td class="left" data-l="Description"><b>' + esc(i.desc) + '</b>' + (i.due ? '<div class="small muted">Due ' + esc(i.due) + '</div>' : '') + '</td><td data-l="Unit">' + esc(i.unit) + '</td><td class="num" data-l="Qty">' + q(i.qty) + '</td><td class="num" data-l="Rate">' + money(i.rate) + '</td><td class="num" data-l="Value">' + money(num(i.qty) * num(i.rate)) + '</td><td class="num" data-l="Billed">' + q(d) + '<div class="small muted">' + money(d * num(i.rate)) + '</div></td><td class="num" data-l="Left">' + (left ? q(left) : pill('Done', 'ok')) + '</td><td class="actions">' + (w ? act('iedit', i.id, 'edit', 'Edit') + (d ? '' : act('idel', i.id, 'trash', 'Remove', 'danger')) : '') + '</td></tr>'; }).join('') +
          '<tr class="total"><td></td><td class="left"><b>Total</b></td><td></td><td></td><td></td><td class="num"><b>' + money(c.boq) + '</b></td><td class="num"><b>' + money(sum(p.items, i => this.doneQty(p, i.id) * num(i.rate))) + '</b></td><td></td><td></td></tr></tbody></table></div>'
          : '<div class="empty">' + esc(svc ? 'Add the scope: a milestone with its fee (unit LS, quantity 1), a retainer (unit MON, the months, the fee a month), or a rate by the hour.' : 'Add the items of the work order: description, unit, quantity and rate.') + '</div>') + '</div></div>';
      // -- time worked (services)
      const time = re ? '' : '<div class="card white"><div class="hd">Manpower and time<span class="inline">' + (w ? '<button class="btn sm green" id="pjTime">+ ' + (svc ? 'Time' : 'Manpower') + '</button>' : '') + '</span></div><div class="bd">' +
        (p.time.length ? '<div class="tablewrap"><table class="list cards" id="pjTimes"><thead><tr><th>Date</th><th>Who</th><th>Work</th><th class="num">Hours</th><th class="num">Rate</th><th class="num">Amount</th><th>Bill</th><th></th></tr></thead><tbody>' +
          p.time.slice().sort((a, b) => ms(b.date) - ms(a.date)).map(t => { const b = p.bills.find(x => x.id === t.billId); return '<tr><td data-l="Date">' + esc(t.date) + '</td><td data-l="Who">' + esc(t.who || '-') + '</td><td class="left" data-l="Work">' + esc(t.desc || '') + '</td><td class="num" data-l="Hours">' + q(t.hours) + ' ' + (t.unit === 'DAY' ? 'days' : 'h') + '</td><td class="num" data-l="Rate">' + money(t.rate) + '</td><td class="num" data-l="Amount">' + money(num(t.hours) * num(t.rate)) + '</td><td data-l="Bill">' + (b ? esc(b.no) : pill('Not billed', 'warn')) + '</td><td class="actions">' + (w && !b ? act('tdel', t.id, 'trash', 'Remove', 'danger') : '') + '</td></tr>'; }).join('') + '</tbody></table></div>'
          : '<div class="empty">' + (svc ? 'Hours worked by the hour go here' : 'People deployed on the project by the day or the hour go here (masons, helpers, an engineer, a machine with its operator)') + '; the next bill takes what is not billed yet.</div>') + '</div></div>';
      // -- the team of an IT engagement: its SDLC members (shown to an IT company, and wherever a team was kept)
      const hoursOf = (name) => sum(p.time.filter(t => String(t.who || '').trim().toLowerCase() === String(name).trim().toLowerCase()), t => t.unit === 'DAY' ? num(t.hours) * 8 : t.hours);
      const team = !svc || !(this.itCo() || p.team.length) ? '' : '<div class="card white"><div class="hd">Project team: SDLC members<span class="inline">' + (w ? '<button class="btn sm green" id="pjMember">+ Member</button>' : '') + '</span></div><div class="bd">' +
        (p.team.length ? '<div class="tablewrap"><table class="list cards" id="pjTeam"><thead><tr><th>Member</th><th>SDLC role</th><th>On the project from</th><th class="num">Allocation</th><th class="num">Rate an hour</th><th class="num">Hours logged</th><th></th></tr></thead><tbody>' +
          p.team.map(m => '<tr><td data-l="Member"><b>' + esc(m.name) + '</b>' + (m.code ? ' <span class="small muted">' + esc(m.code) + '</span>' : '') + '</td><td data-l="SDLC role">' + esc(m.role || '-') + '</td><td data-l="From">' + esc(m.from || '-') + '</td><td class="num" data-l="Allocation">' + (num(m.alloc) ? q(m.alloc) + '%' : '-') + '</td><td class="num" data-l="Rate">' + (num(m.rate) ? money(m.rate) : '-') + '</td><td class="num" data-l="Hours">' + q(hoursOf(m.name)) + '</td><td class="actions">' + (w ? act('medit', m.id, 'edit', 'Edit') + act('mdel', m.id, 'trash', 'Take off the project', 'danger') : '') + '</td></tr>').join('') + '</tbody></table></div>' +
            '<div class="hint" style="margin-top:8px">By role: ' + esc(Array.from(new Set(p.team.map(m => m.role || 'No role'))).map(r => r + ' ' + p.team.filter(m => (m.role || 'No role') === r).length).join(' · ')) + '. + Time offers these members and takes the rate of the one chosen.</div>'
          : '<div class="empty">Who works on this project and as what: project manager, business analyst, architect, developers, testers, DevOps. Pick them from HR &gt; Employees or type a name.</div>') + '</div></div>';
      // -- the bills
      const bills = re ? '' : '<div class="card white"><div class="hd">' + esc(K.bill) + 's<span class="inline">' + (w ? '<button class="btn sm green" id="pjBill">+ ' + esc(K.bill) + '</button>' : '') + '</span></div><div class="bd">' +
        (c.bills.length ? '<div class="tablewrap"><table class="list cards" id="pjBillList"><thead><tr><th>No</th><th>Date</th><th class="num">Value</th><th class="num">Tax</th><th class="num">Retention</th><th class="num">Advance recovered</th><th class="num">TDS</th><th class="num">Net payable</th><th>Invoice</th><th></th></tr></thead><tbody>' +
          c.bills.map(x => '<tr><td data-l="No"><b>' + esc(x.b.no) + '</b>' + (x.b.from ? '<div class="small muted">' + esc(x.b.from) + ' to ' + esc(x.b.to || x.b.date) + '</div>' : '') + '</td><td data-l="Date">' + esc(x.b.date) + '</td><td class="num" data-l="Value">' + money(x.value) + '</td><td class="num" data-l="Tax">' + money(x.tax) + '</td><td class="num" data-l="Retention">' + money(x.retention) + '</td><td class="num" data-l="Advance recovered">' + money(x.advRec) + '</td><td class="num" data-l="TDS">' + money(x.tds) + '</td><td class="num" data-l="Net payable"><b>' + money(x.payable) + '</b></td><td data-l="Invoice">' + (x.b.invoiceNo ? U.noLink(x.b.invoiceNo) : pill('Not invoiced', 'warn')) + '</td>' +
            '<td class="actions">' + act('bprint', x.b.id, 'printer', 'Print the abstract of this bill') + (x.b.invoiceNo ? '' : (inv && x.value > 0 ? act('binv', x.b.id, 'file', 'Make invoice', 'primary') : '') + (w ? act('bedit', x.b.id, 'edit', 'Edit') + act('bdel', x.b.id, 'trash', 'Delete', 'danger') : '')) + '</td></tr>').join('') + '</tbody></table></div>'
          : '<div class="empty">' + esc(svc ? 'A bill takes the milestones reached, the months of a retainer and the time not billed yet.' : 'An RA bill takes the quantities done in a period; retention, advance recovery and TDS come off what is payable.') + '</div>') + '</div></div>';
      // -- variation, escalation and extra-work orders
      const VOK = { proposed: ['Proposed', 'warn'], approved: ['Approved', 'ok'], rejected: ['Rejected', 'bad'] };
      const vos = re ? '' : '<div class="card white"><div class="hd">Variation and escalation orders<span class="inline">' + (w ? '<button class="btn sm green" id="pjVo">+ Order</button>' : '') + '</span></div><div class="bd">' +
        (p.vos.length ? '<div class="tablewrap"><table class="list cards" id="pjVos"><thead><tr><th>No</th><th>Date</th><th>Kind</th><th>What changes</th><th>Reference</th><th class="num">Amount</th><th>State</th><th></th></tr></thead><tbody>' +
          p.vos.map(v => { const it = p.items.find(i => i.vo === v.id), billed = it ? this.doneQty(p, it.id) : 0; return '<tr><td data-l="No"><b>' + esc(v.no) + '</b></td><td data-l="Date">' + esc(v.date) + '</td><td data-l="Kind">' + esc(v.kind) + '</td><td class="left" data-l="What changes">' + esc(v.desc) + '</td><td data-l="Reference">' + esc(v.ref || '-') + '</td><td class="num" data-l="Amount">' + money(v.amount) + '</td><td data-l="State">' + pill(VOK[v.status][0], VOK[v.status][1]) + (billed ? '<div class="small muted">billed ' + money(billed * num(it.rate)) + '</div>' : '') + '</td>' +
            '<td class="actions">' + (w ? (v.status === 'proposed' ? act('vok', v.id, 'star', 'Approve: the contract value is revised and the order can be billed', 'primary') + act('vno', v.id, 'lock', 'Reject') : '') + (billed ? '' : act('vdel', v.id, 'trash', 'Remove', 'danger')) : '') + '</td></tr>'; }).join('') +
          '<tr class="total"><td></td><td></td><td></td><td class="left"><b>Approved</b></td><td></td><td class="num"><b>' + money(c.voSum) + '</b></td><td></td><td></td></tr></tbody></table></div>'
          : '<div class="empty">Extra work the client orders, quantities that grow, an escalation of rates, work that is dropped: an order is proposed, and once approved it revises the contract value and can be billed.</div>') + '</div></div>';
      // -- the bills of subcontractors
      const subs = '<div class="card white"><div class="hd">Subcontractors<span class="inline">' + (w ? '<button class="btn sm green" id="pjSub">+ Subcontractor bill</button>' : '') + '</span></div><div class="bd">' +
        (c.subs.length ? '<div class="tablewrap"><table class="list cards" id="pjSubs"><thead><tr><th>Date</th><th>Subcontractor</th><th>Bill</th><th>Work</th><th class="num">Value</th><th class="num">Tax</th><th class="num">Retention held</th><th class="num">TDS</th><th class="num">Net payable</th><th>In the books</th><th></th></tr></thead><tbody>' +
          c.subs.slice().sort((a, b) => ms(b.b.date) - ms(a.b.date)).map(x => '<tr><td data-l="Date">' + esc(x.b.date) + '</td><td data-l="Subcontractor"><b>' + esc(x.b.party) + '</b></td><td data-l="Bill">' + esc(x.b.billNo || '-') + '</td><td class="left" data-l="Work">' + esc(x.b.desc || '') + '</td><td class="num" data-l="Value">' + money(x.amount) + '</td><td class="num" data-l="Tax">' + money(x.tax) + '</td><td class="num" data-l="Retention held">' + money(x.retention) + '</td><td class="num" data-l="TDS">' + money(x.tds) + '</td><td class="num" data-l="Net payable"><b>' + money(x.payable) + '</b></td><td data-l="In the books">' + (x.b.purchaseNo ? U.noLink(x.b.purchaseNo) : '<span class="muted">-</span>') + '</td><td class="actions">' + (w ? act('sdel', x.b.id, 'trash', 'Remove', 'danger') : '') + '</td></tr>').join('') +
          '<tr class="total"><td></td><td class="left"><b>Total</b></td><td></td><td></td><td class="num"><b>' + money(c.subCost) + '</b></td><td></td><td class="num"><b>' + money(c.subRetention) + '</b></td><td></td><td class="num"><b>' + money(c.subPayable) + '</b></td><td></td><td></td></tr></tbody></table></div>'
          : '<div class="empty">The bills of the subcontractors who work on this project: what is held back from each as retention, the TDS deducted and what is payable. Their value counts in the costs of the project.</div>') + '</div></div>';
      // -- the units of a development
      const units = !re ? '' : '<div class="card white"><div class="hd">Units<span class="inline">' + (w ? '<button class="btn sm green" id="pjUnit">+ Unit</button><button class="btn sm outline" id="pjUnits">+ Several</button>' : '') + '</span></div><div class="bd">' +
        (c.units.length ? '<div class="tablewrap"><table class="list cards" id="pjUnitList"><thead><tr><th>Unit</th><th>Type</th><th class="num">Area</th><th class="num">Price</th><th>Status</th><th>Buyer</th><th class="num">Demanded</th><th class="num">Received</th><th class="num">Due</th><th></th></tr></thead><tbody>' +
          c.units.map(x => { const u = x.u, sold = ['booked', 'sold'].includes(u.status), next = x.stages.find(s => !s.demanded);
            return '<tr><td data-l="Unit"><b>' + esc(u.no) + '</b>' + (u.floor ? '<div class="small muted">Floor ' + esc(u.floor) + '</div>' : '') + '</td><td data-l="Type">' + esc(u.type || '-') + '</td><td class="num" data-l="Area">' + (num(u.area) ? q(u.area) : '-') + '</td><td class="num" data-l="Price">' + money(x.price) + '</td><td data-l="Status">' + pill(UNIT_STATUS[u.status] || u.status, u.status === 'available' ? '' : u.status === 'hold' ? 'warn' : 'ok') + '</td><td data-l="Buyer">' + (sold ? '<b>' + esc(u.buyer.name) + '</b><div class="small muted">' + esc(u.buyer.phone) + (next ? ' · next: ' + esc(next.name) : '') + '</div>' : '-') + '</td><td class="num" data-l="Demanded">' + money(x.demanded) + '</td><td class="num" data-l="Received">' + money(x.received) + '</td><td class="num" data-l="Due">' + (x.due > 0.5 ? '<b class="red">' + money(x.due) + '</b>' : money(0)) + '</td>' +
              '<td class="actions">' + (sold ? act('uopen', u.id, 'file', 'Schedule, demands and receipts', 'primary') + act('ustmt', u.id, 'printer', 'Statement of account') : w ? act('ubook', u.id, 'user', 'Book this unit for a buyer', 'primary') : '') + (w ? act('uedit', u.id, 'edit', 'Edit the unit') + (sold || u.receipts.length ? '' : act('udel', u.id, 'trash', 'Remove', 'danger')) : '') + '</td></tr>'; }).join('') + '</tbody></table></div>'
          : '<div class="empty">Add the flats, villas, plots or shops of the development with their area and price.</div>') + '</div></div>';
      // -- costs
      const costs = '<div class="card white"><div class="hd">Costs<span class="inline">' + (w ? '<button class="btn sm green" id="pjCost">+ Cost</button>' : '') + '</span></div><div class="bd">' +
        (p.costs.length ? '<div class="tablewrap"><table class="list cards" id="pjCosts"><thead><tr><th>Date</th><th>Head</th><th>Paid to</th><th>Note</th><th class="num">Amount</th><th></th></tr></thead><tbody>' + p.costs.slice().sort((a, b) => ms(b.date) - ms(a.date)).map(x => '<tr><td data-l="Date">' + esc(x.date) + '</td><td data-l="Head">' + esc(x.head) + '</td><td data-l="Paid to">' + esc(x.party || '-') + '</td><td class="left" data-l="Note">' + esc(x.note || '') + (x.expenseNo ? ' <span class="small muted">(' + esc(x.expenseNo) + ' in Expenses)</span>' : '') + (x.billId ? ' <span class="pill ok">billed in ' + esc((p.bills.find(k => k.id === x.billId) || {}).no || 'a bill') + '</span>' : '') + '</td><td class="num" data-l="Amount">' + money(x.amount) + '</td><td class="actions">' + (w ? act('cdel', x.id, 'trash', 'Remove', 'danger') : '') + '</td></tr>').join('') +
          '<tr class="total"><td></td><td class="left"><b>Total</b>' + (c.subCost ? ' <span class="small muted">with ' + money(c.subCost) + ' of subcontractor bills: ' + money(c.costs) + '</span>' : '') + '</td><td></td><td></td><td class="num"><b>' + money(sum(p.costs, x => x.amount)) + '</b></td><td></td></tr></tbody></table></div><div class="hint" style="margin-top:8px">By head: ' + esc(COST_HEADS.map(h => [h, sum(p.costs.filter(x => x.head === h), x => x.amount)]).filter(x => x[1]).map(x => x[0] + ' ' + n2(x[1])).join(' · ')) + '</div>'
          : '<div class="empty">Material, labour and other costs of this project: they give its margin. A cost can be entered in the books as an expense in the same step; a purchase bill with its own tax is entered under Purchases.</div>') + '</div></div>';
      const root = App.view(App.header(p.no + ' · ' + p.name, '<div class="btnrow" style="margin:0"><button class="btn sm outline" id="pjBack">All projects</button>' + (re ? '' : '<button class="btn sm blue" id="pjWo" title="The work order in words: the parties, the scope, the value, the terms of payment, with the schedule of items">' + (svc ? 'Engagement letter' : 'Work order') + '</button>') + '<button class="btn sm blue" id="pjStatus" title="Where the project stands, in words and figures">Status report</button>' + (w ? '<button class="btn sm outline" id="pjEdit">Edit</button><button class="btn sm red outline" id="pjDel">Delete</button>' : '') + '</div>') + head + stats + items + vos + team + time + bills + units + subs + costs);
      App.wireBack(root);
      const again = () => App.go('projects', { id: p.id });
      const on = (attr, fn) => $$('[data-' + attr + ']', root).forEach(b => { b.onclick = (e) => { e.preventDefault(); fn(b.dataset[attr]); }; });
      $('#pjBack').onclick = () => App.go('projects', { tab: 'list' });
      if ($('#pjWo')) $('#pjWo').onclick = () => this.printWorkOrder(p); $('#pjStatus').onclick = () => this.printStatus(p);
      if ($('#pjEdit')) $('#pjEdit').onclick = () => this.editProject(p, again);
      if ($('#pjDel')) $('#pjDel').onclick = () => { if (p.bills.some(b => b.invoiceNo) || p.units.some(u => u.stages.some(s => s.invoiceNo) || u.receipts.length)) { UI.toast(p.no + ' has invoices or receipts: mark it Completed instead of deleting it', 6000); return; } UI.confirm('Delete Project', 'Delete ' + p.no + ' ' + p.name + ' with its items, bills and costs?', () => { Store.delete('projects', p.id); App.go('projects', { tab: 'list' }); }, 'Delete'); };
      if ($('#pjItem')) $('#pjItem').onclick = () => this.editItem(p, null, again);
      if ($('#pjBill')) $('#pjBill').onclick = () => this.editBill(p, null, again);
      if ($('#pjTime')) $('#pjTime').onclick = () => this.addTime(p, again);
      if ($('#pjMember')) $('#pjMember').onclick = () => this.editMember(p, null, again);
      on('medit', (id) => this.editMember(p, p.team.find(m => m.id === id), again));
      on('mdel', (id) => drop('team', id, 'member of the team'));
      if ($('#pjCost')) $('#pjCost').onclick = () => this.addCost(p, again);
      if ($('#pjUnit')) $('#pjUnit').onclick = () => this.editUnit(p, null, again);
      if ($('#pjUnits')) $('#pjUnits').onclick = () => this.addUnits(p, again);
      const drop = (list, id, what) => UI.confirm('Remove', 'Remove this ' + what + '?', () => { p[list] = p[list].filter(x => x.id !== id); this.save(p); again(); }, 'Remove');
      on('iedit', (id) => this.editItem(p, this.item(p, id), again)); on('idel', (id) => drop('items', id, K.item.toLowerCase()));
      on('tdel', (id) => drop('time', id, 'time entry'));
      on('cdel', (id) => { const x = p.costs.find(k => k.id === id); if (!x) return; if (x.expenseId && U.lockStop(x.date)) return; UI.confirm('Remove', 'Remove this cost' + (x.expenseNo ? ' and its expense ' + x.expenseNo + ' in the books' : '') + '?', () => { if (x.expenseId && Store.find('expenses', x.expenseId)) Store.delete('expenses', x.expenseId); p.costs = p.costs.filter(k => k.id !== id); this.save(p); again(); }, 'Remove'); });
      if ($('#pjVo')) $('#pjVo').onclick = () => this.addVo(p, again);
      if ($('#pjSub')) $('#pjSub').onclick = () => this.addSub(p, again);
      on('vok', (id) => this.decideVo(p, id, 'approved', again)); on('vno', (id) => this.decideVo(p, id, 'rejected', again));
      on('vdel', (id) => UI.confirm('Remove', 'Remove this order' + (p.items.some(i => i.vo === id) ? ' and its item in the ' + (p.kind === 'service' ? 'scope' : 'BOQ') : '') + '?', () => { p.items = p.items.filter(i => i.vo !== id); p.vos = p.vos.filter(v => v.id !== id); this.save(p); again(); }, 'Remove'));
      on('sdel', (id) => { const x = p.subs.find(k => k.id === id); if (!x) return; if (x.purchaseId && U.lockStop(x.date)) return; UI.confirm('Remove', 'Remove this bill of ' + x.party + (x.purchaseNo ? ' and its purchase ' + x.purchaseNo + ' in the books' : '') + '?', () => { if (x.purchaseId && Store.find('purchases', x.purchaseId)) Store.delete('purchases', x.purchaseId); p.subs = p.subs.filter(k => k.id !== id); this.save(p); again(); }, 'Remove'); });
      on('bedit', (id) => this.editBill(p, p.bills.find(b => b.id === id), again));
      on('bdel', (id) => UI.confirm('Delete Bill', 'Delete this bill? Its quantities, manpower and costs become unbilled again.', () => { p.bills = p.bills.filter(b => b.id !== id); p.time.concat(p.costs, p.subs).forEach(t => { if (t.billId === id) t.billId = ''; }); this.save(p); again(); }, 'Delete'));
      on('binv', (id) => App.go('invoice', { fromProject: p.id, bill: id })); on('bprint', (id) => this.printBill(p, p.bills.find(b => b.id === id)));
      const unit = (id) => p.units.find(u => u.id === id);
      on('uedit', (id) => this.editUnit(p, unit(id), again)); on('udel', (id) => drop('units', id, 'unit')); on('ubook', (id) => this.book(p, unit(id), again));
      on('uopen', (id) => this.unitDialog(p, unit(id), again)); on('ustmt', (id) => this.printUnit(p, unit(id)));
      if (params && params.unit && unit(params.unit)) this.unitDialog(p, unit(params.unit), again);
    },

    // ------------------------------------------------------------ dialogs
    editProject(p, done) {
      const fresh = !p, kinds = this.kindsOn(); p = this.full(p || { kind: kinds[0], no: this.nextNo() });
      let tpl = '';
      const body = () => { const K = KINDS[p.kind], re = p.kind === 'realestate';
        return '<div class="grid2">' + (fresh && kinds.length > 1 ? UI.field('Kind of project', UI.select('pjKind', kinds.map(k => [k, KINDS[k].t]), p.kind), { span: true }) : '') +
          // A new engagement can start from the scope usual in the trade (TEMPLATES); the lines are changed afterwards
          (fresh && p.kind === 'service' ? UI.field('Start from', UI.select('pjTpl', [['', 'An empty scope']].concat(this.templates().map(t => [t.id, t.t])), tpl), { span: true, hint: 'The scope lines of such an engagement are filled in: milestones as shares of the contract value, retainers by the month. Type the fees on the lines afterwards.' }) : '') +
          UI.field('Number', UI.input('pjNo', p.no), { req: true }) + UI.field('Status', UI.select('pjStatus', STATUS, p.status)) +
          UI.field(re ? 'Name of the development' : 'Name of the ' + K.one.toLowerCase(), UI.input('pjName', p.name, { placeholder: re ? 'Green Meadows Phase 1' : p.kind === 'service' ? 'Website redesign' : 'G+3 residential building' }), { req: true, span: true }) +
          (re ? UI.field('Site address', UI.input('pjSite', p.site), { span: true }) + UI.field(India() ? 'RERA registration number' : 'Registration number', UI.input('pjRera', p.rera))
            : UI.field('Client', UI.input('pjClient', p.client.name, { list: 'pjClientDl' }) + UI.datalist('pjClientDl', Biz.contactsOf(null).map(x => x.name)), { req: true }) + UI.field('Client ' + (India() ? 'GSTIN' : U.region().taxId), UI.input('pjGstin', p.client.gstin, { attrs: ' style="text-transform:uppercase"' })) +
              UI.field('Client address', UI.input('pjAddr', p.client.address), { span: true }) + UI.field('Client phone', UI.input('pjPhone', p.client.phone)) + UI.field('Client state', UI.select('pjState', U.STATES, p.client.state, { blank: 'Select' })) +
              UI.field('Site / place of work', UI.input('pjSite', p.site)) + UI.field('Work order / PO number', UI.input('pjPo', p.po)) + UI.field('Work order date', UI.dateInput('pjPoDate', p.poDate))) +
          UI.field('Start', UI.dateInput('pjStart', p.start)) + UI.field('Planned completion', UI.dateInput('pjEnd', p.end)) +
          (re ? '' : UI.field('Contract value (before tax)', UI.input('pjValue', p.value || '', { type: 'number', attrs: ' min="0" step="any"' }), { hint: 'Blank: the total of the items below it' })) +
          UI.field('Tax rate %', UI.input('pjGst', p.gst, { type: 'number', attrs: ' min="0" max="100" step="any"' }), { hint: India() ? (re ? 'Under-construction homes: 5% (1% affordable) without input credit; a sale after the completion certificate carries no GST' : p.kind === 'construction' ? 'Works contract: 18% (12% for some government work was withdrawn)' : 'Most services: 18%') : '' }) + (India() ? UI.field('SAC', UI.input('pjSac', p.sac)) : '') +
          (re ? '<div class="field span"><label>Payment plan: a stage a line, "Stage: % of the price"</label><textarea id="pjPlan" rows="7">' + esc(p.plan) + '</textarea><div class="hint">Every booking starts from this plan; a buyer\'s own schedule can then be changed. The stages should add up to 100.</div></div>'
            : UI.field('Retention % of each bill', UI.input('pjRet', p.retention || '', { type: 'number', attrs: ' min="0" max="100" step="any"' }), { hint: 'Held back by the client until the defect liability period ends' }) + UI.field('TDS deducted by the client %', UI.input('pjTds', p.tds || '', { type: 'number', attrs: ' min="0" max="100" step="any"' }), { hint: India() ? 'Contractors, 393(1) Sl. 6(i): 1% (individual / HUF) or 2%; professionals, Sl. 6(iii): 10% (2% technical)' : '' }) +
              UI.field('Mobilisation advance received', UI.input('pjAdv', p.advance || '', { type: 'number', attrs: ' min="0" step="any"' })) + UI.field('Advance recovered: % of each bill', UI.input('pjAdvRec', p.advRecover || '', { type: 'number', attrs: ' min="0" max="100" step="any"' }))) +
          UI.field('Notes', UI.input('pjNotes', p.notes), { span: true }) + '</div>'; };
      const bg = UI.modal({ title: fresh ? 'New project' : 'Edit ' + p.no, body: '<div id="pjForm">' + body() + '</div>', buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Save', cls: 'green', onClick: (bg) => {
        const v = (id) => String(UI.val(id, bg) == null ? '' : UI.val(id, bg)).trim(), re = p.kind === 'realestate';
        Object.assign(p, { no: v('pjNo'), status: v('pjStatus'), name: v('pjName'), site: v('pjSite'), start: UI.dateVal('pjStart', bg), end: UI.dateVal('pjEnd', bg), gst: String(num(v('pjGst'))), sac: India() ? v('pjSac') : '', notes: v('pjNotes') });
        if (!p.no) { UI.mark('pjNo', true, bg); UI.toast('A number is required'); return false; }
        if (Store.all('projects').some(x => x.no === p.no && x.id !== p.id)) { UI.mark('pjNo', true, bg); UI.toast('Project number ' + p.no + ' is already in use'); return false; }
        if (!p.name) { UI.mark('pjName', true, bg); UI.toast('Give the project a name'); return false; }
        if (re) { Object.assign(p, { rera: v('pjRera'), plan: v('pjPlan') }); const pl = parsePlan(p.plan), t = r2(sum(pl, x => x.pct)); if (!pl.length) { UI.toast('Write the payment plan: a stage a line, "On booking: 10"', 5000); return false; } if (Math.abs(t - 100) > 0.01) { UI.toast('The stages of the payment plan add up to ' + t + '%, not 100%', 5000); return false; } }
        else {
          const known = Biz.contactsOf(null).find(x => x.name.toLowerCase() === v('pjClient').toLowerCase());
          p.client = Object.assign({}, p.client, { name: known ? known.name : U.nameCase(v('pjClient')), gstin: v('pjGstin').toUpperCase(), address: v('pjAddr'), phone: v('pjPhone'), state: v('pjState') });
          if (!p.client.name) { UI.mark('pjClient', true, bg); UI.toast('The client is required'); return false; }
          if (!U.isValidTaxId(p.client.gstin)) { UI.mark('pjGstin', true, bg); UI.toast('Enter a valid ' + (India() ? 'GSTIN' : U.region().taxId)); return false; }
          Object.assign(p, { po: v('pjPo'), poDate: UI.dateVal('pjPoDate', bg), value: num(v('pjValue')), retention: num(v('pjRet')), tds: num(v('pjTds')), advance: num(v('pjAdv')), advRecover: num(v('pjAdvRec')) });
        }
        // The scope of the template chosen: a milestone is its share of the contract value, when one is typed
        const T = fresh && p.kind === 'service' ? TEMPLATES.find(t => t.id === v('pjTpl')) : null;
        if (T) p.items = T.lines.map(l => ({ id: uid(), code: l[0], desc: l[1], unit: l[2], qty: l[3], rate: l[4] && p.value > 0 ? r2(p.value * l[4] / 100) : 0, due: '' }));
        const s = this.save(p); if (s === false) return false; UI.toast(p.no + ' saved' + (T ? ': ' + T.lines.length + ' scope lines from the template. ' + (T.note || 'Type the fee of each line.') : ''), T ? 7000 : 2500, 'ok'); if (done) done(s || p);
      } }] });
      const wire = () => {
        // A template brings its SAC and, where the name is still empty, says what such an engagement is called
        const tp = $('#pjTpl', bg); if (tp) tp.onchange = () => { tpl = tp.value; const T = TEMPLATES.find(t => t.id === tpl); if (!T) return; const sac = $('#pjSac', bg); if (sac) { sac.value = T.sac; p.sac = T.sac; } const nm = $('#pjName', bg); if (nm) nm.placeholder = T.eg; };
        const k = $('#pjKind', bg); if (k) k.onchange = () => { p.kind = k.value; tpl = ''; const K = KINDS[p.kind]; p.gst = India() ? K.gst : U.defaultRate(); p.sac = India() ? K.sac : ''; if (p.kind === 'realestate' && !p.plan) p.plan = PLAN; $('#pjForm', bg).innerHTML = body(); wire(); };
        const cl = $('#pjClient', bg); if (cl) cl.addEventListener('change', () => { const c = Biz.contactsOf(null).find(x => x.name.toLowerCase() === cl.value.trim().toLowerCase()); if (!c) return; [['pjGstin', c.gstin], ['pjAddr', c.address], ['pjPhone', c.phone], ['pjState', c.state]].forEach(x => { const el = $('#' + x[0], bg); if (el && !el.value && x[1]) el.value = x[1]; }); });
      };
      wire();
    },
    editItem(p, it, done) {
      const K = KINDS[p.kind], fresh = !it, d = fresh ? 0 : this.doneQty(p, it.id); it = Object.assign({ id: uid(), code: '', desc: '', unit: p.kind === 'service' ? 'LS' : 'SQFT', qty: p.kind === 'service' ? 1 : '', rate: '', due: '' }, it);
      UI.modal({ title: (fresh ? 'New ' : 'Edit ') + K.item.toLowerCase(), body: '<div class="grid2">' + UI.field('Code', UI.input('piCode', it.code, { placeholder: p.kind === 'service' ? 'M1' : '1.1' })) + UI.field('Unit', UI.select('piUnit', Array.from(new Set(K.units.concat([it.unit]))), it.unit), { hint: p.kind === 'service' ? 'LS = a fixed fee, MON = a retainer by the month, HRS = by the hour' : '' }) +
        UI.field('Description', UI.input('piDesc', it.desc, { placeholder: p.kind === 'service' ? 'Design sign-off' : 'RCC M25 in columns' }), { req: true, span: true }) + UI.field('Quantity', UI.input('piQty', it.qty, { type: 'number', attrs: ' min="0" step="any"' }), { req: true }) + UI.field('Rate', UI.input('piRate', it.rate, { type: 'number', attrs: ' min="0" step="any"' }), { req: true }) +
        (p.kind === 'service' ? UI.field('Due on', UI.dateInput('piDue', it.due), { span: true }) : '') + '</div>' + (d ? '<div class="hint">' + q(d) + ' ' + esc(it.unit) + ' of this is billed already: the quantity cannot go below it.</div>' : ''),
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Save', cls: 'green', onClick: (bg) => {
          Object.assign(it, { code: String(UI.val('piCode', bg)).trim(), unit: UI.val('piUnit', bg), desc: String(UI.val('piDesc', bg)).trim(), qty: num(UI.val('piQty', bg)), rate: num(UI.val('piRate', bg)), due: p.kind === 'service' ? UI.dateVal('piDue', bg) : '' });
          if (!it.desc) { UI.mark('piDesc', true, bg); UI.toast('Describe the item'); return false; } if (it.qty <= 0) { UI.mark('piQty', true, bg); UI.toast('Enter the quantity'); return false; }
          if (it.qty < d - 1e-9) { UI.mark('piQty', true, bg); UI.toast(q(d) + ' ' + it.unit + ' is billed already', 4000); return false; }
          if (fresh) p.items.push(it); else p.items = p.items.map(x => x.id === it.id ? it : x);
          this.save(p); if (done) done();
        } }] });
    },
    /* A bill: for each item what was billed before, what is left, and the quantity of this bill (never more than is
       left); the time not billed yet (services); extra items; then retention and the recovery of the advance, proposed
       from the project's percentages and free to change. */
    editBill(p, b, done) {
      const K = KINDS[p.kind], fresh = !b, c = this.calc(p); b = Object.assign({ id: uid(), no: this.nextBillNo(p), date: U.today(), from: '', to: '', lines: [], extras: [], retention: '', advRec: '', note: '' }, b ? copy(b) : null);
      const rows = p.items.map(i => { const before = r2((this.doneQty(p, i.id) - sum((fresh ? [] : (p.bills.find(x => x.id === b.id) || { lines: [] }).lines).filter(l => l.itemId === i.id), l => l.qty)) * 1000) / 1000, mine = (b.lines.find(l => l.itemId === i.id) || {}).qty || ''; return { i, before, left: Math.max(0, r2((num(i.qty) - before) * 1000) / 1000), qty: mine }; });
      const free = p.time.filter(t => !t.billId || t.billId === b.id), hasTime = free.length > 0;
      const freeCosts = p.costs.filter(x => !x.billId || x.billId === b.id), freeSubs = p.subs.filter(x => !x.billId || x.billId === b.id), hasCosts = freeCosts.length + freeSubs.length > 0, costSum = r2(sum(freeCosts, x => x.amount) + sum(freeSubs, x => x.amount));
      const advOther = r2(c.advRec - (fresh ? 0 : num((p.bills.find(x => x.id === b.id) || {}).advRec)));
      let touched = { ret: b.retention !== '' && !fresh, adv: b.advRec !== '' && !fresh };
      const bg = UI.modal({ title: (fresh ? 'New ' : 'Edit ') + K.bill.toLowerCase() + ' · ' + p.no, wide: true, body: '<div class="grid3">' + UI.field('Bill No', UI.input('pbNo', b.no), { req: true }) + UI.field('Date', UI.dateInput('pbDate', b.date), { req: true }) + '<div class="field"><label>Period of the work</label><div class="inline">' + UI.dateInput('pbFrom', b.from) + UI.dateInput('pbTo', b.to) + '</div></div></div>' +
        (rows.length ? '<div class="tablewrap"><table class="list" id="pbLines"><thead><tr><th>Item</th><th>Unit</th><th class="num">Contract</th><th class="num">Billed before</th><th class="num">Left</th><th class="num">This bill</th><th class="num">Rate</th><th class="num">Amount</th></tr></thead><tbody>' +
          rows.map((r, n) => '<tr><td class="left">' + (r.i.code ? esc(r.i.code) + ' · ' : '') + esc(r.i.desc) + '</td><td>' + esc(r.i.unit) + '</td><td class="num">' + q(r.i.qty) + '</td><td class="num">' + q(r.before) + '</td><td class="num">' + q(r.left) + '</td><td class="num"><input type="number" class="pbQty" data-n="' + n + '" min="0" max="' + r.left + '" step="any" value="' + esc(r.qty) + '" placeholder="0" style="width:100px"' + (r.left <= 0 ? ' disabled' : '') + '></td><td class="num">' + money(r.i.rate) + '</td><td class="num" data-a="' + n + '">-</td></tr>').join('') + '</tbody></table></div>' : '<div class="hint">This project has no items yet: add them first, or bill by the extra items below.</div>') +
        (hasTime ? '<div class="field span" style="margin-top:10px">' + UI.check('pbTime', 'Bill the manpower and time not billed yet: ' + free.length + ' entr' + (free.length === 1 ? 'y' : 'ies') + ', ' + money(sum(free, t => num(t.hours) * num(t.rate))), fresh || free.some(t => t.billId === b.id)) + '</div>' : '') +
        (hasCosts ? '<div class="grid2" style="margin-top:6px"><div class="field">' + UI.check('pbCosts', 'Bill the costs not billed yet (reimbursable, or cost plus): ' + (freeCosts.length + freeSubs.length) + ' entr' + (freeCosts.length + freeSubs.length === 1 ? 'y' : 'ies') + ', ' + money(costSum), !fresh && freeCosts.concat(freeSubs).some(x => x.billId === b.id)) + '</div>' + UI.field('Mark-up on those costs %', UI.input('pbMark', b.markup || '', { type: 'number', attrs: ' min="0" step="any"' }), { hint: 'Blank: billed at cost' }) + '</div>' : '') +
        '<div class="field span" style="margin-top:10px"><label>Extra items of this bill: one a line, "Description: amount"</label><textarea id="pbExtra" rows="2" placeholder="Extra work as per site instruction 14: 12500">' + esc((b.extras || []).map(x => x.desc + ': ' + x.amount).join('\n')) + '</textarea></div>' +
        '<div class="grid3">' + UI.field('Retention held back', UI.input('pbRet', b.retention, { type: 'number', attrs: ' min="0" step="any"' }), { hint: num(p.retention) ? num(p.retention) + '% of the value unless changed' : '' }) + UI.field('Advance recovered', UI.input('pbAdv', b.advRec, { type: 'number', attrs: ' min="0" step="any"' }), { hint: num(p.advance) ? money(Math.max(0, num(p.advance) - advOther)) + ' of the advance is still to recover' : '' }) + UI.field('Note', UI.input('pbNote', b.note)) + '</div>' +
        '<div class="totals" id="pbTot" style="margin-top:8px"></div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Save', cls: 'green', onClick: (bg) => {
          const d = read(); if (!d) return false;
          if (!d.b.no) { UI.mark('pbNo', true, bg); UI.toast('The bill needs a number'); return false; }
          if (p.bills.some(x => x.no === d.b.no && x.id !== b.id)) { UI.mark('pbNo', true, bg); UI.toast('Bill ' + d.b.no + ' is already there'); return false; }
          if (!d.b.date) { UI.toast('Date is required'); return false; }
          const over = rows.find(r => num(r.qty) > r.left + 1e-9); if (over) { UI.toast('Only ' + q(over.left) + ' ' + over.i.unit + ' of "' + over.i.desc + '" is left to bill', 5000); return false; }
          if (d.c.value <= 0) { UI.toast('Enter a quantity, take the manpower or the costs, or add an extra item'); return false; }
          if (d.b.retention + d.b.advRec > d.c.total + 0.005) { UI.toast('Retention and advance recovery come to more than the bill', 5000); return false; }
          p.time.forEach(t => { if (t.billId === b.id) t.billId = ''; if (d.takeTime && !t.billId) t.billId = b.id; });
          p.costs.concat(p.subs).forEach(x => { if (x.billId === b.id) x.billId = ''; if (d.takeCosts && !x.billId) x.billId = b.id; });
          if (fresh) p.bills.push(d.b); else p.bills = p.bills.map(x => x.id === b.id ? Object.assign({}, x, d.b) : x);
          this.save(p); UI.toast(K.bill + ' ' + d.b.no + ' saved: ' + money(d.c.payable) + ' payable', 3500, 'ok'); if (done) done();
        } }] });
      const read = () => {
        const nb = Object.assign({}, b, { no: String(UI.val('pbNo', bg)).trim(), date: UI.dateVal('pbDate', bg), from: UI.dateVal('pbFrom', bg), to: UI.dateVal('pbTo', bg), note: String(UI.val('pbNote', bg)).trim(),
          lines: rows.filter(r => num(r.qty) > 0).map(r => ({ itemId: r.i.id, qty: num(r.qty) })), extras: String(UI.val('pbExtra', bg)).split('\n').map(x => { const m = /^(.+?):\s*(-?[0-9][0-9,]*(?:\.[0-9]+)?)\s*$/.exec(x.trim()); return m ? { desc: m[1].trim(), amount: num(m[2]) } : null; }).filter(Boolean) });
        const takeTime = hasTime && !!UI.val('pbTime', bg), takeCosts = hasCosts && !!UI.val('pbCosts', bg);
        nb.markup = takeCosts ? num(UI.val('pbMark', bg)) : 0;
        const remap = (list, take) => list.map(x => Object.assign({}, x, { billId: x.billId === b.id ? '' : x.billId })).map(x => take && !x.billId ? Object.assign({}, x, { billId: nb.id }) : x);
        // The value before the deductions, to propose them from
        const probe = Object.assign({}, p, { time: remap(p.time, takeTime), costs: remap(p.costs, takeCosts), subs: remap(p.subs, takeCosts) });
        let cc = this.billCalc(probe, Object.assign({}, nb, { retention: 0, advRec: 0 }));
        if (!touched.ret) $('#pbRet', bg).value = num(p.retention) ? r2(cc.value * num(p.retention) / 100) : '';
        if (!touched.adv) $('#pbAdv', bg).value = num(p.advance) && num(p.advRecover) ? Math.min(r2(cc.value * num(p.advRecover) / 100), Math.max(0, r2(num(p.advance) - advOther))) || '' : '';
        nb.retention = num(UI.val('pbRet', bg)); nb.advRec = num(UI.val('pbAdv', bg));
        cc = this.billCalc(probe, nb);
        return { b: nb, c: cc, takeTime, takeCosts };
      };
      const draw = () => { const d = read(); rows.forEach((r, n) => { const el = $('[data-a="' + n + '"]', bg); if (el) el.textContent = num(r.qty) ? money(num(r.qty) * num(r.i.rate)) : '-'; });
        $('#pbTot', bg).innerHTML = [['Value of this bill', d.c.value], ['Tax at ' + num(p.gst) + '%', d.c.tax], ['Bill with tax', d.c.total], ['Less retention', -d.c.retention], ['Less advance recovered', -d.c.advRec], ['Less TDS at ' + num(p.tds) + '%', -d.c.tds]].filter(x => x[1] || x[0] === 'Value of this bill').map(x => '<span class="k">' + esc(x[0]) + '</span><span class="v">' + money(x[1]) + '</span>').join('') + '<span class="k grand">Net payable by the client</span><span class="v grand">' + money(d.c.payable) + '</span>'; };
      $$('.pbQty', bg).forEach(el => el.addEventListener('input', () => { const r = rows[+el.dataset.n]; r.qty = el.value; el.classList.toggle('err', num(r.qty) > r.left + 1e-9); draw(); }));
      $('#pbRet', bg).addEventListener('input', () => { touched.ret = true; draw(); }); $('#pbAdv', bg).addEventListener('input', () => { touched.adv = true; draw(); });
      $('#pbExtra', bg).addEventListener('input', draw); if ($('#pbCosts', bg)) { $('#pbCosts', bg).addEventListener('change', draw); $('#pbMark', bg).addEventListener('input', draw); } if ($('#pbTime', bg)) $('#pbTime', bg).addEventListener('change', draw);
      draw();
    },
    // An IT company: the people of a project are its SDLC members
    itCo() { return !!global.Business && Business.has(U.IT_ACTIVITY); },
    /* A member of the team of an engagement: an employee of HR (the name is offered; the code and, when it is an SDLC
       role, the designation come with it) or a name typed, the SDLC role on this project, the day they joined it,
       the share of their time and the rate an hour their time is billed at. */
    editMember(p, m, done) {
      const fresh = !m, emps = global.HR && HR.employees ? HR.employees().filter(e => e.active !== false && String(e.name || '').trim()) : [];
      m = Object.assign({ id: uid(), name: '', code: '', empId: '', role: '', from: U.today(), alloc: 100, rate: '' }, m);
      const bg = UI.modal({ title: (fresh ? 'New member of the team' : 'Edit ' + m.name) + ' · ' + p.no,
        body: '<div class="grid2">' + UI.field('Member', UI.input('pmName', m.name, { list: 'pmNameDl', placeholder: emps.length ? 'Pick an employee or type a name' : 'Name' }) + UI.datalist('pmNameDl', emps.map(e => e.name)), { req: true, hint: emps.length ? 'The employees of HR > Employees are offered' : 'Add your people under HR > Employees to pick them here' }) +
          UI.field('SDLC role on this project', UI.input('pmRole', m.role, { list: 'pmRoleDl', placeholder: 'Developer, QA, Business Analyst ...' }) + UI.datalist('pmRoleDl', U.SDLC_ROLES), { req: true }) +
          UI.field('On the project from', UI.dateInput('pmFrom', m.from)) + UI.field('Allocation %', UI.input('pmAlloc', m.alloc, { type: 'number', attrs: ' min="0" max="100" step="any"' }), { hint: 'The share of their time on this project' }) +
          UI.field('Rate an hour', UI.input('pmRate', m.rate, { type: 'number', attrs: ' min="0" step="any"' }), { hint: 'What an hour of their time is billed at; + Time takes it', span: true }) + '</div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Save', cls: 'green', onClick: (bg) => {
          const name = String(UI.val('pmName', bg)).trim().replace(/\s+/g, ' '), role = String(UI.val('pmRole', bg)).trim(), e = emps.find(x => String(x.name).trim().toLowerCase() === name.toLowerCase());
          if (!name) { UI.mark('pmName', true, bg); UI.toast('Who is the member?'); return false; }
          if (!role) { UI.mark('pmRole', true, bg); UI.toast('Choose the SDLC role on this project'); return false; }
          if (p.team.some(x => x.id !== m.id && String(x.name).trim().toLowerCase() === name.toLowerCase())) { UI.mark('pmName', true, bg); UI.toast(name + ' is on the team already'); return false; }
          Object.assign(m, { name: e ? String(e.name).trim() : name, code: e ? e.code || '' : '', empId: e ? e.id : '', role, from: UI.dateVal('pmFrom', bg), alloc: num(UI.val('pmAlloc', bg)), rate: num(UI.val('pmRate', bg)) || '' });
          if (fresh) p.team.push(m); else p.team = p.team.map(x => x.id === m.id ? m : x);
          if (this.save(p) === false) return false; if (done) done();
        } }] });
      // An employee picked: the role is their designation when that is an SDLC role and none is typed yet
      $('#pmName', bg).addEventListener('change', () => { const e = emps.find(x => String(x.name).trim().toLowerCase() === $('#pmName', bg).value.trim().toLowerCase()); if (e && !$('#pmRole', bg).value.trim() && e.designation) $('#pmRole', bg).value = e.designation; });
    },
    addTime(p, done) {
      const last = p.time[p.time.length - 1] || {}, rate = last.rate || (p.items.find(i => i.unit === 'HRS') || {}).rate || '';
      // The team of the project is offered; the rate of the member chosen is taken
      setTimeout(() => { const w = $('#ptWho'); if (!w || !p.team.length) return; w.setAttribute('list', 'ptWhoDl'); w.insertAdjacentHTML('afterend', UI.datalist('ptWhoDl', p.team.map(m => m.name)));
        w.addEventListener('change', () => { const m = p.team.find(x => String(x.name).trim().toLowerCase() === w.value.trim().toLowerCase()); if (m && num(m.rate) > 0) { $('#ptRate').value = m.rate; $('#ptUnit').value = 'HRS'; } if (m && !$('#ptDesc').value) $('#ptDesc').placeholder = m.role; }); }, 0);
      UI.modal({ title: 'Time worked · ' + p.no, body: '<div class="grid2">' + UI.field('Date', UI.dateInput('ptDate', U.today()), { req: true }) + UI.field('Who', UI.input('ptWho', last.who || (App.user && App.user.name) || '')) + UI.field('How much', '<div class="inline">' + UI.input('ptHrs', '', { type: 'number', attrs: ' min="0" step="any"' }) + UI.select('ptUnit', [['HRS', 'hours'], ['DAY', 'days']], last.unit || (p.kind === 'service' ? 'HRS' : 'DAY')) + '</div>', { req: true }) + UI.field('Rate (an hour or a day)', UI.input('ptRate', rate, { type: 'number', attrs: ' min="0" step="any"' }), { req: true }) + UI.field('Work done', UI.input('ptDesc', ''), { span: true }) + '</div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Save', cls: 'green', onClick: (bg) => { const t = { id: uid(), date: UI.dateVal('ptDate', bg), who: String(UI.val('ptWho', bg)).trim(), hours: num(UI.val('ptHrs', bg)), unit: UI.val('ptUnit', bg) === 'DAY' ? 'DAY' : 'HRS', rate: num(UI.val('ptRate', bg)), desc: String(UI.val('ptDesc', bg)).trim(), billId: '' };
          if (!t.date || t.hours <= 0) { UI.mark('ptHrs', true, bg); UI.toast('Enter the date and the hours'); return false; } p.time.push(t); this.save(p); if (done) done(); } }] });
    },
    addCost(p, done) {
      UI.modal({ title: 'Cost · ' + p.no, body: '<div class="grid2">' + UI.field('Date', UI.dateInput('pcDate', U.today()), { req: true }) + UI.field('Head', UI.select('pcHead', COST_HEADS, p.kind === 'service' ? 'Professional fees' : 'Material')) + UI.field('Amount', UI.input('pcAmt', '', { type: 'number', attrs: ' min="0" step="any"' }), { req: true }) + UI.field('Paid to', UI.input('pcParty', '', { list: 'pcDl' }) + UI.datalist('pcDl', Biz.contactsOf('Supplier').map(x => x.name))) + UI.field('Note (bill number, what it was for)', UI.input('pcNote', ''), { span: true }) + (Companies.mayWrite('expenses') ? '<div class="field span">' + UI.check('pcPost', 'Also enter it in the books as an expense', false) + '</div>' + UI.field('Paid by', UI.select('pcPaid', ['Cash', 'Online', 'Credit'], 'Cash'), { span: true }) : '') + '</div><div class="hint">A cost here gives the project its margin. Tick the box for a cost with no tax bill of its own (wages, site expenses, fees): it becomes an expense in the books. A purchase bill with its tax is entered under Purchases, and a subcontractor\'s bill under Subcontractors.</div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Save', cls: 'green', onClick: (bg) => { const c = { id: uid(), date: UI.dateVal('pcDate', bg), head: UI.val('pcHead', bg), amount: num(UI.val('pcAmt', bg)), party: String(UI.val('pcParty', bg)).trim(), note: String(UI.val('pcNote', bg)).trim() };
          if (!c.date || c.amount <= 0) { UI.mark('pcAmt', true, bg); UI.toast('Enter the date and the amount'); return false; }
          if (UI.val('pcPost', bg) === true) { const err = U.booksDateError(c.date); if (err) { UI.toast(err, 7000); return false; }
            const e = Store.add('expenses', { no: this.nextBooksNo('EXP', 'expenses'), date: c.date, paidBy: UI.val('pcPaid', bg) || 'Cash', category: this.expenseHead(c.head), description: p.no + ' ' + p.name + (c.party ? ' - ' + c.party : '') + (c.note ? ': ' + c.note : ''), mode: 'taxable', rate: '0', taxable: c.amount, gst: 0, cgst: 0, sgst: 0, igst: 0, amount: c.amount, vendorGstin: '', rcm: false });
            c.expenseId = e.id; c.expenseNo = e.no; }
          p.costs.push(c); this.save(p); UI.toast('Cost kept' + (c.expenseNo ? ', and entered in the books as ' + c.expenseNo : ''), 3000, 'ok'); if (done) done(); } }] });
    },
    // The next number of a series of the books (EXP-0007, PUR-0012), as the screens of the books give them
    nextBooksNo(prefix, col) { let max = 0; Store.all(col).forEach(x => { const m = new RegExp('^' + prefix + '-(\\d+)$').exec(x.no || ''); if (m) max = Math.max(max, +m[1]); }); return prefix + '-' + String(max + 1).padStart(4, '0'); },
    // The expense category of the books a cost head goes under
    expenseHead(h) { return ({ Labour: 'Salaries & Wages', 'Equipment and hire': 'Rent', 'Professional fees': 'Professional Fees', 'Marketing and brokerage': 'Marketing & Advertising', 'Site expenses': 'Repairs & Maintenance' })[h] || 'Other'; },
    /* A variation, escalation or extra-work order. Proposed first; approving it revises the contract value and, for
       an amount that is added, puts an item into the BOQ (its code the order's number) that the bills can take. An
       omission is a negative amount: it only brings the value down. */
    addVo(p, done) {
      let max = 0; p.vos.forEach(v => { const m = /^VO-(\d+)$/.exec(v.no || ''); if (m) max = Math.max(max, +m[1]); });
      UI.modal({ title: 'Variation / escalation order · ' + p.no, body: '<div class="grid2">' + UI.field('Order No', UI.input('pvNo', 'VO-' + (max + 1)), { req: true }) + UI.field('Date', UI.dateInput('pvDate', U.today()), { req: true }) + UI.field('Kind', UI.select('pvKind', ['Variation', 'Extra work', 'Escalation', 'Omission'], 'Variation')) + UI.field('Amount (before tax)', UI.input('pvAmt', '', { type: 'number', attrs: ' step="any"' }), { req: true, hint: 'What it adds to the contract; an omission takes it off' }) + UI.field('What changes', UI.input('pvDesc', '', { placeholder: 'Additional toilet block as per drawing R3' }), { req: true, span: true }) + UI.field('Client\'s reference (letter, site instruction, amendment)', UI.input('pvRef', ''), { span: true }) + '</div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Save as proposed', cls: 'green', onClick: (bg) => { const kind = UI.val('pvKind', bg), v = { id: uid(), no: String(UI.val('pvNo', bg)).trim(), date: UI.dateVal('pvDate', bg), kind, desc: String(UI.val('pvDesc', bg)).trim(), ref: String(UI.val('pvRef', bg)).trim(), amount: Math.abs(num(UI.val('pvAmt', bg))) * (kind === 'Omission' ? -1 : 1), status: 'proposed' };
          if (!v.no || p.vos.some(x => x.no === v.no)) { UI.mark('pvNo', true, bg); UI.toast('Give the order a number that is not taken'); return false; } if (!v.desc) { UI.mark('pvDesc', true, bg); UI.toast('Say what changes'); return false; } if (!v.amount) { UI.mark('pvAmt', true, bg); UI.toast('Enter the amount'); return false; }
          p.vos.push(v); this.save(p); if (done) done(); } }] });
    },
    decideVo(p, id, status, done) {
      const v = p.vos.find(x => x.id === id); if (!v || v.status !== 'proposed') return;
      UI.confirm(status === 'approved' ? 'Approve ' + v.no : 'Reject ' + v.no, status === 'approved' ? v.kind + ' of ' + money(v.amount) + ': the contract value becomes ' + money(this.calc(p).value + v.amount) + (v.amount > 0 ? ', and the order goes into the ' + (p.kind === 'service' ? 'scope' : 'BOQ') + ' as an item to bill.' : '.') : 'Reject this order? It stays on the list as rejected.', () => {
        v.status = status; v.decidedBy = (App.user && App.user.name) || Companies.roleLabel(); v.decidedOn = U.today();
        if (status === 'approved' && v.amount > 0) p.items.push({ id: uid(), code: v.no, desc: v.kind + ': ' + v.desc, unit: 'LS', qty: 1, rate: v.amount, due: '', vo: v.id });
        this.save(p); if (done) done(); }, status === 'approved' ? 'Approve' : 'Reject');
    },
    // A subcontractor's bill; ticked, it is entered under Purchases as a credit bill of that supplier
    addSub(p, done) {
      const last = p.subs[p.subs.length - 1] || {}, books = Companies.mayWrite('purchases');
      const bg = UI.modal({ title: 'Subcontractor bill · ' + p.no, body: '<div class="grid2">' + UI.field('Subcontractor', UI.input('psParty', last.party || '', { list: 'psDl' }) + UI.datalist('psDl', Biz.contactsOf('Supplier').map(x => x.name)), { req: true }) + UI.field('Their ' + (India() ? 'GSTIN' : U.region().taxId), UI.input('psGstin', '', { attrs: ' style="text-transform:uppercase"' })) + UI.field('Their bill number', UI.input('psNo', '')) + UI.field('Date', UI.dateInput('psDate', U.today()), { req: true }) + UI.field('Work billed', UI.input('psDesc', last.desc || '', { placeholder: 'Shuttering and centring, 2nd floor' }), { req: true, span: true }) +
        UI.field('Value (before tax)', UI.input('psAmt', '', { type: 'number', attrs: ' min="0" step="any"' }), { req: true }) + UI.field('Tax %', UI.input('psGst', last.gst == null ? num(p.gst) : last.gst, { type: 'number', attrs: ' min="0" max="100" step="any"' })) + UI.field('Retention held from them', UI.input('psRet', '', { type: 'number', attrs: ' min="0" step="any"' }), { hint: 'Kept back until their work is accepted' }) + UI.field('TDS deducted', UI.input('psTds', '', { type: 'number', attrs: ' min="0" step="any"' }), { hint: India() ? '194C: 1% (individual / HUF) or 2% of the value' : '' }) +
        (books ? '<div class="field span">' + UI.check('psPost', 'Also enter this bill under Purchases (a credit bill of the subcontractor)', true) + '</div>' : '') + '<div class="field span"><div id="psTot" class="bold"></div></div></div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Save', cls: 'green', onClick: (bg) => { const v = (id) => String(UI.val(id, bg)).trim(), name = v('psParty'), known = Biz.contactsOf('Supplier').find(x => x.name.toLowerCase() === name.toLowerCase());
          const b = { id: uid(), party: known ? known.name : U.nameCase(name), gstin: v('psGstin').toUpperCase() || (known && known.gstin) || '', billNo: v('psNo'), date: UI.dateVal('psDate', bg), desc: v('psDesc'), amount: num(v('psAmt')), gst: num(v('psGst')), retention: num(v('psRet')), tds: num(v('psTds')) };
          if (!b.party) { UI.mark('psParty', true, bg); UI.toast('The subcontractor is required'); return false; } if (!b.date || b.amount <= 0) { UI.mark('psAmt', true, bg); UI.toast('Enter the date and the value'); return false; } if (!b.desc) { UI.mark('psDesc', true, bg); UI.toast('Say what work is billed'); return false; }
          if (!U.isValidTaxId(b.gstin)) { UI.mark('psGstin', true, bg); UI.toast('Enter a valid ' + (India() ? 'GSTIN' : U.region().taxId) + ', or leave it blank'); return false; }
          const c = this.subCalc(b); if (b.retention + b.tds > c.total + 0.005) { UI.toast('Retention and TDS come to more than the bill', 5000); return false; }
          if (books && UI.val('psPost', bg) === true) { const err = U.booksDateError(b.date); if (err) { UI.toast(err, 7000); return false; }
            const pur = { kind: 'PUR', no: this.nextBooksNo('PUR', 'purchases'), date: b.date, supplier: b.party, supplierGstin: b.gstin, paidBy: 'Credit', billNo: b.billNo, billDate: b.date, notes: p.no + ' ' + p.name + (b.retention ? ' · retention held ' + n2(b.retention) : '') + (b.tds ? ' · TDS ' + n2(b.tds) : ''), items: [{ name: b.desc, hsn: India() ? p.sac || '9954' : '', qty: 1, rate: b.amount, gst: String(b.gst), uqc: 'OTH', stock: false }] };
            Ledger.purchaseTotals(pur); const saved = Store.add('purchases', pur); b.purchaseId = saved.id; b.purchaseNo = saved.no; }
          p.subs.push(b); this.save(p); UI.toast('Bill of ' + b.party + ' kept: ' + money(c.payable) + ' payable' + (b.purchaseNo ? ', entered as ' + b.purchaseNo : ''), 4000, 'ok'); if (done) done(); } }] });
      const tot = () => { const c = this.subCalc({ amount: UI.val('psAmt', bg), gst: UI.val('psGst', bg), retention: UI.val('psRet', bg), tds: UI.val('psTds', bg) }); $('#psTot', bg).textContent = 'Tax ' + money(c.tax) + '   Bill ' + money(c.total) + '   Net payable ' + money(c.payable); };
      ['psAmt', 'psGst', 'psRet', 'psTds'].forEach(id => $('#' + id, bg).addEventListener('input', tot)); tot();
    },

    // ------------------------------------------------------------ real estate: units, bookings, demands, receipts
    editUnit(p, u, done) {
      const fresh = !u; u = this.fullUnit(u || { id: uid() });
      const bg = UI.modal({ title: fresh ? 'New unit · ' + p.no : 'Unit ' + u.no, body: '<div class="grid2">' + UI.field('Unit number', UI.input('puNo', u.no, { placeholder: 'A-101' }), { req: true }) + UI.field('Type', UI.input('puType', u.type, { placeholder: '2 BHK, Villa, Plot, Shop' })) + UI.field('Floor / block', UI.input('puFloor', u.floor)) + UI.field('Status', UI.select('puStatus', Object.keys(UNIT_STATUS).map(k => [k, UNIT_STATUS[k]]).filter(x => ['booked', 'sold'].includes(u.status) ? ['booked', 'sold'].includes(x[0]) : ['available', 'hold'].includes(x[0])), u.status)) +
        UI.field('Area', UI.input('puArea', u.area || '', { type: 'number', attrs: ' min="0" step="any"' })) + UI.field('Rate for the area', UI.input('puRate', u.rate || '', { type: 'number', attrs: ' min="0" step="any"' })) + UI.field('Price (before tax)', UI.input('puPrice', u.price || '', { type: 'number', attrs: ' min="0" step="any"' }), { req: true, span: true, hint: 'Area x rate unless typed' }) + '</div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Save', cls: 'green', onClick: (bg) => {
          Object.assign(u, { no: String(UI.val('puNo', bg)).trim(), type: String(UI.val('puType', bg)).trim(), floor: String(UI.val('puFloor', bg)).trim(), status: UI.val('puStatus', bg), area: num(UI.val('puArea', bg)), rate: num(UI.val('puRate', bg)), price: num(UI.val('puPrice', bg)) });
          if (!u.no) { UI.mark('puNo', true, bg); UI.toast('The unit needs a number'); return false; } if (p.units.some(x => x.no.toLowerCase() === u.no.toLowerCase() && x.id !== u.id)) { UI.mark('puNo', true, bg); UI.toast('Unit ' + u.no + ' is already there'); return false; }
          if (u.price <= 0) { UI.mark('puPrice', true, bg); UI.toast('Enter the price'); return false; }
          if (fresh) p.units.push(u); else p.units = p.units.map(x => x.id === u.id ? u : x); this.save(p); if (done) done();
        } }] });
      const price = () => { const a = num(UI.val('puArea', bg)), r = num(UI.val('puRate', bg)); if (a > 0 && r > 0) $('#puPrice', bg).value = r2(a * r); };
      $('#puArea', bg).addEventListener('input', price); $('#puRate', bg).addEventListener('input', price);
    },
    addUnits(p, done) {
      UI.modal({ title: 'Several units · ' + p.no, body: '<div class="field span"><label>One unit a line: "Number, type, floor, area, rate" (the price is area x rate), or "Number, type, floor, , , price"</label><textarea id="puMany" rows="8" placeholder="A-101, 2 BHK, 1, 1150, 5200\nA-102, 3 BHK, 1, 1480, 5200\nPlot 14, Plot, , , , 1850000"></textarea></div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Add', cls: 'green', onClick: (bg) => { let n = 0, bad = 0; String(UI.val('puMany', bg)).split('\n').forEach(line => { const c = line.split(',').map(x => x.trim()); if (!c[0]) return; const area = num(c[3]), rate = num(c[4]), price = num(c[5]) || r2(area * rate);
          if (price <= 0 || p.units.some(x => x.no.toLowerCase() === c[0].toLowerCase())) { bad++; return; } p.units.push(this.fullUnit({ id: uid(), no: c[0], type: c[1] || '', floor: c[2] || '', area, rate, price })); n++; });
          if (!n) { UI.toast(bad ? 'No line could be read (a unit needs a number that is not taken, and a price)' : 'Write the units, one a line', 5000); return false; } this.save(p); UI.toast(n + ' unit' + (n === 1 ? '' : 's') + ' added' + (bad ? ', ' + bad + ' line' + (bad === 1 ? '' : 's') + ' left out' : ''), 4000, 'ok'); if (done) done(); } }] });
    },
    // Booking: the buyer, the price agreed, and the buyer's schedule made from the project's payment plan
    book(p, u, done) {
      const plan = parsePlan(p.plan);
      UI.modal({ title: 'Book unit ' + u.no + ' · ' + p.name, body: '<div class="grid2">' + UI.field('Buyer', UI.input('pkName', '', { list: 'pkDl' }) + UI.datalist('pkDl', Biz.contactsOf(null).map(x => x.name)), { req: true }) + UI.field('Phone', UI.input('pkPhone', '')) + UI.field('Email', UI.input('pkEmail', '')) + UI.field(India() ? 'PAN' : 'ID number', UI.input('pkPan', '', { attrs: ' style="text-transform:uppercase"' })) + UI.field('Address', UI.input('pkAddr', ''), { span: true }) +
        UI.field(India() ? 'GSTIN (if any)' : U.region().taxId + ' (if any)', UI.input('pkGstin', '', { attrs: ' style="text-transform:uppercase"' })) + UI.field('State', UI.select('pkState', U.STATES, '', { blank: 'Select' })) + UI.field('Booked on', UI.dateInput('pkDate', U.today()), { req: true }) + UI.field('Agreed price (before tax)', UI.input('pkPrice', u.price, { type: 'number', attrs: ' min="0" step="any"' }), { req: true, hint: 'The list price is ' + money(u.price) }) + UI.field('Agreement number / date', UI.input('pkAgr', ''), { span: true }) + '</div>' +
        '<div class="hint">The schedule of the buyer starts as the payment plan of the project (' + plan.length + ' stages); the due dates and the stages can be changed afterwards.</div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Book', cls: 'green', onClick: (bg) => { const v = (id) => String(UI.val(id, bg)).trim(), name = v('pkName'), known = Biz.contactsOf(null).find(x => x.name.toLowerCase() === name.toLowerCase());
          if (!name) { UI.mark('pkName', true, bg); UI.toast('The buyer is required'); return false; } if (num(v('pkPrice')) <= 0) { UI.mark('pkPrice', true, bg); UI.toast('Enter the agreed price'); return false; }
          if (!U.isValidTaxId(v('pkGstin').toUpperCase())) { UI.mark('pkGstin', true, bg); UI.toast('Enter a valid ' + (India() ? 'GSTIN' : U.region().taxId) + ', or leave it blank'); return false; }
          Object.assign(u, { status: 'booked', bookedOn: UI.dateVal('pkDate', bg), agreed: num(v('pkPrice')), agreement: v('pkAgr'), buyer: { name: known ? known.name : U.nameCase(name), phone: v('pkPhone'), email: v('pkEmail'), address: v('pkAddr'), gstin: v('pkGstin').toUpperCase(), state: v('pkState'), pan: v('pkPan').toUpperCase() },
            stages: plan.map((s, n) => ({ id: uid() + n, name: s.name, pct: s.pct, due: n === 0 ? UI.dateVal('pkDate', bg) : '', invoiceNo: '', demandedOn: '' })) });
          p.units = p.units.map(x => x.id === u.id ? u : x); this.save(p); UI.toast('Unit ' + u.no + ' booked for ' + u.buyer.name, 3500, 'ok'); if (done) done(); this.unitDialog(p, u, done); } }] });
    },
    // A booked unit: its schedule (demand a stage, set its due date), its receipts, the statement, cancelling the booking
    unitDialog(p, u, done) {
      const w = this.may(), inv = Companies.mayWrite('invoices'), redo = () => { const np = this.find(p.id), nu = np && np.units.find(x => x.id === u.id); if (done) done(); if (nu && ['booked', 'sold'].includes(nu.status)) this.unitDialog(np, nu, done); };
      const c = this.unitCalc(p, u);
      const bg = UI.modal({ title: 'Unit ' + u.no + ' · ' + u.buyer.name, wide: true, body: '<div class="hint" style="margin:0 0 10px">' + esc([u.type, u.floor ? 'floor ' + u.floor : '', num(u.area) ? q(u.area) + ' area' : '', 'booked ' + u.bookedOn, u.agreement ? 'agreement ' + u.agreement : '', u.buyer.phone].filter(Boolean).join(' · ')) + '</div>' +
        '<div class="istats">' + stat('Agreed price', money(c.price)) + stat('With tax', money(c.total)) + stat('Demanded', money(c.demanded)) + stat('Received', money(c.received), 'ok') + stat('Due', money(c.due), c.due > 0.5 ? 'bad' : '') + (c.advance > 0.5 ? stat('In advance', money(c.advance), 'ok') : '') + stat('Still to demand', money(c.toDemand)) + '</div>' +
        '<div class="tablewrap"><table class="list" id="puStages"><thead><tr><th>Stage</th><th class="num">%</th><th class="num">Amount</th><th class="num">Tax</th><th class="num">Total</th><th>Due on</th><th>Demand</th></tr></thead><tbody>' +
        c.stages.map(s => '<tr><td class="left"><b>' + esc(s.name) + '</b></td><td class="num">' + s.pct + '</td><td class="num">' + money(s.amount) + '</td><td class="num">' + money(s.tax) + '</td><td class="num">' + money(s.total) + '</td><td>' + (s.demanded || !w ? esc(s.due || '-') : '<input type="date" class="psDue" data-s="' + esc(s.id) + '" value="' + esc(U.toIso(s.due)) + '" style="min-height:32px">') + '</td><td>' + (s.demanded ? U.noLink(s.invoiceNo) + (s.demandedOn ? '<div class="small muted">' + esc(s.demandedOn) + '</div>' : '') : inv && w ? '<button class="btn sm ' + (s.overdue ? 'red' : 'blue') + '" data-demand="' + esc(s.id) + '">' + (s.overdue ? 'Demand (fell due)' : 'Demand') + '</button>' : pill('Not demanded')) + '</td></tr>').join('') + '</tbody></table></div>' +
        '<div class="section-title" style="margin-top:12px">Receipts</div>' + (u.receipts.length ? '<div class="tablewrap"><table class="list"><thead><tr><th>Date</th><th>Mode</th><th>Reference</th><th class="num">Amount</th><th></th></tr></thead><tbody>' + u.receipts.map((r, n) => '<tr><td>' + esc(r.date) + '</td><td>' + esc(r.mode) + '</td><td>' + esc(r.ref || '') + (r.voucherNo ? ' <span class="small muted">(' + esc(r.voucherNo) + ' in the books)</span>' : '') + '</td><td class="num">' + money(r.amount) + '</td><td class="actions">' + (w ? UI.ibtn('trash', 'Remove', 'data-rdel="' + n + '"', 'danger') : '') + '</td></tr>').join('') + '</tbody></table></div>' : '<div class="small muted">Nothing received yet.</div>'),
        buttons: [{ label: 'Close', cls: 'outline' }].concat(w ? [{ label: 'Cancel booking', cls: 'red outline', onClick: () => { if (u.stages.some(s => s.invoiceNo) || u.receipts.length) { UI.toast('This unit has demands or receipts: it cannot simply be cancelled. Issue credit notes for the invoices and refund what was received first.', 7000); return false; } UI.confirm('Cancel Booking', 'Cancel the booking of unit ' + u.no + ' by ' + u.buyer.name + '? The unit becomes available again.', () => { Object.assign(u, { status: 'available', buyer: {}, bookedOn: '', agreed: 0, agreement: '', stages: [] }); p.units = p.units.map(x => x.id === u.id ? this.fullUnit(u) : x); this.save(p); if (done) done(); }, 'Cancel booking'); } },
          { label: u.status === 'sold' ? 'Mark as booked' : 'Mark as sold (registered)', cls: 'outline', onClick: () => { u.status = u.status === 'sold' ? 'booked' : 'sold'; p.units = p.units.map(x => x.id === u.id ? u : x); this.save(p); redo(); } },
          { label: 'Statement', cls: 'outline', onClick: () => { this.printUnit(p, u); return false; } }, { label: '+ Receipt', cls: 'green', onClick: () => { this.receipt(p, u, redo); } }] : [{ label: 'Statement', cls: 'blue', onClick: () => { this.printUnit(p, u); return false; } }]) });
      $$('.psDue', bg).forEach(el => { el.onchange = () => { const s = u.stages.find(x => x.id === el.dataset.s); if (!s) return; s.due = U.fromIso(el.value); p.units = p.units.map(x => x.id === u.id ? u : x); this.save(p); UI.toast('Due date kept', 1500, 'ok'); }; });
      $$('[data-demand]', bg).forEach(b => { b.onclick = () => { bg.remove(); App.go('invoice', { fromProject: p.id, unit: u.id, stage: b.dataset.demand }); }; });
      $$('[data-rdel]', bg).forEach(b => { b.onclick = () => { const rc = u.receipts[+b.dataset.rdel]; if (rc && rc.voucherId && U.lockStop(rc.date)) return; UI.confirm('Remove Receipt', 'Remove this receipt' + (rc && rc.voucherNo ? ' and its voucher ' + rc.voucherNo + ' in the books' : '') + '?', () => { if (rc && rc.voucherId && Store.find('journal', rc.voucherId)) Store.delete('journal', rc.voucherId); u.receipts.splice(+b.dataset.rdel, 1); p.units = p.units.map(x => x.id === u.id ? u : x); this.save(p); bg.remove(); redo(); }, 'Remove'); }; });
    },
    receipt(p, u, done) {
      const c = this.unitCalc(p, u);
      UI.modal({ title: 'Receipt · unit ' + u.no + ' · ' + u.buyer.name, body: '<div class="grid2">' + UI.field('Date', UI.dateInput('prDate', U.today()), { req: true }) + UI.field('Amount', UI.input('prAmt', c.due > 0.5 ? c.due : '', { type: 'number', attrs: ' min="0" step="any"' }), { req: true, hint: c.due > 0.5 ? money(c.due) + ' is due on what was demanded' : 'Nothing is due: this is kept as an advance' }) + UI.field('Mode', UI.select('prMode', ['Bank transfer', 'Cheque', 'UPI', 'Cash', 'Loan disbursement', 'Card'], 'Bank transfer')) + UI.field('Reference (cheque, UTR, bank)', UI.input('prRef', '')) + (this.canPost() ? '<div class="field span">' + UI.check('prPost', 'Also record it in the books: a receipt voucher, knocked off against the invoices of this unit', true) + '</div>' : '') + '</div><div class="hint">The receipt is kept on the unit\'s account. Ticked, it is also written under Receipts &amp; Payments, set against the unit\'s invoices oldest first; what is over stays on account of the buyer.</div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Save', cls: 'green', onClick: (bg) => { const r = { date: UI.dateVal('prDate', bg), amount: num(UI.val('prAmt', bg)), mode: UI.val('prMode', bg), ref: String(UI.val('prRef', bg)).trim() }; if (!r.date || r.amount <= 0) { UI.mark('prAmt', true, bg); UI.toast('Enter the date and the amount'); return false; }
          if (this.canPost() && UI.val('prPost', bg) === true) { const err = U.booksDateError(r.date); if (err) { UI.toast(err, 7000); return false; } const v = this.postReceipt(p, u, r); r.voucherId = v.id; r.voucherNo = v.no; }
          u.receipts.push(r); p.units = p.units.map(x => x.id === u.id ? u : x); this.save(p); UI.toast('Receipt of ' + money(r.amount) + ' kept' + (r.voucherNo ? ', and recorded in the books as ' + r.voucherNo : ''), 3500, 'ok'); if (done) done(); } }] });
    },
    canPost() { return !!global.Money && Companies.mayWrite('journal'); },
    /* The receipt voucher of a buyer's receipt (Receipts & Payments, money.js): Dr cash or bank, Cr the buyer, knocked
       off against the invoices of the unit's stages, oldest first, by what earlier receipts of the unit left open on
       each; what is over stays on account. */
    postReceipt(p, u, r) {
      const c = this.unitCalc(p, u), mode = /cash/i.test(r.mode) ? 'Cash' : /cheque/i.test(r.mode) ? 'Cheque' : /upi/i.test(r.mode) ? 'UPI' : 'Bank Transfer';
      let before = r2(sum(u.receipts, x => x.amount)), left = r2(r.amount); const alloc = [];
      c.stages.filter(s => s.demanded).forEach(s => { const settled = Math.min(before, s.total); before = r2(before - settled); const open = r2(s.total - settled), take = Math.min(open, left); if (take > 0.005) { alloc.push({ no: s.invoiceNo, amount: r2(take) }); left = r2(left - take); } });
      const v = { vtype: 'receipt', no: Money.nextNo('receipt'), date: r.date, party: u.buyer.name, mode, ref: alloc.map(x => x.no).join(', '), bankRef: r.ref || '', narration: 'Unit ' + u.no + ', ' + p.name + ' (' + p.no + ')', lines: Money.lines('receipt', u.buyer.name, mode, r.amount) };
      if (alloc.length) v.alloc = alloc;
      return Store.add('journal', v);
    },

    // ------------------------------------------------------------ the invoice (invoice.js, route invoice?fromProject=<id>&bill=<id> | &unit=<id>&stage=<id>)
    party(x, own, here) { return { name: x.name + (x.address ? '\n' + x.address : '') + (here && x.state && x.state !== own ? '\n' + U.stateName(x.state) : ''), phone: x.phone || '', email: x.email || '', gstin: x.gstin || '', state: here ? own : (x.state || own) }; },
    invoiceFor(params, inv) {
      const p = this.find(params.fromProject); if (!p) return null;
      const own = inv.buyer.state, line = (n, desc, detail, qty, uqc, rate) => ({ sl: n, desc, hsn: India() ? p.sac || '' : '', gst: String(num(p.gst)), inc: false, qty, uqc, rate, taxable: 0, totalIncl: 0, subSerial: '', subDesc: detail || '', subInfo: '' });
      if (p.kind === 'realestate') {
        const u = p.units.find(x => x.id === params.unit), c = u ? this.unitCalc(p, u) : null, s = c ? c.stages.find(x => x.id === params.stage) : null; if (!s) return null;
        // Property is supplied where it stands (IGST Act s.12(3)): the tax of the developer's own state whatever the buyer's
        inv.buyer = this.party(u.buyer, own, true);
        inv.items = [line(1, 'Unit ' + u.no + ', ' + p.name + ' - ' + s.name, s.pct + '% of the agreed price ' + n2(c.price) + (u.type ? ' · ' + u.type : '') + (num(u.area) ? ' · ' + q(u.area) + ' area' : ''), 1, 'OTH', s.amount)];
        inv.other = Object.assign({}, inv.other, { reference: p.no + ' / Unit ' + u.no, info: p.name + (p.site ? ', ' + p.site : '') + (p.rera ? ' · ' + (India() ? 'RERA ' : 'Reg. ') + p.rera : '') + (u.agreement ? ' · Agreement ' + u.agreement : '') });
        inv.payment = 'Credit'; if (s.due) inv.dueDate = s.due;
        inv.project = p.id; inv.projectUnit = u.id; inv.projectStage = s.id;
      } else {
        const b = p.bills.find(x => x.id === params.bill), c = b ? this.billCalc(p, b) : null; if (!c) return null;
        // Work on a building or land is supplied where the property is; other services follow the client's state
        inv.buyer = this.party(p.client, own, p.kind === 'construction');
        let n = 0;
        inv.items = c.lines.map(l => line(++n, l.it.desc, (l.it.code ? 'Item ' + l.it.code + ' · ' : '') + (p.kind === 'construction' ? 'done to date ' + q(this.doneQty(p, l.it.id)) + ' of ' + q(l.it.qty) + ' ' + l.it.unit : ''), l.qty, ['HRS', 'DAY', 'NOS', 'KG', 'MT'].includes(l.it.unit) ? ({ MT: 'MTS', KG: 'KGS' }[l.it.unit] || l.it.unit) : 'OTH', num(l.it.rate)))
          .concat(c.time.map(t => line(++n, (p.kind === 'service' ? 'Professional time' : 'Manpower') + (t.who ? ' - ' + t.who : ''), [t.date, t.desc].filter(Boolean).join(' · '), num(t.hours), t.unit === 'DAY' ? 'DAY' : 'HRS', num(t.rate)))).concat(c.costs.map(x => line(++n, x.sub ? x.desc : 'Reimbursable cost: ' + x.desc, num(b.markup) ? 'cost ' + n2(x.c.amount) + ' plus ' + num(b.markup) + '%' : x.c.date || '', 1, 'OTH', x.amount)))
          .concat(c.extras.map(x => line(++n, x.desc, 'Extra item', 1, 'OTH', num(x.amount))));
        inv.other = Object.assign({}, inv.other, { reference: p.no + ' / ' + b.no, orderNo: p.po || '', orderDate: p.poDate || '', info: p.name + (p.site ? ', ' + p.site : '') + (b.from ? ' · work from ' + b.from + ' to ' + (b.to || b.date) : '') + (c.retention || c.advRec || c.tds ? ' · net payable ' + n2(c.payable) + ' after ' + [c.retention ? 'retention ' + n2(c.retention) : '', c.advRec ? 'advance recovered ' + n2(c.advRec) : '', c.tds ? 'TDS ' + n2(c.tds) : ''].filter(Boolean).join(', ') + ' (see the annexure)' : '') });
        inv.payment = 'Credit'; inv.project = p.id; inv.projectBill = b.id;
      }
      inv.sameShip = true; inv.consignee = copy(inv.buyer);
      return inv;
    },
    // A saved invoice that was made for a bill or a stage: the bill or the stage names it
    invoiced(inv) {
      const p = this.find(inv.project); if (!p) return;
      if (inv.projectBill) { const b = p.bills.find(x => x.id === inv.projectBill); if (!b || b.invoiceNo === inv.no) return; b.invoiceNo = inv.no; }
      else { const u = p.units.find(x => x.id === inv.projectUnit), s = u && u.stages.find(x => x.id === inv.projectStage); if (!s || s.invoiceNo === inv.no) return; s.invoiceNo = inv.no; s.demandedOn = inv.date; }
      this.save(p);
    },
    // Where an invoice came from: the project and the bill, or the unit and the stage (by what the invoice carries, or by its number)
    annexSource(inv) {
      if (!inv || (!inv.project && !inv.no)) return null;
      for (const p of this.all()) {
        if (inv.project && p.id !== inv.project) continue;
        const b = p.bills.find(x => (inv.projectBill && x.id === inv.projectBill) || (inv.no && x.invoiceNo === inv.no)); if (b) return { p, b };
        for (const u of p.units) { const s = u.stages.find(x => (inv.projectStage && x.id === inv.projectStage && u.id === inv.projectUnit) || (inv.no && x.invoiceNo === inv.no)); if (s) return { p, u, s }; }
      }
      return null;
    },
    printAnnexure(inv) { const src = this.annexSource(inv); if (!src) { UI.toast('This invoice was not made from a project'); return; } if (src.b) this.printBill(src.p, src.b, inv); else this.printUnit(src.p, src.u, inv); },
    /* The abstract of a bill: for every item the contract, what was billed before, this bill and up to date, with the
       amounts; the time and the extra items; then the tax and what comes off, down to what the client pays. */
    printBill(p, b, inv) {
      const K = KINDS[p.kind], c = this.billCalc(p, b), rows = []; let n = 0;
      p.items.forEach(i => { const before = this.doneQty(p, i.id, b.id), now = sum((b.lines || []).filter(l => l.itemId === i.id), l => l.qty), upto = r2((before + now) * 1000) / 1000; if (!now && !before && p.kind !== 'construction') return;
        rows.push([++n, (i.code ? i.code + ' · ' : '') + i.desc, i.unit, q(i.qty), n2(i.rate), q(before), now ? q(now) : '-', q(upto), q(Math.max(0, r2((num(i.qty) - upto) * 1000) / 1000)), now ? n2(now * num(i.rate)) : '-', n2(upto * num(i.rate))]); });
      c.time.forEach(t => rows.push([++n, 'Time: ' + [t.date, t.who, t.desc].filter(Boolean).join(' · '), 'HRS', '', n2(t.rate), '', q(t.hours), '', '', n2(num(t.hours) * num(t.rate)), '']));
      c.costs.forEach(x => rows.push([++n, (x.sub ? '' : 'Reimbursable cost: ') + x.desc + (num(b.markup) ? ' (cost ' + n2(x.c.amount) + ' plus ' + num(b.markup) + '%)' : ''), 'LS', '', '', '', '1', '', '', n2(x.amount), '']));
      c.extras.forEach(x => rows.push([++n, 'Extra item: ' + x.desc, 'LS', '', '', '', '1', '', '', n2(x.amount), '']));
      const bold = [], put = (label, v) => { bold.push(rows.length); rows.push(['', label, '', '', '', '', '', '', '', n2(v), '']); };
      put('Value of this bill', c.value); put('Add: tax at ' + num(p.gst) + '%', c.tax); put('Bill with tax', c.total);
      if (c.retention) put('Less: retention' + (num(p.retention) ? ' (' + num(p.retention) + '%)' : ''), -c.retention);
      if (c.advRec) put('Less: mobilisation advance recovered', -c.advRec);
      if (c.tds) put('Less: TDS at ' + num(p.tds) + '% on the value', -c.tds);
      put('Net payable', c.payable);
      const all = this.calc(p);
      rows.push(['', 'To date: billed ' + n2(all.billed) + ' of ' + n2(all.value) + ' (' + all.pct + '%)' + (all.retention ? ' · retention held ' + n2(all.retention) : '') + (num(p.advance) ? ' · advance still to recover ' + n2(all.advLeft) : ''), '', '', '', '', '', '', '', '', '']);
      UI.pdf('Annexure - ' + (p.kind === 'construction' ? 'Abstract of ' + K.bill : 'Workings of the Bill') + ' ' + b.no, [p.client.name, p.no + ' ' + p.name, p.site, p.po ? 'Work order ' + p.po : '', b.from ? b.from + ' to ' + (b.to || b.date) : 'dated ' + b.date, (inv && inv.no) || b.invoiceNo ? 'Invoice ' + ((inv && inv.no) || b.invoiceNo) : ''].filter(Boolean).join(' · '),
        ['Sl', 'Item', 'Unit', 'Contract qty', 'Rate', 'Before', 'This bill', 'To date', 'Balance', 'This bill amount', 'To date amount'], rows, { right: [3, 4, 5, 6, 7, 8, 9, 10], bold,
          intro: ['**To ' + p.client.name + '.** We submit our ' + (p.kind === 'construction' ? 'RA bill' : 'bill') + ' ' + b.no + ' dated ' + b.date + ' for ' + (p.kind === 'construction' ? 'the work done' : 'the services rendered') + ' on ' + p.name + (p.site ? ' at ' + p.site : '') + (b.from ? ', from ' + b.from + ' to ' + (b.to || b.date) : '') + (p.po ? ', under your work order ' + p.po + (p.poDate ? ' dated ' + p.poDate : '') : '') + '.',
            '**Value of this bill.** ' + this.amt(c.value) + ' before tax' + (c.lines.length ? ', for the quantities of ' + c.lines.length + ' item' + (c.lines.length === 1 ? '' : 's') + ' of the ' + (p.kind === 'construction' ? 'bill of quantities' : 'scope') + ' measured in the table below' : '') + (c.time.length ? (c.lines.length ? ', ' : ', for ') + 'manpower and time of ' + n2(sum(c.time, t => num(t.hours) * num(t.rate))) : '') + (c.costs.length ? ', costs billed on of ' + n2(sum(c.costs, x => x.amount)) + (num(b.markup) ? ' (cost plus ' + num(b.markup) + '%)' : ' (at cost)') : '') + (c.extras.length ? ', and extra items of ' + n2(sum(c.extras, x => x.amount)) : '') + '. With tax at ' + num(p.gst) + '% of ' + n2(c.tax) + ' the bill comes to ' + this.amt(c.total) + '.'],
          outro: [(c.retention || c.advRec || c.tds ? '**Deductions.** ' + [c.retention ? 'Retention of ' + n2(c.retention) + (num(p.retention) ? ' (' + num(p.retention) + '% of the value)' : '') + ' is held back until the defect liability period ends' : '', c.advRec ? 'the mobilisation advance is recovered to the extent of ' + n2(c.advRec) : '', c.tds ? 'tax is deducted at source at ' + num(p.tds) + '% on the value, ' + n2(c.tds) : ''].filter(Boolean).join('; ') + '. ' : '') + '**Amount payable.** ' + this.amt(c.payable) + '.',
            '**Progress.** With this bill ' + n2(all.billed) + ' of the contract value of ' + n2(all.value) + ' is billed (' + all.pct + '%), and ' + n2(all.toBill) + ' remains to be billed.' + (all.retention ? ' Retention held by the client to date: ' + n2(all.retention) + '.' : '') + (num(p.advance) ? ' Advance still to be recovered: ' + n2(all.advLeft) + '.' : ''),
            p.kind === 'construction' ? 'Certified that the quantities stated in this bill have been executed at site and measured, and that no part of them has been billed before.' : 'Certified that the services stated in this bill have been rendered, and that no part of them has been billed before.'],
          sign: ['Prepared by', 'Checked by (for ' + p.client.name + ')', 'For ' + (Store.company().name || 'the contractor')] });
    },
    // The statement of account of a unit: the schedule, what is demanded, the receipts, the balance
    printUnit(p, u, inv) {
      const c = this.unitCalc(p, u), rows = [], bold = [];
      c.stages.forEach((s, n) => rows.push([n + 1, s.name, s.pct + '%', s.due || '', n2(s.amount), n2(s.tax), n2(s.total), s.demanded ? (s.demandedOn || 'Yes') : s.overdue ? 'Fallen due' : 'To come', s.invoiceNo || '']));
      bold.push(rows.length); rows.push(['', 'Agreed price with tax', '100%', '', n2(c.price), n2(r2(c.total - c.price)), n2(c.total), '', '']);
      bold.push(rows.length); rows.push(['', 'Demanded so far', '', '', '', '', n2(c.demanded), '', '']);
      u.receipts.forEach(r => rows.push(['', 'Received ' + r.mode + (r.ref ? ' ' + r.ref : ''), '', r.date, '', '', n2(r.amount), '', '']));
      bold.push(rows.length); rows.push(['', 'Received so far', '', '', '', '', n2(c.received), '', '']);
      bold.push(rows.length); rows.push(['', c.due > 0.5 ? 'Due now' : c.advance > 0.5 ? 'Received in advance' : 'Nothing is due', '', '', '', '', n2(c.due > 0.5 ? c.due : c.advance), '', '']);
      rows.push(['', 'Still to be demanded', '', '', '', '', n2(c.toDemand), '', '']);
      UI.pdf('Annexure - Statement of Account', [u.buyer.name, 'Unit ' + u.no + (u.type ? ' (' + u.type + ')' : ''), p.name, p.rera ? (India() ? 'RERA ' : 'Reg. ') + p.rera : '', 'booked ' + u.bookedOn, inv && inv.no ? 'Invoice ' + inv.no : ''].filter(Boolean).join(' · '),
        ['Sl', 'Stage', '% of price', 'Due on', 'Amount', 'Tax', 'Total', 'Demanded', 'Invoice'], rows, { right: [4, 5, 6], bold,
          intro: ['**To ' + u.buyer.name + '.** This is the statement of your account for unit ' + u.no + (u.type ? ', a ' + u.type : '') + (u.floor ? ' on floor ' + u.floor : '') + (num(u.area) ? ' of ' + q(u.area) + ' in area' : '') + ', in ' + p.name + (p.site ? ', ' + p.site : '') + ', booked on ' + u.bookedOn + (u.agreement ? ' under agreement ' + u.agreement : '') + '.',
            '**Price.** The agreed price is ' + this.amt(c.price) + ' before tax; with tax at ' + num(p.gst) + '% it comes to ' + this.amt(c.total) + ', payable in the ' + c.stages.length + ' stages of the schedule below.'],
          outro: ['**Position.** ' + n2(c.demanded) + ' has been demanded so far and ' + n2(c.received) + ' received. ' + (c.due > 0.5 ? this.amt(c.due) + ' is due now; kindly pay it by the due date of the stage.' : c.advance > 0.5 ? n2(c.advance) + ' is held in advance and will be set against the next stage.' : 'Nothing is due at present.') + ' ' + n2(c.toDemand) + ' is still to be demanded as the remaining stages fall due.'],
          sign: ['For ' + (Store.company().name || 'the developer')] });
    }
  };

  /* An amount with its words, for the documents in words: "₹ 2,52,500.00 (Rupees Two Lakh Fifty Two Thousand Five
     Hundred Only)". The words are the country's own (U.rupeesPaiseWords answers for the open company's country). */
  Projects.amt = function (v) { let w = ''; try { w = String(U.rupeesPaiseWords(Math.abs(r2(v))) || '').trim().replace(/\.$/, ''); } catch (e) { w = ''; } return U.inr(v) + (w ? ' (' + w + ')' : ''); };
  /* The work order (an engagement letter for services) in words: who the parties are, what is to be done, for how
     much, by when, and how it is billed and paid, with the items as its schedule and a place for both to sign. */
  Projects.printWorkOrder = function (p) {
    const c = this.calc(p), co = Store.company(), svc = p.kind === 'service', K = KINDS[p.kind], me = co.name || (svc ? 'the service provider' : 'the contractor'), role = svc ? 'service provider' : 'contractor';
    const rows = p.items.map((i, n) => [n + 1, i.code || '', i.desc, i.unit, q(i.qty), n2(i.rate), n2(num(i.qty) * num(i.rate))]);
    const intro = [
      '**Parties.** This ' + (svc ? 'engagement' : 'work order') + ' is between ' + (p.client.name || 'the client') + (p.client.address ? ', ' + p.client.address : '') + (p.client.gstin ? ' (' + (India() ? 'GSTIN ' : U.region().taxId + ' ') + p.client.gstin + ')' : '') + ', called the client, and ' + me + (co.gstin ? ' (' + (India() ? 'GSTIN ' : U.region().taxId + ' ') + co.gstin + ')' : '') + ', called the ' + role + '.' + (p.po ? ' It is the client\'s order ' + p.po + (p.poDate ? ' dated ' + p.poDate : '') + ', recorded by the ' + role + ' as ' + p.no + '.' : ' It is recorded by the ' + role + ' as ' + p.no + '.'),
      '**Scope.** The ' + role + ' shall ' + (svc ? 'render the services' : 'carry out the work') + ' known as ' + p.name + (p.site ? ' at ' + p.site : '') + ', as described in the schedule below' + (rows.length ? ' (' + rows.length + ' item' + (rows.length === 1 ? '' : 's') + ')' : '') + ', with the labour, materials, tools and supervision that it needs' + (svc ? '' : ', to the drawings and specifications given by the client') + '.',
      '**Value.** The value of the ' + (svc ? 'engagement' : 'contract') + ' is ' + this.amt(c.value) + ' before tax' + (c.voSum ? ', being the original value of ' + n2(c.base) + ' as revised by the orders approved since (' + (c.voSum > 0 ? 'plus ' : 'less ') + n2(Math.abs(c.voSum)) + ')' : '') + '. ' + (svc ? '' : 'The quantities of the schedule are estimates: payment is for the quantities actually executed and measured, at the rates of the schedule. ') + 'Tax at ' + num(p.gst) + '%' + (p.sac ? ' (' + (India() ? 'SAC ' : 'code ') + p.sac + ')' : '') + ' is charged in addition on every bill.',
      '**Period.** ' + (svc ? 'The services begin' : 'The work begins') + ' on ' + (p.start || 'the date agreed') + (p.end ? ' and ' + (svc ? 'are' : 'is') + ' to be completed by ' + p.end : '') + '. Time lost for reasons beyond the control of the ' + role + ' extends the period by as much.'];
    const outro = [
      '**Billing.** ' + (svc ? 'Bills are raised as the milestones of the schedule are reached, for each month of a retainer, and for time and manpower at the rates agreed.' : 'Running account (RA) bills are raised for the work done in each period, each with an abstract of the quantities billed before, in the bill and to date.') + ' Costs incurred for the client outside the schedule are billed on at cost' + ', or at cost plus the mark-up agreed' + '. Each bill is payable within the credit period agreed.',
      num(p.retention) ? '**Retention.** ' + num(p.retention) + '% of the value of every bill is held back by the client as retention, and is released when the defect liability period ends without a claim.' : '',
      num(p.advance) ? '**Mobilisation advance.** An advance of ' + this.amt(p.advance) + ' is paid to the ' + role + '. It is recovered at ' + num(p.advRecover) + '% of the value of every bill until it is recovered in full.' : '',
      num(p.tds) ? '**Tax deducted at source.** The client deducts tax at ' + num(p.tds) + '% on the value of every bill before tax, deposits it and gives the certificate for it.' : '',
      '**Variations.** Work outside the schedule, a quantity well beyond it, a change of a rate or work that is dropped is taken up only against a written variation order. An order that is approved revises the value of the ' + (svc ? 'engagement' : 'contract') + '.',
      p.notes ? '**Other terms.** ' + p.notes : '',
      'Signed in acceptance of the above.'].filter(Boolean);
    UI.pdf(svc ? 'Engagement Letter' : 'Work Order', [p.no, p.name, p.client.name, p.start ? 'from ' + p.start : ''].filter(Boolean).join(' \u00b7 '), ['Sl', 'Code', 'Description', 'Unit', 'Quantity', 'Rate', 'Amount'],
      rows.length ? rows : [['', '', 'The items are to be listed', '', '', '', '']], { right: [4, 5, 6], total: ['', '', 'Total of the schedule', '', '', '', n2(c.boq)], intro, outro, sign: ['For ' + (p.client.name || 'the client'), 'For ' + me] });
  };
  // Where a project stands, said in words, with its figures as a table
  Projects.printStatus = function (p) {
    const c = this.calc(p), re = p.kind === 'realestate', co = Store.company(), rows = [], put = (k, v) => rows.push([k, v]);
    const state = (STATUS.find(s => s[0] === p.status) || STATUS[0])[1].toLowerCase(), intro = [], outro = [];
    if (re) {
      intro.push('**' + p.name + '**' + (p.site ? ', ' + p.site : '') + (p.rera ? ' (' + (India() ? 'RERA ' : 'registration ') + p.rera + ')' : '') + ' is ' + state + '. Of its ' + p.units.length + ' unit' + (p.units.length === 1 ? '' : 's') + ', ' + c.sold + ' ' + (c.sold === 1 ? 'is' : 'are') + ' booked or sold and ' + c.free + ' ' + (c.free === 1 ? 'is' : 'are') + ' available.');
      intro.push('**Sales.** The units sold carry an agreed value of ' + this.amt(c.saleValue) + '. The unsold stock is priced at ' + n2(c.stock) + '.');
      outro.push('**Collections.** ' + n2(c.demanded) + ' has been demanded from the buyers and ' + n2(c.received) + ' received; ' + (c.due > 0.5 ? n2(c.due) + ' is overdue from them' : 'nothing is overdue') + ', and ' + n2(c.toDemand) + ' is still to be demanded as the stages fall due.');
      put('Units', String(p.units.length)); put('Booked or sold', String(c.sold)); put('Available', String(c.free)); put('Sale value booked', n2(c.saleValue)); put('Unsold stock at list price', n2(c.stock)); put('Demanded', n2(c.demanded)); put('Received', n2(c.received)); put('Due from buyers', n2(c.due)); put('Still to demand', n2(c.toDemand));
    } else {
      intro.push('**' + p.name + '**' + (p.site ? ' at ' + p.site : '') + ', for ' + (p.client.name || 'the client') + (p.po ? ' under work order ' + p.po : '') + ', is ' + state + '. It began on ' + (p.start || '-') + (p.end ? ' and is due for completion by ' + p.end : '') + '.');
      intro.push('**Billing.** Of the contract value of ' + this.amt(c.value) + (c.voSum ? ' (the original ' + n2(c.base) + ' revised by approved orders of ' + n2(c.voSum) + ')' : '') + ', ' + n2(c.billed) + ' has been billed in ' + p.bills.length + ' bill' + (p.bills.length === 1 ? '' : 's') + ', which is ' + c.pct + '%, and ' + n2(c.toBill) + ' remains to be billed.' + (c.billed - c.invoiced > 0.5 ? ' Bills of ' + n2(c.billed - c.invoiced) + ' are not yet made into invoices.' : ''));
      if (c.unbilledTime > 0.5 || c.unbilledCosts > 0.5) intro.push('**Not billed yet.** ' + [c.unbilledTime > 0.5 ? 'manpower and time of ' + n2(c.unbilledTime) : '', c.unbilledCosts > 0.5 ? 'costs of ' + n2(c.unbilledCosts) + ' that can be billed on to the client' : ''].filter(Boolean).join(', and ') + '.');
      outro.push('**With the client.** ' + (c.retention ? 'Retention of ' + n2(c.retention) + ' is held back from the bills. ' : 'No retention is held. ') + (num(p.advance) ? 'Of the mobilisation advance of ' + n2(p.advance) + ', ' + n2(c.advRec) + ' is recovered and ' + n2(c.advLeft) + ' is still to be recovered. ' : '') + (c.tds ? 'Tax of ' + n2(c.tds) + ' has been deducted at source.' : ''));
      put('Contract value', n2(c.value)); if (c.voSum) put('  of which approved orders', n2(c.voSum)); put('Billed to date', n2(c.billed)); put('Still to bill', n2(c.toBill)); put('Made into invoices', n2(c.invoiced)); put('Retention held by the client', n2(c.retention)); put('Advance still to recover', n2(c.advLeft)); put('Manpower and time not billed', n2(c.unbilledTime)); put('Costs not billed on', n2(c.unbilledCosts));
    }
    outro.push('**Costs and margin.** Costs of ' + n2(c.costs) + ' are booked against the project' + (c.subCost ? ', of which ' + n2(c.subCost) + ' are subcontractor bills' + (c.subRetention ? ' (retention of ' + n2(c.subRetention) + ' is held from them)' : '') : '') + '. Against what is billed this leaves a margin of ' + n2(c.margin) + (c.billed > 0 ? ', ' + Math.round(c.margin / c.billed * 100) + '% of the billing' : '') + '.');
    put('Costs booked', n2(c.costs)); put('Margin on what is billed', n2(c.margin));
    UI.pdf('Project Status Report', [p.no, p.name, 'as on ' + U.today()].join(' \u00b7 '), ['Particulars', 'Amount'], rows, { right: [1], intro, outro, sign: ['Prepared for ' + (co.name || 'the management')] });
  };

  App.routes.projects = (p) => { p = p || {}; Projects.screen(p); App.markNav('projects', { tab: p.tab || 'overview' }); };
  global.Projects = Projects;
})(window);
