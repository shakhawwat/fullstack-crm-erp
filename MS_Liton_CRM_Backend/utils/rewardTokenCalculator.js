/**
 * Centralized Calculation Engine for Paint/Color Company Reward Tokens
 */

function calculateTokenReward(tokenData = {}, companyDoc = {}) {
  const calcType = tokenData.calculationType || companyDoc?.rewardCalculationType || 'POINT_BASED';

  let points = 0;
  let moneyPerPoint = 0;
  let rewardAmount = 0;

  if (calcType === 'POINT_BASED') {
    points = Number(tokenData.tokenPoints !== undefined && tokenData.tokenPoints !== ''
      ? tokenData.tokenPoints
      : (companyDoc?.pointsPerToken || 0)) || 0;
    moneyPerPoint = Number(tokenData.moneyPerPoint !== undefined && tokenData.moneyPerPoint !== ''
      ? tokenData.moneyPerPoint
      : (companyDoc?.moneyPerPoint || 0)) || 0;
    rewardAmount = Math.max(0, points * moneyPerPoint);
  } else if (calcType === 'FIXED_VALUE') {
    points = Number(tokenData.tokenPoints || companyDoc?.pointsPerToken || 0) || 0;
    moneyPerPoint = 0;
    rewardAmount = Math.max(
      0,
      Number(tokenData.rewardAmount !== undefined && tokenData.rewardAmount !== ''
        ? tokenData.rewardAmount
        : (companyDoc?.fixedRewardPerToken || 0)) || 0
    );
  } else if (calcType === 'TOKEN_DEFINED') {
    points = Number(tokenData.tokenPoints || 0) || 0;
    moneyPerPoint = Number(tokenData.moneyPerPoint || 0) || 0;
    if (tokenData.rewardAmount !== undefined && tokenData.rewardAmount !== '') {
      rewardAmount = Math.max(0, Number(tokenData.rewardAmount) || 0);
    } else if (points > 0 && moneyPerPoint > 0) {
      rewardAmount = Math.max(0, points * moneyPerPoint);
    } else {
      rewardAmount = 0;
    }
  }

  return {
    calculationType: calcType,
    tokenPoints: points,
    moneyPerPoint,
    rewardAmount,
  };
}

function calculateMultipleTokens(tokenCompanyPairs = []) {
  let totalTokens = 0;
  let totalPoints = 0;
  let totalRewardAmount = 0;
  const companyMap = new Map();

  for (const item of tokenCompanyPairs) {
    const token = item.token || item;
    const company = item.company || token.company || {};
    const compId = String(company._id || company.id || 'other');
    const compName = String(company.companyName || 'Unknown Company');

    const result = calculateTokenReward(token, company);

    totalTokens += 1;
    totalPoints += result.tokenPoints;
    totalRewardAmount += result.rewardAmount;

    if (!companyMap.has(compId)) {
      companyMap.set(compId, {
        companyId: compId,
        companyName: compName,
        tokenCount: 0,
        totalPoints: 0,
        totalRewardAmount: 0,
      });
    }

    const compEntry = companyMap.get(compId);
    compEntry.tokenCount += 1;
    compEntry.totalPoints += result.tokenPoints;
    compEntry.totalRewardAmount += result.rewardAmount;
  }

  return {
    totalTokens,
    totalPoints,
    totalRewardAmount,
    companies: Array.from(companyMap.values()),
  };
}

function isTokenExpired(token) {
  if (!token?.expiryDate) return false;
  const expiry = new Date(token.expiryDate);
  if (Number.isNaN(expiry.getTime())) return false;
  // End of expiry date
  expiry.setHours(23, 59, 59, 999);
  return expiry < new Date();
}

function canClaimToken(token) {
  if (!token) return { allowed: false, reason: 'Token does not exist' };
  if (token.status === 'Cancelled') return { allowed: false, reason: 'Token has been cancelled' };
  if (token.status === 'Redeemed') return { allowed: false, reason: 'Token has already been redeemed' };
  if (token.status === 'Claimed') return { allowed: false, reason: 'Token has already been claimed' };
  if (token.status === 'Expired' || isTokenExpired(token)) return { allowed: false, reason: 'Token has expired' };
  if (token.status !== 'Available') return { allowed: false, reason: `Token is not available (status: ${token.status})` };
  return { allowed: true };
}

function canRedeemToken(token) {
  if (!token) return { allowed: false, reason: 'Token does not exist' };
  if (token.status === 'Cancelled') return { allowed: false, reason: 'Token has been cancelled' };
  if (token.status === 'Redeemed') return { allowed: false, reason: 'Token has already been redeemed' };
  if (token.status === 'Expired' || isTokenExpired(token)) return { allowed: false, reason: 'Token has expired' };
  if (!['Available', 'Claimed'].includes(token.status)) {
    return { allowed: false, reason: `Token cannot be redeemed from status: ${token.status}` };
  }
  return { allowed: true };
}

module.exports = {
  calculateTokenReward,
  calculateMultipleTokens,
  isTokenExpired,
  canClaimToken,
  canRedeemToken,
};
