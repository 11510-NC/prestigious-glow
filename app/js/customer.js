import { h, run, field, choose, sheet, toast, shrink, dayName } from './ui.js';
import { state, sendRequest, sendReview, notifications, notifying } from './data.js';
import { look } from './looks.js';
import { SITE, SERVICES } from './site.js';

const stars = (n) => h('span.stars', { role: 'img', 'aria-label': `${n} of 5 stars` }, '★'.repeat(n) + '☆'.repeat(5 - n));

export function home(go) {
  const p = look(state.look), news = state.news[0], good = state.reviews.filter((r) => r.status === 'approved' || !r.status);
  return [
    news && h('button.news', { onclick: () => sheet('News from Prestigious Glow', state.news.map((n) => h('article', {}, h('h3', {}, n.title), h('small', {}, dayName(n.created_at)), h('p', {}, n.body)))) }, h('small', {}, 'NEWS FROM PRESTIGIOUS GLOW'), h('b', {}, news.title)),
    h('button.offer', { onclick: () => go('quote') }, h('b', {}, 'Get 20% off'), ' this month when you try our services.'),
    h('section.hero', {}, h('div.drift', { 'aria-hidden': true }, [...Array(12)].map((_, i) => h('i', { style: `left:${(i * 37) % 100}%;animation-delay:-${(i * 1.7).toFixed(1)}s;animation-duration:${14 + (i * 5) % 9}s` }, '✦'))),
      h('small', {}, p.greeting || SITE.city), h('h1', {}, 'Experience the Luxury of a Sparkling Home & Office'), h('p', {}, 'We bring freshness and cleanliness to your doorstep.'),
      h('div.row', {}, h('button.primary.cta', { onclick: () => go('quote') }, 'Get a Free Quote'), h('a.ghost', { href: 'tel:' + SITE.phone.replace(/\D/g, '') }, 'Call ' + SITE.phone))),
    h('h2', {}, 'From first message to a sparkling space'),
    h('div.grid', {}, SITE.steps.map(([t, d], i) => h('div.card', {}, h('b.num', {}, i + 1), h('h3', {}, t), h('p', {}, d)))),
    h('h2', {}, good.length ? 'What customers say' : 'How did we do?'),
    good.length ? h('div.grid', {}, good.slice(0, 9).map((r) => h('div.card', {}, stars(r.stars), h('p', {}, r.body), h('small', {}, r.name)))) : h('p', {}, "If we've cleaned for you, we'd love to hear about it."),
    h('button.ghost', { onclick: reviewForm }, 'Leave a Review'),
  ];
}

function reviewForm() {
  let n = 5;
  const pick = h('div.pick', { role: 'radiogroup', 'aria-label': 'Your rating' }), name = h('input', { maxlength: 80, autocomplete: 'name' }), body = h('textarea', { maxlength: 600, rows: 5 });
  const draw = () => pick.replaceChildren(...[1, 2, 3, 4, 5].map((i) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(i === n), 'aria-label': `${i} stars`, onclick: () => { n = i; draw(); } }, i <= n ? '★' : '☆')));
  draw();
  const d = sheet('Leave a Review', pick, field('Name', name), field('How did we do?', body), h('button.primary', { onclick: run(async () => {
    if (!name.value.trim() || !body.value.trim()) throw new Error('Add your name and a few words.');
    await sendReview({ name: name.value.trim(), stars: n, body: body.value.trim() }); d.close(); toast('Thank you! We read every review before it shows.');
  }) }, 'Send'));
}

export function services(go) {
  return [h('h1', {}, 'Pick a single service or the full package'), h('p', {}, 'Every job starts with a free quote, so you know the price before we arrive.'),
    h('div.grid', {}, SERVICES.map(([name, blurb]) => h('div.card', {}, h('h3', {}, name), h('p', {}, blurb), name === 'Office Package' && h('ul', {}, ['Window wash', 'Vacuum', 'Carpet steam', 'Garbage disposal'].map((x) => h('li', {}, x))), h('button.link', { onclick: () => { draft.services.add(name); if (name === 'Office Package') draft.space = 'Office'; go('quote'); } }, 'Get a quote'))))];
}

