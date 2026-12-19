// The server (the app's own Supabase project, over REST; row-level security decides what each person may do) and, behind
// the same functions, sample data that stays in this window.
export const URL_BASE = 'https://lhtvmpbakgfpqbarpxbn.supabase.co';
export const KEY = 'sb_publishable_tzot94NkEdBzaif5OTaBeg_TkKR0D_7'; // public by design
const SAVED = 'glow.session';
let session = JSON.parse(localStorage.getItem(SAVED) || 'null');
let refreshing = null;
export const state = { me: null, expired: false, demo: false, team: [], requests: [], clients: [], jobs: [], crewJobs: [], messages: [], marks: {}, readBy: {}, reviews: [], news: [], settings: null, look: JSON.parse(localStorage.getItem('glow.look') || 'null') };
export const signedIn = () => !!session;
export const isManager = () => state.me?.role === 'owner' || state.me?.role === 'admin';
export const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16)));

function keep(s) { session = s; if (s) localStorage.setItem(SAVED, JSON.stringify(s)); else localStorage.removeItem(SAVED); }

async function send(method, path, body, { auth = true, headers = {}, raw = false, token } = {}, again = true) {
  const bearer = token || (auth && session?.access_token) || KEY;
  let res;
  try {
    res = await fetch(`${URL_BASE}/${path}`, { method, body: body === undefined ? undefined : raw ? body : JSON.stringify(body),
      headers: { apikey: KEY, Authorization: `Bearer ${bearer}`, ...(body === undefined ? {} : { 'Content-Type': raw ? 'image/jpeg' : 'application/json' }), ...headers } });
  } catch { throw new Error("Can't reach the server. Check your internet connection."); }
  if (res.status === 401 && auth && !token && session && again && await refresh()) return send(method, path, body, { auth, headers, raw }, false);
  const type = res.headers.get('content-type') || '';
  const data = res.ok && type.startsWith('image/') ? await res.blob() : await res.text().then((t) => { try { return t ? JSON.parse(t) : null; } catch { return t; } });
  if (!res.ok) throw Object.assign(new Error(data?.message || data?.error || data?.msg || `The server answered ${res.status}.`), { status: res.status });
  return data;
}
/// One at a time: two refreshes with the same token would sign the person out.
function refresh() {
  refreshing ||= (async () => {
    try { keep(await send('POST', 'auth/v1/token?grant_type=refresh_token', { refresh_token: session.refresh_token }, { auth: false })); return true; }
    catch (e) { if (e.status) { keep(null); state.me = null; } return false; } finally { refreshing = null; }
  })();
  return refreshing;
}
const rpc = (fn, args = {}, o) => send('POST', `rest/v1/rpc/${fn}`, args, o);
const all = (table, order) => send('GET', `rest/v1/${table}?select=*&order=${order}`);

// MARK: everyone
export async function loadPublic() {
  if (state.demo) return;
  const quiet = (p) => p.catch(() => null);
  const [look, news, reviews] = await Promise.all([quiet(send('GET', 'rest/v1/app_look?select=automatic,look,off', undefined, { auth: false })),
    quiet(rpc('current_news', {}, { auth: false })), quiet(rpc('public_reviews', {}, { auth: false }))]);
  if (look?.[0]) { state.look = look[0]; localStorage.setItem('glow.look', JSON.stringify(look[0])); }
  if (news) state.news = news;
  if (reviews && !isManager()) state.reviews = reviews;
}
export const addRequestPhoto = (id, name, jpeg) => send('POST', `storage/v1/object/request-photos/${id}/${name}.jpg`, jpeg, { auth: false, raw: true });
export async function sendReview(r) {
  if (state.demo) { state.reviews.unshift({ ...r, id: uuid(), status: 'pending', created_at: new Date().toISOString() }); return; }
  await send('POST', 'rest/v1/reviews', r, { auth: false, headers: { Prefer: 'return=minimal' } });
}

// MARK: signing in
export async function signIn(email, password) {
  keep(await send('POST', 'functions/v1/sign-in', { email: email.trim().toLowerCase(), password }, { auth: false }));
  localStorage.setItem('glow.email', email.trim().toLowerCase());
  await load();
}
export async function signOut() {
  const t = session?.access_token;
  keep(null);
  // Customers' homes don't stay in this browser.
  pictures.forEach((p) => p.then((u) => u && URL.revokeObjectURL(u), () => {})); pictures.clear();
  Object.assign(state, { me: null, expired: false, demo: false, team: [], requests: [], clients: [], jobs: [], crewJobs: [], messages: [], marks: {}, readBy: {}, reviews: [], settings: null });
  if (t) send('POST', 'auth/v1/logout?scope=local', {}, { token: t }).catch(() => {});
  await loadPublic();
}
export const forgot = (email) => rpc('forgot_password', { p_email: email }, { auth: false });
export async function changePassword(old, fresh) {
  if (state.demo) throw new Error('Sample data is on: no real password was changed.');
  const email = localStorage.getItem('glow.email') || state.me?.email;
  const s = await send('POST', 'functions/v1/sign-in', { email, password: old }, { auth: false });
  await send('PUT', 'auth/v1/user', { password: fresh }, { token: s.access_token });
  keep(s); await load();
}

