const mongoose = require('mongoose');
const crypto = require('crypto');
const Loan = require('../models/loan');
const Payment = require('../models/loanPayment');
const Operation = require('../models/loanOperation');
const BankAccount = require('../models/bankAccount');
const MobileAccount = require('../models/mobileAccount');
const BankTransaction = require('../models/bankTransaction');
const MobileTransaction = require('../models/mobileTransaction');
const { recalculateAccount } = require('../routes/bankRoutes');
const { recalculateMobileAccount } = require('../routes/mobileBankingRoutes');
const { withTransaction, useSession } = require('./transaction');
const { error, cents, date, calculate, balances, today } = require('./loanCalculator');
const { escapeRegex } = require('./pagination');
const partyModels = { CUSTOMER: require('../models/customer'), SUPPLIER: require('../models/supplier'), MISTRI: require('../models/mistri'), EMPLOYEE: require('../models/employee') };
const operator = user => String(user.name || user.email || user._id);
const reference = prefix => `${prefix}-${new Date(Date.now() + 21600000).toISOString().slice(0,10).replace(/-/g,'')}-${new mongoose.Types.ObjectId()}`;
async function partyInfo(body, session) {
  if (!['OTHER', ...Object.keys(partyModels)].includes(body.partyType)) throw error('Invalid party type');
  if (body.partyType === 'OTHER') {
    if (!String(body.partyName || '').trim()) throw error('Party name is required');
    return { partyType: 'OTHER', party: null, partyName: String(body.partyName).trim(), phone: String(body.phone || '').trim(), address: String(body.address || '').trim() };
  }
  if (!mongoose.isValidObjectId(body.party)) throw error('Select a valid party');
  const row = await useSession(partyModels[body.partyType].findById(body.party).lean(), session);
  if (!row) throw error('Party not found', 404);
  return { partyType: body.partyType, party: row._id, partyName: row.name, phone: row.phone || '', address: row.address || '' };
}
async function accountInfo(body, session) {
  const method = body.paymentMethod;
  if (!['Cash', 'Bank', 'Mobile Banking'].includes(method)) throw error('Choose Cash, Bank or Mobile Banking');
  const result = { paymentMethod: method, bankAccount: null, mobileBankingAccount: null };
  if (method !== 'Cash') {
    const key = method === 'Bank' ? 'bankAccount' : 'mobileBankingAccount';
    if (!mongoose.isValidObjectId(body[key])) throw error('A valid account is required');
    const model = method === 'Bank' ? BankAccount : MobileAccount;
    const account = await useSession(model.findById(body[key]), session);
    if (!account || account.status !== 'Active') throw error('Account must exist and be active');
    result[key] = account._id;
  }
  return result;
}
async function move(loan, body, amount, kind, direction, user, session, extra = {}) {
  const account = await accountInfo(body, session);
  const payment = new Payment({ loan: loan._id, paymentNumber: reference('LP'), kind, amount, paymentDirection: direction, paymentDate: date(body.paymentDate || body.startDate || new Date(Date.now()+21600000).toISOString().slice(0,10), 'Payment date'), ...account, reference: String(body.reference || ''), notes: String(body.notes || ''), createdBy: operator(user), ...extra });
  const txBody = { sourceLoan: loan._id, type: direction === 'IN' ? 'Credit' : 'Debit', amount, date: payment.paymentDate, description: `Loan ${loan.loanNumber} — ${kind}`, referenceNo: payment.paymentNumber, createdBy: operator(user), note: payment.notes };
  if (account.paymentMethod === 'Bank') {
    const tx = new BankTransaction({ ...txBody, bankAccount: account.bankAccount, paymentMethod: 'Bank' });
    await tx.save({ session }); payment.bankTransaction = tx._id;
    const balance = await recalculateAccount(account.bankAccount, session);
    tx.balanceAfter = balance.currentBalance;
    await tx.save({ session });
  } else if (account.paymentMethod === 'Mobile Banking') {
    const tx = new MobileTransaction({ ...txBody, account: account.mobileBankingAccount, category: direction === 'IN' ? 'Receive Money' : 'Payment', charge: 0, counterpartyName: loan.partyName });
    await tx.save({ session }); payment.mobileTransaction = tx._id;
    await recalculateMobileAccount(account.mobileBankingAccount, session);
  }
  await payment.save({ session });
  return payment;
}
async function details(id, session = null) {
  const loan = await useSession(Loan.findById(id).lean(), session);
  if (!loan) throw error('Loan not found', 404);
  const payments = await useSession(Payment.find({ loan: id }).sort({ paymentDate: 1, _id: 1 }).populate('bankAccount', 'bankName accountName accountNumber').populate('mobileBankingAccount', 'provider accountName accountNumber').lean(), session);
  return { ...loan, ...balances(loan, payments), payments };
}
async function mutate(req, action, work) {
  const supplied = String(req.headers['idempotency-key'] || '').trim();
  if (!/^[a-zA-Z0-9_-]{8,128}$/.test(supplied)) throw error('An Idempotency-Key of 8–128 letters, numbers, underscores or hyphens is required');
  const key = `${req.user._id}:${supplied}`;
  const hash = crypto.createHash('sha256').update(JSON.stringify([action, req.params.id || '', req.body])).digest('hex');
  async function previous(session) {
    const existing = await useSession(Operation.findOne({ key }).lean(), session);
    if (existing && existing.hash !== hash) throw error('Idempotency key was already used for a different request', 409);
    return existing;
  }
  let receipt = await previous(null);
  if (!receipt) {
    try {
      receipt = await withTransaction(async session => {
        // Never use the legacy standalone fallback for new financial writes.
        if (!session) throw error('Loan financial writes require MongoDB replica-set transaction support', 503);
        const found = await previous(session);
        if (found) return found;
        const result = await work(session);
        const doc = new Operation({ key, hash, ...result });
        await doc.save({ session });
        return doc;
      });
    } catch (err) {
      if (err.code !== 11000) throw err;
      receipt = await previous(null);
      if (!receipt) throw err;
    }
  }
  return details(receipt.loan);
}
async function create(req) {
  return mutate(req, 'create', async session => {
    const body = req.body;
    if (!['GIVEN', 'TAKEN'].includes(body.loanType)) throw error('Choose Loan Given or Loan Taken');
    const calculated = calculate(body);
    if (calculated.startDate > today()) throw error('Start date cannot be in the future because funds are recorded immediately');
    const loan = new Loan({ loanNumber: reference('LN'), loanType: body.loanType, ...calculated, ...await partyInfo(body, session), ...await accountInfo(body, session), purpose: String(body.purpose || ''), notes: String(body.notes || ''), createdBy: operator(req.user), audit: [{ action: 'Created', operator: operator(req.user), date: new Date() }] });
    await loan.save({ session });
    const payment = await move(loan, body, loan.principalAmount, 'INITIAL', loan.loanType === 'GIVEN' ? 'OUT' : 'IN', req.user, session, { principalAmount: loan.principalAmount, interestAmount: 0 });
    return { loan: loan._id, payment: payment._id };
  });
}
async function locked(id, session) {
  const loan = await Loan.findOneAndUpdate({ _id: id }, { $inc: { version: 1 } }, { new: true, session });
  if (!loan) throw error('Loan not found', 404);
  if (loan.cancelled) throw error('Cancelled loans cannot be changed');
  return loan;
}
async function repay(req) {
  return mutate(req, 'payment', async session => {
    const loan = await locked(req.params.id, session);
    const history = await useSession(Payment.find({ loan: loan._id }).lean(), session);
    const financial = balances(loan.toObject(), history);
    const amount = cents(req.body.amount, 'Payment', true);
    if (amount > cents(financial.outstandingAmount)) throw error(`Payment exceeds outstanding amount (${financial.outstandingAmount.toFixed(2)})`);
    const paymentDate = date(req.body.paymentDate, 'Payment date');
    if (paymentDate < loan.startDate || paymentDate > today()) throw error('Payment date must be between start date and today');
    const principalRemaining = Math.max(0, cents(loan.principalAmount) - cents(financial.paidAmount));
    const principal = Math.min(amount, principalRemaining);
    const payment = await move(loan, req.body, amount / 100, 'REPAYMENT', loan.loanType === 'GIVEN' ? 'IN' : 'OUT', req.user, session, { principalAmount: principal / 100, interestAmount: (amount - principal) / 100 });
    loan.audit.push({ action: 'Payment', operator: operator(req.user), date: new Date(), notes: payment.paymentNumber });
    await loan.save({ session });
    return { loan: loan._id, payment: payment._id };
  });
}
async function reverseInitial(loan, history, req, session) {
  const reversed = new Set(history.filter(p => p.reverses).map(p => String(p.reverses)));
  for (const initial of history.filter(p => p.kind === 'INITIAL' && !reversed.has(String(p._id)))) {
    await move(loan, { ...initial, paymentDate: new Date(Date.now()+21600000).toISOString().slice(0,10), notes: String(req.body.reason || 'Financial edit reversal') }, initial.amount, 'REVERSAL', initial.paymentDirection === 'IN' ? 'OUT' : 'IN', req.user, session, { reverses: initial._id, principalAmount: initial.amount, interestAmount: 0 });
  }
}
async function edit(req) {
  return mutate(req, 'edit', async session => {
    const loan = await locked(req.params.id, session);
    const history = await useSession(Payment.find({ loan: loan._id }).lean(), session);
    const body = req.body;
    const financialKeys = ['principalAmount','interestEnabled','interestType','interestRate','interestAmount','startDate','maturityDate','installmentEnabled','installmentFrequency','installmentAmount','customDueDates'];
    const financialEdit = financialKeys.some(k => Object.prototype.hasOwnProperty.call(body, k));
    if (financialEdit && history.some(p => p.kind === 'REPAYMENT')) throw error('Financial fields and dates are locked after repayment');
    if (body.loanType !== undefined || body.paymentMethod !== undefined || body.bankAccount !== undefined || body.mobileBankingAccount !== undefined) throw error('Loan type and original funding account cannot be changed');
    if (body.partyType !== undefined) Object.assign(loan, await partyInfo(body, session));
    if (financialEdit) {
      const merged = { ...loan.toObject(), startDate: new Date(+loan.startDate+21600000).toISOString().slice(0,10), maturityDate: new Date(+loan.maturityDate+21600000).toISOString().slice(0,10), customDueDates: loan.installments.map(i => new Date(+i.dueDate+21600000).toISOString().slice(0,10)), ...body };
      const calculated = calculate(merged);
      if (calculated.principalAmount !== loan.principalAmount) {
        await reverseInitial(loan, history, req, session);
        await move(loan, { ...loan.toObject(), paymentDate: new Date(Date.now()+21600000).toISOString().slice(0,10) }, calculated.principalAmount, 'INITIAL', loan.loanType === 'GIVEN' ? 'OUT' : 'IN', req.user, session, { principalAmount: calculated.principalAmount, interestAmount: 0 });
      }
      Object.assign(loan, calculated);
    }
    for (const k of ['purpose','notes']) if (body[k] !== undefined) loan[k] = String(body[k]);
    if (loan.partyType === 'OTHER') for (const k of ['partyName','phone','address']) if (body[k] !== undefined) loan[k] = String(body[k]).trim();
    if (!loan.partyName) throw error('Party name is required');
    loan.audit.push({ action: 'Edited', operator: operator(req.user), date: new Date() });
    await loan.save({ session });
    return { loan: loan._id };
  });
}
async function cancel(req) {
  return mutate(req, 'cancel', async session => {
    const loan = await locked(req.params.id, session);
    if (!String(req.body.reason || '').trim()) throw error('Cancellation reason is required');
    const history = await useSession(Payment.find({ loan: loan._id }).lean(), session);
    if (history.some(p => p.kind === 'REPAYMENT')) throw error('A loan with repayments cannot be cancelled; settle it through repayment instead');
    await reverseInitial(loan, history, req, session);
    loan.cancelled = true;
    loan.audit.push({ action: 'Cancelled with reversal', operator: operator(req.user), date: new Date(), notes: String(req.body.reason) });
    await loan.save({ session });
    return { loan: loan._id };
  });
}
function pipeline(query = {}) {
  const match = {};
  for (const key of ['loanType','partyType']) if (query[key]) match[key] = query[key];
  if (query.party && mongoose.isValidObjectId(query.party)) match.party = new mongoose.Types.ObjectId(query.party);
  if (query.search) { const rx = new RegExp(escapeRegex(String(query.search).slice(0,200)), 'i'); match.$or = ['loanNumber','partyName','phone'].map(k => ({ [k]: rx })); }
  const start = query.startDate || query.start_date, end = query.endDate || query.end_date;
  if (start || end) { match.startDate = {}; if (start) match.startDate.$gte = date(start, 'From date'); if (end) match.startDate.$lte = new Date(+date(end, 'To date') + 86399999); }
  return [
    { $match: match },
    { $lookup: { from: Payment.collection.name, let: { loanId: '$_id' }, pipeline: [{ $match: { $expr: { $and: [{ $eq: ['$loan','$$loanId'] }, { $eq: ['$kind','REPAYMENT'] }] } } }, { $group: { _id: null, amount: { $sum: '$amount' }, principal: { $sum: '$principalAmount' }, interest: { $sum: '$interestAmount' } } }], as: 'repayments' } },
    { $set: { paidAmount: { $round: [{ $ifNull: [{ $arrayElemAt: ['$repayments.amount',0] },0] },2] }, principalPaid: { $ifNull: [{ $arrayElemAt: ['$repayments.principal',0] },0] }, interestPaid: { $ifNull: [{ $arrayElemAt: ['$repayments.interest',0] },0] } } },
    { $set: { outstandingAmount: { $round: [{ $subtract: ['$totalPayable','$paidAmount'] },2] } } },
    { $set: { status: { $switch: { branches: [ { case: '$cancelled', then: 'Cancelled' }, { case: { $lte: ['$outstandingAmount',0] }, then: 'Paid' }, { case: { $lt: ['$maturityDate',today()] }, then: 'Overdue' }, { case: { $gt: ['$paidAmount',0] }, then: 'Partially Paid' } ], default: 'Active' } } } },
    ...(query.status ? [{ $match: { status: query.status } }] : []),
    ...(String(query.overdue) === 'true' ? [{ $match: { status: 'Overdue' } }] : []),
    { $unset: ['repayments'] },
  ];
}
function summaryGroup() {
  const sumIf = (condition, value) => ({ $sum: { $cond: [condition, value, 0] } });
  const given = { $and: [{ $eq: ['$loanType','GIVEN'] }, { $ne: ['$status','Cancelled'] }] }, taken = { $and: [{ $eq: ['$loanType','TAKEN'] }, { $ne: ['$status','Cancelled'] }] };
  return { $group: { _id: null, principalGiven: sumIf(given,'$principalAmount'), principalTaken: sumIf(taken,'$principalAmount'), outstandingReceivable: sumIf(given,'$outstandingAmount'), outstandingPayable: sumIf(taken,'$outstandingAmount'), interestReceivable: sumIf(given,{ $subtract: ['$interestAmount','$interestPaid'] }), interestPayable: sumIf(taken,{ $subtract: ['$interestAmount','$interestPaid'] }), totalReceived: sumIf(given,'$paidAmount'), totalPaid: sumIf(taken,'$paidAmount'), overdueLoans: sumIf({ $eq: ['$status','Overdue'] },1), overdueAmount: sumIf({ $eq: ['$status','Overdue'] },'$outstandingAmount') } };
}
const emptySummary = { principalGiven:0, principalTaken:0, outstandingReceivable:0, outstandingPayable:0, interestReceivable:0, interestPayable:0, totalReceived:0, totalPaid:0, overdueLoans:0, overdueAmount:0 };
async function summary(query = {}) {
  const result = (await Loan.aggregate([...pipeline(query), summaryGroup()]))[0] || { ...emptySummary };
  for (const key of Object.keys(emptySummary)) if (key !== 'overdueLoans') result[key] = Math.round(result[key] * 100) / 100;
  return result;
}
async function cashFlow(query = {}) {
  const match = { paymentMethod: 'Cash' };
  if (query.start_date || query.end_date) { match.paymentDate = {}; if (query.start_date) match.paymentDate.$gte = date(query.start_date,'From date'); if (query.end_date) match.paymentDate.$lte = new Date(+date(query.end_date,'To date')+86399999); }
  const rows = await Payment.aggregate([{ $match: match }, { $group: { _id: '$paymentDirection', amount: { $sum: '$amount' } } }]);
  return { loanCashIn: Math.round((rows.find(r => r._id === 'IN')?.amount || 0) * 100) / 100, loanCashOut: Math.round((rows.find(r => r._id === 'OUT')?.amount || 0) * 100) / 100 };
}
module.exports = { create, repay, edit, cancel, details, pipeline, summary, summaryGroup, cashFlow, partyModels };
