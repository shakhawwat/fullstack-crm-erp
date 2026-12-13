const express = require('express');
const Invoice = require('../models/invoice');
const Purchase = require('../models/purchase');
const Expense = require('../models/expense');
const Customer = require('../models/customer');
const Supplier = require('../models/supplier');
const Product = require('../models/product');
const StockMovement = require('../models/stockMovement');
const SalesReturn = require('../models/salesReturn');
const asyncHandler = require('../utils/asyncHandler');
const { requirePermission } = require('../middleware/auth');
const { pagination, wantsPagination } = require('../utils/pagination');

const router = express.Router();
const reportPermissionMap = {
  '/loans': 'reports.loans.view',
  '/sales': 'reports.sales.view',
  '/sales-returns': 'reports.sales.view',
  '/purchases': 'reports.purchase.view',
  '/expenses': 'reports.expense.view',
  '/profit-loss': 'reports.profit_loss.view',
  '/customer-due': 'reports.customer_due.view',
  '/supplier-due': 'reports.supplier_due.view',
  '/stock': 'reports.stock.view',
  '/payments': 'reports.payment.view',
  '/daily-summary': 'reports.daily_summary.view',
};

router.use((req, res, next) => {
  const key = reportPermissionMap[req.path] || 'reports.view';
  return requirePermission(key)(req, res, next);
});

// Paginate report rows only when the client asks for page/limit. Existing
// print/export requests without those parameters still receive every row.
router.use((req, res, next) => {
  if (req.path === '/loans' || !wantsPagination(req)) return next();
  const originalJson = res.json.bind(res);
  res.json = (payload) => {
    if (payload?.success && Array.isArray(payload.rows)) {
      const { page, limit, skip } = pagination(req, { defaultLimit: 20, maxLimit: 100 });
      const total = payload.rows.length;
      payload = {
        ...payload,
        rows: payload.rows.slice(skip, skip + limit),
        page,
        limit,
        total,
        hasMore: skip + limit < total,
      };
    }
    return originalJson(payload);
  };
  return next();
});

router.get('/loans', asyncHandler(async (req,res) => {
  const Loan = require('../models/loan'), service = require('../utils/loanService');
  const {page,limit,skip} = pagination(req);
  const pages = wantsPagination(req) ? [{ $skip:skip },{ $limit:limit+1 }] : [];
  const [result,metrics] = await Promise.all([Loan.aggregate([...service.pipeline(req.query),{ $sort:{ startDate:-1,_id:-1 } },{ $facet:{ rows:pages, count:[{ $count:'total' }] } }]),service.summary(req.query)]);
  const rows=result[0].rows.map(row=>({...row,startDate:new Date(+new Date(row.startDate)+21600000).toISOString().slice(0,10),maturityDate:new Date(+new Date(row.maturityDate)+21600000).toISOString().slice(0,10)}));
  const labels={principalGiven:'Principal Given',principalTaken:'Principal Taken',interestReceivable:'Interest Receivable',interestPayable:'Interest Payable',totalReceived:'Total Received',totalPaid:'Total Paid',outstandingReceivable:'Outstanding Receivable',outstandingPayable:'Outstanding Payable',overdueAmount:'Overdue Amount'};
  res.json({success:true,title:'Loan Report',columns:['loanNumber','partyName','loanType','principalAmount','interestAmount','totalPayable','paidAmount','outstandingAmount','startDate','maturityDate','status'],rows:wantsPagination(req)?rows.slice(0,limit):rows,summary:Object.entries(labels).map(([k,v])=>[v,metrics[k]||0]),page,limit,total:result[0].count[0]?.total||0,hasMore:wantsPagination(req)&&rows.length>limit,filters:req.query});
}));

