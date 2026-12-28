/**
 * transfer.js
 */
var PageTransfer = {
  async render(root) {
    root.innerHTML = '<div class="content-header"><h1>Transfer</h1></div><div class="skeleton" style="height:300px"></div>';
    var rows = (await Promise.all([Api.transfers({}), Store.ensureAccounts()]))[0];

    root.innerHTML = '\
      <div class="content-header"><div><h1>Transfer</h1><p class="hint" style="margin:6px 0 0">Pindah uang antar kantong, termasuk tarik dan setor tunai. Tidak dihitung sebagai income atau expense.</p></div></div>\
      <div class="card"><div class="table-wrap"><table class="ledger">\
        <thead><tr><th>Tanggal</th><th>Dari</th><th>Ke</th><th>Catatan</th><th class="num">Jumlah</th><th></th></tr></thead>\
        <tbody>' + (rows.length ? rows.map(function (r) {
          var reversed = r.status === 'REVERSED';
          return '<tr class="' + (reversed ? 'is-reversed' : '') + '">\
            <td class="nowrap">' + formatDateShort(r.date) + '</td>\
            <td>' + esc(Store.accountName(r.fromAccountId)) + '</td>\
            <td>' + esc(Store.accountName(r.toAccountId)) + '</td>\
            <td>' + esc(r.description || '-') + '</td>\
            <td class="num money">' + formatRupiah(r.amount) + '</td>\
            <td>' + (reversed ? '' : '<button class="btn btn-ghost btn-sm" data-id="' + esc(r.transferId) + '">Batalkan</button>') + '</td>\
          </tr>';
        }).join('') : '<tr><td colspan="6"><div class="empty"><div class="empty-title">Belum ada transfer tercatat</div></div></td></tr>') + '</tbody>\
      </table></div></div>';

    root.querySelectorAll('[data-id]').forEach(function (btn) {
      btn.onclick = function () { confirmReverse_(function (reason) { return Api.reverseTransfer(btn.dataset.id, reason); }); };
    });
  }
};
