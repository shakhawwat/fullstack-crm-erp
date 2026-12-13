const mongoose = require('mongoose');

const stockMovementSchema = new mongoose.Schema({
  movement_id: { type: String, required: true, unique: true, trim: true, index: true },
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
  product_id: { type: String, default: '', trim: true, index: true },
  product_name: { type: String, default: '', trim: true, index: true },
  movement_type: { type: String, enum: ['IN', 'OUT'], required: true, index: true },
  quantity: { type: Number, required: true, min: 0 },
  source: { type: String, default: '', trim: true, index: true },
  reference_no: { type: String, default: '', trim: true, index: true },
  stock_before: { type: Number, default: 0 },
  stock_after: { type: Number, default: 0 },
  date: { type: Date, default: Date.now, index: true },
  created_by: { type: String, default: '', trim: true },
  note: { type: String, default: '', trim: true },
  created_at: { type: Date, default: Date.now },
}, { timestamps: true });

stockMovementSchema.index({ product: 1, date: -1 });
stockMovementSchema.index({ reference_no: 1, source: 1 });
stockMovementSchema.virtual('id').get(function () { return this._id.toString(); });
stockMovementSchema.set('toJSON', { virtuals: true, transform: (doc, ret) => { delete ret.__v; return ret; } });

module.exports = mongoose.model('StockMovement', stockMovementSchema);