const n = value => Number(value || 0) || 0;
function parseQty(qty) {
  if (typeof qty === 'number') return qty;
  const match = String(qty || '').match(/-?[\d.]+/);
  return match ? Number(match[0]) || 0 : 0;
}
function isoDate(value) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10);
}
function invoiceDateInRange(value,start,end){const time=+new Date(value);return Number.isFinite(time)&&(!start||time>=+require('../utils/invoiceService').date(start))&&(!end||time<+require('../utils/invoiceService').date(end)+86400000);}
function recordDate(record) { return new Date(record?.date || record?.createdAt || 0); }
function inDateRange(value, start, end) {
  const date = value ? new Date(value) : new Date(0);
  if (Number.isNaN(date.getTime())) return false;
  if (start && date < new Date(`${start}T00:00:00`)) return false;
  if (end && date > new Date(`${end}T23:59:59.999`)) return false;
  return true;
}
function statusOf(amount, paid, due) {
  if (n(due) <= 0) return 'Paid';
  if (n(paid) <= 0) return 'Unpaid';
  return 'Partial';
}
function matchStatus(status, amount, paid, due) {
  const requested = String(status || '').toLowerCase();
  if (!requested) return true;
  const actual = statusOf(amount, paid, due).toLowerCase();
  if (requested === 'due only') return n(due) > 0;
  if (requested === 'paid only') return n(due) <= 0;
  if (requested === 'partial due') return n(due) > 0 && n(paid) > 0;
  return actual === requested;
}
function okSearch(row, search) {
  if (!search) return true;
  return Object.values(row).join(' ').toLowerCase().includes(String(search).toLowerCase());
}
function sum(rows, key) { return rows.reduce((total, row) => total + n(row[key]), 0); }
function response(title, columns, rows, summary, extra = {}) {
  return { success: true, title, columns, rows, summary, totals: extra.totals || {}, filters: extra.filters || {}, generatedAt: new Date() };
}
function normalizedName(value) { return String(value || '').trim().toLowerCase(); }
function groupedOutstanding(records, nameField) {
  const grouped = new Map();
  records.forEach((record) => {
    const key = normalizedName(record?.[nameField]) || `unknown:${String(record?._id || '')}`;
    grouped.set(key, n(grouped.get(key)) + n(record.amount) - n(record.paid));
  });
  return Array.from(grouped.values()).reduce((total, value) => total + Math.max(0, value), 0);
}
function allocateRecordTotals(rows, recordKey, fields) {
  const seen = new Set();
  return rows.map((row) => {
    const record = String(row[recordKey] || '');
    const first = !seen.has(record);
    seen.add(record);
    const output = { ...row };
    fields.forEach((field) => {
      output[field] = first ? n(row[`_${field}`]) : 0;
      delete output[`_${field}`];
    });
    delete output._record;
    return output;
  });
}
async function baseData() {
  const [invoices, purchases, expenses, customers, suppliers, salesReturns] = await Promise.all([
    Invoice.find().lean(),
    Purchase.find().lean(),
    Expense.find().lean(),
    Customer.find().lean(),
    Supplier.find().lean(),
    SalesReturn.find().lean(),
  ]);
  return { invoices, purchases, expenses, customers, suppliers, salesReturns };
}
function filterInvoices(invoices, query, customers) {
  let customerName = '';
  if (query.customer_id) {
    const customer = customers.find(row => String(row._id) === String(query.customer_id));
    customerName = customer?.name || '__not_found__';
  }
  return invoices.filter(invoice => (
    invoiceDateInRange(invoice.date || invoice.createdAt, query.start_date, query.end_date)
    && (!customerName || normalizedName(invoice.customer) === normalizedName(customerName))
    && matchStatus(query.status, invoice.amount, invoice.paid, Math.max(0, n(invoice.amount) - n(invoice.paid)))
  ));
}
function filterPurchases(purchases, query, suppliers) {
  let supplierName = '';
  if (query.supplier_id) {
    const supplier = suppliers.find(row => String(row._id) === String(query.supplier_id));
    supplierName = supplier?.name || '__not_found__';
  }
  return purchases.filter(purchase => (
    inDateRange(purchase.date || purchase.createdAt, query.start_date, query.end_date)
    && (!supplierName || normalizedName(purchase.supplier) === normalizedName(supplierName))
    && matchStatus(query.status, purchase.amount, purchase.paid, Math.max(0, n(purchase.amount) - n(purchase.paid)))
  ));
}
function openingAtStart(openingBalance, records, startDate) {
  if (!startDate) return n(openingBalance);
  const start = new Date(`${startDate}T00:00:00`);
  const priorNet = records
    .filter(record => recordDate(record) < start)
    .reduce((total, record) => total + n(record.amount) - n(record.paid), 0);
  return n(openingBalance) + priorNet;
}

router.get('/options', asyncHandler(async (req, res) => {
  const [customers, suppliers, expenseCategories] = await Promise.all([
    Customer.find().select('_id name').sort({ name: 1 }).lean(),
    Supplier.find().select('_id name').sort({ name: 1 }).lean(),
    Expense.distinct('category'),
  ]);
  res.json({
    success: true,
    data: {
      customers,
      suppliers,
      expense_categories: expenseCategories.filter(Boolean).sort(),
    },
  });
}));

