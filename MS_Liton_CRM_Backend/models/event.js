const mongoose = require('mongoose');

const sponsorSchema = new mongoose.Schema({
  type: { type: String, enum: ['Customer', 'Supplier', 'Mistri'], required: true },
  id: { type: String, default: '' },
  name: { type: String, default: '' },
  phone: { type: String, default: '' },
  category: { type: String, default: '' },
}, { _id: false });

const eventSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true },
  type: { type: String, default: 'General', trim: true },
  status: { type: String, enum: ['Upcoming', 'Completed', 'Expired'], default: 'Upcoming' },
  date: { type: String, required: true },
  time: { type: String, default: '' },
  location: { type: String, default: '', trim: true },
  description: { type: String, default: '', trim: true },
  eventPhoto: { type: String, default: '' },
  photo: { type: String, default: '' },
  sponsors: { type: [sponsorSchema], default: [] },
}, { timestamps: true });

eventSchema.virtual('id').get(function () { return this._id.toString(); });
eventSchema.set('toJSON', { virtuals: true, transform: (doc, ret) => { delete ret.__v; return ret; } });

module.exports = mongoose.model('Event', eventSchema);
