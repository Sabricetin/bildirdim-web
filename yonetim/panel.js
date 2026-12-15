/* Bildirdim yönetim paneli — bağımlılıklar: supabase-js, Quill (CDN). Derleme adımı yok. */
(() => {
'use strict';

const PROD = 'https://bildirdim.com.tr'; // SEO önizlemesinde gösterilen alan adı
const TIP = {
  blog:   { ad: 'Blog',   cogul: 'Blog',      yol: 'blog' },
  haber:  { ad: 'Haber',  cogul: 'Haberler',  yol: 'haberler' },
  duyuru: { ad: 'Duyuru', cogul: 'Duyurular', yol: 'duyurular' },
};
const app = document.getElementById('app');
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let sb = null, user = null, yonetici = null, yoneticiHata = null;
let kirli = false, sonHash = location.hash, hashYoksay = false;

/* ---------- yardımcılar ---------- */
function bildir(mesaj, hata = false) {
  const d = document.createElement('div');
  d.className = 'bildirim' + (hata ? ' hata-b' : '');
  d.textContent = mesaj;
  $('#bildirimler').appendChild(d);
  setTimeout(() => d.remove(), hata ? 6000 : 3000);
}
const slugla = (s) => String(s || '').toLocaleLowerCase('tr')
  .replace(/ı/g, 'i').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ş/g, 's').replace(/ö/g, 'o').replace(/ç/g, 'c')
  .normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 90).replace(/-+$/, '');
