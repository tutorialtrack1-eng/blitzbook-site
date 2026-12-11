/* BlitzBook web portal - Features & Buttons (Settings > Features & Buttons).

   What a company is offered used to be written into each screen: every invoice had a Delivery Challan button and
   every menu a Delivery Challans tab, whatever the company does. Here it is one list instead. Every tab of the menu
   and every optional button is a feature with a key; a feature has a DEFAULT worked out from the businesses of the
   company (business.js) and from what its books already hold, and the owner or an admin can switch any of them off,
   or on, against that default. So nobody has to set anything up: a services company starts without delivery
   challans and procurement, a trader starts with them, and either can change its mind.

     key      a feature of the list below ('challans', 'poUpload' ...), or 'tab:<tab id>' for a menu tab that has no
              entry of its own (the tab id is Companies.tabId: 'sales', 'notes:DN', 'inventory:count')
     default  FEATURES[..].def() when the feature has one, else on. A default never hides what is in use: delivery
              challans stay on for a company that has made one.
     choice   only a choice against the default is kept, as features: { key: true / false } of the company's
              'settings' record (synced, read by every login of the company), so a feature follows the business
              again once the choice is cleared (Use standard).

   A tab that is off leaves the menu, the dashboard and the screens of everybody in the company, the owner included
   (Business.hiddenIds adds Features.hiddenTabs, so the menu, the route guard, the tiles and hideTabs for the Android
   app all follow); Tab Access then narrows what each role sees of what is on. A screen asks Features.on(key) before
   it draws a button. The Dashboard, the Company group and the Settings are never off. */
