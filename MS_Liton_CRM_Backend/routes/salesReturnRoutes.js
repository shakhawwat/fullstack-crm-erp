const express = require('express');
const mongoose = require('mongoose');
const SalesReturn = require('../models/salesReturn');
const Invoice = require('../models/invoice');
const Customer = require('../models/customer');
const Product = require('../models/product');
const BankAccount = require('../models/bankAccount');
const BankTransaction = require('../models/bankTransaction');
const MobileAccount = require('../models/mobileAccount');
const MobileTransaction = require('../models/mobileTransaction');
const RewardToken = require('../models/rewardToken');
const RewardTokenTransaction = require('../models/rewardTokenTransaction');
const asyncHandler = require('../utils/asyncHandler');
const { validateObjectIdParam, n, parseQty } = require('../utils/api');
const { withTransaction, useSession } = require('../utils/transaction');
const { escapeRegex, wantsPagination, pagination, pagedPayload } = require('../utils/pagination');
const { syncSalesReturnStock, reverseSalesReturnStock, userName } = require('../utils/stock');
const { recalcCustomerBalance } = require('./customerRoutes');
const { syncMistriRewardsForInvoice } = require('../utils/mistriRewards');
const { recalculateAccount } = require('./bankRoutes');
const { recalculateMobileAccount } = require('./mobileBankingRoutes');

const router = express.Router();

function httpError(message, statusCode = 400) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

async function nextReturnNumber(session = null) {
  let query = SalesReturn.findOne({ returnNumber: /^SR-/ }).sort({ createdAt: -1, _id: -1 }).lean();
  if (session) query = query.session(session);
  const lastDoc = await query;
  const match = String(lastDoc?.returnNumber || '').match(/(\d+)$/);
  const nextVal = match ? Number(match[1]) + 1 : 1;
  return `SR-${String(nextVal).padStart(4, '0')}`;
}

// Summary endpoint
router.get('/summary', asyncHandler(async (req, res) => {
  const [totals, conditionStats, methodStats] = await Promise.all([
    SalesReturn.aggregate([
      { $match: { status: 'Completed' } },
      {
        $group: {
          _id: null,
          totalReturns: { $sum: 1 },
          totalGrossReturn: { $sum: { $ifNull: ['$grossReturnAmount', 0] } },
          totalDueAdjustment: { $sum: { $ifNull: ['$dueAdjustment', 0] } },
          totalRefundAmount: { $sum: { $ifNull: ['$refundAmount', 0] } },
          totalStoreCredit: { $sum: { $ifNull: ['$storeCreditAmount', 0] } },
        },
      },
    ]),
    SalesReturn.aggregate([
      { $match: { status: 'Completed' } },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.condition',
          totalQty: { $sum: '$items.returnQty' },
          totalAmount: { $sum: '$items.returnAmount' },
        },
      },
    ]),
    SalesReturn.aggregate([
      { $match: { status: 'Completed' } },
      {
        $group: {
          _id: '$refundMethod',
          count: { $sum: 1 },
          totalAmount: { $sum: '$grossReturnAmount' },
          totalRefund: { $sum: '$refundAmount' },
          totalDueAdj: { $sum: '$dueAdjustment' },
        },
      },
    ]),
  ]);

  const summary = totals[0] || {
    totalReturns: 0,
    totalGrossReturn: 0,
    totalDueAdjustment: 0,
    totalRefundAmount: 0,
    totalStoreCredit: 0,
  };

  res.json({
    success: true,
    data: {
      ...summary,
      conditions: conditionStats,
      methods: methodStats,
    },
  });
}));

