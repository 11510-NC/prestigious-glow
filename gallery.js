/* Gallery: sliding row and a lightbox for the social posts. No globals. */
(function () {
  var doc = document, root = doc.getElementById('gallery');
  if (!root) return;
  var items = [].slice.call(root.querySelectorAll('.gallery-item'));
  var box = doc.getElementById('gallery-box');
  if (!items.length) return;

  // Sliding row: arrows scroll by roughly one screenful and disable at the ends
  var row = root.querySelector('.gallery-row'), nav = root.querySelector('.gallery-nav');
  if (row && nav) {
    var prev = nav.querySelector('.gallery-arrow-prev'), next = nav.querySelector('.gallery-arrow-next'), tick = 0;
    var sync = function () {
      tick = 0;
      var max = row.scrollWidth - row.clientWidth;
      nav.hidden = max <= 4;
      prev.disabled = row.scrollLeft <= 4;
      next.disabled = row.scrollLeft >= max - 4;
    };
    var queue = function () { if (!tick) tick = requestAnimationFrame(sync); };
    var step = function (dir) {
      var smooth = !(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
      row.scrollBy({ left: dir * Math.max(282, row.clientWidth * 0.8), behavior: smooth ? 'smooth' : 'auto' });
    };
    prev.addEventListener('click', function () { step(-1); });
    next.addEventListener('click', function () { step(1); });
    row.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    sync();
  }

  if (!box || typeof box.showModal !== 'function') return;   // old browsers: thumbnails only
  var img = box.querySelector('.gallery-stage img'), count = box.querySelector('.gallery-count');
  var index = 0, opener = null;

  function show(i) {
    index = (i + items.length) % items.length;
    var btn = items[index].querySelector('button'), thumb = btn.querySelector('img');
    img.src = btn.getAttribute('data-full');
    img.alt = thumb.alt;
    count.textContent = (index + 1) + ' of ' + items.length;
  }
  items.forEach(function (li, i) {
    var btn = li.querySelector('button');
    if (!btn) return;
    btn.addEventListener('click', function () { opener = btn; show(i); box.showModal(); });
  });
  box.querySelector('.gallery-prev').addEventListener('click', function () { show(index - 1); });
  box.querySelector('.gallery-next').addEventListener('click', function () { show(index + 1); });
  box.querySelector('.gallery-close').addEventListener('click', function () { box.close(); });
  box.addEventListener('click', function (e) { if (e.target === box || e.target.classList.contains('gallery-stage')) box.close(); });
  box.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') { show(index - 1); e.preventDefault(); }
    else if (e.key === 'ArrowRight') { show(index + 1); e.preventDefault(); }
  });
  box.addEventListener('close', function () { img.removeAttribute('src'); if (opener) opener.focus(); });

  var x0 = null;
  box.addEventListener('touchstart', function (e) { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
  box.addEventListener('touchend', function (e) {
    if (x0 === null) return;
    var dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 50) show(index + (dx < 0 ? 1 : -1));
  }, { passive: true });
})();
