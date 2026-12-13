const mongoose = require('mongoose');

const roleSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, unique: true },
  description: { type: String, default: '', trim: true },
  loginEmail: { type: String, trim: true, lowercase: true, default: '', set: v => (!v ? '' : String(v).trim().toLowerCase()) },
  loginPhone: { type: String, trim: true, default: '', set: v => (!v ? '' : String(v).trim()) },
  defaultPasswordHash: { type: String, default: '', select: false },
  permissions: { type: [String], default: [] },
  status: { type: String, enum: ['Active', 'Inactive'], default: 'Active' },
}, { timestamps: true });

roleSchema.virtual('id').get(function () { return this._id.toString(); });
roleSchema.set('toJSON', {
  virtuals: true,
  transform: (doc, ret) => {
    ret.passwordSet = !!doc.defaultPasswordHash;
    delete ret.defaultPasswordHash;
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('Role', roleSchema);