const bos = (v) => { const t = String(v ?? '').trim(); return t === '' ? null : t; };
const tarihGoster = (iso) => iso ? new Date(iso).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
const yerelTarih = (iso) => { if (!iso) return ''; const d = new Date(iso); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
const metne = (html) => { const d = document.createElement('div'); d.innerHTML = html || ''; return (d.textContent || '').replace(/\s+/g, ' ').trim(); };
const kelime = (html) => { const m = metne(html); return m ? m.split(' ').length : 0; };
const boyut = (b) => !b ? '' : b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.round(b / 1024) + ' KB';
function durumu(p) {
  if (p.status !== 'published') return { ad: 'Taslak', sinif: 'hap-gri', canli: false };
  if (p.published_at && new Date(p.published_at) > new Date()) return { ad: 'Zamanlı', sinif: 'hap-uyari', canli: false };
  return { ad: 'Yayında', sinif: 'hap-iyi', canli: true };
}
const canliUrl = (p) => `${location.origin}/${TIP[p.type].yol}/${p.slug}`;
function hataMetni(e) {
  if (!e) return 'Bilinmeyen hata';
  if (e.code === '23505') return 'Bu türde aynı adrese (slug) sahip başka bir içerik var.';
  if (e.code === '42501' || /row-level security/i.test(e.message || '')) return 'Bu işlem için yetkin yok (yönetici listesinde olmayabilirsin).';
  return e.message || String(e);
}

/* ---------- açılış ---------- */
async function basla() {
  let cfg = null;
  try { cfg = await (await fetch('/api/config', { cache: 'no-store' })).json(); } catch (_) { /* aşağıda ele alınır */ }
  if (!cfg || !cfg.url || !cfg.anonKey) return kurulumEkrani();
  if (!window.supabase || !window.Quill) { app.innerHTML = '<p class="yukleniyor">Gerekli kütüphaneler yüklenemedi (CDN). Bağlantını kontrol et.</p>'; return; }
  sb = window.supabase.createClient(cfg.url, cfg.anonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
  sb.auth.onAuthStateChange((olay) => { if (olay === 'SIGNED_OUT') setTimeout(() => { user = null; yonetici = null; yonlendir(); }, 0); });
  const { data } = await sb.auth.getSession();
  user = data && data.session ? data.session.user : null;
  addEventListener('hashchange', () => {
    if (hashYoksay) { hashYoksay = false; return; }
    if (kirli && !confirm('Kaydedilmemiş değişiklikler var. Sayfadan ayrılmak istiyor musun?')) { hashYoksay = true; location.hash = sonHash; return; }
    kirli = false; sonHash = location.hash; yonlendir();
  });
  addEventListener('beforeunload', (e) => { if (kirli) { e.preventDefault(); e.returnValue = ''; } });
  yonlendir();
}

function kurulumEkrani() {
  app.innerHTML = `<div class="giris"><div class="kart"><span class="marka"><img src="/favicon.svg" alt="">Bildirdim</span><h1>Kurulum gerekli</h1>
  <p class="ipucu">Vercel projesinde şu ortam değişkenleri tanımlı değil:</p>
  <div class="bilgi"><code>SUPABASE_URL</code><br><code>SUPABASE_ANON_KEY</code></div>
  <p class="ipucu">Vercel → Project → Settings → Environment Variables (Preview ve Production için ekle), sonra yeniden deploy et.</p></div></div>`;
}

async function yoneticiMi() {
  if (yonetici !== null) return yonetici;
  const { data, error } = await sb.from('admins').select('user_id').eq('user_id', user.id).maybeSingle();
  yoneticiHata = error ? (error.message || String(error)) : null;
  if (error) return false; // hata varsa sonucu önbelleğe alma
  yonetici = Boolean(data);
  return yonetici;
}

async function yonlendir() {
  if (!user) return girisEkrani();
  if (!(await yoneticiMi())) return yetkisizEkrani();
  const [yol, qs] = location.hash.replace(/^#/, '').split('?');
  const q = Object.fromEntries(new URLSearchParams(qs || ''));
  const parca = yol.split('/').filter(Boolean);
  try {
    if (!parca.length || parca[0] === 'pano') return await panoGorunumu();
    if (parca[0] === 'yazilar') return await listeGorunumu(q);
    if (parca[0] === 'yazi' && parca[1]) return await editorGorunumu(parca[1], q);
    if (parca[0] === 'medya') return await medyaGorunumu();
    return await panoGorunumu();
  } catch (e) { console.error(e); kabuk('', `<div class="hata">Sayfa yüklenemedi: ${esc(hataMetni(e))}</div>`); }
}

/* ---------- giriş / yetki ---------- */
function girisEkrani() {
  app.innerHTML = `<div class="giris"><form class="kart" id="giris-form" novalidate>
    <span class="marka"><img src="/favicon.svg" alt="">Bildirdim</span><h1>Yönetim girişi</h1>
    <p class="ipucu">Bu sayfa arama motorlarına kapalıdır.</p>
    <label class="alan">E-posta<input type="email" id="g-eposta" autocomplete="username" required></label>
    <label class="alan">Şifre<input type="password" id="g-sifre" autocomplete="current-password" required></label>
    <div id="g-hata"></div>
    <button class="btn btn-ana" style="width:100%" type="submit">Giriş yap</button></form></div>`;
  $('#giris-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = $('button', e.target); btn.disabled = true; $('#g-hata').innerHTML = '';
    const { data, error } = await sb.auth.signInWithPassword({ email: $('#g-eposta').value.trim(), password: $('#g-sifre').value });
    btn.disabled = false;
    if (error) { $('#g-hata').innerHTML = `<div class="hata">E-posta veya şifre hatalı.</div>`; return; }
    user = data.user; yonetici = null; location.hash = '#/pano'; yonlendir();
  });
}

function yetkisizEkrani() {
  app.innerHTML = `<div class="giris"><div class="kart"><span class="marka"><img src="/favicon.svg" alt="">Bildirdim</span><h1>Yetkin yok</h1>
  ${yoneticiHata ? `<div class="hata">Yönetici sorgusu hata verdi: ${esc(yoneticiHata)}<br>Büyük ihtimalle <code>seed.sql</code> tamamlanmadı (tablo yok). Hatayı düzeltip SQL'i baştan çalıştır.</div>` : ''}
  <p class="ipucu"><b>${esc(user.email)}</b> hesabı yönetici listesinde değil. Supabase SQL Editor'da şunu çalıştır:</p>
  <div class="bilgi"><code>insert into public.admins (user_id) values ('${esc(user.id)}');</code></div>
  <button class="btn" id="cikis" style="width:100%">Çıkış yap</button></div></div>`;
  $('#cikis').onclick = cikis;
}
async function cikis() { await sb.auth.signOut(); user = null; yonetici = null; kirli = false; location.hash = ''; girisEkrani(); }

/* ---------- kabuk ---------- */
function kabuk(aktif, govde) {
  const sek = (id, ad) => `<a href="#/${id}" ${aktif === id ? 'aria-current="page"' : ''}>${ad}</a>`;
  app.innerHTML = `<header class="ust"><div class="ust-ic">
    <a class="marka" href="#/pano"><img src="/favicon.svg" alt="">Bildirdim <small>Yönetim</small></a>
    <nav class="sekmeler" aria-label="Bölümler">${sek('pano', 'Pano')}${sek('yazilar', 'Yazılar')}${sek('medya', 'Medya')}</nav>
    <div class="ust-sag"><span class="kul">${esc(user.email)}</span>
      <a class="btn btn-kucuk" href="/" target="_blank" rel="noopener">Siteyi aç</a>
      <button class="btn btn-kucuk" id="cikis">Çıkış</button></div></div></header>
    <main class="icerik" id="icerik">${govde}</main>`;
  $('#cikis').onclick = cikis;
  document.documentElement.style.setProperty('--ust-yuk', $('.ust').offsetHeight + 8 + 'px');
}

/* ---------- SEO analizi (editör + pano) ---------- */
function seoAnaliz(d) {
  const sonuc = [];
  const ekle = (ok, ad, ipucu) => sonuc.push({ ok, ad, ipucu });
  const baslik = d.meta_title || d.title || '';
  const acik = d.meta_description || '';
  const metin = metne(d.content);
  const kel = metin ? metin.split(' ').length : 0;
  const minKel = d.type === 'duyuru' ? 50 : 300;
  ekle(baslik.length >= 30 && baslik.length <= 60, 'SEO başlığı 30–60 karakter', `Şu an ${baslik.length} karakter.`);
  ekle(acik.length >= 70 && acik.length <= 160, 'Meta açıklama 70–160 karakter', acik ? `Şu an ${acik.length} karakter.` : 'Henüz yazılmadı; arama sonuçlarındaki özet metni olur.');
  ekle(Boolean(d.slug) && d.slug.length <= 75, 'Adres (slug) kısa', d.slug ? `${d.slug.length} karakter.` : 'Slug boş.');
  ekle(kel >= minKel, `İçerik en az ${minKel} kelime`, `Şu an ${kel} kelime.`);
  if (d.type !== 'duyuru' && kel >= 300) {
    const dom = document.createElement('div'); dom.innerHTML = d.content;
    ekle(dom.querySelectorAll('h2, h3').length > 0, 'Alt başlıklar (H2/H3) kullanıldı', 'Uzun metni alt başlıklarla böl.');
  }
  ekle(Boolean(d.cover_url) && Boolean(d.cover_alt), 'Kapak görseli ve alt metni var', 'Kapak ve açıklayıcı alt metin sosyal paylaşım ve görsel aramada işe yarar.');
  const dom2 = document.createElement('div'); dom2.innerHTML = d.content || '';
  const resimler = $$('img', dom2);
  if (resimler.length) ekle(resimler.every((i) => (i.getAttribute('alt') || '').trim()), 'İçerik görsellerinin hepsinde alt metin var', `${resimler.filter((i) => !(i.getAttribute('alt') || '').trim()).length} görselde eksik.`);
  const ic = $$('a[href]', dom2).filter((a) => /^\//.test(a.getAttribute('href')) || /bildirdim\.com\.tr/.test(a.getAttribute('href')));
  ekle(ic.length > 0, 'En az bir iç bağlantı var', 'Sitedeki diğer sayfalara/yazılara bağlantı ver.');
  const ok = (d.focus_keyword || '').trim().toLocaleLowerCase('tr');
  if (!ok) ekle(false, 'Odak anahtar kelime belirle', 'Yazının hedeflediği ifade (ör. "kpss ilanları").');
  else {
    const ilk = metin.split(' ').slice(0, 100).join(' ').toLocaleLowerCase('tr');
    ekle(baslik.toLocaleLowerCase('tr').includes(ok), 'Odak kelime başlıkta geçiyor', '');
    ekle(acik.toLocaleLowerCase('tr').includes(ok), 'Odak kelime meta açıklamada geçiyor', '');
    ekle(ilk.includes(ok), 'Odak kelime ilk 100 kelimede geçiyor', '');
    ekle((d.slug || '').includes(slugla(ok)), 'Odak kelime adreste (slug) geçiyor', '');
  }
  ekle(!d.noindex, 'Arama motorlarına açık (noindex kapalı)', 'Bu yazı arama sonuçlarından gizli.');
  const puan = Math.round((sonuc.filter((s) => s.ok).length / sonuc.length) * 100);
  return { sonuc, puan };
}

/* ---------- görsel yükleme ---------- */
async function gorselHazirla(dosya) {
  if (!/^image\/(jpeg|png|webp)$/.test(dosya.type)) return dosya;
  try {
    const bmp = await createImageBitmap(dosya);
    const oran = Math.min(1, 1600 / bmp.width);
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * oran); c.height = Math.round(bmp.height * oran);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise((r) => c.toBlob(r, 'image/webp', 0.85));
    if (blob && (blob.size < dosya.size || oran < 1)) return new File([blob], dosya.name.replace(/\.[^.]+$/, '') + '.webp', { type: 'image/webp' });
  } catch (_) { /* özgün dosya yüklenir */ }
  return dosya;
}
async function gorselYukle(dosya) {
  const f = await gorselHazirla(dosya);
  const uz = (f.name.split('.').pop() || 'jpg').toLowerCase();
  const ad = `${Date.now().toString(36)}-${slugla(f.name.replace(/\.[^.]+$/, '')) || 'gorsel'}.${uz}`;
  const { error } = await sb.storage.from('medya').upload(ad, f, { contentType: f.type, cacheControl: '31536000', upsert: false });
  if (error) throw error;
  return sb.storage.from('medya').getPublicUrl(ad).data.publicUrl;
}
async function medyaListesi() {
  const { data, error } = await sb.storage.from('medya').list('', { limit: 300, sortBy: { column: 'created_at', order: 'desc' } });
  if (error) throw error;
  return (data || []).filter((o) => o.name && !o.name.startsWith('.'));
}
const medyaUrl = (ad) => sb.storage.from('medya').getPublicUrl(ad).data.publicUrl;

/* ---------- medya seçici (modal) ---------- */
function medyaSec() {
  return new Promise((coz) => {
    const z = document.createElement('div'); z.className = 'modal-zemin';
    z.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-label="Görsel seç"><div class="modal-ust"><h2>Görsel seç</h2><span class="grow"></span>
      <label class="btn btn-ana btn-kucuk">Yeni yükle<input type="file" accept="image/*" hidden id="m-dosya"></label><button class="btn btn-kucuk" id="m-kapat">Kapat</button></div>
      <div id="m-liste" class="medya-izgara"><p class="ipucu">Yükleniyor…</p></div></div>`;
    document.body.appendChild(z);
    const kapat = (v) => { z.remove(); coz(v || null); };
    $('#m-kapat', z).onclick = () => kapat();
    z.addEventListener('click', (e) => { if (e.target === z) kapat(); });
    const doldur = async () => {
      try {
        const l = await medyaListesi();
        $('#m-liste', z).innerHTML = l.length ? l.map((o) => `<div class="medya-ogesi sec" data-ad="${esc(o.name)}"><img src="${esc(medyaUrl(o.name))}" alt="" loading="lazy"><div class="m">${esc(o.name)}</div></div>`).join('') : '<p class="ipucu">Henüz görsel yok.</p>';
        $$('.sec', z).forEach((k) => k.onclick = () => kapat(medyaUrl(k.dataset.ad)));
      } catch (e) { $('#m-liste', z).innerHTML = `<div class="hata">${esc(hataMetni(e))}</div>`; }
    };
    $('#m-dosya', z).onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try { bildir('Yükleniyor…'); kapat(await gorselYukle(f)); } catch (er) { bildir(hataMetni(er), true); }
    };
    doldur();
  });
}

