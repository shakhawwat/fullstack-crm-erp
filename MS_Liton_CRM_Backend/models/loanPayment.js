const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  loan: { type: mongoose.Schema.Types.ObjectId, ref: 'Loan', required: true, index: true },
  paymentNumber: { type: String, unique: true, required: true },
  kind: { type: String, enum: ['INITIAL', 'REPAYMENT', 'REVERSAL'], required: true },
  paymentDate: { type: Date, required: true }, amount: { type: Number, required: true, min: 0.01 },
  principalAmount: Number, interestAmount: Number,
  paymentDirection: { type: String, enum: ['IN', 'OUT'], required: true },
  paymentMethod: { type: String, enum: ['Cash', 'Bank', 'Mobile Banking'], required: true },
  bankAccount: { type: mongoose.Schema.Types.ObjectId, ref: 'BankAccount', default: null },
  mobileBankingAccount: { type: mongoose.Schema.Types.ObjectId, ref: 'MobileAccount', default: null },
  bankTransaction: { type: mongoose.Schema.Types.ObjectId, ref: 'BankTransaction' },
  mobileTransaction: { type: mongoose.Schema.Types.ObjectId, ref: 'MobileTransaction' },
  reverses: { type: mongoose.Schema.Types.ObjectId, ref: 'LoanPayment', default: null },
  reference: String, notes: String, createdBy: String,
}, { timestamps: true });
schema.index({ loan: 1, paymentDate: 1, _id: 1 });
schema.index({ reverses: 1 }, { unique: true, partialFilterExpression: { reverses: { $type: 'objectId' } } });
module.exports = mongoose.model('LoanPayment', schema);
