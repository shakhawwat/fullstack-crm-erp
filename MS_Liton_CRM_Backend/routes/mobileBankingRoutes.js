const express = require('express');
const mongoose = require('mongoose');
const MobileAccount = require('../models/mobileAccount');
const MobileTransaction = require('../models/mobileTransaction');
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

// Recalculates mobile account balance and every transaction's running balanceAfter
async function recalculateMobileAccount(accountId, session = null) {
  const id = new mongoose.Types.ObjectId(accountId);
  const accountQuery = MobileAccount.findById(id);
  if (session) accountQuery.session(session);
  const account = await accountQuery;
  if (!account) return null;

  const txQuery = MobileTransaction.find({ account: id }).sort({ date: 1, createdAt: 1, _id: 1 });
  if (session) txQuery.session(session);
  const transactions = await txQuery;

  let totalCredit = 0;
  let totalDebit = 0;
  let totalCharges = 0;
  let runningBalance = Number(account.openingBalance || 0) || 0;

  const bulkOps = [];
  for (const tx of transactions) {
    const amt = Number(tx.amount || 0) || 0;
    const chg = Number(tx.charge || 0) || 0;
    if (tx.type === 'Credit') {
      totalCredit += amt;
      runningBalance += (amt - chg);
    } else {
      totalDebit += amt;
      runningBalance -= (amt + chg);
    }
    totalCharges += chg;
    tx.balanceAfter = runningBalance;
    bulkOps.push({
      updateOne: {
        filter: { _id: tx._id },
        update: { $set: { balanceAfter: runningBalance } },
      },
    });
  }

  if (bulkOps.length > 0) {
    await MobileTransaction.bulkWrite(bulkOps, session ? { session } : undefined);
  }

  account.totalCredit = totalCredit;
  account.totalDebit = totalDebit;
  account.totalCharges = totalCharges;
  account.transactionCount = transactions.length;
  account.currentBalance = runningBalance;

  await account.save(session ? { session } : undefined);
  return account;
}

// Authenticated health check
router.get('/health', (req, res) => {
  res.json({ success: true, module: 'mobile-banking', status: 'ok' });
});

// Summary KPI endpoint
router.get('/summary', asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.provider) filter.provider = req.query.provider;
  if (req.query.status) filter.status = req.query.status;

  const rows = await MobileAccount.aggregate([
    { $match: filter },
    {
      $group: {
        _id: null,
        totalAccounts: { $sum: 1 },
        activeAccounts: { $sum: { $cond: [{ $eq: ['$status', 'Active'] }, 1, 0] } },
        totalOpeningBalance: { $sum: '$openingBalance' },
        totalCredit: { $sum: '$totalCredit' },
        totalDebit: { $sum: '$totalDebit' },
        totalCharges: { $sum: '$totalCharges' },
        currentBalance: { $sum: '$currentBalance' },
        transactionCount: { $sum: '$transactionCount' },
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
      totalCharges: 0,
      currentBalance: 0,
      transactionCount: 0,
    },
  });
}));

// -------------------------------------------------------------
// ACCOUNTS CRUD
// -------------------------------------------------------------

router.get(['/', '/accounts'], asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.provider) filter.provider = req.query.provider;
  if (req.query.status) filter.status = req.query.status;
  if (req.query.accountType) filter.accountType = req.query.accountType;

  const search = String(req.query.search || '').trim();
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [
      { provider: rx },
      { accountName: rx },
      { accountNumber: rx },
      { accountType: rx },
      { note: rx },
    ];
  }

  if (!wantsPagination(req)) {
    const accounts = await MobileAccount.find(filter).sort({ createdAt: -1, _id: -1 }).lean();
    return res.json({ success: true, data: accounts });
  }

  const { page, limit, skip } = pagination(req);
  const rows = await MobileAccount.find(filter)
    .sort({ createdAt: -1, _id: -1 })
    .skip(skip)
    .limit(limit + 1)
    .lean();

  return res.json(pagedPayload(rows, page, limit));
}));

