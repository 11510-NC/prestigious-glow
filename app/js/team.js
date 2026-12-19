import { h, run, field, choose, sheet, ask, toast, money, cents, time, dayName, sameDay } from './ui.js';
import * as db from './data.js';
import { SITE, SERVICES } from './site.js';
const { state } = db;

const total = (j) => Math.max(0, (j.price || 0) + j.add_ons.reduce((s, a) => s + (a.off ? -a.price : a.price), 0));
const due = (j) => (j.paid ? 0 : Math.max(0, total(j) - (j.deposit || 0) - (j.amount_paid || 0)));
const who = (id) => state.clients.find((c) => c.id === id);
const what = (s) => (s.length ? s.join(', ') : 'Cleaning');
const digits = (p) => (p || '').replace(/[^\d+]/g, '');
const reach = (p, e, a) => h('div.row', {}, p && h('a.ghost.small', { href: 'tel:' + digits(p) }, 'Call'), p && h('a.ghost.small', { href: 'sms:' + digits(p) }, 'Text'), e && h('a.ghost.small', { href: 'mailto:' + e }, 'Email'),
  a && h('a.ghost.small', { href: 'https://maps.apple.com/?daddr=' + encodeURIComponent(a), target: '_blank', rel: 'noopener' }, 'Map'));
const unread = () => state.messages.filter((m) => m.sender !== state.me.id && m.created_at > (state.marks[m.broadcast ? ALL : m.sender] || '')).length;
const ALL = '00000000-0000-0000-0000-000000000000';
export const waiting = () => (db.isManager() ? state.requests.filter((r) => r.status === 'new').length : 0) + (state.me ? unread() : 0);

// MARK: signing in
let role = localStorage.getItem('glow.role') || '';
export function signInPage(redraw) {
  if (state.expired) return passwordPage('Your password has to be changed before you go on.', redraw);
  const email = h('input', { type: 'email', autocomplete: 'username', value: localStorage.getItem('glow.remember') ? localStorage.getItem('glow.email') || '' : '' }), pass = h('input', { type: 'password', autocomplete: 'current-password' });
  const keep = h('input', { type: 'checkbox', checked: !!localStorage.getItem('glow.remember') });
  return h('div.narrow', {}, h('h1', {}, 'Team sign-in'), h('p', {}, "For the Prestigious Glow team. Customers don't need an account: ", h('a', { href: '../#quote' }, 'get a free quote'), '.'),
    h('form.card', { onsubmit: (e) => { e.preventDefault(); e.target.querySelector('.primary').click(); } }, field('Email', email), field('Password', pass), h('label.check', {}, keep, 'Remember my email'),
      h('button.primary', { type: 'button', onclick: run(async () => { if (keep.checked) localStorage.setItem('glow.remember', '1'); else localStorage.removeItem('glow.remember'); await db.signIn(email.value, pass.value); redraw(); }) }, 'Sign In'),
      h('button.link', { type: 'button', onclick: run(async () => {
        if (!email.value.includes('@')) throw new Error('Type your email first.');
        if (!await ask('Ask for a new password?', 'The owner or IT / admin is told, sets a new one and gives it to you.', 'Ask')) return;
        await db.forgot(email.value.trim()); toast('Asked. If that email has a sign-in, the owner and IT / admins now see it.');
      }) }, 'Forgot password?')),
    h('p', {}, 'Just looking? Nothing here is real:'), h('div.row', {}, [['owner', 'Owner'], ['crew', 'Crew'], ['admin', 'IT / Admin']].map(([r, t]) => h('button.ghost.small', { onclick: () => { db.startDemo(r); redraw(); } }, 'Sample ' + t))));
}
function passwordPage(note, redraw) {
  const a = h('input', { type: 'password', autocomplete: 'current-password' }), b = h('input', { type: 'password', autocomplete: 'new-password' }), c = h('input', { type: 'password', autocomplete: 'new-password' });
  return h('div.narrow', {}, note && h('p.note', {}, note), field('Current password', a), field('New password', b), field('New password again', c), h('button.primary', { onclick: run(async () => {
    const least = state.me?.role === 'crew' ? 8 : 12;
    if (b.value !== c.value) throw new Error("The two new passwords aren't the same.");
    if (b.value.length < least) throw new Error(`Use ${least} characters or more.`);
    if (b.value === a.value) throw new Error("Pick a password you don't have now.");
    await db.changePassword(a.value, b.value); toast('Password changed'); document.querySelector('dialog')?.close(); redraw();
  }) }, 'Change Password'), state.expired && h('button.link', { onclick: run(async () => { await db.signOut(); redraw(); }) }, 'Sign Out'));
}

