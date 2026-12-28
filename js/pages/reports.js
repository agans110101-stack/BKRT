/**
 * reports.js
 * Laporan per tahun + tutup buku.
 */
var PageReports = {
  year: null,

  async render(root) {
    root.innerHTML = '<div class="content-header"><h1>Laporan</h1></div><div class="skeleton" style="height:320px"></div>';
    var y = await Api.reportYear(this.year || Number(todayIso().slice(0, 4)));

    var line = function (label, value, note) {
      if (!value) return '';
      return '<tr><td>' + label + (note ? '<div class="row-note">' + note + '</div>' : '') + '</td><td class="num money ' + (value > 0 ? 'money-pos' : 'money-neg') + '">' + (value > 0 ? '+' : '') + formatRupiah(value) + '</td></tr>';
    };
    var pos = y.position;

    root.innerHTML = '\
      <div class="content-header">\
        <h1>Laporan</h1>\
        <div class="control-group">\
          <select aria-label="Tahun">' + y.years.map(function (n) { return '<option' + (n === y.year ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select>\
          ' + (y.closed ? '<button class="btn btn-ghost btn-sm" data-reopen>Buka Kembali</button>' : '<button class="btn btn-primary btn-sm" data-close>Tutup Buku ' + y.year + '</button>') + '\
        </div>\
      </div>\
      <p class="hint" style="margin-bottom:24px">' + (y.closed
        ? 'Buku ' + y.year + ' sudah ditutup pada ' + formatDateShort(y.closedAt) + '. Transaksinya terkunci.'
        : 'Sementara, dihitung sampai ' + formatDateShort(y.cutoff) + '.') + '</p>\
      <div class="grid grid-2 section">\
        <section><h2>Perjalanan Kekayaan ' + y.year + '</h2><div class="card"><table class="ledger statement"><tbody>\
          <tr><td>Kekayaan awal tahun</td><td class="num money">' + formatRupiah(y.startNetWorth) + '</td></tr>' +
          line('Saldo awal', y.opening, 'Uang yang sudah ada saat mulai mencatat') +
          line('Income', y.income) +
          line('Expense', -y.expense) +
          line('Penyesuaian saldo', y.adjustment, 'Selisih saldo yang rinciannya tidak tercatat') +
          line('Perubahan harga emas', y.revaluation) +
          line('Utang tanpa uang masuk', -y.debtNoCash) +
          line('Selisih belum terjelaskan', y.unexplained) + '\
        </tbody><tfoot><tr><td>Kekayaan bersih akhir</td><td class="num money">' + formatRupiah(y.endNetWorth) + '</td></tr></tfoot></table></div></section>\
        <section><h2>Posisi Akhir</h2><div class="card"><table class="ledger statement"><tbody>' +
          y.balances.map(function (b) { return '<tr><td>' + esc(b.account) + '</td><td class="num money">' + formatRupiah(b.balance) + '</td></tr>'; }).join('') + '\
          <tr><td>Investasi</td><td class="num money">' + formatRupiah(pos.investment) + '</td></tr>\
          <tr><td>Piutang</td><td class="num money">' + formatRupiah(pos.receivable) + '</td></tr>\
          <tr><td>Utang</td><td class="num money">' + formatRupiah(-pos.debt) + '</td></tr>\
        </tbody></table>' + (y.infaqOwed ? '<p class="hint" style="margin:16px 12px 0">Infaq ' + y.year + ' yang belum dibayar: <span class="money">' + formatRupiah(y.infaqOwed) + '</span>. Belum dikurangkan dari kekayaan di atas.</p>' : '') + '</div></section>\
      </div>\
      <div class="grid grid-2 section">\
        <section><h2>Income dan Expense</h2><div class="chart-card"><div class="chart-box"><canvas data-c="ie"></canvas></div></div></section>\
        <section><h2>Kekayaan Bersih per Bulan</h2><div class="chart-card"><div class="chart-box"><canvas data-c="nw"></canvas></div></div></section>\
      </div>\
      <section><h2>Expense per Kategori</h2><div class="chart-card">' + (y.byCategory.length
        ? '<div class="chart-box" style="height:' + Math.max(120, y.byCategory.length * 34 + 30) + 'px"><canvas data-c="cat"></canvas></div>'
        : '<div class="empty">Belum ada expense tahun ini.</div>') + '</div></section>';

    var canvas = function (k) { return root.querySelector('[data-c=' + k + ']'); };
    Charts.barIncomeExpense(canvas('ie'), y.monthly);
    Charts.lineSeries(canvas('nw'), y.monthly, 'netWorth', Charts.palette.brass);
    if (y.byCategory.length) Charts.barNamed(canvas('cat'), y.byCategory, 'category', 'total', Charts.palette.brass);

    var self = this;
    root.querySelector('select').onchange = function () { self.year = Number(this.value); Router.refresh(); };
    var closeBtn = root.querySelector('[data-close]'), reopenBtn = root.querySelector('[data-reopen]');
    if (closeBtn) closeBtn.onclick = function () { openCloseYearForm_(y); };
    if (reopenBtn) reopenBtn.onclick = function () {
      Forms.open('Buka Kembali Buku ' + y.year, '\
        <p class="hint">Transaksi ' + y.year + ' bisa diubah lagi dan ringkasannya dihitung ulang. Tutup kembali setelah selesai koreksi.</p>\
        <button class="btn btn-primary btn-block" type="submit">Buka Kembali</button>',
        async function () { await Api.reopenYear(y.year); Modal.close(); Toast.success('Buku ' + y.year + ' dibuka kembali.'); Router.refresh(); });
    };
  }
};

function openCloseYearForm_(y) {
  var early = todayIso() < y.year + '-12-31';
  Forms.open('Tutup Buku ' + y.year, '\
    <p class="hint">Sebelum menutup, pastikan:</p>\
    <ol class="steps"><li>Semua transaksi ' + y.year + ' sudah dicatat</li><li>Saldo tiap kantong sudah dicocokkan</li><li>Harga emas sudah diperbarui</li></ol>\
    <p class="hint">Transaksi ' + y.year + ' akan dikunci dan ringkasannya disimpan. Tidak ada data yang dihapus: saldo, utang, dan piutang terbawa ke ' + (y.year + 1) + '.</p>\
    <button class="btn btn-primary btn-block" type="submit"' + (early ? ' disabled' : '') + '>' + (early ? 'Bisa ditutup mulai 31 Desember ' + y.year : 'Tutup Buku ' + y.year) + '</button>',
    async function () { await Api.closeYear(y.year); Modal.close(); Toast.success('Buku ' + y.year + ' sudah ditutup.'); Router.refresh(); });
}
