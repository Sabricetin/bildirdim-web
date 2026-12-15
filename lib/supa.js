// Supabase REST (PostgREST) için ince bir istemci. Yalnızca anon anahtar kullanılır;
// hangi satırların okunabileceğine RLS karar verir (yayında + tarihi gelmiş olanlar).
let dosya = {};
try { dosya = require('../supabase.config.js'); } catch (_) { /* dosya yoksa yalnızca ortam değişkeni */ }
// Öncelik: Vercel ortam değişkeni, yoksa supabase.config.js
const URL_ = (process.env.SUPABASE_URL || dosya.url || '').replace(/\/+$/, '');
const ANON = process.env.SUPABASE_ANON_KEY || dosya.anonKey || '';

const hazir = () => Boolean(URL_ && ANON);

async function sorgu(yol, { sayac = false, aralik } = {}) {
  if (!hazir()) throw new Error('SUPABASE_URL / SUPABASE_ANON_KEY tanımlı değil');
  const basliklar = { apikey: ANON, Authorization: `Bearer ${ANON}`, Accept: 'application/json' };
  if (sayac) basliklar.Prefer = 'count=exact';
  if (aralik) { basliklar['Range-Unit'] = 'items'; basliklar.Range = `${aralik[0]}-${aralik[1]}`; }
  const r = await fetch(`${URL_}/rest/v1/${yol}`, { headers: basliklar });
  if (r.status === 416) return { veri: [], toplam: null }; // aralık dışı sayfa
  if (!r.ok && r.status !== 206) throw new Error(`Supabase ${r.status}`);
  const veri = await r.json();
  let toplam = null;
  const cr = r.headers.get('content-range'); // "0-11/34"
  if (cr && cr.includes('/')) toplam = Number(cr.split('/')[1]);
  return { veri, toplam };
}

const simdi = () => encodeURIComponent(new Date().toISOString());

module.exports = { sorgu, hazir, simdi, ayar: () => ({ url: URL_, anonKey: ANON }) };
