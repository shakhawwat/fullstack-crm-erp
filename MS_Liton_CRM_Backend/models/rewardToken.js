const mongoose = require('mongoose');

const rewardTokenSchema = new mongoose.Schema({
  tokenCode: {
    type: String,
    required: [true, 'Token code is required'],
    trim: true,
    unique: true,
    uppercase: true,
    set: v => String(v || '').trim().toUpperCase(),
  },
  company: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'RewardCompany',
    required: [true, 'Company is required'],
  },
  productName: { type: String, default: '', trim: true },
  productId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    default: null,
  },
  boxSize: { type: String, default: '', trim: true },
  batchNumber: { type: String, default: '', trim: true },
  calculationType: {
    type: String,
    enum: ['POINT_BASED', 'FIXED_VALUE', 'TOKEN_DEFINED'],
    default: 'POINT_BASED',
  },
  tokenPoints: { type: Number, default: 0, min: 0 },
  moneyPerPoint: { type: Number, default: 0, min: 0 },
  rewardAmount: { type: Number, default: 0, min: 0 },
  receivedDate: { type: Date, default: Date.now },
  expiryDate: { type: Date, default: null },
  status: {
    type: String,
    enum: ['Available', 'Claimed', 'Redeemed', 'Expired', 'Cancelled'],
    default: 'Available',
  },
  claimedBy: {
    type: mongoose.Schema.Types.ObjectId,
    default: null,
  },
  claimedByName: { type: String, default: '', trim: true },
  claimedByPhone: { type: String, default: '', trim: true },
  claimedByType: {
    type: String,
    enum: ['Mistri', 'Customer', ''],
    default: '',
  },
  claimedDate: { type: Date, default: null },
  redeemedDate: { type: Date, default: null },
  redeemedAmount: { type: Number, default: 0, min: 0 },
  remarks: { type: String, default: '', trim: true },
  createdBy: { type: String, default: '', trim: true },
  updatedBy: { type: String, default: '', trim: true },
}, { timestamps: true });

rewardTokenSchema.index({ company: 1, status: 1 });
rewardTokenSchema.index({ status: 1, createdAt: -1 });
rewardTokenSchema.index({ claimedBy: 1, claimedByType: 1 });
rewardTokenSchema.index({ createdAt: -1, _id: -1 });

rewardTokenSchema.virtual('id').get(function () { return this._id.toString(); });
rewardTokenSchema.set('toJSON', {
  virtuals: true,
  transform: (doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('RewardToken', rewardTokenSchema);
