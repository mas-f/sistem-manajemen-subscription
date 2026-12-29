# DESIGN.md — KelolaHub Design System

## 1. Filosofi Visual
Antarmuka bergaya **Swiss Fintech Minimalist** yang tenang, presisi, dan mudah dipindai:
- **Mode:** Light Mode saja pada MVP (jangan tambahkan dark mode toggle kecuali diminta).
- **Hierarki:** Dibangun lewat kontras ukuran font, berat tipografi, ruang kosong yang lega, garis border tipis 1px, dan aksen **ungu solid** secara disiplin hanya pada elemen aksi serta fokus utama.
- **Proporsi Warna:** Minimal 85–90% layar tetap netral (putih/Slate) agar warna ungu primary tetap tajam sebagai penuntun perhatian dan tidak membuat mata lelah.
- **Bahasa & Format:** 100% Bahasa Indonesia yang ringkas dan profesional. Semua nominal menggunakan format Rupiah (`Rp 1.500.000`), tanggal dalam format Indonesia (`29 Des 2026`), dan zona waktu `Asia/Jakarta` (WIB).

## 2. Palet Warna (Tailwind v4 Tokens)
Gunakan skala **Slate** dingin untuk struktur netral dan **Violet/Purple solid** sebagai warna brand/primary:

### Neutral Surfaces & Text
- **Canvas / Page Background:** `#F8FAFC` (`slate-50`)
- **Surface / Card / Sidebar / Modal:** `#FFFFFF` (`white`)
- **Subtle Fill (Table Header / Hover / Pill):** `#F1F5F9` (`slate-100`)
- **Hairline Border Default:** `#E2E8F0` (`slate-200`)
- **Border Strong:** `#CBD5E1` (`slate-300`)
- **Primary Text:** `#0F172A` (`slate-900`)
- **Secondary Text / Labels:** `#475569` (`slate-600`)
- **Muted Text / Hints:** `#64748B` (`slate-500`)

### Primary Brand (Ungu Solid)
- **Primary Default (`--primary`):** `#6D28D9` (`violet-700`) — tombol aksi utama, indikator tab aktif, checkbox/switch aktif, link utama, seri utama grafik.
- **Primary Hover / Active:** `#5B21B6` (`violet-800`) — state hover/pressed tombol utama.
- **Primary Foreground:** `#FFFFFF` (`white`) — teks dan ikon di atas tombol primary.
- **Primary Soft Tint:** `#F5F3FF` (`violet-50`) — latar tipis menu sidebar aktif, baris terpilih, atau highlight halus.
- **Primary Soft Border / Focus Ring:** `#DDD6FE` (`violet-200`) untuk border halus & `#6D28D9` (opacity ring 15–20%) untuk ring fokus input.
- **Primary Soft Text:** `#5B21B6` (`violet-800`) — teks menu sidebar aktif atau link di atas latar `#F5F3FF`.

### Warna Semantik Terukur (Hanya untuk Badge, Dot, dan Angka Status)
Dilarang mewarnai seluruh latar kartu dengan warna cerah. Gunakan latar lembut + border tipis + teks kontras tinggi:
- **Positif / Lunas / Active:** Text `#065F46`, BG `#ECFDF5`, Border `#A7F3D0`
- **Peringatan / Grace Period / Menunggu Verifikasi:** Text `#92400E`, BG `#FFFBEB`, Border `#FDE68A`
- **Kritis / Suspended / Overdue / Margin Negatif:** Text `#9F1239`, BG `#FFF1F2`, Border `#FECDD3`
- **Netral / Draft / Void / Info:** Text `#334155`, BG `#F1F5F9`, Border `#CBD5E1`
- **Aksi WhatsApp Halus:** Tombol outline Slate dengan teks/ikon kecil `#0F766E` (hindari tombol hijau neon raksasa).

### Pemakaian Warna Primary yang Diizinkan
- Tombol utama (`Simpan`, `Buat Tagihan`, `Konfirmasi Lunas`, `Masuk`, `Unggah Bukti`) — maksimal 1 tombol primary solid per area header/kartu agar hierarki tetap jelas.
- Item sidebar aktif (latar `#F5F3FF`, teks `#5B21B6`, opsional garis aksen kiri `2px` `#6D28D9`).
- Garis bawah tab aktif, fokus ring input/select, switch toggle ON, tautan teks (`Detail`, `Salin`), dan batang seri utama pada grafik.

