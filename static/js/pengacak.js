// Fisher-Yates (Knuth) shuffle: setiap posisi ditukar dengan indeks acak di [0, i].
function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// Acak nama lalu bagi secara round-robin agar ukuran kelompok selisih paling banyak 1.
function bagiKelompok(nama, mode, n) {
  const daftar = shuffle(nama.slice());
  const jumlah = mode === "jumlah" ? n : Math.ceil(daftar.length / n);
  const kelompok = Array.from({ length: jumlah }, () => []);
  daftar.forEach((item, i) => kelompok[i % jumlah].push(item));
  return kelompok;
}

// Inisial untuk avatar kecil di kartu hasil (maksimal dua huruf).
function inisial(nama) {
  const kata = nama.trim().split(/\s+/).filter(Boolean);
  if (kata.length === 0) return "?";
  const huruf = (s) => Array.from(s)[0] || "";
  return (huruf(kata[0]) + (kata.length > 1 ? huruf(kata[1]) : "")).toUpperCase();
}

// Label huruf untuk lencana kelompok: A, B, ..., Z, lalu 27, 28, ...
function hurufKelompok(idx) {
  return idx < 26 ? String.fromCharCode(65 + idx) : String(idx + 1);
}

// Teks polos untuk tombol "Salin hasil".
function formatHasil(kelompok) {
  return kelompok
    .map((anggota, idx) => {
      const baris = anggota.map((nama) => "- " + nama).join("\n");
      return "Kelompok " + (idx + 1) + " (" + anggota.length + " orang)\n" + baris;
    })
    .join("\n\n");
}

async function salinTeks(teks) {
  if (typeof navigator !== "undefined" && navigator.clipboard && typeof window !== "undefined" && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(teks);
      return;
    } catch (e) {
      // Izin clipboard bisa ditolak; lanjut ke cara lama di bawah.
    }
  }
  const area = document.createElement("textarea");
  area.value = teks;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.top = "-1000px";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.select();
  let berhasil = false;
  try {
    berhasil = typeof document.execCommand === "function" && document.execCommand("copy");
  } catch (e) {
    berhasil = false;
  } finally {
    area.remove();
  }
  if (!berhasil) throw new Error("Gagal menyalin");
}

