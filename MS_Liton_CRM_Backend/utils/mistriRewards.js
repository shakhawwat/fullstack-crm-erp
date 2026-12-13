const Mistri = require('../models/mistri');
const Invoice = require('../models/invoice');
const { useSession } = require('./transaction');
const { phoneCandidates, phonesMatch } = require('./mistriLogin');

function n(value) {
  return Number(value || 0) || 0;
}

function phoneKey(value) {
  let digits = String(value || '').replace(/\D/g, '').trim();
  if (!digits) return '';
  if (digits.startsWith('880') && digits.length >= 13) digits = `0${digits.slice(3)}`;
  if (digits.length === 10 && digits.startsWith('1')) digits = `0${digits}`;
  if (digits.length > 11 && digits.slice(-10).startsWith('1')) digits = `0${digits.slice(-10)}`;
  return digits;
}

function invoiceReferencePhone(invoice) {
  return phoneKey(
    invoice?.mistriReferencePhone ||
    invoice?.referenceMistriPhone ||
    invoice?.referencePhone ||
    invoice?.mistriPhone ||
    ''
  );
}

function invoiceDisplayReference(invoice) {
  return String(invoice?.id || invoice?._id || '').trim();
}

function buildRewardFromInvoice(invoice, referencePhone, returnDeduction = 0) {
  const originalAmount = n(invoice?.amount);
  const memoAmount = Math.max(0, originalAmount - n(returnDeduction));
  const points = Math.floor(memoAmount / 1000);
  if (!referencePhone || memoAmount <= 0 || points <= 0) return null;

  return {
    memoReference: invoiceDisplayReference(invoice),
    invoiceId: String(invoice?._id || ''),
    memoDate: invoice?.date || invoice?.createdAt || new Date(),
    customerName: invoice?.customer || '',
    memoAmount,
    points,
    rewardAmount: points * 10,
    source: 'invoice-reference',
    referencePhone,
    note: returnDeduction > 0 ? `Auto points (Original ৳${originalAmount}, Return -৳${returnDeduction})` : 'Auto points from confidential mistri reference on memo',
    createdAt: invoice?.createdAt || new Date()
  };
}

function referenceFieldQueryForPhone(phone) {
  const candidates = phoneCandidates(phone).map(v => phoneKey(v) || String(v || '').trim()).filter(Boolean);
  const uniq = Array.from(new Set(candidates));
  if (!uniq.length) return null;
  return {
    $or: [
      { mistriReferencePhone: { $in: uniq } },
      { referenceMistriPhone: { $in: uniq } },
      { referencePhone: { $in: uniq } },
      { mistriPhone: { $in: uniq } },
    ]
  };
}

async function findMistriByReferencePhone(phone) {
  const candidates = phoneCandidates(phone);
  let mistri = candidates.length ? await Mistri.findOne({ phone: { $in: candidates } }) : null;
  if (!mistri) {
    const key = phoneKey(phone);
    if (key && key.length >= 10) mistri = await Mistri.findOne({ phone: new RegExp(`${key.slice(-10)}$`) });
  }
  return mistri;
}

async function syncMistriRewardsForMistri(mistri, session = null) {
  if (!mistri) return null;
  const phoneQuery = referenceFieldQueryForPhone(mistri.phone);
  const query = { $or: [{ mistriReference: mistri._id }, ...(phoneQuery ? [{ mistriReference: null, ...phoneQuery }] : [])] };
  let invoices = [];
  const invoiceFields = 'id customer amount date createdAt mistriReference mistriReferencePhone referenceMistriPhone referencePhone mistriPhone';
  if (query) {
    invoices = await useSession(Invoice.find({ amount: { $gt: 0 }, ...query }), session)
      .select(invoiceFields)
      .sort({ createdAt: 1 })
      .lean()
      .maxTimeMS(8000);
  }

  // No automatic full invoice scan here. For old mixed database formats, use /mistris/sync-rewards manually.

  const manualRewards = (mistri.rewards || []).filter((reward) => reward?.source !== 'invoice-reference');
  const autoRewards = [];
  const seen = new Set();

  const returnsByInvoice = new Map();
  if (invoices.length) {
    const SalesReturn = require('../models/salesReturn');
    const invIds = invoices.map(x => x._id);
    const returns = await useSession(SalesReturn.find({ invoice: { $in: invIds }, status: 'Completed' }), session)
      .select('invoice grossReturnAmount')
      .lean();
    returns.forEach(r => {
      const idStr = String(r.invoice);
      returnsByInvoice.set(idStr, (returnsByInvoice.get(idStr) || 0) + n(r.grossReturnAmount));
    });
  }

  invoices.forEach((invoice) => {
    const refPhone = invoiceReferencePhone(invoice);
    if (!refPhone || !phonesMatch(refPhone, mistri.phone)) return;
    const returnDeduction = returnsByInvoice.get(String(invoice._id)) || 0;
    const reward = buildRewardFromInvoice(invoice, refPhone, returnDeduction);
    if (!reward) return;
    const invoiceId = String(invoice._id || '');
    if (seen.has(invoiceId)) return;
    seen.add(invoiceId);
    autoRewards.unshift(reward);
  });

  mistri.rewards = [...autoRewards, ...manualRewards];
  if (typeof mistri.recalculateRewardTotals === 'function') mistri.recalculateRewardTotals();
  mistri.markModified('rewards');
  await mistri.save({ session });
  return mistri;
}

