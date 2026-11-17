(function () {
  'use strict';

  // ---- Real videos: add your own here when you have footage ----------------
  // Each item becomes a reel at the START of the row, before the animated demos.
  // Shape:
  //   { src: 'videos/window.mp4', poster: 'videos/window.jpg', title: 'Window Wash', caption: 'A short line about the clip.' }
  // Optional: service: 'Window Wash' picks what the quote form preselects
  // (defaults to the title when the title is one of the form's services).
  // Videos start muted and only play while they are on screen.
  const REAL_VIDEOS = [];
  // --------------------------------------------------------------------------

  const section = document.getElementById('clips');
  if (!section) return;
  const row = section.querySelector('.clips-row');
  if (!row) return;

  const SVG_OPEN = '<svg class="clips-art" viewBox="0 0 180 320" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">';
  const STAR = 'M0 -7 C0.9 -1.8 1.8 -0.9 7 0 C1.8 0.9 0.9 1.8 0 7 C-0.9 1.8 -1.8 0.9 -7 0 C-1.8 -0.9 -0.9 -1.8 0 -7Z';

  // ---- small maths helpers ----
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
  const ease = x => x * x * (3 - 2 * x);
  const lerp = (a, b, x) => a + (b - a) * x;
  const backOut = x => { const y = x - 1; return 1 + 2.70158 * y * y * y + 1.70158 * y * y; };
  const n1 = v => Math.round(v * 10) / 10;
  const n2 = v => Math.round(v * 100) / 100;
  function rng(seed) {
    let s = seed >>> 0;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }

  // ---- attribute writers (skip writes that would not change anything) ----
  const cache = new WeakMap();
  function set(el, name, val) {
    if (!el) return;
    let c = cache.get(el);
    if (!c) { c = {}; cache.set(el, c); }
    const v = String(val);
    if (c[name] === v) return;
    c[name] = v;
    el.setAttribute(name, v);
  }
  function tr(el, x, y, sx, sy, rot) {
    let s = 'translate(' + n2(x) + ' ' + n2(y) + ')';
    if (rot) s += ' rotate(' + n2(rot) + ')';
    if (sx !== 1 || sy !== 1) s += ' scale(' + n2(sx) + ' ' + n2(sy) + ')';
    set(el, 'transform', s);
  }
  const op = (el, v) => set(el, 'opacity', n2(clamp(v, 0, 1)));

  // ---- shared drawings ----
  function spark(x, y, s, at, gold) {
    return '<path class="clips-spark" data-x="' + x + '" data-y="' + y + '" data-s="' + s + '" data-at="' + at + '" d="' + STAR + '" opacity="0" ' +
      (gold ? 'fill="#c9a14a" stroke="#fff" stroke-width="0.7"' : 'fill="#fff" stroke="#c9a14a" stroke-width="0.9"') + '/>';
  }
  // Squeegee: origin at the middle of the blade, handle trails to the left.
  const SQUEEGEE =
    '<rect x="-36" y="-5" width="32" height="10" rx="5" fill="#0b3d1e"/>' +
    '<rect x="-16" y="-5" width="5" height="10" fill="#c9a14a"/>' +
    '<rect x="-7.500" y="-39" width="5.500" height="78" rx="2" fill="#1a7a3c"/>' +
    '<rect x="-2.500" y="-40" width="4" height="80" rx="1.500" fill="#0b3d1e"/>';
  // Upright vacuum: origin where the head meets the floor, facing right.
  const VACUUM =
    '<line x1="-6" y1="-14" x2="-30" y2="-66" stroke="#0b3d1e" stroke-width="3.500" stroke-linecap="round"/>' +
    '<path d="M-30 -66 q-4 -6 -11 -3" fill="none" stroke="#c9a14a" stroke-width="4.500" stroke-linecap="round"/>' +
    '<g transform="rotate(-24 -6 -12)"><rect x="-13" y="-50" width="15" height="40" rx="7" fill="#1a7a3c"/>' +
    '<rect x="-10" y="-44" width="9" height="20" rx="4" fill="#bfe0c8" opacity=".9"/></g>' +
    '<path d="M-18 0 v-6 q0 -6 6 -6 h20 q10 0 12 12z" fill="#0b3d1e"/>' +
    '<rect x="7" y="-4.500" width="11" height="2.500" rx="1.200" fill="#c9a14a"/>' +
    '<circle cx="-11" cy="-4.500" r="4.500" fill="#0b3d1e" stroke="#fff" stroke-width="1.200"/>';
  // Steam cleaner: origin where the head meets the floor, facing right.
  const STEAMER =
    '<path d="M-16 -34 C-30 -44 -34 -58 -36 -74" fill="none" stroke="#0b3d1e" stroke-width="3.500" stroke-linecap="round"/>' +
    '<path d="M-36 -74 h-9" fill="none" stroke="#c9a14a" stroke-width="4.500" stroke-linecap="round"/>' +
    '<rect x="-18" y="-44" width="30" height="34" rx="8" fill="#fff" stroke="#0b3d1e" stroke-width="2"/>' +
    '<rect x="-12" y="-36" width="18" height="18" rx="4" fill="#bfe0c8"/>' +
    '<path d="M-12 -27 q4.500 -3 9 0 t9 0 v5 q0 4 -4 4 h-10 q-4 0 -4 -4z" fill="#1a7a3c" opacity=".75"/>' +
    '<circle cx="-3" cy="-46" r="3.500" fill="#c9a14a"/>' +
    '<path d="M-24 0 l4 -11 h34 l8 11z" fill="#0b3d1e"/>' +
    '<rect x="9" y="-5" width="10" height="2.500" rx="1.200" fill="#c9a14a"/>' +
    '<circle cx="-14" cy="-4.500" r="5" fill="#0b3d1e" stroke="#fff" stroke-width="1.200"/>';

  function glassDirt(seed, x, y, w, h, streaks, specks) {
    const r = rng(seed);
    let s = '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="#7d9486" opacity=".62"/>';
    for (let i = 0; i < 4; i++) {
      s += '<ellipse cx="' + n1(x + 10 + r() * (w - 20)) + '" cy="' + n1(y + 10 + r() * (h - 20)) + '" rx="' + n1(w * (0.08 + r() * 0.08)) +
        '" ry="' + n1(w * (0.05 + r() * 0.05)) + '" fill="#566b5e" opacity=".3"/>';
    }
    for (let i = 0; i < streaks; i++) {
      const sx = x + 6 + r() * (w - 10), sy = y + 4 + r() * (h * 0.75), len = h * (0.1 + r() * 0.16);
      s += '<line x1="' + n1(sx) + '" y1="' + n1(sy) + '" x2="' + n1(sx - len * 0.28) + '" y2="' + n1(sy + len) +
        '" stroke="#f6faf7" stroke-width="' + n1(1 + r() * 2) + '" stroke-linecap="round" opacity="' + n2(0.22 + r() * 0.22) + '"/>';
    }
    for (let i = 0; i < specks; i++) {
      s += '<circle cx="' + n1(x + 3 + r() * (w - 6)) + '" cy="' + n1(y + 3 + r() * (h - 6)) + '" r="' + n1(0.6 + r() * 1.3) + '" fill="#3f5547" opacity=".5"/>';
    }
    return s;
  }
  function floorSpecks(seed, x, y, w, h, count) {
    const r = rng(seed);
    let s = '';
    for (let i = 0; i < count; i++) {
      const cx = x + 4 + r() * (w - 8), cy = y + 4 + r() * (h - 8), k = r();
      if (k < 0.3) {
        s += '<ellipse cx="' + n1(cx) + '" cy="' + n1(cy) + '" rx="' + n1(2 + r() * 2.5) + '" ry="' + n1(1 + r()) + '" fill="#5d6f55" opacity=".45" transform="rotate(' +
          Math.round(r() * 180) + ' ' + n1(cx) + ' ' + n1(cy) + ')"/>';
      } else {
        s += '<circle cx="' + n1(cx) + '" cy="' + n1(cy) + '" r="' + n1(0.7 + r() * 1.2) + '" fill="' + (k < 0.65 ? '#4b5f4a' : '#e9e2c9') + '" opacity=".7"/>';
      }
    }
    return s;
  }

  // ==========================================================================
  // Clip 1: Window Wash
  // ==========================================================================
  function windowArt() {
    return SVG_OPEN +
      '<defs>' +
      '<linearGradient id="clips-w-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6fcf8"/><stop offset="1" stop-color="#cfe9d6"/></linearGradient>' +
      '<clipPath id="clips-w-glass"><rect x="28" y="54" width="124" height="164" rx="3"/></clipPath>' +
      '<clipPath id="clips-w-dirty"><rect data-clips-el="d1" x="28" y="54" width="124" height="82"/><rect data-clips-el="d2" x="28" y="136" width="124" height="82"/></clipPath>' +
      '</defs>' +
      '<rect width="180" height="320" fill="#dcefe1"/>' +
      '<rect y="246" width="180" height="74" fill="#0d5527"/><rect y="242" width="180" height="5" fill="#fff"/>' +
      '<rect x="22" y="50" width="140" height="180" rx="8" fill="#0b3d1e" opacity=".1"/>' +
      '<rect x="20" y="46" width="140" height="180" rx="8" fill="#fff"/>' +
      '<g clip-path="url(#clips-w-glass)">' +
      '<rect x="28" y="54" width="124" height="164" fill="url(#clips-w-sky)"/>' +
      '<circle cx="120" cy="86" r="21" fill="#c9a14a" opacity=".22"/><circle cx="120" cy="86" r="13" fill="#c9a14a"/>' +
      '<g fill="#fff"><ellipse cx="56" cy="98" rx="15" ry="6.500"/><ellipse cx="65" cy="93" rx="9" ry="6.500"/><ellipse cx="48" cy="95" rx="7" ry="5"/></g>' +
      '<path d="M28 190 Q60 150 96 178 T152 166 V218 H28Z" fill="#5fae6e"/>' +
      '<path d="M28 206 Q70 178 110 198 T152 190 V218 H28Z" fill="#1a7a3c"/>' +
      '<g data-clips-el="dirt" clip-path="url(#clips-w-dirty)">' + glassDirt(11, 28, 54, 124, 164, 12, 40) + '</g>' +
      '<path data-clips-el="glint" d="M-40 54 h26 l-30 164 h-26z" fill="#fff" opacity="0"/>' +
      '</g>' +
      '<rect x="88" y="54" width="4" height="164" fill="#fff"/><rect x="28" y="134" width="124" height="4" fill="#fff"/>' +
      '<rect x="14" y="225" width="152" height="9" rx="3" fill="#fff"/><rect x="18" y="234" width="144" height="3" fill="#0b3d1e" opacity=".12"/>' +
      '<path d="M40 204 q-9 -10 -3 -22 q9 8 3 22z" fill="#1a7a3c"/><path d="M41 204 q10 -8 7 -21 q-10 6 -7 21z" fill="#5fae6e"/><path d="M40 206 q-1 -16 1 -28 q3 13 -1 28z" fill="#0d5527"/>' +
      '<path d="M32 225 l2.500 -19 h13 l2.500 19z" fill="#c9a14a"/>' +
      '<g data-clips-el="sq" opacity="0">' + SQUEEGEE + '</g>' +
      spark(62, 84, 1.2, 0.8, false) + spark(126, 158, 1, 0.83, true) + spark(66, 180, 0.8, 0.86, true) + spark(112, 116, 0.7, 0.845, false) +
      '</svg>';
  }
  function renderWindow(q, t) {
    const r = ease(seg(t, 0.9, 1));
    const bx1 = lerp(28, 152, ease(seg(t, 0.08, 0.36)));
    const bx2 = lerp(152, 28, ease(seg(t, 0.46, 0.74)));
    if (t >= 0.9) {
      set(q.d1, 'x', 28); set(q.d1, 'width', 124); set(q.d2, 'width', 124);
      op(q.dirt, r);
    } else {
      set(q.d1, 'x', n2(bx1)); set(q.d1, 'width', n2(152 - bx1)); set(q.d2, 'width', n2(bx2 - 28));
      op(q.dirt, 1);
    }
    const wob = Math.sin(t * 80) * 1.2;
    if (t < 0.415) {
      tr(q.sq, bx1, 95, 1, 1, wob);
      op(q.sq, seg(t, 0.02, 0.07) * (1 - seg(t, 0.375, 0.41)));
    } else {
      tr(q.sq, bx2, 177, -1, 1, wob);
      op(q.sq, seg(t, 0.42, 0.46) * (1 - seg(t, 0.755, 0.8)));
    }
    const g = seg(t, 0.77, 0.88);
    tr(q.glint, lerp(40, 240, g), 0, 1, 1, 0);
    op(q.glint, Math.sin(g * Math.PI) * 0.8);
  }

  // ==========================================================================
  // Clip 2: Vacuum
  // ==========================================================================
  function vacuumArt() {
    return SVG_OPEN +
      '<defs>' +
      '<clipPath id="clips-v-rug"><rect x="10" y="134" width="160" height="108" rx="6"/></clipPath>' +
      '<clipPath id="clips-v-cleaned"><rect data-clips-el="c1" x="10" y="134" width="0" height="36"/><rect data-clips-el="c2" x="170" y="170" width="0" height="36"/><rect data-clips-el="c3" x="10" y="206" width="0" height="36"/></clipPath>' +
      '</defs>' +
      '<rect width="180" height="124" fill="#eef7f0"/>' +
      '<rect x="26" y="40" width="46" height="36" rx="3" fill="#fff" stroke="#c9a14a" stroke-width="3"/>' +
      '<path d="M30 72 q12 -20 22 -7 q6 -8 16 7z" fill="#5fae6e"/><circle cx="60" cy="51" r="4" fill="#c9a14a"/>' +
      '<path d="M134 124 l3 -30 M160 124 l-3 -30" stroke="#0b3d1e" stroke-width="3" stroke-linecap="round"/>' +
      '<rect x="126" y="90" width="42" height="5" rx="2.500" fill="#0b3d1e"/>' +
      '<path d="M146 76 q-12 -8 -8 -24 q11 8 8 24z" fill="#1a7a3c"/><path d="M148 76 q12 -6 10 -22 q-12 6 -10 22z" fill="#5fae6e"/><path d="M147 78 q-2 -18 1 -32 q4 16 -1 32z" fill="#0d5527"/>' +
      '<path d="M139 90 l2 -14 h12 l2 14z" fill="#c9a14a"/>' +
      '<rect y="118" width="180" height="6" fill="#fff"/>' +
      '<rect y="124" width="180" height="196" fill="#efe6cf"/>' +
      '<path d="M0 262 h180 M0 292 h180 M60 262 v30 M130 292 v28" stroke="#e0d4b4" stroke-width="1.500"/>' +
      '<rect x="12" y="138" width="160" height="108" rx="6" fill="#0b3d1e" opacity=".12"/>' +
      '<rect x="10" y="134" width="160" height="108" rx="6" fill="#86b592"/>' +
      '<g clip-path="url(#clips-v-rug)">' + floorSpecks(5, 10, 134, 160, 108, 46) +
      '<g data-clips-el="clean" clip-path="url(#clips-v-cleaned)">' +
      '<rect x="10" y="134" width="160" height="36" fill="#bfe3c8"/><rect x="10" y="170" width="160" height="36" fill="#a9d6b5"/><rect x="10" y="206" width="160" height="36" fill="#bfe3c8"/>' +
      '</g></g>' +
      '<rect x="15" y="139" width="150" height="98" rx="3" fill="none" stroke="#c9a14a" stroke-width="1.500" stroke-dasharray="0.100 4.500" stroke-linecap="round"/>' +
      spark(48, 150, 1, 0.34, false) + spark(130, 188, 1.1, 0.62, true) + spark(80, 222, 0.9, 0.87, false) + spark(150, 148, 0.7, 0.885, true) +
      '<g data-clips-el="vac">' + VACUUM + '</g>' +
      '</svg>';
  }
  function renderVacuum(q, t) {
    const h1 = lerp(-50, 230, seg(t, 0.05, 0.3));
    const h2 = lerp(230, -50, seg(t, 0.33, 0.58));
    const h3 = lerp(-50, 230, seg(t, 0.61, 0.86));
    set(q.c1, 'width', n2(clamp(h1 + 12, 10, 170) - 10));
    const x2 = clamp(h2 - 12, 10, 170);
    set(q.c2, 'x', n2(x2)); set(q.c2, 'width', n2(170 - x2));
    set(q.c3, 'width', n2(clamp(h3 + 12, 10, 170) - 10));
    op(q.clean, 1 - ease(seg(t, 0.9, 1)));
    const bob = Math.sin(t * 150) * 0.5, lean = Math.sin(t * 75) * 1.5;
    if (t < 0.315) tr(q.vac, h1, 157 + bob, 1, 1, lean);
    else if (t < 0.595) tr(q.vac, h2, 193 + bob, -1, 1, lean);
    else tr(q.vac, h3, 229 + bob, 1, 1, lean);
  }

  // ==========================================================================
  // Clip 3: Carpet Steam
  // ==========================================================================
  const STAINS = [ // x, y, size, lane (0 = first pass, left to right; 1 = second pass, right to left)
    [44, 150, 1.1, 0], [128, 158, 0.85, 0], [150, 208, 0.8, 1], [84, 202, 1.2, 1]
  ];
  function steamArt() {
    const r = rng(23);
    let ticks = '';
    for (let i = 0; i < 70; i++) {
      const x = r() * 180, y = 124 + r() * 190;
      ticks += '<path d="M' + n1(x) + ' ' + n1(y) + ' l1.500 -3" stroke="#5a8f6a" stroke-width="1" stroke-linecap="round" opacity=".6"/>';
    }
    let stains = '';
    STAINS.forEach(function (s, i) {
      stains += '<g data-clips-el="st' + i + '" transform="translate(' + s[0] + ' ' + s[1] + ') scale(' + s[2] + ')">' +
        '<path d="M-11 -2 C-12 -9 -3 -10 2 -8 C9 -11 14 -4 11 2 C13 8 4 10 -1 8 C-8 11 -13 5 -11 -2Z" fill="#6f5a2c" opacity=".6"/>' +
        '<path d="M-6 -1 C-6 -5 0 -6 3 -4 C7 -4 8 1 5 3 C3 6 -5 5 -6 -1Z" fill="#54421d" opacity=".5"/>' +
        '<circle cx="14" cy="-8" r="1.800" fill="#6f5a2c" opacity=".6"/><circle cx="-14" cy="7" r="1.300" fill="#6f5a2c" opacity=".6"/>' +
        '</g>';
    });
    let wisps = '';
    for (let i = 0; i < 7; i++) wisps += '<circle class="clips-wisp" r="10" fill="url(#clips-s-steam)" opacity="0"/>';
    return SVG_OPEN +
      '<defs>' +
      '<radialGradient id="clips-s-steam"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".55" stop-color="#fff" stop-opacity=".45"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>' +
      '<clipPath id="clips-s-cleaned"><rect data-clips-el="c1" x="0" y="120" width="0" height="58"/><rect data-clips-el="c2" x="180" y="178" width="0" height="142"/></clipPath>' +
      '</defs>' +
      '<rect width="180" height="120" fill="#d5eadb"/>' +
      '<path d="M0 34 h180" stroke="#fff" stroke-width="3" opacity=".7"/>' +
      '<path d="M34 114 V56" stroke="#0b3d1e" stroke-width="3" stroke-linecap="round"/><path d="M24 114 h20" stroke="#0b3d1e" stroke-width="3.500" stroke-linecap="round"/>' +
      '<path d="M20 68 l6 -22 h16 l6 22z" fill="#fff" stroke="#c9a14a" stroke-width="2" stroke-linejoin="round"/>' +
      '<rect x="92" y="58" width="80" height="46" rx="11" fill="#1a7a3c"/>' +
      '<rect x="104" y="68" width="22" height="20" rx="5" fill="#c9a14a" transform="rotate(-8 115 78)"/>' +
      '<rect x="86" y="86" width="92" height="24" rx="8" fill="#0d5527"/>' +
      '<path d="M94 110 v6 M170 110 v6" stroke="#0b3d1e" stroke-width="3.500" stroke-linecap="round"/>' +
      '<rect y="114" width="180" height="6" fill="#fff"/>' +
      '<rect y="120" width="180" height="200" fill="#6ea37c"/>' + ticks +
      '<g data-clips-el="clean" clip-path="url(#clips-s-cleaned)">' +
      '<rect y="120" width="180" height="58" fill="#aad7b6"/><rect y="178" width="180" height="142" fill="#9ccfaa"/>' +
      '<path d="M0 139 h180 M0 158 h180 M0 198 h180 M0 218 h180 M0 238 h180" stroke="#fff" stroke-width="1" opacity=".35"/>' +
      '</g>' +
      stains +
      spark(44, 150, 1, 0.24, false) + spark(128, 158, 0.9, 0.35, true) + spark(150, 208, 0.8, 0.64, false) + spark(84, 202, 1.1, 0.73, true) + spark(104, 138, 0.7, 0.87, false) +
      '<g data-clips-el="stm">' + STEAMER + '</g>' +
      wisps +
      '</svg>';
  }
  function renderSteam(q, t) {
    const r = ease(seg(t, 0.9, 1));
    const hA = lerp(-50, 230, seg(t, 0.05, 0.43));
    const hB = lerp(230, -50, seg(t, 0.47, 0.85));
    set(q.c1, 'width', n2(clamp(hA + 6, 0, 180)));
    const xb = clamp(hB - 6, 0, 180);
    set(q.c2, 'x', n2(xb)); set(q.c2, 'width', n2(180 - xb));
    op(q.clean, 1 - r);
    for (let i = 0; i < STAINS.length; i++) {
      const s = STAINS[i];
      const f = s[3] === 0 ? clamp((hA - s[0] + 4) / 30, 0, 1) : clamp((s[0] - hB + 4) / 30, 0, 1);
      op(q['st' + i], Math.max(1 - ease(f), r));
    }
    const first = t < 0.45;
    const hx = first ? hA : hB, dir = first ? 1 : -1, base = first ? 166 : 214;
    tr(q.stm, hx, base + Math.sin(t * 140) * 0.4, dir, 1, Math.sin(t * 70) * 1);
    const on = clamp((hx + 20) / 30, 0, 1) * clamp((200 - hx) / 30, 0, 1);
    const wisps = q._wisps;
    for (let i = 0; i < wisps.length; i++) {
      const p = (t * 8 + i / wisps.length) % 1;
      tr(wisps[i], hx + dir * 6 + ((i * 37) % 13 - 6) + Math.sin(p * 6 + i) * 3.5, base - 10 - p * 56, 0.5 + p * 1.2, 0.5 + p * 1.2, 0);
      op(wisps[i], Math.sin(p * Math.PI) * 0.85 * on);
    }
  }

  // ==========================================================================
  // Clip 4: Office Package
  // ==========================================================================
  const PAPERS = [[36, 163, -4], [45, 159, 0], [53, 164, 4], [70, 208, 6], [18, 212, -6]]; // x, y, drift
  function officeArt() {
    let papers = '';
    PAPERS.forEach(function (p, i) {
      papers += '<g data-clips-el="pp' + i + '" transform="translate(' + p[0] + ' ' + p[1] + ')">' +
        '<path d="M-5 -1 l2 -4 4 -1 4 3 0 5 -4 3 -5 -1z" fill="#fff" stroke="#8fa698" stroke-width="1" stroke-linejoin="round"/>' +
        '<path d="M-2 -2 l3 2 -1 3" fill="none" stroke="#8fa698" stroke-width=".8" stroke-linecap="round"/></g>';
    });
    return SVG_OPEN +
      '<defs>' +
      '<linearGradient id="clips-o-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6fcf8"/><stop offset="1" stop-color="#cfe9d6"/></linearGradient>' +
      '<radialGradient id="clips-o-glow" cx=".5" cy=".42" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".5" stop-color="#fff3cf" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>' +
      '<clipPath id="clips-o-glass"><rect x="19" y="51" width="60" height="74" rx="2"/></clipPath>' +
      '<clipPath id="clips-o-dirty"><rect data-clips-el="d1" x="19" y="51" width="60" height="74"/></clipPath>' +
      '<clipPath id="clips-o-cleaned"><rect data-clips-el="c1" x="0" y="182" width="0" height="138"/></clipPath>' +
      '</defs>' +
      '<rect width="180" height="182" fill="#e6f2e9"/>' +
      // window
      '<rect x="16" y="49" width="70" height="84" rx="5" fill="#0b3d1e" opacity=".1"/><rect x="14" y="46" width="70" height="84" rx="5" fill="#fff"/>' +
      '<g clip-path="url(#clips-o-glass)">' +
      '<rect x="19" y="51" width="60" height="74" fill="url(#clips-o-sky)"/><circle cx="64" cy="66" r="6.500" fill="#c9a14a"/>' +
      '<rect x="23" y="94" width="12" height="31" fill="#5fae6e"/><rect x="37" y="80" width="14" height="45" fill="#1a7a3c"/><rect x="54" y="100" width="10" height="25" fill="#5fae6e"/><rect x="66" y="88" width="13" height="37" fill="#0d5527"/>' +
      '<path d="M40 86 h3 M45 86 h3 M40 93 h3 M45 93 h3 M40 100 h3 M45 100 h3" stroke="#bfe0c8" stroke-width="2"/>' +
      '<g data-clips-el="dirt" clip-path="url(#clips-o-dirty)">' + glassDirt(31, 19, 51, 60, 74, 7, 18) + '</g>' +
      '<path data-clips-el="glint" d="M-20 51 h14 l-14 74 h-14z" fill="#fff" opacity="0"/>' +
      '</g>' +
      '<rect x="47.500" y="51" width="3" height="74" fill="#fff"/><rect x="10" y="129" width="78" height="6" rx="2.500" fill="#fff"/>' +
      // clock
      '<circle cx="134" cy="62" r="13" fill="#fff" stroke="#0b3d1e" stroke-width="2.500"/><path d="M134 62 v-7 M134 62 l5 3" stroke="#c9a14a" stroke-width="2" stroke-linecap="round"/>' +
      '<rect y="177" width="180" height="5" fill="#fff"/>' +
      // floor
      '<rect y="182" width="180" height="138" fill="#7fae8b"/>' + floorSpecks(9, 0, 184, 180, 76, 34) +
      '<g data-clips-el="clean" clip-path="url(#clips-o-cleaned)">' +
      '<rect y="182" width="180" height="24" fill="#bfe3c8"/><rect y="206" width="180" height="24" fill="#a9d6b5"/><rect y="230" width="180" height="24" fill="#bfe3c8"/><rect y="254" width="180" height="66" fill="#a9d6b5"/>' +
      '</g>' +
      // desk, monitor, mug
      '<ellipse cx="128" cy="199" rx="46" ry="4" fill="#0b3d1e" opacity=".14"/>' +
      '<rect x="90" y="146" width="4" height="52" fill="#0b3d1e"/><rect x="162" y="146" width="4" height="52" fill="#0b3d1e"/>' +
      '<rect x="134" y="146" width="28" height="28" rx="2" fill="#1a7a3c"/><circle cx="148" cy="160" r="2" fill="#c9a14a"/>' +
      '<rect x="84" y="140" width="88" height="6" rx="2" fill="#0b3d1e"/>' +
      '<rect x="116" y="137" width="18" height="3" rx="1" fill="#0b3d1e"/><rect x="123" y="126" width="4" height="12" fill="#0b3d1e"/>' +
      '<rect x="98" y="94" width="54" height="34" rx="3.500" fill="#0b3d1e"/><rect x="101" y="97" width="48" height="28" rx="1.500" fill="#bfe0c8"/>' +
      '<path d="M106 104 h20 M106 110 h32 M106 116 h14" stroke="#1a7a3c" stroke-width="2.200" stroke-linecap="round"/>' +
      '<rect x="156" y="130" width="8" height="10" rx="1.500" fill="#c9a14a"/><path d="M164 132 q4 0 4 3 t-4 3" fill="none" stroke="#c9a14a" stroke-width="1.500"/>' +
      // bin
      '<ellipse cx="43" cy="203" rx="16" ry="3" fill="#0b3d1e" opacity=".14"/>' +
      papers +
      '<path d="M28 170 h30 l-3.500 32 h-23z" fill="#fff" stroke="#0b3d1e" stroke-width="2" stroke-linejoin="round"/>' +
      '<path d="M36 176 l1 21 M43 176 v21 M50 176 l-1 21" stroke="#bfe0c8" stroke-width="2" stroke-linecap="round"/>' +
      '<rect x="26" y="167" width="34" height="5" rx="2.500" fill="#0b3d1e"/>' +
      '<g data-clips-el="vac">' + VACUUM + '</g>' +
      '<g data-clips-el="sq" opacity="0">' + SQUEEGEE + '</g>' +
      '<rect data-clips-el="glow" width="180" height="320" fill="url(#clips-o-glow)" opacity="0"/>' +
      '<path data-clips-el="sheen" d="M-80 0 h46 l-60 320 h-46z" fill="#fff" opacity="0"/>' +
      spark(62, 68, 0.9, 0.27, false) + spark(60, 226, 1, 0.5, true) + spark(43, 156, 0.9, 0.71, true) +
      spark(150, 88, 1, 0.8, false) + spark(108, 212, 0.8, 0.83, false) + spark(26, 108, 0.7, 0.86, true) + spark(120, 40, 0.8, 0.84, true) +
      '</svg>';
  }
  function renderOffice(q, t) {
    const r = ease(seg(t, 0.92, 1));
    // 1. window
    const bx = lerp(19, 79, ease(seg(t, 0.05, 0.22)));
    if (t >= 0.92) { set(q.d1, 'x', 19); set(q.d1, 'width', 60); op(q.dirt, r); }
    else { set(q.d1, 'x', n2(bx)); set(q.d1, 'width', n2(79 - bx)); op(q.dirt, 1); }
    tr(q.sq, bx, 88, 0.9, 0.9, Math.sin(t * 90) * 1.2);
    op(q.sq, seg(t, 0.015, 0.05) * (1 - seg(t, 0.225, 0.26)));
    const g1 = seg(t, 0.22, 0.3);
    tr(q.glint, lerp(30, 120, g1), 0, 1, 1, 0);
    op(q.glint, Math.sin(g1 * Math.PI) * 0.8);
    // 2. floor
    const hx = lerp(-50, 230, seg(t, 0.3, 0.54));
    set(q.c1, 'width', n2(clamp(hx + 10, 0, 180)));
    op(q.clean, 1 - r);
    tr(q.vac, hx, 224 + Math.sin(t * 190) * 0.5, 0.9, 0.9, Math.sin(t * 95) * 1.5);
    // 3. bin
    for (let i = 0; i < PAPERS.length; i++) {
      const p = PAPERS[i], el = q['pp' + i];
      if (t >= 0.92) { tr(el, p[0], p[1], 1, 1, 0); op(el, r); }
      else {
        const k = ease(seg(t, 0.56 + i * 0.022, 0.65 + i * 0.022));
        tr(el, p[0] + p[2] * k, p[1] - 30 * k, 1 - 0.5 * k, 1 - 0.5 * k, k * 120);
        op(el, 1 - k * k);
      }
    }
    // 4. glow
    const glow = ease(seg(t, 0.76, 0.82)) * (1 - 0.6 * ease(seg(t, 0.83, 0.91))) * (1 - seg(t, 0.92, 0.98));
    op(q.glow, glow * 0.62);
    const g2 = seg(t, 0.78, 0.9);
    tr(q.sheen, lerp(0, 360, g2), 0, 1, 1, 0);
    op(q.sheen, Math.sin(g2 * Math.PI) * 0.45);
  }

  // dur: loop length in ms. still: point in the loop used as the finished still frame. fade: when sparkles fade out.
  const CLIPS = {
    window: { dur: 8000, still: 0.89, fade: 0.9, art: windowArt, render: renderWindow },
    vacuum: { dur: 8000, still: 0.895, fade: 0.9, art: vacuumArt, render: renderVacuum },
    steam: { dur: 8000, still: 0.89, fade: 0.9, art: steamArt, render: renderSteam },
    office: { dur: 10000, still: 0.905, fade: 0.92, art: officeArt, render: renderOffice }
  };

  function renderSparks(list, t, fade) {
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      if (t < s.at) { op(s.el, 0); continue; }
      const a = seg(t, s.at, s.at + 0.045);
      const out = 1 - seg(t, fade, fade + 0.05);
      const k = s.s * backOut(a) * (1 + 0.14 * Math.sin((t - s.at) * Math.PI * 12));
      tr(s.el, s.x, s.y, k, k, (t - s.at) * 60);
      op(s.el, Math.min(1, a * 3) * out);
    }
  }

  // ==========================================================================
  // Players
  // ==========================================================================
  const mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  let reduce = !!(mq && mq.matches);
  const players = [];
  let raf = 0, last = 0;

  function setProgress(p, v) { if (p.fill) p.fill.style.transform = 'scaleX(' + (Math.round(clamp(v, 0, 1) * 1000) / 1000) + ')'; }

  function reflect(p) {
    p.card.classList.toggle('clips-is-playing', p.running);
    p.card.classList.toggle('clips-is-paused', p.userPaused);
    // The label follows what is really happening, so it always matches the icon.
    if (p.toggle) p.toggle.setAttribute('aria-label', (p.running ? 'Pause ' : 'Play ') + p.title + (p.video ? ' video' : ' clip'));
  }

  function sync() {
    for (let i = 0; i < players.length; i++) {
      const p = players[i];
      const should = p.visible && !p.userPaused && !document.hidden;
      if (should !== p.running) {
        p.running = should;
        if (p.video) {
          if (should) {
            const pr = p.video.play();
            if (pr && pr.catch) pr.catch(function () { p.userPaused = true; p.running = false; reflect(p); });
          } else {
            p.video.pause();
          }
        }
      }
      reflect(p);
    }
    kick();
  }

  function frame(now) {
    raf = 0;
    const dt = Math.min(100, Math.max(0, now - last));
    last = now;
    let any = false;
    for (let i = 0; i < players.length; i++) {
      const p = players[i];
      if (p.running) { p.tick(dt); if (p.running) any = true; }
    }
    if (any && !raf) raf = requestAnimationFrame(frame);
  }
  function kick() {
    if (raf) return;
    for (let i = 0; i < players.length; i++) {
      if (players[i].running) { last = performance.now(); raf = requestAnimationFrame(frame); return; }
    }
  }

  function userToggle(p) {
    // Toggle on what the clip is really doing. A clip that is only partly on screen
    // is not running and not paused by the visitor, so the first press must start it.
    const play = !p.running;
    p.userPaused = !play;
    if (play) {
      p.visible = true; // the visitor is looking right at it
      if (reduce && !p.video) { p.elapsed = 0; p.once = true; } // reduced motion: one pass on demand, then rest on the still
    }
    sync();
  }

  function wire(p) {
    p.toggle = p.card.querySelector('.clips-toggle');
    const prog = p.card.querySelector('.clips-progress-fill');
    p.fill = prog || null;
    if (p.toggle) p.toggle.addEventListener('click', function () { userToggle(p); });
    const stage = p.card.querySelector('.clips-stage');
    if (stage) stage.addEventListener('click', function () { userToggle(p); });
    players.push(p);
  }

  // ---- animated clips ----
  function makeClip(card) {
    const def = CLIPS[card.getAttribute('data-clips-clip')];
    const stage = card.querySelector('.clips-stage');
    if (!def || !stage) return;
    stage.innerHTML = def.art();
    const q = {};
    stage.querySelectorAll('[data-clips-el]').forEach(function (el) { q[el.getAttribute('data-clips-el')] = el; });
    q._wisps = Array.prototype.slice.call(stage.querySelectorAll('.clips-wisp'));
    const sparks = Array.prototype.map.call(stage.querySelectorAll('.clips-spark'), function (el) {
      return { el: el, x: +el.getAttribute('data-x'), y: +el.getAttribute('data-y'), s: +el.getAttribute('data-s'), at: +el.getAttribute('data-at') };
    });
    const p = {
      card: card, title: card.getAttribute('data-clips-title') || 'this', video: null,
      visible: false, userPaused: reduce, running: false, elapsed: 0, once: false,
      draw: function (t) { def.render(q, t); renderSparks(sparks, t, def.fade); },
      showStill: function () { this.elapsed = def.still * def.dur; this.draw(def.still); setProgress(this, def.still); },
      tick: function (dt) {
        this.elapsed += dt;
        if (this.once && this.elapsed >= def.still * def.dur) {
          this.once = false; this.userPaused = true; this.showStill(); sync();
          return;
        }
        if (this.elapsed >= def.dur) this.elapsed %= def.dur;
        const t = this.elapsed / def.dur;
        this.draw(t); setProgress(this, t);
      }
    };
    wire(p);
    if (reduce) p.showStill(); else { p.draw(0); setProgress(p, 0); }
  }

  // ---- real videos (only when REAL_VIDEOS has items) ----
  const ICON_PLAY = '<svg class="clips-ico-play" width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M8 5v14l11-7z"/></svg>';
  const ICON_PAUSE = '<svg class="clips-ico-pause" width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>';
  const ICON_MUTED = '<svg class="clips-ico-muted" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 9.500h3l5-4v13l-5-4H4z" fill="currentColor"/><path d="M16 9.500l5 5M21 9.500l-5 5"/></svg>';
  const ICON_UNMUTED = '<svg class="clips-ico-unmuted" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 9.500h3l5-4v13l-5-4H4z" fill="currentColor"/><path d="M15.500 9a4.500 4.500 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/></svg>';

  function node(tag, cls, text) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = text;
    return el;
  }
  function serviceFor(item) {
    const want = item.service || item.title || '';
    const sel = document.getElementById('f-service');
    if (!sel || !want) return item.service || '';
    for (let i = 0; i < sel.options.length; i++) if (sel.options[i].value === want) return want;
    return '';
  }
  function makeVideo(item) {
    if (!item || !item.src) return null;
    const title = item.title || 'Our work';
    const card = node('li', 'clips-card clips-card-video');
    const stage = node('div', 'clips-stage');
    const video = node('video', 'clips-video');
    video.muted = true; video.defaultMuted = true; video.loop = true; video.playsInline = true;
    video.setAttribute('muted', ''); video.setAttribute('playsinline', ''); video.setAttribute('loop', '');
    video.preload = 'metadata';
    if (item.poster) video.poster = item.poster;
    video.setAttribute('aria-label', title + ' video');
    video.src = item.src;
    stage.appendChild(video);
    card.appendChild(stage);
    card.appendChild(node('span', 'clips-badge', 'Video'));   // tells real footage apart from the "Animated demo" cards

    const mute = node('button', 'clips-btn clips-mute');
    mute.type = 'button'; mute.innerHTML = ICON_MUTED + ICON_UNMUTED; mute.setAttribute('aria-label', 'Unmute ' + title + ' video');
    const toggle = node('button', 'clips-btn clips-toggle');
    toggle.type = 'button'; toggle.innerHTML = ICON_PLAY + ICON_PAUSE;
    card.appendChild(mute); card.appendChild(toggle);

    const big = node('span', 'clips-bigplay');
    big.setAttribute('aria-hidden', 'true');
    big.innerHTML = '<svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>';
    card.appendChild(big);

    const scrim = node('div', 'clips-scrim');
    scrim.appendChild(node('h3', 'clips-title', title));
    if (item.caption) scrim.appendChild(node('p', 'clips-caption', item.caption));
    const cta = node('a', 'clips-cta', 'Get a quote ');
    cta.href = '#quote';
    const svc = serviceFor(item);
    if (svc) { cta.setAttribute('data-service', svc); cta.setAttribute('aria-label', 'Get a quote for ' + svc); }
    const arrow = node('span', '', '→'); arrow.setAttribute('aria-hidden', 'true');
    cta.appendChild(arrow);
    scrim.appendChild(cta);
    card.appendChild(scrim);

    const prog = node('div', 'clips-progress'); prog.setAttribute('aria-hidden', 'true');
    prog.appendChild(node('span', 'clips-progress-fill'));
    card.appendChild(prog);

    const p = {
      card: card, title: title, video: video,
      visible: false, userPaused: reduce, running: false,
      showStill: function () {},
      tick: function () {
        const d = video.duration;
        if (d && isFinite(d)) setProgress(this, video.currentTime / d);
      }
    };
    mute.addEventListener('click', function () {
      video.muted = !video.muted;
      card.classList.toggle('clips-is-unmuted', !video.muted);
      mute.setAttribute('aria-label', (video.muted ? 'Unmute ' : 'Mute ') + title + ' video');
    });
    wire(p);
    return card;
  }

  // ---- build ----
  if (Array.isArray(REAL_VIDEOS) && REAL_VIDEOS.length) {
    const frag = document.createDocumentFragment();
    REAL_VIDEOS.forEach(function (item) { const c = makeVideo(item); if (c) frag.appendChild(c); });
    if (frag.childNodes.length) {
      // Real footage is now in the row, so the intro must no longer call every clip an illustration.
      const intro = section.querySelector('[data-clips-intro]');
      if (intro) intro.textContent = 'Short looks at what each service does. Clips marked Animated demo are illustrations, not footage of real jobs.';
    }
    row.insertBefore(frag, row.firstChild);
  }
  row.querySelectorAll('.clips-card[data-clips-clip]').forEach(makeClip);
  section.classList.add('clips-ready');

  // Quote links preselect the form's service (covers cards added after the page's own handler ran).
  section.addEventListener('click', function (e) {
    const a = e.target && e.target.closest ? e.target.closest('a[data-service]') : null;
    const sel = document.getElementById('f-service');
    if (!a || !sel) return;
    const want = a.getAttribute('data-service');
    for (let i = 0; i < sel.options.length; i++) if (sel.options[i].value === want) { sel.value = want; return; }
  });

  // ---- play only while on screen and while the tab is visible ----
  const cards = players.map(function (p) { return p.card; });
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        for (let i = 0; i < players.length; i++) {
          if (players[i].card === e.target) players[i].visible = e.isIntersecting && e.intersectionRatio >= 0.55;
        }
      });
      sync();
    }, { threshold: [0, 0.55, 1] });
    cards.forEach(function (c) { io.observe(c); });

    const inIo = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('clips-in'); inIo.unobserve(e.target); } });
    }, { threshold: 0.12 });
    cards.forEach(function (c) { inIo.observe(c); });
  } else {
    // No way to know what is on screen: show finished stills and let the visitor press play.
    players.forEach(function (p) { p.userPaused = true; p.showStill(); p.card.classList.add('clips-in'); });
  }
  document.addEventListener('visibilitychange', sync);

  function onMotionChange() {
    reduce = !!mq.matches;
    if (!reduce) return;
    players.forEach(function (p) { p.userPaused = true; p.once = false; p.showStill(); });
    sync();
  }
  if (mq) {
    if (mq.addEventListener) mq.addEventListener('change', onMotionChange);
    else if (mq.addListener) mq.addListener(onMotionChange);
  }

  // ---- previous / next ----
  const nav = section.querySelector('.clips-nav');
  const prev = section.querySelector('.clips-prev');
  const next = section.querySelector('.clips-next');
  if (nav && prev && next) {
    let pending = 0;
    const update = function () {
      pending = 0;
      const max = row.scrollWidth - row.clientWidth;
      nav.hidden = max <= 4;
      prev.setAttribute('aria-disabled', row.scrollLeft <= 4 ? 'true' : 'false');
      next.setAttribute('aria-disabled', row.scrollLeft >= max - 4 ? 'true' : 'false');
    };
    const queue = function () { if (!pending) pending = requestAnimationFrame(update); };
    const step = function (dir) {
      const card = row.querySelector('.clips-card');
      const gap = parseFloat(getComputedStyle(row).columnGap) || 18;
      const w = card ? card.getBoundingClientRect().width + gap : 300;
      row.scrollBy({ left: dir * w, behavior: reduce ? 'auto' : 'smooth' });
    };
    prev.addEventListener('click', function () { step(-1); });
    next.addEventListener('click', function () { step(1); });
    row.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    update();
  }

  sync();
})();
