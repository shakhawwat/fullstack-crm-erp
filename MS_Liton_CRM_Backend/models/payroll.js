const mongoose = require('mongoose');

const payrollSchema = new mongoose.Schema({
  employee: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true },
  month: { type: String, required: true, trim: true },
  basicSalary: { type: Number, default: 0, min: 0 },
  allowances: { type: Number, default: 0, min: 0 },
  overtimePay: { type: Number, default: 0, min: 0 },
  bonus: { type: Number, default: 0, min: 0 },
  deductions: { type: Number, default: 0, min: 0 },
  netSalary: { type: Number, default: 0, min: 0 },
  status: {
    type: String,
    enum: ['Draft', 'Paid', 'Hold'],
    default: 'Draft',
  },
  paymentMethod: {
    type: String,
    enum: ['Cash', 'Bank', 'Mobile Banking', 'Other'],
    default: 'Cash',
  },
  paymentDate: { type: Date, default: null },
  referenceNo: { type: String, default: '', trim: true },
  note: { type: String, default: '', trim: true },
  createdBy: { type: String, default: '', trim: true },
  updatedBy: { type: String, default: '', trim: true },
}, { timestamps: true });

payrollSchema.pre('validate', function (next) {
  const basic = Number(this.basicSalary || 0) || 0;
  const allowances = Number(this.allowances || 0) || 0;
  const overtime = Number(this.overtimePay || 0) || 0;
  const bonus = Number(this.bonus || 0) || 0;
  const deductions = Number(this.deductions || 0) || 0;
  this.netSalary = Math.max(0, basic + allowances + overtime + bonus - deductions);
  next();
});

payrollSchema.index({ employee: 1, month: -1 });
payrollSchema.index({ month: -1, status: 1 });

payrollSchema.virtual('id').get(function () { return this._id.toString(); });
payrollSchema.set('toJSON', { virtuals: true, transform: (doc, ret) => { delete ret.__v; return ret; } });

module.exports = mongoose.model('Payroll', payrollSchema);
