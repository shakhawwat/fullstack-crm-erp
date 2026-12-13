const express = require('express');
const mongoose = require('mongoose');
const RewardCompany = require('../models/rewardCompany');
const RewardToken = require('../models/rewardToken');
const RewardTokenTransaction = require('../models/rewardTokenTransaction');
const Mistri = require('../models/mistri');
const Customer = require('../models/customer');
const Product = require('../models/product');
const asyncHandler = require('../utils/asyncHandler');
const { validateObjectIdParam, n } = require('../utils/api');
const { escapeRegex, wantsPagination, pagination, pagedPayload } = require('../utils/pagination');
const {
  calculateTokenReward,
  calculateMultipleTokens,
  isTokenExpired,
  canClaimToken,
  canRedeemToken,
} = require('../utils/rewardTokenCalculator');

const router = express.Router();

// Health check
router.get('/health', (req, res) => {
  res.json({ success: true, module: 'reward-tokens', status: 'ok' });
});

// Summary KPI endpoint
router.get('/summary', asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.company && mongoose.Types.ObjectId.isValid(req.query.company)) {
    filter.company = new mongoose.Types.ObjectId(req.query.company);
  }

  const [agg, expiredCount] = await Promise.all([
    RewardToken.aggregate([
      { $match: filter },
      {
        $group: {
          _id: null,
          totalTokens: { $sum: 1 },
          availableTokens: { $sum: { $cond: [{ $eq: ['$status', 'Available'] }, 1, 0] } },
          claimedTokens: { $sum: { $cond: [{ $eq: ['$status', 'Claimed'] }, 1, 0] } },
          redeemedTokens: { $sum: { $cond: [{ $eq: ['$status', 'Redeemed'] }, 1, 0] } },
          cancelledTokens: { $sum: { $cond: [{ $eq: ['$status', 'Cancelled'] }, 1, 0] } },
          totalPoints: {
            $sum: {
              $cond: [{ $ne: ['$status', 'Cancelled'] }, { $ifNull: ['$tokenPoints', 0] }, 0],
            },
          },
          totalRewardValue: {
            $sum: {
              $cond: [{ $ne: ['$status', 'Cancelled'] }, { $ifNull: ['$rewardAmount', 0] }, 0],
            },
          },
          redeemedRewardValue: {
            $sum: {
              $cond: [{ $eq: ['$status', 'Redeemed'] }, { $ifNull: ['$rewardAmount', 0] }, 0],
            },
          },
          outstandingRewardValue: {
            $sum: {
              $cond: [
                { $in: ['$status', ['Available', 'Claimed']] },
                { $ifNull: ['$rewardAmount', 0] },
                0,
              ],
            },
          },
        },
      },
    ]),
    RewardToken.countDocuments({
      ...filter,
      expiryDate: { $ne: null, $lt: new Date() },
      status: { $in: ['Available', 'Claimed'] },
    }),
  ]);

  const summary = agg[0] || {
    totalTokens: 0,
    availableTokens: 0,
    claimedTokens: 0,
    redeemedTokens: 0,
    cancelledTokens: 0,
    totalPoints: 0,
    totalRewardValue: 0,
    redeemedRewardValue: 0,
    outstandingRewardValue: 0,
  };

  res.json({
    success: true,
    data: {
      totalTokens: summary.totalTokens,
      availableTokens: summary.availableTokens,
      claimedTokens: summary.claimedTokens,
      redeemedTokens: summary.redeemedTokens,
      cancelledTokens: summary.cancelledTokens,
      expiredTokens: expiredCount,
      totalPoints: summary.totalPoints,
      totalRewardValue: summary.totalRewardValue,
      redeemedRewardValue: summary.redeemedRewardValue,
      outstandingRewardValue: summary.outstandingRewardValue,
    },
  });
}));

