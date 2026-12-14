// Ortak ayarlar ve küçük yardımcılar (sunucu tarafı, bağımlılıksız).
const SITE = (process.env.SITE_URL || 'https://bildirdim.com.tr').replace(/\/+$/, '');

// tip -> adres yolu. Yeni bir tür eklemek için buraya + SQL'deki check'e ekle.
const TIPLER = {
  blog:   { yol: 'blog',      ad: 'Blog',      baslik: 'Blog',      aciklama: 'KPSS, kamu ilanları ve başvuru süreçleri hakkında rehber yazılar.', schema: 'BlogPosting' },
  haber:  { yol: 'haberler',  ad: 'Haberler',  baslik: 'Haberler',  aciklama: 'Kamu ilanları ve Bildirdim ile ilgili güncel haberler.',            schema: 'NewsArticle' },
  duyuru: { yol: 'duyurular', ad: 'Duyurular', baslik: 'Duyurular', aciklama: 'Bildirdim uygulaması ve sitesiyle ilgili resmî duyurular.',          schema: 'Article' },
};

const SAYFA_BOYUTU = 12;

const esc = (s) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const tarih = (iso) => new Date(iso).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Istanbul' });
const tarihKisa = (iso) => new Date(iso).toISOString().slice(0, 10);

const kelimeSayisi = (html) => String(html || '').replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length;
const okumaDakika = (html) => Math.max(1, Math.round(kelimeSayisi(html) / 200));

const mutlak = (url) => {
  if (!url) return '';
  if (/^https?:\/\//i.test(url)) return url;
  return SITE + (url.startsWith('/') ? '' : '/') + url;
};

module.exports = { SITE, TIPLER, SAYFA_BOYUTU, esc, tarih, tarihKisa, kelimeSayisi, okumaDakika, mutlak };
