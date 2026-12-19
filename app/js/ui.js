// Small building blocks. Text always goes in as text, never as HTML.
export function h(tag, props = {}, ...kids) {
  const [name, ...cls] = tag.split('.');
  const e = document.createElement(name || 'div');
  if (cls.length) e.className = cls.join(' ');
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'value' || k === 'checked' || k === 'selected') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat(9).filter((x) => x !== null && x !== undefined && x !== false).map((x) => (x instanceof Node ? x : String(x))));
  return e;
}
export const money = (c) => (c / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: c % 100 ? 2 : 0 });
/// Cents, null for empty, undefined for anything that isn't a plain amount.
export function cents(s) { s = s.trim().replace(/[$,]/g, ''); if (!s) return null; return /^\d{1,7}(\.\d{1,2})?$/.test(s) ? Math.round(parseFloat(s) * 100) : undefined; }
export const time = (d) => new Date(d).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
export const dayName = (d) => new Date(d).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
export const sameDay = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();
export function toast(text, bad) { const t = h(bad ? 'div.toast.bad' : 'div.toast', { role: 'status' }, text); document.body.append(t);
  // An open sheet covers the page, so the message goes on top of it.
  if (document.querySelector('dialog[open]') && t.showPopover) { t.popover = 'manual'; t.showPopover(); }
  setTimeout(() => t.remove(), 4200); }
/// Runs it with the button off, and says what went wrong.
export const run = (fn) => async (e) => {
  const b = e?.currentTarget; if (b) b.disabled = true;
  try { await fn(e); } catch (x) { toast(x.message, true); } finally { if (b) b.disabled = false; }
};
export const isEmail = (s) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(s);
export const field = (label, input) => h('label.field', {}, h('span', {}, label), input);
export function choose(options, value, onchange, props = {}) {
  return h('select', { ...props, onchange: (e) => onchange?.(e.target.value) }, options.map((o) => { const [v, t] = Array.isArray(o) ? o : [o, o]; return h('option', { value: v, selected: v === value }, t); }));
}
export function sheet(title, ...kids) {
  const d = h('dialog.sheet', { 'aria-label': title }, h('div.sheetbar', {}, h('h2', {}, title), h('button.link', { onclick: () => d.close() }, 'Close')), ...kids);
  d.addEventListener('close', () => d.remove());
  document.body.append(d); d.showModal();
  return d;
}
export const ask = (title, text, button) => new Promise((ok) => {
  const d = sheet(title, h('p', {}, text), h('div.row', {}, h('button.ghost', { onclick: () => d.close() }, 'Cancel'), h('button.primary.bad', { onclick: () => { ok(true); d.close(); } }, button)));
  d.addEventListener('close', () => ok(false));
});
/// At most 1600 px, as a JPEG without the original's location.
export async function shrink(file) {
  const img = await createImageBitmap(file, { imageOrientation: 'from-image' }), s = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = h('canvas', { width: Math.round(img.width * s), height: Math.round(img.height * s) });
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('That photo couldn\'t be opened.'))), 'image/jpeg', 0.8));
}
