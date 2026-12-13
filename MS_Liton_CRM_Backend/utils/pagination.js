function escapeRegex(value) {
  return String(value || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function wantsPagination(req) {
  return req.query.page !== undefined || req.query.limit !== undefined;
}

function pagination(req, { defaultLimit = 20, maxLimit = 100 } = {}) {
  const page = Math.max(1, parseInt(req.query.page || '1', 10) || 1);
  const limit = Math.min(maxLimit, Math.max(1, parseInt(req.query.limit || String(defaultLimit), 10) || defaultLimit));
  return { page, limit, skip: (page - 1) * limit };
}

function pagedPayload(rows, page, limit, extra = {}) {
  const hasMore = rows.length > limit;
  return { success: true, data: hasMore ? rows.slice(0, limit) : rows, page, limit, hasMore, ...extra };
}

module.exports = { escapeRegex, wantsPagination, pagination, pagedPayload };