router.get('/accounts/:id', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const account = await MobileAccount.findById(req.params.id).lean();
  if (!account) return res.status(404).json({ success: false, error: 'Mobile account not found' });
  return res.json({ success: true, data: account });
}));

router.post('/accounts', asyncHandler(async (req, res) => {
  const body = req.body || {};
  if (!body.provider || !body.accountName || !body.accountNumber) {
    return res.status(400).json({
      success: false,
      error: 'Provider, account name and account number are required',
    });
  }

  const accountNumber = String(body.accountNumber).trim();
  const existing = await MobileAccount.findOne({ accountNumber });
  if (existing) {
    return res.status(400).json({
      success: false,
      error: `Account number "${accountNumber}" already exists.`,
    });
  }

  const openingBalance = n(body.openingBalance);

  const account = new MobileAccount({
    provider: body.provider,
    accountType: body.accountType || 'Personal',
    accountName: String(body.accountName).trim(),
    accountNumber,
    openingBalance,
    currentBalance: openingBalance,
    status: body.status || 'Active',
    note: String(body.note || '').trim(),
    createdBy: req.user?.name || req.user?.email || '',
    updatedBy: req.user?.name || req.user?.email || '',
  });

  await account.save();
  return res.status(201).json({ success: true, data: account });
}));

router.put('/accounts/:id', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const account = await MobileAccount.findById(req.params.id);
  if (!account) return res.status(404).json({ success: false, error: 'Mobile account not found' });

  const body = req.body || {};
  if (body.accountNumber && String(body.accountNumber).trim() !== account.accountNumber) {
    const existing = await MobileAccount.findOne({ accountNumber: String(body.accountNumber).trim() });
    if (existing && String(existing._id) !== String(account._id)) {
      return res.status(400).json({
        success: false,
        error: `Account number "${body.accountNumber}" is already in use.`,
      });
    }
    account.accountNumber = String(body.accountNumber).trim();
  }

  if (body.provider !== undefined) account.provider = body.provider;
  if (body.accountType !== undefined) account.accountType = body.accountType;
  if (body.accountName !== undefined) account.accountName = String(body.accountName).trim();
  if (body.status !== undefined) account.status = body.status;
  if (body.note !== undefined) account.note = String(body.note || '').trim();

  let openingChanged = false;
  if (body.openingBalance !== undefined) {
    const newOpening = n(body.openingBalance);
    if (newOpening !== account.openingBalance) {
      account.openingBalance = newOpening;
      openingChanged = true;
    }
  }

  account.updatedBy = req.user?.name || req.user?.email || '';
  await account.save();

  if (openingChanged) {
    await recalculateMobileAccount(account._id);
  }

  const refreshed = await MobileAccount.findById(account._id).lean();
  return res.json({ success: true, data: refreshed });
}));

router.delete('/accounts/:id', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const account = await MobileAccount.findById(req.params.id);
  if (!account) return res.status(404).json({ success: false, error: 'Mobile account not found' });

  if (await MobileTransaction.exists({ account: account._id, sourceLoan: { $ne: null } })) throw httpError('Wallet has permanent loan transactions and cannot be deleted', 409);
  await MobileTransaction.deleteMany({ account: account._id });
  await MobileAccount.findByIdAndDelete(account._id);

  return res.json({ success: true, message: 'Wallet deleted successfully' });
}));

// -------------------------------------------------------------
// TRANSACTIONS
// -------------------------------------------------------------

