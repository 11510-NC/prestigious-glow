/* "Build your clean" planner. No globals, no dependencies. */
(function () {
  'use strict';

  var root = document.getElementById('planner');
  var card = document.getElementById('planner-card');
  if (!root || !card) return;

  var STORE_KEY = 'planner-state';
  var STEP_NAMES = ['Space', 'Size', 'Services', 'How often', 'Your plan'];
  var LAST = STEP_NAMES.length;
  var BEDS = ['Studio', '1', '2', '3', '4', '5+'];
  var BATHS = ['1', '2', '3', '4+'];
  var SIZES = ['Small suite', 'One floor', 'Multiple floors'];
  var FREQS = ['One time', 'Weekly', 'Every two weeks', 'Monthly'];
  var EXTRAS = ['Window Wash', 'Vacuum', 'Carpet Steam', 'Regular cleaning', 'Deep cleaning', 'Move-in / move-out cleaning'];
  var OFFICE_PACKAGE = 'Office Package';
  var MSG_START = '--- My cleaning plan ---';
  var MSG_END = '--- End of plan ---';

  function $(id) { return document.getElementById(id); }
  function all(sel) { return Array.prototype.slice.call(card.querySelectorAll(sel)); }

  var els = {
    label: $('planner-progress-label'),
    bar: $('planner-bar'),
    fill: $('planner-bar-fill'),
    back: $('planner-back'),
    next: $('planner-next'),
    hint: $('planner-hint'),
    reset: $('planner-reset'),
    send: $('planner-send'),
    status: $('planner-status'),
    services: $('planner-services'),
    sizeHome: $('planner-size-home'),
    sizeOffice: $('planner-size-office'),
    bedsValue: $('planner-beds-value'),
    bathsValue: $('planner-baths-value'),
    sumSpace: $('planner-sum-space'),
    sumSize: $('planner-sum-size'),
    sumServices: $('planner-sum-services'),
    sumFreq: $('planner-sum-freq'),
    caption: $('planner-art-caption'),
    nojs: $('planner-nojs')
  };
  var panels = all('[data-planner-panel]');
  var dots = all('.planner-dot');
  var sparks = all('.planner-spark');
  if (!panels.length) return;

  var reduceMotion = false;
  try { reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}

  function freshState() {
    return { step: 1, reached: 1, space: '', beds: 2, baths: 0, size: '', services: [], freq: '' };
  }
  var state = freshState();

  /* ---------- storage ---------- */
  function save() {
    try { window.sessionStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) {}
  }
  function load() {
    var raw = null, data = null;
    try { raw = window.sessionStorage.getItem(STORE_KEY); } catch (e) {}
    if (!raw) return;
    try { data = JSON.parse(raw); } catch (e) { return; }
    if (!data || typeof data !== 'object') return;
    var s = freshState();
    if (data.space === 'home' || data.space === 'office') s.space = data.space;
    if (typeof data.beds === 'number' && BEDS[data.beds] !== undefined) s.beds = data.beds;
    if (typeof data.baths === 'number' && BATHS[data.baths] !== undefined) s.baths = data.baths;
    if (SIZES.indexOf(data.size) !== -1) s.size = data.size;
    if (FREQS.indexOf(data.freq) !== -1) s.freq = data.freq;
    if (Array.isArray(data.services)) {
      var allowed = serviceOptions(s.space);
      s.services = allowed.filter(function (name) { return data.services.indexOf(name) !== -1; });
    }
    var step = parseInt(data.step, 10);
    var reached = parseInt(data.reached, 10);
    s.step = step >= 1 && step <= LAST ? step : 1;
    s.reached = reached >= 1 && reached <= LAST ? reached : s.step;
    state = s;
    // Never land on a step whose earlier answers are missing.
    var limit = firstIncomplete();
    if (state.step > limit) state.step = limit;
    if (state.reached > limit) state.reached = limit;
    if (state.reached < state.step) state.reached = state.step;
  }

  /* ---------- model helpers ---------- */
  function serviceOptions(space) {
    return space === 'office' ? [OFFICE_PACKAGE].concat(EXTRAS) : EXTRAS.slice();
  }
  function stepComplete(n) {
    if (n === 1) return !!state.space;
    if (n === 2) return state.space === 'home' || !!state.size;
    if (n === 4) return !!state.freq;
    return true;
  }
  function firstIncomplete() {
    for (var i = 1; i < LAST; i++) { if (!stepComplete(i)) return i; }
    return LAST;
  }
  function sizeText() {
    if (state.space === 'office') return state.size || 'Not chosen yet';
    var beds = BEDS[state.beds], baths = BATHS[state.baths];
    var bedText = beds === 'Studio' ? 'Studio' : beds + (beds === '1' ? ' bedroom' : ' bedrooms');
    var bathText = baths + (baths === '1' ? ' bathroom' : ' bathrooms');
    return bedText + ', ' + bathText;
  }
  function serviceLabel(name) {
    return name === OFFICE_PACKAGE
      ? 'Office Package (window wash, vacuum, carpet steam, garbage disposal)'
      : name;
  }
  function servicesText() {
    if (!state.services.length) return 'Not sure yet. Please help me choose.';
    return state.services.map(serviceLabel).join(', ');
  }
  function spaceText() {
    return state.space === 'office' ? 'Office' : state.space === 'home' ? 'Home' : 'Not chosen yet';
  }
  function sparkleCount() {
    var n = 0;
    if (state.space) n += 1;
    if (state.reached >= 3 && stepComplete(2)) n += 1;
    n += Math.min(state.services.length, 4);
    if (state.freq) n += 1;
    if (state.reached >= LAST && firstIncomplete() === LAST) n += 1;
    return Math.min(n, sparks.length);
  }

  /* ---------- rendering ---------- */
  function setPressed(btn, on) { btn.setAttribute('aria-pressed', on ? 'true' : 'false'); }

  function buildServiceChips() {
    if (!els.services) return;
    var options = serviceOptions(state.space);
    while (els.services.firstChild) els.services.removeChild(els.services.firstChild);
    options.forEach(function (name) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'planner-chip';
      b.setAttribute('data-planner-service', name);
      b.textContent = name;
      setPressed(b, state.services.indexOf(name) !== -1);
      els.services.appendChild(b);
    });
  }

  function render() {
    var step = state.step;
    card.setAttribute('data-step', String(step));
    card.setAttribute('data-space', state.space);
    card.setAttribute('data-shine',
      state.services.indexOf('Window Wash') !== -1 || state.services.indexOf(OFFICE_PACKAGE) !== -1 ? '1' : '0');
    card.setAttribute('data-steam',
      state.services.indexOf('Carpet Steam') !== -1 || state.services.indexOf(OFFICE_PACKAGE) !== -1 ? '1' : '0');

    // progress
    if (els.label) els.label.textContent = 'Step ' + step + ' of ' + LAST + ': ' + STEP_NAMES[step - 1];
    if (els.bar) els.bar.setAttribute('aria-valuenow', String(step));
    if (els.fill) els.fill.style.transform = 'scaleX(' + ((step - 1) / (LAST - 1)) + ')';
    dots.forEach(function (d, i) {
      d.classList.toggle('planner-done', i + 1 < step);
      d.classList.toggle('planner-current', i + 1 === step);
    });

    // step 1
    all('[data-planner-space]').forEach(function (b) {
      setPressed(b, b.getAttribute('data-planner-space') === state.space);
    });

    // step 2
    if (els.sizeHome) els.sizeHome.hidden = state.space === 'office';
    if (els.sizeOffice) els.sizeOffice.hidden = state.space !== 'office';
    if (els.bedsValue) els.bedsValue.textContent = BEDS[state.beds];
    if (els.bathsValue) els.bathsValue.textContent = BATHS[state.baths];
    all('[data-planner-stepper]').forEach(function (b) {
      var which = b.getAttribute('data-planner-stepper');
      var dir = parseInt(b.getAttribute('data-planner-dir'), 10);
      var list = which === 'beds' ? BEDS : BATHS;
      var idx = state[which] + dir;
      b.disabled = idx < 0 || idx > list.length - 1;
    });
    all('[data-planner-size]').forEach(function (b) {
      setPressed(b, b.getAttribute('data-planner-size') === state.size);
    });

    // step 3
    all('[data-planner-service]').forEach(function (b) {
      setPressed(b, state.services.indexOf(b.getAttribute('data-planner-service')) !== -1);
    });

    // step 4
    all('[data-planner-freq]').forEach(function (b) {
      setPressed(b, b.getAttribute('data-planner-freq') === state.freq);
    });

    // step 5
    if (els.sumSpace) els.sumSpace.textContent = spaceText();
    if (els.sumSize) els.sumSize.textContent = sizeText();
    if (els.sumServices) els.sumServices.textContent = servicesText();
    if (els.sumFreq) els.sumFreq.textContent = state.freq || 'Not chosen yet';

    // nav
    var ok = stepComplete(step);
    if (els.back) els.back.disabled = step === 1;
    if (els.next) {
      els.next.hidden = step === LAST;
      els.next.disabled = !ok;
      els.next.textContent = step === LAST - 1 ? 'See my plan' : 'Next';
    }
    if (els.hint) els.hint.textContent = ok || step === LAST ? '' : 'Pick one to continue.';
    if (els.reset) els.reset.hidden = step === 1 && !state.space;

    // illustration
    var count = sparkleCount();
    sparks.forEach(function (s, i) { s.classList.toggle('planner-on', i < count); });
    if (els.caption) {
      els.caption.textContent = count >= sparks.length
        ? 'Looking bright. Your plan is ready to send.'
        : 'Every choice adds a little more sparkle.';
    }
  }

  function showPanel(dir, moveFocus) {
    var active = null;
    panels.forEach(function (p) {
      var on = parseInt(p.getAttribute('data-planner-panel'), 10) === state.step;
      p.classList.remove('planner-in-fwd', 'planner-in-back');
      p.hidden = !on;
      if (on) active = p;
    });
    if (!active) return;
    if (dir && !reduceMotion) {
      void active.offsetWidth; // restart the animation
      active.classList.add(dir > 0 ? 'planner-in-fwd' : 'planner-in-back');
    }
    if (moveFocus) {
      var heading = active.querySelector('.planner-q');
      if (heading) {
        try { heading.focus({ preventScroll: true }); } catch (e) { heading.focus(); }
      }
      // Keep the top of the planner in view on small screens.
      var rect = card.getBoundingClientRect();
      if (rect.top < 0) {
        try {
          card.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
        } catch (e) { card.scrollIntoView(true); }
      }
    }
  }

  function go(target, moveFocus) {
    var limit = firstIncomplete();
    var n = Math.max(1, Math.min(target, limit, LAST));
    var dir = n > state.step ? 1 : n < state.step ? -1 : 0;
    state.step = n;
    if (n > state.reached) state.reached = n;
    if (els.status) els.status.textContent = '';
    save();
    render();
    showPanel(dir, moveFocus !== false);
  }

  /* ---------- actions ---------- */
  function chooseSpace(space) {
    if (space !== 'home' && space !== 'office') return;
    if (state.space !== space) {
      state.space = space;
      state.services = space === 'office' ? [OFFICE_PACKAGE] : [];
      state.reached = 1;
      buildServiceChips();
    }
    go(2);
  }

  function nudge(which, dir) {
    var list = which === 'beds' ? BEDS : which === 'baths' ? BATHS : null;
    if (!list) return;
    var idx = state[which] + dir;
    if (idx < 0 || idx > list.length - 1) return;
    state[which] = idx;
    save();
    render();
  }

  function toggleService(name) {
    if (serviceOptions(state.space).indexOf(name) === -1) return;
    var i = state.services.indexOf(name);
    if (i === -1) state.services.push(name); else state.services.splice(i, 1);
    // Keep the saved order the same as the order on screen.
    var order = serviceOptions(state.space);
    state.services.sort(function (a, b) { return order.indexOf(a) - order.indexOf(b); });
    save();
    render();
  }

  function startOver() {
    state = freshState();
    try { window.sessionStorage.removeItem(STORE_KEY); } catch (e) {}
    buildServiceChips();
    render();
    showPanel(-1, true);
  }

  function fire(el, type) {
    var ev;
    try { ev = new Event(type, { bubbles: true }); }
    catch (e) { ev = document.createEvent('Event'); ev.initEvent(type, true, false); }
    el.dispatchEvent(ev);
  }

  function summaryMessage() {
    return [
      MSG_START,
      'Space: ' + spaceText(),
      'Size: ' + sizeText(),
      'Services: ' + servicesText(),
      'How often: ' + (state.freq || 'Not chosen yet'),
      MSG_END
    ].join('\n');
  }

  function sendToQuote() {
    var select = document.getElementById('f-service');
    var msg = document.getElementById('f-msg');
    var form = document.getElementById('quote');
    var name = document.getElementById('f-name');

    if (select) {
      // Mirror the plan: the package if it is in the plan, else a single chosen service.
      // With no clear single choice, leave whatever the visitor already picked in the form.
      var want = '';
      if (state.services.indexOf(OFFICE_PACKAGE) !== -1) want = OFFICE_PACKAGE;
      else if (state.services.length === 1) want = state.services[0];
      var has = !!want && Array.prototype.some.call(select.options, function (o) { return o.value === want; });
      if (has) {
        select.value = want;
        fire(select, 'input');
        fire(select, 'change');
      }
    }

    if (msg) {
      var existing = String(msg.value || '');
      // Replace an earlier plan from this planner, keep everything else the visitor typed.
      var from = existing.indexOf(MSG_START);
      var to = existing.indexOf(MSG_END);
      if (from !== -1 && to > from) {
        existing = existing.slice(0, from) + existing.slice(to + MSG_END.length);
      }
      existing = existing.replace(/^\s+/, '');
      msg.value = summaryMessage() + '\n\n' + existing;
      fire(msg, 'input');
    }

    // The same plan for the form's own boxes and for the app.
    if (form) {
      var spaceBox = document.getElementById('f-space'), oftenBox = document.getElementById('f-often');
      if (spaceBox) spaceBox.value = spaceText() === 'Office' ? 'Office' : 'Home';
      if (oftenBox && state.freq) oftenBox.value = state.freq;
      form.dataset.plan = JSON.stringify(state.space === 'office'
        ? { space: 'Office', services: state.services, size: state.size }
        : { space: 'Home', services: state.services, bedrooms: state.beds, bathrooms: state.baths + 1 });   // Studio counts as 0
    }

    if (els.status) {
      els.status.textContent = form
        ? 'Added to the quote form. Add your name and email, then press Send.'
        : '';
    }

    var target = form || name;
    if (target) {
      try { target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' }); }
      catch (e) { target.scrollIntoView(true); }
    }
    if (name) {
      try { name.focus({ preventScroll: true }); } catch (e) { name.focus(); }
    }
  }

  /* ---------- events ---------- */
  card.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var btn = t.closest('button');
    if (!btn || !card.contains(btn) || btn.disabled) return;

    if (btn.hasAttribute('data-planner-space')) { chooseSpace(btn.getAttribute('data-planner-space')); return; }
    if (btn.hasAttribute('data-planner-stepper')) {
      nudge(btn.getAttribute('data-planner-stepper'), parseInt(btn.getAttribute('data-planner-dir'), 10) || 0);
      return;
    }
    if (btn.hasAttribute('data-planner-size')) {
      var size = btn.getAttribute('data-planner-size');
      if (SIZES.indexOf(size) !== -1) { state.size = size; save(); render(); }
      return;
    }
    if (btn.hasAttribute('data-planner-service')) { toggleService(btn.getAttribute('data-planner-service')); return; }
    if (btn.hasAttribute('data-planner-freq')) {
      var freq = btn.getAttribute('data-planner-freq');
      if (FREQS.indexOf(freq) !== -1) { state.freq = freq; save(); render(); }
      return;
    }
    if (btn.hasAttribute('data-planner-goto')) { go(parseInt(btn.getAttribute('data-planner-goto'), 10) || 1); return; }
    if (btn === els.back) { go(state.step - 1); return; }
    if (btn === els.next) { go(state.step + 1); return; }
    if (btn === els.reset) { startOver(); return; }
    if (btn === els.send) { sendToQuote(); return; }
  });

  /* ---------- run animations only while visible ---------- */
  var inView = !('IntersectionObserver' in window);
  function updateLive() {
    card.classList.toggle('planner-live', inView && !document.hidden && !reduceMotion);
  }
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { inView = en.isIntersecting; });
      updateLive();
    });
    io.observe(card);
  }
  document.addEventListener('visibilitychange', updateLive);

  /* ---------- start ---------- */
  load();
  buildServiceChips();
  card.hidden = false;
  if (els.nojs) els.nojs.hidden = true;
  render();
  showPanel(0, false);
  updateLive();
})();
