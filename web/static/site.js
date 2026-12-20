// The pages are rebuilt once a day, so anything that depends on "now" is worked out again here from the real timestamps.
import { lockScreen } from '/alerts.mjs';
const now = Date.now(), $ = (id) => document.getElementById(id), all = (s, el = document) => [...el.querySelectorAll(s)];
const day = (t) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
// Count to the date printed on the page (the race's own date), so two races marked Jan 1 always show the same number.
const until = (el) => { const p = el.getAttribute('data-on').split('-'); return Math.round((new Date(+p[0], p[1] - 1, +p[2]).getTime() - day(now)) / 864e5); };
const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

for (const el of all('[data-until]')) {
  if (Date.parse(el.dataset.until) <= now) { const li = el.closest('li'); if (li) li.remove(); continue; }
  if (el.hasAttribute('data-on')) { const n = until(el); el.textContent = n > 0 ? n : 'Today'; el.classList.toggle('word', n <= 0); el.nextElementSibling.textContent = n > 1 ? 'days' : n === 1 ? 'day' : ''; }
}

// Status tags and the race page's bib: a date that has passed since the last build changes what is true.
for (const el of all('[data-state]')) {
  const s = el.dataset.state, o = Date.parse(el.dataset.opens), c = Date.parse(el.dataset.closes), firm = el.hasAttribute('data-firm'), bib = el.classList.contains('bib');
  const thing = el.dataset.thing || '', Thing = thing.charAt(0).toUpperCase() + thing.slice(1), big = bib && el.querySelector('.big'), unit = bib && el.querySelector('.unit');
  const next = (s === 'open' || s === 'soon') && c && c <= now ? 'closed' : s === 'soon' && o && o <= now && firm ? 'open' : s;
  if (next !== s) {
    el.classList.remove(s, 'est'); el.classList.add(next); el.dataset.state = next;
    if (bib) { big.textContent = next === 'open' ? 'OPEN' : 'CLOSED'; big.classList.add('word'); unit.textContent = Thing + (next === 'open' ? ' is open now' : ' has closed'); el.querySelector('.at').hidden = true; el.querySelector('.band').textContent = next === 'open' ? 'OPEN NOW' : 'CLOSED'; }
    else el.textContent = next === 'open' ? 'Open now' : 'Closed';
    const row = el.closest('li[data-s]'); if (row) { row.dataset.s = next; const g = document.querySelector(`[data-g=${next === 'open' ? 'open' : 'done'}] ul`); if (g) g.prepend(row); }
  } else if (bib && s === 'soon' && firm) {
    const n = until(el); big.textContent = n > 0 ? n : 'TODAY'; big.classList.toggle('word', n <= 0); unit.textContent = n > 0 ? `${n === 1 ? 'day' : 'days'} until ${thing} opens` : `${Thing} opens`;
  }
}

