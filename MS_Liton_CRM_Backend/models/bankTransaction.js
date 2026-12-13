const mongoose = require('mongoose');

const bankTransactionSchema = new mongoose.Schema({
  sourceLoan: { type: mongoose.Schema.Types.ObjectId, ref: 'Loan', default: null, index: true },
  bankAccount: { type: mongoose.Schema.Types.ObjectId, ref: 'BankAccount', required: true, index: true },
  type: { type: String, enum: ['Credit', 'Debit'], required: true, index: true },
  amount: { type: Number, required: true, min: 0.01 },
  date: { type: Date, default: Date.now, index: true },
  description: { type: String, required: true, trim: true },
  referenceNo: { type: String, default: '', trim: true, index: true },

  // Bank transaction channel. Existing records remain compatible with the default "Bank" value.
  paymentMethod: {
    type: String,
    enum: ['Bank', 'NPSB', 'Cheque'],
    default: 'Bank',
    index: true,
  },

  // Shared counterparty information used by NPSB and cheque transactions.
  counterpartyBank: { type: String, default: '', trim: true },
  counterpartyAccountName: { type: String, default: '', trim: true },
  counterpartyAccountNumber: { type: String, default: '', trim: true },

  // Cheque tracking. Pending/Bounced/Cancelled cheques do not affect account balance.
  chequeNumber: { type: String, default: '', trim: true, index: true },
  chequeDate: { type: Date, default: null, index: true },
  chequeStatus: {
    type: String,
    enum: ['Pending', 'Cleared', 'Bounced', 'Cancelled'],
    default: 'Pending',
    index: true,
  },
  clearedDate: { type: Date, default: null },

  note: { type: String, default: '', trim: true },
  balanceAfter: { type: Number, default: 0 },
  createdBy: { type: String, default: '', trim: true },
  updatedBy: { type: String, default: '', trim: true },
}, { timestamps: true });

bankTransactionSchema.index({ bankAccount: 1, date: -1, _id: -1 });
bankTransactionSchema.index({ bankAccount: 1, type: 1, date: -1 });
bankTransactionSchema.index({ bankAccount: 1, paymentMethod: 1, date: -1 });
bankTransactionSchema.index({ bankAccount: 1, chequeStatus: 1, chequeDate: -1 });

bankTransactionSchema.virtual('id').get(function () { return this._id.toString(); });
bankTransactionSchema.virtual('affectsBalance').get(function () {
  return this.paymentMethod !== 'Cheque' || this.chequeStatus === 'Cleared';
});
bankTransactionSchema.set('toJSON', {
  virtuals: true,
  transform: (doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('BankTransaction', bankTransactionSchema);
