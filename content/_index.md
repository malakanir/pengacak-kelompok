---
title: "Pengacak Kelompok"
description: "Bagi daftar nama menjadi kelompok acak yang seimbang dengan algoritma Fisher-Yates. Cepat, gratis, dan semua diproses di browser Anda."
---

Masukkan nama, satu per baris, lalu pilih cara membagi kelompok.

<div id="pk">
<label class="pk-lbl" for="pk-nama">Daftar nama</label>
<textarea id="pk-nama" class="pk-area" rows="8" placeholder="Andi&#10;Budi&#10;Citra" spellcheck="false" autocomplete="off"></textarea>
<div class="pk-mode">
<input type="radio" id="pk-m1" name="pk-mode" value="jumlah" checked>
<label for="pk-m1">Jumlah kelompok</label>
<input type="radio" id="pk-m2" name="pk-mode" value="anggota">
<label for="pk-m2">Anggota per kelompok</label>
</div>
<div class="pk-kalimat">
<span class="pk-k-jumlah">Bagi menjadi</span>
<span class="pk-k-anggota">Isi tiap kelompok dengan</span>
<input id="pk-n" class="pk-angka" type="number" min="1" step="1" inputmode="numeric" value="2" aria-label="Angka">
<span class="pk-k-jumlah">kelompok</span>
<span class="pk-k-anggota">orang</span>
</div>
<button id="pk-acak" class="pk-tombol" type="button">Acak kelompok</button>
<p id="pk-pesan" class="pk-pesan" role="alert"></p>
<p id="pk-ringkas" class="pk-ringkas" role="status"></p>
<div id="pk-hasil" class="pk-hasil" aria-live="polite"></div>
</div>

<noscript><p>Pengacak kelompok memerlukan JavaScript. Aktifkan JavaScript di browser Anda, lalu muat ulang halaman ini.</p></noscript>

{{< pengacak-script >}}