// Auditable transactions history
router.get('/transactions', asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.token && mongoose.Types.ObjectId.isValid(req.query.token)) {
    filter.token = req.query.token;
  }
  if (req.query.action) filter.action = req.query.action;
  if (req.query.recipient && mongoose.Types.ObjectId.isValid(req.query.recipient)) {
    filter.recipient = req.query.recipient;
  }

  const search = String(req.query.search || '').trim();
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [
      { tokenCode: rx },
      { recipientName: rx },
      { recipientPhone: rx },
      { performedBy: rx },
      { notes: rx },
    ];
  }

  if (!wantsPagination(req)) {
    const rows = await RewardTokenTransaction.find(filter)
      .populate('company', 'companyName companyCode')
      .sort({ date: -1, createdAt: -1 })
      .lean();
    return res.json({ success: true, data: rows });
  }

  const { page, limit, skip } = pagination(req);
  const rows = await RewardTokenTransaction.find(filter)
    .populate('company', 'companyName companyCode')
    .sort({ date: -1, createdAt: -1 })
    .skip(skip)
    .limit(limit + 1)
    .lean();

  return res.json(pagedPayload(rows, page, limit));
}));

// Scanned token code lookup
router.get('/scan/:code', asyncHandler(async (req, res) => {
  const rawCode = String(req.params.code || '').trim().toUpperCase();
  if (!rawCode) return res.status(400).json({ success: false, error: 'Token code is required' });

  const token = await RewardToken.findOne({ tokenCode: rawCode })
    .populate('company', 'companyName companyCode rewardCalculationType pointsPerToken moneyPerPoint fixedRewardPerToken')
    .populate('productId', 'name brand size unit')
    .lean();

  if (!token) {
    return res.status(404).json({ success: false, error: 'Reward token not found' });
  }

  return res.json({ success: true, data: token });
}));

// Mistri reward breakdown (Invoice rewards + Color Company token rewards)
router.get('/mistri/:mistriId', validateObjectIdParam('mistriId'), asyncHandler(async (req, res) => {
  const mistri = await Mistri.findById(req.params.mistriId).lean();
  if (!mistri) return res.status(404).json({ success: false, error: 'Mistri not found' });

  const tokenRows = await RewardToken.find({
    claimedBy: mistri._id,
    claimedByType: 'Mistri',
  })
    .populate('company', 'companyName companyCode')
    .sort({ claimedDate: -1, createdAt: -1 })
    .lean();

  let tokenPoints = 0;
  let tokenRewardAmount = 0;
  let tokenRedeemedAmount = 0;
  let tokenPendingAmount = 0;

  for (const t of tokenRows) {
    if (t.status !== 'Cancelled') {
      tokenPoints += Number(t.tokenPoints || 0);
      tokenRewardAmount += Number(t.rewardAmount || 0);
      if (t.status === 'Redeemed') {
        tokenRedeemedAmount += Number(t.rewardAmount || 0);
      } else if (t.status === 'Claimed') {
        tokenPendingAmount += Number(t.rewardAmount || 0);
      }
    }
  }

  const invoiceRewardTotal = Number(mistri.totalRewardAmount || 0);
  const invoiceBalance = Number(mistri.rewardBalanceAmount || 0);

  res.json({
    success: true,
    data: {
      mistri: {
        id: mistri._id,
        name: mistri.name,
        phone: mistri.phone,
      },
      invoiceRewards: {
        points: Number(mistri.totalPoints || 0),
        rewardAmount: invoiceRewardTotal,
        balance: invoiceBalance,
        memoCount: Number(mistri.memoReferenceCount || 0),
      },
      tokenRewards: {
        tokenCount: tokenRows.length,
        points: tokenPoints,
        totalRewardAmount: tokenRewardAmount,
        redeemedAmount: tokenRedeemedAmount,
        pendingAmount: tokenPendingAmount,
        tokens: tokenRows,
      },
      combinedTotals: {
        totalReward: invoiceRewardTotal + tokenRewardAmount,
        totalRedeemed: Number(mistri.totalRewardPaidAmount || 0) + tokenRedeemedAmount,
        totalOutstandingBalance: invoiceBalance + tokenPendingAmount,
      },
    },
  });
}));

