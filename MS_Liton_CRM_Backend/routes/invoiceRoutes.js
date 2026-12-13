const express=require('express');
const Invoice=require('../models/invoice');
const {validateObjectIdParam,n,parseQty}=require('../utils/api');
const {escapeRegex,pagination,pagedPayload,wantsPagination}=require('../utils/pagination');
const {hasPermission,requirePermission}=require('../middleware/auth');
const asyncHandler=require('../utils/asyncHandler');
const service=require('../utils/invoiceService');
const router=express.Router();
function dto(value,user){const result=JSON.parse(JSON.stringify(value));if(!hasPermission(user,'sales.buy_rate.view')){for(const it of result.items||[])delete it.purchase_price;for(const ret of result.returns||[])for(const it of ret.items||[])delete it.originalCostPrice;}return result;}
function filterFor(query){
 if(query.from&&query.to&&+service.date(query.from)>+service.date(query.to))throw service.error('Start date must precede end date');
 const filter={}; const search=String(query.search||'').trim();if(search){const rx=new RegExp(escapeRegex(search),'i');filter.$or=['id','customer','phone','mistriReferencePhone','mistriReferenceName','reference'].map(k=>({[k]:rx}));}
 if(query.from||query.to){filter.date={};if(query.from)filter.date.$gte=service.date(query.from);if(query.to)filter.date.$lt=new Date(+service.date(query.to)+86400000);}
 if(query.status==='Paid')filter.due={$lte:0};else if(query.status==='Partial'){filter.due={$gt:0};filter.paid={$gt:0};}else if(query.status==='Due'){filter.due={$gt:0};filter.paid={$lte:0};}
 if(query.customer)filter.customer=new RegExp('^'+escapeRegex(query.customer)+'$','i');
 if(query.mistri)filter.mistriReferenceName=new RegExp(escapeRegex(query.mistri),'i');
 if(query.paymentMethod)filter.paymentMethod=query.paymentMethod;
 return filter;
}
router.get('/lookups',asyncHandler(async(req,res)=>{
 if(!hasPermission(req.user,'sales.create')&&!hasPermission(req.user,'sales.edit'))throw service.error('Sales create or edit permission required',403);
 const type=req.query.type,search=String(req.query.search||'').slice(0,100),rx=new RegExp(escapeRegex(search),'i');let model,fields,filter={};
 if(type==='customers'){model=require('../models/customer');fields='name phone address balance';filter={$or:[{name:rx},{phone:rx}]};}
 else if(type==='products'){model=require('../models/product');fields='product_id barcode name brand category size color_name color_code unit sale_price current_stock minimum_stock status'+(hasPermission(req.user,'sales.buy_rate.view')?' purchase_price':'');filter={status:{$ne:'Inactive'},$or:[{name:rx},{barcode:rx},{product_id:rx}]};}
 else if(type==='mistris'){model=require('../models/mistri');fields='name phone';filter={$or:[{name:rx},{phone:rx}]};}
 else if(type==='banks'||type==='mobile'){const perm=type==='banks'?'bank.view':'mobile_banking.view';if(!hasPermission(req.user,perm))throw service.error('Account permission required',403);model=require('../models/'+(type==='banks'?'bankAccount':'mobileAccount'));fields=type==='banks'?'bankName accountName accountNumber':'provider accountName accountNumber';filter={status:'Active'};}
 else throw service.error('Unsupported lookup');
 if(type==='customers'&&req.query.phoneOnly==='true')filter={phone:rx};
 if(type==='customers'&&req.query.exactName==='true')filter={name:new RegExp('^'+escapeRegex(search)+'$','i')};
 if(type==='customers'&&req.query.exactPhone==='true')filter={phone:{$in:require('../utils/mistriLogin').phoneCandidates(search)}};
 if(type==='products'&&req.query.barcode){const barcode=String(req.query.barcode);if(barcode.length>128)throw service.error('Barcode is too long');filter={status:{$ne:'Inactive'},$or:[{barcode},{product_id:barcode}]};}
 if(req.query.id){if(!require('mongoose').isValidObjectId(req.query.id))throw service.error('Invalid selection');filter={_id:req.query.id};}
 res.json({success:true,data:await model.find(filter).select(fields).sort({name:1,_id:1}).limit(20).lean()});
}));
router.get('/print-access',requirePermission('sales.print'),asyncHandler(async(req,res)=>res.json({success:true})));
router.get('/',asyncHandler(async(req,res)=>{
 const filter=filterFor(req.query),returnedStatus=String(req.query.returnedStatus||'');
 if(returnedStatus&&!['None','Partial','Returned'].includes(returnedStatus))throw service.error('Invalid returned status');
 const join=[{$lookup:{from:require('../models/salesReturn').collection.name,let:{invoiceId:'$_id'},pipeline:[{$match:{$expr:{$eq:['$invoice','$$invoiceId']}}},{$group:{_id:null,returnedAmount:{$sum:{$cond:[{$eq:['$status','Completed']},'$grossReturnAmount',0]}},history:{$sum:1}}}],as:'returnSummary'}},{$addFields:{returnedAmount:{$ifNull:[{$arrayElemAt:['$returnSummary.returnedAmount',0]},0]},hasReturnHistory:{$gt:[{$ifNull:[{$arrayElemAt:['$returnSummary.history',0]},0]},0]}}},{$project:{returnSummary:0}}];
 const returnedMatch=returnedStatus==='None'?{returnedAmount:{$lte:0}}:returnedStatus==='Partial'?{$expr:{$and:[{$gt:['$returnedAmount',0]},{$lt:['$returnedAmount','$amount']}]}}:{$expr:{$and:[{$gt:['$returnedAmount',0]},{$gte:['$returnedAmount','$amount']}]}};
 // Return filters are applied by MongoDB before pagination and counts.
 if(returnedStatus){const pipeline=[{$match:filter},...join,{$match:returnedMatch},{$sort:{createdAt:-1,_id:-1}}];if(!wantsPagination(req))return res.json((await Invoice.aggregate(pipeline)).map(r=>dto(r,req.user)));const {page,limit,skip}=pagination(req);const [result]=await Invoice.aggregate([...pipeline,{$facet:{rows:[{$skip:skip},{$limit:limit+1}],count:[{$count:'total'}]}}]);return res.json(pagedPayload(result.rows.map(r=>dto(r,req.user)),page,limit,{total:result.count[0]?.total||0}));}
 if(!wantsPagination(req)){const rows=await Invoice.find(filter).sort({createdAt:-1,_id:-1});return res.json(rows.map(r=>dto(r,req.user)));}
 const {page,limit,skip}=pagination(req);const [rows,total]=await Promise.all([Invoice.aggregate([{$match:filter},{$sort:{createdAt:-1,_id:-1}},{$skip:skip},{$limit:limit+1},...join]),Invoice.countDocuments(filter)]);res.json(pagedPayload(rows.map(r=>dto(r,req.user)),page,limit,{total}));
}));
router.get('/:id/payments/:paymentId/receipt',validateObjectIdParam(),requirePermission('sales.print'),asyncHandler(async(req,res)=>{
 if(!require('mongoose').isValidObjectId(req.params.paymentId))throw service.error('Invalid payment receipt');
 const payment=await require('../models/invoicePayment').findOne({_id:req.params.paymentId,invoice:req.params.id}).populate('bankAccount','bankName accountName accountNumber').populate('mobileAccount','provider accountName accountNumber').lean();
 if(!payment)throw service.error('Payment receipt not found',404);
 const detail=await service.details(req.params.id);const invoice=Object.fromEntries(['_id','id','customer','phone','address','due','paid','total_payable','collectibleDue'].map(key=>[key,detail[key]]));
 res.json({success:true,invoice,payment});
}));
router.get('/:id/print',validateObjectIdParam(),requirePermission('sales.print'),asyncHandler(async(req,res)=>res.json(dto(await service.details(req.params.id),req.user))));
router.get('/:id',validateObjectIdParam(),asyncHandler(async(req,res)=>res.json(dto(await service.details(req.params.id),req.user))));
router.get('/:id/returnable-items', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const invoice = await Invoice.findById(req.params.id).lean();
  if (!invoice) return res.status(404).json({ success: false, error: 'Invoice not found' });
  const SalesReturn = require('../models/salesReturn');
  const Customer = require('../models/customer');
  const completedReturns = await SalesReturn.find({ invoice: invoice._id, status: 'Completed' }).lean();
  const returnedQtyByItem = new Map();
  completedReturns.forEach((ret) => {
    (ret.items || []).forEach((item) => {
      const key = String(item.invoiceItemId || item.barcode || item.product_id || item.productName || '');
      returnedQtyByItem.set(key, (returnedQtyByItem.get(key) || 0) + n(item.returnQty));
    });
  });
  const customer = invoice.invoiceOnlyCustomer ? null : await Customer.findOne({ name: new RegExp(`^${String(invoice.customer || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }).lean();
  const items = (invoice.items || []).map((item, idx) => {
    const soldQty = parseQty(item.qty);
    const key = String(item._id || item.barcode || item.product_id || item.name || idx);
    const alreadyReturnedQty = returnedQtyByItem.get(key) || returnedQtyByItem.get(String(item.name)) || 0;
    const remainingReturnableQty = Math.max(0, soldQty - alreadyReturnedQty);
    return {
      invoiceItemId: String(item._id || idx),
      productId: item.productId || null,
      product_id: item.product_id || '',
      productName: item.name,
      barcode: item.barcode || '',
      brand: item.brand || '',
      category: item.category || '',
      size: item.size || '',
      color_name: item.color_name || '',
      color_code: item.color_code || '',
      unit: item.unit || 'Piece',
      soldQty,
      alreadyReturnedQty,
      remainingReturnableQty,
      originalSalePrice: n(item.price),
      originalCostPrice: hasPermission(req.user,'sales.buy_rate.view') ? n(item.purchase_price) : null,
      canReturn: remainingReturnableQty > 0,
    };
  });
  res.json({
    success: true,
    data: {
      invoiceId: invoice._id,
      invoiceDisplayId: invoice.id || String(invoice._id),
      invoiceDate: invoice.date || invoice.createdAt,
      customer: invoice.customer,
      customerPhone: invoice.phone,
      customerAddress: invoice.address,
      customerCurrentDue: Math.max(0, n(customer?.balance)),
      invoiceAmount: n(invoice.amount),
      invoicePaid: n(invoice.paid),
      invoiceDue: n(invoice.due),
      items,
    },
  });
}));

router.post('/',asyncHandler(async(req,res)=>res.status(201).json(dto(await service.create(req),req.user))));
router.put('/:id',validateObjectIdParam(),asyncHandler(async(req,res)=>res.json(dto(await service.edit(req),req.user))));
router.post('/:id/payments',validateObjectIdParam(),requirePermission('sales.edit'),asyncHandler(async(req,res)=>res.status(201).json(dto(await service.pay(req),req.user))));
router.delete('/:id',validateObjectIdParam(),asyncHandler(async(req,res)=>res.json(await service.remove(req))));
module.exports=router;
