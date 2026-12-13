const mongoose = require('mongoose');

const mistriSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  phone: {
    type: String,
    required: [true, 'Phone number is required'],
    trim: true,
    unique: true,
    set: v => {
      let d = String(v || '').replace(/\D/g, '').trim();
      if (d.startsWith('880') && d.length >= 13) d = `0${d.slice(3)}`;
      if (d.length === 10 && d.startsWith('1')) d = `0${d}`;
      if (d.length > 11 && d.slice(-10).startsWith('1')) d = `0${d.slice(-10)}`;
      return d || String(v || '').trim();
    }
  },
  email: { type: String, trim: true, lowercase: true, default: null, set: v => (!v ? null : String(v).trim().toLowerCase()) },
  address: { type: String, default: null, trim: true },
  category: { type: String, default: 'general', trim: true },
  rating: { type: Number, default: 0, min: 0, max: 5 },
  status: { type: String, enum: ['Active', 'Inactive', 'Deactivated'], default: 'Active' },
  profilePhoto: { type: String, default: null },
  nidFrontPhoto: { type: String, default: null },
  nidBackPhoto: { type: String, default: null },

  // Mistri portal login credentials are generated only when admin clicks the User button.
  // User ID is the mistri phone number; password follows the shop rule and is saved for display.
  portalUserId: { type: String, trim: true, default: null },
  portalPassword: { type: String, trim: true, default: null },
  portalLoginEnabled: { type: Boolean, default: false },
  portalLoginCreatedAt: { type: Date, default: null },

  totalMemoAmount: { type: Number, default: 0 },
  totalPoints: { type: Number, default: 0 },
  totalRewardAmount: { type: Number, default: 0 },
  totalRewardPaidAmount: { type: Number, default: 0 },
  totalPaidPoints: { type: Number, default: 0 },
  rewardBalanceAmount: { type: Number, default: 0 },
  pointsBalance: { type: Number, default: 0 },
  memoReferenceCount: { type: Number, default: 0 },
  lastRewardSyncAt: { type: Date, default: null },
  rewards: [{
    memoReference: { type: String, trim: true, default: '' },
    memoDate: { type: Date, default: Date.now },
    customerName: { type: String, trim: true, default: '' },
    memoAmount: { type: Number, default: 0 },
    points: { type: Number, default: 0 },
    rewardAmount: { type: Number, default: 0 },
    source: { type: String, trim: true, default: 'manual' },
    invoiceId: { type: String, trim: true, default: '' },
    referencePhone: { type: String, trim: true, default: '' },
    note: { type: String, trim: true, default: '' },
    createdAt: { type: Date, default: Date.now }
  }],
  payments: [{
    paymentDate: { type: Date, default: Date.now },
    amount: { type: Number, default: 0 },
    points: { type: Number, default: 0 },
    method: { type: String, trim: true, default: 'Cash' },
    reference: { type: String, trim: true, default: '' },
    note: { type: String, trim: true, default: '' },
    operator: { type: String, trim: true, default: '' },
    createdAt: { type: Date, default: Date.now }
  }],
}, { timestamps: true });



function calculateRewardTotals(rewards, payments) {
  const rewardList = Array.isArray(rewards) ? rewards : [];
  const paymentList = Array.isArray(payments) ? payments : [];
  const rewardTotals = rewardList.reduce((acc, item) => {
    acc.totalMemoAmount += Number(item?.memoAmount || 0) || 0;
    acc.totalPoints += Number(item?.points || 0) || 0;
    acc.totalRewardAmount += Number(item?.rewardAmount || 0) || 0;
    acc.memoReferenceCount += 1;
    return acc;
  }, { totalMemoAmount: 0, totalPoints: 0, totalRewardAmount: 0, memoReferenceCount: 0 });
  const paymentTotals = paymentList.reduce((acc, item) => {
    acc.totalRewardPaidAmount += Number(item?.amount || 0) || 0;
    acc.totalPaidPoints += Number(item?.points || 0) || 0;
    return acc;
  }, { totalRewardPaidAmount: 0, totalPaidPoints: 0 });
  return {
    ...rewardTotals,
    ...paymentTotals,
    rewardBalanceAmount: Math.max(rewardTotals.totalRewardAmount - paymentTotals.totalRewardPaidAmount, 0),
    pointsBalance: Math.max(rewardTotals.totalPoints - paymentTotals.totalPaidPoints, 0),
  };
}

mistriSchema.methods.recalculateRewardTotals = function () {
  const totals = calculateRewardTotals(this.rewards, this.payments);
  this.totalMemoAmount = totals.totalMemoAmount;
  this.totalPoints = totals.totalPoints;
  this.totalRewardAmount = totals.totalRewardAmount;
  this.totalRewardPaidAmount = totals.totalRewardPaidAmount;
  this.totalPaidPoints = totals.totalPaidPoints;
  this.rewardBalanceAmount = totals.rewardBalanceAmount;
  this.pointsBalance = totals.pointsBalance;
  this.memoReferenceCount = totals.memoReferenceCount;
  this.lastRewardSyncAt = new Date();
  return totals;
};

mistriSchema.statics.calculateRewardTotals = calculateRewardTotals;

mistriSchema.pre('save', function (next) {
  if (typeof this.recalculateRewardTotals === 'function') this.recalculateRewardTotals();
  next();
});


// Performance indexes for fast Mistri list, search, portal login and reward lookup.
mistriSchema.index({ createdAt: -1, _id: -1 });
mistriSchema.index({ portalUserId: 1 });
mistriSchema.index({ category: 1, createdAt: -1 });
mistriSchema.index({ status: 1, createdAt: -1 });
mistriSchema.index({ name: 1 });
mistriSchema.index({ updatedAt: -1 });

mistriSchema.virtual('id').get(function () { return this._id.toString(); });
mistriSchema.set('toJSON', { virtuals: true, transform: (doc, ret) => { delete ret.__v; return ret; } });

module.exports = mongoose.model('Mistri', mistriSchema);
