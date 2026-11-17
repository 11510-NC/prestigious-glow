/* Before / after illustration slider. No globals. Safe to load when the markup is absent. */
(function () {
  'use strict';

  function init() {
    var section = document.getElementById('results');
    if (!section) return;
    var stage = section.querySelector('[data-compare-stage]');
    var grip = section.querySelector('[data-compare-grip]');
    if (!stage || !grip) return;

    var tabs = Array.prototype.slice.call(section.querySelectorAll('[data-compare-tab]'));
    var scenes = Array.prototype.slice.call(section.querySelectorAll('[data-compare-scene]'));
    var cta = section.querySelector('[data-compare-cta]');
    var reduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

    var pos = 50;          // handle position, 0 (all clean) to 100 (all before)
    var scene = 'home';
    var drag = null;       // active pointer gesture
    var sweepId = 0;       // requestAnimationFrame id for the hint sweep
    var swept = false;
    var onScreen = false;

    function clamp(v) { return Math.max(0, Math.min(100, v)); }

    function describe(p) {
      var before = Math.round(p);
      if (before <= 0) return 'After view only';
      if (before >= 100) return 'Before view only';
      return before + ' percent before, ' + (100 - before) + ' percent after';
    }

    function setPos(v, smooth) {
      pos = clamp(v);
      stage.classList.toggle('compare-smooth', !!smooth);
      stage.style.setProperty('--compare-pos', pos.toFixed(2));
      var edge = pos < 14 ? 'start' : (pos > 86 ? 'end' : '');
      if (stage.getAttribute('data-compare-edge') !== edge) stage.setAttribute('data-compare-edge', edge);
      grip.setAttribute('aria-valuenow', String(Math.round(pos)));
      grip.setAttribute('aria-valuetext', describe(pos));
    }

    function posFromEvent(e) {
      var r = stage.getBoundingClientRect();
      if (!r.width) return pos;
      return ((e.clientX - r.left) / r.width) * 100;
    }

    /* ---- hint sweep ---- */
    function stopSweep() {
      if (sweepId) { cancelAnimationFrame(sweepId); sweepId = 0; }
    }
    // The visitor has used the slider: the one-time hint must not run later and move it.
    function userTouched() { swept = true; stopSweep(); }
    function ease(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
    function sweep() {
      if (swept || reduce.matches) { swept = true; return; }
      swept = true;
      var stops = [50, 24, 66, 50];
      var spans = [800, 1000, 700];
      var total = spans[0] + spans[1] + spans[2];
      var start = 0;
      function frame(now) {
        if (!start) start = now;
        var t = now - start;
        if (t >= total) { setPos(50, false); sweepId = 0; return; }
        var i = 0, acc = 0;
        while (i < spans.length - 1 && t > acc + spans[i]) { acc += spans[i]; i++; }
        var k = ease(Math.min(1, (t - acc) / spans[i]));
        setPos(stops[i] + (stops[i + 1] - stops[i]) * k, false);
        sweepId = requestAnimationFrame(frame);
      }
      sweepId = requestAnimationFrame(frame);
    }

    /* ---- pointer dragging ---- */
    function onDown(e) {
      if (e.button !== undefined && e.button !== 0) return;
      stopSweep();
      var onGrip = grip.contains(e.target);
      if (onGrip) swept = true;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, active: onGrip, offset: onGrip ? pos - posFromEvent(e) : 0 };
      if (onGrip) {
        stage.classList.add('compare-dragging');
        stage.classList.remove('compare-smooth');
      }
      try { stage.setPointerCapture(e.pointerId); } catch (err) { /* older browsers */ }
    }
    function onMove(e) {
      if (!drag || e.pointerId !== drag.id) return;
      if (!drag.active) {
        var dx = Math.abs(e.clientX - drag.x), dy = Math.abs(e.clientY - drag.y);
        if (dx < 6 || dx < dy) return;   // wait for a clear sideways move, so page scrolling is left alone
        drag.active = true;
        swept = true;
        stage.classList.add('compare-dragging');
      }
      setPos(posFromEvent(e) + drag.offset, false);
    }
    function endDrag(e, cancelled) {
      if (!drag || e.pointerId !== drag.id) return;
      var wasActive = drag.active;
      var moved = Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y);
      drag = null;
      stage.classList.remove('compare-dragging');
      try { stage.releasePointerCapture(e.pointerId); } catch (err) { /* not captured */ }
      if (!cancelled && !wasActive && moved < 8) { swept = true; setPos(posFromEvent(e), !reduce.matches); }   // a plain tap jumps there
    }

    stage.addEventListener('pointerdown', onDown);
    stage.addEventListener('pointermove', onMove);
    stage.addEventListener('pointerup', function (e) { endDrag(e, false); });
    stage.addEventListener('pointercancel', function (e) { endDrag(e, true); });
    stage.addEventListener('dragstart', function (e) { e.preventDefault(); });

    /* ---- keyboard ---- */
    grip.addEventListener('keydown', function (e) {
      var next = null;
      switch (e.key) {
        case 'ArrowLeft': case 'ArrowDown': next = pos - 5; break;
        case 'ArrowRight': case 'ArrowUp': next = pos + 5; break;
        case 'PageDown': next = pos - 20; break;
        case 'PageUp': next = pos + 20; break;
        case 'Home': next = 0; break;
        case 'End': next = 100; break;
        default: return;
      }
      e.preventDefault();
      userTouched();
      setPos(next, !reduce.matches);
    });

    /* ---- scene tabs ---- */
    function label(name) { return name === 'office' ? 'office scene' : 'home scene'; }
    function showScene(name, focus) {
      scene = name;
      tabs.forEach(function (t) {
        var on = t.getAttribute('data-compare-tab') === name;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
        if (on && focus) t.focus();
      });
      scenes.forEach(function (s) { s.hidden = s.getAttribute('data-compare-scene') !== name; });
      grip.setAttribute('aria-label', 'Before and after divider, ' + label(name));
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () {
        userTouched();
        showScene(t.getAttribute('data-compare-tab'), false);
      });
      t.addEventListener('keydown', function (e) {
        var j = null;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') j = (i + 1) % tabs.length;
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') j = (i - 1 + tabs.length) % tabs.length;
        else if (e.key === 'Home') j = 0;
        else if (e.key === 'End') j = tabs.length - 1;
        if (j === null) return;
        e.preventDefault();
        userTouched();
        showScene(tabs[j].getAttribute('data-compare-tab'), true);
      });
    });

    /* ---- quote button: carry the office choice into the existing form if nothing is picked yet ---- */
    if (cta) {
      cta.addEventListener('click', function () {
        if (scene !== 'office') return;
        var sel = document.getElementById('f-service');
        if (!sel || sel.value !== '') return;
        var has = Array.prototype.some.call(sel.options, function (o) { return o.value === 'Office Package'; });
        if (!has) return;
        sel.value = 'Office Package';
        try { sel.dispatchEvent(new Event('change', { bubbles: true })); } catch (err) { /* ignore */ }
      });
    }

    /* ---- only animate while visible ---- */
    function updateLive() {
      var live = onScreen && !document.hidden && !reduce.matches;
      stage.classList.toggle('compare-live', live);
      if (!live) stopSweep();
    }
    document.addEventListener('visibilitychange', updateLive);
    if (reduce.addEventListener) reduce.addEventListener('change', updateLive);

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          onScreen = en.isIntersecting;
          updateLive();
          if (en.isIntersecting && en.intersectionRatio >= 0.55 && !swept && !drag && !document.hidden) sweep();
        });
      }, { threshold: [0, 0.55] }).observe(stage);
    } else {
      onScreen = true;
      updateLive();
    }

    setPos(50, false);
    showScene('home', false);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
