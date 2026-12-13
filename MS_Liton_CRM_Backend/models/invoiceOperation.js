const mongoose=require('mongoose');
const schema=new mongoose.Schema({key:{type:String,required:true,unique:true},hash:{type:String,required:true},action:String,invoice:{type:mongoose.Schema.Types.ObjectId,ref:'Invoice'},result:mongoose.Schema.Types.Mixed,before:mongoose.Schema.Types.Mixed,createdBy:String},{timestamps:true});
module.exports=mongoose.model('InvoiceOperation',schema);
