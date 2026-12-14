// Herkese açık sayfaların ortak iskeleti: <head> (SEO), üst şerit, alt bilgi.
// Tasarım, sitenin kendi stil.css dosyasını ve blog.css'i kullanır; dış istek yoktur.
const { SITE, TIPLER, esc, mutlak } = require('./ayar');

// Quill/panel çıktısı yalnızca doğrulanmış yöneticilerden gelir; yine de savunmacı davranırız.
function temizle(html) {
  let h = String(html || '');
  h = h.replace(/<\s*(script|style|object|embed|form|link|meta|base)\b[\s\S]*?<\s*\/\s*\1\s*>/gi, '');
  h = h.replace(/<\s*(script|style|object|embed|form|link|meta|base)\b[^>]*>/gi, '');
  h = h.replace(new RegExp('\\son[a-z]+\\s*=\\s*("[^"]*"|\'[^\']*\'|[^\\s>]+)', 'gi'), '');
  h = h.replace(/\s(href|src)\s*=\s*("|')\s*(javascript|data|vbscript):[^"']*\2/gi, ' $1="#"');
  // iframe: yalnızca YouTube gömme adresleri
  h = h.replace(/<\s*iframe\b[^>]*>[\s\S]*?<\s*\/\s*iframe\s*>/gi, (m) =>
    /src\s*=\s*["']https:\/\/(www\.)?(youtube\.com|youtube-nocookie\.com)\/embed\//i.test(m) ? m : '');
  // performans: içerik görselleri tembel yüklenir
  h = h.replace(/<img\b(?![^>]*\bloading=)/gi, '<img loading="lazy" decoding="async"');
  return h;
}

function ustSerit(aktifTip) {
  const baglanti = (tip) => {
    const t = TIPLER[tip];
    return `<a href="/${t.yol}"${aktifTip === tip ? ' aria-current="page" class="aktif"' : ''}>${esc(t.ad)}</a>`;
  };
  return `<header class="ust-serit">
  <div class="ic ust-ic">
    <a class="marka" href="/"><img src="/favicon.svg" alt="" width="36" height="36"><span class="marka-ad">Bildirdim</span></a>
    <nav class="ust-baglantilar blog-nav" aria-label="İçerik">
      ${baglanti('blog')}${baglanti('haber')}${baglanti('duyuru')}
    </nav>
    <a class="dugme dugme-ana dugme-kucuk" href="https://play.google.com/store/apps/details?id=tr.com.bildirdim" rel="noopener">Uygulamayı indir</a>
  </div>
</header>`;
}

const ALT_BILGI = `<footer class="alt-bilgi">
  <div class="ic alt-ic">
    <div class="alt-marka">
      <a class="marka" href="/"><img src="/favicon.svg" alt="" width="36" height="36">Bildirdim</a>
      <p>Kamu ilanlarını resmî kaynaklardan derler, şartlarını senin bilgilerinle karşılaştırır.</p>
      <ul class="alt-cipler" aria-label="İlkelerimiz"><li>Reklam yok</li><li>Çerez yok</li><li>Hesapsız kullanım</li></ul>
    </div>
    <nav class="alt-sutun" aria-label="Yasal">
      <h2>Yasal</h2>
      <a href="/gizlilik.html">Gizlilik politikası</a>
      <a href="/kvkk-aydinlatma.html">KVKK aydınlatma metni</a>
      <a href="/kullanim-kosullari.html">Kullanım koşulları</a>
    </nav>
    <nav class="alt-sutun" aria-label="Destek">
      <h2>Destek</h2>
      <a href="/hesap-silme.html">Hesap ve veri silme</a>
      <a href="mailto:bildirdim.destek@gmail.com">bildirdim.destek@gmail.com</a>
      <a href="https://play.google.com/store/apps/details?id=tr.com.bildirdim" rel="noopener">Google Play</a>
    </nav>
  </div>
  <div class="ic alt-satir">
    <p>© 2026 Bildirdim</p>
    <p>Bağımsız bir uygulamadır; hiçbir kamu kurumuyla bağlantısı yoktur.</p>
  </div>
</footer>`;

// o: { baslik, aciklama, yol (kanonik yol), robots, og: {tip,gorsel,yayin,guncel}, jsonld: [], aktifTip, govde }
function sayfa(o) {
  const kanonik = o.kanonik || SITE + o.yol;
  const gorsel = o.gorsel ? mutlak(o.gorsel) : '';
  const ld = (o.jsonld || []).map((j) => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`).join('\n');
  return `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(o.baslik)}</title>
<meta name="description" content="${esc(o.aciklama)}">
<link rel="canonical" href="${esc(kanonik)}">
<meta name="robots" content="${o.robots || 'index, follow, max-image-preview:large'}">
<meta name="theme-color" content="#14213D">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta property="og:site_name" content="Bildirdim">
<meta property="og:locale" content="tr_TR">
<meta property="og:type" content="${o.ogTip || 'website'}">
<meta property="og:title" content="${esc(o.baslik)}">
<meta property="og:description" content="${esc(o.aciklama)}">
<meta property="og:url" content="${esc(kanonik)}">
${gorsel ? `<meta property="og:image" content="${esc(gorsel)}">` : ''}
${o.yayin ? `<meta property="article:published_time" content="${esc(o.yayin)}">` : ''}
${o.guncel ? `<meta property="article:modified_time" content="${esc(o.guncel)}">` : ''}
<meta name="twitter:card" content="${gorsel ? 'summary_large_image' : 'summary'}">
<meta name="twitter:title" content="${esc(o.baslik)}">
<meta name="twitter:description" content="${esc(o.aciklama)}">
${gorsel ? `<meta name="twitter:image" content="${esc(gorsel)}">` : ''}
${o.onceki ? `<link rel="prev" href="${esc(o.onceki)}">` : ''}
${o.sonraki ? `<link rel="next" href="${esc(o.sonraki)}">` : ''}
<link rel="stylesheet" href="/stil.css">
<link rel="stylesheet" href="/blog.css">
${ld}
</head>
<body class="blog-sayfa">
${ustSerit(o.aktifTip)}
<main>
${o.govde}
</main>
${ALT_BILGI}
</body>
</html>`;
}

// Önbellek: CDN'de 5 dk taze, bir gün boyunca eskisi sunulurken arkada yenilenir.
function gonder(res, durum, html, { onbellek = true } = {}) {
  res.statusCode = durum;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', onbellek ? 'public, s-maxage=300, stale-while-revalidate=86400, stale-if-error=604800' : 'no-store');
  res.end(html);
}

function bulunamadi(res, tip) {
  const t = TIPLER[tip];
  const govde = `<div class="ic metin-sayfa"><header class="metin-baslik"><p>404</p><h1>Sayfa bulunamadı</h1></header>
<div class="metin"><p>Aradığın içerik kaldırılmış ya da adresi değişmiş olabilir.</p><p><a href="${t ? '/' + t.yol : '/'}">${t ? esc(t.ad) + ' sayfasına dön' : 'Ana sayfaya dön'}</a></p></div></div>`;
  gonder(res, 404, sayfa({ baslik: 'Sayfa bulunamadı · Bildirdim', aciklama: 'Aradığın sayfa bulunamadı.', yol: '/', robots: 'noindex, follow', govde, aktifTip: tip }), { onbellek: false });
}

function hata(res) {
  res.statusCode = 503;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Retry-After', '120');
  res.end('<!doctype html><meta charset="utf-8"><meta name="robots" content="noindex"><title>Geçici olarak ulaşılamıyor</title><p style="font:16px system-ui;padding:2rem">İçerik şu an yüklenemiyor, lütfen birazdan tekrar dene.</p>');
}

module.exports = { sayfa, gonder, bulunamadi, hata, temizle };