/* ---------- PANO ---------- */
async function panoGorunumu() {
  kabuk('pano', '<p class="yukleniyor">Yükleniyor…</p>');
  const { data, error } = await sb.from('posts').select('id,type,title,slug,status,published_at,updated_at,excerpt,meta_title,meta_description,cover_url,cover_alt,noindex,focus_keyword').order('updated_at', { ascending: false }).limit(1000);
  if (error) throw error;
  const liste = data || [];
  const sayim = (tip) => liste.filter((p) => p.type === tip).reduce((a, p) => { a[durumu(p).ad]++; a.t++; return a; }, { t: 0, 'Yayında': 0, 'Taslak': 0, 'Zamanlı': 0 });
  const kartlar = Object.keys(TIP).map((t) => { const s = sayim(t); return `<div class="kart"><small>${TIP[t].cogul}</small><b>${s.t}</b>
    <div class="alt"><span class="hap hap-iyi">${s['Yayında']} yayında</span><span class="hap hap-gri">${s['Taslak']} taslak</span>${s['Zamanlı'] ? `<span class="hap hap-uyari">${s['Zamanlı']} zamanlı</span>` : ''}</div></div>`; }).join('');
  const uyarilar = [];
  for (const p of liste) {
    if (p.status !== 'published') continue;
    const sorun = [];
    const acik = p.meta_description || '';
    if (!acik) sorun.push('meta açıklama yok'); else if (acik.length < 70 || acik.length > 160) sorun.push(`meta açıklama ${acik.length} karakter`);
    if (!p.cover_url) sorun.push('kapak görseli yok'); else if (!p.cover_alt) sorun.push('kapak alt metni yok');
    if (p.noindex) sorun.push('noindex açık');
    if (sorun.length) uyarilar.push({ p, sorun });
  }
  $('#icerik').innerHTML = `<div class="baslik-satir"><h1>Pano</h1></div>
  <div class="hizli">${Object.keys(TIP).map((t) => `<a class="btn ${t === 'blog' ? 'btn-ana' : ''}" href="#/yazi/yeni?tip=${t}">+ Yeni ${TIP[t].ad.toLowerCase()}</a>`).join('')}</div>
  <div class="ozet">${kartlar}</div>
  <div class="iki-sutun">
    <section class="kart"><h2>SEO uyarıları (yayındakiler)</h2>${uyarilar.length ? `<ul class="liste-sade">${uyarilar.slice(0, 10).map(({ p, sorun }) => `<li><a href="#/yazi/${p.id}">${esc(p.title)}</a><small>${esc(sorun.join(' · '))}</small></li>`).join('')}</ul>` : '<p class="ipucu">Yayındaki içeriklerde temel bir SEO sorunu görünmüyor. 🎉</p>'}</section>
    <section class="kart"><h2>Son düzenlenenler</h2>${liste.length ? `<ul class="liste-sade">${liste.slice(0, 7).map((p) => `<li><a href="#/yazi/${p.id}">${esc(p.title)}</a><span><span class="hap ${durumu(p).sinif}">${durumu(p).ad}</span> <small>${tarihGoster(p.updated_at)}</small></span></li>`).join('')}</ul>` : '<p class="ipucu">Henüz içerik yok. İlk içeriğini ekle.</p>'}</section>
  </div>`;
}