// MARK: the team's lists
export async function load() {
  if (state.demo) return;
  if (!session) { state.me = null; return; }
  const me = await rpc('my_profile');
  if (!me) {
    const p = await rpc('my_password');
    if (p.on_team && p.expired) { state.me = null; state.expired = true; return; }
    const demo = await rpc('am_i_demo').catch(() => false);
    await signOut();
    if (demo) { startDemo('owner'); return; }
    throw new Error("This account isn't on the team.");
  }
  state.me = me; state.expired = false;
  [state.team, state.messages, state.readBy] = await Promise.all([rpc('team_list'), all('messages', 'created_at.asc'),
    rpc('read_by_others').then((r) => Object.fromEntries(r.map((x) => [x.peer, x.last_read])))]);
  state.marks = Object.fromEntries((await all('message_reads', 'peer.asc')).map((x) => [x.peer, x.last_read]));
  if (!isManager()) { state.crewJobs = await rpc('crew_jobs'); return; }
  [state.requests, state.clients, state.jobs, state.reviews, state.settings] = await Promise.all([all('quote_requests', 'created_at.desc'), all('clients', 'name.asc'),
    all('jobs', 'date.asc'), all('reviews', 'created_at.desc'), rpc('my_settings')]);
  state.news = await rpc('current_news').catch(() => state.news);
}

const LIST = { announcements: 'news', quote_requests: 'requests', clients: 'clients', jobs: 'jobs', reviews: 'reviews' };
/// Only the given fields, so a change made on a phone meanwhile isn't undone.
export async function patch(table, id, fields) {
  if (!state.demo) await send('PATCH', `rest/v1/${table}?id=eq.${id}`, fields, { headers: { Prefer: 'return=minimal' } });
  const row = state[LIST[table]].find((x) => x.id === id);
  if (row) Object.assign(row, fields);
}
export async function insert(table, row) {
  row = { id: uuid(), ...row };
  if (state.demo) { if (table === 'jobs') row = { ...JOB, invoice_no: 1100 + state.jobs.length, ...row }; }
  else row = (await send('POST', `rest/v1/${table}`, row, { headers: { Prefer: 'return=representation' } }))[0];
  state[LIST[table]].push(row);
  if (table === 'jobs') state.jobs.sort((a, b) => new Date(a.date) - new Date(b.date));
  return row;
}
export async function remove(table, id) {
  // Its photos go too, also the ones added on a phone since this page loaded.
  const owners = table === 'clients' ? state.jobs.filter((j) => j.client_id === id).map((j) => j.id) : ['quote_requests', 'jobs'].includes(table) ? [id] : [];
  const source = table === 'quote_requests' ? 'quote_requests' : 'jobs', bucket = table === 'quote_requests' ? 'request-photos' : 'visit-photos';
  const photos = state.demo || !owners.length ? [] : (await send('GET', `rest/v1/${source}?select=id,photos&id=in.(${owners.join(',')})`)).flatMap((r) => r.photos.map((n) => `${bucket}/${r.id}/${n}.jpg`));
  if (!state.demo) await send('DELETE', `rest/v1/${table}?id=eq.${id}`);
  for (const p of photos) await send('DELETE', `storage/v1/object/${p}`).catch(() => {});
  const k = LIST[table] || table;
  state[k] = state[k].filter((x) => x.id !== id);
  if (table === 'clients') state.jobs = state.jobs.filter((j) => j.client_id !== id);
}
/// Done or skipped; a repeating visit books its next one (the same rule as OwnerStore.setStatus).
export async function setStatus(j, status) {
  const open = j.status === 'scheduled';
  await patch('jobs', j.id, { status });
  if (!open || status === 'scheduled' || j.repeats === 'One time') return;
  const d = new Date(j.date), n = new Date(d);
  if (j.repeats === 'Monthly') { n.setDate(1); n.setMonth(d.getMonth() + 1); n.setDate(Math.min(d.getDate(), new Date(n.getFullYear(), n.getMonth() + 1, 0).getDate())); }
  else n.setDate(d.getDate() + (j.repeats === 'Weekly' ? 7 : 14));
  if (state.jobs.some((x) => x.client_id === j.client_id && +new Date(x.date) === +n)) return;
  await insert('jobs', { client_id: j.client_id, date: n.toISOString(), services: j.services, price: j.price, repeats: j.repeats, add_ons: j.add_ons.filter((a) => !a.off), notes: j.notes, crew: j.crew, crew_notes: j.crew_notes });
}
export async function crewDone(j, done) {
  if (!state.demo) await rpc('crew_set_done', { job: j.id, done });
  j.status = done ? 'done' : 'scheduled';
}
export async function sendMessage(to, body) {
  const m = { id: uuid(), recipient: to, broadcast: !to, body };
  if (!state.demo) await send('POST', 'rest/v1/messages', m, { headers: { Prefer: 'return=minimal' } });
  state.messages.push({ ...m, sender: state.me.id, created_at: new Date().toISOString() });
}
export async function markRead(peer) {
  state.marks[peer] = new Date().toISOString();
  if (!state.demo) await rpc('mark_read', { peer }).catch(() => {});
}
const pictures = new Map();
/// An address for an <img>; each picture is fetched once.
export async function photo(bucket, folder, name) {
  if (!pictures.has(name)) {
    if (state.demo) return null;
    const p = send('GET', `storage/v1/object/authenticated/${bucket}/${folder}/${name}.jpg`).then((b) => URL.createObjectURL(b));
    pictures.set(name, p); p.catch(() => pictures.delete(name));
  }
  return pictures.get(name);
}
// The lists may have been loaded again while a photo was on its way, so the visit is looked up by its id each time.
const onVisit = (id, change) => [...state.jobs, ...state.crewJobs].filter((j) => j.id === id).forEach((j) => { j.photos = change(j.photos || []); });
/// The visit's own list changes through a function on the server, so nobody's save drops a photo another person just added.
export async function addVisitPhoto(job, kind, jpeg) {
  const name = `${kind}-${uuid()}`;
  if (!state.demo) {
    await send('POST', `storage/v1/object/visit-photos/${job}/${name}.jpg`, jpeg, { raw: true });
    await rpc('set_visit_photo', { job, photo: name, keep: true });
  }
  pictures.set(name, Promise.resolve(URL.createObjectURL(jpeg)));
  onVisit(job, (l) => (l.includes(name) ? l : [...l, name]));
}
export async function removeVisitPhoto(job, name) {
  if (!state.demo) {
    await rpc('set_visit_photo', { job, photo: name, keep: false });
    await send('DELETE', `storage/v1/object/visit-photos/${job}/${name}.jpg`).catch(() => {});
  }
  pictures.delete(name); onVisit(job, (l) => l.filter((n) => n !== name));
}

