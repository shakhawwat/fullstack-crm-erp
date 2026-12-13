const express = require('express');
const mongoose = require('mongoose');
const BankAccount = require('../models/bankAccount');
const BankTransaction = require('../models/bankTransaction');
const asyncHandler = require('../utils/asyncHandler');
const { n, validateObjectIdParam } = require('../utils/api');
const { wantsPagination, pagination, pagedPayload, escapeRegex } = require('../utils/pagination');
const { withTransaction, useSession } = require('../utils/transaction');

const router = express.Router();

function httpError(message, statusCode = 400) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function textValue(body, key, existing = null, fallback = '') {
  if (Object.prototype.hasOwnProperty.call(body || {}, key)) return String(body[key] ?? '').trim();
  if (existing) return String(existing[key] ?? fallback).trim();
  return String(fallback ?? '').trim();
}

function valueOrExisting(body, key, existing = null, fallback = '') {
  if (Object.prototype.hasOwnProperty.call(body || {}, key)) return body[key];
  if (existing && existing[key] !== undefined && existing[key] !== null) return existing[key];
  return fallback;
}

function cleanAccountBody(body = {}, user = {}, existing = null) {
  const openingBalance = Object.prototype.hasOwnProperty.call(body, 'openingBalance')
    ? n(body.openingBalance)
    : n(existing?.openingBalance);

  return {
    bankName: textValue(body, 'bankName', existing),
    accountName: textValue(body, 'accountName', existing),
    accountNumber: textValue(body, 'accountNumber', existing),
    branch: textValue(body, 'branch', existing),
    accountType: valueOrExisting(body, 'accountType', existing, 'Current'),
    routingNumber: textValue(body, 'routingNumber', existing),
    swiftCode: textValue(body, 'swiftCode', existing),
    openingBalance,
    status: valueOrExisting(body, 'status', existing, 'Active'),
    note: textValue(body, 'note', existing),
    ...(existing
      ? {
          createdBy: existing.createdBy || '',
          updatedBy: user.name || user.email || existing.updatedBy || '',
        }
      : {
          createdBy: user.name || user.email || '',
          updatedBy: user.name || user.email || '',
        }),
  };
}

function normalizeTransactionType(value, fallback = '') {
  const type = String(value || '').trim().toLowerCase();
  if (type === 'credit') return 'Credit';
  if (type === 'debit') return 'Debit';
  return fallback;
}

function normalizePaymentMethod(value, fallback = 'Bank') {
  const method = String(value || '').trim().toLowerCase();
  if (method === 'bank' || method === 'bank transfer' || method === 'transfer') return 'Bank';
  if (method === 'npsb') return 'NPSB';
  if (method === 'cheque' || method === 'check') return 'Cheque';
  return fallback;
}

function normalizeChequeStatus(value, fallback = 'Pending') {
  const status = String(value || '').trim().toLowerCase();
  if (status === 'pending') return 'Pending';
  if (status === 'cleared' || status === 'clear') return 'Cleared';
  if (status === 'bounced' || status === 'bounce' || status === 'dishonoured' || status === 'dishonored') return 'Bounced';
  if (status === 'cancelled' || status === 'canceled' || status === 'cancel') return 'Cancelled';
  return fallback;
}

function optionalDateValue(body, key, existing = null) {
  if (Object.prototype.hasOwnProperty.call(body || {}, key)) {
    const value = body[key];
    return value ? new Date(value) : null;
  }
  const existingValue = existing?.[key];
  return existingValue ? new Date(existingValue) : null;
}

