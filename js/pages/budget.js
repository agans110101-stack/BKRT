/**
 * budget.js
 * Budget bulanan + tagihan rutin.
 */
var BUDGET_STATUS = { SAFE: 'Aman', WARNING: 'Waspada', NEAR_LIMIT: 'Hampir habis', OVER_BUDGET: 'Lewat' };
var BILL_STATUS = { PAID: 'Lunas', UNPAID: 'Belum', OVERDUE: 'Lewat tempo' };

var PageBudget = {
  month: null, // 'yyyy-MM', diingat selama halaman tidak dimuat ulang

  async render(root) {
    var self = this;
    var ym = this.month || todayIso().slice(0, 7);
    var year = Number(ym.slice(0, 4)), month = Number(ym.slice(5));
    root.innerHTML = '<div class="content-header"><h1>Budget Bulanan</h1></div><div class="skeleton" style="height:300px"></div>';
    var res = await Promise.all([Api.budgets(month, year), Api.recurring(), Store.ensureCategories(), Store.ensureAccounts()]);
    var budgets = res[0], bills = res[1];

    root.innerHTML = '\
      <div class="content-header">\
        <h1>Budget Bulanan</h1>\
        <div class="control-group">\
          <input type="month" class="month-input" value="' + ym + '" aria-label="Bulan" required>\
          <button class="btn btn-ghost btn-sm" data-copy>Salin Bulan Lalu</button>\
          <button class="btn btn-primary btn-sm" data-add>+ Budget</button>\
        </div>\
      </div>\
      <div class="card section">' + budgetRows_(budgets, function (b) {
        return '<span class="stamp stamp-' + b.status.toLowerCase() + '">' + BUDGET_STATUS[b.status] + '</span><button class="btn btn-ghost btn-sm" data-edit="' + esc(b.budgetId) + '">Ubah</button>';
      }) + '</div>\
      <section>\
        <div class="section-head"><h2>Tagihan Rutin</h2><button class="btn btn-ghost btn-sm" data-bill>+ Tagihan</button></div>\
        <div class="card">' + (bills.length ? bills.map(function (r, i) {
          return '<div class="bill-row">\
            <div><div>' + esc(r.name) + '</div><div class="row-note">Tiap tanggal ' + r.dayOfMonth + ', ' + esc(Store.accountName(r.accountId)) + '</div></div>\
            <span class="money">' + formatRupiah(r.amount) + '</span>\
            <span class="stamp stamp-' + r.state.toLowerCase() + '">' + BILL_STATUS[r.state] + '</span>\
            <div class="bill-actions">' + (r.state === 'PAID' ? '' : '<button class="btn btn-ghost btn-sm" data-pay="' + i + '">Bayar</button>') + '<button class="link-btn" data-stop="' + i + '">Hentikan</button></div>\
          </div>';
        }).join('') : '<div class="empty"><div class="empty-title">Belum ada tagihan rutin</div>Catat listrik, internet, atau langganan supaya diingatkan tiap bulan.</div>') + '</div>\
      </section>';

    root.querySelector('.month-input').onchange = function () { if (this.value) { self.month = this.value; Router.refresh(); } };
    root.querySelector('[data-copy]').onclick = async function () {
      this.disabled = true;
      try { var r = await Api.copyBudgets(month, year); Toast.success(r.copied + ' budget disalin.'); Router.refresh(); }
      catch (e) { Toast.error(e.message); this.disabled = false; }
    };
    root.querySelector('[data-add]').onclick = function () {
      Forms.open('Tambah Budget', '\
        <div class="field"><label>Kategori</label><select name="categoryId" required>' + Forms.categoryOptions('EXPENSE') + '</select></div>\
        <div class="field"><label>Jumlah Budget (Rp)</label><input type="number" name="budgetAmount" min="1" required></div>\
        <button class="btn btn-primary btn-block" type="submit">Simpan Budget</button>',
        async function (d) { await Api.createBudget(Object.assign(d, { month: month, year: year })); Modal.close(); Toast.success('Budget tersimpan.'); Router.refresh(); });
    };
    root.querySelectorAll('[data-edit]').forEach(function (btn) {
      btn.onclick = function () {
        var b = budgets.filter(function (x) { return x.budgetId === btn.dataset.edit; })[0];
        Forms.open('Ubah Budget', '\
          <div class="field"><label>Budget ' + esc(b.categoryName) + ' (Rp)</label><input type="number" name="budgetAmount" min="1" value="' + Number(b.budgetAmount) + '" required></div>\
          <button class="btn btn-primary btn-block" type="submit">Simpan</button>',
          async function (d) { await Api.updateBudget(b.budgetId, d); Modal.close(); Toast.success('Budget diubah.'); Router.refresh(); });
      };
    });

    root.querySelector('[data-bill]').onclick = function () {
      Forms.open('Tagihan Rutin Baru', '\
        <div class="field"><label>Nama</label><input type="text" name="name" required placeholder="mis. Internet"></div>\
        <div class="field-row">\
          <div class="field"><label>Jumlah (Rp)</label><input type="number" name="amount" min="1" required></div>\
          <div class="field"><label>Tiap Tanggal</label><input type="number" name="dayOfMonth" min="1" max="31" required></div>\
        </div>\
        <div class="field"><label>Kategori</label><select name="categoryId" required>' + Forms.categoryOptions('EXPENSE') + '</select></div>\
        <div class="field"><label>Dari Kantong</label><select name="accountId" required>' + Forms.accountOptions() + '</select></div>\
        <p class="hint">Saldo tidak dipotong otomatis. Tekan Bayar setiap kali sudah dibayar.</p>\
        <button class="btn btn-primary btn-block" type="submit">Simpan Tagihan</button>',
        async function (d) { await Api.createRecurring(d); Modal.close(); Toast.success('Tagihan tersimpan.'); Router.refresh(); });
    };
    root.querySelectorAll('[data-pay]').forEach(function (btn) {
      btn.onclick = function () {
        var r = bills[btn.dataset.pay];
        Forms.open('Bayar ' + r.name, Forms.dateField() + '\
          <div class="field"><label>Jumlah (Rp)</label><input type="number" name="amount" min="1" value="' + Number(r.amount) + '" required></div>\
          <div class="field"><label>Dari Kantong</label><select name="accountId" required>' + Forms.accountOptions(r.accountId) + '</select></div>\
          <button class="btn btn-primary btn-block" type="submit">Bayar</button>',
          async function (d) { await Api.payRecurring(Object.assign(d, { recurringId: r.recurringId })); Modal.close(); Toast.success(r.name + ' tercatat sebagai expense.'); Router.refresh(); });
      };
    });
    root.querySelectorAll('[data-stop]').forEach(function (btn) {
      btn.onclick = function () {
        var r = bills[btn.dataset.stop];
        Forms.open('Hentikan ' + r.name, '<p class="hint">Tagihan ini tidak diingatkan lagi. Pembayaran yang sudah tercatat tetap ada.</p><button class="btn btn-danger btn-block" type="submit">Hentikan Tagihan</button>',
          async function () { await Api.stopRecurring(r.recurringId); Modal.close(); Router.refresh(); });
      };
    });
  }
};
