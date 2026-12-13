// Read-only independent DB -> live API -> browser verification. Never print session tokens.
require('dotenv').config();
const assert=require('node:assert/strict'),fs=require('fs'),crypto=require('crypto'),mongoose=require('mongoose'),jwt=require('jsonwebtoken');
const {getMongoUri,getJwtSecret}=require('../config/env');
const names=['invoice','purchase','expense','salesReturn','customer','supplier','product','bankAccount','bankTransaction','mobileAccount','mobileTransaction','loan','loanPayment','mistri','rewardToken','rewardTokenTransaction'];
const models=Object.fromEntries(names.map(n=>[n,require('../models/'+n)]));
const numeric=v=>Number(v||0),sum=(rows,key)=>rows.reduce((a,r)=>a+numeric(r[key]),0),near=(a,b)=>assert.ok(Math.abs(a-b)<0.011,`${a} != ${b}`);
async function readDB(){return Object.fromEntries(await Promise.all(names.map(async n=>[n,await models[n].find().sort({_id:1}).lean()])));}
function digest(db){return Object.fromEntries(Object.entries(db).map(([k,v])=>[k,{count:v.length,sha256:crypto.createHash('sha256').update(JSON.stringify(v)).digest('hex')}]))}
async function main(){
  await mongoose.connect(getMongoUri());const db=await readDB(),before=digest(db);
  if(process.argv.includes('--snapshot')){fs.writeFileSync('docs/dashboard/data-baseline.json',JSON.stringify(before,null,2));console.log('Saved business document hashes and counts; no customer details or secrets.');return;}
  const User=require('../models/user'),user=await User.findOne({role:/admin/i,status:{$ne:'Inactive'}}).lean();assert.ok(user,'Active real admin required');
  const token=jwt.sign({id:String(user._id)},getJwtSecret(),{expiresIn:'1h'}),headers={Authorization:'Bearer '+token};
  const response=await fetch('http://127.0.0.1:5000/api/dashboard/summary?range=all',{headers});assert.equal(response.status,200);const result=await response.json(),s=result.sections;
  for(const [key,section]of Object.entries(s))assert.equal(section.state,'ready',key);
  const returns=db.salesReturn.filter(r=>r.status==='Completed');
  const grossSales=sum(db.invoice,'amount'),salesReturns=sum(returns,'grossReturnAmount'),netSales=grossSales-salesReturns,purchases=sum(db.purchase,'amount'),expenses=sum(db.expense,'amount');
  const loans=db.loan.filter(l=>!l.cancelled);const outstanding=l=>numeric(l.totalPayable)-sum(db.loanPayment.filter(p=>String(p.loan)===String(l._id)&&p.kind==='REPAYMENT'),'amount');
  const cashLoan=db.loanPayment.filter(p=>p.paymentMethod==='Cash');
  const actual={grossSales,salesReturns,netSales,purchases,expenses,grossProfit:netSales-purchases,netProfit:netSales-purchases-expenses,customerDue:sum(db.customer.filter(c=>c.balance>0),'balance'),supplierDue:sum(db.supplier.filter(c=>c.balance>0),'balance'),cashIn:sum(db.invoice,'paid')+sum(cashLoan.filter(p=>p.paymentDirection==='IN'),'amount'),cashOut:sum(db.purchase,'paid')+sum(db.expense.filter(e=>e.payment_method==='Cash'&&e.status!=='Unpaid'),'amount')+sum(returns.filter(r=>r.refundMethod==='Cash Refund'),'refundAmount')+sum(cashLoan.filter(p=>p.paymentDirection==='OUT'),'amount'),bankBalance:sum(db.bankAccount.filter(a=>a.status==='Active'),'currentBalance'),mobileBalance:sum(db.mobileAccount.filter(a=>a.status==='Active'),'currentBalance'),outstandingReceivable:loans.filter(l=>l.loanType==='GIVEN').reduce((a,l)=>a+outstanding(l),0),outstandingPayable:loans.filter(l=>l.loanType==='TAKEN').reduce((a,l)=>a+outstanding(l),0),lowStock:db.product.filter(p=>p.status!=='Inactive'&&p.current_stock>0&&p.current_stock<=p.minimum_stock).length,outOfStock:db.product.filter(p=>p.status!=='Inactive'&&p.current_stock<=0).length,mistriDue:sum(db.mistri,'rewardBalanceAmount')};
  const mapping={grossSales:'sales',salesReturns:'sales',netSales:'sales',purchases:'purchases',expenses:'expenses',grossProfit:'profit',netProfit:'profit',customerDue:'customers',supplierDue:'suppliers',cashIn:'cash',cashOut:'cash',bankBalance:'bank',mobileBalance:'mobile',outstandingReceivable:'loans',outstandingPayable:'loans',lowStock:'stock',outOfStock:'stock',mistriDue:'mistri'};
  for(const [key,value]of Object.entries(actual))near(value,s[mapping[key]].data[key]);
  assert.equal((await fetch('http://127.0.0.1:5000/api/dashboard/summary')).status,401);
  assert.equal((await fetch('http://127.0.0.1:5000/api/dashboard/summary?range=custom&from=2026-02-30&to=2026-03-01',{headers})).status,400);
  for(const range of ['7d','30d','month','year','custom']){
    const q=range==='custom'?'range=custom&from=2026-10-06&to=2026-10-06':'range='+range;
    const r=await fetch('http://127.0.0.1:5000/api/dashboard/summary?'+q,{headers});assert.equal(r.status,200);const d=await r.json();
    const start=Date.parse(d.period.from+'T00:00:00+06:00'),end=Date.parse(d.period.to+'T00:00:00+06:00')+86400000;
    const inPeriod=(r,key)=>Date.parse(r[key])>=start&&Date.parse(r[key])<end;
    near(d.sections.sales.data.grossSales,sum(db.invoice.filter(r=>inPeriod(r,'date')),'amount'));
    near(d.sections.sales.data.salesReturns,sum(returns.filter(r=>inPeriod(r,'returnDate')),'grossReturnAmount'));
    near(d.sections.customers.data.customerDue,actual.customerDue);
  }
  // Independently compare the existing bank ledger's valid effects with canonical balances.
  for(const a of db.bankAccount){const transactions=db.bankTransaction.filter(t=>String(t.bankAccount)===String(a._id)&&(t.paymentMethod!=='Cheque'||t.chequeStatus==='Cleared'));near(numeric(a.openingBalance)+sum(transactions.filter(t=>t.type==='Credit'),'amount')-sum(transactions.filter(t=>t.type==='Debit'),'amount'),numeric(a.currentBalance));}
  const statuses=[];for(const path of ['/invoices?limit=1&page=1','/sales-returns?limit=1&page=1','/purchases?limit=1&page=1','/stock/summary','/banks/summary','/mobile-banking/summary','/loans/summary','/mistris/summary','/reward-tokens/summary']){const r=await fetch('http://127.0.0.1:5000/api'+path,{headers});assert.equal(r.status,200,path);statuses.push({path,status:r.status});}
  const {chromium}=require('playwright');const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox']});const context=await browser.newContext();
  await context.addInitScript(({token,user})=>{localStorage.setItem('cms_token',token);localStorage.setItem('cms_user',JSON.stringify({...user,isAdmin:true,permissions:['dashboard.view']}));},{token,user:{_id:String(user._id),name:user.name,role:user.role}});
  const page=await context.newPage(),errors=[],requests=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(r.url().includes('/api/dashboard/summary'))requests.push(r.url());});
  await page.goto('http://127.0.0.1:5000/dashboard.html',{waitUntil:'networkidle'});await page.waitForFunction(()=>document.getElementById('dbiStatus').textContent.includes('Updated'));
  assert.equal(requests.length,1,'One initial dashboard request');await page.selectOption('#dbiRange','all');await page.waitForFunction(()=>document.getElementById('dbiStatus').textContent.startsWith('All recorded dates'));
  const ui=await page.locator('[data-metric]').evaluateAll(nodes=>Object.fromEntries(nodes.map(n=>[n.dataset.metric,Number(n.dataset.value)])));for(const[key,value]of Object.entries(actual))near(value,ui[key]);
  const viewportChecks=[];for(const [width,height]of [[1920,1080],[1440,900],[1366,768],[1024,768],[768,1024],[430,932],[390,844],[360,800]]){
    await page.setViewportSize({width,height});await page.waitForTimeout(120);
    if(width<768 && await page.evaluate(()=>document.body.classList.contains('sidebar-drawer-open'))){await page.locator('.sidebar-mobile-overlay').click({position:{x:width-10,y:20},force:true});}
    if(width<768){assert.equal(await page.locator('.sidebar').evaluate(e=>e.getBoundingClientRect().right<=0),true,'Closed mobile menu leaves dashboard visible');}
    const layout=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,columns:getComputedStyle(document.getElementById('dbiKpis')).gridTemplateColumns.split(' ').length,clipped:[...document.querySelectorAll('.dbi-kpi strong')].some(e=>e.scrollWidth>e.clientWidth+1),title:document.getElementById('topbarTitle').textContent}));assert.ok(layout.scroll<=width,JSON.stringify(layout));assert.equal(layout.clipped,false,JSON.stringify(layout));assert.equal(layout.title,'Dashboard');
    const header=await page.evaluate(()=>{const h=document.querySelector('.dbi-header'),c=document.querySelector('.dbi-controls'),subtitle=h.querySelector('p');return {header:h.getBoundingClientRect().bottom,controls:c.getBoundingClientRect().bottom,subtitle:getComputedStyle(subtitle).display};});assert.ok(header.controls<=header.header+1,JSON.stringify(header));assert.notEqual(header.subtitle,'none');
    viewportChecks.push({...layout,height});
    if([1440,390].includes(width))await page.screenshot({path:`docs/dashboard/dashboard-${width}.png`,fullPage:true});
  }
  const count=requests.length;await page.click('#dbiRefresh');await page.waitForFunction(()=>!document.getElementById('dbiRefresh').disabled);assert.equal(requests.length,count+1,'Refresh sends exactly one request');
  const chartCount=await page.evaluate(()=>businessDashboard.chartCount);assert.ok(chartCount===2||chartCount===0);await page.evaluate(()=>initDashboard());assert.equal(requests.length,count+1,'Repeated init does nothing');
  // Genuine API failure must remove stale metric values, not replace them with zero.
  await page.route('**/api/dashboard/summary?*',route=>route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({success:false,message:'Dashboard temporarily unavailable'})}));await page.click('#dbiRefresh');await page.waitForFunction(()=>document.getElementById('dbiStatus').textContent.includes('temporarily unavailable'));assert.equal(await page.locator('[data-metric]').count(),0);assert.ok((await page.locator('#dbiKpis').innerText()).includes('Unable to load data'));await page.unroute('**/api/dashboard/summary?*');await page.click('#dbiRefresh');await page.waitForFunction(()=>document.getElementById('dbiStatus').textContent.includes('Updated'));
  // CDN outage uses real API-backed tabular values, with no invented chart data.
  const fallback=await context.newPage();await fallback.route('**/chart.umd.min.js',r=>r.abort());
  await fallback.goto('http://127.0.0.1:5000/dashboard.html',{waitUntil:'networkidle'});await fallback.waitForFunction(()=>document.getElementById('dbiStatus').textContent.includes('Updated'));
  assert.ok((await fallback.locator('#dbiSalesTable').innerText()).includes('Recorded values are shown below'));assert.equal(await fallback.evaluate(()=>businessDashboard.chartCount),0);await fallback.close();
  const restricted=await require('../utils/dashboardData').dashboardData({permissions:['dashboard.view']},{range:'all'});
  const restrictedPage=await context.newPage();await restrictedPage.route('**/api/dashboard/summary?*',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(restricted)}));
  await restrictedPage.goto('http://127.0.0.1:5000/dashboard.html',{waitUntil:'networkidle'});await restrictedPage.waitForFunction(()=>document.getElementById('dbiStatus').textContent.includes('Updated'));
  assert.equal(await restrictedPage.locator('[data-metric]').count(),0);assert.ok((await restrictedPage.locator('#dbiKpis').innerText()).includes('Access restricted'));assert.equal(await restrictedPage.locator('#dbiLoanCard').isVisible(),false);await restrictedPage.close();
  assert.deepEqual(errors,[]);await browser.close();
  const after=digest(await readDB());assert.deepEqual(after,before,'Verification performs no business record writes');const baseline=JSON.parse(fs.readFileSync('docs/dashboard/data-baseline.json'));assert.deepEqual(after,baseline,'Business records unchanged across deployment');
  const table=Object.entries(actual).map(([metric,mongoDB])=>({metric,mongoDB,api:s[mapping[metric]].data[metric],dashboard:ui[metric],result:'PASS'}));fs.writeFileSync('docs/dashboard/verification.json',JSON.stringify({verifiedAt:new Date(),range:'all',table,viewportChecks,chartCount,requests:'One initial request; one per refresh; repeated init ignored',regression:statuses,errors,businessRecordsUnchanged:true,additionalChecks:['401 without authentication','400 invalid dates','All implemented date ranges reconciled against actual document dates','CDN failure displays real data table','Restricted payload exposes no metrics in UI']},null,2));
  console.log(JSON.stringify({table,viewportChecks,chartCount,regression:statuses,errors,businessRecordsUnchanged:true,additionalChecks:['401 without authentication','400 invalid dates','All implemented date ranges reconciled against actual document dates','CDN failure displays real data table','Restricted payload exposes no metrics in UI']},null,2));
}
main().catch(e=>{console.error(e.stack);process.exitCode=1;}).finally(()=>mongoose.disconnect());
