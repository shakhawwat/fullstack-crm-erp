const mongoose = require('mongoose');

// null = not detected yet, true = replica set/mongos, false = standalone MongoDB.
let transactionsSupported = null;

function setTransactionSupport(value) {
  transactionsSupported = value === null ? null : Boolean(value);
}

function getTransactionSupport() {
  return transactionsSupported;
}

function isUnsupportedTransactionError(err) {
  const message = String(err?.message || '');
  return err?.code === 20
    || String(err?.codeName || '').toLowerCase() === 'illegaloperation'
    || /transaction numbers are only allowed on a replica set member or mongos/i.test(message)
    || /transactions are not supported/i.test(message)
    || /this mongodb deployment does not support retryable writes/i.test(message);
}

async function detectTransactionSupport(connection = mongoose.connection) {
  try {
    if (!connection?.db) {
      setTransactionSupport(false);
      return false;
    }
    const hello = await connection.db.admin().command({ hello: 1 });
    const supported = Boolean(hello?.setName || hello?.msg === 'isdbgrid');
    setTransactionSupport(supported);
    return supported;
  } catch (err) {
    // Detection failure must not prevent the backend from starting. The first
    // write will still auto-detect an unsupported transaction error safely.
    setTransactionSupport(null);
    return null;
  }
}

async function withTransaction(work) {
  if (typeof work !== 'function') throw new TypeError('Transaction work must be a function');

  // Standalone MongoDB cannot use transactions. Continue in normal write mode
  // instead of breaking Invoice, Purchase, Stock and Bank endpoints.
  if (transactionsSupported === false) return work(null);

  let session = null;
  let result;
  try {
    session = await mongoose.startSession();
    await session.withTransaction(async () => {
      result = await work(session);
    });
    if (transactionsSupported === null) setTransactionSupport(true);
    return result;
  } catch (err) {
    // On a standalone deployment the first transactional command fails before
    // any transaction is committed, so it is safe to retry once without a session.
    if (isUnsupportedTransactionError(err)) {
      setTransactionSupport(false);
      return work(null);
    }
    throw err;
  } finally {
    if (session) await session.endSession().catch(() => {});
  }
}

function useSession(query, session) {
  return session ? query.session(session) : query;
}

module.exports = {
  withTransaction,
  useSession,
  detectTransactionSupport,
  setTransactionSupport,
  getTransactionSupport,
  isUnsupportedTransactionError,
};
