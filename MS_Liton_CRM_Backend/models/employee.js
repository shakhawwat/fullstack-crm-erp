const mongoose = require('mongoose');

const employeeSchema = new mongoose.Schema({
  employeeId: { type: String, required: true, trim: true, unique: true },
  name: { type: String, required: true, trim: true },
  phone: { type: String, required: true, trim: true },
  email: { type: String, default: null, trim: true, lowercase: true, set: v => (!v ? null : String(v).trim().toLowerCase()) },
  nid: { type: String, default: '', trim: true },
  department: { type: String, required: true, trim: true },
  designation: { type: String, required: true, trim: true },
  employmentType: {
    type: String,
    enum: ['Permanent', 'Contract', 'Part Time', 'Intern'],
    default: 'Permanent'
  },
  joinDate: { type: Date, required: true, default: Date.now },
  basicSalary: { type: Number, default: 0, min: 0 },
  status: {
    type: String,
    enum: ['Active', 'Inactive', 'Resigned', 'Terminated'],
    default: 'Active'
  },
  emergencyContactName: { type: String, default: '', trim: true },
  emergencyContactPhone: { type: String, default: '', trim: true },
  address: { type: String, default: '', trim: true },
  note: { type: String, default: '', trim: true },
  createdBy: { type: String, default: '', trim: true },
  updatedBy: { type: String, default: '', trim: true },
}, { timestamps: true });

employeeSchema.index({ createdAt: -1, _id: -1 });
employeeSchema.index({ department: 1, status: 1 });

employeeSchema.virtual('id').get(function () { return this._id.toString(); });
employeeSchema.set('toJSON', { virtuals: true, transform: (doc, ret) => { delete ret.__v; return ret; } });

module.exports = mongoose.model('Employee', employeeSchema);
