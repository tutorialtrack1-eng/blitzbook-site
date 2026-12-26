/* BlitzBook web portal - the moving background of the login pages (Auth.frame in app.js puts a <canvas> behind the
   brand text and the form box and starts it).

   What is drawn, over the page's own dark gradient: a network of points joined by fine lines (the technical half), a
   row of candlesticks with a price line drifting along the foot, and currency and tax signs rising slowly (the
   finance half). The pointer plays with all of it: a soft light follows it, the points near it are drawn towards it
   and joined to it, a crosshair with a figure reads the chart under it, the signs near it light up, and a click sends
   out a ring. Nothing here takes a click away from the page: the canvas has no pointer events of its own, the
   pointer is listened for on the page.

   With "reduce motion" on (and in the tests) one still frame is drawn. The drawing stops when the canvas leaves the
   page, and waits while the tab is hidden. */
(function (global) {
  'use strict';
  const SIGNS = ['₹', '$', '%', 'AED', 'GST', 'VAT', 'AI', '☁', 'AI', '☁', '∑', '{ }', '0 1', 'P&L', 'ITC', '€', 'Dr', 'Cr', '18%'];
  const rnd = (a, b) => a + Math.random() * (b - a);
  let run = 0;

  function start(canvas) {
    if (!canvas || !canvas.getContext) return;
    const id = ++run, host = canvas.parentElement, ctx = canvas.getContext('2d');
    const still = !!(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
    let W = 0, H = 0, dpr = 1, nodes = [], signs = [], candles = [], rings = [], price = 100, t0 = performance.now(), scroll = 0;
    const mouse = { x: -9999, y: -9999, on: false, glow: 0 };
    const CW = 22; // the width a candle takes, with its gap

    function candle() { const open = price, move = rnd(-19, 20) + (100 - price) * .06; price = Math.max(42, Math.min(168, price + move)); return { o: open, c: price, h: Math.max(open, price) + rnd(2, 9), l: Math.min(open, price) - rnd(2, 9) }; }
    function size() {
      const r = host.getBoundingClientRect(); dpr = Math.min(2, global.devicePixelRatio || 1);
      W = Math.max(320, r.width); H = Math.max(320, r.height);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round(Math.min(110, Math.max(36, W * H / 17000)));
      while (nodes.length < n) nodes.push({ x: rnd(0, W), y: rnd(0, H), vx: rnd(-.22, .22), vy: rnd(-.22, .22), r: rnd(1.1, 2.6) });
      nodes.length = n;
      const k = Math.round(Math.min(22, Math.max(9, W / 80)));
      while (signs.length < k) signs.push({ x: rnd(0, W), y: rnd(0, H), v: rnd(.12, .38), s: SIGNS[Math.floor(Math.random() * SIGNS.length)], f: rnd(13, 26), a: rnd(.07, .2), lit: 0 });
      signs.length = k;
      const need = Math.ceil(W / CW) + 3;
      while (candles.length < need) candles.push(candle());
    }
    // The height of the chart on the page: a band along the foot
    const band = () => ({ top: H - Math.min(170, H * .2), bottom: H - 22 });
    const yOf = (v) => { const b = band(); return b.bottom - (v - 30) / 150 * (b.bottom - b.top); };

    function draw(now) {
      if (id !== run || !canvas.isConnected) return;
      const dt = Math.min(48, now - t0); t0 = now;
      ctx.clearRect(0, 0, W, H);
      mouse.glow += ((mouse.on ? 1 : 0) - mouse.glow) * .08;

      // the light under the pointer
      if (mouse.glow > .01) {
        const g = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, 260);
        g.addColorStop(0, 'rgba(103,232,249,' + (.20 * mouse.glow) + ')'); g.addColorStop(.5, 'rgba(129,140,248,' + (.08 * mouse.glow) + ')'); g.addColorStop(1, 'rgba(129,140,248,0)');
        ctx.fillStyle = g; ctx.fillRect(mouse.x - 260, mouse.y - 260, 520, 520);
      }

      // the candlesticks and the price line, drifting to the left
      if (!still) scroll += dt * .012;
      while (scroll >= CW) { scroll -= CW; candles.shift(); candles.push(candle()); }
      const b = band(), body = CW - 8;
      let near = -1;
      ctx.lineWidth = 1.2;
      candles.forEach((c, i) => {
        const x = i * CW - scroll, up = c.c >= c.o, hot = mouse.on && Math.abs(mouse.x - (x + body / 2)) < CW / 2 && mouse.y > b.top - 60;
        if (hot) near = i;
        const a = hot ? .95 : .34;
        ctx.strokeStyle = ctx.fillStyle = up ? 'rgba(52,211,153,' + a + ')' : 'rgba(251,113,133,' + a + ')';
        ctx.beginPath(); ctx.moveTo(x + body / 2, yOf(c.h)); ctx.lineTo(x + body / 2, yOf(c.l)); ctx.stroke();
        const y1 = yOf(Math.max(c.o, c.c)), y2 = yOf(Math.min(c.o, c.c));
        ctx.fillRect(x, y1, body, Math.max(2, y2 - y1));
      });
      ctx.beginPath();
      candles.forEach((c, i) => { const x = i * CW - scroll + body / 2, y = yOf((c.o + c.c) / 2) - 26; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
      ctx.strokeStyle = 'rgba(103,232,249,.55)'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.lineTo(W + CW, b.bottom + 26); ctx.lineTo(-CW, b.bottom + 26); ctx.closePath();
      const fill = ctx.createLinearGradient(0, b.top - 30, 0, b.bottom + 26); fill.addColorStop(0, 'rgba(103,232,249,.13)'); fill.addColorStop(1, 'rgba(103,232,249,0)');
      ctx.fillStyle = fill; ctx.fill();
      // the crosshair and the figure of the candle under the pointer
      if (near >= 0) {
        const c = candles[near], x = near * CW - scroll + body / 2, y = yOf(c.c);
        ctx.setLineDash([4, 5]); ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x, b.top - 46); ctx.lineTo(x, b.bottom + 10); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); ctx.setLineDash([]);
        const label = (c.c >= c.o ? '▲ ' : '▼ ') + (c.c * 1245).toLocaleString('en-IN', { maximumFractionDigits: 0 }), up = c.c >= c.o;
        ctx.font = '600 12px "Plus Jakarta Sans", "Segoe UI", sans-serif';
        const w = ctx.measureText(label).width + 16, lx = Math.min(W - w - 8, Math.max(8, x + 10)), ly = Math.max(b.top - 70, y - 30);
        ctx.fillStyle = up ? 'rgba(6,95,70,.92)' : 'rgba(136,19,55,.92)'; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(lx, ly, w, 22, 7); else ctx.rect(lx, ly, w, 22); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.fillText(label, lx + 8, ly + 11.5);
      }

      // the signs, rising
      ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
      signs.forEach(s => {
        if (!still) { s.y -= s.v * dt * .06; if (s.y < -30) { s.y = H + 30; s.x = rnd(0, W); s.s = SIGNS[Math.floor(Math.random() * SIGNS.length)]; } }
        const d = Math.hypot(s.x - mouse.x, s.y - mouse.y), want = mouse.on && d < 150 ? 1 - d / 150 : 0;
        s.lit += (want - s.lit) * .12;
        ctx.font = '700 ' + (s.f * (1 + s.lit * .35)) + 'px "Plus Jakarta Sans", "Segoe UI", sans-serif';
        ctx.fillStyle = s.lit > .02 ? 'rgba(253,224,71,' + (s.a + s.lit * .75) + ')' : 'rgba(255,255,255,' + s.a + ')';
        ctx.fillText(s.s, s.x, s.y);
      });
      ctx.textAlign = 'start';

      // the network
      nodes.forEach(n => {
        if (!still) {
          n.x += n.vx * dt * .06; n.y += n.vy * dt * .06;
          if (mouse.on) { const dx = mouse.x - n.x, dy = mouse.y - n.y, d = Math.hypot(dx, dy); if (d < 190 && d > 1) { n.x += dx / d * (1 - d / 190) * .9; n.y += dy / d * (1 - d / 190) * .9; } }
          if (n.x < -20) n.x = W + 20; else if (n.x > W + 20) n.x = -20;
          if (n.y < -20) n.y = H + 20; else if (n.y > H + 20) n.y = -20;
        }
      });
      ctx.lineWidth = 1;
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) {
          const c = nodes[j], d = Math.hypot(a.x - c.x, a.y - c.y);
          if (d < 130) { ctx.strokeStyle = 'rgba(165,180,252,' + (.26 * (1 - d / 130)) + ')'; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(c.x, c.y); ctx.stroke(); }
        }
        const dm = Math.hypot(a.x - mouse.x, a.y - mouse.y), hot = mouse.on && dm < 190;
        if (hot) { ctx.strokeStyle = 'rgba(103,232,249,' + (.7 * (1 - dm / 190)) + ')'; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(mouse.x, mouse.y); ctx.stroke(); }
        ctx.fillStyle = hot ? 'rgba(103,232,249,.95)' : 'rgba(199,210,254,.6)';
        ctx.beginPath(); ctx.arc(a.x, a.y, a.r * (hot ? 1.6 : 1), 0, 6.283); ctx.fill();
      }

      // the rings of a click
      rings = rings.filter(r => r.a > .02);
      rings.forEach(r => { r.r += dt * .28; r.a *= .96; ctx.strokeStyle = 'rgba(103,232,249,' + r.a + ')'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, 6.283); ctx.stroke(); });

      if (!still) requestAnimationFrame(draw);
    }

    const at = (e) => { const r = canvas.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; mouse.on = true; if (still) requestAnimationFrame(draw); };
    host.addEventListener('pointermove', at);
    host.addEventListener('pointerleave', () => { mouse.on = false; if (still) requestAnimationFrame(draw); });
    host.addEventListener('pointerdown', (e) => { at(e); rings.push({ x: mouse.x, y: mouse.y, r: 6, a: .8 }); });
    let again = 0;
    const resized = () => { cancelAnimationFrame(again); again = requestAnimationFrame(() => { if (id !== run || !canvas.isConnected) { global.removeEventListener('resize', resized); return; } size(); if (still) draw(performance.now()); }); };
    global.addEventListener('resize', resized);
    if (global.ResizeObserver) new ResizeObserver(resized).observe(host);
    size();
    requestAnimationFrame(draw);
  }

  global.AuthBg = { start };
})(window);