router.get('/sales', asyncHandler(async (req, res) => {
  const query=req.query,{invoices,customers,salesReturns}=await baseData();
  const dhakaRange=(value)=>{const time=+new Date(value);return (!query.start_date||time>=+require('../utils/invoiceService').date(query.start_date))&&(!query.end_date||time<+require('../utils/invoiceService').date(query.end_date)+86400000);};
  let customerName=query.customer_id?customers.find(c=>String(c._id)===query.customer_id)?.name||'__not_found__':null;
  let selected=invoices.filter(i=>dhakaRange(i.date||i.createdAt)&&(!customerName||i.customer===customerName)&&matchStatus(query.status,i.total_payable,i.paid,i.due));
  const search=query.product_id||query.search||query.filter_type;
  if(search)selected=selected.filter(i=>okSearch({invoice:i.id,customer:i.customer,phone:i.phone,mistri:i.mistriReferenceName,products:(i.items||[]).map(it=>[it.name,it.product_id,it.barcode].join(' ')).join(' ')},search));
  let rows=[];for(const invoice of selected){const record=String(invoice._id),items=invoice.items.length?invoice.items:[{name:'Due collection',qty:0,price:0}];const subtotal=items.reduce((a,it)=>a+parseQty(it.qty)*n(it.price),0);
    items.forEach((it,index)=>rows.push({_record:record,date:new Date(+new Date(invoice.date)+21600000).toISOString().slice(0,10),invoice:invoice.id,customer:invoice.customer,product:it.name,qty:it.qty,price:n(it.price),total:subtotal>0?(parseQty(it.qty)*n(it.price)/subtotal)*n(invoice.amount):0,_discount:invoice.discount,_received:invoice.paid,_due:invoice.due,status:statusOf(invoice.total_payable,invoice.paid,invoice.due)}));}
  rows=allocateRecordTotals(rows,'_record',['discount','received','due']);
  const matchingReturns=salesReturns.filter(r=>r.status==='Completed'&&dhakaRange(r.returnDate||r.createdAt)&&(!customerName||r.customer===customerName)&&(!search||okSearch({invoice:r.invoiceDisplayId,customer:r.customer,products:r.items.map(it=>it.productName).join(' ')},search)));
  const grossSales=selected.reduce((a,i)=>a+n(i.amount),0),salesReturnAmount=matchingReturns.reduce((a,r)=>a+n(r.grossReturnAmount),0),netSales=grossSales-salesReturnAmount;
  const totals={grossSales,salesReturns:salesReturnAmount,netSales,totalDiscount:sum(selected,'discount'),totalReceived:sum(selected,'paid'),totalDue:groupedOutstanding(selected,'customer')};
  res.json(response('Sales Report',['date','invoice','customer','product','qty','price','total','discount','received','due','status'],rows,[['Gross Sales',grossSales],['Sales Returns',salesReturnAmount],['Net Sales',netSales],['Total Discount',totals.totalDiscount],['Total Received',totals.totalReceived],['Total Due',totals.totalDue]],{filters:query,totals}));
}));

router.get('/purchases', asyncHandler(async (req, res) => {
  const query = req.query;
  const { purchases, suppliers } = await baseData();
  const selectedPurchases = filterPurchases(purchases, query, suppliers);
  let rows = [];
  selectedPurchases.forEach((purchase) => {
    const record = String(purchase._id || '');
    const items = Array.isArray(purchase.items) && purchase.items.length ? purchase.items : [{ name: '-', qty: 1, price: purchase.amount }];
    items.forEach(item => rows.push({
      _record: record,
      date: isoDate(purchase.date || purchase.createdAt),
      purchase: record.slice(-8),
      supplier: purchase.supplier || '',
      product: item.name || '',
      qty: item.qty || '',
      price: n(item.price),
      total: parseQty(item.qty) * n(item.price),
      _transport: n(purchase.transport_cost),
      _paid: n(purchase.paid),
      _due: Math.max(0, n(purchase.amount) - n(purchase.paid)),
      status: statusOf(purchase.amount, purchase.paid, Math.max(0, n(purchase.amount) - n(purchase.paid))),
    }));
  });
  if (query.product_id || query.search || query.filter_type) {
    const term = query.product_id || query.search || query.filter_type;
    rows = rows.filter(row => okSearch(row, term));
  }
  const matchedPurchaseIds = new Set(rows.map(row => String(row._record || '')));
  rows = allocateRecordTotals(rows, '_record', ['transport', 'paid', 'due']);
  const matchedPurchases = selectedPurchases.filter(purchase => matchedPurchaseIds.has(String(purchase._id || '')));
  const totalDue = groupedOutstanding(matchedPurchases, 'supplier');
  const summary = [['Total Purchase', sum(rows, 'total')], ['Transport Cost', sum(rows, 'transport')], ['Paid Purchase', sum(rows, 'paid')], ['Due Purchase', totalDue]];
  res.json(response('Purchase Report', ['date', 'purchase', 'supplier', 'product', 'qty', 'price', 'total', 'transport', 'paid', 'due', 'status'], rows, summary, { filters: query }));
}));

