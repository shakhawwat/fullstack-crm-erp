const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/user');
const Role = require('../models/role');
const Mistri = require('../models/mistri');
const { mistriPasswordMatches, findMistriByLoginId } = require('../utils/mistriLogin');
const { isAdminRole, effectivePermissions } = require('../config/permissions');
const { getJwtSecret } = require('../config/env');

async function enrichUser(user) {
  if (!user) return null;
  const role = user.role ? await Role.findOne({ name: new RegExp(`^${escapeRegex(user.role)}$`, 'i') }).lean() : null;
  const plain = user.toObject ? user.toObject() : user;
  plain.permissions = effectivePermissions(plain, role);
  plain.isAdmin = isAdminRole(plain.role);
  plain.roleStatus = role?.status || 'Active';
  return plain;
}

function publicUser(user) {
  if (!user) return null;
  return {
    _id: user._id,
    id: user._id?.toString(),
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    status: user.status,
    passwordSet: !!user.password,
    userType: user.userType || 'staff',
    mistriId: user.mistriId || null,
    permissions: Array.isArray(user.permissions) ? user.permissions : [],
    isAdmin: !!user.isAdmin || isAdminRole(user.role),
  };
}

function publicMistriUser(mistri) {
  if (!mistri) return null;
  const id = mistri._id?.toString();
  return {
    _id: id,
    id,
    name: mistri.name,
    email: mistri.email || '',
    phone: mistri.phone || '',
    role: 'Mistri',
    status: 'Active',
    passwordSet: true,
    userType: 'mistri',
    mistriId: id,
    permissions: ['mistri.view', 'mistri.print'],
    isAdmin: false,
  };
}


function publicMistriProfile(mistri) {
  if (!mistri) return null;
  const plain = mistri.toObject ? mistri.toObject() : { ...mistri };
  delete plain.portalPassword;
  return plain;
}

function signToken(user) {
  return jwt.sign({ id: user._id, role: user.role }, getJwtSecret(), { expiresIn: '7d' });
}

function signMistriToken(mistri) {
  return jwt.sign({
    id: mistri._id,
    mistriId: mistri._id,
    role: 'Mistri',
    userType: 'mistri',
    phone: mistri.phone || '',
    name: mistri.name || 'Mistri',
  }, getJwtSecret(), { expiresIn: '7d' });
}

function escapeRegex(value) {
  return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}


async function findMistriLoginProfile(identifier, password) {
  const loginId = String(identifier || '').trim();
  const typedPassword = String(password || '').trim();
  const mistri = await findMistriByLoginId(loginId);
  if (!mistri || mistri.portalLoginEnabled !== true) return null;
  if (!mistriPasswordMatches(mistri, typedPassword)) return null;
  return mistri;
}

async function findRoleLoginUser(identifier, password) {
  const role = await Role.findOne({
    $or: [
      { loginEmail: identifier.toLowerCase() },
      { loginPhone: identifier },
    ],
    status: { $ne: 'Inactive' },
  }).select('+defaultPasswordHash');

  if (!role?.defaultPasswordHash) return null;
  const ok = await bcrypt.compare(password, role.defaultPasswordHash);
  if (!ok) return null;

  const query = [];
  if (role.loginEmail) query.push({ email: role.loginEmail });
  if (role.loginPhone) query.push({ phone: role.loginPhone });
  let user = query.length ? await User.findOne({ $or: query }).select('+password') : null;
  if (!user) {
    user = await User.create({
      name: `${role.name} User`,
      email: role.loginEmail || null,
      phone: role.loginPhone || null,
      role: role.name,
      status: 'Active',
      password: role.defaultPasswordHash,
    });
    user.password = role.defaultPasswordHash;
  }
  if (!user.password) {
    user.password = role.defaultPasswordHash;
    await user.save();
  }
  return user;
}

