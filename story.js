/* Prestigious Glow: scroll story for "How It Works" (prefix "story-").
   Scroll position through the section scrubs one illustration through three stages.
   Without this script, or with reduced motion, the markup already shows the finished scene. */
(function () {
  'use strict';

  var win = window, doc = document;
  var root = doc.querySelector('[data-story]');
  if (!root) return;
  var layout = root.querySelector('[data-story-layout]');
  var figure = root.querySelector('[data-story-figure]');
  var stage = root.querySelector('[data-story-stage]');
  var rail = root.querySelector('[data-story-rail]');
  var svg = root.querySelector('.story-svg');
  var steps = Array.prototype.slice.call(root.querySelectorAll('[data-story-step]'));
  if (!layout || !figure || !stage || !rail || !svg || steps.length !== 3) return;
  if (!win.requestAnimationFrame || !win.matchMedia) return;

  var stickyOk = false;
  try { stickyOk = !!(win.CSS && CSS.supports && (CSS.supports('position', 'sticky') || CSS.supports('position', '-webkit-sticky'))); } catch (e) {}
  if (!stickyOk) return;

  var reduceMq = win.matchMedia('(prefers-reduced-motion: reduce)');
  var phoneMq = win.matchMedia('(max-width: 860px)');

  /* ---------- element handles (each remembers what it was last given) ---------- */
  function node(el) { return el ? { el: el, o: null, t: null, d: null } : null; }
  function one(sel) { return node(svg.querySelector(sel)); }
  function all(sel) { return Array.prototype.map.call(svg.querySelectorAll(sel), node); }
  var tracked = [];
  function keep(n) { if (n) { if (n.length === undefined) tracked.push(n); else for (var i = 0; i < n.length; i++) tracked.push(n[i]); } return n; }

  var el = {
    dull: keep(one('.story-dull')), sun: keep(one('.story-sun')), clouds: keep(one('.story-clouds')),
    cam: keep(one('.story-cam')), halo: keep(one('.story-halo')), beam: keep(one('.story-beam')),
    grime: keep(all('.story-grime')), sweep: keep(one('.story-sweep')), glints: keep(all('.story-glint')),
    sparks: keep(all('.story-spark')), phone: keep(one('.story-phone')), form: keep(one('.story-form')),
    types: keep(all('.story-type')), send: keep(one('.story-send')), sent: keep(one('.story-sent')),
    env: keep(one('.story-env')), trail: keep(one('.story-trail')), board: keep(one('.story-board')),
    rows: keep(all('.story-row')), boxes: keep(all('.story-box')), ticks: keep(all('.story-tick')),
    tools: keep(all('.story-tool'))
  };
  var clipRect = svg.querySelector('.story-clip-rect');
  var fill = root.querySelector('[data-story-fill]');
  var line = root.querySelector('.story-line');
  var endMark = root.querySelector('.story-end');

  function setO(n, v) {
    if (!n) return;
    v = v <= 0.001 ? 0 : v >= 0.999 ? 1 : Math.round(v * 1000) / 1000;
    if (n.o !== v) { n.o = v; n.el.style.opacity = v; }
  }
  function setT(n, v) { if (n && n.t !== v) { n.t = v; n.el.style.transform = v; } }
  function setD(n, v) {
    if (!n) return;
    v = Math.round(v * 1000) / 1000;
    if (n.d !== v) { n.d = v; n.el.style.strokeDashoffset = v; }
  }
  function r2(v) { return Math.round(v * 100) / 100; }
  function r3(v) { return Math.round(v * 1000) / 1000; }

  /* ---------- easing ---------- */
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function seg(t, a, b) { return clamp((t - a) / (b - a)); }
  function eio(p) { return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; }
  function eo(p) { return 1 - Math.pow(1 - p, 3); }
  function back(p) { var c = 1.9; return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); }
  function bell(p) { return Math.sin(Math.PI * clamp(p)); }
  function keys(t, k) {
    if (t <= k[0][0]) return k[0][1];
    for (var i = 1; i < k.length; i++) {
      if (t <= k[i][0]) return k[i - 1][1] + (k[i][1] - k[i - 1][1]) * eio(seg(t, k[i - 1][0], k[i][0]));
    }
    return k[k.length - 1][1];
  }

  var CAM_X = [[0, 30], [0.86, 30], [1.26, -54], [2.0, -54], [2.42, 0]];
  var CAM_S = [[0, 0.93], [2.0, 0.93], [2.5, 1.03]];
  var P0 = [82, 424], P1 = [230, 20], P2 = [500, 268];

  /* ---------- the scene at story time t (0 to 3) ---------- */
  function render(t) {
    var i, p, q, u, x, y;

    // backdrop: overcast to warm
    var warm = eio(seg(t, 2.2, 2.86));
    setO(el.dull, 0.58 * (1 - warm));
    p = eio(seg(t, 2.3, 2.96));
    setO(el.sun, p);
    setT(el.sun, 'scale(' + r3(0.72 + 0.28 * p) + ')');
    setT(el.clouds, 'translate(' + r2(14 - t * 9) + 'px,0)');

    // camera: make room for the phone, then the plan, then centre on the house
    setT(el.cam, 'translate(' + r2(keys(t, CAM_X)) + 'px,0) scale(' + r3(keys(t, CAM_S)) + ')');

    // stage 3: the sweep
    var sw = eio(seg(t, 2.2, 2.8));
    var sx = 84 + sw * 436;
    if (clipRect && clipRect._x !== sx) {
      clipRect._x = sx;
      clipRect.setAttribute('x', r2(sx));
      clipRect.setAttribute('width', r2(Math.max(0, 522 - sx)));
    }
    for (i = 0; i < el.grime.length; i++) setO(el.grime[i], sw >= 1 ? 0 : 1);
    setO(el.sweep, Math.min(1, sw * 9, (1 - sw) * 9));
    setT(el.sweep, 'translate(' + r2(sx) + 'px,0)');
    p = eio(seg(t, 2.5, 3));
    setO(el.halo, p);
    setT(el.halo, 'scale(' + r3(0.7 + 0.3 * p) + ')');
    setO(el.beam, eio(seg(t, 2.52, 2.98)));
    for (i = 0; i < el.glints.length; i++) {
      p = seg(t, 2.56 + i * 0.1, 2.86 + i * 0.1);
      setO(el.glints[i], 0.9 * bell(p));
      setT(el.glints[i], 'translate(' + r2(eio(p) * 104) + 'px,0)');
    }
    for (i = 0; i < el.sparks.length; i++) {
      p = seg(t, 2.5 + i * 0.045, 2.74 + i * 0.045);
      setO(el.sparks[i], clamp(p * 3));
      setT(el.sparks[i], 'scale(' + r3(Math.max(0, back(p))) + ') rotate(' + r2((1 - eo(p)) * -90) + 'deg)');
    }

    // stage 1: the quote request
    q = eio(seg(t, 0.98, 1.24));
    setO(el.phone, 1 - q);
    setT(el.phone, 'translate(' + r2(-70 * q) + 'px,' + r2(46 * q) + 'px) rotate(' + r2(-9 * q) + 'deg)');
    for (i = 0; i < el.types.length; i++) {
      setT(el.types[i], 'scaleX(' + r3(eo(seg(t, 0.03 + i * 0.075, 0.13 + i * 0.075))) + ')');
    }
    setT(el.send, 'scale(' + r3(1 - 0.12 * bell(seg(t, 0.36, 0.47))) + ')');
    setO(el.form, 1 - seg(t, 0.5, 0.6));
    p = seg(t, 0.56, 0.78);
    setO(el.sent, clamp(p * 3));
    setT(el.sent, 'scale(' + r3(Math.max(0, back(p))) + ')');

    u = eio(seg(t, 0.43, 0.99));
    var envO = seg(t, 0.43, 0.49) * (1 - seg(t, 0.93, 1.02));
    x = (1 - u) * (1 - u) * P0[0] + 2 * (1 - u) * u * P1[0] + u * u * P2[0];
    y = (1 - u) * (1 - u) * P0[1] + 2 * (1 - u) * u * P1[1] + u * u * P2[1];
    var ang = Math.atan2(2 * (1 - u) * (P1[1] - P0[1]) + 2 * u * (P2[1] - P1[1]),
                         2 * (1 - u) * (P1[0] - P0[0]) + 2 * u * (P2[0] - P1[0])) * 180 / Math.PI;
    setO(el.env, envO);
    setT(el.env, 'translate(' + r2(x) + 'px,' + r2(y) + 'px) rotate(' + r2(ang * 0.32) + 'deg) scale(' + r3(0.6 + 0.5 * bell(u)) + ')');
    setO(el.trail, 0.75 * envO);
    setD(el.trail, 0.3 - u);

    // stage 2: the plan unfolds, items tick, tools line up
    p = eo(seg(t, 0.98, 1.3));
    q = eio(seg(t, 2.0, 2.26));
    setO(el.board, clamp(p * 1.6) * (1 - q));
    setT(el.board, 'translate(' + r2((1 - p) * 50 + q * 80) + 'px,' + r2((1 - p) * 16) + 'px) rotate(' + r2(3 + (1 - p) * 13 + q * 9) + 'deg) scale(' + r3(0.84 + 0.16 * p) + ')');
    for (i = 0; i < el.rows.length; i++) {
      p = eo(seg(t, 1.14 + i * 0.06, 1.3 + i * 0.06));
      setO(el.rows[i], p);
      setT(el.rows[i], 'translate(' + r2((1 - p) * 10) + 'px,0)');
    }
    for (i = 0; i < el.boxes.length; i++) setO(el.boxes[i], seg(t, 1.36 + i * 0.18, 1.44 + i * 0.18));
    for (i = 0; i < el.ticks.length; i++) setD(el.ticks[i], 1 - eo(seg(t, 1.4 + i * 0.18, 1.53 + i * 0.18)));
    for (i = 0; i < el.tools.length; i++) {
      p = seg(t, 1.36 + i * 0.18, 1.58 + i * 0.18);
      q = eio(seg(t, 2.02 + i * 0.05, 2.24 + i * 0.05));
      setO(el.tools[i], clamp(p * 2.5) * (1 - q));
      setT(el.tools[i], 'translate(0,' + r2((1 - back(p)) * 28 - q * 40) + 'px) scale(' + r3(0.8 + 0.2 * eo(p) - 0.2 * q) + ')');
    }
  }

  /* ---------- step panels and progress line ---------- */
  var activeIdx = -2, glowing = null, fillV = null;
  var nodeY = [0, 0, 0], lineLen = 1;
  function renderSteps(t) {
    var idx = t < 1 ? 0 : t < 2 ? 1 : 2;
    if (idx !== activeIdx) {
      activeIdx = idx;
      for (var i = 0; i < steps.length; i++) {
        steps[i].classList.toggle('story-is-active', i === idx);
        steps[i].classList.toggle('story-is-done', i < idx);
      }
    }
    var glow = t >= 2.985;
    if (glow !== glowing) {
      glowing = glow;
      stage.classList.toggle('story-is-glowing', glow);
      if (endMark) endMark.classList.toggle('story-is-on', glow);
    }
    if (fill) {
      var f = idx === 2 ? nodeY[2] + (lineLen - nodeY[2]) * (t - 2) : nodeY[idx] + (nodeY[idx + 1] - nodeY[idx]) * (t - idx);
      f = r3(clamp(f / lineLen) * 1.0);
      if (f !== fillV) { fillV = f; fill.style.transform = 'scaleY(' + f + ')'; }
    }
  }

  /* ---------- geometry: read on resize only ---------- */
  var K = [0, 1, 2, 3], stickTop = 68, dirty = true;
  var header = doc.querySelector('header.site');
  var quoteBar = doc.getElementById('quote-bar');
  var varTop = null, varLast = null, varUnder = null, varLine = null;
  var list = root.querySelector('.story-steps');
  var HOLD = 16;
  function setVar(name, v, was) { if (v !== was) { if (v === null) layout.style.removeProperty(name); else layout.style.setProperty(name, v); } return v; }

  function measure() {
    dirty = false;
    var vh = win.innerHeight, phone = phoneMq.matches;
    var headerH = 0;
    if (header) { try { if (/sticky|fixed/.test(win.getComputedStyle(header).position)) headerH = header.offsetHeight; } catch (e) {} }
    var figH = figure.offsetHeight;
    var lastH = steps[2].offsetHeight;
    stickTop = phone ? headerH : Math.max(headerH + 20, Math.round((vh - figH) / 2 + headerH / 2 - 4));
    varTop = setVar('--story-top', stickTop + 'px', varTop);
    varLast = setVar('--story-last', phone ? (lastH + HOLD) + 'px' : '0px', varLast);
    varUnder = setVar('--story-under', phone ? (stickTop + figH + HOLD) + 'px' : null, varUnder);

    // natural tops (the last step may be stuck right now, so derive it from the one before)
    var lr = layout.getBoundingClientRect();
    var base = rail.getBoundingClientRect().top - lr.top - (phone ? figH : 0);
    var tops = [base + steps[0].offsetTop, base + steps[1].offsetTop, base + steps[1].offsetTop + steps[1].offsetHeight];
    var travel = lr.height - figH;
    var hold = 0;
    if (phone && list) { try { hold = parseFloat(win.getComputedStyle(list, '::after').height) || 0; } catch (e) {} }
    var barH = phone && quoteBar ? (quoteBar.offsetHeight || 70) : 0;
    var view = phone ? Math.max(150, vh - stickTop - figH - barH) : figH;
    var lead = (phone ? 0.25 : 0.15) * vh;
    K[0] = -lead;
    // Phones: hand over as the outgoing heading reaches the art's bottom edge, but never before
    // the incoming step has come into the open area under the art.
    K[1] = Math.max(K[0] + 120, phone ? Math.max(tops[1] - 0.92 * view, Math.min(tops[0], tops[1] - 0.5 * view)) : tops[1] - 0.68 * view);
    K[2] = Math.max(K[1] + 160, phone ? Math.max(tops[2] - 0.92 * view, Math.min(tops[1], tops[2] - 0.6 * view)) : tops[2] - 0.95 * view);
    K[3] = Math.max(K[2] + 160, phone ? tops[2] - HOLD + hold - 24 : Math.min(travel - 30, tops[2] + 20));

    varLine = setVar('--story-line', phone ? Math.round(tops[2] - tops[0]) + 'px' : null, varLine);
    lineLen = phone ? Math.max(1, tops[2] - tops[0]) : (line ? Math.max(1, line.offsetHeight) : 1);
    nodeY[0] = 0;
    nodeY[1] = Math.min(lineLen, tops[1] - tops[0]);
    nodeY[2] = Math.min(lineLen, tops[2] - tops[0]);
    fillV = null;
  }

  function timeAt(s) {
    if (s <= K[0]) return 0;
    for (var i = 1; i < 4; i++) if (s < K[i]) return (i - 1) + (s - K[i - 1]) / (K[i] - K[i - 1]);
    return 3;
  }

  /* ---------- loop: runs only while live, near the viewport, tab visible and still easing ---------- */
  var live = false, near = !('IntersectionObserver' in win), raf = 0, cur = -1, lastNow = 0, snap = true;

  function frame(now) {
    raf = 0;
    if (!live || !near || doc.hidden) return;
    if (dirty) measure();
    var target = timeAt(stickTop - layout.getBoundingClientRect().top);
    var dt = Math.min(50, lastNow ? now - lastNow : 16);
    lastNow = now;
    if (snap || cur < 0) { cur = target; snap = false; }
    else {
      cur += (target - cur) * (1 - Math.exp(-dt / 105));
      if (Math.abs(target - cur) < 0.0012) cur = target;
    }
    render(cur);
    renderSteps(cur);
    if (cur !== target) raf = win.requestAnimationFrame(frame);
    else lastNow = 0;
  }
  function kick() { if (live && near && !raf && !doc.hidden) raf = win.requestAnimationFrame(frame); }

  // The height test is only repeated after a real change of window (a new width, or a big jump in
  // height such as a rotation). A phone's address bar sliding away also fires resize, and that must
  // never flip the section between its two layouts in the middle of a scroll.
  var roomW = -1, roomH = -1, roomOk = false;
  function allowed() {
    if (reduceMq.matches) return false;
    var w = win.innerWidth, h = win.innerHeight;
    if (w !== roomW || Math.abs(h - roomH) > 130) {
      roomW = w; roomH = h;
      // too short a window to pin the art comfortably: stay static
      roomOk = h >= (phoneMq.matches ? 600 : 640);
    }
    return roomOk;
  }

  function start() {
    if (live) return;
    live = true; snap = true; dirty = true; cur = -1;
    activeIdx = -2; glowing = null; fillV = null; varTop = varLast = varUnder = varLine = null;
    root.classList.add('story-live');
    kick();
  }

  function stop() {
    if (!live) return;
    live = false;
    if (raf) { win.cancelAnimationFrame(raf); raf = 0; }
    root.classList.remove('story-live');
    stage.classList.remove('story-is-glowing', 'story-is-resting');
    if (endMark) endMark.classList.remove('story-is-on');
    ['--story-top', '--story-last', '--story-under', '--story-line'].forEach(function (v) { layout.style.removeProperty(v); });
    for (var i = 0; i < steps.length; i++) steps[i].classList.remove('story-is-active', 'story-is-done');
    for (i = 0; i < tracked.length; i++) {
      var n = tracked[i];
      n.el.style.opacity = ''; n.el.style.transform = ''; n.el.style.strokeDashoffset = '';
      n.o = n.t = n.d = null;
    }
    if (clipRect) { clipRect._x = null; clipRect.setAttribute('x', 80); clipRect.setAttribute('width', 440); }
    if (fill) fill.style.transform = '';
  }

  function sync() {
    if (allowed()) { if (live) { dirty = true; kick(); } else start(); }
    else stop();
  }

  win.addEventListener('scroll', kick, { passive: true });
  win.addEventListener('resize', sync, { passive: true });
  win.addEventListener('orientationchange', sync, { passive: true });
  win.addEventListener('load', function () { sync(); dirty = true; kick(); });
  doc.addEventListener('visibilitychange', function () {
    stage.classList.toggle('story-is-resting', doc.hidden || !near);
    if (!doc.hidden) { snap = true; kick(); }
  });
  if (reduceMq.addEventListener) reduceMq.addEventListener('change', sync);
  else if (reduceMq.addListener) reduceMq.addListener(sync);

  if ('IntersectionObserver' in win) {
    new IntersectionObserver(function (entries) {
      near = entries[entries.length - 1].isIntersecting;
      stage.classList.toggle('story-is-resting', !near || doc.hidden);
      if (near) { dirty = true; snap = true; kick(); }
    }, { rootMargin: '30% 0px 30% 0px' }).observe(root);
  }
  // the desktop header condenses after the first scroll, which moves the line the art pins to
  if (header) header.addEventListener('transitionend', function (e) {
    if (live && (e.propertyName === 'height' || e.propertyName === 'margin-bottom')) { dirty = true; kick(); }
  });
  if ('ResizeObserver' in win) {
    new ResizeObserver(function () { if (live) { dirty = true; kick(); } }).observe(layout);
  }
  if (doc.fonts && doc.fonts.ready && doc.fonts.ready.then) {
    doc.fonts.ready.then(function () { dirty = true; kick(); });
  }

  sync();
})();