router.get('/expenses', asyncHandler(async (req, res) => {
  const query = req.query;
  const rows = (await Expense.find().lean())
    .filter(expense => (
      inDateRange(expense.date || expense.createdAt, query.start_date, query.end_date)
      && (!query.category || expense.category === query.category)
      && (!query.payment_method || expense.payment_method === query.payment_method)
      && (!query.status || expense.status === query.status)
      && (!query.search || okSearch(expense, query.search))
    ))
    .map(expense => ({
      date: isoDate(expense.date || expense.createdAt),
      expense_id: expense.expense_id,
      category: expense.category,
      title: expense.title,
      amount: n(expense.amount),
      payment_method: expense.payment_method,
      paid_by: expense.paid_by,
      receiver_name: expense.receiver_name,
      reference_no: expense.reference_no,
      status: expense.status,
    }));
  const due = rows.filter(row => /unpaid|partial/i.test(row.status)).reduce((total, row) => total + n(row.amount), 0);
  const online = rows.filter(row => ['bkash', 'nagad', 'bank'].includes(String(row.payment_method).toLowerCase())).reduce((total, row) => total + n(row.amount), 0);
  const summary = [['Total Expense', sum(rows, 'amount')], ['Online Payment Expense', online], ['Cash Expense', rows.filter(row => row.payment_method === 'Cash').reduce((total, row) => total + n(row.amount), 0)], ['Due Expense', due]];
  res.json(response('Expense Report', ['date', 'expense_id', 'category', 'title', 'amount', 'payment_method', 'paid_by', 'receiver_name', 'reference_no', 'status'], rows, summary, { filters: query }));
}));

router.get('/profit-loss', asyncHandler(async (req, res) => {
  const query = req.query;
  const { invoices, purchases, expenses, customers, suppliers, salesReturns } = await baseData();
  const selectedInvoices = filterInvoices(invoices, query, customers);
  const selectedPurchases = filterPurchases(purchases, query, suppliers);
  const selectedExpenses = expenses.filter(expense => (
    inDateRange(expense.date || expense.createdAt, query.start_date, query.end_date)
    && (!query.category || expense.category === query.category)
    && (!query.payment_method || expense.payment_method === query.payment_method)
    && (!query.status || String(expense.status || '').toLowerCase() === String(query.status).toLowerCase())
  ));
  const completedReturns = (salesReturns || []).filter(ret => (
    ret.status === 'Completed'
    && invoiceDateInRange(ret.returnDate || ret.createdAt, query.start_date, query.end_date)
  ));
  const totalGrossSales = selectedInvoices.reduce((total, row) => total + n(row.amount), 0);
  const totalSalesReturns = completedReturns.reduce((total, row) => total + n(row.grossReturnAmount), 0);
  const netSales = totalGrossSales - totalSalesReturns;
  const totalPurchase = selectedPurchases.reduce((total, row) => total + n(row.amount), 0);
  const totalExpense = selectedExpenses.reduce((total, row) => total + n(row.amount), 0);
  const grossProfit = netSales - totalPurchase;
  const netProfit = grossProfit - totalExpense;
  const dueSales = groupedOutstanding(selectedInvoices, 'customer');
  const duePurchase = groupedOutstanding(selectedPurchases, 'supplier');
  const cashRefunds = completedReturns.filter(x => x.refundMethod === 'Cash Refund').reduce((sum, x) => sum + n(x.refundAmount), 0);
  const finalCash = selectedInvoices.reduce((total, row) => total + n(row.paid), 0)
    - selectedPurchases.reduce((total, row) => total + n(row.paid), 0)
    - selectedExpenses.filter(row => !/unpaid/i.test(row.status)).reduce((total, row) => total + n(row.amount), 0)
    - cashRefunds;
  const rows = [{ grossSales: totalGrossSales, salesReturns: totalSalesReturns, totalSales: netSales, totalPurchaseCost: totalPurchase, grossProfit, totalExpense, netProfit, dueSales, duePurchase, finalCashBalance: finalCash }];
  res.json(response('Profit/Loss Report', ['grossSales', 'salesReturns', 'totalSales', 'totalPurchaseCost', 'grossProfit', 'totalExpense', 'netProfit', 'dueSales', 'duePurchase', 'finalCashBalance'], rows, [['Gross Sales', totalGrossSales], ['Sales Returns', totalSalesReturns], ['Net Sales', netSales], ['Gross Profit', grossProfit], ['Total Expense', totalExpense], ['Net Profit', netProfit], ['Final Cash Balance', finalCash]], { filters: query, totals: { grossSales: totalGrossSales, salesReturns: totalSalesReturns, netSales, totalPurchaseCost: totalPurchase, grossProfit, totalExpense, netProfit, finalCashBalance: finalCash } }));
}));

