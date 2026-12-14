// /blog, /haberler, /duyurular — sunucuda üretilen liste sayfası (arama motorları HTML'i doğrudan görür).
const { TIPLER, SAYFA_BOYUTU, SITE, esc, tarih, tarihKisa } = require('../lib/ayar');
const { sorgu, simdi } = require('../lib/supa');
const { sayfa, gonder, bulunamadi, hata } = require('../lib/sablon');

function kart(t, p) {
  const href = `/${t.yol}/${encodeURIComponent(p.slug)}`;
  const etiket = (p.tags || []).slice(0, 2).map((e) => `<span class="etiket">${esc(e)}</span>`).join('');
  return `<article class="kart">
  <a class="kart-kapak" href="${href}" tabindex="-1" aria-hidden="true">${p.cover_url ? `<img src="${esc(p.cover_url)}" alt="" loading="lazy" decoding="async">` : '<span class="kart-yok" aria-hidden="true"></span>'}</a>
  <div class="kart-ic">
    <p class="kart-ust"><time datetime="${tarihKisa(p.published_at)}">${tarih(p.published_at)}</time>${etiket}</p>
    <h2><a href="${href}">${esc(p.title)}</a></h2>
    ${p.excerpt ? `<p class="kart-ozet">${esc(p.excerpt)}</p>` : ''}
    <a class="kart-devam" href="${href}" aria-label="${esc(p.title)} yazısını oku">Devamını oku →</a>
  </div>
</article>`;
}

function sayfalama(yol, no, toplamSayfa) {
  if (toplamSayfa <= 1) return '';
  const link = (n, ad, ek = '') => `<a class="${ek}" href="${n === 1 ? yol : `${yol}?sayfa=${n}`}">${ad}</a>`;
  return `<nav class="sayfalama" aria-label="Sayfalar">${no > 1 ? link(no - 1, '← Yeni', 'onceki') : '<span></span>'}<span class="sayfa-no">${no} / ${toplamSayfa}</span>${no < toplamSayfa ? link(no + 1, 'Eski →', 'sonraki') : '<span></span>'}</nav>`;
}

module.exports = async (req, res) => {
  const tip = String((req.query && req.query.tip) || '');
  const t = TIPLER[tip];
  if (!t) return bulunamadi(res);

  let no = parseInt((req.query && req.query.sayfa) || '1', 10);
  if (!Number.isFinite(no) || no < 1) no = 1;
  if (no > 500) return bulunamadi(res, tip);

  let veri, toplam;
  try {
    const bas = (no - 1) * SAYFA_BOYUTU;
    ({ veri, toplam } = await sorgu(
      `posts?select=title,slug,excerpt,cover_url,published_at,tags&type=eq.${tip}&status=eq.published&published_at=lte.${simdi()}&order=published_at.desc`,
      { sayac: true, aralik: [bas, bas + SAYFA_BOYUTU - 1] }));
  } catch (e) {
    console.error('liste hatası', e.message);
    return hata(res);
  }
  if (no > 1 && veri.length === 0) return bulunamadi(res, tip);

  const bos = no === 1 && veri.length === 0;
  const toplamSayfa = Math.max(1, Math.ceil((toplam ?? veri.length) / SAYFA_BOYUTU));
  const yol = `/${t.yol}`;
  const kanonik = no === 1 ? SITE + yol : `${SITE}${yol}?sayfa=${no}`;

  const govde = `<div class="ic metin-sayfa">
  <header class="metin-baslik"><p>Bildirdim</p><h1>${esc(t.baslik)}</h1><p class="baslik-alt">${esc(t.aciklama)}</p></header>
  ${bos ? '<div class="metin bos"><p>Burada henüz içerik yok. Yakında yeni yazılar eklenecek.</p></div>'
        : `<div class="kart-izgara">${veri.map((p) => kart(t, p)).join('')}</div>${sayfalama(yol, no, toplamSayfa)}`}
</div>`;

  const jsonld = [
    { '@context': 'https://schema.org', '@type': 'CollectionPage', name: t.baslik, description: t.aciklama, url: kanonik, inLanguage: 'tr-TR', isPartOf: { '@type': 'WebSite', name: 'Bildirdim', url: SITE } },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Ana sayfa', item: SITE + '/' },
      { '@type': 'ListItem', position: 2, name: t.baslik, item: SITE + yol } ] },
  ];

  gonder(res, 200, sayfa({
    baslik: no === 1 ? `${t.baslik} · Bildirdim` : `${t.baslik} – Sayfa ${no} · Bildirdim`,
    aciklama: t.aciklama,
    yol, kanonik,
    robots: bos ? 'noindex, follow' : undefined, // boş liste "ince içerik" sayılmasın
    onceki: no > 1 ? (no === 2 ? SITE + yol : `${SITE}${yol}?sayfa=${no - 1}`) : '',
    sonraki: no < toplamSayfa ? `${SITE}${yol}?sayfa=${no + 1}` : '',
    jsonld, aktifTip: tip, govde,
  }));
};