function cleanTransactionBody(body = {}, user = {}, existing = null) {
  const rawDate = Object.prototype.hasOwnProperty.call(body, 'date') ? body.date : existing?.date;
  const hasPaymentMethod = Object.prototype.hasOwnProperty.call(body, 'paymentMethod');
  const paymentMethod = normalizePaymentMethod(
    hasPaymentMethod ? body.paymentMethod : existing?.paymentMethod,
    hasPaymentMethod ? '' : 'Bank'
  );
  const hasChequeStatus = Object.prototype.hasOwnProperty.call(body, 'chequeStatus');
  const chequeStatus = paymentMethod === 'Cheque'
    ? normalizeChequeStatus(
        hasChequeStatus ? body.chequeStatus : existing?.chequeStatus,
        hasChequeStatus ? '' : 'Pending'
      )
    : 'Pending';

  const cleaned = {
    type: normalizeTransactionType(
      Object.prototype.hasOwnProperty.call(body, 'type') ? body.type : existing?.type,
      ''
    ),
    amount: Object.prototype.hasOwnProperty.call(body, 'amount') ? n(body.amount) : n(existing?.amount),
    date: rawDate ? new Date(rawDate) : new Date(),
    description: textValue(body, 'description', existing),
    referenceNo: Object.prototype.hasOwnProperty.call(body, 'referenceNo')
      ? String(body.referenceNo ?? '').trim()
      : Object.prototype.hasOwnProperty.call(body, 'reference_no')
        ? String(body.reference_no ?? '').trim()
        : String(existing?.referenceNo || '').trim(),
    paymentMethod,
    counterpartyBank: textValue(body, 'counterpartyBank', existing),
    counterpartyAccountName: textValue(body, 'counterpartyAccountName', existing),
    counterpartyAccountNumber: textValue(body, 'counterpartyAccountNumber', existing),
    chequeNumber: paymentMethod === 'Cheque' ? textValue(body, 'chequeNumber', existing) : '',
    chequeDate: paymentMethod === 'Cheque' ? optionalDateValue(body, 'chequeDate', existing) : null,
    chequeStatus,
    clearedDate: paymentMethod === 'Cheque' && chequeStatus === 'Cleared'
      ? (optionalDateValue(body, 'clearedDate', existing) || new Date())
      : null,
    note: textValue(body, 'note', existing),
    createdBy: existing?.createdBy || user.name || user.email || '',
    updatedBy: user.name || user.email || existing?.updatedBy || '',
  };

  if (paymentMethod === 'Bank') {
    cleaned.counterpartyBank = '';
    cleaned.counterpartyAccountName = '';
    cleaned.counterpartyAccountNumber = '';
  }
  return cleaned;
}

function validateTransactionBody(body) {
  if (!['Credit', 'Debit'].includes(body.type)) throw httpError('Transaction type must be Credit or Debit');
  if (body.amount <= 0) throw httpError('Amount must be greater than zero');
  if (!body.description) throw httpError('Description is required');
  if (!(body.date instanceof Date) || Number.isNaN(body.date.getTime())) throw httpError('Invalid transaction date');
  if (!['Bank', 'NPSB', 'Cheque'].includes(body.paymentMethod)) throw httpError('Payment method must be Bank, NPSB or Cheque');

  if (body.paymentMethod === 'NPSB' && !body.referenceNo) {
    throw httpError('NPSB transaction/reference ID is required');
  }

  if (body.paymentMethod === 'Cheque') {
    if (!body.chequeNumber) throw httpError('Cheque number is required');
    if (!body.counterpartyBank) throw httpError('Cheque bank name is required');
    if (!(body.chequeDate instanceof Date) || Number.isNaN(body.chequeDate.getTime())) {
      throw httpError('Valid cheque date is required');
    }
    if (!['Pending', 'Cleared', 'Bounced', 'Cancelled'].includes(body.chequeStatus)) {
      throw httpError('Invalid cheque status');
    }
    if (body.chequeStatus === 'Cleared' && (!(body.clearedDate instanceof Date) || Number.isNaN(body.clearedDate.getTime()))) {
      throw httpError('Valid cheque cleared date is required');
    }
  }
}

function parseFilterDate(value, label, endOfDay = false) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw httpError(`Invalid ${label}`);
  if (endOfDay) date.setHours(23, 59, 59, 999);
  return date;
}

function accountQuery(query = {}) {
  const filter = {};
  if (query.status) filter.status = query.status;
  if (query.accountType) filter.accountType = query.accountType;
  const search = String(query.search || '').trim();
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [
      { bankName: rx },
      { accountName: rx },
      { accountNumber: rx },
      { branch: rx },
      { routingNumber: rx },
      { swiftCode: rx },
    ];
  }
  return filter;
}

