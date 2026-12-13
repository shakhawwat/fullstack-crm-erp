#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

const backendRoot = path.resolve(__dirname, '..');
process.env.JWT_SECRET = process.env.JWT_SECRET || 'backend-check-only-secret';
process.env.MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/backend_check';

function fail(message) {
  console.error(`FAIL: ${message}`);
  process.exitCode = 1;
}

function pass(message) {
  console.log(`PASS: ${message}`);
}

function listJs(dir) {
  return fs.readdirSync(path.join(backendRoot, dir))
    .filter(name => name.endsWith('.js'))
    .sort();
}

const requiredDependencies = ['bcryptjs', 'cors', 'dotenv', 'express', 'jsonwebtoken', 'mongoose'];
const packageJson = require(path.join(backendRoot, 'package.json'));
const missingDependencies = requiredDependencies.filter(name => !packageJson.dependencies?.[name]);
if (missingDependencies.length) fail(`Missing dependencies: ${missingDependencies.join(', ')}`);
else pass('Required runtime dependencies are declared');

const moduleGroups = ['config', 'controllers', 'middleware', 'models', 'routes', 'utils'];
let loadedModules = 0;
for (const group of moduleGroups) {
  for (const file of listJs(group)) {
    try {
      require(path.join(backendRoot, group, file));
      loadedModules += 1;
    } catch (err) {
      fail(`${group}/${file} cannot load: ${err.message}`);
    }
  }
}
if (!process.exitCode) pass(`${loadedModules} backend modules load successfully`);

let routeCount = 0;
for (const file of listJs('routes')) {
  const router = require(path.join(backendRoot, 'routes', file));
  for (const layer of router.stack || []) {
    if (layer.route) routeCount += Object.keys(layer.route.methods || {}).length;
  }
}
if (routeCount < 1) fail('No backend API routes were registered');
else pass(`${routeCount} route handlers are registered`);

const bankRouter = require(path.join(backendRoot, 'routes', 'bankRoutes'));
const bankRoutePaths = new Set(
  (bankRouter.stack || [])
    .filter(layer => layer.route)
    .map(layer => String(layer.route.path))
);
for (const requiredPath of ['/health', '/summary', '/', '/:id/transactions', '/:id']) {
  if (!bankRoutePaths.has(requiredPath)) fail(`Bank router is missing ${requiredPath}`);
}
if (!process.exitCode) pass('Bank account, summary, health and transaction routes are present');

const indexSource = fs.readFileSync(path.join(backendRoot, 'index.js'), 'utf8');
const bankMounts = [
  '/api/banks',
  '/api/stock/banks',
  '/banks',
  '/stock/banks',
];
const missingMounts = bankMounts.filter(routePath => !indexSource.includes(`'${routePath}'`));
if (missingMounts.length) fail(`Bank route mounts are missing: ${missingMounts.join(', ')}`);
else pass('Bank routes are mounted for root, /api and stock-compatible paths');

const mongoose = require('mongoose');
const modelNames = mongoose.modelNames();
if (!modelNames.includes('BankAccount') || !modelNames.includes('BankTransaction')) {
  fail('Bank models are not registered');
} else {
  pass(`${modelNames.length} Mongoose models are registered`);
}

for (const modelName of modelNames) {
  const indexes = mongoose.model(modelName).schema.indexes();
  const seen = new Set();
  for (const [fields, options] of indexes) {
    const key = JSON.stringify([fields, { unique: !!options.unique, sparse: !!options.sparse }]);
    if (seen.has(key)) fail(`Duplicate schema index in ${modelName}: ${JSON.stringify(fields)}`);
    seen.add(key);
  }
}
if (!process.exitCode) pass('No duplicate schema indexes detected');


// Loan routes must retain individual permissions rather than generic CRUD mapping.
const loanRouter = require(path.join(backendRoot, 'routes', 'loanRoutes'));
const loanPaths = new Set((loanRouter.stack || []).filter(layer => layer.route).map(layer => layer.route.path));
for (const routePath of ['/', '/summary', '/options', '/:id', '/:id/payments', '/:id/cancel', '/:id/statement']) {
  if (!loanPaths.has(routePath)) fail(`Loan router is missing ${routePath}`);
}
if (!indexSource.includes("app.use('/api/loans', protect,")) fail('Loan API must be mounted with authentication');
for (const name of ['Loan', 'LoanPayment', 'LoanOperation']) {
  if (!mongoose.modelNames().includes(name)) fail(`Loan model missing: ${name}`);
}
if (!process.exitCode) pass('Loan models, authenticated mount and routes are present');

// Single-app frontend/backend integration checks.
const frontendRoot = path.join(backendRoot, 'frontend');
const frontendConfig = fs.readFileSync(path.join(frontendRoot, 'js', 'config.js'), 'utf8');
if (!frontendConfig.includes("window.MLT_API_BASE = '/api'")) {
  fail('Frontend API base must be the same-origin /api path');
} else {
  pass('Frontend uses same-origin /api');
}

const runtimeFrontendFiles = [];
function collectRuntimeFiles(dir) {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) collectRuntimeFiles(full);
    else if (/\.(?:html|js|css|cjs|json)$/i.test(name)) runtimeFrontendFiles.push(full);
  }
}
collectRuntimeFiles(frontendRoot);
const absoluteApiLeaks = runtimeFrontendFiles.filter(file => {
  const source = fs.readFileSync(file, 'utf8');
  return /(?:MLT_API_BASE|API_BASE|API_ROOT)\s*=\s*[^;\n]*https?:\/\//i.test(source);
});
if (absoluteApiLeaks.length) {
  fail(`Absolute API URL remains in frontend runtime files: ${absoluteApiLeaks.map(f => path.relative(backendRoot, f)).join(', ')}`);
} else {
  pass('No absolute external API base remains in frontend runtime code');
}

if (!indexSource.includes("express.static(FRONTEND_DIR") || !indexSource.includes("res.sendFile(path.join(FRONTEND_DIR, 'index.html'))")) {
  fail('Node server is not configured to serve the CRM frontend');
} else {
  pass('Node server serves the CRM frontend and API from one application');
}

if (process.env.CHECK_ENV === '1') {
  try {
    const { getJwtSecret, getMongoUri } = require(path.join(backendRoot, 'config', 'env'));
    getJwtSecret();
    getMongoUri();
    pass('Runtime environment values are valid');
  } catch (err) {
    fail(`Runtime environment is invalid: ${err.message}`);
  }
}

if (process.exitCode) {
  console.error('Backend check failed.');
} else {
  console.log('Backend check completed successfully.');
}
