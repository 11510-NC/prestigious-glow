import { h, run, field, choose, sheet, ask, toast, money, cents, time, dayName, sameDay, shrink, isEmail } from './ui.js';
import * as db from './data.js';
import { SITE, SERVICES, NEWS } from './site.js';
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
    h('div.teamhead', {}, h('div', {}, h('h1', {}, `Hi, ${state.me.name.split(' ')[0]}`), h('small', {}, { owner: 'Owner', crew: 'Crew', admin: 'IT / Admin' }[state.me.role])), h('button.ghost.small', { onclick: () => account(redraw) }, 'Account', asking().length ? h('b.badge', {}, asking().length) : null)),
    h('nav.sub', { 'aria-label': 'Team pages' }, tabs.map(([k, t]) => h('a', { href: '#/team/' + k, 'aria-current': k === on ? 'page' : null }, t, count[k] ? h('b.badge', {}, count[k]) : null))), body];
}
function account(redraw) {
  const d = sheet('Account', db.isManager() && h('button.ghost', { onclick: () => { d.close(); people(redraw); } }, 'Team & Sign-ins', asking().length ? h('b.badge', {}, asking().length) : null), h('button.ghost', { onclick: () => { d.close(); sheet('Change Password', passwordPage('', redraw)); } }, 'Change Password'),
    h('button.ghost', { onclick: run(async () => { if (state.demo) throw new Error('Sample data is on.'); const on = !db.notifying('team'); await db.notifications('team', on); toast(on ? 'This browser now gets notifications.' : 'Turned off.'); d.close(); }) }, db.notifying('team') ? 'Turn Notifications Off Here' : 'Notifications in This Browser'),
    window.glowInstall && h('button.ghost', { onclick: async () => { const p = window.glowInstall; window.glowInstall = null; d.close(); await p.prompt(); } }, 'Install on This Device'),
    h('p', {}, db.isManager() ? 'Routes, looks, ready-made texts, payment details and backups are in the iPhone and Mac app.' : 'Saved routes and looks are in the iPhone and Mac app.'),
    h('button.ghost.bad', { onclick: run(async () => { if (db.notifying('team')) await db.notifications('team', false).catch(() => {}); await db.signOut(); d.close(); redraw(); }) }, state.demo ? 'Leave Sample Data' : 'Sign Out'));
}

function requests(redraw) {
  const list = state.requests, part = (t, l) => l.length ? [h('h2', {}, t), l.map((r) => h('button.item', { onclick: () => request(r, redraw) }, h('div', {}, h('b', {}, r.name), h('span', {}, `${r.space} · ${r.frequency}`), h('span', {}, what(r.services))), h('span.pill.' + r.status, {}, r.status)))] : null;
  return list.length ? [part('Open', list.filter((r) => !['booked', 'closed'].includes(r.status))), part('Booked & closed', list.filter((r) => ['booked', 'closed'].includes(r.status)))] : h('p.empty', {}, 'No requests yet. They show up here when a customer asks for a quote.');
}
function request(r, redraw) {
  if (!r.seen_at) db.patch('quote_requests', r.id, { seen_at: new Date().toISOString() }).catch(() => {});
  const size = (r.space === 'Home' ? [r.bedrooms != null && `${r.bedrooms} bed`, r.bathrooms != null && `${r.bathrooms} bath`] : [r.office_size]).filter(Boolean).join(' · ');
  const lines = priceLines('Quote', r.quote, r.add_ons), pics = h('div.row.photos');
  r.photos.forEach(async (n) => { const u = await db.photo('request-photos', r.id, n).catch(() => null); if (u) pics.append(h('a', { href: u, target: '_blank' }, h('img', { src: u, alt: "Customer's photo" }))); });
  const saveQuote = async () => {
    const v = lines.read(), f = changed(r, { quote: v.price, add_ons: v.add_ons }); if (!Object.keys(f).length) return;
    await db.patch('quote_requests', r.id, { ...f, ...((v.price != null || v.add_ons.length) && ['new', 'contacted'].includes(r.status) ? { status: 'quoted' } : {}) }); redraw();
  };
  const d = sheet(r.name, reach(r.phone, r.email, r.address), h('p', {}, [r.space, size, r.frequency].filter(Boolean).join(' · ')), h('p', {}, what(r.services)), r.address && h('p', {}, r.address), r.message && h('p.note', {}, r.message), r.heard && h('small', {}, 'Heard about us: ' + r.heard), pics,
    field('Status', choose([['new', 'New'], ['contacted', 'Contacted'], ['quoted', 'Quoted'], ['booked', 'Booked'], ['closed', 'Closed']], r.status, async (v) => { try { await db.patch('quote_requests', r.id, { status: v }); redraw(); } catch (e) { toast(e.message, true); } })),
    lines, h('div.row', {}, h('button.ghost', { onclick: run(async () => { await saveQuote(); toast('Saved'); d.close(); request(r, redraw); }) }, 'Save Quote'),
      h('button.ghost', { onclick: run(async () => {
        await saveQuote(); if (r.quote == null && !r.add_ons.length) throw new Error('Type a price first.');
        d.close(); sendSheet(quoteText(r), () => request(r, redraw));
      }) }, 'Send Quote')),
    h('button.primary', { onclick: run(async () => {
      await saveQuote();
      const same = (a, b) => a && b && digits(a) === digits(b);
      let c = who(r.client_id) || state.clients.find((x) => (r.email && x.email.toLowerCase() === r.email.toLowerCase()) || same(r.phone, x.phone));
      c ||= await db.insert('clients', { name: r.name, phone: r.phone, email: r.email, address: r.address, notes: [r.space, size].filter(Boolean).join(' · ') });
      if (r.client_id !== c.id) await db.patch('quote_requests', r.id, { client_id: c.id });
      d.close(); visit({ client_id: c.id, services: r.services, price: r.quote, add_ons: r.add_ons, repeats: r.frequency }, redraw, () => r.status !== 'booked' && db.patch('quote_requests', r.id, { status: 'booked' }));
    }) }, r.client_id ? 'Book a Visit' : 'Add as Client & Book a Visit'),
    h('button.link.bad', { onclick: run(async () => { if (await ask('Delete this request?', "It can't be brought back.", 'Delete')) { await db.remove('quote_requests', r.id); d.close(); redraw(); } }) }, 'Delete Request'));
}

