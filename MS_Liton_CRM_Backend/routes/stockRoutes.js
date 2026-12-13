const express = require('express');
const mongoose = require('mongoose');
const Product = require('../models/product');
const StockMovement = require('../models/stockMovement');
const StockAdjustment = require('../models/stockAdjustment');
const StockCategory = require('../models/stockCategory');
const StockSize = require('../models/stockSize');
const asyncHandler = require('../utils/asyncHandler');
const { validateObjectIdParam, n } = require('../utils/api');
const { requirePermission, hasPermission } = require('../middleware/auth');
const { statusFor, stockValue, nextProductId, nextAdjustmentId, generateBarcode, applyMovement, createOpeningMovement, userName } = require('../utils/stock');
const { withTransaction } = require('../utils/transaction');
const { wantsPagination, pagination, pagedPayload } = require('../utils/pagination');

const router = express.Router();

const DEFAULT_CATEGORIES = ['Paint','Primer','Sealer','Putty','Thinner','Varnish','Brush','Roller','Sandpaper','Spray Paint','Color Pigment','Adhesive','Tools','Hardware','Other'];
const DEFAULT_SIZES = ['250 ml','500 ml','1 Litre','2 Litre','3.64 Litre','4 Litre','5 Litre','10 Litre','18 Litre','20 Litre'];
const DEFAULT_UNITS = ['Piece','Bucket','Can','Box','Packet','Kg','Litre','Roll','Set','Other'];

