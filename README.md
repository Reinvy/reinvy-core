# Reinvy Core

Gunakan Node 24, PostgreSQL 16 dan Redis 7. Core hanya untuk jaringan internal. Branch ini mengubah format kredensial dan cakupan sesi. Perbarui SDK serta semua adapter bersamaan.

## Demo lokal

Tempatkan repo Gateway sejajar dengan Core dengan nama reinvy-gateway. Jalankan `docker compose up --build --wait` dari Core. Gateway lokal berada di http://127.0.0.1:3210. Demo menggunakan model simulasi yang mengulang masukan. Gunakan data sintetis. Tambahkan profil telegram atau discord hanya bila akan menghubungkan bot uji. Compose menggunakan kredensial lokal tetap dan hanya mengikat Gateway ke loopback.

## Pengembangan tanpa Compose

Salin .env.example ke .env, sesuaikan URL untuk database kosong dan Redis, jalankan npm ci, npx prisma generate, npx prisma migrate deploy lalu npm start. Endpoint /live memeriksa proses. /api/v1/health memeriksa dependensi. Gunakan SERVICE_KEYS dalam format api:key,telegram:key,discord:key. Satu kunci hanya berlaku di satu sumber. Untuk produksi pilih kunci acak unik minimal 32 karakter. Rotasi dengan menambahkan key kedua untuk sumber sama, migrasikan klien lalu cabut key lama.

Migrasi 0001 untuk database kosong. Untuk instalasi lama, cadangkan dan uji pemulihan terlebih dahulu, cocokkan skema lama dengan 0001, lalu baseline dengan prisma migrate resolve --applied 0001_initial hanya bila identik. 0002 menambahkan sesi, nomor urut, catatan, outbox dan tanda terima. Riwayat lama tanpa informasi ruang tetap di database dan tidak otomatis dibuka. 0003 menambahkan lease pengingat dan retry. Saat rollback hentikan penulisan dahulu dan pulihkan aplikasi yang kompatibel serta snapshot terverifikasi. Jangan menghapus tabel lama otomatis.

## Pengaturan

- PROVIDER memilih mock, openrouter, openai atau ollama. Mock ditolak pada NODE_ENV production. Set DEFAULT_MODEL sesuai provider. EXTRA_MODELS berupa daftar dipisah koma. FALLBACK_MODEL opsional harus diizinkan pada provider yang sama. Ollama menggunakan endpoint kompatibel OpenAI. Tidak ada perpindahan otomatis dari lokal ke cloud.
- WEB_SEARCH=enabled mengirim kueri eksplisit ke Wikipedia Indonesia. ENABLE_AUDIO=true memerlukan provider OpenAI. Audio tidak masuk statistik token chat. Harga model adalah estimasi. Tarif model yang tidak dikenal memakai perkiraan umum. Jangan gunakan laporan untuk penagihan.
- Event opsional menuju EVENT_WEBHOOK HTTPS yang dikonfigurasi operator. X-Reinvy-Signature adalah HMAC SHA256 heksadesimal dari X-Reinvy-Timestamp, titik, lalu byte JSON dengan EVENT_WEBHOOK_SECRET. Penerima harus memvalidasi waktu, tanda tangan dan ID unik. Setelah enam kegagalan event tetap di Outbox untuk inspeksi. Gunakan satu worker saat ini.
- Chat disimpan dalam transaksi bersama statistik. Kunci idempotensi disimpan sekitar 24 jam, reset menghapus tanda terima sesi. Konflik revisi mencegah penulisan setelah reset. Ringkasan otomatis setelah 60 pesan menggantikan 20 pesan terlama. Reset sesi terpisah dari penghapusan catatan dan dokumen.
- Dokumen berupa teks atau PDF dengan lapisan teks maksimal 2 MB, 40 halaman dan 100 ribu karakter. Pencarian mencocokkan kata, mengembalikan sampai 5 potongan dengan halaman. FAQ admin dibagikan dalam ruang yang sama. Ekstraksi menggunakan worker dengan batas heap, dua pekerjaan serentak dan tenggat 10 detik. Pasang batas sumber daya container sebelum menerima unggahan publik.

## Tes

npm test menjalankan unit test. Untuk integrasi gunakan database uji terpisah, provider mock dan variabel pada .github/workflows/verify.yml. Siapkan Core pada CORE_TEST_URL lalu jalankan RUN_INTEGRATION=1 npm test. Tes integrasi membuat data dan mengambil lease pengingat. Jangan arahkan ke produksi. Lihat ROADMAP.md untuk sasaran jangka panjang.

MONTHLY_TOKEN_LIMIT membatasi chat berdasarkan pemakaian token tercatat per pengguna dan sumber pada bulan UTC. Nilai nol menonaktifkannya. Ini batas lunak. Permintaan yang sudah berjalan dapat melewati batas. Media eksternal perlu anggaran tersendiri. Redis menghitung batas per menit lintas proses.
