/* BlitzBook web portal - Banquets: halls let by the day or the session, a tab of Rental (line of activity Rental
   Services, or that business ticked under Settings > Businesses & Tabs). A banquet hall, a function hall, a wedding
   lawn, a conference room: let for an event rather than by the month, so it has no tenancy and no rent roll.

   What it does (Rental > Banquets):
     Halls        the halls with their capacity and what a session and a full day cost
     Bookings     each event: the host (name, phone, address, GSTIN), the hall, the date and the session (morning,
                  afternoon, evening, full day), the kind of event, the guests expected, the hall rent, the plates and
                  the rate a plate, and any other charges (decoration, sound and lights, flowers, generator ...);
                  enquiry > confirmed > completed, or cancelled. A hall cannot be booked twice for the same session of a
                  day (a full day takes all three). Advances are taken against a booking with a receipt each.
     Function sheet   the booking printed for the host and for the staff of the day: what is booked, for whom, what it
                  comes to, what has been paid and what is due
     Make invoice the invoice of the booking is saved at once (Invoice.make, invoice.js): the hall, the plates and each other
                  charge a line, the host the buyer, the booking number the reference. It reaches the books,
                  the reports and the GST returns, and the booking names its invoice.

   GST (India): letting a hall is renting of immovable property, 18% (SAC 997212); food served at the event is
   catering, 5% without input tax credit (SAC 996334). Both rates and codes are kept with the halls and can be changed,
   and each booking carries its own. A business with no GSTIN in the Company Profile adds no GST. The place of supply
   is where the hall is (IGST Act s.12(3)). Outside India both carry the country's one rate (Rental Settings).

   Kept in the books: the halls and the two rates in the 'rental' record (halls, banquet), and the collection
   'banquets' (bqt:<id>), a booking each with its payments. Portal only. */
