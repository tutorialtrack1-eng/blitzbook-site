/* BlitzBook web portal - Settings > Print Layout: the invoice layout made one's own, without touching the code.

   The Standard layout is a row of sections (Print.SECTIONS: title, seller details, parties, the item table, totals,
   GST breakdown, amount in words, notes, bank details, signature, terms, the "computer generated" line). Here they
   are a list that can be dragged into another order (the handle on the left; the arrows do the same on a phone),
   each with the gap above it and a padding on its left and on its right, in points. A section can be taken out and
   put back, and three kinds of one's own can be added as often as wanted: a text, a blank space, a line across the
   page. "Build from scratch" empties the list down to what an invoice cannot do without (the seller details with the
   invoice number and date, the item table, the totals and the notes the law asks for), to be built up from there; a
   section added goes to its usual place (Bill To above the item table), not to the end; "Standard layout" brings everything back.

   What stands above the item table is printed on the first page, what stands below it on the last (print.js,
   PAGINATE). Bank details and signature print side by side when they follow one another.

   Below the list: the lines of the tables, the boxes, the height of the rows, of the party boxes and of the space
   for the signature, and CSS of one's own. These hold for the Classic layout too; of the sections, Classic follows
   only whether the GST breakdown, the amount in words, the bank details and the "computer generated" line are
   printed (its boxes stay joined).

   A layout is saved under a name ("Save as a new layout"), as many as wanted: a letterhead, a counter bill. One of
   them, or the standard layout, is the default: what every invoice prints with. They are printLayouts
   [{ id, name, style }] and printDefault of the company's 'settings' record (settings.js): synced, so every user
   and device prints the same, and changed by the owner or an admin. Print.activeStyle reads the default;
   Print.styleCss and Print.sectionList say what each key of a style does. A preview on the right follows every
   change. */