// List tokens
router.get('/', asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.company && mongoose.Types.ObjectId.isValid(req.query.company)) {
    filter.company = req.query.company;
  }
  if (req.query.status) filter.status = req.query.status;
  if (req.query.claimedByType) filter.claimedByType = req.query.claimedByType;
  if (req.query.claimedBy && mongoose.Types.ObjectId.isValid(req.query.claimedBy)) {
    filter.claimedBy = req.query.claimedBy;
  }

  const from = req.query.date_from || req.query.from;
  const to = req.query.date_to || req.query.to;
  if (from || to) {
    filter.receivedDate = {};
    if (from) filter.receivedDate.$gte = new Date(from);
    if (to) {
      const end = new Date(to);
      end.setHours(23, 59, 59, 999);
      filter.receivedDate.$lte = end;
    }
  }

  const search = String(req.query.search || '').trim();
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [
      { tokenCode: rx },
      { productName: rx },
      { boxSize: rx },
      { batchNumber: rx },
      { claimedByName: rx },
      { claimedByPhone: rx },
      { remarks: rx },
    ];
  }

  if (!wantsPagination(req)) {
    const tokens = await RewardToken.find(filter)
      .populate('company', 'companyName companyCode rewardCalculationType pointsPerToken moneyPerPoint fixedRewardPerToken')
      .populate('productId', 'name brand size unit')
      .sort({ createdAt: -1, _id: -1 })
      .lean();
    return res.json({ success: true, data: tokens });
  }

  const { page, limit, skip } = pagination(req);
  const rows = await RewardToken.find(filter)
    .populate('company', 'companyName companyCode rewardCalculationType pointsPerToken moneyPerPoint fixedRewardPerToken')
    .populate('productId', 'name brand size unit')
    .sort({ createdAt: -1, _id: -1 })
    .skip(skip)
    .limit(limit + 1)
    .lean();

  return res.json(pagedPayload(rows, page, limit));
}));

// Get single token
router.get('/:id', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const token = await RewardToken.findById(req.params.id)
    .populate('company', 'companyName companyCode rewardCalculationType pointsPerToken moneyPerPoint fixedRewardPerToken')
    .populate('productId', 'name brand size unit')
    .lean();

  if (!token) return res.status(404).json({ success: false, error: 'Reward token not found' });

  const history = await RewardTokenTransaction.find({ token: token._id })
    .sort({ date: -1, createdAt: -1 })
    .lean();

  return res.json({ success: true, data: { ...token, history } });
}));

// Helper to resolve recipient info
async function resolveRecipient(recipientId, recipientType) {
  if (!recipientId || !mongoose.Types.ObjectId.isValid(recipientId)) return null;
  if (recipientType === 'Mistri') {
    const mistri = await Mistri.findById(recipientId).select('name phone').lean();
    return mistri ? { id: mistri._id, name: mistri.name, phone: mistri.phone, type: 'Mistri' } : null;
  }
  if (recipientType === 'Customer') {
    const customer = await Customer.findById(recipientId).select('name phone').lean();
    return customer ? { id: customer._id, name: customer.name, phone: customer.phone, type: 'Customer' } : null;
  }
  return null;
}

