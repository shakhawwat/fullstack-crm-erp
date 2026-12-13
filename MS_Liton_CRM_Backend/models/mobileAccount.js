const mongoose = require('mongoose');

const mobileAccountSchema = new mongoose.Schema({
  provider: {
    type: String,
    enum: ['bKash', 'Nagad', 'Rocket', 'Upay', 'Tap', 'Other'],
    required: true,
  },
  accountType: {
    type: String,
    enum: ['Personal', 'Merchant', 'Agent', 'Corporate', 'Other'],
    default: 'Personal',
  },
  accountName: { type: String, required: true, trim: true },
  accountNumber: { type: String, required: true, trim: true, unique: true },
  openingBalance: { type: Number, default: 0 },
  currentBalance: { type: Number, default: 0 },
  totalCredit: { type: Number, default: 0, min: 0 },
  totalDebit: { type: Number, default: 0, min: 0 },
  totalCharges: { type: Number, default: 0, min: 0 },
  transactionCount: { type: Number, default: 0, min: 0 },
  status: {
    type: String,
    enum: ['Active', 'Inactive'],
    default: 'Active',
  },
  note: { type: String, default: '', trim: true },
  createdBy: { type: String, default: '', trim: true },
  updatedBy: { type: String, default: '', trim: true },
}, { timestamps: true });

mobileAccountSchema.pre('validate', function (next) {
  if (this.isNew) {
    this.currentBalance = Number(this.openingBalance || 0);
  }
  next();
});

mobileAccountSchema.index({ createdAt: -1, _id: -1 });
mobileAccountSchema.index({ status: 1, createdAt: -1 });
mobileAccountSchema.index({ provider: 1, status: 1 });

mobileAccountSchema.virtual('id').get(function () { return this._id.toString(); });
mobileAccountSchema.set('toJSON', { virtuals: true, transform: (doc, ret) => { delete ret.__v; return ret; } });

module.exports = mongoose.model('MobileAccount', mobileAccountSchema);
