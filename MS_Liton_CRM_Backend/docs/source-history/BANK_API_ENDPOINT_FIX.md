# Bank API Endpoint Fix

Only the Bank Management endpoint integration was changed.

- Added compatible backend aliases: `/banks`, `/bank`, `/bank-management` and their `/api/...` variants.
- Added frontend Bank-only fallback across those aliases.
- Changed the Bank page asset version so browsers load the corrected JavaScript.
- Existing modules, data, permissions, pagination and calculations were not changed.

## Deployment requirement

Replace both frontend and backend files, then restart the Node.js application. Uploading only `bank-management.html` will not register the API route.