// Create new token
router.post('/', asyncHandler(async (req, res) => {
  const body = req.body || {};
  const tokenCode = String(body.tokenCode || '').trim().toUpperCase();
  const companyId = body.company?._id || body.company?.id || body.company;

  if (!tokenCode) {
    return res.status(400).json({ success: false, error: 'Token code is required' });
  }
  if (!companyId || !mongoose.Types.ObjectId.isValid(companyId)) {
    return res.status(400).json({ success: false, error: 'Valid company is required' });
  }

  const existing = await RewardToken.findOne({ tokenCode });
  if (existing) {
    return res.status(400).json({ success: false, error: 'Reward token already exists.' });
  }

  const company = await RewardCompany.findById(companyId);
  if (!company) {
    return res.status(404).json({ success: false, error: 'Reward company not found' });
  }

  const calcResult = calculateTokenReward(body, company);

  const token = new RewardToken({
    tokenCode,
    company: company._id,
    productName: String(body.productName || '').trim(),
    productId: body.productId && mongoose.Types.ObjectId.isValid(body.productId) ? body.productId : null,
    boxSize: String(body.boxSize || '').trim(),
    batchNumber: String(body.batchNumber || '').trim(),
    calculationType: calcResult.calculationType,
    tokenPoints: calcResult.tokenPoints,
    moneyPerPoint: calcResult.moneyPerPoint,
    rewardAmount: calcResult.rewardAmount,
    receivedDate: body.receivedDate ? new Date(body.receivedDate) : new Date(),
    expiryDate: body.expiryDate ? new Date(body.expiryDate) : null,
    status: 'Available',
    remarks: String(body.remarks || '').trim(),
    createdBy: req.user?.name || req.user?.email || '',
    updatedBy: req.user?.name || req.user?.email || '',
  });

  await token.save();
  await company.updateOne({ $inc: { totalTokensCount: 1 } });

  // Record audit transaction
  await RewardTokenTransaction.create({
    token: token._id,
    tokenCode: token.tokenCode,
    company: company._id,
    action: 'TOKEN_CREATED',
    previousStatus: '',
    newStatus: 'Available',
    points: token.tokenPoints,
    rewardAmount: token.rewardAmount,
    performedBy: req.user?.name || req.user?.email || '',
    notes: 'Token registered in system',
  });

  await token.populate('company', 'companyName companyCode rewardCalculationType pointsPerToken moneyPerPoint fixedRewardPerToken');
  return res.status(201).json({ success: true, data: token });
}));

// Update token
router.put('/:id', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const token = await RewardToken.findById(req.params.id);
  if (!token) return res.status(404).json({ success: false, error: 'Reward token not found' });

  if (token.status === 'Redeemed') {
    return res.status(400).json({ success: false, error: 'Redeemed token values cannot be modified' });
  }

  const body = req.body || {};

  if (body.tokenCode && String(body.tokenCode).trim().toUpperCase() !== token.tokenCode) {
    const newCode = String(body.tokenCode).trim().toUpperCase();
    const existing = await RewardToken.findOne({ tokenCode: newCode });
    if (existing && String(existing._id) !== String(token._id)) {
      return res.status(400).json({ success: false, error: 'Reward token already exists.' });
    }
    token.tokenCode = newCode;
  }

  const companyId = body.company?._id || body.company?.id || body.company || token.company;
  const company = await RewardCompany.findById(companyId);
  if (!company) return res.status(404).json({ success: false, error: 'Company not found' });
  token.company = company._id;

  if (body.productName !== undefined) token.productName = String(body.productName).trim();
  if (body.productId !== undefined) {
    token.productId = body.productId && mongoose.Types.ObjectId.isValid(body.productId) ? body.productId : null;
  }
  if (body.boxSize !== undefined) token.boxSize = String(body.boxSize).trim();
  if (body.batchNumber !== undefined) token.batchNumber = String(body.batchNumber).trim();
  if (body.receivedDate !== undefined) token.receivedDate = body.receivedDate ? new Date(body.receivedDate) : token.receivedDate;
  if (body.expiryDate !== undefined) token.expiryDate = body.expiryDate ? new Date(body.expiryDate) : null;
  if (body.remarks !== undefined) token.remarks = String(body.remarks).trim();

  // Recalculate reward values if calculation fields are supplied
  const calcResult = calculateTokenReward(
    {
      calculationType: body.calculationType || token.calculationType,
      tokenPoints: body.tokenPoints !== undefined ? body.tokenPoints : token.tokenPoints,
      moneyPerPoint: body.moneyPerPoint !== undefined ? body.moneyPerPoint : token.moneyPerPoint,
      rewardAmount: body.rewardAmount !== undefined ? body.rewardAmount : token.rewardAmount,
    },
    company
  );

  token.calculationType = calcResult.calculationType;
  token.tokenPoints = calcResult.tokenPoints;
  token.moneyPerPoint = calcResult.moneyPerPoint;
  token.rewardAmount = calcResult.rewardAmount;
  token.updatedBy = req.user?.name || req.user?.email || '';

  await token.save();

  await RewardTokenTransaction.create({
    token: token._id,
    tokenCode: token.tokenCode,
    company: token.company,
    action: 'EDITED',
    previousStatus: token.status,
    newStatus: token.status,
    points: token.tokenPoints,
    rewardAmount: token.rewardAmount,
    performedBy: req.user?.name || req.user?.email || '',
    notes: 'Token information updated',
  });

  await token.populate('company', 'companyName companyCode rewardCalculationType pointsPerToken moneyPerPoint fixedRewardPerToken');
  return res.json({ success: true, data: token });
}));

