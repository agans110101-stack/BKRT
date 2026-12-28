/**
 * api.js
 * Semua komunikasi ke backend Apps Script lewat sini.
 *
 * PENTING: ganti API_BASE_URL di bawah dengan Web App URL hasil deploy kamu
 * (lihat apps-script/README.md langkah 3).
 */

var API_BASE_URL = 'https://script.google.com/macros/s/AKfycbwIY_bHbmNCsURXIPdxKuibI3-MYwoYJXvrJGq1QlC2LIsYxGyKNtPqOc0Fjnv3Xkb7pw/exec';

var Api = (function () {
  function getToken() {
    return localStorage.getItem('hf_token');
  }
  function setToken(token) {
    if (token) localStorage.setItem('hf_token', token);
    else localStorage.removeItem('hf_token');
  }

  /**
   * Simpan info user (userId, name, role) berdampingan dengan token supaya
   * bisa dipulihkan saat halaman di-refresh -- Store.user cuma variabel di
   * memori JS dan ikut hilang tiap reload, sedangkan token di localStorage
   * tetap ada sehingga sesi tetap "login" tapi tanpa nama.
   */
  function getUser() {
    try { return JSON.parse(localStorage.getItem('hf_user') || 'null'); }
    catch (e) { return null; }
  }
  function setUser(user) {
    if (user) localStorage.setItem('hf_user', JSON.stringify(user));
    else localStorage.removeItem('hf_user');
  }

  /**
   * Semua permintaan lewat POST supaya token tidak ikut tertulis di URL.
   * WAJIB Content-Type text/plain supaya browser tidak mengirim preflight
   * OPTIONS (Apps Script Web App tidak bisa menangani itu).
   */
  function send_(action, params) {
    var body = JSON.stringify(Object.assign({}, params, { action: action, token: getToken() }));
    var attempt = function () {
      return fetch(API_BASE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: body
      });
    };
    // Jaringan putus: coba sekali lagi. Aman, karena requestId-nya sama.
    return attempt().catch(function () {
      return new Promise(function (r) { setTimeout(r, 1200); }).then(attempt);
    }).catch(function () {
      throw new Error('Tidak bisa terhubung ke server. Periksa koneksi internet, lalu coba lagi.');
    }).then(handleResponse_);
  }

  function get(action, params) { return send_(action, params); }

  // Permintaan simpan yang isinya sama persis dan belum dijawab memakai requestId
  // yang sama, jadi klik dua kali atau simpan ulang tidak membuat catatan ganda.
  var pending = {};
  function post(action, payload) {
    var key = action + JSON.stringify(payload || {});
    var id = pending[key] = pending[key] || (Date.now().toString(36) + Math.random().toString(36).slice(2, 12));
    return send_(action, Object.assign({}, payload, { requestId: id })).then(function (data) {
      delete pending[key];
      Store.accounts = []; // saldo berubah, ambil ulang saat dibutuhkan
      return data;
    }, function (err) {
      if (err.code) delete pending[key]; // server menolak = tidak ada yang tersimpan
      throw err;
    });
  }

  function handleResponse_(res) {
    return res.json().catch(function () {
      throw new Error('Jawaban server tidak terbaca. Coba lagi sebentar.');
    }).then(function (json) {
      if (!json.success) {
        if (json.code === 'SESSION_EXPIRED' || json.code === 'UNAUTHORIZED') {
          if (window.Router && Router.goToLogin) Router.goToLogin();
          else { setToken(null); window.location.hash = '#/login'; }
        }
        var err = new Error(json.message || 'Terjadi kesalahan.');
        err.code = json.code;
        throw err;
      }
      return json.data;
    });
  }

  return {
    getToken: getToken,
    setToken: setToken,
    getUser: getUser,
    setUser: setUser,
    get: get,
    post: post,

    login: function (username, password) { return post('login', { username: username, password: password }); },
    logout: function () { return post('logout', {}); },

    dashboard: function () { return get('dashboard'); },
    reportYear: function (year) { return get('reportYear', { year: year }); },
    closeYear: function (year) { return post('closeYear', { year: year }); },
    reopenYear: function (year) { return post('reopenYear', { year: year }); },

    accounts: function () { return get('accounts'); },
    accountDetail: function (accountId) { return get('accountDetail', { accountId: accountId }); },
    createAccount: function (payload) { return post('createAccount', payload); },

    reconcile: function (items) { return post('reconcile', { items: items }); },

    categories: function () { return get('categories'); },

    createEntries: function (type, date, rows) { return post('createEntries', { type: type, date: date, rows: rows }); },
    setEntryKind: function (type, id, kind) { return post('setEntryKind', { type: type, id: id, kind: kind }); },

    incomes: function (filters) { return get('incomes', filters); },
    reverseIncome: function (incomeId, reason) { return post('reverseIncome', { incomeId: incomeId, reason: reason }); },
    markInfaqDone: function (incomeId) { return post('markInfaqDone', { incomeId: incomeId }); },
    markInfaqNotYet: function (incomeId) { return post('markInfaqNotYet', { incomeId: incomeId }); },
    payInfaq: function (payload) { return post('payInfaq', payload); },

    expenses: function (filters) { return get('expenses', filters); },
    readReceipt: function (image) { return get('readReceipt', { image: image }); }, // hanya membaca
    reverseExpense: function (expenseId, reason) { return post('reverseExpense', { expenseId: expenseId, reason: reason }); },

    transfers: function (filters) { return get('transfers', filters); },
    createTransfer: function (payload) { return post('createTransfer', payload); },
    reverseTransfer: function (transferId, reason) { return post('reverseTransfer', { transferId: transferId, reason: reason }); },

    budgets: function (month, year) { return get('budgets', { month: month, year: year }); },
    createBudget: function (payload) { return post('createBudget', payload); },
    updateBudget: function (budgetId, payload) { return post('updateBudget', Object.assign({ budgetId: budgetId }, payload)); },
    copyBudgets: function (month, year) { return post('copyBudgets', { month: month, year: year }); },

    recurring: function () { return get('recurring'); },
    createRecurring: function (payload) { return post('createRecurring', payload); },
    payRecurring: function (payload) { return post('payRecurring', payload); },
    stopRecurring: function (id) { return post('stopRecurring', { recurringId: id }); },

    investments: function (type) { return get('investments', { type: type }); },
    createInvestment: function (payload) { return post('createInvestment', payload); },
    updateGoldPrice: function (pricePerGram) { return post('updateGoldPrice', { pricePerGram: pricePerGram }); },

    debts: function () { return get('debts'); },
    createDebt: function (payload) { return post('createDebt', payload); },
    createDebtPayment: function (payload) { return post('createDebtPayment', payload); },

    setDueDate: function (payload) { return post('setDueDate', payload); },

    receivables: function () { return get('receivables'); },
    createReceivable: function (payload) { return post('createReceivable', payload); },
    createReceivablePayment: function (payload) { return post('createReceivablePayment', payload); }
  };
})();