(function (global) {
  'use strict';
  const { esc } = U;
  const NAME = {}; Print.SECTIONS.concat(Print.EXTRAS).forEach(x => { NAME[x[0]] = x[1]; });
  const FIXED = new Set(Print.SECTIONS.filter(x => x[2]).map(x => x[0])), EXTRA = new Set(Print.EXTRAS.map(x => x[0]));
  // What the first version of this (in the Print Settings dialog) kept as single keys
  const OLD_GAP = { items: 'gapItems', totals: 'gapTotals', gst: 'gapGst', words: 'gapWords', bank: 'gapBank', terms: 'gapTerms' }, OLD_HIDE = { gst: 'hideGst', words: 'hideWords', bank: 'hideBank', cg: 'hideCg' };
  const SIZES = Print.STYLE_SIZES.filter(f => ['rowPad', 'partyH', 'signH'].includes(f[0]));
  const numOr = (v) => { const t = String(v == null ? '' : v).trim(); return t !== '' && isFinite(+t) ? +t : null; };

  const PrintLayout = {
    // The saved layouts; what was kept before layouts had names is the one called "My layout"
    layouts() {
      const d = Settings.doc();
      if (Array.isArray(d.printLayouts)) return d.printLayouts.filter(l => l && l.id).map(l => ({ id: l.id, name: l.name || 'Layout', style: l.style || {} }));
      const old = d.printStyle || Store.company().printStyle;
      return old ? [{ id: 'own', name: 'My layout', style: old }] : [];
    },
    // The id of the default layout, '' for the standard one
    defaultId() { const d = Settings.doc(), l = this.layouts(); return Array.isArray(d.printLayouts) ? (l.some(x => x.id === d.printDefault) ? d.printDefault : '') : (l.length ? 'own' : ''); },
    persist(layouts, def) {
      if (Settings.save({ printLayouts: layouts.length ? layouts : undefined, printDefault: def && layouts.some(l => l.id === def) ? def : undefined, printStyle: undefined }) === false) return false;
      // What an older version kept with the company on this device gives way to the company's settings
      const c = Store.company(); if (c.printStyle !== undefined) { delete c.printStyle; Store.set('company', c, true); }
      return true;
    },
    standardList(ps) { return Print.SECTIONS.filter(x => !(ps && ps[OLD_HIDE[x[0]]])).map(x => { const s = { k: x[0] }, g = ps ? numOr(ps[OLD_GAP[x[0]]]) : null; if (g != null) s.gap = g; return s; }); },
    scratchList() { return Print.SECTIONS.filter(x => x[2]).map(x => ({ k: x[0] })); },
    // The fields of the screen, from what is saved
    load(ps) {
      ps = ps || {};
      const st = { lines: ps.lines || 'all', boxes: ps.boxes !== false, css: ps.css || '', lineH: numOr(ps.lineH) == null ? '' : numOr(ps.lineH) };
      SIZES.forEach(f => { const v = numOr(ps[f[0]]); st[f[0]] = v == null ? '' : v; });
      st.sections = (Print.sectionList(ps) || this.standardList(ps)).map(s => Object.assign({}, s));
      st.hide = (Array.isArray(ps.hide) ? ps.hide : []).filter(k => Print.FIELDS.some(f => f[0] === k));
      return st;
    },
    // ... and back: only what differs from the standard layout is kept
    style(st) {
      const o = {};
      if (st.lines && st.lines !== 'all') o.lines = st.lines;
      if (!st.boxes) o.boxes = false;
      SIZES.forEach(f => { const v = numOr(st[f[0]]); if (v != null) o[f[0]] = v; });
      if (numOr(st.lineH) != null && numOr(st.lineH) > 0) o.lineH = numOr(st.lineH);
      if (String(st.css || '').trim()) o.css = String(st.css).trim();
      const list = st.sections.map(s => {
        const x = { k: s.k };
        ['gap', 'pl', 'pr'].forEach(f => { const v = numOr(s[f]); if (v != null) x[f] = v; });
        if (s.k === 'text') { x.text = String(s.text || ''); if (s.align && s.align !== 'left') x.align = s.align; if (s.bold) x.bold = true; }
        if (s.k === 'space') { const h = numOr(s.h); if (h != null) x.h = h; }
        return x;
      });
      if (JSON.stringify(list) !== JSON.stringify(this.standardList(null))) o.sections = list;
      // The fields left out of the print, in the order of Print.FIELDS
      const hide = Print.FIELDS.map(f => f[0]).filter(k => (st.hide || []).includes(k)); if (hide.length) o.hide = hide;
      return o;
    },
    // The invoice the preview shows: the last one saved, or a made-up one
    sample() {
      const i = Store.list('invoices').find(x => x.kind === 'invoice' && x.totals && Array.isArray(x.items) && x.items.length);
      if (i) { const c = JSON.parse(JSON.stringify(i)); c.consignee = c.sameShip || !c.consignee ? c.buyer : c.consignee; c.other = c.other || {}; return c; }
      const items = [1, 2, 3].map(n => ({ sl: n, desc: 'Sample item ' + n, hsn: '9401', gst: 18, qty: n, uqc: 'NOS', rate: 100, taxable: 100 * n }));
      return { kind: 'invoice', no: 'INV-0001', date: U.today(), payment: 'Credit', buyer: { name: 'Sample Buyer\n1 Main Road', address: '', state: '', gstin: '' }, consignee: { name: '' }, other: {}, items,
        totals: { intra: true, taxable: 600, cgst: 54, sgst: 54, igst: 0, grand: 708, rounded: 708, words: 'Seven Hundred And Eight only' } };
    },

    // Choosing the fields to print is for the members of a company: a student login does not get it
    fieldsOn() { return !(global.App && App.student && App.student()); },
    row(s, i, edit) {
      const dis = edit ? '' : ' disabled', n = (f, label, v) => '<label class="n">' + label + ' <input type="number" min="0" max="300" step="1" data-f="' + f + '" placeholder="-" value="' + esc(v == null ? '' : v) + '"' + dis + '></label>';
      return '<div class="plrow" data-i="' + i + '" data-k="' + s.k + '"><span class="plh" title="Drag to move">&#10303;</span>' +
        '<span class="pln"><b>' + esc(NAME[s.k] || s.k) + '</b>' + (FIXED.has(s.k) ? ' <span class="pill">always printed</span>' : '') + '</span>' +
        (s.k === 'space' ? n('h', 'Height', s.h == null ? 20 : s.h) : n('gap', 'Gap above', s.gap) + n('pl', 'Left', s.pl) + n('pr', 'Right', s.pr)) +
        '<span class="plb"><button type="button" data-up title="Move up"' + dis + '>&#9650;</button><button type="button" data-dn title="Move down"' + dis + '>&#9660;</button>' +
        (FIXED.has(s.k) ? '' : '<button type="button" data-rm title="Take out"' + dis + '>&#10005;</button>') + '</span>' +
        (s.k === 'text' ? '<div class="plx"><textarea data-f="text" rows="2" placeholder="The text printed here"' + dis + '>' + esc(s.text || '') + '</textarea>' +
          '<select data-f="align"' + dis + '>' + [['left', 'Left'], ['center', 'Centre'], ['right', 'Right']].map(a => '<option value="' + a[0] + '"' + ((s.align || 'left') === a[0] ? ' selected' : '') + '>' + a[1] + '</option>').join('') + '</select>' +
          '<label class="check"><input type="checkbox" data-f="bold"' + (s.bold ? ' checked' : '') + dis + '> Bold</label></div>' : '') + '</div>';
    },

    tab() {
      const edit = Settings.mayEdit(), all = this.layouts(), def = this.defaultId();
      // The layout on the screen: the one worked on last, else the default
      if (this.cur === undefined || (this.cur && !all.some(l => l.id === this.cur))) this.cur = def;
      const cur = this.cur, open = all.find(l => l.id === cur), st = this.load(open ? open.style : null), STD = 'Standard (BlitzBook)', dis = edit ? '' : ' disabled';
      const html = '<div class="plwrap"><div class="plcol">' +
        '<div class="card white"><div class="hd">Print layouts</div><div class="bd"><div class="grid2 keep2">' +
        UI.field('Layout on this screen', UI.select('plPick', [['', STD]].concat(all.map(l => [l.id, l.name])), cur), { hint: open ? 'Change it below, then Save.' : 'The standard layout stays as it is: change it below and save it as a new layout of your own.' }) +
        UI.field('Default print layout', UI.select('plDef', [['', STD]].concat(all.map(l => [l.id, l.name])), def, { attrs: dis }), { hint: 'Every invoice prints with this layout.' }) + '</div>' +
        (open && edit ? '<div class="btnrow" style="margin:0"><button class="btn sm outline" id="plRename">Rename</button><button class="btn sm red outline" id="plDel">Delete this layout</button></div>' : '') + '</div></div>' +
        '<div class="card white"><div class="hd">Sections of the invoice' + (open ? ' <span class="pill warn">' + esc(open.name) + '</span>' : ' <span class="pill ok">standard</span>') + '</div><div class="bd">' +
        '<p class="hint" style="margin-top:0">Drag a section by its handle to where you want it (or use the arrows). Give it a gap above and a padding on the left and the right, in points (72 points are an inch); leave a box empty for the standard size. What stands above the item table prints on the first page, what stands below it on the last.' + (edit ? '' : ' Only the owner or an admin can save a change.') + '</p>' +
        '<div class="btnrow"><button class="btn sm outline" id="plScratch">Build from scratch</button><button class="btn sm outline" id="plStd">Standard layout</button></div>' +
        '<div id="plList"></div><div class="field"><label>Add a section</label><div class="btnrow" id="plAdd" style="margin:0"></div></div></div></div>' +
        // The fields of the invoice, each printed or left out; a student login prints the practice invoice whole
        (this.fieldsOn() ? '<div class="card white" id="plFields"><div class="hd">Fields printed on the invoice</div><div class="bd"><p class="hint" style="margin-top:0">Untick a field to leave it out of the print. The invoice itself keeps it: only the print changes. A tax invoice is to show the HSN / SAC, the quantity, the rate and the rate of tax of what is sold (CGST Rules, rule 46): leave those out only where the law lets you, such as a bill to a consumer. The Reverse Charge line is printed on an invoice under reverse charge whatever is chosen here, and Ship To when it is another party.</p>' +
          Array.from(new Set(Print.FIELDS.map(f => f[2]))).map(g => '<div class="field"><label>' + esc(g) + '</label><div class="btnrow" style="margin:0;gap:4px 16px">' + Print.FIELDS.filter(f => f[2] === g).map(f => '<label class="check"><input type="checkbox" data-pf="' + f[0] + '"' + (st.hide.includes(f[0]) ? '' : ' checked') + dis + '> ' + esc(f[1]) + '</label>').join('') + '</div></div>').join('') +
          '<div class="hint">The Classic layout keeps its serial number, quantity and rate columns. The thermal receipt is not changed.</div></div></div>' : '') +
        '<div class="card white"><div class="hd">Lines, boxes and sizes</div><div class="bd"><div class="grid2 keep2">' +
        UI.field('Lines in the item and tax tables', UI.select('plLines', [['all', 'All lines'], ['rows', 'Only the lines between rows'], ['none', 'No lines']], st.lines)) +
        '<div class="field"><label>Boxes</label>' + UI.check('plBoxes', 'Rule under the title, boxes around parties, bank details and terms', st.boxes) + '</div>' +
        SIZES.map(f => UI.field(f[1] + ' (pt)', '<input type="number" id="pl_' + f[0] + '" min="0" max="300" step="1" placeholder="standard" value="' + esc(st[f[0]]) + '">')).join('') +
        UI.field('Space between lines of text', '<input type="number" id="plLineH" min="0.8" max="3" step="0.1" placeholder="standard" value="' + esc(st.lineH) + '">', { hint: '1.2 is close to the standard; 1.5 is one and a half lines, 2 is double.' }) + '</div>' +
        UI.field('Your own CSS (advanced)', '<textarea id="plCss" rows="3" spellcheck="false" placeholder=".std .title { font-size: 18pt; }">' + esc(st.css) + '</textarea>', { hint: 'Added after everything above. .std is the Standard layout, .classic the Classic one; each section of yours is .sec-title, .sec-totals, .sec-bank and so on.' }) +
        '<div class="hint">These hold for the Classic layout as well. Of the sections, Classic follows only whether the GST breakdown, the amount in words, the bank details and the "computer generated" line are printed. The thermal receipt is not changed.</div></div></div>' +
        '<div class="btnrow">' + (edit && open ? '<button class="btn green" id="plSave">Save</button>' : '') + (edit ? '<button class="btn ' + (open ? 'outline' : 'green') + '" id="plNew">Save as a new layout</button>' : '') + '<button class="btn outline" id="plTest">Test print</button></div></div>' +
        '<div class="plprev"><div class="btnrow" style="margin:0 0 8px"><button class="btn sm" id="plV0">Standard</button><button class="btn sm outline" id="plV1">Classic</button></div><span class="frame"><iframe sandbox="allow-scripts" title="Preview" id="plFrame"></iframe></span></div></div>';
      return { html, wire: (root, again) => this.wire(root, again, st, edit, all, def) };
    },

    wire(root, again, st, edit, all, def) {
      const self = this, list = $('#plList', root), frame = $('#plFrame', root), inv = this.sample();
      let view = 0, timer = 0, from = -1;
      const fit = () => { const f = frame.parentElement; if (f.clientWidth) frame.style.transform = 'scale(' + (f.clientWidth / 794) + ')'; };
      const company = () => Object.assign({}, Store.company(), { printStyle: self.style(st) });
      const preview = () => { clearTimeout(timer); timer = setTimeout(() => { if (!frame.isConnected) return; frame.srcdoc = Print.html(inv, company(), view, 'A4'); fit(); }, 200); };
      const draw = () => {
        list.innerHTML = st.sections.map((s, i) => self.row(s, i, edit)).join('');
        const have = new Set(st.sections.map(s => s.k));
        $('#plAdd', root).innerHTML = Print.SECTIONS.filter(x => !have.has(x[0])).concat(Print.EXTRAS).map(x => '<button type="button" class="btn sm outline" data-add="' + x[0] + '"' + (edit ? '' : ' disabled') + '>+ ' + esc(x[1]) + '</button>').join('');
        preview();
      };
      const move = (a, to) => { if (a < 0 || a >= st.sections.length) return; const x = st.sections.splice(a, 1)[0]; st.sections.splice(Math.max(0, Math.min(st.sections.length, to > a ? to - 1 : to)), 0, x); draw(); };
      const rowOf = (el) => { const r = el.closest ? el.closest('.plrow') : null; return r && list.contains(r) ? r : null; };

      list.addEventListener('input', (e) => { const r = rowOf(e.target), f = e.target.dataset.f; if (!r || !f) return; const s = st.sections[+r.dataset.i]; s[f] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; preview(); });
      list.addEventListener('change', (e) => { const r = rowOf(e.target), f = e.target.dataset.f; if (!r || !f) return; const s = st.sections[+r.dataset.i]; s[f] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; preview(); });
      list.addEventListener('click', (e) => {
        const b = e.target.closest('button'), r = b && rowOf(b); if (!r) return; const i = +r.dataset.i;
        if (b.hasAttribute('data-up')) move(i, i - 1); else if (b.hasAttribute('data-dn')) move(i, i + 2); else if (b.hasAttribute('data-rm')) { st.sections.splice(i, 1); draw(); }
      });
      // Dragging: a row is taken by its handle and dropped above or below another
      const clear = () => $$('.plrow', list).forEach(x => x.classList.remove('over-top', 'over-bot', 'drag'));
      if (edit) {
        list.addEventListener('mousedown', (e) => { const r = rowOf(e.target); if (r) r.draggable = !!e.target.closest('.plh'); });
        list.addEventListener('dragstart', (e) => { const r = rowOf(e.target); if (!r) return; from = +r.dataset.i; r.classList.add('drag'); try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(from)); } catch (x) { /* not allowed */ } });
        list.addEventListener('dragover', (e) => { const r = rowOf(e.target); if (from < 0 || !r) return; e.preventDefault(); const b = r.getBoundingClientRect(), top = e.clientY < b.top + b.height / 2; $$('.plrow', list).forEach(x => x.classList.remove('over-top', 'over-bot')); r.classList.add(top ? 'over-top' : 'over-bot'); });
        list.addEventListener('drop', (e) => { const r = rowOf(e.target); if (from < 0 || !r) return; e.preventDefault(); const b = r.getBoundingClientRect(), to = +r.dataset.i + (e.clientY < b.top + b.height / 2 ? 0 : 1), a = from; from = -1; clear(); move(a, to); });
        list.addEventListener('dragend', () => { from = -1; clear(); $$('.plrow', list).forEach(x => { x.draggable = false; }); });
      }
      $('#plAdd', root).addEventListener('click', (e) => { const b = e.target.closest('[data-add]'); if (!b) return; const k = b.dataset.add; // A section of the invoice goes to its usual place (Bill To above the item table, the signature under the totals); a text, a space or a line to the end
        if (EXTRA.has(k)) st.sections.push(k === 'space' ? { k, h: 20 } : { k }); else st.sections.splice(Print.sectionPlace(st.sections, k), 0, { k });
        draw(); const t = $('.plrow:last-child textarea', list); if (t) t.focus(); const r = $('.plrow[data-k="' + k + '"]', list); if (r && !EXTRA.has(k)) r.scrollIntoView({ block: 'nearest' }); });
      if ($('#plFields', root)) $('#plFields', root).addEventListener('change', (e) => { const k = e.target.dataset.pf; if (!k) return; st.hide = st.hide.filter(x => x !== k); if (!e.target.checked) st.hide.push(k); preview(); });
      $('#plScratch', root).onclick = () => { st.sections = self.scratchList(); draw(); UI.toast('The least an invoice prints: the seller details with the number and date, the item table and the totals. Add the sections you want below; each goes to its usual place and can be moved.', 6500); };
      $('#plStd', root).onclick = () => { st.hide = []; $$('[data-pf]', root).forEach(b => { b.checked = true; }); st.sections = self.standardList(null); st.lines = 'all'; st.boxes = true; st.css = ''; st.lineH = ''; $('#plLineH', root).value = ''; SIZES.forEach(f => { st[f[0]] = ''; $('#pl_' + f[0], root).value = ''; }); $('#plLines', root).value = 'all'; $('#plBoxes', root).checked = true; $('#plCss', root).value = ''; draw(); };
      if (!edit) { $('#plScratch', root).disabled = true; $('#plStd', root).disabled = true; }
      const read = () => { st.lines = $('#plLines', root).value; st.boxes = $('#plBoxes', root).checked; st.css = $('#plCss', root).value; st.lineH = $('#plLineH', root).value; SIZES.forEach(f => { st[f[0]] = $('#pl_' + f[0], root).value; }); preview(); };
      ['plLines', 'plBoxes', 'plCss', 'plLineH'].concat(SIZES.map(f => 'pl_' + f[0])).forEach(id => { const el = $('#' + id, root); el.addEventListener('input', read); el.addEventListener('change', read); if (!edit) el.disabled = true; });
      const show = (v) => { view = v; $('#plV0', root).classList.toggle('outline', v !== 0); $('#plV1', root).classList.toggle('outline', v !== 1); preview(); };
      $('#plV0', root).onclick = () => show(0); $('#plV1', root).onclick = () => show(1);
      $('#plTest', root).onclick = () => Print.open(inv, company(), view, 'A4');
      // The layouts: open another, choose the default, save this one, save it under a new name, rename, delete
      const cur = self.cur, name = (id) => { const l = all.find(x => x.id === id); return l ? l.name : 'Standard (BlitzBook)'; };
      $('#plPick', root).onchange = (e) => { self.cur = e.target.value; again(); };
      $('#plDef', root).onchange = (e) => { const id = e.target.value; if (self.persist(all, id) === false) { e.target.value = def; return; } UI.toast('Invoices now print with: ' + name(id), 3500, 'ok'); again(); };
      if ($('#plSave', root)) $('#plSave', root).onclick = () => { if (self.persist(all.map(l => l.id === cur ? { id: l.id, name: l.name, style: self.style(st) } : l), def) === false) return; UI.toast('Layout "' + name(cur) + '" saved', 3000, 'ok'); again(); };
      const ask = (title, value, withDefault, done) => UI.modal({ title, body: UI.field('Name of the layout', '<input id="plName" maxlength="40" placeholder="Letterhead, Counter bill ..." value="' + esc(value) + '">') + (withDefault ? UI.check('plMakeDef', 'Use it as the default print layout', true) : ''),
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Save', cls: 'green', onClick: (bg) => { const v = $('#plName', bg).value.trim(); if (!v) { UI.toast('Give the layout a name'); return false; }
          if (all.some(l => l.name.toLowerCase() === v.toLowerCase() && l.name !== value)) { UI.toast('There is a layout of that name already'); return false; } return done(v, withDefault && $('#plMakeDef', bg).checked); } }] });
      if ($('#plNew', root)) $('#plNew', root).onclick = () => ask('Save as a new layout', '', true, (v, makeDef) => { const id = 'L' + Date.now().toString(36);
        if (self.persist(all.concat([{ id, name: v, style: self.style(st) }]), makeDef ? id : def) === false) return false; self.cur = id; UI.toast('Layout "' + v + '" saved' + (makeDef ? ': invoices now print with it' : ''), 3500, 'ok'); again(); });
      if ($('#plRename', root)) $('#plRename', root).onclick = () => ask('Rename the layout', name(cur), false, (v) => { if (self.persist(all.map(l => l.id === cur ? { id: l.id, name: v, style: l.style } : l), def) === false) return false; again(); });
      if ($('#plDel', root)) $('#plDel', root).onclick = () => UI.confirm('Delete the Layout', 'Delete the layout "' + name(cur) + '"?' + (cur === def ? ' Invoices will print with the standard layout.' : ''), () => { if (self.persist(all.filter(l => l.id !== cur), cur === def ? '' : def) === false) return; self.cur = ''; UI.toast('Layout deleted', 2500); again(); }, 'Delete');
      const resized = () => { if (!frame.isConnected) { window.removeEventListener('resize', resized); return; } fit(); };
      window.addEventListener('resize', resized);
      draw();
    }
  };

  global.PrintLayout = PrintLayout;
})(window);
