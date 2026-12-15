// Supabase bağlantı ayarı. Yalnızca "anon / public" anahtar yazılır (service_role ASLA).
// Anon anahtar herkese açıktır; veriyi RLS korur. Vercel'de SUPABASE_URL / SUPABASE_ANON_KEY
// ortam değişkeni tanımlıysa o öncelikli olur.
module.exports = {
  url: 'https://tetpinontpgzdlxqhmlw.supabase.co',
  anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRldHBpbm9udHBnemRseHFobWx3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcyODYxMTksImV4cCI6MjExMjg2MjExOX0.1I8WrX0mTyLubxo79hXRtos2m-fMxiSd2wlkDjCVyqA',
};
