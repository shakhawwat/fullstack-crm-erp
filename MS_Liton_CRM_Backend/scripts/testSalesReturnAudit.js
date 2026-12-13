const mongoose = require('mongoose');
const dotenv = require('dotenv');
dotenv.config();

const { getMongoUri, getJwtSecret } = require('../config/env');
const Customer = require('../models/customer');
const Invoice = require('../models/invoice');
const Product = require('../models/product');
const SalesReturn = require('../models/salesReturn');
const StockMovement = require('../models/stockMovement');
const StockAdjustment = require('../models/stockAdjustment');
const Mistri = require('../models/mistri');
const User = require('../models/user');
const jwt = require('jsonwebtoken');

const BASE_URL = 'http://localhost:5000/api';

async function runAudit() {
  console.log('--- Starting Complete Sales Return Integrity Audit & Test Suite ---');
  await mongoose.connect(getMongoUri());

  const admin = await User.findOne({ email: 'admin@msliton.local' });
  if (!admin) throw new Error('Admin user not found');
  const token = jwt.sign({ id: admin._id, role: admin.role }, getJwtSecret(), { expiresIn: '1d' });

  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

  // Cleanup previous test data if any so suite is fully idempotent
  const testPhones = ['01710000001', '01710000002', '01710000003', '01710000004', '01710000005', '01710000006', '01710000007'];
  const testCusts = await Customer.find({ phone: { $in: testPhones } });
  const testCustIds = testCusts.map(c => c._id);
  const testCustNames = testCusts.map(c => c.name);

  const testInvoices = await Invoice.find({
    $or: [
      { customerId: { $in: testCustIds } },
      { customer: { $in: testCustNames } },
      { mistriReferencePhone: '01716666666' },
      { phone: { $in: testPhones } },
    ]
  });
  const testInvIds = testInvoices.map(i => i._id);

  await SalesReturn.deleteMany({ invoice: { $in: testInvIds } });
  await Invoice.deleteMany({ _id: { $in: testInvIds } });
  await Customer.deleteMany({ _id: { $in: testCustIds } });
  await Product.deleteMany({ product_id: { $in: ['PRD-TC5-001', 'PRD-TC-GEN-001'] } });
  await Mistri.deleteMany({ phone: '01716666666' });

  const results = [];

  // ==========================================
  // TEST CASE 1: Partial Due Reduction
  // Sale: 10,000, Paid: 7,000, Due: 3,000, Return: 2,000
  // Expected: Gross Sales: 10,000, Return: 2,000, Net Sales: 8,000, Customer Due: 1,000, Refund: 0
  // ==========================================
  console.log('\n--- Executing Test Case 1: Partial Due Reduction ---');
  try {
    const cust1 = await Customer.create({
      name: 'TC1 Customer Due Red',
      phone: '01710000001',
      openingBalance: 0,
      balance: 0,
    });

    const resInv1 = await fetch(`${BASE_URL}/invoices`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        customer: cust1.name,
        phone: cust1.phone,
        date: new Date().toISOString().slice(0, 10),
        amount: 10000,
        subtotal: 10000,
        discount: 0,
        paid: 7000,
        due: 3000,
        items: [{ name: 'TC1 Paint Bucket', qty: 10, price: 1000, unit: 'Bucket' }],
      }),
    });
    const inv1 = await resInv1.json();

    const resRet1 = await fetch(`${BASE_URL}/sales-returns`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        invoice: inv1._id,
        refundMethod: 'Reduce Customer Due',
        items: [{
          invoiceItemId: String(inv1.items[0]._id),
          productName: 'TC1 Paint Bucket',
          returnQty: 2,
          condition: 'Good',
        }],
      }),
    });
    const ret1 = await resRet1.json();

    const updatedCust1 = await Customer.findById(cust1._id);
    const gross1 = inv1.amount;
    const returnAmount1 = ret1.grossReturnAmount;
    const net1 = gross1 - returnAmount1;
    const due1 = updatedCust1.balance;
    const refund1 = ret1.refundAmount;

    const pass1 = gross1 === 10000 && returnAmount1 === 2000 && net1 === 8000 && due1 === 1000 && refund1 === 0;

    results.push({
      testCase: 'Test Case 1: Partial Due Reduction',
      expected: 'Gross Sales: 10000, Return: 2000, Net Sales: 8000, Customer Due: 1000, Refund: 0',
      actual: `Gross Sales: ${gross1}, Return: ${returnAmount1}, Net Sales: ${net1}, Customer Due: ${due1}, Refund: ${refund1}`,
      passed: pass1,
    });
    console.log(pass1 ? '✅ Test Case 1 PASSED' : '❌ Test Case 1 FAILED', results[results.length - 1]);
  } catch (err) {
    results.push({ testCase: 'Test Case 1: Partial Due Reduction', error: err.message, passed: false });
    console.error('❌ Test Case 1 Error:', err);
  }

  // ==========================================
  // TEST CASE 2: Due Reduction + Cash Refund
  // Due: 500, Return: 2,000
  // Expected: Due adjustment: 500, Remaining refund: 1,500
  // ==========================================
  console.log('\n--- Executing Test Case 2: Due Reduction + Cash Refund ---');
  try {
    const cust2 = await Customer.create({
      name: 'TC2 Customer Due Plus Refund',
      phone: '01710000002',
      openingBalance: 0,
      balance: 0,
    });

    const resInv2 = await fetch(`${BASE_URL}/invoices`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        customer: cust2.name,
        phone: cust2.phone,
        date: new Date().toISOString().slice(0, 10),
        amount: 2000,
        subtotal: 2000,
        discount: 0,
        paid: 1500,
        due: 500,
        items: [{ name: 'TC2 Enamel Gloss', qty: 2, price: 1000, unit: 'Can' }],
      }),
    });
    const inv2 = await resInv2.json();

    const resRet2 = await fetch(`${BASE_URL}/sales-returns`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        invoice: inv2._id,
        refundMethod: 'Cash Refund',
        items: [{
          invoiceItemId: String(inv2.items[0]._id),
          productName: 'TC2 Enamel Gloss',
          returnQty: 2,
          condition: 'Good',
        }],
      }),
    });
    const ret2 = await resRet2.json();

    const pass2 = ret2.dueAdjustment === 500 && ret2.refundAmount === 1500;
    results.push({
      testCase: 'Test Case 2: Due Reduction + Cash Refund',
      expected: 'Due adjustment: 500, Remaining refund: 1500',
      actual: `Due adjustment: ${ret2.dueAdjustment}, Remaining refund: ${ret2.refundAmount}`,
      passed: pass2,
    });
    console.log(pass2 ? '✅ Test Case 2 PASSED' : '❌ Test Case 2 FAILED', results[results.length - 1]);
  } catch (err) {
    results.push({ testCase: 'Test Case 2: Due Reduction + Cash Refund', error: err.message, passed: false });
    console.error('❌ Test Case 2 Error:', err);
  }

  // ==========================================
  // TEST CASE 3: Fully Paid Return
  // Sale: 5,000, Paid: 5,000, Due: 0, Return: 1,500
  // Expected: Net Sales: 3,500, Refund: 1,500, Due: 0
  // ==========================================
  console.log('\n--- Executing Test Case 3: Fully Paid Return ---');
  try {
    const cust3 = await Customer.create({
      name: 'TC3 Customer Fully Paid',
      phone: '01710000003',
      openingBalance: 0,
      balance: 0,
    });

    const resInv3 = await fetch(`${BASE_URL}/invoices`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        customer: cust3.name,
        phone: cust3.phone,
        date: new Date().toISOString().slice(0, 10),
        amount: 5000,
        subtotal: 5000,
        discount: 0,
        paid: 5000,
        due: 0,
        items: [{ name: 'TC3 Weathercoat', qty: 5, price: 1000, unit: 'Bucket' }],
      }),
    });
    const inv3 = await resInv3.json();

    const resRet3 = await fetch(`${BASE_URL}/sales-returns`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        invoice: inv3._id,
        refundMethod: 'Cash Refund',
        items: [{
          invoiceItemId: String(inv3.items[0]._id),
          productName: 'TC3 Weathercoat',
          returnQty: 1.5,
          condition: 'Good',
        }],
      }),
    });
    const ret3 = await resRet3.json();

    const updatedCust3 = await Customer.findById(cust3._id);
    const net3 = inv3.amount - ret3.grossReturnAmount;
    const refund3 = ret3.refundAmount;
    const due3 = updatedCust3.balance;

    const pass3 = net3 === 3500 && refund3 === 1500 && due3 === 0;
    results.push({
      testCase: 'Test Case 3: Fully Paid Return',
      expected: 'Net Sales: 3500, Refund: 1500, Due: 0',
      actual: `Net Sales: ${net3}, Refund: ${refund3}, Due: ${due3}`,
      passed: pass3,
    });
    console.log(pass3 ? '✅ Test Case 3 PASSED' : '❌ Test Case 3 FAILED', results[results.length - 1]);
  } catch (err) {
    results.push({ testCase: 'Test Case 3: Fully Paid Return', error: err.message, passed: false });
    console.error('❌ Test Case 3 Error:', err);
  }

  // ==========================================
  // TEST CASE 4: Over-Return Prevention
  // Sold: 5, Already returned: 2, Attempt to return: 4
  // Expected: Reject (max allowed: 3)
  // ==========================================
  console.log('\n--- Executing Test Case 4: Over-Return Prevention ---');
  try {
    const cust4 = await Customer.create({
      name: 'TC4 Customer Over Return',
      phone: '01710000004',
      openingBalance: 0,
      balance: 0,
    });

    const resInv4 = await fetch(`${BASE_URL}/invoices`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        customer: cust4.name,
        phone: cust4.phone,
        date: new Date().toISOString().slice(0, 10),
        amount: 5000,
        subtotal: 5000,
        discount: 0,
        paid: 5000,
        due: 0,
        items: [{ name: 'TC4 Luxury Silk', qty: 5, price: 1000, unit: 'Bucket' }],
      }),
    });
    const inv4 = await resInv4.json();

    // Return 2 first
    const resRet4a = await fetch(`${BASE_URL}/sales-returns`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        invoice: inv4._id,
        refundMethod: 'Cash Refund',
        items: [{
          invoiceItemId: String(inv4.items[0]._id),
          productName: 'TC4 Luxury Silk',
          returnQty: 2,
          condition: 'Good',
        }],
      }),
    });
    const ret4a = await resRet4a.json();

    // Now attempt to return 4 (sold 5 - returned 2 = 3 max allowed)
    const resRet4b = await fetch(`${BASE_URL}/sales-returns`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        invoice: inv4._id,
        refundMethod: 'Cash Refund',
        items: [{
          invoiceItemId: String(inv4.items[0]._id),
          productName: 'TC4 Luxury Silk',
          returnQty: 4,
          condition: 'Good',
        }],
      }),
    });
    const ret4b = await resRet4b.json();

    const isRejected = resRet4b.status === 400 && String(ret4b.error || ret4b.message).includes('Over-return rejected');
    results.push({
      testCase: 'Test Case 4: Over-Return Prevention',
      expected: 'Reject with 400 (max allowed: 3)',
      actual: `Status: ${resRet4b.status}, Error: ${ret4b.error || ret4b.message}`,
      passed: isRejected,
    });
    console.log(isRejected ? '✅ Test Case 4 PASSED' : '❌ Test Case 4 FAILED', results[results.length - 1]);
  } catch (err) {
    results.push({ testCase: 'Test Case 4: Over-Return Prevention', error: err.message, passed: false });
    console.error('❌ Test Case 4 Error:', err);
  }

  // ==========================================
  // TEST CASE 5: Damaged Stock Separation
  // Return 2 items marked Damaged
  // Expected: Sellable stock unchanged, Damaged stock: +2, Financial return applies
  // ==========================================
  console.log('\n--- Executing Test Case 5: Damaged Stock Separation ---');
  try {
    const prod5 = await Product.create({
      product_id: 'PRD-TC5-001',
      barcode: 'BAR-TC5-001',
      name: 'TC5 Damaged Isolation Paint',
      brand: 'Asian Paints',
      category: 'Paint',
      size: '4 Litre',
      unit: 'Bucket',
      purchase_price: 800,
      sale_price: 1200,
      opening_stock: 10,
      current_stock: 10,
      minimum_stock: 2,
      status: 'Available',
    });

    const cust5 = await Customer.create({
      name: 'TC5 Customer Damaged',
      phone: '01710000005',
      openingBalance: 0,
      balance: 0,
    });

    // Sell 2 items -> current_stock becomes 8
    const resInv5 = await fetch(`${BASE_URL}/invoices`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        customer: cust5.name,
        phone: cust5.phone,
        date: new Date().toISOString().slice(0, 10),
        amount: 2400,
        subtotal: 2400,
        discount: 0,
        paid: 2400,
        due: 0,
        items: [{
          productId: prod5._id,
          product_id: prod5.product_id,
          barcode: prod5.barcode,
          name: prod5.name,
          qty: 2,
          price: 1200,
          purchase_price: 800,
          unit: 'Bucket',
        }],
      }),
    });
    const inv5 = await resInv5.json();

    const prodAfterSale = await Product.findById(prod5._id);
    const sellableBeforeReturn = prodAfterSale.current_stock; // should be 8

    // Return 2 Damaged items
    const resRet5 = await fetch(`${BASE_URL}/sales-returns`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        invoice: inv5._id,
        refundMethod: 'Cash Refund',
        items: [{
          productId: prod5._id,
          product_id: prod5.product_id,
          barcode: prod5.barcode,
          productName: prod5.name,
          returnQty: 2,
          condition: 'Damaged',
          stockAction: 'QUARANTINE_NON_SELLABLE',
        }],
      }),
    });
    const ret5 = await resRet5.json();

    const prodAfterReturn = await Product.findById(prod5._id);
    const sellableAfterReturn = prodAfterReturn.current_stock; // must still be 8! Not inflated!

    // Check quarantine stock adjustment record
    const damagedAdj = await StockAdjustment.findOne({
      product_id: prod5.product_id,
      adjustment_type: 'Damage Stock',
    });

    const pass5 = sellableBeforeReturn === 8 && sellableAfterReturn === 8 && damagedAdj && damagedAdj.quantity === 2 && ret5.grossReturnAmount === 2400;
    results.push({
      testCase: 'Test Case 5: Damaged Stock Separation',
      expected: 'Sellable stock unchanged at 8, Damaged adjustment: +2, Gross Return: 2400',
      actual: `Sellable stock: ${sellableAfterReturn}, Damaged adj qty: ${damagedAdj?.quantity}, Gross Return: ${ret5.grossReturnAmount}`,
      passed: pass5,
    });
    console.log(pass5 ? '✅ Test Case 5 PASSED' : '❌ Test Case 5 FAILED', results[results.length - 1]);
  } catch (err) {
    results.push({ testCase: 'Test Case 5: Damaged Stock Separation', error: err.message, passed: false });
    console.error('❌ Test Case 5 Error:', err);
  }

  // ==========================================
  // TEST CASE 6: Mistri Points Recalculation
  // Original qualifying: 5,500 -> 5 pts / ৳50
  // Return: 2,000
  // New qualifying: 3,500 -> 3 pts / ৳30
  // ==========================================
  console.log('\n--- Executing Test Case 6: Mistri Points Recalculation ---');
  let tc6MistriId, tc6InvoiceId, tc6ReturnId;
  try {
    const mistri6 = await Mistri.create({
      name: 'TC6 Painter Mistri',
      phone: '01716666666',
      category: 'senior',
      totalPoints: 0,
      totalRewardAmount: 0,
      rewards: [],
    });
    tc6MistriId = mistri6._id;

    const resInv6 = await fetch(`${BASE_URL}/invoices`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        customer: 'TC6 Memo Customer',
        phone: '01710000006',
        date: new Date().toISOString().slice(0, 10),
        amount: 5500,
        subtotal: 5500,
        discount: 0,
        paid: 5500,
        due: 0,
        mistriReferencePhone: '01716666666',
        mistriReferenceName: 'TC6 Painter Mistri',
        items: [{ name: 'TC6 Primer 20L', qty: 5.5, price: 1000, unit: 'Bucket' }],
      }),
    });
    const inv6 = await resInv6.json();
    tc6InvoiceId = inv6._id;

    // Check mistri points before return
    const mistriBefore = await Mistri.findById(mistri6._id);
    const ptsBefore = mistriBefore.totalPoints;
    const amtBefore = mistriBefore.totalRewardAmount;

    // Return 2,000
    const resRet6 = await fetch(`${BASE_URL}/sales-returns`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        invoice: inv6._id,
        refundMethod: 'Cash Refund',
        items: [{
          invoiceItemId: String(inv6.items[0]._id),
          productName: 'TC6 Primer 20L',
          returnQty: 2,
          condition: 'Good',
        }],
      }),
    });
    const ret6 = await resRet6.json();
    tc6ReturnId = ret6._id;

    const mistriAfter = await Mistri.findById(mistri6._id);
    const ptsAfter = mistriAfter.totalPoints;
    const amtAfter = mistriAfter.totalRewardAmount;

    const pass6 = ptsBefore === 5 && amtBefore === 50 && ptsAfter === 3 && amtAfter === 30;
    results.push({
      testCase: 'Test Case 6: Mistri Points Recalculation',
      expected: 'Before: 5 pts / ৳50. After Return 2000: 3 pts / ৳30',
      actual: `Before: ${ptsBefore} pts / ৳${amtBefore}. After: ${ptsAfter} pts / ৳${amtAfter}`,
      passed: pass6,
    });
    console.log(pass6 ? '✅ Test Case 6 PASSED' : '❌ Test Case 6 FAILED', results[results.length - 1]);
  } catch (err) {
    results.push({ testCase: 'Test Case 6: Mistri Points Recalculation', error: err.message, passed: false });
    console.error('❌ Test Case 6 Error:', err);
  }

  // ==========================================
  // TEST CASE 7: Cancelled Return Reversal
  // Cancel return
  // Expected: Net sales restored, Customer due restored, Stock restored, Refund restored, Reward restored
  // ==========================================
  console.log('\n--- Executing Test Case 7: Cancelled Return Reversal ---');
  try {
    const resCancel = await fetch(`${BASE_URL}/sales-returns/${tc6ReturnId}/cancel`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ reason: 'Customer changed mind' }),
    });
    const cancelData = await resCancel.json();

    const cancelledReturn = await SalesReturn.findById(tc6ReturnId);
    const mistriReverted = await Mistri.findById(tc6MistriId);

    const isCancelled = cancelledReturn.status === 'Cancelled';
    const rewardRestored = mistriReverted.totalPoints === 5 && mistriReverted.totalRewardAmount === 50;

    const pass7 = isCancelled && rewardRestored;
    results.push({
      testCase: 'Test Case 7: Cancelled Return Reversal',
      expected: 'Return Status: Cancelled, Mistri points restored to 5 pts / ৳50',
      actual: `Return Status: ${cancelledReturn.status}, Mistri points: ${mistriReverted.totalPoints} pts / ৳${mistriReverted.totalRewardAmount}`,
      passed: pass7,
    });
    console.log(pass7 ? '✅ Test Case 7 PASSED' : '❌ Test Case 7 FAILED', results[results.length - 1]);
  } catch (err) {
    results.push({ testCase: 'Test Case 7: Cancelled Return Reversal', error: err.message, passed: false });
    console.error('❌ Test Case 7 Error:', err);
  }

  console.log('\n======================================================');
  console.log('--- ALL TEST CASES SUMMARY ---');
  console.table(results);
  const allPassed = results.every(r => r.passed);
  console.log(`OVERALL TEST STATUS: ${allPassed ? 'ALL TESTS PASSED ✅' : 'FAILURES DETECTED ❌'}`);
  console.log('======================================================');

  process.exit(allPassed ? 0 : 1);
}

runAudit().catch(err => {
  console.error('Audit execution error:', err);
  process.exit(1);
});
