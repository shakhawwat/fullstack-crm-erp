const mongoose = require('mongoose');

const mobileTransactionSchema = new mongoose.Schema({
  sourceLoan: { type: mongoose.Schema.Types.ObjectId, ref: 'Loan', default: null, index: true },
  account: { type: mongoose.Schema.Types.ObjectId, ref: 'MobileAccount', required: true },
  date: { type: Date, default: Date.now },
  type: {
    type: String,
    enum: ['Credit', 'Debit'],
    required: true,
  },
  category: {
    type: String,
    enum: [
      'Receive Money',
      'Cash In',
      'Send Money',
      'Cash Out',
      'Payment',
      'Mobile Recharge',
      'Refund',
      'Adjustment',
    ],
    default: 'Receive Money',
  },
  amount: { type: Number, required: true, min: 0.01 },
  charge: { type: Number, default: 0, min: 0 },
  referenceNo: { type: String, default: '', trim: true },
  counterpartyName: { type: String, default: '', trim: true },
  counterpartyNumber: { type: String, default: '', trim: true },
  description: { type: String, required: true, trim: true },
  note: { type: String, default: '', trim: true },
  balanceAfter: { type: Number, default: 0 },
  createdBy: { type: String, default: '', trim: true },
  updatedBy: { type: String, default: '', trim: true },
}, { timestamps: true });

mobileTransactionSchema.index({ account: 1, date: -1, _id: -1 });
mobileTransactionSchema.index({ account: 1, type: 1, date: -1 });
mobileTransactionSchema.index({ date: -1, _id: -1 });

mobileTransactionSchema.virtual('id').get(function () { return this._id.toString(); });
mobileTransactionSchema.set('toJSON', {
  virtuals: true,
  transform: (doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('MobileTransaction', mobileTransactionSchema);