// MARK: the team's page
export function page(sub, go, redraw) {
  const tabs = db.isManager() ? [['requests', 'Requests'], ['schedule', 'Schedule'], ['invoices', 'Invoices'], ['clients', 'Clients'], ['messages', 'Messages'], ['reviews', 'Reviews']] : [['visits', 'Your visits'], ['messages', 'Messages']];
  const on = tabs.some(([k]) => k === sub) ? sub : tabs[0][0];
  const count = { requests: db.isManager() ? state.requests.filter((r) => r.status === 'new').length : 0, messages: unread(), reviews: state.reviews.filter((r) => r.status === 'pending').length };
  const body = { requests, schedule, invoices, clients, messages, reviews, visits }[on](redraw, go);
  return [state.demo && h('p.note', {}, h('b', {}, 'SAMPLE DATA'), ' · nothing is saved ', h('button.link', { onclick: run(async () => { await db.signOut(); redraw(); }) }, 'Leave')),
    h('div.teamhead', {}, h('div', {}, h('h1', {}, `Hi, ${state.me.name.split(' ')[0]}`), h('small', {}, { owner: 'Owner', crew: 'Crew', admin: 'IT / Admin' }[state.me.role])), h('button.ghost.small', { onclick: () => account(redraw) }, 'Account')),
    h('nav.sub', { 'aria-label': 'Team pages' }, tabs.map(([k, t]) => h('a', { href: '#/team/' + k, 'aria-current': k === on ? 'page' : null }, t, count[k] ? h('b.badge', {}, count[k]) : null))), body];
}
function account(redraw) {
  const d = sheet('Account', h('button.ghost', { onclick: () => { d.close(); sheet('Change Password', passwordPage('', redraw)); } }, 'Change Password'),
    h('button.ghost', { onclick: run(async () => { if (state.demo) throw new Error('Sample data is on.'); const on = !db.notifying('team'); await db.notifications('team', on); toast(on ? 'This browser now gets notifications.' : 'Turned off.'); d.close(); }) }, db.notifying('team') ? 'Turn Notifications Off Here' : 'Notifications in This Browser'),
    window.glowInstall && h('button.ghost', { onclick: async () => { const p = window.glowInstall; window.glowInstall = null; d.close(); await p.prompt(); } }, 'Install on This Device'),
    h('p', {}, 'Routes, photos, looks and sign-ins are managed in the iPhone and Mac app.'),
    h('button.ghost.bad', { onclick: run(async () => { if (db.notifying('team')) await db.notifications('team', false).catch(() => {}); await db.signOut(); d.close(); redraw(); }) }, state.demo ? 'Leave Sample Data' : 'Sign Out'));
}

