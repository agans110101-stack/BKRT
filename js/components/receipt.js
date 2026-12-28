/**
 * receipt.js
 * Foto struk: pilih/ambil foto, kecilkan di HP, kirim untuk dibaca, isi form.
 * Tidak menyimpan apa pun. Cara membacanya ada di backend (receiptService.gs).
 */
var Receipt = (function () {
  var MAX_EDGE = 2400; // cukup tajam untuk struk panjang

  function html() {
    return '\
      <div class="receipt">\
        <input type="file" accept="image/*" class="receipt-file" hidden>\
        <button type="button" class="receipt-pick">\
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l1.6-2.5h6.8L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.2" r="3.4"/></svg>\
          <span><span class="receipt-title">Foto Struk</span><span class="receipt-sub">Terisi otomatis, Anda tinggal periksa</span></span>\
        </button>\
        <button type="button" class="receipt-gallery">Pilih dari galeri</button>\
        <p class="receipt-note" role="status" hidden></p>\
      </div>';
  }

  /** onRead(hasil) mengisi form dan mengembalikan baris-baris yang ditambahkan. */
  function bind(form, onRead) {
    var input = form.querySelector('.receipt-file');
    var button = form.querySelector('.receipt-pick');
    var gallery = form.querySelector('.receipt-gallery');
    var title = form.querySelector('.receipt-title');
    var note = form.querySelector('.receipt-note');
    var submit = form.querySelector('button[type=submit]');
    var check = null;

    // capture: HP langsung membuka kamera belakang. Di laptop diabaikan, jadi tetap pilih file.
    button.onclick = function () { input.setAttribute('capture', 'environment'); input.click(); };
    gallery.onclick = function () { input.removeAttribute('capture'); input.click(); };
    input.onchange = async function () {
      var file = input.files[0];
      input.value = ''; // foto yang sama boleh dipilih lagi
      if (!file || form.dataset.busy) return;
      form.dataset.busy = '1';
      button.disabled = gallery.disabled = submit.disabled = true;
      title.textContent = 'Membaca struk...';
      try {
        var result = await Api.readReceipt(await toJpeg_(file));
        var rows = onRead(result);
        check = function () { showCheck_(note, result, rows); };
        check();
      } catch (err) {
        Toast.error(err.code === 'UNKNOWN_ACTION' ? 'Foto Struk belum aktif. Isi manual dulu.' : err.message);
      }
      delete form.dataset.busy;
      button.disabled = gallery.disabled = submit.disabled = false;
      title.textContent = check ? 'Foto Struk Lain' : 'Foto Struk';
    };

    // Selisih dihitung ulang setiap kali angka diubah atau baris dihapus.
    form.addEventListener('input', function () { if (check) check(); });
    form.addEventListener('click', function (e) { if (check && e.target.closest('.row-remove')) check(); });
  }

  function showCheck_(note, result, rows) {
    var sum = rows.reduce(function (acc, r) { return acc + (r.isConnected ? Number(r.querySelector('.f-amount').value) || 0 : 0); }, 0);
    var parts = [], warn = false;
    if (!result.total) {
      warn = true;
      parts.push('Total di struk tidak terbaca. Jumlah yang terisi ' + formatRupiah(sum) + ', cocokkan dengan struknya.');
    } else if (sum !== result.total) {
      warn = true;
      parts.push('Belum cocok: terisi ' + formatRupiah(sum) + ', total di struk ' + formatRupiah(result.total) + '. Selisih ' + formatRupiah(Math.abs(sum - result.total)) + '.');
    } else {
      parts.push('Cocok dengan total struk, ' + formatRupiah(sum) + '.');
    }
    if (!result.date) { warn = true; parts.push('Tanggal struk tidak terbaca, periksa tanggal di bawah.'); }
    parts.push('Periksa isinya, lalu pilih kantong.');
    note.textContent = parts.join(' ');
    note.classList.toggle('warn', warn);
    note.hidden = false;
  }

  /** Kecilkan foto dan ubah ke JPEG. Hasil: base64 tanpa awalan data:. */
  function toJpeg_(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var scale = Math.min(1, MAX_EDGE / Math.max(img.naturalWidth, img.naturalHeight));
        var canvas = document.createElement('canvas');
        canvas.width = Math.round(img.naturalWidth * scale);
        canvas.height = Math.round(img.naturalHeight * scale);
        var ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        resolve(canvas.toDataURL('image/jpeg', 0.85).split(',')[1]);
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error('File ini bukan foto yang bisa dibuka. Pilih foto JPG atau PNG.'));
      };
      img.src = url;
    });
  }

  return { html: html, bind: bind };
})();
