const mongoose=require('mongoose');
const integer={type:Number,required:true,min:0,validate:Number.isSafeInteger};
const schema=new mongoose.Schema({company:{type:mongoose.Schema.Types.ObjectId,ref:'RewardCompany',required:true},type:{type:String,enum:['ADD','REMOVE'],required:true},quantity:integer,previousCount:integer,newCount:integer,note:{type:String,default:''},createdBy:{type:String,required:true},operationKey:{type:String,required:true,unique:true},fingerprint:{type:String,required:true}},{timestamps:true});
schema.index({company:1,createdAt:-1});
module.exports=mongoose.model('RewardTokenCountMovement',schema);
