// Reads the public race catalog and turns it into one record per race. Same source as the app's signed-out "Preview races" (v_race_list_guest,
// refreshed every 10 minutes): race and registration dates are public, while links, odds, price steps and notes stay behind an account (owner, 2026-10-16).
// Only curated races (tier 1 and 2) get pages; the rest of the catalog stays in the app.
const COLS = 'race_id,entry_path_id,name,sport,city,region,race_date,race_end_date,race_date_status,race_date_precision,year,distance_key,entry_kind,entry_label,opens_at,closes_at,draw_at,date_status,window_state,opens_at_est,fills_fast,sold_out,entry_fee_cents,fee_status';

async function get(env, path) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const r = await fetch(`${env.url}/rest/v1/${path}`, { headers: { apikey: env.key, Authorization: `Bearer ${env.key}`, Range: `${from}-${from + 999}` } });
    if (!r.ok) throw new Error(`${path.split('?')[0]} answered ${r.status}: ${(await r.text()).slice(0, 200)}`);
    const page = await r.json();
    rows.push(...page);
    if (page.length < 1000) return rows;
  }
}

const low = (s) => (s ?? '').trim().toLowerCase();

export async function loadRaces(env, now = Date.now()) {
  const today = new Date(now).toISOString().slice(0, 10);
  const top = new Map((await get(env, 'race?select=id,slug,tier,timezone,country&status=eq.active&tier=in.(1,2)&order=id')).map((r) => [r.id, r]));
  const ids = [...top.keys()], rows = [];
  for (let i = 0; i < ids.length; i += 100) rows.push(...await get(env, `v_race_list_guest?select=${COLS}&status=eq.active&race_id=in.(${ids.slice(i, i + 100).join(',')})&order=entry_path_id`));
  const races = new Map();
  for (const r of rows) {
    const base = top.get(r.race_id);
    if (!/^[a-z0-9-]+$/.test(base?.slug ?? '')) continue;
    if (r.race_date && (r.race_end_date ?? r.race_date) < today) continue;
    const race = races.get(r.race_id) ?? races.set(r.race_id, {
      id: r.race_id, slug: base.slug, name: r.name, sport: r.sport, city: r.city, region: r.region, country: base.country, tz: base.timezone, tier: base.tier, editions: new Map(),
    }).get(r.race_id);
    const ed = race.editions.get(r.year) ?? race.editions.set(r.year, {
      year: r.year, date: r.race_date, end: r.race_end_date, dateStatus: r.race_date_status, precision: r.race_date_precision, entries: [],
    }).get(r.year);
    ed.entries.push({
      id: r.entry_path_id, kind: r.entry_kind, label: r.entry_label, distance: r.distance_key, opens: r.opens_at, closes: r.closes_at, draw: r.draw_at,
      opensEst: r.opens_at_est, status: r.date_status, fee: r.entry_fee_cents, feeStatus: r.fee_status, soldOut: !!r.sold_out, fillsFast: !!r.fills_fast, state: r.window_state,
    });
  }
  const out = [];
  for (const race of races.values()) {
    race.editions = [...race.editions.values()].sort((a, b) => (a.date ?? `${a.year}-99`).localeCompare(b.date ?? `${b.year}-99`));
    for (const ed of race.editions) {
      // A plain entry that repeats a lottery's distance and opening time is the same way in, listed twice.
      ed.entries = ed.entries.filter((e) => !(e.kind === 'general' && ed.entries.some((o) => o !== e && o.kind === 'lottery' && low(o.distance) === low(e.distance) && o.opens === e.opens)));
    }
    out.push(race);
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}
