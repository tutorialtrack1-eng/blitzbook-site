/* BlitzBook web portal - Restaurant: the order from the table to the kitchen to the bill (line of activity Food and
   Beverages of the type Restaurant, or Food and Beverages ticked as a further business under Settings > Businesses &
   Tabs: a hotel's own restaurant).

   Three screens, one for each person who handles an order, and a fourth to set the place up:
     Take Order (rorder)     the steward's and the captain's: the floor with every table (free, occupied, something ready
                             to serve, bill asked for), and the order pad of a table: the menu on the left, the ticket on
                             the right. "Send to kitchen" makes a KOT (kitchen order ticket) of the dishes tapped since
                             the last one; a table can send any number of KOTs. Serve marks what the kitchen has ready as
                             served, Ask for bill tells the cashier. Takeaway and delivery orders have no table.
     Kitchen (kitchen)       the chef's: a board of every KOT that is not served yet, in three columns - New, Preparing,
                             Ready to serve - oldest first, with how long each has waited (amber and red after the minutes
                             set under Tables & Settings), and the dishes still to cook added up over all tickets. A tap on
                             a dish moves it on; the buttons move the whole ticket. The board redraws by itself.
     Billing (rbilling)      the cashier's: the open orders (the ones whose bill was asked for first), and Bill on one of
                             them: the dishes added up, a discount, the customer if there is one, how it is paid. Settle
                             saves the tax invoice at once (Invoice.auto, invoice.js) under the next invoice number with
                             the table, the covers and the steward on it, prints the thermal receipt and frees the table.
                             So every order ends as an invoice in Sales, and from there in the books, the stock (a dish
                             with a recipe takes its ingredients) and the GST returns. Deleting that invoice opens the
                             order again (released, invoice.js). A round sent as the bill was made is flagged
                             "Not on the bill" and billed by a second invoice (unbilled, settle with extra).
     Tables & Settings (rsetup)   the tables with their section and seats, the order number, whether a KOT prints when it
                             is sent, the minutes after which a ticket is late, and the roles of a restaurant made in one
                             go: Supervisor, Captain, Steward, Chef, Cashier (companies.js, RESTAURANT_ROLES).

   The menu is the item master with the starter dishes (Quick.items, invoice.js): what Menu on an invoice shows. Prices
   are what the guest pays, GST included; the invoice works the GST back out of them the way it does for every dish.

   Kept in the books: 'restaurant' (the settings and the tables; the owner, an admin, an accountant) and the collection
   'orders' (ord:<id>, merged when two devices saved the same order: merge, below): { no, date, type, tableId, table, pax, steward, customer, phone, status open / billed /
   cancelled, items: [{ id, name, hsn, gst, rate, qty, note, kot, status new / cooking / ready / served, void }],
   kots: [{ n, at, by }], billAsked, invoiceNo, payMode, discount }. The roles that work like Sales write the orders
   once the server lets them (server/supabase/extras.sql, server_caps().sales_orders). Portal only. */