function transactionQuery(accountId, query = {}) {
  const filter = { bankAccount: accountId };
  if (query.type) {
    const type = normalizeTransactionType(query.type);
    if (!type) throw httpError('Transaction filter type must be Credit or Debit');
    filter.type = type;
  }
  if (query.paymentMethod || query.method) {
    const method = normalizePaymentMethod(query.paymentMethod || query.method, '');
    if (!method) throw httpError('Transaction method must be Bank, NPSB or Cheque');
    filter.paymentMethod = method;
  }
  if (query.chequeStatus) {
    const status = normalizeChequeStatus(query.chequeStatus, '');
    if (!status) throw httpError('Invalid cheque status filter');
    filter.chequeStatus = status;
  }

  const from = query.date_from || query.dateFrom || query.from;
  const to = query.date_to || query.dateTo || query.to;
  if (from || to) {
    filter.date = {};
    const start = parseFilterDate(from, 'start date');
    const end = parseFilterDate(to, 'end date', true);
    if (start) filter.date.$gte = start;
    if (end) filter.date.$lte = end;
    if (start && end && start > end) throw httpError('Start date cannot be after end date');
  }

  const search = String(query.search || '').trim();
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [
      { description: rx },
      { referenceNo: rx },
      { note: rx },
      { paymentMethod: rx },
      { counterpartyBank: rx },
      { counterpartyAccountName: rx },
      { counterpartyAccountNumber: rx },
      { chequeNumber: rx },
      { chequeStatus: rx },
    ];
  }
  return filter;
}

async function recalculateAccount(accountId, session = null) {
  const id = new mongoose.Types.ObjectId(accountId);
  const aggregate = BankTransaction.aggregate([
    { $match: { bankAccount: id } },
    {
      $group: {
        _id: null,
        totalCredit: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $eq: ['$type', 'Credit'] },
                  {
                    $or: [
                      { $ne: ['$paymentMethod', 'Cheque'] },
                      { $eq: ['$chequeStatus', 'Cleared'] },
                    ],
                  },
                ],
              },
              '$amount',
              0,
            ],
          },
        },
        totalDebit: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $eq: ['$type', 'Debit'] },
                  {
                    $or: [
                      { $ne: ['$paymentMethod', 'Cheque'] },
                      { $eq: ['$chequeStatus', 'Cleared'] },
                    ],
                  },
                ],
              },
              '$amount',
              0,
            ],
          },
        },
        transactionCount: { $sum: 1 },
        npsbTransactionCount: { $sum: { $cond: [{ $eq: ['$paymentMethod', 'NPSB'] }, 1, 0] } },
        chequeTransactionCount: { $sum: { $cond: [{ $eq: ['$paymentMethod', 'Cheque'] }, 1, 0] } },
        pendingChequeCount: {
          $sum: {
            $cond: [
              { $and: [{ $eq: ['$paymentMethod', 'Cheque'] }, { $eq: ['$chequeStatus', 'Pending'] }] },
              1,
              0,
            ],
          },
        },
        clearedChequeCount: {
          $sum: {
            $cond: [
              { $and: [{ $eq: ['$paymentMethod', 'Cheque'] }, { $eq: ['$chequeStatus', 'Cleared'] }] },
              1,
              0,
            ],
          },
        },
      },
    },
  ]);
  if (session) aggregate.session(session);
  const rows = await aggregate;
  const totals = rows[0] || {};

  const findAccount = BankAccount.findById(accountId).select('openingBalance');
  if (session) findAccount.session(session);
  const account = await findAccount.lean();
  if (!account) return null;

  const totalCredit = n(totals.totalCredit);
  const totalDebit = n(totals.totalDebit);
  const currentBalance = n(account.openingBalance) + totalCredit - totalDebit;
  const updateQuery = BankAccount.findByIdAndUpdate(
    accountId,
    {
      totalCredit,
      totalDebit,
      currentBalance,
      transactionCount: n(totals.transactionCount),
      npsbTransactionCount: n(totals.npsbTransactionCount),
      chequeTransactionCount: n(totals.chequeTransactionCount),
      pendingChequeCount: n(totals.pendingChequeCount),
      clearedChequeCount: n(totals.clearedChequeCount),
    },
    { new: true, runValidators: true }
  );
  if (session) updateQuery.session(session);
  return updateQuery;
}