// MARK: money on a quote or a visit (the same rules as App/Payments.swift)
const exact = (x) => (x < 0 ? '−' : '') + (Math.abs(x) / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
const plain = (c) => (c == null ? '' : String(c / 100));
const amount = (input) => { const c = cents(input.value); if (c === undefined) { input.focus(); throw new Error('Type a plain amount, like 180 or 180.50.'); } return c; };
const flat = (x) => JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v));
/// The fields of `now` that differ from the saved row.
const changed = (row, now) => Object.fromEntries(Object.entries(now).filter(([k, v]) => flat(v ?? null) !== flat(row[k] ?? null)));
/// The price, extras, discounts and total. read() gives { price, add_ons }, or says which amount is wrong.
function priceLines(title, price, addOns) {
  const main = h('input', { inputmode: 'decimal', value: plain(price) }), rows = h('div.lines'), sum = h('b'), list = [];
  const read = () => ({ price: amount(main), add_ons: list.map((a) => ({ id: a.id, name: a.name.value.trim() || (a.off ? 'Discount' : 'Extra'), price: amount(a.price) ?? 0, off: a.off, blank: !a.name.value.trim() && !a.price.value.trim() })).filter((a) => !a.blank).map(({ blank, ...a }) => a) });
  const so = () => { const n = (i) => cents(i.value) || 0; return { before: n(main) + list.filter((a) => !a.off).reduce((s, a) => s + n(a.price), 0), off: list.filter((a) => a.off).reduce((s, a) => s + n(a.price), 0) }; };
  const draw = () => { const s = so(); sum.textContent = money(Math.max(0, s.before - s.off)); more.hidden = list.length >= 30; box.dispatchEvent(new Event('money')); };
  const add = (a) => {
    const r = { id: a.id || db.uuid(), off: !!a.off, name: h('input', { value: a.name || '', 'aria-label': a.off ? 'Discount' : 'Extra', placeholder: a.off ? 'Discount' : 'Extra' }), price: h('input', { inputmode: 'decimal', value: a.price ? plain(a.price) : '', placeholder: '0', 'aria-label': a.off ? 'Discount amount' : 'Extra price' }) };
    const row = h('div.lineedit', {}, r.name, h('span', {}, r.off ? '−$' : '$'), r.price, h('button.link.bad', { type: 'button', 'aria-label': 'Remove ' + (a.name || 'line'), onclick: () => { list.splice(list.indexOf(r), 1); row.remove(); draw(); } }, 'Remove'));
    list.push(r); rows.append(row); return r;
  };
  const pick = (first, options) => choose([['', first], ...options], '', null, { 'aria-label': first });
  const extra = pick('Add an extra…', [...SERVICES.map(([n]) => n), ['other', 'Something else']]), less = pick('Add a discount…', [['20', '20% off offer'], ['other', 'Another discount']]);
  extra.addEventListener('change', () => { const r = add({ name: extra.value === 'other' ? '' : extra.value }); extra.value = ''; draw(); (r.name.value ? r.price : r.name).focus(); });
  less.addEventListener('change', () => { const offer = less.value === '20', before = so().before; less.value = ''; if (offer && !before) { toast('Type the price first.', true); return; } const r = add(offer ? { name: '20% off offer', price: Math.floor(before / 5), off: true } : { name: 'Discount', off: true }); draw(); if (!offer) r.price.focus(); });
  const more = h('div.two', {}, extra, less), box = h('div.moneybox', { oninput: () => draw() }, field(title + ' ($)', main), rows, more, h('div.line.strong', {}, h('span', {}, 'Total'), sum));
  addOns.forEach(add); draw(); box.read = read; return box;
}
const METHODS = ['Cash', 'Card', 'Check', 'Venmo', 'Cash App', 'Zelle', 'Other'];
/// Deposit and final payment. read() gives every money field of the visit; it's paid once what came in covers the total.
function payment(j, lines) {
  const how = (v) => choose([['', 'How: not set'], ...METHODS], v || '', null, { 'aria-label': 'How it was paid' }), day = (d) => { const x = d ? new Date(d) : new Date(); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
  const dep = h('input', { inputmode: 'decimal', value: plain(j.deposit) }), depHow = how(j.deposit_method), depDay = h('input', { type: 'date', value: day(j.deposit_at), 'aria-label': 'Deposit received on' }), depMore = h('div.two', {}, depHow, depDay);
  const fin = h('input', { inputmode: 'decimal', value: plain(j.amount_paid) }), finHow = how(j.payment_method), left = h('p'), rest = h('button.link', { type: 'button', onclick: () => { fin.value = plain(Math.max(0, sums().all - sums().dep)); draw(); } }, 'Mark the rest paid');
  const was = day(j.deposit_at);
  const sums = () => { let all = 0; try { all = total(lines.read()); } catch { /* still typing */ } return { all, dep: cents(dep.value) || 0, fin: cents(fin.value) || 0 }; };
  const draw = () => { const s = sums(), owes = s.all - s.dep - s.fin; depMore.hidden = !s.dep; finHow.hidden = !s.fin; rest.hidden = !s.all || owes <= 0; left.replaceChildren(...(!s.all ? [] : owes <= 0 ? [h('b', {}, 'Paid in full')] : ['Balance due ', h('b', {}, exact(owes))])); };
  const box = h('details.moneybox', { open: !!(j.deposit || j.amount_paid), oninput: () => draw() }, h('summary', {}, 'Deposit and payment'), field('Deposit ($)', dep), depMore, field('Final payment ($)', fin), finHow, left, rest);
  lines.addEventListener('money', draw); draw();
  box.read = () => {
    const l = lines.read(), d = amount(dep) || null, f = amount(fin) || null, all = total(l);
    return { ...l, deposit: d, deposit_method: d ? depHow.value || null : null, deposit_at: !d ? null : j.deposit_at && depDay.value === was ? j.deposit_at : new Date((depDay.value || day()) + 'T12:00').toISOString(),
      amount_paid: f, payment_method: f ? finHow.value || null : null, paid: all > 0 ? (d || 0) + (f || 0) >= all : !!j.paid };
  };
  return box;
}

// MARK: sending a quote or an invoice. The person's own Messages or mail opens with it written; they press send.
const firstName = (n) => (n || '').trim().split(/\s+/)[0] || 'there';
const payWays = () => { const s = state.settings || {}; return [s.pay_link && ['Card', s.pay_link], s.venmo && ['Venmo', '@' + s.venmo.replace(/^@/, '')], s.cash_app && ['Cash App', '$' + s.cash_app.replace(/^\$/, '')], s.zelle && ['Zelle', s.zelle]].filter(Boolean); };
const listed = (j, price) => [`${what(j.services)}: ${exact(price || 0)}`, ...j.add_ons.map((a) => `${a.name}: ${exact(a.off ? -a.price : a.price)}`)];
function invoiceText(j) {
  const c = who(j.client_id), owes = due(j), ways = owes ? payWays() : [];
  return { title: `Send Invoice PG-${j.invoice_no}`, to: c?.name || 'Client', phone: c?.phone, email: c?.email, subject: `Invoice PG-${j.invoice_no} from ${SITE.name}`, pdf: true,
    body: [`Hi ${firstName(c?.name)}, here's your invoice from ${SITE.name} for ${new Date(j.date).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}.`, '', `Invoice PG-${j.invoice_no}`, ...listed(j, j.price), `Total: ${exact(total(j))}`,
      j.deposit ? `Deposit paid: ${exact(-j.deposit)}` : null, j.amount_paid ? `Paid: ${exact(-j.amount_paid)}` : null, owes ? `Balance due: ${exact(owes)}` : "It's paid in full, thank you!",
      ...(ways.length ? ['', 'How to pay:', ...ways.map(([a, b]) => `${a}: ${b}`)] : []), '', `Questions? Call or text ${SITE.phone}.`].filter((x) => x !== null).join('\n') };
}
const quoteText = (r) => ({ title: 'Send Quote', to: r.name, phone: r.phone, email: r.email, subject: `Your free quote from ${SITE.name}`,
  body: [`Hi ${firstName(r.name)}, thanks for asking ${SITE.name}. Here's your free quote:`, '', ...listed(r, r.quote), ...(r.add_ons.length ? [`Total: ${exact(total({ price: r.quote, add_ons: r.add_ons }))}`] : []), '', `Reply here to book, or call ${SITE.phone}.`].join('\n') });
function sendSheet(m, back) {
  const text = h('textarea', { rows: 13, value: m.body, 'aria-label': 'Message' }), enc = encodeURIComponent, body = () => enc(text.value.replace(/\r?\n/g, '\r\n'));
  const link = (cls, label, href) => h('a.' + cls, { href: '#', onclick: (e) => { const u = href(); e.currentTarget.href = u; if (u.startsWith('https:')) { e.currentTarget.target = '_blank'; e.currentTarget.rel = 'noopener'; } } }, label);
  const d = sheet(m.title, h('p', {}, `To ${m.to}. Change anything you like, then pick how to send it.`), text,
    h('div.row', {}, m.email && link('primary', 'Email', () => `mailto:${enc(m.email).replace('%40', '@')}?subject=${enc(m.subject)}&body=${body()}`), m.email && link('ghost', 'Gmail', () => `https://mail.google.com/mail/?view=cm&fs=1&to=${enc(m.email)}&su=${enc(m.subject)}&body=${body()}`),
      m.phone && link(m.email ? 'ghost' : 'primary', 'Text', () => `sms:${digits(m.phone)}?&body=${enc(text.value)}`), h('button.ghost', { onclick: run(async () => { await copy(text.value); toast('Copied'); }) }, 'Copy')),
    !m.email && !m.phone && h('p.note', {}, 'No phone or email saved. Copy the message, or add one to the client.'),
    h('small', {}, 'It opens written out, and nothing goes until you press send there. Text needs a phone or a Mac with Messages.' + (m.pdf ? ' To add the PDF, save it from the invoice first and attach it yourself.' : '')),
    h('button.link', { onclick: () => { d.close(); back(); } }, '‹ Back'));
}
const copy = (t) => navigator.clipboard.writeText(t).catch(() => { throw new Error("The browser didn't allow copying. Select the text and copy it."); });

// MARK: before and after photos
const PHOTOS = 20;
const sending = {};
function visitPhotos(id, redraw) {
  const box = h('div.visitphotos'), names = () => (state.jobs.find((j) => j.id === id) || state.crewJobs.find((j) => j.id === id))?.photos || [];
  const draw = () => box.replaceChildren(...['before', 'after'].map((kind) => {
    const mine = names().filter((n) => n.startsWith(kind)), title = kind[0].toUpperCase() + kind.slice(1), busy = sending[id + kind];
    const input = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, onchange: () => add(kind, [...input.files]) });
    return h('div', {}, h('b', {}, title + (mine.length ? ` (${mine.length})` : '')), h('div.row.photos', {}, mine.map((n) => {
      const img = h('img', { alt: `${title} photo` }); db.photo('visit-photos', id, n).then((u) => { if (u) img.src = u; }).catch(() => { img.alt = "Couldn't load"; });
      return h('button.shot', { type: 'button', 'aria-label': `${title} photo, open`, onclick: () => open(n, title) }, img);
    }), names().length < PHOTOS && h('button.shot.add', { type: 'button', disabled: !!busy, 'aria-label': `Add ${kind} photos`, onclick: () => input.click() }, busy ? 'Adding…' : '+ Add'), input));
  }));
  // The page may have been drawn again meanwhile: then that one shows the result.
  const show = () => { draw(); if (!box.isConnected) redraw(); };
  const add = async (kind, files) => {
    if (!files.length) return;
    const room = Math.max(0, PHOTOS - names().length); let missed = 0, why = '';
    sending[id + kind] = true; draw();
    for (const f of files.slice(0, room)) {
      const jpeg = await shrink(f).catch(() => null);
      if (!jpeg) { missed++; why = `"${f.name}" couldn't be opened. Try a JPEG or PNG.`; continue; }
      try { await db.addVisitPhoto(id, kind, jpeg); draw(); } catch (e) { missed++; why = e.message; }
    }
    delete sending[id + kind]; show();
    if (missed) toast(missed === 1 ? `A photo wasn't added. ${why}` : `${missed} photos weren't added. ${why}`, true);
    else if (files.length > room) toast(`A visit can have up to ${PHOTOS} photos.`, true);
    else toast(files.length === 1 ? 'Photo added' : `${files.length} photos added`);
  };
  const open = async (n, title) => {
    const u = await db.photo('visit-photos', id, n).catch(() => null); if (!u) { toast("This photo couldn't be loaded.", true); return; }
    const d = sheet(title, h('img.full', { src: u, alt: `${title} photo` }), h('button.link.bad', { onclick: run(async () => { if (await ask('Delete this photo?', "It can't be brought back.", 'Delete')) { await db.removeVisitPhoto(id, n); d.close(); show(); } }) }, 'Delete Photo'));
  };
  draw(); return box;
}

