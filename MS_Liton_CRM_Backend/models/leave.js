const mongoose = require('mongoose');

const leaveSchema = new mongoose.Schema({
  employee: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true },
  leaveType: {
    type: String,
    enum: ['Casual', 'Sick', 'Annual', 'Unpaid', 'Other'],
    default: 'Casual'
  },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  totalDays: { type: Number, default: 1, min: 0.5 },
  status: {
    type: String,
    enum: ['Pending', 'Approved', 'Rejected', 'Cancelled'],
    default: 'Pending'
  },
  reason: { type: String, required: true, trim: true },
  approvedBy: { type: String, default: '', trim: true },
  decisionNote: { type: String, default: '', trim: true },
  createdBy: { type: String, default: '', trim: true },
  updatedBy: { type: String, default: '', trim: true },
}, { timestamps: true });

leaveSchema.pre('validate', function(next) {
  if (!this.totalDays || this.totalDays <= 0) {
    if (this.startDate && this.endDate) {
      const diff = Math.abs(new Date(this.endDate) - new Date(this.startDate));
      this.totalDays = Math.max(1, Math.round(diff / (1000 * 60 * 60 * 24)) + 1);
    } else {
      this.totalDays = 1;
    }
  }
  next();
});

leaveSchema.index({ employee: 1, startDate: -1 });
leaveSchema.index({ status: 1, startDate: -1 });

leaveSchema.virtual('id').get(function () { return this._id.toString(); });
leaveSchema.set('toJSON', { virtuals: true, transform: (doc, ret) => { delete ret.__v; return ret; } });

module.exports = mongoose.model('Leave', leaveSchema);
