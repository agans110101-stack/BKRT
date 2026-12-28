/**
 * charts.js
 * Wrapper tipis di atas Chart.js supaya semua chart konsisten dengan tema.
 */
var Charts = (function () {
  var palette = {
    brass: '#1F66F2',
    navy: '#0F2147',
    grid: 'rgba(11,23,48,0.06)',
    text: '#5A6A85'
  };

  Chart.defaults.font.family = "'Figtree', sans-serif";
  Chart.defaults.font.size = 11;
  Chart.defaults.color = palette.text;

  var short = new Intl.NumberFormat('id-ID', { notation: 'compact', maximumFractionDigits: 1 });

  function barIncomeExpense(canvas, buckets) {
    return new Chart(canvas, {
      type: 'bar',
      data: {
        labels: buckets.map(function (b) { return b.label; }),
        datasets: [
          { label: 'Income', data: buckets.map(function (b) { return b.income; }), backgroundColor: palette.brass, borderRadius: 6 },
          { label: 'Expense', data: buckets.map(function (b) { return b.expense; }), backgroundColor: palette.navy, borderRadius: 6 }
        ]
      },
      options: baseOptions_()
    });
  }

  /** Batang mendatar untuk membandingkan nama: kantong, kategori. */
  function barNamed(canvas, rows, nameField, valueField, color) {
    return new Chart(canvas, {
      type: 'bar',
      data: { labels: rows.map(function (r) { return r[nameField]; }), datasets: [{ data: rows.map(function (r) { return r[valueField]; }), backgroundColor: color, borderRadius: 4, maxBarThickness: 18 }] },
      options: baseOptions_(true)
    });
  }

  function lineSeries(canvas, buckets, field, color) {
    return new Chart(canvas, {
      type: 'line',
      data: {
        labels: buckets.map(function (b) { return b.label; }),
        datasets: [{ data: buckets.map(function (b) { return b[field]; }), borderColor: color, backgroundColor: color + '22', fill: true, tension: 0.3, pointRadius: 2 }]
      },
      options: baseOptions_(false, true)
    });
  }

  function baseOptions_(horizontal, noLegend) {
    var font = { family: "'Figtree', sans-serif" };
    var value = { grid: { color: palette.grid }, ticks: { font: font, maxTicksLimit: 6, callback: function (v) { return short.format(v); } } };
    var name = { grid: { display: false }, ticks: { font: font } };
    return {
      indexAxis: horizontal ? 'y' : 'x',
      maintainAspectRatio: false,
      scales: horizontal ? { x: value, y: name } : { x: name, y: value },
      plugins: {
        legend: { display: !horizontal && !noLegend, labels: { font: font, boxWidth: 10 } },
        tooltip: { callbacks: { label: function (c) { return (c.dataset.label ? c.dataset.label + ': ' : '') + formatRupiah(c.raw); } } }
      }
    };
  }

  return { barIncomeExpense: barIncomeExpense, barNamed: barNamed, lineSeries: lineSeries, palette: palette };
})();