(function (global) {
  'use strict';
  const { esc, num, money } = U;
  const TYPES = ['Dine-in', 'Takeaway', 'Delivery'];
  const ISTAT = [['new', 'Ordered', ''], ['cooking', 'Preparing', 'warn'], ['ready', 'Ready', 'ok'], ['served', 'Served', '']];
  // How a bill is paid, and the payment mode the invoice gets for it
  const PAY = [['Cash', 'Cash'], ['UPI', 'Online'], ['Card', 'Online'], ['Credit', 'Credit']];
  const DEF = { prefix: 'ORD', tables: [], kotPrint: false, warnMin: 15, lateMin: 25 };
  const r2 = (v) => U.round2(v);
  const sum = (a, f) => a.reduce((t, x) => t + num(f(x)), 0);
  const byNo = (a, b) => String(a).localeCompare(String(b), undefined, { numeric: true });
  const pick = (list, k) => list.find(x => x[0] === k) || list[0];
  const pill = (list, k) => { const s = pick(list, k); return '<span class="pill ' + s[2] + '">' + esc(s[1]) + '</span>'; };
  const mins = (at) => Math.max(0, Math.round((Date.now() - num(at)) / 60000));
  const ago = (at) => { const m = mins(at); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + U.pad(m % 60) + ' min'; };
  const clock = (at) => { const d = new Date(num(at) || Date.now()); return U.pad(d.getHours()) + ':' + U.pad(d.getMinutes()); };
  const stat = (k, v, cls) => '<div class="istat ' + (cls || '') + '"><div class="v">' + v + '</div><div class="k">' + esc(k) + '</div></div>';
  const kotNo = (n) => 'KOT-' + String(n).padStart(4, '0');
  /* The dishes tapped at a table before they are sent to the kitchen, by order (o:<id>), by table (t:<id>) or by kind of
     order (n:Takeaway): kept here, not in the books, so that a redraw of the screen (a sync) does not lose them. */
  const pads = {};
  let ticker = null;

  const Restaurant = {
    TYPES, ISTAT,
    // ------------------------------------------------------------ the records
    settings() { const d = Store.get('restaurant', null), o = Object.assign({}, DEF, d && typeof d === 'object' ? d : {}); o.tables = (Array.isArray(o.tables) ? o.tables : []).slice().sort((a, b) => byNo(a.section || '', b.section || '') || byNo(a.name, b.name)); o.warnMin = Math.max(1, num(o.warnMin) || DEF.warnMin); o.lateMin = Math.max(o.warnMin, num(o.lateMin) || DEF.lateMin); return o; },
    saveSettings(o) { return Store.set('restaurant', { prefix: o.prefix, tables: o.tables, kotPrint: !!o.kotPrint, warnMin: o.warnMin, lateMin: o.lateMin }); },
    maySetup() { return Companies.mayWrite('restaurant'); },
    mayOrders() { return Companies.mayWrite('orders'); },
    mayBill() { return Companies.mayWrite('orders') && Companies.mayWrite('invoices'); },
    mayVoid() { return this.mayOrders() && Companies.holds('rvoid'); },
    full(o) { return Object.assign({ no: '', date: U.today(), type: 'Dine-in', tableId: '', table: '', pax: '', steward: '', customer: '', phone: '', note: '', status: 'open', billAsked: 0, invoiceNo: '', at: 0 }, o, { items: Array.isArray(o && o.items) ? o.items : [], kots: Array.isArray(o && o.kots) ? o.kots : [] }); },
    orders() { return Store.list('orders').map(o => this.full(o)); },
    find(id) { const o = Store.find('orders', id); return o ? this.full(o) : null; },
    open() { return this.orders().filter(o => o.status === 'open'); },
    live(o) { return o.items.filter(i => !i.void); },
    // Not served yet: what the kitchen still has to cook or the steward to carry
    pending(o) { return this.live(o).filter(i => i.status !== 'served'); },
    nextNo() { const p = this.settings().prefix || 'ORD'; let max = 0; Store.all('orders').forEach(o => { const m = /(\d+)$/.exec(o.no || ''); if (m) max = Math.max(max, +m[1]); }); return p + '-' + String(max + 1).padStart(4, '0'); },
    nextKot() { let max = 0; Store.all('orders').forEach(o => (o.kots || []).forEach(k => { max = Math.max(max, num(k.n)); })); return max + 1; },
    where(o) { return o.type === 'Dine-in' ? 'Table ' + (o.table || '-') : o.type + (o.customer ? ' · ' + o.customer : ''); },
    // The employee the login belongs to, else the name of the login: who takes the order
    me() { const e = global.HR && HR.myEmployee ? HR.myEmployee() : null; return (e && e.name) || (App.user ? String(App.user.name || '').trim() : '') || ''; },
    staff() { return global.HR && HR.employees ? HR.employees().map(e => e.name).filter(Boolean) : []; },
    // The menu: the dishes of the item master and the starter dishes (a hotel's own restaurant gets the food set too)
    menu() { return U.isRestaurantCo(Store.company()) ? Quick.items() : Quick.items('food'); },
    // What an order comes to: the prices are what the guest pays, the GST is inside them
    amount(o, lines) { const l = lines || this.live(o), total = r2(sum(l, i => num(i.qty) * num(i.rate))), before = r2(sum(l, i => num(i.qty) * Biz.exclRate(i.rate, i.gst))); return { qty: sum(l, i => i.qty), total, before, tax: r2(total - before) }; },
    // Where the kitchen is with an order, in a few words
    kitchenText(o) { const l = this.live(o), n = (s) => l.filter(i => i.status === s).length, a = n('new'), c = n('cooking'), r = n('ready'); return !l.length ? '-' : !(a + c + r) ? '<span class="pill">All served</span>' : [r ? '<span class="pill ok">' + r + ' ready</span>' : '', c ? '<span class="pill warn">' + c + ' preparing</span>' : '', a ? '<span class="pill">' + a + ' ordered</span>' : ''].filter(Boolean).join(' '); },
    // head: something of the order itself changed (the table, the steward, the bill asked for, billed, cancelled), not only its dishes
    save(o, head) { o.updatedAt = Date.now(); if (head) o.hAt = o.updatedAt; return Store.update('orders', o); },
    /* Two saves of one order, made on two devices before either had the other's (a steward adds a round while the chef
       marks the first one ready): sync used to keep the later save whole and lose the other. They are merged instead
       (AppFormat.doc.order calls this whenever an order arrives; sync.js sends the result up when it differs):
         - the dishes of both, by their id; a dish both have is as far along as either says (ordered < preparing <
           ready < served), and cancelled if either cancelled it;
         - the KOTs of both, by their number;
         - billed or cancelled wins over open (an order reopened by deleting its invoice counts its reopenings, and
           the higher count wins); the table, steward, covers, customer and the bill asked for are the later save's.
       The result is the same whichever side is merged into which, so two devices settle on one order. */
    merge(a, b) {
      const A = this.full(a), B = this.full(b), rank = (s) => Math.max(0, ISTAT.findIndex(x => x[0] === s));
      const t = (o) => num(o.hAt) || num(o.createdAt), tie = (x, y) => JSON.stringify(x) >= JSON.stringify(y);
      const later = t(A) > t(B) ? A : t(B) > t(A) ? B : (tie(A, B) ? A : B);
      const shut = (o) => o.status === 'billed' && o.invoiceNo ? 2 : o.status === 'cancelled' ? 1 : 0;
      const closer = num(A.reopened) !== num(B.reopened) ? (num(A.reopened) > num(B.reopened) ? A : B) : shut(A) !== shut(B) ? (shut(A) > shut(B) ? A : B) : later;
      const out = Object.assign({}, later === A ? B : A, later);
      ['status', 'invoiceNo', 'billedAt', 'billedBy', 'payMode', 'discount', 'total', 'cancelWhy', 'cancelBy', 'reopened', 'billedIds', 'moreInvoices'].forEach(k => { if (closer[k] === undefined) delete out[k]; else out[k] = closer[k]; });
      if (out.status !== 'open') out.billAsked = 0;
      const items = new Map();
      A.items.concat(B.items).forEach(i => {
        const x = items.get(i.id); if (!x) { items.set(i.id, Object.assign({}, i)); return; }
        const hi = rank(i.status) > rank(x.status) || (rank(i.status) === rank(x.status) && tie(i, x)) ? i : x, m = Object.assign({}, hi === i ? x : i, hi);
        if (x.void || i.void) { const v = x.void && i.void ? (tie(x, i) ? x : i) : x.void ? x : i; Object.assign(m, { void: true, voidWhy: v.voidWhy || '', voidBy: v.voidBy || '', voidAt: v.voidAt || 0 }); }
        items.set(i.id, m);
      });
      out.items = Array.from(items.values()).sort((x, y) => num(x.kot) - num(y.kot) || num(x.at) - num(y.at) || num(x.sl) - num(y.sl) || (String(x.id) < String(y.id) ? -1 : 1));
      const kots = new Map();
      A.kots.concat(B.kots).forEach(k => { const x = kots.get(num(k.n)); if (!x || num(k.at) < num(x.at) || (num(k.at) === num(x.at) && tie(k, x))) kots.set(num(k.n), Object.assign({}, k)); });
      out.kots = Array.from(kots.values()).sort((x, y) => num(x.n) - num(y.n));
      out.updatedAt = Math.max(num(A.updatedAt), num(B.updatedAt)); out.hAt = Math.max(num(A.hAt), num(B.hAt));
      if (!out.updatedAt) delete out.updatedAt; if (!out.hAt) delete out.hAt;
      return out;
    },
    // The server has to let the roles that work like Sales save orders (extras.sql): said once, where the place is set up
    capHint() { return Store.cid && Companies.role() === 'sales' && !Companies.cap('sales_orders') ? '<div class="card white"><div class="bd"><div class="hint" style="margin:0">' + icon('alert') + ' Your role reads the orders here but cannot save them yet: the server has to be given the rule for restaurant orders (server/supabase/extras.sql, run once by the owner). The owner, an admin and an accountant work as usual.</div></div></div>' : ''; },
    tabs(on) { const all = [['rorder', 'Take Order'], ['kitchen', 'Kitchen (KOT)'], ['rbilling', 'Billing'], ['rsetup', 'Tables & Settings']].filter(t => Companies.mayOpen(t[0])); return all.length > 1 ? '<div class="btnrow" style="margin-bottom:12px">' + all.map(t => '<button class="btn sm ' + (t[0] === on ? 'blue' : 'outline') + '" data-rs-go="' + t[0] + '">' + t[1] + '</button>').join('') + '</div>' : ''; },
    wireTabs(root) { App.wireBack(root); $$('[data-rs-go]', root).forEach(b => b.onclick = () => App.go(b.dataset.rsGo)); },

    // ------------------------------------------------------------ Take Order: the floor
    orderScreen(p) {
      if (p.o || p.t || p.type) return this.pad(p);
      const st = this.settings(), open = this.open(), may = this.mayOrders();
      const at = (id) => open.find(o => o.tableId === id) || null;
      const busy = st.tables.filter(t => at(t.id)).length, ready = sum(this.orders().filter(o => o.status !== 'cancelled'), o => this.live(o).filter(i => i.status === 'ready').length);
      const tile = (t) => {
        const o = at(t.id); if (!o) return '<button class="rs-table" data-t="' + esc(t.id) + '"><b>' + esc(t.name) + '</b><span class="s">Free' + (num(t.seats) ? ' · ' + num(t.seats) + ' seats' : '') + '</span></button>';
        const a = this.amount(o), rdy = this.live(o).some(i => i.status === 'ready');
        return '<button class="rs-table ' + (o.billAsked ? 'bill' : rdy ? 'ready' : 'busy') + '" data-o="' + esc(o.id) + '"><b>' + esc(t.name) + '</b><span class="s">' + esc(o.no) + ' · ' + ago(o.at || o.createdAt) + (o.steward ? ' · ' + esc(o.steward) : '') + '</span>' +
          '<span class="s">' + (o.billAsked ? '<span class="pill bad">Bill asked</span>' : rdy ? '<span class="pill ok">Ready to serve</span>' : num(a.qty) + ' item' + (num(a.qty) === 1 ? '' : 's') + (num(o.pax) ? ' · ' + num(o.pax) + ' pax' : '')) + '</span><span class="a">' + money(a.total) + '</span></button>';
      };
      const secs = []; st.tables.forEach(t => { const s = String(t.section || '').trim() || 'Tables'; let g = secs.find(x => x.name === s); if (!g) secs.push(g = { name: s, tables: [] }); g.tables.push(t); });
      // Orders without a table of the floor: takeaway, delivery, and a table that was since taken off the settings
      const others = open.filter(o => !st.tables.some(t => t.id === o.tableId));
      // Paid before everything was served (a takeaway paid at the counter): still to be handed over
      const paid = this.orders().filter(o => o.status === 'billed' && this.pending(o).length);
      const row = (o) => { const a = this.amount(o); return '<tr><td data-l="No"><a href="#" data-o="' + esc(o.id) + '">' + esc(o.no) + '</a>' + (this.unbilled(o).length ? ' <span class="pill bad">Not on the bill</span>' : '') + '</td><td data-l="Order">' + esc(this.where(o)) + (o.phone ? '<div class="small muted">' + esc(o.phone) + '</div>' : '') + '</td><td data-l="Steward">' + esc(o.steward || '-') + '</td><td data-l="Since">' + ago(o.at || o.createdAt) + '</td><td data-l="Kitchen">' + this.kitchenText(o) + '</td><td class="num" data-l="Amount"><b>' + money(a.total) + '</b></td><td class="actions" data-l=""><button class="btn sm outline" data-o="' + esc(o.id) + '">Open</button></td></tr>'; };
      const list = (title, rows, id) => rows.length ? '<div class="section-title">' + title + ' (' + rows.length + ')</div><div class="tablewrap"><table class="list cards" id="' + id + '"><thead><tr><th>No</th><th>Order</th><th>Steward</th><th>Since</th><th>Kitchen</th><th class="num">Amount</th><th></th></tr></thead><tbody>' + rows.map(row).join('') + '</tbody></table></div>' : '';
      const root = App.view(App.header('Take Order', may ? '<div class="btnrow" style="margin:0"><button class="btn sm green" id="rsTake">+ Takeaway</button><button class="btn sm outline" id="rsDeliver">+ Delivery</button></div>' : '') + this.tabs('rorder') + this.capHint() +
        '<div class="istats">' + stat('Tables', st.tables.length) + stat('Occupied', busy, busy ? 'warn' : '') + stat('Free', st.tables.length - busy, 'ok') + stat('Ready to serve', ready, ready ? 'ok' : '') + stat('Open orders', open.length) + stat('Bill asked', open.filter(o => o.billAsked).length, open.some(o => o.billAsked) ? 'bad' : '') + '</div>' +
        (st.tables.length ? secs.map(g => '<div class="section-title">' + esc(g.name) + '</div><div class="rs-floor">' + g.tables.map(tile).join('') + '</div>').join('')
          : '<div class="card white"><div class="bd"><div class="hint" style="margin:0">No tables yet: add them under <a href="#" data-rs-go="rsetup">Tables &amp; Settings</a>' + (this.maySetup() ? '' : ' (the owner, an admin or an accountant does this)') + '. Takeaway and delivery orders need no table.</div></div></div>') +
        list('Takeaway, delivery and other open orders', others, 'rsOthers') + list('Paid, still to be served', paid, 'rsPaid') +
        '<div class="hint" style="margin-top:14px">Tap a free table to start its order, an occupied one to add to it. Green: free. Amber: an order is running. Blue: the kitchen has something ready to serve. Red: the bill was asked for.</div>');
      this.wireTabs(root);
      $$('[data-t]', root).forEach(b => b.onclick = () => may ? App.go('rorder', { t: b.dataset.t }) : UI.toast(Companies.readOnlyText('orders'), 4000));
      $$('[data-o]', root).forEach(b => b.onclick = (e) => { e.preventDefault(); App.go('rorder', { o: b.dataset.o }); });
      if ($('#rsTake')) $('#rsTake').onclick = () => App.go('rorder', { type: 'Takeaway' });
      if ($('#rsDeliver')) $('#rsDeliver').onclick = () => App.go('rorder', { type: 'Delivery' });
    },

    // ------------------------------------------------------------ Take Order: the pad of one order
    pad(p) {
      const st = this.settings(), may = this.mayOrders();
      let o = p.o ? this.find(p.o) : null;
      if (p.o && !o) { UI.toast('That order is no longer there'); return App.go('rorder'); }
      const table = !o && p.t ? st.tables.find(t => t.id === p.t) : null;
      if (p.t && !o) { const running = this.open().find(x => x.tableId === p.t); if (running) return App.go('rorder', { o: running.id }); if (!table) return App.go('rorder'); }
      const type = o ? o.type : table ? 'Dine-in' : TYPES.includes(p.type) ? p.type : 'Takeaway', dine = type === 'Dine-in';
      const key = o ? 'o:' + o.id : table ? 't:' + table.id : 'n:' + type, locked = !!o && o.status !== 'open';
      const d = pads[key] || (pads[key] = { lines: [], pax: o ? o.pax : '', steward: o ? o.steward : this.me(), customer: o ? o.customer : '', phone: o ? o.phone : '', note: o ? o.note : '' });
      // Nothing new on the pad: what the order itself says now (another device may have changed it)
      if (o && !d.lines.length) Object.assign(d, { pax: o.pax, steward: o.steward, customer: o.customer, phone: o.phone });
      let menu = this.menu(), cat = 'All';
      const title = o ? o.no + ' · ' + this.where(o) : 'New order · ' + (table ? 'Table ' + table.name : type);
      const root = App.view('<div class="page-h"><button class="back" id="rsBack">‹ Back to the tables</button></div><div class="page-h"><h2>' + esc(title) + '</h2>' + (o ? '<div>' + (o.status === 'billed' ? '<span class="pill ok">Billed ' + esc(o.invoiceNo) + '</span>' + (this.unbilled(o).length ? ' <span class="pill bad">Not on the bill</span>' : '') : o.status === 'cancelled' ? '<span class="pill bad">Cancelled</span>' : o.billAsked ? '<span class="pill bad">Bill asked</span>' : '<span class="pill warn">Running ' + ago(o.at || o.createdAt) + '</span>') + '</div>' : '') + '</div>' + this.capHint() +
        '<div class="rs-pad"><div class="card white"><div class="bd">' + (locked || !may ? '<div class="hint" style="margin:0">' + (locked ? 'This order is ' + (o.status === 'billed' ? 'billed' : 'cancelled') + ': nothing more is added to it.' : esc(Companies.readOnlyText('orders'))) + '</div>' :
          '<div class="qbar"><input id="rsSearch" placeholder="Search the menu..."><button class="btn sm outline" id="rsDish">+ Add Dish</button></div><div class="rs-cats" id="rsCats"></div><div class="rs-dishes" id="rsDishes"></div>') + '</div></div>' +
        '<div class="card white rs-ticket"><div class="bd"><div class="grid2">' +
          UI.field('Steward', UI.input('rsSteward', d.steward, { list: 'rsStaffDl', placeholder: 'Who takes the order', disabled: locked || !may }) + UI.datalist('rsStaffDl', this.staff())) +
          (dine ? UI.field('PAX (covers)', UI.input('rsPax', d.pax, { type: 'number', attrs: ' min="0" step="1"', disabled: locked || !may })) : UI.field('Phone', UI.input('rsPhone', d.phone, { attrs: ' inputmode="tel"', disabled: locked || !may }))) +
          (dine ? '' : UI.field('Customer', UI.input('rsCust', d.customer, { placeholder: type === 'Delivery' ? 'Name and address' : 'Name', disabled: locked || !may }), { span: true })) + '</div>' +
          '<div id="rsTicket"></div></div></div></div>');
      $('#rsBack').onclick = () => App.go('rorder');
      const again = () => App.go('rorder', p);
      // What was typed about the order: kept with the draft, and on the order itself once it exists
      const meta = () => { if ($('#rsSteward')) d.steward = $('#rsSteward').value.trim(); if ($('#rsPax')) d.pax = $('#rsPax').value.trim(); if ($('#rsPhone')) d.phone = $('#rsPhone').value.trim(); if ($('#rsCust')) d.customer = $('#rsCust').value.trim(); };
      const keepMeta = () => { meta(); if (!o || locked || !may) return; const f = this.find(o.id); if (!f) return; if (f.steward === d.steward && String(f.pax) === String(d.pax) && f.phone === d.phone && f.customer === d.customer) return; Object.assign(f, { steward: d.steward, pax: d.pax, phone: d.phone, customer: d.customer }); this.save(f, true); o = f; };
      ['rsSteward', 'rsPax', 'rsPhone', 'rsCust'].forEach(id => { if ($('#' + id)) $('#' + id).onchange = keepMeta; });

      const drawTicket = () => {
        const sent = o ? o.items : [], a = this.amount(o || { items: [] }, sent.filter(i => !i.void).concat(d.lines));
        const sentHtml = sent.length ? '<div class="small muted" style="margin-top:10px;font-weight:700;text-transform:uppercase">Sent to the kitchen</div>' + sent.map(i => '<div class="rs-line' + (i.void ? ' void' : '') + '"><span class="q">' + num(i.qty) + ' ×</span><div class="n">' + esc(i.name) + '<small>' + esc(kotNo(i.kot)) + (i.note ? ' · ' + esc(i.note) : '') + (i.void ? ' · cancelled' + (i.voidWhy ? ': ' + esc(i.voidWhy) : '') : '') + '</small></div>' +
          (i.void ? '' : pill(ISTAT, i.status) + (may && i.status !== 'served' ? '<button class="btn sm ' + (i.status === 'ready' ? 'green' : 'outline') + '" data-serve="' + esc(i.id) + '">Serve</button>' : '') + (!locked && this.mayVoid() ? UI.ibtn('trash', 'Cancel this dish', 'data-void="' + esc(i.id) + '"', 'red') : '')) + '</div>').join('') : '';
        const newHtml = d.lines.length ? '<div class="small muted" style="margin-top:10px;font-weight:700;text-transform:uppercase">New, not sent yet</div>' + d.lines.map((l, n) => '<div class="rs-line"><div class="n"><a href="#" data-note="' + n + '" title="A note for the kitchen">' + esc(l.name) + '</a><small>' + esc(l.note || 'Tap the name for a note (less spicy, no onion ...)') + '</small></div><div class="mstep"><button data-less="' + n + '" aria-label="Less">−</button><b>' + num(l.qty) + '</b><button data-more="' + n + '" aria-label="More">+</button></div><span class="q">' + money(num(l.qty) * num(l.rate)) + '</span></div>').join('') : '';
        const rdy = sent.some(i => !i.void && i.status === 'ready');
        $('#rsTicket').innerHTML = (sentHtml + newHtml || '<div class="empty" style="padding:26px 10px">' + (locked || !may ? 'Nothing on this order.' : 'Tap a dish to put it on the order.') + '</div>') +
          '<div style="margin-top:10px"><div class="rs-sum"><span>Items</span><span>' + num(a.qty) + '</span></div>' + (Biz.chargesGst() ? '<div class="rs-sum"><span>Before GST</span><span>' + money(a.before) + '</span></div><div class="rs-sum"><span>GST</span><span>' + money(a.tax) + '</span></div>' : '') + '<div class="rs-sum tot"><span>Total</span><span id="rsTotal">' + money(a.total) + '</span></div></div>' +
          (locked || !may ? (may && rdy ? '<div class="btnrow"><button class="btn green" id="rsServeAll">Serve all that is ready</button></div>' : '') : '<div class="btnrow"><button class="btn green" id="rsSend"' + (d.lines.length ? '' : ' disabled') + '>' + icon('dish') + ' Send to kitchen (KOT)</button>' + (rdy ? '<button class="btn blue" id="rsServeAll">Serve all that is ready</button>' : '') + '</div>' +
            (o ? '<div class="btnrow">' + '<button class="btn sm outline" id="rsAsk">' + (this.mayBill() ? 'Bill this order' : o.billAsked ? 'Bill asked ' + clock(o.billAsked) : 'Ask for the bill') + '</button><button class="btn sm outline" id="rsKots">Print KOT</button>' + (dine && st.tables.length > 1 ? '<button class="btn sm outline" id="rsMove">Change table</button>' : '') + (this.mayVoid() ? '<button class="btn sm red outline" id="rsCancel">Cancel order</button>' : '') + '</div>' : ''));
        const fresh = () => { const f = this.find(o.id); if (!f) { UI.toast('That order is no longer there'); App.go('rorder'); return null; } return f; };
        $$('[data-less]', root).forEach(b => b.onclick = () => { const l = d.lines[+b.dataset.less]; l.qty = num(l.qty) - 1; if (l.qty <= 0) d.lines.splice(+b.dataset.less, 1); drawTicket(); drawDishes(); });
        $$('[data-more]', root).forEach(b => b.onclick = () => { d.lines[+b.dataset.more].qty = num(d.lines[+b.dataset.more].qty) + 1; drawTicket(); drawDishes(); });
        $$('[data-note]', root).forEach(b => b.onclick = (e) => { e.preventDefault(); const l = d.lines[+b.dataset.note]; UI.prompt('Note for the kitchen', l.name, l.note || '', (v) => { l.note = String(v || '').trim(); drawTicket(); }, { okLabel: 'Save' }); });
        $$('[data-serve]', root).forEach(b => b.onclick = () => { const f = fresh(); if (!f) return; const i = f.items.find(x => x.id === b.dataset.serve); if (i) { i.status = 'served'; i.servedAt = Date.now(); this.save(f); } o = f; drawTicket(); });
        if ($('#rsServeAll')) $('#rsServeAll').onclick = () => { const f = fresh(); if (!f) return; f.items.forEach(i => { if (!i.void && i.status === 'ready') { i.status = 'served'; i.servedAt = Date.now(); } }); this.save(f); o = f; UI.toast('Served', 2000, 'ok'); drawTicket(); };
        $$('[data-void]', root).forEach(b => b.onclick = () => { const f = fresh(); if (!f) return; const i = f.items.find(x => x.id === b.dataset.void); if (!i) return; UI.prompt('Cancel ' + num(i.qty) + ' × ' + i.name, 'Reason', '', (v) => { Object.assign(i, { void: true, voidWhy: String(v || '').trim(), voidBy: this.me(), voidAt: Date.now() }); this.save(f); o = f; UI.toast(i.name + ' cancelled: the kitchen sees it struck out', 3500); drawTicket(); }, { okLabel: 'Cancel the dish' }); });
        if ($('#rsSend')) $('#rsSend').onclick = () => {
          meta(); if (!d.lines.length) return;
          const now = Date.now(), n = this.nextKot(), f = o ? fresh() : this.full({ id: U.uid(), no: this.nextNo(), date: U.today(), type, tableId: table ? table.id : '', table: table ? table.name : '', at: now });
          if (!f) return; if (f.status !== 'open') { UI.toast('This order is ' + f.status + ' already'); return again(); }
          Object.assign(f, { steward: d.steward, pax: d.pax, phone: d.phone, customer: d.customer });
          f.kots = f.kots.concat([{ n, at: now, by: d.steward || this.me() }]);
          f.items = f.items.concat(d.lines.map((l, sl) => ({ id: U.uid(), sl, name: l.name, hsn: l.hsn || '', gst: String(l.gst), rate: num(l.rate), qty: num(l.qty), note: l.note || '', kot: n, status: 'new', at: now })));
          f.billAsked = 0;
          if (!this.mayOrders() || this.save(f, true) === false) return;
          delete pads[key];
          if (st.kotPrint) this.printKot(f, n);
          UI.toast(kotNo(n) + ' sent to the kitchen: ' + this.where(f) + ' (' + f.no + ')', 3500, 'ok'); App.go('rorder');
        };
        if ($('#rsAsk')) $('#rsAsk').onclick = () => { keepMeta(); if (d.lines.length) { UI.toast('Send the new dishes to the kitchen first, or take them off'); return; } if (this.mayBill()) return App.go('rbilling', { o: o.id }); const f = fresh(); if (!f) return; f.billAsked = Date.now(); this.save(f, true); UI.toast('The cashier has been asked for the bill of ' + this.where(f), 3500, 'ok'); App.go('rorder'); };
        if ($('#rsKots')) $('#rsKots').onclick = () => { const ks = o.kots.slice().reverse(); if (ks.length === 1) return this.printKot(o, ks[0].n); UI.menu('Print KOT', ks.map(k => kotNo(k.n) + ' · ' + clock(k.at)), (i) => this.printKot(o, ks[i].n)); };
        if ($('#rsMove')) $('#rsMove').onclick = () => { const free = st.tables.filter(t => !this.open().some(x => x.tableId === t.id)); if (!free.length) { UI.toast('No table is free'); return; } UI.menu('Move ' + o.no + ' to', free.map(t => 'Table ' + t.name + (t.section ? ' · ' + t.section : '')), (i) => { const f = fresh(); if (!f) return; f.tableId = free[i].id; f.table = free[i].name; this.save(f, true); UI.toast(f.no + ' moved to table ' + f.table, 3000, 'ok'); again(); }); };
        if ($('#rsCancel')) $('#rsCancel').onclick = () => UI.prompt('Cancel order ' + o.no, 'Reason', '', (v) => { const f = fresh(); if (!f) return; f.status = 'cancelled'; f.cancelWhy = String(v || '').trim(); f.cancelBy = this.me(); f.items.forEach(i => { if (!i.void) { i.void = true; i.voidWhy = 'Order cancelled'; i.voidAt = Date.now(); } }); this.save(f, true); delete pads[key]; UI.toast('Order ' + f.no + ' cancelled'); App.go('rorder'); }, { okLabel: 'Cancel the order' });
      };
      const drawDishes = () => {
        if (!$('#rsDishes')) return;
        const q = $('#rsSearch').value.trim().toLowerCase(), cats = ['All'].concat(Array.from(new Set(menu.map(x => String(x.category || '').trim() || 'Catalog'))));
        if (!cats.includes(cat)) cat = 'All';
        $('#rsCats').innerHTML = cats.map(c => '<button class="btn sm ' + (c === cat ? 'blue' : 'outline') + '" data-cat="' + esc(c) + '">' + esc(c) + '</button>').join('');
        const shown = menu.filter(x => (cat === 'All' || (String(x.category || '').trim() || 'Catalog') === cat) && (!q || x.name.toLowerCase().includes(q) || (x.code && String(x.code).toLowerCase().includes(q))));
        const on = (name) => sum(d.lines.filter(l => l.name === name), l => l.qty);
        $('#rsDishes').innerHTML = shown.map(x => '<button class="rs-dish" data-dish="' + esc(x.name) + '"><b>' + esc(x.name) + '</b><span>' + money(x.rate) + '</span>' + (on(x.name) ? '<i>' + on(x.name) + '</i>' : '') + '</button>').join('') || '<div class="empty">' + (q ? 'No dish found.' : 'The menu is empty: + Add Dish.') + '</div>';
        $$('[data-cat]', root).forEach(b => b.onclick = () => { cat = b.dataset.cat; drawDishes(); });
        $$('[data-dish]', root).forEach(b => b.onclick = () => { const x = menu.find(m => m.name === b.dataset.dish); if (!x) return; const l = d.lines.find(y => y.name === x.name && !y.note); if (l) l.qty = num(l.qty) + 1; else d.lines.push({ name: x.name, hsn: x.hsn || '', gst: x.gst, rate: num(x.rate), qty: 1, note: '' }); drawTicket(); drawDishes(); });
      };
      if ($('#rsSearch')) { $('#rsSearch').addEventListener('input', drawDishes); $('#rsDish').onclick = () => Quick.editItem(null, () => { menu = this.menu(); drawDishes(); }); }
      drawDishes(); drawTicket();
    },
    // The slip the kitchen gets for one KOT: what to cook, for which table, from whom
    printKot(o, n) {
      const k = o.kots.find(x => num(x.n) === num(n)) || { n, at: Date.now(), by: o.steward }, lines = o.items.filter(i => num(i.kot) === num(n));
      const css = '@page { size: 80mm 297mm; margin: 0; } html, body { margin: 0; padding: 0; background: #fff; } .k { width: 80mm; padding: 3mm 3mm 8mm; font-family: "Courier New", Courier, monospace; font-size: 11pt; line-height: 1.4; color: #000; } .c { text-align: center; } .b { font-weight: 700; } .big { font-size: 16pt; } .hr { border-top: 1px dashed #000; margin: 4px 0; } .r { display: flex; gap: 8px; } .r b { flex: none; min-width: 10mm; } .x { text-decoration: line-through; } small { display: block; padding-left: 12mm; font-size: 9.5pt; }';
      Print.show('<!doctype html><html><head><meta charset="utf-8"><title>' + esc(kotNo(n) + ' ' + o.no) + '</title><style>' + css + '</style></head><body><div class="k"><div class="c b">' + esc(Store.company().name || '') + '</div><div class="c big b">' + esc(kotNo(n)) + '</div><div class="c b">' + esc(this.where(o)) + '</div><div class="hr"></div>' +
        '<div>Order: ' + esc(o.no) + ' · ' + esc(o.type) + '</div><div>Time: ' + esc(o.date) + ' ' + clock(k.at) + '</div>' + (k.by ? '<div>Steward: ' + esc(k.by) + '</div>' : '') + (num(o.pax) ? '<div>PAX: ' + num(o.pax) + '</div>' : '') + '<div class="hr"></div>' +
        lines.map(i => '<div class="r' + (i.void ? ' x' : '') + '"><b>' + num(i.qty) + ' x</b><span>' + esc(i.name) + '</span></div>' + (i.note ? '<small>** ' + esc(i.note) + '</small>' : '') + (i.void ? '<small>CANCELLED</small>' : '')).join('') +
        '<div class="hr"></div><div>Items: ' + lines.filter(i => !i.void).length + ' · Qty: ' + sum(lines.filter(i => !i.void), i => i.qty) + '</div></div></body></html>');
    },

    // ------------------------------------------------------------ Kitchen: the KOT board
    /* A ticket is one KOT of one order with something still to be served. It stands under New until the kitchen takes
       it up, under Preparing while something of it is being cooked, under Ready when all that is left of it waits to
       be carried to the table. A cancelled dish stays on its ticket, struck out, so that the kitchen stops cooking it. */
    tickets() {
      const out = [];
      this.orders().filter(o => o.status !== 'cancelled').forEach(o => o.kots.forEach(k => {
        const all = o.items.filter(i => num(i.kot) === num(k.n)), left = all.filter(i => !i.void && i.status !== 'served'); if (!left.length) return;
        out.push({ o, n: k.n, at: k.at, by: k.by, lines: all.filter(i => i.void || i.status !== 'served'), left, state: left.every(i => i.status === 'ready') ? 'ready' : left.some(i => i.status !== 'new') ? 'cooking' : 'new' });
      }));
      return out.sort((a, b) => num(a.at) - num(b.at));
    },
    // The whole of a ticket, or one dish of it, moved on: new > cooking > ready > served
    advance(orderId, n, itemId, to) {
      const f = this.find(orderId); if (!f) return false; const now = Date.now(), next = { new: 'cooking', cooking: 'ready', ready: 'ready' };
      f.items.forEach(i => { if (i.void || i.status === 'served' || num(i.kot) !== num(n) || (itemId && i.id !== itemId)) return; const s = to || next[i.status] || 'cooking'; if (to && ISTAT.findIndex(x => x[0] === i.status) >= ISTAT.findIndex(x => x[0] === to)) return; i.status = s; if (s === 'cooking') i.cookAt = now; if (s === 'ready') i.readyAt = now; if (s === 'served') i.servedAt = now; });
      return this.save(f) !== false;
    },
    kitchenScreen() {
      const st = this.settings(), may = this.mayOrders(), all = this.tickets();
      const cols = [['new', 'New'], ['cooking', 'Preparing'], ['ready', 'Ready to serve']].map(c => ({ key: c[0], title: c[1], list: all.filter(t => t.state === c[0]) }));
      // What is still to be cooked, added up over every ticket: the chef's "all day" count
      const todo = new Map(); all.forEach(t => t.left.forEach(i => { if (i.status !== 'ready') todo.set(i.name, (todo.get(i.name) || 0) + num(i.qty)); }));
      const waiting = all.filter(t => t.state !== 'ready'), oldest = waiting.length ? mins(waiting[0].at) : 0;
      const card = (t) => {
        const m = mins(t.at), cls = t.state === 'ready' ? 'ok' : m >= st.lateMin ? 'bad' : m >= st.warnMin ? 'warn' : '';
        return '<div class="rs-kot ' + cls + '" data-kot="' + esc(t.o.id) + '|' + t.n + '"><div class="h"><span>' + esc(kotNo(t.n)) + ' · ' + esc(this.where(t.o)) + '</span><span>' + ago(t.at) + '</span></div>' +
          '<div class="b"><div class="small muted">' + esc(t.o.no) + ' · ' + esc(t.o.type) + (t.by ? ' · ' + esc(t.by) : '') + ' · ' + clock(t.at) + (t.o.status === 'billed' ? ' · paid' : '') + '</div>' + (t.left.some(i => this.unbilled(t.o).some(u => u.id === i.id)) ? '<div>' + '<span class="pill bad">Not on the bill</span>' + '</div>' : '') +
          t.lines.map(i => '<button class="rs-kit ' + (i.void ? 'void' : i.status) + '" data-item="' + esc(i.id) + '"' + (i.void || !may ? ' disabled' : '') + ' title="' + (i.void ? 'Cancelled' : 'Tap to move this dish on') + '"><span class="q">' + num(i.qty) + ' ×</span><span class="n"' + (i.void ? ' style="text-decoration:line-through"' : '') + '>' + esc(i.name) + (i.note ? '<small>' + esc(i.note) + '</small>' : '') + (i.void ? '<small>CANCELLED' + (i.voidWhy ? ': ' + esc(i.voidWhy) : '') + '</small>' : '') + '</span>' + (i.void ? '' : pill(ISTAT, i.status)) + '</button>').join('') + '</div>' +
          '<div class="f">' + (may ? (t.state === 'new' ? '<button class="btn sm blue" data-all="cooking">Start preparing</button>' : '') + (t.state !== 'ready' ? '<button class="btn sm green" data-all="ready">All ready</button>' : '<button class="btn sm green" data-all="served">Served</button>') : '') + '<button class="btn sm outline" data-print>Print KOT</button></div></div>';
      };
      const root = App.view(App.header('Kitchen (KOT)', '<div class="btnrow" style="margin:0"><button class="btn sm outline" id="rsRefresh">Refresh</button></div>') + this.tabs('kitchen') + this.capHint() +
        '<div class="istats">' + cols.map(c => stat(c.title, c.list.length, c.key === 'ready' ? 'ok' : c.key === 'cooking' ? 'warn' : '')).join('') + stat('Oldest waiting', waiting.length ? oldest + ' min' : '-', oldest >= st.lateMin ? 'bad' : oldest >= st.warnMin ? 'warn' : '') + stat('Dishes to cook', sum(Array.from(todo.values()), v => v)) + '</div>' +
        (todo.size ? '<div class="card white"><div class="bd"><b>To cook now:</b> ' + Array.from(todo).sort((a, b) => b[1] - a[1]).map(x => '<span class="pill" style="margin:2px 4px 2px 0">' + num(x[1]) + ' × ' + esc(x[0]) + '</span>').join('') + '</div></div>' : '') +
        (all.length ? '<div class="rs-board">' + cols.map(c => '<div class="rs-col" data-col="' + c.key + '"><h4><span>' + c.title + '</span><span>' + c.list.length + '</span></h4>' + (c.list.map(card).join('') || '<div class="small muted" style="padding:6px 12px">Nothing here.</div>') + '</div>').join('') + '</div>'
          : '<div class="empty">No order is waiting in the kitchen. A KOT shows here the moment a steward sends it.</div>') +
        '<div class="hint" style="margin-top:14px">A ticket turns amber after ' + st.warnMin + ' minutes and red after ' + st.lateMin + ' (Tables &amp; Settings). The board redraws by itself as orders come in.</div>');
      this.wireTabs(root);
      $('#rsRefresh').onclick = () => App.refresh();
      $$('.rs-kot', root).forEach(el => {
        const [oid, n] = el.dataset.kot.split('|');
        $$('[data-item]', el).forEach(b => b.onclick = () => { if (this.advance(oid, n, b.dataset.item)) App.refresh(); });
        $$('[data-all]', el).forEach(b => b.onclick = () => { if (this.advance(oid, n, '', b.dataset.all)) App.refresh(); });
        $('[data-print]', el).onclick = () => { const o = this.find(oid); if (o) this.printKot(o, n); };
      });
      // The minutes on the tickets move on while the board is up
      clearInterval(ticker);
      ticker = setInterval(() => { if (!App.user || !App.current || App.current.route !== 'kitchen') { clearInterval(ticker); ticker = null; return; } if (!$('#dialogs').children.length && !document.hidden) App.refresh(); }, 30000);
    },

    // ------------------------------------------------------------ Billing: the order becomes the invoice
    // The dishes of an order as the lines of its bill: the same dish at the same price is one line
    billLines(o, items) { const out = []; (items || this.live(o)).forEach(i => { const l = out.find(x => x.name === i.name && num(x.rate) === num(i.rate) && String(x.gst) === String(i.gst)); if (l) l.qty = num(l.qty) + num(i.qty); else out.push({ name: i.name, hsn: i.hsn || '', gst: String(i.gst), rate: num(i.rate), qty: num(i.qty) }); }); return out; },
    /* The dishes of a billed order that are not on its bill. An order is billed with the dishes it had on the cashier's
       device (billedIds); a round the steward sent at that very moment, from a device that did not yet know of the
       bill, joins the order when the two saves are merged (merge, above) and would otherwise be served and never paid
       for. They are shown on Billing, on the kitchen ticket and on the order, and billed by a second invoice
       (settle with extra, moreInvoices). An order billed before billedIds were kept has none. */
    unbilled(o) { if (o.status !== 'billed' || !Array.isArray(o.billedIds)) return []; return this.live(o).filter(i => !o.billedIds.includes(i.id)); },
    /* Settle: the invoice of the order, saved as it stands. A restaurant's service is supplied where the restaurant is
       (IGST Act s.12(4)), so the tax is the restaurant's own state's whatever the guest's GSTIN says. opt: { name, phone,
       gstin, discount (%), pay (Cash, UPI, Card, Credit) }. extra: the dishes that came after the bill, as a second
       invoice of the same order. Answers the saved invoice, or null. */
    settle(orderId, opt, extra) {
      const o = this.find(orderId); if (!o || o.status !== (extra ? 'billed' : 'open')) { UI.toast(extra ? 'That order has nothing left to bill' : 'That order is not open any more'); return null; }
      // (dishes that already have a second invoice of their own are not billed again when the first is made again)
      const later = (o.moreInvoices || []).reduce((l, m) => l.concat(m.ids || []), []), dishes = extra ? this.unbilled(o) : this.live(o).filter(i => !later.includes(i.id));
      const lines = this.billLines(o, dishes); if (!lines.length) { UI.toast('Nothing on this order to bill'); return null; }
      if (!this.mayBill()) { UI.toast(Companies.readOnlyText('invoices'), 4500); return null; }
      const disc = Math.min(100, Math.max(0, num(opt.discount))), pay = pick(PAY, opt.pay), inv = Invoice.blank();
      inv.payment = pay[1];
      inv.buyer = Object.assign({}, inv.buyer, { name: String(opt.name || '').trim(), phone: String(opt.phone || '').trim(), gstin: String(opt.gstin || '').trim().toUpperCase() });
      inv.sameShip = true;
      inv.other = Object.assign({}, inv.other, { table: o.type === 'Dine-in' ? o.table : o.type, steward: o.steward || '', pax: String(o.pax || ''), reference: o.no, info: [extra ? 'Added after bill ' + o.invoiceNo : '', pay[0] !== pay[1] ? 'Paid by ' + pay[0] : '', disc ? 'Discount ' + disc + '%' : ''].filter(Boolean).join(', ') });
      inv.items = lines.map((l, n) => ({ sl: n + 1, desc: l.name, hsn: l.hsn, gst: String(l.gst), inc: false, qty: l.qty, uqc: 'NOS', rate: Biz.exclRate(r2(l.rate * (1 - disc / 100)), l.gst), taxable: 0, totalIncl: 0, subSerial: '', subDesc: '', subInfo: '' }));
      inv.restOrder = o.id;
      const saved = Invoice.auto(inv); if (!saved) return null;
      const amount = num(saved.totals.rounded) || num(saved.totals.grand), ids = dishes.map(i => i.id);
      if (extra) Object.assign(o, { billedIds: o.billedIds.concat(ids), moreInvoices: (o.moreInvoices || []).concat([{ no: saved.no, ids, total: amount, at: Date.now(), payMode: pay[0] }]), total: r2(num(o.total) + amount) });
      else Object.assign(o, { status: 'billed', invoiceNo: saved.no, billedAt: Date.now(), billedBy: this.me(), payMode: pay[0], discount: disc, total: r2(amount + sum(o.moreInvoices || [], m => m.total)), billAsked: 0, billedIds: ids.concat(later) });
      if (opt.name) o.customer = String(opt.name).trim(); if (opt.phone) o.phone = String(opt.phone).trim();
      this.save(o, true); delete pads['o:' + o.id];
      return saved;
    },
    printBill(inv) { const c = Store.company(), layout = c.pdfLayoutSet ? (+c.pdfLayout || 0) : 2; Print.open(inv, c, layout, Invoice.paperOf(c, layout)); },
    billDialog(orderId, then, extra) {
      const o = this.find(orderId); if (!o || o.status !== (extra ? 'billed' : 'open')) { UI.toast(extra ? 'That order has nothing left to bill' : 'That order is not open any more'); return; }
      const lines = this.billLines(o, extra ? this.unbilled(o) : null), left = extra ? 0 : this.pending(o).length, gstOn = Biz.chargesGst();
      if (!lines.length) { UI.toast('Nothing on this order to bill'); return; }
      const figures = (disc) => { const l = lines.map(x => Object.assign({}, x, { rate: r2(x.rate * (1 - disc / 100)) })), a = this.amount(o, l), gross = r2(sum(lines, x => x.qty * x.rate)); return { gross, off: r2(gross - a.total), before: a.before, tax: a.tax, total: Math.round(a.total) }; };
      const bg = UI.modal({ title: (extra ? 'Bill what was added to ' : 'Bill ') + o.no + ' · ' + this.where(o), wide: true, focus: false,
        body: (extra ? '<div class="hint" style="margin:0 0 10px">' + icon('alert') + ' These dishes were sent to the kitchen as the order was being billed, so they are not on invoice ' + esc(o.invoiceNo) + '. They are billed here by an invoice of their own.</div>' : '') + (left ? '<div class="hint" style="margin:0 0 10px">' + icon('alert') + ' ' + left + ' dish' + (left === 1 ? ' is' : 'es are') + ' not served yet; the bill can be made all the same.</div>' : '') +
          '<div class="tablewrap"><table class="list" id="rsBillLines"><thead><tr><th>Dish</th><th class="num">Qty</th><th class="num">Price</th><th class="num">Amount</th></tr></thead><tbody>' + lines.map(l => '<tr><td class="left">' + esc(l.name) + '</td><td class="num">' + num(l.qty) + '</td><td class="num">' + money(l.rate) + '</td><td class="num">' + money(l.qty * l.rate) + '</td></tr>').join('') + '</tbody></table></div>' +
          '<div id="rsBillSum" style="margin:12px 0"></div><div class="grid3">' +
          UI.field('Paid by', UI.select('rsPay', PAY.map(x => x[0]), 'Cash')) + UI.field('Discount %', UI.input('rsDisc', '', { type: 'number', attrs: ' min="0" max="100" step="any"', placeholder: '0' })) + UI.field('Steward', UI.input('rsBSteward', o.steward, { disabled: true })) +
          UI.field('Customer', UI.input('rsBName', o.customer, { placeholder: 'Optional (needed for Credit)' })) + UI.field('Phone', UI.input('rsBPhone', o.phone, { attrs: ' inputmode="tel"' })) + UI.field(U.isIndia() ? 'Customer GSTIN' : 'Customer tax number', UI.input('rsBGstin', '', { placeholder: 'Optional', attrs: ' style="text-transform:uppercase"' })) + '</div>' +
          '<div class="hint">Settle saves the tax invoice under the next invoice number, with the table, the covers and the steward, and frees the table.</div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }].concat([['Settle', false, 'outline'], ['Settle & print', true, 'green']].map(b => ({ label: b[0], cls: b[2], onClick: (bg) => {
          const opt = { name: UI.val('rsBName', bg), phone: UI.val('rsBPhone', bg), gstin: UI.val('rsBGstin', bg), discount: UI.val('rsDisc', bg), pay: UI.val('rsPay', bg) };
          if (opt.pay === 'Credit' && !String(opt.name).trim()) { UI.mark('rsBName', true, bg); UI.toast('A bill on credit needs the customer\'s name'); return false; }
          if (!U.isValidPhone(String(opt.phone).trim())) { UI.mark('rsBPhone', true, bg); UI.toast('Enter a correct phone number'); return false; }
          if (!U.isValidGstin(String(opt.gstin).trim().toUpperCase())) { UI.mark('rsBGstin', true, bg); UI.toast('Enter a valid GSTIN (15 characters)'); return false; }
          const inv = this.settle(o.id, opt, extra); if (!inv) return false;
          UI.toast('Invoice ' + inv.no + ' saved for ' + o.no + ' · ' + money(inv.totals.rounded) + ' · ' + opt.pay, 4000, 'ok');
          if (then) then(inv); if (b[1]) this.printBill(inv);
        } }))) });
      const draw = () => { const f = figures(Math.min(100, Math.max(0, num(UI.val('rsDisc', bg))))); $('#rsBillSum', bg).innerHTML = '<div class="rs-sum"><span>Dishes</span><span>' + money(f.gross) + '</span></div>' + (f.off > 0 ? '<div class="rs-sum"><span>Discount</span><span>- ' + money(f.off) + '</span></div>' : '') + (gstOn ? '<div class="rs-sum"><span>Before GST</span><span>' + money(f.before) + '</span></div><div class="rs-sum"><span>GST (in the prices)</span><span>' + money(f.tax) + '</span></div>' : '') + '<div class="rs-sum tot"><span>To pay</span><span id="rsBillTotal">' + money(f.total) + '</span></div>'; };
      $('#rsDisc', bg).addEventListener('input', draw); draw();
      return bg;
    },
    billingScreen(p) {
      const may = this.mayBill(), all = this.orders(), open = all.filter(o => o.status === 'open').sort((a, b) => (b.billAsked ? 1 : 0) - (a.billAsked ? 1 : 0) || num(a.at || a.createdAt) - num(b.at || b.createdAt));
      const today = U.today(), done = all.filter(o => o.status === 'billed' && U.dmy(new Date(num(o.billedAt) || Date.now())) === today).sort((a, b) => num(b.billedAt) - num(a.billedAt));
      const sales = r2(sum(done, o => o.total)), covers = sum(done, o => o.pax);
      // Billed orders with dishes that are not on their bill (a round sent as the bill was made): to be billed still
      const owed = all.map(o => ({ o, l: this.unbilled(o) })).filter(x => x.l.length);
      const again = () => App.go('rbilling');
      const root = App.view(App.header('Restaurant Billing') + this.tabs('rbilling') + this.capHint() +
        '<div class="istats wide">' + stat('Open orders', open.length, open.length ? 'warn' : '') + stat('Bill asked', open.filter(o => o.billAsked).length, open.some(o => o.billAsked) ? 'bad' : '') + (owed.length ? stat('Not on the bill', owed.length, 'bad') : '') + stat('Billed today', done.length, 'ok') + stat('Sales today', money(sales), 'ok') + stat('Covers today', covers) + stat('Per bill', done.length ? money(sales / done.length) : '-') + '</div>' +
        (owed.length ? '<div class="section-title">Billed, with dishes that are not on the bill (' + owed.length + ')</div><div class="tablewrap"><table class="list cards" id="rsOwed"><thead><tr><th>Order</th><th>Invoice</th><th>Table / order</th><th>Steward</th><th>Not on the bill</th><th class="num">Amount</th><th></th></tr></thead><tbody>' +
          owed.map(x => '<tr><td data-l="Order"><b>' + esc(x.o.no) + '</b> <span class="pill bad">Not on the bill</span></td><td data-l="Invoice">' + U.noLink(x.o.invoiceNo) + '</td><td data-l="Table / order">' + esc(this.where(x.o)) + '</td><td data-l="Steward">' + esc(x.o.steward || '-') + '</td><td class="left" data-l="Not on the bill">' + esc(this.billLines(x.o, x.l).map(l => num(l.qty) + ' × ' + l.name).join(', ')) + '</td><td class="num" data-l="Amount"><b>' + money(this.amount(x.o, x.l).total) + '</b></td><td class="actions" data-l="">' + (may ? '<button class="btn sm green" data-extra="' + esc(x.o.id) + '">Bill these</button>' : '') + '</td></tr>').join('') + '</tbody></table></div>' +
          '<div class="hint" style="margin-top:8px">These were sent to the kitchen at the moment the order was billed, so the bill was made without them. <b>Bill these</b> makes a second invoice for them.</div>' : '') +
        '<div class="section-title">Open orders (' + open.length + ')</div>' + (open.length ? '<div class="tablewrap"><table class="list cards" id="rsOpen"><thead><tr><th>No</th><th>Table / order</th><th>Steward</th><th class="num">PAX</th><th>Since</th><th>Kitchen</th><th class="num">Amount</th><th></th></tr></thead><tbody>' +
          open.map(o => { const a = this.amount(o); return '<tr><td data-l="No"><b>' + esc(o.no) + '</b>' + (o.billAsked ? ' <span class="pill bad">Bill asked</span>' : '') + '</td><td data-l="Table / order">' + esc(this.where(o)) + '</td><td data-l="Steward">' + esc(o.steward || '-') + '</td><td class="num" data-l="PAX">' + (num(o.pax) || '-') + '</td><td data-l="Since">' + ago(o.at || o.createdAt) + '</td><td data-l="Kitchen">' + this.kitchenText(o) + '</td><td class="num" data-l="Amount"><b>' + money(a.total) + '</b></td>' +
            '<td class="actions" data-l="">' + (may ? '<button class="btn sm green" data-bill="' + esc(o.id) + '">Bill</button>' : '') + (Companies.mayOpen('rorder') ? '<button class="btn sm outline" data-view="' + esc(o.id) + '">Order</button>' : '') + '</td></tr>'; }).join('') + '</tbody></table></div>'
          : '<div class="empty">No order is open. An order shows here as soon as its first KOT is sent to the kitchen.</div>') +
        '<div class="section-title">Billed today (' + done.length + ')</div>' + (done.length ? '<div class="tablewrap"><table class="list cards" id="rsDone"><thead><tr><th>Invoice</th><th>Order</th><th>Table / order</th><th>Steward</th><th>Time</th><th>Paid by</th><th class="num">Amount</th><th></th></tr></thead><tbody>' +
          done.map(o => '<tr><td data-l="Invoice">' + U.noLink(o.invoiceNo) + (o.moreInvoices || []).map(m => ' + ' + U.noLink(m.no)).join('') + (this.unbilled(o).length ? ' <span class="pill bad">Not on the bill</span>' : '') + '</td><td data-l="Order">' + esc(o.no) + '</td><td data-l="Table / order">' + esc(this.where(o)) + '</td><td data-l="Steward">' + esc(o.steward || '-') + '</td><td data-l="Time">' + clock(o.billedAt) + '</td><td data-l="Paid by">' + esc(o.payMode || '-') + (num(o.discount) ? ' <span class="pill">' + num(o.discount) + '% off</span>' : '') + '</td><td class="num" data-l="Amount"><b>' + money(o.total) + '</b></td><td class="actions" data-l=""><button class="btn sm outline" data-reprint="' + esc(o.invoiceNo) + '">Print</button></td></tr>').join('') +
          '<tr class="total"><td colspan="6">Total of the day</td><td class="num">' + money(sales) + '</td><td></td></tr></tbody></table></div>' : '<div class="empty">Nothing billed today yet.</div>'));
      this.wireTabs(root);
      $$('[data-bill]', root).forEach(b => b.onclick = () => this.billDialog(b.dataset.bill, again));
      $$('[data-extra]', root).forEach(b => b.onclick = () => this.billDialog(b.dataset.extra, again, true));
      $$('[data-view]', root).forEach(b => b.onclick = () => App.go('rorder', { o: b.dataset.view }));
      $$('[data-reprint]', root).forEach(b => b.onclick = () => { const inv = Store.list('invoices').find(i => i.kind === 'invoice' && i.no === b.dataset.reprint); if (inv) this.printBill(inv); else UI.toast('Invoice ' + b.dataset.reprint + ' is not among the invoices this login sees'); });
      // Straight from the order pad (Bill this order): the bill of that order opens over the list
      if (p.o && may) { const id = p.o; App.current.params = {}; App.setHash('rbilling', {}); this.billDialog(id, again); }
    },

    // ------------------------------------------------------------ Tables & Settings
    editTable(t, then) {
      const st = this.settings(), isNew = !t; t = Object.assign({ id: U.uid(), name: '', section: '', seats: 4 }, t);
      const secs = Array.from(new Set(st.tables.map(x => x.section).filter(Boolean)));
      return UI.modal({ title: isNew ? 'New table' : 'Table ' + t.name, body: '<div class="grid3">' + UI.field('Table', UI.input('rtName', t.name, { placeholder: 'e.g. 5, T5, Garden 2' }), { req: true }) + UI.field('Section', UI.input('rtSec', t.section, { list: 'rtSecDl', placeholder: 'Main Hall, Garden, AC ...' }) + UI.datalist('rtSecDl', secs)) + UI.field('Seats', UI.input('rtSeats', t.seats, { type: 'number', attrs: ' min="0" step="1"' })) + '</div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Save', cls: 'green', onClick: (bg) => {
          const name = String(UI.val('rtName', bg)).trim(); if (!name) { UI.mark('rtName', true, bg); return false; }
          if (st.tables.some(x => x.id !== t.id && String(x.name).toLowerCase() === name.toLowerCase())) { UI.toast('There is a table ' + name + ' already'); return false; }
          Object.assign(t, { name, section: String(UI.val('rtSec', bg)).trim(), seats: num(UI.val('rtSeats', bg)) });
          st.tables = isNew ? st.tables.concat([t]) : st.tables.map(x => x.id === t.id ? t : x);
          if (this.saveSettings(st) === false) return false; UI.toast('Table saved', 2500, 'ok'); then();
        } }] });
    },
    addTables(then) {
      const st = this.settings();
      return UI.modal({ title: 'Add several tables', body: '<div class="grid2">' + UI.field('How many', UI.input('rtN', 10, { type: 'number', attrs: ' min="1" max="200" step="1"' }), { req: true }) + UI.field('Numbered from', UI.input('rtFrom', st.tables.length + 1, { type: 'number', attrs: ' min="1" step="1"' })) + UI.field('Before the number', UI.input('rtPre', '', { placeholder: 'e.g. T (gives T1, T2 ...), or nothing' })) + UI.field('Seats at each', UI.input('rtSeats', 4, { type: 'number', attrs: ' min="0" step="1"' })) + UI.field('Section', UI.input('rtSec', '', { placeholder: 'Main Hall, Garden, AC ...' }), { span: true }) + '</div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Add', cls: 'green', onClick: (bg) => {
          const n = Math.min(200, Math.round(num(UI.val('rtN', bg)))), from = Math.max(1, Math.round(num(UI.val('rtFrom', bg))) || 1), pre = String(UI.val('rtPre', bg)).trim(), sec = String(UI.val('rtSec', bg)).trim(), seats = num(UI.val('rtSeats', bg));
          if (n < 1) { UI.mark('rtN', true, bg); return false; }
          let made = 0; for (let i = 0; i < n; i++) { const name = pre + (from + i); if (st.tables.some(x => String(x.name).toLowerCase() === name.toLowerCase())) continue; st.tables.push({ id: U.uid() + i, name, section: sec, seats }); made++; }
          if (!made) { UI.toast('Those tables are there already'); return false; }
          if (this.saveSettings(st) === false) return false; UI.toast(made + ' table' + (made === 1 ? '' : 's') + ' added', 2500, 'ok'); then();
        } }] });
    },
    setupScreen() {
      const st = this.settings(), may = this.maySetup(), open = this.open(), again = () => App.go('rsetup');
      const roles = Companies.RESTAURANT_ROLES, have = (r) => Companies.allRoles().some(x => x.id === r.id || String(x.name).toLowerCase() === r.name.toLowerCase());
      const manage = ['owner', 'admin'].includes(Companies.role()) && Companies.yearly();
      const root = App.view(App.header('Tables & Settings', may ? '<div class="btnrow" style="margin:0"><button class="btn sm green" id="rtAdd">+ Add table</button><button class="btn sm outline" id="rtMany">+ Add several</button></div>' : '') + this.tabs('rsetup') +
        '<div class="card white"><div class="bd"><div class="hint" style="margin:0">An order goes through three screens: <b>Take Order</b> (the steward or the captain at the table) sends it to the <b>Kitchen</b> as a KOT; the chef marks it preparing and ready; the steward serves it; <b>Billing</b> (the cashier) settles it, which saves the tax invoice in Sales and prints the receipt. The menu is the item master: add and price the dishes under Inventory &gt; Items, or with + Add Dish on the order pad.</div></div></div>' +
        '<div class="section-title">Tables (' + st.tables.length + ')</div>' + (st.tables.length ? '<div class="tablewrap"><table class="list cards" id="rtTables"><thead><tr><th>Table</th><th>Section</th><th class="num">Seats</th><th>Now</th><th></th></tr></thead><tbody>' +
          st.tables.map(t => { const o = open.find(x => x.tableId === t.id); return '<tr><td data-l="Table"><b>' + esc(t.name) + '</b></td><td data-l="Section">' + esc(t.section || '-') + '</td><td class="num" data-l="Seats">' + (num(t.seats) || '-') + '</td><td data-l="Now">' + (o ? '<span class="pill warn">' + esc(o.no) + '</span>' : '<span class="pill ok">Free</span>') + '</td><td class="actions" data-l="">' + (may ? UI.ibtn('edit', 'Edit', 'data-tedit="' + esc(t.id) + '"') + UI.ibtn('trash', 'Delete', 'data-tdel="' + esc(t.id) + '"', 'red') : '') + '</td></tr>'; }).join('') + '</tbody></table></div>'
          : '<div class="empty">No tables yet.' + (may ? ' Add them one by one, or several at once.' : '') + '</div>') +
        '<div class="section-title">Settings</div><div class="card white"><div class="bd"><div class="grid3">' + UI.field('Order numbers begin with', UI.input('rtPrefix', st.prefix, { attrs: ' maxlength="8" style="text-transform:uppercase"', disabled: !may }), { hint: 'ORD gives ORD-0001, ORD-0002 ...' }) +
          UI.field('A ticket turns amber after (minutes)', UI.input('rtWarn', st.warnMin, { type: 'number', attrs: ' min="1" step="1"', disabled: !may })) + UI.field('... and red after (minutes)', UI.input('rtLate', st.lateMin, { type: 'number', attrs: ' min="1" step="1"', disabled: !may })) +
          '<div class="field span"><label class="check"><input type="checkbox" id="rtPrint"' + (st.kotPrint ? ' checked' : '') + (may ? '' : ' disabled') + '> Print the KOT slip when an order is sent to the kitchen (for a kitchen that works from paper)</label></div></div>' + (may ? '<div class="btnrow"><button class="btn green" id="rtSave">Save settings</button></div>' : '') + '</div></div>' +
        '<div class="section-title">Roles of a restaurant</div><div class="tablewrap"><table class="list cards" id="rtRoles"><thead><tr><th>Role</th><th>Screens</th><th>What it does</th><th>In this company</th></tr></thead><tbody>' +
          roles.map(r => '<tr><td data-l="Role"><b>' + esc(r.name) + '</b></td><td data-l="Screens">' + esc([r.rights.includes('rorder') ? 'Take Order' : '', r.rights.includes('kitchen') ? 'Kitchen' : '', r.rights.includes('rbilling') ? 'Billing' : ''].filter(Boolean).join(', ')) + '</td><td class="left" data-l="What it does">' + esc(r.what) + '</td><td data-l="In this company">' + (have(r) ? '<span class="pill ok">Made</span>' : '<span class="pill">Not yet</span>') + '</td></tr>').join('') + '</tbody></table></div>' +
        '<div class="hint" style="margin-top:8px">Each of these works like the Sales role with only its own screens ticked, and reports up the line Steward &rsaquo; Captain &rsaquo; Supervisor. Make them here, then give a member the role under Settings &gt; Users &amp; Roles; the designation on the employee record (HR &gt; Employees) is what the chip beside the name shows.</div>' +
        '<div class="btnrow">' + (manage ? '<button class="btn green" id="rtMkRoles"' + (roles.every(have) ? ' disabled' : '') + '>Make these roles</button>' : '') + '<button class="btn outline" id="rtUsers">Users &amp; Roles</button></div>' +
        (manage ? '' : '<div class="hint">' + (['owner', 'admin'].includes(Companies.role()) ? 'Roles of one\'s own need a yearly plan or a licence.' : 'The owner or an admin makes the roles.') + '</div>'));
      this.wireTabs(root);
      if ($('#rtAdd')) $('#rtAdd').onclick = () => this.editTable(null, again);
      if ($('#rtMany')) $('#rtMany').onclick = () => this.addTables(again);
      $$('[data-tedit]', root).forEach(b => b.onclick = () => this.editTable(st.tables.find(t => t.id === b.dataset.tedit), again));
      $$('[data-tdel]', root).forEach(b => b.onclick = () => { const t = st.tables.find(x => x.id === b.dataset.tdel); if (open.some(o => o.tableId === t.id)) { UI.toast('Table ' + t.name + ' has an order running: bill or cancel it first'); return; } UI.confirm('Delete table', 'Delete table ' + t.name + '? Its past orders and invoices stay.', () => { st.tables = st.tables.filter(x => x.id !== t.id); if (this.saveSettings(st) !== false) UI.toast('Table deleted'); again(); }, 'Delete'); });
      if ($('#rtSave')) $('#rtSave').onclick = () => { const warn = Math.max(1, Math.round(num($('#rtWarn').value)) || DEF.warnMin); Object.assign(st, { prefix: String($('#rtPrefix').value).trim().toUpperCase().replace(/[^A-Z0-9]/g, '') || 'ORD', warnMin: warn, lateMin: Math.max(warn, Math.round(num($('#rtLate').value)) || DEF.lateMin), kotPrint: $('#rtPrint').checked }); if (this.saveSettings(st) !== false) UI.toast('Settings saved', 2500, 'ok'); again(); };
      if ($('#rtMkRoles')) $('#rtMkRoles').onclick = () => { const n = Companies.addRestaurantRoles(); if (n < 0) return; UI.toast(n ? n + ' role' + (n === 1 ? '' : 's') + ' made: give them to the members under Users & Roles' : 'The roles are there already', 4500, 'ok'); App.refreshNav(); again(); };
      $('#rtUsers').onclick = () => App.go('settings', { tab: 'users' });
    }
  };

  App.routes.rorder = (p) => Restaurant.orderScreen(p || {});
  App.routes.kitchen = () => Restaurant.kitchenScreen();
  App.routes.rbilling = (p) => Restaurant.billingScreen(p || {});
  App.routes.rsetup = () => Restaurant.setupScreen();
  global.Restaurant = Restaurant;
})(window);
