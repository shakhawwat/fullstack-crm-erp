const express = require('express');
const Purchase = require('../models/purchase');
const { validateObjectIdParam, buildPurchaseTotals, n, parseQty } = require('../utils/api');
const asyncHandler = require('../utils/asyncHandler');
const { recalcSupplierBalance } = require('./supplierRoutes');
const { syncPurchaseStock } = require('../utils/stock');
const { withTransaction } = require('../utils/transaction');
const { escapeRegex, wantsPagination, pagination, pagedPayload } = require('../utils/pagination');

const router = express.Router();

function validatePurchaseBody(body) {
  if (!String(body.supplier || '').trim()) return 'Supplier name is required';
  const items = Array.isArray(body.items) ? body.items : [];
  const isPaymentEntry = items.reduce((sum, item) => sum + parseQty(item.qty) * n(item.price), 0) === 0 && n(body.amount) === 0 && n(body.paid) > 0;
  if (!isPaymentEntry && !items.length) return 'At least one purchase item is required';
  for (const item of items) {
    if (!String(item.name || '').trim()) return 'Purchase item name is required';
    if (parseQty(item.qty) <= 0) return `Quantity must be greater than zero for ${item.name || 'purchase item'}`;
    if (n(item.price) < 0) return `Price cannot be negative for ${item.name || 'purchase item'}`;
  }
  return '';
}

function normalizePurchaseBody(body) {
  const items = Array.isArray(body.items) ? body.items : [];
  const calculated = buildPurchaseTotals({ ...body, items });
  const isPaymentEntry = calculated.subtotal === 0 && n(body.amount) === 0 && n(body.paid) > 0;

  const totals = isPaymentEntry
    ? {
        subtotal: 0,
        discount: 0,
        amount: 0,
        paid: Math.max(0, n(body.paid)),
        due: 0,
        prev_due: n(body.prev_due ?? body.previousDue),
        labour_cost: 0,
        transport_cost: 0,
        total_payable: n(body.total_payable ?? body.prev_due ?? body.previousDue),
        isPaid: true,
      }
    : {
        ...calculated,
        discount: Math.min(calculated.subtotal, Math.max(0, n(body.discount))),
        paid: Math.max(0, n(body.paid)),
        labour_cost: Math.max(0, n(body.labour_cost ?? body.labourCost)),
        transport_cost: Math.max(0, n(body.transport_cost ?? body.transportCost)),
      };

  if (!isPaymentEntry) {
    totals.amount = Math.max(0, totals.subtotal - totals.discount + totals.labour_cost + totals.transport_cost);
    totals.total_payable = totals.amount + totals.prev_due;
    totals.due = Math.max(0, totals.total_payable - totals.paid);
    totals.isPaid = totals.due <= 0;
  }

  return { ...body, ...totals, items };
}

function httpError(message, statusCode) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

router.get('/summary', asyncHandler(async (req, res) => {
  const rows = await Purchase.aggregate([{ $group: {
    _id: null, totalPurchases: { $sum: 1 }, totalPurchase: { $sum: { $ifNull: ['$amount', 0] } },
    totalPaid: { $sum: { $ifNull: ['$paid', 0] } }, totalDue: { $sum: { $cond: [{ $gt: [{ $ifNull: ['$due', 0] }, 0] }, { $ifNull: ['$due', 0] }, 0] } },
    totalDiscount: { $sum: { $ifNull: ['$discount', 0] } }
  } }]);
  res.json({ success: true, data: rows[0] || { totalPurchases: 0, totalPurchase: 0, totalPaid: 0, totalDue: 0, totalDiscount: 0 } });
}));

router.get('/', asyncHandler(async (req, res) => {
  if (!wantsPagination(req)) {
    const purchases = await Purchase.find().sort({ createdAt: -1 });
    return res.json({ success: true, data: purchases });
  }
  const { page, limit, skip } = pagination(req);
  const search = String(req.query.search || '').trim();
  let filter = {};
  if (search) {
    const statusSearch = search.toLowerCase();
    if (statusSearch === 'paid') filter = { due: { $lte: 0 } };
    else if (statusSearch === 'due') filter = { due: { $gt: 0 } };
    else {
      const regexText = escapeRegex(search);
      const rx = new RegExp(regexText, 'i');
      filter = { $or: [
        { supplier: rx },
        { $expr: { $regexMatch: { input: { $toString: '$_id' }, regex: regexText, options: 'i' } } }
      ] };
    }
  }
  const rows = await Purchase.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit + 1).lean();
  res.json(pagedPayload(rows, page, limit));
}));

router.get('/:id', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const purchase = await Purchase.findById(req.params.id);
  if (!purchase) return res.status(404).json({ success: false, error: 'Purchase not found' });
  res.json(purchase);
}));

router.post('/', asyncHandler(async (req, res) => {
  const validationError = validatePurchaseBody(req.body);
  if (validationError) return res.status(400).json({ success: false, error: validationError });
  const body = normalizePurchaseBody(req.body);
  const purchase = await withTransaction(async (session) => {
    const doc = new Purchase(body);
    await doc.save({ session });
    await syncPurchaseStock(null, doc, req.user, session);
    await recalcSupplierBalance(doc.supplier, session);
    return doc;
  });
  res.status(201).json({ success: true, data: purchase });
}));

router.put('/:id', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const updated = await withTransaction(async (session) => {
    const purchase = await Purchase.findById(req.params.id).session(session);
    if (!purchase) throw httpError('Purchase not found', 404);
    const oldSnapshot = purchase.toObject();
    const mergedBody = { ...oldSnapshot, ...req.body };
    const validationError = validatePurchaseBody(mergedBody);
    if (validationError) throw httpError(validationError, 400);
    const body = normalizePurchaseBody(mergedBody);
    Object.assign(purchase, body);
    await purchase.save({ session });
    await syncPurchaseStock(oldSnapshot, purchase, req.user, session);
    await recalcSupplierBalance(oldSnapshot.supplier, session);
    if (String(oldSnapshot.supplier || '').trim().toLowerCase() !== String(purchase.supplier || '').trim().toLowerCase()) {
      await recalcSupplierBalance(purchase.supplier, session);
    }
    return purchase;
  });
  res.json({ success: true, data: updated });
}));

router.delete('/:id', validateObjectIdParam(), asyncHandler(async (req, res) => {
  await withTransaction(async (session) => {
    const purchase = await Purchase.findById(req.params.id).session(session);
    if (!purchase) throw httpError('Purchase not found', 404);
    const snapshot = purchase.toObject();
    await syncPurchaseStock(snapshot, null, req.user, session);
    await Purchase.deleteOne({ _id: purchase._id }).session(session);
    await recalcSupplierBalance(snapshot.supplier, session);
  });
  res.json({ success: true, message: 'Purchase deleted successfully', id: req.params.id });
}));

module.exports = router;