// MARK: team & sign-ins (owner and IT / admin). The server has the last word on who may do what (manage-team).
const canEdit = (m) => m.id === state.me.id || state.me.role === 'owner' || (state.me.role === 'admin' && m.role === 'crew');
const canReset = (m) => m.id !== state.me.id && (state.me.role === 'owner' || (state.me.role === 'admin' && (m.role === 'crew' || (m.role === 'owner' && m.wants_reset))));
const asking = () => (db.isManager() ? state.team.filter((m) => m.wants_reset && canReset(m)) : []);
/// 12 letters and digits without look-alikes, as the app makes them.
function newPassword() {
  const a = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789', top = 256 - (256 % a.length), out = [];
  while (out.length < 12) for (const b of crypto.getRandomValues(new Uint8Array(24))) if (b < top && out.length < 12) out.push(a[b % a.length]);
  return [0, 4, 8].map((i) => out.slice(i, i + 4).join('')).join('-');
}
function people(redraw) {
  const again = () => { redraw(); people(redraw); };
  const d = sheet('Team & Sign-ins', [['owner', 'Owner', ''], ['crew', 'Crew', "Crew see only the visits they're on, without prices, payments or your private notes."], ['admin', 'IT / Admin', 'IT / admins see what the owner sees and can add or reset crew sign-ins. Only the owner can add or change admins.']].map(([role, title, note]) => [h('h3', {}, title),
    state.team.filter((m) => m.role === role).map((m) => h('button.item', { disabled: !canEdit(m) && !canReset(m), onclick: () => { d.close(); person(m, again); } }, h('div', {}, h('b', {}, m.name + (m.id === state.me.id ? ' (you)' : '')), m.email && h('span', {}, m.email)), m.wants_reset ? h('span.pill.new', {}, 'needs a password') : null)),
    (role === 'crew' || (role === 'admin' && state.me.role === 'owner')) && h('button.ghost', { onclick: () => { d.close(); person({ role, name: '', email: '' }, again); } }, role === 'crew' ? 'Add Crew Member' : 'Add IT / Admin'), note && h('small', {}, note)]));
}
function person(m, back) {
  const isNew = !m.id, name = h('input', { value: m.name, maxlength: 120, autocomplete: 'off', disabled: !isNew && !canEdit(m) }), email = h('input', { type: 'email', value: m.email, autocomplete: 'off', disabled: !isNew });
  const give = (title, who, password) => { const t = `Your Prestigious Glow sign-in\n${new URL('./', location.href.split(/[?#]/)[0]).href}\nEmail: ${who.email}\nPassword: ${password}`, s = sheet(title, h('p', {}, state.demo ? 'Sample data is on: no real sign-in was made.' : `Give this to ${firstName(who.name)} yourself; it isn't emailed. The password isn't shown again.`), h('p.note.give', {}, t), h('button.primary', { onclick: run(async () => { await copy(t); toast('Copied'); }) }, 'Copy Sign-in'), h('button.ghost', { onclick: () => s.close() }, 'Done')); s.addEventListener('close', back); };
  const d = sheet(isNew ? (m.role === 'crew' ? 'Add Crew Member' : 'Add IT / Admin') : m.name, field('Name', name), (isNew || m.email) && field('Email', email),
    (isNew || canEdit(m)) && h('button.primary', { onclick: run(async () => {
      const who = { id: m.id, role: m.role, name: name.value.trim(), email: email.value.trim().toLowerCase() };
      if (!who.name) throw new Error('Add a name.');
      if (!isNew) { await db.manageTeam('update', who); toast('Saved'); d.close(); back(); return; }
      if (!isEmail(who.email)) throw new Error('Add their email.');
      if (state.team.some((x) => x.email.toLowerCase() === who.email)) throw new Error('Someone on the team already uses that email.');
      const p = newPassword(); await db.manageTeam('add', who, p); d.close(); give('Sign-in made', who, p);
    }) }, isNew ? 'Make Sign-in' : 'Save'),
    !isNew && canReset(m) && h('button.ghost', { onclick: run(async () => {
      if (!await ask(`New password for ${m.name}?`, 'Their old one stops working. You get the new one to give them.', 'Reset')) return;
      const p = newPassword(); await db.manageTeam('update', m, p); d.close(); give('New password', m, p);
    }) }, 'Reset Password'),
    !isNew && m.role !== 'owner' && m.id !== state.me.id && canEdit(m) && h('button.link.bad', { onclick: run(async () => { if (await ask(`Remove ${m.name}?`, "They can't sign in anymore and come off upcoming visits.", 'Remove')) { await db.manageTeam('remove', m); d.close(); back(); } }) }, 'Remove from Team'),
    h('button.link', { onclick: () => { d.close(); back(); } }, '‹ Back'));
}

