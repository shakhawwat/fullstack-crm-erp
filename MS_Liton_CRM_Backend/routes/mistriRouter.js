const express = require('express');
const Mistri = require('../models/mistri');
const { validateObjectIdParam, cleanString, emptyToNull, n } = require('../utils/api');
const asyncHandler = require('../utils/asyncHandler');
const {
  syncAllMistriRewardsFromInvoices,
  syncMistriRewardsById,
  syncMistriRewardsForMistri,
  syncMistriRewardsByPhone,
  findMistriByReferencePhone,
  getMistriTokenRewards,
  getMistriCombinedTotals,
} = require('../utils/mistriRewards');
const { protect } = require('../middleware/auth');
const { ensureMistriLoginUser, deleteMistriLoginUser, phonesMatch, findMistriByLoginId, generateMistriPassword, mistriLoginId } = require('../utils/mistriLogin');

const router = express.Router();

function escapeRegex(value) {
  return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function ensureLoginForMistriSafe(mistri) {
  try { await ensureMistriLoginUser(mistri); } catch (err) { console.warn('Mistri login user sync skipped:', err.message); }
}

async function findMistriForPortalUser(user) {
  if (!user) return null;

  const candidateIds = [user.mistriId, user.id, user._id].filter(Boolean);
  for (const candidateId of candidateIds) {
    try {
      const byId = await Mistri.findById(candidateId).lean();
      if (byId) return byId;
    } catch (err) {
      // Ignore invalid ObjectId values and continue with phone/user-id matching.
    }
  }

  const identifiers = [user.phone, user.portalUserId, user.email, user.name].filter(Boolean);
  for (const identifier of identifiers) {
    const byPhone = await findMistriByLoginId(identifier);
    if (byPhone) return byPhone.toObject ? byPhone.toObject() : byPhone;
  }

  return null;
}

async function loadFullMistriForPortal(mistri) {
  if (!mistri) return null;
  const id = mistri._id || mistri.id;
  if (!id) return mistri;
  try {
    const synced = await syncMistriRewardsById(id);
    if (synced) return synced.toObject ? synced.toObject() : synced;
  } catch (err) {
    console.warn('Mistri portal reward sync skipped:', err.message);
  }
  const full = await Mistri.findById(id).lean();
  return full || mistri;
}

function safePortalProfile(mistri) {
  if (!mistri) return null;
  const plain = mistri.toObject ? mistri.toObject() : { ...mistri };
  delete plain.portalPassword;
  return plain;
}

function cleanMistriData(body, isUpdate = false) {
  const data = { ...body };
  if (data.name !== undefined) data.name = cleanString(data.name);
  if (!isUpdate || data.phone !== undefined) {
    if (!data.phone || cleanString(data.phone) === '') throw new Error('Phone number is required');
    data.phone = cleanString(data.phone);
  }
  if (data.email !== undefined) data.email = emptyToNull(data.email);
  if (data.address !== undefined) data.address = emptyToNull(data.address);
  if (data.category !== undefined) data.category = cleanString(data.category, 'general');
  if (data.rating !== undefined) data.rating = n(data.rating);
  if (data.status !== undefined) data.status = cleanString(data.status, 'Active');
  ['profilePhoto', 'nidFrontPhoto', 'nidBackPhoto'].forEach(field => {
    if (data[field] !== undefined) data[field] = data[field] || null;
  });
  if (Array.isArray(data.rewards)) {
    data.rewards = data.rewards
      .filter(item => item && (item.memoReference || item.memoNo || item.reference || item.invoiceId))
      .map(item => ({
        memoReference: cleanString(item.memoReference || item.memoNo || item.reference || item.invoiceId || ''),
        memoDate: item.memoDate || item.date || new Date(),
        customerName: cleanString(item.customerName || item.customer || ''),
        memoAmount: n(item.memoAmount ?? item.amount ?? item.billAmount ?? 0),
        points: n(item.points ?? item.point ?? 0),
        rewardAmount: n(item.rewardAmount ?? item.reward ?? item.rewardTk ?? 0),
        source: cleanString(item.source || 'manual'),
        invoiceId: cleanString(item.invoiceId || ''),
        referencePhone: cleanString(item.referencePhone || item.mistriReferencePhone || ''),
        note: cleanString(item.note || item.description || ''),
        createdAt: item.createdAt || new Date()
      }));
  }
  if (Array.isArray(data.payments)) {
    data.payments = data.payments
      .filter(item => item && n(item.amount ?? item.paymentAmount ?? 0) > 0)
      .map(item => ({
        paymentDate: item.paymentDate || item.date || new Date(),
        amount: n(item.amount ?? item.paymentAmount ?? 0),
        points: n(item.points ?? item.paidPoints ?? 0),
        method: cleanString(item.method || item.paymentMethod || 'Cash'),
        reference: cleanString(item.reference || item.referenceNo || ''),
        note: cleanString(item.note || item.description || ''),
        operator: cleanString(item.operator || ''),
        createdAt: item.createdAt || new Date()
      }));
  }
  return data;
}

router.use((req, res, next) => {
  const isMistriUser = req.user && (
    String(req.user.role || '').toLowerCase() === 'mistri' ||
    String(req.user.userType || '').toLowerCase() === 'mistri'
  );
  if (isMistriUser && !String(req.path || '').startsWith('/portal')) {
    return res.status(403).json({ success: false, message: 'Mistri accounts can only access their own portal.' });
  }
  return next();
});

router.get('/', asyncHandler(async (req, res) => {
  // Fast Mistri list API.
  // Default response is paginated and lightweight: no base64 photo/NID, no rewards, no payments.
  // Use GET /mistris/:id for full profile data.
  if (String(req.query.sync || '') === '1') {
    const mistris = await syncAllMistriRewardsFromInvoices();
    return res.json({ success: true, data: mistris });
  }
  if (String(req.query.all || '') === '1') {
    const rows = await Mistri.find({})
      .select('-profilePhoto -nidFrontPhoto -nidBackPhoto -portalPassword')
      .sort({ createdAt: -1, _id: -1 })
      .lean()
      .maxTimeMS(15000);
    return res.json({ success: true, data: rows });
  }

  const page = Math.max(1, parseInt(req.query.page || '1', 10) || 1);
  const requestedLimit = parseInt(req.query.limit || '20', 10) || 20;
  const limit = Math.min(100, Math.max(1, requestedLimit));
  const skip = (page - 1) * limit;
  const search = cleanString(req.query.search || '');

  const safeSearch = escapeRegex(search);
  const filter = search
    ? { $or: [
        { name: { $regex: safeSearch, $options: 'i' } },
        { phone: { $regex: safeSearch, $options: 'i' } },
        { category: { $regex: safeSearch, $options: 'i' } },
        { email: { $regex: safeSearch, $options: 'i' } }
      ] }
    : {};

  const summaryFields = [
    '_id', 'name', 'phone', 'email', 'address', 'category', 'rating', 'status', 'profilePhoto',
    'portalUserId', 'portalLoginEnabled', 'portalLoginCreatedAt',
    'totalMemoAmount', 'totalPoints', 'totalRewardAmount', 'totalRewardPaidAmount',
    'totalPaidPoints', 'rewardBalanceAmount', 'pointsBalance', 'memoReferenceCount',
    'createdAt', 'updatedAt'
  ].join(' ');

  const rows = await Mistri.find(filter)
    .select(summaryFields)
    .sort({ createdAt: -1, _id: -1 })
    .skip(skip)
    .limit(limit + 1)
    .lean()
    .maxTimeMS(8000);

  const hasMore = rows.length > limit;
  const data = hasMore ? rows.slice(0, limit) : rows;

  // Avoid slow countDocuments on every scroll request. Count is optional only.
  let total;
  if (String(req.query.includeTotal || '') === '1') {
    total = await Mistri.countDocuments(filter).maxTimeMS(8000);
  }

  res.json({
    success: true,
    data,
    page,
    limit,
    ...(total !== undefined ? { total } : {}),
    hasMore
  });
}));


router.get('/reference-search', asyncHandler(async (req, res) => {
  const search = cleanString(req.query.search || '');
  const limit = Math.min(8, Math.max(1, parseInt(req.query.limit || '8', 10) || 8));
  const safeSearch = escapeRegex(search);
  const filter = search
    ? { $or: [
        { name: { $regex: safeSearch, $options: 'i' } },
        { phone: { $regex: safeSearch, $options: 'i' } },
        { category: { $regex: safeSearch, $options: 'i' } },
        { email: { $regex: safeSearch, $options: 'i' } }
      ] }
    : {};
  const rows = await Mistri.find(filter)
    .select('_id name phone category rating profilePhoto portalLoginEnabled')
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit)
    .lean()
    .maxTimeMS(5000);
  res.json({ success: true, data: rows });
}));

