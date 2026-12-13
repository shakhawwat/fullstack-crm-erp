const mongoose = require('mongoose');

const attendanceSchema = new mongoose.Schema({
  employee: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true },
  date: { type: Date, required: true, default: Date.now },
  status: {
    type: String,
    enum: ['Present', 'Absent', 'Late', 'Half Day', 'Leave'],
    default: 'Present'
  },
  checkIn: { type: String, default: '', trim: true },
  checkOut: { type: String, default: '', trim: true },
  overtimeHours: { type: Number, default: 0, min: 0 },
  note: { type: String, default: '', trim: true },
  createdBy: { type: String, default: '', trim: true },
  updatedBy: { type: String, default: '', trim: true },
}, { timestamps: true });

attendanceSchema.index({ employee: 1, date: -1 });
attendanceSchema.index({ date: -1, status: 1 });

attendanceSchema.virtual('id').get(function () { return this._id.toString(); });
attendanceSchema.set('toJSON', { virtuals: true, transform: (doc, ret) => { delete ret.__v; return ret; } });

module.exports = mongoose.model('Attendance', attendanceSchema);
