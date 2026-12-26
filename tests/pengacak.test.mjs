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
    hidden: false,
    disabled: false,
    focused: false,
    dataset: {},
    attrs: {},
    listeners: {},
    _text: "",
    style: {
      setProperty(k, v) {
        this[k] = v;
      },
    },
    append(...anak) {
      this.children.push(...anak);
    },
    appendChild(anak) {
      this.children.push(anak);
      return anak;
    },
    addEventListener(tipe, fn) {
      (this.listeners[tipe] ||= []).push(fn);
    },
    setAttribute(k, v) {
      this.attrs[k] = String(v);
    },
    removeAttribute(k) {
      delete this.attrs[k];
    },
    getAttribute(k) {
      return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null;
    },
    focus() {
      this.focused = true;
    },
    select() {},
    remove() {},
    classList: {
      _s: new Set(),
      add(...c) {
        c.forEach((x) => this._s.add(x));
      },
      remove(...c) {
        c.forEach((x) => this._s.delete(x));
      },
      contains(c) {
        return this._s.has(c);
      },
    },
    querySelector(sel) {
      const semua = [];
      const kumpul = (n) => {
        for (const a of n.children || []) {
          semua.push(a);
          kumpul(a);
        }
      };
      kumpul(this);
      if (sel.startsWith(".")) {
        const kelas = sel.slice(1);
        return semua.find((n) => (n.className || "").split(/\s+/).includes(kelas)) || null;
      }
      return null;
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

// Muat pengacak.js ke konteks VM dengan DOM, clipboard, dan timer tiruan.
function muatDom() {
  const byId = new Map();
  const ids = [
    "pk-form",
    "pk-nama",
    "pk-n",
    "pk-pesan",
    "pk-ringkas",
    "pk-hasil",
    "pk-kosong",
    "pk-acak",
    "pk-salin",
    "pk-kurang",
    "pk-tambah",
    "pk-hitung",
    "pk-contoh",
    "pk-bersih",
  ];
  for (const id of ids) byId.set(id, buatElemen("div"));

  byId.get("pk-n").value = "2";
  byId.get("pk-salin").hidden = true;

  const salinTeksEl = buatElemen("span");
  salinTeksEl.className = "pk-salin-teks";
  salinTeksEl.textContent = "Salin hasil";
  byId.get("pk-salin").appendChild(salinTeksEl);

  let mode = "jumlah";
  let siap = null;
  const salinan = { teks: null, gagal: false, execGagal: false };
  const timers = new Map();
  let idTimer = 1;

  const document = {
    body: buatElemen("body"),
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
    execCommand() {
      return !salinan.execGagal;
    },
  };

  const navigator = {
    clipboard: {
      async writeText(teks) {
        if (salinan.gagal) throw new Error("ditolak");
        salinan.teks = teks;
      },
    },
  };

  const context = vm.createContext({
    document,
    navigator,
    window: { isSecureContext: true },
    setTimeout(fn) {
      const id = idTimer++;
      timers.set(id, fn);
      return id;
    },
    clearTimeout(id) {
      timers.delete(id);
    },
  });
  vm.runInContext(source, context, { filename: "pengacak.js" });
  siap();

  const picu = (el, tipe, ev = {}) => {
    const hasil = (el.listeners[tipe] || []).map((fn) => fn({ preventDefault() {}, ...ev }));
    return Promise.all(hasil);
  };

  const jalankan = (nama, modeBaru, n) => {
    const namaEl = byId.get("pk-nama");
    namaEl.value = nama;
    picu(namaEl, "input");
    mode = modeBaru;
    const angkaEl = byId.get("pk-n");
    angkaEl.value = String(n);
    picu(angkaEl, "input");
    return picu(byId.get("pk-form"), "submit");
  };

  const jalankanTimer = () => {
    for (const [id, fn] of [...timers]) {
      timers.delete(id);
      fn();
    }
  };

  return { byId, jalankan, picu, context, salinan, jalankanTimer, salinTeksEl };
}

const teks = (el) => el.textContent;
const isiKartu = (kartu) => {
  const daftar = kartu.querySelector(".pk-anggota");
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

test("inisial dan hurufKelompok dipakai untuk avatar dan lencana", () => {
  const { context } = muatDom();
  assert.equal(context.inisial("Andi"), "A");
  assert.equal(context.inisial("andi saputra"), "AS");
  assert.equal(context.inisial("  Siti   Nur Aini "), "SN");
  assert.equal(context.inisial(""), "?");
  assert.equal(context.hurufKelompok(0), "A");
  assert.equal(context.hurufKelompok(25), "Z");
  assert.equal(context.hurufKelompok(26), "27");
});

test("formatHasil menyusun teks salinan yang rapi", () => {
  const { context } = muatDom();
  const teksHasil = context.formatHasil([
    ["Andi", "Budi"],
    ["Citra"],
  ]);
  assert.equal(teksHasil, "Kelompok 1 (2 orang)\n- Andi\n- Budi\n\nKelompok 2 (1 orang)\n- Citra");
});

test("UI: keadaan awal menampilkan panel kosong dan penghitung 0 nama", () => {
  const { byId } = muatDom();
  assert.equal(teks(byId.get("pk-hitung")), "0 nama");
  assert.equal(byId.get("pk-kosong").hidden, false);
  assert.equal(byId.get("pk-salin").hidden, true);
  assert.equal(byId.get("pk-hasil").children.length, 0);
  assert.equal(byId.get("pk-kurang").disabled, false);
  assert.equal(byId.get("pk-tambah").disabled, false);
});

test("UI: daftar nama kosong menampilkan pesan dan menandai kolom nama", () => {
  const { byId, jalankan } = muatDom();
  jalankan("\n   \n", "jumlah", 2);
  assert.equal(teks(byId.get("pk-pesan")), "Belum ada nama. Tulis minimal satu nama, satu per baris.");
  assert.equal(byId.get("pk-nama").getAttribute("aria-invalid"), "true");
  assert.equal(byId.get("pk-hasil").children.length, 0);
  assert.equal(teks(byId.get("pk-ringkas")), "");
  assert.equal(byId.get("pk-kosong").hidden, false);
  assert.equal(byId.get("pk-nama").focused, true);
});

test("UI: angka tidak valid ditolak", () => {
  const { byId, jalankan } = muatDom();
  for (const n of ["", "0", "-2", "1.5", "abc"]) {
    jalankan("Andi\nBudi", "jumlah", n);
    assert.equal(teks(byId.get("pk-pesan")), "Angka harus bilangan bulat minimal 1.");
    assert.equal(byId.get("pk-n").getAttribute("aria-invalid"), "true");
    assert.equal(byId.get("pk-hasil").children.length, 0);
  }
});

test("UI: jumlah kelompok tidak boleh melebihi jumlah nama", () => {
  const { byId, jalankan } = muatDom();
  jalankan("Andi\nBudi\nCitra", "jumlah", 4);
  assert.match(teks(byId.get("pk-pesan")), /tidak boleh lebih dari jumlah nama \(3\)/);
  assert.equal(byId.get("pk-hasil").children.length, 0);
  assert.equal(byId.get("pk-n").getAttribute("aria-invalid"), "true");
});

test("UI: hasil ditampilkan sebagai kartu kelompok berwarna yang benar", () => {
  const { byId, jalankan } = muatDom();
  const nama = ["Andi", "Budi", "Citra", "Dewi", "Eka", "Fajar", "Gita"];
  jalankan(nama.join("\n"), "jumlah", 3);

  const hasil = byId.get("pk-hasil");
  assert.equal(teks(byId.get("pk-pesan")), "");
  assert.equal(teks(byId.get("pk-hitung")), "7 nama");
  assert.equal(teks(byId.get("pk-ringkas")), "7 orang dibagi menjadi 3 kelompok.");
  assert.equal(byId.get("pk-kosong").hidden, true);
  assert.equal(byId.get("pk-salin").hidden, false);
  assert.equal(byId.get("pk-nama").getAttribute("aria-invalid"), null);
  assert.equal(byId.get("pk-n").getAttribute("aria-invalid"), null);
  assert.equal(hasil.children.length, 3);

  const semua = [];
  hasil.children.forEach((kartu, idx) => {
    assert.ok(kartu.className.split(" ").includes("pk-grup"));
    assert.equal(kartu.dataset.warna, String(idx));
    assert.equal(kartu.style["--i"], String(idx));
    assert.equal(teks(kartu.querySelector(".pk-lencana")), ["A", "B", "C"][idx]);
    assert.equal(teks(kartu.querySelector(".pk-judul")), "Kelompok " + (idx + 1));
    const anggota = isiKartu(kartu);
    assert.equal(teks(kartu.querySelector(".pk-jumlah")), anggota.length + " orang");
    const daftar = kartu.querySelector(".pk-anggota");
    daftar.children.forEach((li) => {
      assert.equal(li.dataset.inisial, li.textContent[0].toUpperCase());
    });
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
  assert.equal(byId.get("pk-salin").hidden, false);

  jalankan("", "jumlah", 2);
  assert.equal(byId.get("pk-hasil").children.length, 0);
  assert.equal(teks(byId.get("pk-ringkas")), "");
  assert.equal(byId.get("pk-kosong").hidden, false);
  assert.equal(byId.get("pk-salin").hidden, true);
  assert.equal(teks(byId.get("pk-pesan")), "Belum ada nama. Tulis minimal satu nama, satu per baris.");
});

test("UI: nama dengan karakter HTML dirender sebagai teks biasa", () => {
  const { byId, jalankan } = muatDom();
  const aneh = '<img src=x onerror="alert(1)">';
  jalankan(aneh + "\nBudi", "jumlah", 1);
  assert.equal(byId.get("pk-hasil").children.length, 1);
  const semua = isiKartu(byId.get("pk-hasil").children[0]);
  assert.ok(semua.includes(aneh));
});

test("UI: tombol Isi contoh mengisi 9 nama dan tombol Bersihkan mengosongkan semuanya", async () => {
  const { byId, picu, jalankan } = muatDom();
  await picu(byId.get("pk-contoh"), "click");
  assert.equal(teks(byId.get("pk-hitung")), "9 nama");
  assert.equal(byId.get("pk-nama").value.split("\n").length, 9);
  assert.equal(byId.get("pk-nama").focused, true);

  await jalankan(byId.get("pk-nama").value, "jumlah", 3);
  assert.equal(byId.get("pk-hasil").children.length, 3);

  await picu(byId.get("pk-bersih"), "click");
  assert.equal(byId.get("pk-nama").value, "");
  assert.equal(teks(byId.get("pk-hitung")), "0 nama");
  assert.equal(byId.get("pk-hasil").children.length, 0);
  assert.equal(byId.get("pk-kosong").hidden, false);
  assert.equal(byId.get("pk-salin").hidden, true);
  assert.equal(teks(byId.get("pk-pesan")), "");
});

test("UI: tombol stepper menambah, mengurangi, dan berhenti di angka 1", async () => {
  const { byId, picu } = muatDom();
  const angka = byId.get("pk-n");
  const tambah = byId.get("pk-tambah");
  const kurang = byId.get("pk-kurang");

  await picu(tambah, "click");
  assert.equal(angka.value, "3");
  await picu(tambah, "click");
  assert.equal(angka.value, "4");
  await picu(kurang, "click");
  assert.equal(angka.value, "3");

  angka.value = "1";
  await picu(angka, "input");
  assert.equal(kurang.disabled, true);
  await picu(kurang, "click");
  assert.equal(angka.value, "1");

  angka.value = "";
  await picu(tambah, "click");
  assert.equal(angka.value, "2");
  assert.equal(kurang.disabled, false);
});

test("UI: Salin hasil menyalin teks kelompok dan memberi umpan balik", async () => {
  const { byId, picu, jalankan, salinan, salinTeksEl, jalankanTimer, context } = muatDom();
  const nama = ["Andi", "Budi", "Citra", "Dewi"];
  await jalankan(nama.join("\n"), "jumlah", 2);

  const kartu = byId.get("pk-hasil").children;
  const harapan = kartu
    .map((k, i) => "Kelompok " + (i + 1) + " (" + isiKartu(k).length + " orang)\n" + isiKartu(k).map((n) => "- " + n).join("\n"))
    .join("\n\n");
  assert.equal(harapan, context.formatHasil(kartu.map(isiKartu)));

  await picu(byId.get("pk-salin"), "click");
  assert.equal(salinan.teks, harapan);
  assert.ok(byId.get("pk-salin").classList.contains("is-copied"));
  assert.equal(teks(salinTeksEl), "Tersalin!");

  jalankanTimer();
  assert.ok(!byId.get("pk-salin").classList.contains("is-copied"));
  assert.equal(teks(salinTeksEl), "Salin hasil");
});

test("UI: clipboard ditolak tetapi cara lama berhasil tetap menyalin", async () => {
  const { byId, picu, jalankan, salinan, salinTeksEl } = muatDom();
  await jalankan("Andi\nBudi", "jumlah", 2);
  salinan.gagal = true;
  await picu(byId.get("pk-salin"), "click");
  assert.equal(salinan.teks, null);
  assert.ok(byId.get("pk-salin").classList.contains("is-copied"));
  assert.equal(teks(salinTeksEl), "Tersalin!");
  assert.equal(teks(byId.get("pk-pesan")), "");
});

test("UI: kegagalan menyalin menampilkan pesan pemulihan", async () => {
  const { byId, picu, jalankan, salinan } = muatDom();
  await jalankan("Andi\nBudi", "jumlah", 2);
  salinan.gagal = true;
  salinan.execGagal = true;
  await picu(byId.get("pk-salin"), "click");
  assert.match(teks(byId.get("pk-pesan")), /Salin manual dari kartu kelompok/);
  assert.ok(!byId.get("pk-salin").classList.contains("is-copied"));
});