const draft = { space: 'Home', bedrooms: 2, bathrooms: 1, office_size: 'Small suite', services: new Set(), frequency: 'One time', photos: [], heard: '', ...JSON.parse(localStorage.getItem('glow.me') || '{}') };
export function hearFrom(v) { if (SITE.heard.includes(v)) draft.heard = v; }
export function quote(go, redraw) {
  const bind = (k, type = 'text', auto) => h('input', { type, value: draft[k] || '', autocomplete: auto, oninput: (e) => { draft[k] = e.target.value; } });
  const seg = (k, opts) => h('div.seg', { role: 'group' }, opts.map((o) => h('button', { type: 'button', 'aria-pressed': String(draft[k] === o), onclick: () => { draft[k] = o; redraw(); } }, o)));
  const step = (k, label) => field(label, choose([...Array(13).keys()].map(String), String(draft[k]), (v) => { draft[k] = +v; }));
  const picked = h('div.row.photos', {}, draft.photos.map((b, i) => h('span.thumb', {}, h('img', { src: URL.createObjectURL(b), alt: 'Your photo' }), h('button', { type: 'button', 'aria-label': 'Remove photo', onclick: () => { draft.photos.splice(i, 1); redraw(); } }, '×'))));
  return [h('h1', {}, 'Get a free quote'), h('p', {}, "Answer a few quick questions. We'll contact you with a price before any work begins."),
    h('form.card', { onsubmit: (e) => e.preventDefault() },
      h('h3', {}, 'Your space'), seg('space', ['Home', 'Office']),
      draft.space === 'Home' ? h('div.two', {}, step('bedrooms', 'Bedrooms'), step('bathrooms', 'Bathrooms')) : field('Size', choose(['Small suite', 'One floor', 'Multiple floors'], draft.office_size, (v) => { draft.office_size = v; })),
      h('h3', {}, 'What would you like done?'), h('div.checks', {}, SERVICES.map(([n]) => h('label', {}, h('input', { type: 'checkbox', checked: draft.services.has(n), onchange: (e) => { if (e.target.checked) draft.services.add(n); else draft.services.delete(n); } }), n))),
      field('How often', choose(SITE.often, draft.frequency, (v) => { draft.frequency = v; })),
      h('h3', {}, 'Where can we reach you?'), field('Name', bind('name', 'text', 'name')), h('div.two', {}, field('Email', bind('email', 'email', 'email')), field('Phone', bind('phone', 'tel', 'tel'))), field('Address', bind('address', 'text', 'street-address')),
      field('Anything else we should know?', h('textarea', { rows: 3, value: draft.message || '', oninput: (e) => { draft.message = e.target.value; } })),
      field('Photos of the space (optional, up to 8)', h('input', { type: 'file', accept: 'image/*', multiple: true, onchange: run(async (e) => { for (const f of [...e.target.files].slice(0, 8 - draft.photos.length)) draft.photos.push(await shrink(f)); redraw(); }) })), picked,
      field('How did you hear about us?', choose([['', 'Choose'], ...SITE.heard], draft.heard, (v) => { draft.heard = v; })),
      h('button.primary', { onclick: run(async () => {
        const t = (k) => (draft[k] || '').trim(), mail = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(t('email'));
        if (!t('name')) throw new Error('Please add your name.');
        if (t('email') && !mail) throw new Error("That email doesn't look right.");
        if (!mail && t('phone').replace(/\D/g, '').length < 10) throw new Error('Please add an email or a phone number so we can reply.');
        const home = draft.space === 'Home';
        await sendRequest({ name: t('name'), email: t('email'), phone: t('phone'), address: t('address'), space: draft.space, bedrooms: home ? draft.bedrooms : null, bathrooms: home ? draft.bathrooms : null, office_size: home ? null : draft.office_size,
          services: SERVICES.map(([n]) => n).filter((n) => draft.services.has(n)), frequency: draft.frequency, message: t('message'), heard: draft.heard || null }, draft.photos);
        localStorage.setItem('glow.me', JSON.stringify({ name: t('name'), email: t('email'), phone: t('phone'), address: t('address') }));
        draft.photos = []; draft.message = ''; draft.services.clear();
        sheet('Request sent', h('p', {}, `Thank you! We'll get back to you with a free quote. Questions in the meantime? Call ${SITE.phone}.`)); go('home');
      }) }, 'Send Request'))];
}

export function contact(_go, redraw) {
  const row = (label, text, href) => h('a.line', { href }, h('span', {}, label), h('b', {}, text));
  const today = new Date().toLocaleDateString('en-US', { weekday: 'long' });
  return [h('h1', {}, 'Tell us what you need'), h('div.card', {}, row('Call', SITE.phone, 'tel:' + SITE.phone.replace(/\D/g, '')), row('Alternate', SITE.alt, 'tel:' + SITE.alt.replace(/\D/g, '')), row('Text', SITE.phone, 'sms:' + SITE.phone.replace(/\D/g, '')), row('Email', SITE.email, 'mailto:' + SITE.email)),
    h('div.card', {}, h('h3', {}, 'Hours'), SITE.hours.map(([d, t]) => h(d === today ? 'div.line.today' : 'div.line', {}, h('span', {}, d), h('span', {}, t)))),
    h('div.card', {}, h('h3', {}, 'Offers & updates'), h('p', {}, 'Notifications about offers and news. Nothing else.'),
      h('button.ghost', { onclick: run(async () => { const on = !notifying('customer'); await notifications('customer', on); toast(on ? "You're in. You can turn this off here." : 'Turned off.'); redraw(); }) }, notifying('customer') ? 'Turn Off' : 'Turn On')),
    window.glowInstall && h('div.card', {}, h('h3', {}, 'Install the app'), h('p', {}, 'Its own window and icon on this device.'), h('button.ghost', { onclick: async () => { const p = window.glowInstall; window.glowInstall = null; await p.prompt(); redraw(); } }, 'Install')),
    h('h2', {}, 'Questions, answered'), SITE.faq.map(([q, a]) => h('details.card', {}, h('summary', {}, q), h('p', {}, a))),
    h('p.links', {}, h('a', { href: '../privacy.html' }, 'Privacy Policy'), ' · ', h('a', { href: '../support.html' }, 'Help & Support'))];
}
