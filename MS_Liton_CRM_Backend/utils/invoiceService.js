// Invoice-specific business validation and atomic orchestration; existing balance/stock/account engines remain canonical.
const mongoose=require('mongoose'),crypto=require('crypto');
const Invoice=require('../models/invoice'),Payment=require('../models/invoicePayment'),Operation=require('../models/invoiceOperation'),Counter=require('../models/invoiceCounter');
const Customer=require('../models/customer'),Product=require('../models/product'),Mistri=require('../models/mistri'),SalesReturn=require('../models/salesReturn');
const {withTransaction,useSession}=require('./transaction'),{validateSaleStock,syncInvoiceStock}=require('./stock'),{recalcCustomerBalance,createCustomerRecord,validateCustomerData}=require('../routes/customerRoutes'),{syncMistriRewardsForInvoice}=require('./mistriRewards'),{hasPermission}=require('../middleware/auth');
const error=(message,statusCode=400)=>Object.assign(new Error(message),{statusCode});
const operator=user=>String(user.name||user.email||user._id||'');
const round=v=>Math.round((v+Number.EPSILON)*100)/100;
function number(value,label,{optional=false,negative=false}={}) {
  if(optional&&(value===undefined||value===null))return 0;
  if(typeof value!=='number'&&typeof value!=='string'||String(value).trim()===''||!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(String(value).trim()))throw error(label+' must be a valid number');
  const n=Number(value);if(!Number.isFinite(n)||Math.abs(n)>1e12||(!negative&&n<0))throw error(label+' is invalid');return n;
}
function date(value,label='Date'){
  if(!value)return new Date();
  if(/^\d{4}-\d{2}-\d{2}$/.test(String(value))){const d=new Date(value+'T00:00:00+06:00');if(Number.isNaN(+d)||new Date(+d+21600000).toISOString().slice(0,10)!==value)throw error(label+' is invalid');return d;}
  const d=new Date(value);if(Number.isNaN(+d))throw error(label+' is invalid');return d;
}
async function customerInfo(body,old,user,session){
  let customer;
  const explicitManual=body.customerMode==='manual'||(!body.customerMode&&old?.invoiceOnlyCustomer&&!body.customerId);
  const snapshot=(key,fallback)=>Object.hasOwn(body,key)?String(body[key]??'').trim()||null:fallback||null;
  const validateSnapshot=()=>{const errors=validateCustomerData({phone:body.phone});if(errors.length)throw error(errors.join(', '));};
  validateSnapshot();
  if(body.customerId){if(!mongoose.isValidObjectId(body.customerId))throw error('Select a valid customer');customer=await useSession(Customer.findById(body.customerId),session);if(!customer)throw error('Selected customer no longer exists',404);}
  else if(!explicitManual&&body.customer){const exact=new RegExp('^'+require('./pagination').escapeRegex(String(body.customer).trim())+'$','i');const rows=await useSession(Customer.find({name:exact}).limit(2),session);if(rows.length>1)throw error('This customer name is ambiguous. Use a unique customer record.',409);customer=rows[0];}
  if(!customer&&explicitManual){
    const name=String(body.customer||'').trim();if(!name)throw error('Customer name is required');
    if(body.addToCustomerList===true){
      if(old)throw error('Select an existing customer when editing; adding a new customer is available on Create Invoice only');
      if(!hasPermission(user,'customer.create'))throw error('Customer create permission required',403);
      const phone=String(body.phone||'').trim();if(!phone)throw error('Phone is required to add a customer');
      const candidates=require('./mistriLogin').phoneCandidates(phone);
      if(await useSession(Customer.exists({phone:{$in:candidates}}),session))throw error('Customer already exists. Use Existing Customer before saving.',409);
      if(await useSession(Customer.exists({name:new RegExp('^'+require('./pagination').escapeRegex(name)+'$','i')}),session))throw error('This customer name already exists. Select the existing customer to keep due tracking safe.',409);
      customer=await createCustomerRecord({name,phone,address:snapshot('address',null),openingBalance:0},session);
    }else return {customer:name,customerId:null,invoiceOnlyCustomer:true,phone:snapshot('phone',old?.phone),address:snapshot('address',old?.address),prev_due:0};
  }
  if(!customer){if(old&&String(body.customer||'')===old.customer)return {customer:old.customer,customerId:old.customerId,invoiceOnlyCustomer:Boolean(old.invoiceOnlyCustomer),phone:snapshot('phone',old.phone),address:snapshot('address',old.address),prev_due:old.prev_due};throw error('Choose an existing customer or enter a one-time customer');}
  const sameNames=await useSession(Customer.countDocuments({name:new RegExp('^'+require('./pagination').escapeRegex(customer.name)+'$','i')}),session);if(sameNames>1)throw error('Duplicate customer names cannot safely use the current balance engine',409);
  const unchanged=old&&!old.invoiceOnlyCustomer&&String(old.customer).trim().toLowerCase()===customer.name.trim().toLowerCase();
  return {customer:customer.name,customerId:customer._id,invoiceOnlyCustomer:false,phone:snapshot('phone',old?.phone??customer.phone),address:snapshot('address',old?.address??customer.address),prev_due:unchanged?old.prev_due:round(customer.balance||0)};
}
async function normalize(body,old,user,session){
  const customer=await customerInfo(body,old,user,session);
  const raw=Array.isArray(body.items)?body.items:[];if(raw.length>200)throw error('At most 200 item lines are supported');
  const items=[];
  for(const it of raw){
    if(!String(it.name||'').trim())throw error('Every item needs a name');
    const qty=number(it.qty,'Quantity');if(qty<=0)throw error('Quantity must be greater than zero');const price=number(it.price,'Sale price');
    const item={name:String(it.name).trim(),qty,price};
    if(it._id&&old?.items?.some(x=>String(x._id)===String(it._id)))item._id=it._id;
    // A catalog reference must resolve exactly; never fall back to a similarly named product.
    if(it.product_id||it.barcode){
      const filter=it.product_id?mongoose.isValidObjectId(it.product_id)?{$or:[{_id:it.product_id},{product_id:String(it.product_id)}]}:{product_id:String(it.product_id)}:{barcode:String(it.barcode)};
      const product=await useSession(Product.findOne(filter),session);if(!product||product.status==='Inactive')throw error('Selected stock product is missing or inactive');
      Object.assign(item,...['product_id','barcode','brand','category','category_id','size','size_id','color_name','color_code','unit'].map(k=>({[k]:product[k]||''})),{name:product.name,purchase_price:old?.items?.find(x=>String(x._id)===String(it._id)&&x.product_id===product.product_id)?.purchase_price??product.purchase_price??0,current_stock:product.current_stock||0});
    }else for(const key of ['brand','category','size','color_name','color_code','unit'])item[key]=String(it[key]||'');
    items.push(item);
  }
  const subtotal=round(items.reduce((a,it)=>a+it.qty*it.price,0)),discount=round(number(body.discount,'Discount',{optional:true}));if(!Number.isFinite(subtotal)||subtotal>1e12)throw error('Subtotal exceeds supported monetary limits');if(discount>subtotal)throw error('Discount cannot exceed subtotal');
  const paid=old&&old.paymentLedgerEnabled?round(old.paid):round(number(body.paid,'Paid amount',{optional:true}));
  if(old&&old.paymentLedgerEnabled&&body.paid!==undefined&&round(number(body.paid,'Paid amount'))!==paid)throw error('Use Record Payment; historical paid amounts cannot be overwritten',409);
  const paymentOnly=body.paymentOnly===true||(!old&&subtotal===0&&paid>0)||Boolean(old?.paymentOnly);
  if(!items.length&&!paymentOnly)throw error('Add at least one item');
  if(paymentOnly&&subtotal!==0)throw error('Payment-only records cannot contain sale amounts');
  if(paymentOnly&&items.some(it=>it.product_id||it.barcode))throw error('Payment-only records cannot affect stock');
  if(paymentOnly&&paid<=0)throw error('Payment-only amount must be greater than zero');
  const amount=round(subtotal-discount),total_payable=round(amount+customer.prev_due);
  if(!old&&paid>Math.max(0,total_payable)&&body.allowAdvance!==true)throw error('Paid exceeds total payable. Explicit advance confirmation is required');
  if(old&&paid>Math.max(0,total_payable)&&paid>old.paid)throw error('Use Record Payment for an advance');
  if(customer.invoiceOnlyCustomer){
    if(paymentOnly)throw error('Select an existing customer for due collection');
    if(paid<total_payable)throw error('This invoice has an outstanding due. Add this customer to the Customer List or select an existing customer so the due can be tracked.');
    if(paid>total_payable)throw error('Select or add a customer to track advance credit.');
  }
  let mistri=null;
  if(!paymentOnly){if(body.mistriReference){if(!mongoose.isValidObjectId(body.mistriReference))throw error('Select a valid Mistri');mistri=await useSession(Mistri.findById(body.mistriReference),session);if(!mistri)throw error('Mistri not found');}
    else {const phone=String(body.mistriReferencePhone||body.referenceMistriPhone||'').replace(/\D/g,'');if(phone){const {phoneCandidates}=require('./mistriLogin');const rows=await useSession(Mistri.find({phone:{$in:phoneCandidates(phone)}}).limit(2),session);if(rows.length!==1)throw error('Mistri phone must match exactly one existing Mistri');mistri=rows[0];}}
  }
  return {...customer,items,subtotal,discount,amount,total_payable,paid,due:paymentOnly?0:Math.max(0,round(total_payable-paid)),isPaid:paymentOnly||total_payable-paid<=0,paymentOnly,paymentMethod:body.paymentMethod||old?.paymentMethod||'Cash',mistriReference:mistri?mistri._id:null,mistriReferencePhone:mistri?.phone||null,referenceMistriPhone:mistri?.phone||null,mistriReferenceName:mistri?.name||null,referenceMistriName:mistri?.name||null,date:date(body.date||old?.date),notes:String(body.notes||''),reference:String(body.reference||''),updatedBy:operator(user)};
}
async function recordPayment(invoice,body,amount,kind,user,session){
  const method=body.paymentMethod||'Cash';if(!['Cash','Bank','Mobile Banking'].includes(method))throw error('Choose an implemented payment method');
  const payment=new Payment({invoice:invoice._id,paymentNumber:'IP-'+new mongoose.Types.ObjectId(),kind,amount,paymentDate:date(body.paymentDate||(kind==='PAYMENT'?new Date():invoice.date)),paymentMethod:method,reference:String(body.reference||''),notes:String(body.notes||''),createdBy:operator(user)});
  if(method!=='Cash'){
    const isBank=method==='Bank',key=isBank?'bankAccount':'mobileAccount',permission=isBank?'bank.view':'mobile_banking.view';
    if(!hasPermission(user,permission))throw error('You cannot access this payment account',403);
    if(!mongoose.isValidObjectId(body[key]))throw error('Select a valid account');
    const model=require('../models/'+(isBank?'bankAccount':'mobileAccount')),account=await useSession(model.findById(body[key]),session);if(!account||account.status!=='Active')throw error('Account must exist and be active');payment[key]=account._id;
    const txBody={type:'Credit',amount,date:payment.paymentDate,referenceNo:payment.paymentNumber,description:'Invoice payment '+invoice.id,createdBy:operator(user),updatedBy:operator(user),note:payment.notes};
    if(isBank){const Tx=require('../models/bankTransaction');const tx=new Tx({...txBody,bankAccount:account._id,paymentMethod:'Bank'});await tx.save({session});payment.bankTransaction=tx._id;const updated=await require('../routes/bankRoutes').recalculateAccount(account._id,session);tx.balanceAfter=updated.currentBalance;await tx.save({session});}
    else {const Tx=require('../models/mobileTransaction');const tx=new Tx({...txBody,account:account._id,category:'Receive Money',charge:0,counterpartyName:invoice.customer,counterpartyNumber:invoice.phone||''});await tx.save({session});payment.mobileTransaction=tx._id;await require('../routes/mobileBankingRoutes').recalculateMobileAccount(account._id,session);}
  }
  await payment.save({session});return payment;
}
function collectibleDue(invoice,customerBalance,returns){
  const adjustment=returns.filter(r=>r.status==='Completed').reduce((a,r)=>a+(r.dueAdjustment||0)+(r.storeCreditAmount||0),0);
  return Math.max(0,Math.min(round(invoice.total_payable-invoice.paid-adjustment),customerBalance??invoice.due));
}
async function details(id,session=null){
  const invoice=await useSession(Invoice.findById(id).lean(),session);if(!invoice)throw error('Invoice not found',404);
  const [returns,payments,customer,products,mistri]=await Promise.all([useSession(SalesReturn.find({invoice:id}).select('returnNumber status grossReturnAmount dueAdjustment storeCreditAmount refundAmount refundMethod items returnDate').lean(),session),useSession(Payment.find({invoice:id}).sort({paymentDate:1,_id:1}).populate('bankAccount','bankName accountName accountNumber').populate('mobileAccount','provider accountName accountNumber').lean(),session),invoice.invoiceOnlyCustomer?Promise.resolve(null):useSession(Customer.findOne(invoice.customerId?{_id:invoice.customerId}:{name:new RegExp('^'+require('./pagination').escapeRegex(invoice.customer)+'$','i')}).select('balance').lean(),session),useSession(Product.find({product_id:{$in:invoice.items.map(it=>it.product_id).filter(Boolean)}}).select('product_id current_stock').lean(),session),invoice.mistriReference?useSession(Mistri.findById(invoice.mistriReference).select('rewards').lean(),session):(invoice.mistriReferencePhone||invoice.referenceMistriPhone)?useSession(Mistri.findOne({phone:{$in:require('./mistriLogin').phoneCandidates(invoice.mistriReferencePhone||invoice.referenceMistriPhone)}}).select('rewards').lean(),session):Promise.resolve(null)]);
  const completed=returns.filter(r=>r.status==='Completed'),returnedAmount=round(completed.reduce((a,r)=>a+r.grossReturnAmount,0));
  const reward=mistri?.rewards?.find(r=>String(r.invoiceId)===String(invoice._id));
  return {...invoice,collectibleDue:collectibleDue(invoice,customer?.balance,returns),stockCurrent:Object.fromEntries(products.map(p=>[p.product_id,p.current_stock])),mistriReward:reward?{points:reward.points,rewardAmount:reward.rewardAmount}:null,payments,returns,returnedAmount,netSale:round(invoice.amount-returnedAmount),resolvedCustomerId:customer?._id||null,customerBalance:customer?.balance??null,hasHistory:returns.length>0||invoice.paid>0||payments.length>0,returnedQuantities:Object.fromEntries(completed.flatMap(r=>r.items).reduce((map,it)=>{const k=String(it.invoiceItemId);map.set(k,(map.get(k)||0)+it.returnQty);return map;},new Map()))};
}
async function mutate(req,action,work){
  const supplied=req.headers['idempotency-key']||req.body.clientRequestId;
  if(supplied&&!/^[a-zA-Z0-9_-]{8,128}$/.test(supplied))throw error('Invalid idempotency key');
  const key=String(req.user._id)+':'+(supplied||new mongoose.Types.ObjectId()),hash=crypto.createHash('sha256').update(JSON.stringify([action,req.params.id||'',req.body])).digest('hex');
  const previous=async session=>{const found=await useSession(Operation.findOne({key}).lean(),session);if(found&&found.hash!==hash)throw error('Idempotency key belongs to a different request',409);return found;};
  let receipt=await previous(null);
  if(!receipt)try {receipt=await withTransaction(async session=>{if(!session)throw error('Invoice writes require MongoDB transaction support',503);const found=await previous(session);if(found)return found;const result=await work(session);const doc=new Operation({key,hash,action,invoice:result.invoice?._id||req.params.id,result:result.response,before:result.before,createdBy:operator(req.user)});await doc.save({session});return doc;});}
  catch(e){if(e.code!==11000)throw e;receipt=await previous(null);if(!receipt)throw error(e.keyPattern?.phone?'Customer already exists. Use Existing Customer before saving.':'Invoice number or operation already exists',409);}
  return receipt.result;
}
async function create(req){return mutate(req,'create',async session=>{
  const body=await normalize(req.body,null,req.user,session);await validateSaleStock(body,null,session);
  const day=new Date(Date.now()+21600000).toISOString().slice(0,10).replace(/-/g,'');const counter=await Counter.findOneAndUpdate({_id:day},{$inc:{value:1}},{new:true,upsert:true,session});
  const invoice=new Invoice({...body,id:'INV-'+day+'-'+String(counter.value).padStart(4,'0'),paymentLedgerEnabled:true,createdBy:operator(req.user)});await invoice.save({session});
  if(invoice.paid>0)await recordPayment(invoice,req.body,invoice.paid,'INITIAL',req.user,session);
  await syncInvoiceStock(null,invoice,req.user,session);if(!invoice.invoiceOnlyCustomer)await recalcCustomerBalance(invoice.customer,session);await syncMistriRewardsForInvoice(invoice,session);
  return {invoice,response:await details(invoice._id,session)};
});}
async function edit(req){return mutate(req,'edit',async session=>{
  const invoice=await Invoice.findById(req.params.id).session(session);if(!invoice)throw error('Invoice not found',404);const before=invoice.toObject();
  if(await useSession(SalesReturn.exists({invoice:invoice._id}),session))throw error('Invoices with return history cannot be edited',409);
  if(before.paymentOnly)throw error('Payment-only records are immutable financial history',409);
  if(req.body.expectedUpdatedAt&&+new Date(req.body.expectedUpdatedAt)!==+new Date(before.updatedAt))throw error('Invoice changed since this editor opened. Reload before saving.',409);
  before.stockMovements=await useSession(require('../models/stockMovement').find({reference_no:invoice.id}).lean(),session);
  if(req.body.paid!==undefined&&round(number(req.body.paid,'Paid amount'))!==round(before.paid))throw error('Use Record Payment; paid totals cannot be edited',409);
  const body=await normalize({...before,...req.body},before,req.user,session);
  if(before.paid>0&&(body.customer!==before.customer||body.paid!==before.paid||body.paymentMethod!==before.paymentMethod))throw error('Paid history cannot be moved or overwritten',409);
  if(before.paid>Math.max(0,body.total_payable)&&body.total_payable<before.total_payable)throw error('Edited total cannot be lower than recorded payments',409);
  await validateSaleStock(body,before,session);Object.assign(invoice,body);await invoice.save({session});await syncInvoiceStock(before,invoice,req.user,session);
  if(!before.invoiceOnlyCustomer)await recalcCustomerBalance(before.customer,session);if(!body.invoiceOnlyCustomer&&(body.customer!==before.customer||before.invoiceOnlyCustomer))await recalcCustomerBalance(body.customer,session);
  await syncMistriRewardsForInvoice(before,session);if(String(before.mistriReference||before.mistriReferencePhone)!==String(invoice.mistriReference||invoice.mistriReferencePhone))await syncMistriRewardsForInvoice(invoice,session);
  return {invoice,before,response:await details(invoice._id,session)};
});}
async function pay(req){return mutate(req,'payment',async session=>{
  const invoice=await Invoice.findById(req.params.id).session(session);if(!invoice)throw error('Invoice not found',404);if(invoice.paymentOnly)throw error('Select a sale invoice or create a separate due collection');if(invoice.invoiceOnlyCustomer)throw error('One-time invoices are fully settled. Select or add a customer to track further payments or advance credit.');
  const amount=round(number(req.body.amount,'Payment amount'));if(amount<=0)throw error('Payment must be greater than zero');
  const detail=await details(invoice._id,session);const available=detail.collectibleDue;if(amount>available&&req.body.allowAdvance!==true)throw error('Payment exceeds remaining due');
  const before=invoice.toObject();if(!invoice.paymentLedgerEnabled){if(invoice.paid>0)await recordPayment(invoice,{paymentMethod:'Cash',paymentDate:invoice.date,notes:'Legacy paid total; settlement history unavailable'},invoice.paid,'LEGACY',req.user,session);invoice.paymentLedgerEnabled=true;}
  await recordPayment(invoice,req.body,amount,'PAYMENT',req.user,session);invoice.paid=round(invoice.paid+amount);invoice.due=Math.max(0,round(invoice.total_payable-invoice.paid));invoice.isPaid=invoice.due<=0;invoice.updatedBy=operator(req.user);await invoice.save({session});if(!invoice.invoiceOnlyCustomer)await recalcCustomerBalance(invoice.customer,session);
  return {invoice,before,response:await details(invoice._id,session)};
});}
async function remove(req){return mutate(req,'delete',async session=>{
  const invoice=await Invoice.findById(req.params.id).session(session);if(!invoice)throw error('Invoice not found',404);const before=invoice.toObject();
  if(invoice.paid>0||await useSession(Payment.exists({invoice:invoice._id}),session)||await useSession(SalesReturn.exists({invoice:invoice._id}),session))throw error('Paid invoices or invoices with return/payment history cannot be deleted',409);
  const mistri=invoice.mistriReference?await useSession(Mistri.findById(invoice.mistriReference),session):invoice.mistriReferencePhone?await useSession(Mistri.findOne({phone:{$in:require('./mistriLogin').phoneCandidates(invoice.mistriReferencePhone)}}),session):null;if(mistri?.payments?.length)throw error('Paid Mistri reward history protects this invoice',409);
  before.stockMovements=await useSession(require('../models/stockMovement').find({reference_no:invoice.id}).lean(),session);
  await syncInvoiceStock(before,null,req.user,session);await Invoice.deleteOne({_id:invoice._id}).session(session);if(!invoice.invoiceOnlyCustomer)await recalcCustomerBalance(invoice.customer,session);await syncMistriRewardsForInvoice(before,session);
  return {invoice,before,response:{success:true,message:'Unpaid invoice deleted; audit snapshot retained',id:String(invoice._id)}};
});}
module.exports={create,edit,pay,remove,details,number,date,error,round};
