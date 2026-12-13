const mongoose = require('mongoose');
const dotenv = require('dotenv');
dotenv.config();

const { getMongoUri, getJwtSecret } = require('../config/env');
const Customer = require('../models/customer');
const Invoice = require('../models/invoice');
const Product = require('../models/product');
const SalesReturn = require('../models/salesReturn');
const Mistri = require('../models/mistri');
const User = require('../models/user');
const RewardCompany = require('../models/rewardCompany');
const RewardToken = require('../models/rewardToken');
const jwt = require('jsonwebtoken');

const BASE_URL = 'http://localhost:5000/api';

async function runFullMistriAudit() {
  console.log('====================================================');
  console.log('   MISTRI MODULE COMPREHENSIVE AUDIT & TEST SUITE   ');
  console.log('====================================================');

  await mongoose.connect(getMongoUri());
  console.log(' Connected to MongoDB');

  const admin = await User.findOne({ email: 'admin@msliton.local' });
  if (!admin) throw new Error('Admin user not found');
  const adminToken = jwt.sign({ id: admin._id, role: admin.role, userType: 'admin' }, getJwtSecret(), { expiresIn: '1d' });

  const adminHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${adminToken}`,
  };

  const testPhones = ['01799000001', '01799000002'];

  // Clean previous test data
  await cleanupTestData(testPhones);

  const results = [];

  try {
    // ----------------------------------------------------
    // TEST A: INVOICE QUALIFYING AMOUNT & REWARD FORMULA
    // ----------------------------------------------------
    console.log('\n--- Running Test A: Invoice Qualifying Amount = ৳5,500 (Expected: 5 pts, ৳50) ---');
    const mistriA = new Mistri({
      name: 'Audit Mistri A',
      phone: '01799000001',
      category: 'plumber',
      rating: 4.8,
      status: 'Active',
    });
    await mistriA.save();

    const invA = new Invoice({
      id: 'INV-TEST-MISTRI-A',
      customer: 'Test Customer A',
      phone: '01799111111',
      subtotal: 5500,
      amount: 5500,
      total_payable: 5500,
      paid: 5500,
      due: 0,
      mistriReferencePhone: '01799000001',
      date: new Date(),
    });
    await invA.save();

    // Trigger sync
    const resA = await fetch(`${BASE_URL}/mistris/${mistriA._id}?sync=1`, { headers: adminHeaders });
    const dataA = await resA.json();

    const passA = dataA.totalPoints === 5 && dataA.totalRewardAmount === 50 && dataA.rewards.length === 1;
    console.log(`Test A Result: Points = ${dataA.totalPoints}, Reward = ৳${dataA.totalRewardAmount}, Rewards Count = ${dataA.rewards.length}`);
    if (!passA) throw new Error(`Test A Failed: Expected 5 pts / ৳50, got ${dataA.totalPoints} pts / ৳${dataA.totalRewardAmount}`);
    results.push({ test: 'Test A: Reward Formula (5500 -> 5 pts, ৳50)', status: 'PASSED' });

    // Boundary Tests
    console.log('Testing boundaries: 0, 999, 1000, 1999...');
    const { buildRewardFromInvoice } = require('../utils/mistriRewards');
    const r0 = buildRewardFromInvoice({ amount: 0, id: 'B-0' }, '01799000001');
    const r999 = buildRewardFromInvoice({ amount: 999, id: 'B-999' }, '01799000001');
    const r1000 = buildRewardFromInvoice({ amount: 1000, id: 'B-1000' }, '01799000001');
    const r1999 = buildRewardFromInvoice({ amount: 1999, id: 'B-1999' }, '01799000001');
    if (r0 !== null) throw new Error('Boundary 0 failed');
    if (r999 !== null) throw new Error('Boundary 999 failed');
    if (r1000.points !== 1 || r1000.rewardAmount !== 10) throw new Error('Boundary 1000 failed');
    if (r1999.points !== 1 || r1999.rewardAmount !== 10) throw new Error('Boundary 1999 failed');
    console.log('Boundary checks passed: 0 -> null, 999 -> null (<1000 yields 0 points so null), 1000 -> 1pt/৳10, 1999 -> 1pt/৳10');
    results.push({ test: 'Boundary Tests (0, 999, 1000, 1999)', status: 'PASSED' });

    // ----------------------------------------------------
    // TEST B: INVOICE EDIT RECALCULATION & DEDUPLICATION
    // ----------------------------------------------------
    console.log('\n--- Running Test B: Edit Invoice to ৳3,500 (Expected: 3 pts, ৳30, no duplicate) ---');
    invA.subtotal = 3500;
    invA.amount = 3500;
    invA.total_payable = 3500;
    invA.paid = 3500;
    await invA.save();

    const resB = await fetch(`${BASE_URL}/mistris/${mistriA._id}?sync=1`, { headers: adminHeaders });
    const dataB = await resB.json();

    const passB = dataB.totalPoints === 3 && dataB.totalRewardAmount === 30 && dataB.rewards.length === 1;
    console.log(`Test B Result: Points = ${dataB.totalPoints}, Reward = ৳${dataB.totalRewardAmount}, Rewards Count = ${dataB.rewards.length}`);
    if (!passB) throw new Error(`Test B Failed: Expected 3 pts / ৳30 with 1 reward, got ${dataB.totalPoints} pts / ৳${dataB.totalRewardAmount} with ${dataB.rewards.length} rewards`);
    results.push({ test: 'Test B: Invoice Edit Recalculation (3500 -> 3 pts, ৳30, no duplicates)', status: 'PASSED' });

    // ----------------------------------------------------
    // TEST C: SALES RETURN MISTRI REWARD ADJUSTMENT
    // ----------------------------------------------------
    console.log('\n--- Running Test C: Sales Return ৳2,000 (Expected: Net sale ৳1,500 -> 1 pt, ৳10) ---');
    const sr = new SalesReturn({
      returnNumber: 'SR-TEST-MISTRI-001',
      invoice: invA._id,
      invoiceDisplayId: invA.id,
      customer: invA.customer,
      items: [{
        productName: 'Sample Return Item',
        soldQty: 1,
        returnQty: 1,
        originalSalePrice: 2000,
        returnAmount: 2000,
        condition: 'Damaged',
        stockAction: 'QUARANTINE_NON_SELLABLE',
      }],
      grossReturnAmount: 2000,
      dueAdjustment: 0,
      refundAmount: 2000,
      refundMethod: 'Cash Refund',
      status: 'Completed',
      processedBy: 'Admin',
    });
    await sr.save();

    const resC = await fetch(`${BASE_URL}/mistris/${mistriA._id}?sync=1`, { headers: adminHeaders });
    const dataC = await resC.json();

    const passC = dataC.totalPoints === 1 && dataC.totalRewardAmount === 10 && dataC.rewards.length === 1;
    console.log(`Test C Result: Points = ${dataC.totalPoints}, Reward = ৳${dataC.totalRewardAmount}, Deducted = ৳2,000`);
    if (!passC) throw new Error(`Test C Failed: Expected 1 pt / ৳10 after return, got ${dataC.totalPoints} pts / ৳${dataC.totalRewardAmount}`);
    results.push({ test: 'Test C: Sales Return Reward Recalculation', status: 'PASSED' });

    // Cancel Return and verify restoration
    sr.status = 'Cancelled';
    await sr.save();
    const resCRestore = await fetch(`${BASE_URL}/mistris/${mistriA._id}?sync=1`, { headers: adminHeaders });
    const dataCRestore = await resCRestore.json();
    if (dataCRestore.totalPoints !== 3 || dataCRestore.totalRewardAmount !== 30) {
      throw new Error(`Test C Return Cancel Restoration Failed: Expected 3 pts / ৳30, got ${dataCRestore.totalPoints} pts`);
    }
    console.log('Return cancellation reversal verified: Points restored to 3, Reward to ৳30');
    results.push({ test: 'Test C (cont.): Return Cancellation Reversal', status: 'PASSED' });

    // ----------------------------------------------------
    // TEST D: MISTRI REWARD PAYMENT & OUTSTANDING CALCULATION
    // ----------------------------------------------------
    console.log('\n--- Running Test D: Reward Earned = ৳100, Payment = ৳60 (Expected: Outstanding = ৳40) ---');
    // Set invoice to ৳10,000 so reward is ৳100 (10 points)
    invA.subtotal = 10000;
    invA.amount = 10000;
    invA.total_payable = 10000;
    invA.paid = 10000;
    await invA.save();
    await fetch(`${BASE_URL}/mistris/${mistriA._id}?sync=1`, { headers: adminHeaders });

    const payRes = await fetch(`${BASE_URL}/mistris/${mistriA._id}/reward-payment`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({
        amount: 60,
        points: 6,
        method: 'Cash',
        note: 'Test payment ৳60',
        reference: 'REF-001',
      }),
    });
    const payData = await payRes.json();
    const passD = payData.totalRewardPaidAmount === 60 && payData.rewardBalanceAmount === 40 && payData.pointsBalance === 4;
    console.log(`Test D Result: Paid = ৳${payData.totalRewardPaidAmount}, Outstanding = ৳${payData.rewardBalanceAmount}, Points Balance = ${payData.pointsBalance}`);
    if (!passD) throw new Error(`Test D Failed: Expected Paid ৳60 / Balance ৳40, got Paid ৳${payData.totalRewardPaidAmount} / Balance ৳${payData.rewardBalanceAmount}`);
    results.push({ test: 'Test D: Reward Payment & Outstanding (100 - 60 = 40)', status: 'PASSED' });

    // ----------------------------------------------------
    // TEST E: OVERPAYMENT PREVENTION
    // ----------------------------------------------------
    console.log('\n--- Running Test E: Attempt Payment ৳50 when Outstanding is ৳40 (Expected: REJECT 400) ---');
    const overpayRes = await fetch(`${BASE_URL}/mistris/${mistriA._id}/reward-payment`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({
        amount: 50,
        points: 5,
        method: 'Cash',
      }),
    });
    const passE = overpayRes.status === 400;
    const overpayErr = await overpayRes.json();
    console.log(`Test E Status: ${overpayRes.status}, Error Message: "${overpayErr.error}"`);
    if (!passE) throw new Error(`Test E Failed: Expected status 400 rejection, got ${overpayRes.status}`);
    results.push({ test: 'Test E: Overpayment Prevention (Rejected with 400)', status: 'PASSED' });

    // ----------------------------------------------------
    // TEST F: MISTRI PORTAL LOGIN & ISOLATION
    // ----------------------------------------------------
    console.log('\n--- Running Test F: Mistri Portal Login & Data Isolation ---');
    // Create Login for Mistri A
    const loginARes = await fetch(`${BASE_URL}/mistris/${mistriA._id}/login-user`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({}),
    });
    const loginAData = await loginARes.json();
    const credA = loginAData.data.login;
    console.log(`Mistri A credentials generated: user=${credA.userId}, password=${credA.password}`);

    // Create Mistri B and Login
    const mistriB = new Mistri({
      name: 'Audit Mistri B',
      phone: '01799000002',
      category: 'electrician',
      status: 'Active',
    });
    await mistriB.save();
    const loginBRes = await fetch(`${BASE_URL}/mistris/${mistriB._id}/login-user`, {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({}),
    });
    const loginBData = await loginBRes.json();
    const credB = loginBData.data.login;
    console.log(`Mistri B credentials generated: user=${credB.userId}, password=${credB.password}`);

    // Authenticate Mistri A
    const authARes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: credA.userId, phone: credA.userId, password: credA.password }),
    });
    const authAData = await authARes.json();
    const mistriAToken = authAData.token || authAData.data?.token;
    if (!mistriAToken) throw new Error(`Mistri A login failed: ${JSON.stringify(authAData)}`);

    const mistriAHeaders = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${mistriAToken}`,
    };

    // Mistri A accesses /portal/me
    const portalMeRes = await fetch(`${BASE_URL}/mistris/portal/me`, { headers: mistriAHeaders });
    const portalMeData = await portalMeRes.json();
    const mePass = String(portalMeData.data._id) === String(mistriA._id);
    console.log(`Portal /me check: User name="${portalMeData.data.name}", Phone="${portalMeData.data.phone}" (Matches Mistri A: ${mePass})`);
    if (!mePass) throw new Error('Portal /me did not return Mistri A');

    // Mistri A attempts to access Mistri B's profile via admin endpoint
    const accessBRes = await fetch(`${BASE_URL}/mistris/${mistriB._id}`, { headers: mistriAHeaders });
    const isBlocked = accessBRes.status === 401 || accessBRes.status === 403;
    console.log(`Cross-access attempt by Mistri A to Mistri B: Status = ${accessBRes.status} (Blocked: ${isBlocked})`);
    if (!isBlocked) throw new Error('Security Violation: Mistri A was able to access Mistri B data!');

    results.push({ test: 'Test F: Mistri Portal Login & Strict Identity Isolation', status: 'PASSED' });

    // ----------------------------------------------------
    // TEST G: COLOR COMPANY REWARD TOKENS INTEGRATION
    // ----------------------------------------------------
    console.log('\n--- Running Test G: Color Company Reward Token Integration ---');
    let comp = await RewardCompany.findOne({ companyCode: 'TESTCOMP' });
    if (!comp) {
      comp = new RewardCompany({
        companyName: 'Test Paint Co',
        companyCode: 'TESTCOMP',
        category: 'Color Company',
        defaultCalculationType: 'POINT_BASED',
        moneyPerPoint: 10,
        status: 'Active',
      });
      await comp.save();
    }

    const tokenG = new RewardToken({
      tokenCode: 'TOK-MISTRI-AUDIT-01',
      company: comp._id,
      productName: 'WeatherCoat 20L',
      tokenPoints: 15,
      moneyPerPoint: 10,
      rewardAmount: 150,
      status: 'Claimed',
      claimedBy: mistriA._id,
      claimedByName: mistriA.name,
      claimedByPhone: mistriA.phone,
      claimedByType: 'Mistri',
      claimedDate: new Date(),
    });
    await tokenG.save();

    const resG = await fetch(`${BASE_URL}/mistris/${mistriA._id}`, { headers: adminHeaders });
    const dataG = await resG.json();

    const tokenData = dataG.tokenRewards;
    const combined = dataG.combinedTotals;

    console.log(`Token Data: Count = ${tokenData.tokenCount}, Points = ${tokenData.points}, Pending = ৳${tokenData.pendingAmount}`);
    console.log(`Combined Overview: Invoice Balance = ৳${combined.invoiceBalance}, Token Pending = ৳${combined.tokenPendingAmount}, Total Outstanding = ৳${combined.totalOutstandingBalance}`);

    const passG = tokenData.tokenCount === 1 &&
                  tokenData.points === 15 &&
                  tokenData.pendingAmount === 150 &&
                  combined.invoiceBalance === 40 &&
                  combined.tokenPendingAmount === 150 &&
                  combined.totalOutstandingBalance === 190;

    if (!passG) throw new Error('Test G Failed: Token rewards or combined totals mismatch');
    results.push({ test: 'Test G: Color Company Reward Token Separate Tracking & Combined Totals', status: 'PASSED' });

    // ----------------------------------------------------
    // AUDIT GUARD ON DELETE: SOFT DEACTIVATION PRESERVATION
    // ----------------------------------------------------
    console.log('\n--- Running Mistri Deletion Guard (Historical Preservation) ---');
    const delRes = await fetch(`${BASE_URL}/mistris/${mistriA._id}`, {
      method: 'DELETE',
      headers: adminHeaders,
    });
    const delData = await delRes.json();
    console.log(`Delete call response: status = ${delRes.status}, message = "${delData.message}"`);

    // Verify record still exists in MongoDB
    const mistriInDb = await Mistri.findById(mistriA._id);
    if (!mistriInDb) throw new Error('Historical Data Loss: Mistri was hard-deleted from database!');
    if (mistriInDb.status !== 'Inactive' && mistriInDb.status !== 'Deactivated') {
      throw new Error(`Expected status Inactive/Deactivated, got ${mistriInDb.status}`);
    }
    if (mistriInDb.portalLoginEnabled !== false) {
      throw new Error('Portal login should be disabled on deactivation');
    }
    console.log(`Mistri safely retained in DB with status="${mistriInDb.status}", payments count=${mistriInDb.payments.length}`);
    results.push({ test: 'Financial Audit Guard: Hard-Delete Blocked, Historical Preservation Enforced', status: 'PASSED' });

  } finally {
    // Clean up test data
    console.log('\nCleaning up audit test records...');
    await cleanupTestData(testPhones);
    await mongoose.disconnect();
  }

  console.log('\n====================================================');
  console.log('                 AUDIT SUMMARY                      ');
  console.log('====================================================');
  results.forEach(r => console.log(`[${r.status}] ${r.test}`));
  console.log('====================================================');
  console.log('All Mistri integrity test cases executed successfully!\n');
}

async function cleanupTestData(phones) {
  const mistris = await Mistri.find({ phone: { $in: phones } });
  const mistriIds = mistris.map(m => m._id);

  await Invoice.deleteMany({ $or: [{ id: { $in: ['INV-TEST-MISTRI-A', 'B-0', 'B-999', 'B-1000', 'B-1999'] } }, { invoiceId: { $in: ['INV-TEST-MISTRI-A', 'B-0', 'B-999', 'B-1000', 'B-1999'] } }] });
  await SalesReturn.deleteMany({ returnNumber: 'SR-TEST-MISTRI-001' });
  await RewardToken.deleteMany({ tokenCode: 'TOK-MISTRI-AUDIT-01' });
  await User.deleteMany({
    $or: [
      { phone: { $in: phones } },
      { mistriId: { $in: mistriIds } },
      { username: { $in: ['01799000001', '01799000002'] } },
    ]
  });
  await Mistri.deleteMany({ _id: { $in: mistriIds } });
}

runFullMistriAudit().catch(err => {
  console.error('Audit execution error:', err);
  process.exit(1);
});
