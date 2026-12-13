const mongoose = require('mongoose');

const purchaseItemSchema = new mongoose.Schema({
  product_id: { type: String, default: '', trim: true },
  barcode: { type: String, default: '', trim: true },
  brand: { type: String, default: '', trim: true },
  category: { type: String, default: '', trim: true },
  category_id: { type: String, default: '', trim: true },
  size: { type: String, default: '', trim: true },
  size_id: { type: String, default: '', trim: true },
  color_name: { type: String, default: '', trim: true },
  color_code: { type: String, default: '', trim: true },
  unit: { type: String, default: '', trim: true },
  purchase_price: { type: Number, default: 0, min: 0 },
  current_stock: { type: Number, default: 0 },
  name: { type: String, required: true, trim: true },
  qty: { type: mongoose.Schema.Types.Mixed, default: 1 },
  price: { type: Number, default: 0 },
}, { _id: true });

const purchaseSchema = new mongoose.Schema({
  supplier: { type: String, required: true, trim: true },
  phone: { type: String, default: '', trim: true },
  address: { type: String, default: '', trim: true },
  date: { type: Date, default: Date.now },
  items: { type: [purchaseItemSchema], default: [] },
  subtotal: { type: Number, default: 0 },
  discount: { type: Number, default: 0 },
  amount: { type: Number, default: 0 },
  paid: { type: Number, default: 0 },
  due: { type: Number, default: 0 },
  prev_due: { type: Number, default: 0 },
  labour_cost: { type: Number, default: 0 },
  transport_cost: { type: Number, default: 0 },
  total_payable: { type: Number, default: 0 },
  isPaid: { type: Boolean, default: false },
}, { timestamps: true });

purchaseSchema.set('toJSON', { virtuals: true, transform: (doc, ret) => { delete ret.__v; return ret; } });

module.exports = mongoose.model('Purchase', purchaseSchema);
