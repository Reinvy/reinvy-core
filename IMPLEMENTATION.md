# Cakupan implementasi awal

Dokumen ini melengkapi ROADMAP.md. Tahap berikutnya tetap terbuka sampai semua syarat penerimaan terpenuhi.

| Tahap | Tersedia pada branch fitur | Masih terbuka |
|---|---|---|
| R0 | Auth service per sumber dan JWT terikat API key, migrasi, transaksi chat, deduplikasi, rate limit Redis, paket SDK, CI dan Compose | Login pengguna OIDC, verifikasi staging dan pengujian provider nyata |
| R1 | Sesi bernama, pengguna per ruang, catatan pilihan, chat sementara, kuota lunak, SSE dengan pembatalan klien, pesan panjang | Pengarsipan, /stop bot, pengaturan pemicu komunitas, ringkasan grup dengan persetujuan |
| R2 | PDF teks, dokumen, potongan halaman, pencarian kata dan FAQ admin | Penyimpanan objek privat, embedding, indeks asinkron, impor URL, evaluasi kualitas rujukan |
| R3 | Kalkulator, tugas, pengingat harian/mingguan, Wikipedia Indonesia opsional, event Redis dan webhook operator | Calendar, fungsi eksternal dengan persetujuan, antrean moderasi, jeda dan tunda pengingat, pemantauan webhook per proyek |
| R4 | OpenRouter, OpenAI, Ollama, input gambar dan OCR berbasis model, API suara OpenAI dengan opt-in | Uji berbayar dan perangkat lokal, perbandingan model, penghitungan tarif media |
| R5 | Dashboard pemakaian per akun API, ekspor per ruang, kuota, pencabutan key via konfigurasi, pemulihan PostgreSQL lokal | Organisasi multi-tenant, panel admin kunci, audit, penautan akun, retensi, backup terjadwal dan uji beban |

## Cara mengulang tes

Jalankan npm ci di setiap repo menggunakan Node 24. Sediakan database dan Redis khusus uji. Set DATABASE_URL, REDIS_URL dan REINVY_TEST_ONLY=yes lalu jalankan bash scripts/verify-local.sh dari Core. Skrip menjalankan migrasi dan Core mock, lalu tes HTTP serta event bot simulasi. Gunakan data sintetis. Skrip menghentikan proses Core ketika selesai.

## Batas operasional

- Satu deployment Core dan satu operator webhook. Proses lain dapat mengulang pengiriman setelah crash. Deduplikasi berdasarkan ID event di penerima.
- Tidak ada penyimpanan kunci API eksternal di browser. Dashboard menerima token akses sementara. Gunakan reverse proxy dengan TLS dan batas body.
- Perintah bot diuji lewat event simulasi, termasuk panggilan SDK ke API sebenarnya dengan model mock. Uji platform dan model langsung belum dilakukan.
- PDF worker mempunyai batas waktu serta heap. Dokumen disimpan sebagai teks di PostgreSQL. Penghapusan dokumen menghilangkan sumber dari pencarian. Jawaban lama yang mengutip dokumen tetap berada dalam riwayat hingga reset.
- Estimasi biaya dan batas token saat ini untuk pemantauan. Batasi anggaran di provider sebelum produksi.
- PRD dan plan.md lama mempertahankan konteks rencana awal. README serta spesifikasi API menjelaskan antarmuka versi ini.
