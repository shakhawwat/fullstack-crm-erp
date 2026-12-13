const mongoose = require('mongoose');

const bankAccountSchema = new mongoose.Schema({
  bankName: { type: String, default: '' },
  accountName: { type: String, default: '' },
  accountNumber: { type: String, default: '' },
  branch: { type: String, default: '' },
  swiftCode: { type: String, default: '' },
  routingNumber: { type: String, default: '' },
}, { _id: true });

const mobileBankingSchema = new mongoose.Schema({
  provider: { type: String, default: '' },
  number: { type: String, default: '' },
}, { _id: true });

const supplierSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  phone: { type: String, default: '', trim: true },
  hrPhone: { type: String, default: '', trim: true },
  email: { type: String, default: '', trim: true, lowercase: true },
  company: { type: String, default: '', trim: true },
  category: { type: String, default: '', trim: true },
  address: { type: String, default: '', trim: true },
  openingBalance: { type: Number, default: 0 },
  balance: { type: Number, default: 0 },
  bankAccounts: { type: [bankAccountSchema], default: [] },
  mobileBankingAccounts: { type: [mobileBankingSchema], default: [] },
}, { timestamps: true });

supplierSchema.virtual('totalAccounts').get(function () { return (this.bankAccounts || []).length + (this.mobileBankingAccounts || []).length; });
supplierSchema.virtual('id').get(function () { return this._id.toString(); });
supplierSchema.set('toJSON', { virtuals: true, transform: (doc, ret) => { delete ret.__v; return ret; } });

module.exports = mongoose.model('Supplier', supplierSchema);
