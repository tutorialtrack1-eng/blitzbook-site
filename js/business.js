/* BlitzBook web portal - Businesses & Tabs (Company > Businesses & Tabs). A company may run more than one business:
   a hotel with its own restaurant, a retailer that also services what it sells, a staffing agency that also trades.
   The main line of activity stays in the Company Profile (it decides how the invoice looks); the others are ticked
   here or in the Company Profile (Other Lines of Activity), and here is also which menu groups the company is shown at all.

   Every group of the menu follows the businesses. Hotel (accommodation), Rental (property let by the month), Restaurant,
   Projects (construction, real estate, services), Manpower (a manpower and staffing agency) and Professionals (an
   accountant, a tax professional, a consultant) are shown ONLY to a company that has that business as its main line or
   as a further one: they can be turned off, never on by hand (STRICT). Inventory is shown to a business that keeps goods;
   one that does not (services, staffing, transport, letting, accommodation, real estate) is asked in the Company
   Profile whether it keeps stock too, and that answer is the choice tabs.Inventory = true. Sales, Purchases, Records
   and HR are everybody's. The owner or an admin can turn a group off (and Inventory on) against the suggestion; only
   such a choice is kept (tabs: { group: true / false }), so a group follows the businesses again once the choice is
   cleared (Use suggested).

   A group that is off leaves the menu, the dashboard and the screens of everybody in the company, the owner
   included; Tab Access (companies.js) then narrows what each role sees of the groups that are on. The Dashboard
   and the Company group are never off.

   Kept in the books as one record, 'biz' (synced like the roles): { lines: [line], tabs: { group: bool }, hideTabs:
   [tab id] }. hideTabs is the menu entries of the groups that are off, written on every save for the Android app,
   which hides those tiles the way it hides the tabs of a role (MainActivity.myHiddenTabs). */