(function (global) {
  'use strict';
  const { esc, num, money } = U;
  const SESSIONS = ['Morning', 'Afternoon', 'Evening', 'Full day'];
  const EVENTS = ['Wedding', 'Reception', 'Engagement', 'Birthday', 'Anniversary', 'Corporate event', 'Conference', 'Exhibition', 'Religious function', 'Other'];
  const STATUS = [['enquiry', 'Enquiry', 'warn'], ['confirmed', 'Confirmed', 'ok'], ['done', 'Completed', ''], ['cancelled', 'Cancelled', 'bad']];
  const EXTRAS = ['Decoration', 'Sound & lights', 'Flowers', 'Generator', 'Valet parking', 'Photography', 'Extra hours', 'Cleaning', 'Rooms for the guests'];
  const DEF = { hallRate: '18', hallSac: '997212', foodRate: '5', foodSac: '996334', prefix: 'BQT' };
  const ms = (d) => U.dateMs(d);
  const r2 = (v) => U.round2(v);
  const sum = (a, f) => a.reduce((t, x) => t + num(f(x)), 0);
  const pick = (list, k) => list.find(x => x[0] === k) || list[0];
  const pill = (list, k) => { const s = pick(list, k); return '<span class="pill ' + s[2] + '">' + esc(s[1]) + '</span>'; };
  const LIVE = (b) => b.status !== 'cancelled';
  const stat = (k, v, cls) => '<div class="istat ' + (cls || '') + '"><div class="v">' + v + '</div><div class="k">' + esc(k) + '</div></div>';

  const Banquet = {
    SESSIONS, STATUS,
    // ------------------------------------------------------------ the records
    conf(st) { return Object.assign({}, DEF, ((st || Rental.settings()).banquet) || {}); },
    halls(st) { const h = (st || Rental.settings()).halls; return (Array.isArray(h) ? h : []).slice().sort((a, b) => String(a.name).localeCompare(String(b.name), undefined, { numeric: true })); },
    hall(id, st) { return this.halls(st).find(h => h.id === id) || null; },
    may() { return Companies.mayWrite('banquets'); },
    mayHalls() { return Rental.mayMasters(); },
    full(b) { return Object.assign({ no: '', status: 'confirmed', hallId: '', hallName: '', date: U.today(), session: 'Evening', event: 'Wedding', guests: '', hallRent: 0, plates: 0, plate: 0, gstHall: '', gstFood: '', notes: '', invoiceNo: '' }, b, { customer: Object.assign({ name: '', phone: '', email: '', address: '', gstin: '' }, b && b.customer), extras: Array.isArray(b && b.extras) ? b.extras : [], payments: Array.isArray(b && b.payments) ? b.payments : [] }); },
    bookings() { return Store.list('banquets').map(b => this.full(b)); },
    find(id) { const b = Store.find('banquets', id); return b ? this.full(b) : null; },
    nextNo() { const p = this.conf().prefix || 'BQT'; let max = 0; Store.all('banquets').forEach(b => { const m = /(\d+)$/.exec(b.no || ''); if (m) max = Math.max(max, +m[1]); }); return p + '-' + String(max + 1).padStart(4, '0'); },
    nextReceipt() { const p = this.conf().prefix || 'BQT'; let max = 0; Store.all('banquets').forEach(b => (b.payments || []).forEach(x => { const m = /(\d+)$/.exec(x.receiptNo || ''); if (m) max = Math.max(max, +m[1]); })); return p + '-R' + String(max + 1).padStart(4, '0'); },
    hallName(b, st) { const h = this.hall(b.hallId, st); return h ? h.name : b.hallName || '-'; },
    // A hall is taken for a session of a day by any booking that is not cancelled; a full day takes every session
    clash(hallId, date, session, exceptId) { return this.bookings().find(b => b.id !== exceptId && LIVE(b) && b.hallId === hallId && b.date === date && (b.session === session || b.session === 'Full day' || session === 'Full day')) || null; },
    // The tax a booking starts with: none for a business that is not registered, the country's one rate outside India
    rate(kind, st) { if (!Rental.taxed()) return '0'; const io = Rental.intl(); return io ? String(io.rate) : String(this.conf(st)[kind + 'Rate']); },
    sac(kind, st) { return Rental.intl() ? '' : String(this.conf(st)[kind + 'Sac'] || ''); },
    // The lines of a booking: the hall, the plates, each other charge, with their tax; what has been paid; what is due
    account(b, st) {
      const ls = [], where = this.hallName(b, st) + ', ' + b.date + ', ' + b.session;
      if (num(b.hallRent)) ls.push({ kind: 'hall', desc: 'Hall rent - ' + this.hallName(b, st), detail: b.event + ', ' + b.date + ', ' + b.session, qty: 1, uqc: 'OTH', rate: num(b.hallRent), gst: num(b.gstHall), sac: this.sac('hall', st) });
      if (num(b.plates) && num(b.plate)) ls.push({ kind: 'food', desc: 'Catering - ' + b.event, detail: num(b.plates) + ' plates at ' + num(b.plate) + ', ' + where, qty: num(b.plates), uqc: 'NOS', rate: num(b.plate), gst: num(b.gstFood), sac: this.sac('food', st) });
      b.extras.forEach(x => { if (num(x.amount)) ls.push({ kind: 'extra', desc: x.desc || 'Other charges', detail: '', qty: 1, uqc: 'OTH', rate: num(x.amount), gst: num(x.gst), sac: this.sac('hall', st) }); });
      ls.forEach(l => { l.amount = r2(l.qty * l.rate); l.tax = r2(l.amount * l.gst / 100); });
      const taxable = r2(sum(ls, l => l.amount)), tax = r2(sum(ls, l => l.tax)), total = Math.round(taxable + tax), paid = r2(sum(b.payments, p => p.amount));
      return { lines: ls, taxable, tax, total, paid, balance: r2(total - paid) };
    },

    // ------------------------------------------------------------ the tab of Rental
    tab(p, st) {
      const all = this.bookings(), halls = this.halls(st), may = this.may(), t0 = ms(U.today());
      const f = ['upcoming', 'enquiry', 'past', 'all'].includes(p.f) ? p.f : 'upcoming';
      const upcoming = all.filter(b => LIVE(b) && b.status !== 'done' && ms(b.date) >= t0), acc = new Map(all.map(b => [b.id, this.account(b, st)]));
      const shown = (f === 'upcoming' ? upcoming : f === 'enquiry' ? all.filter(b => b.status === 'enquiry') : f === 'past' ? all.filter(b => ms(b.date) < t0 || b.status === 'done') : all).slice().sort((a, b) => f === 'past' || f === 'all' ? ms(b.date) - ms(a.date) : ms(a.date) - ms(b.date));
      const live = all.filter(LIVE), d = new Date(), mon = (b) => { const x = new Date(ms(b.date)); return x.getMonth() === d.getMonth() && x.getFullYear() === d.getFullYear(); };
      const due = r2(sum(live.filter(b => b.status !== 'enquiry'), b => Math.max(0, acc.get(b.id).balance))), held = r2(sum(live.filter(b => !b.invoiceNo), b => acc.get(b.id).paid));
      const stats = '<div class="istats wide">' + stat('Halls', halls.length) + stat('Upcoming', upcoming.length, upcoming.length ? 'ok' : '') + stat('Enquiries', all.filter(b => b.status === 'enquiry').length, 'warn') + stat('Booked this month', money(sum(live.filter(mon), b => acc.get(b.id).total))) + stat('Advances held', money(held)) + stat('Balance due', money(due), due > 0 ? 'bad' : '') + stat('To invoice', live.filter(b => b.status === 'done' && !b.invoiceNo).length, live.some(b => b.status === 'done' && !b.invoiceNo) ? 'warn' : '') + '</div>';
      const hallHtml = '<div class="section-title">Halls (' + halls.length + ')' + (this.mayHalls() ? '<span class="tilehint"><button class="btn sm outline" id="bqHall">+ Add hall</button> <button class="btn sm outline" id="bqTax">GST on banquets</button></span>' : '') + '</div>' +
        (halls.length ? '<div class="tablewrap"><table class="list cards" id="bqHalls"><thead><tr><th>Hall</th><th class="num">Capacity</th><th class="num">A session</th><th class="num">A full day</th><th>Next booking</th><th></th></tr></thead><tbody>' +
          halls.map(h => { const nx = upcoming.filter(b => b.hallId === h.id).sort((a, b) => ms(a.date) - ms(b.date))[0]; return '<tr><td data-l="Hall"><b>' + esc(h.name) + '</b>' + (h.notes ? '<div class="small muted">' + esc(h.notes) + '</div>' : '') + '</td><td class="num" data-l="Capacity">' + (num(h.capacity) || '-') + '</td><td class="num" data-l="A session">' + money(h.rent) + '</td><td class="num" data-l="A full day">' + money(h.dayRent) + '</td><td data-l="Next booking">' + (nx ? esc(nx.date + ' · ' + nx.session + ' · ' + nx.event) : '<span class="muted">None</span>') + '</td>' +
            '<td class="actions" data-l="">' + (may ? '<button class="btn sm green" data-bqbook="' + esc(h.id) + '">Book</button>' : '') + (this.mayHalls() ? UI.ibtn('edit', 'Edit', 'data-bqhedit="' + esc(h.id) + '"') + UI.ibtn('trash', 'Delete', 'data-bqhdel="' + esc(h.id) + '"', 'red') : '') + '</td></tr>'; }).join('') + '</tbody></table></div>'
          : '<div class="empty">No halls yet.' + (this.mayHalls() ? ' Add the banquet halls, lawns and conference rooms that are let for events.' : ' The owner, an admin or an accountant adds them.') + '</div>');
      const chips = '<div class="btnrow">' + [['upcoming', 'Upcoming'], ['enquiry', 'Enquiries'], ['past', 'Past'], ['all', 'All']].map(c => '<button class="btn sm ' + (c[0] === f ? 'blue' : 'outline') + '" data-bqf="' + c[0] + '">' + c[1] + '</button>').join('') + (may && halls.length ? '<button class="btn sm green" id="bqNew" style="margin-left:auto">+ New booking</button>' : '') + '</div>';
      const listHtml = '<div class="section-title">Bookings (' + shown.length + ')</div>' + chips + (shown.length ? '<div class="tablewrap"><table class="list cards" id="bqList"><thead><tr><th>No</th><th>Date</th><th>Session</th><th>Hall</th><th>Event</th><th>Host</th><th class="num">Guests</th><th class="num">Total</th><th class="num">Paid</th><th class="num">Balance</th><th>Status</th><th></th></tr></thead><tbody>' +
        shown.map(b => { const a = acc.get(b.id); return '<tr><td data-l="No"><a href="#" data-bq="' + esc(b.id) + '">' + esc(b.no) + '</a></td><td data-l="Date">' + esc(b.date) + '</td><td data-l="Session">' + esc(b.session) + '</td><td data-l="Hall">' + esc(this.hallName(b, st)) + '</td><td data-l="Event">' + esc(b.event) + '</td><td data-l="Host"><b>' + esc(b.customer.name) + '</b></td><td class="num" data-l="Guests">' + (num(b.guests) || '-') + '</td><td class="num" data-l="Total">' + money(a.total) + '</td><td class="num" data-l="Paid">' + money(a.paid) + '</td><td class="num" data-l="Balance"><b>' + money(a.balance) + '</b></td>' +
          '<td data-l="Status">' + pill(STATUS, b.status) + (b.invoiceNo ? ' ' + U.noLink(b.invoiceNo) : '') + '</td><td class="actions" data-l="">' + (may && LIVE(b) && a.balance > 0.005 ? UI.ibtn('cash', 'Collect', 'data-bqpay="' + esc(b.id) + '"') : '') + (may && LIVE(b) && b.status !== 'enquiry' && !b.invoiceNo && a.lines.length && Companies.mayOpen('invoice') ? UI.ibtn('receipt', 'Make invoice', 'data-bqinv="' + esc(b.id) + '"') : '') + UI.ibtn('printer', 'Function sheet', 'data-bqprint="' + esc(b.id) + '"') + '</td></tr>'; }).join('') + '</tbody></table></div>'
        : '<div class="empty">' + (all.length ? 'No booking under this heading.' : halls.length ? 'No booking yet: + New booking, or Book beside a hall.' : 'Add a hall first.') + '</div>');
      return { html: stats + hallHtml + listHtml, wire: (root, again) => {
        const on = (attr, fn) => $$('[data-' + attr + ']', root).forEach(el => { el.onclick = (e) => { e.preventDefault(); fn(el.dataset[attr.replace(/-(\w)/g, (m, c) => c.toUpperCase())]); }; });
        on('bqf', (v) => App.go('rental', { tab: 'banquets', f: v }));
        if ($('#bqNew')) $('#bqNew').onclick = () => this.edit(null, again);
        if ($('#bqHall')) $('#bqHall').onclick = () => this.editHall(null, again);
        if ($('#bqTax')) $('#bqTax').onclick = () => this.taxDialog(again);
        on('bqbook', (id) => this.edit({ hallId: id }, again)); on('bqhedit', (id) => this.editHall(this.hall(id), again)); on('bqhdel', (id) => this.removeHall(id, again));
        on('bq', (id) => { const b = this.find(id); if (b) this.edit(b, again); }); on('bqpay', (id) => { const b = this.find(id); if (b) this.collect(b, again); });
        on('bqinv', (id) => Invoice.make({ fromBanquet: id })); on('bqprint', (id) => { const b = this.find(id); if (b) this.printSheet(b); });
      } };
    },
    editHall(h, then) {
      const st = Rental.settings(), isNew = !h; h = Object.assign({ id: U.uid(), name: '', capacity: '', rent: '', dayRent: '', notes: '' }, h);
      return UI.modal({ title: isNew ? 'New hall' : 'Hall ' + h.name, body: '<div class="grid2">' + UI.field('Name', UI.input('bhName', h.name, { placeholder: 'Grand Ballroom, Lawn, Conference Room' }), { req: true }) + UI.field('Capacity (guests)', UI.input('bhCap', h.capacity, { type: 'number', attrs: ' min="0" step="1"' })) +
          UI.field('Rent for a session', UI.input('bhRent', h.rent, { type: 'number', attrs: ' min="0" step="any"' }), { hint: 'Morning, afternoon or evening; before GST' }) + UI.field('Rent for a full day', UI.input('bhDay', h.dayRent, { type: 'number', attrs: ' min="0" step="any"' })) + UI.field('Notes', UI.input('bhNotes', h.notes, { placeholder: 'Air-conditioned, stage, parking for 40 cars ...' }), { span: true }) + '</div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Save', cls: 'green', onClick: (bg) => {
          const name = String(UI.val('bhName', bg)).trim(); if (!name) { UI.mark('bhName', true, bg); return false; }
          const halls = this.halls(st); if (halls.some(x => x.id !== h.id && String(x.name).toLowerCase() === name.toLowerCase())) { UI.toast('There is a hall of that name'); return false; }
          Object.assign(h, { name, capacity: num(UI.val('bhCap', bg)), rent: num(UI.val('bhRent', bg)), dayRent: num(UI.val('bhDay', bg)), notes: String(UI.val('bhNotes', bg)).trim() });
          st.halls = isNew ? halls.concat([h]) : halls.map(x => x.id === h.id ? h : x);
          if (Rental.saveSettings(st) === false) return false; UI.toast('Hall saved', 2500, 'ok'); then();
        } }] });
    },
    removeHall(id, then) {
      const st = Rental.settings(), h = this.hall(id, st); if (!h) return;
      if (this.bookings().some(b => b.hallId === id && LIVE(b) && b.status !== 'done' && ms(b.date) >= ms(U.today()))) { UI.toast(h.name + ' has bookings to come: cancel or move them first'); return; }
      UI.confirm('Delete hall', 'Delete ' + h.name + '? Its past bookings keep the name.', () => { st.halls = this.halls(st).filter(x => x.id !== id); if (Rental.saveSettings(st) !== false) UI.toast('Hall deleted'); then(); }, 'Delete');
    },
    taxDialog(then) {
      const st = Rental.settings(), c = this.conf(st), io = Rental.intl();
      return UI.modal({ title: 'GST on banquets', body: (io ? '<div class="hint" style="margin:0 0 10px">Outside India the hall and the food carry the one rate of the country, kept under Rental Settings.</div>' : '<div class="hint" style="margin:0 0 10px">Letting a hall is renting of immovable property (18%, SAC 997212); food served at the event is catering (5% without input tax credit, SAC 996334). A booking starts with these and can carry its own. ' + (Rental.taxed() ? '' : '<b>No GSTIN is in the Company Profile, so no GST is added.</b>') + '</div>') +
          '<div class="grid2">' + UI.field('Hall rent: GST %', UI.select('btHall', U.GST_RATES, c.hallRate, io ? { attrs: ' disabled' } : {})) + UI.field('Hall rent: SAC', UI.input('btHallSac', c.hallSac, { disabled: !!io })) + UI.field('Food: GST %', UI.select('btFood', U.GST_RATES, c.foodRate, io ? { attrs: ' disabled' } : {})) + UI.field('Food: SAC', UI.input('btFoodSac', c.foodSac, { disabled: !!io })) + UI.field('Booking numbers begin with', UI.input('btPrefix', c.prefix, { attrs: ' maxlength="8" style="text-transform:uppercase"' }), { hint: 'BQT gives BQT-0001 ...' }) + '</div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Save', cls: 'green', onClick: (bg) => {
          st.banquet = { hallRate: String(UI.val('btHall', bg)), hallSac: String(UI.val('btHallSac', bg)).trim(), foodRate: String(UI.val('btFood', bg)), foodSac: String(UI.val('btFoodSac', bg)).trim(), prefix: String(UI.val('btPrefix', bg)).trim().toUpperCase().replace(/[^A-Z0-9]/g, '') || 'BQT' };
          if (Rental.saveSettings(st) === false) return false; UI.toast('Saved', 2500, 'ok'); then();
        } }] });
    },
    // A new booking, or one that is there: everything about the event on one form
    edit(init, then) {
      const st = Rental.settings(), halls = this.halls(st), isNew = !(init && init.id), may = this.may();
      if (!halls.length) { UI.toast('Add a hall first'); return null; }
      const b = this.full(Object.assign(isNew ? { id: U.uid(), no: this.nextNo(), gstHall: this.rate('hall', st), gstFood: this.rate('food', st), hallId: halls[0].id } : {}, init));
      if (isNew && !num(b.hallRent)) { const h = this.hall(b.hallId, st); b.hallRent = h ? num(b.session === 'Full day' ? h.dayRent || h.rent : h.rent) : 0; }
      const locked = !!b.invoiceNo || !may, dis = { disabled: locked }, sel = locked ? { attrs: ' disabled' } : {};
      const contacts = Store.list('contacts').filter(c => (c.type || 'Customer') === 'Customer');
      const extraRow = (x, n) => '<tr><td><input class="bxDesc" list="bxDl" value="' + esc(x.desc || '') + '" placeholder="Decoration, sound & lights ..."' + (locked ? ' disabled' : '') + '></td><td><input class="bxAmt" type="number" min="0" step="any" value="' + esc(x.amount == null ? '' : x.amount) + '"' + (locked ? ' disabled' : '') + '></td><td>' + UI.select('bxGst' + n, U.GST_RATES, x.gst == null || x.gst === '' ? b.gstHall : x.gst, { attrs: ' class="bxGst"' + (locked ? ' disabled' : '') }) + '</td><td>' + (locked ? '' : '<button type="button" class="delbtn bxDel" title="Remove">' + icon('trash') + '</button>') + '</td></tr>';
      const bg = UI.modal({ title: (isNew ? 'New booking ' : 'Booking ') + b.no, wide: true, focus: false,
        body: (b.invoiceNo ? '<div class="hint" style="margin:0 0 10px">Invoiced as ' + U.noLink(b.invoiceNo) + ': the booking is kept as it was billed. Delete that invoice to change it.</div>' : '') +
          '<div class="grid3">' + UI.field('Hall', UI.select('bqHallSel', halls.map(h => [h.id, h.name + (num(h.capacity) ? ' (' + num(h.capacity) + ')' : '')]), b.hallId, sel), { req: true }) + '<div class="field"><label>Date <b>*</b></label>' + UI.dateInput('bqDate', b.date, dis) + '</div>' + UI.field('Session', UI.select('bqSession', SESSIONS, b.session, sel)) +
          UI.field('Event', UI.select('bqEvent', EVENTS.concat(EVENTS.includes(b.event) ? [] : [b.event]), b.event, sel)) + UI.field('Guests expected', UI.input('bqGuests', b.guests, Object.assign({ type: 'number', attrs: ' min="0" step="1"' }, dis))) + UI.field('Status', UI.select('bqStatus', STATUS.map(s => [s[0], s[1]]), b.status, may ? {} : { attrs: ' disabled' })) + '</div>' +
          '<div class="section-title" style="margin:14px 0 8px;font-size:14px">Host</div><div class="grid3">' + UI.field('Name', UI.input('bqName', b.customer.name, Object.assign({ list: 'bqCustDl', placeholder: 'Who books the hall' }, dis)) + UI.datalist('bqCustDl', contacts.map(c => c.name)), { req: true }) + UI.field('Phone', UI.input('bqPhone', b.customer.phone, Object.assign({ attrs: ' inputmode="tel"' }, dis))) + UI.field('Email', UI.input('bqEmail', b.customer.email, dis)) +
          UI.field('Address', UI.input('bqAddr', b.customer.address, dis), { span: true }) + UI.field(U.isIndia() ? 'GSTIN' : 'Tax number', UI.input('bqGstin', b.customer.gstin, Object.assign({ attrs: ' style="text-transform:uppercase"', placeholder: 'A company that books it' }, dis))) + '</div>' +
          '<div class="section-title" style="margin:14px 0 8px;font-size:14px">Charges (before GST)</div><div class="grid3">' + UI.field('Hall rent', UI.input('bqRent', b.hallRent, Object.assign({ type: 'number', attrs: ' min="0" step="any"' }, dis))) + UI.field('Plates', UI.input('bqPlates', b.plates || '', Object.assign({ type: 'number', attrs: ' min="0" step="1"', placeholder: 'Guaranteed number' }, dis))) + UI.field('Rate a plate', UI.input('bqPlate', b.plate || '', Object.assign({ type: 'number', attrs: ' min="0" step="any"' }, dis))) +
          UI.field('GST % on the hall', UI.select('bqGstHall', U.GST_RATES, b.gstHall, sel)) + UI.field('GST % on the food', UI.select('bqGstFood', U.GST_RATES, b.gstFood, sel)) + '</div>' +
          '<div class="tablewrap" style="margin-top:8px"><table class="list" id="bqExtras"><thead><tr><th>Other charges</th><th style="width:140px">Amount</th><th style="width:110px">GST %</th><th style="width:50px"></th></tr></thead><tbody>' + b.extras.map(extraRow).join('') + '</tbody></table></div>' + UI.datalist('bxDl', EXTRAS) +
          (locked ? '' : '<div class="btnrow" style="margin:8px 0"><button type="button" class="btn sm outline" id="bqAddExtra">+ Add a charge</button></div>') +
          UI.field('Notes', UI.input('bqNotes', b.notes, Object.assign({ placeholder: 'Menu, stage, timings, what the host brings ...' }, dis)), { span: true }) + '<div id="bqSum" style="margin-top:10px"></div>',
        buttons: [{ label: 'Close', cls: 'outline' }].concat(!isNew && may && !b.invoiceNo ? [{ label: 'Delete', cls: 'red outline', onClick: () => { UI.confirm('Delete booking', 'Delete booking ' + b.no + (b.payments.length ? ' with its ' + b.payments.length + ' payment' + (b.payments.length === 1 ? '' : 's') : '') + '? This cannot be undone.', () => { Store.delete('banquets', b.id); UI.toast('Booking ' + b.no + ' deleted'); bg.remove(); then(); }, 'Delete'); return false; } }] : [])
          .concat(may ? [{ label: 'Save', cls: 'green', onClick: (bg) => { const x = read(bg); if (!x) return false; if (Store.update('banquets', x) === false) return false; UI.toast('Booking ' + x.no + ' saved', 2500, 'ok'); then(); } }] : []) });
      // The form as a booking; null (with the field marked) when something is missing or the hall is taken
      const read = (bg, quiet) => {
        const x = this.full(JSON.parse(JSON.stringify(b)));
        if (!locked) {
          Object.assign(x, { hallId: UI.val('bqHallSel', bg), date: UI.dateVal('bqDate', bg), session: UI.val('bqSession', bg), event: UI.val('bqEvent', bg), guests: num(UI.val('bqGuests', bg)) || '', hallRent: num(UI.val('bqRent', bg)), plates: num(UI.val('bqPlates', bg)), plate: num(UI.val('bqPlate', bg)), gstHall: String(UI.val('bqGstHall', bg)), gstFood: String(UI.val('bqGstFood', bg)), notes: String(UI.val('bqNotes', bg)).trim() });
          x.hallName = this.hallName(x, st);
          x.customer = { name: String(UI.val('bqName', bg)).trim(), phone: String(UI.val('bqPhone', bg)).trim(), email: String(UI.val('bqEmail', bg)).trim(), address: String(UI.val('bqAddr', bg)).trim(), gstin: String(UI.val('bqGstin', bg)).trim().toUpperCase() };
          x.extras = $$('#bqExtras tbody tr', bg).map(tr => ({ desc: $('.bxDesc', tr).value.trim(), amount: num($('.bxAmt', tr).value), gst: $('.bxGst', tr).value })).filter(e => e.desc || e.amount);
        }
        x.status = UI.val('bqStatus', bg);
        if (quiet) return x;
        if (!x.date) { UI.mark('bqDate', true, bg); UI.toast('Enter the date of the event'); return null; }
        if (!x.customer.name) { UI.mark('bqName', true, bg); UI.toast('Enter the name of the host'); return null; }
        if (!U.isValidPhone(x.customer.phone)) { UI.mark('bqPhone', true, bg); UI.toast('Enter a correct phone number'); return null; }
        if (!U.isValidEmail(x.customer.email)) { UI.mark('bqEmail', true, bg); UI.toast('Enter a correct email address'); return null; }
        if (!U.isValidGstin(x.customer.gstin)) { UI.mark('bqGstin', true, bg); UI.toast('Enter a valid GSTIN (15 characters)'); return null; }
        const taken = LIVE(x) ? this.clash(x.hallId, x.date, x.session, x.id) : null;
        if (taken) { UI.mark('bqDate', true, bg); UI.toast(this.hallName(x, st) + ' is booked on ' + x.date + ' (' + taken.session + ') by ' + taken.customer.name + ', ' + taken.no, 6000); return null; }
        return x;
      };
      const draw = () => { const a = this.account(read(bg, true), st); $('#bqSum', bg).innerHTML = '<div class="rs-sum"><span>Before GST</span><span>' + money(a.taxable) + '</span></div><div class="rs-sum"><span>GST</span><span>' + money(a.tax) + '</span></div><div class="rs-sum tot"><span>Total</span><span id="bqTotal">' + money(a.total) + '</span></div><div class="rs-sum"><span>Paid</span><span>' + money(a.paid) + '</span></div><div class="rs-sum"><span>' + (a.balance >= 0 ? 'Balance due' : 'To refund') + '</span><span><b>' + money(Math.abs(a.balance)) + '</b></span></div>'; };
      const wireRows = () => { $$('.bxDel', bg).forEach(x => x.onclick = () => { x.closest('tr').remove(); draw(); }); $$('#bqExtras input, #bqExtras select', bg).forEach(x => { x.oninput = draw; x.onchange = draw; }); };
      if ($('#bqAddExtra', bg)) $('#bqAddExtra', bg).onclick = () => { $('#bqExtras tbody', bg).insertAdjacentHTML('beforeend', extraRow({ gst: UI.val('bqGstHall', bg) }, Date.now())); wireRows(); };
      // The rent follows the hall and the session until it is typed over
      const rentOf = () => { const h = this.hall(UI.val('bqHallSel', bg), st); return h ? num(UI.val('bqSession', bg) === 'Full day' ? h.dayRent || h.rent : h.rent) : 0; };
      let auto = isNew || num(b.hallRent) === (() => { const h = this.hall(b.hallId, st); return h ? num(b.session === 'Full day' ? h.dayRent || h.rent : h.rent) : -1; })();
      if (!locked) {
        ['bqHallSel', 'bqSession'].forEach(id => { $('#' + id, bg).onchange = () => { if (auto) $('#bqRent', bg).value = rentOf() || ''; draw(); }; });
        $('#bqRent', bg).addEventListener('input', () => { auto = false; });
        ['bqRent', 'bqPlates', 'bqPlate', 'bqGstHall', 'bqGstFood'].forEach(id => { $('#' + id, bg).addEventListener('input', draw); $('#' + id, bg).addEventListener('change', draw); });
        // A host who is a customer already: the phone, email, address and GSTIN of the contact
        $('#bqName', bg).addEventListener('change', () => { const c = contacts.find(k => k.name.toLowerCase() === $('#bqName', bg).value.trim().toLowerCase()); if (!c) return; [['bqPhone', c.phone], ['bqEmail', c.email], ['bqAddr', String(c.address || '').replace(/\n/g, ', ')], ['bqGstin', c.gstin]].forEach(f => { if (!$('#' + f[0], bg).value.trim() && f[1]) $('#' + f[0], bg).value = f[1]; }); });
      }
      wireRows(); draw();
      return bg;
    },
    // An advance or the balance, taken against a booking, with a receipt
    collect(b, then) {
      const a = this.account(b), modes = Rental.settings().modes;
      return UI.modal({ title: 'Collect from ' + b.customer.name + ' · ' + b.no, body: '<div class="hint" style="margin:0 0 10px">' + esc(this.hallName(b) + ', ' + b.date + ', ' + b.session + ' · ' + b.event) + '. Total ' + money(a.total) + ', paid ' + money(a.paid) + ', due ' + money(Math.max(0, a.balance)) + '.</div>' +
          '<div class="grid2">' + UI.field('Amount', UI.input('bpAmt', a.balance > 0 ? a.balance : '', { type: 'number', attrs: ' min="0" step="any"' }), { req: true }) + UI.field('Collected by', UI.select('bpMode', modes, modes.includes('UPI') ? 'UPI' : modes[0])) + '<div class="field"><label>Date</label>' + UI.dateInput('bpDate', U.today()) + '</div>' + UI.field('Reference', UI.input('bpRef', '', { placeholder: 'UPI reference, cheque number' })) + '</div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }].concat([['Save', false, 'outline'], ['Save & print receipt', true, 'green']].map(x => ({ label: x[0], cls: x[2], onClick: (bg) => {
          const amount = r2(UI.val('bpAmt', bg)); if (amount <= 0) { UI.mark('bpAmt', true, bg); return false; }
          b.payments = b.payments.concat([{ id: U.uid(), date: UI.dateVal('bpDate', bg) || U.today(), amount, mode: UI.val('bpMode', bg), ref: String(UI.val('bpRef', bg)).trim(), receiptNo: this.nextReceipt() }]);
          if (b.status === 'enquiry') b.status = 'confirmed';   // money taken confirms the booking
          if (Store.update('banquets', b) === false) return false;
          const after = this.account(b); UI.toast(money(amount) + ' collected from ' + b.customer.name + (after.balance > 0.005 ? ': ' + money(after.balance) + ' still due' : ': all paid'), 4000, 'ok');
          then(); if (x[1]) this.printReceipt(b, b.payments.length - 1);
        } }))) });
    },
    printReceipt(b, i) {
      const p = b.payments[i]; if (!p) return; const a = this.account(b), co = Store.company();
      UI.pdf('BANQUET RECEIPT ' + (p.receiptNo || ''), 'Received from ' + b.customer.name + (b.customer.phone ? ' (' + b.customer.phone + ')' : '') + ' · Booking ' + b.no + ' · ' + this.hallName(b) + ', ' + b.date + ', ' + b.session + ' · ' + p.date + ' · ' + p.mode + (p.ref ? ' ' + p.ref : ''),
        ['Particulars', 'Amount'], [[b.event + ' at ' + this.hallName(b) + ' on ' + b.date + ' (' + b.session + ')', money(a.total)], ['Received with thanks by ' + (co.name || ''), money(p.amount)], ['Received so far', money(a.paid)], [a.balance > 0.005 ? 'Balance due' : 'Nothing is due', money(Math.max(0, a.balance))]], { right: [1], bold: [1] });
    },
    // The function sheet: the booking on a page, for the host and for the people who run the day
    printSheet(b) {
      const a = this.account(b), n2 = (v) => U.indianNumber ? U.indianNumber(v) : r2(v).toFixed(2), rows = a.lines.map((l, i) => [i + 1, l.desc, l.detail || '', n2(l.qty), n2(l.rate), n2(l.amount), l.gst ? l.gst + '%' : '-', n2(l.tax), n2(r2(l.amount + l.tax))]);
      const bold = [rows.length]; rows.push(['', 'Total (rounded)', '', '', '', n2(a.taxable), '', n2(a.tax), n2(a.total)]);
      b.payments.forEach(p => rows.push(['', 'Received ' + (p.mode || '') + (p.receiptNo ? ' · ' + p.receiptNo : ''), p.ref || '', '', '', '', '', p.date || '', n2(p.amount)]));
      bold.push(rows.length); rows.push(['', a.balance >= 0 ? 'Balance due' : 'To refund', '', '', '', '', '', '', n2(Math.abs(a.balance))]);
      UI.pdf('BANQUET BOOKING ' + b.no, [b.customer.name + (b.customer.phone ? ' (' + b.customer.phone + ')' : ''), b.event, this.hallName(b), b.date + ' · ' + b.session, num(b.guests) ? num(b.guests) + ' guests' : '', pick(STATUS, b.status)[1]].filter(Boolean).join(' · '),
        ['Sl', 'Particulars', 'Details', 'Qty', 'Rate', 'Amount', 'GST %', 'GST', 'Total'], rows, { right: [3, 4, 5, 6, 7, 8], bold, outro: b.notes ? ['**Notes.** ' + b.notes] : [] });
    },

    // ------------------------------------------------------------ the invoice (invoice.js, route invoice?fromBanquet=<id>)
    invoiceFor(id, inv) {
      const b = this.find(id); if (!b) return null;
      const st = Rental.settings(), a = this.account(b, st), g = b.customer;
      // The place of supply of a hall is where it stands: the tax of its own state whatever the host's (IGST Act s.12(3))
      inv.buyer = { name: g.name + (g.address ? '\n' + g.address : ''), phone: g.phone || '', email: g.email || '', gstin: g.gstin || '', state: inv.buyer.state };
      inv.sameShip = true; inv.consignee = JSON.parse(JSON.stringify(inv.buyer));
      inv.items = a.lines.map((l, n) => ({ sl: n + 1, desc: l.desc, hsn: l.sac || '', gst: String(l.gst), inc: false, qty: l.qty, uqc: l.uqc, rate: l.rate, taxable: 0, totalIncl: 0, subSerial: '', subDesc: l.detail || '', subInfo: '' }));
      inv.other = Object.assign({}, inv.other, { reference: 'Banquet ' + b.no, info: this.hallName(b, st) + ', ' + b.date + ', ' + b.session + (a.paid > 0 ? ' · advance received ' + money(a.paid) : '') });
      const last = b.payments.slice(-1)[0], mode = last ? (/cash/i.test(last.mode) ? 'Cash' : /cheque/i.test(last.mode) ? 'Cheque' : 'Online') : 'Cash';
      inv.payment = a.balance > 0.5 ? 'Credit' : mode;
      inv.banquetBooking = b.id;
      return inv;
    },
    // A saved invoice that was made for a booking: the booking names it, and an event that was invoiced is completed
    invoiced(inv) { const b = this.find(inv.banquetBooking); if (!b || b.invoiceNo === inv.no) return; b.invoiceNo = inv.no; if (b.status === 'confirmed' && ms(b.date) <= ms(U.today())) b.status = 'done'; Store.update('banquets', b); }
  };

  // An address of its own (#banquets), for the tile of the Android app: the Banquets tab of Rental
  App.routes.banquets = () => App.go('rental', { tab: 'banquets' });
  global.Banquet = Banquet;
})(window);