// MARK: news for every customer
function announce(redraw) {
  const title = h('input'), body = h('textarea', { rows: 4 }), count = h('small'), n = (i) => [...i.value.trim()].length;
  const draw = () => { count.textContent = `Title ${n(title)}/60 · message ${n(body)}/240`; };
  title.addEventListener('input', draw); body.addEventListener('input', draw); draw();
  const d = sheet('Customers & Team', field('Start from a template', choose([['', 'None'], ...NEWS.map(([t]) => t)], '', (v) => { const t = NEWS.find(([x]) => x === v); if (t) { title.value = t[1]; body.value = t[2]; draw(); } })), field('Title', title), field('Message', body), count,
    h('button.primary', { onclick: run(async () => {
      const a = title.value.trim(), b = body.value.trim();
      if (!a || !b) throw new Error('Add a title and a message.');
      if (n(title) > 60 || n(body) > 240) throw new Error('Make it a little shorter.');
      if (/\[.*\]/.test(a + b)) throw new Error('Fill in the part in [brackets] first.');
      if (!await ask('Send to everyone?', `"${a}" shows on the website and in the app for every customer, and for the team.`, 'Send')) return;
      await db.postNews(a, b); toast(state.demo ? 'Added to the sample news' : 'Sent'); d.close(); announce(redraw);
    }) }, 'Send to Everyone'), h('small', {}, 'One-way: no one can reply. The last 10 stay in News.'),
    state.news.length ? [h('h3', {}, 'Sent'), state.news.map((x) => h('div.card', {}, h('b', {}, x.title), h('p', {}, x.body), h('small', {}, [dayName(x.created_at), x.author].filter(Boolean).join(' · ')), h('button.link.bad', { onclick: run(async () => { if (await ask(`Delete "${x.title}"?`, 'It leaves the news for everyone.', 'Delete')) { await db.remove('announcements', x.id); d.close(); announce(redraw); } }) }, 'Delete')))] : null);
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
  const was = when.value, lines = priceLines('Price', j.price, j.add_ons), paying = payment(j, lines), same = h('div.small');
  const services = new Set(j.services), crew = new Set(j.crew), tick = (set, k, t) => h('label', {}, h('input', { type: 'checkbox', checked: set.has(k), onchange: (e) => (e.target.checked ? set.add(k) : set.delete(k)) }), t);
  const others = () => { const t = new Date(when.value); same.replaceChildren(...state.jobs.filter((o) => o.id !== j.id && o.status !== 'skipped' && sameDay(o.date, t)).map((o) => h('div', {}, `${time(o.date)} ${who(o.client_id)?.name || ''}${Math.abs(new Date(o.date) - t) < 36e5 ? ' · close to this time' : ''}`))); };
  when.addEventListener('change', others); others();
  const client = choose(state.clients.map((c) => [c.id, c.name]), j.client_id, (x) => { j.client_id = x; }), rep = choose(SITE.often, j.repeats, (x) => { j.repeats = x; });
  const notes = h('textarea', { rows: 2, value: j.notes }), crewNotes = h('textarea', { rows: 2, value: j.crew_notes }), c = who(j.client_id);
  const act = (status, t) => h('button.ghost.small', { onclick: run(async () => { await db.setStatus(v, status); d.close(); redraw(); }) }, t);
  const d = sheet(isNew ? 'Book a Visit' : 'Visit', !isNew && c && reach(c.phone, c.email, c.address),
    !isNew && h('div.row', {}, j.status === 'scheduled' ? [act('done', 'Mark Done'), act('skipped', 'Skip')] : act('scheduled', 'Back to Scheduled')),
    field('Client', client), field('When', when), same, field('Repeats', rep), h('div.checks', {}, SERVICES.map(([n]) => tick(services, n, n))), lines, paying,
    !isNew && h('h3', {}, 'Before and after photos'), !isNew && visitPhotos(j.id, redraw),
    h('h3', {}, 'Crew'), h('div.checks', {}, state.team.filter((m) => m.role === 'crew').map((m) => tick(crew, m.id, m.name))), field('Notes for the crew', crewNotes), field('Private notes', notes),
    h('button.primary', { onclick: run(async () => {
      const cash = paying.read(), t = new Date(when.value); if (isNaN(t)) throw new Error('Pick a day and time.');
      const row = { client_id: client.value, date: t.toISOString(), services: SERVICES.map(([n]) => n).filter((n) => services.has(n)), repeats: rep.value, crew: [...crew], crew_notes: crewNotes.value.trim(), notes: notes.value.trim(), ...cash };
      if (isNew) await db.insert('jobs', row);
      else {
        // Only what was changed here, so a change made on a phone meanwhile isn't undone.
        if (when.value === was) delete row.date;
        const f = changed(v, row); if (Object.keys(f).length) await db.patch('jobs', j.id, f);
      }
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
  const c = who(j.client_id), owes = due(j);
  const line = (a, b, cls = '') => h('div.line' + cls, {}, h('span', {}, a), h('b', {}, b)), long = (d) => new Date(d).toLocaleDateString('en-US', { dateStyle: 'long' });
  const pay = payWays();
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
    h('div.row.noprint', {}, h('button.primary', { onclick: () => window.print() }, 'Print or Save as PDF'), h('button.ghost', { onclick: () => { d.close(); sendSheet(invoiceText(j), () => invoice(j, redraw)); } }, 'Send'),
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
  if (!peer) return [db.isManager() && h('button.item', { onclick: () => announce(redraw) }, h('div', {}, h('b', {}, 'Customers & Team'), h('span', {}, 'Post news for every customer'))), ...[[ALL, 'Whole Team'], ...state.team.filter((m) => m.id !== mine).map((m) => [m.id, m.name])].map(([p, t]) => { const l = state.messages.filter((m) => has(m, p)), last = l[l.length - 1], n = l.filter((m) => m.sender !== mine && m.created_at > (state.marks[p] || '')).length;
    return h('button.item', { onclick: () => { peer = p; redraw(); } }, h('div', {}, h('b', {}, t), h('span', {}, last ? (last.sender === mine ? 'You: ' : '') + last.body : 'No messages yet')), n ? h('b.badge', {}, n) : null); })];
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
      sameDay(j.date, new Date()) && visitPhotos(j.id, redraw),
      sameDay(j.date, new Date()) && h('button.primary', { onclick: run(async () => { await db.crewDone(j, j.status !== 'done'); redraw(); }) }, j.status === 'done' ? 'Not done after all? Undo' : 'Mark Done'))]; });
}
