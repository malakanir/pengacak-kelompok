import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import vm from "node:vm";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = readFileSync(join(root, "static", "js", "pengacak.js"), "utf8");

function buatElemen(tag) {
  const el = {
    tag,
    children: [],
    className: "",
    value: "",
    _text: "",
    listeners: {},
    append(...anak) {
      this.children.push(...anak);
    },
    appendChild(anak) {
      this.children.push(anak);
      return anak;
    },
    addEventListener(tipe, fn) {
      this.listeners[tipe] = fn;
    },
  };
  Object.defineProperty(el, "textContent", {
    get() {
      return this._text;
    },
    set(nilai) {
      this._text = String(nilai);
      if (nilai === "") this.children = [];
    },
  });
  return el;
}

// Muat pengacak.js ke konteks VM dengan DOM tiruan yang cukup untuk handler klik.
function muatDom() {
  const byId = new Map();
  for (const id of ["pk-nama", "pk-n", "pk-pesan", "pk-ringkas", "pk-acak", "pk-hasil"]) {
    byId.set(id, buatElemen("div"));
  }
  let mode = "jumlah";
  let siap = null;

  const document = {
    addEventListener(tipe, fn) {
      if (tipe === "DOMContentLoaded") siap = fn;
    },
    getElementById(id) {
      return byId.get(id) || null;
    },
    createElement(tag) {
      return buatElemen(tag);
    },
    querySelector(sel) {
      if (sel === 'input[name="pk-mode"]:checked') return { value: mode };
      return null;
    },
  };

  const context = vm.createContext({ document });
  vm.runInContext(source, context, { filename: "pengacak.js" });
  siap();

  const jalankan = (nama, modeBaru, n) => {
    byId.get("pk-nama").value = nama;
    mode = modeBaru;
    byId.get("pk-n").value = String(n);
    byId.get("pk-acak").listeners.click();
  };

  return { byId, jalankan, context };
}

const teks = (el) => el.textContent;
const isiKartu = (kartu) => {
  const daftar = kartu.children.find((c) => c.className === "pk-anggota");
  return daftar.children.map((li) => li.textContent);
};
// Array dari konteks VM punya prototipe berbeda; salin ke realm tes sebelum dibandingkan.
const ukuran = (kelompok) => Array.from(kelompok, (k) => k.length);
const datar = (kelompok) => Array.from(kelompok).flat();

test("shuffle menghasilkan permutasi tanpa kehilangan atau menggandakan elemen", () => {
  const { context } = muatDom();
  const asli = Array.from({ length: 100 }, (_, i) => i + 1);
  const hasil = context.shuffle(asli.slice());
  assert.equal(hasil.length, asli.length);
  assert.deepEqual([...hasil].sort((a, b) => a - b), asli);
});

test("shuffle mengikuti Fisher-Yates dengan sumber acak yang ditentukan", () => {
  const { context } = muatDom();
  context.__acak = () => 0;
  vm.runInContext("Math.random = __acak", context);
  assert.deepEqual([...context.shuffle([1, 2, 3, 4])], [2, 3, 4, 1]);
});

test("bagiKelompok mode jumlah: ukuran seimbang dan semua nama terpakai", () => {
  const { context } = muatDom();
  const nama = ["A", "B", "C", "D", "E", "F", "G"];
  const salinan = nama.slice();
  const kelompok = context.bagiKelompok(nama, "jumlah", 3);

  assert.equal(kelompok.length, 3);
  assert.deepEqual(ukuran(kelompok).sort((a, b) => b - a), [3, 2, 2]);
  assert.deepEqual(datar(kelompok).sort(), nama.slice().sort());
  assert.deepEqual(nama, salinan, "daftar masukan tidak boleh diubah");
});

test("bagiKelompok mode jumlah: selisih ukuran kelompok paling banyak 1", () => {
  const { context } = muatDom();
  for (const total of [1, 2, 5, 10, 17]) {
    const nama = Array.from({ length: total }, (_, i) => "N" + i);
    for (let n = 1; n <= total; n++) {
      const kelompok = context.bagiKelompok(nama, "jumlah", n);
      assert.equal(kelompok.length, n);
      const ukuranKelompok = ukuran(kelompok);
      assert.ok(Math.max(...ukuranKelompok) - Math.min(...ukuranKelompok) <= 1);
      assert.equal(ukuranKelompok.reduce((a, b) => a + b, 0), total);
    }
  }
});

