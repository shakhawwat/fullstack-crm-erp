const mongoose = require('mongoose');

const expenseSchema = new mongoose.Schema({
  expense_id: { type: String, required: true, unique: true, trim: true },
  date: { type: Date, default: Date.now, index: true },
  category: { type: String, required: true, trim: true, index: true },
  title: { type: String, required: true, trim: true, index: true },
  amount: { type: Number, required: true, min: 0, default: 0 },
  payment_method: { type: String, enum: ['Cash', 'bKash', 'Nagad', 'Bank', 'Due/Unpaid'], default: 'Cash', index: true },
  paid_by: { type: String, default: '', trim: true },
  receiver_name: { type: String, default: '', trim: true, index: true },
  reference_no: { type: String, default: '', trim: true, index: true },
  attachment: { type: String, default: '' },
  status: { type: String, enum: ['Paid', 'Unpaid', 'Partial'], default: 'Paid', index: true },
  note: { type: String, default: '', trim: true },
  created_by: { type: String, default: '', trim: true },
  created_at: { type: Date, default: Date.now },
  updated_at: { type: Date, default: Date.now },
}, { timestamps: true });

expenseSchema.pre('save', function(next) {
  if (!this.created_at) this.created_at = new Date();
  this.updated_at = new Date();
  next();
});

expenseSchema.pre('findOneAndUpdate', function(next) {
  this.set({ updated_at: new Date() });
  next();
});

expenseSchema.index({ createdAt: -1, _id: -1 });
expenseSchema.index({ category: 1, date: -1 });
expenseSchema.index({ payment_method: 1, date: -1 });
expenseSchema.index({ status: 1, date: -1 });

expenseSchema.virtual('id').get(function () { return this._id.toString(); });
expenseSchema.set('toJSON', { virtuals: true, transform: (doc, ret) => { delete ret.__v; return ret; } });

module.exports = mongoose.model('Expense', expenseSchema);