function requests(redraw) {
  const list = state.requests, part = (t, l) => l.length ? [h('h2', {}, t), l.map((r) => h('button.item', { onclick: () => request(r, redraw) }, h('div', {}, h('b', {}, r.name), h('span', {}, `${r.space} · ${r.frequency}`), h('span', {}, what(r.services))), h('span.pill.' + r.status, {}, r.status)))] : null;
  return list.length ? [part('Open', list.filter((r) => !['booked', 'closed'].includes(r.status))), part('Booked & closed', list.filter((r) => ['booked', 'closed'].includes(r.status)))] : h('p.empty', {}, 'No requests yet. They show up here when a customer asks for a quote.');
}
function request(r, redraw) {
  if (!r.seen_at) db.patch('quote_requests', r.id, { seen_at: new Date().toISOString() }).catch(() => {});
  const size = (r.space === 'Home' ? [r.bedrooms != null && `${r.bedrooms} bed`, r.bathrooms != null && `${r.bathrooms} bath`] : [r.office_size]).filter(Boolean).join(' · ');
  const price = h('input', { inputmode: 'decimal', value: r.quote == null ? '' : String(r.quote / 100) }), pics = h('div.row.photos');
  r.photos.forEach(async (n) => { const u = await db.photo('request-photos', r.id, n).catch(() => null); if (u) pics.append(h('a', { href: u, target: '_blank' }, h('img', { src: u, alt: "Customer's photo" }))); });
  const all = () => total({ price: r.quote, add_ons: r.add_ons });
  const d = sheet(r.name, reach(r.phone, r.email, r.address), h('p', {}, [r.space, size, r.frequency].filter(Boolean).join(' · ')), h('p', {}, what(r.services)), r.address && h('p', {}, r.address), r.message && h('p.note', {}, r.message), r.heard && h('small', {}, 'Heard about us: ' + r.heard), pics,
    field('Status', choose([['new', 'New'], ['contacted', 'Contacted'], ['quoted', 'Quoted'], ['booked', 'Booked'], ['closed', 'Closed']], r.status, async (v) => { try { await db.patch('quote_requests', r.id, { status: v }); redraw(); } catch (e) { toast(e.message, true); } })),
    h('div.two', {}, field('Quote ($)', price), h('button.ghost', { onclick: run(async () => {
      const c = cents(price.value); if (c === undefined) throw new Error('Type a plain amount, like 180 or 180.50.');
      await db.patch('quote_requests', r.id, { quote: c, ...(c != null && ['new', 'contacted'].includes(r.status) ? { status: 'quoted' } : {}) }); toast('Saved'); d.close(); request(r, redraw); redraw();
    }) }, 'Save Quote')),
    r.add_ons.length ? h('p', {}, r.add_ons.map((a) => `${a.name} ${a.off ? '−' : '+'}${money(a.price)}`).join(', ') + ` · Total ${money(all())}`) : null,
    h('button.primary', { onclick: run(async () => {
      const same = (a, b) => a && b && digits(a) === digits(b);
      let c = who(r.client_id) || state.clients.find((x) => (r.email && x.email.toLowerCase() === r.email.toLowerCase()) || same(r.phone, x.phone));
      c ||= await db.insert('clients', { name: r.name, phone: r.phone, email: r.email, address: r.address, notes: [r.space, size].filter(Boolean).join(' · ') });
      if (r.client_id !== c.id) await db.patch('quote_requests', r.id, { client_id: c.id });
      d.close(); visit({ client_id: c.id, services: r.services, price: r.quote, add_ons: r.add_ons, repeats: r.frequency }, redraw, () => r.status !== 'booked' && db.patch('quote_requests', r.id, { status: 'booked' }));
    }) }, r.client_id ? 'Book a Visit' : 'Add as Client & Book a Visit'),
    h('button.link.bad', { onclick: run(async () => { if (await ask('Delete this request?', "It can't be brought back.", 'Delete')) { await db.remove('quote_requests', r.id); d.close(); redraw(); } }) }, 'Delete Request'));
}

