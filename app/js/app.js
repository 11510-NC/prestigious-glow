import { h, toast } from './ui.js';
import * as db from './data.js';
import { page, signInPage, waiting } from './team.js';

// The team's pages of the website. Customers' pages are the website itself, one folder up; old links to them go there.
const CUSTOMERS = { home: '../', services: '../#services', quote: '../#quote', contact: '../#contact', news: '../#news' };
const main = document.getElementById('main');
const go = (p) => { location.hash = '#/' + p; };
const where = () => { const [p, q] = location.hash.replace(/^#\/?/, '').split('?'), [first, sub] = p.split('/'); return { old: CUSTOMERS[first], sub: first === 'team' ? sub : first, q: new URLSearchParams(q) }; };
const title = document.title;
let last = '';

function draw() {
  const { old, sub, q } = where();
  if (old) { const u = new URL(old, location.href); if (q.get('heard')) u.searchParams.set('heard', q.get('heard')); location.replace(u); return; }
  const n = waiting(), y = window.scrollY;
  document.title = n ? `(${n}) ${title}` : title;
  main.replaceChildren(h('div.page', {}, ...[db.state.me ? page(sub, go, draw) : signInPage(draw)].flat(9).filter(Boolean)));
  window.scrollTo(0, sub === last ? y : 0); last = sub;
}
async function reload() {
  try { if (db.signedIn() && !db.state.demo) await db.load(); } catch (e) { toast(e.message, true); }
  // Someone is typing: the page stays as it is.
  if (!document.querySelector('dialog') && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) draw();
}
addEventListener('hashchange', draw);
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); window.glowInstall = e; });
document.addEventListener('visibilitychange', () => { if (!document.hidden) reload(); });
setInterval(() => { if (!document.hidden && db.state.me) reload(); }, 30_000);
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
  navigator.serviceWorker.addEventListener('message', (e) => { if (typeof e.data?.route === 'string') { go(e.data.route); reload(); } });
}
const demo = new URLSearchParams(location.search).get('sample');
if (demo) db.startDemo(['crew', 'admin'].includes(demo) ? demo : 'owner');
draw(); reload();
