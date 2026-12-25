# Rencana pengembangan Reinvy AI Systems

**Status** — Usulan pelaksanaan untuk lima repo. Prioritas pengguna adalah asisten pribadi, komunitas, dan platform developer yang berkembang seimbang sejak rilis pertama. Setiap tahap menyediakan hasil yang dapat dicoba pada ketiga jalur. Nomor R0–R5 dipakai untuk koordinasi lintas repo dan melengkapi fase lokal di masing-masing plan.md.

## 1. Titik awal dan bukti

Peninjauan statis pada branch `development`. Kelima branch berada empat commit di depan `main` saat diperiksa. Isi `main` masih berupa aplikasi awal Express. Gunakan implementasi yang sudah ada. Cocokkan status di plan.md dengan pengujian sebelum mengubah status pekerjaan. Dokumen prd.md versi 2.0.0 dan versi paket 1.0.0 memiliki makna berbeda.

| Repo dan versi kode | Yang terlihat dalam kode | Pekerjaan yang perlu diverifikasi lebih dulu |
|---|---|---|
| [reinvy-core](https://github.com/Reinvy/reinvy-core/tree/8195fd793cbd54b4c33a1f0162a977b37b76d13f) | Orkestrasi chat, OpenRouter, fallback model, Prisma, Redis, ringkasan, biaya | Urutan rute, migrasi, isolasi konteks, penyimpanan pesan dan biaya |
| [reinvy-sdk](https://github.com/Reinvy/reinvy-sdk/tree/6fba7a8b35fa86f3809fc2f2c8060b79386e23aa) | ReinvyClient berbasis Axios untuk chat, memori, pengaturan, penggunaan dan kesehatan | Kontrak, tipe, timeout, instalasi dari paket mandiri |
| [reinvy-gateway](https://github.com/Reinvy/reinvy-gateway/tree/4659932fe63c7b857f13ace0fefcb234c52aa720) | REST Express, JWT demo, pembatasan permintaan, validasi | Impor konfigurasi, kredensial, pembatasan identitas dan versi URL |
| [reinvy-telegram](https://github.com/Reinvy/reinvy-telegram/tree/9b9994489dd526c1a6d6da4dc6fe1ce3bc0a976f) | Telegraf, polling, pesan teks dan perintah termasuk /usage | Respons grup, format panjang, konfirmasi penghapusan |
| [reinvy-discord](https://github.com/Reinvy/reinvy-discord/tree/53eaae3779d7a95ee0e6b07693b6527464992f94) | discord.js, DM, slash command chat, clear dan config | Perintah usage, batas respons, privasi balasan server |

Belum ada bukti dari pengujian runtime dalam tinjauan ini. Perbandingan branch tidak menunjukkan berkas tes aplikasi atau alur CI baru. SDK sudah memiliki skrip Jest. Jangan menganggap adanya skrip sebagai bukti tes berhasil.

### Keputusan arsitektur yang dipertahankan

```text
Web dan mobile → Gateway ─┐
Telegram → Telegraf ──────┼→ @reinvy/sdk → Core internal → Penyedia AI
Discord → discord.js ─────┘                     ├→ PostgreSQL / Prisma
                                               └→ Redis
```

- Core memiliki aturan AI, otorisasi data, kuota, penyimpanan, pemrosesan dokumen dan pekerjaan terjadwal. Worker dapat berjalan sebagai proses terpisah dari repo Core. Hanya Core yang mengakses model, PostgreSQL dan Redis.
- SDK menyediakan klien internal untuk server. Simpan skema OpenAPI internal berversi di Core dan uji SDK terhadap skema tersebut. Browser dan aplikasi mobile menggunakan kontrak publik Gateway tanpa service key.
- Gateway memverifikasi identitas eksternal. Adapter bot mengambil identitas dari platform, memeriksa izin ruang, lalu mengubah respons agar sesuai batas platform. Core memeriksa kembali cakupan akses setiap permintaan.
- Pertahankan lima repo, Node.js dan JavaScript selama stabilisasi. Tambahkan deklarasi TypeScript ke SDK. Siapkan lingkungan lokal bersama melalui Compose di repo Core dan profil opsional untuk dua bot. Tidak diperlukan repo keenam untuk memulai.

## 2. Urutan rilis dan hasil untuk pengguna

| Rilis | Asisten pribadi | Komunitas Telegram dan Discord | Developer |
|---|---|---|---|
| R0 · Dasar yang bisa diuji | Chat dua giliran, pengaturan tersimpan, hapus riwayat | Chat atas perintah, DM terpisah dari grup dan thread | Instalasi SDK mandiri, autentikasi, contoh API dan tes integrasi |
| R1 · Percakapan lengkap | Banyak sesi, memori pilihan, jawaban panjang dan kontrol biaya | Pengaturan per ruang, izin admin, bantuan dan ringkasan percakapan yang diizinkan | Streaming, pembatalan, tipe, dokumentasi OpenAPI dan contoh klien |
| R2 · Pengetahuan | Tanya PDF, catatan dan URL dengan rujukan | FAQ bersama, koleksi privat, pengelolaan sumber oleh moderator | Unggah, indeks, pencarian, status pekerjaan dan penghapusan |
| R3 · Tindakan | Riset web, kalkulator, tugas dan pengingat berulang | Agenda, rangkuman terjadwal, usulan moderasi untuk ditinjau | Tool calling, pekerjaan asinkron, webhook bertanda tangan dan riwayat pengiriman |
| R4 · Media dan model | Gambar, OCR, transkripsi suara, pilihan model lokal atau cloud | Ringkasan media yang diizinkan, bahasa ruang, kuota per komunitas | Daftar kemampuan model, pemilihan provider, evaluasi kualitas dan biaya |
| R5 · Pengelolaan dan skala | Ekspor data, retensi, penautan akun pilihan | Ruang kerja terpisah, peran, audit dan batas penggunaan | Kunci per proyek, dashboard penggunaan, pemulihan, target layanan dan panduan integrasi |

### R0 — Paket pekerjaan pertama

| ID | Repo | Perubahan dan alasan | Bukti selesai |
|---|---|---|---|
| 01 | Semua | Bekukan versi yang diuji. Jalankan instalasi bersih, Prisma generate dan migrasi database kosong. Tambahkan konfigurasi contoh tanpa rahasia, provider simulasi dan CI. | Satu panduan membawa instalasi baru sampai chat simulasi tanpa token berbayar. |
| 02 | Core | Di app.js, pasang semua rute sebelum 404 dan penanganan error. Saat ini bin/www memanggil mountRoutes setelah 404 terdaftar. Pisahkan pemeriksaan proses hidup dan kesiapan dependensi. | Uji HTTP nyata untuk health, chat, memory, config, usage, kredensial salah, dan URL asing. Hanya URL asing yang menghasilkan 404 rute. |
| 03 | SDK, Gateway, kedua bot | Perbaiki impor konfigurasi di src/reinvyClient.js Gateway. Ganti ketergantungan file:../reinvy-sdk di build rilis dengan paket berversi. Uji tarball npm pack di CI sebelum memakai registry privat. | Ketiga konsumen bisa dibangun dalam konteks Docker terpisah tanpa folder saudara atau kredensial tertanam di image. |
| 04 | Gateway, Core | Ganti token demo dengan verifikasi API key terikat pada akun untuk integrasi server. Gunakan login OIDC untuk pengguna aplikasi sebelum distribusi web/mobile. Tetapkan identitas dan sumber di server. Batasi service key per adapter serta rotasi dan pencabutan kunci. | Kredensial tidak sah ditolak, identitas dari body tidak bisa mengganti pemilik, kunci satu adapter tidak dapat membaca sumber lain. |
| 05 | Core, SDK, semua antarmuka | Tambah ID percakapan stabil, ruang dan thread. Terapkan cakupan yang sama pada query, ringkasan, cache, penghapusan dan statistik. Saat ini usage memfilter ID pengguna saja. | Dua platform dengan ID numerik sama memperoleh statistik terpisah. DM, dua grup dan dua thread tidak saling mengambil konteks. |
| 06 | Core | Ganti penyimpanan penting lewat setImmediate dengan transaksi pesan dan penggunaan. Simpan tugas ringkasan dan event melalui outbox transaksional. Deduplikasi update platform dan request. | Pengiriman ulang menghasilkan satu pasangan pesan dan satu catatan penggunaan. Restart setelah sukses tidak menghilangkan riwayat. |
| 07 | Core, SDK, Gateway | Dokumentasikan kontrak aktual /api/v1 dan tetapkan pemetaan URL publik /v1 dari PRD. Samakan opsi model, bahasa, batas konteks, pagination, status error, request ID dan timeout. | Tes kontrak memeriksa keberhasilan, input buruk, tanpa izin, kuota habis, timeout dan penyedia tidak tersedia. |
| 08 | Telegram, Discord | Tambah /usage di Discord. Pertahankan /clear sebagai alias /reset. Tambahkan /help, konfirmasi hapus, jawaban privat untuk statistik dan pemisahan pesan panjang tanpa memotong blok kode. | Tes dengan event simulasi pada kedua bot, lalu uji manual di ruang privat staging. Bot tidak membalas percakapan umum tanpa pemicu. |
| 09 | Semua | Jalankan alur ujung ke ujung dari ketiga antarmuka, uji migrasi serta pemulihan, perbarui README dan plan.md dengan bukti. | Tiga demonstrasi R0 lulus. Versi Core, SDK, Gateway dan bot yang kompatibel tercatat. |

Urutan teknis yang disarankan adalah 01 → 02 dan 03 → 04 dan 05 → 06 dan 07 → 08 → 09. Siapkan contoh event dan tes antarmuka sejak 01. Tahan akses publik sampai autentikasi dan isolasi data lulus.

### Tiga demonstrasi wajib R0

1. **Pribadi.** Pengguna Telegram mengatur bahasa, mengirim fakta unik lewat DM dan menanyakannya lagi. Setelah konfirmasi reset, percakapan berikutnya tidak memuat fakta itu. Ulangi di Discord.
2. **Komunitas.** Pengguna yang sama memanggil bot di grup. Periksa isi konteks yang dikirim ke provider simulasi untuk membuktikan fakta pribadi tidak ikut terkirim. Admin mengatur pemicu grup tanpa mengubah preferensi DM.
3. **Developer.** Integrator mengambil token dengan kredensial uji, mengirim chat lewat Gateway, mengulang permintaan dengan kunci idempotensi yang sama, lalu membaca statistik. Hasil dan pemakaian tercatat satu kali.

## 3. Detail kemampuan lanjutan

### R1 — Percakapan dan kendali pengguna

- Core menyimpan daftar sesi, judul, status arsip, batas konteks berbasis token dan ringkasan bertahap yang mempertahankan keputusan lama. Pisahkan riwayat sesi dari fakta yang sengaja disimpan pengguna. Tawarkan mode sementara tanpa penyimpanan isi. Jelaskan kebijakan retensi provider.
- Pengguna bisa memilih sesi, membuka sesi baru, meninjau dan menghapus fakta, mengatur bahasa, gaya, panjang respons dan model yang diizinkan. Sediakan /new, /sessions, /memory, /forget, /stop serta tombol ulangi untuk kedua bot. Pengulangan yang disengaja memiliki ID baru dan menampilkan dampak kuota.
- Admin memilih channel aktif, peran yang diizinkan, pemicu mention atau balasan, batas frekuensi dan bahasa. Konteks bersama hanya aktif setelah persetujuan ruang. Ringkas hanya pesan yang diizinkan sejak fitur diaktifkan.
- SDK mengekspor tipe request, respons dan error. Tambahkan stream berbasis SSE melalui Gateway dengan event awal, potongan teks, penggunaan, selesai dan gagal. Batasi frekuensi edit pesan bot. Pembatalan diteruskan ke provider jika didukung.
- **Uji lulus** ketika dua sesi dapat dilanjutkan secara terpisah, reset saat ringkasan berjalan tidak memunculkan data lama, pembatalan menghentikan pengiriman, serta seluruh teks dan blok kode panjang terbaca di dua platform.

### R2 — Tanya jawab berbasis dokumen

1. Terima PDF, TXT, Markdown dan URL HTTPS. Validasi jenis, ukuran, jumlah halaman dan tujuan jaringan. Tetapkan batas waktu dan kuota sebelum ekstraksi.
2. Simpan pemilik, izin koleksi, versi, status dan checksum. Gunakan penyimpanan objek privat. Mulai dengan pencarian PostgreSQL dan bandingkan dengan pencarian gabungan teks serta embedding melalui pgvector pada kumpulan uji berbahasa Indonesia.
3. Potong teks per bagian dengan metadata halaman, judul dan sumber. Periksa izin sebelum pengambilan konteks. Perlakukan isi dokumen sebagai data tanpa hak menjalankan tindakan.
4. Tampilkan kutipan yang bisa diperiksa. Jika bukti kurang, nyatakan keterbatasannya. Sediakan /ask, /sources, tombol laporkan jawaban dan status indeks. Moderator dapat memperbarui FAQ tanpa membuka dokumen pribadi.
5. API dan SDK mendukung unggah, daftar koleksi, status indeks, pencarian dan penghapusan. Bersihkan file asli, potongan, embedding dan cache sesuai kebijakan penghapusan.

**Uji lulus** pada set awal 50 pertanyaan yang memiliki jawaban rujukan, pertanyaan tanpa jawaban dan percobaan akses lintas koleksi. Target usulan minimal 90% rujukan benar pada pertanyaan yang dapat dijawab, nol akses tanpa izin, dan dokumen yang dicabut langsung hilang dari hasil.

### R3 — Alat, pengingat dan otomasi

- Mulai dengan kalkulator terbatas, pencarian web bersumber, konversi zona waktu dan daftar tugas. Daftarkan skema input, izin, waktu maksimum, biaya, ukuran hasil dan jumlah panggilan tiap alat.
- Untuk pengingat, simpan zona waktu IANA, pengulangan, penerima, jadwal berikutnya dan kebijakan ketika layanan terlambat. Dukung /remind, /tasks, tunda, jeda dan batal. Tampilkan waktu lokal sebelum menyimpan.
- Untuk komunitas, buat agenda dan rangkuman mingguan dari ruang yang diizinkan. Kirim saran moderasi ke antrean peninjauan admin. Tindakan terhadap anggota memerlukan keputusan moderator.
- Tampilkan pratinjau dan minta persetujuan sebelum mengirim ke pihak lain atau mengubah data eksternal. Kaitkan persetujuan dengan tindakan, tujuan, batas waktu dan pengguna yang tepat. Sediakan log hasil dan tombol pencabutan.
- Webhook developer membawa ID event, waktu dan versi. Gunakan verifikasi tanda tangan standar, deduplikasi, percobaan ulang terbatas serta antrean untuk kegagalan permanen. Lindungi tujuan webhook dari akses jaringan internal.

**Uji lulus** ketika restart worker tidak menggandakan notifikasi, perubahan zona waktu dapat diprediksi, pembatalan efektif, dan izin yang dicabut diperiksa lagi saat pekerjaan dijalankan.

### R4 — Multimodal dan pemilihan model

- Implementasikan provider OpenAI native yang masih berupa placeholder, kemudian Ollama untuk opsi lokal. Pertahankan OpenRouter. Katalog model mencatat kemampuan, ukuran konteks, harga, lokasi pemrosesan dan versi tarif.
- Dukung gambar, OCR, transkripsi pesan suara dan balasan audio opsional. Terapkan batas ukuran dan durasi, pembersihan media sementara, persetujuan pemrosesan serta alternatif teks.
- Sediakan pilihan hemat, cepat, berkualitas dan lokal. Batasi fallback pada provider yang disetujui. Jika mode lokal gagal, sampaikan kegagalan dan pertahankan data tetap lokal.
- Bandingkan model pada set uji Indonesia dan Inggris untuk akurasi, waktu respons, biaya, kutipan dan konsistensi instruksi. Uji A/B dengan data sintetis dahulu.

**Uji lulus** ketika input yang tidak didukung mendapat penjelasan, kuota berlaku untuk media, dan simulasi kegagalan provider lokal menghasilkan nol pengiriman ke cloud.

### R5 — Operasi, privasi dan skala

- Sediakan ruang kerja, peran pemilik, admin, moderator, anggota dan integrator. Pisahkan kunci API per proyek, cakupan izin, kuota, audit perubahan dan laporan biaya per model. Mulai dari endpoint admin di Gateway sebelum menentukan lokasi kode dashboard.
- Penautan akun Telegram dan Discord memerlukan bukti kontrol pada kedua akun. Pengguna memilih data pribadi yang akan dibagikan. Riwayat grup tetap terpisah. Sediakan putus tautan, ekspor dan permintaan penghapusan beserta status.
- Gunakan metrik latensi, kesalahan per layanan, token, biaya, panjang antrean, pekerjaan gagal, duplikasi dan kesehatan provider sejak R0. Redaksi isi pesan, kredensial dan identitas sensitif di log. Tampilkan detail operasional hanya untuk administrator yang berwenang.
- Ukur kebutuhan replikasi, sharding Discord dan worker tambahan melalui uji beban. Sediakan backup terenkripsi, latihan restore terisolasi, prosedur rotasi rahasia, penanganan gangguan dan rollback aplikasi.

**Uji lulus** ketika akses antarproyek selalu ditolak dalam matriks izin, pencabutan akses berlaku pada pekerjaan tertunda, dan tim dapat memulihkan staging dari cadangan dengan hasil terukur.

## 4. Kontrak data dan kompatibilitas

| Area | Usulan aturan |
|---|---|
| Identitas | Gunakan ID internal stabil untuk akun. Kaitkan identitas eksternal dengan pasangan platform dan ID platform. Rotasi API key mempertahankan pemilik. |
| Konteks | Simpan ruang, channel, thread, sesi dan pemilik. Default percakapan pribadi per pengguna dalam ruang. Periksa keanggotaan untuk sesi bersama. ID request berbeda dari ID sesi. |
| Data lama | Tambahkan kolom secara bertahap. Jika riwayat lama tidak bisa dibedakan antara grup dan DM, isolasi sebagai arsip tanpa memasukkannya otomatis ke sesi baru. Rekonsiliasi jumlah baris sebelum dan sesudah migrasi. |
| Penghapusan | Bedakan reset sesi, hapus fakta, hapus sumber dan hapus akun. Cegah worker lama menulis ulang data yang sudah dihapus melalui versi sesi. Dokumentasikan masa simpan backup dan statistik agregat. |
| Biaya | Catat chat, ringkasan, embedding, media dan alat secara terpisah. Gunakan desimal, periode waktu yang jelas serta status estimasi jika harga belum diketahui. Terapkan batas sebelum panggilan berbayar dan rekonsiliasi sesudahnya. |
| Keandalan | Batasi pengulangan sesuai operasi dan tenggat total. Hindari pengulangan otomatis pada hasil provider yang belum pasti. Simpan status permintaan dan kembalikan hasil yang sudah tersedia untuk ID sama. |
| Versi | Uji konsumen saat ini dan sebelumnya. Pertahankan alias rute yang aman selama migrasi. Nonaktifkan penerbitan token demo. Dokumentasikan perubahan wajib dan jadwal penghentian. |

## 5. Cara merilis dan mengukur kemajuan

**Setiap perubahan fitur** mencakup contoh penggunaan, skema, implementasi Core, SDK, pemetaan Gateway dan kedua bot jika relevan, telemetri, tes sukses dan gagal, serta cara menonaktifkannya. Catat perbedaan yang memang diperlukan tiap platform.

1. Buat cabang fitur dari development tiap repo terkait. Kaitkan PR dengan ID pekerjaan serta versi kontrak. Perbarui status lokal menjadi direncanakan, dikerjakan, teruji atau dirilis berdasarkan bukti.
2. Jalankan lint, tes unit, tes integrasi PostgreSQL dan Redis sementara, pengujian kontrak SDK, simulasi event bot, pemeriksaan dependency, build Docker dan tes ujung ke ujung. Pisahkan pengujian berbayar dengan anggaran terbatas.
3. Lakukan migrasi aditif, rilis Core yang kompatibel, uji paket SDK kandidat, lalu perbarui Gateway dan kedua bot. Aktifkan fitur hanya di staging sampai ketiga demonstrasi lulus.
4. Rilis terbatas, pantau biaya dan error, lalu perluas. Jika gagal, matikan fitur, pulihkan versi konsumen yang kompatibel dan pertahankan data baru. Tunda penghapusan kolom lama sampai pemulihan teruji.
5. Catat kombinasi versi, ringkasan perubahan, bukti pengujian dan panduan pemulihan sebelum promosi ke main. Publikasi paket, penyedia berbayar dan deployment produksi merupakan pekerjaan tersendiri.

### Sasaran awal yang perlu dikalibrasi

| Indikator | Cara membuktikan |
|---|---|
| Privasi | Nol kebocoran di seluruh kasus lintas akun, platform, ruang, thread, koleksi dan proyek. Periksa konteks model serta respons. |
| Konsistensi | Nol duplikasi pesan atau catatan biaya pada pengujian pengiriman ulang. Rekonsiliasi biaya provider yang belum pasti. |
| Kinerja | Ukur p50 dan p95 waktu ke token pertama, durasi total dan waktu internal terpisah dari provider. Tetapkan target produksi setelah baseline staging. |
| Pengalaman | Uji semua perintah bersama di kedua bot, jawaban panjang, pesan kosong, pembatalan, bahasa Indonesia dan Inggris, serta pemulihan setelah timeout. |
| Operasi | Ukur waktu pemulihan dan kehilangan data saat restore. Tetapkan target pemulihan sebelum menerima data produksi. |

**Keputusan yang masih terbuka** meliputi batas pengeluaran AI, lokasi penyimpanan, durasi retensi, provider identitas, registry privat dan kapasitas produksi. Selama belum ditetapkan, gunakan data sintetis, layanan simulasi, paket SDK lokal hasil build dan akses staging terbatas.
