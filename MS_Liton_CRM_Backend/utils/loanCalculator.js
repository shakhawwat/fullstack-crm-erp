// Flat business interest; money is validated and calculated in integer paisa.
function error(message, statusCode = 400) { return Object.assign(new Error(message), { statusCode }); }
function cents(value, label = 'Amount', positive = false) {
  if (value === '' || value === null || value === undefined || typeof value === 'boolean') throw error(`${label} is required`);
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0 || amount > 1e10 || (positive && amount <= 0) || Math.abs(amount * 100 - Math.round(amount * 100)) > 0.0001) throw error(`${label} must be ${positive ? 'positive' : 'non-negative'} with at most two decimals`);
  return Math.round(amount * 100);
}
function date(value, label) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || '').slice(0, 10))) throw error(`${label} is required`);
  const key = String(value).slice(0, 10), result = new Date(`${key}T00:00:00+06:00`);
  if (!Number.isFinite(+result) || new Date(+result + 21600000).toISOString().slice(0, 10) !== key) throw error(`${label} is invalid`);
  return result;
}
function today(now = new Date()) { return new Date(+date(new Date(+now + 21600000).toISOString().slice(0, 10), 'Today')); }
function calculate(body) {
  const principal = cents(body.principalAmount, 'Principal', true);
  const interestEnabled = body.interestEnabled === true;
  let interest = 0, rate = 0;
  const interestType = interestEnabled ? body.interestType : 'NONE';
  if (interestEnabled) {
    if (interestType === 'FIXED') interest = cents(body.interestAmount, 'Fixed interest');
    else if (interestType === 'PERCENTAGE') {
      rate = Number(body.interestRate);
      if (!Number.isFinite(rate) || rate < 0 || rate > 1000) throw error('Interest rate must be between 0 and 1000');
      interest = Math.round(principal * rate / 100);
    } else throw error('Choose fixed or percentage interest');
  }
  const startDate = date(body.startDate, 'Start date'), maturityDate = date(body.maturityDate, 'Maturity date');
  if (maturityDate < startDate) throw error('Maturity date cannot precede start date');
  const total = principal + interest;
  if (total > 1e12) throw error('Total payable is too large');
  const installmentEnabled = body.installmentEnabled === true;
  let installments = [], installmentAmount = 0;
  if (installmentEnabled) {
    const frequency = body.installmentFrequency;
    if (!['Weekly', 'Monthly', 'Quarterly', 'Custom'].includes(frequency)) throw error('Invalid installment frequency');
    installmentAmount = cents(body.installmentAmount, 'Installment amount', true);
    const count = Math.ceil(total / installmentAmount);
    if (count > 600) throw error('Maximum 600 installments');
    if (frequency === 'Custom' && (!Array.isArray(body.customDueDates) || body.customDueDates.length !== count)) throw error(`Provide ${count} custom due dates`);
    for (let i = 0; i < count; i++) {
      let due;
      if (frequency === 'Custom') due = date(body.customDueDates[i], 'Installment due date');
      else {
        const origin = new Date(+startDate + 21600000), target = new Date(origin);
        if (frequency === 'Weekly') target.setUTCDate(origin.getUTCDate() + 7 * (i + 1));
        else {
          target.setUTCDate(1); target.setUTCMonth(origin.getUTCMonth() + (i + 1) * (frequency === 'Quarterly' ? 3 : 1));
          const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
          target.setUTCDate(Math.min(origin.getUTCDate(), last));
        }
        due = date(target.toISOString().slice(0, 10), 'Installment due date');
      }
      if (due < startDate || due > maturityDate || (i && due <= installments[i - 1].dueDate)) throw error('Installment dates must increase between start and maturity dates');
      installments.push({ installmentNumber: i + 1, dueDate: due, amount: Math.min(installmentAmount, total - i * installmentAmount) / 100 });
    }
  }
  return { principalAmount: principal / 100, interestEnabled, interestType, interestRate: rate, interestAmount: interest / 100, totalPayable: total / 100, startDate, maturityDate, installmentEnabled, installmentFrequency: installmentEnabled ? body.installmentFrequency : '', installmentAmount: installmentAmount / 100, numberOfInstallments: installments.length, installments };
}
function balances(loan, payments, now = new Date()) {
  const paid = payments.filter(p => p.kind === 'REPAYMENT').reduce((sum, p) => sum + cents(p.amount), 0);
  const total = cents(loan.totalPayable), outstanding = total - paid;
  if (outstanding < 0) throw error('Loan ledger is overpaid', 409);
  const cutoff = today(now);
  const status = loan.cancelled ? 'Cancelled' : outstanding === 0 ? 'Paid' : new Date(loan.maturityDate) < cutoff ? 'Overdue' : paid > 0 ? 'Partially Paid' : 'Active';
  let remaining = paid;
  const installments = (loan.installments || []).map(row => {
    const amount = cents(row.amount), allocated = Math.min(amount, remaining); remaining -= allocated;
    return { ...row, paidAmount: allocated / 100, balance: (amount - allocated) / 100, status: loan.cancelled ? 'Cancelled' : allocated === amount ? 'Paid' : new Date(row.dueDate) < cutoff ? 'Overdue' : allocated ? 'Partial' : 'Pending' };
  });
  return { paidAmount: paid / 100, outstandingAmount: outstanding / 100, status, installments };
}
module.exports = { error, cents, date, today, calculate, balances };