// Delete token
router.delete('/:id', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const token = await RewardToken.findById(req.params.id);
  if (!token) return res.status(404).json({ success: false, error: 'Reward token not found' });

  if (token.status === 'Redeemed' && !req.user?.isAdmin) {
    return res.status(400).json({ success: false, error: 'Redeemed tokens cannot be deleted' });
  }

  await RewardTokenTransaction.deleteMany({ token: token._id });
  await RewardToken.findByIdAndDelete(token._id);
  await RewardCompany.findByIdAndUpdate(token.company, { $inc: { totalTokensCount: -1 } });

  return res.json({ success: true, message: 'Reward token deleted successfully' });
}));

// Claim a token for a recipient (Mistri or Customer)
router.post('/:id/claim', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const token = await RewardToken.findById(req.params.id);
  if (!token) return res.status(404).json({ success: false, error: 'Reward token not found' });

  const claimCheck = canClaimToken(token);
  if (!claimCheck.allowed) {
    return res.status(400).json({ success: false, error: claimCheck.reason });
  }

  const body = req.body || {};
  const recipientType = body.recipientType === 'Customer' ? 'Customer' : 'Mistri';
  const recipientId = body.recipientId || body.claimedBy;

  if (!recipientId || !mongoose.Types.ObjectId.isValid(recipientId)) {
    return res.status(400).json({ success: false, error: `Valid ${recipientType} is required` });
  }

  const recipient = await resolveRecipient(recipientId, recipientType);
  if (!recipient) {
    return res.status(404).json({ success: false, error: `${recipientType} record not found` });
  }

  token.status = 'Claimed';
  token.claimedBy = recipient.id;
  token.claimedByName = recipient.name;
  token.claimedByPhone = recipient.phone;
  token.claimedByType = recipient.type;
  token.claimedDate = new Date();
  token.updatedBy = req.user?.name || req.user?.email || '';
  if (body.remarks) token.remarks = String(body.remarks).trim();

  await token.save();

  await RewardTokenTransaction.create({
    token: token._id,
    tokenCode: token.tokenCode,
    company: token.company,
    recipient: recipient.id,
    recipientName: recipient.name,
    recipientPhone: recipient.phone,
    recipientType: recipient.type,
    action: 'CLAIMED',
    previousStatus: 'Available',
    newStatus: 'Claimed',
    points: token.tokenPoints,
    rewardAmount: token.rewardAmount,
    performedBy: req.user?.name || req.user?.email || '',
    notes: body.notes || `Claimed by ${recipient.type} ${recipient.name}`,
  });

  await token.populate('company', 'companyName companyCode rewardCalculationType pointsPerToken moneyPerPoint fixedRewardPerToken');
  return res.json({ success: true, data: token });
}));