// Global transactions list
router.get('/transactions', asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.type) filter.type = req.query.type;
  if (req.query.status && ['Credit', 'Debit'].includes(req.query.status)) filter.type = req.query.status;
  if (req.query.category) filter.category = req.query.category;
  if (req.query.account && mongoose.Types.ObjectId.isValid(req.query.account)) filter.account = req.query.account;

  const from = req.query.date_from || req.query.from;
  const to = req.query.date_to || req.query.to;
  if (from || to) {
    filter.date = {};
    if (from) filter.date.$gte = new Date(from);
    if (to) {
      const end = new Date(to);
      end.setHours(23, 59, 59, 999);
      filter.date.$lte = end;
    }
  }

  const search = String(req.query.search || '').trim();
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [
      { description: rx },
      { referenceNo: rx },
      { counterpartyName: rx },
      { counterpartyNumber: rx },
      { note: rx },
    ];
  }

  if (!wantsPagination(req)) {
    const transactions = await MobileTransaction.find(filter)
      .populate('account', 'provider accountNumber accountName accountType status')
      .sort({ date: -1, createdAt: -1, _id: -1 })
      .lean();
    return res.json({ success: true, data: transactions });
  }

  const { page, limit, skip } = pagination(req);
  const rows = await MobileTransaction.find(filter)
    .populate('account', 'provider accountNumber accountName accountType status')
    .sort({ date: -1, createdAt: -1, _id: -1 })
    .skip(skip)
    .limit(limit + 1)
    .lean();

  return res.json(pagedPayload(rows, page, limit));
}));

// Account statement / transactions for specific wallet
router.get('/accounts/:accountId/transactions', validateObjectIdParam('accountId'), asyncHandler(async (req, res) => {
  const account = await MobileAccount.findById(req.params.accountId).lean();
  if (!account) return res.status(404).json({ success: false, error: 'Mobile account not found' });

  const filter = { account: req.params.accountId };
  if (req.query.type) filter.type = req.query.type;
  if (req.query.status && ['Credit', 'Debit'].includes(req.query.status)) filter.type = req.query.status;
  if (req.query.category) filter.category = req.query.category;

  const search = String(req.query.search || '').trim();
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [
      { description: rx },
      { referenceNo: rx },
      { counterpartyName: rx },
      { counterpartyNumber: rx },
      { note: rx },
    ];
  }

  if (!wantsPagination(req)) {
    const transactions = await MobileTransaction.find(filter)
      .populate('account', 'provider accountNumber accountName accountType status')
      .sort({ date: -1, createdAt: -1, _id: -1 })
      .lean();
    return res.json({ success: true, data: transactions, account });
  }

  const { page, limit, skip } = pagination(req);
  const rows = await MobileTransaction.find(filter)
    .populate('account', 'provider accountNumber accountName accountType status')
    .sort({ date: -1, createdAt: -1, _id: -1 })
    .skip(skip)
    .limit(limit + 1)
    .lean();

  return res.json(pagedPayload(rows, page, limit));
}));

// Create transaction helper
async function handleCreateTransaction(req, res) {
  const body = req.body || {};
  const rawAccountId = req.params.accountId || body.account?._id || body.account?.id || body.account;

  if (!rawAccountId || !mongoose.Types.ObjectId.isValid(rawAccountId)) {
    return res.status(400).json({ success: false, error: 'Valid wallet account is required' });
  }

  const type = body.type === 'Debit' ? 'Debit' : 'Credit';
  const amount = n(body.amount);
  if (amount <= 0) {
    return res.status(400).json({ success: false, error: 'Amount must be greater than zero' });
  }
  if (!body.description || !String(body.description).trim()) {
    return res.status(400).json({ success: false, error: 'Description is required' });
  }

  const transaction = await withTransaction(async (session) => {
    const accountQuery = MobileAccount.findById(rawAccountId);
    if (session) accountQuery.session(session);
    const account = await accountQuery;
    if (!account) throw httpError('Mobile account not found', 404);

    const tx = new MobileTransaction({
      account: account._id,
      date: body.date ? new Date(body.date) : new Date(),
      type,
      category: body.category || (type === 'Credit' ? 'Receive Money' : 'Payment'),
      amount,
      charge: n(body.charge),
      referenceNo: String(body.referenceNo || '').trim(),
      counterpartyName: String(body.counterpartyName || '').trim(),
      counterpartyNumber: String(body.counterpartyNumber || '').trim(),
      description: String(body.description).trim(),
      note: String(body.note || '').trim(),
      balanceAfter: 0,
      createdBy: req.user?.name || req.user?.email || '',
      updatedBy: req.user?.name || req.user?.email || '',
    });

    await tx.save(session ? { session } : undefined);
    await recalculateMobileAccount(account._id, session);
    await tx.populate('account', 'provider accountNumber accountName accountType status');
    return tx;
  });

  return res.status(201).json({ success: true, data: transaction });
}

