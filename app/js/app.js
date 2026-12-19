import { h, toast } from './ui.js';
import * as db from './data.js';
import { look, paint, LOOKS } from './looks.js';
import { home, services, quote, contact, hearFrom } from './customer.js';
import { page, signInPage, waiting } from './team.js';

const TABS = [['home', 'Home'], ['services', 'Services'], ['quote', 'Free Quote'], ['contact', 'Contact'], ['team', 'Team']];
const main = document.getElementById('main'), nav = document.getElementById('tabs');
const go = (p) => { location.hash = '#/' + p; };
const where = () => { const [p, q] = location.hash.replace(/^#\/?/, '').split('?'), [tab, sub] = p.split('/'); const o = { requests: 1, schedule: 1, invoices: 1, clients: 1, messages: 1, reviews: 1 }[p] ? ['team', p] : p === 'news' ? ['home'] : [tab, sub]; return { tab: TABS.some(([k]) => k === o[0]) ? o[0] : 'home', sub: o[1], q: new URLSearchParams(q) }; };
let last = '';

function draw() {
  const { tab, sub, q } = where();
  if (q.get('heard')) hearFrom(q.get('heard'));
  paint(tab === 'team' ? LOOKS.everyday : look(db.state.look));
  const n = waiting();
  nav.replaceChildren(...TABS.map(([k, t]) => h('a', { href: '#/' + k, 'aria-current': k === tab ? 'page' : null }, t, k === 'team' && n ? h('b.badge', {}, n) : null)));
  const at = tab + '/' + (sub || ''), y = window.scrollY;
  main.replaceChildren(h('div.page', {}, ...[tab === 'team' ? (db.state.me ? page(sub, go, draw) : signInPage(draw)) : { home, services, quote, contact }[tab](go, draw)].flat(9).filter(Boolean)));
  window.scrollTo(0, at === last ? y : 0); last = at;
}
async function reload() {
  try { await Promise.all([db.loadPublic(), db.signedIn() && !db.state.demo ? db.load() : null]); } catch (e) { toast(e.message, true); }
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