/* ---------- LİSTE ---------- */
async function listeGorunumu(q) {
  kabuk('yazilar', '<p class="yukleniyor">Yükleniyor…</p>');
  const { data, error } = await sb.from('posts').select('id,type,title,slug,status,published_at,updated_at,meta_description').order('updated_at', { ascending: false }).limit(1000);
  if (error) throw error;
  const tum = data || [];
  const durum = { tip: TIP[q.tip] ? q.tip : '', d: '', ara: '' };
  $('#icerik').innerHTML = `<div class="baslik-satir"><h1>Yazılar</h1><span class="grow"></span>
    ${Object.keys(TIP).map((t) => `<a class="btn btn-kucuk" href="#/yazi/yeni?tip=${t}">+ ${TIP[t].ad}</a>`).join('')}</div>
    <div class="araclar"><input type="search" id="l-ara" placeholder="Başlıkta ara…" aria-label="Ara">
    <select id="l-tip" aria-label="Tür"><option value="">Tüm türler</option>${Object.keys(TIP).map((t) => `<option value="${t}" ${durum.tip === t ? 'selected' : ''}>${TIP[t].cogul}</option>`).join('')}</select>
    <select id="l-durum" aria-label="Durum"><option value="">Tüm durumlar</option><option>Yayında</option><option>Taslak</option><option>Zamanlı</option></select></div>
    <div id="l-sonuc"></div>`;
  const ciz = () => {
    const f = tum.filter((p) => (!durum.tip || p.type === durum.tip) && (!durum.d || durumu(p).ad === durum.d) && (!durum.ara || p.title.toLocaleLowerCase('tr').includes(durum.ara)));
    $('#l-sonuc').innerHTML = f.length ? `<table class="tablo"><thead><tr><th>Başlık</th><th>Tür</th><th>Durum</th><th>Tarih</th><th></th></tr></thead><tbody>${f.map((p) => { const s = durumu(p);
      return `<tr><td data-et="Başlık"><a class="baslik" href="#/yazi/${p.id}">${esc(p.title)}</a>${p.meta_description ? '' : ' <span class="hap hap-uyari" title="Meta açıklama eksik">SEO</span>'}</td>
      <td data-et="Tür">${TIP[p.type].ad}</td><td data-et="Durum"><span class="hap ${s.sinif}">${s.ad}</span></td>
      <td data-et="Tarih">${tarihGoster(p.published_at || p.updated_at)}</td>
      <td class="son"><div class="eylem"><a class="btn btn-kucuk" href="#/yazi/${p.id}">Düzenle</a>${s.canli ? `<a class="btn btn-kucuk" href="${esc(canliUrl(p))}" target="_blank" rel="noopener">Aç</a>` : ''}<button class="btn btn-kucuk btn-tehlike" data-sil="${p.id}">Sil</button></div></td></tr>`; }).join('')}</tbody></table>`
      : '<div class="kart bos">Bu filtreyle eşleşen içerik yok.</div>';
    $$('[data-sil]').forEach((b) => b.onclick = async () => {
      const p = tum.find((x) => x.id === b.dataset.sil);
      if (!confirm(`"${p.title}" kalıcı olarak silinsin mi? Bu işlem geri alınamaz.`)) return;
      const { error: e } = await sb.from('posts').delete().eq('id', p.id);
      if (e) return bildir(hataMetni(e), true);
      tum.splice(tum.indexOf(p), 1); bildir('Silindi.'); ciz();
    });
  };
  $('#l-ara').oninput = (e) => { durum.ara = e.target.value.trim().toLocaleLowerCase('tr'); ciz(); };
  $('#l-tip').onchange = (e) => { durum.tip = e.target.value; ciz(); };
  $('#l-durum').onchange = (e) => { durum.d = e.target.value; ciz(); };
  ciz();
}