router.get('/sales-returns', asyncHandler(async (req, res) => {
  const query = req.query;
  const { salesReturns, customers, invoices } = await baseData();
  const refundFilter = String(query.refund_method || query.payment_method || '').trim().toLowerCase();
  let selected = (salesReturns || []).filter(ret => (
    inDateRange(ret.returnDate || ret.createdAt, query.start_date, query.end_date)
    && (!query.status || String(ret.status || '').toLowerCase() === String(query.status).toLowerCase())
    && (!refundFilter || String(ret.refundMethod || '').toLowerCase() === refundFilter || (refundFilter.includes('cash') && String(ret.refundMethod || '').toLowerCase().includes('cash')) || (refundFilter.includes('bank') && String(ret.refundMethod || '').toLowerCase().includes('bank')) || (refundFilter.includes('due') && String(ret.refundMethod || '').toLowerCase().includes('due')) || (refundFilter.includes('credit') && String(ret.refundMethod || '').toLowerCase().includes('credit')))
    && (!query.customer || normalizedName(ret.customer).includes(normalizedName(query.customer)))
    && (!query.customer_id || (customers.find(c => String(c._id) === String(query.customer_id)) && normalizedName(ret.customer) === normalizedName(customers.find(c => String(c._id) === String(query.customer_id)).name)))
    && (!query.invoice || String(ret.invoiceDisplayId || '').toLowerCase().includes(String(query.invoice).toLowerCase()))
    && (!query.product || (ret.items || []).some(item => String(item.productName || '').toLowerCase().includes(String(query.product).toLowerCase())))
  ));

  let rows = [];
  selected.forEach(ret => {
    const record = String(ret._id || ret.id || '');
    const items = Array.isArray(ret.items) && ret.items.length ? ret.items : [{ productName: 'Return Item', returnQty: 1, originalSalePrice: ret.grossReturnAmount, returnAmount: ret.grossReturnAmount, condition: 'Good' }];
    items.forEach(item => rows.push({
      _record: record,
      date: isoDate(ret.returnDate || ret.createdAt),
      returnNumber: ret.returnNumber,
      invoice: ret.invoiceDisplayId,
      customer: ret.customer || '',
      product: item.productName || '',
      qty: item.returnQty || 0,
      rate: n(item.originalSalePrice),
      total: n(item.returnAmount),
      condition: item.condition || 'Good',
      refundMethod: ret.refundMethod || 'Reduce Customer Due',
      _dueAdjustment: n(ret.dueAdjustment),
      _refundAmount: n(ret.refundAmount),
      _storeCredit: n(ret.storeCreditAmount),
      status: ret.status || 'Completed',
    }));
  });

  if (query.product_id || query.product || query.invoice || query.search || query.filter_type) {
    const term = query.product_id || query.product || query.invoice || query.search || query.filter_type;
    rows = rows.filter(row => okSearch(row, term));
  }

  rows = allocateRecordTotals(rows, '_record', ['dueAdjustment', 'refundAmount', 'storeCredit']);
  const totalReturnAmount = sum(rows, 'total');
  const totalDueAdjustment = sum(rows, 'dueAdjustment');
  const totalRefundAmount = sum(rows, 'refundAmount');
  const totalStoreCredit = sum(rows, 'storeCredit');

  const summary = [
    ['Return Amount', totalReturnAmount],
    ['Due Adjustment', totalDueAdjustment],
    ['Refund Amount', totalRefundAmount],
    ['Store Credit', totalStoreCredit],
  ];

  res.json(response(
    'Sales Return Report',
    ['date', 'returnNumber', 'invoice', 'customer', 'product', 'qty', 'rate', 'total', 'dueAdjustment', 'refundAmount', 'storeCredit', 'refundMethod', 'condition', 'status'],
    rows,
    summary,
    { filters: query, totals: { totalReturnAmount, totalDueAdjustment, totalRefundAmount, totalStoreCredit } }
  ));
}));

