-- ============================================================================
-- Bildirdim içerik sistemi (blog / haber / duyuru) · Supabase kurulum + seed
-- Supabase > SQL Editor'a yapıştırıp tek seferde çalıştır. Tekrar çalıştırmak güvenlidir.
--
-- Kurulum bittikten sonra TEK bir adım kalır (dosyanın en altı):
--   Authentication > Users'dan kendine kullanıcı aç, sonra admins tablosuna ekle.
-- ============================================================================

-- 1) Yönetici listesi ---------------------------------------------------------
-- Panele sadece bu tabloda olan kullanıcılar yazabilir. Yeni kayıt açılsa bile
-- listede olmayan kimse içerik ekleyemez / değiştiremez.
create table if not exists public.admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- 2) İçerik tablosu -----------------------------------------------------------
create table if not exists public.posts (
  id               uuid primary key default gen_random_uuid(),
  type             text not null default 'blog' check (type in ('blog', 'haber', 'duyuru')),
  title            text not null check (char_length(title) between 3 and 200),
  slug             text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 120),
  excerpt          text,
  content          text not null default '',
  cover_url        text,
  cover_alt        text,
  tags             text[] not null default '{}',
  author_name      text,
  status           text not null default 'draft' check (status in ('draft', 'published')),
  published_at     timestamptz,
  -- SEO
  meta_title       text,
  meta_description text,
  focus_keyword    text,
  canonical_url    text,
  og_image         text,
  noindex          boolean not null default false,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  unique (type, slug)
);

create index if not exists posts_yayin_idx
  on public.posts (type, published_at desc) where status = 'published';

-- updated_at otomatik; yayına alınırken tarih boşsa şimdi atanır.
-- (published_at ileri bir tarihse yazı o zamana kadar sitede görünmez = zamanlı yayın.)
create or replace function public.posts_before_write()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  if new.status = 'published' and new.published_at is null then
    new.published_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists posts_before_write on public.posts;
create trigger posts_before_write
  before insert or update on public.posts
  for each row execute function public.posts_before_write();

-- 3) RLS ----------------------------------------------------------------------
alter table public.admins enable row level security;
alter table public.posts  enable row level security;

drop policy if exists "admins: kendi satırını okur" on public.admins;
create policy "admins: kendi satırını okur"
  on public.admins for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "posts: herkes yayındakini okur" on public.posts;
create policy "posts: herkes yayındakini okur"
  on public.posts for select to anon, authenticated
  using (status = 'published' and published_at <= now());

drop policy if exists "posts: yönetici her şeyi yapar" on public.posts;
create policy "posts: yönetici her şeyi yapar"
  on public.posts for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 3b) API rolleri için tablo yetkileri
-- Yeni Supabase projelerinde public tablolara otomatik yetki verilmez; RLS tek başına yetmez,
-- GRANT olmadan istekler "permission denied (42501)" ile düşer.
grant usage on schema public to anon, authenticated;
grant select on public.admins to authenticated;
grant select on public.posts to anon, authenticated;
grant insert, update, delete on public.posts to authenticated;

-- 4) Görsel deposu ('medya' bucket, herkese açık okuma, yazma sadece yönetici) --
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('medya', 'medya', true, 5242880,
        array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "medya: herkes okur" on storage.objects;
create policy "medya: herkes okur"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'medya');

drop policy if exists "medya: yönetici yazar" on storage.objects;
create policy "medya: yönetici yazar"
  on storage.objects for all to authenticated
  using (bucket_id = 'medya' and public.is_admin())
  with check (bucket_id = 'medya' and public.is_admin());

-- 5) Örnek içerik (TASLAK olarak gelir: yayınlamadıkça sitede görünmez) ----------
insert into public.posts (type, title, slug, excerpt, content, tags, author_name, status, meta_title, meta_description, focus_keyword)
values
('blog',
 'KPSS ilanlarında şartları doğru okumanın 5 yolu',
 'kpss-ilanlarinda-sartlari-dogru-okumanin-5-yolu',
 'Bir kamu ilanına başvurmadan önce hangi şartlara dikkat etmelisin? Öğrenim, bölüm, puan ve yaş şartlarını okurken sık yapılan hatalar.',
 '<p>Bu bir örnek yazıdır; panelden düzenleyebilir ya da silebilirsin.</p><h2>1. Öğrenim düzeyine bak</h2><p>İlanın istediği öğrenim düzeyi ile mezuniyetin birebir uyuşmalı.</p><h2>2. Bölüm şartını oku</h2><p>Bazı ilanlar belirli bölümleri ister, bazıları bölüm gözetmez.</p><h2>3. KPSS puan türünü kontrol et</h2><p>Puan türü ve taban puan ilandan ilana değişir.</p>',
 array['kpss', 'kamu ilanları'], 'Bildirdim', 'draft',
 'KPSS ilanlarında şartları doğru okumanın 5 yolu | Bildirdim',
 'Kamu ilanına başvurmadan önce öğrenim, bölüm, KPSS puanı ve yaş şartlarını nasıl okumalısın? Sık yapılan hatalar ve pratik ipuçları.',
 'kpss ilanları'),
('haber',
 'Örnek haber: Bildirdim yeni özellikleriyle güncellendi',
 'ornek-haber-bildirdim-yeni-ozellikleriyle-guncellendi',
 'Bu bir örnek haberdir. Gerçek bir haberle değiştir ya da sil.',
 '<p>Örnek haber metni. Haberler <strong>NewsArticle</strong> olarak işaretlenir.</p>',
 array['güncelleme'], 'Bildirdim', 'draft',
 null, 'Örnek haber açıklaması: gerçek içerikle değiştir.', null),
('duyuru',
 'Örnek duyuru: Planlı bakım çalışması',
 'ornek-duyuru-planli-bakim-calismasi',
 'Bu bir örnek duyurudur.',
 '<p>Örnek duyuru metni.</p>',
 array['duyuru'], 'Bildirdim', 'draft',
 null, 'Örnek duyuru açıklaması: gerçek içerikle değiştir.', null)
on conflict (type, slug) do nothing;

-- 6) SON ADIM — kendini yönetici yap ------------------------------------------
-- a) Supabase > Authentication > Users > "Add user" ile e-posta + şifre ile kullanıcı oluştur
--    (Auto Confirm User işaretli olsun). Sonra Authentication ayarlarında
--    "Allow new users to sign up" seçeneğini kapat.
-- b) Aşağıdaki satırın başındaki -- işaretlerini kaldır, e-postanı yaz, çalıştır:
--
-- insert into public.admins (user_id)
-- select id from auth.users where email = 'SENIN@EPOSTAN.com'
-- on conflict do nothing;