function escapeRegex(value) { return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
function rx(value) { return new RegExp(escapeRegex(value), 'i'); }
function normalizeName(value) { return String(value || '').trim(); }
function deny(res) { return res.status(403).json({ success: false, message: 'You do not have permission to perform this action.' }); }
function requireAnyPermission(...permissions) {
  return async function anyPermission(req, res, next) {
    try {
      if (!req.user) {
        const { protect } = require('../middleware/auth');
        await protect(req, res, () => {});
        if (res.headersSent) return;
      }
      if (!permissions.length || permissions.some(p => hasPermission(req.user, p))) return next();
      return deny(res);
    } catch (err) {
      return deny(res);
    }
  };
}
async function nextCode(Model, field, prefix, pad = 4) {
  const row = await Model.findOne({ [field]: new RegExp(`^${prefix}-`) }).sort({ createdAt: -1, _id: -1 }).lean();
  const last = String(row?.[field] || '').match(/(\d+)$/);
  const next = last ? Number(last[1]) + 1 : 1;
  return `${prefix}-${String(next).padStart(pad, '0')}`;
}
async function ensureStockMetaDefaults() {
  for (const name of DEFAULT_CATEGORIES) {
    const exists = await StockCategory.findOne({ name: new RegExp(`^${escapeRegex(name)}$`, 'i') });
    if (!exists) await StockCategory.create({ category_id: await nextCode(StockCategory, 'category_id', 'CAT'), name, status: 'Active' });
  }
  for (const name of DEFAULT_SIZES) {
    const exists = await StockSize.findOne({ name: new RegExp(`^${escapeRegex(name)}$`, 'i') });
    if (!exists) await StockSize.create({ size_id: await nextCode(StockSize, 'size_id', 'SIZE'), name, unit_type: name.toLowerCase().includes('ml') ? 'ml' : 'Litre', status: 'Active' });
  }
}
function productSearchQuery(q) {
  const and = [];
  const term = q.search || q.q;
  if (term) {
    const r = rx(term);
    and.push({ $or: [{ product_id: r }, { barcode: r }, { name: r }, { brand: r }, { category: r }, { category_id: r }, { color_code: r }, { color_name: r }, { size: r }, { size_id: r }, { unit: r }] });
  }
  if (q.category) and.push({ $or: [{ category: q.category }, { category_id: q.category }] });
  if (q.brand) and.push({ brand: q.brand });
  if (q.status) and.push({ status: q.status });
  if (String(q.low_stock_only || '').toLowerCase() === 'true') and.push({ current_stock: { $gt: 0 }, $expr: { $lte: ['$current_stock', '$minimum_stock'] } });
  if (String(q.out_of_stock_only || '').toLowerCase() === 'true') and.push({ current_stock: { $lte: 0 } });
  return and.length ? { $and: and } : {};
}
function canViewBuyRateBackend(user) { return hasPermission(user, 'stock.buy_rate.view') || hasPermission(user, 'sales.buy_rate.view') || hasPermission(user, 'reports.profit_loss.view'); }
function normalizeProductBody(body, user, existing = null) {
  const has = key => Object.prototype.hasOwnProperty.call(body, key);
  const text = (key, fallback = '') => has(key) ? String(body[key] ?? '').trim() : String(fallback ?? '').trim();
  const number = (key, fallback = 0) => has(key) ? Math.max(0, n(body[key])) : Math.max(0, n(fallback));
  const product_id = text('product_id', existing?.product_id);
  const openingStock = number('opening_stock', existing?.opening_stock);
  const currentStock = has('current_stock') ? number('current_stock') : (existing ? n(existing.current_stock) : openingStock);
  const minimumStock = number('minimum_stock', existing?.minimum_stock);
  return {
    product_id,
    barcode: text('barcode', existing?.barcode || product_id) || product_id,
    name: text('name', existing?.name),
    brand: text('brand', existing?.brand),
    category_id: text('category_id', existing?.category_id),
    category: has('category_name') ? text('category_name') : text('category', existing?.category || 'Paint'),
    color_name: text('color_name', existing?.color_name),
    color_code: text('color_code', existing?.color_code),
    size_id: text('size_id', existing?.size_id),
    size: has('size_name') ? text('size_name') : text('size', existing?.size),
    unit: text('unit', existing?.unit || 'Piece'),
    purchase_price: number('purchase_price', existing?.purchase_price),
    sale_price: number('sale_price', existing?.sale_price),
    opening_stock: openingStock,
    current_stock: currentStock,
    minimum_stock: minimumStock,
    image: has('image') ? (body.image || '') : (existing?.image || ''),
    status: statusFor(currentStock, minimumStock, has('status') ? body.status : existing?.status),
    note: text('note', existing?.note),
    created_by: existing?.created_by || userName(user),
    updated_at: new Date(),
  };
}
function productDto(p, user) {
  const dto = { ...p, id: String(p._id || p.id || ''), category_name: p.category || '', size_name: p.size || '' };
  if (!canViewBuyRateBackend(user)) dto.purchase_price = null;
  return dto;
}
async function stockSummary() {
  const products = await Product.find().lean();
  const [damaged, expired] = await Promise.all([
    StockAdjustment.aggregate([{ $match: { adjustment_type: 'Damage Stock' } }, { $group: { _id: null, qty: { $sum: '$quantity' } } }]),
    StockAdjustment.aggregate([{ $match: { adjustment_type: 'Expired Stock' } }, { $group: { _id: null, qty: { $sum: '$quantity' } } }]),
  ]);
  return {
    total_products: products.length,
    total_stock_quantity: products.reduce((sum, p) => sum + n(p.current_stock), 0),
    total_stock_value: products.reduce((sum, p) => sum + stockValue(p), 0),
    low_stock_items: products.filter(p => p.status === 'Low Stock' || (n(p.current_stock) > 0 && n(p.current_stock) <= n(p.minimum_stock))).length,
    out_of_stock_items: products.filter(p => p.status === 'Out of Stock' || n(p.current_stock) <= 0).length,
    damaged_expired_items: n(damaged?.[0]?.qty) + n(expired?.[0]?.qty),
  };
}

router.get('/meta', requireAnyPermission('stock.view', 'stock.create', 'stock.edit', 'stock.category.create', 'stock.size.create', 'sales.create', 'purchase.create'), asyncHandler(async (req, res) => {
  await ensureStockMetaDefaults();
  const [brands, categoryDocs, sizeDocs] = await Promise.all([
    Product.distinct('brand'),
    StockCategory.find().sort({ name: 1 }).lean(),
    StockSize.find().sort({ name: 1 }).lean(),
  ]);
  const productCategories = await Product.distinct('category');
  const productSizes = await Product.distinct('size');
  const categories = Array.from(new Set([...categoryDocs.map(x => x.name), ...productCategories.filter(Boolean), ...DEFAULT_CATEGORIES]));
  const sizes = Array.from(new Set([...sizeDocs.map(x => x.name), ...productSizes.filter(Boolean), ...DEFAULT_SIZES]));
  res.json({ success: true, data: { categories, sizes, units: DEFAULT_UNITS, brands: brands.filter(Boolean).sort(), category_records: categoryDocs, size_records: sizeDocs } });
}));

router.get('/summary', requirePermission('stock.view'), asyncHandler(async (req, res) => res.json({ success: true, data: await stockSummary() })));
router.get('/low-stock', requirePermission('stock.view'), asyncHandler(async (req, res) => {
  const rows = await Product.find({ current_stock: { $gt: 0 }, $expr: { $lte: ['$current_stock', '$minimum_stock'] } }).sort({ current_stock: 1 }).limit(Math.min(100, Math.max(1, Number(req.query.limit || 20) || 20))).lean();
  res.json({ success: true, data: rows.map(p => productDto(p, req.user)) });
}));
router.get('/out-of-stock', requirePermission('stock.view'), asyncHandler(async (req, res) => {
  const rows = await Product.find({ current_stock: { $lte: 0 } }).sort({ updatedAt: -1 }).limit(Math.min(100, Math.max(1, Number(req.query.limit || 20) || 20))).lean();
  res.json({ success: true, data: rows.map(p => productDto(p, req.user)) });
}));
router.post('/barcode/generate', requirePermission('barcode.print'), asyncHandler(async (req, res) => {
  const productId = String(req.body.product_id || '').trim();
  res.json({ success: true, barcode: generateBarcode(productId) });
}));
router.get('/barcode/:barcode', requirePermission('barcode.scan'), asyncHandler(async (req, res) => {
  const product = await Product.findOne({ barcode: req.params.barcode }).lean();
  if (!product) return res.status(404).json({ success: false, error: 'Product not found' });
  res.json({ success: true, data: productDto(product, req.user) });
}));

router.get('/categories', requirePermission('stock.category.view'), asyncHandler(async (req, res) => {
  await ensureStockMetaDefaults();
  const rows = await StockCategory.find().sort({ name: 1 }).lean();
  res.json({ success: true, data: rows });
}));
router.post('/categories', requirePermission('stock.category.create'), asyncHandler(async (req, res) => {
  const name = normalizeName(req.body.name);
  if (!name) return res.status(400).json({ success: false, error: 'Category name is required' });
  const exists = await StockCategory.findOne({ name: new RegExp(`^${escapeRegex(name)}$`, 'i') });
  if (exists) return res.status(409).json({ success: false, error: 'Category already exists' });
  const row = await StockCategory.create({ category_id: await nextCode(StockCategory, 'category_id', 'CAT'), name, description: req.body.description || '', status: req.body.status || 'Active' });
  res.status(201).json({ success: true, data: row });
}));
router.put('/categories/:id', requirePermission('stock.category.edit'), validateObjectIdParam(), asyncHandler(async (req, res) => {
  const name = normalizeName(req.body.name);
  if (!name) return res.status(400).json({ success: false, error: 'Category name is required' });
  const duplicate = await StockCategory.findOne({ _id: { $ne: req.params.id }, name: new RegExp(`^${escapeRegex(name)}$`, 'i') });
  if (duplicate) return res.status(409).json({ success: false, error: 'Category already exists' });
  const oldRow = await StockCategory.findById(req.params.id);
  if (!oldRow) return res.status(404).json({ success: false, error: 'Category not found' });
  const oldName = oldRow.name;
  const row = await StockCategory.findByIdAndUpdate(req.params.id, { name, description: req.body.description || '', status: req.body.status || 'Active' }, { new: true, runValidators: true });
  await Product.updateMany(
    { $or: [{ category_id: row.category_id }, { category: new RegExp(`^${escapeRegex(oldName)}$`, 'i') }] },
    { $set: { category_id: row.category_id, category: row.name } }
  );
  res.json({ success: true, data: row });
}));
router.delete('/categories/:id', requirePermission('stock.category.delete'), validateObjectIdParam(), asyncHandler(async (req, res) => {
  const cat = await StockCategory.findById(req.params.id);
  if (!cat) return res.status(404).json({ success: false, error: 'Category not found' });
  const used = await Product.exists({ $or: [{ category_id: cat.category_id }, { category: cat.name }] });
  if (used) return res.status(400).json({ success: false, error: 'Category is used in product and cannot be deleted' });
  await StockCategory.findByIdAndDelete(req.params.id);
  res.json({ success: true, message: 'Category deleted successfully', id: req.params.id });
}));

router.get('/sizes', requirePermission('stock.size.view'), asyncHandler(async (req, res) => {
  await ensureStockMetaDefaults();
  const rows = await StockSize.find().sort({ name: 1 }).lean();
  res.json({ success: true, data: rows });
}));
router.post('/sizes', requirePermission('stock.size.create'), asyncHandler(async (req, res) => {
  const name = normalizeName(req.body.name);
  if (!name) return res.status(400).json({ success: false, error: 'Size/Litre name is required' });
  const exists = await StockSize.findOne({ name: new RegExp(`^${escapeRegex(name)}$`, 'i') });
  if (exists) return res.status(409).json({ success: false, error: 'Size/Litre already exists' });
  const row = await StockSize.create({ size_id: await nextCode(StockSize, 'size_id', 'SIZE'), name, unit_type: req.body.unit_type || 'Litre', status: req.body.status || 'Active' });
  res.status(201).json({ success: true, data: row });
}));
router.put('/sizes/:id', requirePermission('stock.size.edit'), validateObjectIdParam(), asyncHandler(async (req, res) => {
  const name = normalizeName(req.body.name);
  if (!name) return res.status(400).json({ success: false, error: 'Size/Litre name is required' });
  const duplicate = await StockSize.findOne({ _id: { $ne: req.params.id }, name: new RegExp(`^${escapeRegex(name)}$`, 'i') });
  if (duplicate) return res.status(409).json({ success: false, error: 'Size/Litre already exists' });
  const oldRow = await StockSize.findById(req.params.id);
  if (!oldRow) return res.status(404).json({ success: false, error: 'Size/Litre not found' });
  const oldName = oldRow.name;
  const row = await StockSize.findByIdAndUpdate(req.params.id, { name, unit_type: req.body.unit_type || 'Litre', status: req.body.status || 'Active' }, { new: true, runValidators: true });
  await Product.updateMany(
    { $or: [{ size_id: row.size_id }, { size: new RegExp(`^${escapeRegex(oldName)}$`, 'i') }] },
    { $set: { size_id: row.size_id, size: row.name } }
  );
  res.json({ success: true, data: row });
}));
router.delete('/sizes/:id', requirePermission('stock.size.delete'), validateObjectIdParam(), asyncHandler(async (req, res) => {
  const size = await StockSize.findById(req.params.id);
  if (!size) return res.status(404).json({ success: false, error: 'Size/Litre not found' });
  const used = await Product.exists({ $or: [{ size_id: size.size_id }, { size: size.name }] });
  if (used) return res.status(400).json({ success: false, error: 'Size/Litre is used in product and cannot be deleted' });
  await StockSize.findByIdAndDelete(req.params.id);
  res.json({ success: true, message: 'Size/Litre deleted successfully', id: req.params.id });
}));

router.get('/products/search', requireAnyPermission('stock.view', 'sales.create'), asyncHandler(async (req, res) => {
  const query = productSearchQuery({ ...req.query, search: req.query.q || req.query.search });
  const limit = Math.min(50, Math.max(1, Number(req.query.limit || 20) || 20));
  const rows = await Product.find({ ...query, status: { $ne: 'Inactive' } }).sort({ current_stock: -1, name: 1 }).limit(limit).lean();
  res.json({ success: true, data: rows.map(p => productDto(p, req.user)) });
}));

router.get('/products', requirePermission('stock.view'), asyncHandler(async (req, res) => {
  const query = productSearchQuery(req.query);
  if (!wantsPagination(req)) {
    const products = await Product.find(query).sort({ createdAt: -1, _id: -1 }).lean();
    return res.json({ success: true, data: products.map(p => productDto(p, req.user)), summary: await stockSummary() });
  }
  const { page, limit, skip } = pagination(req);
  const rows = await Product.find(query).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit + 1).lean();
  const extra = String(req.query.includeSummary || '') === '1' ? { summary: await stockSummary() } : {};
  const payload = pagedPayload(rows, page, limit, extra);
  payload.data = payload.data.map(p => productDto(p, req.user));
  res.json(payload);
}));
router.post('/products', requirePermission('stock.create'), asyncHandler(async (req, res) => {
  if (!normalizeName(req.body.name)) return res.status(400).json({ success: false, error: 'Product name is required' });
  const product = await withTransaction(async (session) => {
    const product_id = req.body.product_id || await nextProductId(session);
    const createInput = { ...req.body, product_id, barcode: req.body.barcode || product_id };
    if (n(createInput.opening_stock) > 0 && n(createInput.current_stock) === 0) createInput.current_stock = createInput.opening_stock;
    const body = normalizeProductBody(createInput, req.user);
    const doc = new Product(body);
    await doc.save({ session });
    await createOpeningMovement(doc, req.user, session);
    return doc;
  });
  res.status(201).json({ success: true, data: product });
}));
router.get('/products/:id', requirePermission('stock.view'), validateObjectIdParam(), asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id).lean();
  if (!product) return res.status(404).json({ success: false, error: 'Product not found' });
  res.json({ success: true, data: productDto(product, req.user) });
}));
router.put('/products/:id', requirePermission('stock.edit'), validateObjectIdParam(), asyncHandler(async (req, res) => {
  const existing = await withTransaction(async (session) => {
    const product = await Product.findById(req.params.id).session(session);
    if (!product) {
      const err = new Error('Product not found');
      err.statusCode = 404;
      throw err;
    }
    const oldOpening = n(product.opening_stock);
    const body = normalizeProductBody(req.body, req.user, product);
    if (!body.name) {
      const err = new Error('Product name is required');
      err.statusCode = 400;
      throw err;
    }
    Object.assign(product, body);
    await product.save({ session });
    if (Object.prototype.hasOwnProperty.call(req.body, 'opening_stock') && n(req.body.opening_stock) !== oldOpening && req.body.current_stock === undefined) {
      const diff = n(req.body.opening_stock) - oldOpening;
      if (diff !== 0) await applyMovement(product, { type: diff > 0 ? 'IN' : 'OUT', quantity: Math.abs(diff), source: 'Opening Stock Correction', referenceNo: product.product_id, date: new Date(), user: req.user, note: 'Opening stock edited', allowNegative: false, session });
    }
    return product;
  });
  res.json({ success: true, data: existing });
}));
router.delete('/products/:id', requirePermission('stock.delete'), validateObjectIdParam(), asyncHandler(async (req, res) => {
  await withTransaction(async (session) => {
    const product = await Product.findById(req.params.id).session(session);
    if (!product) {
      const err = new Error('Product not found');
      err.statusCode = 404;
      throw err;
    }
    await StockMovement.deleteMany({ product: product._id }).session(session);
    await StockAdjustment.deleteMany({ product: product._id }).session(session);
    await Product.deleteOne({ _id: product._id }).session(session);
  });
  res.json({ success: true, message: 'Product deleted successfully', id: req.params.id });
}));

