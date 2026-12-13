# MongoDB Connection Note

This CMS uses Mongoose for normal read/write CRUD operations.

Use the MongoDB Atlas connection string from:

```text
Atlas > Database > Connect > Drivers > Node.js
```

Expected format:

```env
MONGO_URI=mongodb+srv://USERNAME:PASSWORD@CLUSTER.mongodb.net/DATABASE?retryWrites=true&w=majority
```

Do not use an Atlas SQL Interface address ending in:

```text
.query.mongodb.net
```

That endpoint is intended for SQL/analytics access, not this Mongoose CRUD application. The backend now detects this configuration mistake and exits with a clear error instead of repeatedly failing later.

The real `.env` file is intentionally excluded from the distributed ZIP. Copy `backend/.env.example` to `backend/.env` and add your own private values.
