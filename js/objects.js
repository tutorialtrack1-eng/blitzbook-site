/* BlitzBook web portal - Custom Objects (Records > Custom Objects).

   The lists a company makes for itself beside customers, items and invoices: vehicles, sites, routes, machines,
   sales people, contracts ... An object is made under Settings > Custom Fields ("+ New object", or here), where it
   also gets its fields (customfields.js: text, number, date, list, tick box, lookup, formula). This screen keeps the
   records of each object: add, edit, delete, search, Excel.

   A record: { id, obj: the object's id, name, cf: {field: value}, createdAt, updatedAt } in the 'cobj' list, synced
   under cob:<id> like every portal-only record (appformat.js, KINDS). The same list carries the reports saved in the
   Report Builder (obj '@report', builder.js); they are never shown here.

   Related records: a lookup field anywhere in the books that links to the open record (an invoice's Vehicle, a
   customer's Route) is listed in the record's dialog under "Linked from", the related lists of a CRM. */
(function (global) {
  'use strict';
  const { esc } = U;
  const CF = global.CustomFields;
  const lower = (v) => String(v == null ? '' : v).trim().toLowerCase();

  const Objects = {
    COL: 'cobj',
    mayWrite() { return !global.Companies || Companies.mayWrite(this.COL); },
    // Every record of the books that links to the record called name of a kind: [{entity, field, names: [..]}]
    linkedFrom(kind, name) {
      const k = lower(name), out = []; if (!k) return out;
      CF.all().filter(f => f.type === 'lookup' && (f.target || 'customer') === kind).forEach(f => {
        const hits = CF.records(f.entity).filter(r => lower(CF.bag(f.entity, r)[f.label]) === k).map(r => CF.nameOf(f.entity, r)).filter(Boolean);
        if (hits.length) out.push({ entity: f.entity, field: f.label, names: hits });
      });
      return out;
    },
    open(p) {
      p = p || {};
      const objs = CF.objects(), edit = global.Settings && Settings.mayEdit();
      const cur = objs.find(o => o.id === p.obj) || objs[0] || null;
      if (App.current && App.current.route === 'objects') App.current.params = cur ? { obj: cur.id } : {};
      const head = App.header('Custom Objects', '<div class="btnrow" style="margin:0">' + (cur && this.mayWrite() ? '<button class="btn sm" id="obAdd">+ Add ' + esc(cur.name) + '</button>' : '') + (cur ? '<button class="btn sm green" id="obXls">Export Excel</button>' : '') +
        (cur && edit ? '<button class="btn sm outline" id="obFields">Fields…</button>' : '') + (edit ? '<button class="btn sm outline" id="obNew">+ New object</button>' : '') + '</div>');
      if (!cur) {
        const root = App.view(head + '<div class="card white"><div class="bd"><div class="empty">No objects of your own yet.</div><p class="hint">An object is a list you make for your business beside customers, items and invoices: <b>Vehicles</b>, <b>Sites</b>, <b>Routes</b>, <b>Machines</b>, <b>Sales people</b>, <b>Contracts</b> ... Each gets the fields you choose, and a <b>lookup</b> field on an invoice, a purchase, a customer or an item can link to it. Reports &gt; Report Builder then reports on all of it.' + (edit ? '' : ' The owner or an admin makes the objects.') + '</p></div></div>');
        App.wireBack(root);
        if (edit) $('#obNew').onclick = () => CF.objectDialog(null, (o) => App.go('objects', { obj: o.id }));
        return;
      }
      const ent = CF.OBJ + cur.id, defs = CF.of(ent), q = lower(p.q);
      let list = CF.records(ent).slice().sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), undefined, { numeric: true }));
      const total = list.length;
      if (q) list = list.filter(r => (String(r.name || '') + ' ' + defs.map(f => CF.bag(ent, r)[f.label]).join(' ')).toLowerCase().includes(q));
      const cols = defs.slice(0, 10);
      const root = App.view(head +
        '<div class="setnav" role="tablist" style="margin:0 0 10px">' + objs.map(o => '<button type="button" role="tab" class="' + (o.id === cur.id ? 'sel' : '') + '" data-ob="' + esc(o.id) + '"><span>' + esc(o.plural || o.name) + ' (' + CF.records(CF.OBJ + o.id).length + ')</span></button>').join('') + '</div>' +
        '<div class="card white"><div class="bd"><div class="grid2">' + UI.field('Search ' + (cur.plural || cur.name).toLowerCase(), UI.input('obQ', p.q || '', { placeholder: 'Name or any field' })) + '<div class="field"><label>&nbsp;</label><div class="hint" style="margin:0">' + (q ? list.length + ' of ' + total : total) + ' record(s)' + (defs.length ? '' : ' · this object has only a Name so far' + (edit ? ': add its fields with Fields…' : '')) + '</div></div></div></div></div>' +
        '<div class="tablewrap">' + (list.length ? '<table class="list cards"><thead><tr><th>Name</th>' + cols.map(f => '<th class="' + (f.type === 'number' ? 'num' : '') + '">' + esc(f.label) + '</th>').join('') + '<th>Last edited</th><th></th></tr></thead><tbody>' +
          list.map(r => '<tr><td data-l="Name"><b><a href="#" class="nolink" data-oe="' + esc(r.id) + '">' + esc(r.name || '(no name)') + '</a></b></td>' + cols.map(f => '<td class="' + (f.type === 'number' ? 'num' : '') + '" data-l="' + esc(f.label) + '">' + CF.cell(ent, r, f) + '</td>').join('') + '<td data-l="Last edited"><span class="small muted">' + esc(U.editedText(r, true)) + '</span></td>' +
            '<td class="actions"><div class="ibtns">' + UI.ibtn('edit', this.mayWrite() ? 'Edit' : 'Open', 'data-oe="' + esc(r.id) + '"', 'primary') + (this.mayWrite() ? UI.ibtn('trash', 'Delete', 'data-od="' + esc(r.id) + '"') : '') + '</div></td></tr>').join('') + '</tbody></table>'
          : '<div class="empty">' + (q ? 'Nothing matches "' + esc(p.q) + '".' : 'No ' + esc((cur.plural || cur.name).toLowerCase()) + ' yet.') + '</div>') + '</div>');
      App.wireBack(root);
      const again = (extra) => App.go('objects', Object.assign({ obj: cur.id }, p.q ? { q: p.q } : {}, extra || {}));
      $$('[data-ob]', root).forEach(b => b.onclick = () => App.go('objects', { obj: b.dataset.ob }));
      const box = $('#obQ', root); let timer = null;
      box.oninput = () => { clearTimeout(timer); timer = setTimeout(() => { const at = box.selectionStart; this.open({ obj: cur.id, q: box.value }); const nb = $('#obQ'); if (nb) { nb.focus(); try { nb.setSelectionRange(at, at); } catch (e) { /* not a text box */ } } }, 250); };
      if ($('#obAdd')) $('#obAdd').onclick = () => this.edit(cur, null, again);
      if ($('#obNew')) $('#obNew').onclick = () => CF.objectDialog(null, (o) => App.go('objects', { obj: o.id }));
      if ($('#obFields')) $('#obFields').onclick = () => App.go('settings', { tab: 'fields', entity: ent });
      $('#obXls').onclick = () => UI.xls((cur.plural || cur.name).replace(/[^A-Za-z0-9]+/g, '_'), ['Name'].concat(defs.map(f => f.label)).concat(['Last edited by', 'Last edited on']), list.map(r => [r.name || ''].concat(defs.map(f => CF.show(f, CF.bag(ent, r)[f.label]))).concat([(r.updatedAt ? r.updatedBy : r.createdBy) || '', U.dateTime(r.updatedAt || r.createdAt)])));
      $$('[data-oe]', root).forEach(b => b.onclick = (e) => { e.preventDefault(); this.edit(cur, Store.find(this.COL, b.dataset.oe), again); });
      $$('[data-od]', root).forEach(b => b.onclick = () => { const r = Store.find(this.COL, b.dataset.od); if (!r) return; const used = this.linkedFrom(ent, r.name);
        UI.confirm('Delete ' + cur.name, 'Delete "' + (r.name || '') + '"?' + (used.length ? ' It is linked from ' + used.map(u => u.names.length + ' ' + CF.entityName(u.entity).toLowerCase() + ' record(s) (' + u.field + ')').join(', ') + '; those links will point at nothing.' : ''), () => { Store.delete(this.COL, r.id); UI.toast(cur.name + ' deleted'); again(); }, 'Delete'); });
    },
    edit(obj, rec, done) {
      const fresh = !rec, ent = CF.OBJ + obj.id, can = this.mayWrite();
      rec = rec ? JSON.parse(JSON.stringify(rec)) : { obj: obj.id, name: '', cf: {} };
      const used = fresh ? [] : this.linkedFrom(ent, rec.name);
      const linked = used.length ? '<div class="field span" data-asis><label>Linked from</label>' + used.map(u => '<div class="hint" style="margin:0 0 4px"><b>' + esc(CF.entityName(u.entity)) + '</b> · ' + esc(u.field) + ' (' + u.names.length + '): ' + u.names.slice(0, 40).map(n => ['invoice', 'purchase'].includes(u.entity) ? U.noLink(n) : esc(n)).join(', ') + (u.names.length > 40 ? ' and ' + (u.names.length - 40) + ' more' : '') + '</div>').join('') + '</div>' : '';
      const fields = CF.inputs(ent, rec);
      const bg = UI.modal({ title: (fresh ? 'Add ' : can ? 'Edit ' : '') + obj.name, wide: true, body: '<div class="grid2">' + UI.field('Name', UI.input('obN', rec.name, { placeholder: 'What this ' + obj.name.toLowerCase() + ' is called', disabled: !can }), { req: true }) + '</div>' +
        (fields ? '<div class="grid3">' + fields + '</div><div class="hint" id="cfErr"></div>' : '') + linked + (fresh || !U.editedText(rec) ? '' : '<div class="hint" id="obEdited" data-asis>' + esc(U.editedText(rec)) + (rec.updatedAt && rec.createdAt ? ' · created' + (rec.createdBy ? ' by ' + esc(rec.createdBy) : '') + ' on ' + U.dateTime(rec.createdAt) : '') + '</div>'),
        buttons: [{ label: can ? 'Cancel' : 'Close', cls: 'outline' }].concat(can ? [{ label: 'Save', cls: 'green', onClick: (bg) => {
          const name = UI.val('obN', bg).trim();
          if (!name) { UI.mark('obN', true, bg); UI.toast('Give it a name'); return false; }
          // The name is what a link holds: two records of an object cannot share one
          if (CF.records(ent).some(r => r.id !== rec.id && lower(r.name) === lower(name))) { UI.mark('obN', true, bg); UI.toast('There is a ' + obj.name.toLowerCase() + ' called "' + name + '" already'); return false; }
          const was = rec.name; rec.name = name;
          if (!CF.collect(bg, ent, rec)) { rec.name = was; return false; }
          if (Store[fresh ? 'add' : 'update'](this.COL, rec) === false) return false;
          // A renamed record: the links that named it follow the new name
          if (!fresh && was && lower(was) !== lower(name)) this.relink(ent, was, name);
          UI.toast(obj.name + ' saved', 2200, 'ok'); if (done) done();
        } }] : []) });
      if (!can) $$('input, select, textarea', bg).forEach(el => { el.disabled = true; });
      else CF.wire(bg, ent, rec);
      $$('a.nolink', bg).forEach(a => a.addEventListener('click', () => bg.remove()));
    },
    // The links that held a record's old name take the new one
    relink(kind, from, to) {
      const k = lower(from);
      CF.all().filter(f => f.type === 'lookup' && (f.target || 'customer') === kind).forEach(f => {
        const col = CF.isObj(f.entity) ? 'cobj' : { invoice: 'invoices', purchase: 'purchases', item: 'items', customer: 'contacts', supplier: 'contacts' }[f.entity]; if (!col) return;
        const list = Store.all(col); let ch = false;
        list.forEach(r => { if (col === 'contacts' && CF.contactEntity(r.type) !== f.entity) return; if (col === 'cobj' && r.obj !== f.entity.slice(CF.OBJ.length)) return; const b = CF.bag(f.entity, r); if (lower(b[f.label]) === k) { b[f.label] = to; r.updatedAt = Date.now(); ch = true; } });
        if (ch) Store.whole(() => Store.saveList(col, list));
      });
    }
  };
  App.routes.objects = (p) => Objects.open(p);
  global.Objects = Objects;
})(window);
