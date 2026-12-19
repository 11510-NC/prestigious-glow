/* Prestigious Glow: growth module (prefix "growth-"). Vanilla JS, no globals. */
(function () {
  'use strict';

  // ---- Customer reviews ----
  // They come from the app: the owner approves them there (live.js fills this list).
  // Only add words a real customer actually gave you, with their permission.
  // Each entry has this shape:
  //   {
  //     name:  'NAME TO SHOW, as the customer wants it displayed',
  //     text:  'THE REVIEW, in the customer\'s own words',
  //     place: 'OPTIONAL SHORT NOTE, such as the kind of job (leave \'\' to hide)'
  //   }
  const REVIEWS = [];
  // -----------------------------------------------

  var doc = document;
  var root = doc.documentElement;
  var hasIO = 'IntersectionObserver' in window;
  var motionQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  function reduced() { return !!(motionQuery && motionQuery.matches); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function each(list, fn) { Array.prototype.forEach.call(list, fn); }
  function safe(fn) { try { fn(); } catch (err) { if (window.console && console.warn) console.warn('growth:', err); } }

  /* =========================================================
     B. Open-now badge
     (There is no offer countdown: the business has not given an end date
     for the offer, so the page must not show a deadline.)
     ========================================================= */
  var badges = [];
  var clockTimer = 0;

  // ---- Days the business is closed although it would normally be open ----
  // Add public holidays and other closed days here as 'YYYY-MM-DD' (Charlotte dates),
  // for example '2026-12-25'. On these days the badge says Closed instead of Open now.
  var CLOSED_DATES = [];
  // ---------------------------------------------------------------

  // Business hours in Charlotte time, as [open, close] minutes after midnight, Sunday first.
  // null means closed that day. Monday to Friday 9:00 am to 5:00 pm, Saturday 10:00 am to 4:00 pm.
  var HOURS = [null, [540, 1020], [540, 1020], [540, 1020], [540, 1020], [540, 1020], [600, 960]];
  function clock(mins) {
    var h = Math.floor(mins / 60), m = mins % 60;
    return ((h % 12) || 12) + ':' + (m < 10 ? '0' : '') + m + (h < 12 ? ' am' : ' pm');
  }
  var DAY_INDEX = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  var DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var bizFormat = null;
  try {
    bizFormat = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/New_York', weekday: 'short',
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: 'numeric', minute: 'numeric', hourCycle: 'h23'
    });
  } catch (err) { bizFormat = null; }

  function businessNow(now) {
    if (!bizFormat || !bizFormat.formatToParts) return null;
    var day = -1, hour = -1, minute = -1, y = NaN, mo = NaN, d = NaN;
    bizFormat.formatToParts(now).forEach(function (p) {
      if (p.type === 'weekday') day = DAY_INDEX[p.value];
      else if (p.type === 'hour') hour = parseInt(p.value, 10) % 24;
      else if (p.type === 'minute') minute = parseInt(p.value, 10);
      else if (p.type === 'year') y = parseInt(p.value, 10);
      else if (p.type === 'month') mo = parseInt(p.value, 10);
      else if (p.type === 'day') d = parseInt(p.value, 10);
    });
    if (day == null || day < 0 || isNaN(hour) || hour < 0 || isNaN(minute) || minute < 0) return null;
    if (isNaN(y) || isNaN(mo) || isNaN(d)) return null;
    return { day: day, mins: hour * 60 + minute, y: y, mo: mo, d: d };
  }

  function ymd(y, mo, d) { return y + '-' + pad(mo) + '-' + pad(d); }
  function isOpenDay(dow, key) {
    return !!HOURS[dow] && !(Array.isArray(CLOSED_DATES) && CLOSED_DATES.indexOf(key) !== -1);
  }
  // The next day the business opens after the Charlotte date in t, looking up to two weeks ahead.
  function nextOpenDay(t) {
    for (var i = 1; i <= 14; i++) {
      var dt = new Date(Date.UTC(t.y, t.mo - 1, t.d + i));
      if (isOpenDay(dt.getUTCDay(), ymd(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate()))) {
        return { offset: i, dow: dt.getUTCDay() };
      }
    }
    return null;
  }

  function openStatus(now) {
    var t = businessNow(now);
    if (!t) return null;
    var openToday = isOpenDay(t.day, ymd(t.y, t.mo, t.d));
    var hrs = HOURS[t.day];
    if (openToday && t.mins >= hrs[0] && t.mins < hrs[1]) {
      return { open: true, state: 'Open now', detail: ', until ' + clock(hrs[1]) };
    }
    var when = '', at = 0;
    if (openToday && t.mins < hrs[0]) { when = 'today'; at = hrs[0]; }
    else {
      var n = nextOpenDay(t);
      if (n) at = HOURS[n.dow][0];
      if (n && n.offset === 1) when = 'tomorrow';
      else if (n && n.offset < 7) when = DAY_NAMES[n.dow];
    }
    return { open: false, state: 'Closed', detail: when ? ', opens ' + when + ' ' + clock(at) : '' };
  }

  function renderBadges(now) {
    if (!badges.length) return;
    var st = openStatus(now);
    badges.forEach(function (b) {
      if (!st) { b.hidden = true; return; }
      var state = b.querySelector('.growth-open-state'), detail = b.querySelector('.growth-open-detail');
      if (state && state.textContent !== st.state) state.textContent = st.state;
      if (detail && detail.textContent !== st.detail) detail.textContent = st.detail;
      b.classList.toggle('growth-is-open', st.open);
      b.classList.toggle('growth-is-closed', !st.open);
      b.hidden = false;
    });
  }

  function tick() {
    safe(function () { renderBadges(new Date()); });
  }

  function scheduleClock() {
    clearTimeout(clockTimer);
    if (doc.hidden || !badges.length) return;                 // paused while the tab is hidden
    var wait = 60000 - (Date.now() % 60000);                  // once a minute, on the minute
    clockTimer = setTimeout(function () { tick(); scheduleClock(); }, wait + 15);
  }

  function initClock() {
    each(doc.querySelectorAll('[data-growth-open]'), function (el) { badges.push(el); });
    if (!badges.length) return;
    tick();
    doc.addEventListener('visibilitychange', function () {
      if (!doc.hidden) tick();
      scheduleClock();
    });
    scheduleClock();
  }

  /* =========================================================
     C. Share with a friend
     ========================================================= */
  var toastEl = null, toastTimer = 0;

  // The live region is added empty, ahead of time, so screen readers already know it
  // when the first message is written into it.
  function ensureToast() {
    if (toastEl) return;
    toastEl = doc.createElement('div');
    toastEl.className = 'growth-toast';
    toastEl.setAttribute('role', 'status');
    toastEl.setAttribute('aria-live', 'polite');
    doc.body.appendChild(toastEl);
  }

  function toast(message) {
    if (!toastEl) { ensureToast(); void toastEl.offsetWidth; }
    toastEl.textContent = message;
    toastEl.classList.add('growth-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('growth-show'); }, 2600);
  }

  function legacyCopy(text) {
    var ok = false, ta = doc.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.setAttribute('aria-hidden', 'true');
    ta.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;';
    doc.body.appendChild(ta);
    try { ta.select(); ta.setSelectionRange(0, text.length); ok = doc.execCommand('copy'); } catch (err) { ok = false; }
    doc.body.removeChild(ta);
    return ok;
  }

  function copyLink(url, btn) {
    function done(ok) {
      toast(ok ? 'Link copied' : 'Could not copy the link');
      if (btn && btn.focus) btn.focus();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () { done(true); }, function () { done(legacyCopy(url)); });
    } else {
      done(legacyCopy(url));
    }
  }

  function initShare() {
    var buttons = doc.querySelectorAll('[data-growth-share]');
    if (buttons.length) ensureToast();
    each(buttons, function (btn) {
      btn.addEventListener('click', function () {
        var url = location.href;
        var data = {
          title: 'Prestigious Glow Cleaning',
          text: 'Home and office cleaning in Charlotte, North Carolina. Quotes are free.',
          url: url
        };
        if (navigator.share) {
          var p;
          try { p = navigator.share(data); } catch (err) { p = null; }
          if (p && p.then) {
            p.then(function () {}, function (err) {
              if (!err || err.name !== 'AbortError') copyLink(url, btn);   // closing the share sheet is not an error
            });
            return;
          }
        }
        copyLink(url, btn);
      });
    });
  }

  // The approved reviews arrive from the server once (live.js).
  doc.addEventListener('glow-reviews', function (e) { if (!REVIEWS.length) { REVIEWS.push.apply(REVIEWS, e.detail); safe(initReviews); } });

  /* =========================================================
     D. Reviews carousel (renders nothing while REVIEWS is empty)
     ========================================================= */
  var QUOTE_SVG = '<svg class="growth-review-mark" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">' +
    '<path d="M4 18c0-6 3.500-10.500 9-12l1 2.500C10.500 10 9 12.500 9 15h4v9H4zM18 18c0-6 3.500-10.500 9-12l1 2.500C24.500 10 23 12.500 23 15h4v9h-9z"/></svg>';

  function initReviews() {
    var section = doc.querySelector('[data-growth-reviews]');
    if (!section) return;
    var items = (Array.isArray(REVIEWS) ? REVIEWS : []).filter(function (r) {
      return r && typeof r.text === 'string' && r.text.trim() && typeof r.name === 'string' && r.name.trim();
    });
    var view = section.querySelector('[data-growth-reviews-view]');
    var track = section.querySelector('[data-growth-reviews-track]');
    if (!items.length || !view || !track) return;

    var nav = section.querySelector('[data-growth-reviews-nav]');
    var dotsBox = section.querySelector('[data-growth-reviews-dots]');
    var prev = section.querySelector('[data-growth-reviews-prev]');
    var next = section.querySelector('[data-growth-reviews-next]');

    items.forEach(function (r, i) {
      var li = doc.createElement('li');
      li.className = 'growth-review';
      li.setAttribute('role', 'group');
      li.setAttribute('aria-roledescription', 'slide');
      li.setAttribute('aria-label', 'Review ' + (i + 1) + ' of ' + items.length);
      li.innerHTML = QUOTE_SVG;
      if (r.stars >= 1 && r.stars <= 5) {
        var stars = doc.createElement('div');
        stars.className = 'growth-review-stars';
        stars.setAttribute('role', 'img');
        stars.setAttribute('aria-label', r.stars + ' of 5 stars');
        stars.textContent = '★★★★★☆☆☆☆☆'.slice(5 - r.stars, 10 - r.stars);
        li.appendChild(stars);
      }
      var q = doc.createElement('blockquote');
      q.className = 'growth-review-text';
      q.textContent = r.text.trim();
      var by = doc.createElement('div');
      by.className = 'growth-review-by';
      var name = doc.createElement('span');
      name.className = 'growth-review-name';
      name.textContent = r.name.trim();
      by.appendChild(name);
      if (typeof r.place === 'string' && r.place.trim()) {
        var place = doc.createElement('span');
        place.className = 'growth-review-place';
        place.textContent = r.place.trim();
        by.appendChild(place);
      }
      li.appendChild(q);
      li.appendChild(by);
      track.appendChild(li);
    });
    section.hidden = false;

    var index = 0, max = 0, step = 0, timer = 0;
    var hover = false, focused = false, dragPause = false, inView = !hasIO, dots = [];

    function perView() {
      var v = parseInt(getComputedStyle(track).getPropertyValue('--growth-per'), 10);
      return v > 0 ? v : 1;
    }
    function place(offsetPx) {
      track.style.transform = 'translate3d(' + (-(index * step) + (offsetPx || 0)) + 'px,0,0)';
    }
    function update() {
      place(0);
      dots.forEach(function (d, i) {
        if (i === index) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current');
      });
      each(track.children, function (li, i) {
        var shown = i >= index && i < index + perView();
        if (shown) li.removeAttribute('aria-hidden'); else li.setAttribute('aria-hidden', 'true');
      });
    }
    function go(i) {
      if (max <= 0) { index = 0; update(); return; }
      index = i > max ? 0 : (i < 0 ? max : i);
      update();
    }
    function measure() {
      var first = track.children[0];
      if (!first) return;
      var gap = parseFloat(getComputedStyle(track).columnGap) || 0;
      step = first.getBoundingClientRect().width + gap;
      var newMax = Math.max(0, items.length - perView());
      if (newMax !== max || dots.length !== newMax + 1) {
        max = newMax;
        if (dotsBox) {
          dotsBox.textContent = '';
          dots = [];
          for (var i = 0; i <= max && max > 0; i++) {
            var b = doc.createElement('button');
            b.type = 'button';
            b.className = 'growth-reviews-dot';
            b.setAttribute('aria-label', 'Go to review ' + (i + 1));
            b.addEventListener('click', (function (n) { return function () { go(n); }; })(i));
            dotsBox.appendChild(b);
            dots.push(b);
          }
        }
        if (nav) nav.hidden = max <= 0;
      }
      if (index > max) index = max;
      update();
      autoplay();
    }

    function autoplay() {
      clearInterval(timer);
      timer = 0;
      var run = max > 0 && inView && !hover && !focused && !dragPause && !doc.hidden && !reduced();
      track.setAttribute('aria-live', run ? 'off' : 'polite');
      if (run) timer = setInterval(function () { go(index + 1); }, 6000);
    }

    if (prev) prev.addEventListener('click', function () { go(index - 1); });
    if (next) next.addEventListener('click', function () { go(index + 1); });
    view.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(index - 1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); go(index + 1); }
    });
    section.addEventListener('mouseenter', function () { hover = true; autoplay(); });
    section.addEventListener('mouseleave', function () { hover = false; autoplay(); });
    section.addEventListener('focusin', function () { focused = true; autoplay(); });
    section.addEventListener('focusout', function () { focused = false; autoplay(); });
    doc.addEventListener('visibilitychange', autoplay);
    if (motionQuery && motionQuery.addEventListener) motionQuery.addEventListener('change', autoplay);
    if (hasIO) {
      new IntersectionObserver(function (entries) {
        inView = entries[entries.length - 1].isIntersecting;
        autoplay();
      }, { threshold: 0.25 }).observe(view);
    }

    // Swipe / drag
    var startX = 0, startY = 0, dx = 0, tracking = false, dragging = false, pid = null;
    function endDrag(commit) {
      if (!tracking) return;
      tracking = false;
      track.classList.remove('growth-dragging');
      if (dragging && commit && Math.abs(dx) > 40 && max > 0) {
        if (dx < 0) index = Math.min(max, index + 1); else index = Math.max(0, index - 1);
      }
      dragging = false;
      dragPause = false;
      update();
      autoplay();
    }
    if (window.PointerEvent) {
      view.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        tracking = true; dragging = false; dx = 0; startX = e.clientX; startY = e.clientY; pid = e.pointerId;
      });
      view.addEventListener('pointermove', function (e) {
        if (!tracking || e.pointerId !== pid) return;
        dx = e.clientX - startX;
        if (!dragging) {
          if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(e.clientY - startY)) return;
          dragging = true;
          dragPause = true;
          autoplay();
          track.classList.add('growth-dragging');
          try { view.setPointerCapture(pid); } catch (err) { /* not fatal */ }
        }
        var pull = dx;
        if ((index === 0 && dx > 0) || (index === max && dx < 0)) pull = dx / 3;   // soft edge
        place(pull);
      });
      view.addEventListener('pointerup', function (e) { if (e.pointerId === pid) endDrag(true); });
      view.addEventListener('pointercancel', function (e) { if (e.pointerId === pid) endDrag(false); });
    }

    var resizeTimer = 0;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(measure, 120);
    });
    measure();
  }

  /* =========================================================
     E. Hero life
     ========================================================= */
  var SPARK_SVG = '<svg viewBox="0 0 64 64" fill="currentColor" aria-hidden="true">' +
    '<path d="M32 2c3 18 12 27 30 30-18 3-27 12-30 30-3-18-12-27-30-30 18-3 27-12 30-30z"/></svg>';

  function initHero() {
    var hero = doc.querySelector('.hero');
    if (!hero || hero.querySelector('.growth-hero-fx')) return;

    var fx = doc.createElement('div');
    fx.className = 'growth-hero-fx';
    fx.setAttribute('aria-hidden', 'true');
    var html = '';
    for (var i = 0; i < 7; i++) html += '<span class="growth-spark">' + SPARK_SVG + '</span>';
    fx.innerHTML = html;
    hero.insertBefore(fx, hero.firstChild);      // sits behind the hero content, which comes later in the DOM

    if (reduced()) return;                        // sparkles stay as a static decoration

    // The whole card floats (not just the image), so the glass overlay that wipe.js adds to it moves with it.
    var art = hero.querySelector('.hero-art');
    if (art) art.classList.add('growth-float');

    // One-time staggered entrance, only when the page opens at the top and the script ran promptly.
    var early = !window.performance || !performance.now || performance.now() < 4000;
    var scrolled = (window.pageYOffset || root.scrollTop || 0) > 40;
    // When wipe.js is playing its wipe-clean opening it owns the hero entrance (it marks the hero
    // with data-wipe="intro"), so this simpler entrance stays out of its way.
    var wiping = hero.getAttribute('data-wipe') === 'intro';
    if (early && !scrolled && !wiping) {
      var parts = [
        hero.querySelector('.eyebrow'), hero.querySelector('h1'),
        hero.querySelector('.lead'), hero.querySelector('.cta'), art
      ];
      var n = 0;
      parts.forEach(function (el) {
        if (!el) return;
        el.style.animationDelay = (n * 110) + 'ms';
        el.classList.add('growth-enter');
        n++;
        el.addEventListener('animationend', function done(e) {
          if (e.target !== el) return;
          el.removeEventListener('animationend', done);
          el.classList.remove('growth-enter');
          el.style.animationDelay = '';
        });
      });
    }

    if (hasIO) {
      new IntersectionObserver(function (entries) {
        hero.classList.toggle('growth-paused', !entries[entries.length - 1].isIntersecting);
      }).observe(hero);
    }
  }

  /* =========================================================
     F. Scroll progress + back to top
     ========================================================= */
  function initScroll() {
    var header = doc.querySelector('header.site');
    var prog = doc.createElement('div');
    prog.className = 'growth-progress' + (header ? '' : ' growth-progress--fixed');
    prog.setAttribute('aria-hidden', 'true');
    var bar = doc.createElement('span');
    bar.className = 'growth-progress-bar';
    prog.appendChild(bar);
    (header || doc.body).appendChild(prog);

    var top = doc.createElement('button');
    top.type = 'button';
    top.className = 'growth-top';
    top.setAttribute('aria-label', 'Back to top');
    top.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5.500 11.500L12 5l6.500 6.500"/></svg>';
    doc.body.appendChild(top);                    // after .quote-bar, so the CSS sibling rule can lift it
    top.addEventListener('click', function () {
      try { window.scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' }); }
      catch (err) { window.scrollTo(0, 0); }
      var brand = doc.querySelector('header.site .brand');
      if (brand && brand.focus) { try { brand.focus({ preventScroll: true }); } catch (err2) { /* older browsers */ } }
    });

    var queued = false;
    function paint() {
      queued = false;
      var y = window.pageYOffset || root.scrollTop || 0;
      var range = Math.max(1, root.scrollHeight - window.innerHeight);
      var ratio = Math.min(1, Math.max(0, y / range));
      bar.style.transform = 'scaleX(' + ratio.toFixed(4) + ')';
      top.classList.toggle('growth-show', y > window.innerHeight);
    }
    function queue() {
      if (queued) return;
      queued = true;
      (window.requestAnimationFrame || function (f) { return setTimeout(f, 16); })(paint);
    }
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    window.addEventListener('load', queue);
    paint();
  }

  /* =========================================================
     G. FAQ: smooth open / close
     ========================================================= */
  function initFaq() {
    each(doc.querySelectorAll('.faq details'), function (d) {
      var summary = d.querySelector('summary');
      if (!summary || typeof d.animate !== 'function') return;
      var anim = null, mode = '';                 // mode: '', 'opening' or 'closing'

      function finish(open) {
        d.open = open;
        anim = null; mode = '';
        d.classList.remove('growth-closing');
        d.style.height = ''; d.style.overflow = '';
      }
      function run(from, to, open) {
        if (anim) { anim.onfinish = null; anim.oncancel = null; anim.cancel(); }
        mode = open ? 'opening' : 'closing';
        d.classList.toggle('growth-closing', !open);
        d.style.overflow = 'hidden';
        anim = d.animate({ height: [from + 'px', to + 'px'] }, { duration: 260, easing: 'ease' });
        var mine = anim;
        anim.onfinish = function () { finish(open); };
        anim.oncancel = function () { finish(d.open); };
        // Safety net: if the animation clock is stalled, still land on the final state.
        setTimeout(function () {
          if (anim !== mine) return;
          mine.onfinish = null; mine.oncancel = null;
          try { mine.cancel(); } catch (err) { /* already done */ }
          finish(open);
        }, 420);
      }

      // Enter and Space on a <summary> fire a click, so keyboard use is unchanged.
      summary.addEventListener('click', function (e) {
        if (e.defaultPrevented || reduced()) return;   // reduced motion: plain native toggle
        e.preventDefault();
        var from = d.offsetHeight;
        var frame = d.offsetHeight - d.clientHeight;   // top + bottom border
        if (mode === 'closing' || !d.open) {
          if (anim) { anim.onfinish = null; anim.oncancel = null; anim.cancel(); anim = null; }
          d.open = true;
          d.style.height = '';
          var full = d.offsetHeight;                   // natural open height, measured before paint
          run(from, full, true);
        } else {
          run(from, summary.offsetHeight + frame, false);
        }
      });
    });
  }

  /* =========================================================
     Boot
     ========================================================= */
  function boot() {
    doc.addEventListener('visibilitychange', function () {
      root.classList.toggle('growth-tab-hidden', doc.hidden);
    });
    safe(initHero);
    safe(initClock);
    safe(initShare);
    safe(initReviews);
    safe(initScroll);
    safe(initFaq);
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
