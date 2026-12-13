const path = require('path');
const dotenv = require('dotenv');

// cPanel/Passenger may start Node from the project root instead of /backend.
// Load environment files from both locations without overriding real server variables.
[
  path.resolve(process.cwd(), '.env'),
  path.join(__dirname, '.env'),
  path.resolve(__dirname, '..', '.env'),
].filter((value, index, list) => list.indexOf(value) === index)
  .forEach(envPath => dotenv.config({ path: envPath, override: false }));

const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');

const Role = require('./models/role');
const User = require('./models/user');
const Mistri = require('./models/mistri');
const { ALL_PERMISSIONS } = require('./config/permissions');
const { getJwtSecret, getMongoUri } = require('./config/env');
const { detectTransactionSupport } = require('./utils/transaction');
const { protect, crudPermission, requirePermission } = require('./middleware/auth');

const app = express();
const PORT = process.env.PORT || 5000;
const JSON_LIMIT = process.env.JSON_LIMIT || '50mb';
const CORS_ORIGIN = process.env.CORS_ORIGIN || '*';
const FRONTEND_DIR = path.join(__dirname, 'frontend');

app.disable('x-powered-by');
app.use(cors({ origin: CORS_ORIGIN === '*' ? '*' : CORS_ORIGIN.split(',').map(s => s.trim()), credentials: false }));
app.use(express.json({ limit: JSON_LIMIT }));
app.use(express.urlencoded({ extended: true, limit: JSON_LIMIT }));
app.use('/public', express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'public', 'uploads')));

// Single-app deployment: the same Node.js process serves the CRM frontend
// and every backend endpoint. The browser therefore uses relative /api URLs.
app.use(express.static(FRONTEND_DIR, { index: false }));

async function cleanupOldNullUniqueFields() {
  // Older versions saved email/phone as null. Mongo unique+sparse indexes can reject new login users when null exists.
  await User.updateMany({ email: null }, { $unset: { email: 1 } });
  await User.updateMany({ phone: null }, { $unset: { phone: 1 } });
}

let MONGO_URI;
try {
  MONGO_URI = getMongoUri();
  getJwtSecret();
} catch (err) {
  console.error(`❌ Configuration error: ${err.message}`);
  process.exit(1);
}


async function ensurePerformanceIndexes() {
  // Safe background indexes. They improve list/search/login speed and do not change business data.
  const tasks = [
    Mistri.collection.createIndex({ createdAt: -1, _id: -1 }, { background: true }),
    Mistri.collection.createIndex({ portalUserId: 1 }, { background: true }),
    Mistri.collection.createIndex({ category: 1, createdAt: -1 }, { background: true }),
  ];
  const Invoice = require('./models/invoice');
  const Expense = require('./models/expense');
  const Product = require('./models/product');
  const StockMovement = require('./models/stockMovement');
  const BankAccount = require('./models/bankAccount');
  const BankTransaction = require('./models/bankTransaction');
  tasks.push(
    Product.collection.createIndex({ createdAt: -1, _id: -1 }, { background: true }),
    Product.collection.createIndex({ category: 1, brand: 1, status: 1 }, { background: true }),
    Product.collection.createIndex({ current_stock: 1, minimum_stock: 1 }, { background: true }),
    StockMovement.collection.createIndex({ product: 1, date: -1 }, { background: true }),
    StockMovement.collection.createIndex({ reference_no: 1, source: 1 }, { background: true }),
    Invoice.collection.createIndex({ createdAt: -1, _id: -1 }, { background: true }),
    Invoice.collection.createIndex({ mistriReferencePhone: 1, createdAt: 1 }, { background: true }),
    Invoice.collection.createIndex({ referenceMistriPhone: 1, createdAt: 1 }, { background: true }),
    Expense.collection.createIndex({ date: -1, createdAt: -1 }, { background: true }),
    Expense.collection.createIndex({ category: 1, date: -1 }, { background: true }),
    Expense.collection.createIndex({ payment_method: 1, date: -1 }, { background: true }),
    Expense.collection.createIndex({ status: 1, date: -1 }, { background: true }),
    BankAccount.collection.createIndex({ createdAt: -1, _id: -1 }, { background: true }),
    BankAccount.collection.createIndex({ status: 1, createdAt: -1 }, { background: true }),
    BankTransaction.collection.createIndex({ bankAccount: 1, date: -1, _id: -1 }, { background: true }),
    BankTransaction.collection.createIndex({ bankAccount: 1, paymentMethod: 1, date: -1 }, { background: true }),
    BankTransaction.collection.createIndex({ bankAccount: 1, chequeStatus: 1, chequeDate: -1 }, { background: true })
  );
  await Promise.allSettled(tasks);
}

