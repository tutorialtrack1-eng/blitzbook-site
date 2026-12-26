/* BlitzBook web portal - keeps this browser and the Android app on the same books through the sync server
   (server/server.js). Nothing here decides what a record looks like: appformat.js turns every record into the
   app's row, this file only works out which rows changed here since the last round, sends them, and stores
   what changed elsewhere. It runs a few seconds after every save and every POLL_MS while the page is open and in use
   (less often once it goes quiet: QUIET below).

   Without a reachable server the portal simply works on its own, as before. */
(function (global) {
  'use strict';
  // Address of a sync server, if one is hosted (see server/README.md). Blank: the portal works on its own and
  // data moves between app and portal by backup file (Export / Import). When the portal is opened through
  // server/server.js on this machine or the local network, that server is used.
  const DEFAULT_SERVER_URL = 'https://cufdskrmhdenppoxfhnk.supabase.co';
  // Supabase project instead of the sync server (see server/supabase/README.md): the project URL goes in
  // DEFAULT_SERVER_URL (or is entered under Sync), the anon (publishable) key here or under Sync as well.
  const SUPABASE_ANON_KEY = 'sb_publishable_wXaFiPC-b7zNGAKCo_1eow_4hUJxJCD';
  // Relay to the project on a name the internet providers that block supabase.co leave alone (server/relay/README.md:
  // a Cloudflare Worker). Used only by a browser that cannot reach DEFAULT_SERVER_URL itself. Blank: no relay.
  const SUPABASE_RELAY_URL = '';
  const POLL_MS = 10000, PUSH_DELAY_MS = 1200, TIMEOUT_MS = 20000;
  /* How often the server is asked what changed elsewhere. Every request is a line in the server's logs and a call
     against its quota, and a page left open asked 8,640 times a day for nothing. So the asking slows down as the
     page goes quiet (nobody tapping or typing, nothing saved, nothing received): every POLL_MS for the first two
     minutes, then every 30 s, every minute after ten minutes and every five minutes after half an hour. A tap, a key,
     a save or a change received brings it straight back to POLL_MS, and the first tap after a quiet spell asks at
     once. The screens that are watched without being touched (LIVE: the kitchen board, the floor, the till) stay at
     POLL_MS. A hidden page does not ask at all; a save still goes up within PUSH_DELAY_MS. */
  const QUIET = [[120000, POLL_MS], [600000, 30000], [1800000, 60000], [Infinity, 300000]];
  const LIVE = ['rorder', 'kitchen', 'rbilling'];
  /* Records two devices may both change within one round, and that are merged when they did (a restaurant's orders:
     the steward adds dishes while the chef moves them on, restaurant.js merge). Every other record is taken whole. */
  const MERGED = (k) => String(k).indexOf('ord:') === 0;
  const URL_KEY = 'blitzbook.sync_url', SEEN_KEY = 'blitzbook.sync_seen', SB_KEY = 'blitzbook.supabase_key';

  // Order-independent text of a record, and a short fingerprint of it, to tell whether it changed
  function canon(v) {
    if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
    if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}';
    return JSON.stringify(v === undefined ? null : v);
  }
  function hash(v) {
    const str = canon(v); let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0; i < str.length; i++) { const ch = str.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36) + ':' + str.length.toString(36);
  }
  class SyncError extends Error { constructor(status, message) { super(message); this.status = status; } }

  const Sync = {
    status: 'off',          // off | idle | syncing | offline | auth
    lastError: '', user: null, online: null,
    running: false, again: false, timer: null, poll: null, pinged: null, visible: null,
    onStatus: null,         // () => void
    onApplied: null,        // (keys) => void, records changed by another device
    onAuthLost: null,       // (message) => void, the password no longer matches the account
    onRenumbered: null,     // ({old: new}) => void, invoices made here that took the next number (see round)

    // ---- server address
    serverUrl() {
      let u = '';
      try { u = localStorage.getItem(URL_KEY) || ''; } catch (e) { /* storage blocked */ }
      // Opened from a server on this machine or the local network (development): that server is the sync server
      const loc = global.location;
      const local = !!loc && /^https?:$/.test(loc.protocol) && /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(loc.hostname);
      if (!u && local) u = loc.origin;
      if (!u) u = DEFAULT_SERVER_URL;
      if (!u && loc && /^https?:$/.test(loc.protocol)) u = loc.origin;
      return u.replace(/\/+$/, '');
    },
    customUrl() { try { return localStorage.getItem(URL_KEY) || ''; } catch (e) { return ''; } },
    supabaseKey() { let k = ''; try { k = localStorage.getItem(SB_KEY) || ''; } catch (e) { /* storage blocked */ } return k || SUPABASE_ANON_KEY; },
    customSupabaseKey() { try { return localStorage.getItem(SB_KEY) || ''; } catch (e) { return ''; } },
    setSupabaseKey(k) { try { if (String(k || '').trim()) localStorage.setItem(SB_KEY, String(k).trim()); else localStorage.removeItem(SB_KEY); } catch (e) { /* storage blocked */ } this.pinged = null; this.online = null; },
    // True when the address is a Supabase project: requests then go to Supabase Auth and the books table
    isSupabase() { const u = this.serverUrl(); return !!global.Supabase && Supabase.looksLike(u) && !!this.supabaseKey(); },
    // The relay belongs to the hosted project only, never to a server or project entered under Sync
    relayUrl() { return this.serverUrl() === DEFAULT_SERVER_URL ? SUPABASE_RELAY_URL.replace(/\/+$/, '') : ''; },
    // Where the project's edge functions (invite, mail, cashfree) are asked: the relay once it is what answers
    apiBase() { return this.isSupabase() && Supabase.viaRelay && Supabase.relay ? Supabase.relay : this.serverUrl(); },
    seen() { try { return localStorage.getItem(SEEN_KEY) || ''; } catch (e) { return ''; } },
    setServerUrl(u) {
      u = String(u || '').trim().replace(/\/+$/, '').replace(/\/(rest|auth|storage|realtime)\/v1$/i, '');
      if (u && !/^https?:\/\//i.test(u)) u = 'http://' + u;
      try { if (u) localStorage.setItem(URL_KEY, u); else localStorage.removeItem(URL_KEY); } catch (e) { /* storage blocked */ }
      this.pinged = null; this.online = null;
    },

    async request(path, body) {
      const base = this.serverUrl();
      if (!base) throw new SyncError(0, 'No sync server is set');
      if (this.isSupabase()) {
        Supabase.configure(base, this.supabaseKey(), this.relayUrl());
        try { return await Supabase.call(path, body || {}); } catch (e) { throw new SyncError(e.status || 0, e.message); }
      }
      const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const t = ctl ? setTimeout(() => ctl.abort(), TIMEOUT_MS) : null;
      let res;
      try {
        res = await fetch(base + '/api/' + path, body === undefined ? { signal: ctl && ctl.signal } : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl && ctl.signal });
      } catch (e) { throw new SyncError(0, 'Cannot reach the sync server'); } finally { if (t) clearTimeout(t); }
      let json = null; try { json = await res.json(); } catch (e) { /* not ours */ }
      if (!res.ok) throw new SyncError(res.status, (json && json.error) || 'Sync server error ' + res.status);
      if (!json) throw new SyncError(0, 'That address is not a BlitzBook sync server');
      return json;
    },
    call(name, body) { return this.request(name, body || {}); },
    // Whether a BlitzBook server answers at the address. Asked once and remembered until the address changes.
    ready() {
      if (!this.pinged) this.pinged = this.request('ping').then(j => (this.online = j.app === 'BlitzBook'), () => (this.online = false));
      return this.pinged;
    },
    recheck() { this.pinged = null; return this.ready(); },

    // ---- per-user state: token, the server's data generation and revision, and a fingerprint of every
    // record as the server last had it
    state() { return Object.assign({ token: '', epoch: '', since: 0, last: 0, base: {}, subSince: 0 }, Store.get('sync', {})); },
    save(st) { Store.set('sync', st, true); },
    /* refresh: what renews the token of a login that passed the second step (two-step login, supabase.js); '' for a
       login by password alone. It is the account's, not a company's: every company of the account that is opened
       (each keeps a state, and a token, of its own) is signed in from it (link). */
    setToken(token, refresh) { const st = this.state(); st.token = st.was = token || ''; this.save(st); if (refresh !== undefined) this.keep(refresh ? { token: st.token, refresh } : null); },
    kept() { return (Store.account && Store.peek(Store.account, 'mfa', null)) || {}; },
    keep(v) { if (Store.account) Store.poke(Store.account, 'mfa', v); },

    start(user) {
      this.stop();
      this.user = user;
      Store.onChange = () => this.markDirty();
      if (typeof document !== 'undefined') {
        this.busyAt = Date.now(); this.roundAt = 0;
        // looked at twice in a POLL_MS: a round is run when the time since the last one has reached pollDelay()
        this.poll = setInterval(() => { if (!document.hidden && Date.now() - this.roundAt >= this.pollDelay() - 500) this.run(); }, POLL_MS / 2);
        this.visible = () => { if (!document.hidden) { this.busyAt = Date.now(); this.run(); } };
        document.addEventListener('visibilitychange', this.visible);
        // somebody is at the page: back to POLL_MS, and what changed during the quiet spell is fetched at once
        this.touched = () => { const now = Date.now(), wasQuiet = now - this.busyAt >= QUIET[0][0]; this.busyAt = now; if (wasQuiet && now - this.roundAt >= POLL_MS) this.run(); };
        ['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, this.touched, { capture: true, passive: true }));
      }
      return this.run();
    },
    stop() {
      clearTimeout(this.timer); clearInterval(this.poll); this.timer = this.poll = null;
      if (this.visible && typeof document !== 'undefined') document.removeEventListener('visibilitychange', this.visible);
      if (this.touched && typeof document !== 'undefined') ['pointerdown', 'keydown'].forEach(ev => document.removeEventListener(ev, this.touched, { capture: true }));
      Store.onChange = null; this.user = null; this.again = false; this.dirty = false;
      this.setStatus('off');
    },
    // The time to leave between two askings now (see QUIET above)
    pollDelay() {
      try { if (global.App && App.current && LIVE.includes(App.current.route)) return POLL_MS; } catch (e) { /* no screen yet */ }
      // something saved here has not reached the server yet (the round failed): it is tried again as often as ever
      if (this.dirty) return POLL_MS;
      const quiet = Date.now() - (this.busyAt || 0);
      return QUIET.find(q => quiet < q[0])[1];
    },
    markDirty() { if (!this.user) return; this.busyAt = Date.now(); this.dirty = true; clearTimeout(this.timer); this.timer = setTimeout(() => { this.timer = null; this.run(); }, PUSH_DELAY_MS); },
    // Nothing waits to be sent: no save since the last round that went through, no round under way or due
    settled() { return !!this.user && this.status === 'idle' && !this.dirty && !this.running && !this.timer; },
    setStatus(s, err) { this.status = s; this.lastError = err || ''; if (this.onStatus) this.onStatus(); },

    // Signs this browser's account in on the server, creating it there the first time
    /* A login that passed the second step (two-step login, supabase.js) is renewed with what the server gave for that,
       since the password alone no longer opens the books; when that is refused, or the account has to pass the second
       step and this browser never did, the person logs in again (the error says mfa). */
    async link(st) {
      const u = this.user;
      let r;
      const again = () => { st.token = ''; this.save(st); this.keep(null); const e = new SyncError(401, 'Log in again with your password and the code of your authenticator app'); e.mfa = true; return e; };
      const k = this.kept();
      if (k.refresh) {
        // The token another company of the account got a moment ago serves here too, while it has time left
        let left = 0; try { left = JSON.parse(atob(String(k.token).split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp * 1000 - Date.now(); } catch (e) { /* not a token */ }
        if (left > 60000 && k.token !== st.was) { st.token = st.was = k.token; this.save(st); return; }
        try { r = await this.call('refresh', { refresh: k.refresh }); }
        catch (e) { if (e.status !== 401) throw e; throw again(); }
        this.keep({ token: r.token, refresh: r.refresh || k.refresh });
        st.token = st.was = r.token; this.save(st);
        return;
      }
      try { r = await this.call('login', { identity: u.phone || u.email, pw: u.password }); }
      catch (e) {
        if (e.status !== 404) throw e;
        r = await this.call('register', { name: u.name, phone: u.phone, email: u.email, pw: u.password, createdAt: u.createdAt });
      }
      if (r.mfa) throw again();
      st.token = r.token; this.save(st);
    },
    // The books were refused: when that is because the account is now asked for the second step, the person logs in again
    async mfaAsked() {
      const st = this.state(); if (!this.isSupabase() || !st.token) return false;
      try { const r = await this.call('mfa_status', { token: st.token }); if (!r.required || r.aal2) return false; } catch (e) { return false; }
      st.token = ''; this.save(st); this.keep(null);
      return true;
    },

    // Runs rounds until there is nothing left to exchange. A save made while a round is under way, the first
    // meeting with the server and a merged subscription each ask for one more.
    async run() {
      if (!this.user) return false;
      if (this.running) { this.again = true; return false; }
      this.running = true; this.roundAt = Date.now();
      let ok = false;
      try { for (let i = 0; i < 5 && this.user; i++) { this.again = false; this.dirty = false; ok = await this.round(); if (!ok) this.dirty = true; if (!this.again) break; } }
      finally { this.running = false; }
      return ok;
    },

    // One round: send what changed here, receive what changed elsewhere
    async round() {
      const uid = Store.uid;
      try {
        const url = this.serverUrl();
        if (!(await this.ready())) {
          // A plain web host with no sync server behind it is not an error: the portal works on its own there.
          // An address that was set, or that has answered before, is a server that is down: keep trying.
          const known = !!url && (!!this.customUrl() || !!DEFAULT_SERVER_URL || this.seen() === url);
          this.setStatus(known ? 'offline' : 'off', known ? 'Cannot reach the sync server' : '');
          if (known) this.pinged = null;
          return false;
        }
        try { localStorage.setItem(SEEN_KEY, url); } catch (e) { /* storage blocked */ }
        if (Store.uid !== uid || !this.user) return false;
        this.setStatus('syncing');
        const st = this.state();
        // Once: everything is asked for again, so that the numbers the app gave its expenses and journal entries
        // (EXP-, JV-), which this portal did not keep before, are known here and a new number never repeats one
        if (!st.nos) { st.since = 0; st.nos = 1; }
        if (!st.token) await this.link(st);
        const snap = AppFormat.snapshot(), sent = {}, changes = [];
        /* An invoice's key is its number, and two devices that cannot see each other give the same next number to two
           different invoices. So an invoice made here that the server has never had from this browser goes up marked
           as new (n): the server adds it only where the number is free, and answers a clash with the invoice that holds
           the number otherwise. This browser then gives its own invoice the next free number (AppFormat.renumber),
           stores the other one under the number and sends its own up in the next round: both are kept. */
        const out = (k, d) => (k.indexOf('inv:') === 0 && d.uid && !(k in st.base) ? { k, d, n: 1 } : { k, d });
        // Another company's books: the subscription is the owner's and is never sent from here
        const cid = Store.cid || '', owner = cid && global.Companies ? Companies.ownerOf(cid) : '';
        // The first meeting with the server only listens: what is already there is taken in (so a party or item
        // entered on both sides becomes one record), and what is new here goes up in the next round
        if (st.epoch) {
          Object.keys(snap).forEach(k => { if (cid && k === 'sub') return; const h = hash(snap[k]); if (st.base[k] !== h) { changes.push(out(k, snap[k])); sent[k] = h; } });
          Object.keys(st.base).forEach(k => { if (!(k in snap) && k !== 'company' && k !== 'sub') { changes.push({ k, x: 1 }); sent[k] = null; } });
        }
        /* What comes in. A record edited here while the request was on its way is left alone: it goes up next round.
           A merged record (MERGED) that is here already is always merged with what came, edited here or not; when the
           merge holds more than the server's copy it is noted as changed, so the next round sends it up. */
        const take = (resp) => {
          if (!resp.changes.length) return [];
          const now = AppFormat.snapshot();
          const todo = resp.changes.filter(c => c.k === 'sub' || (MERGED(c.k) && !c.x && !!now[c.k]) || (now[c.k] ? hash(now[c.k]) : undefined) === st.base[c.k]);
          let got = [];
          Store.quiet = true;
          try { got = AppFormat.apply(todo, (key) => key in st.base); } finally { Store.quiet = false; }
          const after = AppFormat.snapshot();
          got.forEach(k => { if (after[k]) st.base[k] = hash(after[k]); else delete st.base[k]; });
          todo.forEach(c => { if (!MERGED(c.k) || c.x || !got.includes(c.k) || !after[c.k]) return; const theirs = hash(c.d); if (hash(after[c.k]) !== theirs) { st.base[c.k] = theirs; this.again = true; } });
          /* The company profile saved by the phone app comes without the invoice terms and the credit period, which the app
             does not keep: they stay as they are here (AppFormat) and go up again in the next round, from a login that
             may write the profile, so that every other device has them. */
          const co = todo.find(c => c.k === 'company' && !c.x && c.d);
          if (co && got.includes('company') && after.company && after.company.terms !== undefined && co.d.terms === undefined && (!global.Companies || Companies.mayWrite('company'))) { st.base.company = hash(co.d); this.again = true; }
          const sub = todo.find(c => c.k === 'sub' && !c.x);
          if (sub) st.base.sub = hash(AppFormat.row.sub(sub.d)); // what the server has; a merged result differs and is sent next
          return got;
        };
        const body = () => ({ token: st.token, epoch: st.epoch, since: st.since, changes, company: cid, owner, sub_since: st.subSince });
        let resp, early = [];
        /* Sending replaces the server's copy. So before a merged record goes up, what the server holds now is fetched
           and merged in: the copy sent then carries what somebody else saved since this device last looked. */
        if (st.epoch && changes.some(c => MERGED(c.k) && !c.x)) {
          changes.splice(0, changes.length);
          const pre = await this.call('sync', body());
          if (Store.uid !== uid || !this.user) return false;
          if (pre.reset) { st.epoch = ''; st.since = 0; st.base = {}; st.subSince = 0; this.save(st); this.again = true; return false; }
          early = take(pre); st.since = pre.rev; if (pre.sub_rev) st.subSince = pre.sub_rev;
          const snap2 = AppFormat.snapshot(); Object.keys(sent).forEach(k => delete sent[k]);
          Object.keys(snap2).forEach(k => { if (cid && k === 'sub') return; const h = hash(snap2[k]); if (st.base[k] !== h) { changes.push(out(k, snap2[k])); sent[k] = h; } });
          Object.keys(st.base).forEach(k => { if (!(k in snap2) && k !== 'company' && k !== 'sub') { changes.push({ k, x: 1 }); sent[k] = null; } });
        }
        try { resp = await this.call('sync', body()); }
        catch (e) {
          if (e.status !== 401) throw e;
          st.token = ''; this.save(st); await this.link(st); // signed out by a password change: try the password this browser has
          resp = await this.call('sync', body());
        }
        if (Store.uid !== uid || !this.user) return false;
        if (resp.reset) { st.epoch = ''; st.since = 0; st.base = {}; st.subSince = 0; this.save(st); this.again = true; return false; }
        // What the server did not take in this round (a clash stood in the way) is as unsent as before
        const held = new Set(resp.unsent || []);
        Object.keys(sent).forEach(k => { if (held.has(k)) return; if (sent[k] == null) delete st.base[k]; else st.base[k] = sent[k]; });
        let moved = {};
        const clashes = (resp.clash || []).filter(c => c && c.d && !(c.k in st.base));
        if (clashes.length) {
          const here = AppFormat.snapshot(), unsent = new Set(Object.keys(here).filter(k => hash(here[k]) !== st.base[k]));
          const used = Object.keys(st.base).concat((resp.changes || []).map(c => c.k)).filter(k => k.indexOf('inv:') === 0).map(k => k.slice(4));
          Store.quiet = true;
          try { moved = AppFormat.renumber(clashes, unsent, used); } finally { Store.quiet = false; }
          const after = AppFormat.snapshot();
          Object.keys(moved).forEach(no => { const k = 'inv:' + no; if (after[k]) st.base[k] = hash(after[k]); else delete st.base[k]; });
        }
        if (held.size) this.again = true; // the invoice goes up under its new number, and whatever waited behind it
        const applied = early.concat(take(resp).filter(k => !early.includes(k)));
        Object.keys(moved).forEach(no => { if (!applied.includes('inv:' + no)) applied.push('inv:' + no); });
        if (!st.epoch) this.again = true;
        st.epoch = resp.epoch; st.since = resp.rev; st.last = Date.now();
        if (resp.sub_rev) st.subSince = resp.sub_rev;
        this.save(st);
        this.setStatus('idle');
        if (applied.length) this.busyAt = Date.now();   // somebody is working elsewhere: more may follow
        if (applied.length && this.onApplied) this.onApplied(applied);
        if (Object.keys(moved).length && this.onRenumbered) this.onRenumbered(moved);
        return true;
      } catch (e) {
        if (e.status === 401) { this.setStatus('auth', e.mfa ? e.message : 'The password for this account was changed on another device'); if (this.onAuthLost) this.onAuthLost(this.lastError, !!e.mfa); }
        else if (e.status === 403 && this.user && await this.mfaAsked()) { const msg = 'This account now logs in with a code from an authenticator app as well. Log in again to set it up'; this.setStatus('auth', msg); if (this.onAuthLost) this.onAuthLost(msg, true); }
        else { if (!e.status) this.pinged = null; this.setStatus('offline', e.message || 'Sync failed'); }
        return false;
      }
    },

    statusText() {
      const st = this.user ? this.state() : { last: 0 };
      if (this.status === 'syncing') return 'Syncing…';
      if (this.status === 'idle') return 'Synced';
      if (this.status === 'offline') return st.last ? 'Offline' : 'Not connected';
      if (this.status === 'auth') return 'Sign in again';
      return 'This device only';
    },
    hash, canon, SyncError, POLL_MS
  };
  global.Sync = Sync;
})(typeof window !== 'undefined' ? window : globalThis);
