/**
 * AUDIT-ONLY SCRIPT: scripts/audit-dashboard-data.js
 * 
 * Strict Read-Only Functional & Data-Integrity Verification Script.
 * Does NOT alter, insert, update, or delete any database records.
 * Connects directly to MongoDB and compares against backend API responses.
 */

require('dotenv').config();
const mongoose = require('mongoose');
const { getMongoUri } = require('../config/env');

function n(v) { return Number(v || 0) || 0; }

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function endOfToday() {
  const d = new Date();
  d.setHours(23, 59, 59, 999);
  return d;
}

(async () => {
  console.log('===============================================================');
  console.log('MS LITON TRADERS CRM — READ-ONLY DATA INTEGRITY AUDIT');
  console.log('===============================================================\n');

  try {
    // 1. Direct MongoDB Connection
    const uri = getMongoUri();
    await mongoose.connect(uri);
    const db = mongoose.connection.db;
    console.log(`[PASS] MongoDB connected directly to "${mongoose.connection.name}"`);

    // 2. Query Raw Collections Independently
    const invoices = await db.collection('invoices').find().toArray();
    const customers = await db.collection('customers').find().toArray();
    const purchases = await db.collection('purchases').find().toArray();
    const suppliers = await db.collection('suppliers').find().toArray();
    const expenses = await db.collection('expenses').find().toArray();
    const products = await db.collection('products').find().toArray();
    const bankAccounts = await db.collection('bankaccounts').find().toArray();
    const bankTransactions = await db.collection('banktransactions').find().toArray();
    const mistris = await db.collection('mistris').find().toArray();

    console.log(`[DATA] Invoices: ${invoices.length}, Customers: ${customers.length}, Purchases: ${purchases.length}, Suppliers: ${suppliers.length}`);
    console.log(`[DATA] Expenses: ${expenses.length}, Products: ${products.length}, BankAccounts: ${bankAccounts.length}, Mistris: ${mistris.length}\n`);

    // Independent MongoDB Calculations
    const todayStart = startOfToday();
    const todayEnd = endOfToday();

    const rawTotalSales = invoices.reduce((s, x) => s + n(x.amount), 0);
    const rawTodayInvoices = invoices.filter(x => new Date(x.date) >= todayStart && new Date(x.date) <= todayEnd);
    const rawTodaySales = rawTodayInvoices.reduce((s, x) => s + n(x.amount), 0);

    const rawTotalPurchases = purchases.reduce((s, x) => s + n(x.amount), 0);
    const rawTodayPurchases = purchases.filter(x => new Date(x.date) >= todayStart && new Date(x.date) <= todayEnd);
    const rawTodayPurchasesAmount = rawTodayPurchases.reduce((s, x) => s + n(x.amount), 0);

    const rawTotalExpenses = expenses.reduce((s, x) => s + n(x.amount), 0);
    const rawTodayExpenses = expenses.filter(x => new Date(x.date) >= todayStart && new Date(x.date) <= todayEnd);
    const rawTodayExpensesAmount = rawTodayExpenses.reduce((s, x) => s + n(x.amount), 0);

    const rawGrossProfit = rawTotalSales - rawTotalPurchases;
    const rawNetProfit = rawGrossProfit - rawTotalExpenses;

    const rawCashIn = invoices.reduce((s, x) => s + n(x.paid), 0);
    const rawExpensePaid = expenses.reduce((s, x) => {
      const st = String(x?.status || '').toLowerCase();
      const m = String(x?.payment_method || '').toLowerCase();
      if (st === 'unpaid' || m.includes('due')) return s;
      return s + n(x?.amount);
    }, 0);
    const rawCashOut = purchases.reduce((s, x) => s + n(x.paid), 0) + rawExpensePaid;
    const rawCashBalance = rawCashIn - rawCashOut;

    // Independent Customer Due Calculation
    let rawCustomerDue = 0;
    const customerDueMap = {};
    for (const c of customers) {
      const cInvoices = invoices.filter(inv => String(inv.customer || '').trim().toLowerCase() === String(c.name || '').trim().toLowerCase());
      const totalInv = cInvoices.reduce((s, inv) => s + n(inv.amount), 0);
      const totalPaid = cInvoices.reduce((s, inv) => s + n(inv.paid), 0);
      const due = Math.max(0, n(c.openingBalance) + totalInv - totalPaid);
      customerDueMap[c.name] = due;
      rawCustomerDue += due;
    }

    // Independent Supplier Due Calculation
    let rawSupplierDue = 0;
    for (const sup of suppliers) {
      const sPurchases = purchases.filter(pur => String(pur.supplier || '').trim().toLowerCase() === String(sup.name || '').trim().toLowerCase());
      const totalPur = sPurchases.reduce((s, pur) => s + n(pur.amount), 0);
      const totalPaid = sPurchases.reduce((s, pur) => s + n(pur.paid), 0);
      const due = Math.max(0, n(sup.openingBalance) + totalPur - totalPaid);
      rawSupplierDue += due;
    }

    // Independent Stock Status Calculation
    let rawLowStock = 0;
    let rawOutOfStock = 0;
    if (products.length > 0) {
      rawLowStock = products.filter(p => n(p.current_stock) > 0 && n(p.current_stock) <= n(p.minimum_stock)).length;
      rawOutOfStock = products.filter(p => n(p.current_stock) <= 0).length;
    } else {
      // In-memory stock derivation from invoices and purchases
      const stockMap = new Map();
      purchases.forEach(p => (p.items || []).forEach(it => {
        const k = String(it.name || '').trim().toLowerCase();
        stockMap.set(k, (stockMap.get(k) || 0) + n(it.qty));
      }));
      invoices.forEach(inv => (inv.items || []).forEach(it => {
        const k = String(it.name || '').trim().toLowerCase();
        stockMap.set(k, (stockMap.get(k) || 0) - n(it.qty));
      }));
      for (const [k, qty] of stockMap.entries()) {
        if (qty <= 0) rawOutOfStock++;
        else if (qty <= 5) rawLowStock++;
      }
    }

    // 3. Authenticate and Fetch API Summary
    const loginRes = await fetch('http://127.0.0.1:5000/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: process.env.ADMIN_EMAIL || 'admin@msliton.local', password: process.env.ADMIN_PASSWORD || 'Admin@123456' })
    });
    const loginData = await loginRes.json();
    const token = loginData.data?.token || loginData.token;
    if (!token) throw new Error('API Login failed; no token returned');

    const headers = { 'Authorization': `Bearer ${token}` };
    const apiRes = await fetch('http://127.0.0.1:5000/api/dashboard/summary', { headers });
    const apiSummary = await apiRes.json();

    // 4. Print Reconciliation Table
    console.log('--------------------------------------------------------------------------------------');
    console.log(`| ${'Metric'.padEnd(22)} | ${'MongoDB Raw'.padEnd(14)} | ${'API Response'.padEnd(14)} | ${'Status'.padEnd(10)} |`);
    console.log('--------------------------------------------------------------------------------------');

    const checks = [
      { name: 'Total Sales', raw: rawTotalSales, api: apiSummary.total_sales },
      { name: 'Today Sales', raw: rawTodaySales, api: apiSummary.today_sales },
      { name: 'Total Purchases', raw: rawTotalPurchases, api: apiSummary.total_purchase },
      { name: 'Today Purchases', raw: rawTodayPurchasesAmount, api: apiSummary.today_purchase },
      { name: 'Total Expenses', raw: rawTotalExpenses, api: apiSummary.total_expense },
      { name: 'Today Expenses', raw: rawTodayExpensesAmount, api: apiSummary.today_expense },
      { name: 'Gross Profit', raw: rawGrossProfit, api: apiSummary.gross_profit },
      { name: 'Net Profit', raw: rawNetProfit, api: apiSummary.net_profit },
      { name: 'Cash In', raw: rawCashIn, api: apiSummary.cash_in },
      { name: 'Cash Out', raw: rawCashOut, api: apiSummary.cash_out },
      { name: 'Cash Balance', raw: rawCashBalance, api: apiSummary.cash_balance },
      { name: 'Customer Due', raw: rawCustomerDue, api: apiSummary.total_customer_due },
      { name: 'Supplier Due', raw: rawSupplierDue, api: apiSummary.total_supplier_due },
      { name: 'Low Stock Count', raw: rawLowStock, api: apiSummary.low_stock_count },
      { name: 'Out of Stock Count', raw: rawOutOfStock, api: apiSummary.out_of_stock_count },
    ];

    let allPassed = true;
    for (const c of checks) {
      const match = c.raw === c.api;
      if (!match) allPassed = false;
      const statusStr = match ? 'PASS' : 'FAIL';
      console.log(`| ${c.name.padEnd(22)} | ${String(c.raw).padEnd(14)} | ${String(c.api).padEnd(14)} | ${statusStr.padEnd(10)} |`);
    }
    console.log('--------------------------------------------------------------------------------------');

    // 5. Verify Customer Balance Synchronization
    console.log('\n--- Customer Balance Reconciliations ---');
    for (const c of customers) {
      const expectedDue = customerDueMap[c.name];
      const match = n(c.balance) === expectedDue;
      console.log(`Customer: "${c.name}" | Stored balance: ${c.balance} | Independent Due: ${expectedDue} | Reconciled: ${match ? 'YES (PASS)' : 'NO (MISMATCH)'}`);
    }

    // 6. Verify Recent Activities
    console.log('\n--- Recent Activity Verification ---');
    console.log(`Recent Sales count in API: ${apiSummary.recent_sales?.length || 0}`);
    console.log(`Recent Payments count in API: ${apiSummary.recent_payments?.length || 0}`);
    console.log(`Top Due Customers in API: ${apiSummary.top_due_customers?.length || 0}`);

    if (allPassed) {
      console.log('\n>>> RECONCILIATION AUDIT COMPLETED: ALL 15 CORE METRICS PASS WITH 100% ACCURACY <<<\n');
    } else {
      console.error('\n>>> RECONCILIATION AUDIT COMPLETED WITH FAILURES <<<\n');
      process.exitCode = 1;
    }

    await mongoose.disconnect();
  } catch (err) {
    console.error('Audit Error:', err);
    process.exit(1);
  }
})();
