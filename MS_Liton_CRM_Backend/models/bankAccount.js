const mongoose = require('mongoose');

const bankAccountSchema = new mongoose.Schema({
  bankName: { type: String, required: true, trim: true, index: true },
  accountName: { type: String, required: true, trim: true, index: true },
  accountNumber: { type: String, required: true, trim: true, unique: true, index: true },
  branch: { type: String, default: '', trim: true },
  accountType: { type: String, enum: ['Current', 'Savings', 'Loan', 'Other'], default: 'Current', index: true },
  routingNumber: { type: String, default: '', trim: true },
  swiftCode: { type: String, default: '', trim: true },
  openingBalance: { type: Number, default: 0 },
  totalCredit: { type: Number, default: 0, min: 0 },
  totalDebit: { type: Number, default: 0, min: 0 },
  currentBalance: { type: Number, default: 0 },
  transactionCount: { type: Number, default: 0, min: 0 },
  npsbTransactionCount: { type: Number, default: 0, min: 0 },
  chequeTransactionCount: { type: Number, default: 0, min: 0 },
  pendingChequeCount: { type: Number, default: 0, min: 0 },
  clearedChequeCount: { type: Number, default: 0, min: 0 },
  status: { type: String, enum: ['Active', 'Inactive'], default: 'Active', index: true },
  note: { type: String, default: '', trim: true },
  createdBy: { type: String, default: '', trim: true },
  updatedBy: { type: String, default: '', trim: true },
}, { timestamps: true });

bankAccountSchema.index({ createdAt: -1, _id: -1 });
bankAccountSchema.index({ status: 1, createdAt: -1 });

bankAccountSchema.pre('validate', function(next) {
  if (this.isNew) this.currentBalance = Number(this.openingBalance || 0);
  next();
});

bankAccountSchema.virtual('id').get(function () { return this._id.toString(); });
bankAccountSchema.set('toJSON', { virtuals: true, transform: (doc, ret) => { delete ret.__v; return ret; } });

module.exports = mongoose.model('BankAccount', bankAccountSchema);