// Redeem token (pay/credit the reward)
router.post('/:id/redeem', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const token = await RewardToken.findById(req.params.id);
  if (!token) return res.status(404).json({ success: false, error: 'Reward token not found' });

  // Double-redemption check
  if (token.status === 'Redeemed') {
    return res.status(400).json({ success: false, error: 'Token has already been redeemed.' });
  }

  const redeemCheck = canRedeemToken(token);
  if (!redeemCheck.allowed) {
    return res.status(400).json({ success: false, error: redeemCheck.reason });
  }

  const body = req.body || {};
  let recipient = null;

  if (token.status === 'Available') {
    const recipientType = body.recipientType === 'Customer' ? 'Customer' : 'Mistri';
    const recipientId = body.recipientId || body.claimedBy;
    if (recipientId) {
      recipient = await resolveRecipient(recipientId, recipientType);
      if (recipient) {
        token.claimedBy = recipient.id;
        token.claimedByName = recipient.name;
        token.claimedByPhone = recipient.phone;
        token.claimedByType = recipient.type;
        token.claimedDate = new Date();
      }
    }
  }

  const prevStatus = token.status;
  token.status = 'Redeemed';
  token.redeemedDate = new Date();
  token.redeemedAmount = token.rewardAmount;
  token.updatedBy = req.user?.name || req.user?.email || '';
  if (body.remarks) token.remarks = String(body.remarks).trim();

  await token.save();
  await RewardCompany.findByIdAndUpdate(token.company, { $inc: { totalRewardDistributed: token.rewardAmount } });

  await RewardTokenTransaction.create({
    token: token._id,
    tokenCode: token.tokenCode,
    company: token.company,
    recipient: token.claimedBy,
    recipientName: token.claimedByName || recipient?.name || '',
    recipientPhone: token.claimedByPhone || recipient?.phone || '',
    recipientType: token.claimedByType || recipient?.type || 'None',
    action: 'REDEEMED',
    previousStatus: prevStatus,
    newStatus: 'Redeemed',
    points: token.tokenPoints,
    rewardAmount: token.rewardAmount,
    performedBy: req.user?.name || req.user?.email || '',
    notes: body.notes || `Redeemed reward ৳${token.rewardAmount}`,
  });

  await token.populate('company', 'companyName companyCode rewardCalculationType pointsPerToken moneyPerPoint fixedRewardPerToken');
  return res.json({ success: true, data: token });
}));

// Cancel token
router.post('/:id/cancel', validateObjectIdParam(), asyncHandler(async (req, res) => {
  const token = await RewardToken.findById(req.params.id);
  if (!token) return res.status(404).json({ success: false, error: 'Reward token not found' });

  if (token.status === 'Redeemed') {
    return res.status(400).json({ success: false, error: 'Redeemed tokens cannot be cancelled' });
  }

  const prevStatus = token.status;
  token.status = 'Cancelled';
  token.updatedBy = req.user?.name || req.user?.email || '';
  if (req.body?.remarks) token.remarks = String(req.body.remarks).trim();

  await token.save();

  await RewardTokenTransaction.create({
    token: token._id,
    tokenCode: token.tokenCode,
    company: token.company,
    recipient: token.claimedBy,
    recipientName: token.claimedByName,
    recipientPhone: token.claimedByPhone,
    recipientType: token.claimedByType || 'None',
    action: 'CANCELLED',
    previousStatus: prevStatus,
    newStatus: 'Cancelled',
    points: token.tokenPoints,
    rewardAmount: 0,
    performedBy: req.user?.name || req.user?.email || '',
    notes: req.body?.notes || 'Token cancelled manually',
  });

  await token.populate('company', 'companyName companyCode rewardCalculationType pointsPerToken moneyPerPoint fixedRewardPerToken');
  return res.json({ success: true, data: token });
}));

