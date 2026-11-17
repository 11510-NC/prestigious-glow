/* Prestigious Glow: wipe-clean hero (prefix "wipe-"). Vanilla JS, no globals.
   1. On load the hero looks like a dusty pane of glass. A squeegee makes one sweep and wipes it clean,
      the text rises as the blade passes it, and a few four-point sparkles settle.
   2. Afterwards: a light sparkle trail behind the cursor and a soft glint on the banner card (mouse),
      or a slow glint across the card every few seconds (touch).
   Reduced motion: none of this runs and the hero is simply clean. */
(function () {
  'use strict';

  var win = window, doc = document, root = doc.documentElement;
  var raf = win.requestAnimationFrame ? win.requestAnimationFrame.bind(win) : null;
  var caf = win.cancelAnimationFrame ? win.cancelAnimationFrame.bind(win) : function () {};
  var motionQuery = win.matchMedia ? win.matchMedia('(prefers-reduced-motion: reduce)') : null;
  function reduced() { return !!(motionQuery && motionQuery.matches); }
  function clock() { return win.performance && performance.now ? performance.now() : Date.now(); }

  var SWEEP = 1500;            // ms the squeegee takes to cross the hero
  var MAX_WAIT = 1200;         // ms to wait for fonts and images before starting anyway
  var MIN_HOLD = 320;          // ms the dusty pane is shown before the sweep begins
  var HAZE = 'rgba(104, 118, 106, 0.36)';   // keep in step with .hero::before in wipe.css
  var BIG = 6000;
  var GOLDS = ['#c9a14a', '#d9b660', '#e6c878', '#ffffff'];

  var hero = null, wrap = null, img = null, art = null;
  var film = null, fctx = null, top = null, tctx = null, glass = null, band = null, spot = null;
  var W = 0, H = 0, dpr = 1;
  var parts = [];              // hero text blocks: { el, cx, cy, lit }
  var sparks = [];             // shared particle list (intro burst and cursor trail)
  var ended = false, introRaf = 0, hardStop = 0;

  /* ---------- small helpers ---------- */
  function markDone() {
    root.classList.add('wipe-done');
    root.classList.remove('wipe-live');
  }
  function makeRng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function warn(err) { if (win.console && console.warn) console.warn("wipe:", err); }
  function smooth(p) { return p * p * (3 - 2 * p); }
  function sweepEase(p) { var q = Math.pow(p, 1.55); return 1 - Math.pow(1 - q, 2.6); }   // confident start, long soft finish
  function backOut(p) { var c = 1.9, q = p - 1; return 1 + (c + 1) * q * q * q + c * q * q; }

  function measure() {
    var r = hero.getBoundingClientRect();
    W = Math.max(1, Math.round(r.width));
    H = Math.max(1, Math.round(r.height));
    dpr = Math.min(win.devicePixelRatio || 1, 2);
    return r;
  }
  function fit(canvas) {
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
  }
  function makeCanvas(cls) {
    var c = doc.createElement('canvas');
    c.className = cls;
    c.setAttribute('aria-hidden', 'true');
    fit(c);
    return c;
  }
  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  /* ---------- the dusty film (drawn once) ---------- */
  function paintFilm() {
    var c = fctx, rnd = makeRng(20261117), i, x, y, r;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.globalCompositeOperation = 'source-over';
    c.clearRect(0, 0, W, H);
    c.fillStyle = HAZE;
    c.fillRect(0, 0, W, H);

    // soft uneven patches, so the haze reads as a film and not a flat tint
    for (i = 0; i < 12; i++) {
      x = rnd() * W; y = rnd() * H; r = 110 + rnd() * 260;
      var g = c.createRadialGradient(x, y, 0, x, y, r);
      var tone = i % 2 ? '255,255,255' : '58,70,60';
      g.addColorStop(0, 'rgba(' + tone + ',' + (i % 2 ? 0.10 : 0.09) + ')');
      g.addColorStop(1, 'rgba(' + tone + ',0)');
      c.fillStyle = g;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    }

    // a couple of faint dried streaks, with one small run
    c.lineCap = 'round';
    var thin = Math.max(0.5, Math.min(1, W / 1000));     // slimmer streaks on narrow screens
    var streaks = [
      [W * 0.06, H * 0.20, W * 0.34, H * 0.05, W * 0.62, H * 0.24],
      [W * 0.30, H * 0.78, W * 0.58, H * 0.52, W * 0.97, H * 0.62],
      [W * 0.55, H * 0.10, W * 0.80, H * 0.30, W * 1.02, H * 0.20]
    ];
    streaks.forEach(function (s, n) {
      var widths = [46, 30, 18, 8];
      for (var k = 0; k < widths.length; k++) {
        c.strokeStyle = 'rgba(255,255,255,' + (0.035 + k * 0.012) + ')';
        c.lineWidth = widths[k] * (n === 1 ? 1.15 : 0.85) * thin;
        c.beginPath(); c.moveTo(s[0], s[1]); c.quadraticCurveTo(s[2], s[3], s[4], s[5]); c.stroke();
      }
    });
    c.strokeStyle = 'rgba(255,255,255,0.10)';
    c.lineWidth = 2.2;
    c.beginPath(); c.moveTo(W * 0.345, H * 0.10); c.lineTo(W * 0.347, H * 0.10 + 46); c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.14)';
    c.beginPath(); c.arc(W * 0.347, H * 0.10 + 49, 2.6, 0, 6.2832); c.fill();

    // fine dust: mostly dark specks, some light ones
    var count = Math.max(320, Math.min(1500, Math.round(W * H / 620)));
    for (i = 0; i < count; i++) {
      x = rnd() * W; y = rnd() * H;
      r = 0.35 + Math.pow(rnd(), 2.4) * 1.5;
      c.fillStyle = rnd() < 0.72
        ? 'rgba(46,58,49,' + (0.14 + rnd() * 0.30).toFixed(2) + ')'
        : 'rgba(255,255,255,' + (0.30 + rnd() * 0.40).toFixed(2) + ')';
      c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.fill();
    }
    // a few hair-fine fibres
    c.lineWidth = 0.7;
    for (i = 0; i < Math.round(8 + 8 * thin); i++) {
      x = rnd() * W; y = rnd() * H;
      var a = rnd() * 6.2832, len = 6 + rnd() * 12;
      c.strokeStyle = 'rgba(52,64,55,' + (0.14 + rnd() * 0.14).toFixed(2) + ')';
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + Math.cos(a + 0.6) * len * 0.6, y + Math.sin(a + 0.6) * len * 0.6,
        x + Math.cos(a) * len, y + Math.sin(a) * len);
      c.stroke();
    }
  }

  /* ---------- four-point sparkles (brand motif) ---------- */
  function addSpark(x, y, r, life, delay, vx, vy, cap) {
    var s = null, i;
    for (i = 0; i < sparks.length; i++) { if (!sparks[i].on) { s = sparks[i]; break; } }
    if (!s) {
      if (sparks.length >= cap) return;
      s = {}; sparks.push(s);
    }
    s.on = true; s.x = x; s.y = y; s.r = r; s.life = life; s.age = 0; s.delay = delay || 0;
    s.vx = vx || 0; s.vy = vy || 0;
    s.rot = Math.random() * 1.5; s.vr = (Math.random() - 0.5) * 1.6;
    s.col = GOLDS[(Math.random() * GOLDS.length) | 0];
  }
  // Advances and draws every live sparkle. Returns how many are still alive.
  function drawSparks(ctx, dt) {
    var live = 0, sec = dt / 1000;
    for (var i = 0; i < sparks.length; i++) {
      var s = sparks[i];
      if (!s.on) continue;
      live++;
      if (s.delay > 0) { s.delay -= dt; continue; }
      s.age += dt;
      if (s.age >= s.life) { s.on = false; continue; }
      s.x += s.vx * sec; s.y += s.vy * sec; s.rot += s.vr * sec;
      s.vx *= 0.94; s.vy = s.vy * 0.94 - 0.35;                 // ease to a stop, with the lightest lift
      var k = s.age / s.life;
      var size = k < 0.28 ? backOut(k / 0.28) : 1 - smooth((k - 0.28) / 0.72) * 0.7;
      var alpha = k < 0.55 ? 1 : 1 - (k - 0.55) / 0.45;
      var r = s.r * size;
      if (r <= 0.2) continue;
      var c = Math.cos(s.rot) * dpr, n = Math.sin(s.rot) * dpr;
      ctx.setTransform(c, n, -n, c, s.x * dpr, s.y * dpr);
      ctx.globalAlpha = alpha * 0.95;
      ctx.fillStyle = s.col;
      starPath(ctx, r);
      ctx.fill();
      if (s.col !== '#ffffff') {                               // bright heart
        ctx.globalAlpha = alpha * 0.85;
        ctx.fillStyle = '#fffaf0';
        starPath(ctx, r * 0.42);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    return live;
  }
  function starPath(ctx, r) {
    var k = r * 0.17;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(k, -k, r, 0);
    ctx.quadraticCurveTo(k, k, 0, r);
    ctx.quadraticCurveTo(-k, k, -r, 0);
    ctx.quadraticCurveTo(-k, -k, 0, -r);
    ctx.closePath();
  }

  /* ---------- the squeegee, in its own frame: +x is the way it travels, y runs along the blade ---------- */
  function drawSqueegee(ctx, half, scale, grads) {
    var hl = grads.handleLen;
    // rubber blade and brass channel, with one soft shadow
    ctx.shadowColor = 'rgba(11, 61, 30, 0.30)';
    ctx.shadowBlur = 18 * dpr;
    ctx.shadowOffsetX = 5 * dpr; ctx.shadowOffsetY = 9 * dpr;
    ctx.fillStyle = '#0b3d1e';
    ctx.fillRect(-3 * scale, -half, 5 * scale, half * 2);
    ctx.fillStyle = grads.channel;
    roundRect(ctx, 2 * scale, -half - 4, 10 * scale, half * 2 + 8, 3 * scale);
    ctx.fill();
    // neck
    ctx.fillStyle = grads.neck;
    ctx.beginPath();
    ctx.moveTo(11 * scale, -34 * scale);
    ctx.quadraticCurveTo(22 * scale, -14 * scale, 40 * scale, -10 * scale);
    ctx.lineTo(40 * scale, 10 * scale);
    ctx.quadraticCurveTo(22 * scale, 14 * scale, 11 * scale, 34 * scale);
    ctx.closePath();
    ctx.fill();
    // handle
    ctx.fillStyle = grads.handle;
    roundRect(ctx, 36 * scale, -10 * scale, hl, 20 * scale, 10 * scale);
    ctx.fill();
    ctx.shadowColor = 'rgba(0,0,0,0)'; ctx.shadowBlur = 0; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
    // details: channel highlight, gold collars, handle shine
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillRect(4.2 * scale, -half, 1.6 * scale, half * 2);
    ctx.fillStyle = grads.collar;
    roundRect(ctx, 37 * scale, -11 * scale, 9 * scale, 22 * scale, 3 * scale);
    ctx.fill();
    roundRect(ctx, 36 * scale + hl - 16 * scale, -11 * scale, 6 * scale, 22 * scale, 3 * scale);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    roundRect(ctx, 52 * scale, -6 * scale, Math.max(4, hl - 78 * scale), 3.4 * scale, 1.7 * scale);
    ctx.fill();
  }

  /* ---------- hero text: light each block as the blade passes it ---------- */
  function lightAll() {
    parts.forEach(function (p) {
      if (!p.lit) { p.lit = true; p.el.classList.add('wipe-lit'); }
    });
  }
  function tidyText() {
    parts.forEach(function (p) { p.el.classList.remove('wipe-lit'); });
  }

  /* ---------- the banner card's sheet of glass ---------- */
  function ensureGlass() {
    if (glass || !art || !img) return;
    glass = doc.createElement('span');
    glass.className = 'wipe-glass';
    glass.setAttribute('aria-hidden', 'true');
    var w = parseFloat(img.getAttribute('width')), h = parseFloat(img.getAttribute('height'));
    if (w > 0 && h > 0) glass.style.aspectRatio = w + ' / ' + h;
    band = doc.createElement('span'); band.className = 'wipe-band';
    spot = doc.createElement('span'); spot.className = 'wipe-spot';
    glass.appendChild(band); glass.appendChild(spot);
    band.addEventListener('animationend', function () { band.classList.remove('wipe-sweeping'); });
    art.appendChild(glass);
  }
  function sweepCard(ms) {
    if (!band || reduced() || band.classList.contains('wipe-sweeping')) return;
    band.style.setProperty('--wipe-sweep-time', ms + 'ms');
    band.classList.add('wipe-sweeping');
  }

  /* =========================================================
     1. The opening wipe
     ========================================================= */
  function intro() {
    hero.setAttribute('data-wipe', 'intro');
    // growth.js may already have started its own entrance: this sequence replaces it.
    Array.prototype.forEach.call(hero.querySelectorAll('.growth-enter'), function (el) {
      el.classList.remove('growth-enter');
      el.style.animationDelay = '';
    });

    measure();
    film = makeCanvas('wipe-film');
    fctx = film.getContext('2d');
    top = makeCanvas('wipe-top');
    tctx = top.getContext('2d');
    paintFilm();
    hero.insertBefore(film, wrap || null);
    hero.appendChild(top);
    ensureGlass();
    root.classList.add('wipe-live');
    var shownAt = clock();

    var fontsReady = !(doc.fonts && doc.fonts.ready && doc.fonts.ready.then);
    var pageReady = doc.readyState === 'complete';
    var started = false, waitTimer = 0;
    function maybeStart(force) {
      if (started || ended) return;
      if (!force && !(fontsReady && pageReady)) return;
      started = true;
      clearTimeout(waitTimer);
      var hold = Math.max(0, MIN_HOLD - (clock() - shownAt));
      setTimeout(function () { if (!ended) raf(function () { raf(begin); }); }, hold);
    }
    if (!fontsReady) doc.fonts.ready.then(function () { fontsReady = true; maybeStart(false); }, function () { fontsReady = true; maybeStart(false); });
    if (!pageReady) win.addEventListener('load', function () { pageReady = true; maybeStart(false); });
    waitTimer = setTimeout(function () { maybeStart(true); }, MAX_WAIT);
    maybeStart(false);

    // If the tab is hidden or the window changes size mid-wipe, land on the clean state straight away.
    doc.addEventListener('visibilitychange', onIntroInterrupt);
    win.addEventListener('resize', onIntroResize);
    hardStop = setTimeout(finish, MAX_WAIT + MIN_HOLD + SWEEP + 2600);
  }
  function onIntroInterrupt() { if (doc.hidden) finish(); }
  function onIntroResize() { if (introWidth && Math.abs(root.clientWidth - introWidth) > 2) finish(); }
  var introWidth = 0;

  function begin() {
    if (ended) return;
    try { runSweep(); } catch (err) { warn(err); finish(); }
  }

  function runSweep() {
    // ---- one layout read, then only canvas drawing and class changes ----
    var oldW = W, oldH = H;
    var hr = measure();
    introWidth = root.clientWidth;
    if (W !== oldW || H !== oldH) { fit(film); fit(top); paintFilm(); }   // fonts changed the hero height
    fctx.setTransform(1, 0, 0, 1, 0, 0);
    fctx.globalCompositeOperation = 'destination-out';
    fctx.fillStyle = '#000';

    var card = null;
    if (img) {
      var ir = img.getBoundingClientRect();
      if (ir.width > 0 && ir.height > 0) card = { x: ir.left - hr.left, y: ir.top - hr.top, w: ir.width, h: ir.height };
    }
    parts.forEach(function (p) {
      var r = p.el.getBoundingClientRect();
      p.cx = r.left - hr.left + Math.min(r.width, 420) / 2;
      p.cy = r.top - hr.top + r.height / 2;
    });

    // ---- path: across on wide screens, top to bottom on tall ones ----
    var vertical = W < H * 1.25;
    var L = vertical ? H : W, span = vertical ? W : H;
    var ux = vertical ? 0 : 1, uy = vertical ? 1 : 0;
    var baseAng = vertical ? Math.PI / 2 : 0;
    var tiltA = vertical ? -0.13 : 0.21, tiltB = vertical ? -0.04 : 0.07;
    var scale = Math.max(0.78, Math.min(1.12, span / 560));
    var handleLen = Math.max(96, Math.min(170, span * 0.26));
    var pad = Math.tan(Math.abs(tiltA)) * span / 2 + 14;
    var s0 = -(pad + handleLen + 60 * scale), s1 = L + pad + 40;
    var half = (span / Math.cos(tiltA)) / 2 + 40;
    var ox = vertical ? W / 2 : 0, oy = vertical ? 0 : H / 2;
    var bobAmp = span * 0.05;
    var sheenW = Math.max(70, Math.min(150, L * 0.11));

    var grads = { handleLen: handleLen };
    grads.channel = tctx.createLinearGradient(2 * scale, 0, 12 * scale, 0);
    grads.channel.addColorStop(0, '#f3e2a8'); grads.channel.addColorStop(0.45, '#c9a14a'); grads.channel.addColorStop(1, '#8f6f28');
    grads.neck = tctx.createLinearGradient(0, -30 * scale, 0, 30 * scale);
    grads.neck.addColorStop(0, '#1f8a45'); grads.neck.addColorStop(1, '#0b3d1e');
    grads.handle = tctx.createLinearGradient(0, -10 * scale, 0, 10 * scale);
    grads.handle.addColorStop(0, '#22934a'); grads.handle.addColorStop(0.55, '#12602d'); grads.handle.addColorStop(1, '#0b3d1e');
    grads.collar = tctx.createLinearGradient(0, -11 * scale, 0, 11 * scale);
    grads.collar.addColorStop(0, '#f3e2a8'); grads.collar.addColorStop(0.5, '#c9a14a'); grads.collar.addColorStop(1, '#8f6f28');
    var sheen = tctx.createLinearGradient(-sheenW, 0, 0, 0);
    sheen.addColorStop(0, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.65, 'rgba(255,255,255,0.14)');
    sheen.addColorStop(1, 'rgba(255,255,255,0.46)');
    var glintR = Math.max(120, span * 0.34);
    var glint = tctx.createRadialGradient(0, 0, 0, 0, 0, glintR);
    glint.addColorStop(0, 'rgba(255,255,255,0.72)');
    glint.addColorStop(0.35, 'rgba(255,250,232,0.30)');
    glint.addColorStop(1, 'rgba(255,255,255,0)');

    var t0 = 0, last = 0, nextEmit = 90, burst = false;
    // top-to-bottom path (phones): the trailing sparkles stay off the words and the buttons
    var textTop = Infinity, textBottom = -Infinity;
    if (vertical) parts.forEach(function (p) {
      var r = p.el.getBoundingClientRect();
      if (r.height > 0) { textTop = Math.min(textTop, r.top - hr.top - 14); textBottom = Math.max(textBottom, r.bottom - hr.top + 14); }
    });

    function frame(t) {
      introRaf = 0;
      if (ended) return;
      if (!t0) { t0 = t; last = t; }
      var el = t - t0, dt = Math.min(50, t - last);
      last = t;
      var p = Math.min(1, el / SWEEP);
      var s = s0 + (s1 - s0) * sweepEase(p);
      var ang = baseAng + tiltA + (tiltB - tiltA) * smooth(p);
      var ca = Math.cos(ang), sa = Math.sin(ang);
      var bob = Math.sin(p * Math.PI * 1.6) * bobAmp;
      var px = ox + ux * s - sa * bob, py = oy + uy * s + ca * bob;
      var a = ca * dpr, b = sa * dpr, ex = px * dpr, ey = py * dpr;

      // 1. wipe: rub out everything behind the blade
      fctx.setTransform(a, b, -b, a, ex, ey);
      fctx.fillRect(-BIG, -BIG, BIG, BIG * 2);

      // 2. top layer
      tctx.setTransform(1, 0, 0, 1, 0, 0);
      tctx.clearRect(0, 0, top.width, top.height);
      if (card && p < 1) {                         // the same film lies over the banner card
        tctx.save();
        tctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        roundRect(tctx, card.x, card.y, card.w, card.h, 20);
        tctx.clip();
        tctx.setTransform(1, 0, 0, 1, 0, 0);
        tctx.drawImage(film, 0, 0);
        tctx.restore();
      }
      if (p < 1) {
        var fade = p > 0.86 ? 1 - (p - 0.86) / 0.14 : 1;
        tctx.setTransform(a, b, -b, a, ex, ey);    // light on the freshly wiped edge
        tctx.globalAlpha = fade;
        tctx.fillStyle = sheen;
        tctx.fillRect(-sheenW, -BIG, sheenW, BIG * 2);
        tctx.translate(-5, (p * 2 - 1) * span * 0.42);
        tctx.scale(0.36, 1);
        tctx.fillStyle = glint;
        tctx.fillRect(-glintR, -glintR, glintR, glintR * 2);
        tctx.globalAlpha = 1;
        tctx.setTransform(a, b, -b, a, ex, ey);
        drawSqueegee(tctx, half, scale, grads);
      }

      // 3. sparkles: a few along the wiped edge, then a small burst that settles
      while (el >= nextEmit && p < 0.9) {
        nextEmit += 65;
        var along = (Math.random() * 2 - 1) * span * 0.46, back = -(14 + Math.random() * 60);
        var sx = px + ca * back - sa * along, sy = py + sa * back + ca * along;
        if (vertical && sy > textTop && sy < textBottom) sx = W - 14 - Math.random() * Math.min(34, W * 0.09);   // slide it to the free right margin
        if (sx > 8 && sx < W - 8 && sy > 8 && sy < H - 24) {
          addSpark(sx, sy, 5.5 + Math.random() * 8.5, 620 + Math.random() * 320, 0, -ca * 14, -sa * 14 - 6, 60);
        }
      }
      if (!burst && p >= 0.74) {
        burst = true;
        var bx = card ? card.x + card.w - 14 : W * 0.7, by = card ? card.y + 8 : H * 0.4;
        var reach = card ? Math.min(150, card.w * 0.3) : 110;
        for (var i = 0; i < 11; i++) {
          var th = Math.random() * 6.2832, d = 12 + Math.pow(Math.random(), 0.7) * reach;
          var qx = bx + Math.cos(th) * d * 1.25, qy = by + Math.sin(th) * d * 0.8;
          qx = Math.max(12, Math.min(W - 12, qx));
          qy = Math.max(card && vertical ? card.y - 18 : 12, Math.min(H - 30, qy));   // on phones, keep clear of the buttons above
          addSpark(qx, qy, i < 2 ? 15 + Math.random() * 7 : 5 + Math.random() * 9,
            760 + Math.random() * 260, i * 28, Math.cos(th) * 26, Math.sin(th) * 26, 60);
        }
        if (card) {
          addSpark(card.x + 10, card.y + card.h - 6, 11, 820, 160, -14, 10, 60);
          addSpark(card.x - 12, card.y + card.h * 0.55, 6, 760, 260, -12, 4, 60);
        }
        sweepCard(1300);
      }
      var live = drawSparks(tctx, dt);

      // 4. text rises as the blade passes it
      for (var j = 0; j < parts.length; j++) {
        var part = parts[j];
        if (!part.lit && (part.cx - px) * ca + (part.cy - py) * sa < -4) {
          part.lit = true;
          part.el.classList.add('wipe-lit');
        }
      }

      if (p >= 1 && burst && live === 0) { finish(); return; }
      introRaf = raf(frame);
    }
    introRaf = raf(frame);
  }

  function finish() {
    if (ended) return;
    ended = true;
    if (introRaf) caf(introRaf);
    introRaf = 0;
    clearTimeout(hardStop);
    doc.removeEventListener('visibilitychange', onIntroInterrupt);
    win.removeEventListener('resize', onIntroResize);
    for (var i = 0; i < sparks.length; i++) sparks[i].on = false;
    if (film && film.parentNode) film.parentNode.removeChild(film);
    film = null; fctx = null;
    if (top && tctx) { tctx.setTransform(1, 0, 0, 1, 0, 0); tctx.clearRect(0, 0, top.width, top.height); }
    lightAll();
    markDone();
    if (hero) hero.setAttribute('data-wipe', 'done');
    setTimeout(tidyText, 1100);
    try { afterWipe(); } catch (err) { /* decoration only */ }
  }

  /* =========================================================
     2. After the wipe: cursor trail and glints
     ========================================================= */
  function afterWipe() {
    if (!hero || !raf || reduced()) { dropTop(); return; }
    ensureGlass();
    var finePointer = !!(win.matchMedia && win.matchMedia('(hover: hover) and (pointer: fine)').matches);
    var visible = true;

    if ('IntersectionObserver' in win) {
      new IntersectionObserver(function (entries) {
        visible = entries[entries.length - 1].isIntersecting;
        onState();
      }).observe(hero);
    }
    doc.addEventListener('visibilitychange', function () { onState(); });
    function active() { return visible && !doc.hidden && !reduced(); }

    var onState = function () {};

    if (!finePointer) {
      // Touch: no trail. A slow glint crosses the card every 6 to 9 seconds while it is on screen.
      dropTop();
      if (!band) return;
      var timer = 0;
      var plan = function () {
        clearTimeout(timer);
        timer = 0;
        if (!active()) return;
        timer = setTimeout(function () { timer = 0; if (active()) sweepCard(2400); plan(); }, 6000 + Math.random() * 3000);
      };
      onState = plan;
      plan();
      return;
    }

    // Fine pointer: sparkle trail on the top canvas, and a soft glint on the card that follows the cursor.
    if (!top) {
      measure();
      top = makeCanvas('wipe-top');
      tctx = top.getContext('2d');
      hero.appendChild(top);
    }
    var loopId = 0, lastT = 0;
    var ptrX = 0, ptrY = 0, moved = false, inside = false;
    var lastX = 0, lastY = 0, hasLast = false;
    var gx = 0, gy = 0, tx = 0, ty = 0, placed = false, needFit = false;

    function kick() {
      if (!loopId && active()) { lastT = 0; loopId = raf(loop); }
    }
    function loop(t) {
      loopId = 0;
      if (!active()) return;
      var dt = lastT ? Math.min(50, t - lastT) : 16;
      lastT = t;
      var busy = false, lit = null;

      // reads first
      if (moved || needFit) {
        var hr = measure();
        if (needFit || top.width !== Math.round(W * dpr) || top.height !== Math.round(H * dpr)) { fit(top); needFit = false; }
        if (moved) {
          moved = false;
          var x = ptrX - hr.left, y = ptrY - hr.top;
          if (!hasLast) { lastX = x; lastY = y; hasLast = true; }
          var dx = x - lastX, dy = y - lastY, dist = Math.sqrt(dx * dx + dy * dy);
          if (dist >= 26) {
            var n = Math.min(2, Math.floor(dist / 26));
            for (var i = 1; i <= n; i++) {
              var f = i / n;
              addSpark(lastX + dx * f + (Math.random() - 0.5) * 12, lastY + dy * f + (Math.random() - 0.5) * 12,
                3.6 + Math.random() * 5, 600 + Math.random() * 380, 0,
                dx / dist * 16 + (Math.random() - 0.5) * 22, dy / dist * 16 - 10 + (Math.random() - 0.5) * 22, 40);
            }
            lastX = x; lastY = y;
          }
          if (glass) {
            var gr = glass.getBoundingClientRect();
            tx = ptrX - gr.left; ty = ptrY - gr.top;
            if (!placed) { gx = tx; gy = ty; placed = true; }
            lit = inside;
          }
        }
      }

      // then writes
      if (lit !== null && glass) glass.classList.toggle('wipe-glass--lit', lit);
      if (spot && placed) {
        gx += (tx - gx) * 0.16; gy += (ty - gy) * 0.16;
        if (Math.abs(tx - gx) + Math.abs(ty - gy) > 0.4) busy = true;
        spot.style.transform = 'translate3d(' + gx.toFixed(1) + 'px,' + gy.toFixed(1) + 'px,0)';
      }
      tctx.setTransform(1, 0, 0, 1, 0, 0);
      tctx.clearRect(0, 0, top.width, top.height);
      if (drawSparks(tctx, dt) > 0) busy = true;

      if (busy) loopId = raf(loop); else lastT = 0;
    }

    hero.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      ptrX = e.clientX; ptrY = e.clientY;
      moved = true; inside = true;
      kick();
    }, { passive: true });
    hero.addEventListener('pointerleave', function () {
      inside = false; hasLast = false;
      if (glass) glass.classList.remove('wipe-glass--lit');
    }, { passive: true });

    var resizeTimer = 0;
    win.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () { needFit = true; hasLast = false; kick(); }, 160);
    }, { passive: true });

    onState = function () {
      if (!active()) {
        if (loopId) { caf(loopId); loopId = 0; }
        lastT = 0;
        for (var i = 0; i < sparks.length; i++) sparks[i].on = false;
        if (tctx) { tctx.setTransform(1, 0, 0, 1, 0, 0); tctx.clearRect(0, 0, top.width, top.height); }
      }
    };
  }
  function dropTop() {
    if (top && top.parentNode) top.parentNode.removeChild(top);
    top = null; tctx = null;
  }

  /* =========================================================
     Boot
     ========================================================= */
  function boot() {
    hero = doc.querySelector('.hero');
    if (!hero || hero.getAttribute('data-wipe')) { markDone(); return; }
    wrap = hero.querySelector('.wrap');
    art = hero.querySelector('.hero-art');
    img = art && art.querySelector('img');
    var copy = wrap && wrap.firstElementChild;
    if (copy && copy !== art) {
      Array.prototype.forEach.call(copy.children, function (el) {
        parts.push({ el: el, cx: 0, cy: 0, lit: false });
      });
    }

    var canvasOk = false;
    try { canvasOk = !!doc.createElement('canvas').getContext('2d'); } catch (err) { canvasOk = false; }
    var scrolled = (win.pageYOffset || root.scrollTop || 0) > 80;
    var late = win.performance && performance.now && performance.now() > 2700;   // the CSS failsafe (3.2s in wipe.css) is about to clear the haze
    var play = raf && canvasOk && !reduced() && !doc.hidden && !scrolled && !late;

    if (!play) {
      // No opening: show the clean hero now (text eases up if it was waiting dimmed).
      if (!reduced()) { lightAll(); setTimeout(tidyText, 1100); }
      markDone();
      hero.setAttribute('data-wipe', 'off');
      ended = true;
      try { afterWipe(); } catch (err2) { /* decoration only */ }
      return;
    }
    try { intro(); } catch (err3) { finish(); }
  }

  try {
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', function () { try { boot(); } catch (e) { markDone(); } });
    else boot();
  } catch (err) { markDone(); }
})();
