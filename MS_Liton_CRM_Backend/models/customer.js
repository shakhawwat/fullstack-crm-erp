const mongoose = require('mongoose');

const customerSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, default: null, trim: true, lowercase: true, set: v => (!v ? null : String(v).trim().toLowerCase()) },
  phone: { type: String, required: true, trim: true, unique: true, set: v => String(v || '').trim() },
  emergencyPhone: { type: String, default: null, trim: true, set: v => (!v ? null : String(v).trim()) },
  category: { type: String, default: 'general', trim: true },
  openingBalance: { type: Number, default: 0 },
  balance: { type: Number, default: 0 },
  address: { type: String, default: null, trim: true, set: v => (!v ? null : String(v).trim()) },
  openingDate: { type: Date, default: Date.now },
}, { timestamps: true });

customerSchema.virtual('id').get(function () { return this._id.toString(); });
customerSchema.set('toJSON', { virtuals: true, transform: (doc, ret) => { delete ret.__v; return ret; } });

module.exports = mongoose.model('Customer', customerSchema);
