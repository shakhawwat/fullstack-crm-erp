const express = require('express');
const Expense = require('../models/expense');
const { validateObjectIdParam, n } = require('../utils/api');
const asyncHandler = require('../utils/asyncHandler');
const { wantsPagination, pagination, pagedPayload } = require('../utils/pagination');

const router = express.Router();

function escapeRegex(value) {
  return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function nextExpenseId() {
  const last = await Expense.findOne({ expense_id: /^EXP-\d+$/ }).sort({ expense_id: -1 }).select('expense_id').lean();
  const lastNo = last && last.expense_id ? parseInt(String(last.expense_id).replace(/\D/g, ''), 10) || 0 : 0;
  return `EXP-${String(lastNo + 1).padStart(4, '0')}`;
}

function buildExpenseQuery(query) {
  const q = {};
  if (query.category) q.category = query.category;
  if (query.payment_method || query.paymentMethod) q.payment_method = query.payment_method || query.paymentMethod;
  if (query.status) q.status = query.status;
  const from = query.date_from || query.dateFrom || query.from;
  const to = query.date_to || query.dateTo || query.to;
  if (from || to) {
    q.date = {};
    if (from) q.date.$gte = new Date(from);
    if (to) {
      const end = new Date(to);
      end.setHours(23, 59, 59, 999);
      q.date.$lte = end;
    }
  }
  const search = String(query.search || '').trim();
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    q.$or = [{ expense_id: rx }, { title: rx }, { receiver_name: rx }, { reference_no: rx }, { paid_by: rx }, { note: rx }];
  }
  return q;
}

function cleanExpenseBody(body, user = {}) {
  return {
    expense_id: body.expense_id || body.expenseId,
    date: body.date ? new Date(body.date) : new Date(),
    category: String(body.category || '').trim(),
    title: String(body.title || body.purpose || '').trim(),
    amount: n(body.amount),
    payment_method: body.payment_method || body.paymentMethod || 'Cash',
    paid_by: body.paid_by || body.paidBy || '',
    receiver_name: body.receiver_name || body.receiverName || body.vendor || '',
    reference_no: body.reference_no || body.referenceNo || body.voucherNo || '',
    attachment: body.attachment || body.receiptPhoto || body.billPhoto || '',
    status: body.status || 'Paid',
    note: body.note || '',
    created_by: body.created_by || body.createdBy || user.name || user.email || '',
  };
}

router.get('/summary', asyncHandler(async (req, res) => {
  const query = buildExpenseQuery(req.query);
  const expenses = await Expense.find(query).select('date amount payment_method status').lean();
  const today = new Date();
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
  const summary = expenses.reduce((acc, e) => {
    const amount = n(e.amount);
    const d = new Date(e.date);
    acc.totalExpense += amount;
    if (d >= todayStart) acc.todayExpense += amount;
    if (d >= monthStart) acc.thisMonthExpense += amount;
    if (e.payment_method === 'Cash') acc.cashExpense += amount;
    if (['bKash', 'Nagad', 'Bank'].includes(e.payment_method)) acc.onlinePaymentExpense += amount;
    if (e.payment_method === 'Due/Unpaid' || e.status === 'Unpaid' || e.status === 'Partial') acc.dueExpense += amount;
    return acc;
  }, { todayExpense: 0, thisMonthExpense: 0, totalExpense: 0, cashExpense: 0, onlinePaymentExpense: 0, dueExpense: 0 });
  res.json({ success: true, data: summary });
}));

router.get('/', asyncHandler(async (req, res) => {
  const query = buildExpenseQuery(req.query);
  if (!wantsPagination(req)) {
    const expenses = await Expense.find(query).select('-attachment').sort({ date: -1, createdAt: -1 }).lean();
    return res.json({ success: true, data: expenses });
  }
  const { page, limit, skip } = pagination(req);
  const rows = await Expense.find(query).select('-attachment').sort({ date: -1, createdAt: -1, _id: -1 }).skip(skip).limit(limit + 1).lean();
  res.json(pagedPayload(rows, page, limit));
}));

router.get('/:id', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const expense = await Expense.findById(req.params.id);
  if (!expense) return res.status(404).json({ success: false, error: 'Expense not found' });
  res.json({ success: true, data: expense });
}));

router.post('/', asyncHandler(async (req, res) => {
  const body = cleanExpenseBody(req.body, req.user || {});
  if (!body.category) return res.status(400).json({ success: false, error: 'Expense category is required' });
  if (!body.title) return res.status(400).json({ success: false, error: 'Expense title/purpose is required' });
  if (!body.expense_id) body.expense_id = await nextExpenseId();
  const expense = await Expense.create(body);
  res.status(201).json({ success: true, data: expense });
}));

router.put('/:id', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const existing = await Expense.findById(req.params.id);
  if (!existing) return res.status(404).json({ success: false, error: 'Expense not found' });
  const body = cleanExpenseBody({ ...existing.toObject(), ...req.body }, req.user || {});
  body.expense_id = existing.expense_id;
  const updated = await Expense.findByIdAndUpdate(req.params.id, body, { new: true, runValidators: true });
  res.json({ success: true, data: updated });
}));

router.delete('/:id', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const deleted = await Expense.findByIdAndDelete(req.params.id);
  if (!deleted) return res.status(404).json({ success: false, error: 'Expense not found' });
  res.json({ success: true, message: 'Expense deleted successfully', id: req.params.id });
}));

module.exports = router;