router.post('/sync-rewards', asyncHandler(async (req, res) => {
  const mistris = await syncAllMistriRewardsFromInvoices();
  res.json({ success: true, message: 'Mistri memo rewards synced to database', data: mistris });
}));



async function sendOwnPortalProfile(req, res) {
  const isMistriUser = req.user && (
    String(req.user.role || '').toLowerCase() === 'mistri' ||
    String(req.user.userType || '').toLowerCase() === 'mistri'
  );
  if (!isMistriUser) return res.status(403).json({ success: false, message: 'Mistri login required' });

  const mistri = await findMistriForPortalUser(req.user);
  if (!mistri) return res.status(404).json({ success: false, error: 'Mistri profile not found' });
  if (mistri.portalLoginEnabled !== true) return res.status(403).json({ success: false, message: 'Mistri portal login is disabled' });
  const full = await loadFullMistriForPortal(mistri);
  const tokenRewards = await getMistriTokenRewards(full._id || full.id);
  const combinedTotals = getMistriCombinedTotals(full, tokenRewards);
  const profile = safePortalProfile(full);
  profile.tokenRewards = tokenRewards;
  profile.combinedTotals = combinedTotals;
  return res.json({ success: true, data: profile });
}

router.get('/portal/me', protect, asyncHandler(sendOwnPortalProfile));
router.get('/portal/profile', protect, asyncHandler(sendOwnPortalProfile));