async function ensureMainAdminUser({ name, email, phone = '', password }) {
  const adminName = String(name || 'Main Admin').trim() || 'Main Admin';
  const adminEmail = String(email || '').trim().toLowerCase();
  const adminPhone = String(phone || '').trim();
  const adminPassword = String(password || '').trim();
  if (!adminEmail && !adminPhone) return null;
  if (!adminPassword) return null;

  const passwordHash = await bcrypt.hash(adminPassword, 10);
  const loginQuery = [];
  if (adminEmail) loginQuery.push({ email: adminEmail });
  if (adminPhone) loginQuery.push({ phone: adminPhone });

  let adminUser = loginQuery.length ? await User.findOne({ $or: loginQuery }).select('+password') : null;

  const body = {
    name: adminName,
    role: 'Admin',
    status: 'Active',
    userType: 'staff',
    password: passwordHash,
  };
  if (adminEmail) body.email = adminEmail;
  if (adminPhone) body.phone = adminPhone;

  if (adminUser) {
    const existingPassword = adminUser.password;
    Object.assign(adminUser, body);
    if (existingPassword && String(process.env.ADMIN_FORCE_RESET || '').toLowerCase() !== 'true') {
      adminUser.password = existingPassword;
    }
    await adminUser.save();
    return adminUser;
  }

  return User.create(body);
}

async function ensureMainAdminAccess() {
  const admin = {
    name: process.env.ADMIN_NAME || 'Main Admin',
    email: process.env.ADMIN_EMAIL || '',
    phone: process.env.ADMIN_PHONE || '',
    password: process.env.ADMIN_PASSWORD || '',
  };

  if ((!admin.email && !admin.phone) || !admin.password) {
    console.warn('⚠️ Main Admin auto-provisioning skipped. Set ADMIN_EMAIL or ADMIN_PHONE and ADMIN_PASSWORD in the environment.');
    return;
  }

  await ensureMainAdminUser(admin);
  console.log('✅ Main Admin access verified');
}

async function seedDefaults() {
  await cleanupOldNullUniqueFields();

  const defaultRoles = [
    { name: 'Admin', description: 'Main Admin - full access to all CMS sections', permissions: ALL_PERMISSIONS, status: 'Active' },
    { name: 'Manager', description: 'Manage daily business operation', permissions: ['dashboard.view','sales.view','sales.create','sales.edit','sales.print','purchase.view','purchase.create','purchase.edit','purchase.print','expense.view','expense.create','expense.edit','expense.print','customer.view','customer.create','customer.edit','customer.print','supplier.view','supplier.create','supplier.edit','supplier.print','reports.view','reports.sales.view','reports.purchase.view','reports.expense.view','reports.print','barcode.view','barcode.scan','barcode.open_result'], status: 'Active' },
    { name: 'Sales', description: 'Invoice and customer operation' },
    { name: 'Purchase', description: 'Purchase and supplier operation' },
    { name: 'Viewer', description: 'View-only role label' },
    { name: 'Mistri', description: 'Read-only Mistri reward portal access' },
  ];

  for (const role of defaultRoles) {
    if (role.name === 'Admin') {
      await Role.updateOne({ name: new RegExp('^admin$', 'i') }, { $set: { name: 'Admin', description: role.description, permissions: ALL_PERMISSIONS, status: 'Active' } }, { upsert: true });
    } else {
      await Role.updateOne({ name: role.name }, { $setOnInsert: role }, { upsert: true });
    }
  }

  await ensureMainAdminAccess();

  // Mistri login users are created/updated on Mistri create/update and on Mistri login.
  // This keeps server startup fast for large databases.
}

