const Invoice=require('../models/invoice'),Payment=require('../models/invoicePayment');
const matchDates=(field,start,end)=>{const q={};if(start||end){q[field]={};if(start)q[field].$gte=require('./invoiceService').date(start);if(end)q[field].$lt=new Date(+require('./invoiceService').date(end)+86400000);}return q;};
async function receipts({from,to,customer,method}={}){
 const [legacy,payments]=await Promise.all([Invoice.find({paymentLedgerEnabled:{$ne:true},paid:{$gt:0},...matchDates('date',from,to),...(customer?{customer}: {})}).select('id customer date paid paymentMethod').lean(),Payment.find({...matchDates('paymentDate',from,to),...(method?{paymentMethod:method}:{})}).populate('invoice','customer id').lean()]);
 return [...legacy.filter(r=>!method||(r.paymentMethod||'Cash')===method).map(r=>({date:r.date,customer:r.customer,method:r.paymentMethod||'Cash',amount:r.paid,reference:r.id})),...payments.filter(r=>r.invoice&&(!customer||r.invoice.customer===customer)).map(r=>({date:r.paymentDate,customer:r.invoice.customer,method:r.paymentMethod,amount:r.amount,reference:r.paymentNumber}))];
}
module.exports={receipts,matchDates};
