/* BlitzBook web portal - Report Builder (Records > Report Builder, and the Reports tile).

   A report of one's own on any field of the books. Choose what to report on (sales invoices, their items, purchases,
   their items, delivery challans, credit and debit notes, expenses, receipts / payments / journal entries, customers,
   suppliers, items, employees, or one of the company's own objects), then:
     Columns   any field of the record: the standard ones, the company's custom fields (customfields.js), the fields
               of the records it links to, through a lookup field or a link that is always there ({Customer.State} on
               an invoice, {Invoice.Customer.GSTIN} on an invoice item), and every field as it is stored
               ({@other.orderNo}). A column can also be a formula over them: {Grand Total} - {Freight}.
     Period    the dates of the report, on any date field
     Filters   field, comparison, value; all of them or any of them
     Group     by one field or two, dates by day, month, quarter or year, with the count and the numbers added up
               (or averaged, lowest, highest), as a summary or with the lines under each heading
     Sort      by any field
   The result is shown, printed (PDF), and exported to Excel and CSV. A report is saved with the books for everybody
   in the company: a record of the 'cobj' list with obj '@report' (objects.js), so it syncs like any other record.

   A field is named as in a formula (CF.compute(...).get(name)), so whatever a formula can read a report can show. */
(function (global) {
  'use strict';
  const { esc, num } = U;
  const CF = global.CustomFields;
  const REPORT = '@report', COL = 'cobj', SHOW_MAX = 500, DAY = 86400000;
  const lower = (v) => String(v == null ? '' : v).trim().toLowerCase();
  const SOURCES = [
    { key: 'invoice', t: 'Sales invoices', gate: 'sales', date: 'Date', cols: ['Invoice No', 'Date', 'Buyer Name', 'Taxable Value', 'Tax', 'Grand Total'] },
    { key: 'invoiceLine', t: 'Sales invoice items', gate: 'sales', date: 'Invoice.Date', cols: ['Invoice.Invoice No', 'Invoice.Date', 'Invoice.Buyer Name', 'Item', 'Qty', 'Rate', 'Taxable Value'] },
    { key: 'challan', t: 'Delivery challans', gate: 'challans', date: 'Date', cols: ['Challan No', 'Date', 'Buyer Name', 'Total Qty', 'Invoice No'] },
    { key: 'purchase', t: 'Purchases & quotations', gate: 'purchases', date: 'Date', cols: ['Bill No', 'Kind', 'Date', 'Supplier', 'Taxable Value', 'Tax', 'Total'] },
    { key: 'purchaseLine', t: 'Purchase items', gate: 'purchases', date: 'Purchase.Date', cols: ['Purchase.Bill No', 'Purchase.Date', 'Purchase.Supplier', 'Item', 'Qty', 'Rate', 'Taxable Value'] },
    { key: 'note', t: 'Credit & debit notes', gate: 'notes', date: 'Date', cols: ['Note No', 'Kind', 'Date', 'Party', 'Against', 'Total'] },
    { key: 'expense', t: 'Expenses', gate: 'expenses', date: 'Date', cols: ['Expense No', 'Date', 'Category', 'Description', 'Paid By', 'Amount'] },
    { key: 'journal', t: 'Receipts, payments & journal', gate: 'journal', date: 'Date', cols: ['Voucher No', 'Kind', 'Date', 'Party', 'Narration', 'Amount'] },
    { key: 'customer', t: 'Customers', gate: 'contacts', cols: ['Name', 'Phone', 'GSTIN', 'State'] },
    { key: 'supplier', t: 'Suppliers', gate: 'contacts', cols: ['Name', 'Phone', 'GSTIN', 'State'] },
    { key: 'item', t: 'Items', gate: 'items', cols: ['Name', 'Code', 'HSN', 'GST Rate', 'Rate', 'Category'] },
    { key: 'employee', t: 'Employees', gate: 'employees', cols: ['Name', 'Code', 'Designation', 'Department', 'Joined'] }
  ];
  const PERIODS = [['all', 'All dates'], ['today', 'Today'], ['month', 'This month'], ['lastMonth', 'Last month'], ['quarter', 'This quarter'], ['fy', 'This financial year'], ['lastFy', 'Last financial year'], ['custom', 'Between two dates']];
  const OPS = [['eq', 'is'], ['ne', 'is not'], ['has', 'contains'], ['hasnt', 'does not contain'], ['starts', 'starts with'], ['gt', 'is more than'], ['ge', 'is at least'], ['lt', 'is less than'], ['le', 'is at most'], ['blank', 'is blank'], ['filled', 'is not blank']];
  const AGGS = [['sum', 'Added up (sum)'], ['avg', 'Average'], ['min', 'Lowest'], ['max', 'Highest']];
  const BUCKETS = [['day', 'Day'], ['month', 'Month'], ['quarter', 'Quarter'], ['year', 'Year']];
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  // Reports to start from: what most businesses ask of their books first
  const STARTERS = [
    { name: 'Sales by customer', source: 'invoice', cols: [{ f: 'Invoice No' }, { f: 'Date' }, { f: 'Taxable Value' }, { f: 'Tax' }, { f: 'Grand Total' }], group: 'Buyer Name', detail: false, period: { kind: 'fy' } },
    { name: 'Sales by state', source: 'invoice', cols: [{ f: 'Taxable Value' }, { f: 'Tax' }, { f: 'Grand Total' }], group: 'Buyer State', detail: false, period: { kind: 'fy' } },
    { name: 'Sales month by month', source: 'invoice', cols: [{ f: 'Taxable Value' }, { f: 'Tax' }, { f: 'Grand Total' }], group: 'Date', bucket: 'month', detail: false, period: { kind: 'fy' } },
    { name: 'Item-wise sales', source: 'invoiceLine', cols: [{ f: 'Qty' }, { f: 'Taxable Value' }, { f: 'Tax' }, { f: 'Amount' }], group: 'Item', detail: false, period: { kind: 'fy' } },
    { name: 'Item-wise sales by customer', source: 'invoiceLine', cols: [{ f: 'Qty' }, { f: 'Taxable Value' }], group: 'Invoice.Buyer Name', group2: 'Item', detail: false, period: { kind: 'fy' } },
    { name: 'Purchases by supplier', source: 'purchase', cols: [{ f: 'Bill No' }, { f: 'Date' }, { f: 'Taxable Value' }, { f: 'Tax' }, { f: 'Total' }], group: 'Supplier', detail: false, period: { kind: 'fy' } },
    { name: 'Expenses by category', source: 'expense', cols: [{ f: 'Amount' }], group: 'Category', detail: false, period: { kind: 'fy' } },
    { name: 'Customers by state', source: 'customer', cols: [{ f: 'Name' }, { f: 'Phone' }, { f: 'GSTIN' }], group: 'State', detail: true }
  ];

  const pretty = (s) => String(s).replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_\-]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/^./, c => c.toUpperCase());
  // The heading of a field: 'Customer.State' -> 'Customer State', '@other.orderNo' -> 'Other Order No'
  const labelOf = (name) => String(name).split('.').map(p => p[0] === '@' ? pretty(p.slice(1)) : !p.includes(' ') && (/^[a-z]/.test(p) || /[a-z][A-Z]/.test(p)) ? pretty(p) : p.trim()).join(' ');
  // A field in a list of fields: its own name, without the link it is reached through (the list's heading says that)
  const shortOf = (f) => { if (!f.group) return f.name; if (f.group === 'As stored') return labelOf(f.name); const pre = f.group.replace(/ > /g, '.') + '.'; return f.name.startsWith(pre) ? f.name.slice(pre.length) : f.name; };
  const dateOf = (v) => typeof v === 'string' && /^\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{4}$|^\d{4}-\d{2}-\d{2}$/.test(v.trim()) ? CF.dateOf(v) : null;
  const isNum = (v) => typeof v === 'number' && isFinite(v);
  const fmtNum = (v) => Number.isInteger(v) && Math.abs(v) < 1e15 ? String(v) : U.indianNumber(v);
  // (dec: the column is one of amounts, shown with two decimals whatever the figure)
  const show = (v, dec) => v == null ? '' : typeof v === 'boolean' ? (v ? 'Yes' : 'No') : isNum(v) ? (dec ? U.indianNumber(v) : fmtNum(v)) : String(v);
  const MONEY = /value|total|amount|tax|gst|cgst|sgst|igst|tds|basic|price|cost|margin|outstanding|received|payable/i;
  // Two values in order: numbers as numbers, dates as dates, the rest as text without regard to case
  function cmp(a, b) {
    const ea = a == null || a === '', eb = b == null || b === ''; if (ea || eb) return ea && eb ? 0 : ea ? -1 : 1;
    const na = isNum(a) ? a : typeof a === 'string' && a.trim() !== '' && isFinite(+a.replace(/,/g, '')) ? +a.replace(/,/g, '') : NaN, nb = isNum(b) ? b : typeof b === 'string' && b.trim() !== '' && isFinite(+b.replace(/,/g, '')) ? +b.replace(/,/g, '') : NaN;
    if (!isNaN(na) && !isNaN(nb)) return na - nb;
    const da = dateOf(a), db = dateOf(b); if (da && db) return da - db;
    return String(typeof a === 'boolean' ? (a ? 'Yes' : 'No') : a).localeCompare(String(typeof b === 'boolean' ? (b ? 'Yes' : 'No') : b), undefined, { numeric: true, sensitivity: 'base' });
  }
  function test(v, op, want) {
    const blank = v == null || v === '' || v === false;
    if (op === 'blank') return blank; if (op === 'filled') return !blank;
    const s = lower(typeof v === 'boolean' ? (v ? 'yes' : 'no') : v), w = lower(want);
    switch (op) {
      case 'has': return s.includes(w); case 'hasnt': return !s.includes(w); case 'starts': return s.startsWith(w);
      case 'eq': return cmp(v, want) === 0 && (blank === (w === '')); case 'ne': return !(cmp(v, want) === 0 && (blank === (w === '')));
      case 'gt': return !blank && cmp(v, want) > 0; case 'ge': return !blank && cmp(v, want) >= 0; case 'lt': return !blank && cmp(v, want) < 0; case 'le': return !blank && cmp(v, want) <= 0;
    }
    return true;
  }
  function periodOf(p) {
    p = p || {}; const n = new Date(), d0 = (y, m, d) => new Date(y, m, d).getTime();
    switch (p.kind) {
      case 'today': return [d0(n.getFullYear(), n.getMonth(), n.getDate()), d0(n.getFullYear(), n.getMonth(), n.getDate() + 1)];
      case 'month': return [d0(n.getFullYear(), n.getMonth(), 1), d0(n.getFullYear(), n.getMonth() + 1, 1)];
      case 'lastMonth': return [d0(n.getFullYear(), n.getMonth() - 1, 1), d0(n.getFullYear(), n.getMonth(), 1)];
      case 'quarter': { const q = Math.floor(n.getMonth() / 3) * 3; return [d0(n.getFullYear(), q, 1), d0(n.getFullYear(), q + 3, 1)]; }
      case 'fy': { const y = U.fyFirstYear(n); return [U.fyStartDate(y).getTime(), U.fyEndDate(y).getTime() + DAY]; }
      case 'lastFy': { const y = U.fyFirstYear(n) - 1; return [U.fyStartDate(y).getTime(), U.fyEndDate(y).getTime() + DAY]; }
      case 'custom': { const a = CF.dateOf(p.from), b = CF.dateOf(p.to); return [a ? a.getTime() : -Infinity, b ? b.getTime() + DAY : Infinity]; }
    }
    return null;
  }
  const bucketOf = (v, how) => { const d = dateOf(v); if (!d || !how || how === 'day') return v; if (how === 'year') return String(d.getFullYear()); if (how === 'quarter') return 'Q' + (Math.floor(d.getMonth() / 3) + 1) + ' ' + d.getFullYear(); return MONTHS[d.getMonth()] + ' ' + d.getFullYear(); };
  const bucketKey = (v, how) => { const d = dateOf(v); if (!d) return null; return how === 'year' ? d.getFullYear() * 10000 : how === 'quarter' ? d.getFullYear() * 10000 + Math.floor(d.getMonth() / 3) * 300 : how === 'month' ? d.getFullYear() * 10000 + d.getMonth() * 100 : d.getTime(); };

  const B = {
    SOURCES, STARTERS, cmp, test, labelOf,
    def: null, id: null,
    sources() { return SOURCES.concat(CF.objects().map(o => ({ key: CF.OBJ + o.id, t: o.plural || o.name, gate: 'objects', cols: ['Name'].concat(CF.of(CF.OBJ + o.id).slice(0, 5).map(f => f.label)) }))).filter(s => !global.Companies || Companies.mayOpen(s.gate)); },
    source(key) { return this.sources().find(s => s.key === key) || null; },
    saved() { return Store.list(COL).filter(r => r && r.obj === REPORT).sort((a, b) => String(a.name).localeCompare(String(b.name))); },
    mayWrite() { return !global.Companies || Companies.mayWrite(COL); },
    blank(source) { const s = this.source(source) || this.sources()[0]; return { name: '', source: s ? s.key : 'invoice', cols: s ? s.cols.map(f => ({ f })) : [], filters: [], match: 'all', period: { kind: s && s.date ? 'month' : 'all', field: s && s.date || '' }, group: '', group2: '', bucket: 'month', agg: 'sum', detail: true, sort: '', desc: false }; },
    norm(d) { const b = this.blank(d && d.source); d = Object.assign(b, JSON.parse(JSON.stringify(d || {}))); d.cols = (Array.isArray(d.cols) ? d.cols : []).filter(c => c && (c.f || c.x)); d.filters = (Array.isArray(d.filters) ? d.filters : []).filter(f => f && f.f); d.period = Object.assign({ kind: 'all', field: (this.source(d.source) || {}).date || '' }, d.period || {}); if (!d.period.field) d.period.field = (this.source(d.source) || {}).date || ''; return d; },

    // The fields as they are stored on the records of a kind ('@a.b'), found by looking at the records themselves
    rawNames(source) {
      const seen = new Set(), list = CF.records(source), from = Math.max(0, list.length - 300);
      const walk = (o, path, depth) => { Object.keys(o).forEach(k => { const v = o[k], p = path ? path + '.' + k : k;
        if (/pwd|password|token|secret|signature|logo/i.test(k) || v == null || typeof v === 'function') return;
        if (Array.isArray(v)) { if (v.length && v.every(x => x == null || typeof x !== 'object')) seen.add(p); return; }
        if (typeof v === 'object') { if (depth < 2) walk(v, p, depth + 1); return; }
        if (typeof v === 'string' && v.length > 400) return;
        seen.add(p); }); };
      for (let i = from; i < list.length; i++) { const r = list[i].raw || list[i]; if (r && typeof r === 'object') walk(r, '', 0); }
      return Array.from(seen).sort().map(p => ({ name: '@' + p, group: 'As stored' }));
    },
    fields(source) { return CF.fieldNames(source).concat(this.rawNames(source)); },
    colLabel(c) { return c.t || (c.x ? 'Formula' : labelOf(c.f)); },

    /* Works a report out: { headers, right: [column is a number], lines: [{kind: 'row' | 'group' | 'sub' | 'total', cells, label}],
       count, total (records of the kind), error } */
    run(def) {
      def = this.norm(def);
      const src = this.source(def.source); if (!src) return { headers: [], right: [], lines: [], count: 0, total: 0, error: 'Your role does not open this part of the books' };
      const recs = CF.records(def.source), out = { headers: [], right: [], lines: [], count: 0, total: recs.length, error: '' };
      const cols = def.cols.map(c => { if (!c.x) return c; try { return Object.assign({}, c, { tree: CF.parse(c.x) }); } catch (e) { out.error = this.colLabel(c) + ': ' + e.message; return Object.assign({}, c, { bad: true }); } });
      const span = def.period.field ? periodOf(def.period) : null;
      const get = (ctx, name) => { try { return ctx.get(name); } catch (e) { return ''; } };
      const rows = [];
      recs.forEach(rec => {
        const ctx = CF.compute(def.source, rec, true);
        if (span) { const d = dateOf(get(ctx, def.period.field)); if (!d || d.getTime() < span[0] || d.getTime() >= span[1]) return; }
        if (def.filters.length) { const hits = def.filters.map(f => test(get(ctx, f.f), f.op || 'eq', f.v)); if (def.match === 'any' ? !hits.some(Boolean) : !hits.every(Boolean)) return; }
        const vals = cols.map(c => { if (c.bad) return ''; if (!c.x) return get(ctx, c.f); try { const v = CF.evaluate(c.tree, (n) => ctx.get(n)); return isNum(v) ? Math.round(v * 1e6) / 1e6 : v; } catch (e) { if (!out.error) out.error = this.colLabel(c) + ': ' + e.message; return ''; } });
        rows.push({ vals, g1: def.group ? get(ctx, def.group) : '', g2: def.group && def.group2 ? get(ctx, def.group2) : '', s: def.sort ? get(ctx, def.sort) : null });
      });
      out.count = rows.length;
      if (def.sort) rows.sort((a, b) => (def.desc ? -1 : 1) * cmp(a.s, b.s));
      // A column is a number when every value in it is one; such a column is added up (rates and serial numbers are not)
      const numeric = cols.map((c, i) => rows.some(r => isNum(r.vals[i])) && rows.every(r => isNum(r.vals[i]) || r.vals[i] === '' || r.vals[i] == null));
      const sums = cols.map((c, i) => numeric[i] && !(def.agg === 'sum' && /(^|[ .])(rate|gst rate|line no|tds rate|decimals)$|%$/i.test(c.t || c.f || '')));
      const agg = (list, i) => { const v = list.map(r => r.vals[i]).filter(isNum); if (!v.length) return ''; const s = v.reduce((a, b) => a + b, 0); return U.round2(def.agg === 'avg' ? s / v.length : def.agg === 'min' ? Math.min.apply(null, v) : def.agg === 'max' ? Math.max.apply(null, v) : s); };
      const aggName = def.agg === 'avg' ? 'Average' : def.agg === 'min' ? 'Lowest' : def.agg === 'max' ? 'Highest' : 'Total';
      const totalsOf = (list) => cols.map((c, i) => sums[i] ? agg(list, i) : '');
      if (!def.group) {
        out.headers = cols.map(c => this.colLabel(c)); out.right = numeric;
        rows.forEach(r => out.lines.push({ kind: 'row', cells: r.vals }));
        if (rows.length && sums.some(Boolean)) { const t = totalsOf(rows); if (!sums[0]) t[0] = aggName; out.lines.push({ kind: 'total', cells: t, label: aggName }); }
        return out;
      }
      // Grouped: the groups in the order of their name (dates in the order of time), each with its count and its numbers
      const keyOf = (v) => { const b = bucketOf(v, def.bucket); return b == null || b === '' ? '(blank)' : typeof b === 'boolean' ? (b ? 'Yes' : 'No') : b; };
      const groupBy = (list, pick) => { const m = new Map(); list.forEach(r => { const raw = pick(r), name = keyOf(raw), k = lower(name), g = m.get(k) || { name, order: bucketKey(raw, def.bucket), rows: [] }; g.rows.push(r); m.set(k, g); }); return Array.from(m.values()).sort((a, b) => a.order != null && b.order != null ? a.order - b.order : cmp(a.name, b.name)); };
      const groups = groupBy(rows, r => r.g1), two = !!def.group2, gl = labelOf(def.group), gl2 = two ? labelOf(def.group2) : '';
      if (def.detail) {
        out.headers = cols.map(c => this.colLabel(c)); out.right = numeric;
        const put = (g, label, depth) => { out.lines.push({ kind: 'group', label: label + ': ' + show(g.name) + ' (' + g.rows.length + ')', depth, cells: [] });
          if (two && depth === 0) groupBy(g.rows, r => r.g2).forEach(h => put(h, gl2, 1)); else g.rows.forEach(r => out.lines.push({ kind: 'row', cells: r.vals }));
          if (sums.some(Boolean)) { const t = totalsOf(g.rows); if (!sums[0]) t[0] = aggName + ' ' + show(g.name); out.lines.push({ kind: 'sub', cells: t, label: aggName + ' ' + show(g.name) }); } };
        groups.forEach(g => put(g, gl, 0));
      } else {
        const idx = cols.map((c, i) => i).filter(i => sums[i]);
        out.headers = [gl].concat(two ? [gl2] : [], ['Count'], idx.map(i => this.colLabel(cols[i]))); out.right = [false].concat(two ? [false] : [], [true], idx.map(() => true));
        groups.forEach(g => { if (two) { groupBy(g.rows, r => r.g2).forEach(h => out.lines.push({ kind: 'row', cells: [g.name, h.name, h.rows.length].concat(idx.map(i => agg(h.rows, i))) })); out.lines.push({ kind: 'sub', cells: [aggName + ' ' + show(g.name), '', g.rows.length].concat(idx.map(i => agg(g.rows, i))) }); }
          else out.lines.push({ kind: 'row', cells: [g.name, g.rows.length].concat(idx.map(i => agg(g.rows, i))) }); });
        if (rows.length) out.lines.push({ kind: 'total', cells: [aggName].concat(two ? [''] : [], [rows.length], idx.map(i => agg(rows, i))) });
        return out;
      }
      if (rows.length && sums.some(Boolean)) { const t = totalsOf(rows); if (!sums[0]) t[0] = 'Grand ' + aggName.toLowerCase(); out.lines.push({ kind: 'total', cells: t, label: 'Grand ' + aggName.toLowerCase() }); }
      return out;
    },
    // Which columns are amounts: named like one (and not a rate or a count), or holding a figure with paise
    decimals(res) { return res.headers.map((h, i) => res.right[i] && ((MONEY.test(h) && !/rate|count|qty|%/i.test(h)) || res.lines.some(l => l.kind !== 'group' && isNum(l.cells[i]) && !Number.isInteger(l.cells[i])))); },
    // The result as plain rows for Excel, CSV and the PDF (a group heading is a row of its own)
    flat(res) { const dec = res.dec || this.decimals(res); return res.lines.map(l => l.kind === 'group' ? [l.label].concat(res.headers.slice(1).map(() => '')) : res.headers.map((h, i) => show(l.cells[i], dec[i]))); },
    subtitle(def) {
      const s = this.source(def.source), p = def.period || {}, span = p.field && periodOf(p), d = (ms) => { const x = new Date(ms); return U.pad(x.getDate()) + '/' + U.pad(x.getMonth() + 1) + '/' + x.getFullYear(); };
      return (s ? s.t : '') + (span && isFinite(span[0]) && isFinite(span[1]) ? '   ·   ' + labelOf(p.field) + ' ' + d(span[0]) + ' to ' + d(span[1] - DAY) : '') + (def.filters.length ? '   ·   ' + def.filters.map(f => labelOf(f.f) + ' ' + (OPS.find(o => o[0] === (f.op || 'eq')) || ['', ''])[1] + (['blank', 'filled'].includes(f.op) ? '' : ' ' + f.v)).join(def.match === 'any' ? ' or ' : ' and ') : '');
    },

    // ------------------------------------------------------------ the screen
    open(p) {
      p = p || {};
      if (p.id) { const r = Store.find(COL, p.id); if (r && r.obj === REPORT) { this.id = r.id; this.def = this.norm(Object.assign({}, r.def, { name: r.name })); } }
      else if (p.fresh || !this.def || !this.source(this.def.source)) { this.id = null; this.def = this.blank(p.source); }
      if (App.current && App.current.route === 'builder') App.current.params = this.id ? { id: this.id } : {};
      this.draw();
    },
    fieldSelect(id, fields, value, blankText) {
      const groups = new Map(); fields.forEach(f => { const g = f.group || 'Fields'; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(f); });
      const known = !value || fields.some(f => f.name === value);
      return '<select id="' + id + '">' + (blankText != null ? '<option value="">' + esc(blankText) + '</option>' : '') + (known ? '' : '<option value="' + esc(value) + '" selected>' + esc(labelOf(value)) + '</option>') +
        Array.from(groups.entries()).map(([g, l]) => '<optgroup label="' + esc(g) + '">' + l.map(f => '<option value="' + esc(f.name) + '"' + (f.name === value ? ' selected' : '') + '>' + esc(shortOf(f)) + '</option>').join('') + '</optgroup>').join('') + '</select>';
    },
    draw() {
      const def = this.def, srcs = this.sources(), src = this.source(def.source), saved = this.saved(), can = this.mayWrite();
      if (!srcs.length) { App.wireBack(App.view(App.header('Report Builder') + '<div class="card white"><div class="bd"><div class="empty">Your role in this company opens no part of the books to report on.</div></div></div>')); return; }
      const fields = this.fields(def.source), res = this.run(def); res.dec = this.decimals(res);
      const dateFields = fields.filter(f => /(^|[ .])(date|joined|left|created on|changed on|.*date)$/i.test(f.name) || /date/i.test(f.name));
      const chips = def.cols.map((c, i) => '<span class="pill" style="display:inline-flex;align-items:center;gap:4px;margin:0 6px 6px 0;padding:4px 6px 4px 10px" title="' + esc(c.x ? '= ' + c.x : c.f) + '">' + (c.x ? '<i>ƒ</i> ' : '') + esc(this.colLabel(c)) +
        (i > 0 ? '<button type="button" class="btn sm outline" data-cl="' + i + '" style="padding:0 6px;min-height:0" aria-label="Move left">‹</button>' : '') + (i < def.cols.length - 1 ? '<button type="button" class="btn sm outline" data-cr="' + i + '" style="padding:0 6px;min-height:0" aria-label="Move right">›</button>' : '') +
        '<button type="button" class="btn sm outline" data-ce="' + i + '" style="padding:0 6px;min-height:0" aria-label="Rename">✎</button><button type="button" class="btn sm outline" data-cx="' + i + '" style="padding:0 6px;min-height:0" aria-label="Remove">×</button></span>').join('');
      const filters = def.filters.map((f, i) => '<div class="grid3" style="align-items:end;margin-bottom:6px"><div class="field" style="margin:0">' + this.fieldSelect('bfF' + i, fields, f.f) + '</div><div class="field" style="margin:0">' + UI.select('bfO' + i, OPS, f.op || 'eq') + '</div>' +
        '<div style="display:flex;gap:6px;align-items:center">' + (['blank', 'filled'].includes(f.op) ? '<span style="flex:1"></span>' : '<input id="bfV' + i + '" value="' + esc(f.v == null ? '' : f.v) + '" placeholder="value" style="flex:1;min-width:0;width:auto">') + '<button type="button" class="btn sm outline" data-fx="' + i + '" aria-label="Remove filter" title="Remove filter" style="flex:none;width:auto">×</button></div></div>').join('');
      const shown = res.lines.slice(0, SHOW_MAX);
      const table = !res.headers.length ? '<div class="empty">Add a column to see the report.</div>' : !res.lines.length ? '<div class="empty">Nothing in the books matches this report' + (def.period.field && def.period.kind !== 'all' ? ' in the period chosen' : '') + '.</div>' :
        '<table class="list' + (def.group && def.detail ? '' : ' cards') + '"><thead><tr>' + res.headers.map((h, i) => '<th class="' + (res.right[i] ? 'num' : '') + '">' + esc(h) + '</th>').join('') + '</tr></thead><tbody>' +
        shown.map(l => l.kind === 'group' ? '<tr><td colspan="' + res.headers.length + '" style="font-weight:700;background:rgba(99,102,241,.08);' + (l.depth ? 'padding-left:22px' : '') + '">' + esc(l.label) + '</td></tr>'
          : '<tr' + (l.kind === 'row' ? '' : ' style="font-weight:700' + (l.kind === 'total' ? ';border-top:2px solid currentColor' : '') + '"') + '>' + res.headers.map((h, i) => { const v = l.cells[i], first = i === 0 && l.kind === 'row' && typeof v === 'string' && /^[A-Z]{1,6}[-\/]/.test(v) && U.noExists(v); return '<td class="' + (res.right[i] ? 'num' : '') + '" data-l="' + esc(h) + '">' + (first ? U.noLink(v) : esc(show(v, res.dec[i]))) + '</td>'; }).join('') + '</tr>').join('') + '</tbody></table>' +
        (res.lines.length > SHOW_MAX ? '<div class="hint" style="padding:8px">The first ' + SHOW_MAX + ' lines are shown; Excel, CSV and the PDF carry all ' + res.lines.length + '.</div>' : '');
      const root = App.view(App.header('Report Builder', '<div class="btnrow" style="margin:0"><button class="btn sm outline" id="bOpen">Open…' + (saved.length ? ' (' + saved.length + ')' : '') + '</button><button class="btn sm outline" id="bNew">New</button>' + (can ? '<button class="btn sm" id="bSave">Save</button>' : '') + (can && this.id ? '<button class="btn sm outline" id="bDel">Delete</button>' : '') +
          '<button class="btn sm green" id="bXls">Export Excel</button><button class="btn sm blue" id="bPdf">PDF</button><button class="btn sm outline" id="bCsv">CSV</button></div>') +
        '<div class="card white"><div class="hd">1 · What to report on</div><div class="bd"><div class="grid3">' + UI.field('Report on', UI.select('bSrc', srcs.map(s => [s.key, s.t]), def.source)) + UI.field('Name of the report', UI.input('bName', def.name, { placeholder: 'e.g. Sales by state' })) +
          (dateFields.length ? UI.field('Period', UI.select('bPer', PERIODS, def.period.kind)) : '') + '</div>' +
          (dateFields.length && def.period.kind !== 'all' ? '<div class="grid3" style="margin-top:10px">' + UI.field('On the date', this.fieldSelect('bPerF', dateFields, def.period.field)) + (def.period.kind === 'custom' ? UI.field('From', UI.dateInput('bFrom', def.period.from)) + UI.field('To', UI.dateInput('bTo', def.period.to)) : '') + '</div>' : '') + '</div></div>' +
        '<div class="card white"><div class="hd">2 · Columns</div><div class="bd"><div data-asis>' + (chips || '<span class="hint">No columns yet.</span>') + '</div><div class="btnrow"><button class="btn sm green" id="bAdd">+ Add fields</button><button class="btn sm outline" id="bFx">+ Formula column</button></div>' +
          '<div class="hint">Any field of ' + esc(src ? src.t.toLowerCase() : 'the record') + ', your custom fields and the fields of the records they link to (' + esc(CF.links(def.source).map(l => l.name).join(', ') || 'add a lookup field under Settings > Custom Fields to link records') + ').</div></div></div>' +
        '<div class="card white"><div class="hd">3 · Filters</div><div class="bd">' + (def.filters.length > 1 ? '<div class="field" style="max-width:260px">' + UI.select('bMatch', [['all', 'Every filter must hold'], ['any', 'Any one filter is enough']], def.match) + '</div>' : '') + filters + '<div class="btnrow"><button class="btn sm outline" id="bFAdd">+ Add filter</button></div></div></div>' +
        '<div class="card white"><div class="hd">4 · Group and sort</div><div class="bd"><div class="grid3">' + UI.field('Group by', this.fieldSelect('bG1', fields, def.group, 'No grouping')) + (def.group ? UI.field('Then by', this.fieldSelect('bG2', fields, def.group2, '—')) + UI.field('Numbers are', UI.select('bAgg', AGGS, def.agg)) : '') + '</div>' +
          (def.group ? '<div class="grid3" style="margin-top:10px">' + UI.field('Dates are grouped by', UI.select('bBkt', BUCKETS, def.bucket)) + '<div class="field"><label>&nbsp;</label>' + UI.check('bDet', 'Show the lines under each group', def.detail) + '</div></div>' : '') +
          '<div class="grid3" style="margin-top:10px">' + UI.field('Sort by', this.fieldSelect('bSort', fields, def.sort, 'As entered')) + (def.sort ? UI.field('Order', UI.select('bDesc', [['0', 'A to Z, smallest or oldest first'], ['1', 'Z to A, largest or latest first']], def.desc ? '1' : '0')) : '') + '</div></div></div>' +
        '<div class="card white"><div class="bd"><div class="kv">' + kv('Report', esc(def.name || 'Not saved yet')) + kv('Records', res.count + ' of ' + res.total) + (res.error ? kv('Check', '<span class="red">' + esc(res.error) + '</span>') : '') + '</div></div></div>' +
        '<div class="tablewrap" id="bResult">' + table + '</div>');
      App.wireBack(root);
      const again = () => this.draw();
      const on = (id, ev, fn) => { const el = $('#' + id, root); if (el) el.addEventListener(ev, () => { fn(el); again(); }); };
      on('bSrc', 'change', (el) => { const name = def.name; this.def = this.blank(el.value); this.def.name = name; this.id = null; });
      on('bName', 'change', (el) => { def.name = el.value.trim(); });
      on('bPer', 'change', (el) => { def.period.kind = el.value; });
      on('bPerF', 'change', (el) => { def.period.field = el.value; });
      on('bFrom', 'change', (el) => { def.period.from = U.fromIso(el.value); });
      on('bTo', 'change', (el) => { def.period.to = U.fromIso(el.value); });
      on('bMatch', 'change', (el) => { def.match = el.value; });
      on('bG1', 'change', (el) => { def.group = el.value; if (!el.value) def.group2 = ''; });
      on('bG2', 'change', (el) => { def.group2 = el.value; });
      on('bAgg', 'change', (el) => { def.agg = el.value; });
      on('bBkt', 'change', (el) => { def.bucket = el.value; });
      on('bDet', 'change', (el) => { def.detail = el.checked; });
      on('bSort', 'change', (el) => { def.sort = el.value; });
      on('bDesc', 'change', (el) => { def.desc = el.value === '1'; });
      def.filters.forEach((f, i) => { on('bfF' + i, 'change', (el) => { f.f = el.value; }); on('bfO' + i, 'change', (el) => { f.op = el.value; }); on('bfV' + i, 'change', (el) => { f.v = el.value; }); });
      const click = (sel, fn) => $$(sel, root).forEach(b => b.onclick = () => { fn(b); again(); });
      click('[data-fx]', (b) => def.filters.splice(+b.dataset.fx, 1));
      click('[data-cx]', (b) => def.cols.splice(+b.dataset.cx, 1));
      click('[data-cl]', (b) => { const i = +b.dataset.cl; def.cols.splice(i - 1, 0, def.cols.splice(i, 1)[0]); });
      click('[data-cr]', (b) => { const i = +b.dataset.cr; def.cols.splice(i + 1, 0, def.cols.splice(i, 1)[0]); });
      $$('[data-ce]', root).forEach(b => b.onclick = () => { const c = def.cols[+b.dataset.ce]; if (c.x) this.formulaDialog(c, again); else UI.prompt('Column heading', 'Heading of ' + c.f, this.colLabel(c), (v) => { v = v.trim(); if (v && v !== labelOf(c.f)) c.t = v; else delete c.t; again(); }); });
      $('#bFAdd').onclick = () => { def.filters.push({ f: (fields[0] || {}).name || '', op: 'eq', v: '' }); again(); };
      $('#bAdd').onclick = () => this.pickFields(fields, again);
      $('#bFx').onclick = () => this.formulaDialog(null, again);
      $('#bNew').onclick = () => App.go('builder', { fresh: true });
      $('#bOpen').onclick = () => this.openDialog();
      if ($('#bSave')) $('#bSave').onclick = () => this.save();
      if ($('#bDel')) $('#bDel').onclick = () => UI.confirm('Delete report', 'Delete the saved report "' + (def.name || '') + '"? The books are not touched.', () => { Store.delete(COL, this.id); UI.toast('Report deleted'); App.go('builder', { fresh: true }); }, 'Delete');
      const title = def.name || (src ? src.t : 'Report'), tag = (def.name || 'Report').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'Report';
      const none = () => { if (res.lines.length) return false; UI.toast('The report is empty'); return true; };
      $('#bXls').onclick = () => { if (!none()) UI.xls(tag, res.headers, this.flat(res)); };
      $('#bCsv').onclick = () => { if (!none()) UI.download('BlitzBook_' + tag + '_' + U.stamp() + '.csv', UI.csv([res.headers].concat(res.lines.map(l => l.kind === 'group' ? [l.label] : res.headers.map((h, i) => { const v = l.cells[i]; return isNum(v) ? String(v) : show(v); })))), 'text/csv'); };
      $('#bPdf').onclick = () => { if (none()) return; const last = res.lines[res.lines.length - 1], body = last.kind === 'total' ? res.lines.slice(0, -1) : res.lines;
        UI.pdf(title, this.subtitle(def) + '   ·   ' + res.count + ' record(s)', res.headers, this.flat({ headers: res.headers, lines: body, dec: res.dec }), { right: res.right.map((r, i) => r ? i : -1).filter(i => i >= 0), total: last.kind === 'total' ? res.headers.map((h, i) => show(last.cells[i], res.dec[i])) : undefined }); };
    },
    // Ticks for every field the report can carry, with a search box
    pickFields(fields, done) {
      const def = this.def, on = new Set(def.cols.filter(c => c.f).map(c => c.f)), groups = new Map();
      fields.forEach(f => { const g = f.group || 'Fields'; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(f); });
      const body = '<input id="pfQ" placeholder="Search the fields" style="width:100%;margin-bottom:8px">' + '<div id="pfList" style="max-height:52vh;overflow:auto">' + Array.from(groups.entries()).map(([g, l]) => '<div class="pfg"><div class="small bold" style="margin:8px 0 4px">' + esc(g === 'As stored' ? 'Every field as it is stored' : g === 'Fields' ? 'Fields of the record' : 'Through ' + g) + '</div><div class="grid3">' +
        l.map(f => '<label class="check" data-n="' + esc(f.name.toLowerCase() + ' ' + labelOf(f.name).toLowerCase()) + '"><input type="checkbox" class="pfT" value="' + esc(f.name) + '"' + (on.has(f.name) ? ' checked' : '') + '> ' + esc(shortOf(f)) + '</label>').join('') + '</div></div>').join('') + '</div>';
      const bg = UI.modal({ title: 'Fields of the report', wide: true, body, buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Apply', cls: 'green', onClick: (bg) => {
        const ticked = $$('.pfT', bg).filter(c => c.checked).map(c => c.value), keep = def.cols.filter(c => c.x || ticked.includes(c.f)), have = new Set(keep.filter(c => c.f).map(c => c.f));
        def.cols = keep.concat(ticked.filter(n => !have.has(n)).map(f => ({ f }))); done();
      } }] });
      $('#pfQ', bg).oninput = (e) => { const q = e.target.value.trim().toLowerCase(); $$('label[data-n]', bg).forEach(l => l.classList.toggle('hidden', !!q && !l.dataset.n.includes(q))); $$('.pfg', bg).forEach(g => g.classList.toggle('hidden', !$$('label[data-n]', g).some(l => !l.classList.contains('hidden')))); };
    },
    formulaDialog(col, done) {
      const def = this.def, c = col || { x: '', t: '' }, names = CF.fieldNames(def.source).filter(f => !f.group).map(f => f.name).concat(CF.links(def.source).map(l => l.name + '.' + (CF.builtinNames(l.to)[0] || 'Name')));
      const bg = UI.modal({ title: col ? 'Formula column' : 'Add a formula column', wide: true, body: '<div class="grid2">' + UI.field('Heading', UI.input('fxT', c.t || '', { placeholder: 'e.g. Margin' }), { req: true }) + '</div>' +
        UI.field('Formula', '<textarea id="fxX" rows="2" style="font-family:monospace" placeholder="e.g. {Grand Total} - {Taxable Value}">' + esc(c.x || '') + '</textarea><div class="small" data-asis style="display:flex;flex-wrap:wrap;gap:4px;margin-top:4px">' + names.map(n => '<button type="button" class="btn sm outline" data-ins="' + esc(n) + '" style="padding:2px 8px;min-height:0">{' + esc(n) + '}</button>').join('') + '</div>', { hint: 'Worked out for every line of the report, as in Settings > Custom Fields: + - * / and IF, ROUND, DAYS, UPPER ... Fields go in { }; a field of a linked record with a dot, {Customer.State}.' }) + '<div class="hint" id="fxE"></div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: col ? 'Save' : 'Add column', cls: 'green', onClick: (bg) => {
          const t = UI.val('fxT', bg).trim(), x = UI.val('fxX', bg).trim();
          if (!t) { UI.mark('fxT', true, bg); UI.toast('Give the column a heading'); return false; }
          let tree; try { tree = CF.parse(x); } catch (e) { UI.mark('fxX', true, bg); UI.toast('Formula: ' + e.message, 5000); return false; }
          const refs = new Set(); (function walk(n) { if (!n) return; if (n.k === 'ref') refs.add(n.v); ['l', 'r', 'x'].forEach(k => walk(n[k])); (n.args || []).forEach(walk); })(tree);
          const bad = Array.from(refs).find(r => !CF.refKnown(def.source, r)); if (bad) { UI.mark('fxX', true, bg); UI.toast('No field called {' + bad + '}', 5000); return false; }
          if (col) { col.t = t; col.x = x; } else def.cols.push({ x, t });
          done();
        } }] });
      $$('[data-ins]', bg).forEach(b => b.onclick = () => { const ta = $('#fxX', bg), s = ta.selectionStart || ta.value.length, e = ta.selectionEnd || s; ta.value = ta.value.slice(0, s) + '{' + b.dataset.ins + '}' + ta.value.slice(e); ta.focus(); ta.selectionStart = ta.selectionEnd = s + b.dataset.ins.length + 2; });
    },
    openDialog() {
      const saved = this.saved(), ok = (s) => !!this.source(s.source);
      const starters = STARTERS.filter(ok);
      const bg = UI.modal({ title: 'Open a report', wide: true, body: (saved.length ? '<div class="small bold" style="margin-bottom:4px">Saved reports of this company</div><div class="menu-list">' + saved.map(r => '<button data-sv="' + esc(r.id) + '">' + esc(r.name || 'Report') + ' <span class="small muted">· ' + esc((this.source((r.def || {}).source) || { t: '' }).t) + '</span></button>').join('') + '</div>' : '<div class="hint" style="margin-top:0">No saved reports yet: build one and press Save, or start from one of these.</div>') +
        (starters.length ? '<div class="small bold" style="margin:12px 0 4px">Start from</div><div class="menu-list">' + starters.map((s, i) => '<button data-st="' + i + '">' + esc(s.name) + '</button>').join('') + '</div>' : ''), buttons: [{ label: 'Cancel', cls: 'outline' }] });
      $$('[data-sv]', bg).forEach(b => b.onclick = () => { bg.remove(); App.go('builder', { id: b.dataset.sv }); });
      $$('[data-st]', bg).forEach(b => b.onclick = () => { bg.remove(); this.id = null; this.def = this.norm(starters[+b.dataset.st]); App.go('builder'); });
    },
    save() {
      const def = this.def;
      const store = (name) => {
        name = String(name || '').trim(); if (!name) { UI.toast('Give the report a name'); return false; }
        const clash = this.saved().find(r => r.id !== this.id && lower(r.name) === lower(name));
        if (clash) { UI.toast('There is a report called "' + name + '" already'); return false; }
        def.name = name;
        const body = JSON.parse(JSON.stringify(def)); delete body.name;
        const rec = this.id ? Object.assign({}, Store.find(COL, this.id) || {}, { name, def: body }) : { obj: REPORT, name, def: body };
        const got = Store[this.id ? 'update' : 'add'](COL, rec); if (got === false) return false;
        this.id = (got && got.id) || rec.id; UI.toast('Report "' + name + '" saved', 2500, 'ok'); App.go('builder', { id: this.id });
      };
      if (def.name) store(def.name); else UI.prompt('Save report', 'Name of the report', '', store, { okLabel: 'Save', placeholder: 'e.g. Sales by state' });
    }
  };
  function kv(k, v, cls) { return '<div class="' + (cls || '') + '">' + esc(k) + '</div><div class="v ' + (cls || '') + '">' + v + '</div>'; }
  App.routes.builder = (p) => B.open(p);
  global.ReportBuilder = B;
})(window);
