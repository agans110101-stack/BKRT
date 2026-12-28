/**
 * quickAdd.js
 * Tombol "+ Tambah Transaksi" mengambang. Form berubah sesuai tab yang
 * dipilih: Income, Expense, Transfer, Investment, Debt, Receivable.
 *
 * Khusus Income & Expense: mendukung MULTI-BARIS dalam satu popup (satu
 * tanggal yang sama, banyak baris transaksi) -- supaya input catatan harian
 * yang panjang tidak perlu buka-tutup popup berkali-kali.
 */
var QuickAdd = (function () {
  var TYPES = [
    { key: 'income', label: 'Income' },
    { key: 'expense', label: 'Expense' },
    { key: 'transfer', label: 'Transfer' },
    { key: 'investment', label: 'Investasi' },
    { key: 'debt', label: 'Utang' },
    { key: 'receivable', label: 'Piutang' }
  ];

  async function open(defaultType) {
    try { await Promise.all([Store.ensureAccounts(), Store.ensureCategories()]); }
    catch (e) { Toast.error(e.message); return; }

    var wrap = document.createElement('div');
    var tabs = document.createElement('div');
    tabs.className = 'tabs';
    var formHost = document.createElement('div');

    var current = defaultType || 'expense';

    TYPES.forEach(function (t) {
      var tab = document.createElement('div');
      tab.className = 'tab' + (t.key === current ? ' active' : '');
      tab.textContent = t.label;
      tab.tabIndex = 0;
      tab.setAttribute('role', 'button');
      tab.onkeydown = function (e) { if (e.key === 'Enter') tab.click(); };
      tab.onclick = function () {
        current = t.key;
        Array.from(tabs.children).forEach(function (c) { c.classList.remove('active'); });
        tab.classList.add('active');
        renderForm_(formHost, current);
      };
      tabs.appendChild(tab);
    });

    wrap.appendChild(tabs);
    wrap.appendChild(formHost);
    renderForm_(formHost, current);

    Modal.open('Tambah Transaksi', wrap);
  }

  function accountOptions_() { return Forms.accountOptions(); }
  function categoryOptions_(type) { return Forms.categoryOptions(type); }

  function renderForm_(host, type) {
    host.innerHTML = '';

    if (type === 'income' || type === 'expense') {
      host.appendChild(buildMultiForm_(type));
      return;
    }

    var form = document.createElement('form');
    var builders = { transfer: transferForm_, investment: investmentForm_, debt: debtForm_, receivable: receivableForm_ };
    form.innerHTML = builders[type]();
    var submitHandlers = { transfer: submitTransfer_, investment: submitInvestment_, debt: submitDebt_, receivable: submitReceivable_ };

    Forms.bind(form, submitHandlers[type]);

    if (type === 'investment') {
      var typeSelect = form.querySelector('[name=invType]');
      var goldFields = form.querySelector('.gold-fields');
      typeSelect.addEventListener('change', function () {
        var isGold = typeSelect.value === 'GOLD';
        goldFields.style.display = isGold ? 'block' : 'none';
        goldFields.querySelectorAll('input').forEach(function (i) { i.required = isGold; });
      });
    }

    host.appendChild(form);
  }

  /* ============================= MULTI-BARIS: Income & Expense ============================= */

  function buildMultiForm_(kind) {
    var catType = kind === 'income' ? 'INCOME' : 'EXPENSE';
    var rowCount = 0;

    var form = document.createElement('form');
    form.innerHTML = (kind === 'expense' ? Receipt.html() : '') + '\
      <div class="field"><label>Tanggal (berlaku untuk semua baris di bawah)</label><input type="date" class="shared-date" max="' + todayIso() + '" value="' + todayIso() + '" required></div>\
      <div id="rows-host"></div>\
      <button type="button" class="btn btn-ghost btn-sm btn-block" id="btnAddRow" style="margin-bottom:14px">+ Tambah Baris</button>\
      <button class="btn btn-primary btn-block" type="submit" id="btnSubmitMulti">Simpan</button>';

    var rowsHost = form.querySelector('#rows-host');

    function rowTemplate_(n) {
      var row = document.createElement('div');
      row.className = 'quickadd-row';
      row.style.cssText = 'border-top:1px solid var(--ink-line);padding-top:12px;margin-top:4px';
      var extraField = kind === 'income'
        ? '<div class="field"><label>Sumber (opsional)</label><input type="text" class="f-source" placeholder="mis. Kantor"></div>'
        : '';
      row.innerHTML = '\
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">\
          <span style="font-size:11px;color:var(--ink-text-dim);text-transform:uppercase;letter-spacing:.06em">Baris ' + n + '</span>\
          <button type="button" class="row-remove" style="background:none;border:none;color:var(--ledger-red);cursor:pointer;font-size:12px">Hapus</button>\
        </div>\
        <div class="field-row">\
          <div class="field"><label>Jumlah (Rp)</label><input type="number" class="f-amount" min="1" step="1" required placeholder="0"></div>\
          <div class="field"><label>Kategori</label><select class="f-category" required>' + categoryOptions_(catType) + '</select></div>\
        </div>\
        <div class="field-row">\
          <div class="field"><label>Kantong</label><select class="f-account" required>' + accountOptions_() + '</select></div>\
          <div class="field"><label>Catatan</label><input type="text" class="f-desc"></div>\
        </div>' + extraField;
      return row;
    }

    function refreshRowChrome_() {
      var rows = Array.from(rowsHost.querySelectorAll('.quickadd-row'));
      rows.forEach(function (r, idx) {
        r.querySelector('span').textContent = 'Baris ' + (idx + 1);
        var removeBtn = r.querySelector('.row-remove');
        removeBtn.style.display = rows.length > 1 ? 'inline' : 'none';
        removeBtn.onclick = function () { r.remove(); refreshRowChrome_(); };
      });
      var submitBtn = form.querySelector('#btnSubmitMulti');
      submitBtn.textContent = rows.length > 1 ? 'Simpan ' + rows.length + ' Transaksi' : 'Simpan';
    }

    function addRow() {
      rowCount++;
      var row = rowTemplate_(rowCount);
      rowsHost.appendChild(row);
      refreshRowChrome_();
      var firstInput = row.querySelector('.f-amount');
      if (firstInput) firstInput.focus({ preventScroll: true });
      return row;
    }

    /** Isi form dari struk. Baris yang sudah diketik tetap ada. */
    function fillFromReceipt_(receipt) {
      Array.from(rowsHost.querySelectorAll('.quickadd-row')).forEach(function (r) {
        if (!r.querySelector('.f-amount').value) r.remove();
      });
      if (receipt.date) form.querySelector('.shared-date').value = receipt.date;
      var added = receipt.rows.map(function (item) {
        var row = addRow();
        row.querySelector('.f-amount').value = item.amount;
        row.querySelector('.f-category').value = item.categoryId;
        row.querySelector('.f-desc').value = item.description;
        // Kantong tidak tertulis di struk, jadi wajib dipilih sendiri.
        var account = row.querySelector('.f-account');
        account.insertAdjacentHTML('afterbegin', '<option value="">Pilih kantong</option>');
        account.value = '';
        return row;
      });
      // Pilihan kantong pertama berlaku untuk baris struk lain yang masih kosong.
      added.forEach(function (row) {
        row.querySelector('.f-account').addEventListener('change', function (e) {
          added.forEach(function (r) {
            var other = r.querySelector('.f-account');
            if (!other.value) other.value = e.target.value;
          });
        });
      });
      document.activeElement.blur(); // jangan memunculkan keyboard HP, hasilnya mau diperiksa dulu
      return added;
    }

    addRow(); // baris pertama otomatis ada
    form.querySelector('#btnAddRow').onclick = addRow;
    if (kind === 'expense') Receipt.bind(form, fillFromReceipt_);

    Forms.bind(form, function () { return submitMulti_(kind, form); });

    return form;
  }

  /** Semua baris dikirim sekaligus: tersimpan semua, atau tidak sama sekali. */
  async function submitMulti_(kind, form) {
    var rows = Array.from(form.querySelectorAll('.quickadd-row')).map(function (r) {
      var src = r.querySelector('.f-source');
      return {
        amount: r.querySelector('.f-amount').value,
        categoryId: r.querySelector('.f-category').value,
        accountId: r.querySelector('.f-account').value,
        description: r.querySelector('.f-desc').value,
        source: src ? src.value : ''
      };
    });
    await Api.createEntries(kind === 'income' ? 'INCOME' : 'EXPENSE', form.querySelector('.shared-date').value, rows);
    done_(rows.length > 1 ? rows.length + ' transaksi tersimpan.' : 'Transaksi tersimpan.');
  }

  function done_(message) {
    Modal.close();
    Toast.success(message);
    Router.refresh();
  }

  /* ============================= Single-baris: Transfer/Investasi/Utang/Piutang ============================= */

  function transferForm_() {
    return '\
      <div class="field"><label>Tanggal</label><input type="date" name="date" max="' + todayIso() + '" value="' + todayIso() + '" required></div>\
      <div class="field"><label>Jumlah (Rp)</label><input type="number" name="amount" min="1" step="1" required placeholder="0"></div>\
      <div class="field-row">\
        <div class="field"><label>Dari</label><select name="fromAccountId" required>' + accountOptions_() + '</select></div>\
        <div class="field"><label>Ke</label><select name="toAccountId" required>' + accountOptions_() + '</select></div>\
      </div>\
      <div class="field"><label>Catatan</label><input type="text" name="description"></div>\
      <button class="btn btn-primary btn-block" type="submit">Simpan Transfer</button>';
  }
  function investmentForm_() {
    return '\
      <div class="field"><label>Tanggal</label><input type="date" name="date" max="' + todayIso() + '" value="' + todayIso() + '" required></div>\
      <div class="field"><label>Nama Investasi</label><input type="text" name="name" required placeholder="mis. Tabungan Emas Agustus"></div>\
      <div class="field"><label>Jenis</label><select name="invType" required><option value="CASH_SAVING">Tabungan Uang</option><option value="GOLD">Tabungan Emas</option></select></div>\
      <div class="field"><label>Jumlah Dibayar (Rp)</label><input type="number" name="amount" min="1" step="1" required></div>\
      <div class="gold-fields" style="display:none">\
        <div class="field-row">\
          <div class="field"><label>Berat Emas (gram)</label><input type="number" step="0.01" name="goldWeight"></div>\
          <div class="field"><label>Harga/gram (Rp)</label><input type="number" step="1" name="pricePerGram"></div>\
        </div>\
      </div>\
      <div class="field"><label>Dari Kantong</label><select name="accountId" required>' + accountOptions_() + '</select></div>\
      <button class="btn btn-primary btn-block" type="submit">Simpan Investasi</button>';
  }
  function debtForm_() {
    return '\
      <p class="hint">Utang baru: Anda meminjam dari orang lain. Uangnya menambah saldo kantong, tapi tidak dihitung sebagai income.</p>\
      <div class="field"><label>Nama Pemberi Utang</label><input type="text" name="personName" required></div>\
      <div class="field"><label>Tanggal</label><input type="date" name="date" max="' + todayIso() + '" value="' + todayIso() + '" required></div>\
      <div class="field"><label>Jumlah (Rp)</label><input type="number" name="totalAmount" min="1" step="1" required></div>\
      <div class="field"><label>Uangnya masuk ke</label><select name="accountId"><option value="">Tidak masuk kantong (dibayarkan langsung)</option>' + Forms.accountOptions(Store.accounts.length ? Store.accounts[0].accountId : '') + '</select></div>\
      <div class="field"><label>Jatuh Tempo (opsional)</label><input type="date" name="dueDate"></div>\
      <div class="field"><label>Catatan</label><input type="text" name="description"></div>\
      <button class="btn btn-primary btn-block" type="submit">Simpan Utang</button>';
  }
  function receivableForm_() {
    return '\
      <p class="hint">Piutang baru: orang lain meminjam dari Anda.</p>\
      <div class="field"><label>Nama Peminjam</label><input type="text" name="personName" required></div>\
      <div class="field"><label>Tanggal</label><input type="date" name="date" max="' + todayIso() + '" value="' + todayIso() + '" required></div>\
      <div class="field"><label>Jumlah (Rp)</label><input type="number" name="totalAmount" min="1" step="1" required></div>\
      <div class="field"><label>Dari Kantong</label><select name="accountId" required>' + accountOptions_() + '</select></div>\
      <div class="field"><label>Jatuh Tempo (opsional)</label><input type="date" name="dueDate"></div>\
      <button class="btn btn-primary btn-block" type="submit">Simpan Piutang</button>';
  }

  async function submitTransfer_(form) { await Api.createTransfer(Forms.data(form)); done_('Transfer tersimpan.'); }
  async function submitInvestment_(form) {
    var data = Forms.data(form);
    data.type = data.invType; delete data.invType;
    await Api.createInvestment(data);
    done_('Investasi tersimpan.');
  }
  async function submitDebt_(form) { await Api.createDebt(Forms.data(form)); done_('Utang tersimpan.'); }
  async function submitReceivable_(form) { await Api.createReceivable(Forms.data(form)); done_('Piutang tersimpan.'); }

  return { open: open };
})();