function schedule(redraw) {
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const next = state.jobs.filter((j) => new Date(j.date) >= start), days = [...new Set(next.map((j) => new Date(j.date).toDateString()))];
  return [h('button.primary', { disabled: !state.clients.length, onclick: () => visit({}, redraw) }, 'Add a Visit'), !next.length && h('p.empty', {}, state.clients.length ? 'Nothing booked from today on.' : 'Add a client first.'),
    days.map((d) => { const l = next.filter((j) => new Date(j.date).toDateString() === d), sum = l.filter((j) => j.status !== 'skipped').reduce((s, j) => s + total(j), 0);
      return [h('h2', {}, (sameDay(d, new Date()) ? 'Today · ' : '') + dayName(d), sum ? h('small', {}, ' ' + money(sum)) : null), l.map((j) => h('button.item' + (j.status === 'skipped' ? '.skipped' : ''), { onclick: () => visit(j, redraw) },
        h('time', {}, time(j.date)), h('div', {}, h('b', {}, who(j.client_id)?.name || 'Client'), h('span', {}, what(j.services)), h('span', {}, [who(j.client_id)?.address, state.team.filter((m) => j.crew.includes(m.id)).map((m) => m.name).join(', ')].filter(Boolean).join(' · '))),
        h('div.end', {}, total(j) ? h('b', {}, money(total(j))) : null, j.status === 'done' ? h('span.pill.booked', {}, 'done') : null)))]; })];
}
function visit(v, redraw, after) {
  const isNew = !v.id, j = { repeats: 'One time', add_ons: [], services: [], crew: [], notes: '', crew_notes: '', price: null, client_id: state.clients[0]?.id, ...v };
  const d0 = j.date ? new Date(j.date) : new Date(new Date().setHours(33, 0, 0, 0)), pad = (n) => String(n).padStart(2, '0');
  const when = h('input', { type: 'datetime-local', step: 900, value: `${d0.getFullYear()}-${pad(d0.getMonth() + 1)}-${pad(d0.getDate())}T${pad(d0.getHours())}:${pad(d0.getMinutes())}` });
  const price = h('input', { inputmode: 'decimal', value: j.price == null ? '' : String(j.price / 100) }), same = h('div.small');
  const services = new Set(j.services), crew = new Set(j.crew), tick = (set, k, t) => h('label', {}, h('input', { type: 'checkbox', checked: set.has(k), onchange: (e) => (e.target.checked ? set.add(k) : set.delete(k)) }), t);
  const others = () => { const t = new Date(when.value); same.replaceChildren(...state.jobs.filter((o) => o.id !== j.id && o.status !== 'skipped' && sameDay(o.date, t)).map((o) => h('div', {}, `${time(o.date)} ${who(o.client_id)?.name || ''}${Math.abs(new Date(o.date) - t) < 36e5 ? ' · close to this time' : ''}`))); };
  when.addEventListener('change', others); others();
  const client = choose(state.clients.map((c) => [c.id, c.name]), j.client_id, (x) => { j.client_id = x; }), rep = choose(SITE.often, j.repeats, (x) => { j.repeats = x; });
  const notes = h('textarea', { rows: 2, value: j.notes }), crewNotes = h('textarea', { rows: 2, value: j.crew_notes }), c = who(j.client_id);
  const act = (status, t) => h('button.ghost.small', { onclick: run(async () => { await db.setStatus(v, status); d.close(); redraw(); }) }, t);
  const d = sheet(isNew ? 'Book a Visit' : 'Visit', !isNew && c && reach(c.phone, c.email, c.address),
    !isNew && h('div.row', {}, j.status === 'scheduled' ? [act('done', 'Mark Done'), act('skipped', 'Skip')] : act('scheduled', 'Back to Scheduled')),
    field('Client', client), field('When', when), same, field('Repeats', rep), h('div.checks', {}, SERVICES.map(([n]) => tick(services, n, n))), field('Price ($)', price),
    j.add_ons.length ? h('p', {}, j.add_ons.map((a) => `${a.name} ${a.off ? '−' : '+'}${money(a.price)}`).join(', ')) : null,
    h('h3', {}, 'Crew'), h('div.checks', {}, state.team.filter((m) => m.role === 'crew').map((m) => tick(crew, m.id, m.name))), field('Notes for the crew', crewNotes), field('Private notes', notes),
    h('button.primary', { onclick: run(async () => {
      const p = cents(price.value), t = new Date(when.value); if (p === undefined) throw new Error('Type a plain price, like 180 or 180.50.'); if (isNaN(t)) throw new Error('Pick a day and time.');
      const row = { client_id: client.value, date: t.toISOString(), services: SERVICES.map(([n]) => n).filter((n) => services.has(n)), price: p, repeats: rep.value, crew: [...crew], crew_notes: crewNotes.value.trim(), notes: notes.value.trim() };
      if (isNew) await db.insert('jobs', { ...row, add_ons: j.add_ons });
      else { const got = (j.deposit || 0) + (j.amount_paid || 0), all = total({ ...j, price: p }); await db.patch('jobs', j.id, { ...row, ...(all > 0 ? { paid: got >= all } : {}) }); }
      await after?.(); d.close(); toast('Saved'); redraw();
    }) }, 'Save'),
    !isNew && h('button.link.bad', { onclick: run(async () => { if (await ask('Delete this visit?', "It's removed from the schedule.", 'Delete')) { await db.remove('jobs', j.id); d.close(); redraw(); } }) }, 'Delete Visit'));
}