router.post('/accounts/:accountId/transactions', validateObjectIdParam('accountId'), asyncHandler(handleCreateTransaction));
router.post('/transactions', asyncHandler(handleCreateTransaction));

// Update transaction helper
async function handleUpdateTransaction(req, res) {
  const transactionId = req.params.id || req.params.transactionId;
  if (!transactionId || !mongoose.Types.ObjectId.isValid(transactionId)) {
    return res.status(400).json({ success: false, error: 'Invalid transaction ID' });
  }

  const updatedTransaction = await withTransaction(async (session) => {
    const tx = await useSession(MobileTransaction.findById(transactionId), session);
    if (!tx) throw httpError('Mobile transaction not found', 404);
    if (tx.sourceLoan) throw httpError('Loan transactions are immutable; use Loan Management', 409);

    const oldAccountId = tx.account;
    const body = req.body || {};

    const rawNewAccountId = body.account?._id || body.account?.id || body.account;
    if (rawNewAccountId && mongoose.Types.ObjectId.isValid(rawNewAccountId)) {
      tx.account = rawNewAccountId;
    }

    if (body.date !== undefined) tx.date = body.date ? new Date(body.date) : tx.date;
    if (body.type !== undefined) tx.type = body.type === 'Debit' ? 'Debit' : 'Credit';
    if (body.category !== undefined) tx.category = body.category;
    if (body.amount !== undefined) {
      const amt = n(body.amount);
      if (amt <= 0) throw httpError('Amount must be greater than zero');
      tx.amount = amt;
    }
    if (body.charge !== undefined) tx.charge = n(body.charge);
    if (body.referenceNo !== undefined) tx.referenceNo = String(body.referenceNo || '').trim();
    if (body.counterpartyName !== undefined) tx.counterpartyName = String(body.counterpartyName || '').trim();
    if (body.counterpartyNumber !== undefined) tx.counterpartyNumber = String(body.counterpartyNumber || '').trim();
    if (body.description !== undefined) tx.description = String(body.description || '').trim();
    if (body.note !== undefined) tx.note = String(body.note || '').trim();
    tx.updatedBy = req.user?.name || req.user?.email || '';

    await tx.save(session ? { session } : undefined);

    await recalculateMobileAccount(tx.account, session);
    if (String(oldAccountId) !== String(tx.account)) {
      await recalculateMobileAccount(oldAccountId, session);
    }

    await tx.populate('account', 'provider accountNumber accountName accountType status');
    return tx;
  });

  return res.json({ success: true, data: updatedTransaction });
}

router.put('/accounts/:accountId/transactions/:id', asyncHandler(handleUpdateTransaction));
router.put('/transactions/:id', validateObjectIdParam(), asyncHandler(handleUpdateTransaction));

// Delete transaction helper
async function handleDeleteTransaction(req, res) {
  const transactionId = req.params.id || req.params.transactionId;
  if (!transactionId || !mongoose.Types.ObjectId.isValid(transactionId)) {
    return res.status(400).json({ success: false, error: 'Invalid transaction ID' });
  }

  await withTransaction(async (session) => {
    const tx = await useSession(MobileTransaction.findById(transactionId), session);
    if (!tx) throw httpError('Mobile transaction not found', 404);
    if (tx.sourceLoan) throw httpError('Loan transactions are immutable; use Loan Management', 409);

    const accountId = tx.account;
    await MobileTransaction.findByIdAndDelete(transactionId, session ? { session } : undefined);
    await recalculateMobileAccount(accountId, session);
  });

  return res.json({ success: true, message: 'Transaction deleted successfully' });
}

router.delete('/accounts/:accountId/transactions/:id', asyncHandler(handleDeleteTransaction));
router.delete('/transactions/:id', validateObjectIdParam(), asyncHandler(handleDeleteTransaction));

module.exports = router;
module.exports.recalculateMobileAccount = recalculateMobileAccount;
