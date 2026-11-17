/* Prestigious Glow: the premium finish (prefix "finish-"). Pairs with finish.css.
   Adds: heading font link (if missing), wave dividers, header condense, footer tagline,
   extra scroll entrances, nav highlight, card tilt with glare, magnetic buttons.
   No globals. Every part is optional and fails quietly on its own. */
(function () {
  'use strict';

  var doc = document, root = doc.documentElement;
  if (!doc.querySelectorAll || !root.classList) return;

  var FONT_HREF = 'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400..700&display=swap';
  var TAGLINE = 'A Cleaner, Healthier, More Prestigious Space';

  var mm = window.matchMedia ? function (q) { return window.matchMedia(q); } : function () { return { matches: false }; };
  var mqReduce = mm('(prefers-reduced-motion: reduce)');
  var mqFine = mm('(hover: hover) and (pointer: fine)');
  function reduced() { return !!mqReduce.matches; }
  function fine() { return !!mqFine.matches; }

  var raf = window.requestAnimationFrame || function (fn) { return setTimeout(function () { fn(Date.now()); }, 16); };
  var passive = { passive: true };

  function qsa(sel, ctx) { return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel)); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function safe(fn) { try { fn(); } catch (err) { /* one part failing must not stop the rest */ } }

  /* ---------- Heading font: add the link only if the page does not have it ---------- */
  function initFont() {
    if (doc.querySelector('link[href*="Fraunces"]')) return;
    var link = doc.createElement('link');
    link.rel = 'stylesheet';
    link.href = FONT_HREF;
    doc.head.appendChild(link);
  }

  /* ---------- Wave dividers between white, tinted and dark sections ---------- */
  // The shapes start a little above the box (y = -8) so the seam with the neighbour can never show a hairline.
  var WAVE_PATHS =
    '<path class="finish-wave-back" d="M0 -8H1440V50C1200 104 960 98 700 64S220 20 0 72Z"/>' +
    '<path d="M0 -8H1440V26C1210 84 950 78 690 44S230 0 0 46Z"/>' +
    '<path class="finish-wave-line" d="M1440 26C1210 84 950 78 690 44S230 0 0 46"/>';

  function shown(el) {
    if (!el || el.hidden) return false;
    var cs = window.getComputedStyle(el);
    return cs.display !== 'none' && cs.visibility !== 'hidden';
  }
  function colourTone(el) {
    var cs = window.getComputedStyle(el);
    if (cs.backgroundImage && cs.backgroundImage !== 'none') return '';
    var m = /rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:[,\s\/]+([\d.]+))?/.exec(cs.backgroundColor || '');
    if (!m) return '';
    if (m[4] !== undefined && parseFloat(m[4]) === 0) return 'paper';
    var r = +m[1], g = +m[2], b = +m[3];
    if (r > 250 && g > 250 && b > 250) return 'paper';
    if (Math.abs(r - 238) < 4 && Math.abs(g - 247) < 4 && Math.abs(b - 240) < 4) return 'tint';
    return '';
  }
  // What colour a block shows along its top (edge 'top') or bottom edge. '' means unknown: leave it alone.
  function tone(el, edge) {
    var cl = el.classList;
    if (el.tagName === 'FOOTER' || cl.contains('band')) return 'dark';
    if (cl.contains('compare-section')) return cl.contains('compare-plain') ? 'paper' : (edge === 'top' ? 'tint' : 'paper');
    if (el.id === 'how') return cl.contains('tint') ? 'tint' : colourTone(el);
    if (cl.contains('tint')) return 'tint';
    if (cl.contains('hero')) return '';
    return colourTone(el) === 'tint' ? 'tint' : 'paper';
  }
  function addWave(host, where, fill, flip) {
    if (host.querySelector(':scope > .finish-wave--' + where)) return;
    var ns = 'http://www.w3.org/2000/svg';
    var svg = doc.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'finish-wave finish-wave--' + where + ' finish-wave--' + fill + (flip ? ' finish-wave--flip' : ''));
    svg.setAttribute('viewBox', '0 0 1440 100');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.innerHTML = WAVE_PATHS;
    host.insertBefore(svg, host.firstChild);
    host.classList.add('finish-waved', 'finish-waved-' + where);
  }
  function initWaves() {
    var main = doc.querySelector('main');
    if (!main || !doc.createElementNS) return;
    var blocks = qsa(':scope > section, :scope > .band', main).filter(shown);
    var footer = doc.querySelector('body > footer');
    if (footer && shown(footer)) blocks.push(footer);

    // Read everything first, then write.
    var jobs = [], n = 0;
    for (var i = 0; i < blocks.length - 1; i++) {
      var a = blocks[i], b = blocks[i + 1];
      var ta = tone(a, 'bottom'), tb = tone(b, 'top');
      if (!ta || !tb || ta === tb) continue;
      var host, where, fill;
      if (ta === 'dark' || tb === 'dark') {
        // the wave lives in the dark block and carries its neighbour's colour
        if (ta === 'dark') { host = a; where = 'bottom'; fill = tb; }
        else { host = b; where = 'top'; fill = ta; }
      } else {
        // white meets tinted: the wave lives in the tinted block and is white,
        // unless that block belongs to another module, then the white one hosts it
        var tinted = ta === 'tint' ? a : b;
        var owned = tinted.id === 'how' || tinted.classList.contains('compare-section');
        if (!owned) { host = tinted; where = tinted === a ? 'bottom' : 'top'; fill = 'paper'; }
        else { host = tinted === a ? b : a; where = host === a ? 'bottom' : 'top'; fill = 'tint'; }
      }
      if (host.id === 'how') continue;
      jobs.push([host, where, fill, n++ % 2 === 1]);
    }
    jobs.forEach(function (j) { addWave(j[0], j[1], j[2], j[3]); });
  }

  /* ---------- Footer: wordmark line plus the tagline ---------- */
  function initFooter() {
    var brand = doc.querySelector('footer .wrap.top .brand');
    if (!brand || doc.querySelector('.finish-tagline')) return;
    var box = doc.createElement('div');
    box.className = 'finish-foot';
    brand.parentNode.insertBefore(box, brand);
    box.appendChild(brand);
    var p = doc.createElement('p');
    p.className = 'finish-tagline';
    p.textContent = TAGLINE;
    box.appendChild(p);
  }

  /* ---------- Header: condense and lift after the first few pixels of scroll ---------- */
  function initHeader() {
    var header = doc.querySelector('header.site');
    if (!header || !('IntersectionObserver' in window)) return;
    var mark = doc.createElement('div');
    mark.className = 'finish-sentinel';
    mark.setAttribute('aria-hidden', 'true');
    mark.style.cssText = 'position:absolute;top:0;left:0;width:1px;height:30px;pointer-events:none;visibility:hidden';
    doc.body.insertBefore(mark, doc.body.firstChild);
    new IntersectionObserver(function (entries) {
      header.classList.toggle('finish-scrolled', !entries[entries.length - 1].isIntersecting);
    }).observe(mark);
  }

  /* ---------- Nav: underline the section being read ---------- */
  function initSpy() {
    if (!('IntersectionObserver' in window)) return;
    var map = {}, any = false;
    qsa('nav.links a[href^="#"]').forEach(function (a) {
      if (a.classList.contains('btn')) return;
      var id = a.getAttribute('href').slice(1);
      var target = id && doc.getElementById(id);
      if (target) { map[id] = { link: a, on: false, el: target }; any = true; }
    });
    if (!any) return;
    var current = null;
    function pick() {
      var best = null;
      Object.keys(map).forEach(function (id) { if (map[id].on) best = map[id]; });   // the later section wins
      if (best === current) return;
      if (current) current.link.classList.remove('finish-current');
      if (best) best.link.classList.add('finish-current');
      current = best;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { var m = map[e.target.id]; if (m) m.on = e.isIntersecting; });
      pick();
    }, { rootMargin: '-42% 0px -52% 0px' });
    Object.keys(map).forEach(function (id) { io.observe(map[id].el); });
  }

  /* ---------- Extra entrances for pieces the page's own reveal does not cover ---------- */
  function initReveal() {
    if (reduced() || !('IntersectionObserver' in window)) return;
    var groups = [
      qsa('.strip li'),
      qsa('.also > *'),
      qsa('.compare-main, .compare-point, .compare-cta'),
      qsa('footer .wrap.top')   // not the last row: at the very end of the page it can sit inside the observer's bottom margin and never show
    ];
    var vh = window.innerHeight || root.clientHeight, wide = (window.innerWidth || root.clientWidth) >= 861;
    var todo = [];
    groups.forEach(function (els) {
      els.forEach(function (el, i) {
        // only what starts below the fold, so nothing already on screen blinks
        if (el.getBoundingClientRect().top > vh) todo.push([el, wide ? Math.min(i, 5) : 0]);
      });
    });
    if (!todo.length) return;
    // Once the entrance has played, hand the element back to its own styles and transitions.
    function settle(el) {
      var done = false, timer = 0;
      function end(ev) {
        if (ev && (ev.target !== el || ev.propertyName !== 'transform')) return;
        if (done) return;
        done = true;
        clearTimeout(timer);
        el.removeEventListener('transitionend', end);
        el.classList.add('finish-settling');          // one frame with no transition, so nothing replays
        el.classList.remove('finish-reveal', 'finish-in');
        el.style.removeProperty('--finish-i');
        raf(function () { raf(function () { el.classList.remove('finish-settling'); }); });
      }
      el.addEventListener('transitionend', end);
      timer = setTimeout(end, 2000);
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('finish-in');
        io.unobserve(e.target);
        settle(e.target);
      });
    }, { rootMargin: '0px 0px -6% 0px' });
    todo.forEach(function (t) {
      if (t[1]) t[0].style.setProperty('--finish-i', t[1]);
      t[0].classList.add('finish-reveal');
      io.observe(t[0]);
    });
  }

  /* ---------- Cards: 3D tilt with a moving light (mouse only) ---------- */
  function initTilt() {
    var cards = qsa('.grid3 > .card, .services > .card').filter(function (el) {
      return !el.closest('#how') && !el.classList.contains('planner-card');
    });
    if (!cards.length || !window.PointerEvent) return;

    var hovered = [];   // leave() of every card the pointer is resting on
    window.addEventListener('scroll', function () {
      // the page moved under a resting pointer: let the card settle (the next pointer move picks it up again)
      for (var i = hovered.length - 1; i >= 0; i--) hovered[i]();
    }, passive);

    cards.forEach(function (el) {
      el.classList.add('finish-tilt');
      var s = { asleep: false, hover: false, live: false, px: 0, py: 0, left: 0, top: 0, w: 1, h: 1, sx: 0, sy: 0,
                max: 5, rx: 0, ry: 0, lift: 0, vrx: 0, vry: 0, vl: 0, last: 0 };

      function stop() {
        s.live = false; s.asleep = false;
        if (s.hover) { s.hover = false; drop(); }
        s.rx = s.ry = s.lift = s.vrx = s.vry = s.vl = 0;
        el.classList.remove('finish-tilt-live', 'finish-tilt-lit');
        el.style.removeProperty('--finish-rx');
        el.style.removeProperty('--finish-ry');
        el.style.removeProperty('--finish-lift');
      }
      function tick(now) {
        if (!s.live) return;
        if (doc.hidden || reduced()) { stop(); return; }
        var dt = Math.min(0.034, Math.max(0.001, (now - s.last) / 1000));
        s.last = now;
        var tx = 0, ty = 0, tl = 0, nx = 0.5, ny = 0.5;
        if (s.hover) {
          var left = s.left - ((window.pageXOffset || 0) - s.sx);
          var top = s.top - ((window.pageYOffset || 0) - s.sy);
          nx = clamp((s.px - left) / s.w, 0, 1);
          ny = clamp((s.py - top) / s.h, 0, 1);
          ty = (nx - 0.5) * 2 * s.max;        // rotateY follows left/right
          tx = -(ny - 0.5) * 2 * s.max;       // rotateX follows up/down
          tl = -5;
        }
        var k = 150, c = s.hover ? 20 : 12;   // a looser spring on the way back, for a soft overshoot
        s.vrx += (-k * (s.rx - tx) - c * s.vrx) * dt; s.rx += s.vrx * dt;
        s.vry += (-k * (s.ry - ty) - c * s.vry) * dt; s.ry += s.vry * dt;
        s.vl += (-k * (s.lift - tl) - c * s.vl) * dt; s.lift += s.vl * dt;

        var st = el.style;
        st.setProperty('--finish-rx', s.rx.toFixed(2) + 'deg');
        st.setProperty('--finish-ry', s.ry.toFixed(2) + 'deg');
        st.setProperty('--finish-lift', s.lift.toFixed(2) + 'px');
        if (s.hover) {
          st.setProperty('--finish-gx', (nx * 100).toFixed(1) + '%');
          st.setProperty('--finish-gy', (ny * 100).toFixed(1) + '%');
        }
        var still = Math.abs(s.rx) < 0.03 && Math.abs(s.ry) < 0.03 && Math.abs(s.lift) < 0.05 &&
                    Math.abs(s.vrx) < 0.05 && Math.abs(s.vry) < 0.05 && Math.abs(s.vl) < 0.05;
        if (!s.hover && still) { stop(); return; }
        // resting on its target under a still pointer: sleep until the pointer moves or leaves
        if (s.hover && Math.abs(s.rx - tx) < 0.02 && Math.abs(s.ry - ty) < 0.02 && Math.abs(s.lift - tl) < 0.04 &&
            Math.abs(s.vrx) < 0.05 && Math.abs(s.vry) < 0.05 && Math.abs(s.vl) < 0.05) { s.asleep = true; return; }
        raf(tick);
      }
      function wake() {
        if (!s.asleep) return;
        s.asleep = false;
        s.last = (window.performance && performance.now) ? performance.now() : Date.now();
        raf(tick);
      }
      function drop() { var i = hovered.indexOf(leave); if (i >= 0) hovered.splice(i, 1); }

      function engage(e) {
        if (e.pointerType !== 'mouse' || reduced() || !fine()) return;
        if (!s.live) {
          // wait until the scroll-in entrance has fully landed
          if (el.classList.contains('reveal') && !el.classList.contains('in')) return;
          var tf = window.getComputedStyle(el).transform;
          if (tf && tf !== 'none' && tf !== 'matrix(1, 0, 0, 1, 0, 0)') return;
          var r = el.getBoundingClientRect();
          s.left = r.left; s.top = r.top; s.w = r.width || 1; s.h = r.height || 1;
          s.sx = window.pageXOffset || 0; s.sy = window.pageYOffset || 0;
          s.max = clamp(2100 / Math.max(s.w, s.h), 1.2, 6);
        }
        s.px = e.clientX; s.py = e.clientY;
        if (!s.hover) { s.hover = true; hovered.push(leave); }
        el.classList.add('finish-tilt-live', 'finish-tilt-lit');
        if (!s.live) { s.live = true; s.last = (window.performance && performance.now) ? performance.now() : Date.now(); raf(tick); }
      }
      el.addEventListener('pointerenter', engage, passive);
      el.addEventListener('pointermove', function (e) {
        if (!s.hover) { engage(e); return; }     // e.g. the card finished its entrance under the pointer
        s.px = e.clientX; s.py = e.clientY;
        wake();
      }, passive);
      function leave() {
        if (!s.hover) return;
        s.hover = false;
        drop();
        el.classList.remove('finish-tilt-lit');
        wake();
      }
      el.addEventListener('pointerleave', leave, passive);
      el.addEventListener('pointercancel', leave, passive);
    });
  }

  /* ---------- Phones: the back-to-top chip shows only while scrolling back up ---------- */
  function initTopDir() {
    var top = doc.querySelector('.growth-top');
    if (!top) return;
    var lastY = window.pageYOffset || 0, up = false, queued = false;
    function read() {
      queued = false;
      var y = window.pageYOffset || 0, d = y - lastY;
      if (Math.abs(d) < 6) return;                 // ignore jitter
      lastY = y;
      var next = d < 0;
      if (next !== up) { up = next; top.classList.toggle('finish-up', up); }
    }
    window.addEventListener('scroll', function () { if (!queued) { queued = true; raf(read); } }, passive);
  }

  /* ---------- Primary buttons: a small magnetic pull (mouse only) ---------- */
  function initMagnet() {
    if (!window.PointerEvent) return;
    qsa('.btn.primary, .band .btn, .package .btn').forEach(function (el) {
      var on = false, queued = false, px = 0, py = 0, cx = 0, cy = 0, hw = 1, hh = 1;
      function write() {
        queued = false;
        if (!on) return;
        el.style.setProperty('--finish-mx', (clamp((px - cx) / hw, -1, 1) * 5).toFixed(2) + 'px');
        el.style.setProperty('--finish-my', (clamp((py - cy) / hh, -1, 1) * 3.5).toFixed(2) + 'px');
      }
      function release() {
        if (!on) return;
        on = false;
        el.classList.remove('finish-pull');
        el.style.removeProperty('--finish-mx');
        el.style.removeProperty('--finish-my');
      }
      el.addEventListener('pointerenter', function (e) {
        if (e.pointerType !== 'mouse' || reduced() || !fine() || el.disabled) return;
        var r = el.getBoundingClientRect();
        cx = r.left + r.width / 2; cy = r.top + r.height / 2;
        hw = r.width / 2 || 1; hh = r.height / 2 || 1;
        px = e.clientX; py = e.clientY;
        on = true;
        el.classList.add('finish-pull');
        if (!queued) { queued = true; raf(write); }
      }, passive);
      el.addEventListener('pointermove', function (e) {
        if (!on) return;
        px = e.clientX; py = e.clientY;
        if (!queued) { queued = true; raf(write); }
      }, passive);
      el.addEventListener('pointerleave', release, passive);
      el.addEventListener('pointercancel', release, passive);
      el.addEventListener('click', release, passive);
    });
  }

  function boot() {
    root.classList.add('finish-on');
    safe(initFont);
    safe(initWaves);
    safe(initFooter);
    safe(initHeader);
    safe(initSpy);
    safe(initReveal);
    safe(initTilt);
    safe(initTopDir);
    safe(initMagnet);
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
