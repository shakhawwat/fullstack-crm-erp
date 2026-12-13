// Dashboard-only reads. Never synchronize or mutate business records here.
const { hasPermission } = require('../middleware/auth');
const loanService = require('./loanService');
const models = Object.fromEntries(['invoice','purchase','expense','salesReturn','customer','supplier','product','bankAccount','mobileAccount','mistri','rewardToken','loanPayment','rewardTokenTransaction'].map(name => [name, require('../models/' + name)]));
const DAY = 86400000, OFFSET = 21600000;
function periodFor(query = {}, now = new Date()) {
  const today = new Date(+now + OFFSET).toISOString().slice(0,10);
  const range = query.range || '7d';
  let from, to = today;
  if (range === '7d' || range === '30d') from = new Date(Date.parse(today) - (range === '7d' ? 6 : 29) * DAY).toISOString().slice(0,10);
  else if (range === 'month') from = today.slice(0,7) + '-01';
  else if (range === 'year') from = today.slice(0,4) + '-01-01';
  else if (range === 'custom') { from = query.from; to = query.to; }
  else if (range !== 'all') throw Object.assign(new Error('Unsupported date range'), { statusCode:400 });
  const valid = value => /^\d{4}-\d{2}-\d{2}$/.test(value || '') && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0,10) === value;
  if (range !== 'all' && (!valid(from) || !valid(to) || from > to || Date.parse(to) - Date.parse(from) > 366 * DAY)) throw Object.assign(new Error('Choose valid dates, in order, within 367 days'), { statusCode:400 });
  return { range, from:from || null, to:range === 'all' ? null : to, timezone:'Asia/Dhaka', bucket:range === 'year' || range === 'all' || (Date.parse(to)-Date.parse(from)>62*DAY) ? 'month' : 'day' };
}
function dateMatch(field, p) { return p.from ? { [field]:{ $gte:new Date(p.from + 'T00:00:00+06:00'), $lt:new Date(Date.parse(p.to + 'T00:00:00+06:00') + DAY) } } : {}; }
const num = field => ({ $ifNull:['$' + field,0] });
const sum = field => ({ $sum:num(field) });
const countIf = condition => ({ $sum:{ $cond:[condition,1,0] } });
async function group(Model, fields, match = {}) {
  const results = await Model.aggregate([{ $match:match }, { $group:{ _id:null, ...fields } }]);
  const result = results[0] || Object.fromEntries(Object.keys(fields).map(k=>[k,0])); delete result._id; return result;
}
async function flow(Model, dateField, amounts, p, extra = {}) {
  return Model.aggregate([{ $match:{ ...extra, ...dateMatch(dateField,p) } }, { $group:{ _id:{ $dateToString:{ date:'$'+dateField, format:p.bucket === 'month' ? '%Y-%m' : '%Y-%m-%d', timezone:'Asia/Dhaka' } }, ...Object.fromEntries(Object.entries(amounts).map(([k,v])=>[k,{ $sum:typeof v === 'string' ? num(v) : v }])) } }, { $sort:{ _id:1 } }]);
}
function mergeSeries(groups, p, fields) {
  const map = new Map();
  if (p.from) for (let time=Date.parse(p.from);time<=Date.parse(p.to);time+=DAY) {
    const key = new Date(time).toISOString().slice(0,p.bucket === 'month' ? 7 : 10);
    map.set(key,{date:key,...Object.fromEntries(fields.map(f=>[f,0]))});
  }
  for (const rows of groups) for (const row of rows) {
    if (!row._id) continue;
    if (!map.has(row._id)) map.set(row._id,{date:row._id,...Object.fromEntries(fields.map(f=>[f,0]))});
    for (const f of fields) map.get(row._id)[f] += Number(row[f] || 0);
  }
  return [...map.values()].sort((a,b)=>a.date.localeCompare(b.date));
}
async function dashboardData(user, query) {
  const p=periodFor(query), sections={}, jobs=[];
  const can = (...perms)=>perms.every(perm=>hasPermission(user,perm));
  function job(key, perms, read) {
    if (!can(...perms)) { sections[key]={state:'forbidden'}; return; }
    jobs.push((async()=>{try {sections[key]={state:'ready',data:await read()};} catch(err) {console.error('Dashboard section '+key+' failed:',err.name);sections[key]={state:'error',message:'Unable to load data'};}})());
  }
  job('sales',['sales.view'],async()=>{
    const [gross,returns] = await Promise.all([flow(models.invoice,'date',{grossSales:'amount'},p),flow(models.salesReturn,'returnDate',{salesReturns:'grossReturnAmount'},p,{status:'Completed'})]);
    const series=mergeSeries([gross,returns],p,['grossSales','salesReturns']).map(r=>({...r,netSales:r.grossSales-r.salesReturns}));
    const grossSales=series.reduce((s,r)=>s+r.grossSales,0),salesReturns=series.reduce((s,r)=>s+r.salesReturns,0);
    return {grossSales,salesReturns,netSales:grossSales-salesReturns,series};
  });
  job('purchases',['purchase.view'],()=>group(models.purchase,{purchases:sum('amount')},dateMatch('date',p)));
  job('expenses',['expense.view'],()=>group(models.expense,{expenses:sum('amount')},dateMatch('date',p)));
  job('customers',['customer.view'],()=>group(models.customer,{customerDue:sum('balance'),dueCount:{$sum:1}},{balance:{$gt:0}}));
  job('suppliers',['supplier.view'],()=>group(models.supplier,{supplierDue:sum('balance'),dueCount:{$sum:1}},{balance:{$gt:0}}));
  job('bank',['bank.view'],()=>group(models.bankAccount,{bankBalance:sum('currentBalance'),activeAccounts:{$sum:1}},{status:'Active'}));
  job('mobile',['mobile_banking.view'],()=>group(models.mobileAccount,{mobileBalance:sum('currentBalance'),activeAccounts:{$sum:1}},{status:'Active'}));
  job('loans',['loans.view'],()=>loanService.summary());
  job('stock',['stock.view'],async()=>{
    const active={$ne:['$status','Inactive']},out={$lte:[num('current_stock'),0]},low={$and:[{$gt:[num('current_stock'),0]},{$lte:[num('current_stock'),num('minimum_stock')]}]};
    return group(models.product,{totalProducts:{$sum:1},inactive:countIf({$eq:['$status','Inactive']}),outOfStock:countIf({$and:[active,out]}),lowStock:countIf({$and:[active,low]}),available:countIf({$and:[active,{$gt:[num('current_stock'),num('minimum_stock')]},{$gt:[num('current_stock'),0]}]})});
  });
  job('mistri',['mistri.view'],()=>group(models.mistri,{totalMistris:{$sum:1},memoReferences:{$sum:{$ifNull:['$memoReferenceCount',{$size:{$ifNull:['$rewards',[]]}}]}},mistriDue:sum('rewardBalanceAmount')}));
  job('tokens',['reward_tokens.view'],()=>group(models.rewardToken,{totalTokens:{$sum:1},available:countIf({$eq:['$status','Available']}),claimed:countIf({$eq:['$status','Claimed']}),redeemed:countIf({$eq:['$status','Redeemed']}),outstandingReward:{$sum:{$cond:[{$in:['$status',['Available','Claimed']]},num('rewardAmount'),0]}}}));
  job('cash',['sales.view','purchase.view','expense.view','loans.view'],async()=>{
    const [invoices,purchases,expenses,refunds,loans,invoicePayments] = await Promise.all([
      flow(models.invoice,'date',{cashIn:'paid'},p,{paymentLedgerEnabled:{$ne:true},$or:[{paymentMethod:'Cash'},{paymentMethod:{$exists:false}}]}), flow(models.purchase,'date',{cashOut:'paid'},p),
      flow(models.expense,'date',{cashOut:'amount'},p,{payment_method:'Cash',status:{$ne:'Unpaid'}}),
      flow(models.salesReturn,'returnDate',{cashOut:'refundAmount'},p,{status:'Completed',refundMethod:'Cash Refund'}),
      flow(models.loanPayment,'paymentDate',{cashIn:{$cond:[{$eq:['$paymentDirection','IN']},num('amount'),0]},cashOut:{$cond:[{$eq:['$paymentDirection','OUT']},num('amount'),0]}},p,{paymentMethod:'Cash'}),
      flow(require('../models/invoicePayment'),'paymentDate',{cashIn:'amount'},p,{paymentMethod:'Cash'})
    ]);
    const series=mergeSeries([invoices,purchases,expenses,refunds,loans,invoicePayments],p,['cashIn','cashOut']);
    const cashIn=series.reduce((s,r)=>s+r.cashIn,0),cashOut=series.reduce((s,r)=>s+r.cashOut,0);
    return {cashIn,cashOut,cashBalance:cashIn-cashOut,loanCashIn:loans.reduce((s,r)=>s+r.cashIn,0),loanCashOut:loans.reduce((s,r)=>s+r.cashOut,0),series};
  });
  const activitySources=[['invoice','sales.view','Invoice','invoices.html','customer','amount','date'],['purchase','purchase.view','Purchase','purchases.html','supplier','amount','date'],['salesReturn','sales_returns.view','Sales return','invoices.html#returns','customer','grossReturnAmount','returnDate'],['expense','expense.view','Expense','expenses.html','title','amount','date'],['loanPayment','loans.view','Loan movement','loans.html','paymentNumber','amount','paymentDate'],['rewardTokenTransaction','reward_tokens.view','Reward token','reward-tokens.html','action','rewardAmount','date']].filter(x=>can(x[1]) || x[0]==='salesReturn' && can('sales.view')); 
  job('activity',[],async()=>{
    const results=await Promise.allSettled(activitySources.map(async([model,perm,type,href,name,amount,date])=>{
      const rows=await models[model].find(dateMatch(date,p)).select(`${name} ${amount} ${date} createdAt`).sort({createdAt:-1,_id:-1}).limit(8).lean();
      return rows.map(r=>({id:model+':'+r._id,type,href,description:r[name] || type,amount:r[amount],date:r[date],time:r.createdAt || r[date]}));
    }));
    return {rows:results.filter(r=>r.status==='fulfilled').flatMap(r=>r.value).sort((a,b)=>new Date(b.time)-new Date(a.time)||b.id.localeCompare(a.id)).slice(0,12),partial:results.some(r=>r.status==='rejected'),sources:activitySources.length};
  });
  await Promise.all(jobs);
  if(can('sales.view','purchase.view','expense.view')) {
    sections.profit=Object.values({sales:sections.sales,purchases:sections.purchases,expenses:sections.expenses}).every(s=>s.state==='ready') ? {state:'ready',data:{grossProfit:sections.sales.data.netSales-sections.purchases.data.purchases,netProfit:sections.sales.data.netSales-sections.purchases.data.purchases-sections.expenses.data.expenses}} : {state:'error',message:'Unable to load data'};
  } else sections.profit={state:'forbidden'};
  return {success:true,generatedAt:new Date(),period:p,sections};
}
module.exports={dashboardData,periodFor,dateMatch,mergeSeries};
