/**
 * bankCard.js
 * Kantong digambar seperti kartu ATM bergaya banknya. Bank dikenali dari nama
 * kantong; yang tidak dikenal memakai kartu biru polos. Gambar dibuat dari SVG
 * sendiri, jadi tidak memuat file dari situs bank.
 */
var BankCard = (function () {
  var WAVE_BACK = 'M0 92C36 68 66 70 94 90S150 112 182 90S252 58 320 84V202H0Z';
  var WAVE_FRONT = 'M0 110C48 92 88 98 130 112S224 122 320 100V202H0Z';

  function shape(d, fill) { return '<path d="' + d + '" fill="' + fill + '"/>'; }
  function waves(back, front) { return shape(WAVE_BACK, back) + shape(WAVE_FRONT, front); }
  function arcs() {
    return '<circle cx="292" cy="8" r="120" fill="#fff" opacity=".08"/><circle cx="312" cy="190" r="96" fill="#fff" opacity=".07"/>';
  }
  function rings() {
    var out = '';
    for (var r = 26; r <= 98; r += 12) out += '<circle cx="236" cy="92" r="' + r + '"/>';
    return '<g fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="1.5">' + out + '<rect x="9" y="9" width="302" height="184" rx="10"/></g>';
  }

  // Kantong blu dibedakan warnanya supaya tidak tertukar satu sama lain.
  var BLU = [
    { bg: '#12AFC2', art: waves('#0E93A8', '#08758A') },
    { bg: '#15181D', art: waves('#19B4C6', '#08758A') },
    { bg: '#0B3B66', art: waves('#19B4C6', '#08758A') },
    { bg: '#5B2FD0', art: waves('#19B4C6', '#08758A') }
  ];

  var BRANDS = [
    { match: /\bblu\b/i, mark: 'blu' },
    { match: /\bbsi\b/i, mark: 'BSI', star: true, bg: '#F0A733', dark: true,
      art: shape('M0 0H236C196 66 96 84 0 152Z', '#FFFFFF') + shape('M0 0H104C86 40 44 60 0 74Z', '#12A19A') },
    { match: /\bbca\b/i, mark: 'BCA', bg: '#0B4FA0', art: arcs() },
    { match: /mandiri/i, mark: 'mandiri', bg: '#0A3D73', art: shape('M0 88C90 56 190 124 320 66V82C200 138 96 76 0 106Z', '#F5B324') },
    { match: /\bbri\b/i, mark: 'BRI', bg: '#0A4C97', art: arcs() },
    { match: /\bbni\b/i, mark: 'BNI', bg: '#0A6A74', art: shape('M250 0H320V84Z', '#EE7623') },
    { match: /jago/i, mark: 'Jago', bg: '#C25A06', art: arcs() },
    { match: /sea ?bank/i, mark: 'SeaBank', bg: '#C74A0A', art: arcs() },
    { match: /go-?pay/i, mark: 'GoPay', bg: '#0A7192', art: arcs() },
    { match: /\bovo\b/i, mark: 'OVO', bg: '#4C2A86', art: arcs() },
    { match: /\bdana\b/i, mark: 'DANA', bg: '#0E68C4', art: arcs() },
    { match: /\b(cash|tunai|dompet)\b/i, mark: 'Tunai', cash: true, bg: '#2C5C9E', art: rings() }
  ];
  var OTHER = { mark: '', bg: '#10244A', art: arcs() };

  var CHIP = '<svg class="bank-chip" viewBox="0 0 40 30" aria-hidden="true"><rect x=".75" y=".75" width="38.5" height="28.5" rx="6" fill="#E9C46F" stroke="#A97F2B" stroke-width="1.2"/><path d="M1 10H13M1 20H13M27 10H39M27 20H39M13 1V29M27 1V29" stroke="#A97F2B" stroke-width="1.2" fill="none"/></svg>';
  var STAR = '<svg class="bank-star" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 0l2.4 6.7L19.5 7l-5.6 4.4 2 6.9L10 14.3l-5.9 4 2-6.9L.5 7l7.1-.3z" fill="currentColor"/></svg>';

  function one(acc, bluIndex) {
    var b = BRANDS.filter(function (x) { return x.match.test(acc.name); })[0] || OTHER;
    var look = b.mark === 'blu' ? BLU[bluIndex % BLU.length] : b;
    return '<a class="bank-card' + (b.dark ? ' is-dark-text' : '') + '" href="#/accounts/' + encodeURIComponent(acc.accountId) + '" style="background:' + look.bg + '">\
      <svg class="bank-art" viewBox="0 0 320 202" preserveAspectRatio="none" aria-hidden="true">' + look.art + '</svg>\
      <span class="bank-body">\
        <span class="bank-top">' + (b.cash ? '<span></span>' : CHIP) + '<span class="bank-mark" aria-hidden="true">' + b.mark + (b.star ? STAR : '') + '</span></span>\
        <span><span class="bank-name">' + esc(acc.name) + '</span><span class="bank-balance money">' + formatRupiah(acc.balance) + '</span></span>\
      </span>\
    </a>';
  }

  function list(accounts) {
    var blu = 0;
    return accounts.map(function (a) { return one(a, BRANDS[0].match.test(a.name) ? blu++ : 0); }).join('');
  }

  return { list: list };
})();
