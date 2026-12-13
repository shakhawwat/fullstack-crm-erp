const express = require('express');
const bcrypt = require('bcryptjs');
const Role = require('../models/role');
const User = require('../models/user');
const { validateObjectIdParam } = require('../utils/api');
const asyncHandler = require('../utils/asyncHandler');
const { ALL_PERMISSIONS, isAdminRole } = require('../config/permissions');
const { escapeRegex: paginationEscapeRegex, wantsPagination, pagination, pagedPayload } = require('../utils/pagination');

const router = express.Router();

function rolePublic(role) {
  const obj = role.toJSON ? role.toJSON() : role;
  return { ...obj, defaultPassword: obj.passwordSet ? 'Password set' : '' };
}

function escapeRegex(value) {
  return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function cleanRoleBody(reqBody, existingName = '') {
  const roleName = reqBody.name || existingName;
  const adminRole = isAdminRole(roleName) || isAdminRole(existingName);
  return {
    name: adminRole ? 'Admin' : reqBody.name,
    description: reqBody.description || (adminRole ? 'Main Admin - full access to all CMS sections' : ''),
    loginEmail: reqBody.loginEmail || reqBody.email || '',
    loginPhone: reqBody.loginPhone || reqBody.phone || '',
    permissions: adminRole ? ALL_PERMISSIONS : (Array.isArray(reqBody.permissions) ? reqBody.permissions : undefined),
    status: adminRole ? 'Active' : (reqBody.status || 'Active'),
  };
}

async function syncRoleLoginUser(role, plainPassword = '') {
  if (!role || (!role.loginEmail && !role.loginPhone)) return;
  const query = [];
  if (role.loginEmail) query.push({ email: role.loginEmail });
  if (role.loginPhone) query.push({ phone: role.loginPhone });
  const body = {
    name: `${role.name} User`,
    email: role.loginEmail || null,
    phone: role.loginPhone || null,
    role: role.name,
    status: role.status || 'Active',
  };
  if (plainPassword) body.password = await bcrypt.hash(String(plainPassword), 10);
  let user = query.length ? await User.findOne({ $or: query }).select('+password') : null;
  if (user) {
    Object.assign(user, body);
    if (!plainPassword && !user.password && role.defaultPasswordHash) user.password = role.defaultPasswordHash;
    await user.save();
  } else {
    if (!body.password && role.defaultPasswordHash) body.password = role.defaultPasswordHash;
    await User.create(body);
  }
}

router.get('/', asyncHandler(async (req, res) => {
  if (!wantsPagination(req)) {
    const roles = await Role.find().select('+defaultPasswordHash').sort({ createdAt: -1 });
    return res.json(roles.map(rolePublic));
  }
  const { page, limit, skip } = pagination(req);
  const search = String(req.query.search || '').trim();
  const rx = search ? new RegExp(paginationEscapeRegex(search), 'i') : null;
  const filter = rx ? { $or: [{ name: rx }, { description: rx }, { loginEmail: rx }, { loginPhone: rx }, { status: rx }] } : {};
  const rows = await Role.find(filter).select('+defaultPasswordHash').sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit + 1);
  const payload = pagedPayload(rows, page, limit);
  payload.data = payload.data.map(rolePublic);
  res.json(payload);
}));

router.get('/:id', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const role = await Role.findById(req.params.id).select('+defaultPasswordHash');
  if (!role) return res.status(404).json({ success: false, error: 'Role not found' });
  res.json(rolePublic(role));
}));

router.post('/', asyncHandler(async (req, res) => {
  const { name } = req.body;
  if (!name) return res.status(400).json({ success: false, error: 'Role name is required' });
  const body = cleanRoleBody(req.body);
  const password = req.body.defaultPassword || req.body.password;
  if (password) body.defaultPasswordHash = await bcrypt.hash(String(password), 10);
  const role = await Role.create(body);
  await syncRoleLoginUser(await Role.findById(role._id).select('+defaultPasswordHash'), password);
  res.status(201).json(rolePublic(role));
}));

router.put('/:id', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const oldRole = await Role.findById(req.params.id).select('+defaultPasswordHash');
  if (!oldRole) return res.status(404).json({ success: false, error: 'Role not found' });
  const body = cleanRoleBody(req.body, oldRole.name);
  Object.keys(body).forEach(k => body[k] === undefined && delete body[k]);
  const password = req.body.defaultPassword || req.body.password;
  if (password) body.defaultPasswordHash = await bcrypt.hash(String(password), 10);
  const role = await Role.findByIdAndUpdate(req.params.id, body, { new: true, runValidators: true }).select('+defaultPasswordHash');
  if (oldRole.name !== role.name) await User.updateMany({ role: oldRole.name }, { $set: { role: role.name } });
  await syncRoleLoginUser(role, password);
  res.json(rolePublic(role));
}));

router.delete('/:id', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const role = await Role.findById(req.params.id);
  if (!role) return res.status(404).json({ success: false, error: 'Role not found' });
  if (isAdminRole(role.name)) {
    return res.status(400).json({ success: false, error: 'Main Admin role cannot be deleted' });
  }
  const assignedUsers = await User.countDocuments({ role: new RegExp(`^${escapeRegex(role.name)}$`, 'i') });
  if (assignedUsers > 0) {
    return res.status(400).json({ success: false, error: 'This role is assigned to users and cannot be deleted' });
  }
  await Role.findByIdAndDelete(req.params.id);
  res.json({ success: true, message: 'Role deleted successfully', id: req.params.id });
}));

module.exports = router;
