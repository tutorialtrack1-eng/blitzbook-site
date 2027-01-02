/* BlitzBook web portal - Inventory > Spares and Inventory > Production & QC: a manufacturer's way from parts to a
   finished product that is sold by its number (an electric vehicle and its chassis number, a machine and its serial).

     Spares            the parts kept in stock: bought on purchases, counted, adjusted and transferred like any item
     Production        a run takes the spares out of stock and puts the finished product into the QC store, one unit a
                       chassis number (typed, pasted from Excel, uploaded as .xlsx / .csv, or numbered from the first)
     QC                each unit becomes a record of the company's own object "QC" (Records > Custom Objects), with a
                       QC Check (Pending / Passed / Failed) and Remarks; the object and its fields are made here the
                       first time, or by hand under Settings > Custom Fields (the names are what is looked for)
     Finished goods    the units that passed move from the QC store to the Main store, the one invoices sell from
     Invoice           the line of a product made here takes its chassis numbers from the finished goods (invoice.js,
                       the Ch. No button); they print with the invoice as an annexure, which is also an Excel file

   Nothing new is asked of the stock engine, so the phone app shows the same figures: a run is kept as a PRD record
   and posts two ordinary adjustments (the spares out, the product into the QC store) and, when units pass, an
   ordinary transfer QC -> Main. Which chassis is where is the PRD record's own; which are sold is read from the
   invoices, so deleting an invoice puts its vehicles back in the finished goods.

     PRD  a production run   { no, date, item, batch, qty, rate (cost a unit), lines: [{ name, qty, uqc }] (spares used),
                               units: [{ c (chassis), model, battery, motor, date, x: { column: value } (the sheet's other columns), st: asm | qc | fg | rej }], adjOut, adjIn, trf: [] }
     PBM  what one unit of a product is made of { item, lines: [{ name, qty, uqc }] }, remembered for the next run

   Inventory > Stock by Number is the same for a trader, who buys what is sold by number and makes nothing: the units
   of a batch sheet are received straight into the stock (a PRD record with direct: true, numbered STK-0001; its units
   are finished goods at once, no spares and no QC). Either the stock has them already (they came on a purchase bill:
   their numbers alone are recorded) or they are added to it now (an ordinary adjustment into the Main store, at their
   cost). The invoice takes them with the same Ch. No button, prints the same annexure and gives the same Excel file;
   a unit that is invoiced is out of the stock by number, and the quantity of the invoice out of the stock. */
