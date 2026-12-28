/**
 * debtReceivable.js
 */
var DEBT_STATUS = { PAID: 'Lunas', PARTIAL: 'Dicicil', UNPAID: 'Belum', OVERDUE: 'Lewat tempo' };

var PageDebtReceivable = {
  async render(root) {
    root.innerHTML = '<div class="content-header"><h1>Utang & Piutang</h1></div><div class="skeleton" style="height:300px"></div>';
    var res = await Promise.all([Api.debts(), Api.receivables(), Store.ensureAccounts()]);
    var kinds = [
      { type: 'DEBT', title: 'Utang Saya', rows: res[0], idField: 'debtId', tone: 'money-neg', action: 'Bayar', form: 'Bayar Utang', amount: 'Jumlah Dibayar (Rp)', acc: 'Dari Kantong', save: Api.createDebtPayment },
      { type: 'RECEIVABLE', title: 'Piutang', rows: res[1], idField: 'receivableId', tone: 'money-pos', action: 'Terima', form: 'Terima Pembayaran', amount: 'Jumlah Diterima (Rp)', acc: 'Masuk ke Kantong', save: Api.createReceivablePayment }
    ];

    root.innerHTML = '<div class="content-header"><h1>Utang & Piutang</h1></div><div class="grid grid-2">' + kinds.map(function (k, ki) {
      var total = k.rows.reduce(function (s, r) { return s + (r.status === 'PAID' ? 0 : Number(r.remainingAmount)); }, 0);
      return '<section>\
        <div class="section-head"><h2>' + k.title + '</h2><span class="money ' + (total ? k.tone : '') + '">' + formatRupiah(total) + '</span></div>\
        <div class="card"><div class="table-wrap"><table class="ledger debt-table">\
          <thead><tr><th>Nama</th><th class="num">Sisa</th><th>Status</th><th></th></tr></thead>\
          <tbody>' + (k.rows.length ? k.rows.map(function (r, i) {
            var open = r.status !== 'PAID';
            var due = r.dueDate ? 'Jatuh tempo ' + formatDateShort(r.dueDate) : 'Isi jatuh tempo';
            return '<tr class="' + (open ? '' : 'is-muted') + '">\
              <td>' + esc(r.personName) + (open ? '<button class="link-btn" data-due="' + ki + ':' + i + '">' + due + '</button>' : '') + '</td>\
              <td class="num money">' + formatRupiah(r.remainingAmount) + '</td>\
              <td><span class="stamp stamp-' + r.status.toLowerCase() + '">' + DEBT_STATUS[r.status] + '</span></td>\
              <td>' + (open ? '<button class="btn btn-ghost btn-sm" data-pay="' + ki + ':' + i + '">' + k.action + '</button>' : '') + '</td>\
            </tr>';
          }).join('') : '<tr><td colspan="4"><div class="empty">Belum ada catatan.</div></td></tr>') + '</tbody>\
        </table></div></div>\
      </section>';
    }).join('') + '</div>';

    var pick = function (key) { var p = key.split(':'); return { k: kinds[p[0]], r: kinds[p[0]].rows[p[1]] }; };

    root.querySelectorAll('[data-pay]').forEach(function (btn) {
      btn.onclick = function () {
        var x = pick(btn.dataset.pay), k = x.k, r = x.r;
        Forms.open(k.form, '\
          <p class="hint">' + esc(r.personName) + ', sisa ' + formatRupiah(r.remainingAmount) + '</p>' + Forms.dateField() + '\
          <div class="field"><label>' + k.amount + '</label><input type="number" name="amount" min="1" max="' + Number(r.remainingAmount) + '" value="' + Number(r.remainingAmount) + '" required></div>\
          <div class="field"><label>' + k.acc + '</label><select name="accountId" required>' + Forms.accountOptions() + '</select></div>\
          <button class="btn btn-primary btn-block" type="submit">Simpan</button>',
          async function (d) {
            d[k.idField] = r[k.idField];
            await k.save(d);
            Modal.close(); Toast.success('Pembayaran tersimpan.'); Router.refresh();
          });
      };
    });
    root.querySelectorAll('[data-due]').forEach(function (btn) {
      btn.onclick = function () {
        var x = pick(btn.dataset.due);
        Forms.open('Jatuh Tempo', '\
          <p class="hint">Dashboard akan mengingatkan mulai 7 hari sebelumnya. Kosongkan kalau belum ada kesepakatan.</p>\
          <div class="field"><label>Jatuh tempo ' + esc(x.r.personName) + '</label><input type="date" name="dueDate" value="' + esc(x.r.dueDate) + '"></div>\
          <button class="btn btn-primary btn-block" type="submit">Simpan</button>',
          async function (d) {
            await Api.setDueDate({ type: x.k.type, id: x.r[x.k.idField], dueDate: d.dueDate });
            Modal.close(); Toast.success('Jatuh tempo tersimpan.'); Router.refresh();
          });
      };
    });
  }
};
