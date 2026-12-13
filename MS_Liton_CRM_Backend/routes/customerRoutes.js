const express = require('express');
const Customer = require('../models/customer');
const Invoice = require('../models/invoice');
const { validateObjectIdParam, n, sameName } = require('../utils/api');
const asyncHandler = require('../utils/asyncHandler');
const { useSession } = require('../utils/transaction');
const { escapeRegex, wantsPagination, pagination, pagedPayload } = require('../utils/pagination');

const router = express.Router();

function validateCustomerData(data) {
  const errors = [];
  if (data.phone && !/^\+?\d{7,15}$/.test(String(data.phone).trim())) errors.push('Invalid phone number');
  if (data.emergencyPhone && !/^\+?\d{7,15}$/.test(String(data.emergencyPhone).trim())) errors.push('Invalid emergency phone number');
  if (data.email && !/^\S+@\S+\.\S+$/.test(String(data.email).trim())) errors.push('Invalid email');
  return errors;
}

async function createCustomerRecord(data, session = null) {
  const errors = validateCustomerData(data);
  if (errors.length) throw Object.assign(new Error(errors.join(', ')), {statusCode:400});
  const customer = new Customer({...data, balance:n(data.openingBalance)});
  await customer.save({session});
  return customer;
}

const SalesReturn = require('../models/salesReturn');

async function recalcCustomerBalance(name, session = null) {
  if (!name) return;
  const customer = await useSession(Customer.findOne({ name: new RegExp(`^${String(name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }), session);
  if (!customer) return;
  const exactName = new RegExp(`^${String(customer.name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
  const invoiceOnly = await useSession(Invoice.find({customer:exactName,invoiceOnlyCustomer:true}).select("_id").lean(),session);
  const [invoices, returns] = await Promise.all([
    useSession(Invoice.find({ customer: exactName, invoiceOnlyCustomer:{$ne:true} }), session),
    useSession(SalesReturn.find({ customer: exactName, status: 'Completed', invoice:{$nin:invoiceOnly.map(i=>i._id)} }), session),
  ]);
  const bill = invoices.reduce((sum, inv) => sum + n(inv.amount), 0);
  const paid = invoices.reduce((sum, inv) => sum + n(inv.paid), 0);
  const dueAdjustment = returns.reduce((sum, ret) => sum + n(ret.dueAdjustment), 0);
  const storeCredit = returns.reduce((sum, ret) => sum + n(ret.storeCreditAmount), 0);
  customer.balance = n(customer.openingBalance) + bill - paid - dueAdjustment - storeCredit;
  await customer.save({ session });
}

router.get('/summary', asyncHandler(async (req, res) => {
  const [customerRows, invoiceRows] = await Promise.all([
    Customer.aggregate([{ $group: { _id: null, totalCustomers: { $sum: 1 }, openingBalance: { $sum: { $ifNull: ['$openingBalance', 0] } }, totalDue: { $sum: { $cond: [{ $gt: [{ $ifNull: ['$balance', 0] }, 0] }, { $ifNull: ['$balance', 0] }, 0] } } } }]),
    Invoice.aggregate([{ $group: { _id: null, totalBill: { $sum: { $ifNull: ['$amount', 0] } }, totalReceived: { $sum: { $ifNull: ['$paid', 0] } } } }])
  ]);
  res.json({ success: true, data: {
    totalCustomers: customerRows[0]?.totalCustomers || 0,
    openingBalance: customerRows[0]?.openingBalance || 0,
    totalDue: customerRows[0]?.totalDue || 0,
    totalBill: invoiceRows[0]?.totalBill || 0,
    totalReceived: invoiceRows[0]?.totalReceived || 0
  } });
}));

router.get('/', asyncHandler(async (req, res) => {
  if (!wantsPagination(req)) {
    const customers = await Customer.find().sort({ createdAt: -1 });
    return res.json(customers);
  }
  const { page, limit, skip } = pagination(req);
  const search = String(req.query.search || '').trim();
  const rx = search ? new RegExp(escapeRegex(search), 'i') : null;
  const filter = rx ? { $or: [{ name: rx }, { phone: rx }, { email: rx }, { category: rx }, { address: rx }] } : {};
  const rows = await Customer.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit + 1).lean();
  res.json(pagedPayload(rows, page, limit));
}));

router.get('/:id', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const customer = await Customer.findById(req.params.id);
  if (!customer) return res.status(404).json({ success: false, error: 'Customer not found' });
  res.json(customer);
}));

router.post('/', asyncHandler(async (req, res) => {
  const errors = validateCustomerData(req.body);
  if (errors.length) return res.status(400).json({ success: false, error: errors.join(', ') });
  const customer = await createCustomerRecord(req.body);
  res.status(201).json(customer);
}));

router.put('/:id', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const errors = validateCustomerData(req.body);
  if (errors.length) return res.status(400).json({ success: false, error: errors.join(', ') });
  const oldCustomer = await Customer.findById(req.params.id);
  if (!oldCustomer) return res.status(404).json({ success: false, error: 'Customer not found' });
  const updated = await Customer.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!sameName(oldCustomer.name, updated.name)) {
    const oldName = new RegExp(`^${String(oldCustomer.name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
    await Invoice.updateMany({ customer: oldName }, { $set: { customer: updated.name } });
    await SalesReturn.updateMany({ customer: oldName }, { $set: { customer: updated.name } });
  }
  await recalcCustomerBalance(updated.name);
  res.json(await Customer.findById(updated._id));
}));

router.delete('/:id', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const deleted = await Customer.findByIdAndDelete(req.params.id);
  if (!deleted) return res.status(404).json({ success: false, error: 'Customer not found' });
  res.json({ success: true, message: 'Customer deleted successfully', id: req.params.id });
}));

module.exports = router;
module.exports.recalcCustomerBalance = recalcCustomerBalance;

module.exports.createCustomerRecord = createCustomerRecord;
module.exports.validateCustomerData = validateCustomerData;
