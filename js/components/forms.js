/**
 * forms.js
 * Helper form bersama: satu pintu untuk kunci tombol, pesan error, dan pilihan kantong.
 */
var Forms = (function () {
  function data(form) {
    var obj = {};
    new FormData(form).forEach(function (v, k) { obj[k] = v; });
    return obj;
  }

  /** Tombol simpan terkunci sampai proses selesai. Kalau gagal, isian tidak hilang. */
  function bind(form, onSubmit) {
    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      if (form.dataset.busy) return;
      var btn = form.querySelector('button[type=submit]');
      var label = btn.textContent;
      form.dataset.busy = '1';
      btn.disabled = true;
      btn.textContent = 'Menyimpan...';
      try { await onSubmit(form); }
      catch (err) { Toast.error(err.message); }
      delete form.dataset.busy;
      btn.disabled = false;
      btn.textContent = label;
    });
  }

  /** Buka form di dialog. onSubmit(data) boleh melempar error; dialog tetap terbuka. */
  function open(title, html, onSubmit) {
    var form = document.createElement('form');
    form.innerHTML = html;
    bind(form, function () { return onSubmit(data(form), form); });
    Modal.open(title, form);
    return form;
  }

  function accountOptions(selected) {
    return Store.accounts.map(function (a) {
      return '<option value="' + esc(a.accountId) + '"' + (a.accountId === selected ? ' selected' : '') + '>' + esc(a.name) + ' (' + formatRupiah(a.balance) + ')</option>';
    }).join('');
  }

  function categoryOptions(type) {
    return Store.categoriesByType(type).map(function (c) { return '<option value="' + esc(c.categoryId) + '">' + esc(c.name) + '</option>'; }).join('');
  }

  function dateField(label) {
    return '<div class="field"><label>' + (label || 'Tanggal') + '</label><input type="date" name="date" max="' + todayIso() + '" value="' + todayIso() + '" required></div>';
  }

  return { data: data, bind: bind, open: open, accountOptions: accountOptions, categoryOptions: categoryOptions, dateField: dateField };
})();
