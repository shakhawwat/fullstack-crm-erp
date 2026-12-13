const express = require('express');
const Event = require('../models/event');
const { validateObjectIdParam, cleanString } = require('../utils/api');
const asyncHandler = require('../utils/asyncHandler');
const { escapeRegex, wantsPagination, pagination, pagedPayload } = require('../utils/pagination');

const router = express.Router();

function normalizeSponsors(sponsors) {
  if (!Array.isArray(sponsors)) return [];
  return sponsors.map(sp => ({
    type: ['Customer', 'Supplier', 'Mistri'].includes(sp.type) ? sp.type : cleanString(sp.type || 'Customer'),
    id: cleanString(sp.id),
    name: cleanString(sp.name),
    phone: cleanString(sp.phone),
    category: cleanString(sp.category),
  })).filter(sp => sp.name || sp.id);
}

function normalizeEvent(body) {
  const eventPhoto = cleanString(body.eventPhoto || body.photo || body.event_photo || body.image || '');
  return {
    title: cleanString(body.title),
    type: cleanString(body.type || 'General'),
    status: cleanString(body.status || 'Upcoming'),
    date: cleanString(body.date || new Date().toISOString().slice(0, 10)),
    time: cleanString(body.time),
    location: cleanString(body.location),
    description: cleanString(body.description),
    eventPhoto,
    photo: eventPhoto,
    sponsors: normalizeSponsors(body.sponsors),
  };
}

router.get('/summary', asyncHandler(async (req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const [totalEvents, completedEvents, upcomingEvents] = await Promise.all([
    Event.countDocuments({}),
    Event.countDocuments({ status: /^completed$/i }),
    Event.countDocuments({ status: { $not: /^completed$/i }, date: { $gte: today } })
  ]);
  res.json({ success: true, data: { totalEvents, completedEvents, upcomingEvents } });
}));

router.get('/', asyncHandler(async (req, res) => {
  if (!wantsPagination(req)) {
    const events = await Event.find().sort({ date: 1, time: 1, createdAt: -1 });
    return res.json(events);
  }
  const { page, limit, skip } = pagination(req);
  const search = String(req.query.search || '').trim();
  const rx = search ? new RegExp(escapeRegex(search), 'i') : null;
  const filter = rx ? { $or: [{ title: rx }, { type: rx }, { location: rx }, { status: rx }, { description: rx }, { 'sponsors.name': rx }, { 'sponsors.phone': rx }, { 'sponsors.category': rx }] } : {};
  const rows = await Event.find(filter).sort({ date: 1, time: 1, createdAt: -1 }).skip(skip).limit(limit + 1).lean();
  res.json(pagedPayload(rows, page, limit));
}));

router.get('/:id', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const event = await Event.findById(req.params.id);
  if (!event) return res.status(404).json({ success: false, error: 'Event not found' });
  res.json(event);
}));

router.post('/', asyncHandler(async (req, res) => {
  const body = normalizeEvent(req.body);
  if (!body.title) return res.status(400).json({ success: false, error: 'Event title is required' });
  const event = await Event.create(body);
  res.status(201).json(event);
}));

router.put('/:id', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const body = normalizeEvent(req.body);
  const event = await Event.findByIdAndUpdate(req.params.id, body, { new: true, runValidators: true });
  if (!event) return res.status(404).json({ success: false, error: 'Event not found' });
  res.json(event);
}));

router.patch('/:id/members', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const sponsors = normalizeSponsors(req.body.sponsors);
  const event = await Event.findByIdAndUpdate(req.params.id, { sponsors }, { new: true, runValidators: true });
  if (!event) return res.status(404).json({ success: false, error: 'Event not found' });
  res.json(event);
}));

router.patch('/:id/complete', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const event = await Event.findByIdAndUpdate(req.params.id, { status: 'Completed' }, { new: true, runValidators: true });
  if (!event) return res.status(404).json({ success: false, error: 'Event not found' });
  res.json(event);
}));

router.delete('/:id', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const deleted = await Event.findByIdAndDelete(req.params.id);
  if (!deleted) return res.status(404).json({ success: false, error: 'Event not found' });
  res.json({ success: true, message: 'Event deleted successfully', id: req.params.id });
}));

module.exports = router;
