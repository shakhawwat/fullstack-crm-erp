const express = require('express');
const bcrypt = require('bcryptjs');
const User = require('../models/user');
const Role = require('../models/role');
const { validateObjectIdParam } = require('../utils/api');
const asyncHandler = require('../utils/asyncHandler');
const { isAdminRole } = require('../config/permissions');
const { escapeRegex, wantsPagination, pagination, pagedPayload } = require('../utils/pagination');

const router = express.Router();

function publicUser(user) {
  const obj = user.toJSON ? user.toJSON() : user;
  return { ...obj, password: obj.passwordSet ? 'Password set' : '' };
}

async function hashOrRolePassword(reqBody, existingUser = null) {
  const typed = reqBody.password;
  if (typed) return bcrypt.hash(String(typed), 10);
  if (existingUser?.password) return existingUser.password;
  if (reqBody.role) {
    const safeRole = String(reqBody.role).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const role = await Role.findOne({ name: new RegExp(`^${safeRole}$`, 'i') }).select('+defaultPasswordHash');
    if (role?.defaultPasswordHash) return role.defaultPasswordHash;
  }
  return existingUser?.password || '';
}

async function hasAnotherActiveAdmin(excludeId = null) {
  const query = { role: new RegExp('^admin$', 'i'), status: { $ne: 'Inactive' } };
  if (excludeId) query._id = { $ne: excludeId };
  return (await User.countDocuments(query)) > 0;
}

router.get('/', asyncHandler(async (req, res) => {
  if (!wantsPagination(req)) {
    const users = await User.find().select('+password').sort({ createdAt: -1 });
    return res.json(users.map(publicUser));
  }
  const { page, limit, skip } = pagination(req);
  const search = String(req.query.search || '').trim();
  const rx = search ? new RegExp(escapeRegex(search), 'i') : null;
  const filter = rx ? { $or: [{ name: rx }, { email: rx }, { phone: rx }, { role: rx }, { status: rx }] } : {};
  const rows = await User.find(filter).select('+password').sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit + 1);
  const payload = pagedPayload(rows, page, limit);
  payload.data = payload.data.map(publicUser);
  res.json(payload);
}));

router.get('/:id', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id).select('+password');
  if (!user) return res.status(404).json({ success: false, error: 'User not found' });
  res.json(publicUser(user));
}));

router.post('/', asyncHandler(async (req, res) => {
  const { name, email, phone, role = 'Viewer', status = 'Active' } = req.body;
  if (!name) return res.status(400).json({ success: false, error: 'User name is required' });
  if (!String(email || '').trim() && !String(phone || '').trim()) return res.status(400).json({ success: false, error: 'Email or phone is required' });
  const roleRow = await Role.findOne({ name: new RegExp(`^${String(role).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'), status: { $ne: 'Inactive' } });
  if (!roleRow) return res.status(400).json({ success: false, error: 'Please select an active role' });
  const body = { name, email, phone, role, status };
  const passwordHash = await hashOrRolePassword(req.body);
  if (passwordHash) body.password = passwordHash;
  const user = await User.create(body);
  res.status(201).json(publicUser(user));
}));

router.put('/:id', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const existing = await User.findById(req.params.id).select('+password');
  if (!existing) return res.status(404).json({ success: false, error: 'User not found' });
  const body = {
    name: req.body.name,
    email: req.body.email,
    phone: req.body.phone,
    role: req.body.role,
    status: req.body.status,
  };
  Object.keys(body).forEach(k => body[k] === undefined && delete body[k]);

  const finalEmail = body.email !== undefined ? String(body.email || '').trim() : String(existing.email || '').trim();
  const finalPhone = body.phone !== undefined ? String(body.phone || '').trim() : String(existing.phone || '').trim();
  if (!finalEmail && !finalPhone) {
    return res.status(400).json({ success: false, error: 'Email or phone is required' });
  }

  if (body.role) {
    const safeRole = String(body.role).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const roleRow = await Role.findOne({ name: new RegExp(`^${safeRole}$`, 'i'), status: { $ne: 'Inactive' } });
    if (!roleRow) return res.status(400).json({ success: false, error: 'Please select an active role' });
    body.role = roleRow.name;
  }

  if (isAdminRole(existing.role)) {
    const changingAwayFromAdmin = body.role && !isAdminRole(body.role);
    const deactivatingAdmin = String(body.status || '').toLowerCase() === 'inactive';
    if ((changingAwayFromAdmin || deactivatingAdmin) && !(await hasAnotherActiveAdmin(existing._id))) {
      return res.status(400).json({ success: false, error: 'At least one active Main Admin must remain' });
    }
  }
  if (isAdminRole(body.role)) body.status = 'Active';
  const passwordHash = await hashOrRolePassword(req.body, existing);
  if (passwordHash) body.password = passwordHash;
  const user = await User.findByIdAndUpdate(req.params.id, body, { new: true, runValidators: true }).select('+password');
  res.json(publicUser(user));
}));

router.delete('/:id', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) return res.status(404).json({ success: false, error: 'User not found' });
  if (isAdminRole(user.role) && !(await hasAnotherActiveAdmin(user._id))) {
    return res.status(400).json({ success: false, error: 'At least one active Main Admin must remain' });
  }
  await User.findByIdAndDelete(req.params.id);
  res.json({ success: true, message: 'User deleted successfully', id: req.params.id });
}));

module.exports = router;