let showPaid = false;
function invoices(redraw) {
  const all = state.jobs.filter((j) => j.status === 'done' || ((j.deposit || 0) + (j.amount_paid || 0) > 0 && j.status !== 'skipped')).sort((a, b) => new Date(b.date) - new Date(a.date)), open = all.filter((j) => !j.paid), list = showPaid ? all.filter((j) => j.paid) : open;
  return [h('div.seg', {}, [[false, `Unpaid (${open.length})`], [true, `Paid (${all.length - open.length})`]].map(([v, t]) => h('button', { 'aria-pressed': String(v === showPaid), onclick: () => { showPaid = v; redraw(); } }, t))),
    !showPaid && open.length ? h('p.big', {}, 'Still owed ', h('b', {}, money(open.reduce((s, j) => s + due(j), 0)))) : null, !list.length && h('p.empty', {}, showPaid ? 'No paid invoices yet.' : 'Nothing owed.'),
    list.map((j) => h('button.item', { onclick: () => (total(j) ? invoice(j, redraw) : visit(j, redraw)) }, h('div', {}, h('b', {}, who(j.client_id)?.name || 'Client'), h('span', {}, what(j.services)), h('span', {}, `PG-${j.invoice_no} · ${dayName(j.date)}`)), h('div.end', {}, h('b', {}, total(j) ? money(j.paid ? total(j) : due(j)) : 'Add a price'))))];
}
function invoice(j, redraw) {
  const c = who(j.client_id), s = state.settings || {}, owes = due(j), exact = (x) => (x < 0 ? '−' : '') + (Math.abs(x) / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
  const line = (a, b, cls = '') => h('div.line' + cls, {}, h('span', {}, a), h('b', {}, b)), long = (d) => new Date(d).toLocaleDateString('en-US', { dateStyle: 'long' });
  const pay = [s.pay_link && ['Card', s.pay_link], s.venmo && ['Venmo', '@' + s.venmo.replace(/^@/, '')], s.cash_app && ['Cash App', '$' + s.cash_app.replace(/^\$/, '')], s.zelle && ['Zelle', s.zelle]].filter(Boolean);
  const day = (d) => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), by = (...a) => { const t = a.filter(Boolean).join(', '); return t ? ` (${t})` : ''; };
  const d = sheet(`Invoice PG-${j.invoice_no}`, h('div.paper', {},
      h('div.paperhead', {}, h('img', { src: 'icons/logo.png', alt: SITE.name }), h('div', {}, h('b', {}, 'Invoice'), h('span', {}, `PG-${j.invoice_no}`))),
      h('div.paperstrip', {}, [['Issued', long(new Date())], ['Service date', long(j.date)], ['Total', exact(total(j))]].map(([a, b]) => h('div', {}, h('small', {}, a), h('b', {}, b)))),
      h('div.paperbody', {}, h('div.paperto', {}, h('small', {}, 'Bill to'), h('b', {}, c?.name || 'Client'), [c?.address, c?.phone, c?.email].filter(Boolean).map((t) => h('span', {}, t))),
        h('div.papertable', {}, h('div.papertop', {}, h('small', {}, 'Description'), h('small', {}, 'Amount')), line(what(j.services), exact(j.price || 0)), j.add_ons.map((a) => line(a.name, exact(a.off ? -a.price : a.price), a.off ? '.off' : ''))),
        h('div.paperend', {}, owes && pay.length ? h('div.paperpay', {}, h('small', {}, 'How to pay'), pay.map(([a, b]) => h('div', {}, h('span', {}, a), h('b', {}, b)))) : h('div'),
          h('div.papersum', {}, line('Total', exact(total(j)), '.strong'), j.deposit ? line('Deposit paid' + by(j.deposit_method, j.deposit_at && day(j.deposit_at)), exact(-j.deposit)) : null, j.amount_paid ? line('Paid' + by(j.payment_method), exact(-j.amount_paid)) : null,
            owes ? h('div.paperdue', {}, h('span', {}, 'Balance due'), h('b', {}, exact(owes))) : h('div.paperdue.paid', {}, h('b', {}, '✓ Paid in full'))))),
      h('div.paperfoot', {}, h('b', {}, `Thank you for choosing ${SITE.name}!`), h('span', {}, `Questions about this invoice? Call or text ${SITE.phone} or email ${SITE.email}.`), h('small', {}, `${SITE.name} · ${SITE.city}`))),
    h('div.row.noprint', {}, h('button.primary', { onclick: () => window.print() }, 'Print or Save as PDF'),
      h('button.ghost', { onclick: run(async () => { const all = total(j), on = !j.paid; await db.patch('jobs', j.id, { paid: on, amount_paid: on ? Math.max(0, all - (j.deposit || 0)) : null, ...(on ? {} : { payment_method: null }) }); d.close(); toast(on ? 'Marked paid' : 'Marked unpaid'); redraw(); }) }, j.paid ? 'Mark Unpaid' : 'Mark Paid'), h('button.ghost', { onclick: () => { d.close(); visit(j, redraw); } }, 'Edit Visit')));
}

