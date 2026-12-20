// Builds bibregistry.com into web/dist: home, race list, registration calendar and one page per curated race, straight from BIB's public catalog.
// Run: node web/build.mjs   Preview: node web/serve.mjs   Needs SUPABASE_URL + SUPABASE_ANON_KEY, or the app's .env (the anon key is public by design; RLS protects the data).
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { loadRaces } from './src/data.mjs';
import { calendar, card, home, notFound, raceList, racePage, SITE } from './src/pages.mjs';

const here = new URL('./', import.meta.url), dist = new URL('./dist/', here);
async function env() {
  let url = process.env.SUPABASE_URL, key = process.env.SUPABASE_ANON_KEY;
  if (!url || !key) {
    const t = await readFile(new URL('../.env', here), 'utf8').catch(() => '');
    const v = (k) => t.match(new RegExp(`^${k}=(.*)$`, 'm'))?.[1].trim().replace(/^["']|["']$/g, '');
    url ||= v('EXPO_PUBLIC_SUPABASE_URL'); key ||= v('EXPO_PUBLIC_SUPABASE_ANON_KEY');
  }
  if (!url || !key) throw new Error('SUPABASE_URL and SUPABASE_ANON_KEY are missing');
  return { url, key };
}
const now = Date.now(), races = await loadRaces(await env(), now);
if (races.length < 150) throw new Error(`Only ${races.length} races came back, expected about 300. Nothing was written, so the live site stays as it is.`);
const pages = new Map([['index.html', home(races, now)], ['races/index.html', raceList(races, now)], ['calendar/index.html', calendar(races, now)], ['404.html', notFound()]]);
for (const r of races) pages.set(`races/${r.slug}/index.html`, racePage(r, now, races));

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
await cp(new URL('./static/', here), dist, { recursive: true });
// Pages that already exist and that links, QR codes, emails and the app depend on. They keep their addresses.
for (const f of ['app.html', 'confirmed.html', 'fb.html', 'get.html', 'ig.html', 'li.html', 'privacy.html', 'race.html', 'reddit.html', 'story.html', 'support.html', 'tt.html']) await cp(new URL(`../docs/${f}`, here), new URL(f, dist));
for (const [path, html] of pages) { const f = new URL(path, dist); await mkdir(new URL('./', f), { recursive: true }); await writeFile(f, html); }
const day = new Date(now).toISOString().slice(0, 10);
const urls = ['/', '/races/', '/calendar/', '/support', '/privacy', ...races.map((r) => `/races/${r.slug}/`)];
await writeFile(new URL('search.json', dist), JSON.stringify(races.map((r) => card(r, now))));
await writeFile(new URL('sitemap.xml', dist), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${SITE}${u}</loc><lastmod>${day}</lastmod></url>`).join('\n')}\n</urlset>\n`);
await writeFile(new URL('robots.txt', dist), `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
await writeFile(new URL('CNAME', dist), 'bibregistry.com\n');
await writeFile(new URL('.nojekyll', dist), '');
console.log(`${races.length} races, ${pages.size} pages`);
