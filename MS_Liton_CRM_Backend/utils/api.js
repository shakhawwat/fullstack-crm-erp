const mongoose = require('mongoose');

function idOf(value) {
  if (!value) return '';
  if (typeof value === 'string') return value;
  return String(value._id || value.id || '');
}

function n(value) {
  const number = Number(value || 0);
  return Number.isFinite(number) ? number : 0;
}

function parseQty(qty) {
  if (typeof qty === 'number') return qty;
  const match = String(qty || '').match(/-?[\d.]+/);
  return match ? (parseFloat(match[0]) || 0) : 0;
}

function clamp0(value) {
  return Math.max(0, n(value));
}

function sameName(a, b) {
  return String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
}

function validObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

function validateObjectIdParam(name = 'id') {
  return (req, res, next) => {
    if (!validObjectId(req.params[name])) {
      return res.status(400).json({ success: false, error: `Invalid ${name}` });
    }
    next();
  };
}

function success(res, data, status = 200) {
  return res.status(status).json(data);
}

function created(res, data) {
  return success(res, data, 201);
}

function cleanString(value, fallback = '') {
  if (value === null || value === undefined) return fallback;
  return String(value).trim();
}

function emptyToNull(value) {
  const v = cleanString(value, '');
  return v === '' ? null : v;
}

function buildInvoiceTotals(body) {
  const items = Array.isArray(body.items) ? body.items : [];
  const subtotal = items.reduce((sum, item) => sum + parseQty(item.qty) * n(item.price), 0);
  const discount = n(body.discount);
  const amount = clamp0(subtotal - discount);
  const prev_due = n(body.prev_due ?? body.previousDue);
  const paid = n(body.paid);
  const total_payable = amount + prev_due;
  const due = clamp0(total_payable - paid);
  return { subtotal, discount, amount, prev_due, paid, total_payable, due, isPaid: due <= 0 };
}

function buildPurchaseTotals(body) {
  const items = Array.isArray(body.items) ? body.items : [];
  const subtotal = items.reduce((sum, item) => sum + parseQty(item.qty) * n(item.price), 0);
  const discount = n(body.discount);
  const paid = n(body.paid);
  const prev_due = n(body.prev_due ?? body.previousDue);
  const labour_cost = n(body.labour_cost ?? body.labourCost);
  const transport_cost = n(body.transport_cost ?? body.transportCost);
  const amount = clamp0(subtotal - discount + labour_cost + transport_cost);
  const total_payable = amount + prev_due;
  const due = clamp0(total_payable - paid);
  return { subtotal, discount, amount, paid, prev_due, labour_cost, transport_cost, total_payable, due, isPaid: due <= 0 };
}

module.exports = {
  idOf,
  n,
  parseQty,
  clamp0,
  sameName,
  validObjectId,
  validateObjectIdParam,
  success,
  created,
  cleanString,
  emptyToNull,
  buildInvoiceTotals,
  buildPurchaseTotals,
};
