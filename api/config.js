// Yönetim paneli için Supabase adresi + anon anahtar. Anon anahtar zaten herkese açıktır (RLS korur);
// ortam değişkeninden okunur ki panel dosyalarına anahtar yazmak gerekmesin.
module.exports = (req, res) => {
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.end(JSON.stringify({ url: process.env.SUPABASE_URL || '', anonKey: process.env.SUPABASE_ANON_KEY || '' }));
};
