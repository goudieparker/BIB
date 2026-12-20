// The alerts BIB sends for one entry, in the app's own words (compute_alerts + the default lead times: 2 weeks, 1 day, 1 hour, then the moment itself).
// Used by the build and by the browser, so the phone on the home page and the list on a race page always agree.
const fmt = (t, tz, o) => new Intl.DateTimeFormat('en-US', { timeZone: tz || 'America/Chicago', ...o }).format(new Date(t));
export const midnight = (t, tz) => fmt(t, tz, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }) === '00:00';
export const time = (t, tz) => fmt(t, tz, { hour: 'numeric', minute: '2-digit' }).replace(/\u202f/g, ' ');
const LEADS = [[20160, '2 weeks'], [1440, '1 day'], [60, '1 hour']];

/** x: { n: name, lb: entry label, k: entry kind, s: state, at: opening, c: closing, f: confirmed, tz } */
export function alertsFor(x, now) {
  const est = x.f ? '' : ' (Est.)', note = x.f ? '' : ' This date is an estimate and may not be exact.', label = x.lb || x.k[0].toUpperCase() + x.k.slice(1);
  const run = (at, verb, last) => {
    const t = Date.parse(at);
    return [...LEADS.map(([m, w]) => ({ t: t - m * 6e4, title: `${x.n} ${verb}s soon${est}`, body: `${label} registration ${verb}s in ${w}.${note}`, lead: `${w} before` })), ...last(t)].filter((a) => a.t > now);
  };
  if (x.s === 'soon') return run(x.at, 'open', (t) => [{ t, title: `${x.n} is open now${est}`, body: `${label} registration just opened.${note}`, lead: 'The moment it opens' }]);
  if (x.s === 'open' && x.c && Date.parse(x.c) > now) return run(x.c, 'close', () => []);
  return [];
}
/** What the lock screen shows: the moment that matters, with the newest alert on top, the way an iPhone stacks them. */
export function lockScreen(x, now) {
  const list = alertsFor(x, now), key = x.s === 'soon' ? x.at : x.s === 'open' ? x.c : null;
  if (!list.length) {
    const one = x.s === 'unknown' ? { title: `${x.n} registration is open`, body: 'Registration is open now. BIB just spotted it on the race\u2019s own site.' } : x.s === 'open' ? { title: `${x.n} is open now`, body: 'You can register today.' } : { title: `${x.n} dates are in`, body: 'BIB keeps watching for next year and tells you when there is a date.' };
    return { big: x.s === 'open' ? 'Open' : 'Soon', small: x.s === 'unknown' ? 'The day it opens' : x.s === 'open' ? 'Right now' : 'Next year', list: [{ ...one, ago: 'now' }] };
  }
  const last = list[list.length - 1].t, noTime = midnight(key, x.tz), day = { weekday: 'long', month: 'long', day: 'numeric' };
  const ago = (t) => { const m = Math.round((last - t) / 6e4); return m < 1 ? 'now' : m < 60 ? `${m}m ago` : m < 1440 ? `${Math.round(m / 60)}h ago` : m < 2880 ? 'Yesterday' : fmt(t, x.tz, { month: 'short', day: 'numeric' }); };
  return { big: noTime ? fmt(key, x.tz, { month: 'short', day: 'numeric' }) : time(last, x.tz).replace(/ [AP]M$/, ''), small: noTime ? fmt(key, x.tz, { weekday: 'long' }) : fmt(last, x.tz, day), list: list.reverse().map((a) => ({ ...a, ago: ago(a.t) })) };
}