(function (global) {
  'use strict';
  const { esc, num, money } = U;
  const Inv = global.Inv;
  const { key, docs, save, nextNo, qtyText, T, td, byNo } = Inv._;
  const MAIN = Inv.MAIN, QC_LOC = 'QC';
  const CHECKS = ['Pending', 'Passed', 'Failed'];
  const STAGE = { asm: 'Assembled', qc: 'In QC', fg: 'Finished goods', rej: 'Rejected', sold: 'Invoiced' };
  const PILL = { asm: '', qc: 'warn', fg: 'ok', rej: 'bad', sold: '' };
  // The fields of the QC object, as they are made the first time; QC Check and Remarks are the two that are read back
  const QC_FIELDS = [['QC Check', 'select', CHECKS], ['Remarks', 'text'], ['Product', 'text'], ['Batch', 'text'], ['Model', 'text'], ['Battery No', 'text'], ['Motor No', 'text'], ['Mfg Date', 'date'], ['Production No', 'text']];
  const ck = (c) => String(c == null ? '' : c).trim().toUpperCase();
  const lower = (v) => String(v == null ? '' : v).trim().toLowerCase();
  const can = () => !global.Companies || Companies.mayWrite('inventory');
  const firstLine = (s) => String(s || '').split('\n')[0].trim();
  // What is worked out from the books is kept until they change
  let memo = null;
  const kept = (k, make) => { if (!memo || memo.rev !== Store.rev() || memo.uid !== Store.uid) memo = { rev: Store.rev(), uid: Store.uid, m: new Map() }; if (!memo.m.has(k)) memo.m.set(k, make()); return memo.m.get(k); };
  // A date as it comes from a sheet: an Excel day number, 2026-12-01, or as typed (dd/mm/yyyy)
  function sheetDate(v, fallback) {
    const s = String(v == null ? '' : v).trim(); if (!s) return fallback || '';
    if (/^\d{5}(\.\d+)?$/.test(s)) { const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(+s) * 86400000); return U.pad(d.getUTCDate()) + '/' + U.pad(d.getUTCMonth() + 1) + '/' + d.getUTCFullYear(); }
    const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s); if (iso) return U.pad(+iso[3]) + '/' + U.pad(+iso[2]) + '/' + iso[1];
    const dmy = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(s); if (dmy) return U.pad(+dmy[1]) + '/' + U.pad(+dmy[2]) + '/' + dmy[3];
    return s;
  }
  // The units typed or pasted, a line each: chassis, model, battery, motor, date (tabs or commas between; a leading S.No is dropped)
  // heads: the names of the columns after Date (Colour, Controller No ...), kept on the unit as x: { name: value }
  function parseUnits(text, model, date, heads) {
    return String(text || '').split(/\r?\n/).map(l => l.split(/\t|,|;/).map(x => x.trim())).filter(c => c.some(Boolean)).map(c => {
      if (c.length >= 3 && /^\d{1,5}$/.test(c[0]) && c[1] && c[1].length > c[0].length) c = c.slice(1);
      const u = { c: c[0] || '', model: c[1] || model || '', battery: c[2] || '', motor: c[3] || '', date: sheetDate(c[4], date), st: 'asm' }, x = {};
      (heads || []).forEach((h, i) => { if (c[5 + i]) x[h] = c[5 + i]; });
      if (Object.keys(x).length) u.x = x;
      return u;
    }).filter(u => u.c && !/^chassis/i.test(u.c));
  }
  /* The units of a box as they were typed or pasted. Rows pasted WITH their heading row (S.No, Chassis No, Model ...
     Colour) are read by the headings, so a column of the sheet's own is kept under its name whatever its place; rows
     without one are Chassis No, Model, Battery No, Motor No, Date and then the columns named under Additional columns.
     { units, heads } or { error }: columns after Date that have no name are not dropped in silence. */
  function readUnits(text, extraText, model, date) {
    const rows = String(text || '').split(/\r?\n/).map(l => l.split(/\t|,|;/).map(x => x.trim())).filter(c => c.some(Boolean));
    let heads = extraHeads(extraText), src = text;
    if (rows.some(r => r.some(c => /^chassis/i.test(c)))) { const r = Inv.sheetUnits(rows); if (r.error) return { error: r.error }; src = r.lines.join('\n'); heads = r.own; }
    else { const most = rows.reduce((m, c) => Math.max(m, c.length >= 3 && /^\d{1,5}$/.test(c[0]) && c[1] && c[1].length > c[0].length ? c.length - 1 : c.length), 0); if (most > 5 + heads.length) return { error: 'The rows have ' + (most - 5 - heads.length) + ' more column' + (most - 5 - heads.length === 1 ? '' : 's') + ' after Date than are named. Type their names under Additional columns (e.g. Colour, Controller No), or paste the rows with their heading row.' }; }
    return { units: parseUnits(src, model, date, heads), heads };
  }
  // n numbers from the first one: its last run of digits counts up, zeros kept (EV260120000001, EV260120000002 ...)
  function numbersFrom(first, n) {
    const m = /^(.*?)(\d+)(\D*)$/.exec(String(first || '').trim()); if (!m) return [];
    const out = []; let v = BigInt(m[2]);
    for (let i = 0; i < n; i++, v++) out.push(m[1] + String(v).padStart(m[2].length, '0') + m[3]);
    return out;
  }
  // The names typed for the columns after Date: commas between, no name twice, none of the sheet's own
  const OWN_COL = /^(s\.?\s*no\.?|sl\.?\s*no\.?|sr\.?\s*no\.?|#|chassis.*|model|battery.*|motor.*|date)$/i;
  function extraHeads(text) { const seen = new Set(); return String(text || '').split(/,|;|\t|\r?\n/).map(h => h.trim().replace(/\s+/g, ' ').slice(0, 40)).filter(h => h && !OWN_COL.test(h) && !seen.has(lower(h)) && seen.add(lower(h))).slice(0, 12); }
  // The other columns a set of units has, in the order they are met, and a unit's values under them
  const xHeads = (us) => { const out = []; (us || []).forEach(u => Object.keys((u && u.x) || {}).forEach(h => { if (!out.includes(h)) out.push(h); })); return out; };
  const xVals = (u, heads) => heads.map(h => String(((u && u.x) || {})[h] || ''));
  const xText = (u) => Object.keys((u && u.x) || {}).map(h => h + ' ' + u.x[h]);
  const ensureItem = (name, category) => { if (!Store.list('items').some(i => key(i.name) === key(name))) Store.add('items', { name, code: '', category, hsn: '', gst: U.defaultRate(), rate: '', hidden: false }); };

  Object.assign(Inv, {
    QC_LOC, CHECKS, STAGE,
    // ---------------------------------------------------------------- the units and where each one is
    // The chassis numbers on the invoices: chassis -> { no, id, date, buyer }
    sold() { return kept('sold', () => { const m = new Map(); Store.all('invoices').forEach(inv => { if (inv.kind !== 'invoice') return; (inv.items || []).forEach(it => (Array.isArray(it.serials) ? it.serials : []).forEach(c => m.set(ck(c), { no: inv.no, id: inv.id, date: inv.date, buyer: firstLine(inv.buyer && inv.buyer.name) }))); }); return m; }); },
    // Every unit made, with its product, its run and its stage (asm, qc, fg, rej, or sold once it is on an invoice)
    units() { return kept('units', () => { const sold = this.sold(), out = []; docs('PRD').forEach(d => (d.units || []).forEach(u => { const s = sold.get(ck(u.c)) || null; out.push(Object.assign({}, u, { item: d.item, batch: d.batch || '', prdNo: d.no, prdId: d.id, direct: !!d.direct, sold: s, stage: s ? 'sold' : (STAGE[u.st] ? u.st : 'asm') })); })); return out; }); },
    unit(c) { return kept('byNo', () => new Map(this.units().map(u => [ck(u.c), u]))).get(ck(c)) || null; },
    // A product made under Production & QC: it is sold by its chassis numbers
    tracked(name) { const k = key(name); return !!k && kept('tracked', () => new Set(docs('PRD').map(d => key(d.item)))).has(k); },
    // The finished goods of a product that an invoice can take: not on another invoice (the ones this invoice holds count as free)
    available(name, inv) { const fg = kept('fg', () => { const m = new Map(); this.units().forEach(u => { if (u.st !== 'fg') return; const k = key(u.item); if (!m.has(k)) m.set(k, []); m.get(k).push(u); }); return m; }).get(key(name)) || []; return fg.filter(u => !u.sold || !!(inv && inv.id && u.sold.id === inv.id)); },
    hasSerials(inv) { return !!inv && (inv.items || []).some(it => Array.isArray(it.serials) && it.serials.length); },
    /* What is wrong with the chassis numbers of an invoice about to be saved ('' = nothing): a product made here needs
       one number a unit, each of them in the finished goods and on no other invoice. The numbers of a line whose
       item is not made here are dropped. */
    serialCheck(inv) {
      const seen = new Set();
      for (const it of (inv.items || [])) {
        const name = String(it.desc || '').trim(), list = Array.isArray(it.serials) ? it.serials : [];
        if (!this.tracked(name)) { if (list.length) delete it.serials; continue; }
        const q = num(it.qty);
        if (!list.length) return 'Choose the chassis numbers of ' + name + ' (row #' + it.sl + '): press Ch. No beside the item';
        if (list.length !== q) return name + ' (row #' + it.sl + '): the quantity is ' + qtyText(q) + ' and ' + list.length + ' chassis number' + (list.length === 1 ? ' is' : 's are') + ' chosen. Press Ch. No to set them right';
        const free = new Set(this.available(name, inv).map(u => ck(u.c)));
        for (const c of list) {
          if (seen.has(ck(c))) return 'Chassis ' + c + ' is on this invoice twice';
          seen.add(ck(c));
          if (!free.has(ck(c))) { const u = this.unit(c); return 'Chassis ' + c + (u && u.sold && u.sold.id !== inv.id ? ' is already on invoice ' + u.sold.no : ' is not in the finished goods') + ': press Ch. No on row #' + it.sl + ' and choose another'; }
        }
      }
      return '';
    },
    /* The chassis numbers of a sheet that is to be invoiced (the invoice's Upload Chassis, and Upload in the list of
       Ch. No): the column called Chassis No (VIN, Serial), or the first column of a sheet without headings. Each is
       looked up in the stock by number: { n, byItem: Map(item -> [chassis]), missing (not known), held (made, not yet in
       the finished goods), sold ([{ c, no }], on another invoice) } or { error }. A number is counted once. */
    sheetSale(rows, inv) {
      rows = (rows || []).filter(r => Array.isArray(r) && r.some(c => String(c == null ? '' : c).trim()));
      const h = rows.findIndex(r => r.some(c => /chassis|vin|serial/i.test(String(c == null ? '' : c)))), at = h < 0 ? 0 : rows[h].findIndex(c => /chassis|vin|serial/i.test(String(c == null ? '' : c)));
      const seen = new Set(), list = rows.slice(h + 1).map(r => String(r[at] == null ? '' : r[at]).trim()).filter(c => c && !seen.has(ck(c)) && seen.add(ck(c)));
      if (!list.length) return { error: 'No chassis numbers were found in the file. It needs a column called Chassis No, or the numbers in its first column.' };
      const out = { n: list.length, byItem: new Map(), missing: [], held: [], sold: [] };
      list.forEach(c => { const u = this.unit(c);
        if (!u) out.missing.push(c); else if (u.sold && !(inv && inv.id && u.sold.id === inv.id)) out.sold.push({ c: u.c, no: u.sold.no }); else if (u.st !== 'fg') out.held.push(u.c);
        else { if (!out.byItem.has(u.item)) out.byItem.set(u.item, []); out.byItem.get(u.item).push(u.c); } });
      return out;
    },
    // What a sheet left out, in words (the invoice and the list of Ch. No tell it)
    sheetSaleSay(r) { const some = (l) => l.slice(0, 8).join(', ') + (l.length > 8 ? ' and ' + (l.length - 8) + ' more' : '');
      return [r.missing.length ? r.missing.length + ' not in the stock by number: ' + some(r.missing) : '', r.sold.length ? r.sold.length + ' already invoiced: ' + some(r.sold.map(s => s.c + ' (' + s.no + ')')) : '', r.held.length ? r.held.length + ' not yet in the finished goods (QC): ' + some(r.held) : ''].filter(Boolean); },
    /* The chassis numbers of an invoice line, picked from the finished goods: a list to tick, with a search, the first
       so many in one press, and all of them. The quantity of the line becomes the number chosen. */
    pickUnits(inv, it, done) {
      const name = String(it.desc || '').trim(), list = this.available(name, inv), on = new Set((it.serials || []).map(ck)), direct = this.units().some(u => u.direct && key(u.item) === key(name)), where = direct ? 'in stock' : 'in the finished goods';
      if (!list.length && direct) { UI.modal({ title: 'Chassis numbers: ' + name, body: '<p>No ' + esc(name) + ' is left in the stock by number to invoice.</p><p class="hint">Its units are received under Inventory &gt; Stock by Number, from the batch sheet.</p>', buttons: [{ label: 'Close', cls: 'outline' }, { label: 'Open Stock by Number', cls: 'green', onClick: () => App.go('inventory', { tab: 'numbers' }) }] }); return; }
      if (!list.length) { UI.modal({ title: 'Chassis numbers: ' + name, body: '<p>There is no ' + esc(name) + ' in the finished goods to invoice.</p><p class="hint">A unit reaches the finished goods when its QC Check is Passed and it is moved there: Inventory &gt; Production &amp; QC.</p>', buttons: [{ label: 'Close', cls: 'outline' }, { label: 'Open Production & QC', cls: 'green', onClick: () => App.go('inventory', { tab: 'production' }) }] }); return; }
      const want = Math.max(0, Math.round(num(it.qty)));
      const bg = UI.modal({ title: 'Chassis numbers: ' + name, wide: true, focus: false,
        body: '<div class="qbar"><input id="puFind" placeholder="Search chassis, model, battery, motor or batch"><label class="check" style="white-space:nowrap"><input type="checkbox" id="puAll"> All shown</label></div>' +
          '<div class="btnrow" style="margin:6px 0"><span class="hint" style="margin:0" id="puSay"></span>' + UI.input('puN', want || '', { type: 'number', placeholder: 'How many', attrs: ' min="1" step="1" style="width:110px;min-height:32px"' }) + '<button type="button" class="btn sm outline" id="puFirst">Take the first so many</button><button type="button" class="btn sm outline" id="puUp" title="An Excel or CSV file with the chassis numbers to invoice: they are ticked here">Upload Excel / CSV</button><button type="button" class="btn sm outline" id="puNone">Clear</button></div>' +
          '<div id="puList" style="max-height:50vh;overflow:auto">' + list.map(u => '<label class="check" data-f="' + esc([u.c, u.model, u.battery, u.motor, u.batch, u.prdNo].concat(xText(u)).join(' ').toLowerCase()) + '" style="border-bottom:1px dashed var(--border)"><input type="checkbox" value="' + esc(u.c) + '"' + (on.has(ck(u.c)) ? ' checked' : '') + '> <span><b>' + esc(u.c) + '</b><span class="muted"> ' + esc([u.model && 'Model ' + u.model, u.battery && 'Battery ' + u.battery, u.motor && 'Motor ' + u.motor, u.batch || u.prdNo].concat(xText(u)).filter(Boolean).join(' · ')) + '</span></span></label>').join('') + '</div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Use these', cls: 'green', onClick: (bg) => {
          const chosen = $$('#puList input:checked', bg).map(x => x.value);
          if (chosen.length) { it.serials = chosen; it.qty = chosen.length; } else delete it.serials;
          if (done) done();
        } }] });
      const boxes = () => $$('#puList input', bg), shown = () => $$('#puList label', bg).filter(l => l.style.display !== 'none');
      const say = () => { $('#puSay', bg).textContent = boxes().filter(b => b.checked).length + ' of ' + list.length + ' ' + where + ' chosen'; };
      $('#puFind', bg).addEventListener('input', e => { const q = e.target.value.trim().toLowerCase(); $$('#puList label', bg).forEach(l => { l.style.display = !q || l.dataset.f.includes(q) ? '' : 'none'; }); });
      $('#puAll', bg).addEventListener('change', e => { shown().forEach(l => { $('input', l).checked = e.target.checked; }); say(); });
      $('#puFirst', bg).onclick = () => { const n = Math.round(num(UI.val('puN', bg))); if (!(n > 0)) { UI.toast('Type how many to take'); return; } boxes().forEach(b => { b.checked = false; }); shown().slice(0, n).forEach(l => { $('input', l).checked = true; }); if (shown().length < n) UI.toast('Only ' + shown().length + ' ' + where, 4000); say(); };
      $('#puNone', bg).onclick = () => { boxes().forEach(b => { b.checked = false; }); say(); };
      // The numbers of a file are ticked (the ones of this item that can be invoiced); the rest is told
      $('#puUp', bg).onclick = () => UI.pickSheet((rows) => { const r = this.sheetSale(rows, inv); if (r.error) { UI.alert('Upload', r.error); return; }
        const mine = new Set(((Array.from(r.byItem.entries()).find(e => key(e[0]) === key(name)) || [])[1] || []).map(ck)), other = Array.from(r.byItem.entries()).filter(e => key(e[0]) !== key(name)).map(e => e[1].length + ' of ' + e[0]);
        boxes().forEach(b => { b.checked = mine.has(ck(b.value)); }); say();
        const left = this.sheetSaleSay(r).concat(other.length ? ['Of another item: ' + other.join(', ')] : []);
        if (left.length) UI.alert('Upload', mine.size + ' of the ' + r.n + ' chassis numbers of the file are ticked.\n\n' + left.join('\n')); else UI.toast(mine.size + ' chassis numbers ticked from the file', 4000, 'ok'); });
      $('#puList', bg).addEventListener('change', say); say();
    },

    // ---------------------------------------------------------------- the annexure of an invoice: its chassis numbers
    // { title, sub, headers, rows, batches } - S.No, Chassis No, Model, Battery No, Motor No, Date, as the batch sheet has them
    annexData(inv) {
      const lines = (inv.items || []).filter(it => Array.isArray(it.serials) && it.serials.length), multi = lines.length > 1, rows = [], batches = new Set();
      // (the sheet's other columns - Colour, Controller No ... - follow the Date, for the units that have them)
      const extra = xHeads(lines.reduce((a, it) => a.concat(it.serials.map(c => this.unit(c))), []));
      lines.forEach(it => it.serials.forEach(c => { const u = this.unit(c) || {}; if (u.batch) batches.add(u.batch); rows.push([rows.length + 1, String(c)].concat(multi ? [String(it.desc).trim()] : []).concat([u.model || '', u.battery || '', u.motor || '', u.date || '']).concat(xVals(u, extra))); }));
      const b = Array.from(batches);
      return { rows, batches: b, headers: ['S.No', 'Chassis No'].concat(multi ? ['Item'] : []).concat(['Model', 'Battery No', 'Motor No', 'Date']).concat(extra), title: 'Annexure to Invoice ' + inv.no,
        sub: 'Invoice ' + inv.no + ' dated ' + inv.date + (firstLine(inv.buyer && inv.buyer.name) ? '   ·   ' + firstLine(inv.buyer.name) : '') + '   ·   ' + lines.map(it => String(it.desc).trim() + ' x ' + it.serials.length).join(', ') + (b.length ? '   ·   Batch: ' + b.join(', ') : '') };
    },
    printAnnexure(inv) { const a = this.annexData(inv); if (!a.rows.length) { UI.toast('This invoice has no chassis numbers'); return; } Print.show(Print.table(a.title, a.sub, a.headers, a.rows, Store.company(), { widths: ['12mm'] })); },
    /* A sheet of units as an Excel file, laid out like the batch sheet: the title on the first line, then S.No,
       Chassis No, Model, Battery No, Motor No, Date. Every cell is text, so a 12-digit chassis number stays as it is. */
    unitsXls(file, title, headers, rows, note, foot) {
      const cell = (t, c, extra) => '<' + t + ' style="mso-number-format:\'\\@\'' + (extra || '') + '">' + esc(c == null ? '' : c) + '</' + t + '>';
      UI.download(String(file).replace(/[^A-Za-z0-9._-]+/g, '_') + '.xls', "<html><head><meta charset='UTF-8'></head><body><table border='1'>" +
        '<tr><th colspan="' + headers.length + '" style="font-size:14pt;text-align:left">' + esc(title) + '</th></tr>' + (note ? '<tr><td colspan="' + headers.length + '">' + esc(note) + '</td></tr>' : '<tr><td colspan="' + headers.length + '"></td></tr>') +
        '<tr>' + headers.map(h => cell('th', h)).join('') + '</tr>' + rows.map(r => '<tr>' + r.map(c => cell('td', c)).join('') + '</tr>').join('') + (foot ? '<tr><td colspan="' + headers.length + '"></td></tr><tr><td colspan="' + headers.length + '">' + esc(foot) + '</td></tr>' : '') + '</table></body></html>', 'application/vnd.ms-excel');
      UI.toast('Excel file downloaded');
    },
    annexXls(inv) { const a = this.annexData(inv); if (!a.rows.length) { UI.toast('This invoice has no chassis numbers'); return; } this.unitsXls((a.batches.length === 1 ? a.batches[0] : 'Annexure') + '_' + inv.no, a.batches.length === 1 ? a.batches[0] : a.title, a.headers, a.rows, '', a.sub.replace(/\s+·\s+/g, ' | ')); },

    // ---------------------------------------------------------------- the QC object (Records > Custom Objects)
    /* The company's own object called QC and its two fields that are read back, whatever capitals they were made
       with: { obj, ent, check, remarks } or null. make = it is made when it is not there (the owner or an admin),
       and the fields it lacks are added; an object and fields made by hand are left as they are. */
    qc(make) {
      const CF = global.CustomFields; if (!CF) return null;
      const find = () => CF.objects().find(o => /^(qc|quality check|quality control)$/i.test(String(o.name).trim()));
      let obj = find();
      if (!obj && make) { const list = CF.objects(); list.push({ id: U.uid(), name: 'QC', plural: 'QC' }); if (CF.saveObjects(list) === false) return null; obj = find(); }
      if (!obj) return null;
      const ent = CF.OBJ + obj.id, has = (re) => CF.of(ent).find(f => re.test(f.label.trim()));
      if (make) {
        const defs = CF.all(), have = new Set(CF.of(ent).map(f => lower(f.label))), add = QC_FIELDS.filter(f => !have.has(lower(f[0])) && !(f[0] === 'QC Check' && has(/^qc\s*check$/i)) && !(f[0] === 'Remarks' && has(/^remarks?$/i)));
        if (add.length && (!global.Settings || Settings.mayEdit())) { add.forEach(f => defs.push({ id: U.uid() + Math.random().toString(36).slice(2, 5), entity: ent, label: f[0], type: f[1], options: f[2] || [], formula: '', fill: '', format: 'auto', decimals: '', req: false, print: false, list: true, help: '' })); CF.save(defs); }
      }
      const check = has(/^qc\s*check$/i), remarks = has(/^remarks?$/i);
      return { obj, ent, check: check ? check.label : '', remarks: remarks ? remarks.label : '' };
    },
    // The QC records by chassis number: Map(chassis -> record)
    qcRecords(q) { const m = new Map(); if (q) global.CustomFields.records(q.ent).forEach(r => m.set(ck(r.name), r)); return m; },
    qcOf(q, rec) { const b = (rec && rec.cf) || {}, v = lower(b[q.check]); return { check: CHECKS.find(c => lower(c) === v) || (/^(pass|ok|yes)/.test(v) ? 'Passed' : /^(fail|reject|no)/.test(v) ? 'Failed' : 'Pending'), remarks: String(b[q.remarks] == null ? '' : b[q.remarks]) }; },
    // The assembled units of a run go to QC: a QC record each, with the QC Check at Pending
    sendToQc(prd) {
      const q = this.qc(true);
      if (!q || !q.check) { UI.toast('The QC object could not be made: the owner or an admin makes it under Settings > Custom Fields (an object called QC with the fields QC Check and Remarks)', 8000); return 0; }
      const list = Store.all('cobj'), by = new Map(list.filter(r => r && r.obj === q.obj.id).map(r => [ck(r.name), r])), now = Date.now(), who = Store.who(); let n = 0;
      (prd.units || []).forEach(u => {
        if (u.st !== 'asm') return;
        const cf = { [q.check]: 'Pending', Product: prd.item, Batch: prd.batch || '', Model: u.model || '', 'Battery No': u.battery || '', 'Motor No': u.motor || '', 'Mfg Date': u.date || '', 'Production No': prd.no };
        Object.keys(cf).forEach(k => { if (cf[k] === '') delete cf[k]; });
        const old = by.get(ck(u.c));
        if (old) { old.cf = Object.assign({}, old.cf, cf); old.updatedAt = now; if (who) old.updatedBy = who; }
        else list.push(Object.assign({ id: U.uid() + Math.random().toString(36).slice(2, 6), obj: q.obj.id, name: String(u.c), cf, createdAt: now }, who ? { createdBy: who } : {}));
        u.st = 'qc'; u.qcDate = U.today(); n++;
      });
      if (!n) return 0;
      if (Store.whole(() => Store.saveList('cobj', list)) === false) return 0;
      save(prd);
      return n;
    },
    /* The units of a run whose QC Check is Passed move to the finished goods: a transfer from the QC store to the Main
       store, the one invoices sell from. The ones that failed are marked Rejected and stay in the QC store until they
       pass after rework (set the QC Check to Passed and move again) or are written off with an adjustment. */
    moveToFg(prd) {
      const q = this.qc(false), recs = this.qcRecords(q); let pass = 0, fail = 0;
      if (!q) return { pass, fail };
      (prd.units || []).forEach(u => { if (u.st !== 'qc' && u.st !== 'rej') return; const s = this.qcOf(q, recs.get(ck(u.c))).check; if (s === 'Passed') { u.st = 'fg'; u.fgDate = U.today(); pass++; } else if (s === 'Failed' && u.st === 'qc') { u.st = 'rej'; fail++; } else if (s === 'Pending' && u.st === 'rej') u.st = 'qc'; });
      if (pass) { const t = save({ kind: 'TRF', no: nextNo('TRF'), date: U.today(), from: QC_LOC, to: MAIN, notes: 'QC passed: ' + prd.no + (prd.batch ? ' · ' + prd.batch : ''), prdNo: prd.no, items: [{ name: prd.item, qty: pass, uqc: 'NOS' }] }); prd.trf = (prd.trf || []).concat([t.no]); }
      save(prd);
      return { pass, fail };
    },
    // How many units of a run wait in QC with the QC Check already at Passed
    passedWaiting(prd, q, recs) { return q ? (prd.units || []).filter(u => (u.st === 'qc' || u.st === 'rej') && this.qcOf(q, recs.get(ck(u.c))).check === 'Passed').length : 0; },
    deleteRun(prd, done) {
      const sold = this.sold(), on = (prd.units || []).filter(u => sold.has(ck(u.c)));
      if (on.length) { UI.alert('Delete ' + prd.no, on.length + ' of its units ' + (on.length === 1 ? 'is' : 'are') + ' on an invoice (' + Array.from(new Set(on.map(u => sold.get(ck(u.c)).no))).slice(0, 6).join(', ') + '). Delete the invoice first, or take the chassis numbers off it.'); return; }
      UI.confirm('Delete ' + prd.no, 'Delete production ' + prd.no + ' (' + qtyText(prd.qty) + ' x ' + prd.item + ')? The spares go back into stock, the units leave the QC store and the finished goods, and their QC records are deleted.', () => {
        docs('ADJ').concat(docs('TRF')).filter(d => d.prdNo === prd.no).forEach(d => Store.delete('inventory', d.id));
        const q = this.qc(false);
        if (q) { const mine = new Set((prd.units || []).map(u => ck(u.c))), list = Store.all('cobj'), left = list.filter(r => !(r && r.obj === q.obj.id && mine.has(ck(r.name)) && lower((r.cf || {})['Production No'] || prd.no) === lower(prd.no))); if (left.length !== list.length) Store.whole(() => Store.saveList('cobj', left)); }
        Store.delete('inventory', prd.id); UI.toast(prd.no + ' deleted'); if (done) done();
      }, 'Delete');
    },

    // ---------------------------------------------------------------- Stock by Number: units received straight into the stock
    // The units of a sheet as it was read: the row that names the columns (one called Chassis), the units under it, the
    // title above it. { lines (a unit a line, tabs between), own (the sheet's other columns), title, n } or { error }
    sheetUnits(rows) {
      const h = rows.findIndex(r => r.some(c => /chassis|vin|serial/i.test(c)));
      if (h < 0) return { error: 'No column called Chassis No was found. The sheet needs a heading row: S.No, Chassis No, Model, Battery No, Motor No, Date.' };
      const col = (re) => rows[h].findIndex(c => re.test(c)), at = { c: col(/chassis|vin|serial/i), model: col(/model/i), battery: col(/battery/i), motor: col(/motor/i), date: col(/date/i) }, g = (r, i) => i >= 0 ? String(r[i] == null ? '' : r[i]).trim() : '';
      const used = Object.keys(at).map(k => at[k]).concat(rows[h].map((c, i) => /^s\.?\s*no\.?$/i.test(String(c == null ? '' : c).trim()) ? i : -1).filter(i => i >= 0)), own = extraHeads(rows[h].map((c, i) => used.includes(i) ? '' : String(c == null ? '' : c)).join('\t')), xi = own.map(n => rows[h].findIndex((c, i) => !used.includes(i) && lower(String(c == null ? '' : c).replace(/\s+/g, ' ')) === lower(n)));
      const lines = rows.slice(h + 1).filter(r => g(r, at.c)).map(r => [g(r, at.c), g(r, at.model), g(r, at.battery), g(r, at.motor), sheetDate(g(r, at.date))].concat(xi.map(i => g(r, i).replace(/\s*[\t,;\r\n]+\s*/g, ' ').trim())).join('\t'));
      if (!lines.length) return { error: 'There are no rows under the headings.' };
      const title = rows.slice(0, h).map(r => r.filter(Boolean)).find(r => r.length === 1);
      return { lines, own, title: title ? String(title[0]) : '', n: lines.length };
    },
    // What the books hold of an item in the Main store, and how many of its units by number are still in stock
    numberedOf(name) { const r = this.stock(null).find(x => key(x.name) === key(name)), fg = this.units().filter(u => key(u.item) === key(name) && u.stage === 'fg'); return { onHand: r ? r.onHand : 0, numbered: fg.length, uqc: (r && r.uqc) || 'NOS' }; },
    numbersTab() {
      const units = this.units(), items = Array.from(new Set(units.map(u => u.item))).sort((a, b) => a.localeCompare(b)), batches = docs('PRD').filter(d => d.direct).sort(byNo).reverse(), inStock = units.filter(u => u.stage === 'fg'), sold = units.filter(u => u.stage === 'sold');
      const kpi = (k, v, sub, cls) => '<div class="kpi ' + (cls || '') + '"><div class="k">' + k + '</div><div class="v">' + v + '</div><div class="s">' + esc(sub) + '</div></div>';
      return '<div class="kpis">' + kpi('In stock by number', inStock.length, 'units that can be invoiced') + kpi('Invoiced', sold.length, 'sold by chassis number') + kpi('Items sold by number', items.length, 'each unit has its own number') + '</div>' +
        '<div class="btnrow">' + (can() ? '<button class="btn sm green" id="nbNew">+ Receive units (Excel)</button>' : '') + '<button class="btn sm outline" id="nbXls" title="Every unit still in stock, in the layout of the batch sheet">Closing stock (Excel)</button></div>' +
        '<div class="hint" style="margin-bottom:8px"><b>1.</b> + Receive units: upload the batch sheet (S.No, Chassis No, Model, Battery No, Motor No, Date); the units are in the stock at once. <b>2.</b> On the invoice, type the item and press <b>Ch. No</b>: the units are chosen from this stock, and the quantity follows. <b>3.</b> The invoice prints its annexure in the layout of the sheet, and gives it as an Excel file. A unit that is invoiced leaves this stock, and the quantity of the invoice leaves the stock of the item.</div>' +
        (items.length ? '<div class="card white"><div class="hd">Closing stock by item</div><div class="bd">' + T(['Item', '#In stock by number', '#Stock in the books', '#Invoiced', ''], items.map(p => { const o = this.numberedOf(p), n = units.filter(u => key(u.item) === key(p)), s = n.filter(u => u.stage === 'sold').length, diff = Math.round((o.onHand - o.numbered) * 1000) / 1000, wait = n.filter(u => u.stage !== 'fg' && u.stage !== 'sold' && u.stage !== 'rej').length;
          return '<tr data-nb-item="' + esc(p) + '">' + td('Item', '<button class="link bold" data-led="' + esc(p) + '" title="Open its stock ledger">' + esc(p) + '</button>') + td('In stock by number', '<b>' + o.numbered + '</b>', 'num') + td('Stock in the books', qtyText(o.onHand), 'num') + td('Invoiced', s || '-', 'num') +
            td('', diff === 0 || wait ? (wait ? '<span class="small muted">' + wait + ' more in production or QC</span>' : '<span class="pill ok">Agrees</span>') : diff > 0 ? '<span class="pill warn">' + qtyText(diff) + ' in the books without a number</span>' : '<span class="pill bad">' + qtyText(-diff) + ' more by number than in the books</span>') + '</tr>'; })) + '</div></div>' : '') +
        '<div class="section-title" style="margin:12px 0 6px">Units received</div>' + T(['No', 'Date', 'Item', 'Batch', '#Units', 'Where they are', 'Stock', 'Last edited', ''], batches.map(d => { const us = units.filter(u => u.prdId === d.id), fg = us.filter(u => u.stage === 'fg').length, so = us.length - fg;
          return '<tr>' + td('No', '<b>' + esc(d.no) + '</b>') + td('Date', esc(d.date)) + td('Item', esc(d.item)) + td('Batch', esc(d.batch || '-')) + td('Units', qtyText(d.qty), 'num') + td('Where', (fg ? '<span class="pill ok">In stock ' + fg + '</span> ' : '') + (so ? '<span class="pill">Invoiced ' + so + '</span>' : '')) + td('Stock', d.adjIn ? 'Added to the stock (' + esc(d.adjIn) + ')' : 'Numbers of stock already there') + td('Last edited', '<span class="small muted">' + esc(U.editedText(d, true)) + '</span>') +
            '<td class="actions"><button class="btn sm" data-nb-units="' + esc(d.id) + '">Units</button><button class="btn sm outline" data-pr-xls="' + esc(d.id) + '">Excel</button>' + (can() ? '<button class="btn sm red" data-nb-del="' + esc(d.id) + '">Delete</button>' : '') + '</td></tr>'; }), 'No units received yet. + Receive units takes them from the batch sheet.');
    },
    wireNumbers(root, again) {
      const prd = (id) => Store.find('inventory', id);
      if ($('#nbNew', root)) $('#nbNew', root).onclick = () => this.receiveUnits(again);
      if ($('#nbXls', root)) $('#nbXls', root).onclick = () => { const us = this.units().filter(u => u.stage === 'fg'); if (!us.length) { UI.toast('No unit is in the stock by number'); return; } const extra = xHeads(us); this.unitsXls('Closing_Stock_' + U.stamp(), 'CLOSING STOCK BY NUMBER', ['S.No', 'Chassis No', 'Item', 'Batch', 'Model', 'Battery No', 'Motor No', 'Date'].concat(extra), us.map((u, i) => [i + 1, u.c, u.item, u.batch, u.model || '', u.battery || '', u.motor || '', u.date || ''].concat(xVals(u, extra)))); };
      $$('[data-nb-units]', root).forEach(b => b.onclick = () => this.numbersUnits(prd(b.dataset.nbUnits), again));
      $$('[data-nb-del]', root).forEach(b => b.onclick = () => this.deleteBatch(prd(b.dataset.nbDel), again));
    },
    // The units of a batch received, one a line, with where each one is: in stock, or on which invoice
    numbersUnits(prd, again) {
      prd = Store.find('inventory', prd.id) || prd;
      const sold = this.sold(), us = prd.units || [], extra = xHeads(us), write = can(), reopen = () => { if (again) again(); this.numbersUnits(prd, again); };
      const bg = UI.modal({ title: prd.no + ': ' + (prd.batch || prd.item), wide: true, body: '<div class="hint" style="margin-bottom:8px">' + esc(prd.item) + ' · ' + us.length + ' units · received ' + esc(prd.date) + '</div>' + (write ? '<div class="btnrow" style="margin:0 0 8px"><button type="button" class="btn sm outline" id="nuSheet" title="Upload the batch sheet again: the details of the units it names are set from it, and its new columns (Colour ...) are added">Update from Excel</button><span class="hint" style="margin:0">Edit changes one unit: its chassis number, model, battery, motor, date and columns such as Colour.</span></div>' : '') + '<div style="max-height:60vh;overflow:auto">' +
        T(['#S.No', 'Chassis No', 'Model', 'Battery No', 'Motor No', 'Date'].concat(extra, ['Where it is'], write ? [''] : []), us.map((u, i) => { const s = sold.get(ck(u.c)); return '<tr>' + td('S.No', i + 1, 'num') + td('Chassis No', '<b>' + esc(u.c) + '</b>') + td('Model', esc(u.model || '')) + td('Battery No', esc(u.battery || '')) + td('Motor No', esc(u.motor || '')) + td('Date', esc(u.date || '')) + xVals(u, extra).map((v, k) => td(extra[k], esc(v))).join('') + td('Where', s ? '<span class="pill">Invoice ' + esc(s.no) + '</span> <span class="small muted">' + esc(s.buyer || '') + '</span>' : '<span class="pill ok">In stock</span>') + (write ? '<td class="actions"><button type="button" class="btn sm outline" data-nu-edit="' + i + '">Edit</button></td>' : '') + '</tr>'; })) + '</div>', buttons: [{ label: 'Close', cls: 'outline' }] });
      $$('[data-nu-edit]', bg).forEach(b => b.onclick = () => { bg.remove(); this.editUnit(prd, +b.dataset.nuEdit, reopen); });
      if ($('#nuSheet', bg)) $('#nuSheet', bg).onclick = () => this.updateFromSheet(prd, () => { bg.remove(); reopen(); });
      return bg;
    },
    /* One unit set right: its chassis number, model, battery, motor, date and the columns of the company's own (the
       ones the batch has, and one more by its name). A chassis number is a unit's name everywhere, so a changed one is
       changed on the invoice that sold it and on its QC record too; it may not be another unit's. */
    editUnit(prd, i, done) {
      prd = Store.find('inventory', prd.id) || prd; const u = (prd.units || [])[i]; if (!u || !can()) return;
      const heads = xHeads(prd.units), was = u.c, so = this.sold().get(ck(was));
      const bg = UI.modal({ title: 'Edit unit · ' + was, body: (so ? '<div class="hint" style="margin-bottom:8px">This unit is on invoice ' + esc(so.no) + ': a changed chassis number is changed on that invoice and its annexure too.</div>' : '') + '<div class="grid2">' +
          UI.field('Chassis No', UI.input('euC', u.c), { req: true }) + UI.field('Model', UI.input('euModel', u.model || '')) + UI.field('Battery No', UI.input('euBat', u.battery || '')) + UI.field('Motor No', UI.input('euMot', u.motor || '')) + UI.field('Date', UI.dateInput('euDate', u.date || '')) +
          heads.map((h, k) => UI.field(h, UI.input('euX' + k, ((u.x || {})[h]) || ''))).join('') +
          UI.field('Another column (its name)', UI.input('euNewH', '', { placeholder: 'e.g. Colour', attrs: ' maxlength="40"' })) + UI.field('Its value for this unit', UI.input('euNewV', '', { placeholder: 'e.g. Red' })) + '</div>',
        buttons: [{ label: 'Cancel', cls: 'outline', onClick: () => { if (done) done(); } }, { label: 'Save', cls: 'green', onClick: (bg) => {
          const c = String(UI.val('euC', bg)).trim(); if (!c) { UI.mark('euC', true, bg); UI.toast('Enter the chassis number'); return false; }
          if (ck(c) !== ck(was)) { const other = this.unit(c); if (other) { UI.mark('euC', true, bg); UI.toast('Chassis ' + c + ' is another unit already (' + other.prdNo + ')', 5000); return false; } }
          const newH = extraHeads(UI.val('euNewH', bg))[0] || '', newV = String(UI.val('euNewV', bg)).trim();
          if (String(UI.val('euNewH', bg)).trim() && !newH) { UI.mark('euNewH', true, bg); UI.toast('That name is one of the sheet\'s own columns: choose another'); return false; }
          const x = {}; heads.forEach((h, k) => { const v = String(UI.val('euX' + k, bg)).trim(); if (v) x[h] = v; }); if (newH && newV) x[newH] = newV;
          const nu = Object.assign({}, u, { c, model: String(UI.val('euModel', bg)).trim(), battery: String(UI.val('euBat', bg)).trim(), motor: String(UI.val('euMot', bg)).trim(), date: UI.dateVal('euDate', bg) || '' }); if (Object.keys(x).length) nu.x = x; else delete nu.x;
          const fresh = Store.find('inventory', prd.id) || prd; fresh.units = (fresh.units || []).map((y, k) => k === i ? nu : y);
          const ok = Store.whole(() => {
            if (save(fresh) === false) return false;
            if (ck(c) !== ck(was)) {
              Store.all('invoices').forEach(inv => { let hit = false; (inv.items || []).forEach(it => { if (Array.isArray(it.serials) && it.serials.some(s => ck(s) === ck(was))) { it.serials = it.serials.map(s => ck(s) === ck(was) ? c : s); hit = true; } }); if (hit) Store.update('invoices', inv); });
              const q = this.qc(false); if (q) { const list = Store.all('cobj'), r = list.find(r => r && r.obj === q.obj.id && ck(r.name) === ck(was)); if (r) { r.name = c; r.updatedAt = Date.now(); Store.saveList('cobj', list); } }
            }
          });
          if (ok === false) return false;
          UI.toast('Unit ' + c + ' saved', 2500, 'ok'); if (done) done();
        } }] });
      return bg;
    },
    /* The batch sheet uploaded again for a batch that is there: a unit the sheet names (by its chassis number) takes
       what the sheet says of it - model, battery, motor, date, and the sheet's other columns, Colour among them. A unit
       the sheet does not name is left; a number the batch does not have is counted and left out. */
    updateFromSheet(prd, done) {
      UI.pickSheet((rows) => { const r = this.sheetUnits(rows); if (r.error) { UI.alert('Update from Excel', r.error); return; }
        const fresh = Store.find('inventory', prd.id) || prd, by = new Map(parseUnits(r.lines.join('\n'), '', '', r.own).map(u => [ck(u.c), u])); let n = 0;
        fresh.units = (fresh.units || []).map(u => { const s = by.get(ck(u.c)); if (!s) return u; by.delete(ck(u.c)); n++; const x = Object.assign({}, u.x || {}, s.x || {}), nu = Object.assign({}, u, { model: s.model || u.model || '', battery: s.battery || u.battery || '', motor: s.motor || u.motor || '', date: s.date || u.date || '' }); if (Object.keys(x).length) nu.x = x; return nu; });
        if (!n) { UI.alert('Update from Excel', 'None of the ' + r.n + ' chassis numbers of the sheet is in ' + prd.no + '.'); return; }
        if (save(fresh) === false) return;
        UI.toast(n + ' unit' + (n === 1 ? '' : 's') + ' of ' + prd.no + ' updated from the sheet' + (r.own.length ? ', with ' + r.own.join(', ') : '') + (by.size ? ' · ' + by.size + ' of the sheet are not in this batch' : ''), 6000, 'ok'); if (done) done(); });
    },
    deleteBatch(prd, done) {
      const sold = this.sold(), on = (prd.units || []).filter(u => sold.has(ck(u.c)));
      if (on.length) { UI.alert('Delete ' + prd.no, on.length + ' of its units ' + (on.length === 1 ? 'is' : 'are') + ' on an invoice (' + Array.from(new Set(on.map(u => sold.get(ck(u.c)).no))).slice(0, 6).join(', ') + '). Delete the invoice first, or take the chassis numbers off it.'); return; }
      UI.confirm('Delete ' + prd.no, 'Delete ' + prd.no + ' (' + qtyText(prd.qty) + ' x ' + prd.item + ')? Its units leave the stock by number' + (prd.adjIn ? ', and the quantity it added leaves the stock of the item.' : '; the stock of the item stays as the books have it.'), () => {
        docs('ADJ').filter(d => d.prdNo === prd.no).forEach(d => Store.delete('inventory', d.id));
        Store.delete('inventory', prd.id); UI.toast(prd.no + ' deleted'); if (done) done();
      }, 'Delete');
    },
    /* Units received by number: the item, the batch, the units of the sheet, and whether the stock has them already. */
    receiveUnits(done) {
      const bg = UI.modal({ title: 'Receive units by number', wide: true, focus: false, body: '<div class="grid3">' + UI.field('Item (as on the invoice)', UI.input('nbItem', '', { list: 'nbItemsDl', placeholder: 'e.g. EV Scooter' }) + UI.datalist('nbItemsDl', Store.items().map(i => i.name)), { req: true }) + UI.field('Date received', UI.dateInput('nbDate', U.today()), { req: true }) + UI.field('Batch ID', UI.input('nbBatch', '', { placeholder: 'e.g. BATCH_ID200_NO100' })) + '</div>' +
          '<div class="section-title" style="margin:10px 0 6px">The units, one a line</div><textarea id="nbUnits" rows="7" style="width:100%;font-family:monospace" placeholder="One line a unit: Chassis No, Model, Battery No, Motor No, Date (then your additional columns)\nPaste the rows from Excel, or upload the batch sheet"></textarea>' +
          UI.field('Additional columns, after Date (optional)', UI.input('nbExtra', '', { placeholder: 'e.g. Colour, Controller No, Charger No', attrs: ' maxlength="300"' }), { hint: 'Their names, commas between. An uploaded sheet fills this from its own headings.' }) +
          '<div class="btnrow"><button type="button" class="btn sm outline" id="nbUp">Upload Excel / CSV</button><span class="hint" style="margin:0" id="nbSay"></span></div>' +
          '<div class="section-title" style="margin:10px 0 6px">The stock of the item</div><div class="hint" id="nbHand" style="margin-bottom:6px"></div>' +
          '<div class="field"><label class="check"><input type="radio" name="nbMode" value="have"> <span><b>The stock has these units already</b> (they came on a purchase bill, or were counted): record their numbers only</span></label></div>' +
          '<div class="field"><label class="check"><input type="radio" name="nbMode" value="add"> <span><b>Add them to the stock now</b> (opening stock, or stock not entered on a purchase)</span></label></div>' +
          '<div class="grid3">' + UI.field('Cost of one unit (when added to the stock)', UI.input('nbRate', '', { type: 'number', attrs: ' min="0" step="any"' })) + '</div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Receive', cls: 'green', onClick: (bg) => {
          const typed = String(UI.val('nbItem', bg)).trim(), date = UI.dateVal('nbDate', bg), mode = ($('input[name=nbMode]:checked', bg) || {}).value || '';
          if (!typed) { UI.mark('nbItem', true, bg); UI.toast('Enter the item'); return false; }
          if (!date) { UI.toast('Enter the date'); return false; }
          if (U.booksDateError && U.booksDateError(date)) { UI.toast(U.booksDateError(date), 6000); return false; }
          const m = Store.items().find(i => key(i.name) === key(typed)), item = m ? m.name : U.nameCase(typed);
          const read = readUnits(UI.val('nbUnits', bg), UI.val('nbExtra', bg), '', date); if (read.error) { UI.alert('Receive units', read.error); return false; }
          const units = read.units.map(u => Object.assign(u, { st: 'fg' }));
          if (!units.length) { UI.toast('Paste the units, or upload the batch sheet'); return false; }
          const own = new Set(), all = new Map(this.units().map(u => [ck(u.c), u]));
          for (const u of units) { if (own.has(ck(u.c))) { UI.toast('Chassis ' + u.c + ' is in the list twice', 5000); return false; } own.add(ck(u.c)); const was = all.get(ck(u.c)); if (was) { UI.toast('Chassis ' + u.c + ' is in the stock already (' + was.prdNo + ')', 5000); return false; } }
          if (!mode) { UI.toast('Say whether the stock has these units already, or they are added to it now'); return false; }
          const rate = num(UI.val('nbRate', bg)); if (mode === 'add' && rate < 0) { UI.mark('nbRate', true, bg); UI.toast('A cost is not negative'); return false; }
          const o = this.numberedOf(item), qty = units.length, free = o.onHand - o.numbered;
          const commit = () => {
            ensureItem(item, 'Goods');
            const no = nextNo('STK'), batch = String(UI.val('nbBatch', bg)).trim();
            const adj = mode === 'add' ? save({ kind: 'ADJ', no: nextNo('ADJ'), date, reason: 'Stock received by number', location: MAIN, notes: 'Received in ' + no + (batch ? ' · ' + batch : ''), prdNo: no, items: [{ name: item, qty, uqc: 'NOS', rate }] }) : null;
            save({ kind: 'PRD', direct: true, no, date, item, batch, qty, rate: mode === 'add' ? rate : 0, lines: [], units, adjIn: adj ? adj.no : '', trf: [] });
            UI.toast(no + ': ' + qty + ' x ' + item + ' in the stock by number' + (adj ? ', and added to the stock' : '') + '. Invoice them with Ch. No.', 6000, 'ok');
            bg.remove(); if (done) done();
          };
          // (numbers alone, and the books hold fewer without a number than the sheet has: asked first)
          if (mode === 'have' && qty > free + 1e-9) { UI.confirm('Fewer in the stock', 'The books hold ' + qtyText(o.onHand) + ' of ' + item + (o.numbered ? ', ' + o.numbered + ' of them with a number already' : '') + ', and the sheet has ' + qty + ' units. Record the numbers all the same? The stock of the item is not changed: enter the purchase bill, or receive them as added to the stock.', commit, 'Record the numbers'); return false; }
          commit(); return false;
        } }] });
      const count = () => { const n = parseUnits(UI.val('nbUnits', bg)).length; $('#nbSay', bg).textContent = n ? n + ' unit' + (n === 1 ? '' : 's') : ''; return n; };
      // What the books hold of the item, and the choice that fits it: the numbers alone when the stock has room for them
      const hand = () => { const name = String(UI.val('nbItem', bg)).trim(), n = count(), o = name ? this.numberedOf(name) : null, free = o ? o.onHand - o.numbered : 0;
        $('#nbHand', bg).textContent = !name ? 'Type the item: what the books hold of it is shown here.' : 'The books hold ' + qtyText(o.onHand) + ' of ' + name + ' in the Main store' + (o.numbered ? ', ' + o.numbered + ' with a number' : '') + '. ' + (n ? (free >= n ? 'They have room for these ' + n + ' units.' : 'That is ' + (free > 0 ? 'only ' + qtyText(free) + ' without a number' : 'none without a number') + ' for these ' + n + ' units.') : '');
        if (name && n && !bg.nbChosen) { const want = free >= n ? 'have' : 'add'; $$('input[name=nbMode]', bg).forEach(r => { r.checked = r.value === want; }); } };
      $$('input[name=nbMode]', bg).forEach(r => r.addEventListener('change', () => { bg.nbChosen = true; }));
      $('#nbItem', bg).addEventListener('change', hand); $('#nbUnits', bg).addEventListener('input', hand);
      $('#nbUp', bg).onclick = () => UI.pickSheet((rows) => { const r = this.sheetUnits(rows); if (r.error) { UI.alert('Upload', r.error); return; }
        $('#nbExtra', bg).value = r.own.join(', '); $('#nbUnits', bg).value = r.lines.join('\n'); if (r.title && !String(UI.val('nbBatch', bg)).trim()) $('#nbBatch', bg).value = r.title; hand();
        UI.toast(r.n + ' units read from the sheet' + (r.own.length ? ', with ' + r.own.join(', ') : ''), 4000, 'ok'); });
      hand();
      return bg;
    },

    // ---------------------------------------------------------------- Spares
    // The spares: the items marked as one, and whatever a run or a product's list of parts uses
    spareNames() {
      const m = new Map(), put = (n) => { const k = key(n); if (k && !m.has(k)) m.set(k, String(n).trim()); };
      docs('ITM').forEach(d => { if (d.spare) put(d.item); });
      docs('PBM').concat(docs('PRD')).forEach(d => (d.lines || []).forEach(l => put(l.name)));
      docs('ITM').forEach(d => { if (d.spare === false) m.delete(key(d.item)); });
      return m;
    },
    sparesTab() {
      const names = this.spareNames(), st = new Map(this.stock(null).map(r => [key(r.name), r])), method = this.settings().method;
      const rows = Array.from(names.entries()).map(([k, n]) => { const r = st.get(k) || { name: n, uqc: '', onHand: 0, lastRate: 0, avgRate: 0, value: 0 }; return Object.assign({ min: num(this.attr(r.name).minStock), rate: method === 'last' ? r.lastRate : r.avgRate }, r); }).sort((a, b) => a.name.localeCompare(b.name));
      const total = rows.reduce((t, r) => t + num(r.value), 0), low = rows.filter(r => r.onHand <= 0 || (r.min > 0 && r.onHand <= r.min)).length;
      const kpi = (k, v, sub, cls) => '<div class="kpi ' + (cls || '') + '"><div class="k">' + k + '</div><div class="v">' + v + '</div><div class="s">' + esc(sub) + '</div></div>';
      return '<div class="kpis">' + kpi('Spares', rows.length, 'parts kept in stock') + kpi('Value of spares', money(total), Inv.METHODS[method]) + kpi('Low or out of stock', low, 'at or under the reorder level', low ? 'warn' : '') + '</div>' +
        '<div class="btnrow">' + (can() ? '<button class="btn sm green" id="spAdd">+ Spare</button><button class="btn sm outline" id="spBuy" title="A purchase of spares brings them into stock">+ Purchase</button>' : '') + '<button class="btn sm outline" id="spXls">Export Excel</button>' + this.groupBar(rows) + '</div>' +
        '<div class="hint" style="margin-bottom:8px">Spares are the parts a finished product is made of. The variants of one part (Battery 48V, Battery 60V ...) are listed together under its name: Edit sets the group of a spare. They come into stock on a purchase (or with an opening quantity here) and go out when a production run uses them: Production &amp; QC.</div>' +
        T(['Spare', '#In hand', 'Unit', '#Reorder level', '#Rate', '#Value', 'Status', ''], this.groupRows(rows, 8, r => '<tr>' + td('Spare', '<button class="link bold" data-led="' + esc(r.name) + '" title="Open its stock ledger">' + esc(r.name) + '</button>') + td('In hand', '<span class="' + (r.onHand < 0 ? 'red' : '') + '">' + qtyText(r.onHand) + '</span>', 'num') + td('Unit', esc(r.uqc || '')) + td('Reorder level', r.min ? qtyText(r.min) : '-', 'num') + td('Rate', r.rate ? U.indianNumber(r.rate) : '-', 'num') + td('Value', money(num(r.value)), 'num') +
          td('Status', r.onHand <= 0 ? '<span class="pill bad">Out of stock</span>' : r.min > 0 && r.onHand <= r.min ? '<span class="pill warn">Low</span>' : '<span class="pill ok">In stock</span>') + '<td class="actions">' + (can() ? '<button class="btn sm outline" data-sp-edit="' + esc(r.name) + '">Edit</button><button class="btn sm red outline" data-sp-rm="' + esc(r.name) + '" title="No longer listed as a spare; its stock stays">Remove</button>' : '') + '</td></tr>'),
          'No spares yet. Add the parts your product is made of with + Spare.');
    },
    editSpare(name, done) {
      const fresh = !name, st = name ? this.stock(null).find(r => key(r.name) === key(name)) : null, a = name ? this.attr(name) : {};
      UI.modal({ title: fresh ? 'Add a spare' : 'Spare: ' + name, wide: true, body: '<div class="grid3">' + UI.field('Spare (part) name', UI.input('seN', name || '', { list: 'seDl', placeholder: 'e.g. Battery Pack 60V, Hub Motor, Chassis Frame', disabled: !fresh }) + UI.datalist('seDl', this.names()), { req: true }) + UI.field('Group', UI.input('seG', a.group || '', { list: 'seGDl', placeholder: 'e.g. Battery, Dome', attrs: ' maxlength="40"' }) + UI.datalist('seGDl', this.groupNames()), { hint: 'Its variants are listed together under this. Blank: by the first word of the name' }) + UI.field('Unit', UI.select('seU', U.UQC_CODES, (st && st.uqc) || 'NOS')) + UI.field('Reorder level', UI.input('seMin', num(a.minStock) || '', { type: 'number', attrs: ' min="0" step="any"' }), { hint: 'It shows as Low at or under this' }) +
          UI.field(fresh ? 'Opening quantity (in stock now)' : 'Add to stock (quantity)', UI.input('seQ', '', { type: 'number', attrs: ' min="0" step="any"' }), { hint: st ? 'In hand: ' + qtyText(st.onHand) + ' ' + (st.uqc || '') : 'Leave blank when a purchase will bring it in' }) + UI.field('Rate (cost of one)', UI.input('seR', '', { type: 'number', attrs: ' min="0" step="any"' })) + '</div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Save', cls: 'green', onClick: (bg) => {
          const typed = String(UI.val('seN', bg)).trim(); if (!typed) { UI.mark('seN', true, bg); UI.toast('Type the name of the spare'); return false; }
          const known = this.names().find(n => key(n) === key(typed)), nm = name || known || U.nameCase(typed), q = num(UI.val('seQ', bg)), rate = num(UI.val('seR', bg)), uqc = UI.val('seU', bg) || 'NOS';
          if (q > 0 && !(rate > 0) && !(st && st.lastRate)) { UI.mark('seR', true, bg); UI.toast('Type the rate of the quantity added: the stock is valued at it'); return false; }
          ensureItem(nm, 'Spares');
          this.setAttr(nm, { spare: true, minStock: num(UI.val('seMin', bg)), group: String(UI.val('seG', bg)).trim().replace(/\s+/g, ' ') });
          if (q > 0) save({ kind: 'ADJ', no: nextNo('ADJ'), date: U.today(), reason: fresh && !st ? 'Opening correction' : 'Found / surplus', location: MAIN, notes: fresh && !st ? 'Opening stock of a spare' : 'Spare added to stock', items: [{ name: nm, qty: q, uqc, rate: rate || (st ? st.lastRate : 0) }] });
          UI.toast('Spare ' + nm + ' saved', 2200, 'ok'); if (done) done();
        } }] });
    },

    // ---------------------------------------------------------------- Production & QC
    productionTab() {
      const prds = docs('PRD').filter(d => !d.direct).sort(byNo), units = this.units().filter(u => !u.direct), q = this.qc(false), recs = this.qcRecords(q);
      // Counted once: how many units of each run, of each product and in all stand at each stage
      const tally = new Map(), bump = (k, s) => { let c = tally.get(k); if (!c) { c = {}; tally.set(k, c); } c[s] = (c[s] || 0) + 1; };
      units.forEach(u => { bump('', u.stage); bump('r:' + u.prdId, u.stage); bump('p:' + key(u.item), u.stage); });
      const of = (k) => { const c = tally.get(k) || {}; return (s) => c[s] || 0; }, n = of('');
      const kpi = (k, v, sub, cls) => '<div class="kpi ' + (cls || '') + '"><div class="k">' + k + '</div><div class="v">' + v + '</div><div class="s">' + esc(sub) + '</div></div>';
      const products = Array.from(new Set(prds.map(d => d.item))).sort((a, b) => a.localeCompare(b));
      return '<div class="kpis">' + kpi('Assembled', n('asm'), 'made, not yet sent to QC', n('asm') ? 'warn' : '') + kpi('In QC', n('qc'), 'waiting for the QC check', n('qc') ? 'warn' : '') + kpi('Finished goods', n('fg'), 'passed, ready to invoice', '') + kpi('Invoiced', n('sold'), 'sold by chassis number') + kpi('Rejected', n('rej'), 'failed the QC check', n('rej') ? 'bad' : '') + '</div>' +
        '<div class="btnrow">' + (can() ? '<button class="btn sm green" id="prNew">+ Production</button>' : '') + '<button class="btn sm outline" id="prQc" title="The QC records, one a chassis number: Records > Custom Objects > QC">QC records</button><button class="btn sm outline" id="prFg">Finished goods (Excel)</button></div>' +
        '<div class="hint" style="margin-bottom:8px"><b>1.</b> + Production: the spares leave stock and the finished product is made, one unit a chassis number. <b>2.</b> Send to QC: each unit becomes a QC record. <b>3.</b> Set the QC Check to Passed (with remarks) under Units &amp; QC, or under Custom Objects &gt; QC. <b>4.</b> Move to finished goods: the passed units can be invoiced by chassis number.</div>' +
        T(['No', 'Date', 'Product', 'Batch', '#Units', 'Where they are', 'Last edited', ''], prds.map(d => { const c = of('r:' + d.id), wait = this.passedWaiting(d, q, recs);
          return '<tr>' + td('No', '<b>' + esc(d.no) + '</b>') + td('Date', esc(d.date)) + td('Product', '<button class="link bold" data-led="' + esc(d.item) + '" title="Open its stock ledger">' + esc(d.item) + '</button>') + td('Batch', esc(d.batch || '-')) + td('Units', qtyText(d.qty), 'num') +
            td('Where', Object.keys(STAGE).filter(s => c(s)).map(s => '<span class="pill ' + PILL[s] + '">' + STAGE[s] + ' ' + c(s) + '</span>').join(' ')) + td('Last edited', '<span class="small muted">' + esc(U.editedText(d, true)) + '</span>') +
            '<td class="actions"><button class="btn sm" data-pr-units="' + esc(d.id) + '">Units &amp; QC</button>' + (can() && c('asm') ? '<button class="btn sm blue" data-pr-qc="' + esc(d.id) + '">Send ' + c('asm') + ' to QC</button>' : '') + (can() && wait ? '<button class="btn sm green" data-pr-fg="' + esc(d.id) + '">Move ' + wait + ' passed to finished goods</button>' : '') + '<button class="btn sm outline" data-pr-xls="' + esc(d.id) + '">Excel</button>' + (can() ? '<button class="btn sm red" data-pr-del="' + esc(d.id) + '">Delete</button>' : '') + '</td></tr>'; }),
          'No production yet. + Production turns spares into a finished product.') +
        (products.length ? '<div class="card white"><div class="hd">Finished goods by product</div><div class="bd">' + T(['Product', '#Assembled', '#In QC', '#Ready to invoice', '#Invoiced', '#Rejected'], products.map(p => { const c = of('p:' + key(p)); return '<tr>' + td('Product', '<b>' + esc(p) + '</b>') + td('Assembled', c('asm') || '-', 'num') + td('In QC', c('qc') || '-', 'num') + td('Ready', '<b>' + c('fg') + '</b>', 'num') + td('Invoiced', c('sold') || '-', 'num') + td('Rejected', c('rej') || '-', 'num') + '</tr>'; }), '') + '</div></div>' : '') + this.rolesCard();
    },
    /* The roles of a factory (companies.js, FACTORY_ROLES), made in one go by the owner or an admin: who stands where,
       what each one works with and whether the company has it yet. */
    rolesCard() {
      const C = global.Companies; if (!C || !C.FACTORY_ROLES || !Store.cid && !(C.available && C.available())) return '';
      const all = C.allRoles(), have = (id, name) => all.some(x => x.id === id || lower(x.name) === lower(name)), manage = ['owner', 'admin'].includes(C.role()) && C.yearly();
      const line = [['Owner', 'Everything, the members and the subscription', true], ['Super Admin', 'Makes and removes the admins; everything in the books', true], ['Admin', 'Everything in the books, the profile and the members: give the role to each of your admins', true]]
        .concat(C.FACTORY_ROLES.map(r => [r.name, r.what, have(r.id, r.name)])).concat(C.FACTORY_BUILTIN.map(b => [b[2], b[3], true]));
      const depth = { 'Owner': 0, 'Super Admin': 1, 'Admin': 2, 'General Manager': 3, 'Employee': 5 };
      return '<div class="section-title">Roles of a factory</div><div class="tablewrap"><table class="list cards" id="prRoles"><thead><tr><th>Role</th><th>What it does</th><th>In this company</th></tr></thead><tbody>' +
        line.map(r => '<tr><td data-l="Role"><span style="padding-left:' + ((depth[r[0]] == null ? 4 : depth[r[0]]) * 14) + 'px"><b>' + esc(r[0]) + '</b></span></td><td class="left" data-l="What it does">' + esc(r[1]) + '</td><td data-l="In this company">' + (r[2] ? '<span class="pill ok">' + (C.FACTORY_ROLES.some(x => x.name === r[0]) ? 'Made' : 'Built in') + '</span>' : '<span class="pill">Not yet</span>') + '</td></tr>').join('') + '</tbody></table></div>' +
        '<div class="hint" style="margin-top:8px">The line is Owner &rsaquo; Super Admin &rsaquo; Admin &rsaquo; General Manager &rsaquo; Finance, HR, Production / Maintenance, Warehouse &rsaquo; Employee. Make the roles here, then give each member one under Settings &gt; Users &amp; Roles; what a role sees can be changed under Roles &amp; hierarchy and Tab Access.</div>' +
        '<div class="btnrow">' + (manage ? '<button class="btn green" id="prMkRoles"' + (C.FACTORY_ROLES.every(r => have(r.id, r.name)) ? ' disabled' : '') + '>Make these roles</button>' : '') + '<button class="btn outline" id="prUsers">Users &amp; Roles</button></div>' +
        (manage ? '' : '<div class="hint">' + (['owner', 'admin'].includes(C.role()) ? 'Roles of one\'s own need a yearly plan or a licence.' : 'The owner or an admin makes the roles.') + '</div>');
    },
    unitHeads(us) { return ['S.No', 'Chassis No', 'Model', 'Battery No', 'Motor No', 'Date'].concat(xHeads(us)); },
    unitRows(us) { const extra = xHeads(us); return us.map((u, i) => [i + 1, u.c, u.model || '', u.battery || '', u.motor || '', u.date || ''].concat(xVals(u, extra))); },
    /* A production run: the product, how many, the batch, the spares one unit takes (remembered from the last run of
       the product) and the chassis numbers. Saving takes the spares out of stock and puts the units into the QC store. */
    editRun(done) {
      const s = this.settings(), stock = () => new Map(this.stock(null, s.locations.length > 1 ? s.consumeFrom : null).map(r => [key(r.name), r]));
      let st = stock(), lines = [{ name: '', qty: '', uqc: '' }];
      const partsOf = (item) => { const k = key(item), b = docs('PBM').find(x => key(x.item) === k), r = b ? null : docs('RCP').find(x => key(x.item) === k); return b ? b.lines.map(l => ({ name: l.name, qty: l.qty, uqc: l.uqc || '' })) : r ? (r.lines || []).map(l => ({ name: l.name, qty: Math.round(num(l.qty) / (num(r.yield) || 1) * 10000) / 10000, uqc: l.uqc || '' })) : null; };
      const rowsHtml = () => lines.map((l, i) => '<tr data-i="' + i + '">' + td('Spare', '<input data-k="name" list="pnDl" placeholder="Spare / part" value="' + esc(l.name) + '">', 'desc') + td('In hand', '<span data-hand>-</span>', 'num') + td('For one unit', '<input data-k="qty" class="num" type="number" min="0" step="any" value="' + esc(l.qty) + '">', 'qty') + td('Needed', '<span data-need>-</span>', 'num') + '<td class="del"><button class="delbtn" data-rm title="Remove">' + icon('trash') + '</button></td></tr>').join('');
      const bg = UI.modal({ title: 'Production: spares into a finished product', wide: true, focus: false, body: '<div class="grid3">' + UI.field('Finished product (as on the invoice)', UI.input('pnItem', '', { list: 'pnItemsDl', placeholder: 'e.g. EV Bike' }) + UI.datalist('pnItemsDl', Store.items().map(i => i.name)), { req: true }) + UI.field('Date', UI.dateInput('pnDate', U.today()), { req: true }) + UI.field('Quantity made', UI.input('pnQty', '', { type: 'number', attrs: ' min="1" step="1"' }), { req: true }) +
          UI.field('Batch ID', UI.input('pnBatch', '', { placeholder: 'e.g. BATCH_ID200_NO100' })) + UI.field('Model (when every unit is the same)', UI.input('pnModel', '', { placeholder: 'optional' })) + '</div>' +
          '<div class="section-title" style="margin:10px 0 6px">Spares used</div><div class="tablewrap"><table class="items" style="min-width:0"><thead><tr><th>Spare</th><th class="qty">In hand</th><th class="qty">For one unit</th><th class="qty">Needed</th><th class="del"></th></tr></thead><tbody id="pnRows">' + rowsHtml() + '</tbody></table></div>' + UI.datalist('pnDl', this.names()) + '<div class="btnrow"><button type="button" class="btn sm" id="pnAdd">+ Add Spare</button></div>' +
          '<div class="section-title" style="margin:10px 0 6px">Chassis numbers, one a unit</div><textarea id="pnUnits" rows="6" style="width:100%;font-family:monospace" placeholder="One line a unit: Chassis No, Model, Battery No, Motor No, Date (then your additional columns)\nPaste the rows from Excel, or upload the batch sheet"></textarea>' +
          UI.field('Additional columns, after Date (optional)', UI.input('pnExtra', '', { placeholder: 'e.g. Colour, Controller No, Charger No', attrs: ' maxlength="300"' }), { hint: 'Their names, commas between. Each unit\'s values follow its Date; they go on the annexure of the invoice and into the Excel files. An uploaded sheet fills this from its own headings.' }) +
          '<div class="btnrow"><button type="button" class="btn sm outline" id="pnUp">Upload Excel / CSV</button>' + UI.input('pnFirst', '', { placeholder: 'First chassis number', attrs: ' style="max-width:220px;min-height:32px"' }) + '<button type="button" class="btn sm outline" id="pnGen">Number them from it</button><span class="hint" style="margin:0" id="pnSay"></span></div>' +
          '<div class="hint">Left blank, the units are numbered after the production number. Columns of the sheet: S.No, Chassis No, Model, Battery No, Motor No, Date, and any others of your own after them.</div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Save production', cls: 'green', onClick: (bg) => {
          const typed = String(UI.val('pnItem', bg)).trim(), date = UI.dateVal('pnDate', bg), qty = Math.round(num(UI.val('pnQty', bg)));
          if (!typed) { UI.mark('pnItem', true, bg); UI.toast('Enter the finished product'); return false; }
          if (!date) { UI.toast('Enter the date'); return false; }
          if (U.booksDateError && U.booksDateError(date)) { UI.toast(U.booksDateError(date), 6000); return false; }
          if (!(qty > 0)) { UI.mark('pnQty', true, bg); UI.toast('Enter how many were made'); return false; }
          const m = Store.items().find(i => key(i.name) === key(typed)), item = m ? m.name : U.nameCase(typed);
          st = stock();
          const ls = lines.filter(l => key(l.name) && num(l.qty) > 0).map(l => { const x = st.get(key(l.name)); return { name: x ? x.name : U.nameCase(l.name), per: num(l.qty), qty: Math.round(num(l.qty) * qty * 10000) / 10000, uqc: (x && x.uqc) || l.uqc || 'NOS', have: x ? x.onHand : 0, rate: x ? (s.method === 'last' ? x.lastRate : x.avgRate) || x.lastRate : 0 }; });
          if (!ls.length) { UI.toast('Add the spares one unit is made of'); return false; }
          if (ls.some(l => key(l.name) === key(item))) { UI.toast(item + ' cannot be made of itself'); return false; }
          const no = nextNo('PRD'), model = String(UI.val('pnModel', bg)).trim();
          const read = readUnits(UI.val('pnUnits', bg), UI.val('pnExtra', bg), model, date); if (read.error) { UI.alert('Production', read.error); return false; }
          let units = read.units;
          if (!units.length) units = Array.from({ length: qty }, (x, i) => ({ c: no + '-' + String(i + 1).padStart(String(qty).length, '0'), model, battery: '', motor: '', date, st: 'asm' }));
          if (units.length !== qty) { UI.toast('The quantity is ' + qty + ' and there are ' + units.length + ' chassis numbers', 5000); return false; }
          const own = new Set(), all = new Map(this.units().map(u => [ck(u.c), u]));
          for (const u of units) { if (own.has(ck(u.c))) { UI.toast('Chassis ' + u.c + ' is in the list twice', 5000); return false; } own.add(ck(u.c)); const was = all.get(ck(u.c)); if (was) { UI.toast('Chassis ' + u.c + ' was made already (' + was.prdNo + ')', 5000); return false; } }
          const commit = () => {
            // The product's materials are taken now, not when it is sold: a bill of materials that took them at the sale gives way
            const rcp = docs('RCP').find(x => key(x.item) === key(item)); if (rcp) Store.delete('inventory', rcp.id);
            const bom = docs('PBM').find(x => key(x.item) === key(item)) || { kind: 'PBM', item };
            save(Object.assign(bom, { item, lines: ls.map(l => ({ name: l.name, qty: l.per, uqc: l.uqc })) }));
            ensureItem(item, 'Finished goods'); ls.forEach(l => { if (!this.attr(l.name).spare) this.setAttr(l.name, { spare: true }); });
            const cur = this.settings(); if (!cur.locations.includes(QC_LOC)) { cur.locations.push(QC_LOC); this.saveSettings(cur); }
            const cost = Math.round(ls.reduce((t, l) => t + l.qty * l.rate, 0) / qty * 100) / 100, batch = String(UI.val('pnBatch', bg)).trim();
            const out = save({ kind: 'ADJ', no: nextNo('ADJ'), date, reason: 'Production', location: s.consumeFrom, notes: 'Used in ' + no + ': ' + qty + ' x ' + item, prdNo: no, items: ls.map(l => ({ name: l.name, qty: -l.qty, uqc: l.uqc, rate: l.rate })) });
            const inn = save({ kind: 'ADJ', no: nextNo('ADJ'), date, reason: 'Production', location: QC_LOC, notes: 'Made in ' + no + (batch ? ' · ' + batch : ''), prdNo: no, items: [{ name: item, qty, uqc: 'NOS', rate: cost }] });
            save({ kind: 'PRD', no, date, item, batch, qty, rate: cost, lines: ls.map(l => ({ name: l.name, qty: l.qty, uqc: l.uqc })), units, adjOut: out.no, adjIn: inn.no, trf: [] });
            UI.toast(no + ': ' + qty + ' x ' + item + ' made' + (rcp ? '. Its bill of materials now applies at production, not at the sale.' : '. Next: Send to QC.'), 5000, 'ok');
            bg.remove(); if (done) done();
          };
          const short = ls.filter(l => l.qty > l.have + 1e-9);
          if (!short.length || s.negative === 'allow') { commit(); return false; }
          const say = short.map(l => l.name + ': ' + qtyText(l.qty) + ' needed, ' + qtyText(l.have) + ' in hand').join('; ');
          if (s.negative === 'block') { UI.alert('Not enough spares', 'Inventory > Settings does not let stock go below nil. ' + say + '.'); return false; }
          UI.confirm('Not enough spares', say + '. Save the production anyway? The stock of ' + (short.length === 1 ? 'this spare' : 'these spares') + ' goes below nil until a purchase is entered.', commit, 'Save anyway');
          return false;
        } }] });
      const hands = () => { const qty = Math.round(num(UI.val('pnQty', bg))); $$('#pnRows tr', bg).forEach(tr => { const l = lines[+tr.dataset.i], r = st.get(key(l.name)), need = num(l.qty) * qty; $('[data-hand]', tr).textContent = r ? qtyText(r.onHand) + ' ' + (r.uqc || '') : '-'; $('[data-need]', tr).innerHTML = need ? '<span class="' + (r && need <= r.onHand + 1e-9 ? '' : 'red bold') + '">' + qtyText(need) + '</span>' : '-'; }); };
      const wire = () => { $$('#pnRows tr', bg).forEach(tr => { const i = +tr.dataset.i; $$('[data-k]', tr).forEach(el => { const on = () => { lines[i][el.dataset.k] = el.value; hands(); }; el.addEventListener('input', on); el.addEventListener('change', on); }); $('[data-rm]', tr).onclick = () => { lines.splice(i, 1); if (!lines.length) lines.push({ name: '', qty: '', uqc: '' }); $('#pnRows', bg).innerHTML = rowsHtml(); wire(); }; }); hands(); };
      const count = () => { const n = parseUnits(UI.val('pnUnits', bg)).length; $('#pnSay', bg).textContent = n ? n + ' chassis number' + (n === 1 ? '' : 's') : ''; return n; };
      wire();
      $('#pnAdd', bg).onclick = () => { lines.push({ name: '', qty: '', uqc: '' }); $('#pnRows', bg).innerHTML = rowsHtml(); wire(); const last = $$('#pnRows tr', bg).pop(); if (last) $('[data-k=name]', last).focus(); };
      $('#pnQty', bg).addEventListener('input', hands);
      // The product chosen: the spares of its last run (or of its bill of materials) are filled in
      $('#pnItem', bg).addEventListener('change', () => { const p = partsOf(UI.val('pnItem', bg)); if (p && p.length && !lines.some(l => key(l.name))) { lines = p; $('#pnRows', bg).innerHTML = rowsHtml(); wire(); } });
      $('#pnUnits', bg).addEventListener('input', () => { const n = count(); if (n && !num(UI.val('pnQty', bg))) { $('#pnQty', bg).value = n; hands(); } });
      $('#pnGen', bg).onclick = () => { const qty = Math.round(num(UI.val('pnQty', bg))), list = numbersFrom(UI.val('pnFirst', bg), qty); if (!(qty > 0)) { UI.toast('Enter the quantity made first'); return; } if (!list.length) { UI.toast('Type the first chassis number; it must end in digits'); return; } $('#pnUnits', bg).value = list.join('\n'); count(); };
      /* The batch sheet: the row that names the columns is looked for (a column called Chassis), the rows under it are
         the units, and a title above it (BATCH_ID200_NO100) is the batch when none is typed. */
      $('#pnUp', bg).onclick = () => UI.pickSheet((rows) => {
        const h = rows.findIndex(r => r.some(c => /chassis|vin|serial/i.test(c)));
        if (h < 0) { UI.alert('Upload', 'No column called Chassis No was found. The sheet needs a heading row: S.No, Chassis No, Model, Battery No, Motor No, Date.'); return; }
        const col = (re) => rows[h].findIndex(c => re.test(c)), at = { c: col(/chassis|vin|serial/i), model: col(/model/i), battery: col(/battery/i), motor: col(/motor/i), date: col(/date/i) }, g = (r, i) => i >= 0 ? String(r[i] == null ? '' : r[i]).trim() : '';
        // Every other column with a heading is the company's own: kept by its heading (Colour, Controller No ...)
        const used = Object.keys(at).map(k => at[k]), own = extraHeads(rows[h].map((c, i) => used.includes(i) ? '' : String(c == null ? '' : c)).join('\t')), xi = own.map(n => rows[h].findIndex((c, i) => !used.includes(i) && lower(String(c == null ? '' : c).replace(/\s+/g, ' ')) === lower(n)));
        const us = rows.slice(h + 1).filter(r => g(r, at.c)).map(r => [g(r, at.c), g(r, at.model), g(r, at.battery), g(r, at.motor), sheetDate(g(r, at.date))].concat(xi.map(i => g(r, i).replace(/\s*[\t,;\r\n]+\s*/g, ' ').trim())).join('\t'));
        $('#pnExtra', bg).value = own.join(', ');
        if (!us.length) { UI.alert('Upload', 'There are no rows under the headings.'); return; }
        $('#pnUnits', bg).value = us.join('\n'); $('#pnQty', bg).value = us.length; count(); hands();
        const title = rows.slice(0, h).map(r => r.filter(Boolean)).find(r => r.length === 1); if (title && !String(UI.val('pnBatch', bg)).trim()) $('#pnBatch', bg).value = title[0];
        UI.toast(us.length + ' units read from the sheet' + (own.length ? ', with ' + own.join(', ') : ''), 4000, 'ok');
      });
      return bg;
    },
    /* The units of a run, one a line, with the QC Check and the Remarks of each: what is set here is saved on the
       unit's QC record, and "move" takes the passed ones to the finished goods. */
    unitsDialog(prd, done) {
      const q = this.qc(false), recs = this.qcRecords(q), sold = this.sold(), write = can() && !!q;
      const stage = (u) => sold.has(ck(u.c)) ? 'sold' : (STAGE[u.st] ? u.st : 'asm');
      const rows = (prd.units || []).map((u, i) => { const sg = stage(u), rec = recs.get(ck(u.c)), v = q && rec ? this.qcOf(q, rec) : { check: '', remarks: '' }, edit = write && rec && (u.st === 'qc' || u.st === 'rej') && sg !== 'sold', so = sold.get(ck(u.c));
        return '<tr data-c="' + esc(u.c) + '">' + td('S.No', String(i + 1), 'num') + td('Chassis No', '<b>' + esc(u.c) + '</b>' + (can() ? ' <button type="button" class="link small" data-nu-edit="' + i + '">Edit</button>' : '') + '<div class="small muted">' + esc([u.model && 'Model ' + u.model, u.battery && 'Battery ' + u.battery, u.motor && 'Motor ' + u.motor, u.date].concat(xText(u)).filter(Boolean).join(' · ')) + '</div>') +
          td('Stage', '<span class="pill ' + PILL[sg] + '">' + STAGE[sg] + '</span>' + (so ? ' <span class="small">' + U.noLink(so.no) + '</span>' : '')) +
          td('QC Check', edit ? UI.select('', CHECKS, v.check, { attrs: ' data-chk style="min-height:32px;min-width:104px"' }) : esc(v.check || (u.st === 'asm' ? 'Not sent to QC' : '-'))) +
          td('Remarks', edit ? '<input data-rem value="' + esc(v.remarks) + '" placeholder="Remarks" style="min-height:32px;width:100%;min-width:150px">' : esc(v.remarks || '')) + td('Checked', '<span class="small muted">' + esc(rec && rec.updatedAt ? U.editedText(rec, true) : '') + '</span>') + '</tr>'; });
      const anyEdit = rows.some(r => r.includes('data-chk'));
      // What is set on the screen goes to the QC records (only the ones that changed say who changed them)
      const saveQc = (bg) => { const list = Store.all('cobj'), by = new Map(list.filter(r => r && r.obj === q.obj.id).map(r => [ck(r.name), r])), now = Date.now(), who = Store.who(); let n = 0;
        $$('#puRows tr', bg).forEach(tr => { const sel = $('[data-chk]', tr); if (!sel) return; const r = by.get(ck(tr.dataset.c)); if (!r) return; const was = this.qcOf(q, r), rem = $('[data-rem]', tr).value.trim(); if (was.check === sel.value && was.remarks === rem && lower((r.cf || {})[q.check])) return;
          r.cf = Object.assign({}, r.cf, { [q.check]: sel.value }); if (q.remarks) { if (rem) r.cf[q.remarks] = rem; else delete r.cf[q.remarks]; } r.updatedAt = now; if (who) r.updatedBy = who; n++; });
        if (n && Store.whole(() => Store.saveList('cobj', list)) === false) return -1;
        return n; };
      const bg = UI.modal({ title: prd.no + ': ' + qtyText(prd.qty) + ' x ' + prd.item + (prd.batch ? ' · ' + prd.batch : ''), wide: true, focus: false,
        body: '<div class="hint" style="margin-top:0">' + esc(U.editedText(prd)) + ' · spares used: ' + esc((prd.lines || []).map(l => l.name + ' ' + qtyText(l.qty)).join(', ')) + ' · cost of one unit ' + money(num(prd.rate)) + '</div>' +
          (anyEdit ? '<div class="btnrow" style="margin:6px 0"><button type="button" class="btn sm outline" id="puPass">Mark all Passed</button><button type="button" class="btn sm outline" id="puPend">Mark all Pending</button></div>' : (prd.units || []).some(u => u.st === 'asm') ? '<div class="hint">These units are not in QC yet: press Send to QC on the list.</div>' : '') +
          '<div class="tablewrap" style="max-height:56vh;overflow:auto"><table class="list"><thead><tr><th class="num">S.No</th><th>Chassis No</th><th>Stage</th><th>QC Check</th><th>Remarks</th><th>Checked by</th></tr></thead><tbody id="puRows">' + rows.join('') + '</tbody></table></div>',
        buttons: [{ label: 'Close', cls: 'outline' }].concat(anyEdit ? [{ label: 'Save QC', cls: 'blue', onClick: (bg) => { const n = saveQc(bg); if (n < 0) return false; UI.toast(n ? n + ' QC record' + (n === 1 ? '' : 's') + ' saved' : 'Nothing was changed', 2500, 'ok'); if (done) done(); } },
          { label: 'Save and move passed to finished goods', cls: 'green', onClick: (bg) => { if (saveQc(bg) < 0) return false; const fresh = Store.find('inventory', prd.id) || prd, r = this.moveToFg(fresh); UI.toast(r.pass ? r.pass + ' unit' + (r.pass === 1 ? '' : 's') + ' moved to the finished goods' + (r.fail ? ', ' + r.fail + ' rejected' : '') + '. They can be invoiced now.' : r.fail ? r.fail + ' rejected; none passed' : 'No unit has its QC Check at Passed', 5000, r.pass ? 'ok' : ''); if (done) done(); } }] : []) });
      const all = (v) => $$('#puRows [data-chk]', bg).forEach(s => { s.value = v; });
      if ($('#puPass', bg)) { $('#puPass', bg).onclick = () => all('Passed'); $('#puPend', bg).onclick = () => all('Pending'); }
      $$('a.nolink', bg).forEach(a => a.addEventListener('click', () => bg.remove()));
      $$('[data-nu-edit]', bg).forEach(b => b.onclick = () => { bg.remove(); this.editUnit(prd, +b.dataset.nuEdit, () => { if (done) done(); this.unitsDialog(Store.find('inventory', prd.id) || prd, done); }); });
      return bg;
    },
    // The buttons of the two tabs (Inv.screen calls it with the view, the route's parameters and "show this tab again")
    wireProduction(root, p, again) {
      const prd = (id) => Store.find('inventory', id);
      this.wireNumbers(root, again);
      if ($('#spAdd', root)) $('#spAdd', root).onclick = () => this.editSpare(null, again);
      if ($('#spBuy', root)) $('#spBuy', root).onclick = () => App.go('purchases');
      this.wireGroups(root, again);
      if ($('#spXls', root)) $('#spXls', root).onclick = () => { const st = new Map(this.stock(null).map(r => [key(r.name), r])), list = Array.from(this.spareNames().entries()).map(([k, n]) => Object.assign({ name: n }, st.get(k) || {})).sort((a, b) => a.name.localeCompare(b.name)), gm = this.groupMap(list.map(r => r.name)), g = (r) => gm.get(key(r.name)) || '';
        list.sort((a, b) => (g(a) ? 0 : 1) - (g(b) ? 0 : 1) || g(a).localeCompare(g(b)));
        UI.xls('Spares', ['Group', 'Spare', 'In hand', 'Unit', 'Reorder level', 'Last rate', 'Value'], list.map(r => [g(r), r.name, r.onHand || 0, r.uqc || '', num(this.attr(r.name).minStock) || '', r.lastRate || '', r.value || 0])); };
      $$('[data-sp-edit]', root).forEach(b => b.onclick = () => this.editSpare(b.dataset.spEdit, again));
      $$('[data-sp-rm]', root).forEach(b => b.onclick = () => { this.setAttr(b.dataset.spRm, { spare: false }); UI.toast(b.dataset.spRm + ' is no longer listed as a spare'); again(); });
      if ($('#prNew', root)) $('#prNew', root).onclick = () => this.editRun(again);
      if ($('#prQc', root)) $('#prQc', root).onclick = () => { const q = this.qc(can()); if (q) App.go('objects', { obj: q.obj.id }); else UI.toast('There is no QC object yet: it is made when the first units are sent to QC', 5000); };
      if ($('#prFg', root)) $('#prFg', root).onclick = () => { const us = this.units().filter(u => u.stage === 'fg'); if (!us.length) { UI.toast('Nothing in the finished goods yet'); return; } const extra = xHeads(us); this.unitsXls('Finished_Goods_' + U.stamp(), 'FINISHED GOODS', ['S.No', 'Chassis No', 'Product', 'Batch', 'Model', 'Battery No', 'Motor No', 'Date'].concat(extra), us.map((u, i) => [i + 1, u.c, u.item, u.batch, u.model || '', u.battery || '', u.motor || '', u.date || ''].concat(xVals(u, extra)))); };
      $$('[data-pr-units]', root).forEach(b => b.onclick = () => this.unitsDialog(prd(b.dataset.prUnits), again));
      $$('[data-pr-qc]', root).forEach(b => b.onclick = () => { const d = prd(b.dataset.prQc), n = this.sendToQc(d); if (n) { UI.toast(n + ' unit' + (n === 1 ? '' : 's') + ' of ' + d.no + ' sent to QC. Set the QC Check under Units & QC.', 5000, 'ok'); again(); } });
      $$('[data-pr-fg]', root).forEach(b => b.onclick = () => { const d = prd(b.dataset.prFg), r = this.moveToFg(d); UI.toast(r.pass ? r.pass + ' unit' + (r.pass === 1 ? '' : 's') + ' moved to the finished goods' + (r.fail ? ', ' + r.fail + ' rejected' : '') : 'No unit has its QC Check at Passed', 5000, r.pass ? 'ok' : ''); again(); });
      if ($('#prMkRoles', root)) $('#prMkRoles', root).onclick = () => { const n = Companies.addFactoryRoles(); if (n < 0) return; UI.toast(n ? 'The roles are made: give them to the members under Users & Roles' : 'The roles are there already', 4500, 'ok'); App.refreshNav(); App.refresh(); };
      if ($('#prUsers', root)) $('#prUsers', root).onclick = () => App.go('settings', { tab: 'users' });
      $$('[data-pr-xls]', root).forEach(b => b.onclick = () => { const d = prd(b.dataset.prXls); this.unitsXls(d.batch || d.no, d.batch || d.no, this.unitHeads(d.units || []), this.unitRows(d.units || [])); });
      $$('[data-pr-del]', root).forEach(b => b.onclick = () => this.deleteRun(prd(b.dataset.prDel), again));
    }
  });
})(window);
