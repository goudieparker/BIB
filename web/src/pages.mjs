import { clock, esc, headline, kindName, longDate, money, monthDay, place, raceDay, shortDay, sportName, STATES, stateOf, when } from './format.mjs';
import { alertsFor, lockScreen, midnight, time } from '../static/alerts.mjs';

export const SITE = 'https://bibregistry.com';
const store = (tag) => `https://apps.apple.com/app/id6797370412?pt=129250191&amp;ct=${tag}&amp;mt=8`;
// Calendar days at the race, not 24-hour blocks: 11 PM to a noon opening the next day is "Tomorrow".
const iso10 = (t, tz) => new Intl.DateTimeFormat('en-CA', { timeZone: tz || 'America/Chicago' }).format(new Date(t));
const ymd = (t, tz) => Date.parse(iso10(t, tz));
const days = (iso, now, tz) => Math.max(0, Math.round((ymd(iso, tz) - ymd(now, 'America/Denver')) / 864e5));
const left = (iso, now, tz) => { const n = days(iso, now, tz); return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `${n} days`; };
const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c');

const MENU = (tag, on) => `<header class="top"><div class="wrap"><a class="mark" href="/" aria-label="BIB home">BIB</a>
<nav aria-label="Main"><a href="/races/"${on('races')}>Races</a><a href="/calendar/"${on('calendar')}>Calendar</a></nav>
<a class="btn small" href="${store(tag)}">Get the app</a></div></header>`;

