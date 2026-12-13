const mongoose = require('mongoose');

const rewardTokenTransactionSchema = new mongoose.Schema({
  token: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'RewardToken',
    required: true,
  },
  tokenCode: { type: String, required: true, trim: true },
  company: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'RewardCompany',
    required: true,
  },
  recipient: {
    type: mongoose.Schema.Types.ObjectId,
    default: null,
  },
  recipientName: { type: String, default: '', trim: true },
  recipientPhone: { type: String, default: '', trim: true },
  recipientType: {
    type: String,
    enum: ['Mistri', 'Customer', 'None'],
    default: 'None',
  },
  points: { type: Number, default: 0 },
  rewardAmount: { type: Number, default: 0 },
  action: {
    type: String,
    enum: [
      'TOKEN_CREATED',
      'CLAIMED',
      'REDEEMED',
      'CANCELLED',
      'STATUS_CHANGED',
      'EDITED',
    ],
    required: true,
  },
  previousStatus: { type: String, default: '' },
  newStatus: { type: String, default: '' },
  batchId: { type: String, default: '', trim: true },
  performedBy: { type: String, default: '', trim: true },
  date: { type: Date, default: Date.now },
  notes: { type: String, default: '', trim: true },
}, { timestamps: true });

rewardTokenTransactionSchema.index({ token: 1, date: -1 });
rewardTokenTransactionSchema.index({ recipient: 1, date: -1 });
rewardTokenTransactionSchema.index({ action: 1, date: -1 });
rewardTokenTransactionSchema.index({ createdAt: -1, _id: -1 });

rewardTokenTransactionSchema.virtual('id').get(function () { return this._id.toString(); });
rewardTokenTransactionSchema.set('toJSON', {
  virtuals: true,
  transform: (doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('RewardTokenTransaction', rewardTokenTransactionSchema);
