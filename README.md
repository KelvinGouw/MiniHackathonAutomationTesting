# Mini Hackathon Automation Testing

Dua bot untuk Windows 10/11. Gunakan Node.js 22 atau 24, Google Chrome, Windows PowerShell 5.1 dan OCR bahasa Inggris bawaan Windows. Tidak perlu membuka Excel atau memasang Python. Semua OCR dilakukan secara lokal.

## Menjalankan demo

Buka terminal di folder proyek. Untuk instalasi baru dengan internet, jalankan `npm.cmd ci`. Jika dependensi sudah tersedia, langsung jalankan salah satu perintah berikut.

```powershell
npm.cmd run form
npm.cmd run ocr
```

Bot form mengunduh berkas sebelum timer dimulai. Jika unduhan tidak berjalan, klik **Download Excel Spreadsheet** di [Automation Challenge](https://www.theautomationchallenge.com/) lalu gunakan berkas asli tanpa menyimpan ulang di Excel.

```powershell
node bot.js form "$env:USERPROFILE\Downloads\challenge.xlsx"
```

Biarkan tab aktif. Bila diminta, login atau selesaikan verifikasi di jendela Chrome milik bot. Bot menunggu form siap hingga tiga menit per baris. Bila login mengembalikan halaman ke kondisi awal dan timer belum berjalan, tekan Start. Jangan mengisi kolom data secara manual. Untuk memakai Edge, jalankan `$env:BROWSER_CHANNEL = 'msedge'` sebelum menjalankan bot.

Setiap percobaan memiliki folder baru di `output`. Buka `result.png` dan pastikan hasil resmi beserta waktu terlihat. Jika ada masalah, periksa `diagnostic.png` dan `page.txt`. Tangkapan diagnostik dan hasil simulasi tidak berlaku sebagai bukti skor. Pesan ERR_NETWORK_ACCESS_DENIED berarti browser yang dijalankan dari terminal tidak mendapat akses ke situs. Jalankan di terminal dengan akses internet yang diizinkan.

## Cara kerja untuk demo

- **Form** — `excel.ps1` membuka arsip XLSX dan memetakan referensi teks dari sheet pertama. `data.js` memasangkan tujuh header dengan label situs. `form.js` membaca label di setiap ronde, mengisi input dengan setter browser, mengirim event perubahan, memeriksa nilai, lalu menekan Submit. Bot menunggu kolom kosong sebelum pindah ke baris berikutnya.
- **[OCR](https://rpachallengeocr.azurewebsites.net/)** — `invoices.js` membaca tabel setelah Start, mengikuti Next, memvalidasi urutan, dan mengunduh gambar secara paralel. Bot memilih tanggal jatuh tempo sampai hari ini menurut tanggal lokal PC. `ocr.ps1` membaca gambar terpilih dengan Windows OCR. Jika validasi gagal, bot mencoba ukuran gambar lain.
- **CSV** — `data.js` mengenali dua penerbit dari teks OCR pada dua desain contoh. Nomor diambil setelah tanda #. Tanggal dinormalisasi ke DD-MM-YYYY. Tiga nominal terakhir diperiksa sebagai subtotal, pajak, dan total dalam satuan sen. Bot menghentikan unggahan bila kolom tidak terbaca atau penjumlahan tidak cocok. Periksa `ocr-*.json`, gambar, dan `result.csv` bila hasil ditolak. Validasi tidak menjamin bebas salah baca.

## Pengujian

Jalankan `npm.cmd test`. Untuk pengujian lengkap, simpan empat berkas resmi di folder Downloads pengguna Windows dengan nama `challenge.xlsx`, [example.csv](https://rpachallengeocr.azurewebsites.net/invoices/example.csv), [sample1.jpg](https://rpachallengeocr.azurewebsites.net/invoices/sample1.jpg), dan [sample2.jpg](https://rpachallengeocr.azurewebsites.net/invoices/sample2.jpg).

Tes memakai Chrome dengan form dan tabel simulasi. Skenario yang memerlukan berkas yang tidak tersedia akan ditandai DILEWATI. Periksa jumlah tes yang lulus dan dilewati. Data pada gambar invoice dan CSV contoh memang berbeda, sehingga format CSV dan ekstraksi diuji terpisah.

Buka laporan terbaru setelah tes selesai.

```powershell
Invoke-Item .\output\laporan.html
```

Di bagian Data formulir, cari nama perusahaan atau EIN dan buka baris untuk membandingkan nilai dari Excel dengan nilai yang diterima saat Submit. Pilih **Hanya yang berbeda** untuk melihat selisih. Bagian Invoice dan CSV menampilkan keputusan jatuh tempo, nilai dari setiap gambar, dan isi berkas yang diterima form lokal.

Setiap eksekusi menyimpan arsip di `output/tests/<waktu-UTC>/`. Saat semua tes berjalan, folder ini berisi laporan HTML mandiri, data `hasil.json`, tangkapan layar laporan `ringkasan.png`, `form.png`, `invoice.png`, data OCR, dan `result.csv`. Durasi skenario mencakup persiapan dan pemeriksaan. Durasi pengisian hanya mengukur pengoperasian form. Durasi total di laporan berhenti sebelum pembuatan HTML dan screenshot.
