/* BlitzBook web portal - shell: routing, dialogs, login / register, dashboard, top navigation, company profile,
   backup, subscription and the sync status. Screens register themselves in App.routes from invoice.js, ledger.js, reports.js. */
(function (global) {
  'use strict';
  const { esc } = U;
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  // ------------------------------------------------------------ UI helpers
  /* A breakdown of the portal itself (a fault in one of its own scripts) is not left as a screen that silently stops
     answering: a note says so and where to write. Once in half a minute at most; a failed request (no connection)
     is not a breakdown and has its own messages. */
  (function () {
    let last = 0;
    const say = () => { const now = Date.now(); if (now - last < 30000) return; last = now; try { UI.toast('Something went wrong on this screen. Reload the page and try again; if it happens again, write to ' + U.SUPPORT + '.', 10000); } catch (e) { /* nothing to show it with */ } };
    global.addEventListener('error', (e) => { if (e && e.error && /\/js\/[a-z]+\.js/i.test(String(e.filename || ''))) say(); });
    global.addEventListener('unhandledrejection', (e) => { const r = e && e.reason; if (r instanceof Error && r.status === undefined && /^(TypeError|ReferenceError|RangeError)$/.test(r.name) && !/fetch|network|load failed|abort/i.test(r.message || '')) say(); });
  })();
  const UI = {
    /* A button that is an icon alone (the actions of a list's row, the tools of a screen): its name shows on hover and
       on keyboard focus (Tip, below) and is what a screen reader says. ic = a key of ICONS, tip = the name, attrs = the
       data- attribute the screen wires it by, cls = 'primary' (filled), 'danger' (red) or nothing (outlined). */
    ibtn(ic, tip, attrs, cls) { return '<button type="button" class="ibtn' + (cls ? ' ' + cls : '') + '"' + (attrs ? ' ' + attrs : '') + ' data-tip="' + esc(tip) + '" aria-label="' + esc(tip) + '">' + icon(ic) + '</button>'; },
    // A short note at the bottom that fades out; cls "ok" makes it green (good news such as an activation)
    toast(msg, ms, cls) {
      // ("Template downloaded", said after a download that a student login was just refused)
      if (UI.refusedAt && Date.now() - UI.refusedAt < 300 && /download/i.test(String(msg))) return;
      // (a GSTIN refused because it is not a dummy one: said so, whatever the form says of a GSTIN in the wrong form)
      if (U.notDummyAt && Date.now() - U.notDummyAt < 300 && /GSTIN/i.test(String(msg))) { U.notDummyAt = 0; msg = U.DUMMY_GSTIN_SAY; ms = 8000; }
      // A refusal (a role that may not save, Store.set) stays on screen over the "saved" note that follows it
      if (UI.hold && Date.now() < UI.hold) return;
      $$('.toast').forEach(t => t.remove());
      // A message about the server or a breakdown says where to write (U.withHelp) and stays long enough to be read
      { const helped = U.withHelp(msg); if (helped !== msg) { msg = helped; ms = Math.max(ms || 0, 8000); } }
      const t = document.createElement('div'); t.className = 'toast' + (cls ? ' ' + cls : ''); t.textContent = msg; document.body.appendChild(t);
      setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 700); }, ms || 2600);
    },
    /* A wide table scrolls sideways inside its frame, and the frame's own scroll bar sits at the foot of the table,
       which is often below the window (and many systems hide scroll bars until they are used): one had to go to the
       end of the list to move it. Every such frame gets a bar of its own right under it (.hrail) that stays at the
       foot of the window while the table is on screen. It is drawn by the page, so it shows everywhere: drag the
       handle, or click the track, to move the table; it hides itself when the table fits. */
    rails(root) {
      $$('.tablewrap', root || document).forEach(w => {
        if (w.dataset.rail || w.closest('.modal')) return; w.dataset.rail = '1';
        const rail = document.createElement('div'); rail.className = 'hrail hidden'; rail.innerHTML = '<div class="hthumb"></div>'; rail.title = 'Drag to move the table sideways';
        w.insertAdjacentElement('afterend', rail);
        const thumb = rail.firstChild, span = () => Math.max(1, w.scrollWidth - w.clientWidth);
        const fit = () => {
          const over = w.scrollWidth > w.clientWidth + 2; rail.classList.toggle('hidden', !over); if (!over) return;
          const track = rail.clientWidth, size = Math.max(48, Math.round(track * w.clientWidth / w.scrollWidth));
          thumb.style.width = size + 'px'; thumb.style.transform = 'translateX(' + Math.round((track - size) * w.scrollLeft / span()) + 'px)';
        };
        w.addEventListener('scroll', fit, { passive: true });
        // Dragging the handle moves the table in proportion; a click on the track brings the handle there
        let grab = null;
        thumb.addEventListener('pointerdown', e => { grab = { x: e.clientX, left: w.scrollLeft }; thumb.setPointerCapture(e.pointerId); rail.classList.add('drag'); e.preventDefault(); e.stopPropagation(); });
        thumb.addEventListener('pointermove', e => { if (!grab) return; const free = rail.clientWidth - thumb.offsetWidth; if (free > 0) w.scrollLeft = grab.left + (e.clientX - grab.x) * span() / free; });
        const drop = () => { grab = null; rail.classList.remove('drag'); };
        thumb.addEventListener('pointerup', drop); thumb.addEventListener('pointercancel', drop);
        rail.addEventListener('pointerdown', e => { if (e.target !== rail) return; const r = rail.getBoundingClientRect(), free = r.width - thumb.offsetWidth; if (free > 0) w.scrollLeft = (e.clientX - r.left - thumb.offsetWidth / 2) * span() / free; });
        fit(); setTimeout(fit, 60);
        if (global.ResizeObserver) { const ro = new ResizeObserver(fit); ro.observe(w); if (w.firstElementChild) ro.observe(w.firstElementChild); } else global.addEventListener('resize', fit);
      });
    },
    modal(opt) {
      const bg = document.createElement('div'); bg.className = 'modal-bg';
      const btns = (opt.buttons || []).map((b, i) => '<button class="btn ' + (b.cls || '') + '" data-i="' + i + '">' + esc(b.label) + '</button>').join('');
      bg.innerHTML = '<div class="modal ' + (opt.wide ? 'wide' : '') + '">' + (opt.title ? '<div class="mh">' + esc(opt.title) + '</div>' : '') +
        '<div class="mb">' + (opt.body || '') + '</div>' + (btns ? '<div class="mf">' + btns + '</div>' : '') + '</div>';
      // Records that arrived from another device while a dialog was open are shown once the last one closes
      const close = () => { bg.remove(); if (App.stale && !$('#dialogs').children.length) App.refresh(); };
      $$('.mf .btn', bg).forEach(el => el.addEventListener('click', () => {
        const b = opt.buttons[+el.dataset.i];
        if (b.onClick) { const r = b.onClick(bg, close); if (r === false) return; if (r && r.then) { r.then(k => { if (k !== false) close(); }); return; } }
        close();
      }));
      if (opt.cancelable !== false) bg.addEventListener('click', e => { if (e.target === bg) close(); });
      $('#dialogs').appendChild(bg);
      const first = $('input, select, textarea', bg); if (first && opt.focus !== false) first.focus();
      return bg;
    },
    menu(title, items, onPick, selected) {
      const bg = UI.modal({ title, body: '<div class="menu-list">' + items.map((it, i) => '<button data-i="' + i + '" class="' + (i === selected ? 'sel' : '') + '">' + esc(it) + '</button>').join('') + '</div>', buttons: [{ label: 'Cancel', cls: 'outline' }] });
      $$('.menu-list button', bg).forEach(b => b.addEventListener('click', () => { bg.remove(); onPick(+b.dataset.i, items[+b.dataset.i]); }));
      return bg;
    },
    confirm(title, msg, onYes, yesLabel) {
      return UI.modal({ title, body: '<p>' + esc(msg).replace(/\n/g, '<br>') + '</p>', buttons: [{ label: 'Cancel', cls: 'outline' }, { label: yesLabel || 'Yes', cls: 'red', onClick: onYes }] });
    },
    alert(title, msg, onOk) { msg = U.withHelp(msg); return UI.modal({ title, body: '<p>' + esc(msg).replace(/\n/g, '<br>') + '</p>', buttons: [{ label: 'OK', onClick: onOk }] }); },
    prompt(title, label, value, onOk, opts) {
      opts = opts || {};
      return UI.modal({ title, body: '<div class="field"><label>' + esc(label) + '</label>' + (opts.multiline ? '<textarea id="pv">' + esc(value || '') + '</textarea>' : '<input id="pv" type="' + (opts.type || 'text') + '" value="' + esc(value || '') + '" placeholder="' + esc(opts.placeholder || '') + '"' + (opts.list ? ' list="pvDl" autocomplete="off"' : '') + '>') + (opts.list ? UI.datalist('pvDl', opts.list) : '') + '</div>' + (opts.hint ? '<div class="hint">' + esc(opts.hint) + '</div>' : ''),
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: opts.okLabel || 'OK', onClick: (bg) => onOk($('#pv', bg).value) }] });
    },
    field(label, inner, opts) { opts = opts || {}; return '<div class="field ' + (opts.span ? 'span' : '') + '"><label>' + esc(label) + (opts.req ? ' <b>*</b>' : '') + '</label>' + inner + (opts.hint ? '<div class="hint">' + esc(opts.hint) + '</div>' : '') + '</div>'; },
    input(id, value, opts) { opts = opts || {}; return '<input id="' + id + '" type="' + (opts.type || 'text') + '" value="' + esc(value == null ? '' : value) + '"' + (opts.placeholder ? ' placeholder="' + esc(opts.placeholder) + '"' : '') + (opts.list ? ' list="' + opts.list + '" autocomplete="off"' : '') + (opts.attrs || '') + (opts.disabled ? ' disabled' : '') + '>'; },
    select(id, options, value, opts) { opts = opts || {}; return '<select id="' + id + '"' + (opts.attrs || '') + '>' + (opts.blank ? '<option value="">' + esc(opts.blank) + '</option>' : '') + options.map(o => { const v = Array.isArray(o) ? o[0] : o, l = Array.isArray(o) ? o[1] : o; return '<option value="' + esc(v) + '"' + (String(v) === String(value) ? ' selected' : '') + '>' + esc(l) + '</option>'; }).join('') + '</select>'; },
    datalist(id, values) { return '<datalist id="' + id + '">' + values.map(v => '<option value="' + esc(v) + '">').join('') + '</datalist>'; },
    check(id, label, checked) { return '<label class="check"><input type="checkbox" id="' + id + '"' + (checked ? ' checked' : '') + '> ' + esc(label) + '</label>'; },
    dateInput(id, ddmmyyyy, opts) { return UI.input(id, U.toIso(ddmmyyyy), Object.assign({ type: 'date' }, opts || {})); },
    val(id, root) { const el = (root || document).getElementById ? (root || document).getElementById(id) : $('#' + id, root); return el ? (el.type === 'checkbox' ? el.checked : el.value) : ''; },
    dateVal(id, root) { return U.fromIso(UI.val(id, root)); },
    mark(id, bad, root) { const el = $('#' + id, root); if (el) el.classList.toggle('err', !!bad); if (bad && el) el.focus(); return !bad; },
    /* A student login takes nothing out of the portal: what it opens is shown on the screen (Print.show), marked as a
       training sample. What anybody else takes out of the Training screens says in its name, and an Excel file in its
       first line, that it is a training sample. */
    SAMPLE: 'TRAINING SAMPLE ONLY',
    practising(name) { return !!(App.current && App.current.route === 'training') && !/Student_Logins/.test(name || ''); },
    download(name, content, type) {
      if (App.student && App.student()) { UI.refusedAt = 0; UI.alert('Downloads are off', 'A student login does not download anything. Open the screen or press the preview to see it here: it is for training only.'); UI.refusedAt = Date.now(); return; }
      if (UI.practising(name)) name = 'TRAINING_SAMPLE_ONLY_' + name;
      // Inside the iOS app the file goes to the share sheet (Save to Files, Mail, WhatsApp ...)
      if (global.Native && Native.ios && typeof content === 'string' && Native.post('download', { name, content, type: type || 'application/octet-stream' })) return;
      // Inside the Android app (an HR screen opened from a tile) the app writes it to Downloads/BlitzBook
      if (global.Native && Native.android && Native.save(name, content, type)) return;
      const blob = new Blob([content], { type: type || 'application/octet-stream' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    },
    csv(rows) { return rows.map(r => r.map(c => { const s = String(c == null ? '' : c); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',')).join('\r\n'); },
    // The same table as a PDF: laid out on pages by the print module and handed to the print dialog (Save as PDF)
    pdf(title, subtitle, headers, rows, opts) { Print.show(Print.table(title, subtitle, headers, rows, Store.company(), opts)); },
    // Excel-readable .xls (an HTML table), the same file the app writes from its reports
    xls(tag, headers, rows) {
      // The headings in the words of the open company's country (region.js); what is in the rows is left as it is
      if (global.Region) headers = headers.map(h => Region.text(h));
      const cell = (t, c) => '<' + t + '>' + esc(c == null ? '' : c) + '</' + t + '>';
      UI.download('BlitzBook_' + tag + '_' + U.stamp() + '.xls', "<html><head><meta charset='UTF-8'></head><body><table border='1'>" + (UI.practising(tag) ? '<tr>' + cell('th', UI.SAMPLE + '. For training and educational purpose only. Not an official document.') + '</tr>' : '') + '<tr>' + headers.map(h => cell('th', h)).join('') + '</tr>' +
        rows.map(r => '<tr>' + r.map(c => cell('td', c)).join('') + '</tr>').join('') + '</table></body></html>', 'application/vnd.ms-excel');
      UI.toast('Excel file downloaded');
    },
    parseCsv(text) {
      if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
      const rows = []; let row = [], cell = '', q = false;
      for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
        else if (c === '"') q = true;
        else if (c === ',') { row.push(cell); cell = ''; }
        else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
        else cell += c;
      }
      if (cell || row.length) { row.push(cell); rows.push(row); }
      return rows.map(r => r.map(x => x.trim())).filter(r => r.some(x => x !== ''));
    },
    pickFile(accept, onText, asDataUrl) {
      const i = document.createElement('input'); i.type = 'file'; i.accept = accept || '';
      i.onchange = () => { const f = i.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => onText(r.result, f); if (asDataUrl) r.readAsDataURL(f); else r.readAsText(f); };
      i.click();
    },
    /* Every upload offers the same choice for rows that are already in the books: Upsert (new rows are added and
       the ones already here are brought up to date) or Insert only (new rows are added, the ones already here
       are left as they are). The choice is remembered for the next upload. */
    modeField(what, mode) {
      mode = mode || Store.get('upload_mode', 'upsert');
      return '<div class="field"><label>' + esc(what) + ' already in the books</label><div class="modes">' +
        '<label class="check"><input type="radio" name="impMode" value="upsert"' + (mode !== 'insert' ? ' checked' : '') + '> <span><b>Upsert</b> - add the new ' + esc(what) + ' and update the ones already here with the values in the file</span></label>' +
        '<label class="check"><input type="radio" name="impMode" value="insert"' + (mode === 'insert' ? ' checked' : '') + '> <span><b>Insert only</b> - add the new ' + esc(what) + ', leave the ones already here as they are</span></label></div></div>';
    },
    modeOf(bg) { const r = $('input[name=impMode]:checked', bg); const m = r ? r.value : 'upsert'; Store.set('upload_mode', m, true); return m; },
    // What an upload did: how many rows were inserted, updated, left unchanged (already identical) or skipped
    importResult(title, r, onClose) {
      const stat = (k, v, cls) => '<div class="istat ' + (cls || '') + '"><div class="v">' + v + '</div><div class="k">' + k + '</div></div>';
      const body = '<div class="istats">' + stat('Inserted', r.inserted || 0, 'ok') + stat('Updated', r.updated || 0, 'warn') + (r.unchanged != null ? stat('Unchanged', r.unchanged) : '') + (r.skipped != null ? stat('Skipped', r.skipped, 'bad') : '') + '</div>' +
        (r.note ? '<p class="hint">' + esc(r.note) + '</p>' : '') + (r.lines && r.lines.length ? '<ul class="hint" style="margin:0 0 6px 18px;padding:0">' + r.lines.slice(0, 12).map(l => '<li>' + esc(l) + '</li>').join('') + (r.lines.length > 12 ? '<li>and ' + (r.lines.length - 12) + ' more</li>' : '') + '</ul>' : '');
      return UI.modal({ title, body, buttons: [{ label: 'OK', onClick: onClose }] });
    },
    // A CSV or Excel .xlsx file as rows of cells, like the app's uploads
    pickSheet(onRows) {
      const i = document.createElement('input'); i.type = 'file'; i.accept = '.csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      i.onchange = async () => {
        const f = i.files[0]; if (!f) return;
        try {
          const buf = await f.arrayBuffer(), b = new Uint8Array(buf);
          if (b[0] === 0xD0 && b[1] === 0xCF) { UI.alert('Upload', 'Old Excel (.xls) format is not supported. Save the file as .xlsx or .csv and try again.'); return; }
          onRows(b[0] === 0x50 && b[1] === 0x4B ? await U.xlsxRows(buf) : UI.parseCsv(new TextDecoder().decode(b)));
        } catch (e) { UI.alert('Upload failed', e.message); }
      };
      i.click();
    }
  };

  // ------------------------------------------------------------ app
  /* BlitzBook's own icons: two-tone, on a 24px grid, drawn with the current text colour. Each has a soft body (T, a
     fifth of the colour) under a 1.8px line with round ends, and here and there a solid dot (D). The same drawings
     are the Android app's (tools/make-icons.js writes app/src/main/res/drawable/ic_*.xml from this list). */
  const T = ' fill="currentColor" fill-opacity=".2" stroke="none"', D = ' fill="currentColor" stroke="none"';
  const ICONS = {
    clock: '<circle cx="12" cy="12" r="9"' + T + '/><circle cx="12" cy="12" r="9"/><path d="M12 7.5V12l3.2 2"/>',
    pin: '<path d="M12 21s-6.5-6.1-6.5-11a6.5 6.5 0 0 1 13 0c0 4.9-6.5 11-6.5 11z"' + T + '/><path d="M12 21s-6.5-6.1-6.5-11a6.5 6.5 0 0 1 13 0c0 4.9-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
    bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"' + T + '/><path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    home: '<path d="M5.5 9.8 12 4l6.5 5.8V19a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 19z"' + T + '/><path d="M3.5 11.3 12 3.8l8.5 7.5"/><path d="M5.5 9.8V19A1.5 1.5 0 0 0 7 20.5h10a1.5 1.5 0 0 0 1.5-1.5V9.8"/><path d="M10 20.5v-4.8a2 2 0 0 1 4 0v4.8"/>',
    receipt: '<path d="M7.5 3h9A1.5 1.5 0 0 1 18 4.5v16l-2-1.3-2 1.3-2-1.3-2 1.3-2-1.3-2 1.3v-16A1.5 1.5 0 0 1 7.5 3z"' + T + '/><path d="M7.5 3h9A1.5 1.5 0 0 1 18 4.5v16l-2-1.3-2 1.3-2-1.3-2 1.3-2-1.3-2 1.3v-16A1.5 1.5 0 0 1 7.5 3z"/><path d="M9.2 8h5.6M9.2 12h2.6"/><circle cx="14.6" cy="12" r="1.1"' + D + '/>',
    rupee: '<circle cx="12" cy="12" r="10"' + T + '/><path d="M8 6h8.5M8 9.8h8.5M8 6h2.8a3.8 3.8 0 0 1 0 7.6H8l6.2 5.4"/>',
    grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="2"' + T + '/><circle cx="17" cy="17" r="3.5"' + T + '/><rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><circle cx="17" cy="17" r="3.5"/>',
    user: '<path d="M4.5 20.5a7.5 7.5 0 0 1 15 0z"' + T + '/><circle cx="12" cy="8" r="3.8"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>',
    lock: '<rect x="4.5" y="10.5" width="15" height="10.5" rx="2.5"' + T + '/><rect x="4.5" y="10.5" width="15" height="10.5" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15.7" r="1.4"' + D + '/>',
    eye: '<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"' + T + '/><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.9"/>',
    eyeoff: '<path d="M6.3 6.9C3.5 8.7 2 12 2 12s3.6 6.5 10 6.5c1.7 0 3.2-.4 4.5-1.1M10 5.7A10.3 10.3 0 0 1 12 5.5C18.4 5.5 22 12 22 12a17 17 0 0 1-2.4 3.2"/><path d="M14.1 14.1a2.9 2.9 0 0 1-4.1-4.1"/><path d="M3.5 3.5l17 17"/>',
    phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.9 2.2z"' + T + '/><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.9 2.2z"/>',
    mail: '<rect x="2.5" y="5" width="19" height="14" rx="2.5"' + T + '/><rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M3.2 7.5l8.8 6 8.8-6"/>',
    truck: '<path d="M2.5 6.5h11V16h-11z"' + T + '/><path d="M2.5 15.5V8A1.5 1.5 0 0 1 4 6.5h8.5a1 1 0 0 1 1 1v9.5"/><path d="M13.5 9.5h3.4a1 1 0 0 1 .8.4l3.6 4.4v2.2a1 1 0 0 1-1 1H19.3"/><path d="M9.3 17.5h5.4M2.5 15.5v1a1 1 0 0 0 1 1h1.2"/><circle cx="7" cy="17.7" r="2.2"/><circle cx="17" cy="17.7" r="2.2"/>',
    cart: '<path d="M6.2 7h14.3l-1.7 8.2a1 1 0 0 1-1 .8H8.6a1 1 0 0 1-1-.8z"' + T + '/><path d="M2.5 3.5h2.2a1 1 0 0 1 1 .8l1.9 10.9a1 1 0 0 0 1 .8h9.2a1 1 0 0 0 1-.8L20.5 7H6.2"/><circle cx="9.5" cy="19.8" r="1.5"' + D + '/><circle cx="17.5" cy="19.8" r="1.5"' + D + '/>',
    wallet: '<path d="M3 7.5h17A1.5 1.5 0 0 1 21.5 9v9.5A1.5 1.5 0 0 1 20 20H5.5A2.5 2.5 0 0 1 3 17.5z"' + T + '/><path d="M18.5 7.5V6A1.5 1.5 0 0 0 17 4.5H5.5a2.5 2.5 0 0 0 0 3H20A1.5 1.5 0 0 1 21.5 9v9.5A1.5 1.5 0 0 1 20 20H5.5A2.5 2.5 0 0 1 3 17.5V6.8"/><circle cx="17" cy="13.8" r="1.4"' + D + '/>',
    book: '<path d="M5 4.5A2.5 2.5 0 0 1 7.5 2H19v15H7.5A2.5 2.5 0 0 0 5 19.5z"' + T + '/><path d="M5 19.5v-15A2.5 2.5 0 0 1 7.5 2H19v15H7.5a2.5 2.5 0 0 0 0 5H19"/><path d="M9.5 7h5.5"/>',
    chart: '<rect x="3.5" y="12" width="4.5" height="8.5" rx="1.3"' + T + '/><rect x="9.75" y="4" width="4.5" height="16.5" rx="1.3"' + T + '/><rect x="16" y="8.5" width="4.5" height="12" rx="1.3"' + T + '/><rect x="3.5" y="12" width="4.5" height="8.5" rx="1.3"/><rect x="9.75" y="4" width="4.5" height="16.5" rx="1.3"/><rect x="16" y="8.5" width="4.5" height="12" rx="1.3"/>',
    building: '<rect x="5" y="3" width="14" height="18" rx="2"' + T + '/><path d="M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16"/><path d="M3 21h18M10 21v-3.5h4V21"/><circle cx="9.5" cy="7.5" r="1"' + D + '/><circle cx="14.5" cy="7.5" r="1"' + D + '/><circle cx="9.5" cy="12" r="1"' + D + '/><circle cx="14.5" cy="12" r="1"' + D + '/>',
    trend: '<path d="M3 16.5l5.5-5.5 4 4L21 6.5V20H3z"' + T + '/><path d="M3 16.5l5.5-5.5 4 4L21 6.5"/><path d="M15.5 6.5H21V12"/>',
    pie: '<circle cx="11.5" cy="12.5" r="8.5"' + T + '/><path d="M11.5 4a8.5 8.5 0 1 0 8.5 8.5h-8.5z"/><path d="M15 3.3A7.5 7.5 0 0 1 20.7 9H15z"/>',
    scale: '<path d="M2 14l3-7 3 7a3 3 0 0 1-6 0z"' + T + '/><path d="M16 14l3-7 3 7a3 3 0 0 1-6 0z"' + T + '/><path d="M12 3.5v17M7.5 20.5h9M5 7h14"/><path d="M2 14l3-7 3 7a3 3 0 0 1-6 0zM16 14l3-7 3 7a3 3 0 0 1-6 0z"/>',
    box: '<path d="M3 8l9-5 9 5-9 5z"' + T + '/><path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
    download: '<path d="M4 16.5h16v2a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 18.5z"' + T + '/><path d="M12 3.5v11M7.5 10l4.5 4.5 4.5-4.5"/><path d="M4 16.5v2A2.5 2.5 0 0 0 6.5 21h11a2.5 2.5 0 0 0 2.5-2.5v-2"/>',
    star: '<path d="M12 2.5l2.9 6 6.6.900-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.900z"' + T + '/><path d="M12 2.5l2.9 6 6.6.900-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.900z"/>',
    logout: '<path d="M3.5 5a2 2 0 0 1 2-2H10v18H5.5a2 2 0 0 1-2-2z"' + T + '/><path d="M10 21H5.5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2H10"/><path d="M15.5 16.5L20 12l-4.5-4.5M20 12H9.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    shield: '<path d="M12 2.5L4.5 5.3V11c0 4.7 3.2 8.9 7.5 10.5 4.3-1.6 7.5-5.8 7.5-10.5V5.3z"' + T + '/><path d="M12 2.5L4.5 5.3V11c0 4.7 3.2 8.9 7.5 10.5 4.3-1.6 7.5-5.8 7.5-10.5V5.3z"/><path d="M9 12l2.2 2.2L15.2 10"/>',
    cloud: '<path d="M7 18.5a4.5 4.5 0 0 1-.6-8.96 6 6 0 0 1 11.6 1.5A3.75 3.75 0 0 1 17.25 18.5z"' + T + '/><path d="M7 18.5a4.5 4.5 0 0 1-.6-8.96 6 6 0 0 1 11.6 1.5A3.75 3.75 0 0 1 17.25 18.5z"/>',
    sync: '<circle cx="12" cy="12" r="4.5"' + T + '/><path d="M20.5 12a8.5 8.5 0 0 1-14.8 5.7L3.5 15.5"/><path d="M3.5 20.5v-5h5"/><path d="M3.5 12a8.5 8.5 0 0 1 14.8-5.7l2.2 2.2"/><path d="M20.5 3.5v5h-5"/>',
    bank: '<path d="M3 9.5L12 4l9 5.5z"' + T + '/><path d="M3 9.5L12 4l9 5.5z"/><path d="M6 12.5v5M10 12.5v5M14 12.5v5M18 12.5v5M3.5 20.5h17"/>',
    payout: '<path d="M3 7.5h17A1.5 1.5 0 0 1 21.5 9v4H13v7H5.5A2.5 2.5 0 0 1 3 17.5z"' + T + '/><path d="M18.5 7.5V6A1.5 1.5 0 0 0 17 4.5H5.5a2.5 2.5 0 0 0 0 3H20A1.5 1.5 0 0 1 21.5 9v3.5"/><path d="M3 6.8v10.7A2.5 2.5 0 0 0 5.5 20H12"/><path d="M14.5 18h7M18.5 15l3 3-3 3"/>',
    ledger: '<path d="M6 3h6v18H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"' + T + '/><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M12 3v18M6.8 8h2.4M6.8 12h2.4M14.8 8h2.4M14.8 12h2.4M14.8 16h2.4"/>',
    android: '<path d="M5 15a7 7 0 0 1 14 0v4H5z"' + T + '/><path d="M5 15a7 7 0 0 1 14 0v4H5z"/><path d="M8 9.5L6.5 7M16 9.5L17.5 7"/><path d="M8 19v2.5M16 19v2.5M3 12v4M21 12v4"/><circle cx="9.5" cy="13.5" r="1"' + D + '/><circle cx="14.5" cy="13.5" r="1"' + D + '/>',
    apple: '<path d="M15.5 6.5c-1.6 0-2.3.9-3.5.9s-2.1-.9-3.5-.9C6.3 6.5 4 8.6 4 12.4c0 3.4 2.6 8.1 4.6 8.1 1.1 0 1.7-.8 3.4-.8s2.1.8 3.4.8c2 0 4.1-4 4.6-5.8-2.2-.8-3-3-3-3.5 0-1.7 1-2.9 2.5-3.6-1-1.2-2.4-1.1-4-1.1z"' + T + '/><path d="M15.5 6.5c-1.6 0-2.3.9-3.5.9s-2.1-.9-3.5-.9C6.3 6.5 4 8.6 4 12.4c0 3.4 2.6 8.1 4.6 8.1 1.1 0 1.7-.8 3.4-.8s2.1.8 3.4.8c2 0 4.1-4 4.6-5.8-2.2-.8-3-3-3-3.5 0-1.7 1-2.9 2.5-3.6-1-1.2-2.4-1.1-4-1.1z"/><path d="M12.5 6c0-1.9 1.4-3.6 3.3-3.8.2 2-1.5 3.8-3.3 3.8z"/>',
    file: '<path d="M6.5 2.5H14L19.5 8v11.5a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2z"' + T + '/><path d="M14 2.5H6.5a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V8z"/><path d="M14 2.5V8h5.5M8.5 13h7M8.5 17h4.5"/>',
    key: '<circle cx="8" cy="15.5" r="4.5"' + T + '/><circle cx="8" cy="15.5" r="4.5"/><path d="M11.2 12.3L20 3.5M16.5 7l3 3M13.8 9.7l2 2"/>',
    moon: '<path d="M20.5 13.3A8.5 8.5 0 1 1 10.7 3.5a6.8 6.8 0 0 0 9.8 9.8z"' + T + '/><path d="M20.5 13.3A8.5 8.5 0 1 1 10.7 3.5a6.8 6.8 0 0 0 9.8 9.8z"/>',
    users: '<path d="M2.5 20.5a6.5 6.5 0 0 1 13 0z"' + T + '/><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20.5a6.5 6.5 0 0 1 13 0"/><path d="M16 4.8a3.2 3.2 0 0 1 0 6.2M18 14.6a5.5 5.5 0 0 1 3.5 5.1"/>',
    layers: '<path d="M12 3l9 5-9 5-9-5z"' + T + '/><path d="M12 3l9 5-9 5-9-5z"/><path d="M3 12.3l9 5 9-5M3 16.5l9 5 9-5"/>',
    bell: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9z"' + T + '/><path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9z"/><path d="M10 20a2.2 2.2 0 0 0 4 0"/>',
    // Settings (the top bar) as sliders, and the actions of a row of a list, each a button with its name on hover (UI.ibtn)
    gear: '<circle cx="15" cy="6.5" r="2.3"' + T + '/><circle cx="9" cy="12" r="2.3"' + T + '/><circle cx="15.5" cy="17.5" r="2.3"' + T + '/><path d="M3.5 6.5h9.2M17.3 6.5h3.2M3.5 12h3.2M11.3 12h9.2M3.5 17.5h9.7M17.8 17.5h2.7"/><circle cx="15" cy="6.5" r="2.3"/><circle cx="9" cy="12" r="2.3"/><circle cx="15.5" cy="17.5" r="2.3"/>',
    printer: '<rect x="2.5" y="9" width="19" height="9" rx="2"' + T + '/><path d="M6.5 9V3.5h11V9"/><path d="M6.5 18H4.5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h15a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6.5 14.5h11v6h-11z"/><circle cx="17.5" cy="11.8" r="1"' + D + '/>',
    copy: '<rect x="3" y="3" width="12" height="12" rx="2.5"' + T + '/><rect x="9" y="9" width="12" height="12" rx="2.5"/><path d="M5.5 15H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v.5"/>',
    trash: '<path d="M5.5 6.5h13l-.900 12.7a2 2 0 0 1-2 1.8H8.4a2 2 0 0 1-2-1.8z"' + T + '/><path d="M3.5 6.5h17M9 6.5V4.5A1.5 1.5 0 0 1 10.5 3h3A1.5 1.5 0 0 1 15 4.5v2"/><path d="M18.5 6.5l-.900 12.7a2 2 0 0 1-2 1.8H8.4a2 2 0 0 1-2-1.8L5.5 6.5"/><path d="M10 11v5.5M14 11v5.5"/>',
    edit: '<path d="M16.3 3.7a2.1 2.1 0 0 1 3 3L7.5 18.5l-4 1 1-4z"' + T + '/><path d="M16.3 3.7a2.1 2.1 0 0 1 3 3L7.5 18.5l-4 1 1-4z"/><path d="M14.5 5.5l3 3M13 20.5h7.5"/>',
    creditnote: '<path d="M6.5 2.5H14L19.5 8v11.5a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2v-15a2 2 0 0 1 2-2z"' + T + '/><path d="M14 2.5H6.5a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V8z"/><path d="M14 2.5V8h5.5M9 15h6"/>',
    cash: '<rect x="2.5" y="6" width="19" height="12" rx="2.5"' + T + '/><rect x="2.5" y="6" width="19" height="12" rx="2.5"/><circle cx="12" cy="12" r="2.6"/><circle cx="6.3" cy="12" r="1"' + D + '/><circle cx="17.7" cy="12" r="1"' + D + '/>',
    bed: '<path d="M3 15v-3a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v3z"' + T + '/><path d="M3 18.5V12a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6.5"/><path d="M3 15h18M5 10V7.5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2V10M3 18.5V20M21 18.5V20"/>',
    sun: '<circle cx="12" cy="12" r="4.2"' + T + '/><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2M12 19.5v2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M2.5 12h2M19.5 12h2M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
    // What used to be emoji on buttons: the menu of a restaurant, list view, a warning; and for the Android app a magnifier, the menu and an update
    dish: '<path d="M4 17a8 8 0 0 1 16 0z"' + T + '/><path d="M4 17a8 8 0 0 1 16 0z"/><path d="M2.5 20h19M12 9V6.5M10.5 6.5h3"/>',
    list: '<path d="M9 6.5h11.5M9 12h11.5M9 17.5h11.5"/><circle cx="4.7" cy="6.5" r="1.3"' + D + '/><circle cx="4.7" cy="12" r="1.3"' + D + '/><circle cx="4.7" cy="17.5" r="1.3"' + D + '/>',
    alert: '<path d="M10.7 4.2 2.7 18.4a1.5 1.5 0 0 0 1.3 2.2h16a1.5 1.5 0 0 0 1.3-2.2l-8-14.2a1.5 1.5 0 0 0-2.6 0z"' + T + '/><path d="M10.7 4.2 2.7 18.4a1.5 1.5 0 0 0 1.3 2.2h16a1.5 1.5 0 0 0 1.3-2.2l-8-14.2a1.5 1.5 0 0 0-2.6 0z"/><path d="M12 9.5v4.3"/><circle cx="12" cy="17.2" r="1.1"' + D + '/>',
    search: '<circle cx="11" cy="11" r="6.5"' + T + '/><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
    menu: '<path d="M4 6.5h16M4 12h10.5M4 17.5h16"/>',
    upload: '<path d="M4 16.5h16v2a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 18.5z"' + T + '/><path d="M12 15V4M7.5 8.5 12 4l4.5 4.5"/><path d="M4 16.5v2A2.5 2.5 0 0 0 6.5 21h11a2.5 2.5 0 0 0 2.5-2.5v-2"/>',
    // Drawn for the menu of the Android app (make-icons.js): a link, and the spark of AI Access
    link: '<path d="M9.5 14.5l5-5"/><path d="M11 6.5l1.3-1.3a4.6 4.6 0 0 1 6.5 6.5L17.5 13"/><path d="M13 17.5l-1.3 1.3a4.6 4.6 0 0 1-6.5-6.5L6.5 11"/>',
    spark: '<path d="M11 3.5l1.9 5.1a2 2 0 0 0 1.2 1.2l5.1 1.9-5.1 1.9a2 2 0 0 0-1.2 1.2L11 19.9l-1.9-5.1a2 2 0 0 0-1.2-1.2l-5.1-1.9 5.1-1.9a2 2 0 0 0 1.2-1.2z"' + T + '/><path d="M11 3.5l1.9 5.1a2 2 0 0 0 1.2 1.2l5.1 1.9-5.1 1.9a2 2 0 0 0-1.2 1.2L11 19.9l-1.9-5.1a2 2 0 0 0-1.2-1.2l-5.1-1.9 5.1-1.9a2 2 0 0 0 1.2-1.2z"/><path d="M19 3v4M17 5h4"/>'
  };
  function icon(name) { return '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[name] + '</svg>'; }

  // The dashboard tiles in their standard order. Each account may drag them into its own order, kept as tile_order.
  const TILES = [
    { key: 'invoice', t: 'New Invoice', ic: 'receipt', a: '#4F46E5', b: '#6366F1' },
    { key: 'purchases', t: 'Purchases', ic: 'cart', a: '#B45309', b: '#F59E0B' },
    { key: 'sales', t: 'Sales', ic: 'rupee', a: '#0F766E', b: '#14B8A6' },
    // The roster of a manpower and staffing agency (manpower.js): shown to such a company only
    { key: 'manpower', t: 'Manpower', ic: 'users', a: '#1D4ED8', b: '#38BDF8' },
    // The front desk of a hotel or other accommodation (hotel.js)
    { key: 'hotel', t: 'Front Desk', ic: 'building', a: '#9A3412', b: '#FB923C' },
    // A restaurant (restaurant.js): the order at the table, the kitchen's KOT board and the till, a screen each
    { key: 'rorder', t: 'Take Order', ic: 'dish', a: '#C2410C', b: '#FB923C' },
    { key: 'kitchen', t: 'Kitchen (KOT)', ic: 'list', a: '#B91C1C', b: '#F87171' },
    { key: 'rbilling', t: 'Restaurant Billing', ic: 'cash', a: '#047857', b: '#34D399' },
    // Property let by the month: buildings, rooms, beds, furniture and the tenants (rental.js)
    { key: 'rental', t: 'Rentals', ic: 'key', a: '#0F766E', b: '#2DD4BF' },
    // The work orders, developments and engagements of a contractor, a developer and a services business (projects.js)
    { key: 'projects', t: 'Projects', ic: 'layers', a: '#7C2D12', b: '#F59E0B' },
    { key: 'items', t: 'Inventory', ic: 'box', a: '#15803D', b: '#22C55E' },
    { key: 'expenses', t: 'Expense', ic: 'wallet', a: '#BE123C', b: '#F43F5E' },
    { key: 'receipts', t: 'Receipts', ic: 'bank', a: '#0E7490', b: '#06B6D4' },
    { key: 'payments', t: 'Payments', ic: 'payout', a: '#9D174D', b: '#EC4899' },
    { key: 'journal', t: 'Journal', ic: 'book', a: '#6D28D9', b: '#8B5CF6' },
    { key: 'customers', t: 'Customer', ic: 'user', a: '#7E22CE', b: '#A855F7' },
    { key: 'suppliers', t: 'Supplier', ic: 'truck', a: '#C2410C', b: '#F97316' },
    { key: 'reports', t: 'Reports', ic: 'chart', a: '#0369A1', b: '#0EA5E9' },
    // The practice of GST registration, GST returns and income tax (training.js): a student's dashboard has it
    { key: 'training', t: 'Training', ic: 'file', a: '#1E40AF', b: '#60A5FA' },
    { key: 'hr', t: 'HR & Payroll', ic: 'users', a: '#4D7C0F', b: '#84CC16' },
    { key: 'clock', t: 'Web Clock', ic: 'clock', a: '#0E7490', b: '#22D3EE' },
    // Bringing the books over from Tally, SAP and the rest (migrate.js)
    { key: 'migrate', t: 'Migrate', ic: 'download', a: '#1D4ED8', b: '#60A5FA' }
  ];
  // The tiles in this account's order; tiles added since are appended, tiles that no longer exist are dropped
  // An employee login's dashboard: the clock, their timesheet and their claims
  const EMP_TILES = [
    { key: 'clock', t: 'Web Clock', ic: 'clock', a: '#0E7490', b: '#22D3EE' },
    { key: 'timesheets', t: 'My Timesheet', ic: 'book', a: '#4F46E5', b: '#6366F1' },
    { key: 'reimbursements', t: 'My Claims', ic: 'wallet', a: '#B45309', b: '#F59E0B' },
    { key: 'leave', t: 'My Leave', ic: 'sun', a: '#BE123C', b: '#F43F5E' },
    { key: 'payslips', t: 'My Payslips', ic: 'receipt', a: '#0F766E', b: '#14B8A6' }
  ];
  /* The order of a dashboard section or of a menu, kept for this account on this device: nothing = the standard
     order, a list of keys = the order they were dragged into, 'az' = by name, 'used' = the most used (or most sold)
     first. o = { key(x), name(x), count(x), newFirst }: newFirst puts what the dragged order does not know in front. */
  function ordered(list, saved, o) {
    if (saved === 'az') return list.slice().sort((a, b) => o.name(a).localeCompare(o.name(b), undefined, { sensitivity: 'base' }));
    if (saved === 'used') return list.map((x, i) => [x, i]).sort((a, b) => o.count(b[0]) - o.count(a[0]) || a[1] - b[1]).map(x => x[0]);
    if (!Array.isArray(saved) || !saved.length) return list;
    const by = new Map(list.map(x => [o.key(x), x])), out = saved.map(k => by.get(k)).filter(Boolean), rest = list.filter(x => !out.includes(x));
    return o.newFirst ? rest.concat(out) : out.concat(rest);
  }
  const orderSet = (v) => typeof v === 'string' ? !!v : Array.isArray(v) && v.length > 0;
  // How often a tile or a menu entry was opened here: what "Most used first" goes by
  const uses = () => Store.get('use_count', {}) || {};
  function used(id) { const u = uses(); u[id] = (u[id] || 0) + 1; Store.set('use_count', u, true); }
  const SORTS = [['', 'Standard order'], ['az', 'A to Z'], ['used', 'Most used first']];
  function tileList() {
    const all = Companies.selfService() ? EMP_TILES : Sub.isLite() ? LITE_TILES : TILES, u = uses();
    const out = ordered(all, Store.get('tile_order', []), { key: t => t.key, name: t => t.t, count: t => u['tile:' + t.key] || 0 });
    // The groups the company's businesses take away (business.js) take their tiles with them
    // A student's dashboard: the tiles of the accounts and Training; anybody else's has Training only when its group is shown
    if (student()) return out.filter(t => STUDENT_TILES.includes(t.key) && (t.key === 'training' ? U.isIndia() : Companies.tileAllowed(t.key)) && !appOff(t.key));
    return out.filter(t => (t.key === 'training' ? Companies.mayOpen('training') && !Business.tabOff({ key: 'training', params: { tab: 'home' } }) : Companies.tileAllowed(t.key) && !Business.tileOff(t.key)) && !appOff(t.key));
  }
  /* Tiles can be dragged into a new order. With a mouse a tile is dragged straight away; on a touch screen the
     page has to keep scrolling, so dragging there happens in "Arrange" mode (the link beside the heading), which
     the user leaves with Done. The dragged tile takes the place of the tile it is held over; the order is saved
     when it is dropped. A click right after a drag is swallowed so the tile does not open. */
  function arrangeTiles(grid, onOrder, sel, keyOf) {
    sel = sel || '.tile'; keyOf = keyOf || ((t) => t.dataset.go);
    let drag = null, start = null, moved = false;
    const tiles = () => Array.from(grid.children);
    const begin = (tile, e) => { drag = tile; moved = false; tile.classList.add('dragging'); try { tile.setPointerCapture(e.pointerId); } catch (x) { /* not needed */ } };
    const place = (x, y) => {
      const over = document.elementFromPoint(x, y), t = over && over.closest(sel);
      if (!t || t === drag || t.parentNode !== grid) return;
      const kids = tiles();
      if (kids.indexOf(drag) < kids.indexOf(t)) t.after(drag); else t.before(drag);
      moved = true;
    };
    grid.addEventListener('pointerdown', e => {
      const tile = e.target.closest(sel); if (!tile || e.button) return;
      start = { x: e.clientX, y: e.clientY, tile };
      // In Arrange mode, or held by its grip (the menu arranger), a thing is dragged at once, by touch too
      if (grid.classList.contains('arrange') || e.target.closest('.grip')) { begin(tile, e); e.preventDefault(); }
    });
    grid.addEventListener('pointermove', e => {
      if (!start) return;
      if (!drag) { if (e.pointerType === 'mouse' && Math.abs(e.clientX - start.x) + Math.abs(e.clientY - start.y) > 8) begin(start.tile, e); return; }
      place(e.clientX, e.clientY); e.preventDefault();
    });
    const end = () => {
      if (drag) {
        const was = drag; drag.classList.remove('dragging'); drag = null;
        if (moved) { onOrder(tiles().map(keyOf)); was.dataset.dragged = '1'; setTimeout(() => delete was.dataset.dragged, 50); }
      }
      start = null;
    };
    grid.addEventListener('pointerup', end); grid.addEventListener('pointercancel', end);
    grid.addEventListener('click', e => { const t = e.target.closest(sel); if (t && (t.dataset.dragged || grid.classList.contains('arrange'))) { e.stopPropagation(); e.preventDefault(); } }, true);
  }
  /* Top navigation: Dashboard, then groups that drop down on hover (or a tap on a touch screen). Every item is a
     screen; some carry parameters (Credit Notes is the notes screen for CN). The company profile is also reached
     through the company chip on the right of the bar. */
  const NAV = [
    { key: 'dashboard', t: 'Dashboard', ic: 'home' },
    { t: 'Sales', ic: 'rupee', items: [
      { key: 'invoice', t: 'New Invoice' }, { key: 'sales', t: 'Sales' }, { key: 'challans', t: 'Delivery Challans' },
      { key: 'notes', t: 'Credit Notes', params: { kind: 'CN' } }, { key: 'notes', t: 'Debit Notes', params: { kind: 'DN' } },
      { key: 'contacts', t: 'Customers', params: { type: 'Customer' } }, { key: 'catalog', t: 'Items & Services' }, { key: 'salesReport', t: 'Sales Report' }, { key: 'aging', t: 'Outstanding & Ageing' }] },
    { t: 'Purchases', ic: 'cart', items: [
      { key: 'purchases', t: 'Purchases & Quotations' }, { key: 'procurement', t: 'Procurement' }, { key: 'contacts', t: 'Suppliers', params: { type: 'Supplier' } }, { key: 'expenses', t: 'Expenses' }] },
    // A hotel, resort, guest house or homestay (hotel.js): shown when one of the company's businesses is accommodation (business.js)
    { t: 'Hotel', ic: 'building', items: [
      { key: 'hotel', t: 'Front Desk', params: { tab: 'desk' } }, { key: 'hotel', t: 'Room Chart', params: { tab: 'chart' } }, { key: 'hotel', t: 'Reservations', params: { tab: 'stays' } }, { key: 'hotel', t: 'Rooms & Housekeeping', params: { tab: 'rooms' } },
      { key: 'hotel', t: 'Guest Register', params: { tab: 'register' } }, { key: 'hotel', t: 'Occupancy Reports', params: { tab: 'reports' } }, { key: 'hotel', t: 'Hotel Settings', params: { tab: 'settings' } }] },
    // A restaurant, cafe or canteen (restaurant.js): the order goes from the table to the kitchen as a KOT and from there to the bill
    { t: 'Restaurant', ic: 'dish', items: [
      { key: 'rorder', t: 'Take Order' }, { key: 'kitchen', t: 'Kitchen (KOT)' }, { key: 'rbilling', t: 'Billing' }, { key: 'rsetup', t: 'Tables & Settings' }] },
    // Property let by the month (rental.js): shown when one of the company's businesses is Rental Services (business.js)
    { t: 'Rental', ic: 'key', items: [
      { key: 'rental', t: 'Overview', params: { tab: 'overview' } }, { key: 'rental', t: 'Buildings & Rooms', params: { tab: 'units' } }, { key: 'rental', t: 'Tenants', params: { tab: 'tenants' } }, { key: 'rental', t: 'Rent & Collections', params: { tab: 'rent' } }, { key: 'rental', t: 'Banquets', params: { tab: 'banquets' } },
      { key: 'rental', t: 'Furniture & Assets', params: { tab: 'assets' } }, { key: 'rental', t: 'Rental Reports', params: { tab: 'reports' } }, { key: 'rental', t: 'Rental Settings', params: { tab: 'settings' } }] },
    // Construction, real estate and services (projects.js): shown when one of the company's businesses is one of them (business.js)
    { t: 'Projects', ic: 'layers', items: [
      { key: 'projects', t: 'Overview', params: { tab: 'overview' } }, { key: 'projects', t: 'All Projects', params: { tab: 'list' } }, { key: 'projects', t: 'Bills & Demands', params: { tab: 'billing' } },
      { key: 'projects', t: 'Units & Bookings', params: { tab: 'units' } }, { key: 'projects', t: 'Project Reports', params: { tab: 'reports' } }] },
    // A manpower and staffing agency (Services > Manpower and Staffing Services) keeps people rather than stock: its roster (manpower.js)
    { t: 'Manpower', ic: 'users', items: [
      { key: 'manpower', t: 'Members', params: { tab: 'members' } }, { key: 'manpower', t: 'Month Run', params: { tab: 'run' } }, { key: 'manpower', t: 'Deployment', params: { tab: 'deploy' } }, { key: 'manpower', t: 'Skills', params: { tab: 'skills' } }, { key: 'manpower', t: 'Papers', params: { tab: 'papers' } }, { key: 'hrpolicy', t: 'Leave Policy', params: { g: 'manpower' } }] },
    { t: 'Inventory', ic: 'box', items: [
      { key: 'inventory', t: 'Overview', params: { tab: 'overview' } }, { key: 'inventory', t: 'Spares', params: { tab: 'spares' } }, { key: 'inventory', t: 'Production & QC', params: { tab: 'production' } }, { key: 'inventory', t: 'Stock by Number', params: { tab: 'numbers' } }, { key: 'items', t: 'Items' }, { key: 'stock', t: 'Stock in Hand' }, { key: 'inventory', t: 'Stock Ledger', params: { tab: 'ledger' } }, { key: 'inventory', t: 'Stores', params: { tab: 'stores' } },
      { key: 'inventory', t: 'Adjustments & Wastage', params: { tab: 'adjust' } }, { key: 'inventory', t: 'Stock Count', params: { tab: 'count' } }, { key: 'inventory', t: 'Transfers', params: { tab: 'transfer' } },
      { key: 'inventory', t: 'Recipes / BoM', params: { tab: 'recipes' } }, { key: 'inventory', t: 'Movements', params: { tab: 'moves' } }, { key: 'inventory', t: 'Reports', params: { tab: 'reports' } }] },
    { t: 'Records', ic: 'book', items: [
      { key: 'daybook', t: 'Day Transactions' }, { key: 'money', t: 'Receipts & Payments' }, { key: 'bankstmt', t: 'Bank Statement' }, { key: 'tds', t: 'TDS Register' }, { key: 'journal', t: 'Journal' }, { key: 'ledger', t: 'Party Ledger' },
      { key: 'pnl', t: 'Profit & Loss' }, { key: 'balance', t: 'Balance Sheet' }, { key: 'group', t: 'Group Statements' },
      // Reports of one's own on any field (builder.js) and the lists a company makes for itself (objects.js)
      { key: 'builder', t: 'Report Builder' }, { key: 'objects', t: 'Custom Objects' }] },
    // A company's own desk for its customers, as a CRM keeps one (helpdesk.js): tickets, the board, reports
    { t: 'Helpdesk', ic: 'bell', items: [
      { key: 'helpdesk', t: 'Tickets', params: { tab: 'list' } }, { key: 'helpdesk', t: 'Board', params: { tab: 'board' } }, { key: 'helpdesk', t: 'Helpdesk Reports', params: { tab: 'reports' } }] },
    // A classroom's practice of the government portals (training.js): GST registration with a dummy GSTIN, GSTR-1, GSTR-3B, income tax
    /* (sub2: inside the menu of Income Tax the returns and the forms are menus again, as under e-File on the e-filing portal)
       (sub: the entries of GST and those of Income Tax are each a menu of their own inside this one, opened from its
       line by the mouse resting on it or by a tap; navHtml draws them, and everywhere else they are entries of Training) */
    { t: 'Training', ic: 'file', items: [
      { key: 'training', t: 'Training Home', params: { tab: 'home' } },
      /* GST: the forms by what they are for, each named as the GST portal names it. Registration, Returns, Payments and
         Refunds, Assessment and Appeals, E-way Bill are menus inside GST (sub2). REG-01, REG-14, REG-16 and CMP-02 are on
         the list of registrations (training.js); the returns in training.js, traincomp.js and traingstx.js; the rest in traingstf.js. */
      { key: 'training', t: 'All GST Forms', params: { tab: 'gstf' }, sub: 'GST' }, { key: 'training', t: 'REG-01: New Registration', params: { tab: 'gstreg' }, sub: 'GST', sub2: 'Registration' }, { key: 'training', t: 'REG-14: Amendment of Registration', params: { tab: 'gstreg', form: 'REG14' }, sub: 'GST', sub2: 'Registration' }, { key: 'training', t: 'REG-16: Cancellation Application', params: { tab: 'gstreg', form: 'REG16' }, sub: 'GST', sub2: 'Registration' }, { key: 'training', t: 'REG-18: Reply to Cancellation Notice', params: { tab: 'gstf', f: 'REG18' }, sub: 'GST', sub2: 'Registration' }, { key: 'training', t: 'REG-21: Revocation of Cancellation', params: { tab: 'gstf', f: 'REG21' }, sub: 'GST', sub2: 'Registration' }, { key: 'training', t: 'CMP-02: Opting for Composition Scheme', params: { tab: 'gstreg', form: 'CMP02' }, sub: 'GST', sub2: 'Registration' },
      { key: 'training', t: 'GSTR-1 / IFF', params: { tab: 'gstret' }, sub: 'GST', sub2: 'Returns' }, { key: 'training', t: 'GSTR-1A', params: { tab: 'gstx', f: '1A' }, sub: 'GST', sub2: 'Returns' }, { key: 'training', t: 'IMS and GSTR-2B', params: { tab: 'gstx', f: 'IMS' }, sub: 'GST', sub2: 'Returns' }, { key: 'training', t: 'GSTR-2A / GSTR-2B', params: { tab: 'gst2' }, sub: 'GST', sub2: 'Returns' }, { key: 'training', t: 'GSTR-3B', params: { tab: 'gstret', form: '3B' }, sub: 'GST', sub2: 'Returns' }, { key: 'training', t: 'CMP-08', params: { tab: 'gstret', comp: 1, form: 'CMP08' }, sub: 'GST', sub2: 'Returns' }, { key: 'training', t: 'GSTR-4', params: { tab: 'gstret', comp: 1, form: '4' }, sub: 'GST', sub2: 'Returns' }, { key: 'training', t: 'GSTR-5', params: { tab: 'gstx', f: '5' }, sub: 'GST', sub2: 'Returns' }, { key: 'training', t: 'GSTR-6', params: { tab: 'gstx', f: '6' }, sub: 'GST', sub2: 'Returns' }, { key: 'training', t: 'GSTR-7', params: { tab: 'gstx', f: '7' }, sub: 'GST', sub2: 'Returns' }, { key: 'training', t: 'GSTR-8', params: { tab: 'gstx', f: '8' }, sub: 'GST', sub2: 'Returns' }, { key: 'training', t: 'GSTR-9 / GSTR-9C (Annual Return)', params: { tab: 'gstann' }, sub: 'GST', sub2: 'Returns' },
      { key: 'training', t: 'PMT-06: Payment Challan', params: { tab: 'gstled', v: 'cash', form: 'PMT06' }, sub: 'GST', sub2: 'Payments and Refunds' }, { key: 'training', t: 'DRC-03: Voluntary / Additional Tax Payment', params: { tab: 'gstf', f: 'DRC03' }, sub: 'GST', sub2: 'Payments and Refunds' }, { key: 'training', t: 'RFD-01: Refund Application', params: { tab: 'gstf', f: 'RFD01' }, sub: 'GST', sub2: 'Payments and Refunds' }, { key: 'training', t: 'RFD-11: LUT for Exports', params: { tab: 'gstf', f: 'RFD11' }, sub: 'GST', sub2: 'Payments and Refunds' }, { key: 'training', t: 'RFD-01W: Withdrawal of Refund Application', params: { tab: 'gstf', f: 'RFD01W' }, sub: 'GST', sub2: 'Payments and Refunds' }, { key: 'training', t: 'PMT-09: Transfer between Cash Ledger Heads', params: { tab: 'gstf', f: 'PMT09' }, sub: 'GST', sub2: 'Payments and Refunds' }, { key: 'training', t: 'DRC-03A: Adjust DRC-03 against a Demand', params: { tab: 'gstf', f: 'DRC03A' }, sub: 'GST', sub2: 'Payments and Refunds' }, { key: 'training', t: 'DRC-20: Payment in Instalments', params: { tab: 'gstf', f: 'DRC20' }, sub: 'GST', sub2: 'Payments and Refunds' }, { key: 'training', t: 'ITC-02: Transfer of Credit with a Business', params: { tab: 'gstf', f: 'ITC02' }, sub: 'GST', sub2: 'Payments and Refunds' }, { key: 'training', t: 'ITC-04: Goods Sent to a Job Worker', params: { tab: 'gstf', f: 'ITC04' }, sub: 'GST', sub2: 'Payments and Refunds' }, { key: 'training', t: 'Cash and Credit Ledgers', params: { tab: 'gstled' }, sub: 'GST', sub2: 'Payments and Refunds' },
      { key: 'training', t: 'ASMT-11: Reply to Return Scrutiny Notice', params: { tab: 'gstf', f: 'ASMT11' }, sub: 'GST', sub2: 'Assessment and Appeals' }, { key: 'training', t: 'APL-01: First Appeal', params: { tab: 'gstf', f: 'APL01' }, sub: 'GST', sub2: 'Assessment and Appeals' }, { key: 'training', t: 'DRC-06: Reply to Show Cause Notice', params: { tab: 'gstf', f: 'DRC06' }, sub: 'GST', sub2: 'Assessment and Appeals' }, { key: 'training', t: 'ASMT-01: Provisional Assessment', params: { tab: 'gstf', f: 'ASMT01' }, sub: 'GST', sub2: 'Assessment and Appeals' }, { key: 'training', t: 'ARA-01: Advance Ruling', params: { tab: 'gstf', f: 'ARA01' }, sub: 'GST', sub2: 'Assessment and Appeals' }, { key: 'training', t: 'EWB-01: E-way Bill', params: { tab: 'gstf', f: 'EWB01' }, sub: 'GST', sub2: 'E-way Bill' },
      { key: 'training', t: 'Dashboard (Register, Taxpayers)', params: { tab: 'itax' }, sub: 'Income Tax' },
      { key: 'training', t: 'File Income Tax Return', params: { tab: 'itax', v: 'file' }, sub: 'Income Tax', sub2: 'Income Tax Returns' }, { key: 'training', t: 'View Filed Returns', params: { tab: 'itax', v: 'returns' }, sub: 'Income Tax', sub2: 'Income Tax Returns' }, { key: 'training', t: 'Form 168 / Form 26AS', params: { tab: '26as' }, sub: 'Income Tax', sub2: 'Income Tax Returns' },
      { key: 'training', t: 'File Income Tax Forms', params: { tab: 'itax', v: 'forms' }, sub: 'Income Tax', sub2: 'Income Tax Forms' }, { key: 'training', t: 'View Filed Forms', params: { tab: 'itax', v: 'vforms' }, sub: 'Income Tax', sub2: 'Income Tax Forms' }, { key: 'training', t: 'FAST-DS 2026 (Forms as per Other Acts)', params: { tab: 'fastds' }, sub: 'Income Tax', sub2: 'Income Tax Forms' },
      { key: 'training', t: 'e-Pay Tax', params: { tab: 'itax', v: 'pay' }, sub: 'Income Tax' }, { key: 'training', t: 'TDS / TCS Forms (TAN, Returns)', params: { tab: 'tds' }, sub: 'Income Tax' },
      // (the forms of the Registrar of Companies, each by its name: trainmca.js)
      { key: 'training', t: 'Companies and Filed Forms', params: { tab: 'mca' }, sub: 'MCA - Companies' }, { key: 'training', t: 'SPICe+ (INC-32)', params: { tab: 'mca', f: 'INC32' }, sub: 'MCA - Companies' }, { key: 'training', t: 'INC-20A', params: { tab: 'mca', f: 'INC20A' }, sub: 'MCA - Companies' }, { key: 'training', t: 'INC-22', params: { tab: 'mca', f: 'INC22' }, sub: 'MCA - Companies' }, { key: 'training', t: 'ADT-1', params: { tab: 'mca', f: 'ADT1' }, sub: 'MCA - Companies' }, { key: 'training', t: 'AOC-4', params: { tab: 'mca', f: 'AOC4' }, sub: 'MCA - Companies' }, { key: 'training', t: 'MGT-7 / MGT-7A', params: { tab: 'mca', f: 'MGT7' }, sub: 'MCA - Companies' }, { key: 'training', t: 'MGT-14', params: { tab: 'mca', f: 'MGT14' }, sub: 'MCA - Companies' }, { key: 'training', t: 'DIR-12', params: { tab: 'mca', f: 'DIR12' }, sub: 'MCA - Companies' }, { key: 'training', t: 'DIR-3 KYC', params: { tab: 'mca', f: 'DIR3KYC' }, sub: 'MCA - Companies' }, { key: 'training', t: 'DPT-3', params: { tab: 'mca', f: 'DPT3' }, sub: 'MCA - Companies' }, { key: 'training', t: 'MSME-1', params: { tab: 'mca', f: 'MSME1' }, sub: 'MCA - Companies' }, { key: 'training', t: 'PAS-3', params: { tab: 'mca', f: 'PAS3' }, sub: 'MCA - Companies' }, { key: 'training', t: 'SH-7', params: { tab: 'mca', f: 'SH7' }, sub: 'MCA - Companies' }, { key: 'training', t: 'CHG-1 / CHG-4', params: { tab: 'mca', f: 'CHG1' }, sub: 'MCA - Companies' }, { key: 'training', t: 'BEN-2', params: { tab: 'mca', f: 'BEN2' }, sub: 'MCA - Companies' }, { key: 'training', t: 'STK-2', params: { tab: 'mca', f: 'STK2' }, sub: 'MCA - Companies' },
      { key: 'training', t: 'FiLLiP', params: { tab: 'mca', f: 'FILLIP' }, sub: 'MCA - LLP' }, { key: 'training', t: 'Form 3: LLP Agreement', params: { tab: 'mca', f: 'LLP3' }, sub: 'MCA - LLP' }, { key: 'training', t: 'Form 4: Partners', params: { tab: 'mca', f: 'LLP4' }, sub: 'MCA - LLP' }, { key: 'training', t: 'Form 8: Account and Solvency', params: { tab: 'mca', f: 'LLP8' }, sub: 'MCA - LLP' }, { key: 'training', t: 'Form 11: Annual Return', params: { tab: 'mca', f: 'LLP11' }, sub: 'MCA - LLP' }, { key: 'training', t: 'Form 24: Strike-off', params: { tab: 'mca', f: 'LLP24' }, sub: 'MCA - LLP' },
      { key: 'training', t: 'PF / ESI (ECR, Challan)', params: { tab: 'pfesi' } }, { key: 'training', t: 'Student Logins', params: { tab: 'students' } }, { key: 'training', t: 'Student Dashboard', params: { tab: 'board' } }, { key: 'training', t: 'Admin Validity', params: { tab: 'validity' } },
      // (a student's own practice companies, with and without GST: traincos.js; a member has the Companies screen)
      { key: 'training', t: 'My Companies', params: { tab: 'companies' } }] },
    { t: 'HR', ic: 'users', items: [
      { key: 'employees', t: 'Employees' }, { key: 'clock', t: 'Web Clock' }, { key: 'attendance', t: 'Attendance' }, { key: 'leave', t: 'Leave' }, { key: 'timesheets', t: 'Timesheets' }, { key: 'reimbursements', t: 'Reimbursements' }, { key: 'payroll', t: 'Payroll' }, { key: 'hrpolicy', t: 'HR Policy' }, { key: 'hrsettings', t: 'HR Settings' }, { key: 'payslips', t: 'My Payslips' }] },
    // The project report an accountant or a tax professional prepares for a bank loan (professional.js), and the GST annual return
    { t: 'Professionals', ic: 'chart', items: [
      { key: 'pro', t: 'Project details', params: { tab: 'project' } }, { key: 'pro', t: 'Cost & means of finance', params: { tab: 'cost' } }, { key: 'pro', t: 'Profitability statement', params: { tab: 'profit' } }, { key: 'pro', t: 'Projected balance sheet', params: { tab: 'balance' } }, { key: 'pro', t: 'Funds flow', params: { tab: 'funds' } }, { key: 'pro', t: 'Cash flow statement', params: { tab: 'cashflow' } },
      { key: 'pro', t: 'Depreciation', params: { tab: 'depreciation' } }, { key: 'pro', t: 'Repayment schedule', params: { tab: 'repayment' } }, { key: 'pro', t: 'DSCR', params: { tab: 'dscr' } }, { key: 'pro', t: 'Break-even point', params: { tab: 'bep' } }, { key: 'pro', t: 'Working capital', params: { tab: 'wc' } }, { key: 'pro', t: 'Ratios', params: { tab: 'ratios' } },
      // The GST annual return and its reconciliation statement, from the books of a financial year (annual.js)
      { key: 'pro', t: 'GSTR-9 Annual Return', params: { tab: 'gstr9' } }, { key: 'pro', t: 'GSTR-9C Reconciliation', params: { tab: 'gstr9c' } }] },
    { t: 'Company', ic: 'building', items: [
      { key: 'company', t: 'Company Profile' }, { key: 'companies', t: 'Companies' }, { key: 'split', t: 'Split by Financial Year' }, { key: 'currency', t: 'Currencies & Rates' }, { key: 'gst', t: 'GST Returns' }, { key: 'recon', t: 'Tax Reconciliation' }, { key: 'backup', t: 'Export / Import' }, { key: 'migrate', t: 'Migrate to BlitzBook' },
      { key: 'licences', t: 'Licences' }, { key: 'subscription', t: 'Subscription' }] },
    // AI Access in the bar as well as behind the gear: the keys of the assistants and what each user's may see and do
    { key: 'ai', t: 'AI Access', ic: 'spark' },
    // Tickets about BlitzBook itself (helpdesk.js): every login has it, a student's goes to the teacher first
    { key: 'support', t: 'Help & Support', ic: 'alert' },
    /* Settings: how the portal is set up for this company and this login. Not a group of the bar: it is the gear at the
       top right, which opens the Settings screen (settings.js) with these as its sections. They are listed here so that
       a shortcut can open each of them and Tab Access knows them. */
    { t: 'Settings', ic: 'gear', bar: false, items: [
      { key: 'settings', t: 'All Settings', params: { tab: 'general' } }, { key: 'settings', t: 'Invoice Fields', params: { tab: 'invoice' } }, { key: 'settings', t: 'Custom Fields', params: { tab: 'fields' } }, { key: 'settings', t: 'E-Invoice & E-Way Bill', params: { tab: 'edocs' } }, { key: 'settings', t: 'Reconciliation', params: { tab: 'recon' } }, { key: 'settings', t: 'Shortcuts', params: { tab: 'shortcuts' } }, { key: 'settings', t: 'Users & Roles', params: { tab: 'users' } },
      { key: 'tabaccess', t: 'Tab Access' }, { key: 'business', t: 'Businesses & Tabs' }, { key: 'settings', t: 'Features & Buttons', params: { tab: 'features' } },
      // API keys for the MCP server: an AI assistant working with these books (server/supabase/functions/mcp)
      { key: 'ai', t: 'AI Access' }] }
  ];
  // Routes that open a dialog over the current screen: they never become the active link or the screen to redraw
  const DIALOGS = ['company', 'subscription', 'sync', 'shortcuts'];
  // What an account on an invoice pack gets: invoicing only (Sub.isLite)
  const LITE_KEYS = ['dashboard', 'invoice', 'sales', 'notes', 'contacts', 'salesReport', 'company', 'gst', 'settings', 'shortcuts', 'backup', 'ai', 'licences', 'subscription', 'support'];
  const LITE_TILES = [
    { key: 'invoice', t: 'New Invoice', ic: 'receipt', a: '#4F46E5', b: '#6366F1' },
    { key: 'sales', t: 'Sales', ic: 'rupee', a: '#0F766E', b: '#14B8A6' },
    { key: 'cnotes', t: 'Credit Notes', ic: 'ledger', a: '#BE123C', b: '#F43F5E' },
    { key: 'dnotes', t: 'Debit Notes', ic: 'ledger', a: '#B45309', b: '#F59E0B' },
    { key: 'customers', t: 'Customer', ic: 'user', a: '#7E22CE', b: '#A855F7' },
    { key: 'suppliers', t: 'Supplier', ic: 'truck', a: '#C2410C', b: '#F97316' },
    { key: 'reports', t: 'Sales Report', ic: 'chart', a: '#0369A1', b: '#0EA5E9' }
  ];
  /* What the portal shown inside the Android app (PortalActivity) leaves out of its menu and its dashboard: nothing since
     3.28. Tab Access, Currencies & Rates, Settings, Split by Financial Year and Migrate were the browser's alone from
     25 Nov to 11 Dec 2026; the app now carries the portal and offers every screen of it. */
  /* Student login. A member makes logins for students (Training > Student Logins; the server's student function):
     a login ID and a password, handed to the student, who signs in on the one login page like anyone. The account
     is marked student by the server, and the portal shows it the accounts (the Sales, Purchases and Records groups)
     and Training only: the menu, the dashboard tiles and the screens that open (Companies.mayOpen asks studentMay).
     A student has books of their own and is covered by the plan of the member who made the login (studentCover). */
  const STUDENT_GROUPS = ['Sales', 'Purchases', 'Records', 'Training'];
  const STUDENT_MORE = ['dashboard', 'items', 'payables', 'company', 'sync', 'shortcuts', 'support', 'notices'];
  const STUDENT_DOMAIN = '@student.blitzbook.co.in';
  const STUDENT_TILES = ['invoice', 'sales', 'purchases', 'expenses', 'receipts', 'payments', 'journal', 'customers', 'suppliers', 'reports', 'training'];
  const student = () => !!(App.user && App.user.student);
  const studentMay = (route) => route === 'catalog' || STUDENT_MORE.includes(route) || NAV.some(g => STUDENT_GROUPS.includes(g.t) && g.items.some(i => i.key === route));
  /* The Dashboard of a student login can be turned off here (it was from 26 to 27 Dec 2026): false, and a student lands
     on Training Home and opens the accounts from the menu; wherever the portal goes to the dashboard (after the login,
     the mark at the top left, Back, an address #dashboard) such a login is taken home instead. true: a student has the
     Dashboard, like anybody. */
  const STUDENT_DASH = true;
  const noDash = () => student() && !STUDENT_DASH;
  // The screen a login starts on and comes back to: the Dashboard; for a student without one Training Home (Sales where there is no training)
  const home = () => !noDash() ? { route: 'dashboard', t: 'Dashboard' }
    : U.isIndia() && Companies.mayOpen('training') && !Companies.routeOff('training', { tab: 'home' }) && !(global.Business && Business.routeOff('training', { tab: 'home' })) ? { route: 'training', params: { tab: 'home' }, t: 'Training Home' }
    : { route: 'sales', t: 'Sales' };
  const atHome = () => { const h = home(), c = App.current; return !!c && c.route === h.route && (!h.params || ((c.params || {}).tab || 'home') === h.params.tab); };
  const APP_OFF = [];
  const appOff = (key) => Native.android && APP_OFF.includes(key);
  // Screens that belong to the account rather than to a company: not offered while another company's books are open,
  // unless the login owns that company (AI Access: its owner makes the keys that open its books)
  const ACCOUNT_NAV = ['ai'];
  // The groups and items this account gets right now: the plan (invoice pack = invoicing only), the role in the company
  function navItems() {
    // (Items & Services under Sales is for a company without the Inventory group, which has Items)
    const stu = student();
    // (a student has the Dashboard in the menu too, since 27 Dec 2026)
    // (Student Logins is the member's screen: a student does not see it)
    const ok = (n) => !(stu && n.key === 'training' && n.params && (n.params.tab === 'students' || n.params.tab === 'board')) && !(n.key === 'training' && n.params && n.params.tab === 'validity' && !(global.Training && Training.Validity && Training.Validity.may())) && !(n.key === 'training' && n.params && n.params.tab === 'board' && global.Training && Training.Board && !Training.Board.me().whole) && !(!stu && n.key === 'training' && n.params && n.params.tab === 'companies') && !(n.key === 'catalog' && Business.shown('Inventory') && !stu) && (!Sub.isLite() || LITE_KEYS.includes(n.key)) && Companies.mayOpen(n.key) && !Companies.tabOff(n) && !Business.tabOff(n) && !(Store.cid && ACCOUNT_NAV.includes(n.key) && Companies.role() !== 'owner') && !appOff(n.key);
    const list = NAV.filter(g => !stu || STUDENT_GROUPS.includes(g.t) || g.key === 'support' || (g.key === 'dashboard' && !noDash())).map(g => g.items ? Object.assign({}, g, { items: g.items.filter(ok) }) : g).filter(g => g.items ? g.items.length > 0 : ok(g));
    /* An employee's own login (the Employee role, a Self Service licence) has no Company group: the profile, the
       companies and the subscription are not theirs to deal with (the company chip at the top right still switches
       company). In its place About Company opens the company's website, when HR Settings has one. */
    if (!stu && Store.cid && Companies.selfService()) {
      const out = list.filter(g => g.t !== 'Company'), site = U.webUrl((global.HR ? HR.settings() : {}).aboutUrl);
      if (site) { const at = out.findIndex(g => g.key === 'ai' || g.key === 'support'); out.splice(at < 0 ? out.length : at, 0, { key: 'aboutco', t: 'About Company', ic: 'building', href: site }); }
      return out;
    }
    return list;
  }
  // (with the country of the open company: the menu is drawn again in its words when that changes, region.js)
  const navKeys = () => U.region().code + '@' + navItems().map(g => g.items ? g.t + ':' + g.items.map(i => i.key + (i.params ? JSON.stringify(i.params) : '')).join('|') : g.key + (g.href || '')).join();
  /* An entry of the menu, a tile of the dashboard and the mark at the top left are links (<a href="#sales">): a click
     opens the screen here, and everything a browser does with a link is the browser's own - a right click offers its
     Open link in new tab / new window and Copy link address, Ctrl or Cmd with a click and the middle button open a
     tab. An entry that opens a dialog over the screen (Company Profile, Subscription) has no address and stays a button. */
  const hrefOf = (key, params) => App.routes[key] && !DIALOGS.includes(key) ? App.hashOf(key, params) : '';
  function link(cls, it, inner) {
    // (an entry that leaves the portal, About Company: a link of the browser's own, in a new tab)
    if (it.href) return '<a class="' + cls + '" href="' + esc(it.href) + '" target="_blank" rel="noopener" draggable="false">' + inner + '</a>';
    const h = hrefOf(it.key, it.params), at = ' class="' + cls + '" data-go="' + it.key + '"' + (it.params ? ' data-params="' + esc(JSON.stringify(it.params)) + '"' : '');
    return h ? '<a href="' + esc(h) + '" draggable="false"' + at + '>' + inner + '</a>' : '<button' + at + '>' + inner + '</button>';
  }
  // A click that is the browser's to handle: with Ctrl / Cmd / Shift / Alt, or not the main button
  const ownClick = (e, el) => el.tagName === 'A' && (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button > 0);
  // The screen a tile opens at once, as an address ('' when it asks first: Reports and HR & Payroll open a chooser)
  function tileHref(k) {
    if (k === 'hr' || (k === 'reports' && !Sub.isLite())) return '';
    const to = { reports: ['salesReport'], cnotes: ['notes', { kind: 'CN' }], dnotes: ['notes', { kind: 'DN' }], customers: ['contacts', { type: 'Customer' }], suppliers: ['contacts', { type: 'Supplier' }], receipts: ['money', { kind: 'receipt' }], payments: ['money', { kind: 'payment' }],
      items: global.Inv && Companies.mayOpen('inventory') ? ['inventory', { tab: 'overview' }] : ['items'] }[k] || [k];
    return hrefOf(to[0], to[1]);
  }
  // Training stands out (a glow that pulses, app.css) for a student login and for the trainer: whoever has the books of
  // a company that trains open on the server
  const trainGlow = () => student() || !!(global.Auth && Auth.hosted() && Companies.trains());
  // The entries of a group: one after the other, those of a menu inside it (sub) together behind its line
  function menuHtml(items) {
    const one = (it) => link('navitem" role="menuitem', it, esc(it.t));
    // (by: 'sub' for the menus of the group, then 'sub2' for the menus inside one of them)
    const part = (l, by) => { const done = []; return l.map(it => { const g = it[by]; if (!g) return one(it); if (done.includes(g)) return ''; done.push(g); const inside = l.filter(x => x[by] === g);
      return '<div class="navsub"><button class="navitem sub" aria-haspopup="true" aria-expanded="false"><span>' + esc(g) + '</span></button><div class="navsubmenu" role="menu">' + (by === 'sub' ? part(inside, 'sub2') : inside.map(one).join('')) + '</div></div>'; }).join(''); };
    return part(items, 'sub');
  }
  function navHtml() {
    return navItems().filter(n => n.bar !== false).map(n => n.items
      ? '<div class="navgrp"><button class="navlink grp' + (n.t === 'Training' && trainGlow() ? ' glow' : '') + '" aria-haspopup="true" aria-expanded="false">' + icon(n.ic) + '<span>' + esc(n.t) + '</span><i class="caret"></i></button><div class="navmenu" role="menu">' +
        menuHtml(n.items) + '</div></div>'
      : link('navlink', n, icon(n.ic) + '<span>' + esc(n.t) + '</span>')).join('');
  }
  // The Android app, served next to the portal as BlitzBook-<version>.apk; app-version.json names the current file,
  // so the download is saved with the version in its name. The iPhone / iPad app: the App Store link once it is
  // published (ios/README.md); until then the portal itself is installed from Safari as a web app.
  const APP_VERSION_URL = 'app-version.json';
  const IOS_APP_URL = '';
  const PORTAL_URL = 'https://blitzbook.co.in';
  // A login lasts 24 hours; after that the portal returns to the login page (the Android app keeps the same rule)
  const SESSION_MS = 24 * 60 * 60 * 1000;
  const PILLS = '<div class="pills"><div class="aipill cloud">' + icon('cloud') + '<span>Cloud Based</span></div><div class="aipill">' + icon('spark') + '<span>AI Powered</span></div></div>';
  const BRAND = '<span class="logo">' + icon('bolt') + '</span><span>Blitz<b>Book</b></span>';

  // Where a student whose free minutes of a demo code are over is asked to join, by the address of the training company
  const COURSES = {};   // none: no training company has a courses page of its own
  /* The app of the institute a student belongs to, by the address of the training company: a student login is not
     taken by the BlitzBook Android app, so the two app buttons of the bar open the institute's own app on Google Play
     and on the App Store in place of the APK. No institute has an app of its own now, so the map is empty. */
  const STORES = {};
  const App = {
    /* The background of a logo taken away. The colour of the picture's edge is its background when most of the edge
       has it (black, white or any one colour); everything of that colour that is joined to the edge becomes clear, with
       a soft rim, and the picture is cut to what is left. White or black INSIDE the logo stays. Returns
       { cut, canvas, why, dark }: not cut when the picture has no plain background (a photograph) or is clear already.
       dark: the logo was white (on a dark background) and is turned dark, so that it shows on white paper. */
    logoCut(src) {
      const w = src.width, h = src.height, no = (why) => ({ cut: false, canvas: src, why });
      if (w < 8 || h < 8) return no('');
      let d; try { d = src.getContext('2d').getImageData(0, 0, w, h); } catch (e) { return no(''); }
      const p = d.data, edge = [];
      for (let x = 0; x < w; x++) edge.push(x, (h - 1) * w + x);
      for (let y = 1; y < h - 1; y++) edge.push(y * w, y * w + w - 1);
      if (edge.filter(i => p[i * 4 + 3] < 40).length > edge.length * 0.5) return no('it has no background');
      // the colour most of the edge has: the commonest of the edge's colours, in steps of 16
      const bins = new Map(); edge.forEach(i => { if (p[i * 4 + 3] < 200) return; const k = (p[i * 4] >> 4) << 8 | (p[i * 4 + 1] >> 4) << 4 | p[i * 4 + 2] >> 4; const b = bins.get(k) || [0, 0, 0, 0]; b[0]++; b[1] += p[i * 4]; b[2] += p[i * 4 + 1]; b[3] += p[i * 4 + 2]; bins.set(k, b); });
      const top = Array.from(bins.values()).sort((a, b) => b[0] - a[0])[0]; if (!top) return no('');
      const R = top[1] / top[0], G = top[2] / top[0], B = top[3] / top[0], dist = (i) => { const a = p[i * 4] - R, b = p[i * 4 + 1] - G, c = p[i * 4 + 2] - B; return Math.sqrt(a * a + b * b + c * c); };
      const NEAR = 42, RIM = 96;
      if (edge.filter(i => p[i * 4 + 3] >= 200 && dist(i) <= NEAR).length < edge.length * 0.6) return no('its background is not one colour');
      /* A white (or pale) logo on a dark background, often drawn in outline with the background showing inside the
         letters: it would be lost on white paper and on the plate of the top bar. The background goes everywhere, not
         only where it is joined to the edge, and the logo is turned dark: each pixel is as solid as it is far from the
         background's colour, so the thin strokes keep their soft edges. */
      {
        const lum = (i) => p[i * 4] * 0.299 + p[i * 4 + 1] * 0.587 + p[i * 4 + 2] * 0.114; let far = 0, pale = 0, grey = 0;
        // (grey: without a colour of its own, so somewhere between the background and white: the soft edge of a thin white stroke)
        for (let i = 0; i < w * h; i++) { if (p[i * 4 + 3] < 40 || dist(i) <= NEAR) continue; far++; if (lum(i) > 190) pale++; if (Math.max(p[i * 4], p[i * 4 + 1], p[i * 4 + 2]) - Math.min(p[i * 4], p[i * 4 + 1], p[i * 4 + 2]) < 48) grey++; }
        if (R * 0.299 + G * 0.587 + B * 0.114 < 90 && Math.max(R, G, B) - Math.min(R, G, B) < 48 && far >= w * h * 0.003 && grey > far * 0.92 && pale > far * 0.15) {
          const D = Math.sqrt((255 - R) * (255 - R) + (255 - G) * (255 - G) + (255 - B) * (255 - B)) * 0.92; let x0 = w, y0 = h, x1 = -1, y1 = -1;
          for (let i = 0; i < w * h; i++) {
            const a = Math.min(1, dist(i) / D), al = a < 0.08 ? 0 : Math.round(p[i * 4 + 3] * a), inv = (c, b) => 255 - Math.max(0, Math.min(255, a > 0 ? (c - b * (1 - a)) / a : c));
            p[i * 4] = Math.round(inv(p[i * 4], R)); p[i * 4 + 1] = Math.round(inv(p[i * 4 + 1], G)); p[i * 4 + 2] = Math.round(inv(p[i * 4 + 2], B)); p[i * 4 + 3] = al;
            if (al > 24) { const x = i % w, y = (i - x) / w; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
          }
          return this.logoCrop(d, w, h, x0, y0, x1, y1, true);
        }
      }
      const gone = new Uint8Array(w * h), stack = [];
      edge.forEach(i => { if (!gone[i] && (p[i * 4 + 3] < 40 || dist(i) <= NEAR)) { gone[i] = 1; stack.push(i); } });
      while (stack.length) { const i = stack.pop(), x = i % w, y = (i - x) / w; [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1].forEach(j => { if (j >= 0 && !gone[j] && (p[j * 4 + 3] < 40 || dist(j) <= NEAR)) { gone[j] = 1; stack.push(j); } }); }
      // what is left, and whether it could be seen on white
      let n = 0, light = 0, x0 = w, y0 = h, x1 = -1, y1 = -1;
      for (let i = 0; i < w * h; i++) { if (gone[i] || p[i * 4 + 3] < 40) continue; n++; if (p[i * 4] * 0.299 + p[i * 4 + 1] * 0.587 + p[i * 4 + 2] * 0.114 > 225) light++; const x = i % w, y = (i - x) / w; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (n < w * h * 0.005) return no('nothing but its background was found');
      // a white logo (on a dark background) would be lost on white paper and on the plate of the top bar: it is turned dark
      const dark = light > n * 0.85;
      for (let i = 0; i < w * h; i++) {
        if (gone[i]) { p[i * 4 + 3] = 0; continue; }
        // the rim: a pixel beside the background that is part background itself is part clear, in the logo's own colour
        const x = i % w, y = (i - x) / w; if (!((x > 0 && gone[i - 1]) || (x < w - 1 && gone[i + 1]) || (y > 0 && gone[i - w]) || (y < h - 1 && gone[i + w]))) continue;
        const k = dist(i); if (k >= RIM) continue; const a = Math.max(0.15, k / RIM);
        p[i * 4] = Math.max(0, Math.min(255, Math.round((p[i * 4] - R * (1 - a)) / a))); p[i * 4 + 1] = Math.max(0, Math.min(255, Math.round((p[i * 4 + 1] - G * (1 - a)) / a))); p[i * 4 + 2] = Math.max(0, Math.min(255, Math.round((p[i * 4 + 2] - B * (1 - a)) / a))); p[i * 4 + 3] = Math.round(p[i * 4 + 3] * a);
      }
      if (dark) for (let i = 0; i < w * h; i++) { if (!p[i * 4 + 3]) continue; p[i * 4] = 255 - p[i * 4]; p[i * 4 + 1] = 255 - p[i * 4 + 1]; p[i * 4 + 2] = 255 - p[i * 4 + 2]; }
      return this.logoCrop(d, w, h, x0, y0, x1, y1, dark);
    },
    // The picture cut to what is left of it, with a little room around
    logoCrop(d, w, h, x0, y0, x1, y1, dark) {
      const full = document.createElement('canvas'); full.width = w; full.height = h; full.getContext('2d').putImageData(d, 0, 0);
      const pad = 2, cx = Math.max(0, x0 - pad), cy = Math.max(0, y0 - pad), cw = Math.min(w, x1 + pad + 1) - cx, ch = Math.min(h, y1 + pad + 1) - cy;
      const out = document.createElement('canvas'); out.width = cw; out.height = ch; out.getContext('2d').drawImage(full, cx, cy, cw, ch, 0, 0, cw, ch);
      return { cut: true, canvas: out, why: '', dark: !!dark };
    },
    routes: {}, user: null, subTimer: null, current: null, stale: false,
    // Every group and entry of the menu this kind of company has, whatever the login may open (Tab Access, companies.js)
    nav() { return NAV; },
    // Logged in as a student (the choice on the login page), and whether a student opens a screen
    student, studentMay, STUDENT_DOMAIN,
    // The page of the courses of the institute a student belongs to ('' when it has none): where "Join another course" goes
    // The store links of a student's institute ({play, apple}), null for any other login and for an institute that has none
    storeLinks() { const u = this.user; return student() ? STORES[(u && Store.peek(u.id, 'student_site', '')) || Brand.slug()] || {} : null; },
    coursesUrl() { const u = this.user; return COURSES[(u && Store.peek(u.id, 'student_site', '')) || Brand.slug()] || ''; },
    /* A student login runs on the plan of the member who made it: the server hands over that member's subscription
       record (student_cover, students.sql) and it is taken as this login's own. A member who is gone covers nothing. */
    studentCover() {
      if (!student() || !(Sync.isSupabase && Sync.isSupabase())) return Promise.resolve(null);
      const u = this.user;
      // (student_demo, referrals.sql: the free minutes of a demo code, while the login has had nothing else)
      // (practice_offer, practice.sql: what the practice site offers this login, null for a student of an institute; asked with the
      // rest, so that a login that is paid for is not told of free minutes)
      return Promise.all([Companies.rpc('student_cover'), Companies.rpc('student_demo').catch(() => null), Companies.rpc('practice_offer').catch(() => null)]).then(([c, demo, offer]) => {
        if (this.user !== u || !c || c.student !== true) return null;
        u.by = c.by || ''; u.demo = U.num(demo) > 0 ? U.num(demo) : 0;
        // (the practice site: what it costs, and whether this login was paid for before: then it has days, not free minutes)
        const onPractice = String(c.slug || '') === Brand.PRACTICE.slug;
        if (onPractice && offer && typeof offer === 'object' && U.num(offer.price) > 0) { u.offer = { price: U.num(offer.price), days: U.num(offer.days), paid: offer.paid === true, minutes: U.num(offer.minutes) }; if (u.offer.paid) u.demo = 0; }
        // (declined by the trainer, the free minutes over: the dialog that says so offers to ask once more, checkSubscription)
        u.canAsk = c.declined === true && c.can_ask === true;
        // (a trainer who has not approved the registration yet: nothing opens)
        if (c.waiting === true) { this.logout(); Brand.refuse({ waiting: true, by: u.by }); return c; }
        // A student works at the address of the training company and nowhere else: one who is on elsewhere is taken there
        const site = String(c.slug || ''); Store.poke(u.id, 'student_site', site);
        if (Brand.away(site)) { location.replace(Brand.url(site) + location.hash); return c; }
        // (a server that does not send the logo yet leaves what is here)
        if (typeof c.logo === 'string') { const l = /^data:image\//.test(c.logo) ? c.logo : '', z = this.LOGO_SIZES.some(x => x[0] === c.logo_size) ? c.logo_size : ''; if (l !== this.trainerLogo() || z !== String(Store.get('trainer_logo_size', '') || '')) { Store.set('trainer_logo', l, true); Store.set('trainer_logo_size', z, true); this.refreshBar(); } }
        const s = c.sub || (c.by ? null : { registered_at: 1, valid_until: 1 });
        if (s) { ['registered_at', 'valid_until', 'yearly_until', 'full_until'].forEach(k => Store.set(k, U.num(s[k]), true)); if (u.demo && $('#subDlg.locked')) $('#subDlg').remove(); /* drawn before the demo was known: drawn again */ this.checkSubscription(); }
        this.sayValidity(u);
        // (a payment of the practice site that came back, or one that was begun and is not known to be paid yet, is looked at)
        if (onPractice) this.practiceBack(u);
        return c;
      }, () => null);
    },
    /* A student is told, once at each login, how long the login still works: at the bottom right of the screen, for
       twenty seconds (VALID_MS), or until it is tapped. The time is that of student_cover (valid_until: the licence, the
       referral code or the trainer's own time), and for a demo code the minutes that are left. */
    VALID_MS: 20000,
    validityText(until, demo, now) {
      now = now || Date.now();
      // (the minutes that are left of the free ones, by the time the login works till; none when that time is over)
      if (U.num(demo) > 0) { const m = U.num(until) > 1 ? Math.min(Math.ceil(U.num(demo)), Math.ceil((U.num(until) - now) / 60000)) : Math.ceil(U.num(demo)); if (m <= 0) return null; return ['Demo: ' + m + ' minute' + (m === 1 ? '' : 's') + ' left', 'Free practice minutes of a demo code']; }
      const left = U.num(until) - now; if (!(U.num(until) > 1) || left <= 0) return null;
      const days = Math.floor(left / 86400000), hours = Math.floor(left / 3600000), mins = Math.max(1, Math.floor(left / 60000));
      const span = days >= 2 ? days + ' days' : hours >= 2 ? hours + ' hours' : hours === 1 ? '1 hour' : mins + ' minute' + (mins === 1 ? '' : 's');
      return ['Validity left: ' + span, 'Your login works till ' + U.dmy(new Date(U.num(until)))];
    },
    sayValidity(u) {
      if (!student() || this.user !== u) return;
      const ses = Store.session() || {}, mark = u.id + '|' + (ses.at || '');
      try { if (sessionStorage.getItem('blitzbook.validsaid') === mark) return; } catch (e) { /* storage blocked: said at every opening */ }
      const t = this.validityText(Store.get('valid_until', 0), u.demo); if (!t) return;
      try { sessionStorage.setItem('blitzbook.validsaid', mark); } catch (e) { /* as above */ }
      const old = $('#stuValid'); if (old) old.remove();
      const d = document.createElement('div'); d.id = 'stuValid'; d.setAttribute('role', 'status'); d.title = 'Tap to close';
      d.style.cssText = 'position:fixed;right:18px;bottom:18px;z-index:58;max-width:min(320px,86vw);background:rgba(15,23,42,.94);color:#fff;padding:12px 16px;border-radius:14px;box-shadow:0 16px 36px -12px rgba(15,23,42,.7);font-size:14px;line-height:1.35;cursor:pointer';
      d.innerHTML = '<b id="stuValidLeft">' + esc(t[0]) + '</b><div class="small" style="opacity:.85;margin-top:2px">' + esc(t[1]) + '</div>';
      const gone = () => { if (d.isConnected) d.remove(); }; d.onclick = gone; document.body.appendChild(d); setTimeout(gone, this.VALID_MS);
    },
    /* The logo on the screens and papers: the company's own. A student's is that of the training company the login
       belongs to (student_cover, student_licences.sql); the student neither sets nor removes it. */
    trainerLogo() { return String(Store.get('trainer_logo', '') || ''); },
    logo(c) { return student() ? this.trainerLogo() : (c || Store.company()).logo || ''; },
    /* How large the logo shows in the top bar and on the login page of the company's address: '' as before, 'l' large,
       'xl' extra large, 'w' wide and 'xw' very wide: a plate of a set width with the logo in the middle of it (Company Profile > Logo size, with a preview). A student has the size of the training company. */
    LOGO_SIZES: [['', 'Normal'], ['l', 'Large'], ['xl', 'Extra large'], ['w', 'Wide'], ['xw', 'Very wide']],
    logoSize(c) { const z = student() ? String(Store.get('trainer_logo_size', '') || '') : String((c || Store.company()).logoSize || ''); return this.LOGO_SIZES.some(x => x[0] === z) ? z : ''; },
    logoClass(z) { return 'cologo' + (z ? ' sz-' + z : ''); },
    // The company name a login is shown. A student's company has the name the student gave it (Company Profile, or
    // Training > My Companies, traincos.js) while it bills without GST, and that of its practice GST registration after
    coName() { return Store.company().name || ''; },
    // Whether a screen is in the menu this login gets right now (the plan, the role, the company's tabs): shortcuts.js
    menuHas(key, params) { const want = params ? JSON.stringify(params) : ''; return navItems().some(g => (g.items || [g]).some(it => it.key === key && (!want || !it.params || JSON.stringify(it.params) === want))); },
    start() {
      Sync.onApplied = (keys) => this.synced(keys);
      /* Invoices made in this browser while it could not see the server, under numbers that were given to other
         invoices elsewhere meanwhile: both are kept, the ones made here under the next numbers (AppFormat.renumber).
         An invoice open on screen follows its new number, so that Save never writes it over the other one, and the
         user is told: a PDF that already went out carries the old number. */
      Sync.onRenumbered = (moved) => {
        const olds = Object.keys(moved); if (!this.user || !olds.length) return;
        try {
          const inv = global.Invoice && Invoice.inv;
          if (inv && inv.id && inv.kind !== 'challan' && this.current && this.current.route === 'invoice') {
            const now = Store.find('invoices', inv.id);
            if (now && now.no !== inv.no && moved[inv.no] === now.no) { const f = $('#iNo'); if (f && f.value.trim() === inv.no) f.value = now.no; inv.no = now.no; if (now.uid) inv.uid = now.uid; }
          }
        } catch (e) { /* no invoice on screen */ }
        UI.alert(olds.length === 1 ? 'Invoice number changed' : 'Invoice numbers changed',
          (olds.length === 1 ? 'An invoice made here while there was no connection had a number that was given to another invoice on another device in the meantime. Both invoices are kept. The one made here has the next number:'
            : 'Invoices made here while there was no connection had numbers that were given to other invoices on another device in the meantime. All of them are kept. The ones made here have the next numbers:')
          + '\n\n' + olds.map(o => o + '  \u2192  ' + moved[o]).join('\n') + '\n\nIf it was already printed or shared under the old number, print or share it again.');
      };
      // (inside the Android app the app signs the page in again by itself, PortalActivity: nothing is asked here)
      // (mfa: the account logs in with a code as well, Mfa below; the login form asks for it)
      Sync.onAuthLost = (msg, mfa) => { this.logout(); if (!Native.android) UI.alert('Sign in again', msg + (mfa ? '.' : '. Log in with the new password.')); };
      Brand.tidy();
      Sync.ready(); // find out early whether a sync server is there
      window.addEventListener('hashchange', () => this.onHashChange());
      let s = Store.session();
      // A login taken here from blitzbook.co.in (Brand.send): it is on at once, as if it had been typed here
      const hand = Native.android ? null : Brand.take();
      if (hand) {
        const u = Auth.keep(Object.assign({ name: hand.name, phone: hand.phone, email: hand.email, createdAt: hand.createdAt || Date.now(), student: !!hand.student }, hand.student && hand.by ? { by: hand.by } : {}), hand.pw, Store.findUser(hand.phone || hand.email) || (hand.email ? Store.findUser(hand.email) : null));
        if (hand.token && hand.rt) Mfa.rt[hand.token] = hand.rt;
        if (!(s && s.uid === u.id && !this.sessionOver(s))) { Store.setSession(null); s = null; OneDevice.mark(u); this.login(u, hand.token); return; }
      }
      // An invitation link (#join?...): remembered, then Login or Register with the details filled in; a login already on goes on and switches
      const j = Auth.joinFromHash();
      if (j) { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* fine */ } Auth.rememberJoin(j); if (!(s && s.uid && !this.sessionOver(s))) { Auth.start(j); return; } }
      // A trainer's referral link (#ref=CODE) opens Create Account with the code filled in
      const rc = Auth.refFromHash();
      if (rc) {
        try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* fine */ }
        if (!(s && s.uid && !this.sessionOver(s))) { Auth.refCode = rc; Auth.register(); return; }
        UI.toast('You are logged in already. A referral code is for registering a new account: log out first, then open the link again.', 8000);
      }
      // Inside the Android app the login is the app's: whoever is logged in there is not asked to log in again here
      if (s && s.uid && this.sessionOver(s) && Native.android) { s.at = Date.now(); Store.setSession({ uid: s.uid, at: s.at }); }
      if (s && s.uid && this.sessionOver(s)) { Store.setSession(null); Auth.login(); UI.toast('Your 24-hour session is over. Please log in again.', 6000); return; }
      if (s && s.uid) { const u = Store.users().find(x => x.id === s.uid); if (u) { this.resume(u); return; } }
      Auth.login();
    },
    /* A login that is on already, opened at some address: a student's goes to the address of the training company, and
       at such an address nobody but a student is let in (Brand.admit has the rule for a login that is typed). The
       login itself is left as it is: at blitzbook.co.in the trainer is still logged in. */
    resume(u) {
      if (Native.android || !Brand.hosted()) { this.login(u); return; }
      if (u.student) { const site = Store.peek(u.id, 'student_site', ''); if (Brand.away(site)) location.replace(Brand.url(site) + location.hash); else this.login(u); return; }
      // (a login of a company with a name of its own works at that name: Brand.loginSite)
      const own = Store.peek(u.id, 'login_site', '');
      if (Brand.elsewhere(own)) { Brand.send(u, (Store.peek(u.id, 'sync', {}) || {}).token, (Store.peek(u.id, 'mfa', null) || {}).refresh, own); return; }
      // (an admin of the training company works at its address too: Brand.trainerSite)
      const home = Store.peek(u.id, 'trainer_site', '');
      // (... and at no other company's: the address of the trainer is opened, and a login kept at a name of its own,
      // <slug>.blitzbook.co.in, which shares nothing with that address, is ended)
      if (Brand.away(home)) { if (Brand.apart()) Store.setSession(null); location.replace(Brand.url(home) + location.hash); return; }
      if (!Brand.slug() || home === Brand.slug()) { this.login(u); return; }
      const c = Brand.cached();
      if (c && c.training === false) { this.login(u); return; }
      Auth.login();
      Brand.load().then(b => { if (this.user) return; const v = Brand.verdict(false, '', '', b), t = (Store.peek(u.id, 'sync', {}) || {}).token; (v && t ? Brand.trainerSite(u, Brand.asker(t)) : Promise.resolve('')).then(site => { if (this.user) return; if (v && site !== Brand.slug()) { /* (at a name of its own the login that is kept is ended: it is told once, and the page is the students' from then on) */ if (Brand.apart()) Store.setSession(null); Brand.refuse(v); } else this.login(u); }); });
    },
    sessionOver(s) { return !!(s && s.at) && Date.now() - s.at > SESSION_MS; },
    // Signed in from an invitation link: open the company it named (the membership arrives with the company list)
    joined(u, j) {
      Auth.rememberJoin(null);
      const want = String(j.c || '').trim().toLowerCase();
      const others = Companies.list().filter(x => !(x.primary && x.role === 'owner'));
      // By name; else the one company the account was given a role in; else by the role of the invitation
      const c = others.find(x => want && String(x.name || '').trim().toLowerCase() === want) || (others.length === 1 ? others[0] : null) || others.find(x => j.r && x.role === j.r) || null;
      if (!c && !j.again) { j.again = true; Auth.rememberJoin(j); setTimeout(() => { if (this.user === u) Companies.load().then(() => this.joined(u, j), () => this.joined(u, j)); }, 4000); return; }
      if (!c) { UI.toast('The invitation to ' + (j.c || 'the company') + ' was for ' + (j.e || j.p) + ': it opens once that account logs in and the company list has refreshed (Company > Companies).', 9000); return; }
      if ((Store.cid || '') !== c.id) Companies.switchTo(c.id); else UI.toast('You are in ' + (c.name || 'the company'), 3000);
    },
    login(u, token, checked) {
      if (!Terms.accepted(u)) {
        if (!$('.auth')) Auth.login();
        Terms.show(u, () => this.login(u, token), () => { Store.setSession(null); UI.toast('The terms have to be accepted to use BlitzBook.', 5000); });
        return;
      }
      // The session keeps the time of the login; a reload within the 24 hours keeps the clock, a fresh login restarts it
      const was = Store.session(), at = was && was.uid === u.id && was.at ? was.at : Date.now();
      this.user = u; Store.open(u.id, ''); Store.setSession({ uid: u.id, at });
      // Books this browser has never held are on their way until the first round of sync is over (arriving, below)
      if (!checked) { this.booksDue = !Sync.state().epoch; this.wanted = null; }
      clearInterval(this.sessionTimer);
      this.sessionTimer = setInterval(() => { const s = Store.session(); if (s && this.sessionOver(s) && Native.android) { Store.setSession({ uid: s.uid, at: Date.now() }); return; } if (s && this.sessionOver(s)) { this.logout(); UI.toast('Your 24-hour session is over. Please log in again.', 6000); } }, 60000);
      if (token) Sync.setToken(token, Mfa.rt[token] || '');
      // A login the owner removed from the members list is refused before anything is shown (companies.js)
      if (!checked) { Companies.gate(u).then(st => { if (this.user !== u) return; if (st && st.active === false) Companies.deactivated(st); else this.login(u, token, true); }); return; }
      Sub.markRegistered();
      // The company this browser last had open for the account (companies.js); the list itself is refreshed in the background
      const last = Companies.lastCid();
      if (last && Companies.find(last)) Companies.enter(u, last);
      Companies.refresh().then(list => {
        // At a company's own address: that company's books (Brand.open)
        if (this.user === u && Brand.slug() && !Auth.pendingJoin()) { Company.dropFirst(); Brand.open(u, list); return; }
        // An employee (or any member) who has no company of their own and was given exactly one: open it
        if (this.user !== u || Store.cid || Auth.pendingJoin() || !Array.isArray(list)) return;
        const own = list.find(x => x.primary && x.role === 'owner'), others = list.filter(x => !(x.primary && x.role === 'owner'));
        if (others.length === 1 && !(own && own.name) && (!Store.company().name || Companies.ownMoved()) && !Store.list('invoices').length) { Company.dropFirst(); Companies.switchTo(others[0].id); }
      });
      this.shell();
      // A reload or a bookmark opens the screen in the address; otherwise the dashboard
      const t = this.fromHash();
      this.go(t ? t.route : 'dashboard', t ? t.params : undefined);
      const settle = () => {
        if (this.user !== u) return;
        // A company profile is asked for in the account's own books only, and not while an invitation is being followed
        // (a student is asked for nothing: the company is the one of the practice GST registration, training.js)
        // (nor at a company's own address, where the books that open are that company's: Brand.open)
        if (!Store.company().name && !Store.cid && !Auth.pendingJoin() && !student() && !Brand.slug()) Company.edit(true);
        if (student() && global.Training) Training.syncMine();
        this.checkSubscription();
        // Back from Cashfree's payment page (#subscription?link=...), or payments made elsewhere: collect what was bought
        const m = /^#subscription\?link=([^&]+)/.exec(location.hash || '');
        if (m) Payments.finish(decodeURIComponent(m[1])); else if (Sub.pendingLinks().length) Payments.collect(); else Sub.claimGrants().then(g => { if (g.length) Payments.granted(g); });
      };
      // On a browser that has never met the server the books may be on their way: wait for them before
      // asking for a company profile that already exists
      const fresh = !Sync.state().epoch, first = Sync.start(u);
      OneDevice.start(u);
      this.studentCover();
      // (an address that became one of students since this browser last asked)
      if (!student() && !Native.android && Brand.hosted()) Promise.all([Brand.load(), Brand.trainerSite(u, (n, a) => Companies.rpc(n, a))]).then(([b, site]) => {
        if (this.user !== u || student()) return;
        // (at a name of its own, <name>.blitzbook.co.in, the login is ended and the page stays, so that the students' login page is seen there and not left for blitzbook.co.in every time)
        if (b && b.training && site !== Brand.slug()) { if (Brand.apart()) { this.logout(); Brand.refuse(Brand.verdict(false, '', '', b)); } else location.replace(Brand.url('')); }
        // (a trainer works at the address of the students alone: at another company's the login ends)
        else if (Brand.away(site)) { const to = Brand.url(site) + location.hash; if (Brand.apart()) this.logout(); location.replace(to); }
      });
      // (a training company with a name of its own: its students and its trainers go on at the name, logged in: Brand.toName)
      if (!Native.android && Brand.hosted()) (student() ? Promise.resolve(Store.peek(u.id, 'student_site', '')) : Brand.trainerSite(u, (n, a) => Companies.rpc(n, a)).catch(() => '')).then(site => { if (this.user === u && site) Brand.toName(u, Sync.state().token || '', Sync.kept().refresh || '', site); });
      // (a company whose name of its own was set up since this login was typed here: its people go on at the name)
      if (!student() && !Native.android && Brand.hosted()) Brand.loginSite(u, (n, a) => Companies.rpc(n, a)).then(site => { if (this.user === u && !student() && Brand.elsewhere(site)) Brand.send(u, Sync.state().token, Sync.kept().refresh, site); });
      // A referral code the registration could not hand over (Auth.joinTrainer): tried again now
      const rc = Store.peek(u.id, 'refcode', '');
      if (rc && !student() && Auth.hosted()) first.then(() => Sub.withToken((token) => Auth.joinTrainer(u, token, rc))).then(() => { if (this.user !== u) return; this.studentCover(); this.refreshNav(); this.go('dashboard'); UI.toast('You are now a student of ' + (u.by || 'your trainer') + '.', 6000, 'ok'); }, (e) => { if (e && e.final) Store.poke(u.id, 'refcode', ''); });
      // The first round is over, whatever came of it: a screen asked for meanwhile is opened now, or refused aloud from here on
      const arrived = () => { if (this.user !== u) return; this.booksDue = false; this.openWanted(); };
      first.then(arrived, arrived);
      // Signed in from an invitation link: once sync is up (the company list needs the login on the server), fetch the
      // companies - the first look turns the invitation into the membership - and open the one named
      const join = Auth.pendingJoin();
      if (join) first.then(() => { if (this.user === u) Companies.load().then(() => this.joined(u, join), () => this.joined(u, join)); });
      if (fresh) first.then(() => { if (this.user === u) { this.refresh(); settle(); } }); else settle();
    },
    logout() { OneDevice.stop(); if (global.Bell) Bell.stop(); clearTimeout(this.subTimer); clearInterval(this.sessionTimer); Sync.stop(); if (global.Aside) Aside.unmount(); Store.setSession(null); this.user = null; document.documentElement.classList.remove('student'); this.booksDue = false; this.wanted = null; Store.uid = null; Store.cid = ''; Store.account = null; this.current = null; $('#dialogs').innerHTML = ''; this.lastHash = ''; try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* fine */ } Auth.login(); },
    // Logout chosen by the user. Inside the Android app the portal is one of the app's screens, signed in by the app:
    // the app is told, logs out too and shows its login screen (PortalActivity, BlitzNative.logout)
    signOut() { OneDevice.leave(); this.logout(); Native.appLogout(); },
    /* The Master Admin goes on as another login, with the session the server made for it (functions/loginas) and no
       password: the login that is on here is logged out, and the other is on as if it had been typed. Its session is
       renewed by what the server gave (Mfa.rt), since this browser has no password of it. r: { token, rt, user }. */
    loginAs(r) {
      const su = r.user || {}, was = Store.findUser(su.phone || su.email) || (su.email ? Store.findUser(su.email) : null);
      const pw = (was && was.password) || Array.from({ length: 4 }, () => U.uid() + U.uid()).join('').replace(/[^0-9a-f]/gi, '0').toLowerCase().slice(0, 64).padEnd(64, '0');
      OneDevice.leave(); this.logout();
      const u = Auth.keep({ name: su.name || '', phone: su.phone || '', email: su.email || '', createdAt: su.createdAt || Date.now(), student: false }, pw, was);
      if (r.rt) Mfa.rt[r.token] = r.rt;
      Store.setSession(null); OneDevice.mark(u); this.login(u, r.token);
    },
    identity() { return this.user.phone || String(this.user.email || '').replace(STUDENT_DOMAIN, '') || ''; },
    shell() {
      // Inside the Android app the portal is one of the app's screens: the app has its own Logout, company, login and
      // theme, so nothing is put in the bar (no BlitzBook mark, bell, currency, company, login, theme or Logout) and the
      // bar itself, menu and all, is not shown (.appbar.inapp, css/app.css)
      const inApp = Native.android;
      $('#root').innerHTML =
        '<header class="appbar' + (inApp ? ' inapp' : '') + '">' + (inApp ? '' : '<a class="brandmark" id="homeBtn" href="#dashboard" draggable="false" title="' + esc(home().t) + '">' + BRAND + '</a>') +
        '<nav class="nav" id="nav" aria-label="Main">' + navHtml() + '</nav>' +
        '<div class="bar-right">' + (Native.shell ? '' : '<span class="dlgroup" id="dlApp"><button class="navlink dl" id="dlAndroid" title="Download the BlitzBook Android app (APK)">' + icon('android') + '</button>' +
          '<button class="navlink dl" id="dlIos" title="BlitzBook on iPhone / iPad">' + icon('apple') + '</button></span>') +
        // What waits for this login: requests to approve, one's own that were decided, the policy to read (hr.js)
        (inApp ? '' : '<button class="navlink fxb" id="fxBtn" title="Show amounts in another currency"></button>' +
        '<button class="navlink bell" id="bellBtn" title="Notifications">' + icon('bell') + '<span class="belln hidden" id="bellN"></span></button>') +
        (inApp ? '' : '<button class="cochip" id="barCo" title="Switch company / Company Profile"><span class="avatar" id="barAv"></span><span class="nm" id="barSub"></span></button>' +
        // Whose login this is
        '<span class="userchip" id="barUser">' + icon('user') + '<span class="nm" id="barUserNm"></span></span>' +
        '<button class="navlink theme" id="themeBtn" title="Dark / light mode"></button>') +
        // Settings: the invoice's fields, shortcuts, users and roles, tab access, the businesses and their tabs, AI access (settings.js)
        (inApp ? '' : '<button class="navlink gear" id="gearBtn" data-tip="Settings" aria-label="Settings">' + icon('gear') + '</button>') +
        (inApp ? '' : '<button class="navlink logout" id="logoutBtn" title="Logout">' + icon('logout') + '<span>Logout</span></button>') + '</div></header>' +
        '<main class="main" id="view"></main>';
      if ($('#homeBtn')) $('#homeBtn').onclick = (e) => { if (ownClick(e, e.currentTarget)) return; e.preventDefault(); this.go('dashboard'); };
      if ($('#dlAndroid')) { $('#dlAndroid').onclick = () => GetApp.android(); $('#dlIos').onclick = () => GetApp.ios(); GetApp.titles(); }
      if ($('#themeBtn')) $('#themeBtn').onclick = () => Theme.toggle();
      if ($('#gearBtn')) $('#gearBtn').onclick = () => this.go('settings');
      if ($('#fxBtn')) $('#fxBtn').onclick = () => Currency.pick();
      if ($('#bellBtn')) $('#bellBtn').onclick = () => { if (global.HR && HR.bell) HR.bell(); };
      this.bellIds = null;
      if (global.Bell) Bell.start();
      Theme.apply();
      if ($('#barCo')) $('#barCo').onclick = () => { if (Companies.canSwitch()) Companies.switcher(); else Company.edit(false); };
      if ($('#logoutBtn')) $('#logoutBtn').onclick = () => UI.confirm('Logout', 'Do you want to logout?', () => this.signOut(), 'Logout');
      $('#nav').dataset.keys = navKeys();
      this.wireNav();
      this.refreshBar();
      if (global.Aside) Aside.mount();
    },
    // The drop-down groups: open on hover with a mouse, on a tap otherwise; a click elsewhere, Escape, a resize
    // or a scroll closes them. The menu is positioned on the page so the scrolling bar on a phone does not clip it.
    wireNav() {
      const nav = $('#nav');
      $$('[data-go]', nav).forEach(el => el.onclick = (e) => { e.stopPropagation(); this.closeMenus(); if (ownClick(e, el)) return; e.preventDefault(); this.go(el.dataset.go, el.dataset.params ? JSON.parse(el.dataset.params) : undefined); });
      $$('.navgrp', nav).forEach(g => {
        const btn = $('.grp', g);
        // A click on a group opened by the mouse hovering over it leaves it open; a tap (no hover) toggles it
        btn.onclick = (e) => { e.stopPropagation(); const open = g.classList.contains('open'); if (open && g.hovered) return; this.closeMenus(); if (!open) this.openMenu(g); };
        g.addEventListener('pointerenter', e => { if (e.pointerType !== 'mouse') return; g.hovered = true; clearTimeout(this.menuTimer); if (!g.classList.contains('open')) { this.closeMenus(); this.openMenu(g); } });
        g.addEventListener('pointerleave', e => { if (e.pointerType !== 'mouse') return; g.hovered = false; clearTimeout(this.menuTimer); this.menuTimer = setTimeout(() => this.closeMenus(), 180); });
      });
      // A menu inside a menu (GST and Income Tax in Training): beside its line, on the side that has room; under it on a phone
      $$('.navsub', nav).forEach(s => {
        const b = $('.sub', s), shut = (o) => { o.classList.remove('open'); $('.sub', o).setAttribute('aria-expanded', 'false'); }, set = (on) => { if (on) $$('.navsub.open', nav).forEach(o => { if (o !== s && !o.contains(s)) shut(o); }); else $$('.navsub.open', s).forEach(shut); s.classList.toggle('open', on); b.setAttribute('aria-expanded', on ? 'true' : 'false');
          if (on) { const m = $('.navsubmenu', s); s.classList.remove('left'); if (m.getBoundingClientRect().right > window.innerWidth - 8) s.classList.add('left'); }
          // (on a phone it opens under its line and widens the menu, which is placed again to stay on the screen)
          const g = s.closest('.navgrp'); if (g && g.classList.contains('open')) this.openMenu(g); };
        b.onclick = (e) => { e.stopPropagation(); const open = s.classList.contains('open'); if (open && s.hovered) return; set(!open); };
        s.addEventListener('pointerenter', e => { if (e.pointerType !== 'mouse') return; s.hovered = true; clearTimeout(s.timer); set(true); });
        s.addEventListener('pointerleave', e => { if (e.pointerType !== 'mouse') return; s.hovered = false; clearTimeout(s.timer); s.timer = setTimeout(() => set(false), 180); });
      });
      if (!this.menusWired) {
        this.menusWired = true;
        document.addEventListener('click', () => this.closeMenus());
        document.addEventListener('keydown', e => { if (e.key === 'Escape') this.closeMenus(); });
        window.addEventListener('resize', () => this.closeMenus());
        nav.addEventListener('scroll', () => $$('#nav .navgrp.open').forEach(g => this.openMenu(g))); // the bar scrolled: the menu follows its group
      }
    },
    openMenu(g) {
      g.classList.add('open'); $('.grp', g).setAttribute('aria-expanded', 'true');
      const m = $('.navmenu', g), r = g.getBoundingClientRect();
      m.style.top = r.bottom + 'px';
      m.style.left = Math.max(8, Math.min(r.left, window.innerWidth - m.offsetWidth - 8)) + 'px';
    },
    closeMenus() { $$('#nav .navgrp.open').forEach(g => { g.classList.remove('open'); $('.grp', g).setAttribute('aria-expanded', 'false'); }); $$('#nav .navsub.open').forEach(s => { s.classList.remove('open'); $('.sub', s).setAttribute('aria-expanded', 'false'); }); },
    /* The name of the login as it is shown. In somebody's company it is the name on the login's employee record there
       (HR > Employees: the record with the login's mobile number or email), so a name HR or an admin corrects is the
       name the person sees and signs with; otherwise the name the account was registered with. */
    // (when two records carry the login's mobile number or email, neither is taken for it: the account's own name stands)
    myName() { const u = this.user; if (!u) return ''; let e = null; try { if (Store.cid && global.HR) { const ph = String(u.phone || '').trim(), em = String(u.email || '').trim().toLowerCase(), l = ph || em ? HR.employees(true).filter(x => (ph && String(x.phone || '').trim() === ph) || (em && String(x.email || '').trim().toLowerCase() === em)) : []; e = l.length === 1 ? l[0] : null; } } catch (x) { e = null; } return String((e && e.name) || u.name || '').trim(); },
    /* My Profile (the name in the top bar, or "Logged in" on the dashboard): what the company keeps of the login, to
       read. Nothing is changed here: a member's details are HR's and the admins' to change (HR > Employees). */
    profile() {
      const u = this.user; if (!u) return; let e = null; try { e = global.HR ? HR.myEmployee() : null; } catch (x) { e = null; }
      const co = Store.company().name || Companies.currentName() || '', mgr = e && e.managerId && HR.employee(e.managerId), sh = e ? HR.shiftOf(e) : null, role = Store.cid ? Companies.memberLabel() : 'Owner';
      const rows = [['Name', this.myName()], ['Company', co], ['Role', role]].concat(e ? [['Employee code', e.code], ['Designation', e.designation], ['Department', e.department], ['Reporting manager', mgr ? mgr.name + (mgr.designation ? ' · ' + mgr.designation : '') : ''], ['Date of joining', e.doj], ['Shift', sh ? sh.start + ' to ' + sh.end : '']] : []).concat([['Mobile', (e && e.phone) || u.phone], ['Email', (e && e.email) || u.email], ['Login', this.identity()]]).filter(r => String(r[1] || '').trim());
      UI.modal({ title: 'My Profile', body: '<div class="kv" id="myProfile">' + rows.map(r => '<div class="row" style="display:flex;gap:12px;padding:7px 0;border-bottom:1px solid var(--line, #e5e7eb)"><span class="muted" style="flex:0 0 42%">' + esc(r[0]) + '</span><b style="flex:1;min-width:0;overflow-wrap:anywhere">' + esc(r[1]) + '</b></div>').join('') + '</div>' +
        '<div class="hint" style="margin-top:12px">' + (Store.cid ? 'These details are kept by ' + esc(co || 'the company') + ' and cannot be changed here. To correct one, ask HR or an admin (HR > Employees).' : e ? 'Your details as an employee are on your record under HR > Employees.' : 'The name, mobile number and email your account was registered with.') + '</div>',
        buttons: [{ label: 'Close', cls: 'outline' }] });
    },
    refreshBar() {
      if (!this.user || !$('#nav')) return;
      const c = Store.company(), name = student() ? this.coName() : c.name || Companies.currentName() || '';
      document.documentElement.classList.toggle('student', student());
      // The company and the login are not in the bar inside the Android app (shell)
      if ($('#barSub')) {
        $('#barSub').textContent = (name || (student() ? 'Practice books' : 'Set up company')) + (Store.cid ? ' · ' + Companies.memberLabel() : '');
        $('#barAv').textContent = ((name || this.user.name || 'B').trim()[0] || 'B').toUpperCase();
        $('#barCo').title = Companies.canSwitch() ? 'Switch company / Company Profile' : 'Company Profile';
      }
      GetApp.titles();
      // The currency the amounts are shown in, with its rate
      if (global.Currency) Currency.apply();
      if ($('#fxBtn') && global.Currency) { const f = U.fx, b = $('#fxBtn'); b.textContent = f ? f.code : '₹'; b.classList.toggle('on', !!f); b.title = f ? 'Amounts are shown in ' + f.code + ' at 1 ' + f.code + ' = ' + U.inr(f.rate) + '. Tap to change.' : 'Show amounts in another currency'; }
      // The bell: how many notices wait; a toast when one arrives while the portal is open
      if ($('#bellN') && global.HR && HR.notices) {
        let l = []; try { l = HR.notices(); } catch (e) { l = []; }
        const n = $('#bellN'), ids = l.map(x => x.id), key = (Store.cid || 'own');
        n.textContent = l.length > 99 ? '99+' : String(l.length); n.classList.toggle('hidden', !l.length); $('#bellBtn').classList.toggle('on', l.length > 0);
        $('#bellBtn').title = l.length ? l.length + ' notification' + (l.length === 1 ? '' : 's') : 'Notifications';
        if (this.bellIds && this.bellIds.key === key) { const fresh = l.filter(x => !this.bellIds.ids.includes(x.id)); if (fresh.length) UI.toast(fresh.length === 1 ? fresh[0].title : fresh.length + ' new notifications', 6000); }
        this.bellIds = { key, ids };
      }
      // Inside the Android app the bar is the app's own: the app is given the notices, for its bell and for the phone's notifications
      if (Native.android && global.HR && HR.notices) { let l = []; try { l = HR.notices(); } catch (e) { l = []; } Native.notices(l); }
      const who = this.myName() || this.identity();
      if ($('#barUser')) { $('#barUserNm').textContent = who; $('#barUser').title = 'Logged in as ' + who + (this.identity() && this.identity() !== who ? ' (' + this.identity() + ')' : '') + ' · tap for My Profile'; $('#barUser').style.cursor = 'pointer'; $('#barUser').onclick = () => this.profile(); }
      if ($('#heroUser') && !student()) $('#heroUser').textContent = 'Logged in: ' + who;
      // The company's own logo takes the place of the BlitzBook mark
      const logo = this.logo(c), size = this.logoSize(c), mark = logo ? '<img class="' + this.logoClass(size) + '" src="' + esc(logo) + '" alt="' + esc(name || 'Dashboard') + '">' : BRAND, home = $('#homeBtn');
      if (home && home.dataset.logo !== size + '|' + logo) { home.dataset.logo = size + '|' + logo; home.innerHTML = mark; }
    },
    // The top navigation follows the subscription kind (every screen, or invoicing only on an invoice pack)
    refreshNav() {
      const nav = $('#nav'); if (!nav) return;
      const want = navKeys();
      if (nav.dataset.keys === want) return;
      nav.dataset.keys = want;
      nav.innerHTML = navHtml();
      this.wireNav();
      if (this.current) this.markNav(this.current.route, this.current.params);
    },
    // Highlights the current screen in the top navigation (the item and its group) and scrolls the group into
    // view on narrow screens. An item with parameters (Credit Notes) is the one open when those parameters match.
    markNav(route, params) {
      const nav = $('#nav'); if (!nav) return;
      params = params || {};
      const hit = (el) => { if (el.dataset.go !== route) return false; if (!el.dataset.params) return true; const p = JSON.parse(el.dataset.params); return Object.keys(p).every(k => String(params[k]) === String(p[k])); };
      let on = null;
      $$('[data-go]', nav).forEach(el => { const h = hit(el); el.classList.toggle('active', h); if (h) { el.setAttribute('aria-current', 'page'); on = el; } else el.removeAttribute('aria-current'); });
      $$('.navgrp', nav).forEach(g => $('.grp', g).classList.toggle('active', !!$('.navitem.active', g)));
      $$('.navsub', nav).forEach(s => $('.sub', s).classList.toggle('on', !!$('.navitem.active', s)));
      if ($('#gearBtn')) $('#gearBtn').classList.toggle('active', !!global.Settings && Settings.has(route));
      const top = on && on.closest('.navgrp') ? $('.grp', on.closest('.navgrp')) : on;
      if (top) nav.scrollLeft = top.offsetLeft - (nav.clientWidth - top.offsetWidth) / 2;
    },
    go(route, params) {
      // (a student login has no Dashboard: STUDENT_DASH)
      if (route === 'dashboard' && noDash()) { const h = home(); route = h.route; params = h.params; }
      const fn = this.routes[route];
      if (!fn || appOff(route)) { UI.toast('Screen not available: ' + route); if (!this.current && fn) this.go('dashboard'); return; }
      if (global.Currency) Currency.apply();
      if (global.Business && Business.routeOff(route, params)) { this.refuse(route, params, 'This tab is turned off for this company (Settings > Features & Buttons, or Businesses & Tabs)'); if (!this.current) route = 'dashboard'; else return; }
      if (!Companies.mayOpen(route) || Companies.routeOff(route, params)) { this.refuse(route, params, route === 'training' && !Companies.trains() ? 'Training is not part of this company' : student() && !studentMay(route) ? 'A student login opens the accounts and the training screens only. Log in as Member for the rest.' : 'Your role in this company (' + Companies.roleLabel() + ') does not open this screen'); if (!this.current) route = 'dashboard'; else return; }
      if (!DIALOGS.includes(route)) { window.scrollTo(0, 0); this.markNav(route, params); this.current = { route, params: params || {} }; this.stale = false; $('#view').classList.remove('still'); this.setHash(route, params || {}); }
      fn(params || {});
      this.refreshBar();
    },
    /* A screen that does not open. On a browser (or a phone's app) that has never held these books the first sync is
       still bringing them: what the company does and what the role may open are not known yet, so a screen asked for
       by an address or by a tile of the Android app (#rorder, #hotel ...) would be refused wrongly. It is kept instead
       (wanted) and opened when the books have arrived (synced, below), if the dashboard is still what is shown. */
    arriving() { try { return !!this.user && (!!this.booksDue || (!!Sync.running && !Sync.state().epoch)); } catch (e) { return false; } },
    openWanted() { const w = this.wanted; if (!w || this.arriving()) return false; this.wanted = null; if (!this.current || !atHome() || $('#dialogs').children.length) return false; this.go(w.route, w.params); return !atHome(); },
    refuse(route, params, msg) { if (route !== 'dashboard' && this.arriving()) { this.wanted = { route, params }; return; } UI.hold = 0; UI.toast(msg, 4000); },
    /* Every screen has its own address: #sales, #invoice?id=..., #contacts?type=Supplier, #salesReport?from=..&to=..
       so the back button, a reload and a bookmark land on the screen itself. Only plain values travel in the
       address; a report period goes as from / to / label and comes back as a range. Dialogs leave the address alone. */
    hashOf(route, params) {
      const q = new URLSearchParams();
      Object.keys(params || {}).forEach(k => {
        const v = params[k];
        if (k === 'print' || v == null || v === '') return;
        if (k === 'range' && v && v.from) { q.set('from', v.from); q.set('to', v.to); if (v.label) q.set('label', v.label); return; }
        if (typeof v === 'object') return;
        q.set(k, String(v));
      });
      const s = q.toString();
      return '#' + route + (s ? '?' + s : '');
    },
    setHash(route, params) {
      const h = this.hashOf(route, params);
      if (location.hash === h) return;
      this.lastHash = h;
      try { location.hash = h; } catch (e) { /* no history available */ }
    },
    // {route, params} behind the current address, null when there is none
    fromHash() {
      const h = String(location.hash || '').replace(/^#/, '');
      if (!h) return null;
      const at = h.indexOf('?'), route = at < 0 ? h : h.slice(0, at), params = {};
      if (!this.routes[route] || DIALOGS.includes(route)) return null;
      new URLSearchParams(at < 0 ? '' : h.slice(at + 1)).forEach((v, k) => { params[k] = v; });
      if (params.from && params.to && global.Reports && Reports.rangeOf) { params.range = Reports.rangeOf(params.from, params.to, params.label); delete params.from; delete params.to; delete params.label; }
      return { route, params };
    },
    // The address changed by itself (back / forward, a typed address): open that screen
    onHashChange() {
      if (!this.user) return;
      if (location.hash === this.lastHash) return;
      this.lastHash = location.hash;
      const t = this.fromHash();
      if (t) this.go(t.route, t.params); else if (!location.hash || location.hash === '#') this.go('dashboard');
    },
    // Draws the current screen again in place, after records arrived from another device
    refresh() {
      this.stale = false;
      if (!this.user || !this.current) return;
      const y = window.scrollY;
      $('#view').classList.add('still');
      this.routes[this.current.route](this.current.params);
      this.refreshBar();
      window.scrollTo(0, y);
    },
    synced(keys) {
      if (!this.user) return;
      if (keys.includes('sub')) this.checkSubscription();
      if (global.Currency) Currency.apply();
      this.refreshBar();
      if (keys.includes('company') || keys.includes('biz') || keys.includes('roles') || keys.includes('hr')) this.refreshNav(); // the Manpower tab follows the type of services business; About Company the website of HR Settings
      // The screen that was asked for before the books were here (refuse, above)
      if (this.openWanted()) return;
      // Never redraw under a dialog or over an invoice being typed; those screens pick the data up when next opened
      if (this.current && this.current.route === 'invoice') return;
      if ($('#dialogs').children.length) { this.stale = true; return; }
      this.refresh();
    },
    // Every screen draws through here; the Recent panel beside it follows the screen (js/aside.js)
    view(html) { $('#view').innerHTML = html; if (global.Settings && this.current) Settings.strip($('#view'), this.current.route, this.current.params); if (global.Aside) Aside.render(this.current ? this.current.route : 'dashboard'); UI.rails($('#view')); return $('#view'); },
    // Inside the Android app a portal screen is opened from a tile of the app's own dashboard and the app's bar has the
    // arrow back to it (PortalActivity), so "Back to Dashboard" is left out there: the portal's dashboard is not the app's
    // (a student login goes back to its home, Training Home, and has no Back on that screen itself)
    header(title, extraHtml) { return (Native.android || (noDash() && atHome()) ? '' : '<div class="page-h"><button class="back" data-back>‹ Back to ' + esc(home().t) + '</button></div>') + '<div class="page-h"><h2>' + esc(title) + '</h2>' + (extraHtml || '') + '</div>'; },
    wireBack(root) { $$('[data-back]', root).forEach(b => b.onclick = () => this.go('dashboard')); },
    checkSubscription() {
      clearTimeout(this.subTimer);
      this.refreshNav();
      if (Sub.isActive()) {
        // A time plan runs out at a known moment; an invoice pack only when its invoices are used, which the saves report
        if (Sub.isTimeActive()) { const left = Sub.expiresAt() - Date.now(); this.subTimer = setTimeout(() => this.checkSubscription(), Math.max(1000, Math.min(left + 500, 6 * 3600 * 1000))); }
        if ($('#subDlg.locked')) { $('#subDlg').remove(); this.go('dashboard'); }
        return;
      }
      // A student login buys nothing: it runs on the plan of the member who made it
      if (student() && Store.peek(this.user.id, 'student_site', '') === Brand.PRACTICE.slug) { if (!$('#subDlg')) this.practiceDialog(); return; }
      if (student()) { if (!$('#subDlg')) { const courses = this.user.demo ? COURSES[Store.peek(this.user.id, 'student_site', '')] : ''; const bg = UI.modal(courses ? { title: 'Your free ' + this.user.demo + ' minutes are over', body: '<p>We hope you liked the practice. To go on, join our courses:</p><p style="overflow-wrap:anywhere"><a href="' + esc(courses) + '" target="_blank" rel="noopener"><b>' + esc(courses) + '</b></a></p><p>Once you have joined, your trainer' + (this.user.by ? ' (' + esc(this.user.by) + ')' : '') + ' adds a licence to this login, and you log in again. Your practice is kept.</p>', buttons: [{ label: 'Join our Courses', cls: 'green', onClick: () => { global.open(courses, '_blank', 'noopener'); return false; } }].concat(this.user.canAsk ? [{ label: 'Ask for approval again', cls: 'blue', onClick: () => { const u = this.user; Sub.withToken((token) => Auth.askAgain(token)).then(j => { if (this.user !== u) return; this.logout(); Brand.requested(j.by || u.by); }, e => UI.toast(e.message || 'No connection', 7000)); return false; } }] : [], [{ label: 'Logout', cls: 'red', onClick: () => this.logout() }]) } : { title: 'This student login is not active', body: '<p>A student login works for 30 days with a student licence. This one has none, or its 30 days are over. Ask your trainer' + (this.user.by ? ' (' + esc(this.user.by) + ')' : '') + ' to add a licence, then log in again. Your practice is kept.</p>', buttons: [{ label: 'Enter a referral code', cls: 'outline', onClick: () => { Auth.joinAgain(); return false; } }, { label: 'Logout', cls: 'red', onClick: () => this.logout() }] }); bg.id = 'subDlg'; bg.classList.add('locked'); } return; }
      Subscription.dialog(true);
    },
    /* ---- The practice site (Brand.PRACTICE, server/supabase/practice.sql). A login of it that has no time left is
       asked to pay: the price and the days are the server's (practice_offer), the order is Cashfree's (functions/
       cashfree, plan "practice"), whose checkout comes back to this address with #dashboard?paid=<order>. The order
       is kept with the account until it is known to be paid or given up, so a page that never came back is asked of too. */
    practiceOffer(u) {
      return Companies.rpc('practice_offer').then(o => { if (o && typeof o === 'object' && U.num(o.price) > 0) { u.offer = { price: U.num(o.price), days: U.num(o.days), paid: o.paid === true, minutes: U.num(o.minutes) }; return u.offer; } return null; }, () => null);
    },
    practiceDialog() {
      const u = this.user, P = Brand.PRACTICE, o = u.offer || { price: P.price, days: P.days, paid: false, minutes: u.demo || P.minutes }, rs = '₹' + o.price;
      const bg = UI.modal({ title: o.paid ? 'Your ' + o.days + ' days are over' : 'Your free ' + (o.minutes || P.minutes) + ' minutes are over',
        body: '<p>' + (o.paid ? 'To go on practising, take ' + o.days + ' days more.' : 'We hope you liked the practice. To go on, take ' + o.days + ' days.') + '</p><p style="font-size:22px;margin:6px 0"><b id="prPrice">' + esc(rs) + '</b> <span class="small muted">for ' + o.days + ' days</span></p><p class="small muted">Paid online by UPI, card or net banking. The ' + o.days + ' days start when the payment is in, and your practice is kept.</p><div class="hint" id="prNote"></div>',
        buttons: [{ label: 'Pay ' + rs, cls: 'green', onClick: (m) => { this.practicePay(m); return false; } }, { label: 'I have paid', cls: 'outline', onClick: (m) => { this.practiceBack(u, m, true); return false; } }, { label: 'Logout', cls: 'red', onClick: () => this.logout() }] });
      bg.id = 'subDlg'; bg.classList.add('locked');
      // (told the server's figures when they come later than the dialog)
      if (!u.offer) this.practiceOffer(u).then(x => { if (x && this.user === u && bg.isConnected && (x.price !== o.price || x.days !== o.days || x.paid !== o.paid)) { bg.remove(); this.practiceDialog(); } });
    },
    practicePay(m) {
      const u = this.user, note = $('#prNote', m), btn = $('.mf .btn', m);
      if (btn.disabled) return; btn.disabled = true; note.textContent = 'Opening the payment page…';
      Sub.callPayments('link', { plan: 'practice' }).then(r => {
        if (this.user !== u) return;
        if (!r || !r.link_url) throw new Error('The payment page could not be opened');
        Store.poke(u.id, 'practice_order', r.link_id);
        location.href = r.link_url;
      }).catch(e => { btn.disabled = false; note.textContent = ''; UI.toast(e.message || 'No connection', 7000); });
    },
    // Whether the order that is kept (or the one the address names) is paid: the login goes on then. say: asked by hand
    practiceBack(u, m, say) {
      const inHash = /[?&]paid=([A-Za-z0-9_]+)/.exec(String(location.hash || '')), order = (inHash && inHash[1]) || Store.peek(u.id, 'practice_order', '');
      if (inHash) { try { history.replaceState(history.state, '', location.pathname + location.search + '#dashboard'); } catch (e) { /* stays */ } }
      const note = m ? $('#prNote', m) : null;
      if (!order) { if (say) UI.toast('No payment of this login is known here. Press Pay to make one.', 6000); return Promise.resolve(false); }
      if (this.practiceAsking === order) return Promise.resolve(false);
      this.practiceAsking = order; if (note) note.textContent = 'Asking whether the payment is in…';
      return Sub.callPayments('status', { link_id: order }).then(r => {
        if (this.user !== u) return false;
        if (r && r.paid) {
          Store.poke(u.id, 'practice_order', ''); u.offer = null; u.demo = 0;
          UI.toast('Payment received. Thank you! Your practice is open.', 7000, 'ok');
          return this.studentCover().then(() => true);
        }
        // (an order that can be paid no more is let go; one that is open is asked of again)
        if (r && ['EXPIRED', 'CANCELLED'].includes(r.status)) Store.poke(u.id, 'practice_order', '');
        if (note) note.textContent = ''; if (say || inHash) UI.toast('The payment is not in yet' + (r && r.status && r.status !== 'ACTIVE' ? ' (' + String(r.status).toLowerCase() + ')' : '') + '. If you have paid, wait a minute and press I have paid.', 8000);
        return false;
      }, e => { if (note) note.textContent = ''; if (say) UI.toast(e.message || 'No connection', 7000); return false; }).then(x => { this.practiceAsking = ''; return x; });
    },
    // Invoice-pack accounts only make invoices and notes: saved documents are not changed or deleted
    lite() { return Sub.isLite(); }
  };

  /* The name of whatever carries data-tip, shown beside it while the mouse is over it or the keyboard is on it. Drawn on
     the page rather than with a ::after of the button: a list's frame scrolls sideways and would cut such a label off.
     Above the button when there is room, below it otherwise; gone on a click, a scroll, or when the pointer leaves. */
  const Tip = {
    el: null, on: null,
    show(t) {
      const text = t.getAttribute('data-tip'); if (!text) return;
      if (!this.el) { this.el = document.createElement('div'); this.el.className = 'tip'; this.el.setAttribute('role', 'tooltip'); }
      const el = this.el; el.textContent = text; el.classList.remove('show'); document.body.appendChild(el); this.on = t;
      const r = t.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight, above = r.top - h - 8 >= 4;
      el.style.left = Math.max(6, Math.min(r.left + r.width / 2 - w / 2, window.innerWidth - w - 6)) + 'px';
      el.style.top = (above ? r.top - h - 8 : r.bottom + 8) + 'px';
      el.classList.toggle('below', !above); el.classList.add('show');
    },
    hide() { if (this.el) this.el.remove(); this.on = null; },
    init() {
      document.addEventListener('pointerover', e => { if (e.pointerType === 'touch') return; const t = e.target.closest && e.target.closest('[data-tip]'); if (t === this.on) return; if (t) this.show(t); else this.hide(); });
      document.addEventListener('pointerdown', () => this.hide(), true);
      document.addEventListener('focusin', e => { const t = e.target.closest && e.target.closest('[data-tip]'); if (t && t.matches(':focus-visible')) this.show(t); });
      document.addEventListener('focusout', () => this.hide());
      window.addEventListener('scroll', () => this.hide(), true);
      document.addEventListener('keydown', e => { if (e.key === 'Escape') this.hide(); });
    }
  };
  Tip.init();

  /* A small menu drawn on the page beside what opened it (a row's Actions button):
     items = [{ ic, svg, t, cls, disabled, run }]. Under the opener when there is room, above it otherwise; a click
     elsewhere, Escape, a scroll or a resize shuts it. Arrow keys move through it. */
  const Pop = {
    el: null, from: null,
    open(at, items) {
      this.close(); Tip.hide();
      const el = document.createElement('div'); el.className = 'popmenu'; el.setAttribute('role', 'menu');
      el.innerHTML = items.map((it, i) => it.sep ? '<div class="popsep"></div>' : '<button type="button" role="menuitem" class="popitem' + (it.cls ? ' ' + it.cls : '') + '" data-i="' + i + '"' + (it.disabled ? ' disabled' : '') + '>' + (it.svg || (it.ic ? icon(it.ic) : '<span class="ic"></span>')) + '<span>' + esc(it.t) + '</span></button>').join('');
      document.body.appendChild(el); this.el = el; this.from = at && at.nodeType ? at : null;
      const r = this.from ? this.from.getBoundingClientRect() : { left: at.x, right: at.x, top: at.y, bottom: at.y }, w = el.offsetWidth, h = el.offsetHeight;
      el.style.left = Math.max(6, Math.min(this.from ? r.right - w : r.left, window.innerWidth - w - 6)) + 'px';
      el.style.top = (r.bottom + 4 + h <= window.innerHeight - 6 ? r.bottom + 4 : Math.max(6, r.top - h - 4)) + 'px';
      if (this.from) this.from.setAttribute('aria-expanded', 'true');
      $$('.popitem', el).forEach(b => b.onclick = (e) => { e.stopPropagation(); const it = items[+b.dataset.i]; this.close(); if (it && it.run) it.run(); });
      el.addEventListener('keydown', e => { const l = $$('.popitem:not(:disabled)', el), i = l.indexOf(document.activeElement); if (e.key === 'ArrowDown') { e.preventDefault(); (l[i + 1] || l[0]).focus(); } else if (e.key === 'ArrowUp') { e.preventDefault(); (l[i - 1] || l[l.length - 1]).focus(); } });
    },
    close() { if (this.from) this.from.setAttribute('aria-expanded', 'false'); if (this.el) this.el.remove(); this.el = null; this.from = null; },
    init() {
      document.addEventListener('click', () => this.close());
      document.addEventListener('keydown', e => { if (e.key === 'Escape' && this.el) { const f = this.from; this.close(); if (f) f.focus(); } });
      window.addEventListener('scroll', (e) => { if (this.el && !(e.target && e.target.closest && e.target.closest('.popmenu'))) this.close(); }, true);
      window.addEventListener('resize', () => this.close());
    }
  };
  Pop.init();

  /* The actions of a row are one drop-down: every list that puts icon buttons (UI.ibtn) in its last cell gets an
     "Actions" button there instead, and the buttons become the entries of its menu, each with its icon and name
     (choosing one presses the button, so the list's own wiring stays as it is). A row that carries the number of
     its entry as a link also gets Open (the number itself is a link: a right click on it is the browser's). Lists are drawn at many moments (a screen, a search, a
     reply from the server), so the cells are found as they appear. */
  const RowMenu = {
    queued: false,
    scan() {
      this.queued = false;
      $$('td.actions').forEach(td => {
        if (td.querySelector('.rmbtn') || !td.querySelector('.ibtn')) return;
        td.classList.add('has-menu');
        const b = document.createElement('button'); b.type = 'button'; b.className = 'btn sm outline rmbtn'; b.setAttribute('aria-haspopup', 'menu'); b.setAttribute('aria-expanded', 'false'); b.innerHTML = '<span>Actions</span><i class="caret"></i>';
        td.appendChild(b);
        b.onclick = (e) => { e.stopPropagation(); if (Pop.from === b) return Pop.close(); Pop.open(b, this.items(td)); const f = $('.popitem:not(:disabled)', Pop.el); if (f && e.detail === 0) f.focus(); };
      });
    },
    items(td) {
      const tr = td.closest('tr'), a = tr && $('a.nolink', tr);
      const own = $$('.ibtn', td).map(x => ({ svg: x.innerHTML, t: x.dataset.tip || x.getAttribute('aria-label') || '', cls: x.classList.contains('danger') ? 'danger' : '', disabled: x.disabled, run: () => x.click() }));
      return (a ? [{ ic: 'arrow', t: 'Open ' + a.textContent.trim(), run: () => a.click() }, { sep: true }] : []).concat(own);
    },
    init() { new MutationObserver(() => { if (this.queued) return; this.queued = true; Promise.resolve().then(() => this.scan()); }).observe(document.body, { childList: true, subtree: true }); }
  };
  if (document.body) RowMenu.init(); else document.addEventListener('DOMContentLoaded', () => RowMenu.init());

  // ------------------------------------------------------------ dark / light mode
  // The choice is kept in this browser (not per account). Until a choice is made the system setting decides;
  // index.html applies the same rule before the first paint so the page never flashes the other colour.
  const Theme = {
    KEY: 'blitzbook.theme',
    chosen() { try { return localStorage.getItem(this.KEY) || ''; } catch (e) { return ''; } },
    current() { return this.chosen() || (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); },
    isDark() { return this.current() === 'dark'; },
    apply() {
      document.documentElement.setAttribute('data-theme', this.current());
      const meta = $('meta[name=theme-color]'); if (meta) meta.content = this.isDark() ? '#0B1020' : '#1E1B4B';
      $$('#themeBtn, .theme-fab').forEach(b => { b.innerHTML = icon(this.isDark() ? 'sun' : 'moon') + '<span>' + (this.isDark() ? 'Light mode' : 'Dark mode') + '</span>'; b.title = this.isDark() ? 'Switch to light mode' : 'Switch to dark mode'; });
    },
    toggle() {
      const next = this.isDark() ? 'light' : 'dark';
      try { localStorage.setItem(this.KEY, next); } catch (e) { /* kept for this page only */ }
      this.apply(); UI.toast(next === 'dark' ? 'Dark mode on' : 'Light mode on', 1500);
    }
  };
  if (window.matchMedia) { try { window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { if (!Theme.chosen()) Theme.apply(); }); } catch (e) { /* older browser */ } }

  // ------------------------------------------------------------ the design of the portal
  /* How the portal looks (Settings > Design; css/app.css, the blocks at its end), one of three: 'vivid', the aurora
     look with gradients and round shapes, which a login starts with; 'fresh', calm and light with a deep teal bar
     and soft round corners; 'classic', plain and businesslike (flat colours, a slate bar, square corners, the
     system's font). Kept in this browser like the dark mode, and set by index.html before the first paint; each works
     with light and dark. */
  const Design = {
    KEY: 'blitzbook.design',
    LIST: [{ id: 'fresh', t: 'Fresh', d: 'Calm and light: a deep teal bar, soft round corners, soft shadows, no gradients.', sw: ['#134E4A', '#0F766E', '#F6F7F4', '#2563EB'] },
      { id: 'classic', t: 'Classic', d: 'Plain and businesslike: flat colours, a slate bar, square corners, no gradients.', sw: ['#1F2937', '#0B5CAD', '#F3F4F6', '#15803D'] },
      { id: 'vivid', t: 'Vivid', d: 'Colourful: gradients, glow and round shapes on a soft tinted background.', sw: ['#1E1B4B', '#7C3AED', '#DB2777', '#22D3EE'] }],
    ok(id) { return this.LIST.some(x => x.id === id) ? id : 'vivid'; },
    current() { try { return this.ok(localStorage.getItem(this.KEY)); } catch (e) { return 'vivid'; } },
    apply() { document.documentElement.setAttribute('data-design', this.current()); },
    set(id) { const to = this.ok(id); try { localStorage.setItem(this.KEY, to); } catch (e) { /* kept for this page only */ } this.apply(); UI.toast(this.LIST.find(x => x.id === to).t + ' design on', 1500); },
    // The three to choose from, the one in use marked
    pickHtml() { const on = this.current(); return '<div class="designpick">' + this.LIST.map(x => '<button type="button" data-design-pick="' + x.id + '" class="' + (x.id === on ? 'on' : '') + '" aria-pressed="' + (x.id === on) + '"><div class="sw">' + x.sw.map(c => '<i style="background:' + c + '"></i>').join('') + '</div><b>' + esc(x.t) + (x.id === on ? ' <span class="pill ok">In use</span>' : '') + '</b><span>' + esc(x.d) + '</span></button>').join('') + '</div>'; }
  };
  Design.apply();
  global.Design = Design;

  // ------------------------------------------------------------ get the app
  // Two buttons in the top bar. Android: the APK served next to the portal. iPhone / iPad: the App Store app when
  // published, otherwise the portal installed from Safari (Add to Home Screen), which runs full screen with the
  // same login and books.
  const GetApp = {
    // A student is given no APK: the buttons open the app of the institute in the stores (App.storeLinks)
    store(which) {
      const l = App.storeLinks(); if (!l) return false;
      if (l[which]) global.open(l[which], '_blank', 'noopener');
      else UI.alert(which === 'play' ? 'Android' : 'iPhone / iPad', 'A student login works in the browser: open this page in ' + (which === 'play' ? 'Chrome' : 'Safari') + ' on the phone and log in with the same login ID.');
      return true;
    },
    titles() {
      const l = App.storeLinks(), a = $('#dlAndroid'), i = $('#dlIos'); if (!a || !i) return;
      a.title = l ? (l.play ? 'Get the app on Google Play' : 'On an Android phone') : 'Download the BlitzBook Android app (APK)';
      i.title = l ? (l.apple ? 'Get the app on the App Store' : 'On iPhone / iPad') : 'BlitzBook on iPhone / iPad';
    },
    android() {
      if (this.store('play')) return;
      // At a company's own address (<name>.blitzbook.co.in, a page that carries the portal alone) the version file and
      // the APK are not there: both are taken from blitzbook.co.in
      const h = location.hostname.toLowerCase(), base = h.endsWith('.' + Brand.ROOT) && !Brand.onRoot(h) ? PORTAL_URL + '/' : '';
      fetch(base + APP_VERSION_URL, { cache: 'no-store' }).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(v => {
        // The file next to the portal (the last part of the URL in the version file), saved as BlitzBook-<version>.apk
        const file = String(v.apk || '').split('/').pop() || 'BlitzBook.apk', name = 'BlitzBook-' + (v.versionName || '') + '.apk';
        const a = document.createElement('a'); a.href = base + file; a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => a.remove(), 1000);
        UI.alert('Android app', name + ' is downloading. Open it on the phone to install (allow installing from this source if Android asks). Log in with the same mobile number or email and the books come down by sync.');
      }).catch(() => UI.toast('Could not reach the app\'s version file. Check the connection and try again.'));
    },
    ios() {
      if (this.store('apple')) return;
      const here = Native.installed && Native.isApple;
      const body = (IOS_APP_URL ? '<p>BlitzBook for iPhone and iPad is on the App Store.</p><p><a class="btn blue" href="' + esc(IOS_APP_URL) + '" target="_blank" rel="noopener">Open in App Store</a></p><p>Or install the web app:</p>' : '<p>On iPhone and iPad BlitzBook installs from Safari as an app: it opens full screen from the home screen, keeps your login and books, and stays in step with the Android app and this portal by sync.</p>') +
        (here ? '<p class="bold green">BlitzBook is already installed on this device.</p>' :
          '<ol style="margin:6px 0 0 18px;padding:0;line-height:1.7"><li>Open <b>' + esc(PORTAL_URL.replace(/^https?:\/\//, '')) + '</b> in <b>Safari</b> (not Chrome).</li><li>Tap the <b>Share</b> button (the square with an arrow).</li><li>Choose <b>Add to Home Screen</b>, then <b>Add</b>.</li></ol>' +
          '<p class="hint">On Android or a computer, Chrome offers "Install app" from its menu for the same result.</p>');
      UI.modal({ title: 'iPhone / iPad', body, buttons: [{ label: 'Close', cls: 'outline' }, { label: 'Copy link', onClick: () => { try { navigator.clipboard.writeText(PORTAL_URL); UI.toast('Link copied'); } catch (e) { UI.toast(PORTAL_URL); } return false; } }] });
    }
  };

  // ------------------------------------------------------------ auth
  // The password never leaves this browser as typed: this hash is what is kept here and what the sync server receives
  function hash(s) { return U.sha256Hex('bb|' + s); }
  function otp() { return String(Math.floor(100000 + Math.random() * 900000)); }

  // Terms & Conditions: read and accepted once after registering, and by any account that has not accepted them
  // yet (also one made in the app). The gist: the books are the user's own, nothing in them belongs to blitzbook.co.in.
  const TERMS_VERSION = '2026-11';
  const TERMS = [
    ['1. What BlitzBook is', 'BlitzBook (blitzbook.co.in, the Android app and the web portal) is a software tool for tax invoicing, accounts, stock, payroll and reports. It can be set up for a business in India (GST), the United Arab Emirates (VAT), the United States (sales tax) or Australia (GST). It is provided by its developer "as is" for you to run your own business records.'],
    ['2. Your data belongs to you', 'Everything you enter or create - company profile, customers, suppliers, items, invoices, challans, purchases, receipts, payments, journal entries, employees, payslips and reports - is your property. blitzbook.co.in claims no ownership of it, and nothing in these books belongs to blitzbook.co.in or its developer.'],
    ['3. Documents are issued by you, not by blitzbook.co.in', 'Every invoice, bill, voucher, note, payslip or report produced here is issued by you, in your business\'s name, under your own tax registration (GSTIN, TRN, ABN, EIN or sales tax permit) and your signature. blitzbook.co.in is not a party to any sale, purchase, payment or employment recorded here and does not stand behind, guarantee or endorse any of them.'],
    ['4. Country and taxes', 'The country you choose in the Company Profile sets what the tax is called, how it is worked out, the currency of the books and the tax rates offered. These are a starting point only. Tax rates, rules, thresholds, forms and filing dates differ by country, state and kind of business and change over time; BlitzBook may not reflect the latest ones. You choose the rate on every line, and you must make sure it is the right one.'],
    ['5. You are responsible for what you record', 'You alone are responsible for the accuracy of the figures, tax numbers, item codes, tax rates, amounts, due dates and returns prepared with BlitzBook, and for filing them with the tax authority of your country (for example the GST portal, the FTA, the IRS and state revenue departments, or the ATO) on time. The return summaries are working papers, not filed returns. BlitzBook does not provide tax, legal or accounting advice; check anything you are unsure of with a qualified accountant or tax adviser in your country.'],
    ['6. Currencies and exchange rates', 'The books are kept in the currency of the country chosen. Exchange rates are typed by you or fetched from a public source, are indicative only and may differ from the rate your bank or tax authority uses.'],
    ['7. Keep your own backups', 'Your books live in this browser and, with sync, on the account\'s server space. Use Export / Import regularly. blitzbook.co.in is not liable for any loss of data, lost profit, penalty, interest or other loss arising from the use of, or inability to use, the software, to the extent the law allows.'],
    ['8. Your account', 'Keep your password safe. You are responsible for everything done under your login and for the people you give a role in your company. One person, one account; do not share accounts.'],
    ['9. AI assistants and connectors', 'Under AI Access you can make API keys that let an AI assistant or other tool (for example ChatGPT, Claude, Gemini or Copilot) read your books, or read and write them. Those tools are run by other companies under their own terms and privacy policies; what you send them leaves BlitzBook. Anyone who holds a key can use it, so keep it like a password and revoke it when it is no longer needed. Whatever an assistant reads, says or enters with your key is your responsibility: check its answers and every entry it makes.'],
    ['10. Subscription', 'The trial and paid plans give access to the software for their term. Fees are not refundable once a plan has started, except where the law of your country says otherwise. Features may be added, changed or withdrawn as the software develops.'],
    ['11. Privacy', 'Your books are not sold or passed to anyone. Account details (name, mobile, email) are used only to run your account, send OTPs and activation codes, and to tell you about BlitzBook itself. Shortcuts, column widths and similar settings are kept on your own device.'],
    ['12. Acceptable use', 'Do not use BlitzBook to issue false invoices, evade tax, or record transactions that are not real. Such use is entirely your own responsibility and may lead to the account being closed.'],
    ['13. Changes and law', 'These terms may be updated; you will be asked to accept a new version when that happens. They are governed by the laws of India, where blitzbook.co.in is based. Rights that the consumer or tax law of your own country gives you and that cannot be set aside by agreement are not affected.']
  ];
  /* A student login (a practice login made or approved by a trainer) reads terms of its own: the portal is practice,
     its numbers are dummies, the login is the trainer's to give and to take. They carry a version of their own, so a
     student who accepted the terms of a business is asked once more. */
  const STUDENT_TERMS_VERSION = 'student-2026-12';
  const STUDENT_TERMS = [
    ['1. What this is', 'This is the practice portal of BlitzBook (blitzbook.co.in and its Android app), given to you as a student of your trainer or training institute. Here you practise keeping accounts and working on screens made like those of the GST, income tax, TDS, PF and ESI portals. It is a learning aid that goes with your classes; it does not take their place.'],
    ['2. Practice only: nothing here is real or filed', 'These screens are not the government portals and are not connected to them. Nothing you register, file, pay or submit here reaches the GST department, the Income Tax Department, the EPFO, the ESIC or any other authority. Every GSTIN, TAN, ARN, acknowledgement number, challan, return and certificate made here is a dummy with no legal validity. Never use one, or show one to anybody, as if it were real.'],
    ['3. Use dummy details only', 'Do not enter the real PAN, GSTIN, Aadhaar number, bank account or other personal or business details of yourself or of any other person. Use the sample details the portal offers or the ones your trainer gives you. The portal refuses real tax numbers where it can; where it cannot, keeping real details out is your responsibility.'],
    ['4. Downloads and prints are samples', 'Files and papers you download or print from the training screens are marked as training samples. Do not remove that mark, and do not use them as an invoice, a return, a tax payment, a certificate or a proof of anything outside your course.'],
    ['5. Your login', 'Your login is made or approved by your trainer and is for you alone. Keep the password safe and do not share the login or lend it to anyone. It may be used on at most 2 devices; a login used on more devices while it is still logged in is locked until your trainer or the BlitzBook admin unlocks it. Your trainer can change your password and unlock your login.'],
    ['6. Your trainer', 'Your trainer approves your registration and the courses you join, and may decline, pause or remove your login. Your trainer sees your name, login ID, mobile number, email, course and the work you submit for approval (for example a practice GST application), and approves or rejects it as the department would.'],
    ['7. Access and fees', 'You use the portal under the licence your trainer holds for you, for as long as it runs. A demo code gives a limited number of free minutes, after which you are asked to join a course. The fees of your course are a matter between you and your trainer: blitzbook.co.in is not a party to them and makes no refund of them.'],
    ['8. Not tax or legal advice', 'The practice screens follow the forms, rates and rules as they stood when the screens were written. The real portals and the law change and may differ. Nothing here is tax, legal or accounting advice; when you work for a real business or person, follow the real portal and the law in force.'],
    ['9. Your practice work', 'What you enter is kept in this browser and on the server space of your login. It can be cleared when your login ends or is removed, and it may be lost. Keep your own notes of anything you need. To the extent the law allows, blitzbook.co.in and your trainer are not liable for the loss of practice work or for any loss arising from the use of the portal.'],
    ['10. Course material', 'The classes, videos, notes and exercises of your course belong to your trainer. Do not copy, record or pass them on, and do not let others use the portal through your login.'],
    ['11. Privacy', 'Your name, mobile number and email are used to run your login, to send you mails about your registration, its approval and your course, and are shown to your trainer. They are not sold or passed to anyone else.'],
    ['12. Acceptable use', 'Do not try to open the login or the work of another student, to get around the device limit or the free minutes, or to misuse the portal in any other way. Such use may lead to the login being locked or closed.'],
    ['13. Changes and law', 'These terms may be updated; you will be asked to accept a new version when that happens. They are governed by the laws of India, where blitzbook.co.in is based.']
  ];
  // (u: the account, or its id alone for one that is not a student's)
  const Terms = {
    of(u) { const stu = !!(u && u.student); return { uid: u && u.id !== undefined ? u.id : u, stu, ver: stu ? STUDENT_TERMS_VERSION : TERMS_VERSION, list: stu ? STUDENT_TERMS : TERMS }; },
    accepted(u) { const t = this.of(u); return Store.peek(t.uid, 'terms', '') === t.ver; },
    show(u, onAccept, onDecline) {
      const T = this.of(u), uid = T.uid, TERMS = T.list, TERMS_VERSION = T.ver;
      const bg = UI.modal({ title: T.stu ? 'Terms & Conditions for Students' : 'Terms & Conditions', cancelable: false, focus: false,
        body: '<p class="terms-intro">' + (T.stu ? 'Please read and accept these terms before you start. In short: this is a practice portal for students. Nothing here is filed with the government, every number made here is a dummy, and your login is for you alone.' : 'Please read and accept these terms before you start. In short: the books you keep here are yours; nothing in them belongs to blitzbook.co.in, which only supplies the software.') + '</p>' +
          '<div class="terms-body" data-asis>' + TERMS.map(t => '<h4>' + esc(t[0]) + '</h4><p>' + esc(t[1]) + '</p>').join('') + '<div class="terms-ver">Version ' + TERMS_VERSION + ' &middot; blitzbook.co.in</div></div>' +
          '<div class="terms-agree">' + UI.check('tAgree', 'I have read and accept the Terms & Conditions', false) + '</div>',
        buttons: [{ label: 'Decline', cls: 'outline', onClick: () => { if (onDecline) onDecline(); } },
                  { label: 'Accept & Continue', onClick: (bg) => { if (!UI.val('tAgree', bg)) return false; Store.poke(uid, 'terms', TERMS_VERSION); if (onAccept) onAccept(); } }] });
      const ok = $$('.mf .btn', bg)[1]; ok.disabled = true;
      $('#tAgree', bg).addEventListener('change', e => { ok.disabled = !e.target.checked; });
      return bg;
    }
  };
  const FEATURES = [['cloud', 'Cloud based: nothing to install, open it anywhere'], ['sync', 'Phone, web and desktop, always in step'], ['receipt', 'Billing: GST, VAT in the UAE, US sales tax'], ['layers', 'Projects, contracts and site billing'], ['users', 'Manpower, HR, attendance and payroll'], ['building', 'Hotel, rentals and real estate'], ['box', 'Stock, purchases and live accounts'], ['spark', 'Ask ChatGPT, Claude or Gemini to do it']];
  /* A company's own address: <slug>.blitzbook.co.in (server/supabase/subdomain.sql). The portal opened there shows
     the company's name and logo on the login page, and after the login opens that company's books when the login has
     a role in it. The slug is the first label of the host name; "?co=<slug>" on any address does the same, which is
     how an address is tried before the DNS serves it. What was found is kept in this browser, so the page of the
     next visit is drawn with the company's name straight away. Only the hosted (Supabase) backend has addresses. */
  const Brand = {
    ROOT: 'blitzbook.co.in', KEY: 'blitzbook.brand', SLUG: /^[a-z0-9]([a-z0-9-]{1,28}[a-z0-9])$/, asked: null,
    /* A company whose name of its own is not its slug: Training Practice is blitzbook.co.in/trainingpractice and
       works at practice.blitzbook.co.in (since 2 Jan 2027; training.blitzbook.co.in was never served).
       nameOf: the first label of the name of a slug; slugAt: the slug a label is of. */
    NAMES: { trainingpractice: 'practice' },
    /* The practice site, practice.blitzbook.co.in (server/supabase/practice.sql): anybody registers there by themselves,
       with no referral code to type (the site's open code is put in for them), practises free for some minutes, and
       then pays for the login: PRACTICE.price rupees for PRACTICE.days days, through Cashfree. Nobody approves anybody.
       The figures here are what the page says before the server is asked; the server's are what is charged. */
    PRACTICE: { slug: 'trainingpractice', code: 'PRACTICE', price: 499, days: 90, minutes: 10 },
    practice() { return this.slug() === this.PRACTICE.slug; },
    nameOf(slug) { return this.NAMES[slug] || slug; },
    slugAt(label) { return Object.keys(this.NAMES).find(k => this.NAMES[k] === label) || label; },
    slugOf(host, search) {
      const q = /[?&]co=([^&#]*)/.exec(String(search || '')), typed = q ? decodeURIComponent(q[1]).trim().toLowerCase() : '';
      if (typed) return this.SLUG.test(typed) ? typed : '';
      host = String(host || '').toLowerCase();
      if (!host.endsWith('.' + this.ROOT)) return '';
      const s = this.slugAt(host.slice(0, -this.ROOT.length - 1));
      return this.SLUG.test(s) && s !== 'www' ? s : '';
    },
    slug() { return this.slugOf(location.hostname, location.search) || this.pathSlug(location.hostname, location.pathname); },
    onRoot(host) { return [this.ROOT, 'www.' + this.ROOT].includes(String(host || '').toLowerCase()); },
    pathSlug(host, path) { const m = /^\/([a-z0-9-]+)$/.exec(String(path || '')); return m && this.onRoot(host) && this.SLUG.test(m[1]) && !this.PATHS.includes(m[1]) ? m[1] : ''; },
    // The address as it is given out, /<slug>, in the place of the /?co=<slug> that 404.html goes to ('' = leave it)
    tidied(host, path, search, slug) {
      if (!this.onRoot(host) || !/^\/(index\.html)?$/.test(path) || !this.SLUG.test(slug || '') || this.PATHS.includes(slug)) return '';
      const rest = String(search || '').replace(/^\?/, '').split('&').filter(x => x && !/^co=/.test(x)).join('&');
      return '/' + slug + (rest ? '?' + rest : '');
    },
    tidy(slug) { const to = this.tidied(location.hostname, location.pathname, location.search, slug || this.slug()); if (to) try { history.replaceState(history.state, '', to + location.hash); } catch (e) { /* stays as it is */ } },
    /* The address given out today is blitzbook.co.in/<slug>: the site's 404.html hands that path over as "?co=<slug>",
       which needs nothing of the hosting. <slug>.blitzbook.co.in is read above all the same, for the day a wildcard
       DNS record and a host that answers it are there. Names that are folders or files of the site cannot be slugs. */
    PATHS: ['css', 'js', 'icons', 'open', 'privacy', 'pay', 'tools', 'index', 'delete-account', 'sw', 'manifest'],
    // sub: the address as a name of its own, <slug>.blitzbook.co.in (Company Profile > Web Address, not for a company that trains)
    address(slug, sub) { return sub ? this.nameOf(slug) + '.' + this.ROOT : this.ROOT + '/' + slug; },
    // Whether <slug>.blitzbook.co.in opens: it needs a wildcard DNS record and a host that answers every such name
    opens(slug) { return fetch('https://' + slug + '.' + this.ROOT + '/manifest.webmanifest', { mode: 'no-cors', cache: 'no-store' }).then(() => true, () => false); },
    hosted() { return !!(global.Sync && Sync.isSupabase && Sync.isSupabase()); },
    cached() { try { const b = JSON.parse(localStorage.getItem(this.KEY) || 'null'); return b && b.slug === this.slug() ? b : null; } catch (e) { return null; } },
    // Asked once for a page: {slug, found, name, logo}, null when there is no address or nobody to ask
    load() {
      const slug = this.slug();
      if (!slug || !this.hosted()) return Promise.resolve(null);
      if (!this.asked) {
        Supabase.configure(Sync.serverUrl(), Sync.supabaseKey(), Sync.relayUrl());
        this.asked = Supabase.rpc('company_brand', { slug_in: slug }).then(r => {
          const b = r && typeof r === 'object' && r.name !== undefined ? { slug, found: true, name: String(r.name || ''), training: r.training === true, logo: /^data:image\//.test(String(r.logo || '')) ? r.logo : '', size: ['l', 'xl', 'w', 'xw'].includes(r.logo_size) ? r.logo_size : '' } : { slug, found: false, training: false };
          try { localStorage.setItem(this.KEY, JSON.stringify(b)); } catch (e) { /* storage blocked */ }
          return b;
        }, () => { this.asked = null; return this.cached(); });
      }
      return this.asked;
    },
    // Puts the company on the login page that is drawn (Auth.frame); drawing it twice changes nothing
    paint() {
      const a = $('.auth'), slug = this.slug(), b = this.cached();
      if (!a || !slug || !b) return;
      const key = slug + '|' + (b.found ? b.name + '|' + (b.logo || '').length + (b.size || '') + (b.training ? '|students' : '') : '-');
      if (a.dataset.brand === key) return;
      a.dataset.brand = key;
      $$('.conote', a).forEach(el => el.remove());
      const box = $('.box', a), note = document.createElement('div');
      note.className = 'joinnote conote';
      if (!b.found) {
        note.innerHTML = icon('building') + '<span>No company has the address <b>' + esc(this.address(slug)) + '</b>. You can still log in to BlitzBook here.</span>';
        if (box) box.insertBefore(note, box.firstChild);
        return;
      }
      const name = b.name || slug, mark = b.logo ? '<img class="' + App.logoClass(b.size) + '" src="' + esc(b.logo) + '" alt="">' : '<span class="logo">' + icon('building') + '</span>';
      const line = $('.brandline', a), small = $('.auth-brand', a);
      if (line) line.innerHTML = mark + '<span class="coname">' + esc(name) + '</span><span class="coby">on Blitz<b>Book</b></span>';
      if (small) { const l = $('.logo', small), n = $('.name', small); if (l && b.logo) l.outerHTML = '<img class="' + App.logoClass(b.size) + ' big" src="' + esc(b.logo) + '" alt="">'; if (n) n.textContent = name; }
      note.innerHTML = icon('building') + (b.training ? '<span>Student login of <b>' + esc(name) + '</b>. Only its students and trainers log in here, with their login ID, mobile number or email.</span>'
        : '<span>This is the address of <b>' + esc(name) + '</b>. Log in here with your login ID, mobile number or email.</span>');
      if (box) box.insertBefore(note, box.firstChild);
      if (b.training) this.paintStudents(a);
    },
    // The address of a company that trains is the login page of its students: the page speaks of Training only
    paintStudents(a) {
      const set = (sel, html) => { const el = $(sel, a); if (el) el.innerHTML = html; };
      $$('.pills, .chips', a).forEach(el => el.remove());
      set('.auth-art h1', 'Learn GST,<br>income tax<br><em>and accounts.</em>');
      set('.auth-art h1 + p', 'Practise on books of your own, with your trainer.');
      set('.auth-art .feats', [['receipt', 'GST registration and returns'], ['layers', 'Income tax and TDS'], ['box', 'Sales, purchases and records']].map(f => '<li><span class="fi">' + icon(f[0]) + '</span>' + esc(f[1]) + '</li>').join(''));
      set('.auth-brand .line', 'Student login');
      set('.box .tag', $('#rRef', a) ? 'Register as a student with the referral code of your trainer' : 'Sign in to open your training');
      const reg = $('#lReg', a), ref = $('#rRef', a);
      if (reg) { reg.textContent = 'Register with a referral code'; const n = $('.box > .note', a); if (n) n.remove(); }
      if (ref) ref.placeholder = 'Referral code from your trainer';
      // The practice site: no trainer and no code to type; what it costs is said before anybody registers
      if (this.practice()) {
        const P = this.PRACTICE, deal = 'Free for ' + P.minutes + ' minutes, then ' + ('₹' + P.price) + ' for ' + P.days + ' days';
        set('.auth-art h1 + p', 'Practise by yourself, on books of your own.');
        set('.box .tag', ref ? 'Register and practise: ' + esc(deal.charAt(0).toLowerCase() + deal.slice(1)) : 'Sign in to open your practice');
        if (reg) reg.textContent = 'Register: ' + P.minutes + ' minutes free';
        if (ref) { const f = ref.closest('.ifield') || ref; f.style.display = 'none'; if (!ref.value) ref.value = P.code; }
        $$('.conote span', a).forEach(el => { el.innerHTML = 'Practice login of <b>' + esc((this.cached() || {}).name || 'BlitzBook Practice') + '</b>. ' + esc(deal) + '. Log in with your mobile number or email.'; });
      }
    },
    asker: (token) => (name, args) => Supabase.http('POST', '/rest/v1/rpc/' + name, args || {}, token),
    /* The address of the training company this login is an ADMIN of, '' when there is none: such a trainer works at the
       address of the students, with the trainer's own screens, and is taken there from blitzbook.co.in. Its owner and
       its other members are not. Kept in this browser; what is kept stands while the server cannot be asked. */
    async trainerSite(u, ask) {
      try {
        const ids = await ask('training_companies'); let site = '';
        for (const cid of Array.isArray(ids) ? ids : []) if (await ask('company_role', { cid }) === 'admin') { const s = await ask('company_slug', { cid }); if (typeof s === 'string' && s) { site = s; break; } }
        Store.poke(u.id, 'trainer_site', site); return site;
      } catch (e) { return Store.peek(u.id, 'trainer_site', ''); }
    },
    /* The name of its own, <slug>.blitzbook.co.in, that this login works at, '' when there is none: a company whose name
       is set up (companies.subsite, login_site in subdomain.sql) has its people log in there and nowhere else. Kept in
       this browser; what is kept stands while the server cannot be asked. A server without login_site sends nobody. */
    async loginSite(u, ask) {
      try { const s = await ask('login_site'), site = typeof s === 'string' && this.SLUG.test(s) ? s : ''; Store.poke(u.id, 'login_site', site); return site; }
      catch (e) { return e && e.status === 404 ? '' : Store.peek(u.id, 'login_site', ''); }
    },
    // Whether this page is NOT that name (asked on blitzbook.co.in and its names only: a copy of the portal elsewhere sends nobody)
    elsewhere(site) { const h = location.hostname.toLowerCase(); return !Native.android && this.hosted() && this.SLUG.test(site || '') && (this.onRoot(h) || h.endsWith('.' + this.ROOT)) && h !== this.nameOf(site) + '.' + this.ROOT; },
    // Whether this page is at a name of its own, whose storage (and so whose login) is not that of blitzbook.co.in
    apart() { const h = location.hostname.toLowerCase(); return h.endsWith('.' + this.ROOT) && !this.onRoot(h); },
    subUrl(site) { return 'https://' + this.address(site, true) + '/'; },
    /* A login typed (or still on) at blitzbook.co.in that belongs to a company with a name of its own is taken to that
       name by itself, logged in: nobody is told to open the address and type the login again. The two addresses share
       no storage, so the login travels in a cookie of the domain that lasts two minutes at most and is taken away by
       the page that reads it (take). rt: what renews a login that passed the two-step login. A login too long for a
       cookie goes without: the address opens all the same and asks for the login there. */
    /* Companies that have moved to a server of their own: the portal at their name, <site>.blitzbook.co.in, keeps its
       own logins and books, and this server knows nothing of them. A login nobody knows here is asked for there, so
       that it can be typed at blitzbook.co.in all the same: first whether that server has the login (a password goes
       only to the server the login is on), then the password. Answers null (not a login of theirs), {wrong: true} (it
       is, the password is not) or {site, u, token, rt}: what send() takes there, logged in. Not in the Android app. */
    MOVED: [{ site: 'wellexsa', url: 'https://ztbgkigqvibssexvxsxr.supabase.co', key: 'sb_publishable_rNCOLaSW1g56WfPZ1UACeQ_jPIkLtF0' }],
    async moved(id, h) {
      const host = location.hostname.toLowerCase();
      if (Native.android || !this.hosted() || !global.Supabase || !(this.onRoot(host) || host.endsWith('.' + this.ROOT))) return null;
      for (const m of this.MOVED) {
        if (host === m.site + '.' + this.ROOT) continue;
        const sb = Object.assign(Object.create(Supabase), { url: m.url, key: m.key, relay: '', viaRelay: false });
        try {
          const login = await sb.loginOf(id);
          if (!login) continue;
          const s = await sb.signIn(login, h), u = Object.assign(sb.publicUser(s.user), { password: h });
          // (a login with the two-step login is asked for its code at the name itself: it goes there without the login)
          const two = await sb.mfaNeed(s).catch(() => null);
          return two ? { site: m.site, u, token: '', rt: '' } : { site: m.site, u, token: s.access_token, rt: s.refresh_token || '' };
        } catch (e) { if (e.status === 401) return { wrong: true }; /* that server does not answer: as if it had no such login */ }
      }
      return null;
    },
    // Takes a login of a company that moved (moved) to its name; false when it is not one, and the login goes on here
    async goMoved(id, h) {
      const w = await this.moved(id, h);
      if (!w) return false;
      if (w.wrong) { UI.toast('Invalid login or password'); return true; }
      if (w.token) this.send(w.u, w.token, w.rt, w.site); else location.replace(this.subUrl(w.site) + location.hash);
      return true;
    },
    /* A company that trains has the address blitzbook.co.in/<slug>. When its name of its own, <slug>.blitzbook.co.in, is
       set up as well (tools/subsite.js and the DNS record), its students and its trainers work at the name: a login of
       theirs typed or still on at blitzbook.co.in, at blitzbook.co.in/<slug> or at another name is taken there, logged in,
       the way a login of a company with a name of its own is (send). Whether a name is set up is asked of the name
       itself (it answers with its page, a name that is not set up does not) and kept for a day in this browser. */
    // (kept under the name, not the slug: what was kept of a name the company had before is not read for the new one)
    NAMED: 'blitzbook.named',
    atName(slug) { return location.hostname.toLowerCase() === this.nameOf(slug) + '.' + this.ROOT; },
    namedNow(slug) { try { const m = JSON.parse(localStorage.getItem(this.NAMED) || '{}')[this.nameOf(slug)]; return m && Date.now() - m.at < 86400000 ? !!m.ok : undefined; } catch (e) { return undefined; } },
    async named(slug) {
      if (!this.SLUG.test(slug || '')) return false;
      if (this.atName(slug)) return true;
      const was = this.namedNow(slug); if (was !== undefined) return was;
      let ok = false;
      try { const r = await fetch('https://' + this.nameOf(slug) + '.' + this.ROOT + '/', { cache: 'no-store' }); ok = r.ok; } catch (e) { return false; /* no answer: asked again next time */ }
      try { const m = JSON.parse(localStorage.getItem(this.NAMED) || '{}'); m[this.nameOf(slug)] = { ok, at: Date.now() }; localStorage.setItem(this.NAMED, JSON.stringify(m)); } catch (e) { /* storage blocked */ }
      return ok;
    },
    // Takes a student or a trainer on to the name of the training company: true when the page is leaving for it
    async toName(u, token, rt, site) {
      if (Native.android || !this.hosted() || !this.SLUG.test(site || '') || this.atName(site)) return false;
      const h = location.hostname.toLowerCase(); if (!(this.onRoot(h) || h.endsWith('.' + this.ROOT))) return false;
      if (!(await this.named(site))) return false;
      this.send(u, token, rt, site); return true;
    },
    HAND: 'bbhand',
    send(u, token, rt, site) {
      try {
        const v = encodeURIComponent(JSON.stringify({ site, name: u.name || '', phone: u.phone || '', email: u.email || '', createdAt: u.createdAt || 0, pw: u.password || '', token: token || '', rt: rt || '', student: u.student ? 1 : 0, by: u.student ? String(u.by || '').slice(0, 80) : '' }));
        if (v.length < 3900 && u.password) document.cookie = this.HAND + '=' + v + '; Domain=.' + this.ROOT + '; Path=/; Max-Age=120; Secure; SameSite=Lax';
      } catch (e) { /* cookies blocked: the login is typed at the address */ }
      location.replace(this.subUrl(site) + location.hash);
    },
    // What send() left for this address, once: null when there is nothing, or it was meant for another name
    take() {
      try {
        const m = new RegExp('(?:^|; )' + this.HAND + '=([^;]*)').exec(document.cookie || '');
        if (!m) return null;
        document.cookie = this.HAND + '=; Domain=.' + this.ROOT + '; Path=/; Max-Age=0; Secure; SameSite=Lax';
        const h = JSON.parse(decodeURIComponent(m[1]));
        return h && this.SLUG.test(h.site || '') && location.hostname.toLowerCase() === this.nameOf(h.site) + '.' + this.ROOT && h.pw && (h.phone || h.email) ? h : null;
      } catch (e) { return null; }
    },
    /* Who logs in where. At the address of a company that trains (companies.training) only its students and its admins do; and a student
       login whose training company has an address works there and nowhere else. So does a trainer (an admin of it,
       trainerSite): not at the address of another company. And at the address of any other company only the logins
       with a role in it do (outside). Anybody else logs in at blitzbook.co.in.
       verdict: null = may log in here; otherwise what is in the way, which refuse() tells. The server sees no address of
       a page, so this is the portal's rule. The Android app has its own: it takes no student login (LoginActivity). */
    away(site) { return !Native.android && this.hosted() && this.SLUG.test(site || '') && this.slug() !== site; },
    url(slug) { const h = location.hostname, base = this.onRoot(h) ? '/' : h.endsWith('.' + this.ROOT) ? 'https://' + this.ROOT + '/' : location.pathname; return base + (slug ? '?co=' + slug : ''); },
    verdict(isStudent, site, by, b) {
      const training = !!(b && b.training), other = { name: (b && b.name) || '', url: this.url(''), shown: this.ROOT };
      if (!isStudent) return training ? other : null;
      if (this.away(site)) return { student: true, site, url: this.url(site), shown: this.address(site) };
      // (a student of a trainer without an address; one whose trainer is gone may come in anywhere, to join another)
      return !site && by && training ? other : null;
    },
    // A login that was just typed, with its token, before anything of it is opened
    async admit(u, token) {
      if (Native.android || !this.hosted()) return null;
      const b = await this.load(), rc = Store.peek(u.id, 'refcode', '');
      const ask = () => token ? Supabase.http('POST', '/rest/v1/rpc/student_cover', {}, token).catch(() => undefined) : Promise.resolve(undefined);
      let c = await ask(), pending = false;
      // Registered here, but the connection went before the trainer was joined: joined now
      if (b && b.training && rc && token && !(c && c.student) && !u.student) { try { await Auth.joinTrainer(u, token, rc); c = await ask(); } catch (e) { if (e.final) Store.poke(u.id, 'refcode', ''); else pending = true; } }
      const known = c && c.student === true, isStudent = c === undefined ? !!u.student : !!known;
      if (known) Store.poke(u.id, 'student_site', String(c.slug || ''));
      const v = this.verdict(isStudent, known ? String(c.slug || '') : Store.peek(u.id, 'student_site', ''), known ? c.by : '', b);
      // A trainer (an admin of the training company) logs in at its address, and at no other company's (29 Dec 2026).
      // Typed at blitzbook.co.in the login is let in and taken to the address (App.login).
      if (!isStudent && token && this.slug()) { const home = await this.trainerSite(u, this.asker(token)); if (home === this.slug()) return null; if (this.away(home)) return { trainer: true, site: home, url: this.url(home), shown: this.address(home) }; }
      if (!v && known && c.waiting === true) return { waiting: true, by: c.by || '' };
      // Declined by the trainer: not let in, but offered the free minutes of a demo (once) and to ask once more
      if (!v && known && c.declined === true) return { declined: true, by: c.by || '', demo: c.can_demo === true, ask: c.can_ask === true, minutes: U.num(c.demo_minutes) || 30, site: String(c.slug || ''), u, token };
      // A login of a company with a name of its own works at that name
      if (!v && !isStudent && token) { const own = await this.loginSite(u, this.asker(token)); if (this.elsewhere(own)) return { own: true, site: own, url: this.subUrl(own), shown: this.address(own, true) }; }
      // The address of a company is for its people: a login with no role in it is not let in there (29 Dec 2026)
      if (!v && !isStudent && token && b && b.found && !b.training) { const r = await this.asker(token)('company_brand', { slug_in: this.slug() }).catch(() => null); if (this.outside(r)) return this.outsider(r); }
      return v && pending ? Object.assign(v, { pending: true }) : v;
    },
    // r: what company_brand says to a signed-in login; its id is there for a login with a role in the company alone
    outside(r) { return !!r && typeof r === 'object' && r.name !== undefined && !r.id && r.training !== true; },
    outsider(r) { return { outsider: true, name: String((r && r.name) || ''), url: this.url(''), shown: this.ROOT }; },
    refuse(v) {
      if (v.waiting) { UI.alert('Waiting for approval', 'You are registered as a student of ' + (v.by || 'your trainer') + ', who has been notified. You can log in here once ' + (v.by || 'your trainer') + ' has approved you: an email will tell you.'); return; }
      if (v.declined) { this.declined(v); return; }
      const at = '<b style="user-select:all">https://' + esc(v.shown) + '</b>';
      UI.modal({ title: v.outsider ? 'For the people of this company only' : v.trainer ? 'Log in at your training address' : v.own ? 'Log in at your company\'s address' : v.student ? 'Log in at your trainer\'s address' : v.pending ? 'Not joined to your trainer yet' : 'For students and trainers only',
        body: v.outsider ? '<p>Only the people of ' + (v.name ? '<b>' + esc(v.name) + '</b>' : 'this company') + ' log in here. This login has no role in it: it works at ' + at + '.</p>' : v.trainer ? '<p>This is a trainer login. It works only at ' + at + '.</p>' : v.own ? '<p>This login works only at ' + at + '.</p>' : v.student ? '<p>This is a student login. It works only at ' + at + '.</p>' : v.pending ? '<p>The server could not be reached to join you to your trainer. Log in here again in a moment.</p>'
          : '<p>Only the students and trainers of ' + (v.name ? '<b>' + esc(v.name) + '</b>' : 'this company') + ' log in here. Every other login works at ' + at + '.</p>',
        buttons: [{ label: 'Close', cls: 'outline' }].concat(v.pending ? [] : [{ label: 'Open ' + v.shown, onClick: () => { location.href = v.url; return false; } }]) });
    },
    /* A student the trainer declined (server/supabase/referrals.sql) is told so at the login, and is not let in. Two
       things are left to them: the practice as a demo, free for some minutes, once (student_demo_start: the login then
       opens at once), and asking for the approval once more (the server's student function, "ask": the trainer is
       told by the bell and by mail). One who was declined a second time cannot ask again. */
    requested(by) { UI.alert('Request sent', (by || 'Your trainer') + ' has been notified of your request. You can log in here once ' + (by || 'your trainer') + ' has approved you: an email will tell you.'); },
    declined(v) {
      const by = v.by || 'Your trainer', courses = COURSES[v.site || this.slug()] || '';
      const bg = UI.modal({ title: 'Registration declined',
        body: '<p><b>' + esc(by) + '</b> has declined your registration as a student.</p>' +
          (v.demo ? '<p>You can still try the practice as a <b>DEMO</b> user: free for ' + v.minutes + ' minutes from the moment you start, once.</p>' : '<p>Your free ' + v.minutes + ' minutes as a DEMO user are used.</p>') +
          (v.ask ? '<p>You can also send your request for approval <b>once more</b>.</p>' : '<p>Your request for approval cannot be sent again.</p>') +
          (courses ? '<p style="overflow-wrap:anywhere">Our courses: <a href="' + esc(courses) + '" target="_blank" rel="noopener"><b>' + esc(courses) + '</b></a></p>' : ''),
        buttons: [{ label: 'Close', cls: 'outline' }].concat(
          v.ask ? [{ label: 'Ask for approval again', cls: 'blue', onClick: (m) => { busy(m, true); Auth.askAgain(v.token).then(j => { m.remove(); this.requested(j.by || v.by); }, e => { busy(m, false); UI.toast(e.message || 'No connection', 7000); }); return false; } }] : [],
          v.demo ? [{ label: 'Start ' + v.minutes + '-minute DEMO', cls: 'green', onClick: (m) => { busy(m, true); Supabase.http('POST', '/rest/v1/rpc/student_demo_start', {}, v.token).then(r => { if (!r || !r.ok) throw new Error((r && r.error) || 'The demo could not be started'); m.remove(); OneDevice.mark(v.u); UI.toast('Your free ' + (r.minutes || v.minutes) + ' minutes as a DEMO user have started.', 6000, 'ok'); App.login(v.u, v.token); }).catch(e => { busy(m, false); UI.toast(e.status === 404 ? 'The demo is not set up on the server yet.' : e.message || 'No connection', 7000); }); return false; } }] : []) });
      const busy = (m, on) => $$('.mf .btn', m || bg).forEach(b => { b.disabled = on; });
    },
    show() { this.paint(); this.load().then(() => this.paint(), () => {}); },
    /* After the login: the company of the address is opened when the login has a role in it, once for a visit (the
       login may then switch to another of its companies and stay there). list is the fresh company list. "Once" is
       kept for the login, not for the tab: when the owner logs out and somebody of the company logs in on the same
       tab, the company is opened for them too (it was not until 27 Dec 2026: they were left in their own empty books). */
    async open(u, list) {
      const slug = this.slug();
      if (!slug || !this.hosted() || !Array.isArray(list)) return;
      const mark = slug + '|' + u.id;
      try { if (sessionStorage.getItem(this.KEY + '.opened') === mark) return; } catch (e) { /* storage blocked */ }
      let r = null;
      try { r = await Companies.rpc('company_brand', { slug_in: slug }); } catch (e) { return; }
      // (a login that is on with no role in the company, which Brand.admit would have refused: at a name of its own it
      // is logged out and told; at blitzbook.co.in/<slug>, where the login is that of blitzbook.co.in, it goes on there)
      if (App.user !== u || !r || !r.id) { if (App.user === u && !App.student() && this.outside(r)) { const v = this.outsider(r); if (this.apart()) { App.logout(); this.refuse(v); } else location.replace(v.url + location.hash); } return; }
      const c = list.find(x => x.id === r.id);
      if (!c) return;
      try { sessionStorage.setItem(this.KEY + '.opened', mark); } catch (e) { /* storage blocked */ }
      const cid = c.primary && c.role === 'owner' ? '' : c.id;
      if ((Store.cid || '') !== cid) Companies.switchTo(cid);
    }
  };
  /* One device at a time (server/supabase/devices.sql): a login on one device logs the account out on every other, the
     Android app included. Ending the other sessions on the server would not do it, since a device whose token is
     refused signs itself in again with the password it keeps (Sync.link). So a login typed here takes over the
     account's row on the server (device_login), and every device looks at it (device_look): one that finds it taken
     logs out. A login made without a connection is told when the connection is back (web_claim). A student login
     that is taken over 2 times from a device still logged in is locked, until the trainer or a master admin unlocks
     it. A student may use at most 2 devices. Every browser of one computer or phone is the same device (machine()).
     An account the server allows several devices at a time (device_limits; the
     answer says how many, devices) keeps them all logged in: one too many logs out the one logged in longest ago.
     The portal screens inside the Android app leave this to the app (OneDevice.java). */
  const OneDevice = {
    EVERY: 30000, timer: null, busy: false, last: 0, memo: '',
    /* What the server knows this device by. A browser is not told which machine it runs on, and each browser keeps
       its own storage, so an id made up in the browser made two browsers of one computer two devices: logging in on
       the second logged the first out, and locked a student. The id is now worked out from what every browser on a
       machine says alike (machine()), so they are one device; two machines that are alike in all of it count as one
       too, which errs on the side of not locking. An id of the old kind that this browser still keeps is exchanged
       for it on the server (device_rename, same_device.sql) without logging anybody out. */
    machine() {
      try {
        const n = navigator, ua = String(n.userAgent || ''), os = /Android/i.test(ua) ? 'and' : /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && n.maxTouchPoints > 1) ? 'ios' : /Windows/i.test(ua) ? 'win' : /Macintosh|Mac OS X/i.test(ua) ? 'mac' : /CrOS/i.test(ua) ? 'cros' : /Linux/i.test(ua) ? 'lin' : 'oth';
        let tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { /* none */ }
        const parts = [os, n.hardwareConcurrency || 0, n.maxTouchPoints > 0 ? 't' : 'n', (global.screen && screen.colorDepth) || 0, tz].join('|');
        let h1 = 0x811c9dc5, h2 = 0x1b873593; for (let i = 0; i < parts.length; i++) { const c = parts.charCodeAt(i); h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0; h2 = Math.imul(h2 + c, 0x85ebca6b) >>> 0; h2 ^= h2 >>> 13; }
        return 'hw-' + os + '-' + ('0000000' + h1.toString(16)).slice(-8) + ('0000000' + (h2 >>> 0).toString(16)).slice(-8);
      } catch (e) { return ''; }
    },
    stored() { try { return localStorage.getItem('blitzbook.device') || ''; } catch (e) { return ''; } },
    id() { let v = this.stored() || this.memo; if (!v) { v = this.machine() || U.uid() + U.uid(); try { localStorage.setItem('blitzbook.device', v); } catch (e) { /* kept for this page */ } } this.memo = v; return v; },
    // An id of the old kind becomes the machine's: the server moves this browser's place to it; one it cannot move is kept
    async adopt() {
      const old = this.id(), hw = this.machine(); if (!hw || old === hw) return;
      const r = await Companies.rpc('device_rename', { old_in: old, new_in: hw });
      if (r === true) { this.memo = hw; try { localStorage.setItem('blitzbook.device', hw); } catch (e) { /* kept for this page */ } }
    },
    on() { return !Native.android && Auth.hosted(); },
    // A login was typed on this browser (not a reload of an open one)
    mark(u) { if (this.on()) Store.poke(u.id, 'web_claim', Date.now()); },
    start(u) {
      this.stop(); if (!this.on()) return;
      const due = () => { if (!document.hidden && Date.now() - this.last >= Math.max(this.EVERY, Sync.pollDelay()) - 500) this.look(u); };
      this.timer = setInterval(due, this.EVERY / 2);
      this.seen = () => { if (!document.hidden && Date.now() - this.last >= this.EVERY) this.look(u); };
      document.addEventListener('visibilitychange', this.seen); document.addEventListener('pointerdown', this.seen, { capture: true, passive: true });
      this.look(u);
    },
    stop() { clearInterval(this.timer); this.timer = null; if (this.seen) { document.removeEventListener('visibilitychange', this.seen); document.removeEventListener('pointerdown', this.seen, { capture: true }); this.seen = null; } },
    // Logout pressed here: the next login, wherever it is, takes nothing over (asked before the token is let go)
    leave() { if (this.on() && App.user) { try { Companies.rpc('device_logout', { device_in: this.id() }).catch(() => {}); } catch (e) { /* signed out already */ } } },
    async look(u) {
      if (this.busy || App.user !== u) return;
      this.busy = true; this.last = Date.now();
      try {
        try { await this.adopt(); } catch (e) { /* a server without device_rename: the id it has */ }
        if (App.user !== u) return;
        const claim = U.num(Store.peek(u.id, 'web_claim', 0)), me = this.id();
        const r = claim ? await Companies.rpc('device_login', { device_in: me, kind_in: 'web', waited: Math.max(0, Math.round((Date.now() - claim) / 1000)) }) : await Companies.rpc('device_look', { device_in: me });
        if (App.user !== u || !r || r.error) return;
        if (claim && U.num(Store.peek(u.id, 'web_claim', 0)) === claim) Store.poke(u.id, 'web_claim', 0);
        // (the trainer is told by mail that the login waits to be unlocked: the server's student function, once a lock)
        if (r.locked) { try { await Promise.race([Training.Students.call({ action: 'locked' }), new Promise(done => setTimeout(done, 6000))]); } catch (e) { /* the bell of the trainer says it too */ } if (App.user !== u) return; App.logout(); UI.alert('Login locked', this.lockedText(r)); return; }
        if (r.mine === false) { await this.out(u, U.num(r.devices)); return; }
        if (r.switched && r.student) UI.alert('Logged out on the other device', 'You were still logged in on another device, and it is logged out now. This has happened ' + r.switches + ' time' + (r.switches === 1 ? '' : 's') + ': at ' + r.most + ' your login is locked, and only your trainer' + (r.by ? ' (' + r.by + ')' : '') + ' can unlock it.\n\nPress Logout before you log in on another device: that is not counted.');
      } catch (e) { /* no connection, or a server without devices.sql: looked at again */ }
      finally { this.busy = false; }
    },
    lockedText: (r) => 'This student login is locked: it was used on another device ' + r.most + ' time' + (r.most === 1 ? '' : 's') + ' while still logged in on one. A student may use at most 2 devices. Ask your trainer' + (r.by ? ' (' + r.by + ')' : '') + ' or the BlitzBook admin to unlock it. Your books are kept.',
    // What is not sent yet goes up first (it is kept in this browser either way)
    async out(u, most) {
      if (!Sync.settled()) await Promise.race([Promise.resolve(Sync.run()).catch(() => {}), new Promise(r => setTimeout(r, 5000))]);
      if (App.user !== u) return;
      App.logout();
      UI.alert('Logged out', (most > 1 ? 'Your account can be logged in on ' + most + ' devices at a time. It was logged in on one more, so this one, logged in longest ago, is logged out.' : 'Your account was logged in on another device, so it is logged out here. One device at a time can be logged in.') + '\n\nLog in again to use it here. If that login was not yours, log in and change your password.');
    }
  };
  /* Two-step login (server/supabase/mfa.sql; the calls are in supabase.js): after the password, the 6-digit code of an
     authenticator app (Google Authenticator, Microsoft Authenticator, any other). Who is asked: a member the owner or
     an admin ticked under Members, and anybody who turned it on for themselves (Settings > Users & Roles). A login
     that is asked and has no app yet sets one up before the books open. The session that passed is renewed by what
     the server gave for that (Sync.link), not by the password this browser keeps. A student login is never asked. */
  const Mfa = {
    rt: {},   // token -> what renews it, of the logins that passed the second step here (App.login hands it to Sync)
    clean: (v) => String(v || '').replace(/\D/g, '').slice(0, 6),
    codeField: (id) => UI.field('Code', UI.input(id, '', { placeholder: '6 digits', attrs: ' maxlength="6" inputmode="numeric" autocomplete="one-time-code"' })),
    // The second step of a login (r: what the server answered to the password): the session that passed, null when given up
    pass(r) { return r.mfa.enrol ? this.setup(r.token, true) : this.ask(r.token, r.mfa.factor); },
    // A dialog with a code in it: checked against the factor on OK; resolves with the session, or null on Cancel
    dialog(title, body, token, factor) {
      return new Promise(done => {
        let busy = false;
        const go = async () => {
          if (busy) return false;
          const code = this.clean($('#mfCode', bg).value);
          if (code.length !== 6) { UI.toast('Enter the 6 digits of the code'); return false; }
          busy = true;
          try { const s = await Sync.call('mfa_verify', { token, factor: factor(), code }); this.rt[s.token] = s.refresh; done(s); return true; }
          catch (e) { UI.toast(e.message, 6000); if (bg.isConnected) { $('#mfCode', bg).value = ''; $('#mfCode', bg).focus(); } return false; }
          finally { busy = false; }
        };
        const bg = UI.modal({ title, cancelable: false, body: body + this.codeField('mfCode'), buttons: [{ label: 'Cancel', cls: 'outline', onClick: () => done(null) }, { label: 'Continue', cls: 'green', onClick: go }] });
        bg.id = 'mfDlg';
        $('#mfCode', bg).addEventListener('keydown', e => { if (e.key === 'Enter') go().then(k => { if (k) bg.remove(); }); });
        $('#mfCode', bg).focus();
      });
    },
    ask(token, factor) {
      return this.dialog('Enter the code', '<p>Open the authenticator app on your phone and enter the 6-digit code it shows for BlitzBook.</p><div class="hint" style="margin-bottom:10px">No longer have the phone? The owner or an admin of your company resets it under Members, and you set it up again at the next login.</div>', token, () => factor);
    },
    async setup(token, asked) {
      let en;
      try { en = await Sync.call('mfa_enrol', { token }); } catch (e) { UI.toast('Two-step login could not be set up: ' + e.message, 7000); return null; }
      // The picture comes as the text of an SVG: given to the page as an address that holds it whole
      const svg = String(en.qr || '').replace(/^data:image\/svg\+xml;utf-?8,/i, ''), src = /^</.test(svg.trim()) ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg) : en.qr;
      const p = this.dialog('Set up two-step login', '<p>' + (asked ? 'Your company asks for a code from an authenticator app at every login, after the password. ' : 'From now on every login asks for a code from an authenticator app, after the password. ') + 'It is set up once:</p>' +
        '<ol style="margin:0 0 10px 18px;padding:0"><li>Install an authenticator app on your phone: Google Authenticator, Microsoft Authenticator, or any other.</li><li>In the app add an account, and scan this picture.</li><li>Enter the 6-digit code the app then shows.</li></ol>' +
        '<div style="text-align:center;margin:0 0 10px"><img id="mfQr" alt="The picture to scan" style="width:190px;height:190px;background:#fff;padding:8px;border-radius:8px"></div>' +
        '<div class="hint" style="margin-bottom:10px">Cannot scan it? Type this key into the app instead: <b id="mfKey" style="user-select:all;word-break:break-all">' + esc(en.secret) + '</b>' + (en.uri && /^otpauth:/i.test(en.uri) ? ' &middot; <a id="mfOpen" href="' + esc(en.uri) + '">the app is on this phone</a>' : '') + '</div>', token, () => en.factor);
      const img = $('#mfDlg #mfQr'); if (img) { if (src) img.src = src; else img.remove(); }
      return p;
    },
    available() { return !!Sync.user && Sync.isSupabase() && !!App.user && !App.user.student; },
    // The login's own two-step login: turned on, moved to another phone, turned off (not while a company asks for it)
    async mine() {
      if (!this.available()) { UI.toast(U.withHelp('Two-step login is kept in your BlitzBook account on the server. This browser is not signed in to the server right now.'), 6000); return; }
      let st;
      try { st = await Sub.withToken((t) => Sync.call('mfa_status', { token: t })); } catch (e) { UI.toast(e.message, 6000); return; }
      const on = async () => { const s = await Sub.withToken((t) => this.setup(t, false)).catch(e => { UI.toast(e.message, 6000); return null; }); if (s) { Sync.setToken(s.token, s.refresh); UI.toast('Two-step login is on. Every login now asks for the code.', 6000, 'ok'); } };
      const off = async () => { await Sub.withToken((t) => Sync.call('mfa_off', { token: t })); };
      if (!st.enrolled) {
        UI.modal({ title: 'Two-step login', body: '<p>Two-step login is <b>off</b> for your login' + (st.required ? ', and your company asks for it: you set it up at your next login, or now' : '') + '.</p><p>With it on, every login asks for a 6-digit code from an authenticator app on your phone, after the password. Somebody who has your password cannot open your books without your phone.</p>',
          buttons: [{ label: 'Close', cls: 'outline' }, { label: 'Set it up', cls: 'green', onClick: () => { on(); } }] });
        return;
      }
      UI.modal({ title: 'Two-step login', body: '<p>Two-step login is <b>on</b> for your login: every login asks for the code of your authenticator app.</p>' + (st.asked ? '<p class="hint">Your company asks for it, so it stays on. With a new phone, set it up again here while you are still logged in.</p>' : ''),
        buttons: [{ label: 'Close', cls: 'outline' }, { label: 'Set up again (new phone)', cls: 'outline', onClick: () => { off().then(on, e => UI.toast(e.message, 6000)); } }].concat(st.asked ? [] : [{ label: 'Turn off', cls: 'red', onClick: () => { off().then(() => { Sync.setToken(Sync.state().token, ''); UI.toast('Two-step login is off', 4000); }, e => UI.toast(e.message, 6000)); } }]) });
    }
  };
  const Auth = {
    // Login / register page: brand showcase on the left (wide screens), the form box on the right
    frame(inner, tagline) {
      $('#root').innerHTML = '<div class="auth"><canvas class="auth-bg" id="authBg" aria-hidden="true"></canvas><section class="auth-art"><div class="brandline">' + BRAND + '</div>' + PILLS +
        '<h1>Your business<br>on the cloud,<br><em>powered by AI.</em></h1><p>Billing, projects, people, stock and accounts: one set of books, kept in the cloud and open on every device.</p>' +
        '<ul class="feats">' + FEATURES.map(f => '<li><span class="fi">' + icon(f[0]) + '</span>' + esc(f[1]) + '</li>').join('') + '</ul></section>' +
        '<section class="auth-pane"><div class="auth-brand"><span class="logo big">' + icon('bolt') + '</span><div class="name">Blitz<b>Book</b></div><div class="line">' + esc(tagline || 'Tax invoices, accounts, stock & payroll - in a blitz') + '</div>' + PILLS + '</div>' +
        '<div class="box">' + inner + '</div><div class="chips"><span>GST · VAT · Sales Tax</span><span>Accounts &amp; Stock</span><span>Payroll</span></div><div class="contact">Contact : <a href="mailto:info@blitzbook.co.in">info@blitzbook.co.in</a></div><div class="foot">blitzbook.co.in</div></section>' +
        '<button class="theme-fab" id="themeFab" title="Dark / light mode"></button></div>';
      $('#themeFab').onclick = () => Theme.toggle();
      // The moving background behind the text and the form (authbg.js)
      if (global.AuthBg) AuthBg.start($('#authBg'));
      // At a company's own address (<slug>.blitzbook.co.in) the page carries the company's name and logo
      Brand.show();
      // The eye beside a password field shows or hides what is typed
      $$('.ifield .eye').forEach(b => b.onclick = () => { const i = $('#' + b.dataset.eye); const shown = i.type === 'text'; i.type = shown ? 'password' : 'text'; b.innerHTML = icon(shown ? 'eye' : 'eyeoff'); b.title = shown ? 'Show password' : 'Hide password'; i.focus(); });
      Theme.apply();
    },
    // A pill input with a leading icon (and an eye for a password)
    // #join?e=..&p=..&n=..&c=..&r=..: the invitation link (Companies.joinLink)
    joinFromHash() { const m = /^#join\?(.*)$/.exec(location.hash || ''); if (!m) return null; const q = new URLSearchParams(m[1]), j = {}; ['e', 'p', 'n', 'c', 'r'].forEach(k => { j[k] = String(q.get(k) || '').trim(); }); j.e = j.e.toLowerCase(); return j.e || j.p ? j : null; },
    pendingJoin() { try { return JSON.parse(localStorage.getItem('blitzbook.join') || 'null'); } catch (e) { return null; } },
    rememberJoin(j) { try { if (j) localStorage.setItem('blitzbook.join', JSON.stringify(j)); else localStorage.removeItem('blitzbook.join'); } catch (e) { /* storage blocked */ } },
    joinBanner() { const j = this.pendingJoin(); return j ? '<div class="joinnote">' + icon('users') + '<span><b>' + esc(j.c || 'A company') + '</b> added you' + (j.r ? ' as ' + esc(Companies.ROLE_LABEL[j.r] || j.r) : '') + '. ' + (j.hasAccount ? 'Log in' : 'Register') + ' with <b>' + esc(j.e || j.p) + '</b> to open it.</span></div>' : ''; },
    /* A trainer's referral code (Training > Student Logins; server/supabase/referrals.sql): typed on Create Account, or
       brought by the link #ref=CODE. referral() asks the server whose code it is, before the OTP is sent: {by, label},
       or an Error in words. joinTrainer() makes the account that has just registered a student of that trainer. A join
       that could not be made (the connection went) is remembered with the account and made at its next login. */
    refFromHash() { const m = /^#ref=([A-Za-z0-9]{4,20})$/.exec(location.hash || ''); return m ? m[1].toUpperCase() : ''; },
    // who: {name, phone, email} of who registers, so that the trainer can be told of one who finds the code full
    async referral(code, who) {
      let r; try { r = await Supabase.rpc('referral_check', Object.assign({ code_in: code }, who ? { who_in: who } : {})); }
      catch (e) { throw new Error(e.status === 404 ? 'Referral codes are not set up on the server yet. Leave the box empty to register without one.' : 'The referral code could not be checked: ' + (e.message || 'no connection') + '.'); }
      if (!r || r.error) throw new Error((r && r.error) || 'This referral code is not known.');
      return r;
    },
    async joinTrainer(u, token, code) {
      const res = await fetch(Sync.apiBase() + '/functions/v1/student', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: Sync.supabaseKey(), Authorization: 'Bearer ' + token }, body: JSON.stringify({ action: 'join', code }) });
      const j = await res.json().catch(() => null);
      // final: the server said no to this code (status 200 with the words); anything else is tried again at the next login
      if (!j || !j.ok) { const e = new Error((j && j.error) || 'Server error ' + res.status); e.status = res.status; e.final = res.status === 200; throw e; }
      const users = Store.users(), rec = users.find(x => x.id === u.id); if (rec) { rec.student = true; Store.saveUsers(users); }
      u.student = true; u.by = j.by || ''; Store.poke(u.id, 'refcode', '');
      return j;
    },
    // A student the trainer declined asks for the approval once more (Brand.declined): {ok, by}, or an Error in words
    async askAgain(token) {
      const res = await fetch(Sync.apiBase() + '/functions/v1/student', { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: Sync.supabaseKey(), Authorization: 'Bearer ' + token }, body: JSON.stringify({ action: 'ask' }) });
      const j = await res.json().catch(() => null);
      if (!j || !j.ok) throw new Error(j && j.error && !/^Unknown action$/.test(j.error) ? j.error : 'The request could not be sent (' + res.status + '). Try again in a while.');
      return j;
    },
    /* A student who registered at blitzbook.co.in without the referral code of the trainer has an account like any
       other, and no practice. For a week from the registration (the server joins no older account: student_join) the
       dashboard and the first Company Profile offer "I am a student: enter referral code". The code is checked and the
       account joined as on Create Account; then the login goes on at the address of the trainer's institute
       (blitzbook.co.in/<its name>), where the student's screens are: at once, or, where the trainer approves each
       student first, after the message that says so. */
    REF_DAYS: 7,
    // (not at the address of a company that does not train, wellexsa.blitzbook.co.in: nobody is a student there)
    mayRefer(u) { u = u || App.user; if (Brand.slug() && !(Brand.cached() || {}).training) return false; return !!u && !student() && !Store.cid && Auth.hosted() && U.num(u.createdAt) > 0 && Date.now() - U.num(u.createdAt) < this.REF_DAYS * 86400000; },
    enterReferral(after) {
      UI.prompt('Referral code', 'Referral code from your trainer', '', (v) => {
        const u = App.user, code = String(v || '').trim().toUpperCase();
        if (!/^[A-Z0-9]{4,20}$/.test(code)) { UI.toast('Enter the referral code your trainer gave you'); return false; }
        Auth.referral(code, { name: u.name || '', phone: u.phone || '', email: u.email || '' }).then(r => Sub.withToken((token) => Auth.joinTrainer(u, token, r.code || code))).then(async () => {
          if (App.user !== u) return;
          if (after) after();
          let c = null; try { c = await Companies.rpc('student_cover'); } catch (e) { /* asked again by studentCover */ }
          if (App.user !== u) return;
          const site = c && Brand.SLUG.test(String(c.slug || '')) ? String(c.slug) : '', by = u.by || (c && c.by) || 'your trainer';
          if (site) Store.poke(u.id, 'student_site', site);
          if (c && c.waiting === true) {
            // (nothing opens before the approval: the message, then the login page of the institute)
            App.logout();
            UI.alert('Waiting for approval', 'You are registered as a student of ' + by + ', who has been notified. You can log in once ' + by + ' has approved you: an email will tell you.' + (Brand.away(site) ? '\n\nYour login works at https://' + Brand.address(site) + ' : press OK to go there.' : ''), () => { if (Brand.away(site)) location.replace(Brand.url(site)); });
            return;
          }
          UI.toast('You are now a student of ' + by + '.', 5000, 'ok');
          if (Brand.away(site)) { location.replace(Brand.url(site)); return; }
          App.studentCover(); App.refreshNav(); App.go('dashboard');
        }, e => UI.toast(e.message, 7000));
      }, { okLabel: 'Join' });
    },
    // A student login whose trainer let it go, or is gone, joins another trainer with a code
    joinAgain() { this.enterReferral(); },
    // Where an invitation link lands: Login when the identity has an account, Register with the details filled in otherwise
    async start(j) {
      // The server says whether the identity has an account; this browser's own list only when it cannot be asked
      let has = !!Store.findUser(j.e || j.p);
      try { if (await Sync.ready()) { const r = await Sync.call('exists', { identity: j.e || j.p }); has = !!(r && r.exists); } } catch (e) { /* no server to ask: this browser's list */ }
      j.hasAccount = has; this.rememberJoin(j);
      if (has) { this.login(); $('#lId').value = j.e || j.p; $('#lPw').focus(); }
      else { this.register(); if (j.n) $('#rName').value = j.n; if (j.p) { const sp = U.splitPhone(j.p); $('#rCc').value = sp.country; $('#rCc').onchange(); $('#rPhone').value = sp.national; } if (j.e) $('#rEmail').value = j.e; $(j.n && j.p ? '#rPw' : j.n ? '#rPhone' : '#rName').focus(); }
    },
    ifield(id, ic, placeholder, opts) {
      opts = opts || {};
      return '<div class="ifield' + (opts.type === 'password' ? ' pw' : '') + '"><span class="ii">' + icon(ic) + '</span>' + UI.input(id, '', Object.assign({ placeholder }, opts)) +
        (opts.type === 'password' ? '<button type="button" class="eye" data-eye="' + id + '" title="Show password">' + icon('eye') + '</button>' : '') + '</div>';
    },
    // The account as this browser knows it, created or brought up to date from the server's answer
    keep(su, pwHash, u) {
      const users = Store.users();
      let rec = u ? users.find(x => x.id === u.id) : null;
      if (!rec) { rec = { id: users.reduce((m, x) => Math.max(m, x.id), 0) + 1, createdAt: su.createdAt || Date.now() }; users.push(rec); }
      Object.assign(rec, { name: su.name || rec.name || '', phone: su.phone || rec.phone || '', email: su.email || rec.email || '', password: pwHash, student: su.student === true || (su.student === undefined && !!rec.student) });
      Store.saveUsers(users);
      return rec;
    },
    login() {
      Auth.frame(Auth.joinBanner() + '<div class="ghead">Welcome back</div><div class="tag">Sign in to open your books</div>' +
        Auth.ifield('lId', 'user', 'Mobile number, email or student login ID', { attrs: ' autocomplete="username" title="Outside India: the mobile number with its country code (+971 ...), or the email. A student: the login ID given by your teacher."' }) + Auth.ifield('lPw', 'lock', 'Password', { type: 'password', attrs: ' autocomplete="current-password"' }) +
        '<div class="links right"><button class="link" id="lReset">Forgot password?</button></div>' +
        '<button class="btn block" id="lGo">Login</button>' +
        '<div class="divider"><span>new here?</span></div><button class="btn block outline" id="lReg">Create a free account</button><div class="note">30 days free</div>');
      // Inside the Android app the app signs the page in (PortalActivity fills this form and sends it): the form stays
      // out of sight meanwhile, and shows only when that did not work, so nobody logged in to the app is asked again
      const box = $('.auth .box'), unquiet = () => { if (box && box.isConnected) box.classList.remove('quiet'); };
      if (Native.android && box) {
        box.classList.add('quiet');
        box.insertAdjacentHTML('afterbegin', '<div class="quietmsg" id="lWait">Opening your books&hellip;</div>');
        setTimeout(unquiet, 20000);
      }
      let busy = false;
      const go = async () => {
        if (busy) return;
        const id = U.identity(UI.val('lId')), pw = UI.val('lPw');
        if (!id || !pw) { UI.toast('Please fill all fields'); return; }
        busy = true;
        try {
          const h = await hash(pw);
          // (a student types the login ID the member gave: it is kept here as the address the server knows it by)
          let u = Store.findUser(id) || (id.includes('@') ? null : Store.findUser(id + STUDENT_DOMAIN)), token = '';
          const local = !!u && u.password === h;
          // With a sync server the account lives there, so an account made in the app can sign in here and a
          // password changed elsewhere stops working here. Without one (or offline) this browser's copy decides.
          if (await Sync.ready()) {
            let r = null;
            try { r = await Sync.call('login', { identity: id, pw: h }); u = Auth.keep(r.user, h, u); token = r.token; }
            catch (e) {
              // (a login this server does not know: one of a company that moved to its own server is taken to its name)
              if (e.status === 404 && await Brand.goMoved(id, h)) return;
              if (e.status === 401) { UI.toast('Invalid login or password'); return; }
              if (e.status === 429) { UI.toast(e.message); return; }
              if (!local) { UI.toast(e.status || u ? 'Invalid login or password' : 'Cannot reach the server to sign in. Check the connection and try again.'); return; }
            }
            // Two-step login: the code of the authenticator app, or setting one up, before anything is opened
            if (r && r.mfa) { unquiet(); const s = await Mfa.pass(r); if (!s) return; token = s.token; }
          } else if (!local) { UI.toast('Invalid login or password'); return; }
          const v = await Brand.admit(u, token);
          // (a student or a trainer of a training company with a name of its own: taken to the name, logged in)
          if (v && (v.student || v.trainer) && v.site && await Brand.toName(u, token, Mfa.rt[token] || '', v.site)) return;
          // (a login of a company with a name of its own: taken there, logged in, with nothing asked)
          if (v && v.own) { Brand.send(u, token, Mfa.rt[token] || '', v.site); return; }
          if (v) { Brand.refuse(v); return; }
          OneDevice.mark(u);
          App.login(u, token);
        } finally { busy = false; if (!App.user) unquiet(); }
      };
      $('#lGo').onclick = go; $('#lPw').addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
      $('#lReg').onclick = () => Auth.register();
      $('#lReset').onclick = () => Auth.reset();
    },
    validPassword(p) { return p.length >= 6 && /[A-Za-z]/.test(p) && /\d/.test(p) && /[^A-Za-z0-9]/.test(p); },
    // Where an OTP went, for the message shown after sending it
    otpSentText(r, phone) {
      if (r.test) return 'OTP for ' + phone + '\n\n(Test mode) Your 6-digit OTP is: ' + r.otp + '\n\nThe server has no SMS or email sender set up, so the OTP is shown here instead of being sent. See server/README.md.';
      const to = [r.to && r.to.phone ? (String(r.to.phone).startsWith('+') ? r.to.phone : '+91 ' + r.to.phone) : '', r.to && r.to.email ? r.to.email : ''].filter(Boolean).join(' and ');
      return 'A 6-digit OTP was sent to ' + to + '. It is valid for 10 minutes.' + (r.to && r.to.email ? '\n\nThe mail comes from info@blitzbook.co.in. Not in the inbox? Check the spam folder' + (String(r.to.email).includes('***') ? '.' : ', and that the address above is spelt right: if it is not, correct it and press Resend OTP.') : '');
    },
    // With the hosted server (Supabase) an OTP is always a real one, mailed from info@blitzbook.co.in. When that server
    // cannot be reached nothing is made up here: the person is told, and how to get through. (A test OTP shown on
    // screen is only for a portal without a server, or with a sync server of one's own that is not answering.)
    hosted() { return !!(Sync.isSupabase && Sync.isSupabase()); },
    unreachable() {
      UI.alert('Cannot reach the BlitzBook server', 'The OTP could not be sent because this device cannot reach the BlitzBook server.\n\n' +
        '1. Check the internet connection and try again.\n' +
        '2. Some internet providers block the server. In Chrome or Edge switch on Settings > Privacy and security > Security > Use secure DNS (choose Cloudflare 1.1.1.1), then reload this page. Mobile data or another network also works.\n\n' +
        'The OTP is mailed from info@blitzbook.co.in once the server is reached. If it still does not work, write to info@blitzbook.co.in.');
    },
    register() {
      Auth.frame(Auth.joinBanner() + '<div class="ghead">Create Account</div><div class="tag">Register and use BlitzBook free for 30 days</div>' +
        Auth.ifield('rName', 'user', 'Full name', { attrs: ' autocomplete="name"' }) +
        // The country of the mobile number: an Indian number is ten digits, any other is kept with its country code.
        // It is also the country the books start in (Company Profile, where it can be changed).
        '<div class="ccrow"><select id="rCc" title="Country" aria-label="Country">' + U.DIAL.map(d => '<option value="' + d[0] + '">' + esc(d[1]) + (d[2] ? ' (+' + d[2] + ')' : '') + '</option>').join('') + '</select>' +
        Auth.ifield('rPhone', 'phone', 'Mobile number (10 digits)', { type: 'tel', attrs: ' maxlength="10" inputmode="tel" autocomplete="tel"' }) + '</div>' +
        Auth.ifield('rEmail', 'mail', 'Email address', { type: 'email', attrs: ' autocomplete="email"' }) + Auth.ifield('rPw', 'lock', 'Password', { type: 'password', attrs: ' autocomplete="new-password"' }) +
        Auth.ifield('rRef', 'users', '', { attrs: ' maxlength="20" autocomplete="off" style="text-transform:uppercase" title="Students: the code your trainer gave you. Leave it empty if you have none."' }) +
        '<div class="hint" id="rHint">6+ characters with a letter, a number and a special character. The OTP and your activation codes go to the mobile number and the email.</div>' +
        '<div id="otpBox" class="hidden">' + Auth.ifield('rOtp', 'key', 'Enter the 6-digit OTP', { attrs: ' maxlength="6" inputmode="numeric"' }) + '</div>' +
        '<button class="btn block" id="rSend">Send OTP</button><div class="links"><button class="link hidden" id="rResend">Resend OTP</button></div>' +
        '<div class="note">By registering you will be asked to accept the Terms &amp; Conditions: the books you keep are yours; nothing in them belongs to blitzbook.co.in.</div>' +
        '<div class="links"><button class="link" id="rBack">Already registered? Login</button></div>', 'Create your account - 30 days free');
      // viaServer: the OTP was issued by the sync server, which also checks it. Otherwise (no server, or the
      // server could not be reached) the browser makes a test OTP and the account is created here.
      let code = '', otpPhone = '', otpEmail = '', busy = false, viaServer = false, trainer = null;
      $('#rRef').value = Auth.refCode || (Brand.practice() ? Brand.PRACTICE.code : '');
      const refNow = () => UI.val('rRef').trim().toUpperCase(), refBad = (msg) => { UI.mark('rRef', true); UI.toast(msg, 7000); };
      // The mobile box follows the country: ten digits for India, the number without its country code for the others,
      // the whole number with + and the code for a country that is not in the list
      const HINT = $('#rHint').textContent;
      const ccShow = () => { const cc = $('#rCc').value, home = cc === 'IN', p = $('#rPhone'); p.placeholder = home ? 'Mobile number (10 digits)' : cc ? 'Mobile number, without +' + U.REGIONS[cc].dial : 'Mobile number with + and the country code'; p.maxLength = home ? 10 : 18; $('#rHint').textContent = home ? HINT : '6+ characters with a letter, a number and a special character. Outside India the OTP comes by email, and you log in with the email or the mobile number with its country code.'; };
      $('#rCc').onchange = ccShow; ccShow();
      // The number as it is kept for the account: '' while what is typed cannot be one
      const phoneOf = () => U.accountPhone($('#rCc').value, UI.val('rPhone'));
      const step2 = () => { $('#otpBox').classList.remove('hidden'); $('#rResend').classList.remove('hidden'); $('#rSend').textContent = 'Verify & Register'; $('#rSend').onclick = verify; $('#rOtp').value = ''; $('#rOtp').focus(); };
      const localOtp = (phone) => { viaServer = false; code = otp(); UI.alert('OTP Sent', 'OTP sent to ' + U.showPhone(phone) + '\n\n(Test mode) Your 6-digit OTP is: ' + code); step2(); };
      const send = async () => {
        if (busy) return;
        const name = UI.val('rName').trim(), phone = phoneOf(), email = UI.val('rEmail').trim().toLowerCase(), pw = UI.val('rPw');
        if (!name) return UI.toast('Enter your name');
        if (!Auth.validPassword(pw)) return UI.toast('Password needs 6+ characters with a letter, digit and special character');
        if (!phone) return UI.toast($('#rCc').value === 'IN' ? 'Enter a valid 10-digit mobile number' : $('#rCc').value ? 'Enter a valid mobile number for ' + U.REGIONS[$('#rCc').value].name + ', without the country code' : 'Enter the mobile number with + and its country code, for example +44 7700 900123', 5000);
        if (!email) return UI.toast('Enter your email: the OTP is sent to it');
        if (!U.isValidEmail(email)) return UI.toast('Enter a valid email');
        // The server decides whether the number / email has an account: the copy this browser kept of an account that
        // was removed there must not stand in the way. Only without a server does this browser's own list decide.
        const known = !!(Store.findUser(phone) || Store.findUser(email)), taken = () => UI.toast('This mobile number or email is already registered on this browser. Please login.', 5000);
        $('#rRef').classList.remove('err'); trainer = null;
        if (refNow() && !Auth.hosted()) return refBad('A referral code is checked on the BlitzBook server, and this portal is not connected to it. Leave the box empty to register without one.');
        busy = true; $('#rSend').disabled = true;
        try {
          otpPhone = phone; otpEmail = email;
          // A ping that failed earlier (the page was opened offline) is asked again before giving up
          if (!(await Sync.ready()) && !(Auth.hosted() && await Sync.recheck())) { if (Auth.hosted()) Auth.unreachable(); else if (known) taken(); else localOtp(phone); return; }
          { const b = await Brand.load(); if (b && b.training && !refNow()) { refBad('Only students register here: enter the referral code your trainer gave you.'); return; } }
          if (refNow()) { const ref = refNow(); try { trainer = Object.assign({}, await Auth.referral(ref, { name, phone, email }), { code: ref }); } catch (e) { refBad(e.message); return; } }
          try {
            const r = await Sync.call('otp', { purpose: 'register', phone, email });
            viaServer = true; code = '';
            UI.alert('OTP Sent', Auth.otpSentText(r, U.showPhone(phone)) + (trainer ? '\n\nYou are registering as a student of ' + (trainer.by || 'your trainer') + (trainer.label ? ' (' + trainer.label + ')' : '') + ', who will see your name and your email' + (trainer.minutes ? '' : ' and has to approve you before you can log in') + '. A student login opens the accounts and the Training screens' + (trainer.minutes ? ', and works free for ' + trainer.minutes + ' minutes from the moment you register.' + (Brand.practice() ? ' After that it is ' + ('₹' + Brand.PRACTICE.price) + ' for ' + Brand.PRACTICE.days + ' days, paid online.' : '') : trainer.until ? ', and works till ' + U.dmy(new Date(+trainer.until)) + '.' : ', once your trainer has added a licence to it.') : ''));
            step2();
          } catch (e) {
            if (e.status === 409) { UI.toast(trainer ? 'This mobile number or email already has an account. Log in, and join this course under Training > My courses > Join another course.' : 'This mobile number or email already has an account. Please login.', trainer ? 9000 : 5000); return; }
            if (e.status) { UI.toast(e.message, 6000); return; }
            if (Auth.hosted()) { Sync.pinged = null; Auth.unreachable(); }
            else if (known) taken(); else localOtp(phone); // a sync server of one's own, unreachable: the account is created here and joins the server later
          }
        } finally { busy = false; $('#rSend').disabled = false; }
      };
      const verify = async () => {
        if (busy) return;
        const name = UI.val('rName').trim(), phone = phoneOf(), email = UI.val('rEmail').trim().toLowerCase(), entered = UI.val('rOtp').trim();
        if (phone !== otpPhone || email !== otpEmail) return UI.toast('Mobile number or email changed. Please request a new OTP.');
        if (!/^\d{6}$/.test(entered)) return UI.toast('Enter the 6-digit OTP');
        if (refNow() !== (trainer ? trainer.code : '')) return UI.toast('The referral code changed. Press Resend OTP, so that it is checked.', 6000);
        if (!viaServer && entered !== code) return UI.toast('Invalid OTP');
        busy = true; $('#rSend').disabled = true;
        try {
          const h = await hash(UI.val('rPw'));
          let token = '', createdAt = Date.now();
          if (viaServer || await Sync.ready()) {
            try { const r = await Sync.call('register', Object.assign({ name, phone, email, pw: h }, viaServer ? { otp: entered } : {})); token = r.token; createdAt = r.user.createdAt; }
            catch (e) {
              if (e.status === 409) { UI.toast('This mobile number or email already has an account. Please login.'); Auth.login(); return; }
              if (e.status) { UI.toast(e.message, 5000); return; }
              if (viaServer) { UI.toast('Cannot reach the server to check the OTP. Check the connection and try again.', 5000); return; }
            }
          }
          const users = Store.users(), same = (x) => x.phone === phone || (x.email || '').toLowerCase() === email;
          // A copy this browser kept of the same number / email (its account was removed on the server and is now
          // registered again): that record carries on with the new details, and its books meet the server afresh
          let u = users.find(same);
          if (u) {
            if (!token) { UI.toast('This mobile number or email is already registered on this browser. Please login.', 5000); return; }
            Object.assign(u, { name, phone, email, password: h, createdAt });
            users.forEach(x => { if (x !== u && same(x)) { if (x.phone === phone) x.phone = ''; if ((x.email || '').toLowerCase() === email) x.email = ''; } });
            Store.poke(u.id, 'sync', {});
          } else { u = { id: (users.reduce((m, x) => Math.max(m, x.id), 0) + 1), name, phone, email, password: h, createdAt }; users.push(u); }
          Store.saveUsers(users);
          // The books of a new account start in the country it registered from (Company Profile asks for the rest)
          { const cc = $('#rCc') ? $('#rCc').value : 'IN'; if (cc && cc !== 'IN' && U.REGIONS[cc] && !Store.peek(u.id, 'company', null)) Store.poke(u.id, 'company', { country: cc, fyMonth: U.fyMonthFor(cc) }); }
          if (trainer && token) {
            Store.poke(u.id, 'refcode', trainer.code); Auth.refCode = '';
            try { await Auth.joinTrainer(u, token, trainer.code); }
            catch (e) { if (e.final) Store.poke(u.id, 'refcode', ''); UI.alert('Not joined to your trainer', 'Your account is made, but it is not a student login of ' + (trainer.by || 'your trainer') + ' yet: ' + (e.message || 'no connection') + (e.final ? '\n\nIt is an ordinary account. Ask your trainer for a student login.' : '\n\nThis is tried again when you log in next.')); }
          }
          // A student who registered elsewhere goes on at the trainer's address, and only a student goes on there
          const v = await Brand.admit(u, token);
          if (v && v.own) { Brand.send(u, token, Mfa.rt[token] || '', v.site); return; }
          if (v) { Auth.login(); if (!v.pending) Brand.refuse(v); return; }
          Terms.show(u, () => { OneDevice.mark(u); UI.toast(u.student ? 'Welcome, ' + u.name + '! You are a student of ' + (u.by || 'your trainer') + '.' : 'Welcome, ' + u.name + '! BlitzBook is activated for 30 days.', 6000, 'ok'); App.login(u, token); },
            () => UI.toast('The terms have to be accepted to use BlitzBook. You can accept them when you log in.', 6000));
        } finally { busy = false; const b = $('#rSend'); if (b) b.disabled = false; }
      };
      $('#rSend').onclick = send; $('#rResend').onclick = send; $('#rBack').onclick = () => Auth.login();
    },
    reset() {
      // viaServer: the sync server sent the OTP to the account's mobile / email and checks it, so the password
      // can be reset from any device. Without a server the browser's own copy of the account is reset.
      let code = '', user = null, identity = '', viaServer = false;
      const bg = UI.modal({ title: 'Reset Password', body: UI.field('Registered Mobile / Email', UI.input('xId', '')) + '<div id="xStep2" class="hidden">' + UI.field('OTP', UI.input('xOtp', '', { placeholder: 'Enter 6-digit OTP', attrs: ' maxlength="6" inputmode="numeric"' })) + UI.field('New Password', UI.input('xPw', '', { type: 'password', placeholder: 'min 6 chars, letters, numbers & a special character' })) + UI.field('Confirm New Password', UI.input('xPw2', '', { type: 'password' })) + '</div>',
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Send Reset OTP', onClick: async (bg) => {
          const btn = $$('.mf .btn', bg)[1];
          const toStep2 = () => { $('#xId', bg).disabled = true; $('#xStep2', bg).classList.remove('hidden'); btn.textContent = 'Reset Password'; $('#xOtp', bg).focus(); };
          if (!$('#xStep2', bg).classList.contains('hidden')) {
            // Step 2: check the OTP and set the password
            const entered = UI.val('xOtp', bg).trim();
            if (!/^\d{6}$/.test(entered)) { UI.toast('Enter the 6-digit OTP'); return false; }
            if (!viaServer && entered !== code) { UI.toast('Invalid OTP'); return false; }
            const p = UI.val('xPw', bg); if (!Auth.validPassword(p)) { UI.toast('Password needs 6+ characters with a letter, digit and special character'); return false; }
            if (p !== UI.val('xPw2', bg)) { UI.toast('Passwords do not match'); return false; }
            const h = await hash(p);
            btn.disabled = true;
            try {
              if (viaServer) {
                let r;
                try { r = await Sync.call('reset', { identity, otp: entered, pw: h }); }
                catch (e) { UI.toast(e.status ? e.message : 'Cannot reach the server. Connect to the internet to reset the password.', 5000); return false; }
                const u = Auth.keep(r.user, h, user);
                Store.poke(u.id, 'sync', Object.assign(Store.peek(u.id, 'sync', {}), { token: r.token }));
              } else if (await Sync.ready()) {
                // The account on the sync server can only be changed by a device that is signed in to it
                const st = Store.peek(user.id, 'sync', {});
                let done = false;
                try {
                  if (st.token) { try { const r = await Sync.call('password', { token: st.token, pw: h }); st.token = r.token; Store.poke(user.id, 'sync', st); done = true; } catch (e) { if (e.status !== 401) throw e; } }
                  if (!done && (await Sync.call('exists', { identity: user.phone || user.email })).exists) { UI.toast('This browser is signed out of the account. Log in with the current password, or reset it on a device that is signed in.', 6000); return false; }
                } catch (e) { UI.toast('Cannot reach the server. Connect to the internet to reset the password.', 5000); return false; }
                const users = Store.users(); users.find(x => x.id === user.id).password = h; Store.saveUsers(users);
              } else { const users = Store.users(); users.find(x => x.id === user.id).password = h; Store.saveUsers(users); }
            } finally { btn.disabled = false; }
            UI.toast('Password reset successfully! Please log in.'); return true;
          }
          // Step 1: find the account and send the OTP
          identity = U.identity(UI.val('xId', bg));
          if (!identity) { UI.toast('Enter the registered mobile number or email'); return false; }
          user = Store.findUser(identity);
          btn.disabled = true;
          try {
            if (await Sync.ready() || (Auth.hosted() && await Sync.recheck())) {
              try {
                const r = await Sync.call('otp', { purpose: 'reset', identity });
                viaServer = true; code = '';
                UI.alert('OTP Sent', Auth.otpSentText(r, identity)); toStep2(); return false;
              } catch (e) {
                if (e.status === 404 && !user) { UI.toast('Account not found with this mobile / email', 5000); return false; }
                if (e.status && e.status !== 404) { UI.toast(e.message, 6000); return false; }
                if (!user) { UI.toast('Cannot reach the server. Connect to the internet to reset the password.', 5000); return false; }
              }
            }
            if (Auth.hosted()) { Sync.pinged = null; Auth.unreachable(); return false; }
            if (!user) { UI.toast('Account not found with this mobile / email', 5000); return false; }
            viaServer = false; code = otp(); UI.alert('OTP Sent', 'Reset OTP sent to ' + identity + '\n\n(Test mode) Your 6-digit OTP is: ' + code);
            toStep2(); return false;
          } finally { btn.disabled = false; }
        } }] });
      return bg;
    }
  };

  // ------------------------------------------------------------ dashboard
  // Rolls a stat from zero up to its value. The element already holds the final text, so this is decoration only.
  function countUp(el, to, fmt) {
    if (!to || !window.requestAnimationFrame || window.matchMedia('(prefers-reduced-motion: reduce)').matches || $('#view').classList.contains('still')) return;
    const t0 = performance.now(), dur = 700;
    const step = (t) => { const p = Math.min(1, (t - t0) / dur); el.textContent = fmt(p < 1 ? to * (1 - Math.pow(1 - p, 3)) : to); if (p < 1 && el.isConnected) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  App.routes.dashboard = function () {
    const c = Store.company(), invs = Biz.invoices(), co = Companies.current();
    // The cards of At a glance in the order chosen for them; each card is its HTML, known by its data-key and data-name
    const glance = (cards) => ordered(cards.filter(Boolean), Store.get('glance_order', []), { key: h => (/data-key="([^"]*)"/.exec(h) || [])[1], name: h => (/data-name="([^"]*)"/.exec(h) || [])[1] || '', count: () => 0 }).join('');
    const now = new Date(), h = now.getHours();
    const greet = (h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening') + ' · ' + now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    const total = (i) => U.num(i.totals.rounded) || U.num(i.totals.grand);
    const month = invs.filter(i => U.dateMs(i.date) >= monthStart);
    const salesMonth = month.reduce((s, i) => s + total(i), 0);
    // What customers still owe on credit invoices, after the receipts mapped to them
    const open = Biz.outstanding().open, credit = open.reduce((s, r) => s + r.balance, 0);
    // What is still owed to suppliers on credit purchase bills, after the payments against them
    const bills = Books.payables().open, payable = bills.reduce((s, r) => s + r.balance, 0), overdueBills = bills.filter(r => r.days > 30).length;
    const latest = [], sold = new Map(); invs.forEach(i => i.items.forEach(it => { const d = String(it.desc || '').trim(); if (!d) return; sold.set(d.toLowerCase(), (sold.get(d.toLowerCase()) || 0) + 1); if (latest.length < 8 && !latest.some(r => r.toLowerCase() === d.toLowerCase())) latest.push(d); }));
    // The last eight products sold, in the order chosen for them (a product sold since goes in front of a dragged order)
    const recent = ordered(latest, Store.get('recent_order', []), { key: r => r.toLowerCase(), name: r => r, count: r => sold.get(r.toLowerCase()) || 0, newFirst: true });
    // Arrange, Sort and (once an order was chosen) Reset order beside a heading
    const tools = (pre, key) => '<span class="tilehint"><button class="link small" id="' + pre + 'Arrange">Arrange</button> · <button class="link small" id="' + pre + 'Sort">Sort</button>' + (orderSet(Store.get(key, [])) || (pre === 'tile' && Object.keys(Store.get('tile_size', {}) || {}).length) ? ' · <button class="link small" id="' + pre + 'Reset">Reset order</button>' : '') + '</span>';
    // A student's dashboard opens with the portfolio of the practice (trainfolio.js): registered, the GST registration, the returns, the next step
    // (turned off since 29 Dec 2026: Training.Folio.onDash)
    const folio = student() && global.Training && Training.Folio && Training.Folio.onDash ? Training.Folio.html() : '';
    // ... and that of the owner and the admins of a company that trains with My students: the figures of the class
    const klass = !student() && global.Training && Training.Board ? Training.Board.homeHtml() : '';
    // ... and that of the owner and the admins of a company it is turned on for with Business overview (bizdash.js),
    // which says more of what At a glance says, and so takes its place
    // (roledash.js: the desk of the role that is logged in; the business overview is one of them)
    const desk = global.RoleDash && RoleDash.on(), biz = desk ? RoleDash.html() : global.BizDash && BizDash.on() ? BizDash.html() : '';
    const stat = (id, ic, a, b, k, v, s, go) => '<div class="stat' + (go ? ' tap' : '') + '" data-key="' + id + '" data-name="' + esc(k) + '" style="--a:' + a + ';--b:' + b + '"' + (go ? ' data-go="' + go + '" role="button" tabindex="0" title="Tap for ageing"' : '') + '><div class="ic-badge">' + icon(ic) + '</div><div class="meta"><div class="k">' + k + '</div><div class="v" id="' + id + '">' + v + '</div><div class="s">' + esc(s) + '</div></div></div>';
    const root = App.view(
      '<section class="hero"><span class="orb o1"></span><span class="orb o2"></span>' +
      '<div class="art" aria-hidden="true"><div class="sheet s1"><i></i><i></i><i></i><i></i><u></u></div><div class="sheet s2"><i></i><i></i><i></i><i></i><u></u></div><div class="coin">₹</div></div>' +
      '<div class="greet">' + esc(greet) + '</div><h1 class="co">' + esc(App.coName() || (student() ? 'Welcome' + (App.user.name ? ', ' + App.user.name : '') : 'Set up your Company Profile')) + '</h1>' +
      '<div class="chips"><span class="chip">' + (c.gstin && !(student() && !(global.Training && Training.mineNow())) ? 'GSTIN ' + esc(c.gstin) : student() ? 'Without GST: no GSTIN' : 'No GSTIN') + '</span>' + (c.gstin && c.gstType === 'Composition' && U.isIndia() ? '<span class="chip" id="heroComp">Composition: BILL OF SUPPLY</span>' : '') + '<span class="chip">' + esc(U.activityText(c)) + '</span>' +
      // Whose login this is (the top bar says it too; on a phone there is no room for the name there)
      '<button type="button" class="chip tap" id="heroUser" title="My Profile">Logged in: ' + esc(App.myName() || App.identity()) + (student() ? ' (Student)' : '') + '</button>' +
      // Which company of the account is open, with the group and the role there; the chip switches companies
      (co && co.group_name ? '<span class="chip">' + esc(co.group_name) + '</span>' : '') + (Store.cid ? '<span class="chip">' + esc(Companies.memberLabel()) + (co && co.owner_name ? ' · ' + esc(co.owner_name) : '') + '</span>' : '') +
      (Companies.canSwitch() ? '<button class="chip tap" id="coSwitch" title="Switch company">Switch company ▾</button>' : '') +
      // (registered here without the referral code of the trainer: Auth.enterReferral)
      (Auth.mayRefer() ? '<button class="chip tap" id="heroRef" title="Registered as a student without the referral code of your trainer? Enter it here">I am a student: enter referral code</button>' : '') + '</div>' +
      (Companies.mayOpen('invoice') ? '<div class="cta"><button class="btn light" data-go="invoice">' + icon('plus') + 'New Invoice</button><button class="btn ghost" data-go="sales">View Sales' + icon('arrow') + '</button></div>' : '<div class="cta"><button class="btn light" data-go="clock">' + icon('clock') + 'Web Clock</button></div>') + '</section>' +
      biz + (folio ? '<div class="section-title">My portfolio</div>' + folio : '') + klass +
      // (a tap on a recent product starts an invoice: not for a role that makes none)
      (recent.length && Companies.mayOpen('invoice') ? '<div class="section-title">Recent products' + (recent.length > 1 ? tools('rec', 'recent_order') : '') + '</div><div class="recent" id="recentRow">' + recent.map(r => '<button data-item="' + esc(r) + '">' + esc(r) + '</button>').join('') + '</div>' : '') +
      '<div class="section-title">What would you like to do?' + tools('tile', 'tile_order') + '</div><div class="tiles dash" id="tiles">' +
      tileList().map(t => { const h = tileHref(t.key), tag = h ? 'a' : 'button'; return '<' + tag + (h ? ' href="' + esc(h) + '" draggable="false"' : '') + ' class="tile' + (t.key === 'training' && trainGlow() ? ' glow' : '') + '" data-go="' + t.key + '" style="--a:' + t.a + ';--b:' + t.b + '"><span class="badge">' + icon(t.ic) + '</span><span class="tx"><span class="t">' + esc(t.t) + '</span></span><span class="go">' + icon('arrow') + '</span></' + tag + '>'; }).join('') + '</div>' +
      // The month's figures close the page (not for an HR member, who sees nothing of the books)
      // ... nor for a role that does not open the Sales Report: a steward or a chef is not shown what the company sold
      (biz || ['hr', 'manager', 'employee'].includes(Companies.role()) || !Companies.mayOpen('salesReport') ? '' : '<div class="section-title">At a glance' + tools('gl', 'glance_order') + '</div><div class="stats" id="glance">' + glance([stat('stSales', 'rupee', '#4F46E5', '#818CF8', 'Sales this month', U.money(salesMonth), now.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })),
      stat('stCount', 'receipt', '#059669', '#34D399', 'Invoices', month.length, 'Raised this month'),
      (Sub.isLite() ? stat('stPack', 'star', '#B45309', '#F59E0B', 'Invoices left', Sub.invoicesLeft() + ' of ' + Sub.invoiceQuota(), (Sub.packUntil() ? 'Use by ' + U.pad(new Date(Sub.packUntil()).getDate()) + '/' + U.pad(new Date(Sub.packUntil()).getMonth() + 1) + '/' + new Date(Sub.packUntil()).getFullYear() : 'In your invoice pack') + ' · credit and debit notes count · tap to buy more or upgrade', 'subscription')
        : stat('stCredit', 'wallet', '#EA580C', '#FBBF24', 'Credit outstanding', U.money(credit), open.length ? 'Due on ' + open.length + ' invoice' + (open.length === 1 ? '' : 's') + ' · tap for ageing' : 'Nothing due on credit invoices', 'aging')),
      (Sub.isLite() || Companies.role() === 'sales' ? '' : stat('stPayable', 'cart', '#BE123C', '#F43F5E', 'Payable to suppliers', U.money(payable), bills.length ? 'Owed on ' + bills.length + ' bill' + (bills.length === 1 ? '' : 's') + (overdueBills ? ', ' + overdueBills + ' overdue' : '') + ' · tap for ageing' : 'Nothing owed on credit purchases', 'payables'))]) + '</div>'));
    if ($('#stSales')) countUp($('#stSales'), salesMonth, U.money); if ($('#stCount')) countUp($('#stCount'), month.length, v => String(Math.round(v))); if ($('#stCredit')) countUp($('#stCredit'), credit, U.money); if ($('#stPayable')) countUp($('#stPayable'), payable, U.money);
    if ($('#coSwitch')) $('#coSwitch').onclick = () => Companies.switcher();
    if ($('#heroRef')) $('#heroRef').onclick = () => Auth.enterReferral();
    if ($('#heroUser')) $('#heroUser').onclick = () => App.profile();
    if (folio) Training.Folio.wire(root);
    if (klass) Training.Board.home(root);
    if (biz) (desk ? RoleDash : BizDash).wire(root);
    $$('[data-go]', root).forEach(el => el.onclick = (e) => {
      const k = el.dataset.go;
      if (ownClick(e, el)) return;   // a new tab or window: the browser opens the tile's address
      e.preventDefault();
      if (el.classList.contains('tile')) used('tile:' + k);
      if (k === 'reports') {
        // Only the reports the role may open (a sales member gets the sales side)
        const all = [['Day Transactions', 'daybook'], ['Sales Report', 'salesReport'], ['Outstanding & Ageing', 'aging'], ['Supplier Outstanding', 'payables'], ['Party Ledger', 'ledger'], ['Bank Statement', 'bankstmt'], ['TDS Register', 'tds'], ['Profit & Loss', 'pnl'], ['Balance Sheet', 'balance'], ['Stock in Hand', 'stock'], ['Group Statements', 'group'], ['Report Builder', 'builder']].filter(r => Companies.mayOpen(r[1]) && !Business.routeOff(r[1]));
        if (Sub.isLite()) App.go('salesReport'); else UI.menu('Reports', all.map(r => r[0]), (i) => App.go(all[i][1]));
      }
      else if (k === 'items') { if (global.Inv && Companies.mayOpen('inventory')) App.go('inventory', { tab: 'overview' }); else App.go('items'); }
      else if (k === 'cnotes') App.go('notes', { kind: 'CN' });
      else if (k === 'dnotes') App.go('notes', { kind: 'DN' });
      else if (k === 'customers') App.go('contacts', { type: 'Customer' });
      else if (k === 'suppliers') App.go('contacts', { type: 'Supplier' });
      else if (k === 'receipts') App.go('money', { kind: 'receipt' });
      else if (k === 'payments') App.go('money', { kind: 'payment' });
      else if (k === 'hr' && !HR.allowed()) HR.lock();
      else if (k === 'hr') UI.menu('HR & Payroll', ['Employees', 'Web Clock', 'Attendance', 'Leave', 'Timesheets', 'Reimbursements', 'Payroll', 'HR Settings'], (i) => App.go(['employees', 'clock', 'attendance', 'leave', 'timesheets', 'reimbursements', 'payroll', 'hrsettings'][i]));
      else App.go(k);
    });
    // Dragging the tiles into another order; the order belongs to this account on this device
    /* Every heading of the dashboard has the same three: Arrange (drag into an order of one's own; with a mouse a
       thing can be dragged straight away), Sort (a ready order) and Reset order. The order belongs to this account on
       this device. pre = the id prefix of its buttons, key = where the order is kept. */
    const section = (pre, key, grid, sel, keyOf, sorts, what) => {
      if (!grid || !$('#' + pre + 'Arrange')) return;
      /* In Arrange mode every thing has a × that takes it off the dashboard (kept in <section>_hidden, like the
         order); "Removed (n)" beside the heading brings one or all of them back. */
      const hideKey = key.replace('_order', '_hidden'), hidden = (Store.get(hideKey, []) || []).slice(), gone = [];
      const nameOf = (el) => el.dataset.name || el.dataset.item || ($('.t', el) || el).textContent.trim();
      const removedLink = () => {
        let b = $('#' + pre + 'Hidden');
        if (!gone.length) { if (b) { b.previousSibling.remove(); b.remove(); } return; }
        if (!b) { $('#' + pre + 'Arrange').parentNode.insertAdjacentHTML('beforeend', ' · <button class="link small" id="' + pre + 'Hidden" title="Bring back what was removed"></button>'); b = $('#' + pre + 'Hidden'); }
        b.textContent = 'Removed (' + gone.length + ')';
        b.onclick = () => UI.menu('Bring back to the dashboard', gone.map(g => g[1]).concat(gone.length > 1 ? ['Bring back all'] : []), (i) => {
          const back = i < gone.length ? [gone[i][0]] : gone.map(g => g[0]);
          Store.set(hideKey, hidden.filter(k => !back.includes(k)), true); App.go('dashboard'); UI.toast(back.length > 1 ? 'All brought back' : gone[i][1] + ' is back');
        });
      };
      Array.from(grid.children).forEach(el => {
        const k = keyOf(el);
        if (hidden.includes(k)) { gone.push([k, nameOf(el)]); el.remove(); }
        else el.insertAdjacentHTML('beforeend', '<span class="dash-x" role="button" aria-label="Remove" title="Remove from the dashboard">×</span>');
      });
      removedLink();
      /* The tiles are cells of a grid too: in Arrange mode each has − and + (six, five, four, three, two or one in a
         row of the screen; five unless changed) and ↕ (twice as high). Kept in 'tile_size' for this login on this
         device; Reset order puts the sizes back with the order. On a phone the tiles stay two in a row. */
      if (pre === 'tile') {
        const NS = [6, 5, 4, 3, 2, 1], sizes = Object.assign({}, Store.get('tile_size', {}) || {});
        const apply = () => { grid.classList.toggle('sized', Object.keys(sizes).length > 0); Array.from(grid.children).forEach(el => { const s = sizes[keyOf(el)] || {}, n = NS.includes(s.n) ? s.n : 5; el.style.setProperty('--n', n); el.dataset.n = n; el.classList.toggle('tall', !!s.tall); }); };
        Array.from(grid.children).forEach(el => el.insertAdjacentHTML('beforeend', '<span class="dash-sz"><i role="button" data-sz="narrow" title="Narrower" aria-label="Narrower">−</i><i role="button" data-sz="wide" title="Wider" aria-label="Wider">+</i><i role="button" data-sz="tall" title="Higher / lower" aria-label="Higher or lower">↕</i></span>'));
        apply();
        grid.addEventListener('pointerdown', e => { if (e.target.closest('.dash-sz')) e.stopImmediatePropagation(); }, true);
        grid.addEventListener('click', e => {
          const z = e.target.closest('[data-sz]'); if (!z) return;
          e.stopImmediatePropagation(); e.preventDefault();
          const k = keyOf(z.closest(sel)), s = Object.assign({ n: 5, tall: false }, sizes[k] || {}), i = NS.indexOf(s.n);
          if (z.dataset.sz === 'narrow') s.n = NS[Math.max(0, i - 1)]; else if (z.dataset.sz === 'wide') s.n = NS[Math.min(NS.length - 1, i + 1)]; else s.tall = !s.tall;
          if (s.n === 5 && !s.tall) delete sizes[k]; else sizes[k] = s;
          Store.set('tile_size', sizes, true); apply();
        }, true);
      }
      grid.addEventListener('pointerdown', e => { if (e.target.closest('.dash-x')) e.stopImmediatePropagation(); }, true);
      grid.addEventListener('click', e => {
        const x = e.target.closest('.dash-x'); if (!x) return;
        e.stopImmediatePropagation(); e.preventDefault();
        const el = x.closest(sel), k = keyOf(el);
        hidden.push(k); gone.push([k, nameOf(el)]); Store.set(hideKey, hidden, true); el.remove(); removedLink();
        UI.toast(nameOf(el) + ' removed · "Removed" beside the heading brings it back', 3500);
      }, true);
      arrangeTiles(grid, (keys) => { Store.set(key, keys, true); if (!$('#' + pre + 'Reset')) UI.toast(what.charAt(0).toUpperCase() + what.slice(1, -1) + ' order saved'); }, sel, keyOf);
      $('#' + pre + 'Arrange').onclick = () => { const on = grid.classList.toggle('arrange'); $('#' + pre + 'Arrange').textContent = on ? 'Done' : 'Arrange'; if (on) UI.toast('Drag the ' + what + ' into the order you want' + (pre === 'tile' ? ', − + ↕ change the size of one,' : '') + ' or tap × to remove one, then tap Done', 5000); };
      $('#' + pre + 'Sort').onclick = () => { const cur = Store.get(key, []); UI.menu('Sort the ' + what, sorts.map(s => s[1]), (i) => { Store.set(key, sorts[i][0], true); App.go('dashboard'); UI.toast(sorts[i][1]); }, typeof cur === 'string' ? sorts.findIndex(s => s[0] === cur) : orderSet(cur) ? -1 : 0); };
      if ($('#' + pre + 'Reset')) $('#' + pre + 'Reset').onclick = () => { Store.set(key, [], true); if (pre === 'tile') Store.set('tile_size', {}, true); App.go('dashboard'); UI.toast('Standard order restored'); };
    };
    section('tile', 'tile_order', $('#tiles', root), '.tile', (t) => t.dataset.go, SORTS, 'tiles');
    section('rec', 'recent_order', $('#recentRow', root), 'button', (b) => b.dataset.item.toLowerCase(), [['', 'Latest first'], ['az', 'A to Z'], ['used', 'Most sold first']], 'products');
    section('gl', 'glance_order', $('#glance', root), '.stat', (s) => s.dataset.key, SORTS.slice(0, 2), 'cards');
    $$('[data-item]', root).forEach(el => el.onclick = () => App.go('invoice', { quickItem: el.dataset.item }));
  };

  // ------------------------------------------------------------ company profile
  const IFSC = /^[A-Z]{4}0[A-Z0-9]{6}$/;
  const Company = {
    // The profile asked of a new account is taken away when the login turns out to belong in another company's books
    dropFirst() { $$('#dialogs [data-first]').forEach(x => x.remove()); },
    // draft: what was typed before the country was changed (the form is drawn again in the new country's words)
    edit(firstTime, draft) {
      // (a student names the company and fills its address; the GSTIN alone waits for the practice GST registration)
      const c = Object.assign(Store.company(), draft || {}), R = U.region(), home = R.code === 'IN';
      /* The other addresses of the company (billing, shipping, branches, warehouses), each with its type: the same row as a
         party's further addresses (ledger.js Contacts.addrRow), kept as c.addresses = [{ type, address, pin, state, gstin, phone }]. */
      const coAddrRow = (a) => Ledger.Contacts.addrRow(a).replace('— as the party —', '— as the main address —').replace('Blank: the GSTIN of the party', 'Blank: the GSTIN of the company');
      const body = '<div class="grid2">' +
        UI.field('Country', UI.select('cCountry', U.COUNTRIES, R.code), { req: true, span: true }) +
        UI.field('Company Name', UI.input('cName', c.name), { req: true, span: true }) +
        UI.field('GSTIN', UI.input('cGstin', c.gstin, { placeholder: '15 characters, e.g. 37ABCDE1234F1ZZ', attrs: ' maxlength="15" style="text-transform:uppercase"' })) +
        UI.field('GST Registration Type', UI.select('cType', U.GST_REG_TYPES, c.gstType === 'Composition' && !home ? 'Regular' : !c.gstin ? 'Unregistered' : c.gstType), { req: true }) +
        // The CIN details of a company (or the LLPIN of an LLP), in India: the number the Registrar gave it and the day it was incorporated
        (home ? UI.field('CIN / LLPIN (Optional)', UI.input('cCin', c.cin || '', { placeholder: 'e.g. U62011TG2024PTC123456', attrs: ' maxlength="21" style="text-transform:uppercase"' }), { hint: 'Corporate Identity Number of a company (21 characters), or the LLPIN of an LLP' }) +
          '<div class="field"><label>Date of Incorporation (Optional)</label>' + UI.dateInput('cInc', c.incDate || '') + '</div>' : '') +
        // Outside India: where the business is, and the tax rates to choose from on an invoice
        (home ? '' : UI.field(R.stateWord, UI.select('cHome', U.STATES, U.matchState(c.homeState, '') || U.STATES[0])) +
          UI.field('Tax Rates Offered (%)', UI.input('cRates', c.taxRates || R.rates.join(', '), { placeholder: R.rates.join(', ') }))) +
        UI.field('Line of Activity (Optional)', UI.select('cAct', U.LINE_OF_ACTIVITIES, c.activity, { blank: 'Select Line of Activity' })) +
        // A Food and Beverages business says what it does: only a restaurant bills by table and steward
        '<div class="field" id="cSubBox"' + (c.activity === U.FNB_ACTIVITY ? '' : ' style="display:none"') + '><label>Type of Food &amp; Beverages Business</label>' + UI.select('cSub', U.FNB_TYPES, c.activitySub || 'Restaurant') + '</div>' +
        // A Services business says what it does: a manpower and staffing agency bills staff-wise
        '<div class="field" id="cSvcBox"' + (c.activity === U.SERVICE_ACTIVITY ? '' : ' style="display:none"') + '><label>Type of Services Business</label>' + UI.select('cSvc', U.SERVICE_TYPES.filter(t => t !== U.EDUCATION_SERVICE || Companies.trains()), c.serviceType || U.SERVICE_TYPES[0]) + '</div>' +
        // A company in more than one business (a hotel with a restaurant, a shop that also repairs): the others are ticked here
        // and kept with the businesses record (business.js), which also decides the menu groups shown
        '<div class="field span" id="cLinesBox"><label id="cLinesLabel">Other Lines of Activity (tick all that apply)</label>' +
        '<div class="hint" id="cGeneralHint" style="display:none;margin:0 0 8px"></div>' +
        '<div class="grid3" id="cLines">' +
        Business.LINES.map(l => '<label class="check"><input type="checkbox" class="cLine" value="' + esc(l) + '"' + (Business.doc().lines.includes(l) ? ' checked' : '') + '> ' + esc(l) + '</label>').join('') +
        '</div></div>' +
        // A business that keeps no goods (services, staffing, transport, letting ...) is asked whether it keeps stock too
        '<div class="field span" id="cInvBox" style="display:none"><label class="check"><input type="checkbox" id="cInv"' + (Business.doc().tabs.Inventory === true ? ' checked' : '') + '> This business also keeps a stock of goods: show the Inventory tab</label></div>' +
        UI.field('Invoice Number Format', UI.input('cFmt', c.invoiceFormat, { placeholder: '####' })) +
        Company.fyFields('cFy', c.fyStart, c.fyMonth) +
        '<div class="field"><label>Books Start From</label>' + UI.dateInput('cBooks', U.booksStart() ? U.dmy(U.booksStart()) : '') + '</div>' +
        UI.field('Address', '<textarea id="cAddr">' + esc(c.address) + '</textarea>', { req: true, span: true }) +
        // The PIN code, a field of its own in India: the place of dispatch of the e-way bill and the seller of the e-invoice (edocs.js)
        (home ? UI.field('PIN Code', UI.input('cPin', c.pin || U.pinOf(c.address), { placeholder: '6 digits', attrs: ' maxlength="6" inputmode="numeric"' }), { hint: 'Needed for the e-way bill and the e-invoice' }) : '') +
        // A profile without a phone or email starts with the ones the account was registered with
        UI.field(home ? 'Phone (10 digits)' : 'Phone', UI.input('cPhone', c.phone || (App.user && App.user.phone) || '', { type: 'tel', attrs: home ? ' maxlength="10"' : ' maxlength="17"' }), { req: true }) + UI.field('Email', UI.input('cEmail', c.email || (App.user && App.user.email) || '', { type: 'email' }), { req: true }) +
        '<div class="field span" id="cAddrsBox"><label>Other Addresses (billing, shipping, branches, warehouses)</label><div class="hint">The address above is the main one. Add the other places the company bills from or ships from, each with its type.</div><div id="cAddrList">' + (Array.isArray(c.addresses) ? c.addresses : []).map(a => coAddrRow(a)).join('') + '</div><div class="btnrow" style="margin:8px 0 0"><button class="btn sm outline" id="cAddrAdd" type="button">+ Add another address</button></div></div>' +
        '<div class="field span"><label>Bank Account Details</label></div>' +
        UI.field('Account Number', UI.input('cAcc', c.bankAccountNo, { attrs: ' inputmode="numeric"' })) + UI.field('Account Holder Name', UI.input('cHolder', (c.bankHolder || c.name).toUpperCase(), { attrs: ' style="text-transform:uppercase"' })) +
        '<div class="field">' + '<label>IFSC Code</label>' + UI.input('cIfsc', (c.bankIfsc || '').toUpperCase(), { placeholder: home ? 'e.g. UTIB0001234' : '', attrs: ' maxlength="' + (home ? 11 : 34) + '" style="text-transform:uppercase"' }) + '<div class="hint" id="cIfscMsg"></div></div>' +
        UI.field('Bank Name', UI.input('cBank', c.bankName, { placeholder: home ? 'Filled automatically from IFSC' : '' })) + UI.field('Branch Name', UI.input('cBranch', c.bankBranch, { placeholder: home ? 'Filled automatically from IFSC' : '' })) +
        // Further bank accounts: each has an account of its own in the books (drawBanks below)
        '<div class="field span" id="cBanksBox"><label>Other Bank Accounts</label><div id="cBanks"></div><div class="btnrow" style="margin:8px 0 0"><button class="btn sm outline" id="cBankAdd" type="button">+ Add another bank account</button></div></div>' +
        '<div class="field span"><label>Company Logo</label><div class="hint" id="cLogoMsg"></div><div class="btnrow" style="margin:4px 0"><img id="cLogoImg" src="' + esc(App.logo(c)) + '" alt="" style="max-height:56px;max-width:300px;' + (App.logo(c) ? '' : 'display:none') + '">' + (student() ? '' : '<button class="btn sm outline" id="cLogoAdd">Attach Logo</button><button class="btn sm red" id="cLogoDel" ' + (c.logo ? '' : 'disabled') + '>Remove</button><label class="check" style="margin:0" title="A logo on a black, white or coloured background: the background is taken away, so that only the logo itself shows in the top bar and on the invoice"><input type="checkbox" id="cLogoBg" checked> Remove the background of the logo</label>') + '</div>' +
          '<div id="cLogoSizeBox"><div class="btnrow" style="margin:6px 0 4px;align-items:center"><span class="small" style="font-weight:700">Logo size in the top bar</span>' + UI.select('cLogoSize', App.LOGO_SIZES, student() ? App.logoSize() : String(c.logoSize || ''), { attrs: ' style="min-height:34px;width:auto"' + (student() ? ' disabled' : '') }) + '</div>' +
          '<div class="logoprev" id="cLogoPrev" title="How the logo shows in the top bar"><span class="brandmark"><img class="cologo" alt=""></span><span class="lp-rest"><i></i><i></i><i></i></span></div><div class="hint">Preview: the top bar with the logo at this size. Wide and Very wide give the logo a wide plate across the bar: a logo that is itself wide fills it, a square one stands in the middle of it. A phone shows it smaller, to leave room for the buttons. Save Profile to keep it.</div></div></div>' +
        // The company's own address, <name>.blitzbook.co.in (Brand above): kept on the server, saved with its own button
        (Brand.hosted() && Companies.available() ? '<div class="field span" id="cWebBox"><label>Web Address</label><div class="btnrow webaddr" style="margin:4px 0"><span class="websuffix">' + Brand.ROOT + '/</span>' + UI.input('cWeb', '', { placeholder: 'yourcompany', attrs: ' maxlength="30" autocapitalize="none" spellcheck="false" style="max-width:220px;text-transform:lowercase"' }) + '<button class="btn sm outline" id="cWebSave" type="button">Save address</button></div>' +
          (Companies.trains() ? '' : '<div class="btnrow" style="margin:4px 0;align-items:center"><span class="small" style="font-weight:700">Form of the address</span>' + UI.select('cWebSub', [['path', Brand.ROOT + '/yourcompany'], ['sub', 'yourcompany.' + Brand.ROOT]], c.webSub ? 'sub' : 'path', { attrs: ' style="min-height:34px;width:auto"' }) + '</div>') +
          '<div class="hint" id="cWebMsg"></div><div class="hint" id="cWebSubMsg"></div></div>' : '') +
        '<div class="field span"><label>Authorised Signature</label><div class="hint" id="cSigMsg"></div><div class="btnrow" style="margin:4px 0"><img id="cSigImg" src="' + (c.signature || '') + '" alt="" style="max-height:48px;max-width:160px;' + (c.signature ? '' : 'display:none') + '"><button class="btn sm outline" id="cSigAdd">Attach Signature</button><button class="btn sm red" id="cSigDel" ' + (c.signature ? '' : 'disabled') + '>Remove</button></div></div>' +
        '<div class="field span"><label>Invoice Terms &amp; Payment</label></div>' +
        UI.field('Terms & Conditions', '<textarea id="cTerms" placeholder="e.g. Goods once sold will not be taken back.&#10;Interest @ 18% p.a. is charged on overdue bills.&#10;Subject to local jurisdiction.">' + esc(c.terms) + '</textarea>', { span: true }) +
        UI.field('Credit Period (days)', UI.input('cCredit', c.creditDays, { type: 'number', attrs: ' min="0" max="365" step="1"' })) +
        '<div class="field">' + UI.check('cTermsOn', 'Include terms & conditions on new invoices', c.termsOn !== false) + '</div>' +
        '<div class="field span subleft"><label>Activation</label><div class="' + (Sub.isActive() ? 'green' : 'red') + ' bold" id="cSubLeft">' + esc(Sub.statusText()) + (Sub.isActive() ? '   ·   ' + Sub.daysLeft() + ' day' + (Sub.daysLeft() === 1 ? '' : 's') + ' remaining' : '') + '</div></div>' +
        '</div>';
      let signature = c.signature, logo = c.logo || '', logoSize = student() ? App.logoSize() : String(c.logoSize || '');
      let banks = (Array.isArray(c.banks) ? c.banks : []).map(b => Object.assign({}, b, { kept: !!String(b.ledger || '').trim() }));
      // Only the owner or an admin changes the profile: everyone else reads it
      const readOnly = !Companies.mayWrite('company');
      /* What this login may change of the profile. An admin: the country, the name, the tax number and its type, the
         address and contacts, the bank accounts, the logo and the signature, the invoice terms and the credit period
         (company_admin.sql holds the same on the server); the rest is the owner's, or a Super Admin's. A student: all
         but what comes from the practice registration. null: everything. */
      const ADMIN_MAY = ['cCountry', 'cHome', 'cName', 'cGstin', 'cType', 'cAddr', 'cPin', 'cPhone', 'cEmail', 'cAcc', 'cHolder', 'cIfsc', 'cBank', 'cBranch', 'cBankAdd', 'cLogoAdd', 'cLogoDel', 'cLogoBg', 'cLogoSize', 'cWebSub', 'cSigAdd', 'cSigDel', 'cTerms', 'cCredit', 'cTermsOn'];
      const asAdmin = !readOnly && Companies.role() === 'admin' && !Companies.isSuper(), shut = (el) => asAdmin ? !ADMIN_MAY.includes(el.id) && !el.closest('.bankrow') : student() ? ['cCountry', 'cGstin', 'cType'].concat(global.Training && Training.mineNow() ? ['cName'] : []).includes(el.id) : false;
      // (the link of a student who registered without the referral code: the profile is asked for no more)
      setTimeout(() => { const a = $('#cRef'); if (a) a.onclick = (e) => { e.preventDefault(); Auth.enterReferral(() => { if (bg.isConnected) bg.remove(); }); }; }, 0);
      setTimeout(() => { if (firstTime && bg && bg.dataset) bg.dataset.first = '1'; }, 0);
      const bg = UI.modal({ title: 'Company Master Profile', body: (firstTime && Auth.mayRefer() ? '<div class="hint" style="margin-bottom:10px">Are you a <b>student</b>? You need no company profile: <a href="#" id="cRef">enter the referral code of your trainer</a>.</div>' : '') + (readOnly ? '<div class="hint" id="cRo" style="margin-bottom:10px">' + esc(Companies.readOnlyText('company')) + '.</div>' : '') + body, wide: true, cancelable: !firstTime, buttons: readOnly ? [{ label: 'Close', cls: 'outline' }] : [{ label: firstTime ? 'Later' : 'Cancel', cls: 'outline' }, { label: 'Save Profile', cls: 'green', onClick: (bg) => {
        const v = (id) => UI.val(id, bg).trim(), fy = Company.fyValue('cFy', bg);
        if (fy.bad) { UI.mark('cFyY', true, bg); UI.toast('Enter the year the financial year starts in (for example ' + U.fyFirstYear() + ')'); return false; }
        // The day the books begin: kept only when it is not the first day of the financial year, which is what an empty one means
        const booksDay = UI.dateVal('cBooks', bg), booksMs = U.dateMs(booksDay), fyYear = fy.year || (booksMs ? U.fyFirstYear(new Date(booksMs), fy.month) : U.validFyYear(c.fyStart));
        if (booksMs && fyYear && booksMs > U.fyEndDate(fyYear, fy.month).getTime()) { UI.mark('cBooks', true, bg); UI.toast('Books Start From cannot be after the financial year ends (' + U.dmy(U.fyEndDate(fyYear, fy.month)) + ')', 6000); return false; }
        const booksFrom = booksMs && fyYear && booksMs !== U.fyStartDate(fyYear, fy.month).getTime() ? booksDay : '';
        const rates = home ? '' : v('cRates').split(/[,\s;]+/).map(x => x.replace(/%$/, '')).filter(x => x !== '' && isFinite(+x) && +x >= 0 && +x <= 100).map(x => String(+x)).join(', ');
        const o = Object.assign({}, c, { country: R.code, homeState: home ? '' : v('cHome'), taxRates: rates === R.rates.join(', ') ? '' : rates, booksFrom, name: v('cName'), gstin: v('cGstin').toUpperCase(), gstType: v('cType'), activity: v('cAct') || 'General', activitySub: v('cAct') === U.FNB_ACTIVITY ? (v('cSub') || 'Restaurant') : '', serviceType: v('cAct') === U.SERVICE_ACTIVITY && v('cSvc') !== U.SERVICE_TYPES[0] ? v('cSvc') : '', fyStart: fyYear ? String(fyYear) : '', fyMonth: fy.month, logo, logoSize: student() ? String(c.logoSize || '') : logoSize, webSub: $('#cWebSub', bg) ? UI.val('cWebSub', bg) === 'sub' : !!c.webSub, invoiceFormat: v('cFmt').includes('#') ? v('cFmt') : U.DEFAULT_INVOICE_FORMAT, address: v('cAddr').toUpperCase(), phone: v('cPhone'), email: v('cEmail').toLowerCase(),
          bankAccountNo: v('cAcc'), bankHolder: v('cHolder').toUpperCase(), bankIfsc: v('cIfsc').toUpperCase(), bankName: v('cBank'), bankBranch: v('cBranch'), signature,
          terms: UI.val('cTerms', bg).replace(/\r/g, '').split('\n').map(s => s.trim()).filter(Boolean).join('\n'), creditDays: Math.max(0, Math.min(365, Math.round(U.num(v('cCredit'))))), termsOn: UI.val('cTermsOn', bg) });
        if (!UI.mark('cName', !o.name, bg)) { UI.toast('Company Name is required'); return false; }
        if (!UI.mark('cAddr', !o.address, bg)) { UI.toast('Address is required'); return false; }
        if ($('#cPin', bg)) { const pin = v('cPin'); if (!UI.mark('cPin', !U.isValidPin(pin), bg)) { UI.toast('The PIN code has 6 digits'); return false; } o.address = U.withPin(o.address, pin, c.pin); o.pin = pin; }
        if (!UI.mark('cPhone', !o.phone || !U.isValidPhone(o.phone), bg)) { UI.toast('Enter correct phone number'); return false; }
        if (!UI.mark('cEmail', !o.email || !U.isValidEmail(o.email), bg)) { UI.toast('Invalid email address'); return false; }
        if (!UI.mark('cGstin', !U.isValidGstin(o.gstin), bg)) { UI.toast(U.taxIdError('company')); return false; }
        if (o.gstin && o.gstType === 'Unregistered') { UI.toast('GSTIN given: select Regular or Composition'); return false; }
        if (!o.gstin && o.gstType !== 'Unregistered') { UI.mark('cGstin', true, bg); UI.toast('GSTIN is required for ' + o.gstType + ' dealer'); return false; }
        if (home && o.bankIfsc && !IFSC.test(o.bankIfsc)) { UI.mark('cIfsc', true, bg); UI.toast('Invalid IFSC Code format (e.g. UTIB0001234)'); return false; }
        // The CIN details: a CIN is 21 characters (L or U, the industry, the State, the year, the kind of company, the number), an LLPIN three letters and four digits
        if ($('#cCin', bg)) { o.cin = v('cCin').toUpperCase(); o.incDate = UI.dateVal('cInc', bg);
          if (o.cin && !/^[LU][0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}$/.test(o.cin) && !/^[A-Z]{3}-?[0-9]{4}$/.test(o.cin)) { UI.mark('cCin', true, bg); UI.toast('A CIN has 21 characters, such as U62011TG2024PTC123456; an LLPIN is three letters and four digits, such as AAB-1234', 7000); return false; }
          if (o.incDate && U.dateMs(o.incDate) > Date.now()) { UI.mark('cInc', true, bg); UI.toast('The date of incorporation cannot be a day to come'); return false; } }
        // The other addresses: each needs its address; a PIN code and a GSTIN that are given must be right
        { const list = [];
          for (const row of $$('#cAddrList .addrrow', bg)) {
            const g = (k) => { const el = $('[data-ad="' + k + '"]', row); return el ? String(el.value || '').trim() : ''; }, a = { type: g('type') || 'Shipping', address: g('address').toUpperCase(), pin: g('pin'), state: g('state'), gstin: g('gstin').toUpperCase(), phone: g('phone') };
            const bad = (k, msg) => { const el = $('[data-ad="' + k + '"]', row); if (el) { el.classList.add('err'); el.focus(); } UI.toast(msg, 5000); return false; };
            if (!a.address && !a.pin && !a.gstin && !a.phone) continue;
            if (!a.address) return bad('address', 'Enter the address, or remove this address');
            if (a.pin && !U.isValidPin(a.pin)) return bad('pin', 'The PIN code has 6 digits');
            if (a.gstin && !U.isValidGstin(a.gstin)) return bad('gstin', U.taxIdError('company'));
            list.push(a); }
          o.addresses = list; }
        // The further bank accounts: each needs its number, and a name in the books that nothing else has
        const more = readBanks().filter(b => b.accountNo || b.bankName || b.ifsc), taken = new Set(['bank', 'cash']);
        for (const b of more) {
          const at = banks.indexOf(b) + 1, row = $('.bankrow[data-i="' + (at - 1) + '"]', bg), bad = (k, msg) => { const el = $('[data-b=' + k + ']', row); if (el) { el.classList.add('err'); el.focus(); } UI.toast(msg, 5000); return false; };
          if (!b.accountNo) return bad('accountNo', 'Enter the account number of bank account ' + (at + 1));
          if (b.accountNo === o.bankAccountNo || more.some(x => x !== b && x.accountNo === b.accountNo)) return bad('accountNo', 'Account number ' + b.accountNo + ' is entered twice');
          if (home && b.ifsc && !IFSC.test(b.ifsc)) return bad('ifsc', 'Invalid IFSC Code format (e.g. UTIB0001234)');
          if (!b.ledger) b.ledger = U.bankLedgerName(b);
          if (taken.has(b.ledger.toLowerCase())) return bad('ledger', '"' + b.ledger + '" is already the name of another account: give this bank account a name of its own in the books');
          if (!b.kept && Books.accounts().some(a => a.name.toLowerCase() === b.ledger.toLowerCase() && a.nature !== Books.N.BANK)) return bad('ledger', '"' + b.ledger + '" is already an account in the books: give this bank account another name');
          taken.add(b.ledger.toLowerCase());
        }
        o.banks = more.map(b => ({ ledger: b.ledger, accountNo: b.accountNo, holder: b.holder, ifsc: b.ifsc, bankName: b.bankName, branch: b.branch }));
        // Books that hold earlier entries (migrated from Tally, SAP or other software) begin with the earliest of them: nothing is refused
        const begins = U.booksStartOf(o), first = Store.earliestEntry(), moved = !!(begins && first && first.ms < begins.getTime());
        if (moved) o.booksFrom = fyYear && first.ms === U.fyStartDate(fyYear, fy.month).getTime() ? '' : U.dmy(new Date(first.ms));
        // (changed here: sent to the other devices even when they are blank now, appformat.js)
        if (o.terms !== String(c.terms || '') || o.creditDays !== U.num(c.creditDays) || o.termsOn !== (c.termsOn !== false)) o.termsSet = true;
        if (asAdmin) ['activity', 'activitySub', 'serviceType', 'fyStart', 'fyMonth', 'booksFrom', 'invoiceFormat', 'taxRates'].forEach(k => { o[k] = c[k]; });
        // (the CIN details and the other addresses are the owner's too: the server puts back what an admin sends of them, company_admin.sql)
        if (asAdmin) ['cin', 'incDate', 'addresses'].forEach(k => { o[k] = c[k]; });
        if (Store.saveCompany(o) === false) return false;
        // Each further bank account is an account of the books, of the nature Bank
        o.banks.forEach(b => { if (!Books.accounts().some(a => a.name.toLowerCase() === b.ledger.toLowerCase())) Store.add('accounts', { name: b.ledger, nature: Books.N.BANK }); });
        // The other lines ticked, without the main one; the choices made for the menu groups stay as they are
        // (the answer to "also keeps a stock of goods" is the choice for the Inventory group)
        const bt = Object.assign({}, Business.doc().tabs);
        if ($('#cInvBox', bg).style.display !== 'none') { if ($('#cInv', bg).checked) bt.Inventory = true; else if (bt.Inventory === true) delete bt.Inventory; }
        if (!asAdmin) Business.save({ lines: $$('.cLine', bg).filter(x => x.checked).map(x => x.value), tabs: bt });
        App.refreshBar(); App.refreshNav(); UI.toast('Company Profile Saved Successfully!' + (moved ? ' Books Start From is ' + U.dmy(new Date(first.ms)) + ', the earliest entry in the books.' : ''), moved ? 6000 : undefined); App.go('dashboard');
        // A later financial year chosen while the books hold entries of earlier years: the proper way is to split the
        // company there (split.js), the earlier years to a company of their own and this one opening with their balances
        const newYear = moved ? U.fyFirstYear(begins, fy.month) : 0;
        if (newYear && newYear > U.fyFirstYear(new Date(first.ms), fy.month) && global.Split && !Split.why() && Split.choices().includes(newYear))
          UI.confirm('Split the books at ' + U.dmy(U.fyStartDate(newYear, fy.month)) + '?', 'The books hold entries from before ' + U.dmy(U.fyStartDate(newYear, fy.month)) + ', so they still begin on ' + U.dmy(new Date(first.ms)) + '.\n\nSplit the company there: ' + (o.name || 'this company') + ' begins the ' + U.fyLabel(newYear, fy.month) + ' year with the closing balances of the earlier years as opening balances, and the earlier years move to a company of their own.', () => App.go('split', { year: newYear }), 'Split…');
      } }] });
      Company.wireFy('cFy', bg);
      /* Another country: kept with the profile at once and the form drawn again in its words, with what was typed so
         far. A company that has no financial year yet gets the month that country's year usually starts in. */
      $('#cCountry', bg).addEventListener('change', e => {
        const to = e.target.value, name = (U.REGIONS[to] || R).name;
        const typed = { name: UI.val('cName', bg).trim(), address: UI.val('cAddr', bg), phone: UI.val('cPhone', bg).trim(), email: UI.val('cEmail', bg).trim() };
        const swap = () => {
          const cur = Store.company();
          if (Store.saveCompany(Object.assign({}, cur, { country: to, homeState: '', taxRates: '' }, cur.fyStart ? {} : { fyMonth: U.fyMonthFor(to) })) === false) { e.target.value = R.code; return; }
          bg.remove(); Region.redraw(); Company.edit(firstTime, typed);
          UI.toast('Books set to ' + name + ': ' + U.region().tax + ', ' + U.region().currency, 4000, 'ok');
        };
        const n = Store.list('invoices').length + Store.list('purchases').length;
        if (!n) return swap();
        const dlg = UI.confirm('Change Country', 'These books already hold ' + n + ' invoices and purchases entered for ' + R.name + '. Changing the country to ' + name + ' shows every amount in ' + (U.REGIONS[to] || R).currency + ' and works out the tax of new entries the ' + name + ' way; the entries already made keep their figures. Change it?', swap, 'Change country');
        $$('.mf .btn', dlg)[0].addEventListener('click', () => { e.target.value = R.code; });
      });
      // The further bank accounts, a block each; what is typed is read back before the list is drawn again
      const bankField = (i, k, label, v, attrs, hint) => '<div class="field"><label>' + label + '</label><input data-b="' + k + '" value="' + esc(v || '') + '"' + (attrs || '') + '>' + (hint ? '<div class="hint" data-msg="' + k + '">' + hint + '</div>' : '') + '</div>';
      const readBanks = () => { $$('.bankrow', bg).forEach(row => { const b = banks[+row.dataset.i]; if (!b) return; const g = (k) => String(($('[data-b=' + k + ']', row) || {}).value || '').trim(); b.accountNo = g('accountNo'); b.holder = g('holder').toUpperCase(); b.ifsc = g('ifsc').toUpperCase(); b.bankName = g('bankName'); b.branch = g('branch'); if (!b.kept) b.ledger = g('ledger'); }); return banks; };
      const drawBanks = () => {
        $('#cBanks', bg).innerHTML = banks.map((b, i) => '<div class="bankrow" data-i="' + i + '"><div class="bankhd"><b>Bank account ' + (i + 2) + '</b><button class="btn sm red outline" type="button" data-rm="' + i + '">Remove</button></div><div class="grid2">' +
          bankField(i, 'accountNo', 'Account Number', b.accountNo, ' inputmode="numeric"') + bankField(i, 'holder', 'Account Holder Name', b.holder || $('#cHolder', bg).value, ' style="text-transform:uppercase"') +
          bankField(i, 'ifsc', 'IFSC Code', b.ifsc, home ? ' maxlength="11" placeholder="e.g. HDFC0001234" style="text-transform:uppercase"' : ' maxlength="34" style="text-transform:uppercase"', home ? 'Bank and branch fill in automatically from the IFSC' : ' ') + bankField(i, 'bankName', 'Bank Name', b.bankName, home ? ' placeholder="Filled automatically from IFSC"' : '') +
          bankField(i, 'branch', 'Branch Name', b.branch, home ? ' placeholder="Filled automatically from IFSC"' : '') + bankField(i, 'ledger', 'Name in the Books', b.ledger, b.kept ? ' disabled' : ' placeholder="e.g. HDFC Bank A/c 4321 (filled in when left blank)"', b.kept ? 'The account of the books this bank account is kept in' : 'The account of the books this bank account is kept in: it shows in the balance sheet and the journal') + '</div></div>').join('');
        $$('[data-rm]', bg).forEach(x => x.onclick = () => { readBanks(); const b = banks[+x.dataset.rm]; banks.splice(+x.dataset.rm, 1); drawBanks(); if (b && b.kept) UI.toast('Removed from the profile. Its account "' + b.ledger + '" stays in the books with its entries.', 6000); });
        $$('.bankrow [data-b=ifsc]', bg).forEach(el => el.addEventListener('input', async () => {
          const row = el.closest('.bankrow'), code = el.value.trim().toUpperCase(), say = (text, cls) => { const m = $('[data-msg=ifsc]', row); m.textContent = text; m.className = 'hint ' + (cls || ''); };
          el.classList.remove('err');
          if (!home) return; // the bank code of another country is typed as it is
          if (code.length < 11) { say('Bank and branch fill in automatically from the IFSC'); return; }
          if (!IFSC.test(code)) { el.classList.add('err'); say('Invalid IFSC code format (e.g. HDFC0001234)', 'red'); return; }
          if (U.BANK_IFSC[code.slice(0, 4)]) $('[data-b=bankName]', row).value = U.BANK_IFSC[code.slice(0, 4)];
          say('Looking up bank & branch…');
          let found = null, reached = true;
          try { const r = await fetch('https://ifsc.razorpay.com/' + code); if (r.ok) found = await r.json(); else if (r.status !== 404) reached = false; } catch (err) { reached = false; }
          if (!row.isConnected || el.value.trim().toUpperCase() !== code) return;
          // (a student keeps dummy books: an IFSC in the right form that no bank has is taken as it is)
          if (!found && student()) { say('This IFSC is not a real one: a dummy IFSC is fine in the practice. Enter the bank and branch yourself.'); return; }
          if (!found) { say(reached ? 'IFSC not found. Please check the code.' : 'Could not reach IFSC lookup. Enter bank & branch manually.', 'red'); return; }
          if (found.BANK) $('[data-b=bankName]', row).value = found.BANK.trim();
          $('[data-b=branch]', row).value = U.nameCase(found.BRANCH || '');
          say('✓ Bank & branch filled from IFSC', 'green');
        }));
      };
      drawBanks();
      $('#cBankAdd', bg).onclick = () => { readBanks(); banks.push({ ledger: '', accountNo: '', holder: '', ifsc: '', bankName: '', branch: '', kept: false }); drawBanks(); const last = $$('.bankrow', bg).pop(); if (last) $('[data-b=accountNo]', last).focus(); };
      if (readOnly) { $('#cBankAdd', bg).style.display = 'none'; $$('[data-rm]', bg).forEach(x => x.style.display = 'none'); }
      // The other addresses: one more, and one taken away
      $('#cAddrAdd', bg).onclick = () => { $('#cAddrList', bg).insertAdjacentHTML('beforeend', coAddrRow({})); const rows = $$('#cAddrList .addrrow', bg), ta = $('textarea', rows[rows.length - 1]); if (ta) ta.focus(); };
      $('#cAddrList', bg).addEventListener('click', e => { const b = e.target.closest('[data-ad-del]'); if (b && !b.disabled) b.closest('.addrrow').remove(); });
      if (readOnly) { $('#cAddrAdd', bg).style.display = 'none'; $$('[data-ad-del]', bg).forEach(x => x.style.display = 'none'); }
      // Books Start From follows the financial year until a day of its own is typed
      { const fyDay = () => { const f = Company.fyValue('cFy', bg); return f.year ? U.toIso(U.dmy(U.fyStartDate(f.year, f.month))) : ''; };
        let was = fyDay();
        const follow = () => { const el = $('#cBooks', bg), now = fyDay(); if (now && (!el.value || el.value === was)) el.value = now; was = now; };
        $('#cFyM', bg).addEventListener('change', follow); $('#cFyY', bg).addEventListener('input', follow); }
      // The main line is not offered among the others (a Services company of the staffing type is a staffing agency)
      // (a Services company of the professional type is a professional practice already)
      const otherLines = () => {
        const a = $('#cAct', bg).value, svc = a === U.SERVICE_ACTIVITY ? $('#cSvc', bg).value : '', main = svc === U.STAFFING_SERVICE ? U.STAFFING_SERVICE : a;
        const general = !a || a === 'General' || a.startsWith('Select');
        $('#cGeneralHint', bg).style.display = general ? '' : 'none'; $('#cLinesLabel', bg).textContent = general ? 'What your business does: add from the other lines (tick all that apply)' : 'Other Lines of Activity (tick all that apply)';
        $$('.cLine', bg).forEach(x => { const off = x.value === main || (x.value === U.PROFESSIONAL_SERVICE && svc === U.PROFESSIONAL_SERVICE); x.parentNode.style.display = off ? 'none' : ''; if (off) x.checked = false; x.disabled = readOnly || asAdmin; });
        // Asked only of a company none of whose businesses keeps goods
        const lines = [main && !main.startsWith('Select') ? main : 'General'].concat($$('.cLine', bg).filter(x => x.checked).map(x => x.value));
        $('#cInvBox', bg).style.display = U.keepsGoods(lines) ? 'none' : ''; $('#cInv', bg).disabled = readOnly || asAdmin;
      };
      otherLines();
      if (asAdmin) $$('.mb .field, .mb .subleft', bg).forEach(el => { const inp = el.querySelector('input, select, textarea'); if (el.classList.contains('subleft') || (inp && shut(inp))) el.style.display = 'none'; });
      else if (student()) $$('.mb input, .mb select, .mb textarea, .mb button', bg).forEach(el => { if (shut(el)) { el.disabled = true; el.title = el.id === 'cCountry' ? 'The practice is of India' : 'This comes from the practice GST registration of the company (Training > GST Registration)'; } });
      $$('.cLine', bg).forEach(x => x.addEventListener('change', otherLines));
      $('#cSvc', bg).addEventListener('change', otherLines);
      $('#cAct', bg).addEventListener('change', e => { $('#cSubBox', bg).style.display = e.target.value === U.FNB_ACTIVITY ? '' : 'none'; $('#cSvcBox', bg).style.display = e.target.value === U.SERVICE_ACTIVITY ? '' : 'none'; otherLines(); });
      $('#cGstin', bg).addEventListener('input', e => { const g = e.target.value.trim(); e.target.classList.toggle('err', g.length >= 15 && !U.isValidGstin(g)); if (g && $('#cType', bg).value === 'Unregistered') $('#cType', bg).value = 'Regular'; if (!g) $('#cType', bg).value = 'Unregistered'; });
      // Bank name comes from the IFSC prefix straight away; bank and branch are then confirmed online
      const msg = (text, cls) => { const m = $('#cIfscMsg', bg); m.textContent = text; m.className = 'hint ' + (cls || ''); };
      $('#cIfsc', bg).addEventListener('input', async e => {
        const code = e.target.value.trim().toUpperCase();
        e.target.classList.remove('err');
        if (!home) return;
        if (code.length < 11) { msg('Bank and branch fill in automatically from the IFSC'); return; }
        if (!IFSC.test(code)) { e.target.classList.add('err'); msg('Invalid IFSC code format (e.g. UTIB0001234)', 'red'); return; }
        if (code === (c.bankIfsc || '').toUpperCase() && c.bankBranch) return;
        if (U.BANK_IFSC[code.slice(0, 4)]) $('#cBank', bg).value = U.BANK_IFSC[code.slice(0, 4)];
        msg('Looking up bank & branch…');
        let found = null, reached = true;
        try { const r = await fetch('https://ifsc.razorpay.com/' + code); if (r.ok) found = await r.json(); else if (r.status !== 404) reached = false; } catch (err) { reached = false; }
        if (!bg.isConnected || $('#cIfsc', bg).value.trim().toUpperCase() !== code) return; // a late reply after the code was changed
        // (a student keeps dummy books: an IFSC in the right form that no bank has is taken as it is)
          if (!found && student()) { msg('This IFSC is not a real one: a dummy IFSC is fine in the practice. Enter the bank and branch yourself.'); return; }
          if (!found) { msg(reached ? 'IFSC not found. Please check the code.' : 'Could not reach IFSC lookup. Enter bank & branch manually.', 'red'); return; }
        if (found.BANK) $('#cBank', bg).value = found.BANK.trim();
        $('#cBranch', bg).value = U.nameCase(found.BRANCH || '');
        msg('✓ Bank & branch filled from IFSC', 'green');
      });
      const sigMsg = () => { $('#cSigMsg', bg).textContent = signature ? 'Signature will print above "Authorised Signatory"' : 'No signature attached'; };
      sigMsg();
      $('#cSigAdd', bg).onclick = () => UI.pickFile('image/*', (dataUrl) => {
        const img = new Image();
        img.onload = () => { const cv = document.createElement('canvas'); const w = Math.min(600, img.width), h = Math.round(img.height * w / img.width); cv.width = w; cv.height = h; cv.getContext('2d').drawImage(img, 0, 0, w, h); signature = cv.toDataURL('image/png'); $('#cSigImg', bg).src = signature; $('#cSigImg', bg).style.display = ''; $('#cSigDel', bg).disabled = false; sigMsg(); UI.toast('Signature attached'); };
        img.onerror = () => UI.toast('Could not read that image');
        img.src = dataUrl;
      }, true);
      $('#cSigDel', bg).onclick = () => { signature = ''; $('#cSigImg', bg).style.display = 'none'; $('#cSigDel', bg).disabled = true; sigMsg(); UI.toast('Signature removed'); };
      // The company's own logo: shown in the top bar in place of BlitzBook and printed at the head of its documents
      const logoMsg = () => { $('#cLogoMsg', bg).textContent = student() ? 'The logo is that of your training company: it is set there and cannot be changed here' : logo ? 'Your logo shows in the top bar in place of BlitzBook and prints at the head of invoices and other documents' : 'No logo attached: the top bar shows BlitzBook and documents print without a logo'; };
      logoMsg();
      // The preview of the top bar: the logo that is attached now, at the size that is chosen now
      const logoPrev = () => { const box = $('#cLogoSizeBox', bg), shown = student() ? App.logo(c) : logo; if (!box) return; box.style.display = shown ? '' : 'none'; const im = $('#cLogoPrev img', bg); im.className = App.logoClass(logoSize); if (shown && im.getAttribute('src') !== shown) im.src = shown; };
      logoPrev();
      if ($('#cLogoSize', bg)) $('#cLogoSize', bg).onchange = (e) => { logoSize = e.target.value; logoPrev(); };
      /* The logo as it is kept: up to 480 px wide (sharp at the width the top bar gives it) and, with the tick, without
         its background (App.logoCut): a logo drawn on black, white or a colour shows as the logo alone in the top bar
         and on the invoice. src: the picture as it was attached (or the logo that is there), kept for the tick. */
      let logoSrc = '';
      const logoSet = (src, say, onlyCut) => {
        const img = new Image();
        img.onload = () => {
          const k = Math.min(1, 480 / img.width, 320 / img.height), cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(img.width * k)); cv.height = Math.max(1, Math.round(img.height * k)); cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
          const want = !!($('#cLogoBg', bg) && $('#cLogoBg', bg).checked), r = want ? App.logoCut(cv) : { cut: false, why: '' };
          if (onlyCut && !r.cut) return;
          logoSrc = src; logo = (r.cut ? r.canvas : cv).toDataURL('image/png'); $('#cLogoImg', bg).src = logo; $('#cLogoImg', bg).style.display = ''; $('#cLogoDel', bg).disabled = false; logoMsg(); logoPrev();
          UI.toast(say + (r.cut ? ', its background removed' + (r.dark ? ' and the white logo turned dark, to show on white' : '') : want && r.why ? ' (' + r.why + ')' : '') + ': Save Profile to keep it', 5000);
        };
        img.onerror = () => UI.toast('Could not read that image');
        img.src = src;
      };
      if ($('#cLogoAdd', bg)) $('#cLogoAdd', bg).onclick = () => UI.pickFile('image/*', (dataUrl) => logoSet(dataUrl, 'Logo attached'), true);
      // A logo attached before this was done, still on its background: done now, as the profile opens (Save Profile keeps it)
      if (logo && $('#cLogoBg', bg) && $('#cLogoAdd', bg) && !$('#cLogoAdd', bg).disabled) setTimeout(() => { if (bg.isConnected && !$('#cLogoAdd', bg).disabled) logoSet(logo, 'Logo', true); }, 0);
      // The tick changed: the logo that is there is done again, with or without its background
      if ($('#cLogoBg', bg)) $('#cLogoBg', bg).onchange = (e) => { if (!logo) return; if (!e.target.checked && !logoSrc) { UI.toast('Attach the logo again to have it with its background', 5000); return; } logoSet(logoSrc || logo, 'Logo'); };
      if ($('#cLogoDel', bg)) $('#cLogoDel', bg).onclick = () => { logo = ''; $('#cLogoImg', bg).style.display = 'none'; $('#cLogoDel', bg).disabled = true; logoMsg(); logoPrev(); UI.toast('Logo removed: Save Profile to keep it so'); };
      // The web address: read from the server when the form opens, saved there by its own button (owner or admin)
      if ($('#cWebBox', bg)) {
        const cid = Store.cid || Companies.myUid(), role = (Companies.current() || {}).role, may = role === 'owner' || role === 'admin';
        const msg = (slug, err) => { const m = $('#cWebMsg', bg); if (!m) return; m.innerHTML = err ? '<span class="red">' + esc(err) + '</span>' : slug ? 'Your address: <b>https://' + esc(Brand.address(slug, sub())) + '</b>' + (sub() ? ' <span class="muted">(https://' + esc(Brand.address(slug)) + ' opens it too)</span>' : '') : 'No address yet.'; subSay(slug); };
        // A name of its own, <name>.blitzbook.co.in, for every company but one that trains: its students keep blitzbook.co.in/<name>
        const sub = () => !!$('#cWebSub', bg) && UI.val('cWebSub', bg) === 'sub';
        const subSay = (slug) => { const m = $('#cWebSubMsg', bg); if (!m) return; m.innerHTML = ''; if (!sub() || !slug) return; m.textContent = 'Checking whether ' + Brand.address(slug, true) + ' opens…';
          Brand.opens(slug).then(ok => { if (!bg.isConnected || !sub() || UI.val('cWeb', bg).trim().toLowerCase() !== slug) return; m.innerHTML = ok ? '<span class="green">' + esc(Brand.address(slug, true)) + ' opens.</span> Save Profile to keep this form.' : '<span class="red">' + esc(Brand.address(slug, true)) + ' does not open yet.</span> BlitzBook sets the name up for each company on request (write to info@blitzbook.co.in; it takes about an hour); until then give out https://' + esc(Brand.address(slug)) + '. Save Profile keeps your choice.'; }); };
        if ($('#cWebSub', bg)) { $('#cWebSub', bg).disabled = !may; $('#cWebSub', bg).onchange = () => { const s = UI.val('cWeb', bg).trim().toLowerCase(); msg(Brand.SLUG.test(s) ? s : ''); const sfx = $('.websuffix', bg); if (sfx) sfx.textContent = sub() ? 'https://' : Brand.ROOT + '/'; let tail = $('#cWebTail', bg); if (!tail) { $('#cWeb', bg).insertAdjacentHTML('afterend', '<span class="websuffix" id="cWebTail"></span>'); tail = $('#cWebTail', bg); } tail.textContent = sub() ? '.' + Brand.ROOT : ''; }; }
        $('#cWeb', bg).disabled = true; $('#cWebSave', bg).disabled = true;
        Companies.rpc('company_slug', { cid }).then(s => { if (!bg.isConnected) return; s = typeof s === 'string' ? s : ''; $('#cWeb', bg).value = s; $('#cWeb', bg).disabled = !may; $('#cWebSave', bg).disabled = !may; if ($('#cWebSub', bg)) $('#cWebSub', bg).onchange(); else msg(s); },
          (e) => { if (bg.isConnected) msg('', e && e.status === 404 ? 'Web addresses are not set up on this server yet.' : 'The address could not be read: ' + ((e && e.message) || 'no connection')); });
        $('#cWebSave', bg).onclick = async () => {
          // Typed or pasted whole (https://blitzbook.co.in/name, name.blitzbook.co.in): the name alone is kept
          const root = Brand.ROOT.replace(/\./g, '\\.'), s = UI.val('cWeb', bg).trim().toLowerCase().replace(/^https?:\/\//, '').replace(new RegExp('^(www\\.)?' + root + '/'), '').replace(new RegExp('\\.' + root + '.*$'), '').replace(/[/?#].*$/, '');
          if (Brand.PATHS.includes(s)) { UI.mark('cWeb', true, bg); msg('', '"' + s + '" is kept for BlitzBook itself: choose another'); return; }
          if (s && !Brand.SLUG.test(s)) { UI.mark('cWeb', true, bg); msg('', 'The address takes 3 to 30 letters, digits and hyphens, and starts and ends with a letter or a digit'); return; }
          $('#cWebSave', bg).disabled = true;
          try { const r = Companies.checked(await Companies.rpc('set_company_slug', { cid, slug_in: s }), 'Save'); $('#cWeb', bg).value = r.slug || ''; UI.mark('cWeb', false, bg); msg(r.slug || ''); UI.toast(r.slug ? 'Web address saved: ' + Brand.address(r.slug, sub()) : 'Web address removed', 5000); }
          catch (e) { UI.mark('cWeb', true, bg); msg('', e.message); }
          if (bg.isConnected) $('#cWebSave', bg).disabled = false;
        };
      }
      // A role that may not change the profile sees it with every field closed
      if (readOnly)$$('.modal input, .modal select, .modal textarea, #cLogoAdd, #cLogoDel, #cLogoBg, #cSigAdd, #cSigDel', bg).forEach(el => { el.disabled = true; });
    },
    /* The financial year, asked for as the month and year it starts from with the day it ends shown beside it: nothing
       is picked from a fixed list of years. id + 'M' is the month, id + 'Y' the year, id + 'End' the closing date. */
    fyFields(id, year, month, hint) {
      const m = U.fyMonthOf(month), y = U.validFyYear(year);
      return '<div class="field"><label>Financial Year Starts From</label><div class="btnrow" style="margin:0;flex-wrap:nowrap">' + UI.select(id + 'M', U.MONTHS.map((n, i) => [String(i + 1), '1 ' + n]), String(m)) +
        '<input id="' + id + 'Y" type="number" inputmode="numeric" min="1990" max="2100" step="1" placeholder="Year, e.g. ' + U.fyFirstYear(new Date(), m) + '" value="' + (y || '') + '" style="max-width:130px"></div>' + (hint ? '<div class="hint">' + esc(hint) + '</div>' : '') + '</div>' +
        '<div class="field"><label>Financial Year Ends On</label><input id="' + id + 'End" readonly tabindex="-1" value=""><div class="hint" id="' + id + 'Lbl"></div></div>';
    },
    // { year (0 while not typed), month, bad (a year that cannot be) }
    fyValue(id, bg) { const raw = String(UI.val(id + 'Y', bg)).trim(), y = U.validFyYear(raw); return { year: y, month: U.fyMonthOf(UI.val(id + 'M', bg)), bad: !!raw && !y }; },
    wireFy(id, bg) {
      const show = () => { const f = Company.fyValue(id, bg); $('#' + id + 'End', bg).value = f.year ? U.dmy(U.fyEndDate(f.year, f.month)) : ''; $('#' + id + 'Lbl', bg).textContent = f.year ? 'Financial year ' + U.fyLabel(f.year, f.month) + ': ' + U.fyRangeText(f.year, f.month) : 'Type the year to see the closing date'; };
      $('#' + id + 'M', bg).addEventListener('change', show); $('#' + id + 'Y', bg).addEventListener('input', show); show();
    }
  };
  App.routes.company = () => Company.edit(false);

  // ------------------------------------------------------------ backup
  App.routes.backup = function () {
    const root = App.view(App.header('Export / Import Data') +
      '<div class="card white"><div class="hd">Backup</div><div class="bd"><p>Export saves your company profile, items, contacts, invoices, purchases, expenses, journal and notes as one backup file. Import restores a backup file and replaces the data currently here.</p>' +
      '<p>The file is the same one the BlitzBook app writes and reads: a backup taken here restores in the app (Export / Import &rsaquo; Import Backup), and a backup taken in the app restores here.</p>' +
      '<div class="btnrow"><button class="btn green" id="bExp">Export Backup</button><button class="btn red" id="bImp">Import Backup</button></div>' +
      (Sync.status === 'idle' || Sync.status === 'syncing' ? '' : '<div class="hint">Data is stored in this browser only.</div>') + '</div></div>');
    App.wireBack(root);
    $('#bExp').onclick = () => { UI.download('BlitzBook_Backup_' + U.stamp() + '.json', JSON.stringify(Store.exportAll()), 'application/json'); UI.toast('Backup downloaded. Keep this file safe.'); };
    $('#bImp').onclick = () => UI.confirm('Import Backup', 'Importing replaces all invoices, items, contacts and the company profile here with the data from the backup file' + (Sync.status === 'idle' ? ', and in the app once it syncs' : '') + '. This cannot be undone.\n\nTip: take an Export first if you want to keep the current data.', () => {
      UI.pickFile('.json,application/json,text/plain', (text) => {
        let obj; try { obj = JSON.parse(text); } catch (e) { UI.alert('Import failed', 'That is not a BlitzBook backup file'); return; }
        try {
          const n = Store.importAll(obj);
          App.go('dashboard');
          UI.alert('Data Imported', 'Restored ' + n.invoices + ' invoices, ' + n.items + ' items and ' + n.contacts + ' contacts' + (n.company ? ' along with the company profile.' : '.'));
        } catch (e) { UI.alert('Import failed', e.message); }
      });
    }, 'Choose Backup File');
  };

  // ------------------------------------------------------------ subscription
  const Subscription = {
    dialog(locked) {
      if ($('#subDlg')) { if (!locked || $('#subDlg.locked')) return; $('#subDlg').remove(); }
      // Another company's books run on the owner's subscription: nothing to buy or activate from here
      if (Store.cid) {
        const co = Companies.current(), own = co && co.role === 'owner';
        const bg = UI.modal({ title: locked ? 'Subscription Required' : 'Subscription', cancelable: !locked,
          body: '<p style="white-space:pre-line">' + esc(Sub.statusText() + '.\n\n' + (own ? (global.Lic && Lic.companyUnpaid() ? 'Every company after your first needs an Additional company licence. Switch to your first company and buy one under Company > Licences; this company opens again at once.' : 'This company runs on your own subscription: renew it from your first company (switch company, then Subscription).') : (global.Lic && Lic.missing() ? 'Every member needs a licence of their own. Ask the owner' + (co && co.owner_name ? ', ' + co.owner_name + ',' : '') + ' or an admin to assign you one (Company > Licences).' : 'This company runs on the subscription of its owner' + (co && co.owner_name ? ', ' + co.owner_name : '') + '. Ask them to renew it.'))) + '</p>',
          buttons: [{ label: locked ? 'Logout' : 'Close', cls: 'outline', onClick: () => { if (locked) App.signOut(); } }].concat(Companies.canSwitch() ? [{ label: 'Switch company', cls: 'blue', onClick: () => { Companies.switcher(); return false; } }] : []) });
        bg.id = 'subDlg'; if (locked) bg.classList.add('locked');
        return;
      }
      const pending = Sub.pendingRequest();
      // An account that has paid for something (an invoice pack of Rs 99, a monthly plan...) is offered the way up
      const paidPlan = Sub.subscriptionUntil() > 0 || Sub.invoiceQuota() > 0, buyLabel = paidPlan ? 'Upgrade / Renew' : 'Buy / Renew';
      const msg = (locked ? (Sub.isOnTrial() && !Sub.invoiceQuota() ? 'Your free ' + Sub.TRIAL_LABEL + ' activation has ended.' : Sub.statusText() + '.') + '\n\nA subscription is needed to continue.' : Sub.statusText() + '.') +
        (Sub.isLite() ? '\n\nOn an invoice pack only invoicing is offered: invoices, credit and debit notes, customers and suppliers, the sales report. Every saved invoice or note uses one invoice of the pack; it can be changed and saved again afterwards (that uses no further invoice), not deleted. A monthly or longer plan opens every feature: upgrade at any time, and the invoices left in the pack stay for later.' : paidPlan ? '\n\nYou can move up at any time: a longer plan, Full access (accounts + HR & payroll), or licences for your users. The days you buy are added after the ones you have.' : '') +
        (Native.noSales ? '\n\nPlans and invoice packs cannot be bought in this app. If you have an activation code, enter it below.' : '\n\nTap "' + buyLabel + '" to choose a plan or an invoice pack and pay by UPI. The activation code is then sent to your mobile' + (App.user.email ? ' and email' : '') + '. Enter it below.' + (pending ? '\n\n' + pending : ''));
      const bg = UI.modal({ title: locked ? 'Subscription Required' : 'Subscription', cancelable: !locked,
        body: '<p style="white-space:pre-line">' + esc(msg) + '</p>' + UI.field('Activation Code', UI.input('sCode', '', { placeholder: 'XXXX-XXXX-XXXX-XXXX', attrs: ' maxlength="19" style="text-transform:uppercase;letter-spacing:1px"' })),
        buttons: [{ label: locked ? 'Logout' : 'Close', cls: 'outline', onClick: () => { if (locked) App.signOut(); } }].concat(Native.noSales ? [] : [{ label: buyLabel, cls: 'blue', onClick: () => { Subscription.plans(); return false; } }]).concat(!locked && Sub.paymentsAvailable() ? [{ label: 'Licences', cls: 'outline', onClick: () => { App.go('licences'); } }] : []).concat([
          { label: 'Activate', cls: 'green', onClick: async (bg) => {
            const r = await Sub.activate(App.identity(), UI.val('sCode', bg));
            if (r === -2) { UI.toast('This code has already been used'); return false; }
            if (r === -3) { UI.toast('The code could not be checked: the portal is not signed in to the server right now. Check the connection and try again.', 7000); return false; }
            if (typeof r !== 'object') {
              // Not a plan or pack code: a licence code (seats for the users) is taken here too
              const l = await Sub.redeemLicence(UI.val('sCode', bg));
              if (l === -2) { UI.toast('This code has already been used'); return false; }
              if (l && typeof l === 'object') {
                UI.toast(l.seats + ' ' + (global.Lic ? Lic.name(l.kind) : l.kind) + ' seat' + (l.seats === 1 ? '' : 's') + ' added, valid till ' + new Date(l.until).toLocaleDateString('en-GB') + '. ' + (l.kind === 'pro' ? 'The Professionals tab is open in full now: nothing to assign.' : l.kind === 'co' ? 'It covers one more company: nothing to assign.' : 'Assign it under Company > Licences.'), 8000, 'ok');
                if (global.Companies) Companies.load().catch(() => null);
                return !locked;
              }
              UI.toast('Invalid activation code'); return false;
            }
            Subscription.activated(); return true;
          } }]) });
      bg.id = 'subDlg'; if (locked) bg.classList.add('locked');
    },
    activated() { Sub.clearPendingRequest(); UI.toast('Activated: ' + Sub.statusText(), 4000); App.checkSubscription(); App.go('dashboard'); },
    plans() {
      // Every "Buy ..." button of the portal comes through here: the Play Store edition of the app sells nothing
      if (Native.noSales) return UI.toast('Plans and invoice packs cannot be bought in this app.', 5000);
      UI.menu('Choose a Plan', Sub.PLANS.map((p, i) => Sub.planLabel(i)), (i) => Subscription.pay(Sub.PLANS[i]));
    },
    // Pay through Cashfree when the payment function is there (card, UPI, net banking on Cashfree's page); the UPI deep
    // link with the vendor's manual code remains the fallback
    async pay(plan) {
      if (Native.noSales) return;
      if (Sub.paymentsAvailable()) {
        const wait = UI.modal({ title: 'Pay Rs ' + plan.price, body: '<p>Opening the secure payment page for <b>' + esc(plan.name) + '</b>…</p><p class="hint">You pay on Cashfree (UPI, card or net banking) and come straight back here; BlitzBook activates by itself.</p>', buttons: [], cancelable: false });
        try {
          const r = await Sub.createPaymentLink(Sub.PLANS.indexOf(plan));
          location.href = r.link_url;
          return;
        } catch (e) {
          wait.remove();
          if (e.status !== 404) { UI.toast(e.message || 'Could not start the payment', 6000); return; }
          UI.toast('Online payment is not set up yet; paying by UPI instead', 4000);
        }
      }
      Subscription.payByUpi(plan);
    },
    payByUpi(plan) {
      const amount = plan.price, phone = App.identity(), email = App.user.email || '', uri = Sub.upiUri(phone, plan, amount);
      const what = Sub.planWhat(plan), tag = plan.invoices ? plan.invoices + 'inv' : plan.days + 'd';
      UI.modal({ title: 'Pay Rs ' + amount + ' by UPI', body: '<p>Plan: <b>' + esc(plan.name) + '</b> (' + what + ') for <b>Rs ' + amount + '</b>.</p>' + '<p>Pay to <b>' + esc(Sub.VENDOR_UPI_ID) + '</b> (' + esc(Sub.VENDOR_NAME) + ') with the note <b>' + esc(Sub.VENDOR_NAME + ' ' + tag + ' ' + phone) + '</b>. On a phone the button below opens your UPI app (Google Pay, PhonePe, Paytm or your bank\'s app).</p>' +
        '<p><a class="btn blue" href="' + esc(uri) + '">Open UPI app</a></p>' + UI.field('Transaction Reference', UI.input('sRef', '', { placeholder: 'UPI transaction ID / UTR' })),
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'I have paid', cls: 'green', onClick: async (bg) => {
          const ref = UI.val('sRef', bg).trim();
          const summary = plan.name + ' (' + what + '), Rs ' + amount + ', UPI ref ' + (ref || '-') + ', paid on ' + U.today();
          Sub.savePendingRequest('Payment recorded: ' + summary + '. Waiting for the activation code on ' + phone + (email ? ' / ' + email : '') + '.');
          UI.toast('Sending activation request...');
          const code = await Sub.requestActivation(phone, email, plan, amount, ref, 'REPORTED');
          if (code && typeof (await Sub.activate(phone, code)) === 'object') {
            if ($('#subDlg')) $('#subDlg').remove();
            Subscription.activated();
            UI.alert('Subscription Activated', Sub.statusText() + '.\n\nThe activation code has also been sent to ' + phone + (email ? ' and ' + email : '') + '.');
            return true;
          }
          if (code != null) { UI.alert('Payment Received', 'Thank you. Your activation code is being sent to ' + phone + (email ? ' and ' + email : '') + '. Enter it under Subscription > Activate.'); return true; }
          // Manual flow: hand the request to the vendor
          const text = encodeURIComponent('BlitzBook activation request\nMobile: ' + phone + (email ? '\nEmail: ' + email : '') + '\n' + summary + '\nPlease send my activation code.');
          UI.modal({ title: 'Payment Recorded', body: '<p>Send this request so your activation code can be issued. It will be sent to ' + esc(phone) + (email ? ' and ' + esc(email) : '') + '.</p><p>' + esc(summary) + '</p>' +
            '<div class="btnrow"><a class="btn green" target="_blank" rel="noopener" href="https://wa.me/91' + Sub.VENDOR_PHONE + '?text=' + text + '">Send on WhatsApp</a><a class="btn blue" href="sms:' + Sub.VENDOR_PHONE + '?body=' + text + '">Send by SMS</a></div>', buttons: [{ label: 'Later', cls: 'outline' }] });
          return true;
        } }] });
    }
  };
  App.routes.subscription = () => Subscription.dialog(false);

  // ------------------------------------------------------------ payments coming back from Cashfree
  const Payments = {
    // The customer is back from the payment page: ask whether the link is paid, collect the grant, say so
    async finish(linkId) {
      try { history.replaceState(null, '', location.pathname + location.search + '#dashboard'); } catch (e) { /* fine */ }
      const bg = UI.modal({ title: 'Checking payment', body: '<p>Confirming your payment with Cashfree…</p>', buttons: [], cancelable: false });
      let r = null;
      try { r = await Sub.checkPayment(linkId); } catch (e) { r = { paid: false, status: 'UNKNOWN', error: e.message }; }
      const grants = await Sub.claimGrants();
      bg.remove();
      if (r.paid || grants.length) { Payments.granted(grants); return; }
      UI.modal({ title: 'Payment not completed', body: '<p>Cashfree has not reported this payment as paid yet' + (r.error ? ' (' + esc(r.error) + ')' : '') + '. If you did pay, it is usually confirmed within a minute: use Check again. If not, nothing was charged.</p>',
        buttons: [{ label: 'Close', cls: 'outline' }, { label: 'Check again', cls: 'green', onClick: () => { Payments.finish(linkId); } }] });
    },
    // Payments started earlier (another tab, the app) whose outcome was still open
    async collect() { const g = await Sub.settlePending(); if (g.length) Payments.granted(g); },
    granted(grants) {
      Sub.clearPendingRequest();
      App.checkSubscription();
      const what = grants.map(g => g.days > 0 ? g.days + ' days' + (g.full ? ' of Full access' : '') : g.invoices + ' invoices').join(', ');
      UI.alert('Payment received', 'Thank you! ' + (what ? 'Added: ' + what + '. ' : '') + Sub.statusText() + '.');
      if (App.current) App.go(App.current.route, App.current.params); else App.go('dashboard');
    }
  };
  document.addEventListener('visibilitychange', () => { if (!document.hidden && App.user && Sub.pendingLinks().length) Payments.collect(); });

  // ------------------------------------------------------------ sync with the app
  const SyncUI = {
    dialog() {
      const signedIn = !!App.user;
      const when = (t) => { const d = new Date(t); return U.pad(d.getDate()) + '/' + U.pad(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + U.pad(d.getHours()) + ':' + U.pad(d.getMinutes()); };
      const text = () => {
        const url = Sync.serverUrl();
        const what = Sync.isSupabase() ? 'Supabase project' : 'BlitzBook sync server';
        if (!signedIn) return Sync.online ? 'A ' + what + ' answers at ' + url + '. Log in with the account you use in the app and your books appear here.' : url ? 'No ' + what + ' answers at ' + url + (Supabase.looksLike(url) && !Sync.supabaseKey() ? ' (enter the anon key below)' : '') + '. Without one the portal keeps its data in this browser only.' : 'No sync server is set. The portal keeps its data in this browser only.';
        const st = Sync.state();
        if (Sync.status === 'idle' || Sync.status === 'syncing') return 'Whatever is entered here appears in the BlitzBook app, and whatever is entered in the app appears here, within a few seconds while both are online.\n\nAccount: ' + App.identity() + '\nServer: ' + url + (st.last ? '\nLast exchange: ' + when(st.last) : '');
        if (Sync.status === 'offline') return (Sync.lastError || 'Cannot reach the sync server') + '.\n\nYou can keep working: everything entered here is sent as soon as the server is reachable again. If it stays this way, write to ' + U.SUPPORT + '.' + (st.last ? '\nLast exchange: ' + when(st.last) : '') + '\nServer: ' + url;
        if (Sync.status === 'auth') return Sync.lastError + '.';
        return 'This browser is not connected to a sync server, so the books stay on this device only.\n\nEnter your Supabase project URL and anon key below and in the app (Sync), or run the BlitzBook sync server (server/server.js) and enter its address, and both will show the same data.';
      };
      const bg = UI.modal({ title: 'Sync with the BlitzBook app', focus: false,
        body: '<p id="syText" style="white-space:pre-line"></p>' + UI.field('Sync server address or Supabase project URL', UI.input('syUrl', Sync.customUrl(), { placeholder: Sync.serverUrl() || 'https://xxxx.supabase.co' }), { hint: 'Leave blank to use the server this page was opened from. The app must use the same address.' }) +
          UI.field('Supabase anon key (Supabase projects only)', UI.input('syKey', Sync.customSupabaseKey(), { placeholder: 'eyJ... or sb_publishable_...' }), { hint: 'From the Supabase dashboard, Project Settings > API. The app needs the same key.' }),
        buttons: [{ label: 'Close', cls: 'outline' }, { label: signedIn ? 'Sync now' : 'Check', cls: 'green', onClick: async () => {
          const url = UI.val('syUrl', bg).trim(), key = UI.val('syKey', bg).trim();
          if (url !== Sync.customUrl()) Sync.setServerUrl(url);
          if (key !== Sync.customSupabaseKey()) Sync.setSupabaseKey(key);
          $('#syText', bg).textContent = 'Contacting the server…';
          await Sync.recheck();
          if (signedIn) await Sync.run();
          if (bg.isConnected) $('#syText', bg).textContent = text();
          return false;
        } }] });
      $('#syText', bg).textContent = text();
    }
  };
  App.routes.sync = () => SyncUI.dialog();

  // ------------------------------------------------------------ AI access: API keys for the MCP server
  /* Any AI assistant that speaks MCP (ChatGPT, Claude, Gemini, Copilot ...) reaches these books through the Supabase Edge Function
     server/supabase/functions/mcp with an API key made here (server/supabase/mcp.sql). A key is shown once, when it
     is made; Supabase keeps only its hash. A read-only key looks; a read & write key can also save invoices,
     contacts and items. Revoking a key deletes it. */
  /* How each assistant is connected. Every one of them takes the same two things, the MCP server address and an API
     key; they differ in where these are typed. a = { url, key ('YOUR_API_KEY' until a key is on screen), withKey }.
     steps = what to do, snippets = [label, text to copy]. The menus of these apps change now and then: the words to
     look for are "connectors", "MCP servers" or "tools". */
  const json = (o) => JSON.stringify(o, null, 2);
  const CONNECTORS = [
    { id: 'chatgpt', name: 'ChatGPT', by: 'OpenAI',
      steps: () => ['Open ChatGPT > Settings > Apps & Connectors (on some plans: Connectors).', 'Under Advanced settings switch on Developer mode, then choose Create (Add custom connector).', 'Name it BlitzBook, paste the address with the key below as the MCP server URL and choose "No authentication".', 'In a chat, pick BlitzBook from the tools (+) menu and ask about your books.'],
      snippets: (a) => [['MCP server URL (address with the key)', a.withKey]] },
    { id: 'claude', name: 'Claude', by: 'Anthropic',
      steps: () => ['Claude on the web or the desktop app: Settings > Connectors > Add custom connector. Name it BlitzBook and paste the address with the key below.', 'Claude Code (terminal): run the command below once.', 'Claude Desktop with a config file: add the block below to claude_desktop_config.json and restart the app.'],
      snippets: (a) => [['Custom connector URL (address with the key)', a.withKey], ['Claude Code command', 'claude mcp add --transport http blitzbook ' + a.url + ' --header "Authorization: Bearer ' + a.key + '"'],
        ['claude_desktop_config.json', json({ mcpServers: { blitzbook: { command: 'npx', args: ['-y', 'mcp-remote', a.url, '--header', 'Authorization: Bearer ' + a.key] } } })]] },
    { id: 'gemini', name: 'Gemini', by: 'Google',
      steps: () => ['Gemini CLI: open the file ~/.gemini/settings.json (create it if it is not there).', 'Add the block below, save, and start gemini again. /mcp lists BlitzBook and its tools.', 'Other Google tools that take an MCP server (for example an agent built with the Gemini API) use the same address and header.'],
      snippets: (a) => [['~/.gemini/settings.json', json({ mcpServers: { blitzbook: { httpUrl: a.url, headers: { Authorization: 'Bearer ' + a.key } } } })]] },
    { id: 'copilot', name: 'Copilot', by: 'Microsoft',
      steps: () => ['Microsoft Copilot Studio: open your agent > Tools > Add a tool > New tool > Model Context Protocol.', 'Server name BlitzBook, server URL the address below, authentication "API key" sent as the header Authorization with the value below.', 'GitHub Copilot in VS Code: add the block below to .vscode/mcp.json in your folder, then pick BlitzBook in the chat\'s tools.'],
      snippets: (a) => [['Server URL', a.url], ['Authorization header value', 'Bearer ' + a.key], ['.vscode/mcp.json', json({ servers: { blitzbook: { type: 'http', url: a.url, headers: { Authorization: 'Bearer ' + a.key } } } })]] },
    { id: 'cursor', name: 'Cursor & code editors', by: 'Cursor, Windsurf, VS Code',
      steps: () => ['Cursor: Settings > MCP > Add new MCP server, or put the block below in ~/.cursor/mcp.json.', 'Windsurf, Cline and other editors read the same block from their own MCP settings file.', 'Restart the editor; BlitzBook shows among the MCP tools.'],
      snippets: (a) => [['mcp.json', json({ mcpServers: { blitzbook: { url: a.url, headers: { Authorization: 'Bearer ' + a.key } } } })]] },
    { id: 'other', name: 'Any other tool', by: 'Perplexity, Le Chat, n8n, Zapier, your own agent ...',
      steps: () => ['Look for "Connectors", "MCP servers", "Tools" or "Integrations" in the app and add a remote (HTTP) MCP server.', 'If it asks for an address and a header or token: give the server address, and the key as a Bearer token.', 'If it only takes an address: use the address with the key.', 'To check a connection from a terminal, the curl command below lists the tools.'],
      snippets: (a) => [['MCP server address', a.url], ['Authorization header', 'Authorization: Bearer ' + a.key], ['Address with the key', a.withKey],
        ['Test with curl', 'curl -s -X POST "' + a.url + '" -H "Authorization: Bearer ' + a.key + '" -H "Content-Type: application/json" -H "Accept: application/json, text/event-stream" -d \'{"jsonrpc":"2.0","id":1,"method":"tools/list"}\'']] }
  ];
  /* What a key may be allowed to use: the tools of the MCP server (server/supabase/functions/mcp, TOOLS; the same names),
     in the groups they are ticked by. A key is read only or read & write, and within that it can be narrowed to the
     tools ticked for it (api_keys.tools; none kept = everything its access allows): an assistant that only answers
     "who owes me money" needs Outstanding and the customers, not the purchases and the expenses. w = a tool that saves. */
  const AI_TOOLS = [
    { g: 'Company', n: 'get_company', t: 'Company profile and subscription' },
    { g: 'Sales', n: 'list_invoices', t: 'Sales invoices (list)' }, { g: 'Sales', n: 'get_invoice', t: 'An invoice in full' }, { g: 'Sales', n: 'list_challans', t: 'Delivery challans' }, { g: 'Sales', n: 'list_notes', t: 'Credit and debit notes' },
    { g: 'Sales', n: 'sales_summary', t: 'Sales summary (by month, customer, item)' }, { g: 'Sales', n: 'outstanding', t: 'Outstanding receivables' }, { g: 'Sales', n: 'create_invoice', t: 'Make a sales invoice', w: true },
    { g: 'Parties & items', n: 'list_contacts', t: 'Customers and suppliers' }, { g: 'Parties & items', n: 'list_items', t: 'Item master' }, { g: 'Parties & items', n: 'save_contact', t: 'Add or update a contact', w: true }, { g: 'Parties & items', n: 'save_item', t: 'Add or update an item', w: true },
    { g: 'Purchases & accounts', n: 'list_purchases', t: 'Purchases' }, { g: 'Purchases & accounts', n: 'list_expenses', t: 'Expenses' }, { g: 'Purchases & accounts', n: 'list_vouchers', t: 'Receipts, payments and journal' },
    { g: 'Purchases & accounts', n: 'payables', t: 'Outstanding payables' }, { g: 'Purchases & accounts', n: 'profit_summary', t: 'Income and spending by month' }, { g: 'Purchases & accounts', n: 'list_bank', t: 'Bank statement' },
    { g: 'Purchases & accounts', n: 'create_purchase', t: 'Enter a purchase bill', w: true }, { g: 'Purchases & accounts', n: 'create_expense', t: 'Enter an expense', w: true }, { g: 'Purchases & accounts', n: 'create_voucher', t: 'Record a receipt or a payment', w: true },
    { g: 'Stock', n: 'stock_in_hand', t: 'Stock in hand' }, { g: 'Stock', n: 'list_inventory', t: 'Adjustments, transfers, counts, recipes' }, { g: 'Stock', n: 'list_procurement', t: 'Requisitions, purchase orders, goods receipts' },
    // The records of a line of business, whole as the portal keeps them (the MCP server's module tools)
    { g: 'Your line of business', n: 'list_projects', t: 'Projects: work orders, developments, engagements' }, { g: 'Your line of business', n: 'list_manpower', t: 'Manpower roster, attendance, days worked' }, { g: 'Your line of business', n: 'list_hotel', t: 'Hotel: stays, folios, housekeeping' },
    { g: 'Your line of business', n: 'list_rentals', t: 'Rentals: tenancies, rent, banquets' }, { g: 'Your line of business', n: 'list_restaurant_orders', t: 'Restaurant orders and KOTs' },
    { g: 'HR & payroll', n: 'list_employees', t: 'Employees and their salary' }, { g: 'HR & payroll', n: 'list_attendance', t: 'Attendance, web clock, timesheets' }, { g: 'HR & payroll', n: 'list_payroll', t: 'Payroll and reimbursements' },
    // o: only for a key it is ticked for by name; "everything" does not include it (the server's optIn)
    { g: 'Users & roles', n: 'list_members', t: 'Users of the company and their roles', o: true }, { g: 'Users & roles', n: 'set_member_role', t: 'Add a user or change a role', w: true, o: true }, { g: 'Users & roles', n: 'remove_member', t: 'Remove a user', w: true, o: true }
  ];
  const AiAccess = {
    TOOLS: AI_TOOLS,
    // The tools a key gets: those its access allows, narrowed to the ones kept for it
    toolsOf(k) { return AI_TOOLS.filter(t => (!t.w || k.scope === 'write') && (Array.isArray(k.tools) ? k.tools.includes(t.n) : !t.o)); },
    accessText(k) { const all = AI_TOOLS.filter(t => !t.w || k.scope === 'write').length, n = this.toolsOf(k).length; return !Array.isArray(k.tools) ? 'Everything it allows' : n === all ? 'Everything, with users & roles' : n + ' of ' + all + ' tools'; },
    // The ticks of the dialog: every tool by group; a tool that saves is shut while the access is read only
    ticksHtml(k) {
      const groups = Array.from(new Set(AI_TOOLS.map(t => t.g))), on = (t) => Array.isArray(k.tools) ? k.tools.includes(t.n) : !t.o;
      return '<div class="field"><label>What this key may use <span class="tilehint"><button type="button" class="link small" id="akAll">All</button> · <button type="button" class="link small" id="akNone">None</button></span></label>' +
        groups.map(g => '<div class="small bold" style="margin:8px 0 2px">' + esc(g) + '</div><div class="grid2">' + AI_TOOLS.filter(t => t.g === g).map(t => '<label class="check"><input type="checkbox" class="akTool" value="' + t.n + '"' + (t.w ? ' data-w="1"' : '') + (t.o ? ' data-o="1"' : '') + (on(t) ? ' checked' : '') + '> ' + esc(t.t) + (t.w ? ' <span class="pill warn">saves</span>' : '') + '</label>').join('') + '</div>' +
          (g === 'Users & roles' ? '<div class="hint" style="margin-top:2px">Tick these only for the assistant of the owner or an admin: with them it can see who works in the company, add people and change or take away roles. <b>All</b> leaves them out.</div>' : '')).join('') +
        '<div class="hint">The assistant is shown only the tools ticked here, and the server refuses the rest. It can be changed later with Customize, without making a new key.</div></div>';
    },
    wireTicks(bg) {
      const scope = () => UI.val('akScope', bg), ticks = () => $$('.akTool', bg);
      const sync = () => ticks().forEach(c => { if (c.dataset.w) { c.disabled = scope() !== 'write'; c.closest('label').style.opacity = c.disabled ? '.5' : ''; } });
      $('#akScope', bg).addEventListener('change', () => { ticks().forEach(c => { if (c.dataset.w && !c.dataset.o && scope() === 'write') c.checked = true; if (c.dataset.w && scope() !== 'write') c.checked = false; }); sync(); }); sync();
      $('#akAll', bg).onclick = () => ticks().forEach(c => { if (!c.disabled && !c.dataset.o) c.checked = true; });
      $('#akNone', bg).onclick = () => ticks().forEach(c => { c.checked = false; });
    },
    // null when everything the access allows is ticked (nothing to narrow), else the names ticked
    // (a tool of Users & roles ticked: the names are always sent, since "everything" leaves those out)
    ticked(bg) { const scope = UI.val('akScope', bg), can = $$('.akTool', bg).filter(c => !c.dataset.w || scope === 'write'), on = can.filter(c => c.checked), usual = can.filter(c => !c.dataset.o); return usual.every(c => c.checked) && !on.some(c => c.dataset.o) ? null : on.map(c => c.value); },
    url() { return Sync.serverUrl().replace(/\/+$/, '') + '/functions/v1/mcp'; },
    // A server that has not been given the tools column yet (server/supabase/mcp.sql run before it) answers without it:
    // the keys then work as before, everything their access allows, and narrowing is refused with a note saying why
    // (the same for the company and the user of a key, mcp.sql of 7 Dec 2026: without them a key is the account's own, for nobody in particular)
    list() { const get = (cols) => Sub.withToken((token) => Supabase.http('GET', '/rest/v1/api_keys?select=' + cols + '&order=created_at.desc', undefined, token)); this.noUsers = false;
      return get('id,name,prefix,scope,tools,company_id,member,created_at,last_used_at').catch(e => { if (e && e.status === 401) throw e; this.noUsers = true; return get('id,name,prefix,scope,tools,created_at,last_used_at'); }).catch(e => { if (e && e.status === 401) throw e; this.noTools = true; return get('id,name,prefix,scope,created_at,last_used_at'); }); },
    make(name, scope, tools, company, member) { const a = { name_in: name, scope_in: scope }; if (tools) a.tools_in = tools; if (company) a.company_in = company; if (member) a.member_in = member; return Sub.withToken((token) => Supabase.http('POST', '/rest/v1/rpc/create_api_key', a, token)); },
    // The company whose books a new key opens: the one that is open. '' = the login's own books; null = a company of
    // somebody else, where only its owner makes keys
    company() { if (!Store.cid) return ''; return global.Companies && Companies.role() === 'owner' ? Store.cid : null; },
    companyName() { const c = global.Companies && Companies.current(); return (c && c.name) || Store.company().name || 'this company'; },
    // The users a key can be made for: the members of the company that is open (none on a server without companies)
    async users() { try { const l = await Companies.rpc('list_members', { cid: Store.cid || Companies.myUid() }); return (Array.isArray(l) ? l : []).filter(m => !m.invited && (m.name || m.phone || m.email)).map(m => ({ label: (m.name || m.phone || m.email) + ' (' + String(m.role || 'member').replace(/^./, c => c.toUpperCase()) + ')' })); } catch (e) { return []; } },
    NEEDS_USERS: 'A key for a user, or for the books of a further company, needs the newer AI access set-up on the server (server/supabase/mcp.sql run again in the SQL Editor).',
    update(id, scope, tools) { return Sub.withToken((token) => Supabase.http('POST', '/rest/v1/rpc/update_api_key', { id_in: id, scope_in: scope, tools_in: tools }, token)); },
    NEEDS_SQL: 'Choosing the tools of a key needs the newer AI access set-up on the server (server/supabase/mcp.sql run again in the SQL Editor). Until then a key gets everything its access allows.',
    revoke(id) { return Sub.withToken((token) => Supabase.http('DELETE', '/rest/v1/api_keys?id=eq.' + encodeURIComponent(id), undefined, token)); },
    when(t) { const d = new Date(t); return isNaN(d) ? '' : U.pad(d.getDate()) + '/' + U.pad(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + U.pad(d.getHours()) + ':' + U.pad(d.getMinutes()); },
    copy(text, what) { try { navigator.clipboard.writeText(text).then(() => UI.toast(what + ' copied'), () => UI.toast('Select the text and copy it')); } catch (e) { UI.toast('Select the text and copy it'); } },
    // The assistant last chosen on this device
    chosen() { let id = ''; try { id = localStorage.getItem('blitzbook.connector') || ''; } catch (e) { id = ''; } return CONNECTORS.some(c => c.id === id) ? id : CONNECTORS[0].id; },
    choose(id) { try { localStorage.setItem('blitzbook.connector', id); } catch (e) { /* kept for this page only */ } },
    /* The assistants as a row of buttons with the steps of the one chosen under it. pre keeps the ids of two guides
       on screen at once apart (the screen, and the dialog that shows a new key); key = the key to put into what is
       copied, none = the placeholder YOUR_API_KEY. */
    guide(pre, key) {
      const url = this.url(), a = { url, key: key || 'YOUR_API_KEY', withKey: url + '?key=' + (key || 'YOUR_API_KEY') }, on = this.chosen(), c = CONNECTORS.find(x => x.id === on);
      return '<div class="contabs" role="tablist">' + CONNECTORS.map(x => '<button type="button" role="tab" data-con="' + x.id + '" class="' + (x.id === on ? 'sel' : '') + '" aria-selected="' + (x.id === on) + '"><b>' + esc(x.name) + '</b><span>' + esc(x.by) + '</span></button>').join('') + '</div>' +
        '<div class="conbody"><ol class="consteps">' + c.steps(a).map(t => '<li>' + esc(t) + '</li>').join('') + '</ol>' +
        c.snippets(a).map((sn, i) => '<div class="consnip"><div class="lb"><span>' + esc(sn[0]) + '</span><button type="button" class="btn sm outline" data-concopy="' + pre + i + '">Copy</button></div><pre id="' + pre + i + '">' + esc(sn[1]) + '</pre></div>').join('') +
        (key ? '' : '<div class="hint">YOUR_API_KEY stands for a key of yours: make one below and this guide is shown again with the key filled in.</div>') + '</div>';
    },
    wireGuide(box, pre, key) {
      box.innerHTML = this.guide(pre, key);
      $$('[data-con]', box).forEach(b => b.onclick = () => { this.choose(b.dataset.con); this.wireGuide(box, pre, key); });
      $$('[data-concopy]', box).forEach(b => b.onclick = () => this.copy($('#' + b.dataset.concopy, box).textContent, 'Text'));
    },
    async screen() {
      const here = () => App.current && App.current.route === 'ai' && !!$('#aiKeys');
      const root = App.view(App.header('AI Access') +
        '<div class="card white"><div class="hd">Connect an AI assistant</div><div class="bd"><p>Let an AI assistant work with your books: ChatGPT, Claude, Gemini, Copilot, Cursor or any other tool that connects to MCP servers. Ask it for this month\'s sales, who still owes you money, what is in stock or how a project stands, or have it enter an invoice, a purchase, an expense or a receipt for you. One API key made here works with every assistant.</p><p><b>A key for each user.</b> Make a key for each person who will use an assistant, and tick what that person\'s assistant may see and do: sales only for one, everything for another, HR and payroll for nobody. The key opens the books of <b>' + esc(this.companyName()) + '</b>.</p>' +
        UI.field('MCP server address', '<input id="aiUrl" readonly value="' + esc(this.url()) + '">', { hint: 'The same address for every assistant and every key; the key decides whose books are opened and what may be done with them.' }) +
        '<div class="btnrow"><button class="btn outline" id="aiCopyUrl">Copy address</button><button class="btn green" id="aiNew">' + icon('plus') + ' New API key</button></div></div></div>' +
        '<div class="card white"><div class="hd">Connectors: set up your assistant</div><div class="bd" id="aiGuide"></div></div>' +
        '<div class="card white"><div class="hd">API keys</div><div class="bd" id="aiKeys"><div class="hint">Loading…</div></div></div>');
      App.wireBack(root);
      this.wireGuide($('#aiGuide'), 'cg', '');
      $('#aiCopyUrl').onclick = () => this.copy(this.url(), 'Address');
      $('#aiNew').onclick = () => this.create();
      if (!Sub.paymentsAvailable()) { $('#aiNew').disabled = true; $('#aiKeys').innerHTML = '<div class="empty">AI access works on books kept in your BlitzBook account. This browser is not signed in to the server right now (Export / Import shows whether the books are synced).</div>'; return; }
      let keys;
      try { keys = await this.list(); }
      catch (e) { if (here()) { $('#aiNew').disabled = true; $('#aiKeys').innerHTML = '<div class="empty">' + esc(e.status === 404 ? 'AI access is not set up on the server yet.' : 'The keys could not be loaded: ' + (e.message || 'no connection') + '.') + '</div>'; } return; }
      if (!here()) return;
      keys = Array.isArray(keys) ? keys : [];
      // The keys of the company that is open; its owner makes them
      const co = this.company(), all = keys.length;
      if (co === null) { $('#aiNew').disabled = true; $('#aiKeys').innerHTML = '<div class="empty">Only the owner of ' + esc(this.companyName()) + ' makes AI keys for its books. Ask the owner for a key made for you.</div>'; return; }
      keys = keys.filter(k => (k.company_id || '') === co || (!co && k.company_id === Companies.myUid()));
      $('#aiKeys').innerHTML = keys.length ? '<div class="tablewrap"><table class="list cards"><thead><tr><th>Name</th><th>User</th><th>Key</th><th>Access</th><th>May use</th><th>Made</th><th>Last used</th><th></th></tr></thead><tbody>' + keys.map(k =>
        '<tr><td data-l="Name"><b>' + esc(k.name) + '</b></td><td data-l="User">' + (k.member ? esc(k.member) : '<span class="muted">Not a particular user</span>') + '</td><td data-l="Key"><code>' + esc(k.prefix) + '…</code></td><td data-l="Access"><span class="pill ' + (k.scope === 'write' ? 'warn' : 'ok') + '" style="white-space:nowrap">' + (k.scope === 'write' ? 'Read &amp; write' : 'Read only') + '</span></td><td data-l="May use" title="' + esc(this.toolsOf(k).map(t => t.t).join(', ') || 'Nothing') + '">' + esc(this.accessText(k)) + '</td><td data-l="Made">' + esc(this.when(k.created_at)) + '</td><td data-l="Last used">' + esc(k.last_used_at ? this.when(k.last_used_at) : 'Never') + '</td>' +
        '<td class="actions"><div class="ibtns">' + UI.ibtn('gear', 'Customize what this key may do', 'data-custom="' + esc(k.id) + '"') + UI.ibtn('trash', 'Revoke', 'data-revoke="' + esc(k.id) + '"', 'danger') + '</div></td></tr>').join('') + '</tbody></table></div>' +
        '<div class="hint">A key is shown only once, when it is made. Make a key for each assistant, named after it, so one can be revoked without the others. Customize (the gear) changes what a key may see and do at any time.</div>'
        : '<div class="empty">No API keys for ' + esc(this.companyName()) + ' yet. Make one to connect an assistant.' + (all ? ' Your keys for other companies are listed when that company is open.' : '') + '</div>';
      $$('[data-custom]', root).forEach(b => b.onclick = () => this.customize(keys.find(x => x.id === b.dataset.custom)));
      $$('[data-revoke]', root).forEach(b => b.onclick = () => { const k = keys.find(x => x.id === b.dataset.revoke); UI.confirm('Revoke API Key', 'Revoke "' + k.name + '" (' + k.prefix + '…)? Any assistant using this key loses access to your books at once.', async () => {
        try { await this.revoke(k.id); UI.toast('Key revoked'); } catch (e) { UI.toast(e.message || 'The key could not be revoked', 6000); }
        if (App.current && App.current.route === 'ai') this.screen();
      }, 'Revoke'); });
    },
    async create() {
      const c = CONNECTORS.find(x => x.id === this.chosen()), co = this.company();
      if (co === null) { UI.toast('Only the owner of this company makes AI keys for its books', 5000); return; }
      if (co && this.noUsers) { UI.alert('New API Key', this.NEEDS_USERS); return; }
      const users = this.noUsers ? [] : await this.users();
      UI.modal({ title: 'New API Key',
        body: UI.field('Name', UI.input('akName', c.id === 'other' ? '' : c.name, { placeholder: 'e.g. ChatGPT on the office laptop', attrs: ' maxlength="60"' }), { hint: 'The assistant, or where and by whom the key is used, to tell your keys apart later.' }) +
          // Whose assistant it is: the key is handed to that user, with the ticks below as what it may see and do
          (users.length ? UI.field('For user', UI.select('akUser', [['', 'Not a particular user']].concat(users.map(u => [u.label, u.label])), ''), { hint: 'The member of ' + this.companyName() + ' this key is for. Tick below what that user\'s assistant may see and do, then give the key to that user. The key opens the books of ' + this.companyName() + '.' }) : '') +
          UI.field('Access', UI.select('akScope', [['read', 'Read only - look at the books'], ['write', 'Read & write - also enter invoices, purchases, expenses, receipts, payments, contacts and items']], 'read'), { hint: 'Choose read only unless the assistant has to enter things for you. An invoice saved by an assistant counts like any other invoice.' }) + this.ticksHtml({ scope: 'read', tools: null }),
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Make key', cls: 'green', onClick: async (bg) => {
          let r; const tools = this.ticked(bg);
          if (tools && !tools.length) { UI.toast('Tick at least one thing the key may use'); return false; }
          if (tools && this.noTools) { UI.toast(this.NEEDS_SQL, 9000); return false; }
          const member = $('#akUser', bg) ? UI.val('akUser', bg) : '';
          try { r = await this.make(UI.val('akName', bg).trim() || (member ? member.replace(/\s*\([^)]*\)$/, '') : ''), UI.val('akScope', bg), tools, co, member); }
          catch (e) { UI.toast(e.status === 404 ? (tools ? this.NEEDS_SQL : 'AI access is not set up on the server yet') : e.message || 'The key could not be made', 9000); return false; }
          if (!r || !r.key) { UI.toast((r && r.error) || 'The key could not be made', 6000); return false; }
          this.show(r);
          return true;
        } }] });
      this.wireTicks($('#dialogs').lastElementChild);
    },
    // What a key already made may see and do: its access and its tools, changed in place (the key itself stays the same)
    customize(k) {
      if (!k) return;
      if (this.noTools) return UI.alert('Customize access', this.NEEDS_SQL);
      const bg = UI.modal({ title: 'Access of "' + k.name + '"', wide: true,
        body: '<p class="hint" style="margin-top:0">' + (k.member ? 'Made for <b>' + esc(k.member) + '</b>. ' : '') + 'What the assistant holding this key (<code>' + esc(k.prefix) + '…</code>) may see and do in your books. A change holds from its next request.</p>' +
          UI.field('Access', UI.select('akScope', [['read', 'Read only - look at the books'], ['write', 'Read & write - also enter invoices, purchases, expenses, receipts, payments, contacts and items']], k.scope === 'write' ? 'write' : 'read')) + this.ticksHtml(k),
        buttons: [{ label: 'Cancel', cls: 'outline' }, { label: 'Save', cls: 'green', onClick: async (bg) => {
          const tools = this.ticked(bg);
          if (tools && !tools.length) { UI.toast('Tick at least one thing the key may use, or revoke the key'); return false; }
          let r;
          try { r = await this.update(k.id, UI.val('akScope', bg), tools); }
          catch (e) { UI.toast(e.status === 404 ? this.NEEDS_SQL : e.message || 'The access could not be changed', 9000); return false; }
          if (!r || r.error) { UI.toast((r && r.error) || 'The access could not be changed', 6000); return false; }
          UI.toast('Access of ' + k.name + ' saved', 3000, 'ok');
          if (App.current && App.current.route === 'ai') this.screen();
          return true;
        } }] });
      this.wireTicks(bg);
    },
    // The one time the key itself is on screen: the key, the address, and the steps for the assistant chosen with
    // the key already in what is copied. The same key and address serve every assistant.
    show(k) {
      const url = this.url();
      const box = (id, text, rows) => '<textarea id="' + id + '" readonly rows="' + rows + '" style="min-height:0;font-family:monospace;font-size:12.5px;word-break:break-all">' + esc(text) + '</textarea>';
      const bg = UI.modal({ title: 'API Key: ' + k.name, wide: true, cancelable: false, focus: false,
        body: '<p><b>Copy the key now.</b> It is not shown again; if it is lost, revoke it and make a new one. Anyone who has it can ' + (k.scope === 'write' ? 'read and add to' : 'read') + ' your books, so treat it like a password.</p>' +
          UI.field('API key (' + (k.scope === 'write' ? 'read & write' : 'read only') + ')', box('akKey', k.key, 2)) + '<div class="btnrow"><button class="btn sm" data-copy="akKey">Copy key</button></div>' +
          UI.field('MCP server address', box('akUrl', url, 2), { hint: 'In your assistant add BlitzBook as a custom connector / MCP server: this address, with the header "Authorization: Bearer <key>" when the assistant asks for headers or a token.' }) + '<div class="btnrow"><button class="btn sm outline" data-copy="akUrl">Copy address</button></div>' +
          UI.field('Address with the key', box('akAny', url + '?key=' + k.key, 3), { hint: 'For an assistant that only takes a URL and no headers: this address carries the key, so no login is needed.' }) + '<div class="btnrow"><button class="btn sm outline" data-copy="akAny">Copy address with key</button></div>' +
          '<div class="field"><label>Set up your assistant with this key</label><div id="akGuide"></div></div>',
        buttons: [{ label: 'I have copied the key', cls: 'green', onClick: () => { if (App.current && App.current.route === 'ai') this.screen(); } }] });
      $$('[data-copy]', bg).forEach(b => b.onclick = () => this.copy($('#' + b.dataset.copy, bg).value, b.textContent.replace(/^Copy /, '').replace(/^./, c => c.toUpperCase())));
      this.wireGuide($('#akGuide', bg), 'kg', k.key);
    }
  };
  App.routes.ai = () => AiAccess.screen();

  /* The column headings of a list (Date, No, Type, Party / Account ...) sort it: a click sorts by that column, the
     next click the other way. A column of dates (dd/mm/yyyy) sorts by date, one of amounts by amount, the rest by
     text with the numbers in it in order (INV-9 before INV-10). A total line at the foot stays at the foot. Left
     alone: statements and grids (stmt, bank, attendance), headings without text, and lists whose rows come in pairs. */
  const TableSort = {
    SKIP: '.stmt, .bank, .alloc, .review, .mgmap, .attgrid, .tsgrid, #taTable',
    // The rows that sort, or null when the body has lines of another shape between them
    rows(table) {
      const n = table.tHead.rows[0].cells.length, all = Array.from(table.tBodies[0] ? table.tBodies[0].rows : []);
      let i = 0; while (i < all.length && all[i].cells.length === n && !all[i].classList.contains('total')) i++;
      return all.slice(i).every(r => r.cells.length !== n || r.classList.contains('total')) ? all.slice(0, i) : null;
    },
    mark(root) {
      $$('table.list', root).forEach(t => {
        if (t.dataset.sorts || !t.tHead || !t.tHead.rows.length || t.tHead.rows.length > 1 || t.matches(this.SKIP)) return;
        const rows = this.rows(t); if (!rows || rows.length < 2) return;
        t.dataset.sorts = '1';
        Array.from(t.tHead.rows[0].cells).forEach(th => { if (th.textContent.trim() && !th.querySelector('input, select, button') && !th.dataset.dh && th.colSpan === 1) { th.classList.add('sortable'); th.title = th.title || 'Sort by ' + th.textContent.trim(); } });
      });
    },
    value(td) {
      const s = (td ? td.textContent : '').replace(/\s+/g, ' ').trim();
      if (!s || s === '-' || s === '—') return null;
      const d = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})\b/.exec(s); if (d) return { d: +d[3] * 10000 + +d[2] * 100 + +d[1] };
      const m = s.replace(/[₹$,\s]|Rs\.?|INR|AED/gi, '').replace(/(Dr|Cr)$/i, ''); if (/^[-+]?\d*\.?\d+%?$/.test(m)) return { n: parseFloat(m) * (/Cr$/i.test(s) ? -1 : 1) };
      return { t: s };
    },
    sort(th) {
      const t = th.closest('table'), rows = this.rows(t); if (!rows) return;
      const col = th.cellIndex, dir = th.classList.contains('asc') ? -1 : 1;
      const vals = rows.map((r, i) => [r, this.value(r.cells[col]), i]), kinds = new Set(vals.filter(v => v[1]).map(v => Object.keys(v[1])[0]));
      const kind = kinds.size === 1 ? Array.from(kinds)[0] : 't';
      const key = (v) => kind === 't' ? (v.t !== undefined ? v.t : String(v.d !== undefined ? v.d : v.n)) : v[kind];
      vals.sort((a, b) => {
        if (!a[1] || !b[1]) return a[1] ? -1 : b[1] ? 1 : a[2] - b[2];   // the empty ones last, either way
        const x = key(a[1]), y = key(b[1]);
        return (kind === 't' ? String(x).localeCompare(String(y), undefined, { numeric: true, sensitivity: 'base' }) : x - y) * dir || a[2] - b[2];
      });
      const body = t.tBodies[0], foot = rows.length ? rows[rows.length - 1].nextSibling : null;
      vals.forEach(v => body.insertBefore(v[0], foot));
      $$('th.sortable', t).forEach(h => h.classList.remove('asc', 'desc')); th.classList.add(dir === 1 ? 'asc' : 'desc');
    },
    init() {
      let queued = false;
      new MutationObserver(() => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; this.mark(document); }); }).observe(document.body, { childList: true, subtree: true });
      document.addEventListener('click', e => { if (e.target.closest && e.target.closest('.colgrip')) return; const th = e.target.closest && e.target.closest('table.list th.sortable'); if (th) this.sort(th); });
      this.mark(document);
    }
  };
  if (document.body) TableSort.init(); else document.addEventListener('DOMContentLoaded', () => TableSort.init());

  /* The width of a list's columns is the user's to set. Every column heading has a grip at its right edge: dragging it
     makes that column wider or narrower (the table then keeps the widths given and scrolls sideways when they add up
     to more than the screen); a double click on a grip gives the table back its automatic widths. The widths are
     remembered on this device for that list (the screen and its headings), so it opens the same way the next time.
     Left alone: a list shown as cards on a phone (it has no columns), and headings that span several columns. */
  const TableCols = {
    KEY: 'blitzbook.colw', MIN: 40,
    saved() { try { const m = JSON.parse(localStorage.getItem(this.KEY) || '{}'); return m && typeof m === 'object' ? m : {}; } catch (e) { return {}; } },
    keep(id, widths) { const m = this.saved(); if (widths) m[id] = widths; else delete m[id]; try { localStorage.setItem(this.KEY, JSON.stringify(m)); } catch (e) { /* storage blocked: the widths last until the screen is drawn again */ } },
    heads(t) { return Array.from(t.tHead.rows[0].cells); },
    // No columns to size while the list is shown as cards
    flat(t) { return getComputedStyle(t.tHead).display === 'none'; },
    clear(t) { t.classList.remove('sized'); t.style.tableLayout = ''; t.style.width = ''; this.heads(t).forEach(th => { th.style.width = ''; }); },
    apply(t, widths) {
      const ths = this.heads(t);
      if (!Array.isArray(widths) || widths.length !== ths.length || this.flat(t)) { this.clear(t); return false; }
      t.classList.add('sized'); t.style.tableLayout = 'fixed'; t.style.width = widths.reduce((s, w) => s + w, 0) + 'px';
      ths.forEach((th, i) => { th.style.width = widths[i] + 'px'; });
      return true;
    },
    mark(root) {
      $$('table.list', root).forEach(t => {
        if (t.dataset.cols || !t.tHead || t.tHead.rows.length !== 1) return;
        const ths = this.heads(t); if (ths.length < 2 || ths.some(th => th.colSpan !== 1)) return;
        t.dataset.cols = '1';
        // The same list is known by its screen and its headings, read before the grips go in
        t.dataset.colid = (App.current ? App.current.route + (App.current.params && App.current.params.tab ? '/' + App.current.params.tab : '') : '') + (t.id ? '#' + t.id : '') + '|' + ths.map(th => (th.firstChild && th.firstChild.nodeType === 3 ? th.firstChild.textContent : th.textContent).trim()).join('|');
        ths.forEach(th => { const g = document.createElement('span'); g.className = 'colgrip'; g.title = 'Drag to make this column wider or narrower; double-click for the automatic widths'; th.appendChild(g); });
        const w = this.saved()[t.dataset.colid]; if (w) this.apply(t, w);
      });
    },
    init() {
      let queued = false;
      new MutationObserver(() => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; this.mark(document); }); }).observe(document.body, { childList: true, subtree: true });
      document.addEventListener('pointerdown', e => {
        const g = e.target.closest && e.target.closest('.colgrip'); if (!g || (e.button != null && e.button > 0)) return;
        const th = g.parentNode, t = th.closest('table'), ths = this.heads(t), at = ths.indexOf(th);
        // The widths as they stand on screen become the widths kept; the grip then moves its own column only
        const widths = ths.map(x => Math.round(x.getBoundingClientRect().width)), x0 = e.clientX, w0 = widths[at];
        e.preventDefault(); e.stopPropagation(); try { g.setPointerCapture(e.pointerId); } catch (err) { /* not captured: the moves still reach the grip while it is under the pointer */ }
        g.classList.add('on'); document.body.classList.add('colsizing');
        const move = (ev) => { widths[at] = Math.max(this.MIN, Math.round(w0 + ev.clientX - x0)); this.apply(t, widths); };
        const up = () => { g.removeEventListener('pointermove', move); g.removeEventListener('pointerup', up); g.removeEventListener('pointercancel', up); g.classList.remove('on'); document.body.classList.remove('colsizing'); if (widths[at] !== w0) this.keep(t.dataset.colid, widths); };
        g.addEventListener('pointermove', move); g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up);
      });
      document.addEventListener('dblclick', e => { const g = e.target.closest && e.target.closest('.colgrip'); if (!g) return; const t = g.closest('table'); this.clear(t); this.keep(t.dataset.colid, null); UI.toast('Automatic column widths'); });
      // Turning the phone, or a window made narrow or wide: cards have no columns, a table gets its widths back
      let again = null; global.addEventListener('resize', () => { clearTimeout(again); again = setTimeout(() => { const m = this.saved(); $$('table.list[data-cols]').forEach(t => { const w = m[t.dataset.colid]; if (w) this.apply(t, w); }); }, 150); });
      this.mark(document);
    }
  };
  if (document.body) TableCols.init(); else document.addEventListener('DOMContentLoaded', () => TableCols.init());

  global.App = App; global.UI = UI; global.Auth = Auth; global.$ = $; global.$$ = $$; global.Company = Company; global.Subscription = Subscription; global.GetApp = GetApp; global.icon = icon; global.Theme = Theme; global.TableCols = TableCols; global.Tip = Tip; global.AiAccess = AiAccess; global.Pop = Pop; global.RowMenu = RowMenu; global.Brand = Brand; global.Mfa = Mfa;
})(window);
