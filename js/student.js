/* BlitzBook web portal - what the student login page of one training company adds of its own.

   https://blitzbook.co.in/cadurganjaliclasses is the login page of the students of CA Durganjali Classes (Brand in
   js/app.js draws the company on it). This file changes that page and no other: Login and Register stand side by side, and it adds a Courses button above
   the form that opens the courses of the institute, and a link to its app on Google Play, the app on the App Store and the code for an iPhone, and its phone number and websites at the foot of the login box. Nothing else
   of the portal knows of it: the page is drawn again whenever the form changes (login, register, forgot password),
   so the additions are put back by watching for the login box, and they are not there at any other address. */
(function (global) {
  'use strict';
  const SITE = 'cadurganjaliclasses';
  const COURSES = 'https://www.cadurganjali.in/courses';
  const PLAY = 'https://play.google.com/store/apps/details?id=co.bolton.ydour&pcampaignid=web_share';
  const APPSTORE = 'https://apps.apple.com/in/app/myinstitute/id1472483563';
  const IOS_APP = 'MyInstitute', IOS_ORG = 'uogqzg';   // on an iPhone the institute is opened in this app with this code
  const PHONE = '9014644586';
  const LINKS = [['www.cadurganjali.in', 'https://www.cadurganjali.in'], ['www.cadurganjali.com', 'https://www.cadurganjali.com']];
  const CSS = '.cdc-top { margin-bottom: 20px; padding-bottom: 16px; border-bottom: 1px solid var(--border, #e2e8f0); text-align: center; }' +
    '.cdc-extra { margin-top: 18px; padding-top: 2px; border-top: 1px solid var(--border, #e2e8f0); text-align: center; }' +
    '.cdc-courses { display: flex; align-items: center; justify-content: center; gap: 10px; width: 100%; padding: 13px 16px; border-radius: 14px; text-decoration: none; font-weight: 700; font-size: 15px; letter-spacing: .2px; color: #fff !important; background: linear-gradient(135deg, #f59e0b, #ea580c 55%, #db2777); box-shadow: 0 8px 20px rgba(234, 88, 12, .28); transition: transform .15s ease, box-shadow .15s ease, filter .15s ease; }' +
    '.cdc-courses:hover, .cdc-courses:focus-visible { transform: translateY(-2px); box-shadow: 0 12px 26px rgba(234, 88, 12, .36); filter: brightness(1.05); outline: none; }' +
    '.cdc-courses:active { transform: translateY(0); }' +
    '.cdc-courses svg { width: 20px; height: 20px; flex: none; }' +
    '.cdc-courses .go { margin-left: 2px; transition: transform .15s ease; }' +
    '.cdc-courses:hover .go { transform: translateX(4px); }' +
    '.cdc-pair { display: flex; align-items: stretch; gap: 10px; margin-top: 6px; }' +
    '.cdc-pair > .btn { flex: 1 1 0; width: auto; min-width: 0; margin: 0; padding: 8px 10px; white-space: normal; line-height: 1.25; text-align: center; }' +
    '.auth .box > .cdc-hide { display: none; }' +
    '.cdc-stores { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; margin-top: 14px; }' +
    '.cdc-ios a { color: inherit; text-decoration: none; } .cdc-ios a:hover b { text-decoration: underline; }' +
    '.cdc-play { display: inline-flex; align-items: center; gap: 10px; padding: 8px 18px 8px 14px; border-radius: 12px; background: #0f172a; color: #fff !important; text-decoration: none; text-align: left; box-shadow: 0 6px 16px rgba(15, 23, 42, .25); transition: transform .15s ease, box-shadow .15s ease; }' +
    '.cdc-play:hover, .cdc-play:focus-visible { transform: translateY(-2px); box-shadow: 0 10px 22px rgba(15, 23, 42, .32); outline: none; }' +
    '.cdc-play svg { width: 24px; height: 24px; flex: none; }' +
    '.cdc-play span { display: flex; flex-direction: column; font-weight: 700; font-size: 15px; line-height: 1.15; }' +
    '.cdc-play small { font-weight: 500; font-size: 10.5px; letter-spacing: .3px; opacity: .8; }' +
    '.cdc-ios { margin-top: 12px; font-size: 13px; line-height: 1.7; color: var(--label, #64748b); }' +
    '.cdc-ios b { color: var(--text, #0f172a); }' +
    '.cdc-ios code { font-family: ui-monospace, Consolas, monospace; font-size: 13.5px; font-weight: 700; letter-spacing: .6px; padding: 2px 8px; border-radius: 7px; background: var(--tint, #eef2ff); color: var(--brand, #4f46e5); user-select: all; }' +
    '.cdc-foot { margin-top: 14px; font-size: 13px; line-height: 1.7; color: var(--label, #64748b); }' +
    '.cdc-foot a { color: var(--brand, #4f46e5); font-weight: 600; text-decoration: none; white-space: nowrap; }' +
    '.cdc-foot a:hover { text-decoration: underline; }' +
    '.cdc-foot .sep { margin: 0 8px; opacity: .5; }' +
    '.cdc-foot .tel { display: inline-flex; align-items: center; gap: 6px; }' +
    '.cdc-foot .tel svg { width: 14px; height: 14px; }' +
    '@media (prefers-reduced-motion: reduce) { .cdc-courses, .cdc-courses .go { transition: none; } }';
  const CAP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 10 12 5 2 10l10 5 10-5z"/><path d="M6 12v5c0 1 2.7 3 6 3s6-2 6-3v-5"/><path d="M22 10v6"/></svg>';
  const ARROW = '<svg class="go" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>';
  const GPLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#34a853" d="M3.6 2.3 13.2 12l-9.6 9.7c-.4-.3-.6-.7-.6-1.300V3.600c0-.600.200-1 .600-1.300z"/><path fill="#fbbc04" d="m16.5 15.300-3.300-3.300 3.300-3.300 4 2.300c.900.500.900 1.500 0 2l-4 2.300z"/><path fill="#ea4335" d="M3.600 21.700 13.200 12l3.300 3.300-11.300 6.500c-.600.300-1.200.300-1.600-.100z"/><path fill="#4285f4" d="M3.600 2.300c.400-.400 1-.400 1.600-.100l11.300 6.500-3.300 3.300L3.600 2.300z"/></svg>';
  const APPLE = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.37 12.78c-.02-2.3 1.88-3.4 1.96-3.46-1.07-1.56-2.73-1.77-3.32-1.8-1.41-.14-2.76.83-3.48.83-.72 0-1.83-.81-3.01-.79-1.55.02-2.98.9-3.78 2.29-1.61 2.79-.41 6.92 1.16 9.19.77 1.11 1.68 2.35 2.88 2.31 1.16-.05 1.59-.75 2.99-.75 1.4 0 1.79.75 3.01.72 1.24-.02 2.03-1.13 2.79-2.24.88-1.29 1.24-2.53 1.26-2.6-.03-.01-2.42-.93-2.46-3.7zM14.08 5.99c.64-.77 1.07-1.85.95-2.92-.92.04-2.03.61-2.69 1.38-.59.68-1.11 1.78-.97 2.83 1.02.08 2.07-.52 2.71-1.290z"/></svg>';
  const CALL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>';

  // The address of this page: the one name of the institute, however it was reached (/name, ?co=name, name.blitzbook.co.in)
  const here = () => { try { return typeof Brand !== 'undefined' && !!Brand.slug && Brand.slug() === SITE; } catch (e) { return false; } };

  const top = () => '<a class="cdc-courses" href="' + COURSES + '" target="_blank" rel="noopener" title="Open the courses of CA Durganjali Classes">' + CAP + '<span>Explore our Courses</span>' + ARROW + '</a>';
  const store = (href, title, mark, small, big) => '<a class="cdc-play" href="' + href.replace(/&/g, '&amp;') + '" target="_blank" rel="noopener" title="' + title + '">' + mark + '<span><small>' + small + '</small>' + big + '</span></a>';
  const foot = () => '<div class="cdc-stores">' + store(PLAY, 'The app of CA Durganjali Classes on Google Play', GPLAY, 'Get our app on', 'Google Play') +
    store(APPSTORE, IOS_APP + ' on the App Store, for iPhone and iPad', APPLE, 'Download on the', 'App Store') + '</div>' +
    '<div class="cdc-ios">On iPhone: open the <a href="' + APPSTORE + '" target="_blank" rel="noopener"><b>' + IOS_APP + '</b></a> app and enter<br>Org code: <code>' + IOS_ORG + '</code></div>' +
    '<div class="cdc-foot"><a class="tel" href="tel:+91' + PHONE + '">' + CALL + PHONE + '</a><br>' +
    LINKS.map(l => '<a href="' + l[1] + '" target="_blank" rel="noopener">' + l[0] + '</a>').join('<span class="sep">|</span>') + '</div>';
  const make = (cls, inner) => { const el = document.createElement('div'); el.className = cls; el.innerHTML = inner; return el; };

  /* Puts the Courses button above the form (over its heading, under the note that names the company) and the phone
     and websites at the foot of the login box, when they are not there; takes them away anywhere else */
  function paint() {
    const box = document.querySelector('.auth .box'), up = document.querySelector('.cdc-top'), down = document.querySelector('.cdc-extra');
    if (!box || !here()) { if (up) up.remove(); if (down) down.remove(); return; }
    if (!document.getElementById('cdc-style')) { const st = document.createElement('style'); st.id = 'cdc-style'; st.textContent = CSS; document.head.appendChild(st); }
    const head = box.querySelector(':scope > .ghead');
    if (!(up && up.parentNode === box && (head ? up.nextElementSibling === head : box.firstElementChild === up))) {
      if (up) up.remove();
      box.insertBefore(make('cdc-top', top()), head || box.firstChild);
    }
    // Login and Register stand side by side: the two buttons of the login form in one row, without the line between them
    const go = box.querySelector(':scope > #lGo'), reg = box.querySelector(':scope > #lReg');
    if (go && reg) {
      const row = make('cdc-pair', '');
      box.insertBefore(row, go);
      row.appendChild(go); row.appendChild(reg);
      box.querySelectorAll(':scope > .divider').forEach(d => d.classList.add('cdc-hide'));
    }
    // The register button says Register alone (the portal names it again when it paints the company: it is set back then)
    const regBtn = box.querySelector('#lReg');
    if (regBtn && regBtn.textContent !== 'Register') regBtn.textContent = 'Register';
    // The heading of the login form is the name of the institute (the other forms keep theirs)
    if (head && head.textContent === 'Welcome back') head.textContent = 'CA Durganjali Classes';
    // ... and the line under it says Student Login (the portal writes 'Sign in to open your training' there for a company that trains)
    const tag = box.querySelector(':scope > .tag');
    if (tag && /^Sign in to open your (books|training)$/.test(tag.textContent)) tag.textContent = 'Student Login';
    // ... and the login button says whose login it is
    const goBtn = box.querySelector('#lGo');
    if (goBtn && goBtn.textContent === 'Login') goBtn.textContent = 'Student Login';
    if (!(down && down.parentNode === box && box.lastElementChild === down)) {
      if (down) down.remove();
      box.appendChild(make('cdc-extra', foot()));
    }
  }

  function start() {
    if (!here()) return;   // any other address: nothing is watched, nothing is added
    paint();
    let due = false;
    new MutationObserver(() => { if (due) return; due = true; requestAnimationFrame(() => { due = false; paint(); }); }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})(window);