// Authenticated route check. Useful for confirming that the deployed Bank router is active.
router.get('/health', (req, res) => {
  res.json({ success: true, module: 'bank-management', status: 'ok' });
});

router.get('/summary', asyncHandler(async (req, res) => {
  const filter = accountQuery(req.query);
  const rows = await BankAccount.aggregate([
    { $match: filter },
    {
      $group: {
        _id: null,
        totalAccounts: { $sum: 1 },
        activeAccounts: { $sum: { $cond: [{ $eq: ['$status', 'Active'] }, 1, 0] } },
        totalOpeningBalance: { $sum: '$openingBalance' },
        totalCredit: { $sum: '$totalCredit' },
        totalDebit: { $sum: '$totalDebit' },
        currentBalance: { $sum: '$currentBalance' },
        transactionCount: { $sum: '$transactionCount' },
        npsbTransactionCount: { $sum: '$npsbTransactionCount' },
        chequeTransactionCount: { $sum: '$chequeTransactionCount' },
        pendingChequeCount: { $sum: '$pendingChequeCount' },
        clearedChequeCount: { $sum: '$clearedChequeCount' },
      },
    },
  ]);
  res.json({
    success: true,
    data: rows[0] || {
      totalAccounts: 0,
      activeAccounts: 0,
      totalOpeningBalance: 0,
      totalCredit: 0,
      totalDebit: 0,
      currentBalance: 0,
      transactionCount: 0,
      npsbTransactionCount: 0,
      chequeTransactionCount: 0,
      pendingChequeCount: 0,
      clearedChequeCount: 0,
    },
  });
}));

router.get('/', asyncHandler(async (req, res) => {
  const filter = accountQuery(req.query);
  if (!wantsPagination(req)) {
    const accounts = await BankAccount.find(filter).sort({ createdAt: -1, _id: -1 }).lean();
    return res.json({ success: true, data: accounts });
  }
  const { page, limit, skip } = pagination(req);
  const rows = await BankAccount.find(filter)
    .sort({ createdAt: -1, _id: -1 })
    .skip(skip)
    .limit(limit + 1)
    .lean();
  return res.json(pagedPayload(rows, page, limit));
}));

router.get('/:id/transactions', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const account = await BankAccount.findById(req.params.id).lean();
  if (!account) return res.status(404).json({ success: false, error: 'Bank account not found' });

  const filter = transactionQuery(req.params.id, req.query);
  if (!wantsPagination(req)) {
    const transactions = await BankTransaction.find(filter)
      .sort({ date: -1, createdAt: -1, _id: -1 })
      .lean();
    return res.json({ success: true, data: transactions, account });
  }

  const { page, limit, skip } = pagination(req);
  const rows = await BankTransaction.find(filter)
    .sort({ date: -1, createdAt: -1, _id: -1 })
    .skip(skip)
    .limit(limit + 1)
    .lean();
  return res.json(pagedPayload(rows, page, limit, { account }));
}));

router.post('/:id/transactions', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const body = cleanTransactionBody(req.body, req.user || {});
  validateTransactionBody(body);

  const transaction = await withTransaction(async (session) => {
    const accountQueryById = BankAccount.findById(req.params.id);
    if (session) accountQueryById.session(session);
    const account = await accountQueryById;
    if (!account) throw httpError('Bank account not found', 404);

    const createOptions = session ? { session } : undefined;
    const created = await BankTransaction.create(
      [{ ...body, bankAccount: req.params.id, balanceAfter: 0 }],
      createOptions
    );

    const updatedAccount = await recalculateAccount(req.params.id, session);
    if (!updatedAccount) throw httpError('Bank account not found', 404);

    created[0].balanceAfter = updatedAccount.currentBalance;
    await created[0].save(session ? { session } : undefined);
    return created[0];
  });

  return res.status(201).json({ success: true, data: transaction });
}));

