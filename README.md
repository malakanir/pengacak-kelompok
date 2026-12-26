# Pengacak Kelompok

Situs statis untuk membagi daftar nama menjadi kelompok secara acak dan seimbang.
Dibangun dengan [Hugo](https://gohugo.io/) dan tema [Blowfish](https://blowfish.page/), lalu dideploy otomatis ke GitHub Pages.

**Situs live:** https://malakanir.github.io/pengacak-kelompok/

## Fitur

- Dua cara membagi: **jumlah kelompok** atau **anggota per kelompok**.
- Pengacakan memakai algoritma **Fisher-Yates (Knuth) shuffle**, lalu nama dibagi secara round-robin sehingga selisih ukuran kelompok paling banyak 1.
- Validasi masukan: daftar nama kosong, angka bukan bilangan bulat minimal 1, dan jumlah kelompok yang melebihi jumlah nama.
- Penghitung nama langsung, tombol **Isi contoh** dan **Bersihkan**, serta stepper angka dengan tombol − / +.
- Kartu hasil berwarna dengan lencana huruf dan inisial nama, animasi pembagian kartu yang menghormati `prefers-reduced-motion`, serta tombol **Salin hasil** ke papan klip.
- Antarmuka "kartu undian" yang responsif dengan mode terang/gelap, fokus keyboard yang jelas, dan tautan lewati ke konten utama.
- Semua proses berjalan di browser; tidak ada data yang dikirim ke server.

## Struktur proyek

```
.
├── .github/workflows/hugo.yml        # CI: build Hugo lalu deploy ke GitHub Pages
├── assets/css/custom.css             # Sistem desain & gaya komponen pengacak
├── config/_default/                  # Konfigurasi Hugo, bahasa (id), params, markup
├── content/_index.md                 # Judul & deskripsi halaman utama
├── layouts/
│   ├── _default/baseof.html          # Kerangka halaman: header, konten utama, footer
│   └── partials/
│       ├── extend-head.html          # Pemuatan font web (Bricolage Grotesque, Plus Jakarta Sans)
│       ├── header/basic.html         # Header: merek, tautan kode sumber, tombol tema
│       ├── footer.html               # Footer kustom
│       ├── pk-icon.html              # Kumpulan ikon SVG inline
│       └── home/page.html            # Markup hero dan aplikasi pengacak
├── static/js/pengacak.js             # Logika pengacakan dan interaksi UI
├── tests/pengacak.test.mjs           # Tes otomatis (node:test, tanpa dependensi)
└── themes/blowfish                   # Tema (git submodule)
```

## Menjalankan secara lokal

Prasyarat: [Hugo v0.169.0](https://github.com/gohugoio/hugo/releases/tag/v0.169.0) (atau versi lebih baru) dan Git.

```bash
git clone --recurse-submodules https://github.com/malakanir/pengacak-kelompok.git
cd pengacak-kelompok
hugo server -D
```

Buka http://localhost:1313/. Untuk build produksi:

```bash
hugo --gc --minify
```

Hasil build ada di folder `public/` (tidak di-commit, sudah masuk `.gitignore`).

## Menjalankan tes

Tes mencakup algoritma pengacakan/pembagian dan interaksi UI (validasi, stepper, isi contoh, bersihkan, salin hasil) dengan DOM tiruan. Tanpa dependensi eksternal, cukup Node.js:

```bash
node --test tests/
# atau
npm test
```

## Deploy ke GitHub Pages

Workflow `.github/workflows/hugo.yml` berjalan setiap ada push ke branch `main` (atau dipicu manual lewat tab **Actions**):

1. Checkout repositori beserta submodule tema.
2. Install Hugo extended `0.169.0`.
3. Build situs dengan `--baseURL` yang diambil dari output `actions/configure-pages`.
4. Upload artefak dan deploy ke GitHub Pages.

Pengaturan sekali jalan di repositori:

1. Buka **Settings → Pages**.
2. Pada **Build and deployment → Source**, pilih **GitHub Actions**.
3. Push ke `main`, lalu pantau prosesnya di tab **Actions**.

Setelah berhasil, situs tersedia di https://malakanir.github.io/pengacak-kelompok/.

> Jika URL atau nama repositori berubah, perbarui `baseURL` di `config/_default/hugo.toml` agar build lokal tetap sesuai.