app.get('/', (req, res) => {
  res.sendFile(path.join(FRONTEND_DIR, 'index.html'));
});

app.get('/api', (req, res) => {
  res.json({ success: true, message: 'MS Liton Traders CRM API is running successfully 🚀' });
});

function databaseStatus() {
  const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  return states[mongoose.connection.readyState] || 'unknown';
}

function sendHealth(req, res) {
  const database = databaseStatus();
  const healthy = database === 'connected';
  res.status(healthy ? 200 : 503).json({ success: healthy, status: healthy ? 'ok' : 'degraded', database });
}

app.get('/health', sendHealth);
app.get('/api/health', sendHealth);

function sendBankHealth(req, res) {
  const database = databaseStatus();
  const healthy = database === 'connected';
  res.status(healthy ? 200 : 503).json({
    success: healthy,
    module: 'bank-management',
    routeActive: true,
    status: healthy ? 'ok' : 'degraded',
    database,
  });
}

[
  '/api/banks/health', '/api/stock/banks/health',
  '/banks/health', '/stock/banks/health',
].forEach(routePath => app.get(routePath, sendBankHealth));

function sendHrHealth(req, res) {
  const database = databaseStatus();
  const healthy = database === 'connected';
  res.status(healthy ? 200 : 503).json({
    success: healthy,
    module: 'hr-management',
    routeActive: true,
    status: healthy ? 'ok' : 'degraded',
    database,
  });
}

function sendMobileBankHealth(req, res) {
  const database = databaseStatus();
  const healthy = database === 'connected';
  res.status(healthy ? 200 : 503).json({
    success: healthy,
    module: 'mobile-banking',
    routeActive: true,
    status: healthy ? 'ok' : 'degraded',
    database,
  });
}

[
  '/api/hr/health', '/api/hr-management/health',
  '/hr/health', '/hr-management/health',
].forEach(routePath => app.get(routePath, sendHrHealth));

[
  '/api/mobile-banking/health', '/api/mobile-banks/health', '/api/mobile-bank/health',
  '/mobile-banking/health', '/mobile-banks/health', '/mobile-bank/health',
].forEach(routePath => app.get(routePath, sendMobileBankHealth));

function sendRewardTokensHealth(req, res) {
  const database = databaseStatus();
  const healthy = database === 'connected';
  res.status(healthy ? 200 : 503).json({
    success: healthy,
    module: 'reward-tokens',
    routeActive: true,
    status: healthy ? 'ok' : 'degraded',
    database,
  });
}

[
  '/api/reward-tokens/health', '/reward-tokens/health',
].forEach(routePath => app.get(routePath, sendRewardTokensHealth));

