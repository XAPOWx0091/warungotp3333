# WARUNG OTP — AscnOTP integration

Source ini menggunakan **Node.js + Express**. `worker.js`/`wrangler.toml` versi lama tidak dipakai untuk backend transaksi ini: Cloudflare Worker static-assets tidak menjalankan Express. Deploy aplikasi ini ke hosting Node.js (mis. Railway, Render, VPS) dan arahkan domain melalui DNS Cloudflare ke hosting tersebut.

## Fitur yang disambungkan

- Registrasi/login; akun disimpan di `database/accounts.json` dan password di-hash dengan bcrypt.
- Daftar layanan dan negara AscnOTP (endpoint publik menurut dokumentasi).
- Order nomor, cek status/OTP, dan pembatalan.
- Buat tagihan QRIS, tampilkan QR, cek status, batalkan deposit.
- Saldo lokal user dikredit setelah status deposit `success`; pencatatan ID deposit pada akun mencegah kredit ganda.
- Riwayat order/deposit per user.
- Notifikasi Telegram untuk member baru (chat owner), tagihan deposit, deposit sukses, dan order sukses.
- Webhook AscnOTP dengan verifikasi HMAC signature untuk `deposit.success` dan `otp.received`.

## Menjalankan

1. Gunakan Node.js 20 atau lebih baru.
2. Salin `.env.example` menjadi `.env`.
3. Isi seluruh secret di `.env` (lihat bagian konfigurasi).
4. Jalankan `npm install` lalu `npm start`.
5. Buka `http://localhost:3071`.

## Environment variables

- `JWT_SECRET`: wajib, string acak minimal 32 karakter.
- `ASCNOOTP_API_KEY`: API key dari AscnOTP, disimpan hanya di server.
- `ASCNOOTP_BASE_URL`: default `https://ascnotp.com`.
- `ASCNOOTP_WEBHOOK_SECRET`: secret webhook dari Profil → Developer AscnOTP.
- `MIN_DEPOSIT`: default Rp2.000.
- `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHANNEL_ID`, `OWNER_TELEGRAM_ID`, `WEBSITE_URL`.
- `ENABLE_DEPOSIT_PENDING_NOTIFY`, `ENABLE_DEPOSIT_SUCCESS_NOTIFY`, `ENABLE_ORDER_SUCCESS_NOTIFY`.
- `ALLOWED_ORIGINS`: daftar origin dipisahkan koma.

Tambahkan bot ke channel Telegram dan jadikan admin dengan izin mengirim pesan. `TELEGRAM_CHANNEL_ID` dapat berupa `@username_channel` atau ID channel `-100...`. Untuk notifikasi member baru, bot juga perlu `OWNER_TELEGRAM_ID` dan owner harus pernah menekan Start pada bot.

## Data dan penyimpanan

- Akun: `database/accounts.json`.
- Order/deposit: `database/transactions.json` (dibuat otomatis).
- Pastikan folder `database` berada di persistent volume hosting dan lakukan backup rutin. Penyimpanan file JSON cocok untuk instalasi kecil/single instance; jangan jalankan beberapa instance server berbagi file JSON yang sama. Untuk trafik produksi/multi-instance, pindahkan penyimpanan ke database transaksional.
- Jangan commit `.env`, API key, token Telegram, atau file database ke repository publik.

## AscnOTP endpoints yang digunakan

Berdasarkan dokumentasi AscnOTP di paket yang diberikan:

- `GET /api/otp/services` (publik)
- `GET /api/otp/countries?serviceId=...` (publik)
- `POST /api/otp/order`
- `GET /api/otp/status/:orderId`
- `POST /api/otp/cancel/:orderId`
- `POST /api/deposit/create`
- `GET /api/deposit/status/:depositId`
- `POST /api/deposit/cancel/:depositId`

Pembatalan order tunduk pada aturan provider, termasuk lock 3 menit yang disebutkan dalam dokumentasi. Status pembayaran hanya dikreditkan setelah endpoint status provider mengembalikan `success` atau webhook bertanda tangan yang valid diterima.

## Catatan pengujian

Syntax JavaScript telah diperiksa (`node --check`). Integrasi live belum dapat diuji tanpa API key AscnOTP, kredensial Telegram, webhook secret, dan hosting Node.js yang aktif. Lakukan transaksi uji nominal kecil terlebih dahulu sebelum membuka website untuk pengguna.
