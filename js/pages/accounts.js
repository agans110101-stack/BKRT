/**
 * accounts.js
 */
var TX_LABEL = {
  INCOME: 'Income', EXPENSE: 'Expense', TRANSFER_IN: 'Transfer masuk', TRANSFER_OUT: 'Transfer keluar', INVESTMENT: 'Investasi',
  DEBT: 'Utang masuk', DEBT_PAYMENT: 'Bayar utang', RECEIVABLE: 'Beri piutang', RECEIVABLE_PAYMENT: 'Piutang kembali'
};

var PageAccounts = {
  async render(root, params) {
    if (params && params[0]) return this.renderDetail(root, params[0]);

    root.innerHTML = '<div class="content-header"><h1>Kantong</h1></div><div class="skeleton" style="height:200px"></div>';
    var accounts = await Store.ensureAccounts(true);

    root.innerHTML = '\
      <div class="content-header">\
        <h1>Kantong</h1>\
        <div class="control-group">\
          <button class="btn btn-ghost btn-sm" id="btnNewAccount">+ Kantong Baru</button>\
          <button class="btn btn-primary btn-sm" id="btnReconcile">Cocokkan Saldo</button>\
        </div>\
      </div>\
      <div class="grid grid-3">' + accounts.map(function (a) {
        return '<a class="card" href="#/accounts/' + encodeURIComponent(a.accountId) + '" style="text-decoration:none;display:block">\
          <div class="card-label">' + esc(a.name) + '</div>\
          <div class="card-value money">' + formatRupiah(a.balance) + '</div>\
        </a>';
      }).join('') + '</div>';

    root.querySelector('#btnNewAccount').onclick = openNewAccountForm_;
    root.querySelector('#btnReconcile').onclick = openReconcileForm_;
  },

  async renderDetail(root, accountId) {
    root.innerHTML = '<div class="skeleton" style="height:300px"></div>';
    var detail = await Api.accountDetail(decodeURIComponent(accountId));

    root.innerHTML = '\
      <div class="content-header">\
        <div><a href="#/accounts" class="back-link">&larr; Kantong</a><h1 style="margin-top:6px">' + esc(detail.name) + '</h1></div>\
        <div class="header-figure"><span>Saldo</span><span class="money">' + formatRupiah(detail.balance) + '</span></div>\
      </div>\
      <div class="card"><div class="table-wrap"><table class="ledger">\
        <thead><tr><th>Tanggal</th><th>Tipe</th><th>Catatan</th><th class="num">Jumlah</th></tr></thead>\
        <tbody>' + (detail.transactions.length ? detail.transactions.map(function (t) {
          var isIn = t.effect >= 0;
          return '<tr>\
            <td class="nowrap">' + formatDateShort(t.date) + '</td>\
            <td class="nowrap">' + (/-REVERSAL$/.test(t.referenceId) ? 'Pembatalan' : TX_LABEL[t.type] || esc(t.type)) + '</td>\
            <td>' + esc(t.description || '-') + '</td>\
            <td class="num money ' + (isIn ? 'money-pos' : 'money-neg') + '">' + (isIn ? '+' : '-') + formatRupiah(Math.abs(t.effect)) + '</td>\
          </tr>';
        }).join('') : '<tr><td colspan="4"><div class="empty">Belum ada transaksi.</div></td></tr>') + '</tbody>\
      </table></div></div>';
  }
};

/** Isi saldo asli; selisihnya jadi penyesuaian. Kantong yang dikosongkan dilewati. */
async function openReconcileForm_() {
  try { await Store.ensureAccounts(); } catch (e) { Toast.error(e.message); return; }
  var form = Forms.open('Cocokkan Saldo', '\
    <p class="hint">Isi saldo asli sesuai aplikasi bank atau dompet Anda. Kosongkan kantong yang tidak mau dicek. Selisihnya dicatat sebagai penyesuaian, bukan income atau expense.</p>' +
    Store.accounts.map(function (a, i) {
      return '<div class="field"><label class="label-split"><span>' + esc(a.name) + ', tercatat ' + formatRupiah(a.balance) + '</span><span class="money" data-diff="' + i + '"></span></label>\
        <input type="number" step="1" inputmode="numeric" data-i="' + i + '" placeholder="Saldo asli"></div>';
    }).join('') + '\
    <button class="btn btn-primary btn-block" type="submit">Simpan Pencocokan</button>',
    async function () {
      var items = Array.from(form.querySelectorAll('[data-i]')).filter(function (el) { return el.value !== ''; })
        .map(function (el) { return { accountId: Store.accounts[el.dataset.i].accountId, actual: Number(el.value) }; });
      if (!items.length) throw new Error('Isi minimal satu saldo asli.');
      var diffs = await Api.reconcile(items);
      var changed = diffs.filter(function (d) { return d.diff !== 0; }).length;
      Modal.close();
      Toast.success(changed ? changed + ' kantong disesuaikan.' : 'Semua saldo sudah cocok.');
      Router.refresh();
    });
  form.addEventListener('input', function (e) {
    var i = e.target.dataset.i;
    if (i === undefined) return;
    var diff = Number(e.target.value) - Store.accounts[i].balance;
    var out = form.querySelector('[data-diff="' + i + '"]');
    out.textContent = e.target.value === '' ? '' : diff === 0 ? 'Cocok' : (diff > 0 ? '+' : '') + formatRupiah(diff);
    out.className = 'money ' + (diff < 0 ? 'money-neg' : 'money-pos');
  });
}

function openNewAccountForm_() {
  Forms.open('Kantong Baru', '\
    <div class="field"><label>Nama Kantong</label><input type="text" name="name" required placeholder="mis. Rekening Baru"></div>\
    <div class="field"><label>Tipe</label><select name="type"><option value="Bank Account">Rekening bank</option><option value="Cash">Tunai</option><option value="E-Wallet">E-wallet</option></select></div>\
    <div class="field"><label>Saldo Awal (Rp)</label><input type="number" name="initialBalance" value="0"></div>\
    <p class="hint">Kalau uangnya berasal dari kantong lain, isi 0 lalu catat lewat Transfer.</p>\
    <button class="btn btn-primary btn-block" type="submit">Simpan Kantong</button>',
    async function (d) { await Api.createAccount(d); Modal.close(); Toast.success('Kantong baru ditambahkan.'); Router.refresh(); });
}
