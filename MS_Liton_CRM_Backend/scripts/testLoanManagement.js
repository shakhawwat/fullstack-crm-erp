// Runs against the existing CRM database/API. Creates only marked, isolated records;
// cleanup targets their exact IDs. Never deletes historical records or creates a DB.
require('dotenv').config({ quiet:true });
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const { getMongoUri,getJwtSecret } = require('../config/env');
const { calculate,balances } = require('../utils/loanCalculator');
const Loan = require('../models/loan');
const Payment = require('../models/loanPayment');
const Operation = require('../models/loanOperation');
const Bank = require('../models/bankAccount');
const Mobile = require('../models/mobileAccount');
const BankTx = require('../models/bankTransaction');
const MobileTx = require('../models/mobileTransaction');
const User = require('../models/user');
const Role = require('../models/role');
const roles=[];
const { ALL_PERMISSIONS } = require('../config/permissions');
const base = process.env.LOAN_TEST_URL || 'http://127.0.0.1:5000';
const marker = `LOAN_TEST_${crypto.randomUUID()}`;
const loans=[],accounts=[],users=[];
const results=[],reconciliation=[];
let token,browser,bank,mobile;
const test = (name, detail='') => { results.push({ name,result:'PASS',detail }); console.log(`PASS: ${name}${detail?' — '+detail:''}`); };
async function call(path,method='GET',body,expected=200,key=crypto.randomUUID(),auth=token) {
  const res=await fetch(`${base}/api${path}`,{method,headers:{'Content-Type':'application/json',...(auth?{Authorization:`Bearer ${auth}`} : {}),'Idempotency-Key':key},...(body?{body:JSON.stringify(body)}:{})});
  const data=await res.json();assert.equal(res.status,expected,`${method} ${path}: ${data.error||data.message||res.status}`);return data;
}
const day = value => new Date(+new Date(value)+21600000).toISOString().slice(0,10);
const today=day(new Date());
const future=day(Date.now()+365*86400000);
const past=day(Date.now()-2*86400000);
function body(type='GIVEN',method='Cash',principal=100000) {return {loanType:type,partyType:'OTHER',partyName:marker,phone:'TEST-ONLY',principalAmount:principal,interestEnabled:type==='GIVEN',interestType:'PERCENTAGE',interestRate:10,startDate:day(Date.now()-60*86400000),maturityDate:future,paymentMethod:method,bankAccount:method==='Bank'?bank._id:null,mobileBankingAccount:method==='Mobile Banking'?mobile._id:null,purpose:'Isolated automated loan validation'};}
async function create(b,key) {const data=(await call('/loans','POST',b,201,key)).data;if(!loans.some(id=>String(id)===String(data._id)))loans.push(data._id);return data;}
async function pay(l,amount,method='Cash',key) {return (await call(`/loans/${l._id}/payments`,'POST',{amount,paymentDate:today,paymentMethod:method,bankAccount:method==='Bank'?bank._id:null,mobileBankingAccount:method==='Mobile Banking'?mobile._id:null},201,key)).data;}
async function digest() {
  const models=['customer','supplier','invoice','purchase','salesReturn','product','stockMovement','stockAdjustment','expense','rewardToken','rewardTokenTransaction','mistri','employee','attendance','payroll','leave','event'];
  const hashes={};
  for(const file of models){const model=require(`../models/${file}`);hashes[file]=crypto.createHash('sha256').update(JSON.stringify(await model.find().sort({_id:1}).maxTimeMS(30000).lean())).digest('hex');}
  return hashes;
}
async function ui(loan,metrics) {
  process.env.PLAYWRIGHT_BROWSERS_PATH = require('node:path').resolve('node_modules/.cache/msliton-playwright');
  const { chromium }=require('playwright');
  browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  const context=await browser.newContext();
  await context.addInitScript(({token,permissions})=>{localStorage.setItem('cms_token',token);localStorage.setItem('cms_user',JSON.stringify({name:'Loan Validation',role:'Admin',permissions}));},{token,permissions:ALL_PERMISSIONS});
  const page=await context.newPage();const errors=[];page.on('pageerror',err=>errors.push(err.message));
  await page.goto(`${base}/loans.html`,{waitUntil:'networkidle'});
  await page.fill('#loanFilters input[name="search"]',marker);await page.click('#loanFilters button');
  await page.waitForFunction(marker=>document.querySelector('#loanContent')?.textContent.includes(marker),marker);
  const row=page.locator('#loanContent tr').filter({hasText:loan.loanNumber});await row.waitFor();
  const cells=await row.locator('td').allTextContents();
  const mongo=await Loan.findById(loan._id).lean();
  const payments=await Payment.find({loan:loan._id}).lean();
  const computed=balances(mongo,payments);
  const values={Principal:[mongo.principalAmount,loan.principalAmount,cells[3]],Interest:[mongo.interestAmount,loan.interestAmount,cells[4]],'Total Payable':[mongo.totalPayable,loan.totalPayable,cells[5]],Paid:[computed.paidAmount,loan.paidAmount,cells[6]],Outstanding:[computed.outstandingAmount,loan.outstandingAmount,cells[7]]};
  for(const [metric,[db,api,front]] of Object.entries(values)){const parsed=Number(front.replace(/[^0-9.]/g,''));assert.equal(db,api);assert.equal(parsed,api);reconciliation.push({metric,MongoDB:db,API:api,Frontend:parsed,result:'PASS'});}
  const summary=await page.locator('#loanSummary strong').allTextContents();
  for(const [metric,key,index] of [['Loan Given Total','principalGiven',0],['Loan Taken Total','principalTaken',2],['Overdue','overdueLoans',4]]){const parsed=Number(summary[index].replace(/[^0-9.]/g,''));assert.equal(parsed,metrics[key]);const pipeline=require('../utils/loanService');const db=(await pipeline.summary({search:marker}))[key];assert.equal(db,parsed);reconciliation.push({metric,MongoDB:db,API:metrics[key],Frontend:parsed,result:'PASS'});}
  await row.getByRole('button',{name:'View',exact:true}).click();await page.locator('#mainModal.show').waitFor();assert((await page.locator('#mainModalContent').textContent()).includes('Installments'));
  await page.locator('#mainModal .btn-close').click();await page.locator('#mainModal').waitFor({state:'hidden'});
  const popupPromise=page.waitForEvent('popup');await row.getByRole('button',{name:'Print',exact:true}).click();const popup=await popupPromise;await popup.waitForLoadState();assert((await popup.locator('body').textContent()).includes(loan.loanNumber));assert.equal(await popup.locator('.sidebar,.topbar').count(),0);await popup.close();
  await page.getByRole('button',{name:'+ New Loan'}).click();await page.fill('#mainModal [name="principalAmount"]','100000');await page.selectOption('#mainModal [name="interestType"]','PERCENTAGE');await page.fill('#mainModal [name="interestRate"]','10');assert((await page.locator('#loanPreview').textContent()).includes('110,000'));await page.locator('#mainModal .btn-close').click();
  await page.locator('#mainModal').waitFor({state:'hidden'});
  await page.getByRole('button',{name:'+ New Loan'}).click();await page.selectOption('#mainModal [name="loanType"]','TAKEN');await page.fill('#mainModal [name="partyName"]',marker);await page.fill('#mainModal [name="principalAmount"]','1000');await page.fill('#mainModal [name="maturityDate"]',future);
  let responsePromise=page.waitForResponse(r=>r.request().method()==='POST'&&new URL(r.url()).pathname==='/api/loans');await page.getByRole('button',{name:'Save Loan',exact:true}).click();let saved=await (await responsePromise).json();assert(saved.success,JSON.stringify(saved));const uiLoan=saved.data;loans.push(uiLoan._id);
  await page.locator('#mainModal').waitFor({state:'hidden'});const uiRow=page.locator('#loanContent tr').filter({hasText:uiLoan.loanNumber});await uiRow.waitFor();
  await uiRow.getByRole('button',{name:'Edit',exact:true}).click();await page.fill('#mainModal [name="notes"]','UI metadata verification');responsePromise=page.waitForResponse(r=>r.request().method()==='PUT'&&r.url().includes(uiLoan._id));await page.getByRole('button',{name:'Save Loan',exact:true}).click();saved=await (await responsePromise).json();assert(saved.success,JSON.stringify(saved));assert.equal(saved.data.notes,'UI metadata verification');await page.locator('#mainModal').waitFor({state:'hidden'});
  await uiRow.getByRole('button',{name:'Payment',exact:true}).click();await page.fill('#mainModal [name="amount"]','300');responsePromise=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().includes(uiLoan._id+'/payments'));await page.getByRole('button',{name:'Record Payment',exact:true}).click();saved=await (await responsePromise).json();assert(saved.success,JSON.stringify(saved));assert.equal(saved.data.outstandingAmount,700);await page.locator('#mainModal').waitFor({state:'hidden'});
  const cancelLoan=(await call(`/loans?search=${marker}&loanType=TAKEN`)).data.find(l=>l.paidAmount===0&&l.status!=='Cancelled'&&l._id!==uiLoan._id);assert(cancelLoan);const cancelRow=page.locator('#loanContent tr').filter({hasText:cancelLoan.loanNumber});await cancelRow.getByRole('button',{name:'Cancel',exact:true}).click();await page.fill('#mainModal [name="reason"]','UI cancellation verification');responsePromise=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().includes(cancelLoan._id+'/cancel'));await page.getByRole('button',{name:'Cancel & Reverse',exact:true}).click();saved=await (await responsePromise).json();assert(saved.success,JSON.stringify(saved));assert.equal(saved.data.status,'Cancelled');await page.locator('#mainModal').waitFor({state:'hidden'});test('Browser: create, edit, repayment, controlled cancellation and print');
  const desktop=await page.locator('[data-nav="loans"]').getAttribute('class');assert(desktop.includes('active'));
  await page.setViewportSize({width:390,height:844});await page.waitForTimeout(350);assert(await page.locator('.mobile-app-nav').count()>0,'Mobile navigation rendered');await page.click('#mobileAppMoreButton');assert(await page.locator('[data-mobile-sheet-nav="loans"]').count()>0,'Loan in mobile menu');await page.click('#mobileAppSheetClose');await page.waitForFunction(()=>!document.body.classList.contains('mobile-app-nav-sheet-open'));await page.waitForTimeout(400);
  await page.evaluate(()=>window.scrollTo(0,0));await page.waitForTimeout(300);await page.screenshot({path:'docs/loan-management/mobile.png',fullPage:false});
  await page.setViewportSize({width:1440,height:1000});await page.evaluate(()=>window.scrollTo(0,0));await page.waitForTimeout(300);await page.screenshot({path:'docs/loan-management/desktop.png',fullPage:false});
  await page.goto(`${base}/reports.html?type=loans`,{waitUntil:'networkidle'});await page.locator('#loanReportType').waitFor();await page.selectOption('#loanReportType','GIVEN');await page.waitForLoadState('networkidle');await page.fill('#reportSearch',marker);await page.click('#generateReportBtn');await page.waitForFunction(marker=>document.querySelector('#reportTableBody')?.textContent.includes(marker),marker);
  assert((await page.locator('#reportTableBody').textContent()).includes(loan.loanNumber));assert.equal(errors.length,0,errors.join('\n'));
  test('Browser: real MongoDB → API → rendered page reconciliation, forms, details, responsive navigation and report');
  await browser.close();browser=null;
}
(async()=>{
 let baseline;
 try {
  console.log('Validating deployed Loan Management with isolated test records...');
  await mongoose.connect(getMongoUri(),{serverSelectionTimeoutMS:15000,socketTimeoutMS:30000});
  console.log('Existing MongoDB connection ready');
  await Promise.all([Loan.init(),Payment.init(),Operation.init()]);
  const hello=await mongoose.connection.db.admin().command({hello:1});assert(hello.setName||hello.msg==='isdbgrid');
  const admin=await User.findOne({role:/admin/i}).lean();assert(admin);token=jwt.sign({id:String(admin._id)},getJwtSecret(),{expiresIn:'30m'});
  baseline=await digest();console.log('Historical collection baseline captured');
  await call('/loans','GET',undefined,401,undefined,null);test('Authentication required');
  const role=await Role.create({name:marker,permissions:['loans.view'],status:'Active'});roles.push(role._id);
  const testPassword=crypto.randomUUID();
  const testUser=await User.create({name:marker,email:`${marker}@example.invalid`,password:await require('bcryptjs').hash(testPassword,10),role:marker,permissions:['loans.view'],status:'Active'});users.push(testUser._id);
  const login=await call('/auth/login','POST',{email:testUser.email,password:testPassword},200,undefined,null);
  const viewer=login.token||login.data?.token;assert(viewer);test('Real login with isolated user and existing auth flow');
  await call('/loans','POST',body(),403,undefined,viewer);await call('/loans','GET',undefined,200,undefined,viewer);test('Granular backend authorization');
  bank=await Bank.create({bankName:'Test Only',accountName:marker,accountNumber:marker,openingBalance:500000,currentBalance:500000});accounts.push({model:Bank,id:bank._id});
  mobile=await Mobile.create({provider:'Other',accountName:marker,accountNumber:marker,openingBalance:500000,currentBalance:500000});accounts.push({model:Mobile,id:mobile._id});
  assert.throws(()=>calculate({...body(),principalAmount:-1}));assert.throws(()=>calculate({...body(),principalAmount:Infinity}));assert.throws(()=>calculate({...body(),principalAmount:1.001}));
  await call('/loans','POST',{...body(),principalAmount:0},400);test('Backend rejects zero, negative, nonfinite and sub-paisa principal');
  for(const frequency of ['Weekly','Quarterly','Custom']){const dates=[day(Date.now()+10*86400000),day(Date.now()+20*86400000)];const setup=calculate({...body('TAKEN','Cash',20000),installmentEnabled:true,installmentFrequency:frequency,installmentAmount:10000,customDueDates:dates});assert.equal(setup.installments.length,2);assert.equal(setup.installments.reduce((s,i)=>s+i.amount,0),20000);}test('Weekly, quarterly and custom installment schedules');
  const fixed=calculate({...body(),interestType:'FIXED',interestAmount:8000});assert.equal(fixed.totalPayable,108000);test('Fixed and percentage interest');
  const key=crypto.randomUUID(),given=await create(body(),key);assert.equal(given.interestAmount,10000);assert.equal(given.totalPayable,110000);assert.equal(given.outstandingAmount,110000);
  const duplicate=await create(body(),key);assert.equal(duplicate._id,given._id);assert.equal(await Payment.countDocuments({loan:given._id,kind:'INITIAL'}),1);
  await call('/loans','POST',{...body(),principalAmount:500},409,key);test('Create idempotency and mismatched-key protection');
  let current=await pay(given,20000);assert.equal(current.paidAmount,20000);assert.equal(current.outstandingAmount,90000);assert.equal(current.status,'Partially Paid');
  await call(`/loans/${given._id}`,'PUT',{principalAmount:90000},400);await call(`/loans/${given._id}/cancel`,'POST',{reason:'Test'},400);test('Historical financial edits/cancellation blocked after repayment');
  current=await pay(given,90000);assert.equal(current.outstandingAmount,0);assert.equal(current.status,'Paid');assert.equal(current.payments.filter(p=>p.kind==='REPAYMENT').reduce((s,p)=>s+p.interestAmount,0),10000);test('GIVEN: 100,000 + 10% → 20,000 + 90,000 → Paid');
  const taken=await create(body('TAKEN','Cash',200000));const takenPaid=await pay(taken,50000);assert.equal(takenPaid.outstandingAmount,150000);test('TAKEN: 200,000 interest-free → 50,000 paid → 150,000 payable');
  const scheduled=await create({...body('GIVEN','Cash',100000),installmentEnabled:true,installmentFrequency:'Monthly',installmentAmount:20000});
  const schedulePaid=await pay(scheduled,20000);assert.equal(schedulePaid.installments[0].paidAmount,20000);assert.equal(schedulePaid.installments[0].status,'Paid');assert.equal(schedulePaid.installments.at(-1).amount,10000);test('Installments, remainder, chronological allocation');
  const overdue=await create({...body('TAKEN','Cash',10000),maturityDate:past});assert.equal(overdue.status,'Overdue');await call(`/loans/${overdue._id}/payments`,'POST',{amount:12000,paymentDate:today,paymentMethod:'Cash'},400);test('Overdue status and overpayment rejection');
  const concurrent=await create(body('TAKEN','Cash',10000));
  const paymentBody={amount:7000,paymentDate:today,paymentMethod:'Cash'};
  const settled=await Promise.all([1,2].map(()=>fetch(`${base}/api/loans/${concurrent._id}/payments`,{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`,'Idempotency-Key':crypto.randomUUID()},body:JSON.stringify(paymentBody)})));
  assert.deepEqual(settled.map(r=>r.status).sort(),[201,400]);assert.equal((await call(`/loans/${concurrent._id}`)).data.outstandingAmount,3000);test('Concurrent overpayment prevented atomically');
  for(const method of ['Bank','Mobile Banking']){
   const accountModel=method==='Bank'?Bank:Mobile,txModel=method==='Bank'?BankTx:MobileTx,accountId=method==='Bank'?bank._id:mobile._id;
   const start=(await accountModel.findById(accountId)).currentBalance;
   const l=await create({...body('GIVEN',method,10000),interestEnabled:false});assert.equal((await accountModel.findById(accountId)).currentBalance,start-10000);
   const paykey=crypto.randomUUID();await pay(l,2000,method,paykey);await pay(l,2000,method,paykey);assert.equal((await accountModel.findById(accountId)).currentBalance,start-8000);assert.equal(await txModel.countDocuments({sourceLoan:l._id}),2);
   const t=await create(body('TAKEN',method,20000));assert.equal((await accountModel.findById(accountId)).currentBalance,start+12000);await pay(t,5000,method);assert.equal((await accountModel.findById(accountId)).currentBalance,start+7000);
   const cancellation=await create(body('TAKEN',method,1000));await call(`/loans/${cancellation._id}/cancel`,'POST',{reason:'Isolated reversal test'});assert.equal((await accountModel.findById(accountId)).currentBalance,start+7000);assert.equal(await Payment.countDocuments({loan:cancellation._id}),2);
   const p=(await Payment.findOne({loan:l._id,kind:'INITIAL'})).toObject();
   const path=method==='Bank'?`/banks/${accountId}/transactions/${p.bankTransaction}`:`/mobile-banking/transactions/${p.mobileTransaction}`;
   await call(path,'PUT',{amount:1},409);await call(path,'DELETE',undefined,409);
   if(method==='Mobile Banking')await call(`/mobile-banking/accounts/${accountId}`,'DELETE',undefined,409);
   test(`${method}: both directions, exact-once repayments, cancellation reversal and ledger immutability`);
  }
  const editable=await create(body('TAKEN','Bank',1000));const oldBalance=(await Bank.findById(bank._id)).currentBalance;const edited=(await call(`/loans/${editable._id}`,'PUT',{principalAmount:1500})).data;assert.equal(edited.outstandingAmount,1500);assert.equal((await Bank.findById(bank._id)).currentBalance,oldBalance+500);assert.equal(edited.payments.length,3);test('Principal edit before repayment uses explicit reversal and replacement');
  const list=await call(`/loans?search=${marker}&page=1&limit=2`);assert.equal(list.data.length,2);assert(list.hasMore);const overdueList=await call(`/loans?search=${marker}&overdue=true`);assert(overdueList.data.every(l=>l.status==='Overdue'));test('MongoDB search, filters and pagination');
  const metrics=(await call(`/loans/summary?search=${marker}`)).data;
  const report=await call(`/reports/loans?search=${marker}&loanType=TAKEN&page=1&limit=2`);assert(report.rows.every(l=>l.loanType==='TAKEN'));assert.equal(report.rows.length,2);assert(report.hasMore);test('Loan report API, totals, type filter and pagination');
  const cash=await call(`/reports/payments?search=${marker}`);assert(cash.rows.some(r=>r.type.startsWith('Loan ')));test('Cash movement report keeps loan kinds distinguishable');
  await ui(schedulePaid,metrics);
  const endpoints=['/dashboard/summary','/customers?page=1&limit=1','/suppliers?page=1&limit=1','/invoices?page=1&limit=1','/sales-returns?page=1&limit=1','/purchases?page=1&limit=1','/stock/products?page=1&limit=1','/expenses?page=1&limit=1','/banks/summary','/mobile-banking/summary','/reward-tokens?page=1&limit=1','/mistris?page=1&limit=1','/hr/summary','/events?page=1&limit=1','/reports/options','/roles','/users'];
  for(const endpoint of endpoints)await call(endpoint);test('Regression: 17 existing module API reads');
  assert.deepEqual(await digest(),baseline);test('Historical CRM data unchanged: 17 collection hashes match');
 } catch(err){console.error('FAIL:',err.stack);results.push({name:'Failure',result:'FAIL',detail:err.message});process.exitCode=1;}
 finally {
  if(browser)await browser.close();
  if(mongoose.connection.readyState===1){
   // Discover only this run's unguessable marker in case a UI response was interrupted.
   const owned=await Loan.find({partyName:marker}).select('_id').lean();for(const l of owned)if(!loans.some(id=>String(id)===String(l._id)))loans.push(l._id);
   // Explicit exact-ID test cleanup; no production-record queries or DB drops.
   await Operation.deleteMany({loan:{$in:loans}});await Payment.deleteMany({loan:{$in:loans}});await BankTx.deleteMany({sourceLoan:{$in:loans}});await MobileTx.deleteMany({sourceLoan:{$in:loans}});await Loan.deleteMany({_id:{$in:loans}});
   for(const {model,id} of accounts)await model.deleteOne({_id:id});await User.deleteMany({_id:{$in:users}});await Role.deleteMany({_id:{$in:roles}});
   assert.equal(await Loan.countDocuments({partyName:marker}),0);test('Only isolated test records removed; no historical records deleted');
   if(baseline)assert.deepEqual(await digest(),baseline);
  }
  fs.writeFileSync('docs/loan-management/test-results.json',JSON.stringify({runAt:new Date().toISOString(),results,reconciliation},null,2));
  await mongoose.disconnect();
 }
})();
