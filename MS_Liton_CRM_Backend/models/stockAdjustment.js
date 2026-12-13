const mongoose = require('mongoose');

const stockAdjustmentSchema = new mongoose.Schema({
  adjustment_id: { type: String, required: true, unique: true, trim: true, index: true },
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
  product_id: { type: String, default: '', trim: true },
  product_name: { type: String, default: '', trim: true },
  adjustment_type: { type: String, enum: ['Add Stock', 'Reduce Stock', 'Damage Stock', 'Expired Stock', 'Correction'], required: true, index: true },
  quantity: { type: Number, required: true, min: 0 },
  stock_before: { type: Number, default: 0 },
  stock_after: { type: Number, default: 0 },
  reason: { type: String, default: '', trim: true },
  date: { type: Date, default: Date.now, index: true },
  adjusted_by: { type: String, default: '', trim: true },
  note: { type: String, default: '', trim: true },
  created_at: { type: Date, default: Date.now },
}, { timestamps: true });

stockAdjustmentSchema.index({ product: 1, date: -1 });
stockAdjustmentSchema.virtual('id').get(function () { return this._id.toString(); });
stockAdjustmentSchema.set('toJSON', { virtuals: true, transform: (doc, ret) => { delete ret.__v; return ret; } });

module.exports = mongoose.model('StockAdjustment', stockAdjustmentSchema);