test("bagiKelompok mode anggota: tiap kelompok tidak melebihi batas", () => {
  const { context } = muatDom();
  const nama = ["A", "B", "C", "D", "E", "F", "G"];

  const tiga = context.bagiKelompok(nama, "anggota", 3);
  assert.equal(tiga.length, 3);
  assert.ok(ukuran(tiga).every((u) => u <= 3));
  assert.deepEqual(datar(tiga).sort(), nama.slice().sort());

  const dua = context.bagiKelompok(nama, "anggota", 2);
  assert.deepEqual(ukuran(dua).sort((a, b) => b - a), [2, 2, 2, 1]);

  const besar = context.bagiKelompok(nama, "anggota", 10);
  assert.equal(besar.length, 1);
  assert.equal(besar[0].length, 7);
});

test("UI: daftar nama kosong menampilkan pesan dan tidak ada hasil", () => {
  const { byId, jalankan } = muatDom();
  jalankan("\n   \n", "jumlah", 2);
  assert.equal(teks(byId.get("pk-pesan")), "Masukkan minimal satu nama.");
  assert.equal(byId.get("pk-hasil").children.length, 0);
  assert.equal(teks(byId.get("pk-ringkas")), "");
});

test("UI: angka tidak valid ditolak", () => {
  const { byId, jalankan } = muatDom();
  for (const n of ["", "0", "-2", "1.5", "abc"]) {
    jalankan("Andi\nBudi", "jumlah", n);
    assert.equal(teks(byId.get("pk-pesan")), "Angka harus bilangan bulat minimal 1.");
    assert.equal(byId.get("pk-hasil").children.length, 0);
  }
});

test("UI: jumlah kelompok tidak boleh melebihi jumlah nama", () => {
  const { byId, jalankan } = muatDom();
  jalankan("Andi\nBudi\nCitra", "jumlah", 4);
  assert.match(teks(byId.get("pk-pesan")), /tidak boleh lebih dari jumlah nama \(3\)/);
  assert.equal(byId.get("pk-hasil").children.length, 0);
});

test("UI: hasil ditampilkan sebagai kartu kelompok yang benar", () => {
  const { byId, jalankan } = muatDom();
  const nama = ["Andi", "Budi", "Citra", "Dewi", "Eka", "Fajar", "Gita"];
  jalankan(nama.join("\n"), "jumlah", 3);

  const hasil = byId.get("pk-hasil");
  assert.equal(teks(byId.get("pk-pesan")), "");
  assert.equal(teks(byId.get("pk-ringkas")), "7 orang dibagi menjadi 3 kelompok.");
  assert.equal(hasil.children.length, 3);

  const semua = [];
  hasil.children.forEach((kartu, idx) => {
    assert.equal(kartu.className, "pk-grup");
    const judul = kartu.children.find((c) => c.className === "pk-judul");
    const jumlah = kartu.children.find((c) => c.className === "pk-jumlah");
    assert.equal(teks(judul), "Kelompok " + (idx + 1));
    const anggota = isiKartu(kartu);
    assert.equal(teks(jumlah), anggota.length + " orang");
    semua.push(...anggota);
  });
  assert.deepEqual(semua.sort(), nama.slice().sort());
});

test("UI: mode anggota membentuk kelompok sesuai batas", () => {
  const { byId, jalankan } = muatDom();
  const nama = ["Andi", "Budi", "Citra", "Dewi", "Eka", "Fajar", "Gita"];
  jalankan(nama.join("\n"), "anggota", 3);

  const hasil = byId.get("pk-hasil");
  assert.equal(hasil.children.length, 3);
  assert.equal(teks(byId.get("pk-ringkas")), "7 orang dibagi menjadi 3 kelompok.");
  assert.ok(hasil.children.every((k) => isiKartu(k).length <= 3));
});

test("UI: hasil lama dibersihkan saat input berikutnya tidak valid", () => {
  const { byId, jalankan } = muatDom();
  jalankan("Andi\nBudi\nCitra", "jumlah", 2);
  assert.equal(byId.get("pk-hasil").children.length, 2);

  jalankan("", "jumlah", 2);
  assert.equal(byId.get("pk-hasil").children.length, 0);
  assert.equal(teks(byId.get("pk-ringkas")), "");
  assert.equal(teks(byId.get("pk-pesan")), "Masukkan minimal satu nama.");
});
