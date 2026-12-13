# HR and Mobile Banking “Failed to fetch” Fix

## Issue found

The new HR and Mobile Banking pages used a separate direct `fetch()` implementation. Network failures, missing backend routes, CORS problems, expired sessions and permission errors could all be reduced to the same generic browser message: `Failed to fetch`.

The two modules also require new backend routes. Uploading only the frontend files, or uploading the backend without restarting the Node/Passenger application, leaves these endpoints unavailable:

- `/api/hr/*`
- `/api/mobile-banking/*`

## Fix applied

- HR and Mobile Banking now reuse the existing working application API client from `js/app.js`.
- Same-origin, `/api`, root-mounted and configured API candidates remain supported.
- A 20-second timeout was added to the standalone fallback client.
- 401, 403, 404, timeout and network/CORS failures now display distinct messages.
- Missing server routes now explicitly instruct the administrator to upload the backend and restart Node.
- Public module health endpoints were added:
  - `/api/hr/health`
  - `/hr/health`
  - `/api/mobile-banking/health`
  - `/mobile-banking/health`

## Files changed

- `js/hr-management.js`
- `js/mobile-banking.js`
- `hr-management.html` — cache version only
- `mobile-banking.html` — cache version only
- `backend/index.js` — health endpoints only

No existing business calculation, model, route algorithm, scanner logic, navigation design or popup behavior was changed.

## Deployment required

1. Upload the complete package, including the updated `backend` folder.
2. Keep the production `.env` already stored on the server.
3. Run `npm install` in the backend folder when dependencies are not installed.
4. Restart the Node/Passenger application.
5. Check these URLs in the browser:
   - `/api/health`
   - `/api/hr/health`
   - `/api/mobile-banking/health`
6. Log in again and hard-refresh with `Ctrl + Shift + R`.

Expected feature-health response includes:

```json
{
  "success": true,
  "routeActive": true,
  "status": "ok",
  "database": "connected"
}
```

## Validation

- All frontend JavaScript syntax checks passed.
- All backend JavaScript syntax checks passed.
- Backend dependency/module check passed.
- 50 backend modules loaded.
- 141 route handlers registered.
- 22 Mongoose models registered.
- HR routes: 19.
- Mobile Banking routes: 12.
- No `node_modules` or production `.env` is included in the ZIP.
