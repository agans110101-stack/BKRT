/**
 * investment.js
 */
var PageInvestment = {
  async render(root) {
    root.innerHTML = '<div class="content-header"><h1>Investasi</h1></div><div class="skeleton" style="height:300px"></div>';
    var rows = await Api.investments();
    var sum = function (list, f) { return list.reduce(function (s, r) { return s + Number(r[f] || 0); }, 0); };
    var gold = rows.filter(function (r) { return r.type === 'GOLD'; });
    var weight = sum(gold, 'goldWeight');
    var latest = gold.slice().sort(function (a, b) { return a.updatedAt < b.updatedAt ? 1 : -1; })[0];
    var gainCell = function (value, cost) {
      var gain = value - cost;
      return '<span class="' + (gain < 0 ? 'money-neg' : 'money-pos') + '">' + (gain > 0 ? '+' : '') + formatRupiah(gain) + (cost ? ' (' + (gain / cost * 100).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + '%)' : '') + '</span>';
    };
    var value = sum(rows, 'currentValue'), cost = sum(rows, 'amount');

    root.innerHTML = '\
      <div class="content-header"><h1>Investasi</h1><button class="btn btn-primary btn-sm" id="btnGoldPrice">Perbarui Harga Emas</button></div>\
      <div class="card trio section">\
        <div><div class="card-label">Nilai sekarang</div><div class="card-value money">' + formatRupiah(value) + '</div></div>\
        <div><div class="card-label">Untung atau rugi</div><div class="card-value money">' + gainCell(value, cost) + '</div></div>\
        <div><div class="card-label">Emas</div><div class="card-value mono">' + weight.toLocaleString('id-ID', { maximumFractionDigits: 3 }) + ' gram</div>' +
          (latest ? '<div class="card-sub">Harga ' + formatRupiah(latest.pricePerGram) + '/gram, ' + formatDateShort(latest.updatedAt) + '. Impas di ' + formatRupiah(sum(gold, 'amount') / weight) + '/gram.</div>' : '') + '</div>\
      </div>\
      <div class="card"><div class="table-wrap"><table class="ledger">\
        <thead><tr><th>Tanggal</th><th>Nama</th><th>Jenis</th><th class="num">Berat (gr)</th><th class="num">Nilai Beli</th><th class="num">Nilai Sekarang</th><th class="num">Untung/Rugi</th></tr></thead>\
        <tbody>' + (rows.length ? rows.map(function (r) {
          return '<tr>\
            <td class="nowrap">' + formatDateShort(r.date) + '</td>\
            <td>' + esc(r.name) + '</td>\
            <td>' + (r.type === 'GOLD' ? 'Emas' : 'Tabungan') + '</td>\
            <td class="num mono">' + (r.goldWeight ? Number(r.goldWeight).toLocaleString('id-ID') : '-') + '</td>\
            <td class="num money">' + formatRupiah(r.amount) + '</td>\
            <td class="num money">' + formatRupiah(r.currentValue) + '</td>\
            <td class="num money nowrap">' + gainCell(Number(r.currentValue), Number(r.amount)) + '</td>\
          </tr>';
        }).join('') : '<tr><td colspan="7"><div class="empty"><div class="empty-title">Belum ada investasi tercatat</div>Tekan tombol + untuk menambah.</div></td></tr>') + '</tbody>\
      </table></div></div>';

    root.querySelector('#btnGoldPrice').onclick = function () {
      Forms.open('Perbarui Harga Emas', '\
        <p class="hint">Pakai harga jual kembali (buyback), karena itu yang benar-benar Anda terima kalau emasnya dijual. Saldo kantong tidak berubah.</p>\
        <div class="field"><label>Harga per Gram (Rp)</label><input type="number" name="pricePerGram" min="1" value="' + (latest ? Number(latest.pricePerGram) : '') + '" required></div>\
        <button class="btn btn-primary btn-block" type="submit">Perbarui</button>',
        async function (d) { await Api.updateGoldPrice(d.pricePerGram); Modal.close(); Toast.success('Harga emas diperbarui.'); Router.refresh(); });
    };
  }
};
