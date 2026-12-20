export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const safeUrl = (u) => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : null; } catch { return null; } };
export const STATES = { AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', DC: 'Washington, DC', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming' };
export const SPORTS = { run: 'Running', tri: 'Triathlon', bike: 'Cycling', other: 'Fitness', swim: 'Swimming' };
export const KINDS = { general: 'Registration', lottery: 'Lottery', qualifier: 'Qualifier entry', charity: 'Charity entry', volunteer: 'Volunteer entry', invitational: 'Invitation' };
export const sportName = (s) => SPORTS[s] ?? 'Race';
export const kindName = (k) => KINDS[k] ?? (k ? k[0].toUpperCase() + k.slice(1).replace(/_/g, ' ') : 'Registration');
export const place = (r) => (r.city && r.region === 'DC' && /washington/i.test(r.city) ? 'Washington, DC' : [r.city, r.region].filter(Boolean).join(', '));

const part = (iso, tz, o) => new Intl.DateTimeFormat('en-US', { timeZone: tz || 'America/Chicago', ...o }).format(new Date(iso));
export const monthDay = (iso, tz) => part(iso, tz, { month: 'short', day: 'numeric' });
export const longDate = (iso, tz) => part(iso, tz, { month: 'long', day: 'numeric', year: 'numeric' });
/** The clock time at the race, or '' at midnight: a stored midnight usually means "that day", not a real 12:00 AM opening. */
export function clock(iso, tz) {
  if (!tz) return '';
  if (part(iso, tz, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }) === '00:00') return '';
  return part(iso, tz, { hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }).replace(':00 ', ' ').replace(/\u202f/g, ' ');
}
export const when = (iso, tz) => { const c = clock(iso, tz); return longDate(iso, tz) + (c ? `, ${c}` : ''); };
const D = (d) => new Date(`${d}T12:00:00Z`);
const u = (d, o) => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...o }).format(D(d));
export function raceDay(ed) {
  if (!ed?.date) return null;
  if (ed.precision === 'month') return u(ed.date, { month: 'long', year: 'numeric' });
  if (ed.end && ed.end !== ed.date) {
    const same = ed.end.slice(0, 7) === ed.date.slice(0, 7);
    return `${u(ed.date, { month: 'long', day: 'numeric' })}\u2013${same ? Number(ed.end.slice(8)) : u(ed.end, { month: 'long', day: 'numeric' })}, ${ed.end.slice(0, 4)}`;
  }
  return u(ed.date, { month: 'long', day: 'numeric', year: 'numeric' });
}
export const shortDay = (ed) => (!ed?.date ? null : ed.precision === 'month' ? u(ed.date, { month: 'short', year: 'numeric' }) : u(ed.date, { month: 'short', day: 'numeric', year: 'numeric' }));
export const money = (c) => `$${c % 100 ? (c / 100).toFixed(2) : (c / 100).toLocaleString('en-US')}`;

/** What is true for one way in, right now. `firm` is false when the date behind it is only an estimate. */
export function stateOf(e, now) {
  const o = e.opens ? Date.parse(e.opens) : null, c = e.closes ? Date.parse(e.closes) : null, firm = e.status === 'confirmed';
  if (e.soldOut) return { s: 'sold', firm: true };
  if (o && o > now) return { s: 'soon', at: e.opens, firm };
  if (c && c <= now) return { s: 'closed', firm };
  if (o || e.state === 'open') return { s: 'open', at: e.closes, firm: firm || e.state === 'open' };
  if (e.state === 'closed') return { s: 'closed', firm };
  if (e.opensEst && Date.parse(e.opensEst) > now) return { s: 'soon', at: e.opensEst, firm: false };
  return { s: 'unknown', firm: false };
}
const RANK = { soon: 2, open: 3, unknown: 1, closed: 0.5, sold: 0 };
/** The one entry that best answers "can I get in, and when?": open now, then the next confirmed opening, then an estimate. */
export function headline(race, now) {
  let best = null;
  for (const ed of race.editions) for (const e of ed.entries) {
    const st = stateOf(e, now), score = RANK[st.s] + (st.firm ? 0.2 : 0) + (e.kind === 'lottery' ? 0.05 : 0);
    if (!best || score > best.score || (score === best.score && st.at && best.st.at && st.at < best.st.at)) best = { ed, e, st, score };
  }
  return best;
}
