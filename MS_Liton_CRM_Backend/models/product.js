const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  product_id: { type: String, required: true, unique: true, trim: true, index: true },
  barcode: { type: String, unique: true, sparse: true, trim: true, set: v => (!v ? undefined : String(v).trim()) },
  name: { type: String, required: true, trim: true, index: true },
  brand: { type: String, default: '', trim: true, index: true },
  category_id: { type: String, default: '', trim: true, index: true },
  category: { type: String, default: 'Paint', trim: true, index: true },
  color_name: { type: String, default: '', trim: true },
  color_code: { type: String, default: '', trim: true, index: true },
  size_id: { type: String, default: '', trim: true, index: true },
  size: { type: String, default: '', trim: true },
  unit: { type: String, default: 'Piece', trim: true },
  purchase_price: { type: Number, default: 0, min: 0 },
  sale_price: { type: Number, default: 0, min: 0 },
  opening_stock: { type: Number, default: 0, min: 0 },
  current_stock: { type: Number, default: 0, min: 0 },
  minimum_stock: { type: Number, default: 0, min: 0 },
  image: { type: String, default: '' },
  status: { type: String, enum: ['Available', 'Low Stock', 'Out of Stock', 'Inactive'], default: 'Available', index: true },
  note: { type: String, default: '', trim: true },
  created_by: { type: String, default: '', trim: true },
  created_at: { type: Date, default: Date.now },
  updated_at: { type: Date, default: Date.now },
}, { timestamps: true });

function computedStatus(current, minimum, explicit) {
  if (String(explicit || '').toLowerCase() === 'inactive') return 'Inactive';
  const stock = Number(current || 0);
  const min = Number(minimum || 0);
  if (stock <= 0) return 'Out of Stock';
  if (min > 0 && stock <= min) return 'Low Stock';
  return 'Available';
}

productSchema.pre('validate', function(next) {
  if (!this.barcode) this.barcode = this.product_id;
  if (this.current_stock === undefined || this.current_stock === null) this.current_stock = Number(this.opening_stock || 0);
  this.status = computedStatus(this.current_stock, this.minimum_stock, this.status);
  if (!this.created_at) this.created_at = new Date();
  this.updated_at = new Date();
  next();
});

productSchema.pre('findOneAndUpdate', async function() {
  const update = this.getUpdate() || {};
  const body = update.$set || update;
  if (body.current_stock !== undefined || body.minimum_stock !== undefined || body.status !== undefined) {
    const existing = await this.model.findOne(this.getQuery()).select('current_stock minimum_stock status').lean();
    const current = body.current_stock !== undefined ? body.current_stock : existing?.current_stock;
    const minimum = body.minimum_stock !== undefined ? body.minimum_stock : existing?.minimum_stock;
    const status = body.status !== undefined ? body.status : existing?.status;
    body.status = computedStatus(current, minimum, status);
  }
  body.updated_at = new Date();
  if (update.$set) update.$set = body;
  else Object.assign(update, body);
  this.setUpdate(update);
});

productSchema.index({ name: 'text', brand: 'text', category: 'text', color_code: 'text', color_name: 'text', barcode: 'text', product_id: 'text', size: 'text' });
productSchema.index({ createdAt: -1, _id: -1 });
productSchema.virtual('id').get(function () { return this._id.toString(); });
productSchema.set('toJSON', { virtuals: true, transform: (doc, ret) => { delete ret.__v; return ret; } });

productSchema.statics.stockStatus = computedStatus;
module.exports = mongoose.model('Product', productSchema);
