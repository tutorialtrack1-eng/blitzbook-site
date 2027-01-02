/* BlitzBook web portal - Supabase as the backend. Supabase (https://supabase.com, free tier is enough) gives the
   portal and the app a hosted account system and a database without running the Node sync server:
     - Supabase Auth keeps the accounts, sends the registration / password-reset OTP by email (and by SMS when an
       SMS provider is set up in the Supabase dashboard) and checks it;
     - one table, public.books, keeps every record of every account as the same keyed rows the sync server
       keeps (see server/supabase/schema.sql), guarded by row-level security so an account only sees its own.
   This file answers the same requests the sync server answers (ping, otp, register, login, exists, password,
   reset, sync), so nothing else in the portal cares which backend is in use. The "token" the rest of the
   portal keeps is the Supabase access token; when it expires the portal signs in again with the stored
   password hash, exactly as it does with the sync server.
   The identity used to log in may be the mobile number or the email: public.profiles maps one to the other.
   Passwords never reach Supabase as typed either: the SHA-256 hash the portal already makes is the password. */
(function (global) {
  'use strict';
  // An Indian mobile number as its ten digits, any other with its country code (+971501234567)
  const PHONE = /^[6-9][0-9]{9}$|^\+[1-9][0-9]{6,14}$/, EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  class SbError extends Error { constructor(status, message) { super(message); this.status = status; } }
  const norm = (s) => String(s == null ? '' : s).trim().toLowerCase();
  const maskPhone = (p) => p ? p.slice(0, p[0] === '+' ? 4 : 2) + 'XXXXXX' + p.slice(-2) : '';
  // The number as Supabase Auth takes it: the country code and the number, no +
  const e164 = (p) => String(p)[0] === '+' ? String(p).slice(1) : '91' + p;
  const maskEmail = (e) => { const i = e.indexOf('@'); return i > 0 ? e.slice(0, Math.min(2, i)) + '***' + e.slice(i) : ''; };
  // Order-independent text of a record, to tell a row we just pushed from one changed elsewhere
  function canon(v) {
    if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
    if (v && typeof v === 'object') return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}';
    return JSON.stringify(v === undefined ? null : v);
  }
  function jwtSub(token) { try { return JSON.parse(atob(String(token).split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).sub || ''; } catch (e) { return ''; } }

  const Supabase = {
    url: '', key: '',
    // Several Indian internet providers answer supabase.co with an address of their own, and a browser cannot pick
    // another DNS the way the app does. relay is the address of a relay on a name they do not block (server/relay);
    // it is tried when the project itself cannot be reached, and viaRelay remembers which of the two answered.
    relay: '', viaRelay: false,
    configure(url, key, relay) {
      this.url = String(url || '').trim().replace(/\/+$/, ''); this.key = String(key || '').trim();
      if (relay !== undefined) { this.relay = String(relay || '').trim().replace(/\/+$/, ''); if (!this.relay) this.viaRelay = false; }
    },
    base() { return this.viaRelay && this.relay ? this.relay : this.url; },
    enabled() { return !!this.url && !!this.key; },
    // Whether an address is a Supabase project rather than a BlitzBook sync server
    looksLike(url) { return /\.supabase\.(co|in)\b/i.test(String(url || '')); },

    async http(method, path, body, token, extraHeaders) {
      const headers = Object.assign({ apikey: this.key, 'Content-Type': 'application/json' }, token ? { Authorization: 'Bearer ' + token } : {}, extraHeaders || {});
      let res;
      const send = (base) => fetch(base + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
      try { res = await send(this.base()); }
      catch (e) {
        // No answer at all (not an error answer): the other way in, when there is one, and it is kept if it answers
        if (!this.relay || this.relay === this.url) throw new SbError(0, 'Cannot reach Supabase');
        const other = !this.viaRelay;
        try { res = await send(other ? this.relay : this.url); } catch (e2) { throw new SbError(0, 'Cannot reach Supabase'); }
        this.viaRelay = other;
      }
      const text = await res.text();
      let json = null; try { json = text ? JSON.parse(text) : null; } catch (e) { /* not JSON */ }
      if (!res.ok) {
        const msg = (json && (json.msg || json.message || json.error_description || json.error)) || ('Supabase error ' + res.status);
        throw new SbError(res.status, typeof msg === 'string' ? msg : JSON.stringify(msg));
      }
      return json;
    },
    rpc(name, args) { return this.http('POST', '/rest/v1/rpc/' + name, args || {}); },
    // {email, phone} of the account behind a mobile number or email, null when no account has it
    async loginOf(identity) { const id = norm(identity); if (!id) return null; const r = await this.rpc('identity_login', { identity: id }); return r && typeof r === 'object' ? r : null; },
    session(s) { return { token: s.access_token, refresh: s.refresh_token || '', user: this.publicUser(s.user) }; },
    publicUser(u) {
      const m = (u && u.user_metadata) || {};
      // student: a login a member made for a student (functions/student); the portal shows it the accounts and Training only
      return { student: m.student === true, name: m.name || '', phone: m.phone || (u && u.phone ? String(u.phone).replace(/^91/, '') : ''), email: (u && u.email) || '', createdAt: u && u.created_at ? Date.parse(u.created_at) || Date.now() : Date.now() };
    },
    async signIn(login, pw) {
      try { return await this.http('POST', '/auth/v1/token?grant_type=password', Object.assign(login.email ? { email: login.email } : { phone: e164(login.phone) }, { password: pw })); }
      catch (e) { if (e.status === 400) throw new SbError(401, 'Incorrect password'); throw e; }
    },

    // ------------------------------------------------------------ the sync server's requests
    async call(name, b) {
      b = b || {};
      switch (name) {
        case 'ping': { await this.http('GET', '/auth/v1/settings'); return { app: 'BlitzBook', ok: true, supabase: true, time: Date.now() }; }
        case 'exists': return { exists: !!(await this.loginOf(b.identity)) };
        case 'otp': return this.otp(b);
        case 'register': return this.register(b);
        case 'login': {
          const login = await this.loginOf(b.identity);
          if (!login) throw new SbError(404, 'No account with that mobile number or email');
          const s = await this.signIn(login, b.pw), out = this.session(s);
          const need = await this.mfaNeed(s);
          if (need) out.mfa = need;
          return out;
        }
        case 'refresh': {
          let s;
          try { s = await this.http('POST', '/auth/v1/token?grant_type=refresh_token', { refresh_token: String(b.refresh || '') }); }
          catch (e) { if (e.status >= 400 && e.status < 500) throw new SbError(401, 'Signed out'); throw e; }
          return this.session(s);
        }
        case 'mfa_status': return this.mfaStatus(b.token);
        case 'mfa_enrol': return this.mfaEnrol(b.token);
        case 'mfa_verify': return this.mfaVerify(b.token, b.factor, b.code);
        case 'mfa_off': return this.mfaOff(b.token);
        case 'password': {
          await this.http('PUT', '/auth/v1/user', { password: b.pw }, b.token);
          try { await this.http('POST', '/auth/v1/logout?scope=others', {}, b.token); } catch (e) { /* other devices sign out when their token expires */ }
          return { token: b.token };
        }
        case 'reset': {
          const login = await this.loginOf(b.identity);
          if (!login) throw new SbError(404, 'No account with that mobile number or email');
          const s = await this.verify(login.email ? { type: 'recovery', email: login.email, token: String(b.otp || '').trim() } : { type: 'sms', phone: e164(login.phone), token: String(b.otp || '').trim() });
          await this.http('PUT', '/auth/v1/user', { password: b.pw }, s.access_token);
          try { await this.http('POST', '/auth/v1/logout?scope=others', {}, s.access_token); } catch (e) { /* see above */ }
          return this.session(s);
        }
        case 'sync': return this.sync(b);
        default: throw new SbError(404, 'Unknown request');
      }
    },
    /* Two-step login (server/supabase/mfa.sql): after the password, a code from an authenticator app. The second step
       is Supabase Auth's own (TOTP): a factor is enrolled, its code is checked, and the token that comes back says aal2.
       Who has to is the server's to say (mfa_status); a server without mfa.sql asks nobody. */
    factorOf(user) { const f = ((user && user.factors) || []).find(x => x && x.factor_type === 'totp' && x.status === 'verified'); return f ? f.id : ''; },
    async mfaStatus(token) {
      let r = null;
      try { r = await this.http('POST', '/rest/v1/rpc/mfa_status', {}, token); } catch (e) { if (!e.status || e.status === 401 || e.status >= 500) throw e; /* no mfa.sql on this server */ }
      return r && typeof r === 'object' ? r : { required: false, enrolled: false, aal2: false };
    },
    // What a login with the password alone still has to do: null (nothing), {factor} (enter the code), {enrol: true} (set it up)
    async mfaNeed(s) {
      if (((s.user && s.user.user_metadata) || {}).student === true) return null;
      let factor = this.factorOf(s.user);
      if (factor) return { factor };
      let st;
      try { st = await this.mfaStatus(s.access_token); } catch (e) { return null; }
      if (!st.required) return null;
      if (st.enrolled) { try { factor = this.factorOf(await this.http('GET', '/auth/v1/user', undefined, s.access_token)); } catch (e) { /* asked again below */ } if (factor) return { factor }; }
      return { enrol: true };
    },
    // A new authenticator app for the account: {factor, qr (a picture, as a data: address), secret, uri}. Not in force until its code is checked.
    async mfaEnrol(token) {
      // What was begun and never finished is cleared first (an account holds ten at most)
      try { const u = await this.http('GET', '/auth/v1/user', undefined, token); for (const f of (u && u.factors) || []) if (f.status !== 'verified') { try { await this.http('DELETE', '/auth/v1/factors/' + f.id, undefined, token); } catch (e) { /* it lapses by itself */ } } } catch (e) { /* enrolling says what is wrong */ }
      const r = await this.http('POST', '/auth/v1/factors', { factor_type: 'totp', issuer: 'BlitzBook', friendly_name: 'BlitzBook ' + Date.now() }, token);
      const t = (r && r.totp) || {};
      return { factor: r.id, qr: t.qr_code || '', secret: t.secret || '', uri: t.uri || '' };
    },
    // The code of the authenticator app, checked: the session that passed the second step
    async mfaVerify(token, factor, code) {
      const wrong = (e) => { if (e.status >= 400 && e.status < 500 && e.status !== 429) throw new SbError(400, 'That code is not right. Enter the 6 digits the authenticator app shows now.'); throw e; };
      let c; try { c = await this.http('POST', '/auth/v1/factors/' + factor + '/challenge', {}, token); } catch (e) { if (e.status === 401) throw e; wrong(e); }
      try { return this.session(await this.http('POST', '/auth/v1/factors/' + factor + '/verify', { challenge_id: c.id, code: String(code || '').replace(/\D/g, '') }, token)); } catch (e) { wrong(e); }
    },
    // The account goes back to the password alone (a token that passed the second step is needed)
    async mfaOff(token) {
      const u = await this.http('GET', '/auth/v1/user', undefined, token);
      for (const f of (u && u.factors) || []) await this.http('DELETE', '/auth/v1/factors/' + f.id, undefined, token);
      return { ok: true };
    },
    async verify(body) {
      try { return await this.http('POST', '/auth/v1/verify', body); }
      catch (e) { if (e.status === 400 || e.status === 401 || e.status === 403 || e.status === 422) throw new SbError(400, 'Invalid or expired OTP. Check it, or ask for a new one.'); throw e; }
    },
    // Registration: the OTP goes to the email (or, with an SMS provider in the Supabase project, to the mobile
    // number when there is no email); a password reset OTP goes to the account's email
    // An OTP by email goes out through the project's mail account (info@blitzbook.co.in, Authentication > SMTP
    // Settings). When that account does not answer, Supabase gives up with 504: said in words, not as a number.
    async mailOtp(path, body) {
      try { return await this.http('POST', path, body); }
      catch (e) { if ([502, 504].includes(e.status) || /error sending/i.test(e.message || '')) throw new SbError(e.status, 'The OTP email could not be sent just now: the mail service (info@blitzbook.co.in) did not answer. Try again in a few minutes, or write to info@blitzbook.co.in.'); throw e; }
    },
    async otp(b) {
      if (String(b.purpose) === 'reset') {
        const login = await this.loginOf(b.identity);
        if (!login) throw new SbError(404, 'No account with that mobile number or email');
        if (login.email) { await this.mailOtp('/auth/v1/recover', { email: login.email }); return { sent: { sms: false, email: true }, to: { phone: '', email: maskEmail(login.email) }, expiresIn: 3600 }; }
        await this.http('POST', '/auth/v1/otp', { phone: e164(login.phone) });
        return { sent: { sms: true, email: false }, to: { phone: maskPhone(login.phone), email: '' }, expiresIn: 600 };
      }
      const phone = norm(b.phone), email = norm(b.email);
      if (phone && !PHONE.test(phone)) throw new SbError(400, 'Enter a valid mobile number: 10 digits in India, with + and the country code elsewhere');
      if (email && !EMAIL.test(email)) throw new SbError(400, 'Enter a valid email address');
      if ((phone && await this.loginOf(phone)) || (email && await this.loginOf(email))) throw new SbError(409, 'This mobile number or email is already registered');
      if (email) {
        await this.mailOtp('/auth/v1/otp', { email, create_user: true, data: { name: String(b.name || ''), phone } });
        // The address in full, not masked: the person typed it a moment ago, and a slip in it (the OTP then goes to an
        // address nobody has and comes back to info@ as undeliverable) can only be seen when it is shown whole
        return { sent: { sms: false, email: true }, to: { phone: '', email }, expiresIn: 3600 };
      }
      if (!phone) throw new SbError(400, 'A valid mobile number or email is required');
      try { await this.http('POST', '/auth/v1/otp', { phone: e164(phone), create_user: true, data: { name: String(b.name || '') } }); }
      catch (e) { throw new SbError(400, 'Enter an email address to receive the OTP' + (e.status ? ' (SMS is not set up: ' + e.message + ')' : '')); }
      return { sent: { sms: true, email: false }, to: { phone: maskPhone(phone), email: '' }, expiresIn: 600 };
    },
    async register(b) {
      const name = String(b.name || '').trim().slice(0, 120), phone = norm(b.phone), email = norm(b.email);
      if (b.otp === undefined) throw new SbError(400, 'Register this account with the OTP sent to it');
      if (!email && !phone) throw new SbError(400, 'A valid mobile number or email is required');
      const s = await this.verify(email ? { type: 'email', email, token: String(b.otp).trim() } : { type: 'sms', phone: e164(phone), token: String(b.otp).trim() });
      // An account whose profile was removed (Table Editor) is still a login in Supabase Auth: the OTP proves the
      // email, so it registers again here. Auth refuses a password equal to the one it has; the details still go in.
      let u;
      try { u = await this.http('PUT', '/auth/v1/user', { password: b.pw, data: { name, phone } }, s.access_token); }
      catch (e) { if (!/different from the old password/i.test(e.message || '')) throw e; u = await this.http('PUT', '/auth/v1/user', { data: { name, phone } }, s.access_token); }
      const row = { id: u.id, name, phone: phone || null, email: email || null };
      try { await this.http('POST', '/rest/v1/profiles', row, s.access_token, { Prefer: 'resolution=merge-duplicates,return=minimal' }); }
      catch (e) { if (e.status === 409) throw new SbError(409, 'This mobile number or email is already registered'); throw e; }
      s.user = Object.assign({}, s.user, u, { user_metadata: { name, phone } });
      return this.session(s);
    },

    // One sync round on the books table: push what changed here, then read everything newer than the last
    // revision seen, leaving out the rows we just pushed. Deleted records are rows whose d is null.
    // b.company names another company whose books are opened (companies.js): its id goes in the rows and in the
    // X-Company header the server's rules look at, and the owner's subscription record (b.owner) is read as
    // this company's "sub" whenever it changed since b.sub_since (answered as sub_rev).
    async sync(b) {
      const token = b.token, uid = jwtSub(token);
      if (!uid) throw new SbError(401, 'Signed out');
      const epoch = 'sb:' + this.url;
      if (b.epoch && b.epoch !== epoch) return { epoch, reset: true };
      const since = b.epoch ? Math.max(0, parseInt(b.since, 10) || 0) : 0;
      const cid = String(b.company || '') || uid, hdr = cid === uid ? {} : { 'X-Company': cid };
      const changes = Array.isArray(b.changes) ? b.changes : [], pushed = new Map();
      let clash = [], unsent = [];
      if (changes.length) {
        /* An invoice made here that the server has never had from this browser (sync.js marks it n) is only ever added,
           never written over what is there: the number may have been given to another invoice on another device while
           this one could not see the server. The row goes in only when the key is free (ignore-duplicates); when it is
           not, what is there is read: the same invoice (its uid) is sent the ordinary way, a deleted one is replaced,
           and any other is a clash, answered to sync.js with the invoice that holds the number. While a clash stands
           nothing else goes up in this round, so that a receipt or a note made against the invoice here never reaches
           the server under a number that is somebody else's invoice there. */
        const fresh = changes.filter(c => c.n && !c.x && c.d && typeof c.d === 'object'), inn = new Set();
        let hold = false;
        if (fresh.length) {
          try {
            for (let i = 0; i < fresh.length; i += 200) {
              const got = await this.http('POST', '/rest/v1/books?on_conflict=user_id,k&select=k', fresh.slice(i, i + 200).map(c => ({ user_id: cid, k: c.k, d: c.d })), token, Object.assign({ Prefer: 'resolution=ignore-duplicates,return=representation' }, hdr));
              (Array.isArray(got) ? got : []).forEach(r => inn.add(r.k));
            }
            const rest = fresh.filter(c => !inn.has(c.k)), there = new Map();
            for (let i = 0; i < rest.length; i += 40) {
              const list = rest.slice(i, i + 40).map(c => '"' + c.k.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"').join(',');
              const page = await this.http('GET', '/rest/v1/books?select=k,d&user_id=eq.' + cid + '&k=in.(' + encodeURIComponent(list) + ')', undefined, token, hdr) || [];
              page.forEach(r => there.set(r.k, r.d == null ? null : r.d));
            }
            for (const c of rest) {
              if (!there.has(c.k)) continue; // neither taken in nor there: it goes the ordinary way below
              const theirs = there.get(c.k);
              if (theirs == null) {
                // deleted there: the number is free again, and is taken only if it still is at this moment
                const got = await this.http('PATCH', '/rest/v1/books?user_id=eq.' + cid + '&k=eq.' + encodeURIComponent(c.k) + '&d=is.null&select=k', { d: c.d }, token, Object.assign({ Prefer: 'return=representation' }, hdr));
                if (Array.isArray(got) && got.length) inn.add(c.k); else hold = true;
                continue;
              }
              if (c.d.uid && c.d.uid === theirs.uid) continue; // this very invoice, sent before
              clash.push({ k: c.k, d: theirs });
            }
          } catch (e) {
            // A server that refuses the question itself (not the login, not the connection): the round goes on the
            // ordinary way, as it did before, rather than never sending the invoice at all
            if (!e.status || e.status < 400 || e.status === 401 || e.status >= 500) throw e;
            clash = []; hold = false;
          }
          fresh.forEach(c => { if (inn.has(c.k)) pushed.set(c.k, canon(c.d)); });
        }
        if (clash.length || hold) unsent = changes.filter(c => !inn.has(c.k)).map(c => c.k);
        else {
          const rows = changes.filter(c => !inn.has(c.k)).map(c => { const d = c.x ? null : c.d; pushed.set(c.k, canon(d)); return { user_id: cid, k: c.k, d }; });
          for (let i = 0; i < rows.length; i += 200) await this.http('POST', '/rest/v1/books?on_conflict=user_id,k', rows.slice(i, i + 200), token, Object.assign({ Prefer: 'resolution=merge-duplicates,return=minimal' }, hdr));
        }
      }
      const out = []; let rev = since;
      for (let from = since; ;) {
        const page = await this.http('GET', '/rest/v1/books?select=k,d,r&user_id=eq.' + cid + '&r=gt.' + from + '&order=r.asc&limit=1000', undefined, token, hdr) || [];
        page.forEach(r => {
          rev = Math.max(rev, r.r); from = r.r;
          if (pushed.has(r.k) && pushed.get(r.k) === canon(r.d)) return;
          if (r.d == null) { if (since > 0) out.push({ k: r.k, x: 1 }); } else out.push({ k: r.k, d: r.d });
        });
        if (page.length < 1000) break;
      }
      const res = { epoch, rev, changes: out };
      if (clash.length) res.clash = clash;
      if (unsent.length) res.unsent = unsent;
      if (cid !== uid) {
        const owner = String(b.owner || ''), subSince = Math.max(0, parseInt(b.sub_since, 10) || 0);
        if (owner) {
          const rows = await this.http('GET', '/rest/v1/books?select=d,r&user_id=eq.' + owner + '&k=eq.sub&r=gt.' + subSince + '&limit=1', undefined, token, hdr) || [];
          if (rows.length && rows[0].d) { res.changes = res.changes.filter(c => c.k !== 'sub').concat([{ k: 'sub', d: rows[0].d }]); res.sub_rev = rows[0].r; }
        }
      }
      return res;
    },
    SbError
  };
  global.Supabase = Supabase;
})(typeof window !== 'undefined' ? window : globalThis);
