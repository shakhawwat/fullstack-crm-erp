const http = require('http');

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
  console.log('=== TEST SALES RETURN BACKEND ===\n');

  // 1. Admin login
  console.log('1. Logging in as Admin...');
  const loginRes = await request({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/auth/login',
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  }, { email: 'admin@msliton.local', password: 'Admin@123456' });

  const token = loginRes.body.token || loginRes.body.data?.token;
  if (loginRes.status !== 200 || !token) {
    throw new Error('Admin login failed: ' + JSON.stringify(loginRes.body));
  }
  console.log('Admin login successful.\n');

  const authHeaders = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`,
  };

  // 2. Test GET /api/sales-returns/summary
  console.log('2. Testing GET /api/sales-returns/summary...');
  const summaryRes = await request({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/sales-returns/summary',
    method: 'GET',
    headers: authHeaders,
  });
  if (summaryRes.status !== 200 || !summaryRes.body?.success) {
    throw new Error('Summary endpoint failed: ' + JSON.stringify(summaryRes.body));
  }
  console.log('Summary endpoint passed:', summaryRes.body.data);

  // 3. Create test customer
  console.log('\n3. Creating test customer...');
  const custRes = await request({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/customers',
    method: 'POST',
    headers: authHeaders,
  }, {
    name: 'Test Return Customer ' + Date.now(),
    phone: '01700' + Math.floor(100000 + Math.random() * 900000),
    openingBalance: 0,
    address: 'Gaibandha Test',
  });
  if (custRes.status !== 201) throw new Error('Customer creation failed: ' + JSON.stringify(custRes.body));
  const customer = custRes.body;
  console.log('Customer created:', customer.name, 'Phone:', customer.phone);

  // 4. Create test product
  console.log('\n4. Creating test product...');
  const prodRes = await request({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/stock/products',
    method: 'POST',
    headers: authHeaders,
  }, {
    name: 'Test Return Product ' + Date.now(),
    category: 'Paint',
    purchase_price: 600,
    sale_price: 1000,
    opening_stock: 50,
  });
  if (prodRes.status !== 201 && prodRes.status !== 200) throw new Error('Product creation failed: ' + JSON.stringify(prodRes.body));
  const product = prodRes.body.data || prodRes.body;
  console.log('Product created:', product.name, 'Stock:', product.current_stock);

  // 5. Create test invoice: 5 items @ ৳1000 = ৳5000. Paid: ৳3000. Due: ৳2000.
  console.log('\n5. Creating test invoice...');
  const invRes = await request({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/invoices',
    method: 'POST',
    headers: authHeaders,
  }, {
    customer: customer.name,
    phone: customer.phone,
    address: customer.address,
    items: [{
      name: product.name,
      product_id: product.product_id,
      qty: 5,
      price: 1000,
    }],
    amount: 5000,
    paid: 3000,
  });
  if (invRes.status !== 201) throw new Error('Invoice creation failed: ' + JSON.stringify(invRes.body));
  const invoice = invRes.body;
  console.log('Invoice created:', invoice.id, 'Amount:', invoice.amount, 'Paid:', invoice.paid, 'Due:', invoice.due);

  // Check product stock after sale
  const prodAfterSale = await request({
    hostname: '127.0.0.1',
    port: 5000,
    path: `/api/stock/products/${product._id || product.id}`,
    method: 'GET',
    headers: authHeaders,
  });
  const stockAfterSale = (prodAfterSale.body.data || prodAfterSale.body).current_stock;
  console.log('Product stock after sale (expected 45):', stockAfterSale);
  if (stockAfterSale !== 45) throw new Error(`Stock mismatch: expected 45, got ${stockAfterSale}`);

  // 6. Test GET /api/invoices/:id/returnable-items
  console.log('\n6. Checking returnable items API...');
  const returnableRes = await request({
    hostname: '127.0.0.1',
    port: 5000,
    path: `/api/invoices/${invoice._id || invoice.id}/returnable-items`,
    method: 'GET',
    headers: authHeaders,
  });
  if (returnableRes.status !== 200 || !returnableRes.body?.success) {
    throw new Error('Returnable items endpoint failed: ' + JSON.stringify(returnableRes.body));
  }
  const retData = returnableRes.body.data;
  console.log('Returnable items count:', retData.items.length);
  const retItem = retData.items[0];
  console.log(`Item: ${retItem.productName}, Sold: ${retItem.soldQty}, Already Returned: ${retItem.alreadyReturnedQty}, Remaining: ${retItem.remainingReturnableQty}`);
  if (retItem.remainingReturnableQty !== 5) throw new Error('Expected remainingReturnableQty 5, got ' + retItem.remainingReturnableQty);

  // 7. Test Over-Return Rejection
  console.log('\n7. Testing over-return rejection (attempting return of 6 items when only 5 sold)...');
  const overReturnRes = await request({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/sales-returns',
    method: 'POST',
    headers: authHeaders,
  }, {
    invoice: invoice._id,
    items: [{
      invoiceItemId: retItem.invoiceItemId,
      product_id: product.product_id,
      productName: product.name,
      returnQty: 6,
      condition: 'Good',
    }],
    reason: 'Test over return',
  });
  console.log('Over-return response status (expected 400):', overReturnRes.status);
  console.log('Over-return error message:', overReturnRes.body?.error || overReturnRes.body);
  if (overReturnRes.status !== 400) throw new Error('Over-return was not rejected with HTTP 400!');
  console.log('PASS: Over-return correctly rejected!');

  // 8. Process Valid Return: returnQty = 2 @ ৳1000 = ৳2000.
  console.log('\n8. Processing valid return (returnQty = 2)...');
  const validReturnRes = await request({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/sales-returns',
    method: 'POST',
    headers: authHeaders,
  }, {
    invoice: invoice._id,
    items: [{
      invoiceItemId: retItem.invoiceItemId,
      product_id: product.product_id,
      productName: product.name,
      returnQty: 2,
      condition: 'Good',
    }],
    reason: 'Customer returned 2 buckets',
  });
  if (validReturnRes.status !== 201) throw new Error('Valid return creation failed: ' + JSON.stringify(validReturnRes.body));
  const returnDoc = validReturnRes.body;
  console.log('Sales Return created successfully:');
  console.log(`- Return Number: ${returnDoc.returnNumber}`);
  console.log(`- Gross Return Amount: ৳${returnDoc.grossReturnAmount}`);
  console.log(`- Due Adjustment: ৳${returnDoc.dueAdjustment}`);
  console.log(`- Refund Amount: ৳${returnDoc.refundAmount}`);
  console.log(`- Refund Method: ${returnDoc.refundMethod}`);

  // Verify stock restored by 2 (45 -> 47)
  const prodAfterReturn = await request({
    hostname: '127.0.0.1',
    port: 5000,
    path: `/api/stock/products/${product._id || product.id}`,
    method: 'GET',
    headers: authHeaders,
  });
  const stockAfterReturn = (prodAfterReturn.body.data || prodAfterReturn.body).current_stock;
  console.log('\nStock after return (expected 47):', stockAfterReturn);
  if (stockAfterReturn !== 47) throw new Error(`Stock mismatch: expected 47, got ${stockAfterReturn}`);
  console.log('PASS: Stock restored exactly by 2 units.');

  // Verify customer due adjusted (from ৳2000 to ৳0)
  const custAfterReturn = await request({
    hostname: '127.0.0.1',
    port: 5000,
    path: `/api/customers/${customer._id || customer.id}`,
    method: 'GET',
    headers: authHeaders,
  });
  const dueAfterReturn = custAfterReturn.body.balance;
  console.log('Customer balance after return (expected 0):', dueAfterReturn);
  if (dueAfterReturn !== 0) throw new Error(`Customer due mismatch: expected 0, got ${dueAfterReturn}`);
  console.log('PASS: Customer balance updated from ৳2000 to ৳0.');

  // 9. Re-check returnable items API (remaining should now be 3)
  console.log('\n9. Re-checking returnable items after first return...');
  const returnableRes2 = await request({
    hostname: '127.0.0.1',
    port: 5000,
    path: `/api/invoices/${invoice._id || invoice.id}/returnable-items`,
    method: 'GET',
    headers: authHeaders,
  });
  const retItem2 = returnableRes2.body.data.items[0];
  console.log(`Item: ${retItem2.productName}, Sold: ${retItem2.soldQty}, Already Returned: ${retItem2.alreadyReturnedQty}, Remaining: ${retItem2.remainingReturnableQty}`);
  if (retItem2.alreadyReturnedQty !== 2 || retItem2.remainingReturnableQty !== 3) {
    throw new Error('Expected alreadyReturned: 2, remaining: 3!');
  }
  console.log('PASS: Returnable items tracking is 100% accurate.');

  // 10. Attempt second over-return (attempt return of 4 when remaining is 3)
  console.log('\n10. Testing second over-return rejection (attempting return of 4 when remaining is 3)...');
  const overReturnRes2 = await request({
    hostname: '127.0.0.1',
    port: 5000,
    path: '/api/sales-returns',
    method: 'POST',
    headers: authHeaders,
  }, {
    invoice: invoice._id,
    items: [{
      invoiceItemId: retItem.invoiceItemId,
      product_id: product.product_id,
      productName: product.name,
      returnQty: 4,
      condition: 'Good',
    }],
    reason: 'Test second over return',
  });
  console.log('Second over-return response status (expected 400):', overReturnRes2.status);
  console.log('Second over-return error message:', overReturnRes2.body?.error || overReturnRes2.body);
  if (overReturnRes2.status !== 400) throw new Error('Second over-return was not rejected with HTTP 400!');
  console.log('PASS: Cumulative over-return protection verified.');

  // 11. Test Cancel Sales Return
  console.log('\n11. Testing cancel sales return...');
  const cancelRes = await request({
    hostname: '127.0.0.1',
    port: 5000,
    path: `/api/sales-returns/${returnDoc._id || returnDoc.id}/cancel`,
    method: 'POST',
    headers: authHeaders,
  }, {
    reason: 'Customer cancelled return request',
  });
  if (cancelRes.status !== 200 || !cancelRes.body?.success) {
    throw new Error('Cancel return failed: ' + JSON.stringify(cancelRes.body));
  }
  console.log('Return cancelled successfully. Status:', cancelRes.body.data.status);

  // Verify stock reversed back from 47 to 45
  const prodAfterCancel = await request({
    hostname: '127.0.0.1',
    port: 5000,
    path: `/api/stock/products/${product._id || product.id}`,
    method: 'GET',
    headers: authHeaders,
  });
  const stockAfterCancel = (prodAfterCancel.body.data || prodAfterCancel.body).current_stock;
  console.log('Stock after cancel return (expected 45):', stockAfterCancel);
  if (stockAfterCancel !== 45) throw new Error(`Stock mismatch after cancel: expected 45, got ${stockAfterCancel}`);
  console.log('PASS: Stock effect reversed cleanly.');

  // Verify customer due restored back to ৳2000
  const custAfterCancel = await request({
    hostname: '127.0.0.1',
    port: 5000,
    path: `/api/customers/${customer._id || customer.id}`,
    method: 'GET',
    headers: authHeaders,
  });
  const dueAfterCancel = custAfterCancel.body.balance;
  console.log('Customer balance after cancel return (expected 2000):', dueAfterCancel);
  if (dueAfterCancel !== 2000) throw new Error(`Customer due mismatch after cancel: expected 2000, got ${dueAfterCancel}`);
  console.log('PASS: Customer balance restored cleanly.');

  // 12. Cleanup test data
  console.log('\n12. Cleaning up test data...');
  const mongoose = require('mongoose');
  const InvoiceModel = require('../models/invoice');
  const CustomerModel = require('../models/customer');
  const ProductModel = require('../models/product');
  const StockMovementModel = require('../models/stockMovement');
  const SalesReturnModel = require('../models/salesReturn');

  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/msliton_crm');
  await SalesReturnModel.deleteMany({ _id: returnDoc._id });
  await InvoiceModel.deleteMany({ _id: invoice._id });
  await ProductModel.deleteMany({ _id: product._id });
  await CustomerModel.deleteMany({ _id: customer._id });
  await StockMovementModel.deleteMany({ reference_no: { $in: [invoice.id, returnDoc.returnNumber] } });
  await mongoose.disconnect();
  console.log('Test records cleaned up.');

  console.log('\n=== ALL PROMPT 2 BACKEND & OVER-RETURN TESTS PASSED SUCCESSFULLY ===');
}

run().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