/* ---------- MEDYA ---------- */
async function medyaGorunumu() {
  kabuk('medya', '<p class="yukleniyor">Yükleniyor…</p>');
  $('#icerik').innerHTML = `<div class="baslik-satir"><h1>Medya</h1></div>
    <div class="birak" id="birak">Görselleri buraya sürükle ya da <label style="color:var(--ana);cursor:pointer;text-decoration:underline">dosya seç<input type="file" id="m-dosya" accept="image/*" multiple hidden></label>
    <div class="ipucu">Yüklerken otomatik olarak WebP'ye çevrilir ve 1600 px genişliğe küçültülür (hızlı sayfa = daha iyi SEO).</div></div>
    <div id="m-liste" class="medya-izgara"></div>`;
  const yukle = async (dosyalar) => {
    for (const f of dosyalar) { try { await gorselYukle(f); bildir(`Yüklendi: ${f.name}`); } catch (e) { bildir(hataMetni(e), true); } }
    ciz();
  };
  const ciz = async () => {
    try {
      const l = await medyaListesi();
      $('#m-liste').innerHTML = l.length ? l.map((o) => `<div class="medya-ogesi"><img src="${esc(medyaUrl(o.name))}" alt="" loading="lazy"><div class="m">${esc(o.name)}<br>${boyut(o.metadata && o.metadata.size)}</div>
        <div class="e"><button class="btn btn-kucuk" data-kopya="${esc(o.name)}">Bağlantıyı kopyala</button><button class="btn btn-kucuk btn-tehlike" data-sil="${esc(o.name)}">Sil</button></div></div>`).join('') : '<p class="ipucu">Henüz görsel yüklenmedi.</p>';
      $$('[data-kopya]').forEach((b) => b.onclick = async () => { try { await navigator.clipboard.writeText(medyaUrl(b.dataset.kopya)); bildir('Bağlantı kopyalandı.'); } catch (_) { prompt('Bağlantı:', medyaUrl(b.dataset.kopya)); } });
      $$('[data-sil]').forEach((b) => b.onclick = async () => {
        if (!confirm('Bu görsel silinsin mi? Yazılarda kullanılıyorsa orada kırık görünür.')) return;
        const { error } = await sb.storage.from('medya').remove([b.dataset.sil]);
        if (error) return bildir(hataMetni(error), true); bildir('Silindi.'); ciz();
      });
    } catch (e) { $('#m-liste').innerHTML = `<div class="hata">${esc(hataMetni(e))}</div>`; }
  };
  $('#m-dosya').onchange = (e) => yukle([...e.target.files]);
  const b = $('#birak');
  ['dragover', 'dragenter'].forEach((n) => b.addEventListener(n, (e) => { e.preventDefault(); b.classList.add('uste'); }));
  ['dragleave', 'drop'].forEach((n) => b.addEventListener(n, (e) => { e.preventDefault(); b.classList.remove('uste'); }));
  b.addEventListener('drop', (e) => yukle([...e.dataTransfer.files].filter((f) => f.type.startsWith('image/'))));
  ciz();
}