## 3. Tipografi
- **UI & Headings:** `Inter` (`--font-inter`) via `next/font/google`.
- **Angka, Nominal Uang, Nomor Invoice & Tanggal Tabel:** `IBM Plex Mono` (`--font-ibm-plex-mono`) dengan kelas wajib `tabular-nums`.
- **Skala Tipografi:**
  - Judul Halaman: `20px` (`text-xl`), `font-semibold`, `tracking-tight`, `#0F172A`
  - Judul Section / Kartu: `14px` (`text-sm`), `font-semibold`, `#0F172A`
  - Angka KPI Utama: `24px–28px` (`text-2xl` / `text-[28px]`), `font-medium`, `IBM Plex Mono`, `tabular-nums`
  - Body / Isi Tabel: `13px–14px` (`text-[13px]` / `text-sm`), `#334155`
  - Header Kolom Tabel: `11px` (`text-[11px]`), `uppercase`, `tracking-wider`, `font-medium`, `#64748B`
  - Badge Status: `11px`–`12px`, `font-medium`, tanpa huruf besar semua yang kaku (gunakan *Title Case* seperti `Menunggu Verifikasi`, `Lunas`, `Aktif`, `Masa Tenggang`, `Ditangguhkan`).

## 4. Elevasi, Border, dan Radius
- **Flat Architecture:** Semua kartu, tabel, dan panel menggunakan `border border-slate-200` dan `shadow-none`.
- **Pengecualian Elevasi:** Hanya `popover`, `dropdown`, dan `dialog` yang boleh memakai `shadow-sm` tipis.
- **Border Radius:**
  - Tombol, Input, Select, dan Badge persegi: `6px` (`rounded-md`)
  - Kartu, Panel Tabel, dan Modal: `8px` (`rounded-lg`)
  - Status Dot / Avatar inisial kecil: `9999px` (`rounded-full`)

## 5. Layout & Kepadatan Informasi
- **Admin Shell:** Sidebar kiri tetap `240px` di desktop (`bg-white border-r border-slate-200`), kolaps menjadi drawer di mobile. Header atas tipis `56px` berisi breadcrumb/judul halaman di kiri dan aksi utama (maksimal 1 tombol primary ungu + 1 tombol outline) di kanan.
- **Client Portal Shell:** Top navbar minimalis `56px` tanpa sidebar kompleks, fokus langsung ke kartu status layanan, daftar tagihan, tombol unggah bukti transfer, dan unduh kuitansi PDF.
- **Lebar Konten:** `max-w-[1280px]` dengan padding `px-4 sm:px-6 lg:px-8` dan jarak vertikal antar-blok `gap-6`.
- **Tabel Keuangan:** Header sticky ringan (`bg-slate-50`), baris `py-3`, border bawah `border-slate-100`, rata kiri untuk teks, **rata kanan (`text-right`) untuk semua angka/nominal dan kolom aksi**. Pada mobile, sediakan scroll horizontal halus atau ringkasan kartu yang rapi tanpa overflow.
- **Empty & Loading State:** Setiap tabel wajib punya *skeleton loader* datar (Slate 100/200) dan *empty state* tenang dengan ikon outline 20px + 1 kalimat jelas + 1 tombol aksi.

## 6. Aturan Larangan Tegas (Anti-AI Slop Bans)
1. **Dilarang memakai gradient ungu** (maupun gradient biru/indigo/pelangi), *glassmorphism*, blur background dekoratif, atau efek neon/glow. Gunakan warna ungu **solid dan flat** saja.
2. **Dilarang membanjiri layar dengan ungu:** jangan jadikan ungu sebagai warna latar header besar, seluruh sidebar, atau background kartu KPI.
3. **Dilarang** memakai `shadow-md`, `shadow-lg`, atau `shadow-xl` pada kartu dashboard.
4. **Dilarang** menaruh ikon besar dalam kotak warna-warni di setiap kartu KPI. Jika butuh ikon, gunakan Lucide outline `16px` berwarna `#64748B` (atau `#6D28D9` hanya pada badge/logo teks kecil).
5. **Dilarang** menggunakan *hero banner* pemasaran, emoji sebagai ikon UI, atau ilustrasi kartun di dalam dashboard.
6. **Dilarang** mencampur status semantik (merah/kuning/hijau) dengan warna primary ungu—semua status pembayaran dan layanan tetap memakai palet semantiknya masing-masing agar tidak membingungkan.
7. **Dilarang** memotong label teks atau menampilkan placeholder kosong tanpa format yang tepat (gunakan `—` jika data opsional memang kosong).