let find = '';
function clients(redraw) {
  const list = h('div'), draw = () => { const q = find.toLowerCase(), l = state.clients.filter((c) => (c.name + c.address).toLowerCase().includes(q)).sort((a, b) => a.name.localeCompare(b.name));
    list.replaceChildren(...(l.length ? l.map((c) => h('button.item', { onclick: () => client(c, redraw) }, h('div', {}, h('b', {}, c.name), h('span', {}, c.address || c.phone)))) : [h('p.empty', {}, find ? 'No clients match.' : 'No clients yet.')])); };
  draw();
  return [h('input', { type: 'search', placeholder: 'Search clients', 'aria-label': 'Search clients', value: find, oninput: (e) => { find = e.target.value; draw(); } }), h('button.primary', { onclick: () => edit(null, redraw) }, 'Add a Client'), list];
}
function client(c, redraw) {
  const visits = state.jobs.filter((j) => j.client_id === c.id).sort((a, b) => new Date(b.date) - new Date(a.date));
  const d = sheet(c.name, reach(c.phone, c.email, c.address), c.address && h('p', {}, c.address), c.notes && h('p.note', {}, c.notes), h('div.row', {}, h('button.primary', { onclick: () => { d.close(); visit({ client_id: c.id }, redraw); } }, 'Book a Visit'), h('button.ghost', { onclick: () => { d.close(); edit(c, redraw); } }, 'Edit')),
    visits.map((j) => h('button.item', { onclick: () => { d.close(); visit(j, redraw); } }, h('div', {}, h('b', {}, dayName(j.date)), h('span', {}, what(j.services))), h('div.end', {}, total(j) ? money(total(j)) : '', h('small', {}, j.status)))));
}
function edit(c, redraw) {
  const f = Object.fromEntries(['name', 'phone', 'email', 'address'].map((k) => [k, h('input', { value: c?.[k] || '' })])); f.notes = h('textarea', { rows: 3, value: c?.notes || '' });
  const d = sheet(c ? 'Edit Client' : 'New Client', Object.entries(f).map(([k, i]) => field(k[0].toUpperCase() + k.slice(1), i)), h('button.primary', { onclick: run(async () => {
    const v = Object.fromEntries(Object.entries(f).map(([k, i]) => [k, i.value.trim()])); if (!v.name) throw new Error('Add a name.');
    if (c) await db.patch('clients', c.id, v); else await db.insert('clients', v); d.close(); toast('Saved'); redraw();
  }) }, 'Save'), c && h('button.link.bad', { onclick: run(async () => { const n = state.jobs.filter((j) => j.client_id === c.id).length; if (await ask(`Delete ${c.name}?`, n ? `Their ${n} visit${n === 1 ? '' : 's'} and invoices go too. It can't be brought back.` : "It can't be brought back.", 'Delete')) { await db.remove('clients', c.id); d.close(); redraw(); } }) }, 'Delete Client'));
}