router.get('/customer-due', asyncHandler(async (req, res) => {
  const query = req.query;
  const { invoices, customers, salesReturns } = await baseData();
  const validReturns = (salesReturns || []).filter(r => r.status === 'Completed');
  const selectedCustomers = query.customer_id ? customers.filter(row => String(row._id) === String(query.customer_id)) : customers;
  const datedReceipts=await require('../utils/invoiceReceipts').receipts();
  let rows = selectedCustomers.map((customer) => {
    const allInvoices = invoices.filter(invoice => normalizedName(invoice.customer) === normalizedName(customer.name));
    const allReturns = validReturns.filter(ret => normalizedName(ret.customer) === normalizedName(customer.name));
    const periodInvoices = allInvoices.filter(invoice => invoiceDateInRange(invoice.date || invoice.createdAt, query.start_date, query.end_date));
    const periodReturns = allReturns.filter(ret => invoiceDateInRange(ret.returnDate || ret.createdAt, query.start_date, query.end_date));
    const customerReceipts=datedReceipts.filter(p=>normalizedName(p.customer)===normalizedName(customer.name));
    const startTime=query.start_date?+require('../utils/invoiceService').date(query.start_date):null;
    const opening=n(customer.openingBalance)+(startTime?allInvoices.filter(i=>+new Date(i.date||i.createdAt)<startTime).reduce((a,i)=>a+n(i.amount),0)-customerReceipts.filter(p=>+new Date(p.date)<startTime).reduce((a,p)=>a+p.amount,0):0);
    const priorReturnAdj = query.start_date ? allReturns.filter(ret => new Date(ret.returnDate || ret.createdAt) < require('../utils/invoiceService').date(query.start_date)).reduce((sum, ret) => sum + n(ret.dueAdjustment) + n(ret.storeCreditAmount), 0) : 0;
    const periodAmount = periodInvoices.reduce((total, invoice) => total + n(invoice.amount), 0);
    const periodPaid = customerReceipts.filter(p=>invoiceDateInRange(p.date,query.start_date,query.end_date)).reduce((a,p)=>a+p.amount,0);
    const periodDueAdj = periodReturns.reduce((sum, ret) => sum + n(ret.dueAdjustment) + n(ret.storeCreditAmount), 0);
    const due = !query.start_date&&!query.end_date ? Math.max(0,n(customer.balance)) : Math.max(0, opening - priorReturnAdj + periodAmount - periodPaid - periodDueAdj);
    const byRecentDate = [...periodInvoices].sort((a, b) => recordDate(b) - recordDate(a));
    const lastPayment = byRecentDate.find(invoice => n(invoice.paid) > 0);
    return {
      customer: customer.name,
      phone: customer.phone,
      totalInvoiceAmount: Math.max(0, opening - priorReturnAdj) + periodAmount,
      paidAmount: periodPaid,
      dueAmount: due,
      lastPaymentDate: isoDate(lastPayment?.date || lastPayment?.createdAt),
      lastInvoiceDate: isoDate(byRecentDate[0]?.date || byRecentDate[0]?.createdAt),
    };
  });
  if (query.status) rows = rows.filter(row => matchStatus(query.status, row.totalInvoiceAmount, row.paidAmount, row.dueAmount));
  if (query.search) rows = rows.filter(row => okSearch(row, query.search));
  res.json(response('Customer Due Report', ['customer', 'phone', 'totalInvoiceAmount', 'paidAmount', 'dueAmount', 'lastPaymentDate', 'lastInvoiceDate'], rows, [['Total Invoice', sum(rows, 'totalInvoiceAmount')], ['Total Paid', sum(rows, 'paidAmount')], ['Total Due', sum(rows, 'dueAmount')]], { filters: query }));
}));

router.get('/supplier-due', asyncHandler(async (req, res) => {
  const query = req.query;
  const { purchases, suppliers } = await baseData();
  const selectedSuppliers = query.supplier_id ? suppliers.filter(row => String(row._id) === String(query.supplier_id)) : suppliers;
  let rows = selectedSuppliers.map((supplier) => {
    const allPurchases = purchases.filter(purchase => normalizedName(purchase.supplier) === normalizedName(supplier.name));
    const periodPurchases = allPurchases.filter(purchase => inDateRange(purchase.date || purchase.createdAt, query.start_date, query.end_date));
    const opening = openingAtStart(supplier.openingBalance, allPurchases, query.start_date);
    const periodAmount = periodPurchases.reduce((total, purchase) => total + n(purchase.amount), 0);
    const periodPaid = periodPurchases.reduce((total, purchase) => total + n(purchase.paid), 0);
    const due = Math.max(0, opening + periodAmount - periodPaid);
    const byRecentDate = [...periodPurchases].sort((a, b) => recordDate(b) - recordDate(a));
    const lastPayment = byRecentDate.find(purchase => n(purchase.paid) > 0);
    return {
      supplier: supplier.name,
      phone: supplier.phone,
      totalPurchaseAmount: opening + periodAmount,
      paidAmount: periodPaid,
      dueAmount: due,
      lastPaymentDate: isoDate(lastPayment?.date || lastPayment?.createdAt),
      lastPurchaseDate: isoDate(byRecentDate[0]?.date || byRecentDate[0]?.createdAt),
    };
  });
  if (query.status) rows = rows.filter(row => matchStatus(query.status, row.totalPurchaseAmount, row.paidAmount, row.dueAmount));
  if (query.search) rows = rows.filter(row => okSearch(row, query.search));
  res.json(response('Supplier Due Report', ['supplier', 'phone', 'totalPurchaseAmount', 'paidAmount', 'dueAmount', 'lastPaymentDate', 'lastPurchaseDate'], rows, [['Total Purchase', sum(rows, 'totalPurchaseAmount')], ['Total Paid', sum(rows, 'paidAmount')], ['Total Due', sum(rows, 'dueAmount')]], { filters: query }));
}));

