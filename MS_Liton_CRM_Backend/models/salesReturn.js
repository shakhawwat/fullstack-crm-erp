const mongoose = require('mongoose');

const salesReturnItemSchema = new mongoose.Schema({
  invoiceItemId: { type: String, default: '', trim: true },
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', default: null },
  product_id: { type: String, default: '', trim: true },
  productName: { type: String, required: true, trim: true },
  barcode: { type: String, default: '', trim: true },
  brand: { type: String, default: '', trim: true },
  category: { type: String, default: '', trim: true },
  size: { type: String, default: '', trim: true },
  color_name: { type: String, default: '', trim: true },
  color_code: { type: String, default: '', trim: true },
  unit: { type: String, default: 'Piece', trim: true },
  soldQty: { type: Number, required: true, min: 0 },
  alreadyReturnedQty: { type: Number, default: 0, min: 0 },
  returnQty: { type: Number, required: true, min: 0.01 },
  originalSalePrice: { type: Number, required: true, min: 0 },
  originalCostPrice: { type: Number, default: 0, min: 0 },
  returnAmount: { type: Number, required: true, min: 0 },
  condition: {
    type: String,
    enum: ['Good', 'Damaged', 'Defective', 'Expired'],
    default: 'Good',
  },
  stockAction: {
    type: String,
    enum: ['RESTOCK', 'QUARANTINE_NON_SELLABLE', 'NONE'],
    default: 'RESTOCK',
  },
  remarks: { type: String, default: '', trim: true },
}, { _id: true });

const salesReturnSchema = new mongoose.Schema({
  returnNumber: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    index: true,
  },
  invoice: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Invoice',
    required: true,
    index: true,
  },
  invoiceDisplayId: { type: String, required: true, trim: true, index: true },
  customer: { type: String, required: true, trim: true, index: true },
  customerPhone: { type: String, default: null, trim: true },
  customerAddress: { type: String, default: null, trim: true },
  returnDate: { type: Date, default: Date.now, index: true },
  items: { type: [salesReturnItemSchema], default: [] },
  grossReturnAmount: { type: Number, required: true, min: 0, default: 0 },
  dueAdjustment: { type: Number, default: 0, min: 0 },
  refundAmount: { type: Number, default: 0, min: 0 },
  refundMethod: {
    type: String,
    enum: [
      'Reduce Customer Due',
      'Cash Refund',
      'Bank Refund',
      'Mobile Banking Refund',
      'Store Credit',
      'None',
    ],
    default: 'Reduce Customer Due',
  },
  bankAccount: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'BankAccount',
    default: null,
  },
  mobileAccount: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'MobileAccount',
    default: null,
  },
  storeCreditAmount: { type: Number, default: 0, min: 0 },
  reason: { type: String, default: '', trim: true },
  status: {
    type: String,
    enum: ['Completed', 'Cancelled'],
    default: 'Completed',
    index: true,
  },
  cancelledAt: { type: Date, default: null },
  cancelledBy: { type: String, default: '', trim: true },
  cancelReason: { type: String, default: '', trim: true },
  createdBy: { type: String, default: '', trim: true },
  updatedBy: { type: String, default: '', trim: true },
}, { timestamps: true });

salesReturnSchema.index({ createdAt: -1, _id: -1 });
salesReturnSchema.index({ customer: 1, returnDate: -1 });
salesReturnSchema.index({ invoice: 1, status: 1 });

salesReturnSchema.virtual('id').get(function () {
  return this._id.toString();
});

salesReturnSchema.set('toJSON', {
  virtuals: true,
  transform: (doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('SalesReturn', salesReturnSchema);
