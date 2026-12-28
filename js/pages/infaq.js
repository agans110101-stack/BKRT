/**
 * infaq.js
 * Kewajiban infaq 2,5% dari income biasa (saldo awal & penyesuaian tidak kena).
 * Bisa disaring per bulan Hijriah. "Bayar Infaq" memotong saldo dan mencatat expense.
 */
var INFAQ_RATE = 0.025;
var hijriFormat = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { month: 'numeric', year: 'numeric' });
var HIJRI_MONTHS = ['Muharram', 'Safar', 'Rabiul Awal', 'Rabiul Akhir', 'Jumadil Awal', 'Jumadil Akhir', 'Rajab', 'Syaban', 'Ramadan', 'Syawal', 'Zulkaidah', 'Zulhijah'];

function hijriMonth(dateStr) {
  var p = {};
  hijriFormat.formatToParts(parseDate_(dateStr)).forEach(function (x) { p[x.type] = x.value; });
  return HIJRI_MONTHS[Number(p.month) - 1] + ' ' + p.year;
}

var PageInfaq = {
  async render(root) {
    root.innerHTML = '<div class="content-header"><h1>Infaq</h1></div><div class="skeleton" style="height:300px"></div>';
    var all = (await Promise.all([Api.incomes({}), Store.ensureAccounts()]))[0].filter(function (r) { return !r.kind; });
    all.forEach(function (r) { r.hijri = hijriMonth(r.date); r.paid = r.infaqStatus === 'DONE'; r.infaq = Number(r.amount) * INFAQ_RATE; });
    var owed = function (rows) { return Math.round(rows.filter(function (r) { return !r.paid; }).reduce(function (s, r) { return s + r.infaq; }, 0)); };
    var months = all.map(function (r) { return r.hijri; }).filter(function (m, i, a) { return a.indexOf(m) === i; });

    root.innerHTML = '\
      <div class="content-header">\
        <div><h1>Infaq</h1><p class="hint" style="margin:6px 0 0">2,5% dari income. Sekarang bulan ' + hijriMonth(todayIso()) + '.</p></div>\
        <div class="header-figure"><span>Belum dibayar</span><span class="money" style="color:var(--orange-text)">' + formatRupiah(owed(all)) + '</span></div>\
      </div>\
      <div class="filter-bar">\
        <div class="field"><label>Bulan Hijriah</label><select data-month><option value="">Semua</option>' + months.map(function (m) { return '<option>' + m + '</option>'; }).join('') + '</select></div>\
        <div class="field"><label>Status</label><select data-status><option value="">Semua</option><option value="0">Belum dibayar</option><option value="1">Lunas</option></select></div>\
        <div class="filter-actions">\
          <button class="btn btn-ghost btn-sm" data-mark disabled>Tandai lunas saja</button>\
          <button class="btn btn-primary btn-sm" data-pay disabled>Bayar Infaq</button>\
        </div>\
      </div>\
      <div class="card"><div class="table-wrap"><table class="ledger">\
        <thead><tr><th><input type="checkbox" data-all aria-label="Pilih semua yang belum dibayar"></th><th>Tanggal</th><th>Bulan Hijriah</th><th>Sumber</th><th class="num">Income</th><th class="num">Infaq</th><th>Status</th></tr></thead>\
        <tbody></tbody>\
      </table></div></div>';

    var q = function (s) { return root.querySelector(s); };
    var tbody = q('tbody');
    var selected = function () {
      var ids = Array.from(tbody.querySelectorAll('[data-check]:checked')).map(function (c) { return c.dataset.check; });
      return all.filter(function (r) { return ids.indexOf(r.incomeId) !== -1; });
    };
    var sync = function () {
      var rows = selected();
      q('[data-mark]').disabled = q('[data-pay]').disabled = !rows.length;
      q('[data-pay]').textContent = rows.length ? 'Bayar Infaq ' + formatRupiah(owed(rows)) : 'Bayar Infaq';
    };

    function draw() {
      var rows = all.filter(function (r) {
        return (!q('[data-month]').value || r.hijri === q('[data-month]').value) && (!q('[data-status]').value || r.paid === (q('[data-status]').value === '1'));
      });
      q('[data-all]').checked = false;
      tbody.innerHTML = rows.length ? rows.map(function (r) {
        return '<tr>\
          <td>' + (r.paid ? '' : '<input type="checkbox" data-check="' + esc(r.incomeId) + '" aria-label="Pilih ' + esc(r.source || r.incomeId) + '">') + '</td>\
          <td class="nowrap">' + formatDateShort(r.date) + '</td>\
          <td class="nowrap">' + r.hijri + '</td>\
          <td>' + esc(r.source || r.description || '-') + '</td>\
          <td class="num money">' + formatRupiah(r.amount) + '</td>\
          <td class="num money">' + formatRupiah(r.infaq) + '</td>\
          <td>' + (r.paid ? '<button class="stamp stamp-paid stamp-btn" data-undo="' + esc(r.incomeId) + '" title="Ubah ke belum dibayar">Lunas</button>' : '<span class="stamp stamp-unpaid">Belum</span>') + '</td>\
        </tr>';
      }).join('') : '<tr><td colspan="7"><div class="empty"><div class="empty-title">Tidak ada data</div>Coba ubah filter.</div></td></tr>';
      sync();
      tbody.querySelectorAll('[data-undo]').forEach(function (b) {
        b.onclick = function () {
          Forms.open('Ubah ke Belum Dibayar', '<p class="hint">Hanya mengubah statusnya. Kalau tadi dibayar lewat tombol Bayar Infaq, batalkan juga expense-nya di halaman Expense.</p><button class="btn btn-primary btn-block" type="submit">Ubah Status</button>',
            async function () { await Api.markInfaqNotYet(b.dataset.undo); Modal.close(); Router.refresh(); });
        };
      });
    }

    tbody.addEventListener('change', sync);
    q('[data-all]').onchange = function () {
      tbody.querySelectorAll('[data-check]').forEach(function (c) { c.checked = q('[data-all]').checked; });
      sync();
    };
    q('[data-month]').onchange = q('[data-status]').onchange = draw;
    draw();

    q('[data-pay]').onclick = function () {
      var rows = selected();
      Forms.open('Bayar Infaq', '\
        <p class="hint">' + rows.length + ' income, total infaq <strong class="money">' + formatRupiah(owed(rows)) + '</strong>. Dicatat sebagai expense Sosial & Donasi dan memotong saldo kantong.</p>' +
        Forms.dateField() + '\
        <div class="field"><label>Dari Kantong</label><select name="accountId" required>' + Forms.accountOptions() + '</select></div>\
        <div class="field"><label>Catatan</label><input type="text" name="description" value="Infaq ' + hijriMonth(todayIso()) + '"></div>\
        <button class="btn btn-primary btn-block" type="submit">Bayar</button>',
        async function (d) {
          var res = await Api.payInfaq(Object.assign(d, { incomeIds: rows.map(function (r) { return r.incomeId; }) }));
          Modal.close(); Toast.success('Infaq ' + formatRupiah(res.amount) + ' tercatat.'); Router.refresh();
        });
    };
    q('[data-mark]').onclick = function () {
      var rows = selected();
      Forms.open('Tandai Lunas', '<p class="hint">Untuk infaq yang sudah dibayar dan sudah tercatat sebagai expense. Saldo kantong tidak berubah.</p><button class="btn btn-primary btn-block" type="submit">Tandai ' + rows.length + ' Lunas</button>',
        async function () {
          for (var i = 0; i < rows.length; i++) await Api.markInfaqDone(rows[i].incomeId);
          Modal.close(); Toast.success('Ditandai lunas.'); Router.refresh();
        });
    };
  }
};
