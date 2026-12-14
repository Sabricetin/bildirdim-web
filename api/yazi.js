// /blog/:slug, /haberler/:slug, /duyurular/:slug — tek içerik sayfası (SSR + JSON-LD).
const { TIPLER, SITE, esc, tarih, tarihKisa, okumaDakika, mutlak } = require('../lib/ayar');
const { sorgu, simdi } = require('../lib/supa');
const { sayfa, gonder, bulunamadi, hata, temizle } = require('../lib/sablon');

const metinOzet = (html, n = 155) => {
  const m = String(html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  return m.length > n ? m.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : m;
};

module.exports = async (req, res) => {
  const tip = String((req.query && req.query.tip) || '');
  const slug = String((req.query && req.query.slug) || '');
  const t = TIPLER[tip];
  if (!t || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug) || slug.length > 120) return bulunamadi(res, tip);

  let p, benzer;
  try {
    const { veri } = await sorgu(`posts?select=*&type=eq.${tip}&slug=eq.${slug}&status=eq.published&published_at=lte.${simdi()}&limit=1`);
    p = veri[0];
    if (!p) return bulunamadi(res, tip);
    ({ veri: benzer } = await sorgu(
      `posts?select=title,slug,excerpt,cover_url,published_at,tags&type=eq.${tip}&status=eq.published&published_at=lte.${simdi()}&id=neq.${p.id}&order=published_at.desc&limit=3`));
  } catch (e) {
    console.error('yazı hatası', e.message);
    return hata(res);
  }

  const yol = `/${t.yol}/${p.slug}`;
  const kanonik = p.canonical_url || SITE + yol;
  const baslik = p.meta_title || `${p.title} · Bildirdim`;
  const aciklama = p.meta_description || p.excerpt || metinOzet(p.content);
  const gorsel = p.og_image || p.cover_url || '';
  const icerik = temizle(p.content).replace(/<(\/?)h1\b/gi, '<$1h2'); // sayfada tek h1 kalsın
  const yayin = new Date(p.published_at).toISOString();
  const guncel = new Date(p.updated_at || p.published_at).toISOString();
  const yazar = p.author_name || 'Bildirdim';

  const makale = {
    '@context': 'https://schema.org', '@type': t.schema,
    mainEntityOfPage: { '@type': 'WebPage', '@id': kanonik },
    headline: p.title.slice(0, 110), description: aciklama, inLanguage: 'tr-TR',
    datePublished: yayin, dateModified: guncel,
    author: p.author_name ? { '@type': 'Person', name: yazar } : { '@type': 'Organization', name: 'Bildirdim', url: SITE },
    publisher: { '@type': 'Organization', name: 'Bildirdim', url: SITE, logo: { '@type': 'ImageObject', url: SITE + '/apple-touch-icon.png' } },
  };
  if (gorsel) makale.image = [mutlak(gorsel)];
  if (p.tags && p.tags.length) makale.keywords = p.tags.join(', ');
  const kirinti = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Ana sayfa', item: SITE + '/' },
    { '@type': 'ListItem', position: 2, name: t.baslik, item: SITE + '/' + t.yol },
    { '@type': 'ListItem', position: 3, name: p.title, item: kanonik } ] };

  const etiketler = (p.tags || []).length ? `<ul class="etiketler" aria-label="Etiketler">${p.tags.map((e) => `<li>${esc(e)}</li>`).join('')}</ul>` : '';
  const benzerHtml = benzer.length ? `<section class="benzer" aria-labelledby="benzer-baslik">
    <h2 id="benzer-baslik">Diğer ${esc(t.ad.toLowerCase())}</h2>
    <ul>${benzer.map((b) => `<li><a href="/${t.yol}/${encodeURIComponent(b.slug)}">${esc(b.title)}</a><time datetime="${tarihKisa(b.published_at)}">${tarih(b.published_at)}</time></li>`).join('')}</ul>
  </section>` : '';

  const govde = `<div class="ic metin-sayfa">
  <nav class="kirinti" aria-label="Konum"><a href="/">Ana sayfa</a><span aria-hidden="true">›</span><a href="/${t.yol}">${esc(t.baslik)}</a></nav>
  <article class="yazi">
    <header class="metin-baslik">
      <p>${esc(t.tekil || t.ad)}</p>
      <h1>${esc(p.title)}</h1>
      <div class="yazi-meta"><time datetime="${yayin}">${tarih(p.published_at)}</time><span>${okumaDakika(p.content)} dk okuma</span><span>${esc(yazar)}</span></div>
    </header>
    ${p.cover_url ? `<figure class="yazi-kapak"><img src="${esc(p.cover_url)}" alt="${esc(p.cover_alt || p.title)}" fetchpriority="high" decoding="async"></figure>` : ''}
    <div class="metin yazi-icerik">${icerik}</div>
    ${etiketler}
  </article>
  ${benzerHtml}
</div>`;

  gonder(res, 200, sayfa({
    baslik, aciklama, yol, kanonik, gorsel,
    robots: p.noindex ? 'noindex, follow' : undefined,
    ogTip: 'article', yayin, guncel,
    jsonld: [makale, kirinti], aktifTip: tip, govde,
  }));
};
