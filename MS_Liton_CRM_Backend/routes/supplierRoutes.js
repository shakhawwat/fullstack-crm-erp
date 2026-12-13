const express = require('express');
const Supplier = require('../models/supplier');
const Purchase = require('../models/purchase');
const { validateObjectIdParam, n, sameName } = require('../utils/api');
const asyncHandler = require('../utils/asyncHandler');
const { useSession } = require('../utils/transaction');
const { escapeRegex, wantsPagination, pagination, pagedPayload } = require('../utils/pagination');

const router = express.Router();

function validateSupplierData(data) {
  const errors = [];
  if (data.phone && !/^\+?\d{7,15}$/.test(String(data.phone).trim())) errors.push('Invalid phone number');
  if (data.hrPhone && !/^\+?\d{7,15}$/.test(String(data.hrPhone).trim())) errors.push('Invalid HR phone number');
  if (data.email && !/^\S+@\S+\.\S+$/.test(String(data.email).trim())) errors.push('Invalid email');
  return errors;
}

async function recalcSupplierBalance(name, session = null) {
  if (!name) return;
  const supplier = await useSession(Supplier.findOne({ name: new RegExp(`^${String(name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }), session);
  if (!supplier) return;
  const exactName = new RegExp(`^${String(supplier.name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
  const purchases = await useSession(Purchase.find({ supplier: exactName }), session);
  const bill = purchases.reduce((sum, pur) => sum + n(pur.amount), 0);
  const paid = purchases.reduce((sum, pur) => sum + n(pur.paid), 0);
  supplier.balance = n(supplier.openingBalance) + bill - paid;
  await supplier.save({ session });
}

router.get('/summary', asyncHandler(async (req, res) => {
  const rows = await Supplier.aggregate([{ $group: {
    _id: null, totalSuppliers: { $sum: 1 },
    totalDue: { $sum: { $cond: [{ $gt: [{ $ifNull: ['$balance', 0] }, 0] }, { $ifNull: ['$balance', 0] }, 0] } },
    totalAdvance: { $sum: { $cond: [{ $lt: [{ $ifNull: ['$balance', 0] }, 0] }, { $abs: { $ifNull: ['$balance', 0] } }, 0] } }
  } }]);
  res.json({ success: true, data: rows[0] || { totalSuppliers: 0, totalDue: 0, totalAdvance: 0 } });
}));

router.get('/', asyncHandler(async (req, res) => {
  if (!wantsPagination(req)) {
    const suppliers = await Supplier.find().sort({ createdAt: -1 });
    return res.json(suppliers);
  }
  const { page, limit, skip } = pagination(req);
  const search = String(req.query.search || '').trim();
  const rx = search ? new RegExp(escapeRegex(search), 'i') : null;
  const filter = rx ? { $or: [{ name: rx }, { phone: rx }, { email: rx }, { category: rx }, { address: rx }, { company: rx }] } : {};
  const rows = await Supplier.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit + 1).lean();
  res.json(pagedPayload(rows, page, limit));
}));

router.get('/:id', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const supplier = await Supplier.findById(req.params.id);
  if (!supplier) return res.status(404).json({ success: false, error: 'Supplier not found' });
  res.json(supplier);
}));

router.post('/', asyncHandler(async (req, res) => {
  const errors = validateSupplierData(req.body);
  if (errors.length) return res.status(400).json({ success: false, error: errors.join(', ') });
  const supplier = await Supplier.create({ ...req.body, balance: n(req.body.openingBalance) });
  res.status(201).json(supplier);
}));

router.put('/:id', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const errors = validateSupplierData(req.body);
  if (errors.length) return res.status(400).json({ success: false, error: errors.join(', ') });
  const oldSupplier = await Supplier.findById(req.params.id);
  if (!oldSupplier) return res.status(404).json({ success: false, error: 'Supplier not found' });
  const supplier = await Supplier.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!sameName(oldSupplier.name, supplier.name)) {
    const oldName = new RegExp(`^${String(oldSupplier.name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
    await Purchase.updateMany({ supplier: oldName }, { $set: { supplier: supplier.name } });
  }
  await recalcSupplierBalance(supplier.name);
  res.json(await Supplier.findById(supplier._id));
}));

router.delete('/:id', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const supplier = await Supplier.findByIdAndDelete(req.params.id);
  if (!supplier) return res.status(404).json({ success: false, error: 'Supplier not found' });
  res.json({ success: true, message: 'Supplier deleted successfully', id: req.params.id });
}));

router.post('/:id/bank', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const supplier = await Supplier.findByIdAndUpdate(req.params.id, { $push: { bankAccounts: req.body } }, { new: true, runValidators: true });
  if (!supplier) return res.status(404).json({ success: false, error: 'Supplier not found' });
  res.json(supplier);
}));

router.post('/:id/mobile', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const supplier = await Supplier.findByIdAndUpdate(req.params.id, { $push: { mobileBankingAccounts: req.body } }, { new: true, runValidators: true });
  if (!supplier) return res.status(404).json({ success: false, error: 'Supplier not found' });
  res.json(supplier);
}));

module.exports = router;
module.exports.recalcSupplierBalance = recalcSupplierBalance;
