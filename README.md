# KelolaHub

Sistem manajemen billing, maintenance infrastruktur (VPS & Domain), dan portal klien mandiri yang dibangun dengan Next.js App Router, Prisma ORM (PostgreSQL), Tailwind CSS v4, dan Auth.js v5.

## Fitur Utama MVP
- **Autentikasi Dual-Role (`ADMIN` & `CLIENT`)** tanpa registrasi publik, proteksi route via `src/proxy.ts` + server-side guard (`requireAdmin` / `requireClient`), serta paksa ganti sandi login pertama (`mustChangePassword`).
- **Manajemen Klien, Proyek & Status Layanan Manual:** CRUD klien & proyek, kontrol status `Aktif` / `Masa Tenggang` / `Ditangguhkan` dengan alasan wajib yang tercatat di `AuditLog`.
- **Inventaris Aset Infrastruktur:** Pencatatan VPS/Domain/Storage beserta modal pokok, alokasi biaya multi-proyek (`ProjectInfraLink`), pengingat perpanjangan ≤ 14 hari, dan referensi password manager (`credentialRef`, tanpa menyimpan password mentah).
- **Engine Invoice & Cron Harian Idempoten:** Nomor invoice atomik (`INV-YYYY-0001`), item berulang (VPS/Domain terpisah atau bundling) + add-on fitur baru, toggle PPN per invoice (default non-PKP), cetak A4 PDF (`/invoice/[id]/print`), dan cron `/api/cron/billing`.
- **Portal Klien & Verifikasi 1 Klik:** Unggah bukti transfer aman (validasi magic bytes + maks. 5 MB + storage privat di luar `/public`), verifikasi admin & **Konfirmasi Lunas (1 Klik)** yang memajukan siklus item berulang secara atomik.
- **Notifikasi Dual-Channel & Dashboard Profitabilitas:** Tautan WhatsApp siap kirim (`wa.me`), adapter email (`Resend` / `SMTP` / `console`), log notifikasi dengan kirim ulang, serta dashboard **Margin Bersih Riil (ex-PPN)** & grafik 6 bulan.

---

## Variabel Environment Production

Salin `.env.example` menjadi `.env` (lokal) atau atur di **Vercel Project Settings → Environment Variables**:

| Variabel | Wajib | Keterangan |
| --- | :---: | --- |
| `DATABASE_URL` | Ya | Connection string PostgreSQL (Neon / Supabase pooled connection). |
| `DIRECT_URL` | Opsional | Direct connection string jika menggunakan pooler untuk migrasi. |
| `APP_URL` | Ya | URL domain aplikasi production tanpa trailing slash (contoh: `https://billing.domainanda.com`). |
| `AUTH_SECRET` | Ya | Secret acak minimal 32 karakter (`npx auth secret` atau `openssl rand -base64 32`). |
| `CRON_SECRET` | Ya | Token rahasia untuk mengamankan endpoint `/api/cron/billing` (`Authorization: Bearer <CRON_SECRET>`). |
| `MAIL_PROVIDER` | Ya | `resend` \| `smtp` \| `console` (gunakan `resend` atau `smtp` di production). |
| `MAIL_FROM` | Ya* | Alamat pengirim email, contoh: `KelolaHub Billing <billing@domainanda.com>`. |
| `RESEND_API_KEY` | Jika `resend` | API key dari dashboard Resend. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | Jika `smtp` | Kredensial server SMTP. |
| `STORAGE_PROVIDER` | Ya | `supabase` \| `s3` \| `r2` \| `local` (**wajib cloud storage** di Vercel karena filesystem serverless tidak persisten). |
| `STORAGE_BUCKET` | Jika cloud | Nama private bucket bukti transfer. |
| `STORAGE_ENDPOINT` | Jika cloud | Endpoint S3/R2 atau Project URL Supabase (`https://<ref>.supabase.co`). |
| `STORAGE_REGION` | Jika S3/R2 | Region bucket (`auto` untuk Cloudflare R2). |
| `STORAGE_ACCESS_KEY_ID` | Jika S3/R2 | Access Key ID S3/R2. |
| `STORAGE_SECRET_ACCESS_KEY` | Jika cloud | Secret Access Key (S3/R2) atau `service_role` key (Supabase Storage). |

---

## Langkah Deploy ke Production (Vercel + Neon/Supabase)

### 1. Migrasi Database Production
Pastikan `DATABASE_URL` mengarah ke database PostgreSQL production, lalu jalankan:
```bash
npx prisma migrate deploy
```

### 2. Seed Akun Admin & Data Awal Pertama Kali
Atur kredensial admin awal lewat environment variable agar tidak menggunakan password default dev, lalu jalankan:
```bash
SEED_ADMIN_EMAIL="admin@domainanda.com" SEED_ADMIN_PASSWORD="GantiPasswordKuat123!" npx prisma db seed
```
*(Script `prisma/seed.ts` bersifat idempoten dan aman dijalankan ulang.)*

### 3. Build & Deploy Vercel
- `package.json` sudah dikonfigurasi dengan `"build": "prisma generate && next build"` dan `"postinstall": "prisma generate"`.
- `vercel.json` sudah menjadwalkan Vercel Cron harian ke `/api/cron/billing` pada `0 1 * * *` (`01:00 UTC` / `08:00 WIB`). Pastikan `CRON_SECRET` sudah diset di Vercel Environment Variables.

### 4. Mengubah Nama Usaha, Rekening Bank & Kebijakan Pajak
1. Masuk ke `/login` menggunakan akun `ADMIN`.
2. Buka menu **Pengaturan** (`/admin/pengaturan`).
3. Perbarui Nama Usaha, Email Billing, WhatsApp Admin, Detail Rekening Bank Transfer Manual, Status PKP / Tarif PPN Default, Masa Tenggang Default, dan Prefix Invoice, lalu klik **Simpan Pengaturan**.

---

## Checklist Pengujian Pasca-Deploy
- [ ] Login `ADMIN` berhasil masuk ke `/admin` dan melihat metrik profitabilitas.
- [ ] Akses `/admin` dari akun `CLIENT` otomatis dialihkan ke `/portal`, dan `/api/admin/**` mengembalikan `403`.
- [ ] Akun `CLIENT` baru yang dibuat admin dipaksa mengganti kata sandi di `/ganti-password` saat login pertama.
- [ ] Akun `CLIENT` A tidak dapat membuka `/portal/tagihan/[id]`, `/invoice/[id]/print`, maupun `/api/payments/proof/[proofId]` milik `CLIENT` B (`403`/`404`).
- [ ] Upload bukti transfer > 5 MB atau file bukan JPG/PNG/PDF ditolak server.
- [ ] Klik **Konfirmasi Lunas (1 Klik)** menandai invoice `PAID`, memajukan `nextBillingDate` item berulang saja, dan tercatat di `/admin/audit`.
- [ ] Pemanggilan `GET /api/cron/billing` tanpa header `Authorization: Bearer <CRON_SECRET>` mengembalikan `401`; pemanggilan 2x berturut-turut dengan token valid tidak membuat invoice duplikat.