document.addEventListener("DOMContentLoaded", () => {
  const $ = (id) => document.getElementById(id);
  const form = $("pk-form");
  if (!form) return;

  const namaInput = $("pk-nama");
  const angkaInput = $("pk-n");
  const pesan = $("pk-pesan");
  const ringkas = $("pk-ringkas");
  const hasil = $("pk-hasil");
  const kosong = $("pk-kosong");
  const tombolSalin = $("pk-salin");
  const salinTeksEl = tombolSalin ? tombolSalin.querySelector(".pk-salin-teks") : null;
  const tombolKurang = $("pk-kurang");
  const tombolTambah = $("pk-tambah");
  const hitung = $("pk-hitung");
  const tombolContoh = $("pk-contoh");
  const tombolBersih = $("pk-bersih");

  const CONTOH = ["Andi", "Budi", "Citra", "Dewi", "Eka", "Fajar", "Gita", "Hana", "Irfan"].join("\n");
  let kelompokTerakhir = null;
  let timerSalin = null;

  const bacaNama = () => namaInput.value.split("\n").map((s) => s.trim()).filter(Boolean);

  const perbaruiHitung = () => {
    if (hitung) hitung.textContent = bacaNama().length + " nama";
  };

  const perbaruiLangkah = () => {
    if (!tombolKurang) return;
    const nilai = Number(angkaInput.value);
    tombolKurang.disabled = !(nilai > 1);
  };

  const resetSalin = () => {
    if (timerSalin) {
      clearTimeout(timerSalin);
      timerSalin = null;
    }
    if (!tombolSalin) return;
    tombolSalin.classList.remove("is-copied");
    if (salinTeksEl) salinTeksEl.textContent = "Salin hasil";
  };

  const kosongkanHasil = () => {
    kelompokTerakhir = null;
    hasil.textContent = "";
    ringkas.textContent = "";
    resetSalin();
    if (tombolSalin) tombolSalin.hidden = true;
    if (kosong) kosong.hidden = false;
  };

  const aturPesan = (teks, inputSalah) => {
    pesan.textContent = teks;
    namaInput.removeAttribute("aria-invalid");
    angkaInput.removeAttribute("aria-invalid");
    if (inputSalah === "nama") namaInput.setAttribute("aria-invalid", "true");
    if (inputSalah === "angka") angkaInput.setAttribute("aria-invalid", "true");
  };

  const buatKartu = (anggota, idx) => {
    const kartu = document.createElement("article");
    kartu.className = "pk-grup pk-tint";
    kartu.dataset.warna = String(idx % 6);
    if (kartu.style && typeof kartu.style.setProperty === "function") {
      kartu.style.setProperty("--i", String(idx));
    }

    const kepala = document.createElement("div");
    kepala.className = "pk-grup-head";

    const lencana = document.createElement("span");
    lencana.className = "pk-lencana";
    lencana.setAttribute("aria-hidden", "true");
    lencana.textContent = hurufKelompok(idx);

    const meta = document.createElement("div");
    meta.className = "pk-grup-meta";

    const judul = document.createElement("h3");
    judul.className = "pk-judul";
    judul.textContent = "Kelompok " + (idx + 1);

    const jumlah = document.createElement("span");
    jumlah.className = "pk-jumlah";
    jumlah.textContent = anggota.length + " orang";

    meta.append(judul, jumlah);
    kepala.append(lencana, meta);

    const daftar = document.createElement("ul");
    daftar.className = "pk-anggota";
    anggota.forEach((nama) => {
      const li = document.createElement("li");
      li.dataset.inisial = inisial(nama);
      li.textContent = nama;
      daftar.appendChild(li);
    });

    kartu.append(kepala, daftar);
    return kartu;
  };

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const nama = bacaNama();
    const mode = document.querySelector('input[name="pk-mode"]:checked').value;
    const n = Number(angkaInput.value);

    kosongkanHasil();

    if (nama.length === 0) {
      aturPesan("Belum ada nama. Tulis minimal satu nama, satu per baris.", "nama");
      namaInput.focus();
      return;
    }
    if (!Number.isInteger(n) || n < 1) {
      aturPesan("Angka harus bilangan bulat minimal 1.", "angka");
      angkaInput.focus();
      return;
    }
    if (mode === "jumlah" && n > nama.length) {
      aturPesan("Jumlah kelompok tidak boleh lebih dari jumlah nama (" + nama.length + "). Kurangi angka atau tambah nama.", "angka");
      angkaInput.focus();
      return;
    }

    aturPesan("");
    const kelompok = bagiKelompok(nama, mode, n);
    kelompokTerakhir = kelompok;
    ringkas.textContent = nama.length + " orang dibagi menjadi " + kelompok.length + " kelompok.";
    if (kosong) kosong.hidden = true;
    if (tombolSalin) tombolSalin.hidden = false;
    kelompok.forEach((anggota, idx) => hasil.appendChild(buatKartu(anggota, idx)));
  });

  namaInput.addEventListener("input", perbaruiHitung);

  if (tombolKurang) {
    tombolKurang.addEventListener("click", () => {
      const n = Number(angkaInput.value);
      const baru = Number.isFinite(n) && n > 1 ? Math.floor(n) - 1 : 1;
      angkaInput.value = String(Math.max(1, baru));
      perbaruiLangkah();
    });
  }

  if (tombolTambah) {
    tombolTambah.addEventListener("click", () => {
      const n = Number(angkaInput.value);
      const baru = Number.isFinite(n) && n >= 1 ? Math.floor(n) + 1 : 2;
      angkaInput.value = String(baru);
      perbaruiLangkah();
    });
  }

  angkaInput.addEventListener("input", perbaruiLangkah);

  if (tombolContoh) {
    tombolContoh.addEventListener("click", () => {
      namaInput.value = CONTOH;
      perbaruiHitung();
      aturPesan("");
      namaInput.focus();
    });
  }

  if (tombolBersih) {
    tombolBersih.addEventListener("click", () => {
      namaInput.value = "";
      perbaruiHitung();
      aturPesan("");
      kosongkanHasil();
      namaInput.focus();
    });
  }

  if (tombolSalin) {
    tombolSalin.addEventListener("click", async () => {
      if (!kelompokTerakhir) return;
      try {
        await salinTeks(formatHasil(kelompokTerakhir));
        resetSalin();
        tombolSalin.classList.add("is-copied");
        if (salinTeksEl) salinTeksEl.textContent = "Tersalin!";
        timerSalin = setTimeout(() => {
          tombolSalin.classList.remove("is-copied");
          if (salinTeksEl) salinTeksEl.textContent = "Salin hasil";
          timerSalin = null;
        }, 2000);
      } catch (e) {
        aturPesan("Hasil gagal disalin otomatis. Salin manual dari kartu kelompok.", null);
      }
    });
  }

  perbaruiHitung();
  perbaruiLangkah();
});
