/* BlitzBook web portal - what the student login page of one training company adds of its own.

   https://srinidhieducare.blitzbook.co.in (and blitzbook.co.in/srinidhieducare) is the login page of the students of
   Srinidhi Educare, which was Training Practice until 2 Jan 2027 (Brand in
   js/app.js draws the company on it). This file changes that page and no other: Login and Register stand side by side,
   the heading is the name of the institute and the form says Student Login. Nothing else of the portal knows of it:
   the page is drawn again whenever the form changes (login, register, forgot password), so the changes are put back
   by watching for the login box, and they are not there at any other address. */
(function (global) {
  'use strict';
  const SITE = 'srinidhieducare', NAME = 'Srinidhi Educare';
  const CSS = '.cdc-pair { display: flex; align-items: stretch; gap: 10px; margin-top: 6px; }' +
    '.cdc-pair > .btn { flex: 1 1 0; width: auto; min-width: 0; margin: 0; padding: 8px 10px; white-space: normal; line-height: 1.25; text-align: center; }' +
    '.auth .box > .cdc-hide { display: none; }';

  // The address of this page: the one name of the institute, however it was reached (/name, ?co=name, name.blitzbook.co.in)
  const here = () => { try { return typeof Brand !== 'undefined' && !!Brand.slug && Brand.slug() === SITE; } catch (e) { return false; } };

  const make = (cls, inner) => { const el = document.createElement('div'); el.className = cls; el.innerHTML = inner; return el; };

  /* Changes the login box when it is the page of the institute; leaves any other page alone */
  function paint() {
    const box = document.querySelector('.auth .box');
    if (!box || !here()) return;
    if (!document.getElementById('cdc-style')) { const st = document.createElement('style'); st.id = 'cdc-style'; st.textContent = CSS; document.head.appendChild(st); }
    const head = box.querySelector(':scope > .ghead');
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
    if (head && head.textContent === 'Welcome back') head.textContent = NAME;
    // ... and the line under it says Student Login (the portal writes 'Sign in to open your training' there for a company that trains)
    const tag = box.querySelector(':scope > .tag');
    if (tag && /^Sign in to open your (books|training)$/.test(tag.textContent)) tag.textContent = 'Student Login';
    // ... and the login button says whose login it is
    const goBtn = box.querySelector('#lGo');
    if (goBtn && goBtn.textContent === 'Login') goBtn.textContent = 'Student Login';
  }

  function start() {
    if (!here()) return;   // any other address: nothing is watched, nothing is added
    paint();
    let due = false;
    new MutationObserver(() => { if (due) return; due = true; requestAnimationFrame(() => { due = false; paint(); }); }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})(window);
