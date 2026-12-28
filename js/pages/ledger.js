/**
 * ledger.js
 * Halaman Income dan Expense (tabelnya sama, hanya beda arah uang).
 * Saldo awal & penyesuaian tetap terlihat, tapi tidak ikut dijumlahkan.
 */
var KIND_LABEL = { OPENING: 'Saldo awal', ADJUSTMENT: 'Penyesuaian' };

function kindBadge_(r) {
  return r.kind ? ' <span class="tag">' + KIND_LABEL[r.kind] + '</span>' : '';
}

function buildLedgerPage_(cfg) {
  var isIncome = cfg.type === 'INCOME';
  var tone = isIncome ? 'money-pos' : 'money-neg';
  var cols = isIncome ? 7 : 6;
  var counted = function (r) { return r.status !== 'REVERSED' && !r.kind; };
  var sum = function (rows) { return rows.filter(counted).reduce(function (s, r) { return s + Number(r.amount); }, 0); };

  return {
    async render(root) {
      root.innerHTML = '<div class="content-header"><h1>' + cfg.title + '</h1></div><div class="skeleton" style="height:300px"></div>';
      var results = await Promise.all([cfg.load(), Store.ensureAccounts(), Store.ensureCategories()]);
      var allRows = results[0];
      var thisMonth = todayIso().slice(0, 7);

      root.innerHTML = '\
        <div class="content-header">\
          <h1>' + cfg.title + '</h1>\
          <div class="header-figure"><span>Bulan ini</span><span class="money ' + tone + '">' + formatRupiah(sum(allRows.filter(function (r) { return r.date.slice(0, 7) === thisMonth; }))) + '</span></div>\
        </div>\
        <div class="filter-bar">\
          <div class="field search-field"><label>Cari</label><div class="search-box">' + Icons.misc('search', 14) + '<input type="text" data-f="search" placeholder="' + (isIncome ? 'Sumber, kategori, catatan' : 'Kategori, kantong, catatan') + '"></div></div>\
          <div class="field"><label>Bulan</label><input type="month" data-f="month"></div>\
          <div class="field"><label>Kategori</label><select data-f="cat"><option value="">Semua</option>' + Forms.categoryOptions(cfg.type) + '</select></div>\
          <div class="field"><label>Kantong</label><select data-f="acc"><option value="">Semua</option>' + Store.accounts.map(function (a) { return '<option value="' + esc(a.accountId) + '">' + esc(a.name) + '</option>'; }).join('') + '</select></div>\
          <label class="check"><input type="checkbox" data-f="reversed"> Tampilkan yang dibatalkan</label>\
        </div>\
        <div class="card"><div class="table-wrap"><table class="ledger">\
          <thead><tr><th>Tanggal</th>' + (isIncome ? '<th>Sumber</th>' : '') + '<th>Kategori</th><th>Kantong</th><th>Catatan</th><th class="num">Jumlah</th><th></th></tr></thead>\
          <tbody></tbody>\
          <tfoot><tr><td colspan="' + (cols - 2) + '">Total sesuai filter, di luar saldo awal dan penyesuaian</td><td class="num money ' + tone + '" data-total></td><td></td></tr></tfoot>\
        </table></div></div>';

      var f = {};
      root.querySelectorAll('[data-f]').forEach(function (el) { f[el.dataset.f] = el; el.addEventListener('input', draw); });
      var tbody = root.querySelector('tbody');

      function draw() {
        var q = f.search.value.trim().toLowerCase();
        var rows = allRows.filter(function (r) {
          if (r.status === 'REVERSED' && !f.reversed.checked) return false;
          if (f.month.value && r.date.slice(0, 7) !== f.month.value) return false;
          if (f.cat.value && r.categoryId !== f.cat.value) return false;
          if (f.acc.value && r.accountId !== f.acc.value) return false;
          return !q || [r.source, Store.categoryName(r.categoryId), Store.accountName(r.accountId), r.description].join(' ').toLowerCase().indexOf(q) !== -1;
        });
        root.querySelector('[data-total]').textContent = formatRupiah(sum(rows));
        tbody.innerHTML = rows.length ? rows.map(function (r) {
          var reversed = r.status === 'REVERSED';
          var cat = Store.categoryName(r.categoryId);
          return '<tr class="' + (reversed ? 'is-reversed' : r.kind ? 'is-muted' : '') + '">\
            <td class="nowrap">' + formatDateShort(r.date) + '</td>' +
            (isIncome ? '<td>' + esc(r.source || '-') + '</td>' : '') + '\
            <td class="nowrap">' + Icons.category(cat, 14) + ' ' + esc(cat) + '</td>\
            <td class="nowrap">' + esc(Store.accountName(r.accountId)) + '</td>\
            <td>' + esc(r.description || '-') + kindBadge_(r) + '</td>\
            <td class="num money ' + (r.kind ? '' : tone) + '">' + (isIncome ? '+' : '-') + formatRupiah(r.amount) + '</td>\
            <td>' + (reversed ? '' : '<button class="btn btn-ghost btn-sm" data-id="' + esc(r[cfg.idField]) + '">Atur</button>') + '</td>\
          </tr>';
        }).join('') : '<tr><td colspan="' + cols + '"><div class="empty"><div class="empty-title">Tidak ada data</div>Ubah filter, atau tekan tombol + untuk menambah.</div></td></tr>';

        tbody.querySelectorAll('[data-id]').forEach(function (btn) {
          btn.onclick = function () {
            openEntryForm_(cfg.type, allRows.filter(function (r) { return r[cfg.idField] === btn.dataset.id; })[0], btn.dataset.id);
          };
        });
      }
      draw();
    }
  };
}