(function (global) {
  'use strict';
  const { esc } = U;
  const KEY = 'biz';
  // What can be ticked as a further business: the lines of activity, and a manpower and staffing agency
  const LINES = U.LINE_OF_ACTIVITIES.filter(a => a !== 'General').concat([U.STAFFING_SERVICE, U.PROFESSIONAL_SERVICE]);
  // The groups that belong to one kind of business: shown only with that business, whatever was chosen by hand
  const STRICT = ['Hotel', 'Rental', 'Restaurant', 'Projects', 'Manpower', 'Professionals'];
  const LINE_HINT = {
    'Hotel and Accommodation': 'Rooms let by the night: the Hotel group (front desk, room chart, reservations, guest register, occupancy)',
    'Rental Services': 'Property let by the month, and halls let by the day: the Rental group (buildings, rooms, beds, furniture, tenants, rent and collections, banquets)',
    'Food and Beverages': 'A restaurant, cafe or canteen: the Restaurant group (take order, kitchen KOT, billing)',
    'Construction': 'A contractor: the Projects group (work orders, the bill of quantities, running bills with retention and advance recovery, costs)',
    'Real Estate': 'A developer or promoter: the Projects group (units, bookings, payment plans, demands, receipts from buyers)',
    'Services': 'Consulting, IT, design, repair and other services: the Projects group (engagements, milestones, retainers, time and bills)',
    'Retailer': 'A shop: goods invoices, Quick Products and the Inventory group',
    'Wholesale': 'A wholesaler or distributor: goods invoices with dispatch details, delivery challans, procurement and the Inventory group',
    'Manufacturing': 'A maker of goods: the Inventory group with the bill of materials, stores and transfers; dispatch details and delivery challans',
    'Textile': 'Fabrics, sarees, garments, yarn and job work on cloth: goods invoices with their items and the Inventory group',
    'Medical': 'A pharmacy, clinic or lab: medicines and health-service items, shelf life and expiry in the Inventory group',
    'Transporter': 'Goods transport: the consignment note details and freight items on the invoice',
    'Marketing Agency': 'An advertising, digital marketing, creative or PR agency: the Projects group (client retainers, campaigns by milestone, media spend billed on with a mark-up, time)',
    'IT Sector': 'Software, IT services and support: the Projects group (fixed-bid projects by milestone, time and material, AMC and support retainers, staff augmentation)',
    [U.STAFFING_SERVICE]: 'People deployed at clients: the Manpower group (roster, deployment, papers)',
    [U.PROFESSIONAL_SERVICE]: 'An accountant, a tax professional or a consultant: the Professionals group (the project report for a bank loan)'
  };

  const Business = {
    LINES, STRICT, LINE_HINT,
    doc() { const d = Store.get(KEY, null); const o = d && typeof d === 'object' ? d : {}; return { lines: Array.isArray(o.lines) ? o.lines.filter(l => LINES.includes(l)) : [], tabs: o.tabs && typeof o.tabs === 'object' ? o.tabs : {} }; },
    // The main line of activity (Company Profile); a Services company of the staffing type counts as a staffing agency
    main() { const c = Store.company(); if (U.isStaffingCo(c)) return U.STAFFING_SERVICE; const a = String(c.activity || ''); return a && !a.startsWith('Select') ? a : 'General'; },
    lines(d) { const out = [this.main()]; (d || this.doc()).lines.forEach(l => { if (!out.includes(l)) out.push(l); }); return out; },
    has(line) { return this.lines().includes(line); },
    hotel() { return this.has(U.HOTEL_ACTIVITY); },
    rental() { return this.has(U.RENTAL_ACTIVITY); },
    // A restaurant: the main line when it is one (a Food and Beverages trader or distributor is not), or Food and Beverages ticked as a further business (a hotel's own restaurant)
    restaurant(lines) { const c = Store.company(); if (String(c.activity || '') === U.FNB_ACTIVITY) return U.isRestaurantCo(c); return U.isRestaurantCo(c) || (lines || this.lines()).includes(U.FNB_ACTIVITY); },
    // The groups that can be turned off: those with entries, but not Company (the way back into everything) nor the
    // Settings behind the gear (not a group of the bar)
    groups() { return (App.nav ? App.nav() : []).filter(g => g.items && g.t !== 'Company' && g.bar !== false && (g.t !== 'Training' || Companies.trains())); },
    suggested(t, lines) {
      lines = lines || this.lines();
      if (t === 'Hotel') return lines.includes(U.HOTEL_ACTIVITY);
      if (t === 'Rental') return lines.includes(U.RENTAL_ACTIVITY);
      if (t === 'Restaurant') return this.restaurant(lines);
      if (t === 'Manpower') return lines.includes(U.STAFFING_SERVICE);
      // The practice of India's GST and income tax (training.js)
      if (t === 'Training') return U.isIndia() && Companies.trains();
      if (t === 'Professionals') return this.professional(lines);
      if (t === 'Inventory') return this.goods(lines);
      // The workings of a contractor, a developer and a services business (projects.js)
      if (t === 'Projects') return ['Construction', 'Real Estate'].concat(U.SERVICE_LINES).some(l => lines.includes(l));
      return true;
    },
    // A professional practice: Services of the professional type as the main line, or ticked as a further business
    professional(lines) { return U.isProfessionalCo(Store.company()) || (lines || this.lines()).includes(U.PROFESSIONAL_SERVICE); },
    // Whether one of the businesses keeps a stock of goods
    goods(lines) { return U.keepsGoods(lines || this.lines()); },
    // A login with the Professional licence prepares the project report in whichever company it works in
    proLogin() { try { return !!Store.cid && Companies.licKind() === 'pro'; } catch (e) { return false; } },
    // company: the state of the group for the company as a whole (what is written for the app), without what the login itself brings
    shown(t, d, company) {
      d = d || this.doc(); const v = d.tabs[t], sug = this.suggested(t, this.lines(d)) || (t === 'Professionals' && !company && this.proLogin());
      if (STRICT.includes(t)) return sug && v !== false;
      return typeof v === 'boolean' ? v : sug;
    },
    // The menu entries (tab ids, Companies.tabId) of every group that is off
    hiddenIds(d, company) { d = d || this.doc(); const out = []; this.groups().forEach(g => { if (!this.shown(g.t, d, company)) g.items.forEach(it => out.push(Companies.tabId(it))); });
      // ... and the tabs the company does not use (features.js): off as standard for its kind of business, or switched off
      if (global.Features) Features.hiddenTabs().forEach(id => { if (!out.includes(id)) out.push(id); });
      return out; },
    tabOff(it) { const h = this.hiddenIds(); return h.length > 0 && h.includes(Companies.tabId(it)); },
    // A screen is off when every menu entry that opens it is in a group that is off (with params: the entry they name)
    routeOff(route, params) {
      const h = this.hiddenIds(); if (!h.length) return false;
      const v = params && typeof params === 'object' ? Object.keys(params).map(k => params[k])[0] : '';
      if (v && h.includes(route + ':' + v)) return true;
      const ids = Companies.tabIds([route]); return ids.length > 0 && ids.every(id => h.includes(id));
    },
    tileOff(key) { const specs = (Companies.TILE_TABS || {})[key]; if (!specs) return false; const h = this.hiddenIds(); if (!h.length) return false; const ids = Companies.tabIds(specs); return ids.length > 0 && ids.every(id => h.includes(id)); },
    mayEdit() { return !Store.cid || ['owner', 'admin'].includes(Companies.role()); },
    save(d) {
      const out = { lines: d.lines.filter(l => LINES.includes(l) && l !== this.main()), tabs: {} };
      // Only a choice against the suggestion is kept, so a group follows the businesses again when it is cleared
      const lines = this.lines(out);
      // (a group of one kind of business is never turned on by hand: such a choice, made before the rule, is dropped)
      Object.keys(d.tabs || {}).forEach(t => { if (typeof d.tabs[t] === 'boolean' && d.tabs[t] !== this.suggested(t, lines) && !(STRICT.includes(t) && d.tabs[t])) out.tabs[t] = d.tabs[t]; });
      out.hideTabs = this.hiddenIds(out, true);
      return Store.set(KEY, out);
    },

    screen() {
      const edit = this.mayEdit(), d = this.doc(), main = this.main();
      const work = { lines: d.lines.slice(), tabs: Object.assign({}, d.tabs) };
      const root = App.view(App.header('Businesses & Tabs', edit ? '<div class="btnrow" style="margin:0"><button class="btn sm outline" id="bzReset" title="Every group as the businesses suggest">Use suggested</button><button class="btn sm green" id="bzSave">Save</button></div>' : '') +
        '<div class="card white"><div class="bd"><div class="hint" style="margin:0">A company can run more than one business: a hotel with its own restaurant, a shop that also repairs, an agency that also trades. ' +
        'Tick every business of <b>' + esc(Store.company().name || 'this company') + '</b>, then the menu groups to show. A group that is off leaves the menu and the dashboard of everybody in the company, the owner included; ' +
        'what each role sees of the groups that are on is set under <a href="#" id="bzTabs">Tab Access</a> (both are sections of Settings, the gear at the top right).</div></div></div>' +
        '<div class="section-title">Businesses</div>' +
        '<div class="card white"><div class="bd"><div class="kv" style="margin-bottom:8px"><b>Main line of activity:</b> ' + esc(U.activityText(Store.company())) + (edit ? ' <a href="#" id="bzProfile">change in Company Profile</a>' : '') + '</div>' +
        '<div class="grid2" id="bzLines">' + LINES.filter(l => l !== main).map(l => '<label class="check" title="' + esc(LINE_HINT[l] || '') + '"><input type="checkbox" class="bzLine" value="' + esc(l) + '"' + (work.lines.includes(l) ? ' checked' : '') + (edit ? '' : ' disabled') + '> ' + esc(l) + (LINE_HINT[l] ? '<div class="small muted" style="margin-left:24px">' + esc(LINE_HINT[l]) + '</div>' : '') + '</label>').join('') + '</div>' +
        '<div class="hint" id="bzLic" style="margin-top:10px"></div></div></div>' +
        '<div class="section-title">Tabs shown</div><div id="bzGroups"></div>');
      App.wireBack(root);
      $('#bzTabs').onclick = (e) => { e.preventDefault(); App.go('tabaccess'); };
      if ($('#bzProfile')) $('#bzProfile').onclick = (e) => { e.preventDefault(); App.go('company'); };
      // Two lines of activity come with the company; each one after those needs a licence (licences.js)
      const free = global.Lic ? Lic.LINES_FREE : 2, lk = global.Lic ? Lic.kind('line') : null, extra = (x) => Math.max(0, this.lines(x).length - free);
      const draw = () => {
        const lines = this.lines(work);
        const n = lines.length, more = extra(work);
        $('#bzLic').innerHTML = '<b>' + n + ' line' + (n === 1 ? '' : 's') + ' of activity.</b> ' + free + ' are included with the company' +
          (lk ? '; each further one needs an <b>' + esc(lk.name) + '</b> licence (Rs ' + U.indianNumber(lk.month).replace(/\.00$/, '') + ' a month or Rs ' + U.indianNumber(lk.year).replace(/\.00$/, '') + ' a year, under Company &gt; Licences)' : '') + '.' +
          (more ? ' <span class="pill warn">' + more + ' licence' + (more === 1 ? '' : 's') + ' needed</span>' : '');
        $('#bzGroups').innerHTML = '<div class="tablewrap"><table class="list cards" id="bzTable"><thead><tr><th>Group</th><th>Tabs in it</th><th>Suggested</th><th style="text-align:center">Show</th></tr></thead><tbody>' +
          this.groups().map(g => { const sug = this.suggested(g.t, lines), strict = STRICT.includes(g.t), on = strict ? sug && work.tabs[g.t] !== false : typeof work.tabs[g.t] === 'boolean' ? work.tabs[g.t] : sug;
            return '<tr data-g="' + esc(g.t) + '"><td data-l="Group"><b>' + esc(g.t) + '</b>' + (on !== sug ? ' <span class="pill warn">your choice</span>' : '') + '</td><td class="left small" data-l="Tabs">' + esc(g.items.map(it => it.t).join(', ')) + '</td>' +
              '<td data-l="Suggested">' + (sug ? '<span class="pill ok">Show</span>' : '<span class="pill">Hide</span>' + (strict ? '<div class="small muted">tick its business above</div>' : '')) + '</td><td style="text-align:center" data-l="Show"><input type="checkbox" class="bzShow" data-g="' + esc(g.t) + '"' + (on ? ' checked' : '') + (edit && !(strict && !sug) ? '' : ' disabled') + '></td></tr>'; }).join('') +
          '</tbody></table></div><div class="hint" style="margin-top:8px">The Dashboard and the Company group are always shown. Hotel, Rental, Restaurant, Projects, Manpower and Professionals are shown only with their business: tick it above (they can be turned off here). The other groups follow the businesses until they are turned on or off here; Use suggested clears those choices.</div>';
        $$('.bzShow', root).forEach(c => c.onchange = () => { work.tabs[c.dataset.g] = c.checked; draw(); });
      };
      draw();
      $$('.bzLine', root).forEach(c => c.onchange = () => { work.lines = $$('.bzLine', root).filter(x => x.checked).map(x => x.value); draw(); });
      if (!edit) return;
      $('#bzReset').onclick = () => { work.tabs = {}; draw(); };
      $('#bzSave').onclick = async () => {
        // A line of activity more than before, beyond the two included: a licence for it has to be free
        const add = extra(work) - extra(this.doc());
        if (add > 0 && global.Lic) {
          let s;
          try { s = await Lic.lineSeats(); }
          catch (e) { return UI.alert('Lines of activity', 'The licences could not be checked (' + (e.message || 'no connection') + '). Connect to the internet and save again.'); }
          const left = s ? s.seats - s.used : add;
          if (s && left < add) return UI.alert('Licence needed', 'A company has ' + free + ' lines of activity with it. ' + (add === 1 ? 'This further line needs' : 'These ' + add + ' further lines need') + ' an ' + lk.name + ' licence each (Rs ' + U.indianNumber(lk.month).replace(/\.00$/, '') + ' a month or Rs ' + U.indianNumber(lk.year).replace(/\.00$/, '') + ' a year): ' +
            (s.seats ? s.used + ' of your ' + s.seats + ' are in use' : 'you have none running') + '. ' + (!Store.cid || Companies.role() === 'owner' ? 'Buy ' + (add - Math.max(0, left)) + ' under Company > Licences, then save again.' : 'The owner of the company buys them under Company > Licences.'));
        }
        if (this.save(work) === false) return;
        UI.toast('Businesses and tabs saved', 3000, 'ok'); App.refreshNav(); this.screen();
      };
    }
  };

  App.routes.business = () => Business.screen();
  global.Business = Business;
})(window);
