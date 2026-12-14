// /sitemap-icerik.xml — yayındaki içerikten dinamik sitemap (statik sitemap.xml'e dokunmaz).
const { SITE, TIPLER, esc } = require('../lib/ayar');
const { sorgu, simdi } = require('../lib/supa');

module.exports = async (req, res) => {
  const satirlar = [];
  try {
    for (let bas = 0; bas < 50000; bas += 1000) {
      const { veri } = await sorgu(
        `posts?select=type,slug,updated_at,published_at&status=eq.published&noindex=eq.false&published_at=lte.${simdi()}&order=published_at.desc`,
        { aralik: [bas, bas + 999] });
      satirlar.push(...veri);
      if (veri.length < 1000) break;
    }
  } catch (e) {
    console.error('sitemap hatası', e.message);
    res.statusCode = 503;
    res.setHeader('Retry-After', '120');
    return res.end();
  }

  const gun = (iso) => new Date(iso).toISOString().slice(0, 10);
  const son = {};
  const url = [];
  for (const s of satirlar) {
    const t = TIPLER[s.type];
    if (!t) continue;
    const guncel = gun(s.updated_at || s.published_at);
    if (!son[s.type] || guncel > son[s.type]) son[s.type] = guncel;
    url.push(`  <url><loc>${esc(`${SITE}/${t.yol}/${s.slug}`)}</loc><lastmod>${guncel}</lastmod></url>`);
  }
  const listeler = Object.keys(son).map((tip) => `  <url><loc>${esc(`${SITE}/${TIPLER[tip].yol}`)}</loc><lastmod>${son[tip]}</lastmod></url>`);

  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=900, stale-while-revalidate=86400');
  res.end(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[...listeler, ...url].join('\n')}\n</urlset>\n`);
};
