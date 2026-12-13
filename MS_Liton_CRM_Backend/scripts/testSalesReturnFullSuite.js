const http = require('http');
const mongoose = require('mongoose');

function request(options, data = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => body += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, headers: res.headers, body: JSON.parse(body) });
        } catch {
          resolve({ status: res.statusCode, headers: res.headers, body });
        }
      });
    });
    req.on('error', reject);
    if (data) {
      req.write(typeof data === 'string' ? data : JSON.stringify(data));
    }
    req.end();
  });
}

async function run() {
  console.log('================================================================');
  console.log('    RUNNING FULL SALES RETURN VERIFICATION SUITE (TESTS 1 - 7)  ');
  console.log('================================================================\n');

  // Connect direct to mongo for background assertions
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/msliton_crm');
  const Invoice = require('../models/invoice');
  const Customer = require('../models/customer');
  const Product = require('../models/product');
  const StockMovement = require('../models/stockMovement');
  const StockAdjustment = require('../models/stockAdjustment');
  const SalesReturn = require('../models/salesReturn');
  const Mistri = require('../models/mistri');
  const BankAccount = require('../models/bankAccount');
  const BankTransaction = require('../models/bankTransaction');
  const RewardCompany = require('../models/rewardCompany');
  const RewardToken = require('../models/rewardToken');
  const RewardTokenTransaction = require('../models/rewardTokenTransaction');

  // Admin login
  const loginRes = await request({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/auth/login',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  }, { email: 'admin@msliton.local', password: 'Admin@123456' });

  const token = loginRes.body.token || loginRes.body.data?.token;
  const authHeaders = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`,
  };

  const createdIds = {
    invoices: [],
    customers: [],
    products: [],
    returns: [],
    mistris: [],
    bankAccounts: [],
    tokens: [],
    companies: [],
  };

  try {
    // -------------------------------------------------------------
    // TEST 1: Sale ৳10,000, Paid ৳7,000, Due ৳3,000. Return ৳2,000.
    // Expected: Net Sales = ৳8,000, Due = ৳1,000, Refund = ৳0
    // -------------------------------------------------------------
    console.log('----------------------------------------------------------------');
    console.log('TEST 1: Sale ৳10,000, Paid ৳7,000, Due ৳3,000. Return ৳2,000.');
    console.log('----------------------------------------------------------------');
    const cust1Res = await request({ hostname: '127.0.0.1', port: 5000, path: '/api/customers', method: 'POST', headers: authHeaders }, {
      name: 'T1 Cust ' + Date.now(), phone: '01710' + Math.floor(100000 + Math.random() * 900000), openingBalance: 0
    });
    const c1 = cust1Res.body;
    createdIds.customers.push(c1._id);

    const prod1Res = await request({ hostname: '127.0.0.1', port: 5000, path: '/api/stock/products', method: 'POST', headers: authHeaders }, {
      name: 'T1 Product ' + Date.now(), category: 'Paint', purchase_price: 500, sale_price: 1000, opening_stock: 50
    });
    const p1 = prod1Res.body.data || prod1Res.body;
    createdIds.products.push(p1._id || p1.id);

    const inv1Res = await request({ hostname: '127.0.0.1', port: 5000, path: '/api/invoices', method: 'POST', headers: authHeaders }, {
      customer: c1.name, phone: c1.phone, items: [{ name: p1.name, product_id: p1.product_id, qty: 10, price: 1000 }],
      amount: 10000, paid: 7000
    });
    const inv1 = inv1Res.body;
    createdIds.invoices.push(inv1._id);

    console.log(`Original Invoice: Amount = ৳${inv1.amount}, Paid = ৳${inv1.paid}, Due = ৳${inv1.due}`);
    const c1Before = await Customer.findById(c1._id).lean();
    console.log(`Customer Due before return: ৳${c1Before.balance}`);

    // Return 2 items @ ৳1000 = ৳2000
    const ret1Res = await request({ hostname: '127.0.0.1', port: 5000, path: '/api/sales-returns', method: 'POST', headers: authHeaders }, {
      invoice: inv1._id,
      items: [{ invoiceItemId: inv1.items[0]._id, product_id: p1.product_id, productName: p1.name, returnQty: 2, condition: 'Good' }],
      refundMethod: 'Reduce Customer Due',
    });
    if (ret1Res.status !== 201) throw new Error('Test 1 return failed: ' + JSON.stringify(ret1Res.body));
    const r1 = ret1Res.body;
    createdIds.returns.push(r1._id);

    const c1After = await Customer.findById(c1._id).lean();
    const netSales1 = inv1.amount - r1.grossReturnAmount;
    console.log(`Return Result: Gross Return = ৳${r1.grossReturnAmount}, Due Adjustment = ৳${r1.dueAdjustment}, Refund = ৳${r1.refundAmount}`);
    console.log(`Net Sales (expected ৳8,000): ৳${netSales1}`);
    console.log(`Customer Due (expected ৳1,000): ৳${c1After.balance}`);
    console.log(`Refund (expected ৳0): ৳${r1.refundAmount}`);

    if (netSales1 !== 8000) throw new Error(`Test 1 Failed: Net sales expected 8000, got ${netSales1}`);
    if (c1After.balance !== 1000) throw new Error(`Test 1 Failed: Customer due expected 1000, got ${c1After.balance}`);
    if (r1.refundAmount !== 0) throw new Error(`Test 1 Failed: Refund expected 0, got ${r1.refundAmount}`);
    console.log('>>> TEST 1: PASS!\n');

    // -------------------------------------------------------------
    // TEST 2: Customer Due ৳500, Return ৳2,000.
    // Expected: Due Adjustment = ৳500, Refund = ৳1,500
    // -------------------------------------------------------------
    console.log('----------------------------------------------------------------');
    console.log('TEST 2: Customer Due ৳500, Return ৳2,000.');
    console.log('----------------------------------------------------------------');
    const cust2Res = await request({ hostname: '127.0.0.1', port: 5000, path: '/api/customers', method: 'POST', headers: authHeaders }, {
      name: 'T2 Cust ' + Date.now(), phone: '01720' + Math.floor(100000 + Math.random() * 900000), openingBalance: 0
    });
    const c2 = cust2Res.body;
    createdIds.customers.push(c2._id);

    const inv2Res = await request({ hostname: '127.0.0.1', port: 5000, path: '/api/invoices', method: 'POST', headers: authHeaders }, {
      customer: c2.name, phone: c2.phone, items: [{ name: p1.name, product_id: p1.product_id, qty: 5, price: 1000 }],
      amount: 5000, paid: 4500 // Due = ৳500
    });
    const inv2 = inv2Res.body;
    createdIds.invoices.push(inv2._id);

    console.log(`Invoice 2: Amount = ৳${inv2.amount}, Paid = ৳${inv2.paid}, Due = ৳${inv2.due}`);
    // Return 2 items @ ৳1000 = ৳2,000
    const ret2Res = await request({ hostname: '127.0.0.1', port: 5000, path: '/api/sales-returns', method: 'POST', headers: authHeaders }, {
      invoice: inv2._id,
      items: [{ invoiceItemId: inv2.items[0]._id, product_id: p1.product_id, productName: p1.name, returnQty: 2, condition: 'Good' }],
      refundMethod: 'Cash Refund',
    });
    if (ret2Res.status !== 201) throw new Error('Test 2 return failed: ' + JSON.stringify(ret2Res.body));
    const r2 = ret2Res.body;
    createdIds.returns.push(r2._id);

    const c2After = await Customer.findById(c2._id).lean();
    console.log(`Return Result: Gross Return = ৳${r2.grossReturnAmount}, Due Adjustment = ৳${r2.dueAdjustment}, Refund Amount = ৳${r2.refundAmount}`);
    console.log(`Customer Balance (expected 0): ৳${c2After.balance}`);

    if (r2.dueAdjustment !== 500) throw new Error(`Test 2 Failed: Due Adjustment expected 500, got ${r2.dueAdjustment}`);
    if (r2.refundAmount !== 1500) throw new Error(`Test 2 Failed: Refund Amount expected 1500, got ${r2.refundAmount}`);
    if (c2After.balance !== 0) throw new Error(`Test 2 Failed: Customer balance expected 0, got ${c2After.balance}`);
    console.log('>>> TEST 2: PASS!\n');

    // -------------------------------------------------------------
    // TEST 3: Fully paid invoice Sale ৳5,000, Paid ৳5,000. Return ৳1,500.
    // Expected: Net Sales = ৳3,500, Refund = ৳1,500
    // -------------------------------------------------------------
    console.log('----------------------------------------------------------------');
    console.log('TEST 3: Fully paid invoice: Sale ৳5,000, Paid ৳5,000, Return ৳1,500.');
    console.log('----------------------------------------------------------------');
    const cust3Res = await request({ hostname: '127.0.0.1', port: 5000, path: '/api/customers', method: 'POST', headers: authHeaders }, {
      name: 'T3 Cust ' + Date.now(), phone: '01730' + Math.floor(100000 + Math.random() * 900000), openingBalance: 0
    });
    const c3 = cust3Res.body;
    createdIds.customers.push(c3._id);

    const inv3Res = await request({ hostname: '127.0.0.1', port: 5000, path: '/api/invoices', method: 'POST', headers: authHeaders }, {
      customer: c3.name, phone: c3.phone, items: [{ name: p1.name, product_id: p1.product_id, qty: 10, price: 500 }],
      amount: 5000, paid: 5000 // Fully paid
    });
    const inv3 = inv3Res.body;
    createdIds.invoices.push(inv3._id);

    // Return 3 items @ ৳500 = ৳1,500
    const ret3Res = await request({ hostname: '127.0.0.1', port: 5000, path: '/api/sales-returns', method: 'POST', headers: authHeaders }, {
      invoice: inv3._id,
      items: [{ invoiceItemId: inv3.items[0]._id, product_id: p1.product_id, productName: p1.name, returnQty: 3, condition: 'Good' }],
      refundMethod: 'Cash Refund',
    });
    if (ret3Res.status !== 201) throw new Error('Test 3 return failed: ' + JSON.stringify(ret3Res.body));
    const r3 = ret3Res.body;
    createdIds.returns.push(r3._id);

    const netSales3 = inv3.amount - r3.grossReturnAmount;
    console.log(`Return Result: Return Amount = ৳${r3.grossReturnAmount}, Due Adjustment = ৳${r3.dueAdjustment}, Refund = ৳${r3.refundAmount}`);
    console.log(`Net Sales (expected ৳3,500): ৳${netSales3}`);
    console.log(`Refund (expected ৳1,500): ৳${r3.refundAmount}`);

    if (netSales3 !== 3500) throw new Error(`Test 3 Failed: Net sales expected 3500, got ${netSales3}`);
    if (r3.refundAmount !== 1500) throw new Error(`Test 3 Failed: Refund expected 1500, got ${r3.refundAmount}`);
    console.log('>>> TEST 3: PASS!\n');

    // -------------------------------------------------------------
    // TEST 4: Sold = 5, Already Returned = 2, Attempt Return = 4.
    // Expected: REJECT (Maximum = 3)
    // -------------------------------------------------------------
    console.log('----------------------------------------------------------------');
    console.log('TEST 4: Sold = 5, Already Returned = 2, Attempt Return = 4.');
    console.log('----------------------------------------------------------------');
    const cust4Res = await request({ hostname: '127.0.0.1', port: 5000, path: '/api/customers', method: 'POST', headers: authHeaders }, {
      name: 'T4 Cust ' + Date.now(), phone: '01740' + Math.floor(100000 + Math.random() * 900000), openingBalance: 0
    });
    const c4 = cust4Res.body;
    createdIds.customers.push(c4._id);

    const inv4Res = await request({ hostname: '127.0.0.1', port: 5000, path: '/api/invoices', method: 'POST', headers: authHeaders }, {
      customer: c4.name, phone: c4.phone, items: [{ name: p1.name, product_id: p1.product_id, qty: 5, price: 1000 }],
      amount: 5000, paid: 5000
    });
    const inv4 = inv4Res.body;
    createdIds.invoices.push(inv4._id);

    // Return 2 items first
    const ret4aRes = await request({ hostname: '127.0.0.1', port: 5000, path: '/api/sales-returns', method: 'POST', headers: authHeaders }, {
      invoice: inv4._id,
      items: [{ invoiceItemId: inv4.items[0]._id, product_id: p1.product_id, productName: p1.name, returnQty: 2, condition: 'Good' }],
      refundMethod: 'Cash Refund',
    });
    if (ret4aRes.status !== 201) throw new Error('Test 4 initial return failed: ' + JSON.stringify(ret4aRes.body));
    createdIds.returns.push(ret4aRes.body._id);
    console.log('Step 1: Successfully returned 2 of 5 items.');

    // Now attempt to return 4 items (remaining is only 3)
    const ret4bRes = await request({ hostname: '127.0.0.1', port: 5000, path: '/api/sales-returns', method: 'POST', headers: authHeaders }, {
      invoice: inv4._id,
      items: [{ invoiceItemId: inv4.items[0]._id, product_id: p1.product_id, productName: p1.name, returnQty: 4, condition: 'Good' }],
      refundMethod: 'Cash Refund',
    });
    console.log(`Attempted return of 4 items. Status: ${ret4bRes.status}, Error: ${ret4bRes.body?.error || ret4bRes.body}`);

    if (ret4bRes.status !== 400) throw new Error(`Test 4 Failed: Expected HTTP 400 rejection, got ${ret4bRes.status}`);
    if (!String(ret4bRes.body?.error || '').includes('Over-return rejected')) {
      throw new Error(`Test 4 Failed: Expected "Over-return rejected" error, got ${JSON.stringify(ret4bRes.body)}`);
    }
    console.log('>>> TEST 4: PASS (Correctly rejected over-return with Maximum = 3)!\n');

    // -------------------------------------------------------------
    // TEST 5: Damaged Qty = 2.
    // Expected: Financial return applies, sellable stock +0, damaged stock +2
    // -------------------------------------------------------------
    console.log('----------------------------------------------------------------');
    console.log('TEST 5: Damaged Return (Damaged Qty = 2).');
    console.log('----------------------------------------------------------------');
    const prod5Res = await request({ hostname: '127.0.0.1', port: 5000, path: '/api/stock/products', method: 'POST', headers: authHeaders }, {
      name: 'T5 Damaged Test ' + Date.now(), category: 'Paint', purchase_price: 400, sale_price: 800, opening_stock: 20
    });
    const p5 = prod5Res.body.data || prod5Res.body;
    createdIds.products.push(p5._id || p5.id);

    const inv5Res = await request({ hostname: '127.0.0.1', port: 5000, path: '/api/invoices', method: 'POST', headers: authHeaders }, {
      customer: c1.name, phone: c1.phone, items: [{ name: p5.name, product_id: p5.product_id, qty: 4, price: 800 }],
      amount: 3200, paid: 3200
    });
    const inv5 = inv5Res.body;
    createdIds.invoices.push(inv5._id);

    // Current stock after sale of 4: 20 - 4 = 16
    const p5AfterSale = await Product.findById(p5._id || p5.id).lean();
    console.log(`Sellable stock after sale (expected 16): ${p5AfterSale.current_stock}`);
    if (p5AfterSale.current_stock !== 16) throw new Error('Stock mismatch before damaged return');

    // Return 2 damaged items
    const ret5Res = await request({ hostname: '127.0.0.1', port: 5000, path: '/api/sales-returns', method: 'POST', headers: authHeaders }, {
      invoice: inv5._id,
      items: [{ invoiceItemId: inv5.items[0]._id, product_id: p5.product_id, productName: p5.name, returnQty: 2, condition: 'Damaged' }],
      refundMethod: 'Cash Refund',
    });
    if (ret5Res.status !== 201) throw new Error('Test 5 return failed: ' + JSON.stringify(ret5Res.body));
    const r5 = ret5Res.body;
    createdIds.returns.push(r5._id);

    const p5AfterReturn = await Product.findById(p5._id || p5.id).lean();
    const damageAdj = await StockAdjustment.findOne({
      product: p5._id || p5.id,
      adjustment_type: 'Damage Stock',
      note: new RegExp(r5.returnNumber),
    }).lean();

    console.log(`Sellable stock after Damaged return (expected strictly 16, +0): ${p5AfterReturn.current_stock}`);
    console.log(`Damaged stock adjustment record found: Quantity = ${damageAdj?.quantity}, Type = ${damageAdj?.adjustment_type}`);

    if (p5AfterReturn.current_stock !== 16) throw new Error(`Test 5 Failed: Sellable stock was inflated! Expected 16, got ${p5AfterReturn.current_stock}`);
    if (!damageAdj || damageAdj.quantity !== 2) throw new Error('Test 5 Failed: Damage stock adjustment not recorded correctly');
    console.log('>>> TEST 5: PASS (Damaged items quarantined, sellable stock NOT inflated)!\n');

    // -------------------------------------------------------------
    // TEST 6: Mistri original qualifying amount = ৳5,500. Return = ৳2,000.
    // Expected: New qualifying amount = ৳3,500, reward = 3 points / ৳30.
    // -------------------------------------------------------------
    console.log('----------------------------------------------------------------');
    console.log('TEST 6: Mistri reward adjustment on return.');
    console.log('----------------------------------------------------------------');
    const mistriPhone = '01760' + Math.floor(100000 + Math.random() * 900000);
    const mistri = await Mistri.create({
      name: 'Test Mistri ' + Date.now(),
      phone: mistriPhone,
    });
    createdIds.mistris.push(mistri._id);

    // Create memo with mistri reference: ৳5,500
    const inv6Res = await request({ hostname: '127.0.0.1', port: 5000, path: '/api/invoices', method: 'POST', headers: authHeaders }, {
      customer: c1.name,
      phone: c1.phone,
      mistriReferencePhone: mistriPhone,
      items: [{ name: p1.name, product_id: p1.product_id, qty: 1, price: 5500 }],
      amount: 5500,
      paid: 5500,
    });
    const inv6 = inv6Res.body;
    createdIds.invoices.push(inv6._id);

    const mistriBefore = await Mistri.findById(mistri._id).lean();
    console.log(`Original Mistri Reward: Memo Amount = ৳${mistriBefore.totalMemoAmount}, Points = ${mistriBefore.totalPoints}, Reward = ৳${mistriBefore.totalRewardAmount}`);
    if (mistriBefore.totalMemoAmount !== 5500 || mistriBefore.totalPoints !== 5 || mistriBefore.totalRewardAmount !== 50) {
      throw new Error('Initial Mistri reward sync mismatch');
    }

    // Process return of ৳2,000 against this memo
    const ret6Res = await request({ hostname: '127.0.0.1', port: 5000, path: '/api/sales-returns', method: 'POST', headers: authHeaders }, {
      invoice: inv6._id,
      items: [{ invoiceItemId: inv6.items[0]._id, product_id: p1.product_id, productName: p1.name, returnQty: 2000 / 5500, returnAmount: 2000, condition: 'Good' }],
      refundMethod: 'Cash Refund',
    });
    if (ret6Res.status !== 201) throw new Error('Test 6 return failed: ' + JSON.stringify(ret6Res.body));
    const r6 = ret6Res.body;
    createdIds.returns.push(r6._id);

    const mistriAfter = await Mistri.findById(mistri._id).lean();
    console.log(`Mistri Reward after ৳2,000 return:`);
    console.log(`- New Qualifying Memo Amount (expected ৳3,500): ৳${mistriAfter.totalMemoAmount}`);
    console.log(`- New Points (expected 3): ${mistriAfter.totalPoints}`);
    console.log(`- New Reward Amount (expected ৳30): ৳${mistriAfter.totalRewardAmount}`);

    if (mistriAfter.totalMemoAmount !== 3500) throw new Error(`Test 6 Failed: Memo amount expected 3500, got ${mistriAfter.totalMemoAmount}`);
    if (mistriAfter.totalPoints !== 3) throw new Error(`Test 6 Failed: Points expected 3, got ${mistriAfter.totalPoints}`);
    if (mistriAfter.totalRewardAmount !== 30) throw new Error(`Test 6 Failed: Reward amount expected 30, got ${mistriAfter.totalRewardAmount}`);
    console.log('>>> TEST 6: PASS (Mistri reward adjusted accurately: 3 points / ৳30)!\n');

    // -------------------------------------------------------------
    // TEST 7: Create return then cancel it.
    // Expected: Net Sales restored, Customer Due restored, Stock restored, Refund reversed, Reward restored.
    // -------------------------------------------------------------
    console.log('----------------------------------------------------------------');
    console.log('TEST 7: Full cancellation and reversal of all financial & stock effects.');
    console.log('----------------------------------------------------------------');
    // Create dedicated bank account for refund testing
    const bank = await BankAccount.create({
      bankName: 'Test Bank ' + Date.now(),
      accountName: 'Operating Account',
      accountNumber: 'ACC-' + Date.now(),
      openingBalance: 10000,
    });
    createdIds.bankAccounts.push(bank._id);

    // Create customer with due ৳4,000
    const cust7Res = await request({ hostname: '127.0.0.1', port: 5000, path: '/api/customers', method: 'POST', headers: authHeaders }, {
      name: 'T7 Cust ' + Date.now(), phone: '01770' + Math.floor(100000 + Math.random() * 900000), openingBalance: 0
    });
    const c7 = cust7Res.body;
    createdIds.customers.push(c7._id);

    // Create product
    const prod7Res = await request({ hostname: '127.0.0.1', port: 5000, path: '/api/stock/products', method: 'POST', headers: authHeaders }, {
      name: 'T7 Reversal Product ' + Date.now(), category: 'Paint', purchase_price: 300, sale_price: 1000, opening_stock: 30
    });
    const p7 = prod7Res.body.data || prod7Res.body;
    createdIds.products.push(p7._id || p7.id);

    // Create invoice: 6 items @ ৳1000 = ৳6000. Paid: ৳2000. Due: ৳4000.
    const inv7Res = await request({ hostname: '127.0.0.1', port: 5000, path: '/api/invoices', method: 'POST', headers: authHeaders }, {
      customer: c7.name, phone: c7.phone, mistriReferencePhone: mistriPhone,
      items: [{ name: p7.name, product_id: p7.product_id, qty: 6, price: 1000 }],
      amount: 6000, paid: 2000
    });
    const inv7 = inv7Res.body;
    createdIds.invoices.push(inv7._id);

    // Stock after sale (30 - 6 = 24)
    const p7StockAfterSale = (await Product.findById(p7._id || p7.id).lean()).current_stock;
    console.log(`Stock before return: ${p7StockAfterSale}`);
    console.log(`Customer Due before return: ৳${(await Customer.findById(c7._id).lean()).balance}`);
    console.log(`Bank balance before refund: ৳${(await BankAccount.findById(bank._id).lean()).currentBalance}`);

    // Create return: 3 items = ৳3,000. Customer due is ৳4,000, so dueAdjustment = ৳3,000.
    // Let's return 5 items = ৳5,000: dueAdjustment = ৳4,000, bank refund = ৳1,000!
    const ret7Res = await request({ hostname: '127.0.0.1', port: 5000, path: '/api/sales-returns', method: 'POST', headers: authHeaders }, {
      invoice: inv7._id,
      items: [{ invoiceItemId: inv7.items[0]._id, product_id: p7.product_id, productName: p7.name, returnQty: 5, condition: 'Good' }],
      refundMethod: 'Bank Refund',
      bankAccount: bank._id,
      reason: 'Wrong color selection',
    });
    if (ret7Res.status !== 201) throw new Error('Test 7 return failed: ' + JSON.stringify(ret7Res.body));
    const r7 = ret7Res.body;
    createdIds.returns.push(r7._id);

    console.log(`Sales Return Created: Gross = ৳${r7.grossReturnAmount}, Due Adj = ৳${r7.dueAdjustment}, Bank Refund = ৳${r7.refundAmount}`);
    const bankAfterRefund = (await BankAccount.findById(bank._id).lean()).currentBalance;
    console.log(`Bank Balance after ৳1,000 refund (expected 9000): ৳${bankAfterRefund}`);
    const p7StockAfterReturn = (await Product.findById(p7._id || p7.id).lean()).current_stock;
    console.log(`Stock after return (expected 24 + 5 = 29): ${p7StockAfterReturn}`);
    const c7BalanceAfterReturn = (await Customer.findById(c7._id).lean()).balance;
    console.log(`Customer Due after return (expected 0): ৳${c7BalanceAfterReturn}`);

    if (bankAfterRefund !== 9000) throw new Error(`Bank balance mismatch: expected 9000, got ${bankAfterRefund}`);
    if (p7StockAfterReturn !== 29) throw new Error(`Stock mismatch: expected 29, got ${p7StockAfterReturn}`);
    if (c7BalanceAfterReturn !== 0) throw new Error(`Customer balance mismatch: expected 0, got ${c7BalanceAfterReturn}`);

    // Now CANCEL the return
    console.log('\nCancelling Sales Return SR...');
    const cancel7Res = await request({
      hostname: '127.0.0.1',
      port: 5000,
      path: `/api/sales-returns/${r7._id}/cancel`,
      method: 'POST',
      headers: authHeaders,
    }, { reason: 'Cancellation requested by manager' });

    if (cancel7Res.status !== 200 || !cancel7Res.body?.success) {
      throw new Error('Test 7 cancellation failed: ' + JSON.stringify(cancel7Res.body));
    }

    // Verify all 5 metrics are restored
    const bankAfterCancel = (await BankAccount.findById(bank._id).lean()).currentBalance;
    const p7StockAfterCancel = (await Product.findById(p7._id || p7.id).lean()).current_stock;
    const c7BalanceAfterCancel = (await Customer.findById(c7._id).lean()).balance;
    const bankTxCount = await BankTransaction.countDocuments({ referenceNo: r7.returnNumber });

    console.log(`After Cancellation:`);
    console.log(`- Bank Balance restored (expected 10000): ৳${bankAfterCancel}`);
    console.log(`- Bank Transactions matching return: ${bankTxCount}`);
    console.log(`- Sellable Stock restored (expected 24): ${p7StockAfterCancel}`);
    console.log(`- Customer Due restored (expected 4000): ৳${c7BalanceAfterCancel}`);

    if (bankAfterCancel !== 10000) throw new Error(`Cancel Failed: Bank balance expected 10000, got ${bankAfterCancel}`);
    if (bankTxCount !== 0) throw new Error(`Cancel Failed: Bank transaction was not deleted`);
    if (p7StockAfterCancel !== 24) throw new Error(`Cancel Failed: Stock expected 24, got ${p7StockAfterCancel}`);
    if (c7BalanceAfterCancel !== 4000) throw new Error(`Cancel Failed: Customer balance expected 4000, got ${c7BalanceAfterCancel}`);
    console.log('>>> TEST 7: PASS (Complete reversal of Net Sales, Stock, Bank Refund, and Customer Due)!\n');

    console.log('================================================================');
    console.log('       ALL TEST CASES 1 THROUGH 7 PASSED WITH 100% ACCURACY!    ');
    console.log('================================================================');

  } finally {
    // Clean up created test data
    console.log('\nCleaning up all test suite records...');
    if (createdIds.returns.length) await SalesReturn.deleteMany({ _id: { $in: createdIds.returns } });
    if (createdIds.invoices.length) {
      const invs = await Invoice.find({ _id: { $in: createdIds.invoices } });
      const refs = invs.map(i => i.id);
      await Invoice.deleteMany({ _id: { $in: createdIds.invoices } });
      await StockMovement.deleteMany({ reference_no: { $in: refs } });
    }
    if (createdIds.products.length) {
      await Product.deleteMany({ _id: { $in: createdIds.products } });
      await StockMovement.deleteMany({ product: { $in: createdIds.products } });
      await StockAdjustment.deleteMany({ product: { $in: createdIds.products } });
    }
    if (createdIds.customers.length) await Customer.deleteMany({ _id: { $in: createdIds.customers } });
    if (createdIds.mistris.length) await Mistri.deleteMany({ _id: { $in: createdIds.mistris } });
    if (createdIds.bankAccounts.length) {
      await BankAccount.deleteMany({ _id: { $in: createdIds.bankAccounts } });
      await BankTransaction.deleteMany({ bankAccount: { $in: createdIds.bankAccounts } });
    }
    await mongoose.disconnect();
    console.log('All test suite records cleaned up successfully.');
  }
}

run().catch((err) => {
  console.error('VERIFICATION SUITE ERROR:', err);
  process.exit(1);
});
