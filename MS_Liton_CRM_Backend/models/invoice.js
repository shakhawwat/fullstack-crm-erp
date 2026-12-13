const mongoose = require('mongoose');

const invoiceItemSchema = new mongoose.Schema({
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
  qty: { type: mongoose.Schema.Types.Mixed, required: true, default: 1 },
  price: { type: Number, required: true, min: 0, default: 0 },
}, { _id: true });

const invoiceSchema = new mongoose.Schema({
  id: { type: String, unique: true, required: true, default: () => `INV-${new mongoose.Types.ObjectId()}` },
  invoiceOnlyCustomer: { type: Boolean, default: false },
  customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', default: null },
  mistriReference: { type: mongoose.Schema.Types.ObjectId, ref: 'Mistri', default: null },
  paymentLedgerEnabled: { type: Boolean, default: false },
  returnRevision: { type: Number, default: 0 },
  paymentOnly: { type: Boolean, default: false },
  paymentMethod: { type: String, enum: ['Cash','Bank','Mobile Banking'], default: 'Cash' },
  notes: { type: String, default: '' },
  reference: { type: String, default: '' },
  createdBy: { type: String, default: '' },
  updatedBy: { type: String, default: '' },
  customer: { type: String, required: true, trim: true, index: true },
  phone: { type: String, default: null, trim: true, set: v => (!v ? null : String(v).trim()) },
  address: { type: String, default: null, trim: true, set: v => (!v ? null : String(v).trim()) },
  date: { type: Date, default: Date.now },
  items: { type: [invoiceItemSchema], default: [] },
  subtotal: { type: Number, default: 0 },
  discount: { type: Number, default: 0 },
  amount: { type: Number, default: 0 },
  prev_due: { type: Number, default: 0 },
  total_payable: { type: Number, default: 0 },
  paid: { type: Number, default: 0 },
  due: { type: Number, default: 0 },
  isPaid: { type: Boolean, default: false },
  mistriReferencePhone: { type: String, default: null, trim: true, set: v => (!v ? null : String(v).replace(/\D/g, '').trim()) },
  referenceMistriPhone: { type: String, default: null, trim: true, set: v => (!v ? null : String(v).replace(/\D/g, '').trim()) },
  mistriReferenceName: { type: String, default: null, trim: true, set: v => (!v ? null : String(v).trim()) },
  referenceMistriName: { type: String, default: null, trim: true, set: v => (!v ? null : String(v).trim()) },
}, { timestamps: true });

invoiceSchema.index({ date: -1, _id: -1 });
invoiceSchema.index({ mistriReferencePhone: 1 });
invoiceSchema.index({ referenceMistriPhone: 1 });
invoiceSchema.index({ referencePhone: 1 });
invoiceSchema.index({ mistriPhone: 1 });


// Performance indexes for reference-mistri reward sync and fast memo lookup.
invoiceSchema.index({ createdAt: -1, _id: -1 });
invoiceSchema.index({ amount: 1, mistriReferencePhone: 1, createdAt: 1 });
invoiceSchema.index({ amount: 1, referenceMistriPhone: 1, createdAt: 1 });

invoiceSchema.virtual('displayId').get(function () { return this.id || this._id.toString(); });
invoiceSchema.set('toJSON', { virtuals: true, transform: (doc, ret) => { delete ret.__v; return ret; } });

module.exports = mongoose.model('Invoice', invoiceSchema);