/** Ubah jenis catatan, atau batalkan. */
function openEntryForm_(type, row, id) {
  var kinds = [['', type === 'INCOME' ? 'Income biasa' : 'Expense biasa']];
  if (type === 'INCOME') kinds.push(['OPENING', 'Saldo awal']);
  kinds.push(['ADJUSTMENT', 'Penyesuaian saldo']);

  var form = Forms.open('Atur Transaksi', '\
    <p class="hint">' + formatDateShort(row.date) + ', ' + formatRupiah(row.amount) + (row.description ? '<br>' + esc(row.description) : '') + '</p>\
    <div class="field"><label>Jenis catatan</label><select name="kind">' + kinds.map(function (k) {
      return '<option value="' + k[0] + '"' + (k[0] === (row.kind || '') ? ' selected' : '') + '>' + k[1] + '</option>';
    }).join('') + '</select></div>\
    <p class="hint">Saldo awal dan penyesuaian tidak dihitung di laporan ataupun infaq. Saldo kantong tidak berubah.</p>\
    <button class="btn btn-primary btn-block" type="submit">Simpan Jenis</button>\
    <button class="btn btn-danger btn-block" type="button" style="margin-top:12px">Batalkan transaksi ini</button>',
    async function (d) {
      await Api.setEntryKind(type, id, d.kind);
      Modal.close(); Toast.success('Jenis catatan diperbarui.'); Router.refresh();
    });
  form.querySelector('.btn-danger').onclick = function () {
    confirmReverse_(function (reason) { return type === 'INCOME' ? Api.reverseIncome(id, reason) : Api.reverseExpense(id, reason); });
  };
}

/** Dipakai bersama oleh Income/Expense/Transfer. */
function confirmReverse_(call) {
  Forms.open('Batalkan Transaksi', '\
    <p class="hint">Saldo kantong dikembalikan seperti sebelum transaksi ini. Catatannya tetap tersimpan sebagai riwayat.</p>\
    <div class="field"><label>Alasan (opsional)</label><input type="text" name="reason"></div>\
    <button class="btn btn-danger btn-block" type="submit">Ya, batalkan</button>',
    async function (d) {
      await call(d.reason);
      Modal.close(); Toast.success('Transaksi dibatalkan.'); Router.refresh();
    });
}

var PageIncome = buildLedgerPage_({ type: 'INCOME', title: 'Income', idField: 'incomeId', load: function () { return Api.incomes({ includeReversed: true }); } });
var PageExpense = buildLedgerPage_({ type: 'EXPENSE', title: 'Expense', idField: 'expenseId', load: function () { return Api.expenses({ includeReversed: true }); } });