router.get('/stock', asyncHandler(async (req, res) => {
  const query = req.query;
  let products = await Product.find().lean();
  if (query.search || query.product_id) {
    const term = query.search || query.product_id;
    products = products.filter(product => okSearch(product, term));
  }
  if (query.brand) products = products.filter(product => String(product.brand || '') === String(query.brand));
  if (query.category) products = products.filter(product => String(product.category || '') === String(query.category));
  const requestedStatus = String(query.status || '').trim().toLowerCase();
  if (requestedStatus === 'low stock only') products = products.filter(product => n(product.current_stock) > 0 && n(product.current_stock) <= n(product.minimum_stock));
  else if (requestedStatus === 'out of stock only') products = products.filter(product => n(product.current_stock) <= 0);
  else if (requestedStatus) products = products.filter(product => String(product.status || '').toLowerCase() === requestedStatus);
  if (String(query.low_stock_only || '').toLowerCase() === 'true') products = products.filter(product => n(product.current_stock) > 0 && n(product.current_stock) <= n(product.minimum_stock));
  if (String(query.out_of_stock_only || '').toLowerCase() === 'true') products = products.filter(product => n(product.current_stock) <= 0);
  const ids = products.map(product => product._id);
  const movements = ids.length ? await StockMovement.find({ product: { $in: ids } }).lean() : [];
  const grouped = new Map();
  movements.forEach((movement) => {
    const id = String(movement.product);
    if (!grouped.has(id)) grouped.set(id, []);
    grouped.get(id).push(movement);
  });
  const rows = products.map((product) => {
    const productMovements = grouped.get(String(product._id)) || [];
    const purchaseStock = productMovements.filter(movement => String(movement.source || '').toLowerCase().includes('purchase') && movement.movement_type === 'IN').reduce((total, movement) => total + n(movement.quantity), 0);
    const soldStock = productMovements.filter(movement => String(movement.source || '').toLowerCase().includes('sale') && movement.movement_type === 'OUT').reduce((total, movement) => total + n(movement.quantity), 0);
    const damageExpiredStock = productMovements.filter(movement => /damage|expired/i.test(String(movement.source || ''))).reduce((total, movement) => total + n(movement.quantity), 0);
    return {
      product: product.name,
      product_id: product.product_id,
      barcode: product.barcode,
      brand: product.brand,
      category: product.category,
      colorCode: product.color_code,
      sizeLitre: product.size,
      openingStock: n(product.opening_stock),
      purchaseStock,
      soldStock,
      damageExpiredStock,
      currentStock: n(product.current_stock),
      minimumStock: n(product.minimum_stock),
      stockStatus: product.status,
      stockValue: n(product.current_stock) * n(product.purchase_price),
    };
  });
  res.json(response('Stock Report', ['product_id', 'barcode', 'product', 'brand', 'category', 'colorCode', 'sizeLitre', 'openingStock', 'purchaseStock', 'soldStock', 'damageExpiredStock', 'currentStock', 'minimumStock', 'stockStatus', 'stockValue'], rows, [['Products', rows.length], ['Current Stock', sum(rows, 'currentStock')], ['Low Stock', rows.filter(row => row.stockStatus === 'Low Stock').length], ['Out of Stock', rows.filter(row => row.stockStatus === 'Out of Stock').length], ['Stock Value', sum(rows, 'stockValue')]], { filters: query }));
}));

router.get('/payments', asyncHandler(async (req, res) => {
  const query = req.query;
  const { invoices, purchases, expenses, customers, suppliers, salesReturns } = await baseData();
  let rows = [];
  const invoiceReceipts = await require('../utils/invoiceReceipts').receipts({from:query.start_date,to:query.end_date});
  invoiceReceipts.forEach(p=>rows.push({date:new Date(+new Date(p.date)+21600000).toISOString().slice(0,10),type:'Customer Payment',name:p.customer,method:p.method,cashIn:p.amount,cashOut:0,reference:p.reference}));
  filterPurchases(purchases, query, suppliers).filter(purchase => n(purchase.paid) > 0).forEach(purchase => rows.push({ date: isoDate(purchase.date || purchase.createdAt), type: 'Supplier Payment', name: purchase.supplier, method: 'Cash', cashIn: 0, cashOut: n(purchase.paid), reference: String(purchase._id).slice(-8) }));
  expenses
    .filter(expense => inDateRange(expense.date || expense.createdAt, query.start_date, query.end_date) && (!query.category || expense.category === query.category) && (!query.payment_method || expense.payment_method === query.payment_method) && (!query.status || String(expense.status || '').toLowerCase() === String(query.status).toLowerCase()))
    .filter(expense => !/unpaid/i.test(expense.status))
    .forEach(expense => rows.push({ date: isoDate(expense.date || expense.createdAt), type: 'Expense Payment', name: expense.receiver_name || expense.title, method: expense.payment_method, cashIn: 0, cashOut: n(expense.amount), reference: expense.expense_id }));
  (salesReturns || [])
    .filter(ret => ret.status === 'Completed' && ret.refundMethod === 'Cash Refund' && n(ret.refundAmount) > 0)
    .filter(ret => inDateRange(ret.returnDate || ret.createdAt, query.start_date, query.end_date))
    .forEach(ret => rows.push({
      date: isoDate(ret.returnDate || ret.createdAt),
      type: 'Sales Return Refund',
      name: ret.customer,
      method: 'Cash',
      cashIn: 0,
      cashOut: n(ret.refundAmount),
      reference: ret.returnNumber,
    }));
  const loanPayments = await require('../models/loanPayment').find({ paymentMethod:'Cash' }).populate('loan','partyName loanNumber loanType').lean();
  loanPayments.filter(p => inDateRange(p.paymentDate,query.start_date,query.end_date)).forEach(p => rows.push({date:isoDate(p.paymentDate),type:`Loan ${p.loan?.loanType || ''} ${p.kind}`,name:p.loan?.partyName || '',method:p.paymentMethod,cashIn:p.paymentDirection==='IN'?p.amount:0,cashOut:p.paymentDirection==='OUT'?p.amount:0,reference:p.paymentNumber}));
  if (query.payment_method) rows = rows.filter(row => String(row.method || '').toLowerCase() === String(query.payment_method).toLowerCase());
  if (query.search) rows = rows.filter(row => okSearch(row, query.search));
  const cashIn = sum(rows, 'cashIn');
  const cashOut = sum(rows, 'cashOut');
  res.json(response('Payment Report', ['date', 'type', 'name', 'method', 'cashIn', 'cashOut', 'reference'], rows, [['Total Cash In', cashIn], ['Total Cash Out', cashOut], ['Final Balance', cashIn - cashOut]], { filters: query }));
}));