/* ---------- EDİTÖR ---------- */
async function editorGorunumu(id, q) {
  const yeni = id === 'yeni';
  let p = { type: TIP[q.tip] ? q.tip : 'blog', title: '', slug: '', excerpt: '', content: '', cover_url: '', cover_alt: '', tags: [], author_name: '', status: 'draft', published_at: null, meta_title: '', meta_description: '', focus_keyword: '', canonical_url: '', og_image: '', noindex: false };
  if (!yeni) {
    const { data, error } = await sb.from('posts').select('*').eq('id', id).maybeSingle();
    if (error) throw error;
    if (!data) { kabuk('yazilar', '<div class="kart bos">Bu içerik bulunamadı. <a href="#/yazilar">Listeye dön</a></div>'); return; }
    p = data;
  }
  let postId = yeni ? null : p.id;
  let ilkSlug = p.slug, ilkDurum = p.status;
  let slugElle = !yeni;
  let etiketler = [...(p.tags || [])];

  kabuk('yazilar', `
  <div class="ed-bar">
    <a class="btn btn-kucuk" href="#/yazilar">← Yazılar</a><span id="e-durum" class="hap"></span><span class="grow"></span>
    ${yeni ? '' : '<button class="btn btn-kucuk btn-tehlike" id="e-sil">Sil</button>'}
    <a class="btn btn-kucuk gizli" id="e-gor" target="_blank" rel="noopener">Sitede gör</a>
    <button class="btn btn-kucuk" id="e-kaydet">Kaydet</button>
    <button class="btn btn-kucuk btn-ana" id="e-yayin">Yayınla</button>
  </div>
  <div class="ed-grid">
    <div class="ed-ana">
      <section class="kart">
        <label class="alan">Başlık<input type="text" id="f-title" class="baslik-girdi" maxlength="200" placeholder="Başlık…" value="${esc(p.title)}"></label>
        <div class="slug-satir"><span id="slug-onek"></span><input type="text" id="f-slug" maxlength="120" aria-label="Adres (slug)" value="${esc(p.slug)}"></div>
        <div id="slug-uyari" class="uyar-slug gizli">Yayındaki bir içeriğin adresini değiştirirsen eski bağlantı 404 verir ve sıralaman sıfırlanır. Mecbur değilsen değiştirme.</div>
      </section>
      <section class="kart">
        <label class="alan">Özet <span class="sayac" id="c-ozet"></span><textarea id="f-excerpt" rows="3" placeholder="Listede ve paylaşımlarda görünen kısa özet…">${esc(p.excerpt || '')}</textarea></label>
        <div class="alan" style="margin:0"><div style="font-weight:700;font-size:14px;margin-bottom:6px">İçerik <span class="sayac" id="c-kelime"></span></div><div id="editor"></div></div>
      </section>
    </div>
    <aside class="ed-yan">
      <section class="kart"><h2>Yayın</h2>
        <div class="iki"><label class="alan">Tür<select id="f-type">${Object.keys(TIP).map((t) => `<option value="${t}" ${p.type === t ? 'selected' : ''}>${TIP[t].ad}</option>`).join('')}</select></label>
        <label class="alan">Durum<select id="f-status"><option value="draft" ${p.status !== 'published' ? 'selected' : ''}>Taslak</option><option value="published" ${p.status === 'published' ? 'selected' : ''}>Yayında</option></select></label></div>
        <label class="alan">Yayın tarihi<input type="datetime-local" id="f-date" value="${yerelTarih(p.published_at)}"><span class="ipucu">Boş bırakırsan yayınlandığı an. İleri tarih = zamanlı yayın (o zamana kadar sitede görünmez).</span></label>
        <label class="alan" style="margin:0">Yazar<input type="text" id="f-author" maxlength="80" placeholder="Bildirdim" value="${esc(p.author_name || '')}"></label></section>
      <section class="kart"><h2>Kapak görseli</h2>
        <div id="kapak-onizle" class="kapak-onizle">Görsel yok</div>
        <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn btn-kucuk" id="k-sec">Medyadan seç / yükle</button><button class="btn btn-kucuk btn-tehlike gizli" id="k-kaldir">Kaldır</button></div>
        <label class="alan" style="margin-top:12px">Alt metin<input type="text" id="f-cover-alt" maxlength="160" placeholder="Görselde ne var?" value="${esc(p.cover_alt || '')}"></label>
        <label class="alan" style="margin:0">Görsel adresi (URL)<input type="url" id="f-cover" placeholder="https://…" value="${esc(p.cover_url || '')}"></label></section>
      <section class="kart"><h2>Etiketler</h2>
        <input type="text" id="f-tag" placeholder="Etiket yaz, Enter'a bas" maxlength="40"><div id="etiket-kutu" class="etiket-kutu"></div></section>
      <section class="kart"><h2>SEO</h2>
        <div class="serp" aria-label="Google önizlemesi"><p class="u" id="s-url"></p><p class="t" id="s-baslik"></p><p class="d" id="s-aciklama"></p></div>
        <label class="alan">Odak anahtar kelime<input type="text" id="f-focus" maxlength="80" placeholder="ör. kpss ilanları" value="${esc(p.focus_keyword || '')}"></label>
        <label class="alan">SEO başlığı <span class="sayac" id="c-mbaslik"></span><input type="text" id="f-mtitle" maxlength="120" placeholder="Boşsa yazı başlığı kullanılır" value="${esc(p.meta_title || '')}"></label>
        <label class="alan">Meta açıklama <span class="sayac" id="c-maciklama"></span><textarea id="f-mdesc" rows="3" maxlength="300" placeholder="Boşsa özet kullanılır">${esc(p.meta_description || '')}</textarea></label>
        <label class="alan">Canonical adres (isteğe bağlı)<input type="url" id="f-canon" placeholder="Boşsa sayfanın kendi adresi" value="${esc(p.canonical_url || '')}"></label>
        <label class="alan">Paylaşım görseli (isteğe bağlı)<input type="url" id="f-og" placeholder="Boşsa kapak görseli kullanılır" value="${esc(p.og_image || '')}"></label>
        <label class="onay"><input type="checkbox" id="f-noindex" ${p.noindex ? 'checked' : ''}> Arama motorlarından gizle (noindex)</label></section>
      <section class="kart"><h2>SEO kontrolü</h2><div class="skor" id="skor"><b id="skor-puan">0</b><div class="cubuk"><i id="skor-cubuk" style="width:0"></i></div></div><ul class="kontrol" id="kontrol"></ul></section>
      <section class="kart gizli" id="gorsel-kart"><h2>İçerikteki görseller</h2><p class="ipucu">Alt metin, görme engelli kullanıcılar ve görsel arama için gereklidir.</p><div id="gorsel-liste"></div></section>
    </aside>
  </div>`);

  /* Quill */
  const quill = new window.Quill('#editor', {
    theme: 'snow', placeholder: 'Yazmaya başla…',
    modules: { toolbar: { container: [[{ header: [2, 3, false] }], ['bold', 'italic', 'underline', 'strike'], [{ list: 'ordered' }, { list: 'bullet' }], ['blockquote', 'code-block'], ['link', 'image', 'video'], [{ align: [] }], ['clean']],
      handlers: { image: async () => {
        const url = await medyaSec(); if (!url) return;
        const alt = prompt('Görselin açıklaması (alt metin) — SEO için önemli:', '') || '';
        const aralik = quill.getSelection(true);
        quill.insertEmbed(aralik.index, 'image', url, 'user');
        quill.setSelection(aralik.index + 1, 0, 'silent');
        const img = $$('img', quill.root).find((i) => i.getAttribute('src') === url && !i.getAttribute('alt'));
        if (img && alt) img.setAttribute('alt', alt);
        degisti();
      } } } },
  });
  if (p.content) quill.setContents(quill.clipboard.convert({ html: p.content }), 'silent');
  const icerikHtml = () => (quill.getText().trim() === '' && !$('img, iframe', quill.root)) ? '' : quill.getSemanticHTML().replace(/&nbsp;/g, ' ');

  const onek = () => { $('#slug-onek').textContent = `${new URL(PROD).host}/${TIP[$('#f-type').value].yol}/`; };
  const veri = () => ({
    type: $('#f-type').value, title: $('#f-title').value.trim(), slug: $('#f-slug').value.trim(), excerpt: bos($('#f-excerpt').value),
    content: icerikHtml(), cover_url: bos($('#f-cover').value), cover_alt: bos($('#f-cover-alt').value), tags: etiketler,
    author_name: bos($('#f-author').value), status: $('#f-status').value,
    published_at: $('#f-date').value ? new Date($('#f-date').value).toISOString() : null,
    meta_title: bos($('#f-mtitle').value), meta_description: bos($('#f-mdesc').value), focus_keyword: bos($('#f-focus').value),
    canonical_url: bos($('#f-canon').value), og_image: bos($('#f-og').value), noindex: $('#f-noindex').checked,
  });
  const say = (id, n, alt, ust) => { const e = $(id); e.textContent = n; e.className = 'sayac ' + (n >= alt && n <= ust ? 'iyi' : (n ? 'kotu' : '')); };

  let zamanlayici = null;
  function guncelle() {
    const d = veri();
    onek();
    $('#c-ozet').textContent = `${(d.excerpt || '').length}/300`;
    $('#c-kelime').textContent = `${kelime(d.content)} kelime`;
    say('#c-mbaslik', (d.meta_title || d.title).length, 30, 60);
    say('#c-maciklama', (d.meta_description || '').length, 70, 160);
    // SERP
    const bas = d.meta_title || d.title || 'Başlık';
    const ac = d.meta_description || d.excerpt || metne(d.content) || 'Açıklama yok.';
    $('#s-url').textContent = `${PROD.replace('https://', '')} › ${TIP[d.type].yol} › ${d.slug || '…'}`;
    $('#s-baslik').textContent = bas.length > 60 ? bas.slice(0, 58) + '…' : bas;
    $('#s-aciklama').textContent = ac.length > 160 ? ac.slice(0, 158) + '…' : ac;
    // kapak
    const k = $('#kapak-onizle');
    if (d.cover_url) { k.innerHTML = `<img src="${esc(d.cover_url)}" alt="">`; } else k.textContent = 'Görsel yok';
    $('#k-kaldir').classList.toggle('gizli', !d.cover_url);
    // durum
    const s = durumu({ status: d.status, published_at: d.published_at });
    const de = $('#e-durum'); de.textContent = s.ad; de.className = 'hap ' + s.sinif;
    $('#e-yayin').textContent = d.status === 'published' ? 'Güncelle' : 'Yayınla';
    const g = $('#e-gor'); g.classList.toggle('gizli', !(postId && s.canli)); if (postId) g.href = canliUrl({ type: d.type, slug: ilkSlug });
    $('#slug-uyari').classList.toggle('gizli', !(ilkDurum === 'published' && !yeni && d.slug !== ilkSlug));
    // SEO skoru
    const a = seoAnaliz(d);
    $('#skor-puan').textContent = a.puan;
    $('#skor-cubuk').style.width = a.puan + '%';
    $('#skor').className = 'skor ' + (a.puan >= 80 ? '' : a.puan >= 50 ? 'orta' : 'dusuk');
    $('#kontrol').innerHTML = a.sonuc.map((r) => `<li class="${r.ok ? 'ok' : 'no'}"><span class="i">${r.ok ? '✓' : '!'}</span><span>${esc(r.ad)}${!r.ok && r.ipucu ? `<small>${esc(r.ipucu)}</small>` : ''}</span></li>`).join('');
    // içerik görselleri
    const imgs = $$('img', quill.root);
    $('#gorsel-kart').classList.toggle('gizli', !imgs.length);
    if (imgs.length && !$('#gorsel-liste').contains(document.activeElement)) {
      $('#gorsel-liste').innerHTML = imgs.map((im, i) => `<div class="gorsel-alt"><img src="${esc(im.getAttribute('src'))}" alt=""><input type="text" data-i="${i}" placeholder="Alt metin" value="${esc(im.getAttribute('alt') || '')}"></div>`).join('');
      $$('#gorsel-liste input').forEach((inp) => inp.oninput = () => { imgs[+inp.dataset.i].setAttribute('alt', inp.value); kirli = true; clearTimeout(zamanlayici); zamanlayici = setTimeout(guncelle, 400); });
    }
  }
  const degisti = () => { kirli = true; clearTimeout(zamanlayici); zamanlayici = setTimeout(guncelle, 150); };

  function etiketCiz() {
    $('#etiket-kutu').innerHTML = etiketler.map((e, i) => `<span class="hap hap-gri">${esc(e)}<button type="button" data-k="${i}" aria-label="${esc(e)} etiketini kaldır">×</button></span>`).join('');
    $$('#etiket-kutu button').forEach((b) => b.onclick = () => { etiketler.splice(+b.dataset.k, 1); etiketCiz(); degisti(); });
  }
  $('#f-tag').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ',') return;
    e.preventDefault();
    const t = e.target.value.trim().replace(/,/g, '');
    if (t && !etiketler.includes(t)) { etiketler.push(t); etiketCiz(); degisti(); }
    e.target.value = '';
  });

  $('#f-title').addEventListener('input', () => { if (!slugElle) $('#f-slug').value = slugla($('#f-title').value); degisti(); });
  $('#f-slug').addEventListener('input', (e) => { slugElle = true; e.target.value = e.target.value.toLocaleLowerCase('tr').replace(/[^a-z0-9-]/g, '-').replace(/-{2,}/g, '-'); degisti(); });
  $('#f-slug').addEventListener('blur', (e) => { e.target.value = e.target.value.replace(/^-+|-+$/g, ''); guncelle(); });
  $$('#f-excerpt, #f-cover-alt, #f-cover, #f-author, #f-date, #f-focus, #f-mtitle, #f-mdesc, #f-canon, #f-og, #f-noindex, #f-status, #f-type').forEach((el) => { el.addEventListener('input', degisti); el.addEventListener('change', degisti); });
  quill.on('text-change', (_d, _o, kaynak) => { if (kaynak !== 'silent') degisti(); });
  $('#k-sec').onclick = async () => { const u = await medyaSec(); if (u) { $('#f-cover').value = u; degisti(); } };
  $('#k-kaldir').onclick = () => { $('#f-cover').value = ''; degisti(); };

  async function kaydet(durumZorla) {
    if (durumZorla) $('#f-status').value = durumZorla;
    const d = veri();
    if (d.title.length < 3) return bildir('Başlık en az 3 karakter olmalı.', true);
    if (!d.slug) { $('#f-slug').value = slugla(d.title); d.slug = $('#f-slug').value; }
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(d.slug)) return bildir('Adres (slug) yalnızca küçük harf, rakam ve tire içerebilir.', true);
    if (d.status === 'published' && !d.content) return bildir('Boş içerik yayınlanamaz.', true);
    const dugmeler = $$('#e-kaydet, #e-yayin'); dugmeler.forEach((b) => b.disabled = true);
    const r = postId ? await sb.from('posts').update(d).eq('id', postId).select().single() : await sb.from('posts').insert(d).select().single();
    dugmeler.forEach((b) => b.disabled = false);
    if (r.error) return bildir(hataMetni(r.error), true);
    p = r.data; kirli = false; ilkSlug = r.data.slug; ilkDurum = r.data.status;
    if (r.data.status === 'published' && r.data.published_at) $('#f-date').value = yerelTarih(r.data.published_at);
    bildir(d.status === 'published' ? 'Kaydedildi ve yayında.' : 'Taslak kaydedildi.');
    if (!postId) { postId = r.data.id; hashYoksay = true; sonHash = '#/yazi/' + postId; location.hash = sonHash; }
    guncelle();
  }
  $('#e-kaydet').onclick = () => kaydet();
  $('#e-yayin').onclick = () => kaydet('published');
  if (!yeni) $('#e-sil').onclick = async () => {
    if (!confirm(`"${p.title}" kalıcı olarak silinsin mi? Bu işlem geri alınamaz.`)) return;
    const { error } = await sb.from('posts').delete().eq('id', postId);
    if (error) return bildir(hataMetni(error), true);
    kirli = false; bildir('Silindi.'); location.hash = '#/yazilar';
  };

  etiketCiz(); guncelle(); kirli = false;
}

basla();
})();