let peer = null;
function messages(redraw) {
  const mine = state.me.id, name = (id) => state.team.find((m) => m.id === id)?.name || 'Former teammate', has = (m, p) => (p === ALL ? m.broadcast : !m.broadcast && ((m.sender === p && m.recipient === mine) || (m.sender === mine && m.recipient === p)));
  if (!peer) return [[ALL, 'Whole Team'], ...state.team.filter((m) => m.id !== mine).map((m) => [m.id, m.name])].map(([p, t]) => { const l = state.messages.filter((m) => has(m, p)), last = l[l.length - 1], n = l.filter((m) => m.sender !== mine && m.created_at > (state.marks[p] || '')).length;
    return h('button.item', { onclick: () => { peer = p; redraw(); } }, h('div', {}, h('b', {}, t), h('span', {}, last ? (last.sender === mine ? 'You: ' : '') + last.body : 'No messages yet')), n ? h('b.badge', {}, n) : null); });
  const l = state.messages.filter((m) => has(m, peer)), can = peer !== ALL || db.isManager(), text = h('textarea', { rows: 2, maxlength: 2000, placeholder: peer === ALL ? 'Message the whole team…' : 'Message…', 'aria-label': 'Message' }), last = l.filter((m) => m.sender === mine).pop();
  if (l.some((m) => m.sender !== mine && m.created_at > (state.marks[peer] || ''))) db.markRead(peer).then(redraw);
  return [h('button.link', { onclick: () => { peer = null; redraw(); } }, '‹ All messages'), h('h2', {}, peer === ALL ? 'Whole Team' : name(peer)), h('div.thread', {}, l.map((m) => h(m.sender === mine ? 'div.bubble.mine' : 'div.bubble', {}, peer === ALL && m.sender !== mine ? h('small', {}, name(m.sender)) : null, h('p', {}, m.body),
      h('small', {}, time(m.created_at), m === last && peer !== ALL ? (state.readBy[peer] >= m.created_at ? ' · Read' : ' · Sent') : '', m.sender === mine || (m.broadcast && db.isManager()) ? h('button.link', { onclick: run(async () => { if (await ask('Delete this message?', "It's gone for everyone in the conversation.", 'Delete')) { await db.remove('messages', m.id); redraw(); } }) }, 'Delete') : null)))),
    can ? h('div.compose', {}, text, h('button.primary', { onclick: run(async () => { const t = text.value.trim(); if (!t) return; if (peer === ALL && !await ask('Send to the whole team?', 'Everyone on the team will get this.', 'Send')) return; await db.sendMessage(peer === ALL ? null : peer, t); redraw(); }) }, 'Send')) : h('p.note', {}, 'Only the owner and IT / admins can message the whole team.')];
}

function reviews(redraw) {
  const set = (r, status) => run(async () => { await db.patch('reviews', r.id, { status }); redraw(); });
  return [['pending', 'Waiting for you'], ['approved', 'Shown on Home'], ['hidden', 'Hidden']].map(([s, t]) => { const l = state.reviews.filter((r) => r.status === s); return l.length || s === 'pending' ? [h('h2', {}, t), l.length ? l.map((r) => h('div.card', {}, h('b', {}, r.name), ' ', h('span.stars', {}, '★'.repeat(r.stars)), h('p', {}, r.body), h('div.row', {}, s !== 'approved' && h('button.ghost.small', { onclick: set(r, 'approved') }, 'Approve'), s !== 'hidden' && h('button.ghost.small', { onclick: set(r, 'hidden') }, 'Hide')))) : h('p.empty', {}, 'None waiting.')] : null; });
}

function visits(redraw) {
  if (!state.crewJobs.length) return h('p.empty', {}, "Nothing booked yet. Visits show up here when you're put on them.");
  let day = '';
  return state.crewJobs.map((j) => { const d = dayName(j.date), head = d !== day && h('h2', {}, (sameDay(j.date, new Date()) ? 'Today · ' : '') + d); day = d;
    return [head, h('div.card', {}, h('b', {}, time(j.date)), j.status === 'done' && h('span.pill.booked', {}, 'done'), h('h3', {}, j.client_name), h('p', {}, what(j.services.concat(j.extras || []))), h('p', {}, j.address), j.crew_notes && h('p.note', {}, j.crew_notes), reach(j.phone, '', j.address),
      sameDay(j.date, new Date()) && h('button.primary', { onclick: run(async () => { await db.crewDone(j, j.status !== 'done'); redraw(); }) }, j.status === 'done' ? 'Not done after all? Undo' : 'Mark Done'))]; });
}