const authRoutes = require('./routes/authRoutes');
const customerRoutes = require('./routes/customerRoutes');
const invoiceRoutes = require('./routes/invoiceRoutes');
const supplierRoutes = require('./routes/supplierRoutes');
const purchaseRoutes = require('./routes/purchaseRoutes');
const mistriRoutes = require('./routes/mistriRouter');
const eventRoutes = require('./routes/eventRoutes');
const roleRoutes = require('./routes/roleRoutes');
const userRoutes = require('./routes/userRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const expenseRoutes = require('./routes/expenseRoutes');
const reportRoutes = require('./routes/reportRoutes');
const stockRoutes = require('./routes/stockRoutes');
const bankRoutes = require('./routes/bankRoutes');
const hrRoutes = require('./routes/hrRoutes');
const mobileBankingRoutes = require('./routes/mobileBankingRoutes');
const rewardTokenRoutes = require('./routes/rewardTokenRoutes');
const rewardCompanyRoutes = require('./routes/rewardCompanyRoutes');
const salesReturnRoutes = require('./routes/salesReturnRoutes');

// Support both hosting setups:
// 1) Node app mounted at domain root:   /api/mistris/...
// 2) cPanel app mounted at /api:        /mistris/...
function skipMistriPortal(req) { return String(req.path || '').startsWith('/portal'); }
function allowSettingsRoleRead(req) { return req.method === 'GET' && req.user && (req.user.isAdmin || (req.user.permissions || []).includes('settings.view') || (req.user.permissions || []).includes('roles.view')); }
function allowSettingsUserRead(req) { return req.method === 'GET' && req.user && (req.user.isAdmin || (req.user.permissions || []).includes('settings.view') || (req.user.permissions || []).includes('users.view')); }

app.use('/api/loans', protect, require('./routes/loanRoutes'));
app.use('/api/auth', authRoutes);
app.use('/api/customers', protect, crudPermission('customer'), customerRoutes);
app.use('/api/invoices', protect, crudPermission('sales'), invoiceRoutes);
app.use('/api/suppliers', protect, crudPermission('supplier'), supplierRoutes);
app.use('/api/purchases', protect, crudPermission('purchase'), purchaseRoutes);
app.use('/api/expenses', protect, crudPermission('expense'), expenseRoutes);
app.use('/api/reports', protect, requirePermission('reports.view'), reportRoutes);
// Mount every supported Bank path directly on the main Express app.
// Direct mounting avoids nested-router differences across cPanel/Passenger setups.
[
  '/api/banks', '/api/bank', '/api/bank-management',
  '/api/stock/banks', '/api/stock/bank', '/api/stock/bank-management',
].forEach(routePath => {
  app.use(routePath, protect, crudPermission('bank'), bankRoutes);
});
[
  '/api/hr', '/api/hr-management',
].forEach(routePath => {
  app.use(routePath, protect, crudPermission('hr'), hrRoutes);
});
[
  '/api/mobile-banking', '/api/mobile-banks', '/api/mobile-bank',
].forEach(routePath => {
  app.use(routePath, protect, crudPermission('mobile_banking'), mobileBankingRoutes);
});
[
  '/api/reward-tokens',
].forEach(routePath => {
  app.use(routePath, protect, crudPermission('reward_tokens'), rewardTokenRoutes);
});
[
  '/api/reward-token-companies',
].forEach(routePath => {
  app.use(routePath, protect, rewardCompanyRoutes);
});

function salesReturnPermission(req, res, next) {
  if (req.user?.isAdmin) return next();
  const perms = req.user?.permissions || [];
  if (req.method === 'GET') {
    if (perms.includes('sales_returns.view') || perms.includes('sales.view')) return next();
  } else if (req.path.includes('/cancel')) {
    if (perms.includes('sales_returns.cancel') || perms.includes('sales.delete') || perms.includes('sales.edit')) return next();
  } else if (req.method === 'POST') {
    if (perms.includes('sales_returns.create') || perms.includes('sales.create')) return next();
  }
  return crudPermission('sales_returns')(req, res, next);
}

app.use('/api/sales-returns', protect, salesReturnPermission, salesReturnRoutes);
app.use('/api/stock', protect, stockRoutes);
app.use('/api/mistris', protect, crudPermission('mistri', { skip: skipMistriPortal }), mistriRoutes);
app.use('/api/events', protect, crudPermission('settings'), eventRoutes);
app.use('/api/roles', protect, crudPermission('roles'), roleRoutes);
app.use('/api/users', protect, crudPermission('users'), userRoutes);
app.use('/api/settings/roles', protect, (req,res,next)=>allowSettingsRoleRead(req)?next():crudPermission('roles')(req,res,next), roleRoutes);
app.use('/api/settings/users', protect, (req,res,next)=>allowSettingsUserRead(req)?next():crudPermission('users')(req,res,next), userRoutes);
app.use('/api/dashboard', protect, requirePermission('dashboard.view'), dashboardRoutes);

app.use('/auth', authRoutes);
app.use('/customers', protect, crudPermission('customer'), customerRoutes);
app.use('/invoices', protect, crudPermission('sales'), invoiceRoutes);
app.use('/suppliers', protect, crudPermission('supplier'), supplierRoutes);
app.use('/purchases', protect, crudPermission('purchase'), purchaseRoutes);
app.use('/expenses', protect, crudPermission('expense'), expenseRoutes);
app.use('/reports', protect, requirePermission('reports.view'), reportRoutes);
[
  '/banks', '/bank', '/bank-management',
  '/stock/banks', '/stock/bank', '/stock/bank-management',
].forEach(routePath => {
  app.use(routePath, protect, crudPermission('bank'), bankRoutes);
});
[
  '/hr', '/hr-management',
].forEach(routePath => {
  app.use(routePath, protect, crudPermission('hr'), hrRoutes);
});
[
  '/mobile-banking', '/mobile-banks', '/mobile-bank',
].forEach(routePath => {
  app.use(routePath, protect, crudPermission('mobile_banking'), mobileBankingRoutes);
});
[
  '/reward-tokens',
].forEach(routePath => {
  app.use(routePath, protect, crudPermission('reward_tokens'), rewardTokenRoutes);
});
[
  '/reward-token-companies',
].forEach(routePath => {
  app.use(routePath, protect, rewardCompanyRoutes);
});
app.use('/sales-returns', protect, salesReturnPermission, salesReturnRoutes);
app.use('/stock', protect, stockRoutes);
app.use('/mistris', protect, crudPermission('mistri', { skip: skipMistriPortal }), mistriRoutes);
app.use('/events', protect, crudPermission('settings'), eventRoutes);
app.use('/roles', protect, crudPermission('roles'), roleRoutes);
app.use('/users', protect, crudPermission('users'), userRoutes);
app.use('/settings/roles', protect, (req,res,next)=>allowSettingsRoleRead(req)?next():crudPermission('roles')(req,res,next), roleRoutes);
app.use('/settings/users', protect, (req,res,next)=>allowSettingsUserRead(req)?next():crudPermission('users')(req,res,next), userRoutes);
app.use('/dashboard', protect, requirePermission('dashboard.view'), dashboardRoutes);

app.use((req, res) => {
  if (req.path === '/api' || req.path.startsWith('/api/')) {
    return res.status(404).json({ success: false, error: 'API endpoint not found' });
  }
  return res.status(404).send('Page not found');
});

app.use((err, req, res, next) => {
  if (err instanceof SyntaxError && err.status === 400 && Object.prototype.hasOwnProperty.call(err, 'body')) {
    return res.status(400).json({ success: false, error: 'Invalid JSON request body' });
  }
  if (err && (err.type === 'entity.too.large' || err.status === 413)) {
    return res.status(413).json({ success: false, error: 'Request entity too large. Please upload compressed image or reduce image size.' });
  }
  if (err && err.code === 11000) {
    const field = Object.keys(err.keyPattern || err.keyValue || {})[0] || 'field';
    return res.status(400).json({ success: false, error: `${field} already exists` });
  }
  if (err && err.name === 'ValidationError') {
    return res.status(400).json({ success: false, error: Object.values(err.errors).map(e => e.message).join(', ') });
  }
  console.error('🔥 Server Error:', err.message);
  res.status(err.statusCode || 500).json({ success: false, error: err.message || 'Something went wrong!' });
});

async function startServer() {
  try {
    await mongoose.connect(MONGO_URI, {
      serverSelectionTimeoutMS: Math.max(1000, Number(process.env.MONGO_TIMEOUT_MS || 15000)),
    });
    console.log('✅ MongoDB connected');
    const transactionSupport = await detectTransactionSupport(mongoose.connection);
    if (transactionSupport === false) {
      console.warn('⚠️ MongoDB standalone mode detected. Backend writes will use safe non-transaction mode.');
    } else if (transactionSupport === true) {
      console.log('✅ MongoDB transaction support detected');
    }
    await Promise.all([require('./models/loan').init(), require('./models/loanPayment').init(), require('./models/loanOperation').init()]);
    await seedDefaults();
    await ensurePerformanceIndexes();
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`🚀 Server running on port ${PORT}`);
    });
  } catch (err) {
    console.error('❌ Server startup failed:', err.message);
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
  }
}

startServer();

module.exports = app;
