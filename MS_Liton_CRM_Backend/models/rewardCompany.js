const mongoose = require('mongoose');

const rewardCompanySchema = new mongoose.Schema({
  companyName: { type: String, required: true, trim: true },
  companyCode: {
    type: String,
    required: true,
    trim: true,
    unique: true,
    uppercase: true,
    set: v => String(v || '').trim().toUpperCase(),
  },
  contactPerson: { type: String, default: '', trim: true },
  phone: { type: String, default: '', trim: true },
  email: {
    type: String,
    trim: true,
    lowercase: true,
    default: null,
    set: v => (!v ? null : String(v).trim().toLowerCase()),
  },
  address: { type: String, default: '', trim: true },
  notes: { type: String, default: '', trim: true },
  status: {
    type: String,
    enum: ['Active', 'Inactive'],
    default: 'Active',
  },
  rewardCalculationType: {
    type: String,
    enum: ['POINT_BASED', 'FIXED_VALUE', 'TOKEN_DEFINED'],
    default: 'POINT_BASED',
  },
  pointsPerToken: { type: Number, default: 10, min: 0 },
  moneyPerPoint: { type: Number, default: 1, min: 0 },
  fixedRewardPerToken: { type: Number, default: 0, min: 0 },
  // Separate physical quantity balance; absent means derive a conservative legacy opening.
  tokenCount: {type:Number, min:0, validate:Number.isSafeInteger, default:undefined},
  tokenCompanyNameKey: {type:String, default:undefined},
  totalTokensCount: { type: Number, default: 0, min: 0 },
  totalRewardDistributed: { type: Number, default: 0, min: 0 },
  createdBy: { type: String, default: '', trim: true },
  updatedBy: { type: String, default: '', trim: true },
}, { timestamps: true });

rewardCompanySchema.index({tokenCompanyNameKey:1}, {unique:true, partialFilterExpression:{status:'Active',tokenCompanyNameKey:{$type:'string'}}});
rewardCompanySchema.index({ createdAt: -1, _id: -1 });
rewardCompanySchema.index({ status: 1, companyName: 1 });

rewardCompanySchema.virtual('id').get(function () { return this._id.toString(); });
rewardCompanySchema.set('toJSON', {
  virtuals: true,
  transform: (doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('RewardCompany', rewardCompanySchema);