router.get('/daily-summary', asyncHandler(async (req, res) => {
  const query = req.query;
  const { invoices, purchases, expenses, customers, suppliers, salesReturns } = await baseData();
  const today = new Date(Date.now()+21600000).toISOString().slice(0, 10);
  const start = query.start_date || today;
  const end = query.end_date || today;
  const scopedQuery = { ...query, start_date: start, end_date: end };
  const invoiceInRange=value=>+new Date(value)>=+require('../utils/invoiceService').date(start)&&+new Date(value)<+require('../utils/invoiceService').date(end)+86400000;
  const selectedInvoices = filterInvoices(invoices.filter(i=>invoiceInRange(i.date||i.createdAt)), {...scopedQuery,start_date:null,end_date:null}, customers);
  const selectedPurchases = filterPurchases(purchases, scopedQuery, suppliers);
  const selectedExpenses = expenses.filter(expense => (
    inDateRange(expense.date || expense.createdAt, start, end)
    && (!query.category || expense.category === query.category)
    && (!query.payment_method || expense.payment_method === query.payment_method)
    && (!query.status || String(expense.status || '').toLowerCase() === String(query.status).toLowerCase())
  ));
  const selectedReturns = (salesReturns || []).filter(ret => (
    ret.status === 'Completed'
    && invoiceInRange(ret.returnDate || ret.createdAt)
  ));
  const todayGrossSales = selectedInvoices.reduce((total, row) => total + n(row.amount), 0);
  const todaySalesReturns = selectedReturns.reduce((total, row) => total + n(row.grossReturnAmount), 0);
  const todaySales = todayGrossSales - todaySalesReturns;
  const todayPurchase = selectedPurchases.reduce((total, row) => total + n(row.amount), 0);
  const todayExpense = selectedExpenses.reduce((total, row) => total + n(row.amount), 0);
  const invoiceCash = await require('../utils/invoiceReceipts').receipts({from:start,to:end,method:'Cash'});
  const todayCollection = invoiceCash.reduce((a,p)=>a+p.amount,0);
  const todayCashRefunds = selectedReturns.filter(x => x.refundMethod === 'Cash Refund').reduce((sum, x) => sum + n(x.refundAmount), 0);
  const todayPayment = selectedPurchases.reduce((total, row) => total + n(row.paid), 0)
    + selectedExpenses.filter(row => !/unpaid/i.test(row.status)).reduce((total, row) => total + n(row.amount), 0)
    + todayCashRefunds;
  const todayDueSales = groupedOutstanding(selectedInvoices, 'customer');
  const todayDuePurchase = groupedOutstanding(selectedPurchases, 'supplier');
  const todayNetProfit = todaySales - todayPurchase - todayExpense;
  const loanCash = await require('../utils/loanService').cashFlow({start_date:start,end_date:end});
  const loanCashIn = loanCash.loanCashIn, loanCashOut = loanCash.loanCashOut;
  const cashBalance = todayCollection - todayPayment + loanCashIn - loanCashOut;
  const rows = [{ date: `${start} to ${end}`, todayGrossSales, todaySalesReturns, todaySales, todayPurchase, todayExpense, todayCollection, todayPayment, todayDueSales, todayDuePurchase, todayNetProfit, loanCashIn, loanCashOut, cashBalance }];
  res.json(response('Daily Summary Report', ['date', 'todayGrossSales', 'todaySalesReturns', 'todaySales', 'todayPurchase', 'todayExpense', 'todayCollection', 'todayPayment', 'todayDueSales', 'todayDuePurchase', 'todayNetProfit', 'loanCashIn', 'loanCashOut', 'cashBalance'], rows, [['Gross Sales', todayGrossSales], ['Sales Returns', todaySalesReturns], ['Net Sales', todaySales], ['Today Purchase', todayPurchase], ['Today Expense', todayExpense], ['Today Net Profit', todayNetProfit]], { filters: { ...query, start_date: start, end_date: end } }));
}));

module.exports = router;