router.post('/:id/login-user', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const mistri = await Mistri.findById(req.params.id);
  if (!mistri) return res.status(404).json({ success: false, error: 'Mistri not found' });
  if (!mistri.phone || !mistri.name) return res.status(400).json({ success: false, error: 'Mistri name and phone are required before creating login user' });

  const loginId = mistriLoginId(mistri) || cleanString(mistri.phone);
  const password = generateMistriPassword(mistri.name, mistri.phone);

  mistri.portalUserId = loginId;
  mistri.portalPassword = password;
  mistri.portalLoginEnabled = true;
  mistri.portalLoginCreatedAt = mistri.portalLoginCreatedAt || new Date();
  await mistri.save();

  await ensureLoginForMistriSafe(mistri);

  res.json({
    success: true,
    message: 'Mistri login user ready',
    data: {
      mistri,
      login: {
        userId: loginId,
        password,
        rule: 'first 5 digits of phone + first 2 letters of first name'
      }
    }
  });
}));

router.post('/:id/reward-payment', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const mistri = await Mistri.findById(req.params.id);
  if (!mistri) return res.status(404).json({ success: false, error: 'Mistri not found' });

  const amount = n(req.body.amount ?? req.body.paymentAmount ?? 0);
  const points = n(req.body.points ?? req.body.paidPoints ?? 0);
  if (amount <= 0) return res.status(400).json({ success: false, error: 'Payment amount is required' });
  if (points < 0) return res.status(400).json({ success: false, error: 'Paid points cannot be negative' });
  if (typeof mistri.recalculateRewardTotals === 'function') mistri.recalculateRewardTotals();
  if (amount > n(mistri.rewardBalanceAmount)) return res.status(400).json({ success: false, error: 'Payment amount exceeds available reward balance' });
  if (points > n(mistri.pointsBalance)) return res.status(400).json({ success: false, error: 'Paid points exceed available points balance' });

  mistri.payments = Array.isArray(mistri.payments) ? mistri.payments : [];
  mistri.payments.unshift({
    paymentDate: req.body.paymentDate || req.body.date || new Date(),
    amount,
    points,
    method: cleanString(req.body.method || req.body.paymentMethod || 'Cash'),
    reference: cleanString(req.body.reference || req.body.referenceNo || ''),
    note: cleanString(req.body.note || req.body.description || ''),
    operator: cleanString(req.user?.name || req.user?.email || 'Staff'),
    createdAt: new Date()
  });
  if (typeof mistri.recalculateRewardTotals === 'function') mistri.recalculateRewardTotals();
  mistri.markModified('payments');
  await mistri.save();
  res.status(201).json(mistri);
}));

router.get('/summary', asyncHandler(async (req, res) => {
  const rows = await Mistri.aggregate([
    {
      $group: {
        _id: null,
        totalMistris: { $sum: 1 },
        totalMemoReferences: { $sum: { $ifNull: ['$memoReferenceCount', { $size: { $ifNull: ['$rewards', []] } }] } },
        totalMemoAmount: { $sum: { $ifNull: ['$totalMemoAmount', 0] } },
        totalPoints: { $sum: { $ifNull: ['$pointsBalance', { $ifNull: ['$totalPoints', 0] }] } },
        totalPaidReward: { $sum: { $ifNull: ['$totalRewardPaidAmount', 0] } },
        totalDueReward: { $sum: { $ifNull: ['$rewardBalanceAmount', 0] } }
      }
    },
    { $project: { _id: 0 } }
  ]).option({ maxTimeMS: 8000 });
  const summary = rows[0] || {
    totalMistris: 0,
    totalMemoReferences: 0,
    totalMemoAmount: 0,
    totalPoints: 0,
    totalPaidReward: 0,
    totalDueReward: 0
  };
  res.json({ success: true, data: summary });
}));


