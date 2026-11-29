# Catatan integrasi dan keamanan WARUNG OTP

## Yang diperbaiki

1. `account.js` sekarang benar-benar menulis ke `database/accounts.json`, bukan `account.json` di root yang tidak sesuai dengan struktur ZIP. Password baru memakai bcrypt; hash SHA-256 lama tetap dapat diverifikasi dan ditingkatkan menjadi bcrypt saat login berhasil.
2. Form order dan deposit di `index.html` tidak lagi disabled. `app.js` mengambil layanan/negara/harga dari backend, membuat order, mengecek OTP, membuat QRIS, dan mengecek status pembayaran.
3. `server.js` menjadi backend Node/Express utama. API key AscnOTP tidak pernah dikirim ke browser.
4. Data transaksi disimpan di `database/transactions.json`, dipisah per user.
5. Deposit dikreditkan ke saldo lokal hanya ketika provider mengonfirmasi `success`. ID deposit juga disimpan dalam daftar idempotensi pada akun untuk mencegah kredit ganda jika proses berhenti di tengah.
6. Telegram mengirim pesan ke channel untuk deposit pending, deposit sukses, dan order sukses. Notifikasi member baru dikirim ke chat owner jika `OWNER_TELEGRAM_ID` disediakan.
7. Webhook memakai raw request body, timestamp 5 menit, dan verifikasi HMAC SHA-256 sesuai dokumen AscnOTP.

## Penting sebelum deploy

- Isi `.env` berdasarkan `.env.example` di dashboard hosting, bukan di frontend.
- Gunakan hosting Node.js 20+ dengan persistent storage untuk folder `database`.
- `wrangler.toml` dan `worker.js` lama bukan target deployment backend Express. Cloudflare Worker static-assets tidak bisa menjalankan server Express ini.
- Pastikan URL webhook AscnOTP diarahkan ke `https://DOMAIN-BACKEND/webhook/ascnotp` dan secret yang disetel sama dengan `ASCNOOTP_WEBHOOK_SECRET`.
- Bot Telegram harus admin channel.
- Jangan gunakan file JSON untuk beberapa instance server/multi-instance; gunakan database transaksional jika skalanya bertambah.
- Jangan menyimpan API key, JWT secret, token Telegram, atau password dalam repository.

## Batasan yang belum bisa diverifikasi dari source saja

API key dan akun provider tidak disertakan, jadi request live, QRIS nyata, status transaksi nyata, dan pengiriman Telegram belum dapat diuji. Setelah konfigurasi rahasia dipasang, lakukan uji coba sebelum produksi.
