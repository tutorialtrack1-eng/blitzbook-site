/* BlitzBook web portal - Training: the practice companies of a student (Training > My Companies).

   A student practises three kinds of billing: a business that has no GSTIN and bills an INVOICE without tax, one
   that is registered and bills a TAX INVOICE, and one registered under the composition scheme, which bills a BILL OF
   SUPPLY and charges no tax. So a student login keeps several companies, each with books of its own
   (companies.js: a namespace, a sync state and a Training practice a company), and makes, opens and deletes them here
   and nowhere else: the Companies screen of a member is not a student's, and the company chip of the bar comes here.

   Without GST: the company has the name the student gives it and no GSTIN; its invoices carry no tax.
   With GST:    the GSTIN is never typed. It comes from a practice GST registration made while the company is open
                (Training > GST Registration), approved by the trainer: the name, the GSTIN and the address of that
                registration then go into the company (training.js, setMine), and its invoices carry the tax.
   Composition: the same, with Option For Composition in the application (ticked by itself for a company made for
                it): the company profile is then a Composition one, and its document is a BILL OF SUPPLY.

   The server lets a student login make companies without a licence, up to a limit (server/supabase/
   student_companies.sql: create_company, company_paid, student_companies). */
(function (global) {
  'use strict';
  const { esc } = U;
  const K = Training.kit;
  const keyOf = (c) => c.primary ? '' : c.id;

  const Cos = {
    LIMIT: 3,
    // The companies the login owns, the first one first, each with the GSTIN of its profile: from the server, else as this browser knows them
    async list() {
      const u = App.user, prof = (c) => Store.peek(Store.ns(u.id, keyOf(c)), 'company', {}) || {}, local = (c) => String(prof(c).gstin || '');
      // (composition: as the server says it, gst_type; else as the profile kept in this browser says it)
      const comp = (c, g) => !!g && (c.gst_type != null && c.gst_type !== '' ? c.gst_type === 'Composition' : prof(c).gstType === 'Composition');
      let r = null;
      try { r = await Companies.rpc('student_companies'); } catch (e) { /* a server without the question: the list of the companies */ }
      await Companies.load().catch(() => null);
      if (r && Array.isArray(r.list)) { this.LIMIT = parseInt(r.limit, 10) || this.LIMIT; return r.list.map(c => { const gstin = String(c.gstin || '') || local(c); return { id: c.id, name: c.name || '', primary: !!c.primary, gstin, comp: comp(c, gstin) }; }); }
      return Companies.list().filter(c => c.role === 'owner').map(c => ({ id: c.id, name: c.name || '', primary: !!c.primary, gstin: local(c), comp: comp({}, local(c)) }));
    },
    async open() {
      if (!K.isStudent()) return Training.home();
      const root = K.frame('My Companies', 'companies',
        K.card('Practice companies', '<p style="margin:0 0 8px">Keep the books of more than one business. Make a company <b>without GST</b> to practise the invoice of a business that is not registered (an INVOICE without tax), a company <b>with GST</b> to practise the TAX INVOICE and the returns, and a company under the <b>composition scheme</b> to practise the BILL OF SUPPLY, CMP-08 and GSTR-4. Each company has its own invoices, purchases, parties, reports and Training practice.</p>' +
          '<div class="btnrow" style="margin:0 0 10px"><button class="btn green" id="tcNew">' + icon('plus') + ' New company</button><button class="btn outline" id="tcProfile">Company Profile</button></div><div id="tcList"><div class="hint">Loading…</div></div>'));
      const here = () => root.isConnected && App.current && App.current.route === 'training' && App.current.params.tab === 'companies';
      $('#tcProfile', root).onclick = () => Company.edit(false);
      if (!Companies.available()) { $('#tcList', root).innerHTML = '<div class="empty">Your companies are kept in your login on the server, and this browser is not connected to it right now.</div>'; $('#tcNew', root).disabled = true; return; }
      const list = await this.list();
      if (!here()) return;
      const cur = Store.cid || '';
      $('#tcList', root).innerHTML = K.table(['Company', 'Billing', ''], list.map(c => { const key = keyOf(c), on = key === cur;
        return '<tr' + (on ? ' class="grp"' : '') + '><td class="left"><b>' + esc(c.name || 'Practice books') + '</b>' + (c.primary ? '<div class="small muted">Your first company' + (c.name ? '' : ': open it and give it a name under Company Profile') + '</div>' : '') + '</td>' +
          '<td class="left">' + (c.gstin && c.comp ? '<span class="pill ok">Composition</span> <span class="small">GSTIN ' + esc(c.gstin) + '</span><div class="small muted">BILL OF SUPPLY: no tax is charged on it</div>' : c.gstin ? '<span class="pill ok">With GST</span> <span class="small">GSTIN ' + esc(c.gstin) + '</span>' : '<span class="pill warn">Without GST</span> <span class="small muted">no GSTIN: invoices without tax</span>') + '</td>' +
          '<td class="actions">' + (on ? '<span class="pill ok">Open now</span>' : '<button class="btn sm" data-tcopen="' + esc(key) + '">Open</button>') +
          (c.gstin ? '' : '<button class="btn sm outline" data-tcreg="' + esc(key) + '" title="Apply for a practice GST registration in this company: once your trainer approves it, the company bills with GST">Register for GST</button>') +
          (c.primary ? '' : '<button class="btn sm red" data-tcdel="' + esc(c.id) + '">Delete</button>') + '</td></tr>'; }), 'tcTable') +
        '<div class="hint" style="margin-top:8px">' + list.length + ' of ' + this.LIMIT + ' companies. The company that is open is named in the top bar; its name and address are changed under Company Profile. A GSTIN is never typed: it comes from the practice GST registration of the company.</div>';
      $('#tcNew', root).onclick = () => list.length >= this.LIMIT ? UI.alert('No more companies', 'A student login keeps ' + this.LIMIT + ' practice companies at most. Delete one you no longer need.') : this.create();
      $$('[data-tcopen]', root).forEach(b => b.onclick = () => this.switchTo(b.dataset.tcopen, { tab: 'companies' }));
      $$('[data-tcreg]', root).forEach(b => b.onclick = () => this.switchTo(b.dataset.tcreg, { tab: 'gstreg' }));
      $$('[data-tcdel]', root).forEach(b => b.onclick = () => { const c = list.find(x => x.id === b.dataset.tcdel);
        UI.confirm('Delete Company', 'Delete "' + (c.name || 'this company') + '" and all its practice books (invoices, parties, purchases, returns)? This cannot be undone.', async () => {
          try { Companies.checked(await Companies.rpc('delete_company', { cid: c.id }), 'Delete'); } catch (e) { UI.toast(e.message || 'No connection', 6000); return; }
          if (Store.cid === c.id) await this.switchTo('', { tab: 'companies' }); else { await Companies.load().catch(() => null); if (here()) this.open(); }
          UI.toast('Company deleted');
        }, 'Delete'); });
    },
    // Opens the books of a company and comes back to a Training screen
    async switchTo(key, p) {
      if ((Store.cid || '') !== (key || '')) await Companies.switchTo(key || '');
      App.go('training', p || { tab: 'companies' });
    },
    create() {
      const bg = UI.modal({ title: 'New Practice Company',
        body: UI.field('Company name', UI.input('tcName', '', { attrs: ' maxlength="120"' }), { req: true }) +
          UI.field('Billing', UI.select('tcKind', [['nogst', 'Without GST: not registered, an INVOICE without tax'], ['gst', 'With GST: registered, a TAX INVOICE with tax'], ['comp', 'Composition: registered under the composition scheme, a BILL OF SUPPLY']], 'nogst'), { req: true }) +
          '<div class="hint" id="tcKindHint" style="margin:-4px 0 8px"></div>' +
          Company.fyFields('tcFy', U.fyFirstYear(new Date(), 4), 4, 'The financial year the books of this company begin from: entries dated before its first day are refused.'),
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Create', cls: 'green', onClick: (m) => {
          const name = UI.val('tcName', m).trim(), gst = UI.val('tcKind', m) === 'nogst' ? '' : UI.val('tcKind', m), fy = Company.fyValue('tcFy', m);
          if (!name) { UI.mark('tcName', true, m); UI.toast('Enter the company name'); return false; }
          if (!fy.year) { UI.mark('tcFyY', true, m); UI.toast('Enter the year the financial year starts in (for example ' + U.fyFirstYear(new Date(), fy.month) + ')'); return false; }
          const btns = $$('.mf button, button', m); btns.forEach(b => { b.disabled = true; });
          this.make(name, fy, gst).then(() => m.remove(), e => { btns.forEach(b => { b.disabled = false; }); UI.toast(e.status === 404 ? 'Companies are not set up on the server yet' : /Additional company licence/.test(e.message || '') ? 'Practice companies of a student are not set up on the server yet (student_companies.sql)' : e.message || 'No connection', 8000); });
          return false;
        } }] });
      const hint = () => { const k = UI.val('tcKind', bg); $('#tcKindHint', bg).textContent = k === 'comp' ? 'The GSTIN is not typed. After the company is made you apply for its practice GST registration (Training > GST Registration) with Option For Composition, which is ticked for you: choose the category of the levy there. When your trainer approves it, the company bills a BILL OF SUPPLY, charges no CGST, SGST or IGST, sells within its own State only, and files CMP-08 and GSTR-4. Until then it bills without tax.' : k === 'gst' ? 'The GSTIN is not typed. After the company is made you apply for its practice GST registration (Training > GST Registration); when your trainer approves it, the name, GSTIN and address of the registration go into this company. Until then it bills without tax.' : 'The company has no GSTIN: its invoice is headed INVOICE and carries no CGST, SGST or IGST.'; };
      $('#tcKind', bg).addEventListener('change', hint); hint();
      Company.wireFy('tcFy', bg);
    },
    // Makes the company on the server with its financial year, opens it, and for one with GST ('gst') or under the
    // composition scheme ('comp') goes on to its registration
    async make(name, fy, gst) {
      const r = Companies.checked(await Companies.rpc('create_company', { name_in: name, group_in: '' }), 'Create');
      try { await Sub.withToken((token) => Supabase.http('POST', '/rest/v1/books?on_conflict=user_id,k', [{ user_id: r.id, k: 'company', d: { company_name: r.name || name, fy_start: String(fy.year), fy_month: fy.month } }], token, { Prefer: 'resolution=merge-duplicates,return=minimal', 'X-Company': r.id })); }
      catch (e) { /* the year is chosen in Company Profile */ }
      await Companies.load().catch(() => null);
      if (!Companies.find(r.id)) throw new Error('The company was made, but could not be opened: open it from My Companies in a moment');
      await Companies.switchTo(r.id);
      // (the name is in the books of the company at once, whether the first sync round has brought the profile or not)
      const c = Store.company(); if (!c.name) Store.saveCompany(Object.assign({}, c, { country: 'IN', name: r.name || name, fyStart: c.fyStart || String(fy.year), fyMonth: c.fyMonth || fy.month }));
      App.refreshBar();
      if (gst === 'comp') { Training.wantComp(true); App.go('training', { tab: 'gstreg' }); this.registerOptions(name, 'To bill under the composition scheme this company needs a GSTIN. Press New Registration here and apply (Part A, then Part B): on Business Details, Option For Composition is ticked for you, and you choose the category of the levy. When your trainer approves the application, the GSTIN comes into this company and it bills a BILL OF SUPPLY without tax.'); }
      else if (gst) { App.go('training', { tab: 'gstreg' }); this.registerOptions(name, 'To bill with GST this company needs a GSTIN. Press New Registration here and apply (Part A, then Part B); when your trainer approves the application, the GSTIN comes into this company and its invoices carry the tax.'); }
      else { App.go('training', { tab: 'companies' }); UI.toast(name + ' is open: it bills without GST', 5000, 'ok'); this.registerOptions(name, name + ' bills without GST as it is. It can be registered in the practice all the same.'); }
    },
    /* A company that is made is offered its registrations, each a practice of Training: the GSTIN (Form GST REG-01), the
       incorporation with the Registrar of Companies (SPICe+, which gives a CIN, a PAN and a TAN), and the income tax
       e-filing account of its PAN. Any of them, in any order, or later from the Training menu. */
    registerOptions(name, lead) {
      const opts = [['gst', 'GST', 'Registration (Form GST REG-01): Part A, Part B, the approval and a dummy GSTIN', { tab: 'gstreg' }], ['mca', 'MCA', 'Incorporation (SPICe+, INC-32): a dummy CIN, PAN and TAN, then the other company forms', { tab: 'mca', f: 'INC32' }], ['it', 'Income Tax', 'Register the PAN on the e-filing practice, then returns, forms and e-Pay Tax', { tab: 'itax' }]];
      const bg = UI.modal({ title: name + ' is open', body: '<p>' + esc(lead) + '</p><div class="trn-sub" style="margin:10px 0 6px">Register this company in</div><div class="trn-tiles" id="tcRegOpts">' + opts.map(o => '<button class="trn-tile sec" type="button" data-regopt="' + o[0] + '"><div class="th">' + esc(o[1]) + '</div><div class="tb">' + esc(o[2]) + '</div></button>').join('') + '</div><div class="hint">Any of them, in any order. They are also in the Training menu: GST, MCA - Companies and Income Tax.</div>', buttons: [{ label: 'Later', cls: 'outline' }] });
      $$('[data-regopt]', bg).forEach(b => b.onclick = () => { const o = opts.find(x => x[0] === b.dataset.regopt); bg.remove(); App.go('training', o[3]); });
    }
  };
  Training.Cos = Cos;
})(window);