// MARK: sign-ins and announcements (owner and IT / admin; the server checks again)
export async function manageTeam(action, member, password) {
  if (!state.demo) { await send('POST', 'functions/v1/manage-team', { action, member, password }); await load(); return; }
  if (action === 'add') state.team.push({ ...member, id: uuid() });
  else if (action === 'remove') { state.team = state.team.filter((m) => m.id !== member.id); state.jobs.filter((j) => j.status === 'scheduled').forEach((j) => { j.crew = j.crew.filter((x) => x !== member.id); }); }
  else Object.assign(state.team.find((m) => m.id === member.id), { name: member.name }, password ? { wants_reset: false } : {});
}
export async function postNews(title, body) {
  const n = { id: uuid(), title, body };
  if (state.demo) { state.news.unshift({ ...n, created_at: new Date().toISOString(), author: state.me.name }); return; }
  await send('POST', 'rest/v1/announcements', n, { headers: { Prefer: 'return=minimal' } });
  state.news = await rpc('current_news').catch(() => [{ ...n, created_at: new Date().toISOString() }, ...state.news]);
}

// MARK: notifications in this browser
/// The website one folder up uses this too, so the worker is found from this file, not from the page.
async function worker() {
  const reg = await navigator.serviceWorker.register(new URL('../sw.js', import.meta.url)), w = reg.installing || reg.waiting;
  if (!reg.active && w) await new Promise((ok, no) => w.addEventListener('statechange', () => { if (w.state === 'activated') ok(); if (w.state === 'redundant') no(new Error("Notifications couldn't be set up. Please reload and try again.")); }));
  return reg;
}
export async function notifications(kind, on) {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) throw new Error("This browser can't show notifications. On an iPhone, add the app to the Home Screen first.");
  const reg = await worker();
  if (!on) {
    const s = await reg.pushManager.getSubscription();
    if (s) await rpc('unregister_web', { p_endpoint: s.endpoint, p_kind: kind }, { auth: false });
    localStorage.removeItem('glow.push.' + kind); return;
  }
  const { key } = await send('GET', 'functions/v1/web-push-key', undefined, { auth: false });
  const bytes = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  let s;
  try { s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes }); }
  catch { throw new Error("Notifications weren't allowed. You can change that in the browser's settings for this site."); }
  const k = s.toJSON().keys;
  await rpc('register_web', { p_endpoint: s.endpoint, p_p256dh: k.p256dh, p_auth: k.auth, p_kind: kind }, { auth: kind === 'team' });
  localStorage.setItem('glow.push.' + kind, '1');
}
export const notifying = (kind) => localStorage.getItem('glow.push.' + kind) === '1';

