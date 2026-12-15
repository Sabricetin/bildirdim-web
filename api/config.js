// Yönetim paneli için Supabase adresi + anon anahtar. Anon anahtar zaten herkese açıktır (RLS korur);
// ortam değişkeninden ya da supabase.config.js dosyasından okunur.
const { ayar } = require('../lib/supa');

module.exports = (req, res) => {
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  const a = ayar();
  res.end(JSON.stringify({ url: a.url, anonKey: a.anonKey }));
};