router.get('/:id', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const mistri = String(req.query.sync || '') === '1'
    ? await syncMistriRewardsById(req.params.id)
    : await Mistri.findById(req.params.id).lean();
  if (!mistri) return res.status(404).json({ success: false, error: 'Mistri not found' });
  const plain = mistri.toObject ? mistri.toObject() : { ...mistri };
  delete plain.portalPassword;
  const tokenRewards = await getMistriTokenRewards(plain._id || plain.id);
  plain.tokenRewards = tokenRewards;
  plain.combinedTotals = getMistriCombinedTotals(plain, tokenRewards);
  res.json(plain);
}));

router.post('/', asyncHandler(async (req, res) => {
  const data = cleanMistriData(req.body);
  const existing = await findMistriByReferencePhone(data.phone);
  if (existing) {
    return res.status(400).json({ success: false, error: 'A Mistri with this phone number already exists' });
  }
  const mistri = new Mistri(data);
  await mistri.save();
  try {
    await syncMistriRewardsForMistri(mistri);
  } catch (err) {
    console.warn('Initial reward sync for new mistri skipped:', err.message);
  }
  res.status(201).json(mistri);
}));

router.put('/:id', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const mistri = await Mistri.findById(req.params.id);
  if (!mistri) return res.status(404).json({ success: false, error: 'Mistri not found' });
  const data = cleanMistriData(req.body, true);

  if (data.phone && data.phone !== mistri.phone) {
    const existing = await findMistriByReferencePhone(data.phone);
    if (existing && String(existing._id) !== String(mistri._id)) {
      return res.status(400).json({ success: false, error: 'A Mistri with this phone number already exists' });
    }
  }

  // Prevent overpayment if payments array is explicitly updated via PUT
  if (Array.isArray(data.payments)) {
    const totalPayments = data.payments.reduce((sum, p) => sum + n(p.amount), 0);
    const totalPoints = data.payments.reduce((sum, p) => sum + n(p.points), 0);
    if (totalPayments > n(mistri.totalRewardAmount)) {
      return res.status(400).json({ success: false, error: 'Total payments exceed available reward amount' });
    }
    if (totalPoints > n(mistri.totalPoints)) {
      return res.status(400).json({ success: false, error: 'Total paid points exceed available points' });
    }
  }

  const oldPhone = mistri.phone;
  Object.keys(data).forEach(key => { mistri[key] = data[key]; });
  await mistri.save();

  if (oldPhone && oldPhone !== mistri.phone) {
    try {
      await syncMistriRewardsForMistri(mistri);
      await syncMistriRewardsByPhone(oldPhone);
    } catch (err) {
      console.warn('Mistri phone change reward sync skipped:', err.message);
    }
  }

  res.json(mistri);
}));

router.delete('/:id', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const mistri = await Mistri.findById(req.params.id);
  if (!mistri) return res.status(404).json({ success: false, error: 'Mistri not found' });

  // Audit check: If mistri has financial history, do not hard-delete
  const Invoice = require('../models/invoice');
  const RewardToken = require('../models/rewardToken');
  const hasPayments = Array.isArray(mistri.payments) && mistri.payments.length > 0;
  const hasPaidAmount = n(mistri.totalRewardPaidAmount) > 0;
  const hasRewards = (Array.isArray(mistri.rewards) && mistri.rewards.length > 0) || n(mistri.memoReferenceCount) > 0;

  let hasInvoices = false;
  try {
    const query = referenceFieldQueryForPhone(mistri.phone);
    if (query) {
      hasInvoices = (await Invoice.countDocuments(query).maxTimeMS(5000)) > 0;
    }
  } catch (e) {
    hasInvoices = hasRewards;
  }

  let hasTokens = false;
  try {
    hasTokens = (await RewardToken.countDocuments({ claimedBy: mistri._id, claimedByType: 'Mistri' }).maxTimeMS(5000)) > 0;
  } catch (e) {
    hasTokens = false;
  }

  if (hasPayments || hasPaidAmount || hasRewards || hasInvoices || hasTokens) {
    mistri.status = 'Inactive';
    mistri.portalLoginEnabled = false;
    await mistri.save();
    await deleteMistriLoginUser(mistri);
    return res.json({
      success: true,
      message: 'Mistri has historical financial records and was deactivated instead of deleted.',
      deactivated: true,
      id: req.params.id
    });
  }

  await Mistri.findByIdAndDelete(req.params.id);
  await deleteMistriLoginUser(mistri);
  res.json({ success: true, message: 'Mistri deleted successfully', id: req.params.id });
}));

module.exports = router;