exports.register = async (req, res, next) => {
  try {
    const { name, email, phone, password } = req.body;
    const role = 'Viewer';
    const status = 'Active';
    if (!name || !password) return res.status(400).json({ success: false, message: 'Name and password are required' });
    if (!email && !phone) return res.status(400).json({ success: false, message: 'Email or phone is required' });

    const query = [];
    if (email) query.push({ email: String(email).toLowerCase().trim() });
    if (phone) query.push({ phone: String(phone).trim() });
    if (query.length && await User.findOne({ $or: query })) {
      return res.status(400).json({ success: false, message: 'User already registered' });
    }

    const hashed = await bcrypt.hash(String(password), 10);
    const user = await User.create({ name, email, phone, password: hashed, role, status });
    const enriched = await enrichUser(user);
    if (String(enriched.roleStatus || 'Active').toLowerCase() === 'inactive') {
      return res.status(401).json({ success: false, message: 'This role is inactive' });
    }
    const token = signToken(enriched);
    return res.status(201).json({ success: true, message: 'Registration successful', data: { user: publicUser(enriched), token } });
  } catch (err) {
    next(err);
  }
};

exports.login = async (req, res, next) => {
  try {
    const identifier = String(req.body.email || req.body.phone || req.body.username || req.body.name || '').trim();
    const password = String(req.body.password || '');
    if (!identifier || !password) return res.status(400).json({ success: false, message: 'Login ID and password are required' });

    let user = await User.findOne({
      $or: [
        { email: identifier.toLowerCase() },
        { phone: identifier },
        { name: new RegExp(`^${escapeRegex(identifier)}$`, 'i') },
      ],
    }).select('+password');

    let match = false;

    if (user && String(user.status).toLowerCase() !== 'inactive') {
      match = user.password ? await bcrypt.compare(password, user.password) : false;
      if (!match && user.role) {
        const role = await Role.findOne({ name: new RegExp(`^${escapeRegex(user.role)}$`, 'i') }).select('+defaultPasswordHash');
        if (role?.defaultPasswordHash) match = await bcrypt.compare(password, role.defaultPasswordHash);
      }
    }

    // Important: Mistri login is direct from Mistri collection.
    // It does not create/update a User row, so duplicate email indexes can never block login.
    if (!match) {
      const mistri = await findMistriLoginProfile(identifier, password);
      if (mistri) {
        const token = signMistriToken(mistri);
        return res.json({ success: true, message: 'Mistri login successful', data: { user: publicMistriUser(mistri), token, profile: publicMistriProfile(mistri) } });
      }
    }

    if (!match) {
      const roleUser = await findRoleLoginUser(identifier, password);
      if (roleUser && String(roleUser.status).toLowerCase() !== 'inactive') {
        user = roleUser;
        match = true;
      }
    }

    if (!user || !match || String(user.status).toLowerCase() === 'inactive') {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const enriched = await enrichUser(user);
    if (String(enriched.roleStatus || 'Active').toLowerCase() === 'inactive') {
      return res.status(401).json({ success: false, message: 'This role is inactive' });
    }
    const token = signToken(enriched);
    return res.json({ success: true, message: 'Login successful', data: { user: publicUser(enriched), token } });
  } catch (err) {
    next(err);
  }
};


exports.mistriLogin = async (req, res, next) => {
  try {
    const identifier = String(req.body.phone || req.body.email || req.body.username || req.body.userId || '').trim();
    const password = String(req.body.password || '').trim();
    if (!identifier || !password) return res.status(400).json({ success: false, message: 'Mistri phone/user ID and password are required' });

    const mistri = await findMistriLoginProfile(identifier, password);
    if (!mistri) {
      return res.status(401).json({ success: false, message: 'Invalid Mistri credentials' });
    }

    const token = signMistriToken(mistri);
    return res.json({ success: true, message: 'Mistri login successful', data: { user: publicMistriUser(mistri), token, profile: publicMistriProfile(mistri) } });
  } catch (err) {
    next(err);
  }
};

exports.me = async (req, res, next) => {
  try {
    if (!req.user) return res.json({ success: true, data: null });
    const enriched = await enrichUser(req.user);
    return res.json({ success: true, data: publicUser(enriched) });
  } catch (err) {
    next(err);
  }
};