// Home: pick a race, see its alerts.
const fq = $('fq');
if (fq) {
  const hits = $('hits'), form = $('find'); let data, found = [], at = -1;
  const load = () => (data ??= fetch('/search.json').then((r) => r.json()).then((d) => d.map((x) => ({ ...x, t: ` ${plain(x.q)}`, first: ` ${plain(x.n)}` }))).catch(() => { data = null; return []; }));
  const el = (tag, text, cls) => { const e = document.createElement(tag); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
  const close = () => { hits.hidden = true; at = -1; fq.setAttribute('aria-expanded', 'false'); fq.removeAttribute('aria-activedescendant'); };
  const mark = (n) => { at = n; [...hits.children].forEach((li, i) => li.setAttribute('aria-selected', i === n)); if (n >= 0) fq.setAttribute('aria-activedescendant', `hit${n}`); else fq.removeAttribute('aria-activedescendant'); };
  const pick = (x) => {
    const s = x.s === 'soon' && Date.parse(x.at) <= now ? (x.f ? 'open' : 'unknown') : (x.s === 'open' || x.s === 'soon') && x.c && Date.parse(x.c) <= now ? 'closed' : x.s, y = { ...x, s }, fmt = (o) => new Intl.DateTimeFormat('en-US', { timeZone: x.tz, ...o }).format(new Date(x.at));
    let line = s !== x.s ? { open: 'Open now', closed: 'Closed', unknown: 'Not announced' }[s] : x.l;
    if (s === 'soon') { const h = fmt({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }) === '00:00' ? '' : `, ${fmt({ hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }).replace(':00', '')}`; line = `${x.k === 'lottery' ? 'Lottery' : 'Registration'} ${x.f ? 'opens' : 'expected to open around'} ${fmt({ month: 'short', day: 'numeric' })}${x.f ? h : ''}`; }
    const p = document.querySelector('.pick'); p.replaceChildren(el('b', x.n), el('span', line)); $('more').href = `/races/${x.u}/`;
    const lock = lockScreen(y, now), notes = $('lnotes'); $('lday').textContent = lock.small; $('lclock').textContent = lock.big;
    notes.classList.remove('in'); notes.replaceChildren(...lock.list.map((a) => { const li = el('li'), img = el('img'), box = el('div'), top = el('p'); img.src = '/icon.png'; img.alt = ''; img.width = img.height = 38; top.append(el('b', a.title), el('time', a.ago)); box.append(top, el('p', a.body)); li.append(img, box); return li; }));
    void notes.offsetWidth; notes.classList.add('in'); fq.value = x.n; close();
  };
  const look = async () => {
    const words = plain(fq.value).split(' ').filter(Boolean); if (!words.length) return close();
    const d = await load(); if (plain(fq.value).split(' ').filter(Boolean).join() !== words.join()) return;
    const rank = (x) => (words.every((w) => x.first.includes(` ${w}`)) ? 0 : 1) * 10 + ({ soon: 0, open: 1 }[x.s] ?? 2);
    found = d.filter((x) => words.every((w) => x.t.includes(` ${w}`))).sort((a, b) => rank(a) - rank(b)).slice(0, 6);
    hits.replaceChildren(...found.map((x, i) => { const li = el('li'), a = el('span'); li.id = `hit${i}`; li.setAttribute('role', 'option'); a.append(el('b', x.n), el('small', x.p)); li.append(a, el('span', x.l)); li.addEventListener('mousedown', (e) => { e.preventDefault(); pick(x); }); return li; }));
    hits.hidden = !found.length; fq.setAttribute('aria-expanded', !!found.length); mark(-1);
  };
  fq.addEventListener('focus', () => { load(); fq.select(); }); fq.addEventListener('input', look); fq.addEventListener('blur', close);
  fq.addEventListener('keydown', (e) => { if (hits.hidden) return; if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); mark((at + (e.key === 'ArrowDown' ? 1 : found.length) + (at < 0 && e.key === 'ArrowUp' ? 0 : 0)) % found.length); } else if (e.key === 'Escape') close(); });
  // Enter or the button picks the top match; with no match, the race list explains where else to look.
  form.addEventListener('submit', (e) => { if (!hits.hidden && found.length) { e.preventDefault(); pick(found[Math.max(at, 0)]); } });
  const f = document.querySelector('#picked #more').getAttribute('href').split('/')[2]; load().then((d) => { const x = d.find((y) => y.u === f); if (x && x.at && Date.parse(x.at) <= now) { const n = d.filter((y) => y.s === 'soon' && y.f && Date.parse(y.at) > now).sort((a, b) => Date.parse(a.at) - Date.parse(b.at))[0]; if (n) { pick(n); fq.value = ''; } } });
}
for (const b of all('[data-shot]')) b.addEventListener('click', () => { for (const o of all('[data-shot]')) { o.setAttribute('aria-pressed', o === b); $(o.dataset.shot).hidden = o !== b; } });

// Filter chips: one choice per group, kept in the address so a filtered list can be shared.
const press = (name, v) => all(`[data-${name}]`).filter((b) => b.tagName === 'BUTTON').forEach((b) => b.setAttribute('aria-pressed', b.dataset[name] === v));
const q = $('q');
if (q) {
  const rows = all('.rows li'), p = new URLSearchParams(location.search), on = { status: p.get('status') || '', sport: p.get('sport') || '' };
  for (const k of ['status', 'sport']) if (!all(`button[data-${k}]`).some((b) => b.dataset[k] === on[k])) on[k] = '';
  q.value = p.get('q') || ''; for (const li of rows) li._t = ` ${plain(li.dataset.t)}`;
  const run = () => {
    const words = plain(q.value).split(' ').filter(Boolean); let n = 0;
    for (const li of rows) { const ok = words.every((w) => li._t.includes(` ${w}`)) && (!on.sport || li.dataset.sport === on.sport) && (!on.status || (on.status === 'lottery' ? li.hasAttribute('data-lottery') : li.dataset.s === on.status)); li.hidden = !ok; if (ok) n++; }
    for (const g of all('.group')) g.hidden = !g.querySelector('li:not([hidden])');
    $('count').textContent = `${n} ${n === 1 ? 'race' : 'races'}`; $('none').hidden = n > 0; press('status', on.status); press('sport', on.sport);
    const u = new URLSearchParams(); if (q.value.trim()) u.set('q', q.value.trim()); for (const k of ['status', 'sport']) if (on[k]) u.set(k, on[k]); history.replaceState(null, '', location.pathname + (u.size ? `?${u}` : ''));
  };
  q.addEventListener('input', run); $('tools').addEventListener('submit', (e) => { e.preventDefault(); q.blur(); });
  for (const k of ['status', 'sport']) for (const b of all(`button[data-${k}]`)) b.addEventListener('click', () => { on[k] = b.dataset[k]; run(); });
  run();
}
for (const b of all('button[data-cal]')) b.addEventListener('click', () => {
  const v = b.dataset.cal; press('cal', v);
  for (const li of all('.cal li')) li.hidden = v === 'firm' ? !li.hasAttribute('data-firm') : v === 'lottery' ? !li.hasAttribute('data-lottery') : false;
  for (const m of all('.month')) m.hidden = !m.querySelector('li:not([hidden])');
});
