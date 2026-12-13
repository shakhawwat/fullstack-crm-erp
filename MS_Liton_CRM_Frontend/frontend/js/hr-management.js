(function () {
  'use strict';
  if (document.body.dataset.page !== 'hr-management') return;

  const API_ROOT = String(window.MLT_API_BASE || '/api').replace(/\/+$/, '');
  const hrState = { tab: 'employees', summary: {}, employees: [], attendance: [], leaves: [], payroll: [], search: '', status: '', department: '', month: new Date().toISOString().slice(0, 7) };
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
    if (status === 403) return 'You do not have permission to access HR Management.';
    if (status === 404 || /endpoint not found|route not found|cannot get/i.test(raw)) return 'HR Management API is not deployed on the server. Upload the updated backend folder and restart the Node application.';
    if (/failed to fetch|networkerror|load failed|network request failed/i.test(raw)) return 'Cannot connect to the backend server. Check that the Node application is running, the domain/SSL is active, and CORS allows this website.';
    if (/timeout|aborted/i.test(raw)) return 'The backend server did not respond in time. Restart the Node application and check the database connection.';
    return raw || 'Unable to connect to HR API';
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
        let data = null;
        try { data = await response.json(); } catch (_) { data = null; }
        if (response.ok && data && typeof data === 'object') return data;
        const error = new Error(data?.error || data?.message || `Request failed (${response.status})`);
        error.status = response.ok ? 404 : response.status;
        if (![404, 405].includes(error.status)) throw error;
        lastError = error;
      } catch (error) {
        if (error?.status && ![404, 405].includes(error.status)) throw error;
        lastError = error;
      } finally {
        clearTimeout(timeout);
      }
    }
    throw lastError || new Error('Unable to connect to HR API');
  }

  async function request(path, options = {}) {
    try {
      return await directRequest(path, options);
    } catch (error) {
      const wrapped = new Error(apiErrorMessage(error));
      wrapped.status = error?.status || 0;
      throw wrapped;
    }
  }
  function rowsOf(payload) { return Array.isArray(payload) ? payload : Array.isArray(payload?.data) ? payload.data : []; }
  function notify(message, type = 'success') {
    if (typeof toast === 'function') return toast(message, type);
    alert(message);
  }
  function openDrawer(title, body, onReady) {
    const content = $('#mainModalContent');
    content.innerHTML = `<div class="modal-header"><h5 class="modal-title">${esc(title)}</h5><button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal" aria-label="Close"></button></div><div class="modal-body">${body}</div>`;
    const modal = bootstrap.Modal.getOrCreateInstance($('#mainModal'));
    modal.show();
    if (onReady) onReady(content, modal);
  }
  function closeDrawer() { bootstrap.Modal.getInstance($('#mainModal'))?.hide(); }
  function statusBadge(value) { return `<span class="module-badge ${String(value || '').toLowerCase().replace(/\s+/g, '-')}">${esc(value || '-')}</span>`; }
  function employeeName(row) { const e = row?.employee || {}; return e.name || 'Unknown Employee'; }
  function employeeId(row) { const e = row?.employee || {}; return e.employeeId || '-'; }
  function employeeOptions(selected = '') {
    return hrState.employees.map(e => `<option value="${esc(idOfRow(e))}" ${idOfRow(e) === selected ? 'selected' : ''}>${esc(e.employeeId)} — ${esc(e.name)} (${esc(e.department)})</option>`).join('');
  }

  async function loadEmployees() {
    const response = await request('/hr/employees?page=1&limit=100');
    hrState.employees = rowsOf(response);
  }
  async function loadSummary() {
    const response = await request(`/hr/summary?month=${encodeURIComponent(hrState.month)}`);
    hrState.summary = response.data || response || {};
  }
  async function loadTabData() {
    if (hrState.tab === 'employees') return loadEmployees();
    if (!hrState.employees.length) await loadEmployees();
    if (hrState.tab === 'attendance') hrState.attendance = rowsOf(await request('/hr/attendance?page=1&limit=100'));
    if (hrState.tab === 'leaves') hrState.leaves = rowsOf(await request('/hr/leaves?page=1&limit=100'));
    if (hrState.tab === 'payroll') hrState.payroll = rowsOf(await request(`/hr/payroll?page=1&limit=100&month=${encodeURIComponent(hrState.month)}`));
  }
  function renderSummary() {
    const s = hrState.summary;
    $('#hrSummaryCards').innerHTML = `
      <div class="module-summary-card"><div class="module-summary-icon"><i class="bi bi-people"></i></div><div><small>Active Employees</small><strong>${num(s.activeEmployees)} / ${num(s.totalEmployees)}</strong></div></div>
      <div class="module-summary-card success"><div class="module-summary-icon"><i class="bi bi-calendar-check"></i></div><div><small>Present Today</small><strong>${num(s.presentToday)}</strong></div></div>
      <div class="module-summary-card warning"><div class="module-summary-icon"><i class="bi bi-calendar2-minus"></i></div><div><small>Pending Leave</small><strong>${num(s.pendingLeaves)}</strong></div></div>
      <div class="module-summary-card info"><div class="module-summary-icon"><i class="bi bi-cash-stack"></i></div><div><small>${esc(s.payrollMonth || hrState.month)} Payroll</small><strong>${cash(s.payrollTotal)}</strong></div></div>`;
  }
  function filteredEmployees() {
    const q = hrState.search.toLowerCase();
    return hrState.employees.filter(e => (!q || [e.employeeId, e.name, e.phone, e.email, e.department, e.designation].some(v => String(v || '').toLowerCase().includes(q))) && (!hrState.status || e.status === hrState.status) && (!hrState.department || e.department === hrState.department));
  }
  function renderFilters() {
    const departments = [...new Set(hrState.employees.map(e => e.department).filter(Boolean))].sort();
    const area = $('#hrFilterArea');
    if (hrState.tab === 'employees') {
      area.innerHTML = `<div class="module-filter-grid"><div><label class="form-label">Search Employee</label><input class="form-control" id="hrSearch" value="${esc(hrState.search)}" placeholder="ID, name, phone, department or designation"></div><div><label class="form-label">Department</label><select class="form-select" id="hrDepartment"><option value="">All Departments</option>${departments.map(x => `<option ${x === hrState.department ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></div><div><label class="form-label">Status</label><select class="form-select" id="hrStatus"><option value="">All Status</option>${['Active', 'Inactive', 'Resigned', 'Terminated'].map(x => `<option ${x === hrState.status ? 'selected' : ''}>${x}</option>`).join('')}</select></div><button class="btn btn-outline-secondary" id="resetHrFilter"><i class="bi bi-x-circle"></i> Reset</button></div>`;
      $('#hrSearch').addEventListener('input', e => { hrState.search = e.target.value; renderContent(); });
      $('#hrDepartment').addEventListener('change', e => { hrState.department = e.target.value; renderContent(); });
      $('#hrStatus').addEventListener('change', e => { hrState.status = e.target.value; renderContent(); });
      $('#resetHrFilter').addEventListener('click', () => { hrState.search = ''; hrState.department = ''; hrState.status = ''; renderFilters(); renderContent(); });
    } else if (hrState.tab === 'payroll') {
      area.innerHTML = `<div class="module-filter-grid"><div><label class="form-label">Payroll Month</label><input class="form-control" type="month" id="hrMonth" value="${esc(hrState.month)}"></div><div><label class="form-label">Status</label><select class="form-select" id="hrStatus"><option value="">All Status</option>${['Draft', 'Paid', 'Hold'].map(x => `<option ${x === hrState.status ? 'selected' : ''}>${x}</option>`).join('')}</select></div><div></div><button class="btn btn-outline-secondary" id="resetHrFilter"><i class="bi bi-x-circle"></i> Reset</button></div>`;
      $('#hrMonth').addEventListener('change', async e => { hrState.month = e.target.value || new Date().toISOString().slice(0, 7); await refreshAll(); });
      $('#hrStatus').addEventListener('change', e => { hrState.status = e.target.value; renderContent(); });
      $('#resetHrFilter').addEventListener('click', () => { hrState.status = ''; renderFilters(); renderContent(); });
    } else {
      area.innerHTML = `<div class="module-filter-grid"><div><label class="form-label">Search Employee</label><input class="form-control" id="hrSearch" value="${esc(hrState.search)}" placeholder="Employee name or ID"></div><div><label class="form-label">Status</label><select class="form-select" id="hrStatus"><option value="">All Status</option>${(hrState.tab === 'attendance' ? ['Present', 'Absent', 'Late', 'Half Day', 'Leave'] : ['Pending', 'Approved', 'Rejected', 'Cancelled']).map(x => `<option ${x === hrState.status ? 'selected' : ''}>${x}</option>`).join('')}</select></div><div></div><button class="btn btn-outline-secondary" id="resetHrFilter"><i class="bi bi-x-circle"></i> Reset</button></div>`;
      $('#hrSearch').addEventListener('input', e => { hrState.search = e.target.value; renderContent(); });
      $('#hrStatus').addEventListener('change', e => { hrState.status = e.target.value; renderContent(); });
      $('#resetHrFilter').addEventListener('click', () => { hrState.search = ''; hrState.status = ''; renderFilters(); renderContent(); });
    }
  }
  function actions(type, row) {
    const id = idOfRow(row);
    return `<div class="module-row-actions">
      <button class="btn btn-sm btn-outline-secondary" data-hr-action="view" data-type="${type}" data-id="${id}" title="View"><i class="bi bi-eye"></i></button>
      ${can('hr.edit') ? `<button class="btn btn-sm btn-outline-primary" data-hr-action="edit" data-type="${type}" data-id="${id}" title="Edit"><i class="bi bi-pencil-square"></i></button>` : ''}
      ${can('hr.delete') ? `<button class="btn btn-sm btn-outline-danger" data-hr-action="delete" data-type="${type}" data-id="${id}" title="Delete"><i class="bi bi-trash3"></i></button>` : ''}
    </div>`;
  }
  function renderContent() {
    const q = hrState.search.toLowerCase();
    let html = '';
    if (hrState.tab === 'employees') {
      const rows = filteredEmployees();
      html = `<div class="module-table-wrap"><table class="module-table"><thead><tr><th>Employee</th><th>Department</th><th>Designation</th><th>Join Date</th><th>Salary</th><th>Status</th><th class="text-end">Actions</th></tr></thead><tbody>${rows.map(e => `<tr><td><div class="entity-title"><div class="module-avatar">${esc(String(e.name || 'E').slice(0, 1).toUpperCase())}</div><div><strong>${esc(e.name)}</strong><small>${esc(e.employeeId)} • ${esc(e.phone)}</small></div></div></td><td>${esc(e.department)}</td><td>${esc(e.designation)}<small>${esc(e.employmentType)}</small></td><td>${dateText(e.joinDate)}</td><td>${cash(e.basicSalary)}</td><td>${statusBadge(e.status)}</td><td>${actions('employees', e)}</td></tr>`).join('') || `<tr><td colspan="7"><div class="module-empty"><i class="bi bi-people"></i>No employees found</div></td></tr>`}</tbody></table></div>`;
    } else if (hrState.tab === 'attendance') {
      const rows = hrState.attendance.filter(r => (!q || [employeeName(r), employeeId(r)].some(v => String(v).toLowerCase().includes(q))) && (!hrState.status || r.status === hrState.status));
      html = `<div class="module-table-wrap"><table class="module-table"><thead><tr><th>Date</th><th>Employee</th><th>Status</th><th>Check In</th><th>Check Out</th><th>Overtime</th><th class="text-end">Actions</th></tr></thead><tbody>${rows.map(r => `<tr><td>${dateText(r.date)}</td><td><strong>${esc(employeeName(r))}</strong><small>${esc(employeeId(r))}</small></td><td>${statusBadge(r.status)}</td><td>${esc(r.checkIn || '-')}</td><td>${esc(r.checkOut || '-')}</td><td>${num(r.overtimeHours).toFixed(1)} hrs</td><td>${actions('attendance', r)}</td></tr>`).join('') || `<tr><td colspan="7"><div class="module-empty"><i class="bi bi-calendar-check"></i>No attendance records found</div></td></tr>`}</tbody></table></div>`;
    } else if (hrState.tab === 'leaves') {
      const rows = hrState.leaves.filter(r => (!q || [employeeName(r), employeeId(r)].some(v => String(v).toLowerCase().includes(q))) && (!hrState.status || r.status === hrState.status));
      html = `<div class="module-table-wrap"><table class="module-table"><thead><tr><th>Employee</th><th>Type</th><th>Date Range</th><th>Days</th><th>Reason</th><th>Status</th><th class="text-end">Actions</th></tr></thead><tbody>${rows.map(r => `<tr><td><strong>${esc(employeeName(r))}</strong><small>${esc(employeeId(r))}</small></td><td>${esc(r.leaveType)}</td><td>${dateText(r.startDate)} — ${dateText(r.endDate)}</td><td>${num(r.totalDays)}</td><td>${esc(r.reason)}</td><td>${statusBadge(r.status)}</td><td>${actions('leaves', r)}</td></tr>`).join('') || `<tr><td colspan="7"><div class="module-empty"><i class="bi bi-calendar2-minus"></i>No leave records found</div></td></tr>`}</tbody></table></div>`;
    } else {
      const rows = hrState.payroll.filter(r => (!q || [employeeName(r), employeeId(r)].some(v => String(v).toLowerCase().includes(q))) && (!hrState.status || r.status === hrState.status));
      html = `<div class="module-table-wrap"><table class="module-table"><thead><tr><th>Month</th><th>Employee</th><th>Basic</th><th>Additions</th><th>Deductions</th><th>Net Salary</th><th>Status</th><th class="text-end">Actions</th></tr></thead><tbody>${rows.map(r => `<tr><td><strong>${esc(r.month)}</strong><small>${dateText(r.paymentDate)}</small></td><td><strong>${esc(employeeName(r))}</strong><small>${esc(employeeId(r))}</small></td><td>${cash(r.basicSalary)}</td><td>${cash(num(r.allowances) + num(r.overtimePay) + num(r.bonus))}</td><td>${cash(r.deductions)}</td><td><strong>${cash(r.netSalary)}</strong></td><td>${statusBadge(r.status)}</td><td>${actions('payroll', r)}</td></tr>`).join('') || `<tr><td colspan="8"><div class="module-empty"><i class="bi bi-cash-stack"></i>No payroll records found</div></td></tr>`}</tbody></table></div>`;
    }
    $('#hrContent').innerHTML = html;
  }
  function setTab(tab) {
    hrState.tab = tab; hrState.search = ''; hrState.status = '';
    const meta = { employees: ['Employees', 'Employee directory and employment status'], attendance: ['Attendance', 'Daily attendance, check-in and overtime'], leaves: ['Leave Management', 'Leave requests, approvals and decisions'], payroll: ['Payroll', 'Monthly salary, deductions and payment status'] }[tab];
    $('#hrPanelTitle').textContent = meta[0]; $('#hrPanelSubtitle').textContent = meta[1];
    $('#newHrRecordBtn').innerHTML = `<i class="bi bi-plus-lg"></i> ${tab === 'employees' ? 'Add Employee' : tab === 'attendance' ? 'Add Attendance' : tab === 'leaves' ? 'Add Leave' : 'Add Payroll'}`;
    $$('[data-hr-tab]').forEach(b => b.classList.toggle('active', b.dataset.hrTab === tab));
    refreshTab();
  }
  async function refreshTab() {
    $('#hrContent').innerHTML = '<div class="module-empty"><i class="bi bi-hourglass-split"></i>Loading records...</div>';
    try { await loadTabData(); renderFilters(); renderContent(); }
    catch (error) { $('#hrContent').innerHTML = `<div class="module-empty"><i class="bi bi-exclamation-triangle"></i>${esc(error.message)}</div>`; notify(error.message, 'error'); }
  }
  async function refreshAll() {
    try { await Promise.all([loadEmployees(), loadSummary()]); await loadTabData(); renderSummary(); renderFilters(); renderContent(); }
    catch (error) { notify(error.message, 'error'); }
  }
  function findRow(type, id) { return (type === 'employees' ? hrState.employees : type === 'attendance' ? hrState.attendance : type === 'leaves' ? hrState.leaves : hrState.payroll).find(r => idOfRow(r) === id); }
  function detailBody(type, row) {
    if (type === 'employees') return `<div class="module-detail-grid"><div><span>Employee ID</span><strong>${esc(row.employeeId)}</strong></div><div><span>Name</span><strong>${esc(row.name)}</strong></div><div><span>Phone</span><strong>${esc(row.phone)}</strong></div><div><span>Email</span><strong>${esc(row.email || '-')}</strong></div><div><span>Department</span><strong>${esc(row.department)}</strong></div><div><span>Designation</span><strong>${esc(row.designation)}</strong></div><div><span>Employment Type</span><strong>${esc(row.employmentType)}</strong></div><div><span>Join Date</span><strong>${dateText(row.joinDate)}</strong></div><div><span>Basic Salary</span><strong>${cash(row.basicSalary)}</strong></div><div><span>Status</span><strong>${esc(row.status)}</strong></div><div><span>NID</span><strong>${esc(row.nid || '-')}</strong></div><div><span>Emergency Contact</span><strong>${esc(row.emergencyContactName || '-')} ${esc(row.emergencyContactPhone || '')}</strong></div><div style="grid-column:1/-1"><span>Address</span><strong>${esc(row.address || '-')}</strong></div><div style="grid-column:1/-1"><span>Note</span><strong>${esc(row.note || '-')}</strong></div></div>`;
    if (type === 'attendance') return `<div class="module-detail-grid"><div><span>Employee</span><strong>${esc(employeeName(row))} (${esc(employeeId(row))})</strong></div><div><span>Date</span><strong>${dateText(row.date)}</strong></div><div><span>Status</span><strong>${esc(row.status)}</strong></div><div><span>Check In / Out</span><strong>${esc(row.checkIn || '-')} — ${esc(row.checkOut || '-')}</strong></div><div><span>Overtime</span><strong>${num(row.overtimeHours).toFixed(1)} hours</strong></div><div><span>Note</span><strong>${esc(row.note || '-')}</strong></div></div>`;
    if (type === 'leaves') return `<div class="module-detail-grid"><div><span>Employee</span><strong>${esc(employeeName(row))} (${esc(employeeId(row))})</strong></div><div><span>Leave Type</span><strong>${esc(row.leaveType)}</strong></div><div><span>Date Range</span><strong>${dateText(row.startDate)} — ${dateText(row.endDate)}</strong></div><div><span>Total Days</span><strong>${num(row.totalDays)}</strong></div><div><span>Status</span><strong>${esc(row.status)}</strong></div><div><span>Approved By</span><strong>${esc(row.approvedBy || '-')}</strong></div><div style="grid-column:1/-1"><span>Reason</span><strong>${esc(row.reason)}</strong></div><div style="grid-column:1/-1"><span>Decision Note</span><strong>${esc(row.decisionNote || '-')}</strong></div></div>`;
    return `<div class="module-detail-grid"><div><span>Employee</span><strong>${esc(employeeName(row))} (${esc(employeeId(row))})</strong></div><div><span>Month</span><strong>${esc(row.month)}</strong></div><div><span>Basic Salary</span><strong>${cash(row.basicSalary)}</strong></div><div><span>Allowances</span><strong>${cash(row.allowances)}</strong></div><div><span>Overtime Pay</span><strong>${cash(row.overtimePay)}</strong></div><div><span>Bonus</span><strong>${cash(row.bonus)}</strong></div><div><span>Deductions</span><strong>${cash(row.deductions)}</strong></div><div><span>Net Salary</span><strong>${cash(row.netSalary)}</strong></div><div><span>Status</span><strong>${esc(row.status)}</strong></div><div><span>Payment</span><strong>${esc(row.paymentMethod)} • ${dateText(row.paymentDate)}</strong></div><div style="grid-column:1/-1"><span>Reference / Note</span><strong>${esc(row.referenceNo || '-')} • ${esc(row.note || '-')}</strong></div></div>`;
  }
  function showView(type, row) { openDrawer(`View ${type === 'employees' ? 'Employee' : type === 'attendance' ? 'Attendance' : type === 'leaves' ? 'Leave Request' : 'Payroll'}`, `${detailBody(type, row)}<div class="modal-action-footer"><button class="btn btn-secondary" data-bs-dismiss="modal">Close</button></div>`); }
  function formFooter(label) { return `<div class="modal-action-footer"><button class="btn btn-secondary" type="button" data-bs-dismiss="modal">Cancel</button><button class="btn btn-primary" type="submit"><i class="bi bi-check-circle"></i> ${label}</button></div>`; }
  function employeeForm(row = {}) {
    const editing = !!idOfRow(row);
    openDrawer(editing ? 'Edit Employee' : 'Add Employee', `<form id="hrEntityForm"><div class="module-form-section"><h4><i class="bi bi-person-vcard"></i> Employee Information</h4><div class="row g-3"><div class="col-md-4"><label class="form-label">Employee ID</label><input class="form-control" name="employeeId" value="${esc(row.employeeId || '')}" required></div><div class="col-md-8"><label class="form-label">Full Name</label><input class="form-control" name="name" value="${esc(row.name || '')}" required></div><div class="col-md-4"><label class="form-label">Phone</label><input class="form-control" name="phone" value="${esc(row.phone || '')}" required></div><div class="col-md-4"><label class="form-label">Email</label><input class="form-control" type="email" name="email" value="${esc(row.email || '')}"></div><div class="col-md-4"><label class="form-label">NID</label><input class="form-control" name="nid" value="${esc(row.nid || '')}"></div><div class="col-md-4"><label class="form-label">Department</label><input class="form-control" name="department" value="${esc(row.department || '')}" required></div><div class="col-md-4"><label class="form-label">Designation</label><input class="form-control" name="designation" value="${esc(row.designation || '')}" required></div><div class="col-md-4"><label class="form-label">Employment Type</label><select class="form-select" name="employmentType">${['Permanent', 'Contract', 'Part Time', 'Intern'].map(x => `<option ${row.employmentType === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div><div class="col-md-4"><label class="form-label">Join Date</label><input class="form-control" type="date" name="joinDate" value="${dateInput(row.joinDate) || new Date().toISOString().slice(0, 10)}" required></div><div class="col-md-4"><label class="form-label">Basic Salary</label><input class="form-control" type="number" min="0" step="0.01" name="basicSalary" value="${num(row.basicSalary)}"></div><div class="col-md-4"><label class="form-label">Status</label><select class="form-select" name="status">${['Active', 'Inactive', 'Resigned', 'Terminated'].map(x => `<option ${row.status === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div></div></div><div class="module-form-section"><h4><i class="bi bi-telephone"></i> Contact and Notes</h4><div class="row g-3"><div class="col-md-6"><label class="form-label">Emergency Contact Name</label><input class="form-control" name="emergencyContactName" value="${esc(row.emergencyContactName || '')}"></div><div class="col-md-6"><label class="form-label">Emergency Contact Phone</label><input class="form-control" name="emergencyContactPhone" value="${esc(row.emergencyContactPhone || '')}"></div><div class="col-12"><label class="form-label">Address</label><textarea class="form-control" name="address">${esc(row.address || '')}</textarea></div><div class="col-12"><label class="form-label">Note</label><textarea class="form-control" name="note">${esc(row.note || '')}</textarea></div></div></div>${formFooter(editing ? 'Update Employee' : 'Save Employee')}</form>`, (content) => bindForm(content, async fd => {
      const payload = Object.fromEntries(fd.entries()); payload.basicSalary = num(payload.basicSalary);
      await request(`/hr/employees${editing ? `/${idOfRow(row)}` : ''}`, { method: editing ? 'PUT' : 'POST', body: JSON.stringify(payload) });
      notify(editing ? 'Employee updated' : 'Employee added'); closeDrawer(); await refreshAll();
    }));
  }
  function attendanceForm(row = {}) {
    const editing = !!idOfRow(row); const selected = idOfRow(row.employee);
    openDrawer(editing ? 'Edit Attendance' : 'Add Attendance', `<form id="hrEntityForm"><div class="module-form-section"><h4><i class="bi bi-calendar-check"></i> Attendance Record</h4><div class="row g-3"><div class="col-md-8"><label class="form-label">Employee</label><select class="form-select" name="employee" required><option value="">Select employee</option>${employeeOptions(selected)}</select></div><div class="col-md-4"><label class="form-label">Date</label><input class="form-control" type="date" name="date" value="${dateInput(row.date) || new Date().toISOString().slice(0, 10)}" required></div><div class="col-md-4"><label class="form-label">Status</label><select class="form-select" name="status">${['Present', 'Absent', 'Late', 'Half Day', 'Leave'].map(x => `<option ${row.status === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div><div class="col-md-4"><label class="form-label">Check In</label><input class="form-control" type="time" name="checkIn" value="${esc(row.checkIn || '')}"></div><div class="col-md-4"><label class="form-label">Check Out</label><input class="form-control" type="time" name="checkOut" value="${esc(row.checkOut || '')}"></div><div class="col-md-4"><label class="form-label">Overtime Hours</label><input class="form-control" type="number" min="0" step="0.5" name="overtimeHours" value="${num(row.overtimeHours)}"></div><div class="col-md-8"><label class="form-label">Note</label><input class="form-control" name="note" value="${esc(row.note || '')}"></div></div></div>${formFooter(editing ? 'Update Attendance' : 'Save Attendance')}</form>`, content => bindForm(content, async fd => { const payload = Object.fromEntries(fd.entries()); payload.overtimeHours = num(payload.overtimeHours); await request(`/hr/attendance${editing ? `/${idOfRow(row)}` : ''}`, { method: editing ? 'PUT' : 'POST', body: JSON.stringify(payload) }); notify(editing ? 'Attendance updated' : 'Attendance added'); closeDrawer(); await refreshAll(); }));
  }
  function leaveForm(row = {}) {
    const editing = !!idOfRow(row); const selected = idOfRow(row.employee);
    openDrawer(editing ? 'Edit Leave Request' : 'Add Leave Request', `<form id="hrEntityForm"><div class="module-form-section"><h4><i class="bi bi-calendar2-minus"></i> Leave Information</h4><div class="row g-3"><div class="col-md-8"><label class="form-label">Employee</label><select class="form-select" name="employee" required><option value="">Select employee</option>${employeeOptions(selected)}</select></div><div class="col-md-4"><label class="form-label">Leave Type</label><select class="form-select" name="leaveType">${['Casual', 'Sick', 'Annual', 'Unpaid', 'Other'].map(x => `<option ${row.leaveType === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div><div class="col-md-4"><label class="form-label">Start Date</label><input class="form-control" type="date" name="startDate" value="${dateInput(row.startDate) || new Date().toISOString().slice(0, 10)}" required></div><div class="col-md-4"><label class="form-label">End Date</label><input class="form-control" type="date" name="endDate" value="${dateInput(row.endDate) || new Date().toISOString().slice(0, 10)}" required></div><div class="col-md-4"><label class="form-label">Status</label><select class="form-select" name="status">${['Pending', 'Approved', 'Rejected', 'Cancelled'].map(x => `<option ${row.status === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div><div class="col-12"><label class="form-label">Reason</label><textarea class="form-control" name="reason" required>${esc(row.reason || '')}</textarea></div><div class="col-md-6"><label class="form-label">Approved By</label><input class="form-control" name="approvedBy" value="${esc(row.approvedBy || '')}"></div><div class="col-md-6"><label class="form-label">Decision Note</label><input class="form-control" name="decisionNote" value="${esc(row.decisionNote || '')}"></div></div></div>${formFooter(editing ? 'Update Leave' : 'Save Leave')}</form>`, content => bindForm(content, async fd => { await request(`/hr/leaves${editing ? `/${idOfRow(row)}` : ''}`, { method: editing ? 'PUT' : 'POST', body: JSON.stringify(Object.fromEntries(fd.entries())) }); notify(editing ? 'Leave updated' : 'Leave added'); closeDrawer(); await refreshAll(); }));
  }
  function payrollForm(row = {}) {
    const editing = !!idOfRow(row); const selected = idOfRow(row.employee); const selectedEmployee = hrState.employees.find(e => idOfRow(e) === selected);
    openDrawer(editing ? 'Edit Payroll' : 'Add Payroll', `<form id="hrEntityForm"><div class="module-form-section"><h4><i class="bi bi-cash-stack"></i> Payroll Information</h4><div class="row g-3"><div class="col-md-8"><label class="form-label">Employee</label><select class="form-select" name="employee" id="payrollEmployee" required><option value="">Select employee</option>${employeeOptions(selected)}</select></div><div class="col-md-4"><label class="form-label">Month</label><input class="form-control" type="month" name="month" value="${esc(row.month || hrState.month)}" required></div><div class="col-md-4"><label class="form-label">Basic Salary</label><input class="form-control payroll-calc" type="number" min="0" step="0.01" name="basicSalary" value="${num(row.basicSalary || selectedEmployee?.basicSalary)}"></div><div class="col-md-4"><label class="form-label">Allowances</label><input class="form-control payroll-calc" type="number" min="0" step="0.01" name="allowances" value="${num(row.allowances)}"></div><div class="col-md-4"><label class="form-label">Overtime Pay</label><input class="form-control payroll-calc" type="number" min="0" step="0.01" name="overtimePay" value="${num(row.overtimePay)}"></div><div class="col-md-4"><label class="form-label">Bonus</label><input class="form-control payroll-calc" type="number" min="0" step="0.01" name="bonus" value="${num(row.bonus)}"></div><div class="col-md-4"><label class="form-label">Deductions</label><input class="form-control payroll-calc" type="number" min="0" step="0.01" name="deductions" value="${num(row.deductions)}"></div><div class="col-md-4"><label class="form-label">Net Salary</label><input class="form-control" id="payrollNet" value="${cash(row.netSalary)}" readonly></div><div class="col-md-4"><label class="form-label">Status</label><select class="form-select" name="status">${['Draft', 'Paid', 'Hold'].map(x => `<option ${row.status === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div><div class="col-md-4"><label class="form-label">Payment Method</label><select class="form-select" name="paymentMethod">${['Cash', 'Bank', 'Mobile Banking', 'Other'].map(x => `<option ${row.paymentMethod === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div><div class="col-md-4"><label class="form-label">Payment Date</label><input class="form-control" type="date" name="paymentDate" value="${dateInput(row.paymentDate)}"></div><div class="col-md-6"><label class="form-label">Reference No.</label><input class="form-control" name="referenceNo" value="${esc(row.referenceNo || '')}"></div><div class="col-md-6"><label class="form-label">Note</label><input class="form-control" name="note" value="${esc(row.note || '')}"></div></div></div>${formFooter(editing ? 'Update Payroll' : 'Save Payroll')}</form>`, content => {
      const calc = () => { const f = $('#hrEntityForm'); const val = name => num(f.elements[name].value); $('#payrollNet').value = cash(Math.max(0, val('basicSalary') + val('allowances') + val('overtimePay') + val('bonus') - val('deductions'))); };
      $$('.payroll-calc', content).forEach(x => x.addEventListener('input', calc));
      $('#payrollEmployee', content).addEventListener('change', e => { const emp = hrState.employees.find(x => idOfRow(x) === e.target.value); if (emp && !editing) { content.querySelector('[name="basicSalary"]').value = num(emp.basicSalary); calc(); } }); calc();
      bindForm(content, async fd => { const payload = Object.fromEntries(fd.entries()); ['basicSalary', 'allowances', 'overtimePay', 'bonus', 'deductions'].forEach(k => payload[k] = num(payload[k])); await request(`/hr/payroll${editing ? `/${idOfRow(row)}` : ''}`, { method: editing ? 'PUT' : 'POST', body: JSON.stringify(payload) }); notify(editing ? 'Payroll updated' : 'Payroll added'); closeDrawer(); await refreshAll(); });
    });
  }
  function bindForm(content, handler) {
    $('#hrEntityForm', content).addEventListener('submit', async e => { e.preventDefault(); const button = e.submitter || e.target.querySelector('[type="submit"]'); button.disabled = true; try { await handler(new FormData(e.target)); } catch (error) { notify(error.message, 'error'); } finally { button.disabled = false; } });
  }
  async function deleteRow(type, row) {
    if (!confirm(`Delete this ${type === 'employees' ? 'employee' : type === 'attendance' ? 'attendance record' : type === 'leaves' ? 'leave request' : 'payroll record'}?`)) return;
    try { await request(`/hr/${type}/${idOfRow(row)}`, { method: 'DELETE' }); notify('Record deleted'); await refreshAll(); } catch (error) { notify(error.message, 'error'); }
  }
  function openCurrentForm(row = {}) { if (!can(row && idOfRow(row) ? 'hr.edit' : 'hr.create')) return notify('You do not have permission to perform this action.', 'error'); ({ employees: employeeForm, attendance: attendanceForm, leaves: leaveForm, payroll: payrollForm }[hrState.tab])(row); }

  document.addEventListener('DOMContentLoaded', async () => {
    if (window.__permissionBlocked) return;
    $$('[data-hr-tab]').forEach(button => button.addEventListener('click', () => setTab(button.dataset.hrTab)));
    $('#newEmployeeBtn')?.addEventListener('click', () => { hrState.tab = 'employees'; openCurrentForm(); });
    $('#newHrRecordBtn')?.addEventListener('click', () => openCurrentForm());
    $('#refreshHrBtn')?.addEventListener('click', refreshAll);
    $('#printHrBtn')?.addEventListener('click', () => window.print());
    $('#hrContent')?.addEventListener('click', async event => {
      const button = event.target.closest('[data-hr-action]'); if (!button) return;
      const row = findRow(button.dataset.type, button.dataset.id); if (!row) return;
      if (button.dataset.hrAction === 'view') showView(button.dataset.type, row);
      if (button.dataset.hrAction === 'edit') ({ employees: employeeForm, attendance: attendanceForm, leaves: leaveForm, payroll: payrollForm }[button.dataset.type])(row);
      if (button.dataset.hrAction === 'delete') await deleteRow(button.dataset.type, row);
    });
    await refreshAll();
  });
})();
