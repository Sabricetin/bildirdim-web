# İçerik sistemi kurulumu

1. **Supabase** → SQL Editor → `seed.sql` dosyasının tamamını yapıştırıp çalıştır.
2. Authentication → Users → "Add user" (e-posta + şifre, *Auto Confirm* açık). Sonra Authentication ayarlarında yeni kayıtları kapat.
3. `seed.sql` en altındaki `insert into public.admins …` satırını (e-postanı yazarak) çalıştır.
4. **Bağlantı değerleri** — iki yoldan biri:
   - **Dosya:** repo kökündeki `supabase.config.js` içine `url` ve `anonKey` değerlerini elle yaz (commit'le).
   - **Ya da Vercel** → Project → Settings → Environment Variables (Production **ve** Preview); tanımlıysa dosyadan öncelikli olur:
   - `SUPABASE_URL` = Supabase proje adresi (`https://xxxx.supabase.co`)
   - `SUPABASE_ANON_KEY` = anon/public anahtar (service_role DEĞİL)
   - (isteğe bağlı) `SITE_URL` = `https://bildirdim.com.tr`
5. Yeniden deploy et. Panel: `/yonetim`, içerikler: `/blog`, `/haberler`, `/duyurular`, sitemap: `/sitemap-icerik.xml`.
6. Search Console → Sitemaps → `sitemap-icerik.xml` ekle.
