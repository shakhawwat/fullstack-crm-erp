const mongoose = require('mongoose');
// Durable idempotency receipts are committed with the financial transaction.
module.exports = mongoose.model('LoanOperation', new mongoose.Schema({
  key: { type: String, required: true, unique: true }, hash: { type: String, required: true },
  loan: { type: mongoose.Schema.Types.ObjectId, ref: 'Loan', required: true },
  payment: { type: mongoose.Schema.Types.ObjectId, ref: 'LoanPayment', default: null },
}, { timestamps: true }));