router.put(
  '/:id/transactions/:transactionId',
  validateObjectIdParam(),
  validateObjectIdParam('transactionId'),
  asyncHandler(async (req, res) => {
    const updatedTransaction = await withTransaction(async (session) => {
      const existing = await useSession(
        BankTransaction.findOne({ _id: req.params.transactionId, bankAccount: req.params.id }),
        session
      );
      if (!existing) throw httpError('Bank transaction not found', 404);
      if (existing.sourceLoan) throw httpError('Loan transactions are immutable; use Loan Management', 409);

      const body = cleanTransactionBody(req.body, req.user || {}, existing);
      validateTransactionBody(body);
      Object.assign(existing, body, {
        bankAccount: req.params.id,
        createdBy: existing.createdBy,
      });
      await existing.save(session ? { session } : undefined);

      const account = await recalculateAccount(req.params.id, session);
      if (!account) throw httpError('Bank account not found', 404);
      existing.balanceAfter = account.currentBalance;
      await existing.save(session ? { session } : undefined);
      return existing;
    });

    return res.json({ success: true, data: updatedTransaction });
  })
);

router.delete(
  '/:id/transactions/:transactionId',
  validateObjectIdParam(),
  validateObjectIdParam('transactionId'),
  asyncHandler(async (req, res) => {
    await withTransaction(async (session) => {
      const options = session ? { session } : undefined;
      const linked = await useSession(BankTransaction.findById(req.params.transactionId), session);
      if (linked?.sourceLoan) throw httpError('Loan transactions are immutable; use Loan Management', 409);
      const deleted = await BankTransaction.findOneAndDelete(
        { _id: req.params.transactionId, bankAccount: req.params.id },
        options
      );
      if (!deleted) throw httpError('Bank transaction not found', 404);

      const account = await recalculateAccount(req.params.id, session);
      if (!account) throw httpError('Bank account not found', 404);
    });
    return res.json({ success: true, message: 'Bank transaction deleted successfully' });
  })
);

router.get('/:id', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const account = await BankAccount.findById(req.params.id).lean();
  if (!account) return res.status(404).json({ success: false, error: 'Bank account not found' });
  return res.json({ success: true, data: account });
}));

router.post('/', asyncHandler(async (req, res) => {
  const body = cleanAccountBody(req.body, req.user || {});
  if (!body.bankName || !body.accountName || !body.accountNumber) {
    return res.status(400).json({
      success: false,
      error: 'Bank name, account name and account number are required',
    });
  }
  const account = await BankAccount.create({ ...body, currentBalance: body.openingBalance });
  return res.status(201).json({ success: true, data: account });
}));

router.put('/:id', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const existing = await BankAccount.findById(req.params.id);
  if (!existing) return res.status(404).json({ success: false, error: 'Bank account not found' });

  const body = cleanAccountBody(req.body, req.user || {}, existing);
  if (!body.bankName || !body.accountName || !body.accountNumber) {
    return res.status(400).json({
      success: false,
      error: 'Bank name, account name and account number are required',
    });
  }

  const currentBalance = n(body.openingBalance) + n(existing.totalCredit) - n(existing.totalDebit);
  const updated = await BankAccount.findByIdAndUpdate(
    req.params.id,
    { ...body, currentBalance },
    { new: true, runValidators: true }
  );
  return res.json({ success: true, data: updated });
}));

router.delete('/:id', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const account = await BankAccount.findById(req.params.id);
  if (!account) return res.status(404).json({ success: false, error: 'Bank account not found' });

  const hasTransactions = await BankTransaction.exists({ bankAccount: account._id });
  if (hasTransactions) {
    return res.status(400).json({
      success: false,
      error: 'Delete bank transactions first before deleting this account',
    });
  }

  await account.deleteOne();
  return res.json({ success: true, message: 'Bank account deleted successfully', id: req.params.id });
}));

module.exports = router;
module.exports.recalculateAccount = recalculateAccount;
