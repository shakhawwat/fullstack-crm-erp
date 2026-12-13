const bcrypt = require('bcryptjs');
const User = require('../models/user');
const Mistri = require('../models/mistri');

function cleanText(value) {
  return String(value || '').trim();
}

function normalizePhone(value) {
  return cleanText(value).replace(/\D/g, '');
}

function localPhoneDigits(value) {
  let digits = normalizePhone(value);
  if (!digits) return '';
  // Bangladesh phone normalization: +8801712345678 / 8801712345678 => 01712345678
  if (digits.startsWith('880') && digits.length >= 13) digits = `0${digits.slice(3)}`;
  // 1712345678 => 01712345678
  if (digits.length === 10 && digits.startsWith('1')) digits = `0${digits}`;
  // If extra country/operator prefixes remain, keep the last 11 when it looks like local BD mobile
  if (digits.length > 11 && digits.slice(-10).startsWith('1')) digits = `0${digits.slice(-10)}`;
  return digits;
}

function phoneMatchKey(value) {
  const digits = localPhoneDigits(value) || normalizePhone(value);
  if (!digits) return '';
  return digits.length > 10 ? digits.slice(-10) : digits;
}

function phonesMatch(a, b) {
  const da = normalizePhone(a);
  const db = normalizePhone(b);
  const la = localPhoneDigits(a);
  const lb = localPhoneDigits(b);
  if (!da || !db) return false;
  return da === db || la === lb || phoneMatchKey(a) === phoneMatchKey(b);
}

function firstTwoNameChars(name) {
  const firstName = cleanText(name).split(/\s+/)[0] || 'ms';
  const chars = Array.from(firstName.replace(/[^\p{L}\p{N}]/gu, '')).slice(0, 2).join('').toLowerCase();
  return (chars || 'ms').padEnd(2, '0').slice(0, 2);
}

function phoneCandidates(value) {
  const raw = cleanText(value);
  const normalized = normalizePhone(value);
  const local = localPhoneDigits(value);
  const key = phoneMatchKey(value);
  const variants = [raw, normalized, local, key];
  if (local && local.length === 11 && local.startsWith('0')) {
    variants.push(`880${local.slice(1)}`);
    variants.push(`+880${local.slice(1)}`);
    variants.push(local.slice(1));
  }
  if (normalized && normalized.startsWith('880') && normalized.length >= 13) {
    variants.push(`+${normalized}`);
  }
  return Array.from(new Set(variants.filter(Boolean)));
}

function generateMistriPasswordCandidates(name, phone) {
  const suffix = firstTwoNameChars(name);
  const rawDigits = normalizePhone(phone);
  const local = localPhoneDigits(phone);
  const candidates = [];
  if (local) candidates.push(`${local.slice(0, 5).padEnd(5, '0')}${suffix}`);
  if (rawDigits) candidates.push(`${rawDigits.slice(0, 5).padEnd(5, '0')}${suffix}`);
  const rawTextDigits = cleanText(phone).replace(/\D/g, '');
  if (rawTextDigits) candidates.push(`${rawTextDigits.slice(0, 5).padEnd(5, '0')}${suffix}`);
  return Array.from(new Set(candidates.map(v => v.toLowerCase())));
}

function generateMistriPassword(name, phone) {
  return generateMistriPasswordCandidates(name, phone)[0] || `00000${firstTwoNameChars(name)}`;
}

function mistriLoginId(mistri) {
  return cleanText(mistri?.portalUserId || mistri?.phone);
}

function mistriPasswordMatches(mistri, password) {
  const typed = cleanText(password).toLowerCase();
  if (!typed || !mistri) return false;
  const savedPassword = cleanText(mistri.portalPassword || mistri.loginPassword || mistri.password).toLowerCase();
  if (savedPassword && typed === savedPassword) return true;
  return generateMistriPasswordCandidates(mistri.name, mistri.phone).includes(typed);
}

function phoneRegexFromKey(value) {
  const key = phoneMatchKey(value);
  if (!key || key.length < 8) return null;
  return new RegExp(`${key}$`);
}

async function findMistriByLoginId(identifier) {
  const candidates = phoneCandidates(identifier);
  let mistri = candidates.length ? await Mistri.findOne({ phone: { $in: candidates } }) : null;
  if (!mistri) {
    const rx = phoneRegexFromKey(identifier);
    if (rx) mistri = await Mistri.findOne({ phone: rx });
  }
  return mistri;
}

async function ensureMistriLoginUser(mistri) {
  if (!mistri || !mistri.phone || !mistri.name) return null;

  const password = cleanText(mistri.portalPassword) || generateMistriPassword(mistri.name, mistri.phone);
  const phone = cleanText(mistri.portalUserId || mistri.phone);
  const candidates = phoneCandidates(phone);
  const query = [];

  if (mistri._id) query.push({ mistriId: mistri._id });
  if (candidates.length) {
    query.push({ userType: 'mistri', phone: { $in: candidates } });
    // Compatibility for old records that were created with role Mistri before userType existed.
    query.push({ role: 'Mistri', phone: { $in: candidates } });
  }

  let user = query.length ? await User.findOne({ $or: query }).select('+password') : null;
  const data = {
    name: cleanText(mistri.name),
    phone,
    role: 'Mistri',
    userType: 'mistri',
    mistriId: mistri._id || null,
    status: 'Active',
  };

  if (!user) {
    try {
      user = await User.create({ ...data, password: await bcrypt.hash(password, 10) });
    } catch (err) {
      if (err && err.code === 11000 && candidates.length) {
        user = await User.findOne({ phone: { $in: candidates }, $or: [{ userType: 'mistri' }, { role: 'Mistri' }] }).select('+password');
        if (!user && mistri._id) user = await User.findOne({ mistriId: mistri._id }).select('+password');
        if (!user) throw err;
      } else {
        throw err;
      }
    }
  }

  if (user) {
    Object.assign(user, data);
    // Do not force email for Mistri login users. Phone is the login ID, and this avoids old unique email/null conflicts.
    user.email = user.email || undefined;
    let passwordOk = false;
    if (user.password) {
      try { passwordOk = await bcrypt.compare(password, user.password); } catch (e) { passwordOk = false; }
    }
    if (!passwordOk) user.password = await bcrypt.hash(password, 10);
    await user.save();
  }

  return { user, loginId: mistriLoginId(mistri), password };
}

async function deleteMistriLoginUser(mistri) {
  if (!mistri) return;
  const query = [];
  if (mistri._id) query.push({ mistriId: mistri._id });
  const candidates = phoneCandidates(mistri.phone);
  if (candidates.length) query.push({ phone: { $in: candidates }, userType: 'mistri' });
  if (query.length) await User.deleteMany({ $or: query });
}

module.exports = {
  normalizePhone,
  localPhoneDigits,
  phoneMatchKey,
  phoneCandidates,
  phonesMatch,
  generateMistriPassword,
  generateMistriPasswordCandidates,
  mistriPasswordMatches,
  mistriLoginId,
  findMistriByLoginId,
  ensureMistriLoginUser,
  deleteMistriLoginUser,
};