router.get('/movements', requirePermission('stock.movement.view'), asyncHandler(async (req, res) => {
  const q = {};
  if (req.query.product_id) q.product_id = req.query.product_id;
  if (req.query.product) q.product = req.query.product;
  if (req.query.source) q.source = req.query.source;
  const rows = await StockMovement.find(q).sort({ date: -1, createdAt: -1 }).limit(Math.min(1000, Math.max(1, Number(req.query.limit || 300) || 300))).lean();
  res.json({ success: true, data: rows });
}));
router.get('/products/:id/movements', requirePermission('stock.movement.view'), validateObjectIdParam(), asyncHandler(async (req, res) => {
  const rows = await StockMovement.find({ product: req.params.id }).sort({ date: -1, createdAt: -1 }).lean();
  res.json({ success: true, data: rows });
}));
router.post('/adjustments', requirePermission('stock.adjust'), asyncHandler(async (req, res) => {
  const rawProductId = String(req.body.product || req.body.product_id || req.body.id || '').trim();
  const type = String(req.body.adjustment_type || '').trim();
  const allowedTypes = ['Add Stock', 'Reduce Stock', 'Damage Stock', 'Expired Stock', 'Correction'];
  const qty = n(req.body.quantity);
  if (!allowedTypes.includes(type)) return res.status(400).json({ success: false, error: 'Invalid adjustment type' });
  if (type !== 'Correction' && qty <= 0) return res.status(400).json({ success: false, error: 'Adjustment quantity must be greater than zero' });
  if (type === 'Correction' && (req.body.stock_after === undefined || !Number.isFinite(Number(req.body.stock_after)) || n(req.body.stock_after) < 0)) return res.status(400).json({ success: false, error: 'Valid corrected stock is required' });
  const adjustmentDate = req.body.date ? new Date(req.body.date) : new Date();
  if (Number.isNaN(adjustmentDate.getTime())) return res.status(400).json({ success: false, error: 'Invalid adjustment date' });

  const adj = await withTransaction(async (session) => {
    const query = mongoose.Types.ObjectId.isValid(rawProductId) ? Product.findById(rawProductId) : Product.findOne({ product_id: rawProductId });
    const product = await query.session(session);
    if (!product) {
      const err = new Error('Product not found');
      err.statusCode = 404;
      throw err;
    }
    const before = n(product.current_stock);
    let movementType = 'IN';
    if (['Reduce Stock', 'Damage Stock', 'Expired Stock'].includes(type)) movementType = 'OUT';
    if (type === 'Correction') movementType = n(req.body.stock_after) >= before ? 'IN' : 'OUT';
    const quantity = type === 'Correction' ? Math.abs(n(req.body.stock_after) - before) : qty;
    if (quantity <= 0) {
      const err = new Error('Adjustment does not change stock');
      err.statusCode = 400;
      throw err;
    }
    await applyMovement(product, { type: movementType, quantity, source: type, referenceNo: req.body.reference_no || '', date: adjustmentDate, user: req.user, note: req.body.note || req.body.reason || '', allowNegative: false, session });
    const adjustment = new StockAdjustment({ adjustment_id: await nextAdjustmentId(session), product: product._id, product_id: product.product_id, product_name: product.name, adjustment_type: type, quantity, stock_before: before, stock_after: n(product.current_stock), reason: req.body.reason || '', date: adjustmentDate, adjusted_by: userName(req.user), note: req.body.note || '' });
    await adjustment.save({ session });
    return adjustment;
  });
  res.status(201).json({ success: true, data: adj });
}));

module.exports = router;
