const mongoose = require('mongoose');

const stockSizeSchema = new mongoose.Schema({
  size_id: { type: String, required: true, unique: true, trim: true, index: true },
  name: { type: String, required: true, unique: true, trim: true, index: true },
  unit_type: { type: String, default: 'Litre', trim: true },
  status: { type: String, enum: ['Active', 'Inactive'], default: 'Active', index: true },
  created_at: { type: Date, default: Date.now },
  updated_at: { type: Date, default: Date.now },
}, { timestamps: true });

stockSizeSchema.pre('validate', function(next){ if(!this.created_at) this.created_at = new Date(); this.updated_at = new Date(); next(); });
stockSizeSchema.pre('findOneAndUpdate', function(next){ const update=this.getUpdate()||{}; const body=update.$set||update; body.updated_at=new Date(); if(update.$set) update.$set=body; else Object.assign(update, body); this.setUpdate(update); next(); });
stockSizeSchema.virtual('id').get(function(){ return this._id.toString(); });
stockSizeSchema.set('toJSON', { virtuals:true, transform:(doc,ret)=>{ delete ret.__v; return ret; } });
module.exports = mongoose.model('StockSize', stockSizeSchema);
