const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  loanNumber: { type: String, required: true, unique: true },
  loanType: { type: String, enum: ['GIVEN', 'TAKEN'], required: true },
  partyType: { type: String, enum: ['CUSTOMER', 'SUPPLIER', 'MISTRI', 'EMPLOYEE', 'OTHER'], required: true },
  party: { type: mongoose.Schema.Types.ObjectId, default: null },
  partyName: { type: String, required: true, trim: true }, phone: String, address: String,
  principalAmount: { type: Number, required: true, min: 0.01 },
  interestEnabled: Boolean, interestType: { type: String, enum: ['NONE', 'FIXED', 'PERCENTAGE'] }, interestRate: Number, interestAmount: Number, totalPayable: Number,
  startDate: { type: Date, required: true }, maturityDate: { type: Date, required: true },
  installmentEnabled: Boolean, installmentFrequency: String, installmentAmount: Number, numberOfInstallments: Number,
  installments: [{ _id: false, installmentNumber: Number, dueDate: Date, amount: Number }],
  paymentMethod: { type: String, enum: ['Cash', 'Bank', 'Mobile Banking'], required: true },
  bankAccount: { type: mongoose.Schema.Types.ObjectId, ref: 'BankAccount', default: null },
  mobileBankingAccount: { type: mongoose.Schema.Types.ObjectId, ref: 'MobileAccount', default: null },
  purpose: String, notes: String, cancelled: { type: Boolean, default: false },
  version: { type: Number, default: 0 }, createdBy: String,
  audit: [{ _id: false, action: String, operator: String, date: Date, notes: String }],
}, { timestamps: true });
schema.index({ loanType: 1, startDate: -1 });
schema.index({ partyType: 1, party: 1 });
schema.index({ cancelled: 1, maturityDate: 1 });
module.exports = mongoose.model('Loan', schema);
