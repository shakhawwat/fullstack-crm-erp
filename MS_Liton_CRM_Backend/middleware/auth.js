const jwt = require('jsonwebtoken');
const User = require('../models/user');
const Role = require('../models/role');
const Mistri = require('../models/mistri');
const { getJwtSecret } = require('../config/env');
const { isAdminRole, effectivePermissions } = require('../config/permissions');

async function attachPermissions(user) {
  if (!user) return null;
  if (String(user.userType || '').toLowerCase() === 'mistri' || String(user.role || '').toLowerCase() === 'mistri') {
    user.permissions = ['mistri.view', 'mistri.print'];
    user.isAdmin = false;
    return user;
  }
  const roleName = user.role || 'Viewer';
  const role = roleName ? await Role.findOne({ name: new RegExp(`^${String(roleName).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }).lean() : null;
  user.isAdmin = isAdminRole(roleName);
  user.permissions = effectivePermissions(user, role);
  user.roleStatus = role?.status || 'Active';
  return user;
}

async function protect(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token || token === 'local-settings-user') {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }
    const decoded = jwt.verify(token, getJwtSecret());

    if (decoded && (decoded.userType === 'mistri' || decoded.role === 'Mistri') && decoded.mistriId) {
      const mistri = await Mistri.findById(decoded.mistriId)
        .select('_id name phone portalLoginEnabled')
        .lean();
      if (!mistri || mistri.portalLoginEnabled !== true) {
        return res.status(401).json({ success: false, message: 'Mistri portal session is no longer active' });
      }
      req.user = await attachPermissions({
        _id: mistri._id,
        id: String(mistri._id),
        name: mistri.name || decoded.name || 'Mistri',
        phone: mistri.phone || decoded.phone || '',
        role: 'Mistri',
        userType: 'mistri',
        mistriId: mistri._id,
        status: 'Active',
      });
      return next();
    }

    const dbUser = await User.findById(decoded.id).lean();
    if (!dbUser || String(dbUser.status || 'Active').toLowerCase() === 'inactive') {
      return res.status(401).json({ success: false, message: 'Invalid or expired session' });
    }
    req.user = await attachPermissions(dbUser);
    if (String(req.user.roleStatus || 'Active').toLowerCase() === 'inactive') {
      return res.status(403).json({ success: false, message: 'This user role is inactive' });
    }
    return next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Invalid or expired session' });
  }
}

function hasPermission(user, permission) {
  if (!permission) return true;
  if (!user) return false;
  if (String(user.status || 'Active').toLowerCase() === 'inactive' || String(user.roleStatus || 'Active').toLowerCase() === 'inactive') return false;
  if (user.isAdmin || isAdminRole(user.role)) return true;
  const permissions = Array.isArray(user.permissions) ? user.permissions : [];
  return permissions.includes(permission);
}

function deny(res) {
  return res.status(403).json({ success: false, message: 'You do not have permission to perform this action.' });
}

function requirePermission(permission, options = {}) {
  return async function permissionMiddleware(req, res, next) {
    try {
      if (!req.user) await protect(req, res, () => {});
      if (res.headersSent) return;
      if (options.skip && options.skip(req)) return next();
      if (hasPermission(req.user, permission)) return next();
      return deny(res);
    } catch (err) {
      return deny(res);
    }
  };
}

function crudPermission(moduleKey, options = {}) {
  return async function crudPermissionMiddleware(req, res, next) {
    try {
      if (!req.user) await protect(req, res, () => {});
      if (res.headersSent) return;
      if (options.skip && options.skip(req)) return next();
      let action = 'view';
      if (req.method === 'POST') action = 'create';
      else if (req.method === 'PUT' || req.method === 'PATCH') action = 'edit';
      else if (req.method === 'DELETE') action = 'delete';
      const permission = `${moduleKey}.${action}`;
      if (hasPermission(req.user, permission)) return next();
      return deny(res);
    } catch (err) {
      return deny(res);
    }
  };
}

module.exports = { protect, requirePermission, crudPermission, hasPermission };