async function syncMistriRewardsByPhone(phone) {
  if (!phone) return null;
  const mistri = await findMistriByReferencePhone(phone);
  if (!mistri) return null;
  return syncMistriRewardsForMistri(mistri);
}

async function syncMistriRewardsForInvoice(invoice, session = null) {
  if (invoice?.mistriReference) {
    const linked = await useSession(Mistri.findById(invoice.mistriReference), session);
    return syncMistriRewardsForMistri(linked, session);
  }
  const refPhone = invoiceReferencePhone(invoice);
  if (!refPhone) return null;
  const candidates = phoneCandidates(refPhone);
  const linked = await useSession(Mistri.findOne({ phone: { $in: candidates } }), session);
  return syncMistriRewardsForMistri(linked, session);
}

async function syncAllMistriRewardsFromInvoices() {
  const mistris = await Mistri.find().select('_id name phone rewards payments').sort({ createdAt: -1 });
  for (const mistri of mistris) {
    await syncMistriRewardsForMistri(mistri);
  }
  return Mistri.find()
    .select('_id name phone email address category rating totalMemoAmount totalPoints totalRewardAmount totalRewardPaidAmount totalPaidPoints rewardBalanceAmount pointsBalance memoReferenceCount portalLoginEnabled createdAt updatedAt')
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();
}

async function syncMistriRewardsById(id) {
  const mistri = await Mistri.findById(id);
  if (!mistri) return null;
  return syncMistriRewardsForMistri(mistri);
}

async function getMistriTokenRewards(mistriId) {
  if (!mistriId) {
    return { tokenCount: 0, points: 0, totalRewardAmount: 0, redeemedAmount: 0, pendingAmount: 0, tokens: [] };
  }
  try {
    const RewardToken = require('../models/rewardToken');
    const tokenRows = await RewardToken.find({
      claimedBy: mistriId,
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

    return {
      tokenCount: tokenRows.length,
      points: tokenPoints,
      totalRewardAmount: tokenRewardAmount,
      redeemedAmount: tokenRedeemedAmount,
      pendingAmount: tokenPendingAmount,
      tokens: tokenRows,
    };
  } catch (err) {
    console.warn('Mistri token rewards lookup skipped:', err.message);
    return { tokenCount: 0, points: 0, totalRewardAmount: 0, redeemedAmount: 0, pendingAmount: 0, tokens: [] };
  }
}

function getMistriCombinedTotals(mistri, tokenData) {
  const invoiceRewardTotal = Number(mistri?.totalRewardAmount || 0);
  const invoicePaidTotal = Number(mistri?.totalRewardPaidAmount || 0);
  const invoiceBalance = Number(mistri?.rewardBalanceAmount || 0);

  const tokenRewardAmount = Number(tokenData?.totalRewardAmount || 0);
  const tokenRedeemedAmount = Number(tokenData?.redeemedAmount || 0);
  const tokenPendingAmount = Number(tokenData?.pendingAmount || 0);

  return {
    invoiceRewardTotal,
    invoicePaidTotal,
    invoiceBalance,
    tokenRewardAmount,
    tokenRedeemedAmount,
    tokenPendingAmount,
    totalRewardEarned: invoiceRewardTotal + tokenRewardAmount,
    totalRewardPaid: invoicePaidTotal + tokenRedeemedAmount,
    totalOutstandingBalance: invoiceBalance + tokenPendingAmount,
  };
}

module.exports = {
  phoneKey,
  invoiceReferencePhone,
  invoiceDisplayReference,
  buildRewardFromInvoice,
  findMistriByReferencePhone,
  syncMistriRewardsForMistri,
  syncMistriRewardsByPhone,
  syncMistriRewardsForInvoice,
  syncAllMistriRewardsFromInvoices,
  syncMistriRewardsById,
  getMistriTokenRewards,
  getMistriCombinedTotals,
};