// MARK: sample data
const JOB = { status: 'scheduled', repeats: 'One time', add_ons: [], deposit: null, amount_paid: null, paid: false, notes: '', crew: [], crew_notes: '', photos: [], services: [], price: null };
export function startDemo(role = 'owner') {
  const at = (d, h, m = 0) => { const x = new Date(); x.setHours(h, m, 0, 0); x.setDate(x.getDate() + d); return x.toISOString(); };
  const team = [{ id: 'o', name: 'Owner', role: 'owner', email: '' }, { id: 'm', name: 'Maya Cole', role: 'crew', email: 'maya@example.com' }, { id: 't', name: 'Theo Grant', role: 'crew', email: 'theo@example.com', wants_reset: true }, { id: 's', name: 'Sam Reyes', role: 'admin', email: 'sam@example.com' }];
  const clients = [['ana', 'Ana Rivera', '(555) 010-2231', 'ana@example.com', '1420 Sample Ave, Charlotte, NC 28203'], ['jo', 'Joanne Park', '(555) 010-7782', 'jo@example.com', '301 Demo Ln, Matthews, NC 28105'], ['mark', 'Marcus Bell', '(555) 010-4410', 'marcus@example.com', '88 Example St, Charlotte, NC 28202']]
    .map(([id, name, phone, email, address]) => ({ id, name, phone, email, address, notes: '' }));
  const jobs = [{ id: 'j1', invoice_no: 1001, client_id: 'mark', date: at(-7, 14), services: ['Office Package'], price: 32000, repeats: 'Weekly', status: 'done', amount_paid: 32000, paid: true, crew: ['m', 't'] },
    { id: 'j2', invoice_no: 1002, client_id: 'jo', date: at(-3, 10), services: ['Deep cleaning'], price: 24000, status: 'done', add_ons: [{ id: 'a', name: 'Window Wash', price: 6000, off: false }, { id: 'b', name: '20% off offer', price: 6000, off: true }], deposit: 5000, deposit_method: 'Venmo', crew: ['t'] },
    { id: 'j3', invoice_no: 1003, client_id: 'ana', date: at(0, 10), services: ['Regular cleaning'], price: 14000, repeats: 'Every two weeks', crew: ['m'], crew_notes: 'Use the side door. Please do the kitchen first.' },
    { id: 'j4', invoice_no: 1004, client_id: 'mark', date: at(0, 14), services: ['Office Package'], price: 32000, repeats: 'Weekly', crew: ['m', 't'] }].map((j) => ({ ...JOB, ...j }));
  Object.assign(state, { demo: true, expired: false, team, clients, jobs, me: team.find((x) => x.role === role), marks: {}, readBy: {},
    crewJobs: jobs.filter((j) => j.crew.includes('m') && new Date(j.date) >= new Date(at(0, 0))).map((j) => { const c = clients.find((x) => x.id === j.client_id); return { ...j, client_name: c.name, phone: c.phone, address: c.address, extras: [], crew_names: ['Maya Cole'] }; }),
    requests: [{ id: 'r1', created_at: at(-1, 16), name: 'Lena Ortiz', email: 'lena@example.com', phone: '(555) 010-9034', address: '77 Placeholder Rd, Charlotte, NC 28205', space: 'Home', bedrooms: 4, bathrooms: 3, services: ['Move-in / move-out cleaning'], frequency: 'One time', message: 'Moving out on the 30th.', status: 'new', quote: null, add_ons: [], heard: 'Instagram', photos: [] }],
    messages: [{ id: 'm1', sender: 'm', recipient: 'o', broadcast: false, body: 'Sample: the side door code worked, thanks.', created_at: at(0, 1) }, { id: 'm2', sender: 'o', recipient: null, broadcast: true, body: 'Sample: please bring extra microfiber cloths on Monday.', created_at: at(-1, 9) }],
    reviews: [{ id: 'v1', name: 'Ana Rivera', stars: 5, body: 'Sample review: the kitchen sparkles.', status: 'pending', created_at: at(-1, 9) }],
    news: [{ id: 'n1', title: 'Sample: weather update', body: 'Sample message. Some visits may shift.', created_at: at(0, 1) }],
    settings: { pay_link: 'https://example.com/pay/sample', venmo: 'Sample-Glow', cash_app: '', zelle: '', texts: {} } });
}