export function layout({ title, description, path, band, body, nav, ld, tag = 'web', bar = '' }) {
  const on = (k) => (nav === k ? ' aria-current="page"' : '');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${SITE}${path}">
<meta name="apple-itunes-app" content="app-id=6797370412">
<meta property="og:type" content="website"><meta property="og:site_name" content="BIB Race Alerts">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${SITE}${path}">
<meta property="og:image" content="${SITE}/share.png"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0A1A22">
<link rel="icon" href="/icon.png"><link rel="apple-touch-icon" href="/icon.png">
<link rel="preload" href="/fonts/saira-condensed-700.ttf" as="font" type="font/ttf" crossorigin>
<link rel="stylesheet" href="/site.css">${ld ? `\n<script type="application/ld+json">${json(ld)}</script>` : ''}
</head>
<body${bar ? ' class="has-bar"' : ''}>
<a class="skip" href="#main">Skip to the page</a>
${MENU(tag, on)}
<main id="main">
<div class="band-top">${band}</div>
${body}
</main>
<footer><div class="wrap"><div class="foot"><a class="mark" href="/" aria-label="BIB home">BIB</a><nav aria-label="More"><a href="/races/">Races</a><a href="/calendar/">Calendar</a><a href="/support">Support</a><a href="/privacy">Privacy</a><a href="mailto:support@bibregistry.com">support@bibregistry.com</a></nav></div>
<p>&copy; 2026 BIB. Race names belong to their owners. BIB is independent and not affiliated with the races or organizers listed. Always check the race&rsquo;s own site before you register.</p></div></footer>
${bar}<script src="/site.js" type="module"></script>
</body>
</html>
`;
}

/** Every dated moment worth putting on a calendar: openings for all, closings where missing it costs you the race (lotteries and qualifiers). */
export function moments(races, now) {
  const out = new Map();
  for (const r of races) for (const ed of r.editions) for (const e of ed.entries) {
    if (e.soldOut) continue;
    const add = (type, at, firm) => {
      if (!at || Date.parse(at) <= now) return;
      const key = `${r.id}|${type}|${at.slice(0, 10)}|${firm}`;
      if (!out.has(key)) out.set(key, { r, ed, e, type, at, firm });
    };
    const firm = e.status === 'confirmed';
    add('opens', e.opens ?? (e.state === 'open' ? null : e.opensEst), firm && !!e.opens);
    if (['lottery', 'qualifier'].includes(e.kind) && firm) { add('closes', e.closes, true); if (e.kind === 'lottery') add('draw', e.draw, true); }
  }
  return [...out.values()].sort((a, b) => a.at.localeCompare(b.at) || a.r.tier - b.r.tier);
}
const VERB = { opens: 'opens', closes: 'closes', draw: 'draw' };
const what = (m) => `${m.e.kind === 'lottery' ? 'Lottery' : 'Registration'} ${VERB[m.type]}`;

/** The small record the search box and the phone work from. */
export const card = (r, now) => {
  const h = headline(r, now), e = h.e;
  return { n: r.name, p: place(r), u: r.slug, s: h.st.s, at: h.st.s === 'soon' ? h.st.at : undefined, c: e.closes && e.status === 'confirmed' ? e.closes : undefined, f: h.st.firm ? 1 : 0, k: e.kind, lb: e.label || undefined, tz: r.tz || 'America/Chicago', l: tagText(h, r.tz),
    q: [r.name, r.city, r.region, STATES[r.region], sportName(r.sport)].filter(Boolean).join(' ') };
};
const notice = (a) => `<li><img src="/icon.png" alt="" width="38" height="38"><div><p><b>${esc(a.title)}</b><time>${esc(a.ago)}</time></p><p>${esc(a.body)}</p></div></li>`;
const answer = (x, now) => `<p class="pick"><b>${esc(x.n)}</b><span>${esc(x.s === 'soon' ? `${x.k === 'lottery' ? 'Lottery' : 'Registration'} ${x.f ? 'opens' : 'expected to open around'} ${monthDay(x.at, x.tz)}${x.f && clock(x.at, x.tz) ? `, ${clock(x.at, x.tz)}` : ''}` : x.l)}</span></p>`;

const SHOTS = [
  ['app-today', 'See what is coming up', 'A countdown to your next race, and every registration window you are watching.', 'The Today screen: a countdown to St. George Marathon and the registration radar below it'],
  ['app-races', 'Find your next race', 'Thousands of races. Search by name, or filter by sport, distance and how far you will drive.', 'The Races screen: a search box, filters and race cards with a bell on each one'],
  ['app-training', 'Train for it', 'Weekly plans that line up with race day. Check sessions off as you go.', 'The Training screen: a 16 week marathon plan with checked sessions'],
  ['app-records', 'Keep every result', 'Your times, your PRs and what you could run at other distances.', 'The Records screen: races finished, miles, personal records and projected times'],
];

export function home(races, now) {
  const seen = new Set();
  const next = moments(races, now).filter((m) => m.firm && m.type !== 'draw' && !seen.has(m.r.id + m.type) && seen.add(m.r.id + m.type)).slice(0, 24);
  const bibs = next.map((m) => `<li><a class="bib-card ${m.type}" href="/races/${m.r.slug}/"><span class="strip">${esc(what(m))}</span><span class="n"><span class="num" data-until="${esc(m.at)}" data-on="${iso10(m.at, m.r.tz)}" data-short>${days(m.at, now, m.r.tz) || 'Today'}</span><i>${days(m.at, now, m.r.tz) === 1 ? 'day' : days(m.at, now, m.r.tz) ? 'days' : ''}</i></span><b>${esc(m.r.name)}</b><small>${esc([monthDay(m.at, m.r.tz), clock(m.at, m.r.tz)].filter(Boolean).join(', '))}</small></a></li>`).join('\n');
  const lead = next.filter((m) => m.type === 'opens' && clock(m.at, m.r.tz) && (headline(m.r, now).e.label ?? '').length < 24).sort((a, b) => a.r.tier - b.r.tier || a.at.localeCompare(b.at))[0] ?? next[0];
  const x = card(lead.r, now), lock = lockScreen(x, now), count = (f) => races.filter(f).length;
  const chip = (href, label, n) => `<a class="chip" href="/races/?${href}">${label} <small>${n}</small></a>`;
  const band = `<div class="wrap hero"><div class="say"><h1>Never miss registration&nbsp;day.</h1>
<p class="lede">Pick a race and see the alerts BIB would send you.</p>
<form class="find" id="find" action="/races/" method="get" role="search"><div class="box"><input type="search" name="q" id="fq" placeholder="Try Spudman, Boston or Utah" aria-label="Find a race" autocomplete="off" role="combobox" aria-expanded="false" aria-controls="hits" aria-autocomplete="list"><button type="submit" aria-label="Search"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13Zm4.8 11.3L20 20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button></div><ul id="hits" role="listbox" aria-label="Races" hidden></ul></form>
<div class="picked" id="picked" aria-live="polite">${answer(x, now)}<div class="do"><a class="btn" href="${store('web')}">Get these alerts</a><a class="btn line" id="more" href="/races/${x.u}/">Race details</a></div></div></div>
<div class="phone" id="phone"><div class="glass"><p class="day" id="lday">${esc(lock.small)}</p><p class="clock" id="lclock">${esc(lock.big)}</p><ul id="lnotes">${lock.list.map(notice).join('')}</ul></div></div></div>`;
  const body = `<section class="next"><div class="wrap"><div class="row-head"><h2>Next on the calendar</h2><a href="/calendar/">See every date</a></div>
<ol class="bibs">
${bibs}
</ol>
<div class="chips" aria-label="Browse races">${chip('status=open', 'Open now', count((r) => headline(r, now).st.s === 'open'))}${chip('status=lottery', 'Lotteries', count((r) => r.editions.some((d) => d.entries.some((e) => e.kind === 'lottery'))))}${['run', 'tri', 'bike'].map((s) => chip(`sport=${s}`, sportName(s), count((r) => r.sport === s))).join('')}</div></div></section>
<section class="trust"><div class="wrap split"><div><h2>You always know how sure the date is.</h2><p class="sub">BIB reads each race&rsquo;s own site. If nobody has announced a date, it says so.</p></div>
<dl class="labels"><div><dt><span class="tag open">Confirmed</span></dt><dd>Published by the race or its registration page.</dd></div>
<div><dt><span class="tag soon">Est.</span></dt><dd>Based on past years. Good for planning.</dd></div>
<div><dt><span class="tag unknown">Not announced</span></dt><dd>No reliable date yet. BIB keeps checking.</dd></div></dl></div></section>
<section class="tour"><div class="wrap split"><div><h2>One app for the whole season.</h2>
<div class="tabs">${SHOTS.map(([id, h, p], i) => `<button type="button" data-shot="${id}" aria-pressed="${i === 0}"><b>${h}</b><span>${p}</span></button>`).join('')}</div></div>
<div class="frame">${SHOTS.map(([id, , , alt], i) => `<img id="${id}" src="/${id}.jpg" width="600" height="1298" alt="${alt}" loading="lazy"${i ? ' hidden' : ''}>`).join('')}</div></div></section>
<section id="pricing"><div class="wrap"><h2>Free for one race. Premium for a full season.</h2>
<div class="plans"><div class="plan"><h3>Free</h3><p class="num">$0</p><ul><li>Alerts for 1 race at a time</li><li>3 saved results</li><li>1 training plan</li><li>3 photos per result</li></ul></div>
<div class="plan pro"><h3>Premium</h3><p class="num">$49.99 <small>a year, or $4.99 a month</small></p><ul><li>Alerts for every race you want</li><li>Unlimited results and plans</li><li>The medal wall</li><li>7-day free trial on the yearly plan</li></ul></div></div></div></section>
<section id="faq"><div class="wrap split top-align"><h2>Questions</h2><div class="faq">
<details><summary>Which phones does BIB work on?</summary><p>iPhone today. An Android version is in the works.</p></details>
<details><summary>Where do the dates come from?</summary><p>From each race&rsquo;s own website and official registration pages. An estimate is always labeled &ldquo;Est.&rdquo;</p></details>
<details><summary>Do I have to create an account?</summary><p>You can look around the app first without one. You need a free account to set alerts and save your races.</p></details>
<details><summary>Will BIB send me marketing?</summary><p>No. Notifications are the alerts for races you chose to watch, and you control them in the app.</p></details>
<details><summary>How does BIB make money?</summary><p>From Premium subscriptions. BIB may also earn a small commission when you register through some partner links. It never changes the price you pay.</p></details>
<details><summary>A date looks wrong or a race is missing. What do I do?</summary><p>Tap Report on the race in the app, or write to <a href="mailto:support@bibregistry.com">support@bibregistry.com</a>.</p></details></div></div></section>
<section class="end"><div class="wrap"><h2>Pick your race. BIB will watch the date.</h2><a class="btn" href="${store('web')}">Get BIB on the App Store</a></div></section>`;
  return layout({ title: 'BIB Race Alerts: never miss registration day', description: 'See when registration and lotteries open for marathons, ultras, triathlons and cycling events, and get an alert on your phone before they open and close.', path: '/', band, body });
}

const tagText = (h, tz) => {
  const { s, at, firm } = h.st;
  if (s === 'sold') return 'Sold out';
  if (s === 'open') return 'Open now';
  if (s === 'closed') return 'Closed';
  if (s === 'soon') return firm ? `Opens ${monthDay(at, tz)}` : `Est. opens ${monthDay(at, tz)}`;
  return 'Not announced';
};
const stateAttrs = (h) => `data-state="${h.st.s}"${h.st.s === 'soon' ? ` data-opens="${esc(h.st.at)}"` : ''}${h.e.closes && h.st.s !== 'closed' ? ` data-closes="${esc(h.e.closes)}"` : ''}${h.st.firm ? ' data-firm' : ''}`;
const distances = (r) => [...new Map(r.editions.flatMap((ed) => ed.entries.map((e) => e.distance)).filter(Boolean).map((d) => [d.toLowerCase(), d])).values()];

const choice = (name, v, label, on) => `<button type="button" class="chip" data-${name}="${v}" aria-pressed="${!!on}">${label}</button>`;
const GROUPS = [['soon', 'Opening soon'], ['open', 'Open now'], ['est', 'Expected to open'], ['unknown', 'Not announced yet'], ['done', 'Sold out or closed']];

export function raceList(races, now) {
  const row = (r) => {
    const h = headline(r, now), ed = r.editions[0], d = distances(r);
    const lottery = r.editions.some((x) => x.entries.some((e) => e.kind === 'lottery'));
    const text = [r.name, r.city, r.region, STATES[r.region], sportName(r.sport), ...d].filter(Boolean).join(' ');
    const day = shortDay(ed), s = h.st.s, g = s === 'soon' ? (h.st.firm ? 'soon' : 'est') : s === 'sold' || s === 'closed' ? 'done' : s;
    const sort = s === 'soon' ? h.st.at : s === 'open' && h.e.closes && h.e.status === 'confirmed' ? h.e.closes : ed.date ?? '9999';
    return { g, sort, html: `<li data-t="${esc(text)}" data-sport="${esc(r.sport)}" data-s="${s}"${lottery ? ' data-lottery' : ''}><a href="/races/${r.slug}/"><span><b>${esc(r.name)}</b><small>${esc([place(r), d.slice(0, 4).join(', ') + (d.length > 4 ? ` +${d.length - 4}` : '')].filter(Boolean).join(' · '))}</small></span><span class="d">${day ? (ed.dateStatus === 'confirmed' ? '' : 'Est. ') + esc(day) : 'Race day unknown'}</span><span class="r"><span class="tag ${s}" ${stateAttrs(h)}>${esc(tagText(h, r.tz))}</span></span></a></li>` };
  };
  const all = races.map(row);
  const band = `<div class="wrap page-head"><h1>Find your race</h1><form id="tools" role="search"><div class="box"><input type="search" id="q" name="q" placeholder="Race, city or state" aria-label="Search by race, city or state" autocomplete="off"></div></form></div>`;
  const body = `<div class="filters"><div class="wrap"><div class="chips" role="group" aria-label="Registration">${choice('status', '', 'All', 1)}${choice('status', 'open', 'Open now')}${choice('status', 'soon', 'Opening soon')}${choice('status', 'lottery', 'Lotteries')}</div><div class="chips" role="group" aria-label="Sport">${choice('sport', '', 'Every sport', 1)}${['run', 'tri', 'bike', 'other', 'swim'].filter((s) => races.some((r) => r.sport === s)).map((s) => choice('sport', s, sportName(s))).join('')}</div></div></div>
<div class="wrap"><p class="count" id="count" aria-live="polite">${races.length} races</p>
${GROUPS.map(([g, title]) => { const list = all.filter((x) => x.g === g).sort((a, b) => a.sort.localeCompare(b.sort)); return list.length ? `<section class="group" data-g="${g}"><h2>${title}</h2><ul class="rows">\n${list.map((x) => x.html).join('\n')}\n</ul></section>` : ''; }).join('\n')}
<div class="none" id="none" hidden><h2>No match here.</h2><p>This page covers the biggest and hardest-to-enter races. The app has thousands more, including local 5Ks.</p><a class="btn" href="${store('web_search')}">Search in the app</a></div></div>`;
  return layout({ title: 'Race registration dates: marathons, ultras, triathlons, cycling | BIB', description: `Registration status and race dates for ${races.length} of the biggest and hardest-to-enter races in the US.`, path: '/races/', nav: 'races', band, body, tag: 'web_races' });
}

export function calendar(races, now) {
  const months = new Map();
  for (const m of moments(races, now)) {
    const k = new Intl.DateTimeFormat('en-US', { timeZone: m.r.tz || 'America/Chicago', month: 'long', year: 'numeric' }).format(new Date(m.at));
    (months.get(k) ?? months.set(k, []).get(k)).push(m);
  }
  const id = (k) => k.toLowerCase().replace(' ', '-'), list = [...months];
  const band = `<div class="wrap page-head"><h1>Registration calendar</h1><p>When registration and lotteries open, when lotteries close, and when names are drawn.</p></div>`;
  const body = `<div class="filters"><div class="wrap"><div class="chips" role="group" aria-label="Show">${choice('cal', '', 'All dates', 1)}${choice('cal', 'firm', 'Confirmed only')}${choice('cal', 'lottery', 'Lotteries')}</div><nav class="chips jump" aria-label="Jump to a month">${list.map(([k]) => `<a href="#${id(k)}">${esc(k.slice(0, 3))}</a>`).join('')}</nav></div></div>
<div class="wrap months">${list.map(([k, days]) => `<section class="month" id="${id(k)}"><h2>${esc(k.split(' ')[0])} <span>${esc(k.split(' ')[1])}</span></h2><ul class="cal">
${days.map((m) => `<li${m.firm ? ' data-firm' : ''}${m.e.kind === 'lottery' ? ' data-lottery' : ''}><a href="/races/${m.r.slug}/"><span class="num">${esc(new Intl.DateTimeFormat('en-US', { timeZone: m.r.tz || 'America/Chicago', day: 'numeric' }).format(new Date(m.at)))}</span><span><b>${esc(m.r.name)}</b><small>${esc([what(m) + (m.firm && clock(m.at, m.r.tz) ? ` at ${clock(m.at, m.r.tz)}` : ''), place(m.r)].filter(Boolean).join(' · '))}</small></span><span class="tag ${m.firm ? 'open' : 'soon'}">${m.firm ? 'Confirmed' : 'Est.'}</span><i hidden data-until="${esc(m.at)}"></i></a></li>`).join('\n')}
</ul></section>`).join('\n')}</div>`;
  return layout({ title: 'Race registration calendar: lottery and opening dates | BIB', description: 'Upcoming race registration openings, lottery deadlines and draw dates, month by month, with confirmed and estimated dates clearly marked.', path: '/calendar/', nav: 'calendar', band, body, tag: 'web_calendar' });
}

function bib(r, h, now) {
  const { s, at, firm } = h.st, e = h.e, n = s === 'soon' ? days(at, now, r.tz) : 0;
  const band = { soon: firm ? 'OPENING SOON' : 'ESTIMATED', open: e.kind === 'lottery' ? 'LOTTERY OPEN' : 'OPEN NOW', sold: 'SOLD OUT', closed: 'CLOSED', unknown: 'NOT ANNOUNCED' }[s];
  const thing = e.kind === 'lottery' ? 'the lottery' : 'registration', Thing = e.kind === 'lottery' ? 'The lottery' : 'Registration';
  let big, unit, at2 = '', word = true;
  if (s === 'soon' && firm) { big = n || 'TODAY'; word = !n; unit = n ? `${n === 1 ? 'day' : 'days'} until ${thing} opens` : `${Thing} opens`; at2 = `<b>${esc(longDate(at, r.tz))}</b>${esc(clock(at, r.tz))}`; }
  else if (s === 'soon') { big = esc(monthDay(at, r.tz)).toUpperCase(); unit = 'Estimated opening'; at2 = 'Based on past years. The race has not confirmed it.'; }
  else if (s === 'open') { big = 'OPEN'; unit = e.kind === 'lottery' ? 'You can enter the lottery now' : 'Registration is open now'; at2 = e.closes && e.status === 'confirmed' ? `<b>Closes ${esc(longDate(e.closes, r.tz))}</b>${esc(clock(e.closes, r.tz))}` : 'No closing date on file.'; }
  else if (s === 'sold') { big = 'FULL'; unit = `${h.ed.year ?? ''} registration is sold out`; at2 = 'Check the race site for a waitlist or transfers.'; }
  else if (s === 'closed') { big = 'CLOSED'; unit = `${e.kind === 'lottery' ? 'Lottery entry' : 'Registration'} has closed`; at2 = e.closes ? `Closed ${esc(longDate(e.closes, r.tz))}` : ''; }
  else { big = 'TBA'; unit = 'Registration date not announced'; at2 = 'BIB keeps checking the race site.'; }
  return `<div class="bib ${s}${s === 'soon' && !firm ? ' est' : ''}" ${stateAttrs(h)}${s === 'soon' ? ` data-on="${iso10(at, r.tz)}"` : ''} data-thing="${thing}"><div class="band">${band}</div><div class="big${word ? ' word' : ''}">${big}</div><div class="unit">${esc(unit)}</div><p class="at"${at2 ? '' : ' hidden'}>${at2}</p></div>`;
}

const fact = (k, v) => (v ? `<div><dt>${k}</dt><dd>${v}</dd></div>` : '');
const EST = '<span class="est-t">Est.</span> ';
function way(r, e, now) {
  const firm = e.status === 'confirmed', st = stateOf(e, now), h = { e, st };
  const bits = [e.distance, e.label && !(e.distance ?? '').toLowerCase().includes(e.label.toLowerCase()) && !/^(general|lottery|registration)$/i.test(e.label) ? e.label : null].filter(Boolean);
  const dated = (iso) => (iso ? (firm ? '' : EST) + esc(firm ? when(iso, r.tz) : longDate(iso, r.tz)) : '');
  const fee = e.fee > 0 ? (e.feeStatus === 'confirmed' ? esc(money(e.fee)) : `${EST}about ${esc(money(e.fee))}`) : '';
  const opens = e.opens ? dated(e.opens) : st.s === 'soon' ? EST + esc(longDate(st.at, r.tz)) : '';
  return `<article class="way"><header><h3>${esc(bits.length ? `${kindName(e.kind)}: ${bits.join(', ')}` : kindName(e.kind))}</h3><span class="tag ${st.s}" ${stateAttrs(h)}>${esc(tagText(h, r.tz))}</span></header>
<dl class="facts">${fact(st.s === 'soon' ? 'Opens' : 'Opened', opens)}${fact('Closes', dated(e.closes))}${fact('Draw', dated(e.draw))}${fact('Entry fee', fee)}${fact('Good to know', e.fillsFast ? 'This one fills fast' : '')}</dl></article>`;
}

/** A few races in the same sport that you can still act on, nearest date first. */
function alike(r, races, now) {
  return races.filter((x) => x !== r && x.sport === r.sport).map((x) => ({ x, h: headline(x, now) })).filter(({ h }) => h.st.s === 'soon' && h.st.firm || h.st.s === 'open')
    .sort((a, b) => (b.x.region === r.region) - (a.x.region === r.region) || (b.h.st.s === 'soon') - (a.h.st.s === 'soon') || (a.h.st.at ?? '9').localeCompare(b.h.st.at ?? '9')).slice(0, 4)
    .map(({ x, h }) => `<li><a href="/races/${x.slug}/"><b>${esc(x.name)}</b><small>${esc(place(x))}</small><span class="tag ${h.st.s}" ${stateAttrs(h)}>${esc(tagText(h, x.tz))}</span></a></li>`).join('');
}

export function racePage(r, now, races) {
  const h = headline(r, now), ed = h.ed, day = raceDay(ed), where = place(r), full = r.region === 'DC' ? where : [r.city, STATES[r.region] ?? r.region].filter(Boolean).join(', ');
  const yr = ed.year ?? '';
  const { s, at, firm } = h.st;
  const verdict = s === 'soon' && firm ? `opens ${longDate(at, r.tz)}` : s === 'soon' ? `is expected to open around ${longDate(at, r.tz)} (estimate)` : s === 'open' ? `is open now${h.e.closes && h.e.status === 'confirmed' ? ` and closes ${longDate(h.e.closes, r.tz)}` : ''}` : s === 'sold' ? 'is sold out' : s === 'closed' ? 'has closed' : 'has not been announced yet';
  const name = /\b20\d\d\b/.test(r.name) ? r.name : `${r.name} ${yr}`.trim();
  const alerts = alertsFor(card(r, now), now), more = alike(r, races, now);
  const when2 = (a) => `${monthDay(a.t, r.tz)}${midnight(a.t, r.tz) ? '' : `, ${time(a.t, r.tz)}`}`;
  const band = `<div class="wrap race"><div class="title"><p class="crumb"><a href="/races/">All races</a></p><h1>${esc(r.name)}</h1><p class="where">${esc([full, sportName(r.sport)].filter(Boolean).join(' · '))}</p>
<p class="rd"><small>Race day</small>${day ? `${ed.dateStatus === 'confirmed' ? '' : 'Est. '}${esc(day)}` : 'Not announced'}</p>
<div class="do"><a class="btn" href="${store('web_race')}">Get alerts for this race</a><a class="btn line" href="bib://race/${esc(h.e.id)}">Open in BIB</a></div></div>
${bib(r, h, now)}</div>`;
  const body = `<div class="wrap race-body"><div>${r.editions.map((x) => `<section class="ways"><h2>${r.editions.length > 1 ? `${x.year ?? 'Next'} entry` : 'How to get in'}</h2>${r.editions.length > 1 ? `<p class="sub">Race day: ${raceDay(x) ? `${x.dateStatus === 'confirmed' ? '' : 'Est. '}${esc(raceDay(x))}` : 'not announced'}</p>` : ''}
${x.entries.map((e) => way(r, e, now)).join('\n')}</section>`).join('\n')}</div>
<aside>${alerts.length ? `<section class="plan-alerts"><h2>Alerts you would get</h2><ol>${alerts.map((a) => `<li data-until="${new Date(a.t).toISOString()}" data-keep><b>${esc(a.lead)}</b><span>${esc(when2(a))}${h.st.firm ? '' : ' (Est.)'}</span></li>`).join('')}</ol></section>` : ''}
${more ? `<section class="alike"><h2>More ${esc({ run: 'running', tri: 'triathlon', bike: 'cycling' }[r.sport] ?? 'fitness')} races</h2><ul>${more}</ul></section>` : ''}</aside>
<p class="about">Updated ${esc(longDate(now, 'America/Denver'))}. Dates can change, so confirm on the race&rsquo;s own site before you plan around them. Spot a mistake? <a href="mailto:support@bibregistry.com?subject=${encodeURIComponent(`Wrong date: ${r.name}`)}">Tell us</a>.</p></div>`;
  const bar = `<div class="bar"><a class="btn" href="${store('web_race')}">Get alerts for this race</a></div>\n`;
  const ld = ed.date && ed.dateStatus === 'confirmed' && ed.precision !== 'month' && r.city ? {
    '@context': 'https://schema.org', '@type': 'SportsEvent', name: r.name, startDate: ed.date, endDate: ed.end ?? ed.date, url: `${SITE}/races/${r.slug}/`, eventStatus: 'https://schema.org/EventScheduled',
    location: { '@type': 'Place', name: where, address: { '@type': 'PostalAddress', addressLocality: r.city, addressRegion: r.region, addressCountry: r.country || 'US' } },
  } : null;
  return layout({ title: `${name} registration ${s === 'soon' && firm ? `opens ${monthDay(at, r.tz)}` : s === 'open' ? 'is open' : s === 'sold' ? 'is sold out' : 'dates'} | BIB`,
    description: `${name} registration ${verdict}. ${day ? `Race day: ${ed.dateStatus === 'confirmed' ? '' : 'estimated '}${day}${where ? ` in ${where}` : ''}.` : ''} Get an alert before it opens and closes.`, path: `/races/${r.slug}/`, nav: 'races', band, body, ld, bar, tag: 'web_race' });
}

export const notFound = () => layout({ title: 'Page not found | BIB', description: 'That page is not here.', path: '/404.html', band: '<div class="wrap page-head"><h1>That page isn&rsquo;t here.</h1><p>The race may have been renamed or finished. Try searching for it.</p><form action="/races/" method="get" role="search"><div class="box"><input type="search" name="q" placeholder="Race, city or state" aria-label="Find a race"></div></form></div>', body: '<div class="gap"></div>' });
