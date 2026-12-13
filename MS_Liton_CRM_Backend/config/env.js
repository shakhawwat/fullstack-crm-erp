function firstEnv(...names) {
  for (const name of names) {
    const value = String(process.env[name] || '').trim();
    if (value) return value;
  }
  return '';
}

function requiredEnv(name, aliases = []) {
  const value = firstEnv(name, ...aliases);
  if (!value) {
    const shown = [name, ...aliases].join(' or ');
    const err = new Error(`${shown} is required in the environment configuration`);
    err.code = 'CONFIG_ERROR';
    throw err;
  }
  return value;
}

function getJwtSecret() {
  return requiredEnv('JWT_SECRET', ['AUTH_SECRET']);
}

function validateMongoUri(uri) {
  const value = String(uri || '').trim();
  if (!value) {
    const err = new Error('MONGO_URI or MONGODB_URI is required in the environment configuration');
    err.code = 'CONFIG_ERROR';
    throw err;
  }
  if (!/^mongodb(?:\+srv)?:\/\//i.test(value)) {
    const err = new Error('MongoDB URI must be a MongoDB Drivers connection string');
    err.code = 'CONFIG_ERROR';
    throw err;
  }
  const authority = value.replace(/^mongodb(?:\+srv)?:\/\//i, '').split('/')[0];
  const hostPart = authority.includes('@') ? authority.slice(authority.lastIndexOf('@') + 1) : authority;
  const hostname = hostPart.split(',')[0].split(':')[0].toLowerCase();
  if (hostname.endsWith('.query.mongodb.net')) {
    const err = new Error('Atlas SQL URI (*.query.mongodb.net) is not a Mongoose CRUD endpoint. Copy the connection string from Atlas > Connect > Drivers > Node.js.');
    err.code = 'CONFIG_ERROR';
    throw err;
  }
  return value;
}

function getMongoUri() {
  return validateMongoUri(firstEnv('MONGO_URI', 'MONGODB_URI', 'MONGO_URL', 'DATABASE_URL'));
}

module.exports = { firstEnv, requiredEnv, getJwtSecret, validateMongoUri, getMongoUri };
