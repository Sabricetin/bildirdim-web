// Supabase bağlantı ayarı — değerleri buraya elle gir.
// Yalnızca "anon / public" anahtarı kullan (Supabase → Project Settings → API → anon public).
// ASLA service_role anahtarını yazma. Anon anahtar zaten herkese açıktır; veriyi RLS korur.
// Vercel'de SUPABASE_URL / SUPABASE_ANON_KEY ortam değişkeni tanımlıysa o öncelikli olur.
module.exports = {
  url: '',      // örn. 'https://abcdxyz.supabase.co'
  anonKey: '',  // örn. 'eyJhbGciOi...'
};
