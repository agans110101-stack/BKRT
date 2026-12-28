/**
 * dashboard.js
 */
var PageDashboard = {
  async render(root) {
    root.innerHTML = '<div class="skeleton" style="height:150px;margin-bottom:20px"></div><div class="grid grid-3"><div class="skeleton" style="height:110px"></div><div class="skeleton" style="height:110px"></div><div class="skeleton" style="height:110px"></div></div>';
    var data = await Api.dashboard();
    Store.accounts = data.accounts;
    var todo = attentionItems_(data);

    root.innerHTML = '\
      <div class="hero">\
        <div class="hero-label">Kekayaan Bersih</div>\
        <div class="hero-value ' + (data.netWorth >= 0 ? 'money-pos' : 'money-neg') + '">' + formatRupiah(data.netWorth) + '</div>\
        <div class="hero-meta">\
          <div class="hero-meta-item">Saldo kantong<span class="money">' + formatRupiah(data.totalBalance) + '</span></div>\
          <div class="hero-meta-item">Investasi<span class="money">' + formatRupiah(data.totalInvestment) + '</span></div>\
          <div class="hero-meta-item">Piutang<span class="money">' + formatRupiah(data.totalReceivable) + '</span></div>\
          <div class="hero-meta-item">Utang<span class="money' + (data.totalDebt ? ' money-neg' : '') + '">' + formatRupiah(data.totalDebt) + '</span></div>\
        </div>\
      </div>\
      <div class="grid grid-3 section">\
        ' + statCard_('Income bulan ini', data.incomeThisMonth, data.trend.map(function (b) { return b.income; })) + '\
        ' + statCard_('Expense bulan ini', data.expenseThisMonth, data.trend.map(function (b) { return b.expense; })) + '\
        ' + statCard_('Sisa bulan ini', data.cashFlow, data.trend.map(function (b) { return b.income - b.expense; })) + '\
      </div>' +
      (todo.length ? '<section class="section"><h2>Perlu Perhatian</h2><div class="card todo">' + todo.map(function (t) {
        return '<a class="todo-row" href="' + t.href + '"><span>' + t.text + '</span><span class="todo-go">' + t.action + '</span></a>';
      }).join('') + '</div></section>' : '') + '\
      <section class="section"><h2>Kantong</h2><div class="pouch-row">' + data.accounts.map(function (acc) {
        return '<a class="pouch" href="#/accounts/' + encodeURIComponent(acc.accountId) + '"><div class="pouch-name">' + esc(acc.name) + '</div><div class="pouch-balance">' + formatRupiah(acc.balance) + '</div></a>';
      }).join('') + '</div></section>' + healthSection_(data.health) + '\
      <div class="grid grid-2">\
        <section><h2>Budget Bulan Ini</h2><div class="card">' + budgetRows_(data.budgets) + '</div></section>\
        <section><h2>Income dan Expense</h2><div class="chart-card"><div class="chart-box"><canvas></canvas></div></div></section>\
      </div>';

    Charts.barIncomeExpense(root.querySelector('canvas'), data.trend);
  }
};

/** Hanya hal yang butuh tindakan. Kosong = bagiannya tidak ditampilkan. */
function attentionItems_(d) {
  var items = [];
  var today = todayIso();
  if (today.slice(5) >= '12-25') {
    items.push({ text: 'Akhir tahun: siapkan tutup buku ' + d.year, action: 'Lihat laporan', href: '#/reports' });
  }

  var checked = d.lastReconciledAt ? Math.floor((Date.now() - new Date(d.lastReconciledAt)) / 86400000) : null;
  if (checked === null || checked >= 7) {
    items.push({ text: checked === null ? 'Saldo kantong belum pernah dicocokkan' : 'Saldo terakhir dicocokkan ' + checked + ' hari lalu', action: 'Cocokkan', href: '#/accounts' });
  }
  var due = function (rows, label, href, action) {
    rows.forEach(function (r) {
      var days = daysFromToday(r.dueDate);
      if (days > 7) return;
      items.push({
        text: label + ' ' + esc(r.personName || r.name) + ' ' + formatRupiah(r.remainingAmount || r.amount) + ', ' + (days < 0 ? 'lewat ' + -days + ' hari' : days === 0 ? 'jatuh tempo hari ini' : days + ' hari lagi'),
        action: action, href: href
      });
    });
  };
  due(d.recurring, 'Tagihan', '#/budget', 'Bayar');
  due(d.dueDebts, 'Utang ke', '#/debt-receivable', 'Bayar');
  due(d.dueReceivables, 'Piutang', '#/debt-receivable', 'Tagih');
  if (d.infaqOwed > 0) items.push({ text: 'Infaq belum dibayar ' + formatRupiah(d.infaqOwed), action: 'Lihat', href: '#/infaq' });
  return items;
}

function healthSection_(h) {
  if (!h) return '';
  var months = h.emergencyMonths === null ? '-' : h.emergencyMonths.toLocaleString('id-ID') + ' bulan';
  return '<section class="section"><h2>Kondisi Keuangan</h2><div class="card trio">\
    <div><div class="card-label">Dana darurat</div><div class="card-value mono">' + months + '</div><div class="card-sub">Lama saldo bertahan tanpa pemasukan. Target 3 sampai 6 bulan.</div></div>\
    <div><div class="card-label">Rata-rata per bulan</div><div class="card-value mono">' + formatRupiah(h.monthlyIncome) + '</div><div class="card-sub">Masuk. Keluarnya ' + formatRupiah(h.monthlyExpense) + ', termasuk selisih saldo.</div></div>\
    <div><div class="card-label">Porsi yang tersisa</div><div class="card-value mono">' + (h.savingsRate === null ? '-' : h.savingsRate + '%') + '</div><div class="card-sub">Dari pemasukan ' + h.days + ' hari terakhir. Target minimal 10%.</div></div>\
  </div></section>';
}

/** history: nilai per bulan, yang terakhir bulan ini. */
function statCard_(label, value, history) {
  var bars = history.slice(-6);
  var max = Math.max.apply(null, bars.map(Math.abs)) || 1;
  return '<div class="card stat-card">\
    <div><div class="card-label">' + label + '</div><div class="card-value money">' + formatRupiah(value) + '</div></div>\
    <div class="mini-bars" aria-hidden="true">' + bars.map(function (v) { return '<i' + (v < 0 ? ' class="minus"' : '') + ' style="height:' + Math.round(Math.abs(v) / max * 100) + '%"></i>'; }).join('') + '</div>\
  </div>';
}

/** Dipakai Dashboard dan halaman Budget. actions(b) opsional: tombol di ujung baris. */
function budgetRows_(budgets, actions) {
  if (!budgets.length) return '<div class="empty"><div class="empty-title">Belum ada budget bulan ini</div>' + (actions ? 'Salin dari bulan lalu, atau buat baru.' : '<a href="#/budget">Buat di Budget Bulanan</a>') + '</div>';
  return budgets.map(function (b) {
    return '\
      <div class="progress-row">\
        <div class="progress-name">' + esc(b.categoryName) + '</div>\
        <div class="progress-track"><div class="progress-fill ' + b.status.toLowerCase() + '" style="width:' + Math.min(b.percentage, 100) + '%"></div></div>\
        <div class="progress-figures">' + formatRupiah(b.used) + ' / ' + formatRupiah(b.budgetAmount) + '</div>' + (actions ? actions(b) : '') + '\
      </div>';
  }).join('');
}
