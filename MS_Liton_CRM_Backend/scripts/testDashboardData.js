const assert=require('node:assert/strict');
require('dotenv').config();
const mongoose=require('mongoose');
const {getMongoUri}=require('../config/env');
const {dashboardData,periodFor,dateMatch}=require('../utils/dashboardData');
(async()=>{
  const p=periodFor({range:'7d'},new Date('2026-10-09T18:01:00Z'));
  assert.equal(p.to,'2026-10-10');assert.equal(p.from,'2026-10-04');
  assert.equal(dateMatch('date',p).date.$gte.toISOString(),'2026-10-03T18:00:00.000Z');
  assert.equal(dateMatch('date',p).date.$lt.toISOString(),'2026-10-10T18:00:00.000Z');
  for(const range of ['7d','30d','month','year','all']) assert.ok(periodFor({range}));
  assert.throws(()=>periodFor({range:'custom',from:'2026-02-30',to:'2026-03-02'}));
  assert.throws(()=>periodFor({range:'custom',from:'2026-10-10',to:'2026-10-09'}));
  await mongoose.connect(getMongoUri());
  const restricted=await dashboardData({permissions:['dashboard.view']},{range:'all'});
  for(const [key,value] of Object.entries(restricted.sections))if(key!=='activity'){assert.equal(value.state,'forbidden',key);assert.equal(value.data,undefined,key);}
  assert.deepEqual(restricted.sections.activity.data.rows,[]);
  const customer=await dashboardData({permissions:['dashboard.view','customer.view']},{range:'all'});
  assert.equal(customer.sections.customers.state,'ready');assert.equal(customer.sections.sales.state,'forbidden');assert.equal(customer.sections.cash.state,'forbidden');assert.equal(customer.sections.profit.state,'forbidden');
  const admin=await dashboardData({isAdmin:true},{range:'all'});for(const [key,value] of Object.entries(admin.sections))assert.equal(value.state,'ready',key);
  assert.equal(admin.sections.sales.data.netSales,admin.sections.sales.data.grossSales-admin.sections.sales.data.salesReturns);
  assert.equal(admin.sections.profit.data.netProfit,admin.sections.profit.data.grossProfit-admin.sections.expenses.data.expenses);
  const ids=admin.sections.activity.data.rows.map(r=>r.id);assert.equal(new Set(ids).size,ids.length);
  // Deliberate read failure verifies that a failed section is not represented as zero.
  const Expense=require('../models/expense'),original=Expense.aggregate;
  Expense.aggregate=async()=>{throw new Error('Dashboard test failure');};
  const failed=await dashboardData({isAdmin:true},{range:'all'});Expense.aggregate=original;
  assert.equal(failed.sections.expenses.state,'error');assert.equal(failed.sections.expenses.data,undefined);assert.equal(failed.sections.profit.state,'error');assert.equal(failed.sections.cash.state,'error');assert.equal(failed.sections.sales.state,'ready');
  console.log('PASS: Dhaka boundaries, supported/invalid ranges, granular permissions, live aggregate formulas, activity uniqueness and section failure propagation. No database writes.');
})().catch(e=>{console.error(e.message);process.exitCode=1;}).finally(()=>mongoose.disconnect());
