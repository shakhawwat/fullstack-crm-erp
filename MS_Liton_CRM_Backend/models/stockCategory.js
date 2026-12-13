const mongoose = require('mongoose');

const stockCategorySchema = new mongoose.Schema({
  category_id: { type: String, required: true, unique: true, trim: true, index: true },
  name: { type: String, required: true, unique: true, trim: true, index: true },
  description: { type: String, default: '', trim: true },
  status: { type: String, enum: ['Active', 'Inactive'], default: 'Active', index: true },
  created_at: { type: Date, default: Date.now },
  updated_at: { type: Date, default: Date.now },
}, { timestamps: true });

stockCategorySchema.pre('validate', function(next){ if(!this.created_at) this.created_at = new Date(); this.updated_at = new Date(); next(); });
stockCategorySchema.pre('findOneAndUpdate', function(next){ const update=this.getUpdate()||{}; const body=update.$set||update; body.updated_at=new Date(); if(update.$set) update.$set=body; else Object.assign(update, body); this.setUpdate(update); next(); });
stockCategorySchema.virtual('id').get(function(){ return this._id.toString(); });
stockCategorySchema.set('toJSON', { virtuals:true, transform:(doc,ret)=>{ delete ret.__v; return ret; } });
module.exports = mongoose.model('StockCategory', stockCategorySchema);
