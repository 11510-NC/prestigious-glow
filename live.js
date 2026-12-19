// What comes from the business's own server: news, approved reviews, offer notifications, and photos on the quote form.
// The server code is the team pages' (app/js). Without it, or while it's down, the rest of the page works as before.
import { state, loadPublic, sendReview, addRequestPhoto, notifications, notifying, uuid } from './app/js/data.js';
import { h, run, field, sheet, toast, shrink, dayName } from './app/js/ui.js';

const $ = (id) => document.getElementById(id);

// Signed in on this device already: say so.
if (localStorage.getItem('glow.session')) document.querySelectorAll('[data-team-login]').forEach((a) => { a.lastChild.textContent = 'Team Pages'; });

// MARK: news
function openNews() {
  if (document.querySelector('dialog.sheet') || !state.news.length) return;
  const d = sheet('News from Prestigious Glow', state.news.map((n) => h('article', {}, h('h3', {}, n.title), h('small', {}, dayName(n.created_at)), h('p', {}, n.body))));
  d.addEventListener('close', () => { if (location.hash === '#news') history.replaceState(null, '', location.pathname + location.search); });
}
$('live-news').addEventListener('click', openNews);
addEventListener('hashchange', () => { if (location.hash === '#news') openNews(); });

// MARK: reviews
function reviewForm() {
  let n = 5;
  const pick = h('div.pick', { role: 'radiogroup', 'aria-label': 'Your rating' }), name = h('input', { maxlength: 80, autocomplete: 'name' }), body = h('textarea', { maxlength: 600, rows: 5 });
  const draw = (focus) => { pick.replaceChildren(...[1, 2, 3, 4, 5].map((i) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(i === n), 'aria-label': `${i} star${i === 1 ? '' : 's'}`, onclick: () => { n = i; draw(true); } }, i <= n ? '★' : '☆'))); if (focus) pick.children[n - 1].focus(); };
  draw();
  const d = sheet('Leave a Review', pick, field('Name', name), field('How did we do?', body), h('button.btn.primary', { onclick: run(async () => {
    if (!name.value.trim() || !body.value.trim()) throw new Error('Add your name and a few words.');
    await sendReview({ name: name.value.trim(), stars: n, body: body.value.trim() }); d.close(); toast('Thank you! We read every review before it shows.');
  }) }, 'Send'), h('p.form-note', {}, 'Your name and review may be shown on our website and in our app.'));
}
$('live-review').addEventListener('click', reviewForm);

export function draw() {
  const news = state.news[0], good = state.reviews;
  $('live-news').hidden = !news;
  if (news) $('live-news').querySelector('b').textContent = news.title;
  if (good.length) document.dispatchEvent(new CustomEvent('glow-reviews', { detail: good.map((r) => ({ name: r.name, text: r.body, stars: r.stars })) }));
  $('growth-reviews-title').textContent = good.length ? 'What our customers say' : 'How did we do?';
  $('live-reviews-empty').hidden = good.length > 0;
  if (location.hash === '#news') openNews();
}

// MARK: photos on the quote form
const photos = [], MAX = 8, thumbs = $('live-thumbs'), picker = $('f-photos'), form = $('quote');
function drawPhotos() {
  thumbs.querySelectorAll('img').forEach((i) => URL.revokeObjectURL(i.src));
  thumbs.replaceChildren(...photos.map((p, i) => h('span.live-thumb', {}, h('img', { src: URL.createObjectURL(p.jpeg), alt: `Photo ${i + 1}` }), h('button', { type: 'button', 'aria-label': `Remove photo ${i + 1}`, onclick: () => { photos.splice(i, 1); drawPhotos(); } }, '×'))));
}
picker.addEventListener('change', run(async () => {
  const files = [...picker.files], room = MAX - photos.length; picker.value = '';
  for (const f of files.slice(0, room)) { photos.push({ jpeg: await shrink(f).catch(() => { throw new Error(`"${f.name}" couldn't be opened as a photo.`); }) }); drawPhotos(); }
  if (files.length > room) toast(`You can add up to ${MAX} photos.`);
}));
/// Called by the form before it sends: the photos first, so a request never arrives pointing at missing ones. A photo
/// that did arrive isn't sent again on a second try.
form.sendPhotos = async (id) => {
  for (const p of photos) if (p.request !== id) { const name = 'request-' + uuid(); await addRequestPhoto(id, name, p.jpeg); p.name = name; p.request = id; }
  return photos.map((p) => p.name);
};
form.photosSent = () => { photos.length = 0; drawPhotos(); };
$('live-photos').hidden = false;

// MARK: offers & updates
const offers = $('live-offers'), can = 'serviceWorker' in navigator && 'PushManager' in window, iPhone = /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function drawOffers() {
  offers.querySelector('button').textContent = notifying('customer') ? 'Turn Off' : 'Turn On';
  if (!can) { offers.querySelector('button').hidden = true; offers.querySelector('p').textContent = 'A notification when we have an offer or news. On your iPhone, first tap Share, then Add to Home Screen, and open it from there.'; }
}
offers.querySelector('button').addEventListener('click', run(async () => { const on = !notifying('customer'); await notifications('customer', on); drawOffers(); toast(on ? "You're in. You can turn this off here." : 'Turned off.'); }));
drawOffers(); offers.hidden = !can && !iPhone;

await loadPublic();
draw();
