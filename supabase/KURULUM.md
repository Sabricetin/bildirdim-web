# İçerik sistemi kurulumu

1. **Supabase** → SQL Editor → `seed.sql` dosyasının tamamını yapıştırıp çalıştır.
2. Authentication → Users → "Add user" (e-posta + şifre, *Auto Confirm* açık). Sonra Authentication ayarlarında yeni kayıtları kapat.
3. `seed.sql` en altındaki `insert into public.admins …` satırını (e-postanı yazarak) çalıştır.
4. **Vercel** → Project → Settings → Environment Variables (Production **ve** Preview):
   - `SUPABASE_URL` = Supabase proje adresi (`https://xxxx.supabase.co`)
   - `SUPABASE_ANON_KEY` = anon/public anahtar (service_role DEĞİL)
   - (isteğe bağlı) `SITE_URL` = `https://bildirdim.com.tr`
5. Yeniden deploy et. Panel: `/yonetim`, içerikler: `/blog`, `/haberler`, `/duyurular`, sitemap: `/sitemap-icerik.xml`.
6. Search Console → Sitemaps → `sitemap-icerik.xml` ekle.
