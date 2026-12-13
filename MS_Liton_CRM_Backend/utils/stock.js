const Product = require('../models/product');
const StockMovement = require('../models/stockMovement');
const StockAdjustment = require('../models/stockAdjustment');
const { parseQty, n } = require('./api');
const { useSession } = require('./transaction');

function normalizeText(value) { return String(value || '').trim(); }
function escapeRegex(value) { return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
function userName(user) { return user?.name || user?.email || user?.phone || 'System'; }
function statusFor(currentStock, minimumStock, status) {
  if (String(status || '').toLowerCase() === 'inactive') return 'Inactive';
  const current = n(currentStock);
  const min = n(minimumStock);
  if (current <= 0) return 'Out of Stock';
  if (min > 0 && current <= min) return 'Low Stock';
  return 'Available';
}
function stockValue(product) { return n(product.current_stock) * n(product.purchase_price); }

async function nextCode(Model, field, prefix, pad = 4, session = null) {
  let query = Model.findOne({ [field]: new RegExp(`^${prefix}-`) }).sort({ createdAt: -1, _id: -1 }).lean();
  query = useSession(query, session);
  const row = await query;
  const last = String(row?.[field] || '').match(/(\d+)$/);
  const next = last ? Number(last[1]) + 1 : 1;
  return `${prefix}-${String(next).padStart(pad, '0')}`;
}
async function nextProductId(session = null) { return nextCode(Product, 'product_id', 'PRD', 4, session); }
async function nextMovementId(session = null) { return nextCode(StockMovement, 'movement_id', 'MOV', 4, session); }
async function nextAdjustmentId(session = null) { return nextCode(StockAdjustment, 'adjustment_id', 'ADJ', 4, session); }
function generateBarcode(productId) {
  const digits = String(Date.now()).slice(-8) + String(Math.floor(Math.random() * 10000)).padStart(4, '0');
  return productId ? `${productId.replace(/[^A-Z0-9]/gi, '')}${digits.slice(-4)}` : digits;
}

async function findProductForItem(item, session = null) {
  const productId = normalizeText(item?.product_id || item?.productId || item?.product);
  const barcode = normalizeText(item?.barcode || item?.code || item?.qr_code);
  const name = normalizeText(item?.name || item?.product_name || item?.productName);
  if (productId) {
    const or = [{ product_id: productId }];
    if (productId.match(/^[a-f\d]{24}$/i)) or.push({ _id: productId });
    const byId = await useSession(Product.findOne({ $or: or }), session);
    if (byId) return byId;
  }
  if (barcode) {
    const byBarcode = await useSession(Product.findOne({ barcode }), session);
    if (byBarcode) return byBarcode;
  }
  if (name) return useSession(Product.findOne({ name: new RegExp(`^${escapeRegex(name)}$`, 'i') }), session);
  return null;
}

async function createProductFromPurchaseItem(item, user, session = null) {
  const name = normalizeText(item?.name || item?.product_name || item?.productName);
  if (!name) return null;
  const product_id = await nextProductId(session);
  const barcode = normalizeText(item?.barcode) || product_id;
  const purchase_price = n(item?.price || item?.purchase_price);
  const existingBarcode = await useSession(Product.findOne({ barcode }), session);
  const product = new Product({
    product_id,
    barcode: existingBarcode ? product_id : barcode,
    name,
    brand: normalizeText(item?.brand),
    category: normalizeText(item?.category) || 'Paint',
    color_name: normalizeText(item?.color_name || item?.colorName),
    color_code: normalizeText(item?.color_code || item?.colorCode),
    size: normalizeText(item?.size || item?.litre || item?.size_litre),
    unit: normalizeText(item?.unit) || 'Piece',
    purchase_price,
    sale_price: n(item?.sale_price || item?.salePrice || item?.price),
    opening_stock: 0,
    current_stock: 0,
    minimum_stock: Math.max(0, n(item?.minimum_stock || item?.minimumStock)),
    status: 'Available',
    created_by: userName(user),
    note: 'Auto-created from purchase item',
  });
  await product.save({ session });
  return product;
}

async function applyMovement(product, { type, quantity, source, referenceNo, date, user, note, allowNegative = false, session = null }) {
  const qty = parseQty(quantity);
  if (!product || !qty || qty <= 0) return null;
  if (!['IN', 'OUT'].includes(type)) {
    const err = new Error('Invalid stock movement type');
    err.statusCode = 400;
    throw err;
  }
  const before = n(product.current_stock);
  const after = type === 'IN' ? before + qty : before - qty;
  if (after < 0 && !allowNegative) {
    const err = new Error(`Insufficient stock for ${product.name}. Available: ${before}, requested: ${qty}`);
    err.statusCode = 400;
    throw err;
  }
  product.current_stock = Math.max(0, after);
  product.status = statusFor(product.current_stock, product.minimum_stock, product.status);
  product.updated_at = new Date();
  await product.save({ session });
  const movement = new StockMovement({
    movement_id: await nextMovementId(session),
    product: product._id,
    product_id: product.product_id,
    product_name: product.name,
    movement_type: type,
    quantity: qty,
    source: normalizeText(source),
    reference_no: normalizeText(referenceNo),
    stock_before: before,
    stock_after: product.current_stock,
    date: date || new Date(),
    created_by: userName(user),
    note: normalizeText(note),
  });
  await movement.save({ session });
  return movement;
}

async function reverseMovements(referenceNo, user, session = null) {
  const ref = normalizeText(referenceNo);
  if (!ref) return;
  let query = StockMovement.find({ reference_no: ref }).sort({ createdAt: -1, _id: -1 });
  query = useSession(query, session);
  const movements = await query;
  for (const mov of movements) {
    const product = await useSession(Product.findById(mov.product), session);
    if (!product) continue;
    const before = n(product.current_stock);
    const after = mov.movement_type === 'IN' ? before - n(mov.quantity) : before + n(mov.quantity);
    if (after < 0) {
      const err = new Error(`Cannot reverse ${ref}: ${product.name} stock has already been used. Available: ${before}, required: ${n(mov.quantity)}`);
      err.statusCode = 400;
      throw err;
    }
    product.current_stock = after;
    product.status = statusFor(after, product.minimum_stock, product.status);
    product.updated_at = new Date();
    await product.save({ session });
  }
  await useSession(StockMovement.deleteMany({ reference_no: ref }), session);
}

function referenceOf(record, fallbackPrefix) {
  return normalizeText(record?.id || record?._id || `${fallbackPrefix}-${Date.now()}`);
}
function invoiceItemHasStockReference(item) {
  return Boolean(normalizeText(item?.product_id || item?.productId || item?.product) || normalizeText(item?.barcode || item?.code || item?.qr_code));
}
async function validateSaleStock(invoice, oldInvoice = null, session = null) {
  const oldQuantities = new Map();
  for (const oldItem of (Array.isArray(oldInvoice?.items) ? oldInvoice.items : [])) {
    if (!invoiceItemHasStockReference(oldItem)) continue;
    const oldProduct = await findProductForItem(oldItem, session);
    if (!oldProduct) continue;
    const key = String(oldProduct._id);
    oldQuantities.set(key, n(oldQuantities.get(key)) + parseQty(oldItem.qty));
  }

  const requestedQuantities = new Map();
  const productById = new Map();
  for (const item of (Array.isArray(invoice?.items) ? invoice.items : [])) {
    if (!invoiceItemHasStockReference(item)) continue;
    const product = await findProductForItem(item, session);
    const itemName = normalizeText(item?.name || item?.product_name || item?.productName);
    if (!product) {
      const err = new Error(`${itemName || 'Selected product'} is not found in stock. Please select product from stock list.`);
      err.statusCode = 400;
      throw err;
    }
    const qty = parseQty(item.qty);
    if (qty <= 0) {
      const err = new Error(`Quantity must be greater than zero for ${itemName || product.name}`);
      err.statusCode = 400;
      throw err;
    }
    const key = String(product._id);
    productById.set(key, product);
    requestedQuantities.set(key, n(requestedQuantities.get(key)) + qty);
  }

  for (const [key, requested] of requestedQuantities) {
    const product = productById.get(key);
    const available = n(product.current_stock) + n(oldQuantities.get(key));
    if (requested > available) {
      const err = new Error(`Insufficient stock for ${product.name}. Available: ${available}, requested: ${requested}`);
      err.statusCode = 400;
      throw err;
    }
  }
}
async function syncInvoiceStock(oldInvoice, newInvoice, user, session = null) {
  if (oldInvoice) await reverseMovements(referenceOf(oldInvoice, 'INV'), user, session);
  if (!newInvoice) return;
  const referenceNo = referenceOf(newInvoice, 'INV');
  const items = Array.isArray(newInvoice.items) ? newInvoice.items : [];
  for (const item of items) {
    if (!invoiceItemHasStockReference(item)) continue;
    const product = await findProductForItem(item, session);
    if (!product) {
      const err = new Error(`${normalizeText(item?.name) || 'Selected product'} is not found in stock`);
      err.statusCode = 400;
      throw err;
    }
    await applyMovement(product, { type: 'OUT', quantity: item.qty, source: 'Sale', referenceNo, date: newInvoice.date || new Date(), user, note: `Sale invoice ${referenceNo}`, session });
  }
}
async function syncPurchaseStock(oldPurchase, newPurchase, user, session = null) {
  if (oldPurchase) await reverseMovements(referenceOf(oldPurchase, 'PUR'), user, session);
  if (!newPurchase) return;
  const referenceNo = referenceOf(newPurchase, 'PUR');
  const items = Array.isArray(newPurchase.items) ? newPurchase.items : [];
  for (const item of items) {
    let product = await findProductForItem(item, session);
    if (!product) product = await createProductFromPurchaseItem(item, user, session);
    if (!product) {
      const err = new Error('Purchase item could not be linked to a stock product');
      err.statusCode = 400;
      throw err;
    }
    if (n(item.price) && (!product.purchase_price || n(item.price) !== n(product.purchase_price))) {
      product.purchase_price = n(item.price);
      if (!product.sale_price) product.sale_price = n(item.price);
    }
    await applyMovement(product, { type: 'IN', quantity: item.qty, source: 'Purchase', referenceNo, date: newPurchase.date || new Date(), user, note: `Purchase ${referenceNo}`, session });
  }
}
async function createOpeningMovement(product, user, session = null) {
  const qty = n(product.opening_stock);
  if (!qty) return null;
  const movement = new StockMovement({
    movement_id: await nextMovementId(session),
    product: product._id,
    product_id: product.product_id,
    product_name: product.name,
    movement_type: 'IN',
    quantity: qty,
    source: 'Opening Stock',
    reference_no: product.product_id,
    stock_before: 0,
    stock_after: qty,
    date: new Date(),
    created_by: userName(user),
    note: 'Opening stock entry',
  });
  await movement.save({ session });
  return movement;
}

async function syncSalesReturnStock(salesReturn, user, session = null) {
  if (!salesReturn || !Array.isArray(salesReturn.items)) return;
  const returnNo = salesReturn.returnNumber;
  for (const item of salesReturn.items) {
    const product = await findProductForItem(item, session);
    if (!product) continue;
    const isGood = String(item.condition || 'Good').toLowerCase() === 'good';
    if (isGood && item.stockAction !== 'NONE') {
      await applyMovement(product, {
        type: 'IN',
        quantity: item.returnQty,
        source: 'Sales Return',
        referenceNo: returnNo,
        date: salesReturn.returnDate || new Date(),
        user,
        note: `Sales Return ${returnNo} (Invoice: ${salesReturn.invoiceDisplayId})`,
        session,
      });
    } else {
      const adjType = String(item.condition || '').toLowerCase() === 'expired' ? 'Expired Stock' : 'Damage Stock';
      const adj = new StockAdjustment({
        adjustment_id: await nextAdjustmentId(session),
        product: product._id,
        product_id: product.product_id,
        product_name: product.name,
        adjustment_type: adjType,
        quantity: parseQty(item.returnQty),
        stock_before: n(product.current_stock),
        stock_after: n(product.current_stock),
        reason: `Sales Return Quarantine (${item.condition})`,
        date: salesReturn.returnDate || new Date(),
        adjusted_by: userName(user),
        note: `Return No: ${returnNo}, Ref Invoice: ${salesReturn.invoiceDisplayId}`,
      });
      await adj.save({ session });
    }
  }
}

async function reverseSalesReturnStock(salesReturn, user, session = null) {
  if (!salesReturn) return;
  const returnNo = salesReturn.returnNumber;
  await reverseMovements(returnNo, user, session);
  await useSession(StockAdjustment.deleteMany({ note: new RegExp(escapeRegex(returnNo)) }), session);
}

module.exports = {
  statusFor,
  stockValue,
  nextProductId,
  nextMovementId,
  nextAdjustmentId,
  generateBarcode,
  findProductForItem,
  applyMovement,
  reverseMovements,
  validateSaleStock,
  syncInvoiceStock,
  syncPurchaseStock,
  createOpeningMovement,
  syncSalesReturnStock,
  reverseSalesReturnStock,
  userName,
};