// Multiple token claim
router.post('/batch-claim', asyncHandler(async (req, res) => {
  const { tokenIds, recipientId, recipientType = 'Mistri', remarks } = req.body || {};

  if (!Array.isArray(tokenIds) || !tokenIds.length) {
    return res.status(400).json({ success: false, error: 'tokenIds array is required' });
  }

  const recipient = await resolveRecipient(recipientId, recipientType);
  if (!recipient) {
    return res.status(404).json({ success: false, error: `${recipientType} record not found` });
  }

  const tokens = await RewardToken.find({
    _id: { $in: tokenIds.map(id => new mongoose.Types.ObjectId(id)) },
    status: 'Available',
  }).populate('company');

  if (!tokens.length) {
    return res.status(400).json({ success: false, error: 'No available tokens found to claim' });
  }

  const batchId = `CLAIM-${Date.now()}`;
  const now = new Date();
  let totalPoints = 0;
  let totalReward = 0;

  for (const token of tokens) {
    token.status = 'Claimed';
    token.claimedBy = recipient.id;
    token.claimedByName = recipient.name;
    token.claimedByPhone = recipient.phone;
    token.claimedByType = recipient.type;
    token.claimedDate = now;
    token.updatedBy = req.user?.name || req.user?.email || '';
    if (remarks) token.remarks = String(remarks).trim();

    await token.save();

    totalPoints += token.tokenPoints;
    totalReward += token.rewardAmount;

    await RewardTokenTransaction.create({
      token: token._id,
      tokenCode: token.tokenCode,
      company: token.company._id,
      recipient: recipient.id,
      recipientName: recipient.name,
      recipientPhone: recipient.phone,
      recipientType: recipient.type,
      action: 'CLAIMED',
      previousStatus: 'Available',
      newStatus: 'Claimed',
      batchId,
      points: token.tokenPoints,
      rewardAmount: token.rewardAmount,
      performedBy: req.user?.name || req.user?.email || '',
      notes: `Batch claim ${batchId}`,
    });
  }

  return res.json({
    success: true,
    data: {
      batchId,
      claimedCount: tokens.length,
      totalPoints,
      totalReward,
      recipient,
    },
  });
}));

// Multiple token redeem
router.post('/batch-redeem', asyncHandler(async (req, res) => {
  const { tokenIds, remarks } = req.body || {};

  if (!Array.isArray(tokenIds) || !tokenIds.length) {
    return res.status(400).json({ success: false, error: 'tokenIds array is required' });
  }

  const tokens = await RewardToken.find({
    _id: { $in: tokenIds.map(id => new mongoose.Types.ObjectId(id)) },
    status: { $in: ['Available', 'Claimed'] },
  });

  if (!tokens.length) {
    return res.status(400).json({ success: false, error: 'No claimable or available tokens found to redeem' });
  }

  const batchId = `REDEEM-${Date.now()}`;
  const now = new Date();
  let totalPoints = 0;
  let totalReward = 0;

  for (const token of tokens) {
    const prevStatus = token.status;
    token.status = 'Redeemed';
    token.redeemedDate = now;
    token.redeemedAmount = token.rewardAmount;
    token.updatedBy = req.user?.name || req.user?.email || '';
    if (remarks) token.remarks = String(remarks).trim();

    await token.save();
    await RewardCompany.findByIdAndUpdate(token.company, { $inc: { totalRewardDistributed: token.rewardAmount } });

    totalPoints += token.tokenPoints;
    totalReward += token.rewardAmount;

    await RewardTokenTransaction.create({
      token: token._id,
      tokenCode: token.tokenCode,
      company: token.company,
      recipient: token.claimedBy,
      recipientName: token.claimedByName,
      recipientPhone: token.claimedByPhone,
      recipientType: token.claimedByType || 'None',
      action: 'REDEEMED',
      previousStatus: prevStatus,
      newStatus: 'Redeemed',
      batchId,
      points: token.tokenPoints,
      rewardAmount: token.rewardAmount,
      performedBy: req.user?.name || req.user?.email || '',
      notes: `Batch redemption ${batchId}`,
    });
  }

  return res.json({
    success: true,
    data: {
      batchId,
      redeemedCount: tokens.length,
      totalPoints,
      totalReward,
    },
  });
}));

module.exports = router;