// Returnable items for an invoice
router.get('/invoice/:invoiceId/returnable-items', asyncHandler(async (req, res) => {
  const invoiceId = req.params.invoiceId;
  const or = [];
  if (mongoose.Types.ObjectId.isValid(invoiceId)) or.push({ _id: invoiceId });
  or.push({ id: invoiceId });

  const invoice = await Invoice.findOne({ $or: or }).lean();
  if (!invoice) return res.status(404).json({ success: false, error: 'Invoice not found' });

  const completedReturns = await SalesReturn.find({
    invoice: invoice._id,
    status: 'Completed',
  }).lean();

  const returnedQtyByItem = new Map();
  completedReturns.forEach((ret) => {
    (ret.items || []).forEach((item) => {
      const key = String(item.invoiceItemId || item.barcode || item.product_id || item.productName || '');
      returnedQtyByItem.set(key, (returnedQtyByItem.get(key) || 0) + n(item.returnQty));
    });
  });

  const customer = await Customer.findOne({
    name: new RegExp(`^${String(invoice.customer || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
  }).lean();

  const items = (invoice.items || []).map((item, idx) => {
    const soldQty = parseQty(item.qty);
    const key = String(item._id || item.barcode || item.product_id || item.name || idx);
    const alreadyReturnedQty = returnedQtyByItem.get(key) || returnedQtyByItem.get(String(item.name)) || 0;
    const remainingReturnableQty = Math.max(0, soldQty - alreadyReturnedQty);

    return {
      invoiceItemId: String(item._id || idx),
      productId: item.productId || null,
      product_id: item.product_id || '',
      productName: item.name,
      barcode: item.barcode || '',
      brand: item.brand || '',
      category: item.category || '',
      size: item.size || '',
      color_name: item.color_name || '',
      color_code: item.color_code || '',
      unit: item.unit || 'Piece',
      soldQty,
      alreadyReturnedQty,
      remainingReturnableQty,
      originalSalePrice: n(item.price),
      originalCostPrice: require('../middleware/auth').hasPermission(req.user,'sales.buy_rate.view') ? n(item.purchase_price) : null,
      canReturn: remainingReturnableQty > 0,
    };
  });

  res.json({
    success: true,
    data: {
      invoiceId: invoice._id,
      invoiceDisplayId: invoice.id || String(invoice._id),
      invoiceDate: invoice.date || invoice.createdAt,
      customer: invoice.customer,
      customerPhone: invoice.phone,
      customerAddress: invoice.address,
      customerCurrentDue: Math.max(0, n(customer?.balance)),
      invoiceAmount: n(invoice.amount),
      invoicePaid: n(invoice.paid),
      invoiceDue: n(invoice.due),
      items,
    },
  });
}));

// List sales returns
router.get('/', asyncHandler(async (req, res) => {
  const search = String(req.query.search || '').trim();
  const filter = {};

  if (req.query.status) {
    filter.status = req.query.status;
  }
  if (req.query.refundMethod) {
    filter.refundMethod = req.query.refundMethod;
  }
  if (req.query.customer) {
    filter.customer = new RegExp(escapeRegex(req.query.customer), 'i');
  }
  if (req.query.invoice) {
    filter.invoiceDisplayId = new RegExp(escapeRegex(req.query.invoice), 'i');
  }

  const from = req.query.start_date || req.query.date_from;
  const to = req.query.end_date || req.query.date_to;
  if (from || to) {
    filter.returnDate = {};
    if (from) filter.returnDate.$gte = new Date(`${from}T00:00:00`);
    if (to) filter.returnDate.$lte = new Date(`${to}T23:59:59.999`);
  }

  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [
      { returnNumber: rx },
      { invoiceDisplayId: rx },
      { customer: rx },
      { customerPhone: rx },
      { reason: rx },
    ];
  }

  if (!wantsPagination(req)) {
    const rows = await SalesReturn.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .populate('bankAccount', 'bankName accountName accountNumber')
      .populate('mobileAccount', 'provider accountName accountNumber');
    return res.json(rows);
  }

  const { page, limit, skip } = pagination(req);
  const rows = await SalesReturn.find(filter)
    .sort({ createdAt: -1, _id: -1 })
    .skip(skip)
    .limit(limit + 1)
    .populate('bankAccount', 'bankName accountName accountNumber')
    .populate('mobileAccount', 'provider accountName accountNumber')
    .lean();

  res.json(pagedPayload(rows, page, limit));
}));

// Get single sales return
router.get('/:id', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const salesReturn = await SalesReturn.findById(req.params.id)
    .populate('invoice')
    .populate('bankAccount', 'bankName accountName accountNumber')
    .populate('mobileAccount', 'provider accountName accountNumber');

  if (!salesReturn) return res.status(404).json({ success: false, error: 'Sales return not found' });
  res.json(salesReturn);
}));

// Create sales return
router.post('/', asyncHandler(async (req, res) => {
  const body = req.body || {};
  let invoice;
  const createdReturn = await withTransaction(async (session) => {
  if (!session) throw httpError('Invoice returns require transaction support', 503);
  const invoiceIdentifier = body.invoice || body.invoiceId;
  if (!invoiceIdentifier) throw httpError('Original invoice is required');

  const or = [];
  if (mongoose.Types.ObjectId.isValid(invoiceIdentifier)) or.push({ _id: invoiceIdentifier });
  or.push({ id: invoiceIdentifier });

  invoice = await Invoice.findOneAndUpdate({ $or: or }, { $inc: { returnRevision: 1 } }, { new: true, session });
  if (!invoice) throw httpError('Invoice not found', 404);

  const rawItems = Array.isArray(body.items) ? body.items : [];
  if (!rawItems.length) throw httpError('At least one return item is required');

  // Load existing completed returns to prevent over-returns
  const existingReturns = await SalesReturn.find({
    invoice: invoice._id,
    status: 'Completed',
  }).session(session).lean();

  const returnedQtyByItem = new Map();
  existingReturns.forEach((ret) => {
    (ret.items || []).forEach((it) => {
      const key = String(it.invoiceItemId || it.barcode || it.product_id || it.productName || '');
      returnedQtyByItem.set(key, (returnedQtyByItem.get(key) || 0) + n(it.returnQty));
    });
  });

  // Match items against invoice items
  const processedItems = [];
  let grossReturnAmount = 0;

  for (const requestedItem of rawItems) {
    const returnQty = require('../utils/invoiceService').number(requestedItem.returnQty, 'Return quantity');
    if (returnQty <= 0) continue; // Skip zero return quantities

    // Find the original invoice item
    const origItem = (invoice.items || []).find((it, idx) => {
      if (requestedItem.invoiceItemId && String(it._id || idx) === String(requestedItem.invoiceItemId)) return true;
      if (requestedItem.barcode && it.barcode === requestedItem.barcode) return true;
      if (requestedItem.product_id && it.product_id === requestedItem.product_id) return true;
      if (requestedItem.productName && String(it.name).trim().toLowerCase() === String(requestedItem.productName).trim().toLowerCase()) return true;
      return false;
    });

    if (!origItem) {
      throw httpError(`Item ${requestedItem.productName || 'unknown'} was not found on this invoice`);
    }

    const soldQty = parseQty(origItem.qty);
    const itemKey = String(origItem._id || origItem.barcode || origItem.product_id || origItem.name || '');
    const alreadyReturnedQty = returnedQtyByItem.get(itemKey) || returnedQtyByItem.get(String(origItem.name)) || 0;
    const remainingReturnable = Math.max(0, soldQty - alreadyReturnedQty);

    if (returnQty > remainingReturnable) {
      throw httpError(
        `Over-return rejected for ${origItem.name}. Sold: ${soldQty}, Already Returned: ${alreadyReturnedQty}, Attempted: ${returnQty}, Maximum allowed: ${remainingReturnable}`
      );
    }

    returnedQtyByItem.set(itemKey, alreadyReturnedQty + returnQty);

    // Historical sale price from the original invoice MUST be used
    const originalSalePrice = n(origItem.price);
    const originalCostPrice = n(origItem.purchase_price);
    const lineReturnAmount = returnQty * originalSalePrice;
    grossReturnAmount += lineReturnAmount;

    const condition = ['Good', 'Damaged', 'Defective', 'Expired'].includes(requestedItem.condition)
      ? requestedItem.condition
      : 'Good';

    const stockAction = condition === 'Good' ? 'RESTOCK' : 'QUARANTINE_NON_SELLABLE';

    // Find product ref if exists
    let productId = null;
    if (origItem.product_id) {
      const prod = await Product.findOne({ $or: [{ product_id: origItem.product_id }, { barcode: origItem.barcode }] }).select('_id').session(session);
      if (prod) productId = prod._id;
    }

    processedItems.push({
      invoiceItemId: String(origItem._id || ''),
      productId,
      product_id: origItem.product_id || '',
      productName: origItem.name,
      barcode: origItem.barcode || '',
      brand: origItem.brand || '',
      category: origItem.category || '',
      size: origItem.size || '',
      color_name: origItem.color_name || '',
      color_code: origItem.color_code || '',
      unit: origItem.unit || 'Piece',
      soldQty,
      alreadyReturnedQty,
      returnQty,
      originalSalePrice,
      originalCostPrice,
      returnAmount: lineReturnAmount,
      condition,
      stockAction,
      remarks: String(requestedItem.remarks || '').trim(),
    });
  }

  if (!processedItems.length) {
    throw httpError('Please specify return quantity greater than zero');
  }

  // Customer Due & Refund calculations
  const customerDoc = await Customer.findOne({
    name: new RegExp(`^${String(invoice.customer || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
  }).session(session);

  const currentCustomerDue = Math.max(0, n(customerDoc?.balance));
  const dueAdjustment = Math.min(currentCustomerDue, grossReturnAmount);
  const remainingReturnValue = Math.max(0, grossReturnAmount - dueAdjustment);

  const selectedMethod = body.refundMethod || (remainingReturnValue > 0 ? 'Cash Refund' : 'Reduce Customer Due');
  let refundAmount = 0;
  let storeCreditAmount = 0;

  if (selectedMethod === 'Store Credit') {
    storeCreditAmount = remainingReturnValue;
  } else if (['Cash Refund', 'Bank Refund', 'Mobile Banking Refund'].includes(selectedMethod)) {
    refundAmount = remainingReturnValue;
  }

  // Validation for banking accounts
  if (selectedMethod === 'Bank Refund' && refundAmount > 0) {
    if (!body.bankAccount) throw httpError('Bank account is required for Bank Refund');
    const bank = await BankAccount.findById(body.bankAccount).session(session);
    if (!bank) throw httpError('Selected bank account not found');
  }

  if (selectedMethod === 'Mobile Banking Refund' && refundAmount > 0) {
    if (!body.mobileAccount) throw httpError('Mobile banking account is required for Mobile Banking Refund');
    const mob = await MobileAccount.findById(body.mobileAccount).session(session);
    if (!mob) throw httpError('Selected mobile banking account not found');
  }

  // Transaction execution
    const returnNumber = await nextReturnNumber(session);

    const doc = new SalesReturn({
      returnNumber,
      invoice: invoice._id,
      invoiceDisplayId: invoice.id || String(invoice._id),
      customer: invoice.customer,
      customerPhone: invoice.phone,
      customerAddress: invoice.address,
      returnDate: require('../utils/invoiceService').date(body.returnDate),
      items: processedItems,
      grossReturnAmount,
      dueAdjustment,
      refundAmount,
      refundMethod: selectedMethod,
      bankAccount: body.bankAccount || null,
      mobileAccount: body.mobileAccount || null,
      storeCreditAmount,
      reason: String(body.reason || '').trim(),
      status: 'Completed',
      createdBy: userName(req.user),
      updatedBy: userName(req.user),
    });

    await doc.save({ session });

    // 1. Stock adjustments
    await syncSalesReturnStock(doc, req.user, session);

    // 2. Bank refund record if applicable
    if (selectedMethod === 'Bank Refund' && refundAmount > 0) {
      const bankTx = new BankTransaction({
        bankAccount: doc.bankAccount,
        type: 'Debit',
        amount: refundAmount,
        date: doc.returnDate,
        description: `Customer Return Refund: ${doc.returnNumber} (Invoice ${doc.invoiceDisplayId})`,
        referenceNo: doc.returnNumber,
        paymentMethod: 'Bank',
        note: `Customer: ${doc.customer}. Reason: ${doc.reason || 'Sales return'}`,
        createdBy: userName(req.user),
        updatedBy: userName(req.user),
      });
      await bankTx.save({ session });
      await recalculateAccount(doc.bankAccount, session);
    }

    // 3. Mobile Banking refund record if applicable
    if (selectedMethod === 'Mobile Banking Refund' && refundAmount > 0) {
      const mobTx = new MobileTransaction({
        account: doc.mobileAccount,
        date: doc.returnDate,
        type: 'Debit',
        category: 'Refund',
        amount: refundAmount,
        referenceNo: doc.returnNumber,
        counterpartyName: doc.customer,
        counterpartyNumber: doc.customerPhone || '',
        description: `Customer Return Refund: ${doc.returnNumber} (Invoice ${doc.invoiceDisplayId})`,
        note: doc.reason || 'Sales return customer refund',
        createdBy: userName(req.user),
        updatedBy: userName(req.user),
      });
      await mobTx.save({ session });
      await recalculateMobileAccount(doc.mobileAccount, session);
    }

    // 4. Recalculate customer balance
    await recalcCustomerBalance(doc.customer, session);

    await syncMistriRewardsForInvoice(invoice, session);
    return doc;
  });

  // 2. Adjust Reward Tokens if associated
  try {
    for (const it of createdReturn.items) {
      if (it.productId) {
        const availableToken = await RewardToken.findOne({
          productId: it.productId,
          status: 'Available',
        });
        if (availableToken) {
          availableToken.status = 'Cancelled';
          availableToken.remarks = `Cancelled by return ${createdReturn.returnNumber}`;
          await availableToken.save();

          await RewardTokenTransaction.create({
            token: availableToken._id,
            tokenCode: availableToken.tokenCode,
            company: availableToken.company,
            action: 'CANCELLED',
            points: availableToken.tokenPoints,
            rewardAmount: availableToken.rewardAmount,
            remarks: `Cancelled due to Sales Return ${createdReturn.returnNumber}`,
            operator: userName(req.user),
          });
        }
      }
    }
  } catch (err) {
    console.warn('Reward token adjustment after return skipped:', err.message);
  }

  res.status(201).json(createdReturn);
}));

// Cancel sales return
router.post('/:id/cancel', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const salesReturn = await SalesReturn.findById(req.params.id);
  if (!salesReturn) return res.status(404).json({ success: false, error: 'Sales return not found' });
  if (salesReturn.status === 'Cancelled') throw httpError('Sales return is already cancelled');

  const invoice = await Invoice.findById(salesReturn.invoice);

  await withTransaction(async (session) => {
    if (!session) throw httpError('Invoice returns require transaction support', 503);
    await Invoice.updateOne({ _id: salesReturn.invoice }, { $inc: { returnRevision: 1 } }, { session });
    const current = await SalesReturn.findById(salesReturn._id).session(session);
    if (current.status === 'Cancelled') throw httpError('Sales return is already cancelled', 409);
    // 1. Reverse stock movements
    await reverseSalesReturnStock(salesReturn, req.user, session);

    // 2. Reverse Bank Transaction if one was created
    if (salesReturn.refundMethod === 'Bank Refund' && salesReturn.bankAccount) {
      await useSession(
        BankTransaction.deleteMany({ referenceNo: salesReturn.returnNumber }),
        session
      );
      await recalculateAccount(salesReturn.bankAccount, session);
    }

    // 3. Reverse Mobile Banking Transaction if one was created
    if (salesReturn.refundMethod === 'Mobile Banking Refund' && salesReturn.mobileAccount) {
      await useSession(
        MobileTransaction.deleteMany({ referenceNo: salesReturn.returnNumber }),
        session
      );
      await recalculateMobileAccount(salesReturn.mobileAccount, session);
    }

    // 4. Mark return cancelled
    salesReturn.status = 'Cancelled';
    salesReturn.cancelledAt = new Date();
    salesReturn.cancelledBy = userName(req.user);
    salesReturn.cancelReason = String(req.body.reason || 'Cancelled by user').trim();
    await salesReturn.save({ session });

    // 5. Recalculate customer balance
    await recalcCustomerBalance(salesReturn.customer, session);
    if (invoice) await syncMistriRewardsForInvoice(invoice, session);
  });

  res.json({
    success: true,
    message: 'Sales return cancelled successfully',
    data: salesReturn,
  });
}));

module.exports = router;
