(function () {
  'use strict';
  if (document.body.dataset.page !== 'mobile-banking') return;

  const API_ROOT = String(window.MLT_API_BASE || '/api').replace(/\/+$/, '');
  const mbState = { tab: 'accounts', summary: {}, accounts: [], transactions: [], search: '', provider: '', status: '' };
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = v => String(v ?? '').replace(/[&<>'"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[c]));
  const idOfRow = row => row?._id || row?.id || '';
  const num = v => Number(v || 0) || 0;
  const cash = v => `৳ ${num(v).toFixed(2)}`;
  const dateText = v => { if (!v) return '-'; const d = new Date(v); return Number.isNaN(d.getTime()) ? '-' : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }); };
  const dateInput = v => { if (!v) return ''; const d = new Date(v); return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10); };
  const currentUser = () => { try { return JSON.parse(localStorage.getItem('cms_user') || '{}'); } catch (_) { return {}; } };
  const isAdmin = () => ['admin', 'main admin', 'super admin', 'administrator'].includes(String(currentUser().role || '').toLowerCase()) || currentUser().isAdmin;
  const can = permission => isAdmin() || (Array.isArray(currentUser().permissions) && currentUser().permissions.includes(permission));

  function apiErrorMessage(error) {
    const raw = String(error?.message || error || '').trim();
    const status = Number(error?.status || 0);
    if (status === 401) return 'Your login session has expired. Please sign in again.';
    if (status === 403) return 'You do not have permission to access Mobile Banking.';
    if (status === 404 || /endpoint not found|route not found|cannot get/i.test(raw)) return 'Mobile Banking API is not deployed on the server. Upload the updated backend folder and restart the Node application.';
    if (/failed to fetch|networkerror|load failed|network request failed/i.test(raw)) return 'Cannot connect to the backend server. Check that the Node application is running, the domain/SSL is active, and CORS allows this website.';
    if (/timeout|aborted/i.test(raw)) return 'The backend server did not respond in time. Restart the Node application and check the database connection.';
    return raw || 'Unable to connect to Mobile Banking API';
  }

  async function directRequest(path, options = {}) {
    const token = localStorage.getItem('cms_token');
    const method = (options.method || 'GET').toUpperCase();
    const configured = String(window.MLT_API_BASE || '').trim().replace(/\/+$/, '');
    const sameOriginApi = /^https?:$/i.test(window.location.protocol) ? `${window.location.origin}/api` : '';
    const candidates = [configured, sameOriginApi, API_ROOT, API_ROOT.replace(/\/api$/, '')]
      .filter(Boolean)
      .flatMap(base => base.endsWith('/api') ? [base, base.slice(0, -4)] : [base, `${base}/api`]);
    let lastError = null;

    for (const base of [...new Set(candidates)]) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 20000);
      try {
        const url = `${base}${path}${method === 'GET' ? `${path.includes('?') ? '&' : '?'}_ts=${Date.now()}` : ''}`;
        const response = await fetch(url, {
          ...options,
          cache: 'no-store',
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(options.headers || {})
          }
        });
        const data = await response.json().catch(() => ({}));
        if (response.ok) return data;
        const error = new Error(data.error || data.message || `Request failed (${response.status})`);
        error.status = response.status;
        if (![404, 405].includes(response.status)) throw error;
        lastError = error;
      } catch (error) {
        if (error?.status && ![404, 405].includes(error.status)) throw error;
        lastError = error;
      } finally {
        clearTimeout(timeout);
      }
    }
    throw lastError || new Error('Unable to connect to Mobile Banking API');
  }

  async function request(path, options = {}) {
    try {
      const sharedApi = typeof window.api === 'function' ? window.api : (typeof api === 'function' ? api : null);
      return sharedApi ? await sharedApi(path, options) : await directRequest(path, options);
    } catch (error) {
      const wrapped = new Error(apiErrorMessage(error));
      wrapped.status = error?.status || 0;
      throw wrapped;
    }
  }
  function rowsOf(payload) { return Array.isArray(payload) ? payload : Array.isArray(payload?.data) ? payload.data : []; }
  function notify(message, type = 'success') { if (typeof toast === 'function') return toast(message, type); alert(message); }
  function openDrawer(title, body, onReady) {
    const content = $('#mainModalContent');
    content.innerHTML = `<div class="modal-header"><h5 class="modal-title">${esc(title)}</h5><button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal" aria-label="Close"></button></div><div class="modal-body">${body}</div>`;
    const modal = bootstrap.Modal.getOrCreateInstance($('#mainModal')); modal.show(); if (onReady) onReady(content, modal);
  }
  function closeDrawer() { bootstrap.Modal.getInstance($('#mainModal'))?.hide(); }
  function statusBadge(value) { return `<span class="module-badge ${String(value || '').toLowerCase().replace(/\s+/g, '-')}">${esc(value || '-')}</span>`; }
  function providerShort(provider) { return ({ bKash: 'bK', Nagad: 'N', Rocket: 'R', Upay: 'U', Tap: 'T', Other: 'MFS' })[provider] || 'MFS'; }
  function masked(number) { const v = String(number || ''); return v.length > 6 ? `${v.slice(0, 3)}••••${v.slice(-3)}` : v; }
  function accountOptions(selected = '') { return mbState.accounts.filter(a => a.status !== 'Inactive' || idOfRow(a) === selected).map(a => `<option value="${esc(idOfRow(a))}" ${idOfRow(a) === selected ? 'selected' : ''}>${esc(a.provider)} — ${esc(a.accountName)} (${esc(a.accountNumber)})</option>`).join(''); }

  async function loadSummary() { const response = await request('/mobile-banking/summary'); mbState.summary = response.data || response || {}; }
  async function loadAccounts() { mbState.accounts = rowsOf(await request('/mobile-banking/accounts?page=1&limit=100')); }
  async function loadTransactions() { mbState.transactions = rowsOf(await request('/mobile-banking/transactions?page=1&limit=100')); }
  async function refreshAll() {
    try { await Promise.all([loadSummary(), loadAccounts(), loadTransactions()]); renderSummary(); renderFilters(); renderContent(); }
    catch (error) { notify(error.message, 'error'); $('#mobileBankContent').innerHTML = `<div class="module-empty"><i class="bi bi-exclamation-triangle"></i>${esc(error.message)}</div>`; }
  }
  function renderSummary() {
    const s = mbState.summary;
    $('#mobileBankSummaryCards').innerHTML = `
      <div class="module-summary-card"><div class="module-summary-icon"><i class="bi bi-phone"></i></div><div><small>Active Wallets</small><strong>${num(s.activeAccounts)} / ${num(s.totalAccounts)}</strong></div></div>
      <div class="module-summary-card success"><div class="module-summary-icon"><i class="bi bi-wallet2"></i></div><div><small>Current Balance</small><strong>${cash(s.currentBalance)}</strong></div></div>
      <div class="module-summary-card info"><div class="module-summary-icon"><i class="bi bi-arrow-down-left"></i></div><div><small>Total Credit</small><strong>${cash(s.totalCredit)}</strong></div></div>
      <div class="module-summary-card warning"><div class="module-summary-icon"><i class="bi bi-percent"></i></div><div><small>Total Charges</small><strong>${cash(s.totalCharges)}</strong></div></div>`;
  }
  function renderFilters() {
    const area = $('#mobileBankFilterArea');
    if (mbState.tab === 'accounts') {
      area.innerHTML = `<div class="module-filter-grid"><div><label class="form-label">Search Wallet</label><input class="form-control" id="mbSearch" value="${esc(mbState.search)}" placeholder="Provider, account name or number"></div><div><label class="form-label">Provider</label><select class="form-select" id="mbProvider"><option value="">All Providers</option>${['bKash', 'Nagad', 'Rocket', 'Upay', 'Tap', 'Other'].map(x => `<option ${x === mbState.provider ? 'selected' : ''}>${x}</option>`).join('')}</select></div><div><label class="form-label">Status</label><select class="form-select" id="mbStatus"><option value="">All Status</option><option ${mbState.status === 'Active' ? 'selected' : ''}>Active</option><option ${mbState.status === 'Inactive' ? 'selected' : ''}>Inactive</option></select></div><button class="btn btn-outline-secondary" id="resetMbFilter"><i class="bi bi-x-circle"></i> Reset</button></div>`;
    } else {
      area.innerHTML = `<div class="module-filter-grid"><div><label class="form-label">Search Transaction</label><input class="form-control" id="mbSearch" value="${esc(mbState.search)}" placeholder="Description, reference, counterparty or number"></div><div><label class="form-label">Type</label><select class="form-select" id="mbStatus"><option value="">All Types</option><option ${mbState.status === 'Credit' ? 'selected' : ''}>Credit</option><option ${mbState.status === 'Debit' ? 'selected' : ''}>Debit</option></select></div><div><label class="form-label">Provider</label><select class="form-select" id="mbProvider"><option value="">All Providers</option>${['bKash', 'Nagad', 'Rocket', 'Upay', 'Tap', 'Other'].map(x => `<option ${x === mbState.provider ? 'selected' : ''}>${x}</option>`).join('')}</select></div><button class="btn btn-outline-secondary" id="resetMbFilter"><i class="bi bi-x-circle"></i> Reset</button></div>`;
    }
    $('#mbSearch').addEventListener('input', e => { mbState.search = e.target.value; renderContent(); });
    $('#mbProvider').addEventListener('change', e => { mbState.provider = e.target.value; renderContent(); });
    $('#mbStatus').addEventListener('change', e => { mbState.status = e.target.value; renderContent(); });
    $('#resetMbFilter').addEventListener('click', () => { mbState.search = ''; mbState.provider = ''; mbState.status = ''; renderFilters(); renderContent(); });
  }
  function walletActions(row) {
    const id = idOfRow(row);
    return `<div class="wallet-actions"><button class="btn btn-sm btn-outline-secondary" data-mb-action="statement" data-id="${id}"><i class="bi bi-list-ul"></i> Statement</button>${can('mobile_banking.create') ? `<button class="btn btn-sm btn-outline-success" data-mb-action="transaction" data-id="${id}"><i class="bi bi-plus-lg"></i> Transaction</button>` : ''}${can('mobile_banking.edit') ? `<button class="btn btn-sm btn-outline-primary" data-mb-action="edit-account" data-id="${id}"><i class="bi bi-pencil"></i></button>` : ''}${can('mobile_banking.delete') ? `<button class="btn btn-sm btn-outline-danger" data-mb-action="delete-account" data-id="${id}"><i class="bi bi-trash3"></i></button>` : ''}</div>`;
  }
  function renderContent() {
    const q = mbState.search.toLowerCase();
    if (mbState.tab === 'accounts') {
      const rows = mbState.accounts.filter(a => (!q || [a.provider, a.accountName, a.accountNumber, a.accountType].some(v => String(v || '').toLowerCase().includes(q))) && (!mbState.provider || a.provider === mbState.provider) && (!mbState.status || a.status === mbState.status));
      $('#mobileBankContent').innerHTML = `<div class="wallet-grid">${rows.map(a => `<article class="wallet-card"><div class="wallet-head"><div class="wallet-provider"><div class="wallet-logo">${esc(providerShort(a.provider))}</div><div><h4>${esc(a.provider)} • ${esc(a.accountType)}</h4><p>${esc(a.accountName)} • ${esc(masked(a.accountNumber))}</p></div></div>${statusBadge(a.status)}</div><div class="wallet-balance"><small>Available Balance</small><strong>${cash(a.currentBalance)}</strong></div><div class="wallet-metrics"><div><span>Credit</span><b>${cash(a.totalCredit)}</b></div><div><span>Debit</span><b>${cash(a.totalDebit)}</b></div><div><span>Charges</span><b>${cash(a.totalCharges)}</b></div></div>${walletActions(a)}</article>`).join('') || `<div class="module-empty" style="grid-column:1/-1"><i class="bi bi-phone"></i>No wallet accounts found</div>`}</div>`;
    } else {
      const rows = mbState.transactions.filter(t => {
        const account = t.account || {}; return (!q || [t.description, t.referenceNo, t.counterpartyName, t.counterpartyNumber, t.category, account.accountNumber].some(v => String(v || '').toLowerCase().includes(q))) && (!mbState.provider || account.provider === mbState.provider) && (!mbState.status || t.type === mbState.status);
      });
      $('#mobileBankContent').innerHTML = `<div class="module-table-wrap"><table class="module-table"><thead><tr><th>Date</th><th>Wallet</th><th>Type</th><th>Category</th><th>Description / Counterparty</th><th>Amount</th><th>Charge</th><th>Balance</th><th class="text-end">Actions</th></tr></thead><tbody>${rows.map(t => { const account = t.account || {}; return `<tr><td>${dateText(t.date)}<small>${esc(t.referenceNo || '-')}</small></td><td><strong>${esc(account.provider || '-')}</strong><small>${esc(account.accountNumber || '-')}</small></td><td>${statusBadge(t.type)}</td><td>${esc(t.category)}</td><td>${esc(t.description)}<small>${esc(t.counterpartyName || '')} ${esc(t.counterpartyNumber || '')}</small></td><td><strong>${cash(t.amount)}</strong></td><td>${cash(t.charge)}</td><td>${cash(t.balanceAfter)}</td><td><div class="module-row-actions">${can('mobile_banking.edit') ? `<button class="btn btn-sm btn-outline-primary" data-mb-action="edit-transaction" data-id="${idOfRow(t)}"><i class="bi bi-pencil-square"></i></button>` : ''}${can('mobile_banking.delete') ? `<button class="btn btn-sm btn-outline-danger" data-mb-action="delete-transaction" data-id="${idOfRow(t)}"><i class="bi bi-trash3"></i></button>` : ''}</div></td></tr>`; }).join('') || `<tr><td colspan="9"><div class="module-empty"><i class="bi bi-arrow-left-right"></i>No transactions found</div></td></tr>`}</tbody></table></div>`;
    }
  }
  function setTab(tab) {
    mbState.tab = tab; mbState.search = ''; mbState.provider = ''; mbState.status = '';
    $$('[data-mobile-bank-tab]').forEach(button => button.classList.toggle('active', button.dataset.mobileBankTab === tab));
    $('#mobileBankPanelTitle').textContent = tab === 'accounts' ? 'Wallet Accounts' : 'Mobile Banking Transactions';
    $('#mobileBankPanelSubtitle').textContent = tab === 'accounts' ? 'Mobile financial service accounts and live balances' : 'Credit, debit, charges and transaction references';
    renderFilters(); renderContent();
  }
  function bindForm(content, handler) {
    const form = content.querySelector('#mobileBankEntityForm');
    form.addEventListener('submit', async e => { e.preventDefault(); const button = e.submitter || form.querySelector('[type="submit"]'); button.disabled = true; try { await handler(new FormData(form)); } catch (error) { notify(error.message, 'error'); } finally { button.disabled = false; } });
  }
  function formFooter(label) { return `<div class="modal-action-footer"><button class="btn btn-secondary" type="button" data-bs-dismiss="modal">Cancel</button><button class="btn btn-primary" type="submit"><i class="bi bi-check-circle"></i> ${label}</button></div>`; }
  function accountForm(row = {}) {
    const editing = !!idOfRow(row);
    openDrawer(editing ? 'Edit Mobile Banking Account' : 'Add Mobile Banking Account', `<form id="mobileBankEntityForm"><div class="module-form-section"><h4><i class="bi bi-phone"></i> Wallet Account</h4><div class="row g-3"><div class="col-md-4"><label class="form-label">Provider</label><select class="form-select" name="provider" required><option value="">Select provider</option>${['bKash', 'Nagad', 'Rocket', 'Upay', 'Tap', 'Other'].map(x => `<option ${row.provider === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div><div class="col-md-4"><label class="form-label">Account Type</label><select class="form-select" name="accountType">${['Personal', 'Merchant', 'Agent', 'Corporate', 'Other'].map(x => `<option ${row.accountType === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div><div class="col-md-4"><label class="form-label">Status</label><select class="form-select" name="status"><option ${row.status !== 'Inactive' ? 'selected' : ''}>Active</option><option ${row.status === 'Inactive' ? 'selected' : ''}>Inactive</option></select></div><div class="col-md-6"><label class="form-label">Account Name</label><input class="form-control" name="accountName" value="${esc(row.accountName || '')}" required></div><div class="col-md-6"><label class="form-label">Account Number</label><input class="form-control" name="accountNumber" value="${esc(row.accountNumber || '')}" required></div><div class="col-md-6"><label class="form-label">Opening Balance</label><input class="form-control" type="number" step="0.01" name="openingBalance" value="${num(row.openingBalance)}"></div><div class="col-md-6"><label class="form-label">Note</label><input class="form-control" name="note" value="${esc(row.note || '')}"></div></div></div>${formFooter(editing ? 'Update Wallet' : 'Save Wallet')}</form>`, content => bindForm(content, async fd => { const payload = Object.fromEntries(fd.entries()); payload.openingBalance = num(payload.openingBalance); await request(`/mobile-banking/accounts${editing ? `/${idOfRow(row)}` : ''}`, { method: editing ? 'PUT' : 'POST', body: JSON.stringify(payload) }); notify(editing ? 'Wallet updated' : 'Wallet added'); closeDrawer(); await refreshAll(); }));
  }
  function transactionForm(row = {}, fixedAccountId = '') {
    const editing = !!idOfRow(row); const selectedAccount = fixedAccountId || idOfRow(row.account);
    openDrawer(editing ? 'Edit Mobile Banking Transaction' : 'Add Mobile Banking Transaction', `<form id="mobileBankEntityForm"><div class="module-form-section"><h4><i class="bi bi-arrow-left-right"></i> Transaction Information</h4><div class="row g-3"><div class="col-md-8"><label class="form-label">Wallet Account</label><select class="form-select" name="account" ${fixedAccountId ? 'disabled' : ''} required><option value="">Select wallet</option>${accountOptions(selectedAccount)}</select>${fixedAccountId ? `<input type="hidden" name="account" value="${esc(fixedAccountId)}">` : ''}</div><div class="col-md-4"><label class="form-label">Date</label><input class="form-control" type="date" name="date" value="${dateInput(row.date) || new Date().toISOString().slice(0, 10)}" required></div><div class="col-md-4"><label class="form-label">Type</label><select class="form-select" name="type" id="mbTransactionType"><option ${row.type !== 'Debit' ? 'selected' : ''}>Credit</option><option ${row.type === 'Debit' ? 'selected' : ''}>Debit</option></select></div><div class="col-md-4"><label class="form-label">Category</label><select class="form-select" name="category" id="mbTransactionCategory">${['Receive Money', 'Cash In', 'Send Money', 'Cash Out', 'Payment', 'Mobile Recharge', 'Refund', 'Adjustment'].map(x => `<option ${row.category === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div><div class="col-md-4"><label class="form-label">Amount</label><input class="form-control" type="number" min="0.01" step="0.01" name="amount" value="${num(row.amount)}" required></div><div class="col-md-4"><label class="form-label">Service Charge</label><input class="form-control" type="number" min="0" step="0.01" name="charge" value="${num(row.charge)}"></div><div class="col-md-4"><label class="form-label">Reference / TrxID</label><input class="form-control" name="referenceNo" value="${esc(row.referenceNo || '')}"></div><div class="col-md-4"><label class="form-label">Counterparty Name</label><input class="form-control" name="counterpartyName" value="${esc(row.counterpartyName || '')}"></div><div class="col-md-4"><label class="form-label">Counterparty Number</label><input class="form-control" name="counterpartyNumber" value="${esc(row.counterpartyNumber || '')}"></div><div class="col-md-8"><label class="form-label">Description</label><input class="form-control" name="description" value="${esc(row.description || '')}" required></div><div class="col-12"><label class="form-label">Note</label><textarea class="form-control" name="note">${esc(row.note || '')}</textarea></div></div></div>${formFooter(editing ? 'Update Transaction' : 'Save Transaction')}</form>`, content => {
      const category = $('#mbTransactionCategory', content); const type = $('#mbTransactionType', content);
      category.addEventListener('change', () => { type.value = ['Receive Money', 'Cash In', 'Refund'].includes(category.value) ? 'Credit' : ['Send Money', 'Cash Out', 'Payment', 'Mobile Recharge'].includes(category.value) ? 'Debit' : type.value; });
      bindForm(content, async fd => { const payload = Object.fromEntries(fd.entries()); payload.amount = num(payload.amount); payload.charge = num(payload.charge); const accountId = payload.account; if (!accountId) throw new Error('Wallet account is required'); const endpoint = editing ? `/mobile-banking/accounts/${idOfRow(row.account)}/transactions/${idOfRow(row)}` : `/mobile-banking/accounts/${accountId}/transactions`; await request(endpoint, { method: editing ? 'PUT' : 'POST', body: JSON.stringify(payload) }); notify(editing ? 'Transaction updated' : 'Transaction added'); closeDrawer(); await refreshAll(); });
    });
  }
  async function showStatement(account) {
    try {
      const response = await request(`/mobile-banking/accounts/${idOfRow(account)}/transactions?page=1&limit=100`); const rows = rowsOf(response);
      openDrawer(`${account.provider} Wallet Statement`, `<div class="module-detail-grid"><div><span>Account Name</span><strong>${esc(account.accountName)}</strong></div><div><span>Account Number</span><strong>${esc(account.accountNumber)}</strong></div><div><span>Opening Balance</span><strong>${cash(account.openingBalance)}</strong></div><div><span>Current Balance</span><strong>${cash(account.currentBalance)}</strong></div><div><span>Total Credit</span><strong>${cash(account.totalCredit)}</strong></div><div><span>Total Debit + Charges</span><strong>${cash(num(account.totalDebit) + num(account.totalCharges))}</strong></div></div><div class="module-table-wrap mt-3"><table class="module-table"><thead><tr><th>Date</th><th>Type</th><th>Category</th><th>Description</th><th>Amount</th><th>Charge</th><th>Balance</th></tr></thead><tbody>${rows.map(t => `<tr><td>${dateText(t.date)}<small>${esc(t.referenceNo || '-')}</small></td><td>${statusBadge(t.type)}</td><td>${esc(t.category)}</td><td>${esc(t.description)}<small>${esc(t.counterpartyName || '')} ${esc(t.counterpartyNumber || '')}</small></td><td>${cash(t.amount)}</td><td>${cash(t.charge)}</td><td>${cash(t.balanceAfter)}</td></tr>`).join('') || '<tr><td colspan="7">No transactions</td></tr>'}</tbody></table></div><div class="modal-action-footer"><button class="btn btn-secondary" data-bs-dismiss="modal">Close</button>${can('mobile_banking.print') ? `<button class="btn btn-dark" type="button" id="printMobileStatement"><i class="bi bi-printer"></i> Print</button>` : ''}</div>`, content => $('#printMobileStatement', content)?.addEventListener('click', () => printStatement(account, rows)));
    } catch (error) { notify(error.message, 'error'); }
  }
  function printStatement(account, rows) {
    const html = `<!doctype html><html><head><title>Mobile Banking Statement</title><style>body{font-family:Arial;padding:28px;color:#111827}h1{margin:0}p{color:#475569}.summary{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:18px 0}.summary div{border:1px solid #ddd;padding:10px;border-radius:8px}.summary small{display:block;color:#64748b}.summary strong{font-size:16px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #dbe3ec;padding:8px;text-align:left}th{background:#0f172a;color:#fff}@media print{body{padding:0}}</style></head><body><h1>MS LITON TRADERS</h1><p>${esc(account.provider)} Mobile Banking Statement — ${esc(account.accountName)} (${esc(account.accountNumber)})</p><div class="summary"><div><small>Opening Balance</small><strong>${cash(account.openingBalance)}</strong></div><div><small>Total Credit</small><strong>${cash(account.totalCredit)}</strong></div><div><small>Total Debit</small><strong>${cash(account.totalDebit)}</strong></div><div><small>Total Charges</small><strong>${cash(account.totalCharges)}</strong></div><div><small>Current Balance</small><strong>${cash(account.currentBalance)}</strong></div><div><small>Transactions</small><strong>${num(account.transactionCount)}</strong></div></div><table><thead><tr><th>Date</th><th>Type</th><th>Category</th><th>Description</th><th>Amount</th><th>Charge</th><th>Balance</th></tr></thead><tbody>${rows.map(t => `<tr><td>${dateText(t.date)}</td><td>${esc(t.type)}</td><td>${esc(t.category)}</td><td>${esc(t.description)} ${esc(t.referenceNo || '')}</td><td>${cash(t.amount)}</td><td>${cash(t.charge)}</td><td>${cash(t.balanceAfter)}</td></tr>`).join('') || '<tr><td colspan="7">No transactions</td></tr>'}</tbody></table><script>window.onload=()=>window.print()<\/script></body></html>`;
    const w = window.open('', '_blank'); if (!w) return notify('Popup blocked', 'error'); w.document.write(html); w.document.close();
  }
  async function deleteAccount(account) { if (!confirm('Delete this mobile banking account?')) return; try { await request(`/mobile-banking/accounts/${idOfRow(account)}`, { method: 'DELETE' }); notify('Wallet deleted'); await refreshAll(); } catch (error) { notify(error.message, 'error'); } }
  async function deleteTransaction(row) { if (!confirm('Delete this mobile banking transaction? Balance will be recalculated.')) return; try { await request(`/mobile-banking/accounts/${idOfRow(row.account)}/transactions/${idOfRow(row)}`, { method: 'DELETE' }); notify('Transaction deleted'); await refreshAll(); } catch (error) { notify(error.message, 'error'); } }

  function initMobileBankingPage() {
    if (window.__permissionBlocked) return;
    $$('[data-mobile-bank-tab]').forEach(button => button.addEventListener('click', () => setTab(button.dataset.mobileBankTab)));
    $('#newMobileBankAccountBtn')?.addEventListener('click', () => accountForm());
    $('#newMobileBankTransactionBtn')?.addEventListener('click', () => { if (!mbState.accounts.length) return notify('Add a wallet account first.', 'error'); transactionForm(); });
    $('#refreshMobileBankBtn')?.addEventListener('click', refreshAll);
    $('#mobileBankContent')?.addEventListener('click', async event => {
      const button = event.target.closest('[data-mb-action]'); if (!button) return;
      const account = mbState.accounts.find(a => idOfRow(a) === button.dataset.id);
      const transaction = mbState.transactions.find(t => idOfRow(t) === button.dataset.id);
      if (button.dataset.mbAction === 'statement' && account) await showStatement(account);
      if (button.dataset.mbAction === 'transaction' && account) transactionForm({}, idOfRow(account));
      if (button.dataset.mbAction === 'edit-account' && account) accountForm(account);
      if (button.dataset.mbAction === 'delete-account' && account) await deleteAccount(account);
      if (button.dataset.mbAction === 'edit-transaction' && transaction) transactionForm(transaction);
      if (button.dataset.mbAction === 'delete-transaction' && transaction) await deleteTransaction(transaction);
    });
    refreshAll();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initMobileBankingPage);
  } else {
    initMobileBankingPage();
  }
})();