(function (global) {
  'use strict';
  const { esc } = U;
  const lines = () => (global.Business ? Business.lines() : ['General']);
  const has = (col) => { try { return Store.list(col).length > 0; } catch (e) { return false; } };
  // A restaurant's own line (dine-in billing) sends nothing out; a Food and Beverages trader or distributor does
  const dineIn = (l) => l === U.FNB_ACTIVITY && !!global.Business && Business.restaurant();
  // Whether one of the businesses sends goods to a buyer: a trader, a manufacturer, a contractor, a transporter
  const sendsGoods = () => lines().some(l => l === 'Transporter' || (!U.NO_GOODS_LINES.includes(l) && !dineIn(l)));
  // Whether every business of the company is a restaurant
  const onlyDineIn = () => lines().every(dineIn);

  /* g = the heading it is listed under; tabs = the menu tabs it carries; def = the default for this company (absent
     = on); why = what the default goes by, shown when it is off. */
  const FEATURES = [
    { id: 'challans', g: 'Sales', t: 'Delivery challans', tabs: ['challans'], d: 'The Delivery Challans tab, and the Challan buttons on Sales and on an invoice.',
      def: () => sendsGoods() || has('challans'), why: 'for a business that sends goods out' },
    { id: 'procurement', g: 'Purchases', t: 'Procurement', tabs: ['procurement'], d: 'Requisitions, purchase orders and goods receipts.',
      def: () => U.keepsGoods(lines()) || has('procure'), why: 'for a business that buys goods' },
    { id: 'poUpload', g: 'Buttons', t: 'Upload PO', d: 'Sales: invoices made from a sheet of customer purchase orders.', def: () => !onlyDineIn(), why: 'not for a restaurant' },
    { id: 'invReceipt', g: 'Buttons', t: 'Receipt', d: 'Sales and the invoice: record the money received against an invoice.' },
    { id: 'invEmail', g: 'Buttons', t: 'Email', d: 'Sales and the invoice: email the invoice to the buyer.' },
    { id: 'invDuplicate', g: 'Buttons', t: 'Duplicate', d: 'Sales and the invoice: a new invoice with the same buyer and items.' },
    // The fields of the invoice (invoice.js). One that is off is hidden on a new invoice and is not printed; an invoice
    // that already holds a value in it keeps showing it. The fields of Other Details are Settings > Invoice Fields.
    { id: 'fldShip', g: 'Fields', t: 'Shipping / consignee details', d: 'Shipping same as Billing, and the Ship To block of an invoice.', def: () => sendsGoods(), why: 'for a business that sends goods out' },
    { id: 'fldTds', g: 'Fields', t: 'TDS on a customer or supplier', d: 'TDS applicable, with its section and rate, on a contact.', def: () => (U.isIndia() && !onlyDineIn() && !lines().every(l => l === 'Retailer')) || Store.list('contacts').some(c => c.tds), why: 'not for a restaurant or a retail shop' },
    { id: 'fldDue', g: 'Fields', t: 'Payment due date', d: 'Printed on the PDF; a Credit invoice gets it from the credit period.' },
    { id: 'fldTerms', g: 'Fields', t: 'Terms & conditions', d: 'The tick that prints the terms of the Company Profile on the PDF.' },
    { id: 'fldCurrency', g: 'Fields', t: 'Invoice currency', d: 'An invoice shown and printed in another currency, with its exchange rate.', def: () => !!global.Currency && Currency.codes().length > 0, why: 'for a company that has added currencies (Company > Currencies & Rates)' }
  ];
  const BY_ID = {}; FEATURES.forEach(f => { BY_ID[f.id] = f; });
  const TAB_KEY = {}; FEATURES.forEach(f => (f.tabs || []).forEach(t => { TAB_KEY[t] = f.id; }));

  const Features = {
    FEATURES,
    choices() { const d = global.Settings ? Settings.doc().features : null; return d && typeof d === 'object' && !Array.isArray(d) ? d : {}; },
    keyOfTab(id) { return TAB_KEY[id] || 'tab:' + id; },
    standard(key) { const f = BY_ID[key]; if (!f || !f.def) return true; try { return !!f.def(); } catch (e) { return true; } },
    on(key, choices) { const v = (choices || this.choices())[key]; return typeof v === 'boolean' ? v : this.standard(key); },
    tabOn(id, choices) { return this.on(this.keyOfTab(id), choices); },
    // The groups whose tabs can be switched: those of the bar that the businesses show, without Company
    groups() { return (global.Business ? Business.groups() : []).filter(g => Business.shown(g.t)); },
    // The menu tabs that are off (tab ids), for Business.hiddenIds
    // Whether the company keeps a stock of goods: one of its businesses does, or Inventory is switched on
    stockOn() { return !global.Business || Business.goods() || Business.shown('Inventory'); },
    // Whether one of the businesses sends goods to a buyer (what an e-way bill and a challan are for)
    sendsGoods() { return sendsGoods(); },
    hiddenTabs() {
      const c = this.choices();
      // Nothing chosen off and no default off: the usual case, answered without walking the menu
      if (!Object.keys(c).some(k => c[k] === false) && !FEATURES.some(f => f.tabs && !this.on(f.id, c))) return [];
      const out = [];
      (global.Business ? Business.groups() : []).forEach(g => g.items.forEach(it => { const id = Companies.tabId(it); if (!this.tabOn(id, c) && !out.includes(id)) out.push(id); }));
      return out;
    },
    // Keeps only the choices that differ from the default, and writes the tabs that are off for the Android app
    save(state) {
      const out = {};
      Object.keys(state).forEach(k => { if (typeof state[k] === 'boolean' && state[k] !== this.standard(k)) out[k] = state[k]; });
      if (Settings.save({ features: Object.keys(out).length ? out : undefined }) === false) return false;
      if (global.Business && Business.mayEdit()) Business.save(Business.doc());
      return true;
    },

    // ---- Settings > Features & Buttons
    tab() {
      const edit = Settings.mayEdit(), c = this.choices(), co = Store.company();
      const tick = (key, t, d) => { const std = this.standard(key), on = this.on(key, c), f = BY_ID[key];
        return '<label class="check" title="' + esc(d || '') + '"><input type="checkbox" class="ftTick" data-key="' + esc(key) + '"' + (on ? ' checked' : '') + (edit ? '' : ' disabled') + '> ' + esc(t) +
          (on !== std ? ' <span class="pill warn">your choice</span>' : '') +
          (d || !std ? '<div class="small muted" style="margin-left:24px">' + esc(d || '') + (!std ? (d ? ' ' : '') + 'Off as standard' + (f && f.why ? ': it is ' + esc(f.why) : '') + '.' : '') + '</div>' : '') + '</label>'; };
      const groups = this.groups().map(g => '<div class="card white"><div class="hd">' + esc(g.t) + '</div><div class="bd"><div class="grid3">' +
        g.items.map(it => { const id = Companies.tabId(it), key = this.keyOfTab(id), f = BY_ID[key]; return tick(key, it.t, f ? f.d : ''); }).join('') + '</div></div></div>').join('');
      const buttons = FEATURES.filter(f => f.g === 'Buttons'), fields = FEATURES.filter(f => f.g === 'Fields');
      const any = Object.keys(c).length > 0;
      return { html: '<div class="card white"><div class="bd"><div class="hint" style="margin:0">BlitzBook starts <b>' + esc(co.name || 'this company') + '</b> with the tabs, buttons and invoice fields a business of its kind uses (<b>' + esc(U.activityText(co)) + '</b>' + (lines().length > 1 ? ' and ' + (lines().length - 1) + ' more' : '') + '). ' +
          'Untick what the company does not use and tick what it does: the choice holds for everybody in the company, the owner included. ' + (any ? '<span class="pill warn">your choice</span> marks what differs from the standard.' : 'Everything is as standard now.') +
          (edit ? '' : ' Only the owner or an admin can change this.') + '</div></div></div>' +
          '<div class="section-title">Tabs of the menu</div>' + groups +
          '<div class="section-title">Buttons</div><div class="card white"><div class="bd"><div class="grid3">' + buttons.map(f => tick(f.id, f.t, f.d)).join('') + '</div></div></div>' +
          '<div class="section-title">Fields</div><div class="card white"><div class="bd"><div class="grid3">' + fields.map(f => tick(f.id, f.t, f.d)).join('') + '</div><div class="hint">A field that is off is left off a new invoice and its printout; an invoice that already holds a value in it keeps showing it. Destination, vehicle, transporter, order and reference are chosen under Invoice Fields.</div></div></div>' +
          '<div class="hint">A whole group of the menu (Inventory, HR, Hotel ...) is turned on or off under Businesses &amp; Tabs; what each role sees of the tabs that are on is set under Tab Access.</div>' +
          (edit ? '<div class="btnrow"><button class="btn green" id="ftSave">Save</button><button class="btn outline" id="ftStd" title="Every tab and button as a business of this kind starts">Use standard</button></div>' : ''),
        wire: (root, again) => {
          if (!edit) return;
          const done = (msg) => { UI.toast(msg, 3000, 'ok'); App.refreshNav(); again(); };
          $('#ftSave').onclick = () => { const st = Object.assign({}, this.choices()); $$('.ftTick', root).forEach(x => { st[x.dataset.key] = x.checked; }); if (this.save(st) !== false) done('Features saved'); };
          $('#ftStd').onclick = () => { if (this.save({}) !== false) done('Standard features for ' + U.activityText(co)); };
        } };
    }
  };

  global.Features = Features;
})(window);
