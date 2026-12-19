// Which look customers see today. The same calendar rules as Season.on in App/Look.swift: change both.
import { LOOKS } from './looks-data.js';
const day = (y, m, d) => new Date(y, m - 1, d);
const nth = (y, m, weekday, n) => { const f = day(y, m, 1); return day(y, m, 1 + ((weekday - f.getDay() + 7) % 7) + (n - 1) * 7); };
const add = (d, n) => day(d.getFullYear(), d.getMonth() + 1, d.getDate() + n);
function easter(y) {
  const q = Math.floor, a = y % 19, b = q(y / 100), c = y % 100, d = q(b / 4), e = b % 4, f = q((b + 8) / 25), g = q((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = q(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = q((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
  return day(y, q(n / 31), (n % 31) + 1);
}
export function seasonOn(date, off = []) {
  const y = date.getFullYear(), m = date.getMonth() + 1, d = date.getDate(), t = day(y, m, d);
  const near = (x, before, after) => t >= add(x, -before) && t <= add(x, after), weekend = (x) => near(x, 2, 0);
  const lastMay = nth(y, 5, 1, 5).getMonth() === 4 ? nth(y, 5, 1, 5) : nth(y, 5, 1, 4), turkey = nth(y, 11, 4, 4);
  const fits = [
    ['newYears', (m === 12 && d === 31) || (m === 1 && d <= 2)], ['mlk', weekend(nth(y, 1, 1, 3))], ['valentines', m === 2 && d >= 8 && d <= 14],
    ['presidents', weekend(nth(y, 2, 1, 3))], ['easter', near(easter(y), 7, 0)], ['stPatricks', m === 3 && d >= 11 && d <= 17], ['memorial', weekend(lastMay)],
    ['juneteenth', m === 6 && d >= 17 && d <= 19], ['independence', m === 7 && d <= 5], ['labor', weekend(nth(y, 9, 1, 1))], ['halloween', m === 10 && d >= 20],
    ['veterans', m === 11 && d >= 9 && d <= 11], ['thanksgiving', near(turkey, 3, 3)], ['christmas', m === 12 && d <= 30]];
  const holiday = fits.find(([k, yes]) => yes && !off.includes(k));
  if (holiday) return holiday[0];
  return m >= 3 && m <= 5 ? 'spring' : m >= 6 && m <= 8 ? 'summer' : m >= 9 && m <= 11 ? 'fall' : 'winter';
}
/// No answer from the server yet: with the season, as the iPhone app does.
export function look(row, date = new Date()) {
  row ||= { automatic: true, off: [] };
  const k = row.automatic ? seasonOn(date, row.off || []) : row.look;
  return LOOKS[k] || LOOKS.everyday;
}
export function paint(p) {
  const r = document.documentElement.style;
  for (const k of ['ink', 'soft', 'sky', 'pale', 'deep', 'line', 'gold', 'goldPale', 'top', 'bottom', 'cta']) r.setProperty('--' + k, p[k]);
  document.querySelector('meta[name=theme-color]').content = p.top;
}
export { LOOKS };
