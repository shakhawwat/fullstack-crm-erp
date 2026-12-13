const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2 },
  email: {
    type: String,
    trim: true,
    lowercase: true,
    sparse: true,
    unique: true,
    default: undefined,
    set: v => (!v ? undefined : String(v).trim().toLowerCase())
  },
  phone: {
    type: String,
    trim: true,
    sparse: true,
    unique: true,
    default: undefined,
    set: v => (!v ? undefined : String(v).trim())
  },
  password: { type: String, default: '', select: false },
  role: { type: String, default: 'Viewer', trim: true },
  userType: { type: String, enum: ['staff', 'mistri'], default: 'staff', index: true },
  mistriId: { type: mongoose.Schema.Types.ObjectId, ref: 'Mistri', default: null, index: true },
  status: { type: String, enum: ['Active', 'Inactive'], default: 'Active' },
}, { timestamps: true });

userSchema.virtual('id').get(function () { return this._id.toString(); });
userSchema.set('toJSON', {
  virtuals: true,
  transform: (doc, ret) => {
    ret.passwordSet = !!doc.password;
    delete ret.password;
    delete ret.__v;
    return ret;
  },
});

module.exports = mongoose.model('User', userSchema);
